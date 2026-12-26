import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as P from '../js/push-core.js';
import { encrypt, vapidKeys, vapidHeader, sendPush } from '../scripts/webpush.mjs';
import { run } from '../scripts/send-push.mjs';

const B = (s) => Buffer.from(P.b64uToBytes(s));
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();

// Decrypts like a phone would (RFC 8291 receiver side).
function decrypt(body, uaPrivB64u, authB64u) {
  const salt = body.subarray(0, 16), idlen = body[20], asPublic = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.setPrivateKey(B(uaPrivB64u));
  const uaPublic = ecdh.getPublicKey();
  const prkKey = hmac(B(authB64u), ecdh.computeSecret(asPublic));
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.equal(out[out.length - 1], 2, 'last-record delimiter');
  return out.subarray(0, -1).toString();
}

function newSub(endpoint = 'https://fcm.googleapis.com/fcm/send/abcdefghijkl') {
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  return { endpoint, p256dh: P.bytesToB64u(e.getPublicKey()), auth: P.bytesToB64u(crypto.randomBytes(16)), priv: P.bytesToB64u(e.getPrivateKey()) };
}
function newVapid() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const j = privateKey.export({ format: 'jwk' }); const pj = publicKey.export({ format: 'jwk' });
  return { pub: P.bytesToB64u(Buffer.concat([Buffer.from([4]), B(pj.x), B(pj.y)])), priv: j.d };
}

