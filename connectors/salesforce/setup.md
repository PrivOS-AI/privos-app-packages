# Salesforce connector: OAuth client setup

```
Console URL:        Setup > External Client App Manager > New External Client App (customer org);
                    then Setup > API Catalog > MCP Servers > enable sobject-reads and/or sobject-all
App type:           External Client App, OAuth authorization code + PKCE, JWT-based access tokens
                    (Connected Apps are not supported; no client-credentials flow)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/salesforce
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/salesforce
Scopes (read):      mcp_api, refresh_token (with the sobject-reads server)
Scopes (write):     mcp_api, refresh_token (with the sobject-all server)
Consent / test users: admin sets "Admin approved users are pre-authorized" and assigns a permission
                    set; records are limited by the connecting user's sharing and FLS
Token lifetime:     per the org session policy; refresh token per the app's refresh policy
Paste into PrivOS:  Administration > Connectors > OAuth clients > Salesforce: Consumer Key, Consumer
                    Secret, and the My Domain (instance URL field)
Revoke:             Setup > Connected Apps OAuth Usage; users: Settings > Connections
```

MCP URL: `https://api.salesforce.com/platform/mcp/v1/d/<myDomain>/platform/sobject-all`
(sandbox: `.../v1/sandbox/d/<myDomain>/...`). The protected-resource metadata at
`https://api.salesforce.com/.well-known/oauth-protected-resource/platform/mcp/v1/d/<myDomain>/platform/sobject-all`
names `https://<myDomain>.my.salesforce.com` as the authorization server; use that host for
authorize/token when the org blocks login.salesforce.com.
The callback route is the proposed Hub route (spec gap 6) and does not exist yet.
