// How the Chimera's serpent moves (chimera-rig.js lays its bones along it): not a curve worked out afresh each frame, as it
// was, which had many ways of folding the length left over between the tail's root and the head and leapt from one to the
// next (a joint over 40 m/s in a third of the frames), but one body that goes on from where it was. Twelve points, the
// tail's root to the base of the skull, with a length between each two that never changes:
//   the head    leads: drawn to where it wants to be as a heavy thing is, gathering way and losing it, never faster than it
//               may go; quick only in a blow (hot), along the line it strikes down
//   the rest    follows by what holds a snake together: the lengths, its stiffness (it bends as evenly as it can, hardly past
//               BEND at a joint and never past KINK), its weight, the ground, the beast's own trunk and the goat's neck, its own coils. What the
//               head does reaches the root late and softer, and what is slack hangs in a bend that stays where it lies
//   its muscle  a slow wave that runs from the neck back (weave), and the S it is held in, reared: over at the neck, back below
//   the skull   turned the way it looks at a pace of its own, and its back kept uppermost, the roll this takes shared out
//               along the whole of it (roll): a snake that rears shows its belly
// In metres, in the world. Nothing here knows the game.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 11, BEND = 0.72, KINK = 1.3, H = 1 / 120, UP = V(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
// turns the direction d towards to, by no more than most radians
const swing = (d, to, most) => { const a = d.angleTo(to); if (a < 1e-5) return d; if (a <= most) return d.copy(to); _e.crossVectors(d, to); if (_e.lengthSq() < 1e-8) _e.set(-d.z, 0.01, d.x); return d.applyAxisAngle(_e.normalize(), most).normalize(); };

