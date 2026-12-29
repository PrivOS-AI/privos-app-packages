// Shopify Admin GraphQL client for the PrivOS Shopify connector. Clean-room from shopify.dev
// docs; no dependencies. Two credential modes:
//   - Dev Dashboard app (current): client ID + client secret -> client credentials grant
//     (POST https://{shop}/admin/oauth/access_token), token valid ~24 h, minted again before expiry.
//   - Legacy custom app made in the store admin before 2026-01-01: a ready Admin API access token.
// The credential is never logged or returned; every error text is scrubbed of it.

export const DEFAULT_API_VERSION = '2026-10';
const SHOP_RE = /^[a-z0-9][a-z0-9-]{0,98}\.myshopify\.com$/;
const VERSION_RE = /^\d{4}-(01|04|07|10)$/;
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

/** Normalise and check the shop domain: only <name>.myshopify.com may ever receive the credential. */
export function shopDomain(raw) {
  const host = String(raw ?? '').trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/+$/, '');
  if (!SHOP_RE.test(host)) throw new Error('SHOPIFY_SHOP must be the store\'s <name>.myshopify.com domain');
  return host;
}

export function createClient({ shop, clientId, credential, apiVersion = DEFAULT_API_VERSION, fetchImpl = fetch, now = Date.now }) {
  const host = shopDomain(shop);
  if (!VERSION_RE.test(apiVersion)) throw new Error('SHOPIFY_API_VERSION must look like 2026-10');
  if (!credential) throw new Error('no Shopify credential in the environment (install the connector and complete the vault form)');
  const scrub = (s) => String(s).split(credential).join('[REDACTED]');
  let cached = null; // { token, expiresAt }

  async function accessToken() {
    if (!clientId) return credential; // legacy admin-created custom app token
    if (cached && cached.expiresAt - REFRESH_MARGIN_MS > now()) return cached.token;
    const res = await fetchImpl(`https://${host}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: credential }).toString(),
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Shopify token request failed: HTTP ${res.status} ${scrub(text).slice(0, 200)}`);
    const j = JSON.parse(text);
    if (!j.access_token) throw new Error('Shopify token response has no access_token');
    cached = { token: j.access_token, expiresAt: now() + Number(j.expires_in ?? 3600) * 1000 };
    return cached.token;
  }

  async function graphql(query, variables = {}) {
    const token = await accessToken();
    const res = await fetchImpl(`https://${host}/admin/api/${apiVersion}/graphql.json`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', 'x-shopify-access-token': token },
      body: JSON.stringify({ query, variables }),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    const clean = (s) => scrub(String(s).split(token).join('[REDACTED]'));
    if (res.status === 401 && clientId) cached = null; // token revoked or expired early: mint again next call
    if (!res.ok) throw new Error(`Shopify Admin API HTTP ${res.status}: ${clean(text).slice(0, 300)}`);
    const j = JSON.parse(text);
    if (j.errors?.length) throw new Error(`Shopify GraphQL error: ${clean(JSON.stringify(j.errors)).slice(0, 300)}`);
    return j.data;
  }

  return { graphql, host };
}

const PRODUCT_FIELDS = 'id title handle status vendor productType tags totalInventory updatedAt';
const clampFirst = (n) => Math.min(Math.max(Number(n) || 10, 1), 50);
const userErrors = (payload) => {
  if (payload?.userErrors?.length) throw new Error(`Shopify userErrors: ${JSON.stringify(payload.userErrors).slice(0, 300)}`);
  return payload;
};

export const TOOLS = [
  {
    name: 'get_shop', access: 'read',
    description: 'Store name, domain, currency and plan.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: (c) => c.graphql('{ shop { name myshopifyDomain currencyCode plan { displayName } } }'),
  },
  {
    name: 'list_products', access: 'read',
    description: 'List products, newest first. Optional Shopify search query (e.g. "status:active vendor:Acme") and cursor.',
    inputSchema: { type: 'object', properties: { first: { type: 'integer', minimum: 1, maximum: 50 }, query: { type: 'string' }, after: { type: 'string' } }, additionalProperties: false },
    run: (c, a) => c.graphql(`query($first:Int!,$query:String,$after:String){ products(first:$first, query:$query, after:$after, sortKey:UPDATED_AT, reverse:true){ nodes{ ${PRODUCT_FIELDS} } pageInfo{ hasNextPage endCursor } } }`, { first: clampFirst(a.first), query: a.query ?? null, after: a.after ?? null }),
  },
  {
    name: 'get_product', access: 'read',
    description: 'One product with description and up to 50 variants (SKU, price, inventory).',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'gid://shopify/Product/<n>' } }, required: ['id'], additionalProperties: false },
    run: (c, a) => c.graphql(`query($id:ID!){ product(id:$id){ ${PRODUCT_FIELDS} descriptionHtml variants(first:50){ nodes{ id title sku price inventoryQuantity } } } }`, { id: a.id }),
  },
  {
    name: 'list_orders', access: 'read',
    description: 'List orders, newest first (read_orders covers the last 60 days). Optional search query and cursor. No customer contact data is returned.',
    inputSchema: { type: 'object', properties: { first: { type: 'integer', minimum: 1, maximum: 50 }, query: { type: 'string' }, after: { type: 'string' } }, additionalProperties: false },
    run: (c, a) => c.graphql('query($first:Int!,$query:String,$after:String){ orders(first:$first, query:$query, after:$after, sortKey:CREATED_AT, reverse:true){ nodes{ id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet{ shopMoney{ amount currencyCode } } } pageInfo{ hasNextPage endCursor } } }', { first: clampFirst(a.first), query: a.query ?? null, after: a.after ?? null }),
  },
  {
    name: 'get_order', access: 'read',
    description: 'One order with its line items. No customer contact data is returned.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'gid://shopify/Order/<n>' } }, required: ['id'], additionalProperties: false },
    run: (c, a) => c.graphql('query($id:ID!){ order(id:$id){ id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet{ shopMoney{ amount currencyCode } } lineItems(first:50){ nodes{ title quantity sku } } } }', { id: a.id }),
  },
  {
    name: 'create_product', access: 'write',
    description: 'Create a product. It is created as DRAFT unless status is given.',
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, descriptionHtml: { type: 'string' }, vendor: { type: 'string' }, productType: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, status: { enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'] } }, required: ['title'], additionalProperties: false },
    run: async (c, a) => userErrors((await c.graphql('mutation($product:ProductCreateInput!){ productCreate(product:$product){ product{ id title status } userErrors{ field message } } }', { product: { status: 'DRAFT', ...a } })).productCreate),
  },
  {
    name: 'update_product', access: 'write',
    description: 'Update a product\'s title, description, vendor, type, tags or status.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, descriptionHtml: { type: 'string' }, vendor: { type: 'string' }, productType: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, status: { enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'] } }, required: ['id'], additionalProperties: false },
    run: async (c, a) => userErrors((await c.graphql('mutation($product:ProductUpdateInput!){ productUpdate(product:$product){ product{ id title status updatedAt } userErrors{ field message } } }', { product: a })).productUpdate),
  },
];
