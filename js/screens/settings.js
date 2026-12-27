// Settings: profile on top, then tiles that each open a sub-page (#/settings/<tile>): my programs, training settings, toggles, data export/restore, admin link, coach card.
import { icon, esc, n, en, toast, ago, unitWord, toDisp, fromDisp, download, cPrograms, WEEKDAYS } from '../ui.js';
import { nav, render, open, close, rerenderOverlays, confirm, go, topbar } from '../kit.js';
import { L, isEn, lang } from '../i18n.js';
import { UNIT_DEFAULTS, toCSV, decodePlan, fmtNum } from '../core.js';
import { STARTER_PROGRAMS } from '../seed.js';
import * as M from '../model.js';
import * as db from '../db.js';
import * as api from '../api.js';
import * as sync from '../sync.js';
import * as push from '../push.js';
import { WEEK_ORDER, HOURS, WEEKLY_HOUR } from '../push-core.js';
import { openGuide, openTestWait } from '../push-guide.js';
import { logout } from '../app.js';
import { restLabel, openPlateCalc } from './workout.js';
import { openContact } from './help.js';
import { avatarLetter, avatarInner, photoToDataURL } from '../avatar.js';
import { pw, pwFields, setOnSaved, resetPw } from '../password.js';

// Spreadsheet export: weights in the user's unit, and text that Excel could run as a formula made safe.
const safeCell = (t) => (typeof t === 'string' && /^[=+\-@\t\r]/.test(t) ? "'" + t : t);
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function csvExport() {
  const s = M.settings();
  const exMap = Object.fromEntries(Object.entries(M.exMap()).map(([k, e]) => [k, { ...e, name_ar: safeCell(e.name_ar), name_en: safeCell(e.name_en) }]));
  const ws = M.finished().map((w) => ({ ...w, name: safeCell(w.name), items: (w.items || []).map((it) => ({ ...it, logs: (it.logs || []).map((l) => ({ ...l, w: toDisp(l.w, s.unit) })) })) }));
  return toCSV(ws, exMap, s.unit, toDisp(M.bw(), s.unit));
}
import { isOldPlan } from '../plan-update.js';
import { openShareSheet, openChangeProgram, parsePlanInput, importPlan, finishImport } from './programs.js';

const CFG = window.IRONLOG_CONFIG || {};
const RESTS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const PLATE_SETS = { kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5], lb: [45, 35, 25, 10, 5, 2.5] };
const pasted = { v: '' };
let pwFor = '';   // the Settings › Password form is on screen

function syncLine() {
  const st = sync.status();
  const s = api.session();
  if (api.DEMO || s?.demo) return L('نسخة تجربة · البيانات على الموبايل ده بس', 'Demo · data stays on this phone only');
  if (s?.expired) return L('لازم تدخل تاني عشان المزامنة ترجع', 'Log in again to turn sync back on');
  if (db.getMeta('profile')?.status === 'blocked') return L('الحساب موقوف · المزامنة واقفة', 'Account paused · sync is off');
  if (st.pending) return st.online ? L(`فيه ${n(st.pending)} تغيير بيتبعت دلوقتي`, `Sending ${st.pending} change(s) now`) : L(`فيه ${n(st.pending)} تغيير هيتبعت أول ما النت يرجع`, `${st.pending} change(s) will send when you're back online`);
  if (st.lastSync) return Date.now() - st.lastSync < 60000 ? L('متزامن · آخر مزامنة من شوية', 'Synced · just now') : L(`متزامن · آخر مزامنة من ${ago(st.lastSync)}`, `Synced · ${ago(st.lastSync)} ago`);
  return L('لسه مزامنش', 'Not synced yet');
}

