// The night passing in bed, and the first waking in the grass: two camera shots laid over the follow camera, and the
// clock and the saying that go with the night (the player, 2 Dec: "I want the camera to zoom outside of the house, and I
// want to see the sun… go slowly around in 5–6 seconds from night to become day… and a motivational ancient Greek saying
// in the middle of the screen"; and, of a new game, the hero "in the sleeping position and then slowly wakes up").
// Both are run by game/acts.js, which owns the poses: lying down, getting up and where he ends.
import * as THREE from 'three';
import { camera } from '../render/core.js';
import { sunAt } from '../world/sky.js';
import { WEATHER } from '../world/weather.js';
import { groundAt } from '../world/groundcut.js';
import { smooth } from '../util/math.js';
import { SAYINGS } from './sayings.js';

// The hour you wake (sky.js: 0 is sunrise, the day's first 0.75 its daylight): the sun a hand over the horizon, a little
// after six
export const MORNING = 0.03;
// The night, in seconds from lying down: the camera rises out of the house over rise (a curve that goes up first, through
// the roof, then out), the clock runs from now to MORNING over clock (eased at either end, so the sky wheels slowly round
// and settles), the saying fades in and out over say, the hero starts getting up at wake, and the camera comes down to
// him over fall. The wide shot (vantage): dist metres from the bed, ups metres over its floor (the lowest that sees it),
// the roof taken as roof metres over the floor and a tree's crown as crown metres round its trunk, the roof dip radians
// under the middle of the picture (in a wood, where nothing sees it: over the treetops, looking out over radians down);
// swinging orbit radians round the house meanwhile. A blow on the sleeper
// (cut) breaks it off: the clock stops where it got to, and the camera comes down over cut seconds as he gets up
const NIGHT = { rise: [0.2, 3.4], clock: [1.6, 10.6], say: [2.6, 3.6, 9.6, 10.6], wake: 10.8, fall: [10.6, 13.2], orbit: 0.7, dist: 15, ups: [7, 10, 14, 19], roof: 3, crown: 4.5, dip: 0.2, over: 0.12, cut: 1.4 };
// (the player, 2 Dec: "a little bit longer… maybe even 10 seconds… smoothly get out of the house, go around nice and see the sun… then come
// back": the night runs some nine seconds, and while it does the camera swings slowly round the house, orbit radians in all)
// The first waking (a new trial): a low shot close by his head, from beside him and a little ahead, slowly turning round
// him (r metres off, h over the ground, turn radians a second), until the getting up has him crouched (from, clip seconds),
// then easing back into the follow camera over back seconds as he stands
const ROUSE = { r: 2.3, h: 0.55, side: 1.1, turn: 0.05, from: 4.7, back: 2.2 };

const _fp = new THREE.Vector3(), _lk = new THREE.Vector3(), _fq = new THREE.Quaternion(), _sp = new THREE.Vector3(), _sl = new THREE.Vector3(), _sq = new THREE.Quaternion(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);
const look = (from, at, out) => out.setFromRotationMatrix(_m.lookAt(from, at, _up));
// A shot laid over the follow camera: player.js updateCamera still runs under it every frame (so the camera hands back
// to it without a jump, wherever the mouse has turned it meanwhile), then lay(followPos, followQuat) puts the camera
// where the shot wants it. end() gives the camera back
export function overCamera(P, lay) {
  const base = Object.getPrototypeOf(P).updateCamera;
  P.updateCamera = (dt) => { base.call(P, dt); _fp.copy(camera.position); _fq.copy(camera.quaternion); lay(dt, _fp, _fq); camera.updateMatrixWorld(); };
  return () => { if (Object.hasOwn(P, 'updateCamera')) delete P.updateCamera; };
}
// A saying carved: in capitals without accents or breathings, as the Greeks cut their letters in stone (and as Stoix,
// which has no accented capitals of the old kind, draws them); the elision mark a plain apostrophe
export const carved = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[᾽᾿ʼ]/g, '’').toUpperCase();
function sayingEl() {
  let el = document.getElementById('saying'); if (el) return el;
  el = document.createElement('div'); el.id = 'saying'; el.className = 'cine';   // (.cine: still shown with the HUD hidden, acts.js bare)
  el.innerHTML = '<div class="gr"></div><div class="rule"></div><div class="en"></div><div class="by"></div>'; document.body.appendChild(el); return el;
}

