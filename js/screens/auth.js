// Login (email + password, or a code by email), Code (6 digits), Set password, Blocked.
import { icon, esc, en, logoTile, toast } from '../ui.js';
import { go, render, confirm } from '../kit.js';
import { L } from '../i18n.js';
import { langSwitch } from '../ui.js';
import * as api from '../api.js';
import * as db from '../db.js';
import * as M from '../model.js';
import { afterLogin, logout } from '../app.js';
import { cleanEmail, validEmail, latinDigits, freshPendingCode, authErrorKind, emailTypoFix, RESEND_WAIT_MS, tooSoonToResend, pwOk, MIN_PW } from '../core.js';
import { pw, pwFields, setOnSaved, resetPw } from '../password.js';
export { validEmail };

const CFG = window.IRONLOG_CONFIG || {};
const st = { email: '', sending: false, code: '', verifying: false, error: '', resendAt: 0, demoCode: '', suggest: '',
  tab: 'in', pw: '', showPw: false, badLogin: false, signingIn: false, newPw: '', purpose: '' };
// Why the code was asked for: 'code' (sign in with a code), 'new' (new account, password typed already), 'forgot'.
const purpose = () => st.purpose || db.getMeta('pendingPurpose') || 'code';
let tick = null;

const errMsg = () => (typeof st.error === 'function' ? st.error() : st.error);
// What went wrong, in words the person can act on (feminine wording comes from L() when she picked أنثى).
function errText(e) {
  const k = authErrorKind(e);
  const ig = esc(CFG.INSTAGRAM_URL || 'https://instagram.com/ahmedgalal.fit');
  switch (k.kind) {
    case 'offline': return L('محتاج نت أول مرة بس عشان تدخل.. اتأكد إن النت شغال.', 'You need internet the first time only. Check your connection.');
    case 'wait': return L(`استنى ${en(k.seconds)} ثانية وبعدين اطلب الكود تاني.`, `Wait ${k.seconds} seconds, then ask for the code again.`);
    case 'busy': return L('ناس كتير بتطلب أكواد دلوقتي.. استنى ربع ساعة وجرب تاني.', 'Lots of people are asking for codes right now. Wait 15 minutes and try again.');
    case 'mail_down': return L('مش قادرين نبعت أكواد دلوقتي من كتر الضغط.. جرب تاني بعد ساعة.', 'We can\'t send codes right now because of high demand. Try again in an hour.')
      + ` <a class="footer-link" href="${ig}" target="_blank" rel="noopener">${L('مستعجل؟ كلّمنا على', 'In a hurry? Message us on')} ${en('Instagram')}</a>`;
    case 'bad_email': return L('الإيميل ده مش مظبوط.. اتأكد من الكتابة.', 'This email isn\'t valid. Check the spelling.');
    case 'bad_code': return L('الكود غلط أو خلص.. اتأكد منه أو اطلب كود جديد.', 'The code is wrong or expired. Check it or ask for a new one.');
    case 'bad_login': return L('الإيميل أو الباسورد مش مظبوط.', 'The email or password isn\'t right.');
    case 'closed': return L('الدخول واقف دلوقتي.. جرب تاني بعد شوية.', 'Sign-in is paused right now. Try again in a bit.');
    default: return L('حصلت مشكلة.. جرب تاني كمان شوية.', 'Something went wrong. Try again in a bit.') + (k.status ? ` <span class="muted3">${en('#' + k.status)}</span>` : '');
  }
}

