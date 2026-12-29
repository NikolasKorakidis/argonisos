---
paths:
  - "src/render/**"
  - "src/main.js"
  - "src/world/{sky,clouds,stormwall,storm-shader,lightning,rain,wind,wetness,grass,terrain,farmap,vegetation,impostors,rock,wood,trees,water,river-water,fireflies}.js"
  - "src/player/hero-look.js"
  - "tests/suites/{perf,perf-cost,perf-steady,visual,light,air,ahead,pixel-art,storm,rain}.mjs"
---

# Drawing: light, mist, shaders, speed

- **Several shadows at once** (Patch 45): one light of the pool draws a real shadow map (in the Labyrinth always the torch in your hand), and by every other fire
  bodies throw soft ones worked out in the shader from twelve rounded limbs each (`render/bodyshade.js`; no texture: the materials have no room for one
  more). It knows every creature by its bones; what else moves throws none there.
- **What is light is smooth, what is a thing is in pixels** (the user, 22 Dec 2026; `tests/suites/air.mjs`). Surfaces, flames, sparks,
  smoke, blood, marks on the ground and reflections are in texels; the sun, moon and stars, fireflies, glows, halos, beams, blasts
  of light, motes (`spawn(…, { glow: true })` in `emit.js`), the storm wall, mist and fog never are. The lightning's channel is
  blocks, the light round it smooth. The river and the sea stay smooth too.
- **The ground mist and the fires' glow are in the woods' haze march** (`HAZE_FRAG` in `atmosphere.js`, half resolution; `GM` its
  numbers): `gmK` how thick by the hour, banks of it from a drifting tile (`drift`), lit through the far shadow map; the
  nearest `FIRES_LIT` lights of the pool (`FIRES` in `lights.js`) glow in it by an exact integral. In the pass's shader the storm
  wall is laid *before* the low fog and the haze, which hang between you and it. The vignette is a share of the light,
  never an amount taken away: taken away, it cut nights and woods off in black. The depth it gave the woods
  comes from a soft toe after it (`deep`: the darks sink, never to nothing); without that they went flat and grey.
- **What glows and writes no depth goes in `over`, not `scene`** (`render/over.js`): the storm wall and the mist are laid over
  the scene by its depth, so an additive or see-through thing drawn with the scene is covered by whatever lies behind it.
  `over` is drawn after them, tested against the scene's depth. Its shaders thin themselves in the mist (`airy(mat)` for a
  three material, `air(p)` from `AIR_GLSL` in your own); `lift(mesh)` draws a mesh there that stays in its own group (a
  flame). Marks on the ground and dark smoke that should sit in the mist stay in `scene`.
- The GPU timer is unreliable on ANGLE/Metal; resolution scaling decides on frame time only.
- **What is about to be seen is sent to the card before it is** (`render/ahead.js`, `sendAhead(obj)`, `sent(obj)`; stepped once a
  frame from `main.js`): its shaders asked for, then its pictures and arrays a little a frame. Sites (`structures.cull`, whose
  far versions are made `MAKE_MS` a frame), Skotos and the lair, creatures (`warmKinds`), first tools and pieces
  (`pieceStandIns`) all go through it: give it anything big or new that first appears in play. `tests/suites/ahead.mjs` counts.
- **The eye's focus is kept on the card** (`render/focus.js`: `EYE`, one pixel, distance looked at and how much of the sun is
  seen; it turns to what you look at as on a spring, some two seconds out and a little less back): never read it back. `FOCUS.k` its strength (0 for Pixel art); under `S.still` it settles at once.
- **Passes over the whole picture read textures through `lod0`** (`render/lod0.js`), for Windows, below. The automatic
  resolution holds to the screen's own refresh, to 120 (`ADAPT.hz`, core.js), and takes back a step that didn't help.
- **Where you are has a mood** (`MOOD.place`/`dead`/`maze` and `LOOKS` in `render/mood.js`): the lair's pall, Skotos (the players' name
  for the Dead Lands: half the sky's light, `deadRed` in atmosphere.js) and the maze; the fights' moods lie over them.
- **Hitches come from shader compiles and uploads** (`docs/plans/perf-audit.md`). A material disposed takes its program
  with it: keep materials you will make again (the fader's copies are pooled), give patched copies a program key shared
  by every copy with the same shader (not their uuid), and put anything that first appears later into `warmUp`
  (`main.js`). Send only the instances drawn (`addUpdateRange`), not the whole buffer. Never draw `scene` with a camera
  that sees none of its lights (the light state changes and every material re-checks its program). F3 shows hitches.
- **Windows draws through Direct3D 11**, whose compiler unrolls a loop or flattens a branch that reads a texture with
  `texture2D` (it needs the neighbouring pixels): what a Mac skips is then run for every pixel there, and the shader takes
  seconds to build. Read textures inside a loop or an `if` with `textureLod(t, uv, 0.0)`, and walk many rays in one loop
  (`indoor.js`). While the intro film is up nothing is drawn (`FILM_UP`, `film.js`) and the shaders are built asynchronously
  (`warming`, `main.js`). Shift+F4 with the overlay open times each part of the picture on the player's own card, for the
  report (`src/ui/cost.js`).
