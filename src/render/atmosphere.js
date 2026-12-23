// The air, painted after the scene from its depth: morning mist that lies in the low ground and thins with height (heavy
// at first light, burning off as the day warms), a haze that glows towards the sun when you look into the light, and
// shafts of sun breaking past trees, columns and ridges. All in linear light, before bloom and tone mapping.
// The light (docs/plans/light-study.md; reworked after the tester's report of 13 Nov, beams that popped on and off and a
// screen that blew out white as you left the trees): nothing in it depends on where the player stands, only on what lies
// along each line of sight, so it is the same light from afar, close up and walking through it.
//   Shafts of sun (Valheim's own way, Unity's classic Sun Shafts): where the sky shows round the sun on the screen, in the
//   gaps between the crowns, past columns and over ridges, blurred outward from the sun at a quarter of the resolution
//   and added in the sun's colour; strongest with the sun low and ahead of you, fading as it leaves the view.
//   The woods' air: a thin haze lying low over the ground wherever there is wood (a world texture of how wooded each
//   place is, with the crowns' own map for detail near you), lit by the sun through the same shadow map the trees cast
//   into; it scatters mostly forward (Henyey-Greenstein) and is held below a ceiling, so it glows rather than blinds.
//   Marched at half resolution and blended over the frames before, so it doesn't shimmer as you walk.
//   Flecks of sun on the forest floor, from that same shadow map. By night only a faint air under the moon.
// The low fog (weather.js): a fog lying on the ground and thinning with height, its foot the ground under each point
// (the woods texture), so it fills the hollows and the crowns stand out of it: the forest's deep fog, and its thin
// standing mist on any day. Nothing here darkens or tints the night: the night is the moon's light (sky.js).
import { lod0 } from './lod0.js';
import { EYE_U, FOCUS } from './focus.js';
import { INDOOR, LAB_IN } from './indoor.js';
import * as THREE from 'three';
import { deadAir } from '../world/dead-form.js';
import { Pass, FullScreenQuad } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { MIST_R0, MIST_R1 } from '../world/reach.js';
import { WET_U, SHELTER } from '../world/wetness.js';
import { ULTRA } from './quality.js';
import { CAPS, filterable } from './caps.js';
import { moods, MOOD } from './mood.js';
import { lairAir } from '../world/lair-form.js';
import { PX_ART } from './pixel.js';
import { tileNoise } from '../util/math.js';

// (until the first shadow map is drawn: a texel at the far plane, so everything reads as lit; until the woods texture is
// baked: no wood anywhere)
const LIT = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); LIT.needsUpdate = true;
const BARE = new THREE.DataTexture(new Float32Array([0, 0]), 1, 1, THREE.RGFormat, THREE.FloatType); BARE.needsUpdate = true;
// (how thick the ground mist lies from place to place: a tile of soft noise, drifting with the wind: DRIFT_M metres across)
const DRIFT_M = 96, DRIFT = (() => { const n = 128, f = tileNoise(n, 4, 4), d = new Uint8Array(n * n * 4); let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < n * n; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round((f[i] - lo) / (hi - lo) * 255), d[i * 4 + 3] = 255;
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const FIRES_LIT = 4;   // (how many fires glow in the mist at once: the nearest of the pool, render/lights.js)
export const ATMO = {
  // the ground mist (the user, 22 Dec: "the fog feelings… I want to improve it"): a low air of its own, marched with the woods'
  // haze: lying on the ground and on water, thick in some places and thin in others, drifting with the wind, lit through
  // the shadow map, so the sun and the moon stand in it as beams; gmK per metre at the ground, gmH the height over which
  // it thins to a third, gmLit how much of the sun it throws back, gmAmb its colour in the shade. And the fires' glow in it: where the
  // nearest burn (w: how far their light goes), and their colour times how much the air shows it
  gmK: { value: 0 }, gmH: { value: 3 }, gmLit: { value: 0.3 }, gmAmb: { value: new THREE.Color() }, gmOff: { value: new THREE.Vector2() }, tDrift: { value: DRIFT },
  uFire: { value: Array.from({ length: FIRES_LIT }, () => new THREE.Vector4(0, 0, 0, 1)) }, uFireC: { value: Array.from({ length: FIRES_LIT }, () => new THREE.Color(0, 0, 0)) },
  gOlive: { value: 0 },   // (how far the brightest greens are drawn towards olive: grade, below)
  uPxA: { value: PX_ART },   // (pixel art, render/pixel.js: the mists in steps)
  uLabP: { value: INDOOR.p },   // (the Labyrinth's plan and how far in under its roof you are: indoor.js)
  tDiffuse: { value: null }, tDepth: { value: null },
  fogHide: { value: new THREE.Vector3(0, 1, 0) },   // (the scene's fog, near and far, and how thick: weather.js's thick fogs)
  projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 0.9, 0.7) }, sunUV: { value: new THREE.Vector2(0.5, 0.5) },
  mistCol: { value: new THREE.Color(0.7, 0.75, 0.8) }, mistAmt: { value: 0 }, mistBase: { value: 0 }, mistH: { value: 14 }, mistDen: { value: 0.012 },
  hazeCol: { value: new THREE.Color(1, 0.75, 0.5) }, hazeAmt: { value: 0 },
  vigOffset: { value: 0.95 }, vigDark: { value: 1.15 },
  // a soft blur on what lies far off, so the end of the view melts into the haze instead of ending in a sharp line
  texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, blurNear: { value: 600 }, blurFar: { value: 1100 }, blurAmt: { value: 1 },
  // the focus (tester feedback, 15 Oct): sharp round the crosshair, softening toward the edges of the screen, so the
  // cheaper detail at the edges of your view isn't noticed (focus: the blur radius in pixels at the screen's edge)
  aspect: { value: 16 / 9 },
  // the eye (focus.js): what it looks at, and how much of the sun it sees; and how strongly the sun would dazzle, looked at
  tEye: EYE_U.tEye, glare: { value: 0 },
  // the player's mist (tester feedback, 15 and 16 Oct): clear for MIST_R0 round the hero, thickening to mzAmt by MIST_R1
  // (hiding half of what lies behind) and staying there, half grown where the grass ends (GRASS_R); up to a ceiling
  // (mzTop) a little over the tallest thing standing near, above which the sky stays clear: it thins out gradually over
  // the mzSoft metres below the ceiling, so it reads as air thinning with height rather than a band with a lid. Its
  // colour is the sky's own along the line of sight (mzCol at the horizon, mzColUp higher), with the sun's glow towards
  // it (mzSun), so it reads as distance, not as a grey wall (the review of 20 Nov: on High a flat milky band of one colour
  // hid every view past 100 m; Valheim's distance is a soft blue). It hides how much less is drawn out there (see
  // vegetation.js).
  mzC: { value: new THREE.Vector2() }, mzR0: { value: MIST_R0 }, mzR1: { value: MIST_R1 }, mzAmt: { value: ULTRA ? 0.42 : 0.5 }, mzTop: { value: 30 }, mzSoft: { value: 22 },
  mzCol: { value: new THREE.Color(0.7, 0.75, 0.8) }, mzColUp: { value: new THREE.Color(0.5, 0.6, 0.8) }, mzSun: { value: new THREE.Color() },
  // the grade (white balance, saturation, a tint in the shadows) and the cloud shadows drifting over the land
  gTint: { value: new THREE.Color(1, 1, 1) }, gSat: { value: 1 }, gShadow: { value: new THREE.Color(0, 0, 0) },
  // and how much colour the world keeps (the Colour setting, settings.js: all of it by default again, 24 Nov, after a day
  // at half, the Greek reviewer's 23 Nov "drop the saturation of all colours to 50%"), and how much of it the sky and
  // what glows keep when it is drained
  colour: { value: 1 }, colourSky: { value: 0.45 }, gContrast: { value: 0 },
  cloudOff: { value: new THREE.Vector2() }, cloudCover: { value: 0.4 }, cloudK: { value: 0 },
  // the shafts of sun: how strong (by the hour, how near the sun the view looks, cloud), and the quarter-sized pictures
  // they're blurred in (rays: 0 turns them off, on the lower graphics settings; tIn: the one a pass reads, shRad: how far it reaches, in screen heights)
  shaftK: { value: 0 }, rays: { value: 1 }, tShafts: { value: null }, tIn: { value: null }, shRad: { value: 0.1 }, qTexel: { value: new THREE.Vector2(1 / 320, 1 / 180) },
  // the woods' light: the shadow map and where it lies (set from the shadow-casting light as the pass renders), the light's
  // direction and colour, how thick the woods' air is (woodK, per metre, by the hour and weather), how much light it
  // throws back (woodLit), its colour lit only from the sky round it (woodAmb), and how strong the flecks of sun on the
  // floor are; the woods texture (how wooded and how high the ground is, everywhere: setWoodsTexture)
  // (the haze reads the far shadow map, which reaches past its march wherever you stand; the flecks the near one, sharper)
  tShadow: { value: LIT }, shadowMat: { value: new THREE.Matrix4() }, tShadowN: { value: LIT }, shadowMatN: { value: new THREE.Matrix4() }, shNSize: { value: new THREE.Vector2(1, 1) }, lightDir: { value: new THREE.Vector3(0, 1, 0) }, lightCol: { value: new THREE.Color() },
  woodK: { value: 0 }, woodLit: { value: 0.1 }, woodAmb: { value: new THREE.Color() }, fleckK: { value: 0 },
  tWoods: { value: BARE }, woodsExt: { value: 4096 },
  // the Dead Lands' air (world/dead-form.js): how much of it there is round the eye, for the sky over it (deadSky; what is
  // seen goes by how dead the land is where it stands, the woods texture's blue)
  deadSky: { value: 0 }, deadRed: { value: 0 }, deadOut: { value: 1 },   // (deadOut: 0 under the Labyrinth's roof, whose dark is its own)
  uCanopy: WET_U.uCanopy, uShelter: WET_U.uShelter, uShelterBox: WET_U.uShelterBox, uShelterNF: WET_U.uShelterNF,
  // the haze as marched at half resolution (its light, and how much of the scene shows through), the size of one of its
  // texels, and the camera's near and far (to tell, as it's spread back over the screen, which of it lies at what depth);
  // for blending it over the frames before: last frame's view, the march just made and the blend so far, and whether
  // there is a blend so far; frame: turns the march's starting spots a little each frame (held still for screenshots)
  tHaze: { value: null }, hTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) }, camNF: { value: new THREE.Vector2(0.15, 6000) },
  // the depth that the sky's pixels and what lies past FAR_CAP are taken at, for where along its line of sight a pixel
  // lies (worldAt): the same distance whatever the near plane (the title's summit draws with a farther one: core.js NEAR)
  dCap: { value: 0.9999 },
  // from how far to how far the sea melts into the sky at the horizon (water.js uFar, the same): towards the far plane
  farFade: { value: new THREE.Vector2(2700, 5400) },
  prevVP: { value: new THREE.Matrix4() }, tHazeNew: { value: null }, tHazeOld: { value: null }, histOK: { value: 0 }, frame: { value: 0 },
  // the low fog (weather.js sets it): how much, how thick at the ground (per metre), the height over which it thins to
  // a third, its colour, and how much of the sky (and of what lies far off) it veils: a deep fog's, so the crowns stand
  // dark against it
  lowAmt: { value: 0 }, lowDen: { value: 0.16 }, lowH: { value: 5.5 }, lowCol: { value: new THREE.Color(0.7, 0.73, 0.74) }, lowSky: { value: 0 },
  // the shade in corners, under rocks and at your feet (ambient occlusion, docs/plans/shadows-plan.md): on or off (the
  // graphics setting), how strong, its navy tint (Valheim's AO is a deep navy, not black), how far round each point it
  // looks (metres) and the camera's scale for that; the half-sized result (r: how open, g: the depth it was found at) and
  // the size of one of its texels. And the floor of the far woods, past the shadow maps, kept in shade (woodsDark).
  ao: { value: 1 }, aoK: { value: 0 }, aoTint: { value: new THREE.Color(0.32, 0.36, 0.46) }, aoRad: { value: 0.9 }, aoProj: { value: 1 },
  tAO: { value: null }, aoTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) }, woodsDark: { value: 0 },
  // Zeus's storm wall (stormwall.js), marched at a fraction of the resolution before this pass and laid over the frame
  // here, in the same pass (a pass of its own into the frame cost a whole extra resolve): whether there is any, its
  // picture (rgb its light, a how much it hides), and how far off it is (one over where it begins, over its middle and over where it closes)
  stormOn: { value: 0 }, tStorm: { value: null }, tStormFar: { value: null },
  // the sea's reflections (Ultra only, SEA_SSR): the camera's view and projection, the water's ripple normals and their
  // clock (core.js and water.js set them), and how strong (less in rain, whose rings break the mirror up)
  viewProj: { value: new THREE.Matrix4() }, tWaterN: { value: null }, wT: { value: 0 }, seaK: { value: 1 },
  // a boss's end (bossfx.js): the world's colour drained away while Zeus's bolts strike it, but for what burns (drain); and
  // the shockwave's shell of squeezed air, which bends what is seen through its rim: its middle and radius (boom), how
  // thick its rim is and how strongly it bends (boomK: 0, and nothing of it is worked out), and its middle on the screen
  drain: { value: 0 }, boom: { value: new THREE.Vector4(0, 0, 0, 1) }, boomK: { value: new THREE.Vector2(0, 3) }, boomUV: { value: new THREE.Vector2(0.5, 0.5) },
  night: { value: 0 },   // (how much it is night: the ground's bare earth darkens by it, terrain.js)
  // aerial perspective (docs/plans/far-view.md, phase 3): how thick the air is per metre at sea level (apK), the height
  // over which it thins to a third (apH), how much more of each colour it takes away (apBeta: blue most, so distance
  // turns blue before it turns pale), and the sun's light scattered forward through it (apSun)
  apK: { value: 0 }, apH: { value: 320 }, apBeta: { value: new THREE.Vector3(0.55, 0.85, 1.35) }, apSun: { value: new THREE.Color() },
};
ATMO.mzSunDir = ATMO.sunDir;   // (the sun's glow in the mist: MIST_TONE)
// The sky dome's own colours (sky.js paints the dome with these very colours, and the fog greys them: fogSky), for the
// player's mist and the storm wall's haze to take the sky's colour where they lie over it
export const SKY_COL = { top: new THREE.Color(0x3a78c8), hor: new THREE.Color(0xb8dcf0) };
// The player's mist as both the atmosphere pass and the storm wall's march (storm-shader.js) lay it: its colour along a
// line of sight, and how much of it there is at a height (all of it low down, thinning smoothly to nothing a few metres
// over the ceiling). (mzTop and mzSoft are declared by each shader with its other uniforms, before this.)
export const MIST_TONE = `uniform vec3 mzCol, mzColUp, mzSun, mzSunDir;
  vec3 mistTone(vec3 rd) { return mix(mzCol, mzColUp, pow(clamp(rd.y, 0.0, 1.0), 0.55)) + mzSun * pow(max(dot(rd, mzSunDir), 0.0), 6.0); }
  float mistUp(float h) { float k = clamp((mzTop + 4.0 - h) / mzSoft, 0.0, 1.0); return k * k * (3.0 - 2.0 * k); }`;
