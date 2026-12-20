// Iron Log — the one-time «من أوائل عيلة Iron Log» email to people who use the app (runs on GitHub
// Actions, see .github/workflows/users-mail.yml, and ONLY when the admin presses Run workflow).
// It sends one batch: the exact batch the admin panel shows, and only if the admin typed that batch's
// code. Code TEST sends the men's and women's versions to the app's own mailbox and nobody else.
// Each person once (marked in Supabase), at most one batch a day, never to anyone who replied «إلغاء»
// or whose mail came back. The Actions log of a public repo is public: counts only, never emails.
import { usersMail, usersBatch, usersMailStats, batchCode } from '../js/usersmail.js';
import { open, validAddress, mailExtras } from './smtp.mjs';
import { findBounces, markBounces } from './bounces.mjs';

const env = (k) => (process.env[k] || '').trim();
const DAY_GAP_MS = 20 * 3600e3;

export async function loadUsers({ base, headers, fetchFn }) {
  const get = async (path) => {
    const res = await fetchFn(`${base}${path}`, { headers });
    const text = await res.text();
    if (!res.ok) throw new Error(`Supabase ${path.split('?')[0]} failed: HTTP ${res.status}`);
    return text ? JSON.parse(text) : null;
  };
  const users = [];
  for (let page = 1; page <= 50; page++) {
    const r = await get(`/auth/v1/admin/users?page=${page}&per_page=1000`);
    const list = Array.isArray(r?.users) ? r.users : [];
    users.push(...list);
    if (list.length < 1000) break;
  }
  const rows = async (path) => {
    const out = [];
    for (let off = 0; off < 50000; off += 1000) {
      const r = (await get(`${path}&limit=1000&offset=${off}`)) || [];
      out.push(...r);
      if (r.length < 1000) break;
    }
    return out;
  };
  const prof = new Map((await rows('/rest/v1/profiles?select=id,status,is_admin')).map((p) => [p.id, p]));
  const info = new Map((await rows('/rest/v1/records?kind=eq.settings&id=eq.main&deleted_at=is.null&select=user_id,name:data->profile->>name,gender:data->profile->>gender')).map((r) => [r.user_id, r]));
  return users.filter((u) => u.email_confirmed_at && u.email && prof.has(u.id)).map((u) => {
    const p = prof.get(u.id), i = info.get(u.id) || {};
    return {
      id: u.id, email: String(u.email).toLowerCase(), created_at: u.created_at,
      name: i.name || '', gender: i.gender === 'female' ? 'female' : i.gender === 'male' ? 'male' : null,
      blocked: p.status === 'blocked', admin: !!p.is_admin,
      mailed: u.app_metadata?.users_mail_sent_at || null, onboard_mailed: u.app_metadata?.onboard_mail_sent_at || null, optout: u.app_metadata?.mail_optout || null, bounced: u.app_metadata?.followup_bounced || null,
      bounce_reason: u.app_metadata?.bounce_reason || null
    };
  });
}

// One batch of a one-time email, shared by the senders. cfg says which email, which people and where
// "already got it" is kept: { name, field, key, batch(users), stats(users), mail(user), tests: [user,…] }.
export async function sendBatch(cfg, {
  url = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_KEY'),
  user = env('GMAIL_USER'), pass = env('GMAIL_APP_PASSWORD').replace(/\s+/g, ''), code = env('BATCH_CODE'),
  fetchFn = fetch, smtp = open, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), gapMs = 20000,
  bounceFn = findBounces, afterWaitMs = 180000, now = Date.now(), log = console.log
} = {}) {
  if (!url || !serviceKey) { log('Supabase is not set up (SUPABASE_URL or SUPABASE_SERVICE_KEY missing). Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  if (!user || !pass) { log('GMAIL_APP_PASSWORD is not in GitHub Secrets yet. Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  const base = url.replace(/\/+$/, '');
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;

  // A look at the real email in the app's own inbox, nobody else.
  if (code.toUpperCase() === 'TEST') {
    const conn = await smtp({ user, pass, fromName: 'Iron Log' });
    for (const s of cfg.tests) {
      const m = cfg.mail(s);
      await conn.send(user, m.subject, m.text, m.html, mailExtras(user));
    }
    await conn.close();
    log(`Test: ${cfg.tests.length} email(s) sent to the app's own mailbox. Nobody else got anything.`);
    return { sent: cfg.tests.length, stop: 'test' };
  }

  const users = await loadUsers({ base, headers, fetchFn });
  // Mail that came back since the last batch: marked first, so it is never sent again.
  const sync = async () => {
    try { const n = await markBounces({ bounces: await bounceFn({ user, pass }), users, self: user, base, headers, fetchFn }); if (n) log(`Bounces found and marked: ${n}.`); return n; }
    catch (e) { log(`Could not read bounces: ${String(e.message || e).slice(0, 120)}`); return 0; }
  };
  if (await sync()) {
    log('New bounces were marked, so this batch changed. Open the admin panel again and use the new code. Nothing sent.');
    return { sent: 0, stop: 'bounces' };
  }
  const st = cfg.stats(users);
  const batch = cfg.batch(users);
  const expected = batchCode(batch.map((u) => u.email));
  log(`Could get the email: ${st.can}. Already got it: ${st.mailed}. Said «إلغاء»: ${st.optout}. This batch: ${batch.length}.`);
  if (!batch.length) { log('Everyone who could get it already did. Nothing sent.'); return { sent: 0, stop: 'done' }; }
  if (!code || code.toUpperCase() !== expected) {
    log('The batch code does not match the batch the admin panel shows now (the list may have changed). Open the admin panel again and use the code shown there. Nothing sent.');
    return { sent: 0, stop: 'code' };
  }
  const recent = users.filter((u) => u[cfg.field] && now - Date.parse(u[cfg.field]) < DAY_GAP_MS).length;
  if (recent) { log(`A batch already went out in the last 20 hours (${recent} emails). One batch a day keeps Gmail happy. Nothing sent.`); return { sent: 0, stop: 'today' }; }

  let sent = 0, conn = null;
  try {
    conn = await smtp({ user, pass, fromName: 'Iron Log' });
    for (const u of batch) {
      if (!validAddress(u.email)) continue;
      const m = cfg.mail(u);
      await conn.send(u.email, m.subject, m.text, m.html, mailExtras(user));
      sent++;
      // Mark right away so a second run can never email the same person again.
      const res = await fetchFn(`${base}/auth/v1/admin/users/${u.id}`, { method: 'PUT', headers, body: JSON.stringify({ app_metadata: { [cfg.key]: new Date().toISOString() } }) });
      if (!res.ok) throw new Error(`could not mark as sent: HTTP ${res.status}`);
      if (sent < batch.length) await sleep(gapMs);
    }
  } catch (e) {
    log(`Stopped after ${sent} sent: ${String(e.message || e).slice(0, 160)}`);
    if (conn) await conn.close();
    return { sent, stop: 'error' };
  }
  await conn.close();
  log(`Done: ${sent} sent. Left after this batch: ${st.can - st.mailed - sent}.`);
  // Most bounces come back within minutes: look again so tomorrow's batch skips them.
  await sleep(afterWaitMs);
  await sync();
  return { sent, stop: null };
}

export const USERS_CFG = {
  field: 'mailed', key: 'users_mail_sent_at', batch: usersBatch, stats: usersMailStats, mail: usersMail,
  tests: [{ name: 'أحمد', gender: 'male' }, { name: 'سارة', gender: 'female' }]
};
export const run = (opts) => sendBatch(USERS_CFG, opts);

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).slice(0, 160)); process.exitCode = 1; });
}
