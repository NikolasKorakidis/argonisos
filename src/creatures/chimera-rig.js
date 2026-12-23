// The Chimera's body in motion (chimera.js wears it, game/chimera-fight.js drives it). Nothing here is a clip: each frame
// the whole beast is posed from a few dozen numbers (POSE: where its hips and chest are, how its back, its three necks and
// its jaws bend, where each paw is), and those come from what it is doing: standing, going, turning, or one of its moves
// (chimera-moves.js: keys in time for each number). That is what lets a beast of 26 metres keep its feet where they come
// down, look at you while it walks, and land a blow at the moment the game says, at any pace and from any place.
//   feet    a planted paw is held where it came down, in the world; it lifts only to step, by the gait for the pace it is
//           going (walk, trot, gallop) or one at a time as it turns or settles, and comes down where its leg will want it.
//           The legs are then bent to reach (two bones and a paw), and the body brought down if they would not
//   trunk   hips, then the back bent bone by bone to the chest, the neck and the lion's head, which looks after you
//   goat    its neck and head out of the back, looking too, lagging behind the body as a long neck does; or asleep
//   tail    a snake of its own (serpent.js): its head goes where these say, and the rest of it follows as a snake's does
// Every bone is turned by a rotation from how it stands at rest, worked out in the beast's own frame, so it does not matter
// how the pack's rig has its axes. Metres and radians; x its left, y up, z ahead. Nothing here knows the game.
import * as THREE from 'three';
import { Serpent } from './serpent.js';

// (how much bigger it stands than its poses and moves are written for: the user, 22 Dec, "a bit bigger". Every length in POSE,
// in the moves and in the gaits is in the metres of a beast of 23; it stands 26 and a half from its jaws to its tail)
export const BIG = 1.15;
const MU = 0.0588;                              // (a metre of those poses, in the model's units)
export const UNIT = MU * BIG;                   // (metres to one of the model's units, as it stands)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), Y = V(0, 1);
// What it is posed from, and how each stands when it stands. Metres: hx hy hz the hips off their place, cy the chest's
// height off its own, cx how far it leans across. Radians: hp hw hr the hips' pitch (down ahead), turn (to its left) and roll;
// sp sw sr the back's, all its length; np nw the neck's, ep ew er the head's; jaw its jaw open (0..1); look how much it looks
// after you. The goat: gp gw its neck's, gh gq its head's, gj its jaw, gl its look, gs asleep. The serpent: ta the heading
// its head is at round the tail's root from straight behind (to its left), tr how far from the root, ty how high over the ground,
// tk how much of the way to a place in the world (tailAt), sj its jaw, sl its look, sw8 how much the tail weaves; tl limp.
// The paws, a (left fore), b (right fore), c (left hind), d (right hind): ?k off the ground and carried by the body (0..1),
// then ?x ?y ?z from where it hangs at rest, ?p its pitch (toes down)
export const POSE = { hx: 0, hy: -0.75, hz: 0, hp: 0, hw: 0, hr: 0, cy: -0.6, cx: 0, sp: 0, sw: 0, sr: 0, np: 0, nw: 0, ep: 0.05, ew: 0, er: 0, jaw: 0.12, look: 1,
  gp: 0, gw: 0, gh: 0, gq: 0, gj: 0, gl: 1, gs: 0, ta: 0, tr: 5.2, ty: 8.6, tk: 0, sj: 0.1, sl: 1, wave: 1, tl: 0,
  ak: 0, ax: 0, ay: 0, az: 0, ap: 0, bk: 0, bx: 0, by: 0, bz: 0, bp: 0, ck: 0, cX: 0, cY: 0, cZ: 0, cp: 0, dk: 0, dx: 0, dy: 0, dz: 0, dp: 0 };
