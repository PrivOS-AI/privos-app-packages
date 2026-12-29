# Microsoft OneDrive / SharePoint connector

Lets a room agent work with Microsoft 365 OneDrive and SharePoint files and lists as the signed-in user, through
Microsoft Graph. The runtime is the open-source **Softeria ms-365-mcp-server**
(`@softeria/ms-365-mcp-server@0.208.4`, MIT, LICENSE file checked, tarball
sha256 pinned in `connector.json`), run in the room sandbox with an exact tool allow-list
(`--org-mode --enabled-tools <list>`). Only the tools below are exposed.

| Tools | Access | Confirm |
|---|---|---|
| `list-drives`, `get-drive-root-item`, `list-folder-files`, `get-drive-item`, `search-onedrive-files`, `download-bytes`, `search-sharepoint-sites`, `get-sharepoint-site`, `list-sharepoint-site-drives`, `list-sharepoint-site-lists`, `list-sharepoint-site-list-items` | read | no |
| `upload-file-content`, `create-onedrive-folder`, `move-rename-onedrive-item`, `create-sharepoint-list-item`, `update-sharepoint-list-item` | write | yes, the user confirms each call |

- **Auth:** BYO OAuth 2.0 (single-tenant Entra ID app, delegated scopes, PKCE). See
  [setup.md](setup.md). The access token reaches the server only as
  `MS365_MCP_OAUTH_TOKEN` through the vault env file; it is never written into the room
  config or logs.
- **Read-only switch:** install field `readOnly=true` sets `READ_ONLY=true`; the server then
  hides every write tool.
- **Token refresh:** the server does not refresh tokens. The Hub OAuth broker (spec gap 6)
  refreshes with the stored refresh token and rotates the vault binding; the env file is
  re-read when the MCP connection reconnects.
- **Data use:** PrivOS does not train on or index connector data. Data stays in
  Microsoft 365 and in the room conversation where the agent uses it.

## Why not a Microsoft-hosted MCP server

Checked on Microsoft Learn on 2026-12-29. **Work IQ MCP** (`https://workiq.svc.cloud.microsoft/mcp`)
is generally available, but it exposes one Copilot-style agent scope (`WorkIQAgent.Ask`) that always
needs admin consent. It is billed to the customer in Copilot Credits and needs a Global
Administrator to enable it. Writes are off by default, and Excel is not a listed workload. The
Microsoft MCP Server for IT Admins (`mcp.svc.cloud.microsoft/admin`) does not cover mail, files
or Teams. The Agent 365 workload servers are preview and marked legacy. A vendor-hosted Work IQ
variant can be added later as a separate connector for tenants that already pay for it.

## Testing

- L1 (done here): pinned tarball sha256, permissive licences of all installed dependencies,
  `tools/list` returns exactly the manifest tools with a dummy token.
- L2 needs a customer Microsoft 365 tenant: the customer's own single-tenant app (setup.md)
  and a delegated access token for a test user in `MS365_TEST_ACCESS_TOKEN`, then
  `node connectors/_tools/selftest.mjs connectors/ms-onedrive-sharepoint`. Target: a test user OneDrive; the write test creates one folder `privos-connector-selftest` in the drive root (set testDriveId in test.json).

## Uninstall

Uninstall removes the room MCP entry, revokes the vault binding and deletes the stored
access and refresh tokens. Then revoke at Microsoft: users at https://myapps.microsoft.com/,
admins under Entra admin center > Enterprise applications > <your app> > Permissions (or
delete the app registration).
