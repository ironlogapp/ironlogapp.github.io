// The generator rules (rules version 2, Dec 2026, section 7): every split, session length and level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG as C } from '../js/plan-config.js';
import { buildWeek, finish, weeklyOf, minutes, nsets, directOf, applyProRule, SPLITS, M, EX } from '../js/plan-engine.js';
import { suggestPlan, chooseSplit } from '../js/plan.js';
import { SEED_EXERCISES } from '../js/seed.js';

const LV = ['b', 'i', 'p'], T = [45, 60, 75, 90];
const ALL = {};
for (const [k] of SPLITS) for (const t of T) for (const lv of LV) ALL[`${k}|${t}|${lv}`] = finish(buildWeek(k, t, lv));
for (const [k] of SPLITS) for (const t of T) applyProRule(ALL[`${k}|${t}|i`], ALL[`${k}|${t}|p`]);
const ids = (x) => [].concat(x.id);
const fails = [];
const F = (key, msg) => fails.push(`${key}: ${msg}`);

for (const [key, wk] of Object.entries(ALL)) {
  const [k, t, lv] = key.split('|');
  for (const d of wk.days) {
    const mins = minutes(d.items, lv);
    if (mins > +t + 1e-9) F(key, `${d.name} مدته ${mins.toFixed(1)} د`);
    if (nsets(d.items) > C.daySetCap[lv]) F(key, `${d.name} فيه ${nsets(d.items)} سِت`);
    const dd = {}; for (const x of d.items) for (const [m, v] of Object.entries(directOf(x))) dd[m] = (dd[m] || 0) + v;
    for (const [m, v] of Object.entries(dd)) if (v > C.perSessionDirect[lv]) F(key, `${d.name}: ${M[m]} ${v} سِتات مباشرة`);
    // compound after isolation/calf/abs
    let seenIso = false; for (const x of d.items) { if (['iso','small','calf','ss','abs'].includes(x.role)) seenIso = true; else if (seenIso) F(key, `${d.name}: ${ids(x).join('+')} مركب بعد عزل`); }
    const all = d.items.flatMap(ids); if (new Set(all).size !== all.length) F(key, `${d.name}: تمرين متكرر`);
    if (/^Upper/.test(d.name)) for (const m of C.upperDayMustCover) if (!d.items.some((x) => ids(x).some((id) => C.upperCoverHalfOk.includes(m) ? (EX[id][1][m] || 0) > 0 : EX[id][1][m] === 1))) F(key, `${d.name}: مفيه تمرين مباشر لـ ${M[m]}`);
    if (/Lower|Legs/.test(d.name) && d.items.some((x) => ids(x).some((id) => EX[id][1].side === 1))) F(key, `${d.name}: كتف جانبي في يوم رجل`);
  }
  const w = weeklyOf(wk.days);
  for (const m of Object.keys(M)) {
    const [mn] = wk.lim[m]; const mx0 = C.weekly[lv][m][1]; const mx = mx0 === 'side' ? w.side : mx0;
    const bad = (mn != null && w[m] < mn - 1e-9 && !C.softMin.includes(m)) || (mx != null && w[m] > mx + 1e-9);
    if (bad && !wk.warn.some((x) => x.m === m)) F(key, `${M[m]} ${w[m]} برا حدوده ومفيش تحذير`);
  }
  if (w.rear > w.side + 1e-9) F(key, `الكتف الخلفي ${w.rear} أكتر من الجانبي ${w.side}`);
  // frequency: at least 1 set (counting helpers as half) on 2 days, except calves and abs in the 2-day plans
  for (const m of Object.keys(M)) {
    if (wk.days.length === 2 && C.freqSkipTwoDay.includes(m)) continue;
    if (m === 'front') continue;
    if (C.freqSkipWhenSoftDropped.includes(m) && w[m] < C.weekly[lv][m][0] - 1e-9) continue;
    const n = wk.days.filter((d) => weeklyOf([d])[m] >= 1).length;
    if (n < 2) F(key, `${M[m]} بتتمرن ${n} مرة في الأسبوع`);
  }
}
// pro >= intermediate on big muscles at 60/75/90
for (const [k] of SPLITS) for (const t of [60,75,90]) {
  const i = weeklyOf(ALL[`${k}|${t}|i`].days), p = weeklyOf(ALL[`${k}|${t}|p`].days);
  for (const m of C.big) if (p[m] < i[m] - 1e-9) F(`${k}|${t}|p`, `${M[m]} للمحترف ${p[m]} أقل من المتوسط ${i[m]}`);
}
// an exercise at a level and missing at the level above needs a reason
const reasons = [];
for (const [k] of SPLITS) for (const t of T) for (const [lo, hi] of [['b','i'],['i','p']]) {
  const A = ALL[`${k}|${t}|${lo}`], B = ALL[`${k}|${t}|${hi}`];
  A.days.forEach((d, di) => {
    const have = new Set(B.days[di].items.flatMap(ids));
    for (const x of d.items) {
      const id = ids(x).join('+'); if (ids(x).every((i) => have.has(i))) continue;
      if (x.from && have.has(x.from)) { reasons.push([k, t, hi, d.name, id, `${hi === 'i' ? 'المتوسط' : ''} بياخد التمرين الأصلي ${EX[x.from][0]}، والمبتدئ بياخد البديل الأسهل`]); continue; }
      const lg = B.log.find((l) => l.day === d.name && l.id === id);
      let why = lg ? `اتشال: ${lg.why}` : null;
      if (!why && x.added) why = `${lo === 'b' ? 'المبتدئ' : 'المتوسط'} اتضافله عشان ${M[x.added]} يوصل للحد الأدنى، و${hi === 'i' ? 'المتوسط' : 'المحترف'} وصل له من غيره`;
      if (!why) { const bx = B.days[di].tpl.find((tt) => ids(tt).join('+') === id); why = bx && !bx.core ? 'تمرين إضافي ومش محتاجه في المستوى ده' : null; }
      if (!why) F(`${k}|${t}|${hi}`, `${d.name}: ${id} موجود في ${lo} ومش في ${hi} من غير سبب`); else reasons.push([k, t, hi, d.name, id, why]);
    }
  });
}

