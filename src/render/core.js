// Renderer, scene, camera, lights and post-processing. A light base grade (saturation, warm push, teal shadows) lives
// inside tone mapping (AgX), so every material runs it for free; the grade for each place and hour is in the atmosphere pass.
import { FocusPass } from './focus.js';
import * as THREE from 'three';
import { EffectComposer } from '../../vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/three/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/three/jsm/postprocessing/OutputPass.js';
import { AtmospherePass, ATMO } from './atmosphere.js';
import { fitLens } from './lensdirt.js';
import { tileNoise, hash21, seeded } from '../util/math.js';
import { ULTRA } from './quality.js';
import { CAPS } from './caps.js';
import { patchIndoor } from './indoor.js';
import { patchBodies } from './bodyshade.js';
import { PXA_GLSL, PX_ART } from './pixel.js';
import { REFL_GLSL, PX_REFL, pxReflSize } from './pxrefl.js';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(mix(vec3(l), color, 1.12) * vec3(1.04, 1.0, 0.93) + (1.0 - smoothstep(0.0, 0.5, l)) * vec3(-0.012, 0.01, 0.03), 0.0);
    color = AgXToneMapping(color * 1.15);
    // (and after it a gentle S-curve about the middle grey, a tenth more contrast there with black and white left where
    // they are, as AgX's own 'punchy' look: three's plain AgX left the midtones flat and the distance grey; review, 20 Nov)
    vec3 g = clamp(pow(max(color, 0.0), vec3(1.0 / 2.2)), 0.0, 1.0); g = mix(g, g * g * (3.0 - 2.0 * g), 0.22); l = dot(g, vec3(0.2126, 0.7152, 0.0722));
    return pow(max(mix(vec3(l), g, 1.05), 0.0), vec3(2.2)); }`);   // (AgX: holds bright snow, marble and sky without burning out, and keeps the grass's depth)

export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 0.95; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);
CAPS.floatLinear = renderer.extensions.has('OES_texture_float_linear'); CAPS.floatTarget = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');   // (render/caps.js)
// On Ultra every mipmapped texture is filtered at the card's best (16× anisotropic on any desktop card), so the ground,
// bark, marble and roof tiles stay sharp to the horizon at a glancing angle. Set on the prototype, before anything is
// loaded, so each texture made anywhere takes it; three applies it only where it means something (mipmapped, linear).
if (ULTRA) { const top = renderer.capabilities.getMaxAnisotropy(); Object.defineProperty(THREE.Texture.prototype, 'anisotropy', { get: () => top, set() { /* (Ultra: always the best) */ }, configurable: true }); }

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9cc8e8, 380, 3200);
// what glows or drifts without writing depth (embers, beams, flames, smoke), drawn after the air and the storm rather than
// under them, against the scene's own depth: render/over.js
export const over = new THREE.Scene(); over.fog = scene.fog;
// The near plane: 0.15 m in play, where the camera can be pulled in against a wall or a trunk; 1 m on the title's summit
// (main.js), where nothing comes nearer than the hero, metres off, and the view runs out to the horizon. The depth buffer's
// steps far off grow with the square of the distance over the near plane's: at 3 km 3.6 m at 0.15 and half a metre at 1,
// so from the summit the cloud sea's billows and the ridges through it, near level with each other kilometres off, fought
// over which was in front and flickered along where they meet as the view swayed (the player, 1 Dec)
export const NEAR = { play: 0.15, title: 1 };
export const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, NEAR.play, 6000);

export const hemi = new THREE.HemisphereLight(0xbfdcff, 0x3f6a5a, 0.9); scene.add(hemi);
// The sun's shadows come in two cascades (docs/plans/shadows-plan.md): a sharp near one, SHADOW.nearR round a spot a
// little ahead of the player, and a coarse far one, SHADOW.farR round the player, so trees, rocks and buildings shade the
// land out into the mist. The far one is a second light that gives no light of its own, only its shadow map (one per light is
// what three draws); the lighting code below reads both maps for the sun and blends from one to the other. Each map
// is filtered over the same few centimetres of ground, widening where the caster stands high over the receiver (a
// crown's shade soft, a foot's sharp), so the hand-over doesn't show.
// (On Ultra, render/quality.js, both boxes are wider, the near one half as wide again and the far one out past the
// pushed-back mist, with maps twice the size: the near one sharper than High's, the far one as sharp over more than
// twice the ground; drawn again a little less often, as there is more in it.)
export const SHADOW = { nearR: ULTRA ? 48 : 32, farR: ULTRA ? 260 : 110, ahead: 0.35, depth: ULTRA ? 520 : 400, soft: 0.05, far: true, sky: 0.4,
  farStep: ULTRA ? 8 : 6, farTurn: 0.2,   // (the far map is drawn again only when you are this many metres from where it was drawn, or the sun has turned this many degrees)
  nightR: 20, nightFade: 14,  // (by moonlight trees cast only this near you, their shadows fading out by this far from the camera: faint, and cheap)
  night: false, farDirty: false };   // (farDirty: what casts into the far map has changed, vegetation.js: draw it again)
export const sun = new THREE.DirectionalLight(0xffdca0, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -SHADOW.nearR, right: SHADOW.nearR, top: SHADOW.nearR, bottom: -SHADOW.nearR, near: 1, far: SHADOW.depth });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
export const sunFar = new THREE.DirectionalLight(0x000000, 1);   // (its colour carries the share of sky light a shadow takes: setShadowSky)
sunFar.castShadow = true; sunFar.shadow.mapSize.set(2048, 2048);
Object.assign(sunFar.shadow.camera, { left: -SHADOW.farR, right: SHADOW.farR, top: SHADOW.farR, bottom: -SHADOW.farR, near: 1, far: SHADOW.depth });
sunFar.shadow.bias = -0.0006; sunFar.shadow.normalBias = 0.18;
scene.add(sunFar, sunFar.target);   // (after the sun, so it is always the second directional light the shaders see)
// each map's filter radius in its own texels, so both soften over the same width of ground (settings.js calls this
// again when the map sizes change)
export function shadowSoftness() {
  for (const [L, r] of [[sun, SHADOW.nearR], [sunFar, SHADOW.farR]]) L.shadow.radius = Math.max(0.75, SHADOW.soft * L.shadow.mapSize.x / (2 * r));
}
shadowSoftness();
export function setShadowSky(k, fade = 0) { sunFar.color.setRGB(k, fade / 100, 0); }   // (and how far from the camera shadows fade out, 0 for not at all)
// three r160 draws into a shadow map whatever the *viewing* camera's layers allow, not the shadow camera's, so the
// trees' shadow stand-ins (on a layer only the shadow cameras see, vegetation.js) never reached the map. Each light's
// map is drawn on its own here, with the viewing camera's layers set to its shadow camera's for that pass (the scene's
// own draw list is already made by then). SHADOW.onPass(light) runs before each pass and onPass(null) after them all,
// so the vegetation can draw into each map only what lies in its box (vegetation.js). What moves, or is too small to
// see from afar, is marked userData.nearShadow (the hero, creatures, pickups) and casts into the near map alone: the far
// map holds only what stands still, so it needn't be drawn again until you have walked on (followShadow).
// (patched again when a lost context comes back: three makes a new shadow map renderer then)
const one = [], _off = [];
const patchShadows = () => { const drawShadows = renderer.shadowMap.render; renderer.shadowMap.render = function (lights, scn, cam) {
  if (this.autoUpdate === false && this.needsUpdate === false) return;   // (no maps to draw: as three's own, e.g. the shelter maps' draws, wetness.js)
  const mask = cam.layers.mask;
  for (const L of lights) { if (L.shadow.autoUpdate === false && !L.shadow.needsUpdate) continue;
    one[0] = L; cam.layers.mask = L.shadow.camera.layers.mask; SHADOW.onPass?.(L);
    if (L === sunFar) scn.traverse((o) => { if (o.userData.nearShadow) o.traverse((m) => { if (m.castShadow) { m.castShadow = false; _off.push(m); } }); });
    drawShadows.call(this, one, L.shadow.casters || scn, cam);   // (the fire's cube walks only its own list of casters: lights.js)
    for (const m of _off) m.castShadow = true; _off.length = 0; }
  cam.layers.mask = mask; SHADOW.onPass?.(null);
}; };
patchShadows();
// Three draws every caster with one depth material, whose program it looks up again, some tens of microseconds and a
// string of a kilobyte, each time an instanced caster follows a plain or a skinned one. In a base every door stands between
// two batches: 45 look-ups a frame. And which program it gets hangs on whichever caster came just before (its side and
// whether it has a picture are in the program's name but not in what three checks), so one nobody had drawn yet was
// linked mid-walk, 100 ms. So each kind of mesh has a depth material of its own, for each side three draws casters from,
// looked up once. (A see-through leaf's goes on having its own, three's, with its picture.)
const CASTS_BY = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
for (const [name, Mat] of [['customDepthMaterial', () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })], ['customDistanceMaterial', () => new THREE.MeshDistanceMaterial()]]) {
  const set = function (v) { Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true }); };
  for (const Kind of [THREE.Mesh, THREE.InstancedMesh, THREE.SkinnedMesh]) { const still = {}, morph = {};
    Object.defineProperty(Kind.prototype, name, { configurable: true, set, get() { const m = this.material; if (!m || Array.isArray(m) || m.alphaTest > 0 || m.displacementMap) return undefined; return (this.geometry.morphAttributes.position ? morph : still)[m.shadowSide ?? CASTS_BY[m.side]] ||= Mat(); } }); }
}
// The sun's shadow in every lit material: the near map where it reaches (eased into the far one over its outer tenth),
// the far one beyond (eased out to full light at its own edge). Each look is five bilinear looks (twenty texels) round
// the point, spread wider where the caster stands high above it (the gap measured at the centre: up to three times as
// wide eight metres up), so leaves' shade is soft and a foot's or a stone's sharp. Grass (SUN_SHADOW_CHEAP) takes one
// bilinear look: it is most of the pixels on screen. The far light itself adds nothing.
const SUN_SHADOW = `
  #if NUM_DIR_LIGHT_SHADOWS > 1
    float sunTap(sampler2D m, vec2 uv, float z) { return step(z, unpackRGBAToDepth(textureLod(m, uv, 0.0))); }   // (the map's own level named, here and below: so Direct3D may go round what isn't needed, render/indoor.js)
    float sunBil(sampler2D m, vec2 size, vec2 uv, float z) { vec2 p = uv * size - 0.5, f = fract(p), t = 1.0 / size, b = (floor(p) + 0.5) * t;
      return mix(mix(sunTap(m, b, z), sunTap(m, b + vec2(t.x, 0.0), z), f.x), mix(sunTap(m, b + vec2(0.0, t.y), z), sunTap(m, b + t, z), f.x), f.y); }
    // (how squarely the face meets the sun. A map is drawn from each thing's far side, so a face turned from the sun was
    // weighed against itself, and one it grazed against its neighbours a texel away: both came out in stripes. The more the
    // sun grazes, the more a look is let off, by how far the ground drops under its spread; and a face turned away is in
    // its own shade, sunShadow. Not the land, which casts into neither map, nor leaves, whose normals are the crown's)
    #if defined( SUN_FACES ) || ( !defined( SUN_SHADOW_CHEAP ) && !defined( LAB_NONE ) && !defined( USE_ALPHATEST ) )
      #define SUN_SELF   // (SUN_FACES: the plants' stone and bark, which are LAB_NONE like the leaves, world/vegetation.js)
    #endif
    float sunNdl = 1.0;
    float sunMap(sampler2D m, DirectionalLightShadow s, vec3 c, float R) {
      c.z += s.shadowBias;
      #ifdef SUN_SELF
        { float k = clamp(sunNdl, 0.12, 1.0); c.z -= sqrt(1.0 - k * k) / k * (s.shadowRadius + 1.0) / s.shadowMapSize.x * 2.0 * R / ${(SHADOW.depth - 1).toFixed(1)}; }
      #endif
      #ifdef SUN_SHADOW_CHEAP
        return sunBil(m, s.shadowMapSize, c.xy, c.z);
      #else
        float gap = c.z - unpackRGBAToDepth(textureLod(m, c.xy, 0.0)); vec2 o = s.shadowRadius * (1.0 + 2.0 * smoothstep(0.0, ${(8 / SHADOW.depth).toFixed(5)}, gap)) / s.shadowMapSize;
        return (2.0 * sunBil(m, s.shadowMapSize, c.xy, c.z) + sunBil(m, s.shadowMapSize, c.xy + o * vec2(0.8, 0.3), c.z) + sunBil(m, s.shadowMapSize, c.xy + o * vec2(-0.3, 0.8), c.z)
          + sunBil(m, s.shadowMapSize, c.xy + o * vec2(-0.8, -0.3), c.z) + sunBil(m, s.shadowMapSize, c.xy + o * vec2(0.3, -0.8), c.z)) / 6.0;
      #endif
    }
    float sunLitK = 1.0;   // (how much sun reached this point: the sky's light is cut by a share of the same)
    float sunEdge(vec3 c, float w) { return smoothstep(0.0, w, min(min(c.x, 1.0 - c.x), min(c.y, 1.0 - c.y))) * step(c.z, 1.0); }
    float sunCascades() {
      vec4 c0 = vDirectionalShadowCoord[0], c1 = vDirectionalShadowCoord[1];
      #ifdef PXA_ON
        c0 += pxaSh0; c1 += pxaSh1;   // (pixel art: at the texel's middle, render/pixel.js)
      #endif
      vec3 n = c0.xyz / c0.w; float kn = sunEdge(n, 0.1);
      vec3 f = c1.xyz / c1.w; float kf = kn > 0.999 ? 0.0 : sunEdge(f, 0.08);
      float s = 1.0; if (kf > 0.0) s = mix(1.0, sunMap(directionalShadowMap[1], directionalLightShadows[1], f, ${SHADOW.farR.toFixed(1)}), kf);
      if (kn > 0.0) s = mix(s, sunMap(directionalShadowMap[0], directionalLightShadows[0], n, ${SHADOW.nearR.toFixed(1)}), kn > 0.999 ? 1.0 : kn);
      return s;
    }
    // The land's own shadow (world/farlight.js, docs/plans/far-view.md): the height below which the sun can't reach each
    // place for the hills, and the woods' crowns, between it and the sun; the land never casts into the maps above, so a
    // mountain shades what lies behind it only through this, at any distance. Two bakes blended as the sun moves on
    // (uTerrSunP: how far from the older to the newer, the map's width in metres, whether there is one). Past the far
    // map's reach the woods' crowns count as casters too (its own trees cast in it nearer). vp: the point in view space.
    uniform sampler2D uTerrSun[1]; uniform float uTerrSunP[4];
    float terrSun(vec3 vp) {
      if (uTerrSunP[2] < 0.5) return 1.0;
      vec3 w = (vec4(vp - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; vec2 uv = w.xz / uTerrSunP[1] + 0.5;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
      vec4 s = textureLod(uTerrSun[0], uv, 0.0); vec3 f = vDirectionalShadowCoord[1].xyz / vDirectionalShadowCoord[1].w; float wood = 1.0 - sunEdge(f, 0.08);
      float h = mix(mix(s.r, s.g, wood), mix(s.b, s.a, wood), uTerrSunP[0]);
      return smoothstep(h - 1.5, h + 1.5, w.y);
    }
    // (fade: how far from the camera the shadows fade out, by moonlight; 0 by day)
    float sunShadow(float dist, float fade) { if (fade > 0.0 && dist > fade) return 1.0; float s = sunCascades();
      #ifdef SUN_SELF
        s *= smoothstep(0.0, 0.14, sunNdl);
      #endif
      return fade > 0.0 ? mix(s, 1.0, smoothstep(fade * 0.6, fade, dist)) : s; }
  #endif
`;
// The sky lights our world far more than the sun does (its light from every side, scene.environment), so a shadow that
// only took the sun away read as a faint smudge. A point the sun can't reach usually sees less of the sky too (the
// caster hides part of it): the sky's light there is cut by SHADOW.sky (by day; less by night and under cloud). It
// reaches the shaders as the far light's colour (that light adds nothing itself), which every lit material has.
THREE.ShaderChunk.lights_fragment_end = `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    { float skyK = 1.0 - directionalLights[ 1 ].color.r * ( 1.0 - sunLitK );
      #if defined( RE_IndirectDiffuse )
        irradiance *= skyK;
      #endif
      #if defined( RE_IndirectSpecular )
        iblIrradiance *= skyK; radiance *= skyK;
      #endif
    }
  #endif
` + THREE.ShaderChunk.lights_fragment_end;
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('\tvec2 cubeToUV(', SUN_SHADOW + '\tvec2 cubeToUV(');
// Pixel art (render/pixel.js, the Pixel texture setting's fourth choice): its declarations in every shader, its switch in
// every lit material's uniforms (the array shared, never copied), and in the light: the position, the normal and the sun's
// shadow coordinates moved to the middle of the texel the fragment lies in (where its surface has said where its texels
// lie: pxaSet), then the sun's share in steps, cooler in the shade and warmer in the light, and the sky's light a little
// cooler. Only in the programs of materials given PXA_ON (pixel.js pxaMat): none with the setting on any other choice.
THREE.ShaderChunk.dithering_pars_fragment = PXA_GLSL + REFL_GLSL + THREE.ShaderChunk.dithering_pars_fragment;   // (early in every fragment shader three builds, and only there: common is in the vertex shaders too, which have no derivatives)
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) THREE.ShaderLib[k].uniforms.uPxA = { value: PX_ART };
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('vec3 geometryNormal = normal;', `vec3 geometryNormal = normal;
  #ifdef PXA_ON
  {
    vec2 pd = pxaD * pxaK;
    geometryPosition += dFdx( geometryPosition ) * pd.x + dFdy( geometryPosition ) * pd.y;
    geometryNormal = normalize( geometryNormal + dFdx( normal ) * pd.x + dFdy( normal ) * pd.y );
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      pxaSh0 = dFdx( vDirectionalShadowCoord[ 0 ] ) * pd.x + dFdy( vDirectionalShadowCoord[ 0 ] ) * pd.y; pxaSh1 = dFdx( vDirectionalShadowCoord[ 1 ] ) * pd.x + dFdy( vDirectionalShadowCoord[ 1 ] ) * pd.y;
    #endif
  }
  #endif`);
THREE.ShaderChunk.lights_fragment_end = `
  #if NUM_DIR_LIGHTS > 0 && defined( PXA_ON )
    {
      vec3 alb = max( material.diffuseColor, vec3( 0.02 ) ) * RECIPROCAL_PI;
      float f = dot( reflectedLight.directDiffuse / alb, PXA_LUM ) / max( dot( directionalLights[ 0 ].color, PXA_LUM ), 1e-4 ), fq = floor( f * 3.0 + 0.5 ) / 3.0, r = f > 1e-3 ? fq / f : 0.0;
      reflectedLight.directDiffuse *= r * mix( vec3( 0.88, 0.94, 1.12 ), vec3( 1.06, 1.01, 0.9 ), clamp( fq, 0.0, 1.0 ) ); reflectedLight.directSpecular *= r;
      #if defined( RE_IndirectDiffuse )
        irradiance *= vec3( 0.92, 0.97, 1.08 );
      #endif
      #if defined( RE_IndirectSpecular )
        iblIrradiance *= vec3( 0.92, 0.97, 1.08 );
      #endif
    }
  #endif
` + THREE.ShaderChunk.lights_fragment_end;
{
  const line = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(line)) throw new Error('lights_fragment_begin has changed: the sun\'s cascades need patching anew');
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(line, `
    #if NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0
      sunNdl = dot( nonPerturbedNormal, directLight.direction );
      #ifndef USE_SKINNING
        { vec3 fn = cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ); sunNdl = min( sunNdl, dot( fn, directLight.direction ) / max( length( fn ), 1e-9 ) + 0.02 ); }   // (and as the face itself lies, which casts, whatever its softened normals say)
      #endif
      sunLitK = ( directLight.visible && receiveShadow ) ? sunShadow( length( geometryPosition ), directionalLights[ 1 ].color.g * 100.0 ) : 1.0; directLight.color *= sunLitK * ( receiveShadow ? terrSun( geometryPosition ) : 1.0 );   // (the land's shade takes the sun only: the sky stays open over it, so it is blue, not black)
    #elif NUM_DIR_LIGHT_SHADOWS > 1
      directLight.color = vec3( 0.0 );
    #else
      ${line}
    #endif`);
}

patchIndoor();   // (under the Labyrinth's roof: no light through its walls, and the sky's only by its holes, render/indoor.js)
patchBodies();   // (the soft shadows bodies throw by the fires that draw no map, render/bodyshade.js)
// (after indoor.js's, which looks for three's own lines: reflections in squares, render/pxrefl.js REFL_GLSL: a fire's light and every glint worked out at the middle of the square
// the point lies in on its face's plane, the sky's mirror (lights_fragment_maps) the same; not on a moving body, where the
// squares would crawl, nor in pixel art's own texels, which do it already)
{
  const a = 'vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(a)) throw new Error('lights_fragment_begin has changed: the reflections in squares need patching anew');
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(a, `${a}
  vec3 pxRefP = geometryPosition, pxRefV = geometryViewDir;
  #if !defined( USE_SKINNING ) && !defined( PXA_ON )
  {
    mat3 pvr = mat3( viewMatrix ); vec3 pw = ( geometryPosition - viewMatrix[ 3 ].xyz ) * pvr, pn = geometryNormal * pvr, pa = abs( pn );
    int ax = pa.y >= max( pa.x, pa.z ) ? 1 : pa.x >= pa.z ? 0 : 2;
    vec2 q = ax == 1 ? pw.xz : ax == 0 ? pw.zy : pw.xy, d = pxReflSnap( q ) - q;
    vec3 e = ax == 1 ? vec3( 0.0, 1.0, 0.0 ) : ax == 0 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 0.0, 1.0 ), dw = ax == 1 ? vec3( d.x, 0.0, d.y ) : ax == 0 ? vec3( 0.0, d.y, d.x ) : vec3( d.x, d.y, 0.0 );
    dw -= e * dot( pn, dw ) / dot( pn, e );
    pxRefP = geometryPosition + pvr * dw; pxRefV = isOrthographic ? geometryViewDir : normalize( -pxRefP );
  }
  #endif`);
}
for (const [a, b] of [['getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, pxRefP, directLight );'], ['getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, pxRefP, directLight );'], ['RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir,', 'RE_Direct( directLight, pxRefP, geometryNormal, pxRefV,']]) {
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(a)) throw new Error('lights_fragment_begin has changed: the reflections in squares need patching anew');
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll(a, b);
}
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replaceAll('geometryViewDir, geometryNormal, material.roughness', 'pxRefV, geometryNormal, material.roughness');

