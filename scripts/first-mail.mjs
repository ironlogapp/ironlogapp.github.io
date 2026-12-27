// Iron Log — the one-time «محتاج مساعدة في أول تمرينة؟» email to people with no workout on their account
// (runs on GitHub Actions, see .github/workflows/first-mail.yml, and ONLY when the admin presses Run
// workflow). It sends one batch of 50 at most: the exact batch the admin panel shows, and only if the admin
// typed that batch's code. Each person once, never to anyone who replied «إلغاء» or whose mail came back.
// The admin gets the same email too: alone with code TEST, and one extra copy with each batch (not counted,
// not marked). Who has no workout comes from the database as a list of ids: no workout is ever read here.
// The log of a public repo is public, so counts only.
import { firstMail, firstBatch, firstStats } from '../js/firstmail.js';
import { awayCutoff } from '../js/awaymail.js';
import { sendBatch } from './batch-mail.mjs';

export const FIRST_CFG = {
  field: 'first_mailed', key: 'first_mail_sent_at', batch: (users, size, now) => firstBatch(users, size, now), stats: firstStats,
  activeSince: awayCutoff, neverLogged: true,
  doneText: 'Nobody new to send this to right now. Nothing sent.',
  mail: firstMail, adminCopy: true
};
export const run = (opts) => sendBatch(FIRST_CFG, opts);

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).replace(/\S+@\S+/g, '***').slice(0, 160)); process.exitCode = 1; });
}
