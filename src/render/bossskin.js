// What happens to a boss's own hide in its fight and at its end (trial.js, game/stone.js), all in one patch on its
// materials, so one program covers every stage of it and nothing is compiled in the middle of a fight (it is made when the
// boss is: models.js; warmed while it is called: warmKind):
// - stone: a front rising over it from its hooves, behind it the grey stone of the Labyrinth's colossi, its colours and
//   its shine gone, chiselled and veined, a bright edge where the change is happening
// - light: cracks of light spreading over it (as the stone is about to burst, and as Zeus's fire fills it at its end)
// - gold: the whole of it turned to glowing gold
// - tear: its surface eaten away from where the last bolt struck, outward, in step with the bits flying off it (bossfx.js
//   dissolve: tearAt is the same there), the edge of what is left burning
// Nothing of it costs anything while all of them are 0 but the test that says so.
import * as THREE from 'three';

export const newSkin = () => ({ uStone: { value: 0 }, uFront: { value: 0 }, uFeet: { value: 0 }, uCrack: { value: 0 }, uGold: { value: 0 }, uTear: { value: -1 }, uTearC: { value: new THREE.Vector4(0, 0, 0, 1) }, uTearT: { value: new THREE.Vector3(0.3, 2, 0.5) }, uBind: { value: 1 }, uSkinT: { value: 0 } });
// when a place on the body is torn off: a moment (t.x), then in a wave from the strike (c: where, and how far the furthest
// of it is) taking t.y seconds to cross it, ragged by n (0..1) over t.z
export const TEAR_GLSL = 'float tearAt(vec3 w, vec4 c, vec3 t, float n) { return t.x + t.y * pow(clamp(length(w - c.xyz) / c.w, 0.0, 1.0), 0.85) + t.z * n; }';
// (a value noise in three dimensions, and the cells of a Voronoi's two nearest: the cracks lie where those are as near)
export const SKIN_NOISE = `float skH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float skN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(skH(i), skH(i + vec3(1, 0, 0)), f.x), mix(skH(i + vec3(0, 1, 0)), skH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(skH(i + vec3(0, 0, 1)), skH(i + vec3(1, 0, 1)), f.x), mix(skH(i + vec3(0, 1, 1)), skH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
const FRAG_PARS = `varying vec3 vSkB, vSkW; uniform float uStone, uFront, uFeet, uCrack, uGold, uTear, uBind, uSkinT; uniform vec4 uTearC; uniform vec3 uTearT;
  ${SKIN_NOISE} ${TEAR_GLSL}
  float skLine(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9.0, b = 9.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int q = -1; q <= 1; q++) { vec3 g = vec3(float(q), float(y), float(z)), o = vec3(skH(i + g), skH(i + g + 31.7), skH(i + g + 77.3)); vec3 r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return sqrt(b) - sqrt(a); }
  vec3 skGlow = vec3(0.0), skGold = vec3(0.0); float skStone = 0.0;`;
const FRAG_SURF = `
  if (uTear > -0.5 || uStone + uCrack + uGold > 0.0) {
    vec3 sb = vSkB * uBind; float sn = skN(sb * 2.4) * 0.65 + skN(sb * 7.0) * 0.35;
    if (uTear > -0.5) { float tt = tearAt(vSkW, uTearC, uTearT, sn) - uTear; if (tt < 0.0) discard; skGlow += vec3(1.0, 0.62, 0.2) * 5.0 * pow(1.0 - clamp(tt / 0.4, 0.0, 1.0), 2.0); }
    float line = uStone + uCrack + uGold > 0.0 ? skLine(sb * 1.2 + (vec3(skN(sb * 1.7), skN(sb * 1.7 + 9.0), skN(sb * 1.7 + 21.0)) - 0.5) * 1.1) : 1.0;   // (bent by a noise, so they run as cracks do and not as a honeycomb)
    if (uStone > 0.0) {
      float e = uFront - (vSkW.y - uFeet) + (sn - 0.5) * 1.6; skStone = smoothstep(0.0, 0.25, e) * uStone;
      // (the colossi's stone: pale and warm, darker in its veins, its grain and the chisel's marks; what was painted on him just shows as lighter and darker stone)
      float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), grain = skN(sb * 26.0), chip = skN(sb * vec3(9.0, 30.0, 9.0));
      vec3 st = mix(vec3(0.034, 0.031, 0.027), vec3(0.142, 0.13, 0.11), smoothstep(0.1, 0.9, sn * 0.8 + grain * 0.35)) * (0.55 + 0.6 * smoothstep(0.0, 0.35, lum)) * (0.8 + 0.3 * chip);
      st *= 1.0 - 0.5 * (1.0 - smoothstep(0.008, 0.04, line)) * smoothstep(0.42, 0.55, skN(sb * 0.8 + 3.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, st, skStone);
      skGlow += vec3(1.0, 0.74, 0.36) * 4.5 * exp(-abs(e - 0.15) * 5.0) * smoothstep(0.02, 0.1, uStone) * step(0.001, uFront);   // (the bright edge, as it climbs)
    }
    if (uGold > 0.0) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.09) * (0.5 + 0.7 * dot(diffuseColor.rgb, vec3(0.5))), uGold); skGold = vec3(1.0, 0.5, 0.09) * uGold * (0.55 + 0.35 * sn + 0.1 * sin(uSkinT * 5.0 + sn * 9.0)); }
    if (uCrack > 0.0) { float on = smoothstep(0.0, 0.18, uCrack * 1.25 - skN(sb * 0.9 + 5.0)), w = 0.012 + 0.045 * uCrack; skGlow += (vec3(1.0, 0.72, 0.3) * (1.0 - smoothstep(0.0, w, line)) * 7.0 + vec3(1.0, 0.5, 0.15) * (1.0 - smoothstep(0.0, w * 4.0, line)) * 0.9) * on * (0.8 + 0.2 * sin(uSkinT * 11.0 + sn * 20.0)) * min(1.0, uCrack * 3.0); }
  }`;
export function bossSkin(mat, U) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey() + '|boss';
  mat.onBeforeCompile = (s, r) => {
    base?.call(mat, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vSkB, vSkW;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vSkB = position; vSkW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${FRAG_PARS}\nvoid main() {`)
      .replace('#include <roughnessmap_fragment>', `${FRAG_SURF}\n  #include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.93, skStone); roughnessFactor = mix(roughnessFactor, 0.35, uGold);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 0.0, skStone);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - skStone) + skGlow + skGold * (0.16 + 0.5 * pow(max(dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0), 1.5) + 0.7 * pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0));   // (the gold brightest along his edges and where he is turned up to the sky, so he keeps his shape in it)');
  };
  mat.customProgramCacheKey = () => key; return mat;
}
