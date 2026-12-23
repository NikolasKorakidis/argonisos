// The hero in paint (the Greek reviewer, 23 Nov: "everything: skin, face, clothes and armour, more stylised", the way
// Valheim's people look). The meshes and their palette atlases stay as they are (each part one flat colour from a cell);
// what changes is how that colour is lit and laid on, in one shader shared by every material the hero wears:
//   the light: a soft painted ramp in place of the smooth Lambert falloff (a lit side and a shade side with a soft edge
//     between, every light alike: sun, moon and fire), a warm band where the light turns away on skin, and no glossy
//     highlight on anything but metal, whose highlight is a painted spot with a hard edge;
//   the surface: what each fragment is (skin, cloth, leather, metal, hair or a face's feature: sort, told by its cell or
//     its colour) picks a painted treatment. Cloth gets a coarse weave and leather a mottle, hair streaks; metal a pale
//     painted edge on its bevels and dark creases; folds and crevices are darkened by how concave the surface is there.
//     Skin and the face's features stay clean, so brows, eyes and mouth read from afar. The patterns are laid on the
//     body in its rest pose, in metres (aRest: they don't swim as the body moves), on the shared grid of texels
//     (render/pixel.js: pixelSnap and the Pixel texture setting), so the hero's detail is in texels as the world's is (half their size).
// Every material kind is one program (its key), with the same uniforms (PIXEL_U among them).
import * as THREE from 'three';
import { PIXEL, PIXEL_GLSL, PIXEL_U, ownTexels } from '../render/pixel.js';

// Each fragment's kind, as sort sets hKind: SKIN, CLOTH, LEATHER, METAL, HAIR, PLAIN (a face's feature, left as it is)
export const KIND = { skin: '0.0', cloth: '1.0', leather: '2.0', metal: '3.0', hair: '4.0', plain: '5.0' };
// How many of the hero's texels to one of the world's: the world's are 6 cm on Mild (16 a metre), a little coarse for a
// figure under 2 m tall; the hero's 3 cm, a weave still made out from the play camera (6 cm on Strong)
const DENSER = 2;

// What a kill throws on the hero (the tester, 22 Dec: the blood should paint the player too where it hits them, for ten
// seconds). GORE splashes at once, each from one side (a direction in the hero's own frame) and at one height, in drops
// and runs of the hero's own texels; the last two seconds they go, a texel at a time. Shared by every material they wear.
const GORE = 3, LASTS = 10, GORE_U = { uGore: { value: Array.from({ length: GORE }, () => new THREE.Vector4(0, 0, 0, 0)) }, uGoreCol: { value: Array.from({ length: GORE }, () => new THREE.Vector4()) } }, gone = new Float32Array(GORE).fill(LASTS);
let nextGore = 0;
// from (x, z), at a height of y on them (metres, of the body as it was modelled), k how much of it (0..1), yaw the hero's
export function splatter(dx, dz, y, yaw, color, k) {
  const i = nextGore++ % GORE, l = Math.hypot(dx, dz) || 1, c = Math.cos(yaw), s = Math.sin(yaw); gone[i] = 0; _g.set(color);
  GORE_U.uGore.value[i].set((dx * c - dz * s) / l, y, (dx * s + dz * c) / l, k); GORE_U.uGoreCol.value[i].set(_g.r, _g.g, _g.b, 1);
}
const _g = new THREE.Color();
// (wash: how much faster water takes it off: rain a little, the river at once)
export function stepGore(dt, wash = 0) { for (let i = 0; i < GORE; i++) if (gone[i] < LASTS) { gone[i] += dt * (1 + wash); GORE_U.uGoreCol.value[i].w = Math.min(1, (LASTS - gone[i]) / 2); if (gone[i] >= LASTS) GORE_U.uGore.value[i].w = 0; } }
export const goreOn = () => GORE_U.uGore.value.reduce((n, g) => n + (g.w > 0 ? 1 : 0), 0);   // (for the tests)

