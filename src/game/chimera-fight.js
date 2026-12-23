// The Chimera's fight (the user, 20 Dec: "now it's impossible to beat", "a little bit more realistic fight"; and after it,
// "since we have a monster with 3 body parts, it would be awesome if it has 3 fighting phases"), Valheim's way: three
// heads, each with blows you can read and answer, each a phase of its own. trial.js bossThink hands the beast over to
// chimeraThink each frame and the bosses' shared part (its coming, its leash, its going home, the storm, its help) stays there.
//   1 the lion   (to PHASES[0] of its health) fast and close: a bite, both claws, its whole weight thrown down on whoever is
//                under its chest, a pounce and a charge; the goat asleep, the serpent only guarding its back (a stab at
//                where you stood that leaves its fangs in the ground, the tail swept round low). Its answer: let it charge into
//                a rock and it is stunned, its head down within your reach. Then the lion is beaten: its head drops and hangs
//                for the rest of the fight, and the beast curls up and burns (burn: nothing hurts it) while the fire comes up
//                out of the ground in waves, a ring running out over the floor (rings) that only a rock shelters you from
//   2 the goat   (to PHASES[1]) awake with a scream, the sky red (render/mood.js): fire swept along the ground (stand behind a
//                rock, in under it, or beyond its reach), and gobs of it that leave the ground burning. The fire cracks a rock
//                and breaks it at its second (world/lair.js: three never break). Its answer: an arrow in the goat's throat as it
//                fills with fire, and it chokes on it (Bellerophon's lead). Then the fire bursts inside it and the beast falls,
//                and for a few seconds all is silent, as if it were over (fall)
//   3 the serpent (to the end) the tail stirs and rises out of the body, grown huge, the sky gone a sickly green: it strikes
//                from on high, flings venom that lies on the ground, sweeps its length round low; behind a rock it loses you
//                and searches, its head coming round the stone. Its answer: you can hurt the body, but little; stand before
//                it and roll clear at the last moment, and the serpent's fangs go into its own body (three bites kill it)
// Every move (chimera-moves.js has its timing and its pose) gathers where you can see it, stops turning after you a moment
// before it lands (lock), hits only where the body goes (ZONE: the same shapes hurt you, warn the tests and stop at a
// rock), and leaves it open after. Three or four big ones and it is worn out (tired) a few seconds.
// Numbers: docs/plans/balance.md; tests: tests/suites/chimera.mjs; the bot that plays it: tests/bot/chimera.mjs.
import * as THREE from 'three';
import { MOVES, POUNCE, track } from '../creatures/chimera-moves.js';
import { addShake, cracks, dust, mark, punch, ring } from '../render/fx.js';
import * as FX from '../render/bossblows.js';
import * as CF from '../render/chimerafx.js';
import { askLight } from '../render/lights.js';
import { stepMood, wantMood } from '../render/mood.js';
import { MUSIC } from '../audio/music.js';
import { angDiff, clamp, lerp, rr } from '../util/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FOOT = { pos: V(), dmgK: 1, T: {}, body: {} };   // (FOOT: what burns you when nothing strikes you: a pool, a flame)
export const PHASES = [0.7, 0.35];
// Each move: dmg (before armour), turn how fast it may turn after you while it gathers (rad/s), cd seconds before it makes it
// again, big if it tires it. Distances in metres from its middle.
export const FIGHT = {
  bite: { dmg: [56, 64, 'pierce'], turn: 0.5, cd: [3, 5], at: 9.4, r: 2.6 },
  claws: { dmg: [42, 50, 'slash'], turn: 0.6, cd: [5, 8], reach: 10.1, arc: [-1.15, 0.5] },
  crush: { dmg: [48, 56, 'blunt'], turn: 0.4, cd: [5, 8], at: 5.2, r: 6.8, big: true },
  pounce: { dmg: [60, 68, 'slash'], edge: [24, 30, 'blunt'], turn: 0.9, cd: [11, 15], r: 4.6, wave: 9, near: 14, far: 27, big: true },
  charge: { dmg: [56, 64, 'blunt'], turn: 0.9, cd: [12, 16], top: 12.5, acc: 15, steer: 0.15, wide: 2.8, far: 34, big: true },
  sting: { dmg: [50, 58, 'pierce'], turn: 0.25, cd: [4, 6], r: 1.7, far: 15.5, venom: 5 },
  sweep: { dmg: [40, 48, 'blunt'], turn: 0, cd: [6, 9], far: 14.5 },
  breath: { dmg: [14, 18, 'fire'], tick: 0.15, turn: 0.3, cd: [11, 15], near: 7, far: 25, half: 0.17, swing: 0.95, big: true, crack: 0.35 },
  gobs: { dmg: [26, 32, 'fire'], turn: 0.6, cd: [11, 15], r: 2.6, big: true },
  rain: { dmg: [26, 32, 'fire'], cd: [17, 23], r: 2.3, n: 9, every: 0.24, T: 1.4, life: 3.5, big: true },   // (fire spat at the sky, falling about you: n of them, each on the ground T seconds after its light shows there)
  // the serpent's, in the last phase: its strike (r round where it lands; self: the share of its health a bite in its own body
  // takes, side how close to the body's flank it must land for that; twice: how often, once it is half beaten, it strikes again at once), its venom (life: how long a pool of it lies), its lash
  strike: { dmg: [44, 52, 'pierce'], turn: 0.5, cd: [4.2, 6], r: 2.5, venom: 2, self: 0.12, side: 2.5, twice: 0.5 },
  spray: { dmg: [16, 22, 'pierce'], turn: 0.6, cd: [8, 11], r: 2.4, life: 22, most: 12 },
  lash: { dmg: [38, 46, 'blunt'], turn: 0, cd: [8, 11], far: 17.2 },
  roar: { push: 10, r: 11 }, rest: [[1.5, 2.4], [0.9, 1.5], [1, 1.8]], tired: { after: [3, 4], secs: [5, 5, 4.5] }, down: { lie: 5 }, out: { goat: 24, snake: 22 },
  wound: { lion: 260, snake: 150, goat: 130, throat: 7 }, choke: [120, 260], pool: { r: 2.4, life: 6, dmg: [9, 12, 'fire'], every: 0.5, most: 7 }, vent: { warn: 1.7, burn: 2.2, r: 2.5, dmg: [18, 22, 'fire'] },
  // the lion beaten (burn): the waves of fire, when each is called (seconds into it), how long its origin glows first, how fast its
  // front runs out (m/s) from where to where, how deep it is, what it does; then the goat wakes (end)
  burn: { waves: [1.6, 5.4, 9.2], warn: 1.9, speed: 15, from: 3, far: 46, w: 1.6, dmg: [34, 40, 'fire'], end: 12.6 },
  // the goat fallen (fall): the beast down by 1.6 s, the music gone by still, the tail's first twitch, the serpent rising, and the fight on again (on)
  fall: { down: 1.6, still: 2.4, twitch: 5.2, rise: 6.8, on: 11, grow: 2.3 },
  body3: 0.5, stuck3: 1.4,   // (in the last phase: what a blow on its body counts for, and one on the serpent's head while its fangs are fast)
};
const SOLID = (k) => !k.low && k.ref?.sp === undefined;   // (what stops a giant: trial.js)
const SNOUT = 6.3;   // (the serpent's head in the last phase, from its neck to its nose, metres)
const TRUNK = 3.3;   // (how far from the middle of the lion's body that head must lie to lie on the ground: any nearer, and the body pushes it up off it)
const near = (P, p, far = 45) => Math.max(0, 1 - P.pos.distanceTo(p) / far);
// where a point lies from a beast: f ahead of it, s to its left, D how far, a which way (0 ahead, + to its left)
const from = (o, yaw, x, z) => { const dx = x - o.x, dz = z - o.z, f = dx * Math.sin(yaw) + dz * Math.cos(yaw), s = dx * Math.cos(yaw) - dz * Math.sin(yaw); return { f, s, D: Math.hypot(dx, dz), a: Math.atan2(s, f) }; };
const root = (c) => V(c.pos.x - Math.sin(c.yaw) * 4, c.pos.y, c.pos.z - Math.cos(c.yaw) * 4);   // (where the tail springs from)
// how far (x, z) is from the body's spine as it lies, front to back (T.body)
const offBody = (c, x, z) => { const q = from(c.pos, c.yaw, x, z), [b0, b1] = c.T.body || [-5.2, 5.8]; return Math.hypot(q.f - clamp(q.f, b0, b1), q.s); };
// ---- where each blow falls, as the beast stands now: (x, z) → whether one standing there would be caught
const ZONE = {
  bite: (c, m, x, z) => { const q = from(c.pos, c.yaw, x, z); return Math.hypot(q.f - FIGHT.bite.at, q.s) < FIGHT.bite.r; },
  claws: (c, m, x, z, i) => { const q = from(c.pos, c.yaw, x, z), [lo, hi] = FIGHT.claws.arc, a = (i === 1) !== !!m.flip ? -q.a : q.a; return q.f > 1 && q.D < FIGHT.claws.reach && a > lo && a < hi; },
  crush: (c, m, x, z) => { const q = from(c.pos, c.yaw, x, z); return Math.hypot(q.f - FIGHT.crush.at, q.s) < FIGHT.crush.r; },
  pounce: (c, m, x, z) => Math.hypot(x - m.bite.x, z - m.bite.z) < FIGHT.pounce.r,
  wave: (c, m, x, z) => { const d = Math.hypot(x - m.bite.x, z - m.bite.z); return d >= FIGHT.pounce.r && d < FIGHT.pounce.wave; },
  charge: (c, m, x, z) => { const q = from(c.pos, m.run ? m.dir : c.yaw, x, z); return q.f > -1 && q.f < (m.run ? 10.4 : FIGHT.charge.far) && Math.abs(q.s) < FIGHT.charge.wide; },
  sting: (c, m, x, z) => Math.hypot(x - m.to.x, z - m.to.z) < FIGHT.sting.r,
  sweep: (c, m, x, z) => { const q = from(root(c), c.yaw + Math.PI, x, z); return q.D > 1.5 && q.D < FIGHT.sweep.far && Math.abs(q.a) < 1.85; },
  breath: (c, m, x, z) => { const q = from(m.from || c.pos, c.yaw, x, z), B = FIGHT.breath; return q.D > B.near && q.D < B.far && Math.abs(q.a - beam(m)) < B.half + 0.5 / q.D; },
  strike: (c, m, x, z) => Math.hypot(x - m.to.x, z - m.to.z) < FIGHT.strike.r,
  lash: (c, m, x, z) => { const q = from(root(c), c.yaw + Math.PI, x, z); return q.D > 1.5 && q.D < FIGHT.lash.far && Math.abs(q.a) < 2.5; },
};
// which way the fire points t seconds into the move, from straight ahead (to its left): from one side to the other
const beam = (m) => { const M = MOVES.breath, u = clamp((m.e - M.hit) / M.pour, 0, 1), k = u * u * (3 - 2 * u); return (m.flip ? -1 : 1) * lerp(-FIGHT.breath.swing, FIGHT.breath.swing, k * 0.6 + u * 0.4); };
// when the tail sweeps past one standing there (seconds into the move: the sweep's or the lash's), which way round it goes
const passes = (c, m, x, z) => { const M = MOVES[m.k], a = from(root(c), c.yaw + Math.PI, x, z).a * (m.flip ? -1 : 1); for (let t = M.hit - 0.06; t <= M.over + 0.07; t += 0.02) if (track(M.keys.ta, t - 0.07, 0, M.dur) >= a) return t; return M.over; };
// a wave of fire's front: whether it burns at heading a (from its origin), r metres out, or a rock shelters the ground there
const opens = (q, a, r) => !q.shade.some((s) => r > s.d && Math.abs(angDiff(a, s.a)) < s.w);
// What is coming, for the tests and the bot that plays the fight (nothing the game shows): each { id, k, e how long it has
// been there to see, tti seconds until it lands, dur how long it stays, in(x, z) whether it would catch one standing there, jump }
export function threats(tr) {
  const c = tr.boss, out = [], m = c?.move, F = c?.ch; if (m && !m.bare) { const M = MOVES[m.k], e = m.e, add = (k, at, o = {}, i = 0) => { if (at - e > -0.05 || o.dur) out.push({ id: m.k + m.n + (i || ''), k, e, tti: at - e, in: (x, z) => ZONE[k](c, m, x, z, i), ...o }); };
    if (m.k === 'claws') M.hit.forEach((h, i) => add('claws', h, {}, i)); else if (m.k === 'bite' || m.k === 'crush') add(m.k, M.hit); else if ((m.k === 'sting' || m.k === 'strike') && m.to) add(m.k, M.hit);
    else if (m.k === 'sweep' || m.k === 'lash') { const P = tr.g.player.pos, t = passes(c, m, P.x, P.z); if (e < t + 0.05) add(m.k, t, { jump: true }); }
    else if (m.k === 'pounce' && m.bite && !m.landed) { add('pounce', M.hit); add('wave', M.hit, { jump: true }); }
    else if (m.k === 'breath' && e < M.hit + M.pour) { const B = FIGHT.breath, now = beam(m), end = (m.flip ? -1 : 1) * B.swing, lo = Math.min(now, end) - B.half, hi = Math.max(now, end) + B.half;   // (all the ground it has still to run over, but for the lee of a rock)
      add('breath', M.hit, { dur: M.pour, in: (x, z) => { const q = from(c.pos, c.yaw, x, z); return q.D > B.near && q.D < B.far && q.a > lo - 0.5 / q.D && q.a < hi + 0.5 / q.D && !tr.g.creatures.cover(c.pos, V(x, c.pos.y, z)); } }); }
    else if (m.k === 'charge' && !m.over) { const P = tr.g.player.pos, f = from(c.pos, m.dir ?? c.yaw, P.x, P.z).f - 9.9, go = Math.max(0, f) / FIGHT.charge.top; add('charge', m.run ? e + go : MOVES.ready.hit + go + 0.35, { dur: 2, in: (x, z) => { const q = from(c.pos, m.run ? m.dir : c.yaw, x, z); return q.f > -1 && q.f < FIGHT.charge.far && Math.abs(q.s) < FIGHT.charge.wide; } }); } }
  for (const q of F?.lobs || []) out.push({ id: q, k: q.venom ? 'spit' : 'gob', e: q.t, tti: q.T - q.t, in: (x, z) => Math.hypot(x - q.to.x, z - q.to.z) < q.r + 0.2 });
  for (const q of F?.pools || []) out.push({ id: q, k: 'pool', e: q.t + 0.4, tti: 0, dur: q.life, in: (x, z) => Math.hypot(x - q.p.x, z - q.p.z) < q.r + 0.1 });
  for (const q of F?.vents || []) out.push({ id: q, k: 'vent', e: q.t, tti: Math.max(0, FIGHT.vent.warn - q.t), dur: 2, in: (x, z) => Math.hypot(x - q.p.x, z - q.p.z) < FIGHT.vent.r + 0.2 });
  { const P = tr.g.player.pos, W = FIGHT.burn; for (const q of F?.rings || []) { const dp = Math.hypot(P.x - q.o.x, P.z - q.o.z); out.push({ id: q, k: 'ring', e: q.t + W.warn, tti: Math.max(0, (dp - q.r) / W.speed), dur: 1, o: q.o, in: (x, z) => { const d = Math.hypot(x - q.o.x, z - q.o.z); return d > q.r - W.w && d < W.far && opens(q, Math.atan2(x - q.o.x, z - q.o.z), d); } }); } }
  return out;
}
// (a fight begun: the lair's rocks stood up as they were, and nothing takes it below the lion's phase until it has run its course)
const start = (tr, c) => { const L = tr.g.structures?.chimera; L?.mend(tr.g.colliders); c.floor = c.max * PHASES[0];
  return { phase: 1, n: 0, cd: { bite: 0, claws: 2, crush: 1, pounce: 4, charge: 6, sting: 1, sweep: 3, breath: 1.5, gobs: 7, strike: 1, spray: 4, lash: 6 }, last: null, rest: 1, big: 0, worn: Math.round(rr(...FIGHT.tired.after)), wound: { lion: 0, snake: 0, goat: 0 }, need: { ...FIGHT.wound }, out: { goat: 0, snake: 0 }, pools: [], lobs: [], vents: [], rings: [], prowl: 3, told: {}, grow: 1, bites: 0, lost: 0, mood: null, hush: 0 }; };
