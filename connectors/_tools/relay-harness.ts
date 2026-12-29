// Runs the REAL privos-sandbox /vault-relay route in front of an upstream and drives it as a
// client that holds only a pvr_ relay token. Generalised from privos-sandbox PR #512
// (packages/proxy/src/scripts/vault-relay-mcp-probe.ts) so any connector can use it.
//
// Run by selftest.mjs, never by hand:
//   cd $PRIVOS_SANDBOX_DIR && SELFTEST_CREDENTIAL=... RELAY_SPEC='{...}' npx tsx <this file>
// RELAY_SPEC: { host, pathPrefix, methods, inject: {header,template}|{query,template}|{template:"basic"},
//               mode: "mcp"|"http", headers?, calls: [...] }
//   mcp calls:  { name, arguments }               -> initialize + tools/list + tools/call each
//   http calls: { method, path, body?, label }    -> raw request through the relay
// The credential is read from SELFTEST_CREDENTIAL, deleted from the environment, and only ever
// held encrypted in an in-memory vault binding. Output: one JSON object per line on stdout.
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';

const SANDBOX = process.env.PRIVOS_SANDBOX_DIR || process.cwd();
const SRC = join(SANDBOX, 'packages/proxy/src');

type Inject = { header?: string; query?: string; template: string };
interface Spec {
  host: string;
  pathPrefix?: string;
  methods?: string[];
  inject: Inject;
  mode: 'mcp' | 'http';
  headers?: Record<string, string>;
  calls: Array<Record<string, any>>;
}

const out = (o: unknown) => console.log(JSON.stringify(o));

function templates(inj: Inject) {
  if (inj.template === 'basic') return { headerTemplate: { Authorization: 'Basic {secret}' }, queryTemplate: null };
  if (inj.query) return { headerTemplate: null, queryTemplate: { [inj.query]: inj.template } };
  return { headerTemplate: { [inj.header as string]: inj.template }, queryTemplate: null };
}

async function main() {
  const spec: Spec = JSON.parse(process.env.RELAY_SPEC ?? '{}');
  const key = process.env.SELFTEST_CREDENTIAL ?? '';
  delete process.env.SELFTEST_CREDENTIAL;
  if (!key) throw new Error('SELFTEST_CREDENTIAL missing');

  const { registerVaultRelayRoutes } = await import(join(SRC, 'routes/vault-relay.ts'));
  const { CatalogStore } = await import(join(SRC, 'services/catalog-store.ts'));
  const { TokenStore } = await import(join(SRC, 'services/token-store.ts'));
  const { encrypt } = await import(join(SRC, 'services/catalog-encryption.ts'));
  const { injectVaultKey } = await import(join(SRC, 'services/vault-key.ts'));
  const { roomScopeId } = await import(join(SRC, 'services/catalog-scope-validator.ts'));
  const Fastify = createRequire(join(SANDBOX, 'packages/proxy/package.json'))('fastify');

  injectVaultKey(randomBytes(32).toString('hex'));
  const e = encrypt(key);
  const prefix = spec.pathPrefix ?? '/';
  const rows = [{
    projectId: roomScopeId('CONNSELFTEST'),
    pattern: `${spec.host}${prefix}`,
    methods: spec.methods ?? ['GET', 'POST', 'DELETE'],
    encryptedSecret: e.ciphertext,
    encryptionNonce: e.nonce,
    ...templates(spec.inject),
    fingerprint: 'f'.repeat(64),
    createdAt: 1,
    updatedAt: 1,
    kind: 'vault',
  }];
  const store = new CatalogStore({
    externalCredentials: { listByProject: async (id: string) => rows.filter((r) => r.projectId === id) },
    containers: { getByProjectId: async () => ({ mode: 'dedicated' }), listAll: async () => [] },
    credentialUseLog: { append: async () => undefined },
  } as any);
  const tokenRows = new Map<string, any>();
  const tokens = new TokenStore({
    proxyTokens: {
      issue: async (t: string, projectId: string, containerId: string, createdAt: number) => void tokenRows.set(t, { _id: t, projectId, containerId, createdAt }),
      lookup: async (t: string) => tokenRows.get(t) ?? null,
      listAll: async () => [...tokenRows.values()],
      listByProject: async () => [],
      deleteByContainer: async () => undefined,
      deleteByProject: async () => undefined,
    },
  } as any);

  const app = (Fastify.default ?? Fastify)({ logger: false });
  await registerVaultRelayRoutes(app, { tokenStore: tokens, getStore: async () => store, resolveHubHost: async () => null });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const relayToken = await tokens.issueRelayToken('room-CONNSELFTEST-bot1');
  const port = (app.server.address() as AddressInfo).port;
  const relayRoot = `http://127.0.0.1:${port}/vault-relay/${spec.host}`;
  out({ step: 'relay', base: `http://127.0.0.1:<port>/vault-relay/${spec.host}${prefix}`, clientAuth: 'pvr_ relay token only', relayCode: SRC });

  const auth = { authorization: `Bearer ${relayToken}` };
  try {
    if (spec.mode === 'http') {
      for (const c of spec.calls) {
        const res = await fetch(`${relayRoot}${c.path}`, {
          method: c.method,
          headers: { ...auth, accept: 'application/json', ...(c.body ? { 'content-type': 'application/json' } : {}), ...(spec.headers ?? {}) },
          body: c.body ? JSON.stringify(c.body) : undefined,
        });
        const text = await res.text();
        out({ step: 'http', label: c.label, method: c.method, path: c.path, status: res.status, body: text.slice(0, 800) });
      }
    } else {
      const base = `${relayRoot}${prefix}`;
      let session = '';
      let id = 0;
      const rpc = async (method: string, params: unknown, notify = false) => {
        const res = await fetch(base, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json, text/event-stream',
            ...auth,
            ...(spec.headers ?? {}),
            ...(session ? { 'mcp-session-id': session } : {}),
          },
          body: JSON.stringify(notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++id, method, params }),
        });
        session = res.headers.get('mcp-session-id') ?? session;
        const text = await res.text();
        if (notify) return { status: res.status, msg: null as any };
        const data = text.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).pop() ?? text;
        let msg: any;
        try { msg = JSON.parse(data); } catch { msg = { error: { message: text.slice(0, 300) } }; }
        return { status: res.status, msg };
      };
      const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'privos-connector-selftest', version: '1.0.0' } });
      out({ step: 'initialize', status: init.status, server: init.msg.result?.serverInfo ?? null, error: init.msg.error?.message });
      await rpc('notifications/initialized', {}, true);
      const list = await rpc('tools/list', {});
      out({ step: 'tools/list', status: list.status, tools: (list.msg.result?.tools ?? []).map((t: any) => t.name) });
      for (const c of spec.calls) {
        const r = await rpc('tools/call', { name: c.name, arguments: c.arguments ?? {} });
        out({
          step: 'call', name: c.name, status: r.status, isError: !!r.msg.result?.isError || !!r.msg.error,
          text: String(r.msg.result?.content?.[0]?.text ?? JSON.stringify(r.msg.error ?? r.msg)).slice(0, 800),
        });
      }
    }
  } finally {
    await app.close();
  }
}

main().catch((err) => { out({ step: 'fatal', error: String(err?.message ?? err) }); process.exit(1); });