export const settings = {
  render(params) {
    if (pasted.err && pasted.errLang !== lang()) pasted.err = ''; // worded in the other language
    const s = M.settings(), unit = s.unit, uw = unitWord(unit);
    const sess = api.session() || {};
    const email = sess.user?.email || '';
    const prof = db.getMeta('profile') || {};
    const isAdmin = !!prof.is_admin || api.DEMO || sess.demo;
    const act = M.activeProgram();
    const mine = M.myPrograms();
    const inc = { ...UNIT_DEFAULTS[unit].inc, ...(s.inc || {}) };
    const plates = (s.plates || UNIT_DEFAULTS[unit].plates).slice().sort((a, b) => b - a);
    const rows = [
      ['unit', L('الوحدة', 'Unit'), unit === 'lb' ? L('رطل', 'lb') : L('كيلو', 'kg')],
      ['bw', L('وزن جسمك', 'Body weight'), s.bodyWeight ? `${n(fmtNum(toDisp(s.bodyWeight, unit)))} ${uw}` : L('مش متسجل', 'Not set')],
      ['rest', L('وقت الراحة', 'Rest time'), restLabel(s.rest || 90)],
      ['bar', L('وزن البار', 'Bar weight'), `${n(fmtNum(s.barWeight ?? UNIT_DEFAULTS[unit].bar))} ${uw}`],
      ['plates', L('الطارات اللي في الجيم', 'Plates at your gym'), plates.length ? `${n(fmtNum(plates[0]))} ${L('لحد', 'to')} ${n(fmtNum(plates[plates.length - 1]))}` : '—']
    ];
    const toggles = [
      ['uiSound', L('أصوات الضغط', 'Tap sounds'), L('صوت خفيف لكل ضغطة وتسجيل Set، واهتزاز خفيف على الموبايلات اللي بتسمح', 'A soft sound for every tap and logged set, and a light vibration on phones that allow it')],
      ['keepAwake', L('خلّي الشاشة منوّرة', 'Keep the screen on'), L('طول ما التمرين شغال', 'While a workout is running')],
      ['sound', L('صوت لما الراحة تخلص أو تكسر رقم', 'Sound when rest ends or you hit a PR'), L('والبرنامج مفتوح', 'While the app is open')],
      ['vibrate', L('اهتزاز لما الراحة تخلص', 'Vibrate when rest ends'), L('على الأندرويد بس', 'Android only')]
    ];
    const hasPw = db.getMeta('hasPw') === true;
    const prof2 = s.profile;
    const shown = (prof2?.name || '').trim() || email.split('@')[0] || '';
    const initial = avatarLetter(prof2?.name, email);
    const pst = push.state();
    // Sub-pages: each tile on the main page opens one of these (his pick Dec 20: profile on top, tiles under it).
    const SUB = {
      premium: [en('Premium'), `      <div class="card premium">
        <div class="row gap8"><span class="pill accent sm">${icon('trophy', 14)}${en('Premium')}</span><span class="small muted2 grow">${L('مفتوحة لك كلها', 'All unlocked for you')}</span></div>
        <div class="bold mt8" style="font-size:16px;color:var(--text)">${L('انت بتستخدم كل مميزات Premium', 'You\'re using every Premium feature')}</div>
        <ul class="premium-list mt8 small">${[
          L(`${n(200)} تمرين بشرح ورسم متحرك`, '200 exercises with a guide and a moving drawing'),
          L('اقتراح الوزن الجاي لكل تمرين', 'The next weight suggested for every exercise'),
          L('برنامج مقترح على مقاسك مع الإحماء والكارديو', 'A program made for you, with warm-up and cardio'),
          L(`أدوات المحترفين: ${en('RPE')} و${en('supersets')} وحاسبة البلايتات`, 'Pro tools: RPE, supersets and the plate calculator'),
          L('مزامنة على أكتر من جهاز ولوحة الصدارة', 'Sync across devices and the leaderboard')
        ].map((x) => `<li>${icon('check', 14, 3)}<span>${x}</span></li>`).join('')}</ul>
        <p class="xs muted3 mt8">${L('هدية من الكوتش أحمد جلال.', 'A gift from Coach Ahmed Galal.')}</p>
      </div>`],
      programs: [L('برامجي', 'My programs'), `      <div class="card">
        <div class="row between"><div class="col" style="gap:2px"><span class="small muted">${L('البرنامج النشط', 'Active program')}</span><span class="bold" style="font-size:17px">${act ? en(act.name) : L('مفيش', 'None')}</span></div>
          ${act ? `<button class="btn btn-soft btn-xs" data-a="editProg">${icon('edit', 15)}${L('عدّل', 'Edit')}</button>` : ''}</div>
        <button class="row between mt12" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="change"><span>${L('غيّر البرنامج', 'Change program')}</span><span class="small muted row gap4">${L(`${n(STARTER_PROGRAMS.length)} جاهز · ${mine.length === 1 ? 'واحد محفوظ' : mine.length === 2 ? 'اتنين محفوظين' : `${n(mine.length)} محفوظين`}`, `${STARTER_PROGRAMS.length} ready · ${mine.length} saved`)}${icon('chevR', 16)}</span></button>
        ${s.profile ? `<button class="row between" style="width:100%;min-height:56px;padding:8px 0;border-top:1px solid var(--surface2);text-align:start" data-a="place"><span class="col" style="gap:2px"><span>${L('غيّر مكان تمرينك', 'Change where you train')}</span><span class="small muted">${L('جيم، أو البيت بدمبلز، أو البيت من غير أدوات', 'Gym, home with dumbbells, or home with no equipment')}</span></span>${icon('chevR', 16)}</button>` : ''}
        ${isOldPlan(act, M.exMap()) && s.profile ? `<button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="progUpdate"><span class="accent bold">${L('فيه نسخة أحدث من برنامجك', 'A newer version of your program')}</span>${icon('chevR', 16)}</button>` : ''}
        ${act ? `<button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="share"><span>${L('شارك برنامجي', 'Share my program')}</span>${icon('share', 18)}</button>` : ''}
        <div class="small muted mt12"><label for="paste-code">${L('عندك كود برنامج؟ الصقه هنا', 'Got a program code? Paste it here')}</label></div>
        <div class="row gap8 mt8"><input id="paste-code" class="ltr${pasted.err ? ' invalid' : ''}" dir="ltr" placeholder="IRON1-…" value="${esc(pasted.v)}" data-in="paste" data-keep="paste" data-enter="addCode" style="height:48px"${pasted.err ? ' aria-invalid="true" aria-describedby="err-paste"' : ''}>
          <button class="btn btn-primary btn-sm" style="width:auto;padding:0 18px" data-a="addCode">${L('ضيف', 'Add')}</button></div>
        ${pasted.err ? `<p class="field-err" id="err-paste" role="alert">${esc(pasted.err)}</p>` : ''}
      </div>`],
      training: [L('التمرين', 'Training'), `      <div class="card" style="padding:4px 14px">${rows.map(([k, l, v], i) => `<button class="row between" style="width:100%;height:48px;${i ? 'border-top:1px solid var(--surface2)' : ''}" data-a="row" data-k="${k}"><span>${l}</span><span class="muted2 row gap4">${v}${icon('chevR', 16)}</span></button>`).join('')}</div>
      <button class="card row between mt8" style="width:100%;text-align:start" data-a="inc">
        <div class="col" style="gap:2px"><span>${L('الزيادة حسب الأداة', 'Increase by equipment')}</span><span class="small muted">${L('بار', 'Barbell')} ${n(fmtNum(inc.barbell))} · ${L('دمبل', 'Dumbbell')} ${n(fmtNum(inc.dumbbell))} · ${L('جهاز وكابل', 'Machine & cable')} ${n(fmtNum(inc.machine))} · ${L('وزن جسم', 'Bodyweight')} ${n(fmtNum(inc.bodyweight))} ${uw}</span></div>${icon('chevR', 16)}</button>`],
      notify: [L('الإشعارات', 'Notifications'), pushCard(isAdmin)],
      sounds: [L('الأصوات والشاشة', 'Sounds & screen'), `      <div class="card" style="padding:4px 14px">${toggles.map(([k, l, sub], i) => `<button class="row between" style="width:100%;min-height:58px;text-align:start;${i ? 'border-top:1px solid var(--surface2)' : ''}" data-a="toggle" data-sfx="toggle" data-k="${k}" role="switch" aria-checked="${!!s[k]}">
        <span class="col" style="gap:2px"><span>${l}</span><span class="xs muted">${sub}</span></span><span class="toggle ${s[k] ? 'on' : ''}"></span></button>`).join('')}</div>`],
      pro: [L('أدوات المحترفين', 'Pro tools'), `      <div class="card" style="padding:4px 14px">
        <button class="row between" style="width:100%;min-height:58px;text-align:start" data-a="pro" role="switch" aria-checked="${M.proOn()}">
          <span class="col" style="gap:2px"><span>${L('شغّل أدوات المحترفين', 'Turn on pro tools')}</span><span class="xs muted">${L(`${en('RPE')} و${en('RIR')}، ${en('supersets')}، مجموعات إحماء لأي تمرين`, 'RPE and RIR, supersets, warm-up sets for any exercise')}</span></span><span class="toggle ${M.proOn() ? 'on' : ''}"></span></button>
        <button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="plateCalc"><span>${L('حاسبة البلايتات', 'Plate calculator')}</span>${icon('plates', 18)}</button>
        <a class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2);color:var(--text)" href="#/leaderboard"><span>${L('لوحة الصدارة', 'Leaderboard')} <span class="xs muted">${L('(اختياري)', '(optional)')}</span></span>${icon('chevR', 16)}</a>
      </div>`],
      data: [L('نسخة احتياطية', 'Backup'), `      <div class="card">
        <p class="small muted2">${L('تمارينك متحفظة في حسابك، ومحدش بيشوفها غيرك.', 'Your workouts are saved in your account, and only you can see them.')}</p>
        <button class="btn btn-outline btn-sm mt12" data-a="export">${icon('download', 18)}${L('صدّر بياناتك: نسخة أو', 'Export your data: backup or')} ${en('CSV')}</button>
        <button class="btn btn-ghost btn-sm mt4" data-a="restore">${icon('upload', 18)}${L('استرجع من نسخة', 'Restore from a backup')}</button>
        <input type="file" accept=".json,application/json" id="restore-file" data-ch="file" hidden>
      </div>`],
      password: [L('الباسورد', 'Password'), `      <div class="card">
        <p class="small muted2">${hasPw ? L('حسابك عليه باسورد. تقدر تغيّره هنا، والكود على الإيميل لسه شغال لو نسيته.', 'Your account has a password. You can change it here, and the email code still works if you forget it.')
          : L('اعمل باسورد لحسابك. لو خرجت أو غيّرت موبايلك تدخل في ثانية، وبياناتك تفضل في أمان.', 'Make a password for your account. If you log out or change phones, you\'re back in a second, and your data stays safe.')}</p>
        ${pwFields({ email, label: hasPw ? L('الباسورد الجديد', 'New password') : '' })}
        <button class="btn btn-primary btn-sm mt12" style="width:100%" data-a="pwSave" ${pw.busy ? 'disabled' : ''}>${pw.busy ? '<span class="spinner"></span>' : L('احفظ الباسورد', 'Save password')}</button>
      </div>`],
      lang: [L('اللغة', 'Language'), `<div class="col gap8">${[['ar', 'العربية'], ['en', 'English']].map(([k, l]) => `<button class="option ${(k === 'en') === isEn() ? 'on' : ''}" data-a="setLang" data-l="${k}" lang="${k}" aria-pressed="${(k === 'en') === isEn()}"><span class="radio"></span><span class="bold">${l}</span></button>`).join('')}</div>`]
    };
    const sec = params?.sec;
    if (sec === 'password' && pwFor !== 'settings') { resetPw(); pwFor = 'settings'; setOnSaved(() => { toast(L('حسابك متأمّن', 'Your account is secured')); go('/settings'); }); }
    if (sec !== 'password' && pwFor) { pwFor = ''; setOnSaved(null); }
    if (sec && SUB[sec]) {
      return `<div class="screen with-nav">${topbar(SUB[sec][0], { back: '/settings' })}<div class="sub-body mt8">${SUB[sec][1]}</div></div>${nav('/settings')}`;
    }
    const tile = (k, ic, t, sub) => `<a class="tl" href="#/settings/${k}"><span class="tl-ic">${icon(ic, 20)}</span><span class="col" style="gap:2px"><span class="t">${t}</span><span class="s ellipsis">${sub}</span></span></a>`;
    const onOff = (on) => (on ? L('شغّالة', 'On') : L('مقفولة', 'Off'));
    const mrow = (attrs, ic, t, v = '', cls = '') => `<${attrs.startsWith('href') ? 'a' : 'button'} class="mrow${cls}" ${attrs}><span class="tl-ic sm">${icon(ic, 18)}</span><span class="t grow">${t}</span><span class="v">${v}${cls ? '' : icon('chevR', 16)}</span></${attrs.startsWith('href') ? 'a' : 'button'}>`;
    return `<div class="screen with-nav">
      <h1 class="h1">${L('الإعدادات', 'Settings')}</h1>
      <div class="card glow hero mt16">
        <button class="av" data-a="avatar" aria-label="${L('صورة البروفايل', 'Profile photo')}">${avatarInner(s.avatar, esc(initial))}<span class="av-cam">${icon('camera', 14, 2.4)}</span></button>
        <input type="file" accept="image/*" id="avatar-file" data-ch="avatarFile" hidden>
        <div class="col grow" style="gap:2px;min-width:0">
          <span class="h3 ellipsis">${esc(shown)}</span>
          <span class="small muted ellipsis ltr" dir="ltr" style="text-align:start">${esc(email)}</span>
          <a class="pill accent sm prem mt8" href="#/settings/premium">${icon('trophy', 13)}${en('Premium')}</a>
        </div>
      </div>
      <p class="xs muted mt8" style="padding:0 4px">${syncLine()}</p>
      <button class="link mt8" style="width:100%" data-a="profile">${icon('user', 16)}${L('إجاباتك والبرنامج المقترح', 'Your answers and suggested program')}</button>

      <h2 class="gh">${L('الإعدادات', 'Settings')}</h2>
      <div class="tiles">
        ${tile('programs', 'dumbbell', L('برامجي', 'My programs'), act ? en(act.name) : L('مفيش برنامج', 'No program'))}
        ${tile('training', 'scale', L('التمرين', 'Training'), L(`${unit === 'lb' ? 'رطل' : 'كيلو'} · الراحة ${restLabel(s.rest || 90)}`, `${unit} · rest ${restLabel(s.rest || 90)}`))}
        ${pst === 'unconfigured' ? '' : tile('notify', 'bell', L('الإشعارات', 'Notifications'), onOff(pst === 'on'))}
        ${tile('sounds', 'headphones', L('الأصوات والشاشة', 'Sounds & screen'), L('الأصوات · الاهتزاز', 'Sounds · vibration'))}
        ${tile('pro', 'trophy', L('أدوات المحترفين', 'Pro tools'), onOff(M.proOn()))}
        ${tile('data', 'download', L('نسخة احتياطية', 'Backup'), L('صدّر أو استرجع', 'Export or restore'))}
      </div>

      <h2 class="gh">${L('أكتر', 'More')}</h2>
      <div class="grp">
        ${mrow('href="#/settings/password"', 'key', L('الباسورد', 'Password'), hasPw ? L('متأمّن', 'Set') : L('اعمل باسورد', 'Make one'))}
        ${mrow('href="#/settings/lang"', 'globe', L('اللغة', 'Language'), isEn() ? 'English' : 'العربية')}
        ${mrow('href="#/leaderboard"', 'progress', L('لوحة الصدارة', 'Leaderboard'), L('اختياري', 'Optional'))}
        ${mrow('href="#/help"', 'info', L('مش في المود أو عندك مشكلة؟', 'Not in the mood or stuck?'))}
        ${isAdmin ? mrow('href="#/admin"', 'shield', L('لوحة الأدمن', 'Admin panel'), L('ليك انت بس', 'Only you')) : ''}
        ${mrow('href="privacy.html"', 'lock', L('سياسة الخصوصية', 'Privacy policy'))}
      </div>

      <div class="card tint coach mt16">
        <div class="bold" style="font-size:16px;color:var(--text)">${L('البرنامج ده من كابتن أحمد جلال', 'This app is by Coach Ahmed Galal')}</div>
        <div class="small mt4">${L('مدرب شخصي معتمد · نصايح تمرين كل يوم', 'Certified personal trainer · training tips every day')}</div>
        <div class="row gap8 mt12" style="flex-wrap:wrap">
          <a class="btn btn-primary btn-sm" style="flex:1 1 140px" href="${esc(CFG.INSTAGRAM_URL || 'https://instagram.com/ahmedgalal.fit')}" target="_blank" rel="noopener">${L('تابعني على', 'Follow me on')} ${en('Instagram')}</a>
          ${CFG.FACEBOOK_URL ? `<a class="btn btn-outline btn-sm" style="flex:1 1 140px" href="${esc(CFG.FACEBOOK_URL)}" target="_blank" rel="noopener">${L('تابعني على', 'Follow me on')} ${en('Facebook')}</a>` : ''}
        </div>
        <button class="btn btn-soft btn-sm mt8" data-a="contact">${icon('mail', 18)}${L('تواصل مع المدرب', 'Contact the coach')}</button>
      </div>

      <div class="grp mt16">${mrow('data-a="logout"', 'logout', L('تسجيل الخروج', 'Log out'), '', ' danger-row')}</div>
      <p class="xs muted3 center mt16">${en('Iron Log')} · ${L('مفيش إعلانات', 'No ads')}</p>
    </div>${nav('/settings')}`;
  },
  actions: {
    logout: () => logout(false),
    // Profile photo: with none, the tap opens the picker straight away; with one, a small sheet to change or remove it.
    avatar: () => {
      const pick = () => document.getElementById('avatar-file')?.click();
      const has = !!M.settings().avatar, fem = isFemUser();
      open({
        render: () => `<div class="h3">${L('صورة البروفايل', 'Profile photo')}</div>
          ${fem ? `<p class="small muted2 mt8">${photoNote(true)}</p>` : ''}
          <button class="option mt16" data-a="change">${icon('camera', 20)}<span class="bold">${has ? L('صورة جديدة', 'New photo') : L(fem ? 'اختاري صورة' : 'اختار صورة', 'Choose a photo')}</span></button>
          ${has ? `<button class="option mt8" data-a="remove" style="color:var(--danger)">${icon('trash', 20)}<span class="bold">${L('شيل الصورة', 'Remove photo')}</span></button>` : ''}`,
        actions: {
          change: () => { close(); pick(); },
          remove: () => { close(); M.saveSettings({ avatar: null, avatarSm: null }); render(); toast(L('الصورة اتشالت', 'Photo removed')); }
        }
      });
    },
    avatarFile: async (el) => {
      const f = el.files && el.files[0]; el.value = '';
      if (!f) return;
      try {
        const { avatar, avatarSm } = await photoToDataURL(f);
        M.saveSettings({ avatar, avatarSm }); render(); toast(L('صورتك اتحطت', 'Your photo is set'));
      } catch (e) {
        toast(e.message === 'too-big' ? L('الصورة كبيرة قوي، جرّب صورة تانية', 'That photo is too big, try another one') : L('الملف ده مش صورة', 'That file isn\'t a photo'));
      }
    },
    contact: () => openContact(),
    profile: () => go('/onboard?redo=1'),
    place: () => go('/onboard?redo=place'),
    progUpdate: () => { const a = M.activeProgram(); if (a) go(`/program/${a.id}`); },
    editProg: () => { const a = M.activeProgram(); if (a) go(`/program-edit/${a.id}`); },
    change: () => openChangeProgram(),
    share: () => { const a = M.activeProgram(); if (a) openShareSheet(a); },
    paste: (el) => { pasted.v = el.value; if (pasted.err) { pasted.err = ''; el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); document.getElementById('err-paste')?.remove(); } },
    addCode: async () => {
      const bad = (m) => { pasted.err = m; pasted.errLang = lang(); render(); requestAnimationFrame(() => document.getElementById('paste-code')?.focus()); };
      if (!pasted.v.trim()) { bad(L('الصق كود البرنامج الأول.', 'Paste a program code first.')); return; }
      const code = parsePlanInput(pasted.v);
      if (!code) { bad(L('الكود ده مش مظبوط. لازم يبدأ بـ IRON1- أو يكون لينك برنامج.', 'This code isn\'t right. It should start with IRON1- or be a program link.')); return; }
      try {
        const plan = await decodePlan(code);
        const p = importPlan(plan);
        if (!p.days.length) { bad(L('البرنامج ده فاضي', 'This program is empty')); return; }
        pasted.v = ''; pasted.err = '';
        finishImport(p);
      } catch { bad(L('الكود ده بايظ أو ناقص', 'This code is broken or incomplete')); }
    },
    toggle: (el) => { const k = el.dataset.k; const on = !M.settings()[k]; M.saveSettings({ [k]: on }); if (k === 'uiSound' && on) M.playUi('toggle'); render(); },
    pro: () => { const on = !M.proOn(); M.saveSettings({ proTools: on }); render(); toast(on ? L('أدوات المحترفين اشتغلت.. هتلاقيها جوه التمرين', 'Pro tools on.. you\'ll find them in the workout') : L('أدوات المحترفين اتقفلت', 'Pro tools off')); },
    plateCalc: () => openPlateCalc(),
    pushOn: async () => {
      if (pushBusy) return;
      pushBusy = push.stepLabel();
      const r = push.enable({ perWeek: M.activeProgram()?.days.length || 3, fem: isFemUser(), onStep: (s) => { pushBusy = push.stepLabel(s); render(); } });
      render();
      const res = await r;
      pushBusy = false;
      render();
      const msg = push.enableMessage(res, isFemUser());
      if (res === 'on' || res === 'dismissed') toast(msg.text, msg.ms);
      else openGuide(push.browser(), push.guideOpts(isFemUser()), msg.text);
    },
    pushGuide: () => openGuide(push.browser(), push.guideOpts(isFemUser()), '', push.state() === 'on' ? runTest : null),
    pushOff: async () => {
      const ok = await confirm({ title: L('تقفل الإشعارات؟', 'Turn off notifications?'), body: L('مش هيوصلك تذكير ولا ملخص على الموبايل ده.', 'You won\'t get reminders or summaries on this phone.'), ok: L('اقفلها', 'Turn off') });
      if (!ok) return;
      await push.disable(); render(); toast(L('الإشعارات اتقفلت', 'Notifications are off'));
    },
    pushToggle: async (el) => {
      const k = el.dataset.k;
      const p = push.prefs();
      const patch = { [k]: !p[k] };
      if (k === 'remind' && patch.remind && !p.days.length) patch.days = WEEK_ORDER.slice(0, 3);
      const sent = push.update(patch, isFemUser());
      render();
      if (!(await sent)) toast(L('اتحفظ على الموبايل، وهيتبعت أول ما النت يرجع', 'Saved on this phone, it will send when you\'re back online'));
    },
    pushDays: () => pushDaysSheet(),
    pushTest: () => runTest(),
    row: (el) => ({ unit: unitSheet, bw: bwSheet, rest: restSheet, bar: barSheet, plates: platesSheet }[el.dataset.k])(),
    inc: () => incSheet(),
    export: () => open({
      render: () => `<div class="h3">${L('صدّر بياناتك', 'Export your data')}</div>
        <button class="option mt16" data-a="json"><span class="col" style="gap:2px;text-align:start"><span class="bold">${L('نسخة كاملة', 'Full backup')}</span><span class="small muted">${L('ملف بكل حاجة، تقدر ترجّع منه بعدين.', 'One file with everything. You can restore from it later.')}</span></span></button>
        <button class="option mt8" data-a="csv"><span class="col" style="gap:2px;text-align:start"><span class="bold">${L('ملف', 'File:')} ${en('CSV')}</span><span class="small muted">${L('كل المجاميع في جدول يتفتح في Excel.', 'Every set in a table that opens in Excel.')}</span></span></button>`,
      actions: {
        json: () => { download(`ironlog-backup-${localDay()}.json`, M.backupJSON(), 'application/json'); close(); },
        csv: () => { download(`ironlog-${localDay()}.csv`, csvExport(), 'text/csv'); close(); }
      }
    }),
    restore: () => document.getElementById('restore-file').click(),
    file: async (el) => {
      const f = el.files && el.files[0]; el.value = '';
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { toast(L('الملف كبير قوي', 'The file is too big')); return; }
      const text = await f.text();
      let d = null; try { d = JSON.parse(text); } catch { /* checked below */ }
      const notOurs = L('الملف ده مش نسخة من Iron Log', 'This file isn\'t an Iron Log backup');
      if (!d || d.app !== 'ironlog' || !Array.isArray(d.records)) { toast(notOurs); return; }
      const ok = await confirm({ title: L('ترجّع من النسخة دي؟', 'Restore this backup?'), body: L('كل البيانات اللي على الموبايل دلوقتي هتتبدل بالنسخة دي، وهتتزامن مع حسابك.', 'All data on this phone will be replaced by this backup and synced to your account.'), ok: L('رجّعها', 'Restore'), danger: true });
      if (!ok) return;
      try { const k = M.restoreJSON(text); toast(L(`اترجعت ${fmtNum(k)} حاجة`, `Restored ${fmtNum(k)} items`)); render(); } catch { toast(notOurs); }
    }
  }
};

