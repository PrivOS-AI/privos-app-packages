#!/usr/bin/env node
// Validates every connectors/*/connector.json (or the dirs given as arguments) against the
// privos-connector/v1 rules. No dependencies. Exit 1 when any connector fails.
// Usage: node connectors/_tools/validate.mjs [connectors/<slug> ...] [--json]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONNECTORS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LICENSE_ALLOWLIST = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MPL-2.0']);
export const RUNTIME_KINDS = new Set(['remote-mcp', 'stdio-mcp', 'container-mcp', 'relay-http']);
const AUTH_TYPES = new Set(['pat', 'api_key', 'bearer', 'basic', 'header', 'query', 'oauth2', 'password']);
// Platform hosts a vault key must never be relayed to.
const PLATFORM_HOST = /(^|\.)privos\.(io|ai)$/;
const HOST_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const HEADER_RE = /^[A-Za-z][A-Za-z0-9-]{0,63}$/;
const QUERY_RE = /^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;
const REVERSE_DNS_RE = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*){2,}$/;
// Code whose license or provenance we refuse to ship or wrap (legal review 2026-12-29).
const BLOCKED_TEXT = [
  /taazkareem/i,
  /salesforcecli\/mcp/i,
  /modelcontextprotocol\/servers-archived/i,
  /czlonkowski/i,
  /n8n-mcp\b/i,
  /github\.com\/n8n-io\//i,
  /\bn8n-nodes-[a-z0-9-]+/i,
];
const BLOCKED_PACKAGE = /^(n8n|n8n-[a-z0-9-]+|@n8n\/.*|@n8n-io\/.*|n8n-io\/.*|n8n-mcp)$/i;
// High-confidence secret shapes (rule 9). Placeholders such as {secret} never match.
const SECRET_SHAPES = [
  /gh[pousr]_[A-Za-z0-9]{30,}/, /github_pat_[A-Za-z0-9_]{40,}/, /\bpvr_[A-Za-z0-9_-]{16,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/, /xox[abprs]-[A-Za-z0-9-]{10,}/, /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
];
const SECRET_KEY = /(password|passwd|secret|token|api[_-]?key|client[_-]?secret)$/i;
const SCAN_EXT = /\.(json|md|mjs|js|ts|txt|ya?ml)$/;

function licenseAllowed(expr) {
  if (typeof expr !== 'string' || !expr.trim()) return false;
  const clean = expr.replace(/[()]/g, ' ').trim();
  if (/\sAND\s/.test(clean)) return clean.split(/\s+AND\s+/).every((p) => LICENSE_ALLOWLIST.has(p.trim()));
  return clean.split(/\s+OR\s+/).some((p) => LICENSE_ALLOWLIST.has(p.trim()));
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function scanSecretValues(node, path, errors) {
  if (Array.isArray(node)) return node.forEach((v, i) => scanSecretValues(v, `${path}[${i}]`, errors));
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      // A literal string under a credential-looking key is a pasted secret unless it is a placeholder.
      if (typeof v === 'string' && SECRET_KEY.test(k) && v && !/^\{[^}]+\}$/.test(v) && !/^(true|false)$/.test(v)) {
        errors.push(`rule 9: ${path}.${k} holds a literal value; use a {placeholder} filled from the vault`);
      }
      scanSecretValues(v, `${path}.${k}`, errors);
    }
  }
}

