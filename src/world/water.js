// Water: one shader for the open sea and the Valtos marsh. Depth colour comes from the world height texture (baked by the
// terrain worker), with ripples, fresnel sky reflection, sun glints, caustics in the shallows and lapping shoreline foam.
// Where the swamp mask is set the water turns murky green-brown and grows rafts of duckweed.
import * as THREE from 'three';
import { scene, waterNormals } from '../render/core.js';
import { filterable } from '../render/caps.js';
import { WET_U, RIPPLES } from './wetness.js';
import { ATMO, SKY_HORIZON } from '../render/atmosphere.js';
import { REFL_GLSL, PX_REFL } from '../render/pxrefl.js';

export const WATER_U = { uPxRefl: PX_REFL, uRainK: WET_U.uRainK, uRainT: WET_U.uRainT, uTime: { value: 0 }, uH: { value: null }, uHExt: { value: 4096 }, uNorm: { value: waterNormals }, uSky: { value: new THREE.Color(0x3a78c8) },
  uHor: { value: new THREE.Color(0xb8dcf0) }, uDay: { value: 1 },
  // the sky right at the horizon (sky.js's dome: its sun, glow, dusk, cover and night), and from how far to how far the
  // sea melts into it (the atmosphere's: towards the far plane)
  hzSunDir: { value: new THREE.Vector3(0, 1, 0) }, hzSunCol: { value: new THREE.Color() }, hzGlow: { value: new THREE.Color() }, hz: { value: new THREE.Vector3() }, uFar: ATMO.farFade, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0xfff1d6) } };
