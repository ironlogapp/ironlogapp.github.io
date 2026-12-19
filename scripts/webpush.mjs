// Iron Log — Web Push for Node, with no packages: VAPID (RFC 8292) + message encryption (RFC 8291, aes128gcm).
// Used by scripts/send-push.mjs on GitHub Actions.
import crypto from 'node:crypto';
import { b64uToBytes, bytesToB64u, okEndpoint } from '../js/push-core.js';

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const cat = (...a) => Buffer.concat(a.map((x) => Buffer.from(x)));

// The private key as Node wants it, from the two base64url strings the admin screen made.
export function vapidKeys(publicKeyB64u, privateKeyB64u) {
  const pub = b64uToBytes(publicKeyB64u);
  const d = b64uToBytes(privateKeyB64u);
  if (pub.length !== 65 || pub[0] !== 4 || d.length !== 32) throw new Error('VAPID keys are not valid P-256 keys');
  const jwk = { kty: 'EC', crv: 'P-256', x: bytesToB64u(pub.slice(1, 33)), y: bytesToB64u(pub.slice(33)), d: bytesToB64u(d) };
  // The two must belong together, or every push would be refused.
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(d));
  if (!ecdh.getPublicKey().equals(Buffer.from(pub))) throw new Error('VAPID public and private keys do not match');
  const key = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  return { key, publicKey: publicKeyB64u };
}

// "Authorization: vapid t=…, k=…" for one push service.
export function vapidHeader(endpoint, keys, subject, now = Date.now()) {
  const aud = new URL(endpoint).origin;
  const enc = (o) => bytesToB64u(Buffer.from(JSON.stringify(o)));
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const sig = crypto.sign('sha256', Buffer.from(unsigned), { key: keys.key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${unsigned}.${bytesToB64u(sig)}, k=${keys.publicKey}`;
}

// Encrypts one message for one subscription. salt and the sender's one-time key can be given for tests.
export function encrypt(plaintext, p256dhB64u, authB64u, { salt = crypto.randomBytes(16), asKey = null } = {}) {
  const uaPublic = Buffer.from(b64uToBytes(p256dhB64u));
  const authSecret = Buffer.from(b64uToBytes(authB64u));
  if (uaPublic.length !== 65 || authSecret.length !== 16) throw new Error('bad subscription keys');
  const ecdh = crypto.createECDH('prime256v1');
  if (asKey) ecdh.setPrivateKey(Buffer.from(b64uToBytes(asKey))); else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const prkKey = hmac(authSecret, ecdhSecret);
  const ikm = hmac(prkKey, cat(Buffer.from('WebPush: info\0'), uaPublic, asPublic, [1]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, cat(Buffer.from('Content-Encoding: aes128gcm\0'), [1])).subarray(0, 16);
  const nonce = hmac(prk, cat(Buffer.from('Content-Encoding: nonce\0'), [1])).subarray(0, 12);
  const data = cat(Buffer.from(plaintext), [2]);          // one record, so the "last record" mark
  const rs = 4096;
  if (data.length + 16 > rs) throw new Error('message too long');
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = cat(c.update(data), c.final(), c.getAuthTag());
  const head = Buffer.alloc(21);
  Buffer.from(salt).copy(head, 0);
  head.writeUInt32BE(rs, 16);
  head[20] = asPublic.length;
  return cat(head, asPublic, body);
}

// Sends one notification. Returns { ok, gone, status }. gone = the phone unsubscribed, delete the row.
export async function sendPush(sub, payload, keys, subject, { ttl = 6 * 3600, fetchFn = fetch } = {}) {
  if (!okEndpoint(sub.endpoint)) return { ok: false, gone: true, status: 0 };
  const body = encrypt(JSON.stringify(payload), sub.p256dh, sub.auth);
  let res;
  try {
    res = await fetchFn(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: vapidHeader(sub.endpoint, keys, subject),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(ttl),
        // high = show it now. With normal, an iPhone that is locked or saving battery can hold the
        // notification until the phone wakes up or the app is opened (Apple's web push docs).
        Urgency: 'high'
      },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
  } catch (e) {
    return { ok: false, gone: false, status: 0, error: e.message };
  }
  return { ok: res.status >= 200 && res.status < 300, gone: res.status === 404 || res.status === 410, status: res.status };
}
