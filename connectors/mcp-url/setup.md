# Any MCP server (URL): credential setup

PrivOS registers no OAuth client. The workspace either pastes a token for the MCP server,
or registers its own OAuth client with the server's authorization server (BYO client).

## Option A: token or API key

1. Create a token in the MCP server operator's console with the narrowest scope it offers
   (read-only if the agent only reads).
2. In PrivOS, install the connector with the server URL and pick the auth style:
   `Authorization: Bearer <token>` or a custom header (for example `X-Api-Key`).
3. Paste the token into the vault secure form (room scope for one room, shared scope for
   the workspace). The relay binding covers only the URL's host and path prefix.

## Option B: OAuth 2.1 (BYO client)

PrivOS discovers the authorization server from the MCP server itself:

1. `POST <url>` `initialize` without a token returns `401` with
   `WWW-Authenticate: Bearer resource_metadata="..."` (RFC 9728). If that header is absent,
   PrivOS reads `<origin>/.well-known/oauth-protected-resource`.
2. The metadata lists `authorization_servers`; PrivOS reads
   `<auth server>/.well-known/oauth-authorization-server` for the authorize and token URLs.
3. Dynamic client registration is **not** used. Register a client by hand:

```
Console URL:        the MCP server operator's OAuth / developer settings
App type:           OAuth 2.1 confidential web client, authorization code + PKCE (S256)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/mcp-url
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/mcp-url
Scopes (read):      the read scopes listed in scopes_supported of the protected-resource metadata
Scopes (write):     the write scopes from the same list, only if needed
Consent / test users: per operator policy
Token lifetime:     per operator; PrivOS refreshes before expiry and rotates the vault binding
Paste into PrivOS:  Administration > Connectors > OAuth clients > MCP URL (<host>): Client ID, Client secret
Revoke:             the operator's console (connected apps / OAuth grants)
```

The callback route is the proposed Hub route (spec gap 6) and does not exist yet; until
then use Option A.

## Tools and confirmation

Tools are read from the server's `tools/list` at install time. A tool counts as **read**
only when the server marks it `readOnlyHint: true`; every other tool is treated as a write
tool and the user confirms each call.
