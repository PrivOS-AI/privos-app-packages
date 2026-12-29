# Zoom connector: OAuth client setup

```
Console URL:        https://marketplace.zoom.us > Develop > Build App > General App (customer's account)
App type:           General app, user-managed, OAuth authorization code + PKCE S256
                    (no dynamic registration; Server-to-Server apps do not work with the MCP server)
Redirect URI:       https://<workspace>/api/v1/connectors.oauth.callback/zoom
                    roxane-dev: https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/zoom (also add it to the OAuth allow list)
Scopes (read):      meeting:read:search meeting:read:assets cloud_recording:read:list_user_recordings
                    cloud_recording:read:content
Scopes (write):     meeting:write:meeting meeting:update:meeting meeting:delete:meeting
Consent / test users: an unpublished app installs only in the developer's own account; an account
                    admin may need to pre-approve the app (Zoom App Marketplace > Manage)
Token lifetime:     access token 1 h; refresh token 90 days, rotates on each refresh
Paste into PrivOS:  Administration > Connectors > OAuth clients > Zoom: Client ID, Client secret
Revoke:             https://marketplace.zoom.us/user/installed > Remove; token revoke https://zoom.us/oauth/revoke
```

Protected-resource metadata: `https://zoom.us/.well-known/oauth-protected-resource/mcp/meeting/streamable`
(authorization server `https://zoom.us`). The callback route is the proposed Hub route (spec gap 6).
