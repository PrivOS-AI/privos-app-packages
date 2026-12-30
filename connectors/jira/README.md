# Jira connector

Read, create and comment on Jira issues through Atlassian's hosted Rovo MCP server. Endpoint: `https://mcp.atlassian.com/v1/mcp`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `getJiraIssue` | read | no |
| `createJiraIssue` | write | yes, the user confirms each call |
| `addOrEditJiraIssueComment` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Atlassian. No third-party or community server is wrapped.
- **Auth:** Atlassian API token (Basic `email:token`) or a service-account API key (Bearer), enabled by an org admin. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Atlassian and in
  the room conversation where the agent uses it.
- Only tool names confirmed on Atlassian's supported-tools page are declared. The JQL search tool is not listed there today, so it is not declared; add it after `tools/list` with a real credential confirms its name.
- Atlassian also serves `/v2/mcp` (it advertises RFC 9728 metadata; `/v1/mcp` does not). This package uses `/v1/mcp` as specified; move to `/v2/mcp` once Atlassian marks it current.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: API tokens: https://id.atlassian.com/manage-profile/security/api-tokens. Admins: Atlassian Administration > Connectors > Atlassian MCP server.