// The email box, checked: typed, valid, and no mistyped provider (gamil.com). Returns the email or null.
function emailReady() {
  const email = cleanEmail(st.email);
  if (!email) { st.error = () => L('اكتب إيميلك الأول.', 'Type your email first.'); st.bad = true; render(); return null; }
  if (!validEmail(email)) { st.error = () => L('اكتب إيميلك صح، زي name@gmail.com', 'Type a valid email, like name@gmail.com'); st.bad = true; render(); return null; }
  st.bad = false;
  // gamil.com, gmail.con…: ask once before sending, since a code to a mistyped address never arrives.
  const fix = emailTypoFix(email);
  // A mistyped provider (gamil.com) never gets a code (his call): the box offers the fix, and pressing send
  // again shows an error until the email is fixed.
  if (fix) {
    const again = st.suggest === fix;
    st.email = email; st.suggest = fix;
    st.error = again ? () => L('الإيميل ده فيه غلطة.. دوس «أيوه، صلّحه» أو عدّل الإيميل.', 'This email has a typo. Tap «Yes, fix it» or edit the email.') : '';
    st.bad = again; render(); return null;
  }
  st.suggest = '';
  return email;
}

// Email + password: no code, no email sent.
async function signIn() {
  if (st.signingIn) return;
  st.lastAct = 'signIn';
  st.badLogin = false;
  const email = emailReady();
  if (!email) return;
  if (!st.pw) { st.error = () => L('اكتب الباسورد.', 'Type your password.'); render(); return; }
  st.signingIn = true; st.error = ''; render();
  try {
    await api.signInPassword(email, st.pw);
    st.email = email; st.pw = ''; st.showPw = false;
    db.setMeta('pendingEmail', null); db.setMeta('pendingAt', null); db.setMeta('pendingPurpose', null);
    st.signingIn = false;
    await afterLogin();
    return;
  } catch (e) {
    st.error = () => errText(e);
    st.badLogin = authErrorKind(e).kind === 'bad_login';
  }
  st.signingIn = false; render();
}

// New account: the password is typed now, the code only confirms the email (once), then the password is saved.
async function signUp() {
  st.lastAct = 'signUp';
  const email = emailReady();
  if (!email) return;
  if (!pwOk(st.newPw)) { st.error = () => L(`الباسورد لازم يبقى ${MIN_PW} حروف أو أرقام على الأقل.`, `The password needs at least ${MIN_PW} letters or numbers.`); render(); return; }
  st.purpose = 'new';
  return send(email);
}

async function send(checked) {
  if (st.sending) return;   // a quick double tap sends one code, not two
  const email = typeof checked === 'string' ? checked : emailReady();
  if (!email) return;
  if (!st.purpose) st.purpose = 'code';
  db.setMeta('pendingPurpose', st.purpose);
  // Back on the email screen with the same email a minute later: the code is on its way, don't send another.
  if (tooSoonToResend(email, db.getMeta('pendingEmail'), db.getMeta('pendingAt'))) {
    st.email = email; st.code = ''; st.error = '';
    st.resendAt = Math.max(st.resendAt, +db.getMeta('pendingAt') + RESEND_WAIT_MS);
    toast(L('الكود في الطريق.. ممكن ياخد لحد 3 دقايق', 'Your code is on its way. It can take up to 3 minutes'));
    go('/code');
    return;
  }
  st.sending = true; st.error = ''; render();
  try {
    const again = email === db.getMeta('pendingEmail') && freshPendingCode(email, db.getMeta('pendingAt'));
    const r = await api.sendCode(email);
    st.email = email; st.code = ''; st.resendAt = Date.now() + RESEND_WAIT_MS; st.demoCode = r.demoCode || '';
    db.setMeta('pendingEmail', email);
    db.setMeta('pendingAt', Date.now());
    if (again) toast(L('بعتنالك كود جديد.. اكتب اللي في آخر إيميل بس', 'We sent you a new code. Use the one in the latest email only'), 4000);
    go('/code');
  } catch (e) {
    // "Too many requests" for the email we already sent a code to: that code is still good,
    // so take them to the code screen instead of a dead end (the page may have reloaded meanwhile).
    if (rateLimited(e) && email === db.getMeta('pendingEmail')) {
      st.email = email; st.code = ''; st.error = ''; st.resendAt = Date.now() + RESEND_WAIT_MS;
      if (!freshPendingCode(email, db.getMeta('pendingAt'))) db.setMeta('pendingAt', Date.now());
      st.sending = false;
      toast(L('الكود اللي بعتناهولك قبل كده لسه شغال.. اكتبه هنا', 'The code we already sent you still works. Type it here'));
      go('/code');
      return;
    }
    st.error = () => errText(e);
  }
  st.sending = false; render();
}
const rateLimited = (e) => e && (e.status === 429 || /rate/i.test(String(e.code || '')) || /rate/i.test(String(e.message || '')));

