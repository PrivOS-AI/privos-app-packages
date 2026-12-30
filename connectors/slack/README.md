# Slack connector

Search and read Slack conversations and post messages through Slack's hosted MCP server. Endpoint: `https://mcp.slack.com/mcp`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `slack_search_public` | read | no |
| `slack_read_channel` | read | no |
| `slack_read_thread` | read | no |
| `slack_send_message` | write | yes, the user confirms each call |
| `slack_send_message_draft` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Slack. No third-party or community server is wrapped.
- **Auth:** User OAuth through the customer's **own internal Slack app**, created from the shipped [slack-app-manifest.yaml](slack-app-manifest.yaml). See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Slack and in
  the room conversation where the agent uses it.
- Tool names come from public catalogs; Slack's docs do not list them all. `tools/list` with a real token confirms them at L2, and the manifest is corrected then.
- Decision: each customer builds an internal app from our manifest. A single shared PrivOS app is not offered, because PrivOS registers no vendor app and Slack refuses unlisted (non-Marketplace, non-internal) apps on its MCP server.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Members: workspace > Settings & administration > Manage apps. Admins uninstall the internal app at https://slack.com/apps/manage.
