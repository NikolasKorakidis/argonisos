// Creature bodies. Deer, foxes, rabbits (hares) and hogs (boars) are the rigged low-poly pack (Idle / Walk / Gallop /
// Attack / Death...), young or grown by level, each in one of the pack's variations; the Minotaur and the skeletons
// are rigged characters with their own clips (KitBody); the Chimera is posed by code, no clips at all (chimera.js). Dryads, dryadlings and giants are the packs' characters
// fitted onto the hero's Mixamo rig (so they share its run and strike clips), or the hero's own body dressed in bark or
// stone-grey hide without the packs. Every body exposes the same small interface: obj, animate(state, speed, dt),
// flash(k), dispose(), and cue(move) for the blows (BLOWS), point(bone) for where a part of it is in the world.
import * as THREE from 'three';
import { FootIK } from '../player/footik.js';
import { clone as cloneSkinned } from '../../vendor/three/jsm/utils/SkeletonUtils.js';
import { loadGLB, loadFBX, loadPack, normalizeHandle } from '../assets.js';
import { CLIPS, GRIP, loadMoves } from '../player/hero.js';
import { heldModel } from '../player/held.js';
import { clamp, hash21 } from '../util/math.js';
import { pixelate } from '../render/pixel.js';
import { bossSkin, newSkin } from '../render/bossskin.js';
import { applyPosture, newPosture } from './posture.js';
import { ChimeraBody } from './chimera.js';
import { sendAhead } from '../render/ahead.js';

