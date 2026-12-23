// Profile photo: the letter when there's no photo, and only a small JPEG is ever kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avatarLetter, validAvatar, avatarInner, AVATAR_MAX, lbAvatar } from '../js/avatar.js';
import { readFileSync } from 'node:fs';
import { cleanRecord } from '../js/clean.js';

test('the letter is the first letter of the name, in English', () => {
  assert.equal(avatarLetter('Ahmed', 'x@y.com'), 'A');
  assert.equal(avatarLetter('mohamed'), 'M');
  assert.equal(avatarLetter('أحمد'), 'A');
  assert.equal(avatarLetter('محمد'), 'M');
  assert.equal(avatarLetter('سارة'), 'S');
  assert.equal(avatarLetter('خالد'), 'K');
  assert.equal(avatarLetter('  نور '), 'N');
  assert.equal(avatarLetter('', 'zeyad@mail.com'), 'Z');
  assert.equal(avatarLetter('', ''), '?');
});

test('only a small JPEG data URL counts as a photo', () => {
  const ok = 'data:image/jpeg;base64,' + 'A'.repeat(100);
  assert.equal(validAvatar(ok), ok);
  assert.equal(validAvatar('data:image/svg+xml;base64,AAAA'), null);
  assert.equal(validAvatar('https://evil.example/x.jpg'), null);
  assert.equal(validAvatar('data:image/jpeg;base64,AA"><script>'), null);
  assert.equal(validAvatar('data:image/jpeg;base64,' + 'A'.repeat(AVATAR_MAX)), null);
  assert.match(avatarInner(ok, 'A'), /^<img src="data:image\/jpeg/);
  assert.equal(avatarInner('javascript:alert(1)', 'A'), '<span>A</span>');
});

test('settings from the server keep a good photo and drop a bad one', () => {
  const ok = 'data:image/jpeg;base64,' + 'B'.repeat(200);
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', avatar: ok }).avatar, ok);
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', avatar: 'data:text/html,hi' }).avatar, undefined);
});

test('settings keep the tiny copy only next to a real photo', () => {
  const big = 'data:image/jpeg;base64,' + 'C'.repeat(300), sm = 'data:image/jpeg;base64,' + 'D'.repeat(50);
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', avatar: big, avatarSm: sm }).avatarSm, sm);
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', avatarSm: sm }).avatarSm, undefined);
  assert.equal(cleanRecord('settings', { id: 'main', unit: 'kg', avatar: big, avatarSm: 'data:image/jpeg;base64,' + 'E'.repeat(9000) }).avatarSm, undefined);
});

test('leaderboard: the photo the server sent shows, anything else falls back to the letter', () => {
  const ph = 'data:image/jpeg;base64,' + 'B'.repeat(200);
  assert.match(lbAvatar({ display_name: 'Ahmed', photo: ph }), /<img src="data:image\/jpeg;base64,B+"/);
  assert.match(lbAvatar({ display_name: 'سارة', photo: null }), /<span>S<\/span>/);
  assert.doesNotMatch(lbAvatar({ display_name: 'x', photo: 'javascript:alert(1)' }), /<img/);
  assert.doesNotMatch(lbAvatar({ display_name: 'x', photo: 'data:image/jpeg;base64,' + 'A'.repeat(9001) }), /<img/);
  assert.doesNotMatch(lbAvatar({ display_name: '<b>', photo: undefined }), /<b>/);
});

test('leaderboard SQL: photos for men only, from the small copy only', () => {
  const sql = readFileSync(new URL('../supabase/leaderboard.sql', import.meta.url), 'utf8');
  const fn = sql.slice(sql.indexOf('function public.lb_photo'), sql.indexOf('$$;', sql.indexOf('function public.lb_photo')));
  assert.match(fn, /->>'gender' = 'male'/);
  assert.match(fn, /->>'avatarSm'/);
  assert.doesNotMatch(fn, /female/);
  assert.match(sql, /revoke all on function public\.lb_photo\(uuid\) from public, anon, authenticated/);
  assert.match(sql, /returns table \(rank int, display_name text, score int, is_me boolean, photo text\)/);
});