test('RFC 8291 Appendix A: exact encrypted body', () => {
  const body = encrypt('When I grow up, I want to be a watermelon',
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    'BTBZMqHH6r4Tts7J_aSIgg',
    { salt: B('DGv6ra1nlYgDCS1FRnbzlw'), asKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' });
  assert.equal(P.bytesToB64u(body),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  assert.equal(decrypt(body, 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94', 'BTBZMqHH6r4Tts7J_aSIgg'), 'When I grow up, I want to be a watermelon');
});

test('encrypt round trip with Arabic text and random keys', () => {
  const s = newSub();
  const msg = JSON.stringify(P.buildMessage('weekly', { workouts: 3, sets: 40, prs: 2 }, { fem: true }));
  assert.equal(decrypt(encrypt(msg, s.p256dh, s.auth), s.priv, s.auth), msg);
  assert.throws(() => encrypt('x', 'AAAA', s.auth));
});

test('VAPID: header verifies with the public key; mismatched pair is refused', () => {
  const v = newVapid();
  const keys = vapidKeys(v.pub, v.priv);
  const h = vapidHeader('https://web.push.apple.com/abc123xyz', keys, 'https://ironlogapp.github.io', Date.parse('2026-12-18T10:00:00Z'));
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
  assert.ok(m);
  assert.equal(m[4], v.pub);
  const claims = JSON.parse(B(m[2]).toString());
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.equal(claims.sub, 'https://ironlogapp.github.io');
  assert.equal(claims.exp, Date.parse('2026-12-18T22:00:00Z') / 1000);
  const pubKey = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: P.bytesToB64u(B(v.pub).subarray(1, 33)), y: P.bytesToB64u(B(v.pub).subarray(33)) }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key: pubKey, dsaEncoding: 'ieee-p1363' }, B(m[3])));
  assert.throws(() => vapidKeys(newVapid().pub, v.priv), /do not match/);
  assert.throws(() => vapidKeys('abc', v.priv));
  assert.ok(P.okPublicKey(v.pub));
  assert.ok(!P.okPublicKey('abc'));
});

test('endpoint allowlist', () => {
  for (const ok of ['https://fcm.googleapis.com/fcm/send/abcdefghij', 'https://web.push.apple.com/QWERTYuiop123', 'https://updates.push.services.mozilla.com/wpush/v2/abcdefgh', 'https://wns2-par02p.notify.windows.com/w/?token=abcdef']) assert.ok(P.okEndpoint(ok), ok);
  for (const bad of ['http://fcm.googleapis.com/fcm/send/abcdefghij', 'https://evil.com/abcdefghijk', 'https://fcm.googleapis.com.evil.com/abcdefghij', 'https://web.push.apple.com/a b c d e f g h', 'https://localhost/abcdefghijk', 42, null]) assert.ok(!P.okEndpoint(bad), String(bad));
});

test('defaultDays / cleanPrefs', () => {
  assert.deepEqual(P.defaultDays(3), [6, 1, 3]);
  assert.equal(P.defaultDays(7).length, 7);
  assert.deepEqual(P.defaultDays(0), [6, 1, 3]);     // unknown → 3 a week
  assert.deepEqual(P.defaultDays(1), [6]);
  assert.deepEqual(P.defaultDays(99).length, 7);
  const c = P.cleanPrefs({ remind: 'yes', days: [1, 1, 9, -1, 3, 2.5], hour: 25, pr: false, lang: 'fr', fem: 'true', tz: '../../etc' });
  assert.deepEqual(c, { remind: true, days: [1, 3], hour: 17, pr: false, weekly: true, lang: 'ar', fem: false, tz: 'Asia/Riyadh' });
  const c2 = P.cleanPrefs({ lang: 'en', fem: true, tz: 'America/Argentina/Buenos_Aires', hour: 6 });
  assert.equal(c2.lang, 'en'); assert.equal(c2.fem, true); assert.equal(c2.tz, 'America/Argentina/Buenos_Aires'); assert.equal(c2.hour, 6);
});

// 2026-12-17 is a Thursday, 2026-12-18 a Friday.
const RIY = (iso) => Date.parse(iso + '+03:00');
const prog = { id: 'p1', days: [{ id: 'a', name: 'Upper' }, { id: 'b', name: 'Lower' }] };
const base = (o = {}) => ({ prefs: { remind: true, days: [4], hour: 17, weekly: true, tz: 'Asia/Riyadh' }, last_remind: null, last_weekly: null, recent: [], last_finished_at: null, program: prog, ...o });

test('decide: reminder on the chosen day and hour, in the user\'s own time zone', () => {
  assert.deepEqual(P.decide(base(), RIY('2026-12-17T16:59')), []);
  const r = P.decide(base(), RIY('2026-12-17T17:07'));
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], { kind: 'remind', data: { dayName: 'Upper', v: P.variantOf('remind', '2026-12-17', [4]) }, day: '2026-12-17' });
  assert.equal(P.decide(base(), RIY('2026-12-17T19:59')).length, 1);     // late run still sends
  assert.equal(P.decide(base(), RIY('2026-12-17T20:00')).length, 0);     // window closed
  assert.deepEqual(P.decide(base(), RIY('2026-12-16T17:07')), [{ kind: 'rest', data: { v: P.variantOf('rest', '2026-12-16', [4]) }, day: '2026-12-16' }]);   // not a chosen day: rest-day message
  assert.equal(P.decide(base({ last_remind: '2026-12-16' }), RIY('2026-12-16T18:07')).length, 0);   // one of the two per day
  assert.equal(P.decide(base({ recent: [{ started_at: '2026-12-16T05:00:00Z' }] }), RIY('2026-12-16T17:07')).length, 0);   // trained on a rest day: nothing
  assert.equal(P.decide(base({ last_remind: '2026-12-17' }), RIY('2026-12-17T18:07')).length, 0);   // already sent
  assert.equal(P.decide(base({ prefs: { remind: false, days: [4], hour: 17 } }), RIY('2026-12-17T17:07')).length, 0);
  // Cairo is UTC+2: 17:07 Riyadh = 16:07 Cairo, too early; 18:07 Riyadh = 17:07 Cairo.
  const cairo = base({ prefs: { days: [4], hour: 17, tz: 'Africa/Cairo' } });
  assert.equal(P.decide(cairo, RIY('2026-12-17T17:07')).length, 0);
  assert.equal(P.decide(cairo, RIY('2026-12-17T18:07')).length, 1);
});

test('decide: no reminder if they already trained today; next day name follows the last workout', () => {
  const trained = base({ recent: [{ started_at: '2026-12-17T06:00:00Z', finished_at: '2026-12-17T07:00:00Z', day_id: 'a', program_id: 'p1' }] });
  assert.equal(P.decide(trained, RIY('2026-12-17T17:07')).length, 0);
  const yesterday = base({ recent: [{ started_at: '2026-12-16T06:00:00Z', finished_at: '2026-12-16T07:00:00Z', day_id: 'a', program_id: 'p1' }] });
  assert.equal(P.decide(yesterday, RIY('2026-12-17T17:07'))[0].data.dayName, 'Lower');
  assert.equal(P.nextDayName(prog, [{ started_at: '2026-12-16T06:00:00Z', finished_at: 'x', day_id: 'b', program_id: 'p1' }]), 'Upper');
  assert.equal(P.nextDayName(null, []), '');
  assert.equal(P.nextDayName({ id: 'p', days: [{ id: 'a', name: '<b>Push</b>' }] }, []), 'bPush/b');
});

