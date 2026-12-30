import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SECRET_TOKEN_RE, newSecretToken, verifySecretToken } from './verify.mjs';

test('generated secret tokens fit the setWebhook rule', () => {
  for (let i = 0; i < 50; i += 1) assert.match(newSecretToken(), SECRET_TOKEN_RE);
});

test('accepts the exact secret', () => {
  const secret = newSecretToken();
  assert.deepEqual(verifySecretToken({ header: secret, secret }), { ok: true });
});

test('refuses a missing, wrong, prefixed or truncated header', () => {
  const secret = newSecretToken();
  assert.equal(verifySecretToken({ header: undefined, secret }).reason, 'missing-header');
  assert.equal(verifySecretToken({ header: '', secret }).reason, 'missing-header');
  assert.equal(verifySecretToken({ header: newSecretToken(), secret }).reason, 'mismatch');
  assert.equal(verifySecretToken({ header: `${secret}x`, secret }).reason, 'mismatch');
  assert.equal(verifySecretToken({ header: secret.slice(1), secret }).reason, 'mismatch');
});

test('refuses when the install has no valid secret', () => {
  assert.equal(verifySecretToken({ header: 'abc', secret: '' }).reason, 'no-secret');
  assert.equal(verifySecretToken({ header: 'a b', secret: 'a b' }).reason, 'no-secret');
});
