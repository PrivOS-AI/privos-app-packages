# Asana connector: OAuth client setup

```
Console URL:        https://app.asana.com/0/my-apps > Create new app > type "MCP app"
App type:           Asana MCP app (OAuth authorization code + PKCE S256, no dynamic registration)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/asana
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/asana
Scopes (read):      default (Asana MCP refuses any explicit scope; no read/write split)
Scopes (write):     default; PrivOS confirms every write tool call
Consent / test users: Manage distribution > Specific workspaces (pick the customer's workspace);
                    each user consents once. Send resource=https://mcp.asana.com/v2/mcp on authorize.
Token lifetime:     access token 1 h + refresh token
Paste into PrivOS:  Administration > Connectors > OAuth clients > Asana: Client ID, Client secret
Revoke:             users: My settings > Apps; tokens: https://app.asana.com/-/oauth_revoke
```

OAuth endpoints from https://app.asana.com/.well-known/oauth-authorization-server (2026-12-29).
The callback route is the proposed Hub route (spec gap 6) and does not exist yet.