// The sky's colour right at the horizon looking along d (only its bearing counts), as the dome paints it there (sky.js),
// without the sun's disc, the stars or the moon: what the sea far off melts into (water.js), and what the dome shows under
// the horizon, seen from high up, so the sea runs out into the sky with no line where it ends (the player, 1 Dec: "make
// the horizon aligned"). The dome's own uniforms are handed in, as each shader names them.
export const SKY_HORIZON = `vec3 skyHorizon(vec3 d, vec3 hor, vec3 sunDir, vec3 sunCol, vec3 glowCol, float dusk, float cover, float night) {
    vec2 hz = normalize(d.xz + 1e-5); vec3 sd = normalize(sunDir); float s = max(dot(vec3(hz.x, 0.0, hz.y), sd), 0.0);
    vec3 c = hor + sunCol * pow(s, 12.0) * 0.25 * (1.0 - cover * 0.7) * (1.0 - night);
    if (dusk > 0.01) { float toward = dot(hz, normalize(sd.xz + 1e-5)), away = pow(max(-toward, 0.0), 2.0);
      c += glowCol * dusk * (0.22 + pow(max(toward, 0.0), 3.0) * 1.1 + pow(s, 8.0) * 0.5); c = mix(c, c * vec3(0.55, 0.62, 0.86), dusk * away * 0.5); }
    return c; }`;
