# Google Workspace connectors: shared OAuth client setup

Applies to `google-sheets`, `gmail`, `google-drive`, `google-calendar` and `google-docs`. Each
connector talks to Google's **own hosted MCP server** for that product (verified live 2026-12-29):

| Connector | MCP endpoint | MCP service | Product API |
|---|---|---|---|
| google-sheets | `https://sheetsmcp.googleapis.com/mcp/v1` | `sheetsmcp.googleapis.com` | `sheets.googleapis.com` |
| gmail | `https://gmailmcp.googleapis.com/mcp/v1` | `gmailmcp.googleapis.com` | `gmail.googleapis.com` |
| google-drive | `https://drivemcp.googleapis.com/mcp/v1` | `drivemcp.googleapis.com` | `drive.googleapis.com` |
| google-calendar | `https://calendarmcp.googleapis.com/mcp/v1` | `calendarmcp.googleapis.com` | `calendar-json.googleapis.com` |
| google-docs | `https://docsmcp.googleapis.com/mcp/v1` | `docsmcp.googleapis.com` | `docs.googleapis.com` |

Source: https://developers.google.com/workspace/guides/configure-mcp-servers. No relay-http
fallback is needed: Google hosts an MCP server for all five products.

## Who can use these connectors

- **Google Workspace organisations only.** The OAuth client is an **Internal** app in the
  customer's own Google Cloud project. Internal apps skip Google verification and only users of
  that Workspace organisation can connect.
- **Consumer `@gmail.com` accounts are not workable.** They cannot use an Internal app. An
  External app with Gmail or Drive restricted scopes needs Google verification and a CASA
  security assessment; Testing mode caps at 100 hand-listed users and refresh tokens expire after
  7 days. PrivOS does not take on that path, and BYO puts its cost on the customer.

## Steps (once per customer workspace; one client serves all five connectors)

1. **Project:** in the customer's Google Workspace organisation, create or pick a Cloud project at
   https://console.cloud.google.com/projectcreate.
2. **Enable APIs:** for each connector you install, enable the product API and its MCP service
   (table above) at https://console.cloud.google.com/apis/library.
3. **Consent screen:** Google Auth Platform > Branding / Audience: user type **Internal**. Add only
   the scopes of the connectors you install (each connector's `setup.md` lists them).
4. **Client:** Google Auth Platform > Clients > Create client: type **Web application**. Tick
   **"Use this client for an AI-powered agent"**. Authorised redirect URI:
   `https://<workspace>/api/v1/connectors.oauth.callback/google`
   (roxane-dev: `https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/google`).
   Google's MCP servers support no dynamic client registration, so this static client is required.
5. **Paste into PrivOS:** Administration > Connectors > OAuth clients > Google: Client ID and
   Client secret. PrivOS requests `access_type=offline` and `prompt=consent` for a refresh token.
6. **Admin console (optional hardening):** Security > Access and data control > API controls >
   mark the client as Trusted, or limit it to an organisational unit.

## Terms the customer accepts

- Google APIs Terms of Service: https://developers.google.com/terms
- **Google Workspace AI Tools Addendum**: https://workspace.google.com/terms/ai-tools. It
  supplements the API terms for AI agents and governs use of Google's MCP servers: agents must use
  Google's MCP servers (unless a Workspace admin certifies the internal-use exception), user data
  may not train models, and data must be deleted when access is revoked. The effective date is not
  printed on the page; check it before go-live.
- Google API Services User Data Policy: https://developers.google.com/terms/api-services-user-data-policy
- Google asks MCP clients to screen prompts and responses (Model Armor or an equivalent):
  https://developers.google.com/workspace/guides/configure-mcp-security

PrivOS matches these: `dataUse` is `training: false, indexing: false`, and uninstall deletes
stored tokens and revokes the vault binding.

## Revoke

Users: https://myaccount.google.com/permissions. Admins: Admin console > Security > API controls >
App access control. The redirect route `connectors.oauth.callback` is the proposed Hub route
(spec gap 6) and does not exist yet.
