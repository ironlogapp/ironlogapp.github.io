// Body weight & measurements log, the weekly weigh-in card, the Streak line, tap sounds and their settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLog, cleanEntry, upsert, latestWeight, weightPoints, measurePoints, showWeighCard, weekKey, weighedThisWeek, MEASURES, MAX_ENTRIES } from '../js/body.js';
import { streakWeeks, bestStreak, streakState, weekStart, addDays } from '../js/core.js';
import { cleanRecord } from '../js/clean.js';
import { femAr } from '../js/i18n.js';
import { SFX_KINDS } from '../js/fx.js';

const T = (s) => new Date(s).getTime();
// Friday Dec 18 2026 (the week runs Saturday Dec 12 to Friday Dec 18).
const NOW = T('2026-12-18T10:00:00');

test('body log: entries are cleaned, one per day, oldest first', () => {
  assert.equal(cleanEntry({ d: '2026-12-01' }), null);                       // nothing in it
  assert.equal(cleanEntry({ d: 'bad', w: 80 }), null);
  assert.deepEqual(cleanEntry({ d: '2026-12-01', w: 80.04, waist: 900 }), { d: '2026-12-01', w: 80, waist: null, hips: null, chest: null, arm: null, thigh: null });
  const log = cleanLog([{ d: '2026-12-10', w: 81 }, { d: '2026-12-03', w: 82 }, { d: '2026-12-10', w: 80.5 }, 'junk', null]);
  assert.deepEqual(log.map((e) => [e.d, e.w]), [['2026-12-03', 82], ['2026-12-10', 80.5]]);
  assert.equal(cleanLog('nope').length, 0);
});

test('body log: upsert keeps other fields of the day, null clears one, an empty day goes away', () => {
  let log = upsert([], '2026-12-12', { w: 80 });
  log = upsert(log, '2026-12-12', { waist: 84 });
  assert.deepEqual([log.length, log[0].w, log[0].waist], [1, 80, 84]);
  log = upsert(log, '2026-12-05', { w: 81 });
  assert.deepEqual(log.map((e) => e.d), ['2026-12-05', '2026-12-12']);
  assert.equal(latestWeight(log), 80);
  log = upsert(log, '2026-12-12', { w: null });
  assert.equal(log[1].w, null); assert.equal(log[1].waist, 84);
  assert.equal(latestWeight(log), 81);
  log = upsert(log, '2026-12-12', { waist: null });
  assert.deepEqual(log.map((e) => e.d), ['2026-12-05']);
});

test('body log: capped so the synced settings record stays small', () => {
  const many = Array.from({ length: MAX_ENTRIES + 50 }, (_, i) => ({ d: new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), w: 80 }));
  assert.equal(cleanLog(many).length, MAX_ENTRIES);
  assert.equal(cleanLog(many).at(-1).d, many.at(-1).d);
});

test('weight chart starts at the onboarding weight, measurements only from the log', () => {
  const s = { profile: { weight: 90, at: '2026-11-01T09:00:00.000Z' }, bodyLog: [{ d: '2026-12-05', w: 88 }, { d: '2026-12-12', w: 87.4, waist: 92 }] };
  const pts = weightPoints(s);
  assert.deepEqual(pts.map((p) => [p.v, p.start]), [[90, true], [88, false], [87.4, false]]);
  assert.deepEqual(measurePoints(s, 'waist').map((p) => p.v), [92]);
  assert.equal(measurePoints(s, 'arm').length, 0);
  // no profile and no log: the weight from Settings is one point
  assert.equal(weightPoints({ bodyWeight: 75 }).length, 1);
  assert.equal(weightPoints({}).length, 0);
  assert.deepEqual(MEASURES[0], 'waist');
});

