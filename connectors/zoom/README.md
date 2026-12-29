# Zoom connector

Search, create and update Zoom meetings and read recordings through Zoom's hosted Meetings MCP server. Endpoint: `https://mcp.zoom.us/mcp/meeting/streamable`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `search_meetings` | read | no |
| `get_meeting_assets` | read | no |
| `recordings_list` | read | no |
| `get_recording_resource` | read | no |
| `meeting_create` | write | yes, the user confirms each call |
| `meeting_update` | write | yes, the user confirms each call |
| `meeting_delete` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Zoom. No third-party or community server is wrapped.
- **Auth:** BYO OAuth: a General app in the customer's own Zoom account (Workplace Pro or higher). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Zoom and in
  the room conversation where the agent uses it.
- `in_meeting_control` is not declared (it controls live meetings).
- Zoom also hosts a unified server (`/mcp/zoom/streamable`, 24 tools); this package uses the narrower Meetings server.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Users: https://marketplace.zoom.us/user/installed > Remove. Admins: Zoom App Marketplace > Manage.
