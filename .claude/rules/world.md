---
paths:
  - "src/world/**"
  - "src/game/save.js"
  - "src/game/resettle.js"
  - "tools/olympos.mjs"
  - "tools/bird-points.mjs"
  - "tests/suites/{world,sites,woods,vegetation,deadlands,lair,rain,storm}.mjs"
---

# The island: land, sites, plants, weather

- **The world is deterministic.** Terrain, sites, flora and pickups come from hashes of position, and saves refer to
  trees and pickups by index within their cell. Append new species or pickup kinds at the end, with their own hash,
  so existing indices don't shift. Never draw from a shared random sequence in a way that changes the order for code
  after it (`greek.js` textures have their own dice for this reason).
- **Heights change once the sites are placed.** The Olympos peak and the small-scale ground detail (`PEAK.on`,
  `DETAIL.on` in `gen.js`) switch on at the end of `sites.js`, so they can't move sites. Anything that picks places by
  height must run before that, or accept the final heights. Ground detail finer than ~6 m won't match the 2 m terrain mesh.
- **Olympos is carved offline** by `tools/olympos.mjs` into `src/world/olympos-land.js` (never edit that by hand; `olympos.js` reads
  it, pure, for the workers): after a new bake take the `world` and `sites` fingerprints again, run `tools/bird-points.mjs` and bump
  `WORLD_LAYOUT`. Its three ways up are `PEAK.ways` in `gen.js` (`pts`, `turns`, `steps`, `crest`; `ROUTE.sharp` keeps its rock steps
  steps); `mtnSpots` 4, 5 and 6 are Skolio, the Muses and Ilias; the Throne can't be climbed. Its walls' painted slabs are broken up by
  `stoneWall` (rock.js), or one tile of the drawing stood in rows. How fine the ground is drawn goes by height above the land
  *nearby* (`Terrain.up`), and the ground's skirts face outwards.
- **One slope rule** (`slopeGrade`, `rockLimit`, `isRock` in `gen.js`: `ROCK_GRADE` 47% / ~25°, lowered by noise in places
  for a ragged edge, never raised) decides bare rock in the ground colour and the terrain's rock surface (`groundColor`'s
  `out[3]` → the `rock` attribute → `rockGround` in `terrain.js`), where nothing grows (grass texture, flora layout) and
  that only stones lie on rock (pickups). Use it; don't measure slope another way for any of these.
