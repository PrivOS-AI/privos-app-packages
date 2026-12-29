#!/usr/bin/env node
// PrivOS Shopify connector: minimal MCP server over stdio (newline-delimited JSON-RPC 2.0).
// Env (filled by the connector install through the vault env file, never by the agent):
//   SHOPIFY_SHOP         <name>.myshopify.com
//   SHOPIFY_CLIENT_ID    Dev Dashboard app client ID (empty = SHOPIFY_CREDENTIAL is a legacy admin token)
//   SHOPIFY_CREDENTIAL   client secret, or the legacy Admin API access token
//   SHOPIFY_API_VERSION  optional, default 2026-10
// Nothing is written to stdout except protocol messages; nothing secret is written anywhere.
import { createInterface } from 'node:readline';
import { TOOLS, createClient } from './shopify.mjs';

const SERVER = { name: 'privos-shopify', version: '1.0.0' };
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
let client;
const getClient = () => (client ??= createClient({
  shop: process.env.SHOPIFY_SHOP,
  clientId: process.env.SHOPIFY_CLIENT_ID || '',
  credential: process.env.SHOPIFY_CREDENTIAL || '',
  apiVersion: process.env.SHOPIFY_API_VERSION || undefined,
}));

const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const listed = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  inputSchema: t.inputSchema,
  annotations: { readOnlyHint: t.access === 'read', destructiveHint: false, openWorldHint: true },
}));

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return; // notification
  switch (method) {
    case 'initialize':
      return send({ jsonrpc: '2.0', id, result: { protocolVersion: PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOLS[0], capabilities: { tools: {} }, serverInfo: SERVER } });
    case 'ping':
      return send({ jsonrpc: '2.0', id, result: {} });
    case 'tools/list':
      return send({ jsonrpc: '2.0', id, result: { tools: listed } });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) return send({ jsonrpc: '2.0', id, error: { code: -32602, message: `unknown tool ${params?.name}` } });
      try {
        const data = await tool.run(getClient(), params.arguments ?? {});
        return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(data) }] } });
      } catch (e) {
        return send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: String(e.message ?? e) }] } });
      }
    }
    default:
      return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } });
  }
}

createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }); }
  handle(msg).catch((e) => send({ jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32603, message: String(e.message ?? e) } }));
});
