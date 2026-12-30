import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOOLS, createClient, shopDomain } from './shopify.mjs';

const tool = (name) => TOOLS.find((t) => t.name === name);
const CRED = 'test-credential-value-0123456789';

function fakeShopify({ expiresIn = 86399, graphqlBody = { data: { shop: { name: 'Test' } } } } = {}) {
  const calls = [];
  let minted = 0;
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith('/admin/oauth/access_token')) {
      minted += 1;
      return new Response(JSON.stringify({ access_token: `minted-${minted}`, scope: 'read_products', expires_in: expiresIn }), { status: 200 });
    }
    return new Response(JSON.stringify(graphqlBody), { status: 200 });
  };
  return { calls, fetchImpl };
}

test('only <name>.myshopify.com may receive the credential', () => {
  assert.equal(shopDomain('https://My-Store.myshopify.com/'), 'my-store.myshopify.com');
  for (const bad of ['evil.com', 'my-store.myshopify.com.evil.com', 'a/b.myshopify.com', 'my-store.myshopify.com:8443', '', 'myshopify.com']) {
    assert.throws(() => shopDomain(bad), /myshopify\.com/, bad);
  }
});

test('client credentials grant: mints once, sends X-Shopify-Access-Token, re-mints near expiry', async () => {
  let t = 0;
  const f = fakeShopify();
  const c = createClient({ shop: 'my-store.myshopify.com', clientId: 'cid', credential: CRED, fetchImpl: f.fetchImpl, now: () => t });
  await tool('get_shop').run(c, {});
  await tool('get_shop').run(c, {});
  const grant = f.calls.filter((x) => x.url.endsWith('/access_token'));
  assert.equal(grant.length, 1);
  assert.equal(grant[0].url, 'https://my-store.myshopify.com/admin/oauth/access_token');
  const form = new URLSearchParams(grant[0].init.body);
  assert.equal(form.get('grant_type'), 'client_credentials');
  assert.equal(form.get('client_id'), 'cid');
  assert.equal(form.get('client_secret'), CRED);
  const gql = f.calls.filter((x) => x.url.endsWith('/graphql.json'));
  assert.equal(gql[0].url, 'https://my-store.myshopify.com/admin/api/2026-10/graphql.json');
  assert.equal(gql[0].init.headers['x-shopify-access-token'], 'minted-1');
  t = 86399 * 1000 - 60_000; // inside the 5-minute refresh margin
  await tool('get_shop').run(c, {});
  assert.equal(f.calls.filter((x) => x.url.endsWith('/access_token')).length, 2);
});

test('legacy admin token is sent as is, no grant call', async () => {
  const f = fakeShopify();
  const c = createClient({ shop: 'my-store.myshopify.com', clientId: '', credential: CRED, fetchImpl: f.fetchImpl });
  await tool('get_shop').run(c, {});
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].init.headers['x-shopify-access-token'], CRED);
});

test('GraphQL errors and userErrors become tool errors; the credential never appears in them', async () => {
  const echo = { errors: [{ message: `bad token ${CRED}` }] };
  const c1 = createClient({ shop: 'my-store.myshopify.com', credential: CRED, fetchImpl: fakeShopify({ graphqlBody: echo }).fetchImpl });
  await assert.rejects(tool('get_shop').run(c1, {}), (e) => !e.message.includes(CRED) && /GraphQL error/.test(e.message));
  const ue = { data: { productUpdate: { product: null, userErrors: [{ field: ['title'], message: "Title can't be blank" }] } } };
  const c2 = createClient({ shop: 'my-store.myshopify.com', credential: CRED, fetchImpl: fakeShopify({ graphqlBody: ue }).fetchImpl });
  await assert.rejects(tool('update_product').run(c2, { id: 'gid://shopify/Product/1', title: '' }), /userErrors/);
});

test('create_product defaults to DRAFT and every write tool is marked write', async () => {
  const f = fakeShopify({ graphqlBody: { data: { productCreate: { product: { id: 'gid://shopify/Product/1' }, userErrors: [] } } } });
  const c = createClient({ shop: 'my-store.myshopify.com', credential: CRED, fetchImpl: f.fetchImpl });
  await tool('create_product').run(c, { title: 'T' });
  assert.equal(JSON.parse(f.calls[0].init.body).variables.product.status, 'DRAFT');
  assert.deepEqual(TOOLS.filter((t) => t.access === 'write').map((t) => t.name).sort(), ['create_product', 'update_product']);
});
