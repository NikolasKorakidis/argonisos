// What walks behind you in the Labyrinth (the tester, 22 Dec: "darker, horror"; the user, 23 Dec: "a Labyrinth that reacts"):
// something breathes in there, and it goes by how you go. It is behind you from the moment you are in: walk or jog and it
// comes along, a corridor back (MID, nearer the deeper you are), its breath in the dark and its hooves under your own
// steps, a step or two too many when you stop. Run and it comes on; stand still and it stands and breathes; sneak and it
// loses you; turn and face it and it draws off. (Before, only a long run brought it near enough to be heard, and nobody
// ever did hear it: the user, 23 Dec, "I don't hear… someone following me".) As it nears the flames bow away from each breath. Let it catch you up
// and every fire sinks, all goes quiet, and it breathes out at your neck, the roof dusting down; and there is nobody there.
//   It is never seen and never does any harm: the Minotaur is in the arena, and it is only his house. It keeps to the way
// you came (the trail of your own steps, so it is never heard through a wall you haven't walked round), DREAD.d metres of
// it back. Only while the maze stands, and not in the arena itself. The sounds: audio/sound.js dread; the flames:
// render/flame.js DRAUGHT. Tests: tests/suites/dread.mjs.
import * as THREE from 'three';
import { labDepth } from '../world/labyrinth.js';
import { DRAUGHT } from '../render/flame.js';
import { burst, dust } from '../render/fx.js';
import { addShake } from '../render/shake.js';
import { camera } from '../render/core.js';

