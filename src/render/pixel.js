// Texels on the surfaces (the Greek reviewer, 23 Nov: Valheim's look of low-resolution textures with nearest filtering,
// on the world's surfaces themselves, never as a filter over the picture): the detail a surface lays on in its shader
// (the stone's grain and lichen, the bark's furrows, the planks' grain, the ground's litter) is looked up on a grid of
// texels, each about the detail at its middle (filtered over half its square), so every texel is a flat patch of one
// colour and a crack still shows as a line of darker ones, while the light stays per pixel and smooth (a surface's relief
// and normals are worked out from the unsnapped detail). One uniform for every material that uses it, set by the Pixel
// texture setting (settings.js): texels per metre, 0 for none.
// Texels grow with distance (the user, 21 Dec: "every asset in different distances… a nice pixelated way to present it, same
// as we did with the Olympus mountain"): where a texel would come under a few pixels of the screen (PX_REFL, pxrefl.js: the
// picture's height / 240, the squares the water's reflections have) it is doubled, and doubled again, so a rock is made of
// squares about as big on the screen at eighty metres as at fifteen, and nothing shimmers. They nest (each four of one size
// make one of the next), and one size gives way to the next square by square, each at its own distance, never in a line.
// (Before, the snapping faded out from about 12 m and was gone by 25: all between there and the far ground was smooth.)
//   pxGrowD(q, a, b): how much smaller k gets at q, in texels, whose change across the screen is a and b: 1, 1/2, 1/4…
//   pixelSnap(p, k): p (any units) snapped to the middle of its texel, k texels to one unit of p; k 0 leaves p as it is.
//   pixelTex(map, uv, k): a texture looked up at pixelSnap(uv, k), filtered over the whole texel (its mipmap for a texel
//     that size). k: texels to one unit of uv (uTexel × metres per unit; a
//     vec2 where the texture is stretched, k for each way).
// Every program that includes PIXEL_GLSL takes PIXEL_U among its uniforms.
import * as THREE from 'three';
import { PX_REFL } from './pxrefl.js';
import { paintTiles, PAINT_N, PAINTS } from './paint.js';
import { SHADES } from './bodyshade.js';

