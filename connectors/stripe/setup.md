# Stripe connector: credential setup

```
Console URL:        https://dashboard.stripe.com/apikeys > Create agent key (start in a sandbox)
App type:           Stripe agent API key (Bearer), restricted permissions; no OAuth client
Redirect URI:       not used (no customer-registered OAuth client is documented).
                    Proposed if offered later: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/stripe
Scopes (read):      restricted key permissions set to Read on only the resources needed, e.g.
                    Customers, Products, Prices, Payment Links, Balance
Scopes (write):     Write only where the agent must create or change objects (e.g. Customers,
                    Payment Links); leave Refunds, Payouts, Transfers at None unless required
Consent / test users: an admin can turn MCP on or off per live mode and sandbox at
                    https://dashboard.stripe.com/settings/mcp-and-cli-access
Token lifetime:     until rolled or deleted; set an expiry when creating the key
Paste into PrivOS:  vault secure form, host mcp.stripe.com, prefix /, auth Bearer
                    (Connect platforms: add the Stripe-Account header per connected account)
Revoke:             https://dashboard.stripe.com/apikeys > roll or delete
```

Least privilege: give the agent key a restricted permission set, never a full secret key. Full
secret keys and non-agent restricted keys stop working on Stripe MCP on 2027-01-11.
