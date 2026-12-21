# Pixel surfaces: realistic forms, pixel-art light

Status: built (21 Dec 2026). **Mild is the game's one look**, with texels that grow with distance on everything: the
asset audit below (`docs/reviews/2026-12-pixel-audit.md` has what each asset was and is). The far ground in texels
(`world/farmap.js`) was the first step of it. The setting's other choices (Off, Strong, Pixel art) are out of the menu;
their code stays, reached by `setPixel` for the tests, until the user says to delete it.

## Pixel art (the setting's fourth choice, 21 Dec)

The user: "the whole game full pixel art, same as Valheim… a rock, no other texture, just a pixel art texture". Valheim
itself has no public breakdown; modders report point-filtered low-resolution textures, a terrain atlas of some sixteen
tiles with normal maps for cliff, dirt, forest, grass and rock, and tunable tree LOD distances (TextureCustomizer,
CustomTextures, ValheimVisuals on Thunderstore; Nexus mods 48 and 4842; Steam discussion 3033725780704817455, where
the filtering is "working as intended"). Its look is low-resolution surfaces under modern light, fog and post. What
reads as pixel art on screen needed more than that, and the choice does all of it:

- **The picture** 360 lines tall (or the nearest whole fraction of the screen), put on the screen unsmoothed, no MSAA,
  no focus blur (`GFX.art`, core.js). This alone made the difference the lab couldn't: Mild's texels on their own
  changed almost nothing a player notices. Swimming edges under the moving camera are accepted, as in A Short Hike.
