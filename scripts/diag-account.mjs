// One-off check: admin accounts' phones and the «جرّب إشعار» requests. Prints only dates, counts and statuses.
import { cleanPrefs } from '../js/push-core.js';
const env = (k) => (process.env[k] || '').trim();
const base = env('SUPABASE_URL').replace(/\/+$/, ''); const key = env('SUPABASE_SERVICE_KEY');
const headers = { apikey: key, 'Content-Type': 'application/json' };
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
const get = async (p) => { const r = await fetch(base + p, { headers }); const t = await r.text(); if (!r.ok) throw new Error(`${p.split('?')[0]} HTTP ${r.status} ${t.slice(0, 160)}`); return JSON.parse(t); };
const out = (s) => console.log('DIAG ' + s);
const admins = await get('/rest/v1/profiles?is_admin=eq.true&select=id,last_seen');
out(`admin accounts: ${admins.length}`);
for (const [i, a] of admins.entries()) {
  const subs = await get(`/rest/v1/push_subscriptions?user_id=eq.${a.id}&select=endpoint,prefs,created_at,updated_at,last_remind`);
  out(`admin ${i + 1}: last seen ${String(a.last_seen).slice(0, 16)} · phones ${subs.length}`);
  for (const s of subs) { const host = new URL(s.endpoint).host; const p = cleanPrefs(s.prefs || {}); out(`   ${host.includes('apple') ? 'iPhone' : host} · saved ${String(s.created_at).slice(0, 16)} · updated ${String(s.updated_at).slice(0, 16)} · last_remind ${s.last_remind} · lang ${p.lang}`); }
  try {
    const reqs = await get(`/rest/v1/push_test_requests?user_id=eq.${a.id}&select=at,done&order=at.desc&limit=5`);
    out(`   test requests: ${reqs.length} ${reqs.map((r) => `${String(r.at).slice(11, 19)}${r.done ? ' done' : ' waiting'}`).join(', ')}`);
  } catch (e) { out('   test requests: ' + e.message); }
}
try { const all = await get('/rest/v1/push_test_requests?select=at,done&order=at.desc&limit=10'); out(`all test requests: ${all.length} ${all.map((r) => `${String(r.at).slice(11, 19)}${r.done ? ' done' : ' waiting'}`).join(', ')}`); } catch (e) { out('all test requests: ' + e.message); }
const subs = await get('/rest/v1/push_subscriptions?select=updated_at&order=updated_at.desc&limit=5');
out(`newest phone updates: ${subs.map((s) => String(s.updated_at).slice(5, 16)).join(', ')}`);