// The land's shadow map (above, terrSun; baked by world/farlight.js): r, g the older bake's heights (the hills alone, and
// with the woods' crowns), b, a the newer's. Every lit material shares it by reference: three's built-in materials copy
// their uniforms from these sets, and copy an array (unlike a texture) as a new array of the same things.
export const TERRAIN_SUN = { rt: new THREE.WebGLRenderTarget(1024, 1024, { type: CAPS.floatTarget ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), p: new Float32Array([1, 3584, 0, 0]) };
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, { uTerrSun: { value: [TERRAIN_SUN.rt.texture] }, uTerrSunP: { value: TERRAIN_SUN.p }, uPxRefl: PX_REFL });

// (art: pixel art's picture, render/pixel.js: drawn this many lines tall or a little more, each of its pixels a square
// a whole number of the screen's wide, put on the screen square by square with no smoothing and no antialiasing; 0 off)
export const GFX = { level: 'high', post: true, scale: Math.min(devicePixelRatio, 2), samples: 4, art: 0 };

// (the scene's depth is kept with its colour, for the atmosphere pass)
const sceneRT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: CAPS.floatTarget ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); sceneRT.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight);
export const composer = new EffectComposer(renderer, sceneRT);
// Only the scene needs the antialiasing samples and the depth: every pass after it draws a whole-screen picture, whose
// samples would all be alike. So the composer's second buffer is a plain one, and each frame the scene goes into the
// first (render): before, the two swapped every frame, so both had to be multisampled with a depth of their own, and the
// atmosphere's and the bloom's pictures were each resolved from 4 (on Ultra 8) samples a pixel for nothing.
const postRT = composer.renderTarget2; postRT.samples = 0; postRT.depthBuffer = false; postRT.depthTexture?.dispose(); postRT.depthTexture = null;
composer.setPixelRatio(GFX.scale); composer.setSize(innerWidth, innerHeight); pxReflSize(innerHeight * GFX.scale, GFX.art);
composer.addPass(new RenderPass(scene, camera));
export const atmosphere = new AtmospherePass(); atmosphere.light = sun; atmosphere.far = sunFar; composer.addPass(atmosphere);   // (it marches the woods' haze through the sun's far shadow map)
// (what the eye looks at sharp, the rest softly out of focus, before the bloom so bright things open into round lights)
const focusPass = atmosphere.eye = new FocusPass(ATMO); composer.addPass(focusPass);
export const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.18, 0.5, 0.92); composer.addPass(bloom);
fitLens(bloom, { camera, scene, atmo: ATMO, gfx: GFX });   // (light on the lens, the sun in the fog and halos round fires, in the bloom's last step: lensdirt.js)
// (the vignette lives in the atmosphere pass now: one full-screen pass fewer)
composer.addPass(new OutputPass());
// The scene's antialiasing: 4× on Low to High, 8× on Ultra where the card allows (alpha-to-coverage then gives leaf
// edges nine steps of see-through instead of five). The scene's buffer takes it; disposed, it is made again at the new
// count when next drawn. While Ultra draws the picture larger than the screen and shrinks it (ADAPT.k over 1), 4×: each
// pixel of the screen is then already made of two or more drawn ones, so eight samples a drawn pixel added nothing one
// could see, and they made the scene's buffer the biggest thing on the card (8 samples of 8 bytes, and the depth's 8 of
// 4, for each of up to 14 million pixels: 1.4 GB) and every see-through thing drawn over it (spray, mist, smoke, leaves)
// eight times the memory traffic.
const MAX_SAMPLES = renderer.getContext().getParameter(renderer.getContext().MAX_SAMPLES) || 4;
// The target the scene is drawn into this frame: shaders are compiled for it (main.js warmUp), as three makes a different
// program for a picture drawn to the screen (tone mapped there) than for one drawn into the composer's buffer
export const sceneTarget = () => (GFX.post ? sceneRT : null);
// Every shader compiled again, behind the scenes, for what is in view: main.js's warm-up, run once more on its next frame.
// A change of graphics preset that makes the programs anew (the shadows' filter, the fire's shadow, the post-processing,
// which changes the buffer the scene is drawn into) calls it (settings.js), so the world isn't compiled piece by piece as
// it comes into view, a hitch each.
export const WARM = { again: null };
export const rewarm = () => WARM.again?.();
export function setSamples(n) { GFX.samples = n; fitSamples(); }
function fitSamples() {
  const n = GFX.art ? 0 : Math.min(ADAPT.k > 1 ? Math.min(GFX.samples, 4) : GFX.samples, MAX_SAMPLES); if (sceneRT.samples === n) return;
  sceneRT.samples = n; sceneRT.dispose();   // (the scene's buffer only: the other has none, see above)
}

