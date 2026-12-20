// Iron Log — sends the two batch emails (the unconfirmed check-in and «فاضلك خطوة»)
// to ONE address the admin gives, so they can see them in a real inbox. Nobody else gets anything,
// nothing is marked, and the address never goes in the public log.
import { ONBOARD_MAIL } from '../js/onboardmail.js';
import { FOLLOWUP } from '../js/unconfirmed.js';
import { open, validAddress, mailExtras } from './smtp.mjs';

const env = (k) => (process.env[k] || '').trim();
export async function run({ user = env('GMAIL_USER'), pass = env('GMAIL_APP_PASSWORD').replace(/\s+/g, ''), to = env('TEST_TO'), smtp = open, log = console.log } = {}) {
  if (!user || !pass) { log('GMAIL_APP_PASSWORD is not in GitHub Secrets yet. Nothing sent.'); return { sent: 0, stop: 'setup' }; }
  if (!validAddress(to)) { log('The test address is not a valid email. Nothing sent.'); return { sent: 0, stop: 'address' }; }
  const conn = await smtp({ user, pass, fromName: 'Iron Log' });
  let sent = 0;
  try {
    await conn.send(to, FOLLOWUP.subject, FOLLOWUP.body, FOLLOWUP.html, mailExtras(user)); sent++;
    await conn.send(to, ONBOARD_MAIL.subject, ONBOARD_MAIL.text, ONBOARD_MAIL.html, mailExtras(user)); sent++;
  } catch (e) { log(`Stopped after ${sent}: ${String(e.message || e).slice(0, 160)}`); await conn.close(); return { sent, stop: 'error' }; }
  await conn.close();
  log(`Test: ${sent} emails sent to the one address given. Nobody else got anything.`);
  return { sent, stop: null };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop) process.exitCode = 1; }).catch((e) => { console.log('Failed: ' + String(e.message || e).slice(0, 160)); process.exitCode = 1; });
}
