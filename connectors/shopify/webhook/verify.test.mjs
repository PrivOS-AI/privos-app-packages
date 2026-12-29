// Shopify webhook HMAC check through the shared verifier (connectors/http-rest/webhook/verify.mjs).
// Shopify: header X-Shopify-Hmac-Sha256 = base64(HMAC-SHA256(app client secret, raw body)), no prefix,
// no timestamp (https://shopify.dev/docs/apps/build/webhooks/subscribe/https). Shopify publishes no
// fixed test vector, so EXPECTED was computed independently with
//   printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$KEY" -binary | base64
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signWebhook, verifyWebhook } from '../../http-rest/webhook/verify.mjs';

const BODY = '{"id":820982911946154508,"email":"jon@example.com","topic":"orders/create"}';
const KEY = 'shopify-test-webhook-key';
const EXPECTED = 'i9AkHHxTSKxf3/RmnMJe5eWPrz4bbK7HwkhDQ/cih/w=';
const SHOPIFY = { prefix: '', encoding: 'base64' };

test('matches the openssl-computed Shopify signature', () => {
  assert.deepEqual(verifyWebhook({ body: BODY, secret: KEY, signature: EXPECTED, ...SHOPIFY }), { ok: true });
  assert.equal(signWebhook({ body: BODY, secret: KEY, ...SHOPIFY }), EXPECTED);
});

test('verifies the raw bytes, not re-serialised JSON', () => {
  const reserialised = JSON.stringify(JSON.parse(BODY)); // loses the 64-bit id precision
  assert.equal(verifyWebhook({ body: reserialised, secret: KEY, signature: EXPECTED, ...SHOPIFY }).ok, false);
});

test('refuses a wrong key, a tampered body and a missing header', () => {
  assert.equal(verifyWebhook({ body: BODY, secret: 'other-key', signature: EXPECTED, ...SHOPIFY }).reason, 'mismatch');
  assert.equal(verifyWebhook({ body: `${BODY} `, secret: KEY, signature: EXPECTED, ...SHOPIFY }).reason, 'mismatch');
  assert.equal(verifyWebhook({ body: BODY, secret: KEY, signature: undefined, ...SHOPIFY }).reason, 'missing-signature');
});
