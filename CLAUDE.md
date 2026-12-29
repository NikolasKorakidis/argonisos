# Argonisos: notes for working on the code

A Valheim-style open-world survival game in three.js r160, plain ES modules, no build step. `index.html` loads
`src/main.js`; an import map points `three` at `vendor/three/three.module.js` (add-ons in `vendor/three/jsm/`).

## Start here
- **New to the project, or on a new computer: read `docs/handover.md` first.** It says where the work stands, what has been
  decided and why, what is open, and what can't be fetched from GitHub. `npm run setup` fetches the rest.
- If `concept/handover/README.md` is there, read it too: the private half (the notes and the conversations so far).
- `docs/code-map.md` says what each file does. `docs/plans/` has a plan for each big piece, each with a status line, and
  `docs/reviews/` the audits.
- **The traps of each part are in `.claude/rules/`** and load by themselves when you read a file of that part. Before you
  *plan* work there, or if you are reading by another way than the Read tool, open them yourself: `world`, `render`,
  `build`, `creatures-bosses`, `coop`, `game`, `assets`, `testing`.
- Layout: `src/` the game · `assets/` models, textures, fonts · `vendor/` third-party code (never edit) · `legacy/` the old
  prototype (leave it alone unless asked) · `tests/` · `tools/` the dev server, the checks, the asset pipeline
  (`tools/assets/`) · `server/` the rooms for playing together · `incoming assets/` files as they came, never in git ·
  `concept/` private. Nothing is left loose at the root.

## Rules
- **`concept/` is private.** The whole folder is git-ignored; its design docs must never be committed, pushed, quoted
  in commits, PRs or patch notes, or served (the dev and test servers refuse `/concept`, the deploy leaves it out).
- Branch before committing; PRs go to `main` (CI refuses any other base: a stacked PR never reaches the live site). Push with `git -c credential.helper= -c credential.helper='!gh auth git-credential' push`.
- **Licensed packs stay out of the public repo.** `incoming assets/` (as they came) and `assets/*/pack/` (converted) are
  git-ignored. The game's share of them is in the team's private repo, and the live site is built from that: after
  converting anything new, run `node tools/assets/backup.mjs` *before* merging to `main`, or the live site lacks it. How
  models, sounds and fonts get in: `.claude/rules/assets.md`.
- Player-facing changes go in the patch notes (`src/ui/patchnotes.js`, the `PATCHES` list) in plain player language.
- When a piece of work is done, bring its notes up to date in the same commit: the trap in `.claude/rules/`, the file in
  `docs/code-map.md`, the plan's status line, and what is open in `docs/handover.md`. Keep this file under 200 lines.

## What the owner wants (it settles most questions)
- **Valheim's way** for controls, HUD, combat, camera and survival: start from what Valheim does, and add nothing it lacks
  unless asked.
- **What is a thing is in pixels, what is light is smooth.** Surfaces, flames, sparks, smoke, blood, marks on the ground and
  reflections are in texels; sun, moon, fireflies, glows, beams, mist and fog are smooth, and so are the river and the sea.
- **Nothing cheap:** no flat ring or disc on the ground (light the real ground, `groundlight.js`), dark and realistic
  before colourful, weight in every blow, always a steady frame rate.

## Run and test
- `npm run dev`: dev server on :8000 with live reload (`tools/dev-server.mjs`). `index.html?play` skips the title screen.
- `npm run check`, all without a browser: the repository guard (`tools/check-repo.mjs`: nothing under `concept/`,
  `incoming assets/` or `assets/*/pack/` and no spreadsheet at the root is tracked or staged; every tracked JSON file
  parses), lint (ESLint, mistakes only, no style rules), the stylesheet (`tools/check-css.mjs`), the tests' in-page
  imports (`tools/check-snippets.mjs`: every `await import('/src/…')` in `tests/` names a file that exists and names it
  exports, so a move or rename fails here and not only on the GPU), import cycles (Madge, from the game, the worker and
  the dev pages), unused files and dependencies (Knip) and the world fingerprint. GitHub Actions runs it on every PR
  (`.github/workflows/ci.yml`, which also refuses a PR not aimed at `main`); its runners have no GPU and no pack files,
  so it must pass without them, and the game suites below run here, not there. `/check` (a project skill) runs both.
- `npm test`: every suite in `tests/suites`. `npm run test:quick` skips the ones marked `slow` (perf, visual,
  creatures, combat, light, structures). Both take many minutes, far more on a busy machine: `tests/reports/results.json`
  has each suite's `secs` (a full run is also kept as `results-all.json`). `node tests/run.mjs loop build` runs suites by
  file-name prefix; `--headed` to watch.
