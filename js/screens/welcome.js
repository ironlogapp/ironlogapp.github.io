// First run: what the app does, the language, then the onboarding questions (#/onboard).
import { icon, en, logoTile, langSwitch } from '../ui.js';
import { go } from '../kit.js';
import { L } from '../i18n.js';

export const welcome = {
  render() {
    return `<div class="screen">
      <div class="row between"><div class="logo">${logoTile()}<div class="col gap4" style="gap:2px"><span class="xbold" style="font-size:18px;line-height:1.1">Iron Log</span><span class="xs muted">${en('by @ahmedgalal.fit')}</span></div></div>
        ${langSwitch()}</div>
      <h1 class="mt24" style="font-size:32px;font-weight:800;line-height:1.25">${L('سجّل أوزانك.', 'Log your weights.')}<br><span class="accent">${L('واكسر رقمك كل مرة.', 'Beat your number every time.')}</span></h1>
      <p class="muted2 mt8 big">${L('البرنامج بيفتكر انت شلت كام المرة اللي فاتت، ويقولك تشيل كام النهارده.', 'The app remembers what you lifted last time and tells you what to lift today.')}</p>
      <div class="col gap8 mt16">
        <div class="feat"><span class="dot">${icon('check', 17, 2.6)}</span>${L('سجّل كل مجموعة بدوسة واحدة', 'Log every set with one tap')}</div>
        <div class="feat"><span class="dot">${icon('progress', 17)}</span>${L('اقتراح وزن النهارده على حسب آخر مرة', 'Today\'s weight, suggested from last time')}</div>
        <div class="feat"><span class="dot">${icon('trophy', 17)}</span>${L('أرقامك القياسية وكارت تشيّره', 'Your PRs and a card to share')}</div>
        <div class="feat"><span class="dot">${icon('calendar', 17)}</span>${L('برنامج مقترح ليك على حسب إجاباتك', 'A program suggested from your answers')}</div>
      </div>
      <p class="muted3 small mt24">${L('هنسألك كام سؤال سريع (حوالي دقيقة) عشان نقترح عليك برنامج يناسبك.', 'We\'ll ask a few quick questions (about a minute) to suggest a program that fits you.')}</p>
      <button class="btn btn-primary mt12" data-a="start">${L('يلا نبدأ', 'Let\'s start')}</button>
    </div>`;
  },
  actions: {
    start: () => go('/onboard')
  }
};
