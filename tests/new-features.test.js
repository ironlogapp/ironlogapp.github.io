// Notes 10-18: library, guides, animations, pro tools, conditioning, leaderboard scoring, cleaning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../js/seed.js';
import { HOME_EXERCISES } from '../js/seed-home.js';
import { MAPPED_IDS } from '../js/muscles.js';
import { patternOf, guideFor, GUIDE_PATTERNS } from '../js/guide.js';
import { PATTERNS, VARIANTS, ANIM_OF, animFor, exerciseAnim, exerciseStill } from '../js/anim.js';
import { setLang } from '../js/i18n.js';
import { warmupAny, RPE_VALUES, isRpe, rpeToEffort, rirOf, lbScores, toCSV } from '../js/core.js';
import { dayFocus, warmupFor, stretchesFor, CARDIO, kcalPerMin, cardioPlan, cheer, cardioCard, warmupCard, stretchCard, DEFAULT_KG } from '../js/conditioning.js';
import { cleanRecord } from '../js/clean.js';

const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('library: every one of the 200 has a muscle map, a pattern, a guide in both languages and an animation', () => {
  assert.equal(SEED_EXERCISES.length, 200);
  for (const e of SEED_EXERCISES) {
    assert.ok(MAPPED_IDS.includes(e.id), 'muscles ' + e.id);
    const p = patternOf(e);
    assert.ok(p, 'pattern ' + e.id);
    assert.ok(PATTERNS[p], 'animation ' + e.id + ' ' + p);
    for (const lng of ['ar', 'en']) {
      setLang(lng);
      const g = guideFor(e);
      assert.ok(g && g.steps.length === 3 && g.mistakes.length === 3, `guide ${lng} ${e.id}`);
      for (const s of [...g.steps, ...g.mistakes]) assert.ok(s.trim().length > 5, `${lng} ${e.id}: ${s}`);
      if (lng === 'ar') assert.match(g.steps[0], /[\u0600-\u06FF]/, e.id);
      else assert.doesNotMatch(g.steps.join(' '), /[\u0600-\u06FF]/, e.id);
    }
  }
  setLang('ar');
  assert.ok(GUIDE_PATTERNS.length >= 50);
});

test('guide: a custom exercise, or none, gets no guide and no pattern', () => {
  assert.equal(patternOf({ id: 'bench_press', custom: true }), '');
  assert.equal(patternOf(null), '');
  assert.equal(guideFor({ id: 'my_thing', custom: true }), null);
});

test('animation: SVG with the watermark, a label, and nothing executable', () => {
  const svg = exerciseAnim(patternOf(exMap.bench_press || SEED_EXERCISES[0]), { size: 120, label: 'Bench <b>' });
  assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
  assert.match(svg, /@ahmedgalal\.fit/);
  assert.doesNotMatch(svg, /<script|on\w+=|Bench <b>/i);
  assert.doesNotMatch(exerciseAnim('bench', { label: 'x" onload="alert(1)' }), /" onload=/);
  assert.equal(exerciseAnim('no_such_pattern'), '');
});

test('animation: every exercise gets a clean drawing, own variants point at real exercises', () => {
  for (const id of Object.keys(ANIM_OF)) { assert.ok(exMap[id] || HOME_EXERCISES.some((e) => e.id === id), `ANIM_OF names unknown exercise ${id}`); assert.ok(VARIANTS[ANIM_OF[id]] || PATTERNS[ANIM_OF[id]], `missing variant for ${id}`); }
  let drawn = 0;
  for (const ex of SEED_EXERCISES) {
    const pat = patternOf(ex);
    if (!pat) continue;
    const svg = exerciseAnim(animFor(ex.id, pat), { size: 100 });
    assert.match(svg, /^<svg[\s\S]*<\/svg>$/, ex.id);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, ex.id);
    drawn++;
  }
  assert.ok(drawn >= 190);
  for (const k of Object.keys(VARIANTS)) for (const t of [0, 0.5, 1]) assert.doesNotMatch(exerciseStill(k, t), /NaN|undefined/, k);
  assert.equal(animFor('no_such', 'curl'), 'curl');
});

