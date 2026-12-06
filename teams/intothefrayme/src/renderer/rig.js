// rig.js: the stick figures. Skeleton, keyframed animation, speech bubbles.
import { stage, ease, Aborted, clamp, lerp } from './stage.js';

export const LOOPS = ['idle', 'walk', 'run', 'sneak', 'carry', 'guard', 'sit', 'sleep', 'cheer', 'cry', 'laugh', 'mop', 'spray', 'type', 'tug', 'dizzy', 'lie'];
export const ONESHOTS = ['punch', 'kick', 'uppercut', 'block', 'hit', 'knockdown', 'getup', 'taunt', 'facepalm', 'wave', 'point', 'shrug', 'highfive', 'grab', 'throw', 'stomp', 'bow', 'jumpjoy', 'tear'];

// ---- skeleton ---------------------------------------------------------------
// A pose is a set of angles in degrees, authored facing right:
//   lean  torso tilt from vertical (+ forward)      head  head tilt (+ nod forward)
//   aF/aB upper arm from straight down (+ forward, 90 = pointing ahead, 180 = up)
//   eF/eB elbow: forearm = upper arm + e (+ curls forward/up)
//   lF/lB thigh from straight down (+ forward)
//   kF/kB knee: shin = thigh - k (+ bends backwards, the natural way)
//   hx    hip shift forward (px)   lift  extra height off the ground (px)
//   sq    squash/stretch (1 = none)
// The rig plants the lowest foot/knee on y automatically (ground: 'feet'),
// or the lowest body point ('all', lying down), or the hips ('hips', sitting).
const L = { thigh: 27, shin: 27, torso: 34, neck: 5, head: 11, upper: 21, fore: 21 };
const D2R = Math.PI / 180;
const KEYS = ['lean', 'head', 'aF', 'eF', 'aB', 'eB', 'lF', 'kF', 'lB', 'kB', 'hx', 'lift', 'sq', 'gy', 'rot'];
const BASE = { lean: 0, head: 0, aF: 12, eF: 10, aB: -10, eB: 12, lF: 6, kF: 4, lB: -6, kB: 4, hx: 0, lift: 0, sq: 1, gy: 0, rot: 0 };

const P = (o) => ({ ...BASE, ...o });
const dir = (a, len) => ({ x: Math.sin(a * D2R) * len, y: Math.cos(a * D2R) * len });

// Joint positions in local space (forward = +x, y down), hips at (hx, gy - lift).
function solve(p) {
  const hip = { x: p.hx, y: p.gy - p.lift };
  const sq = p.sq || 1;
  const add = (o, a, len, k = 1) => { const d = dir(a, len); return { x: o.x + d.x, y: o.y + d.y * k }; };
  const up = (o, a, len) => ({ x: o.x + Math.sin(a * D2R) * len, y: o.y - Math.cos(a * D2R) * len * sq });
  const neck = up(hip, p.lean, L.torso);
  const shoulder = up(hip, p.lean, L.torso * 0.86);
  const head = up(neck, p.lean + p.head, L.neck + L.head);
  const kneeF = add(hip, p.lF, L.thigh, sq), footF = add(kneeF, p.lF - p.kF, L.shin, sq);
  const kneeB = add(hip, p.lB, L.thigh, sq), footB = add(kneeB, p.lB - p.kB, L.shin, sq);
  const elbF = add(shoulder, p.aF, L.upper), handF = add(elbF, p.aF + p.eF, L.fore);
  const elbB = add(shoulder, p.aB, L.upper), handB = add(elbB, p.aB + p.eB, L.fore);
  const j = { hip, neck, shoulder, head, kneeF, footF, kneeB, footB, elbF, handF, elbB, handB };
  if (p.rot) {
    const c = Math.cos(p.rot * D2R), s = Math.sin(p.rot * D2R);
    for (const k in j) {
      if (k === 'hip') continue;
      const dx = j[k].x - hip.x, dy = j[k].y - hip.y;
      j[k] = { x: hip.x + dx * c - dy * s, y: hip.y + dx * s + dy * c };
    }
  }
  return j;
}

// Height offset that puts the pose on the ground for its mode.
function groundOffset(p, mode) {
  if (mode === 'hips') return 0;
  const j = solve({ ...p, gy: 0, lift: 0 });
  let m = Math.max(j.footF.y, j.footB.y, j.kneeF.y, j.kneeB.y);
  if (mode === 'all') m = Math.max(m, j.hip.y, j.neck.y, j.head.y + L.head, j.shoulder.y);
  return -m;
}

