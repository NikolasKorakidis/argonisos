// Fighting. Melee hits whatever is in the arc in front of you (reach depends on the weapon); hitting an unaware creature
// is a sneak attack and multiplies the damage. RMB with a weapon, a shield or the bow blocks: the block value soaks damage for
// stamina, and a block raised just before the hit is a parry that staggers the attacker (not a boss, and a giant only if
// the guard held most of the blow). Space with RMB held rolls, whatever is in your hands (player.js). The bow: hold LMB to draw (the
// camera coming in over the shoulder), let go to loose; the fuller the draw, the faster and harder the arrow (BOW). Armour softens
// what gets through (Valheim's curve: small hits shrug off, big ones still hurt). A blow taken shows on the side of the
// screen it came from (hud.hurtFrom). A dryad's thorn is a glowing bramble bolt you can see coming (THORN).
import * as THREE from 'three';
import { ITEMS, DRAW_MIN } from './items.js';
import { heightAt } from '../world/gen.js';
import { camera, scene } from '../render/core.js';
import { input } from '../input.js';
import { burst, dust, addShake, punch, impact, hitStop, parryFx, blockFx } from '../render/fx.js';
import { BOW_DUR, CLIPS } from '../player/hero.js';
import { loadFBX, loadGLB, loadTex } from '../assets.js';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { inStone, steel } from '../player/held.js';
import { pixelate } from '../render/pixel.js';
import { clamp, rr, angDiff } from '../util/math.js';

export const REACH = { dagger: 1.8, spear: 2.8, sword: 2.3, axe: 2.3, mace: 2.3 };
// An arrow's flight: loosed at V m/s (the least from a bare tap's draw, the most from a full one), then falling all the way
// as anything thrown does (G m/s²) and slowed by the air a little (DRAG, the share of its speed lost a second), the same at
// any frame rate. (The user, 19 Dec: "100 meters away… it's just going straight": until then a full draw flew without
// falling at all for its first 42 m.) At a full draw, aimed level, it falls 0.5 m by 20 m, 1.2 by 30, 3.3 by 50, 7.6 by 75
// and 14 by 100 (at half a draw twice and a half that): past some 25 m you aim above what you want to hit, and learn by how much. life: s before it's given up (over the sea).
// Of those that have landed, half are whole (whole: KEEP) and wait there to be pulled out (game.js target), lies seconds; the others
// have snapped, and are gone after broken seconds. The same for those shot into a beast: half of them are found in what it
// leaves (creatures.js leave). The tester, 22 Dec.
export const ARROW = { V: [18, 62], G: 9.8, DRAG: 0.06, life: 12, KEEP: 0.5, lies: 600, broken: 3 };
// The bow is drawn, not fired on a click (Patch 26, the reviewer's: Valheim's way). Holding LMB draws it, letting go looses
// the arrow, with all of the bow's damage only at a full draw, and of it just the share that was drawn (the user, 20 Dec:
// "if you draw the bow 40%, you do 40% of the damage"; it never went under a quarter of it before), and slower and sooner dropping (ARROW). Let go before DRAW_MIN of the draw, nothing is loosed: the arms come down and the
// arrow stays in the quiver (the user, 19 Dec: a click threw an arrow before the bow was even up). A full draw takes the bow's own seconds (items.js draw: the crude
// bow 3.5, the Cretan 3.25: two more than before, the user's, 20 Dec), up to a third (skill) less with the Bowman skill at
// 100. The whole draw costs pull stamina however long it takes, and held drawn the bow costs stam a second (both less with the skill), and stamina doesn't come back meanwhile; run out and the draw is let down, the
// arrow kept, as raising the guard with RMB lets it down (Valheim's bow blocks). The first raise of the arms (raise s at most, or that share of a quicker draw) brings
// the bow up and nocks; the rest pulls the string (the clip's pull, PULL on, stretched over it). After the loose the
// arms follow through a moment (loose s) before they lower, or draw again at once if LMB is pressed again
const BOW = { skill: 1 / 3, pull: 6, stam: 4, raise: 0.3, share: 0.2, loose: 0.22 }, PULL = 0.62;   // (raise and share: always up and nocked before DRAW_MIN)
// How hard a blow you land feels (render/fx.js punch, the same scale as the gathering's: harvest.js): a firm kick the way
// it went, by the weapon's heft and the damage done, more for a killing blow, never more than HIT_MAX (a pickaxe on rock
// stays the hardest of the everyday blows). Every blow that lands holds the whole world a few frames (render/fx.js
// hitStop, Valheim's freeze frame): STOP s, the heavy weapons' longer, a kill's longer still, a spin's second and third (more) hardly. A swing that meets nothing
// is not felt at all. (Patch 29, the player: "a lot more shaking"; before it the kicks were a third of these.)
const HEFT = { dagger: 0.04, spear: 0.08, sword: 0.1, axe: 0.15, mace: 0.2, unarmed: 0.03 }, HEAVY = new Set(['axe', 'mace']), HIT_MAX = 0.65, STOP = { blow: 0.05, heavy: 0.07, kill: 0.09, more: 0.025 };
// A blow taken (hitPlayer): the view kicked away from whoever struck it and the camera jolted, by how much it hurt
// (TAKEN: from base to most, a whole kick at full damage), a rumble under a big one, and a moment's hit-stop. On the guard:
// a plain block kicks less (by how much it held) and shoves you back a step, dull, and costs the stamina the blow drew; a
// parry (raised within PARRY_WINDOW of the blow: Valheim's quarter of a second was "way too difficult", the user, 21 Dec) rings out, flashes and holds the world
// longest, and throws the one that struck back reeling (creatures.js stagger): open to a counter for double damage.
const TAKEN = { base: 0.45, full: 30, most: 0.9 }, BLOCK = { base: 0.3, most: 0.45, shove: 2.2, stop: 0.04 }, PARRY = { kick: 0.65, stop: 0.14 }, PARRY_WINDOW = 0.45;
// A stream rather than a blow (hitPlayer tick: the Chimera's fire, a quarter of a second at a time): no knock back, no
// hit-stop, a light kick each (kick), the cry at most every voice seconds, the gear worn a share (wear) of a blow's
const TICK = { kick: 0.18, shake: 0.12, voice: 0.7, wear: 0.25 };
// The swings that meet more than one: an axe's, a club's and a sword's (Valheim's sword cuts through what stands together)
const WIDE = new Set(['axe', 'mace', 'sword']);
// How much of a heavy beast's blow a parry must hold for the beast to stagger (the guard's block over the blow)
const PARRY_FORCE = 0.6;
// A boss's blow parried (the user, 21 Dec: "a perfect parry… block all the damage… and stun the boss… the more the parry is
// developed, the more the stun"): the guard holds the whole of it, and if it was its body's blow (not a wave, a thrown thing
// or a bolt) the boss reels (trial.js reel) for secs, from the first to the second as the Blocking skill goes from 1 to 100
const BOSS_PARRY = { secs: [0.8, 3.2] };
export const armorReduce = (dmg, armor) => (armor <= 0 ? dmg : armor < dmg / 2 ? dmg - armor : (dmg * dmg) / (armor * 4));

