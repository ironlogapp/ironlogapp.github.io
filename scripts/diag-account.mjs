// One-off check of why one account gets no notifications. Finds it by the sha256 of its email,
// so the address is not in the code. Prints only yes/no, counts and dates: no email, id or address.
import { createHash } from 'node:crypto';
import { cleanPrefs, localParts } from '../js/push-core.js';
import { vapidKeys, sendPush } from './webpush.mjs';
const H = 'd7da8af4e52d22c4893b6ce87b10f5fca66046e6451a1b37cc779cc351650e42';
const env = (k) => (process.env[k] || '').trim();
const base = env('SUPABASE_URL').replace(/\/+$/, ''); const key = env('SUPABASE_SERVICE_KEY');
const headers = { apikey: key, 'Content-Type': 'application/json' };
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
const get = async (p) => { const r = await fetch(base + p, { headers }); const t = await r.text(); if (!r.ok) throw new Error(`${p.split('?')[0]} HTTP ${r.status} ${t.slice(0, 120)}`); return JSON.parse(t); };
const hash = (e) => createHash('sha256').update(String(e || '').trim().toLowerCase()).digest('hex');
const out = (s) => console.log('DIAG ' + s);
let authUser = null;
try {
  for (let page = 1; page <= 10 && !authUser; page++) {
    const j = await get(`/auth/v1/admin/users?page=${page}&per_page=1000`);
    const users = j.users || j;
    authUser = users.find((u) => hash(u.email) === H) || null;
    if (users.length < 1000) break;
  }
  out(`auth account: ${authUser ? 'found' : 'NOT found'}${authUser ? ` · confirmed: ${authUser.email_confirmed_at ? 'yes ' + authUser.email_confirmed_at.slice(0, 16) : 'NO'} · created ${String(authUser.created_at).slice(0, 16)} · last sign-in ${String(authUser.last_sign_in_at || 'never').slice(0, 16)}` : ''}`);
} catch (e) { out('auth lookup failed: ' + e.message); }
const profs = await get('/rest/v1/profiles?select=id,email,status,created_at,last_seen&limit=5000');
const p = profs.find((x) => hash(x.email) === H);
out(`profile: ${p ? `yes · status ${p.status} · last seen ${String(p.last_seen).slice(0, 16)}` : 'NO (not in profiles)'}`);
const uid = p?.id || authUser?.id;
if (uid) {
  const subs = await get(`/rest/v1/push_subscriptions?user_id=eq.${uid}&select=endpoint,p256dh,auth,prefs,created_at,updated_at,last_remind,last_weekly`);
  out(`push subscriptions: ${subs.length}`);
  for (const s of subs) {
    const pr = cleanPrefs(s.prefs || {});
    const host = new URL(s.endpoint).host;
    out(`  service ${host.includes('apple') ? 'Apple (iPhone)' : host.includes('google') ? 'Google (Android/Chrome)' : host} · saved ${String(s.created_at).slice(0, 16)} · updated ${String(s.updated_at).slice(0, 16)} · last_remind ${s.last_remind} · remind ${pr.remind} · days ${JSON.stringify(pr.days)} · hour ${pr.hour} · tz ${pr.tz} · lang ${pr.lang} · fem ${pr.fem}`);
  }
  const w = await get(`/rest/v1/records?user_id=eq.${uid}&kind=eq.workout&deleted_at=is.null&select=data->>startedAt,data->>finishedAt&limit=500`);
  const today = localParts(Date.now(), 'Asia/Riyadh').day;
  const sorted = w.map((x) => x.startedAt || '').filter(Boolean).sort();
  out(`workouts: ${w.length} · last started ${(sorted.at(-1) || 'none').slice(0, 16)} · started today (Riyadh ${today}): ${sorted.filter((t) => localParts(Date.parse(t), 'Asia/Riyadh').day === today).length}`);
}

// diag-send: one test notification to this account's phones only (only after the owner says yes, Dec 22: his Android test account).
if (env('PUSH_MODE') === 'diag-send') {
  if (!uid) out('send: no account, nothing sent');
  else {
    const subs = await get(`/rest/v1/push_subscriptions?user_id=eq.${uid}&select=endpoint,p256dh,auth`);
    if (!subs.length) out('send: this account has no phone with notifications on, nothing sent');
    const keys = vapidKeys(env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
    for (const s of subs) {
      const r = await sendPush(s, { title: 'إشعار تجربة 🔔', body: 'لو الإشعار ده ظهر والشاشة مقفولة، يبقى الإشعارات شغالة ✅', url: '#/home', tag: 'test', at: Date.now() }, keys, env('VAPID_SUBJECT') || 'https://ironlogapp.github.io');
      out(`send: ${r.ok ? 'accepted by the push service' : r.gone ? 'GONE (phone unsubscribed)' : 'FAILED status ' + (r.status || 'network')}`);
    }
  }
}
