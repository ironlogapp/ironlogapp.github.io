// Iron Log — app shell: routes, guard, login/logout, boot.
import * as db from './db.js';
import * as api from './api.js';
import * as sync from './sync.js';
import * as M from './model.js';
import * as push from './push.js';
import * as update from './update.js';
import { openLateGuide } from './push-guide.js';
import { route, setGuard, resolve, render, startEvents, go, confirm, closeAll, globalAction, rerenderOverlays, setTapHook } from './kit.js';
import { sfx, haptic } from './fx.js';
import * as intro from './intro.js';
import { setLang, L } from './i18n.js';
import { toast, n } from './ui.js';
import { freshPendingCode } from './core.js';
import { login, code, blocked, setPassword } from './screens/auth.js';
import './password.js';
import { welcome } from './screens/welcome.js';
import { onboard } from './screens/onboard.js';
import { home } from './screens/home.js';
import { workoutScreen, editWorkout } from './screens/workout.js';
import { summary } from './screens/summary.js';
import { history } from './screens/history.js';
import { progress } from './screens/progress.js';
import { settings } from './screens/settings.js';
import { programs, programDetail, programEdit, planReceive, importPending } from './screens/programs.js';
import { admin } from './screens/admin.js';
import { help } from './screens/help.js';
import { exercise } from './screens/exercise.js';
import { leaderboard } from './screens/leaderboard.js';

route('/login', login);
route('/code', code);
route('/blocked', blocked);
route('/set-password', setPassword);
route('/welcome', welcome);
route('/onboard', onboard);
route('/home', home);
route('/workout', workoutScreen);
route('/edit/:id', editWorkout);
route('/summary/:id', summary);
route('/history', history);
route('/progress', progress);
route('/settings', settings);
route('/settings/:sec', settings);
route('/programs', programs);
route('/program/:id', programDetail);
route('/program-edit/:id', programEdit);
route('/p/:code', planReceive);
route('/admin', admin);
route('/help', help);
route('/help/:id', help);
route('/exercise/:id', exercise);
route('/leaderboard', leaderboard);

// Language switch: any screen can show it (ui.langSwitch).
globalAction('setLang', (el) => { setLang(el.dataset.l); render(); rerenderOverlays(); });

const PROGRAM_PAGES = /^\/(programs|program\/|program-edit\/|p\/)/;
setGuard((p) => {
  const base = p.split('?')[0];
  if (base.startsWith('/p/')) return null;                       // a shared plan is public
  const s = api.session();
  if (!s) {
    if (base === '/code') return null;
    if (base === '/set-password') return '/login';
    // Asked for a code less than an hour ago: always the code screen, also when the page reopens on
    // "#/login" (Safari can bring the old address back). "Change email" clears this, so it still works.
    if (freshPendingCode(db.getMeta('pendingEmail'), db.getMeta('pendingAt'))) return '/code';
    return base === '/login' ? null : '/login';
  }
  if (base === '/login' || base === '/code') return '/home';
  const prof = db.getMeta('profile');
  if (prof && prof.status === 'blocked') return base === '/blocked' ? null : '/blocked';
  if (base === '/blocked') return '/home';
  if (base === '/set-password') return null;   // right after a code: make a password, then on to home or welcome
  if (base === '/admin' && !(prof?.is_admin || api.DEMO || s.demo)) return '/settings';
  if (!M.settings().programChosen && base !== '/welcome' && base !== '/onboard' && !PROGRAM_PAGES.test(base)) return '/welcome';
  if (base === '/' || base === '') return '/home';
  return null;
});

// Called by the Code screen once the code is accepted.
export async function afterLogin(opts = {}) {
  const s = api.session();
  const pending = db.getMeta('pendingPlan');
  const prevUser = db.getMeta('userId');
  if (prevUser && prevUser !== s.user.id) {
    // another account was used on this phone: its local copy goes, the new one syncs down
    const keep = db.getMeta('session'), keepPw = db.getMeta('hasPw');
    await db.wipe();
    db.setMeta('session', keep);
    db.setMeta('hasPw', keepPw);
  }
  db.setMeta('userId', s.user.id);
  if (!db.getMeta('createdAt')) db.setMeta('createdAt', new Date().toISOString());
  if (pending) db.setMeta('pendingPlan', pending);
  await sync.refreshProfile();
  sync.refreshVideos();
  if (db.getMeta('profile')?.status === 'blocked') { go('/blocked', true); return; }
  if (!api.DEMO && !s.demo) {
    toast(L('بنجيب بياناتك…', 'Getting your data…'));
    await sync.syncNow();
    M.recomputePRs();
  }
  // Notifications were on for this phone before: link it to this account too, without asking again.
  push.refresh(M.settings().profile?.gender === 'female', M.activeProgram()?.days.length || 3).then(() => render());   // on, or the turn-on card can show now
  if (await importPending()) return;
  if (opts.next) { go(opts.next, true); return; }
  go(M.settings().programChosen ? '/home' : '/welcome', true);
}

