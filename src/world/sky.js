// Sky and time of day. One in-game day lasts 32 real minutes: 24 of daylight and 8 of night (the GDD's cycle).
// The dome shader paints the day gradient and sun, and at night a starfield with the Milky Way, a cratered moon
// and, on some nights, aurora curtains, all hidden as the sky clouds over. A physical-sky copy lights reflections. The
// clouds themselves are in clouds.js.
import * as THREE from 'three';
import { Sky } from '../../vendor/three/jsm/objects/Sky.js';
import { scene, camera, renderer, sun, hemi, CONTEXT } from '../render/core.js';
import { clamp, lerp } from '../util/math.js';
import { SKY_COL, SKY_HORIZON } from '../render/atmosphere.js';
import { CAPS } from '../render/caps.js';

export const DAY_SECONDS = 32 * 60, DAY_FRACTION = 24 / 32;
// The night's light (the reviewer, 16 Nov; Valheim's nights: deep blue-black, a silver moon, the land read by its cool
// light): the moon's strength and colour as the key light; the sky's light by night (hemisphere: how strong, its colour
// from above and from the ground); the night air (the fog's and the sky's colour round the horizon, a shade lighter than
// the land, so hills and trees stand dark against it) and the dome's horizon; and the exposure (which tells only where the
// picture is drawn without the post passes: they leave the tone mapping out). The first cut of Patch 20 left the land
// black but for a pool round the hero, the sky's light a sixth of what it had been: a clear night now reads at about a
// tenth of the day's brightness in the meadows and the woods (a mean of 25 to 35 of 255 on screen), cloud shuts it out.
// The Greek reviewer (23 Nov) found that too bright: the moon's and the sky's light now little more than half, so a clear
// night reads about a third darker on screen (with the woods' night air, atmosphere.js AIR), the land still dark against
// the lighter air and the fires all the brighter for it
export const MOON = { k: 0.6, col: 0xb0bccf, sky: 3.0, skyCol: 0x40547e, ground: 0x2a3242, air: 0x142240, horizon: 0x2a3a5a, exposure: 0.62 };

