// A boss's power going into the hero (the user, 21 Dec: "every time we finish a boss… after that happens, I want my character
// slowly elevates in T-pose and still moving… like Psycho Mantis… some rocks and other elements elevate around… all these
// shiny things… fly around like they're going away, and then they all come together inside my hero, and then there's a bright
// explosion, then we go back down, and then we tell the user that we have a new ability"). Started by the boss's end
// (bossend.js) while its body goes to light; one of acts.js's shots over the camera (cine), the hero held in a seat that
// lifts him. In seconds from its start, the light's own last pulse P seconds in (bossfx.js):
//   0      the world greys again, the ground round him shakes loose; he rises (RISE), his arms coming out to either side,
//          his body never quite still
//   P      the light goes up as if it were leaving…
//   P + 1  …turns, and comes in to him from all sides (IN seconds), brighter and brighter, the stones wheeling round him
//   burst  the blast; the colour comes back, the stones are thrown out
//   then   he sinks to his feet (DOWN) and is yours, and what he has been given is shown (abilityCard)
// Nothing can hurt him meanwhile (combat.js hitPlayer). The power itself is his from the kill (trial.js onKill), so a game left
// in the middle of this loses nothing.
import * as THREE from 'three';
import { camera } from '../render/core.js';
import { RIG } from './acts.js';
import { overCamera } from './night.js';
import { addShake, punch, ring, cracks, rumble } from '../render/fx.js';
import { spawn, rr } from '../render/emit.js';
import { askLight } from '../render/lights.js';
import { boom, drain, flare, haloHero, untilPulse, stay, gather, taken } from '../render/bossfx.js';
import { nova } from '../render/nova.js';
import { levitate, hurl, updateLevitate, endLevitate, FLOAT } from '../render/levitate.js';
import { icon } from '../ui/icons.js';
import { smooth, lerp } from '../util/math.js';

export const RISE = { from: 0.3, secs: 4.2, high: 2.5 }, IN = 3.9, HANG = 0.75, DOWN = 2, LEAST = 3;   // (LEAST: how long he rises before the light may come in, where there is none to wait for)
const CAM = { dist: 4.3, wide: 7.6, low: -0.75, round: 2.75, in: 1.6, out: 1.5 };   // (the camera: metres off, then further back for the blast; how far below his heart; how far round him it goes, radians; easing in and out, s)
const _d = [0, 1, 2, 3].map(() => new THREE.Vector3()), _q = new THREE.Quaternion(), _c = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// The pose: hung in the air as if by the shoulders, arms straight out, legs trailing, the head falling back as the light
// comes in. Everything sways at its own slow pace, so he is never a statue (g: how far the light has come in; b: the blast)
function hang(H, w, t, g, b) {
  const B = H.bones, bone = (n) => B['mixamorig' + n]; if (!bone('Hips') || !bone('LeftToeBase') || !bone('RightHand')) return; const { limb, turn, dirOf, bodyDir } = RIG; RIG.face(H);
  const back = (n, a) => turn(bone(n), _q.setFromAxisAngle(bodyDir(1, 0, 0, _d[0]), a), w), s = Math.sin, shiver = g * 0.03;
  turn(bone('Hips'), _q.setFromAxisAngle(bodyDir(0, 0, 1, _d[0]), 0.05 * s(t * 0.7)), w);
  back('Spine1', -0.08 - 0.12 * g - 0.16 * b + 0.04 * s(t * 0.9)); back('Neck', -0.05 - 0.14 * g - 0.12 * b); back('Head', 0.1 - 0.42 * g - 0.2 * b + 0.05 * s(t * 0.6 + 1));
  for (const [side, k, ph] of [['Left', 1, 0], ['Right', -1, 2.1]]) {
    const tr = shiver * s(t * 33 + ph * 3), up = 0.03 + 0.1 * s(t * 1.05 + ph) + 0.16 * g + 0.4 * b + tr, fwd = -0.06 + 0.1 * s(t * 0.8 + ph) - 0.14 * b;
    limb(bone(side + 'Arm'), bone(side + 'ForeArm'), bone(side + 'Hand'), bodyDir(k, up, fwd, _d[0]), bodyDir(k, up + 0.13 * s(t * 1.05 + ph - 0.7) - 0.02, fwd + 0.12 + 0.1 * s(t * 0.8 + ph - 0.7), _d[1]), w);
    const sw = 0.12 * s(t * 0.85 + ph);
    limb(bone(side + 'UpLeg'), bone(side + 'Leg'), bone(side + 'Foot'), bodyDir(0.1 * k, -1, 0.08 + sw + 0.1 * b, _d[0]), bodyDir(0.05 * k, -1, -0.26 + 0.18 * s(t * 0.85 + ph - 0.9) - 0.15 * g, _d[1]), w);
    turn(bone(side + 'Foot'), _q.setFromUnitVectors(dirOf(bone(side + 'Foot'), bone(side + 'ToeBase'), _d[2]), bodyDir(0.06 * k, -0.85, 0.5, _d[3])), w);
  }
}