const eyeBtn = (a, shown) => `<button class="eye" type="button" data-a="${a}" aria-label="${shown ? L('اخفي الباسورد', 'Hide password') : L('اظهر الباسورد', 'Show password')}">${icon(shown ? 'eyeOff' : 'eye', 20)}</button>`;
const newHint = () => { const ok = pwOk(st.newPw); return `<p class="xs mt8 pw-hint${ok ? ' ok' : ''}" id="new-hint">${ok ? icon('check', 14, 3) : ''}${L(`${MIN_PW} حروف أو أرقام على الأقل`, `At least ${MIN_PW} letters or numbers`)}</p>`; };

export const login = {
  enter() { st.error = ''; st.bad = false; st.badLogin = false; st.email = st.email || db.getMeta('pendingEmail') || ''; },
  render() {
    const inTab = st.tab !== 'new';
    const err = st.error ? `<p class="field-err" id="err-login" role="alert">${errMsg()}</p>` : '';
    const emailBox = `<label class="small bold muted mt16" for="login-email" style="display:block">${L('الإيميل', 'Email')}</label>
      <input id="login-email" class="mt8 ltr${st.bad ? ' invalid' : ''}" style="text-align:left" type="email" inputmode="email" name="username" autocomplete="username email" autocapitalize="off" spellcheck="false"
        placeholder="name@gmail.com" value="${esc(st.email)}" data-in="email" data-enter="${inTab ? 'pwFocus' : 'newFocus'}" data-keep="email"${st.error && st.bad ? ' aria-describedby="err-login"' : ''}${st.bad ? ' aria-invalid="true"' : ''}>
      ${st.bad ? err : ''}
      ${st.suggest ? `<div class="typo-fix mt8" role="alert"><div>${L('تقصد', 'Did you mean')} ${en(st.suggest)}${L('؟', '?')}</div>
        <div class="row gap8 mt8"><button class="btn btn-sm btn-outline" data-a="useFix">${L('أيوه، صلّحه', 'Yes, fix it')}</button></div></div>` : ''}`;
    const tabs = `<div class="seg mt20" role="tablist">
      <button class="${inTab ? 'on' : ''}" role="tab" aria-selected="${inTab}" data-a="tab" data-k="in">${L('عندي حساب', 'I have an account')}</button>
      <button class="${inTab ? '' : 'on'}" role="tab" aria-selected="${!inTab}" data-a="tab" data-k="new">${L('حساب جديد', 'New account')}</button></div>`;
    const body = inTab ? `
      <label class="small bold muted mt16" for="login-pw" style="display:block">${L('الباسورد', 'Password')}</label>
      <div class="pwf mt8"><input id="login-pw" class="ltr${st.badLogin ? ' invalid' : ''}" style="text-align:left" type="${st.showPw ? 'text' : 'password'}" name="password" autocomplete="current-password" autocapitalize="off" spellcheck="false"
        value="${esc(st.pw)}" data-in="pwLogin" data-keep="pwLogin" data-enter="signIn">${eyeBtn('eyeLogin', st.showPw)}</div>
      ${!st.bad ? err : ''}
      ${st.badLogin ? `<div class="hintbox mt8">${icon('info', 18)}<div>${L('لو عمرك ما عملت باسورد، ادخل بالكود مرة واحدة، وبعدها نطلب منك تعمل باسورد.', 'If you never made a password, sign in with a code once, then we\'ll ask you to make one.')}</div></div>` : ''}
      <div class="row" style="justify-content:flex-end"><button class="footer-link small forgot" data-a="forgot">${L('نسيت الباسورد؟', 'Forgot password?')}</button></div>
      <button class="btn btn-primary mt4" data-a="signIn" ${st.signingIn ? 'disabled' : ''}>${st.signingIn ? '<span class="spinner"></span>' : L('دخول', 'Log in')}</button>
      <div class="orline mt16"><span>${L('أو', 'or')}</span></div>
      <button class="btn btn-outline mt12" data-a="codeLogin" ${st.sending ? 'disabled' : ''}>${st.sending ? '<span class="spinner"></span>' : `${icon('mail', 19)}${L('الدخول بكود على الإيميل', 'Log in with an email code')}`}</button>
      <p class="xs muted3 center mt8">${L('لو لسه ما عملتش باسورد، أو نسيته', 'If you haven\'t made a password yet, or forgot it')}</p>` : `
      <label class="small bold muted mt16" for="new-pw" style="display:block">${L('اعمل باسورد', 'Make a password')}</label>
      <div class="pwf mt8"><input id="new-pw" class="ltr" style="text-align:left" type="${st.showPw ? 'text' : 'password'}" name="new-password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="72"
        value="${esc(st.newPw)}" data-in="pwNew" data-keep="pwNew" data-enter="signUp">${eyeBtn('eyeLogin', st.showPw)}</div>
      ${!st.bad && st.error ? err : newHint()}
      <button class="btn btn-primary mt20" data-a="signUp" ${st.sending ? 'disabled' : ''}>${st.sending ? '<span class="spinner"></span>' : L('اعمل حسابي', 'Create my account')}</button>
      <p class="small muted center mt12">${L('هنبعتلك كود مرة واحدة بس عشان نتأكد إن الإيميل ده بتاعك.', 'We\'ll email you a code once, just to confirm this email is yours.')}</p>`;
    return `<div class="screen">
      <div class="row" style="justify-content:flex-end;margin-top:8px">${langSwitch()}</div>
      <div class="col" style="align-items:center;margin-top:14px">${logoTile(64, true)}
        <div class="xbold" style="font-size:22px">Iron Log</div></div>
      ${api.TRIAL ? `<div class="demo-banner mt12">${L('نسخة تجربة: مش مربوطة بحسابك، وكل اللي هتعمله هنا بيفضل على الموبايل ده بس.', 'Trial copy: not linked to your account. Everything you do here stays on this phone.')}</div>
      <button class="btn btn-primary mt12" data-a="trial">${L('افتح النسخة التجريبية', 'Open the trial copy')}</button>` : api.DEMO ? `<div class="demo-banner mt12">${L('نسخة تجربة: الكود هيظهرلك على الشاشة، وبياناتك بتفضل على الموبايل ده بس.', 'Demo: the code shows on screen, and your data stays on this phone only.')}</div>` : ''}
      ${api.TRIAL ? '' : `${tabs}${emailBox}${body}`}
      ${api.TRIAL ? '' : `<div class="col gap12 mt24">
        <div class="feat"><span class="dot">${icon('cloud', 17)}</span>${L('تمارينك محفوظة أونلاين، ولو غيّرت موبايلك ترجع', 'Your workouts are saved online, and come back if you change phones')}</div>
        <div class="feat"><span class="dot">${icon('lock', 17)}</span>${L('محدش بيشوف تمارينك غيرك', 'Nobody sees your workouts but you')}</div>
      </div>
      <p class="muted3 xs center" style="margin-top:auto;padding-top:24px">${L('لما تدخل، انت موافق على', 'By logging in, you agree to the')} <a href="privacy.html" class="footer-link">${L('سياسة الخصوصية', 'privacy policy')}</a></p>`}
    </div>`;
  },
  actions: {
    email: (el) => {
      st.email = el.value;
      if (st.suggest) { st.suggest = ''; document.querySelector('.typo-fix')?.remove(); }
      if (st.bad && validEmail(cleanEmail(el.value))) { st.bad = false; st.error = ''; el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); document.getElementById('err-login')?.remove(); }
    },
    pwLogin: (el) => {
      st.pw = el.value;
      if (st.badLogin || (st.error && !st.bad)) { st.badLogin = false; st.error = ''; el.classList.remove('invalid'); document.getElementById('err-login')?.remove(); document.querySelector('.hintbox')?.remove(); }
    },
    pwNew: (el) => {
      st.newPw = el.value;
      if (st.error && !st.bad) { st.error = ''; document.getElementById('err-login')?.replaceWith(document.createElement('span')); }
      const h = document.getElementById('new-hint');
      if (h) h.outerHTML = newHint(); else if (!st.error) render();
    },
    pwFocus: () => document.getElementById('login-pw')?.focus(),
    newFocus: () => document.getElementById('new-pw')?.focus(),
    eyeLogin: () => { st.showPw = !st.showPw; render(); },
    tab: (el) => { st.tab = el.dataset.k === 'new' ? 'new' : 'in'; st.error = ''; st.bad = false; st.badLogin = false; st.suggest = ''; st.showPw = false; render(); },
    trial: async () => { api.startTrial(); await afterLogin(); },
    signIn,
    signUp,
    codeLogin: () => { st.purpose = 'code'; st.lastAct = 'code'; send(); },
    forgot: () => {
      if (!cleanEmail(st.email)) { st.error = () => L('اكتب إيميلك الأول، وهنبعتلك كود تعمل بيه باسورد جديد.', 'Type your email first, and we\'ll send a code to make a new password.'); st.bad = true; render(); document.getElementById('login-email')?.focus(); return; }
      st.purpose = 'forgot'; st.lastAct = 'forgot'; send();
    },
    send,
    useFix: () => { st.email = st.suggest; st.suggest = ''; st.error = ''; st.bad = false; (st.tab === 'new' ? signUp : st.lastAct === 'code' || st.lastAct === 'forgot' ? send : signIn)(); }
  }
};

