# Telegram connector: credential setup

No OAuth client is involved. The customer creates its own bot with @BotFather and puts the
bot token in the PrivOS vault. PrivOS registers no bot.

```
Console URL:        https://t.me/BotFather (Telegram app: /newbot, /mybots)
App type:           Telegram bot (Bot API token)
Redirect URI:       none (no OAuth)
Scopes (read):      no scopes; a bot token can do everything the bot can. Limit what the bot sees
                    with BotFather /setprivacy (Enable = in groups the bot only gets commands,
                    replies and mentions) and by adding it only to the chats it needs.
Scopes (write):     same token; every write tool (sendMessage) asks the user to confirm.
Consent / test users: none at Telegram. A user must message the bot first (or add it to a group)
                    before the bot can write to that chat.
Token lifetime:     no expiry; rotate with BotFather /revoke (old token stops at once), then
                    vault kind: rotate
Paste into PrivOS:  vault secure form from the connector install (room or shared scope),
                    host api.telegram.org. Never paste the token into a chat or a room config.
Revoke:             @BotFather > /mybots > <bot> > API Token > Revoke current token
```

## Steps

1. In Telegram open @BotFather, send `/newbot`, choose a name and a username ending in `bot`.
   BotFather answers with the token.
2. Optional but recommended: `/setprivacy` > Enable, `/setjoingroups` > Disable if the bot
   must not be added to other groups.
3. In PrivOS install the connector (room or workspace) and paste the token into the vault
   secure form. The binding is host `api.telegram.org`, path prefix `/`, methods GET and POST.
   The relay puts the token into the URL path (`/bot<token>/<method>`) itself; the agent
   calls `<relay>/api.telegram.org/getMe` and never sees the token.
4. Inbound (optional): the install creates a room-bound webhook URL and a random
   `secret_token`, and the Hub calls `setWebhook` with both. Telegram then sends the secret
   in `X-Telegram-Bot-Api-Secret-Token` on every update; PrivOS refuses updates without the
   exact value. While a webhook is set, `getUpdates` does not work (Telegram rule): use one
   or the other.
