// Iron Log — the password form (Dec 21): one box with a show/hide eye, used by the home card,
// the "make a new password" screen after a code, and Settings › Password. Nobody is ever signed out by it,
// and the emailed code keeps working for anyone who forgets.
import { icon, esc, toast } from './ui.js';
import { L } from './i18n.js';
import { render, globalAction } from './kit.js';
import * as api from './api.js';
import { pwOk, MIN_PW, authErrorKind } from './core.js';

// One form on screen at a time, so one state.
export const pw = { val: '', show: false, err: '', busy: false };
export const resetPw = () => { pw.val = ''; pw.show = false; pw.err = ''; pw.busy = false; };

export function pwErrText(e) {
  const k = authErrorKind(e);
  if (k.kind === 'offline') return L('محتاج نت عشان تحفظ الباسورد.', 'You need internet to save the password.');
  if (k.kind === 'weak_pw') return L(`الباسورد لازم يبقى ${MIN_PW} حروف أو أرقام على الأقل.`, `The password needs at least ${MIN_PW} letters or numbers.`);
  if (k.kind === 'reauth') return L('محتاجين تدخل بالكود مرة الأول.. اخرج وادخل تاني بالكود، وبعدها اعمل الباسورد.', 'Please sign in with a code once first, then make the password.');
  if (k.kind === 'wait' || k.kind === 'busy') return L('استنى دقيقة وجرب تاني.', 'Wait a minute and try again.');
  return L('محصلش حفظ.. جرب تاني كمان شوية.', 'It didn\'t save. Try again in a bit.') + (k.status ? ` <span class="muted3">${esc('#' + k.status)}</span>` : '');
}

// The email box is there (read-only) so the iPhone saves email + password together in the Keychain.
export function pwFields({ email = '', label = '', id = 'pw-new', small = false } = {}) {
  const h = small ? 'height:46px;' : '';
  const ok = pwOk(pw.val);
  const hint = pw.err
    ? `<p class="field-err" role="alert">${pw.err}</p>`
    : `<p class="xs mt8 pw-hint${ok ? ' ok' : ''}">${ok ? icon('check', 14, 3) : ''}${L(`${MIN_PW} حروف أو أرقام على الأقل`, `At least ${MIN_PW} letters or numbers`)}</p>`;
  return `${email ? `<input class="ltr pw-user mt12" style="${h}text-align:left" type="email" name="username" autocomplete="username" value="${esc(email)}" readonly tabindex="-1" aria-label="${L('الإيميل', 'Email')}">` : ''}
    ${label ? `<label class="small bold muted mt16" for="${id}" style="display:block">${label}</label>` : ''}
    <div class="pwf mt8"><input id="${id}" class="ltr${pw.err ? ' invalid' : ''}" style="${h}text-align:left" type="${pw.show ? 'text' : 'password'}" name="new-password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="72"
      placeholder="${L('اعمل باسورد', 'Make a password')}" value="${esc(pw.val)}" data-in="pwIn" data-keep="pw" data-enter="pwSave"${pw.err ? ' aria-invalid="true"' : ''}>
      <button class="eye" type="button" data-a="pwEye" aria-label="${pw.show ? L('اخفي الباسورد', 'Hide password') : L('اظهر الباسورد', 'Show password')}">${icon(pw.show ? 'eyeOff' : 'eye', 20)}</button></div>
    ${hint}`;
}

// What to do once the password is saved: set by whoever shows the form.
let onSaved = null;
export const setOnSaved = (fn) => { onSaved = fn; };

export async function savePw() {
  if (pw.busy) return;
  if (!pwOk(pw.val)) { pw.err = L(`الباسورد لازم يبقى ${MIN_PW} حروف أو أرقام على الأقل.`, `The password needs at least ${MIN_PW} letters or numbers.`); render(); return; }
  pw.busy = true; pw.err = ''; render();
  try {
    await api.setPassword(pw.val);
    pw.busy = false;
    const fn = onSaved; resetPw();
    if (fn) await fn(); else { toast(L('حسابك متأمّن', 'Your account is secured')); render(); }
  } catch (e) { pw.busy = false; pw.err = pwErrText(e); render(); }
}

globalAction('pwIn', (el) => {
  pw.val = el.value;
  const hint = document.querySelector('.pw-hint');
  if (pw.err) { pw.err = ''; render(); return; }
  if (hint) { const ok = pwOk(pw.val); hint.classList.toggle('ok', ok); hint.innerHTML = (ok ? icon('check', 14, 3) : '') + L(`${MIN_PW} حروف أو أرقام على الأقل`, `At least ${MIN_PW} letters or numbers`); }
});
globalAction('pwEye', () => { pw.show = !pw.show; render(); });
globalAction('pwSave', () => savePw());
