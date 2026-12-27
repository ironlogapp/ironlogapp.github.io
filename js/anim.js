// Iron Log — small looping motion graphic for each movement pattern (original line art, no outside media).
// Side view: angles in degrees, 0 = pointing down, 90 = forward (right), 180 = up, -90 = backward.
// Front view: angles measured outward from straight down, mirrored for the two sides.
import { isEn } from './i18n.js';

const L = { torso: 30, upper: 16, fore: 15, thigh: 20, shin: 19, head: 5, neck: 2.5 };
const GROUND = 94, G0 = 94;
const v = (a, len) => [Math.sin((a * Math.PI) / 180) * len, Math.cos((a * Math.PI) / 180) * len];
const add = (p, d) => [p[0] + d[0], p[1] + d[1]];
const sub = (p, d) => [p[0] - d[0], p[1] - d[1]];
const r1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;

// ---------- side-view skeleton ----------
// A side pose gives the hip, the torso angle (th) and where the hands and feet are; elbows and knees are solved.
// eb / kb pick the side the elbow / knee bends to (+1 or -1).
function ik(a, t, l1, l2, s) {
  let dx = t[0] - a[0], dy = t[1] - a[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d, uy = dy / d;
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const mid = [a[0] + ux * along + s * -uy * h, a[1] + uy * along + s * ux * h];
  return [mid, [a[0] + ux * d, a[1] + uy * d]];
}
// Forward kinematics: a joint angle for each segment, so a hinge joint traces a true arc.
function fk(a, a1, a2, l1, l2) { const m = add(a, v(a1, l1)); return [m, add(m, v(a2, l2))]; }
function side(q) {
  const hip = q.hip;
  const sh = add(hip, v(q.th, L.torso));
  const [el, hand] = q.ua != null ? fk(sh, q.ua, q.fa, L.upper, L.fore) : ik(sh, q.hand, L.upper, L.fore, q.eb ?? 1);
  const [knee, ankle] = q.tg != null ? fk(hip, q.tg, q.sn, L.thigh, L.shin) : ik(hip, q.foot, L.thigh, L.shin, q.kb ?? -1);
  const head = add(sh, v(q.th + (q.hd || 0), L.neck + L.head));
  const toe = add(ankle, v(q.ft ?? 90, 6));
  const P = { ankle, knee, hip, sh, el, hand, head, toe };
  if (q.tg2 != null) { [P.knee2, P.ankle2] = fk(hip, q.tg2, q.sn2, L.thigh, L.shin); P.toe2 = add(P.ankle2, v(q.ft2 ?? q.ft ?? 90, 6)); }
  else if (q.foot2) { [P.knee2, P.ankle2] = ik(hip, q.foot2, L.thigh, L.shin, q.kb2 ?? q.kb ?? -1); P.toe2 = add(P.ankle2, v(q.ft2 ?? q.ft ?? 90, 6)); }
  if (q.ua2 != null) [P.el2, P.hand2] = fk(sh, q.ua2, q.fa2, L.upper, L.fore);
  else if (q.hand2) [P.el2, P.hand2] = ik(sh, q.hand2, L.upper, L.fore, q.eb2 ?? q.eb ?? 1);
  return P;
}
function sidePaths(P) {
  let back = '';
  if (P.knee2) back += `M${pt(P.toe2)}L${pt(P.ankle2)}L${pt(P.knee2)}L${pt(P.hip)}`;
  if (P.el2) back += `M${pt(P.sh)}L${pt(P.el2)}L${pt(P.hand2)}`;
  const body = `M${pt(P.toe)}L${pt(P.ankle)}L${pt(P.knee)}L${pt(P.hip)}L${pt(P.sh)}M${pt(P.sh)}L${pt(P.el)}L${pt(P.hand)}`;
  return { body, back, head: P.head, hand: P.hand, hand2: P.hand2, ankle: P.ankle, ankle2: P.ankle2, hip: P.hip, sh: P.sh };
}

// ---------- front-view skeleton (both sides) ----------
function front(q) {
  const cx = 60, sw = 11, hw = 6;
  const tilt = q.tilt || 0;
  let hipC;
  if (q.root === 'hand') {
    const hand = [cx + q.hx, q.y], el = sub(hand, v(q.fa, L.fore)), sh = sub(el, v(q.ua, L.upper));
    hipC = [cx, sh[1] + L.torso];
  } else hipC = [cx, q.y];
  const shC = add(hipC, [Math.sin((tilt * Math.PI) / 180) * -L.torso, -Math.cos((tilt * Math.PI) / 180) * L.torso]);
  const sy = q.shr || 0;
  const tl = (tilt * Math.PI) / 180, ox = Math.cos(tl), oy = Math.sin(tl);
  const shR = [shC[0] + ox * sw, shC[1] + oy * sw - sy], shL = [shC[0] - ox * sw, shC[1] - oy * sw - sy];
  const hipR = [hipC[0] + hw, hipC[1]], hipL = [hipC[0] - hw, hipC[1]];
  const arm = (s, sign, ua, fa) => { const e = add(s, [sign * v(ua, L.upper)[0], v(ua, L.upper)[1]]); return [e, add(e, [sign * v(fa, L.fore)[0], v(fa, L.fore)[1]])]; };
  const tl2 = q.tgL ?? 1, sl2 = q.snL ?? 1;
  const leg = (h, sign) => { const k = add(h, [sign * v(q.tg, L.thigh * tl2)[0], v(q.tg, L.thigh * tl2)[1]]); return [k, add(k, [sign * v(q.sn, L.shin * sl2)[0], v(q.sn, L.shin * sl2)[1]])]; };
  const [elR, handR] = arm(shR, 1, q.ua + (q.uaR || 0), q.fa + (q.faR || 0)), [elL, handL] = arm(shL, -1, q.ua + (q.uaL || 0), q.fa + (q.faL || 0));
  const [kR, aR] = leg(hipR, 1), [kL, aL] = leg(hipL, -1);
  const head = add(shC, [Math.sin(tl) * (L.neck + L.head) * 1, -Math.cos(tl) * (L.neck + L.head) - sy * 0.3]);
  return { shR, shL, hipR, hipL, elR, elL, handR, handL, kR, kL, aR, aL, head, shC, hipC };
}
function frontPaths(P) {
  const body = `M${pt(P.shL)}L${pt(P.shR)}L${pt(P.hipR)}L${pt(P.hipL)}Z`
    + `M${pt(P.shR)}L${pt(P.elR)}L${pt(P.handR)}M${pt(P.shL)}L${pt(P.elL)}L${pt(P.handL)}`
    + `M${pt(P.hipR)}L${pt(P.kR)}L${pt(P.aR)}M${pt(P.hipL)}L${pt(P.kL)}L${pt(P.aL)}`;
  return { body, back: '', head: P.head, hand: P.handR, hand2: P.handL, hip: P.hipC, sh: P.shC };
}

// ---------- equipment ----------
const circ = (p, r) => `M${pt([p[0] - r, p[1]])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
function eqPath(list, F, frontView) {
  let d = '';
  for (const it of list || []) {
    const [k, ax, ay] = Array.isArray(it) ? it : [it];
    const h = F.hand, h2 = F.hand2;
    if (k === 'bar') d += frontView ? `M${pt([h2[0] - 9, h2[1]])}L${pt([h[0] + 9, h[1]])}` : circ(h, 6.5);
    else if (k === 'db') {
      const one = (p) => (frontView ? `M${pt([p[0] - 2, p[1] - 5])}h4v10h-4z` : `M${pt([p[0] - 5, p[1] - 2])}h10v4h-10z`);
      d += one(h) + (frontView && h2 ? one(h2) : '');
    } else if (k === 'wheel') d += circ([h[0], h[1] + 1], 4.5);
    else if (k === 'cable') d += `M${pt(h)}L${ax} ${ay}`;
    else if (k === 'cablefoot') d += `M${pt(F.ankle2 || F.ankle)}L${ax} ${ay}`;
    else if (k === 'towel') d += `M${pt(h)}L${pt(F.ankle2 || F.ankle)}`;
    else if (k === 'mat') d += `M${pt([F.ankle[0] - 5, G0])}h12`;
    else if (k === 'pad') d += circ(F.ankle, 3);
    else if (k === 'sole') d += `M${pt([F.ankle[0] - 7, F.ankle[1] - 7])}L${pt([F.ankle[0] + 7, F.ankle[1] + 7])}`;
  }
  return d;
}

// ---------- pattern poses ----------
// a = start of the rep, b = the other end. Static parts (bench, bar, cable machine) go in `props`.
const S = (o) => ({ view: 'side', ...o });
const Fv = (o) => ({ view: 'front', ...o });
const G = GROUND - 1;
const ST = { hip: [56, 55], th: 180, foot: [56, G], hand: [57, 56], kb: -1 };      // standing
const BENCH = 'M30 70h56v4h-56zM36 74v20M80 74v20';
const SEAT = 'M40 66h24v4h-24zM52 70v24M44 36v30';
const BAR = 'M20 -6h80';

export const PATTERNS = {
  bench: S({ props: BENCH, eq: ['bar'], a: { hip: [68, 66], th: -90, foot: [88, G], hand: [39, 36], eb: 1 }, b: { hip: [68, 66], th: -90, foot: [88, G], hand: [42, 58], eb: 1 } }),
  incline_press: S({ props: 'M56 73h18M58 71L36 43M66 73v21M44 54v40', eq: ['bar'], a: { hip: [60, 68], th: -145, foot: [86, G], hand: [44, 12], eb: 1 }, b: { hip: [60, 68], th: -145, foot: [86, G], hand: [50, 40], eb: 1 } }),
  chest_press: S({ props: SEAT + 'M92 20v74', a: { hip: [48, 64], th: 180, foot: [68, G], hand: [60, 38], eb: 1 }, b: { hip: [48, 64], th: 180, foot: [68, G], hand: [78, 36], eb: 1 } }),
  pushup: S({ a: { hip: [56, 73], th: 110, foot: [18, G], hand: [84, G], ft: -140, hd: -15, kb: 1 }, b: { hip: [58, 82], th: 100, foot: [20, G], hand: [84, G], ft: -140, hd: -15, eb: 1, kb: 1 } }),
  dip: S({ props: 'M44 46h28M70 46v48', a: { hip: [56, 45], th: 178, foot: [44, 76], hand: [58, 46], kb: -1 }, b: { hip: [54, 60], th: 165, foot: [42, 90], hand: [58, 46], eb: 1, kb: -1 } }),
  row: S({ eq: ['bar'], a: { hip: [48, 56], th: 115, foot: [56, G], hand: [75, 74] }, b: { hip: [48, 56], th: 115, foot: [56, G], hand: [60, 60], eb: 1 } }),
  row_seated: S({ props: 'M26 80h28v4h-28zM82 78v14M98 30v64', eq: [['cable', 98, 70]], a: { hip: [40, 78], th: 160, foot: [76, 86], hand: [80, 52], kb: -1 }, b: { hip: [40, 78], th: 182, foot: [76, 86], hand: [54, 62], eb: 1, kb: -1 } }),
  deadlift: S({ eq: ['bar'], a: { hip: [44, 67], th: 122, foot: [56, G], hand: [58, 84] }, b: { ...ST } }),
  hinge: S({ eq: ['bar'], a: { ...ST }, b: { hip: [46, 57], th: 100, foot: [56, G], hand: [72, 82] } }),
  back_ext: S({ props: 'M49 74l9 -9M20 94l10 -4M58 66l12 28', a: { hip: [54, 68], th: 132, foot: [26, G], hand: [70, 56], kb: 1, eb: 1, ft: 180 }, b: { hip: [54, 68], th: 60, foot: [26, G], hand: [74, 80], kb: 1, eb: 1, ft: 180 } }),
  superman: S({ a: { hip: [46, 90], th: 90, foot: [8, 91], hand: [104, 88], kb: 1, ft: 180, hd: 8 }, b: { hip: [46, 90], th: 80, foot: [9, 83], hand: [102, 74], kb: 1, ft: 180, hd: 20 } }),
  pullover: S({ props: 'M100 -8v6', eq: [['cable', 100, -4]], a: { hip: [54, 55], th: 165, foot: [58, G], ua: 148, fa: 150 }, b: { hip: [54, 55], th: 165, foot: [58, G], ua: 12, fa: 14 } }),
  front_raise: S({ eq: ['db'], a: { ...ST, ua: 6, fa: 8 }, b: { ...ST, ua: 92, fa: 94 } }),
  face_pull: S({ props: 'M104 20v12', eq: [['cable', 104, 26]], a: { ...ST, th: 176, hand: [86, 27] }, b: { ...ST, th: 176, hand: [63, 17], eb: 1 } }),
  squat: S({ eq: ['bar'], a: { ...ST, hand: [54, 27], eb: -1 }, b: { hip: [39, 77], th: 142, foot: [56, G], hand: [56, 53], eb: -1 } }),
  wall_sit: S({ static: true, props: 'M31 0v94', a: { hip: [36, 74], th: 180, foot: [56, G], hand: [50, 72], kb: -1 }, b: { hip: [36, 74], th: 180, foot: [56, G], hand: [50, 72], kb: -1 } }),
  leg_press: S({ props: 'M26 66l24 16M18 94l66 -66', eq: ['sole'], a: { hip: [50, 80], th: -120, foot: [70, 62], hand: [52, 84], kb: -1, ft: 135 }, b: { hip: [50, 80], th: -120, foot: [78, 52], hand: [52, 84], kb: -1, ft: 135 } }),
  leg_ext: S({ props: SEAT, eq: ['pad'], a: { hip: [50, 64], th: 178, tg: 88, sn: 10, hand: [48, 68], ft: 95 }, b: { hip: [50, 64], th: 178, tg: 88, sn: 86, hand: [48, 68], ft: 175 } }),
  leg_curl: S({ props: 'M24 80h60v4h-60zM30 84v10M78 84v10', eq: ['pad'], a: { hip: [60, 76], th: -90, tg: 92, sn: 90, hand: [36, 84], ft: 180, hd: 10 }, b: { hip: [60, 76], th: -90, tg: 98, sn: 168, hand: [36, 84], ft: 80, hd: 10 } }),
  leg_curl_seated: S({ props: SEAT, eq: ['pad'], a: { hip: [50, 64], th: 178, tg: 88, sn: 86, hand: [48, 68], ft: 175 }, b: { hip: [50, 64], th: 178, tg: 88, sn: -8, hand: [48, 68], ft: 80 } }),
  leg_curl_standing: S({ props: 'M74 30v64', a: { ...ST, th: 172, hand: [74, 40], tg2: 2, sn2: 0, ft2: 90 }, b: { ...ST, th: 172, hand: [74, 40], tg2: -6, sn2: -110, ft2: -170 } }),
  hip_thrust: S({ props: 'M8 78h24v16h-24z', eq: ['bar'], a: { hip: [54, 88], th: -119, foot: [82, G], hand: [56, 82], kb: -1 }, b: { hip: [61, 75], th: -90, foot: [82, G], hand: [62, 69], kb: -1 } }),
  glute_kickback: S({ props: 'M100 30v64', eq: [['cablefoot', 100, 90]], a: { ...ST, th: 168, hand: [76, 40], tg2: 4, sn2: 2, ft2: 90 }, b: { ...ST, th: 160, hand: [78, 42], tg2: -48, sn2: -62, ft2: 200 } }),
  calf: S({ eq: ['db'], a: { ...ST }, b: { hip: [56, 50], th: 180, foot: [56, 88], hand: [57, 51], ft: 40 } }),
  lunge: S({ eq: ['db'], a: { ...ST, foot2: [56, G] }, b: { hip: [52, 75], th: 180, foot: [72, G], hand: [53, 76], kb: -1, foot2: [30, 90], kb2: -1, ft2: 45 } }),
  nordic: S({ props: 'M22 88v6', a: { hip: [48, 70], th: 180, foot: [30, 92], hand: [52, 70], kb: -1, ft: 180 }, b: { hip: [63, 77], th: 120, foot: [30, 92], hand: [100, 82], kb: -1, ft: 180 } }),
  curl: S({ eq: ['db'], a: { ...ST, ua: 4, fa: 4 }, b: { ...ST, ua: 14, fa: 150 } }),
  pushdown: S({ props: 'M86 -8v6', eq: [['cable', 86, -4]], a: { ...ST, th: 172, ua: 10, fa: 125 }, b: { ...ST, th: 172, ua: 8, fa: 4 } }),
  overhead_ext: S({ eq: ['db'], a: { ...ST, ua: 172, fa: 178 }, b: { ...ST, ua: 166, fa: 332 } }),
  skull: S({ props: BENCH, eq: ['bar'], a: { hip: [68, 66], th: -90, foot: [88, G], ua: 182, fa: 180 }, b: { hip: [68, 66], th: -90, foot: [88, G], ua: 198, fa: 262 } }),
  tricep_kickback: S({ eq: ['db'], a: { hip: [48, 56], th: 115, foot: [56, G], ua: -78, fa: 4 }, b: { hip: [48, 56], th: 115, foot: [56, G], ua: -74, fa: -70 } }),
  wrist: S({ props: SEAT, eq: ['db'], a: { hip: [50, 64], th: 165, foot: [70, G], hand: [73, 67], eb: 1 }, b: { hip: [50, 64], th: 165, foot: [70, G], hand: [74, 59], eb: 1 } }),
  crunch: S({ a: { hip: [64, 90], th: -90, foot: [84, G], hand: [28, 86], eb: -1 }, b: { hip: [64, 90], th: -122, foot: [84, G], hand: [36, 70], eb: -1 } }),
  leg_raise_lying: S({ a: { hip: [58, 90], th: -90, tg: 88, sn: 88, hand: [40, 92], ft: 178 }, b: { hip: [58, 90], th: -90, tg: 172, sn: 172, hand: [40, 92], ft: 100 } }),
  leg_raise_hang: S({ props: BAR, a: { hip: [60, 55], th: 180, tg: 2, sn: 0, hand: [60, -6], ft: 90 }, b: { hip: [60, 55], th: 176, tg: 92, sn: 94, hand: [60, -6], ft: 180 } }),
  v_up: S({ a: { hip: [66, 90], th: -90, foot: [105, 91], hand: [6, 90], ft: 180 }, b: { hip: [66, 90], th: -140, foot: [88, 58], hand: [82, 54], ft: 120 } }),
  dead_bug: S({ a: { hip: [60, 90], th: -90, foot: [79, 70], hand: [30, 59], foot2: [79, 70], hand2: [30, 59], ft: 180 }, b: { hip: [60, 90], th: -90, foot: [79, 70], hand: [30, 59], foot2: [98, 88], hand2: [1, 88], ft: 180, ft2: 180 } }),
  plank: S({ static: true, a: { hip: [52, 83], th: 100, foot: [14, G], hand: [94, G], eb: 1, ft: -140, hd: -15 }, b: { hip: [52, 83], th: 100, foot: [14, G], hand: [94, G], eb: 1, ft: -140, hd: -15 } }),
  side_plank: S({ static: true, a: { hip: [52, 76], th: 118, foot: [18, G], hand: [80, G], hand2: [82, 32], ft: -140 }, b: { hip: [52, 76], th: 118, foot: [18, G], hand: [80, G], hand2: [82, 32], ft: -140 } }),
  mountain: S({ a: { hip: [56, 73], th: 110, foot: [18, G], hand: [84, G], ft: -140, hd: -15, kb: 1, foot2: [18, G] }, b: { hip: [56, 73], th: 110, foot: [18, G], hand: [84, G], ft: -140, hd: -15, kb: 1, foot2: [52, 88], kb2: -1, ft2: 150 } }),
  ab_wheel: S({ eq: ['wheel'], a: { hip: [44, 72], th: 135, foot: [24, 92], hand: [68, 84], kb: -1, ft: 180 }, b: { hip: [58, 84], th: 100, foot: [24, 92], hand: [114, 84], kb: -1, ft: 180 } }),
  pallof: S({ props: 'M106 30v20', eq: [['cable', 106, 40]], a: { ...ST, hand: [64, 40] }, b: { ...ST, hand: [86, 38] } }),

  // front view
  pullup: Fv({ props: BAR, a: { root: 'hand', hx: 21, y: -6, ua: 160, fa: 175, tg: 6, sn: 2 }, b: { root: 'hand', hx: 21, y: -6, ua: 105, fa: 175, tg: 6, sn: 2 } }),
  hang: Fv({ props: BAR, static: true, a: { root: 'hand', hx: 20, y: -6, ua: 162, fa: 175, tg: 4, sn: 2 }, b: { root: 'hand', hx: 20, y: -6, ua: 162, fa: 175, tg: 4, sn: 2 } }),
  pulldown: Fv({ props: 'M38 74h44v4h-44zM60 78v16M60 -8v6', a: { root: 'hip', y: 74, ua: 160, fa: 170, tg: 75, sn: 2, tgL: 0.35 }, b: { root: 'hip', y: 74, ua: 100, fa: 170, tg: 75, sn: 2, tgL: 0.35 } }),
  ohp: Fv({ eq: ['bar'], a: { root: 'hip', y: 55, ua: 95, fa: 175, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 165, fa: 172, tg: 4, sn: 0 } }),
  lateral_raise: Fv({ eq: ['db'], a: { root: 'hip', y: 55, ua: 12, fa: 12, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 88, fa: 92, tg: 4, sn: 0 } }),
  rear_fly: Fv({ eq: ['db'], a: { root: 'hip', y: 55, ua: 15, fa: 5, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 82, fa: 70, tg: 4, sn: 0 } }),
  upright_row: Fv({ eq: ['bar'], a: { root: 'hip', y: 55, ua: 8, fa: -12, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 100, fa: -40, tg: 4, sn: 0 } }),
  shrug: Fv({ eq: ['db'], a: { root: 'hip', y: 55, ua: 10, fa: 8, tg: 4, sn: 0, shr: 0 }, b: { root: 'hip', y: 55, ua: 10, fa: 8, tg: 4, sn: 0, shr: 7 } }),
  fly: Fv({ a: { root: 'hip', y: 55, ua: 85, fa: 90, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 40, fa: -100, tg: 4, sn: 0 } }),
  abduction: Fv({ props: 'M38 66h44v4h-44zM60 70v24', a: { root: 'hip', y: 64, ua: 20, fa: 20, tg: 8, sn: 0, tgL: 0.5 }, b: { root: 'hip', y: 64, ua: 20, fa: 20, tg: 48, sn: 0, tgL: 0.5 } }),
  adduction: Fv({ props: 'M38 66h44v4h-44zM60 70v24', a: { root: 'hip', y: 64, ua: 20, fa: 20, tg: 48, sn: 0, tgL: 0.5 }, b: { root: 'hip', y: 64, ua: 20, fa: 20, tg: 8, sn: 0, tgL: 0.5 } }),
  rotation: Fv({ eq: ['db'], a: { root: 'hip', y: 64, tilt: -12, ua: 40, fa: 75, uaR: -10, uaL: 30, tg: 70, sn: 5, tgL: 0.4 }, b: { root: 'hip', y: 64, tilt: 12, ua: 40, fa: 75, uaR: 30, uaL: -10, tg: 70, sn: 5, tgL: 0.4 } }),
  side_bend: Fv({ eq: ['db'], a: { root: 'hip', y: 55, tilt: -12, ua: 8, fa: 6, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, tilt: 14, ua: 8, fa: 6, tg: 4, sn: 0 } })
};

// Exercises whose movement differs from their family's: their own drawing (the how-to text stays the family's).
const BOX = 'M24 74h18v20h-18z';
const PAD_BENCH = 'M10 76h26v4h-26zM14 80v14M32 80v14';
const SQ_BOTTOM = { hip: [39, 77], th: 142, foot: [56, G] };
export const VARIANTS = {
  landmine: S({ eq: [['cable', 114, 92]], a: { ...ST, th: 172, hand: [63, 30], eb: -1, foot2: [40, G] }, b: { ...ST, th: 168, hand: [86, 6], eb: -1, foot2: [40, G] } }),
  calf_seated: S({ props: 'M28 72h26v4h-26zM40 76v18', eq: [['cable', 72, 64]], a: { hip: [48, 74], th: 178, tg: 90, sn: 0, ft: 90, hand: [66, 72] }, b: { hip: [48, 74], th: 178, tg: 102, sn: -4, ft: 50, hand: [66, 68] } }),
  calf_leg_press: S({ props: 'M26 66l24 16M18 94l66 -66', eq: ['sole'], a: { hip: [50, 80], th: -120, foot: [78, 52], hand: [52, 84], kb: -1, ft: 135 }, b: { hip: [50, 80], th: -120, foot: [80, 50], hand: [52, 84], kb: -1, ft: 100 } }),
  squat_front: S({ eq: ['bar'], a: { ...ST, hand: [62, 28], eb: -1 }, b: { hip: [41, 77], th: 148, foot: [56, G], hand: [62, 54], eb: -1 } }),
  squat_goblet: S({ eq: ['db'], a: { ...ST, hand: [63, 36], eb: -1 }, b: { hip: [41, 77], th: 148, foot: [56, G], hand: [63, 62], eb: -1 } }),
  squat_bw: S({ a: { ...ST, ua: 90, fa: 90 }, b: { ...SQ_BOTTOM, ua: 96, fa: 94 } }),
  squat_box: S({ props: BOX, a: { ...ST, ua: 90, fa: 90 }, b: { hip: [38, 73], th: 138, foot: [56, G], ua: 96, fa: 94 } }),
  squat_db: S({ eq: ['db'], a: { ...ST, ua: 0, fa: 0 }, b: { ...SQ_BOTTOM, ua: -2, fa: -2 } }),
  good_morning: S({ eq: ['bar'], a: { ...ST, hand: [54, 27], eb: -1 }, b: { hip: [44, 56], th: 100, foot: [56, G], hand: [71, 48], eb: -1 } }),
  rdl_single: S({ eq: ['db'], a: { hip: [56, 55], th: 180, foot: [56, G], ua: 0, fa: 0, tg2: 0, sn2: 0, ft2: 90 }, b: { hip: [52, 57], th: 96, foot: [56, G], ua: 0, fa: 0, tg2: -82, sn2: -86, ft2: 180 } }),
  pull_through: S({ props: 'M2 70v24', eq: [['cable', 4, 86]], a: { hip: [46, 57], th: 102, foot: [56, G], hand: [52, 84] }, b: { ...ST, hand: [60, 60] } }),
  glute_bridge: S({ a: { hip: [58, 91], th: -92, foot: [80, G], hand: [42, 92], kb: -1 }, b: { hip: [61, 76], th: -62, foot: [80, G], hand: [42, 92], kb: -1 } }),
  split_squat_bench: S({ props: PAD_BENCH, eq: ['db'], a: { hip: [52, 57], th: 180, foot: [72, G], tg2: -40, sn2: -6, ft2: -130, ua: 0, fa: 0 }, b: { hip: [48, 74], th: 174, foot: [72, G], tg2: -62, sn2: -100, ft2: -150, ua: 0, fa: 0 } }),
  step_up: S({ props: 'M58 72h40v22h-40z', eq: ['db'], k: [
    { hip: [44, 55], th: 180, foot: [44, G], foot2: [72, 71], ua: 0, fa: 0, kb: -1, kb2: -1 },
    { hip: [60, 44], th: 172, foot: [72, 71], foot2: [50, 80], ua: 0, fa: 0, kb: -1, kb2: -1 },
    { hip: [72, 33], th: 180, foot: [72, 71], foot2: [76, 71], ua: 0, fa: 0, kb: -1, kb2: -1 }] }),
  lunge_bar: S({ eq: ['bar'], a: { ...ST, hand: [54, 27], eb: -1, foot2: [56, G] }, b: { hip: [52, 75], th: 180, foot: [72, G], hand: [50, 47], eb: -1, kb: -1, foot2: [30, 90], kb2: -1, ft2: 45 } }),
  curl_preacher: S({ props: 'M30 70h22v4h-22zM40 74v20M44 45L62 59M58 57v37', eq: ['db'], a: { hip: [42, 70], th: 172, foot: [62, G], ua: 52, fa: 56 }, b: { hip: [42, 70], th: 172, foot: [62, G], ua: 52, fa: 164 } }),
  curl_concentration: S({ props: 'M24 72h28v4h-28zM36 76v18', eq: ['db'], a: { hip: [42, 72], th: 140, foot: [72, G], ua: 6, fa: 4 }, b: { hip: [42, 72], th: 140, foot: [72, G], ua: 8, fa: 140 } }),
  curl_incline: S({ props: 'M40 72h28v4h-28zM54 76v18M60 72L42 40', eq: ['db'], a: { hip: [58, 70], th: -152, foot: [82, G], ua: -8, fa: -6 }, b: { hip: [58, 70], th: -152, foot: [82, G], ua: -4, fa: 130 } }),
  curl_spider: S({ props: 'M30 80L66 44M46 64v30', eq: ['db'], a: { hip: [36, 76], th: 134, foot: [26, G], ua: 2, fa: 2 }, b: { hip: [36, 76], th: 134, foot: [26, G], ua: 6, fa: 150 } }),
  row_one_arm: S({ props: 'M44 70h48v4h-48zM50 74v20M86 74v20', eq: ['db'], a: { hip: [36, 58], th: 94, foot: [24, G], foot2: [56, 69], kb2: -1, ft2: -90, hand2: [80, 70], ua: 2, fa: 0 }, b: { hip: [36, 58], th: 94, foot: [24, G], foot2: [56, 69], kb2: -1, ft2: -90, hand2: [80, 70], ua: -60, fa: 8 } }),
  row_inverted: S({ props: 'M66 40h30M92 40v54', a: { hip: [49.6, 81.6], th: 108.7, foot: [16, G], hand: [80, 40], ft: 160, kb: 1 }, b: { hip: [45.9, 70.9], th: 126.5, foot: [16, G], hand: [80, 40], ft: 160, kb: 1, eb: -1 } }),
  dip_bench: S({ props: 'M14 62h28v4h-28zM18 66v28M38 66v28', a: { hip: [44, 66], th: 178, foot: [70, G], hand: [37, 62], kb: -1 }, b: { hip: [44, 80], th: 178, foot: [70, G], hand: [37, 62], kb: -1, eb: -1 } }),
  crunch_cable: S({ props: 'M74 -8v6', eq: [['cable', 74, -4]], a: { hip: [56, 72], th: 176, foot: [32, G], hand: [62, 22], kb: 1, ft: 180 }, b: { hip: [56, 72], th: 112, foot: [32, G], hand: [86, 58], kb: 1, ft: 180 } }),
  pushup_knee: S({ a: { hip: [64, 81], th: 127, tg: -53, sn: -130, hand: [92, G], ft: -150, hd: -15 }, b: { hip: [67.7, 89.4], th: 100, tg: -80, sn: -130, hand: [92, G], eb: 1, ft: -150, hd: -15 } }),
  pushup_incline: S({ props: 'M76 70h28v4h-28zM80 74v20M100 74v20', a: { hip: [48, 66], th: 122, foot: [14, G], hand: [86, 70], ft: -140, hd: -15, kb: 1 }, b: { hip: [52, 71], th: 112, foot: [14, G], hand: [86, 70], eb: 1, ft: -140, hd: -15, kb: 1 } }),
  pushup_decline: S({ props: 'M4 64h28v4h-28zM8 68v26M28 68v26', a: { hip: [54, 70], th: 100, foot: [20, 64], hand: [86, G], ft: -150, hd: -15, kb: 1 }, b: { hip: [56, 78], th: 92, foot: [20, 64], hand: [86, G], eb: 1, ft: -150, hd: -15, kb: 1 } }),
  knee_raise_hang: S({ props: BAR, a: { hip: [60, 55], th: 180, tg: 2, sn: 0, hand: [60, -6], ft: 90 }, b: { hip: [60, 55], th: 176, tg: 100, sn: 8, hand: [60, -6], ft: 100 } }),
  rack_pull: S({ props: 'M48 72h4v22h-4zM70 72h4v22h-4z', eq: ['bar'], a: { hip: [48, 62], th: 140, foot: [56, G], hand: [59, 72] }, b: { ...ST } }),
  pullover_db: S({ props: BENCH, eq: ['db'], a: { hip: [68, 66], th: -90, foot: [88, G], ua: 182, fa: 184 }, b: { hip: [68, 66], th: -90, foot: [88, G], ua: 262, fa: 266 } }),
  floor_press: S({ eq: ['bar'], a: { hip: [68, 90], th: -90, foot: [88, G], hand: [39, 60], eb: 1, kb: -1 }, b: { hip: [68, 90], th: -90, foot: [88, G], hand: [41, 82], eb: 1, kb: -1 } }),
  // ---------- no-equipment home program ----------
  hm_pushup_wall: S({ props: 'M97 0v94', a: { hip: [58.1, 54.9], th: 168, foot: [50, G], hand: [95, 31], eb: 1 }, b: { hip: [66, 57.4], th: 156, foot: [50, G], hand: [95, 31], eb: 1 } }),
  hm_pushup_high: S({ props: 'M86 53h26v4h-26zM90 57v37M108 57v37', a: { hip: [52.4, 61.1], th: 145, foot: [30, G], hand: [93, 53], ft: 120, eb: 1 }, b: { hip: [59.9, 67.9], th: 130, foot: [30, G], hand: [93, 53], ft: 120, eb: 1 } }),
  hm_tri_wall: S({ props: 'M97 0v94', a: { hip: [58.1, 54.9], th: 168, foot: [50, G], ua: 100, fa: 100 }, b: { hip: [64, 56.6], th: 159, foot: [50, G], ua: 70, fa: 150 } }),
  hm_tri_sofa: S({ props: 'M82 66h28v4h-28zM86 70v24M106 70v24', a: { hip: [48, 64], th: 128, foot: [22, G], hand: [92, 66], ft: 120, eb: 1 }, b: { hip: [52, 69], th: 116, foot: [22, G], hand: [92, 66], ft: 120, eb: 1 } }),
  hm_tri_floor: S({ a: { hip: [52, 73], th: 110, foot: [14, G], hand: [92, G], ft: -140, hd: -15, kb: 1 }, b: { hip: [50, 81], th: 100, foot: [14, G], ua: 4, fa: 88, ft: -140, hd: -15, kb: 1 } }),
  hm_pike: S({ a: { hip: [55, 60], th: 54, foot: [34, G], hand: [105, G], ft: 120, eb: 1 }, b: { hip: [65, 68], th: 68, foot: [34, G], hand: [105, G], ft: 120, eb: 1 } }),
  hm_pike_box: S({ props: 'M102 74h16v20h-16z', a: { hip: [52, 58], th: 72, foot: [34, G], hand: [110, 74], ft: 120, eb: 1 }, b: { hip: [61, 66], th: 80, foot: [34, G], hand: [110, 74], ft: 120, eb: 1 } }),
  hm_pike_feet: S({ props: 'M8 66h26v4h-26zM12 70v24M30 70v24', a: { hip: [55, 40], th: 28, foot: [25, 65], hand: [84, G], ft: 180, eb: 1 }, b: { hip: [60, 48], th: 38, foot: [25, 65], hand: [84, G], ft: 180, eb: 1 } }),
  hm_row_wall: S({ props: 'M24 0v94', a: { hip: [37, 57], th: 187, foot: [52, G], ua: -30, fa: 90 }, b: { hip: [38, 56.5], th: 174, foot: [52, G], ua: -66, fa: 86 } }),
  hm_row_floor: S({ a: { hip: [62, 90], th: -90, foot: [82, G], ua: 78, fa: 180, kb: -1 }, b: { hip: [62, 87], th: -102, foot: [82, G], ua: 50, fa: 180, kb: -1 } }),
  hm_row_floor_straight: S({ a: { hip: [62, 90], th: -90, foot: [101, 91], ua: 78, fa: 180, kb: -1, ft: 170 }, b: { hip: [62, 86], th: -101, foot: [100, 92], ua: 50, fa: 180, kb: -1, ft: 170 } }),
  hm_ytw: S({ a: { hip: [46, 90], th: 90, foot: [8, 91], hand: [106.8, 91], kb: 1, ft: 180, hd: 4 }, b: { hip: [46, 90], th: 86, foot: [8, 91], hand: [100, 72], kb: 1, ft: 180, hd: 8 } }),
  hm_angel: Fv({ flat: true, a: { root: 'hip', y: 55, ua: 14, fa: 14, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 160, fa: 165, tg: 4, sn: 0 } }),
  hm_towel_lat: Fv({ eq: ['bar'], a: { root: 'hip', y: 55, ua: 155, fa: 165, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 95, fa: 160, tg: 4, sn: 0 } }),
  hm_self_curl: S({ a: { ...ST, ua: 6, fa: 62, ua2: 24, fa2: 92 }, b: { ...ST, ua: 14, fa: 138, ua2: 38, fa2: 138 } }),
  hm_towel_curl: S({ props: 'M44 0v94', eq: ['towel'], a: { hip: [54, 56], th: 184, foot: [56, G], ua: 8, fa: 48, tg2: 64, sn2: 14, ft2: 90 }, b: { hip: [54, 56], th: 184, foot: [56, G], ua: 8, fa: 104, tg2: 92, sn2: 20, ft2: 90 } }),
  hm_side_wall: Fv({ static: true, props: 'M92 -4v98', a: { root: 'hip', y: 55, ua: 10, fa: 10, uaR: 28, faR: 28, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 10, fa: 10, uaR: 28, faR: 28, tg: 4, sn: 0 } }),
  hm_side_self: Fv({ a: { root: 'hip', y: 55, ua: 14, fa: 10, uaL: 20, faL: -100, tg: 4, sn: 0 }, b: { root: 'hip', y: 55, ua: 14, fa: 10, uaR: 72, faR: 84, uaL: 50, faL: -170, tg: 4, sn: 0 } }),
  hm_split: S({ a: { hip: [53, 60], th: 180, foot: [70, G], ua: 0, fa: 10, kb: -1, foot2: [32, 90], kb2: -1, ft2: 45 }, b: { hip: [51, 74], th: 180, foot: [70, G], ua: 0, fa: 10, kb: -1, foot2: [32, 90], kb2: -1, ft2: 45 } }),
  hm_lunge: S({ a: { ...ST, ua: 0, fa: 10, foot2: [56, G] }, b: { hip: [52, 75], th: 180, foot: [72, G], ua: 0, fa: 10, kb: -1, foot2: [30, 90], kb2: -1, ft2: 45 } }),
  hm_bulgarian: S({ props: PAD_BENCH, a: { hip: [52, 57], th: 180, foot: [72, G], tg2: -40, sn2: -6, ft2: -130, ua: 0, fa: 10 }, b: { hip: [48, 74], th: 174, foot: [72, G], tg2: -62, sn2: -100, ft2: -150, ua: 0, fa: 10 } }),
  hm_box_single: S({ props: BOX, a: { ...ST, ua: 90, fa: 90, tg2: 40, sn2: 34 }, b: { hip: [38, 73], th: 138, foot: [56, G], ua: 96, fa: 94, tg2: 88, sn2: 80, ft2: 150 } }),
  hm_pistol: S({ a: { ...ST, ua: 90, fa: 90, tg2: 40, sn2: 34 }, b: { hip: [40, 84], th: 138, foot: [56, G], ua: 96, fa: 94, tg2: 92, sn2: 90, ft2: 160 } }),
  hm_bridge_single: S({ a: { hip: [58, 91], th: -92, foot: [80, G], hand: [60, 92], kb: -1, tg2: 128, sn2: 128, ft2: 180 }, b: { hip: [61, 76], th: -62, foot: [80, G], hand: [64, 92], kb: -1, tg2: 118, sn2: 118, ft2: 180 } }),
  hm_thrust_single: S({ props: 'M8 78h24v16h-24z', a: { hip: [54, 88], th: -119, foot: [82, G], hand: [44, 80], kb: -1, tg2: 118, sn2: 60, ft2: 120 }, b: { hip: [61, 75], th: -90, foot: [82, G], hand: [46, 77], kb: -1, tg2: 106, sn2: 60, ft2: 120 } }),
  hm_ham_bridge: S({ a: { hip: [56, 91], th: -92, foot: [92, G], hand: [57, 92], kb: -1, ft: 160 }, b: { hip: [58, 78], th: -65, foot: [92, G], hand: [64, 92], kb: -1, ft: 160 } }),
  hm_ham_bridge_single: S({ a: { hip: [56, 91], th: -92, foot: [92, G], hand: [57, 92], kb: -1, ft: 160, tg2: 126, sn2: 126, ft2: 180 }, b: { hip: [58, 78], th: -65, foot: [92, G], hand: [64, 92], kb: -1, ft: 160, tg2: 116, sn2: 116, ft2: 180 } }),
  hm_ham_walk: S({ k: [{ hip: [61, 77], th: -63, foot: [80, G], hand: [64, 92], kb: -1, foot2: [80, G], ft: 160 }, { hip: [60, 78], th: -65, foot: [88, G], hand: [64, 92], kb: -1, foot2: [82, G], ft: 160 }, { hip: [59, 80], th: -69, foot: [94, G], hand: [64, 92], kb: -1, foot2: [94, G], ft: 160 }] }),
  hm_slide: S({ eq: ['mat'], a: { hip: [61, 77], th: -63, foot: [80, G], hand: [64, 92], kb: -1, ft: 160 }, b: { hip: [59, 82], th: -73, foot: [95, G], hand: [64, 92], kb: -1, ft: 160 } }),
  hm_calf: S({ props: 'M88 0v94', a: { ...ST, hand: [86, 30] }, b: { hip: [56, 50], th: 180, foot: [56, 88], hand: [86, 28], ft: 40 } }),
  hm_calf_bent: S({ props: 'M88 0v94', a: { hip: [48, 58], th: 172, foot: [54, G], hand: [86, 34], kb: -1 }, b: { hip: [48, 53], th: 172, foot: [54, 88], hand: [86, 31], ft: 40, kb: -1 } }),
};
export const ANIM_OF = {
  wall_push_ups: 'hm_pushup_wall', narrow_wall_push_ups: 'hm_pushup_wall', high_incline_push_ups: 'hm_pushup_high', narrow_incline_push_ups: 'pushup_incline', low_incline_push_ups: 'pushup_incline',
  archer_push_ups: 'pushup', knee_diamond_push_ups: 'pushup_knee', wall_tricep_ext: 'hm_tri_wall', sofa_tricep_ext: 'hm_tri_sofa', floor_tricep_ext: 'hm_tri_floor',
  high_pike: 'hm_pike_box', incline_pike: 'hm_pike_box', pike_push_ups: 'hm_pike', feet_up_pike: 'hm_pike_feet',
  wall_elbow_row: 'hm_row_wall', floor_elbow_row: 'hm_row_floor', floor_elbow_row_straight: 'hm_row_floor_straight', prone_ytw: 'hm_ytw', reverse_snow_angel: 'hm_angel',
  towel_lat_hold: 'hm_towel_lat', self_curl: 'hm_self_curl', towel_leg_curl: 'hm_towel_curl', wall_lateral_hold: 'hm_side_wall', self_lateral: 'hm_side_self',
  chair_squat: 'squat_box', tempo_squat: 'squat_bw', split_squat: 'hm_split', bw_reverse_lunge: 'hm_lunge', bw_bulgarian: 'hm_bulgarian', single_leg_sofa_squat: 'hm_box_single', pistol_squat: 'hm_pistol',
  single_leg_glute_bridge: 'hm_bridge_single', single_leg_hip_thrust: 'hm_thrust_single', hamstring_bridge: 'hm_ham_bridge', single_leg_hamstring_bridge: 'hm_ham_bridge_single',
  hamstring_walkout: 'hm_ham_walk', slide_curl_ecc: 'hm_slide', slide_curl: 'hm_slide', two_leg_calf_raise: 'hm_calf', bent_knee_calf_raise: 'hm_calf_bent',
  landmine_press: 'landmine', seated_calf_raise: 'calf_seated', leg_press_calf_raise: 'calf_leg_press',
  front_squat: 'squat_front', goblet_squat: 'squat_goblet', bodyweight_squat: 'squat_bw', jump_squat: 'squat_bw',
  box_squat: 'squat_box', db_squat: 'squat_db', good_morning: 'good_morning', single_leg_rdl: 'rdl_single',
  cable_pull_through: 'pull_through', glute_bridge: 'glute_bridge', bulgarian_split_squat: 'split_squat_bench',
  step_ups: 'step_up', barbell_lunge: 'lunge_bar', preacher_curl: 'curl_preacher', db_preacher_curl: 'curl_preacher',
  machine_curl: 'curl_preacher', concentration_curl: 'curl_concentration', incline_db_curl: 'curl_incline',
  spider_curl: 'curl_spider', single_arm_db_row: 'row_one_arm', inverted_row: 'row_inverted', bench_dips: 'dip_bench',
  cable_crunch: 'crunch_cable', knee_push_ups: 'pushup_knee', incline_push_ups: 'pushup_incline',
  decline_push_ups: 'pushup_decline', hanging_knee_raise: 'knee_raise_hang', captains_chair_raise: 'knee_raise_hang',
  rack_pull: 'rack_pull', db_floor_press: 'floor_press', db_pullover: 'pullover_db'
};
// The drawing for one exercise: its own if it has one, else its family's.
export const animFor = (id, pattern) => (ANIM_OF[id] && (VARIANTS[ANIM_OF[id]] || PATTERNS[ANIM_OF[id]]) ? ANIM_OF[id] : pattern);

// Interpolate every number in the two poses.
function lerpPose(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (Array.isArray(x) && Array.isArray(y)) o[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t];
    else o[k] = typeof x === 'number' && typeof y === 'number' ? x + (y - x) * t : (t < 0.5 ? x : y);
  }
  return o;
}
// A pattern may give keyframes (k) so a joint can follow a curved path; a and b are its two ends.
function frame(pat, t) {
  const k = pat.k || [pat.a, pat.b];
  const x = t * (k.length - 1), i = Math.min(Math.floor(x), k.length - 2);
  const q = lerpPose(k[i], k[i + 1], x - i);
  return pat.view === 'front' ? frontPaths(front(q)) : sidePaths(side(q));
}

const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DUR = 2.6;

// The SVG: one looping rep, or (reduced motion) both ends of the rep drawn still, start faint.
export function exerciseAnim(pattern, { size = 160, label = '' } = {}) {
  const pat = PATTERNS[pattern] || VARIANTS[pattern];
  if (!pat) return '';
  const front = pat.view === 'front';
  const still = pat.static || reduce();
  const N = pat.k ? 12 : 10, ts = [];
  for (let i = 0; i <= N; i++) ts.push((1 - Math.cos((Math.PI * i) / N)) / 2);
  const seq = [...ts, ...ts.slice(0, -1).reverse()];
  const frames = seq.map((t) => frame(pat, t));
  const anim = (attr, vals) => (still ? '' : `<animate attributeName="${attr}" dur="${DUR}s" repeatCount="indefinite" values="${vals.join(';')}"/>`);
  const end = frames[N], start = frames[0];
  const draw = (F, cls, withAnim) => {
    const eq = eqPath(pat.eq, F, front);
    return `<path class="an-back ${cls}" d="${F.back || 'M0 0'}">${withAnim ? anim('d', frames.map((f) => f.back || 'M0 0')) : ''}</path>`
      + `<path class="an-body ${cls}" d="${F.body}">${withAnim ? anim('d', frames.map((f) => f.body)) : ''}</path>`
      + `<circle class="an-head ${cls}" r="${L.head}" cx="${r1(F.head[0])}" cy="${r1(F.head[1])}">${withAnim ? anim('cx', frames.map((f) => r1(f.head[0]))) + anim('cy', frames.map((f) => r1(f.head[1]))) : ''}</circle>`
      + (eq ? `<path class="an-eq ${cls}" d="${eq}">${withAnim ? anim('d', frames.map((f) => eqPath(pat.eq, f, front))) : ''}</path>` : '');
  };
  const body = still ? (pat.static ? draw(end, '', false) : draw(start, 'an-ghost', false) + draw(end, '', false)) : draw(start, '', true);
  const mark = '<text class="an-mark" x="116" y="99" text-anchor="end">@ahmedgalal.fit</text>';
  const aria = String(label || (isEn() ? 'How the exercise moves' : 'حركة التمرين')).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<svg class="an" width="${size}" height="${Math.round(size * 110 / 120)}" viewBox="0 -10 120 110" role="img" aria-label="${aria}">`
    + `${pat.flat ? '' : `<path class="an-floor" d="M6 ${GROUND + 0.8}h108"/>`}${pat.props ? `<path class="an-prop" d="${pat.props}"/>` : ''}${body}${mark}</svg>`;
}
export const PATTERN_IDS = Object.keys(PATTERNS);

// One still frame of a pattern at t (0 = start, 1 = end), for checking drawings side by side.
export function exerciseStill(pattern, t, opts = {}) {
  const pat = PATTERNS[pattern] || VARIANTS[pattern];
  if (!pat) return '';
  const k = pat.k || [pat.a, pat.b], x = t * (k.length - 1), i = Math.min(Math.floor(x), k.length - 2);
  const q = lerpPose(k[i], k[i + 1], x - i);
  VARIANTS.__still = { ...pat, static: true, k: undefined, a: q, b: q };
  const svg = exerciseAnim('__still', opts);
  delete VARIANTS.__still;
  return svg;
}
