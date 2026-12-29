# n8n connector (your own instance)

Lets a room agent find, inspect, publish and run workflows on the customer's own n8n
instance through that instance's built-in, instance-level MCP server. PrivOS is only a
client: no n8n code, community MCP project, node, text or icon is bundled or ported.

| Tool | Access | Confirm |
|---|---|---|
| `search_workflows`, `get_workflow_details`, `search_workflow_executions`, `get_workflow_execution` | read | no |
| `execute_workflow`, `publish_workflow`, `unpublish_workflow` | write | yes, the user confirms each call |

- **Runtime:** remote MCP, customer-hosted (URL given at install), through the vault relay.
- **Auth:** the instance MCP access token as `Authorization: Bearer`; see [setup.md](setup.md).
- **Exposure:** only workflows marked "Available in MCP" in n8n are visible. The instance
  MCP server lists more tools than the seven above (for example workflow building and
  credential listing); the connector declares only these seven. Until the platform filters
  Room MCP tools by manifest, keep the n8n token on an instance or project the room may
  fully use.
- **Data use:** PrivOS does not train on or index workflow data or execution results.

## Uninstall

Uninstall removes the room MCP entries, revokes the vault binding and deletes the stored
token. Then rotate the token in n8n (Settings > Instance-level MCP), or turn instance MCP
off.
