// Iron Log — the one-time «فاضلك خطوة وخطتك تبقى جاهزة 💪» email to people who confirmed their email
// but never finished their details (runs on GitHub Actions, see .github/workflows/onboard-mail.yml, and
// ONLY when the admin presses Run workflow). It sends one batch of 20 at most: the exact batch the admin
// panel shows, and only if the admin typed that batch's code. Code TEST sends it to the app's own mailbox
// and nobody else. Each person once, one batch a day, never to anyone who replied «إلغاء» or whose mail
// came back. The Actions log of a public repo is public: counts only, never emails.
import { ONBOARD_MAIL, onboardBatch, onboardStats } from '../js/onboardmail.js';
import { sendBatch } from './batch-mail.mjs';

export const ONBOARD_CFG = {
  field: 'onboard_mailed', key: 'onboard_mail_sent_at', batch: onboardBatch, stats: onboardStats,
  mail: () => ONBOARD_MAIL, tests: [{}]
};
export const run = (opts) => sendBatch(ONBOARD_CFG, opts);

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).slice(0, 160)); process.exitCode = 1; });
}