// The graphics card can take the page's drawing away (its driver reset after a frame ran too long, the card out of
// memory, a laptop switching cards): WebGL then loses all it held there. Three asks the browser for it back (it prevents
// the default) and, given it, makes its own things again on their next use; what was drawn once into a buffer and kept
// (the distant trees' pictures, the sky's light, the storm's noise, the shadow maps) is drawn again by the hooks in
// CONTEXT.restored. Each loss is counted and logged with what was being drawn (the performance overlay shows it, and
// its copied report carries it, ui/perf.js); main.js saves the game and tells the player.
export const CONTEXT = { lost: 0, back: 0, at: 0, log: [], onLost: [], restored: [], gone: false };   // (gone: lost and not back yet)
const CTX_LOG = 'argonisos.gpu-log';
try { CONTEXT.log = JSON.parse(localStorage.getItem(CTX_LOG) || '[]'); } catch { /* none kept */ }
function ctxNote(what) {
  const e = { when: new Date().toISOString(), what, px: `${renderer.domElement.width}×${renderer.domElement.height}`, k: ADAPT.k, samples: sceneRT.samples };
  CONTEXT.log = [...CONTEXT.log, e].slice(-10); try { localStorage.setItem(CTX_LOG, JSON.stringify(CONTEXT.log)); } catch { /* private mode */ }
  console.warn(`Argonisos: the graphics context was ${what}`, e);
}
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); CONTEXT.lost++; CONTEXT.gone = true; CONTEXT.at = performance.now(); ctxNote('lost'); for (const f of CONTEXT.onLost) f(); });
renderer.domElement.addEventListener('webglcontextrestored', () => {
  CONTEXT.back++; CONTEXT.gone = false; ADAPT.drop = true; ctxNote('restored'); patchShadows(); redrawFar(); queries.length = 0; timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  for (const f of CONTEXT.restored) try { f(); } catch (err) { console.error('Argonisos: after the context came back', err); }
});