async function verify() {
  if (st.code.length !== 6 || st.verifying) return;
  st.verifying = true; st.error = ''; render();
  try {
    await api.verifyCode(st.email, st.code);
    if (!db.getMeta('createdAt')) db.setMeta('createdAt', new Date().toISOString());
    const why = purpose();
    db.setMeta('pendingEmail', null);
    db.setMeta('pendingAt', null);
    db.setMeta('pendingPurpose', null);
    st.purpose = '';
    st.verifying = false;
    // New account: the password typed on the first screen is saved now. If that fails (or the page
    // reloaded and it's gone), the "make a password" screen asks for it instead.
    if (why === 'new' && pwOk(st.newPw)) {
      const p = st.newPw; st.newPw = '';
      try { await api.setPassword(p); await afterLogin(); return; } catch { /* asked again on the next screen */ }
    }
    st.newPw = '';
    if (why === 'forgot' || db.getMeta('hasPw') !== true) {
      db.setMeta('setPwKind', why === 'forgot' ? 'forgot' : 'offer');
      await afterLogin({ next: '/set-password' });
      return;
    }
    await afterLogin();
    return;
  } catch (e) { st.error = () => errText(e); st.code = ''; }
  st.verifying = false; render();
}

export const code = {
  enter() {
    st.email = st.email || db.getMeta('pendingEmail') || '';
    if (!st.email) { go('/login', true); return; }
    // Back after a reload: the 1-minute wait before "send it again" still counts from the last request.
    const at = +db.getMeta('pendingAt') || 0;
    if (freshPendingCode(st.email, at)) st.resendAt = Math.max(st.resendAt, at + RESEND_WAIT_MS);
    clearInterval(tick);
    tick = setInterval(() => { const el = document.getElementById('resend'); if (el) el.innerHTML = resendHTML(); }, 1000);
  },
  leave() { clearInterval(tick); },
  render() {
    const boxes = Array.from({ length: 6 }, (_, i) => `<div class="cb ${i === Math.min(st.code.length, 5) ? 'cur' : ''}">${esc(st.code[i] || '')}</div>`).join('');
    return `<div class="screen">
      <div class="topbar"><button class="btn-ghost row gap4" data-a="change">${icon('chevL', 18)}${L('غيّر الإيميل', 'Change email')}</button></div>
      <h1 class="h1 mt16">${purpose() === 'new' ? L('أكّد إيميلك', 'Confirm your email') : L('اكتب الكود', 'Enter the code')}</h1>
      <p class="muted2 mt8 big">${L('بعتنا كود من 6 أرقام على', 'We sent a 6-digit code to')} ${en(st.email)}</p>
      ${purpose() === 'new' ? `<p class="small muted mt4">${L('ده أول وآخر كود. بعد كده تدخل بالباسورد على طول.', 'This is the only code. After this you log in with your password.')}</p>`
        : purpose() === 'forgot' ? `<p class="small muted mt4">${L('وبعدها تعمل باسورد جديد.', 'Then you make a new password.')}</p>` : ''}
      ${sentAtHTML()}
      ${st.demoCode ? `<div class="demo-banner mt12">${L('نسخة تجربة: الكود هو', 'Demo: the code is')} ${en(st.demoCode)}</div>` : ''}
      <div class="code-boxes mt24">${boxes}
        <input class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6"
          value="${esc(st.code)}" data-in="code" data-keep="code" aria-label="${L('الكود', 'Code')}" autofocus></div>
      ${st.error ? `<p class="danger-t small mt12 center">${errMsg()}</p>` : ''}
      <button class="btn btn-primary mt20" data-a="verify" ${st.code.length !== 6 || st.verifying ? 'disabled' : ''}>${st.verifying ? '<span class="spinner"></span>' : purpose() === 'new' ? L('تأكيد', 'Confirm') : L('ادخل', 'Log in')}</button>
      <p class="center mt16 muted2" id="resend">${resendHTML()}</p>
      <p class="center muted3 small mt8">${L('الكود بيخلص بعد ساعة.', 'The code expires after an hour.')}</p>
    </div>`;
  },
  mount(root) { const i = root.querySelector('.code-input'); if (i && document.activeElement !== i) setTimeout(() => i.focus(), 50); },
  actions: {
    code: (el) => {
      const v = latinDigits(el.value).replace(/\D/g, '').slice(0, 6);
      if (el.value !== v) el.value = v;
      st.code = v;
      document.querySelectorAll('.code-boxes .cb').forEach((b, i) => { b.textContent = v[i] || ''; b.classList.toggle('cur', i === Math.min(v.length, 5)); });
      const btn = document.querySelector('[data-a="verify"]'); if (btn) btn.disabled = v.length !== 6;
      if (v.length === 6) verify();
    },
    verify,
    change: () => { st.code = ''; st.error = ''; db.setMeta('pendingAt', null); db.setMeta('pendingPurpose', null); st.purpose = ''; go('/login'); },
    resend: async () => {
      if (Date.now() < st.resendAt) return;
      const before = st.resendAt;
      st.resendAt = Date.now() + RESEND_WAIT_MS;   // blocks a second tap while this one is on its way
      try {
        const r = await api.sendCode(st.email);
        st.resendAt = Date.now() + RESEND_WAIT_MS; st.demoCode = r.demoCode || ''; st.error = '';
        db.setMeta('pendingAt', Date.now());
        toast(L('بعتنالك كود جديد.. اكتب اللي في آخر إيميل بس', 'We sent you a new code. Use the one in the latest email only'), 4000); render();
      } catch (e) { st.resendAt = before; st.error = () => errText(e); render(); }
    }
  }
};
// "Last code sent at 12:00 PM": so the person can match it with the newest email when more than one arrived.
function sentAtHTML() {
  const at = +db.getMeta('pendingAt') || 0;
  if (!freshPendingCode(st.email, at)) return '';
  const t = new Date(at), h = t.getHours() % 12 || 12, m = String(t.getMinutes()).padStart(2, '0');
  // The digits stay left-to-right; ص/م sits after them in the Arabic sentence.
  const time = `${en(`${h}:${m}`)} ${t.getHours() < 12 ? L('ص', 'AM') : L('م', 'PM')}`;
  return `<p class="small mt8 sent-at">${L('اكتب الكود اللي في الإيميل اللي وصلك الساعة', 'Type the code from the email sent at')} <b>${time}</b>${L('.', '.')}</p>`;
}
function resendHTML() {
  const left = Math.ceil((st.resendAt - Date.now()) / 1000);
  return left > 0
    ? `${L('مجاش؟ تقدر تطلبه تاني بعد', 'Didn\'t get it? You can ask again in')} ${en(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)}`
    : `${L('مجاش؟', 'Didn\'t get it?')} <button class="link" data-a="resend">${L('ابعته تاني', 'Send it again')}</button>`;
}