test('decide: weekly summary on Friday 8 PM, Saturday to Friday, once', () => {
  const w = (d) => ({ started_at: d + 'T10:00:00Z', finished_at: d + 'T11:00:00Z', sets: 10, prs: 1, day_id: 'a', program_id: 'p1' });
  const s = base({ prefs: { remind: false, weekly: true }, recent: [w('2026-12-18'), w('2026-12-19'), w('2026-12-22'), w('2026-12-25')] });
  assert.equal(P.decide(s, RIY('2026-12-25T19:59')).length, 0);
  const r = P.decide(s, RIY('2026-12-25T20:07'));
  assert.deepEqual(r, [{ kind: 'weekly', data: { workouts: 3, sets: 30, prs: 3 }, day: '2026-12-25' }]);    // Dec 18 was last week
  assert.equal(P.decide({ ...s, last_weekly: '2026-12-25' }, RIY('2026-12-25T21:00')).length, 0);
  assert.equal(P.decide(s, RIY('2026-12-24T20:07')).length, 0);
  // Nothing this week: nudge only for someone active in the last 30 days.
  const idle = base({ prefs: { remind: false }, recent: [] });
  assert.equal(P.decide(idle, RIY('2026-12-25T20:07')).length, 0);
  assert.equal(P.decide({ ...idle, last_finished_at: '2026-12-08T10:00:00Z' }, RIY('2026-12-25T20:07'))[0].data.workouts, 0);
  assert.equal(P.decide({ ...idle, last_finished_at: '2026-10-08T10:00:00Z' }, RIY('2026-12-25T20:07')).length, 0);
  assert.equal(P.decide(base({ prefs: { remind: false, weekly: false }, recent: [w('2026-12-22')] }), RIY('2026-12-25T20:07')).length, 0);
});

test('decide: no weekly summary on launch day (Dec 18 2026)', () => {
  const s = base({ prefs: { remind: false, weekly: true }, recent: [{ started_at: '2026-12-18T07:00:00Z', finished_at: '2026-12-18T08:00:00Z', sets: 5 }] });
  for (const t of ['2026-12-18T20:07', '2026-12-18T21:07', '2026-12-18T22:07']) assert.equal(P.decide(s, RIY(t)).length, 0);
});

test('announcements: the right one at the right time, words by gender and language', () => {
  const U = (iso) => Date.parse(iso);
  assert.equal(P.dueAnnouncement(U('2026-12-18T08:59:00Z')), null);
  assert.equal(P.dueAnnouncement(U('2026-12-18T09:20:00Z')), null); // both already went out
  assert.equal(P.dueAnnouncement(U('2026-12-18T11:30:00Z')), null); // a second press sends nothing
  const fresh = P.ANNOUNCEMENTS.map(({ sent, ...a }) => a);
  assert.equal(P.dueAnnouncement(U('2026-12-18T09:20:00Z'), fresh).id, 'jumuah-kahf-2026-12-18');
  assert.equal(P.dueAnnouncement(U('2026-12-18T11:30:00Z'), fresh).id, 'jumuah-salawat-2026-12-18');
  assert.equal(P.dueAnnouncement(U('2026-12-18T13:59:00Z')), null);
  assert.equal(P.dueAnnouncement(U('2026-12-18T14:03:00Z')), null); // went out
  assert.equal(P.dueAnnouncement(U('2026-12-18T14:03:00Z'), fresh).id, 'jumuah-dua-2026-12-18');
  assert.equal(P.dueAnnouncement(U('2026-12-18T17:01:00Z')), null);
  const d = (o) => P.buildMessage('announce', { id: 'jumuah-dua-2026-12-18' }, o);
  assert.equal(d().body, 'متنساش تدعي قبل المغرب، الدعاء في آخر ساعة من يوم الجمعة مستجاب.');
  assert.match(d({ fem: true }).body, /^متنسيش تدعي قبل المغرب/);
  assert.match(d({ lang: 'en' }).body, /Maghrib/);
  const k = (o) => P.buildMessage('announce', { id: 'jumuah-kahf-2026-12-18' }, o);
  assert.equal(k().body, 'متنساش تقرأ سورة الكهف النهارده.');
  assert.equal(k({ fem: true }).body, 'متنسيش تقري سورة الكهف النهارده.');
  assert.match(k({ lang: 'en' }).body, /Al-Kahf/);
  assert.match(P.buildMessage('announce', { id: 'jumuah-salawat-2026-12-18' }, { fem: true }).body, /متنسيش تصلي على النبي ﷺ/);
  assert.equal(P.buildMessage('announce', { id: 'nope' }), null);
  for (const a of P.ANNOUNCEMENTS) assert.ok(Number.isFinite(Date.parse(a.at)) && a.ar.title && a.ar.m && a.ar.f && a.en.title && a.en.body);
});

