// Read-only numbers from the app's Gmail (no addresses, no message text printed):
// how many emails went out per hour (Sent Mail), how many came back, and any notice from Google.
import tls from 'node:tls';
const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD || '';
const sock = tls.connect({ host: 'imap.gmail.com', port: 993, servername: 'imap.gmail.com' });
sock.setEncoding('latin1');
let buf = '', n = 0, waiting = null;
const check = () => { if (!waiting) return; const m = buf.match(new RegExp(`(^|\\r\\n)${waiting.tag} (OK|NO|BAD)[^\\r\\n]*\\r\\n`)); if (m) { const all = buf.slice(0, m.index + m[0].length); buf = buf.slice(all.length); const w = waiting; waiting = null; w({ ok: m[2] === 'OK', all }); } };
sock.on('data', (d) => { buf += d; check(); });
sock.on('error', (e) => { console.log('error', e.message); process.exit(1); });
await new Promise((r) => { const t = setInterval(() => { if (/^\* OK/.test(buf)) { clearInterval(t); buf = buf.slice(buf.indexOf('\r\n') + 2); r(); } }, 20); });
const cmd = (line) => new Promise((r) => { const tag = 'a' + (++n); waiting = Object.assign(r, { tag }); sock.write(`${tag} ${line}\r\n`); check(); });
const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const since = (d) => `${d.getUTCDate()}-${M[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
const q = (s) => '"' + String(s).replace(/["\\]/g, '') + '"';
const login = await cmd(`LOGIN ${q(user)} ${q(pass)}`);
console.log('IMAP login:', login.ok);
const from = since(new Date(Date.now() - 5 * 86400e3));
async function dates(box, search) {
  const ex = await cmd(`EXAMINE ${q(box)}`); if (!ex.ok) { console.log('no box', box); return []; }
  const s = await cmd(`UID SEARCH SINCE ${from}${search ? ' ' + search : ''}`);
  const uids = ((s.all.match(/^\* SEARCH([^\r\n]*)/m) || [])[1] || '').trim().split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < uids.length; i += 200) {
    const r = await cmd(`UID FETCH ${uids.slice(i, i + 200).join(',')} (INTERNALDATE)`);
    for (const m of r.all.matchAll(/INTERNALDATE "([^"]+)"/g)) out.push(new Date(m[1].replace(/^(\d+)-(\w+)-(\d+) /, '$2 $1 $3 ')));
  }
  return out;
}
function report(label, ds) {
  const byH = new Map();
  for (const d of ds) { const k = d.toISOString().slice(0, 13); byH.set(k, (byH.get(k) || 0) + 1); }
  console.log(`\n== ${label}: ${ds.length} since ${from}`);
  const byDay = new Map(); for (const d of ds) { const k = d.toISOString().slice(0, 10); byDay.set(k, (byDay.get(k) || 0) + 1); }
  console.log('per UTC day:', JSON.stringify(Object.fromEntries([...byDay].sort())));
  // the busiest 24 hours in a row
  const t = ds.map((d) => +d).sort((a, b) => a - b); let best = 0, at = null;
  for (let i = 0, j = 0; j < t.length; j++) { while (t[j] - t[i] > 86400e3) i++; if (j - i + 1 > best) { best = j - i + 1; at = new Date(t[j]).toISOString(); } }
  console.log('most in any 24 hours:', best, 'ending', at);
  const last48 = [...byH].filter(([k]) => Date.parse(k + ':00:00Z') > Date.now() - 48 * 3600e3).sort();
  console.log('per UTC hour, last 48h:', last48.map(([k, v]) => `${k.slice(5)}h=${v}`).join(' '));
}
report('Sent Mail', await dates('[Gmail]/Sent Mail'));
report('Bounces in Inbox', await dates('INBOX', 'OR FROM "mailer-daemon" FROM "postmaster"'));
// Notices from Google itself about the account or sending limits: subjects only.
await cmd('EXAMINE INBOX');
const g = await cmd(`UID SEARCH SINCE ${from} OR FROM "accounts.google.com" OR FROM "google.com" BODY "limit for sending"`);
const gu = ((g.all.match(/^\* SEARCH([^\r\n]*)/m) || [])[1] || '').trim().split(/\s+/).filter(Boolean).slice(-15);
console.log('\n== Notices from Google:', gu.length);
if (gu.length) {
  const r = await cmd(`UID FETCH ${gu.join(',')} (INTERNALDATE BODY.PEEK[HEADER.FIELDS (SUBJECT FROM)])`);
  for (const m of r.all.matchAll(/INTERNALDATE "([^"]+)"[\s\S]*?Subject: ([^\r\n]*)/g)) console.log(m[1], '|', m[2].slice(0, 120));
}
const lim = await cmd(`UID SEARCH SINCE ${from} OR BODY "sending limit" OR BODY "5.4.5" BODY "limit for sending mail"`);
console.log('Messages mentioning a sending limit:', ((lim.all.match(/^\* SEARCH([^\r\n]*)/m) || [])[1] || '').trim().split(/\s+/).filter(Boolean).length);
await cmd('LOGOUT'); sock.end();
