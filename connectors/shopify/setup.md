# Shopify connector: credential setup

PrivOS registers no Shopify app and lists nothing in the Shopify App Store. The merchant
creates its own app for its own store. Since 2026-01-01 Shopify no longer lets merchants
create new custom apps in the store admin; new apps are made in the Dev Dashboard.

```
Console URL:        https://dev.shopify.com/dashboard/ (Dev Dashboard of the organisation that owns the store)
App type:           custom app in the Dev Dashboard, installed on your own store; token via the
                    client credentials grant (no user redirect, no OAuth consent screen)
Redirect URI:       none (client credentials grant). If the app config asks for an app URL or
                    redirect, use https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/shopify
                    (proposed route, unused by this flow)
Scopes (read):      read_products, read_orders (orders of the last 60 days; add read_all_orders
                    only if older orders are needed)
Scopes (write):     write_products (only if the agent must create or edit products)
Consent / test users: the store owner installs the app on the store; the app and the store must
                    belong to the same Shopify organisation for the client credentials grant
Token lifetime:     Admin API token about 24 h (expires_in 86399); the server mints a new one
                    before expiry. Rotate the client secret in the Dev Dashboard.
Paste into PrivOS:  install form: store domain <name>.myshopify.com and Client ID; vault secure
                    form: Client secret
Revoke:             Dev Dashboard > app > Settings > rotate secret, or uninstall the app from the
                    store (Shopify admin > Settings > Apps)
```

## Steps

1. Open the Dev Dashboard (https://dev.shopify.com/dashboard/) for your organisation and
   create an app (for example "PrivOS agent").
2. In the app's version configuration, set the Admin API access scopes: `read_products`,
   `read_orders`, and `write_products` only if the agent must write. Release the version.
3. Install the app on your store (the store must be in the same organisation).
4. Copy the Client ID and Client secret from the app's Settings.
5. In PrivOS install the connector: store domain (`<name>.myshopify.com`, not the custom
   shop domain) and Client ID in the install form, Client secret in the vault secure form.

**Legacy custom app (made in the store admin before 2026-01-01):** leave Client ID empty
and paste its Admin API access token in the secure form. It does not expire until revoked.

## Webhooks (optional)

Shopify signs every delivery with `X-Shopify-Hmac-Sha256` = base64(HMAC-SHA256(app client
secret, raw body)). PrivOS checks it over the raw bytes before parsing and refuses unsigned
or mismatched deliveries. The Hub registers the subscriptions (`orders/create`,
`products/update`) at install with the `webhookSubscriptionCreate` mutation, pointing at the
room-bound endpoint (spec gap 7).

Sources: https://help.shopify.com/en/manual/apps/app-types/custom-apps,
https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant,
https://shopify.dev/docs/apps/build/webhooks/subscribe/https
