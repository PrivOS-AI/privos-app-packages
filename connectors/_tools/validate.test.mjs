import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CONNECTORS_DIR, connectorDirs, validateConnector } from './validate.mjs';

// Copy a real package, break it, and expect the named rule to fire.
function broken(slug, mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'conn-validate-'));
  cpSync(join(CONNECTORS_DIR, slug), dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(dir, 'connector.json'), 'utf8'));
  mutate(m, dir);
  writeFileSync(join(dir, 'connector.json'), JSON.stringify(m));
  const r = validateConnector(dir);
  rmSync(dir, { recursive: true, force: true });
  return r.errors.join('\n');
}

test('every shipped connector is valid', () => {
  for (const d of connectorDirs()) assert.deepEqual(validateConnector(d).errors, [], d);
});

test('rejects the legal and spec violations', () => {
  assert.match(broken('github', (m) => { delete m.tools[3].confirm; }), /write tool issue_write needs confirm/);
  assert.match(broken('github', (m) => { m.dataUse.training = true; }), /dataUse/);
  assert.match(broken('github', (m) => { delete m.uninstall; }), /revokeVaultBinding/);
  assert.match(broken('github', (m) => { m.auth.oauth2.byoClient = false; }), /byoClient/);
  assert.match(broken('github', (m) => { m.auth.oauth2.setupGuide = 'nope.md'; }), /setupGuide/);
  assert.match(broken('github', (m) => { m.runtime.url = 'https://evil.example.com/mcp/'; }), /rule 4/);
  assert.match(broken('github', (m) => { m.auth.hosts[0].host = 'roxane-dev.privos.io'; }), /platform host/);
  assert.match(broken('github', (m) => { m.auth.inject.template = 'token {secret}'; }), /rule 3/);
  assert.match(broken('github', (m) => { m.runtime.wraps.license = 'GPL-3.0'; m.runtime.hosting = 'room-sandbox'; }), /allowlist/);
  assert.match(broken('github', (m) => { m.events[0].verify = { type: 'none' }; }), /rule 8/);
  assert.match(broken('github', (m) => { m.version = '^1.0.0'; }), /semver/);
  assert.match(broken('caldav', (m) => { m.runtime.package.sha256 = 'x'; }), /sha256/);
  assert.match(broken('caldav', (m) => { m.runtime.package.version = '~3.1.1'; m.runtime.wraps.version = '~3.1.1'; }), /exact/);
  assert.match(broken('caldav', (m) => { m.runtime.wraps.package = 'n8n-mcp'; m.runtime.package.name = 'n8n-mcp'; }), /blocklist/);
  assert.match(broken('caldav', (m) => { m.runtime.env.CALDAV_PASSWORD = 'hunter2'; }), /rule 9/);
  assert.match(broken('n8n', (m, dir) => { writeFileSync(join(dir, 'notes.md'), 'ported from github.com/n8n-io/n8n'); }), /blocklist/);
  assert.match(broken('mcp-url', (m) => { m.toolsFromServer.confirmWrites = false; }), /toolsFromServer/);
});
