# Argonisos: notes for working on the code

A Valheim-style open-world survival game in three.js r160, plain ES modules, no build step. `index.html` loads
`src/main.js`; an import map points `three` at `vendor/three/three.module.js` (add-ons in `vendor/three/jsm/`).
Layout: `src/` the game · `assets/models/` models, textures and packed plant geometry · `vendor/` third-party code (never
edit) · `legacy/` the old prologue prototype (`classic.html`, `play.html`, `game.js`: leave it alone unless asked) ·
`tests/` · `tools/` the dev server, the checks (`check-*.mjs`), the Claude Code lint hook and the asset pipeline
(`tools/assets/`) · `incoming assets/` files as they came, never in git (the Unity packs, `audio/`, `video/`, `mixamo/`, the asset list): nothing is left loose at the root · `docs/` plans (`docs/plans/`, each with a status line) and reviews (`docs/reviews/`) · `concept/` private.

## Rules
- **`concept/` is private.** The whole folder is git-ignored; its design docs must never be committed, pushed, quoted
  in commits, PRs or patch notes, or served (the dev and test servers refuse `/concept`, the deploy leaves it out).
- Branch before committing; PRs go to `main` (CI refuses any other base: a stacked PR never reaches the live site). Push with `git -c credential.helper= -c credential.helper='!gh auth git-credential' push`.
- **Licensed packs stay out of the public repo.** `incoming assets/` (the team's Unity packs, unzipped) and
  `assets/models/pack/` (what's converted from them) are git-ignored until the repo is private. Convert with
  `node tools/assets/convert.mjs [name…]` from `tools/assets/manifest.json`: Blender (`convert.py`) by default, three.js
  in a page (`fbx-page.mjs`, `"via": "three"`) for rigs Blender bends out of shape (the Minotaur). `tools/assets/clips.mjs`
  lists a .glb's clips and any root motion left in them. Check every new model in the game (`tools/shots.mjs`).
  How pack models get in: shared atlases are one file each in `pack/tex/` (`loadPack` puts them on materials named
  `tex:<key>`); plants (trees, rocks, shrubs, the ground cover: manifest `"plant": "<catalogue id>"`) are converted from
  the catalogue's export below, which has the right texture on each part: their colours baked into the vertices, except
  faces showing a see-through part of a texture (leaf and needle cards), which keep it and are drawn cut out with the
  wind (`packCardMat` in `trees.js`); `tint` darkens or lightens, `height` resizes. A model whose cards use several
  textures gets them in one atlas of its own (`pack/tex/atlas-<hash>`). Trees and shrubs: `lod` picks the pack's level of
  detail the near version is made from (`everything.py` with `KEEP_LOD`, into `pack/all-lod<n>/`), kept whole (simplified
  trunks broke into shards); `mid: { tris }` makes `<name>_mid.glb` for the near band's further half (from `SPLIT` 20 m
  in `vegetation.js`: leaf patches thinned and grown, `solidMin` keeping the trunk) and `far: { lod, tris }`
  `<name>_far.glb` for the mid band (`FAR` in `flora-pack.js`). Near trees cast their shadows from the far version, on
  `SHADE_LAYER` (only the sun's shadow cameras see it; three r160 picks shadow casters by the *viewing* camera's layers,
  so `core.js` draws each map with its own camera's): the woods stay under the perf budget only so. A pack tree whose
  crown starts too low grows a little and loses its lowest leaf patches (`floraGeo`); trees are drawn sunk into the
  ground by their root flare (`rootTop` in `flora-pack.js`, baked into the pivot so every band and the shadow stand-ins
  agree) and by the slope (`matrixOf`), so roots don't stand clear. A hit tree sways (`veg.shake`, applied in `cull`). They take the carved species' places
  in `propGeo` (`world/flora-pack.js`, fitted to the carved one's size; look at a new one in the game's light, which
  makes vertex colours much brighter than the dev page does); site props likewise
  (`world/site-pack.js`); building pieces get the rustic kit's model fitted into their own box (`build/kit.js`; aiming
  still meets the carved shape, kept invisible); the hero (Synty Generic, a man or a woman, made in the character creator at a new game: `src/ui/creator.js`; hair, beards and wreaths from `heroLooks.glb`, colours recoloured from the palette in `hero.js`; the look saved with the game), dryads, dryadlings and giants are pack bodies fitted onto the Mixamo rig
  in three.js (`refit` in `tools/assets/fbx-page.mjs`: the rig's bones keep their rest rotations, so the Mixamo clips play
  unchanged; Blender's import turns them), with the armour from the pack's Greek characters as parts of their own
  (`wear_<item>` in `heroArmour.glb`, moved onto the hero's bones by `dress` in `hero.js`, shown by `hero.wear`); the team's
  own armour pieces (`incoming assets/audio/0. OLD/2.Armor`, a file each: helmet, body, left and right leg) are `shell`
  wear items, worn over the body instead of in its place (`overBody` in `hero.js` pushes the piece clear and draws the body
  in under it, a morph target); the hero sets kept for later rewards are `armour<Name>.glb` (`like: "heroArmour"`,
  `wearOnly`), not loaded by the game yet; `flatColors` turns a painted texture into one colour per face (the OLD spear and hoe);
  animals come young, grown and (deer) stag by level, each in one of the pack's looks (`*Looks.glb`, bound to the body's bones); a `proportions` entry lengthens limbs and scales hands as it fits (the pack's
  people are stylised: short legs, long arms, big hands). Held things: `GRIP` in `hero.js` (in the fist, hand-bone space;
  tools come out centred on their handle, `normalizeHandle`, and turned so the head's edge leads, `headAlong` in `held.js`), shields strapped on the left forearm (`STRAP`). `tools/assets/lineup.py` lays every converted model out in one Blender file; `library.py` (with
  `library-index.mjs` for the textures) does the same for every model in the packs, one file per pack.
  `node tools/assets/everything.mjs` exports every pack model on its own (`everything.py`) to `pack/all/<pack>/<model>.glb`
  (textures in `pack/tex/`, so `loadPack('all/…')` takes any of them as it is) and sorts them by kind and group
  (`kinds.mjs`, first matching rule wins; `--sort` re-sorts only) into `pack/all/catalogue.json`. It feeds the asset
  browser (`dev/index.html`, `npm run dev` → `/dev/`; `/dev/anims.html` is the animation viewer and checker, `src/dev/anim/`) and the Blender catalogue (`catalogue.py` →
  `incoming assets/catalogue/argonisos-by-kind.blend`: a collection per kind and group, every model an asset in the
  Asset Browser under "Kind/Group"). Manifest entries
  with `compose` or `house` are put together in Blender from Ancient Empire pieces (`compose.py`: each material slot keeps
  its prefab's texture as `tex:<key>`; houses from a recipe on the kit's 2.5 m grid); the game places them with
  `site-pack.js` `piece()`. Made in Blender by scripts of our own (into `pack/`, so git-ignored too): `boulders.py` the rocks, `stone-men.py` twelve people turned to stone, `stonework.py`, `lair-heads.py` the lair's three heads. Sounds: `node tools/assets/sounds.mjs [key…]` → `assets/sounds/pack/` (also git-ignored),
  from the manifest's `sounds` (the first packs' lists, and the team's `incoming assets/audio` by `soundGroups`: each
  group's loudness, blows cut from a file of several, beds looped with a crossfaded seam) and `music` (`pack/music/`,
  stereo MP3), described in `sounds.json`; played by `sound.js` where it has a recording (map: `docs/plans/audio.md`). Without the pack files the
  world, buildings, tools, hero and sound fall back to the carved look; the animals and the bosses need the pack.
- **The island's trees and shrubs are our own** (Patch 45; `tools/assets/trees.py`, headless Blender, into `pack/` as `cv_<kind><n>.glb` with `_mid`
  and `_far`, their leaves drawn into `pack/tex/cv-<leaf>.webp`): `Blender -b -P tools/assets/trees.py -- assets/models/pack`, `ONLY=cv_oak0,…` for some,
  `LEAVES=1` (or `LEAVES=oak,fern`) for the leaf pictures alone. They are listed in `OWN` (`flora-pack.js`): in metres as they stand, foot at 0,
  so never fitted, stretched, pruned, sunk or darkened as the pack's plants are (what is said above of those holds for what is left of them). Their
  bark lies along each limb by `aBark` (the model's UV: metres round and along, +1000 for each kind of bark, under -400 a cut face; `BARK_UV_MAT`,
  `wood.js`). No leaf hangs under 2.9 m on the meadows' kinds (`SMALL` in the script). A felled one is cut through at its real height
  (`world/felled.js`: `cutTree` the stump and what falls, `logGeo` the log, all in its own bark). How wide a trunk is to walk into is measured on
  its model (`veg.trunk`, a collider's `px`, `pz`, `r`), and its bend, for the camera, too (`veg.bole`); `col` in `flora.js` only lays the woods out. In the camera's way a tree's
  leaves and boughs go, never its trunk (`thinnedCopy`, `occlusion.js`).
- **Fonts:** titles, names and labels use **Stoix** (Eireni Moutoussi, SIL OFL; `assets/fonts/stoix/` with its `OFL.txt`, which must stay
  beside it; its Latin letters are drawn the Greek way, S as Σ, D as Δ), falling back to Cinzel for the signs it lacks;
  running text stays in Alegreya Sans. The source files are in `incoming assets/fonts/stoix/`.
- Player-facing changes go in the patch notes (`src/ui/patchnotes.js`, the `PATCHES` list) in plain player language.

## Run and test
- `npm run dev`: dev server on :8000 with live reload (`tools/dev-server.mjs`). `index.html?play` skips the title screen.
- Olympos from afar (`?olympos`, or the Olympos tab on `/dev/`; local only, saving off): straight to a lookout over the
  mountain, flying, for the far ground (`src/dev/olympos.js`): B the far texels on and off, L the light's steps, H the hour, V the lookout.
- The fight arena (`?arena`, or the Arena tab on `/dev/`; local and LAN only, never on the live site): the real game with every
  weapon and the best gear, saving off (the player's save is only read, for their look), a panel on ` or F2 (`src/dev/arena.js`:
  spawn any creature by kind, level, age and look, fight either boss through the trial's own summoning and reset it, god
  mode, slow motion, hit rings, a blow-by-blow readout) and notes kept with what was being fought (`arena-notes.js`), copied
  for feedback. `structures.keep`/`restore` stand a broken arena up again there; `tests/suites/arena.mjs`.
- `npm run check`, all without a browser: the repository guard (`tools/check-repo.mjs`: nothing under `concept/`,
  `incoming assets/` or `assets/*/pack/` and no spreadsheet at the root is tracked or staged; every tracked JSON file
  parses), lint (ESLint, mistakes only, no style rules), the stylesheet (`tools/check-css.mjs`), the tests' in-page
  imports (`tools/check-snippets.mjs`: every `await import('/src/…')` in `tests/` names a file that exists and names it
  exports, so a move or rename fails here and not only on the GPU), import cycles (Madge, from the game, the worker and
  the dev pages), unused files and dependencies (Knip) and the world fingerprint. GitHub Actions runs it on every PR
  (`.github/workflows/ci.yml`, which also refuses a PR not aimed at `main`); its runners have no GPU and no pack files,
  so it must pass without them, and the game suites below run here, not there. `/check` (a project skill) runs both.
- The deploy (`.github/workflows/pages.yml`, on every push to `main`) publishes only `index.html`, `src/`, `vendor/`,
  `assets/` (with the packs from the team's private repo) and `legacy/`, and stamps the commit and date into
  `index.html` for the title screen. Anything new the game fetches must live under one of those.
- `npm run test:world`: the world's fingerprint (`tests/suites/world.mjs`): heights, biomes, slope rule, ground colours,
  sites, trees and pickups hashed in Node. Any refactor must leave it unchanged; when the world is *meant* to change,
  `node tests/run.mjs world --update`, paste the new fingerprint, and bump `WORLD_LAYOUT`.
- Claude Code lints every JS file it edits (`.claude/settings.json` → `tools/lint-hook.mjs`) and gets the errors back.
- `npm test`: every suite in `tests/suites`. `npm run test:quick` skips the ones marked `slow` (perf, visual,
  creatures, combat, light, structures). Both take many minutes, far more on a busy machine: `tests/reports/results.json`
  has each suite's `secs` (a full run is also kept as `results-all.json`). `node tests/run.mjs loop build` runs suites by
  file-name prefix; `--headed` to watch.
- `node tests/run.mjs sites`: the sites' fingerprint (`tests/suites/sites.mjs`): every site's meshes, solids, floors,
  things to use and colliders, and every plant's geometry, hashed in the page. Run it before and after moving code in
  `structures.js`, `town.js`, `greek.js`, `site-pack.js` or `trees.js`; when the sites are *meant* to change,
  `--update` and paste the new fingerprint.
- `node tests/run.mjs menus`: the menus, the pack and the ship by mouse and by keyboard, at several window sizes. A name
  ending in `.mjs` runs that one file (`coop.mjs`); any other runs every suite whose file begins with it.
- `node tests/run.mjs rooms` (no browser) and `node tests/run.mjs coop` (`coop`, `coop-join`, `coop-island`, `coop-fight`,
  `coop-minotaur`, `coop-chimera`: two games each, opened by `duo` in `tests/lib/pair.mjs`): after any change in `src/net/`, `server/`, or to what a
  creature, a boss, a building or the save does. The dev server holds the rooms (kept in the git-ignored `.rooms/`): two windows of
  one browser are two players.
- `npm run test:update`: accept new screenshot baselines after an intended look change (check
  `tests/reports/visual.html` first). Never to make a refactor pass: a changed picture means the game changed.
- Timings depend on the machine: check `uptime` first; with another heavy app running, perf numbers mean nothing.
- `npm run playtest -- --minutes 20 --seed 7`: the bot plays unattended; report in `tests/reports/playtest/<time>/report.md`.
- Tests drive the real game in headless Chrome **on the GPU** (`--use-angle=metal`); without those flags it falls back to
  software rendering at under 1 fps and every timing check is meaningless. They serve the project on their own port
  (no live reload) and talk to the game through `window.AG` (see the end of `src/main.js`).
- A test step is a page snippet returning `true` or a reason string. In snippets `g` is `AG.game`, `P` the player, `B` the
  build system, `C` crafting, `inv` the pack, `V` `THREE.Vector3`: don't redeclare those names. To wait, poll rather
  than sleep (a fixed wait is too long on an idle machine and too short on a busy one): `await until(() => cond, ms)`
  checks every frame and gives the first truthy value, or `false` after `ms`; `await frames(n)` waits n frames;
  `sleep(ms)` is for waits that really are about time. From Node, `await t.until('expr', ms)` does the same in the page.
- Test setup: saving off, `S.peaceful`, clear weather, `g.weatherRain = () => 0` (random rain puts fires out), the owl's
  talks marked heard (her dialogue pauses the world). Screenshot tests also set `S.still` (holds wind, water, clouds and
  the wind lines, which then use one fixed wind).

## How a frame runs (`src/main.js` `loop`)
input → `game.update` (creatures, trial, build, combat…) → `player.update` → sky, weather, fog → giant forest, water,
shadows → terrain and vegetation streaming (`veg.update`, `updateCuts`, `updateGrass`) → `game.lateUpdate` (fx, lights,
occlusion) → HUD → `veg.cull` (packs the visible near trees into their batches) → `structures.cull` → ambient particles →
`updateAtmosphere` → `render()` (RenderPass → atmosphere → bloom → output) → `adaptResolution`.

## Things that bite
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
- **Several shadows at once** (Patch 45): one light of the pool draws a real shadow map (in the Labyrinth always the torch in your hand), and by every other fire
  bodies throw soft ones worked out in the shader from twelve rounded limbs each (`render/bodyshade.js`; no texture: the materials have no room for one
  more). It knows every creature by its bones; what else moves throws none there.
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
- **The ground isn't just `heightAt`.** Buildings reshape the terrain (`groundcut.js`): under a floor it's always cut down
  below the boards; a wall or flat floor *on the ground* (`build.onGround`: not resting on another piece, `restsOn`, and
  the land nowhere more than `FILL_MAX` 2.5 m below its foot) gets the earth raised to it (a flat shoulder wide enough for
  the 2 m terrain mesh, then a bank) and counts as grounded (full support, however long a row). A wall over a bigger drop
  is refused ("build a wall under it first"); cuts always win. `tests/suites/hillside.mjs` builds rows down real slopes. One rule (`shapeGround`) for the terrain shader, the grass map, pickups and walking: use
  `groundAt(x, z)` for where things stand, `player.groundHere(x, z, y)` to include floors and stairs, and
  `pickups.landAt` for dropped items. `heightAt` stays the raw land (support and snapping use it).
- **Vegetation is batched.** Near trees are one `InstancedMesh` per species and variant across all cells, re-packed every
  frame in `veg.cull`. Hide or find a tree through `veg.hideTree(cell, i, on)` / `veg.treeAt(mesh, instanceId)` and remove
  it with `veg.remove(cx, cz, i)`; never edit instance matrices directly.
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
- **The bosses are giants** (`size` in trial.js `TYPES`: the Minotaur 10.5 m, the Chimera 26.5 m long: poses are written for one of 23, `BIG` in chimera-rig.js the rest; models.js `KitBody`
  scales the body, its stride and `FootIK`, `pace` slows their clips, `BLOWS` holds). Their moves' ranges are written for
  that size. Their coming (`Trial.stage`) breaks their site for good (`structures.ruin`, `trial.st.broken`, restored by
  save.js): the walls that fall are their own collider group (`ruin:<site>`), swapped for low rubble (`rubble:<site>`,
  `low`); a boss ignores low colliders and flora (creatures.js `BIG`), steers round what stands and strides over knee-high
  stubs (`steer`, `STRIDE`), and is put free if stuck (`unstick`, the last resort). In a boss fight it and the other hunters follow
  `creatures/nav.js`: two 1 m grids round the arena (one for the boss's body, one for a man's), rebuilt when the colliders
  change (`colliders.v`), and a flow to you worked out a few times a second; the Labyrinth's maze falls to rubble when the
  Minotaur comes (`STANDS` in structures.js keeps a few lengths), ringed by boulders for cover. `tests/suites/creatures.mjs`
  chases it round the ruin and the boulders.
  Running from a fight doesn't end it (`FLEE`: past 105 m it walks back to its arena and heals 5%/s until you return);
  only falling or leaving the game does. Its aura is `render/bossfx.js`,
  run from `Trial.presence`; the owl keeps quiet while `trial.fighting`.
- **The Giants find their way by a map of their own** (`nav.heavy` in `nav.js`, `OVER` in creatures.js: what's lower than
  1.6 m they step over), in the open and in an arena; a thin tree in the way comes down under the club (`fells`). They fall
  by the hero's death clips or to their knees and on their face (`falls`, `lies`; `RigBody.die` in models.js), and so do the
  dryads. `tests/suites/giants.mjs` (a ring of boulders and the caves are what used to hold one fast).
- **Zeus's bolts for you** (`STORM` in trial.js) gather where you stand, 5.6 m round, for 3.25 s (`stormGatherFx`), and kill
  his dead too: a test that calls `T.bolt` gives its own `warn`.
- **The Minotaur turns to stone at half his health** (`game/stone.js`: `c.floor` keeps any blow from taking him lower first,
  `c.stone` while it lasts, his dead in `WAVES`), and **a boss's end is staged** (`game/bossend.js`, `TIMES`: the fall, the boom,
  the bolts, the gold, the light). A test or a tool that means to kill him outright passes `{ sure: true }` to
  `creatures.hurt`. His poses there are made on his bones (`creatures/posture.js`); the stone, the cracks, the gold and the
  tearing away are one patch on his materials (`render/bossskin.js`). The end closes with its light going into the hero (`game/ascend.js`, an `acts.cine`: lifted in a T-pose, the light away and in, `stay`/`gather`/`taken` in bossfx.js, the blast, the ability card); nothing hurts them meanwhile, the loot is put down at the blast, and the power itself is given and saved at the kill (`onKill`), not at the offering. What a boss leaves is decided at the kill and saved
  (`trial.st.spoils`), then lies lit (`extra.lit`, `render/beacon.js`) until it is taken. `tests/suites/minotaur.mjs`.
- **What is light is smooth, what is a thing is in pixels** (the user, 22 Dec 2026; `tests/suites/air.mjs`). Surfaces, flames, sparks,
  smoke, blood, marks on the ground and reflections are in texels; the sun, moon and stars, fireflies, glows, halos, beams, blasts
  of light, motes (`spawn(…, { glow: true })` in `emit.js`), the storm wall, mist and fog never are. The lightning's channel is
  blocks, the light round it smooth. The river and the sea stay smooth too.
- **The storm's great shape (`macro`) is written twice**, in `storm-shader.js` and in `stormwall.js` (where the bolts go): change both, then run
  `node tests/run.mjs storm.mjs`, which counts the looks into its textures a ray takes (`PROBE`).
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
- **Building pieces need support.** One not held up from the ground collapses on the next recompute; tests that need a
  roof build walls under it.
- **And a workbench**, Valheim's way (`needs` and `BENCH_R` in `pieces.js`, `inReach` in `build.js`): every piece but the
  workbench, the campfire and the cooking stand is learned only once a bench has been built or stood by, and is placed,
  taken down and mended only within 20 m of one. `S.freeBuild` skips all of it (`B.place` never asks); a test that builds
  by aiming without it puts a bench down first (`tests/suites/workbench.mjs`). RPGPP's pieces are in normal play (only
  where its models are: `build.packOn`); Vikings' and Ancient Empire's are `trial`, Free build only.
