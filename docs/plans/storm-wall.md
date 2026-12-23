# The storm wall, as a supercell

> Status: built in Patch 45 (23 Dec 2026). Code: `src/world/stormwall.js` (where it stands, its light, lightning and
> passes) and `src/world/storm-shader.js` (its shape, march and light). Held by `tests/suites/storm.mjs`.

## What was asked
The user, 23 Dec 2026: "The storm is still like really old and is not visually as good as the rest of the game… bring
everything to the next level… best practices in the world." And from before, still kept: three slender bands wheeling
round it in true circles, one over another (14 Nov); from the summit it lies in the haze like the rest (21 Nov); its
lightning's channel in blocks and everything else about it smooth (22 Dec).

## What was wrong with the old one
- A soft cut-out: one size of blur, no cauliflower heads, so nothing told how big it was.
- No light from a side: blotches of grey, washed pale by day and fog-brown at dusk, with white smears at its foot by night.
- A hollow notch in its top with sky in it, ragged teeth where an anvil should be, bands like rubber tubes.
- Close to, a featureless gradient, a bright band of mist and a hard line at the horizon.

## What a real one looks like (National Weather Service spotter guides, NOAA)
From the ground up: rain and torn scud under a flat, dark base; a **shelf cloud** in tiers jutting out before it; a tower
of hard-edged cauliflower heads, wound about by its own turning (**striations**); an **anvil** of ice spreading from its
top, smooth and thin at the rim; and an **overshooting top**, a dome through the anvil over the updraught. Lit from the
side, its heads bright and its clefts slate; underneath nearly black, greenish-blue. All of that is in `macro` and `envAt`.

## How the best draw one, and what was taken
- **Guerrilla, "Nubis, Evolved" (SIGGRAPH 2022) and "Nubis Cubed" (2023)**: clouds you fly round, among them Horizon's
  storm. Taken: the shape as a distance, so a ray strides by how far the cloud is and slows at its skin; heads on the
  crests of bigger heads (round-headed Worley noise, `heads`); the light kept in a coarse 3D grid worked out over many
  frames; the sky's light from how deep a place lies; lightning as light inside the volume seen through its clefts.
- **Hillaire, Frostbite (2016) and Unreal (2020)**, with **Wrenninge's octaves**: light scattered many times taken as three
  weakening copies of the first, so thick cloud glows a little and doesn't go to soot.
- **Quarter-pixel marching with reprojection** (Horizon Zero Dawn onward): one pixel in four each frame. Here what was
  kept is looked for where that part of the *turning* storm stood a frame ago, and held to what is round it now.

## How it is made
1. **The field** (`buildField`): how far each place is inside the marsh's border, and the ground under it. The same as before,
   so where the wall stands and where it pushes you back have not moved.
2. **The shape** (`macro`, the same in the shader and in JS for placing bolts): foot, shelf (150 m out, 44 to 250 m up),
   tower to 860 m leaning out, anvil 560 m out, dome some 500 m more over the middle. The three bands are part of it.
3. **The lumps** (`envAt`): lobes of 400 m, billows of 160, heads of 54 and, within 800 m, of 15. Each size turns as one body at
   its own pace (2 to 6 m/s at the wall) and rolls upward, so it never shears apart.
4. **Under the shelf**: rain in curtains, rags of scud, dust off the land or spray off the sea.
5. **The light's grid** (64 × 80 × 32): sun, sky, and how far off the nearest cloud can be. Two layers a frame.
6. **The march** (a quarter of the frame each way) and **the resolve** (half). It is marched as if nothing stood before it;
   the atmosphere pass hides it, pixel by pixel at full size, by three distances kept with it (`stormHid`).
7. **Lightning** (`lightning.js`, unchanged) lights it from within; the bolts are drawn after, as before.

## What it costs
Counted in looks into its textures a ray (the same on every machine), with one ray to sixteen pixels in both:

| View (960 × 540 or more, High) | Old | New |
| --- | --- | --- |
| From the summit | 49 | 60 |
| Across the meadows (1300 m) | 44 | 53 |
| At the shelf's edge (420 m) | 103 | 128 |
| Under the shelf (140 m) | 178 | 184 |
| At its face (30 m) | 223 | 154 |
| From the sea (450 m) | 98 | 88 |

The old one also drew its bands as see-through meshes, kept the depth every frame and blurred itself with a dear filter
in the frame's own pass; those are gone, so a whole frame of it is no dearer than it was: at 1280 × 720 on High, one after the other on a busy machine, a read-back in
each pass counted in, 5.0 to 7.7 ms for the new one's passes and 5.7 to 10.9 for the old one's, the new one less at all six.
Medium's strides are longer and at most 64 to High's 84, and it leaves out the smallest heads (a tenth to a quarter fewer
looks); Ultra takes up to 110 and keeps its picture at the full size. Low, which has no passes after the scene, has the
same great shape as a mesh (`shellGeo`), lit in its own shader. None of it is drawn while out of view.

## Things that bite
- `macro` is written twice (GLSL and JS). Change both.
- Nothing turns by a shear: a noise turned faster in the middle than at the rim is torn to threads within minutes.
- A long stride that lands inside the cloud must go back to its skin, or its strides draw hatching over it.
- An opaque pass drawn many times over without reading it back is thrown away by a Mac's card: time it with a read.
- The horizon: `asSky` in `atmosphere.js` counts what the storm covers as sky, or the grade draws a line where the sea ends.

## Sources
- https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf
- https://advances.realtimerendering.com/s2023/Nubis%20Cubed%20(Advances%202023).pdf
- Hillaire, "Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite" (2016); "A Scalable and Production Ready Sky
  and Atmosphere Rendering Technique" (2020); Wrenninge et al., "Oz: The Great and Volumetric" (2013)
- National Weather Service and NOAA, storm spotter guides (supercell structure, shelf clouds, striations)