export function validateConnector(dir) {
  const errors = [];
  const warnings = [];
  const file = join(dir, 'connector.json');
  let m;
  try {
    m = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return { dir, id: null, ok: false, errors: [`connector.json unreadable: ${e.message}`], warnings };
  }
  const err = (s) => errors.push(s);

  // Rule 1: identity.
  if (m.schema !== 'privos-connector/v1') err('rule 1: schema must be "privos-connector/v1"');
  if (m.category !== 'Connectors') err('rule 1: category must be "Connectors"');
  if (!REVERSE_DNS_RE.test(m.id ?? '')) err('rule 1: id must be reverse-DNS (e.g. ai.privos.connector.github)');
  if (!SEMVER_RE.test(m.version ?? '')) err('rule 1: version must be semver');
  for (const k of ['name', 'vendor']) if (typeof m[k] !== 'string' || !m[k]) err(`rule 1: ${k} is required`);
  if (!Array.isArray(m.scope) || !m.scope.length || m.scope.some((s) => !['workspace', 'room'].includes(s))) {
    err('rule 1: scope must be a non-empty subset of ["workspace","room"]');
  }

  const auth = m.auth ?? {};
  const runtime = m.runtime ?? {};
  if (!AUTH_TYPES.has(auth.type)) err(`auth.type must be one of ${[...AUTH_TYPES].join(', ')}`);
  for (const a of auth.alternatives ?? []) if (!AUTH_TYPES.has(a)) err(`auth.alternatives: unknown type "${a}"`);
  if (!RUNTIME_KINDS.has(runtime.kind)) err(`runtime.kind must be one of ${[...RUNTIME_KINDS].join(', ')}`);

  // Rule 2: relay hosts. Generic connectors take their host at install time (hostsFromInstall).
  const hosts = auth.hosts ?? [];
  if (!Array.isArray(hosts)) err('rule 2: auth.hosts must be an array');
  const relayed = runtime.kind === 'remote-mcp' || runtime.kind === 'relay-http';
  if (relayed && !hosts.length && auth.hostsFromInstall !== true) {
    err('rule 2: a relayed runtime needs auth.hosts, or auth.hostsFromInstall: true for a generic connector');
  }
  for (const [i, h] of hosts.entries()) {
    if (!HOST_RE.test(h.host ?? '')) err(`rule 2: auth.hosts[${i}].host "${h.host}" is not a bare lowercase hostname`);
    if (PLATFORM_HOST.test(h.host ?? '')) err(`rule 2: auth.hosts[${i}].host is a Hub/platform host`);
    if (h.pathPrefix !== undefined && !String(h.pathPrefix).startsWith('/')) err(`rule 2: auth.hosts[${i}].pathPrefix must start with "/"`);
    for (const meth of h.methods ?? []) if (!/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(meth)) err(`rule 2: auth.hosts[${i}] bad method ${meth}`);
  }

  // Rule 3: injection templates (only what the vault supports). Several are allowed for generics.
  const injects = auth.inject ? [].concat(auth.inject) : [];
  if (relayed && !injects.length) err('rule 3: a relayed runtime needs auth.inject');
  for (const [i, inj] of injects.entries()) {
    const where = `rule 3: auth.inject[${i}]`;
    if (inj.template === 'basic') {
      if (inj.header || inj.query) err(`${where}: "basic" takes no header/query name`);
    } else if (inj.query !== undefined) {
      if (!QUERY_RE.test(inj.query)) err(`${where}: query name "${inj.query}" invalid`);
      if (inj.template !== '{secret}') err(`${where}: a query template must be exactly "{secret}"`);
    } else if (inj.header !== undefined) {
      if (!HEADER_RE.test(inj.header)) err(`${where}: header name "${inj.header}" invalid`);
      const okTemplate = inj.template === '{secret}' || (/^authorization$/i.test(inj.header) && inj.template === 'Bearer {secret}');
      if (!okTemplate) err(`${where}: template must be "Bearer {secret}" (Authorization) or "{secret}"`);
    } else {
      err(`${where}: needs header, query or template "basic"`);
    }
  }

  // Rule 4: every byte to a fixed vendor URL goes through the relay.
  if (runtime.kind === 'remote-mcp') {
    if (typeof runtime.url !== 'string') err('rule 4: remote-mcp needs runtime.url');
    else if (/^\{[^}]+\}$/.test(runtime.url)) {
      if (auth.hostsFromInstall !== true) err('rule 4: a templated runtime.url needs auth.hostsFromInstall: true');
    } else {
      let u;
      try { u = new URL(runtime.url); } catch { err('rule 4: runtime.url is not a URL'); }
      if (u) {
        if (u.protocol !== 'https:') err('rule 4: runtime.url must be https');
        const match = hosts.some((h) => h.host === u.hostname && (!h.pathPrefix || u.pathname.startsWith(h.pathPrefix)));
        if (!match) err(`rule 4: runtime.url host/path ${u.hostname}${u.pathname} is not covered by auth.hosts`);
      }
    }
    if (!['streamable-http', 'sse'].includes(runtime.transport)) err('rule 4: remote-mcp transport must be streamable-http or sse');
  }

  // Rule 5: licenses and exact pins.
  const wraps = runtime.wraps;
  if (wraps) {
    if (!wraps.package) err('rule 5: runtime.wraps.package is required');
    if (!SEMVER_RE.test(wraps.version ?? '')) err('rule 5: runtime.wraps.version must be an exact version (no range)');
    if (!licenseAllowed(wraps.license) && runtime.hosting !== 'vendor-hosted') {
      err(`rule 5: license "${wraps.license ?? 'missing'}" is not in the allowlist; only a vendor-hosted runtime may wrap it`);
    }
  }
  if (runtime.kind === 'stdio-mcp' || runtime.kind === 'container-mcp') {
    const pkg = runtime.package;
    if (!pkg) err('rule 5: stdio/container runtime needs runtime.package');
    else {
      if (pkg.registry !== 'npm' && pkg.registry !== 'local') err('rule 5: runtime.package.registry must be "npm" or "local"');
      if (pkg.registry === 'npm') {
        if (!SEMVER_RE.test(pkg.version ?? '')) err('rule 5: runtime.package.version must be exact');
        if (!/^[a-f0-9]{64}$/.test(pkg.sha256 ?? '')) err('rule 5: runtime.package.sha256 (tarball) is required');
        if (!licenseAllowed(pkg.license)) err(`rule 5: stdio package license "${pkg.license}" is not in the allowlist`);
        if (!wraps || wraps.package !== pkg.name || wraps.version !== pkg.version) err('rule 5: runtime.wraps must name the same package and version');
      }
      if (pkg.registry === 'local' && !existsSync(join(dir, pkg.path ?? ''))) err('rule 5: local runtime.package.path does not exist');
      if (!pkg.command) err('rule 5: runtime.package.command is required');
    }
  }
  if (runtime.kind === 'remote-mcp' && !['vendor-hosted', 'customer-hosted'].includes(runtime.hosting)) {
    err('rule 5: remote-mcp runtime.hosting must be vendor-hosted or customer-hosted');
  }

  // Rule 6 + legal: tools carry access; write tools need user confirmation; test names a read and a write tool.
  const tools = Array.isArray(m.tools) ? m.tools : [];
  // A generic MCP connector learns its tools from the server at install time. Then every tool is
  // treated as write + confirm unless the server marks it readOnlyHint.
  const fromServer = m.toolsFromServer;
  if (fromServer) {
    if (fromServer.defaultAccess !== 'write' || fromServer.confirmWrites !== true) {
      err('legal: toolsFromServer needs defaultAccess: "write" and confirmWrites: true');
    }
  } else if (!tools.length) err('rule 6: tools[] must list at least one tool');
  const byName = new Map();
  for (const [i, t] of tools.entries()) {
    if (!t.name) err(`rule 6: tools[${i}] has no name`);
    if (!['read', 'write'].includes(t.access)) err(`rule 6: tool ${t.name} needs access read|write`);
    if (t.access === 'write' && t.confirm !== true) err(`legal: write tool ${t.name} needs confirm: true`);
    byName.set(t.name, t);
  }
  const test = m.test ?? {};
  if (!fromServer) {
    if (byName.get(test.read)?.access !== 'read') err('rule 6: test.read must name a read tool from tools[]');
    if (byName.get(test.write)?.access !== 'write') err('rule 6: test.write must name a write tool from tools[]');
  }
  for (const t of tools) {
    if (runtime.kind === 'relay-http' && (!t.http?.method || !String(t.http?.path ?? '').startsWith('/') && t.http?.path !== '{path}')) {
      err(`rule 6: relay-http tool ${t.name} needs http.method and http.path`);
    }
    if (runtime.kind === 'relay-http' && t.access === 'read' && t.http?.method && t.http.method !== 'GET') err(`rule 6: read tool ${t.name} must be GET`);
  }
  const testFile = join(dir, 'test.json');
  if (!existsSync(testFile)) err('rule 6: test.json (L2 fixtures) is missing');
  else {
    let tj;
    try { tj = JSON.parse(readFileSync(testFile, 'utf8')); } catch { err('rule 6: test.json is not JSON'); }
    for (const [i, tg] of (tj?.targets ?? []).entries()) {
      for (const k of ['read', 'write']) {
        const tool = tg[k]?.tool;
        if (!tool) err(`rule 6: test.json targets[${i}].${k}.tool is required`);
        else if (!fromServer && tg.expectTools === undefined && byName.get(tool)?.access !== k) err(`rule 6: test.json targets[${i}].${k}.tool "${tool}" is not a ${k} tool`);
      }
    }
    if (tj && !(tj.targets ?? []).length) err('rule 6: test.json needs at least one target');
    if (tj) scanSecretValues(tj, 'test.json', errors);
  }

  // Rule 7: BYO OAuth only.
  const o = auth.oauth2;
  if (auth.type === 'oauth2' || (auth.alternatives ?? []).includes('oauth2')) {
    if (!o) err('rule 7: oauth2 is offered but auth.oauth2 is missing');
  }
  if (o) {
    if (o.byoClient !== true) err('rule 7: oauth2.byoClient must be true (PrivOS registers no OAuth app)');
    if (o.pkce !== true && o.pkceUnsupported !== true) err('rule 7: oauth2.pkce must be true (or pkceUnsupported: true with a reason)');
    if (!o.discovery) {
      for (const k of ['authorizeUrl', 'tokenUrl']) if (!/^https:\/\//.test(o[k] ?? '')) err(`rule 7: oauth2.${k} must be https`);
    }
    if (!o.scopes?.read || !o.scopes?.write) err('rule 7: oauth2.scopes.read and .write are required');
    if (!o.setupGuide || !existsSync(join(dir, o.setupGuide))) err('rule 7: oauth2.setupGuide file is missing');
  }
  if (!existsSync(join(dir, 'setup.md'))) err('setup.md is missing');
  if (!existsSync(join(dir, 'README.md'))) err('README.md is missing');

  // Rule 8: signed inbound events only.
  for (const [i, ev] of (m.events ?? []).entries()) {
    const v = ev.verify ?? {};
    if (v.type === 'hmac-sha256') {
      if (!HEADER_RE.test(v.header ?? '')) err(`rule 8: events[${i}].verify.header is required`);
    } else if (v.type !== 'shared-secret') err(`rule 8: events[${i}] must be hmac-sha256 or shared-secret (unsigned events are refused)`);
  }

  // Legal: data use and uninstall.
  if (m.dataUse?.training !== false || m.dataUse?.indexing !== false) err('legal: dataUse must be {"training": false, "indexing": false}');
  const un = m.uninstall ?? {};
  if (un.revokeVaultBinding !== true) err('legal: uninstall.revokeVaultBinding must be true');
  if (un.deleteTokens !== true) err('legal: uninstall.deleteTokens must be true');
  if (!/^https:\/\//.test(un.vendorRevokeUrl ?? '') && !un.vendorRevokeNote) err('legal: uninstall.vendorRevokeUrl (or vendorRevokeNote) is required');

  // Rule 9 + blocklist over every file in the package.
  scanSecretValues(m, 'connector', errors);
  const pkgNames = [wraps?.package, runtime.package?.name].filter(Boolean);
  for (const f of walk(dir)) {
    if (!SCAN_EXT.test(f)) continue;
    const text = readFileSync(f, 'utf8');
    const rel = relative(dir, f);
    for (const re of SECRET_SHAPES) if (re.test(text)) err(`rule 9: ${rel} contains a secret-shaped value (${re.source.slice(0, 16)}…)`);
    for (const re of BLOCKED_TEXT) if (re.test(text)) err(`blocklist: ${rel} references blocked code (${re.source})`);
    if (rel.endsWith('package.json')) {
      const pj = JSON.parse(text);
      pkgNames.push(...Object.keys({ ...pj.dependencies, ...pj.devDependencies, ...pj.optionalDependencies }));
    }
  }
  for (const n of pkgNames) if (BLOCKED_PACKAGE.test(n)) err(`blocklist: package "${n}" may not be bundled or wrapped`);

  return { dir, id: m.id ?? null, ok: errors.length === 0, errors, warnings };
}

export function connectorDirs(args = []) {
  if (args.length) return args.map((a) => resolve(a));
  return readdirSync(CONNECTORS_DIR)
    .filter((n) => !n.startsWith('_') && !n.startsWith('.') && existsSync(join(CONNECTORS_DIR, n, 'connector.json')))
    .sort()
    .map((n) => join(CONNECTORS_DIR, n));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const results = connectorDirs(args).map(validateConnector);
  if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 2));
  else {
    for (const r of results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${relative(process.cwd(), r.dir) || '.'}  ${r.id ?? ''}`);
      for (const e of r.errors) console.log(`      - ${e}`);
    }
    console.log(`\n${results.filter((r) => r.ok).length}/${results.length} connectors valid`);
  }
  process.exit(results.length && results.every((r) => r.ok) ? 0 : 1);
}