// Where to watch the night from: back from the house, looking at it over its roof towards where the sun will come up
// (the sky over it the picture's upper part); round to another bearing, or higher, where trees, a hill or the old walls
// would hide it from there (the line to its roof sampled against the tallest thing standing near each point). The
// camera's place W, the point it looks at L (the roof dipped dip radians under the middle of the picture), side the way
// it drifts
function vantage(g, B) {
  const d = sunAt(MORNING + 0.02, new THREE.Vector3()).setY(0).normalize(), base = Math.atan2(-d.x, -d.z);
  const tall = (p) => { let t = groundAt(p.x, p.z); const v = g.veg?.tallestNear(p, NIGHT.crown), s = Math.hypot(p.x - B.x, p.z - B.z) > 7 ? g.structures?.tallestNear?.(p, 2) : null;   /* (not the house it's in: a site's own) */ if (Number.isFinite(v)) t = Math.max(t, v); if (Number.isFinite(s)) t = Math.max(t, s); return t; };
  const roof = B.clone(); roof.y = B.y + NIGHT.roof; const W = new THREE.Vector3(), p = new THREE.Vector3();
  let pick = null;
  for (const h of NIGHT.ups) {
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const a = base + off; W.set(B.x + Math.sin(a) * NIGHT.dist, B.y + h, B.z + Math.cos(a) * NIGHT.dist); W.y = Math.max(W.y, groundAt(W.x, W.z) + 3);
      let open = tall(W) < W.y - 1; for (let f = 0.15; open && f < 0.75; f += 0.12) { p.lerpVectors(W, roof, f); if (tall(p) > p.y) open = false; }
      if (open) { pick = W.clone(); break; }
    }
    if (pick) break;
  }
  // (hemmed in everywhere, the house in a wood: up over the treetops above it, looking out across them to the dawn)
  if (!pick) {
    const W0 = new THREE.Vector3(B.x + Math.sin(base) * 4, 0, B.z + Math.cos(base) * 4); let top = B.y + NIGHT.ups[0];
    for (let i = 0; i < 9; i++) { p.set(W0.x + (i % 3 - 1) * 4, 0, W0.z + (Math.floor(i / 3) - 1) * 4); top = Math.max(top, tall(p) + 3); }
    W0.y = Math.min(top, B.y + 45); const L = W0.clone().addScaledVector(d, 20); L.y = W0.y - 20 * Math.tan(NIGHT.over);
    return { W: W0, L, side: new THREE.Vector3(-d.z, 0, d.x) };
  }
  const hd = Math.hypot(roof.x - pick.x, roof.z - pick.z), pitch = -Math.max(0, Math.atan2(pick.y - roof.y, hd) - NIGHT.dip);
  const L = new THREE.Vector3((roof.x - pick.x) / hd * Math.cos(pitch), Math.sin(pitch), (roof.z - pick.z) / hd * Math.cos(pitch)).multiplyScalar(20).add(pick);
  return { W: pick, L, side: new THREE.Vector3(-(roof.z - pick.z) / hd, 0, (roof.x - pick.x) / hd) };
}