const say = (tr, F, k, text) => { if (!F.told[k]) { F.told[k] = true; tr.g.hud.toast(text); } };
const groundAt = (tr, p) => tr.g.creatures.groundAt(p.x, p.z, p.y + 2);

// ---- each frame of the fight while it can act (trial.js bossThink). Returns what it is doing, or null to go on after you
export function chimeraThink(tr, c, dt, d, toP) {
  const g = tr.g, P = g.player, F = c.ch ||= start(tr, c), B = c.body, off = angDiff(toP, c.yaw);
  B.see = (F.see ||= V()).copy(c.far ? g.net.beasts.prey(c).pos : P.pos).setY(P.pos.y + 1.4); for (const k in F.cd) F.cd[k] -= dt; c.after = false;
  B.heads = F.heads ||= { goat: 0, snake: 1, lion: 1 }; F.heads.lion = F.phase > 1 || F.beaten ? 0 : 1; F.heads.goat = (F.phase === 2 && !F.slain && !(F.out.goat > 0)) || F.woke ? 1 : 0; F.heads.snake = F.out.snake > 0 && F.phase < 3 ? 0 : 1;
  if (F.phase !== 2) tr.helperT = Math.max(tr.helperT, 6);   // (nothing comes to its aid but while the goat is awake to call it)
  for (const h of ['goat', 'snake']) if (F.out[h] > 0) { F.out[h] -= dt; if (h === 'goat' && F.phase > 1 && Math.random() < dt * 5) { const q = B.point('goatHead'); if (q) CF.smokeFx(q, 1); } if (F.out[h] <= 0) { F.wound[h] = 0; F.cd.breath = Math.max(F.cd.breath, 3); } }
  B.cracks = c.move?.k === 'burn' ? 0.7 * clamp(c.move.e / 3, 0, 1) : 0;   // (burning, its hide splits and the fire shows in it)
  if (F.heads.goat > 0.5 && !(F.out.goat > 0)) CF.drip(B.point('goatJaw'), dt, false); else if (F.phase > 2) CF.drip(B.point('snakeFang'), dt, true);
  F.wound.lion = Math.max(0, F.wound.lion - dt * 4); if (!F.slain && !c.far) clear(tr, c);
  if (!c.move && !c.far) { const k = c.hp / c.max; if (F.phase === 1 && k <= PHASES[0] + 1e-4) return chimeraMove(tr, c, 'burn'); if (F.phase === 2 && k <= PHASES[1] + 1e-4) return chimeraMove(tr, c, 'fall'); if (F.fell) { F.fell = false; if (F.phase < 3) return chimeraMove(tr, c, 'down'); } }
  if (F.phase > 2 || F.rising) { if (c.far) B.aim = F.aim; else aim(tr, c, dt); }
  c.low = null;
  if (c.move) { const s = run(tr, c, c.move, dt, d, toP, off); if (F.phase > 2 && c.move?.stuck) { const h = B.point('snakeHead'); if (h && h.y - P.pos.y < 3.4) { const r = root(c), D = B.rig?.snake?.dir, dx = D ? D.x : h.x - r.x, dz = D ? D.z : h.z - r.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, k = clamp((P.pos.x - h.x) * ux + (P.pos.z - h.z) * uz, 0, SNOUT - 1); h.x += ux * k; h.z += uz * k; c.low = Object.assign(h, { r: 1.5 }); } } return s; }   // (its head on the ground: a sword finds it there, at the place along it nearest you, the way its skull is seen to lie, however far from the body: creatures.js inArc)
  if (c.far) return F.slain ? 'idle' : null;   // (a friend's computer runs it: what it does next comes from there, trial.js follow)
  if (F.phase > 2) return serpent(tr, c, dt);
  if (c.state !== 'chase' || c.hitT > 0) return null;
  if (F.big >= F.worn) return chimeraMove(tr, c, 'tired');
  F.rest -= dt; F.prowl -= dt;
  if (F.circle > 0) { F.circle -= dt; const a = toP + F.side * 1.25; if (d > 8 && d < 19 && g.creatures.clearTo(c, a, c.T.r + 4) > c.T.r + 3) { c.ctl = { want: 3, face: a, turn: 0.75 }; if (F.rest <= 0) F.circle = 0; else return null; } else F.circle = 0; }
  if (F.rest > 0) { if (F.prowl <= 0 && d > 9 && d < 16 && Math.abs(off) < 0.8) { F.prowl = rr(7, 12); F.circle = rr(1.6, 2.6); F.rest = Math.max(F.rest, F.circle); F.side = Math.random() < 0.5 ? 1 : -1; } return null; }
  const k = choose(tr, c, d, off, toP); return k ? chimeraMove(tr, c, k) : null;
}
// Which move: the ones that could reach you from where you stand to it, the likelier the better they answer it, not the same
// again. The lion's (bite, pounce) only while it fights; the charge most then, seldom after; the goat's fire while it is awake
function choose(tr, c, d, off, toP) {
  const g = tr.g, P = g.player, F = c.ch, a = Math.abs(off), ph = F.phase, T = FIGHT, cd = F.cd, open = d < 12 || tr.clearLine(c, d), goat = F.heads.goat > 0.5, snake = F.heads.snake > 0.5, q = from(c.pos, c.yaw, P.pos.x, P.pos.z), w = {}, B = g.creatures, L = g.structures?.lair, shut = !L || Math.hypot(P.pos.x - c.arena.x, P.pos.z - c.arena.z) < L.r + 2;   // (shut: you are in its ring, not away down the cleft, where it only walks after you)
  if (ph < 2 && d > 5.5 && d < 12.2 && a < 0.5) w.bite = 3; if (d < 10.3 && d > 3 && a < 0.95) w.claws = 2.4; if (Math.hypot(q.f - T.crush.at, q.s) < T.crush.r - 0.3) w.crush = a > 0.7 ? 2.6 : 1.4;
  if (ph < 2 && shut && open && d > T.pounce.near && d < T.pounce.far && a < 0.5 && B.clearTo(c, toP, d) > d - 4) w.pounce = 3;
  if (shut && d > 15 && d < 34 && a < 0.45) w.charge = ph < 2 ? 1.8 : 0.5;   // (a rock before you or not: it sees only you, and that is how it is stunned)
  if (snake && a > 1 && d < T.sting.far) { w.sting = a > 1.7 ? 3 : 1.8; w.sweep = a > 1.5 ? 2 : 1.2; }
  if (goat && d > T.breath.near + 1 && d < T.breath.far - 1 && a < 0.8) w.breath = 5; if (goat && d > 8 && d < 32) w.gobs = 2; if (goat && shut && d > 6) w.rain = 1.7;
  let sum = 0; for (const k in w) { if (cd[k] > 0) w[k] = 0; else if (k === F.last) w[k] *= 0.3; sum += w[k]; } let r = Math.random() * sum; for (const k in w) if (w[k] > 0 && (r -= w[k]) <= 0) return k; return null;
}
const SND = { bite: 'growl', claws: 'growl', crush: 'growl', pounce: 'growl', ready: 'growl', sting: 'hiss', sweep: 'hiss', strike: 'hiss', spray: 'hiss', lash: 'hiss', breath: 'bleat', gobs: 'bleat', rain: 'bleat' };
export function chimeraMove(tr, c, k, o = {}) {
  if (c.far && !o.told) { c.move = null; return c.ch?.slain ? 'idle' : null; }   // (nor does one move lead to the next here)
  const F = c.ch ||= start(tr, c), M = MOVES[k] || MOVES.ready, D = FIGHT[k], P = tr.g.player, q = from(c.pos, c.yaw, P.pos.x, P.pos.z); F.n++; F.last = k; if (D?.cd) F.cd[k] = rr(...D.cd) * (k === 'breath' && F.phase === 2 ? 0.85 : 1);
  // (its answer comes round from the far side: the first paw, the tail, the fire, so that there is a way to go)
  const flip = k === 'claws' ? q.s > 0 ? Math.random() < 0.3 : Math.random() < 0.7 : k === 'sweep' || k === 'lash' ? from(root(c), c.yaw + Math.PI, P.pos.x, P.pos.z).a < 0 : k === 'breath' ? q.a < 0 : Math.random() < 0.5;
  c.move = { k, n: F.n, e: 0, hit: [].concat(M.hit ?? 0)[0], dur: M.dur, flip, i: 0, fire: { raw: 0, taken: 0 }, stop: () => stop(tr, c), ...o }; if (D?.big) F.big++;
  const voice = SND[k]; if (voice) tr.g.sound?.('beast', { at: c.body.point(voice === 'hiss' ? 'snakeHead' : voice === 'bleat' ? 'goatHead' : 'head') || c.pos, what: voice, k: F.phase > 2 ? 1.6 : 1 });
  return run(tr, c, c.move, 0, c.pos.distanceTo(P.pos), Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z), angDiff(Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z), c.yaw));
}
// a move over: a rest before the next, or while the goat fights often straight into another that follows from it
function over(tr, c, next) { if (c.far) next = null; const F = c.ch, m = c.move; m?.mark?.done(); c.move = null; c.ctl = F.slain ? still(c) : null; c.body.goatTo = null; c.body.tailTo = null; c.tired = 0; c.glow = 0; c.ward = false; if (next) return chimeraMove(tr, c, next); F.rest = rr(...FIGHT.rest[F.phase - 1]); if (F.phase === 2 && m && Math.random() < 0.3 && !MOVES[m.k]?.stay) F.rest = 0.2; return F.slain ? 'idle' : null; }
// (and broken off: you fell, left, or it died: trial.js cancelMove)
function stop(tr, c) { c.low = null; c.move?.mark?.done(); c.body.goatTo = null; c.tired = 0; c.glow = 0; c.ward = false; tr.tiredBar(false); }
const still = (c) => ({ want: 0, dec: 30, turn: 0, face: c.yaw }), LIMP = { ta: 0.7, tr: 8, ty: 0.6, wave: 0, sj: 0.3, tl: 1 };   // (lying slain: it neither goes nor turns; LIMP: its serpent as dead as the rest)

