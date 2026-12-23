// Dec 23 asks: a program swap is kept, number boxes take 7.5 any way it's typed, rough calories at the end,
// and the live workout has undo/redo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanNumText, parseNum, workoutKcal } from '../js/core.js';

const src = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');

test('number boxes: 7.5 typed with a dot, a comma, ٫ or Arabic digits all read 7.5', () => {
  for (const s of ['7.5', '7,5', '٧٫٥', '7٫5', '۷.۵', ' 7.5 ']) { assert.equal(cleanNumText(s), '7.5', s); assert.equal(parseNum(s), 7.5, s); }
  assert.equal(cleanNumText('7.'), '7.');          // halfway to 7.5 stays as typed
  assert.equal(parseNum('7.'), 7);
  assert.equal(cleanNumText('1.2.3'), '1.23');
  assert.equal(cleanNumText('.5'), '0.5');
  assert.equal(cleanNumText('١٢', true), '12');     // reps: whole numbers only
  assert.equal(cleanNumText('12.5', true), '125');
  assert.equal(parseNum(''), null);
  assert.equal(parseNum('abc'), null);
});

test('no number box is <input type="number"> (it drops "7," "٧" and the "." of "7.")', () => {
  for (const f of ['screens/workout.js', 'screens/settings.js', 'screens/progress.js', 'screens/onboard.js', 'screens/picker.js']) {
    assert.ok(!/type="number"/.test(src(f)), f);
  }
  assert.match(src('kit.js'), /cleanNumText/);
  assert.match(src('kit.js'), /keepTyped/);
});

test('calories: MET × weight × time, time capped by the sets done', () => {
  const r = workoutKcal({ minutes: 60, sets: 18, kg: 80 });
  assert.equal(r.kcal, 400);                       // 5.0 × 80 × 1 h
  const left = workoutKcal({ minutes: 600, sets: 10, kg: 80 });
  assert.equal(left.minutes, 40);                  // left open for hours: 4 min a set at most
  const hard = workoutKcal({ minutes: 40, sets: 10, kg: 80, efforts: [3, 4, 3] });
  assert.equal(hard.met, 6);
  const easy = workoutKcal({ minutes: 40, sets: 10, kg: 80, efforts: [1, 1] });
  assert.equal(easy.met, 3.5);
  assert.equal(workoutKcal({ minutes: 30, sets: 0, kg: 80 }), null);
});

test('program editor: a swap button, and every change is kept without «احفظ»', () => {
  const p = src('screens/programs.js');
  assert.match(p, /data-a="swapRow"/);
  assert.match(p, /leave\(\) \{\s*persist\(\);/);
  assert.match(src('model.js'), /export function applySwapsToOpenWorkout/);
});

test('swap inside a workout stays today only; undo/redo buttons are there', () => {
  const w = src('screens/workout.js');
  const swap = w.slice(w.indexOf('    swap: () => {'), w.indexOf('    menu: () => {'));
  assert.ok(!/saveProgram|swapForGood/.test(swap), 'the today swap never touches the program');
  assert.match(swap, /origEx/);
  assert.match(w, /data-a="undo"/);
  assert.match(w, /data-a="redo"/);
});
