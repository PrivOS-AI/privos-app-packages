# Notion connector: credential setup

```
Console URL:        Notion Developer portal (workspace owner) > MCP tokens; docs:
                    https://developers.notion.com/docs/get-started-with-mcp
App type:           Notion MCP token (Bearer), Business or Enterprise plan; no OAuth client
Redirect URI:       not used today. Notion MCP OAuth only offers dynamic client registration, which
                    the Hub broker does not support yet. Proposed: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/notion
Scopes (read):      Notion MCP has one scope ("default"); limit reach by sharing only chosen pages
                    and by the admin's tool selection for workspace-owned connections
Scopes (write):     same token; write tools ask the user to confirm each call in PrivOS
Consent / test users: guests cannot connect; admins can restrict MCP clients
Token lifetime:     until the owner deletes it
Paste into PrivOS:  vault secure form, host mcp.notion.com, prefix /mcp, auth Bearer
Revoke:             Developer portal > MCP tokens > delete
```
