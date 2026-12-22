// One-off check: the admin account(s) and his Android test account (found by the sha256 of its email,
// so the address is not in the code). Prints only dates, counts, hosts and statuses.
// diag-send: «جديد في Iron Log 📸» again to these accounts only (his ask, Dec 22 10:33Z).
import { createHash } from 'node:crypto';
import { cleanPrefs } from '../js/push-core.js';
import { vapidKeys, sendPush } from './webpush.mjs';
const H = 'd7da8af4e52d22c4893b6ce87b10f5fca66046e6451a1b37cc779cc351650e42';
const env = (k) => (process.env[k] || '').trim();
const base = env('SUPABASE_URL').replace(/\/+$/, ''); const key = env('SUPABASE_SERVICE_KEY');
const headers = { apikey: key, 'Content-Type': 'application/json' };
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
const get = async (p) => { const r = await fetch(base + p, { headers }); const t = await r.text(); if (!r.ok) throw new Error(`${p.split('?')[0]} HTTP ${r.status} ${t.slice(0, 120)}`); return JSON.parse(t); };
const hash = (e) => createHash('sha256').update(String(e || '').trim().toLowerCase()).digest('hex');
const out = (s) => console.log('DIAG ' + s);
const profs = await get('/rest/v1/profiles?select=id,email,is_admin,last_seen&limit=5000');
const targets = profs.filter((p) => p.is_admin || hash(p.email) === H).map((p) => ({ id: p.id, label: p.is_admin ? 'admin' : 'android-test', seen: p.last_seen }));
const send = env('PUSH_MODE') === 'diag-send';
const keys = send ? vapidKeys(env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY')) : null;
for (const t of targets) {
  const subs = await get(`/rest/v1/push_subscriptions?user_id=eq.${t.id}&select=endpoint,p256dh,auth,prefs,created_at,updated_at`);
  out(`${t.label}: last seen ${String(t.seen).slice(0, 16)} · phones ${subs.length}`);
  for (const s of subs) {
    const host = new URL(s.endpoint).host; const p = cleanPrefs(s.prefs || {});
    out(`   ${host} · saved ${String(s.created_at).slice(0, 16)} · updated ${String(s.updated_at).slice(0, 16)} · lang ${p.lang} · fem ${p.fem}`);
    if (!send) continue;
    const en = p.lang === 'en';
    const msg = en
      ? { title: 'New in Iron Log 📸', body: 'Because you matter to us and we care about every detail and your opinion 🤍 we added a photo for every exercise in the exercise library, to make your workouts easier 💪' }
      : { title: 'جديد في Iron Log 📸', body: 'ولأنك غالي علينا وبنهتم بأدق تفاصيلك ورأيك عندنا مهم 🤍 ضفنا صورة لكل تمرين في مكتبة التمارين، عشان تمرينتك تبقى أسهل 💪' };
    const r = await sendPush(s, { ...msg, url: '#/home', tag: 'exercise-photos', at: Date.now() }, keys, env('VAPID_SUBJECT') || 'https://ironlogapp.github.io');
    out(`   send: HTTP ${r.status || 'network'} ${r.ok ? 'accepted' : r.gone ? 'GONE' : 'FAILED'}`);
  }
}
const recent = await get('/rest/v1/push_subscriptions?select=endpoint,updated_at&order=updated_at.desc&limit=200');
const hosts = {}; for (const s of recent) { const h = new URL(s.endpoint).host; hosts[h] = (hosts[h] || 0) + 1; }
out(`all phones by service: ${JSON.stringify(hosts)}`);
