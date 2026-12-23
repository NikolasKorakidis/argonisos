// Settings: graphics preset, render resolution, fullscreen, volume (all of it, and the effects, the ambience and the
// music each on its own), mouse sensitivity, and the hero's look last chosen
// in the character creator (the next new game starts from it). Kept in browser storage.
// Fullscreen captures the Escape key where the browser allows it (Keyboard Lock), so a tap still opens the pause menu
// and you hold Esc for two seconds to leave fullscreen; and the game's keys the browser would take with Ctrl held (Ctrl+W
// closing the tab mid-sneak: input.js BROWSER_KEYS). Where it doesn't (Safari, Firefox), Esc leaves fullscreen and the
// game puts it back on your next click.
import { FOCUS } from '../render/focus.js';
import * as THREE from 'three';
import { renderer, bloom, sun, sunFar, SHADOW, shadowSoftness, camera, GFX, ADAPT, setScale, setSamples, rewarm } from '../render/core.js';
import { SETTINGS_KEY, BOOT_GFX, STORED_GFX, ULTRA } from '../render/quality.js';
import { ATMO, AQ } from '../render/atmosphere.js';
import { PIXEL, PIXEL_U, setPixelArt } from '../render/pixel.js';
import { setFireShadow } from '../render/lights.js';
import { GRASS, clumpShare } from '../world/grass.js';
import { setVolume, setMusicVolume, setSfxVolume, setAmbienceVolume } from '../audio/sound.js';
import { input, BROWSER_KEYS } from '../input.js';
import { LIGHTNING } from '../world/lightning.js';
import { SHAKE, FLASH } from '../render/fx.js';
import { showPerf } from './perf.js';

const KEY = SETTINGS_KEY;
export const SETTINGS = { graphics: 'high', res: 1, volume: 0.8, sfx: 1, ambience: 1, music: 0.5, sens: 1, fullscreen: false, look: null, calmFlash: false, shake: 'on', perf: false, focusBlur: true, subtitles: true, colour: 1, pixel: 'mild' };
// (a colour of exactly a half kept from before 24 Nov, when that was the default, is the old default and not a choice:
// every setting is stored whenever any one changes. colourSet marks a colour the player chose with the slider, focusSet the same of the focus blur, on by default until
// 21 Dec. The pixel texture is one look for everyone since then: an older choice of it is let go)
try { const saved = JSON.parse(localStorage.getItem(KEY) || '{}'); if (saved.colour === 0.5 && !saved.colourSet) delete saved.colour; if (!saved.focusSet) delete saved.focusBlur; delete saved.pixel; Object.assign(SETTINGS, saved); } catch { /* defaults */ }
// (?gfx=… in the address picks one for this visit only, quality.js: what is stored stays the player's own choice, kept,
// until they choose another in the settings. It was saved over by the visit's the next time any setting was stored.)
let kept = STORED_GFX; SETTINGS.graphics = BOOT_GFX;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...SETTINGS, graphics: kept, pixel: undefined })); } catch { /* private mode */ } };

// Low: lower resolution, no post effects, hard small shadows near you only, a third of the grass. High: everything.
// (shadow: the near shadow map's size; farShadow: the far one's, 0 for none; ao: the shade in corners and at the feet;
// fireShadow: the nearest fire casts shadows)
// Ultra, for high-end PCs (an RTX 4080 or so), goes as far as the browser allows, docs/plans/ultra-plan.md: the world
// drawn about twice as far (reach.js and what follows it, built in at load, so it comes after a reload), the screen at
// its own full resolution (adapt: the automatic resolution's range, never above the screen's own since 22 Dec: half as
// much again each way was over twice the pixels, on top of 8× antialiasing, and left nothing over for a fight; scale 3: no
// cap below the screen's own), 8× antialiasing, 4096² shadows over wider boxes, the shade in corners at full resolution with
// twice the looks, the sun's shafts at half resolution, and a little more of the blur at the edges of the view (focus:
// its radius in pixels at the screen's edge; 1.25 on Medium and High, never on the sky, and off with the Focus blur setting).
export const PRESETS = {
  low: { name: 'Low', scale: 1, post: false, bloom: false, shadow: 1024, farShadow: 0, soft: false, grass: 0.35, flowers: 0.4, far: 4000 },
  medium: { name: 'Medium', scale: 1.5, post: true, bloom: false, shadow: 2048, farShadow: 1024, ao: true, soft: false, grass: 0.65, flowers: 0.7, far: 5000, focus: 0.85 },
  high: { name: 'High', scale: 2, post: true, bloom: true, shadow: 2048, farShadow: 2048, ao: true, soft: true, grass: 1, flowers: 1, far: 6000, focus: 1, fireShadow: true },
  ultra: { name: 'Ultra', scale: 3, post: true, bloom: true, shadow: 4096, farShadow: 4096, ao: true, soft: true, grass: 1, flowers: 1, far: 6000, fireShadow: true, msaa: 8, adapt: [0.7, 1], aoFull: true, shaftsHalf: true, focus: 1 },
};
export const ULTRA_NOTE = 'Ultra is meant for high-end PCs (a recent graphics card such as an RTX 4080). It draws the world twice as far and sharper; its view distance comes in after a reload.';
export const RES = [[0.6, '60%'], [0.75, '75%'], [0.85, '85%'], [1, '100%']];