export const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY_COL.top }, hor: { value: SKY_COL.hor },   // (the very colours the player's mist takes: atmosphere.js)
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff0c8) },
    night: { value: 0 }, uT: { value: 0 }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, aurora: { value: 0 }, dusk: { value: 0 }, glowCol: { value: new THREE.Color(0xff8a40) }, cover: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol, moonDir, glowCol; uniform float night, uT, aurora, dusk, cover; varying vec3 vDir;
    ${SKY_HORIZON}
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float stars(vec3 d, float scale, float thr){ vec2 uv = vec2(atan(d.z, d.x) * scale, asin(clamp(d.y, -1.0, 1.0)) * scale); vec2 id = floor(uv), f = fract(uv) - 0.5;
      float h = h21(id); if (h < thr) return 0.0; vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5; float r = length(f - o * 0.6);
      float tw = 0.65 + 0.35 * sin(uT * (1.5 + h * 4.0) + h * 60.0); return smoothstep(0.09, 0.0, r) * tw * (h - thr) / (1.0 - thr); }
    void main(){
      vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
      // (below the horizon, which only shows from high up, the sky as it is right at the horizon on that bearing: the sea
      // far off melts into the very same colour, water.js, so where it ends, at the far plane, no line shows. It was the
      // horizon's one flat colour fading in, and the sea's far edge showed as a band against it from the top of Olympos)
      if (d.y < 0.0) { gl_FragColor = vec4(skyHorizon(d, hor, sunDir, sunCol, glowCol, dusk, cover, night), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return; }
      vec3 c = mix(hor, top, pow(h, 0.55));
      float s = max(dot(d, normalize(sunDir)), 0.0);
      // (under a heavy sky (cover) no disc, only a faint brightening where the sun is; the stars and the moon go too)
      c += sunCol * (pow(s, 600.0) * 3.0 * (1.0 - cover) + pow(s, 12.0) * 0.25 * (1.0 - cover * 0.7)) * (1.0 - night);
      // dawn and dusk: a glow gathered about the sun low on the horizon; opposite, the pink Belt of Venus over the
      // blue of the earth's shadow
      if (dusk > 0.01) {
        vec2 hz = normalize(d.xz + 1e-5), sz = normalize(normalize(sunDir).xz + 1e-5); float toward = dot(hz, sz), low = pow(1.0 - h, 4.0);
        c += glowCol * dusk * (low * (0.22 + pow(max(toward, 0.0), 3.0) * 1.1) + pow(s, 8.0) * 0.5);
        float away = pow(max(-toward, 0.0), 2.0);
        c += vec3(0.6, 0.34, 0.44) * dusk * away * smoothstep(0.02, 0.12, d.y) * smoothstep(0.34, 0.1, d.y) * 0.4;
        c = mix(c, c * vec3(0.55, 0.62, 0.86), dusk * away * smoothstep(0.09, 0.0, d.y) * 0.5);
      }
      float sn = night * (1.0 - cover); if (sn > 0.01 && d.y > -0.05) {   // (sn: how much of the night sky shows through the cloud)
        float up = smoothstep(-0.02, 0.25, d.y);
        // Milky Way: a soft, mottled band across the sky with extra dense stars inside it
        vec3 N = normalize(vec3(0.35, 0.55, 0.76)); float band = exp(-pow(dot(d, N) / 0.2, 2.0));
        float neb = vn(d.xz * 9.0 + d.y * 4.0) * 0.6 + vn(d.xz * 23.0) * 0.4;
        c += vec3(0.55, 0.6, 0.85) * band * (0.08 + neb * 0.16) * sn * up;
        c -= vec3(0.03) * band * smoothstep(0.55, 0.8, vn(d.xz * 14.0)) * sn;                      // dust lanes
        float st = stars(d, 160.0, 0.93) * 1.2 + stars(d, 320.0, 0.955) * 0.8 + stars(d, 320.0, 0.9) * band * 1.2;
        c += vec3(0.95, 0.97, 1.0) * st * sn * up;
        // moon: disc with maria, a tight glow and a wide halo
        float m = dot(d, normalize(moonDir));
        vec3 md = normalize(moonDir), mt = normalize(cross(md, vec3(0.0, 1.0, 0.0))), mb = cross(mt, md); vec2 mp = vec2(dot(d, mt), dot(d, mb)) / 0.028;
        float disc = smoothstep(1.0, 0.96, length(mp)) * step(0.0, m);
        float maria = vn(mp * 2.2 + 4.0) * 0.6 + vn(mp * 5.0) * 0.4;
        c = mix(c, vec3(0.92, 0.93, 0.88) * (0.78 + maria * 0.3), disc * sn);
        c += vec3(0.55, 0.62, 0.8) * (pow(max(m, 0.0), 900.0) * 0.8 + pow(max(m, 0.0), 40.0) * 0.12) * sn;
        // aurora: layered curtains over the northern horizon (-z), green at the foot, violet at the top
        if (aurora > 0.01 && d.z < 0.2) {
          float az = atan(d.x, -d.z), alt = d.y;
          float curtain = 0.0;
          for (int i = 0; i < 3; i++) { float fi = float(i);
            float wave = sin(az * (3.0 + fi) + uT * (0.12 + fi * 0.05) + sin(az * 7.0 - uT * 0.2) * 0.6) * 0.06;
            float base = 0.07 + fi * 0.05 + wave, rays = 0.55 + 0.45 * vn(vec2(az * 40.0 + fi * 10.0, uT * 0.4));
            curtain += smoothstep(base, base + 0.02, alt) * smoothstep(base + 0.32, base + 0.05, alt) * rays * (1.0 - fi * 0.25); }
          float fade = smoothstep(0.2, -0.4, d.z) * smoothstep(1.3, 0.3, abs(az));
          vec3 ac = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(0.1, 0.4, alt));
          c += ac * curtain * fade * aurora * sn * 0.55;
        }
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
scene.add(skyDome);
const sky = new Sky(); sky.material.uniforms.turbidity.value = 1.8; sky.material.uniforms.rayleigh.value = 3.0;
sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.85;
const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), envSky = new Sky(); envSky.material = sky.material; envSky.scale.setScalar(1000); envScene.add(envSky);
let envRT = null, envRaw = null, envTimer = 0, envE = 9, envOv = 9, envK = 1, envKDone = -1;
// (three r163 on: a material's own envMapIntensity counts only with an envMap of its own; lit by scene.environment it takes
// scene.environmentIntensity, the same for all, so the ground, the marble and the maze's stone, all turned down to 0.3 to
// 0.5 of the sky's light, took the whole of it and came out pale. A material that asks for its own share is given the
// scene's own environment as its envMap, the same lasting texture and so the same program, and its share counts again)
Object.defineProperty(THREE.MeshStandardMaterial.prototype, 'envMap', { configurable: true, get() { return this._envMap ?? (this.envMapIntensity !== 1 && envRT ? envRT.texture : null); }, set(v) { this._envMap = v === envRT?.texture ? null : v; } });
// (three's bake makes a new 768 × 1024 target with a depth buffer of its own each time, and the one before was thrown
// away: 9 MB made and freed on the card every second or two as the sun moves. The first bake becomes the lasting copy
// below; every later one goes into one of two kept targets in turn, so the last bake can be read while the next is made)
// (three r187: the bake is a cube target, each mip level the sky seen rougher; _allocateTarget makes one)
const bakeOwn = pmrem._allocateTarget.bind(pmrem), bakes = []; let bakeN = 0;
pmrem._allocateTarget = () => { const n = bakeN++; return n === 0 ? bakeOwn() : (bakes[n & 1] ??= bakeOwn()); };
// Each bake is copied into one lasting target, texel for texel, so the scene's environment stays the same texture: a new
// one each time made every lit material in the world look its shader program up again on the next frame, a hitch every
// few seconds as the sun moved
// (the copy also scales it, k: how much of the sky's light reaches the land, less in the forest's shade; by night the
// sky itself goes dark. Three r160 has no scene.environmentIntensity. The last bake is kept, so a new k needs only the
// copy, not a bake)
// (and takes some of its colour out: three's physical sky is a deep saturated blue, and brown bark, marble and skin lit by
// it in the shade read lilac (the review of 20 Nov); in the woods, where the light comes down through the leaves, tinted
// green, tint)
// (three r187: copied face by face and level by level, as three's own bake draws it: a box round a cube camera, each
// pixel looking up the bake along its own direction)
const envCopyMat = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, lod: { value: 0 }, k: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } }, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  vertexShader: THREE.ShaderChunk.cube_vert,
  fragmentShader: 'varying vec3 vWorldDirection; uniform samplerCube src; uniform float lod, k; uniform vec3 tint; void main() { vec4 c = textureLod(src, normalize(vWorldDirection), lod); gl_FragColor = vec4(mix(vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722))), c.rgb, 0.55) * tint * k, c.a); }' });
