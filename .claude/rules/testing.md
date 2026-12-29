---
paths:
  - "tests/**"
  - "tools/{check-*,shots,dev-server,lint-hook}.mjs"
  - "src/dev/**"
  - "dev/**"
---

# Tests, the arena and the lookout

- Olympos from afar (`?olympos`, or the Olympos tab on `/dev/`; local only, saving off): straight to a lookout over the
  mountain, flying, for the far ground (`src/dev/olympos.js`): B the far texels on and off, L the light's steps, H the hour, V the lookout.
- The fight arena (`?arena`, or the Arena tab on `/dev/`; local and LAN only, never on the live site): the real game with every
  weapon and the best gear, saving off (the player's save is only read, for their look), a panel on ` or F2 (`src/dev/arena.js`:
  spawn any creature by kind, level, age and look, fight either boss through the trial's own summoning and reset it, god
  mode, slow motion, hit rings, a blow-by-blow readout) and notes kept with what was being fought (`arena-notes.js`), copied
  for feedback. `structures.keep`/`restore` stand a broken arena up again there; `tests/suites/arena.mjs`.
- `node tests/run.mjs sites`: the sites' fingerprint (`tests/suites/sites.mjs`): every site's meshes, solids, floors,
  things to use and colliders, and every plant's geometry, hashed in the page. Run it before and after moving code in
  `structures.js`, `town.js`, `greek.js`, `site-pack.js` or `trees.js`; when the sites are *meant* to change,
  `--update` and paste the new fingerprint.
- `node tests/run.mjs menus`: the menus, the pack and the ship by mouse and by keyboard, at several window sizes. A name
  ending in `.mjs` runs that one file (`coop.mjs`); any other runs every suite whose file begins with it.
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
