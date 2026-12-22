// Iron Log — a small drawing of the machine, cable set-up or equipment for each built-in exercise,
// so people can tell which machine, bench or bar to look for in the gym. No person in any drawing, so men and
// women see the same picture. The yellow part is the part you move.
// Drawn on a 100 x 100 grid, floor at y = 88. Exercises people add themselves get none.
import { L, isEn } from './i18n.js';
import { esc, en } from './ui.js';

// ---------- drawing ops: ['l', points, width, colour] line, ['c', x, y, r, width, colour, filled] circle,
// ['r', x0, y0, x1, y1, radius, colour, width, filled] box, ['k', x0, y0, x1, y1] weight stack.
// Colours: f frame, y the moving part, s cable/detail, g floor.
const l = (pts, w = 3, c = 'f') => ['l', pts, w, c];
const c = (x, y, r, w = 2.5, col = 'f', fill = false) => ['c', x, y, r, w, col, fill];
const r = (x0, y0, x1, y1, rad = 2, col = 'f', w = 2.5, fill = false) => ['r', x0, y0, x1, y1, rad, col, w, fill];
const k = (x0, y0, x1, y1) => ['k', x0, y0, x1, y1];
const FLOOR = l([[8, 88], [92, 88]], 2.5, 'g');

function chestPress(o = {}) {
  const out = [FLOOR, l([[70, 14], [70, 88]], 3)];
  if (!o.plates) out.push(k(74, 22, 88, 86));
  out.push(o.incline ? l([[14, 34], [26, 64]], 8) : o.decline ? l([[26, 26], [27, 64]], 8) : l([[22, 28], [26, 64]], 8));
  out.push(l([[26, 66], [46, 66]], 7), l([[36, 67], [36, 88]], 3));
  if (o.shoulder) out.push(l([[70, 18], [48, 24]], 3), l([[48, 18], [48, 30]], 4, 'y'));
  else if (o.decline) out.push(l([[70, 36], [50, 50]], 3), l([[50, 46], [50, 56]], 4, 'y'));
  else out.push(l([[70, 30], [50, 42]], 3), l([[50, 37], [50, 47]], 4, 'y'));
  if (o.plates) out.push(c(64, 30, 7, 2.6));
  return out;
}
function smith(bench) {
  const out = [FLOOR, l([[22, 10], [22, 88]], 3.5), l([[78, 10], [78, 88]], 3.5), l([[18, 10], [82, 10]], 3),
    l([[8, 40], [92, 40]], 4, 'y'), r(10, 30, 15, 50, 2, 'y', 0, true), r(85, 30, 90, 50, 2, 'y', 0, true),
    l([[22, 40], [26, 44]], 2.4), l([[78, 40], [74, 44]], 2.4)];
  if (bench === 'flat') out.push(l([[34, 70], [66, 70]], 6), l([[38, 71], [38, 88]], 2.5), l([[62, 71], [62, 88]], 2.5));
  if (bench === 'incline') out.push(l([[36, 50], [48, 72]], 7), l([[48, 73], [64, 73]], 6), l([[54, 74], [54, 88]], 2.5));
  if (bench === 'upright') out.push(l([[46, 46], [48, 70]], 7), l([[48, 72], [62, 72]], 6), l([[55, 73], [55, 88]], 2.5));
  if (bench === 'step') out.push(r(36, 78, 64, 88, 2, 'f', 0, true));
  return out;
}
const pecDeck = () => [FLOOR, l([[50, 88], [50, 68]], 3.5), l([[36, 68], [64, 68]], 7), r(43, 30, 57, 64, 4, 'f', 0, true),
  l([[50, 30], [50, 20]], 3), l([[22, 20], [78, 20]], 3), l([[24, 24], [24, 54]], 7, 'y'), l([[76, 24], [76, 54]], 7, 'y')];