// near: 0 far off to 1 at your neck; d: how many metres back that is; at: where; on: whether it is about at all; caught: how
// many times it has caught you up; rest: seconds left in which it won't come closer than SHY; gone: seconds left of its going
export const DREAD = { near: 0, d: 0, at: new THREE.Vector3(), on: false, caught: 0, rest: 0, gone: 0, hush: 0 };
// (how much nearer it comes in a second, by how you go: a run from nothing brings it on you in some twenty seconds, about
// what a full breath of stamina gives)
const RATE = { run: 1 / 20, come: 1 / 30, go: -1 / 45, still: -1 / 40, sneak: -1 / 12, face: -1 / 8 };
// (START: how near it is as you come in; MID, and as much more at the heart of the maze: where it keeps as you walk; WAIT:
// where it stands while you do)
const START = 0.22, MID = [0.46, 0.14], WAIT = 0.34, FAR = 46, CLOSE = 3, SHY = 0.7, REST = 50, HUSH = 1.7;
const trail = []; let breathT = 6, stepT = 0, over = 0, heartT = 0, gust = 0, side = 1; const _d = new THREE.Vector3(), _p = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function resetDread() { trail.length = 0; Object.assign(DREAD, { near: 0, on: false, rest: 0, gone: 0, hush: 0 }); breathT = 6; over = 0; gust = 0; DRAUGHT.k = 0; }
// the point of your trail d metres back, into DREAD.at
function behind(P, d) {
  let q = P.pos, left = d; for (let i = trail.length - 1; i >= 0; i--) { const p = trail[i], l = p.distanceTo(q); if (l >= left) { DREAD.at.copy(q).lerp(p, left / (l || 1)); return; } left -= l; q = p; } DREAD.at.copy(q);
}
// Every frame (game.js), dt in seconds
export function updateDread(dt, g) {
  const P = g.player, L = g.structures.lab, depth = g.S.still || P.dead || g.trial?.fighting ? 0 : labDepth(L, P.pos);
  if (!(depth > 0.03 && depth < 1)) { if (DREAD.on) resetDread(); return; }
  if (!DREAD.on) DREAD.near = START; DREAD.on = true;
  // (your steps, one every three metres, the last sixty of them; none across a leap no legs could make)
  const last = trail.at(-1); if (last && last.distanceTo(P.pos) > 12) trail.length = 0; if (!last || !trail.length || last.distanceTo(P.pos) > 3) { trail.push(P.pos.clone()); if (trail.length > 60) trail.shift(); }
  const v = Math.hypot(P.hv.x, P.hv.z), run = P.sprinting && v > 3, going = v > 1.5 && !P.sneaking, mid = MID[0] + MID[1] * depth; DREAD.rest = Math.max(0, DREAD.rest - dt); DREAD.gone = Math.max(0, DREAD.gone - dt);
  if (DREAD.hush > 0) { if ((DREAD.hush -= dt) <= 0) breathe(g, P); }
  else {
    let rate = run ? RATE.run * (0.75 + 0.6 * depth) : P.sneaking ? RATE.sneak : v < 0.4 ? (DREAD.near > WAIT ? RATE.still : 0) : DREAD.near < mid ? RATE.come : RATE.go;
    if (!run && DREAD.near > 0.2) { camera.getWorldDirection(_d); _p.subVectors(DREAD.at, P.pos); if ((_d.x * _p.x + _d.z * _p.z) / ((Math.hypot(_d.x, _d.z) * Math.hypot(_p.x, _p.z)) || 1) > 0.6) rate = Math.min(rate, RATE.face); }
    DREAD.near = Math.min(Math.max(0, DREAD.near + rate * dt), DREAD.rest > 0 ? Math.max(SHY, DREAD.near - dt * 0.1) : 1);
    if (DREAD.near >= 1) { DREAD.hush = HUSH; over = 0; }
  }
  const n = DREAD.near; DREAD.d = mix(FAR, CLOSE, Math.pow(n, 0.8)); behind(P, DREAD.d);
  // its breath: now and then, far off; one after another, quicker the nearer
  if (!(DREAD.hush > 0) && (breathT -= dt) <= 0) { breathT = mix(11, 2.4, Math.pow(n, 0.7)) * rnd(0.85, 1.2); g.sound?.('dread', { at: DREAD.at, k: n }); gust = 0.55 * sstep(0.35, 0.95, n); }
  // its hooves, under your own steps; you stop, and there is one more, or two
  if (going && n > 0.28 && !(DREAD.hush > 0)) { over = 1 + (Math.random() < 0.5 ? 1 : 0); if ((stepT -= dt) <= 0) hoof(g, n); }
  else if (over > 0 && !going && !(DREAD.hush > 0)) { if ((stepT -= dt) <= 0) { over--; hoof(g, n); } }
  else if (DREAD.gone > 0 && (stepT -= dt) <= 0) { stepT = 0.85; g.sound?.('dread', { at: DREAD.at, k: 0.9 * DREAD.gone / 5, what: 'hoof' }); }   // (walking off, once it has had its look at you)
  // your own heart, once it is close
  if (n > 0.6 && (heartT -= dt) <= 0) { heartT = mix(1.05, 0.62, (n - 0.6) / 0.4); g.sound?.('dread', { k: (n - 0.6) / 0.4, what: 'heart' }); }
  // the flames: bowed away from it by each breath, and held down while it stands behind you
  gust = Math.max(0, gust - dt * 0.6); const want = DREAD.hush > 0 ? 1 : gust; DRAUGHT.k += (want - DRAUGHT.k) * Math.min(1, dt * (want > DRAUGHT.k ? 5 : 1.6)); if (DRAUGHT.k < 1e-3) DRAUGHT.k = 0;
  const l = Math.hypot(P.pos.x - DREAD.at.x, P.pos.z - DREAD.at.z) || 1; DRAUGHT.x = (P.pos.x - DREAD.at.x) / l; DRAUGHT.z = (P.pos.z - DREAD.at.z) / l;
}
function hoof(g, n) { stepT = mix(0.74, 0.46, n); side = -side; g.sound?.('dread', { at: DREAD.at, k: n, what: 'hoof', side }); }
// at your neck: one great breath, the dust shaken out of the roof, the breath itself hanging in the air behind you as you
// turn, and it is off again, slower than it came
function breathe(g, P) {
  DREAD.caught++; DREAD.near = 0.45; DREAD.rest = REST; DREAD.gone = 5; breathT = 9; stepT = 1.6; over = 0; gust = 1;
  g.sound?.('dread', { at: DREAD.at, k: 1, what: 'neck' }); addShake(0.32);
  _p.copy(DREAD.at).setY(P.pos.y + 1.9); dust(_p, 5, 0x2b2623, 0.3);   // (dark: nothing lights it, and a pale one shone in there)
  for (let i = 0; i < 6; i++) { _p.set(P.pos.x + rnd(-5, 5), P.pos.y + rnd(5, 7), P.pos.z + rnd(-5, 5)); burst(_p, { color: 0x6a6258, n: 5, speed: 0.6, size: 0.05, up: 0, grav: 7, life: 1.5 }); }
}
