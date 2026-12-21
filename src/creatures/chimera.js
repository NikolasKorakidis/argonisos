// The Chimera's body in the game: the three-headed model (tools/assets/chimera.py), its hide (pixel texture, the light and
// the gold of its end: render/bossskin.js) and what moves it (chimera-rig.js, posed by chimera-moves.js). The same small
// interface as every other body (models.js): obj, animate(state, speed, dt), feet, footfalls, cue, point, act, flash, dispose.
// What it plays is told by the fight each frame (game/chimera-fight.js): play(move, seconds into it, which way round),
// and on top of it, which heads are asleep or hurt (heads) and where it looks (see). Left alone it stands, walks and turns.
// Its last phase (the fight's slain): the body lies where it fell (down, held), the lion's head and the goat's hanging, and
// only the serpent moves, grown (grow) and aimed round the body (aim: its heading, reach and height, under its moves).
import * as THREE from 'three';
import { clone as cloneSkinned } from '../../vendor/three/jsm/utils/SkeletonUtils.js';
import { loadPack } from '../assets.js';
import { pixelate } from '../render/pixel.js';
import { bossSkin, newSkin } from '../render/bossskin.js';
import { ChimeraRig, POSE } from './chimera-rig.js';
import { MOVES, hitOf, pose } from './chimera-moves.js';

let kit = null;
// (the old model, one head and a tail, stands in where the pack folder hasn't the new one yet: the rig does without the goat)
const template = () => (kit ||= loadPack('chimera3').catch(() => loadPack('chimera')).then((gl) => { gl.scene.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.geometry.userData.shared = true; for (const t of [].concat(m.material)) t.userData.shared = true; } }); return gl.scene; }));
const STATES = { roar: 'roar', dead: 'death', stagger: 'down', tired: 'tired' };   // (the states others put it in that have a pose of their own)
const _p = new THREE.Vector3(), ease = (a, b, k) => a + (b - a) * k, TAILK = ['ta', 'tr', 'ty', 'tk', 'sj', 'sl', 'wave', 'tl'], _t = {};