export const PIXEL = { off: 0, mild: 16, strong: 8, art: 10 };   // (the setting's choices, texels per metre: at seven, as first tried, a rock's cracks and the bark's furrows were lost in the squares)
// ---- Pixel art (the user, 21 Dec: "another option… pixel art… the whole game full pixel art, same as Valheim… a rock,
// no other texture, just a pixel art texture"): the fourth choice of the setting, on top of the texels. What pixel artists
// do by hand, done per texel (docs/plans/pixel-surfaces.md): the light worked out once for each texel, at its middle (the
// way there on the screen from the derivatives, the position, the normal and the shadow's coordinates moved along it, in
// core.js's light), so a shadow's edge is a staircase of texels; the sun's share in a few steps, the shade cooler and the
// light warmer; each colour on a palette, its lightness in steps a third of an octave apart (the steps' edges following
// clusters, not smooth contours); stone painted as a pixel artist paints it (slabs lit on their upper left and dark on their
// lower right, a crack a dark texel with a lit lip beside it, a few tones of one hue-shifted ramp) instead of the realistic
// texture; the far trees and the mist in steps too. PX_ART: [on, steps an octave, 0, 0], shared by reference with every
// lit material (core.js puts it in three's own uniforms; an array is never copied). PXA_GLSL is in every fragment shader
// (three's dithering chunk, core.js, and PIXEL_GLSL), declared once; what it does only where PXA_ON is defined (pxaMat).
export const PX_ART = new Float32Array([0, 3, 0, 0]);
// The painted surfaces (render/paint.js: rock, marble, plaster, earth), a layer each. Filtered, and always looked up at a
// texel's middle (pxPaint), so each texel is one flat colour and only the pixel its edge crosses is shared by two
const PAINT_TEX = (() => { const t = new THREE.DataArrayTexture(Uint16Array.from(paintTiles(), THREE.DataUtils.toHalfFloat), PAINT_N, PAINT_N, PAINTS.length); t.type = THREE.HalfFloatType;   // (half floats: in steps of a 255th, the heights' slopes were stairs, and the light on them stripes)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
export const PIXEL_U = { uTexel: { value: PIXEL.mild }, uPxA: { value: PX_ART }, uPxS1: PX_REFL, uPaint: { value: PAINT_TEX } };
// (its code is in the programs only while it is on: every material that has any of it is listed here (weakly) and given
// the PXA_ON define then, a program of its own, so the other choices draw with the programs they had and cost no more;
// switching builds them all again, settings.js warming them behind the scenes)
const ART_MATS = new Set();
export function pxaMat(mat) {
  if (PX_ART[0]) (mat.defines ||= {}).PXA_ON = '';
  ART_MATS.add(new WeakRef(mat)); return mat;
}
export function setPixelArt(on) {
  if (!!PX_ART[0] === on) return false;
  PX_ART[0] = on ? 1 : 0;
  for (const r of ART_MATS) { const m = r.deref(); if (!m) { ART_MATS.delete(r); continue; } if (on) (m.defines ||= {}).PXA_ON = ''; else if (m.defines) delete m.defines.PXA_ON; m.needsUpdate = true; }
  return true;
}
export const PXA_GLSL = `
  #ifndef PXA_DECL
  #define PXA_DECL
  uniform float uPxA[4];
  vec2 pxaD = vec2(0.0); float pxaK = 0.0; vec4 pxaSh0 = vec4(0.0), pxaSh1 = vec4(0.0);   // (the way to the texel's middle on the screen, in pixels, and how much to go there; the shadow coordinates' moves, core.js)
  const vec3 PXA_LUM = vec3(0.2126, 0.7152, 0.0722);
  // (the way on the screen to the middle of the texel that q, in texels, lies in: [dq/dx dq/dy]⁻¹ (middle − q), held to
  // 64 pixels; for every fragment of the quad, outside any branch that isn't the same for all of them)
  vec2 pxaTo(vec2 q) { vec2 qx = dFdx(q), qy = dFdy(q), off = floor(q) + 0.5 - q; float det = qx.x * qy.y - qy.x * qx.y;
    return abs(det) > 1e-9 ? clamp(vec2(qy.y * off.x - qy.x * off.y, qx.x * off.y - qx.y * off.x) / det, vec2(-64.0), vec2(64.0)) : vec2(0.0); }
  // (a surface with texels of its own says where they lie, q in texels, and how far they show, k: the light is then worked
  // out at their middles)
  void pxaSet(vec2 q, float k) { pxaD = pxaTo(q); pxaK = k; }
  float pxaH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float pxaV(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pxaH(i), pxaH(i + vec2(1.0, 0.0)), f.x), mix(pxaH(i + vec2(0.0, 1.0)), pxaH(i + vec2(1.0, 1.0)), f.x), f.y); }
  // A colour on the palette: its lightness in steps of a third of an octave (n, -0.5 to 0.5, moves the step's edge, from a
  // noise over the texels, so the steps follow clusters), a touch more saturated, as pixel art's colours are
  vec3 pxaPal(vec3 c, float n) {
    #ifndef PXA_ON
      return c;
    #endif
    float l = max(dot(c, PXA_LUM), 1e-5), q = floor(log2(l) * uPxA[1] + 0.5 + n); vec3 k = c * (exp2(q / uPxA[1]) / l);
    return max(mix(vec3(dot(k, PXA_LUM)), k, 1.2), 0.0);
  }
  // One ramp of five tones round a colour (t 0 to 4, 2 the colour itself): the dark ones cooler, towards blue and violet,
  // the light ones warmer, towards yellow, as pixel artists shift hue along a ramp
  vec3 pxaRamp(vec3 c, float t) {
    float s = t < 0.5 ? 0.5 : t < 1.5 ? 0.72 : t < 2.5 ? 0.92 : t < 3.5 ? 1.12 : 1.36;
    vec3 h = t < 2.0 ? mix(vec3(0.84, 0.9, 1.16), vec3(1.0), t * 0.5) : mix(vec3(1.0), vec3(1.08, 1.03, 0.86), (t - 2.0) * 0.5);
    return c * s * h;
  }
  // Stone as a pixel artist paints it, on texels q (the texel's middle, in texels) of a face, slabs S texels across: each slab
  // a tone of its own, lit on its upper left and darker on its lower right, the texels along its lower right edge the
  // crack's dark line and those along its upper left a lit lip, a rare speckle; up is +q.y. The tone on pxaRamp's scale.
  float pxaStone(vec2 q, float S) {
    vec2 g = q / S, gi = floor(g), v1 = vec2(0.0), id = vec2(0.0); float f1 = 9.0, f2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = gi + vec2(float(i), float(j)), p = c + 0.15 + 0.7 * vec2(pxaH(c), pxaH(c + 19.7)), dv = p - g; float dd = dot(dv, dv);
      if (dd < f1) { f2 = f1; f1 = dd; v1 = dv; id = c; } else if (dd < f2) f2 = dd;
    }
    float hs = pxaH(id + 3.1), t = hs < 0.15 ? 1.0 : hs < 0.85 ? 2.0 : 3.0;
    float lit = dot(-v1, vec2(-0.6, 0.8)) * 2.2;   // (where in the slab: its upper left corner lit, its lower right in shade)
    t += lit > 0.8 ? 1.0 : lit < -0.9 ? -1.0 : 0.0;
    if ((sqrt(f2) - sqrt(f1)) * S < 1.0) t = dot(v1, vec2(-0.6, 0.8)) > 0.0 ? 0.0 : min(t + 1.0, 4.0);   // (on the edge: the lower right's dark line, the upper left's lip)
    float sp = pxaH(q * 1.37 + 0.5); t += sp > 0.965 ? -1.0 : sp < 0.025 ? 1.0 : 0.0;
    return clamp(t, 0.0, 4.0);
  }
  #endif
`;
export const PIXEL_GLSL = `${PXA_GLSL}
  uniform float uTexel; uniform vec2 uPxS1; uniform mediump sampler2DArray uPaint;
  // (by the shorter side of what a pixel covers of the surface, so looking along the ground the texels don't smear wide, but
  // never so small that one is less than a pixel or so deep)
  float pxGrowL(vec2 q, float la, float lb) {
    float L = log2(max(max(min(la, lb) * max(uPxS1.x, 1.0), max(la, lb) * 0.75), 1e-6)); if (L <= 0.0) return 1.0;
    float n = floor(L); vec2 c = mod(floor(q * exp2(-n - 1.0)), 1024.0); vec3 h = fract(vec3(c.xyx) * 0.1031); h += dot(h, h.yzx + 33.33);
    return exp2(-n - step(fract((h.x + h.y) * h.z), L - n));
  }
  // (how much a face looks along each axis, to choose the plane its texels lie on: weighed unevenly, since a face modelled at
  // just 45 degrees tipped from one plane to the other with the rounding, and flickered whole)
  vec3 pxFace(vec3 n) { return abs(n) * vec3(1.0, 1.09, 1.19); }
  float pxGrowD(vec2 q, vec2 a, vec2 b) { return pxGrowL(q, length(a), length(b)); }
  float pxGrowW(vec2 a, vec2 b) { float la = length(a), lb = length(b); return exp2(-max(0.0, floor(log2(max(max(min(la, lb) * max(uPxS1.x, 1.0), max(la, lb) * 0.75), 1e-6)) + 0.5))); }
  // (how strong the texels' own tones are, once grown g: less the further off, or a far wall is a chequerboard)
  float pxEase(float g) { float n = -log2(g); return 1.0 - 0.6 * clamp(n / 2.5, 0.0, 1.0) - 0.15 * clamp((n - 3.0) / 2.0, 0.0, 1.0); }
  // The texels' own tones over a surface, q in texels already grown by g: each its own (j how far it strays), over patches
  // of three tones blot texels across (b how far apart) with darker texels along their edges (e), in runs streak texels
  // long up q.y; the mean kept (pxSurface below, for the materials with a shader of their own)
  float pxTone(vec2 q, float g, float j, float b, float blot, float e, float streak) {
    vec2 c = mod(floor(q), 4096.0), pk = 1.0 / vec2(blot, blot * max(1.0, streak * 0.5));
    float L = floor(pxaV((c + 0.5) * pk) * 3.0), E = L != floor(pxaV((c + vec2(1.5, 0.5)) * pk) * 3.0) || L != floor(pxaV((c + vec2(0.5, 1.5)) * pk) * 3.0) ? 1.0 : 0.0;
    return 1.0 + ((1.0 + j * (pxaH(vec2(c.x, floor(c.y / max(streak, 1.0)))) - 0.5) + b * (L - 1.0) * 0.5) * (1.0 - e * E) / (1.0 - e * 0.25) - 1.0) * pxEase(g);
  }
  // A painted surface (render/paint.js), layer i of it: Q in texels, grown by g already (pxGrowL), w how many of those a pixel
  // covers. A grown texel is the mean of those it stands for (the mipmap of its size). r the tone, 1 the surface's own
  vec4 pxPaint(vec2 Q, vec2 w, float g, float i) {
    vec2 e = floor(Q + 0.5); vec4 t = textureLod(uPaint, vec3((e + clamp((Q - e) / max(w, vec2(1e-4)), -0.5, 0.5)) / (${PAINT_N}.0 * g), i), -log2(g)); return t; }
  // (the same smooth, for its relief: q in texels not grown)
  vec4 pxPaintS(vec2 q, float i) { return textureGrad(uPaint, vec3(q / ${PAINT_N}.0, i), dFdx(q) / ${PAINT_N}.0, dFdy(q) / ${PAINT_N}.0); }
  vec3 pxPaintHue(float b) { return 1.0 + 0.16 * (b - 0.5) * vec3(1.0, 0.15, -1.0); }
  // A colour in even steps of lightness, n to an octave (o, -0.5 to 0.5, a dice of the texel's: where the steps meet), for
  // what is all soft gradients: the clouds and the storm
  vec3 pxSteps(vec3 c, float n, float o) { float l = max(dot(c, PXA_LUM), 1e-5); return c * exp2(floor(log2(l) * n + 0.5 + o) / n) / l; }
  vec2 pixelSnap(vec2 p, float k) { if (k <= 0.0) return p; float g = k * pxGrowD(p * k, dFdx(p) * k, dFdy(p) * k); return (floor(p * g) + 0.5) / g; }
  vec3 pixelSnap(vec3 p, float k) { if (k <= 0.0) return p; float g = k * pxGrowL(p.xz * k + p.y * k, length(dFdx(p)) * k, length(dFdy(p)) * k); return (floor(p * g) + 0.5) / g; }
  vec4 pixelTex(sampler2D map, vec2 uv, vec2 k) {
    vec2 dx = dFdx(uv), dy = dFdy(uv); if (k.x <= 0.0) return textureGrad(map, uv, dx, dy);
    vec2 t = 1.0 / (k * pxGrowD(uv * k, dx * k, dy * k)); return textureGrad(map, (floor(uv / t) + 0.5) * t, vec2(t.x * 0.4, 0.0), vec2(0.0, t.y * 0.4));
  }
  vec4 pixelTex(sampler2D map, vec2 uv, float k) { return pixelTex(map, uv, vec2(k)); }
  // (the same on ground laid out in the world's own metres, with l, how many texels a pixel reaches across and down, worked
  // out from the camera (PX_REACH): the place itself is so large a number out on the island that its last digit wavers, and
  // texels here and there switched size from one frame to the next)
  vec3 pixelSnapL(vec3 p, float k, vec2 l) { if (k <= 0.0) return p; float g = k * pxGrowL(p.xz * k + p.y * k, l.x, l.y); return (floor(p * g) + 0.5) / g; }
  vec4 pixelTexL(sampler2D map, vec2 uv, float k, vec2 l) {
    if (k <= 0.0) return textureGrad(map, uv, dFdx(uv), dFdy(uv));
    float t = 1.0 / (k * pxGrowL(uv * k, l.x, l.y)); return textureGrad(map, (floor(uv / t) + 0.5) * t, vec2(t * 0.4, 0.0), vec2(0.0, t * 0.4));
  }
  #define PX_REACH vec2(length(dFdx(vViewPosition)), length(dFdy(vViewPosition)))
`;
// (for a texture of its own: nearest when magnified, so each of its texels is a flat square close up)
export const nearestUp = (t) => { if (t) { t.magFilter = THREE.NearestFilter; t.needsUpdate = true; } return t; };

// ---- Texels on everything else (the Greek reviewer, 24 Nov: "if it goes on everything, characters, objects, VFX, foliage,
// ground, it will tie the game together", the trunks the sample of how it should look). Most of the game's models are
// the packs' low-poly ones, one flat colour a face from a palette in their vertices or a small atlas, so a flat colour
// snapped to texels would show nothing: each texel is given a tone of its own instead, lighter or darker and warmer or
// cooler than the face's colour (averaging out to it), over patches a few texels across with darker texels along their
// edges, as a painted low-resolution texture has (as strong as the bark's furrows: under the tone curve a tenth either
// way barely shows). pixelate(material, look) lays it on any standard or basic material (on top of any patch
// it has), one program for every material so made (the look is in its uniforms, not its code):
//   the texels lie on the face of the model's box the face turns to most (worked out per face from the screen
//     derivatives, so a facet is one patch of squares), in metres, in the model's own frame: they stick to what moves (a
//     creature's body in its rest pose, as skinned meshes are before their bones move them, a held tool, a leaf in the
//     wind) and each instance of a model has its own pattern;
//   a texture of the material's own (a painted canvas, a leaf card, a tiling marble) is looked up in texels too, at the
//     texture's size on the model (metres per unit of its uv, from the derivatives of both, as a power of two so a face's
//     triangles agree; each way only where our texel is the bigger), a leaf's outline with it; the tones then follow its
//     texels, one grid. A palette atlas, its faces' uvs gathered on a swatch, has nothing to snap and keeps the tones in
//     the model's frame;
//   a crown's leaves (map 2, PX_CROWN) take their tones from one grid over the whole tree, on the side of it you see, not
//     each card from its own, which was a noise of little squares every which way; their outlines still step on the card;
//   the light stays smooth (nothing here touches the normal), the texels grow with distance (pxGrowD, above), and it all
//     goes with the Pixel texture setting: Off draws the material as it was.
// (look: j how far each texel's tone strays from its neighbours'; b how far the patches' do (three tones, a patch blot
// texels across, longer up the face where it streaks); edge how much darker the texels along a patch's edge are, a
// line a texel wide like a crack or a painted stroke's edge; hue how far a texel leans warm or cool; streak texels run
// together up the face in streaks that long; paint a painted surface in place of all these (render/paint.js), soft how far the material's own texture gives way to its mean colour under it; map 0 leaves the material's own texture smooth, 2 snaps a cut-out's outline too;
// dense: texels to the world's, 2 for small things)
export const PX_LOOK = {
  grain: { j: 0.16, b: 0.32, blot: 4, edge: 0.3, hue: 0.1 },                  // (painted things: pots, plaster, cloth, sacks, the packs' props)
  // (stone, plaster and marble are painted (render/paint.js), not diced: the user, 21 Dec, "the textures look really ugly".
  // Stone with a drawing of its own, blocks or flags, gets only the marble's soft wear over it, or crevices ran across its
  // blocks; bare stone the rock's broken faces. Twice the world's density: a drawing needs the texels)
  stone: { j: 0.28, b: 0.4, blot: 5, edge: 0.42, hue: 0.06, dense: 2, paint: 'rock' },
  wood: { j: 0.4, b: 0.3, blot: 3, edge: 0.3, hue: 0.08, streak: 6, dense: 2, paint: 'wood' },        // (the grain running up a post or along a plank)
  metal: { j: 0.14, b: 0.22, blot: 5, edge: 0.2, hue: 0.04 },
  leaf: { j: 0.3, b: 0.4, blot: 2.5, edge: 0.2, hue: 0.2, map: 2 },         // (each texel of a crown its own green, some yellower, some bluer, in clumps across the whole crown: PX_CROWN)
  sprig: { j: 0.16, b: 0.26, blot: 3, edge: 0.08, hue: 0.16, map: 2, dense: 2 },   // (our own trees' leaves, tools/assets/trees.py: drawn leaf by leaf, so twice the texels and less dicing)
  plaster: { j: 0.1, b: 0.14, blot: 6, edge: 0.08, hue: 0.05, dense: 2, paint: 'plaster' },
  marble: { j: 0.12, b: 0.2, blot: 6, edge: 0.16, hue: 0.04, dense: 2, paint: 'marble' },
  plant: { j: 0.24, b: 0.34, blot: 2, edge: 0.3, hue: 0.2 },                 // (the shrubs, ground cover and pickups)
  fur: { j: 0.5, b: 0.2, blot: 3, edge: 0.16, hue: 0.08, streak: 3 },        // (the animals' coats: short streaks of hair)
  hide: { j: 0.34, b: 0.4, blot: 4, edge: 0.4, hue: 0.08 },                  // (the giants and the bosses: a cracked, leathery hide)
  // (the Chimera's, sculpted and painted finely already: a grain over it, not patches that would break up what is drawn)
  coat: { j: 0.3, b: 0.12, blot: 3, edge: 0.06, hue: 0.03, streak: 4, dense: 2 }, scales: { j: 0.2, b: 0.08, blot: 2, edge: 0.05, hue: 0.03, dense: 2 }, wet: { j: 0.14, b: 0.06, blot: 2, edge: 0.04, hue: 0.02, dense: 2 },
  flame: { j: 0.5, b: 0.3, blot: 2, edge: 0, hue: 0.16 },                    // (a fire's flames and embers: flickering squares)
  // (gear: weapons, tools and shields, in the hand or on the ground. Small things, a blade a few centimetres across, so
  // at the hero's density, twice the world's, as his armour is (hero-look.js), and as strong as the bark's furrows: the
  // user, 26 Nov, on the world's own six-centimetre texels, "on the armours, shields and weapons it is not really there")
  gear: { j: 0.46, b: 0.4, blot: 3, edge: 0.36, hue: 0.08, dense: 2 },
  // (petals: the flowers, lavender and mushrooms of the ground cover, a head a few centimetres across: three times the
  // world's density, so a petal is a few texels; brighter and darker texels and some warmer or cooler, as painted petals)
  petal: { j: 0.28, b: 0.3, blot: 2, edge: 0.28, hue: 0.16, dense: 3 },
};
const PX_VERT = `#include <project_vertex>
  {
    #ifdef USE_INSTANCING
      mat4 pxM = modelMatrix * instanceMatrix; vec2 pxI = floor(pxM[3].xz * 4.0);
      vec3 pxO = fract(vec3(pxI.x * 0.1031, pxI.y * 0.1137, (pxI.x + pxI.y) * 0.1379) * 97.31) * 31.0;   // (each instance its own pattern: from where it stands, so a hit tree's sway doesn't change it)
    #else
      mat4 pxM = modelMatrix; vec3 pxO = vec3(0.0);
    #endif
    vPxP = position * vec3(length(pxM[0].xyz), length(pxM[1].xyz), length(pxM[2].xyz)) + pxO;
    #ifdef PX_CROWN
      vec3 pxE = (cameraPosition - pxM[3].xyz) * mat3(pxM); vPxF = abs(pxE.x) > abs(pxE.z) ? 1.0 : -1.0;   // (which side of the tree you see)
    #endif
  }`;
export const PX_SURF_GLSL = `${PIXEL_GLSL}
  varying vec3 vPxP; uniform vec4 uPxK; uniform vec3 uPxS; uniform float uPxMap, uPxD, uPxPaint, uPxSoft;
  #define PX_DENSE uPxS.z
  #define PX_SOFT
  #ifdef PX_CROWN
  varying float vPxF;
  #endif
  vec2 pxMapK = vec2(0.0); float pxMapS = 0.0, pxMapG = 1.0;   // (the texture's texels: how many to a unit of its u and v, and how far they show; 0 none)
  float pxH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float pxV(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pxH(i), pxH(i + vec2(1.0, 0.0)), f.x), mix(pxH(i + vec2(0.0, 1.0)), pxH(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 pxSurface(vec3 c) {
    if (uTexel <= 0.0) return c;
    vec3 a = pxFace(cross(dFdx(vPxP), dFdy(vPxP)));   // (the face's own facing, flat)
    vec2 q = a.x > a.y && a.x > a.z ? vPxP.zy : a.y > a.z ? vPxP.xz + 0.37 : vPxP.xy + 0.71;
    #ifdef PX_CROWN
      q = (vPxF > 0.0 ? vPxP.zy : vPxP.xy) + 0.37;
    #endif
    float s = 1.0, drawn = 1.0; vec2 Q = q * uTexel * PX_DENSE, W = fwidth(Q); float g;
    #ifdef STANDARD
      vec2 l = PX_REACH * uTexel * uPxD; g = pxGrowL(Q, l.x, l.y);   // (from the camera: finer than the place itself, whose last digit wavers far from the island's middle, and with it the texels' size)
    #else
      g = pxGrowD(Q, dFdx(Q), dFdy(Q));
    #endif
    Q *= g; W *= g;
    #if defined( USE_MAP ) && !defined( PX_CROWN )
      vec2 mw = fwidth(vMapUv); if (pxMapK.x > 0.0 && uPxSoft <= 0.0) { s = pxMapS; g = pxMapG; W = mw * pxMapK; drawn = 0.35; }   // (a texture with a drawing of its own keeps it: only a little of the texels' own tones over it)
      Q = pxMapK.x > 0.0 && uPxSoft <= 0.0 ? vMapUv * pxMapK : Q;
    #endif
    #ifdef PXA_ON
      pxaSet(Q, s);   // (pixel art: the light at the texels' middles)
    #endif
    if (s <= 0.0) return c;
    #ifndef PXA_ON
      float layer = uPxPaint;
      #ifdef USE_COLOR_ALPHA
        layer = vColor.a < 0.5 ? 0.0 : layer;   // (props of many kinds merged in one mesh say which are rock: world/propkit.js)
      #endif
      if (layer >= 0.0) { vec4 pt = pxPaint(Q, W, g, layer); return c * pt.r * pxPaintHue(pt.b); }
    #endif
    vec2 cell = mod(floor(Q), 4096.0);
    // (the patches: a noise blot texels across, in three tones, and the texels where the tone changes to the next one's
    // over or beside it darker; each texel its own tone over that, in streaks if the look has them)
    vec2 pk = 1.0 / vec2(uPxK.z, uPxK.z * max(1.0, uPxS.x * 0.5));
    float L = floor(pxV((cell + 0.5) * pk) * 3.0), e = L != floor(pxV((cell + vec2(1.5, 0.5)) * pk) * 3.0) || L != floor(pxV((cell + vec2(0.5, 1.5)) * pk) * 3.0) ? 1.0 : 0.0;
    float j = pxH(uPxS.x > 1.0 ? vec2(cell.x, floor(cell.y / uPxS.x)) : cell) - 0.5, h = pxH(cell + 17.3) - 0.5;
    // (pixel art: the colour on the palette, and the patches three tones of its ramp, their edges a tone darker, a rare
    // texel a tone off: clusters, not noise. Flames, with no edges, keep their flicker)
    #ifdef PXA_ON
    if (uPxS.y > 0.0) {
      float t = 2.0 + (uPxK.y > 0.25 ? L - 1.0 : 0.0) - (e > 0.5 && uPxS.y > 0.2 ? 1.0 : 0.0) + (j > 0.45 ? 1.0 : j < -0.46 ? -1.0 : 0.0);
      return mix(c, pxaRamp(pxaPal(c, 0.0), clamp(t, 0.0, 4.0)) * (1.0 + 0.12 * uPxK.w * h * vec3(1.0, 0.25, -1.0)), s);
    }
    #endif
    vec3 t = (1.0 + uPxK.x * j + uPxK.y * (L - 1.0) * 0.5) * (1.0 - uPxS.y * e) / (1.0 - uPxS.y * 0.25) * (1.0 + uPxK.w * h * vec3(1.0, 0.25, -1.0));   // (0.25: about the share of texels on an edge, so the colour keeps its mean)
    return c * mix(vec3(1.0), t, s * drawn * pxEase(g));
  }
`;
// (the material's texture in texels, for map_fragment: p, a varying of where the fragment lies in metres, for the
// texture's size on the model; it sets pxMapK and pxMapS, which a shader not using pxSurface declares itself)
export const pxMapChunk = (p) => `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  {
    // (metres to a unit of u and of v, from how both change across the screen: [dp/du dp/dv] = [dp/dx dp/dy] J⁻¹; each
    // way as a power of two, so a face's triangles agree, and only where our texel is bigger than the texture's own:
    // a texture stretched along a face, or a palette's swatch, is left smooth the way it has nothing to snap)
    vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); vec3 qx = dFdx(${p}), qy = dFdy(${p}); float det = ux.x * uy.y - uy.x * ux.y;
    vec2 kk = vec2(0.0);
    if (abs(det) > 0.05 * length(ux) * length(uy) && uTexel > 0.0 && uPxMap > 0.5) {   // (not where the texture runs along a line on the face, its uv the same one way: nothing to measure)
      vec2 m = vec2(length(qx * uy.y - qy * ux.y), length(qy * ux.x - qx * uy.x)) / abs(det), k = uTexel * PX_DENSE * exp2(floor(log2(m) + 0.5)), ts = vec2(textureSize(map, 0)) * 0.7;
      kk = vec2(k.x < ts.x ? k.x : 0.0, k.y < ts.y ? k.y : 0.0);
    }
    float mg = uPxMap > 1.1 && uPxMap < 1.5 ? pxGrowW(ux * kk, uy * kk) : pxGrowD(vMapUv * kk, ux * kk, uy * kk);   // (masonry's sizes give way all at once: square by square, they left its joints ragged)
    kk *= mg; float s = kk.x + kk.y > 0.0 ? 1.0 : 0.0;   // (grown with distance, pxGrowD)
    if (s > 0.0) {
      vec2 t = 1.0 / max(kk, vec2(1e-6)), c0 = (floor(vMapUv * kk) + 0.5) * t, sn = vec2(kk.x > 0.0 ? c0.x : vMapUv.x, kk.y > 0.0 ? c0.y : vMapUv.y);
      #ifdef USE_ALPHATEST
        // (a cut-out's picture, leaves or grass, is taken at its texel's middle as it is, not averaged over the texel,
        // which would mix in the see-through parts' dark colour; with the look's map 2 its outline too, so a leaf's edge
        // steps texel by texel as a low-resolution texture's does, the steps fixed on the card; with 1 the outline stays
        // smooth, for blades thinner than a texel, which would break up, and a middle in a see-through part keeps the
        // fragment's own colour)
        vec4 c = textureGrad(map, sn, ux, uy);
        if (uPxMap > 1.5) sampledDiffuseColor = mix(sampledDiffuseColor, c, s); else if (c.a >= 0.5) sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, c.rgb, s);
      #else
        vec2 w = vec2(kk.x > 0.0 ? t.x * 0.3 : max(abs(ux.x), abs(uy.x)), kk.y > 0.0 ? t.y * 0.3 : max(abs(ux.y), abs(uy.y)));
        sampledDiffuseColor.rgb = textureGrad(map, mix(vMapUv, sn, s), mix(ux, vec2(w.x, 0.0), s), mix(uy, vec2(0.0, w.y), s)).rgb;
        // (lines, map 1.25: masonry's joints are thinner than a texel and came out dotted, there where a texel's middle fell
        // on one; so of four places over the texel the darkest counts most, and a joint runs on from texel to texel)
        if (uPxMap > 1.1) {
          vec3 lo = sampledDiffuseColor.rgb; float ll = dot(lo, vec3(0.2126, 0.7152, 0.0722));
          for (int i = 0; i < 4; i++) { vec2 o = (vec2(i < 2 ? -0.5 : 0.5, i == 0 || i == 2 ? -0.5 : 0.5) * 0.66) * vec2(kk.x > 0.0 ? t.x : 0.0, kk.y > 0.0 ? t.y : 0.0);
            vec3 q = textureGrad(map, sn + o, vec2(w.x, 0.0), vec2(0.0, w.y)).rgb; float l = dot(q, vec3(0.2126, 0.7152, 0.0722)); if (l < ll) { ll = l; lo = q; } }
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, lo, 0.75);
        }
      #endif
      if (kk.x > 0.0 && kk.y > 0.0) { pxMapK = kk; pxMapS = s; pxMapG = mg; }
    }
  }
  #ifdef PX_SOFT
    // (soft: a texture that is only blotches of the stone's own colour, stretched wherever its uv is, gives its colour and
    // no more; the painted marble is the drawing: render/paint.js)
    if (uPxSoft > 0.0) sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, textureLod(map, vMapUv, 6.0).rgb, uPxSoft);
  #endif
  diffuseColor *= sampledDiffuseColor;
#endif`;
// (a material with texels of its own, the stone's, the bark's and the planks' and the hero's, is marked by its patch and
// left as it is)
const PX = new WeakMap(), OWN = new WeakSet();
export const ownTexels = (mat) => { OWN.add(mat); return pxaMat(mat); };
const NO_SHADE = new Set(['plant', 'petal', 'sprig', 'leaf', 'fur', 'hide', 'gear', 'flame', 'grain', 'metal']);   // (what no body's soft shadow is drawn on: bodyshade.js)
export function pixelate(mat, look = 'grain', over = {}) {
  if (PX.has(mat) || OWN.has(mat)) return mat;
  const L = { map: 1, soft: 0, streak: 0, edge: 0, dense: 1, unit: 1, ...PX_LOOK[look], ...over }, crown = L.map > 1.5, shades = !crown && !NO_SHADE.has(look), base = mat.onBeforeCompile, key = mat.customProgramCacheKey() + (crown ? '|pxC' : shades ? '|pxS' : '|px'), def = crown ? '#define PX_CROWN\n' : '';
  const U = { uPxK: { value: new THREE.Vector4(L.j, L.b, L.blot, L.hue) }, uPxS: { value: new THREE.Vector3(L.streak, L.edge, L.dense * L.unit) }, uPxMap: { value: L.map }, uPxD: { value: L.dense }, uPxSoft: { value: L.soft }, uPxPaint: { value: L.paint ? PAINTS.indexOf(L.paint === 'rock' && mat.map ? 'marble' : L.paint) : -1 } };   // (unit: metres to one of the shape's own units at rest, for a skinned model whose bones resize it)
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r); Object.assign(sh.uniforms, PIXEL_U, U);
    sh.vertexShader = def + (crown ? 'varying float vPxF;\n' : '') + 'varying vec3 vPxP;\n' + sh.vertexShader.replace('#include <project_vertex>', PX_VERT);
    sh.fragmentShader = (shades ? SHADES : '') + def + sh.fragmentShader.replace('#include <uv_pars_fragment>', `#include <uv_pars_fragment>\n${PX_SURF_GLSL}`).replace('#include <map_fragment>', pxMapChunk('vPxP')).replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = pxSurface(diffuseColor.rgb);');
  };
  mat.customProgramCacheKey = () => key;
  PX.set(mat, [look, over, base === THREE.Material.prototype.onBeforeCompile]); return pxaMat(mat);
}
// The look for a material that isn't given one: what glows (flames, embers, sparks, eyes) flickers in squares, metal
// barely, the rest as painted things; null for what has no surface to show (lines, points, sprites, the depth's) or
// none of its own (water, glossy and dark, and what is see-through: a decal, a glyph)
export function autoLook(m) {
  if (!(m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial)) return null;
  if ((m.transparent && m.blending !== THREE.AdditiveBlending) || (m.isMeshStandardMaterial && m.roughness < 0.2)) return null;
  if (m.isMeshBasicMaterial || m.blending === THREE.AdditiveBlending || (m.emissive && m.emissiveIntensity > 0.5 && m.emissive.getHex() !== 0)) return 'flame';
  return m.metalness >= 0.3 ? 'metal' : 'grain';
}
export const pixelateAuto = (m) => { const l = OWN.has(m) ? null : autoLook(m); return l ? pixelate(m, l) : m; };
// (for merging what looks alike, structures.js: a material whose only patch is this one, and its look; else null)
export const pxPlain = (m) => { const q = PX.get(m); return q && q[2] ? q[0] + JSON.stringify(q[1]) : null; };
// (how many times finer than the setting's a material's texels are: tests/suites/pixel-art.mjs)
export const pxDense = (m) => { const q = PX.get(m); return q ? (q[1].dense ?? PX_LOOK[q[0]].dense ?? 1) * (q[1].unit ?? 1) : 1; };
// A copy of a material (clones lose their shader patches) given the texels the same way
export const pixelLike = (copy, source) => (PX.has(source) ? pixelate(copy, ...PX.get(source)) : copy);
// A sprite's picture in texels (the fires' smoke: k texels a metre on Mild for a sprite a metre across, so a puff is a
// cloud of squares that grow as it does), one program for every sprite so made
export function pixelSprite(mat, k = 0.75) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey() + '|pxSprite' + k;
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r); Object.assign(sh.uniforms, PIXEL_U);
    sh.fragmentShader = PIXEL_GLSL + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\n  diffuseColor *= pixelTex(map, vMapUv, uTexel * ${k.toFixed(3)});\n#endif`);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
// Stand-ins for the warm-up at load (main.js warmUp): the kinds of material in texels that first come into view later
// (a torch's flame and a campfire's, a carved or the packs' tool in hand), so their programs are ready before they're
// needed; kept, so their programs are too
let WARM = null;
export function warmPixel() {
  if (!WARM) {
    const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(0.01, 0.01);
    WARM = [
      pixelate(new THREE.MeshBasicMaterial({ color: 0xff9a30 }), 'flame'),
      pixelate(new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), 'flame'),
      pixelate(new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.85 })),
      pixelate(new THREE.MeshStandardMaterial({ color: 0x8f887e, roughness: 0.9, flatShading: true })),
      pixelate(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })),
    ].map((m) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; return o; });
  }
  return WARM;
}