export class Ascend {
  // can he be taken up now? (on his feet somewhere, not dead, swimming or in the middle of another shot)
  static can(g) { const P = g.player; return !P.dead && !P.swimming && P.onGround && !g.acts.cine && P.hero.has('breathe'); }
  constructor(g, { onBurst, power }) {
    const P = g.player, A = g.acts, p0 = untilPulse(); this.g = g; this.t = 0; this.done = false; this.did = {}; this.onBurst = onBurst; this.power = power; this.g0 = 0; this.b = 0;
    this.in = Math.max(LEAST, (p0 ?? 0) + 1); this.burstAt = this.in + IN; this.downAt = this.burstAt + HANG; this.endAt = this.downAt + DOWN;
    if (A.eating) A.stopEat(); A.endPose(0.3); P.dodge = null; P.swing = 0; P.bow = null; P.sneaking = false;
    this.pose = A.seatIn('ascend', 'breathe', { upper: false, loop: true, lock: true, feet: false, blend: 1.4, fade: 0.7, rate: 0.7, pose: (H, w) => hang(H, w * this.w, this.t, this.g0, this.b) }, { yaw: P.yaw, lift: 0, liftEase: 60 }); this.w = 1;
    this.at = P.pos.clone(); this.yaw0 = P.camYaw; this.side = Math.random() < 0.5 ? 1 : -1; stay(); drain(0.62, 1.4);
    levitate(this.at, { ground: (x, z) => P.groundHere(x, z, this.at.y + 1), clear: (x, z) => Math.abs(P.groundHere(x, z, this.at.y + 1) - this.at.y) < 4 }); g.sound?.('ascend', { dur: this.burstAt });
    this.release = overCamera(P, (dt, fp, fq) => this.lay(fp, fq));
  }
  get bareHands() { return !this.done && this.t < this.endAt - 0.6; }   // (what he holds put away: game.js refreshLook)
  get safe() { return !this.done; }   // (nothing hurts him: combat.js)
  get hide() { return !this.done && this.t < this.downAt; }   // (the HUD away until he comes down)
  get heart() { const b = this.g.player.hero.bones?.mixamorigSpine2; return b ? b.getWorldPosition(_c) : _c.copy(this.g.player.pos).setY(this.g.player.pos.y + 1.3); }
  update(dt) {
    if (this.done) return; const g = this.g, P = g.player, t = (this.t += dt), once = (k, at) => t >= at && !this.did[k] && (this.did[k] = true);
    if (P.seat !== this.pose.seat) { this.end(); return; }   // (taken out of it: a teleport)
    const up = smooth(RISE.from, RISE.from + RISE.secs, t), down = smooth(this.downAt, this.endAt, t); this.g0 = smooth(this.in, this.burstAt, t); this.b = t < this.burstAt ? 0 : Math.exp(-(t - this.burstAt) * 1.6);
    this.w = 1 - smooth(this.downAt + DOWN * 0.45, this.endAt, t);
    P.seat.lift = Math.max(0.0001, RISE.high * up * (1 - down) + (0.09 * Math.sin(t * 1.4) + 0.35 * this.g0 * (1 - down)) * up * (1 - down)); const h = this.heart.clone(), soft = this.g0;
    if (t < this.burstAt) {
      rumble(0.1 * up + 0.34 * soft * soft); updateLevitate(dt, soft); haloHero(h, 1.5 + 3 * soft, (0.1 + 1.5 * soft * soft) * up); askLight(h, (6 + 130 * soft * soft) * up, 14 + 12 * soft, 0xffc060, undefined, false);
      // (sparks drawn in to him along the ground and up his legs, more and more of them)
      if (Math.random() < dt * (14 + 70 * soft)) { const a = Math.random() * 6.283, r = rr(1.5, 5), life = rr(0.7, 1.2); _w.set(h.x + Math.cos(a) * r, this.at.y + rr(0, 1.2), h.z + Math.sin(a) * r); spawn(_w, _d[0].subVectors(h, _w).multiplyScalar(1 / life), { life, size: rr(0.04, 0.1), col: 0xffcf70, k: 4, glow: true, flick: 0.5, fade: 0.2, near: true }); }
      if (once('in', this.in)) g.sound?.('gatherIn', { dur: IN });
      if (t >= this.in) gather(h);
    } else {
      if (once('burst', this.burstAt)) this.burst(h);
      updateLevitate(dt, 0); haloHero(h, 3.5, 0.6 * this.b);
    }
    if (once('hold', 0.05) || once('back', this.endAt - 0.6)) g.refreshLook();
    if (once('card', this.downAt + 0.5)) abilityCard(this.power);
    if (t >= this.endAt) this.end();
  }
  burst(h) {
    const g = this.g, P = g.player; taken(); hurl(); drain(0, 2.4); const gy = this.at.y;
    nova(h, { r: 34, secs: 1.25, sparks: 620, ground: gy }); boom(h.clone(), { reach: 90, secs: 1.6 }); flare(h, 18, 1, 0.6); g.flashSky?.(0.8); ring(this.at.clone(), { reach: 40, time: 1.2, k: 1, color: 0xffd080 }); cracks(this.at.clone(), { r: 5.5, life: 16 });
    punch(1, { x: Math.sin(P.camYaw), z: Math.cos(P.camYaw) }); addShake(1); g.sound?.('nova'); this.onBurst?.();
  }
  // the camera: round from behind him to his front as he rises, low, looking up at him; back for the blast; then down to the
  // follow camera again. It comes in where a wall or a rock stands between (player.js cast)
  lay(fp, fq) {
    const t = this.t, e = smooth(0, CAM.in, t) * (1 - smooth(this.endAt - CAM.out, this.endAt, t)); if (e <= 0) return; const P = this.g.player, C = _c.copy(P.pos); C.y += (P.seat?.liftNow ?? 0) + 1.15 * P.hero.k;
    const a = this.yaw0 + this.side * (CAM.round * smooth(0, this.in + 0.4, t) + 0.12 * Math.max(0, t - this.in)), d = lerp(CAM.dist, CAM.wide, smooth(this.in, this.burstAt + 0.2, t)), y = lerp(0.3, CAM.low, smooth(0.5, 4, t));
    _w.set(C.x + Math.sin(a) * d, C.y + y, C.z + Math.cos(a) * d); _w.y = Math.max(_w.y, P.groundHere(_w.x, _w.z, C.y + 2) + 0.45); const free = P.cast(C, _w); if (free !== null) _w.sub(C).setLength(Math.max(1.6, free)).add(C);
    camera.position.copy(fp).lerp(_w, e); _r.setFromRotationMatrix(_m.lookAt(_w, C, UP)); camera.quaternion.copy(fq).slerp(_r, e);
  }
  end() {
    if (this.done) return; this.done = true; this.release(); this.g.refreshLook(); const A = this.g.acts; if (!this.did.burst) { taken(); drain(0, 3); endLevitate(); this.onBurst?.(); } if (!this.did.card) abilityCard(this.power);
    if (A.pose === this.pose) A.endPose(0.5); if (FLOAT.on) { const step = () => { if (FLOAT.on) { updateLevitate(1 / 30); A.later.push({ t: 1 / 30, fn: step }); } }; step(); }   // (what was thrown is still coming down)
  }
}

// ---- what he has been given, shown over the picture for some seconds: its sign, its name, what it does and its key
let card = null, cardT = 0;
export function abilityCard(P) {
  if (!P) return; if (!card) { card = document.createElement('div'); card.id = 'ability'; card.className = 'cine'; document.body.appendChild(card); }
  card.innerHTML = `<div class="new">New ability</div><div class="ic">${icon(P.icon)}</div><div class="nm">${P.name}</div><div class="de">${P.what}</div><div class="ke"><span class="kbd">F</span> to use it</div>`;
  card.classList.remove('show'); void card.offsetWidth; card.classList.add('show'); clearTimeout(cardT); cardT = setTimeout(() => card.classList.remove('show'), 7500);
}