// Who sees the photo (his rule, Dec 20): only its owner; no photo ever shows on the leaderboard.
// Women are told so next to the photo picker; men get no note (his call).
export const photoNote = (fem) => (fem ? L('صورتك بتظهر ليكي انتي بس، ومش بتظهر في لوحة الصدارة.', 'Only you see your photo, and it never shows on the leaderboard.') : '');

// ---------------- notifications ----------------
const isFemUser = () => M.settings().profile?.gender === 'female';
const hourLabel = (h) => (isEn() ? `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}` : `${h % 12 || 12} ${h < 12 ? 'الصبح' : h < 17 ? 'الضهر' : h < 19 ? 'العصر' : 'بالليل'}`);
const daysLabel = (days) => (days.length === 7 ? L('كل يوم', 'Every day') : WEEK_ORDER.filter((d) => days.includes(d)).map((d) => WEEKDAYS[d]).join(isEn() ? ', ' : '، '));
let pushBusy = false;
let testBusy = false;

// «جرّب إشعار» (everyone, his ask Dec 20): shows a notification on this phone, then asks whether it
// showed up. If it couldn't be shown, or the answer is «ما وصلش», the steps open.
async function runTest() {
  if (testBusy) return;
  testBusy = true; render();
  const fem = isFemUser();
  const steps = (reason) => openGuide(push.browser(), push.guideOpts(fem), reason, push.state() === 'on' ? runTest : null);
  const r = await push.requestTest();
  setTimeout(() => { testBusy = false; render(); }, 8000);
  if (r === 'ok') {
    openTestWait({ fem, listen: push.onArrived, rerender: rerenderOverlays, shownAt: push.testShownAt, android: !!push.browser().android,
      onTimeout: () => steps(L(fem ? 'الإشعار ما وصلش في الوقت ده، يبقى في حاجة مانعاه. جرّبي الخطوات دي.' : 'الإشعار ما وصلش في الوقت ده، يبقى في حاجة مانعاه. جرّب الخطوات دي.', 'The test didn\'t arrive in time, so something is blocking it. Try these steps.')) });
  } else if (r === 'too-many') {
    toast(L(fem ? 'جرّبتي كذا مرة الساعة دي. استني شوية وجرّبي تاني.' : 'جرّبت كذا مرة الساعة دي. استنى شوية وجرّب تاني.', 'You\'ve tried a few times this hour. Wait a bit and try again.'), 5000);
  } else if (r === 'no-phone') {
    steps(L(fem ? 'الموبايل ده مش متسجل للإشعارات. شغّليها الأول.' : 'الموبايل ده مش متسجل للإشعارات. شغّلها الأول.', 'This phone isn\'t signed up for notifications. Turn them on first.'));
  } else if (r === 'offline') {
    toast(L(fem ? 'مفيش نت. اتأكدي من النت وجرّبي تاني.' : 'مفيش نت. اتأكد من النت وجرّب تاني.', 'No connection. Check your internet and try again.'), 5000);
  } else {
    toast(L('التجربة مش متاحة دلوقتي، جرّب كمان شوية.', 'The test isn\'t available right now. Try again later.'), 5000);
  }
}