// Cable attachments, drawn at (x, y).
function att(kind, x, y) {
  if (kind === 'rope') return [l([[x, y], [x - 5, y + 10]], 2.6, 'y'), l([[x, y], [x + 5, y + 10]], 2.6, 'y'), c(x - 5, y + 11, 1.8, 0, 'y', true), c(x + 5, y + 11, 1.8, 0, 'y', true)];
  if (kind === 'bar') return [l([[x - 9, y + 2], [x + 9, y + 2]], 3.4, 'y'), l([[x, y], [x, y + 2]], 2, 'y')];
  if (kind === 'long') return [l([[x - 15, y + 2], [x + 15, y + 2]], 3.4, 'y'), l([[x, y], [x, y + 2]], 2, 'y')];
  if (kind === 'v') return [l([[x - 6, y + 8], [x, y], [x + 6, y + 8]], 3.2, 'y')];
  if (kind === 'ankle') return [c(x, y + 4, 4, 2.8, 'y')];
  return [l([[x - 4, y + 3], [x + 4, y + 3]], 3.4, 'y'), l([[x - 4, y + 3], [x, y], [x + 4, y + 3]], 2, 'y')]; // d: one-hand handle
}
const PULLEY_Y = { high: 16, mid: 48, low: 80 };
// One cable tower, pulley at the top, middle or bottom.
function cable(pos, kind) {
  const py = PULLEY_Y[pos], hx = pos === 'high' ? 40 : 36, hy = pos === 'high' ? 50 : pos === 'mid' ? 48 : 52;
  return [FLOOR, k(70, 12, 86, 86), l([[66, 8], [66, 88]], 3), l([[62, 8], [88, 8]], 3), c(62, py, 3.2, 2.2),
    l([[62 - 2, py + (pos === 'high' ? 3 : pos === 'low' ? -3 : 0)], [hx, hy]], 1.4, 's'), ...att(kind, hx, hy)];
}
// Two towers facing each other.
function crossover(pos, bench) {
  const py = PULLEY_Y[pos], hy = pos === 'low' ? 46 : 58;
  const out = [FLOOR, k(8, 12, 20, 86), k(80, 12, 92, 86), l([[14, 8], [86, 8]], 3), c(24, py, 3, 2.2), c(76, py, 3, 2.2),
    l([[26, py], [42, hy]], 1.4, 's'), l([[74, py], [58, hy]], 1.4, 's'), ...att('d', 42, hy), ...att('d', 58, hy)];
  if (bench) out.push(l([[38, 80], [62, 80]], 5), l([[44, 81], [44, 88]], 2.5), l([[56, 81], [56, 88]], 2.5));
  return out;
}
function latPulldown(kind) {
  const out = [FLOOR, k(64, 40, 80, 86), l([[80, 10], [80, 88]], 3.2), l([[30, 12], [82, 12]], 3), c(32, 16, 3.4, 2.2),
    l([[36, 88], [36, 70]], 3), l([[24, 70], [46, 70]], 6), l([[42, 70], [42, 58]], 2.5), l([[30, 57], [46, 57]], 5)];
  if (kind === 'bar') out.push(l([[32, 20], [32, 36]], 1.4, 's'), l([[12, 40], [16, 36], [48, 36], [52, 40]], 3.4, 'y'));
  else out.push(l([[32, 20], [32, 34]], 1.4, 's'), ...att(kind, 32, 34));
  return out;
}
function seatedRow(kind) {
  const out = [FLOOR, k(76, 22, 90, 86), l([[72, 14], [72, 88]], 3), l([[12, 72], [52, 72]], 6), l([[18, 73], [18, 88]], 2.5),
    l([[46, 73], [46, 88]], 2.5), l([[58, 82], [62, 62]], 4), c(72, 80, 3, 2.2), l([[69, 79], [40, 62]], 1.4, 's')];
  if (kind === 'bar') out.push(l([[40, 54], [40, 70]], 3.4, 'y'));
  else if (kind === 'd') out.push(l([[38, 58], [38, 66]], 3.4, 'y'));
  else out.push(l([[34, 56], [40, 62], [34, 68]], 3.2, 'y'));
  return out;
}
const assisted = () => [FLOOR, k(76, 30, 90, 86), l([[72, 10], [72, 88]], 3.2), l([[36, 12], [74, 12]], 3), l([[36, 12], [36, 20]], 3.4),
  l([[44, 44], [60, 44]], 3.4), l([[72, 72], [56, 64]], 3), l([[36, 64], [56, 64]], 6, 'y')];
const tBar = () => [FLOOR, l([[30, 86], [86, 86]], 4), c(14, 84, 3, 2.4), l([[14, 84], [70, 46]], 3.4), r(66, 32, 74, 58, 2, 'f', 0, true), l([[52, 62], [62, 52]], 4, 'y')];
const chestSupported = () => [FLOOR, l([[20, 12], [20, 88]], 3), l([[32, 38], [48, 70]], 9), l([[48, 72], [64, 72]], 6), l([[54, 73], [54, 88]], 2.5),
  l([[20, 20], [26, 56]], 3), l([[22, 58], [32, 58]], 4, 'y')];
const highRow = () => [FLOOR, l([[78, 8], [78, 88]], 3.2), l([[40, 72], [62, 72]], 6), l([[50, 73], [50, 88]], 2.5), l([[42, 60], [58, 60]], 5),
  l([[78, 12], [44, 20]], 3), l([[44, 20], [36, 32]], 3), l([[32, 30], [40, 34]], 4, 'y')];
const hack = () => [FLOOR, l([[66, 86], [30, 16]], 3.2), l([[72, 84], [36, 14]], 1.6, 's'), l([[30, 16], [30, 88]], 3),
  l([[56, 64], [43, 38]], 8), l([[42, 36], [52, 31]], 6, 'y'), l([[47, 47], [57, 42]], 2.5), l([[66, 86], [86, 78]], 5), l([[80, 80], [80, 88]], 2.5)];
const beltSquat = () => [FLOOR, l([[16, 76], [70, 76]], 5), l([[22, 77], [22, 88]], 2.5), l([[64, 77], [64, 88]], 2.5), l([[20, 46], [20, 76]], 3),
  l([[16, 46], [26, 46]], 3), l([[88, 54], [48, 62]], 3.4, 'y'), l([[48, 62], [48, 70]], 1.6, 's'), c(48, 70, 3.2, 2.4, 'y'), c(88, 54, 3, 2.4)];
const legPress = () => [FLOOR, l([[42, 86], [86, 30]], 3.2), l([[48, 86], [92, 34]], 1.6, 's'), l([[86, 30], [86, 88]], 3), l([[56, 74], [56, 88]], 2.5),
  l([[14, 58], [28, 78]], 8), l([[28, 79], [44, 79]], 7), l([[30, 80], [30, 88]], 3), l([[56, 46], [74, 62]], 5, 'y'), l([[65, 54], [72, 48]], 3), c(77, 44, 7, 2.6)];
