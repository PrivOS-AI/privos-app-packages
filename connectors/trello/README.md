# Trello connector

Lets a room agent work with Trello boards, lists and cards over the Trello REST API
(https://developer.atlassian.com/cloud/trello/rest/). Clean-room build from the Atlassian
docs; no community server.

| Tool | REST call | Access | Confirm |
|---|---|---|---|
| `list_boards` | `GET /1/members/me/boards` | read | no |
| `get_board` | `GET /1/boards/{boardId}` | read | no |
| `list_lists` | `GET /1/boards/{boardId}/lists` | read | no |
| `list_cards` | `GET /1/lists/{listId}/cards` | read | no |
| `get_card` | `GET /1/cards/{cardId}` | read | no |
| `search` | `GET /1/search?query=` | read | no |
| `create_card` | `POST /1/cards` | write | yes |
| `update_card` | `PUT /1/cards/{cardId}` (name, desc, idList to move, due, closed to archive) | write | yes |
| `add_comment` | `POST /1/cards/{cardId}/actions/comments` | write | yes |

- **Runtime:** `relay-http`. There is no MCP server; the vault relay adds the
  `Authorization: OAuth oauth_consumer_key=…, oauth_token=…` header. The agent holds only
  a relay token.
- **No delete tool.** Archiving a card is `update_card` with `closed: true`, after the user
  confirms.
- **Events:** not shipped. Trello signs webhooks with HMAC-SHA1 over body + callback URL
  (`X-Trello-Webhook`), which the `privos-connector/v1` verifier rules do not allow yet
  (hmac-sha256 or shared-secret only).
- **Data use:** PrivOS does not train on or index connector data.

## Testing

- L1: `GET https://api.trello.com/1/members/me` without credentials answers `400 invalid key`;
  with a well-formed but unknown `Authorization: OAuth …` header it answers `401 invalid key`,
  which shows Trello parses the header form this connector uses.
- L2 needs a customer API key and user token for a test account in `TRELLO_AUTH_HEADER` (the
  composed header value) and a throwaway card id in `test.json`, then
  `node connectors/_tools/selftest.mjs connectors/trello`.

## Uninstall

Uninstall revokes the vault binding and deletes the stored key and token. Then the user revokes
the token at https://trello.com/u/<username>/account > Applications. The key owner can also
regenerate the API key at https://trello.com/apps/admin.