// ---- The night (acts.js sleep). g the game, bed the piece slept in; hooks: wake() (start getting up), dawn() (morning
// reached, the night's rest given). update(dt) each frame of the game (not while paused: the camera, the clock and the
// saying all hold), done once the camera is back with the hero
export class Night {
  constructor(g, bed, { wake, dawn }) {
    const S = g.S, P = g.player; this.g = g; this.t = 0; this.hooks = { wake, dawn }; this.woke = false; this.dawned = false; this.done = false;
    this.u0 = S.time; this.day0 = S.day; this.u1 = (S.time > 0.5 ? 1 : 0) + MORNING; if (this.u1 < this.u0) this.u1 = this.u0;   // (asleep past dawn already: no time to pass)
    this.scale0 = S.timeScale; S.timeScale = 0;   // (the clock is this night's own until morning: main.js leaves it be)
    // the wide shot: the house seen from outside, from where it isn't hidden behind trees, a hill or the old walls
    const v = vantage(g, bed.pos); this.W = v.W; this.L = v.L; this.side = v.side; this.B = bed.pos.clone();
    // the saying for this night, by the day it ends
    const s = SAYINGS[(this.day0 % SAYINGS.length + SAYINGS.length) % SAYINGS.length], el = sayingEl(); this.saying = s; this.el = el;
    el.querySelector('.gr').textContent = carved(s.gr); el.querySelector('.en').textContent = s.en; el.querySelector('.by').textContent = s.by;
    el.classList.toggle('long', s.gr.length > 48); el.style.opacity = 0;
    this.k = 0; this.release = overCamera(P, (dt, fp, fq) => this.lay(fp, fq));
    WEATHER.timer = Math.max(WEATHER.timer, 30);   // (the weather as it is: no new sky rolled while the night goes by)
  }
  // how far into the wide shot the camera is (0 with the hero, 1 out over the house), by the time
  shotK(t) {
    if (this.fallAt === undefined) return smooth(NIGHT.rise[0], NIGHT.rise[1], t);
    return this.kAt * (1 - smooth(this.fallAt, this.fallAt + this.fallLen, t));
  }
  lay(fp, fq) {
    const e = this.k; if (e <= 0) return;
    // up first and then out: a curve from the follow camera through a point straight over it at the shot's height
    // (round the house as the night goes by: the shot and where it looks both turned about the bed, eased in and out)
    const th = NIGHT.orbit * (smooth(NIGHT.rise[0], NIGHT.fall[0], Math.min(this.t, NIGHT.fall[0])) - 0.5), cs = Math.cos(th), sn = Math.sin(th), B = this.B;
    const turn = (v, out) => { const x = v.x - B.x, z = v.z - B.z; return out.set(B.x + x * cs + z * sn, v.y, B.z - x * sn + z * cs); };
    const W = turn(this.W, _sp), Lk = turn(this.L, _lk), a = 1 - e;
    _c.set(fp.x, W.y, fp.z); camera.position.set(a * a * fp.x + 2 * a * e * _c.x + e * e * W.x, a * a * fp.y + 2 * a * e * _c.y + e * e * W.y, a * a * fp.z + 2 * a * e * _c.z + e * e * W.z);
    look(camera.position, Lk, _sq); camera.quaternion.copy(fq).slerp(_sq, smooth(0, 0.8, e));
  }
  // a blow on the sleeper: up at once, the clock stopped where it got to and no night's rest
  cut() { if (this.fallAt !== undefined && this.t >= this.fallAt) return; this.cutAt = this.t; this.fallAt = this.t; this.kAt = this.k; this.fallLen = NIGHT.cut; }
  update(dt) {
    if (this.done) return; const g = this.g, S = g.S, t = (this.t += dt), N = NIGHT;
    // the clock: eased from now to the morning, or held where a blow stopped it
    const u = this.u0 + (this.u1 - this.u0) * smooth(N.clock[0], N.clock[1], t);
    if (!this.dawned && this.cutAt === undefined) { S.time = u % 1; S.day = this.day0 + Math.floor(u); }
    if (t < N.clock[1] && this.cutAt === undefined) WEATHER.timer = Math.max(WEATHER.timer, 10);
    if (!this.dawned && this.cutAt === undefined && t >= N.clock[1]) { this.dawned = true; S.timeScale = this.scale0; this.hooks.dawn?.(); }
    if (this.cutAt !== undefined && S.timeScale === 0) S.timeScale = this.scale0;
    // the saying
    const sy = N.say, o = smooth(sy[0], sy[1], t) * (1 - smooth(sy[2], sy[3], t)) * (this.cutAt === undefined ? 1 : 1 - smooth(this.cutAt, this.cutAt + 0.4, t));
    this.el.style.opacity = o.toFixed(3); this.el.style.transform = `translate(-50%, calc(-50% + ${((1 - o) * 6).toFixed(1)}px))`;
    // the camera: out, held, back down to him as he gets up
    if (this.fallAt === undefined && t >= N.fall[0]) { this.kAt = this.shotK(N.fall[0] - 1e-4); this.fallAt = N.fall[0]; this.fallLen = N.fall[1] - N.fall[0]; }
    this.k = this.shotK(t);
    if (!this.woke && (t >= N.wake || this.cutAt !== undefined)) { this.woke = true; this.hooks.wake?.(); }
    if (this.fallAt !== undefined && t >= this.fallAt + this.fallLen) this.end();
  }
  // with the HUD hidden for it (acts.js): until the camera starts back down
  get hide() { return !this.done && this.fallAt === undefined; }
  end() {
    if (this.done) return; this.done = true; this.release(); this.el.style.opacity = 0;
    if (this.g.S.timeScale === 0) this.g.S.timeScale = this.scale0;
  }
}