const legExt = () => [FLOOR, k(74, 20, 88, 86), l([[18, 30], [22, 64]], 8), l([[22, 66], [48, 66]], 7), l([[34, 67], [34, 88]], 3),
  c(52, 62, 2.8, 2.2), l([[52, 62], [58, 78]], 3), c(58, 80, 5.5, 0, 'y', true), l([[52, 62], [72, 44]], 1.4, 's')];
const seatedCurl = () => [FLOOR, k(72, 20, 88, 86), l([[16, 34], [22, 64]], 8), l([[22, 66], [50, 66]], 7), l([[36, 67], [36, 88]], 3),
  l([[34, 54], [52, 54]], 5), c(56, 50, 2.8, 2.2), l([[56, 50], [60, 74]], 3), c(60, 76, 5.5, 0, 'y', true), l([[56, 50], [72, 40]], 1.4, 's')];
const lyingCurl = () => [FLOOR, k(76, 20, 90, 86), l([[12, 60], [40, 56], [62, 60]], 7), l([[22, 60], [22, 88]], 2.5), l([[54, 61], [54, 88]], 2.5),
  c(66, 62, 2.8, 2.2), l([[66, 62], [68, 48]], 3), c(68, 46, 5.5, 0, 'y', true)];
const standingCurl = () => [FLOOR, k(74, 20, 88, 86), l([[30, 28], [30, 62]], 8), l([[30, 64], [30, 88]], 3), l([[42, 62], [48, 62]], 5),
  c(52, 66, 2.6, 2.2), l([[52, 66], [54, 80]], 3), c(54, 82, 5, 0, 'y', true), l([[22, 88], [44, 88]], 4)];
function hipMachine(out_) {
  const base = [FLOOR, l([[50, 88], [50, 70]], 3.5), l([[32, 68], [68, 68]], 7), r(42, 30, 58, 64, 4, 'f', 0, true),
    l([[36, 72], [30, 80]], 2.5), l([[64, 72], [70, 80]], 2.5), l([[28, 56], [30, 78]], 7, 'y'), l([[72, 56], [70, 78]], 7, 'y')];
  return out_
    ? base.concat([l([[18, 64], [12, 66]], 2, 's'), l([[82, 64], [88, 66]], 2, 's'), l([[14, 62], [12, 66], [16, 68]], 1.8, 's'), l([[86, 62], [88, 66], [84, 68]], 1.8, 's')])
    : base.concat([l([[12, 66], [18, 64]], 2, 's'), l([[88, 66], [82, 64]], 2, 's'), l([[16, 61], [18, 64], [15, 67]], 1.8, 's'), l([[84, 61], [82, 64], [85, 67]], 1.8, 's')]);
}
const calfStand = () => [FLOOR, l([[62, 12], [62, 88]], 3.2), l([[56, 30], [62, 30]], 3), l([[38, 30], [56, 30]], 6, 'y'), r(34, 78, 56, 88, 2, 'f', 0, true)];
const calfSeat = () => [FLOOR, l([[18, 62], [42, 62]], 7), l([[30, 63], [30, 88]], 3), c(72, 58, 2.6, 2.2), l([[72, 58], [58, 50]], 3), l([[40, 50], [58, 50]], 6, 'y'), r(46, 78, 64, 88, 2, 'f', 0, true)];
const calfDonkey = () => [FLOOR, l([[70, 30], [70, 88]], 3), l([[30, 40], [64, 44]], 7, 'y'), l([[64, 44], [70, 44]], 3), r(28, 78, 50, 88, 2, 'f', 0, true), l([[22, 50], [22, 88]], 3), l([[18, 50], [28, 50]], 3)];
const preacher = () => [FLOOR, l([[30, 88], [30, 66]], 3), l([[20, 66], [40, 66]], 6), l([[40, 40], [58, 58]], 9), l([[58, 60], [58, 88]], 3), l([[62, 34], [68, 40]], 3.4, 'y'), c(65, 37, 3, 0, 'y', true)];
const machineCurl = () => [FLOOR, k(76, 24, 90, 86), l([[30, 88], [30, 66]], 3), l([[20, 66], [40, 66]], 6), l([[40, 40], [58, 58]], 9), l([[58, 60], [58, 88]], 3), c(62, 58, 2.6, 2.2), l([[62, 58], [66, 38]], 3), l([[62, 36], [70, 36]], 4, 'y')];
const backExt = () => [FLOOR, k(74, 22, 88, 86), l([[24, 70], [48, 70]], 6), l([[36, 71], [36, 88]], 3), l([[22, 38], [24, 66]], 8, 'y'), l([[24, 46], [70, 30]], 1.4, 's'), l([[54, 82], [64, 82]], 4)];
const hipThrustM = () => [FLOOR, l([[14, 66], [36, 62]], 7), l([[24, 67], [24, 88]], 2.5), l([[40, 82], [70, 82]], 5), l([[78, 40], [78, 88]], 3), l([[78, 46], [66, 62]], 3), l([[46, 62], [66, 62]], 7, 'y')];
const latRaiseM = () => [FLOOR, l([[50, 88], [50, 70]], 3.5), l([[36, 70], [64, 70]], 7), r(44, 30, 56, 66, 4, 'f', 0, true), c(34, 28, 2.6, 2.2), c(66, 28, 2.6, 2.2),
  l([[30, 32], [24, 54]], 6, 'y'), l([[70, 32], [76, 54]], 6, 'y'), l([[16, 40], [16, 32]], 1.8, 's'), l([[13, 35], [16, 32], [19, 35]], 1.8, 's'), l([[84, 40], [84, 32]], 1.8, 's'), l([[81, 35], [84, 32], [87, 35]], 1.8, 's')];
