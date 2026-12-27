// Iron Log — the one-time «بنطمن عليك 🤍» email to people who haven't opened the app for more than a week
// (runs on GitHub Actions, see .github/workflows/away-mail.yml, and ONLY when the admin presses Run
// workflow). It sends one batch of 50 at most: the exact batch the admin panel shows, and only if the admin
// typed that batch's code. Each person once, never to anyone who replied «إلغاء» or whose mail came back.
// The admin gets the same email too, to see whether it lands in the inbox or in Spam: alone with code TEST,
// and one extra copy with each batch (not counted, not marked). His address is looked up in Supabase when it
// runs, and is never written here or in the log: the log of a public repo is public, so counts only.
import { awayMail, awayBatch, awayStats, awayCutoff } from '../js/awaymail.js';
import { sendBatch } from './batch-mail.mjs';

export const AWAY_CFG = {
  field: 'away_mailed', key: 'away_mail_sent_at', batch: awayBatch, stats: awayStats, activeSince: awayCutoff,
  doneText: 'Nobody new has been away for a week. Nothing sent.',
  mail: awayMail, adminCopy: true
};
export const run = (opts) => sendBatch(AWAY_CFG, opts);

if (import.meta.url === `file://${process.argv[1]}`) {
  run().then((r) => { if (r.stop === 'error' || r.stop === 'code' || r.stop === 'setup') process.exitCode = 1; })
    .catch((e) => { console.log('Failed: ' + String(e.message || e).replace(/\S+@\S+/g, '***').slice(0, 160)); process.exitCode = 1; });
}
