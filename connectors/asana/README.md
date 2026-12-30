# Asana connector

Read, create and comment on Asana tasks through Asana's hosted MCP server (v2, GA). Endpoint: `https://mcp.asana.com/v2/mcp`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `get_tasks` | read | no |
| `get_task` | read | no |
| `search_tasks` | read | no |
| `create_tasks` | write | yes, the user confirms each call |
| `add_comment` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Asana. No third-party or community server is wrapped.
- **Auth:** BYO OAuth: an "MCP app" registered in the customer's Asana developer console. Asana MCP takes no PAT. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Asana and in
  the room conversation where the agent uses it.
- `create_tasks` creates up to 50 tasks in one call without a preview; PrivOS confirms each call.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Users: My settings > Apps > Deauthorize. Developers: https://app.asana.com/0/my-apps. Tokens: `https://app.asana.com/-/oauth_revoke`.
