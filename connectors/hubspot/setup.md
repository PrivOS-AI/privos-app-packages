# HubSpot connector: OAuth client setup

```
Console URL:        HubSpot account > Development > MCP Connectors > Create MCP connector
                    docs: https://developers.hubspot.com/docs/apps/developer-platform/build-apps/create-a-custom-mcp-connector
App type:           HubSpot MCP connector (OAuth 2.1 public/confidential client, PKCE S256 required)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/hubspot
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/hubspot
Scopes (read):      none requested; HubSpot derives them from the tools and the user's permissions
Scopes (write):     same; requests run as the installing user, so a read-only HubSpot user cannot write
Consent / test users: each user installs the connector once; scope changes need a reinstall.
                    Limit: 100 apps, service keys and connectors per account.
Token lifetime:     short-lived access token + refresh token (check HubSpot docs)
Paste into PrivOS:  Administration > Connectors > OAuth clients > HubSpot: Client ID, Client secret
Revoke:             user uninstalls the connector; Super Admin uninstalls for specific users
```

OAuth endpoints (from https://mcp.hubspot.com/.well-known/oauth-authorization-server, 2026-12-29):
authorize `https://mcp.hubspot.com/oauth/authorize/user`, token `https://mcp.hubspot.com/oauth/v3/token`.
The callback route is the proposed Hub route (spec gap 6) and does not exist yet.
