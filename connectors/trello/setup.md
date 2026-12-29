# Trello connector: credential setup

PrivOS registers no Trello Power-Up or app. The customer uses its own Power-Up's API key
and a user token it authorises itself. Trello's REST API has no OAuth 2.0 authorization
code flow for this case: its user flow is the token authorize link below.

```
Console URL:        https://trello.com/apps/admin (Power-Up admin portal)
                    > New (or your Power-Up) > API key > Generate a new API key
App type:           Trello Power-Up with an API key; user token via the authorize link
Redirect URI:       none for the manual token (Trello shows the token on its page).
                    For a future PrivOS-driven flow: allowed origin
                    https://roxane-dev.privos.io and return_url
                    https://roxane-dev.privos.io/api/v1/connectors.oauth.callback/trello (proposed route)
Scopes (read):      read
Scopes (write):     read,write (account is never needed)
Consent / test users: the Trello user approves the authorize page; Workspace admins may
                    restrict Power-Ups in their Workspace settings
Token lifetime:     expiration=1hour | 1day | 30days | never; prefer 30days and rotate
                    (vault kind: rotate)
Paste into PrivOS:  vault secure form from the connector install: API key and user token
                    (stored together as one Authorization header value, host api.trello.com, prefix /1/)
Revoke:             https://trello.com/u/<username>/account > Applications > Revoke
```

## Steps

1. Open https://trello.com/apps/admin, create a Power-Up for your Workspace (or open an
   existing one), and generate an API key. Add `https://<workspace>` (for roxane-dev:
   `https://roxane-dev.privos.io`) to its allowed origins.
2. Signed in as the Trello user the agent should act as (use a dedicated test or service
   account where possible), open:
   `https://trello.com/1/authorize?expiration=30days&scope=read,write&response_type=token&key=<API key>`
   For read-only use `scope=read` and keep PUT/POST off the binding.
3. Approve. Trello shows the token once.
4. In PrivOS, install the connector and paste the API key and the token into the vault
   secure form. The vault stores them as
   `Authorization: OAuth oauth_consumer_key="<key>", oauth_token="<token>"` (Trello's
   documented header form) for host `api.trello.com`, path prefix `/1/`. Nothing goes into
   the URL query, so neither value can end up in an access log.

Source: https://developer.atlassian.com/cloud/trello/guides/rest-api/authorization/
