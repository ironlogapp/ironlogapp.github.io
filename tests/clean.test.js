import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanRecord } from '../js/clean.js';

test('clean: drops records that cannot be made safe', () => {
  assert.equal(cleanRecord('workout', null), null);
  assert.equal(cleanRecord('workout', { id: 'w1', startedAt: 'not a date' }), null);
  assert.equal(cleanRecord('program', { id: 'p1', days: 'no' }), null);
  assert.equal(cleanRecord('settings', { id: 'other' }), null);
  assert.equal(cleanRecord('note', { id: 'n1', text: '   ' }), null);
  assert.equal(cleanRecord('spaceship', { id: 'x' }), null);
  assert.equal(cleanRecord('exercise', { id: 5 }), null);
});

test('clean: repairs bad fields in a workout and keeps good ones', () => {
  const w = cleanRecord('workout', {
    id: 'w2', name: 5, startedAt: '2026-12-01T10:00:00Z', finishedAt: 'nope', extra: 'kept',
    items: [{ ex: 'bench', logs: [{ w: 'abc', r: 8, done: true, type: 'weird', effort: 9 }, null, { w: 60, r: 5, done: false, pr: 'e1rm' }] }, null, { ex: 7 }, { ex: 'row', logs: 'zz' }]
  });
  assert.equal(w.name, 'تمرين');
  assert.equal(w.finishedAt, '2026-12-01T10:00:00Z');
  assert.equal(w.extra, 'kept');
  assert.equal(w.items.length, 2);
  assert.deepEqual(w.items[0].logs[0], { w: null, r: 8, done: true, type: 'normal', effort: null });
  assert.equal(w.items[0].logs.length, 2);
  assert.equal(w.items[0].logs[1].done, false);
  assert.equal(w.items[0].logs[1].pr, 'e1rm');
  assert.deepEqual(w.items[1].logs, []);
  assert.deepEqual(w.items[0].target, { sets: 3, min: 8, max: 12, rest: 90 });
});

test('clean: settings with a bad unit fall back to kg and drop unit-bound values', () => {
  const s = cleanRecord('settings', { id: 'main', unit: 'stone', bodyWeight: 'heavy', rest: -5, barWeight: 20, plates: [20, 'x'], inc: { barbell: 2.5 }, sound: 'yes' });
  assert.equal(s.unit, 'kg');
  assert.equal(s.bodyWeight, null);
  assert.equal(s.rest, 90);
  assert.equal(s.barWeight, undefined);
  assert.equal(s.sound, undefined);
  const ok = cleanRecord('settings', { id: 'main', unit: 'lb', bodyWeight: 80, plates: [45, 'x', 25], inc: { barbell: 5, bad: -1 }, sound: false });
  assert.deepEqual(ok.plates, [45, 25]);
  assert.deepEqual(ok.inc, { barbell: 5 });
  assert.equal(ok.sound, false);
});

test('clean: exercise and program fields are limited to known values', () => {
  const e = cleanRecord('exercise', { id: 'c1', name_ar: 'x'.repeat(200), muscle: 'zzz', equipment: 'qq', mode: 'weird' });
  assert.equal(e.name_ar.length, 60);
  assert.equal(e.muscle, 'chest'); assert.equal(e.equipment, 'machine'); assert.equal(e.mode, 'total');
  const p = cleanRecord('program', { id: 'p2', name: '', days: [{ items: [{ ex: 'bench', sets: 99, min: 12, max: 6 }, { ex: null }] }, 'bad'] });
  assert.equal(p.name, 'برنامج');
  assert.equal(p.days.length, 1);
  assert.deepEqual({ ...p.days[0].items[0], ex: undefined }, { ex: undefined, sets: 10, min: 12, max: 12, rest: 90 });
});