const envCopyBox = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), envCopyMat), envCopyCam = new THREE.CubeCamera(1, 10, null);
const envCopy = { material: envCopyMat, render(r, target) { envCopyCam.renderTarget = target;
  for (let lod = 0; lod < target.texture.mipmaps.length; lod++) { const n = target.width >> lod; envCopyMat.uniforms.lod.value = lod; envCopyCam.activeMipmapLevel = lod; target.viewport.set(0, 0, n, n); envCopyCam.update(r, envCopyBox); }
  target.viewport.set(0, 0, target.width, target.height); } };
const WOODS_TINT = new THREE.Color(0.86, 1.0, 0.82);
// (and three's bake draws a background box with a material it makes and throws away each time, which took its shader
// program with it: compiled again at every bake, the worst hitch of a walk. A box like it, drawn once the same way and
// kept, holds that program. It must never be culled: drawn with the game's camera, which since Patch 22 starts at the hero
// rather than the origin, it fell out of view, was never drawn, and every bake linked the program afresh: a freeze each time)
const keepBg = Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false })), { frustumCulled: false }), keepRT = new THREE.WebGLRenderTarget(1, 1, { type: CAPS.floatTarget ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false });   // (8-bit where the card can't draw into half floats: render/caps.js)
function refreshEnvironment() {
  const fresh = pmrem.fromScene(envScene, 0.04);
  if (!envRT) { envRT = fresh; scene.environment = envRT.texture; const prev = renderer.getRenderTarget(); renderer.setRenderTarget(keepRT); renderer.render(keepBg, camera); renderer.setRenderTarget(prev); envRaw = pmrem.fromScene(envScene, 0.04); }
  else envRaw = fresh;   // (the one before is kept for the next bake but one, above)
  scaleEnvironment();
}
CONTEXT.restored.push(() => { if (envRT) refreshEnvironment(); });   // (a lost context took the sky's light with it)
function scaleEnvironment() {
  const prev = renderer.getRenderTarget(); envCopy.material.uniforms.src.value = envRaw.texture; envCopy.material.uniforms.k.value = envKDone = envK; envCopy.material.uniforms.tint.value.setRGB(1, 1, 1).lerp(WOODS_TINT, clamp((1 - envK) / 0.4, 0, 1));
  envCopy.render(renderer, envRT); renderer.setRenderTarget(prev);
}

