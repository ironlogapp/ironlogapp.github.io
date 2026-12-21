// Read-only: who the app's Gmail sent to, as numbers only (addresses are never printed).
import tls from 'node:tls';
import crypto from 'node:crypto';
import { readBounce } from './bounces.mjs';
const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD || '';
const sock = tls.connect({ host: 'imap.gmail.com', port: 993, servername: 'imap.gmail.com' });
sock.setEncoding('latin1');
let buf = '', n = 0, waiting = null;
const check = () => { if (!waiting) return; const m = buf.match(new RegExp(`(^|\\r\\n)${waiting.tag} (OK|NO|BAD)[^\\r\\n]*\\r\\n`)); if (m) { const all = buf.slice(0, m.index + m[0].length); buf = buf.slice(all.length); const w = waiting; waiting = null; w({ ok: m[2] === 'OK', all }); } };
sock.on('data', (d) => { buf += d; check(); });
await new Promise((r) => { const t = setInterval(() => { if (/^\* OK/.test(buf)) { clearInterval(t); buf = buf.slice(buf.indexOf('\r\n') + 2); r(); } }, 20); });
const cmd = (line) => new Promise((r) => { const tag = 'a' + (++n); waiting = Object.assign(r, { tag }); sock.write(`${tag} ${line}\r\n`); check(); });
const q = (s) => '"' + String(s).replace(/["\\]/g, '') + '"';
await cmd(`LOGIN ${q(user)} ${q(pass)}`);
const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const d0 = new Date(Date.now() - 5 * 86400e3); const since = `${d0.getUTCDate()}-${M[d0.getUTCMonth()]}-${d0.getUTCFullYear()}`;
const h = (a) => crypto.createHash('sha256').update(String(a).toLowerCase().trim()).digest('hex').slice(0, 16);
const decode = (s) => s.replace(/=\?UTF-8\?([BQ])\?([^?]*)\?=/gi, (_, e, t) => e.toUpperCase() === 'B' ? Buffer.from(t, 'base64').toString('utf8') : Buffer.from(t.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16))), 'latin1').toString('utf8'));
async function uids(box, extra = '') { await cmd(`EXAMINE ${q(box)}`); const s = await cmd(`UID SEARCH SINCE ${since}${extra}`); return ((s.all.match(/^\* SEARCH([^\r\n]*)/m) || [])[1] || '').trim().split(/\s+/).filter(Boolean); }
const sent = [];
const su = await uids('[Gmail]/Sent Mail');
for (let i = 0; i < su.length; i += 100) {
  const r = await cmd(`UID FETCH ${su.slice(i, i + 100).join(',')} (INTERNALDATE BODY.PEEK[HEADER.FIELDS (TO SUBJECT)])`);
  for (const part of r.all.split(/\r\n(?=\* \d+ FETCH)/)) {
    const dt = (part.match(/INTERNALDATE "([^"]+)"/) || [])[1]; if (!dt) continue;
    const to = ((part.match(/^To:[^\r\n]*?([A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+)/im) || [])[1] || '').toLowerCase();
    const subj = decode((part.match(/^Subject: ?([^\r\n]*(?:\r\n[ \t][^\r\n]*)*)/im) || [])[1] || '').replace(/\r\n[ \t]/g, '');
    sent.push({ at: Date.parse(dt.replace(/^(\d+)-(\w+)-(\d+) /, '$2 $1 $3 ')), to: h(to), self: to === user, subj });
  }
}
// Subjects as templates (any count under 5 shows as "other")
const bySubj = new Map(); for (const s of sent) bySubj.set(s.subj, (bySubj.get(s.subj) || 0) + 1);
const isCode = (s) => !/Iron Log بيطمن|فاضلك خطوة|sending check|أوائل/.test(s.subj) && !s.self;
console.log('== Subjects (5+):'); for (const [k, v] of [...bySubj].sort((a, b) => b[1] - a[1])) if (v >= 5) console.log(v, '|', k.slice(0, 80));
console.log('self/test to app inbox:', sent.filter((s) => s.self).length);
const codes = sent.filter(isCode).sort((a, b) => a.at - b.at);
// bounced addresses
const bu = await uids('INBOX', ' OR FROM "mailer-daemon" FROM "postmaster"'); const bounced = new Set();
for (let i = 0; i < bu.length; i += 25) { const r = await cmd(`UID FETCH ${bu.slice(i, i + 25).join(',')} (BODY.PEEK[HEADER] BODY.PEEK[TEXT]<0.30000>)`); for (const part of r.all.split(/\r\n(?=\* \d+ FETCH)/)) for (const b of readBounce(part)) bounced.add(h(b.email)); }
const days = [...new Set(codes.map((c) => new Date(c.at).toISOString().slice(0, 10)))].sort();
console.log('\n== Code emails per UTC day: emails / different addresses / emails to addresses that bounced / batch+other');
for (const d of days) {
  const dc = codes.filter((c) => new Date(c.at).toISOString().startsWith(d));
  const other = sent.filter((s) => !isCode(s) && new Date(s.at).toISOString().startsWith(d)).length;
  console.log(d, dc.length, '/', new Set(dc.map((c) => c.to)).size, '/', dc.filter((c) => bounced.has(c.to)).length, '/', other);
}
const per = new Map(); for (const c of codes) { if (!per.has(c.to)) per.set(c.to, []); per.get(c.to).push(c.at); }
const dist = { 1: 0, 2: 0, 3: 0, '4-5': 0, '6-10': 0, '11+': 0 }; let emailsFromRepeaters = 0;
for (const t of per.values()) { const k = t.length; dist[k === 1 ? 1 : k === 2 ? 2 : k === 3 ? 3 : k <= 5 ? '4-5' : k <= 10 ? '6-10' : '11+']++; if (k > 1) emailsFromRepeaters += k - 1; }
console.log('\n== Codes per address over 5 days:', JSON.stringify(dist), '| addresses:', per.size, '| total codes:', codes.length, '| extra codes beyond the first per address:', emailsFromRepeaters);
const top = [...per.values()].map((t) => t.length).sort((a, b) => b - a).slice(0, 10); console.log('top 10 addresses got:', top.join(','));
const gaps = { '<2m': 0, '2-10m': 0, '10-60m': 0, '1-24h': 0, '>24h': 0 };
for (const t of per.values()) for (let i = 1; i < t.length; i++) { const g = (t[i] - t[i - 1]) / 60e3; gaps[g < 2 ? '<2m' : g < 10 ? '2-10m' : g < 60 ? '10-60m' : g < 1440 ? '1-24h' : '>24h']++; }
console.log('time since the same address\'s previous code:', JSON.stringify(gaps));
const multiDay = [...per.values()].filter((t) => new Set(t.map((x) => new Date(x).toISOString().slice(0, 10))).size > 1).length;
console.log('addresses that got codes on 2+ different days:', multiDay);
console.log('bounced addresses:', bounced.size, '| code emails to them:', codes.filter((c) => bounced.has(c.to)).length);
await cmd('LOGOUT'); sock.end();
