import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../js/seed.js';
import { MAPPED_IDS, targetsOf, regionName } from '../js/muscles.js';
import { suggestPlan, chooseSplit } from '../js/plan.js';
import { cleanRecord } from '../js/clean.js';
import { L, setLang, lang } from '../js/i18n.js';
import { COACH } from '../js/coach.js';

const ids = new Set(SEED_EXERCISES.map((e) => e.id));
const exMap = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

test('muscles: every library exercise has a muscle map with a known region', () => {
  for (const e of SEED_EXERCISES) {
    assert.ok(MAPPED_IDS.includes(e.id), e.id);
    const t = targetsOf(e);
    assert.ok(t.primary.length, e.id);
    for (const r of [...t.primary, ...t.secondary]) assert.notEqual(regionName(r), r, `${e.id}: ${r}`);
  }
});

const base = { name: 'Ali', age: 25, weight: 80, height: 178, gender: 'male', goal: 'bulk', years: '1to2', level: 'beginner',
  days: 3, session: 60, equipment: 'gym', injuries: ['none'], focus: ['balanced'], at: new Date().toISOString() };

test('plan: every answer combination gives a usable program from the library', () => {
  let n = 0;
  for (const level of ['beginner', 'intermediate']) for (const days of [2, 3, 4, 5, 6]) for (const session of [45, 60, 75, 90])
    for (const equipment of ['gym', 'home_db', 'bodyweight']) for (const injuries of [['none'], ['knee', 'lower_back', 'shoulder']])
      for (const focus of [['balanced'], ['chest', 'arms']]) for (const age of [16, 30, 60]) {
        const p = { ...base, level, days, session, equipment, injuries, focus, age };
        const { program, notes, minutes } = suggestPlan(p);
        n++;
        assert.ok(program.days.length >= 2 && program.days.length <= 6);
        assert.ok(program.suggested);
        for (const d of program.days) {
          assert.ok(d.items.length >= 2, `${JSON.stringify(p)} ${d.name}`);
          for (const it of d.items) {
            assert.ok(ids.has(it.ex), it.ex);
            assert.ok(it.sets >= 1 && it.sets <= 4);
            assert.ok(it.min > 0 && it.max >= it.min);
            if (equipment !== 'gym') assert.ok(!['barbell', 'machine', 'cable'].includes(exMap[it.ex].equipment), `${it.ex} at home`);
          }
        }
        for (const m of minutes) assert.ok(m <= session, `${JSON.stringify(p)}: ${m} min`);
        for (const x of notes) assert.ok(x.ar && x.en);
      }
  assert.ok(n > 1000);
});

test('plan: split follows days and level', () => {
  assert.equal(chooseSplit({ days: 2, level: 'beginner' }), '2d-fb');
  assert.equal(chooseSplit({ days: 3, level: 'beginner' }), '3d');
  assert.equal(chooseSplit({ days: 4, level: 'intermediate' }), '4d');
  assert.equal(chooseSplit({ days: 6, level: 'beginner' }), '6d');
  assert.equal(chooseSplit({ days: 5, level: 'intermediate' }), '5d-ulaul');
  assert.equal(chooseSplit({ days: 6, level: 'intermediate' }), '6d');
});

test('clean: the onboarding profile is kept only when every answer is valid', () => {
  const s = (profile) => cleanRecord('settings', { id: 'main', unit: 'kg', profile })?.profile;
  assert.deepEqual(s(base)?.name, 'Ali');
  for (const k of Object.keys(base).filter((k) => k !== 'at')) assert.equal(s({ ...base, [k]: undefined }), undefined, k);
  assert.equal(s({ ...base, name: '   ' }), undefined);
  assert.equal(s({ ...base, age: 5 }), undefined);
  assert.equal(s({ ...base, goal: 'maintain' }), undefined);
  assert.equal(s({ ...base, injuries: [] }), undefined);
  assert.equal(s({ ...base, focus: ['wings'] }), undefined);
});

test('i18n: switching language switches strings and coach lines', () => {
  assert.equal(lang(), 'ar');
  const arLine = COACH.home_banner.streak_4_plus_weeks[0];
  setLang('en');
  assert.equal(L('أهلاً', 'Hi'), 'Hi');
  assert.notEqual(COACH.home_banner.streak_4_plus_weeks[0], arLine);
  setLang('ar');
  assert.equal(L('أهلاً', 'Hi'), 'أهلاً');
});