// (and the automatic resolution brought within what the new size allows above the screen's own: a window grown to full
// screen on Ultra kept the factor it had, half again over a Retina screen's pixels, some 33 million of them a frame)
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  let k = ADAPT.k; while (k > 1 && !bigEnough(k)) k = Math.max(1, +(k - 0.1).toFixed(1));
  if (k !== ADAPT.k || GFX.art) { ADAPT.k = k; setScale(); } else { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); pxReflSize(innerHeight * GFX.scale * k, false); }   // (pixel art's squares from the window's height)
});

// Render one frame, timing it on the GPU where the browser allows (EXT_disjoint_timer_query_webgl2): GPU.ms, smoothed.
// renderer.info counts the whole frame (all passes), reset here each frame.
const gl = renderer.getContext(), queries = []; let timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
export const GPU = { ms: 0, ok: !!timer, on: false, log: null };   // (log: each frame's own time, kept while ui/cost.js asks; on: timed only while the performance overlay shows it, main.js)
renderer.info.autoReset = false;
// (the first frame, under the loading screen, is drawn once more before it with the sun's shafts and the shade (AO) both
// called for, so their passes' shaders are made then: made the first time the light called for them, mid-play, each
// stalled a frame; warmUp in main.js compiles only the scene's)
let postWarm = false;
export function render() {
  if (!postWarm && GFX.post) { postWarm = true; const k = [ATMO.shaftK.value, ATMO.ao.value]; ATMO.shaftK.value = 0.01; ATMO.ao.value = 1; composer.readBuffer = sceneRT; composer.writeBuffer = postRT; composer.render(); [ATMO.shaftK.value, ATMO.ao.value] = k; }
  renderer.info.reset();
  let q = null; if (timer && GPU.on && queries.length < 4) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  if (GFX.post) { composer.readBuffer = sceneRT; composer.writeBuffer = postRT; composer.render(); } else { renderer.render(scene, camera); renderer.autoClear = false; renderer.render(over, camera); renderer.autoClear = true; }   // (on Low, with no passes: what glows straight over the scene, render/over.js)
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) {
    const done = queries.shift(), ns = gl.getQueryParameter(done, gl.QUERY_RESULT); gl.deleteQuery(done);
    if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { GPU.ms += (ns / 1e6 - GPU.ms) * 0.1; GPU.log?.push(ns / 1e6); }
  }
}
// Resolution that follows the frame time: when frames run long the picture is drawn a little smaller (down to 70%), and
// when the GPU has room again it climbs back. Steps of 10%, at most one every two seconds, with a dead band in between so
// it never hunts; it never goes above the resolution chosen in the settings (on Ultra it may: up to half as much again,
// drawn larger than the screen and shrunk to it, when the card has room; a step above the screen's own it had to leave is
// not tried again for ten minutes, so a card just short of it doesn't stutter every twenty seconds: it was two, and each
// try and each retreat made every buffer of the frame again, a hitch every two minutes on Ultra).
// (Decided on the frame time alone: some browsers' GPU timers report the whole frame interval, not the GPU's work. While
// the world is still streaming in it waits; and a step it had to leave for being too slow isn't retried for 20 s.)
// It goes by the typical frame of the last second and a half (the middle one, and the one nine in ten beat), not an
// average: one hitch (a shader compiled, a cell streamed in) dragged the average over the line, the picture dropped a
// step, and changing the resolution makes every buffer again, a hitch of its own; the drawing was never too slow.
// (Nor while the graphics card has taken the picture away, CONTEXT.gone, when frames come quick for drawing nothing; and
// once it is back a step lower, not tried again for a minute: a card that dropped the picture was likely asked too much.)
// (busy: the loop's own word that the world is still streaming in, main.js: a backlog, not the few patches always on
// their way as you walk)
export const ADAPT = { on: true, k: 1, t: 3, frame: 16.7, until: {}, min: 0.7, max: 1, changes: 0, drop: false, hz: 60, was: 0, stuck: 0 };
// The screen's own refresh, by the quickest usual frame of any second since the page opened (behind the film, with nothing
// drawn, every frame is as quick as the screen allows): what the frame time is held to. It was sixty a second for everyone:
// on a fast screen a card with twice that to spare was handed a bigger picture until it was back at sixty (the user, 22
// Dec, on an RTX 5080: "I'm barely having 60 FPS", with Ultra drawing one and a half times the screen each way).
const BEAT = new Float32Array(60), BEAT_S = new Float32Array(60); let beatN = 0, beatMin = 1000 / 60 + 0.4;
export function screenBeat(ms) {
  BEAT[beatN++] = ms; if (beatN < 60) return; beatN = 0; BEAT_S.set(BEAT); BEAT_S.sort();
  if (BEAT_S[30] < beatMin && BEAT_S[30] > 3) { beatMin = BEAT_S[30]; ADAPT.hz = Math.round(1000 / beatMin); }
}
// (held to: the screen's refresh, to 120 at most. Below nine tenths of the size chosen, only what keeps it under sixty
// counts: sharpness isn't given away for frames past that. EASED: a step down that didn't make frames any quicker is taken
// back, for it isn't the size of the picture that holds them up, and not tried again for two minutes)
const GOAL = 120, KEEP = 0.9, EASED = 0.95;
const RECENT = new Float32Array(90), SORTED = new Float32Array(90); let recentN = 0, recentI = 0;
export function adaptResolution(dt, loading) {
  const ms = Math.min(dt, 0.1) * 1000, beat = 1000 / Math.min(ADAPT.hz, GOAL); ADAPT.frame += (ms - ADAPT.frame) * 0.05; RECENT[recentI] = ms; recentI = (recentI + 1) % RECENT.length; recentN = Math.min(recentN + 1, RECENT.length);
  if (CONTEXT.gone) { ADAPT.t = Math.max(ADAPT.t, 1); recentN = 0; return; }
  if (ADAPT.drop && ADAPT.on) { ADAPT.drop = false; const k = Math.max(ADAPT.min, +(ADAPT.k - 0.1).toFixed(1)); ADAPT.until[ADAPT.k] = performance.now() + 60000; if (k !== ADAPT.k) { ADAPT.k = k; recentN = 0; ADAPT.t = 2.5; setScale(); return; } }
  ADAPT.t -= dt; if (!ADAPT.on || ADAPT.t > 0) return;
  if (loading) { ADAPT.t = 1; return; }
  const n = recentN, q = SORTED.subarray(0, n); q.set(RECENT.subarray(0, n)); q.sort(); const mid = q[n >> 1], p90 = q[Math.floor(n * 0.9)];
  const now = performance.now(), held = ADAPT.was && ADAPT.k < 1 && mid > ADAPT.was * EASED && mid < 19.5, slow = mid > (ADAPT.k > KEEP ? Math.min(19.5, beat * 1.17) : 19.5) && !(now < ADAPT.stuck && mid < 19.5), up = Math.min(ADAPT.max, +(ADAPT.k + 0.1).toFixed(1)), roomy = p90 < Math.min(17.3, beat * 1.05) && !(ADAPT.until[up] > now) && !(up > 1 && !bigEnough(up));
  const k = held ? up : slow ? Math.max(ADAPT.min, +(ADAPT.k - 0.1).toFixed(1)) : roomy ? up : ADAPT.k; if (held) ADAPT.stuck = now + 120000; ADAPT.was = 0;
  if (slow && k < ADAPT.k) ADAPT.was = mid;
  if (slow && k < ADAPT.k) ADAPT.until[ADAPT.k] = now + (ADAPT.k > 1 ? 600000 : 20000);
  if (k !== ADAPT.k) { ADAPT.k = k; ADAPT.t = 2.5; recentN = 0; setScale(); } else ADAPT.t = 0.5;   // (the frames before the change don't count after it)
}
// (above the screen's own resolution: never more pixels drawn than 4K's, 3840 × 2160. It was 5120 wide: on a 4K screen
// that drew 14 million pixels, every buffer of the frame made over at each step, a gigabyte and a half of them)
const bigEnough = (k) => innerWidth * innerHeight * (GFX.scale * k) ** 2 <= 3840 * 2160 * 1.001;
// (each change of size makes every buffer of the frame again: counted for the performance overlay, ui/perf.js)
export function setScale() {
  const s = GFX.art ? 1 / Math.max(1, Math.round(innerHeight / GFX.art)) : GFX.scale * ADAPT.k; ADAPT.changes++; renderer.domElement.style.imageRendering = GFX.art ? 'pixelated' : ''; renderer.setPixelRatio(s); composer.setPixelRatio(s); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); pxReflSize(innerHeight * s, GFX.art); fitSamples(); }

