# GoHighLevel connector

Read and update HighLevel CRM data through HighLevel's hosted MCP server. Endpoint: `https://services.leadconnectorhq.com/mcp/`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `contacts_get-contact` | read | no |
| `contacts_create-contact` | write | yes, the user confirms each call |
| any other tool the server lists | write unless `readOnlyHint` | yes |

- **Runtime:** remote MCP, vendor-hosted by HighLevel (LeadConnector). No third-party or community server is wrapped.
- **Auth:** Private Integration Token plus the sub-account `locationId`, or a BYO marketplace app. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in HighLevel (LeadConnector) and in
  the room conversation where the agent uses it.
- HighLevel's current docs describe sign-in on client-specific `/mcp/<client>/v2` endpoints with four generic tools. The `/mcp/` endpoint used here is live (401 + RFC 9728 metadata, 2026-12-29), but its token setup is no longer described on an official page, so PIT support and the tool names are UNVERIFIED until an L2 run.
- The package uses `toolsFromServer`: every tool is treated as write and confirmed, unless the server marks it read-only.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Sub-account Settings > Private Integrations > delete; marketplace app: uninstall from the sub-account.