const crunchM = () => [FLOOR, k(74, 22, 88, 86), l([[70, 14], [70, 88]], 3), l([[30, 70], [54, 70]], 6), l([[42, 71], [42, 88]], 3), l([[26, 40], [30, 68]], 8), l([[70, 22], [40, 24]], 3), l([[40, 24], [48, 36]], 4, 'y')];
const captain = () => [FLOOR, l([[66, 10], [66, 88]], 3.2), l([[56, 88], [76, 88]], 4), l([[60, 24], [60, 60]], 8), l([[40, 30], [58, 30]], 6, 'y'), l([[40, 30], [40, 24]], 3), l([[62, 72], [76, 72]], 3)];
const dipsM = () => [FLOOR, k(74, 22, 88, 86), l([[28, 36], [30, 64]], 8), l([[30, 66], [50, 66]], 6), l([[40, 67], [40, 88]], 3), c(66, 40, 2.6, 2.2), l([[66, 40], [54, 58]], 3), l([[48, 60], [58, 60]], 4, 'y')];

// ---------- free weights and bodyweight: the tool, and the bench or bar the exercise needs ----------
const db1 = (x, y, s = 1) => [l([[x - 6 * s, y], [x + 6 * s, y]], 2.6, 'y'), r(x - 10 * s, y - 5 * s, x - 5.5 * s, y + 5 * s, 1.2, 'y', 0, true), r(x + 5.5 * s, y - 5 * s, x + 10 * s, y + 5 * s, 1.2, 'y', 0, true)];
const plate = (x, y, rad = 8) => [c(x, y, rad, 2.6, 'y'), c(x, y, 2, 0, 'y', true)];
const bbFront = (y, x0 = 8, x1 = 92) => [l([[x0, y], [x1, y]], 3.6, 'y'), r(x0 + 2, y - 10, x0 + 7, y + 10, 2, 'y', 0, true), r(x1 - 7, y - 10, x1 - 2, y + 10, 2, 'y', 0, true)];
function bench(angle = 'flat') {
  if (angle === 'incline') return [l([[24, 42], [40, 70]], 7), l([[40, 72], [62, 72]], 6), l([[30, 73], [30, 88]], 2.5), l([[56, 73], [56, 88]], 2.5)];
  if (angle === 'decline') return [l([[22, 58], [70, 72]], 7), l([[30, 62], [30, 88]], 2.5), l([[62, 74], [62, 88]], 2.5), c(16, 62, 3.4, 2.4)];
  if (angle === 'upright') return [l([[34, 34], [36, 68]], 7), l([[36, 70], [56, 70]], 6), l([[44, 71], [44, 88]], 2.5)];
  return [l([[20, 68], [72, 68]], 7), l([[26, 69], [26, 88]], 2.5), l([[66, 69], [66, 88]], 2.5)];
}
const bbBench = (angle) => [FLOOR, ...bench(angle), l([[76, 26], [76, 88]], 3), l([[72, 30], [76, 34]], 2.4), ...plate(70, angle === 'incline' ? 36 : 44)];
const dbBench = (angle) => [FLOOR, ...bench(angle), ...db1(angle === 'incline' ? 60 : angle === 'upright' ? 48 : 46, angle === 'upright' ? 22 : 38, 1.4)];
const bbSeat = () => [FLOOR, ...bench('upright'), l([[70, 20], [70, 88]], 3), ...plate(64, 26)];
const ezBench = () => [FLOOR, ...bench('flat'), l([[24, 40], [34, 40], [40, 36], [46, 44], [52, 36], [58, 44], [64, 40], [74, 40]], 3, 'y'), r(18, 32, 23, 48, 2, 'y', 0, true), r(75, 32, 80, 48, 2, 'y', 0, true)];
const dbPair = () => [FLOOR, ...db1(30, 66, 1.6), ...db1(70, 66, 1.6)];
const dbOne = () => [FLOOR, l([[50, 36], [50, 64]], 3.4, 'y'), r(38, 28, 62, 36, 2, 'y', 0, true), r(38, 64, 62, 72, 2, 'y', 0, true)];
const bbFloor = () => [FLOOR, ...bbFront(72)];
const rack = (barY = 38) => [FLOOR, l([[22, 10], [22, 88]], 3.5), l([[78, 10], [78, 88]], 3.5), l([[18, 10], [82, 10]], 3), l([[22, barY + 4], [28, barY + 4]], 2.4), l([[78, barY + 4], [72, barY + 4]], 2.4), ...bbFront(barY)];
const rackBox = () => [...rack(34), r(38, 70, 62, 88, 2, 'f', 0, true)];
const lowBar = () => [...rack(56)];
const ezStand = () => [FLOOR, l([[14, 66], [26, 66], [34, 60], [42, 72], [50, 60], [58, 72], [66, 60], [74, 66], [86, 66]], 3, 'y'), r(10, 56, 15, 76, 2, 'y', 0, true), r(85, 56, 90, 76, 2, 'y', 0, true)];
const trapBar = () => [FLOOR, l([[30, 64], [40, 54], [60, 54], [70, 64], [60, 74], [40, 74], [30, 64]], 3, 'y'), l([[40, 60], [40, 68]], 3, 'y'), l([[60, 60], [60, 68]], 3, 'y'), l([[12, 64], [30, 64]], 3, 'y'), l([[70, 64], [88, 64]], 3, 'y'), r(10, 54, 15, 74, 2, 'y', 0, true), r(85, 54, 90, 74, 2, 'y', 0, true)];
const landmine = () => [FLOOR, r(10, 80, 22, 88, 2, 'f', 0, true), c(16, 80, 2.6, 2.2), l([[16, 80], [72, 36]], 3.4, 'y'), ...plate(76, 33, 9)];
const pullBar = () => [FLOOR, l([[20, 20], [20, 88]], 3.5), l([[80, 20], [80, 88]], 3.5), l([[14, 20], [86, 20]], 4, 'y')];
const dipBars = () => [FLOOR, l([[24, 50], [24, 88]], 3), l([[76, 50], [76, 88]], 3), l([[34, 56], [34, 88]], 3), l([[66, 56], [66, 88]], 3),
  l([[20, 50], [44, 50]], 4, 'y'), l([[56, 50], [80, 50]], 4, 'y'), l([[30, 56], [42, 56]], 2.4, 's'), l([[58, 56], [70, 56]], 2.4, 's')];
