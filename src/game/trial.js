// The trial of Zeus: the path from the meadow to the bosses.
//   Clues: three of the five marked olive trees in Pedias piece together the way to the Minotaur's Labyrinth; three of
//   the four Giant caves in Yleos (each guarded) show where the Chimera sleeps.
//   Tribute: lay it on the boss's altar to call it: 5 deer hides and 10 olives for the Minotaur, 3 dryad hearts and
//   10 pomegranates for the Chimera. Run from the fight and it goes on: the beast goes back to its arena and gathers its
//   strength while you're gone (FLEE), and takes you up again when you come back. A fight that ends without the kill (you
//   fell, or left the game mid-fight) leaves the tribute on the altar (st.paid), and E there calls the beast again for nothing more. Mid-fight, the dead (or the forest) come to the boss's aid in waves 30 seconds
//   apart; the Minotaur's first comes sooner if he's brought down to 1500 health first (helpAt).
//   Once in his fight, at half his health, the Minotaur turns to stone until his dead are beaten (stone.js); how either
//   boss dies, and what it leaves lying in the light, is bossend.js.
//   Offering: bring the head to the Ancient Temple. Zeus grants its power (F) and the next tier of crafting.
//   Prayer: once a day at the temple altar, Zeus's Blessing. (And once ever at the old altar on the top of Olympos,
//   which nothing points the way to: the whole island opens on your map.)
import * as THREE from 'three';
import { TYPES } from '../creatures/creatures.js';
import { SITES } from '../world/sites.js';
import { ITEMS } from './items.js';
import { icon } from '../ui/icons.js';
import { dust, burst, addShake, punch, rumble, pillar, blast, slowMo, spark, ring, mark, cracks } from '../render/fx.js';
import { bossAura, updateBossFx, boom, flare } from '../render/bossfx.js';
import { nova } from '../render/nova.js';
import * as FX from '../render/bossblows.js';
import { askLight } from '../render/lights.js';
import { over } from '../render/core.js';
import { airy } from '../render/over.js';
import { setWeather, gatherStorm, breakStorm } from '../world/weather.js';
import { strike, skyStrike } from '../world/lightning.js';
import { daze } from '../audio/sound.js';
import { hit } from '../input.js';
import { clamp, rr, angDiff } from '../util/math.js';
import { loadGLB } from '../assets.js';
import { LAB_R } from '../world/maze.js';
import { warmKind } from '../creatures/models.js';
import { foesLeft, stoneAfter, stoneDue, stoneEnd, stoneOver, stoneStart, stoneStep, waveSaid } from './stone.js';
import { startEnd, stepEnd, decide, lootLights } from './bossend.js';
import { chimeraStep, chimeraThink, chimeraReel, chimeraMove, chimeraTold, chimeraLaid } from './chimera-fight.js';
import { MOVE as TOLD } from '../net/beasts.js';
import { altarBeam, blessStrike, updateBless } from '../render/blessfx.js';
import { camera } from '../render/core.js';

// what stops a giant boss (creatures.js BIG): not rubble (low), not trees and rocks
const SOLID = (k) => !k.low && k.ref?.sp === undefined;
const FT = 0.3048;
// The bosses are giants (Patch 21): the Minotaur stands 10.5 m to his horns, five and a half times the hero, and the
// Chimera is 23 m from its jaws to its tail and nearly 9 m tall at the head (size: its model drawn that many times its
// own size, models.js KIT; pace: its blows and roars played that much slower, for their weight). Their bodies, reach and
// moves (bossThink) are drawn to that size: r, h, the Chimera's long body a capsule (body: from behind its middle to in
// front, creatures.js gap). Stronger to match: nearly twice the Minotaur's health and a third more for the Chimera, their
// blows a third harder than before, so a fight takes a while and a blow taken really hurts, but the gear of the time
// (the first weapons and thrower's armour for the Minotaur, lightstone and Cretan armour for the Chimera) still wins it.
// helpAt: the health at which the first wave of help comes, if that's before its 30 seconds are up (help, update).
// (Patch 25, the Greek reviewer: "Minotaur: HP ×5, and the camera perspective should not change". His health 900 → 4500,
// and what's counted in it with it: the first wave at 1500 (a third, as 300 was of 900) and Zeus's bolt, bolt, 35 → 175
// (as much of him as before); the enrage at half, the spent ×1.5 and the stagger (a share of his health) stay. And his
// fight keeps the follow camera: bossCam, on the Chimera's entry alone now, is what draws it back (player.js BOSS_CAM).)
// (Patch 22: he walks you down at a giant's pace, 4.5 m/s, gaining on you running and losing you sprinting, turning his
// weight slowly round (turn, acc: creatures.js GIANT); moves: he makes his own, MOVE, rather than the common strike)
TYPES.minotaur = { name: 'The Minotaur', boss: true, moves: true, hp: [4500, 4500], block: 30, speed: [6 * FT, 6], turn: [0.65, 0.85], acc: [2, 5], sight: 90, dmg: [24, 30, 'slash'], reach: 5, r: 2.4, h: 10.5, size: 3.3, pace: 0.88, mob: [1, 1], heavy: true,
  weak: ['pierce'], resist: ['slash', 'blunt'], drops: [['sharpBone', 20, 30, 1], ['minotaurHide', 12, 12, 1], ['minotaurHead', 1, 1, 1]], thunder: 'big', helpers: 'skeleton', helpAt: 1500, help: [1, 3], stone: 0.5, bolt: 175 };
// (Patch 37: the Chimera's fight is its own, chimera-fight.js: moves, phases, what it takes and gives. Its body as long as it
// was but the reach of a blade found by its ribs rather than by the tail (body, r); it walks you down at 4.2 m/s)
TYPES.chimera = { name: 'The Chimera', boss: true, moves: true, think: chimeraThink, reel: chimeraReel, hp: [4600, 4600], block: 40, speed: [2.4, 5.6], turn: [0.6, 0.8], acc: [3.5, 7], sight: 100, dmg: [45, 56, 'pierce'], reach: 7.1, r: 2.8, h: 10.2, size: 3.8, body: [-5.2, 5.8], mob: [1, 1], heavy: true, poise: 9,
  weak: ['poison'], resist: ['slash', 'fire'], drops: [['dryadHeart', 20, 30, 1], ['chimeraHide', 1, 1, 1], ['chimeraHead', 1, 1, 1]], thunder: 'big', helpers: 'dryad', help: [1, 2], bossCam: true };
// a boss's coming, in seconds from the tribute (Trial.stage): the pillar of light rises (light), the beast drops into it
// from high metres up (drop) and lands (land), roars a while before it comes for you (roar), and the camera is yours again (done)
const ARRIVE = { light: 1.9, drop: 2.55, land: 2.95, high: 45, roar: 1.8, done: 5.6 };
// The Minotaur's moves, made for a giant against a small hero (Patch 22). Seconds, metres and m/s; where there are two,
// measured and enraged. rest: how long he stands after a move before the next.
//   roar:   the war cry's reach (r) and the stun it leaves (stun s), the ring taking ring s to get there; spent, he only
//           bellows you back (shove: its reach)
//   charge: pawing (paw s), then gathering speed (acc) to his top; turning at turn rad/s at first, almost none at the top;
//           the gore reaches horns m before him and wide m to either side of his middle; after max s or far m, or once
//           past you, he skids to a stop (skid: m/s² shed) and pants (pant s). A hero running (3.45 m/s) steps out of
//           it in under a second, so a sidestep late in it works
//   slam:   the blade bites ahead of him; the wave hurts all within core, a quarter as much at r
//   sweep:  the labrys across in front: reach m from his middle, arc rad either side of his heading
//   throw:  a block of the ruin size m across
//   tired:  spent after after big moves (charges, slams, roars, throws), for secs; after a charge into a wall, for wall
export const MOVE = {
  rest: [[1.1, 1.8], [0.5, 0.9]],
  roar: { r: 16, shove: 10, stun: 2, ring: 0.5, cd: [16, 21], t: 1.3 },
  charge: { paw: [1.3, 1], top: [11, 12.5], acc: 5.5, turn: [0.6, 0.12], horns: 2.2, wide: 1.6, max: 4.5, far: 48, skid: 7, pant: 1.6, dmg: [42, 46, 'pierce'], cd: [9, 12] },
  slam: { ahead: 6.5, core: 3.5, r: 13, dmg: [30, 38, 'blunt'], cd: [7, 10], t: 0.95 },
  sweep: { reach: 9, arc: 1.1, cd: [3.5, 5.5], t: 1 },
  throw: { size: 2.6, cd: [5, 7], t: 0.65 },
  tired: { after: [[2, 3], [3, 4]], secs: [[4, 5], [2.6, 3.2]], wall: [4.5, 3.5] },
};
// The fight's storm (Trial.storm): a bolt every every s; that share of them for you, where you stand, the ground there
// glowing and lifting warn s first, all of r m round it (never while you're stunned and can't get out of the way; stunned
// in one, it waits until you have grace s to run). (The user, 20 Dec: "twice as big… always start from the center of our
// hero… strike 2.5 times later… this way we can also lure the skeletons in there": it was 2.8 m, within 4 m of you, after
// 1.3 s.) A bolt hurts all that stands in it (dmg you, boss: the boss, unless its TYPES entry has a bolt of its own; the boss's dead it destroys)
const STORM = { every: [[2.6, 4.2], [1.5, 2.6]], near: [0.3, 0.45], warn: 3.25, grace: 2, r: 5.6, dmg: [14, 18, 'force'], boss: 35, lead: 0.3 };   // (lead: how long before a bolt lands its strike begins, lightning.js)
// Running from a fight (update, bossThink; the reviewer, 24 Nov: "no more fled from combat"): further than r metres from
// the arena's middle (half again the 70 at which a fight used to end) you're out of it, and back in it once within r - back.
// While you're out the fight waits: the beast walks back to within home metres of its arena's middle and stands there,
// healing heal of its health a second; no help rises and no bolt seeks you; and when you come back it takes you up again.
// Its leash is the fight's own reach and a little more (leash: past FLEE.r by that much, so it follows you over all the
// ground the fight counts): only a charge or a leap carrying it out past that turns it home, healing nothing, until it is
// back within FLEE.r - turn of its arena's middle, and then it comes for you again (bossThink).
const FLEE = { r: 105, back: 5, heal: 0.05, home: 10, leash: 10, turn: 20 };   // (home: the altar stands in the middle)
// The boss's help (help): n of its summoned dead (or dryads) in a wave and at most cap of them up at once, unless its TYPES
// entry says otherwise (help); a wave due with that many standing is let go by. (The Minotaur's, 19 Dec, the player: "tune out
// the skeletons to be a little bit less, halfway what we spawn right now": one where there were two, as often as before, so
// half of them in all, and three at once at most where there were six; his dozen come while he is stone, stone.js)
const HELP = { n: 2, cap: 6, every: 30, ring: 14 };
// a sweep is ducked only by a crouch begun within duck seconds of the blow: Valheim's dodge is timed, not held
const DUCK = 0.6;
// the block of stone in the Minotaur's hand as he winds up a throw
const ROCK_GEO = new THREE.DodecahedronGeometry(1.3, 0), ROCK_MAT = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.95, flatShading: true });
const TRIBUTE = { minotaur: { deerHide: 5, olive: 10 }, chimera: { dryadHeart: 3, pomegranate: 10 } };
// The Labyrinth's guards (labGuards): six of its dead (the user, 2 Dec: "spawn a little bit less"), two of them archers,
// one at each of its posts (world/labyrinth.js, spread as far apart as the maze lets them), there whenever you
// come within NEAR metres of a post while the maze stands, but never rising within SEEN metres of you; their levels (★)
// by post. One you destroy stays down until the next day dawns, then keeps its post again (Valheim's way: a place's guards
// come back in time); once the Minotaur's coming has brought the maze down none keeps a post (his own dead rise for him)
const GUARDS = { near: 115, seen: 30, lv: [0, 1, 0, 2, 0, 1], archers: [1, 4] };   // (archers: the posts that hold a skeleton archer)
const BOSS_NAME = { minotaur: 'the Minotaur', chimera: 'the Chimera' }, BOSS_HIS = { minotaur: 'his', chimera: 'its' }, BOSS_HEAD = { minotaur: 'Head', chimera: 'head' };
const POWER_OF = { minotaur: 'roar', chimera: 'claw' };
const big = (s) => s[0].toUpperCase() + s.slice(1);
// (of what a friend's computer says of a boss's move, what the move is made of: net/beasts.js bossRow)
const fields = (q) => { const o = {}; for (const k of TOLD) { const v = q[k]; if (v === undefined || v === null) continue; if (Array.isArray(v)) { if (v.length === 3 && v.every(Number.isFinite)) o[k] = new THREE.Vector3().fromArray(v); } else if (typeof v !== 'object') o[k] = v; } return o; };
// The Minotaur's Roar in the hero's own throat (the user, 21 Dec: "a bright explosion all around my hero, 10 times bigger than
// it is right now, and the stun on the enemies will be 10 times longer for all the enemies"; it had reached 15 m, for 4 s, a
// boss 1.5): the blast of light r metres out (nova.js), its wave going on to reach metres over secs, stunning whatever it
// passes for stun seconds, a boss for boss; those within near are hurt and thrown back by it too
export const ROAR = { r: 45, reach: 150, secs: 1.6, stun: 40, boss: 15, near: 15 };
export const POWERS = {
  roar: { name: "Minotaur's Roar", icon: 'zeus', cd: 300, desc: 'Press F: a blast of light that stuns every enemy around you.', what: 'A blast of light bursts out of you and stuns every enemy around you.' },
  claw: { name: "Chimera's Claws", icon: 'blessing', cd: 600, time: 300, desc: 'Press F: for five minutes your bare hands strike like the Chimera\'s claws.', what: 'For five minutes your bare hands strike like the Chimera\'s claws.' },
};

