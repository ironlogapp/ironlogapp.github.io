import { test } from 'node:test';
import assert from 'node:assert/strict';

const { cleanEmail, validEmail, latinDigits, freshPendingCode } = await import('../js/core.js');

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
  assert.match(app, /freshPendingCode\(db\.getMeta\('pendingEmail'\), db\.getMeta\('pendingAt'\)\) \? '\/code' : '\/login'/);
  assert.ok((auth.match(/setMeta\('pendingAt', Date\.now\(\)\)/g) || []).length >= 2, 'set on send and on resend');
  assert.equal((auth.match(/setMeta\('pendingAt', null\)/g) || []).length, 2, 'cleared on success and on change email');
});

test('sign-in: asking again too soon for the same email goes to the code screen, not a dead end', async () => {
  const { readFileSync } = await import('node:fs');
  const auth = readFileSync(new URL('../js/screens/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /if \(rateLimited\(e\) && email === db\.getMeta\('pendingEmail'\)\) \{[\s\S]*?go\('\/code'\);\s*return;/);
});
