---
paths:
  - "src/game/**"
  - "src/player/**"
  - "src/ui/hud.js"
  - "src/world/pickups.js"
  - "tests/suites/**"
---

# Using and picking up things

- `pickups.visible` is rebuilt on the next frame after a pickup is taken; checks right after `interact()` must wait.
- **E goes by the crosshair** (`game/crosshair.js`, one ray a frame; `game.target` takes the nearest thing on it within `REACH`): an
  `interactable(pos, X)` given `X` offers only what the ray meets, without it what is near (older tests). A test that calls
  `g.interact()` or presses E or F must `await gaze(x, y, z)` first.