test('pro: RPE maps to the 4 effort levels and reps in reserve', () => {
  assert.deepEqual(RPE_VALUES, [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10]);
  assert.deepEqual(RPE_VALUES.map(rpeToEffort), [1, 1, 2, 2, 2, 2, 3, 3, 4]);
  assert.equal(rirOf(8), 2); assert.equal(rirOf(10), 0); assert.equal(rirOf(7.5), 2.5);
  for (const bad of [5, 11, 8.3, '8', null, NaN]) { assert.equal(isRpe(bad), false); assert.equal(rpeToEffort(bad), null); assert.equal(rirOf(bad), null); }
});

test('pro: warm-up sets for any loaded exercise', () => {
  const s = { barWeight: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };
  const db = { equipment: 'dumbbell', mode: 'per_hand' };
  assert.deepEqual(warmupAny(db, 30, s, 2), [{ w: 16, r: 10 }, { w: 22, r: 5 }]);
  assert.deepEqual(warmupAny(db, 12, s, 2), [{ w: 6, r: 10 }]);
  assert.deepEqual(warmupAny(db, 6, s, 2), []);
  assert.deepEqual(warmupAny({ equipment: 'bodyweight', mode: 'added_bw' }, 20, s, 2.5), []);
  assert.deepEqual(warmupAny({ equipment: 'bodyweight', mode: 'time' }, 60, s, 1), []);
  const bar = warmupAny({ equipment: 'barbell', mode: 'total' }, 100, s, 2.5);
  assert.equal(bar.length, 2); assert.ok(bar.every((x) => x.w < 100));
  for (const x of warmupAny({ equipment: 'machine', mode: 'total' }, 47, s, 5)) assert.ok(x.w % 5 === 0 && x.w < 47);
});

const W = (startedAt, items, finished = true) => ({ id: startedAt, startedAt, finishedAt: finished ? startedAt : null, items });
const set = (o = {}) => ({ type: 'normal', w: 50, r: 8, done: true, ...o });

test('leaderboard scores: finished only, this month, distinct days, warm-ups and undone sets left out, caps', () => {
  const now = Date.parse('2026-12-17T12:00:00Z');
  const ws = [
    W('2026-12-02T08:00:00Z', [{ ex: 'a', logs: [set({ pr: 'e1rm' }), set({ type: 'warmup' }), set({ done: false, pr: 'reps' })] }]),
    W('2026-12-02T18:00:00Z', [{ ex: 'a', logs: [set()] }]),
    W('2026-12-10T08:00:00Z', [{ ex: 'a', logs: Array.from({ length: 80 }, () => set({ pr: 'weight' })) }]),
    W('2026-12-11T08:00:00Z', [{ ex: 'a', logs: [set()] }], false),
    W('2026-11-28T08:00:00Z', [{ ex: 'a', logs: [set()] }]),
    W('2027-03-01T08:00:00Z', [{ ex: 'a', logs: [set()] }]),
    W('garbage', [{ ex: 'a', logs: [set()] }]),
    { id: 'x', startedAt: '2026-12-05T08:00:00Z', finishedAt: '2026-12-05T09:00:00Z' }
  ];
  assert.deepEqual(lbScores(ws, 'month', now), { days: 3, prs: 1 + 20, sets: 1 + 1 + 60 });
  assert.deepEqual(lbScores(ws, 'all', now), { days: 4, prs: 21, sets: 63 });
  assert.deepEqual(lbScores([], 'all', now), { days: 0, prs: 0, sets: 0 });
  assert.deepEqual(lbScores(null, 'all', now), { days: 0, prs: 0, sets: 0 });
});

