import { test } from 'node:test';
import assert from 'node:assert/strict';

const { cleanEmail, validEmail, latinDigits, freshPendingCode, authErrorKind, emailTypoFix, RESEND_WAIT_MS, tooSoonToResend } = await import('../js/core.js');

test('email: invisible marks and Arabic digits from the phone keyboard are cleaned', () => {
  const plain = 'ahmedglal216246@gmail.com';
  for (const typed of [
    plain, ` ${plain} `, `\u200E${plain}`, `${plain}\u200F`, `ahmed\u200Bglal216246@gmail.com`, `\u202A${plain}\u202C`,
    'ahmedglal٢١٦٢٤٦@gmail.com', 'ahmedglal۲۱۶۲۴۶@gmail.com', 'AhmedGlal216246@Gmail.com', 'ahmedglal216246＠gmail.com', `${plain}\u00A0`
  ]) {
    assert.equal(cleanEmail(typed), plain, JSON.stringify(typed));
    assert.ok(validEmail(cleanEmail(typed)), JSON.stringify(typed));
  }
  for (const bad of ['ahmed', 'a@b', 'a..b@gmail.com', 'a@gmail', '@gmail.com']) assert.ok(!validEmail(cleanEmail(bad)), bad);
});

test('code: Arabic digits count as digits', () => {
  assert.equal(latinDigits('١٢٣٤٥٦'), '123456');
  assert.equal(latinDigits('۱۲۳۴۵۶'), '123456');
});

test('sign-in: a code asked for in the last hour reopens the code screen after a reload', () => {
  const now = Date.parse('2026-12-19T22:00:00Z');
  assert.equal(freshPendingCode('a@gmail.com', now - 5 * 60e3, now), 'a@gmail.com');
  assert.equal(freshPendingCode('a@gmail.com', now - 59 * 60e3, now), 'a@gmail.com');
  assert.equal(freshPendingCode('a@gmail.com', now - 61 * 60e3, now), null, 'expired');
  assert.equal(freshPendingCode('a@gmail.com', null, now), null, 'never asked or changed email');
  assert.equal(freshPendingCode('', now, now), null);
  assert.equal(freshPendingCode('a@gmail.com', now + 60e3, now), null, 'clock in the future');
});

test('sign-in: the guard and the code screen use it', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.match(app, /if \(freshPendingCode\(db\.getMeta\('pendingEmail'\), db\.getMeta\('pendingAt'\)\)\) return '\/code';/);
  assert.ok((auth.match(/setMeta\('pendingAt', Date\.now\(\)\)/g) || []).length >= 2, 'set on send and on resend');
  assert.equal((auth.match(/setMeta\('pendingAt', null\)/g) || []).length, 2, 'cleared on success and on change email');
});

test('sign-in: asking again too soon for the same email goes to the code screen, not a dead end', async () => {
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /if \(rateLimited\(e\) && email === db\.getMeta\('pendingEmail'\)\) \{[\s\S]*?go\('\/code'\);\s*return;/);
});

test('sign-in guard: with a fresh code, every signed-out address (login included) opens the code screen', async () => {
  const meta = new Map();
  globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} };
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('if (!s) {'), src.indexOf("if (base === '/login' || base === '/code') return '/home';"));
  const guard = new Function('s', 'base', 'db', 'freshPendingCode', body + 'return "SIGNED_IN";');
  const { freshPendingCode } = await import('../js/core.js');
  const db = { getMeta: (k) => meta.get(k) ?? null };
  meta.set('pendingEmail', 'a@gmail.com'); meta.set('pendingAt', Date.now() - 5 * 60e3);
  for (const b of ['/', '/home', '/login', '/settings']) assert.equal(guard(null, b, db, freshPendingCode), '/code', b);
  assert.equal(guard(null, '/code', db, freshPendingCode), null);
  meta.set('pendingAt', null);
  assert.equal(guard(null, '/login', db, freshPendingCode), null);
  assert.equal(guard(null, '/home', db, freshPendingCode), '/login');
  assert.equal(guard({}, '/home', db, freshPendingCode), 'SIGNED_IN');
});

