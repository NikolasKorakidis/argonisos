// Windows draws through Direct3D 11, which can't leave a loop or skip a branch that reads a texture with texture2D (the
// size of the read's footprint comes from the neighbouring pixels, so they must all read it): the loop is unrolled, every
// step of it run for every pixel, and both sides of the branch. The passes over the whole picture read pictures that have
// one size only, so asking for that size by name gives the very same colour and lets the card skip what a Mac skips.
// (a texture with smaller copies of itself isn't read through this inside a loop: name its level there)
export const lod0 = (src) => '#define tex0(t, uv) textureLod(t, uv, 0.0)\n' + src.replaceAll('texture2D(', 'tex0(');
