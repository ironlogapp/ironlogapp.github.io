// Checks whether Gmail will take an email from the app's account right now, WITHOUT sending one:
// log in, say who it's from and to (the account itself), then cancel before any message is sent.
import tls from 'node:tls';
const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD || '';
const sock = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
sock.setEncoding('utf8');
let buf = ''; const q = [];
sock.on('data', (d) => { buf += d; let m; while ((m = buf.match(/^((?:\d{3}-[^\r\n]*\r?\n)*)(\d{3}) [^\r\n]*\r?\n/))) { buf = buf.slice(m[0].length); q.shift()?.(m[0].trim()); } });
sock.on('error', (e) => { console.log('Connection error:', e.message); process.exit(1); });
const say = (line, label) => new Promise((r) => { q.push((t) => { console.log(`${label}: ${t.replace(/[\w.+-]+@[\w.-]+/g, '<address>')}`); r(t); }); if (line) sock.write(line + '\r\n'); });
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
console.log('App password present:', pass.length > 0, 'length', pass.replace(/\s/g, '').length);
await say(null, 'Hello');
await say('EHLO ironlogapp.github.io', 'EHLO');
const a = await say('AUTH PLAIN ' + b64(`\0${user}\0${pass}`), 'Login');
if (a.startsWith('235')) {
  await say(`MAIL FROM:<${user}>`, 'From');
  await say(`RCPT TO:<${user}>`, 'To');
  if (process.env.SELF_SEND === '1') {
    // One short note to the app's OWN inbox, to see whether Gmail takes a full email right now.
    await say('DATA', 'Data');
    await say(`From: <${user}>\r\nTo: <${user}>\r\nSubject: Iron Log sending check\r\n\r\nSending check from the app, safe to delete.\r\n.`, 'Sent?');
  } else await say('RSET', 'Cancel (nothing sent)');
}
await say('QUIT', 'Bye');
sock.destroy();
