// Tiny Streamable-HTTP MCP server for the mcp-url connector self-test. Loopback only.
// Bearer auth from TEST_MCP_TOKEN; without it the server answers 401 with RFC 9728 metadata.
// JSON response mode (no SSE). Tools: get_notes (readOnlyHint) and add_note (write).
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 8765);
const TOKEN = process.env.TEST_MCP_TOKEN;
if (!TOKEN) { console.error('TEST_MCP_TOKEN required'); process.exit(2); }
const base = `http://127.0.0.1:${PORT}`;
const notes = [];
const tools = [
  { name: 'get_notes', description: 'List notes', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'add_note', description: 'Add a note', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, annotations: { readOnlyHint: false } },
];

function handle(msg) {
  if (msg.method === 'initialize') return { protocolVersion: msg.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'privos-connector-test-mcp', version: '1.0.0' } };
  if (msg.method === 'tools/list') return { tools };
  if (msg.method === 'tools/call') {
    const { name, arguments: a = {} } = msg.params ?? {};
    if (name === 'get_notes') return { content: [{ type: 'text', text: JSON.stringify({ notes }) }] };
    if (name === 'add_note') { notes.push({ id: notes.length + 1, text: String(a.text ?? '') }); return { content: [{ type: 'text', text: JSON.stringify(notes.at(-1)) }] }; }
    return { content: [{ type: 'text', text: `unknown tool ${name}` }], isError: true };
  }
  return null;
}

createServer((req, res) => {
  if (req.url === '/.well-known/oauth-protected-resource' || req.url === '/.well-known/oauth-protected-resource/mcp') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ resource: `${base}/mcp`, authorization_servers: [`${base}/auth`], scopes_supported: ['notes.read', 'notes.write'] }));
  }
  if (req.url !== '/mcp') return res.writeHead(404).end();
  if (req.headers.authorization !== `Bearer ${TOKEN}`) {
    res.writeHead(401, { 'www-authenticate': `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"` });
    return res.end();
  }
  if (req.method !== 'POST') return res.writeHead(405).end();
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    let msg;
    try { msg = JSON.parse(body); } catch { return res.writeHead(400).end(); }
    if (msg.id === undefined) return res.writeHead(202).end();
    const result = handle(msg);
    const headers = { 'content-type': 'application/json' };
    if (msg.method === 'initialize') headers['mcp-session-id'] = randomUUID();
    res.writeHead(200, headers);
    res.end(JSON.stringify(result ? { jsonrpc: '2.0', id: msg.id, result } : { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'method not found' } }));
  });
}).listen(PORT, '127.0.0.1', () => console.error(`test MCP server on ${base}/mcp`));