test('generator: 72 combinations (6 splits less 2-day Upper/Lower, 4 lengths, 3 levels)', () => {
  assert.equal(Object.keys(ALL).length, 72);
  assert.ok(!SPLITS.some(([k]) => k === '2d-ul'));
});
test('generator: every rule in section 7 holds', () => { assert.deepEqual(fails, []); });
test('generator: no day has 4 exercises or fewer', () => {
  for (const [key, wk] of Object.entries(ALL)) for (const d of wk.days) assert.ok(d.items.reduce((a, x) => a + ids(x).length, 0) >= 5, `${key} ${d.name}`);
});

const lib = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));
const base = { name: 'Ali', age: 25, weight: 80, height: 178, gender: 'male', goal: 'bulk', years: '1to2', level: 'beginner',
  days: 3, session: 60, equipment: 'gym', injuries: ['none'], focus: ['balanced'], at: new Date().toISOString() };
test('app program: supersets, easier versions and home swaps', () => {
  const p = suggestPlan({ ...base, days: 4, level: 'intermediate' }).program;
  const ss = p.days.flatMap((d) => d.items.map((it, i) => [it, d.items[i + 1]])).filter(([it]) => it.ss);
  for (const [a, b] of ss) { assert.ok(b, 'a superset has a second exercise'); assert.equal(a.sets, b.sets); }
  const beg = suggestPlan({ ...base, days: 3, level: 'beginner' }).program;
  for (const d of beg.days) for (const it of d.items) if (it.orig) assert.ok((C.abilitySubs[it.orig] || []).includes(it.ex), `${it.orig} -> ${it.ex}`);
  const home = suggestPlan({ ...base, days: 6, equipment: 'home_db', injuries: ['knee', 'lower_back'], focus: ['glutes', 'arms'] });
  assert.equal(home.program.days.length, 6);
  for (const d of home.program.days) {
    assert.equal(new Set(d.items.map((x) => x.ex)).size, d.items.length, `${d.name}: no repeats`);
    for (const it of d.items) assert.ok(['dumbbell', 'bodyweight'].includes(lib[it.ex].equipment), `${it.ex} at home`);
  }
  assert.equal(chooseSplit({ days: 6, level: 'beginner' }), '6d');
});
