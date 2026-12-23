// A boss's end (trial.js), and what it leaves. The player, 19 Dec: "a little bit more epic and a little bit more slower. I
// wanted the Minotaur to fall, not in slow motion, but a little bit more dynamically. And then he falls down, and then
// there's an explosion, like a sonic boom. And then the sound is altering and the thing is going a little bit gray while the
// striking lights, and then he becomes yellow for a few seconds, and then he starts to disintegrate". So, in the seconds of
// TIMES from the killing blow: he reels back (steps), a knee gives (knee), he tries to rise (up) and can't, both knees come
// down (both), he sways and topples like a tower (topple) until the ground stops him (down); a breath of silence; the boom;
// the world grey and muffled while Zeus's bolts strike him where he lies; the last of them (last) turns him to gold, light
// pouring from the cracks in him; he holds so, and goes to light from where it struck him (go: bossfx.js dissolve), the last
// pulse of it sending what's left up into the sky. The Chimera keeps its own fall (its clip) and shares the rest, shorter.
// What he leaves lies where he fell, under the light the altars have (beacon.js), until every bit of it is picked up: decided
// at the kill and in the save from then on (st.spoils), so a game left in the middle of all this loses nothing; laid on the
// ground when the light has cleared, kept there as dropped things are (pickups.js: no timer takes them), marked as his
// (extra.lit), so the light is there again after a reload.
import * as THREE from 'three';
import { burst, addShake, punch, slowMo, spark, ring, cracks } from '../render/fx.js';
import { dissolve, readyBits, dissolving, cleared, endBits, boom, drain, haloAt, flare } from '../render/bossfx.js';
import { beacon, moveBeacon } from '../render/beacon.js';
import { camera } from '../render/core.js';
import { askLight } from '../render/lights.js';
import * as FX from '../render/bossblows.js';
import { strike } from '../world/lightning.js';
import { angDiff, smooth, clamp } from '../util/math.js';
import { Ascend, abilityCard } from './ascend.js';

const rr = (a, b) => a + Math.random() * (b - a);
export const TIMES = {
  minotaur: { steps: [0.5, 1.05], knee: 1.75, up: 2.1, both: 3.45, topple: 4.15, down: 5.0, boom: 5.75, reach: 75, bolts: [6.45, 6.95, 7.3], last: 8.1, go: 11.2, spread: 2.6, head: 'Head', hurt: ['Spine2', 'Hips', 'RightHand'] },
  chimera: { down: 3.2, still: 5.2, boom: 5.7, reach: 85, bolts: [6.4, 6.9], last: 7.6, go: 10, spread: 3, head: 'head', hurt: ['spine3', 'neck'] },
};
const LEAD = 0.3;   // (how long before a bolt lands its strike begins: the cloud flickering, the leader coming down, lightning.js)
const LIFT = 1.2;   // (how long after his body starts to go you are lifted up)
const back = (u) => 1 - (1 - u) ** 2;

