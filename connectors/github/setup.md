# GitHub connector: credential setup

PrivOS registers no GitHub app. Each workspace uses its own fine-grained token or its own
OAuth client ("bring your own client").

## Option A: fine-grained personal access token (works today)

1. Open https://github.com/settings/personal-access-tokens/new.
2. Resource owner: your organisation. Repository access: **Only select repositories**.
3. Permissions: **Issues: Read and write**, **Metadata: Read** (add **Pull requests:
   Read and write** only if the agent should touch pull requests). Pick a short expiry.
4. In PrivOS, open the vault secure form from the connector install (room scope for one
   room, shared scope for the workspace). Host `api.githubcopilot.com`, path prefix
   `/mcp/`, auth **Bearer**. Paste the token there and nowhere else.

## Option B: OAuth client (BYO)

```
Console URL:        https://github.com/organizations/<org>/settings/apps/new (GitHub App, recommended)
                    or https://github.com/organizations/<org>/settings/applications/new (OAuth App)
App type:           GitHub App (fine-grained permissions, user tokens expire, refresh token issued)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/github
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/github
Scopes (read):      GitHub App: Metadata read, Issues read. OAuth App: repo (cannot split read/write)
Scopes (write):     GitHub App: Issues read/write (+ Pull requests read/write if needed). OAuth App: repo
Consent / test users: no vendor review; an organisation may require owner approval for OAuth Apps
                    (third-party application restrictions)
Token lifetime:     GitHub App user tokens: 8 h access + refresh token (check current GitHub docs);
                    OAuth App tokens do not expire until revoked
Paste into PrivOS:  Administration > Connectors > OAuth clients > GitHub: Client ID, Client secret
Revoke:             https://github.com/settings/applications, or uninstall the GitHub App
```

The redirect route `connectors.oauth.callback` is the proposed Hub route (spec gap 6). It
does not exist yet; until it ships, use Option A.

## Webhook (optional)

Repository > Settings > Webhooks > Add webhook. Payload URL and secret come from the
PrivOS connector install. Content type `application/json`. PrivOS verifies
`X-Hub-Signature-256` (HMAC-SHA256, `sha256=` prefix) and refuses unsigned deliveries.