export function makeWaterMat({ level, shallow, deep, foam = 1, depthScale = 6, clarity = 1, weed = 0, ripple = 1 }) {
  const u = Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), WATER_U,
    { uLevel: { value: level }, uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uFoam: { value: foam }, uDS: { value: depthScale }, uClar: { value: clarity },
      uWeed: { value: weed }, uRip: { value: ripple } });
  return new THREE.ShaderMaterial({
    uniforms: u, transparent: true, fog: true, depthWrite: false,
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `${RIPPLES}${SKY_HORIZON}${REFL_GLSL} uniform vec3 hzSunDir, hzSunCol, hzGlow, hz; uniform vec2 uFar; uniform float uRainK, uRainT; uniform float uTime, uLevel, uFoam, uDS, uClar, uWeed, uRip, uDay, uHExt; uniform sampler2D uH, uNorm; uniform vec3 uShallow, uDeep, uSky, uHor, uSunDir, uSunCol; varying vec3 vW;
      #include <fog_pars_fragment>
      vec3 nrm(vec2 uv, float k){ vec3 t = pxTex(uNorm, uv, k).rgb * 2.0 - 1.0; return vec3(t.r, t.b, t.g); }
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        // (the reflections' squares, render/pxrefl.js: each one the surface at its middle, its ripples, what it mirrors, its glint and foam)
        PX_REFL_AT(P2, vW.xz) vec3 P = vec3(P2.x, vW.y, P2.y);
        float t = uTime;
        vec2 huv = vW.xz / uHExt + 0.5;   // (its depth at the pixel: from a square's middle, the shallows turned to foam)
        vec2 hs = (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) ? texture2D(uH, huv).rg : vec2(-40.0, 0.0);
        float ground = hs.r, marsh = smoothstep(0.35, 0.75, hs.g);
        float depth = max(uLevel - ground, 0.0);
        vec3 V = normalize(cameraPosition - P); float dist = length(cameraPosition - P);
        float fw = length(fwidth(vW.xz));   // (how many metres of water one pixel spans here: see the duckweed below)
        // three ripple scales; far away the small ones fade so the surface doesn't sparkle into noise
        float nk = mix(1.0, 0.3, smoothstep(40.0, 280.0, dist));
        vec3 n1 = nrm(P.xz * 0.035 * uRip + vec2(t * 0.02, t * 0.013), 0.035 * uRip), n2 = nrm(P.xz * 0.11 * uRip - vec2(t * 0.03, -t * 0.021), 0.11 * uRip), n3 = nrm(P.xz * 0.008 + vec2(-t * 0.004, t * 0.006), 0.008);
        vec3 n = normalize(vec3((n1.x + n2.x * 0.7 * nk + n3.x * 1.3) * nk, 3.2, (n1.z + n2.z * 0.7 * nk + n3.z * 1.3) * nk));
        // raindrops ringing the surface near you while it rains (wetness.js)
        if (uRainK > 0.01) { vec2 rs = wetRipples(P.xz, uRainT) * uRainK * (1.0 - smoothstep(20.0, 45.0, dist)); n = normalize(n + vec3(-rs.x, 0.0, -rs.y) * 1.6); }
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        // body colour: light absorbed with depth (Beer-Lambert)
        float ab = 1.0 - exp(-depth / uDS * 3.4);   // (deep and saturated soon past the shallows: the sea read pale teal)
        vec3 body = mix(mix(uShallow, uDeep, ab), mix(vec3(0.36, 0.42, 0.2), vec3(0.13, 0.19, 0.1), ab), marsh) * mix(vec3(0.07, 0.1, 0.18), vec3(1.0), uDay);   // water darkens to moonlit blue at night
        // caustics dancing on the shallow bottom
        vec2 cp = vW.xz * 0.42 + n.xz * 0.8;   // (on the bed, at the pixel: its thin lines fell between the squares' middles)
        float c1 = abs(sin(cp.x * 1.7 + t * 1.1 + sin(cp.y * 1.3 - t * 0.7) * 1.6)), c2 = abs(sin(cp.y * 1.9 - t * 0.9 + sin(cp.x * 1.1 + t * 0.6) * 1.5));
        body += pow(1.0 - min(c1, c2), 7.0) * (1.0 - ab) * smoothstep(0.05, 0.7, depth) * 0.45 * min(uClar, 1.5) * (1.0 - max(uWeed, marsh) * 0.8);
        // reflection: sky gradient with drifting cloud shapes, and the sun
        vec3 R = reflect(-V, n);
        vec3 refl = mix(uHor, uSky, clamp(R.y * 1.5, 0.0, 1.0));
        float cl = vn(R.xz / (R.y + 0.3) * 1.6 + vec2(t * 0.015, 0.0)) * 0.65 + vn(R.xz / (R.y + 0.3) * 4.0) * 0.35;
        refl = mix(refl, vec3(1.0), smoothstep(0.55, 0.8, cl) * 0.35 * clamp(R.y * 3.0, 0.0, 1.0));
        refl *= mix(1.0, 0.5, marsh);                       // the marsh is dark and peaty: a dull, tea-coloured mirror
        vec3 col = mix(body, refl, clamp(F * 0.85 + 0.04, 0.0, 0.6));   // (never all sky, even at a grazing look: the sea keeps its own colour out to the horizon)
        vec3 Hh = normalize(normalize(uSunDir) + V); float sp = max(dot(n, Hh), 0.0);
        col += uSunCol * (pow(sp, 320.0) * 3.2 + pow(sp, 45.0) * 0.1) * (1.0 - max(uWeed, marsh) * 0.6);
        // shoreline: a wet line plus foam lapping in and out, broken up by noise; the line itself comes and goes along the
        // shore, and the laps roll in in sets, stronger and weaker by turns and not all along the beach at once (it was
        // one even white stripe)
        float edge = 1.0 - smoothstep(0.0, 1.0, depth);
        float nz = pxTex(uNorm, vW.xz * 0.07 + vec2(t * 0.01, -t * 0.007), 0.07).r, along = vn(vW.xz * 0.045 + vec2(t * 0.02, 0.0));   // (the foam at the pixel: in squares the surf's line came out a broad white band)
        float surge = 0.35 + 0.65 * smoothstep(-0.2, 0.8, sin(t * 0.45 + along * 9.0));
        float lap = smoothstep(0.6, 0.95, sin(depth * 8.0 - t * 1.5 + nz * 5.0) * 0.5 + 0.5) * surge;
        float foam = clamp(pow(edge, 3.0) * (0.35 + 0.95 * smoothstep(0.3, 0.7, along)) + lap * edge * 0.9, 0.0, 1.0) * smoothstep(0.3, 0.62, nz + edge * 0.45) * uFoam * (1.0 - marsh);   // still marsh pools don't foam
        col = mix(col, vec3(0.96, 0.98, 1.0) * mix(0.25, 1.0, uDay), foam * 0.85);
        // marsh: floating duckweed rafts. Each of its patterns gives way to its average once it is finer than a couple of
        // pixels (fw), the rafts to the share of the water they cover (0.36): seen from far off, from the top of Olympos,
        // they were a speckle of pixels each landing on raft or water by chance, which changed with every sliver the view turned
        float wk = 0.0;
        float weedK = max(uWeed, marsh);
        if (weedK > 0.0) { float k1 = 1.0 - smoothstep(0.2, 0.5, fw * 0.11), k2 = 1.0 - smoothstep(0.2, 0.5, fw * 0.45), k3 = 1.0 - smoothstep(0.2, 0.5, fw * 3.0);
          float w = mix(0.5, vn(P.xz * 0.11), k1) * 0.6 + mix(0.5, vn(P.xz * 0.45), k2) * 0.4; wk = mix(0.36, smoothstep(0.52, 0.6, w), k1) * weedK;
          col = mix(col, vec3(0.2, 0.31, 0.09) * (0.75 + 0.5 * mix(0.5, vn(P.xz * 3.0), k3)), wk); }
        float alpha = mix(0.4, 0.97, smoothstep(0.0, 1.6 / uClar, depth));
        alpha = max(alpha, max(foam, wk)) * smoothstep(0.0, 0.05, depth + foam * 0.05);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        // far off it melts into the sky right at the horizon on its bearing, all of it before the far plane cuts it off,
        // where the dome under the horizon (sky.js) goes on in that same colour: the sea runs out into the sky on one line,
        // the true horizon, from any height (it ended on a line of its own a few degrees under it, seen from up high)
        float hk = smoothstep(uFar.x, uFar.y, dist);
        gl_FragColor = vec4(mix(gl_FragColor.rgb, skyHorizon(-V, uHor, hzSunDir, hzSunCol, hzGlow, hz.x, hz.y, hz.z), hk), mix(gl_FragColor.a, 1.0, hk));
      }`,
  });
}

