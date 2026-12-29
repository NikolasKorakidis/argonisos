# Handover: where Argonisos stands

> Status: kept up to date. Last brought up to date on 29 December 2026, after Patch 47. If you change what is written here,
> change it here too.

For whoever picks the project up next, on another computer or in a new session. `CLAUDE.md` has the rules and
the commands, `docs/code-map.md` says what each file does, and the traps of each part are in `.claude/rules/`.

## A new computer, step by step

1. Install [Node](https://nodejs.org) 22 or newer, Git, and the [GitHub CLI](https://cli.github.com). Then `gh auth login`,
   with the account that can read the private assets repo.
2. `git clone https://github.com/NikolasKorakidis/argonisos.git`, then `cd argonisos` and `npm run setup`. It installs the
   packages and the tests' browser, and fetches the models, sounds and films (some 210 MB).
3. Copy the `concept/` folder over by hand (below), and run `npm run setup` once more: it puts Claude's notes in place.
4. `npm run dev`, then http://localhost:8000. `npm run check` should pass; then `node tests/run.mjs loop` plays the game.

Without step 1's sign-in the game still runs, with carved stand-ins, but it has no animals or bosses.

**From then on:** `git pull`, and `npm run setup -- --packs` when somebody has backed up new pack files. Finish by pushing: what
is only on one computer can't be picked up on the other. Don't work on one branch from both at once.

### What GitHub doesn't have

| What | Where it is | When you need it |
|---|---|---|
| `concept/`: the private design folder, with `concept/handover/` (Claude's notes, the conversations, the intro film's project) | Only on the owner's computers. **Never on GitHub, not even in a private repo.** Carried by hand | To know the reasons behind things; to change the film |
| The converted models, sounds, icons and films, the Mixamo clips and the font sources | The private assets repo. `npm run setup` fetches them, `tools/assets/backup.mjs` sends new ones | Always |
| The raw Unity packs and the team's audio (about 11 GB, `incoming assets/`) | The team's drive | Only to convert something new from a pack |
| `assets/models/pack/all/`, every pack model on its own, and the Blender catalogues | Made again from the raw packs (`everything.mjs`, `catalogue.py`) | The asset browser on `/dev/` |
| Saved games | Each browser's own storage | They don't travel. A shared world is kept in its room |

### Other accounts and programs

- **The rooms** for playing together run on the owner's Cloudflare account, on the free plan. To deploy them from a new
  computer: `npx wrangler login`, then `npx wrangler deploy`, from `server/`. The site's own deploy doesn't touch them.
- **Blender** makes the trees, the Chimera, the rocks and most conversions. If it isn't in `/Applications`, set `BLENDER` to
  its program.
- **Windows:** the tools and tests are written to run there too (Direct3D 11 for the tests' browser), but so far they have
  only been run on a Mac. The reference pictures in `tests/visual/baseline/` were taken on a Mac; another graphics card
  may draw them a little differently, so a failing `visual` there isn't a fault by itself. Don't accept new ones from it.

## Where it stands

- **Live** at https://nikolaskorakidis.github.io/argonisos/, Patch 47. Every push to `main` goes live by itself once the
  checks pass.
- **What is in it:** a 2.9 km island with two lands to play (Pedias, Yleos), one sealed (Valtos), Olympos to climb, two
  bosses (the Minotaur in the Labyrinth, the Chimera in her lair), building, crafting, cooking, weather, an owl for a guide, the intro
  film, and playing together for up to four.
- **What each patch brought** is in `src/ui/patchnotes.js`, in the players' words; the reasons are in `docs/plans/`.
- Nothing is half done. `main` holds all of it but one branch, `three-r187` (below).

## What was decided, and why

| Decision | Why |
|---|---|
| Stay on three.js; no other engine | It runs in any browser, goes live on every push, and a rebuild would cost months. The map's size is the risk, not the renderer |
| Later: a very big map, a stylised Greece of many lands | Suggested as islands, with the sea as cheap space between. It would need streamed assets by region, saves by region, and a floating origin past some 10 km |
| Valheim is the measure for controls, HUD, combat and camera | The owner judges by it. A draw bar on the bow was taken out again because Valheim has none |
| The Mild pixel look is the game's one look | Chosen over Off, Strong and Pixel art, which remain in the code but not in the menu |
| Things in pixels, light smooth | Squares on the moon, the fireflies and the fog looked wrong; reflections stay in pixels, but not the river's and the sea's |
| No quest place in sight of the start | The Labyrinth, seen from the meadows, spoiled the olive trees' trail. It moved to Skotos, behind crags |
| What you hold slows you by its weight | So that putting a weapon away is worth it |
| The bow hurts as much as it is drawn, and arrows fall | Long shots are to be judged |
| The Chimera is dark, scary and low poly, not colourful | The first ones looked childish |
| The torch is the main light in the Labyrinth | It was much too bright once, and was put back |
| Playing together goes through a small server; four players, eight in the code | A host's browser stops when they change tab. `docs/plans/coop.md` |
| The two studios' logos play at every start; the film only after Begin the Trial, E skips it from ten seconds | A tester's request |

## Open

**Waiting for the owner's word. Don't begin these unasked, but bring one up when the work comes near it.**

- **Armour is too strong.** Full Cretan gear takes a dryad's blow of 4 to 6 down to about 0.2: only giants still hurt. Choices:
  make the formula (`armorReduce`, `combat.js`) a share that never reaches nothing (recommended), lower the
  armour's values, or raise what creatures do.
- **three.js r187**, on the branch `three-r187`: it works and looks the same, but was made from an older `main` (Patch 34),
  so it needs bringing up to date. Read `docs/plans/three-upgrade.md` on that branch first. A move to WebGPU was judged not worth it yet.
- **The Chimera's difficulty**, once more people have fought her.
- Taking out the code of the Off, Strong and Pixel art looks. · A slider for the interface's size.
- Real height data for Olympos; its top looks a little like a drum from the north-west.
- **What the testers might play next:** names on map markers, and a second quest line by the owl (`docs/plans/tester-feedback.md`).
- The "worth doing later" lists in the graphics plans (`light-study`, `lightning`, `shadows-plan`, `ultra-plan`, `far-view`).

**Known, not solved**

- **Speed on Windows** hasn't been measured since Patch 36. A Shift+F4 report from a player's PC (F3 first) would tell.
- The ground's shader reads 18 textures; many cards promise only 16. No machine tried so far has minded.
- Now and then a skeleton that has lost sight of you stands where it is and doesn't go back to its post. `skeletons` catches it on
  some runs and records what stopped it; it is older than playing together.
- Playing together has been tested with two, not with four, and not from Windows.
- In a thick wood with the camera pulled far back, a trunk hides the hero more often since Patch 47 made trunks solid.
- **Checks that now and then fail in a long run and pass alone:** `chimera-serpent`, `coop-chimera`, `pixel-art`, `storm`, `tester`,
  `skeletons`. The cause was never found. `tests/reports/history.jsonl` keeps each check's record on the computer it ran on.

**Clips nobody uses yet** (Mixamo, in the library): a crouched ready stance, a real drink, a throw. Missing, and worth finding:
chopping, mining, hammering, eating, carrying, climbing, sitting down, lying down.

## How the work goes

1. Branch from `main`. Build it, with a check of its own in `tests/suites/` that fails without the change.
2. Run the suites it touches, then look at it in the game: passing isn't the same as looking right. The
   tests passed while a shared world's animals were invisible: they counted that a beast was there, not that it could be seen.
3. Player-facing: a line in the patch notes, in plain words. New pack files: `backup.mjs`, before merging.
4. `npm run check`, push, a pull request into `main`; its checks pass, then merge. It is live in about three minutes.
5. `npm run live`. Players must refresh the page to get the new version.
6. Bring this page up to date.
