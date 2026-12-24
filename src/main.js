// Argonisos: the trial of Zeus. Entry point: builds the world and the player, runs the frame loop.
import * as THREE from 'three';
import { renderer, scene, over, camera, render, followShadow, setShadowSky, SHADOW, groundDetail, sun, GPU, ADAPT, adaptResolution, screenBeat, sceneTarget, hemi, CONTEXT, NEAR, GFX, WARM } from './render/core.js';
import { MIST_R0 } from './world/reach.js';
import { Terrain, rockGround } from './world/terrain.js';
import { farMapGround, farStream } from './world/farmap.js';
import { WorkerPool, PRIORITY } from './world/pool.js';
import { Vegetation, SHADE_LAYER } from './world/vegetation.js';
import { loadFlora } from './world/flora-pack.js';
import { loadSiteProps, loadPieces } from './world/site-pack.js';
import { loadDeadProps } from './world/deadlands.js';
import { warmProps } from './world/propkit.js';
import { loadLairProps } from './world/lair.js';
import { burntAt, lairAir } from './world/lair-form.js';
import { deadAt, deadAir, openAir } from './world/dead-form.js';
import { windUniform } from './world/trees.js';
import { updateGrass, GRASS, grassAround } from './world/grass.js';
import { heightAt, biomeWeights, BIOME_NAMES, biomeAt, WORLD } from './world/gen.js';
import { START } from './world/sites.js';
import { skyDome, updateSky, fogSky, sunDir, moonDir, lightDir, LIGHT, DAY_SECONDS, DAY_FRACTION, horizonAt } from './world/sky.js';
import { updateWeather, setWeather, snapWeather, WEATHER } from './world/weather.js';
import { updateClouds, drawClouds, warmClouds } from './world/clouds.js';
import { setHeightTexture, updateWater } from './world/water.js';
import { setFarHeights, updateFarLight, farGround } from './world/farlight.js';
import { buildRiverWater, updateRiverWater, riverWarm, RIVER_GFX } from './world/river-water.js';
import { FIRE_SHADOW, FIRES, warmFireShadow } from './render/lights.js';
import { buildStormWall, updateStormWall, STORM_WALL } from './world/stormwall.js';
import { updateLightning } from './world/lightning.js';
import { SPECIES, STRIDE } from './world/flora.js';
import { colliders } from './world/colliders.js';
import { input, endFrame, hit, down, act } from './input.js';
import { Player } from './player/player.js';
import { Inventory, COLS, hotKey } from './game/inventory.js';
import { ITEMS } from './game/items.js';
import { cutTerrain, updateCuts } from './world/groundcut.js';
import { LIGHT_U } from './world/trees.js';
import { updateGiantwood, GIANTWOOD } from './world/giantwood.js';
import { updateLabDark, LAB_DARK } from './world/labyrinth.js';
import { updateAmbient } from './world/ambient.js';
import { PEAK } from './world/gen.js';
import { updateAtmosphere, setWoodsTexture, AIR, apShare } from './render/atmosphere.js';
import { HUD } from './ui/hud.js';
import { installGame } from './game/game.js';
import { titleScreen, pauseMenu } from './ui/title.js';
import { sendAhead, stepAhead } from './render/ahead.js';
import { pieceStandIns } from './build/batch.js';
import { heldModel } from './player/held.js';
import { warmKinds } from './creatures/models.js';
import { studioLogos, backToTitle, FILM_UP } from './ui/film.js';
import { SUMMIT } from './ui/summit.js';
import { devMenu } from './ui/devmenu.js';
import { WETTED } from './world/rain.js';
import { wettable, updateShelter, SHELTER_MAPS, WET } from './world/wetness.js';
import { updateWindLines, WIND } from './world/wind.js';
import { perfBegin, perfEnd, lap, PERF, copyPerf } from './ui/perf.js';
import { COST, timeCard, stopCard, costBefore, costAfter } from './ui/cost.js';
import { SETTINGS, setPerfOverlay } from './ui/settings.js';
import { fadeAhead } from './render/occlusion.js';
import { updateMusic, MUSIC } from './audio/music.js';
import { AUDIO } from './audio/sound.js';
import { timeK } from './render/fx.js';
import { warmGround } from './render/groundlight.js';
import { warmPixel } from './render/pixel.js';
import { warmBuild } from './build/build.js';
import { warmBossFx } from './render/bossfx.js';
import { setSail } from './net/room.js';

const sailing = setSail(new URLSearchParams(location.search));   // (into a friend's world, if the link or the save says so: asked for at once, while the models load)
const $ = (id) => document.getElementById(id);