- Vertex-coloured site models come out several times brighter under the lighting than their palette suggests: keep
  palettes dark (see `MARBLE` in `vegetation.js`).
- The GPU timer is unreliable on ANGLE/Metal; resolution scaling decides on frame time only.
- `pickups.visible` is rebuilt on the next frame after a pickup is taken; checks right after `interact()` must wait.
- **What is about to be seen is sent to the card before it is** (`render/ahead.js`, `sendAhead(obj)`, `sent(obj)`; stepped once a
  frame from `main.js`): its shaders asked for, then its pictures and arrays a little a frame. Sites (`structures.cull`, whose
  far versions are made `MAKE_MS` a frame), Skotos and the lair, creatures (`warmKinds`), first tools and pieces
  (`pieceStandIns`) all go through it: give it anything big or new that first appears in play. `tests/suites/ahead.mjs` counts.
- **E goes by the crosshair** (`game/crosshair.js`, one ray a frame; `game.target` takes the nearest thing on it within `REACH`): an
  `interactable(pos, X)` given `X` offers only what the ray meets, without it what is near (older tests). A test that calls
  `g.interact()` or presses E or F must `await gaze(x, y, z)` first.
- **The eye's focus is kept on the card** (`render/focus.js`: `EYE`, one pixel, distance looked at and how much of the sun is
  seen; it turns to what you look at as on a spring, some two seconds out and a little less back): never read it back. `FOCUS.k` its strength (0 for Pixel art); under `S.still` it settles at once.
