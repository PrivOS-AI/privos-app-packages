# Stripe connector

Read Stripe data and make approved Stripe API writes through Stripe's hosted MCP server. Endpoint: `https://mcp.stripe.com`. Every request goes through the PrivOS vault relay; the agent
only holds a relay token.

| Tool | Access | Confirm |
|---|---|---|
| `get_stripe_account_info` | read | no |
| `stripe_api_read` | read | no |
| `stripe_api_search` | read | no |
| `stripe_api_write` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, vendor-hosted by Stripe. No third-party or community server is wrapped.
- **Auth:** Stripe **agent API key** with restricted permissions (least privilege) in the vault. See [setup.md](setup.md).
- **Data use:** PrivOS does not train on or index connector data. Data stays in Stripe and in
  the room conversation where the agent uses it.
- From 2027-01-11 Stripe MCP refuses full secret keys and non-agent restricted keys (401). Use only an agent key.
- `stripe_api_write` covers every write (customers, payment links, refunds); PrivOS asks the user to confirm each call, and Stripe asks a human to confirm refunds.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes any stored OAuth
tokens. Then revoke access at the vendor: Dashboard > Developers > API keys > roll or delete the agent key; OAuth sessions under user settings.
