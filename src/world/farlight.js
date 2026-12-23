// The land's light from afar (docs/plans/far-view.md, phase 1): two maps of the whole island drawn on the card from the
// world's height texture (the water's, water.js setHeightTexture) and the woods texture (atmosphere.js).
//   The land's shadow: for each 3.5 m of the island, the height below which the sun (or the moon) can't reach it, the hills
//   and the woods' crowns between it and the light standing higher than the light's own drop over the distance. The land
//   casts into no shadow map, so this is the only way a mountain shades what lies behind it: Olympos's shadow across the
//   island at dusk, a ridge's over its valley, a far wood's over the meadow beside it. Every lit material looks it up once
//   (core.js terrSun). Drawn again as the light moves on, each time a few tenths of a degree, the newest two kept and
//   blended by how far the light has gone from the one to the next, so the shadows creep rather than step.
//   The far ground's facing: the land's normal from the same heights (4 m), which lights the far terrain in place of
//   its coarse patches' own (16 to 32 m between their corners a kilometre off), so Olympos keeps its ribs and gullies
//   and the far ridges their folds. Drawn once.
// Nothing here depends on where the player stands: the maps are fixed in the world.
import * as THREE from 'three';
import { FullScreenQuad } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { renderer, TERRAIN_SUN } from '../render/core.js';
import { ATMO } from '../render/atmosphere.js';
import { ULTRA } from '../render/quality.js';
import { VEG_U } from './vegetation.js';

const EXT = TERRAIN_SUN.p[1];   // (the shadow map's width, metres, centred on the island, its coasts included: 3.5 m a texel)
const CANOPY = 11;              // (how high the woods' crowns stand as casters: a little under the trees' own, so the tops of the crowns stay lit)
const STEP = 0.3 * Math.PI / 180, SNAP = STEP * 4;   // (drawn again every STEP the light moves; a jump of more than SNAP, a new hour, draws both at once)
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const U = { uH: { value: null }, uHExt: { value: 4096 }, uWoods: ATMO.tWoods, uWoodsExt: ATMO.woodsExt, uPrev: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTex: { value: new THREE.Vector2(1 / 1024, 1 / 1024) } };
// the shadow's heights: from each texel towards the light, 64 looks spread wider the further out (the last
// 2.4 km off), stopping once the light has climbed past anything the island could raise; the older bake's two
// heights moved into r and g as the new one is written to b and a (the first look 6 m off, and the heights a metre
// lower, so the ground's own small bumps in the height texture don't shade it)
const SHADOW_FRAG = `uniform sampler2D uH, uWoods, uPrev; uniform float uHExt, uWoodsExt; uniform vec3 uSun; varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * ${EXT.toFixed(1)}, d = normalize(uSun.xz + 1e-6); float tanE = uSun.y / max(length(uSun.xz), 1e-4), land = -1e4, wood = -1e4;
    for (int i = 0; i < 64; i++) { float t = 6.0 + float(i * i) * 0.6, drop = t * tanE; if (drop > 650.0) break;
      vec2 q = p + d * t; float h = texture2D(uH, q / uHExt + 0.5).r; land = max(land, h - drop); wood = max(wood, h + texture2D(uWoods, q / uWoodsExt + 0.5).r * ${CANOPY.toFixed(1)} - drop); }
    vec4 o = texture2D(uPrev, vUv); gl_FragColor = vec4(o.b, o.a, land - 1.0, wood - 1.0);
  }`;
// the facing: a 3×3 Sobel over the heights (4 m apart), so it is smooth over the texture's own steps; x and z kept
const NORMAL_FRAG = `uniform sampler2D uH; uniform float uHExt; uniform vec2 uTex; varying vec2 vUv;
  float h(float x, float y) { return texture2D(uH, vUv + vec2(x, y) * uTex).r; }
  void main() {
    float gx = (h(1.0, -1.0) + 2.0 * h(1.0, 0.0) + h(1.0, 1.0)) - (h(-1.0, -1.0) + 2.0 * h(-1.0, 0.0) + h(-1.0, 1.0));
    float gz = (h(-1.0, 1.0) + 2.0 * h(0.0, 1.0) + h(1.0, 1.0)) - (h(-1.0, -1.0) + 2.0 * h(0.0, -1.0) + h(1.0, -1.0));
    vec3 n = normalize(vec3(-gx, 8.0 * uHExt * uTex.x, -gz)); gl_FragColor = vec4(n.xz * 0.5 + 0.5, 0.0, 1.0);
  }`;
const shadowQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: SHADOW_FRAG, depthTest: false, depthWrite: false }));
const normalQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: NORMAL_FRAG, depthTest: false, depthWrite: false }));
const tmp = TERRAIN_SUN.rt.clone();   // (the bake is written here, reading the map's last state, then copied back: a target can't be read while drawn into)
export const FAR_N = { tex: new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), ext: { value: 4096 }, on: { value: 0 }, vary: { value: 1 } };
FAR_N.tex.texture.name = 'farNormals';

const last = new THREE.Vector3(), prev = new THREE.Vector3(); let ready = false, woodsSeen = null;
// The height texture has come (main.js): the facing is drawn once, and the shadow from the next update on
export function setFarHeights(tex, extent) {
  U.uH.value = tex; U.uHExt.value = extent; FAR_N.ext.value = extent; U.uTex.value.set(1 / tex.image.width, 1 / tex.image.height);
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(FAR_N.tex); normalQuad.render(renderer); renderer.setRenderTarget(rt);
  FAR_N.on.value = 1; ready = true; last.set(0, -2, 0);
}
function bake(dir) {
  U.uSun.value.copy(dir); U.uPrev.value = TERRAIN_SUN.rt.texture;
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(tmp); shadowQuad.render(renderer);
  copy(); renderer.setRenderTarget(rt);
}
// (tmp copied into the map: one blit)
function copy() {
  const gl = renderer.getContext(), from = renderer.properties.get(tmp).__webglFramebuffer; renderer.setRenderTarget(TERRAIN_SUN.rt);
  const to = renderer.properties.get(TERRAIN_SUN.rt).__webglFramebuffer, s = TERRAIN_SUN.rt.width;
  renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
  gl.blitFramebuffer(0, 0, s, s, 0, 0, s, s, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
// Each frame (main.js): where the light comes from (sky.js lightDir). Drawn again once it has moved STEP from the last
// bake; between bakes the two are blended by how far it has moved since (so the shadow lags a bake behind, moving smoothly).
export function updateFarLight(dir) {
  if (!ready || !CAPS_OK) return;
  if (ATMO.tWoods.value !== woodsSeen) { woodsSeen = ATMO.tWoods.value; last.set(0, -2, 0); }   // (the woods texture came: the crowns cast too, drawn afresh)
  const moved = dir.angleTo(last);
  if (moved > SNAP) { bake(dir); bake(dir); prev.copy(dir); last.copy(dir); }
  else if (moved >= STEP) { prev.copy(last); bake(dir); last.copy(dir); }
  const span = prev.angleTo(last); TERRAIN_SUN.p[0] = span > 1e-6 ? Math.min(1, dir.angleTo(prev) / span) : 1; TERRAIN_SUN.p[2] = 1;
}
const CAPS_OK = TERRAIN_SUN.rt.texture.type === THREE.HalfFloatType;   // (8-bit buffers can't hold heights: no land shadow there)

// The far ground (main.js, on the terrain's material, after terrain.js rockGround, whose world position vRockP, biome
// weights vBio and textures it reads):
//   lit by the land's facing rather than its patches' own, faded in from where the patches' corners are 4 m apart (about
//   100 m out; on Ultra, whose patches stay fine further, 160 m), before rockGround's relief tilts the normal;
//   and past where the trees end (the impostors shrink away over the last fifth of vegetation.js's uFarR round the
//   player: 600 m on High, 1.4 km on Ultra, further out from high up), the woods painted onto it as a canopy (phase 2):
//   the ground raised to about two-thirds of the trees' height as the impostors shrink, so the far woods keep their bulk
//   and a wooded ridge its height, and coloured as crowns in clumps the size of the trees' own, the meadows' broadleaf
//   woods lighter than the forest's conifers, darker in the gaps. From the woods texture, the same density the trees are
//   laid out by, so the painted woods lie where the real ones stand when you come nearer.
const FN0 = ULTRA ? 160 : 100, FN1 = ULTRA ? 280 : 180, CANOPY_H = 12;
export function farGround(mat) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r);
    Object.assign(sh.uniforms, { uFarN: { value: FAR_N.tex.texture }, uFarNExt: FAR_N.ext, uFarNOn: FAR_N.on, uWoods: ATMO.tWoods, uWoodsExt: ATMO.woodsExt, uVegC: VEG_U.uVegC, uFarR: VEG_U.uFarR, uFarH: U.uH, uFarHExt: U.uHExt, uFarVary: FAR_N.vary });
    sh.vertexShader = 'uniform sampler2D uWoods; uniform float uWoodsExt, uFarR; uniform vec2 uVegC; varying float vCanopy;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vCanopy = smoothstep(0.25, 0.6, texture2D(uWoods, wp.xz / uWoodsExt + 0.5).r) * smoothstep(uFarR * 0.78, uFarR * 0.98, distance(wp.xz, uVegC));
        transformed.y += vCanopy * ${CANOPY_H}.0; }
      #include <project_vertex>`);
    sh.fragmentShader = 'uniform sampler2D uFarN, uFarH; uniform float uFarNExt, uFarNOn, uFarHExt, uFarVary; varying float vCanopy;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
      if (vCanopy > 0.001) {   // (the far woods' crowns: clumps some 7 m across from the floor texture's moss noise, groves' tones from the rock's broad one)
        float cb = texture2D(uFloorTex, tP.xz / 41.0).g * 0.65 + texture2D(uFloorTex, tP.xz / 17.0 + 0.3).g * 0.35, cl = texture2D(uRockTex, tP.xz / 157.0).a;   // (tP: the far texel's middle, farmap.js)
        vec3 cc = mix(vec3(0.09, 0.14, 0.045), vec3(0.045, 0.08, 0.04), smoothstep(0.2, 0.7, vBio.x)) * (0.75 + cl * 0.5) * mix(0.45, 1.15, smoothstep(0.35, 0.75, cb));
        diffuseColor.rgb = mix(diffuseColor.rgb, cc, vCanopy); }
      { float km = smoothstep(${FN0}.0, ${FN1}.0, length(vViewPosition)) * uFarNOn * uFarVary * (1.0 - vRock) * (1.0 - vCanopy) * (1.0 - vBio.z)
          * (1.0 - 0.75 * smoothstep(140.0, 260.0, vRockP.y)) * (1.0 - smoothstep(0.3, 0.45, diffuseColor.b));   // (little of it on Olympos's turf, and none on its snow, which lay mint green in the gullies)
        if (km > 0.0) {   // (the far ground's broad variation, past the grass: fields darker and lighter, greener and darker in the hollows, drier on the crests)
          vec2 hp = tP.xz / uFarHExt + 0.5; float d = 28.0 / uFarHExt, h0 = texture2D(uFarH, hp).r;
          float hl = (texture2D(uFarH, hp + vec2(d, 0.0)).r + texture2D(uFarH, hp - vec2(d, 0.0)).r + texture2D(uFarH, hp + vec2(0.0, d)).r + texture2D(uFarH, hp - vec2(0.0, d)).r) * 0.25 - h0;
          float hol = clamp(hl / 1.5, -1.0, 1.0), b = (texture2D(uRockTex, tP.xz / 211.0).a - 0.5) * 0.8 + (texture2D(uFloorTex, tP.xz / 97.0 + 0.6).g - 0.5) * 0.6;
          vec3 c = diffuseColor.rgb * (1.0 + b * 0.8);
          c *= mix(vec3(1.0), vec3(0.72, 0.95, 0.7), max(hol, 0.0)) * mix(vec3(1.0), vec3(1.2, 1.08, 0.76), max(-hol, 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, c, km); } }
      #include <roughnessmap_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float k = max(smoothstep(${FN0}.0, ${FN1}.0, length(vViewPosition)), fxK) * uFarNOn;   // (a far texel all of it, read at its middle: lit as one)
        if (k > 0.0) { vec2 fn = texture2D(uFarN, tP.xz / uFarNExt + 0.5).rg * 2.0 - 1.0; vec3 nw = vec3(fn.x, sqrt(max(0.0, 1.0 - dot(fn, fn))), fn.y);
          normal = normalize(mix(normal, (viewMatrix * vec4(nw, 0.0)).xyz, k)); } }`);
  };
}
