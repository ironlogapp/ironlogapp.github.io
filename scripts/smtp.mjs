// A tiny SMTP client for one job: plain-text emails through Gmail (smtp.gmail.com:465, TLS)
// with an App Password. No extra packages.
import tls from 'node:tls';
import { readFileSync } from 'node:fs';

// What every Iron Log email carries: the logo inside the email, and an unsubscribe header to the app's address.
let logo = null;
export function mailExtras(user) {
  if (!logo) { try { logo = readFileSync(new URL('../icons/icon-192.png', import.meta.url)); } catch { logo = Buffer.alloc(0); } }
  return { inline: logo.length ? [{ cid: 'ironlog-logo', type: 'image/png', data: logo }] : [], unsubscribe: user };
}

const ADDR = /^[^\s<>@,;:"()[\]\\]+@[^\s<>@,;:"()[\]\\]+\.[^\s<>@,;:"()[\]\\]+$/;
export const validAddress = (a) => ADDR.test(String(a || '')) && String(a).length <= 254;

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const word = (s) => `=?UTF-8?B?${b64(s)}?=`;

const part = (s) => b64(String(s).replace(/\r?\n/g, '\r\n')).replace(/.{1,76}/g, '$&\r\n');
// inline: [{ cid, type, data: Buffer }] pictures the HTML shows as cid:… (the logo).
// unsubscribe: a mailto address for the List-Unsubscribe header (mail apps show an unsubscribe link).
export function buildMessage({ from, fromName, to, subject, text, html = null, inline = [], unsubscribe = null, date = new Date(), id = `${Date.now()}.${Math.random().toString(36).slice(2)}` }) {
  if (!validAddress(from) || !validAddress(to)) throw new Error('bad address');
  const head = [
    `From: ${fromName ? word(fromName) + ' ' : ''}<${from}>`,
    `To: <${to}>`,
    `Reply-To: <${from}>`,
    `Subject: ${word(subject)}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${id}@${from.split('@')[1]}>`,
    ...(unsubscribe && validAddress(unsubscribe) ? [`List-Unsubscribe: <mailto:${unsubscribe}?subject=unsubscribe>`] : []),
    'MIME-Version: 1.0'
  ];
  if (!html) return [...head, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', part(text)].join('\r\n');
  // Plain text first (for mail apps that don't show HTML), then the HTML version.
  const b = 'il-' + id.replace(/[^A-Za-z0-9]/g, '');
  const htmlPart = ['Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', part(html)];
  const pics = (inline || []).filter((x) => x && /^[a-z0-9-]{1,40}$/.test(x.cid) && /^image\/(png|jpeg)$/.test(x.type) && x.data);
  const rel = pics.length ? [`Content-Type: multipart/related; boundary="${b}r"`, '', `--${b}r`, ...htmlPart,
    ...pics.flatMap((x) => [`--${b}r`, `Content-Type: ${x.type}; name="${x.cid}.${x.type.split('/')[1]}"`, 'Content-Transfer-Encoding: base64',
      `Content-ID: <${x.cid}>`, `Content-Disposition: inline; filename="${x.cid}.${x.type.split('/')[1]}"`, '', Buffer.from(x.data).toString('base64').replace(/.{1,76}/g, '$&\r\n')]),
    `--${b}r--`, ''] : htmlPart;
  return [...head, `Content-Type: multipart/alternative; boundary="${b}"`, '',
    `--${b}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', part(text),
    `--${b}`, ...rel,
    `--${b}--`, ''].join('\r\n');
}

// open({ user, pass }) → { send(to, subject, text), close() }
export async function open({ user, pass, fromName = '', host = 'smtp.gmail.com', port = 465, connect = null, timeoutMs = 30000 }) {
  const sock = connect ? connect() : tls.connect({ host, port, servername: host });
  sock.setEncoding('utf8');
  let buf = '';
  const waiting = [];
  let failed = null;
  sock.on('data', (d) => {
    buf += d;
    let m;
    // A full reply ends with a line "NNN text" (a space after the code, not a dash).
    while ((m = buf.match(/^((?:\d{3}-[^\r\n]*\r?\n)*)(\d{3}) [^\r\n]*\r?\n/))) {
      const all = m[0]; buf = buf.slice(all.length);
      const w = waiting.shift();
      if (w) w.resolve({ code: +m[2], text: all.trim() });
    }
  });
  const fail = (e) => { failed = e; while (waiting.length) waiting.shift().reject(e); };
  sock.on('error', fail);
  sock.on('close', () => fail(new Error('connection closed')));
  // The timer only runs while we wait for the server, never during the pause between two emails.
  sock.on('timeout', () => { fail(new Error('timeout')); sock.destroy(); });

  const reply = () => new Promise((resolve, reject) => { if (failed) reject(failed); else waiting.push({ resolve, reject }); });
  const cmd = async (line, ok) => {
    const p = reply();
    sock.setTimeout(timeoutMs);
    if (line != null) sock.write(line + '\r\n');
    let r;
    try { r = await p; } finally { sock.setTimeout(0); }
    if (!ok.includes(r.code)) throw new Error(`SMTP ${r.code}${line && line.startsWith('AUTH') ? '' : ': ' + r.text.replace(/[^\s<>]+@[^\s<>]+/g, '***').slice(0, 120)}`);
    return r;
  };

  try {
    await cmd(null, [220]);
    await cmd('EHLO ironlogapp.github.io', [250]);
    await cmd('AUTH PLAIN ' + b64(`\0${user}\0${pass}`), [235]);
  } catch (e) { sock.destroy(); throw e; }

  return {
    get alive() { return !failed; },
    async send(to, subject, text, html = null, extra = {}) {
      const msg = buildMessage({ from: user, fromName, to, subject, text, html, ...extra });
      await cmd(`MAIL FROM:<${user}>`, [250]);
      await cmd(`RCPT TO:<${to}>`, [250, 251]);
      await cmd('DATA', [354]);
      await cmd(msg.split('\r\n').map((l) => (l.startsWith('.') ? '.' + l : l)).join('\r\n') + '\r\n.', [250]);
    },
    async close() { try { await cmd('QUIT', [221]); } catch { /* already gone */ } sock.destroy(); }
  };
}