const arrowProtos = {};
// the Cretan arrow from the team's pack (tools/assets; head up its +y like the old one), or the old model when the pack isn't there;
// the lightstone arrow the same, its head of lightstone (held.js inStone: the steel of its top fifth). Both in the gear's
// texels, as what's in the hand is (held.js)
loadGLB('pack/arrow').then((gl) => { const w = new THREE.Group(); w.add(gl.scene); return w; }).catch(() => loadFBX('arrow').then((o) => { const mat = new THREE.MeshStandardMaterial({ map: loadTex('arrow.jpg'), roughness: 0.8 }); o.traverse((m) => { if (m.isMesh) m.material = mat; }); return o; })).then((o) => {
  o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const box = new THREE.Box3().setFromObject(o), s = 0.9 / box.getSize(new THREE.Vector3()).y; o.scale.multiplyScalar(s);
  const b2 = new THREE.Box3().setFromObject(o); o.position.y -= (b2.min.y + b2.max.y) / 2;
  const g = new THREE.Group(); g.add(o); g.rotation.x = Math.PI / 2; const w = new THREE.Group(); w.add(g);   // w's head points along +z (lookAt aims it)
  const gear = (a) => { a.traverse((m) => { if (m.isMesh) for (const mt of [].concat(m.material)) pixelate(mt, 'gear'); }); return a; };
  arrowProtos.crudeArrow = gear(w); const light = w.clone(true); light.updateMatrixWorld(true); const top = new THREE.Box3().setFromObject(light).max.z;
  arrowProtos.lightstoneArrow = gear(inStone(light, (c, p) => steel(c) && p.z > top - 0.2));
}).catch(() => {});
const arrowOf = (id) => arrowProtos[id] || arrowProtos.crudeArrow;
// ---- thrown things. A dryad's thorn: a bramble bolt as long as a forearm with spines along it, glowing green, trailing
// light and shedding leaves, slow enough to see coming and step aside from, block or roll under (v: m/s, a little drop,
// grav), from her hand as her throw lets go (creatures.js); her hand glows as she winds up (charge). The Minotaur's
// rubble: a block of masonry, slower and heavier, that bursts into dust where it lands and catches you within a metre
// (o.size: a giant's boulder, that much bigger, faster and harder to get out of the way of).
// Made once and kept (a pool), the first parked out of sight from the start so its shaders are compiled with the
// rest (main.js warmUp), never in the middle of a fight.
const THORN = { v: 11, grav: 2.5, r: 0.45, trail: 18, life: 3 }, ROCK = { v: 14, grav: 9 }, LEAF = [0x5d8a34, 0x7aa83e, 0x3f6a26, 0x9cc45a], GLOW = 0x9cff5a;
const PARK = new THREE.Vector3(0, -5000, 0), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Vector3(), _seg = new THREE.Line3(), _w = new THREE.Vector3();
const thornGeo = (() => {
  const core = new THREE.ConeGeometry(0.06, 0.62, 6).rotateX(Math.PI / 2), tail = new THREE.ConeGeometry(0.05, 0.22, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.4), parts = [core, tail];
  for (let i = 0; i < 6; i++) { const a = i * 2.1, z = 0.12 - i * 0.07; parts.push(new THREE.ConeGeometry(0.018, 0.14, 4).rotateZ(-Math.PI / 2).rotateY(0.5).rotateZ(a).translate(Math.cos(a) * 0.07, Math.sin(a) * 0.07, z)); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
})();
// (a dark thorn in a glow brighter than white, so it stands out against a sunlit meadow as well as in the woods' shade and
// blooms; the trail likewise, fading behind)
const thornMat = new THREE.MeshStandardMaterial({ color: 0x2e2414, emissive: GLOW, emissiveIntensity: 0.3, roughness: 0.7, flatShading: true });
const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.6, 0.7), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
const trailMat = new THREE.PointsMaterial({ size: 0.3, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
const glowGeo = new THREE.SphereGeometry(1, 10, 8), rockGeo = new THREE.DodecahedronGeometry(0.45, 0), rockMat = new THREE.MeshStandardMaterial({ color: 0x9a9080, roughness: 0.95, flatShading: true });
function makeThorn() {
  const g = new THREE.Group(), core = new THREE.Mesh(thornGeo, thornMat), halo = new THREE.Mesh(glowGeo, glowMat); halo.scale.set(0.15, 0.15, 0.5); g.add(core, halo);   // (the glow a sheath along the thorn, so its dark shape still shows inside)
  const n = THORN.trail, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (let i = 0; i < n; i++) { const k = (1 - i / n) ** 1.5; col[i * 3] = 1 * k; col[i * 3 + 1] = 2 * k; col[i * 3 + 2] = 0.5 * k; }   // (bright at the head, fading behind)
  const trail = new THREE.Points(geo, trailMat); trail.frustumCulled = false;
  g.userData.nearShadow = true; core.castShadow = true;
  return { g, core, halo, trail };
}
const fallbackArrow = () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a6440 })); g.add(m); return g; };

