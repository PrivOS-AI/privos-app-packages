# GoHighLevel connector: credential setup

## Option A: Private Integration Token

1. Sub-account > Settings > Private Integrations > Create new integration.
2. Scopes: View Contacts, View Conversations, View Opportunities, View Calendars (read); add Edit
   Contacts, Edit Conversations / Messages, Edit Opportunities, Edit Calendar Events only for writes.
3. PrivOS vault secure form: host `services.leadconnectorhq.com`, prefix `/mcp/`, auth Bearer;
   the install form takes the sub-account `locationId` (sent as the `locationId` header).

## Option B: marketplace app (BYO)

```
Console URL:        https://marketplace.gohighlevel.com > My Apps > Create App (customer's agency account)
App type:           Private marketplace app, OAuth 2.0 authorization code, distribution: sub-account
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/gohighlevel
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/gohighlevel
Scopes (read):      contacts.readonly conversations.readonly opportunities.readonly calendars.readonly locations.readonly
Scopes (write):     contacts.write conversations.write conversations/message.write opportunities.write calendars/events.write
Consent / test users: a private app installs only in the developer's own agency/sub-accounts; no review
Token lifetime:     access token about 24 h + refresh token (check HighLevel docs)
Paste into PrivOS:  Administration > Connectors > OAuth clients > GoHighLevel: Client ID, Client secret
Revoke:             uninstall the app from the sub-account; PIT: Settings > Private Integrations
```

Verify before a live install: HighLevel's current MCP docs (https://marketplace.gohighlevel.com/docs/other/mcp)
describe sign-in endpoints `/mcp/<client>/v2`. If the `/mcp/` endpoint stops accepting a PIT,
switch `runtime.url` to the documented endpoint for a generic client.
