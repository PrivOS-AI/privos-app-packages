#!/usr/bin/env node
// Connector self-test: L0 (validate), L1 (endpoint or pinned binary is live), L2 (live read +
// write with a real credential). Prints one JSON line per connector:
//   {id, L0, L1, L2, verdict, evidence, note}
// Usage: node connectors/_tools/selftest.mjs connectors/<slug> [...] [--l1-only]
// The credential comes from the env var named by test.json `credentialEnv`; it is never
// printed (every output string is scrubbed) and never written to disk.
//   remote-mcp + via relay  -> relay-harness.ts on the REAL privos-sandbox /vault-relay code
//                              (needs PRIVOS_SANDBOX_DIR = a privos-sandbox checkout with deps)
//   relay-http + via relay  -> same harness, raw HTTP mode
//   via direct              -> header injected by this process (a Room MCP server secret header);
//                              used for loopback test servers the relay SSRF guard refuses
//   stdio-mcp               -> npm pack the pinned version, check sha256 + licenses, install with
//                              --ignore-scripts, spawn with the credential in env (as vault.env does)
import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LICENSE_ALLOWLIST, validateConnector } from './validate.mjs';

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
const L1_ONLY = process.argv.includes('--l1-only');
const PROTOCOL = '2025-06-18';
let SECRETS = [];
const scrub = (s) => SECRETS.reduce((acc, v) => (v && v.length > 3 ? acc.split(v).join('[REDACTED]') : acc), String(s));

// "{name}" placeholders: a whole-string placeholder keeps the value's type (numbers stay numbers).
function fill(node, vars) {
  if (typeof node === 'string') {
    const whole = node.match(/^\{([A-Za-z0-9_.:-]+)\}$/);
    if (whole && whole[1] in vars) return vars[whole[1]];
    return node.replace(/\{([A-Za-z0-9_.:-]+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  }
  if (Array.isArray(node)) return node.map((v) => fill(v, vars));
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, fill(v, vars)]));
  return node;
}

function injectHeaders(inject, credential) {
  if (!inject || !credential) return { headers: {}, query: {} };
  if (inject.template === 'basic') return { headers: { authorization: `Basic ${credential}` }, query: {} };
  const value = inject.template.replace('{secret}', credential);
  return inject.query ? { headers: {}, query: { [inject.query]: value } } : { headers: { [inject.header.toLowerCase()]: value }, query: {} };
}

// ---- MCP clients ---------------------------------------------------------------------------

function httpMcpClient(url, headers) {
  let session = '';
  let id = 0;
  return async function rpc(method, params, notify = false) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers, ...(session ? { 'mcp-session-id': session } : {}) },
      body: JSON.stringify(notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++id, method, params }),
      signal: AbortSignal.timeout(30_000),
    });
    session = res.headers.get('mcp-session-id') ?? session;
    const text = await res.text();
    if (notify) return { status: res.status };
    const data = text.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).pop() ?? text;
    let msg;
    try { msg = JSON.parse(data); } catch { msg = { error: { message: text.slice(0, 200) } }; }
    return { status: res.status, msg, headers: res.headers };
  };
}

function stdioMcpClient(command, args, env, cwd) {
  const child = spawn(command, args, { env, cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '';
  let stderr = '';
  const pending = new Map();
  let id = 0;
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      } catch { /* non-JSON log line */ }
    }
  });
  child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
  const rpc = (method, params, notify = false) => {
    if (notify) { child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`); return Promise.resolve({}); }
    const myId = ++id;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { pending.delete(myId); rej(new Error(`timeout on ${method}; stderr: ${stderr.slice(-300)}`)); }, 30_000);
      pending.set(myId, (msg) => { clearTimeout(t); res({ status: 'stdio', msg }); });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: myId, method, params })}\n`);
    });
  };
  rpc.close = () => child.kill('SIGTERM');
  rpc.stderr = () => stderr;
  return rpc;
}

