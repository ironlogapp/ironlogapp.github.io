// Login (email), Code (6 digits), Blocked.
import { icon, esc, en, logoTile, toast } from '../ui.js';
import { go, render, confirm } from '../kit.js';
import { L } from '../i18n.js';
import { langSwitch } from '../ui.js';
import * as api from '../api.js';
import * as db from '../db.js';
import { afterLogin, logout } from '../app.js';
import { cleanEmail, validEmail, latinDigits, freshPendingCode, authErrorKind, emailTypoFix, RESEND_WAIT_MS, tooSoonToResend } from '../core.js';
export { validEmail };

const CFG = window.IRONLOG_CONFIG || {};
const st = { email: '', sending: false, code: '', verifying: false, error: '', resendAt: 0, demoCode: '', suggest: '' };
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
    case 'closed': return L('الدخول واقف دلوقتي.. جرب تاني بعد شوية.', 'Sign-in is paused right now. Try again in a bit.');
    default: return L('حصلت مشكلة.. جرب تاني كمان شوية.', 'Something went wrong. Try again in a bit.') + (k.status ? ` <span class="muted3">${en('#' + k.status)}</span>` : '');
  }
}

async function send() {
  if (st.sending) return;   // a quick double tap sends one code, not two
  const email = cleanEmail(st.email);
  if (!email) { st.error = () => L('اكتب إيميلك الأول.', 'Type your email first.'); st.bad = true; render(); return; }
  if (!validEmail(email)) { st.error = () => L('اكتب إيميلك صح، زي name@gmail.com', 'Type a valid email, like name@gmail.com'); st.bad = true; render(); return; }
  st.bad = false;
  // gamil.com, gmail.con…: ask once before sending, since a code to a mistyped address never arrives.
  const fix = emailTypoFix(email);
  // A mistyped provider (gamil.com) never gets a code (his call): the box offers the fix, and pressing send
  // again shows an error until the email is fixed.
  if (fix) {
    const again = st.suggest === fix;
    st.email = email; st.suggest = fix;
    st.error = again ? () => L('الإيميل ده فيه غلطة.. دوس «أيوه، صلّحه» أو عدّل الإيميل.', 'This email has a typo. Tap «Yes, fix it» or edit the email.') : '';
    st.bad = again; render(); return;
  }
  st.suggest = '';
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

export const login = {
  enter() { st.error = ''; st.bad = false; st.email = st.email || db.getMeta('pendingEmail') || ''; },
  render() {
    return `<div class="screen">
      <div class="row" style="justify-content:flex-end;margin-top:8px">${langSwitch()}</div>
      <div class="col" style="align-items:center;margin-top:20px">${logoTile(64, true)}
        <div class="xbold" style="font-size:22px">Iron Log</div></div>
      <h1 class="h1 mt24">${L('ادخل بإيميلك', 'Log in with your email')}</h1>
      <p class="muted2 mt8 big">${L('مفيش باسورد. هنبعتلك كود من 6 أرقام على الإيميل وتدخل بيه.', 'No password. We email you a 6-digit code to log in.')}</p>
      ${api.DEMO ? `<div class="demo-banner mt12">${L('نسخة تجربة: الكود هيظهرلك على الشاشة، وبياناتك بتفضل على الموبايل ده بس.', 'Demo: the code shows on screen, and your data stays on this phone only.')}</div>` : ''}
      <label class="small bold muted mt20" for="login-email" style="display:block">${L('الإيميل', 'Email')}</label>
      <input id="login-email" class="mt8 ltr${st.bad ? ' invalid' : ''}" style="text-align:left" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"
        placeholder="name@gmail.com" value="${esc(st.email)}" data-in="email" data-enter="send" data-keep="email" autofocus${st.error ? ' aria-describedby="err-login"' : ''}${st.bad ? ' aria-invalid="true"' : ''}>
      ${st.error ? `<p class="field-err" id="err-login" role="alert">${errMsg()}</p>` : ''}
      ${st.suggest ? `<div class="typo-fix mt8" role="alert"><div>${L('تقصد', 'Did you mean')} ${en(st.suggest)}${L('؟', '?')}</div>
        <div class="row gap8 mt8"><button class="btn btn-sm btn-outline" data-a="useFix">${L('أيوه، صلّحه', 'Yes, fix it')}</button></div></div>` : ''}
      <button class="btn btn-primary mt12" data-a="send" ${st.sending ? 'disabled' : ''}>${st.sending ? '<span class="spinner"></span>' : L('ابعتلي الكود', 'Send me the code')}</button>
      <div class="col gap12 mt24">
        <div class="feat"><span class="dot">${icon('cloud', 17)}</span>${L('تمارينك محفوظة أونلاين، ولو غيّرت موبايلك ترجع', 'Your workouts are saved online, and come back if you change phones')}</div>
        <div class="feat"><span class="dot">${icon('phone', 17)}</span>${L('بيشتغل في الجيم من غير نت بعد أول دخول', 'Works at the gym without internet after the first login')}</div>
        <div class="feat"><span class="dot">${icon('lock', 17)}</span>${L('محدش بيشوف تمارينك غيرك', 'Nobody sees your workouts but you')}</div>
      </div>
      <p class="muted3 xs center" style="margin-top:auto;padding-top:24px">${L('لما تدخل، انت موافق على', 'By logging in, you agree to the')} <a href="privacy.html" class="footer-link">${L('سياسة الخصوصية', 'privacy policy')}</a></p>
    </div>`;
  },
  actions: {
    email: (el) => {
      st.email = el.value;
      if (st.suggest) { st.suggest = ''; document.querySelector('.typo-fix')?.remove(); }
      if (st.bad && validEmail(cleanEmail(el.value))) { st.bad = false; st.error = ''; el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); document.getElementById('err-login')?.remove(); }
    },
    send,
    useFix: () => { st.email = st.suggest; st.suggest = ''; st.error = ''; st.bad = false; send(); }
  }
};

async function verify() {
  if (st.code.length !== 6 || st.verifying) return;
  st.verifying = true; st.error = ''; render();
  try {
    await api.verifyCode(st.email, st.code);
    if (!db.getMeta('createdAt')) db.setMeta('createdAt', new Date().toISOString());
    db.setMeta('pendingEmail', null);
    db.setMeta('pendingAt', null);
    await afterLogin();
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
      <h1 class="h1 mt16">${L('اكتب الكود', 'Enter the code')}</h1>
      <p class="muted2 mt8 big">${L('بعتنا كود من 6 أرقام على', 'We sent a 6-digit code to')} ${en(st.email)}</p>
      ${sentAtHTML()}
      ${st.demoCode ? `<div class="demo-banner mt12">${L('نسخة تجربة: الكود هو', 'Demo: the code is')} ${en(st.demoCode)}</div>` : ''}
      <div class="code-boxes mt24">${boxes}
        <input class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6"
          value="${esc(st.code)}" data-in="code" data-keep="code" aria-label="${L('الكود', 'Code')}" autofocus></div>
      ${st.error ? `<p class="danger-t small mt12 center">${errMsg()}</p>` : ''}
      <button class="btn btn-primary mt20" data-a="verify" ${st.code.length !== 6 || st.verifying ? 'disabled' : ''}>${st.verifying ? '<span class="spinner"></span>' : L('ادخل', 'Log in')}</button>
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
    change: () => { st.code = ''; st.error = ''; db.setMeta('pendingAt', null); go('/login'); },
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