- **The meadows' trees grow only in woods** (`pediasWood` in `flora.js`, about 70% of Pedias, glades round the trial's
  places); no tree may stand alone or in a pair there.
  Tree crowns start above 2.9 m (well over the hero's head) at their smallest size (`tests/suites/woods.mjs` checks it).
- **Small things drop away before the mist** (`keepTo` in `vegetation.js`: the smallest from 35 to 75 m, each at its
  own distance; shrubs, logs and the like at the mist): both bands sink each one into the ground over its last
  `SHRINK` metres, measured from the player, so nothing pops. Screenshot tests that aim the camera far from the player
  see them gone.
- **The player's mist** (`atmosphere.js`: clear to `MIST_R0` 60 m, 50% on High by `MIST_R1` 100 m, the sky's colour, thinning up to a ceiling from `tallestNear`)
  lies over the grass's edge (`GRASS_R` 80 m, gone by `GRASS_END` 95 m: a dense near carpet hands over to a sparse far
  one at ~30 m in `grass.js`); all four live in `world/reach.js`. It hides how much less is drawn behind it (`farKeep`/`keepTo` in `vegetation.js`, `MID_R` 180 where impostors take over, `FAR_R`
  600, minor sites' `VIEW_R`). Change them together. The focus blur is the `focus` uniform.
- **The Labyrinth stands in the Dead Lands** (layout 12): a bowl in the far eastern hills behind a crescent of crags, laid by
  `dead-form.js` (pure: the land's form, `deadAt` how dead a place is, the road, the ground's colour; hooked into
  `heightAt`/`groundColor` last, `setDeadHook`) after every other place is fixed, so nothing else moves. Its old field
  (`OLD_LAB` in `sites.js`) is still levelled while the other places are laid out, as a ghost they keep off, then put
  back; don't drop it, or the river and the spots move. It must not be seen from the meadows: raise nothing on it higher
  than the crest's cover (`tests/suites/deadlands.mjs` looks from every place), and keep `VIEW_R.labyrinth` under the
  start's distance. What lives asks `deadAt` (flora's `blight`, pickups, grass, creatures' `biomeKey`); the air and the
  sounds ask `deadAir`, a smooth ease by distance (and the weather and the light `openAir`: the biome there is still the
  forest, whose green fog would otherwise stand in the bowl and in the maze's corridors). The maze turns with its gate (`GATE0` in `maze.js`).
- **The Chimera's lair is the southernmost place on the island, and the second Giants' cave stands in the far north** (layout 13;
  research and design: `docs/plans/chimera-lair.md`): both moved at the very end of `sites.js`, after the Dead Lands, so nothing
  else moves; their old places (`OLD_SHRINE`, `OLD_CAVE`) are laid out with first and then given back to the forest: don't
  drop them, or the river and the spots move. `lair-form.js` is the land (pure; `setLairHook`, `burntAt` where the rock is
  bare, `lairAir` its air, `WAY` the way up), and says where the fight's cover and vents are. `g.structures.lair` is the ring the
  fight is written for (`r`, `cover`, `vents`; level, nothing solid within 14 m of the middle once the altar has gone):
  `tests/suites/lair.mjs` holds it to that. A place moved later goes the same way, with its rule in `resettle.js` `places`.
- Saves remember felled trees and pickups by their place in the layout: bump `WORLD_LAYOUT` in `save.js` whenever flora
  or pickup layout changes.
- **Vegetation is batched.** Near trees are one `InstancedMesh` per species and variant across all cells, re-packed every
  frame in `veg.cull`. Hide or find a tree through `veg.hideTree(cell, i, on)` / `veg.treeAt(mesh, instanceId)` and remove
  it with `veg.remove(cx, cz, i)`; never edit instance matrices directly.
- **The storm's great shape (`macro`) is written twice**, in `storm-shader.js` and in `stormwall.js` (where the bolts go): change both, then run
  `node tests/run.mjs storm.mjs`, which counts the looks into its textures a ray takes (`PROBE`).
- Vertex-coloured site models come out several times brighter under the lighting than their palette suggests: keep
  palettes dark (see `MARBLE` in `vegetation.js`).
- **Yleos has trails** (`trailOff`, `TRAIL` in gen.js, a distance from a noise's zero line): whatever grows or lies there asks it.
- **Heavy, pure work goes to the worker pool** (`world/pool.js`): terrain patches, flora cells and blocks, the grass
  texture, the map, and each cell's pickups (`pickup-layout.js`, laid out off the main thread: a cell's pickups appear a
  moment after you reach it). Jobs wait in one queue and run most urgent first (`PRIORITY`: the grass under your feet,
  then near terrain, trees and pickups, then distant blocks); a worker runs one job at a time and its reply is that job's.
  Anything a worker imports must stay free of three.js and the DOM.
- **Weather look** (graphics plan in `docs/plans/graphics-plan.md`): one wetness (`wetness.js`: `wettable()` patches a
  material, each kind with its own program key; clones lose patches, so placed pieces use `wetLike`), one wind
  (`wind.js`: direction, speed, gusts → `WIND_U` in `trees.js`: grass, flowers, trees, clouds, rain and wind lines all follow it), and the shelter maps (`wetness.js`, two
  top-down depth maps of roofs/buildings and tree crowns round the player, drawn again only when what they hold changes or
  you have gone 14 m, never on a timer: `SHELTER_MAPS.redraws` counts them): under cover no rain falls,
  nothing gets wet and no wind lines blow. `tests/suites/rain.mjs` holds what the rain may cost, in counts. Rain and wind lines are GPU-only (`rain.js`, `wind.js`): rain falls in three boxes one inside another (`TIERS`, to 190 m), drawn in `over`; where the drops land, `rain.js` picks a few places a frame (`SPLASH`, to 50 m) and the GPU throws up to six squares from each, on the top of whatever the solid map holds: roofs, sites and boulders (`veg.crowns(…, true)`), and on the hero (`WETTED`).
