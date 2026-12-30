# Atlassian connectors (Jira, Confluence): shared setup

Both connectors use Atlassian's hosted **Rovo MCP server** `https://mcp.atlassian.com/v1/mcp`
(docs: https://developer.atlassian.com/cloud/rovo-mcp/). One credential can serve both.

## Why there is no BYO OAuth client

Rovo MCP OAuth 2.1 works only through dynamic client registration; a customer-registered client
is not supported yet (open request ROVO-870, https://jira.atlassian.com/browse/ROVO-870).
PrivOS registers no vendor app, so the connectors use API-token authentication until Atlassian
accepts a customer client. If it does, the redirect URI will be
`https://<workspace>/api/v1/connectors.oauth.callback/atlassian`
(roxane-dev: `https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/atlassian`).

## Steps

1. **Org admin:** Atlassian Administration (https://admin.atlassian.com) > Connectors >
   Atlassian MCP server: enable API-token authentication, and add the PrivOS sandbox egress IP to
   the IP allowlist (API-token clients must come from an allowlisted IP). The domain allowlist
   applies only to OAuth clients.
2. **Credential**, one of:
   - Personal API token: https://id.atlassian.com/manage-profile/security/api-tokens >
     Create API token with scopes. Read: `read:jira:agent-interface`, `search:jira:agent-interface`,
     `read:confluence:agent-interface`, `search:confluence:agent-interface`. Write:
     `write:jira:agent-interface`, `write:confluence:agent-interface`. Leave the delete/manage
     groups off. The vault value is `email:api_token` (auth **Basic**).
   - Service-account API key (auth **Bearer**) created by an org admin for a dedicated account.
3. **PrivOS vault secure form:** host `mcp.atlassian.com`, path prefix `/v1/mcp`, auth Basic or
   Bearer. Paste the value there and nowhere else.

## Revoke

https://id.atlassian.com/manage-profile/security/api-tokens (personal tokens), or delete the
service-account key in Atlassian Administration.