test('conditioning: day focus, warm-ups and stretches for each focus', () => {
  const ex = { bench_press: exMap.bench_press, squat: exMap.squat || exMap.back_squat };
  const legId = Object.keys(exMap).find((k) => exMap[k].muscle === 'legs');
  const chestId = Object.keys(exMap).find((k) => exMap[k].muscle === 'chest');
  const items = (ids) => ids.map((id) => ({ ex: id }));
  assert.equal(dayFocus(items([chestId, chestId]), exMap), 'upper');
  assert.equal(dayFocus(items([legId, legId]), exMap), 'lower');
  assert.equal(dayFocus(items([legId, chestId]), exMap), 'full');
  assert.equal(dayFocus([], exMap), 'full');
  assert.ok(ex);
  for (const lng of ['ar', 'en']) {
    setLang(lng);
    for (const f of ['upper', 'lower', 'full']) {
      const a = warmupFor(f), b = stretchesFor(f);
      assert.ok(a.length >= 4 && b.length >= 4, f);
      for (const x of [...a, ...b]) assert.ok(x.name && x.dose, f);
    }
  }
  setLang('ar');
});

test('conditioning: cardio burn rates, plan by goal, encouragement, card', () => {
  assert.equal(kcalPerMin(7, 80), 9.8);
  assert.equal(kcalPerMin(5, 0), kcalPerMin(5, DEFAULT_KG));
  assert.equal(kcalPerMin(5, -3), kcalPerMin(5, DEFAULT_KG));
  const rates = CARDIO.map((c) => kcalPerMin(c.met, 70));
  for (const r of rates) assert.ok(r > 3 && r < 15);
  assert.deepEqual(cardioPlan('cut'), { perWeek: 3, min: 20, max: 30 });
  assert.deepEqual(cardioPlan('bulk'), { perWeek: 2, min: 15, max: 20 });
  assert.deepEqual(cardioPlan(undefined), { perWeek: 2, min: 15, max: 20 });
  for (let k = 0; k < 8; k++) assert.ok(cheer(k).length > 20);
  setLang('en');
  const q = cardioCard('cut', 80);
  assert.match(q, /Up for some cardio today\?/); assert.match(q, /data-a="cardioYes"/); assert.match(q, /data-a="cardioNo"/);
  assert.doesNotMatch(q, /Rowing machine/);
  const html = cardioCard('cut', 80, 'yes');
  assert.match(html, /Rowing machine/); assert.doesNotMatch(html, /undefined|NaN/);
  assert.equal((html.match(/<svg[^>]*class="machine"/g) || []).length, CARDIO.length);
  assert.equal((html.match(/href="https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}"/g) || []).length, CARDIO.length);
  assert.match(cardioCard('cut', 80, 'no'), /No problem/);
  setLang('ar');
  for (const a of [undefined, 'yes', 'no']) assert.doesNotMatch(cardioCard('maintain', null, a), /undefined|NaN/);
  for (const f of ['upper', 'lower', 'full', 'bogus']) {
    assert.match(warmupCard(f), /youtube\.com\/watch\?v=[\w-]{11}/);
    assert.match(stretchCard(f), /youtube\.com\/watch\?v=[\w-]{11}/);
  }
});

test('clean: rpe, superset, pro settings, video gender and the pro level', () => {
  const w = cleanRecord('workout', { id: 'w', startedAt: '2026-12-01T10:00:00Z', items: [
    { ex: 'a', ss: true, logs: [{ w: 50, r: 5, done: true, rpe: 8.5 }, { w: 50, r: 5, rpe: 8.3 }, { w: 50, r: 5, rpe: 11 }, { w: 50, r: 5, rpe: '9' }] },
    { ex: 'b', ss: 'yes', logs: [] }
  ] });
  assert.equal(w.items[0].ss, true);
  assert.equal(w.items[1].ss, undefined);
  assert.deepEqual(w.items[0].logs.map((s) => s.rpe), [8.5, undefined, undefined, undefined]);
  const s = cleanRecord('settings', { id: 'main', proTools: 'on', videoGender: 'robot', profile: { name: 'Mona', age: 28, weight: 60, height: 165, gender: 'female', goal: 'cut', years: '3to5', level: 'pro', days: 4, session: 60, equipment: 'gym', injuries: ['none'], focus: ['balanced'] } });
  assert.equal(s.proTools, undefined);
  assert.equal(s.videoGender, undefined);
  assert.equal(s.profile.level, 'pro');
  const s2 = cleanRecord('settings', { id: 'main', proTools: false, videoGender: 'female' });
  assert.equal(s2.proTools, false);
  assert.equal(s2.videoGender, 'female');
});