const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, ...o });
// When a creature goes, free what its body put on the GPU: the geometry built for it, its own materials and its
// skeleton's bone texture. The loaded models' geometry and materials are shared by every body made from them (marked
// shared) and stay; textures belong to the shared TEX set and stay too.
const share = (root) => root.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; for (const m of [].concat(o.material || [])) m.userData.shared = true; });
// One body's copy of each kind of material is kept, never disposed, so the shader programs it was drawn with stay made: a
// material disposed takes its program with it once no other uses it, and when the last of a wave of the Minotaur's dead
// was gone the next wave compiled the skeleton's program again as it rose, a frame of some 250 ms every wave (the user,
// 4 Dec: the fight "way too laggy"). Keyed by what decides the program (the material's type, name and patch), so it is
// one material per kind of creature, whatever their colours.
const KEPT = new Map();
function release(m) { const k = m.type + '|' + m.name + '|' + (m.customProgramCacheKey?.() ?? ''); if (KEPT.has(k)) m.dispose(); else KEPT.set(k, m); }
function free(obj) {
  obj.traverse((o) => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) if (!m.userData.shared) release(m);
  });
}
const mesh = (g, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent?.add(o); return o; };
function canvasTex(draw, n = 256) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
let sd = 11; const r = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
const TEX = {
  bark: canvasTex((g, n) => { g.fillStyle = '#5a4630'; g.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { const x = r() * n; g.strokeStyle = `rgba(${30 + r() * 30},${22 + r() * 20},${12},${0.5 + r() * 0.4})`; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 20 - 10, n * 0.3, x + r() * 20 - 10, n * 0.7, x + r() * 10 - 5, n); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${80 + r() * 40},${120 + r() * 40},${50},${0.35})`; g.beginPath(); g.ellipse(r() * n, r() * n, 6 + r() * 14, 4 + r() * 10, r() * 3, 0, 7); g.fill(); } }),
  hide: canvasTex((g, n) => { g.fillStyle = '#7a7266'; g.fillRect(0, 0, n, n); for (let i = 0; i < 400; i++) { const v = 90 + r() * 60; g.fillStyle = `rgba(${v},${v * 0.95},${v * 0.85},.35)`; g.beginPath(); g.arc(r() * n, r() * n, 2 + r() * 9, 0, 7); g.fill(); } for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(40,34,28,.35)'; g.beginPath(); g.moveTo(r() * n, r() * n); g.lineTo(r() * n, r() * n); g.stroke(); } }),
};

// ---- The blows: when each attack lands, in its clip's own seconds, measured from the clips (tests/suites/combat.mjs
// samples them again and fails if one drifts): the frame where the striking part (tusks, hand, labrys, paws, the tail's
// sting) stops dead at the end of its swing, at its furthest forward or lowest; a throw's, where the hand is fastest as it
// lets go. from: where the move starts (past a still lead-in), to: where it has settled enough to blend away, rate: how
// fast the game plays it (a rig's pace, DRESS, on top). Each move plays from its start, so the wind-up is always there
// to read, and the game lands the blow at that moment (cue: creatures.js, trial.js), not when the move begins.
//   (a rig is any body on the hero's Mixamo rig: the downward chop is the hero's own 'attack' clip, the throw is acts.glb's)
// tense: [the clip's second at the height of its wind-up (the tusks at their lowest, the arm drawn furthest back), how
// long it's held there, in the clip's seconds]: the anticipation Valheim's beasts show before they strike (Patch 29, the
// player: "I cannot time it properly"). The clip all but stops there (TENSE_K of its pace) for the hold, so the pose is
// held long enough to read, then the blow comes at its own pace: raising the guard as it comes is a parry (combat.js).
// The hold's game seconds are in cue()'s hit and dur, so the blow still lands as the clip strikes.
export const BLOWS = {
  hog: { attack: [['Attack', { hit: 0.6, to: 1.1, tense: [0.38, 0.25] }]] },
  rig: { attack: [['attack', { hit: 0.85, to: 1.5, tense: [0.42, 0.22] }]], throw: [['throw', { from: 0.2, hit: 0.87, to: 1.6 }]] },
  // (an archer on the rig: its shot the hero's bow drawn (bow_draw), held at full draw a long moment, then loosed)
  archer: { attack: [['attack', { hit: 0.85, to: 1.5, tense: [0.42, 0.22] }]], throw: [['shoot', { hit: 1, to: 1.12, tense: [0.96, 0.5] }]] },
  // (the Minotaur's sweep: the labrys drawn back and swung flat across in front of him, Attack2)
  minotaur: { attack: [['Attack2', { hit: 1.5, to: 2.45, rate: 1.1 }], ['Attack3', { hit: 0.62, to: 1.35, rate: 1.1 }]], slam: [['Attack1', { hit: 1.25, to: 2, rate: 1.15 }]], sweep: [['Attack2', { hit: 1.5, to: 2.45, rate: 1.1 }]],
    throw: [['Attack3', { hit: 0.62, to: 1.35, rate: 1.1 }]], roar: [['Taunt', { hit: 0.9, to: 2, rate: 1.2 }]] },
  skeleton: { attack: [['Attack1', { hit: 0.85, to: 1.45, rate: 1.1, tense: [0.5, 0.22] }], ['Attack2', { hit: 0.88, to: 1.6, rate: 1.1, tense: [0.42, 0.22] }], ['Attack3', { hit: 0.75, to: 1.9, rate: 1.1, tense: [0.5, 0.22] }]] },
};
const TENSE_K = 0.15;
// How much quicker every creature but a boss makes its blows than their clips are timed for (creatures.js HASTE)
export const SWIFT = 1.2;
// A stagger (a blow parried: creatures.js stagger) plays the body's flinch slowed to this share of its pace, so the reel
// lasts about as long as the stagger (an animal's 0.88 s flinch over about 1.5 s); the hero's rig its big hit reaction
// (hitLarge, moves.glb), the skeletons their own GotHit
const STAGGER_RATE = 0.58, STAGGER_S = 1.7;
// A move taken up (one of its clips at random): what the body will play once the state starts, and when, in the game's
// seconds from then, its blow lands (hit), it's over (dur), and its wind-up's hold begins and ends (tense: [t0, t1])
function cueMove(body, list, st, pace = 1) {
  if (!list) return null;
  const [name, b] = list[Math.floor(Math.random() * list.length)], from = b.from ?? 0, rate = (b.rate ?? 1) * pace;
  const t0 = b.tense ? (b.tense[0] - from) / rate : 0, hold = b.tense ? b.tense[1] / rate : 0, more = hold * (1 - TENSE_K);
  const hit = (b.hit - from) / rate + more, dur = (b.to - from) / rate + more;
  body.cued = { ...b, st, name, from, rate, t0, t1: t0 + hold, e: 0, hitG: hit, durG: dur };
  return { hit, dur, tense: b.tense ? [t0, t0 + hold] : null };
}
// how fast a move's clip plays this frame (dt: the frame's seconds, counted into the move's own): its pace, but all but
// stopped through its wind-up's hold
function paceOf(m, dt) { if (!m) return 1; const e = m.e; m.e += dt; if (!m.tense || dt <= 0) return m.rate; const held = Math.max(0, Math.min(e + dt, m.t1) - Math.max(e, m.t0)); return m.rate * (1 - (1 - TENSE_K) * held / dt); }   // (a frame that crosses into or out of the hold: its share of it)
const at = (bone) => (bone ? bone.getWorldPosition(new THREE.Vector3()) : null);
const _v = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

// ---- the rigged animal pack (PolyArt forest animals, converted by tools/assets: Idle / Walk / Gallop / Attack / Death...)
// len: nose to tail in metres (the young as much smaller as the pack draws them); walk and run: the speeds (m/s) its walk
// and gallop are drawn for; looks: the pack's variations of that animal (coats and builds, each a mesh of its own on the
// same skeleton), one picked for each creature; drop: the numbers of the pack's fantasy looks, painted with bright cyan or
// red markings, which have no place on a Greek island (and the black-and-white, blue-grey, purple-striped and red-striped
// coats of the does and the young, now that mothers and young go about together and are seen close). The pack's palette
// is bright in our light, so its colours are taken down a little (tint).
const PACK = { calf: { file: 'pack/calf', looks: 'pack/calfLooks', drop: [6, 8, 9, 10, 12], len: 0.94, walk: 0.95, run: 4.5, tint: 0.68 }, deer: { file: 'pack/doe', looks: 'pack/doeLooks', drop: [6, 8, 12], len: 1.6, walk: 1.6, run: 7.6, tint: 0.68 },
  stag: { file: 'pack/stag', looks: 'pack/stagLooks', len: 1.9, walk: 1.7, run: 7.6, tint: 0.68 },   // (deer darker still: their red-brown coats read a vivid orange in the sun)
  foxCub: { file: 'pack/foxCub', looks: 'pack/foxCubLooks', drop: [8, 9, 10], len: 0.55, walk: 0.7, run: 3.5 }, fox: { file: 'pack/fox', looks: 'pack/foxLooks', drop: [8, 9, 10], len: 0.95, walk: 1.2, run: 6 },
  // (hares: drawn a size up from life, or the meadow's grass swallows them, and in their brown, grey and sandy coats only,
  // without the pack's near-black, blue-grey and snow-white ones, and not darkened as much: they're meant to be spotted)
  rabbitCub: { file: 'pack/hareCub', looks: 'pack/hareCubLooks', drop: [2, 5, 6, 9, 10], len: 0.38, walk: 0.44, run: 3.5, tint: 0.92 }, rabbit: { file: 'pack/hare', looks: 'pack/hareLooks', drop: [2, 5, 6, 9, 10], len: 0.74, walk: 0.89, run: 6.8, tint: 0.92 },
  hogCub: { file: 'pack/boarCub', looks: 'pack/boarCubLooks', drop: [3, 6], len: 0.67, walk: 0.65, run: 3.8 }, hog: { file: 'pack/boar', looks: 'pack/boarLooks', drop: [9, 10], len: 1.35, walk: 1.3, run: 7.6 } };
// which body each level wears: the smallest the young, the middling and the big ones grown (a deer's big ones are stags);
// at level 0 only one in four is young (YOUNG), the rest grown
const AGES = { deer: ['calf', 'deer', 'stag'], fox: ['foxCub', 'fox', 'fox'], rabbit: ['rabbitCub', 'rabbit', 'rabbit'], hog: ['hogCub', 'hog', 'hog'] };
const TINT = 0.8;
const tpl = {};
function packTemplate(kind) {
  const A = PACK[kind];
  return (tpl[kind] ||= Promise.all([loadGLB(A.file), loadGLB(A.looks).catch(() => null)]).then(([gl, lk]) => {
    const root = gl.scene; root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()); root.scale.multiplyScalar(A.len / Math.max(size.x, size.z));
    root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; for (const mt of [].concat(m.material)) mt.color.multiplyScalar(A.tint ?? TINT); } }); share(root);
    const clips = {}; for (const c of gl.animations) clips[c.name] = c;
    const looks = []; if (lk) { lk.scene.traverse((o) => { if (o.isSkinnedMesh && !A.drop?.includes(+o.name.match(/(\d+)$/)?.[1])) looks.push(o); }); share(lk.scene); }
    return { root, clips, looks };
  }));
}
// One of the variations put on a body in place of the mesh its clips came with: bound to the body's own bones by name
// (the same skeleton, at the same rest, so the bind it was exported with still holds), on the body's material
function wear(m, look) {
  const own = [], bones = {}; m.traverse((o) => { if (o.isSkinnedMesh) own.push(o); if (o.isBone) bones[o.name] = o; });
  if (!own.length || !look || look.skeleton.bones.some((b) => !bones[b.name])) return;
  const v = new THREE.SkinnedMesh(look.geometry, own[0].material); v.name = look.name; v.castShadow = v.receiveShadow = true; v.frustumCulled = false;
  v.bind(new THREE.Skeleton(look.skeleton.bones.map((b) => bones[b.name]), look.skeleton.boneInverses), look.bindMatrix);
  own[0].parent.add(v); for (const o of own) o.removeFromParent();
}
class PackBody {
  constructor(kind, scale = 1, look) {
    this.obj = new THREE.Group(); this.mixer = null; this.acts = {}; this.cur = null; this.mats = []; this.speedRef = PACK[kind].run; this.walkRef = PACK[kind].walk; this.len = PACK[kind].len * scale; this.lean = { z: 0, x: 0, r: 0 };
    packTemplate(kind).then((T) => {
      if (this.gone) return; const m = cloneSkinned(T.root); m.scale.multiplyScalar(scale);
      // (which one goes by where it was born: look, that place [x, z], the same on every screen of those playing together;
      // or a number, the one asked for: the fight arena's, src/dev/arena.js; without either, where its body stands)
      const [lx, lz] = Array.isArray(look) ? look : [this.obj.position.x, this.obj.position.z];
      if (T.looks.length) wear(m, T.looks[typeof look === 'number' ? look % T.looks.length : Math.floor(hash21(Math.round(lx * 10), Math.round(lz * 10)) * T.looks.length)]);
      m.traverse((o) => { if (o.isMesh) { o.material = [].concat(o.material).map((mt) => { const c = pixelate(mt.clone(), 'fur'); c.userData.shared = false; this.mats.push(c); return c; }); if (o.material.length === 1) o.material = o.material[0]; } });   // (the coat in texels, on the body as it rests: render/pixel.js)
      this.obj.add(m); this.mixer = new THREE.AnimationMixer(m);
      for (const [k, clip] of Object.entries(T.clips)) this.acts[k] = this.mixer.clipAction(clip);
      for (const k of ['Death', 'Attack', 'Idle_HitReact1']) if (this.acts[k]) { this.acts[k].setLoop(THREE.LoopOnce); this.acts[k].clampWhenFinished = true; }
      this.mixer.update(Math.random() * 2);
    }).catch((e) => console.warn(kind, 'model failed', e));
  }
  animate(st, speed, dt) {
    if (!this.mixer) return;
    let want = 'Idle', rate = 1; const q = this.cued?.st === st ? this.cued : null, fresh = st !== this.prevSt; this.prevSt = st;
    if (fresh && st === 'stagger') this.stagE = 0;
    if (st === 'dead') want = 'Death'; else if (st === 'attack') want = q?.name || 'Attack';
    else if (st === 'stagger' && this.acts.Idle_HitReact1) { want = 'Idle_HitReact1'; rate = STAGGER_RATE; } else if (st === 'hit' && this.acts.Idle_HitReact1) want = 'Idle_HitReact1';
    else if (speed > this.speedRef * 0.45) { want = 'Gallop'; rate = clamp(speed / (this.speedRef * 0.8), 0.7, 1.8); }   // (the young scurry to keep up)
    else if (speed > 0.15) { want = 'Walk'; rate = clamp(speed / this.walkRef, 0.6, 1.8); }
    else if (st === 'graze') want = 'Eating';
    const a = this.acts[want] || this.acts.Idle; if (!a) return;
    // (a blow taken up starts its clip again from the top, even straight after the last one; a stagger too, after a flinch)
    if (this.cur !== want || q || (fresh && st === 'stagger')) { const prev = this.acts[this.cur]; a.reset().setEffectiveWeight(1).play(); if (prev !== a) { a.fadeIn(st === 'stagger' ? 0.08 : 0.2); prev?.fadeOut(0.2); } this.cur = want;
      if (q) { this.cued = null; a.time = q.from; this.move = { a, ...q }; } }
    if (st === 'attack' && this.move?.a === a) rate = paceOf(this.move, dt);
    a.timeScale = rate; this.mixer.update(dt); this.weigh(st, dt);
  }
  // The body's own weight in a blow and a stagger, over the clip (Patch 29: the pack's attack only dips the head a hand's
  // breadth, too little to read): through the wind-up it draws back and crouches, its head low, trembling through the
  // hold; at the blow it lunges forward a third of its length and tosses its tusks up, then settles. Staggered, it's
  // thrown back, head up, and reels, swaying from side to side as it finds its feet. (The body's model moved in its own
  // place: the creature stays where it stands.)
  weigh(st, dt) {
    const m = this.obj.children[0], L = this.len, M = this.move; if (!m) return; const rest = (m.userData.rest ||= { z: m.position.z, x: m.rotation.x, r: m.rotation.z });
    let z = 0, x = 0, r = 0;
    if (st === 'attack' && M?.tense) { const e = M.e, ss = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
      if (e < M.t1) { const k = ss(e / Math.max(M.t0, 0.05)); z = -0.2 * L * k; x = 0.12 * k; if (e > M.t0) r = Math.sin(e * 46) * 0.03; }
      else if (e < M.hitG) { const u = (e - M.t1) / Math.max(M.hitG - M.t1, 0.05), o = 1 - (1 - u) ** 3; z = -0.2 * L + 0.52 * L * o; x = 0.12 - 0.26 * u; }
      else { const k = 1 - ss((e - M.hitG) / 0.45); z = 0.32 * L * k; x = -0.14 * k; } }
    else if (st === 'stagger') { const e = (this.stagE = (this.stagE ?? 0) + dt), out = clamp((e - 0.25) / 1.2, 0, 1); z = -0.3 * L * Math.min(1, e / 0.18) * (1 - out * out); x = -0.22 * Math.exp(-e * 2.5); r = Math.sin(e * 7.5) * 0.15 * Math.exp(-e * 1.1); }
    const l = this.lean, f = Math.min(1, dt * (st === 'attack' || st === 'stagger' ? 30 : 10)); l.z += (z - l.z) * f; l.x += (x - l.x) * f; l.r += (r - l.r) * f;
    m.position.z = rest.z + l.z; m.rotation.x = rest.x + l.x; m.rotation.z = rest.r + l.r;
  }
  cue(st) { return cueMove(this, BLOWS.hog[st], st, SWIFT); }
  point(name) { let b = null; this.obj.traverse((o) => { if (!b && o.isBone && o.name === name) b = o; }); return at(b); }
  flash(k) { for (const m of this.mats) { m.emissive?.setRGB(k * 0.6, 0, 0); } }
  dispose() { this.gone = true; this.mixer?.stopAllAction(); free(this.obj); }
}

// Feet on the ground (see FootIK), after animate(), with the ground under the creature. The IK bends the legs it's
// given: put back first to the clip's pose, which the mixer skips re-applying when nothing changed, and to rest for a
// bone the clip doesn't move at all. Only the bindings a playing clip drives are put back: the others' buffers still
// hold the last pose some clip gave them long ago (a leg of the Minotaur's charge, held up off the ground in his idle).
// (every bone put back as the clips have it: what's laid over them, the feet's bend, a fall's travel or its pose, goes on afresh)
function restate(body) { const M = body.mixer, off = M._accuIndex + 1; for (let i = 0; i < M._nActiveBindings; i++) { const b = M._bindings[i]; b.binding.setValue(b.buffer, off * b.valueSize); } }
function plantFeet(body, dt, ground, rootY, active, legs, k = 1, lock = false) {
  if (!body.ik) { body.ik = new FootIK(body.bones, ground, legs, k, lock); body.legRest = body.ik.legs.flatMap((L) => [L.up, L.knee, L.foot]).map((b) => [b, b.quaternion.clone()]); }
  for (const [b, q] of body.legRest) b.quaternion.copy(q);
  restate(body);
  const m = body.obj.children[0]; m.position.y = body.ik.plan(dt, rootY, active); body.obj.updateMatrixWorld(true); body.ik.solve(rootY, dt);
}

// ---- humanoids on the hero's rig: each kind's own body from the team's packs fitted onto it (tools/assets/fbx-page.mjs
// refit: the same Mixamo bones, so they share the hero's run and strike clips), or the hero's own body dressed in bark or stone-grey
// hide when the pack isn't there
const rigs = {};
function rigTemplate(kind) {
  const D = DRESS[kind]();
  return (rigs[kind] ||= loadGLB(D.file).then((gl) => ({ obj: gl.scene, packed: true })).catch(() => loadFBX('hero_rig').then((obj) => ({ obj, packed: false }))).then(({ obj, packed }) => {
    obj.updateMatrixWorld(true); const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), s = 1.95 / size.y; obj.scale.multiplyScalar(s);
    obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
    obj.animations = []; share(obj); return { obj, packed, s };
  }));
}
// what each carries in its right hand, from the pack: { model, len: its length in the hand's bone units, at, turn: how
// it sits in the hand } (the giant's club as long as the carved one it falls back to, swung from over the shoulder; the
// dryad's staff, a thin dark crook taller than she is, held like a walking staff: its knob over her head, its foot on
// the ground, a little in front of her hand so her arm doesn't hide it; the dryadling's blade held as the hero holds a
// tool)
const held = {}, CLUB = { at: [0, 8, 3], turn: [0, 0, -1.9] };
const packHeld = ({ model, len }) => (held[model] ||= loadPack(model).then((gl) => { const h = normalizeHandle(gl.scene, len); h.position.y = -8; share(h); return h; }).catch(() => null));
// How one on the rig falls dead (the user, 20 Dec: "when they die, I want them to give like a good animation"): on its
// back or over onto its left side, by the hero's own deaths (moves.glb), or, a Giant, down on its knees and forward on its
// face (posture.js, as the Minotaur goes). rate: how fast the clip plays (a Giant's slow, a tree coming down); KNEEL: the
// moments of the last, in seconds: the first knee down, both, the topple begun, the ground
const FALLS = { back: 'deathBack', left: 'deathLeft' }, KNEEL = { knee: 0.75, both: 1.6, topple: 2, down: 2.85 };
const eased = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
// (when in a death clip the body comes down: its hips within a hand of as low as they go)
const downOf = (C) => (C.down ??= (() => { const t = C.clip.tracks.find((x) => x.name === 'mixamorigHips.position'); if (!t) return C.dur * 0.6; let lo = 1e9, hi = -1e9; for (let i = 1; i < t.values.length; i += 3) { lo = Math.min(lo, t.values[i]); hi = Math.max(hi, t.values[i]); } for (let i = 1, j = 0; i < t.values.length; i += 3, j++) if (t.values[i] < lo + (hi - lo) * 0.12) return t.times[j]; return C.dur; })());
const DRESS = {
  dryad: () => ({ file: 'pack/dryad', mat: new THREE.MeshStandardMaterial({ map: TEX.bark, roughness: 0.95, color: 0xb8c49a }), scale: 1.05, pace: 1.1, crown: 0x5d8a34, eyes: 0xc8ff8a, hold: { model: 'witchStaff', len: 230, at: [0, -140, 6], turn: [0, 0, 0] } }),
  // a dryadling: a little one, the dryad's height brought down to its own (creatures.js h)
  dryadling: () => ({ file: 'pack/dryadling', mat: new THREE.MeshStandardMaterial({ map: TEX.bark, roughness: 0.95, color: 0x9aa878 }), scale: 1.1 / 1.95, pace: 1.25, crown: 0x4d7a2c, eyes: 0xc8ff8a, hold: { model: 'evilGodWeapon', len: 80, at: GRIP.at, turn: [0, Math.PI * 1.5, GRIP.tilt, 'ZYX'] } }),
  // a skeleton archer: Synty's skeleton on the rig, the Cretan bow in its left hand (holdL: an item, held as the hero holds
  // it); without the pack the hero's body in bone-white
  skeletonArcher: () => ({ file: 'pack/skeletonArcher', mat: new THREE.MeshStandardMaterial({ color: 0xd9cdb0, roughness: 0.8 }), scale: 1, pace: 1, crown: null, eyes: 0xbfe8ff, holdL: 'cretanBow', blows: 'archer', tint: 0.82 }),
  giant: () => ({ file: 'pack/giant', mat: new THREE.MeshStandardMaterial({ map: TEX.hide, roughness: 0.9, color: 0x8a8f9a }), scale: 3.1, pace: 0.7, crown: null, eyes: 0xffd27a, club: true, strides: true, falls: 0.8, hold: { model: 'mutantClub', len: 95, ...CLUB }, tint: 0.5 }),
};
class RigBody {
  constructor(kind, size = 1) {
    this.obj = new THREE.Group(); this.kind = kind; this.mats = []; this.mixer = null; this.acts = {}; this.t = 0; this.deadT = 0; this.one = null;
    const D = DRESS[kind](); D.scale *= size; this.dress = D;
    rigTemplate(kind).then((T) => {
      if (this.gone) return;
      const m = cloneSkinned(T.obj); m.scale.multiplyScalar(D.scale);
      const bones = {}; m.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh) { o.material = pixelate(T.packed ? o.material.clone() : D.mat, 'hide'); this.mats.push(o.material); } });
      if (T.packed) for (const mt of this.mats) mt.color.setScalar(D.tint ?? 0.78);   // (the pack's palette is pale in our light)
      this.obj.add(m); this.bones = bones; this.mixer = new THREE.AnimationMixer(m);
      const head = bones.mixamorigHead;
      const eyeM = new THREE.MeshStandardMaterial({ color: D.eyes, emissive: D.eyes, emissiveIntensity: 2.5 });
      if (!T.packed) for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(1.4, 6, 4), eyeM, 3.2 * s, 9, 9.5); e.castShadow = false; head?.add(e); }
      if (D.crown && head && !T.packed) { const lm = flat(D.crown); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const l = mesh(new THREE.IcosahedronGeometry(6, 0), lm, Math.cos(a) * 9, 18 + (i % 3) * 3, Math.sin(a) * 8); l.scale.set(1, 0.6, 1); head.add(l); } }
      const hand = bones.mixamorigRightHand;
      if (D.hold && hand) packHeld(D.hold).then((pc) => { if (this.gone) return; const H = pc ? D.hold : CLUB, w = pc ? pc.clone() : D.club ? new THREE.Group() : null; if (!w) return;
        if (!pc) mesh(new THREE.CylinderGeometry(4, 7, 95, 8).translate(0, 40, 0), new THREE.MeshStandardMaterial({ color: 0x6e5238, roughness: 0.9 }), 0, 0, 0, w);   // (the carved club, without the pack)
        w.position.fromArray(H.at); w.rotation.set(...H.turn); hand.add(w); });
      // (in the left hand, an item as the hero holds it: by its grip, in the fist, its size undone of the body's scale)
      const handL = bones.mixamorigLeftHand;
      if (D.holdL && handL) heldModel(D.holdL).then((w) => { if (!w || this.gone) return; share(w); m.updateMatrixWorld(true); w.scale.setScalar(1 / handL.getWorldScale(new THREE.Vector3()).x); w.position.fromArray(GRIP.at); w.rotation.set(0, 0, Math.PI / 2); handL.add(w); });
      const act = (C, key, once) => { if (!C.ready) return; const a = this.mixer.clipAction(C.clip.clone()); if (once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.setEffectiveWeight(0); a.play(); this.acts[key] = a; };
      // (the throw is in acts.glb, fetched for the dryads as their bodies come in)
      // (and the hero's hit reactions from moves.glb: the big one for a stagger, the small one for a flinch)
      const go = () => { act(CLIPS.run, 'run'); act(CLIPS.attack, 'attack', true); act(CLIPS.punch, 'punch', true); if (D.holdL && CLIPS.bowDraw.ready) act(CLIPS.bowDraw, 'shoot', true); loadMoves('acts').then(() => !this.gone && CLIPS.throw && act(CLIPS.throw, 'throw', true));
        loadMoves('moves').then(() => { if (this.gone) return; if (CLIPS.hitLarge?.ready) act(CLIPS.hitLarge, 'stagger', true); if (CLIPS.hitSmall?.ready) act(CLIPS.hitSmall, 'flinch', true);
          for (const n of Object.values(FALLS)) if (CLIPS[n]?.ready) act(CLIPS[n], n, true); if (D.strides && CLIPS.walk?.ready) act(CLIPS.walk, 'walk'); }); if (CLIPS.disarm.ready) { const a = this.mixer.clipAction(CLIPS.disarm.clip.clone()); a.time = CLIPS.disarm.dur * 0.97; a.paused = true; a.play(); this.acts.idle = a; } this.ready = true; };
      const wait = () => (CLIPS.run.ready && CLIPS.attack.ready && CLIPS.disarm.ready && (!D.holdL || CLIPS.bowDraw.ready) ? go() : setTimeout(wait, 300)); wait();
    }).catch((e) => console.warn(kind, 'rig failed', e));
  }
  // Falling dead (how: 'back', 'left' or, to its knees and on its face, 'knees'): returns how long until it's down, or 0
  // where the clips aren't in and it only topples as it stands
  die(how) {
    if (!this.ready) return 0; const name = FALLS[how], C = name && CLIPS[name], a = C ? this.acts[name] : this.acts.flinch; if (!a || (C && !C.ready)) return 0;
    const rate = C ? (this.dress.falls ?? 1.35) : 0.8; a.reset(); a.timeScale = rate; a.play();
    this.fall = { how, C, a, t: 0, down: C ? downOf(C) / rate : KNEEL.down, was: Object.values(this.acts).map((x) => [x, x.getEffectiveWeight()]).filter(([x, w]) => x !== a && w > 0) }; return this.fall.down;
  }
  falling(dt) {
    const F = this.fall, w = Math.min(1, (F.t += dt) / 0.18); F.a.setEffectiveWeight(F.C ? w : w * (1 - eased(F.t, 0.5, 1.1))); for (const [x, k] of F.was) x.setEffectiveWeight(F.C ? k * (1 - w) : k * (1 - w) + (x === this.acts.idle ? eased(F.t, 0.5, 1.1) : 0)); this.mixer.update(dt);
    for (const [b, q] of this.legRest || []) b.quaternion.copy(q); restate(this); const m = this.obj.children[0];
    if (F.C) { m.position.y = 0; const hip = this.bones.mixamorigHips, r = F.C.root?.evaluate(Math.min(F.a.time, F.C.dur)); if (r) { hip.position.x += r[0] * w; hip.position.z += r[2] * w; } }
    else {
      const t = F.t, tip = clamp((t - KNEEL.topple) / (KNEEL.down - KNEEL.topple), 0, 1), after = Math.max(0, t - KNEEL.down), P = (this.posture ||= newPosture());
      P.k = eased(t, 0.25, KNEEL.knee); P.both = eased(t, KNEEL.knee + 0.3, KNEEL.both); P.bow = 0.55 * P.k - 0.3 * tip; P.head = 0.6 * P.k - 0.45 * tip; P.arms = 0.9 * eased(tip, 0.25, 0.8);
      P.topple = 1.5 * tip ** 2.4 - (after > 0 ? 0.07 * Math.exp(-after * 7) * Math.abs(Math.sin(after * 9)) : 0); P.sway = t < KNEEL.topple ? 0.05 * Math.sin(t * 3) * P.both : 0;
      this.plain ||= Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n.replace('mixamorig', ''), b])); applyPosture({ obj: this.obj, bones: this.plain }, P);
    }
  }
  // the feet that came down since the last call, where they did (a Giant's: KitBody footfalls)
  footfalls(dt) {
    if (!this.bones || !this.dress.strides) return null; const h = 1.95 * this.dress.scale, up = 0.03 * h, down = 0.01 * h, out = []; this.ff ||= [{ lo: Infinity }, { lo: Infinity }];
    ['mixamorigLeftFoot', 'mixamorigRightFoot'].forEach((n, i) => { const p = at(this.bones[n]), f = this.ff[i], y = p.y - this.obj.position.y; f.lo = Math.min(f.lo + dt * up * 0.5, y); if (y - f.lo > up) f.up = true; else if (f.up && y - f.lo < down) { f.up = false; out.push(p); } }); return out;
  }
  animate(st, speed, dt) {
    if (!this.ready) return; this.t += dt;
    if (st === 'dead' && this.fall) { this.falling(dt); return; }
    if (st === 'dead') { this.deadT += dt; this.obj.rotation.x = -Math.min(Math.PI / 2, this.deadT * 2.5 * this.deadT * 2); this.mixer.update(0); return; }
    // (a Giant strides: the walk at its own length of leg, the run only over half as fast again)
    const runV = (this.dress.scale) * 3.9, walkV = this.dress.scale * 1.07, strides = !!this.acts.walk, k = clamp(speed / (strides ? walkV * 0.35 : runV * 0.5), 0, 1), jog = strides ? clamp(speed / walkV - 1.4, 0, 1) : 1;
    const A = this.acts, q = this.cued?.st === st ? this.cued : null, fresh = st !== this.prevSt; this.prevSt = st;
    // a blow or a throw taken up: its clip from the top, over the run and the stance (which give way to it, so it's seen
    // whole, not half mixed with them), until it has settled or the creature does something else (a throw cut short)
    const start = (a, time, rate, t) => { if (this.one && this.one.a !== a) this.one.a.setEffectiveWeight(0); a.reset(); a.time = time; a.timeScale = rate; a.play(); this.one = { a, st, e: 0, t }; };
    if (q) { this.cued = null; const a = A[q.name]; if (a) { start(a, q.from, q.rate, q.durG); this.move = { a, ...q }; } }
    // ...or a stagger (a blow parried: the big hit reaction played over about STAGGER_S) or a flinch (the small one, quick)
    else if (fresh && (st === 'stagger' || (st === 'hit' && this.one?.st !== 'stagger'))) { const a = A[st === 'stagger' ? 'stagger' : 'flinch'], d = a?.getClip().duration; if (a) { const rate = st === 'stagger' ? clamp(d / STAGGER_S, 0.6, 1.4) : 1.4; start(a, 0, rate, d / rate); } }
    let w = 0; const o = this.one;
    if (o) { if (st !== o.st) o.t = Math.min(o.t, 0.15); o.t -= dt; o.e += dt; w = clamp(Math.min(o.e / 0.08, o.t / 0.15), 0, 1); o.a.setEffectiveWeight(w); if (o.a === this.move?.a && (o.st === 'attack' || o.st === 'throw')) o.a.timeScale = paceOf(this.move, dt); if (o.t <= 0) this.one = null; }   // (an archer's draw held at full draw too: paceOf)
    // (backing off: the run played backwards)
    if (strides) { A.walk.setEffectiveWeight(k * (1 - w) * (1 - jog)); A.walk.timeScale = clamp(speed / walkV, 0.5, 1.5); }
    A.run && (A.run.setEffectiveWeight(k * (1 - w) * jog), A.run.timeScale = clamp(speed / runV, 0.4, 1.4) * ((this.dir ?? 1) < -0.3 ? -1 : 1)); A.idle && A.idle.setEffectiveWeight((1 - k) * (1 - w));
    this.mixer.update(dt);
  }
  cue(st) { return cueMove(this, BLOWS[this.dress.blows || 'rig'][st], st, (this.dress.pace ?? 1) * SWIFT); }
  point(name) { return at(this.bones?.[name]); }
  hand() { return this.point('mixamorigRightHand'); }
  feet(dt, ground, rootY, active) { if (this.ready && this.bones) plantFeet(this, dt, ground, rootY, active); }
  flash(k) { for (const m of this.mats) m.emissive?.setRGB(k * 0.6, 0, 0); }
  dispose() { this.gone = true; this.mixer?.stopAllAction(); free(this.obj); }
}

// ---- characters with their own clips (converted by tools/assets from the team's packs)
// h: height in metres; walk and run: how fast (m/s, at that height) its walk and run clips are drawn, so the feet
// don't slide. A one-shot clip is [name, the moment in it that matters (a stagger's jolt, the charge's lunge, the paws
// landing)]: it's started early or played quicker to put that moment where the game wants it (WHEN). The blows, roars and
// the fire are BLOWS's, played whole.
// fix: clips whose body wanders off its place (a bone's travel across the ground, [bone, share kept, from the idle's
// place]): the Minotaur's pawing drew his hips back three of his own metres (ten in the game) and snapped them home, and
// his crash into a wall was posed five metres ahead of him, so he jumped forward as it began; the skeleton's walk carried
// it forward a stride and a half and back every cycle. Kept: a little of the pawing's rock back, the crash's stagger.
// walk, run: measured from the clips once they stand in place (the planted foot's speed back along the ground).
// tired: the breathing he stands in while spent (trial.js), its clip and how fast it plays
const GUARD = [['Base_HumanLUpperarm1', 'side', -0.9], ['Base_HumanLForearm1', 'side', 0.4], ['Base_HumanLUpperarm1', 'up', -0.5]];   // (the arm forward, the forearm back up so the shield's face stays to the front, then the whole arm in across the chest)
const KIT = {
  minotaur: { file: 'pack/minotaur', boss: true, legs: (s) => [`${s}UpLeg`, `${s}Leg`, `${s}Foot`], feet: ['LeftFoot', 'RightFoot'], h: 3.2, walk: 1.32, run: 4.4, fix: { RamStart: ['Hips', 0.2], RamWall: ['Hips', 1, true] },
    clips: { idle: 'Idle', walk: 'Walk', run: 'RamRun', dead: 'Death', tired: 'Idle',
      attack: [['Attack2', 1.53], ['Attack3', 0.53]], slam: [['Attack1', 1.17]], sweep: [['Attack2', 1.53]], roar: [['Taunt', 0.93]], paw: [['RamStart', 1.3]], hit: [['GotHit', 0.2]], dazed: [['RamWall', 0.17]] } },
  skeleton: { file: 'pack/skeleton', guard: GUARD, legs: (s) => [`Base_Human${s[0]}Thigh1`, `Base_Human${s[0]}Calf`, `Base_Human${s[0]}Foot`], h: 1.9, walk: 1.02, run: 1.02, fix: { Walk: ['base_sk', 0, false, 'all'] },
    clips: { idle: 'Idle', walk: 'Walk', run: 'Walk', dead: 'Death', attack: [['Attack1', 0.8], ['Attack2', 0.8], ['Attack3', 0.67]], roar: [['Taunt', 0.87]], rise: [['Taunt', 0.87]], hit: [['GotHit', 0.2]], stagger: [['GotHit', 0.2]] } },
};
// The shield raised (a skeleton keeping its distance between blows, creatures.js guarding), over whatever its clip does:
// turns of the shield arm's bones, each [bone, the axis in the body's own frame (side: its left; up; fwd: its front),
// radians], in order, eased in and out (GUARD_EASE /s)
const GUARD_EASE = 7;
// when in the clip the game's moment falls (s after the state starts) for each one-shot state (leap: the paws come down
// as the pounce lands, trial.js)
// (paw: the lunge into the charge as the pawing ends, trial.js MOVE.charge.paw)
const WHEN = { paw: 1.1, hit: 0.1, dazed: 0.1, crouch: 0.3, leap: 0.8, rise: 0.9, stagger: 0.2 };   // (stagger: its GotHit whole, from the top)
const kits = {};
function kitTemplate(kind) {
  const K = KIT[kind];
  return (kits[kind] ||= loadGLB(K.file).then((gl) => {
    const root = gl.scene; root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()); root.scale.multiplyScalar(K.len ? K.len / Math.max(size.x, size.z) : K.h / size.y);
    root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } }); share(root);
    const clips = Object.fromEntries(gl.animations.map((c) => [c.name, c]));
    for (const [name, [bone, keep, home, axes]] of Object.entries(K.fix || {})) {   // (the clips put back in their place: K.fix)
      const tr = clips[name]?.tracks.find((t) => t.name === bone + '.position'), rest = home && clips[K.clips.idle].tracks.find((t) => t.name === bone + '.position'); if (!tr) continue;
      const v = tr.values, ax = axes === 'all' ? [0, 1, 2] : [0, 2];
      for (const k of ax) { const v0 = v[k], to = rest ? rest.values[k] : v0; for (let i = k; i < v.length; i += 3) v[i] = to + (v[i] - v0) * keep; }
    }
    return { root, clips };
  }));
}
// A boss is drawn giant (size: creatures.js TYPES), its walk and run as much faster as it is bigger so its feet keep to
// the ground, and its blows and roars played a little slower (pace) for their weight: the blows' moments in the game's
// seconds come out of cue() with the pace in them, so BLOWS holds as it is.
class KitBody {
  constructor(kind, scale = 1, pace = 1) {
    this.kind = kind; this.K = KIT[kind]; this.s = scale; this.pace = pace; this.obj = new THREE.Group(); this.mixer = null; this.acts = {}; this.mats = []; this.cur = null; this.once = null; this.onceT = 0;
    kitTemplate(kind).then((T) => {
      if (this.gone) return; const m = cloneSkinned(T.root); m.scale.multiplyScalar(scale);
      // (a boss's hide takes the stone, the cracks of light and the gold of its fight and its end: render/bossskin.js)
      if (this.K.boss) { this.skin = newSkin(); let big = 0; m.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); big = Math.max(big, ...o.geometry.boundingBox.getSize(new THREE.Vector3()).toArray()); } }); this.skin.uBind.value = 6 / (big || 1); if (kind === 'minotaur') this.posture = newPosture(); }
      this.bones = {}; m.traverse((o) => { if (o.isBone) this.bones[o.name] = o; if (o.isMesh) { o.geometry.computeBoundingBox(); o.updateWorldMatrix(true, false); const tall = Math.max(...o.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(new THREE.Vector3().setFromMatrixScale(o.matrixWorld)).toArray()) / scale; o.material = pixelate(o.material.clone(), 'hide', tall < 0.1 ? { unit: 100 } : {}); if (this.skin) bossSkin(o.material, this.skin);   // (the skeleton's shape is a hundredth of its size, its bones making it whole: each of its texels was as big as it)
        o.material.userData.shared = false; this.mats.push(o.material); } });
      this.obj.add(m); this.mixer = new THREE.AnimationMixer(m);
      for (const [k, c] of Object.entries(T.clips)) this.acts[k] = this.mixer.clipAction(c);
      for (const k of [this.K.clips.dead, ...Object.values(this.K.clips).filter(Array.isArray).flatMap((l) => l.map((x) => x[0]))]) { this.acts[k].setLoop(THREE.LoopOnce); this.acts[k].clampWhenFinished = true; }
      this.mixer.update(Math.random() * 2);
    }).catch((e) => console.warn(kind, 'model failed', e));
  }
  play(name, fade = 0.2) {
    const a = this.acts[name]; if (this.cur === name) return a;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play(); this.acts[this.cur]?.fadeOut(fade); this.cur = name; return a;
  }
  animate(st, speed, dt) {
    if (!this.mixer || this.still) return; const C = this.K.clips;   // (still: held as it is, stone or lying dead: trial.js)
    if (this.acted) { this.mixer.update(dt); return; }   // (acted: what it plays is the end's to say, act)
    if (st === 'dead') { if (this.cur !== C.dead) { this.play(C.dead, 0.15).timeScale = 1; this.once = null; } this.mixer.update(dt); return; }
    // a one-shot move (a blow, the roar, a stagger) starts as the creature takes it up and plays through, unless another
    // cuts in (the game passes through chase between blows, so each blow starts its own)
    const moves = C[st], fresh = st !== this.prevSt, q = this.cued?.st === st ? this.cued : null; this.prevSt = st;
    if (q) {   // a blow (or a roar, the fire) from BLOWS: played whole, from its start
      this.cued = null; const a = this.play(q.name, 0.12); a.reset(); a.time = q.from; a.timeScale = q.rate;
      this.once = st; this.onceT = q.durG; this.move = { a, ...q };
    } else if (Array.isArray(moves) && fresh) {
      const [name, at] = moves[Math.floor(Math.random() * moves.length)], want = WHEN[st] ?? 0.3;
      const rate = clamp(at / Math.max(want, 0.05), 0.8, 1.4), a = this.play(name, 0.12); a.reset(); a.time = Math.max(0, at - want * rate); a.timeScale = rate;
      this.once = st; this.onceT = (a.getClip().duration - a.time) / rate - 0.15;
    }
    // (the fire: once the head is down, it stays there, barely moving, while the state lasts; then the clip plays out)
    const m = this.move; if (m?.hold && this.once === m.st) { if (st === m.st && m.a.time >= m.hit) { m.a.timeScale = 0.05; this.onceT = Math.max(this.onceT, 0.3); } else if (st !== m.st) { m.a.timeScale = m.rate; m.hold = false; } }
    if (m?.tense && this.once === m.st && st === m.st) m.a.timeScale = paceOf(m, dt);   // (the wind-up's hold)
    if (this.once && (this.onceT -= dt) > 0) { this.mixer.update(dt); return; }
    this.once = null;
    // spent (trial.js): standing heaving for breath, the idle slowed and the chest and shoulders rising and falling over it
    this.heave = st === 'tired' && !!C.tired; if (this.heave) { this.play(C.tired, 0.4).timeScale = 0.55; this.mixer.update(dt); return; }
    // walking and running, drawn at the speed it's going (a giant's stride as long as it is big); turning where it stands
    // (turn: how fast it's turning, set by creatures.js) it steps round, its feet walking it about rather than sliding
    const v = Math.max(speed / this.s, Math.abs(this.turn || 0) * (this.K.h ?? 1) * 0.3);
    if (v > this.K.walk * 1.6 && C.run !== C.walk) this.play(C.run, 0.3).timeScale = clamp(v / this.K.run, 0.45, 1.5);
    // (dir, set by creatures.js: going backwards against the way it faces, backing off from you, its walk played backwards)
    else if (v > (this.cur === C.walk ? 0.08 : 0.16)) this.play(C.walk, 0.3).timeScale = clamp(v / this.K.walk, 0.4, C.run === C.walk ? 2.4 : 1.6) * ((this.dir ?? 1) < -0.3 ? -1 : 1);
    else this.play(C.idle, 0.35).timeScale = 1;
    this.mixer.update(dt);
  }
  // Heaving for breath, over the clip's pose (after the feet, which put every bone back to the clip first): the chest
  // swelling and the head and shoulders rising on each long breath in, sagging on the way out (a breath every second and
  // a half), its own time kept in breathT
  breathe(dt) {
    const B = this.bones; if (!B) return; this.breathT = (this.breathT || 0) + dt; const s = Math.sin(this.breathT * 4.2), k = 0.5 + 0.5 * s;
    if (B.Spine1) B.Spine1.rotation.x -= 0.07 * k; if (B.Spine2) B.Spine2.rotation.x -= 0.05 * k; if (B.Neck) B.Neck.rotation.x += 0.12 * k - 0.06;
    for (const n of ['LeftShoulder', 'RightShoulder']) if (B[n]) B[n].rotation.z += (n[0] === 'L' ? 1 : -1) * 0.06 * k;
    return s;
  }
  // (a giant's feet are held where they come down: FootIK lock)
  feet(dt, ground, rootY, active) { if (this.mixer && !this.still) { plantFeet(this, dt, ground, rootY, active && !this.acted && !(this.posture?.k > 0), this.K.legs, this.s, this.s > 2); if (this.heave) this.breathe(dt); this.raise(dt); if (this.posture) applyPosture(this, this.posture); } }
  // a clip played by the fight's own staging rather than by its state (a boss's end and its turning to stone, trial.js),
  // from at seconds in, at rate, blended in over fade; null gives it back to its states
  act(name, { at = 0, rate = 1, fade = 0.25 } = {}) { if (!this.mixer) return; if (!name) { this.acted = false; return; } this.acted = true; this.once = null; this.cued = null; this.move = null; this.cur = null; for (const [n, q] of Object.entries(this.acts)) if (n !== name && q.isRunning()) q.fadeOut(fade); const a = this.play(name, fade); a.reset().fadeIn(fade); a.time = at; a.timeScale = rate; return a; }
  // the shield raised (GUARD), after the feet have put every bone back to the clip: guard (0 or 1) set by creatures.js
  raise(dt) {
    const G = this.K.guard; if (!G || !this.bones) return; this.guardK = (this.guardK || 0) + ((this.guard || 0) - (this.guardK || 0)) * Math.min(1, dt * GUARD_EASE); const k = this.guardK; if (k < 0.01) return;
    for (const [name, ax, a] of G) {
      const b = this.bones[name]; if (!b) continue; _v.set(ax === 'side' ? 1 : 0, ax === 'up' ? 1 : 0, ax === 'fwd' ? 1 : 0).applyQuaternion(this.obj.quaternion);
      b.parent.updateWorldMatrix(true, false); const pq = b.parent.getWorldQuaternion(_q1); b.quaternion.premultiply(_q3.copy(pq).invert().multiply(_q2.setFromAxisAngle(_v, a * k)).multiply(pq));
    }
  }
  // Its feet coming down (a boss's footsteps: creatures.js): each foot's height over the lowest it has lately been, a foot
  // that has lifted a little way (a thirtieth of its height) landing as it comes back to it. Returns where each foot that
  // landed since the last call is in the world. (K.tall: a long body's height for its length)
  footfalls(dt) {
    const F = this.K.feet; if (!F || !this.bones) return null;
    const h = (this.K.h ?? this.K.len * this.K.tall) * this.s, up = 0.03 * h, down = 0.01 * h, out = [];
    this.ff ||= F.map(() => ({ lo: Infinity, up: false }));
    F.forEach((n, i) => { const b = this.bones[n], f = this.ff[i]; if (!b) return; const p = b.getWorldPosition(new THREE.Vector3()), y = p.y - this.obj.position.y;
      f.lo = Math.min(f.lo + dt * up * 0.5, y); const lift = y - f.lo; if (lift > up) f.up = true; else if (f.up && lift < down) { f.up = false; out.push(p); } });
    return out;
  }
  cue(st) { return cueMove(this, BLOWS[this.kind]?.[st], st, this.pace * (this.kind === 'minotaur' ? 1 : SWIFT)); }
  point(name) { return at(this.bones?.[name]); }
  // (glow: a warm light over it, a boss spent and open to blows: trial.js)
  flash(k, glow = 0) { if (this.skin) this.skin.uSkinT.value = performance.now() / 1000 % 1000; for (const m of this.mats) m.emissive?.setRGB(k * 0.6 + glow * 0.42, glow * 0.26, glow * 0.05); }
  dispose() { this.gone = true; this.mixer?.stopAllAction(); free(this.obj); }
}

// A level-0 animal is young one time in four: picked by where it was born, as its looks are (with dice of its own),
// unless the spawner says (young: a sow's piglets and a doe's fawn are young, the mothers and lone hogs and deer grown).
// The body says which it is (body.young). (pick: the fight arena's own choice, src/dev/arena.js: age 0 young, 1 grown, 2
// the biggest, a deer's stag, whatever the level; look, which of the pack's looks)
const YOUNG = 0.25;
// A creature held in one pose of one of its clips (at seconds into it), as one plain geometry: its skin worked out corner by
// corner, no bones, feet on the ground and its own height (KIT h) in metres; for the Labyrinth's stone colossi
// (world/labyrinth.js), and null where the pack's model isn't there
export function poseOf(kind, clip, at = 0) {
  return kitTemplate(kind).then((T) => {
    const root = cloneSkinned(T.root), c = T.clips[clip]; if (c) { const mx = new THREE.AnimationMixer(root), a = mx.clipAction(c); a.play(); mx.setTime(at); } root.updateMatrixWorld(true);
    const pos = [], v = new THREE.Vector3(), box = new THREE.Box3();
    root.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position.count;
      for (let k = 0; k < n; k++) { const i = ix ? ix.getX(k) : k; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); box.expandByPoint(v); } });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).translate(0, -box.min.y, 0); g.computeVertexNormals(); return g;
  }).catch(() => null);
}
export function makeBody(kind, level = 0, x = 0, z = 0, young, size = 1, pace = 1, pick = {}) {
  if (kind === 'chimera') return new ChimeraBody(free);   // (three heads, posed rather than played: chimera.js)
  if (kind === 'minotaur' || kind === 'skeleton') return new KitBody(kind, size, pace);
  if (kind === 'dryadling') return new RigBody('dryadling', 1 + level * 0.1);
  if (kind === 'dryad' || kind === 'giant' || kind === 'skeletonArcher') return new RigBody(kind);
  const ages = AGES[kind] || AGES.rabbit, lv = pick.age ?? clamp(level, 0, 2), small = pick.age !== undefined ? pick.age === 0 : young ?? (lv === 0 && hash21(Math.round(x * 10) + 0.5, Math.round(z * 10) - 0.5) < YOUNG);
  const b = new PackBody(ages[small ? 0 : Math.max(lv, 1)], lv === 2 && kind !== 'deer' && !small ? 1.12 : 1, pick.look);   // (the biggest of the grown ones a little bigger still, but a stag is big enough)
  b.young = small; return b;
}
// A kind's shader programs made before it first comes (a boss's help, while the boss is on its way down): one body made
// out of sight, compiled for the buffer the scene is drawn into and with the scene's lights, each new program linked, and
// then let go, its material kept (KEPT) and the programs with it. Without it the first wave of the Minotaur's dead stalled
// the frame they rose in, some 250 ms.
// (render/ahead.js: asked for, then looked at once the browser has made them, its pictures and shapes sent a little a frame)
export function warmKind(kind, first = true) {
  const b = makeBody(kind); let tries = 0;
  const go = () => {
    if (!b.mats.length) { if (++tries < 150) setTimeout(go, 200); else b.dispose(); return; }   // (its model still loading)
    b.obj.updateMatrixWorld(true); sendAhead(b.obj, { first, then: () => b.dispose() });
  };
  go();
}
// every kind you may meet, once you are in the world, one after another
export function warmKinds() { for (const k of ['deer', 'hog', 'rabbit', 'fox', 'dryad', 'dryadling', 'skeleton', 'skeletonArcher', 'giant']) warmKind(k, false); }
export function preloadBodies() { for (const k of ['calf', 'rabbitCub']) packTemplate(k); rigTemplate('dryad'); rigTemplate('dryadling'); }
