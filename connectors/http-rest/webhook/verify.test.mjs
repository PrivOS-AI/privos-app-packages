import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { signWebhook, verifyWebhook } from './verify.mjs';

const secret = 'test-only-webhook-secret';
const body = JSON.stringify({ action: 'opened', issue: { number: 1 } });

test('accepts a GitHub-style sha256= hex signature', () => {
  assert.deepEqual(verifyWebhook({ body, secret, signature: signWebhook({ body, secret }) }), { ok: true });
});

test('matches the GitHub documented test vector', () => {
  // https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
  const sig = 'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17';
  assert.deepEqual(verifyWebhook({ body: 'Hello, World!', secret: "It's a Secret to Everybody", signature: sig }), { ok: true });
});

test('refuses missing, wrong-prefix, tampered and wrong-secret signatures', () => {
  const good = signWebhook({ body, secret });
  assert.equal(verifyWebhook({ body, secret, signature: undefined }).reason, 'missing-signature');
  assert.equal(verifyWebhook({ body, secret, signature: good.replace('sha256=', 'sha1=') }).reason, 'bad-prefix');
  assert.equal(verifyWebhook({ body: `${body} `, secret, signature: good }).reason, 'mismatch');
  assert.equal(verifyWebhook({ body, secret: 'other', signature: good }).reason, 'mismatch');
  assert.equal(verifyWebhook({ body, secret, signature: 'sha256=abcd' }).reason, 'mismatch');
  assert.equal(verifyWebhook({ body, secret: '', signature: good }).reason, 'no-secret');
});

test('base64 encoding without prefix (Shopify style)', () => {
  const sig = signWebhook({ body, secret, prefix: '', encoding: 'base64' });
  assert.deepEqual(verifyWebhook({ body, secret, signature: sig, prefix: '', encoding: 'base64' }), { ok: true });
});

test('timestamped signatures enforce the replay window', () => {
  const ts = '1767000000';
  const sig = signWebhook({ body, secret, timestamp: ts });
  assert.deepEqual(verifyWebhook({ body, secret, signature: sig, timestamp: ts, now: 1767000100 }), { ok: true });
  assert.equal(verifyWebhook({ body, secret, signature: sig, timestamp: ts, now: 1767000400 }).reason, 'stale-timestamp');
  assert.equal(verifyWebhook({ body, secret, signature: sig, timestamp: '1767000001', now: 1767000100 }).reason, 'mismatch');
});

test('local HTTP endpoint: signed delivery 204, unsigned 401', async () => {
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const r = verifyWebhook({ body: Buffer.concat(chunks), secret, signature: req.headers['x-signature-256'] });
      res.writeHead(r.ok ? 204 : 401).end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/hook`;
  try {
    const ok = await fetch(url, { method: 'POST', body, headers: { 'x-signature-256': signWebhook({ body, secret }) } });
    const bad = await fetch(url, { method: 'POST', body });
    assert.equal(ok.status, 204);
    assert.equal(bad.status, 401);
  } finally {
    server.close();
  }
});