const VERT_PARS = 'attribute vec4 aRest; attribute vec3 aRestN; varying vec4 vRest; varying vec3 vRestN;';
const FRAG_PARS = `${PIXEL_GLSL}
  uniform vec4 uGore[${GORE}], uGoreCol[${GORE}];
  varying vec4 vRest; varying vec3 vRestN;
  float hKind = 5.0;   // (what this fragment is: KIND in hero-look.js)
  float hBronze = 0.0, hLit = 0.0;   // (metal that is bronze, not gold; how lit by the lights this fragment is, 0 to 1)
  float hLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec3 hMute(vec3 c, float k) { return mix(vec3(hLuma(c)), c, k); }   // (the atlas's colours less saturated, Valheim's muted ones)
  float hHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hHash(i), hHash(i + vec2(1.0, 0.0)), f.x), mix(hHash(i + vec2(0.0, 1.0)), hHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  // The texels' own tones, as the world's gear and the trunks have them (render/pixel.js pxSurface): each texel its own,
  // over patches of three tones blot texels across with darker texels along their edges; j, b and e how strong each is
  // (as strong as the bark's furrows: the user, 26 Nov, "on the armours ... it is not really there"), the mean kept
  float hTexels(vec2 cell, float j, float b, float e) {
    float L = floor(hNoise((cell + 0.5) / 3.0) * 3.0), E = L != floor(hNoise((cell + vec2(1.5, 0.5)) / 3.0) * 3.0) || L != floor(hNoise((cell + vec2(0.5, 1.5)) / 3.0) * 3.0) ? 1.0 : 0.0;
    return (1.0 + j * (hHash(cell + 3.1) - 0.5) + b * (L - 1.0) * 0.5) * (1.0 - e * E) / (1.0 - e * 0.25);
  }
  // Gold told by its colour (yellow to orange, little blue: not leather, cloth or skin, which has more blue), and bronze
  // (the Corinthian set's: redder than the gold, its darkest shade still lighter than the leather's)
  float hGold(vec3 c) { float r = max(c.r, 1e-3); return smoothstep(0.06, 0.12, c.r) * smoothstep(0.42, 0.55, c.g / r) * (1.0 - smoothstep(0.18, 0.3, c.b / r)); }
  float hBronzeK(vec3 c) { float r = max(c.r, 1e-3), gr = c.g / r; return step(0.1, c.r) * step(0.3, gr) * step(gr, 0.5) * step(c.b / r, 0.25); }
  float hMetal(vec3 c) { return max(hGold(c), hBronzeK(c)); }
  // Leather told by its colour: dark, warm and not grey (straps, belts, sandals)
  float hLeather(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return step(c.b, c.g) * step(c.g, c.r) * step(0.3, (mx - mn) / max(mx, 1e-3)) * step(mx, 0.3); }
  // The painted detail, on the face of the rest pose's box that the surface turns to most (a flat projection: no blur
  // between projections, as a painter's strokes go one way or the other), on the texel grid
  vec3 hPaint(vec3 c) {
    vec3 a = abs(vRestN); vec2 p = a.x > a.y && a.x > a.z ? vRest.zy : a.y > a.z ? vRest.xz : vRest.xy;
    float D = (uTexel > 0.0 ? uTexel : ${PIXEL.mild.toFixed(1)}) * ${DENSER.toFixed(1)}, cav = vRest.w;
    vec2 g = p * D; if (uTexel > 0.0) { g *= pxGrowD(g, dFdx(g), dFdy(g)); g = floor(g) + 0.5; } vec2 cell = floor(g), f = fract(g);   // (the texels bigger further off: render/pixel.js)
    // (with the texels off, no detail where one would come under a pixel or so: it would only shimmer)
    float fine = uTexel > 0.0 ? 1.0 : 1.0 - smoothstep(0.4, 0.9, max(length(dFdx(p)), length(dFdy(p))) * D), n = hHash(cell);
    float fold = smoothstep(0.02, 0.3, cav), ridge = smoothstep(0.03, 0.25, -cav);
    float tx = uTexel > 0.0 ? fine : 0.0;   // (those tones only with the Pixel texture on: Off as it was)
    // (lit from above in the paint itself, as hand-painted models are: the sky's light, which lights the hero more than
    // the sun does, then still shapes the form; skin's darker side warmer, as a painter shades it; the face's features
    // left as they are)
    float top = smoothstep(-0.6, 0.8, vRestN.y); if (hKind < 2.5 || (hKind > 3.5 && hKind < 4.5)) c *= hKind < 0.5 ? mix(vec3(0.82, 0.72, 0.68), vec3(1.08), top) : vec3(0.78 + 0.3 * top);
    if (hKind < 0.5) {   // skin: clean, only its hollows darker and redder (under the brow, by the nose)
      c *= mix(vec3(1.0), vec3(0.76, 0.6, 0.54), fold);
    } else if (hKind < 1.5) {   // cloth: over and under threads, a little uneven, the folds dark, the ridges caught
      float over = mod(cell.x + cell.y, 2.0), th = over > 0.5 ? f.y : f.x, w = mix(0.95, 1.04, over) * (1.0 - 0.12 * pow(2.0 * th - 1.0, 2.0)) * (0.93 + 0.14 * n);   // (just seen from the play camera: a painted cloth, not a gingham)
      c *= mix(1.0, w, fine) * (1.0 - 0.6 * fold) * (1.0 + 0.14 * ridge) * (1.0 - 0.2 * smoothstep(0.4, 0.9, hLuma(c)));   // (white undyed wool, never paper white)
      c *= mix(1.0, hTexels(cell, 0.3, 0.26, 0.18), tx);
    } else if (hKind < 2.5) {   // leather: darker, in blotches two texels across, worn paler on its edges
      c *= 0.8 * mix(1.0, 0.9 + 0.18 * hHash(floor(g * 0.5)), fine) * (1.0 - 0.55 * fold) * (1.0 + 0.25 * ridge) * mix(1.0, hTexels(cell, 0.46, 0.4, 0.38), tx);
    } else if (hKind < 3.5) {   // metal: a dark body lit from above, pale paint on its bevels, its creases dark
      // (bronze an olive brown from the texel's lightness, never a skin's peach: the Corinthian set read as bare skin;
      // gold richer than the rest, so it still reads as gold)
      c = hBronze > 0.5 ? vec3(0.7, 0.52, 0.2) * min(hLuma(c), 0.3) : hMute(c, 1.2);
      c *= (0.5 + 0.38 * top) * mix(1.0, 0.94 + 0.1 * n, fine);
      c = mix(c, min(c * 2.1 + vec3(0.02, 0.016, 0.008), vec3(1.0)), 0.8 * smoothstep(0.1, 0.32, -cav)) * (1.0 - 0.6 * fold);   // (the bevels pale, in the metal's own hue)
      c *= mix(1.0, hTexels(cell, 0.44, 0.4, 0.36), tx);   // (hammered: dents and planished patches, in texels)
    } else if (hKind < 4.5) {   // hair: streaks down it (each texel column its own, in runs of six), its clumps' crevices dark
      c *= mix(1.0, 0.72 + 0.45 * hHash(vec2(cell.x, floor(cell.y / 6.0))), fine) * (1.0 - 0.65 * fold) * (1.0 + 0.2 * ridge);
    }
    for (int i = 0; i < ${GORE}; i++) if (uGore[i].w > 0.0) {   // (what a kill has thrown on them: blots three texels across and single drops, most on the side it came from and at its height)
      float side = dot(normalize(vRestN * vec3(1.0, 0.4, 1.0) + 1e-4), vec3(uGore[i].x, 0.0, uGore[i].z)), up = 1.0 - smoothstep(0.1, 0.95, abs(vRest.y - uGore[i].y));
      float fi = float(i) * 17.0, blot = 0.6 * hNoise((cell + fi) / 3.4) + 0.28 * hNoise(vec2(cell.x + fi, cell.y / 3.0) / 1.7) + 0.12 * hHash(cell + fi);
      float on = step(1.0 - (0.22 + 0.3 * uGore[i].w) * smoothstep(-0.35, 0.6, side) * (0.35 + 0.65 * up), blot) * step(hHash(cell + 5.7 + fi), uGoreCol[i].w);
      c = mix(c, uGoreCol[i].rgb * (0.75 + 0.5 * hHash(cell + 9.2)), 0.92 * on);
    }
    return c;
  }`;
