import * as THREE from 'three';

// What the graphics card can do that the game leans on, filled in by core.js the moment the renderer exists (before any
// texture or buffer below is made), and read by whatever makes such things. Nothing of the game imported, so the
// atmosphere pass, which core.js itself imports, can read it too.
// floatLinear: 32-bit float textures may be filtered (OES_texture_float_linear): the grass's ground texture, the water's
// and the woods' height textures are. Where they can't, the grass looks its texture up four times and blends them itself
// (grass.js) and the others go to half floats, whose filtering WebGL 2 always has.
// floatTarget: half-float buffers may be drawn into (EXT_color_buffer_float or _half_float): the scene's buffer and the
// passes' own. Where they can't, they are 8-bit (the light past white then clips, but the picture is drawn).
export const CAPS = { floatLinear: true, floatTarget: true };
// A data texture of two float channels a texel the card can filter: as it is, or turned to half floats where 32-bit ones
// can't be filtered (heights to a few centimetres near the sea, a quarter of a metre on the peak: enough for the water's
// shore and the woods' haze, the two that use it)
export function filterable(data, N, format = THREE.RGFormat) {
  if (CAPS.floatLinear) return new THREE.DataTexture(data, N, N, format, THREE.FloatType);
  const h = new Uint16Array(data.length); for (let i = 0; i < data.length; i++) h[i] = THREE.DataUtils.toHalfFloat(data[i]);
  return new THREE.DataTexture(h, N, N, format, THREE.HalfFloatType);
}