export class Combat {
  constructor(g) {
    this.g = g; this.arrows = []; this.thorns = []; this.blockT = 0; this.spare = []; this.glows = new Map(); this.glowSpare = [];
    this.nock = new THREE.Group(); this.nock.visible = false; scene.add(this.nock);
    this.park(makeThorn());   // (out of sight, so warmUp compiles the thorn's shaders with the rest)
  }
  // ---- melee (called when a swing lands; move: which of the weapon's moves it is, hero.js STRIKE, for its share of the
  // damage). sweep: a spin's, called each frame of it ({ from, to } the way its point has come round since the last, against
  // the facing, start: the first): everyone it passes is struck, each once (struck, kept by the swing)
  strike(item, move = null, sweep = null, struck = null) {
    const g = this.g, P = g.player, kind = item?.skill || 'unarmed', reach = REACH[kind] ?? (item ? 2.1 : 1.7);
    // (the nearest in the arc first: a swing meets the beast in front of you before the one behind it)
    let targets = g.creatures.inArc(P.pos, P.yaw, reach).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, WIDE.has(kind) ? 2 : 1);
    if (sweep) targets = g.creatures.inArc(P.pos, P.yaw, reach, Math.PI).filter((c) => { if (struck.has(c)) return false; const a = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z) - P.yaw, lo = Math.min(sweep.from, sweep.to), x = a - Math.PI * 2 * Math.floor((a - lo) / (Math.PI * 2)); return x <= Math.max(sweep.from, sweep.to) && struck.add(c); });
    if (!sweep || sweep.start) g.sound?.('swing', { kind: item && !item.skill ? 'tool' : kind });   // (the whoosh of every swing, a miss too: sound.js, by the weapon's weight)
    if (!targets.length) return false;
    const dmg = item?.dmg || (P.stats.has('claws') ? [[30, 'slash'], [10, 'poison']] : [[2, 'blunt']]), k = P.stats.damageK(kind) * this.blessK() * (move?.force ?? 1), more = struck && struck.size > targets.length;   // (more: the spin has struck another already: it's felt less, and trains no more)
    let felt = 0, kill = false;
    for (const c of targets) { const n = g.creatures.hurt(c, dmg, P.pos, { k, backstab: item?.backstab || 2, knock: item?.knock ?? 0.1, armed: item?.type === 'weapon' }); felt = Math.max(felt, n); kill ||= c.dead;
      impact((c.low ? new THREE.Vector3(c.low.x, c.low.y + 0.5, c.low.z) : c.pos.clone().setY(c.pos.y + c.T.h * 0.6)).addScaledVector(new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw)), -Math.min(0.5, c.T.r ?? 0.4)), c.stone ? 'dull' : 'hide', clamp(felt / 40, 0.2, 1)); }
    punch(Math.min(HIT_MAX, 0.26 + (HEFT[kind] ?? 0.08) + clamp(felt / 60, 0, 0.15) + (kill ? 0.15 : 0)), { x: Math.sin(P.yaw), z: Math.cos(P.yaw) });
    hitStop(kill ? STOP.kill : HEAVY.has(kind) ? STOP.heavy : more ? STOP.more : STOP.blow);
    // (its sound: an axe's, a blade's (a dagger, a spear, the Chimera's claws), or a blunt one's (a club, a fist))
    if (!more) P.stats.train(kind, 12.5); if (!targets[0].stone) g.sound?.('hit', { at: targets[0].pos.clone().setY(targets[0].pos.y + targets[0].T.h * 0.6), kind: kind === 'axe' ? 'axe' : kind === 'dagger' || kind === 'spear' || kind === 'sword' || (!item && P.stats.has('claws')) ? 'blade' : 'blunt', type: targets[0].type });
    return true;
  }
  // ---- a creature's blow lands on the player (from: where it came from, if not the creature: a thorn, a rock, the slam's
  // wave). Returns what came of it: 'dodged', 'blocked' (all of it soaked), or the damage taken. sure: no guard holds it
  // (a falling tree, harvest.js crush: a shield doesn't stop a trunk; Zeus's bolt; a roll still takes you clear). tick: a
  // stream, not a blow (the Chimera's fire, TICK), with its running total ({ raw, taken }) that armour is taken off whole
  hitPlayer(c, [lo, hi, kind], { from, sure, tick, body } = {}) {
    const g = this.g, P = g.player, S = P.stats; let dmg = rr(lo, hi) * c.dmgK * (g.resists?.(kind) ? 0.5 : 1);   // (armour that resists the kind: half of it)
    if (P.dodging || g.acts?.cine?.safe) return 'dodged';   // (rolled clear: player.js; or lifted up by a boss's power: ascend.js)
    const src = from || c.pos;
    // blocking: facing what the blow comes from (a thrown thing's own way, not the thrower's) with a weapon or shield raised
    if (g.net?.on && c.type) dmg *= g.net.beasts.menace(P.pos);   // (with friends by, blows are a little harder)
    const facing = Math.abs(angDiff(Math.atan2(src.x - P.pos.x, src.z - P.pos.z), P.yaw)) < 1.2;
    if (P.blocking && facing && !sure) {
      // (a parry needs a weapon or shield that can parry: a tower shield only soaks; Zeus's Blessing hardens the guard; a
      // stream of fire is only ever soaked)
      const bonus = this.parryBonus(), parry = !tick && this.blockT < PARRY_WINDOW && bonus > 0, blk = this.blockValue() * S.damageK('blocking') * this.blessK() * (parry ? bonus : 1);
      const soaked = parry && c.boss ? dmg : Math.min(dmg, blk), cost = (tick ? 1 : 5) + Math.min(soaked, blk) * 0.5;   // (a lick of fire on the guard: little more than what it soaks; a boss's blow parried held whole, for the stamina of what the guard holds)
      if (S.use(cost, 'blocking')) {
        const fwd = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw)), at = this.guardAt(fwd), away = { x: P.pos.x - src.x, z: P.pos.z - src.z }, back = { x: -away.x, z: -away.z }, wood = this.guardWood();
        dmg -= soaked; S.train('blocking', 12.5); this.lastGuard = { parry, at: performance.now() };
        if (parry) {
          // A parry staggers the one that struck, as in Valheim, but never a boss, nor a heavy beast (a giant) unless the
          // guard held at least PARRY_FORCE of its blow; a thrown thing, a shockwave or a bolt staggers no one (from)
          parryFx(at, back, { wood }); punch(PARRY.kick, away); hitStop(PARRY.stop); g.sound?.('parry', { wood }); P.hero.parried?.(1);
          const stagger = !from && !c.boss && (!c.T.heavy || blk >= (dmg + soaked) * PARRY_FORCE); if (stagger && !g.creatures.stagger?.(c, P.pos)) { c.hitT = 1.8; c.atkCd = 2.2; }
          // (a boss: its body's blow parried, it reels the longer the better you guard)
          const lv = clamp(((S.skills.blocking?.level ?? 1) - 1) / 99, 0, 1), secs = BOSS_PARRY.secs[0] + (BOSS_PARRY.secs[1] - BOSS_PARRY.secs[0]) * lv, reel = c.boss && (!from || body) && g.trial?.reel?.(c, secs);
          if (c.boss) this.lastGuard.reel = reel ? secs : 0;
          g.hud.toast(reel === 'down' ? '<b>Parried!</b> The serpent goes down' : reel ? `<b>Parried!</b> ${c.T.name} reels` : c.boss ? '<b>Parried!</b> Not a scratch' : stagger || from ? '<b>Parry!</b>' : '<b>Parried</b>, but it is too heavy to stagger', 'small');
        } else {
          // (a plain block: a dull knock, a few splinters or grit, a smaller kick, and the blow shoves you back a step)
          if (tick) { if (this.tickFx(tick, 'guard')) { blockFx(at, back, { wood }); g.sound?.('block', { wood }); } punch(TICK.kick, away); }
          else { blockFx(at, back, { wood }); punch(Math.min(BLOCK.most, BLOCK.base + soaked / 60), away); hitStop(BLOCK.stop); g.sound?.('block', { wood }); P.hero.parried?.(0.45);
            const l = Math.hypot(away.x, away.z) || 1; P.hv.x += (away.x / l) * BLOCK.shove; P.hv.z += (away.z / l) * BLOCK.shove; }
          this.g.owl?.hint?.('parry');   // (the first blow met on the guard: how to turn a block into a parry)
        }
      } else { S.add('stunned', 1.2); g.hud.toast('Your guard breaks'); g.sound?.('guardBreak'); punch(0.7, { x: P.pos.x - src.x, z: P.pos.z - src.z }); }
    }
    if (dmg <= 0.05) return 'blocked';
    // (a stream's armour off the whole of it so far, not each lick of it, or the armour's curve would shrug every one off)
    let final; if (tick) { tick.raw += dmg; final = Math.max(0, armorReduce(tick.raw, g.armor?.() ?? 0) - tick.taken); tick.taken += final; } else final = armorReduce(dmg, g.armor?.() ?? 0);
    if (tick) return this.tickTaken(c, final, src, tick);
    // (a blow taken kicks the view away from whoever struck it, by how much it hurt; a big one rumbles on a little; and the
    // edge of the screen it came from glows red, as the camera sees it: ahead is the top, behind the bottom)
    // (a giant boss's blow lands harder still: a heavy impact under the cry, the view kicked hard and rumbling on)
    S.damage(final); this.lost(final); g.hud.hurt(final / Math.max(10, S.maxHealth) * 2); punch(c.boss ? clamp(0.9 + final / 40, 1, 1.4) : TAKEN.base + (TAKEN.most - TAKEN.base) * clamp(final / TAKEN.full, 0, 1), { x: P.pos.x - src.x, z: P.pos.z - src.z });
    addShake(c.boss ? clamp(0.4 + final / 60, 0.4, 0.85) : clamp(0.12 + final / 80, 0.12, 0.4)); hitStop(c.boss || final > 20 ? 0.08 : 0.05); g.sound?.('hurt', { voice: g.heroVoice?.() ?? true });
    if (c.boss) g.sound?.('bossHit', { k: clamp(0.6 + final / 40, 0.6, 1.2) });
    if (c.type) g.owl?.want?.('fight');   // (the first blow a beast lands on you brings the Owl with her counsel on guarding and rolling)
    { const f = camera.getWorldDirection(_f), dx = src.x - P.pos.x, dz = src.z - P.pos.z, fl = Math.hypot(f.x, f.z) || 1; g.hud.hurtFrom?.((dx * -f.z + dz * f.x) / fl, (dx * f.x + dz * f.z) / fl, clamp(final / 25, 0.25, 1)); }
    if (!S.dead) P.hero.hurt(final, S.maxHealth);   // (a flinch, or a stagger back from a big blow)
    g.acts?.hurt(final);   // (a hard enough blow breaks off eating, praying, sitting)
    // (a heavy blow knocks you back; a giant boss's sends you flying, the harder the further)
    if (c.T.heavy) { const d = P.pos.clone().sub(src).setY(0).normalize(); P.hv.addScaledVector(d, c.boss ? 13 + Math.min(9, final * 0.25) : 9); P.vel.y = c.boss ? 6.5 : 4; P.onGround = false; }
    // gear wears a little when you're hit
    for (const s of g.inv.slots) if (s?.worn && ITEMS[s.id].armor && s.dur !== undefined) s.dur = Math.max(0, s.dur - 0.5);
    return final;
  }
  // (the health you lost, said over you where it was lost: hud.js damageNumber)
  lost(n) { const P = this.g.player; if (!P.stats.god) this.g.hud.damageNumber?.(_d.copy(P.pos).setY(P.pos.y + P.tall * 0.75), n, { you: true }); }
  // A lick of a stream taken (hitPlayer tick): the health it costs and the red at the screen's edge, a light kick, no
  // knock back or hit-stop, the cry and the flinch only now and then (tickFx), the gear worn a little
  tickTaken(c, final, src, tick) {
    const g = this.g, P = g.player, S = P.stats; if (final <= 0) return 0;
    S.damage(final); if ((tick.shown = (tick.shown || 0) + final) >= 3) { this.lost(tick.shown); tick.shown = 0; } g.hud.hurt(final / Math.max(10, S.maxHealth) * 2); punch(TICK.kick, { x: P.pos.x - src.x, z: P.pos.z - src.z }); addShake(TICK.shake);
    if (this.tickFx(tick, 'voice')) { g.sound?.('hurt', { voice: g.heroVoice?.() ?? true }); if (!S.dead) P.hero.hurt(final, S.maxHealth); }
    { const f = camera.getWorldDirection(_f), dx = src.x - P.pos.x, dz = src.z - P.pos.z, fl = Math.hypot(f.x, f.z) || 1; g.hud.hurtFrom?.((dx * -f.z + dz * f.x) / fl, (dx * f.x + dz * f.z) / fl, clamp(final / 25, 0.25, 1)); }
    g.acts?.hurt(final);
    for (const s of g.inv.slots) if (s?.worn && ITEMS[s.id].armor && s.dur !== undefined) s.dur = Math.max(0, s.dur - 0.5 * TICK.wear);
    return final;
  }
  // whether a stream's sound and flinch play this lick (k: which): at most every TICK.voice seconds of the game's time
  tickFx(tick, k) { const t = (this.clock || 0), at = (tick.fx ||= {}); if (at[k] !== undefined && t - at[k] < TICK.voice) return false; at[k] = t; return true; }
  // where a blow meets the guard: before the chest, drawn towards the hand that holds it up (the shield's, or the weapon's)
  guardAt(fwd) {
    const P = this.g.player, at = P.pos.clone().setY(P.up(1.3)).addScaledVector(fwd, 0.6), shield = this.g.inv.slots.some((s) => s?.worn === 'left' && ITEMS[s.id].type === 'shield'), hb = P.hero.bones?.[shield ? 'mixamorigLeftHand' : 'mixamorigRightHand'];
    if (hb) { const h = hb.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.2); if (h.distanceTo(at) < 1.2) at.lerp(h, 0.6); }
    return at;
  }
  // whether the guard is wood (a shield of wood or wicker, a club, the bow) or metal (bronze, a blade): how it rings
  guardWood() { const l = this.g.inv.slots.find((s) => s?.worn === 'left' && ITEMS[s.id].type === 'shield'), d = l ? ITEMS[l.id] : this.g.bow?.() || this.g.held(); return !d || d.wood === true || (d.wood !== false && /crude|wood|club|bow|wicker|pelta/i.test(d.id + ' ' + (d.name || ''))); }
  blockValue() { const l = this.shield(); if (l) return ITEMS[l.id].block; return this.guardWeapon()?.block ?? 0; }
  // (what can't parry, a tower shield, has no parry bonus: 0, and the guard only soaks)
  parryBonus() { const l = this.shield(); return (l ? ITEMS[l.id].parry : this.guardWeapon()?.parry) ?? 0; }
  // the shield on your arm, if any; the weapon in your hands that guards without one (the bow too, as in Valheim): never
  // a tool, which raises no guard at all (Valheim's way: a pickaxe or a torch doesn't block)
  shield() { return this.g.inv.slots.find((s) => s?.worn === 'left' && ITEMS[s.id].type === 'shield'); }
  guardWeapon() { const r = this.g.bow?.() || this.g.held(); return r?.type === 'weapon' ? r : null; }
  // Zeus's Blessing: +10% to the blows you strike, melee and arrows, and to your guard (stats.js CONDITIONS)
  blessK() { return this.g.player.stats.has('zeusBlessing') ? 1.1 : 1; }
  // a friend's arrow in flight, to be seen: it hurts nothing here (net/beasts.js)
  theirShot(d) {
    const ok = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite); if (!d || !ok(d.p) || !ok(d.v) || this.arrows.length > 120) return; const m = (arrowOf(String(d.id)) || fallbackArrow()).clone(), v = new THREE.Vector3().fromArray(d.v); m.position.fromArray(d.p); m.lookAt(m.position.clone().add(v)); m.userData.nearShadow = true; scene.add(m);
    this.arrows.push({ id: 'crudeArrow', m, v, life: 0, dmg: [], k: 0, stuck: false, theirs: true }); this.g.sound?.('bow', { at: m.position.clone() });
  }
  // ---- thrown things (THORN): from o.from (the thrower's hand) at where you stand as it leaves the hand, so moving dodges it
  throwAt(c, dmg, o = {}) {
    const from = o.from?.clone() || c.pos.clone().setY(c.pos.y + c.T.h * 0.75), Q = c.far ? this.g.net.beasts.prey(c) : this.g.player, to = Q.pos.clone().setY(Q.up(1.1)), F = o.rock ? ROCK : THORN, size = o.size || 1;
    const t = from.distanceTo(to) / (F.v * (o.rock ? Math.sqrt(size) : 1)), v = to.clone().sub(from).divideScalar(t); v.y += 0.5 * F.grav * t;
    let th = null, m;
    if (o.rock) { m = new THREE.Mesh(rockGeo, rockMat); m.scale.setScalar(size); m.castShadow = true; m.userData.nearShadow = true; scene.add(m); }
    else { th = this.spare.pop() || makeThorn(); m = th.g; scene.add(m, th.trail); const p = th.trail.geometry.attributes.position; for (let i = 0; i < THORN.trail; i++) from.toArray(p.array, i * 3); p.needsUpdate = true;
      burst(from, { color: GLOW, n: 10, speed: 2.2, size: 0.06, grav: 1, life: 0.5, glow: true }); this.g.sound?.('thornThrow', this.g.creatures.near?.(c) ?? 1); }
    m.position.copy(from); m.lookAt(from.clone().add(v)); this.thorns.push({ m, th, v, c, dmg, life: THORN.life, rock: o.rock, size, grav: F.grav, leafT: 0, e: 0 });
    return this.thorns[this.thorns.length - 1];
  }
  park(th) { th.g.position.copy(PARK); th.trail.geometry.attributes.position.array.fill(-5000); th.trail.geometry.attributes.position.needsUpdate = true; scene.add(th.g, th.trail); this.spare.push(th); }
  // A dryad winding up a throw: the glow gathers in her hand (k: how far into the wind-up, 0 to 1). Called each frame of
  // it; a glow not asked for in a frame goes out (update).
  charge(c, k) {
    let h = this.glows.get(c); if (!h) { h = this.glowSpare.pop() || new THREE.Mesh(glowGeo, glowMat); this.glows.set(c, h); scene.add(h); }
    h.position.copy(c.body.hand?.() || c.pos.clone().setY(c.pos.y + c.T.h * 0.75)); h.scale.setScalar(0.06 + 0.2 * clamp(k, 0, 1) * (1 + 0.15 * Math.sin(k * 40))); h.userData.asked = true;
    if (Math.random() < 0.5) burst(h.position, { color: LEAF[Math.floor(Math.random() * LEAF.length)], n: 1, speed: 0.6, size: 0.04, grav: -0.6, life: 0.5, up: 0.4 });
  }
  // ---- the bow
  get bow() { return this.g.player.bow; }
  setBow(st, extra) { this.g.player.bow = { st, t: 0, ph: 0, ...extra }; if (st === 'draw') this.g.sound?.('bowDraw'); }   // (the string creaks as it's drawn)
  // arrows of every kind in the pack (the bow looses the kind chosen, game.js ammo, and goes on to the next when they're spent)
  arrowsLeft() { let n = 0; for (const s of this.g.inv.slots) if (s && ITEMS[s.id].type === 'ammo') n += s.n; return n; }
  // seconds to a full draw with this bow, at the Bowman skill's level now
  drawTime(bow) { return (bow.draw ?? 1.5) * (1 - BOW.skill * (this.g.player.stats.skills.bow.level - 1) / 99); }
  // where the draw clip stands, f of the way to a full draw taking F seconds: the bow raised and nocked, then the string pulled
  drawPhase(f, F) { const r = Math.min(BOW.share, BOW.raise / F); return f < r ? (PULL * f) / r : PULL + ((1 - PULL) * (f - r)) / (1 - r); }
  // the pose the arms are in now, for the next state to blend from (hero.js poseBow)
  bowFrom(b) { return b.st === 'aim' ? { fromC: 'bowAim', fromT: Math.min(b.t / CLIPS.bowAim.dur, 1) } : b.st === 'draw' ? { fromC: 'bowDraw', fromT: Math.max(b.ph, b.from || 0) } : { fromC: b.fromC, fromT: b.fromT }; }
  // the draw let down without loosing (the guard raised, too tired, no longer free to): the arrow stays in the quiver
  letDown(why) { this.setBow('lower', this.bowFrom(this.bow)); if (why) this.say(why); }
  say(msg) { const t = this.clock || 0; if (this.said === msg && t - this.saidT < 5) return; this.g.hud.toast(msg); this.said = msg; this.saidT = t; }   // (the same word not again within 5 s of the game's time)
  updateBow(dt) {
    const g = this.g, P = g.player, S = P.stats, bow = g.bow();
    if (!bow) { if (P.bow) P.bow = null; this.nock.visible = false; this.spent = false; g.hud.reticle?.(null); return; }
    if (!P.bow) this.setBow('ready');
    let b = P.bow; b.t += dt;
    // (free to draw: not in a menu, a roll or the water. The guard raised (RMB: the bow blocks, as in Valheim) lets the draw
    // down, and LMB must be let go and pressed again to draw, as after running out of arrows or breath; but RMB and Space
    // roll: the roll lets the draw down and, LMB still held, it's drawn again after, once RMB is let go)
    const free = !input.uiOpen && !P.dead && !P.swimming && !P.dodge && !P.seat, rmb = input.clicks.includes(2);
    if (!input.lmb || P.dodge) this.spent = false;
    const want = input.lmb && !this.spent && free && !input.rmb;
    if (b.st === 'draw' || b.st === 'aim') {
      if (rmb || b.bow !== bow) { this.letDown(); this.spent = true; }
      else if (!free) this.letDown();
      else if (!input.lmb) {   // loosed: as strong as it was drawn
        const f = b.f, from = this.bowFrom(b); if (f < DRAW_MIN) this.letDown(); else { this.shoot(f); this.setBow('loose', { ...from, f, bow }); }
      } else if (!S.use((b.st === 'draw' ? BOW.pull / b.F : BOW.stam) * dt, 'bow')) { this.letDown('Too tired to hold the draw'); this.spent = true; }
      else { b.f = Math.min(1, b.f + dt / b.F); b.ph = this.drawPhase(b.f, b.F); if (b.st === 'draw' && b.f >= 1) { this.setBow('aim', { f: 1, ph: 1, F: b.F, bow, ammo: b.ammo }); } }
    } else if (want) {
      if (this.arrowsLeft() <= 0) { this.say('No arrows. Craft some at a workbench.'); this.spent = true; }
      else if (!S.god && S.stamina < 1) { this.say('Too tired to draw the bow'); this.spent = true; }
      // (straight after a loose the bow is up already: drawn again from there, the string the only thing to pull)
      else this.setBow('draw', { ...this.bowFrom(b), from: b.st === 'loose' ? 0.24 : 0, f: 0, F: this.drawTime(bow), bow, ammo: g.ammo() });   // (the kind nocked: chosen, or the first in the pack)
    } else if (b.st === 'loose' && b.t >= BOW.loose) this.setBow('lower', { fromC: b.fromC, fromT: b.fromT, shot: true });
    else if (b.st === 'lower' && b.t >= BOW_DUR.lower) this.setBow('ready');
    b = P.bow;
    g.hud.reticle?.(b.st === 'draw' || b.st === 'aim' ? b.f : null);   // (the crosshair's ring closing in as the string comes back)
    if (P.aiming) P.aimPt = this.aimPoint(P.aimPt || new THREE.Vector3());
    // the arrow on the string
    const on = (b.st === 'draw' && Math.max(b.ph, b.from || 0) > 0.45) || b.st === 'aim', H = P.hero;
    const kind = b.ammo || 'crudeArrow'; if (this.nock.userData.kind !== kind) { this.nock.clear(); this.nock.userData.kind = kind; }   // (the arrow on the string is the kind that will fly)
    if (on && arrowOf(kind) && !this.nock.children.length) this.nock.add(arrowOf(kind).clone());
    this.nock.visible = on && !!H.bones.mixamorigRightHand;
    if (this.nock.visible) { const r = H.bones.mixamorigRightHand.getWorldPosition(new THREE.Vector3()), d = H.bones.mixamorigLeftHand.getWorldPosition(new THREE.Vector3()).sub(r).normalize(); this.nock.position.copy(r).addScaledVector(d, 0.4); this.nock.lookAt(this.nock.position.clone().add(d)); }
  }
  // a whole arrow taken out of what it stuck in: { id } or null
  pull(a) { const i = this.arrows.indexOf(a); if (i < 0) return null; scene.remove(a.m); this.arrows.splice(i, 1); return { id: a.id }; }
  aimPoint(out) {
    const o = camera.position, d = camera.getWorldDirection(_d), m = _m;
    for (let t = 2; t < 120; t += 1) { out.copy(o).addScaledVector(d, t); if (out.y < heightAt(out.x, out.z)) return out; for (const c of this.g.creatures.list) if (!c.dead && out.distanceTo(m.copy(c.pos).setY(c.pos.y + c.T.h * 0.5)) < c.T.r + 0.4) return out; }
    return out.copy(o).addScaledVector(d, 120);
  }
  shoot(power) {
    const g = this.g, P = g.player, id = g.ammo(); if (!id || !g.inv.take(id, 1)) return;
    const bow = g.bow(), dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const H = P.hero, start = H.bones.mixamorigLeftHand ? H.bones.mixamorigLeftHand.getWorldPosition(new THREE.Vector3()) : P.pos.clone().setY(P.pos.y + 1.5);
    const target = this.aimPoint(new THREE.Vector3()), v = target.sub(start).normalize().multiplyScalar(ARROW.V[0] + (ARROW.V[1] - ARROW.V[0]) * power);
    // accuracy: an untrained archer's arrows wander a little
    const spread = 0.02 * (1 - (P.stats.skills.bow.level - 1) * 0.003) * (1.2 - power); v.x += rr(-1, 1) * spread * v.length(); v.y += rr(-1, 1) * spread * v.length();
    const m = arrowOf(id) ? arrowOf(id).clone() : fallbackArrow(); m.position.copy(start); scene.add(m);
    // (the bow's pierce and the arrow's added up, Valheim's way, any other kind the arrow carries (fire, poison) as it is;
    // all of it as strong as the draw)
    const A = ITEMS[id].dmg, dmg = [[(bow.dmg[0][0] + A[0][0]) * power, 'pierce'], ...A.slice(1).map(([n, kd]) => [n * power, kd])];
    // (an arrow grows with the Bowman skill as a blade does with its own, with Zeus's Blessing and with what the helmet
    // adds to bows (bowDmg); it takes the bow's own sneak-attack multiplier)
    let helm = 0; for (const s of g.inv.slots) if (s?.worn && ITEMS[s.id]?.bowDmg) helm += ITEMS[s.id].bowDmg;
    const k = P.stats.damageK('bow') * this.blessK() * (1 + helm);
    this.arrows.push({ id, m, v, life: 0, dmg, k, backstab: bow.backstab || 3, knock: Math.max(bow.knock ?? 0.1, ITEMS[id].knock ?? 0), stuck: false });
    if (g.net?.on) g.net.tellAll('shot', { id, p: m.position.toArray().map((q) => +q.toFixed(2)), v: v.toArray().map((q) => +q.toFixed(2)) });
    g.sound?.('bow'); P.stats.train('bow', 2);
  }
  update(dt) {
    const g = this.g, P = g.player;
    this.clock = (this.clock || 0) + dt;   // (the game's own time: what's timed here keeps to it)
    // blocking with RMB (the bow too, as in Valheim, poorly: its own block value; only a weapon or a shield raises a
    // guard, never a tool, the hammer or a torch; not seated, nor while stunned: a broken guard stays open). The guard is
    // down while a swing goes, but RMB still held it isn't raised afresh after it: no new parry window from swinging
    // (blockT counts from when RMB went down, held)
    const canBlock = !P.seat && !g.equippedTool('build') && (!!this.shield() || !!this.guardWeapon());   // (the hammer's RMB is its menu)
    const held = canBlock && input.rmb && !input.uiOpen && !P.dead && !P.swimming && !P.stats.has('stunned');
    const was = P.blocking; P.blocking = held && P.swing <= 0;
    // (and stamina doesn't come back while the guard is held, Valheim's way: stats.js staminaUsedT)
    if (P.blocking) P.stats.staminaUsedT = 0;
    // RMB held with anything at all (a weapon, a shield, the bow, bare hands; not the hammer, whose RMB is its
    // menu): Space then rolls (player.js), as in Valheim
    P.guardUp = input.rmb && !input.uiOpen && !P.dead && !P.swimming && !P.seat && !g.equippedTool('build');
    if (P.blocking && !was) P.stats.learn('blocking');   // (the first guard raised finds the skill, before any blow meets it)
    // a one-handed weapon and a shield: the hero stands on guard (hero.js)
    const r = g.held(); P.guard = !!r && r.type === 'weapon' && r.hands === 1 && g.inv.slots.some((s) => s?.worn === 'left' && ITEMS[s.id].type === 'shield');
    this.blockT = held ? (this.guardHeld ? this.blockT + dt : 0) : 0; this.guardHeld = held;
    this.updateBow(dt);
    // arrows: fall from the moment they're loosed (ARROW); stick where they land
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i]; a.life += dt;
      if (a.stuck) { if (a.life > (a.whole ? ARROW.lies : ARROW.broken)) { scene.remove(a.m); this.arrows.splice(i, 1); } continue; }
      const prev = a.m.position.clone(); a.m.position.addScaledVector(a.v, dt); a.m.position.y -= 0.5 * ARROW.G * dt * dt; a.v.multiplyScalar(Math.exp(-ARROW.DRAG * dt)); a.v.y -= ARROW.G * dt; a.m.lookAt(a.m.position.clone().add(a.v));
      const p = a.m.position;
      // (what stands in its way first, along the whole of this frame's flight, not only where it ends: a wall, a trunk, a
      // post it passed through in the frame; the flight cut short there, and only what's before that can be hit)
      const wall = this.sweep(prev, p); if (wall) p.copy(wall.at);
      // (a creature anywhere along that flight; a giant boss by its body's whole length, the Chimera's head and tail too:
      // creatures.js gap; and each of the Chimera's heads where it is just then: chimera.js struck)
      _seg.set(prev, p); let hitC = null;
      for (const c of g.creatures.list) { if (c.dead || (a.glanced && c.stone)) continue;
        if (c.T.body) { const L = prev.distanceTo(p), n = Math.max(1, Math.ceil(L / 0.25)); for (let j = 0; j <= n && !hitC; j++) { _q.copy(prev).lerp(p, j / n); if (c.body.struck?.(_q) ?? (_q.y > c.pos.y - 0.2 && _q.y < c.pos.y + c.T.h && g.creatures.gap(c, _q.x, _q.z).d < c.T.r)) hitC = c; } if (hitC) break; continue; }
        _m.copy(c.pos).setY(c.pos.y + c.T.h * 0.55); if (_seg.closestPointToPoint(_m, true, _q).distanceTo(_m) < c.T.r + c.T.h * 0.25) { hitC = c; break; } }
      if (hitC?.stone && !a.theirs) { g.creatures.hurt(hitC, a.dmg, p, { ranged: true }); a.glanced = true; a.flat = 0; a.v.multiplyScalar(-0.12).y += 2; continue; }   // (stone: it glances off and falls, game/stone.js)
      if (hitC && a.theirs) { scene.remove(a.m); this.arrows.splice(i, 1); continue; }
      if (hitC) { g.creatures.hurt(hitC, a.dmg, prev, { ranged: true, k: a.k, backstab: a.backstab, knock: a.knock }); P.stats.train('bow', 12.5); if (Math.random() < ARROW.KEEP) (hitC.arrows ||= []).push(a.id); scene.remove(a.m); this.arrows.splice(i, 1); g.sound?.('arrowHit', { at: p.clone() }); continue; }
      const gh = heightAt(p.x, p.z);
      if (a.life > ARROW.life) { scene.remove(a.m); this.arrows.splice(i, 1); continue; }
      if (p.y < gh || wall) { a.stuck = true; a.life = 0; a.whole = !a.theirs && Math.random() < ARROW.KEEP; if (p.y < gh) p.y = gh + 0.05; burst(p, { color: wall ? 0x8a6440 : 0x7a6a50, n: 4, speed: 1.5, size: 0.04 }); g.sound?.(wall ? 'arrowWood' : 'arrowThud', { at: p.clone() }); }   // (into a trunk, a log or a wall: wood)
    }
    // the glows in dryads' hands: out once not asked for
    for (const [c, h] of this.glows) { if (h.userData.asked) { h.userData.asked = false; continue; } scene.remove(h); this.glows.delete(c); this.glowSpare.push(h); }
    // thrown things: a thorn hits you if it passes within its reach of your body (from the knees to the head) on its way
    for (let i = this.thorns.length - 1; i >= 0; i--) {
      const t = this.thorns[i], p = t.m.position, prev = p.clone(); t.life -= dt; t.e += dt; t.v.y -= t.grav * dt; p.addScaledVector(t.v, dt);
      if (t.rock) t.m.rotation.x += dt * 6; else { t.m.lookAt(p.clone().add(t.v)); t.th.core.rotation.z += dt * 9; t.th.halo.scale.set(0.15, 0.15, 0.5).multiplyScalar(1 + 0.15 * Math.sin(t.e * 30));
        const a = t.th.trail.geometry.attributes.position; a.array.copyWithin(3, 0, (THORN.trail - 1) * 3); p.toArray(a.array, 0); a.needsUpdate = true;
        if ((t.leafT -= dt) <= 0) { t.leafT = 0.045; burst(p, { color: LEAF[Math.floor(Math.random() * LEAF.length)], n: 1, speed: 0.5, size: 0.07, grav: 2, life: 1, up: 0.2 }); } }
      let hit = false;
      if (!P.dead && !t.passed) for (let k = 1; k <= 3 && !hit; k++) { const q = prev.clone().lerp(p, k / 3), y = clamp(q.y, P.up(0.35), P.up(1.75)); hit = Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < (t.rock ? 0.65 + 0.45 * t.size : THORN.r) && Math.abs(q.y - y) < (t.rock ? 0.35 + 0.45 * t.size : 0.3); }
      if (hit) {
        const r = this.hitPlayer(t.c, t.dmg, { from: prev });
        if (r === 'dodged') { t.passed = true; continue; }   // (rolled under it: it flies on past)
        if (t.rock) dust(p.clone(), Math.round(14 * Math.sqrt(t.size)), 0x9a9080, 0.6 * Math.sqrt(t.size)); else this.thornBurst(p, r !== 'blocked', 1);
        this.drop(i); continue;
      }
      // (a boss's boulder crushes whatever else it meets on its way as it would you, each once, and flies on: creatures.js caught)
      if (t.rock && t.c.boss) g.creatures.caught(t.c, (k) => { if (t.struck?.has(k)) return null;
        for (let j = 1; j <= 3; j++) { const q = prev.clone().lerp(p, j / 3), y = clamp(q.y, k.pos.y + Math.min(0.35, k.T.h * 0.3), k.pos.y + k.T.h * 0.92);
          if (Math.hypot(q.x - k.pos.x, q.z - k.pos.z) < 0.25 + 0.45 * t.size + k.T.r && Math.abs(q.y - y) < 0.35 + 0.45 * t.size) { (t.struck ||= new Set()).add(k); return t.dmg; } }
        return null; }, prev);
      // (a thorn into a trunk or a wall stops there; a boss's boulder too, against what stands in its way: a wall, a column,
      // the boulders round the ruin, what you built, where it bursts as on the ground)
      const landed = p.y < heightAt(p.x, p.z), wall = landed ? null : this.sweep(prev, p, t.rock ? 0.25 + 0.45 * t.size : 0), tree = !!wall; if (wall) p.copy(wall.at);
      if (t.rock && wall?.k.ref?.piece && !t.c.far) g.build?.damage(wall.k.ref.piece, rr(t.dmg[0], t.dmg[1]) * (t.c.dmgK ?? 1) * 2, wall.at);   // (a boulder into a wall of yours breaks it as a blow would: creatures.js smash)
      if (t.life <= 0 || landed || tree) { if (t.rock) { const k = Math.sqrt(t.size); dust(p.clone(), Math.round(16 * k), 0x9a9080, 0.6 * k); burst(p.clone(), { color: 0x8f8678, n: Math.round(8 * k), speed: 4 * k, size: 0.12 * k }); addShake(0.25 * k); g.sound?.('boulder', { at: p.clone(), land: true }); if (t.size > 1.5) g.sound?.('slam', { at: p.clone(), big: true }); } else if (t.life > 0) this.thornBurst(p, false, clamp(1 - P.pos.distanceTo(p) / 40, 0.2, 1)); this.drop(i); }
    }
  }
  // The first collider a flight from a to b meets (a trunk, a post, a wall: round, as tall as it stands), widened by r (a
  // boulder's own size), and where: { k, at }; null if none. One the flight starts inside doesn't count (a bow drawn with
  // the hand in a wall's circle, a rock torn up beside a column), so a shot is never stopped where it begins
  sweep(a, b, r = 0) {
    const ux = b.x - a.x, uz = b.z - a.z, L2 = ux * ux + uz * uz, L = Math.sqrt(L2); if (L < 1e-6) return null; let best = null, bt = Infinity;
    for (const k of this.g.colliders.near((a.x + b.x) / 2, (a.z + b.z) / 2, L / 2 + 1 + r)) {
      const R = k.r + r, ox = a.x - k.x, oz = a.z - k.z; if (ox * ox + oz * oz < R * R) continue;
      const pb = (ox * ux + oz * uz) / L2, qc = (ox * ox + oz * oz - R * R) / L2, disc = pb * pb - qc; if (disc < 0) continue;
      const t = -pb - Math.sqrt(disc); if (t < 0 || t > 1 || t >= bt) continue;
      const y = a.y + (b.y - a.y) * t; if (k.h !== undefined && (y > (k.y ?? 0) + k.h || y < (k.y ?? -1e9))) continue;
      bt = t; best = k;
    }
    return best ? { k: best, at: _w.copy(a).lerp(b, Math.max(0, bt - 0.01)) } : null;
  }
  // where a thorn lands or strikes: a burst of leaves and green sparks (more when it struck you), and its crack
  thornBurst(p, onYou, k) {
    burst(p, { color: LEAF[0], n: onYou ? 16 : 9, speed: 3, size: 0.07, grav: 5, life: 1.1, up: 2 }); burst(p, { color: LEAF[3], n: onYou ? 10 : 5, speed: 2.4, size: 0.05, grav: 4, life: 0.9, up: 1.5 });
    burst(p, { color: GLOW, n: onYou ? 12 : 6, speed: 4, size: 0.045, grav: 6, life: 0.35, up: 1.5, glow: true });
    this.g.sound?.('thornHit', k);
  }
  drop(i) { const t = this.thorns[i]; this.thorns.splice(i, 1); if (t.th) { scene.remove(t.th.trail); this.park(t.th); } else scene.remove(t.m); }
}