// ---- World
const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: groundDetail, envMapIntensity: 0.4 });
const pool = new WorkerPool(Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));
rockGround(terrainMat);           // the rock surface on steep ground
cutTerrain(terrainMat);           // floors press the ground down under them
wettable(terrainMat, { dark: 0.54, gloss: 0.4, puddles: true, shine: 0.3 });   // wet in the rain, puddles on flat open ground
farMapGround(terrainMat);         // the far ground in texels, each patch a picture of its own (world/farmap.js)
farGround(terrainMat);            // the far ground lit by the land's own facing (world/farlight.js)
const terrain = new Terrain(scene, terrainMat, pool); farStream(terrain, pool);
terrain.requestHeightTexture(1024, WORLD.SIZE).then((m) => setFarHeights(setHeightTexture(m), m.extent));   // (the water's, and the land's shadow and far facing: world/farlight.js)
pool.post({ type: 'woodsTex', N: 512, extent: WORLD.SIZE }).then(setWoodsTexture);   // (how wooded each place is, for the woods' air)
await Promise.all([loadFlora(), loadSiteProps(), loadPieces(), loadDeadProps(), loadLairProps()]);   // (the packs' trees, rocks, site props and the town's pieces: in before the world is built)
const veg = new Vegetation(scene, pool);
veg.prebuild();
buildStormWall(scene);
buildRiverWater();   // (Patch 24) the river's water, its falls and their spray (river-water.js)
// trees and rocks near the player become colliders (felled ones are skipped)
veg.onCell = (key, items, cx, cz) => {
  if (!items) { colliders.removeGroup('v' + key); return; }
  const list = [];
  for (let i = 0; i < items.length / STRIDE; i++) {
    const o = i * STRIDE, sp = SPECIES[items[o]]; if (!sp.col || !(items[o + 6] > 0) || veg.gone(`${cx},${cz},${i}`)) continue;   // (nor what lies under something built, nor the slots the layout left empty, at no size: review, an axe felled them from thin air)
    const s = items[o + 6], [tx, tz, tr] = veg.trunk(items[o], items[o + 1]), cs = Math.cos(items[o + 5]) * s, sn = Math.sin(items[o + 5]) * s; list.push({ x: items[o + 2], z: items[o + 4], px: items[o + 2] + tx * cs + tz * sn, pz: items[o + 4] - tx * sn + tz * cs, y: items[o + 3], r: tr * s, h: sp.h ? sp.h * s * 1.4 : undefined, ref: { cx, cz, i, sp: items[o], s } });
  }
  colliders.addGroup('v' + key, list);
};

// ---- State
// (still: for the screenshot tests, hold the wind, water and clouds at one moment so pictures can be compared)
// (arena: the fight arena, ?arena, src/dev/arena.js: only where the game is served from this computer or the local network,
// the dev server's, never on the live site, so no player comes on it by chance; it starts afresh and never saves)
const QUERY = new URLSearchParams(location.search), LOCAL = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/.test(location.hostname);
export const S = { time: 0.06, day: 1, timeScale: 1, debug: false, fly: false, flySpeed: 40, bed: null, still: false, arena: QUERY.has('arena') && LOCAL, olympos: QUERY.has('olympos') && LOCAL };
const SPAWN = { x: START.x, z: START.z };   // (by the river: world/sites.js)

// ---- Player, pack and HUD
const player = new Player(scene); player.hero.root.userData.nearShadow = true;   // (the hero moves: near shadow map only, render/core.js)
// (the drops break on the hero's head and shoulders as on anything else out in the rain: world/rain.js)
WETTED.at = (v) => { const B = player.hero.bones, b = B?.[['mixamorigHeadTop_End', 'mixamorigLeftArm', 'mixamorigRightArm'][Math.floor(Math.random() * 3)]] || B?.mixamorigHead; return b && player.hero.root.visible && !player.swimming && !player.stats.has('underRoof') ? b.getWorldPosition(v) : null; };
player.spawn(SPAWN.x, SPAWN.z); player.camYaw = START.yaw; player.yaw = player.camYaw + Math.PI;
const inv = new Inventory(), hud = new HUD();
hud.bind(player, inv);
player.onToast = (m) => hud.toast(m);
player.stats.onLevel = (s, L) => hud.skill(s, L); player.stats.onLearn = (s, L) => hud.skill(s, L, true);   // (a skill found, and each level after it: a banner and a chime)
const baseDeath = player.stats.onDeath;
// (death costs every skill you have used a share of what you've learned of it, as in Valheim: stats.js deathPenalty, told
// on the death screen; taken at once, so a save made on the death screen has it: game.js)
// (none within No Skill Drain of the fall before, Valheim's: the death screen says so)
player.stats.onDeath = () => { baseDeath(); const spared = player.stats.has('noSkillDrain'); hud.death(true, player.stats.deathPenalty(), spared); game.onDeath?.(); setTimeout(respawn, 5500); };
function respawn() {
  hud.death(false);
  // (your bed, if it still stands; taken down or burnt, you wake where the trial began, and the bed is forgotten)
  const gone = S.bed && !game.acts.bedNear(S.bed); if (gone) S.bed = null;
  const bed = S.bed || SPAWN; player.revive(bed.x, bed.z); snapWeather(); game.acts.wakeAtBed(S.bed);   // (in the bed, and up off its clear side: game/acts.js)
  hud.toast(`${gone ? 'Your bed is gone, so you wake where the trial began. ' : ''}Zeus lifts you up again. <b>Zeus's Favour</b> carries you for a while, and <b>No Skill Drain</b>: fall again soon and you lose nothing of what you have learned.`);
}
// hotbar: 1-9 and 0 use the item in that slot (equip a tool or weapon, choose arrows, eat food)
hud.onUse = (i) => useSlot(i);
function useSlot(i) {
  const s = inv.slots[i]; if (!s || game.acts?.held || player.dead) return; const d = ITEMS[s.id];   // (nothing in bed, getting up, or on the death screen)
  if (d.type === 'food') { game.acts.eat(i); return; }   // (it takes a moment: game/acts.js)
  if (['tool', 'weapon', 'shield', 'armor', 'ammo'].includes(d.type)) game.equip?.(i);   // (arrows: the ones the bow looses)
}