// ---- one frame of a move
function run(tr, c, m, dt, d, toP) {
  const g = tr.g, P = g.player, F = c.ch, Cr = g.creatures, B = c.body, M = MOVES[m.k], D = FIGHT[m.k] || {}, at = (y = 0) => c.pos.clone().setY(c.pos.y + y), fwd = () => V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), ahead = (f, y = 0) => at(y).addScaledVector(fwd(), f); m.e += dt; const e = m.e;
  const once = (k, when) => e >= when && !m[k] && (m[k] = true), thud = (p, k = 1) => { const n = near(P, p); addShake((0.25 + 0.5 * n) * k); punch((0.15 + 0.6 * n) * k, { x: P.pos.x - p.x, z: P.pos.z - p.z }); g.sound?.('slam', { at: p, big: true }); };
  // a blow: on you if you stand in it, nothing solid between; on whatever else does; and on what you built there
  const blow = (k, dmg, src, o = {}) => { c.blowName = o.name || k; let r = null; const high = P.pos.y - groundAt(tr, P.pos) > 0.6; if (!P.dead && ZONE[k](c, m, P.pos.x, P.pos.z, o.i) && !(o.low && high) && !Cr.cover(src, P.pos)) r = g.combat.hitPlayer(c, dmg, { from: src, body: k !== 'wave' && k !== 'crush' }); Cr.caught(c, (q) => ZONE[k](c, m, q.pos.x, q.pos.z, o.i) && dmg, src); if (o.smash) Cr.smash(c, o.smash, o.r ?? 3, dmg); return r; };
  const H = { fwd, ahead, at, thud, blow, once };
  if (M) B.play(m.k, e, m.flip); c.ctl = F.slain ? still(c) : { want: 0, dec: 9, turn: 0 }; const lock = M?.lock ?? 0; if (e < lock && D.turn && !F.slain) { c.ctl.face = toP; c.ctl.turn = D.turn; } c.after = e > (M?.hit?.length ? M.hit.at(-1) : M?.hit ?? 0) + 0.1;
  switch (m.k) {
    case 'bite': {
      if (once('spit', 0.6)) { const q = B.point('mouth'); if (q) CF.slaverFx(q, fwd(), 10); }
      if (once('did', M.hit)) { const j = ahead(D.at, 0.4), r = blow('bite', D.dmg, c.pos, { smash: j }); g.sound?.('beast', { at: j, what: 'snap' }); CF.slaverFx(j.clone().setY(j.y + 1), fwd(), 14); dust(j, 8, 0x8a7a64, 0.6); addShake(0.3 * near(P, j, 25)); FX.stepFx(j, 1.6);
        if (g.combat.lastGuard?.parry && performance.now() - g.combat.lastGuard.at < 60 && r !== 'dodged') { hurtHead(tr, c, 'lion', 90); B.jolt('head', 1.4); } }   // (a parry: its jaws knocked aside)
      return e < M.dur ? 'bite' : over(tr, c); }
    case 'claws': {
      for (const i of [0, 1]) { const side = (i === 0) !== !!m.flip ? -1 : 1;
        if (once('sw' + i, M.hit[i] - 0.16)) g.sound?.('bossSwing', { at: ahead(6.9, 2) }); if (e > M.hit[i] - 0.15 && e < M.hit[i] + 0.04) { const paw = B.point(side < 0 ? 'Leg_R_F5' : 'Leg_L_F5'); if (paw && m['paw' + i]) CF.rakeFx(m['paw' + i], paw, fwd()); m['paw' + i] = paw; }
        if (once('did' + i, M.hit[i])) { const q = ahead(8.5, 0.2); q.x += Math.cos(c.yaw) * side * -1.4; q.z -= Math.sin(c.yaw) * side * -1.4; blow('claws', D.dmg, c.pos, { i, smash: ahead(6.9), r: 4 }); FX.stepFx(q, 2.4); dust(q, 7, 0x7a6c5c, 0.7); addShake(0.35 * near(P, q, 25)); } }
      if (F.phase === 1 && e > M.dur - 0.5 && !m.chain) { m.chain = true; if (d > 4.5 && d < 12 && Math.abs(angDiff(toP, c.yaw)) < 0.6 && Math.random() < 0.5) return over(tr, c, 'bite'); }   // (the lion's claws running on into its jaws: its three blows)
      return e < M.dur ? 'claws' : over(tr, c, F.phase === 2 && d < 9.2 && F.cd.crush <= 0 && Math.random() < 0.4 ? 'crush' : null); }
    case 'crush': {
      if (once('up', 0.5)) g.sound?.('roar', { at: c.pos, giant: true });
      if (!m.mark) m.mark = mark(ahead(D.at), { r: D.r, color: 0xff7a30, life: 4 }); if (!m.did) { m.mark.m.position.copy(ahead(D.at)).setY(c.pos.y + 0.12); m.mark.set(clamp(e / M.hit, 0, 1) * 0.4); }
      if (once('did', M.hit)) { m.mark.done(); const j = ahead(D.at, 0.1); blow('crush', D.dmg, j, { low: true, smash: j, r: D.r }); FX.slamFx(j, 1.1); cracks(j, { r: 7 }); ring(j, { reach: D.r + 1, time: 0.35 }); thud(j, 0.9); }
      return e < M.dur ? 'crush' : over(tr, c); }
    case 'pounce': {
      const J = POUNCE.crouch; if (c.far && !(m.to && m.bite)) return 'crouch'; if (!c.far && (e < lock || !m.to)) { const l = clamp(d - 5.8, 6, 22), dir = e < lock ? c.yaw + clamp(angDiff(toP, c.yaw), -0.5, 0.5) : c.yaw; m.to = spot(tr, c, dir, l); m.dir = dir; m.bite = m.to.clone().add(V(Math.sin(dir) * 5.2, 0, Math.cos(dir) * 5.2)); m.bite.y = groundAt(tr, m.bite); } if (c.far) m.dir ??= c.yaw;
      if (e < J) { FX.crouchFx(c); m.mark ||= mark(m.bite, { r: D.r, color: 0xff6a30, life: 5 }); m.mark.m.position.set(m.bite.x, m.bite.y + 0.12, m.bite.z); m.mark.set(clamp(e / J, 0, 1) * 0.7, D.r); return 'crouch'; }
      if (!m.from) { m.from = c.pos.clone(); g.sound?.('roar', { boss: true, at: c.pos }); FX.leapFx(at(0.1)); }
      const u = (e - J) / POUNCE.fly; if (u < 1) { m.mark?.set(0.8); const k = u * (1.15 - 0.15 * u); c.ctl = { want: 0, face: m.dir, snap: true, at: m.from.clone().lerp(m.to, k), air: 13 * u * (1 - u) }; return 'leap'; }
      if (once('landed', 0)) { m.mark?.done(); if (!c.far) { c.pos.x = m.to.x; c.pos.z = m.to.z; } blow('pounce', D.dmg, m.bite, { smash: m.bite, r: D.r }); blow('wave', D.edge, m.bite, { low: true, name: 'pounce edge' }); FX.landFx(m.bite, D.wave); ring(m.bite, { reach: D.wave + 0.5, time: 0.4 }); cracks(m.bite, { r: 7 }); thud(m.bite); }
      c.speed = 0; return e < M.dur ? 'leap' : over(tr, c); }
    case 'charge': return charge(tr, c, m, dt, d, toP, H);
    case 'sting': {
      const r = root(c); if (c.far && !m.to) return 'sting'; if (!c.far && (e < lock || !m.to)) { const dx = P.pos.x - r.x, dz = P.pos.z - r.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, D.far) / l; m.to = V(r.x + dx * k, 0, r.z + dz * k); m.to.y = groundAt(tr, V(m.to.x, P.pos.y, m.to.z)); }
      B.tailTo = (m.tip ||= V()).copy(m.to).setY(m.to.y + 0.5); if (once('sw', M.hit - 0.4)) g.sound?.('sting', { at: B.point('snakeHead') || r });
      if (once('did', M.hit)) { const s = blow('sting', D.dmg, V(lerp(m.to.x, r.x, 0.6), m.to.y, lerp(m.to.z, r.z, 0.6))); if (typeof s === 'number' && s > 0) P.stats.add('poisoned', D.venom); const q = m.to.clone().setY(m.to.y + 0.3); FX.stingFx(B.point('snakeHead') || q.clone().setY(q.y + 2), q); dust(q, 8, 0x7a6c5c, 0.7); g.sound?.('slam', { at: q }); Cr.smash(c, q, 2, D.dmg); }
      m.stuck = e > M.hit && e < 2.15; if (m.stuck && once('tug', 1.75)) g.sound?.('beast', { at: m.to, what: 'hiss', k: 0.6 }); return e < M.dur ? 'sting' : over(tr, c); }
    case 'sweep': case 'lash': {
      if (once('sw', M.hit - 0.1)) g.sound?.('bossSwing', { at: root(c), k: m.k === 'lash' ? 1.6 : 1.3 });
      if (e > M.hit - 0.06 && e < M.over + 0.1) { const tip = B.point('snakeHead'); if (tip) { tip.y = groundAt(tr, tip) + 0.2; if (Math.random() < dt * 60) dust(tip, m.k === 'lash' ? 5 : 3, 0x4e463d, 0.8); if (!m.gone && e >= passes(c, m, P.pos.x, P.pos.z)) { m.gone = true; blow(m.k, D.dmg, root(c), { low: true }); } } }
      if (once('hum', M.over)) Cr.smash(c, root(c), m.k === 'lash' ? 12 : 9, D.dmg, undefined);
      return e < M.dur ? m.k : over(tr, c); }
    case 'gobs': {
      M.hit.forEach((h, i) => { if (once('did' + i, h)) { const q = B.point('goatHead') || at(8); lob(tr, c, q, aimAt(tr, i === 1 ? 0.9 : 0.1, i === 2 ? 4 : 1.2), { T: 1.5, r: D.r }); g.sound?.('beast', { at: q, what: 'spit' }); } });
      { const q = B.point('goatHead'); if (q && e < 2) CF.fillFx(q, fwd(), clamp(e, 0, 1) * 0.6, dt); } return e < M.dur ? 'gobs' : over(tr, c); }
    // (the sky set on fire: the goat screams it up over the lair, and it comes down about you, one after another, each where
    // the ground has begun to glow: every third where you are running to, so keep turning, and out of the light)
    case 'rain': {
      const q = B.point('goatHead') || at(9); if (e > 0.2 && e < M.hit) CF.fillFx(q, V(0, 1, 0), clamp(e / M.hit, 0, 1), dt); if (once('did', M.hit)) { g.sound?.('beast', { at: q, what: 'bleat', k: 1.4 }); g.sound?.('breath', { at: q }); addShake(0.35); }
      if (e > M.hit && e < M.over) CF.fountainFx(q, dt);
      for (let i = 0; i < D.n; i++) if (once('r' + i, M.hit + 0.35 + i * D.every)) { const t = i % 3 ? aimAt(tr, 0.3, 11) : aimAt(tr, 1, 1); lob(tr, c, t.clone().add(V(rr(-7, 7), 26, rr(-7, 7))), t, { T: D.T, r: D.r, life: D.life }); }
      return e < M.dur ? 'rain' : over(tr, c); }
    case 'breath': return breath(tr, c, m, dt, H);
    case 'roar': {
      if (e < lock) { c.ctl.face = toP; c.ctl.turn = 0.8; } c.ward = !m.did && m.to === 2;   // (the goat waking: nothing takes it until it has screamed)
      if (once('did', M.hit)) { const h = B.point(m.to === 2 ? 'goatHead' : 'head') || at(5); g.sound?.('roar', { boss: true, long: true, at: c.pos }); FX.roarFx(h, fwd(), true); ring(at(0.1), { reach: D.r, time: 0.45 }); dust(at(1), 16, 0x8a7a64, 0.9); addShake(0.8); g.flashSky?.(0.35);
        if (d < D.r && !P.dead && !P.blocking) { const a = V(P.pos.x - c.pos.x, 0, P.pos.z - c.pos.z).normalize(); P.hv.addScaledVector(a, D.push); P.vel.y = 3; P.onGround = false; punch(0.6, a); }
        if (m.to === 2) { F.phase = 2; F.woke = false; c.floor = c.max * PHASES[1]; c.ward = false; F.cd.breath = 2; F.big = 0; tr.helperT = Math.min(tr.helperT, 14); g.hud.region('The goat wakes', 'Its breath is fire: keep a rock between you, or get in under it'); g.sound?.('beast', { at: h, what: 'bleat', k: 1.5 }); } }
      return e < M.dur ? 'roar' : over(tr, c); }
    case 'tired': {
      const secs = m.secs ?? D.secs[F.phase - 1]; c.ctl.dec = 8; c.tired = Math.max(0.01, secs - e); c.glow = 0.16 + 0.1 * Math.sin(e * 4.2); tr.tiredBar(true); if (!m.reel) say(tr, F, 'tired', `${c.T.name} is <b>spent</b>: strike now, your blows land harder!`);   // (reeling from a parry: combat.js says so)
      if (e > (m.breath ?? 0.3)) { m.breath = e + 1.5; const h = B.point('head'); g.sound?.('pant', { at: h || at(4) }); if (h) { const f = fwd(); tr.after(0.75, () => { for (let i = 0; i < 3; i++) CF.slaverFx(h.clone().addScaledVector(f, 1), f, 3); }); } }
      if (e < secs) return 'tired'; if (!m.reel) { F.big = 0; F.worn = Math.round(rr(...FIGHT.tired.after)); } tr.tiredBar(false); return over(tr, c); }
    case 'down': {
      const lie = 1.1 + D.lie, done = lie + 1.2; B.worn = 0.6; if (once('told', 0)) { tr.tiredBar(true); g.sound?.('beast', { at: at(4), what: 'hurt' }); }
      if (once('hit1', 0.92)) { const q = ahead(5.8, 0.1); FX.kneeFx(q, 1.4); thud(q, 0.7); } if (once('hit2', 1.38)) { const q = ahead(-3.4, 0.1); FX.kneeFx(q, 1.3); thud(q, 0.6); say(tr, F, 'down', `${c.T.name} is <b>down</b>: its heads are within your reach`); }
      c.tired = Math.max(0.01, lie - e); c.glow = e < lie ? 0.12 + 0.08 * Math.sin(e * 4) : 0; if (e < lie) return 'down'; if (!m.up) { m.up = true; tr.tiredBar(false); g.sound?.('roar', { at: c.pos, giant: true }); } c.tired = 0; B.now = null; B.fresh = 0; return e < done ? 'rise' : over(tr, c); }
    case 'burn': return burn(tr, c, m, dt, H);
    case 'fall': return fall(tr, c, m, dt, H);
    case 'strike': return strike(tr, c, m, dt, H);
    case 'bitten': {
      B.tailTo = (m.tip ||= V()).copy(m.to); if (once('did', 0)) bitten(tr, c, m.to);
      if (e < 2.2 && Math.random() < dt * 6) { CF.woundFx(m.to.clone(), Math.random() < 0.5 ? 0x7a1208 : 0x3a5a10); B.jolt('body', 0.35); }
      m.stuck = e < 2.3; return e < M.dur ? 'bitten' : over(tr, c); }
    case 'floored': {   // (its head knocked up out of its blow and over in an arc, to lie by you)
      const h0 = m.at0 ||= B.point('snakeHead') || at(6), u = clamp(e / M.fall, 0, 1); (m.tip ||= V()).lerpVectors(h0, m.to, u); m.tip.y += Math.sin(u * Math.PI) * 3 + 0.4; B.tailTo = m.tip;
      if (once('land', M.fall)) { const q = m.to.clone().setY(m.to.y + 0.1); thud(q, 0.8); FX.kneeFx(q, 1); dust(q, 14, 0x7a6c5c, 0.9); tr.tiredBar(true); say(tr, F, 'floored', 'The serpent is <b>down</b>: strike its head before it rears again'); }
      const up = M.up + (m.more || 0); m.stuck = e >= M.fall && e < up; c.tired = m.stuck ? Math.max(0.01, up - e) : 0; c.glow = m.stuck ? 0.12 + 0.08 * Math.sin(e * 4) : 0;
      if (once('rear', up)) { tr.tiredBar(false); g.sound?.('beast', { at: B.point('snakeHead') || c.pos, what: 'hiss', k: 1.6 }); }
      return e < M.dur + (m.more || 0) ? 'floored' : over(tr, c); }
    case 'spray': {
      M.hit.forEach((h, i) => { if (once('did' + i, h)) { const q = B.point('snakeHead') || at(10), seen = !F.lost, side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), t = seen ? aimAt(tr, 0.3 + 0.3 * i, 1) : (F.seenAt || P.pos).clone().add(V(rr(-3, 3), 0, rr(-3, 3)));
        if (seen) { t.addScaledVector(side, (i - 1) * 4.5); t.y = groundAt(tr, t); } lob(tr, c, q, t, { venom: true, T: 1.4, r: D.r, life: D.life }); g.sound?.('sting', { at: q }); g.sound?.('beast', { at: q, what: 'hiss', k: 0.7 }); } });
      return e < M.dur ? 'spray' : over(tr, c); }
  }
  return over(tr, c);
}
// where it can come down, going l metres that way: nearer, if there is a rock there
function spot(tr, c, dir, l) { for (let k = l; k > 3; k -= 1) { const x = c.pos.x + Math.sin(dir) * k, z = c.pos.z + Math.cos(dir) * k; if ([-2, 2, 5].every((o) => { const px = x + Math.sin(dir) * o, pz = z + Math.cos(dir) * o; for (const q of tr.g.colliders.near(px, pz, 3)) if (SOLID(q) && Math.hypot(q.x - px, q.z - pz) < q.r + 2.4) return false; return true; })) return V(x, 0, z).setY(tr.g.creatures.groundAt(x, z, c.pos.y + 2)); } return c.pos.clone(); }
// a place to throw at: where you are, or where you are running to (lead: seconds of it), give or take spread metres
function aimAt(tr, lead, spread = 1) { const P = tr.g.player, v = tr.run ||= V(), a = rr(0, 6.283), q = P.pos.clone().addScaledVector(v, lead).add(V(Math.cos(a) * spread * Math.random(), 0, Math.sin(a) * spread * Math.random())); q.y = groundAt(tr, q); return q; }
function lob(tr, c, p, to, o, told) { if (c.far && !told) return; if (!told) say2(tr, { k: 'lob', p: at3(p), q: at3(to), o }); const v = to.clone().sub(p).divideScalar(o.T); v.y += 0.5 * 12 * o.T; c.ch.lobs.push({ p: p.clone(), v, to, t: 0, c, h: mark(to, { r: o.r, color: o.venom ? 0xb4c44a : 0xff6a30, life: o.T + 1 }), ...o }); }
function flares(tr, c, n) { const F = c.ch, P = tr.g.player, all = (tr.g.structures?.lair?.vents || []).filter((q) => Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 45).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z)).slice(0, n); all.forEach((q, i) => { if (F.vents.some((w) => w.x === q.x && w.z === q.z)) return; const p = V(q.x, P.pos.y, q.z); p.y = groundAt(tr, p); F.vents.push({ x: q.x, z: q.z, p, t: -0.35 * i, h: null }); say2(tr, { k: 'vent', p: at3(p), t: -0.35 * i }); }); }

