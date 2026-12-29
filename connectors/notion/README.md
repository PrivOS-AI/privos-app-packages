# Notion connector

Search, read and write Notion pages through Notion's hosted MCP server. Endpoint: `https://mcp.notion.com/mcp`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `notion-search` | read | no |
| `notion-fetch` | read | no |
| `notion-create-pages` | write | yes, the user confirms each call |
| `notion-update-page` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Notion. No third-party or community server is wrapped.
- **Auth:** Notion MCP token (Business or Enterprise plan, workspace owner) in the vault. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Notion and in
  the room conversation where the agent uses it.
- The `/sse` endpoint retires on 2027-02-23; this package uses Streamable HTTP `/mcp`.
- Workspace-owned connections only expose the tools a Notion admin selected.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Workspace owner: Notion Developer portal > MCP tokens > delete. Users: Settings > Connections.
