---
paths:
  - "tools/assets/**"
  - "src/assets.js"
  - "src/world/{flora-pack,site-pack,propkit,felled,trees,wood,vegetation}.js"
  - "src/player/{hero,held,cape,hero-look}.js"
  - "src/build/kit.js"
  - "src/creatures/models.js"
  - "src/audio/**"
  - "assets/fonts/**"
---

# Models, sounds and fonts: where they come from and how they get in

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