// force: skip the unsynced-data warning (the user already confirmed elsewhere)
export async function logout(force = false) {
  if (!force) {
    const pending = db.dirtyCount();
    const demo = api.DEMO || api.session()?.demo;
    let body = db.getMeta('hasPw') === true
      ? L('هتدخل تاني بإيميلك والباسورد.', 'You\'ll sign back in with your email and password.')
      : L('هتحتاج إيميلك وكود جديد عشان تدخل تاني.', 'You\'ll need your email and a new code to sign back in.');
    if (demo) body = L('دي نسخة تجربة، وكل تمارينك اللي على الموبايل ده هتتمسح.', 'This is a demo, and all your workouts on this phone will be deleted.');
    else if (pending) body = L(`فيه ${pending} تغيير لسه متبعتش لحسابك (مفيش نت). لو خرجت دلوقتي هيضيعوا.`, `${pending} changes haven't reached your account yet (no internet). If you sign out now they'll be lost.`);
    const ok = await confirm({ title: L('تخرج من حسابك؟', 'Sign out?'), body, ok: L('اخرج', 'Sign out'), danger: !!(pending || demo) });
    if (!ok) return;
  }
  const pushWasOn = push.isOn();
  await push.disable();          // this phone stops getting this account's notifications
  try { await api.signOut(); } catch { /* ignore */ }
  closeAll(false);
  await db.wipe();
  if (!pushWasOn) push.keepOff(); // off stays off; on comes back by itself at the next sign-in
  go('/login', true);
}

// ---------- boot ----------
// The phone's own storage (IndexedDB) answers in a moment, but sometimes not at all: seen on Android when the
// app came back from the background and the page had to start again (Dec 22). Waiting forever left the app
// on the logo. After STORAGE_WAIT boot-guard.js starts the app over once (that gets an answer), and shows a
// button if it's still stuck. The wait goes on underneath, so a late answer still opens the app normally.
export const STORAGE_WAIT = 5000;
async function storageReady() {
  const late = setTimeout(() => { if (window.IronLogBoot) window.IronLogBoot.stuck('storage'); }, STORAGE_WAIT);
  try { await db.init(); } finally { clearTimeout(late); }
}

async function boot() {
  // The opening intro plays over the app while it loads underneath (fresh opens only, see intro.js).
  const nav0 = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  let loaded = false;
  intro.play({ navType: nav0 && nav0.type, sound: (k) => { if (loaded && M.settings().uiSound !== false) sfx(k, { onlyNow: true }); } });
  await storageReady();
  loaded = true;
  // Tap sounds (Settings › Tap sounds): a soft tick on every button, its own sound on the big actions.
  setTapHook((kind) => { if (M.settings().uiSound === false) return; sfx(kind); haptic(kind === 'tap' || kind === 'toggle' ? 6 : 12); });
  startEvents();
  // A fresh open starts on the home screen (an open workout shows there to pick up again).
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  const start = update.launchPath(location.hash, db.getMeta('lastPath'), nav && nav.type);
  if (start) history.replaceState(null, '', '#' + start);
  const remember = () => db.setMeta('lastPath', location.hash);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') remember(); });
  window.addEventListener('pagehide', remember);
  db.onChange((src) => { if (src === 'remote') M.recomputePRs(); render(); });
  sync.onStatus(() => { if (location.hash.startsWith('#/settings')) render(); });
  resolve();
  if (window.IronLogBoot) window.IronLogBoot.up();   // the first screen is up: nothing left for boot-guard.js to watch
  sync.start();
  if (api.session() && !api.session().demo) {
    sync.refreshProfile().then(() => {
      const st = db.getMeta('profile')?.status;
      if (st === 'blocked' && !location.hash.startsWith('#/blocked')) go('/blocked', true);
      else if (st === 'active' && location.hash.startsWith('#/blocked')) go('/home', true);
    });
    sync.refreshVideos();
    sync.syncSoon(300);
    // People signed in before passwords existed: ask the account once, so the home card knows whether to show.
    api.checkHasPassword().then((has) => { if (has === false) render(); }).catch(() => {});
    push.refresh(M.settings().profile?.gender === 'female', M.activeProgram()?.days.length || 3).then(() => render());   // on, or the turn-on card can show now
    lateSoon();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lateSoon(); });
  }
  // Pull down to refresh: sync now and load the newest version if there is one.
  update.start({
    L, render, toast,
    sound: (k) => { if (M.settings().uiSound !== false) sfx(k); },
    isSafe: () => !db.isMemoryOnly(),
    refreshData: async () => {
      if (!api.session() || api.session().demo) return;
      await Promise.allSettled([sync.syncNow(), sync.refreshProfile(), sync.refreshVideos(),
        location.hash.startsWith('#/admin') ? admin.refresh() : null]);   // the admin's numbers too
      M.recomputePRs();
    }
  });
  if (db.isMemoryOnly()) toast(L('المتصفح ده مش بيحفظ البيانات (وضع خاص؟).. تمارينك هتضيع لما تقفله.', 'This browser doesn\'t save data (private mode?).. your workouts will be lost when you close it.'), 6000);
}
// Android held a notification back until the app was opened (sw.js counts these): show the steps that
// stop it, once a week at most. Waits a few seconds, because the held notifications arrive as the app opens,
// and never over a workout or another open sheet.
let lateTimer = null;
function lateSoon() {
  clearTimeout(lateTimer);
  lateTimer = setTimeout(async () => {
    if (document.querySelector('#overlay [data-ov]') || /^#\/workout/.test(location.hash)) return;
    const late = await push.lateCheck();
    if (late) openLateGuide(push.browser(), { fem: M.settings().profile?.gender === 'female', min: late.min });
  }, 6000);
}

// Anything that stops the app before its first screen is drawn: start over (once) instead of staying on the logo.
boot().catch((e) => {
  console.error('Iron Log could not start', e);
  if (window.IronLogBoot) window.IronLogBoot.stuck('error');
});