export function startEnd(trial, c, told) {
  const g = trial.g, staged = c.type === 'minotaur' && !!c.body.posture && !!c.body.mixer, E = { c, t: 0, did: {}, T: TIMES[c.type] || TIMES.chimera, staged, p0: c.pos.clone(), yaw0: c.yaw };
  if (staged) {
    c.staged = true; c.body.act('GotHit', { rate: 0.7, fade: 0.1 });
    // which way he'll fall: ahead of him, or turning as he reels to where there's room for all of him, and not on you if that can be helped
    const P = g.player.pos; let best = c.yaw, bs = -1e9; for (const o of [0, 0.5, -0.5, 1, -1]) { const a = c.yaw + o, s = Math.min(10, g.creatures.clearTo(c, a, 10)) - Math.abs(o) * 1.5, d = Math.hypot(P.x - c.pos.x, P.z - c.pos.z), under = d < 11 && Math.abs(angDiff(Math.atan2(P.x - c.pos.x, P.z - c.pos.z), a)) < 0.45 ? 4 : 0; if (s - under > bs) { bs = s - under; best = a; } }
    E.yaw = best; E.back = Math.min(2.2, Math.max(0, g.creatures.clearTo(c, c.yaw + Math.PI, 4) - c.T.r));
  } else E.yaw = c.yaw;
  if (Array.isArray(told?.e) && told.e.every(Number.isFinite)) { E.yaw = told.e[0]; E.back = told.e[1]; }   // (it falls the way it does for the friend whose it was)
  return E;
}
// the fall's own motion (the Minotaur's): where he stands, which way he faces and how he is bent, at t seconds in
function fall(trial, E) {
  const g = trial.g, { c, t, T } = E, Po = c.body.posture, f = (a, b) => smooth(a, b, t);
  // two staggering steps back, each a lurch that stops, turning as he goes
  const st = 0.55 * back(clamp((t - 0.15) / (T.steps[0] - 0.1), 0, 1)) + 0.45 * back(clamp((t - T.steps[0] - 0.15) / (T.steps[1] - T.steps[0] - 0.1), 0, 1));
  c.pos.x = E.p0.x - Math.sin(E.yaw0) * E.back * st; c.pos.z = E.p0.z - Math.cos(E.yaw0) * E.back * st; c.pos.y = g.creatures.groundAt(c.pos.x, c.pos.z, E.p0.y + 1);
  c.yaw = E.yaw0 + angDiff(E.yaw, E.yaw0) * f(0.2, T.knee); c.body.obj.rotation.y = c.yaw;
  if (t > T.steps[1] + 0.1 && !E.did.idle) { E.did.idle = true; c.body.act('Idle', { rate: 0.6, fade: 0.55 }); }
  const down1 = clamp((t - T.steps[1] - 0.1) / (T.knee - T.steps[1] - 0.1), 0, 1) ** 1.6, rise = f(T.up, T.up + 0.75) * (1 - clamp((t - T.up - 0.8) / (T.both - T.up - 0.8), 0, 1) ** 2);
  Po.k = Math.min(1, down1) * (1 - 0.42 * rise); Po.both = clamp((t - T.up - 0.85) / (T.both - T.up - 0.85), 0, 1) ** 1.5;
  // (his head coming up as he fights to stand, then sinking; his whole height swaying over his knees; then over he goes, slowly
  // at first and then all at once, the arms coming up before him too late; a short heave as the ground stops him, and still)
  const tip = clamp((t - T.topple) / (T.down - T.topple), 0, 1), after = Math.max(0, t - T.down);
  Po.bow = 0.5 * down1 - 0.42 * rise + 0.12 * Po.both - 0.28 * tip; Po.head = 0.55 * down1 - 0.75 * rise + 0.35 * f(T.both, T.topple) * (1 - tip) - 0.25 * tip;
  Po.sway = (0.035 * Math.sin((t - T.both) * 4.2) * f(T.both, T.both + 0.2) + 0.03 * Math.sin(t * 9) * rise) * (1 - tip);
  Po.topple = 1.5 * tip ** 2.6 - (after > 0 ? 0.07 * Math.exp(-after * 7) * Math.abs(Math.sin(after * 9)) : 0); Po.arms = 0.9 * smooth(0.25, 0.8, tip);
}