test('sign-in errors: each Supabase answer gets its own reason', () => {
  const k = (status, code, message) => authErrorKind({ status, code, message }).kind;
  assert.equal(k(500, 'unexpected_failure', 'Error sending magic link email'), 'mail_down', 'Gmail refused (daily limit)');
  assert.equal(k(504, '', 'HTTP 504'), 'mail_down');
  assert.deepEqual(authErrorKind({ status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 37 seconds.' }), { kind: 'wait', seconds: 37 });
  assert.equal(k(429, 'over_email_send_rate_limit', 'email rate limit exceeded'), 'busy');
  assert.equal(k(400, 'email_address_invalid', 'Email address "x@test.com" is invalid'), 'bad_email');
  assert.equal(k(403, 'otp_expired', 'Token has expired or is invalid'), 'bad_code');
  assert.equal(k(422, 'signup_disabled', 'Signups not allowed for otp'), 'closed');
  assert.equal(k(0, 'network', 'network'), 'offline');
  assert.equal(k(400, 'validation_failed', 'something new'), 'other');
});

test('sign-in: common domain typos are caught, real domains are left alone', () => {
  for (const [typed, fixed] of [['a@gamil.com', 'a@gmail.com'], ['a@gmial.com', 'a@gmail.com'], ['a@gmail.con', 'a@gmail.com'], ['a@gmail.co', 'a@gmail.com'],
    ['a@gmai.com', 'a@gmail.com'], ['a@gmaill.com', 'a@gmail.com'], ['a@hotmial.com', 'a@hotmail.com'], ['a@yaho.com', 'a@yahoo.com'], ['a@outlok.com', 'a@outlook.com'], ['a@icloud.co', 'a@icloud.com']]) {
    assert.equal(emailTypoFix(typed), fixed, typed);
  }
  for (const ok of ['a@gmail.com', 'a@hotmail.com', 'a@mail.com', 'a@gmx.com', 'a@company.com', 'a@stc.com.sa', 'a@yandex.ru', 'a@hey.com', 'a@ymail.com']) assert.equal(emailTypoFix(ok), null, ok);
});

test('sign-in screen: shows the reason and asks about a typo before sending', async () => {
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /authErrorKind\(e\)/);
  for (const kind of ['offline', 'wait', 'busy', 'mail_down', 'bad_email', 'bad_code', 'closed']) assert.match(auth, new RegExp(`case '${kind}'`), kind);
  assert.match(auth, /emailTypoFix\(email\)/);
  assert.match(auth, /data-a="useFix"/);
  assert.ok(!/data-a="keepEmail"/.test(auth), 'one button only (his call)');
});

test('sign-in: «ابعته تاني» waits 3 minutes, also when asked again from the email screen', async () => {
  assert.equal(RESEND_WAIT_MS, 180e3);
  const now = Date.parse('2026-12-21T08:00:00Z');
  assert.equal(tooSoonToResend('a@gmail.com', 'a@gmail.com', now - 60e3, now), true);
  assert.equal(tooSoonToResend('a@gmail.com', 'a@gmail.com', now - 181e3, now), false);
  assert.equal(tooSoonToResend('b@gmail.com', 'a@gmail.com', now - 60e3, now), false, 'another email sends');
  assert.equal(tooSoonToResend('a@gmail.com', 'a@gmail.com', null, now), false);
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.ok(!/60000/.test(auth), 'no 1-minute wait left');
  assert.match(auth, /tooSoonToResend\(email, db\.getMeta\('pendingEmail'\), db\.getMeta\('pendingAt'\)\)/);
});

test('code screen: shows when the latest code was sent, and says so when a new one goes out', async () => {
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /\$\{sentAtHTML\(\)\}/);
  assert.match(auth, /اكتب الكود اللي في الإيميل اللي وصلك الساعة/);
  assert.equal((auth.match(/اكتب اللي في آخر إيميل بس/g) || []).length, 2, 'on resend and on a new request for the same email');
  assert.ok(!/فيه ضغط على البرنامج دلوقتي، فالكود/.test(auth), 'the wait line no longer says the app is busy');
});

test('sign-in: a mistyped provider never gets a code, pressing send again shows an error', async () => {
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.ok(!/typoOk/.test(auth), 'no way to send to gamil.com');
  assert.match(auth, /الإيميل ده فيه غلطة/);
});
