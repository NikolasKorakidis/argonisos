# The far view: the plan

> Status: built (18 December 2026): phases 1 to 4 (`world/farlight.js`, `terrSun` in `render/core.js`, the aerial
> perspective in `render/atmosphere.js`). What is left is under "Later, or not at all".

The player asked for better graphics, "especially the ones that show far away, like trees and mountains", using the
latest that three.js and the best three.js projects do. This page is about the far view: the land from 200 m out to
the sea's horizon 1.5 km and more away, the woods on it, Olympos and the island's ridges, and where the sky meets the
land. It lists what looks weak today, what we take from which project and why, the phases in order of what they give
for what they cost, the performance budget, and what the three.js upgrade (WebGPU and TSL) would make easier later.

We stay on three.js r160's `WebGLRenderer` for this work. The upgrade is being tried separately; where a phase would be
easier after it, this page says so.

## What we already have

The bands of trees (full trees to 75 m, light meshes to 180 m, hemi-octahedral impostors lit like the near trees to
600 m; on Ultra 130, 340 and 1,400 m), the player's mist (clear to 60 m, half the view hidden by 100 m), the scene's
linear fog (from 300 to 2,400 m on a clear day), the valley mist, the haze towards the sun, cloud shadows, the woods'
haze, two shadow cascades (64 and 220 m; on Ultra 96 and 520 m), and a sky dome whose horizon colour the sea melts into.

## What looks weak (screenshots, 18 December)

Taken on High and Ultra at 1280×720 from the beach looking at Olympos 1.3 km away, across the meadows of Pedias into the
woods, from 30 m over Olympos's shoulder looking across the island, at noon, at dusk, at first light and under cloud.

1. **The land casts no shadow anywhere.** The terrain doesn't cast into the shadow maps, and past the far map's 220 m
   nothing does. Olympos throws no shadow at dusk, a ridge never shades the valley behind it, and the woods past 220 m
   cast nothing onto the meadows beside them. At a low sun, the hour when a far view should look best, the land has no
   depth at all: one even pink wash from the shoulder of Olympos.
2. **Far slopes are lit by coarse facets.** The terrain's normals come from each patch's own grid: 2 m near you, but 16
   to 32 m a kilometre away. Olympos from the beach is a smooth dark cone, its gullies and ribs gone; the far ridges are
   flat grey shapes.
3. **The woods stop where the impostors stop.** On High no tree is drawn past 600 m (the impostors shrink away from 470
   m). From the shoulder of Olympos the forests end half-way across the island and the far woods are bald, pale green
   ground: a wood on a far hill reads as a meadow. Ultra holds them to 1.4 km, but the far side of the island from the
   summit is bald there too.
4. **The distance is grey, not blue.** Past the player's mist everything sinks into one grey-teal: the mist (the sky's
   horizon colour, 50% from 100 m on) over the scene's fog (its own colour, growing linearly to 2,400 m). A ridge 300 m
   off and one 1.2 km off differ only in how grey they are; their shaded sides don't turn blue as real distance does, and
   their sunlit sides don't warm. At dusk it's one pink veil from 100 m to the horizon.
5. **The far meadows are flat paint.** Past the grass, the meadows are one even lime. No fields of darker and lighter
   ground, nothing to give the eye scale.

What's fine and stays: the sea's horizon (it melts into the sky's own colour), the impostors' look up close to where
they start, the mist's job of hiding where the bands hand over, and the hour's colours.

## What the best three.js work does, and what we take

- **agargaro's octahedral impostors** ([repo](https://github.com/agargaro/octahedral-impostor),
  [forum](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735)): a normal and depth atlas, three views
  blended with each projected onto its own plane, lit live by the scene's lights; 200k trees, impostors from 100 m. **We
  already do this** (`impostors.js`, built in November along the same lines). Nothing to take but one note: switching by
  screen size rather than distance; our bands stay distance-based because the mist hides them.
- **bkhan23544's impostor trees** ([repo](https://github.com/bkhan23544/threejs-impostor-trees)): terrain in 2, 8 and 48 m
  bands; per-vertex shade baked into the impostors (we do the same, `canopyShade`). Shows that a far band of terrain at a
  coarse grid is fine *if* its shading comes from somewhere finer. **We take: light far ground from a fine world normal
  map, not the coarse patch's own normals** (phase 1).
