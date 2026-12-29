# Confluence connector: credential setup

Jira and Confluence share one guide: [../_shared/atlassian-rovo-setup.md](../_shared/atlassian-rovo-setup.md).
Confluence-specific values:

```
Console URL:        https://id.atlassian.com/manage-profile/security/api-tokens (API token)
                    https://admin.atlassian.com > Connectors > Atlassian MCP server (org admin settings)
App type:           API token (Basic email:token) or service-account API key (Bearer); no OAuth client
Redirect URI:       not used today (Rovo MCP accepts no customer-registered OAuth client).
                    If Atlassian adds one: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/atlassian
Scopes (read):      read:confluence:agent-interface, search:confluence:agent-interface
Scopes (write):     write:confluence:agent-interface
Consent / test users: an org admin must enable API-token authentication for the Rovo MCP server;
                    API-token clients must come from an allowlisted IP
Token lifetime:     API tokens expire on the date chosen at creation (max 1 year)
Paste into PrivOS:  vault secure form, host mcp.atlassian.com, prefix /v1/mcp, auth Basic
Revoke:             https://id.atlassian.com/manage-profile/security/api-tokens
```
