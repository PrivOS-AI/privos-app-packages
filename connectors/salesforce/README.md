# Salesforce connector

Read and create Salesforce records through Salesforce Hosted MCP Servers (GA since 2026-04-29; Enterprise Edition and up, and Developer Edition). Endpoint: `https://api.salesforce.com/platform/mcp/v1/d/<myDomain>/<server>`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `getObjectSchema` | read | no |
| `createSobjectRecord` | write | yes, the user confirms each call |
| any other tool the server lists | write unless `readOnlyHint` | yes |

- **Runtime:** remote MCP, vendor-hosted by Salesforce. No third-party or community server is wrapped.
- **Auth:** BYO OAuth: an External Client App in the customer's own org (Connected Apps are not supported by Hosted MCP). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Salesforce and in
  the room conversation where the agent uses it.
- Only the vendor-managed Hosted MCP Servers are used. No archived or community Salesforce MCP code is wrapped.
- Salesforce's tool reference pages refused automated reads, so only two tool names are declared. The package uses `toolsFromServer`: every other tool the org exposes is treated as write and confirmed, unless the server marks it read-only.
- Pick `platform/sobject-reads` at install for a read-only connector.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Admin: Setup > Connected Apps OAuth Usage > Revoke. User: Settings > Connections.