test('sender: announce mode goes to everyone, once, nothing marked; outside its time sends nothing', async () => {
  const v = newVapid();
  const a = newSub(), b = newSub('https://fcm.googleapis.com/fcm/send/zzzzzzzzzzzz');
  const subs = [{ ...a, is_admin: true, prefs: { fem: true } }, { ...b, is_admin: false, prefs: { lang: 'en' } }];
  let w = fakeWorld(subs);
  const res = await run({ url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', pub: v.pub, priv: v.priv, mode: 'announce', now: Date.parse('2026-12-18T11:10:00Z'), announcements: P.ANNOUNCEMENTS.map(({ sent, ...a }) => a), fetchFn: w.fetchFn, log: () => {} });
  assert.equal(res.sent, 2);
  const byUrl = Object.fromEntries(w.pushes.map((p) => [p.url, p]));
  assert.match(JSON.parse(decrypt(byUrl[a.endpoint].opt.body, a.priv, a.auth)).body, /متنسيش تصلي على النبي/);
  assert.match(JSON.parse(decrypt(byUrl[b.endpoint].opt.body, b.priv, b.auth)).body, /blessings on the Prophet/);
  assert.ok(!w.calls.some((x) => x.fn === 'push_mark'));
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_log_add').args.items, [{ kind: 'announce', label: 'jumuah-salawat-2026-12-18', sent: 2, failed: 0, gone: 0, men: 1, women: 1 }]);
  w = fakeWorld(subs);
  const logs = [];
  const none = await run({ url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', pub: v.pub, priv: v.priv, mode: 'announce', now: Date.parse('2026-12-20T09:10:00Z'), fetchFn: w.fetchFn, log: (m) => logs.push(m) });
  assert.equal(none.sent, 0); assert.equal(w.pushes.length, 0); assert.match(logs.join(' '), /no message is due/);
});

test('buildMessage: Arabic masculine/feminine, English, counting', () => {
  const m = P.buildMessage('remind', { dayName: 'Upper' });
  assert.equal(m.title, 'النهارده يوم تمرين 💪');
  assert.equal(m.body, 'متنساش تمرين Upper النهارده بعد ما تخلص شغلك أو دراستك 💪 جسمك ونفسيتك هيشكروك بعدين.');
  const f = P.buildMessage('remind', { dayName: 'Upper' }, { fem: true });
  assert.equal(f.body, 'متنسيش تمرين Upper النهارده بعد ما تخلصي شغلك أو دراستك 💪 جسمك ونفسيتك هيشكروكي بعدين.');
  assert.match(P.buildMessage('remind', {}).body, /^متنساش تمرينك النهارده/);
  assert.equal(P.buildMessage('remind', { dayName: 'Upper', any: true }).title, 'وقت التمرين 💪');
  assert.match(P.buildMessage('remind', {}, { lang: 'en' }).body, /Don't forget your workout today/);
  const r = P.buildMessage('rest', {});
  assert.equal(r.title, 'النهارده يوم راحة 🤍'); assert.equal(r.body, 'العضلات بتكبر وانت مرتاح، فاستمتع بيه، انت تستاهل.');
  assert.equal(P.buildMessage('rest', {}, { fem: true }).body, 'العضلات بتكبر وانتي مرتاحة، فاستمتعي بيه، انتي تستاهلي.');
  assert.match(P.buildMessage('rest', {}, { lang: 'en' }).title, /Rest day/);
  assert.match(P.buildMessage('weekly', { workouts: 2, sets: 1, prs: 0 }).body, /اتمرنت مرتين · مجموعة واحدة\./);
  assert.match(P.buildMessage('weekly', { workouts: 4, sets: 11, prs: 2 }, { fem: true }).body, /اتمرنتي 4 مرات · 11 مجموعة · رقمين قياسيين جداد/);
  assert.equal(P.buildMessage('weekly', { workouts: 1, sets: 5, prs: 1 }, { lang: 'en' }).body, '1 workout · 5 sets · 1 new PR. A new week starts tomorrow, keep going!');
  assert.match(P.buildMessage('weekly', { workouts: 0 }, { fem: true }).body, /تبدئي/);
  assert.match(P.buildMessage('pr', { count: 1, exName: 'Bench' }).body, /^كسرت رقمك في Bench/);
  assert.match(P.buildMessage('pr', { count: 3, exName: 'Bench' }, { fem: true }).body, /^كسرتي 3 أرقام/);
  assert.match(P.buildMessage('test', {}, { fem: true }).body, /جاهزة/);
  assert.notEqual(P.buildMessage('test').title, 'Iron Log');
  assert.notEqual(P.buildMessage('test', {}, { lang: 'en' }).title, 'Iron Log');
  assert.equal(P.buildMessage('nope'), null);
  for (const k of ['remind', 'weekly', 'pr', 'test']) for (const lang of ['ar', 'en']) {
    const x = P.buildMessage(k, { workouts: 1, sets: 1, count: 1 }, { lang });
    assert.ok(x.title && x.body && /^#\/[a-z-]+$/.test(x.url));
  }
});

// A fake Supabase + push service.
function fakeWorld(subs, statusFor = () => 201) {
  const calls = [], pushes = [];
  const fetchFn = async (url, opt) => {
    if (url.includes('/rest/v1/rpc/')) {
      const fn = url.split('/rpc/')[1];
      calls.push({ fn, args: JSON.parse(opt.body), headers: opt.headers });
      const body = fn === 'push_targets' ? JSON.stringify(subs) : fn === 'push_test_targets' && fakeWorld.tests ? JSON.stringify(fakeWorld.tests) : '';
      return { ok: true, status: 200, text: async () => body };
    }
    pushes.push({ url, opt });
    return { status: statusFor(url) };
  };
  return { calls, pushes, fetchFn };
}

test('sender: sends what is due, marks it, drops gone phones, logs counts only', async () => {
  const v = newVapid();
  const a = newSub('https://fcm.googleapis.com/fcm/send/aaaaaaaaaaaa');
  const b = newSub('https://web.push.apple.com/bbbbbbbbbbbb');
  const c = newSub('https://fcm.googleapis.com/fcm/send/cccccccccccc');
  const mk = (s, o) => ({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, user_id: 'u-secret', is_admin: false, ...base(o) });
  const subs = [mk(a), mk(b, { prefs: { days: [4], hour: 17, lang: 'en', fem: true } }), mk(c, { prefs: { days: [1], remind: false } })];
  const w = fakeWorld(subs, (u) => (u.includes('bbbb') ? 410 : 201));
  const logs = [];
  const res = await run({ url: 'https://x.supabase.co/', serviceKey: 'sb_secret_abc', pub: v.pub, priv: v.priv, subject: 'https://ironlogapp.github.io', now: RIY('2026-12-17T17:07'), fetchFn: w.fetchFn, log: (m) => logs.push(m) });
  assert.deepEqual(res, { subscriptions: 3, due: 2, sent: 1, gone: 1, failed: 0 });
  assert.equal(w.pushes.length, 2);
  const sent = w.pushes.find((p) => p.url === a.endpoint);
  assert.match(sent.opt.headers.Authorization, /^vapid t=/);
  assert.equal(sent.opt.headers['Content-Encoding'], 'aes128gcm');
  const payload = JSON.parse(decrypt(sent.opt.body, a.priv, a.auth));
  assert.equal(payload.title, P.REMINDERS[P.variantOf('remind', '2026-12-17', [4])].t); assert.equal(payload.tag, 'remind');
  assert.deepEqual(w.calls.map((x) => x.fn).sort(), ['push_drop', 'push_log_add', 'push_mark', 'push_targets', 'push_test_targets']);
  const saved = w.calls.find((x) => x.fn === 'push_log_add').args;
  assert.deepEqual(saved, { items: [{ kind: 'remind', label: null, sent: 1, failed: 0, gone: 1, men: 1, women: 0 }] });
  assert.ok(!JSON.stringify(saved).includes('http'), 'admin numbers carry no phone addresses');
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_mark').args, { ep: a.endpoint, kind: 'remind', day: '2026-12-17' });
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_drop').args, { ep: b.endpoint });
  assert.equal(w.calls[0].headers.apikey, 'sb_secret_abc');
  assert.equal(w.calls[0].headers.Authorization, undefined);
  assert.ok(w.calls[0].url === undefined);
  const all = logs.join('\n');
  for (const secret of ['aaaa', 'bbbb', 'u-secret', 'sb_secret', v.priv]) assert.ok(!all.includes(secret), 'log leaks ' + secret);
});

test('sender: test mode goes to admins only; old JWT key sends Bearer; missing setup does nothing', async () => {
  const v = newVapid();
  const a = newSub(), b = newSub('https://fcm.googleapis.com/fcm/send/zzzzzzzzzzzz');
  const subs = [{ ...a, is_admin: true, prefs: { fem: true } }, { ...b, is_admin: false, prefs: {} }];
  const w = fakeWorld(subs);
  const res = await run({ url: 'https://x.supabase.co', serviceKey: 'eyJabc', pub: v.pub, priv: v.priv, mode: 'test', now: RIY('2026-12-17T03:00'), fetchFn: w.fetchFn, log: () => {} });
  assert.equal(res.sent, 1); assert.equal(w.pushes[0].url, a.endpoint);
  assert.match(JSON.parse(decrypt(w.pushes[0].opt.body, a.priv, a.auth)).body, /جاهزة/);
  assert.ok(!w.calls.some((x) => x.fn === 'push_mark'));
  assert.equal(w.calls[0].headers.Authorization, 'Bearer eyJabc');
  const logs = [];
  assert.deepEqual(await run({ url: '', serviceKey: '', pub: '', priv: '', log: (m) => logs.push(m), fetchFn: () => { throw new Error('no'); } }), { skipped: true });
  assert.match(logs[0], /not set up/);
});

test('sendPush: refuses endpoints outside the allowlist without a request; network error is not "gone"', async () => {
  const keys = vapidKeys(...Object.values(newVapid()));
  let hit = false;
  const s = newSub('https://evil.example.com/abcdefghijk');
  assert.deepEqual(await sendPush(s, { title: 'x' }, keys, 'https://a.b', { fetchFn: async () => { hit = true; } }), { ok: false, gone: true, status: 0 });
  assert.equal(hit, false);
  const r = await sendPush(newSub(), { title: 'x' }, keys, 'https://a.b', { fetchFn: async () => { throw new Error('down'); } });
  assert.equal(r.ok, false); assert.equal(r.gone, false);
});

test('sendPush asks for delivery right away (Urgency high), so a locked iPhone shows it without opening the app', async () => {
  const keys = vapidKeys(...Object.values(newVapid()));
  let headers = null;
  await sendPush(newSub(), { title: 'x' }, keys, 'https://a.b', { fetchFn: async (u, o) => { headers = o.headers; return { status: 201 }; } });
  assert.equal(headers.Urgency, 'high');
});

test('home card: shows only to people who can still turn notifications on', () => {
  assert.equal(P.nudgeKind('off', false), 'enable');
  assert.equal(P.nudgeKind('ios-install', false), 'install');
  for (const st of ['on', 'denied', 'unsupported', 'unconfigured']) assert.equal(P.nudgeKind(st, false), null, st);
  assert.equal(P.nudgeKind('off', true), null);
  assert.equal(P.nudgeKind('ios-install', true), null);
});

test('announcements marked sent never go out again', () => {
  const list = [{ id: 'a', at: '2026-12-18T09:02:00Z', sent: true }, { id: 'b', at: '2026-12-18T11:02:00Z' }];
  assert.equal(P.dueAnnouncement(Date.parse('2026-12-18T09:50:00Z'), list), null);
  assert.equal(P.dueAnnouncement(Date.parse('2026-12-18T11:10:00Z'), list)?.id, 'b');
  assert.equal(P.dueAnnouncement(Date.parse('2026-12-18T09:50:00Z'))?.id ?? null, null);
});

test('sender: still sends when the admin numbers table is not set up yet', async () => {
  const v = newVapid();
  const a = newSub();
  const subs = [{ ...a, is_admin: true, prefs: {} }];
  const w = fakeWorld(subs);
  const fetchFn = async (url, opt) => (url.endsWith('/push_log_add') ? { ok: false, status: 404, text: async () => 'not found' } : w.fetchFn(url, opt));
  const logs = [];
  const res = await run({ url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', pub: v.pub, priv: v.priv, mode: 'test', now: Date.now(), fetchFn, log: (m) => logs.push(m) });
  assert.equal(res.sent, 1);
  assert.match(logs.join(' '), /admin-stats\.sql/);
});

test('sender: nothing due means no admin numbers row', async () => {
  const v = newVapid();
  const w = fakeWorld([]);
  await run({ url: 'https://x.supabase.co', serviceKey: 'sb_secret_x', pub: v.pub, priv: v.priv, mode: 'scheduled', now: Date.now(), fetchFn: w.fetchFn, log: () => {} });
  assert.ok(!w.calls.some((x) => x.fn === 'push_log_add'));
});

test('home card: ✕ hides it for a week, it comes back 3 times at most', () => {
  const t0 = Date.parse('2026-12-18T12:00:00Z'), day = 864e5;
  assert.equal(P.nudgeIsHidden(null, t0), false);
  let m = P.nudgeHidePress(null, t0);
  assert.deepEqual(m, { count: 1, at: t0 });
  assert.equal(P.nudgeIsHidden(m, t0 + 6 * day), true);
  assert.equal(P.nudgeIsHidden(m, t0 + 7 * day), false);
  m = P.nudgeHidePress(m, t0 + 7 * day); assert.equal(P.nudgeIsHidden(m, t0 + 13 * day), true); assert.equal(P.nudgeIsHidden(m, t0 + 14 * day), false);
  m = P.nudgeHidePress(m, t0 + 14 * day); assert.equal(P.nudgeIsHidden(m, t0 + 21 * day), false);
  m = P.nudgeHidePress(m, t0 + 21 * day);
  assert.equal(m.count, 4);
  assert.equal(P.nudgeIsHidden(m, t0 + 400 * day), true, 'after the 3rd return, ✕ hides it for good');
  // Someone who pressed ✕ before this change: counts as one press, back a week later.
  const old = { hidden: true, at: t0 };
  assert.equal(P.nudgeIsHidden(old, t0 + 3 * day), true);
  assert.equal(P.nudgeIsHidden(old, t0 + 8 * day), false);
  assert.equal(P.nudgeHidePress(old, t0 + 8 * day).count, 2);
  assert.equal(P.nudgeIsHidden({ count: 1 }, t0), true, 'a broken date keeps it hidden, never nags');
});

test('after a workout: asks after the first one, once more 3 workouts later, then never', () => {
  assert.equal(P.askKind('off', null, 0), null);
  assert.equal(P.askKind('off', null, 1), 'enable');
  assert.equal(P.askKind('ios-install', null, 5), 'install');
  for (const st of ['on', 'denied', 'unsupported', 'unconfigured']) assert.equal(P.askKind(st, null, 3), null, st);
  let m = P.askShown(null, 1);
  assert.deepEqual(m, { shown: 1, at: 1 });
  assert.equal(P.askKind('off', m, 2), null);
  assert.equal(P.askKind('off', m, 3), null);
  assert.equal(P.askKind('off', m, 4), 'enable');
  m = P.askShown(m, 4);
  for (const k of [5, 7, 10, 100]) assert.equal(P.askKind('off', m, k), null, String(k));
  assert.equal(P.askKind('ios-install', m, 100), null);
});

test('sender: test-remind sends the reminder and the rest-day message to admin accounts only, unmarked', async () => {
  const v = newVapid();
  const a = newSub('https://fcm.googleapis.com/fcm/send/adminadminadm');
  const b = newSub('https://fcm.googleapis.com/fcm/send/useruseruseru');
  const subs = [
    { endpoint: a.endpoint, p256dh: a.p256dh, auth: a.auth, user_id: 'x', ...base(), is_admin: true },
    { endpoint: b.endpoint, p256dh: b.p256dh, auth: b.auth, user_id: 'y', ...base(), is_admin: false }
  ];
  const w = fakeWorld(subs, () => 201);
  const res = await run({ url: 'https://x.supabase.co/', serviceKey: 'sb_secret_abc', pub: v.pub, priv: v.priv, subject: 'https://ironlogapp.github.io', mode: 'test-remind', now: RIY('2026-12-20T10:00'), fetchFn: w.fetchFn, log: () => {} });
  assert.equal(res.sent, 2);
  assert.ok(w.pushes.every((p) => p.url === a.endpoint));
  const titles = w.pushes.map((p) => JSON.parse(decrypt(p.opt.body, a.priv, a.auth)).title).sort();
  assert.deepEqual(titles, ['النهارده يوم تمرين 💪', 'النهارده يوم راحة 🤍'].sort());
  assert.ok(!w.calls.some((x) => x.fn === 'push_mark'), 'a test is never marked as the day\'s message');
});

test('sender: remind-all goes to everyone not trained or reminded today, marks it, logs it apart', async () => {
  const v = newVapid();
  const a = newSub('https://fcm.googleapis.com/fcm/send/aaaaaaaaaaaa');
  const b = newSub('https://fcm.googleapis.com/fcm/send/bbbbbbbbbbbb');
  const c = newSub('https://fcm.googleapis.com/fcm/send/cccccccccccc');
  const mk = (s, o) => ({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, user_id: 'u', is_admin: false, ...base(o) });
  const subs = [mk(a, { prefs: { remind: false, days: [1] } }), mk(b, { last_remind: '2026-12-20' }), mk(c, { recent: [{ started_at: '2026-12-20T05:00:00Z' }] })];
  const w = fakeWorld(subs, () => 201);
  const res = await run({ url: 'https://x.supabase.co/', serviceKey: 'sb_secret_abc', pub: v.pub, priv: v.priv, subject: 'https://ironlogapp.github.io', mode: 'remind-all', now: RIY('2026-12-20T16:40'), fetchFn: w.fetchFn, log: () => {} });
  assert.equal(res.sent, 1); assert.equal(w.pushes[0].url, a.endpoint);
  assert.equal(JSON.parse(decrypt(w.pushes[0].opt.body, a.priv, a.auth)).title, 'وقت التمرين 💪');
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_mark').args, { ep: a.endpoint, kind: 'remind', day: '2026-12-20' });
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_log_add').args.items[0].label, 'remind-all');
});

test('sender: the rest-day message is marked and logged as the day\'s reminder', async () => {
  const v = newVapid();
  const a = newSub('https://fcm.googleapis.com/fcm/send/aaaaaaaaaaaa');
  const w = fakeWorld([{ endpoint: a.endpoint, p256dh: a.p256dh, auth: a.auth, user_id: 'u', is_admin: false, ...base() }], () => 201);
  await run({ url: 'https://x.supabase.co/', serviceKey: 'sb_secret_abc', pub: v.pub, priv: v.priv, subject: 'https://ironlogapp.github.io', now: RIY('2026-12-16T17:07'), fetchFn: w.fetchFn, log: () => {} });
  assert.equal(JSON.parse(decrypt(w.pushes[0].opt.body, a.priv, a.auth)).title, P.REST_NOTES[P.variantOf('rest', '2026-12-16', [4])].t);
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_mark').args, { ep: a.endpoint, kind: 'remind', day: '2026-12-16' });
  assert.deepEqual(w.calls.find((x) => x.fn === 'push_log_add').args.items[0], { kind: 'remind', label: 'rest-day', sent: 1, failed: 0, gone: 0, men: 1, women: 0 });
});

test('sender: «جرّب إشعار» requests go out on the same path as reminders, to that phone only', async () => {
  const v = newVapid();
  const a = newSub('https://fcm.googleapis.com/fcm/send/aaaaaaaaaaaa');
  const b = newSub('https://fcm.googleapis.com/fcm/send/bbbbbbbbbbbb');
  const mk = (s, o) => ({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, user_id: 'u', is_admin: false, ...base(o) });
  fakeWorld.tests = [{ endpoint: b.endpoint, p256dh: b.p256dh, auth: b.auth, prefs: { fem: true } }];
  try {
    const w = fakeWorld([mk(a, { prefs: { remind: false } }), mk(b, { prefs: { remind: false } })]);
    const res = await run({ url: 'https://x.supabase.co/', serviceKey: 'sb_secret_abc', pub: v.pub, priv: v.priv, subject: 'https://ironlogapp.github.io', now: RIY('2026-12-20T21:00'), fetchFn: w.fetchFn, log: () => {} });
    assert.equal(res.sent, 1); assert.equal(w.pushes.length, 1); assert.equal(w.pushes[0].url, b.endpoint);
    const p = JSON.parse(decrypt(w.pushes[0].opt.body, b.priv, b.auth));
    assert.equal(p.title, 'الإشعارات شغالة ✅'); assert.match(p.body, /انتي جاهزة/);
    assert.ok(!w.calls.some((x) => x.fn === 'push_mark'), 'a test is never marked');
  } finally { fakeWorld.tests = null; }
});

test('sign-in on a phone that already allowed notifications: the turn-on card waits for the relink (no flash)', async () => {
  const { readFileSync } = await import('node:fs');
  const push = readFileSync(new URL('../js/push.js', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../js/screens/home.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(push, /export const relinkPending = \(\) => !relinkTried && db\.getMeta\(META\) === null/);
  assert.match(push, /try \{ return \(await link\(perWeek, fem\)\) === 'on'; \} finally \{ relinkTried = true; \}/);
  assert.match(push, /export async function disable\(\) \{\n  relinkTried = false;/);
  assert.match(home, /push\.relinkPending\(\) \? '' : nudgeCard/);
  assert.equal((app.match(/push\.refresh\([^)]*\)[^;]*\.then\(\(\) => render\(\)\)/g) || []).length, 2, 'home redraws once the try is over');
});

test('announcement whats-new-2026-12-23: women get their own text in Arabic and English (no leaderboard photo line)', async () => {
  const P = await import('../js/push-core.js');
  const m = P.buildMessage('announce', { id: 'whats-new-2026-12-23' }, { lang: 'ar', fem: false });
  const f = P.buildMessage('announce', { id: 'whats-new-2026-12-23' }, { lang: 'ar', fem: true });
  assert.match(m.body, /صورتك بقت بتظهر في لوحة الصدارة/); assert.doesNotMatch(f.body, /صورتك|لوحة الصدارة/);
  assert.match(f.body, /وانتي بتسجّلي/);
  assert.match(P.buildMessage('announce', { id: 'whats-new-2026-12-23' }, { lang: 'en', fem: false }).body, /leaderboard/);
  assert.doesNotMatch(P.buildMessage('announce', { id: 'whats-new-2026-12-23' }, { lang: 'en', fem: true }).body, /leaderboard|photo/);
});