// ---- Debug free camera (F9): flies without the player, for looking around the world
const fly = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.2 };
function updateFly(dt) {
  if (input.locked) { fly.yaw -= input.dx * 0.0022 * input.sens; fly.pitch = Math.max(-1.5, Math.min(1.5, fly.pitch - input.dy * 0.0022 * input.sens)); }
  const f = new THREE.Vector3(-Math.sin(fly.yaw), 0, -Math.cos(fly.yaw)), r = new THREE.Vector3(-f.z, 0, f.x), mv = new THREE.Vector3();
  if (down('KeyW')) mv.add(f); if (down('KeyS')) mv.sub(f); if (down('KeyD')) mv.add(r); if (down('KeyA')) mv.sub(r);
  const sp = S.flySpeed * (down('ShiftLeft') ? 4 : 1); if (mv.lengthSq()) fly.pos.addScaledVector(mv.normalize(), sp * dt);
  if (down('Space')) fly.pos.y += sp * dt; if (down('KeyQ')) fly.pos.y -= sp * dt;
  fly.pos.y = Math.max(fly.pos.y, Math.max(heightAt(fly.pos.x, fly.pos.z), 0) + 1.5);
  camera.position.copy(fly.pos); camera.rotation.set(fly.pitch, fly.yaw, 0, 'YXZ');
}

// ---- Biome banners: announce a biome when you're well inside it
const REGION_SUB = ['The plains of the hero', 'The dark forest', 'The drowned marsh'];
let regionNow = -1;
function updateRegion() {
  const w = biomeWeights(player.pos.x, player.pos.z), b = biomeAt(player.pos.x, player.pos.z), k = [w.p, w.y, w.v][b];
  // (the country round the Labyrinth: by its own name, never by what stands in it)
  const dead = deadAt(player.pos.x, player.pos.z); if (dead > 0.9 && regionNow !== 'dead') { regionNow = 'dead'; hud.region('Skotos', 'Nothing has lived here since the armies came'); return; } if (dead > 0.05) return;
  // (and the burnt shoulder in the far south by its own, which says nothing of the beast either)
  const burnt = burntAt(player.pos.x, player.pos.z); if (burnt > 0.9 && regionNow !== 'burnt') { regionNow = 'burnt'; hud.region('The Undying Fire', 'Flames that stand out of the bare rock, and never go out'); return; } if (burnt > 0.05) return;
  if (b !== regionNow && k > 0.75) { regionNow = b; hud.region(BIOME_NAMES[b], REGION_SUB[b]); }
}
// ---- Conditions the world puts on you: rain soaks you unless you're under a roof (cold and freezing follow in game.js
// climate, run straight after)
function updateConditions() {
  const st = player.stats;
  const roof = game.underRoof?.(player.pos) ?? false, fire = game.nearFire?.(player.pos) ?? false;
  st.set('underRoof', roof); st.set('nearFire', fire);
  if (WEATHER.k.rain > 0.3 && !roof) st.add('wet');
  if (fire) st.remove('wet');
}
// Game systems (crafting, building, creatures...) plug in here
export const game = { player, inv, hud, veg, colliders, scene, S, pool, useSlot, spawnAt: SPAWN, fly, net: await sailing };
installGame(game); game.net.install(game);
// Free flight (F9 or the dev menu): the camera flies; leaving it sets the hero down on the ground below
game.setFly = (on) => {
  if (on === S.fly) return; S.fly = on;
  if (on) { fly.pos.copy(camera.position); fly.yaw = player.camYaw; fly.pitch = player.camPitch; hud.toast('Flying: <span class="kbd">WASD</span> move · <span class="kbd">Space</span> / <span class="kbd">Q</span> up / down · <span class="kbd">Shift</span> ×4 · <span class="kbd">F9</span> land'); }
  else { player.spawn(camera.position.x, camera.position.z); player.camYaw = fly.yaw; player.yaw = fly.yaw + Math.PI; snapWeather(); }
};
// What the weather and the fights bring out only now and then, hidden until it comes (the rain, the wind's lines, the storm's
// dust, a blow's flash and scorch): drawn once behind the loading screen, as a graphics card finishes a shader, and takes a
// mesh's buffers and pictures, only at the first draw, so the first rain and the first thunderstorm stalled a frame
// (and one stand-in for each of the shaders, of all the warm-up makes: the rest, and every picture on them, aren't sent to the
// card for it. The first oak or fir of a kind to come into view in the woods stalled a frame by 50-100 ms for this)
const oneOfEach = (w) => { const seen = new Set(); w.traverse((o) => { if (!o.material || Array.isArray(o.material)) return; const p = renderer.properties.get(o.material).currentProgram; if (p && !seen.has(p)) { seen.add(p); o.layers.enable(0); o.frustumCulled = false; } else o.layers.disable(0); }); };
// (and a plain mesh casting the sun's shadow from each side, seen by the shadow cameras alone: where all that stood round
// you at the start was batched or skinned, the first jar or plank you met made that shader mid-walk)
const plainCasters = () => [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map((side) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ side })); m.position.copy(player.pos); m.layers.set(SHADE_LAYER); m.castShadow = true; m.frustumCulled = false; m.userData.ownGeometry = true; return m; });
const hiddenEffects = () => { const list = scene.children.filter((o) => !o.visible && !o.frustumCulled && o.material), seen = new Set();
  // (and those drawn over the air, render/over.js: one of each material there, in view for this one draw whatever it hangs in)
  for (const o of over.children) if (!o.visible && o.material && !seen.has(o.material)) { seen.add(o.material); if (o.frustumCulled) { o.frustumCulled = false; o.userData.culled = true; } list.push(o); }
  for (const o of list) { o.visible = true; if (o.geometry.instanceCount === 0) { o.geometry.instanceCount = 1; o.userData.none = true; } } return list; };
