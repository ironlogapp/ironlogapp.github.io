// Iron Log — finds emails that came back (bounces) in the app's own Gmail inbox, so nobody has to
// check by hand. Reads only messages from the mail system (mailer-daemon / postmaster) of the last
// 30 days, over IMAP with the same App Password, and never changes or deletes anything in the inbox.
// Returns [{ email, reason: 'full' | 'not_found' | 'other' }]. Prints nothing (public log).
import tls from 'node:tls';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const imapDate = (d) => `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
const ADDR = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

// What one bounce says: who it was for and why. Exported for tests.
export function readBounce(raw) {
  const text = String(raw || '');
  const out = new Map();
  const add = (a) => { const m = String(a || '').match(ADDR); if (m) out.set(m[0].toLowerCase(), true); };
  for (const m of text.matchAll(/^X-Failed-Recipients:\s*([^\r\n]+)/gim)) m[1].split(',').forEach(add);
  for (const m of text.matchAll(/^Final-Recipient:\s*rfc822;\s*([^\r\n]+)/gim)) add(m[1]);
  for (const m of text.matchAll(/^Original-Recipient:\s*rfc822;\s*([^\r\n]+)/gim)) add(m[1]);
  const status = (text.match(/^Status:\s*([245]\.\d+\.\d+)/im) || [])[1] || '';
  const low = text.toLowerCase();
  let reason = 'other';
  if (/^[45]\.2\.2$/.test(status) || /over ?quota|quota exceeded|mailbox (is )?full|storage|out of storage|insufficient/.test(low)) reason = 'full';
  else if (/^5\.1\.[0-3]$/.test(status) || /does not exist|address not found|no such user|user unknown|unknown user|couldn't be found|nosuchuser|domain not found|unrouteable/.test(low)) reason = 'not_found';
  return [...out.keys()].map((email) => ({ email, reason }));
}

export async function findBounces({ user, pass, days = 30, now = new Date(), connect = null, host = 'imap.gmail.com', port = 993, timeoutMs = 60000 }) {
  const sock = connect ? connect() : tls.connect({ host, port, servername: host });
  sock.setEncoding('latin1');   // bytes as-is; literal sizes are in bytes
  let buf = '', n = 0, waiting = null, failed = null;
  const check = () => {
    if (!waiting) return;
    const m = buf.match(new RegExp(`(^|\\r\\n)${waiting.tag} (OK|NO|BAD)[^\\r\\n]*\\r\\n`));
    if (m) { const all = buf.slice(0, m.index + m[0].length); buf = buf.slice(all.length); const w = waiting; waiting = null; w.resolve({ ok: m[2] === 'OK', all }); }
  };
  sock.on('data', (d) => { buf += d; check(); });
  const fail = (e) => { failed = e; if (waiting) { const w = waiting; waiting = null; w.reject(e); } };
  sock.on('error', fail);
  sock.on('close', () => fail(new Error('connection closed')));
  sock.setTimeout(timeoutMs, () => { fail(new Error('timeout')); sock.destroy(); });
  // The server's hello comes first.
  await new Promise((resolve, reject) => {
    const t = setInterval(() => { if (failed) { clearInterval(t); reject(failed); } else if (/^\* OK/.test(buf)) { clearInterval(t); buf = buf.slice(buf.indexOf('\r\n') + 2); resolve(); } }, 20);
  });
  const cmd = (line) => new Promise((resolve, reject) => {
    if (failed) return reject(failed);
    const tag = 'a' + (++n);
    waiting = { tag, resolve, reject };
    sock.write(`${tag} ${line}\r\n`);
    check();
  });
  const q = (s) => '"' + String(s).replace(/["\\]/g, '') + '"';
  try {
    const login = await cmd(`LOGIN ${q(user)} ${q(pass)}`);
    if (!login.ok) throw new Error('IMAP sign-in refused');
    if (!(await cmd('EXAMINE INBOX')).ok) throw new Error('IMAP inbox not available');   // read-only
    const since = imapDate(new Date(now.getTime() - days * 86400e3));
    const s = await cmd(`UID SEARCH SINCE ${since} OR FROM "mailer-daemon" FROM "postmaster"`);
    const uids = ((s.all.match(/^\* SEARCH([^\r\n]*)/m) || [])[1] || '').trim().split(/\s+/).filter(Boolean).slice(-500);
    const found = new Map();
    for (let i = 0; i < uids.length; i += 25) {
      const r = await cmd(`UID FETCH ${uids.slice(i, i + 25).join(',')} (BODY.PEEK[HEADER] BODY.PEEK[TEXT]<0.30000>)`);
      // Split per message on the "* n FETCH" lines and read each one.
      for (const part of r.all.split(/\r\n(?=\* \d+ FETCH)/)) {
        for (const b of readBounce(part)) if (!found.has(b.email) || found.get(b.email) === 'other') found.set(b.email, b.reason);
      }
    }
    await cmd('LOGOUT').catch(() => {});
    return [...found].map(([email, reason]) => ({ email, reason }));
  } finally { sock.end(); }
}

// Marks newly found bounces on the accounts (Supabase), skipping the app's own address and any
// account already marked. users: [{ id, email, bounced }]. Returns how many were marked.
export async function markBounces({ bounces, users, self, base, headers, fetchFn }) {
  const byEmail = new Map(users.map((u) => [u.email, u]));
  const selves = [].concat(self || []).map((a) => String(a).toLowerCase());   // the app's own inboxes
  let marked = 0;
  for (const b of bounces) {
    const u = byEmail.get(b.email);
    if (!u || u.bounced || selves.includes(b.email)) continue;
    const res = await fetchFn(`${base}/auth/v1/admin/users/${u.id}`, { method: 'PUT', headers, body: JSON.stringify({ app_metadata: { followup_bounced: new Date().toISOString(), bounce_reason: b.reason } }) });
    if (res.ok) { u.bounced = new Date().toISOString(); u.bounce_reason = b.reason; marked++; }
  }
  return marked;
}

// The inbox that sends the sign-in codes (Supabase), when it isn't ironlog21: GitHub Variable
// CODES_GMAIL_USER + Secret CODES_GMAIL_APP_PASSWORD. Codes to mistyped emails come back there.
export const codesAccount = (e = process.env) => {
  const user = String(e.CODES_GMAIL_USER || '').trim().toLowerCase();
  const pass = String(e.CODES_GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  return user && pass ? [{ user, pass }] : [];
};

// Bounces from the app's inbox and from the codes inbox, as one list. The codes inbox is a bonus:
// if it can't be read, the batch still goes on with what the main inbox showed.
export async function findBouncesBoth({ user, pass, extra = codesAccount(), fn = findBounces, log = () => {} }) {
  const out = new Map();
  const add = (list) => { for (const b of list) if (!out.has(b.email) || out.get(b.email) === 'other') out.set(b.email, b.reason); };
  add(await fn({ user, pass }));
  for (const a of extra) {
    if (a.user === String(user).toLowerCase()) continue;
    try { add(await fn(a)); } catch (e) { log(`Could not read the codes inbox: ${String(e.message || e).slice(0, 80)}`); }
  }
  return [...out].map(([email, reason]) => ({ email, reason }));
}
