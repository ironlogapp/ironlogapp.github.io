// Iron Log — the hourly notification sender (runs on GitHub Actions, see .github/workflows/push.yml).
// It asks Supabase who has notifications on, works out in each person's own time zone what is due,
// sends it, and remembers it so nobody gets the same one twice.
// The Actions log of a public repo is public, so this prints counts only: no emails, ids or addresses.
import { decide, decideRemindAll, buildMessage, dueAnnouncement, nextDayName, annFits } from '../js/push-core.js';
import { vapidKeys, sendPush } from './webpush.mjs';

const env = (k) => (process.env[k] || '').trim();

export async function run({
  url = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_KEY'),
  pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_KEY'), subject = env('VAPID_SUBJECT'),
  mode = env('PUSH_MODE') || 'scheduled', now = Date.now(), announcements = undefined, fetchFn = fetch, log = console.log
} = {}) {
  if (!url || !serviceKey || !pub || !priv) {
    log('Notifications are not set up yet (SUPABASE_SERVICE_KEY, VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY missing). Nothing to send.');
    return { skipped: true };
  }
  const keys = vapidKeys(pub, priv);
  const base = url.replace(/\/+$/, '');
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;   // the older JWT style key
  const rpc = async (fn, args = {}) => {
    const res = await fetchFn(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
    const text = await res.text();
    if (!res.ok) throw new Error(`${fn} failed: HTTP ${res.status} ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : null;
  };

  const subs = (await rpc('push_targets')) || [];
  const jobs = [];
  const ann = mode === 'announce' ? dueAnnouncement(now, announcements) : null;
  if (mode === 'announce' && !ann) log('Announce mode: no message is due now. Nothing to send.');
  for (const s of subs) {
    if (mode === 'announce') {
      if (ann && annFits(ann, s, now)) jobs.push({ s, kind: 'announce', data: { id: ann.id }, day: null });
      continue;
    }
    if (mode === 'test') {
      if (s.is_admin) jobs.push({ s, kind: 'test', data: {}, day: null });
      continue;
    }
    if (mode === 'test-remind') {
      // The workout reminder and the rest-day message exactly as users get them, to admin accounts only. Not marked.
      if (s.is_admin) {
        jobs.push({ s, kind: 'remind', data: { dayName: nextDayName(s.program, s.recent) }, day: null });
        jobs.push({ s, kind: 'rest', data: {}, day: null });
      }
      continue;
    }
    if (mode === 'remind-all') {
      // One-off, sent by hand: the workout reminder to everyone with notifications on, today, whatever their days.
      // Skips who already trained today and who already got today's reminder; marks it so the hourly one doesn't repeat.
      for (const d of decideRemindAll(s, now)) jobs.push({ s, ...d });
      continue;
    }
    for (const d of decide(s, now)) jobs.push({ s, ...d });
  }
  // «جرّب إشعار» from the app: each request starts this run right away (supabase/hourly-push.sql).
  // The test goes the same way as the real reminders, so if it arrives, they arrive.
  if (mode === 'scheduled') {
    let tests = [];
    try { tests = (await rpc('push_test_targets')) || []; } catch { /* not set up yet */ }
    for (const s of tests) jobs.push({ s, kind: 'test', data: {}, day: null });
    if (tests.length) log(`Test requests: ${tests.length} phone(s)`);
  }

  const count = { subscriptions: subs.length, due: jobs.length, sent: 0, gone: 0, failed: 0 };
  const statuses = {};
  const goneSet = new Set();
  const tally = {};   // per kind: how many went out, failed or were removed, for the admin panel
  let i = 0;
  async function worker() {
    while (i < jobs.length) {
      const j = jobs[i++];
      if (goneSet.has(j.s.endpoint)) continue;
      const msg = buildMessage(j.kind, j.data, { lang: j.s.prefs?.lang, fem: j.s.prefs?.fem === true });
      if (!msg) continue;
      // at = when it left, so the phone can tell if Android held it back (see sw.js noteLate).
      const r = await sendPush(j.s, { ...msg, tag: j.data?.id || j.kind, at: Date.now() }, keys, subject || 'https://ironlogapp.github.io', { fetchFn });
      // The admin numbers table only knows remind/weekly/announce/test: the rest-day message and the one-off
      // reminder are filed as 'remind' with a label, so no database change is needed.
      const [logKind, label] = j.kind === 'announce' ? ['announce', j.data.id] : j.kind === 'rest' ? ['remind', 'rest-day'] : j.data?.any ? ['remind', 'remind-all'] : [j.kind, null];
      const key = `${logKind}:${label || ''}`;
      const t = tally[key] || (tally[key] = { kind: logKind, label, sent: 0, failed: 0, gone: 0, men: 0, women: 0 });
      t[r.ok ? 'sent' : r.gone ? 'gone' : 'failed']++;
      // Men and women among the phones it reached: a count only, from the phone's own setting (fem).
      if (r.ok) t[j.s.prefs?.fem === true ? 'women' : 'men']++;
      if (r.ok) {
        count.sent++;
        if (j.day) await rpc('push_mark', { ep: j.s.endpoint, kind: j.kind === 'rest' ? 'remind' : j.kind, day: j.day });
      } else if (r.gone) {
        count.gone++;
        goneSet.add(j.s.endpoint);
        await rpc('push_drop', { ep: j.s.endpoint });
      } else {
        count.failed++;
        statuses[r.status || 'network'] = (statuses[r.status || 'network'] || 0) + 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  // Counts for the admin panel (no endpoints, no people). Needs admin-stats.sql; sending never waits on it.
  const items = Object.values(tally).slice(0, 10);
  if (items.length) {
    try { await rpc('push_log_add', { items }); }
    catch { log('Admin numbers not saved: run supabase/admin-stats.sql in Supabase once.'); }
  }
  for (const t of items) log(`${t.label || t.kind}: sent ${t.sent} · men ${t.men} · women ${t.women}`);
  log(`Subscriptions: ${count.subscriptions} · due now: ${count.due} · sent: ${count.sent} · removed (phone unsubscribed): ${count.gone} · failed: ${count.failed}${count.failed ? ` ${JSON.stringify(statuses)}` : ''}`);
  if ((mode === 'test' || mode === 'test-remind') && !jobs.length) log('Test mode: no admin account has notifications on yet. Turn them on in the app first (Settings > Notifications).');
  return count;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((c) => { if (c.failed && !c.sent) process.exitCode = 1; }).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