// After a code: "make a new password" (forgot) or "make a password for your account" (no password yet, can wait).
export const setPassword = {
  enter() {
    resetPw();
    setOnSaved(async () => { toast(L('حسابك متأمّن', 'Your account is secured')); leaveSetPw(); });
  },
  leave() { setOnSaved(null); },
  render() {
    const forgot = db.getMeta('setPwKind') === 'forgot';
    const email = api.session()?.user?.email || '';
    return `<div class="screen">
      <div class="badge-y mt16">${icon(forgot ? 'key' : 'shieldOk', 30)}</div>
      <h1 class="h1 mt16">${forgot ? L('اعمل باسورد جديد', 'Make a new password') : L('أمّن حسابك وادخل أسرع', 'Secure your account, log in faster')}</h1>
      <p class="muted2 mt8 big">${forgot ? L('اتأكدنا إنه انت. اكتب باسورد جديد، ومن المرة الجاية تدخل بيه.', 'We know it\'s you. Type a new password, and use it next time.')
        : L('اعمل باسورد لحسابك. لو خرجت أو غيّرت موبايلك تدخل في ثانية، وبياناتك تفضل في أمان.', 'Make a password for your account. If you log out or change phones, you\'re back in a second, and your data stays safe.')}</p>
      ${pwFields({ email })}
      <button class="btn btn-primary mt20" data-a="pwSave" ${pw.busy ? 'disabled' : ''}>${pw.busy ? '<span class="spinner"></span>' : L('احفظ وادخل', 'Save and continue')}</button>
      ${forgot ? '' : `<button class="btn ask-later" style="width:100%" data-a="later">${L('بعدين', 'Later')}</button>`}
    </div>`;
  },
  actions: { later: () => leaveSetPw() }
};
function leaveSetPw() {
  db.setMeta('setPwKind', null);
  go(M.settings().programChosen ? '/home' : '/welcome', true);
}

