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
//   tail    a curve from the hips to the serpent's head, as long as the tail is, wherever the head wants to be
// Every bone is turned by a rotation from how it stands at rest, worked out in the beast's own frame, so it does not matter
// how the pack's rig has its axes. Metres and radians; x its left, y up, z ahead. Nothing here knows the game.
import * as THREE from 'three';

// (how much bigger it stands than its poses and moves are written for: the user, 22 Dec, "a bit bigger". Every length in POSE,
// in the moves and in the gaits is in the metres of a beast of 23; it stands 26 and a half from its jaws to its tail)
export const BIG = 1.15;
const MU = 0.0588;                              // (a metre of those poses, in the model's units)
export const UNIT = MU * BIG;                   // (metres to one of the model's units, as it stands)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), Y = V(0, 1), Z = V(0, 0, 1);
// What it is posed from, and how each stands when it stands. Metres: hx hy hz the hips off their place, cy the chest's
// height off its own, cx how far it leans across. Radians: hp hw hr the hips' pitch (down ahead), turn (to its left) and roll;
// sp sw sr the back's, all its length; np nw the neck's, ep ew er the head's; jaw its jaw open (0..1); look how much it looks
// after you. The goat: gp gw its neck's, gh gq its head's, gj its jaw, gl its look, gs asleep. The serpent: ta the heading
// its head is at round the tail's root from straight behind (to its left), tr how far from the root, ty how high over the ground,
// tk how much of the way to a place in the world (tailAt), sj its jaw, sl its look, sw8 how much the tail weaves; tl limp.
// The paws, a (left fore), b (right fore), c (left hind), d (right hind): ?k off the ground and carried by the body (0..1),
// then ?x ?y ?z from where it hangs at rest, ?p its pitch (toes down)
export const POSE = { hx: 0, hy: -0.75, hz: 0, hp: 0, hw: 0, hr: 0, cy: -0.6, cx: 0, sp: 0, sw: 0, sr: 0, np: 0, nw: 0, ep: 0.05, ew: 0, er: 0, jaw: 0.12, look: 1,
  gp: 0, gw: 0, gh: 0, gq: 0, gj: 0, gl: 1, gs: 0, ta: 0, tr: 5, ty: 5, tk: 0, sj: 0.1, sl: 1, wave: 1, tl: 0,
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
    this.tip = V(); this.tipV = V(); this.tipSet = false; this.pts = Array.from({ length: 12 }, () => V()); this.curve = Array.from({ length: 41 }, () => V());
    this.lookAt = V(0, 2, 12); this.look = V(0, 2, 12); this.tailAt = V(); this.s = { gx: 0, gz: 0, vx: 0, vz: 0, hx: 0, hy: 0, ux: 0, uy: 0, bp: 0, br: 0, vp: 0, vr: 0 }; this.chestV = V(); this.chest0 = null; this.low = [0, 0]; this.gait = { ...GAITS[0], at: [...GAITS[0].at] };
  }
  // a jolt to one of its parts (a blow that hurt): head, goat, tail, body; k how hard; side which way it is knocked
  jolt(part, k = 1, side = Math.random() < 0.5 ? -1 : 1) { const s = this.s; if (part === 'head') { s.ux -= 5 * k; s.uy += 6 * k * side; } else if (part === 'goat') { s.vx -= 7 * k; s.vz += 5 * k * side; } else if (part === 'tail') this.tipV.add(_a.set(6 * k * side, 5 * k, 0)); s.vp -= 0.5 * k; s.vr += 0.9 * k * side; }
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
    const k = 1 - Math.exp(-dt * 16 * (st.quick ?? 1)); for (const n of KEYS) p[n] += (w[n] - p[n]) * k;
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
    this.write();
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
  // ---- the tail: a curve from its root to the serpent's head, as long as the tail is
  tail(dt, st, I, M, yaw) {
    const { D, P, R } = this, p = this.p; if (Math.abs(this.grow - this.gS) > 1e-4) this.swell(this.grow); const S = this.S;
    P.tail1.copy(R.tail1.p).sub(R.hips.p).applyQuaternion(D.hips).add(P.hips); const root = _a.copy(P.tail1).applyMatrix4(M), lng = this.longS, tl = clamp(p.tl, 0, 1), wv = p.wave;
    // where the serpent's head wants to be: round the root, or at a place in the world; weaving, and trailing behind as it turns
    const t = this.t, sway = wv * (0.32 * Math.sin(t * 0.8) + 0.12 * Math.sin(t * 1.9 + 1)) - clamp(this.w * 0.6, -0.6, 0.6), h = yaw + Math.PI + p.ta + sway, gy = this.ground(root.x - Math.sin(yaw) * 6 * BIG, root.z - Math.cos(yaw) * 6 * BIG, this.body.position.y) + (st.air || 0);
    const T = this.aim ||= V(); T.set(root.x + Math.sin(h) * p.tr * BIG, gy + (p.ty + wv * 0.35 * Math.sin(t * 1.3 + 0.7) - this.go * 0.4) * BIG, root.z + Math.cos(h) * p.tr * BIG); if (p.tk > 0.001) T.lerp(this.tailAt, p.tk);
    if (!this.tipSet || this.tip.distanceTo(T) > 30) { this.tip.copy(T); this.tipSet = true; }
    const K = mix(38, 900, clamp((st.whip || 0) + p.tk, 0, 1)), C = 2 * Math.sqrt(K) * (p.tk > 0.3 || st.whip ? 1 : 0.55); for (let n = 0, q = dt / 3; n < 3; n++) { _b.subVectors(T, this.tip).multiplyScalar(K).addScaledVector(this.tipV, -C); this.tipV.addScaledVector(_b, q); this.tip.addScaledVector(this.tipV, q); }
    const fl = this.ground(this.tip.x, this.tip.z, this.body.position.y) + 7.6 * UNIT * this.gS;   // (its head on the ground, not in it, however big it has grown)
    if (this.tip.y < fl) { this.tip.y = fl; this.tipV.y = Math.max(0, this.tipV.y); }
    _b.subVectors(this.tip, root); const far = _b.length(), max = lng * 0.985; if (far > max) this.tip.copy(root).addScaledVector(_b, max / far);
    // in its own frame: out of the hips along the tail's way, and into the head from behind it (the head looks at you, or along its strike)
    const A = P.tail1, E = _c.copy(this.tip).applyMatrix4(I), d0 = V(0, -0.1 - 0.2 * tl, -1).applyQuaternion(_q.copy(D.hips)).normalize(), d1 = V().subVectors(_d.copy(this.look).applyMatrix4(I), E); d1.y *= 0.5; d1.normalize(); _e.subVectors(E, A).normalize(); d1.lerp(_e, clamp(p.tk * 1.2 + (1 - p.sl), 0, 1)).normalize(); if (d1.lengthSq() < 0.5) d1.copy(_e);
    const want = lng / UNIT, C1 = V(), C2 = V(), pt = (u, out) => { const a = 1 - u; return out.copy(A).multiplyScalar(a * a * a).addScaledVector(C1, 3 * a * a * u).addScaledVector(C2, 3 * a * u * u).addScaledVector(E, u * u * u); };
    const N = this.curve.length - 1, build = (q) => { C1.copy(A).addScaledVector(d0, q); C2.copy(E).addScaledVector(d1, -q * 0.9); C2.y = Math.max(C2.y, 8 * this.gS); let l = 0; for (let i = 0; i <= N; i++) { pt(i / N, this.curve[i]); this.curve[i].y = Math.max(this.curve[i].y, 9 * mix(1, this.gS, i / N)); if (i) l += this.curve[i].distanceTo(this.curve[i - 1]); } return l; };
    let lo = 2, hi = want * 1.3; for (let i = 0; i < 9; i++) { const q = (lo + hi) / 2; if (build(q) > want) hi = q; else lo = q; } build((lo + hi) / 2);
    // along it, a bone at a time; a slow wave running down it
    const pts = this.pts; pts[0].copy(A); let i = 0, l = 0; for (let j = 0, s = 0; j < 11; j++) { s += this.lenS[j]; while (i < N && l + this.curve[i].distanceTo(this.curve[i + 1]) < s) { l += this.curve[i].distanceTo(this.curve[i + 1]); i++; } const a = this.curve[Math.min(i, N)], b = this.curve[Math.min(i + 1, N)], q = a.distanceTo(b); pts[j + 1].copy(a); if (q > 1e-4) pts[j + 1].lerp(b, clamp((s - l) / q, 0, 1)); const am = wv * (1 - p.tk) * (1 - tl) * 4.5 * Math.sin((j / 10) * Math.PI) * Math.sin(t * 2.1 - j * 0.75); pts[j + 1].x += am; }
    this.ease(pts, E, 9);
    let par = 'hips'; for (let j = 0; j < 11; j++) { const n = TAIL[j], nx = TAIL[j + 1] || (this.has.snake ? 'snakeHead' : null); if (j) P[n].copy(R[n].p).sub(R[par].p).multiplyScalar(S[j - 1]).applyQuaternion(D[par]).add(P[par]); const rest = _d.copy(nx ? R[nx].p : _e.copy(R[n].p).addScaledVector(Z, -20)).sub(R[n].p).applyQuaternion(D[par]).normalize(); _f.subVectors(pts[j + 1], P[n]); if (_f.lengthSq() < 1) _f.copy(rest); D[n].copy(D[par]).premultiply(_q.setFromUnitVectors(rest, _f.normalize())); par = n; }
    if (this.has.snake) {   // the serpent's head: level, and looking where it looks, as far as its neck lets it turn from the tail's end
      const n = 'snakeHead'; P[n].copy(R[n].p).sub(R[par].p).multiplyScalar(S[10]).applyQuaternion(D[par]).add(P[par]); const along = _d.set(0, 0, -1).applyQuaternion(D[par]).normalize(), see = _e.copy(this.look).applyMatrix4(I).sub(P[n]).normalize(), dir = V().copy(along).lerp(see, clamp(p.sl, 0, 1) * (1 - p.tk) * 0.75).normalize(); if (dir.lengthSq() < 0.5) dir.copy(along);
      const up = V(0, 1, 0).addScaledVector(dir, -dir.y); if (up.lengthSq() < 0.02) up.set(0, 0, 1); carry(D[n], _a.set(0, 0, -1), Y, dir.clone(), up.normalize()); if (tl > 0.01) D[n].slerp(_s.copy(D[par]), tl * 0.6);
      this.mouthful(dt, S[10], sm((p.sj - 0.22) / 0.55)); P.snakeJaw.copy(R.snakeJaw.p).sub(R[n].p).multiplyScalar(S[10]).applyQuaternion(D[n]).add(P[n]); D.snakeJaw.copy(D[n]).multiply(euler(_q, -clamp(p.sj, 0, 1.3) * 0.8, 0, 0)); }
  }
  // Where the curve folds sharply (the tail thrown round to its own front) the bend is let run out along it, as a snake's
  // does: over one joint its belly tore open. Each point drawn towards the middle of its neighbours, then the lengths put
  // right again from the head back and from the root out, a few times over; its root and its head stay where they were.
  ease(pts, E, floor) {
    let sharp = 0; for (let j = 1; j < 11; j++) sharp = Math.max(sharp, _a.subVectors(pts[j], pts[j - 1]).angleTo(_b.subVectors(pts[j + 1], pts[j]))); this.sharp = sharp; const w = clamp((sharp - 0.45) / 0.35, 0, 1); if (!w) return;
    const Q = this.soft ||= pts.map(() => V()), L = this.lenS; Q.forEach((q, j) => q.copy(pts[j])); _d.copy(Q[0]); _e.copy(E);
    for (let n = 0; n < 14; n++) {
      for (let j = 1; j < 11; j++) { Q[j].lerp(_a.addVectors(Q[j - 1], Q[j + 1]).multiplyScalar(0.5), 0.55); Q[j].y = Math.max(Q[j].y, floor * mix(1, this.gS, j / 11)); }
      Q[11].copy(_e); for (let j = 10; j >= 0; j--) Q[j].sub(Q[j + 1]).setLength(L[j]).add(Q[j + 1]);
      Q[0].copy(_d); for (let j = 0; j < 11; j++) Q[j + 1].sub(Q[j]).setLength(L[j]).add(Q[j]);
    }
    for (let j = 1; j <= 11; j++) pts[j].lerp(Q[j], w);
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
  write() {
    const { D, R, B } = this; for (const n of this.order) { const r = R[n], par = r.par; if (n !== 'hips' && !this.moved(n)) continue; _q.copy(D[n]).multiply(r.q); if (n === 'hips' || !par) { _q.premultiply(this.topQ); B[n].position.copy(this.P[n]).applyMatrix4(this.top); } else _q.premultiply(_r.copy(D[par]).multiply(R[par].q).invert()); B[n].quaternion.copy(_q); }
    // (how far each end of the trunk must come down for its planted legs to reach, and how fast that is growing: taken at once, given back slowly)
    const N = this.needs ||= [0, 0]; let off = 0; for (const e of [0, 1]) { let n = -9, o = -9; for (const L of [this.legs[e * 2], this.legs[e * 2 + 1]]) if (L.air < 0.5) { n = Math.max(n, L.need * MU); o = Math.max(o, L.over * UNIT); } const want = this.low[e] - n - Math.max(0, n - N[e]) * 1.2 - 0.02; N[e] = n; this.low[e] = clamp(want < this.low[e] ? want : Math.min(want, this.low[e] + 0.012), -1.7, 0); off = Math.max(off, o); }
    this.off = off;   // (how far short a planted leg falls of its paw, for the tests)
    this.root.updateWorldMatrix(false, true);
  }
  moved(n) { return (this.mv ||= new Set(['hips', 'spine2', 'spine3', 'spine4', 'neck', 'head', 'mouth', 'tongue', 'tongue2', 'tongue3', 'tongue4', 'tongue5', 'tongue6', 'goat1', 'goat2', 'goat3', 'goatHead', 'goatJaw', 'snakeHead', 'snakeJaw', 'snakeFang', ...TAIL, ...this.legs.flatMap((L) => [...L.b, ...(L.mid ? [L.mid] : [])])])).has(n); }
}
