# n8n connector: credential setup

This connector is a **client of the customer's own n8n instance** (self-hosted or n8n
Cloud). PrivOS ships no n8n code, nodes, texts or icons and registers no OAuth client. It
uses the instance's built-in, instance-level MCP server. Source: n8n's public
documentation (docs.n8n.io, "Accessing n8n MCP server").

```
Console URL:        your n8n instance > Settings > Instance-level MCP
App type:           instance MCP access token (Bearer)
Redirect URI:       none for the token path. n8n also advertises OAuth (RFC 9728) on the MCP
                    endpoint; a BYO OAuth client would use
                    https://<workspace>/api/v1/connectors.oauth.callback/n8n
                    (roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/n8n,
                    proposed route, not built yet)
Scopes (read):      only workflows you mark "Available in MCP" are visible at all
Scopes (write):     same set; publish/unpublish/execute act on those workflows only
Consent / test users: an instance owner or admin enables instance-level MCP
Token lifetime:     until rotated in n8n
Paste into PrivOS:  vault secure form of the connector install (the token only)
Revoke:             n8n > Settings > Instance-level MCP > rotate the token, or turn instance MCP off
```

## Steps

1. In n8n, open **Settings > Instance-level MCP** and turn it on (instance owner/admin).
2. Copy the server URL shown there (it ends in `/mcp-server/http`) and the access token.
3. For each workflow the agent may use, open the workflow settings and enable
   **Available in MCP**. Keep this list short; nothing else is exposed.
4. In PrivOS, install the connector with the URL, and paste the token into the vault
   secure form (room scope for one room, shared scope for the workspace).

Requirements: the instance must be reachable on a public HTTPS hostname (the PrivOS relay
refuses private and loopback addresses). Use a recent n8n release with instance-level MCP;
it was tested against n8n 3.7.6.

Alternative without instance MCP: n8n's public REST API (`/api/v1`, header
`X-N8N-API-KEY`, key created under Settings > n8n API) can be reached with the generic
HTTP / REST connector. Give that key the narrowest scopes your n8n edition allows.