// The light, painted: the ramp, the warm edge on skin, metal's band (the rest of three's lighting, shadows and the sky's
// light from every side, as for every other material)
const LIGHT = `
  void RE_Direct_Hero( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
    float nl = dot( geometryNormal, directLight.direction ), w = saturate( nl * 0.85 + 0.15 );
    float ramp = 0.06 + 0.84 * smoothstep( 0.2, 0.3, w ) + 0.1 * smoothstep( 0.45, 1.0, w );   // (two bands: the lit side nearly flat, the shade side flat, a soft edge between)
    vec3 irr = ramp * directLight.color; hLit = max( hLit, ramp * saturate( dot( directLight.color, vec3( 0.7 ) ) ) );
    float edge = exp( -pow( ( nl - 0.12 ) / 0.11, 2.0 ) );   // (on that edge: warm on skin, as blood shows through it, a little on everything)
    irr += directLight.color * edge * ( hKind < 0.5 ? vec3( 0.3, 0.12, 0.05 ) : vec3( 0.06, 0.035, 0.015 ) );
    reflectedLight.directDiffuse += irr * BRDF_Lambert( material.diffuseColor );
    if ( hKind > 2.5 && hKind < 3.5 ) {   // (metal's highlight: one crisp painted band, pale)
      float nh = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) );
      reflectedLight.directSpecular += directLight.color * smoothstep( 0.9, 0.92, nh ) * step( 0.0, nl ) * mix( material.diffuseColor, vec3( 1.0, 0.95, 0.85 ), 0.6 ) * 0.5;
    }
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Hero`;

