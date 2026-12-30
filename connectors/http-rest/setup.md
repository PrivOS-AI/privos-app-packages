# HTTP / REST connector: credential setup

No OAuth client is involved. The workspace brings an API key, token or Basic login for the
API it wants the agent to call.

```
Console URL:        the API provider's own developer or admin console (varies per API)
App type:           API key / personal token / service account with Basic auth
Redirect URI:       none (no OAuth)
Scopes (read):      the narrowest read-only key the provider offers
Scopes (write):     a separate key with write rights, only if the agent must write
Consent / test users: none at PrivOS; follow the provider's own key policy
Token lifetime:     set the shortest expiry the provider allows; rotate in the vault (kind: rotate)
Paste into PrivOS:  vault secure form from the connector install (room or shared scope)
Revoke:             the provider's console; then uninstall the connector in PrivOS
```

## Install fields

| Field | Example | Rule |
|---|---|---|
| Host | `api.example.com` | Bare lowercase hostname. Never a PrivOS host. No port, no scheme. |
| Path prefix | `/v2/` | The key is injected only under this prefix. Start with `/`. |
| Methods | `GET` | Default read only. Add `POST`, `PUT`, `PATCH`, `DELETE` only for writes. |
| Auth style | Bearer | `Authorization: Bearer <key>`, Basic (`user:password`, stored base64), a custom header name (e.g. `X-Api-Key`), or a query parameter name (e.g. `api_key`). |

Minimal permissions: create a key that reaches only the resources the agent needs, and
keep write methods off the binding unless a write task needs them.

## Inbound webhook (optional)

The install creates a room-bound endpoint and a webhook secret. Paste both into the
sender's webhook settings. Supported signature styles: `sha256=<hex>` in a header
(GitHub style), plain hex, or base64 (Shopify style), optionally over
`<timestamp>.<body>` with a 5-minute replay window. Unsigned deliveries are refused.