async function mcpSession(rpc, calls, manifestTools) {
  const ev = [];
  const init = await rpc('initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'privos-connector-selftest', version: '1.0.0' } });
  const server = init.msg?.result?.serverInfo;
  ev.push(`initialize ${init.status} server=${server ? `${server.name}@${server.version}` : 'none'}${init.msg?.error ? ` error=${init.msg.error.message}` : ''}`);
  if (!init.msg?.result) return { ok: false, ev, tools: [] };
  await rpc('notifications/initialized', {}, true);
  const list = await rpc('tools/list', {});
  const tools = (list.msg?.result?.tools ?? []).map((t) => t.name);
  const missing = manifestTools.filter((t) => !tools.includes(t));
  ev.push(`tools/list ${tools.length} tools${missing.length ? `; MISSING manifest tools: ${missing.join(',')}` : '; all manifest tools present'}`);
  const results = [];
  const captured = {};
  for (const c of calls) {
    // `capture` turns a regex group of an earlier call's text into a {var} for later calls
    // (e.g. reply to the message id the read call returned).
    const r = await rpc('tools/call', { name: c.name, arguments: fill(c.arguments ?? {}, captured) });
    const isError = !!r.msg?.result?.isError || !!r.msg?.error;
    const raw = String(r.msg?.result?.content?.[0]?.text ?? JSON.stringify(r.msg?.error ?? r.msg));
    for (const [k, re] of Object.entries(c.capture ?? {})) { const mm = raw.match(new RegExp(re)); if (mm) captured[k] = mm[1]; }
    const text = raw.replace(/\s+/g, ' ');
    ev.push(`CALL ${c.name} isError=${isError} ${text.slice(0, 240)}`);
    results.push(!isError);
  }
  return { ok: missing.length === 0, ev, tools, results };
}

function runRelayHarness(spec, credential) {
  const sandbox = process.env.PRIVOS_SANDBOX_DIR;
  if (!sandbox || !existsSync(join(sandbox, 'packages/proxy/src/routes/vault-relay.ts'))) {
    throw new Error('PRIVOS_SANDBOX_DIR must point at a privos-sandbox checkout (develop) with node_modules');
  }
  return new Promise((res, rej) => {
    const child = spawn('npx', ['tsx', join(TOOLS_DIR, 'relay-harness.ts')], {
      cwd: sandbox,
      env: { ...process.env, PRIVOS_SANDBOX_DIR: sandbox, RELAY_SPEC: JSON.stringify(spec), SELFTEST_CREDENTIAL: credential },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => child.kill('SIGKILL'), 120_000);
    child.on('close', (code) => {
      clearTimeout(t);
      const lines = out.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { step: 'raw', text: l }; } });
      if (code !== 0 && !lines.length) return rej(new Error(scrub(err.slice(-400))));
      res(lines);
    });
  });
}

