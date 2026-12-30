# Calendar (CalDAV) connector: credential setup

No OAuth client. The connector logs in to the CalDAV server with a username and an **app
password**. (Google Calendar and Microsoft 365 use their own OAuth connectors.)

```
Console URL:        the provider's account security page (see the table below)
App type:           app password (or the account password on self-hosted servers)
Redirect URI:       none (no OAuth)
Scopes (read):      access level "read-only"
Scopes (write):     "no-send": change events and tasks, never email attendees; "everything": also invitations
Consent / test users: none at PrivOS
Token lifetime:     app passwords last until revoked; rotate in the vault (kind: rotate)
Paste into PrivOS:  room vault secure form of the connector install (the password only)
Revoke:             delete the app password at the provider
```

| Provider | Server URL | Where to create the app password |
|---|---|---|
| iCloud | `https://caldav.icloud.com` | https://account.apple.com > Sign-In and Security > App-Specific Passwords |
| Fastmail | `https://caldav.fastmail.com` | Settings > Privacy & Security > Integrations > App passwords (CalDAV access) |
| Nextcloud | `https://<host>/remote.php/dav` | Personal settings > Security > Devices & sessions > Create new app password |
| Radicale / Baïkal / self-hosted | your server URL | your server's user management |

Minimal permissions: start with `read-only`. For a per-calendar limit, give the connector
a CalDAV user that can only see the calendars the room needs. Every create, update,
complete or delete asks the user to confirm.