// The woods texture, baked once by the worker pool (terrain-worker.js woodsTexture)
export function setWoodsTexture({ data, N, extent }) {
  const t = filterable(data, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  ATMO.tWoods.value = t; ATMO.woodsExt.value = extent;
}
const WOOD_STEPS = ULTRA ? 64 : 28, WOOD_LEN = MIST_R1 - 10;   // (marched as far as the player's mist leaves anything to see; denser near the eye. Ultra's mist lies twice as far out: a little more than twice the steps)
// How each part of the pass is drawn on this preset (settings.js applyGraphics): the shade in corners at full resolution
// rather than half, and the shafts' blur at half rather than a quarter (Ultra)
export const AQ = { aoFull: false, shaftsHalf: false };
// How far along its line of sight the air takes the sky, and anything past this: the depth 0.9999 with the near plane at
// 0.15 m, which the passes were made and tuned with (some 1200 m); kept at that distance when the near plane moves out
// (dCap), so the picture doesn't change with it. depthAt: the depth buffer's value at a distance in front of the camera.
const FAR_CAP = (far) => 0.15 * far / (far - 0.9999 * (far - 0.15));
const depthAt = (cam, z) => cam.far * (z - cam.near) / ((cam.far - cam.near) * z);
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// what the passes need to know about where a pixel lies and what the light reaches
const LIGHT_PARS = `${SHELTER} uniform sampler2D tDepth, tShadow, tShadowN, tWoods; uniform mat4 projInv, camWorld, shadowMat, shadowMatN; uniform vec3 camPos, lightDir, lightCol, woodAmb;
  uniform float woodK, woodLit, woodsExt, dCap; uniform vec2 shNSize; varying vec2 vUv;
  vec3 worldAt(vec2 uv, float d) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; return (camWorld * v).xyz; }
  // how wooded a place is (r) and how high its ground lies (g): fixed in the world
  vec2 woodsAt(vec2 xz) { return texture2D(tWoods, xz / woodsExt + 0.5).rg; }
  // 1 where the light reaches a point (nothing between it and the sun or moon in the shadow map: the trees cast their light
  // stand-ins into it, the same ones at every distance, see vegetation.js), 0 in shade. Towards the edge of the shadow box
  // it eases into 'usual' (the share of light usually found there), so nothing changes where the box ends. The shadow map
  // is fixed in the world (its box steps by whole texels as it follows you), so this is too.
  float sunLit(vec3 p, float usual) { vec4 s = shadowMat * vec4(p, 1.0); s.xyz /= s.w;
    float k = smoothstep(0.0, 0.12, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y))) * step(s.z, 1.0); if (k <= 0.0) return usual;
    return mix(usual, step(s.z - 0.0015, dot(texture2D(tShadow, s.xy), vec4(255.0 / 256.0) / vec4(16777216.0, 65536.0, 256.0, 1.0))), k); }
  // the same from the near shadow map (sharper, round the player), easing into the far one at its edge; filtered over
  // the four texels round the point, as the materials' own shadow is (core.js sunBil), so the flecks' edges are as soft
  // as the shade they lie in rather than stepped texel by texel
  float shTap(vec2 uv, float z) { return step(z, dot(texture2D(tShadowN, uv), vec4(255.0 / 256.0) / vec4(16777216.0, 65536.0, 256.0, 1.0))); }
  float nearLit(vec3 p, float usual) { vec4 s = shadowMatN * vec4(p, 1.0); s.xyz /= s.w;
    float k = smoothstep(0.0, 0.1, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y))) * step(s.z, 1.0), far = sunLit(p, usual); if (k <= 0.0) return far;
    vec2 q = s.xy * shNSize - 0.5, f = fract(q), t = 1.0 / shNSize, b = (floor(q) + 0.5) * t; float z = s.z - 0.0008;
    return mix(far, mix(mix(shTap(b, z), shTap(b + vec2(t.x, 0.0), z), f.x), mix(shTap(b + vec2(0.0, t.y), z), shTap(b + t, z), f.x), f.y), k); }
  // how much the crowns' map counts at a place (it covers 112 m round the player: faded out towards its edge)
  float canopyK(vec2 xz) { vec2 uv = (xz - uShelterBox.xy) / uShelterBox.z; return smoothstep(0.0, 0.18, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y))); }
`;
// The woods' haze, at half resolution: marched from the eye along the line of sight, its thickness at each step taken
// from the world there (how wooded, how high over the ground; under a crown a little thicker, in a gap a little thinner),
// lit where the shadow map says the sun gets through. The light scattered towards the eye follows the Henyey-Greenstein
// phase (g 0.65: mostly forward, so the air glows towards the sun and the beams show faintly across it), and the whole is
// held under a soft ceiling so it can never wash the picture out. Each pixel starts its march at a different spot (a
// fixed pattern, turned a little each frame), which the blend over frames and the depth-aware upsample smooth away.
// Out: the light gathered (rgb) and how much of the scene shows through (a).
const HAZE_FRAG = `${LIGHT_PARS} uniform float frame, gmK, gmH, gmLit; uniform vec3 gmAmb; uniform vec2 gmOff; uniform sampler2D tDrift; uniform vec4 uFire[${FIRES_LIT}]; uniform vec3 uFireC[${FIRES_LIT}];
  // the ground mist's thickness over a place, banks of it with clear air between, moving with the wind
  float drift(vec2 xz) { vec2 q = (xz - gmOff) / ${DRIFT_M}.0; return smoothstep(0.24, 0.8, textureLod(tDrift, q, 0.0).r * 0.66 + textureLod(tDrift, q * 2.7 - gmOff * 0.006, 0.0).r * 0.34); }
  void main() {
    float d = texture2D(tDepth, vUv).x; vec3 P = worldAt(vUv, min(d, dCap)); float dist = length(P - camPos);
    float L = min(dist, ${WOOD_LEN}.0), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + frame * 0.618034);
    vec3 rd = (P - camPos) / max(dist, 1e-3); float mu = dot(rd, lightDir), od = 0.0, lit = 0.0, amb = 0.0, glit = 0.0, gamb = 0.0;
    for (int i = 0; i < ${WOOD_STEPS}; i++) { float u = (float(i) + j) / ${WOOD_STEPS}.0, ds = L * (2.0 * float(i) + 1.0) / ${WOOD_STEPS * WOOD_STEPS}.0;
      vec3 s = camPos + rd * (L * u * u); vec2 w = woodsAt(s.xz); float gm = gmK * exp(-max(s.y - max(w.g, 0.0), 0.0) / gmH) * smoothstep(3.0, 18.0, L * u * u); if (gm > 2e-4) gm *= 0.12 + 1.5 * drift(s.xz); if (w.r < 0.01 && gm < 1e-5) continue;
      float under = smoothstep(s.y + 1.0, s.y + 4.0, coverTop(uCanopy, s.xz));
      float den = woodK * w.r * exp(-max(s.y - w.g, 0.0) / 8.0) * mix(1.0, 0.55 + 0.6 * under, canopyK(s.xz)), tr = exp(-od) * ds, sl = sunLit(s, 1.0 - 0.6 * w.r);
      lit += tr * den * sl; amb += tr * den; glit += tr * gm * sl; gamb += tr * gm; od += (den + gm) * ds; }
    float g = 0.65, hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);   // (relative to scattering evenly: 13.5 straight towards the light, 0.34 across it)
    vec3 c = lightCol * (woodLit * lit + gmLit * glit) * hg + woodAmb * amb + gmAmb * gamb;
    float cl = max(max(c.r, c.g), c.b); c *= 1.0 / (1.0 + cl / 0.45);   // (the ceiling: a soft knee towards 0.45)
    // the fires' glow in the air: the light each scatters towards the eye along the line of sight as far as what is seen
    // there, worked out exactly (the integral of one over the distance squared), so it is a soft ball round the flame that
    // a trunk or the hero before it cuts out of; gone at the end of the fire's own reach
    for (int i = 0; i < ${FIRES_LIT}; i++) { if (uFireC[i].r <= 0.0) continue; vec3 q = camPos - uFire[i].xyz; float b = dot(rd, q), h2 = max(dot(q, q) - b * b, 0.0), s = inversesqrt(h2 + 0.12), Lf = min(dist, ${WOOD_LEN}.0);
      c += uFireC[i] * s * (atan((Lf + b) * s) - atan(b * s)) * pow(max(1.0 - sqrt(h2) / uFire[i].w, 0.0), 3.0); }
    gl_FragColor = vec4(c, exp(-od));
  }`;
// The march blended over the frames before: last frame's blend, looked up where this pixel's line of sight was then, held
// within what this frame's march shows round the pixel (so nothing lingers that has gone), and mixed in a fifth at a time
const RESOLVE_FRAG = `uniform sampler2D tHazeNew, tHazeOld, tDepth; uniform mat4 projInv, camWorld, prevVP; uniform vec3 camPos; uniform vec2 hTexel; uniform float histOK, dCap; varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tHazeNew, vUv), lo = c, hi = c;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 q = texture2D(tHazeNew, vUv + vec2(float(x), float(y)) * hTexel); lo = min(lo, q); hi = max(hi, q); }
    vec4 v = projInv * vec4(vUv * 2.0 - 1.0, min(texture2D(tDepth, vUv).x, dCap) * 2.0 - 1.0, 1.0); v /= v.w; vec3 P = (camWorld * v).xyz;
    P = camPos + normalize(P - camPos) * min(length(P - camPos), ${WOOD_LEN}.0);
    vec4 q = prevVP * vec4(P, 1.0); vec2 pv = q.xy / q.w * 0.5 + 0.5;
    if (histOK < 0.5 || q.w <= 0.0 || pv.x < 0.0 || pv.y < 0.0 || pv.x > 1.0 || pv.y > 1.0) { gl_FragColor = c; return; }
    gl_FragColor = mix(clamp(texture2D(tHazeOld, pv), lo, hi), c, 0.2);
  }`;
// The shafts' mask, at a quarter of the resolution: how much of each little patch is sky (four looks at the depth, so a
// twig doesn't flicker in and out), counted as much as it is the bright sky close round the sun, a little elsewhere
const MASK_FRAG = `uniform sampler2D tDepth; uniform mat4 projInv, camWorld; uniform vec3 camPos, sunDir; uniform vec2 texel; varying vec2 vUv;
  void main() {
    float sky = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * texel * 1.5; sky += step(0.99999, texture2D(tDepth, vUv + o).x); }
    vec4 v = projInv * vec4(vUv * 2.0 - 1.0, 0.0, 1.0); v /= v.w; vec3 rd = normalize((camWorld * v).xyz - camPos);
    gl_FragColor = vec4(sky / 4.0 * (0.06 + 0.94 * pow(max(dot(rd, sunDir), 0.0), 40.0)), 0.0, 0.0, 1.0);
  }`;
// One pass of the blur outward from the sun: each pixel gathers what lies between it and the sun, up to shRad screen
// heights away (three passes, each reaching further, make long rays from a few looks). The looks step a little to either
// side of the line as they go, so a ray has soft sides; past the edge of the screen nothing is known, and counts as dark
// (so a sun above the picture doesn't draw its top row down the whole screen in hard columns).
const BLUR_FRAG = `uniform sampler2D tIn; uniform vec2 sunUV, qTexel; uniform float shRad, aspect; varying vec2 vUv;
  void main() {
    vec2 to = sunUV - vUv; float l = length(to * vec2(aspect, 1.0)); vec2 st = l > 1e-4 ? to / l * min(l, shRad) / 10.0 : vec2(0.0);
    vec2 side = l > 1e-4 ? normalize(vec2(-to.y * aspect, to.x / aspect)) * qTexel * 0.8 : vec2(0.0);
    float acc = 0.0, w = 1.0, tot = 0.0; for (int i = 0; i < 10; i++) { vec2 q = vUv + st * float(i) + side * (mod(float(i), 2.0) - 0.5);
      vec2 e = smoothstep(vec2(-0.04), vec2(0.0), q) * smoothstep(vec2(1.04), vec2(1.0), q);
      acc += texture2D(tIn, q).r * e.x * e.y * w; tot += w; w *= 0.86; }
    gl_FragColor = vec4(acc / tot, 0.0, 0.0, 1.0);
  }`;

// The shade in corners (ambient occlusion), at half resolution from the scene's depth alone, so every material, wind
// and leaf card counts as drawn: round each point, eight looks within aoRad metres on a disc facing the camera, each
// counting as much as it rises above the surface's own plane (the normal comes from the depth beside it, on each side
// the nearer one, so an edge doesn't bend it) and fading out with distance from the point, so a tree a metre behind
// the hero casts nothing on him. The disc turns by a fixed 4×4 pattern that the blur after it averages away, so it
// holds still. Out: r how open the point is, g its depth (for the blur and the spread back over the screen).
const AO_FAR = ULTRA ? 140 : 75, AO_N = ULTRA ? 16 : 8;   // (Ultra: out to where the mist is still thin, and twice the looks)
const AO_FRAG = `uniform sampler2D tDepth; uniform mat4 projInv; uniform vec2 texel; uniform float aoRad, aoProj, aspect; varying vec2 vUv;
  vec3 viewAt(vec2 uv) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  void main() {
    vec2 uv = (floor(vUv / texel) + 0.5) * texel;   // (on a full-sized texel's centre: half-way between two, the looks either side could land on the same one)
    if (texture2D(tDepth, uv).x > 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
    vec3 P = viewAt(uv); float z = -P.z; if (z > ${AO_FAR}.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    vec3 l = viewAt(uv - vec2(texel.x, 0.0)), r = viewAt(uv + vec2(texel.x, 0.0)), b = viewAt(uv - vec2(0.0, texel.y)), t = viewAt(uv + vec2(0.0, texel.y));
    vec3 N = normalize(cross(abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l, abs(t.z - P.z) < abs(P.z - b.z) ? t - P : P - b));
    float ru = clamp(aoRad * aoProj / z, texel.y * 3.0, 0.06), a0 = 6.2831 * fract(52.9829189 * fract(dot(floor(mod(gl_FragCoord.xy, 4.0)), vec2(0.06711056, 0.00583715)))), occ = 0.0;
    for (int i = 0; i < ${AO_N}; i++) { float u = (float(i) + 0.5) / ${AO_N}.0, th = a0 + float(i) * 2.39996;
      vec3 v = viewAt(uv + vec2(cos(th) / aspect, sin(th)) * ru * u) - P; float vv = dot(v, v);
      occ += max(dot(v, N) * inversesqrt(vv + 1e-4) - 0.08, 0.0) * max(0.0, 1.0 - vv / (aoRad * aoRad)); }
    gl_FragColor = vec4(max(0.0, 1.0 - occ / ${AO_N}.0 * 3.0), z, 0.0, 1.0);
  }`;
// The blur over that 4×4 pattern: sixteen looks, each counted as much as it lies at the same depth
// The sea mirrors the shore (Ultra only): a pixel whose line of sight crosses sea level before it reaches what the depth
// holds (the sea is drawn without depth, so that is the sea floor, or the sky) is a point of the sea's surface. From
// there the line of sight is reflected (a little rippled by the water's own normals) and marched in steps that grow
// with distance through the depth already drawn, until it passes just behind something: the colour there is what the
// sea mirrors, refined by halving the last step, faded towards the edges of the screen (beyond them nothing is known)
// and with distance. Where it finds nothing the water keeps the sky's reflection it draws itself.
const SEA_SSR = `uniform mat4 viewProj; uniform sampler2D tWaterN; uniform float wT, seaK;
  vec4 seaReflect(vec3 W, vec3 rd) {
    vec2 nn = textureLod(tWaterN, W.xz * 0.02 + vec2(wT * 0.012, wT * 0.008), 1.5).rg * 2.0 - 1.0;   // (only the broad swell: the fine ripples scatter neighbouring pixels onto different things, a speckle)
    vec3 R = reflect(rd, normalize(vec3(nn.x * 0.015, 1.0, nn.y * 0.015))); R.y = max(R.y, 0.002);
    float s = 0.8, s0 = 0.0, hit = 0.0;
    for (int i = 0; i < 44; i++) { vec4 q = viewProj * vec4(W + R * s, 1.0); if (q.w <= 0.0) break; vec2 u = q.xy / q.w * 0.5 + 0.5;
      if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break;
      float sd = texture2D(tDepth, u).x, zs = linD(sd); if (sd < 0.99999 && s > 1.5 && q.w > zs && q.w - zs < max(1.2, s * 0.1)) { hit = 1.0; break; }
      s0 = s; s = s * 1.16 + 0.4; }
    if (hit < 0.5) return vec4(0.0);
    float a = s0, b = s; for (int k = 0; k < 5; k++) { float m = 0.5 * (a + b); vec4 q = viewProj * vec4(W + R * m, 1.0); if (q.w > linD(texture2D(tDepth, q.xy / q.w * 0.5 + 0.5).x)) b = m; else a = m; }
    vec4 q = viewProj * vec4(W + R * b, 1.0); vec2 u = q.xy / q.w * 0.5 + 0.5, e = smoothstep(vec2(0.0), vec2(0.07), u) * smoothstep(vec2(1.0), vec2(0.93), u);
    vec2 o = texel * (2.0 + b * 0.07);   // (softened, more the further the reflected thing: the march finds edges in steps, which speckled the far tree line)
    vec3 c = texture2D(tDiffuse, u + vec2(o.x, o.y)).rgb + texture2D(tDiffuse, u + vec2(-o.x, o.y)).rgb + texture2D(tDiffuse, u + vec2(o.x, -o.y)).rgb + texture2D(tDiffuse, u - o).rgb;
    return vec4(c * 0.25, e.x * e.y * (1.0 - smoothstep(350.0, 800.0, b)));
  }`;
const WD0 = ULTRA ? 235 : 85;   // (where the far woods' floor is kept in shade from: past the far shadow map, core.js SHADOW.farR)
const AO_BLUR = `uniform sampler2D tIn; uniform vec2 aoTexel; varying vec2 vUv;
  void main() { vec2 c = texture2D(tIn, vUv).rg; float acc = 0.0, tot = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 s = texture2D(tIn, vUv + vec2(float(x), float(y)) * aoTexel).rg;
      float w = 1.0 / (1.0 + abs(s.y - c.y) / (0.03 * c.y + 0.05)); acc += s.r * w; tot += w; }
    gl_FragColor = vec4(acc / tot, c.y, 0.0, 1.0); }`;

export class AtmospherePass extends Pass {
  constructor() {
    super();
    const quad = (fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: ATMO, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: lod0(fragmentShader) }));
    this.material = new THREE.ShaderMaterial({
      uniforms: ATMO, depthTest: false, depthWrite: false, vertexShader: VERT, defines: ULTRA ? { SEA_SSR: '' } : {},
      fragmentShader: lod0(`${LIGHT_PARS} uniform float uPxA[4]; uniform sampler2D tDiffuse, tHaze, tShafts, tEye; uniform float glare; uniform vec3 sunDir, sunCol, mistCol, hazeCol, lowCol; uniform vec2 hTexel, camNF, farFade; uniform float deadSky, deadRed, deadOut, lowAmt, lowDen, lowH, lowSky;
        uniform float fleckK, shaftK, ao, aoK, woodsDark, colour, colourSky, gContrast, night; uniform sampler2D tAO; uniform vec2 aoTexel; uniform vec3 aoTint;
        uniform vec2 sunUV, cloudOff, texel, mzC; uniform vec3 fogHide; uniform float blurNear, blurFar, blurAmt, aspect, mzR0, mzR1, mzAmt, mzTop, mzSoft, mistAmt, mistBase, mistH, mistDen, hazeAmt, vigOffset, vigDark, gSat, gOlive, cloudCover, cloudK;
        uniform vec3 gTint, gShadow; uniform sampler2D tStorm, tStormFar; uniform float stormOn, apK, apH; uniform vec3 apBeta, apSun;
        ${MIST_TONE}
        ${LAB_IN}
        float h12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
        // the woods' haze spread back over the screen: nine looks round the pixel in the half-sized haze, each counted as
        // much as it lies at the same depth (so a trunk's edge keeps its own haze, not the air's behind it)
        float linD(float d) { return camNF.x * camNF.y / (camNF.y - d * (camNF.y - camNF.x)); }
        #ifdef SEA_SSR
        ${SEA_SSR}
        #endif
        vec4 hazeAt(vec2 uv, float d0) { float z0 = min(linD(d0), ${WOOD_LEN + 4}.0); vec4 acc = vec4(0.0); float tot = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 q = uv + vec2(float(x), float(y)) * hTexel;
            float z = min(linD(texture2D(tDepth, q).x), ${WOOD_LEN + 4}.0), w = (x == 0 && y == 0 ? 2.0 : abs(float(x * y)) > 0.0 ? 0.7 : 1.0) / (1.0 + abs(z - z0) * 4.0 / (0.08 * z0 + 0.25));
            acc += texture2D(tHaze, q) * w; tot += w; }
          return acc / tot; }
        // the shade in corners spread back over the screen: the four half-sized texels round the pixel, each counted by
        // how near it lies and how near its depth is to the pixel's
        float aoAt(vec2 uv, float z0) { vec2 p = uv / aoTexel - 0.5, f = fract(p), b = (floor(p) + 0.5) * aoTexel; float acc = 0.0, tot = 0.0;
          for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec2 s = texture2D(tAO, b + vec2(float(x), float(y)) * aoTexel).rg;
            float w = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y) / (1.0 + abs(s.y - z0) / (0.02 * z0 + 0.04)) + 1e-4; acc += s.r * w; tot += w; }
          return acc / tot; }
        // the storm wall over the screen: how much of it stands before what this pixel shows. It is marched as if nothing stood
        // in front of it (storm-shader.js), with how far off it begins, its middle lies and it closes kept beside it, so it is
        // hidden here by each pixel's own distance (zs), and a leaf before it is as sharp as the leaf; what stands in it sinks
        // into it by how deep it stands
        // (smooth: the storm is air and light, and in squares with its light in steps it lay in bands over half the sky)
        float stormHid(vec3 far, float zs) { vec3 t = 1.0 / max(far, vec3(1e-5)); return 0.5 * clamp((zs - t.x + 2.0) / (t.y - t.x + 4.0), 0.0, 1.0) + 0.5 * clamp((zs - t.y) / (t.z - t.y + 4.0), 0.0, 1.0); }
        // the shockwave's rim (boom): where the line of sight grazes its shell it runs longest through the squeezed air, and
        // what lies beyond is seen pushed outward there; everything after reads the frame from where that leaves it (sUv)
        uniform float drain; uniform vec4 boom; uniform vec2 boomK, boomUV; vec2 sUv; float rimK = 0.0;
        vec2 bent(vec2 uv) { if (boomK.x <= 0.0) return uv;
          vec3 to = worldAt(uv, 0.5) - camPos, rd0 = normalize(to), oc = boom.xyz - camPos; float tb = dot(oc, rd0), b2 = dot(oc, oc) - tb * tb, R = boom.w; if (tb < 0.0) return uv;
          float g = exp(-pow((sqrt(max(b2, 0.0)) - R) / boomK.y, 2.0)), here = length(worldAt(uv, min(texture2D(tDepth, uv).x, dCap)) - camPos), near = tb - sqrt(max(R * R - b2, 0.0));
          g *= smoothstep(0.0, 3.0, here - near) * smoothstep(1.0, 8.0, near); rimK = g * boomK.x; vec2 o = (uv - boomUV) * vec2(aspect, 1.0);
          return clamp(uv - normalize(o + 1e-5) / vec2(aspect, 1.0) * g * boomK.x * 0.045, 0.001, 0.999); }
        vec2 rawUv() { return vUv; }
        #define vUv sUv
        void main() {
          sUv = bent(rawUv()); vec4 col = texture2D(tDiffuse, vUv); float d = texture2D(tDepth, vUv).x;
          // the blur far off, a little more with distance (what the eye looks at and what it doesn't is render/focus.js's): eight
          // taps round a ring that widens with it
          float bk = 0.0;
          vec3 P = worldAt(vUv, min(d, dCap)); float dist = length(P - camPos);
          if (d < 0.99999) bk = max(bk, 2.4 * blurAmt * smoothstep(blurNear, blurFar, dist));
          // the sea far off, where it melts into the sky at the horizon (water.js; the dome under the horizon is that sky,
          // sky.js): what the air does to the land and not to the sky (cloud shadows, the shade in corners, the valley mist,
          // the haze, the shafts, the grade's contrast) eases off with it, so that it ends as the sky goes on, with no line
          // where the far plane cuts it off (seaFar: 1 there and for the sky under the horizon; none where the land stands up
          // out of the sea, or for anything above it)
          vec3 rdv = normalize(P - camPos); float sTrue = d < 0.99999 ? length(worldAt(vUv, d) - camPos) : 1e9, tSea = rdv.y < -1e-4 && camPos.y > 0.0 ? camPos.y / -rdv.y : 1e9;
          float seaFar = tSea < sTrue + 1.0 ? smoothstep(farFade.x, farFade.y, tSea) : 0.0;
          if (bk > 0.05) { vec3 acc = col.rgb; float n = 1.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.39; acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * texel * bk).rgb; n += 1.0; }
            if (bk > 1.5) for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * texel * bk * 0.5).rgb; n += 1.0; }   // (an inner ring for the wider blur, so it stays smooth)
            col.rgb = acc / n; }
          #ifdef SEA_SSR
          // the sea's reflections (see SEA_SSR): stronger the lower the line of sight meets it (Fresnel), and none in the
          // shallows at the water's edge, where the water is clear and the foam laps
          if (camPos.y > 0.3 && seaK > 0.01) { vec3 rs = normalize(worldAt(vUv, min(d, dCap)) - camPos); float ts = camPos.y / max(-rs.y, 1e-4), floorY = d < 0.99999 ? worldAt(vUv, d).y : -100.0;
            if (rs.y < -0.002 && floorY < -0.05 && (d >= 0.99999 || ts < length(worldAt(vUv, d) - camPos) - 0.05)) { vec4 r = seaReflect(camPos + rs * ts, rs);
              col.rgb = mix(col.rgb, r.rgb * 0.88, r.a * seaK * (1.0 - seaFar) * smoothstep(0.1, 0.9, -floorY) * min(0.92, 0.04 + 0.96 * pow(1.0 + rs.y, 5.0))); } }
          #endif
          // (under the Labyrinth's roof there is no sky in the air: none of the mist, the haze, the clouds' shadows or the
          // sun's shafts over what stands in there, seen from within: they laid a pale veil over the dark: render/indoor.js)
          float indoor = uLabP[0] > 0.5 && uLabP[14] > 0.0 && d < 0.99999 ? uLabP[14] * labInside(labPlace(P)) : 0.0;
          vec3 pre = col.rgb, inner = col.rgb;
          if (d < 0.99999) {
            vec3 V = P - camPos; vec3 vd = V / max(dist, 1e-3);
            float toSun = max(dot(vd, sunDir), 0.0); vec3 drawn = col.rgb;   // (as the scene drew it, in its fog: see fogHide below)
            // cloud shadows: soft patches of shade drifting across the land with the wind
            if (cloudK > 0.001) { vec2 q = (P.xz + cloudOff) * 0.0035; float n = vn(q) * 0.65 + vn(q * 2.3 + 7.1) * 0.35;
              col.rgb *= 1.0 - cloudK * smoothstep(cloudCover, cloudCover + 0.18, n); }
            // the shade in corners, at the feet and under rocks, in a deep navy rather than grey; less on what the sun
            // lights brightly (it is the sky's light that a corner shuts out), gone before the mist
            if (ao > 0.5 && dist < ${AO_FAR}.0) { float a = aoAt(vUv, linD(d)), k = aoK * (1.0 - smoothstep(${AO_FAR - 30}.0, ${AO_FAR}.0, dist)) * (1.0 - 0.45 * smoothstep(0.25, 1.2, dot(col.rgb, vec3(0.2126, 0.7152, 0.0722))));
              vec3 shade = mix(vec3(1.0), mix(aoTint, vec3(1.0), a), k); col.rgb *= shade; inner *= shade; }
            // past the shadow maps' reach, the floor and trunks of the woods stay in the crowns' shade (the woods texture:
            // how wooded, and how high the ground lies), so far forests read dark beneath and lit on top, as near ones do
            if (woodsDark > 0.001 && dist > ${WD0}.0) { vec2 w = woodsAt(P.xz); col.rgb *= 1.0 - woodsDark * smoothstep(0.2, 0.7, w.r) * (1.0 - smoothstep(3.0, 9.0, P.y - w.g)) * smoothstep(${WD0}.0, ${WD0 + 45}.0, dist); }
            // the sun on the forest floor: where it gets through the leaves (the shadow map, fixed in the world) it glows a
            // little warmer and the shade beside it is a little deeper, so the floor under the crowns reads as pools of sun
            // in the shade; as much as the place is wooded, fading out with distance. A warm accent, not a second sun (the
            // review of 20 Nov: at twice this they read lime-bright)
            if (fleckK > 0.001 && dist < 36.0) {
              vec3 fn = normalize(cross(dFdx(P), dFdy(P)));   // (only the ground: the hero and the trunks take the sun as it falls)
              float k = fleckK * smoothstep(0.15, 0.6, woodsAt(P.xz).r) * (1.0 - smoothstep(24.0, 36.0, dist)) * smoothstep(0.6, 0.85, abs(fn.y));
              if (k > 0.001) { float lit = nearLit(P + lightDir * 0.12, 0.5); col.rgb *= (1.0 - 0.12 * k * (1.0 - lit)) * (1.0 + lit * k * 0.17 * normalize(lightCol + 1e-4) * 1.7); }
            }
            // mist: density falling off with height above the valley floor, averaged along the ray from the camera's height
            // to the point's (the exact integral of an exponential), so it pools in hollows and thins up on the hills
            float h0 = max(camPos.y - mistBase, 0.0), h1 = max(P.y - mistBase, 0.0), dh = h1 - h0;
            float avg = abs(dh) < 0.05 ? exp(-h0 / mistH) : mistH * (exp(-h0 / mistH) - exp(-h1 / mistH)) / dh;
            float mist = (1.0 - exp(-mistDen * avg * dist)) * mistAmt; if (uPxA[0] > 0.5) mist = floor(mist * 7.0 + 0.5) / 7.0;   // (pixel art: in bands)
            col.rgb = mix(col.rgb, mistCol + sunCol * pow(toSun, 6.0) * 0.5, clamp(mist, 0.0, 0.92));
            // haze glowing towards the sun, deeper with distance
            col.rgb += hazeCol * pow(toSun, 5.0) * (1.0 - exp(-dist / 900.0)) * hazeAmt;
            // aerial perspective: the light lost along the line of sight, each colour by its own share (blue most), through air
            // thinning with height (the exact integral of an exponential from the eye's height to the point's), and the light
            // gained, the sky's own colour along that line (so nothing far off stands brighter than the sky behind it), warmer
            // towards the sun (Henyey-Greenstein, mostly forward). Over the true distance, not the capped one the mist uses
            if (apK > 0.0) { vec3 Q = camPos + vd * sTrue; float a0 = max(camPos.y, 0.0), a1 = max(Q.y, 0.0), da = a1 - a0;
              float am = abs(da) < 0.5 ? exp(-a0 / apH) : apH * (exp(-a0 / apH) - exp(-a1 / apH)) / da;
              vec3 tr = exp(-apK * am * sTrue * apBeta); float mu = dot(vd, sunDir), hg = 0.51 / pow(1.49 - 1.4 * mu, 1.5);   // (g 0.7)
              col.rgb = col.rgb * tr + (mistTone(vd) + apSun * hg) * (1.0 - tr); }
            // in a thick fog what the fog has hidden stays hidden: none of the above may show the land through it
            if (fogHide.z > 0.0) col.rgb = mix(col.rgb, drawn, fogHide.z * smoothstep(fogHide.x, fogHide.y, linD(d)));
          }
          col.rgb = mix(mix(col.rgb, pre, seaFar), inner, indoor);
          // the storm wall, over what lies behind it (with the player's mist on its foot already: stormwall.js, so none is laid on it
          // again below: sA). Before the low fog and the woods' haze, which hang between you and it: laid over them, it showed
          // through every gap in a misty wood as a hard dark hole
          float sA = 0.0;
          if (stormOn > 0.001 && indoor < 0.5) { vec4 s = texture2D(tStorm, vUv); if (s.a > 0.001) { s.rgb = mix(s.rgb, dot(s.rgb, vec3(0.2126, 0.7152, 0.0722)) * mix(vec3(1.0, 0.92, 0.84), vec3(0.4, 0.1, 0.08), deadRed), deadSky * mix(0.85, 0.96, deadRed));   // (from the Dead Lands as leaden as the rest of the sky)
            float k = stormHid(texture2D(tStormFar, vUv).xyz, min(sTrue, tSea));
            // (an edge against it: the antialiasing has mixed the bright sky behind into the pixel's colour while its depth
            // says leaf or roof, so it stood out as a pale fringe round every crown against the dark wall; as much of the
            // wall over it as the share of sky round it, and no brighter than the darkest of the leaf or roof beside it)
            if (d < 0.99999 && k < 0.99) { float sk = 0.0; vec3 dk = vec3(1e3); for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 ? -1.0 : i == 1 ? 1.0 : 0.0, i == 2 ? -1.0 : i == 3 ? 1.0 : 0.0) * texel; if (texture2D(tDepth, vUv + o).x > 0.99999) sk += 1.0; else dk = min(dk, texture2D(tDiffuse, vUv + o).rgb); }
              if (sk > 0.0) { col.rgb = mix(col.rgb, min(col.rgb, dk.r < 1e3 ? dk : s.rgb), s.a * stormOn); k = max(k, sk * 0.2); } }
            k *= stormOn; sA = s.a * k; col.rgb = col.rgb * (1.0 - sA) + s.rgb * k; } }
          // the low fog: as the mist above, but its foot the ground under the point seen (so a trunk's foot is lost in it
          // while its crown, twenty metres up, stands out darker), lit a little towards the sun. The sky too, as seen up
          // through the whole of it (the line of sight to the far plane): pale low down, clearer overhead
          if (lowAmt > 0.001) { float gy = woodsAt(P.xz).g, l0 = max(camPos.y - gy, 0.0), l1 = max(P.y - gy, 0.0), dl = l1 - l0, ge = woodsAt(camPos.xz).g, e0 = max(camPos.y - ge, 0.0), e1 = max(P.y - ge, 0.0), de = e1 - e0;
            float la = abs(dl) < 0.05 ? exp(-l0 / lowH) : lowH * (exp(-l0 / lowH) - exp(-l1 / lowH)) / dl;
            la = 0.5 * (la + (abs(de) < 0.05 ? exp(-e0 / lowH) : lowH * (exp(-e0 / lowH) - exp(-e1 / lowH)) / de));   // (half the way over the ground there, half over the ground here: by the ground there alone, a tree down in a valley stood clear of the fog that hid the nearer ones)
            float lk = max((1.0 - exp(-lowDen * la * dist)) * lowAmt, lowSky * 0.9 * (d < 0.99999 ? smoothstep(120.0, 400.0, dist) : 1.0));
            col.rgb = mix(col.rgb, lowCol + sunCol * pow(max(dot(normalize(P - camPos), sunDir), 0.0), 8.0) * 0.12, clamp(lk, 0.0, 0.97) * (1.0 - indoor)); }
          // the woods' haze (marched at half resolution: see HAZE_FRAG)
          if (woodK > 0.0001) { vec4 h = hazeAt(vUv, d); col.rgb = mix(col.rgb * h.a + h.rgb, col.rgb, indoor); }
          // the player's mist: how far out from the hero (across the ground) and how high; for the sky, and for anything past
          // the mist's far edge, where the line of sight is when it reaches that edge, so only the band low over the horizon
          // is covered and nothing far off (a giant tree on a ridge) stands out of the mist above its ceiling
          vec3 rd = normalize(P - camPos); float mpEdge = camPos.y + rd.y * (mzR1 / max(length(rd.xz), 1e-3)), mh = mzR1, mp = mpEdge;
          if (d < 0.99999) { mh = length(P.xz - mzC); mp = mix(P.y, mpEdge, smoothstep(mzR1 * 0.9, mzR1 * 1.1, mh)); }
          // (in the Dead Lands it is ash hanging low over the ground, thickest in the hollows and round the feet of things,
          // and the mist itself thinner, so the place stands open before you: by where the thing seen stands, not where you do)
          float dead = d < 0.99999 ? texture2D(tWoods, P.xz / woodsExt + 0.5).b * deadOut * (1.0 - indoor) : 0.0;   // (nor under the Labyrinth's roof)
          dead *= mix(1.0 - smoothstep(300.0, 750.0, dist), 1.0, deadSky);   // (from far outside, its crest is one more hill in the distance's blue, not a pink one)
          vec3 ashCol = dot(mzCol, vec3(0.2126, 0.7152, 0.0722)) * mix(vec3(0.9, 0.8, 0.71), vec3(0.4, 0.1, 0.075), deadRed);   // (seen from within, Skotos's air is a dark dried red)
          if (dead > 0.002) { float gy = woodsAt(P.xz).g, l0 = max(camPos.y - gy, 0.0), l1 = max(P.y - gy, 0.0), dl = l1 - l0;
            float la = abs(dl) < 0.05 ? exp(-l0 / 8.0) : 8.0 * (exp(-l0 / 8.0) - exp(-l1 / 8.0)) / dl;
            col.rgb = mix(col.rgb, ashCol + mzSun * pow(max(dot(rd, mzSunDir), 0.0), 5.0) * 0.5, dead * min(mix(0.5, 0.86, deadRed), 1.0 - exp(-mix(0.006, 0.018, deadRed) * la * max(dist - 12.0, 0.0)))); }
          float mistK = mzAmt * smoothstep(mzR0, mzR1, mh) * mistUp(mp) * (1.0 - mix(0.7, 0.1, deadRed) * dead) * (1.0 - indoor); if (uPxA[0] > 0.5) mistK = floor(mistK * 6.0 + 0.5) / 6.0; col.rgb = mix(col.rgb, mix(mistTone(rd), ashCol, 0.75 * max(dead, deadSky * 0.8)), mistK * (1.0 - sA));   // (pixel art: in bands)
          // (the sky over it, and what lies far off under that sky, the clouds and the sea: leaden, as through smoke)
          float dz = deadSky * (1.0 - indoor) * (d < 0.99999 ? smoothstep(90.0, 420.0, dist) * (1.0 - dead) : 1.0) * (1.0 - sA);
          if (dz > 0.001) { float ls = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)); ls *= 1.0 - 0.42 * smoothstep(0.3, 0.95, ls); col.rgb = mix(col.rgb, mix(ls * mix(vec3(0.98, 0.93, 0.86), vec3(0.34, 0.085, 0.07), deadRed), ashCol, 0.55 * (1.0 - smoothstep(0.0, 0.45, rd.y))), dz * mix(0.78, 0.94, deadRed)); }
          // (from here on what the storm covers is graded as the sky is, not as the land behind it: it drew a line along the
          // horizon through the wall, where the land hidden in it ends)
          float asSky = max(seaFar, sA);
          // shafts of sun (blurred outward from the sun at a quarter of the resolution: see MASK_FRAG and BLUR_FRAG); light
          // scattered by the air between you and what you see, so the hero and the trunk beside you take little of it, and
          // the open sky (which has the sun's own glow) only a little
          if (shaftK > 0.001) col.rgb += (1.0 - indoor) * sunCol * texture2D(tShafts, vUv).r * shaftK * mix(d < 0.99999 ? 1.0 - exp(-dist / 18.0) : 0.3, 0.3, asSky);
          // the grade: white balance and saturation for the place and the hour, a cool or warm cast in the shadows; and the
          // world's colour drained to the player's setting, as Valheim's is, but before the bloom and not all of it from
          // what glows (the sun, fire, embers, magic: brighter in some colour than any lit surface comes) nor from the sky
          // and the distance's air (the player's mist, which is the sky's colour), so the fire stays warm and the day blue
          // (the grey it drains towards takes the white balance once the colour is half gone or more, so the place's and
          // the hour's warmth or coolness stays whole: the muted world earthy, not grey; with all the colour kept the grade
          // is as it was before the setting came, the balance laid on first and the grey neutral)
          // (and by night what the fire lights keeps its warmth: the night is the moon's cool light, any warm colour in it
          // is a fire's, a torch's or an ember's)
          float l0 = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)), glow = max(smoothstep(0.9, 2.2, max(col.r, max(col.g, col.b))), night * smoothstep(0.004, 0.04, col.r - col.b));
          col.rgb *= gTint * mix(vec3(1.0), vec3(0.90, 0.84, 0.79), max(dead, dz) * (1.0 - night)); float l = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
          col.rgb = max(mix(mix(vec3(l), l0 * gTint, min(1.0, 2.0 - 2.0 * colour)), col.rgb, gSat * (1.0 - 0.26 * dead * (1.0 - glow)) * mix(colour, 1.0, max(glow, mix(d < 0.99999 ? mistK / max(mzAmt, 1e-3) : 1.0, 1.0, asSky) * colourSky))), 0.0);
          // (the greens: the sunlit grass's lime drawn towards a dry olive, Valheim's meadow, as far as it is greener than anything else)
          if (gOlive > 0.001 && d < 0.99999) { float lk = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)); col.rgb = mix(col.rgb, lk * vec3(0.97, 0.84, 0.23), gOlive * (1.0 - sA) * (1.0 - glow) * smoothstep(0.12, 0.7, (col.g - max(col.r, col.b)) / max(lk, 1e-3))); }
          // (the ash's land has no cool colours: what the sky's light turns green or teal there goes to a warm grey; reds and fire stay)
          if (dead > 0.002) { float lk = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)); col.rgb = mix(col.rgb, lk * vec3(1.05, 1.0, 0.92), 0.9 * dead * (1.0 - glow) * (1.0 - 0.5 * night) * smoothstep(0.0, 0.12, (max(col.g, col.b) - col.r) / max(lk, 1e-3))); }
          // (and with the colour gone, more contrast in its place, the more the less colour: the shade and the midtones
          // deeper, the brightly sunlit about as it was, so the muted world reads by its light and shade as Valheim's does,
          // not pale and washed out like an old photograph; by day: the night is as dark as the moon makes it)
          if (d < 0.99999 && l > 1e-4) col.rgb *= pow(clamp(l, 0.12, 0.8) / 0.8, gContrast * (1.0 - colour) * (1.0 - mistK) * (1.0 - asSky)) * (1.0 - glow) + glow;
          // (and a gentle curve on the light alone, the shade a little deeper and the lit a little brighter: the mist and the soft
          // vignette left the day flat; not under the Labyrinth's roof, where what a torch lights is all there is to see by)
          if (d < 0.99999) col.rgb *= mix(1.0, pow(clamp(l, mix(0.015, 0.003, night), 1.0) / mix(0.36, 0.06, night), 0.22), (1.0 - mistK) * (1.0 - glow) * (1.0 - asSky) * (1.0 - uLabP[0] * uLabP[14]));
          col.rgb += mix(gShadow, vec3(dot(gShadow, vec3(0.3333))) * vec3(1.1, 0.95, 0.85), 0.8 * max(dead, dz)) * (1.0 - smoothstep(0.0, 0.35, l)) * 0.06 * (1.0 - indoor);
          if (drain > 0.001) { float gl = max(smoothstep(0.8, 1.6, max(col.r, col.g)) * smoothstep(0.1, 0.5, col.r - col.b), 0.0); col.rgb = mix(col.rgb, vec3(dot(col.rgb, vec3(0.2126, 0.7152, 0.0722))) * vec3(0.86, 0.93, 1.06), drain * (1.0 - gl)); }   // (what burns gold keeps its colour)
          col.rgb *= 1.0 + rimK * 0.35;
          // the sun in your eyes: the lens floods with it (lensdirt.js), and all but the sky round it sinks into shade, more the
          // further from it on the screen, as an eye stopped down against it sees
          if (glare > 0.001) { float sv = glare * texture2D(tEye, vec2(0.5)).g; col.rgb *= 1.0 - sv * smoothstep(0.08, 0.9, length((vUv - sunUV) * vec2(aspect, 1.0))) * mix(d < 0.99999 ? 0.56 : 0.34, 0.34, sA); }
          // the vignette: a share of the light, more towards the corners. (It took so much light away instead, the same by night
          // as by day: a wood or a night, as dark as what it took, was cut off in pure black for a third of the picture)
          vec2 vu = (vUv - 0.5) * vigOffset; col.rgb *= 1.0 - dot(vu, vu) * mix(vigDark + 0.55 * night, 1.0, uLabP[0] * uLabP[14]);
          // (and a soft toe, the darks a little deeper and richer in colour, most towards the corners: what is dark sinks but never
          // reaches black, which is what gave the woods their depth before, without the third of the picture it cost; the sky by its light alone, or a fire's glow on the night goes red)
          vec3 deep = max(col.rgb, 0.0), toe = mix(vec3(dot(deep, vec3(0.2126, 0.7152, 0.0722))), deep, d < 0.99999 ? 1.0 - sA : 0.0); col.rgb = deep * toe / (toe + (mix(0.014, 0.0022, night) + dot(vu, vu) * mix(0.1, 0.012, night)) * (1.0 - uLabP[0] * uLabP[14]) * (1.0 - glow) + 1e-5);
          gl_FragColor = col;
        }`),
    });
    this.fsQuad = new FullScreenQuad(this.material);
    const rt = () => { const t = new THREE.WebGLRenderTarget(2, 2, { type: CAPS.floatTarget ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false }); t.texture.generateMipmaps = false; return t; };
    this.hazeRT = rt(); this.hist = [rt(), rt()]; this.hi = 0; this.histOK = false; this.sh = [rt(), rt()];
    this.hazeQuad = quad(HAZE_FRAG); this.resolveQuad = quad(RESOLVE_FRAG); this.maskQuad = quad(MASK_FRAG); this.blurQuad = quad(BLUR_FRAG);
    this.aoQuad = quad(AO_FRAG); this.aoBlurQuad = quad(AO_BLUR); this.aoRT = [rt(), rt()]; for (const t of this.aoRT) t.texture.magFilter = t.texture.minFilter = THREE.NearestFilter;
  }
  render(renderer, writeBuffer, readBuffer) {
    // (the sun or moon, and its shadow maps: the haze marches through the far one where there is one, the flecks look in
    // the near one; each map's matrix is the one it was drawn with)
    const L = this.light, F = this.far?.visible && this.far.shadow.map ? this.far : L;
    if (L?.shadow?.map) { ATMO.tShadowN.value = L.shadow.map.texture; ATMO.shNSize.value.set(L.shadow.map.width, L.shadow.map.height); ATMO.shadowMatN.value.copy(L.shadow.matrix); ATMO.lightDir.value.subVectors(L.position, L.target.position).normalize(); ATMO.lightCol.value.copy(L.color).multiplyScalar(L.intensity); }
    if (F?.shadow?.map) { ATMO.tShadow.value = F.shadow.map.texture; ATMO.shadowMat.value.copy(F.shadow.matrix); }
    ATMO.tDiffuse.value = readBuffer.texture; ATMO.tDepth.value = readBuffer.depthTexture; ATMO.texel.value.set(1 / readBuffer.width, 1 / readBuffer.height); ATMO.aspect.value = readBuffer.width / readBuffer.height;
    this.eye?.look(renderer, ATMO.glare.value > 0.001 ? 1 : 0);
    const size = (t, w, h) => { if (t.width === w && t.height === h) return false; t.setSize(w, h); return true; };
    // the woods' haze first, at half resolution, when there is any; then blended with the frames before
    if (ATMO.woodK.value > 0.0001) {
      const w = Math.max(1, Math.ceil(readBuffer.width / 2)), h = Math.max(1, Math.ceil(readBuffer.height / 2));
      if (size(this.hazeRT, w, h) | size(this.hist[0], w, h) | size(this.hist[1], w, h)) this.histOK = false;
      ATMO.hTexel.value.set(1 / w, 1 / h); renderer.setRenderTarget(this.hazeRT); this.hazeQuad.render(renderer);
      ATMO.tHazeNew.value = this.hazeRT.texture; ATMO.tHazeOld.value = this.hist[this.hi].texture; ATMO.histOK.value = this.histOK ? 1 : 0;
      this.hi = 1 - this.hi; renderer.setRenderTarget(this.hist[this.hi]); this.resolveQuad.render(renderer);
      ATMO.tHaze.value = this.hist[this.hi].texture; this.histOK = true;
    } else this.histOK = false;
    // the shafts of sun, at a quarter of the resolution: the sky round the sun, then three blurs outward from it
    if (ATMO.shaftK.value > 0.001) {
      const q = AQ.shaftsHalf ? 2 : 4, w = Math.max(1, Math.ceil(readBuffer.width / q)), h = Math.max(1, Math.ceil(readBuffer.height / q)), [a, b] = this.sh;
      size(a, w, h); size(b, w, h); ATMO.qTexel.value.set(1 / w, 1 / h);
      renderer.setRenderTarget(a); this.maskQuad.render(renderer);
      for (const [src, dst, r] of [[a, b, 0.05], [b, a, 0.15], [a, b, 0.4]]) { ATMO.tIn.value = src.texture; ATMO.shRad.value = r; renderer.setRenderTarget(dst); this.blurQuad.render(renderer); }
      ATMO.tShafts.value = b.texture;
    }
    // the shade in corners, at half resolution, then blurred over its turning pattern
    if (ATMO.ao.value > 0.5) {
      const q = AQ.aoFull ? 1 : 2, w = Math.max(1, Math.ceil(readBuffer.width / q)), h = Math.max(1, Math.ceil(readBuffer.height / q)), [a, b] = this.aoRT;
      size(a, w, h); size(b, w, h); ATMO.aoTexel.value.set(1 / w, 1 / h);
      renderer.setRenderTarget(a); this.aoQuad.render(renderer); ATMO.tIn.value = a.texture; renderer.setRenderTarget(b); this.aoBlurQuad.render(renderer); ATMO.tAO.value = b.texture;
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); if (this.clear) renderer.clear();
    this.fsQuad.render(renderer);
  }
  dispose() {
    this.material.dispose(); this.fsQuad.dispose();
    for (const q of [this.hazeQuad, this.resolveQuad, this.maskQuad, this.blurQuad, this.aoQuad, this.aoBlurQuad]) { q.material.dispose(); q.dispose(); }
    for (const t of [this.hazeRT, ...this.hist, ...this.sh, ...this.aoRT]) t.dispose();
  }
}