// The charge (the lion's): the ground raked, set on you, then the gallop, hardly turning: step out of its way, or be behind
// a rock. Past you it digs in its claws and skids; into a rock, and it is stunned.
function charge(tr, c, m, dt, d, toP, H) {
  const g = tr.g, P = g.player, D = FIGHT.charge, B = c.body, R = MOVES.ready, e = m.e;
  if (!m.run) { B.play('ready', e, m.flip); c.ctl = { want: 0, face: e < R.lock ? toP : undefined, turn: D.turn }; c.after = false;
    for (const [i, t] of [[0, 0.64], [1, 1.28]]) if (e >= t && !m['rake' + i]) { m['rake' + i] = true; const q = H.ahead(4, 0.2); FX.stepFx(q, 2); dust(q, 6, 0x9a8a70, 0.7); g.sound?.('giantStep', { at: q, k: 0.5 }); }
    if (c.far ? !(m.np >= 1) : e < R.dur) return 'ready'; if (!c.far && Math.abs(angDiff(toP, c.yaw)) > 0.5) return over(tr, c); m.run = 0.001; m.dir = c.far ? m.dir ?? c.yaw : c.yaw; m.v = 3; m.from = c.pos.clone(); m.t0 = e; g.sound?.('roar', { boss: true, at: c.pos }); g.sound?.('charge', { at: c.pos, dur: 2.2 }); }
  if (!m.over) { m.run += dt; m.v = Math.min(D.top, m.v + D.acc * dt); const off = angDiff(toP, m.dir); if (Math.abs(off) < 1.2) m.dir += clamp(off, -D.steer * dt, D.steer * dt); B.play('run', e - m.t0); c.ctl = { want: m.v, face: m.dir, turn: 3, acc: 99, dec: 99 }; FX.chargeFx(c, m.v, dt);
    if (!m.gored && ZONE.charge(c, m, P.pos.x, P.pos.z)) { const r = H.blow('charge', D.dmg, c.pos); if (r !== null && r !== 'dodged') m.gored = true; }
    const x = c.pos.x, z = c.pos.z, dx = Math.sin(m.dir), dz = Math.cos(m.dir); let wall = null; for (const o of [0, -1.5, 1.5]) wall ||= g.colliders.pick(x + dz * o, z - dx * o, dx, dz, 8.6, SOLID);
    if (wall && m.run > 0.15 && !c.far) { const q = H.ahead(9.2, 1); FX.crashFx(q, H.ahead(6.9, 0.1)); H.thud(q, 1.1); g.sound?.('collapse', { at: q, k: 1 }); dust(q, 18, 0x7a6c5c, 1.1); g.creatures.smash(c, q, 4, D.dmg); c.speed = 0; B.jolt('head', 2); say(tr, c.ch, 'crash', 'It runs headlong into the rock and is <b>stunned</b>'); c.ch.big = 0; tr.crashes = (tr.crashes || 0) + 1; return over(tr, c, 'down'); }
    const past = (P.pos.x - x) * dx + (P.pos.z - z) * dz; const out = (x - c.arena.x) * dx + (z - c.arena.z) * dz > 0 && Math.hypot(x - c.arena.x, z - c.arena.z) > (g.structures?.lair?.r ?? 99) - 4;   // (about to run out of its ring by the cleft)
    if (c.far ? m.np === 2 : past < -4 || out || m.run > 3.2 || c.pos.distanceTo(m.from) > D.far) { m.over = true; m.e2 = 0; } return 'run'; }
  m.e2 += dt; c.after = true; B.play('skid', m.e2, m.flip); c.ctl = { want: 0, dec: 13, face: m.e2 > 0.7 ? toP : m.dir, turn: m.e2 > 0.7 ? 0.8 : 0.2 }; if (c.speed > 2 && Math.random() < dt * 30) dust(H.ahead(3.4, 0.2), 4, 0x8a7a64, 0.8); return m.e2 < MOVES.skid.dur + 0.3 ? 'skid' : over(tr, c);
}
// The goat's fire. While it fills its chest an arrow in its throat chokes it (onHurt); then the fire runs along the ground
// from one side of it to the other (beam), stopped by a rock, over the heads of whoever is close in under it. A rock it
// plays on long enough (crack) cracks; at its second it breaks as the fire goes out (world/lair.js: three never do)
function breath(tr, c, m, dt, H) {
  const g = tr.g, P = g.player, D = FIGHT.breath, M = MOVES.breath, B = c.body, e = m.e, q = B.point('goatHead') || H.at(9); m.from = c.pos; m.fills = e > 0.25 && e < M.hit - 0.05;
  if (m.fills) { CF.fillFx(q.clone().addScaledVector(H.fwd(), 0.8), H.fwd(), clamp((e - 0.25) / 2, 0, 1), dt); if (!m.hush) { m.hush = true; g.sound?.('beast', { at: q, what: 'fill' }); } }
  if (e > M.hit - 0.45 && !m.vents) { m.vents = true; if (!c.far) flares(tr, c, 2); }
  const a = c.yaw + beam(m), dir = V(Math.sin(a), 0, Math.cos(a)); (B.goatTo ||= V()).copy(c.pos).addScaledVector(dir, 14); if (e < 1.5) B.goatTo = null;
  if (e >= M.hit && e < M.hit + M.pour) {
    if (!m.lit) { m.lit = true; g.sound?.('breath', { at: q }); tr.after(1.1, () => c.move === m && g.sound?.('breath', { at: c.pos })); }
    // (how far it gets that way before a rock, and what it does to the rock)
    let far = D.far; const k = g.colliders.pick(c.pos.x + dir.x * 4, c.pos.z + dir.z * 4, dir.x, dir.z, D.far - 4, SOLID); if (k) { far = Math.max(D.near + 1, Math.hypot(k.x - c.pos.x, k.z - c.pos.z) - k.r); const C = stoneOf(tr, k);
      if (C && !C.hard && !C.broken && !c.far) { const h = m.heat ||= new Map(); h.set(C, (h.get(C) || 0) + dt); if (h.get(C) > D.crack && !(m.hurt ||= new Set()).has(C)) { m.hurt.add(C); if (C.hits) (m.breaks ||= []).push(C); else crackStone(tr, C); } } }
    const on = (r) => { const p = c.pos.clone().addScaledVector(dir, r); p.y = groundAt(tr, p); return p; }, n = on(D.near + 0.5), f = on(far); CF.streamFx(q.clone().addScaledVector(dir, 1.1), n, f, dt);
    m.burn = (m.burn || 0) - dt; if (m.burn <= 0) { m.burn = 0.16; FX.scorch(on(lerp(D.near + 2, far - 1, Math.random())), { r: rr(1.4, 2.2), glow: 4 }); if (Math.random() < 0.3 && !c.far) { const p = on(lerp(D.near + 3, far - 2, Math.random())); pool(tr, c, p, { r: 1.7, life: 3.5 }); say2(tr, { k: 'pool', p: at3(p) }); } }
    m.tick = (m.tick || 0) - dt; if (m.tick <= 0) { m.tick = D.tick; c.blowName = 'breath'; const src = c.pos.clone().addScaledVector(dir, 3).setY(c.pos.y + 1);
      if (!P.dead && ZONE.breath(c, m, P.pos.x, P.pos.z) && P.pos.y - groundAt(tr, P.pos) < 1.6 && !g.creatures.cover(src, P.pos)) { const r = g.combat.hitPlayer(c, D.dmg, { from: src, tick: m.fire }); if (typeof r === 'number' && r > 0) P.stats.add('burning', 2); }
      g.creatures.caught(c, (x) => ZONE.breath(c, m, x.pos.x, x.pos.z) && D.dmg, src); } }
  if (e >= M.hit + M.pour && m.breaks?.length) { for (const C of m.breaks) breakStone(tr, C); m.breaks = null; }
  c.after = e > M.hit + M.pour; if (e >= M.dur) return over(tr, c); return 'breath';
}
// ---- the lair's rocks under the goat's fire (world/lair.js: crack, shatter)
function stoneOf(tr, k) { for (const C of tr.g.structures?.lair?.cover || []) if (Math.abs(C.x - k.x) < 0.01 && Math.abs(C.z - k.z) < 0.01) return C; return null; }
function crackStone(tr, C, told) { if (!told) say2(tr, { k: 'crack', p: [C.x, 0, C.z] }); const g = tr.g, L = g.structures.chimera, p = V(C.x, 0, C.z); p.y = groundAt(tr, p); L.crack(C); CF.crackFx(p, C.h); cracks(p, { r: C.r + 2, life: 30 }); g.sound?.('stoneCrack', { at: p, dur: 0.9 }); addShake(0.25 * near(g.player, p, 30)); say(tr, g.trial.boss.ch, 'crack', 'The rock <b>cracks</b> in the fire: it will not stand another'); tr.cracked = (tr.cracked || 0) + 1; }
function breakStone(tr, C, told) { if (!told) say2(tr, { k: 'break', p: [C.x, 0, C.z] }); const g = tr.g, L = g.structures.chimera, p = V(C.x, 0, C.z); p.y = groundAt(tr, p); if (!L.shatter(C, g.colliders)) return; CF.breakFx(p, C.r, C.h); g.sound?.('stoneBurst', { at: p }); dust(p, 22, 0x6e665c, 1.2); addShake(0.6 * near(g.player, p, 40)); punch(0.4 * near(g.player, p, 30), { x: g.player.pos.x - p.x, z: g.player.pos.z - p.z }); tr.broke = (tr.broke || 0) + 1; }

