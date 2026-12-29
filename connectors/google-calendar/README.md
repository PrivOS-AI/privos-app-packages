# Google Calendar connector

Read and schedule Google Calendar events through Google's hosted Calendar MCP server. Endpoint: `https://calendarmcp.googleapis.com/mcp/v1`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `list_calendars` | read | no |
| `list_events` | read | no |
| `search_events` | read | no |
| `get_event` | read | no |
| `suggest_time` | read | no |
| `create_event` | write | yes, the user confirms each call |
| `update_event` | write | yes, the user confirms each call |
| `delete_event` | write | yes, the user confirms each call |
| `respond_to_event` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Google. No third-party or community server is wrapped.
- **Auth:** BYO OAuth client (Google Workspace **internal** app in the customer's own Cloud project). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Google and in
  the room conversation where the agent uses it.
- Google terms apply: the customer accepts the Google APIs Terms of Service and the **Google Workspace AI Tools Addendum** (https://workspace.google.com/terms/ai-tools), which governs agent use of Google's MCP servers, plus the Google API Services User Data Policy.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Users: https://myaccount.google.com/permissions. Admins: Admin console > Security > Access and data control > API controls.
