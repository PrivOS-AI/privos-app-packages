# PrivOS App Packages

Packages for building apps on the [PrivOS](https://privos.ai) platform.

## Packages

| Package | Description |
|---------|-------------|
| [`@privos_ai/app-react`](./app-react/) | React hooks for Privos MCP apps — `usePrivosContext`, `usePrivosTool`, `useLists`, etc. |
| [`@privos_ai/app-server`](./app-server/) | Business-agnostic MCP Direct/Relay runtime — JSON-RPC, auth, Express Router, Relay client |
| [`create-privos-mcp-app`](./create-privos-mcp-app/) | CLI scaffolder — `npx create-privos-mcp-app my-app` |
| [`@privos_ai/agent-harness`](./agent-harness/) | Bridge CLI pairing a hub agent with a local ACP coding agent (Claude Code, Codex, Cursor, Goose, custom) |
| [`connectors/`](./connectors/_tools/README.md) | Pre-built connector packages (`privos-connector/v1` manifests, setup guides, fixtures) with the validator and live self-test |

## Quick Start

```bash
# Scaffold a new app
npx create-privos-mcp-app my-app
cd my-app && npm install && npm run dev
```

## What Is a PrivOS App?

A standalone MCP server (Express + React) that integrates with PrivOS Chat rooms:

- Serves MCP manifest at `/.well-known/mcp/manifest.json`
- Handles JSON-RPC on `/mcp` (initialize, tools/list, resources/read)
- Renders React UI in PrivOS room tabs via sandboxed iframe
- Calls PrivOS tools (lists, files, messages) via PostMessage bridge
- Syncs theme (light/dark) with PrivOS host in real-time

## Documentation

- [App Platform Overview](https://github.com/PrivOS-AI/privos-dev-docs/blob/main/mcp-app-platform/overview.md)
- [Developer Guide](https://github.com/PrivOS-AI/privos-dev-docs/blob/main/mcp-app-platform/developer-guide.md)
- [API Reference](https://github.com/PrivOS-AI/privos-dev-docs/blob/main/mcp-app-platform/api-reference.md)
- [React SDK Reference](https://github.com/PrivOS-AI/privos-dev-docs/blob/main/mcp-app-platform/react-sdk-reference.md)

## Demo App

See [privos-demo-hrm](https://github.com/PrivOS-AI/privos-demo-hrm) for a working example.

## License

MIT