// ---- the lion beaten (burn): its head drops, and it curls up low and burns, nothing hurting it, while three waves of fire run
// out over the floor, the first from it and the others from the lair's own flames nearest you, the ground bursting under
// you after each; then the goat wakes screaming in it (roar, to 2)
function burn(tr, c, m, dt, H) {
  const g = tr.g, P = g.player, F = c.ch, D = FIGHT.burn, B = c.body, e = m.e; c.ward = true; c.after = false; c.ctl = { want: 0, dec: 12, turn: 0 };
  if (H.once('drop', 0)) { F.beaten = true; B.jolt('head', 2.2); g.sound?.('beast', { at: B.point('head') || c.pos, what: 'hurt', k: 1.4 }); g.sound?.('roar', { at: c.pos, giant: true }); addShake(0.5); g.hud.region('The lion is beaten', 'But the beast burns: get a rock between you and the fire'); for (const q of F.lobs) q.h.done(); F.lobs.length = 0; tr.tiredBar(false); }
  const k = clamp((e - 0.5) / 1.5, 0, 1) * clamp((D.end + 0.8 - e) / 1.2, 0, 1); c.glow = (0.6 + 0.2 * Math.sin(e * 5)) * k;
  if (k > 0) { const pts = ['head', 'spine3', 'spine2', 'hips', 'tail3', 'tail6'].map((n) => B.point(n)).filter(Boolean); if (pts.length) CF.burnFx(pts, k, dt); if (H.once('roarFire', 0.9)) g.sound?.('breath', { at: c.pos }); }
  D.waves.forEach((t, i) => {
    if (H.once('w' + i, t)) { const o = origin(tr, c, i); if (!c.far) { ringOf(tr, F, o, i); say2(tr, { k: 'ring', p: at3(o), i }); } g.sound?.('quake', { at: o, dur: D.warn + 1 }); if (i === 0) F.mood = 'ember'; }
    if (H.once('v' + i, t + D.warn + 1.1) && !P.dead) { const p = P.pos.clone(); p.y = groundAt(tr, p); F.vents.push({ x: p.x, z: p.z, p, t: -0.2, h: null }); say2(tr, { k: 'vent', p: at3(p), t: -0.2 }); }   // (and then the ground under you: move)
  });
  if (e < D.end) return 'burn';
  F.woke = true; c.move = null; return chimeraMove(tr, c, 'roar', { to: 2 });
}
const ringOf = (tr, F, o, i) => F.rings.push({ o, t: -FIGHT.burn.warn, r: FIGHT.burn.from, hit: false, shade: shadeOf(tr, o), i });
// ---- in company (net/beasts.js): what the beast lays about it is told to the others as it is laid, and laid for them there
const at3 = (p) => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], say2 = (tr, d) => { const N = tr.g.net; if (N?.on) N.tellAll('lay', d); };
export function chimeraLaid(tr, c, d) {
  const F = c.ch, ok = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite); if (!F || !ok(d?.p) || F.lobs.length + F.vents.length + F.rings.length > 80) return; const p = V(...d.p), t = Number.isFinite(d.t) ? clamp(d.t, -2, 0) : 0;
  if (d.k === 'pool') pool(tr, c, p, { r: 1.7, life: 3.5 }); else if (d.k === 'vent') { if (!F.vents.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.5)) F.vents.push({ x: p.x, z: p.z, p, t, h: null }); } else if (d.k === 'ring') ringOf(tr, F, p, d.i | 0);
  else if (d.k === 'lob' && ok(d.q) && d.o) { const o = d.o; lob(tr, c, p, V(...d.q), { T: clamp(+o.T || 1.4, 0.3, 5), r: clamp(+o.r || 1.5, 0.3, 6), ...(o.venom ? { venom: true } : {}), ...(o.life ? { life: clamp(+o.life || 3, 0.5, 20) } : {}) }, true); }
  else if (d.k === 'crack' || d.k === 'break') { const C = stoneOf(tr, p); if (C && !C.broken) (d.k === 'crack' ? crackStone : breakStone)(tr, C, true); }
}
// how its fight stands, on the word of the friend whose computer runs it: [phase, the goat out, the serpent out, beaten, woke, slain, rising, sky, hush, grown, lost, the serpent's aim]
export function chimeraTold(tr, c, q) {
  const F = c.ch ||= start(tr, c); F.phase = clamp(q[0] | 0, 1, 3); for (const [k, i] of [['goat', 1], ['snake', 2]]) F.out[k] = q[i] ? Math.max(F.out[k], 0.5) : 0; F.beaten = !!q[3]; F.woke = !!q[4]; F.slain = c.body.slain ? F.slain || !!q[5] : !!q[5]; F.rising = !!q[6]; F.mood = typeof q[7] === 'string' ? q[7] : null; F.hush = +q[8] || 0; F.grow = clamp(+q[9] || 1, 1, 4); F.lost = q[10] ? 1 : 0;
  if (F.slain && !c.move) c.body.slain = true; const A = q[11]; if (Array.isArray(A) && A.length === 5 && A.every(Number.isFinite)) { const a = F.aim ||= { ta: A[0], tr: A[1], ty: A[2] }; a.ta += angDiff(A[0], a.ta) * 0.2; a.tr += (A[1] - a.tr) * 0.2; a.ty += (A[2] - a.ty) * 0.2; a.wave = A[3]; a.sj = A[4]; }
}
// where wave i starts: the beast itself, then the flame of the lair's nearest you that is far enough off to run from
function origin(tr, c, i) {
  const P = tr.g.player.pos, last = c.ch.rings.at(-1)?.o; let o = null, best = 1e9; if (i) for (const q of tr.g.structures?.lair?.vents || []) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < 12 || (last && Math.hypot(q.x - last.x, q.z - last.z) < 10)) continue; if (d < best) { best = d; o = V(q.x, 0, q.z); } }
  o ||= c.pos.clone(); o.y = groundAt(tr, o); return o;
}
// the lee of each rock still standing, seen from o: its heading, how wide, and from how far out
function shadeOf(tr, o) { const out = []; for (const C of tr.g.structures?.lair?.cover || []) { if (C.broken) continue; const d = Math.hypot(C.x - o.x, C.z - o.z); if (d < C.r + 1) continue; out.push({ a: Math.atan2(C.x - o.x, C.z - o.z), w: Math.asin(Math.min(1, (C.r * 0.92) / d)), d }); } return out; }