const mat = () => [FLOOR, r(14, 80, 86, 86, 3, 'y', 0, true)];
const matDb = () => [...mat(), ...db1(32, 68, 1.4), ...db1(68, 68, 1.4)];
const benchBw = (angle = 'flat') => [FLOOR, ...bench(angle).map((op, i) => (i === 0 ? l(op[1], op[2], 'y') : op))];
const box = () => [FLOOR, r(32, 62, 68, 88, 3, 'f', 0, true), l([[32, 62], [68, 62]], 4, 'y')];
const step = () => [FLOOR, r(30, 74, 70, 88, 3, 'f', 0, true), l([[30, 74], [70, 74]], 4, 'y')];
const hipThrustBench = () => [FLOOR, l([[14, 60], [40, 60]], 7), l([[20, 61], [20, 88]], 2.5), l([[36, 61], [36, 88]], 2.5), ...plate(60, 76, 10)];
const romanChair = () => [FLOOR, l([[22, 88], [70, 40]], 3.4), l([[70, 40], [80, 88]], 3), l([[56, 46], [70, 34]], 7, 'y'), l([[26, 80], [34, 74]], 5), c(30, 84, 3, 2.2)];
const abWheel = () => [FLOOR, c(50, 72, 14, 3.4, 'y'), c(50, 72, 3, 0, 'y', true), l([[32, 72], [68, 72]], 3.4, 'f')];
const wall = () => [FLOOR, r(70, 8, 82, 88, 1, 'y', 0, true), l([[22, 66], [64, 66]], 2, 's'), l([[60, 62], [64, 66], [60, 70]], 2, 's')];
const dbPreacher = () => [FLOOR, l([[30, 88], [30, 66]], 3), l([[20, 66], [40, 66]], 6), l([[40, 40], [58, 58]], 9), l([[58, 60], [58, 88]], 3), ...db1(66, 36, 0.8)];

