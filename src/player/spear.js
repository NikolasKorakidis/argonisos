// The spear in two hands. There are no clips for it (Mixamo's set has none), so its moves are made here: a short list of
// poses for each, in the hero's own frame, run through by smooth curves, and the arms then bent so that both palms close on
// the shaft wherever it is (hero.js update, after the clips have posed the body). The spear leads and the hands follow: no
// hand can float off it. Carried, the body keeps its own clips (standing, walking, running, sneaking) and only the arms
// and the spear are placed, going with the chest; in the guard and the blows the hips, back and head are posed too, and
// standing, the feet, which step and stay planted; on the move the legs keep walking under the blow, but for the spin,
// which is the whole body's. It gives way to whatever else the body does (a roll, the water, eating: room in update).
import * as THREE from 'three';
import { clamp, lerp, smooth, angDiff } from '../util/math.js';

const DEG = Math.PI / 180, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// The poses are written for a man MAN metres tall (metres: x to his left, y up, z ahead; degrees, turns to the left +) and
// go by each body's own height.
//   body, legs   how much of the back and head, and of the hips and feet, is the pose's (the rest the clip's)
//   turn         the whole body about the upright (the spin)
//   hx hy hz hyaw                  the hips: off where they rest, and turned
//   cyaw cpitch croll, head nod    the chest (its turn, bent forward, tipped to its left side up), the head's turn and nod
//   lx lz ly lyaw lheel (r...)     each foot: where its ball is, how far it's lifted, the way it points, its heel raised
//   gx gy gz az el                 the right palm on the shaft (from the hips as they rest, going with them and the turn),
//                                  and the way the spear points: to the left, and up
//   gr gl                          how far up the shaft from its butt each hand grips (it slides through them)
//   left flip                      the left hand on the shaft (else at fx fy fz), thumb to the point or (1) to the butt
//   rex rey rez, lex ley lez       the way each elbow points
const MAN = 1.75;
const READY = { body: 1, legs: 1, turn: 0, hx: 0, hy: -0.075, hz: 0, hyaw: -24, cyaw: -28, cpitch: 8, croll: 0, head: 0, nod: 3,
  lx: 0.11, lz: 0.24, ly: 0, lyaw: 8, lheel: 0, rx: -0.15, rz: -0.2, ry: 0, ryaw: -42, rheel: 0,
  gx: -0.23, gy: 1.04, gz: 0.04, az: 16, el: 10, gr: 0.36, gl: 0.82, left: 1, flip: 0, fx: 0.3, fy: 1.1, fz: 0.2,
  rex: -0.5, rey: -0.6, rez: -0.7, lex: 0.5, ley: -1, lez: 0.1 };
const FIELDS = Object.keys(READY), AT = Object.fromEntries(FIELDS.map((f, i) => [f, i])), N = FIELDS.length;
// (which share of the pose each number belongs to: one from a pose that had none of it isn't blended in)
const PART = FIELDS.map((f) => (/^(cyaw|cpitch|croll|head|nod)$/.test(f) ? 'body' : /^(h[xyz]|hyaw|[lr](x|y|z|yaw|heel))$/.test(f) ? 'legs' : /^f[xyz]$/.test(f) ? 'free' : ''));

// ---- carried: [from the chest as it rests] how it lies with each gait of the base layer (hero.base's weights): across the
// front, the point up and to the left, held nearer and steeper the quicker he goes, low and level when he sneaks. pump:
// it rides forward and back with the stride (m), rock: and tips with it (degrees); level: how little it goes with the
// chest's bending forward (bent low to sneak, he would have its point in the ground)
const CARRY = {
  stand: { gx: -0.2, gy: 1.0, gz: 0.15, az: 50, el: 27, gr: 0.42, gl: 0.86 },
  walk: { gx: -0.2, gy: 1.0, gz: 0.16, az: 48, el: 26, gr: 0.42, gl: 0.86, pump: 0.012, rock: 2 },
  run: { gx: -0.19, gy: 1.04, gz: 0.19, az: 58, el: 32, gr: 0.46, gl: 0.88, pump: 0.03, rock: 4 },
  sprint: { gx: -0.2, gy: 1.05, gz: 0.2, az: 62, el: 30, gr: 0.5, gl: 0.9, pump: 0.05, rock: 6 },
  sneak: { gx: -0.2, gy: 1.04, gz: 0.2, az: 52, el: 12, gr: 0.42, gl: 0.86, pump: 0.01, rock: 1.5, level: 1 },
  air: { gx: -0.21, gy: 1.17, gz: 0.24, az: 60, el: 30, gr: 0.44, gl: 0.88, level: 0.5 },
};
const CARRIED = ['gx', 'gy', 'gz', 'az', 'el', 'gr', 'gl'];
const GAIT = (n) => (/^crouch/.test(n) ? 'sneak' : n === 'sprint' ? 'sprint' : n === 'run' || /^(runBack|jog)/.test(n) ? 'run' : /^walk/.test(n) ? 'walk' : /^(jump|fall)/.test(n) ? 'air' : 'stand');
const FOLLOW = 0.75;   // (how much of the chest's turning the spear goes with)