// ---- The first waking, in the grass by the river (acts.js rouse): the shot low by his head until he's getting to his
// feet, then back into the follow camera. pose: the acts.js pose (its wake: the getting up, once begun)
export class Rouse {
  constructor(g, pose) {
    const P = g.player; this.g = g; this.p = pose; this.t = 0; this.k = 1; this.done = false; this.phi = P.yaw + ROUSE.side;
    this.head = P.hero.bones.mixamorigHead; this.release = overCamera(P, (dt, fp, fq) => this.lay(fp, fq));
  }
  lay(fp, fq) {
    const e = this.k, P = this.g.player; if (e <= 0) return;
    const h = this.head ? this.head.getWorldPosition(_sl) : _sl.copy(P.pos).setY(P.pos.y + 0.3);
    const x = h.x + Math.sin(this.phi) * ROUSE.r, z = h.z + Math.cos(this.phi) * ROUSE.r;
    _sp.set(x, Math.max(groundAt(x, z), P.pos.y) + ROUSE.h + Math.max(0, h.y - P.pos.y - 0.4) * 0.6, z);   // (up with him a little as he rises)
    look(_sp, h, _sq); const k = smooth(0, 1, e);
    // (handed back round him, not through him: the bearing, the distance and the height each eased from the follow
    // camera's to the shot's, about the point between his feet)
    const P0 = P.pos, fa = Math.atan2(fp.x - P0.x, fp.z - P0.z), sa = Math.atan2(_sp.x - P0.x, _sp.z - P0.z), a = fa + Math.atan2(Math.sin(sa - fa), Math.cos(sa - fa)) * k;
    const r = Math.hypot(fp.x - P0.x, fp.z - P0.z) * (1 - k) + Math.hypot(_sp.x - P0.x, _sp.z - P0.z) * k;
    camera.position.set(P0.x + Math.sin(a) * r, fp.y * (1 - k) + _sp.y * k, P0.z + Math.cos(a) * r); camera.quaternion.copy(fq).slerp(_sq, k);
  }
  update(dt) {
    if (this.done) return; this.t += dt; this.phi += ROUSE.turn * dt;
    const w = this.p.wake, gone = this.g.acts.pose !== this.p && !w;
    // (handed back once the getting up has him crouched, over its own seconds; with the pose gone some other way, quickly)
    if (w?.C.ready && w.time >= ROUSE.from) this.back ??= this.t;
    if (this.back !== undefined) this.k = Math.min(this.k, 1 - smooth(this.back, this.back + ROUSE.back, this.t));
    else if (gone || this.t > 15 || w?.done) this.k = Math.max(0, this.k - dt);
    if (this.k <= 0) this.end();
  }
  get hide() { return !this.done && this.k > 0.5; }
  end() { if (this.done) return; this.done = true; this.release(); }
}