// (when the programs come out new, the shadows' filter, the fire's shadow or the post-processing changed, every shader
// is compiled again at once behind the scenes rather than as each thing comes into view: core.js rewarm)
let made = null;
export function applyGraphics() {
  const Q = PRESETS[SETTINGS.graphics] || PRESETS.high;
  GFX.level = PRESETS[SETTINGS.graphics] ? SETTINGS.graphics : 'high'; GFX.post = Q.post; bloom.enabled = Q.bloom; ATMO.rays.value = Q.bloom ? 1 : 0;   // (shafts of sun on High)
  GFX.scale = Math.min(devicePixelRatio, Q.scale) * SETTINGS.res;
  setScale();   // (times the automatic resolution factor)
  const type = Q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  const fresh = (L, n) => { if (renderer.shadowMap.type === type && L.shadow.mapSize.x === n) return; L.shadow.mapSize.set(n, n); L.shadow.map?.dispose(); L.shadow.map = null; };
  fresh(sun, Q.shadow); if (Q.farShadow) fresh(sunFar, Q.farShadow); renderer.shadowMap.type = type; SHADOW.far = !!Q.farShadow; shadowSoftness();
  setFireShadow(!!Q.fireShadow);   // (the nearest fire's shadows: render/lights.js)
  ATMO.ao.value = Q.ao ? 1 : 0; FOCUS.k = SETTINGS.focusBlur ? Q.focus ?? 0 : 0; AQ.aoFull = !!Q.aoFull; AQ.shaftsHalf = !!Q.shaftsHalf;
  applyColour(); applyPixel();
  setSamples(Q.msaa || 4); [ADAPT.min, ADAPT.max] = Q.adapt || [0.7, 1]; if (ADAPT.k > ADAPT.max || ADAPT.k < ADAPT.min) { ADAPT.k = Math.min(ADAPT.max, Math.max(ADAPT.min, ADAPT.k)); setScale(); }
  if (GRASS.mesh) GRASS.mesh.count = Math.floor(GRASS.mesh.instanceMatrix.count * Q.grass);
  if (GRASS.far) GRASS.far.count = Math.floor(GRASS.far.userData.max * Q.grass);   // (the far carpet thinned as the near one: Low drew all of it)
  for (const f of GRASS.flowers) f.count = Math.floor(f.userData.max * Q.flowers);
  clumpShare(Q.grass);   // (the meadow's clumps, as its blades)
  camera.far = Q.far; camera.updateProjectionMatrix();
  const now = `${type}|${!!Q.fireShadow}|${Q.post}`; if (made !== null && now !== made) rewarm(); made = now;
}
// (true when the choice needs a reload to take in full: to or from Ultra, whose view distances are built in at load)
export function setGraphics(level) { SETTINGS.graphics = kept = level; store(); applyGraphics(); return (level === 'ultra') !== ULTRA; }
export function setRes(r) { SETTINGS.res = r; store(); applyGraphics(); }
export function setVol(v) { SETTINGS.volume = v; store(); setVolume(v); }
export function setMusic(v) { SETTINGS.music = v; store(); setMusicVolume(v); }
export function setSfx(v) { SETTINGS.sfx = v; store(); setSfxVolume(v); }
export function setAmbience(v) { SETTINGS.ambience = v; store(); setAmbienceVolume(v); }
export function setSens(s) { SETTINGS.sens = s; store(); input.sens = s; }
// How much colour the world keeps, 0 (grey) to 1 (as painted): all of it by default (it was half for a day, the Greek
// reviewer's 23 Nov Valheim's muted earth, to be weighed again once the texels are on everything). Laid on in the
// atmosphere pass's grade, before the bloom, so the sun, fire and magic keep theirs; on Low, which has no such pass, by
// the page over the picture alone (the HUD keeps its colours either way)
function applyColour() {
  const c = Math.min(1, Math.max(0, SETTINGS.colour ?? 1)); ATMO.colour.value = c;
  renderer.domElement.style.filter = GFX.post || c >= 0.999 ? '' : `saturate(${c.toFixed(2)})`;
}
export function setColour(v) { SETTINGS.colour = v; SETTINGS.colourSet = true; store(); applyColour(); }
// The surfaces' own detail in texels, as Valheim's low-resolution textures (render/pixel.js): mild, sixteen to the metre and
// growing with distance, the light on them, the shadows and the bloom smooth. The game's one look since 21 Dec (the user:
// "I'd like to settle in one style… the mild one"), so it is no longer in the menu and never stored. The others it was
// weighed against are kept for the tests and the dev menu (setPixel): off, strong (eight), and pixel art (ten, with the light, the
// shadows, the colours, the stone, the far trees and the mist in texels and steps too: PX_ART)
// (pixel art's picture 360 lines tall, or the nearest that is a whole number of the screen's: 640 × 360 on a 1080p screen,
// each pixel three across; the focus blur off, as pixel art has none; its shaders built behind the scenes when it is
// switched on or off. applyGraphics sets the rest, then this)
const applyPixel = () => {
  const art = SETTINGS.pixel === 'art'; PIXEL_U.uTexel.value = PIXEL[SETTINGS.pixel] ?? PIXEL.mild; if (setPixelArt(art)) rewarm();
  if (art) FOCUS.k = 0;
  if (GFX.art !== (art ? 360 : 0)) { GFX.art = art ? 360 : 0; setScale(); }
};
export function setPixel(v) { SETTINGS.pixel = v; applyGraphics(); }
// The focus blur at the edges of the view (the review of 20 Nov: on High it read as a low-resolution picture): on or off, off until
// chosen, since it smears the far texels
export function setSubtitles(on) { SETTINGS.subtitles = on; store(); }
export function setFocusBlur(on) { SETTINGS.focusBlur = on; SETTINGS.focusSet = true; store(); applyGraphics(); }
// Reduce flashing (for the photosensitive): lightning softer and slower, and nothing blinds (lightning.js)
export function setCalmFlash(on) { SETTINGS.calmFlash = on; store(); LIGHTNING.soft = FLASH.soft = on; calmMenus(); }
// (and nothing moves in the menus either: ui.css, body.calm)
const calmMenus = () => document.body.classList.toggle('calm', !!SETTINGS.calmFlash); calmMenus();
// Camera shake: on as in Valheim (Patch 29: about twice what it was), reduced to about a third of that (a little under
// the old full shake), or off (render/fx.js: blows, felled trees, slams, thunder; the hit-stop stays, it moves nothing)
export const SHAKES = [['on', 'On', 1], ['reduced', 'Reduced', 0.35], ['off', 'Off', 0]];
const shakeK = (v) => SHAKES.find((q) => q[0] === v)?.[2] ?? 1;
export function setShake(v) { SETTINGS.shake = v; store(); SHAKE.k = shakeK(v); }
// The performance overlay (F3): frame rate, frame times, hitches and what caused the last one (ui/perf.js)
export function setPerfOverlay(on) { SETTINGS.perf = on; store(); showPerf(on); }
showPerf(SETTINGS.perf);
// the look chosen in the creator (the game keeps its own with the save; this one is where the next creator starts)
export function rememberLook(look) { SETTINGS.look = { ...look }; delete SETTINGS.hero; store(); }