function pushCard(isAdmin) {
  const st = push.state();
  if (st === 'unconfigured') return '';
  const head = `<div class="sec">${L('الإشعارات', 'Notifications')}</div>`;
  const guideBtn = `<button class="row between" style="width:100%;height:44px;margin-top:8px" data-a="pushGuide"><span class="accent">${L(isFemUser() ? 'إزاي أشغّل الإشعارات؟ شوفي الخطوات' : 'إزاي أشغّل الإشعارات؟ شوف الخطوات', 'How to turn on notifications')}</span>${icon('chevR', 16)}</button>`;
  const note = (t) => `${head}<div class="card"><p class="small muted2">${t}</p>${guideBtn}</div>`;
  if (st === 'inapp') return note(L(isFemUser() ? 'انتي فاتحة Iron Log من جوه تطبيق تاني (زي Instagram أو Facebook)، ومن هنا الإشعارات مش بتشتغل. افتحيه في Chrome أو Safari.' : 'انت فاتح Iron Log من جوه تطبيق تاني (زي Instagram أو Facebook)، ومن هنا الإشعارات مش بتشتغل. افتحه في Chrome أو Safari.', 'You opened Iron Log inside another app (like Instagram or Facebook), where notifications don\'t work. Open it in Chrome or Safari.'));
  if (st === 'ios-install') return note(L('على الآيفون الإشعارات بتشتغل بس لما تفتح Iron Log من الشاشة الرئيسية: ضيفه للشاشة الرئيسية، وافتحه من الأيقونة وارجع هنا. الخطوات بالصور تحت.', 'On iPhone, notifications work only when you open Iron Log from the Home Screen: add it to your Home Screen, open it from its icon and come back here. The steps, with pictures, are below.'));
  if (st === 'unsupported') return note(L('الموبايل أو المتصفح ده مش بيدعم الإشعارات. على الآيفون محتاج iOS 16.4 أو أحدث، وعلى الأندرويد افتح البرنامج من Chrome.', 'This phone or browser doesn\'t support notifications. iPhone needs iOS 16.4 or newer; on Android, open the app in Chrome.'));
  if (st === 'denied') return note(L(isFemUser() ? 'الإشعارات مقفولة لـ Iron Log من إعدادات الموبايل. افتحي الإعدادات وشغّليها، وبعدين ارجعي هنا.' : 'الإشعارات مقفولة لـ Iron Log من إعدادات الموبايل. افتح الإعدادات وشغّلها، وبعدين ارجع هنا.', 'Notifications are blocked for Iron Log in your phone\'s settings. Turn them on there, then come back here.'));
  if (st === 'off') {
    return `${head}<div class="card">
      <p class="small muted2">${L((isFemUser() ? 'تذكير في أيام تمرينك ورسالة في أيام راحتك، وإشعار لما تكسري رقم، وملخص' : 'تذكير في أيام تمرينك ورسالة في أيام راحتك، وإشعار لما تكسر رقم، وملخص') + ' أسبوعك كل جمعة. وتقدر تقفل أي نوع منهم من هنا.', 'A reminder on your training days and a note on rest days, a note when you break a record, and your week\'s summary every Friday. You can turn any of them off here.')}</p>
      ${push.risky() ? `<p class="xs mt8" style="color:var(--warn, #f5a524)">${L('على المتصفح ده الإشعارات ساعات ما بتشتغلش، الأضمن Chrome.', 'Notifications may not work in this browser. Chrome works best.')}</p>` : ''}
      <button class="btn btn-primary btn-sm mt12" data-a="pushOn"${pushBusy ? ' disabled' : ''}>${icon('clock', 18)}${pushBusy ? esc(typeof pushBusy === 'string' ? pushBusy : L('لحظة…', 'One moment…')) : L('شغّل الإشعارات', 'Turn on notifications')}</button>
    ${guideBtn}
    </div>`;
  }
  const p = push.prefs();
  const rows = [
    ['remind', L('تذكير يوم التمرين', 'Training-day reminder'), p.days.length ? `${daysLabel(p.days)} · ${hourLabel(p.hour)}` : L('اختار أيامك', 'Pick your days')],
    ['pr', L(isFemUser() ? 'لما تكسري رقم قياسي' : 'لما تكسر رقم قياسي', 'When you break a record'), L('بعد ما تخلّص التمرين', 'After you finish the workout')],
    ['weekly', L('ملخص الأسبوع', 'Weekly summary'), L(`كل جمعة ${hourLabel(WEEKLY_HOUR)}`, `Every Friday at ${hourLabel(WEEKLY_HOUR)}`)]
  ];
  return `${head}<div class="card" style="padding:4px 14px">${rows.map(([k, l, sub], i) => `<button class="row between" style="width:100%;min-height:58px;text-align:start;${i ? 'border-top:1px solid var(--surface2)' : ''}" data-a="pushToggle" data-k="${k}" role="switch" aria-checked="${!!p[k]}">
      <span class="col" style="gap:2px"><span>${l}</span><span class="xs muted">${esc(sub)}</span></span><span class="toggle ${p[k] ? 'on' : ''}"></span></button>`).join('')}
    ${p.remind ? `<button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="pushDays"><span>${L('أيام وميعاد التذكير', 'Reminder days and time')}</span>${icon('chevR', 16)}</button>` : ''}
    <button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)${testBusy ? ';opacity:.5' : ''}" data-a="pushTest"${testBusy ? ' disabled' : ''}><span>${testBusy ? L('اتبعت ✓', 'Sent ✓') : L(isFemUser() ? 'جرّبي إشعار' : 'جرّب إشعار', 'Send a test notification')}</span>${icon('chevR', 16)}</button>
    <button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2)" data-a="pushGuide"><span>${L(isFemUser() ? 'إزاي أشغّل الإشعارات؟ شوفي الخطوات' : 'إزاي أشغّل الإشعارات؟ شوف الخطوات', 'How to turn on notifications')}</span>${icon('chevR', 16)}</button>
    <button class="row between" style="width:100%;height:48px;border-top:1px solid var(--surface2);color:var(--danger)" data-a="pushOff"><span>${L('اقفل الإشعارات على الموبايل ده', 'Turn off notifications on this phone')}</span></button>
  </div>`;
}

