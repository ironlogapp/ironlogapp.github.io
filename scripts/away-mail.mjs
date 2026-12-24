// Iron Log — the one-time «بنطمن عليك 🤍» email to people who haven't opened the app for more than a week
// (runs on GitHub Actions, see .github/workflows/away-mail.yml, and ONLY when the admin presses Run
// workflow). It sends one batch of 25 at most: the exact batch the admin panel shows, and only if the admin
// typed that batch's code. Code TEST sends the men's and the women's version to the app's own mailbox and
// nobody else. Each person once, never to anyone who replied «إلغاء» or whose mail came back.
// The Actions log of a public repo is public: counts only, never emails or names.
import { awayMail, awayBatch, awayStats, awayCutoff } from '../js/awaymail.js';
import { sendBatch } from './batch-mail.mjs';

export const AWAY_CFG = {
  field: 'away_mailed', key: 'away_mail_sent_at', batch: awayBatch, stats: awayStats, activeSince: awayCutoff,
  doneText: 'Nobody new has been away for a week. Nothing sent.',
  mail: awayMail, tests: [{ name: 'أحمد', gender: 'male' }, { name: 'سارة', gender: 'female' }]
};
export const run = (opts) => sendBatch(AWAY_CFG, opts);

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).slice(0, 160)); process.exitCode = 1; });
}