// ---- fullscreen
let wantFs = false;
export const isFullscreen = () => !!document.fullscreenElement;
async function enterFs() { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); try { await navigator.keyboard?.lock?.(['Escape', ...BROWSER_KEYS]); } catch { /* not supported */ } }
function leaveFs() { wantFs = false; navigator.keyboard?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen(); }
export async function toggleFullscreen(toast) {
  try { if (!document.fullscreenElement) { await enterFs(); wantFs = true; } else leaveFs(); SETTINGS.fullscreen = wantFs; store(); }
  catch { toast?.('Fullscreen is not allowed here. Open the game in its own tab to use it.'); }
}
// where Esc always drops fullscreen, put it back on the next click or key
const restoreFs = (e) => { if (!wantFs || document.fullscreenElement || e.code === 'Escape') return; enterFs().catch(() => {}); };
addEventListener('pointerdown', restoreFs, true); addEventListener('keydown', restoreFs, true);
// hold Esc for two seconds to leave fullscreen
let escTimer = null;
addEventListener('keydown', (e) => { if (e.code !== 'Escape' || e.repeat || !document.fullscreenElement) return; clearTimeout(escTimer); escTimer = setTimeout(() => { leaveFs(); SETTINGS.fullscreen = false; store(); onFsChange?.(); }, 2000); });
addEventListener('keyup', (e) => { if (e.code === 'Escape') clearTimeout(escTimer); });
let onFsChange = null;
export function onFullscreenChange(f) { onFsChange = f; document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) navigator.keyboard?.unlock?.(); f(); }); }

input.sens = SETTINGS.sens; setVolume(SETTINGS.volume); setMusicVolume(SETTINGS.music); setSfxVolume(SETTINGS.sfx); setAmbienceVolume(SETTINGS.ambience); LIGHTNING.soft = FLASH.soft = SETTINGS.calmFlash; SHAKE.k = shakeK(SETTINGS.shake);
if (SETTINGS.fullscreen) wantFs = true;   // fullscreen needs a click to come back after a reload: the first one does it