// Start a throwaway local test server for one target and wait until it answers.
async function serve(spec, dir, credential) {
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, ...(spec.env ?? {}), ...(spec.passCredentialAs ? { [spec.passCredentialAs]: credential } : {}) };
  const child = spawn(spec.command, spec.args ?? [], { cwd: dir, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i += 1) {
    try { await fetch(spec.readyUrl, { signal: AbortSignal.timeout(1000) }); return child; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  child.kill('SIGKILL');
  throw new Error(`test server did not start: ${spec.command} ${(spec.args ?? []).join(' ')}`);
}

// ---- L1 checks -----------------------------------------------------------------------------

async function l1RemoteMcp(url, headers = {}) {
  const ev = [];
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'privos-connector-selftest', version: '1.0.0' } } }),
    signal: AbortSignal.timeout(20_000),
  });
  const www = res.headers.get('www-authenticate');
  ev.push(`initialize without credential: HTTP ${res.status}${www ? ` WWW-Authenticate: ${www.slice(0, 200)}` : ''}`);
  if (res.status === 200) return { ok: true, ev };
  if (res.status !== 401) return { ok: false, ev };
  // OAuth 2.1 protected-resource metadata (RFC 9728). Without a resource_metadata hint, try the
  // path-inserted well-known URI (RFC 9728 section 3.1) first, then the host root.
  const u = new URL(url);
  const hinted = www?.match(/resource_metadata="([^"]+)"/)?.[1];
  const candidates = hinted ? [hinted] : [`${u.origin}/.well-known/oauth-protected-resource${u.pathname.replace(/\/$/, '')}`, `${u.origin}/.well-known/oauth-protected-resource`];
  let found = false;
  for (const meta of candidates) {
    try {
      const m = await fetch(meta, { signal: AbortSignal.timeout(15_000) });
      if (m.ok) {
        const j = await m.json();
        found = Array.isArray(j.authorization_servers) && j.authorization_servers.length > 0;
        ev.push(`protected-resource metadata ${meta}: authorization_servers=${JSON.stringify(j.authorization_servers ?? [])} scopes=${(j.scopes_supported ?? []).length}`);
        break;
      }
      ev.push(`protected-resource metadata ${meta}: HTTP ${m.status}`);
    } catch (e) { ev.push(`protected-resource metadata unreachable: ${e.message}`); }
  }
  // A 401 without WWW-Authenticate still proves a live OAuth resource when RFC 9728 metadata exists.
  return { ok: Boolean(www) || found, ev };
}

async function l1Http(baseUrl) {
  const res = await fetch(baseUrl, { signal: AbortSignal.timeout(15_000) });
  return { ok: res.status < 500, ev: [`GET ${baseUrl} without credential: HTTP ${res.status}`] };
}

function licenseOk(expr) {
  if (!expr) return false;
  const clean = String(expr).replace(/[()]/g, ' ').trim();
  if (/\sAND\s/.test(clean)) return clean.split(/\s+AND\s+/).every((p) => LICENSE_ALLOWLIST.has(p.trim()));
  return clean.split(/\s+OR\s+/).some((p) => LICENSE_ALLOWLIST.has(p.trim()));
}

// npm pack the exact pin, verify the tarball sha256, install it offline-style, audit licenses.
function installStdioPackage(pkg) {
  const ev = [];
  const work = mkdtempSync(join(tmpdir(), 'conn-selftest-'));
  const tarName = execFileSync('npm', ['pack', `${pkg.name}@${pkg.version}`, '--silent'], { cwd: work, encoding: 'utf8' }).trim().split('\n').pop();
  const sha = createHash('sha256').update(readFileSync(join(work, tarName))).digest('hex');
  ev.push(`npm pack ${pkg.name}@${pkg.version}: sha256 ${sha === pkg.sha256 ? 'matches pin' : `MISMATCH (got ${sha})`}`);
  if (sha !== pkg.sha256) return { ok: false, ev, work };
  execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--omit=dev', '--prefix', work, join(work, tarName)], { cwd: work, stdio: 'ignore' });
  const bad = [];
  let count = 0;
  const seen = new Set();
  const visit = (nm) => {
    if (!existsSync(nm)) return;
    for (const n of readdirSync(nm)) {
      if (n.startsWith('.')) continue;
      if (n.startsWith('@')) { for (const s of readdirSync(join(nm, n))) check(join(nm, n, s)); } else check(join(nm, n));
    }
  };
  const check = (dir) => {
    const pj = join(dir, 'package.json');
    if (!existsSync(pj) || seen.has(dir)) return;
    seen.add(dir);
    const j = JSON.parse(readFileSync(pj, 'utf8'));
    count += 1;
    const lic = typeof j.license === 'string' ? j.license : j.license?.type ?? (j.licenses ?? []).map((l) => l.type).join(' OR ');
    // BlueOak-1.0.0, 0BSD, MIT-0, Unlicense, CC0, Python-2.0 are permissive too; accepted for transitive deps.
    if (!licenseOk(lic) && !/^(BlueOak-1\.0\.0|0BSD|MIT-0|Unlicense|CC0-1\.0|Python-2\.0|CC-BY-4\.0)$/.test(lic ?? '')) bad.push(`${j.name}@${j.version}:${lic || 'none'}`);
    visit(join(dir, 'node_modules'));
  };
  visit(join(work, 'node_modules'));
  ev.push(`installed ${count} packages with --ignore-scripts; non-permissive licenses: ${bad.length ? bad.join(', ') : 'none'}`);
  return { ok: bad.length === 0, ev, work };
}