- `npm run test:world`: the world's fingerprint (`tests/suites/world.mjs`): heights, biomes, slope rule, ground colours,
  sites, trees and pickups hashed in Node. Any refactor must leave it unchanged; when the world is *meant* to change,
  `node tests/run.mjs world --update`, paste the new fingerprint, and bump `WORLD_LAYOUT`.
- `node tests/run.mjs sites` before and after moving code that builds the sites or the plants; `node tests/run.mjs
  placement build structures` after any change to `build.js` or `pieces.js`; `node tests/run.mjs chimera` after any to its fight.
- `node tests/run.mjs rooms` (no browser) and `node tests/run.mjs coop` (`coop`, `coop-join`, `coop-island`, `coop-fight`,
  `coop-minotaur`, `coop-chimera`: two games each, opened by `duo` in `tests/lib/pair.mjs`): after any change in `src/net/`, `server/`, or to what a
  creature, a boss, a building or the save does. The dev server holds the rooms (kept in the git-ignored `.rooms/`): two windows of
  one browser are two players.
- `npm run test:update`: accept new screenshot baselines after an intended look change (check
  `tests/reports/visual.html` first). Never to make a refactor pass: a changed picture means the game changed.
- Timings depend on the machine: check `uptime` first; with another heavy app running, perf numbers mean nothing.
- **Two game windows at once is the most a 16 GB machine takes** (about 3.5 GB each): run at most two suites side by side,
  one two-player suite (`coop*`) at a time, and the perf suites alone. A suite that fails in a long run is run once more by
  itself before it is called broken or flaky.
- `npm run playtest -- --minutes 20 --seed 7`: the bot plays unattended; report in `tests/reports/playtest/<time>/report.md`.
- Claude Code lints every JS file it edits (`.claude/settings.json` → `tools/lint-hook.mjs`) and gets the errors back.
- The deploy (`.github/workflows/pages.yml`, on every push to `main`) publishes only `index.html`, `src/`, `vendor/`,
  `assets/` (with the packs from the team's private repo) and `legacy/`, and stamps the commit and date into
  `index.html` for the title screen. Anything new the game fetches must live under one of those.
- `npm run live` after a deploy: two players on the live site, the newest build, nothing missing, every creature seen by
  both. The rooms are not part of the deploy: after a change in `server/`, `npx wrangler deploy` from there.

## How a frame runs (`src/main.js` `loop`)
input → `game.update` (creatures, trial, build, combat…) → `player.update` → sky, weather, fog → giant forest, water,
shadows → terrain and vegetation streaming (`veg.update`, `updateCuts`, `updateGrass`) → `game.lateUpdate` (fx, lights,
occlusion) → HUD → `veg.cull` (packs the visible near trees into their batches) → `structures.cull` → ambient particles →
`updateAtmosphere` → `render()` (RenderPass → atmosphere → bloom → output) → `adaptResolution`.

## True everywhere
- **The world is deterministic, and saves count on it.** Terrain, sites, flora and pickups come from hashes of position, and saves refer to
  trees and pickups by index within their cell. Append new species or pickup kinds at the end, with their own hash,
  so existing indices don't shift. Never draw from a shared random sequence in a way that changes the order for code
  after it (`greek.js` textures have their own dice for this reason).
- Saves remember felled trees and pickups by their place in the layout: bump `WORLD_LAYOUT` in `save.js` whenever flora
  or pickup layout changes.
- **Playing alone must stay exactly as it was**, and what is new must also work for two: anything saved with the world, or
  that a creature decides or does once, has to be told to friends (`.claude/rules/coop.md`).
- Shared helpers (`clamp`, `lerp`, `smooth`, `seeded`, `hash21`, `tileNoise`) are in `src/util/math.js`; don't define
  them again. The world's own noise (`noise`, `fbm`, `hash2`) belongs to `gen.js`.
- Anything big or new that first appears in play goes through `render/ahead.js` or `warmUp`, or the game stutters; anything a
  worker imports stays free of three.js and the DOM.
- In a shader, a texture read inside a loop or an `if` uses `textureLod(t, uv, 0.0)`: Windows unrolls it otherwise.

## Style
Comments are full sentences that say why, in plain British English, often on the line they explain; dense one-line
statements are the norm in this codebase. Match the surrounding code rather than reformatting it.