- **VictorZakharov's three.js nanites** ([repo](https://github.com/VictorZakharov/threejs-nanites)): cluster LOD to 65 km,
  each coarser level of a tree keeping half its leaf cards and growing them (as our mid band does). Their reach needs
  WebGPU compute; not for r160. **Nothing to take now**; noted under the upgrade.
- **ahzs645's three.js worldgen** ([repo](https://github.com/ahzs645/threejs-worldgen)): the far forest and the ground under
  it share one exposure (`canopyEV`), so a far wood never reads brighter or darker than the ground it stands on, and
  the far forest's density comes from the same grid the trees do. **We take: paint the woods onto the far ground from
  the same density the trees are laid out by, in the trees' own colour and light** (phase 2).
- **takram's three-geospatial atmosphere** ([repo](https://github.com/takram-design-engineering/three-geospatial/tree/main/packages/atmosphere))
  and Hillaire's sky atmosphere ([paper](https://diglib.eg.org/handle/10.1111/cgf14050)): aerial perspective as a pass
  over the depth, with the light's extinction different for each colour (red least, blue most). The library itself is
  tied to the Earth's real scale and coordinates, where a 3 km island would show almost none of it. **We take the
  formulas, not the library**: a height-integrated optical depth along each line of sight (Íñigo Quílez's
  [fog](https://iquilezles.org/articles/fog/)), extinction per colour channel so distance turns blue before it turns pale,
  and the in-scattered light taken from the sky in the same direction, so a mountain can never stand brighter than the sky
  behind it ([runevision](https://blog.runevision.com/2025/06/notes-on-atmospheric-perspective-and.html)) (phase 3).
- **Distant terrain in games** (Horizon reduces its far land to a height map; Cesium's fog): far shadows from a
  height-field horizon map rather than a shadow map; macro colour from a world texture at metres per texel, breaking up
  any tiling and giving scale. **We take both** (phases 1 and 4).

## The phases, in order of what they give for what they cost

### Phase 1: the land's light (terrain shadows and a fine far normal): built

- **A shadow-height map of the whole island**, drawn on the card from the water's height texture and the woods texture
  (a pass over a 1024² target; the worker pool was too slow at 7 µs a height): for each 3.5 m texel, the height below which
  the sun can't reach (the highest of the land, and the woods' crowns, between it and the sun, less the sun's drop over
  the distance). Every lit material looks it up once in the sun's shadow (`sunCascades` in `core.js`) and takes the sun
  away below that height, softly. So Olympos shades the land behind it at dusk, ridges shade the valleys, and a crown on
  a hillside stays lit while the floor under it doesn't. It is drawn again as the sun moves (every 0.3°, the newest two
  kept and blended by how far the sun has gone from one to the next), and once the height texture comes at load. It only takes the sun away: the sky's light
  stays, so the shade of a mountain is blue, not black.
- **A world normal map** (4 m texels, a Sobel over the height texture, drawn once at load): the far terrain is lit by it rather than by
  its coarse patch's normals, faded in from 60 m out, so Olympos keeps its gullies and the ridges their folds a kilometre
  away.
- Cost: one texture look in every lit pixel, one more on the far terrain; the bake one full-screen pass of up to 64
  steps over 1024² every 0.3° of sun (about every two and a half seconds of play; none while the hour is held); 8 MB
  and 4 MB of textures.

### Phase 2: the far woods (canopy on the land past the trees): built

- Past where the impostors shrink away, the ground under the woods is painted as a canopy: crowns in clumps the size of
  the trees' own, in the woods' leaf colour, darker between them, lit by the normal map and shaded by phase 1's map. The
  ground there is raised to about two-thirds of the trees' height, coming up over the same span the impostors shrink
  away, so the far woods keep their bulk and a wooded ridge its height.
- From the same density the trees are laid out by (the woods texture, `terrain-worker.js woodsTexture`), so the
  painted woods stand exactly where the real ones do when you come closer.
- Built in `farlight.js farGround`, on the terrain's own material: the crowns' clumps from the floor texture's moss
  noise (some 7 m across), the groves' tones from the rock texture's broad one; the canopy 12 m up.
- Cost: one look in the woods texture per terrain vertex, three texture looks per far terrain pixel; nothing new to draw.

### Phase 3: aerial perspective: built

- In the atmosphere pass: the light lost along the line of sight, for each colour channel (blue lost first), through air
  that thins with height (so the view down from Olympos is clearer than the view along the valley floor), and the
  light gained, the sky's own colour in that direction, warmer towards the sun. It replaces the scene's flat linear
  fog on a clear day (the scene's fog stays for the weather's fogs and for Low, which has no post-processing).
- Nothing in it depends on where the player stands, only on the line of sight (the light suite's rule).
- Cost: some 25 arithmetic operations a pixel in a pass we already draw.
- Built in `atmosphere.js` (`apK`, `apH`, `apBeta`, `apSun`; strengths in `AIR`): 0.25 per kilometre at sea level, the
  air's density halving every 220 m up (`apH` 320), blue lost about two and a half times as fast as red. The scene's
  fog is pushed back on a clear day by the same share (`AIR.apFog`, in `main.js`), and both thin with a low sun
  (`apShare`): at dusk the warm haze already fills the distance, and a blue veil laid over it greyed the gold.

### Phase 4: the far ground's macro variation: built

- A broad variation in the meadows' and the slopes' colour past the grass (darker and lighter fields, greener in the
  hollows, drier on the ridges), from the world's own noise at 30–200 m scales, faded in with distance so nothing changes
  near you.
- Cost: two texture looks on the far terrain.
- Built in `farlight.js farGround`, faded in where the far normals are (100–180 m, Ultra 160–280): brightness from the
  rock and floor textures' broad noise at about 200 m and 100 m, and the hollows and crests from the height texture
  (the height against the mean of four points 28 m round it; five looks in all, only on the far, bare, unwooded ground).
  Seen from a height the meadows break into broader fields; from the ground the mist hides most of it.

### Later, or not at all

- A third shadow cascade (the far map's trees out to 600 m): with phase 1's map the land's own shadows reach everywhere;
  the trees' own past 220 m are what's left, and the woods' shade in phase 2 covers most of it.
- Shadows of the clouds that match the clouds (they're noise today): needs the cloud layer's own map.
- Ridges' silhouettes from tree tops (a ragged edge where a far wooded ridge meets the sky): the raised canopy gives the
  bulk; the ragged edge would need the impostors to reach the horizon.

## The performance budget

- **Medium must not get slower** beyond noise at the perf suite's places (draw calls the same; render time within
  0.3 ms). High likewise within 0.5 ms; Ultra may spend up to 1 ms more.
- Measured at fixed places with the render timed uncapped (20 renders back to back, the GPU finished), on Medium, High and
  Ultra, before and after each phase, with the machine's load noted (other GPU work on the machine makes the numbers
  meaningless; they are taken again on a quiet moment).
- No new shader may compile after load: the bakes are data, the materials are patched once.
- Bakes are passes on the card over textures it already holds (the world's heights, the woods); nothing new is sent to it.

## What the three.js upgrade (WebGPU, TSL) would make easier later

- **One aerial perspective for every material**: TSL's `scene.fogNode` takes any node function, so phase 3 could run in
  every material's own shader (exact depth, no post pass, the sea and the transparent things included) rather than in
  the post pass over the depth. Its built-in `exponentialHeightFogFactor` is only a squared exponential, so we would
  still write our own.
- **Global textures without tricks**: TSL nodes can read a shared texture from any material; today phase 1's map
  reaches every lit material through the shader chunks and a sampler array in three's built-in uniform sets (so all
  materials share it by reference).
- **Compute shaders** (WebGPU only): the shadow-height map could be made every frame rather than every 0.3° of sun, and
  the impostors culled and sorted on the GPU, so the woods could reach the
  horizon (as the nanites demo's do).
- **`BatchedMesh` with per-instance LOD** (`@three.ez/batched-mesh-extensions`, in the official examples from r168 on):
  the far woods as true trees at a low LOD in one draw, rather than impostors over a painted canopy.
- **Soft shadows (r182) and `RenderPipeline` with multiple targets** (depth and normals together): GTAO and screen-space
  shadows for the far land from the normals, which our depth-only passes can't do.
- What it would cost us: every patched material (wind, wetness, ground, grass, the sun's cascades, the atmosphere,
  impostors) rewritten in TSL; WebGPU's own speed for scenes like ours has been reported lower than WebGL's as late as
  r182. So it waits for the upgrade's own trial.

## Checking each phase

Before and after screenshots at the same places and hours (`tools/shots.mjs`, or a script on `tests/lib/harness.mjs`),
looked at by eye: a change that doesn't clearly look better doesn't ship. Then `npm run check`, the `light` suite (nothing
in the air may depend on where the player stands), `perf`, `visual` (pictures that changed because the look was meant to
change are accepted with `npm run test:update` only after looking at `tests/reports/visual.html`), and `woods` and
`world` if flora changes (the world's layout doesn't change in any of these phases).
