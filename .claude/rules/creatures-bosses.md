---
paths:
  - "src/creatures/**"
  - "src/game/{trial,chimera-fight,stone,bossend,ascend,combat,dread,harvest}.js"
  - "src/render/{bossfx,bossblows,bossskin,chimerafx}.js"
  - "src/world/{maze,labyrinth,lair,lair-form,cave}.js"
  - "tests/suites/{creatures,combat,giants,skeletons,minotaur,labyrinth,dread,chimera*}.mjs"
  - "tests/bot/chimera.mjs"
---

# Creatures, the bosses and their places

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
- **Ordinary creatures strike by `HASTE`** (creatures.js: 1.5, mostly off the wait) **and `SWIFT`** (models.js, off the blow);
  the bosses don't. Their wind-ups' least lengths are held in `combat` and `skeletons`.
- **Two ways lead through the maze** (`M.ways` in `maze.js`: one round each side, 20 to 30 cells, nothing shared but the gate
  and the arena's door), and its fires burn only along them (`litWay` in `labyrinth.js`); a bowl off them is cold.
  `tests/suites/labyrinth.mjs` walks the hero along both by the controls.
- **Something follows you in the Labyrinth** (`game/dread.js`): it is there from the first corridor: `DREAD.near` settles about the middle (`MID`) as you walk, rises to your neck as you sprint, falls as you stand (to `WAIT`), sneak or face it; its breath and hooves must stand over the maze's wind (`tests/suites/dread.mjs` measures it); it
  keeps to the trail of your own steps, bows every flame through `DRAUGHT` (`render/flame.js`), never shows itself and never hurts. Off under `S.still`,
  in the arena, in a fight and once the maze has fallen. `tests/suites/dread.mjs` steps it by hand.