// ---- the goat fallen (fall): the fire bursts in it and the whole beast comes down; then nothing, the music gone, its help
// fallen with it, the sky clearing, as if it were over; until the tail stirs, and the serpent swells and rises out of it
function fall(tr, c, m, dt, H) {
  const g = tr.g, P = g.player, F = c.ch, D = FIGHT.fall, B = c.body, e = m.e; c.ward = true; c.after = false; F.slain = true; c.ctl = still(c);
  if (H.once('boom', 0)) { const q = B.point('goatHead') || H.at(8); CF.chokeFx(q); CF.chokeFx(q.clone().setY(q.y + 1.5)); CF.burnFx([q, B.point('spine3') || q], 1, 0.3); g.sound?.('beast', { at: q, what: 'choke', k: 1.4 }); g.sound?.('blast', { at: q }); addShake(1); punch(0.8, { x: P.pos.x - q.x, z: P.pos.z - q.z }); g.flashSky?.(0.5); B.jolt('goat', 3);
    for (const q2 of F.lobs) q2.h.done(); F.lobs.length = 0; F.vents.forEach((v) => v.h?.done()); F.vents.length = 0; F.rings.length = 0; F.pools.forEach((p) => { p.life = Math.min(p.life, p.t + 2); }); tr.helperT = 999; tr.tiredBar(false);
    if (!c.far) for (const k of g.creatures.list) if (k.summoned && !k.dead) g.creatures.hurt(k, [[9999, 'force']], null); }
  if (e < D.down + 0.4) { B.play('down', Math.min(e, D.down + 0.4)); if (H.once('k1', 0.92)) { const q = H.ahead(5.8, 0.1); FX.kneeFx(q, 1.6); H.thud(q, 0.8); } if (H.once('k2', 1.38)) { const q = H.ahead(-3.4, 0.1); FX.kneeFx(q, 1.5); H.thud(q, 0.7); } }
  else B.slain = true;
  if (e < D.rise) { B.aim = LIMP; if (Math.random() < dt * 6) { const q = B.point('goatHead'); if (q) CF.smokeFx(q, 1); } } else F.rising = true;   // (the serpent lying limp along the ground with the rest of it, until it stirs)
  if (e > D.down) { F.hush = e < D.rise + 2.4 ? 1 : 0; F.mood = e < D.rise ? null : 'venom'; }
  if (H.once('quiet', D.still)) tr.bar.classList.add('hidden');
  if (H.once('tw1', D.twitch)) { B.jolt('tail', 0.9); g.sound?.('beast', { at: B.point('snakeHead') || c.pos, what: 'hiss', k: 0.35 }); } if (H.once('tw2', D.twitch + 0.8)) B.jolt('tail', 1.3);
  if (e >= D.rise) { B.play('rise', e - D.rise); F.grow = D.grow; const q = B.point('snakeHead'); if (q && e < D.rise + 3.5) CF.swellFx(q, 1, dt);
    if (H.once('hiss', D.rise + 2.6)) { g.sound?.('beast', { at: q || c.pos, what: 'hiss', k: 2 }); g.sound?.('roar', { boss: true, at: q || c.pos }); addShake(0.4); tr.bar.classList.remove('hidden'); g.hud.region('The serpent rises', 'Roll clear as it strikes at you by the body, or parry it and it falls'); } }
  if (e < D.on) return 'idle';
  F.phase = 3; F.hush = 0; c.floor = 0; c.ward = false; F.lost = 0; F.rest = 0.8; F.cd.strike = 0.5; F.cd.spray = 4; F.cd.lash = 6; B.now = null; return over(tr, c);
}

