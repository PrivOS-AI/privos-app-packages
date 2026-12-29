# Telegram connector (Bot API)

Lets a room agent act as the customer's own Telegram bot over the official Bot API
(https://core.telegram.org/bots/api). Clean-room build from the Bot API docs; no community
server or SDK.

| Tool | Bot API method | Access | Confirm |
|---|---|---|---|
| `getMe` | `GET /getMe` | read | no |
| `getUpdates` | `GET /getUpdates?offset&limit&timeout=0` | read | no |
| `sendMessage` | `POST /sendMessage {chat_id, text}` | write | yes, the user confirms each call |

- **Runtime:** `relay-http`. There is no MCP server. Each tool is one call to
  `<relay>/api.telegram.org/<method>`.
- **Token in the path:** the Bot API takes the token in the URL path. The vault relay renders
  `/bot<token>` itself for `api.telegram.org` (host-keyed rule `PATH_SECRET_HOSTS` in
  privos-sandbox `credential-injector.ts`). The agent holds only a relay token, the token
  must be URL-path safe or the relay refuses it (`invalid-template`), a caller-supplied
  `/bot…` segment cannot replace it, and the response echo scan always masks it. The token
  never appears in a room config, a tool argument or a log line.
- **Events:** Telegram webhook verified by the shared `secret_token`
  (`X-Telegram-Bot-Api-Secret-Token`), compared in constant time by
  [webhook/verify.mjs](webhook/verify.mjs) (tests: `node --test webhook/verify.test.mjs`).
  The Hub registers the webhook at install with `setWebhook` (see `events[].register` in
  `connector.json`); the agent never sees the secret. The Hub endpoint (spec gap 7) must
  answer 401 on a mismatch and 200 quickly on success.
- **Data use:** PrivOS does not train on or index connector data. Messages stay in
  Telegram and in the room conversation where the agent uses them.

## Testing

- L1: the Bot API answers an unknown token with `401 Unauthorized: invalid token specified`.
  Through the real vault relay with a dummy token, `getMe` returns that 401, which also
  proves the relay rendered the token into the path (without it Telegram answers 404).
- L2 needs a customer bot token from @BotFather in `TELEGRAM_BOT_TOKEN` and a test chat id
  in `test.json` (`testChatId`, a chat that has messaged the bot), then
  `node connectors/_tools/selftest.mjs connectors/telegram`.

## Uninstall

Uninstall calls `deleteWebhook`, removes the webhook endpoint and secret, and revokes the vault
binding and deletes the stored token. Then revoke the token in @BotFather
(`/mybots` > bot > API Token > Revoke current token).
