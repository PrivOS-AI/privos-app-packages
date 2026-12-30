#!/usr/bin/env node
// Packs connectors/<slug>/ into a Marketplace connector archive (a ZIP with connector.json at
// the root) after the package passes validate.mjs. No dependencies; the archive is byte-for-byte
// reproducible (sorted entries, fixed timestamps), so its sha256 is stable across runs.
// Usage: node connectors/_tools/pack.mjs [slug ...] [--out dir]
// With no slugs it packs the wave-1 set. Writes <out>/<slug>-<version>.zip and <out>/index.json.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { CONNECTORS_DIR, validateConnector } from './validate.mjs';

export const WAVE1 = [
  'http-rest', 'mcp-url', 'imap-smtp', 'caldav', 'github', 'n8n', 'notion', 'airtable',
  'jira', 'confluence', 'stripe', 'gohighlevel', 'shopify', 'telegram', 'trello',
];

// 1980-01-01 00:00, the DOS epoch, so the archive does not depend on checkout mtimes.
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

function files(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    // Same exclusions as the validator walk: nothing it did not scan goes into the archive.
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else out.push(p);
  }
  return out;
}

/** A ZIP (deflate) of `entries` ([name, Buffer]), in the order given. */
export function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4); // version needed
    head.writeUInt16LE(0x0800, 6); // UTF-8 names
    head.writeUInt16LE(8, 8); // deflate
    head.writeUInt16LE(DOS_TIME, 10);
    head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made by: Unix
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // regular file, never a symlink
    central.writeUInt32LE(offset, 42);
    locals.push(head, nameBuf, packed);
    centrals.push(central, nameBuf);
    offset += head.length + nameBuf.length + packed.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

/** Validates and packs one connector dir. Throws with the validator errors when it is invalid. */
export function packConnector(dir) {
  const result = validateConnector(dir);
  if (!result.ok) throw new Error(`${relative(CONNECTORS_DIR, dir)} is invalid:\n  - ${result.errors.join('\n  - ')}`);
  const manifest = JSON.parse(readFileSync(join(dir, 'connector.json'), 'utf8'));
  const entries = files(dir).map((f) => [relative(dir, f).split('\\').join('/'), readFileSync(f)]);
  const archive = zip(entries);
  return {
    slug: relative(CONNECTORS_DIR, dir),
    id: manifest.id,
    version: manifest.version,
    runtimeKind: manifest.runtime.kind,
    fileName: `${relative(CONNECTORS_DIR, dir)}-${manifest.version}.zip`,
    entries: entries.map(([name]) => name),
    sha256: createHash('sha256').update(archive).digest('hex'),
    bytes: archive.length,
    archive,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const outAt = argv.indexOf('--out');
  const out = resolve(outAt >= 0 ? argv[outAt + 1] : join(dirname(CONNECTORS_DIR), 'dist', 'connectors'));
  const slugs = argv.filter((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1));
  mkdirSync(out, { recursive: true });
  const index = [];
  let failed = 0;
  for (const slug of slugs.length ? slugs : WAVE1) {
    try {
      const { archive, ...meta } = packConnector(join(CONNECTORS_DIR, slug));
      writeFileSync(join(out, meta.fileName), archive);
      index.push(meta);
      console.log(`PACKED  ${meta.fileName}  ${meta.runtimeKind}  ${meta.bytes} B  sha256:${meta.sha256}`);
    } catch (e) {
      failed += 1;
      console.log(`FAIL    ${slug}\n${e.message}`);
    }
  }
  writeFileSync(join(out, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  console.log(`\n${index.length} archives in ${relative(process.cwd(), out) || '.'}${failed ? `, ${failed} failed` : ''}`);
  process.exit(failed ? 1 : 0);
}