// ---- the serpent (its last phase): where it holds its head over the body, after you, or hunting round for you when a rock
// hides you from it (lost: how long; seenAt: where it saw you last), and which of its moves next
function aim(tr, c, dt) {
  const g = tr.g, P = g.player.pos, F = c.ch, B = c.body, r = root(c), h = B.point('snakeHead'), eye = V(P.x, P.y + 1, P.z), hid = g.creatures.cover(r.clone().setY(r.y + 1), eye) && (!h || g.creatures.cover(h, eye));
  if (F.phase > 2) { if (hid) { F.lost += dt; if (F.lost > 0.6 && !F.told.lost) say(tr, F, 'lost', 'Behind the rock it has <b>lost you</b>: it searches'); } else { F.lost = 0; (F.seenAt ||= V()).copy(P); } }
  const T = F.lost > 0.6 && F.seenAt ? F.seenAt : P, want = angDiff(Math.atan2(T.x - r.x, T.z - r.z), c.yaw + Math.PI), A = F.aim ||= { ta: want, tr: 4, ty: 11, wave: 0.6 }, seek = F.lost > 0.6;
  // (searching: slowly round towards where it lost you, and on, round the stone, towards where you are)
  const to = seek ? angDiff(Math.atan2(P.x - r.x, P.z - r.z), c.yaw + Math.PI) * 0.5 + want * 0.5 : want; A.ta += clamp(angDiff(to, A.ta), -(seek ? 0.3 : 1.3) * dt, (seek ? 0.3 : 1.3) * dt);
  A.tr += ((seek ? 6.5 : 4) - A.tr) * Math.min(1, dt * 0.8); A.ty += ((seek ? 6.5 : 11) - A.ty) * Math.min(1, dt * 0.8); A.wave = seek ? 0.3 : 0.7; A.sj = seek ? 0.5 : 0.25; B.aim = A;
}
function serpent(tr, c, dt) {
  const g = tr.g, P = g.player, F = c.ch; c.ctl = still(c); c.hitT = 0; c.poise = 0; F.rest -= dt; if (F.rest > 0) return 'idle';
  const r = root(c), dr = Math.hypot(P.pos.x - r.x, P.pos.z - r.z), reach = (c.body.rig?.longS ?? 15) * 0.92, seen = F.lost < 0.6, w = {};
  if (seen && dr < reach) w.strike = 3; if (seen && dr < FIGHT.lash.far - 1) w.lash = dr < 9 || offBody(c, P.pos.x, P.pos.z) < 5 ? 1.6 : 0.9; if ((seen && dr > 8) || F.lost > 4.5) w.spray = seen ? 1.1 : 4;
  let sum = 0; for (const k in w) { if (F.cd[k] > 0) w[k] = 0; else if (k === F.last) w[k] *= 0.35; sum += w[k]; } let q = Math.random() * sum; for (const k in w) if (w[k] > 0 && (q -= w[k]) <= 0) { if (k === 'spray' && !seen) F.lost = 0.7; return chimeraMove(tr, c, k); }
  return 'idle';
}
// the strike from on high, where you stood as it set itself (marked on the ground); if you were not there and it lands by its
// body, its fangs go into its own hide (bitten)
function strike(tr, c, m, dt, H) {
  const g = tr.g, P = g.player, D = FIGHT.strike, M = MOVES.strike, B = c.body, e = m.e, r = root(c), reach = (B.rig?.longS ?? 15) * 0.92;
  if (c.far && !m.to) return 'strike'; if (!c.far && (e < M.lock || !m.to)) { const dx = P.pos.x - r.x, dz = P.pos.z - r.z, l = Math.hypot(dx, dz) || 1, k = Math.min(l, reach) / l; m.to = V(r.x + dx * k, 0, r.z + dz * k); m.to.y = groundAt(tr, V(m.to.x, P.pos.y, m.to.z)); }
  if (e > 0.35 && !m.hit2) { m.mark ||= mark(m.to, { r: D.r, color: 0xb4c44a, life: 3 }); m.mark.m.position.set(m.to.x, m.to.y + 0.12, m.to.z); m.mark.set(clamp((e - 0.35) / (M.hit - 0.35), 0, 1) * 0.7, D.r); }
  B.tailTo = (m.tip ||= V()).copy(m.to).setY(m.to.y + 0.6); if (H.once('sw', M.hit - 0.4)) g.sound?.('sting', { at: B.point('snakeHead') || r });
  if (H.once('hit2', M.hit)) { m.mark?.done(); const s = H.blow('strike', D.dmg, V(lerp(m.to.x, r.x, 0.3), m.to.y + 1, lerp(m.to.z, r.z, 0.3))); if (typeof s === 'number' && s > 0) P.stats.add('poisoned', D.venom);
    const q = m.to.clone().setY(m.to.y + 0.3); if (c.move === m) { FX.stingFx(B.point('snakeHead') || q.clone().setY(q.y + 3), q); dust(q, 12, 0x7a6c5c, 0.9); }   // (parried, it spills no venom and strikes no ground: either would hide its head from you)
    g.sound?.('slam', { at: q, big: true }); addShake(0.4 * near(P, q, 25)); g.creatures.smash(c, q, 2.5, D.dmg);
    if (!c.far && (s === null || s === 'dodged') && offBody(c, m.to.x, m.to.z) < c.T.r + D.side) { const at = bodyAt(c, m.to); c.move = null; return chimeraMove(tr, c, 'bitten', { to: at }); } }
  m.stuck = e > M.hit && e < 2.25; if (e < M.dur) return 'strike';
  const again = !c.far && !m.again && c.ch.lost < 0.6 && c.hp < c.max * PHASES[1] * 0.5 && Math.random() < D.twice; const s = over(tr, c); return again ? chimeraMove(tr, c, 'strike', { again: true, e: 0.25 }) : s;
}
// the point on its hide nearest where the strike fell, a little up its flank
function bodyAt(c, p) { const q = from(c.pos, c.yaw, p.x, p.z), [b0, b1] = c.T.body || [-5.2, 5.8], f = clamp(q.f, b0, b1), s = Math.sign(q.s || 1) * c.T.r * 0.8; return V(c.pos.x + Math.sin(c.yaw) * f + Math.cos(c.yaw) * s, c.pos.y + 1.6, c.pos.z + Math.cos(c.yaw) * f - Math.sin(c.yaw) * s); }
function bitten(tr, c, p) {
  const g = tr.g, F = c.ch; F.bites++; tr.bites = (tr.bites || 0) + 1; CF.woundFx(p.clone(), 0x7a1208); CF.woundFx(p.clone(), 0x3a5a10); g.sound?.('beast', { at: p, what: 'hurt', k: 1.5 }); g.sound?.('beast', { at: p, what: 'hiss', k: 1.2 }); addShake(0.5); c.body.jolt('body', 1.5);
  g.hud.toast(F.bites === 1 ? 'Its fangs go into <b>its own body</b>!' : F.bites === 2 ? 'It bites itself again: <b>once more</b> will end it' : 'It bites its own body!');
  if (!c.far) g.creatures.hurt(c, [[c.max * FIGHT.strike.self, 'force']], null, { by: c });
}

