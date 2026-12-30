# Airtable connector

List, search and write Airtable records through Airtable's official hosted MCP server. Endpoint: `https://mcp.airtable.com/mcp`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `list_bases` | read | no |
| `search_bases` | read | no |
| `list_tables_for_base` | read | no |
| `get_table_schema` | read | no |
| `list_records_for_table` | read | no |
| `search_records` | read | no |
| `create_records_for_table` | write | yes, the user confirms each call |
| `update_records_for_table` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Airtable. No third-party or community server is wrapped.
- **Auth:** Personal access token in the vault, or a BYO OAuth integration. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Airtable and in
  the room conversation where the agent uses it.
- Delete tools and schema-changing tools (`delete_records_for_table`, `create_table`, `create_field`, ...) are not declared.
- Airtable says its MCP tools may change; `tools/list` at L2 rechecks them.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: PAT: https://airtable.com/create/tokens. OAuth: https://airtable.com/create/oauth.
