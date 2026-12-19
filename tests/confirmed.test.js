// Only accounts that confirmed the sign-in code get a profile and count in the admin (Dec 19 2026).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const schema = read('schema.sql');
const stats = read('admin-stats.sql');
const fix = read('confirmed-only.sql');

for (const [name, s] of [['schema.sql', schema], ['confirmed-only.sql', fix]]) {
  assert.match(s, /after insert on auth\.users\s+for each row when \(new\.email_confirmed_at is not null\)/, name + ': insert trigger waits for confirmation');
  assert.match(s, /after update of email_confirmed_at on auth\.users/, name + ': profile made when the code is confirmed');
  assert.doesNotMatch(s, /select u\.id, coalesce\(u\.email, ''\), u\.created_at from auth\.users u\s+on conflict/, name + ': backfill skips unconfirmed');
}
// Every admin count reads confirmed accounts only.
const confirmedJoins = (s) => (s.match(/join auth\.users u on u\.id = p\.id and u\.email_confirmed_at is not null/g) || []).length;
assert.equal(confirmedJoins(schema), 2, 'admin_list_users + admin_stats');
assert.equal(confirmedJoins(stats), 3, 'admin_push_stats total/active_week + insights total');
assert.equal(confirmedJoins(fix), 5, 'the fix file carries all five');
assert.doesNotMatch(stats, /\(select count\(\*\) from profiles\)/, 'no unfiltered totals left');
// Nothing is deleted.
assert.doesNotMatch(fix, /\bdelete\b/i);
console.log('confirmed tests passed');