// (the clouds are in clouds.js, which reads the lightning's flashes itself; these two stay empty, for lightning.js)
export const clouds = [], stormClouds = [];

// ---- Time of day. t in [0,1): daylight for the first 3/4 of the cycle, night for the last quarter.
export const sunDir = new THREE.Vector3(0, 1, 0), moonDir = new THREE.Vector3(0, 1, 0);
// (the island is the same every game: Olympos stands at about (350, -1020) and the storm-sealed marsh's middle at about
// (-830, 865), so the mountain-to-storm line points (-0.53, 0.85) in x, z. The sun rises square to it, on the left of
// someone facing the storm, and leans at noon towards the mountain)
const SUN_RISE = new THREE.Vector2(0.848, 0.53), SUN_LEAN = new THREE.Vector2(0.53, -0.848);
const skyDay = new THREE.Color(0xa9cfe8), skyDusk = new THREE.Color(0xf0a070), skyNight = new THREE.Color(0x09111f);   // (night: a deep blue-black, a shade over the land, so trees and hills stand dark against it)
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
export const LIGHT = { day: 1, dusk: 0, night: 0, elev: 1 };   // shared with water, weather, fog
export function isNight(t) { return t >= DAY_FRACTION; }
// elevation of the sun: 0 at sunrise, 1 at noon, 0 at sunset; through the night it only dips a little below the
// horizon, so dusk and dawn are long, slow twilights instead of a sudden drop into darkness
function sunElevation(t) { return t < DAY_FRACTION ? Math.sin(Math.PI * t / DAY_FRACTION) : -0.42 * Math.sin(Math.PI * (t - DAY_FRACTION) / (1 - DAY_FRACTION)); }
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const lightDir = new THREE.Vector3(0, 1, 0);   // where the shadows come from: the sun, handing over smoothly to the moon
// where the sun stands at the hour t (0..1), as updateSky puts it (structures.js lays the summit's ledge facing where it is
// at TITLE_HOUR)
export function sunAt(t, out = new THREE.Vector3()) {
  const e = sunElevation(t), az = (t < DAY_FRACTION ? t / DAY_FRACTION : 1 + (t - DAY_FRACTION) / (1 - DAY_FRACTION)) * Math.PI;
  return out.set(SUN_RISE.x * Math.cos(az) + SUN_LEAN.x * 0.2, Math.max(e, -0.3), SUN_RISE.y * Math.cos(az) + SUN_LEAN.y * 0.2).normalize();
}
// The sky's colour at the horizon looking along dir, as the dome paints it (its blue, the sun's glow and dusk's; no stars
// or moon): so a fog can melt into the sky where you look (the title on the summit, main.js)
export function horizonAt(dir, out) {
  const U = skyDome.material.uniforms, sd = U.sunDir.value, l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l, sl = Math.hypot(sd.x, sd.z) || 1;
  const s = Math.max(0, (dx * sd.x + dz * sd.z) / sd.length()), toward = (dx * sd.x + dz * sd.z) / sl, dusk = U.dusk.value, cover = U.cover.value, night = U.night.value;
  out.copy(U.hor.value).add(_c2.copy(U.sunCol.value).multiplyScalar((Math.pow(s, 600) * 3 * (1 - cover) + Math.pow(s, 12) * 0.25 * (1 - cover * 0.7)) * (1 - night)));
  if (dusk > 0.01) { out.add(_c2.copy(U.glowCol.value).multiplyScalar(dusk * (0.22 + Math.pow(Math.max(toward, 0), 3) * 1.1 + Math.pow(s, 8) * 0.5))); const away = Math.pow(Math.max(-toward, 0), 2); out.lerp(_c2.copy(out).multiply(_c3.setRGB(0.55, 0.62, 0.86)), dusk * away * 0.5); }
  return out;
}
const _c3 = new THREE.Color();
// The hour the title holds on the summit of Olympos (ui/summit.js): late, the sun low and gold over the sea, the hero on
// his ledge facing it (structures.js summitLedge)
export const TITLE_HOUR = 0.7;
export function updateSky(t, dt, time, overcast = 0, dark = 0) {
  const e = sunElevation(t), dayArc = t < DAY_FRACTION ? t / DAY_FRACTION : 1 + (t - DAY_FRACTION) / (1 - DAY_FRACTION);   // 0..1 across the day, 1..2 across the night
  const day = sstep(-0.14, 0.4, e), dusk = sstep(0.42, 0.04, Math.abs(e - 0.04)) * (t < DAY_FRACTION ? 1 : 0.75), night = sstep(0.02, -0.34, e);
  LIGHT.day = day; LIGHT.dusk = dusk; LIGHT.night = night; LIGHT.elev = e;
  // The sun crosses square to the line from Olympos to Zeus's storm (SUN_RISE), so it never sinks behind either: facing the
  // storm with the mountain at your back it rises on your left and sets on your right, leaning a little towards Olympos at
  // noon (SUN_LEAN); the moon goes the same way round, leaning towards the storm
  const mz = Math.cos((dayArc - 1) * Math.PI); sunAt(t, sunDir);
  moonDir.set(-SUN_RISE.x * mz - SUN_LEAN.x * 0.4, Math.max(0.3, night * 0.75 + 0.15), -SUN_RISE.y * mz - SUN_LEAN.y * 0.4).normalize();
  const swap = sstep(0.06, -0.12, e); LIGHT.moon = swap > 0.5; lightDir.copy(sunDir).lerp(moonDir, swap).normalize(); if (lightDir.y < 0.08) { lightDir.y = 0.08; lightDir.normalize(); }
  skyNight.setHex(MOON.air); const skyCol = _c1.copy(skyNight).lerp(skyDay, day).lerp(skyDusk, dusk * 0.55);
  scene.fog.color.copy(skyCol); scene.background = skyCol;
  // the light fades right down while the shadows hand over from the sun to the moon, so they never swing across the ground.
  // By night the moon is the light (the reviewer, 16 Nov: the night darker because the light goes, not from an effect):
  // dim, a cool silver white, the land read by it and its shadows; under cloud hardly any
  const shut = lerp(1 - overcast * 0.8, (1 - overcast * 0.95) ** 2, night);   // (by night cloud shuts out the moon and the sky's light alike, a thick cover almost all of it)
  sun.intensity = lerp(0.15 + day * 2.9, MOON.k, night) * shut * (1 - dark * 0.75) * (1 - 0.92 * 4 * swap * (1 - swap));
  sun.color.setHex(0xffe2b0).lerp(_c2.setHex(0xffa060), dusk * 0.85).lerp(_c2.setHex(0xff6a38), sstep(0.16, 0.0, e) * (t < DAY_FRACTION ? 0.7 : 0)).lerp(_c2.setHex(MOON.col), night);
  // morning mist: thick at first light, burning off through the morning; a little at dusk and through the night
  LIGHT.mist = (t < DAY_FRACTION ? sstep(0.17, 0.0, t) + sstep(0.62, 0.75, t) * 0.25 : 0.35 + sstep(0.85, 1, t) * 0.5) * (1 - overcast * 0.4);
  // the sky's own light: by night a cool blue from above, a dark one from the ground, so what the moon doesn't reach (the
  // floor of a wood) is dim but readable and a fire is the only warm light
  hemi.intensity = lerp(0.22 + day * 0.45, MOON.sky, night) * lerp(1 - overcast * 0.5, (1 - overcast * 0.95) ** 2, night) * (1 - dark * 0.45);
  // (the sky's light a paler blue and the ground's a warm earth rather than teal: the shade was blue to mauve)
  hemi.color.setHex(0xc6d8ea).lerp(_c2.setHex(MOON.skyCol), night); hemi.groundColor.setHex(0x4a4a32).lerp(_c2.setHex(MOON.ground), night);
  const U = skyDome.material.uniforms;
  U.top.value.copy(skyNight).lerp(_c2.setHex(0x3a78c8), day).lerp(_c2.setHex(0x6a6fae), dusk * 0.4);
  U.hor.value.setHex(MOON.horizon).lerp(_c2.setHex(0xb8dcf0), day).lerp(_c2.setHex(0xf2b27a), dusk * 0.7);
  U.sunDir.value.copy(sunDir); U.night.value = night; U.uT.value = time; U.moonDir.value.copy(moonDir); U.dusk.value = dusk * (1 - overcast * 0.8); U.cover.value = sstep(0.4, 0.9, overcast);
  U.sunCol.value.copy(sun.color).lerp(_c2.setHex(0xfff0c8), 0.4); U.glowCol.value.setHex(0xff8a40).lerp(_c2.setHex(0xff5a50), sstep(0.1, -0.05, e));
  skyDome.position.copy(camera.position);
  sky.material.uniforms.sunPosition.value.copy(sunDir);
  renderer.toneMappingExposure = lerp(MOON.exposure, 0.84, day) * (1 - overcast * 0.3) * (1 - dark * 0.25);
  // the sky's light for reflections and ambient, re-baked in small steps whenever the sun has moved (at most four times a
  // second), rather than a jump every two seconds that showed at dawn and dusk and when time runs fast
  // (and dimmed in the forest's shade: copied again at a new strength without a new bake)
  envK = 1 - dark * 0.55;
  envTimer -= dt; if (envTimer <= 0 && (Math.abs(e - envE) > 0.004 || Math.abs(overcast - envOv) > 0.03 || envTimer < -6)) { envTimer = 0.25; envE = e; envOv = overcast; refreshEnvironment(); }
  else if (envRaw && Math.abs(envK - envKDone) > 0.01) scaleEnvironment();
  return { day, dusk, night };
}
// How thick the fog is for hiding the sky: 0 for any rainy sky's mist, 1 once you see only a few tens of metres
export function fogThick() { const f = Math.min(1, Math.max(0, (1 - scene.fog.far / 1400 - 0.86) / 0.11)); return f * f * (3 - 2 * f); }
// In mist the sky melts into the fog: pull the dome's colours towards the fog colour by k (0..1)
export function fogSky(k) {
  // a thick fog (you see a few tens of metres) hides the sky altogether: the dome all fog, no clouds above it (they're
  // drawn without fog); a rainy sky's mist, much thinner, keeps them
  const thick = fogThick();
  if (k <= 0) return; const U = skyDome.material.uniforms;
  U.hor.value.lerp(scene.fog.color, k); U.top.value.lerp(scene.fog.color, k * (0.92 + 0.08 * thick));
}
