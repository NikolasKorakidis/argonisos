// Fire light. Every point light costs every lit pixel (grass included), so there is one small fixed pool shared by all
// fires, braziers and torches: each frame, sources ask for light and the ones nearest the camera get it. The pool size
// never changes, so shaders never recompile.
//   A flame's light moves with it (render/flame.js: a source gives where it rests and where its light is this moment), and a
// light comes up and goes down over a quarter of a second as the pool passes from fire to fire, rather than jumping.
// The nearest of them casts shadows (Valheim's night: the hut's posts and the hero throwing long shadows from the fire),
// on High and Ultra: one small cube shadow map, drawn again at most every other frame while it is near the camera (as its
// flame wanders and what stands round it moves) and once whenever it moves to another fire. Whether it casts is fixed for
// the visit's preset as far as the shaders go (a light that starts or stops casting recompiles every lit material), so a
// switch to or from Medium changes it at once but costs that one hitch.
import * as THREE from 'three';
import { scene, camera, CONTEXT } from './core.js';
import { ULTRA, BOOT_GFX } from './quality.js';
import { INDOOR } from './indoor.js';
import { FIGURE } from './figure.js';

// (On Ultra, for high-end PCs, twice the pool, and fires light the land from further off: a camp of several fires at
// night is lit by all of them, and a town's braziers are seen across the square)
export const FIRES = [];   // (the pool's lights, for their glow in the mist: atmosphere.js)
const N = ULTRA ? 6 : 3, REACH = ULTRA ? 120 : 70, pool = [], asks = [];
for (let i = 0; i < N; i++) { const L = new THREE.PointLight(0xffa050, 0, 18, 1.6); L.castShadow = false; scene.add(L); pool.push(L); FIRES.push(L); }
// the shadow-casting one: its cube map's faces SHADOW_N texels square, a little bias for the rough ground and logs. It
// draws again while something that moves (the hero, a creature: a skinned body) is within its reach and the camera within
// SHADOW_NEAR metres of it (further off its shadows can't be told apart), or while you are near enough (SWAY) to see the
// shadows sway as the flame does: then every other frame, and never more than DRAWS times a second.
// Its six faces draw only what stands within its reach: the things found there (the hut, the workbench, the hero, a
// creature, a column) are put on a layer of their own every so often (CASTS), which is all its shadow camera sees, and
// taken off it again once out of reach (left on, every mesh that had ever stood by a fire, a deer that once grazed by
// one, was drawn into all six faces wherever it had gone). The world-wide batches (the trees, the grass, the ground
// cover: one draw for every cell) stay off it: drawn six times over they made each update cost more than the rest of
// the frame. And the faces are drawn from that list alone (CASTERS, core.js), not by walking the whole scene six times:
// some 2,600 objects for each face, for the fifty-odd that stand round a fire.
// Only a light that stays put casts (a fire, a brazier, a stand of torches): the torch in your hand moved the caster
// every frame, and every frame it drew all six faces and searched the scene again. (But in the Labyrinth's dark, where
// yours is the light you go by and little stands round you to be drawn, your torch casts, whatever fire burns near: still
// 'hand'. The fires you pass throw your soft shadow beside its strong one, bodyshade.js: the user, 23 Dec.) The Labyrinth's walls and roof are left out of it while
// they stand: render/indoor.js has their shadows for every light, and drawn six times over they were most of the cost. And it keeps its fire while that one
// is lit near you, unless another comes much nearer (KEEP): with the camera turning between two fires of a camp it
// swapped from one to the other and back, each swap all six faces again.
const SHADOW_N = ULTRA ? 512 : 256, SHADOW_NEAR = 40, FIRE_LAYER = 7, CASTS = 0.5, KEEP = 1.3 * 1.3, SWAY = 20, DRAWS = 45, caster = pool[0];
caster.castShadow = BOOT_GFX === 'high' || ULTRA; caster.shadow.mapSize.set(SHADOW_N, SHADOW_N); caster.shadow.bias = -0.004; caster.shadow.normalBias = 0.03;
caster.shadow.camera.near = 0.25; caster.shadow.camera.layers.set(FIRE_LAYER); caster.shadow.autoUpdate = false;
// (updates: how many times its map has been drawn, for the performance overlay and the tests)
export const FIRE_SHADOW = { on: caster.castShadow, frame: 0, at: new THREE.Vector3(1e9, 0, 0), warm: false, found: 0, moving: [], stir: false, updates: 0, casters: 0, built: null, key: null, drawn: 0, self: null, others: 0, figure: false };   // (built: what you have built round the fire, as a few meshes in place of its batches: build/batch.js casters; self: the hero, whose own body casts no shadow by the torch in his hand: so near the flame, his swinging arms and legs threw shadows as big as the walls, leaping at every step. figure: whether his steady stand-in does in its place, figure.js)
// the casters' list as the shadow pass walks it: a stand-in root whose children are the meshes found (never added to it,
// so they keep their own parents), each checked before every update that it is still in the scene and shown
const CASTERS = new THREE.Object3D(); CASTERS.layers.enableAll(); caster.shadow.casters = CASTERS;
let found = new Set(), prior = new Set();
CONTEXT.restored.push(() => FIRE_SHADOW.at.set(1e9, 0, 0));   // (a lost context: the map drawn again)
const _s = new THREE.Sphere(), _p = new THREE.Vector3();
const ownPart = (o) => { for (let p = o; p; p = p.parent) if (p === FIRE_SHADOW.self) return true; return false; };   // (a part of the hero, or what he wears or holds)
function findCasters() {
  const P = caster.position, R = caster.distance, walled = INDOOR.p[0] > 0.5; FIRE_SHADOW.moving.length = FIRE_SHADOW.others = 0; [prior, found] = [found, prior]; found.clear();
  scene.traverse((o) => {
    if (!o.isMesh || !o.castShadow || (o.isInstancedMesh && !o.frustumCulled) || (o.userData.built && FIRE_SHADOW.built) || (walled && o.userData.labWall)) return;
    // (an instanced mesh by the ball round all its instances: its geometry's own is one instance's, at the world's middle,
    // so every instanced mesh in the game was 'by' any fire built near the spawn)
    const inst = o.boundingSphere !== undefined; if (inst ? !o.boundingSphere : !o.geometry.boundingSphere) inst ? o.computeBoundingSphere() : o.geometry.computeBoundingSphere();
    _s.copy(inst ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (_s.center.distanceTo(P) > R + _s.radius) return;
    o.layers.enable(FIRE_LAYER); found.add(o); if (o.isSkinnedMesh) { FIRE_SHADOW.moving.push(o); if (!ownPart(o)) FIRE_SHADOW.others++; }
  });
  for (const o of prior) if (!found.has(o)) o.layers.disable(FIRE_LAYER); prior.clear();
}
// (the list for this update: what is still in the scene and shown, and not inside another found one, whose walk reaches it)
function listCasters() {
  const list = CASTERS.children; list.length = 0;
  const mine = slots[0].a?.still === 'hand' ? FIRE_SHADOW.self : null;
  for (const o of found) { let p = o.parent, ok = o.visible; for (; p && ok; p = p.parent) { if (!p.visible || found.has(p) || p === mine) ok = false; if (p === scene) break; } if (ok && p === scene) list.push(o); }
  for (const m of FIRE_SHADOW.built?.(caster.position, caster.distance) || []) { m.layers.enable(FIRE_LAYER); list.push(m); }
  if (mine && FIRE_SHADOW.figure) { FIGURE.layers.enable(FIRE_LAYER); list.push(FIGURE); }
  FIRE_SHADOW.casters = list.length;
}
// The warm-up at load (main.js warmUp): a stand-in of every material in the game drawn once into the fire's map, so the
// shadow's own shaders for each (plain, instanced, cut out by a leaf's or a fern's picture) are made then. Only what stood
// round the camera at load was drawn before, and the first fire you came to linked three programs mid-play (the hero's
// own, skinned, among them: the hero wasn't in yet when that first draw was made). Returns the way back, for after it.
export function warmFireShadow(...groups) {
  if (!caster.castShadow) return null;
  const list = [], keep = { at: caster.position.clone(), d: caster.distance };
  // (on the fire's layer alone for that draw, so the frame's own picture doesn't draw them: that sent every texture of
  // every stand-in to the card, 130 MB, for things you may never meet)
  for (const group of groups) group.traverse((o) => { if (o.isMesh) { o.userData.warm = [o.castShadow, o.layers.mask]; o.castShadow = true; o.layers.set(FIRE_LAYER); list.push(o); } });
  CASTERS.children = list; caster.position.copy(camera.position); caster.distance = 1e4; caster.shadow.needsUpdate = true;   // (its faces reaching all of them: none culled)
  return () => { for (const o of list) { [o.castShadow, o.layers.mask] = o.userData.warm; delete o.userData.warm; } CASTERS.children = []; caster.position.copy(keep.at); caster.distance = keep.d; FIRE_SHADOW.at.set(1e9, 0, 0); };
}
// (whether anything that moves stands within the fire's reach now)
const stirring = () => FIRE_SHADOW.moving.some((o) => o.visible && _p.setFromMatrixPosition(o.matrixWorld).distanceTo(caster.position) < caster.distance + 1);
// (settings.js: on for High and Ultra)
export function setFireShadow(on) { if (caster.castShadow === on) return; caster.castShadow = FIRE_SHADOW.on = on; caster.shadow.map?.dispose(); caster.shadow.map = null; FIRE_SHADOW.at.set(1e9, 0, 0); }
// Ask for light this frame (call every frame while lit). pos: where it burns (its place at rest, by which the pool knows
// it from frame to frame), at: where its light is this moment; decay: how fast it falls off (a fire's 2: bright close by,
// gone some metres out); color: a number or a Color; still: false for a light that moves or flashes for a moment (a
// boss's fire), which never casts the fire's shadows and comes on at once, 'hand' for the torch in your hand (above); d:
// how near it counts as (squared), for one that matters more or less than it is near (a fire round the Labyrinth's
// corner: world/structures.js)
export function askLight(pos, intensity, distance = 18, color = 0xffa050, decay = 1.6, still = true, d = pos.distanceToSquared(camera.position), at = pos) { if (d <= R2) asks.push({ pos, at, intensity, distance, color, decay, still, d }); }
const R2 = REACH * REACH, RISE = 0.25;
// what each light of the pool holds: the ask it last had (a), where that rests, and how far it has come up (g)
const slots = pool.map(() => ({ a: null, key: null, p: new THREE.Vector3(), g: 0, on: false })), _cam = new THREE.Vector3(1e9, 0, 0);
const holds = (s, a) => s.a && (s.key === a.pos || s.p.distanceToSquared(a.pos) < 0.01);
const take = (s, a, g) => { s.a = a; s.key = a.pos; s.p.copy(a.pos); s.g = g; s.on = true; };
const trade = (s, q) => { const t = { ...s, p: s.p.clone() }; Object.assign(s, { ...q, p: s.p.copy(q.p) }); Object.assign(q, { ...t, p: q.p.copy(t.p) }); };
export function updateLights(dt = 0.016, hold = false) {
  const casts = caster.castShadow, cut = hold || _cam.distanceToSquared(camera.position) > 144; _cam.copy(camera.position);   // (cut: set down somewhere else, or the screenshot tests: all of it there at once)
  // each slot finds its source among this frame's; one that has gone out fades, one that only flashed is let go
  for (const s of slots) { s.on = false; if (!s.a) continue; const a = asks.find((q) => !q.slot && holds(s, q)); if (a) { a.slot = s; a.d *= 0.8; s.a = a; s.key = a.pos; s.p.copy(a.pos); } else if (!s.a.still || cut) s.a = null; }
  asks.sort((a, b) => a.d - b.d);
  // the caster's fire (see above), then the rest of the pool to the nearest of what is left
  let c = null; const S0 = slots[0];
  if (casts) { for (const a of asks) if (a.still === true) { c = a; break; }
    if (c && S0.a?.still === true) for (const a of asks) if (a.slot === S0 && a !== c && a.d < c.d * KEEP) { c = a; break; }
    if (INDOOR.p[0] * INDOOR.p[14] > 0.5) c = asks.find((a) => a.still === 'hand') || c; }
  const want = c ? [c] : [], from = casts ? 1 : 0; for (const a of asks) { if (want.length >= (c || !casts ? N : N - 1)) break; if (a !== c) want.push(a); }
  if (c && c.slot !== S0) {
    if (c.slot) { const q = c.slot; trade(S0, q); c.slot = S0; if (q.a) q.a.slot = q; }
    else { if (S0.a) { const q = slots.find((s, i) => i && !s.a) || slots.find((s, i) => i && !want.includes(s.a)); if (q) { trade(S0, q); q.a.slot = q; } } take(S0, c, cut || c.still !== true ? 1 : 0); c.slot = S0; }
  } else if (casts && !c && S0.a && !S0.a.still) S0.a = null;
  for (const a of want) { if (a.slot) { a.slot.on = true; continue; } let q = null; for (let i = from; i < N; i++) if (!slots[i].a) { q = slots[i]; break; }
    if (!q && (a.still !== true || cut)) for (let i = from; i < N; i++) if (!want.includes(slots[i].a) && (!q || slots[i].g < q.g)) q = slots[i];   // (a flash doesn't wait for a fire to go down)
    if (q) { take(q, a, cut || a.still !== true ? 1 : 0); a.slot = q; } }
  slots.forEach((s, i) => { const L = pool[i], a = s.a; if (!a) { L.intensity = 0; s.g = 0; return; }
    s.g = cut ? (s.on ? 1 : 0) : Math.min(1, Math.max(0, s.g + (s.on ? dt : -dt) / RISE)); if (!s.on && s.g <= 0) { s.a = null; L.intensity = 0; return; }
    L.position.copy(a.at); L.intensity = a.intensity * s.g * s.g * (3 - 2 * s.g); L.distance = a.distance; L.decay = a.decay; a.color.isColor ? L.color.copy(a.color) : L.color.setHex(a.color); });
  // the caster's map: the first time (behind the loading screen, at the camera, so the shadow's shaders for what stands
  // round you are compiled then rather than at the first fire), whenever it moves to another fire, and every other frame
  // while its shadows move near you
  if (casts) {
    if (!FIRE_SHADOW.warm) { FIRE_SHADOW.warm = true; caster.position.copy(camera.position); caster.distance = 30; findCasters(); listCasters(); caster.shadow.needsUpdate = true; }
    else if (caster.intensity > 0) {
      const hand = S0.a.still === 'hand', now = performance.now(), off = caster.position.distanceTo(camera.position), moved = FIRE_SHADOW.key !== S0.key && (hand || S0.p.distanceToSquared(FIRE_SHADOW.at) > 0.01), near = off < SHADOW_NEAR;
      const stir = hand || (near && stirring()) || (off < SWAY && !hold), was = FIRE_SHADOW.stir; FIRE_SHADOW.stir = stir;   // (and once more as it stops, so nothing's shadow is left behind)
      // (every fourth frame instead when a crowd moves by it: a boss fight round a brazier, the giant and his dead, drew six
      // faces of a dozen skinned bodies every other frame, some 4 ms each time, 4 Dec)
      // (and the torch in your hand every frame, or every other in a crowd: it moves as you do, and drawn at half the rate
      // its shadows went along the walls in steps)
      const crowd = (hand ? FIRE_SHADOW.others : FIRE_SHADOW.moving.length) > 4, every = hand ? (crowd ? 2 : 1) : crowd ? 4 : 2, due = stir && ++FIRE_SHADOW.frame >= every && (hand || now - FIRE_SHADOW.drawn > 1000 / DRAWS);
      caster.shadow.needsUpdate = moved || due || (was && !stir); FIRE_SHADOW.key = S0.key; if (moved) FIRE_SHADOW.at.copy(S0.p);
      if (moved || (near && now - FIRE_SHADOW.found > CASTS * 1000)) { FIRE_SHADOW.found = now; findCasters(); }   // (what has come near it since)
    }
    if (caster.shadow.needsUpdate) { listCasters(); FIRE_SHADOW.updates++; FIRE_SHADOW.frame = 0; FIRE_SHADOW.drawn = performance.now(); }
  }
  asks.length = 0;
}
// (the lights lit now that draw no shadow map: what stands by them throws soft ones, render/bodyshade.js)
const _plain = [];
export const plainLights = () => { _plain.length = 0; for (let i = caster.castShadow ? 1 : 0; i < N; i++) if (pool[i].intensity > 0.01) _plain.push(pool[i]); return _plain; };
// (what the pool is lighting now, for the tests: where each fire rests, how far up its light is and whether it casts)
export const lit = () => slots.map((s, i) => (s.a && pool[i].intensity > 0 ? { p: s.p.clone(), at: pool[i].position.clone(), g: s.g, k: pool[i].intensity, d: pool[i].distance, still: s.a.still, casts: i === 0 && caster.castShadow } : null)).filter(Boolean);