test('weekly weigh-in card: once a week until a weight is logged or the card is closed', () => {
  const base = { profile: { weight: 80, at: '2026-11-01T09:00:00.000Z' } };
  assert.equal(showWeighCard({}, NOW), false);                                         // no onboarding yet
  assert.equal(showWeighCard(base, NOW), true);
  assert.equal(showWeighCard({ ...base, bodyLog: [{ d: '2026-12-13', w: 79 }] }, NOW), false); // weighed Sunday
  assert.equal(showWeighCard({ ...base, bodyLog: [{ d: '2026-12-11', w: 79 }] }, NOW), true);  // last Friday = last week
  assert.equal(showWeighCard({ ...base, bodyLog: [{ d: '2026-12-14', waist: 80 }] }, NOW), true); // a waist alone is not a weigh-in
  assert.equal(weekKey(NOW), '2026-12-12');
  assert.equal(showWeighCard({ ...base, bodyCardHidden: '2026-12-12' }, NOW), false);   // closed this week
  assert.equal(showWeighCard({ ...base, bodyCardHidden: '2026-12-05' }, NOW), true);    // closed last week
  assert.equal(showWeighCard({ profile: { weight: 80, at: '2026-12-14T09:00:00.000Z' } }, NOW), false); // onboarded this week
  assert.equal(weighedThisWeek([{ d: '2026-12-18', w: 80 }], NOW), true);
});

test('settings cleaning keeps the body log, the card week and the tap-sounds switch', () => {
  const out = cleanRecord('settings', { id: 'main', unit: 'kg', uiSound: false, bodyCardHidden: '2026-12-13',
    bodyLog: [{ d: '2026-12-13', w: 80, waist: 85 }, { d: 'x', w: 1 }] });
  assert.equal(out.uiSound, false);
  assert.equal(out.bodyCardHidden, '2026-12-13');
  assert.deepEqual(out.bodyLog.map((e) => [e.d, e.w, e.waist]), [['2026-12-13', 80, 85]]);
  const bad = cleanRecord('settings', { id: 'main', uiSound: 'yes', bodyCardHidden: '<b>', bodyLog: 'x' });
  assert.equal('uiSound' in bad, false); assert.equal('bodyCardHidden' in bad, false); assert.equal('bodyLog' in bad, false);
});

test('streak: best run over the whole record, and where this week stands', () => {
  const w = (n) => addDays(weekStart(NOW), -7 * n) + 3600e3 * 12; // a workout n weeks ago
  // weeks 9,8,7,6 (4 in a row), gap, then 2,1 (2 in a row), nothing this week
  const times = [w(9), w(8), w(7), w(6), w(2), w(1), w(1) + 3600e3];
  assert.equal(bestStreak(times), 4);
  assert.equal(streakWeeks(times, NOW), 2);
  const st = streakState(times, NOW);
  assert.deepEqual(st, { cur: 2, best: 4, thisWeek: false, daysLeft: 1 });   // Friday: last day of the week
  const st2 = streakState([...times, w(0)], T('2026-12-12T09:00:00'));
  assert.equal(st2.thisWeek, true); assert.equal(st2.cur, 3); assert.equal(st2.daysLeft, 7);
  assert.deepEqual(streakState([], NOW), { cur: 0, best: 0, thisWeek: false, daysLeft: 1 });
});

test('new Arabic words switch to the feminine for women', () => {
  assert.equal(femAr('اتوزنت الأسبوع ده؟'), 'اتوزنتي الأسبوع ده؟');
  assert.equal(femAr('تمرينة واحدة وتكمّل الـ Streak'), 'تمرينة واحدة وتكمّلي الـ Streak');
  assert.equal(femAr('اختار اللي تقدر تقيسه بسهولة'), 'اختاري اللي تقدري تقيسيه بسهولة');
  assert.equal(femAr('لو حابب تتابع'), 'لو حابة تتابع');
  assert.equal(femAr('اتوزن الصبح'), 'اتوزني الصبح');
});

test('tap sounds: every planned sound exists', () => {
  for (const k of ['tap', 'toggle', 'set', 'start', 'finish', 'pr', 'tick', 'error', 'delete', 'save']) assert.ok(SFX_KINDS.includes(k), k);
});
