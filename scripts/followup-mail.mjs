// Iron Log — the one-time "finish signing up" email (runs on GitHub Actions, see
// .github/workflows/followup-mail.yml, and ONLY when the admin presses Run workflow).
// It sends one batch: the exact batch the admin panel shows, and only if the admin typed that
// batch's code. Each person gets it once (marked in Supabase), at most one batch a day.
// The Actions log of a public repo is public, so this prints counts only, never emails.
import { analyze, nextBatch, batchCode, BATCH, FOLLOWUP, sentToday } from '../js/unconfirmed.js';
import { open, validAddress, mailExtras } from './smtp.mjs';
import { findBouncesBoth, markBounces, codesAccount } from './bounces.mjs';

const env = (k) => (process.env[k] || '').trim();

export async function run({
  url = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_KEY'),
  user = env('GMAIL_USER'), pass = env('GMAIL_APP_PASSWORD').replace(/\s+/g, ''), code = env('BATCH_CODE'),
  fetchFn = fetch, smtp = open, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), gapMs = 30000,
  bounceFn = (a) => findBouncesBoth({ ...a, log }), afterWaitMs = 180000, now = Date.now(), log = console.log
} = {}) {
  if (!url || !serviceKey) { log('Supabase is not set up (SUPABASE_URL or SUPABASE_SERVICE_KEY missing). Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  if (!user || !pass) { log('GMAIL_APP_PASSWORD is not in GitHub Secrets yet. Nothing sent.'); return { sent: 0, stop: 'setup' }; }

  const base = url.replace(/\/+$/, '');
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;
  const hdrs = headers;
  const call = async (path, opts = {}) => {
    const res = await fetchFn(`${base}/auth/v1/admin/${path}`, { ...opts, headers });
    const text = await res.text();
    if (!res.ok) throw new Error(`Supabase ${path.split('?')[0].split('/')[0]} failed: HTTP ${res.status}`);
    return text ? JSON.parse(text) : null;
  };

  // Everyone, straight from Supabase's account list.
  const all = [];
  for (let page = 1; page <= 50; page++) {
    const r = await call(`users?page=${page}&per_page=1000`);
    const users = Array.isArray(r?.users) ? r.users : [];
    all.push(...users);
    if (users.length < 1000) break;
  }
  const latest = (a, b) => (!a ? b || null : !b ? a : (a > b ? a : b));
  const un = all.filter((u) => !u.email_confirmed_at && u.email).map((u) => ({
    id: u.id, email: String(u.email).toLowerCase(), created_at: u.created_at,
    sent_at: latest(u.confirmation_sent_at, u.recovery_sent_at), mailed: u.app_metadata?.followup_sent_at || null,
    bounced: u.app_metadata?.followup_bounced || null, bounce_reason: u.app_metadata?.bounce_reason || null
  }));
  const confirmed = all.filter((u) => u.email_confirmed_at && u.email).map((u) => String(u.email).toLowerCase());
  const sync = async () => {
    try { const n = await markBounces({ bounces: await bounceFn({ user, pass }), users: un, self: [user, ...codesAccount().map((a) => a.user)], base, headers: hdrs, fetchFn }); if (n) log(`Bounces found and marked: ${n}.`); return n; }
    catch (e) { log(`Could not read bounces: ${String(e.message || e).slice(0, 120)}`); return 0; }
  };
  const a = analyze({ unconfirmed: un, confirmed });
  const ids = new Map(un.map((u) => [u.email, u.id]));
  const batch = nextBatch(a.rows, undefined, now);
  const expected = batchCode(batch.map((r) => r.email));
  log(`Could get the email: ${a.mailable}. Already got it: ${a.mailed}. This batch: ${batch.length}.`);

  const recent = sentToday(a.rows.map((r) => r.mailed), now);
  if (!batch.length && recent) { log(`Today's batch already went out (${recent} emails in the last 20 hours). One batch a day keeps Gmail happy. Nothing sent.`); return { sent: 0, stop: 'today' }; }
  if (!batch.length) { log('Everyone who could get it already did (or signed up in the last 2 days). Nothing sent.'); return { sent: 0, stop: 'done' }; }
  if (!code || code.toUpperCase() !== expected) {
    log('The batch code does not match the batch the admin panel shows now (the list may have changed). Open the admin panel again and use the code shown there. Nothing sent.');
    return { sent: 0, stop: 'code' };
  }
  // Mail that came back since the admin looked: marked, and left out of this batch (never added to it).
  await sync();
  const gone = new Set(un.filter((u) => u.bounced).map((u) => u.email));
  const send = batch.filter((r) => !gone.has(r.email));
  if (send.length < batch.length) log(`Left out of this batch because their mail came back: ${batch.length - send.length}.`);

  let sent = 0, skipped = 0, conn = null;
  try {
    conn = await smtp({ user, pass, fromName: 'Iron Log' });
    for (const r of send.slice(0, BATCH)) {
      if (!validAddress(r.email)) { skipped++; continue; }
      // Gmail may hang up during the pause between emails: connect again, nothing else changes.
      if (conn.alive === false) conn = await smtp({ user, pass, fromName: 'Iron Log' });
      await conn.send(r.email, FOLLOWUP.subject, FOLLOWUP.body, FOLLOWUP.html, mailExtras(user));
      sent++;
      // Mark right away so a second run can never email the same person again.
      await call(`users/${ids.get(r.email)}`, { method: 'PUT', body: JSON.stringify({ app_metadata: { followup_sent_at: new Date().toISOString() } }) });
      if (sent < send.length) await sleep(gapMs);
    }
  } catch (e) {
    log(`Stopped after ${sent} sent: ${String(e.message || e).slice(0, 160)}`);
    if (conn) await conn.close();
    return { sent, skipped, stop: 'error' };
  }
  await conn.close();
  log(`Done: ${sent} sent${skipped ? `, ${skipped} skipped (address not valid)` : ''}. Left after this batch: ${a.mailable - a.mailed - sent - skipped}.`);
  await sleep(afterWaitMs);
  await sync();
  return { sent, skipped, stop: null };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).slice(0, 160)); process.exitCode = 1; });
}
