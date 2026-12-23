// The Minotaur turned to stone (the player, 19 Dec: "when I reach 50% health I want you to make the Minotaur kneel, and then
// an effect around him, and then he becomes stone. And then you send two skeletons, and when we beat them 4, and then 6, and
// when we beat all the skeletons he becomes back normal, and we keep going as before"). Once in a fight, the moment his own
// health comes down to half, and no blow takes him lower before it (c.floor, creatures.js hurt): what he was doing breaks off,
// he staggers and goes down on one knee, power is drawn in to him out of the ground, and the stone climbs him from his hooves
// up until he is one with the Labyrinth's colossi. As stone nothing hurts him (glance); his dead come for him in WAVES, each
// only once the last is beaten to the last bone; and when the last of them falls light breaks through the stone, it bursts off
// him, and he bellows you back and fights on, enraged, as before.
// Run from Trial.fight, so it goes on behind a menu as the rest of the fight does. All of it is on the creature: c.stone while
// it lasts ({ ph, t, … }), c.stoned once it has begun (so it comes only once), and goes with it (the fight ended, reset, or
// left for the menu: a fight isn't saved, the tribute lies on the altar again).
import * as THREE from 'three';
import { heightAt } from '../world/gen.js';
import { waterAt } from '../world/river.js';
import { stormWallDepth } from '../world/stormwall.js';
import { dust, addShake, punch, cracks } from '../render/fx.js';
import * as FX from '../render/bossblows.js';
import { smooth, clamp } from '../util/math.js';

export const WAVES = [2, 4, 6];
// seconds: the stagger (reel) into the knee going down (kneel, over bend), the power gathering (gather) until he is stone
// (set), the stone's front climbing from creep to set; the breath before the first wave and between them, how far apart those
// of one wave rise; and the breaking out: a breath, the cracks spreading, and how long he takes to get up off his knee
const T = { reel: 0.9, bend: 0.85, gather: 1.5, creep: 2.4, set: 4.6, first: 1.2, breath: 2.2, apart: 0.35, hush: 0.9, crack: 1.7, rise: 0.75 };
const HOLD = [0, 0.34, 0.6, 0.75];   // (how cracked the stone is by the number of waves beaten)
const TALL = 10.5;   // (how high the front climbs, kneeling as he is, in metres: past his horns and its own ragged edge)
// one of his dead that can't come to you: seconds it may stand about far from you without getting anywhere before it is put
// back somewhere it can (moves times; then it's counted as fallen, so the fight can't hang on it)
const LOST = { secs: 9, near: 7, step: 1.5, far: 62, moves: 2 };
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const _v = new THREE.Vector3();

export const stoneDue = (c) => c.type === 'minotaur' && !c.stoned && !c.dead && c.hp <= c.max * 0.5 + 0.5 && c.fall === undefined && !(c.intro > 0);
export function stoneStart(trial, c) {
  const g = trial.g; c.stoned = true; trial.cancelMove(c); trial.unspend(c); trial.calm(); c.rageDue = false; c.next = null; c.hitT = 0; c.poise = 0; c.homing = false; c.ctl = { want: 0, face: c.yaw, dec: 14 };
  c.stone = { ph: 'kneel', t: 0, did: {}, wave: 0, foes: [], due: 0, next: 0, told: false };
  // (what stands of his ordinary help falls with him: the waves are counted from nothing)
  if (!c.far) for (const k of [...g.creatures.list]) if (k.summoned && !k.dead) g.creatures.hurt(k, [[9999, 'force']], null, { sure: true });
  c.body.act?.('GotHit', { rate: 0.75, fade: 0.12 }); g.sound?.('roar', { boss: true, at: c.pos.clone() }); punch(0.5, away(g, c)); addShake(0.35);
}
const away = (g, c) => ({ x: g.player.pos.x - c.pos.x, z: g.player.pos.z - c.pos.z });
const near = (g, c, far = 60) => Math.max(0, 1 - g.player.pos.distanceTo(c.pos) / far);
export const foesLeft = (S) => S.left ?? S.due + S.foes.filter((f) => !f.out).length;

