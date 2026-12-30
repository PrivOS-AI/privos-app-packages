# HTTP / REST connector (generic)

Gives a room agent access to any REST API with a credential held in the PrivOS vault.
The agent calls `<relay>/<host>/<path>`; the relay checks host, path prefix and method
against the binding and injects the key. The agent never sees the key.

| Tool | Access | Confirm |
|---|---|---|
| `http_get` | read | no |
| `http_post`, `http_put`, `http_patch`, `http_delete` | write | yes, the user confirms each call |

- **Runtime:** `relay-http` (no MCP server; the vault relay itself is the transport).
- **Auth:** Bearer, Basic, custom header or query parameter. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index data fetched through this connector.

## Inbound webhook: endpoint contract

The verifier is [webhook/verify.mjs](webhook/verify.mjs) (unit tests in
`webhook/verify.test.mjs`, run with `node --test webhook/verify.test.mjs`). The Hub endpoint
that receives deliveries (spec gap 7, not built yet) must:

1. Accept `POST /api/v1/connectors.webhook/<installId>` and read the **raw** body bytes.
2. Look up the install's webhook secret from the vault; never log it.
3. Call `verifyWebhook({ body, secret, signature: req.headers[<verify.header>], prefix,
   encoding, timestamp: req.headers[<verify.timestampHeader>] })` with the manifest's
   `events[].verify` settings.
4. On `{ ok: false }` answer `401` and drop the event. On success answer `204` quickly,
   then post the event into the bound room or trigger the room agent.
5. Cap the body size (e.g. 1 MB) before hashing.

## Uninstall

Uninstall revokes the vault binding, deletes the stored key and the webhook endpoint and
secret. PrivOS cannot reach an unknown provider's revoke API: revoke or rotate the key in
the provider's console as well.