function lerpPose(a, b, t, out = {}) {
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

const EASES = { inOut: ease.inOut, out: ease.out, in: ease.in, linear: ease.linear, back: ease.back };
// smootherstep: zero velocity and acceleration at both ends (cross-fades)
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
// Transition lengths (s): every change of animation cross-fades from the pose on screen.
// Stride: px travelled per second at speed 1, so the cycle phase follows distance.
const STRIDE = { walk: 120, run: 300, sneak: 70, carry: 120 };
const ACCEL_T = 0.16;   // s to reach full speed from standstill (and to brake)
const TURN_T = 0.12;    // s for a facing flip
const BLEND = { loop: 0.22, shot: 0.18, back: 0.22, arrive: 0.24, air: 0.1, land: 0.07 };

// ---- animations ---------------------------------------------------------------
// Loop:    { dur, frames: [pose, ...] } evenly spaced, wraps around.
// One-shot: { frames: [[t, pose, easeName?], ...] }, ends at the last t.
// Optional: base (pose shared by every frame), ground, face (expression override).
export const ANIMS = {}; // exported for dev tools only
function def(name, d) {
  const base = { ...BASE, ...(d.base || {}) };
  const mode = d.ground || 'feet';
  const mk = (f) => { const p = { ...base, ...f }; p.gy = groundOffset(p, mode); return p; };
  if (d.loop) {
    const n = d.frames.length;
    // loops: evenly spaced keys on a closed Catmull-Rom spline, linear time unless a frame asks
    d.keys = d.frames.map((f, i) => [(i / n) * d.dur, mk(f), f.e || 'linear']);
    d.keys.push([d.dur, d.keys[0][1], d.frames[0].e || 'linear']);
  } else {
    d.keys = d.frames.map(([t, f, e]) => [t, mk(f), e || 'inOut']);
    d.dur = d.keys[d.keys.length - 1][0];
  }
  d.name = name;
  ANIMS[name] = d;
}

// Catmull-Rom through p1 -> p2 with neighbours p0, p3; tangents damped (tension)
// so held poses do not overshoot much.
function crPose(p0, p1, p2, p3, u, out, tension = 0.8) {
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const m = 0.5 * tension;
  for (const k of KEYS) {
    const a = p1[k], b = p2[k];
    out[k] = h00 * a + h10 * m * (b - p0[k]) + h01 * b + h11 * m * (p3[k] - a);
  }
  return out;
}

function sample(d, t, out) {
  const keys = d.keys, n = keys.length;
  if (t <= keys[0][0]) return lerpPose(keys[0][1], keys[0][1], 0, out);
  for (let i = 1; i < n; i++) {
    if (t <= keys[i][0]) {
      const [t0, p1] = keys[i - 1];
      const [t1, p2, e] = keys[i];
      const k = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      const u = (EASES[e] || ease.inOut)(k);
      // neighbours: wrap for loops (last key == first), clamp for one-shots
      const p0 = i >= 2 ? keys[i - 2][1] : d.loop ? keys[n - 2][1] : p1;
      const p3 = i + 1 < n ? keys[i + 1][1] : d.loop ? keys[1][1] : p2;
      // eased segments ('back', 'out', ...) already shape timing: keep tangents gentle there
      return crPose(p0, p1, p2, p3, u, out, e === 'linear' ? 1 : e === 'back' ? 0 : 0.6);
    }
  }
  return lerpPose(keys[n - 1][1], keys[n - 1][1], 0, out);
}

def('idle', { loop: true, dur: 1.8, frames: [
  { head: 2, aF: 10, aB: -8 },
  { head: -2, aF: 14, aB: -12, kF: 10, kB: 10, sq: 0.985 },
] });

const WALK_LEGS = [
  { lF: 26, kF: 4, lB: -22, kB: 16 },
  { lF: 2, kF: 8, lB: 14, kB: 55 },
  { lF: -22, kF: 16, lB: 26, kB: 4 },
  { lF: 14, kF: 55, lB: 2, kB: 8 },
];
const legs = (frames, extra) => WALK_LEGS.map((l, i) => ({ ...l, ...(typeof extra === 'function' ? extra(i) : extra) , ...(frames ? frames[i] : {}) }));

def('walk', { loop: true, dur: 0.72, base: { lean: 4 }, frames: legs([
  { aF: -24, eF: 20, aB: 26, eB: 20, sq: 0.98 }, { aF: 0, eF: 15, aB: 0, eB: 15, sq: 1.02, head: 3 },
  { aF: 26, eF: 20, aB: -24, eB: 20, sq: 0.98 }, { aF: 0, eF: 15, aB: 0, eB: 15, sq: 1.02, head: 3 },
]) });
def('run', { loop: true, dur: 0.44, base: { lean: 18, head: -8 }, frames: [
  { lF: 55, kF: 12, lB: -38, kB: 50, aF: -50, eF: 95, aB: 65, eB: 85, lift: 7, sq: 1.04 },
  { lF: 5, kF: 15, lB: 25, kB: 115, aF: 10, eF: 90, aB: 10, eB: 90, sq: 0.95 },
  { lF: -38, kF: 50, lB: 55, kB: 12, aF: 65, eF: 85, aB: -50, eB: 95, lift: 7, sq: 1.04 },
  { lF: 25, kF: 115, lB: 5, kB: 15, aF: 10, eF: 90, aB: 10, eB: 90, sq: 0.95 },
] });
def('sneak', { loop: true, dur: 1.5, base: { lean: 22, head: -10, aF: 70, eF: 75, aB: 45, eB: 80 }, frames: [
  { lF: 30, kF: 20, lB: -25, kB: 45 },
  { lF: 55, kF: 90, lB: -5, kB: 40, aF: 80, eF: 60, sq: 1.03 },
  { lF: -25, kF: 45, lB: 30, kB: 20 },
  { lF: -5, kF: 40, lB: 55, kB: 90, aB: 55, eB: 65, sq: 1.03 },
] });
def('carry', { loop: true, dur: 0.8, base: { lean: -4, head: -6 }, frames: legs(null, (i) => ({
  aF: i % 2 ? 172 : 164, eF: 14, aB: i % 2 ? 160 : 168, eB: 18, sq: i % 2 ? 1.02 : 0.97,
})) });
def('guard', { loop: true, dur: 0.55, base: { lean: 10, head: -6, lF: 28, kF: 30, lB: -24, kB: 28, aF: 75, eF: 95, aB: 55, eB: 105 }, frames: [
  { sq: 1 }, { lift: -4, kF: 44, kB: 42, aF: 80, eF: 100, sq: 0.97 },
] });
def('sit', { loop: true, dur: 1.4, ground: 'hips', base: { lean: -4, lF: 84, lB: 80, aF: 28, eF: -10, aB: -28, eB: 20 }, frames: [
  { kF: 60, kB: 100, head: 4 }, { kF: 100, kB: 60, head: -2 },
] });
def('lie', { loop: true, dur: 3, ground: 'all', base: { rot: -88, lean: 0, aF: 30, aB: -20, lF: 4, lB: -4, kF: 2, kB: 2 }, frames: [
  { sq: 1 }, { sq: 1.01, aF: 34 },
] });
def('sleep', { loop: true, dur: 2.6, ground: 'all', base: { rot: -88, aF: 150, eF: 50, aB: 20, eB: 30, lF: 20, kF: 30, lB: -5, kB: 10 }, frames: [
  { sq: 1 }, { sq: 1.03, aF: 154 },
] });
def('cheer', { loop: true, dur: 0.5, frames: [
  { aF: 160, eF: 10, aB: 150, eB: 20, lift: 0, sq: 0.94, kF: 25, kB: 25, e: 'out' },
  { aF: 178, eF: 0, aB: 175, eB: 5, lift: 22, sq: 1.06, kF: 10, kB: 40, head: -10, e: 'in' },
] });
def('cry', { loop: true, dur: 0.36, base: { lean: 16, head: 14, aF: 125, eF: 110, aB: 115, eB: 115, kF: 12, kB: 12 }, frames: [
  { sq: 1 }, { sq: 0.96, head: 18, aF: 130 },
] });
def('laugh', { loop: true, dur: 0.24, base: { lean: -14, head: -16, aF: 30, eF: 110, aB: 20, eB: 120 }, frames: [
  { sq: 1 }, { sq: 0.95, lean: -20, head: -24, aF: 34 },
] });
def('mop', { loop: true, dur: 0.9, base: { lean: 18, aF: 45, eF: 25, aB: 30, eB: 40, lF: 22, kF: 18, lB: -20, kB: 18 }, frames: [
  { hx: -6, aF: 30, aB: 18 }, { hx: 6, aF: 70, aB: 55, lean: 26 },
] });
def('spray', { loop: true, dur: 0.18, base: { lean: 6, aF: 95, eF: 0, aB: -35, eB: 110, lF: 18, lB: -18 }, frames: [
  { aF: 93 }, { aF: 99, head: 3 },
] });
def('type', { loop: true, dur: 0.22, base: { lean: 12, head: 10, lF: 8, lB: -6 }, frames: [
  { aF: 62, eF: 30, aB: 50, eB: 50 }, { aF: 52, eF: 45, aB: 62, eB: 30 },
] });
def('tug', { loop: true, dur: 0.3, base: { lean: -30, head: 10, aF: 105, eF: -5, aB: 100, eB: 0, lF: 38, kF: 2, lB: -18, kB: 40 }, frames: [
  { hx: 0 }, { hx: -4, lean: -34, aF: 108 },
] });
def('dizzy', { loop: true, dur: 1.2, base: { aF: 30, eF: 20, aB: -30, eB: 20 }, frames: [
  { lean: -12, head: -18, lF: 15, lB: -2, aF: 60 }, { lean: 0, head: 10, aB: -60 }, { lean: 12, head: 18, lF: 2, lB: -15, aB: -20 }, { lean: 0, head: -10, aF: 40 },
] });

// ---- one-shots ------------------------------------------------------------------
// `then`: loop to settle into afterwards (instead of the previous loop).
// `face`: expression while it plays.
const G = { lean: 10, head: -6, lF: 28, kF: 30, lB: -24, kB: 28, aF: 75, eF: 95, aB: 55, eB: 105 };
def('punch', { face: 'angry', base: G, frames: [
  [0, {}], [0.12, { lean: -6, aF: -20, eF: 120, hx: -6, kF: 40 }, 'out'],
  [0.2, { lean: 22, aF: 92, eF: 0, aB: 20, eB: 110, hx: 10, lF: 40, kF: 10, sq: 1.04 }, 'in'],
  [0.34, { lean: 20, aF: 90, eF: 2, aB: 20, eB: 110, hx: 9, lF: 40, kF: 10 }], [0.5, {}, 'back'],
] });
def('kick', { face: 'angry', base: G, frames: [
  [0, {}], [0.14, { lean: -10, lF: 70, kF: 120, aF: 40, aB: -40, sq: 0.95 }, 'out'],
  [0.22, { lean: -26, lF: 100, kF: 0, aF: -20, eF: 40, aB: 110, eB: 20, lB: -4, kB: 6 }, 'in'],
  [0.38, { lean: -24, lF: 96, kF: 4, aF: -20, eF: 40, aB: 105, eB: 20, lB: -4, kB: 6 }], [0.56, {}, 'back'],
] });
def('uppercut', { face: 'angry', base: G, frames: [
  [0, {}], [0.16, { lean: 18, aF: -10, eF: 120, lF: 45, kF: 70, lB: -35, kB: 60, sq: 0.88 }, 'out'],
  [0.26, { lean: -6, aF: 160, eF: 10, aB: 20, eB: 60, lF: 10, kF: 6, lB: -10, kB: 10, lift: 18, sq: 1.08 }, 'in'],
  [0.42, { lean: -8, aF: 168, eF: 5, aB: 20, eB: 60, lF: 10, kF: 30, lB: -10, kB: 30, lift: 8 }], [0.62, {}, 'back'],
] });
def('block', { face: 'shock', base: G, frames: [
  [0, {}], [0.08, { lean: -8, aF: 120, eF: 80, aB: 110, eB: 90, hx: -4, kF: 40, kB: 40 }, 'out'],
  [0.4, { lean: -10, aF: 122, eF: 80, aB: 112, eB: 90, hx: -6, kF: 42, kB: 42 }], [0.55, {}],
] });
def('hit', { face: 'shock', frames: [
  [0, {}], [0.07, { lean: -28, head: -30, aF: 60, eF: 30, aB: 80, eB: 30, hx: -10, lF: 25, lB: -10, sq: 0.92 }, 'out'],
  [0.25, { lean: -18, head: -10, aF: 40, aB: 50, hx: -6, lF: 15 }], [0.45, {}, 'back'],
] });
def('knockdown', { face: 'dizzy', then: 'lie', ground: 'all', frames: [
  [0, { lean: 0 }], [0.1, { lean: -30, head: -25, aF: 120, aB: 140, lF: 40, kF: 10, sq: 1.05 }, 'out'],
  [0.35, { rot: -70, aF: 160, aB: 150, lF: 30, kF: 10, lB: 10 }, 'in'],
  [0.45, { rot: -92, aF: 60, aB: -10, lF: 25, kF: 20, lB: 10, kB: 10, sq: 0.95 }, 'out'],
  [0.6, { rot: -88, aF: 30, aB: -20, lF: 4, lB: -4, kF: 2, kB: 2 }, 'back'],
] });
def('getup', { face: 'angry', then: 'idle', ground: 'all', frames: [
  [0, { rot: -88, aF: 30, aB: -20, lF: 4, lB: -4, kF: 2, kB: 2 }],
  [0.25, { rot: -40, lean: 40, aF: 60, eF: 10, aB: 40, lF: 90, kF: 150, lB: 70, kB: 140 }, 'out'],
  [0.45, { lean: 30, head: 10, aF: 30, aB: 20, lF: 50, kF: 100, lB: 40, kB: 90 }],
  [0.62, { lean: -6, head: -6, sq: 1.05 }, 'out'], [0.78, {}, 'back'],
] });
def('taunt', { face: 'smug', frames: [
  [0, {}], [0.15, { lean: -12, head: -14, aF: 150, eF: 120, aB: 30, eB: -110, hx: -2 }, 'back'],
  [0.35, { lean: 8, aF: 155, eF: 150, hx: 4, lF: 30, kF: 40, head: -4 }],
  [0.55, { lean: -12, head: -14, aF: 150, eF: 120, aB: 30, eB: -110, hx: -2 }],
  [0.75, { lean: 8, aF: 155, eF: 150, hx: 4, lF: 30, kF: 40, head: -4 }],
  [0.9, { lean: -6, aF: 20, aB: -40, eB: -100 }], [1.15, {}, 'back'],
] });
def('tear', { face: 'smug', frames: [
  [0, {}], [0.15, { lean: 6, aF: 85, eF: 40, aB: 85, eB: 40, sq: 0.97 }, 'out'],
  [0.3, { lean: 8, aF: 90, eF: 50, aB: 80, eB: 55, sq: 0.95 }],
  [0.42, { lean: -4, aF: 120, eF: -20, aB: 30, eB: 40, head: -10, sq: 1.05 }, 'in'],
  [0.7, { lean: -6, aF: 125, eF: -25, aB: 25, eB: 45, head: -10 }], [0.9, {}, 'back'],
] });
def('grab', { frames: [
  [0, {}], [0.12, { lean: -6, aF: 40, eF: 90 }, 'out'],
  [0.24, { lean: 30, aF: 80, eF: 0, aB: -30, lF: 35, kF: 10, lB: -20, kB: 30, hx: 6 }, 'in'],
  [0.34, { lean: 26, aF: 70, eF: 30, aB: -30, lF: 35, kF: 10, hx: 5 }], [0.5, {}, 'back'],
] });
def('throw', { face: 'angry', frames: [
  [0, {}], [0.2, { lean: -16, aF: 200, eF: 40, aB: 60, lF: 15, lB: -25, kB: 30, hx: -6 }, 'out'],
  [0.3, { lean: 24, aF: 100, eF: -10, aB: -40, lF: 40, kF: 10, lB: -30, kB: 30, hx: 8, sq: 1.05 }, 'in'],
  [0.45, { lean: 20, aF: 60, eF: 10, aB: -40, lF: 40, kF: 10, hx: 7 }], [0.65, {}, 'back'],
] });
def('wave', { face: 'happy', frames: [
  [0, {}], [0.12, { aF: 150, eF: 20, lean: -4 }, 'back'], [0.28, { aF: 150, eF: -30 }], [0.44, { aF: 150, eF: 25 }],
  [0.6, { aF: 150, eF: -30 }], [0.76, { aF: 150, eF: 20 }], [0.95, {}],
] });
def('point', { frames: [
  [0, {}], [0.12, { lean: 8, aF: 95, eF: -5, aB: -20, hx: 3, lF: 20 }, 'back'],
  [0.85, { lean: 8, aF: 97, eF: -5, aB: -20, hx: 3, lF: 20 }], [1.05, {}],
] });

def('facepalm', { face: 'sad', frames: [
  [0, {}], [0.18, { lean: 6, head: 8, aF: 120, eF: 100 }, 'in'],
  [0.24, { lean: 12, head: 22, aF: 125, eF: 105, sq: 0.96 }, 'out'],
  [0.9, { lean: 14, head: 24, aF: 125, eF: 105, aB: -6, sq: 0.95 }], [1.15, {}, 'inOut'],
] });
def('shrug', { face: 'smug', frames: [
  [0, {}], [0.15, { aF: 35, eF: 115, aB: -35, eB: 115, head: -10, sq: 1.04 }, 'back'],
  [0.55, { aF: 38, eF: 118, aB: -38, eB: 118, head: 10, sq: 1.04 }], [0.75, {}],
] });
def('highfive', { face: 'happy', frames: [
  [0, {}], [0.15, { lean: -8, aF: 120, eF: 10, kF: 20, kB: 20, sq: 0.95 }, 'out'],
  [0.26, { lean: 10, aF: 145, eF: -5, lift: 14, sq: 1.06, hx: 4 }, 'in'],
  [0.5, { lean: 8, aF: 140, eF: 0, lift: 0, hx: 4 }, 'out'], [0.7, {}],
] });
def('stomp', { face: 'angry', frames: [
  [0, {}], [0.2, { lean: -6, lF: 70, kF: 80, aF: 60, eF: 80, aB: 40, eB: 90, head: -8 }, 'out'],
  [0.27, { lean: 10, lF: 10, kF: 4, lB: -12, kB: 20, aF: -20, eF: 60, aB: -30, eB: 60, sq: 0.9 }, 'in'],
  [0.4, { lean: 8, lF: 12, kF: 6, sq: 0.95 }], [0.6, {}, 'back'],
] });
def('bow', { frames: [
  [0, {}], [0.3, { lean: 60, head: 20, aF: -15, eF: 40, aB: 70, eB: 90 }, 'inOut'],
  [0.75, { lean: 62, head: 22, aF: -15, eF: 40, aB: 70, eB: 90 }], [1.05, {}, 'back'],
] });
def('jumpjoy', { face: 'happy', frames: [
  [0, {}], [0.12, { lean: 10, lF: 40, kF: 70, lB: -10, kB: 70, aF: -30, aB: -40, sq: 0.88 }, 'out'],
  [0.38, { lean: -6, head: -12, lF: 40, kF: 110, lB: 10, kB: 120, aF: 170, eF: 0, aB: 165, eB: 5, lift: 60, sq: 1.08 }, 'out'],
  [0.62, { lift: 0, lF: 30, kF: 50, lB: -10, kB: 50, aF: 160, aB: 150, sq: 0.9 }, 'in'], [0.85, {}, 'back'],
] });

// hidden helpers for jumps and flights (not in LOOPS/ONESHOTS)
def('_crouch', { loop: true, dur: 1, base: { lean: 14, head: 6, lF: 50, kF: 95, lB: 0, kB: 85, aF: -40, eF: 30, aB: -50, eB: 30, sq: 0.9 }, frames: [{}] });
def('_air', { loop: true, dur: 0.5, base: { lean: 6, head: -10, lF: 60, kF: 90, lB: 10, kB: 100, aF: 150, eF: 20, aB: 130, eB: 30, sq: 1.05 }, frames: [{}, { aF: 160, aB: 140 }] });
def('_tumble', { loop: true, dur: 0.3, base: { aF: 140, eF: 40, aB: 200, eB: 40, lF: 40, kF: 60, lB: -30, kB: 50 }, frames: [{}, { aF: 170, aB: 230, lF: 20, lB: -50, kF: 30, kB: 90 }] });
def('_land', { frames: [[0, { lean: 16, lF: 40, kF: 80, lB: -10, kB: 80, aF: 40, aB: -60, sq: 0.86 }], [0.07, { lean: 18, lF: 42, kF: 88, lB: -12, kB: 88, aF: 30, aB: -60, sq: 0.84 }, 'out'], [0.16, { lean: 6, lF: 20, kF: 30, lB: -8, kB: 30, sq: 0.97 }, 'out'], [0.28, {}, 'inOut']] });

// ---- speech bubble helpers ----------------------------------------------------------
const FONT = (px) => `700 ${px}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
let measureCtx = null;
function measurer() {
  if (measureCtx === null) {
    try { measureCtx = document.createElement('canvas').getContext('2d'); } catch { measureCtx = false; }
  }
  return measureCtx;
}
function wrap(text, px, maxW) {
  const m = measurer();
  const width = (t) => (m ? (m.font = FONT(px), m.measureText(t).width) : t.length * px * 0.55);
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const tryLine = line ? line + ' ' + word : word;
      if (width(tryLine) <= maxW || !line) line = tryLine;
      else { out.push(line); line = word; }
      // break single words that are too long
      while (width(line) > maxW && line.length > 1) {
        let n = line.length - 1;
        while (n > 1 && width(line.slice(0, n)) > maxW) n--;
        out.push(line.slice(0, n)); line = line.slice(n);
      }
    }
    out.push(line);
  }
  const w = Math.max(...out.map(width), 10);
  return { lines: out, w };
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export class Stick {
  constructor({ id = 'good', color = '#3b9dff', accent = '#ffd23f', scale = 1 } = {}) {
    this.id = id; this.color = color; this.accent = accent; this.scale = scale;
    this.x = 0; this.y = 0; this.facing = 1; this.rotation = 0; this.alpha = 1; this.visible = true;
    this.held = null; this.expression = 'neutral'; this.anim = 'idle';
    this.air = 0;
    this.heldAngle = null;     // override for held prop angle (null = follow forearm)              // height above the shadow (jumps, flights)
    this.t = 0;                // time inside the current animation
    this.speed = 1;
    this.loop = 'idle';        // loop to return to after a one-shot
    this.loopSpeed = 1;
    this.pose = { ...ANIMS.idle.keys[0][1] };
    this._from = null; this._blend = 1; this._blendDur = BLEND.loop;
    this._shot = null;         // { resolve, reject } of the running one-shot
    this._pending = new Set(); // every { reject } we may need to abort
    this._motion = null;       // running moveTo / jumpTo / flyTo
    this._face = null;         // expression to restore after a one-shot
    this.bubble = null;
    this.clock = Math.random() * 10;
  }

  // ---- animation control ----------------------------------------------------
  _switch(name, speed, blend = BLEND.loop) {
    // snapshot exactly what is on screen now (mid-blend included), then fade from it
    this._from = { ...this.pose };
    this._blend = 0; this._blendDur = blend;
    this.anim = name; this.t = 0; this.speed = speed;
  }

  setAnim(name, { speed = 1 } = {}) {
    if (!ANIMS[name] || !ANIMS[name].loop) name = 'idle';
    this.loop = name; this.loopSpeed = speed;
    if (this._shot) return; // applied when the one-shot ends
    if (this.anim === name) { this.speed = speed; return; }
    this._switch(name, speed);
  }

  play(name, { speed = 1 } = {}) {
    const d = ANIMS[name];
    if (!d || d.loop) return Promise.resolve();
    this._endShot(true);
    this._switch(name, speed, BLEND.shot);
    if (d.face) { if (this._face === null) this._face = this.expression; this.expression = d.face; }
    return this._track((resolve, reject) => { this._shot = { resolve, reject }; });
  }

  _endShot(ok) {
    const s = this._shot;
    this._shot = null;
    if (s && ok) s.resolve();
  }

  // A promise that cancel() can reject.
  _track(fn) {
    let entry;
    const pr = new Promise((resolve, reject) => {
      entry = { reject };
      fn((v) => { this._pending.delete(entry); resolve(v); }, (e) => { this._pending.delete(entry); reject(e); });
    });
    this._pending.add(entry);
    return pr;
  }

  faceTo(x) { if (Math.abs(x - this.x) > 0.5) this.facing = x > this.x ? 1 : -1; }

  // ---- geometry ---------------------------------------------------------------
  // Local joint -> world point (facing, scale, rotation around the hips).
  _world(pt, j) {
    const s = this.scale, f = this._fd();
    const px = j.hip.x * f * s, py = j.hip.y * s;
    const lx = pt.x * f * s - px, ly = pt.y * s - py;
    const c = Math.cos(this.rotation), sn = Math.sin(this.rotation);
    return { x: this.x + px + lx * c - ly * sn, y: this.y + py + lx * sn + ly * c };
  }

  // Drawn facing: eases through 0 during a turn so flips do not pop.
  _fd() {
    if (this._fv === undefined || Math.abs(this._fv) > 1) return this.facing;
    const v = this._fv, k = smooth(Math.abs(v));
    return Math.sign(v || this.facing) * Math.max(0.06, k);
  }
  _updateTurn(dt) {
    if (this._fv === undefined) this._fv = this.facing;
    if (this._fv !== this.facing) {
      const step = (2 * dt) / TURN_T;
      this._fv = Math.abs(this.facing - this._fv) <= step ? this.facing : this._fv + Math.sign(this.facing - this._fv) * step;
    }
  }

  joints() { return solve(this.pose); }
  handPos() { const j = this.joints(); return this._world(j.handF, j); }
  headPos() { const j = this.joints(); return this._world(j.head, j); }
  bbox() {
    const j = this.joints();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k in j) {
      const p = this._world(j[k], j);
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    const m = 14 * this.scale;
    return { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
  }

  // ---- frame --------------------------------------------------------------------
  update(dt) {
    this.clock += dt;
    this._updateTurn(dt);
    if (this._rotSettle) {
      this.rotation *= Math.exp(-dt * 22);
      if (Math.abs(this.rotation) < 0.005) { this.rotation = 0; this._rotSettle = false; }
    }
    let d = ANIMS[this.anim] || ANIMS.idle;
    this.t += dt * this.speed;
    if (!d.loop && this.t >= d.dur) {
      if (d.then) { this.loop = d.then; this.loopSpeed = 1; }
      if (d.face && this._face !== null) { if (this.expression === d.face) this.expression = this._face; this._face = null; }
      this._switch(this.loop, this.loopSpeed, BLEND.back);
      this._endShot(true);
      d = ANIMS[this.anim];
    }
    const t = d.loop ? this.t % d.dur : this.t;
    const target = sample(d, t, {});
    if (this._blend < 1 && this._from) {
      this._blend = Math.min(1, this._blend + dt / this._blendDur);
      lerpPose(this._from, target, smooth(this._blend), this.pose);
    } else this.pose = target;
    if (this._motion) this._updateMotion(dt);
    this._secondary(dt);
    if (this.bubble) this._updateBubble(dt);
  }

  // Secondary motion layered on the sampled pose (never accumulates: the pose is
  // rebuilt from keys every frame). Springs lag behind the keyed angles.
  _secondary(dt) {
    const p = this.pose;
    const S = this._sec || (this._sec = { x: this.x, vx: 0, ax: 0, head: p.lean + p.head, hv: 0, eF: p.eF, eFv: 0, eB: p.eB, eBv: 0 });
    dt = Math.min(dt, 1 / 30);
    if (dt <= 0) return;
    // horizontal velocity/acceleration in the facing direction (ignore teleports)
    const dx = this.x - S.x; S.x = this.x;
    const vx = Math.abs(dx) > 60 ? S.vx : dx / dt;
    const ax = (vx - S.vx) / dt;
    S.vx = vx;
    S.ax += (clamp(ax, -4000, 4000) - S.ax) * Math.min(1, dt * 12);
    const lying = p.rot < -30 || this.anim === 'sit' || this.anim === 'lie' || this.anim === 'sleep';
    const spring = (pos, vel, target, freq, zeta) => {
      const w = freq * 2 * Math.PI;
      vel += (w * w * (target - pos) - 2 * zeta * w * vel) * dt;
      return [pos + vel * dt, vel];
    };
    // torso leans into acceleration (and a touch into speed)
    if (!lying && this.air === 0) p.lean += clamp(S.ax * this.facing * 0.006 + vx * this.facing * 0.008, -9, 9);
    // head lags the torso: world head angle follows on a soft spring, then partially applied
    const headWorld = p.lean + p.head;
    [S.head, S.hv] = spring(S.head, S.hv, headWorld, 3.2, 0.55);
    if (!lying) p.head += clamp((S.head - headWorld) * 0.55, -12, 12);
    else { S.head = headWorld; S.hv = 0; }
    // elbows whip and follow through after fast arm moves (punch recoil)
    [S.eF, S.eFv] = spring(S.eF, S.eFv, p.eF, 4.5, 0.45);
    [S.eB, S.eBv] = spring(S.eB, S.eBv, p.eB, 4.5, 0.45);
    p.eF += clamp((S.eF - p.eF) * 0.35, -18, 18);
    p.eB += clamp((S.eB - p.eB) * 0.3, -15, 15);
    // breathing when standing still
    if (this.anim === 'idle' || this.anim === 'guard') {
      const b = Math.sin(this.clock * 2.6);
      const f = 1 + 0.012 * b;
      p.sq *= f; p.gy *= f; p.aF += 2 * b; p.aB -= 2 * b; // gy scales with sq: feet stay planted
    }
    // quick squash while turning around
    if (this._fv !== undefined && this._fv !== this.facing && !lying) {
      const f = 1 - 0.08 * (1 - Math.abs(this._fv));
      p.sq *= f; p.gy *= f;
    }
  }

  _updateBubble() {}
  draw(ctx) {
    if (!this.visible || this.alpha <= 0) return;
    const j = this.joints();
    const W = (k) => this._world(j[k], j);
    const w = {};
    for (const k in j) w[k] = W(k);
    const s = this.scale;
    ctx.globalAlpha = clamp(this.alpha, 0, 1);
    // shadow on the surface under the feet
    const floor = this.y + this.air;
    const k = clamp(1 - this.air / 260, 0.25, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.28 * k})`;
    ctx.beginPath();
    ctx.ellipse(this.x + j.hip.x * this._fd() * s, floor, 24 * s * k, 5 * s * k, 0, 0, Math.PI * 2);
    ctx.fill();

    const limbs = [
      [w.hip, w.kneeB, w.footB], [w.shoulder, w.elbB, w.handB],
      [w.hip, w.neck], [w.hip, w.kneeF, w.footF], [w.shoulder, w.elbF, w.handF],
    ];
    const lw = 7 * s;
    const hr = L.head * s;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (style, width) => {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      for (const l of limbs) {
        ctx.beginPath(); ctx.moveTo(l[0].x, l[0].y);
        for (let i = 1; i < l.length; i++) ctx.lineTo(l[i].x, l[i].y);
        ctx.stroke();
      }
    };
    // halo
    stroke('rgba(0,0,0,0.55)', lw + 4 * s);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(w.head.x, w.head.y, hr + 2 * s, 0, Math.PI * 2); ctx.fill();
    // back limbs a touch darker for depth
    ctx.strokeStyle = this.color; ctx.lineWidth = lw;
    stroke(this.color, lw);
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(w.head.x, w.head.y, hr, 0, Math.PI * 2); ctx.fill();
    this._drawFace(ctx, w.head, hr, j);
    // little extras
    if (this.anim === 'sleep') {
      ctx.font = FONT(Math.round(16 * s)); ctx.textAlign = 'center'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const k = (this.clock * 0.5 + i / 3) % 1;
        const zx = w.head.x + (10 + k * 26 + Math.sin(k * 9) * 5) * s, zy = w.head.y - (12 + k * 46) * s;
        ctx.globalAlpha = clamp(this.alpha, 0, 1) * Math.sin(k * Math.PI);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText('Z', zx, zy);
        ctx.fillStyle = '#fff'; ctx.fillText('Z', zx, zy);
      }
      ctx.globalAlpha = clamp(this.alpha, 0, 1);
    }
    if (this.anim === 'cry') {
      ctx.fillStyle = '#7fd4ff'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const k = (this.clock * 1.6 + i / 4) % 1;
        const side = i % 2 ? 1 : -1;
        const tx = w.head.x + (4 * this.facing + side * (6 + k * 22)) * s, ty = w.head.y + (k * 30 + k * k * 30) * s;
        ctx.beginPath(); ctx.arc(tx, ty, 2.6 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    if (this.anim === 'dizzy' || (this.expression === 'dizzy' && this.anim !== 'lie')) {
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const a = this.clock * 5 + (i * Math.PI * 2) / 3;
        const sx = w.head.x + Math.cos(a) * 16 * s, sy = w.head.y - 15 * s + Math.sin(a) * 4 * s;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = (k % 2 ? 1.6 : 4) * s, b = (k / 10) * Math.PI * 2 + a;
          ctx.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    if (this.held && this.held.draw) {
      // angle 0 = straight up; follows body tilt, not the forearm, so props stay upright
      const a = this.rotation + (this.pose.rot + this.pose.lean * 0.5) * D2R * this.facing;
      ctx.save();
      try { this.held.draw(ctx, w.handF.x, w.handF.y, this.heldAngle ?? a, this.facing); } finally { ctx.restore(); }
    }
  }

  _drawFace(ctx, c, r) {
    const f = this._fd(), s = this.scale;
    const ex = this.expression;
    const blink = ex !== 'sleepy' && this.clock % 3.7 < 0.12;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(this.rotation + (this.pose.lean * 0.5 + this.pose.head * 0.6 + this.pose.rot) * D2R * f);
    ctx.scale(f * s, s);
    const dark = '#14161c';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // accessories
    if (this.id === 'rogue') {
      ctx.fillStyle = this.accent; ctx.strokeStyle = dark; ctx.lineWidth = 1.5;
      for (const hx of [-5, 4]) {
        ctx.beginPath(); ctx.moveTo(hx - 3, -9.5); ctx.lineTo(hx + 1.5, -17); ctx.lineTo(hx + 3, -9); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = this.accent; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 10.2, -Math.PI * 0.95, -Math.PI * 0.05); ctx.stroke();
      // tails flapping behind
      const fl = Math.sin(this.clock * 9) * 2;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-15, -6 + fl, -19, -1 + fl); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-14, -1 + fl, -17, 4 - fl); ctx.stroke();
    }
    // eyes, shifted toward the facing side
    const eyes = [1.5, 6.5];
    ctx.fillStyle = dark; ctx.strokeStyle = dark; ctx.lineWidth = 1.8;
    for (const x of eyes) {
      if (ex === 'dizzy') {
        ctx.beginPath(); ctx.moveTo(x - 1.8, -2.8); ctx.lineTo(x + 1.8, 0.8); ctx.moveTo(x + 1.8, -2.8); ctx.lineTo(x - 1.8, 0.8); ctx.stroke();
      } else if (blink || ex === 'sleepy' || ex === 'happy') {
        ctx.beginPath();
        if (ex === 'happy') ctx.arc(x, -0.5, 1.8, Math.PI * 1.1, Math.PI * 1.9);
        else { ctx.moveTo(x - 1.8, -1); ctx.lineTo(x + 1.8, -1); }
        ctx.stroke();
      } else if (ex === 'shock') {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, -1.5, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x + 0.5, -1.5, 1, 0, Math.PI * 2); ctx.fill();
      } else if (ex === 'smug') {
        ctx.beginPath(); ctx.ellipse(x, -0.6, 1.7, 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 2.4, -2.2); ctx.lineTo(x + 2.4, -2.2); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(x, -1, 1.5, 2, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // brows
    ctx.lineWidth = 1.8;
    const brow = (x, y0, y1) => { ctx.beginPath(); ctx.moveTo(x - 2.4, y0); ctx.lineTo(x + 2.4, y1); ctx.stroke(); };
    const rogue = this.id === 'rogue';
    if (ex === 'angry' || (rogue && ex === 'neutral')) { brow(1.5, -6.5, -4.5); brow(6.5, -4.5, -6.5); }
    else if (ex === 'sad' || ex === 'cry') { brow(1.5, -4.5, -6.5); brow(6.5, -6.5, -4.5); }
    else if (ex === 'shock') { brow(1.5, -7.5, -7.5); brow(6.5, -7.5, -7.5); }
    else if (ex === 'smug') { brow(1.5, -5, -5); brow(6.5, -6.5, -7.5); }
    else if (!rogue && ex === 'neutral') { brow(1.5, -5.6, -6); brow(6.5, -6, -5.6); }
    // mouth
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (ex === 'happy') { ctx.fillStyle = dark; ctx.arc(4, 3, 3.2, 0, Math.PI); ctx.fill(); }
    else if (ex === 'smug') { ctx.moveTo(1, 4.5); ctx.quadraticCurveTo(4.5, 5.5, 7.5, 2.5); ctx.stroke(); }
    else if (ex === 'angry') { ctx.moveTo(1.5, 5); ctx.lineTo(7, 4.2); ctx.stroke(); }
    else if (ex === 'sad') { ctx.arc(4, 6.5, 2.6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else if (ex === 'shock') { ctx.fillStyle = dark; ctx.ellipse(4.5, 5, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (ex === 'dizzy') { ctx.moveTo(1, 4.5); ctx.quadraticCurveTo(2.5, 3, 4, 4.5); ctx.quadraticCurveTo(5.5, 6, 7, 4.5); ctx.stroke(); }
    else if (ex === 'sleepy') { ctx.arc(4.5, 4.5, 1.3, 0, Math.PI * 2); ctx.stroke(); }
    else if (rogue) { ctx.moveTo(1.5, 4.5); ctx.quadraticCurveTo(5, 5.5, 7.5, 3.2); ctx.stroke(); }
    else { ctx.moveTo(1.5, 3.5); ctx.quadraticCurveTo(4.5, 6.5, 7.5, 3.5); ctx.stroke(); }
    ctx.restore();
  }
  drawBubble(ctx) {}
  // ---- locomotion -----------------------------------------------------------
  // The anim to show during a motion, without touching the loop we return to.
  _show(name, blend = 0.1) {
    if (this._shot) this._endShot(true);
    if (this.anim !== name) this._switch(name, 1, blend);
  }

  _startMotion(m) {
    this._finishMotion(false);
    return this._track((resolve, reject) => { this._motion = { ...m, t: 0, resolve, reject, prev: this.loop }; });
  }

  _finishMotion(ok) {
    const m = this._motion;
    this._motion = null;
    if (m && ok) m.resolve();
    else if (m) m.resolve(); // replaced by a new motion: settle the old promise quietly
  }

  moveTo(x, { speed = 240, anim = 'run' } = {}) {
    if (!ANIMS[anim] || !ANIMS[anim].loop) anim = 'run';
    this.faceTo(x);
    const stride = STRIDE[anim] || 150;
    const rate = clamp(speed / stride, 0.4, 2.6);
    // keep momentum if we were already moving the same way
    const prev = this._motion && this._motion.kind === 'move' && Math.sign(this._motion.x1 - this.x) === Math.sign(x - this.x) ? this._motion.vel : 0;
    return this._startMotion({ kind: 'move', x1: x, v: Math.max(1, speed), anim, rate, stride, vel: prev || 0 });
  }

  jumpTo(x, y, { height = 140, duration = 0.55 } = {}) {
    this.faceTo(x);
    return this._startMotion({ kind: 'jump', x0: this.x, y0: this.y, x1: x, y1: y, h: height, dur: Math.max(0.05, duration), crouch: 0.13 });
  }

  flyTo(x, y, { height = 200, duration = 0.7, spins = 1.5 } = {}) {
    this._rotSettle = false;
    return this._startMotion({ kind: 'fly', x0: this.x, y0: this.y, x1: x, y1: y, h: height, dur: Math.max(0.05, duration), crouch: 0.06, spins, r0: this.rotation });
  }

  _updateMotion(dt) {
    const m = this._motion;
    m.t += dt;
    if (m.kind === 'move') {
      const d = m.x1 - this.x, dist = Math.abs(d);
      // ease in and out of speed: accelerate, cruise, brake to land on x1
      const acc = m.v / ACCEL_T;
      const brake = Math.sqrt(2 * acc * dist);
      m.vel = Math.min(m.v, m.vel + acc * dt, Math.max(brake, m.v * 0.12));
      const step = m.vel * dt;
      if (this.anim !== m.anim && !this._shot) this._switch(m.anim, 0, BLEND.loop);
      // cycle phase follows distance travelled, so feet do not slide
      if (this.anim === m.anim) this.speed = clamp(m.vel / m.stride, 0.25, 2.8);
      if (dist <= step || dist < 0.5) {
        this.x = m.x1;
        this._land(m, false);
      } else this.x += Math.sign(d) * step;
      return;
    }
    // anticipation: sink into a crouch, then spring off
    if (m.t < m.crouch) { this._show('_crouch', m.crouch * 0.85); return; }
    const k = clamp((m.t - m.crouch) / m.dur, 0, 1);
    this._show(m.kind === 'fly' ? '_tumble' : '_air', BLEND.air);
    this.x = lerp(m.x0, m.x1, k);
    const arc = 4 * m.h * k * (1 - k);
    this.y = lerp(m.y0, m.y1, k) - arc;
    this.air = arc;
    if (m.kind === 'fly') this.rotation = m.r0 - this.facing * m.spins * Math.PI * 2 * ease.out(k);
    if (k >= 1) {
      this.x = m.x1; this.y = m.y1; this.air = 0;
      // do not pop a half-spin back upright: roll the remainder out over the landing
      let r = this.rotation % (Math.PI * 2);
      if (r > Math.PI) r -= Math.PI * 2; else if (r < -Math.PI) r += Math.PI * 2;
      this.rotation = r; this._rotSettle = Math.abs(r) > 0.01;
      if (!this._rotSettle) this.rotation = 0;
      this._land(m, true);
    }
  }

  _land(m, squash) {
    const back = ['walk', 'run', 'sneak'].includes(m.prev) ? 'idle' : m.prev;
    this.loop = back;
    this._motion = null;
    if (squash) { this._switch('_land', 1, BLEND.land); this._shot = null; }
    else this._switch(back, this.loopSpeed, BLEND.arrive);
    m.resolve();
  }

  // ---- speech ---------------------------------------------------------------------
  say(text, { ms, mood = 'normal' } = {}) {
    text = String(text ?? '');
    if (!['normal', 'shout', 'whisper', 'think'].includes(mood)) mood = 'normal';
    const dur = (ms ?? clamp(1200 + 55 * text.length, 1500, 6000)) / 1000;
    const px = mood === 'shout' ? 19 : mood === 'whisper' ? 13 : 15;
    const { lines, w } = wrap(mood === 'shout' ? text.toUpperCase() : text, px, mood === 'shout' ? 280 : 260);
    this.shutUp();
    return this._track((resolve) => {
      this.bubble = { text, mood, px, lines, w, t: 0, dur, resolve };
    });
  }

  shutUp() {
    const b = this.bubble;
    this.bubble = null;
    if (b) b.resolve();
  }

  _updateBubble(dt) {
    const b = this.bubble;
    b.t += dt;
    if (b.t >= b.dur) this.shutUp();
  }

  drawBubble(ctx) {
    const b = this.bubble;
    if (!b || !this.visible) return;
    const rogue = this.id === 'rogue';
    const pad = b.mood === 'shout' ? 14 : 11;
    const lh = Math.round(b.px * 1.3);
    const bw = Math.ceil(b.w + pad * 2);
    const bh = b.lines.length * lh + pad * 2 - (lh - b.px) + 2;
    const head = this.headPos();
    const hr = L.head * this.scale;
    const gap = b.mood === 'think' ? 30 : 18;
    const W = stage.w, H = stage.h, M = b.mood === 'shout' ? 22 : 8;
    let below = false;
    let by = head.y - hr - gap - bh;
    if (by < M) { below = true; by = head.y + hr + gap; }
    by = clamp(by, M, Math.max(M, H - M - bh));
    const bx = clamp(head.x - bw / 2 + this.facing * 16, M, Math.max(M, W - M - bw));
    const tipX = clamp(head.x, bx + 14, bx + bw - 14);
    const tipY = below ? head.y + hr + 4 : head.y - hr - 4;
    const baseY = below ? by : by + bh;
    // pop-in and fade-out
    const pop = b.t < 0.22 ? ease.back(b.t / 0.22) : 1;
    const fade = clamp((b.dur - b.t) / 0.15, 0, 1);
    ctx.globalAlpha = (b.mood === 'whisper' ? 0.92 : 1) * fade * clamp(this.alpha, 0, 1);
    ctx.translate(tipX, tipY); ctx.scale(Math.max(0.01, pop), Math.max(0.01, pop)); ctx.translate(-tipX, -tipY);
    if (b.mood === 'shout') { const j = Math.sin(b.t * 60) * 1.2; ctx.translate(j, 0); }

    const bg = rogue ? '#1b1d24' : '#ffffff';
    const fg = rogue ? '#f4f1ea' : '#14161c';
    const border = this.color;
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = b.mood === 'shout' ? 3.5 : 3;
    ctx.beginPath();
    if (b.mood === 'shout') this._spiky(ctx, bx, by, bw, bh);
    else roundRect(ctx, bx, by, bw, bh, b.mood === 'think' ? Math.min(bh / 2, 22) : 12);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (b.mood === 'whisper') ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (b.mood === 'think') {
      // trail of little cloud dots toward the head
      for (let i = 0; i < 3; i++) {
        const k = (i + 1) / 4;
        const r = 6 - i * 1.6;
        ctx.beginPath(); ctx.arc(lerp(tipX, head.x, k) , lerp(baseY + (below ? -2 : 2) + (below ? -r : r), tipY, k), r, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    } else {
      // tail: filled triangle, then redraw its two outer edges
      const tw = b.mood === 'shout' ? 12 : 9;
      const bx0 = clamp(tipX - tw + this.facing * 6, bx + 8, bx + bw - 8 - tw * 2);
      ctx.beginPath();
      ctx.moveTo(bx0, baseY); ctx.lineTo(tipX, tipY); ctx.lineTo(bx0 + tw * 2, baseY);
      ctx.fill();
      if (b.mood === 'whisper') ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(bx0, baseY); ctx.lineTo(tipX, tipY); ctx.lineTo(bx0 + tw * 2, baseY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = bg; ctx.fillRect(bx0 + 2, baseY + (below ? 1 : -3), tw * 2 - 4, 2.5);
    }
    ctx.fillStyle = b.mood === 'whisper' ? (rogue ? '#c9c4ba' : '#4a4f5c') : fg;
    ctx.font = FONT(b.px); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    b.lines.forEach((ln, i) => ctx.fillText(ln, bx + bw / 2, by + pad + i * lh));
  }

  _spiky(ctx, x, y, w, h) {
    const pts = [];
    const cx = x + w / 2, cy = y + h / 2;
    const n = Math.max(14, Math.round((w + h) / 18));
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const out = i % 2 ? 1.0 : 1.14;
      const ex = Math.cos(a), ey = Math.sin(a);
      // superellipse so the text box stays clear
      const k = 1 / Math.pow(Math.pow(Math.abs(ex), 6) + Math.pow(Math.abs(ey), 6), 1 / 6);
      pts.push([cx + ex * k * (w / 2 + 4) * out, cy + ey * k * (h / 2 + 4) * out]);
    }
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
  }

  cancel() {
    const err = new Aborted();
    const pending = [...this._pending];
    this._pending.clear();
    this._motion = null; this._shot = null;
    if (this._face !== null) { this.expression = this._face; this._face = null; }
    this.bubble = null;
    this.rotation = 0; this.air = 0; this._rotSettle = false;
    this.loop = 'idle'; this.loopSpeed = 1;
    this._switch('idle', 1, BLEND.loop);
    for (const p of pending) p.reject(err);
  }
}
