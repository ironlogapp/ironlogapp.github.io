import { test } from 'node:test';
import assert from 'node:assert/strict';

const { cleanEmail, validEmail, latinDigits } = await import('../js/core.js');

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