// exercise id -> [drawing, gym name of the machine (English), Arabic]
const NAMES = {
  chest: ['Chest Press', 'جهاز ضغط الصدر'], shoulder: ['Shoulder Press', 'جهاز ضغط الكتف'], hammer: ['Plate-Loaded Chest Press', 'جهاز الهمر'],
  smith: ['Smith Machine', 'جهاز السميث'], pec: ['Pec Deck', 'جهاز البيك دك (الفراشة)'], xover: ['Cable Crossover', 'كروس أوفر (برجين كابل)'],
  lat: ['Lat Pulldown', 'جهاز السحب الأمامي'], row: ['Seated Cable Row', 'جهاز السحب الأرضي'], assisted: ['Assisted Pull-up / Dip', 'جهاز العقلة والمتوازي بالمساعدة'],
  tbar: ['T-Bar Row', 'التي بار'], chestrow: ['Chest-Supported Row', 'جهاز التجديف المسنود'], highrow: ['High Row', 'جهاز الهاي رو'],
  hack: ['Hack Squat', 'جهاز الهاك'], pendulum: ['Pendulum Squat', 'جهاز البندولم'], vsquat: ['V-Squat', 'جهاز الفي سكوات'], belt: ['Belt Squat', 'جهاز سكوات الحزام'],
  legpress: ['Leg Press', 'جهاز الليج برس'], legext: ['Leg Extension', 'جهاز الرفرفة الأمامي'], seatedcurl: ['Seated Leg Curl', 'جهاز الخلفيات جالس'],
  lyingcurl: ['Lying Leg Curl', 'جهاز الخلفيات نايم'], standcurl: ['Standing Leg Curl', 'جهاز الخلفيات واقف'], hip: ['Hip Adduction / Abduction', 'جهاز الضمة والفتحة'],
  calfstand: ['Standing Calf Raise', 'جهاز السمانة واقف'], calfseat: ['Seated Calf Raise', 'جهاز السمانة جالس'], donkey: ['Donkey Calf Raise', 'جهاز سمانة الدونكي'],
  preacher: ['Preacher Curl Bench', 'دكة الباي الارتكاز'], mcurl: ['Biceps Curl Machine', 'جهاز الباي'], backext: ['Back Extension Machine', 'جهاز القطنية'],
  hipthrust: ['Hip Thrust Machine', 'جهاز الهيب ثراست'], latraise: ['Lateral Raise Machine', 'جهاز الرفرفة الجانبي'], crunch: ['Ab Crunch Machine', 'جهاز البطن'],
  captain: ["Captain's Chair", 'الكرسي الروماني'], dips: ['Seated Dip Machine', 'جهاز المتوازي'], cable: ['Cable Station', 'برج الكابل'],
  bbflat: ['Flat Bench + Barbell', 'دكة مستوية وبار', 1], bbincline: ['Incline Bench + Barbell', 'دكة عالية وبار', 1], bbdecline: ['Decline Bench + Barbell', 'دكة مايلة لتحت وبار', 1],
  dbflat: ['Flat Bench + Dumbbells', 'دكة مستوية ودمبل', 1], dbincline: ['Incline Bench + Dumbbells', 'دكة عالية ودمبل', 1], dbdecline: ['Decline Bench + Dumbbells', 'دكة مايلة لتحت ودمبل', 1],
  dbseat: ['Upright Bench + Dumbbells', 'دكة بضهر واقف ودمبل', 1], bbseat: ['Upright Bench + Barbell', 'دكة بضهر واقف وبار', 1], ezbench: ['Flat Bench + EZ Bar', 'دكة مستوية وبار زجزاج (EZ)', 1],
  dbpair: ['Dumbbells', 'دمبل', 1], dbone: ['One Dumbbell', 'دمبل واحد', 1], barbell: ['Barbell', 'بار', 1], rack: ['Squat Rack + Barbell', 'راك السكوات وبار', 1],
  rackbox: ['Squat Rack + Box', 'راك وبوكس', 1], lowbar: ['Bar in a Rack (low)', 'بار واطي على الراك', 1], ez: ['EZ Bar', 'بار زجزاج (EZ)', 1], trap: ['Trap Bar (Hex Bar)', 'التراب بار (البار السداسي)', 1],
  landmine: ['Landmine', 'اللاند ماين', 1], pullbar: ['Pull-up Bar', 'بار العقلة', 1], dipbars: ['Dip Bars', 'المتوازي', 1], mat: ['Mat (no equipment)', 'مات، من غير أدوات', 1],
  matdb: ['Mat + Dumbbells', 'مات ودمبل', 1], benchbw: ['Flat Bench', 'دكة مستوية', 1], declinebw: ['Decline Bench', 'دكة مايلة لتحت', 1], box: ['Box', 'بوكس', 1], step: ['Step', 'سلمة (ستيب)', 1],
  hipbench: ['Bench + Barbell', 'دكة وبار', 1], roman: ['Roman Chair (45°)', 'الكرسي الروماني 45 درجة', 1], abwheel: ['Ab Wheel', 'عجلة البطن', 1], wall: ['Wall', 'حيطة', 1],
  dbpreacher: ['Preacher Bench + Dumbbell', 'دكة الارتكاز ودمبل', 1]
};
// [drawing ops, name key, cable details: [pulley position, attachment]]
const X = {
  machine_chest_press: [chestPress(), 'chest'], incline_machine_press: [chestPress({ incline: true }), 'chest'], decline_machine_press: [chestPress({ decline: true }), 'chest'],
  plate_loaded_chest_press: [chestPress({ plates: true }), 'hammer'], machine_shoulder_press: [chestPress({ shoulder: true }), 'shoulder'],
  smith_bench_press: [smith('flat'), 'smith'], smith_incline_press: [smith('incline'), 'smith'], smith_shoulder_press: [smith('upright'), 'smith'],
  smith_squat: [smith(), 'smith'], smith_split_squat: [smith(), 'smith'], smith_calf_raise: [smith('step'), 'smith'],
  pec_deck_fly: [pecDeck(), 'pec'], rear_delt_fly_machine: [pecDeck(), 'pec'],
  cable_crossover: [crossover('high'), 'xover', ['high', 'd']], high_to_low_cable_fly: [crossover('high'), 'xover', ['high', 'd']],
  mid_cable_fly: [crossover('mid'), 'xover', ['mid', 'd']], cable_chest_press: [crossover('mid'), 'xover', ['mid', 'd']],
  low_to_high_cable_fly: [crossover('low'), 'xover', ['low', 'd']], incline_cable_fly: [crossover('low', true), 'xover', ['low', 'd']],
  cable_rear_delt_fly: [crossover('mid'), 'xover', ['mid', 'd']], cable_y_raise: [crossover('low'), 'xover', ['low', 'd']],
  overhead_cable_curl: [crossover('high'), 'xover', ['high', 'd']],
  lat_pulldown: [latPulldown('bar'), 'lat', ['high', 'long']], reverse_grip_pulldown: [latPulldown('bar'), 'lat', ['high', 'long']],
  machine_pulldown: [latPulldown('bar'), 'lat'], close_grip_lat_pulldown: [latPulldown('v'), 'lat', ['high', 'v']],
  single_arm_cable_pulldown: [latPulldown('d'), 'lat', ['high', 'd']],
  seated_cable_row: [seatedRow('v'), 'row', ['low', 'v']], single_arm_cable_row: [seatedRow('d'), 'row', ['low', 'd']], wide_grip_cable_row: [seatedRow('bar'), 'row', ['low', 'long']],
  assisted_pull_ups: [assisted(), 'assisted'], assisted_dips: [assisted(), 'assisted'],
  t_bar_row: [tBar(), 'tbar'], chest_supported_row: [chestSupported(), 'chestrow'], high_row_machine: [highRow(), 'highrow'],
  hack_squat: [hack(), 'hack'], pendulum_squat: [hack(), 'pendulum'], v_squat: [hack(), 'vsquat'], belt_squat: [beltSquat(), 'belt'],
  leg_press: [legPress(), 'legpress'], single_leg_press: [legPress(), 'legpress'], leg_press_calf_raise: [legPress(), 'legpress'],
  leg_extension: [legExt(), 'legext'], seated_leg_curl: [seatedCurl(), 'seatedcurl'], lying_leg_curl: [lyingCurl(), 'lyingcurl'], standing_leg_curl: [standingCurl(), 'standcurl'],
  hip_adduction: [hipMachine(false), 'hip'], hip_abduction: [hipMachine(true), 'hip'],
  standing_calf_raise: [calfStand(), 'calfstand'], seated_calf_raise: [calfSeat(), 'calfseat'], donkey_calf_raise: [calfDonkey(), 'donkey'],
  preacher_curl: [preacher(), 'preacher'], machine_curl: [machineCurl(), 'mcurl'], machine_back_extension: [backExt(), 'backext'],
  machine_hip_thrust: [hipThrustM(), 'hipthrust'], machine_lateral_raise: [latRaiseM(), 'latraise'], machine_crunch: [crunchM(), 'crunch'],
  captains_chair_raise: [captain(), 'captain'], machine_dips: [dipsM(), 'dips']
};
const F = (ops, key) => [ops, key];
const FREE = {
  bbflat: [bbBench('flat'), 'barbell_bench_press close_grip_bench_press reverse_grip_bench'], bbincline: [bbBench('incline'), 'incline_barbell_bench_press'],
  bbdecline: [bbBench('decline'), 'decline_barbell_bench'], ezbench: [ezBench(), 'skull_crushers'],
  dbflat: [dbBench('flat'), 'db_bench_press db_fly hex_press db_skull_crushers db_pullover single_arm_db_row db_hip_thrust'],
  dbincline: [dbBench('incline'), 'incline_db_press incline_db_curl incline_db_fly incline_db_row incline_rear_delt_raise spider_curl y_raise'],
  dbdecline: [dbBench('decline'), 'decline_db_press'], dbseat: [dbBench('upright'), 'db_shoulder_press arnold_press seated_db_lateral_raise concentration_curl db_overhead_ext'],
  bbseat: [bbSeat(), 'seated_barbell_press'],
  dbpair: [dbPair(), 'db_shrugs db_lateral_raise walking_lunges db_romanian_deadlift db_bicep_curl hammer_curl standing_db_press single_arm_db_press db_front_raise bent_over_rear_delt_raise db_upright_row db_squat reverse_lunge single_leg_rdl zottman_curl cross_body_hammer db_kickback db_bent_over_row'],
  dbone: [dbOne(), 'goblet_squat sumo_squat wrist_curl reverse_wrist_curl db_side_bend'],
  barbell: [bbFloor(), 'barbell_row conventional_deadlift romanian_deadlift barbell_bicep_curl pendlay_row reverse_grip_row barbell_shrugs barbell_front_raise barbell_upright_row sumo_deadlift drag_curl reverse_curl'],
  rack: [rack(), 'back_squat front_squat overhead_barbell_press push_press good_morning rack_pull z_press barbell_lunge'], rackbox: [rackBox(), 'box_squat'], lowbar: [lowBar(), 'inverted_row'],
  ez: [ezStand(), 'ez_overhead_ext'], trap: [trapBar(), 'trap_bar_deadlift'], landmine: [landmine(), 'landmine_press meadows_row'],
  pullbar: [pullBar(), 'pull_ups chin_ups neutral_grip_pull_ups hanging_leg_raise hanging_knee_raise dead_hang'], dipbars: [dipBars(), 'chest_dips tricep_dips'],
  mat: [mat(), 'push_ups plank floor_crunch wide_push_ups knee_push_ups diamond_push_ups superman bodyweight_squat jump_squat glute_bridge nordic_curl bicycle_crunch reverse_crunch lying_leg_raise v_ups dead_bug hollow_hold side_plank mountain_climbers russian_twist sissy_squat'],
  matdb: [matDb(), 'db_floor_press'], benchbw: [benchBw(), 'bench_dips bulgarian_split_squat incline_push_ups decline_push_ups'], declinebw: [benchBw('decline'), 'decline_crunch'],
  box: [box(), 'step_ups'], step: [step(), 'single_leg_calf_raise'], hipbench: [hipThrustBench(), 'hip_thrust'], roman: [romanChair(), 'back_extension glute_ham_raise'],
  abwheel: [abWheel(), 'ab_wheel_rollout'], wall: [wall(), 'wall_sit'], dbpreacher: [dbPreacher(), 'db_preacher_curl']
};
for (const [key, [ops, ids]] of Object.entries(FREE)) for (const id of ids.split(' ')) X[id] = [ops, key];
const C1 = (pos, kind) => [cable(pos, kind), 'cable', [pos, kind]];
Object.assign(X, {
  straight_arm_pulldown: C1('high', 'long'), rope_pullover: C1('high', 'rope'), face_pull: C1('high', 'rope'), tricep_pushdown: C1('high', 'bar'),
  tricep_rope_pushdown: C1('high', 'rope'), single_arm_pushdown: C1('high', 'd'), reverse_grip_pushdown: C1('high', 'bar'), cable_crunch: C1('high', 'rope'),
  cable_woodchopper: C1('high', 'd'), overhead_cable_tricep_ext: C1('mid', 'rope'), pallof_press: C1('mid', 'd'),
  cable_tricep_kickback: C1('low', 'd'), cable_bicep_curl: C1('low', 'bar'), single_arm_cable_curl: C1('low', 'd'), rope_hammer_curl: C1('low', 'rope'),
  bayesian_curl: C1('low', 'd'), cable_lateral_raise: C1('low', 'd'), cable_front_raise: C1('low', 'bar'), upright_row: C1('low', 'bar'),
  cable_shrugs: C1('low', 'bar'), cable_pull_through: C1('low', 'rope'), cable_glute_kickback: C1('low', 'ankle')
});
export const MACHINE_IDS = Object.keys(X);
export const machineOps = (id) => X[id]?.[0] || null;