test('csv: rpe column after effort', () => {
  const csv = toCSV([W('2026-12-01T10:00:00Z', [{ ex: 'bench_press', logs: [set({ effort: 2, rpe: 8 }), set({ effort: 3 })] }])], exMap, 'kg', 80);
  const [head, r1, r2] = csv.replace(/^\uFEFF/, '').split('\r\n').map((l) => l.split(','));
  assert.equal(head[head.indexOf('effort') + 1], 'rpe');
  assert.equal(r1[head.indexOf('rpe')], '8');
  assert.equal(r2[head.indexOf('rpe')], '');
});

test('videos: built-in women, warm-up, stretch and cardio links are well formed', async () => {
  const V = await import('../js/conditioning.js');
  const sets = [V.WARMUP_IDS, V.STRETCH_IDS, V.CARDIO_IDS];
  const ids = [...Object.values(V.FEMALE_IDS), ...sets.flatMap((m) => [...Object.values(m.male), ...Object.values(m.female)])];
  for (const id of ids) assert.match(id, /^[\w-]{11}$/);
  assert.equal(new Set(ids).size, ids.length);
  for (const k of Object.keys(V.FEMALE_IDS)) assert.ok(exMap[k], `unknown exercise ${k}`);
  for (const c of CARDIO) assert.ok(V.CARDIO_IDS.male[c.id], c.id);
  for (const f of ['upper', 'lower', 'full']) for (const m of [V.WARMUP_IDS, V.STRETCH_IDS]) assert.ok(m.male[f] && m.female[f], f);
  assert.equal(V.yt(''), '');
});

test('videos: a man never gets a women\'s video, a woman gets hers', async () => {
  const V = await import('../js/conditioning.js');
  const women = new Set([...Object.values(V.FEMALE_IDS), ...[V.WARMUP_IDS, V.STRETCH_IDS, V.CARDIO_IDS].flatMap((m) => Object.values(m.female))]);
  const idsIn = (html) => (html.match(/watch\?v=[\w-]{11}/g) || []).map((x) => x.slice(8));
  for (const g of ['male', undefined, '', 'robot']) {
    const got = [...idsIn(V.cardioCard('cut', 80, 'yes', g))];
    for (const f of ['upper', 'lower', 'full', 'bogus']) got.push(...idsIn(V.warmupCard(f, g)), ...idsIn(V.stretchCard(f, g)));
    assert.equal(got.length, CARDIO.length + 8);
    for (const id of got) assert.ok(!women.has(id), `${String(g)} got a women's video ${id}`);
  }
  for (const e of SEED_EXERCISES) if (e.video) assert.ok(!women.has(e.video.split('v=')[1]), e.id);
  for (const f of ['upper', 'lower', 'full']) {
    assert.ok(V.warmupCard(f, 'female').includes(V.WARMUP_IDS.female[f]));
    assert.ok(V.stretchCard(f, 'female').includes(V.STRETCH_IDS.female[f]));
  }
  const fem = V.cardioCard('cut', 80, 'yes', 'female');
  for (const c of CARDIO) assert.ok(fem.includes(V.CARDIO_IDS.female[c.id] || V.CARDIO_IDS.male[c.id]), c.id);
});

test('feminine Arabic: speaks to her, leaves things and exercise names alone', async () => {
  const { femAr } = await import('../js/i18n.js');
  assert.equal(femAr('لسه محتاج مساعدة؟'), 'لسه محتاجة مساعدة؟');
  assert.equal(femAr('صوت لما الراحة تخلص أو تكسر رقم'), 'صوت لما الراحة تخلص أو تكسري رقم');
  assert.equal(femAr('اهتزاز لما الراحة تخلص'), 'اهتزاز لما الراحة تخلص');
  assert.equal(femAr('سمانة واقف'), 'سمانة واقف');
  assert.equal(femAr('البنت بتشوف فيديوهات بنات'), 'البنت بتشوف فيديوهات بنات');
  assert.equal(femAr('في النسخة التجريبية بتشوف أرقامك انت بس.'), 'في النسخة التجريبية بتشوفي أرقامك انتي بس.');
});
