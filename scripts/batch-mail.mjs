// Iron Log — one batch of a one-time email, shared by the batch senders (onboard-mail.mjs, away-mail.mjs, first-mail.mjs). Each run sends
// only the exact batch the admin panel shows, and only with that batch's code; each person once, one
// batch a day, never to anyone who replied «إلغاء» or whose mail came back. Code TEST goes to the app's
// own mailbox only. The Actions log of a public repo is public: counts only, never emails.
import { batchCode, sentToday } from '../js/unconfirmed.js';
import { open, validAddress, mailExtras } from './smtp.mjs';
import { findBouncesBoth, markBounces, codesAccount } from './bounces.mjs';

const env = (k) => (process.env[k] || '').trim();
// A mail server's error can repeat an address; the log is public, so none ever gets through.
const noAddress = (s) => String(s).replace(/[^\s<>()"']+@[^\s<>()"']+/g, '***');

// activeSince (ms, optional): also notes who synced anything since then, as last_sync.
// neverLogged (optional): also notes who has no workout, as never_logged. The database answers with ids only.
export async function loadUsers({ base, headers, fetchFn, activeSince = null, neverLogged = false }) {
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
      if (r.length < 1000) return out;
    }
    throw new Error('too many rows to read safely');
  };
  const prof = new Map((await rows('/rest/v1/profiles?select=id,status,is_admin,last_seen&order=id')).map((p) => [p.id, p]));
  const info = new Map((await rows('/rest/v1/records?kind=eq.settings&id=eq.main&deleted_at=is.null&select=user_id,name:data->profile->>name,gender:data->profile->>gender')).map((r) => [r.user_id, r]));
  const since = activeSince == null ? null : new Date(activeSince).toISOString();
  const active = new Set(since ? (await rows(`/rest/v1/records?updated_at=gte.${since}&select=user_id&order=user_id,kind,id`)).map((r) => r.user_id) : []);
  let never = null;
  if (neverLogged) {
    const ids = await get('/rest/v1/rpc/users_never_logged');
    if (!Array.isArray(ids)) throw new Error('could not tell who has no workout');
    never = new Set(ids);
  }
  return users.filter((u) => u.email_confirmed_at && u.email && prof.has(u.id)).map((u) => {
    const p = prof.get(u.id), i = info.get(u.id) || {};
    return {
      id: u.id, email: String(u.email).toLowerCase(), created_at: u.created_at,
      name: i.name || '', gender: i.gender === 'female' ? 'female' : i.gender === 'male' ? 'male' : null,
      blocked: p.status === 'blocked', admin: !!p.is_admin,
      last_seen: p.last_seen || null, last_sync: active.has(u.id) ? since : null,
      followup_mailed: u.app_metadata?.followup_sent_at || null, away_mailed: u.app_metadata?.away_mail_sent_at || null,
      first_mailed: u.app_metadata?.first_mail_sent_at || null, ...(never ? { never_logged: never.has(u.id) } : {}),
      mailed: u.app_metadata?.users_mail_sent_at || null, onboard_mailed: u.app_metadata?.onboard_mail_sent_at || null, optout: u.app_metadata?.mail_optout || null, bounced: u.app_metadata?.followup_bounced || null,
      bounce_reason: u.app_metadata?.bounce_reason || null
    };
  });
}