// ---- per connector -------------------------------------------------------------------------

async function testConnector(dir) {
  const v = validateConnector(dir);
  const m = JSON.parse(readFileSync(join(dir, 'connector.json'), 'utf8'));
  const t = existsSync(join(dir, 'test.json')) ? JSON.parse(readFileSync(join(dir, 'test.json'), 'utf8')) : {};
  const row = { id: m.id, L0: v.ok ? 'PASS' : 'FAIL', L1: 'SKIP', L2: 'SKIP', verdict: 'FAIL', evidence: [], note: '' };
  if (!v.ok) row.evidence.push(...v.errors.map((e) => `L0 ${e}`));
  const toolNames = (m.tools ?? []).map((x) => x.name);
  const l1 = [];
  const l2 = [];
  const notes = [];
  let work;

  for (const target of t.targets ?? []) {
    const credEnv = target.credentialEnv ?? t.credentialEnv;
    // A throwaway local server (target.serve) gets a fresh random credential when none is set.
    const credential = (credEnv ? process.env[credEnv] : '') || (target.serve ? randomBytes(24).toString('hex') : '');
    SECRETS.push(credential);
    let served;
    const vars = { ...(t.vars ?? {}), ...(target.vars ?? {}) };
    const label = target.label ?? m.runtime.kind;
    const say = (arr, s) => arr.push(scrub(`[${label}] ${s}`));
    const calls = ['read', 'write'].map((k) => target[k] && fill(target[k], vars)).filter(Boolean);
    const expectTools = target.expectTools ?? toolNames;
    try {
      if (target.serve) served = await serve(target.serve, dir, credential);
      if (m.runtime.kind === 'remote-mcp') {
        const url = fill(target.url ?? m.runtime.url, vars);
        const r1 = await l1RemoteMcp(url, fill(target.l1Headers ?? {}, vars));
        r1.ev.forEach((e) => say(l1, e)); l1.push(r1.ok);
        if (L1_ONLY) continue;
        if (!credential) { notes.push(`[${label}] L2 needs ${credEnv}`); l2.push(null); continue; }
        const inject = target.inject ?? [].concat(m.auth.inject)[0];
        const headers = fill({ ...(m.runtime.headers ?? {}), ...(target.headers ?? {}) }, vars);
        const mcpCalls = calls.map((c) => ({ name: c.tool, arguments: c.args }));
        if ((target.via ?? 'relay') === 'relay') {
          const u = new URL(url);
          const lines = await runRelayHarness({ host: u.hostname, pathPrefix: target.pathPrefix ?? u.pathname, methods: ['GET', 'POST', 'DELETE'], inject, mode: 'mcp', headers, calls: mcpCalls }, credential);
          for (const ln of lines) {
            if (ln.step === 'relay') say(l2, `relay ${ln.base} client auth: ${ln.clientAuth}`);
            else if (ln.step === 'initialize') say(l2, `initialize via relay HTTP ${ln.status} server=${ln.server ? `${ln.server.name}@${ln.server.version}` : 'none'}`);
            else if (ln.step === 'tools/list') say(l2, `tools/list via relay: ${ln.tools.length} tools; missing manifest tools: ${expectTools.filter((x) => !ln.tools.includes(x)).join(',') || 'none'}`);
            else if (ln.step === 'call') say(l2, `CALL ${ln.name} via relay HTTP ${ln.status} isError=${ln.isError} ${ln.text.replace(/\s+/g, ' ').slice(0, 240)}`);
            else say(l2, JSON.stringify(ln));
          }
          const callsOk = lines.filter((x) => x.step === 'call');
          const listed = lines.find((x) => x.step === 'tools/list')?.tools ?? [];
          l2.push(callsOk.length === calls.length && callsOk.every((x) => !x.isError) && expectTools.every((x) => listed.includes(x)));
        } else {
          const inj = injectHeaders(inject, credential);
          const s = await mcpSession(httpMcpClient(url, { ...headers, ...inj.headers }), calls.map((c) => ({ name: c.tool, arguments: c.args, capture: c.capture })), expectTools);
          say(l2, `direct (header injected like a Room MCP secret header; loopback is refused by the relay SSRF guard)`);
          s.ev.forEach((e) => say(l2, e));
          l2.push(s.ok && s.results.length === calls.length && s.results.every(Boolean));
        }
      } else if (m.runtime.kind === 'relay-http') {
        const base = fill(target.baseUrl, vars);
        const r1 = await l1Http(base);
        r1.ev.forEach((e) => say(l1, e)); l1.push(r1.ok);
        if (L1_ONLY) continue;
        if (!credential) { notes.push(`[${label}] L2 needs ${credEnv}`); l2.push(null); continue; }
        const inject = target.inject ?? [].concat(m.auth.inject)[0];
        const reqs = calls.map((c, i) => {
          const tool = (m.tools ?? []).find((x) => x.name === c.tool);
          const a = { ...c.args };
          const http = fill(tool.http, a);
          return { label: i ? 'write' : 'read', tool: c.tool, method: http.method, path: http.path, body: http.body };
        });
        const headers = fill(target.headers ?? {}, vars);
        let results;
        if ((target.via ?? 'relay') === 'relay') {
          const u = new URL(base);
          const lines = await runRelayHarness({ host: u.hostname, pathPrefix: target.pathPrefix ?? '/', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], inject, mode: 'http', headers, calls: reqs }, credential);
          const rel = lines.find((x) => x.step === 'relay');
          if (rel) say(l2, `relay ${rel.base} client auth: ${rel.clientAuth}`);
          results = lines.filter((x) => x.step === 'http');
          if (!results.length) say(l2, JSON.stringify(lines.at(-1) ?? {}));
        } else {
          const inj = injectHeaders(inject, credential);
          say(l2, 'direct (header injected by the test client; loopback is refused by the relay SSRF guard)');
          results = [];
          for (const r of reqs) {
            const u = new URL(r.path, base);
            for (const [k, val] of Object.entries(inj.query)) u.searchParams.set(k, val);
            const res = await fetch(u, { method: r.method, headers: { accept: 'application/json', ...headers, ...inj.headers, ...(r.body ? { 'content-type': 'application/json' } : {}) }, body: r.body ? JSON.stringify(r.body) : undefined });
            results.push({ label: r.label, method: r.method, path: r.path, status: res.status, body: (await res.text()).slice(0, 800) });
          }
        }
        results.forEach((r, i) => say(l2, `${reqs[i]?.tool ?? r.label} ${r.method} ${r.path} -> HTTP ${r.status} ${String(r.body).replace(/\s+/g, ' ').slice(0, 200)}`));
        l2.push(results.length === reqs.length && results.every((r) => r.status >= 200 && r.status < 300));
      } else if (m.runtime.kind === 'stdio-mcp') {
        const pkg = m.runtime.package;
        let cmd;
        let cwd = dir;
        if (pkg.registry === 'npm') {
          if (!work) {
            const inst = installStdioPackage(pkg);
            work = inst.work;
            inst.ev.forEach((e) => say(l1, e));
            if (!inst.ok) { l1.push(false); continue; }
          }
          cmd = join(work, 'node_modules', '.bin', pkg.command);
          cwd = work;
        } else {
          cmd = pkg.command;
          cwd = join(dir, pkg.path);
        }
        const config = fill(target.config ?? {}, vars);
        const env = { PATH: process.env.PATH, HOME: process.env.HOME, ...fill(m.runtime.env ?? {}, { ...config, secret: credential || '' }) };
        // Test-only process env passthrough, e.g. NODE_EXTRA_CA_CERTS for a local test server's CA.
        for (const k of target.passEnv ?? []) if (process.env[k]) env[k] = process.env[k];
        for (const [k, val] of Object.entries(env)) if (typeof val === 'string' && /^\{[^}]+\}$/.test(val)) delete env[k];
        const rpc = stdioMcpClient(cmd, fill(pkg.args ?? [], config), env, cwd);
        try {
          const mcpCalls = L1_ONLY || !credential ? [] : calls.map((c) => ({ name: c.tool, arguments: c.args, capture: c.capture }));
          const s = await mcpSession(rpc, mcpCalls, expectTools);
          const [initEv, listEv, ...callEv] = s.ev;
          say(l1, `spawned ${pkg.command} ${JSON.stringify(pkg.args ?? [])} with credential from env`); say(l1, initEv); if (listEv) say(l1, listEv);
          l1.push(s.ok);
          if (L1_ONLY) continue;
          if (!credential) { notes.push(`[${label}] L2 needs ${credEnv}`); l2.push(null); continue; }
          callEv.forEach((e) => say(l2, e));
          l2.push(s.results.length === calls.length && s.results.every(Boolean));
        } finally { rpc.close(); }
      }
      // Extra out-of-band checks a connector declares (e.g. webhook verifier unit tests).
      for (const chk of target.checks ?? []) {
        const r = execFileSync(chk.command, chk.args ?? [], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        say(l2, `${chk.label}: ${r.trim().split('\n').filter((x) => /^# (pass|fail)/.test(x)).join(' ') || 'ok'}`);
      }
    } catch (e) {
      say(l2, `ERROR ${e.message}`);
      l2.push(false);
    } finally {
      served?.kill('SIGTERM');
    }
  }
  if (work) rmSync(work, { recursive: true, force: true });

  const agg = (arr) => (!arr.length ? 'SKIP' : arr.includes(false) ? 'FAIL' : arr.includes(null) ? 'SKIP' : 'PASS');
  // l1/l2 hold evidence strings and per-target results (true/false/null = skipped) together.
  row.evidence.push(...l1.filter((x) => typeof x === 'string'), ...l2.filter((x) => typeof x === 'string'));
  const passes = (arr) => arr.filter((x) => typeof x !== 'string');
  row.L1 = agg(passes(l1));
  row.L2 = L1_ONLY ? 'SKIP' : agg(passes(l2));
  if (row.L0 === 'PASS' && row.L1 === 'PASS' && row.L2 === 'PASS') row.verdict = 'PASS';
  else if (row.L0 === 'PASS' && row.L1 === 'PASS' && row.L2 === 'SKIP') row.verdict = 'PASS-L1';
  else row.verdict = 'FAIL';
  row.note = scrub([t.note, ...notes].filter(Boolean).join('; '));
  return row;
}

const dirs = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => resolve(a));
if (!dirs.length) { console.error('usage: selftest.mjs connectors/<slug> [...] [--l1-only]'); process.exit(2); }
let failed = false;
for (const d of dirs) {
  SECRETS = [];
  const row = await testConnector(d).catch((e) => ({ id: d, L0: '?', L1: '?', L2: '?', verdict: 'FAIL', evidence: [scrub(e.message)], note: '' }));
  failed ||= row.verdict === 'FAIL';
  console.log(JSON.stringify(row));
}
process.exit(failed ? 1 : 0);