// ---- the guard: the spear across him, chest high, both fists over it and pushed out to meet the blow
const GUARD = { ...READY, hy: -0.1, hyaw: -22, cyaw: -10, cpitch: 8, nod: 2, lz: 0.25, rz: -0.23, rheel: 8, gx: -0.25, gy: 1.27, gz: 0.37, az: 84, el: 16, gr: 0.56, gl: 1.1, flip: 1, rex: -0.8, rey: -1, rez: 0, lex: 0.8, ley: -1, lez: 0 };
// A blow caught on it (hero.parried): driven back this far (m), the chest rocked (degrees), the spear knocked askew
const JOLT = { back: 0.15, down: 0.05, chest: 15, hips: 0.09, tip: 14 };

// ---- the blows: [seconds, what changes]. walk: the share of your speed left while it goes; force: its share of the
// spear's damage (one after another they do what the old stab did in the same time, 1 in each 0.7 s); blend: the seconds taken to
// come into it from whatever came before. Each number follows its own keys, at rest at each turn of its way (curve)
export const BLOWS = {
  // a quick thrust with the right hand alone: drawn back, then the arm, the shoulder and the hip behind it all at once, the
  // left hand thrown back for balance and onto the shaft again as it comes home
  jab: { time: 0.62, hit: 0.2, walk: 1, force: 0.85, blend: 0.08, keys: [
    [0, {}],
    [0.1, { hz: -0.04, hy: -0.1, hyaw: -38, cyaw: -60, cpitch: 4, gx: -0.27, gy: 1.12, gz: -0.24, az: 9, el: 3, gr: 0.5, left: 0, fx: 0.14, fy: 1.22, fz: 0.4, lex: 0.6, ley: -0.8, lez: -0.2, rey: -0.3, rez: -1 }],
    [0.15, { gx: -0.23, gz: 0.28 }],
    [0.2, { hz: 0.18, hy: -0.15, hyaw: 6, cyaw: 52, cpitch: 16, croll: -4, nod: -4, rheel: 32, gx: -0.06, gy: 1.3, gz: 0.74, az: 0, el: -1, fx: 0.42, fy: 1.08, fz: -0.2, rex: -0.6, rey: -1, rez: 0 }],
    [0.27, { hz: 0.18, hy: -0.15, hyaw: 6, cyaw: 52, cpitch: 16, nod: -4, rheel: 32, gx: -0.06, gz: 0.74, gr: 0.5 }],
    [0.42, { hz: 0.06, hyaw: -14, cyaw: -4, croll: 0, rheel: 8, gx: -0.22, gy: 1.12, gz: 0.2, az: 12, el: 6, left: 0.2, fx: 0.2, fy: 1.14, fz: 0.42 }],
    [0.52, { left: 1, gl: 0.82, gr: 0.4 }],
    [0.62, { rheel: 0 }],
  ] },
  // a thrust with both: the weight goes back over the right leg and the spear with it, then a long step in and the whole
  // body behind the point, the rear hand driving the shaft through the front one
  thrust: { time: 0.84, hit: 0.33, walk: 0.8, force: 1.45, blend: 0.1, keys: [
    [0, {}],
    [0.2, { hx: -0.03, hz: -0.16, hy: -0.15, hyaw: -55, cyaw: -78, cpitch: 0, head: 4, gx: -0.32, gy: 1.11, gz: -0.34, az: 12, el: 5, gr: 0.3, gl: 0.9, lheel: 16, ly: 0, lz: 0.24, lex: 0.6, ley: -1, lez: 0.2, rey: -0.1, rez: -1 }],
    [0.26, { ly: 0.07, lheel: 0, gx: -0.29, gz: 0.08 }],
    [0.33, { hx: 0, hz: 0.3, hy: -0.24, hyaw: -10, cyaw: 20, cpitch: 26, nod: -8, gx: -0.11, gy: 1.22, gz: 0.5, az: 4, el: 1, gl: 0.56, gr: 0.28, lz: 0.58, ly: 0, rheel: 38, lex: 0.7, ley: -1, lez: 0, rex: -0.7, rey: -1, rez: 0 }],
    [0.43, { hz: 0.3, hy: -0.24, hyaw: -10, cyaw: 20, cpitch: 26, nod: -8, gx: -0.11, gz: 0.5, gl: 0.56, gr: 0.28, rheel: 40, lz: 0.58, ly: 0 }],
    [0.6, { hz: 0.14, hy: -0.13, hyaw: -20, cyaw: -22, cpitch: 11, gx: -0.25, gy: 1.07, gz: 0.1, az: 14, gl: 0.74, rheel: 12, lz: 0.5 }],
    [0.68, { ly: 0.05, lz: 0.37 }],
    [0.76, { ly: 0, lz: 0.24, rheel: 0 }],
    [0.84, {}],
  ] },
  // the spin: wound up to the left, the point behind him, then once round to the right on one foot and the other, the spear
  // at the length of both arms. sweep: from when to when it strikes what it passes
  spin: { time: 1.06, hit: 0.34, sweep: [0.25, 0.68], walk: 0.35, force: 1.3, blend: 0.11, whole: true, keys: [
    [0, { turn: 0 }],
    [0.1, { gx: -0.02, gz: 0.33, az: 78 }],
    [0.22, { turn: 0, hx: 0.06, hz: 0.06, hy: -0.18, hyaw: 30, cyaw: 60, cpitch: 12, croll: 5, head: 14, gx: 0.12, gy: 1.17, gz: 0.31, az: 128, el: 10, gr: 0.32, gl: 0.74, rheel: 26, ry: 0, rx: -0.17, rz: -0.22, ryaw: -42, lyaw: 8, lex: 0.4, ley: -1, lez: -0.6, rex: -0.3, rey: -1, rez: 0.2 }],
    [0.3, { turn: -62, hx: 0.08, hz: 0.14, hyaw: 10, cyaw: 14, head: 0, croll: 0, gx: -0.08, gy: 1.2, gz: 0.44, az: 62, el: -3, ry: 0.09, rx: 0.12, rz: -0.24, ryaw: -110, rheel: 10, lheel: 14, lyaw: -44 }],
    [0.42, { turn: -186, hx: 0.12, hz: 0.1, hy: -0.17, hyaw: -4, cyaw: -10, cpitch: 18, gx: -0.14, gy: 1.21, gz: 0.52, az: 20, el: -6, gl: 0.6, gr: 0.14, ry: 0, rx: 0.2, rz: -0.02, ryaw: -210, lx: 0.11, lz: 0.24, ly: 0, lyaw: -178, lheel: 22 }],
    [0.48, { lx: -0.08, lz: 0.1, ly: 0.09, lyaw: -232, rheel: 18 }],
    [0.54, { turn: -306, hx: 0.1, hz: 0.06, cyaw: -20, cpitch: 18, gx: -0.2, gz: 0.42, az: 8, gl: 0.6, gr: 0.14, lx: 0.02, lz: -0.06, ly: 0.09, lyaw: -290, ryaw: -330 }],
    [0.64, { turn: -360, hx: 0.04, hz: 0.08, hy: -0.21, hyaw: -20, cyaw: -40, cpitch: 15, gx: -0.29, gy: 1.12, gz: 0.26, az: -14, el: -5, gl: 0.64, gr: 0.18, lx: 0.12, lz: 0.34, ly: 0, lheel: 0, lyaw: -352, rx: 0.14, rz: -0.06, ry: 0, ryaw: -390, rheel: 20, rex: -0.5, rey: -0.8, rez: -0.4 }],
    [0.7, { ry: 0.07, rx: -0.02, rz: -0.17 }],
    [0.76, { ry: 0, rx: -0.16, rz: -0.26, rheel: 6, ryaw: -402, hx: 0, hz: 0.02, hy: -0.19, hyaw: -34, cyaw: -58, cpitch: 12, gx: -0.3, gy: 1.08, gz: 0.12, az: -14, el: -1 }],
    [1.06, { turn: -360, lyaw: -352, ryaw: -402, lz: 0.24, rz: -0.2, rheel: 0, croll: 0 }],
  ] },
};
// (a number's way through its keys: cubics that rest where it turns back and never overshoot (Fritsch and Carlson's); where the last key
// says nothing of it, it ends as in READY)
function curve(keys, f, end) {
  const T = [], V = []; for (const [t, k] of keys) if (f in k) { T.push(t); V.push(k[f]); }
  if (!T.length || T[0] > 0) { T.unshift(0); V.unshift(READY[f]); } if (T[T.length - 1] < end) { T.push(end); V.push(READY[f]); }
  const n = T.length, d = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((V[i + 1] - V[i]) / (T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = T[i] - T[i - 1], b = T[i + 1] - T[i]; m[i] = (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }
  return (t) => { let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i] || 1, u = clamp((t - T[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return V[i] * (2 * u3 - 3 * u2 + 1) + m[i] * h * (u3 - 2 * u2 + u) + V[i + 1] * (3 * u2 - 2 * u3) + m[i + 1] * h * (u3 - u2); };
}
// The way the spear points at a moment (seconds) of a blow, against the hero's facing, turns and all (radians, to his left +)
export const pointing = (k, t) => (BLOWS[k].curves[AT.turn](t) + BLOWS[k].curves[AT.az](t)) * DEG;
for (const B of Object.values(BLOWS)) B.curves = FIELDS.map((f) => curve(B.keys, f, B.time));

const V3 = () => new THREE.Vector3(), Q4 = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const _v = Array.from({ length: 16 }, V3), _q = Array.from({ length: 8 }, Q4), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const WRIST = [62, 112];   // (the angle between the shaft and the fingers a fist may hold it at, degrees: along the palm to square across it)
const MID = 40;
const SIDES = ['Left', 'Right'], ARM = ['Shoulder', 'Arm', 'ForeArm', 'Hand'], LEG = ['UpLeg', 'Leg', 'Foot', 'ToeBase'], BACK = ['Spine', 'Spine1', 'Spine2'];
// an orthonormal turn taking the frame (a, b) to (c, d): a to c, b as near to d as it goes
const basis = (m, a, b) => { const n = _v[15].crossVectors(a, b).normalize(), e = _v[14].crossVectors(n, a); return m.makeBasis(a, e, n); };
const euler = (q, yaw, pitch, roll) => q.setFromAxisAngle(UP, yaw * DEG).multiply(_q[7].setFromAxisAngle(X, pitch * DEG)).multiply(_q[7].setFromAxisAngle(Z, roll * DEG));
const pick = (o, side, n) => o[`mixamorig${side}${n}`];

export class Spear {
  // rest: every bone's turn and place ({ q, p }, in the model's own units) as the body stands at rest, its legs set straight (hero.js load)
  // grip: hero.js GRIP
  constructor(hero, rest, grip) {
    this.h = hero; this.rest = rest; this.held = grip; this.w = 0; this.now = new Float64Array(N); this.from = new Float64Array(N); this.goal = new Float64Array(N); this.keyed = new Float64Array(N); this.mode = 'carry'; this.u = 1; this.span = 0.3; this.swing = 0;
    this.leg = 0; this.fresh = true; this.plant = { Left: { on: false, at: V3(), off: V3(), was: V3() }, Right: { on: false, at: V3(), off: V3(), was: V3() } };
    this.limb = {}; const B = hero.bones;
    // each limb's two lengths and, in its bones' own frames, the way each points and the axis it bends about: an arm out to the side bends forward, a leg back
    for (const s of SIDES) for (const [k, names] of [['arm', ARM.slice(1)], ['leg', LEG.slice(0, 3)]]) {
      const b = names.map((n) => pick(B, s, n)), p = b.map((x) => rest.p.get(x)), q = b.map((x) => rest.q.get(x)), d = [p[1].clone().sub(p[0]), p[2].clone().sub(p[1])], hinge = k === 'leg' ? X : new THREE.Vector3(0, s === 'Left' ? -1 : 1, 0);
      const inv = [0, 1].map((i) => new THREE.Quaternion().setFromRotationMatrix(basis(new THREE.Matrix4(), d[i].clone().normalize(), hinge)).invert().multiply(q[i]));
      this.limb[s + k] = { b, len: d.map((x) => x.length()), inv, end: q[1].clone().invert().multiply(q[2]) };
    }
    this.chest0 = rest.p.get(B.mixamorigSpine2).clone(); this.hips0 = rest.p.get(B.mixamorigHips).clone();
    // (each foot's ankle from its ball, the foot pointing straight ahead)
    this.foot = {}; for (const s of SIDES) { const f = rest.p.get(pick(B, s, 'Foot')), t = rest.p.get(pick(B, s, 'ToeBase')), a = Math.atan2(t.x - f.x, t.z - f.z), y = new THREE.Quaternion().setFromAxisAngle(UP, -a); this.foot[s] = { off: f.clone().sub(t).applyQuaternion(y), ball: t.clone(), q: y.clone().multiply(rest.q.get(pick(B, s, 'Foot'))) }; }
  }
  // whether what's in the right hand is a spear, held so
  get on() { return !!this.h.spearIn; }
  // how much of the body is the spear's now (its blows and its guard): what else plays on the body gives way to it
  get body() { return this.w * this.now[AT.body]; }
  // the pose wanted (this.goal): the blow's at its time, the guard's, or the carry's
  want(mode, st, W, air) {
    const g = this.goal;
    if (mode === 'strike') { const B = BLOWS[st.strike.pose], t = (1 - st.swing) * B.time; for (let i = 0; i < N; i++) g[i] = B.curves[i](t); return; }
    if (mode === 'guard') { for (let i = 0; i < N; i++) g[i] = GUARD[FIELDS[i]];
      const b = Math.sin(this.h.t * 1.9); g[AT.cpitch] += b * 0.8; g[AT.gy] += b * 0.004;   // (breathing)
      const H = this.h; if (H.kickT > 0) { const u = H.kick, k = H.kickK * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u) ** 1.6; g[AT.gz] -= JOLT.back * k; g[AT.gy] -= JOLT.down * k; g[AT.cpitch] -= JOLT.chest * k; g[AT.hz] -= JOLT.hips * k; g[AT.hy] -= JOLT.hips * 0.6 * k; g[AT.el] += JOLT.tip * k; g[AT.az] -= JOLT.tip * 0.6 * k; }
      return; }
    for (let i = 0; i < N; i++) g[i] = READY[FIELDS[i]]; g[AT.body] = 0; g[AT.legs] = 0;
    for (const f of CARRIED) g[AT[f]] = 0; let pump = 0, rock = 0, level = 0, sum = 0;
    for (const n in W) { const C = CARRY[GAIT(n)], x = W[n]; sum += x; for (const f of CARRIED) g[AT[f]] += C[f] * x; pump += (C.pump || 0) * x; rock += (C.rock || 0) * x; level += (C.level || 0) * x; }
    if (sum > 0) for (const f of CARRIED) g[AT[f]] /= sum;
    this.pump = pump; this.rock = rock; this.level = sum > 0 ? level / sum : 0;
    if (air > 0) { const C = CARRY.air; for (const f of CARRIED) g[AT[f]] = lerp(g[AT[f]], C[f], air); this.level = lerp(this.level, C.level, air); }   // (a jump is played over the gaits: the knees come up)
  }
  // dt, st: hero.update's own; W: the base layer's weights; room: how much of the body is free for it (1 all); air: how far off the ground, jumping (1 all). After the
  // clips have posed the body, before the feet find the ground
  update(dt, st, W, room, air = 0) {
    const H = this.h, B = H.bones, on = this.on ? room : 0; this.w += clamp(on - this.w, -dt / 0.16, dt / 0.22); if (!H.model) return; const w = this.w;
    if (w < 1e-3) { this.fresh = true; this.grip(0); this.leg = 0; return; }
    // ---- which pose, and the way from the last one into it
    const move = st.swing > 0 && st.strike?.pose, mode = move ? 'strike' : st.blocking ? 'guard' : 'carry', anew = mode !== this.mode || (move && st.swing > this.swing + 1e-6); this.swing = st.swing || 0;
    if (anew) { this.from.set(this.now); for (const f of ['turn', 'lyaw', 'ryaw']) this.from[AT[f]] = angDiff(this.from[AT[f]] * DEG, 0) / DEG; this.mode = mode; this.u = 0; this.span = move ? BLOWS[move].blend : mode === 'guard' ? 0.13 : 0.34; }
    if (this.fresh) { this.u = 1; this.fresh = false; } this.u = Math.min(1, this.u + dt / this.span);
    H.root.updateMatrixWorld(true);
    const root = H.wrap, Qr = root.getWorldQuaternion(_q[0]), O = _v[0].setFromMatrixPosition(root.matrixWorld), K = H.height / MAN, hips = B.mixamorigHips, sc = hips.getWorldScale(_v[1]).x, s = H.s;
    this.Qr = Qr; this.sc = sc; const Qp = hips.parent.getWorldQuaternion(_q[1]), hipW = hips.getWorldPosition(_v[2]);
    this.want(mode, st, W, air);
    if (mode === 'carry') this.carry(Qr, O, K, hipW, s);
    const u = ease(this.u), g = this.goal, a = this.from, n = this.now, wb = [a[AT.body] * (1 - u), g[AT.body] * u], wl = [a[AT.legs] * (1 - u), g[AT.legs] * u], wf = [(1 - a[AT.left]) * (1 - u), (1 - g[AT.left]) * u];
    for (let i = 0; i < N; i++) { const p = PART[i], x = p === 'body' ? wb : p === 'legs' ? wl : p === 'free' ? wf : null, t = x ? (x[0] + x[1] > 1e-5 ? x[1] / (x[0] + x[1]) : 1) : u; n[i] = a[i] + (g[i] - a[i]) * t; }
    const P = (f) => n[AT[f]], body = P('body') * w;
    // (the feet are the pose's standing; on the move the clips', but for the spin's, which are his own whichever way he goes)
    const whole = move && BLOWS[move].whole && st.onGround !== false ? 1 : 0; this.leg = lerp(this.leg, Math.max(whole, 1 - H.upperK), whole ? 1 : Math.min(1, dt * 14)); const legs = P('legs') * w * this.leg;
    const ankles = legs > 1e-3 ? this.ankles() : null, Qt = this.Qt = _q[2].setFromAxisAngle(UP, P('turn') * w * DEG);
    // ---- the hips, then up the back to the head: each turned in the world, by its share
    const want = _q[3], Qw = this.Qw ||= {}, Pw = this.Pw ||= {}, turnTo = (b, parentQ, q, k) => { _q[6].copy(parentQ).invert().multiply(q); b.quaternion.slerp(_q[6], k); return (Qw[b.name] ||= Q4()).copy(parentQ).multiply(b.quaternion); };
    const at = (b, parent) => (Pw[b.name] ||= V3()).copy(b.position).multiplyScalar(sc).applyQuaternion(Qw[parent.name]).add(Pw[parent.name]);
    want.copy(Qr).multiply(Qt).multiply(_q[5].copy(Qr).invert()).multiply(_q[4].copy(Qp).multiply(hips.quaternion)); turnTo(hips, Qp, want, 1);   // (the spin, over the clip's own hips)
    if (legs > 1e-3) {
      want.copy(Qr).multiply(Qt).multiply(euler(_q[5], P('hyaw'), P('cpitch') * 0.3, 0)).multiply(this.rest.q.get(hips)); turnTo(hips, Qp, want, legs);
      const p = _v[3].set(P('hx') * K, this.hips0.y * s + P('hy') * K, P('hz') * K).applyQuaternion(Qr).add(O); hipW.lerp(p, legs); hips.position.copy(hips.parent.worldToLocal(_v[4].copy(hipW)));
    }
    (Pw[hips.name] ||= V3()).copy(hipW);
    let par = hips; const chest = euler(_q[4], P('cyaw'), P('cpitch'), P('croll')), low = _q[5].setFromAxisAngle(UP, P('hyaw') * 0.6 * DEG);
    BACK.forEach((nm, i) => { const b = B['mixamorig' + nm]; at(b, par); want.copy(low).slerp(chest, (i + 1) / 3).premultiply(Qt).premultiply(Qr).multiply(this.rest.q.get(b)); turnTo(b, Qw[par.name], want, body); par = b; });
    const spine2 = par, neck = B.mixamorigNeck, head = B.mixamorigHead;
    if (neck && head) { at(neck, spine2); const look = euler(_q[5], P('head'), P('nod'), 0); want.copy(chest).slerp(look, 0.5).premultiply(Qt).premultiply(Qr).multiply(this.rest.q.get(neck)); turnTo(neck, Qw[spine2.name], want, body); at(head, neck); want.copy(look).premultiply(Qt).premultiply(Qr).multiply(this.rest.q.get(head)); turnTo(head, Qw[neck.name], want, body); }
    // ---- the spear: where the right palm holds it and the way it points, then the arms to it, the right hand first
    const dir = _v[5].set(Math.sin(P('az') * DEG) * Math.cos(P('el') * DEG), Math.sin(P('el') * DEG), Math.cos(P('az') * DEG) * Math.cos(P('el') * DEG)).applyQuaternion(Qt).applyQuaternion(Qr);
    const rel = (x, y, z, o) => o.set(x * K, y * K - this.hips0.y * s, z * K).applyQuaternion(Qt).applyQuaternion(Qr).add(hipW), Ks = H.heldS() * s;   // (Ks: the spear's own size)
    const right = rel(P('gx'), P('gy'), P('gz'), _v[6]), pole = _v[7];
    for (const s2 of SIDES) at(pick(B, s2, 'Shoulder'), spine2);
    pole.set(P('rex'), P('rey'), P('rez')).applyQuaternion(Qt).applyQuaternion(Qr); this.reach('Right', right, dir, 0, pole, 1, spine2, w);
    // (the shaft as the right hand really has it, the arm not being as long as was asked: the left goes to that)
    const held = _v[8].copy(this.palm.Right), L = P('left'), gap = (P('gl') - P('gr')) * Ks, leftAt = _v[9].copy(held).addScaledVector(dir, gap);
    if (L > 0.001) this.within('Left', leftAt, held, dir, spine2);
    if (L < 0.999) leftAt.lerp(rel(P('fx'), P('fy'), P('fz'), _v[10]), 1 - L);
    pole.set(P('lex'), P('ley'), P('lez')).applyQuaternion(Qt).applyQuaternion(Qr); this.reach('Left', leftAt, dir, P('flip'), pole, L, spine2, w);
    const curl = this.held.curl * L * w; for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let k = 1; k <= 3; k++) { const b = B[`mixamorigLeftHand${f}${k}`]; if (b) b.rotation.x += curl; }
    this.grip(w, P('gr'), this.a);
    // ---- the legs, the feet where the pose has them
    if (ankles) this.stand(ankles, legs, P, K, Qr, O, Qw[hips.name], hipW, dt); else for (const s2 of SIDES) this.plant[s2].on = false;
  }
  // The carry's place, from the chest as the clip has it, as numbers like any pose's (from the hips): it goes with most of the chest's turning
  carry(Qr, O, K, hipW, s) {
    const g = this.goal, H = this.h, c = H.bones.mixamorigSpine2, Qi = _q[4].copy(Qr).invert(), rel = _q[5].copy(Qi).multiply(c.getWorldQuaternion(_q[6])).multiply(_q[7].copy(this.rest.q.get(c)).invert()), q = _q[6].identity().slerp(rel, FOLLOW);
    if (this.level > 0) q.slerp(_q[7].set(0, q.y, 0, q.w).normalize(), this.level);   // (only the turn about the upright)
    const ph = H.ph * Math.PI * 2, step = Math.sin(ph * 2) * this.pump, rock = Math.sin(ph) * this.rock;
    const az = (g[AT.az] - rock) * DEG, el = (g[AT.el] + Math.sin(ph * 2 + 0.6) * this.rock * 0.4) * DEG, d = _v[3].set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const p = _v[4].set(g[AT.gx] * K - this.chest0.x * s, g[AT.gy] * K - this.chest0.y * s, g[AT.gz] * K - this.chest0.z * s).addScaledVector(d, step * K).applyQuaternion(q).add(c.getWorldPosition(_v[10]).sub(hipW).applyQuaternion(Qi)); d.applyQuaternion(q);
    g[AT.gx] = p.x / K; g[AT.gy] = (p.y + this.hips0.y * s) / K; g[AT.gz] = p.z / K; g[AT.az] = Math.atan2(d.x, d.z) / DEG; g[AT.el] = Math.asin(clamp(d.y, -1, 1)) / DEG;
  }
  // the place on the shaft (p, through held along dir) brought within the left arm's reach, by sliding the hand along it
  within(side, p, held, dir, spine2) {
    const L = this.limb[side + 'arm'], sh = pick(this.h.bones, side, 'Shoulder'), arm = L.b[0], c = _v[11].copy(arm.position).multiplyScalar(this.sc).applyQuaternion(_q[6].copy(this.Qw[spine2.name]).multiply(sh.quaternion)).add(this.Pw[sh.name]);
    const max = (L.len[0] + L.len[1]) * this.h.s + 7.5 * this.sc, to = _v[12].copy(p).sub(c); if (to.length() <= max) return;
    const t0 = -_v[13].copy(p).sub(c).dot(dir), near = _v[13].addScaledVector(dir, t0), d2 = near.lengthSq(), off = Math.sqrt(Math.max(0, max * max - d2)), along = p.clone().sub(held).dot(dir) + t0 + clamp(-t0, -off, off);
    p.copy(held).addScaledVector(dir, Math.max(along, 0.11 * this.h.k));   // (never onto the right hand)
  }
  // One arm to the shaft: its palm at p, the shaft along dir through the fist (flip 0: the thumb to its point, 1: to its butt), the elbow
  // on the pole's side; on: how closed on it the hand is (0: free, held easy). The collarbone goes a little of the way
  reach(side, p, dir, flip, pole, on, spine2, w) {
    const B = this.h.bones, L = this.limb[side + 'arm'], sh = pick(B, side, 'Shoulder'), [up, fore, hand] = L.b, Qw = this.Qw, Pw = this.Pw, sc = this.sc, right = side === 'Right', T = right ? 1 : -1;
    const Qsh = (Qw[sh.name] ||= Q4()).copy(Qw[spine2.name]).multiply(sh.quaternion), a = (Pw[up.name] ||= V3()).copy(up.position).multiplyScalar(sc).applyQuaternion(Qsh);
    // (the collarbone: turned a fifth of the way towards what the arm reaches for)
    { const from = _v[1].copy(a).normalize(), to = _v[3].copy(p).sub(Pw[sh.name]).normalize(), q = _q[4].identity().slerp(_q[5].setFromUnitVectors(from, to), 0.2); Qsh.premultiply(q); this.set(sh, Qw[spine2.name], Qsh, w); a.copy(up.position).multiplyScalar(sc).applyQuaternion(Qsh).add(Pw[sh.name]); }
    const l1 = L.len[0] * this.h.s, l2 = L.len[1] * this.h.s, s = _v[4].copy(dir), f = _v[10].copy(p).sub(a).normalize(), wrist = _v[11], elbow = _v[12], u = _v[13], n = V3(), e = V3(), hx = V3(), hy = V3(), hz = V3(), Qh = _q[4]; let ang = 0;
    if (flip > 0) { u.copy(f).addScaledVector(dir, -f.dot(dir)).normalize(); s.multiplyScalar(Math.cos(flip * Math.PI)).addScaledVector(n.crossVectors(dir, u), Math.sin(flip * Math.PI) * T); }   // (turned over about the palm's own way out, as a hand is)
    // (the hand's turn goes by the forearm's and the forearm's by where the wrist is: round a few times; a free hand just lies along the forearm, its wrist where the palm would be)
    const free = on < 0.999 ? 1 - ease(on * 2 - 1) : 0;
    for (let i = 0; i < 5; i++) {
      u.copy(f).addScaledVector(s, -f.dot(s)); if (u.lengthSq() < 1e-5) u.copy(UP).negate().addScaledVector(s, s.y); u.normalize();
      ang = clamp(Math.acos(clamp(s.dot(f), -1, 1)), WRIST[0] * DEG, WRIST[1] * DEG);
      hy.copy(s).multiplyScalar(Math.cos(ang)).addScaledVector(u, Math.sin(ang)); hx.copy(s).multiplyScalar(Math.sin(ang)).addScaledVector(u, -Math.cos(ang)).multiplyScalar(T); hz.crossVectors(hx, hy);
      if (free > 0) { hy.lerp(f, free).normalize(); hz.lerp(e.set(T, -0.5, 0).applyQuaternion(this.Qt).applyQuaternion(this.Qr), free * 0.95); hz.addScaledVector(hy, -hz.dot(hy)).normalize(); hx.crossVectors(hy, hz); }
      Qh.setFromRotationMatrix(_m.makeBasis(hx, hy, hz));
      wrist.fromArray(this.held.at).multiplyScalar(sc * (1 - free)).applyQuaternion(Qh).negate().add(p);
      n.subVectors(wrist, a); let d = n.length(); n.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.998); wrist.copy(a).addScaledVector(n, d);
      const c = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); e.copy(pole).addScaledVector(n, -pole.dot(n)); if (e.lengthSq() < 1e-6) e.set(0, -1, 0).addScaledVector(n, n.y); e.normalize();
      elbow.copy(a).addScaledVector(n, c).addScaledVector(e, h); f.subVectors(wrist, elbow).normalize();
    }
    const hinge = e.cross(n).normalize(), Qu = (Qw[up.name] ||= Q4()).setFromRotationMatrix(basis(_m, n.subVectors(elbow, a).normalize(), hinge)).multiply(L.inv[0]), Qf = (Qw[fore.name] ||= Q4()).setFromRotationMatrix(basis(_m2, f, hinge)).multiply(L.inv[1]);
    // (the hand's turn about the forearm shared with it, or the wrist would wring; measured from the middle of the way a
    // forearm turns, MID from palm down with the arm out at the side, and given up towards the far end of it, where it
    // would spring round from one side to the other)
    { const rel = _q[5].copy(Qf).multiply(L.end).invert().premultiply(Qh), d = _v[1].set(rel.x, rel.y, rel.z).dot(f), t = angDiff(2 * Math.atan2(d, rel.w) * T, MID * DEG); Qf.premultiply(_q[5].setFromAxisAngle(f, T * 0.55 * (MID * DEG + t * (1 - smooth(130, 180, Math.abs(t) / DEG))))); }
    this.set(up, Qsh, Qu, w); this.set(fore, Qu, Qf, w); this.set(hand, Qf, Qh, w);
    ((this.palm ||= { Left: V3(), Right: V3() })[side]).fromArray(this.held.at).multiplyScalar(sc).applyQuaternion(Qh).add(wrist); if (right) this.a = ang;
  }
  // a bone set to a turn in the world (its parent's being Qp), by the share w
  set(b, Qp, Q, w) { _q[7].copy(Qp).invert().multiply(Q); if (w > 0.999) b.quaternion.copy(_q[7]); else b.quaternion.slerp(_q[7], w); }
  // The spear in the right fist: slid through it to gr from its butt and turned in it to the angle a; with none of it (w
  // 0) gripped as anything else is (hero.holdRight)
  grip(w, gr = 0, a = 0) {
    const o = this.h.handR.children[0]; if (!o || !o.userData.spear) return; if (w === 0 && !this.slid) return; this.slid = w > 0;
    const P = this.held.at, t = lerp(-this.held.tilt, a, w), up = (gr - o.userData.spear.butt) * w * o.scale.x; o.rotation.set(0, Math.PI, -t, 'ZYX'); o.position.set(P[0] - Math.sin(t) * up, P[1] - Math.cos(t) * up, P[2]);
  }
  // where the clip has each ankle, its foot's turn and its knee, before the hips are moved
  ankles() { return Object.fromEntries(SIDES.map((s) => { const [up, knee, foot] = this.limb[s + 'leg'].b, k = knee.getWorldPosition(V3()), a = foot.getWorldPosition(V3()), h = up.getWorldPosition(V3()); return [s, { a, q: foot.getWorldQuaternion(Q4()), pole: k.addScaledVector(h, -0.5).addScaledVector(a, -0.5) }]; })); }
  // The legs under the hips, each ankle from where the clip has it to where the pose does (the left foot going first and the
  // right after, each lifted over the ground on its way), the knee over the foot. A foot of the pose's that is down
  // stays where it came down while the hero is carried on
  stand(was, legs, P, K, Qr, O, Qhip, hipW, dt) {
    for (const s of SIDES) {
      const l = s === 'Left' ? 'l' : 'r', L = this.limb[s + 'leg'], [up, knee, foot] = L.b, F = this.foot[s], k = s === 'Left' ? ease(legs / 0.7) : ease((legs - 0.3) / 0.7), Pl = this.plant[s];
      const yaw = _q[4].setFromAxisAngle(UP, P(l + 'yaw') * DEG), heel = _q[5].setFromAxisAngle(X, P(l + 'heel') * DEG), q = Q4().copy(Qr).multiply(yaw).multiply(heel).multiply(F.q);
      const t = _v[1].copy(F.off).multiplyScalar(this.h.s).applyQuaternion(heel).applyQuaternion(yaw), ball = _v[3].set(P(l + 'x') * K, P(l + 'y') * K, P(l + 'z') * K); t.add(ball); t.y += F.ball.y * this.h.s; t.applyQuaternion(Qr).add(O);
      // (how far the hero has been carried since this foot came down: undone, up to a stride, and let go of as it lifts)
      if (P(l + 'y') < 0.012 && legs > 0.5) { if (!Pl.on) { Pl.on = true; Pl.at.copy(O).add(Pl.off); } Pl.off.copy(Pl.at).sub(O); Pl.off.y = 0; if (Pl.off.length() > 0.5 * K) Pl.off.setLength(0.5 * K); } else { Pl.on = false; Pl.off.multiplyScalar(Math.exp(-dt * 16)); }
      t.add(Pl.off); const A = was[s], far = Math.hypot(A.a.x - t.x, A.a.z - t.z); t.lerpVectors(A.a, t, k); t.y += Math.min(0.06, far * 0.3) * 4 * k * (1 - k);
      const a = _v[4].copy(up.position).multiplyScalar(this.sc).applyQuaternion(Qhip).add(hipW), l1 = L.len[0] * this.h.s, l2 = L.len[1] * this.h.s, n = _v[10].copy(t).sub(a); let d = n.length(); n.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9985); t.copy(a).addScaledVector(n, d);
      const pole = _v[11].copy(Z).applyQuaternion(yaw).applyQuaternion(Qr).multiplyScalar(k).addScaledVector(A.pole.normalize(), 1 - k), e = _v[12].copy(pole).addScaledVector(n, -pole.dot(n)).normalize(), c = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), kn = _v[13].copy(a).addScaledVector(n, c).addScaledVector(e, h), hinge = e.cross(n).normalize();
      const Qu = Q4().setFromRotationMatrix(basis(_m, n.subVectors(kn, a).normalize(), hinge)).multiply(L.inv[0]), Qk = Q4().setFromRotationMatrix(basis(_m2, n.subVectors(t, kn).normalize(), hinge)).multiply(L.inv[1]);
      this.set(up, Qhip, Qu, 1); this.set(knee, Qu, Qk, 1); this.set(foot, Qk, A.q.slerp(q, k), 1);
      const toe = pick(this.h.bones, s, 'ToeBase'); if (toe) { const r = _q[6].copy(this.rest.q.get(foot)).invert().multiply(this.rest.q.get(toe)).multiply(_q[7].setFromAxisAngle(X, -P(l + 'heel') * DEG)); toe.quaternion.slerp(r, k); }
    }
  }
}