export function stepEnd(trial, E, dt) {
  const g = trial.g, { c, T } = E, P = g.player, K = c.body.skin; E.t += dt; const t = E.t, once = (k, when) => t >= when && !E.did[k] && (E.did[k] = true);
  if (c.gone && !E.did.go) { release(trial, E); return; }   // (its body taken away first: a test clearing the arena)
  const near = (p, far = 70) => Math.max(0, 1 - P.pos.distanceTo(p) / far), jolt = (p, k) => { punch(k * (0.4 + 0.6 * near(p)), { x: P.pos.x - p.x, z: P.pos.z - p.z }); addShake(k * near(p)); }, part = (n, up = 0.3) => c.body.point?.(n) || c.pos.clone().setY(c.pos.y + c.T.h * up);
  if (E.staged && !E.did.still) fall(trial, E);
  if (E.staged) {
    T.steps.forEach((s, i) => { if (once('step' + i, s)) { const q = part(i ? 'RightFoot' : 'LeftFoot', 0); q.y = c.pos.y; FX.stepFx(q, 3); g.sound?.('giantStep', { at: q, k: 1.3 }); jolt(q, 0.3); } });
    if (once('knee', T.knee)) { const q = part('RightLeg', 0); q.y = c.pos.y; FX.kneeFx(q); g.sound?.('bossFall', { at: q, k: 0.5 }); jolt(q, 0.55); cracks(q, { r: 3, life: 14 }); }
    if (once('pant', T.up)) g.sound?.('pant', { at: part('Head') });
    if (once('both', T.both)) { const q = c.pos.clone(); FX.kneeFx(q, 1.5); g.sound?.('bossFall', { at: q, k: 0.7 }); jolt(q, 0.7); cracks(q, { r: 4.5, life: 14 }); }
  }
  if (once('down', T.down)) {
    const a = c.pos.clone(), b = part(T.head); b.y = c.pos.y; E.down = a.clone().lerp(b, 0.55); g.sound?.('bossFall', { at: E.down, k: 1.25 }); jolt(E.down, 1); g.flashSky?.(0.12);
    FX.crashDownFx(a, b); cracks(E.down, { r: c.type === 'chimera' ? 12 : 9, life: 22 });
    g.hud.region(`${trial.bossName(c.type)} has fallen`, 'Take its head to Zeus at the Ancient Temple');
  }
  // (he lies still now: held as he is, and the bits he'll go into worked out a little each frame, in time for it)
  if (once('still', T.still ?? T.down + (E.staged ? 0.6 : 0.45))) { c.body.still = true; E.at = part(T.head); readyBits(c.body.obj, E.at, 26000); }
  if (once('boom', T.boom)) {
    const p = E.down.clone().setY(c.pos.y + 0.5); boom(p, { reach: T.reach, secs: 1.5 }); FX.boomFx(p, T.reach * 0.8, 1.5); g.sound?.('sonicBoom', { at: p }); g.flashSky?.(0.45); flare(p.clone().setY(p.y + 2), 16, 0.8, 0.4); jolt(p, 1); addShake(0.6); ring(p, { reach: T.reach * 0.7, time: 1.2, k: 0.32 }); slowMo(0.12, 0.4);
    drain(0.88, 2.2); g.sound?.('hush', { secs: T.last - T.boom + 0.2 });
    // (you're rocked back by it, no more: you keep your feet and the reins)
    const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z), k = Math.max(0, 1 - d / 30); if (k > 0 && !P.dead) P.hv.addScaledVector(new THREE.Vector3(P.pos.x - p.x, 0, P.pos.z - p.z).normalize(), 5 * k);
  }
  const bolt = (p, when, big, kind) => strike({ at: p.clone().add(new THREE.Vector3(rr(-22, 22), 190, rr(-22, 22))), ground: p, light: big, big, kind, hit: Math.max(0.02, when - t), impact: false });
  T.bolts.forEach((s, i) => {
    if (once('sky' + i, s - LEAD)) { (E.hits ||= [])[i] = part(T.hurt[i % T.hurt.length]); bolt(E.hits[i], s, 1.5, 'boss'); }
    if (once('bolt' + i, s)) { const p = E.hits[i]; spark(p, 26); FX.boltFx(p.clone().setY(c.pos.y + 0.1), 0.7, true); g.sound?.('boltHit', { at: p }); jolt(p, 0.6); E.crack = 0.12 + 0.12 * i; }
  });
  if (once('sky', T.last - LEAD)) { E.at ||= part(T.head); bolt(E.at, T.last, 2, 'zeus'); }
  if (once('bolt', T.last)) {
    g.sound?.('bossEnd', { at: E.at }); g.flashSky?.(0.55); addShake(1); punch(1, { x: P.pos.x - c.pos.x, z: P.pos.z - c.pos.z }); slowMo(0.3, 0.5); spark(E.at, 40); flare(E.at, 14, 0.9, 0.7);
    ring(c.pos.clone(), { reach: c.type === 'chimera' ? 40 : 32, time: 1.1, k: 1 }); cracks(E.at.clone().setY(c.pos.y), { r: 6, life: 14 }); FX.boltFx(E.at.clone().setY(c.pos.y + 0.1), 1.2, true); drain(0, 1.1); g.sound?.('goldRise', { at: E.at, dur: T.go - T.last });
  }
  // gold: it floods over him from the blow, and the light in him finds its way out, brighter and brighter until it has him
  if (K && t > T.boom) {
    const u = clamp((t - T.last) / (T.go - T.last), 0, 1), on = smooth(0, 0.16, u), over = E.did.go ? 1 : u;
    K.uGold.value = on; K.uCrack.value = t < T.last ? (E.crack || 0) : 0.4 * on + 0.6 * smooth(0.15, 1, over);
    if (u > 0 && !E.did.go) { const soft = 1, mid = E.down, beat = 0.88 + 0.12 * Math.sin(t * 5.2); FX.goldFx(c.pos.clone().setY(c.pos.y + 0.6), E.at, on * (0.35 + 0.65 * u), dt); haloAt(mid.clone().setY(c.pos.y + 2.2), (c.type === 'chimera' ? 15 : 11) * (0.8 + 0.35 * u), (0.16 + 0.34 * u * u) * on * beat * soft); askLight(mid.clone().setY(c.pos.y + 4), (26 + 60 * u) * on * beat, 34, 0xffb850, undefined, false); }
  }
  if (once('go', T.go)) { E.bits = dissolve(c.body.obj, E.at, { spread: T.spread, ground: c.pos.y, skin: K }); g.sound?.('lightGo', { at: E.down, dur: T.spread + 2.8 }); flare(E.at, 12, 0.5, 0.6); }
  if (E.did.go && once('gone', T.go + T.spread + 0.75)) { c.body.obj.visible = false; c.ashen = true; }
  // (the light doesn't go to the sky but into you, and with it his power: ascend.js. If you can't be taken up now, dead or in
  // the water, it goes as light goes and you are told of it all the same)
  if (E.did.go && !E.asc && t > T.go + LIFT) {
    if (Ascend.can(g)) g.acts.cine = E.asc = new Ascend(g, { power: trial.powerOf(c.type), onBurst: () => { E.took = true; trial.drawPower(); } });
    else if (t > T.go + T.spread + 1.4) { E.asc = { done: true }; E.took = true; trial.drawPower(); abilityCard(trial.powerOf(c.type)); }
  }
  if (E.asc?.done) E.took = true;
  if (E.took && (E.asc.safe !== undefined || cleared())) release(trial, E, true);
  if (E.released && E.asc?.done && !dissolving()) trial.dying = null;
}
// what he leaves is there to be taken
function release(trial, E, lit) { if (E.released) return; E.released = true; drain(0, 2); if (E.c.far) left(trial, E, lit); else lay(trial, lit); if (!lit) trial.dying = null; }
// (a friend's computer lays it, where he fell for them: here it is only told of)
function left(trial, E, lit) { if (lit) trial.g.hud.toast(`What ${E.c.type === 'chimera' ? 'the Chimera' : 'the Minotaur'} leaves lies <b>under the light</b>. Take it.`); }
// let go of it all at once (the arena's reset, src/dev/arena.js)
export function dropEnd(trial) { const A = trial.dying?.asc; if (A?.end) { A.did.card = true; trial.g.acts.endCine(); } trial.dying = null; delete trial.st.spoils; endBits(); drain(0, 9); for (const L of LIGHTS) { L.b.visible = false; L.k = 0; } }

