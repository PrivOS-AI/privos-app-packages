# Google Drive connector

Search, read and create Google Drive files through Google's hosted Drive MCP server. Endpoint: `https://drivemcp.googleapis.com/mcp/v1`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `search_files` | read | no |
| `list_recent_files` | read | no |
| `get_file_metadata` | read | no |
| `get_file_permissions` | read | no |
| `read_file_content` | read | no |
| `download_file_content` | read | no |
| `list_file_revisions` | read | no |
| `list_shared_drives` | read | no |
| `get_shared_drive_metadata` | read | no |
| `create_file` | write | yes, the user confirms each call |
| `copy_file` | write | yes, the user confirms each call |
| `update_file` | write | yes, the user confirms each call |
| `upload_file_revision` | write | yes, the user confirms each call |
| `add_comment_reply` | write | yes, the user confirms each call |
| `resolve_comment_thread` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Google. No third-party or community server is wrapped.
- **Auth:** BYO OAuth client (Google Workspace **internal** app in the customer's own Cloud project). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Google and in
  the room conversation where the agent uses it.
- `share_file`, `trash_file` and `request_access` are left out on purpose: they change who can see a file or delete it. Add them in a later version only with an explicit owner decision.
- Google terms apply: the customer accepts the Google APIs Terms of Service and the **Google Workspace AI Tools Addendum** (https://workspace.google.com/terms/ai-tools), which governs agent use of Google's MCP servers, plus the Google API Services User Data Policy.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Users: https://myaccount.google.com/permissions. Admins: Admin console > Security > Access and data control > API controls.