// ---- what its heads take. A blow of yours falls on the head nearest to where it struck (an arrow: where it hit; a hand
// weapon: where you stand), if there is one by; enough of them, and that head is out of it for a while
export function headAt(tr, c, at, o) {
  const B = c.body, P = tr.g.player.pos, F = c.ch; let best = null; if (!o.ranged && Math.hypot(at.x - P.x, at.z - P.z) > 1) return null;   // (a bolt, a falling tree: the body's)
  // (its fangs in the ground, the serpent is within a sword's reach whatever the land under you: the bone its head hangs from stood 3.4 m up, and a hand's breadth of slope decided whether your blows told)
  for (const [k, bone, reach] of [['lion', 'head', 3.8], ['goat', 'goatHead', 3], ['snake', 'snakeHead', 3 * (F?.grow > 1 ? 1.4 : 1)]]) { const q = B.point(bone); if (!q) continue; const dd = o.ranged ? q.distanceTo(at) : q.y - P.y > (k === 'snake' && c.move?.stuck ? 5 : 3.4) ? 99 : Math.min(Math.hypot(q.x - P.x, q.z - P.z), k === 'snake' && c.low ? Math.hypot(c.low.x - P.x, c.low.z - P.z) : 99); if (dd < (o.ranged ? 2.8 * (k === 'snake' && F?.grow > 1 ? 1.4 : 1) : reach) && (!best || dd < best.d)) best = { k, d: dd, q }; }
  return best;
}
// what a blow of yours counts for, before it is taken (creatures.js hurt): in the last phase the body takes little, the
// serpent's head all of it, and more while its fangs are fast (in the ground or in its own hide)
export function chimeraTake(tr, c, n, at, o = {}) {
  const F = c.ch; if (!F || F.phase < 3 || o.by || !at) return n; const h = headAt(tr, c, at, o); o.head = h || false;
  return h?.k === 'snake' ? n * (c.move?.stuck ? FIGHT.stuck3 : 1) : n * FIGHT.body3;
}
// a blow on it while it burns or lies as dead (c.ward: creatures.js hurt): fire off its hide where you struck, and nothing taken
export function chimeraWard(g, c, from) { if (!from) return; const d = V(from.x - c.pos.x, 0, from.z - c.pos.z), l = d.length() || 1; d.divideScalar(l); const p = V(c.pos.x + d.x * Math.min(l, c.T.r), Math.min(from.y + 1.3, c.pos.y + c.T.h * 0.5), c.pos.z + d.z * Math.min(l, c.T.r)); CF.wardFx(p, d); g.sound?.('beast', { at: p, what: 'spit', k: 0.5 }); const F = c.ch; if (F && !F.told.ward) { F.told.ward = true; g.hud.toast(F.slain ? 'It lies still. Your blow does nothing.' : 'The fire in its hide turns your blow'); } }
export function chimeraHurt(tr, c, n, at, o = {}) {
  const F = c.ch, B = c.body; if (!F || c.dead || !at || o.by) return; const m = c.move, best = o.head !== undefined ? o.head : headAt(tr, c, at, o);
  B.jolt(best ? { lion: 'head', goat: 'goat', snake: 'tail' }[best.k] : 'body', clamp(n / 45, 0.25, 1.2) * (best ? 1 : 0.4)); if (!best) return;
  CF.woundFx(best.q.clone(), best.k === 'snake' ? 0x3a5a10 : 0x7a1208); if (best.k === 'goat' && o.ranged && m?.k === 'breath' && m.fills && n >= FIGHT.wound.throat) { choke(tr, c, best.q); return; }
  hurtHead(tr, c, best.k, n * (best.k === 'snake' && m?.stuck && F.phase < 3 ? 1.4 : 1));
}
// Its body's blow parried (trial.js reel, combat.js): it reels for secs, spent as after its big moves, your blows landing
// harder; in its last phase the serpent, all there is of the fight, is thrown down (floored: the user, 21 Dec, "stand on the
// floor for like 3 seconds so I can attack it"), as long however you guard, but longer for a roar's longer stun, trial.js ROAR). Not in the middle
// of what can't be broken off: the burn, the fall, its waking roar, lying down, or spent already
export function chimeraReel(tr, c, secs) {
  const F = c.ch, g = tr.g; if (!F || c.ward) return false;
  if (F.phase > 2) { if (['floored', 'bitten'].includes(c.move?.k)) return false; tr.cancelMove(c); c.body.jolt('tail', 2); g.sound?.('beast', { at: c.body.point('snakeHead') || c.pos, what: 'hurt', k: 1.4 }); chimeraMove(tr, c, 'floored', { to: beside(tr, c), reel: true, more: Math.max(0, secs - 5) }); return 'down'; }   // (a parry's reel is never 5 s)
  if (['burn', 'fall', 'roar', 'down', 'tired', 'bitten'].includes(c.move?.k)) return false;
  tr.cancelMove(c); c.body.jolt('head', 2); g.sound?.('beast', { at: c.body.point('head') || c.pos, what: 'hurt' }); chimeraMove(tr, c, 'tired', { secs, reel: true }); return true;
}
// a place on open ground for its head to lie, its snout a stride from you (the head, grown, is SNOUT metres long, and points away from its root): towards its root if it can, not in its body nor behind a rock
function beside(tr, c) {
  const P = tr.parryAt || tr.g.player.pos, r = root(c), a0 = Math.atan2(r.x - P.x, r.z - P.z), eye = V(P.x, P.y + 1, P.z); let best = null;
  for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) { const q = V(P.x + Math.sin(a0 + o) * (SNOUT + 0.4), 0, P.z + Math.cos(a0 + o) * (SNOUT + 0.4)); q.y = groundAt(tr, V(q.x, P.y, q.z)); best ||= q; if (offBody(c, q.x, q.z) > Math.max(c.T.r, TRUNK) && !tr.g.creatures.cover(eye, q.clone().setY(q.y + 1))) return q; }
  return best;
}
function hurtHead(tr, c, k, n) {
  const F = c.ch, g = tr.g; if (k === 'lion' && F.phase > 1) return; if (k !== 'lion' && (F.out[k] > 0 || (k === 'goat' && F.phase !== 2))) return; F.wound[k] += n; if (F.wound[k] < F.need[k]) return; F.wound[k] = 0; F.need[k] *= 1.2;
  if (k === 'lion') { if (c.move?.k === 'down' || c.move?.k === 'tired') return; if (c.move && !c.after) { F.fell = true; return; } tr.cancelMove(c); chimeraMove(tr, c, 'down'); return; }
  if (k === 'snake' && F.phase > 2 && c.move?.k === 'floored') return;   // (down already)
  if (k === 'snake' && F.phase > 2) { if (['strike', 'spray', 'lash'].includes(c.move?.k)) tr.cancelMove(c); F.rest = 2.2; c.body.jolt('tail', 2); g.sound?.('beast', { at: c.body.point('snakeHead') || c.pos, what: 'hurt' }); say(tr, F, 'reel', 'The serpent <b>reels</b> back from your blows'); return; }   // (in its last phase it only reels: it is all the fight there is)
  F.out[k] = FIGHT.out[k]; g.sound?.('beast', { at: c.body.point(k + 'Head') || c.pos, what: 'hurt' }); say(tr, F, 'out' + k, k === 'snake' ? 'The serpent hangs <b>limp</b>: its back is open to you for a while' : 'The goat\'s head <b>hangs</b>: no fire from it for a while');
  if (k === 'snake' && ['sting', 'sweep'].includes(c.move?.k) || k === 'goat' && ['breath', 'gobs'].includes(c.move?.k)) { tr.cancelMove(c); F.rest = 1.2; }
}
function choke(tr, c, q) { const F = c.ch, g = tr.g; CF.chokeFx(q); g.sound?.('beast', { at: q, what: 'choke' }); addShake(0.5); F.out.goat = FIGHT.out.goat; c.body.jolt('goat', 2.2); say(tr, F, 'choke', 'It <b>chokes</b> on its own fire!'); tr.chokes = (tr.chokes || 0) + 1; g.creatures.hurt(c, [[FIGHT.choke[F.phase === 2 ? 1 : 0], 'force']], null); if (c.dead) return; tr.cancelMove(c); if (c.hp > c.max * PHASES[1] + 1) chimeraMove(tr, c, 'down'); }
// ---- what lies about: the gobs on their way, the ground burning, the lair's flames, the waves of fire; and the sky, the
// music's hush, the air. Run whatever the beast is doing, and after (trial.js presence)
function pool(tr, c, p, o = {}) { const L = c.ch.pools; if (L.length >= (c.ch.phase > 2 ? FIGHT.spray.most : FIGHT.pool.most)) L.shift(); L.push({ p, r: FIGHT.pool.r, life: FIGHT.pool.life, t: 0, tick: 0.3, ...o }); }
export function chimeraStep(tr, dt) {
  const c = tr.boss?.ch ? tr.boss : null, F = c?.ch, g = tr.g, P = g.player; if (!dt) return;
  wantMood(F && !c.dead ? F.mood : null); stepMood(dt); MUSIC.hush += ((F && !c.dead ? F.hush : 0) - MUSIC.hush) * Math.min(1, dt * 1.5);
  if (!F) { const L = g.structures?.chimera; if (L?.ground.cover.some((C) => C.hits) && P && Math.hypot(P.pos.x - L.ground.cover[0].x, P.pos.z - L.ground.cover[0].z) > 160) L.mend(g.colliders); return; }   // (the rocks stood up again once you are well away)
  { const l = tr.runL ||= P.pos.clone(), v = tr.run ||= V(); v.lerp(V((P.pos.x - l.x) / dt, 0, (P.pos.z - l.z) / dt).clampLength(0, 7), Math.min(1, dt * 5)); l.copy(P.pos); }
  { const t = g.S.time, n = Math.max(1 - clamp((t - 0.2) / 0.08, 0, 1), clamp((t - 0.72) / 0.08, 0, 1)); if (n > 0 && !c.dead && c.body.rig) { if (F.phase < 3 && !F.slain) { const q = V(c.pos.x - Math.sin(c.yaw) * 7, c.pos.y + 6.5, c.pos.z - Math.cos(c.yaw) * 7); askLight(q, 20 * n, 26, 0xffa468, undefined, false); } else if (F.rising || F.phase > 2) { const q = c.body.point('snakeHead'), m = c.body.point('tail6'); if (q) askLight(q.setY(q.y + 1.2), 38 * n, 30, 0x9aff40, undefined, false, 0); if (m) askLight(m.setY(m.y + 2), 22 * n, 22, 0x7adf30, undefined, false, 1); } } }   // (by night the glow of the fire in it falls on its own back and tail, so the serpent is seen coming; at the last a venom-green light about the serpent's head and neck, first of the pool's lights whatever burns nearer the camera)
  c.body.grow += (F.grow - c.body.grow) * Math.min(1, dt * 0.7);
  if (!c.dead && (F.mood === 'ember' || F.phase > 2) && Math.hypot(P.pos.x - c.arena.x, P.pos.z - c.arena.z) < 50) CF.airFx(P.pos, F.phase > 2 ? 'venom' : 'ember', dt);
  const D = FIGHT, high = P.pos.y - groundAt(tr, P.pos), burn = (name, dmg, p, secs, venom, acc) => { FOOT.pos.copy(p); FOOT.blowName = name; const r = g.combat.hitPlayer(FOOT, dmg, { from: p.clone(), tick: acc }); if (typeof r === 'number' && r > 0) P.stats.add(venom ? 'poisoned' : 'burning', secs); };
  for (let i = F.lobs.length - 1; i >= 0; i--) { const q = F.lobs[i]; q.t += dt; q.p.addScaledVector(q.v, dt); q.v.y -= 12 * dt; q.h.set(clamp(q.t / q.T, 0, 1) * 0.75); CF.gobFx(q.p, q.v, dt, q.venom); if (q.t < q.T) continue; F.lobs.splice(i, 1); q.h.done(); CF.splashFx(q.to, q.r, q.venom); g.sound?.('beast', { at: q.to, what: q.venom ? 'splat' : 'burst' });
    if (!c.dead) { FOOT.pos.copy(q.to); FOOT.blowName = q.venom ? 'spit' : 'gob'; if (!P.dead && Math.hypot(P.pos.x - q.to.x, P.pos.z - q.to.z) < q.r) { const r = g.combat.hitPlayer(FOOT, q.venom ? D.spray.dmg : D.gobs.dmg, { from: q.to.clone().addScaledVector(q.v, -0.05) }); if (typeof r === 'number' && r > 0) P.stats.add(q.venom ? 'poisoned' : 'burning', 3); } pool(tr, c, q.to, { r: q.r * 0.85, venom: q.venom, ...(q.life ? { life: q.life } : null) }); } }
  for (let i = F.pools.length - 1; i >= 0; i--) { const q = F.pools[i]; q.t += dt; const k = Math.min(1, q.t * 3) * clamp((q.life - q.t) / 1.2, 0, 1); if (q.t > q.life) { F.pools.splice(i, 1); continue; } CF.poolFx(q.p, q.r, k, dt, q.venom); q.tick -= dt; if (q.tick <= 0) { q.tick = D.pool.every; if (!c.dead && !P.dead && k > 0.4 && high < 0.5 && Math.hypot(P.pos.x - q.p.x, P.pos.z - q.p.z) < q.r) burn('pool', D.pool.dmg, q.p, 1.5, q.venom, q.acc ||= { raw: 0, taken: 0 }); } }
  for (let i = F.vents.length - 1; i >= 0; i--) { const q = F.vents[i], W = D.vent; q.t += dt; if (q.t < 0) continue; q.h ||= mark(q.p, { r: W.r, color: 0xff6a30, life: W.warn + 1 }); if (q.t < W.warn) { q.h.set((q.t / W.warn) * 0.7); CF.ventWarnFx(q.p, W.r, q.t / W.warn, dt); continue; } if (!q.on) { q.on = true; q.h.done(); g.sound?.('beast', { at: q.p, what: 'burst' }); FX.scorch(q.p, { r: W.r }); }
    const k = clamp((W.warn + W.burn - q.t) / 0.5, 0, 1); CF.ventFx(q.p, W.r, k, dt); q.tick = (q.tick || 0) - dt; if (q.tick <= 0) { q.tick = 0.3; if (!c.dead && !P.dead && k > 0.3 && Math.hypot(P.pos.x - q.p.x, P.pos.z - q.p.z) < W.r) burn('vent', W.dmg, q.p, 2, false, q.acc ||= { raw: 0, taken: 0 }); } if (q.t > W.warn + W.burn) F.vents.splice(i, 1); }
  for (let i = F.rings.length - 1; i >= 0; i--) { const q = F.rings[i], W = D.burn; q.t += dt; if (q.t < 0) { const k = 1 + q.t / W.warn; CF.ventWarnFx(q.o, 3.5, k, dt); if (!q.h) { q.h = mark(q.o, { r: 3.5, color: 0xff6a30, life: W.warn + 0.5 }); } q.h.set(k * 0.8); continue; }
    if (!q.on) { q.on = true; q.h?.done(); g.sound?.('beast', { at: q.o, what: 'burst', k: 1.5 }); g.sound?.('breath', { at: q.o }); FX.scorch(q.o, { r: 4 }); addShake(0.35); }
    const was = q.r; q.r = W.from + W.speed * q.t; CF.ringFx(q.o, q.r, (a, r) => opens(q, a, r), dt, clamp((W.far - q.r) / 6, 0, 1));
    const dp = Math.hypot(P.pos.x - q.o.x, P.pos.z - q.o.z); if (!q.hit && !c.dead && !P.dead && dp > was - W.w && dp < q.r + 0.3 && opens(q, Math.atan2(P.pos.x - q.o.x, P.pos.z - q.o.z), dp)) { q.hit = true; FOOT.pos.copy(q.o); FOOT.blowName = 'ring of fire'; const r = g.combat.hitPlayer(FOOT, W.dmg, { from: q.o.clone() }); if (typeof r === 'number' && r > 0) P.stats.add('burning', 3); }
    if (q.r > W.far) F.rings.splice(i, 1); }
  if (c.dead) { F.pools.forEach((q) => { q.life = Math.min(q.life, q.t + 1.2); }); for (const q of F.lobs) q.h.done(); F.lobs.length = 0; F.vents = F.vents.filter((q) => q.on || (q.h?.done(), false)); F.rings.length = 0; c.deadE = (c.deadE || 0) + dt;
    if (F.slain) { if (c.deadE >= MOVES.death3.hits[0] && !F.thud3) { F.thud3 = true; const a = c.body.point('snakeHead') || c.pos.clone(); a.y = groundAt(tr, a) + 0.1; FX.kneeFx(a, 1.6); addShake(0.6 * near(P, a, 60)); g.sound?.('slam', { at: a, big: true }); } }
    else for (const [i, t] of MOVES.death.hits.entries())   // (the second, its side coming down, is bossend.js's)
      if (i !== 1 && c.deadE >= t && !F['thud' + i]) { F['thud' + i] = true; const a = c.body.point(['head', 'spine3', 'goatHead', 'snakeHead'][i]) || c.pos.clone(); a.y = groundAt(tr, a) + 0.1; FX.kneeFx(a, [1.5, 2, 0.7, 0.6][i]); addShake([0.6, 0.9, 0.3, 0.25][i] * near(P, a, 60)); g.sound?.('slam', { at: a, big: i < 2 }); } }
}
// Its long body kept out of the rocks: creatures.js keeps its middle clear; here its shoulders and its haunches too
function clear(tr, c) { const p = tr.rock ||= V(); for (const o of [4.4, -3.4]) { const x = c.pos.x + Math.sin(c.yaw) * o, z = c.pos.z + Math.cos(c.yaw) * o; p.set(x, c.pos.y, z); tr.g.colliders.resolve(p, 2.1, c.pos.y, SOLID); const dx = p.x - x, dz = p.z - z; if (Math.hypot(dx, dz) < 3) { c.pos.x += dx * 0.5; c.pos.z += dz * 0.5; } } }
