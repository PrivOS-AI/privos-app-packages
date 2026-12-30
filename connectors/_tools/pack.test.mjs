import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { CONNECTORS_DIR } from './validate.mjs';
import { packConnector, WAVE1 } from './pack.mjs';

// Reads a ZIP back through its central directory (what yauzl, the Portal reader, does).
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const out = new Map();
  for (let i = 0; i < count; i += 1) {
    assert.equal(buf.readUInt32LE(at), 0x02014b50);
    const size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.subarray(at + 46, at + 46 + nameLen).toString('utf8');
    const dataAt = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    out.set(name, inflateRawSync(buf.subarray(dataAt, dataAt + size)));
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

test('packs all 15 wave-1 connectors with connector.json at the archive root', () => {
  assert.equal(WAVE1.length, 15);
  const kinds = new Set();
  for (const slug of WAVE1) {
    const packed = packConnector(join(CONNECTORS_DIR, slug));
    const entries = unzip(packed.archive);
    for (const f of ['connector.json', 'test.json', 'setup.md', 'README.md']) assert.ok(entries.has(f), `${slug}: ${f}`);
    assert.deepEqual(entries.get('connector.json'), readFileSync(join(CONNECTORS_DIR, slug, 'connector.json')));
    assert.equal(packed.fileName, `${slug}-${packed.version}.zip`);
    kinds.add(packed.runtimeKind);
  }
  assert.deepEqual([...kinds].sort(), ['relay-http', 'remote-mcp', 'stdio-mcp']);
});

test('is reproducible', () => {
  assert.equal(packConnector(join(CONNECTORS_DIR, 'github')).sha256, packConnector(join(CONNECTORS_DIR, 'github')).sha256);
});

test('refuses an invalid package and never writes its archive', () => {
  const dir = mkdtempSync(join(tmpdir(), 'conn-pack-'));
  cpSync(join(CONNECTORS_DIR, 'github'), dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(dir, 'connector.json'), 'utf8'));
  m.runtime.url = 'https://evil.example.com/mcp/';
  writeFileSync(join(dir, 'connector.json'), JSON.stringify(m));
  try {
    assert.throws(() => packConnector(dir), /rule 4/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the CLI writes an index for the wave-1 set', () => {
  const out = mkdtempSync(join(tmpdir(), 'conn-pack-out-'));
  try {
    execFileSync(process.execPath, [join(CONNECTORS_DIR, '_tools', 'pack.mjs'), '--out', out]);
    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'));
    assert.deepEqual(index.map((e) => e.slug), WAVE1);
    for (const e of index) assert.equal(readFileSync(join(out, e.fileName)).length, e.bytes);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