- **Passes over the whole picture read textures through `lod0`** (`render/lod0.js`), for Windows, below. The automatic
  resolution holds to the screen's own refresh, to 120 (`ADAPT.hz`, core.js), and takes back a step that didn't help.
- **Ordinary creatures strike by `HASTE`** (creatures.js: 1.5, mostly off the wait) **and `SWIFT`** (models.js, off the blow);
  the bosses don't. Their wind-ups' least lengths are held in `combat` and `skeletons`.
- **Where you are has a mood** (`MOOD.place`/`dead`/`maze` and `LOOKS` in `render/mood.js`): the lair's pall, Skotos (the players' name
  for the Dead Lands: half the sky's light, `deadRed` in atmosphere.js) and the maze; the fights' moods lie over them.
- **Yleos has trails** (`trailOff`, `TRAIL` in gen.js, a distance from a noise's zero line): whatever grows or lies there asks it.
- **Playing together** (`src/net/`, `server/`; `docs/plans/coop.md`): playing alone must stay exactly as it was, so everything
  asks `g.net?.on` (a room is up) or `g.net.together` (somebody is in it with you: menus then don't stop the world, nothing slows down).
  Only what has *changed* on the island goes over the line, as keys and values, a shelf for each kind (`island.js`, looked over a
  few times a second): anything new that is saved with the world needs a shelf there, or friends never see it. `net.lead` (the first
  in the room who isn't away) sets the hour and the weather and wears what the rain wears.
  **A creature is run by the computer of the player it is hunting** (`beasts.js`): `c.far` is the friend who runs it, nothing when it
  is ours, so the AI goes on aiming at `g.player`. New code that makes a creature *decide* or *do* something once (choose a move, call
  help, break a building, drop loot, end a phase) must be skipped when `c.far`, and told by its owner (`net.tellAll` / `net.hear`);
  what is only seen is played on both. Whether a blow lands on you is always worked out on your own computer. A field added to a
  creature is handed over with it unless `SKIP` lists it (list what isn't plain data). A blow takes less off a beast with friends near (`burden`).
  What comes over the line is other people's word: check numbers and names, and never put it in as markup.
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
- **Two ways lead through the maze** (`M.ways` in `maze.js`: one round each side, 20 to 30 cells, nothing shared but the gate
  and the arena's door), and its fires burn only along them (`litWay` in `labyrinth.js`); a bowl off them is cold.
  `tests/suites/labyrinth.mjs` walks the hero along both by the controls.
- **Heavy, pure work goes to the worker pool** (`world/pool.js`): terrain patches, flora cells and blocks, the grass
  texture, the map, and each cell's pickups (`pickup-layout.js`, laid out off the main thread: a cell's pickups appear a
  moment after you reach it). Jobs wait in one queue and run most urgent first (`PRIORITY`: the grass under your feet,
  then near terrain, trees and pickups, then distant blocks); a worker runs one job at a time and its reply is that job's.
  Anything a worker imports must stay free of three.js and the DOM.
- **Something follows you in the Labyrinth** (`game/dread.js`): it is there from the first corridor: `DREAD.near` settles about the middle (`MID`) as you walk, rises to your neck as you sprint, falls as you stand (to `WAIT`), sneak or face it; its breath and hooves must stand over the maze's wind (`tests/suites/dread.mjs` measures it); it
  keeps to the trail of your own steps, bows every flame through `DRAUGHT` (`render/flame.js`), never shows itself and never hurts. Off under `S.still`,
  in the arena, in a fight and once the maze has fallen. `tests/suites/dread.mjs` steps it by hand.
- Shared helpers (`clamp`, `lerp`, `smooth`, `seeded`, `hash21`, `tileNoise`) are in `src/util/math.js`; don't define
  them again. The world's own noise (`noise`, `fbm`, `hash2`) belongs to `gen.js`.
- **Weather look** (graphics plan in `docs/plans/graphics-plan.md`): one wetness (`wetness.js`: `wettable()` patches a
  material, each kind with its own program key; clones lose patches, so placed pieces use `wetLike`), one wind
  (`wind.js`: direction, speed, gusts → `WIND_U` in `trees.js`: grass, flowers, trees, clouds, rain and wind lines all follow it), and the shelter maps (`wetness.js`, two
  top-down depth maps of roofs/buildings and tree crowns round the player, drawn again only when what they hold changes or
  you have gone 14 m, never on a timer: `SHELTER_MAPS.redraws` counts them): under cover no rain falls,
  nothing gets wet and no wind lines blow. `tests/suites/rain.mjs` holds what the rain may cost, in counts. Rain and wind lines are GPU-only (`rain.js`, `wind.js`): rain falls in three boxes one inside another (`TIERS`, to 190 m), drawn in `over`; where the drops land, `rain.js` picks a few places a frame (`SPLASH`, to 50 m) and the GPU throws up to six squares from each, on the top of whatever the solid map holds: roofs, sites and boulders (`veg.crowns(…, true)`), and on the hero (`WETTED`).

## Code map
- `src/world`: `gen.js` heights, biomes, the Olympos peak · `sites.js` site placement and pads · `dead-form.js` the Dead Lands' land, road and ash (pure) and `deadlands.js` what stands on them (the packs' props, colours baked in, merged by square in one material; small ones sink at their own distance; standards, smoke, vultures; all placed by dice of their own) · `roadline.js` a road laid over the land (both roads) · `propkit.js` what both places' props are made with (the models, their looks, `Builder`, the carved stand-ins, smoke, stones with words) · `lair-form.js` and `lair.js` the Chimera's lair · `flora.js` species and
  layout (the ground cover, `groundCover`, comes last in each cell with dice of its own: flowers, bushes, stumps,
  logs, moss, pebbles, lilies… whose pack models keep their own size, `natural`; each piece goes by the biome where it
  stands, and some kinds pick their looks by land: `FLOWER_KINDS` per stretch of meadow, `BUSH`) · `reach.js` how far the mist and grass reach · `vegetation.js` near/mid/impostor bands (`impostors.js`: hemi-octahedral impostors painted at load, lit like the near trees) (`flora-pack.js` the pack's trees, rocks and shrubs in the carved species' places) · `rock.js` the shared stone material (`stony`, `ROCK_MAT`: grain, cracks, moss and lichen by biome) and `wood.js` bark (`barky`) and worked wood (`woody`: grain along each plank); one program each, patched in place, `keep()` so clones keep them · `trees.js` tree builders, wind and light uniforms · `grass.js` ·
  `terrain.js` + `terrain-worker.js` (worker pool, `pool.js`; `farmap.js` the far ground in texels: each patch past the near ground a picture of its own, baked by the workers into one atlas, its texels as big on screen near or far, lit one by one, the sun in steps) · `structures.js` + `greek.js` the sites' buildings and
  props (`site-pack.js` the pack's props and pieces in their places) · `town.js` the abandoned town and the small scenes about the island (`SITES.town`, `SITES.spots`) · `sky.js` (the sun crosses square to the Olympos–storm line, `SUN_RISE`), `clouds.js` (low-poly cumulus from the packs, the storm deck, Olympos's cap, banks and valley mist; `cloudAt` folds into the fog), `weather.js` (+ `rain.js`, `wind.js`, `wetness.js`; a full fog closes to `FOG_FAR` 32 m), `lightning.js` (strikes, flashes, thunder delayed by distance; shared by the weather's storms, the wall and the boss fights: the branching channel, its leader, return strokes and afterimage, drawn in the wall's bolt pass; `docs/plans/lightning.md`), `water.js` the sea, `river.js` the river (its course from the spring on Olympos, the falls, the deep reach and the lake, carved into `heightAt`; `waterAt` is the water's level anywhere, which swimming, wading, creatures and building all use; pure, so workers take it) + `river-water.js` (its surface: refraction from a copy of the scene, SSR on High and Ultra, caustics, flow and foam, the falls' curtains and spray), `giantwood.js`, `ambient.js` (+ `fireflies.js`, GPU), `stormwall.js` + `storm-shader.js`, Zeus's wall as a supercell (shelf, tower, anvil, dome): a volume marched at a sixteenth of the pixels just before the atmosphere pass, kept from frame to frame, its light in a small 3D grid, skipped when out of view; on Low a mesh of the same shape; its sound fades out by ~1.4 km (`docs/plans/storm-wall.md`) · `cave.js` the Giants' caves' rock (a worker-built field in the terrain's material; the hill and the cut in gen.js `CAVE_FORM`) · `groundcut.js` · `pickups.js`
  (+ `pickup-layout.js`) · `colliders.js`. `src/util/math.js` shared helpers (`clamp`, `lerp`, `smooth`, `angDiff`, `seeded`, `hash21`, `tileNoise`). `src/assets.js` model and texture loading. `src/input.js` keyboard and mouse.
- `src/render`: `core.js` renderer, composer, adaptive resolution, and the sun's shadows (`docs/plans/shadows-plan.md`):
  two cascades, a sharp near map (64 m, a little ahead of you, every frame) and a coarse far one (220 m: a second light
  that gives no light), blended in the `sunShadow` shader patch, which also cuts part of the sky's light in shade. The
  far map holds only what stands still, so it is drawn again only after `SHADOW.farStep` metres or `farTurn` degrees of
  sun: mark anything that moves `userData.nearShadow` (hero, creatures, pickups: near map only); trees cast into it by
  their leaves, trunks only into the near map (`SHADOW.onPass` lets `veg` choose what each map draws). By moonlight the
  far map is empty and trees cast only within `SHADOW.nightR`, fading out by `nightFade` from the camera. A face turned from the sun or grazed by it is let off its own shadow by how it lies (`SUN_SELF` in core.js: without it the maps, drawn from things' far sides, stripe it), but not leaves, grass or land; plants' stone and bark ask for it with `SUN_FACES`. Grass takes the shadow from low on each blade · `atmosphere.js` mist, haze, cloud shadows, ambient
  occlusion (half resolution from the depth, navy, Medium and High), grade, and the light in the air: screen-space sun shafts (quarter resolution, blurred out from the sun), the woods'
  haze (a half-resolution march blended over frames, its thickness from a world texture of how wooded each place is, lit
  through the far shadow map) and the flecks of sun on the forest floor. None of it may depend on where the player stands
  (`tests/suites/light.mjs` walks out of a wood and back and fails on any jump; notes in `docs/plans/light-study.md`) ·
  `occlusion.js` the camera's collision (`castCamera`: a sphere swept from the head against colliders, built pieces, site roofs and floors, cave rock and the ground pulls the camera in, Valheim's way; trunks stop it, leaves don't, and crowns still fade) · `pixel.js` the texels on everything, Mild the game's one look since 21 Dec (not in the menu; Off, Strong and Pixel art only by `setPixel`) (`pixelSnap`/`pixelTex`: surface detail snapped to texels, the light never; a texel never fades out with distance, it grows, about three pixels across at 720 lines: `pxGrowD`, for any shader with texels of its own, its tones eased by `pxEase`; a skinned model stored at another scale than it stands needs `unit`; what each asset has: `docs/reviews/2026-12-pixel-audit.md`; `pixelate(mat, look)` puts any other material in texels, one program for all, the look in its uniforms: a material made later needs it, and a copy `pixelLike`; stone, bark, planks and the hero have their own, `ownTexels`; stone, marble, plaster, earth, bark and wood are drawn, never random: `paint.js` (pure) paints a tile of each at start-up, looked up by `pxPaint` at a texel's middle, a grown texel by its mip level; `soft` in a look lets a pack texture that is only blotches give way to its mean colour under the paint; a merged mesh says which parts are rock by vertex alpha 0, `propkit.js`. Its fourth choice, Pixel art: `PX_ART`, its code only in programs with the `PXA_ON` define, which `pxaMat` gives every material listed (pixelate, ownTexels, the terrain, grass, impostors: a new kind of surface that should take part is listed too); a surface says where its texels lie with `pxaSet`, and core.js's light then works out at their middles, the sun in steps; `pxaPal`, `pxaRamp`, `pxaStone` the palette, the ramps, painted stone; the picture 360 lines tall, unsmoothed, `GFX.art`; `tests/suites/pixel-art.mjs`) · `pixfx.js` the effects in texels (the user, 20 Dec: "wherever we can… pixelated"): `FX_TEXEL` 13 to the metre, the lair's flame as `PIXFIRE_GLSL`, `fireCard`/`fireBundle` for every fire (campfires, braziers, sites, the torch), `pixFlat` for marks on the ground, `PX_BLOCK_GLSL` for what hangs in the air (lightning); reflections (fire light, glints, the sky in wet ground; never the river's or the sea's, which the user wants smooth) worked out once a square, `pxrefl.js` (`REFL_GLSL`: `pxReflSnap`, squares on the surface near and of the screen, `PX_REFL`, further off; in three's light for every lit material but skinned ones, core.js); the particle pool (`emit.js`), the aura and fireflies draw in the same squares with hard steps · `groundlight.js` light, heat and shadow laid on the ground itself, by its depth (shockwaves, warnings, the light under spoils: never a flat ring or disc) and `shaft.js` the light standing over it · `shake.js` the camera's shake (handed on by `fx.js`; the lightning takes it from here, or the imports go round in a circle) · `fx.js`, `bossfx.js` (the bosses' aura and the body blowing away: GPU points), `bossblows.js` (what follows each boss blow and the fight's bolts: scorch, glowing cracks, arcs, the goat's runes) `flush.js` (a singing tree's birds taking wing) on `emit.js` (a GPU particle pool, each particle written once as it's born), `bite` in `fx.js` (what an axe or a pickaxe strikes out, flung back at you; how hard the view jolts is a ladder, in `shake.js`), `killfx.js` (what flies out of a creature as it ends, once, as its body goes (`splash` in creatures.js), by kind and size, `REMAINS`: a new creature needs its own) and the stain it leaves (`stain.js`: one mesh, the 64 newest, washed off by rain, not saved; the grass in one takes its colour, `uBlood` in grass.js), `nova.js` (the blast of light: the hero's roar, `ROAR` in trial.js, and the end of the ascension), `levitate.js` (stones rising round the hero), `blessfx.js` (Zeus's Blessing: the pillar of light over the temple's altar while the day's waits, `trial.blessReady`; the bolts as he answers; the aura of motes while it lasts), `figure.js` (the hero's shadow by the torch in their own hand: their real body and gear drawn into the fire's map on a second set of bones a moment behind theirs, so it is their shape and doesn't leap), `lights.js` (the pool of fire lights), `flame.js` (one burning for a flame and its light alike: brightness, colour, sway and gutters by a seed each) · `indoor.js` the Labyrinth's light (a map of its plan for every lit shader: the sky and the sun only under what is open above, no light through a wall; gone with its roof) · `quality.js` the preset the game started with (Ultra's reach is built in at load) · `lensdirt.js` the lens dirt and the glow in the fog, folded into the bloom.
- `src/player`: `player.js` controller and camera (`speeds.js` its speeds, and how tall each body stands, `HEIGHT`: lengths on the body are written for one `BODY_REF` tall and go by `hero.k`, heights up it by `P.up(h)`) · `grace.js` the woman's own way of moving, worked out over the clips · `spear.js` the spear in two hands: its carry, blows (`BLOWS`) and guard as poses over the clips, the arms solved to the shaft; measured by `tests/suites/spear.mjs` · `hero.js` rig and clips: the old FBX clips plus the
  Mixamo library `moves.glb`/`acts.glb` (made by `tools/assets/moves.mjs` from `incoming assets/mixamo/`, retargeted onto
  our rig's rest pose); a base layer blending walk/run/sprint, backwards, strafes and sneak by speed and direction; the
  action API `hero.action(name, {...})` for one-shots and loops (strikes, hits, deaths, actions); footsteps from the clips'
  foot contacts (`footfalls`); the stance widened in motion (`STANCE`); `floorLift` keeps feet-off poses out of the floor · `cape.js` the worn cape (Synty's, fitted to the body, a short rope sim) · `footik.js` foot placement · `stats.js` ·
  `held.js` · `hero-look.js` the hero's painted shader and the blood a kill leaves on them (`splatter`) (skin, cloth, leather, metal, hair: one program per kind, the Pixel texture in rest-pose space).
- `src/game`: `game.js` wires the systems onto `game` · `acts.js` the hero's timed actions (praying, eating, sitting, sleeping,
  kick, emotes) and what cancels them; in and out of bed off its clear side (`wakeSpot`, the mirrored clips) · `night.js`
  the night in bed as a picture (the camera out over the house, the clock run on to morning, the weather left as it is, a
  saying of the Greeks from `sayings.js`) and a new trial's first waking in the grass · `items.js` items and recipes · `inventory.js` · `crafting.js` ·
  `harvest.js` · `loot.js` what searching the sites' jars, baskets, sacks and woodpiles with E gives (each remembered by site and place in `trial.looted`) · `combat.js` · `trial.js` bosses, clues, offerings · `chimera-fight.js` the Chimera's fight, a phase for each head (`PHASES`: the lion; the burn, nothing hurting it (`c.ward`) behind waves of fire; the goat, whose fire breaks three of the lair's rocks, `Lair.crack`/`shatter`/`mend`; the fall and its silence (`MUSIC.hush`); the serpent over the body lying slain, grown by `ChimeraRig.swell`, killed by its own fangs, or thrown down by a parry for three seconds, `floored`; `c.low` is where its head lies within a sword's reach, creatures.js `inArc`), each with its sky (`render/mood.js`, in the grade and the fog); `FIGHT` its numbers, `ZONE` where each blow falls, `threats()` the same for the tests and the bot: keep them in step; its fire, venom and claws in `render/chimerafx.js`; after changing any of it run `node tests/run.mjs chimera` (four suites, `chimera-moves`, `chimera-body`, `chimera-phases` and `chimera-serpent`) and `node tests/bot/chimera.mjs --fights 7`, which plays it through the controls as three kinds of player · `guide.js` the guided steps · `quest.js` the first steps, at the side of the screen (`S.quest`; a save from before it counts as finished) · `owl.js` · `save.js` (`resettle.js`: what an older save left where the ground has since changed).
- `src/net`: `room.js` the room as the game sees it (`game.net`: opening, joining, leaving, who is here, the night), `line.js` the socket and `LIVE`, the live rooms' address, `party.js` what the menus read and ask for (`PARTY`, `DOES`), `others.js` the other players' heroes, shown `LATE` ms behind, `island.js` the shared island's shelves, `beasts.js` the shared creatures and bosses. `server`: `room.js` the room itself (knows nothing of the game), `ws.mjs` and `local.mjs` for the dev server and the tests, `worker.js` + `wrangler.toml` for Cloudflare.
- `src/build`: `pieces.js` piece definitions · `build.js` placement, snapping, support · `home.js` comfort and Rested, a fire's smoke under a closed roof, wood weathering in the rain. `src/creatures`: `creatures.js`
  AI and spawning · `models.js` bodies · the Chimera's: `chimera.js` its body (`chimera5.glb`, made by `tools/assets/chimera5.py` on `chimera4.glb`'s bones: convex blocks cut from hard planes, a flat colour to each triangle; `chimeraHead5.glb` for the trophy stand; near the camera it thins away, `clearing`), `chimera-rig.js` its bones and planted paws, `serpent.js` how its tail moves (a rod of twelve points carried on from frame to frame, never a curve worked out afresh: the head leads, the rest follows by its lengths, stiffness and weight; `GIRTH` and `HEAD` in the rig go with the viper in `chimera5.py`, `TRUNK` in `chimera-fight.js` with the rig's body; `coil`, `nose`, `tk` and `ty` in `MOVES` steer it), `chimera-moves.js` its moves as keys (`MOVES`: its poses and its damage both read them, so what is seen is what hurts). `src/ui`: `scale.js` how big the interface is (everything in rem, the root's size by the window; `UI.k` for what is laid out from code), `materials.js` the menus' wood, clay, marble and bronze, painted once at load into tiles the stylesheet lays down, `menu.js` the keyboard's way through every menu and the sliders, `party.js` (+ `party.css`) playing together on the screen: the ship to invite or join by, the crew list, the words that somebody came, fell or left, `argo.js` the ship's drawing · `hud.js` the HUD and the inventory, `map.js` the map, its markers (`MARKS`, `S.map.marks`) and the compass, `title.js` the title and pause menu, `film.js` the two studios' logos at every start (`studioLogos`; any key or click skips) and the intro film after Begin the Trial (`introFilm`; only E skips, offered at ten seconds; `?nofilm` leaves both out; the videos are in the git-ignored `assets/video/pack/`, which `backup.mjs` carries to the live site; missing, the title just comes up), `intros.js` the local-only Intros menu,
  `buildmenu.js` the hammer's menu (`thumbs.js` its pictures: each piece's model drawn by a small renderer of its own, a few a frame while it's open), `creator.js` the character creator, `settings.js`, `patchnotes.js`, `devmenu.js` the dev
  tools (+ `script.js`, the trial's script they show), `perf.js` the performance overlay (F3; F4 copies a full report for players to paste), `icons.js` (+ the black-figure
  `icon-set.js`, shared with the prototype). `src/audio/sound.js`: the team's recordings, synthesis where there are none (its context opens while the world
  loads): effects, ambience and music each on a bus (the settings' sliders); `play()` picks a variant (never the last),
  varies pitch and volume, places a sound with `at` (pan and fall-off from the camera, `listen()`; muffled indoors) and
  skips a repeat in the same instant; beds load when first wanted (`bed()`), fires crackle where they burn (`fires()`); birds sing only from a hundred and fifty trees (`birds()`, `world/bird-points.js`, baked by `node tools/bird-points.mjs`: again after any change to the trees);
  `AUDIO.log` and `AUDIO.meters()` for the tests (`tests/suites/audio.mjs`). `src/audio/music.js`: the music, Valheim's
  way (a land's track on coming into it, at dawn and dusk, then minutes of quiet; home by your fire; the bosses' fights;
  the title's and the story's), streamed from `<audio>` when it first plays.

## Style
Comments are full sentences that say why, in plain British English, often on the line they explain; dense one-line
statements are the norm in this codebase. Match the surrounding code rather than reformatting it.