const POS = { high: ['البكرة فوق', 'Pulley high'], mid: ['البكرة في النص', 'Pulley in the middle'], low: ['البكرة تحت', 'Pulley low'] };
const ATT = { bar: ['مسطرة', 'Straight bar'], long: ['مسطرة طويلة', 'Long bar'], rope: ['حبل', 'Rope'], d: ['مسكة إيد واحدة', 'Single handle'], v: ['مسكة V', 'V-handle'], ankle: ['حزام كاحل', 'Ankle strap'] };
// { en, ar, setup, tool } for an exercise with a drawing, else null. setup is the cable set-up in the current language.
export function machineInfo(ex) {
  const x = ex && X[ex.id];
  if (!x) return null;
  const [enName, arName, tool] = NAMES[x[1]];
  const setup = x[2] ? [POS[x[2][0]], ATT[x[2][1]]].map((p) => (isEn() ? p[1] : p[0])).join(' · ') : '';
  return { en: enName, ar: arName, setup, tool: !!tool };
}

// ---------- SVG ----------
const f1 = (v) => Math.round(v * 10) / 10;
function svgOp(op) {
  const [t] = op;
  if (t === 'l') return `<polyline class="mc-${op[3]}" points="${op[1].map((p) => p.map(f1).join(',')).join(' ')}" stroke-width="${op[2]}"/>`;
  if (t === 'c') return op[6] ? `<circle class="mc-${op[5]}-fill" cx="${op[1]}" cy="${op[2]}" r="${op[3]}"/>` : `<circle class="mc-${op[5]}" cx="${op[1]}" cy="${op[2]}" r="${op[3]}" stroke-width="${op[4]}"/>`;
  if (t === 'r') {
    const [, x0, y0, x1, y1, rad, col, w, fill] = op;
    return `<rect class="mc-${col}${fill ? '-fill' : ''}" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="${rad}"${fill ? '' : ` stroke-width="${w}"`}/>`;
  }
  if (t === 'k') {
    const [, x0, y0, x1, y1] = op;
    let s = `<rect class="mc-f" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="1.5" stroke-width="2.2"/>`;
    for (let y = y0 + 5; y < y1 - 2; y += 5) s += `<polyline class="mc-s" points="${x0 + 2},${y} ${x1 - 2},${y}" stroke-width="1.4"/>`;
    return s;
  }
  return '';
}
const cache = {};
function drawing(id) {
  if (!(id in cache)) cache[id] = X[id] ? X[id][0].map(svgOp).join('') : '';
  return cache[id];
}
// The machine drawing in a rounded tile, or '' for an exercise with none.
export function machineThumb(ex, size = 48) {
  const d = ex && drawing(ex.id);
  if (!d) return '';
  const info = machineInfo(ex);
  const label = L(`رسمة ${info.ar}`, `Drawing of the ${info.en}`);
  return `<svg class="mc" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${esc(label)}"><rect class="mc-bg" width="100" height="100" rx="18"/>${d}</svg>`;
}
// The big view: drawing, the machine's gym name and the cable set-up.
export function machineSheet(ex, name) {
  const info = machineInfo(ex);
  if (!info) return '';
  return `<div class="h3">${esc(name)}</div>
    <div class="mc-big mt16">${machineThumb(ex, 240)}</div>
    <div class="col mt16" style="gap:4px">
      <span class="small muted">${info.tool ? L('الأدوات', 'Equipment') : L('اسم الجهاز في الجيم', 'Name in the gym')}</span>
      <span class="bold">${en(info.en)}${isEn() ? '' : ` · ${esc(info.ar)}`}</span>
      ${info.setup ? `<span class="small muted2">${esc(info.setup)}</span>` : ''}
    </div>
    <p class="xs muted3 mt12">${L('الجزء الأصفر هو اللي بتحرّكه.', 'The yellow part is the part you move.')}</p>`;
}