- **The light per texel**: position, normal and the sun's shadow coordinates moved to the texel's middle by the screen
  derivatives (`pxaSet`, core.js's light), so a shadow's edge steps square by square; the sun's share in thirds, the
  shade cooler and the light warmer; the sky's light a little cooler.
- **The palette**: lightness in steps of a third of an octave, the steps' edges moved by cluster noise so they follow
  clumps, not contours (`pxaPal`); a five-tone ramp, hue-shifted (`pxaRamp`) for the pack models' patches.
- **Stone painted** (`pxaStone`): slabs lit upper left, dark lower right, a crack a dark texel line with a lit lip, rare
  speckles; on the boulders (their facets' ridges and creases a tone up or down) and the terrain's bare rock, lichen and
  moss in clusters, no relief and none of the realistic texture.
- **The ground** at each texel's middle on the palette; rock's edge on a texel. **Grass and flowers** on the palette.
- **The far trees** (impostors) in texels a pixel and a half across, one view, no blending; **the mists** in bands.
- **Cost**: its code only in programs with `PXA_ON` (`pxaMat`), so Off, Mild and Strong draw with their old programs
  (the visual tour unchanged); the low-resolution picture makes Pixel art far cheaper on the card than the others.

The user, 21 Dec: the pixel fires and effects are the look they want, now on everything (rocks, grass, trees, mountain
faces): "surfaces that are realistic but with pixelation instead of what we have now… with the shadow of the pixels… and
different kinds of rocks can reflect on different pixels".

## What we have, and why it doesn't read as pixel art

`render/pixel.js` already puts the world in texels (16 a metre on Mild): the stone's grain, the bark, the planks, the
ground's litter and every pack model's tones are looked up on a grid of texels. But, by design so far, **"the light
never"**: the sun's N·L, the shadow map, the stone's relief and AO are worked out per screen pixel, smooth. So a rock is a
smoothly lit, realistic surface with a grid of colour squares printed on it. That's the "realistic texture with a filter"
feeling. In pixel art the light itself comes in squares and in a few hard steps, each step its own colour.

The fires that the user liked differ in exactly those ways. Their texels are 13 a metre, their brightness falls in 3–4
hard steps, and each step is a hand-picked colour from a ramp (deep red → orange → yellow → white), not one colour made
brighter or darker.

## Two families of 3D pixel art (and which is ours)

1. **Screen-space: render small, blow it up** (A Short Hike, t3ssel8r, David Holland's Godot renderer). Lovely with a
   fixed orthographic camera. With a perspective camera that moves, "pixels at different depths drift at different
   rates, and no single snap corrects all depths" (Ebert 2026). Holland snaps the camera to a texel grid and shifts the
   picture back by the error; that only works for orthographic views. For a third-person game in a big world it swims.
   **Not for us.**
2. **Surface-space: the texels belong to the surfaces** (Valheim, Minecraft, Project Shadowglass's point filtering plus
   "deeper pixel stabilization"). Stable however the camera moves, and in perspective. **What `pixel.js` already is.**
   Ebert's "texel splatting" (shade cubemap texels, splat them as quads) is a third, research-grade way. It's too heavy and
   limited (disocclusion, no animated geometry) for an open world.

So the job is not a new renderer. It's to finish the surface-space approach: put the **light** on the texels too.

## The technique, piece by piece

### 1. Texel-snapped lighting (the "shadow of the pixels")
- **How it works (well established):** Godot's *Texel Space Quantization* (CC0), bgolus's Unity method and the Godot
  forum fix all do the same thing.
  - Work out the offset from this fragment to its texel's centre, in uv.
  - Turn it into a screen offset with the inverse of `mat2(dFdx(uv), dFdy(uv))`.
  - Move every lighting input to the texel centre by its own derivatives: `v + dFdx(v)*d.x + dFdy(v)*d.y`. The inputs are
    world position (so the **shadow-map lookup** and point-light falloff follow), the **normal** and the tangent.
- **Result:** every texel is lit by one value. Shadow edges fall along texel edges, and a fire's light falls off in squares.
- **Problems others found, and how to answer them:**
  - Derivatives are only valid within a triangle, so texels across an edge can extrapolate off the surface. Clamp the
    offset, as GreatestBear does with `clamp(dXYZ,-1,1)`.
  - Self-shadowing at concave edges: a little more shadow bias.
  - Posterising exposes 1-bit flicker unless the tangent is snapped too.
  - Distance: fade the snap out where texels come under ~2 px. `pixelK` already does this.
- **Fit with our code:**
  - Our surfaces use world-space texels, not uvs, so we already have both the texel grid and its derivatives:
    `pixelSnap(vec3)` and the face-projection in `pixelate()`.
  - The light goes through three's `lights_fragment` chunks plus our `sunShadow` patch (`core.js`). Snapping is a patch
    on `geometryPosition`/`geometryNormal` and on the shadow coordinate before those run.

### 2. Light in hard steps, each its own colour (palette ramps)
- **The common way:** let the lit brightness pick an entry from a material's colour ramp instead of multiplying the
  colour (Panda3D "light ramps", LutLight2D, bevy_pixel_art_shader's toon + palette quantise).
- **The pixel artist's rule for the ramp:** hue-shift it. Shadows lean cooler (toward blue/violet), lights warmer
  (toward yellow). About 15–25° reads natural, 30°+ stylised. A grey ramp goes "muddy in the shadows, washed out in the
  lights". Light sources themselves are not hue-shifted (our fires already aren't).
- **Steps:** 4–6 per material, with the sun's colour and the sky's light still applied on top, so dawn, dusk and storm
  keep tinting everything.
- **This is the user's "different kinds of rock reflect different pixels":** each rock kind is its own ramp, so the same
  sun gives limestone and basalt different sets of colours, not the same picture darker or lighter.

### 3. Ordered dithering, in texels (never on the screen)
- **Where:** where a smooth blend would read as photographic. That means between two light steps, between grass and
  rock and earth on the terrain, and moss creeping over stone.
- **How:** a 4×4 Bayer threshold picks one side or the other per texel. It must be indexed by the **texel's** grid, so it
  sticks to the surface like everything else. Screen-space dithering would crawl.
- **How much:** a little. Dithering everywhere looks like a 1990s GIF.

### 4. Pixel-art drawing rules, done by the shader
These are what an artist does by hand on a rock (Slynyrd's rock pixelblog, the Zelda-mockup boulder tutorial, the
hue-shift guides):
- **Light comes in clusters, not noise.** One texel of noise is "pixelated noise", as the Shadowglass developer warns
  about far objects. Patterns should be clumps a few texels across. `PX_LOOK.blot` already does this.
- **A crack is a dark line one texel wide with a lit lip one texel wide on its sunward side.** That's what gives depth
  without a normal map. Our `rockEdges` already finds the ridges and creases; draw them as a lit texel line and a dark
  texel line.
- **Grounding:** a dark band of texels where a rock meets the ground (contact shadow). Shadows of a scene share one
  shadow colour (the boulder tutorial copies the tree's).
- **Keep texture subtle, form first.** "Try to keep the texturing very subtle or it can easily get very messy." The
  form's light steps carry the rock, the texture only breaks them up.
- **Don't flatten the form with the light.** The Shadowglass developer warns that a flat ambient and a sun from behind the
  camera flatten everything. Our sky light should stay a little directional.

### 5. Grass, leaves and trees
- **Grass:** t3ssel8r and Holland light grass and billboards **evenly, by the ground's normal**, not each blade's.
  Snapped to the ground's texel grid and stepped through a meadow ramp, the whole carpet reads as a pixel field, with
  shadows falling across it in squares. That's Valheim's grass. The blades keep their shapes and the wind.
- **Tree crowns:** light the crown as one blob (normals from the crown's middle, as stylised-tree shaders do) in the
  crown's ramp, leaf cards snapped to texels. A crown then shows a lit side, a mid tone and a shadow side in clear
  steps instead of a thousand noisy leaves.
- **Trunks:** they already have `barky` texels, and they take the snapped light like stone.

### 6. Where the texels come from: procedural or painted
- **Procedural in the shader, as now:** no tiling, no textures to load, one program per kind, works on every pack model.
  Keep this as the base.
- **Painted tiles:**
  - Retro Diffusion's RD Tile makes seamless pixel tiles from a prompt (16–384 px; users say 16–32 tile best). Material
    Maker exports procedural PBR maps.
  - At 16 texels a metre a 64 px tile repeats every 4 m, and repeats show on a mountainside.
  - Useful later for special surfaces: a mosaic floor, a carved frieze.
- **Hybrid (recommended):** keep the procedural masks (slabs, cracks, strata, moss) and replace "colour × light" with the
  ramp lookup.

## Rock kinds for our island (a first proposal)
Each kind is a ramp of 5 hue-shifted colours, plus a cluster size, a crack rule and one accent. This is what makes them
"reflect different pixels".

| Rock | Where | Ramp (shadow → light) | Clusters, cracks | Accent |
|---|---|---|---|---|
| Limestone | Pedias meadows, coast | violet-grey → warm cream | big slabs, few cracks, horizontal bedding | pale lichen crust on top |
| Marble | the sites, Olympos's temples | blue-grey → white with a faint warm edge | smooth, long thin veins | one-texel glint where the sun is mirrored |
| Granite and schist | the forest | blue-green grey → light grey | salt-and-pepper speckle, angular cracks | thick moss in dithered steps |
| Mountain rock | Olympos up to the snow | cold blue → steel grey | layered strata dipping with the slope | snow on top, a hard dithered edge |
| Basalt and burnt rock | the Chimera's lair | near-black violet → rust → ember | columns, glowing cracks near vents | ember texels in the cracks (`burntAt`) |
| Ash rock | the Dead Lands | brown-grey → bone | split plates (`deadAt`) | no green at all |

## Cost and risks
- **Light snapping:** a few extra instructions a pixel, and no extra shadow lookups: the one lookup just moves. The ramp
  is a small lookup or a few `mix` steps. It's cheap next to what the stone shader already does.
- **The Windows/D3D11 rule still holds:** texture reads in branches use `textureLod`.
- **Characters:** stepped light on the hero and the creatures turns them toon-like. It could be good, but we'd decide
  separately, maybe milder (3 broad steps) or left smooth.
- **Everything goes with the Pixel texture setting:** Off gives back the smooth light, so a player can still choose.
- **Screenshot baselines change everywhere once this lands.** It's one deliberate re-baseline per stage.

## Suggested order
1. **Prototype on stone only** (`rock.js` and the terrain's bare rock in `terrain.js`): snapped light, 5-step ramps for two
   kinds (limestone and granite), cracks with lit lips. Side-by-side pictures, before and after, in the same light. Decide
   the strength from those.
2. The ground: snapped light, ramps per biome, dithered edges between grass, earth and rock.
3. Grass: lit by the ground's normal in texels.
4. Trees: crown-blob light, leaf texels.
5. The pack models through `pixelate()` (buildings, props, the sites).
6. Maybe the hero and the creatures.

## Sources
- David Holland, "3D Pixel Art Rendering" (Godot): https://davidholland.netlify.app/articles/3d-pixel-art-rendering
- Dylan Ebert, "Texel Splatting: Perspective-Stable 3D Pixel Art" (2026): https://arxiv.org/html/2603.14587v1
- Project Shadowglass interview, 80.lv: https://80.lv/articles/interview-how-project-shadowglass-creates-its-impossible-fully-3d-pixel-art-look
- Texel Space Quantization (Godot, CC0): https://godotshaders.com/shader/texel-space-quantization/
- The Quest for Efficient Per-Texel Lighting (Unity): https://discussions.unity.com/t/the-quest-for-efficient-per-texel-lighting/700574
- Problems with per-texel shading (Godot): https://forum.godotengine.org/t/problems-with-per-texel-shading/126791
- Pixel art filtering: https://jorenjoestar.github.io/post/pixel_art_filtering
- Panda3D light ramps: https://docs.panda3d.org/1.11/cpp/programming/render-attributes/light-ramps
- LutLight2D: https://github.com/unitycoder/LutLight2D
- Slynyrd, Pixelblog 13, Rocks: https://www.slynyrd.com/blog/2019/1/22/pixelblog-13-rocks
- Zelda-style mockup, boulders: https://itch.io/t/2761328/pixel-tutorial-zelda-style-mockup-part-3-boulders
- Hue-shifted ramps: https://ziva.sh/tools/pixel-art-palette-generator · https://lpc.opengameart.org/node/20643
- Valheim's stated inspiration (early 3D, PS1/DOS): https://www.valheimgame.com/faq · https://screenrant.com/valheim-good-graphics-lighting-low-resolution-textures/
- A Short Hike's method: https://j-red.github.io/arcadeflight
- Retro Diffusion RD Tile: https://replicate.com/retro-diffusion/rd-tile
- Ordered dithering: https://tympanus.net/codrops/2025/06/04/building-a-real-time-dithering-shader/ · https://godotshaders.com/shader/terrain-mesh-blending-with-dithering/