// One batch of a one-time email, shared by the senders. cfg says which email, which people and where
// "already got it" is kept: { field, key, batch(users), stats(users), mail(user), tests: [user,…] },
// and optionally activeSince(now) and neverLogged (see loadUsers), doneText (the log line when nobody is left) and
// adminCopy: the admin's own address gets the email, alone with code TEST (instead of tests) and as one
// extra copy with each batch, never counted, marked or part of the code.
export async function sendBatch(cfg, {
  url = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_KEY'),
  user = env('GMAIL_USER'), pass = env('GMAIL_APP_PASSWORD').replace(/\s+/g, ''), code = env('BATCH_CODE'),
  fetchFn = fetch, smtp = open, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), gapMs = 20000,
  bounceFn = null, afterWaitMs = 180000, now = Date.now(), log: rawLog = console.log
} = {}) {
  const log = (s) => rawLog(noAddress(s));
  const findAll = bounceFn || ((a) => findBouncesBoth({ ...a, log }));
  if (!url || !serviceKey) { log('Supabase is not set up (SUPABASE_URL or SUPABASE_SERVICE_KEY missing). Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  if (!user || !pass) { log('GMAIL_APP_PASSWORD is not in GitHub Secrets yet. Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  const base = url.replace(/\/+$/, '');
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;

  const load = () => loadUsers({ base, headers, fetchFn, activeSince: cfg.activeSince ? cfg.activeSince(now) : null, neverLogged: !!cfg.neverLogged });
  // The one admin account, or null when there isn't exactly one: never a guess.
  const theAdmin = (list) => { const a = list.filter((u) => u.admin && !u.blocked && validAddress(u.email)); return a.length === 1 ? a[0] : null; };

  // The real email to the admin's own address, nobody else: does it land in the inbox or in Spam?
  if (code.toUpperCase() === 'TEST' && cfg.adminCopy) {
    const me = theAdmin(await load());
    if (!me) { log('Could not tell which account is the admin (there must be exactly one). Nothing sent.'); return { sent: 0, stop: 'setup' }; }
    const conn = await smtp({ user, pass, fromName: 'Iron Log' });
    const m = cfg.mail(me);
    await conn.send(me.email, m.subject, m.text, m.html, mailExtras(user));
    await conn.close();
    log("Test: 1 email sent to the admin's own address. Nobody else got anything.");
    return { sent: 1, stop: 'test' };
  }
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

  const users = await load();
  // Mail that came back: marked, so it is never sent again.
  const sync = async () => {
    try { const n = await markBounces({ bounces: await findAll({ user, pass }), users, self: [user, ...codesAccount().map((a) => a.user)], base, headers, fetchFn }); if (n) log(`Bounces found and marked: ${n}.`); return n; }
    catch (e) { log(`Could not read bounces: ${String(e.message || e).slice(0, 120)}`); return 0; }
  };
  const st = cfg.stats(users, now);
  const batch = cfg.batch(users, undefined, now);
  const expected = batchCode(batch.map((u) => u.email));
  log(`Could get the email: ${st.can}. Already got it: ${st.mailed}. Said «إلغاء»: ${st.optout}. This batch: ${batch.length}.`);
  const recent = sentToday(users.map((u) => u[cfg.field]), now);
  if (!batch.length && recent) { log(`Today's batch already went out (${recent} emails in the last 20 hours). One batch a day keeps Gmail happy. Nothing sent.`); return { sent: 0, stop: 'today' }; }
  if (!batch.length) { log(cfg.doneText || 'Everyone who could get it already did (or signed up in the last 2 days). Nothing sent.'); return { sent: 0, stop: 'done' }; }
  if (!code || code.toUpperCase() !== expected) {
    log('The batch code does not match the batch the admin panel shows now (the list may have changed). Open the admin panel again and use the code shown there. Nothing sent.');
    return { sent: 0, stop: 'code' };
  }
  // Mail that came back since the admin looked: marked, and left out of this batch (never added to it).
  await sync();
  const send = batch.filter((u) => !u.bounced);
  if (send.length < batch.length) log(`Left out of this batch because their mail came back: ${batch.length - send.length}.`);

  let sent = 0, conn = null;
  try {
    conn = await smtp({ user, pass, fromName: 'Iron Log' });
    const me = cfg.adminCopy && send.length ? theAdmin(users) : null;
    if (me) {
      // A problem with the admin's copy never holds back the batch.
      try { const m = cfg.mail(me); await conn.send(me.email, m.subject, m.text, m.html, mailExtras(user)); log("One extra copy sent to the admin's own address."); await sleep(gapMs); }
      catch (e) { log(`The admin's copy did not go out: ${String(e.message || e).slice(0, 80)}`); await conn.close(); conn = await smtp({ user, pass, fromName: 'Iron Log' }); }
    }
    for (const u of send) {
      if (!validAddress(u.email)) continue;
      const m = cfg.mail(u);
      // Gmail may hang up during the pause between emails: connect again, nothing else changes.
      if (conn.alive === false) conn = await smtp({ user, pass, fromName: 'Iron Log' });
      await conn.send(u.email, m.subject, m.text, m.html, mailExtras(user));
      sent++;
      // Mark right away so a second run can never email the same person again.
      const res = await fetchFn(`${base}/auth/v1/admin/users/${u.id}`, { method: 'PUT', headers, body: JSON.stringify({ app_metadata: { [cfg.key]: new Date().toISOString() } }) });
      if (!res.ok) throw new Error(`could not mark as sent: HTTP ${res.status}`);
      if (sent < send.length) await sleep(gapMs);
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