const KEYS = Object.keys(POSE), PAW = [['ak', 'ax', 'ay', 'az', 'ap'], ['bk', 'bx', 'by', 'bz', 'bp'], ['ck', 'cX', 'cY', 'cZ', 'cp'], ['dk', 'dx', 'dy', 'dz', 'dp']];
// The gaits: how fast (m/s) each is full, the share of a stride a paw is down (duty), its length in time (s) at that pace,
// when in it each paw comes down (left fore, right fore, left hind, right hind), and what the body does with it: bob (m,
// twice a stride; a gallop once), roll and sway, rock (the trunk's pitch) and flex (the back's)
const GAITS = [
  { v: 0, duty: 0.7, T: 1.5, at: [0.25, 0.75, 0, 0.5], bob: 0.05, roll: 0.03, sway: 0.16, rock: 0, flex: 0, lift: 0.75 },
  { v: 4.5, duty: 0.6, T: 0.82, at: [0.27, 0.77, 0, 0.5], bob: 0.1, roll: 0.045, sway: 0.16, rock: 0, flex: 0, lift: 0.95 },
  { v: 7, duty: 0.46, T: 0.66, at: [0.5, 0, 0, 0.5], bob: 0.16, roll: 0.02, sway: 0.05, rock: 0.02, flex: 0.02, lift: 1 },
  { v: 10.5, duty: 0.28, T: 0.6, at: [0.5, 0.6, 0, 0.1], bob: 0, roll: 0.01, sway: 0, rock: 0.13, flex: 0.3, lift: 1.2 },
];
// (the serpent: how thick each part of it is, and how long its head from the neck to the nose, in the model's units)
const GIRTH = [15.4, 14.5, 13.6, 13.6, 14, 14, 13.6, 13, 12, 10.6, 9.6], HEAD = 43;
const LEGS = ['L_F', 'R_F', 'L_B', 'R_B'], TAIL = Array.from({ length: 11 }, (_, i) => `tail${i + 1}`);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _q = Q(), _r = Q(), _s = Q(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _eu = new THREE.Euler();
const euler = (q, p, w, r) => q.setFromEuler(_eu.set(p, w, r, 'YXZ'));   // (turn, then pitch, then roll)
// a rotation that takes one pair of directions (along, and roughly across) onto another
const basis = (m, along, across) => { _d.copy(along).normalize(); _e.crossVectors(_d, across).normalize(); _f.crossVectors(_e, _d); return m.makeBasis(_d, _e, _f); };
const carry = (q, a0, p0, a1, p1) => { basis(_m, a0, p0); basis(_n, a1, p1); return q.setFromRotationMatrix(_n.multiply(_m.transpose())); };

export class ChimeraRig {
  // root: the model (its bones under it), unscaled; body: what stands at its place in the world, turned its way
  constructor(root, body) {
    this.root = root; this.body = body; root.scale.setScalar(UNIT); root.updateWorldMatrix(true, true); this.B = {}; root.traverse((o) => { if (o.isBone) this.B[o.name] = o; });
    const inv = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), s = V(); this.R = {}; this.D = {}; this.P = {};
    for (const [k, b] of Object.entries(this.B)) { const p = V(), q = Q(); m.multiplyMatrices(inv, b.matrixWorld).decompose(p, q, s); this.R[k] = { p, q, pq: null, par: this.B[b.parent?.name] ? b.parent.name : null }; this.D[k] = Q(); this.P[k] = V().copy(p); }
    m.multiplyMatrices(inv, this.B.hips.parent.matrixWorld); this.top = m.clone().invert(); this.topQ = Q().setFromRotationMatrix(m).invert();
    this.order = []; const walk = (o) => { if (o.isBone) this.order.push(o.name); o.children.forEach(walk); }; walk(this.B.hips); this.has = { goat: !!this.B.goatHead, snake: !!this.B.snakeHead };
    this.p = { ...POSE }; this.want = { ...POSE }; this.t = Math.random() * 20; this.ph = Math.random(); this.v = 0; this.w = 0; this.heat = 0; this.falls = []; this.slip = 0; this.off = 0;
    this.legs = LEGS.map((n, i) => { const f = i < 2, N = f ? ['F1', 'F2', 'F3', 'F4', 'F5'] : ['B', 'B1', 'B2', 'B4', 'B5'], nm = (x) => (f ? `Leg_${n}${x.slice(1)}` : `Leg_${n}${x.slice(1)}`), b = N.map(nm), r = b.map((x) => this.R[x].p), hip = f ? 'spine3' : 'hips';
      const toe = V(r[4].x, 0, r[4].z), l1 = r[0].distanceTo(r[1]), l2 = r[1].distanceTo(r[2]), ln = V().subVectors(r[2], r[0]).normalize(), pole = V().subVectors(r[1], r[0]); pole.addScaledVector(ln, -pole.dot(ln)).normalize(); if (f) pole.set(Math.sign(r[0].x) * 0.25, 0, -1).addScaledVector(ln, 0).normalize(); else pole.set(Math.sign(r[0].x) * 0.2, 0, 1).normalize();
      return { i, fore: f, b, mid: f ? null : `Leg_${n}3`, hip, r, toe, l1, l2, pole, home: V(toe.x * UNIT * (f ? 1 : 1.02), 0, toe.z * UNIT + (f ? 0.15 : -0.55) * BIG), at: V(), from: V(), to: V(), yaw: 0, yaw0: 0, sw: -1, T: 0.4, k: 0, lift: 0.8, pos: V(), q: Q(), pitch: 0, air: 0, set: false }; });
    this.len = TAIL.map((n, i) => this.R[n].p.distanceTo(this.R[TAIL[i + 1] || (this.has.snake ? 'snakeHead' : 'tail11')].p)); if (!this.has.snake) this.len[10] = 20; this.long = this.len.reduce((a, b) => a + b, 0) * UNIT;
    this.grow = 1; this.gS = 1; this.S = TAIL.map(() => 1); this.lenS = [...this.len]; this.longS = this.long;   // (grow: how many times its size the serpent's head is, the tail swelling to it: the Chimera's last phase)
    this.tip = V(); this.snake = new Serpent(); this.so = { root: V(), out: V(), back: V(), to: V(), look: V(0, 0, 1), dir: null, M: new THREE.Matrix4(), len: [], rad: [], hot: 0, solids: [{ a: V(), b: V(), r: 1.75 * BIG }, ...(this.has.goat ? [{ a: V(), b: V(), r: 0.9 * BIG }] : [])], ground: (x, z, y) => this.ground(x, z, y) };
    this.lookAt = V(0, 2, 12); this.look = V(0, 2, 12); this.tailAt = V(); this.s = { gx: 0, gz: 0, vx: 0, vz: 0, hx: 0, hy: 0, ux: 0, uy: 0, bp: 0, br: 0, vp: 0, vr: 0 }; this.chestV = V(); this.chest0 = null; this.low = [0, 0]; this.gait = { ...GAITS[0], at: [...GAITS[0].at] };
  }
  // a jolt to one of its parts (a blow that hurt): head, goat, tail, body; k how hard; side which way it is knocked
  jolt(part, k = 1, side = Math.random() < 0.5 ? -1 : 1) { const s = this.s; if (part === 'head') { s.ux -= 5 * k; s.uy += 6 * k * side; } else if (part === 'goat') { s.vx -= 7 * k; s.vz += 5 * k * side; } else if (part === 'tail') (this.nudge ||= V()).add(_a.set(Math.cos(this.body.rotation.y) * 5 * k * side, 4 * k, -Math.sin(this.body.rotation.y) * 5 * k * side)); s.vp -= 0.5 * k; s.vr += 0.9 * k * side; }
  ground(x, z, y) { return this.groundAt ? this.groundAt(x, z, y) : this.body.position.y; }
  // where a paw wants to be standing (in the world) when the body will be at heading yaw, moved on by (dx, dz)
  homeAt(L, yaw, dx, dz, out) { const c = Math.cos(yaw), s = Math.sin(yaw), p = this.body.position, h = L.home; const x = h.x + (L.fore ? this.p.cx * 0.5 : this.p.hx * 0.3) * BIG; out.set(p.x + x * c + h.z * s + dx, 0, p.z - x * s + h.z * c + dz); out.y = this.ground(out.x, out.z, p.y); return out; }
  // all four put down under it at once (it has just come, or been moved)
  plant() { for (const L of this.legs) { this.homeAt(L, this.body.rotation.y, 0, 0, L.at); L.yaw = this.body.rotation.y; L.sw = -1; L.set = true; L.pos.copy(L.at); } }
  // ---- one frame. st: { v: how fast it goes ahead (m/s), w: how fast it turns (rad/s), air: how high it is off the ground, quick: how
  // fast the pose follows its keys (1 as usual), still: no stepping }. want: what it is posed from this frame (the keys of a
  // move over POSE: chimera.js)
  update(dt, st) {
    const B = this.body, p = this.p, w = this.want, s = this.s; dt = Math.min(dt, 0.05); this.t += dt; this.falls.length = 0; B.updateWorldMatrix(true, false); this.root.updateWorldMatrix(false, false);
    const M = this.root.matrixWorld, I = this.inv ||= new THREE.Matrix4(); I.copy(M).invert(); const yaw = B.rotation.y, v = st.v, av = Math.abs(v), air = st.air || 0;
    // the pose follows its keys, quicker the quicker the move
    const k = 1 - Math.exp(-dt * 16 * (st.quick ?? 1)); for (const n of KEYS) p[n] += (n === 'ta' ? ang(w[n] - p[n]) : w[n] - p[n]) * k;
    this.v += (v - this.v) * Math.min(1, dt * 8); this.w += (st.w - this.w) * Math.min(1, dt * 6);
    // ---- the gait for its pace, eased from the last
    const G = this.gait, gv = Math.max(av, Math.abs(st.w) * 3.2); let g0 = GAITS[0], g1 = GAITS[0], u = 0; for (let i = 0; i < GAITS.length - 1; i++) if (gv >= GAITS[i].v) { g0 = GAITS[i]; g1 = GAITS[i + 1]; u = clamp((gv - g0.v) / (g1.v - g0.v), 0, 1); }
    const e = 1 - Math.exp(-dt * 6); for (const n of ['duty', 'T', 'bob', 'roll', 'sway', 'rock', 'flex', 'lift']) G[n] += (mix(g0[n], g1[n], u) - G[n]) * e; const near = u > 0.5 ? g1 : g0; for (let i = 0; i < 4; i++) { let d = near.at[i] - G.at[i]; d -= Math.round(d); G.at[i] += d * e; }
    const going = air <= 0.01 && !st.still && gv > 0.35; this.go = (this.go || 0) + ((going ? 1 : 0) - (this.go || 0)) * Math.min(1, dt * 5); if (going) this.ph = (this.ph + dt / G.T) % 1;
    this.feet(dt, going, av, v, st, yaw, air);
    // ---- what the trunk does with the stride, and with its breath
    const go = this.go * Math.min(1, gv / 2), c1 = (this.ph + 0.08) * Math.PI * 2, br = Math.sin(this.t * (1.25 + 2.6 * this.heat)), bl = 0.035 + 0.05 * this.heat, run = clamp((av - 7.2) / 2.5, 0, 1) * go;
    const bob = -Math.cos(c1 * 2) * G.bob * go * (1 - run) + run * (0.12 + 0.34 * Math.sin(c1 + 2.2)), rock = run * G.rock * Math.sin(c1 + 0.5), flex = run * G.flex * Math.sin(c1 - 0.4);
    // springs: the trunk giving to a jolt, the necks lagging behind it
    const spring = (a, b, K, C, f = 0) => { s[b] += (-K * s[a] - C * s[b] + f) * dt; s[a] += s[b] * dt; };
    spring('bp', 'vp', 60, 9); spring('br', 'vr', 50, 8); spring('hx', 'ux', 110, 13); spring('hy', 'uy', 110, 13);
    const sx = p.hx + Math.sin(c1) * G.sway * go * (1 - run), hy = p.hy + bob + this.low[1], cy = p.cy + bob + br * bl + this.low[0] + (run ? -0.1 * run : 0), LT = 5.15;
    const pitch = Math.asin(clamp((hy - cy) / LT, -0.7, 0.7)) + p.hp + rock + s.bp, roll = p.hr + Math.sin(c1) * G.roll * go + s.br, lean = clamp(-this.w * av * 0.02, -0.12, 0.12);
    const D = this.D, P = this.P, R = this.R, curl = clamp(this.w * 0.32, -0.28, 0.28);
    euler(D.hips, pitch, p.hw, roll + lean); P.hips.copy(R.hips.p).add(_a.set(sx / MU, hy / MU, p.hz / MU));
    const turn = (n, par, a, b, c) => { const r = R[n], q = R[par]; D[n].copy(D[par]).multiply(euler(_q, a, b, c)); P[n].copy(r.p).sub(q.p).applyQuaternion(D[par]).add(P[par]); };
    const sp = p.sp + flex, sw = p.sw + curl, across = Math.atan2(p.cx, LT);
    turn('spine2', 'hips', sp * 0.3 - rock * 0.5, sw * 0.3 + across, p.sr * 0.3); turn('spine3', 'spine2', sp * 0.45 - rock * 0.5, sw * 0.4, p.sr * 0.4); turn('spine4', 'spine3', sp * 0.25, sw * 0.3, p.sr * 0.3);
    // ---- the lion's head after you: the neck and the head sharing the turn, as far as a neck goes
    this.look.lerp(this.lookAt, Math.min(1, dt * 7)); const L = _b.copy(this.look).applyMatrix4(I);
    const seek = (at, par, yawMax, upMax, dnMax) => { _c.subVectors(L, at).applyQuaternion(_s.copy(D[par]).invert()); return [clamp(Math.atan2(_c.x, _c.z), -yawMax, yawMax) * (Math.abs(Math.atan2(_c.x, _c.z)) > 2.5 ? 0.3 : 1), clamp(-Math.atan2(_c.y, Math.hypot(_c.x, _c.z)), -upMax, dnMax)]; };
    const [ly, lp] = seek(P.spine4, 'spine4', 1.05, 0.5, 0.55), lk = p.look, nb = go * (1 - run) * 0.035 * Math.sin(c1 * 2 + 0.8);
    turn('neck', 'spine4', p.np + lp * 0.45 * lk + nb + s.hx * 0.4 - pitch * 0.35 * lk - sp * 0.35, p.nw + ly * 0.5 * lk + s.hy * 0.4, 0);
    turn('head', 'neck', p.ep + lp * 0.5 * lk + s.hx * 0.6 - pitch * 0.35 * lk - rock * 0.6, p.ew + ly * 0.45 * lk + s.hy * 0.6, p.er);
    turn('mouth', 'head', clamp(p.jaw, 0, 1.1) * 0.75 - 0.42, 0, 0);
    if (P.tongue) for (let i = 0, par = 'mouth'; i < 6; i++) { const n = 'tongue' + (i ? i + 1 : ''); if (!R[n]) break; turn(n, par, (i ? -0.04 : -0.1) + p.jaw * (i > 2 ? 0.12 : 0), Math.sin(this.t * 2.2 + i) * 0.03, 0); par = n; }
    // ---- the goat: its neck lagging as the back under it moves, its head after you
    if (this.has.goat) {
      const ch = _a.copy(P.spine2).applyMatrix4(M); if (!this.chest0) this.chest0 = ch.clone(); const vx = (ch.x - this.chest0.x) / Math.max(dt, 1e-3), vy = (ch.y - this.chest0.y) / Math.max(dt, 1e-3), vz = (ch.z - this.chest0.z) / Math.max(dt, 1e-3); this.chest0.copy(ch);
      const ax = clamp((vx - this.chestV.x) / Math.max(dt, 1e-3), -60, 60), az = clamp((vz - this.chestV.z) / Math.max(dt, 1e-3), -60, 60), ay = clamp((vy - this.chestV.y) / Math.max(dt, 1e-3), -60, 60); this.chestV.lerp(_a.set(vx, vy, vz), Math.min(1, dt * 12));
      const fa = ax * Math.sin(yaw) + az * Math.cos(yaw), sa = ax * Math.cos(yaw) - az * Math.sin(yaw); spring('gx', 'vx', 46, 7.5, -fa * 0.22 + ay * 0.12); spring('gz', 'vz', 46, 7.5, sa * 0.22); s.gx = clamp(s.gx, -0.7, 0.7); s.gz = clamp(s.gz, -0.7, 0.7);
      const z = p.gs, aw = 1 - z, idle = Math.sin(this.t * 0.9) * 0.05, lag = aw * 0.8 + 0.2, sl = z * 0.62, gp = p.gp - pitch * 0.5 * aw + s.gx * lag + idle * aw, gw = p.gw + Math.sin(this.t * 0.63) * 0.07 * aw;
      turn('goat1', 'spine2', gp * 0.4 + sl * 1.25, gw * 0.3, s.gz * 0.45 * lag + z * 0.25); turn('goat2', 'goat1', gp * 0.35 + sl * 0.9, gw * 0.35, s.gz * 0.35 * lag); turn('goat3', 'goat2', gp * 0.25 + sl * 0.5, gw * 0.35, s.gz * 0.2 * lag);
      if (this.goatAt) L.copy(this.goatAt).applyMatrix4(I); const [gy, gl] = seek(P.goat3, 'goat3', 1.5, 0.7, 1.1), gk = p.gl * aw; turn('goatHead', 'goat3', p.gh + gl * 0.8 * gk - z * 0.5 - s.gx * 0.3, p.gq + gy * 0.85 * gk, 0); turn('goatJaw', 'goatHead', clamp(p.gj, 0, 1.2) * 0.75 - 0.3, 0, 0);
    }
    this.tail(dt, st, I, M, yaw);
    for (const l of this.legs) this.leg(l);
    this.write(dt);
  }
  // ---- the paws
  feet(dt, going, av, v, st, yaw, air) {
    const G = this.gait, p = this.p, vx = Math.sin(yaw) * v, vz = Math.cos(yaw) * v; let up = 0; for (const L of this.legs) if (L.sw >= 0) up++;
    if (!this.legs[0].set) this.plant();
    const start = (L, T, lift) => { L.sw = 0; L.T = T; L.from.copy(L.pos); L.yaw0 = L.yaw; L.lift = lift * BIG; L.flew = true; };
    for (const L of this.legs) {
      const a = clamp(p[PAW[L.i][0]], 0, 1), held = Math.max(a, air > 0.02 ? 1 : 0); L.air += (held - L.air) * Math.min(1, dt * (held > L.air ? 14 : 18)); if (held > 0.5) { L.free = true; L.sw = -1; }
      else if (L.free) { L.free = false; L.air = Math.min(L.air, 1); this.homeAt(L, yaw, vx * 0.05, vz * 0.05, L.at); L.yaw = yaw; L.down = true; }   // (set down: from now on it belongs to the ground)
      if (L.free) continue;
      if (L.down && L.air < 0.05) { L.down = false; this.falls.push({ i: L.i, p: L.at.clone(), k: 1.6 }); }
      const swT = Math.max(0.2, (1 - G.duty) * G.T), hT = G.duty * G.T * 0.5;
      if (L.sw < 0) {
        const f = (this.ph - G.at[L.i] + 2) % 1;   // (0: it comes down; its duty over, it lifts)
        if (going && f >= G.duty && f < G.duty + 0.5 * (1 - G.duty) && !L.down) start(L, swT, G.lift);
        else if (!going && !st.still && up < 1 && !L.down) {   // (standing: a paw too far from where its leg wants it steps there, the worst first)
          this.homeAt(L, yaw, 0, 0, _a); const off = Math.hypot(_a.x - L.at.x, _a.z - L.at.z) + Math.abs(ang(yaw - L.yaw)) * 1.2; if (off > 0.5 * BIG && this.legs.every((q) => q === L || q.free || Math.hypot(this.homeAt(q, yaw, 0, 0, _a).x - q.at.x, _a.z - q.at.z) <= off + 0.02)) { start(L, 0.42, 0.55); up++; } }
        else if (going) { this.homeAt(L, yaw, 0, 0, _a); if (Math.hypot(_a.x - L.at.x, _a.z - L.at.z) > 2.6 * BIG && up < 3) start(L, 0.22, 0.6); }   // (left behind: it catches up)
      }
      if (L.sw >= 0) {
        L.sw += dt / L.T; const left = Math.max(0, 1 - L.sw) * L.T, ah = left + (going ? hT : 0), wy = yaw + st.w * ah; this.homeAt(L, wy, vx * ah, vz * ah, L.to);
        if (L.sw >= 1) { L.sw = -1; L.at.copy(L.to); L.yaw = wy; L.pos.copy(L.at); this.falls.push({ i: L.i, p: L.at.clone(), k: clamp(0.7 + av / 12, 0.7, 1.5) }); }
        else { const k = sm(L.sw), h = Math.sin(Math.PI * Math.min(1, L.sw * 1.06)) ** 0.8; L.pos.lerpVectors(L.from, L.to, k); L.pos.y = mix(L.from.y, L.to.y, k) + h * L.lift; L.yaw = L.yaw0 + ang(wy - L.yaw0) * k; L.pitch = 0.55 * Math.sin(Math.PI * clamp(L.sw * 1.35, 0, 1)) - 0.25 * Math.sin(Math.PI * clamp((L.sw - 0.45) / 0.55, 0, 1)); }
      } else { L.pos.copy(L.at); this.homeAt(L, yaw, 0, 0, _a); const back = (_a.x - L.at.x) * Math.sin(yaw) + (_a.z - L.at.z) * Math.cos(yaw) - (L.fore ? 0.5 : 0.2) + (L.fore ? 0 : p.hz * 0.6); L.pitch += (clamp(back * 0.42, 0, 0.75) - L.pitch) * Math.min(1, dt * 14); }   // (left behind as the body goes on over it, its heel comes up)
    }
  }
  // a leg bent to its paw: the shoulder (or the hip) where the trunk has it, the paw where it stands (or where the body
  // carries it), the knee between them by the leg's two lengths
  leg(L) {
    const { D, P, R } = this, n = PAW[L.i], p = this.p, [a, b, c, f4, f5] = L.b, hip = L.hip, yaw = this.body.rotation.y;
    if (L.fore) { const sh = a.slice(0, -1); D[sh].copy(D[hip]); P[sh].copy(R[sh].p).sub(R[hip].p).applyQuaternion(D[hip]).add(P[hip]); P[a].copy(R[a].p).sub(R[sh].p).applyQuaternion(D[sh]).add(P[sh]); } else P[a].copy(R[a].p).sub(R[hip].p).applyQuaternion(D[hip]).add(P[hip]);
    const g = _a.copy(L.pos).applyMatrix4(this.inv), k = sm(L.air); euler(L.q, L.pitch, ang(L.yaw - yaw), 0);
    if (k > 0.001) { const h = _b.copy(L.toe).sub(R[hip].p).add(_c.set(p[n[1]] / MU, p[n[2]] / MU, p[n[3]] / MU)).applyQuaternion(D[hip]).add(P[hip]); if (this.body.userData.floor !== false) h.y = Math.max(h.y, 0.5); g.lerp(h, k); euler(_q, p[n[4]], 0, 0).premultiply(D[hip]); L.q.slerp(_q, k); }
    // (toe: the paw's point on the ground; the wrist over it)
    const W = _c.copy(R[c].p).sub(L.toe).applyQuaternion(L.q).add(g), S = P[a], to = _b.subVectors(W, S), d0 = to.length(), most = (L.l1 + L.l2) * 0.992, d = clamp(d0, Math.abs(L.l1 - L.l2) + 1, most);
    L.over = d0 - most; { const hh = Math.hypot(to.x, to.z), s0 = -to.y, can = Math.sqrt(Math.max(0, most * most * 0.985 - hh * hh)); L.need = s0 - can; } if (d0 > 1e-4) to.divideScalar(d0); const pole = _e.copy(L.pole).applyQuaternion(D[hip]); pole.addScaledVector(to, -pole.dot(to)).normalize(); const po = L.po ||= V(); po.copy(pole);
    const ca = clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca), K = P[b].copy(S).addScaledVector(to, L.l1 * ca).addScaledVector(pole, L.l1 * sa), w = P[c].copy(S).addScaledVector(to, d);
    // each bone turned from how it lies at rest, its bend kept the same side
    const r = L.r, n0 = L.n0 ||= V().copy(L.pole), up0 = L.u0 ||= V().subVectors(r[1], r[0]), lo0 = L.w0 ||= V().subVectors(r[2], r[1]), A1 = L.a1 ||= V(), B1 = L.b1 ||= V(); A1.subVectors(K, S); B1.subVectors(w, K);
    carry(D[a], up0, n0, A1, po); carry(D[b], lo0, n0, B1, po); D[c].copy(L.q); D[f4].copy(L.q); D[f5].copy(L.q);
    if (L.mid) D[L.mid].copy(L.q);
  }
  // ---- the tail: where the serpent's head wants to be, and how (serpent.js finds the rest of it); its bones laid along it
  tail(dt, st, I, M, yaw) {
    const { D, P, R } = this, p = this.p; if (Math.abs(this.grow - this.gS) > 1e-4) this.swell(this.grow); const S = this.S, Sn = this.snake, o = this.so, tl = clamp(p.tl, 0, 1), wv = p.wave;
    P.tail1.copy(R.tail1.p).sub(R.hips.p).applyQuaternion(D.hips).add(P.hips); const root = o.root.copy(P.tail1).applyMatrix4(M); o.M.copy(this.body.matrixWorld);
    o.out.set(0, -0.12 - 0.15 * tl, -1).applyQuaternion(D.hips).transformDirection(M); o.back.copy(Y).applyQuaternion(D.hips).transformDirection(M);
    // round the root, at a heading, a distance and a height; weaving, and left behind as the body turns
    const t = this.t, sway = wv * (0.3 * Math.sin(t * 0.62) + 0.1 * Math.sin(t * 1.37 + 1)) - clamp(this.w * 0.6, -0.6, 0.6), h = yaw + Math.PI + p.ta + sway, gy = this.ground(root.x - Math.sin(yaw) * 6 * BIG, root.z - Math.cos(yaw) * 6 * BIG, this.body.position.y) + (st.air || 0);
    const T = o.to.set(root.x + Math.sin(h) * p.tr * BIG, gy + (p.ty + wv * 0.4 * Math.sin(t * 0.9 + 0.7) - this.go * 0.4) * BIG, root.z + Math.cos(h) * p.tr * BIG), at = p.tk > 0.004, w = this.want.tk;
    // or in a blow, down a straight line from where it was drawn back to, its nose (nose) or its neck at the place it is thrown at
    if (at) { if (!this.thrown) { this.thrown = true; (this.line ||= V()).subVectors(this.tailAt, Sn.set ? Sn.X[11] : T); if (st.nose) this.line.y = Math.min(this.line.y, -0.35 * Math.hypot(this.line.x, this.line.z)); this.line.normalize(); } T.lerp(_b.copy(this.tailAt).addScaledVector(this.line, st.nose ? -HEAD * 0.86 * UNIT * this.gS : 0), p.tk); } else this.thrown = false;
    o.dir = at && st.nose && p.tk > 0.3 ? (this.nd ||= V()).copy(this.tailAt).sub(Sn.X[11]).addScaledVector(this.line, 0.6).normalize() : null; o.bite = at && !!st.bite; o.hot = Math.max(st.whip || 0, at && (w > p.tk + 0.02 || (w > 0.6 && Sn.v.length() > 5)) ? 1 : 0, st.hot || 0); o.slow = st.slow || 9.5; o.calm = st.calm || 3.2; o.heavy = 0.35 + 0.65 * Math.max(tl, this.low3 || 0); o.rear = (1 - tl) * (1 - p.tk); o.limp = tl; o.near = tl * p.tk; o.weave = wv * (1 - tl); o.head = HEAD * UNIT * this.gS;
    // (thrown down, its snout falls towards who threw it, and stays there: that is where it is struck)
    if (o.near > 0.02 && !st.nose) { if (o.near < 0.7 || !this.fell) (this.fell ||= V()).subVectors(this.look, Sn.X[11]).setY(0).normalize(); o.dir = this.fell; }
    o.look.subVectors(this.look, Sn.X[11]).normalize(); if (p.sl < 0.99) { _b.subVectors(Sn.X[11], Sn.X[10]).normalize(); if (_b.lengthSq() > 0.5) o.look.lerp(_b, 1 - clamp(p.sl, 0, 1)).normalize(); }
    for (let j = 0; j < 11; j++) { o.len[j] = this.lenS[j] * UNIT; o.rad[j] = GIRTH[j] * UNIT * S[j]; }
    const [B0, B1] = o.solids; B0.a.copy(P.hips).applyMatrix4(M); B0.b.copy(P.spine4).applyMatrix4(M); if (B1) { B1.a.copy(P.goat1).applyMatrix4(M); B1.b.copy(P.goatHead).applyMatrix4(M); }
    if (this.nudge) { Sn.kick.add(this.nudge); this.nudge = null; } Sn.step(dt, o); this.tip.copy(Sn.X[11]);
    let par = 'hips'; for (let j = 0; j < (this.has.snake ? 12 : 11); j++) { const n = j < 11 ? TAIL[j] : 'snakeHead'; if (j) P[n].copy(R[n].p).sub(R[par].p).multiplyScalar(S[j - 1]).applyQuaternion(D[par]).add(P[par]); const rest = j < 11 && R[TAIL[j + 1] || 'snakeHead'] ? _a.subVectors(R[TAIL[j + 1] || 'snakeHead'].p, R[n].p) : _a.set(0, 0, -1); carry(D[n], rest, Y, _b.copy(Sn.ds[j]).transformDirection(I), _c.copy(Sn.ups[j]).transformDirection(I)); par = n; }
    if (this.has.snake) { const n = 'snakeHead'; this.mouthful(dt, S[10], sm((p.sj - 0.22) / 0.55)); P.snakeJaw.copy(R.snakeJaw.p).sub(R[n].p).multiplyScalar(S[10]).applyQuaternion(D[n]).add(P[n]); D.snakeJaw.copy(D[n]).multiply(euler(_q, -clamp(p.sj, 0, 1.3) * 0.8, 0, 0)); }
  }
  // the serpent's fangs, folded along the roof of its mouth and swung down as it opens (open, 0 to 1); and its tongue, out and
  // in again through the notch of its lip every few seconds while its mouth is shut
  mouthful(dt, k, open) {
    const { D, P, R, B } = this, n = 'snakeHead'; if (R.snakeFang) { P.snakeFang.copy(R.snakeFang.p).sub(R[n].p).multiplyScalar(k).applyQuaternion(D[n]).add(P[n]); D.snakeFang.copy(D[n]).multiply(euler(_q, 1.4 * open, 0, 0)); }
    const b = B.snakeTongue; if (!b) return; const T = this.flick ||= { t: 1, at: b.position.clone(), q: b.quaternion.clone(), f: V(0, 0, -1).applyQuaternion(_s.copy(R[n].q).invert()) }; T.t -= dt; if (T.t < -0.75) T.t = 1.2 + Math.random() * 3.5;
    const u = T.t < 0 ? -T.t / 0.75 : 0, out = u ? sm(Math.min(u * 4, (1 - u) * 4)) * (1 - open) : 0; b.scale.setScalar(Math.max(0.001, out)); b.position.copy(T.at).addScaledVector(T.f, out * 19); b.quaternion.copy(T.q).multiply(euler(_q, Math.sin(u * 34) * 0.16 * out, 0, 0));
  }
  // the serpent grown to G times its size at the head: the tail's bones from the third on each a share of it bigger, so the
  // tail swells and lengthens towards the head and its root still fits the hips (S: how big each bone is in the world)
  swell(G) {
    this.gS = G; const g = Math.pow(G, 1 / 9); let k = 1; for (let j = 0; j < 11; j++) { const b = this.B[TAIL[j]]; if (j >= 2) { b.scale.setScalar(g); k *= g; } this.S[j] = k; }
    this.lenS = this.len.map((l, j) => l * this.S[j]); this.longS = this.lenS.reduce((a, b) => a + b, 0) * UNIT;
  }
  // the bones written: each turned against the one it hangs from; and the trunk let down next frame if a leg could not reach
  write(dt) {
    const { D, R, B } = this; for (const n of this.order) { const r = R[n], par = r.par; if (n !== 'hips' && !this.moved(n)) continue; _q.copy(D[n]).multiply(r.q); if (n === 'hips' || !par) { _q.premultiply(this.topQ); B[n].position.copy(this.P[n]).applyMatrix4(this.top); } else _q.premultiply(_r.copy(D[par]).multiply(R[par].q).invert()); B[n].quaternion.copy(_q); }
    // (how far each end of the trunk must come down for its planted legs to reach, and how fast that is growing: taken quickly, but over a few frames, or the whole of it dropped a metre in one; given back slowly)
    const N = this.needs ||= [0, 0]; let off = 0; for (const e of [0, 1]) { let n = -9, o = -9; for (const L of [this.legs[e * 2], this.legs[e * 2 + 1]]) if (L.air < 0.5) { n = Math.max(n, L.need * MU); o = Math.max(o, L.over * UNIT); } const want = this.low[e] - n - Math.max(0, n - N[e]) * 1.2 - 0.02; N[e] = n; this.low[e] = clamp(want < this.low[e] ? Math.max(want, this.low[e] - Math.max(0.09, 18 * dt)) : Math.min(want, this.low[e] + 0.012), -1.7, 0); off = Math.max(off, o); }
    this.off = off;   // (how far short a planted leg falls of its paw, for the tests)
    this.root.updateWorldMatrix(false, true);
  }
  moved(n) { return (this.mv ||= new Set(['hips', 'spine2', 'spine3', 'spine4', 'neck', 'head', 'mouth', 'tongue', 'tongue2', 'tongue3', 'tongue4', 'tongue5', 'tongue6', 'goat1', 'goat2', 'goat3', 'goatHead', 'goatJaw', 'snakeHead', 'snakeJaw', 'snakeFang', ...TAIL, ...this.legs.flatMap((L) => [...L.b, ...(L.mid ? [L.mid] : [])])])).has(n); }
}
