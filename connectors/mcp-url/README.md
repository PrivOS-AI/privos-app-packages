# Any MCP server (URL) connector (generic)

Connects a room agent to a customer-chosen remote MCP server over Streamable HTTP (or
legacy SSE). The credential stays in the PrivOS vault; the Room MCP entry points at
`<room proxy>/vault-relay/<host>/<path>` and the relay injects it.

| Tool | Access | Confirm |
|---|---|---|
| Tools with `readOnlyHint: true` | read | no |
| Every other tool the server lists | write | yes, the user confirms each call |

- **Runtime:** remote MCP, customer-hosted, URL given at install.
- **Auth:** Bearer token, custom header, or OAuth 2.1 with a BYO client and RFC 9728
  discovery. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index data from the server.
- **Limits:** the relay refuses loopback and private addresses (SSRF guard), so the server
  must have a public hostname. `test-server/server.mjs` is a loopback-only test fixture.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes stored OAuth
tokens. Revoke the token or OAuth grant in the MCP server operator's console too.
