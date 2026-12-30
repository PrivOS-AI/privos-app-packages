// Inbound Telegram webhook check. Telegram sends the secret_token given to setWebhook in the
// X-Telegram-Bot-Api-Secret-Token header of every update. There is no body signature, so the
// Hub must compare the header with the install's secret in constant time and refuse otherwise.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// Telegram accepts 1-256 characters A-Z, a-z, 0-9, _ and - for secret_token.
export const SECRET_TOKEN_RE = /^[A-Za-z0-9_-]{1,256}$/;

/** A fresh secret_token for setWebhook (43 url-safe chars, 256 bits). */
export function newSecretToken() {
  return randomBytes(32).toString('base64url');
}

/** @returns {{ ok: true } | { ok: false, reason: string }} */
export function verifySecretToken({ header, secret }) {
  if (!secret || !SECRET_TOKEN_RE.test(secret)) return { ok: false, reason: 'no-secret' };
  if (typeof header !== 'string' || !header) return { ok: false, reason: 'missing-header' };
  // Hash both sides so the compare is constant-time whatever the lengths.
  const a = createHash('sha256').update(header).digest();
  const b = createHash('sha256').update(secret).digest();
  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'mismatch' };
}