export class Serpent {
  constructor() {
    this.X = Array.from({ length: N + 1 }, () => V()); this.O = this.X.map(() => V()); this.G = new Float32Array(N + 1); this.v = V(); this.kick = V(); this.at = []; this.hot = 0; this.t = Math.random() * 20;
    this.dir = V(0, 0, -1); this.up = V(0, 1, 0); this.roll = 0; this.turn = 0; this.ups = this.X.map(() => V(0, 1, 0)); this.ds = this.X.map(() => V(0, 0, -1)); this.side = V(1, 0, 0); this.off = V(0, 1, 0);
  }
  // laid straight out behind, the first time or after the beast has been put somewhere else altogether
  lay(o) { let l = 0; this.X.forEach((x, i) => { x.copy(o.root).addScaledVector(o.out, l); x.y = Math.max(x.y, o.root.y - l * 0.3); this.O[i].copy(x); l += o.len[i] || 0; }); this.v.set(0, 0, 0); this.dir.copy(o.out); this.set = true; }
  // One frame. o: root and out where the tail leaves the hips and which way; to where the head's base should be; look which way
  // the head should look, dir (if it strikes) the line of its blow; hot 0..1 how much of a blow this is, top how fast it may go; len, rad each part's length and
  // thickness; heavy how much it lies down of its own weight, rear how much it is held up in its S; weave; head how long the skull is; M the beast's place in the world (it is carried with it);
  // solids the capsules it keeps out of [{ a, b, r }], bite: its head may go in; ground(x, z, y)
  step(dt, o) {
    const { X, O } = this; if (!this.set) { this.lay(o); this.M0 = o.M.clone(); for (let i = 0; i < 90; i++) this.frame(1 / 60, o); }
    // carried with the beast: all of the way it goes, but little of its turn at the far end, which swings after it
    _m.copy(o.M).multiply(_a0.copy(this.M0).invert()); _q.setFromRotationMatrix(_m); const far = _b.setFromMatrixPosition(o.M).distanceTo(_c.setFromMatrixPosition(this.M0)) > 4, yaw = 2 * Math.atan2(_q.y, _q.w), a = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    for (let i = 0; i <= N; i++) { const k = far ? 1 : 1 - 0.45 * sm(i / N), s = Math.sin(a * k), c = Math.cos(a * k); for (const p of [X[i], O[i]]) { p.sub(_c); const x = p.x * c + p.z * s, z = -p.x * s + p.z * c; p.set(x, p.y, z).add(_b); } if (i === N && a) { const v = this.v, x = v.x * c + v.z * s, z = -v.x * s + v.z * c; v.x = x; v.z = z; for (const d of [this.dir, this.up]) { const p = d.x * c + d.z * s, q = -d.x * s + d.z * c; d.x = p; d.z = q; } } }
    this.M0.copy(o.M); this.frame(dt, o); this.lie(dt, o); return X;
  }
  frame(dt, o) {
    const { X, O, G } = this, L = o.len, R = o.rad, n = Math.max(1, Math.ceil(dt / H - 0.01)), h = dt / n; this.t += dt;
    this.hot += (o.hot - this.hot) * (1 - Math.exp(-dt * (o.hot > this.hot ? 34 : 5))); const hot = this.hot;
    // (the ground asked for under a few of them a frame, and under any that has gone half a metre: it is dear to ask)
    this.f = (this.f || 0) + 1; for (let i = 1; i <= N; i++) { const q = this.at[i] ||= V(1e9), x = X[i]; if (Math.hypot(q.x - x.x, q.z - x.z) > 0.5 || (i + this.f) % 6 === 0) q.set(x.x, o.ground(x.x, x.z, x.y), x.z); G[i] = q.y + (R[i] ?? R[N - 1]) * (i === N ? 0.62 : 0.82); }
    // (what lies on the beast is let slide off it upwards; thrown down, to the side its head falls on: upwards only, the slain goat's neck held it up like a hook; eased in, or it is flung)
    { const k = o.near || 0; _b.subVectors(o.to, o.root).setY(0).normalize().multiplyScalar(1.2 * k); _b.y = 1 - k; this.off.lerp(_b, 1 - Math.exp(-dt * 4)); }
    const S0 = this.S0 ||= X.map(() => V()); X.forEach((x, i) => S0[i].copy(x));
    let long = 0; for (let i = 0; i < N; i++) long += L[i];
    const w = mix(o.calm || 3.2, 27, hot * hot), aMax = mix(46, 5200, hot * hot), vMax = mix(o.slow || 9.5, o.top || 95, hot), drag = Math.exp(-h * mix(9, 5, hot)), side = this.side; _a.subVectors(X[N], X[0]).setY(0); if (_a.lengthSq() > 0.5) { _a.normalize(); side.lerp(_b.set(_a.z, 0, -_a.x), Math.min(1, dt * 2.5)).normalize(); }
    for (let k = 0; k < n; k++) {
      // the head
      const T = _a.copy(o.to); _b.subVectors(T, o.root); const d = _b.length(), most = long * 0.975, least = long * (0.36 - 0.2 * (o.near || 0));   // (nearer its root only thrown down, in a loop)
      if (d > most) T.copy(o.root).addScaledVector(_b, most / d); 
      const v = this.v; _b.subVectors(T, X[N]).multiplyScalar(w * w).addScaledVector(v, -2 * w); if (_b.length() > aMax) _b.setLength(aMax); v.addScaledVector(_b, h); if (this.kick.lengthSq() > 1e-4) { v.addScaledVector(this.kick, 12 * h); this.kick.multiplyScalar(1 - 12 * h); }
      if (v.length() > vMax) v.setLength(Math.max(vMax, v.length() - Math.max(aMax * 1.5, 900) * h)); O[N].copy(X[N]); X[N].addScaledVector(v, h); if (X[N].y < G[N]) { X[N].y = G[N]; v.y = Math.max(0, v.y); } if (!o.bite) this.clear(X[N], R[N - 1] * (1 - 0.6 * hot), o.solids);
      _b.subVectors(X[N], o.root); const r = _b.length(); if (r < least && r > 0.01 && !o.bite) { _b.divideScalar(r); const inw = v.dot(_b); if (inw < 0) v.addScaledVector(_b, -inw); X[N].addScaledVector(_b, Math.min(least - r, 14 * h)); } else if (r > most) { _b.divideScalar(r); X[N].copy(o.root).addScaledVector(_b, most); const out = v.dot(_b); if (out > 0) v.addScaledVector(_b, -out); }
      // the rest goes on as it went, a little less, and down
      for (let i = 1; i < N; i++) { const u = i / N, x = X[i], p = O[i], fall = o.heavy * (1 - sm((u - 0.35) / 0.45) * o.rear) * 9 * h * h; _b.subVectors(x, p).multiplyScalar(drag); const q = vMax * 1.25 * h; if (_b.length() > q) _b.setLength(q); p.copy(x); x.add(_b); x.y -= fall; }
      const wave = o.weave * (1 - hot), t = this.t;
      for (let it = 0; it < 9; it++) {
        X[0].copy(o.root); _b.copy(o.root).addScaledVector(o.out, L[0]); X[1].lerp(_b, 0.5); _b.copy(X[N]).addScaledVector(this.dir, -L[N - 1]); X[N - 1].lerp(_b, mix(0.16, 0.05, hot) + 0.12 * (o.near || 0));
        // (bent as evenly as may be, about the bend its muscle holds: b is what is left of it)
        for (let i = 1; i < N; i++) {
          const m = X[i], a = X[i - 1], c = X[i + 1], l = (L[i - 1] + L[i]) * 0.5, u = i / N; _b.copy(a).add(c).addScaledVector(m, -2); const s = wave * 0.15 * l * Math.sin(Math.PI * u) * Math.sin(t * 1.5 + i * 0.62 - 6), e = o.rear * (1 - hot) * 0.2 * l; _b.addScaledVector(side, -s);
          if (e > 0.001) { if (u > 0.62) _b.addScaledVector(this.ahead(o), -e * sm((u - 0.6) / 0.2)); else if (u > 0.2) _b.addScaledVector(UP, -e * 0.9 * Math.sin((u - 0.2) / 0.42 * Math.PI)); }
          const k = 0.105; m.addScaledVector(_b, 2 * k); if (i > 1) a.addScaledVector(_b, -k); if (i < N - 1) c.addScaledVector(_b, -k);
        }
        for (let i = 1; i < N; i++) {   // (never past BEND, however it is pushed)
          _b.subVectors(X[i], X[i - 1]); _c.subVectors(X[i + 1], X[i]); const g = _b.angleTo(_c); if (g > BEND) { _d.copy(X[i - 1]).add(X[i + 1]).multiplyScalar(0.5).sub(X[i]); const k = Math.min(0.5, (g - BEND) * 0.6); X[i].addScaledVector(_d, k); if (i > 1) X[i - 1].addScaledVector(_d, -k * 0.5); if (i < N - 1) X[i + 1].addScaledVector(_d, -k * 0.5); } }
        for (let i = 2; i < N; i++) { const x = X[i]; if (i > 2 && !(o.bite && i > 8)) this.clear(x, R[i], o.solids); if (x.y < G[i]) x.y = G[i]; for (let j = i + 3; j <= N; j++) { _b.subVectors(x, X[j]); const d = _b.length(), r = (R[i] + (R[j] ?? R[N - 1])) * 0.98; if (d < r && d > 1e-3) { _b.multiplyScalar((r - d) / d * 0.3); x.add(_b); if (j < N) X[j].sub(_b); } } }
        this.lengths(L, it % 2);
      }
      // (nothing of it goes faster than it may, whatever pushes it: where that holds a part back, the head waits for it)
      for (let i = 1; i <= N; i++) { const u = i / N, cap = mix((o.slow || 9.5) * (0.6 + 0.6 * u), 108 * (0.2 + 0.8 * u), hot) * h; _b.subVectors(X[i], O[i]); const d = _b.length(); if (d > cap) X[i].copy(O[i]).addScaledVector(_b, cap / d); }
      for (let i = 0; i < 4; i++) this.lengths(L, i % 2);
    }
    // (laid from the head back and from the root out, by turns, till both ends meet: what is left over would push the head on)
    const E = _a.copy(X[N]); X[0].copy(o.root); for (let k = 0; k < 6; k++) { X[N].copy(E); for (let i = N - 1; i > 0; i--) { X[i].sub(X[i + 1]).setLength(L[i]).add(X[i + 1]); if (i > 2 && !(o.bite && i > 8)) this.clear(X[i], R[i], o.solids); } _c.copy(o.out); for (let i = 0; i < N; i++) { X[i + 1].sub(X[i]); { const g = X[i + 1].angleTo(_c), k = i ? KINK : 1.1; if (g > k) X[i + 1].applyAxisAngle(_d.crossVectors(X[i + 1], _c).normalize(), g - k); } _c.copy(X[i + 1].setLength(L[i])); X[i + 1].add(X[i]); } if (X[N].distanceToSquared(E) < 1e-4) break; }
    // (and still no part of it further on than it may go in a frame: one shoved out of the way takes a few to get there. The whole of it held back by the same share: one part held alone, its neighbours were thrown on by its length)
    let f = 1; for (let i = 1; i <= N; i++) { const u = i / N, cap = mix((o.slow || 9.5) * (1.6 + 0.9 * u), 78 + 24 * u, hot) * dt, d = X[i].distanceTo(S0[i]); if (d > cap) f = Math.min(f, cap / d); } if (f < 1) { for (let i = 1; i <= N; i++) X[i].lerpVectors(S0[i], X[i], f); for (let i = 0; i < N; i++) X[i + 1].sub(X[i]).setLength(L[i]).add(X[i]); }
  }
  ahead(o) { return _d.copy(o.look).setY(0).normalize(); }
  // each part its own length again, the root and the head held; from the one end or from the other
  lengths(L, back) { const X = this.X; for (let k = 0; k < N; k++) { const i = back ? N - 1 - k : k, a = X[i], b = X[i + 1]; _b.subVectors(b, a); const d = _b.length() || 1e-3, e = (d - L[i]) / d; if (i === 0) b.addScaledVector(_b, -e); else if (i === N - 1) a.addScaledVector(_b, e); else { a.addScaledVector(_b, e * 0.5); b.addScaledVector(_b, -e * 0.5); } } }
  clear(p, r, solids) { for (const s of solids) { _e.subVectors(s.b, s.a); const t = clamp(_d.subVectors(p, s.a).dot(_e) / (_e.lengthSq() || 1), 0, 1); _d.copy(s.a).addScaledVector(_e, t); _e.subVectors(p, _d); const d = _e.length(), m = s.r + r * 0.85; if (d < m) { if (d < 1e-3) _e.set(0, 1, 0); _e.addScaledVector(this.off, 0.25 * d); p.copy(_d).addScaledVector(_e.normalize(), m); } } }
  // how it lies: the way each part runs (ds), which way its back is (ups), and the skull's own
  lie(dt, o) {
    const { X, ds, ups } = this, hot = this.hot; for (let i = 0; i < N; i++) ds[i].subVectors(X[i + 1], X[i]).normalize();
    // the skull: after what it looks at, no further round than a neck goes, or down the line of its blow
    const D = this.dir, to = _a.copy(o.dir || o.look).normalize(), n = ds[N - 1]; { const a = n.angleTo(to), most = 1.25; if (a > most) { _b.crossVectors(n, to); if (_b.lengthSq() < 1e-6) _b.set(0, 1, 0); to.copy(n).applyAxisAngle(_b.normalize(), most); } } to.lerp(n, o.limp * 0.9 * (1 - (o.near || 0))).normalize();
    this.turn += (mix(2.6, 16, hot) * Math.min(1, D.angleTo(to) * 3) - this.turn) * Math.min(1, dt * mix(7, 40, hot)); swing(D, to, this.turn * dt); { const a = n.angleTo(D); if (a > 1.45) { _b.crossVectors(D, n).normalize(); D.applyAxisAngle(_b, a - 1.45); } } { const low = (this.at[N].y + 0.28 * (o.rad[N - 1] || 1) - X[N].y) / o.head; if (D.y < low && low < 0.9) { const f = Math.hypot(D.x, D.z) || 1e-3, g = Math.sqrt(1 - low * low) / f; D.set(D.x * g, low, D.z * g); } } ds[N].copy(D);
    // its back upwards; where it looks straight up or down, as it was
    const U = this.up; U.addScaledVector(D, -U.dot(D)); _b.copy(UP).addScaledVector(D, -D.y); const k = _b.length(); if (k > 0.05) { _b.divideScalar(k); if (U.lengthSq() < 0.01) U.copy(_b); else swing(U.normalize(), _b, (1.5 + 3 * k) * k * dt * 2); } U.addScaledVector(D, -U.dot(D)).normalize();
    // (its back carried along the bends from the hips to the skull, and what is still wanting there shared out along it)
    ups[0].copy(o.back).addScaledVector(ds[0], -o.back.dot(ds[0])).normalize(); for (let i = 1; i <= N; i++) ups[i].copy(ups[i - 1]).applyQuaternion(_q.setFromUnitVectors(ds[i - 1], ds[i])).addScaledVector(ds[i], -ups[i].dot(ds[i])).normalize();
    let r = Math.atan2(_b.crossVectors(ups[N], U).dot(D), ups[N].dot(U)); r = this.roll + Math.atan2(Math.sin(r - this.roll), Math.cos(r - this.roll)); if (Math.abs(r) > 4) r -= Math.sign(r) * 2 * Math.PI;
    this.roll += clamp(r - this.roll, -5 * dt, 5 * dt); for (let i = 1; i <= N; i++) ups[i].applyAxisAngle(ds[i], this.roll * sm((i + 0.5) / (N + 0.5)));
  }
}
const _a0 = new THREE.Matrix4();