function pushDaysSheet() {
  const p = push.prefs();
  const days = new Set(p.days);
  let hour = p.hour, err = '';
  open({
    render: () => `<div class="h3">${L('أيام وميعاد التذكير', 'Reminder days and time')}</div>
      <p class="small muted mt4">${L(isFemUser() ? 'في الأيام دي هيوصلك تذكير بالتمرين، وباقي الأيام رسالة يوم راحة، في نفس الميعاد. ولو اتمرنتي قبله مش هيوصلك حاجة.' : 'في الأيام دي هيوصلك تذكير بالتمرين، وباقي الأيام رسالة يوم راحة، في نفس الميعاد. ولو اتمرنت قبله مش هيوصلك حاجة.', 'On these days you get a workout reminder, and on the others a rest-day note, at the same time. Nothing if you\'ve already trained.')}</p>
      <div class="row wrap gap8 mt16">${WEEK_ORDER.map((d) => `<button class="chip ${days.has(d) ? 'on' : ''}" data-a="d" data-v="${d}" aria-pressed="${days.has(d)}">${esc(WEEKDAYS[d])}</button>`).join('')}</div>
      <div class="small muted mt16">${L('الميعاد', 'Time')}</div>
      <div class="row wrap gap8 mt8">${HOURS.map((h) => `<button class="chip ${hour === h ? 'on' : ''}" data-a="h" data-v="${h}" aria-pressed="${hour === h}">${esc(hourLabel(h))}</button>`).join('')}</div>
      ${err ? `<p class="field-err" role="alert">${esc(err)}</p>` : ''}
      <button class="btn btn-primary mt20" data-a="ok">${L('احفظ', 'Save')}</button>`,
    actions: {
      d: (el) => { const v = Number(el.dataset.v); if (days.has(v)) days.delete(v); else days.add(v); err = ''; rerenderOverlays(); },
      h: (el) => { hour = Number(el.dataset.v); rerenderOverlays(); },
      ok: async () => {
        if (!days.size) { err = L('اختار يوم واحد على الأقل.', 'Pick at least one day.'); rerenderOverlays(); return; }
        close();
        const ok = await push.update({ days: [...days], hour }, isFemUser());
        render();
        toast(ok ? L('اتحفظ', 'Saved') : L('اتحفظ على الموبايل، وهيتبعت أول ما النت يرجع', 'Saved on this phone, it will send when you\'re back online'));
      }
    }
  });
}

