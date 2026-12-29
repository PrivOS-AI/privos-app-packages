# Shopify connector

Lets a room agent read products and recent orders and create or update products in the
customer's own Shopify store, over the Shopify Admin GraphQL API (version `2026-10` by
default). PrivOS's own clean-room build from the shopify.dev docs: a small MCP server in
[server/](server/) using Node built-ins only. No community server, no SDK, no npm
dependencies.

| Tool | GraphQL | Access | Confirm |
|---|---|---|---|
| `get_shop` | `shop` | read | no |
| `list_products`, `get_product` | `products`, `product` | read | no |
| `list_orders`, `get_order` | `orders`, `order` (no customer contact fields) | read | no |
| `create_product` | `productCreate` (DRAFT by default) | write | yes |
| `update_product` | `productUpdate` | write | yes |

- **Runtime:** `stdio-mcp`, local package `server/` (`node server.mjs`), run in the room
  sandbox. The Admin GraphQL API is POST-only, so it cannot be a GET-only `relay-http`
  read tool, and the 24-hour token must be minted from the client secret. A relay cannot do
  either, which is why this needs a small server.
- **Credential:** `SHOPIFY_CREDENTIAL` (client secret, or a legacy admin token) and
  `SHOPIFY_CLIENT_ID` come from the vault env file. The server sends them only to
  `https://<name>.myshopify.com`, refuses redirects, and scrubs them from every error text.
- **Events:** Shopify webhooks verified by HMAC-SHA256, base64, in `X-Shopify-Hmac-Sha256`,
  using the lot-1 verifier (`../http-rest/webhook/verify.mjs`, test:
  `node --test webhook/verify.test.mjs`).
- **Data use:** PrivOS does not train on or index connector data. Order tools return no
  customer names, emails or addresses.

## Testing

- `node --test server/shopify.test.mjs webhook/verify.test.mjs` (offline; a fake Shopify for
  the grant, token caching and refresh, the header, error scrubbing, and the host guard).
- L1: `tools/list` from the local server with no credential; a call against an unknown store
  reaches Shopify and returns its 404.
- L2 needs a customer development store and a Dev Dashboard app (setup.md) with its client
  secret in `SHOPIFY_TEST_CLIENT_SECRET` and the vars in `test.json`, then
  `node connectors/_tools/selftest.mjs connectors/shopify`.

## Uninstall

Uninstall removes the room MCP entry and the webhook subscriptions, revokes the vault binding and
deletes the stored secret. Then rotate the client secret in the Dev Dashboard or uninstall the
app from the store.
