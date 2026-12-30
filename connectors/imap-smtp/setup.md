# Email (IMAP / SMTP) connector: credential setup

No OAuth client. The connector logs in with the mailbox username and an **app password**.
(Gmail and Microsoft 365 OAuth mail access belong to their own connectors.)

```
Console URL:        the mail provider's account security page (see the table below)
App type:           app password (or the mailbox password on servers without app passwords)
Redirect URI:       none (no OAuth)
Scopes (read):      access level "read-only": search, read, download only
Scopes (write):     "no-send": also drafts, flags, move, archive, trash; "everything": also send/reply/forward
Consent / test users: none at PrivOS; the provider may require 2-step verification before app passwords
Token lifetime:     app passwords last until revoked; rotate in the vault (kind: rotate)
Paste into PrivOS:  room vault secure form of the connector install (the password only)
Revoke:             delete the app password at the provider
```

| Provider | IMAP host:port | SMTP host:port | Where to create the app password |
|---|---|---|---|
| Gmail / Google Workspace | `imap.gmail.com:993` | `smtp.gmail.com:465` | https://myaccount.google.com/apppasswords (needs 2-Step Verification; a Workspace admin may disable it) |
| Fastmail | `imap.fastmail.com:993` | `smtp.fastmail.com:465` | Settings > Privacy & Security > Integrations > App passwords |
| iCloud Mail | `imap.mail.me.com:993` | `smtp.mail.me.com:587` (STARTTLS) | https://account.apple.com > Sign-In and Security > App-Specific Passwords |
| Self-hosted (Dovecot/Postfix, etc.) | your host:993 | your host:465 or 587 | your server's user management |

Minimal permissions: pick the access level the room needs. Start with `read-only`; choose
`everything` only when the agent must send mail. Every send, reply, forward, move or delete
asks the user to confirm.

Non-secret install fields (host, port, username, access level) go in the connector
install form. Only the password goes into the vault; it reaches the server process as
`IMAP_PASSWORD` through `vault.env` and is never written to the room config.