export class ChimeraBody {
  // free: what lets go of a body's own GPU things (models.js)
  constructor(free) {
    this.kind = 'chimera'; this.free = free; this.obj = new THREE.Group(); this.mats = []; this.bones = null; this.mixer = null; this.acted = false; this.heads = { goat: 1, snake: 1, lion: 1 }; this.up = { goat: 1, snake: 1, lion: 1 }; this.slain = false; this.grow = 1; this.aim = null; this.see = null; this.tailTo = null; this.now = null; this.st = 'idle'; this.stT = 0; this.turn = 0; this.want = { ...POSE }; this.heat = 0;
    template().then((src) => {
      if (this.gone) return; const m = cloneSkinned(src); this.skin = newSkin(); let big = 1; m.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); big = Math.max(big, ...o.geometry.boundingBox.getSize(new THREE.Vector3()).toArray()); } }); this.skin.uBind.value = 6 / big;
      const bones = {}; m.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh) { o.material = pixelate(o.material.clone(), 'hide'); bossSkin(o.material, this.skin); o.material.userData.shared = false; this.mats.push(o.material); } });
      const at = this.obj.rotation.clone(), was = this.obj.position.clone(); this.obj.add(m); this.rig = new ChimeraRig(m, this.obj); this.obj.rotation.copy(at); this.obj.position.copy(was); this.bones = bones; this.mixer = { stopAllAction() {}, update() {} };   // (mixer: what others ask to know that a body is in)
    }).catch((e) => console.warn('chimera', 'model failed', e));
  }
  // what it is doing, this frame: a move (chimera-moves.js), how far into it, and whether it is the other way round
  play(k, e, flip = false) { const n = this.now ||= {}; n.k = k; n.e = e; n.flip = flip; this.fresh = 2; }
  animate(st, speed, dt) {
    if (st !== this.st) { this.st = st; this.stT = 0; } else this.stT += dt; this.speed = speed; this.dt = dt; if (this.fresh > 0) this.fresh--; else this.now = null;
    if (st === 'dead') { this.play(this.slain ? 'death3' : 'death', this.stT); this.fresh = 0; if (!this.drove) this.drive(dt); this.drove = false; }   // (dead, nothing asks for its feet)
  }
  // the feet, and with them the whole of it: after it has been moved and turned this frame (creatures.js)
  feet(dt, ground, y, active) { this.floor = ground; this.active = active; this.drove = true; this.drive(dt); }
  drive(dt) {
    const R = this.rig; if (!R || this.still) return; const w = this.want; Object.assign(w, POSE); const o = this.obj, U = this.up, H = this.heads; let n = this.now;
    if (this.acted) n = this.acted; if (this.acted) this.acted.e += dt * (this.acted.rate ?? 1);
    if (!n && STATES[this.st]) n = { k: STATES[this.st], e: this.stT };
    { const high = this.floor && this.obj.position.y - this.floor(this.obj.position.x, this.obj.position.z, this.obj.position.y) > 3 && !this.now; if (high) this.landT = 0; else if (this.landT !== undefined && (this.landT += dt) < 0.65) n = { k: 'land', e: this.landT }; else this.landT = undefined; }   // (out of the sky: all its weight on its legs, before it roars)
    for (const h of ['goat', 'snake', 'lion']) U[h] += ((H[h] ?? 1) - U[h]) * Math.min(1, dt * (H[h] > U[h] ? 1.6 : h === 'lion' ? 1.3 : 4)); const gz = 1 - U.goat, sz = 1 - U.snake, lz = 1 - U.lion;
    w.gs = gz; w.gj = 0.05; w.sj = ease(w.sj, 0.35, sz); w.tr = ease(w.tr, 8.6, sz); w.ty = ease(w.ty, 0.9, sz); w.tl = sz * 0.8; w.sl = 1 - sz; w.wave = 1 - sz * 0.75;
    const M = n && MOVES[n.k], R2 = this.slain;
    if (R2) {   // (slain: lying as the down move leaves it, the goat dead on its neck; the serpent round it where the fight aims it, its moves over that)
      pose(w, MOVES.down, 99); for (const q of TAILK) w[q] = POSE[q]; w.gs = 1; w.gl = 0; w.gj = 0.3; const A = this.aim; if (A) { w.ta = A.ta; w.tr = A.tr; w.ty = A.ty; w.wave = A.wave ?? 1; w.sj = A.sj ?? w.sj; w.tl = A.tl ?? 0; }
      if (M && n.k !== 'down') { Object.assign(_t, w); pose(_t, M, n.e, n.flip); for (const q of TAILK) w[q] = _t[q]; }
    } else if (M) { pose(w, M, n.e, n.flip); if (gz > 0.5 && n.k !== 'death') for (const q of ['gp', 'gh', 'gq', 'gw']) w[q] = 0; }
    if (lz > 0.01) { const sway = Math.sin(this.rig.t * 0.7) * 0.06; w.np = ease(w.np, 0.72, lz); w.ep = ease(w.ep, 0.5, lz); w.nw = ease(w.nw, 0.18 + sway, lz); w.jaw = ease(w.jaw, 0.62, lz); w.look = ease(w.look, 0, lz); w.er = ease(w.er, 0.22, lz); }   // (the lion beaten: its head hangs for the rest of the fight)
    const g = this.floor, f = g ? g(o.position.x, o.position.z, o.position.y) : o.position.y, off = o.position.y - f, air = this.air ?? (off > 0.7 ? off : 0);
    this.heat += ((M?.heat ?? (this.worn || 0)) - this.heat) * Math.min(1, dt * 1.5); R.heat = this.heat;
    if (this.see) R.lookAt.copy(this.see); else R.lookAt.set(Math.sin(o.rotation.y) * 18, 3, Math.cos(o.rotation.y) * 18).add(o.position); if (this.tailTo) R.tailAt.copy(this.tailTo); R.goatAt = this.goatTo; R.groundAt = g; R.want = w;
    R.grow = this.grow; R.update(dt, { v: air > 0 || R2 ? 0 : this.speed || 0, w: R2 ? 0 : this.turn || 0, air, quick: M?.quick ?? 1, whip: M?.whip ?? 0, still: R2 || (n && (n.k === 'death' || n.k === 'down')) });
  }
  // the paws that came down since the last frame: where each is in the world (creatures.js stomp)
  footfalls() { return this.rig ? this.rig.falls.map((f) => f.p) : null; }
  // when a move lands and how long it takes; and, as the others do, that it is taken up
  cue(k) { const M = MOVES[k]; return M?.hit ? { st: k, hit: hitOf(k), dur: M.dur } : null; }
  point(name) { const b = this.bones?.[name] || (name === 'goatHead' ? this.bones?.spine3 : name === 'snakeHead' ? this.bones?.tail11 : null); return b ? b.getWorldPosition(new THREE.Vector3()) : null; }
  // whether an arrow at p is in one of its heads (true), over its back in the empty air (false), or neither (its body's to say: combat.js)
  struck(p) { for (const [n, r] of [['head', 1.9], ['goatHead', 1.6], ['snakeHead', 1.3 * this.grow], ['tail8', 1 * this.grow], ['tail5', 1.1]]) { const b = this.bones?.[n]; if (b && b.getWorldPosition(_p).distanceTo(p) < r) return true; } const o = this.obj, f = (p.x - o.position.x) * Math.sin(o.rotation.y) + (p.z - o.position.z) * Math.cos(o.rotation.y), y = p.y - o.position.y; return f > 4.5 || y > (f > 2.5 ? 6.6 : 7.4) ? false : undefined; }   // (before its chest there is only the lion's head: an arrow for the goat flies over it)
  act(name, { at = 0, rate = 1 } = {}) { if (!this.rig) return; this.acted = name ? { k: name === 'Death' ? 'death' : name, e: at, rate } : false; return this.acted; }
  jolt(part, k, side) { this.rig?.jolt(part, k, side); }
  flash(k, glow = 0) { if (this.skin) this.skin.uSkinT.value = performance.now() / 1000 % 1000; for (const m of this.mats) m.emissive?.setRGB(k * 0.5 + glow * 0.3, glow * 0.18, glow * 0.04); }
  dispose() { this.gone = true; this.free?.(this.obj); }
}
