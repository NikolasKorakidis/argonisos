# The tester's list: what we built, how to try it, what comes next

> Status: every point is built (Patch 41, 22 December 2026). "Next" is open: ideas for the round after they have played it.

The list came on 22 December. This page takes it line by line: what the game does now, the quickest way to see it, and the
touch that goes past what was asked. Each point has a check of its own in `tests/suites/tester.mjs`, unless another suite is
named.

## The five to show first

If they only have ten minutes, these are the ones they will feel.

1. **The freezes.** Begin a trial and run to the town, then on to Skotos. Nothing should stop.
2. **Skotos and the Labyrinth.** Go at noon: a red sky with half its light. Then go inside without a torch.
3. **E does what you aim at.** Put a chest next to a workbench and look from one to the other.
4. **Arrows.** Shoot ten into the ground and walk the line picking up the whole ones.
5. **Birds.** Stand under a singing tree, then put an axe in it.

## Line by line

### Starting out

| They asked for | What it does now | How to try it |
|---|---|---|
| The film after "Begin the Trial", with [E] to Skip from ten seconds | It plays once, between the button and waking by the river. The line comes up at the bottom right at ten seconds, and only E skips | Begin a new trial |
| The quest line: hammer, building menu, stone, wood, rope, temple, "enjoy the game" | Their steps in their order, one at a time. **Extra:** each says what is missing (2 / 4 wood), and is ticked with a chime before the next comes up. A game already begun never sees it | Begin a new trial |

### Smoothness

| They asked for | What it does now | How to try it |
|---|---|---|
| No more freezes | What is about to come into view goes to the graphics card a little each frame, before you can see it (`render/ahead.js`). The first of each creature and the first wall are made ready early | F3 shows the longest frames; F4 copies a report we can read |

The recording they mention never reached us. We found the freezes by measuring the places where the game stopped on our own
machines. **What we need from them:** an F4 report from their PC, taken just after any stop that is left.

### Hands and tools

| They asked for | What it does now | How to try it |
|---|---|---|
| Interact only with what the cursor is on | E answers to the thing under the crosshair and nothing beside it | A chest beside a workbench |
| The building menu without holding the button | One press opens it and it stays | Hammer, right mouse button |
| Drop an item anywhere on the screen | Anywhere outside the pack throws it down | Drag from the pack |
| Grass and flowers gone where you build | Nothing grows through a floor or a wall's foot | Build a floor in a meadow |
| Raw and cooked meat icons the other way round | Swapped | Cook a piece |
| 50% more fiber | Half as many bushes again, across the island | Any walk through the meadows |

### The hunt and the fight

| They asked for | What it does now | How to try it |
|---|---|---|
| Half the arrows stay where they hit, or go into the loot | A whole arrow stands where it struck and comes out with E. Those in a beast that falls lie with what it leaves | Shoot a tree; hunt a deer |
| Damage shown for anything that hits anything | Falls, blows, trees coming down, hits on what you built: each number where it landed, yours in red | Fell a tree onto a hog |
| Blood on the player for ten seconds | It splashes the side facing the kill. **Extra:** the river takes it off at once, and rain takes it off sooner | Kill a hog up close, then swim |
| Rabbits: 25% faster, take fright 25% further off | As asked | |
| Hogs: 25% more damage and health | As asked (63 to 81 health) | |

### The island

| They asked for | What it does now | How to try it |
|---|---|---|
| 90 singing trees, loud up close, silent from 20 m | Ninety, each a real tree. Fell it and its song is gone. **Extra:** strike it and the birds burst out of the crown, and it stays quiet until they come back | Follow a song to its tree |
| Feet sinking in the temple's paved road | You walk on top of the stones | Walk up to the temple |
| Map markers: double click to place, right click to choose, five kinds | All five, on the big map and the small one. **Extra:** your markers stand on the compass with their distance | M, then double click |

### Skotos and the Labyrinth

| They asked for | What it does now | How to try it |
|---|---|---|
| The name Skotos | The name on arrival, on the map and in the owl's words | Take the old road east |
| Dark, half the light, a deep red sky, a heavy fog | Half the sun and sky, a dried red low in the sky, fog over the whole country (`tests/suites/deadlands.mjs`) | Noon shows it best |
| A darker, horror Labyrinth | Black between the fires. No birds or music: wind, dripping stone, and now and then something breathing. Men turned to stone stand at the blind ends | Go in without a torch, then with one |

## Next, once they have played it

In the order we would do them.

1. **Ask them three questions, not one.** Where did it stop? Where did you get lost? What did you do that the game ignored?
   The next list writes itself from those answers.
2. **The Labyrinth answers you.** The breathing comes nearer if you run, and further off if you walk. It costs little, and it
   is the horror they asked for.
3. **Names on markers.** Type a word when you place one, as Valheim lets you.
4. **Quiet between the birds.** Ninety trees over the whole island is sparse, and long walks have no song at all. If they
   find it too quiet, 150 trees is one number to change in `tools/bird-points.mjs`.
5. **A second quest line, by the owl.** The first ends at the temple. The next three steps could lead to a first house and a
   first night.