// Keep the sun's shadow boxes round the player, snapped to shadow-map texels so edges don't shimmer as you move: the near
// one a little ahead along the view (what lies behind the camera needs less of its detail), drawn every frame; the far
// one centred on you. The far map holds only what stands still (see the shadow pass above), so it is drawn again only
// once you are SHADOW.farStep metres from where it was drawn or the sun has turned SHADOW.farTurn degrees: about once a
// second walking, not at all standing still. Each map keeps the box it was drawn with, so the two never disagree, and
// its texels stay put in the world, so a redraw changes nothing that was already in it.
// It is drawn again too when the trees in it change (SHADOW.farDirty: cells and blocks streaming in or dropped, a tree
// felled), at most four times a second: drawn at a teleport, a respawn or daybreak, before the cells round you had come
// in, it held none of their trees until you had walked six metres, so the far land lay in full sun and the woods' haze,
// lit through it, glowed eight times as bright as it should and then dimmed at once.
// By the moon (farOn false) the far map is left empty, drawn once with nothing in it, and the trees cast into the near
// map only close by (SHADOW.night: vegetation.js; the shaders fade the shadows out, setShadowSky): moonlit shadows
// further off can't be seen in the dark. The switch comes as the sun hands over to the moon, when there's no light.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
sunFar.shadow.autoUpdate = false;
function boxAt(L, target, dir) {
  const cam = L.shadow.camera, texel = (cam.right - cam.left) / L.shadow.mapSize.x;
  const fwd = _a.copy(dir).negate().normalize(), right = _b.crossVectors(fwd, UP).normalize(), up = _c.crossVectors(right, fwd);
  const r = Math.round(target.dot(right) / texel) * texel, u = Math.round(target.dot(up) / texel) * texel, f = target.dot(fwd);
  const centre = _d.copy(right).multiplyScalar(r).addScaledVector(up, u).addScaledVector(fwd, f);
  L.target.position.copy(centre); L.position.copy(centre).addScaledVector(dir, SHADOW.depth / 2);
}
const FAR_LAYERS = sunFar.shadow.camera.layers, farAt = new THREE.Vector3(1e9, 0, 0), farDir = new THREE.Vector3(); let farMask = null, farT = 0;
function redrawFar() { farAt.set(1e9, 0, 0); sunFar.shadow.needsUpdate = true; }   // (the far map drawn again at once: a lost context)
export function followShadow(target, dir, farOn = true) {
  camera.getWorldDirection(_e); _e.y = 0; const l = _e.length();
  boxAt(sun, _e.multiplyScalar(l > 1e-3 ? SHADOW.nearR * SHADOW.ahead / l : 0).add(target), dir);
  SHADOW.night = !farOn; sunFar.visible = SHADOW.far; if (!SHADOW.far) return;
  farMask ??= FAR_LAYERS.mask; const mask = farOn ? farMask : 0, switched = FAR_LAYERS.mask !== mask; FAR_LAYERS.mask = mask;
  const now = performance.now(), moved = Math.hypot(target.x - farAt.x, target.z - farAt.z) > SHADOW.farStep, turned = mask && dir.angleTo(farDir) > SHADOW.farTurn * Math.PI / 180, changed = SHADOW.farDirty && now - farT > 250;
  if (switched || !sunFar.shadow.map || (mask && (moved || turned || changed))) { boxAt(sunFar, target, dir); sunFar.shadow.needsUpdate = true; farAt.copy(target); farDir.copy(dir); farT = now; SHADOW.farDirty = false; }
}

// ---- Procedural textures
export const waterNormals = (() => {
  const N = 256, hf = tileNoise(N, 8, 4, hash21), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, hx = hf[y * N + ((x + 1) % N)] - hf[y * N + ((x - 1 + N) % N)], hz = hf[((y + 1) % N) * N + x] - hf[((y - 1 + N) % N) * N + x];
    const nx = -hx * 6, nz = -hz * 6, l = Math.hypot(nx, nz, 1);
    d.set([(nx / l * 0.5 + 0.5) * 255, (nz / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
ATMO.tWaterN.value = waterNormals;   // (the sea's reflections ripple with the water: atmosphere.js SEA_SSR)
// Ground detail: soft painterly strokes that break up flat vertex colour up close (sampled at world xz / 3)
export const groundDetail = (() => {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  const r = seeded(7);
  for (let i = 0; i < 2600; i++) {
    const x = r() * N, y = r() * N, l = 3 + r() * 6, a = r() - 0.5, v = Math.floor(185 + r() * 70);
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1 + r() * 1.2;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.sin(a) * l, y + oy - Math.cos(a) * l); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