// A shaft of light out of the sky onto at (a Vector3): two soft cylinders of gold, wide at the top, that flare up and fade
// over a few seconds, then go. Made once at load and kept unseen over the air (render/over.js), so it costs nothing new
const BEAM = new THREE.Group(); BEAM.visible = false; over.add(BEAM); let beamT0 = 0;
for (const [r0, r1, k] of [[0.5, 6, 0.35], [0.18, 2.2, 0.7]]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 320, 24, 8, true).translate(0, 160, 0), airy(new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })));   // (one pass: added light needs no order)
  m.frustumCulled = false; m.onBeforeRender = () => { const t = (performance.now() - beamT0) / 1000; m.material.opacity = k * Math.min(1, t * 4) * (1 - Math.min(1, Math.max(0, (t - 1.8) / 2.6))); if (t > 4.6) BEAM.visible = false; }; BEAM.add(m);
}
const skyBeam = (at) => { BEAM.position.copy(at); beamT0 = performance.now(); BEAM.visible = true; };
// how big each of the trial's places is to the crosshair: its radius and height, metres (an altar on its steps, a trunk, a rock face, a chest)
const BODY = { altar: [1.3, 1.8], olympos: [1.2, 1.8], offering: [0.9, 2.8], summon: [1.6, 2.6], scrap: [1.3, 3], carving: [1.7, 3], loot: [0.65, 0.7], warning: [0.8, 2.2] };
export class Trial {
  constructor(g) {
    this.g = g; const st = (g.S.trial ||= { scraps: [], carvings: [], revealed: {}, down: {}, offered: {}, prayDay: -1, looted: [], power: null, powerCd: 0, guards: {}, olympos: false });
    this.st = st; this.boss = null; this.helperT = 0; this.bolts = []; this.marks = []; this.timers = []; this.caveGiants = [];
    const bar = document.createElement('div'); bar.id = 'bossBar'; bar.className = 'hidden'; bar.innerHTML = '<div class="bn"></div><div class="bb"><i></i></div>'; document.getElementById('hud').appendChild(bar); this.bar = bar;
    const pw = document.createElement('div'); pw.id = 'power'; pw.className = 'hidden'; document.getElementById('hud').appendChild(pw); this.pw = pw;
    g.onKill = (c) => this.onKill(c);
    { const od = g.onDeath; g.onDeath = () => { od?.(); if (this.boss || this.calling) this.fell = true; }; }   // (fallen in the fight: it ends once you're lifted up again, update)
  }
  // fn after secs of the game's own time (fight: behind a menu too), so what follows a moment after a blow or a prayer
  // keeps to the game's pace, held by a pause and slowed by slow motion as everything else is
  after(secs, fn) { this.timers.push({ t: secs, fn }); }
  tick(dt) { for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; if ((q.t -= dt) <= 0) { this.timers.splice(i, 1); q.fn(); } } }
  // ---- what E does at the trial's places
  // (X: the crosshair, and then only what it is on: crosshair.js; without it the nearest in reach)
  interactable(pos, X) {
    const S = this.g.structures; if (!S) return null;
    let best = null, bd = Infinity; for (const u of S.uses) { const d = Math.hypot(u.at.x - pos.x, u.at.z - pos.z); if (!(d < u.r) || Math.abs(u.at.y - pos.y) > 4) continue; const c = u.center || u.at, [r, h] = BODY[u.kind] || [0.8, 1.6], t = X ? X.post(c.x, u.at.y, c.z, r, h) : d; if (t !== null && t < bd) { bd = t; best = u; } }
    if (!best) return null; const o = this.does(best); if (o) o.t = bd; return o;
  }
  // what E does at one of them
  does(u) {
    const st = this.st, inv = this.g.inv;
    if (u.kind === 'altar') return { label: st.prayDay === this.g.S.day ? 'Zeus has heard you today' : 'Pray to Zeus', sub: 'Altar of Zeus', use: () => this.pray(u) };
    if (u.kind === 'olympos') return st.olympos ? { label: 'The island already lies open before you', sub: 'Altar of Zeus on Olympos', use: () => this.g.hud.toast('Zeus has already opened your eyes: the whole island is on your map (<span class="kbd">M</span>).') }
      : { label: 'Pray to Zeus', sub: 'Altar of Zeus on Olympos', use: () => this.prayOlympos(u) };
    if (u.kind === 'offering') { const head = u.boss + 'Head'; if (st.offered[u.boss]) return { label: `${ITEMS[head].name} offered`, sub: POWERS[u.boss === 'minotaur' ? 'roar' : 'claw'].name, use: () => this.choosePower(u.boss) };
      return { label: inv.count(head) ? `Offer the ${ITEMS[head].name.toLowerCase()}` : `A place for the head of ${BOSS_NAME[u.boss]}`, sub: 'Offering stand', use: () => this.offer(u) }; }
    if (u.kind === 'warning') return { label: 'Read the stone', sub: 'Standing stone', use: () => this.g.hud.toast(`The letters are old and deep: <b>${u.says}</b>`) };   // (world/deadlands.js)
    if (u.kind === 'loot') return st.looted.includes(u.id) ? { label: 'Empty', sub: 'Old chest', use: () => {} } : { label: 'Search the old chest', sub: u.sub || 'Abandoned house', use: () => this.loot(u) };
    if (u.kind === 'scrap') return st.scraps.includes(u.id) ? { label: 'You already copied these marks', sub: this.nextHint('scraps'), use: () => this.pointNext('scraps', true) } : { label: 'Copy the carved marks', sub: 'Ancient olive', use: () => this.clue(u, 'scraps', 'oliveScrap') };
    if (u.kind === 'carving') return st.carvings.includes(u.id) ? { label: 'You already took this carving', sub: this.nextHint('carvings'), use: () => this.pointNext('carvings', true) } : { label: 'Take a rubbing of the carving', sub: 'Giant cave', use: () => this.clue(u, 'carvings', 'caveCarving') };
    if (u.kind === 'summon') {
      if (st.down[u.boss]) return { label: 'The altar is silent', sub: `${BOSS_NAME[u.boss][0].toUpperCase() + BOSS_NAME[u.boss].slice(1)} is no more`, use: () => {} };
      if (this.boss || this.calling) return { label: 'The fight is on', sub: '', use: () => {} };
      if (st.paid?.[u.boss]) return { label: `Call ${BOSS_NAME[u.boss]} again`, sub: 'Your tribute still lies on the altar', use: () => this.summon(u) };
      const T = TRIBUTE[u.boss], txt = Object.entries(T).map(([id, n]) => `${n} ${ITEMS[id].name.toLowerCase()}${n > 1 && !ITEMS[id].name.endsWith('s') ? 's' : ''}`).join(' and ');
      return { label: inv.has(T) ? `Lay the tribute: ${txt}` : `The altar asks for ${txt}`, sub: `Altar of ${BOSS_NAME[u.boss]}`, use: () => this.summon(u) };
    }
    return null;
  }
  // Kneel at the altar and pray a few seconds (game/acts.js); stand up first and Zeus doesn't hear you
  pray(u) {
    const g = this.g; if (this.st.prayDay === g.S.day) { g.hud.toast('Zeus has already blessed you today. Come back tomorrow.'); return; }
    if (g.acts?.pose?.kind === 'pray') return;
    if (!g.acts?.pray(u.at, { onDone: () => this.bless(u), onCancel: () => g.hud.toast('You rose before Zeus answered. Kneel again (<span class="kbd">E</span>) and stay still to pray.') })) this.bless(u);
  }
  get blessReady() { return this.st.prayDay !== this.g.S.day; }
  // Zeus answers: his bolts down onto you, three of them, and then his blessing is on you (render/blessfx.js)
  bless(u) {
    const g = this.g; if (this.st.prayDay === g.S.day) return; this.st.prayDay = g.S.day;
    blessStrike(g.player.pos, () => { g.player.stats.add('zeusBlessing'); g.player.stats.heal(99); burst(g.player.pos.clone().setY(g.player.pos.y + 1.2), { color: 0xffe08a, n: 40, speed: 3, size: 0.07, grav: -3, life: 1.6 }); addShake(0.3);
      g.hud.region("Zeus's Blessing", 'Your strength grows for a while'); });
    // (the first prayer, before any olive is found: Zeus shows the way to the nearest marked olive, on the map and compass)
    const st = this.st; if (!st.scraps.length && !st.revealed.labyrinth && !st.shown) { st.shown = true; const s = this.remaining('scraps')[0];
      if (s) this.after(3.5, () => { g.map?.reveal(s); g.hud.toast(`Zeus shows you an <b>ancient olive</b> where the old ones carved the way, about ${Math.round(Math.hypot(s.x - g.player.pos.x, s.z - g.player.pos.z))} m off. It's on your map and compass.`); g.sound?.('reveal'); }); }
  }
  // The old altar on the top of Olympos, an Easter egg (no step of the guide and nothing the owl says leads there): praying
  // at it once opens the whole island, the map uncovered everywhere and every place of the trial marked on it (the
  // abandoned town isn't one: map.sites leaves it to be come upon, uncovered but unmarked). Zeus answers with a shaft of
  // light on the altar and a crack of thunder, and the map opens to show it. Kept in the save (st.olympos).
  prayOlympos(u) {
    const g = this.g; if (this.st.olympos || g.acts?.pose?.kind === 'pray') return;
    if (!g.acts?.pray(u.at, { onDone: () => this.reveal(u), onCancel: () => g.hud.toast('You rose before Zeus answered. Kneel again (<span class="kbd">E</span>) and stay still to pray.') })) this.reveal(u);
  }
  reveal(u) {
    const g = this.g, m = g.map; if (this.st.olympos) return; this.st.olympos = true;
    m.fctx.clearRect(0, 0, m.fog.width, m.fog.height); for (const s of m.sites()) m.know(s);
    skyBeam(u.at); burst(u.at.clone().setY(u.at.y + 1.8), { color: 0xffe08a, n: 90, speed: 5, size: 0.09, grav: -2, life: 2.4 });
    g.flashSky(0.7); addShake(0.6); g.sound?.('thunder', 1.5); this.after(1.2, () => g.sound?.('reveal'));
    g.hud.region('Zeus opens your eyes', 'The whole island lies before you');
    this.after(3.2, () => { g.hud.toast('Zeus opens your eyes: the whole island lies before you. Every place is on your map now.'); if (!m.open && !g.hud.open && !g.player.dead) m.toggle(true); });
  }
  loot(u) { const g = this.g; g.acts?.reach(); this.st.looted.push(u.id); for (const [id, n] of u.items) g.give(id, n); if (u.lid) u.lid.rotation.x = -1.2; g.sound?.('chest'); }
  clue(u, key, item) {
    const g = this.g; this.st[key].push(u.id); u.taken = true; g.give(item, 1); burst(u.at.clone().setY(u.at.y + 1.4), { color: 0xffe7a0, n: 16, speed: 1.4, grav: -1.5 });
    const n = this.st[key].length, boss = key === 'scraps' ? 'labyrinth' : 'chimera';
    if (n < 3) {
      g.hud.toast(key === 'scraps' ? `The marks are part of a map. <b>${n} of 3</b> pieces.` : `A carving of the forest and a beast. <b>${n} of 3</b> pieces.`);
      this.after(1.8, () => this.pointNext(key)); return;
    }
    if (this.st.revealed[boss]) return;
    this.st.revealed[boss] = true;
    g.hud.region(boss === 'labyrinth' ? 'The Labyrinth' : "The Chimera's Shrine", boss === 'labyrinth' ? 'The pieces fit: far in the east, in Skotos. The way is marked on your map' : 'The carvings fit: the Chimera\'s lair is marked on your map');
    g.sound?.('reveal'); g.map?.reveal(SITES[boss]);
  }
  // The clue sites not yet done, by distance from the player
  remaining(key) {
    const P = this.g.player.pos, list = key === 'scraps' ? SITES.olives.map((s, i) => [s, 'olive' + i]) : SITES.caves.map((s, i) => [s, 'cave' + i]);
    return list.filter(([, id]) => !this.st[key].includes(id)).map(([s]) => s).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
  }
  nextHint(key) { const done = this.st[key].length; if (done >= 3) return key === 'scraps' ? 'The Labyrinth is on your map' : "The Chimera's shrine is on your map"; return `${done} of 3 · the next is marked on your map`; }
  // Each piece shows where to find another: mark the nearest one not yet done on the map and compass
  pointNext(key, again) {
    if (this.st[key].length >= 3) return; const s = this.remaining(key)[0]; if (!s) return;
    const known = this.g.map?.isKnown(s); this.g.map?.reveal(s);
    const d = Math.round(Math.hypot(s.x - this.g.player.pos.x, s.z - this.g.player.pos.z));
    if (!known || again) this.g.hud.toast(key === 'scraps' ? `The marks point to another <b>ancient olive</b>, about ${d} m away. It's on your map and compass.` : `The carving shows another <b>Giant cave</b>, about ${d} m away. It's on your map and compass.`);
  }
  // (the tribute laid, or already lying there from a fight that ended without the kill: st.paid; while the fight is on
  // it's st.fight, saved, so a game left mid-fight finds it on the altar again: save.js)
  summon(u) {
    const g = this.g, T = TRIBUTE[u.boss], st = this.st; if (this.boss || this.calling) return;   // (not while a beast is on its way or fighting)
    const net = g.net?.on ? g.net : null; if (st.paid?.[u.boss]) { if (!net) delete st.paid[u.boss]; } else if (!g.inv.has(T)) { g.hud.toast('You don\'t have the tribute yet'); return; } else g.inv.takeMats(T);
    if (net) { (st.paid ||= {})[u.boss] = true; net.tellAll('call', { boss: u.boss }); }   // (with friends: paid for until it is killed, whoever leaves meanwhile)
    st.fight = u.boss; this.comes(u);
    g.acts?.kneel(u.center, 2.8);   // (kneeling while the beast is called)
  }
  // (a friend has laid the tribute: it comes for you as well, if you are anywhere near)
  called(kind) { const u = this.g.structures?.uses?.find((q) => q.kind === 'summon' && q.boss === kind); if (!u || this.boss || this.calling || this.g.player.pos.distanceTo(u.center) > 260) return; this.comes(u); this.arrival.theirs = true; }
  comes(u) {
    const g = this.g; this.fell = false; g.sound?.('summon'); this.calling = u.boss;   // (the beast is on its way: its music starts now, audio/music.js)
    gatherStorm(); g.flashSky(0.5); addShake(0.4);   // (Zeus's storm rolls in over the arena: weather.js, and the bolts, storm)
    dust(u.center.clone().setY(u.center.y + 1), 40, 0x6a5a48, 0.9);
    g.hud.region(u.boss === 'minotaur' ? 'The Minotaur' : 'The Chimera', u.boss === 'minotaur' ? 'Lord of the Labyrinth' : 'The beast of three natures');
    this.arrival = { u, t: 0, at: (u.land || u.center).clone(), did: {} }; g.player.focus = this.arrival.at;
    if (TYPES[u.boss]?.think) warmKind(u.boss); if (TYPES[u.boss]?.helpers) warmKind(TYPES[u.boss].helpers);   // (its help's shaders made while it comes down, not as the first wave rises: models.js)
  }
  // ---- the boss's coming (ARRIVE, seconds after the tribute is laid): the ground shakes harder and harder, dust and grit
  // falling from the walls; a pillar of light rises where it will come down, and it drops out of the sky inside it, roaring;
  // it lands with a blast (a flash, a shockwave racing out along the ground, rocks and chunks flung out, a moment of slow
  // motion), and the place breaks (structures.js ruin: walls falling, columns toppling, the floor cracked round a crater),
  // knocking you off your feet if you're close; it stands and roars, and the fight is on. The camera turns to watch it
  // (player.focus) and, for the Chimera, draws back to take it in (player.bossCam). Run from fight(), behind a menu too.
  stage(dt) {
    this.presence(dt);
    const A = this.arrival; if (!A) return; const g = this.g, P = g.player, u = A.u, at = A.at, once = (k) => !A.did[k] && (A.did[k] = true), t = (A.t += dt);
    if (t < ARRIVE.land) rumble(0.18 + 0.4 * Math.min(1, t / ARRIVE.land) ** 2);
    if (once('quake')) g.sound?.('quake', { dur: ARRIVE.land });
    if (t < ARRIVE.land && Math.random() < dt * 14) {   // (dust and grit shaken down off whatever stands round the arena)
      const a = Math.random() * 6.283, r = 8 + Math.random() * 14, p = u.center.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.3 + Math.random() * 2.5, Math.sin(a) * r));
      dust(p, 2, 0x6e6254, 0.35); burst(p, { color: 0x8f8678, n: 3, speed: 1, size: 0.07, up: 0.5 }); }
    if (t > 1.0 && once('thunder')) { g.sound?.('thunder', 1.2); g.flashSky(0.35); }
    if (t > ARRIVE.light && once('light')) { pillar(at, { rise: ARRIVE.drop - ARRIVE.light, high: 80, r: u.boss === 'chimera' ? 4 : 3 }); g.flashSky(0.7); }
    if (t > ARRIVE.drop && once('drop')) {   // out of the sky, roaring
      this.calling = null; if (A.theirs) { A.c = this.boss?.far ? this.boss : null; g.sound?.('roar', { boss: true, long: true, at }); } else {
      const c = g.creatures.spawn(u.boss, at.x, at.z, { level: 0, boss: true, aware: true }); c.state = 'chase'; c.arena = u.center.clone(); if (u.boss === 'minotaur') { c.arena.navR = LAB_R + 8; c.arena.fleeR = LAB_R + 9; } this.begin(c, u.boss);   // (navR: the hunters' grids cover the whole fallen Labyrinth, nav.js; fleeR: the fight's reach, all of it)
      c.yaw = Math.atan2(P.pos.x - at.x, P.pos.z - at.z); c.intro = 99; c.ctl = { want: 0, at, air: ARRIVE.high }; A.c = c; bossAura(c);
      g.sound?.('roar', { boss: true, long: true, at }); this.bar.classList.remove('hidden'); this.barName(); } }
    if (A.c && !A.landed && !A.theirs) { const k = Math.min(1, (t - ARRIVE.drop) / (ARRIVE.land - ARRIVE.drop)); A.c.fall = ARRIVE.high * (1 - k * k); }
    if (t > ARRIVE.land && once('land')) {   // the blast
      const c = A.c; A.landed = true; if (c && !c.far) { c.fall = undefined; c.intro = ARRIVE.roar; }
      blast(at, { reach: u.boss === 'chimera' ? 44 : 40 }); g.sound?.('blast', { at }); g.flashSky(1); punch(1, { x: P.pos.x - at.x, z: P.pos.z - at.z }); addShake(1); slowMo(0.7, 0.3);
      burst(at.clone().setY(at.y + 1), { color: 0x7d7062, n: 70, speed: 16, size: 0.45, life: 2.6, grav: 16, up: 11, spread: 1.4 });   // (rocks and chunks flung out)
      burst(at.clone().setY(at.y + 0.5), { color: 0x5e554b, n: 30, speed: 10, size: 0.6, life: 2.2, grav: 18, up: 7 }); spark(at.clone().setY(at.y + 1), 30);
      dust(at.clone().setY(at.y + 1), 24, 0x6e6254, 1);
      g.structures?.ruin?.(u.boss === 'chimera' ? 'chimera' : 'labyrinth', { live: true }); (this.st.broken ||= {})[u.boss === 'chimera' ? 'chimera' : 'labyrinth'] = true;
      // (near it, you're thrown off your feet: the further, the gentler)
      const d = Math.hypot(P.pos.x - at.x, P.pos.z - at.z), k = Math.max(0, 1 - d / 22);
      if (k > 0 && !P.dead) { const dir = new THREE.Vector3(P.pos.x - at.x, 0, P.pos.z - at.z).normalize(); g.acts?.hurt?.(30); P.hv.addScaledVector(dir, 6 + 10 * k); P.vel.y = 3 + 4 * k; P.onGround = false; if (k > 0.4) P.stats.add('stunned', 0.8); }
    }
    if (A.landed && t < ARRIVE.land + 0.25) askLight(at.clone().setY(at.y + 4), 60, 70, 0xffe2b0, undefined, false);   // (the flash lighting the ruin)
    if (t > ARRIVE.done) { this.arrival = null; P.focus = null; }
  }
  // a fight over without the kill: the tribute stays on the altar (and the beast's dead go back into the ground)
  unpaid() { const st = this.st; for (const k of [...this.g.creatures.list]) if (k.summoned && !k.dead && k.far) this.g.creatures.remove(k); if (st.fight) { (st.paid ||= {})[st.fight] = true; delete st.fight; } for (const k of [...this.g.creatures.list]) if (k.summoned && !k.dead) this.g.creatures.remove(k); }
  // the fight is on: the first wave of help 30 seconds from now (or sooner: helpAt)
  // (stone: the share of its health at which it turns to stone, stone.js, below which nothing takes it before then: floor)
  begin(c, kind) { this.boss = c; this.bossKind = kind; this.helperT = HELP.every; this.waves = 0; this.away = false; c.floor = c.T.stone ? c.max * c.T.stone : 0; this.barName(); }
  // A move broken off (you left, it ran past its leash, it died, the fight ended): what it had out goes with it, the rock
  // in its hand and the glow on the ground where a blow was to land
  cancelMove(c) { const m = c?.move; if (!m) return; if (m.rock) { this.g.scene.remove(m.rock); m.rock = null; } m.mark?.done(); m.stop?.(); c.move = null; c.ctl = null; }
  // the fight over without the kill (you fell): the beast gone, its help and its bolts with it, the sky clearing, the
  // tribute left on the altar
  end() { if (this.boss && !this.boss.far && this.g.net?.on) this.g.net.tellAll('lost', { id: this.boss.id }); const c = this.boss; this.cancelMove(c); stoneEnd(c); this.healBar(false); this.unspend(c); this.calm(); this.g.creatures.remove(c); for (const k of [...this.g.creatures.list]) if (k.summoned) this.g.creatures.remove(k); this.boss = null; this.away = false; this.barName(); this.bar.classList.add('hidden'); setWeather(null); this.unpaid(); bossAura(null); }
  // A fight on, as the owl hears it (owl.js keeps quiet through it): a beast on its way or fighting, even while you're out
  // of its reach (the user, 25 Nov: she waits until it's dead), and its end until its ashes have blown away (presence)
  get fighting() { return !!this.calling || !!this.arrival || (!!this.boss && !this.boss.dead) || !!this.dying; }
  // a wave of help: two of the boss's helpers (the Minotaur's: one) rising at the arena's edge, not right beside you, and the next in 30 seconds;
  // none while as many as it may have (HELP.cap) still stand (only as many as bring it up to that), each on ground its body fits (the man's
  // grid, nav.js free), never inside a wall or a boulder
  help(c) {
    const g = this.g, P = g.player.pos, risen = []; this.helperT = HELP.every;
    const up = g.creatures.list.filter((k) => k.summoned && !k.dead).length, [most, cap] = c.T.help || [HELP.n, HELP.cap], n = Math.min(most, cap - up); if (n <= 0) { this.skipped = (this.skipped || 0) + 1; return; }
    this.waves++; if (g.net?.on) g.net.tellAll('say', { k: 'help', n }); const G = g.creatures.nav.man;
    for (let i = 0; i < n; i++) {
      let at = null; for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28; let x = c.arena.x + Math.cos(a) * HELP.ring, z = c.arena.z + Math.sin(a) * HELP.ring;
        if (G.ok && G.cell(x, z) >= 0) { const q = G.free(x, z); if (q < 0) continue; x = G.cx(q); z = G.cz(q); } at = { x, z }; if (Math.hypot(x - P.x, z - P.z) > 6) break; }   // (else the last that fits, beside you or not)
      if (!at) continue; const { x, z } = at;
      const h = g.creatures.spawn(c.T.helpers, x, z, { summoned: true, aware: true }); h.state = 'chase'; dust(h.pos.clone().setY(h.pos.y + 0.5), 14, 0x8a7a68, 0.5); risen.push(h.pos.clone());
      if (c.T.helpers === 'skeleton') FX.riseFx(h.pos.clone());   // (grave-light as the dead claw their way up)
    }
    // (the Chimera's goat head casts its spell: signs flaring on the ground round it, its light streaming off to the forest's own)
    if (c.T.helpers === 'dryad') { const back = c.body.point?.('spine3')?.add(new THREE.Vector3(0, 2.5, 0)) || c.pos.clone().setY(c.pos.y + c.T.h); FX.goatSpellFx(back, c.pos.clone(), risen); g.sound?.('goatSpell', { at: back }); }
    this.helpSaid(c, n);
  }
  helpSaid(c, n) {
    this.g.hud.toast(c.T.helpers === 'skeleton' ? n > 1 ? 'The dead of the Labyrinth rise to fight for their master' : 'One of the Labyrinth\'s dead rises to fight for its master' : 'Dryads answer the Chimera\'s call');
  }
  // (end: how it ended on the friend's computer that ran it, or nothing: net/beasts.js)
  onKill(c, end) {
    if (c.labPost !== undefined) (this.st.labDead ||= {})[c.labPost] = this.g.S.day;   // (a guard down: back at its post tomorrow)
    if (c !== this.boss) return;
    // (and the storm breaks: the clouds part and the sun comes through, weather.js)
    const g = this.g, P = g.player; this.st.down[this.bossKind] = true; delete this.st.fight; if (g.net?.on && this.st.paid) delete this.st.paid[this.bossKind]; this.cancelMove(c); this.healBar(false); this.unspend(c); this.calm();
    const was = !!c.stone; stoneEnd(c); this.boss = null; this.away = false; this.bar.classList.add('hidden'); breakStorm();
    // (the killing blow: a hard jolt and a moment of slow motion; then its end, and what it leaves: bossend.js)
    this.st.power = POWER_OF[this.bossKind]; this.st.powerCd = 0;   // (his power is yours from here on, kept in the save; it is seen to come to you at the end of his: ascend.js)
    punch(1, { x: P.pos.x - c.pos.x, z: P.pos.z - c.pos.z }); addShake(0.8); slowMo(was ? 0.2 : 0.45, 0.35); this.dying = startEnd(this, c, end); if (!c.far) decide(this, c, this.dying);
    for (const k of g.creatures.list) if (k.summoned && !k.dead && !k.far) g.creatures.hurt(k, [[9999, 'force']], null);
    g.map?.reveal(SITES.temple);
  }
  endSaid() { const E = this.dying; return E ? { e: [+E.yaw.toFixed(3), +(E.back || 0).toFixed(2)] } : null; }
  // ---- in company (net/beasts.js): a boss a friend's computer runs. joined: it has come within your sight, and the fight is yours
  // as well; follow: what it is doing, each frame, by what its owner says; passed: it has turned from you to a friend; took: it
  // has turned to you; lost: the fight is over without the kill; dropBoss: another's copy of the fight is the one that counts
  joined(c) {
    this.calling = null; this.boss = c; this.bossKind = c.type; this.away = false; this.fell = false; this.helperT = HELP.every; this.waves = 0; c.lastN = 0; if (!c.arena) c.arena = c.pos.clone(); bossAura(c); if (this.arrival) this.arrival.c = c; else gatherStorm({ fast: 3 });
    this.barHeal = undefined; this.barTired = undefined; this.bar.querySelector('.bb').style.boxShadow = ''; this.tiredBar(false); this.bar.classList.remove('hidden'); this.barName();
  }
  dropBoss() { const c = this.boss; if (!c) return; this.cancelMove(c); stoneEnd(c); this.calm(); this.boss = null; this.g.creatures.remove(c); bossAura(null); }
  lost() { const c = this.boss; if (!c) return; if (c.far) { this.end(); this.g.hud.toast(`${big(BOSS_NAME[this.bossKind])} has beaten you all. The tribute still lies on the altar.`); } }
  passed(c) { c.lastN = c.moveN; delete this.st.fight; this.healBar(false); this.tiredBar(false); this.away = false; }
  took(c, t) { this.boss = c; this.bossKind = c.type; this.st.fight = c.type; this.fell = false; this.away = false; this.helperT = Number.isFinite(t.helperT) ? t.helperT : HELP.every * 0.7; this.waves = t.waves ?? 1; c.rest = Math.max(c.rest || 0, 0.5); if (c.enraged && c.T.stone && !c.stone) { c.stoned = true; c.floor = 0; } c.next = null; c.state = 'chase'; c.intro = Math.min(c.intro || 0, 1); c.fall = undefined; if (c.ch) { c.ch.rest = Math.max(c.ch.rest || 0, 0.6); this.runL = null; } this.barName(); }
  // (x: the word shown just now, late seconds old; last: the newest there is, which where a blow is to fall is taken from at once)
  follow(c, x, late, last) {
    const S = x.s, F = x.c; if (F && Array.isArray(F) && c.T.think) chimeraTold(this, c, F);
    if (S && Array.isArray(S)) { if (!c.stone && !c.stoned) stoneStart(this, c); const s = c.stone; if (s) { s.wave = S[3] | 0; s.up = !!S[4]; s.left = S[5] | 0; if (S[0] === 'wake' && s.ph === 'waves') { s.ph = 'wake'; s.t = 0; s.did = {}; } if (S[0] !== 'kneel' && s.ph === 'kneel' && s.t < 3) s.t = 3; } }
    else if (c.stone) stoneOver(this, c);   // (his waking never seen here, a word lost on the way or this computer held up: he is out of it all the same)
    const q = x.m, m = c.move; if (!q) { if (m?.n !== undefined && (m.k === 'charge' || (m.e || 0) < (m.dur || 0) - 0.35)) this.cancelMove(c); return; } if (typeof q.k !== 'string') return;
    if (q.n !== c.lastN) { c.lastN = q.n; if (m && m.n === undefined && m.k === q.k) m.n = q.n; else { if (m) this.cancelMove(c); const o = { ...fields(q), n: q.n, k: q.k, ph: 0, np: q.ph, e: Math.max(0, q.e + late), hit: q.h, dur: q.u, ...(q.t !== undefined ? { t: q.t - late } : {}) }; if (c.T.think) chimeraMove(this, c, q.k, { ...o, told: true }); else c.move = o; } }
    const M = c.move; if (!M || M.n !== q.n) return; M.np = q.ph; Object.assign(M, fields(last?.m?.n === q.n ? last.m : q)); M.hit = q.h; M.dur = q.u; const e = q.e + late; if (Math.abs(M.e - e) > 0.2) { if (M.t !== undefined) M.t -= e - M.e; M.e = e; }
  }
  laidBy(c, d) { chimeraLaid(this, c, d); }
  told2(d) { const c = this.boss; if (d.k === 'help') this.helpSaid(c, d.n | 0); else if (d.k === 'wave') waveSaid(this, d.n | 0); }
  // a friend's roar, as it is seen and heard from where you are
  roarSeen(p) { const at = p.clone().setY(p.y + 1.2); nova(at, { r: ROAR.r, secs: 1.3, sparks: 800, ground: p.y }); boom(at, { reach: ROAR.reach, secs: ROAR.secs }); ring(p.clone(), { reach: ROAR.r, time: 0.9, k: 1, color: 0xffd080 }); cracks(p.clone(), { r: 5, life: 12 }); addShake(0.6 * Math.max(0, 1 - p.distanceTo(this.g.player.pos) / 80)); this.g.sound?.('roar', { long: true, at }); this.g.sound?.('nova', { at }); }
  offer(u) {
    const g = this.g, head = u.boss + 'Head'; if (!g.inv.count(head)) { g.hud.toast(`Only the head of ${BOSS_NAME[u.boss]} belongs here`); return; }
    g.inv.take(head, 1); this.st.offered[u.boss] = true; this.mountHead(u); g.acts?.kneel(u.at, 2.6);   // (kneeling as Zeus answers)
    const tier = u.boss === 'minotaur' ? 1 : 2; g.S.tier = Math.max(g.S.tier || 0, tier);
    this.st.power = POWER_OF[u.boss]; this.st.powerCd = 0;
    g.flashSky(0.6); addShake(0.6); burst(u.at.clone().setY(u.at.y + 2), { color: 0xffe08a, n: 60, speed: 4, size: 0.08, grav: -2, life: 2 }); g.sound?.('thunder'); this.after(0.9, () => g.sound?.('reveal'));
    const P = POWERS[this.st.power];
    g.hud.region('Zeus accepts the head', `${P.name} is ready again. Press F to use it.`);
    this.after(4.5, () => g.hud.toast(tier === 1 ? 'You can now work <b>lightstone</b>: new weapons, the pelta shield, lightstone arrows and Cretan armour at the workbench.' : 'You can now make the <b>Cretan bow</b>, the <b>lightstone sword</b> and bronze <b>Corinthian armour</b>. Zeus\'s storm over Valtos still holds: that trial is yet to come.'));
    g.crafting.discover(); this.drawPower();
  }
  powerOf(kind) { return POWERS[POWER_OF[kind]]; }
  choosePower(boss) { this.st.power = POWER_OF[boss]; this.g.hud.toast(`Power set: <b>${POWERS[this.st.power].name}</b>`); this.drawPower(); }
  // the head on its stand (on offering, and for heads offered before, as the save loads): the boss's own (bossHead), or
  // a carved one without the pack
  mountHead(u) {
    if (u.mounted) return; u.mounted = true;
    bossHead(u.boss).catch((e) => { console.warn(u.boss, 'head failed', e); return null; }).then((h) => u.mount.add(h ? h.clone() : carvedHead(u.boss)));
  }
  // ---- powers (F)
  usePower() {
    const g = this.g, st = this.st; if (!st.power) { g.hud.toast('No power yet. Defeat a boss and its power is yours.'); return; }
    if (st.powerCd > 0) { g.hud.toast(`${POWERS[st.power].name} returns in ${Math.ceil(st.powerCd)}s`); return; }
    st.powerCd = POWERS[st.power].cd; const P = g.player;
    if (st.power === 'roar') {
      const at = P.pos.clone().setY(P.pos.y + 1.2 * P.hero.k); g.acts?.roar();
      nova(at, { r: ROAR.r, secs: 1.3, sparks: 800, ground: P.pos.y }); boom(at, { reach: ROAR.reach, secs: ROAR.secs }); flare(at, 20, 1, 0.5); g.flashSky?.(0.8); ring(P.pos.clone(), { reach: ROAR.r, time: 0.9, k: 1, color: 0xffd080 }); ring(P.pos.clone(), { reach: ROAR.reach, time: ROAR.secs, k: 0.7 });
      cracks(P.pos.clone(), { r: 5, life: 12 }); punch(1, { x: Math.sin(P.camYaw), z: Math.cos(P.camYaw) }); addShake(1); g.sound?.('roar', { long: true }); g.sound?.('nova');
      this.wave = { at, t: 0, hit: new Set() }; if (g.net?.on) g.net.tellAll('roar', [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)]);
      g.hud.region("Minotaur's Roar", '');
    } else { P.stats.add('claws', POWERS.claw.time); g.hud.toast('Your hands harden into <b>claws</b>'); }
    this.drawPower();
  }
  // the roar's wave as it goes out (its dome in the air, bossfx.js boom, goes at the same pace): each creature it comes to is
  // stunned where it stands, those close by hurt and thrown back; a boss spent and heaving, as after its run of big moves
  // (never the ones no blow can touch: the Minotaur of stone, the Chimera burning)
  roarStep(dt) {
    const W = this.wave; if (!W) return; W.t += dt; const g = this.g, u = Math.min(1, W.t / ROAR.secs), R = ROAR.reach * (1 - (1 - u) ** 1.7);
    for (const c of [...g.creatures.list]) { const d = c.pos.distanceTo(W.at); if (c.dead || W.hit.has(c) || d > R) continue; W.hit.add(c);
      if (d < ROAR.near) g.creatures.hurt(c, [[5, 'force']], W.at, { knock: 1 }); if (c.dead) continue;
      if (c.boss) this.reel(c, ROAR.boss); else g.creatures.stun(c, ROAR.stun); }
    if (u >= 1) this.wave = null;
  }
  drawPower() {
    const st = this.st; if (!st.power) { this.pw.classList.add('hidden'); return; } const P = POWERS[st.power];
    this.pw.classList.remove('hidden'); this.pw.innerHTML = `${icon(P.icon)}<span><b>${P.name}</b>${st.powerCd > 0 ? `${Math.ceil(st.powerCd)}s` : '<span class="kbd">F</span> ready'}</span>`;
  }
  bossName(k = this.bossKind) { return big(BOSS_NAME[k]); }
  // ---- boss behaviour. A giant boss walks you down and makes its moves, each on its own timer: every move opens with a
  // wind-up you can read from the boss camera (and get out of the way of), and while it runs it steers the boss (c.ctl:
  // its speed, heading, how fast it may turn). A move with a clip of its own (models.js BLOWS: the roar, the slam, the
  // sweep, the throw, claws, sting, fire) takes its timing from it: the blow lands, the rock leaves the hand, the fire
  // comes when the clip's moment does (m.hit), and the move lasts until the clip has settled (m.dur). After each move it
  // stands a moment (c.rest) before the next. Its big moves tire it (c.fatigue): after a few of them, or a charge into a
  // wall, it is spent (tired): it stops, heaving for breath, glowing faintly, and takes blows half again as hard, then
  // bellows you back and comes on. Below half health a boss is enraged: a lightning strike and a roar, quicker moves,
  // shorter rests and spent windows, harder blows, and (the Chimera) help from the forest at once.
  //   Minotaur (MOVE): a war cry that stuns anyone it reaches, a bull charge (paw, accelerate, can't turn; dazed and spent
  //             if he runs into a wall, skidding round and panting if he misses), a labrys slam that sends a shockwave
  //             round where it bites, a sweep of the labrys in front, and rubble thrown at anyone keeping their distance.
  //   Chimera:  chimera-fight.js (TYPES think): its three heads' moves, its phases and its openings.
  bossThink(c, dt, d) {
    const g = this.g, P = g.player, T = c.T, toP = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z);
    c.cd ||= { charge: 4, slam: 2, roar: 7, throw: 4, sweep: 1 };
    for (const k in c.cd) c.cd[k] -= dt * (c.enraged ? 1.35 : 1);
    c.rest = Math.max(0, (c.rest || 0) - dt); c.ctl = null; this.crouchE = P.sneaking ? (this.crouchE ?? 99) + dt : 0;   // (how long you've been crouched: a sweep is ducked only by a fresh crouch, DUCK)
    if (c.far) {   // (a friend's computer runs it: only what it is doing is played, and its blows met: follow)
      if (c.fall !== undefined) return 'idle'; if (c.intro > 0) return 'roar'; if (c.stone) return 'idle'; if (c.T.think) return c.T.think(this, c, dt, d, toP);
      return c.move ? this.runMove(c, c.move, dt, d, toP) : c.state === 'attack' ? (g.creatures.swing(c, dt, P, P.pos, d), 'attack') : null; }
    // coming down out of the sky, then standing and roaring before the fight (stage)
    if (c.fall !== undefined) { c.ctl = { want: 0, air: c.fall, face: c.yaw, snap: true }; return 'idle'; }
    if (c.intro > 0) { c.intro -= dt; c.ctl = { want: 0, face: toP }; return 'roar'; }
    // at half his health he turns to stone, and stands so until his dead are beaten (stone.js)
    if (c.T.stone && stoneDue(c)) stoneStart(this, c);
    if (c.stone) { c.ctl = { want: 0, face: c.yaw, dec: 14 }; return 'idle'; }
    if (c.T.think && c.ch?.slain) return c.T.think(this, c, dt, d, toP);   // (the Chimera lying slain, its serpent fighting on: it goes nowhere, chimera-fight.js)
    // you're out of the fight's reach (update: away): back to its arena's middle, to stand there gathering its strength
    if (this.away && c.arena) { this.cancelMove(c); this.unspend(c); c.homing = false; c.state = 'idle'; this.home(c, dt); return null; }
    // leash: a boss doesn't wander off its arena. It follows you over all the ground the fight counts (FLEE.r), so only a
    // charge or a leap carrying it out past that and FLEE.leash more turns it home: walking back by its path, healing
    // nothing, until it's within FLEE.r - FLEE.turn of its middle, and then it comes for you again
    if (c.arena) { const far = Math.hypot(c.pos.x - c.arena.x, c.pos.z - c.arena.z), fr = c.arena.fleeR ?? FLEE.r;
      if (!c.homing && far > (T.leash ?? fr + FLEE.leash)) { c.homing = true; this.cancelMove(c); this.unspend(c); }
      if (c.homing && far < fr - FLEE.turn) { c.homing = false; c.state = 'chase'; }
      if (c.homing) { c.state = 'idle'; this.home(c, dt); return null; } }
    if (c.T.think) return c.T.think(this, c, dt, d, toP);   // (the Chimera's fight is its own: chimera-fight.js)
    if (!c.enraged && c.hp < c.max * 0.5 && !c.T.stone) this.enrage(c);   // (the Minotaur is as he breaks out of the stone: stone.js)
    if (c.move) return this.runMove(c, c.move, dt, d, toP);
    if (c.rageDue) { c.rageDue = false; c.move = { k: 'roar', ph: 0, enrage: true, ...this.timed(c, 'roar', 1.3) }; return this.runMove(c, c.move, 0, d, toP); }
    if (c.state !== 'chase' || c.hitT > 0) return null;
    const cd = c.cd, clear = this.clearLine(c, d), front = Math.abs(angDiff(toP, c.yaw)) < 0.9;
    const start = (k, t, extra) => { c.move = { k, ph: 0, ...extra, ...this.timed(c, k, t) }; return this.runMove(c, c.move, 0, d, toP); };
    // spent after its run of big moves (it doesn't wait for its rest to be over: it's done in)
    if ((c.fatigue || 0) >= (c.spent ||= this.spentAfter(c))) return start('tired', rr(...MOVE.tired.secs[c.enraged ? 1 : 0]));
    if (c.rest > 0) return null;
    if (c.type === 'minotaur') {
      const M = MOVE, can = { roar: cd.roar <= 0 && d < M.roar.r - 2, slam: cd.slam <= 0 && d < 10 && front && clear, sweep: cd.sweep <= 0 && d < M.sweep.reach + 0.5 && front && clear,
        charge: cd.charge <= 0 && d > 13 && d < 46 && clear && g.creatures.clearTo(c, toP, T.r + 6) >= T.r + 5.5, throw: cd.throw <= 0 && d > 17 && clear };   // (behind a boulder or a wall you are out of reach of all but his roar: nav.js brings him round to you; a charge needs room for his breadth too)
      const next = c.next; c.next = null;
      for (const k of next && can[next] ? [next] : ['roar', 'slam', 'sweep', 'charge', 'throw']) if (can[k]) { cd[k] = rr(...M[k].cd); return start(k, k === 'charge' ? M.charge.paw[c.enraged ? 1 : 0] : M[k].t, k === 'charge' ? { dir: toP } : {}); }
    }
    return null;
  }
  // below half its health: harder, quicker, and Zeus's storm answering its rage (quiet: said already, and its roar with it)
  enrage(c, quiet) {
    const g = this.g, T = c.T; if (c.enraged) return; c.enraged = true; c.dmgK *= 1.15; if (!T.helpAt) this.helperT = Math.min(this.helperT, 1.5);   // (the Minotaur's dead keep their own time: help)
    if (!quiet) c.rageDue = c.move?.k !== 'tired';   // (its roar comes once what it's in the middle of is over: a leap lands, a charge runs out, a rock is thrown; spent, its bellow does for it)
    this.bolt(c.pos.clone().add(new THREE.Vector3(Math.sin(c.yaw + 2.2) * (T.r + 3), 0, Math.cos(c.yaw + 2.2) * (T.r + 3))), { warn: 0, big: 1.6 });
    if (!quiet) g.hud.region(`${T.name} is enraged`, c.type === 'minotaur' ? 'His blows come faster and harder' : 'The forest answers its call');
  }
  // how many big moves it makes before it is spent (fewer measured, more enraged: it keeps at you longer, then rests less)
  // Walking back to its arena's middle (you've left the fight, or it ran past its leash) by its path there (nav.js goTo:
  // the big grid is kept while you're away), round what stands as it chases where there's none; turning in an arc as it
  // walks off, slower the sharper the turn, rather than on the spot (home: creatures.js lets it work itself free if stuck)
  home(c, dt) {
    const g = this.g, a = c.arena, dd = Math.hypot(a.x - c.pos.x, a.z - c.pos.z); if (dd <= FLEE.home) { c.ctl = { want: 0 }; return; }
    const wp = g.creatures.nav.goTo(c, a.x, a.z) || null, to = wp || a, f0 = Math.atan2(to.x - c.pos.x, to.z - c.pos.z), face = wp ? f0 : g.creatures.steer(c, f0, dd, dt);
    c.ctl = { want: c.T.speed[1] * 0.5 * Math.max(0.3, Math.cos(Math.min(Math.PI / 2, Math.abs(angDiff(face, c.yaw))))), face, home: true };
  }
  spentAfter(c) { const [a, b] = MOVE.tired.after[c.enraged ? 1 : 0]; return Math.floor(rr(a, b + 1)); }
  unspend(c) { c.tired = 0; c.glow = 0; if (this.boss === c) this.tiredBar(false); }
  // a move's timing: from its clip, if it has one (t: the wind-up, hit: when it lands, dur: when it's over), or t for all
  timed(c, k, t) { const q = c.body.cue?.(k); return q ? { t: q.hit, hit: q.hit, dur: q.dur } : { t, hit: t, dur: t }; }
  // nothing solid between the boss and you (a wall, a column, a tree)
  // (not the rubble of a ruin, which a giant strides over, nor the trees it tramples). From his middle, as the charge's
  // crash is found: a brazier or a column right against his chest stood inside a line begun at his front
  clearLine(c, d) { const P = this.g.player.pos, dx = (P.x - c.pos.x) / Math.max(d, 0.01), dz = (P.z - c.pos.z) / Math.max(d, 0.01); return !this.g.colliders.pick(c.pos.x, c.pos.z, dx, dz, Math.max(0.1, d - 0.8), SOLID); }
  // One step of a move: wind-up (ph 0), then the move itself (ph 1), sometimes more (a charge's crash or skid). over(big):
  // the move is done; a big one tires the boss, and it stands a moment before the next (c.rest), or goes straight into
  // the move it was leading up to (c.next: a roar into a charge or a slam; enraged, a slam into a sweep)
  runMove(c, m, dt, d, toP) {
    const g = this.g, P = g.player, T = c.T, at = (k = 0) => c.pos.clone().setY(c.pos.y + k), fwd = () => new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), en = c.enraged ? 1 : 0;
    const over = (big) => { c.move = null; c.ctl = null; if (big) c.fatigue = (c.fatigue || 0) + 1; c.rest = c.next ? 0.2 : rr(...MOVE.rest[en]); return null; };
    const near = (p, far = 45) => Math.max(0, 1 - P.pos.distanceTo(p) / far), Cr = g.creatures, open = (from) => !Cr.cover(from, P.pos);   // (open: nothing standing between where the blow comes from and you)
    m.t -= dt; m.e = (m.e || 0) + dt;
    switch (m.k) {
      case 'roar': {   // war cry: the head thrown back and the bellow, a shockwave racing out (MOVE.roar.r); it stuns anyone it reaches who isn't behind a wall. A bellow (spent, getting his breath back) only shoves you off
        const R = m.bellow ? MOVE.roar.shove : MOVE.roar.r; c.ctl = { want: 0, face: m.e < m.hit - 0.4 ? toP : undefined };
        if (!m.warned) { m.warned = true; if (!m.bellow) ring(at(0.1), { reach: R, grow: false, time: m.hit, k: 0.35, color: 0xff9a50 }); }   // (the reach of it shown on the ground as he draws breath)
        if (!m.done && m.e >= m.hit) { m.done = true; g.sound?.('roar', { boss: true, long: m.enrage, at: c.pos }); addShake(m.enrage ? 1 : 0.75); dust(at(1), 18, 0x8a7a64, 0.9); g.flashSky?.(m.enrage ? 0.4 : 0);
          FX.roarFx(c.body.point?.(BOSS_HEAD[c.type]) || at(T.h * 0.85), fwd(), m.enrage);   // (his breath steaming out, embers blown off him)
          ring(at(0.1), { reach: R, time: MOVE.roar.ring, k: 1 }); ring(at(0.1), { reach: R * 0.8, time: MOVE.roar.ring * 1.3, k: 0.5 }); }
        if (m.done && m.e - m.hit < MOVE.roar.ring) { const u = (m.e - m.hit) / MOVE.roar.ring, r = R * (1 - (1 - u) ** 2);   // (the dust the wave throws up as it races out)
          for (let i = 0; i < 7; i++) { const a = Math.random() * 6.283; dust(new THREE.Vector3(c.pos.x + Math.cos(a) * r, c.pos.y + 0.4, c.pos.z + Math.sin(a) * r), 1, 0x9a8a74, 0.7 + 0.5 * (1 - u)); } }
        if (m.done && !m.reached) {   // (it reaches you when the ring does, if it does)
          const u = Math.min(1, (m.e - m.hit) / MOVE.roar.ring), r = R * (1 - (1 - u) ** 2);
          if (d <= r && P.dead) m.reached = true;
          else if (d <= r) { m.reached = true;
            if (m.bellow) { const a = new THREE.Vector3(P.pos.x - c.pos.x, 0, P.pos.z - c.pos.z).normalize(); P.hv.addScaledVector(a, 9); P.vel.y = 3; P.onGround = false; punch(0.6, a); }
            else if (!this.clearLine(c, d)) g.hud.toast('The wall shields you from the roar');
            else this.stun(MOVE.roar.stun); }
          else if (u >= 1) m.reached = true; }
        if (m.e < m.dur) return 'roar';
        if (!m.bellow && !m.enrage && c.type === 'minotaur') { c.next = d > 13 && this.clearLine(c, d) ? 'charge' : d < 10 ? 'slam' : null; if (c.next) c.cd[c.next] = Math.min(c.cd[c.next], 0); }
        return over(!m.bellow);
      }
      case 'slam': {   // the labrys raised high, then brought down: a glow where it will bite, then a shockwave out from there (MOVE.slam), cracks and stones flung up
        const C = MOVE.slam, aim = () => at(0).addScaledVector(fwd(), C.ahead), lock = m.e >= m.hit - 0.45; c.ctl = { want: 0, face: lock ? undefined : toP, turn: 0.6 };
        if (!m.mark) m.mark = mark(aim(), { r: 1, color: 0xff5a28 }); if (!m.hit0) { if (!lock) m.mark.m.position.copy(aim()).setY(c.pos.y + 0.12); m.mark.set(Math.min(1, m.e / m.hit) * 0.8, C.core * Math.min(1, 0.4 + m.e / m.hit)); }
        if (!m.hit0 && m.e >= m.hit) { m.hit0 = true; m.mark.done(); const ax = c.body.point?.('axe'), p = ax && ax.distanceTo(c.pos) < C.ahead * 1.6 ? ax.setY(c.pos.y + 0.2) : aim();
          ring(p, { reach: C.r, time: 0.45 }); cracks(p, { r: C.core * 2.2 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; dust(p.clone().add(new THREE.Vector3(Math.cos(a) * 6, 0, Math.sin(a) * 6)), 2, 0x7a6c5c, 0.8); }
          burst(p.clone().setY(p.y + 0.5), { color: 0x7d7062, n: 34, speed: 9, size: 0.3, life: 1.8, grav: 16, up: 8 }); spark(p.clone().setY(p.y + 0.4), 12); const k0 = near(p, 40); FX.slamFx(p);
          addShake(0.5 + 0.5 * k0); punch(Math.max(0.35, k0), { x: P.pos.x - p.x, z: P.pos.z - p.z }); g.sound?.('slam', { at: p, big: true });
          // (the wave's force falls off from where the blade bit: all of it within core, a quarter at its edge; jump it and it passes under you)
          const wave = (dd) => { if (dd >= C.r) return null; const k = dd < C.core ? 1 : 1 - 0.75 * (dd - C.core) / (C.r - C.core); return [C.dmg[0] * k, C.dmg[1] * k, C.dmg[2]]; };
          const dd = Math.hypot(P.pos.x - p.x, P.pos.z - p.z); if (dd < C.r && P.onGround !== false && open(p)) g.combat.hitPlayer(c, wave(dd), { from: p });   // (a wall between breaks the wave)
          Cr.smash(c, p, C.core * 1.5, C.dmg);   // (and what you built where it bit)
          g.creatures.caught(c, (k) => wave(Math.max(0, Math.hypot(k.pos.x - p.x, k.pos.z - p.z) - k.T.r)), p); m.at = p; }   // (and on whatever else it reaches: creatures.js caught; at: where it bit, for the tests)
        if (m.e < m.dur) return 'slam';
        if (c.enraged && c.type === 'minotaur' && Math.random() < 0.6) { c.next = 'sweep'; c.cd.sweep = Math.min(c.cd.sweep, 0); }
        return over(true);
      }
      case 'sweep': {   // the labrys drawn back and swung flat across in front of him at a man's height: roll back out of it, or duck (sneak) and it passes over you
        const C = MOVE.sweep; c.ctl = { want: 0, face: m.e < m.hit - 0.5 ? toP : undefined, turn: 0.7 };
        if (!m.arc && m.e >= m.hit - 0.12) { m.arc = true; FX.sweepFx(c, C.reach, C.arc); g.sound?.('bossSwing', { at: at(2).addScaledVector(fwd(), 5) }); }   // (the labrys's arc through the air, drawn as it swings)
        if (!m.hit0 && m.e >= m.hit) { m.hit0 = true; const inArc = d < C.reach + T.r * 0.3 && Math.abs(angDiff(toP, c.yaw)) < C.arc;
          dust(at(0.3).addScaledVector(fwd(), C.reach * 0.6), 8, 0x8a7a64, 0.6); g.sound?.('slam', { at: at(2).addScaledVector(fwd(), 5) });
          if (inArc && !P.dead && open(c.pos)) { if (P.sneaking && this.crouchE <= DUCK) { if (!this.duckTold) { this.duckTold = true; g.hud.toast('You duck under the labrys'); } } else g.combat.hitPlayer(c, T.dmg); }
          Cr.smash(c, c.pos, C.reach + T.r * 0.3, T.dmg, C.arc);
          g.creatures.caught(c, (k) => Math.hypot(k.pos.x - c.pos.x, k.pos.z - c.pos.z) - k.T.r < C.reach + T.r * 0.3 && Math.abs(angDiff(Math.atan2(k.pos.x - c.pos.x, k.pos.z - c.pos.z), c.yaw)) < C.arc && T.dmg); }   // (and whatever else is in its arc)
        return m.e >= m.dur ? over(false) : 'sweep';
      }
      case 'throw': {  // tears up a block of the ruin and hurls it, from his free hand as the swing comes forward; its shadow shows where it will come down
        c.ctl = { want: 0, face: m.e < m.hit ? toP : undefined };
        if (!m.rock) { m.rock = new THREE.Mesh(ROCK_GEO, ROCK_MAT); m.rock.castShadow = true; m.rock.userData.nearShadow = true; g.scene.add(m.rock); }
        if (!m.hit0) { const h = c.body.point?.('LeftHand'); if (h) m.rock.position.copy(h); m.rock.scale.setScalar(Math.min(1, m.e / (m.hit * 0.6))); if (Math.random() < dt * 25) FX.rockCrumbs(m.rock.position); }   // (earth falling off it)
        if (!m.hit0 && m.e >= m.hit) { m.hit0 = true; const P = c.far ? g.net.beasts.prey(c) : g.player; g.scene.remove(m.rock); const t = g.combat.throwAt(c, [24, 34, 'blunt'], { rock: true, size: MOVE.throw.size, from: c.body.point?.('LeftHand') }); g.sound?.('boulder', { at: c.pos });
          const to = P.pos.clone(); to.y = this.g.creatures.groundAt(to.x, to.z, to.y); this.marks.push({ h: mark(to, { r: 0.6, shadow: true, life: 8 }), t, from: t.m.position.distanceTo(to) }); }
        return m.e >= m.dur ? over(true) : 'throw';
      }
      case 'charge': {
        const C = MOVE.charge;
        if (m.ph === 0) {   // pawing the ground, horns lowered, turning to face you: dust kicked up behind him, a snort
          c.ctl = { want: 0, face: toP, turn: 1 }; m.dir = c.yaw;
          if (Math.floor(m.e * 3.5) !== m.dust) { m.dust = Math.floor(m.e * 3.5); const p = at(0.2).addScaledVector(fwd(), -T.r * 0.6); dust(p, 7, 0x9a8a70, 0.7); burst(p, { color: 0x6e604e, n: 5, speed: 3, size: 0.15, up: 3 }); g.sound?.('giantStep', { at: p, k: 0.5 }); }
          if (!m.snd) { m.snd = true; g.sound?.('snort', { at: c.pos }); this.after(0.65, () => this.boss === c && g.sound?.('snort', { at: c.pos })); }
          // (he runs only once he faces you with nothing right before him: turned slowly round from a brazier or a column
          // he stood against, he charged straight into it, crashed at once and was spent, again and again, never reaching
          // you. Still turning, he paws a moment longer; facing you with no clear run, he gives it up, unspent)
          if (c.far ? m.np >= 1 : m.t <= 0) { const facing = Math.abs(angDiff(toP, c.yaw)) < 0.35, open = g.creatures.clearTo(c, c.yaw, T.r + 6) >= T.r + 5.5;   // (his whole breadth: creatures.js)
            if (!(facing && open) && !c.far) return facing || m.t < -1.2 ? over(false) : 'paw';
            m.ph = 1; m.v = 2; m.run = 0; m.from = c.pos.clone(); g.sound?.('charge', { at: c.pos, dur: C.top[en] / C.acc + 1 }); } return 'paw';
        }
        if (m.ph === 1) {   // the charge: gathering speed over a few strides to its top, turning less and less as it goes (and not at all once you're past his shoulder)
          m.run += dt; const top = C.top[en]; m.v = Math.min(top, m.v + C.acc * dt);
          const lim = C.turn[0] + (C.turn[1] - C.turn[0]) * (m.v / top), off = angDiff(toP, m.dir); if (Math.abs(off) < 1.3) m.dir += clamp(off, -lim * dt, lim * dt);
          c.ctl = { want: m.v, face: m.dir, turn: 4, acc: 99, dec: 99 }; FX.chargeFx(c, m.v, dt);
          const dx = P.pos.x - c.pos.x, dz = P.pos.z - c.pos.z, ahead = dx * Math.sin(m.dir) + dz * Math.cos(m.dir), side = Math.abs(dx * Math.cos(m.dir) - dz * Math.sin(m.dir));
          if (!m.gored && !P.dead && m.v > 4 && ahead > -1 && ahead < T.r + C.horns && side < T.r * 0.5 + C.wide) { const r = g.combat.hitPlayer(c, C.dmg); if (r !== 'dodged') m.gored = true; }   // (the ram's gore: docs/plans/balance.md)
          // (and whatever else is in his way, each once: what he gores doesn't stop him)
          if (m.v > 4) g.creatures.caught(c, (k) => { if (m.gores?.has(k)) return null; const kx = k.pos.x - c.pos.x, kz = k.pos.z - c.pos.z, a = kx * Math.sin(m.dir) + kz * Math.cos(m.dir), s = Math.abs(kx * Math.cos(m.dir) - kz * Math.sin(m.dir));
            if (!(a > -1 - k.T.r && a < T.r + C.horns + k.T.r && s < T.r * 0.5 + C.wide + k.T.r)) return null; (m.gores ||= new Set()).add(k); return C.dmg; });
          const wall = g.colliders.pick(c.pos.x, c.pos.z, Math.sin(m.dir), Math.cos(m.dir), T.r + 1.2, SOLID);
          // (held up: going under a third of the pace he runs at. creatures.js's stuck counts anything under 3 m/s, and a
          // charge sets off at 2: setting off with a shoulder brushing a brazier, he read as crashed and was spent at once)
          const moved = m.lx === undefined ? Infinity : Math.hypot(c.pos.x - m.lx, c.pos.z - m.lz); m.lx = c.pos.x; m.lz = c.pos.z; m.jam = moved < m.v * dt * 0.3 ? (m.jam || 0) + dt : 0;
          if (c.far ? m.np === 2 : m.run > 0.25 && (wall || m.jam > 0.2)) {   // straight into a wall: a crash you feel, stones flying, and he reels, dazed
            const p = at(3).addScaledVector(fwd(), T.r + 0.5), k0 = near(c.pos); Cr.smash(c, at(0).addScaledVector(fwd(), T.r + 1), T.r + 1.5, C.dmg);   // (and a wall of yours he runs into takes it: Valheim's bosses break what you build)
            m.ph = 2; m.t = 1.1; FX.crashFx(p, at(0.1).addScaledVector(fwd(), T.r)); addShake(0.6 + 0.4 * k0); punch(0.9 * k0 + 0.2, { x: P.pos.x - p.x, z: P.pos.z - p.z }); g.sound?.('slam', { at: p, big: true }); g.sound?.('collapse', { at: p, k: 1.2 }); dust(p, 20, 0x7a6c5c, 1.1); burst(p, { color: 0x8f8678, n: 36, speed: 9, size: 0.35, grav: 14, up: 6 }); spark(p, 10);
            return 'dazed';
          }
          // (past you, or run out: he digs his hooves in and skids)
          if (c.far ? m.np >= 3 : (m.gored && m.run > 0.6) || ahead < -T.r - 2 || m.run > C.max || c.pos.distanceTo(m.from) > C.far) { m.ph = 3; m.e3 = 0; } return 'run';
        }
        if (m.ph === 2) { c.ctl = { want: 0, dec: 30 }; if (m.t > 0) return 'dazed'; c.move = { k: 'tired', ph: 0, wall: true, ...this.timed(c, 'tired', MOVE.tired.wall[en]) }; return this.runMove(c, c.move, 0, d, toP); }   // (then spent, open to your blows)
        m.e3 += dt;
        if (m.ph === 3) {   // skidding to a stop, ploughing up the ground, then turning round
          c.ctl = { want: 0, face: m.dir, dec: C.skid, turn: 0.2 }; if (c.speed > 1) FX.chargeFx(c, c.speed, dt); if (Math.random() < dt * 14 * Math.min(1, c.speed / 4)) { const p = at(0.2).addScaledVector(fwd(), T.r * 0.3); p.x += (Math.random() - 0.5) * T.r; dust(p, 3, 0x8a7a64, 0.8); burst(p, { color: 0x6e604e, n: 3, speed: 2, size: 0.15, up: 2.5 }); }
          if (c.far) { if (m.np === 4) { m.ph = 4; m.t = C.pant; m.breath = 0; } } else if (c.speed < 0.6) { c.ctl.face = toP; c.ctl.turn = 1.1; if (Math.abs(angDiff(toP, c.yaw)) < 0.5 || m.e3 > 4.5) { m.ph = 4; m.t = C.pant; m.breath = 0; } } return c.speed > 1.5 ? 'run' : 'chase';
        }
        c.ctl = { want: 0, face: toP, turn: 0.4 }; if (m.e3 > (m.breath || 0)) { m.breath = m.e3 + 1.5; g.sound?.('pant', { at: c.body.point?.('Head') || at(8), k: 0.8 }); }   // (panting a moment before he comes on)
        return m.t > 0 ? 'tired' : over(true);
      }
      case 'tired': {   // spent: stopped, heaving for breath, steam from his nostrils on each breath out, a glow on him (and the bar) while blows land harder (creatures.js hurt), then a bellow and on he comes
        c.ctl = { want: 0, dec: 8 }; c.tired = Math.max(0.01, m.t); c.glow = 0.28 + 0.16 * Math.sin(m.e * 4.2); if (this.boss === c) this.tiredBar(true);
        if (!m.told) { m.told = true; if (!m.reel) g.hud.toast(`${T.name} is <b>spent</b>: strike now, your blows land harder!`); }   // (reeling from a parry: combat.js says so)
        if (m.e > (m.breath ?? 0.3)) { m.breath = m.e + 1.5; g.sound?.('pant', { at: c.body.point?.('Head') || at(T.h * 0.8) }); const h = c.body.point?.('Head'); if (h) { const f = fwd(); this.after(0.75, () => { for (let i = 0; i < 2; i++) burst(h.clone().addScaledVector(f, T.r * 0.55).setY(h.y - 0.3), { color: 0xe8eef2, n: 3, speed: 1.2, size: 0.5, life: 1.4, grav: -0.8, up: 0.6, spread: 1.2 }); }); } }
        if (m.t > 0) return 'tired';
        this.unspend(c); c.fatigue = 0; c.spent = this.spentAfter(c); c.rest = 0;
        c.move = { k: 'roar', ph: 0, bellow: true, ...this.timed(c, 'roar', 1.3) }; return this.runMove(c, c.move, 0, d, toP);
      }
    }
    return over(false);
  }
  // ---- a boss's presence (bossfx.js: its aura while it lives, and every effect of its end), its end, and the light over what
  // it left (bossend.js). Run from stage, so it goes on behind a menu as the rest of the fight does.
  presence(dt) { updateBossFx(dt); chimeraStep(this, dt); if (this.dying) stepEnd(this, this.dying, dt); lootLights(this, dt); }
  // Its blow parried (combat.js hitPlayer, the longer the better you guard): it reels for secs, its blow broken off, spent
  // as after its run of big moves, your blows landing harder (the Chimera's own way: chimera-fight.js reel). Not while
  // stone, or already spent, or roaring; the Chimera not in the middle of what it can't be stopped in. Returns whether it did
  reel(c, secs, by) {
    if (!c || c.dead || c.stone || this.dying || this.boss !== c || c.intro > 0) return false;
    if (c.far) { if (c.ward || ['tired', 'roar', 'burn', 'fall', 'floored', 'bitten'].includes(c.move?.k)) return false; this.g.net.beasts.reel(c, secs); return c.ch?.phase > 2 ? 'down' : true; }   // (its owner sees to it)
    this.parryAt = by || null;
    if (c.T.reel) return c.T.reel(this, c, secs);
    if (['tired', 'roar'].includes(c.move?.k)) return false;
    this.cancelMove(c); if (c.state === 'attack' || c.state === 'throw') { c.state = 'chase'; c.hitDone = true; } c.speed = Math.min(c.speed, 1);
    c.move = { k: 'tired', ph: 0, t: secs, hit: secs, dur: secs, e: 0, reel: true }; this.g.sound?.('stagger', { at: c.pos.clone(), type: c.type }); return true;
  }
  // You're stunned (a roar): no moving or striking for secs (player.js daze), the world muffled round you (sound.js)
  stun(secs) { const g = this.g, P = g.player; P.stats.add('stunned', secs); daze(secs); g.hud.toast('The roar <b>stuns</b> you!'); P.hv.multiplyScalar(0.2); }
  // the boss bar while you're out of the fight's reach: its name says the beast is healing, the bar glowing green round it
  healBar(on) { if (this.barHeal === on) return; this.barHeal = on; this.bar.querySelector('.bb').style.boxShadow = on ? '0 0 10px #7fd060' : ''; this.barName(); }
  // its name over the bar, and what it is about: gathering its strength while you're away, or stone (the bar grey too, ui.css),
  // with how many of his dead are still to fall
  barName() {
    const c = this.boss, S = c?.stone; this.bar.classList.toggle('stone', !!S?.set); if (!c) return; const n = S?.up ? foesLeft(S) : 0;
    this.bar.querySelector('.bn').innerHTML = c.T.name + (S?.set ? `<small>turned to stone${n ? ` · ${n} of his dead ${n > 1 ? 'stand' : 'stands'}` : ''}</small>` : this.barHeal ? '<small>regaining strength</small>' : '');
  }
  // the boss bar golden while the boss is spent
  tiredBar(on) { if (this.barTired === on) return; this.barTired = on; const i = this.bar.querySelector('i'); i.style.background = on ? 'linear-gradient(90deg, #c98a2a, #ffd56a)' : ''; i.style.boxShadow = on ? '0 0 12px #ffc850' : ''; }
  // ---- Zeus's storm over a boss fight (update): from the summons until the beast dies, a bolt comes down about the arena
  // every few seconds (sooner once it's enraged), lighting the ruin, its thunder at once; some for you, the ground round
  // your feet glowing, crackling and lifting a good while first (STORM.warn), to be got out of, or to lead its dead into; a bolt hurts whatever it falls on,
  // you, the boss or its dead. The storm itself (rain, wind, the dark) is weather.js's thunder.
  storm(dt) {
    const c = this.boss, P = this.g.player; if (!c?.arena || c.dead || this.arrival) return;
    this.stormT = (this.stormT ?? 2) - dt;
    // (and the sky over it alive with lightning between the bolts: flashes in the clouds and strikes far off, their thunder rolling round)
    this.skyT = (this.skyT ?? 1) - dt; if (this.skyT <= 0) { this.skyT = rr(...(c.enraged ? [0.8, 2] : [1.4, 3.2])); skyStrike(0, Math.random() < 0.5); }
    if (this.stormT <= 0) {
      const en = c.enraged ? 1 : 0; this.stormT = rr(...STORM.every[en]);
      if (Math.random() < STORM.near[en] && !P.dead && !this.away && !P.stats.has('stunned')) this.bolt(P.pos.clone());
      else for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283, r = rr(16, 48), p = c.arena.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); if (p.distanceTo(P.pos) > 10) { this.bolt(p, { warn: 0 }); break; } }
    }
  }
  // a bolt at p (on the ground there): warned (seconds of glow first) or not
  bolt(p, { warn = STORM.warn, big = 1.3 } = {}) { p.y = this.g.creatures.groundAt(p.x, p.z, p.y + 2); const h = warn ? mark(p, { r: STORM.r, color: 0xc8dcff, life: warn + STORM.grace + 2 }) : null; if (warn) this.g.sound?.('zap', { at: p, dur: warn }); this.bolts.push({ p, t: Math.max(warn, STORM.lead), warn, h, big }); }
  updateBolts(dt) {
    const g = this.g, P = g.player;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]; b.t -= dt; if (b.warn > STORM.grace && !b.sky && P.stats.has('stunned') && Math.hypot(P.pos.x - b.p.x, P.pos.z - b.p.z) < STORM.r) b.t = Math.max(b.t, STORM.grace);
      // (the ring there at once, then brighter, its pulse quickening as the bolt nears)
      if (b.h) { const u = Math.min(1, Math.max(0, 1 - b.t / b.warn)); b.ph = (b.ph || 0) + dt * (5 + 26 * u * u); b.h.set(Math.min(1, (b.warn - b.t) * 5 + 0.05) * (0.45 + 0.55 * u) * (0.8 + 0.2 * Math.sin(b.ph))); FX.stormGatherFx(b, STORM.r, u, dt); }
      // (heavier than a storm's own (the user, 25 Nov): its strike begins a moment before it lands, the cloud over it
      // flickering and the leader coming down, so that its first return stroke falls with the blow; more strokes, thicker)
      if (!b.sky && b.t <= STORM.lead) { b.sky = true; strike({ at: b.p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 40, 190, (Math.random() - 0.5) * 40)), ground: b.p, light: 1.8, big: b.big * 1.4, kind: 'boss', hit: Math.max(0, b.t), impact: false }); }
      if (b.t > 0) continue; this.bolts.splice(i, 1); b.h?.done(); this.struck = (this.struck || 0) + 1;   // (struck: how many so far, for the tests)
      // (as it lands: a bigger crack, the ground blasted and left scorched with embers in it, smoke and embers rising off it
      // a while, and a jolt if it's near you; its light on the ruin is the strike's own, flickering with its strokes)
      spark(b.p.clone().setY(b.p.y + 0.4), 24); burst(b.p.clone().setY(b.p.y + 0.3), { color: 0x4a4038, n: 18, speed: 6, size: 0.18, up: 6 }); dust(b.p.clone().setY(b.p.y + 0.5), 8, 0x6a6a72, 0.6); cracks(b.p, { r: 2.6, life: 9 });
      FX.boltFx(b.p, b.big / 1.3); g.sound?.('boltHit', { at: b.p });
      { const dn = Math.hypot(P.pos.x - b.p.x, P.pos.z - b.p.z); if (dn < 30) { const k = 1 - dn / 30; punch(0.25 + 0.6 * k, { x: P.pos.x - b.p.x, z: P.pos.z - b.p.z }); addShake(0.5 * k); } }
      if (!b.warn) continue;   // (a far bolt, or the enrage's: lightning only)
      if (!P.dead && Math.hypot(P.pos.x - b.p.x, P.pos.z - b.p.z) < STORM.r) g.combat.hitPlayer({ pos: b.p, dmgK: 1, T: {}, body: {} }, STORM.dmg, { from: b.p, sure: true });   // (the bolt as the blow's source; no guard holds lightning, only getting out of its way)
      for (const k of g.creatures.list) if (!k.dead && (k.boss ? g.creatures.gap(k, b.p.x, b.p.z).d < k.T.r + STORM.r : k.pos.distanceTo(b.p) < STORM.r + k.T.r)) { g.creatures.hurt(k, [[k.boss ? k.T.bolt ?? STORM.boss : 999, 'force']], b.p); if (k.boss && !this.boltTold) { this.boltTold = true; g.hud.toast('Zeus\'s lightning strikes the beast!'); } }
    }
    // (a thrown rock's shadow, growing as it comes down, gone when it lands; its trail of grit, and the burst where it lands)
    for (let i = this.marks.length - 1; i >= 0; i--) { const q = this.marks[i]; if (!g.combat.thorns.includes(q.t)) { FX.rockLandFx(q.h.m.position.clone()); q.h.done(); this.marks.splice(i, 1); continue; } FX.rockTrail(q.t.m.position); q.h.set(0.9, 0.6 + 2.2 * Math.max(0, 1 - q.t.m.position.distanceTo(q.h.m.position) / q.from)); }
  }
  // the Labyrinth's dead at their posts (GUARDS): each spawned once you're within reach of its post (creatures.js lets one
  // far off go, and it comes back when you do), standing watch or walking its round (creatures.js: o.post)
  labGuards(dt) {
    const g = this.g, L = g.structures?.lab; if (!L || (this.labT = (this.labT || 0) - dt) > 0) return; this.labT = 1;
    if (L.broken || g.S.peaceful || g.arena || this.fighting) return;
    const P = g.player.pos, live = (this.labLive ||= []), dead = (this.st.labDead ||= {}); if (Math.hypot(P.x - L.c.x, P.z - L.c.z) > LAB_R + GUARDS.near - 40) return;
    L.posts.forEach((p, i) => {
      if ((live[i] && !live[i].gone) || (dead[i] !== undefined && g.S.day <= dead[i])) return;
      const d = Math.hypot(P.x - p.x, P.z - p.z); if (d > GUARDS.near || d < GUARDS.seen) return;
      const c = g.creatures.spawn(GUARDS.archers.includes(i) ? 'skeletonArcher' : 'skeleton', p.x, p.z, { level: GUARDS.lv[i % GUARDS.lv.length], post: { yaw: p.yaw, patrol: p.patrol, wait: [3, 7] } }); c.labPost = i; c.yaw = p.yaw; live[i] = c;
    });
  }
  // the fight over: no more bolts or marks waiting
  calm() { for (const b of this.bolts) b.h?.done(); for (const q of this.marks) q.h.done(); this.bolts = []; this.marks = []; this.stormT = 3; }
  // The fight's own bookkeeping, run from update and from game.js while a menu is open or you lie dead (Valheim doesn't
  // stop a fight for the inventory: the venom and the fire burn on, the bolts fall, the beast heals while you're away
  // and its help comes on time): a boss's coming, its storm and bolts, what's timed to follow a moment later, the
  // power's cooldown, the burning and the venom, the boss bar, its help and your leaving the fight
  fight(dt) {
    const g = this.g, st = this.st, P = g.player; this.tick(dt); this.roarStep(dt); this.stage(dt); this.storm(dt); this.updateBolts(dt);
    if (st.powerCd > 0) { st.powerCd -= dt; if (Math.floor(st.powerCd) !== this.lastCd) { this.lastCd = Math.floor(st.powerCd); this.drawPower(); } }
    if (P.stats.has('poisoned')) P.stats.damage(1.5 * dt);
    if (P.stats.has('burning')) P.stats.damage(2.5 * dt);
    // boss fight: health bar, and help in waves 30 seconds apart; the first sooner if the boss is brought down to helpAt
    // (one wave, should both come in the same moment). Fallen in it, it's over once you're lifted up again; out of its
    // reach (FLEE), it waits for you, the beast healing, no help rising meanwhile (nor while you lie dead)
    if (this.boss) {
      const c = this.boss; this.bar.querySelector('i').style.width = (c.hp / c.max) * 100 + '%';
      if (c.far && !c.dead) { this.fell = false; const a = c.arena; this.away = !P.dead && Math.hypot(P.pos.x - a.x, P.pos.z - a.z) > (a.fleeR ?? FLEE.r); this.tiredBar(c.tired > 0); stoneAfter(c, dt); if (c.stone) stoneStep(this, c, dt); }
      else if (this.fell && !P.dead && !c.dead) { this.end(); g.hud.toast(`You fell. Your tribute still lies on the altar: call ${BOSS_NAME[this.bossKind]} again when you're ready.`); }
      else if (!c.dead && c.arena) {
        const d = Math.hypot(P.pos.x - c.arena.x, P.pos.z - c.arena.z), fr = c.arena.fleeR ?? FLEE.r, away = !P.dead && (d > fr || (this.away && d > fr - FLEE.back));
        if (away !== this.away) { this.away = away; this.healBar(away && !c.stone); if (away) g.hud.toast(c.stone ? 'You have left the arena. The Minotaur waits for you there, <b>stone</b>.' : `You have left the arena. ${big(BOSS_NAME[this.bossKind])} goes back to it and gathers ${BOSS_HIS[this.bossKind]} strength while you're away.`); else if (c.state === 'idle') c.state = 'chase'; }   // (back in: it comes for you)
        stoneAfter(c, dt); if (c.stone) stoneStep(this, c, dt);   // (he neither heals nor is hurt, and his dead come by its own count: stone.js)
        else if (away) c.hp = Math.min(c.max, c.hp + c.max * FLEE.heal * dt);
        else if (!P.dead) { this.helperT -= dt; if (this.helperT <= 0 || (!this.waves && c.hp <= (c.T.helpAt ?? -1))) this.help(c); }
      }
    }
  }
  update(dt) {
    const g = this.g, st = this.st; this.fight(dt);
    // (the boss camera while a fight is on and you're about its arena, or one is coming: player.js BOSS_CAM; for a boss whose
    // fight has it, bossCam, the Chimera's)
    g.player.bossCam = (!!this.arrival && !!TYPES[this.arrival.u.boss]?.bossCam) || (!!this.boss && !this.boss.dead && !!this.boss.T.bossCam && g.player.pos.distanceTo(this.boss.pos) < 70);
    // (and where its chest is, coming down out of the sky too, for the camera to lean up towards: player.js BOSS_CAM)
    const bc = g.player.bossCam && (this.boss && !this.boss.dead ? this.boss : this.arrival?.c); g.player.bossAt = bc ? (this.bossAt ||= new THREE.Vector3()).copy(bc.pos).setY(bc.pos.y + (bc.fall || 0) + bc.T.h * 0.6) : null;
    if (hit('KeyF') && !g.player.dead && g.altUsed !== 'F') this.usePower();
    // Zeus's Blessing: the pillar of light over the temple's altar while today's waits there, and its aura on you (render/blessfx.js)
    if (!this.altar) { const u = g.structures?.uses?.find((q) => q.kind === 'altar'); if (u) { this.altar = u; altarBeam(u.at); } }
    updateBless(dt, { ready: !!this.altar && this.blessReady, P: g.player, blessed: g.player.stats.has('zeusBlessing'), cam: camera.position });   // (F at a lit fire puts the fire out instead)
    // a boss's head in the pack: the light over its stand at the temple, and the stand on the compass and map, until it's offered
    this.headT = (this.headT || 0) - dt;
    if (this.headT <= 0 && g.structures) {
      this.headT = 0.25; let want = null;
      for (const u of g.structures.uses) if (u.kind === 'offering') { const on = !st.offered[u.boss] && g.inv.count(u.boss + 'Head') > 0; if (u.beacon) u.beacon.visible = on; if (on) want ||= u; }
      if (want && !this.told?.[want.boss]) { (this.told ||= {})[want.boss] = true; g.map?.reveal(SITES.temple);
        g.hud.toast(`Lay ${BOSS_NAME[want.boss]}'s head on its stand before <b>Zeus's temple</b>, the one with the light over it. It's on your compass and map.`); }
      if (g.map && !g.guide?.on) { if (want) { g.map.guideTarget = { x: want.at.x, z: want.at.z, label: 'Offering stand' }; this.marked = true; } else if (this.marked) { g.map.guideTarget = null; this.marked = false; } }
    }
    this.labGuards(dt);
    // a giant guards each cave whose carving hasn't been taken: a new one each day, unless yesterday's is still about
    // (caveGiants: the one each cave has; one that's wandered off out of reach is gone, and the next dawn brings another)
    SITES.caves.forEach((cv, i) => {
      if (st.carvings.includes('cave' + i)) return; const d = Math.hypot(cv.x - g.player.pos.x, cv.z - g.player.pos.z), day = g.S.day;
      if (d < 70 && st.guards[i] !== day) { st.guards[i] = day; const was = this.caveGiants[i]; if (was && !was.dead && !was.gone) return;
        const gi = g.creatures.spawn('giant', cv.den.x, cv.den.z, { level: 0 }); gi.home.set(cv.x, cv.y, cv.z); gi.guard = true; gi.cave = i; this.caveGiants[i] = gi; }   // (waiting in his cave, by his fire: sites.js)
    });
  }
}