// the title screen until the land around you and the hero are in (?play skips it, for tests)
// Once the land round you is in, every shader the scene needs is compiled before the loading bar fills, so nothing
// stalls the first time it comes into view. (renderer.compile, not compileAsync: in three r160 the async one throws if a
// material is disposed while it waits, and this game disposes faded copies and felled logs as it goes.)
let warmed = 0;   // 0: not yet, 2: done
// (with a stand-in of every tree, rock and plant, in each band's material, so a species met later doesn't compile then)
// (and the faded copies of the sites' materials, for when a wall or a column comes between the camera and the hero)
// (ahead: only asked for, not waited for, so the browser makes them on its other threads meanwhile; nothing drawn)
const warmUp = (ahead = false) => { if (warmed) return; if (!ahead) warmed = 2; const w = veg.warmMeshes(fadeAhead), seen = new Set(); scene.add(w); riverWarm(w);
  for (const grp of game.structures?.groups || []) for (const m of grp.children) if (m.isMesh) for (const mt of [].concat(m.material)) if (!seen.has(mt)) { seen.add(mt); w.add(m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, fadeAhead(mt, true), 1) : new THREE.Mesh(m.geometry, fadeAhead(mt, true))); }
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(sceneTarget());   // (compiled for the buffer the scene is drawn into: render/core.js)
  // (and each program's link finished and looked at now: the browser links them only when first asked, which three does
  // the first time the program draws, so a program compiled here still stalled the frame that first used it)
  // (and the fire's shadow drawn once with them all, for its own shaders: render/lights.js)
  warmBossFx(w);   // (and the bosses' aura and the dust their bodies go to: render/bossfx.js)
  w.add(...warmPixel());   // (and the kinds of material in texels that come later: render/pixel.js)
  w.add(...warmProps());   // (and what stands in the Dead Lands and at the Chimera's lair: world/propkit.js)
  w.add(...warmBuild());   // (and the hammer's ghosts and the workbench's reach: build.js)
  const fire = warmFireShadow(w, player.hero.root), unhide = player.hero.warmAll?.();   // (and every part the hero may wear: hero.js)
  let shy = [];
  try { renderer.compile(scene, camera); renderer.compile(over, camera); warmClouds(); warmGround(!ahead); if (!ahead) { oneOfEach(w); w.add(...plainCasters()); shy = hiddenEffects(); renderer.render(scene, camera); const follow = over.onBeforeRender; over.onBeforeRender = () => {}; try { renderer.render(over, camera); } finally { over.onBeforeRender = follow; } for (const p of renderer.info.programs) p.getUniforms(); } } catch { /* a warm-up only */ }
  for (const o of shy) { o.visible = false; if (o.userData.none) { o.geometry.instanceCount = 0; delete o.userData.none; } if (o.userData.culled) { o.frustumCulled = true; delete o.userData.culled; } } SHADOW.farDirty = true;   // (the stand-ins out of the far shadow map again)
  fire?.(); unhide?.(); renderer.setRenderTarget(rt); scene.remove(w); for (const m of w.children) { m.dispose?.(); if (m.userData.ownGeometry) m.geometry.dispose(); } };
