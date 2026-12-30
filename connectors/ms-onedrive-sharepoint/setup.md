# Microsoft OneDrive / SharePoint connector: OAuth client setup (bring your own Entra ID app)

PrivOS registers no Microsoft app. Each customer registers its own **single-tenant** app in
its own Microsoft Entra ID tenant and pastes the client ID and secret into PrivOS. Every
agent call then runs as the signed-in user, with delegated permissions only.

```
Console URL:        https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade
                    (Entra admin center > Identity > Applications > App registrations > New registration)
App type:           Web application, single tenant ("Accounts in this organizational directory only"),
                    with a client secret (Certificates & secrets > New client secret)
Redirect URI:       platform "Web": https://<workspace>/api/v1/connectors.oauth.callback/ms-onedrive-sharepoint
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/ms-onedrive-sharepoint
Scopes (read):      openid offline_access User.Read Files.Read Sites.Read.All
Scopes (write):     Files.ReadWrite Sites.ReadWrite.All (add these only when the agent must write)
Consent / test users: Files.Read, Files.ReadWrite, Sites.Read.All and Sites.ReadWrite.All do not need admin consent by default as delegated permissions; the agent reaches only what the signed-in user can reach. Tenants that want to limit SharePoint to chosen sites can use Sites.Selected instead (admin grants per site); tenant-wide site search then stops working.
Token lifetime:     access token about 60-90 minutes; refresh token (offline_access) has no fixed
                    lifetime for a Web app but is revoked on password reset or admin revoke. The
                    PrivOS broker refreshes before expiry and rotates the vault binding.
Paste into PrivOS:  Administration > Connectors > OAuth clients > Microsoft: Client ID
                    (Application ID), Client secret, Tenant ID (Directory ID)
Revoke:             users: https://myapps.microsoft.com/ ; admins: Entra admin center >
                    Enterprise applications > <your app> > Permissions (revoke), or delete the app
```

## Steps

1. Entra admin center > App registrations > **New registration**. Name it e.g.
   "PrivOS Microsoft OneDrive / SharePoint". Supported account types: **Accounts in this organizational directory
   only (single tenant)**. Redirect URI: platform **Web**, the exact URI above. Microsoft
   matches it case-sensitively and exactly (error `AADSTS50011` otherwise).
2. **API permissions > Add a permission > Microsoft Graph > Delegated permissions**: add the
   read scopes, and the write scopes only if the agent must write. Never add Application
   permissions: they would reach every mailbox or drive in the tenant.
3. If your tenant restricts user consent, click **Grant admin consent for <tenant>**.
4. **Certificates & secrets > New client secret**. Copy the value once; set a short expiry
   and note the date.
5. In PrivOS: paste Client ID, Client secret and Tenant ID, install the connector in the
   room, set **Read-only** to `true` if the agent must not write, and click **Connect**.
   PrivOS uses the authorization-code flow with PKCE (S256) against
   `https://login.microsoftonline.com/<tenant>/oauth2/v2.0/authorize` and `/token`.

The callback route `connectors.oauth.callback` is the proposed Hub route (spec gap 6) and
does not exist yet. Until it ships, this connector can only be tested with an access token
obtained by the customer for a test user (see README, "Testing").