// ---------------- sheets ----------------
function unitSheet() {
  const s = M.settings();
  open({
    render: () => `<div class="h3">${L('الوحدة', 'Unit')}</div><p class="small muted mt4">${L('أوزانك القديمة مش هتتغير، العرض بس اللي بيتحوّل. وزن البار والطارات والزيادات هترجع للافتراضي.', 'Your old weights don\'t change, only how they\'re shown. Bar, plates and increases go back to defaults.')}</p>
      <div class="col mt12" style="gap:8px">${[['kg', L('كيلو', 'Kilograms (kg)')], ['lb', L('رطل', 'Pounds (lb)')]].map(([k, l]) => `<button class="option ${s.unit === k ? 'on' : ''}" data-a="pick" data-v="${k}"><span class="radio"></span><span>${l}</span></button>`).join('')}</div>`,
    actions: { pick: (el) => { M.saveSettings({ unit: el.dataset.v }); close(); render(); } }
  });
}
function numberSheet({ title, sub = '', value, unit, min, max, placeholder, onSave, clearable = false }) {
  let v = value == null ? '' : String(value), err = '';
  open({
    render: () => `<div class="h3">${title}</div>${sub ? `<p class="small muted mt4">${sub}</p>` : ''}
      <div class="row mt16"><input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="any" min="${min}" max="${max}" class="ltr${err ? ' invalid' : ''}" style="text-align:center;font-size:22px;font-weight:800" placeholder="${placeholder}" value="${esc(v)}" data-in="v" data-enter="ok" data-keep="numsheet" autofocus aria-label="${esc(title)}"${err ? ' aria-invalid="true" aria-describedby="err-num"' : ''}><span class="muted bold" style="min-width:36px">${unit}</span></div>
      ${err ? `<p class="field-err" id="err-num" role="alert">${esc(err)}</p>` : ''}
      <button class="btn btn-primary mt16" data-a="ok" data-sfx="none">${L('احفظ', 'Save')}</button>${clearable && value != null ? `<button class="btn btn-ghost mt4" data-a="clear">${L('امسحه', 'Clear it')}</button>` : ''}`,
    actions: {
      v: (el) => { v = el.value; },
      ok: () => {
        const x = parseFloat(v);
        if (String(v).trim() === '' || !Number.isFinite(x)) { err = L('اكتب رقم الأول.', 'Type a number first.'); M.playUi('error'); rerenderOverlays(); return; }
        if (!(x >= min && x <= max)) { err = L(`الرقم لازم يكون بين ${n(min)} و ${n(max)}.`, `The number must be between ${min} and ${max}.`); M.playUi('error'); rerenderOverlays(); return; }
        M.playUi('save'); onSave(x); close(); render();
      },
      clear: () => { onSave(null); close(); render(); }
    }
  });
}
function bwSheet() {
  const s = M.settings();
  numberSheet({ title: L('وزن جسمك', 'Body weight'), sub: L('بيحسب صح تمارين زي العقلة والمتوازي.', 'Used to count exercises like pull-ups and dips correctly.'), value: s.bodyWeight ? toDisp(s.bodyWeight, s.unit) : null, unit: unitWord(s.unit), min: 20, max: 400, placeholder: s.unit === 'lb' ? '170' : '75', clearable: true,
    onSave: (x) => {
      if (x == null) { M.saveSettings({ bodyWeight: null }); M.recomputePRs(); return; }
      M.logBody({ w: Math.round(fromDisp(x, s.unit) * 10) / 10 });   // also a point on the Progress › Body chart
    } });
}
function barSheet() {
  const s = M.settings();
  numberSheet({ title: L('وزن البار', 'Bar weight'), value: s.barWeight, unit: unitWord(s.unit), min: 0, max: 100, placeholder: String(UNIT_DEFAULTS[s.unit].bar), onSave: (x) => M.saveSettings({ barWeight: x }) });
}
function restSheet() {
  const s = M.settings();
  open({
    render: () => `<div class="h3">${L('وقت الراحة الافتراضي', 'Default rest time')}</div><p class="small muted mt4">${L('للتمارين اللي برّه البرنامج. كل تمرين في البرنامج ليه راحته.', 'For exercises outside your program. Each program exercise has its own rest.')}</p>
      <div class="col mt12" style="gap:8px">${RESTS.map((r) => `<button class="option ${s.rest === r ? 'on' : ''}" data-a="pick" data-v="${r}"><span class="radio"></span><span>${restLabel(r)}</span></button>`).join('')}</div>`,
    actions: { pick: (el) => { M.saveSettings({ rest: Number(el.dataset.v) }); close(); render(); } }
  });
}
function platesSheet() {
  const s = M.settings();
  const all = PLATE_SETS[s.unit];
  const on = new Set(s.plates || UNIT_DEFAULTS[s.unit].plates);
  let err = '';
  open({
    render: () => `<div class="h3">${L('الطارات اللي في الجيم', 'Plates at your gym')}</div><p class="small muted mt4">${L('علّم على الطارات الموجودة، عشان نقولك تحط إيه على كل ناحية.', 'Mark the plates you have, so we can tell you what to load on each side.')}</p>
      <div class="row wrap gap8 mt16">${all.map((p) => `<button class="chip ${on.has(p) ? 'on' : ''}" data-a="t" data-v="${p}">${n(fmtNum(p))}</button>`).join('')}</div>
      ${err ? `<p class="field-err" role="alert">${esc(err)}</p>` : ''}
      <button class="btn btn-primary mt20" data-a="ok">${L('احفظ', 'Save')}</button>`,
    actions: {
      t: (el) => { const v = Number(el.dataset.v); if (on.has(v)) on.delete(v); else on.add(v); err = ''; rerenderOverlays(); },
      ok: () => { if (!on.size) { err = L('اختار طارة واحدة على الأقل.', 'Pick at least one plate.'); rerenderOverlays(); return; } M.saveSettings({ plates: [...on].sort((a, b) => b - a) }); close(); render(); }
    }
  });
}
function incSheet() {
  const s = M.settings();
  const v = { ...UNIT_DEFAULTS[s.unit].inc, ...(s.inc || {}) };
  const LBL = [['barbell', L('بار', 'Barbell')], ['dumbbell', L('دمبل', 'Dumbbell')], ['machine', L('جهاز وكابل', 'Machine & cable')], ['bodyweight', L('وزن جسم', 'Bodyweight')]];
  const bad = new Set();
  open({
    render: () => `<div class="h3">${L('الزيادة حسب الأداة', 'Increase by equipment')}</div><p class="small muted mt4">${L('أقل زيادة البرنامج هيقترحها لما تكمّل العدّات.', 'The smallest increase the app suggests when you hit your reps.')}</p>
      ${LBL.map(([k, l]) => `<div class="row between mt12"><span>${l}</span><div class="row gap6" style="width:150px"><input type="text" inputmode="decimal" data-num="dec" autocomplete="off" step="any" min="0" max="50" class="ltr${bad.has(k) ? ' invalid' : ''}" style="text-align:center;height:44px" value="${esc(v[k])}" data-in="v" data-k="${k}" data-keep="inc-${k}" aria-label="${L(`أقل زيادة ${l} ب${unitWord(s.unit)}`, `Smallest ${l} increase in ${unitWord(s.unit)}`)}"${bad.has(k) ? ' aria-invalid="true"' : ''}><span class="small muted">${unitWord(s.unit)}</span></div></div>`).join('')}
      ${bad.size ? `<p class="field-err" role="alert">${L('كل خانة لازم يكون فيها رقم أكبر من صفر ولحد 50.', 'Each box needs a number above 0 and up to 50.')}</p>` : ''}
      <button class="btn btn-primary mt20" data-a="ok">${L('احفظ', 'Save')}</button><button class="btn btn-ghost mt4" data-a="reset">${L('رجّع الافتراضي', 'Reset to defaults')}</button>`,
    actions: {
      v: (el) => { v[el.dataset.k] = el.value; },
      ok: () => {
        const out = {}; bad.clear();
        for (const [k] of LBL) { const x = parseFloat(v[k]); if (!(x > 0 && x <= 50)) bad.add(k); else out[k] = x; }
        if (bad.size) { rerenderOverlays(); return; }
        M.saveSettings({ inc: out }); close(); render();
      },
      reset: () => { M.saveSettings({ inc: { ...UNIT_DEFAULTS[s.unit].inc } }); close(); render(); }
    }
  });
}
