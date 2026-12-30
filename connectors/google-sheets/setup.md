# Google Sheets connector: OAuth client setup

Shared steps for all five Google connectors (project, consent screen, client, terms) are in
[../_shared/google-workspace-setup.md](../_shared/google-workspace-setup.md). Do those first.
This page only lists what is specific to Google Sheets.

```
Console URL:        https://console.cloud.google.com/apis/credentials (customer's own Cloud project)
APIs to enable:     sheets.googleapis.com and sheetsmcp.googleapis.com (the Google Sheets MCP service)
App type:           OAuth client ID, "Web application", user type Internal; tick
                    "Use this client for an AI-powered agent" (Google Auth Platform > Clients)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/google
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/google
Scopes (read):      https://www.googleapis.com/auth/spreadsheets.readonly
                    https://www.googleapis.com/auth/drive.readonly
Scopes (write):     https://www.googleapis.com/auth/spreadsheets
                    https://www.googleapis.com/auth/drive.file
Consent / test users: Internal user type = only users of the customer's Google Workspace
                    organisation, no Google verification. Consumer @gmail.com accounts are NOT
                    workable (see the shared guide).
Token lifetime:     access token about 1 h; refresh token via access_type=offline + prompt=consent,
                    valid until revoked or unused for 6 months
Paste into PrivOS:  Administration > Connectors > OAuth clients > Google: Client ID, Client secret
                    (one client serves all five Google connectors)
Revoke:             users https://myaccount.google.com/permissions; admins Admin console > API controls
```

MCP endpoint: `https://sheetsmcp.googleapis.com/mcp/v1` (Google-hosted, verified live 2026-12-29).

The redirect route `connectors.oauth.callback` is the proposed Hub route (spec gap 6). It does
not exist yet, so a live install waits for it.
