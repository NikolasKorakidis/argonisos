# Argonisos: the Trial of Zeus

An open-world survival game in three.js, in the spirit of Valheim: you wake on Nisos with nothing, learn what you can
make from what you pick up, build shelter against the cold and the rain, and track down the beasts that rule each land.

## Run
Once, on a new computer (Node 22 or newer; `docs/handover.md` has the steps in full):
```bash
npm run setup # the packages, the tests' browser and, for those who may read them, the licensed models and sounds
```
ES modules need a local server:
```bash
npm run dev   # then open http://localhost:8000
```
The dev server reloads open pages when a file changes. three.js r160 is vendored, so it runs offline.
`index.html?play` skips the title screen (handy for testing).

## Test
```bash
npm test              # every suite: the whole trial end to end, building, features, movement, bosses, performance, looks
npm run test:quick    # without the slow ones (perf, visual, creatures, combat, light, structures)
npm run playtest -- --minutes 20   # a bot plays on its own and writes a report of what went wrong
npm run check         # no browser needed: nothing private tracked, lint, the stylesheet, the tests' imports, import
                      # cycles, unused files, and the world's fingerprint
```
The tests play the real game in headless Chrome on the GPU. Reports, screenshots and diffs land in `tests/reports/`.
After a change meant to alter the look, check `tests/reports/visual.html`, then `npm run test:update`.
Every pull request runs `npm run check` on GitHub Actions (`.github/workflows/ci.yml`; its runners have no GPU and no
licensed pack files, so the game suites run locally), and must target `main`. GitHub Pages publishes only what the game
needs (`.github/workflows/pages.yml`), and the title screen shows which build it is serving.

## The trial
- **Explore.** A 2.9 km island: the meadows of **Pedias** in the middle, the dark forest hills of **Yleos** around them,
  and the marsh of **Valtos**, sealed this milestone behind Zeus's storm wall.
- **Craft.** Recipes appear once you've held one of their materials (**C**). Better gear needs a workbench, most of it
  under a roof; stronger materials need the bosses' heads.
- **Survive.** No hunger: health 25 and stamina 50, raised for a while by what you eat (three food slots). Rain soaks
  you, night and wet make you cold; a fire and a roof put that right. Sleep in a bed to wake rested and to come back
  there when you fall (your belongings stay in a grave where you died).
- **Build** with the hammer: walls, floors, roofs, doors, stairs, fences, beams, plus workbench, campfire, cooking
  stand, bed, chest and torches. Pieces snap together and need support: the hammer tints them by how well they're held.
- **The bosses.** Marks carved in ancient olive trees lead to the Minotaur's Labyrinth; carvings in the Giants' caves
  lead to the Chimera's shrine. Lay the tribute on the altar to call the beast, then take its head to the Ancient
  Temple: Zeus grants its power (**F**) and the next tier of crafting. Pray at his altar once a day for his blessing.
- An owl tells you all this the first time you pick something up.

## Controls
WASD move · Shift sprint · Space jump · Ctrl sneak · mouse look (click to lock) · LMB strike / place / loose ·
RMB block, draw the bow, or (hammer) open the build menu · E use · 1–8 hotbar · Tab pack · C craft · M map ·
F power · R turn a piece · MMB / X take a piece down · Esc pause.
Debug: F3 info line · F9 free camera · T (with F3 on) time ×60.

## Code
- `src/`: the game. `assets/models/`: models and textures. `vendor/three/`: three.js r160 and its add-ons (untouched).
  `legacy/`: the old prototype. `tests/`: the suites and the playtest bot. `tools/`: the dev server, the checks, a lint
  hook for Claude Code and the asset pipeline. `docs/handover.md`: where the work
  stands, what was decided and what is open; `docs/code-map.md`: what each file does; `docs/plans/`: plans, each with its
  status; `docs/reviews/`: reviews.
- `src/world`: generation (`gen.js`), sites, streamed terrain (`terrain.js` + `terrain-worker.js` in a worker pool),
  vegetation in three bands (full trees, light far meshes, impostor cards), grass, sky, water, weather, storm wall,
  pickups, structures.
- `src/player`: the hero rig and its clips, controller and camera, stats, held models.
- `src/game`: items and recipes, inventory, crafting, harvesting, combat, the trial (bosses, clues, offerings), the owl,
  saving.
- `src/build`: building pieces and the build system. `src/creatures`: bodies and AI. `src/ui`: HUD, map, title, icons.
- `src/audio/sound.js`: the team's recordings (converted from the licensed packs, so not in this repo), placed in the
  world and mixed on buses, with WebAudio synthesis where there is no recording; `src/audio/music.js`: the music.
- The world saves to browser storage every minute and when the page closes.

## The classic prologue
The earlier quest-driven prototype (Nestor, the Windbinder, the Drowned Ship) is still playable at
`legacy/classic.html` (`legacy/game.js`, `legacy/play.html`); the old `classic.html` and `play.html` addresses on the
live site redirect there.