// Per frame: where the camera and the sun are, and how much mist, haze and light there is
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _vp = new THREE.Matrix4();
// The look for the place and the hour: warm and golden in the meadows, cool and green in the forest and under the giants
// (its shadows a green teal, as Valheim's Black Forest), amber at sunrise and sunset; by night almost untouched, a
// little less colour as the eye sees by moonlight: the night's darkness and its silver-blue are the moon's light
// (sky.js), not a tint laid over the picture (the reviewer, 16 Nov)
const G = { pedias: [1.04, 1.0, 0.93, 1.08, [0.02, 0.0, -0.02]], yleos: [0.94, 1.01, 0.98, 0.93, [-0.03, 0.02, 0.025]], dusk: [1.1, 0.975, 0.86, 1.12, [0.024, -0.004, -0.012]], night: [0.98, 1.0, 1.02, 0.86, [0.0, 0.0, 0.0]], giant: [0.92, 1.03, 0.94, 0.94, [-0.03, 0.02, 0.0]] };
// Under a grey sky and in the rain the colour drains, the picture cools and dims a little and the blacks lift (the review
// of 20 Nov: a downpour left the meadow sunny lime): laid over the place's and the hour's look by how overcast it is
const LEAFY = new THREE.Color(0.9, 1.0, 0.82);
const WET_G = [0.9, 0.94, 0.99, 0.72, [0.25, 0.3, 0.38]];
const STORM_G = [0.74, 0.8, 0.88, 0.56, [0.12, 0.16, 0.22]];   // (a downpour or a thunderstorm by day: sombre, the greens gone to moss, the darks left dark; the user, 22 Dec, of the weather)
const _t = new THREE.Color(), _sh = new THREE.Vector3();
const OLIVE = 0.55;   // (the meadows' greens towards olive; the woods keep most of theirs)
const CONTRAST = 0.3;   // (the contrast the grade adds as the colour goes: at none, the luminance's exponent this much over one, by day)
function grade(o) {
  ATMO.gContrast.value = CONTRAST * (1 - o.night) * (1 - 0.5 * o.overcast);
  const w = { pedias: o.wp * (1 - o.dusk) * (1 - o.night), yleos: o.wy * (1 - o.dusk) * (1 - o.night), dusk: o.dusk * (1 - o.night), night: o.night, giant: o.giant * 1.2 }; let tot = 0;
  _t.setRGB(0, 0, 0); _sh.set(0, 0, 0); let sat = 0;
  for (const k in w) { const g = G[k], a = w[k]; if (a <= 0) continue; tot += a; _t.r += g[0] * a; _t.g += g[1] * a; _t.b += g[2] * a; sat += g[3] * a; _sh.x += g[4][0] * a; _sh.y += g[4][1] * a; _sh.z += g[4][2] * a; }
  tot = Math.max(tot, 1e-3); ATMO.gTint.value.setRGB(_t.r / tot, _t.g / tot, _t.b / tot); ATMO.gSat.value = sat / tot; ATMO.gShadow.value.setRGB(_sh.x / tot, _sh.y / tot, _sh.z / tot);
  const k = sstep(0.3, 0.95, o.overcast) * (1 - 0.6 * o.night), [r, g, b, sw, sh] = WET_G;
  if (k > 0) { ATMO.gTint.value.lerp(_t.setRGB(r, g, b), k); ATMO.gSat.value += (sw - ATMO.gSat.value) * k; ATMO.gShadow.value.lerp(_t.setRGB(...sh), k); }
  const st = sstep(0.78, 0.97, o.overcast) * (1 - o.night) * (1 - (o.inside || 0)); if (st > 0) { ATMO.gTint.value.lerp(_t.setRGB(STORM_G[0], STORM_G[1], STORM_G[2]), st); ATMO.gSat.value += (STORM_G[3] - ATMO.gSat.value) * st; ATMO.gShadow.value.lerp(_t.setRGB(...STORM_G[4]), st); }
  for (const [L, a] of moods()) { ATMO.gTint.value.lerp(_t.setRGB(...L.tint), a); ATMO.gSat.value += (L.sat - ATMO.gSat.value) * a; ATMO.gShadow.value.lerp(_t.setRGB(...L.shadow), a); ATMO.gContrast.value += (L.contrast - ATMO.gContrast.value) * a; }   // (the Chimera's fight: mood.js)
  ATMO.gOlive.value = OLIVE * (1 - 0.7 * Math.min(1, o.wy + o.giant)) * (1 - 0.5 * o.dusk) * (1 - o.night) * (1 - 0.6 * o.overcast);
  const H = GRADE.hold; if (H) { ATMO.gTint.value.setRGB(...H.tint); ATMO.gSat.value = H.sat; ATMO.gShadow.value.setRGB(...H.shadow); ATMO.gContrast.value = H.contrast; }
}
// A look held whatever the place and the hour (the title on the summit, ui/summit.js): { tint: [r, g, b], sat, shadow:
// [r, g, b] added in the shade, contrast }
export const GRADE = { hold: null };
// the distance blur held to a range of one's own (near, far in metres, amt its strength; the title's summit), else the fog's
export const BLUR = { hold: null };
// How strong the light in the air is (kept together here, so they can be weighed against each other): the woods' air,
// per metre at the ground in a full wood, by day and by night; how much sun and moonlight it scatters; how much of the
// sky's light round it (by night a moonlit blue haze among the trunks, so a wood reads by night as Valheim's do, gone
// under cloud, dimmer since the night was darkened, 23 Nov); and the shafts of sun
// The ground mist's numbers: per metre at the ground, by the hour's mist, in the woods, and with a low sun; its height (m); how much of the
// sun and of the moon it throws back, and of the sky's light round it by day and by night; and how strong a fire's glow is
export const GM = { hour: 0.02, woods: 0.006, low: 0.004, h: 2.6, lit: 0.5, litNight: 0.4, amb: 0.5, ambNight: 0.6, fire: 0.0009 };
export const AIR = { ap: 0.00025, apSun: 0.005, apFog: 0.6, woodDay: 0.004, woodNight: 0.009, lit: 0.25, litNight: 0.1, amb: 0.15, ambNight: 0.65, shafts: 1.2, ao: 0.8, woodsDark: 0.3 };
const clamp01 = (x) => Math.max(0, Math.min(1, x)), sstep = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// how much of the aerial perspective there is for the sun's height: less with a low sun, when the warm haze already fills
// the distance and a blue veil over it greyed the gold (main.js pushes the scene's fog back by the same share)
export const apShare = (sunY) => 0.15 + 0.85 * sstep(0.06, 0.35, sunY);
export function updateAtmosphere(camera, o) {
  MOOD.place = lairAir(camera.position.x, camera.position.z) * (1 - 0.6 * o.night); MOOD.dead = deadAir(camera.position.x, camera.position.z) * (1 - 0.35 * o.night) * (1 - (o.inside || 0)); MOOD.maze = o.inside || 0; ATMO.deadRed.value = deadAir(camera.position.x, camera.position.z); grade(o); ATMO.night.value = o.night;
  ATMO.cloudOff.value.x += o.dt * (3 + o.overcast * 9); ATMO.cloudOff.value.y += o.dt * 1.2;
  ATMO.cloudCover.value = 0.5 - o.overcast * 0.25; ATMO.cloudK.value = 0.28 * o.day * clamp01((o.sunDir.y - 0.05) / 0.2) * (1 - o.overcast * 0.7);
  ATMO.camNF.value.set(camera.near, camera.far);
  ATMO.dCap.value = depthAt(camera, FAR_CAP(camera.far)); ATMO.farFade.value.set(camera.far * 0.45, camera.far * 0.9);
  // (the camera as it will be drawn this frame: its world matrix is otherwise only brought up to date as the scene renders)
  camera.updateMatrixWorld();
  ATMO.prevVP.value.copy(_vp); _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); ATMO.viewProj.value.copy(_vp);
  ATMO.projInv.value.copy(camera.projectionMatrixInverse); ATMO.camWorld.value.copy(camera.matrixWorld); ATMO.camPos.value.copy(camera.position);
  if (!o.still) ATMO.frame.value = (ATMO.frame.value + 1) % 64;
  ATMO.sunDir.value.copy(o.sunDir).normalize();
  ATMO.sunCol.value.copy(o.sunCol).multiplyScalar(o.sunK);
  ATMO.mistCol.value.copy(o.fogCol).lerp(o.sunCol, 0.15 * o.day).multiplyScalar(0.9 + 0.3 * o.day);
  const B = BLUR.hold; ATMO.blurAmt.value = B ? B.amt : 1;
  if (B) { ATMO.blurNear.value = B.near; ATMO.blurFar.value = B.far; }   // (the title's depth of field: all past the hero's crag a little soft)
  else if (o.fogFar) { ATMO.blurFar.value = o.fogFar * 0.85; ATMO.blurNear.value = o.fogFar * 0.4; }   // (with the fog: high up, where it clears, the blur moves out too)
  // (a fog you see a few tens of metres in hides the land past it from the cloud shadows, the shade and the mist too)
  if (o.fogNear !== undefined) ATMO.fogHide.value.set(o.fogNear, o.fogFar, 1 - sstep(60, 200, o.fogFar));
  if (o.player) ATMO.mzC.value.set(o.player.x, o.player.z);
  if (o.mistTop !== undefined) ATMO.mzTop.value = o.mistTop;
  // (the sky's colours as the dome is painted: in a thick fog the fog's own, as fogSky has greyed the dome)
  ATMO.mzCol.value.copy(SKY_COL.hor); ATMO.mzColUp.value.copy(SKY_COL.top); ATMO.mzSun.value.copy(o.sunCol).multiplyScalar(0.3 * o.sunK * o.day * (1 - o.overcast) * (1 - ATMO.fogHide.value.z));
  ATMO.mistAmt.value = o.mist * (1 - ATMO.lowSky.value * 0.8); ATMO.mistBase.value = o.ground - 6; ATMO.mistDen.value = o.mistDen;   // (in a deep fog the low fog is the air: the valley mist would pale the crowns too)
  ATMO.hazeCol.value.copy(o.sunCol).multiplyScalar(0.35 * o.sunK); ATMO.hazeAmt.value = (0.25 + o.dusk * 0.9) * o.day;
  ATMO.apK.value = AIR.ap * apShare(o.sunDir.y);
  ATMO.apSun.value.copy(o.sunCol).multiplyScalar(AIR.apSun * o.sunK * o.day * (1 - o.overcast));
  // the woods' air: thin by day, a little thicker with the sun low, thicker in rain or fog; by night thinner still and
  // only faintly lit by the moon. Lit only from the sky round it, it takes the fog's colour, a little warmed by the sun by
  // day, a dim blue by night.
  const low = 1 - sstep(0.15, 0.6, o.sunDir.y), wet = o.wetAir || 0;
  ATMO.woodK.value = (AIR.woodDay * (1 + 0.4 * low) * o.day + AIR.woodNight * o.night) * (1 + wet * 0.8) * (1 - 0.85 * ATMO.fogHide.value.z) * (1 - 0.7 * ATMO.lowSky.value);   // (in a thick fog the fog itself is the air: its haze would show the hidden trunks)
  ATMO.woodLit.value = AIR.lit * o.day + AIR.litNight * o.night;
  // the ground mist: thick at first light and in a fog, thinner at dusk and by night, a little under the trees at any hour; blown
  // by the wind; none in the Dead Lands (whose air is ash) nor in a fog that is the whole air already, and less in the rain
  const thick = (o.mist * GM.hour + o.wy * GM.woods + low * o.day * GM.low) * (1 - 0.75 * ATMO.fogHide.value.z) * (1 - 0.85 * ATMO.lowSky.value) * (1 - 0.5 * o.overcast * (1 - o.mist)) * (1 - deadAir(camera.position.x, camera.position.z)) * (1 - (o.inside || 0));
  ATMO.gmK.value = thick; ATMO.gmH.value = GM.h * (1 + 0.5 * o.mist); ATMO.gmLit.value = GM.lit * o.day + GM.litNight * o.night;
  ATMO.gmAmb.value.copy(o.fogCol).lerp(o.sunCol, 0.12 * o.day).multiplyScalar(GM.amb * o.day + GM.ambNight * o.night);
  if (!o.still && o.wind) { ATMO.gmOff.value.x += o.wind.x * o.dt; ATMO.gmOff.value.y += o.wind.y * o.dt; }
  // the fires' glow: by how dark it is and how much there is in the air to show it, each fading with distance as a fog hides it
  const air = (GM.fire + 1.6 * GM.fire * Math.min(1, o.mist + (o.wetAir || 0))) * (0.12 + 0.88 * Math.max(o.night, o.dusk * 0.6, o.overcast * 0.3)), far = Math.min(75, (o.fogFar || 1e3) * 1.2);
  for (let i = 0; i < FIRES_LIT; i++) { const L = o.fires?.[i], c = ATMO.uFireC.value[i]; if (!L || L.intensity <= 0) { c.setRGB(0, 0, 0); continue; }
    ATMO.uFire.value[i].set(L.position.x, L.position.y, L.position.z, Math.min(L.distance || 18, 12)); c.copy(L.color).multiplyScalar(Math.min(L.intensity, 60) * air * (1 - sstep(far * 0.5, far, L.position.distanceTo(camera.position)))); }
  ATMO.woodAmb.value.copy(o.fogCol).lerp(o.sunCol, 0.3 * o.day + 0.6 * o.night).multiplyScalar(AIR.amb * o.day + AIR.ambNight * o.night * (1 - o.overcast * 0.85));
  ATMO.woodAmb.value.multiply(_t.setRGB(0.72, 0.88, 1.2).lerp(LEAFY, o.day));   // (by night the moon's blue; by day the light under the leaves is green: the meadow's blue air over brown trunks made them lilac)
  ATMO.deadOut.value = 1 - (o.inside || 0); ATMO.deadSky.value = Math.max(deadAir(camera.position.x, camera.position.z), 0.9 * MOOD.place) * ATMO.deadOut.value;   // (and over the Chimera's lair, its smoke)
  ATMO.fleckK.value = o.day * (1 - o.overcast * 0.85);
  // the shade in corners: a little stronger by night (Valheim's grows towards night), when there's no sun to soften it;
  // the far woods' floor kept in shade by day, less under cloud
  ATMO.aoK.value = AIR.ao * (1 + 0.25 * o.night); ATMO.aoProj.value = camera.projectionMatrix.elements[5] * 0.5;
  ATMO.woodsDark.value = AIR.woodsDark * o.day * (1 - o.overcast * 0.6);
  // the sun on the screen, and how strong its shafts are: the sun up and not behind cloud, strongest low; and how near the
  // view looks towards it, eased so they fade as the sun leaves the screen rather than stopping at its edge (looking
  // across a high sun some still stream down from the gaps overhead)
  camera.getWorldDirection(_f); const ahead = _f.dot(ATMO.sunDir.value);
  _v.copy(camera.position).addScaledVector(ATMO.sunDir.value, 1000).project(camera);
  ATMO.sunUV.value.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5);
  ATMO.shaftK.value = ahead < 0.02 ? 0 : AIR.shafts * sstep(0.0, 0.8, ahead) * (1 - 0.5 * sstep(0.15, 0.8, o.sunDir.y)) * clamp01((o.sunDir.y + 0.02) / 0.12) * o.day * (1 - o.overcast) * (o.rays ?? 1) * ATMO.rays.value;
  ATMO.glare.value = sstep(0.5, 0.96, ahead) * clamp01((o.sunDir.y + 0.03) / 0.1) * o.day * (1 - Math.min(1, o.overcast * 1.4)) * (o.rays ?? 1) * (1 - ATMO.fogHide.value.z) * ATMO.rays.value;
  FOCUS.dt = o.dt; FOCUS.still = !!o.still; FOCUS.hero.copy(o.player);
}