export const blocked = {
  render() {
    const ig = CFG.INSTAGRAM_URL || 'https://instagram.com/ahmedgalal.fit';
    return `<div class="screen" style="justify-content:center">
      <div class="col" style="align-items:center;text-align:center">
        <div class="badge" style="width:72px;height:72px;border-radius:20px">${icon('lock', 34)}</div>
        <h1 class="h1 mt16">${L('حسابك موقوف', 'Your account is paused')}</h1>
        <p class="muted2 mt8 big">${L('مش هتقدر تسجّل تمارين جديدة أو تزامن بياناتك دلوقتي.', 'You can\'t log new workouts or sync your data right now.')}</p>
        <p class="muted mt8">${L('تمارينك القديمة لسه محفوظة. لو شايف إن ده حصل بالغلط، كلّمنا وهنراجعه.', 'Your old workouts are still saved. If you think this is a mistake, message us and we\'ll check it.')}</p>
      </div>
      <a class="btn btn-primary mt24" href="${esc(ig)}" target="_blank" rel="noopener">${L('كلّمنا على', 'Message us on')} ${en('Instagram')}</a>
      <button class="btn btn-ghost mt8" data-a="other">${L('ادخل بإيميل تاني', 'Log in with another email')}</button>
    </div>`;
  },
  actions: {
    other: async () => {
      const ok = await confirm({ title: L('تدخل بإيميل تاني؟', 'Log in with another email?'), body: L('البيانات اللي على الموبايل ده هتتمسح منه.', 'The data on this phone will be removed from it.'), ok: L('أيوه، اخرج', 'Yes, log out'), danger: true });
      if (ok) logout(true);
    }
  }
};
