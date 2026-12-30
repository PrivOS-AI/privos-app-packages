// Inbound webhook signature check (HMAC-SHA256). No dependencies, constant-time compare.
// Contract (what the Hub endpoint must do before posting an event into a room):
//   1. Read the raw request body bytes, before any JSON parsing.
//   2. Signed content = raw body, or `${timestamp}.${raw body}` when a timestamp header is set.
//   3. Expected = HMAC-SHA256(secret, signed content), hex or base64, with the optional prefix.
//   4. Refuse (401) on a missing/mismatched signature or a timestamp outside the tolerance.
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * @param {object} o
 * @param {Buffer|string} o.body       raw request body
 * @param {string} o.secret            shared webhook secret (from the vault, never logged)
 * @param {string|undefined} o.signature  value of the signature header
 * @param {string} [o.prefix]          e.g. "sha256=" (GitHub) ; "" for none
 * @param {'hex'|'base64'} [o.encoding]
 * @param {string} [o.timestamp]       value of the timestamp header (seconds since epoch)
 * @param {number} [o.toleranceSeconds] replay window when a timestamp is used (default 300)
 * @param {number} [o.now]             test seam, seconds
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export function verifyWebhook({ body, secret, signature, prefix = 'sha256=', encoding = 'hex', timestamp, toleranceSeconds = 300, now }) {
  if (!secret) return { ok: false, reason: 'no-secret' };
  if (typeof signature !== 'string' || !signature) return { ok: false, reason: 'missing-signature' };
  if (prefix && !signature.startsWith(prefix)) return { ok: false, reason: 'bad-prefix' };
  let signed = Buffer.isBuffer(body) ? body : Buffer.from(body ?? '', 'utf8');
  if (timestamp !== undefined) {
    const ts = Number(timestamp);
    const nowS = now ?? Math.floor(Date.now() / 1000);
    if (!Number.isFinite(ts) || Math.abs(nowS - ts) > toleranceSeconds) return { ok: false, reason: 'stale-timestamp' };
    signed = Buffer.concat([Buffer.from(`${timestamp}.`), signed]);
  }
  const expected = createHmac('sha256', secret).update(signed).digest();
  let given;
  try {
    given = Buffer.from(signature.slice(prefix.length), encoding);
  } catch {
    return { ok: false, reason: 'bad-encoding' };
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: 'mismatch' };
  return { ok: true };
}

/** Signature header value a sender would produce; used by tests and by the setup guide. */
export function signWebhook({ body, secret, prefix = 'sha256=', encoding = 'hex', timestamp }) {
  const raw = Buffer.isBuffer(body) ? body : Buffer.from(body ?? '', 'utf8');
  const signed = timestamp !== undefined ? Buffer.concat([Buffer.from(`${timestamp}.`), raw]) : raw;
  return prefix + createHmac('sha256', secret).update(signed).digest(encoding);
}
