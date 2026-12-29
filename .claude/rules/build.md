---
paths:
  - "src/build/**"
  - "src/ui/buildmenu.js"
  - "src/world/{groundcut,terrain,grass,pickups,colliders}.js"
  - "src/player/player.js"
  - "tests/suites/{build,placement,structures,hillside,workbench}.mjs"
---

# Building, and the ground under it

- **The ground isn't just `heightAt`.** Buildings reshape the terrain (`groundcut.js`): under a floor it's always cut down
  below the boards; a wall or flat floor *on the ground* (`build.onGround`: not resting on another piece, `restsOn`, and
  the land nowhere more than `FILL_MAX` 2.5 m below its foot) gets the earth raised to it (a flat shoulder wide enough for
  the 2 m terrain mesh, then a bank) and counts as grounded (full support, however long a row). A wall over a bigger drop
  is refused ("build a wall under it first"); cuts always win. `tests/suites/hillside.mjs` builds rows down real slopes. One rule (`shapeGround`) for the terrain shader, the grass map, pickups and walking: use
  `groundAt(x, z)` for where things stand, `player.groundHere(x, z, y)` to include floors and stairs, and
  `pickups.landAt` for dropped items. `heightAt` stays the raw land (support and snapping use it).
- **Built pieces are batched too** (`build/batch.js`): what stands still (not doors, gates or beds) is an instance in its
  32 m cell's batch for its model, material and depth priority; the support tint and the red flash are an instance colour
  (`B.glow`). A piece keeps its own meshes for aiming only, on a layer no camera draws (`PIECE_LAYER`:
  a raycast at them needs `layers.enableAll()`) and in a group out of the scene's walk (`B.still`): nothing works out their
  places each frame, so whatever moves one calls `p.obj.updateMatrixWorld(true)` as `dress` and `lift` do. Change a piece's look or place through `B.dress` / `B.lift`, never its
  meshes.
- **Snapping** (`placeGhost` in `build.js`) scores each spot by how near the piece's reference point (a wall's foot, a
  roof panel's lower edge; a floor's whole surface) comes to where the aim lands, or to the line of aim metres before it;
  lining up more points only breaks ties. Gaps between pieces of the same kind are found by the line passing through
  them; doors only go into door frames; pieces must stand on the ground or share a snap point. Overlap and contact tests
  use the pieces' real, turned outlines. **Run `node tests/run.mjs placement build structures` after any change to `build.js` or `pieces.js`.** Stairs snap and are aimed by the middles of their ends (`aimAt`); fences on the ground follow it.
- **Building pieces need support.** One not held up from the ground collapses on the next recompute; tests that need a
  roof build walls under it.
- **And a workbench**, Valheim's way (`needs` and `BENCH_R` in `pieces.js`, `inReach` in `build.js`): every piece but the
  workbench, the campfire and the cooking stand is learned only once a bench has been built or stood by, and is placed,
  taken down and mended only within 20 m of one. `S.freeBuild` skips all of it (`B.place` never asks); a test that builds
  by aiming without it puts a bench down first (`tests/suites/workbench.mjs`). RPGPP's pieces are in normal play (only
  where its models are: `build.packOn`); Vikings' and Ancient Empire's are `trial`, Free build only.