// ---- the offered heads. The boss's own: its model in the pose it stands in, cut at the neck (every triangle the head's
// bones and the top of the neck carry, horns, jaw and eyes with them), the stump closed over, drawn a little bigger than the
// boss is (models.js) and sat upright on the stand, looking out the way the stand faces. Loaded once, the first time one is shown.
// (cut: which way the neck's cut is turned: down under the Minotaur's head; behind the Chimera's, a beast's head lying on
// its jaw looking out)
const HEAD = { minotaur: { file: 'pack/minotaur', head: 'Head', neck: 'Neck', h: 3.2, cut: [0, -1, 0] }, chimera: { file: 'pack/chimera', head: 'head', neck: 'neck', len: 6, cut: [0, 0, -1], own: 'pack/chimeraHead5', was: 'pack/chimeraHead', wide: 1.9, sink: 0.37 } };
const NECK = 0.6, KEEP = 0.5;   // (how much of the neck's own pull counts as the head's, and how much a vertex needs to be kept)
const TROPHY = 1.4;   // (a little bigger than the boss wore it, so it reads as a trophy on the stand)
const heads = {};
// (own: a head made for the stand, with its own neck closed (was: the one before it, where the pack folder hasn't the new one yet): wide metres at its longest, let down onto the tray by sink of its height, so that it lies on its jaw with the mane hanging round the stand)
const ownHead = (H) => loadGLB(H.own).catch(() => loadGLB(H.was)).then((gl) => { const o = gl.scene, b = new THREE.Box3().setFromObject(o), q = b.getSize(new THREE.Vector3()), k = H.wide / Math.max(q.x, q.y, q.z), c = b.getCenter(new THREE.Vector3()), out = new THREE.Group(); o.scale.setScalar(k); o.position.set(-c.x * k, 0.02 - (b.min.y + q.y * (H.sink || 0)) * k, -c.z * k); o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return out.add(o); });
function bossHead(kind) {
  const H0 = HEAD[kind], cut = () => cutHead(kind); return (heads[kind] ||= H0.own ? ownHead(H0).catch(cut) : cut());
}
function cutHead(kind) {
  return (loadGLB(HEAD[kind].file).then((gl) => {
    const H = HEAD[kind], root = gl.scene; root.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()), k = (H.len ? H.len / Math.max(size.x, size.z) : H.h / size.y) * TROPHY;
    let sm = null; root.traverse((o) => { if (o.isSkinnedMesh && !sm) sm = o; }); if (!sm) return null;
    const under = (b) => { for (let o = b; o; o = o.parent) if (o.name === H.head) return true; return false; }, pull = sm.skeleton.bones.map((b) => (under(b) ? 1 : b.name === H.neck ? NECK : 0));
    // where each vertex stands in the pose, and how much of it the head carries
    const G = sm.geometry, pos = G.attributes.position, si = G.attributes.skinIndex, sw = G.attributes.skinWeight, n = pos.count, v = new THREE.Vector3();
    const P = new Float32Array(n * 3), w = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 4; c++) w[i] += sw.getComponent(i, c) * pull[si.getComponent(i, c)]; sm.applyBoneTransform(i, v.fromBufferAttribute(pos, i)).applyMatrix4(sm.matrixWorld).multiplyScalar(k); v.toArray(P, i * 3); }
    const idx = G.index ? G.index.array : Array.from({ length: n }, (_, i) => i), tri = [];
    for (let t = 0; t < idx.length; t += 3) if (Math.min(w[idx[t]], w[idx[t + 1]], w[idx[t + 2]]) >= KEEP) tri.push(idx[t], idx[t + 1], idx[t + 2]);
    if (tri.length < 30) return null;
    // the open edges (welded, since the model splits its vertices along seams), chained into loops: the cut at the neck is
    // the longest; it and any nearly as long are closed with a fan of flesh to their middle
    const weld = new Map(), wid = (i) => { const key = `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`; if (!weld.has(key)) weld.set(key, i); return weld.get(key); };
    const edges = new Map(); for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = wid(tri[t + e]), b = wid(tri[t + (e + 1) % 3]), back = b + ',' + a; if (edges.has(back)) edges.delete(back); else edges.set(a + ',' + b, [a, b]); }
    const next = new Map(); for (const [a, b] of edges.values()) next.set(a, b);
    const loops = [], seen = new Set();
    for (const a0 of next.keys()) { if (seen.has(a0)) continue; const L = []; let a = a0; while (a !== undefined && !seen.has(a)) { seen.add(a); L.push(a); a = next.get(a); } if (a === a0 && L.length > 2) loops.push(L); }
    const len = (L) => L.reduce((s, a, i) => s + Math.hypot(...[0, 1, 2].map((c) => P[a * 3 + c] - P[L[(i + 1) % L.length] * 3 + c])), 0);
    loops.sort((p, q) => len(q) - len(p)); const caps = loops.filter((L) => len(L) > len(loops[0] ?? []) * 0.4);
    const cap = [], down = new THREE.Vector3(), mid = new THREE.Vector3(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3();
    caps.forEach((L, li) => {
      const c = new THREE.Vector3(); for (const a of L) c.add(a3.fromArray(P, a * 3)); c.divideScalar(L.length); if (li === 0) mid.copy(c);
      L.forEach((a, i) => { a3.fromArray(P, L[(i + 1) % L.length] * 3); b3.fromArray(P, a * 3); cap.push(a3.x, a3.y, a3.z, b3.x, b3.y, b3.z, c.x, c.y, c.z);   // (wound against the edge: facing out of the head)
        if (li === 0) down.add(c3.subVectors(b3, a3).cross(mid.clone().sub(a3))); });
    });
    // set on the stand: the neck's cut turned the way it should face (no more turn than that, so it still looks ahead),
    // its lowest point on the tray, over the middle of the cut (the Minotaur's) or of the whole head (the Chimera's)
    const want = new THREE.Vector3(...H.cut), turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(down.lengthSq() ? down.normalize() : want, want));
    const place = (g) => g.translate(-mid.x, -mid.y, -mid.z).applyMatrix4(turn);
    const used = [...new Set(tri)], at = new Map(used.map((i, j) => [i, j])), uv = G.attributes.uv, hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(used.flatMap((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), 3));
    if (uv) hg.setAttribute('uv', new THREE.Float32BufferAttribute(used.flatMap((i) => [uv.getX(i), uv.getY(i)]), 2));
    hg.setIndex(tri.map((i) => at.get(i))); hg.computeVertexNormals(); place(hg);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); cg.computeVertexNormals(); place(cg);
    hg.computeBoundingBox(); const bb = hg.boundingBox.clone(), c = H.cut[1] < 0 ? new THREE.Vector3() : bb.getCenter(new THREE.Vector3()); for (const g of [hg, cg]) g.translate(-c.x, 0.02 - bb.min.y, -c.z);
    const out = new THREE.Group(), m = sm.material.clone(); m.color?.setScalar(0.78);   // (the pack's palette is pale in our light)
    for (const [g, mt] of [[hg, m], [cg, new THREE.MeshStandardMaterial({ color: 0x5a1c16, roughness: 0.8 })]]) { const o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; out.add(o); }
    return out;
  }));
}
// the carved heads, without the pack
function carvedHead(boss) {
  const g = new THREE.Group(), hide = new THREE.MeshStandardMaterial({ color: boss === 'minotaur' ? 0x4a2c1c : 0xb88a4a, roughness: 0.9 }), horn = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.5 });
  const m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (boss === 'minotaur') { m(new THREE.IcosahedronGeometry(0.35, 1), hide, 0, 0.35, 0).scale.set(1.1, 1, 1.2); m(new THREE.CylinderGeometry(0.2, 0.25, 0.35, 8).rotateX(Math.PI / 2), hide, 0, 0.25, 0.35); for (const sx of [-1, 1]) m(new THREE.TorusGeometry(0.35, 0.06, 6, 12, Math.PI * 0.6), horn, sx * 0.25, 0.55, 0).rotation.z = sx > 0 ? -0.35 : Math.PI + 0.35; }
  else { m(new THREE.IcosahedronGeometry(0.4, 1), hide, 0, 0.4, 0); m(new THREE.IcosahedronGeometry(0.45, 1), new THREE.MeshStandardMaterial({ color: 0x6a3a1a, roughness: 1 }), 0, 0.45, -0.15).scale.set(1.1, 1.1, 0.8); m(new THREE.BoxGeometry(0.36, 0.28, 0.36), hide, 0, 0.3, 0.38); }
  return g;
}
