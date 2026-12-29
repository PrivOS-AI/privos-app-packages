# GitHub connector

Lets a room agent list, read, search, create and comment on GitHub issues through GitHub's
own hosted MCP server (`https://api.githubcopilot.com/mcp/`, toolsets `issues,repos`).
Every request goes through the PrivOS vault relay; the agent only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `list_issues`, `issue_read`, `search_issues` | read | no |
| `issue_write`, `add_issue_comment` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by GitHub (wraps `github/github-mcp-server` 2.4.2, MIT).
- **Auth:** fine-grained PAT in the vault, or a BYO OAuth client. See [setup.md](setup.md).
- **Events:** optional GitHub webhook, verified by HMAC-SHA256 (`X-Hub-Signature-256`).
- **Data use:** PrivOS does not train on or index connector data. Data stays in GitHub
  and in the room conversation where the agent uses it.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding, deletes any stored
OAuth tokens and the webhook endpoint. Then revoke the token or app on GitHub:
https://github.com/settings/applications (OAuth / GitHub Apps) or
https://github.com/settings/personal-access-tokens (fine-grained PATs).
