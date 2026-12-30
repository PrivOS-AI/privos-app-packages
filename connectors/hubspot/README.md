# HubSpot connector

Search and update HubSpot CRM records through HubSpot's hosted MCP server (GA). Endpoint: `https://mcp.hubspot.com`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `search_crm_objects` | read | no |
| `get_crm_objects` | read | no |
| `search_owners` | read | no |
| `manage_crm_objects` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by HubSpot. No third-party or community server is wrapped.
- **Auth:** BYO OAuth: the customer creates an MCP connector in its own HubSpot account. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in HubSpot and in
  the room conversation where the agent uses it.
- `manage_crm_objects` creates and updates records; HubSpot asks for confirmation too, and PrivOS confirms each call.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: User: uninstall the connector from Connected apps. Super Admin: uninstall for selected users.
