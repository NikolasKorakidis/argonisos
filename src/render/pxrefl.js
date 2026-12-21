// Reflections in squares, the effects' texels' size (render/pixfx.js), in a module of its own as core.js's light takes it
// (pixfx.js draws on over.js, which draws on core.js). FX_TEXEL: the effects' texels to the metre, the lair's flames' first.
export const FX_TEXEL = 20;
// ---- Reflections in texels (the user, 21 Dec: "the reflections from fires… pixelated… very high quality, but pixelated, also
// from rain and everything… and water"): what a surface mirrors (a fire's light and its glint, the sun's glint, the sky in
// wet ground and puddles, the river and the sea) worked out once for each square, at the square's middle, every pixel of
// it the same. Close by the squares lie on the surface, the effects' own size (the power of two nearest FX_TEXEL to the
// metre). Where one of those would be less than PX_REFL squares of the screen deep (further off, or looking low along the
// ground) they are squares of the screen instead: squares on the ground there are either thinner than a pixel, which drew
// the far water in lines right across the picture, or long smears.
//   PX_REFL.value[0]: the screen's squares' side in pixels as drawn (core.js sizes it to the picture's height; 1, each
//   pixel its own, in the Pixel art setting, whose pixels are as big already)
//   pxReflSnap(q)   q (metres across the surface) moved to its square's middle · pxReflDice() where the square is, for a
//   dice thrown once a square · pxTex(t, uv, k) a texture looked up at a square's middle, after PX_REFL_AT(P2, q)
export const PX_REFL = { value: new Float32Array([4, 0]) };
export const pxReflSize = (height, art) => { PX_REFL.value[0] = art ? 1 : Math.max(2, Math.round(height / 240)); };
const REFL_MIN = 2 ** Math.round(Math.log2(1 / FX_TEXEL));
export const REFL_GLSL = `
#ifndef PX_REFL_DECL
#define PX_REFL_DECL
uniform vec2 uPxRefl;
float pxReflSide() { return max(uPxRefl.x, 1.0); }
vec2 pxReflDice() { return floor(gl_FragCoord.xy / pxReflSide()); }
vec2 pxReflSnapD(vec2 q, vec2 a, vec2 b) {
  float n = pxReflSide(); if (max(length(a), length(b)) * n < ${REFL_MIN.toFixed(5)}) return (floor(q / ${REFL_MIN.toFixed(5)}) + 0.5) * ${REFL_MIN.toFixed(5)};
  vec2 o = (floor(gl_FragCoord.xy / n) + 0.5) * n - gl_FragCoord.xy; return q + a * o.x + b * o.y; }
// (the derivatives taken where it is called, not inside a function of a function: there, on Metal, they came out wrong)
#define pxReflSnap(q) pxReflSnapD(q, dFdx(q), dFdy(q))
// (a texture looked up at a square's middle: every pixel of the square asks for the same place, and its neighbour over the
// edge for one a square away, so the card's choice of detail (from how fast the place changes between pixels) took the
// blurriest, and the ripples went flat. PX_REFL_AT(P2, q), a statement, declares P2, q snapped, and keeps the unsnapped
// place's change across the screen; pxTex(t, uv, k) looks t up with it, k the texture's units to a unit of q)
vec2 pxGX, pxGY;
#define PX_REFL_AT(P2, q) pxGX = dFdx(q); pxGY = dFdy(q); vec2 P2 = pxReflSnapD(q, pxGX, pxGY);
vec4 pxTex(sampler2D t, vec2 uv, float k) { return textureGrad(t, uv, pxGX * k, pxGY * k); }
#endif
`;