WARM.again = () => { warmed = 0; };   // (a change of preset that makes the programs anew: run again on the next frame, settings.js)
// (and the meadow's grass clumps in, so their shaders are compiled with the rest: grass.js)
const loaded = () => Math.min(GRASS.settled ? 1 : 0.97, (terrain.drawn > 40 && terrain.pending === 0 ? 0.6 : terrain.drawn / 70) + (player.hero.model ? 0.25 : 0) + (veg.near.size > 6 ? 0.15 : 0));
// Behind the title and the film the warm-up goes in two steps, so neither stands still for it: first every shader is asked
// for at once (ahead) and looked in on each frame until the last is made; then the one long moment, a frame that draws
// with each of them, once no film is playing or in the black before it (ui/film.js FILM_UP). Until then nothing is drawn:
// drawing would wait for the shaders it needs, one after another. (With ?play and in the arena, all at once as before.)
const EASY = !QUERY.has('play') && !S.arena && !S.olympos, AHEAD = { asked: false, n: 0, made: false };
function warming() {
  if (warmed || loaded() < 1) return; if (!EASY || game.started) { warmUp(); return; }
  if (!AHEAD.asked) { AHEAD.asked = true; warmUp(true); return; }
  const all = renderer.info.programs; for (const t0 = performance.now(); !AHEAD.made && performance.now() - t0 < 3;) { if (AHEAD.n >= all.length) AHEAD.made = true; else if (all[AHEAD.n].isReady()) AHEAD.n++; else return; }
  if (AHEAD.made && (!FILM_UP.on || FILM_UP.dark)) warmUp();
}
FILM_UP.ready = () => AHEAD.made && !warmed;
const readiness = () => { const k = loaded(); if (k >= 1) warming(); return warmed === 2 ? 1 : Math.min(k, 0.97); };
// After the title the hero is set down where the game was (ui/summit.js end) behind the loading screen, which waits on
// this (0..1, asked each frame from the moment of the jump): the land round him is in once no job near him is waiting
// or running in the pool, the ground's patches are all drawn, his near cells' trees are laid out and the grass's ground
// texture is baked round him; then everything is compiled again for what is here (warmUp), and the mist set for the
// place at once rather than eased down from the summit's
game.arrival = () => {
  let frames = 0;
  return () => {
    if (++frames < 4) return 0.02;   // (a few frames for the ground and the trees to ask for what's round the new place)
    const cells = [...veg.near.values()], laid = cells.filter((c) => c.items).length, grass = grassAround(player.pos), near = pool.busyAt(PRIORITY.near);
    const k = 0.55 * Math.min(1, terrain.drawn / 60) * (terrain.pending ? 0.85 : 1) + 0.3 * (cells.length ? laid / cells.length : 0) + 0.15 * (grass ? 1 : 0);
    if (terrain.pending || near || laid < cells.length || !grass || terrain.drawn < 40 || !player.hero.model) return Math.min(k, 0.96);
    warmed = 0; warmUp(); aimMist(); mistTop = mistAim; return 1;
  };
};
// The graphics card taking the picture away (render/core.js CONTEXT): the game saved at once and a word to the player;
// when it comes back the distant trees' pictures are painted again and the warning goes. If it hasn't come back in ten
// seconds, a button to reload (the save is there).
const gpuNote = document.createElement('div'); gpuNote.id = 'gpuLost'; gpuNote.className = 'hidden';
gpuNote.style.cssText = 'position:fixed;left:50%;top:38%;transform:translateX(-50%);z-index:80;max-width:30em;padding:14px 18px;background:rgba(20,14,10,.9);color:#f4e6c4;border-radius:6px;font:15px/1.4 "Alegreya Sans",sans-serif;text-align:center';
document.body.appendChild(gpuNote);
CONTEXT.onLost.push(() => {
  try { game.save?.(); } catch { /* the save is best-effort here */ }
  gpuNote.innerHTML = 'The graphics card stopped drawing the game (its driver reset, or it ran out of memory). Your game is saved; waiting for it to come back…';
  gpuNote.classList.remove('hidden'); const n = CONTEXT.lost;
  setTimeout(() => { if (CONTEXT.back >= n) return; gpuNote.innerHTML += '<br><br>It hasn\'t come back. <button id="gpuReload">Reload the game</button><br><small>If this happens again, a lower graphics preset or resolution may help. F3 then F4 copies a report for us.</small>'; gpuNote.querySelector('#gpuReload').onclick = () => { backToTitle(); location.reload(); }; }, 10000);
});
CONTEXT.restored.push(() => { veg.bakeImpostors(); warmed = 0; gpuNote.classList.add('hidden'); hud.toast('The picture is back. If the game stutters, try a lower graphics preset (F3 shows the details).'); });   // (and the warm-up run again, below)
pauseMenu(game); devMenu(game);
if (S.arena) { game.started = true; import('./dev/arena.js').then((m) => m.arena(game)); }   // (no title, no creator, no owl: straight into the fight)
else if (S.olympos) { game.started = true; import('./dev/olympos.js').then((m) => m.olympos(game)); }   // (straight to a lookout on Olympos, for the far ground: dev/olympos.js)
else if (QUERY.has('play')) game.started = true; else { titleScreen(game, readiness, LOCAL); studioLogos(); }   // (the studios first, every time, over the title as it loads; ?nofilm leaves them out, for the tests)
const clockText = () => { const t = S.time, h = t < DAY_FRACTION ? 6 + (t / DAY_FRACTION) * 15 : (21 + ((t - DAY_FRACTION) / (1 - DAY_FRACTION)) * 9) % 24; return `Day ${S.day} · ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`; };

// ---- Loop
// (what the performance overlay shows besides its own measures: asked only when it writes its text, ui/perf.js)
const perfMore = () => ({ preset: SETTINGS.graphics, res: ADAPT.k, w: renderer.domElement.width, h: renderer.domElement.height, samples: sceneTarget()?.samples ?? 0, gpu: GPU, fire: FIRE_SHADOW, water: RIVER_GFX, changes: ADAPT.changes, lost: CONTEXT.lost, back: CONTEXT.back, ctxLog: CONTEXT.log,
  rain: WEATHER.k.rain, wet: WET.value, shelter: SHELTER_MAPS.redraws, built: game.build?.placed.length ?? 0 });
