# Google Calendar connector: OAuth client setup

Shared steps for all five Google connectors (project, consent screen, client, terms) are in
[../_shared/google-workspace-setup.md](../_shared/google-workspace-setup.md). Do those first.
This page only lists what is specific to Google Calendar.

```
Console URL:        https://console.cloud.google.com/apis/credentials (customer's own Cloud project)
APIs to enable:     calendar-json.googleapis.com and calendarmcp.googleapis.com (the Google Calendar MCP service)
App type:           OAuth client ID, "Web application", user type Internal; tick
                    "Use this client for an AI-powered agent" (Google Auth Platform > Clients)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/google
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/google
Scopes (read):      https://www.googleapis.com/auth/calendar.calendarlist.readonly
                    https://www.googleapis.com/auth/calendar.events.readonly
                    https://www.googleapis.com/auth/calendar.events.freebusy
Scopes (write):     https://www.googleapis.com/auth/calendar.events
Consent / test users: Internal user type = only users of the customer's Google Workspace
                    organisation, no Google verification. Consumer @gmail.com accounts are NOT
                    workable (see the shared guide).
Token lifetime:     access token about 1 h; refresh token via access_type=offline + prompt=consent,
                    valid until revoked or unused for 6 months
Paste into PrivOS:  Administration > Connectors > OAuth clients > Google: Client ID, Client secret
                    (one client serves all five Google connectors)
Revoke:             users https://myaccount.google.com/permissions; admins Admin console > API controls
```

MCP endpoint: `https://calendarmcp.googleapis.com/mcp/v1` (Google-hosted, verified live 2026-12-29).

The redirect route `connectors.oauth.callback` is the proposed Hub route (spec gap 6). It does
not exist yet, so a live install waits for it.