export function stoneStep(trial, c, dt) {
  const S = c.stone, g = trial.g, body = c.body, K = body.skin, Po = body.posture, once = (k) => !S.did[k] && (S.did[k] = true); S.t += dt; const t = S.t;
  if (S.ph === 'kneel') {
    if (t > T.reel && once('bend')) body.act?.('Idle', { fade: 0.5 });
    if (Po) { const k = smooth(T.reel - 0.15, T.reel + T.bend, t); Po.k = k * k * (3 - 2 * k) * 0.4 + k * 0.6; Po.both = 0; Po.bow = 0.5 * k + 0.12 * smooth(T.creep, T.set, t); Po.head = 0.55 * k; Po.arms = 0; Po.topple = 0; Po.sway = 0.03 * Math.sin(t * 2.1) * (1 - smooth(T.creep, T.set - 1, t)); }
    if (t > T.reel + T.bend * 0.8 && once('thump')) { const q = body.point?.('RightLeg') || c.pos.clone(); q.y = c.pos.y; FX.kneeFx(q); g.sound?.('bossFall', { at: q, k: 0.5 }); punch(0.6 * near(g, c), away(g, c)); addShake(0.4 * near(g, c)); cracks(q, { r: 3, life: 8 }); }
    if (t > T.gather) { const k = clamp((t - T.gather) / (T.set - T.gather), 0, 1); if (once('rise')) g.sound?.('stoneRise', { at: c.pos.clone(), dur: T.set - T.gather }); if (t < T.set - 0.35) FX.gatherFx(c, k, dt); addShake(dt * (0.5 + 2.2 * k) * near(g, c)); if (k > 0.35 && once('split')) FX.hotCracks(c.pos, { r: 7, life: 6 }); }
    if (t > T.creep && K) { const u = clamp((t - T.creep) / (T.set - T.creep), 0, 1), y = TALL * (0.1 + 0.9 * u) * Math.min(1, u * 6); K.uStone.value = 1; K.uFeet.value = c.pos.y; K.uFront.value = y; FX.creepFx(c, Math.min(y, 8.5), dt); }
    if (t > T.set) {
      S.ph = 'waves'; S.t = 0; S.next = T.first; S.set = true; if (K) { K.uStone.value = 1; K.uFront.value = 99; } if (Po) Po.sway = 0; S.still = 2;   // (a frame or two more, to stand as it was last posed, and he is held so)
      FX.setStoneFx(c); g.sound?.('stoneSet', { at: c.pos.clone() }); punch(0.6 * near(g, c), away(g, c)); addShake(0.5 * near(g, c));
    }
    bar(trial, c); return;
  }
  if (S.still > 0 && --S.still === 0) body.still = true;
  // (the stone holding him cracks a little further with each wave you beat, so he is seen to be coming out of it)
  if (S.ph === 'waves') { if (!c.far) { S.left = undefined; waves(trial, c, S, dt); } FX.holdFx(c, dt); if (K) K.uCrack.value += ((HOLD[S.wave] ?? HOLD.at(-1)) - K.uCrack.value) * Math.min(1, dt * 1.6); }
  if (S.ph === 'wake') {
    if (S.t > T.hush) { const u = clamp((S.t - T.hush) / T.crack, 0, 1); if (once('crack')) g.sound?.('stoneCrack', { at: c.pos.clone(), dur: T.crack }); if (K) K.uCrack.value = HOLD.at(-1) + (1 - HOLD.at(-1)) * u * u; FX.gatherFx(c, u * 0.5, dt * 0.5); addShake(dt * 2.5 * u * near(g, c)); }
    if (S.t > T.hush + T.crack) { burst(trial, c); return; }
  }
  bar(trial, c);
}
// ---- his dead, a wave at a time
function waves(trial, c, S, dt) {
  const g = trial.g, P = g.player;
  // (you've left the arena: those that were up go back into the ground, and the same wave rises again a breath after you return)
  if (trial.away) { if (S.foes.length || S.due) { for (const f of S.foes) if (!f.out && !f.k.gone && !f.k.dead) { dust(f.k.pos.clone().setY(f.k.pos.y + 0.5), 12, 0x8a7a68, 0.5); g.creatures.remove(f.k); } S.foes = []; S.due = 0; S.up = false; S.t = 0; } S.next = T.breath; return; }
  if (P.dead) return;
  if (!S.up) { if (S.t < S.next) return; S.up = true; S.foes = []; S.due = WAVES[S.wave]; S.gap = 0;
    waveSaid(trial, S.wave); if (g.net?.on) g.net.tellAll('say', { k: 'wave', n: S.wave }); S.waves = (S.waves || 0) + 1; }
  if (S.due > 0 && (S.gap -= dt) <= 0) { S.gap = T.apart; const at = place(trial, c, S); S.due--; const k = g.creatures.spawn(c.T.helpers, at.x, at.z, { summoned: true, aware: true, level: 0 }); k.state = 'chase'; S.foes.push({ k, at, p: k.pos.clone(), idle: 0, moved: 0, out: false }); rise(k.pos); }
  for (const f of S.foes) { if (f.out) continue; const k = f.k; if (k.dead || k.gone) { f.out = true; continue; } lost(trial, c, S, f, dt); }
  if (S.due <= 0 && S.foes.every((f) => f.out)) { S.wave++; FX.crackFx(c); g.sound?.('stoneClang', { at: c.pos.clone().setY(c.pos.y + 4) }); S.up = false; S.t = 0; S.next = T.breath; S.foes = []; if (S.wave >= WAVES.length) { S.ph = 'wake'; S.did = {}; } }
}
export function waveSaid(trial, w) { const n = COUNT[WAVES[w]]; if (n) trial.g.hud.region(w === 0 ? 'The Minotaur is stone' : w === WAVES.length - 1 ? 'The last of his dead rise' : 'His dead rise again', w === 0 ? `No blow can hurt him. ${n} of his dead rise to guard him` : `${n} of them`); }
const rise = (p) => { dust(p.clone().setY(p.y + 0.5), 14, 0x8a7a68, 0.5); FX.riseFx(p.clone()); };
// (one that isn't getting to you: standing about far from you, carried off, fallen under the world)
function lost(trial, c, S, f, dt) {
  const g = trial.g, k = f.k, d = k.pos.distanceTo(g.player.pos); if (g.creatures.hold) return;
  if (d < LOST.near || k.rise > 0 || k.pos.distanceTo(f.p) > LOST.step) { f.idle = 0; f.p.copy(k.pos); if (d < LOST.far && k.pos.y > c.pos.y - 25) return; }
  f.idle += dt; const gone = d >= LOST.far || k.pos.y <= c.pos.y - 25; if (f.idle < (gone ? 1.5 : LOST.secs)) return;
  f.idle = 0; if (++f.moved > LOST.moves) { f.out = true; g.creatures.remove(k); return; }
  const at = place(trial, c, S); dust(k.pos.clone().setY(k.pos.y + 0.5), 10, 0x8a7a68, 0.5); k.pos.set(at.x, g.creatures.groundAt(at.x, at.z, c.pos.y + 3), at.z); k.rise = 1.5; k.state = 'chase'; k.nav = null; k.route = null; k.stuck = 0; f.p.copy(k.pos); rise(k.pos);
}
// where one of them rises: round the stone (or round you, if you're fighting well away from it), where a man's body fits and can
// walk to you (nav.js), not beside you nor against another; the best there is of a few tries
const way = { pts: [], n: 0 };
export function place(trial, c, S) {
  const g = trial.g, P = g.player.pos, G = g.creatures.nav.man, ok = G.ok && G.cell(P.x, P.z) >= 0, m = Math.hypot(P.x - c.pos.x, P.z - c.pos.z) > 26 ? P : c.pos; let best = null, bs = -1;
  for (let i = 0; i < 48; i++) {
    const a = Math.random() * 6.283, r = 7.5 + Math.random() * (7 + i * 0.12); let x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, s = 1;
    if (ok) { const q = G.cell(x, z); if (q < 0) continue; const e = G.block[q] < 2 ? q : G.free(x, z); if (e < 0) continue; x = G.cx(e); z = G.cz(e); }
    const h = heightAt(x, z); if (h < 1 || waterAt(x, z) > h - 0.3 || stormWallDepth(x, z) > 0) continue;
    const dp = Math.hypot(x - P.x, z - P.z); if (dp > 6.5) s += 2; if (Math.hypot(x - c.pos.x, z - c.pos.z) > c.T.r + 2) s += 1; if (S.foes.every((f) => f.out || Math.hypot(f.k.pos.x - x, f.k.pos.z - z) > 2.2)) s += 1;
    if (s <= bs) continue; if (ok && G.path(x, z, P.x, P.z, way)) s += 4; if (s > bs) { bs = s; best = { x, z }; } if (s >= (ok ? 9 : 5)) break;
  }
  return best || { x: c.pos.x + 6, z: c.pos.z };
}
// ---- the last of them down: the stone bursts off him, and he bellows you back (a shove, never a stun) and comes on
function burst(trial, c) {
  const g = trial.g, K = c.body.skin; c.stone = null; c.body.still = false; c.body.act?.(null); c.unbend = 0; c.floor = 0; c.atkCd = 1; c.rest = 0; trial.helperT = 30;
  if (K) { K.uStone.value = 0; K.uFront.value = 0; K.uCrack.value = 1; }
  FX.shatterFx(c); g.sound?.('stoneBurst', { at: c.pos.clone() }); punch(0.9 * near(g, c), away(g, c)); addShake(0.8 * near(g, c)); g.flashSky?.(0.25);
  g.hud.region('The Minotaur breaks free', 'His blows come faster and harder'); if (c.far) { trial.barName(); return; } trial.enrage(c, true); c.state = 'chase';
  c.move = { k: 'roar', ph: 0, bellow: true, enrage: true, ...trial.timed(c, 'roar', 1.3) }; trial.barName();
}
export const stoneOver = (trial, c) => burst(trial, c);   // (a friend's computer says he is out of the stone: trial.js follow)
// getting up off his knee, over the first of the bellow, and the light in the cracks dying (each frame, once the stone is off)
export function stoneAfter(c, dt) {
  if (c.unbend === undefined) return; c.unbend += dt; const k = 1 - smooth(0, T.rise, c.unbend), P = c.body.posture, K = c.body.skin;
  if (P) { P.k = k; P.bow = 0.6 * k; P.head = 0.55 * k; } if (K) K.uCrack.value = Math.max(0, 1 - c.unbend / 1.3); if (c.unbend > 1.35) c.unbend = undefined;
}
// all of it let go at once (killed by the dev tools as he stands there, the fight ended)
export function stoneEnd(c) { if (!c) return; c.stone = null; c.floor = 0; c.unbend = undefined; const B = c.body, K = B.skin, P = B.posture; B.still = false; B.act?.(null); if (K) K.uStone.value = K.uFront.value = K.uCrack.value = 0; if (P) Object.assign(P, { k: 0, both: 0, bow: 0, head: 0, topple: 0, arms: 0, sway: 0 }); }
// a blow on the stone: a clang, chips and sparks thrown back off it, and (once) a word that it does nothing
export function glance(g, c, from) {
  const S = c.stone; if (!S || !from) return; const d = _v.set(from.x - c.pos.x, 0, from.z - c.pos.z), l = d.length() || 1; d.divideScalar(l); const y = from.y > c.pos.y + 2 ? Math.min(from.y, c.pos.y + c.T.h * 0.7) : from.y + 1.3;
  const p = new THREE.Vector3(c.pos.x + d.x * Math.min(l, c.T.r * 0.85), y, c.pos.z + d.z * Math.min(l, c.T.r * 0.85)); if (S.set) { FX.clangFx(p, d); g.sound?.('stoneClang', { at: p }); } S.glanced = (S.glanced || 0) + 1;
  if (!S.told && S.set) { S.told = true; g.hud.toast('Your blow glances off the stone. He will not wake until <b>his dead are beaten</b>.'); }
}
// his bar: grey and held where it is, and how many of his dead still stand
function bar(trial, c) { const S = c.stone, n = S?.up ? foesLeft(S) : 0; if (S && (trial.barStone !== n || !trial.bar.classList.contains('stone'))) { trial.barStone = n; trial.barName(); } }
