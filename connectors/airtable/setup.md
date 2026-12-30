# Airtable connector: credential setup

## Option A: personal access token (works today)

1. https://airtable.com/create/tokens > Create token.
2. Scopes: `data.records:read`, `schema.bases:read` (+ `data.records:write` for writes).
   Access: only the bases the agent needs.
3. PrivOS vault secure form: host `mcp.airtable.com`, prefix `/mcp`, auth Bearer.

## Option B: OAuth integration (BYO)

```
Console URL:        https://airtable.com/create/oauth (customer's own Airtable account)
App type:           Airtable OAuth integration, authorization code + PKCE S256
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/airtable
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/airtable
Scopes (read):      data.records:read schema.bases:read data.recordComments:read workspacesAndBases:read
Scopes (write):     data.records:write data.recordComments:write
Consent / test users: no Airtable review for a private integration; the user picks bases at consent
Token lifetime:     access token 60 min, refresh token 60 days (rotating)
Paste into PrivOS:  Administration > Connectors > OAuth clients > Airtable: Client ID, Client secret
Revoke:             https://airtable.com/create/tokens (PAT) or the integration page (OAuth)
```

Airtable also supports dynamic client registration (`https://airtable.com/oauth2/v1/register`);
PrivOS does not use it, a BYO client keeps the customer in control. The callback route is the
proposed Hub route (spec gap 6) and does not exist yet.