// Metal's side away from the lights catches the sky, cool, most at a glancing angle (a painter's blue in a bronze's
// shadow): from the light the sky gives this point, so none in a cave or by night
const SKY = `if ( hKind > 2.5 && hKind < 3.5 ) reflectedLight.indirectSpecular += mix( material.diffuseColor, vec3( 0.3, 0.42, 0.6 ), 0.6 ) * dot( irradiance + iblIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) * RECIPROCAL_PI
    * ( 0.05 + 0.3 * pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.0 ) ) * ( 1.0 - hLit );`;

// A material of the hero's: map and colour as before, rough and not metal (metal is painted, not reflected), the
// shader painted as above. key: its program's; U: its own uniforms; pars: their GLSL declarations; sort: GLSL run on
// the colour from the map (q its uv), which recolours it and sets hKind
export function heroMaterial({ map, color = 0xffffff, key, U = {}, pars = '', sort, side = THREE.FrontSide }) {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 1, metalness: 0, side });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, PIXEL_U, GORE_U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vRestN = aRestN;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec2 q = vMapUv; ${sort} }\ndiffuseColor.rgb = hPaint(diffuseColor.rgb);`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${LIGHT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SKY}`);
  };
  m.customProgramCacheKey = () => key;
  m.userData.look = U; return ownTexels(m);
}

// Where each point of the hero lies in the rest pose (in the hero's frame, metres) and the way it faces there, with how
// concave the surface is round it (aRest.w: + in a fold or crease, - on a ridge or bevel), for the painted detail. Once
// per body, after it is dressed, standing in its rest pose; frame: the hero's own group.
export function restLook(meshes, frame) {
  frame.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert(), v = new THREE.Vector3(), n = new THREE.Vector3(), mw = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const m of meshes) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, k = P.count; if (!N) continue;
    const rest = new Float32Array(k * 4), rn = new Float32Array(k * 3); nm.getNormalMatrix(mw.multiplyMatrices(inv, m.matrixWorld));
    for (let i = 0; i < k; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv); rest[i * 4] = v.x; rest[i * 4 + 1] = v.y; rest[i * 4 + 2] = v.z;
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); rn[i * 3] = n.x; rn[i * 3 + 1] = n.y; rn[i * 3 + 2] = n.z;
    }
    hollows(g, rest, rn);
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.setAttribute('aRestN', new THREE.BufferAttribute(rn, 3));
  }
}
// How concave the surface is at each point: the mean of how far its neighbours rise over the plane it faces (their
// direction against its normal). The points split at a seam or a hard edge are taken together (welded by place, their
// normals averaged), so a bevel's edge counts as a ridge and a crease as a fold on both sides of it.
function hollows(g, rest, rn) {
  const k = rest.length / 4, weld = new Int32Array(k), at = new Map(), pos = [], nor = [];
  for (let i = 0; i < k; i++) {
    const key = `${Math.round(rest[i * 4] * 2000)},${Math.round(rest[i * 4 + 1] * 2000)},${Math.round(rest[i * 4 + 2] * 2000)}`;
    let w = at.get(key); if (w === undefined) { w = pos.length / 3; at.set(key, w); pos.push(rest[i * 4], rest[i * 4 + 1], rest[i * 4 + 2]); nor.push(0, 0, 0); }
    weld[i] = w; nor[w * 3] += rn[i * 3]; nor[w * 3 + 1] += rn[i * 3 + 1]; nor[w * 3 + 2] += rn[i * 3 + 2];
  }
  const W = pos.length / 3, sum = new Float32Array(W), cnt = new Float32Array(W);
  for (let w = 0; w < W; w++) { const l = Math.hypot(nor[w * 3], nor[w * 3 + 1], nor[w * 3 + 2]) || 1; nor[w * 3] /= l; nor[w * 3 + 1] /= l; nor[w * 3 + 2] /= l; }
  const I = g.index ? g.index.array : Array.from({ length: k }, (_, i) => i);
  const side = (a, b) => {
    const dx = pos[b * 3] - pos[a * 3], dy = pos[b * 3 + 1] - pos[a * 3 + 1], dz = pos[b * 3 + 2] - pos[a * 3 + 2], l = Math.hypot(dx, dy, dz); if (l < 1e-6) return;
    sum[a] += (dx * nor[a * 3] + dy * nor[a * 3 + 1] + dz * nor[a * 3 + 2]) / l; cnt[a]++;
  };
  for (let t = 0; t + 2 < I.length; t += 3) { const a = weld[I[t]], b = weld[I[t + 1]], c = weld[I[t + 2]]; side(a, b); side(b, a); side(b, c); side(c, b); side(a, c); side(c, a); }
  for (let i = 0; i < k; i++) { const w = weld[i]; rest[i * 4 + 3] = cnt[w] ? sum[w] / cnt[w] : 0; }
}
