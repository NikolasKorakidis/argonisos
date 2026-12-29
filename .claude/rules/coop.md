---
paths:
  - "src/net/**"
  - "server/**"
  - "src/creatures/**"
  - "src/game/**"
  - "src/build/**"
  - "src/ui/party.*"
  - "tests/suites/{coop,rooms}*.mjs"
  - "tests/lib/pair.mjs"
---

# Playing together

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
