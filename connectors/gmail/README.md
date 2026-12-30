# Gmail connector

Search, read and draft Gmail messages through Google's hosted Gmail MCP server. Endpoint: `https://gmailmcp.googleapis.com/mcp/v1`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `search_threads` | read | no |
| `get_thread` | read | no |
| `get_message` | read | no |
| `list_labels` | read | no |
| `list_drafts` | read | no |
| `get_draft` | read | no |
| `create_draft` | write | yes, the user confirms each call |
| `update_draft` | write | yes, the user confirms each call |
| `send_message` | write | yes, the user confirms each call |
| `reply` | write | yes, the user confirms each call |
| `forward` | write | yes, the user confirms each call |
| `label_thread` | write | yes, the user confirms each call |
| `unlabel_thread` | write | yes, the user confirms each call |
| `label_message` | write | yes, the user confirms each call |
| `unlabel_message` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Google. No third-party or community server is wrapped.
- **Auth:** BYO OAuth client (Google Workspace **internal** app in the customer's own Cloud project). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Google and in
  the room conversation where the agent uses it.
- Google terms apply: the customer accepts the Google APIs Terms of Service and the **Google Workspace AI Tools Addendum** (https://workspace.google.com/terms/ai-tools), which governs agent use of Google's MCP servers, plus the Google API Services User Data Policy.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Users: https://myaccount.google.com/permissions. Admins: Admin console > Security > Access and data control > API controls.
