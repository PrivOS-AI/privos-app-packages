# Slack connector: OAuth client setup

PrivOS registers no Slack app. Each customer workspace imports the shipped manifest as its own
**internal** app. Slack lets only Marketplace apps and internal apps use its MCP server.

```
Console URL:        https://api.slack.com/apps > Create New App > From a manifest > pick YOUR workspace
App type:           internal Slack app (not distributed), user-token OAuth; then Agents >
                    "Slack Model Context Protocol (MCP) Server" > On
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/slack
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/slack (already in slack-app-manifest.yaml; change it to your host)
Scopes (read):      search:read.public search:read.private search:read.im search:read.mpim
                    search:read.files search:read.users channels:history groups:history
                    im:history mpim:history channels:read users:read files:read canvases:read
Scopes (write):     chat:write canvases:write reactions:write
Consent / test users: per-workspace review: if the workspace has app approval on, a workspace admin
                    must approve the app and can approve or restrict per scope; a restricted scope
                    removes the tools that need it. Enterprise Grid: an org admin approves it per
                    workspace. Tool use shows up in the audit logs.
Token lifetime:     token rotation on (manifest): user access token 12 h + refresh token
Paste into PrivOS:  Administration > Connectors > OAuth clients > Slack: Client ID, Client secret
                    (Basic Information > App Credentials)
Revoke:             members: Manage apps; admins: https://slack.com/apps/manage > the app > Remove
```

OAuth endpoints (from https://mcp.slack.com/.well-known/oauth-authorization-server, 2026-12-29):
authorize `https://slack.com/oauth/v2_user/authorize`, token `https://slack.com/api/oauth.v2.user.access`, PKCE S256.

Why not one shared app: a shared app would be a PrivOS-registered vendor app (out of policy), and
an unlisted distributed app is refused by Slack's MCP server. The manifest keeps setup to one import.

The redirect route `connectors.oauth.callback` is the proposed Hub route (spec gap 6). It does
not exist yet.