const LOW_FOG = 720;
const _look = new THREE.Vector3(), _gust = new THREE.Vector2(), clock = new THREE.Clock(); let fpsT = 0, frames = 0, fps = 60, atmo = { overcast: 0, dark: 0 }, mistT = 0, mistAim = 30, mistTop = 30;
// (at most 40 m up: a tree up on a hill mustn't lift it over the sky; on the title's summit down on the meadows, so the
// island shows below through clear air: ui/summit.js)
function aimMist() { const focus = S.fly ? camera.position : player.pos, g0 = heightAt(focus.x, focus.z); mistAim = SUMMIT.on ? SUMMIT.mist : Math.min(g0 + 40, Math.max(g0 + 8, veg.tallestNear(focus, 110) + 4, game.structures?.tallestNear(focus, 110) ?? -Infinity, game.build?.tallestNear(focus, 110) ?? -Infinity)); }
// Once you are in the world and it is drawn: the shaders, pictures and shapes of what comes later, a little a frame (render/
// ahead.js): what you first hold and build, then every creature. The first of each stalled the frame it came in.
let ahead = false;
async function comingUp() {
  sendAhead(pieceStandIns(['workbench', 'wall', 'floor', 'door', 'roof63', 'chest', 'bed', 'campfire', 'fence'].map((id) => game.build.piece(id)).filter(Boolean)));
  for (const id of ['hammer', 'crudeAxe', 'crudeDagger', 'crudeClub', 'torch', 'crudeBow', 'crudeShield', 'crudePickaxe']) { try { const m = await heldModel(id); if (m) sendAhead(m); } catch { /* when it is first held */ } }
  warmKinds();
}
function loop() {
  requestAnimationFrame(loop); perfBegin(renderer);   // (the performance overlay, F3: ui/perf.js; nothing while it's off)
  warming();   // (also when the title screen is skipped)
  const gap = clock.getDelta(), raw = Math.min(gap, 0.05), dt = raw * timeK(raw), t = S.still ? 100 : clock.elapsedTime;   // (a moment of slow motion as a boss lands: render/fx.js slowMo)
  const halted = game.paused && !game.net.together;   // (in company the world doesn't stop for one player's menu: net/room.js)
  if (!halted) S.time += dt * S.timeScale / DAY_SECONDS; if (S.time >= 1) { S.time -= 1; S.day++; hud.toast(`<b>Day ${S.day}</b> dawns`); }
  screenBeat(gap * 1000);
  // keys
  const busy = !game.started || game.paused;
  const pauseKey = hit('KeyP') || (hit('Escape') && performance.now() - (game.pausedAt || 0) > 400);   // (the Esc that just paused us via the mouse release doesn't unpause)
  if (game.started && pauseKey && !hud.open && !game.map?.open && !game.owl?.open && !game.owl?.reading && !game.buildMenu?.open && !(game.build?.sel && !game.paused)) game.pause(!game.paused);
  if (!busy && !game.buildMenu?.open && !(game.build?.sel && game.build.hammer) && (hit('Tab') || hit('KeyI') || (hit('Escape') && hud.open))) hud.toggle();
  if (!busy) for (let k = 0; k < COLS; k++) if (act('Digit' + hotKey(k))) useSlot(k);   // (0 is the tenth; act: not through a menu, input.js)
  if (hit('F3')) setPerfOverlay(!SETTINGS.perf);
  if (hit('F4') && PERF.on) {   // (with Shift, first what each part of the picture costs this card: ui/cost.js)
    if ((input.keys.ShiftLeft || input.keys.ShiftRight) && !busy && !COST.on) { hud.toast('Timing your graphics card: stand still for about 25 seconds. Parts of the world will disappear and come back'); timeCard((r) => hud.toast(r ? 'Done: press F4 to copy the report, and paste it to us' : 'Timing stopped')); }
    else if (!COST.on) copyPerf(renderer).then((ok) => hud.toast(ok ? 'Performance report copied: paste it to us' : 'Could not copy: the report is in the browser\'s console (F12)'));
  }
  if (COST.on && (busy || !PERF.on)) stopCard();
  if (S.debug !== PERF.on) { S.debug = GPU.on = PERF.on; $('dbg').classList.toggle('hidden', !S.debug); }   // (the overlay and the old debug line together)
  if (hit('F9') && !busy) game.setFly(!S.fly);
  if (S.debug && hit('KeyT')) S.timeScale = S.timeScale === 1 ? 60 : 1;
  lap('input'); if (!busy || (game.started && !halted)) game.update?.(dt, t); game.net.tick(dt); updateMusic(dt, game); lap('game');   // (the music on the title screen too: audio/music.js)
  player.frozen = S.fly || hud.open || input.uiOpen || busy; player.hero.still = S.still; if (!halted) player.update(dt);   // (frozen: no control behind any menu, the Owl's cards, the map and the build menu too)
  if (S.fly) updateFly(dt); lap('player');
  if (game.started && !halted) { updateConditions(); game.climate(dt); player.stats.update(dt); updateRegion(); }   // (the cold and freezing: game.js climate)
  const focus = S.fly ? camera.position : player.pos;
  updateSky(S.time, dt, t, atmo.overcast, atmo.dark);
  atmo = updateWeather(dt, focus, LIGHT, { still: S.still });
  updateStormWall(t, dt, { light: LIGHT, focus, still: S.still, atmo, sun, sunDir: lightDir, fogCol: scene.fog.color, inside: game.structures?.inCave?.(camera.position) });   // (near it the wind turns into the wall: before the wind lines)
  updateLightning(dt, S.still);   // (the world lit by the storms' lightning: after the sky has set its light)
  lap('sky, weather'); updateWindLines(dt, { light: Math.max(0.12, LIGHT.day) * (1 - 0.9 * LAB_DARK.k) * (1 - 0.6 * deadAir(camera.position.x, camera.position.z)), rain: WEATHER.k.rain, still: S.still });   // the wind drawn in the air (wind.js; dark under the Labyrinth's roof)
  // high up the air clears: from the hills, and from the top of Olympos, you see out across the island
  const up = Math.min(1.6, Math.max(0, (camera.position.y - 60) / 160)), clear = Math.min(1, Math.max(0, (camera.position.y - 90) / 140));
  scene.fog.near = (scene.fog.near + (300 - scene.fog.near) * clear) * (1 + up); scene.fog.far = (scene.fog.far + (2400 - scene.fog.far) * clear) * (1 + up * 1.4);   // (above the forest's own haze)
  // On Low, which has no player's mist (it is drawn in the post-processing, which Low leaves out), the fog itself comes in
  // from the mist's own start and has it all a little past where the trees end (FAR_R, 600 m: vegetation.js), so what
  // is thinned and dropped out there doesn't show against clear air; further out the higher you are, as the trees go
  if (!GFX.post) { scene.fog.near = Math.min(scene.fog.near, MIST_R0 * (1 + up)); scene.fog.far = Math.min(scene.fog.far, LOW_FOG * (1 + up * 1.4)); }
  // (with the post-processing, a clear day's distance is the aerial perspective's, render/atmosphere.js: the scene's flat
  // grey fog pushed back, as much as the day is clear; a fog's and the rain's, much nearer, are left as they are)
  if (GFX.post) { const k = 1 + AIR.apFog * apShare(sunDir.y) * Math.min(1, Math.max(0, (scene.fog.far - 1200) / 1200)); scene.fog.near *= k; scene.fog.far *= k; }
  if (SUMMIT.on) { [scene.fog.near, scene.fog.far] = SUMMIT.fog; horizonAt(camera.getWorldDirection(_look), scene.fog.color); }   // (the title's summit: what's far off melts into the evening sky where you look, ui/summit.js)
  const near = SUMMIT.on && !game.creator?.open ? NEAR.title : NEAR.play; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }   // (core.js NEAR)
  const fx = S.still ? 0 : dt;   // (screenshot tests: dust, pollen and the like hold still too)
  updateGiantwood(dt, focus, camera, lightDir, LIGHT.day, S.still, LAB_DARK.k); updateLabDark(dt, camera.position, S.still);
  { const q = 0.5 * deadAir(camera.position.x, camera.position.z) * (1 - 0.5 * LIGHT.night); if (q > 0) { sun.intensity *= 1 - q; hemi.intensity *= 1 - q; scene.environmentIntensity *= 1 - q; } }   // (over Skotos half the sky's light comes down: the tester, 22 Dec; by night, dark enough already, three quarters)
  lap('wind, giants');   // (under the Labyrinth's roof: dark, world/labyrinth.js)
  updateClouds(dt, { time: t, still: S.still, dayT: S.time, dayN: S.day });   // (the clouds, and the fog inside one: before fogSky, which hides the sky in a thick one)
  lap('clouds'); fogSky(Math.min(1, Math.max(0, 1 - scene.fog.far / 1400, atmo.overcast)));
  updateWater(t, camera.position, LIGHT, skyDome, sunDir, moonDir); updateRiverWater(LIGHT, hemi, S.still ? 0 : dt);
  { const sk = SHADOW.sky * (LIGHT.day + 0.6 * LIGHT.night) * (1 - atmo.overcast * 0.8); followShadow(focus, lightDir, !LIGHT.moon); setShadowSky(sk, LIGHT.moon ? SHADOW.nightFade : 0); }   // (the share of sky light a shadow takes: core.js; under the Labyrinth's roof render/indoor.js has its own)
  updateFarLight(lightDir);   // (the land's shadow, drawn again as the light moves on: world/farlight.js)
  LIGHT_U.uSunDir.value.copy(lightDir); LIGHT_U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 0.32);
  lap('water, shadows'); terrain.update(camera.position); lap('terrain');
  // (the wind's clock wrapped at a thousand turns, as wind.js wraps its own, so the sway keeps its precision on the card after
  // hours of play; every rate the sway takes it at is a whole number of thousandths, so it wraps with no jump: only the
  // glints' twinkles, pickups.js, each at a rate of its own, skip once, unseen)
  veg.update(dt, focus); windUniform.value = S.still ? t : t % 6283.1853; updateCuts(focus); updateGrass(pool, focus); lap('trees, grass');
  game.lateUpdate?.(dt, t); lap('fx, lights');
  hud.update(dt, clockText(), S.time >= DAY_FRACTION);
  lap('hud'); veg.cull(camera, focus); lap('tree packing');   // the near trees worth drawing this frame
  game.structures?.cull(camera.position, dt); lap('sites');
  // what stands over the ground round you (roofs, the sites, tree crowns): below it stays dry, no rain falls and no wind
  // lines blow; drawn again when it changes or you have walked on (wetness.js)
  updateShelter(renderer, focus, game, dt, WET.value > 0.001 || WEATHER.k.rain > 0.02); lap('shelter maps');
  const bw = openAir(biomeWeights(focus.x, focus.z), focus.x, focus.z);   // (the Dead Lands' air is open country's: dead-form.js)
  // pollen in the sunny meadows (motes in the light on the title's summit), fireflies at dusk and by night, leaves in the woods, snow blowing on the summit
  const wet = 1 - Math.min(1, WEATHER.k.rain * 1.5), snowK = PEAK.on ? Math.min(1, Math.max(0, (camera.position.y - PEAK.snow + 70) / 50)) : 0;   // (from a little under the snow line)
  const open = (1 - LAB_DARK.k) * (1 - deadAir(camera.position.x, camera.position.z)) * (1 - lairAir(camera.position.x, camera.position.z));   // (none of it under the Labyrinth's roof, nor in the Dead Lands, where ash falls instead, nor among the Chimera's flames, where sparks rise)
  updateAmbient(fx, camera.position, { pollen: SUMMIT.on ? SUMMIT.motes : LIGHT.day * bw.p * wet * (1 - atmo.overcast * 0.7) * open, firefly: (LIGHT.dusk * 0.6 + LIGHT.night) * (bw.p + bw.y * 0.7) * wet * open,
    leaf: (0.35 + LIGHT.day * 0.65) * Math.min(1, bw.y * 1.2 + GIANTWOOD.k) * open, snow: snowK, inside: LAB_DARK.k, roof: LAB_DARK.lab && !LAB_DARK.lab.broken ? LAB_DARK.lab.over : null }, t);
  // the player's mist: its ceiling a little over the tallest thing standing near you (trees, giants, buildings), eased so
  // it doesn't jump, and never lower than a few metres over the ground you stand on
  mistT -= dt; if (mistT <= 0) { mistT = 0.25; aimMist(); }
  mistTop += (mistAim - mistTop) * (S.still || SUMMIT.on ? 1 : Math.min(1, dt * 0.6));   // (screenshot tests and the title's summit: settled at once)
  updateAtmosphere(camera, { dt, player: focus, inside: LAB_DARK.k, mistTop, fogNear: scene.fog.near, fogFar: scene.fog.far, wp: bw.p, wy: bw.y + bw.v, night: LIGHT.night, giant: GIANTWOOD.k, sunDir, sunCol: sun.color, sunK: Math.min(1.4, sun.intensity / 2.4), fogCol: scene.fog.color, day: LIGHT.day, dusk: LIGHT.dusk, overcast: atmo.overcast, rays: SUMMIT.on ? SUMMIT.rays : 1, still: S.still, wetAir: Math.min(1, WEATHER.k.rain * 0.6 + (WEATHER.k.fog || 0)), fires: FIRES, wind: _gust.copy(WIND.dir).multiplyScalar(0.25 + WIND.speed * 0.12),
    mist: Math.min(1, LIGHT.mist + (WEATHER.k.fog || 0) * 0.4) * (S.fly ? 0.5 : 1), mistDen: 0.01 + bw.y * 0.012, ground: Math.min(heightAt(focus.x, focus.z), 60) });   // (mist lies in the valleys: from a summit you look down on it)
  // (the resolution waits while the ground is still coming in, a backlog: not for the few patches always on their way as you walk)
  lap('ambient, air'); if (!FILM_UP.on && (!EASY || warmed || game.started)) { costBefore(); drawClouds(); render(); costAfter(raw); } lap('render');   // (not behind the film, nor before its shaders are made: warming, above)
  if (warmed === 2 && game.started && !FILM_UP.on) { if (!ahead) { ahead = true; comingUp(); } stepAhead(); }
  adaptResolution(raw, terrain.pending > 12 || !game.started);   // (real time: a moment of slow motion isn't a quick frame)
  endFrame(); perfEnd(renderer.info.render, perfMore);
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  if (S.debug) {
    const p = focus, w = biomeWeights(p.x, p.z);
    $('dbg').textContent = `${BIOME_NAMES[biomeAt(p.x, p.z)]} (P ${w.p.toFixed(2)} Y ${w.y.toFixed(2)} V ${w.v.toFixed(2)}) · ${p.x.toFixed(0)}, ${p.z.toFixed(0)} h ${heightAt(p.x, p.z).toFixed(1)} · ${fps.toFixed(0)} fps · patches ${terrain.drawn} (${terrain.pending}) · veg ${veg.near.size}/${veg.far.size} · ${WEATHER.type} · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1e6).toFixed(2)}M tris · GPU ${GPU.ok ? GPU.ms.toFixed(1) + ' ms' : 'n/a'} · res ${Math.round(ADAPT.k * 100)}%`;
  }
}
loop();
window.AG = { game, player, inv, hud, AUDIO, MUSIC, STORM_WALL, setWeather, snapWeather, WEATHER, THREE, scene, camera, renderer, terrain, veg, pool, S, heightAt, biomeWeights, sun, render, fly,
  teleport(x, z, yaw = player.camYaw, pitch = player.camPitch) { player.spawn(x, z); player.camYaw = yaw; player.yaw = yaw + Math.PI; player.camPitch = pitch; snapWeather(); },
  get fps() { return fps; } };