// The sea: a large plane at sea level that follows the camera in steps (its pattern is world-space, so it never swims).
// It and its floor (below) are one grid of 64 × 64 squares, not a single square: the card works out a triangle's depth
// across the screen from its corners, and a triangle kilometres wide, its corners far off the screen's edges and behind
// the camera, came out tens of metres wrong far away; from high up (the top of Olympos, the title) the floor, 6.5 m under
// the sea, showed through it in ragged bands that flickered with every sliver the view moved (the player, 1 Dec)
const SEA_GEO = new THREE.PlaneGeometry(14000, 14000, 64, 64).rotateX(-Math.PI / 2);
export const sea = new THREE.Mesh(SEA_GEO, makeWaterMat({ level: 0, shallow: 0x4ad3c8, deep: 0x0a3b66, foam: 1, depthScale: 7 }));
sea.name = 'sea'; sea.renderOrder = 1; sea.frustumCulled = false; scene.add(sea);
// and under it, out where the ground's patches stop (the land's square, and the open sea's patches that aren't drawn), a
// floor for it a little under the deepest the patches show: from high up (the top of Olympos, the title) the air was
// laid over the sea by its depth, the sky's where nothing was under the water and the land's where its square was, so
// that square showed through the sea as a darker step out to the horizon
export const seabed = new THREE.Mesh(SEA_GEO, new THREE.MeshBasicMaterial({ color: 0x0b2c48 }));
seabed.name = 'seabed'; seabed.frustumCulled = false; seabed.position.y = -6.5; scene.add(seabed);
export function setHeightTexture({ data, N, extent }) {
  const t = filterable(data, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  WATER_U.uH.value = t; WATER_U.uHExt.value = extent; return t;
}
export function updateWater(time, camPos, light, skyDome, sunDir, moonDir) {
  WATER_U.uTime.value = time; ATMO.wT.value = time; ATMO.seaK.value = 1 - 0.7 * WET_U.uRainK.value; WATER_U.uDay.value = Math.min(1, light.day + light.dusk * 0.3);
  WATER_U.uSky.value.copy(skyDome.material.uniforms.top.value); WATER_U.uHor.value.copy(skyDome.material.uniforms.hor.value);
  const D = skyDome.material.uniforms; WATER_U.hzSunDir.value.copy(D.sunDir.value); WATER_U.hzSunCol.value.copy(D.sunCol.value); WATER_U.hzGlow.value.copy(D.glowCol.value); WATER_U.hz.value.set(D.dusk.value, D.cover.value, D.night.value);
  WATER_U.uSunDir.value.copy(sunDir.y > 0 ? sunDir : moonDir);
  WATER_U.uSunCol.value.setHex(light.day > 0.1 ? (light.dusk > 0.4 ? 0xffb070 : 0xfff1d6) : 0x7088b8).multiplyScalar(0.3 + light.day * 0.7);
  sea.position.set(Math.round(camPos.x / 100) * 100, 0, Math.round(camPos.z / 100) * 100); seabed.position.set(sea.position.x, -6.5, sea.position.z);
  // (high up, out to where the fog has it all: from the top of Olympos its edge, 7 km off, showed as a step under the horizon)
  const k = 1 + 3 * Math.min(1, Math.max(0, (camPos.y - 80) / 200)); sea.scale.setScalar(k); seabed.scale.setScalar(k);
}