// ---- what he leaves
// decided at the kill: how many of each (as creatures.js vanish does), and where: where he'll lie, or the nearest place to it a
// man can stand and you can walk to (nav.js, its grids still those of the fight)
export function decide(trial, c, E) {
  const g = trial.g, P = g.player.pos, N = g.creatures.nav.man, len = c.type === 'minotaur' ? 4.5 : 0, at = { x: E.p0.x + Math.sin(E.yaw) * (len - (E.back || 0)), z: E.p0.z + Math.cos(E.yaw) * (len - (E.back || 0)) }, out = { pts: [], n: 0 };
  if (N.ok && N.cell(at.x, at.z) >= 0) {
    let best = null; for (let r = 0; r < 14 && !best; r += 1) for (let i = 0; i < (r ? 12 : 1) && !best; i++) { const a = (i / 12) * 6.283 + r, q = N.cell(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r); if (q < 0 || N.block[q] !== 0) continue; const x = N.cx(q), z = N.cz(q); if (N.cell(P.x, P.z) < 0 || N.path(P.x, P.z, x, z, out)) best = { x, z }; }
    if (best) Object.assign(at, best);
  }
  const ri = (a, b) => Math.floor(rr(a, b + 1)), items = []; for (const [id, a, b, ch] of c.T.drops) if (Math.random() < ch) items.push([id, Math.round(ri(a, b) * (1 + 0.25 * c.level))]); c.dropped = new Set(c.T.drops.map(([id]) => id));   // (so his body, going, leaves nothing more: creatures.js vanish)
  trial.st.spoils = { kind: c.type, x: at.x, y: c.pos.y, z: at.z, items, ...(g.net?.on ? { by: g.net.pid } : {}) };
}
export function lay(trial, shown = false) {
  const g = trial.g, S = trial.st.spoils; if (!S) return; delete trial.st.spoils;
  const head = S.items.findIndex(([id]) => id.endsWith('Head')), list = head > 0 ? [S.items[head], ...S.items.filter((_, i) => i !== head)] : S.items, a0 = Math.random() * 6.283, q = new THREE.Vector3();
  list.forEach(([id, n], i) => { const a = a0 + i * 2.4, r = i ? 1.25 : 0; q.set(S.x + Math.cos(a) * r, S.y, S.z + Math.sin(a) * r); g.colliders?.resolve(q, 0.4, S.y); g.pickups.drop(id, n, q.x, q.z, { auto: true, lit: S.kind }, S.y + 1.2); });
  if (shown) { const p = new THREE.Vector3(S.x, g.creatures.groundAt(S.x, S.z, S.y + 1), S.z); burst(p.clone().setY(p.y + 0.6), { color: 0xffe08a, n: 34, speed: 3, size: 0.06, grav: -1.5, life: 1.8, glow: true }); g.sound?.('reveal'); g.hud.toast(`What ${S.kind === 'chimera' ? 'the Chimera' : 'the Minotaur'} leaves lies <b>under the light</b>. Take it.`); }
}
// the light over it, for as long as any of it lies there: one for each boss, made at load and kept (render/over.js)
const LIGHTS = ['minotaur', 'chimera'].map((kind) => ({ kind, b: beacon(new THREE.Vector3(), 0, { lift: 0.4, foot: 0.1 }), k: 0, n: 0, at: new THREE.Vector3() }));
let lookT = 0, clock = 0;
export function lootLights(trial, dt) {
  const g = trial.g; clock += dt; const look = (lookT -= dt) <= 0; if (look) lookT = 0.25;
  if (trial.st.spoils && !trial.dying && !trial.boss && (!g.net?.on || g.net.lays(trial.st.spoils.by))) lay(trial);   // (a game left before it was laid down: there as it's taken up again)
  for (const L of LIGHTS) {
    if (look) { let n = 0, x = 0, y = 0, z = 0; for (const d of g.pickups.drops) if (d.extra?.lit === L.kind) { n++; x += d.x; y += d.y; z += d.z; } L.n = n; if (n) { L.at.set(x / n, y / n, z / n); if (L.k < 0.01) L.b.position.copy(L.at); } }
    L.k += ((L.n ? 1 : 0) - L.k) * Math.min(1, dt * 2); if (!L.n && L.k < 0.01) { L.b.visible = false; L.k = 0; continue; }
    const far = L.b.position.distanceTo(camera.position) > 900; L.b.visible = !far; if (far) continue;
    L.b.position.lerp(L.at, Math.min(1, dt * 3)); L.b.userData.k = L.k; moveBeacon(L.b, clock, camera.position); askLight(L.b.position.clone().setY(L.b.position.y + 2), 14 * L.k, 12, 0xffc860);
  }
}
export const lootLight = (kind) => LIGHTS.find((L) => L.kind === kind);   // (for the tests)
