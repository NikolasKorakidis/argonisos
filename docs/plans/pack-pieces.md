# Pack building pieces: the reviewer's list

Status: **RPGPP chosen** (batch 8): every RPGPP piece is now built in normal play, learned once you have a workbench
and placed within 20 m of one like our own pieces, in our own tabs by kind (Walls, Stone, Floors, Roofs, Gables, Beams,
Fences, Decor), named for players by rule (`agName` in `tools/assets/pack-pieces.mjs`),
each with a cost and hit points by its kind and size (`packCost` in `src/build/pieces.js`); its light
versions and the few models it has twice stay with Free build. Vikings and Ancient Empire are still on trial as below
(26 Nov). Every building piece of RPGPP_AG, Synty Vikings and Synty Ancient Empire is in the game
as a piece the hammer can place, **only with the dev tools' Free build on** (Esc → Dev tools → Free crafting and building), each pack in tabs
of its own in the hammer's menu ("RPGPP · Walls", "Vikings · Roofs", "Empire · Stairs"…). Tick the ones that stay
(`[x]`); the rest go. Their textures become stylised texels afterwards.

## One size for all (Dec)

The user (Dec): "when one piece is 3 m × 2 and the other piece is also 3 m × 2 from the other pack, when I put them
side by side, they're not equal size". Yesterday's pass (caf797d) read the sizes off the models' bounds; measured in
the game, the drawn models and the names didn't agree with them or with each other:

| What | Before | Now |
|---|---|---|
| Our walls (Wooden Wall 3×3, 3×1, 1.5×3, window wall) | RPGPP's own log wall drawn 3.3 m wide, 0.3 thick, 4 cm into the floor | 3 × 3 × 0.46, as RPGPP's Log Wall 3×3 I |
| Our Wooden Wall 1.5×3 | drawn 1.8 m wide | 1.5 m |
| Our stockade (and its gate) | 4.1 m tall | 4.72 to its points, as RPGPP's Stockade 4×4 (4 m to the points' feet, where both snap) |
| Our vertical beam | 0.26 m thick | 0.44, as RPGPP's Post 3 m I |
| Our door frame | squeezed to 0.3 m thick (0.58) | as RPGPP's Wooden Door Frame V |
| Roofs, ours and RPGPP's | squeezed into one box per pitch: 84 to 90 % of their height and 71 to 86 % of their depth (the long-eaved ones 58 %), the eaves cut short | as the pack made them, their eaves out over the wall, set down 0.46 to 0.72 m (by pitch and roofing) so the thatch rests on the wall |
| Gables (RPGPP's and ours) | squeezed 6.8 → 6 m across (88 %), their edges no longer under the eaves | 6.8 m, 0.4 m reaching out under the eaves each side |
| Roof edges (caps) | 65 to 91 % across | as the pack made them |
| RPGPP Fence 2 m I, II | 3 m between snaps | named Fence 3 m |
| RPGPP Fence 2 m III to VI | 4.5 m between snaps | named Fence 4½ m |
| RPGPP floors and ceilings named 1½×3 | three are 1.5 × 1.5, two 3 × 1.5 | named so |
| RPGPP Door Wall 3×4 IV (each set) | the 1 m over a doorway | named Door Wall 3×1 |
| RPGPP Balcony 4 m | 5 m between snaps | named 5 m |
| RPGPP Stockade 4×6, 2×6, 4×4 | snapped at the points' tips (6.92, 4.72) | at the name's height, the points over it |
| RPGPP corner posts, wall corners, braced posts | centred on their snap point (an L-shaped corner 0.65 m off the corner) | their foot on it, as the pack put it |
| RPGPP Stairs 3 m, Rampart Stairs 2 m II | stretched 12 % up to fill a rise they already had (to the newel's top) | their own rise |
| RPGPP Entrance Steps II to IV | squeezed to 1 m up (II, III) | 1.2 and 1.4 m up, as they are |

**The standard.** The hero is 1.99 m to the top of his hair (the man; the woman a little less). The grid is 3 m, half
metres for the narrow pieces (RPGPP's is the same grid: its walls are exactly 3.00 × 3.00 m, so it is our scale, 1:1).
A storey is 3 m: a wall 3 m high on a floor whose top is the wall's foot. A doorway is at least 1.4 × 2.3 m (ours 1.4 ×
2.3, RPGPP's frames 1.55 × 2.4 and 1.75 to 2.35 wide in its door walls), so the hero passes with a hand's breadth to
spare over his head. A fence is 1.2 to 1.5 m high (his hip to his chest), a field gate 1.4; a stockade 4 or 6 m to its
points' feet. A step rises 17 to 20 cm and runs 23 to 28 cm. Roofs come in four pitches, span × rise over a 3 m wide
panel: 6×1.5 (27°), 6×3 (45°), 9×4 (42°) and 6×5 (59°). A house of another width is roofed at the same pitch as a
thatcher would: short panels (1.5 m up the slope), panels stacked course on course, and the roof top, one per pitch,
which aimed into the opening between the two slopes' tops takes its width, 1.5 to 9 m (both carried on up to their
ridge; a panel or a ridge aimed there offers it), so every width on the 1.5 m grid closes; each
pitch has a gable end 9 m across as well (`roofSet` in `src/build/pieces.js`). Posts and beams are a storey (3 m) or 4 m.

**The rule** (`piece` in `tools/assets/pack-pieces.mjs`, for every pack; our own pieces drawn with RPGPP's models
take its twin's box, `twin` in `src/build/kit.js`):
- A model keeps its pack's scale: RPGPP 1:1; Ancient Empire 1.2 across (its 2.5 m grid to our 3 m, its 3 m storeys
  kept), Vikings likewise (not modular: house bases and the roofs to fit them, rounded to 1.5 m).
- Each piece has a **module**, its size on the grid: what it snaps by and what its name says. It comes from the
  pack's name where the model agrees with it (RPGPP names its models by size: wall 3x3, roof 6x3x3, stockade 4x6, post
  3m), else from the model rounded to the grid.
- Along an axis where the module is the model's whole extent (a wall's width and height, a floor, a post's height, a
  fence's length, stairs' rise and run) the model fills it, stretched or squeezed by **at most 10 %** (RPGPP's 2.9 m
  post to its 3 m storey, a fence's rails to 3 m); more than that and the module is the model's own size to the
  decimetre, and the name says so.
- Along an axis where the model reaches past its module by design (a roof's eaves and ridge, a gable's edges, a
  stockade's points, a corner post's arms, a fence's knots, rails, log ends) it is laid out from its own pivot, which
  the packs put on a grid point (a roof's ridge end, a gable's foot, a corner), and nothing is squeezed in.
- Across the rest (a wall's or a door's thickness) it is as the pack made it.
- RPGPP's roofs leave room under the thatch for its rafters (0.46 to 0.72 m where it crosses the wall's line); our walls
  carry the thatch themselves, so every roof, ridge, roof edge and set of rafters of one pitch and roofing is set down
  by the same measured amount and the thatch rests on the wall, as ours always has.
- Kept as they were: our two stairs (1.5 m up over 2 and 3 m up over 4, 2 m wide: RPGPP's Entrance Steps and Stairs
  3 m are 2.5 and 2.24 wide and run 2.6 and 5 m), our 6×1.5 roof and gable (RPGPP has no such pitch: the 6×3 laid
  lower), our fence (2 m, the Vikings' 3 m stick fence drawn along it) and horizontal beam (RPGPP's is 2.15 m); and
  Ancient Empire's small doors, 1.97 m, raised to our 2.3 m.

Saved bases: pieces are saved by place, turn and kind, and none of ours moved a snap point; of RPGPP's only the
stockades' tops (now at the 4 and 6 m their names give, not the points' tips), the Entrance Steps II to IV's tops
(their own 1.2 and 1.4 m), the stone foundation corners' and two ladders' tops and the balconies' and platforms' rail
tops did, so a base loads as it stood, only drawn true.

What each kind does in the game (the "As" column): walls, floors, roofs, gables, stairs, beams and fences snap and hold
each other up as our own pieces do; a door goes into a doorway of about its size and is stretched to fill it; a **trim**
(windows, shutters, ornaments, handrails, roof details) goes on any face of what's built, where you aim; a **block** is
solid with a top to stand on (the Viking house bases have their doors drawn on: you can't go in); ladders can't be
climbed (the game has no climbing, nor has Valheim). Left out: whole buildings (RPGPP's houses and sheds, Vikings' boat
houses and wharf, Ancient Empire's town blocks, amphitheatre and pergola) and the Vikings' crate.

What doesn't fit, and how it's placed instead:
- **RPGPP's L- and U-shaped stairs** (stairs interior 01, 02b–e, wall platform stairs 01b/c, 02b/c) walk as one straight ramp
  across their box; only the straight flights (02a, entrance, wall platform 01a/02a) match their steps.
- **Roof corners and hip ends** (RPGPP roof corner/end 02–03, Ancient Empire roof base corner) and the **towers' and
  balconies' roofs** have no template of their own: they go as trims (where you aim) and give no shelter.
- **Ancient Empire's plain walls, steps and roof sides** show the whole texture atlas across each face in the pack (the
  pack means them to take a plaster material): they get its white plaster instead.
- **Snow** (Vikings) and **light** (RPGPP's optimised, a few triangles) versions are in as their own pieces.
- **Gates** (RPGPP's door gates, Ancient Empire's fence gate) hang as doors only in a doorway about their width (the
  RPGPP gate frames, Ancient Empire's double doorways); the fence gate stands as a fence.

Pictures: `assets/ui/pack/icons/p_<id>.webp` (pack art, so not in the public repo: `node tools/assets/icons.mjs` makes them).

## RPGPP (902)

### RPGPP · Walls (179)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Cobble Door Wall 3×1 | wall | 3 × 1 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-d` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-d.webp) |
| [ ] | Cobble Door Wall 3×1 (light) | wall | 3 × 1 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-d-optimized.webp) |
| [ ] | Cobble Door Wall 3×3 I | wall (doorway) | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-a.webp) |
| [ ] | Cobble Door Wall 3×3 II | wall (doorway) | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-b.webp) |
| [ ] | Cobble Door Wall 3×3 III | wall (doorway) | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-c.webp) |
| [ ] | Cobble Door Wall 3×3 I (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-a-optimized.webp) |
| [ ] | Cobble Door Wall 3×3 II (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-b-optimized.webp) |
| [ ] | Cobble Door Wall 3×3 III (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-door-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-door-c-optimized.webp) |
| [ ] | Cobble Door Wall 3×4 I | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-a.webp) |
| [ ] | Cobble Door Wall 3×4 II | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-b.webp) |
| [ ] | Cobble Door Wall 3×4 III | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-c.webp) |
| [ ] | Cobble Door Wall 3×4 I (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-a-optimized.webp) |
| [ ] | Cobble Door Wall 3×4 II (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-b-optimized.webp) |
| [ ] | Cobble Door Wall 3×4 III (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-door-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-door-c-optimized.webp) |
| [ ] | Cobble Wall 1½×3 | wall | 1.5 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-1-5x3-a.webp) |
| [ ] | Cobble Wall 1½×3 (light) | wall | 1.5 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-1-5x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-1-5x3-a-optimized.webp) |
| [ ] | Cobble Wall 1½×4 | wall | 1.5 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-1-5x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-1-5x4-a.webp) |
| [ ] | Cobble Wall 1½×4 (light) | wall | 1.5 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-1-5x4-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-1-5x4-a-optimized.webp) |
| [ ] | Cobble Wall 3×3 | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-a.webp) |
| [ ] | Cobble Wall 3×3 (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-a-optimized.webp) |
| [ ] | Cobble Wall 3×4 | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-a.webp) |
| [ ] | Cobble Wall 3×4 (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-a-optimized.webp) |
| [ ] | Cobble Wall Corner 3×3 | post | 1.7 × 3 × 1.7 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-corner-a.webp) |
| [ ] | Cobble Wall Corner 3×4 | post | 1.7 × 4 × 1.7 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-corner-a.webp) |
| [ ] | Cobble Window Wall 3×3 I | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-a.webp) |
| [ ] | Cobble Window Wall 3×3 II | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-b.webp) |
| [ ] | Cobble Window Wall 3×3 III | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-c.webp) |
| [ ] | Cobble Window Wall 3×3 IV | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-d.webp) |
| [ ] | Cobble Window Wall 3×3 V | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-e.webp) |
| [ ] | Cobble Window Wall 3×3 I (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-a-optimized.webp) |
| [ ] | Cobble Window Wall 3×3 II (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-b-optimized.webp) |
| [ ] | Cobble Window Wall 3×3 III (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-c-optimized.webp) |
| [ ] | Cobble Window Wall 3×3 IV (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-d-optimized.webp) |
| [ ] | Cobble Window Wall 3×3 V (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x3-window-e-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x3-window-e-optimized.webp) |
| [ ] | Cobble Window Wall 3×4 I | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-a.webp) |
| [ ] | Cobble Window Wall 3×4 II | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-b.webp) |
| [ ] | Cobble Window Wall 3×4 III | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-c.webp) |
| [ ] | Cobble Window Wall 3×4 IV | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-d.webp) |
| [ ] | Cobble Window Wall 3×4 V | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-e.webp) |
| [ ] | Cobble Window Wall 3×4 I (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-a-optimized.webp) |
| [ ] | Cobble Window Wall 3×4 II (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-b-optimized.webp) |
| [ ] | Cobble Window Wall 3×4 III (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-c-optimized.webp) |
| [ ] | Cobble Window Wall 3×4 IV (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-d-optimized.webp) |
| [ ] | Cobble Window Wall 3×4 V (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-04-3x4-window-e-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-04-3x4-window-e-optimized.webp) |
| [ ] | Log Door Wall 3×1 | wall | 3 × 1 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-door-d` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-door-d.webp) |
| [ ] | Log Door Wall 3×3 I | wall (doorway) | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-door-a.webp) |
| [ ] | Log Door Wall 3×3 II | wall (doorway) | 3 × 3 × 0.44 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-door-b.webp) |
| [ ] | Log Door Wall 3×4 I | wall (doorway) | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-door-a.webp) |
| [ ] | Log Door Wall 3×4 II | wall (doorway) | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-door-b.webp) |
| [ ] | Log Foundation 1½ m | wall | 1.5 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-02-1-5m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-02-1-5m-a.webp) |
| [ ] | Log Foundation 3 m I | wall | 3 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-02-3m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-02-3m-a.webp) |
| [ ] | Log Foundation 3 m II | wall | 3 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-02-3m-b` | ![](../../assets/ui/pack/icons/p_ag.basement-02-3m-b.webp) |
| [ ] | Log Foundation 3 m I, corner | post | 0.63 × 3 × 0.64 | `rpgpp-ag/rpgpp-ag-basement-02-3m-corner-a` | ![](../../assets/ui/pack/icons/p_ag.basement-02-3m-corner-a.webp) |
| [ ] | Log Foundation 3 m II, corner | post | 1.1 × 3 × 1.1 | `rpgpp-ag/rpgpp-ag-basement-02-3m-corner-b` | ![](../../assets/ui/pack/icons/p_ag.basement-02-3m-corner-b.webp) |
| [ ] | Log Wall 1½×3 | wall | 1.5 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-1-5x3-a.webp) |
| [ ] | Log Wall 1½×4 | wall | 1.5 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-1-5x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-1-5x4-a.webp) |
| [ ] | Log Wall 3×1 I | wall | 3 × 1 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x1-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x1-a.webp) |
| [ ] | Log Wall 3×1 II | wall | 3 × 1 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x1-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x1-b.webp) |
| [ ] | Log Wall 3×3 I | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-a.webp) |
| [ ] | Log Wall 3×3 II | wall | 3 × 3 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-b.webp) |
| [ ] | Log Wall 3×3 III | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-c` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-c.webp) |
| [ ] | Log Wall 3×4 I | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-a.webp) |
| [ ] | Log Wall 3×4 II | wall | 3 × 4 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-b.webp) |
| [ ] | Log Wall 3×4 III | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-c` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-c.webp) |
| [ ] | Log Window Wall 3×3 I | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-window-a.webp) |
| [ ] | Log Window Wall 3×3 II | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-window-b.webp) |
| [ ] | Log Window Wall 3×3 III | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-window-c.webp) |
| [ ] | Log Window Wall 3×3 IV | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-window-d.webp) |
| [ ] | Log Window Wall 3×3 V | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x3-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x3-window-e.webp) |
| [ ] | Log Window Wall 3×4 I | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-window-a.webp) |
| [ ] | Log Window Wall 3×4 II | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-window-b.webp) |
| [ ] | Log Window Wall 3×4 III | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-window-c.webp) |
| [ ] | Log Window Wall 3×4 IV | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-window-d.webp) |
| [ ] | Log Window Wall 3×4 V | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-01-3x4-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-01-3x4-window-e.webp) |
| [ ] | Plaster Door Wall 3×1 | wall | 3 × 1 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-door-d` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-door-d.webp) |
| [ ] | Plaster Door Wall 3×3 I | wall (doorway) | 3 × 3 × 0.38 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-door-a.webp) |
| [ ] | Plaster Door Wall 3×3 II | wall (doorway) | 3 × 3 × 0.38 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-door-b.webp) |
| [ ] | Plaster Door Wall 3×3 III | wall (doorway) | 3 × 3 × 0.38 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-door-c.webp) |
| [ ] | Plaster Door Wall 3×4 I | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-door-a.webp) |
| [ ] | Plaster Door Wall 3×4 II | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-door-b.webp) |
| [ ] | Plaster Door Wall 3×4 III | wall (doorway) | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-door-c.webp) |
| [ ] | Plaster Wall 1½×4 I | wall | 1.5 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-1-5x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-1-5x4-a.webp) |
| [ ] | Plaster Wall 1½×4 II | wall | 1.5 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-1-5x4-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-1-5x4-b.webp) |
| [ ] | Plaster Wall 3×3 I | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-a.webp) |
| [ ] | Plaster Wall 3×3 II | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-b.webp) |
| [ ] | Plaster Wall 3×3 III | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-c.webp) |
| [ ] | Plaster Wall 3×4 I | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-a.webp) |
| [ ] | Plaster Wall 3×4 II | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-b.webp) |
| [ ] | Plaster Wall 3×4 III | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-c.webp) |
| [ ] | Plaster Wall Corner 3×3 | post | 1.7 × 3 × 1.7 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-corner-a.webp) |
| [ ] | Plaster Wall Corner 3×4 | post | 1.7 × 4 × 1.7 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-corner-a.webp) |
| [ ] | Plaster Window Wall 3×3 I | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-window-a.webp) |
| [ ] | Plaster Window Wall 3×3 II | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-window-b.webp) |
| [ ] | Plaster Window Wall 3×3 III | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-window-c.webp) |
| [ ] | Plaster Window Wall 3×3 IV | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-window-d.webp) |
| [ ] | Plaster Window Wall 3×3 V | wall | 3 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x3-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x3-window-e.webp) |
| [ ] | Plaster Window Wall 3×4 I | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-window-a.webp) |
| [ ] | Plaster Window Wall 3×4 II | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-window-b.webp) |
| [ ] | Plaster Window Wall 3×4 III | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-window-c.webp) |
| [ ] | Plaster Window Wall 3×4 IV | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-window-d.webp) |
| [ ] | Plaster Window Wall 3×4 V | wall | 3 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-wall-05-3x4-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-05-3x4-window-e.webp) |
| [ ] | Stone Door Wall 3×1 | wall | 3 × 1 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-d` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-d.webp) |
| [ ] | Stone Door Wall 3×1 (light) | wall | 3 × 1 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-d-optimized.webp) |
| [ ] | Stone Door Wall 3×3 I | wall (doorway) | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-a.webp) |
| [ ] | Stone Door Wall 3×3 II | wall (doorway) | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-b.webp) |
| [ ] | Stone Door Wall 3×3 III | wall (doorway) | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-c.webp) |
| [ ] | Stone Door Wall 3×3 I (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-a-optimized.webp) |
| [ ] | Stone Door Wall 3×3 II (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-b-optimized.webp) |
| [ ] | Stone Door Wall 3×3 III (light) | wall (doorway) | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-door-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-door-c-optimized.webp) |
| [ ] | Stone Door Wall 3×4 I | wall (doorway) | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-a.webp) |
| [ ] | Stone Door Wall 3×4 II | wall (doorway) | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-b.webp) |
| [ ] | Stone Door Wall 3×4 III | wall (doorway) | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-c` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-c.webp) |
| [ ] | Stone Door Wall 3×4 I (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-a-optimized.webp) |
| [ ] | Stone Door Wall 3×4 II (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-b-optimized.webp) |
| [ ] | Stone Door Wall 3×4 III (light) | wall (doorway) | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-door-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-door-c-optimized.webp) |
| [ ] | Stone Foundation 1½ m | wall | 1.5 × 3 × 0.8 | `rpgpp-ag/rpgpp-ag-basement-01-1-5m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-01-1-5m-a.webp) |
| [ ] | Stone Foundation 3 m | wall | 3 × 3 × 0.8 | `rpgpp-ag/rpgpp-ag-basement-01-3m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-01-3m-a.webp) |
| [ ] | Stone Foundation 3 m I, corner | post | 0.91 × 3 × 1.01 | `rpgpp-ag/rpgpp-ag-basement-01-3m-corner-a` | ![](../../assets/ui/pack/icons/p_ag.basement-01-3m-corner-a.webp) |
| [ ] | Stone Foundation 3 m II, corner | post | 1.71 × 3 × 1.72 | `rpgpp-ag/rpgpp-ag-basement-01-3m-corner-b` | ![](../../assets/ui/pack/icons/p_ag.basement-01-3m-corner-b.webp) |
| [ ] | Stone Wall 1½×3 | wall | 1.5 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-1-5x3-a.webp) |
| [ ] | Stone Wall 1½×3 (light) | wall | 1.5 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-1-5x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-1-5x3-a-optimized.webp) |
| [ ] | Stone Wall 1½×4 | wall | 1.5 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-1-5x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-1-5x4-a.webp) |
| [ ] | Stone Wall 1½×4 (light) | wall | 1.5 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-1-5x4-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-1-5x4-a-optimized.webp) |
| [ ] | Stone Wall 3×3 | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-a.webp) |
| [ ] | Stone Wall 3×3 (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-a-optimized.webp) |
| [ ] | Stone Wall 3×4 | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-a.webp) |
| [ ] | Stone Wall 3×4 (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-a-optimized.webp) |
| [ ] | Stone Wall Corner 3×3 | post | 1.74 × 3 × 1.72 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-corner-a.webp) |
| [ ] | Stone Wall Corner 3×4 | post | 1.74 × 4 × 1.72 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-corner-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-corner-a.webp) |
| [ ] | Stone Window Wall 3×3 I | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-a.webp) |
| [ ] | Stone Window Wall 3×3 II | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-b.webp) |
| [ ] | Stone Window Wall 3×3 III | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-c.webp) |
| [ ] | Stone Window Wall 3×3 IV | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-d.webp) |
| [ ] | Stone Window Wall 3×3 V | wall | 3 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-e.webp) |
| [ ] | Stone Window Wall 3×3 I (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-a-optimized.webp) |
| [ ] | Stone Window Wall 3×3 II (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-b-optimized.webp) |
| [ ] | Stone Window Wall 3×3 III (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-c-optimized.webp) |
| [ ] | Stone Window Wall 3×3 IV (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-d-optimized.webp) |
| [ ] | Stone Window Wall 3×3 V (light) | wall | 3 × 3 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x3-window-e-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x3-window-e-optimized.webp) |
| [ ] | Stone Window Wall 3×4 I | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-a.webp) |
| [ ] | Stone Window Wall 3×4 II | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-b.webp) |
| [ ] | Stone Window Wall 3×4 III | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-c.webp) |
| [ ] | Stone Window Wall 3×4 IV | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-d.webp) |
| [ ] | Stone Window Wall 3×4 V | wall | 3 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-e.webp) |
| [ ] | Stone Window Wall 3×4 I (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-a-optimized.webp) |
| [ ] | Stone Window Wall 3×4 II (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-b-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-b-optimized.webp) |
| [ ] | Stone Window Wall 3×4 III (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-c-optimized.webp) |
| [ ] | Stone Window Wall 3×4 IV (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-d-optimized.webp) |
| [ ] | Stone Window Wall 3×4 V (light) | wall | 3 × 4 × 0.36 | `rpgpp-ag/rpgpp-ag-wall-03-3x4-window-e-optimized` | ![](../../assets/ui/pack/icons/p_ag.wall-03-3x4-window-e-optimized.webp) |
| [ ] | Upright Log Door Wall 3×1 | wall | 3 × 1 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-door-d` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-door-d.webp) |
| [ ] | Upright Log Door Wall 3×3 I | wall (doorway) | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-door-a.webp) |
| [ ] | Upright Log Door Wall 3×3 II | wall (doorway) | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-door-b.webp) |
| [ ] | Upright Log Door Wall 3×4 I | wall (doorway) | 3 × 4 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-door-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-door-a.webp) |
| [ ] | Upright Log Door Wall 3×4 II | wall (doorway) | 3 × 4 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-door-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-door-b.webp) |
| [ ] | Upright Log Foundation 1½ m | wall | 1.5 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-03-1-5m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-03-1-5m-a.webp) |
| [ ] | Upright Log Foundation 3 m I | wall | 3 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-03-3m-a` | ![](../../assets/ui/pack/icons/p_ag.basement-03-3m-a.webp) |
| [ ] | Upright Log Foundation 3 m II | wall | 3 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-03-3m-b` | ![](../../assets/ui/pack/icons/p_ag.basement-03-3m-b.webp) |
| [ ] | Upright Log Foundation 3 m III | wall | 3 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-basement-03-3m-c` | ![](../../assets/ui/pack/icons/p_ag.basement-03-3m-c.webp) |
| [ ] | Upright Log Wall 1½×3 | wall | 1.5 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-1-5x3-a.webp) |
| [ ] | Upright Log Wall 1½×4 | wall | 1.5 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-1-5x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-1-5x4-a.webp) |
| [ ] | Upright Log Wall 3×1 I | wall | 3 × 1 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x1-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x1-a.webp) |
| [ ] | Upright Log Wall 3×1 II | wall | 3 × 1 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x1-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x1-b.webp) |
| [ ] | Upright Log Wall 3×1 III | wall | 3 × 1 × 0.52 | `rpgpp-ag/rpgpp-ag-wall-02-3x1-c` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x1-c.webp) |
| [ ] | Upright Log Wall 3×3 I | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-a.webp) |
| [ ] | Upright Log Wall 3×3 II | wall | 3 × 3 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-b.webp) |
| [ ] | Upright Log Wall 3×3 III | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-c` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-c.webp) |
| [ ] | Upright Log Wall 3×4 I | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-a.webp) |
| [ ] | Upright Log Wall 3×4 II | wall | 3 × 4 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-b.webp) |
| [ ] | Upright Log Wall 3×4 III | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-c` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-c.webp) |
| [ ] | Upright Log Window Wall 3×3 I | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-window-a.webp) |
| [ ] | Upright Log Window Wall 3×3 II | wall | 3 × 3 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-window-b.webp) |
| [ ] | Upright Log Window Wall 3×3 III | wall | 3 × 3 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-window-c.webp) |
| [ ] | Upright Log Window Wall 3×3 IV | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-window-d.webp) |
| [ ] | Upright Log Window Wall 3×3 V | wall | 3 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x3-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x3-window-e.webp) |
| [ ] | Upright Log Window Wall 3×4 I | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-window-a` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-window-a.webp) |
| [ ] | Upright Log Window Wall 3×4 II | wall | 3 × 4 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-window-b` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-window-b.webp) |
| [ ] | Upright Log Window Wall 3×4 III | wall | 3 × 4 × 0.48 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-window-c` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-window-c.webp) |
| [ ] | Upright Log Window Wall 3×4 IV | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-window-d` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-window-d.webp) |
| [ ] | Upright Log Window Wall 3×4 V | wall | 3 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-wall-02-3x4-window-e` | ![](../../assets/ui/pack/icons/p_ag.wall-02-3x4-window-e.webp) |

### RPGPP · Floors (84)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Balcony 5 m I | deck | 5 × 1.72 × 2.5 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-a.webp) |
| [ ] | Balcony 5 m II | deck | 5 × 1.72 × 2.5 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-b.webp) |
| [ ] | Balcony 6 m I | deck | 6 × 1.72 × 2.5 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-a.webp) |
| [ ] | Balcony 6 m II | deck | 6 × 1.72 × 2.5 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-b.webp) |
| [ ] | Gatehouse Platform I | deck | 5 × 1.72 × 3 | `rpgpp-ag/rpgpp-ag-gate-balcony-01a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-01a.webp) |
| [ ] | Gatehouse Platform II | deck | 5 × 1.72 × 3 | `rpgpp-ag/rpgpp-ag-gate-balcony-01b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-01b.webp) |
| [ ] | Gatehouse Platform III | deck | 5 × 3.46 × 3 | `rpgpp-ag/rpgpp-ag-gate-balcony-02a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-02a.webp) |
| [ ] | Gatehouse Platform IV | deck | 5 × 3.46 × 3 | `rpgpp-ag/rpgpp-ag-gate-balcony-02b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-02b.webp) |
| [ ] | Gatehouse Platform V | deck | 5 × 3.22 × 5 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-platform-01a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-platform-01a.webp) |
| [ ] | Gatehouse Platform VI | deck | 5 × 3.22 × 5 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-platform-01b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-platform-01b.webp) |
| [ ] | Gatehouse Platform VII | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-platform-02a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-platform-02a.webp) |
| [ ] | Gatehouse Platform VIII | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-platform-02b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-platform-02b.webp) |
| [ ] | Plank Ceiling 1½×1½ I | floor | 1.5 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-01-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-1-5x3-c.webp) |
| [ ] | Plank Ceiling 1½×1½ II | floor | 1.5 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-02-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.ceiling-02-1-5x3-c.webp) |
| [ ] | Plank Ceiling 1½×3 I | floor | 1.5 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-01-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-1-5x3-a.webp) |
| [ ] | Plank Ceiling 1½×3 II | floor | 1.5 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-02-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-02-1-5x3-a.webp) |
| [ ] | Plank Ceiling 3×1½ I | floor | 3 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-01-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-1-5x3-b.webp) |
| [ ] | Plank Ceiling 3×1½ II | floor | 3 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-02-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-02-1-5x3-b.webp) |
| [ ] | Plank Ceiling 3×3 I | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-01-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-3x3-a.webp) |
| [ ] | Plank Ceiling 3×3 II | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-01-3x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-3x3-b.webp) |
| [ ] | Plank Ceiling 3×3 III | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-02-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-02-3x3-a.webp) |
| [ ] | Plank Ceiling 3×3 IV | floor | 3 × 0.15 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-02-3x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-02-3x3-b.webp) |
| [ ] | Plank Ceiling 3×3 I (light) | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-01-3x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.ceiling-01-3x3-a-optimized.webp) |
| [ ] | Plank Floor 1½×1½ I | floor | 1.5 × 0.06 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-01-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.floor-01-1-5x3-c.webp) |
| [ ] | Plank Floor 1½×1½ II | floor | 1.5 × 0.06 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-02-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.floor-02-1-5x3-c.webp) |
| [ ] | Plank Floor 1½×3 I | floor | 1.5 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-01-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.floor-01-1-5x3-a.webp) |
| [ ] | Plank Floor 1½×3 II | floor | 1.5 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-02-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.floor-02-1-5x3-a.webp) |
| [ ] | Plank Floor 3×1½ I | floor | 3 × 0.06 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-01-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.floor-01-1-5x3-b.webp) |
| [ ] | Plank Floor 3×1½ II | floor | 3 × 0.06 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-02-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.floor-02-1-5x3-b.webp) |
| [ ] | Plank Floor 3×3 I | floor | 3 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-01a-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-01a-3x3.webp) |
| [ ] | Plank Floor 3×3 II | floor | 3 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-01b-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-01b-3x3.webp) |
| [ ] | Plank Floor 3×3 III | floor | 3 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-02a-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-02a-3x3.webp) |
| [ ] | Plank Floor 3×3 IV | floor | 3 × 0.06 × 3 | `rpgpp-ag/rpgpp-ag-floor-02b-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-02b-3x3.webp) |
| [ ] | Plank Floor 3×3 I (light) | floor | 3 × 0 × 3 | `rpgpp-ag/rpgpp-ag-floor-01a-3x3-optimized` | ![](../../assets/ui/pack/icons/p_ag.floor-01a-3x3-optimized.webp) |
| [ ] | Rampart Walk 2½×2½ I | floor | 2.5 × 0.16 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-03a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03a.webp) |
| [ ] | Rampart Walk 2½×2½ II | floor | 2.5 × 0.19 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-03c` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03c.webp) |
| [ ] | Rampart Walk 2½×3 | floor | 2.5 × 0.27 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-03b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03b.webp) |
| [ ] | Rampart Walk 4×2 | floor | 4 × 0.16 × 2 | `rpgpp-ag/rpgpp-ag-wall-platform-01e-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01e-4m.webp) |
| [ ] | Rampart Walk 4×2½ I | floor | 4 × 0.16 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01a-4m.webp) |
| [ ] | Rampart Walk 4×2½ II | floor | 4 × 0.19 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01b-4m.webp) |
| [ ] | Rampart Walk 4×2½ III | floor | 4 × 0.27 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-01c-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01c-4m.webp) |
| [ ] | Rampart Walk 4×2½ IV | floor | 4 × 0.16 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-01d-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01d-4m.webp) |
| [ ] | Rampart Walk 4×2½ V | floor | 4 × 0.29 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-01f-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01f-4m.webp) |
| [ ] | Rampart Walk 4×2½ VI | floor | 4 × 0.42 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-02a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02a.webp) |
| [ ] | Rampart Walk 4×2½ VII | floor | 4 × 0.42 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-02b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02b.webp) |
| [ ] | Rampart Walk 6½×6, corner | floor | 6.5 × 0.42 × 6 | `rpgpp-ag/rpgpp-ag-wall-platform-02-corner` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-corner.webp) |
| [ ] | Stockpile Platform I | deck | 5 × 1.09 × 4.5 | `rpgpp-ag/rpgpp-ag-stockpile-01` | ![](../../assets/ui/pack/icons/p_ag.stockpile-01.webp) |
| [ ] | Stockpile Platform II | deck | 5 × 2.42 × 5 | `rpgpp-ag/rpgpp-ag-stockpile-02-platform-01a` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-platform-01a.webp) |
| [ ] | Stockpile Platform III | deck | 5 × 2.42 × 5 | `rpgpp-ag/rpgpp-ag-stockpile-02-platform-01b` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-platform-01b.webp) |
| [ ] | Stockpile Platform IV | deck | 5 × 3.92 × 5 | `rpgpp-ag/rpgpp-ag-stockpile-02-platform-02a` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-platform-02a.webp) |
| [ ] | Stockpile Platform V | deck | 5 × 3.92 × 5 | `rpgpp-ag/rpgpp-ag-stockpile-02-platform-02b` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-platform-02b.webp) |
| [ ] | Stone Ceiling 1½×1½ I | floor | 1.5 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-03-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.ceiling-03-1-5x3-c.webp) |
| [ ] | Stone Ceiling 1½×1½ II | floor | 1.5 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-04-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.ceiling-04-1-5x3-c.webp) |
| [ ] | Stone Ceiling 1½×3 I | floor | 1.5 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-03-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-03-1-5x3-a.webp) |
| [ ] | Stone Ceiling 1½×3 II | floor | 1.5 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-04-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-04-1-5x3-a.webp) |
| [ ] | Stone Ceiling 3×1½ I | floor | 3 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-03-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-03-1-5x3-b.webp) |
| [ ] | Stone Ceiling 3×1½ II | floor | 3 × 0.14 × 1.5 | `rpgpp-ag/rpgpp-ag-ceiling-04-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.ceiling-04-1-5x3-b.webp) |
| [ ] | Stone Ceiling 3×3 I | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-03-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-03-3x3-a.webp) |
| [ ] | Stone Ceiling 3×3 II | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-04-3x3-a` | ![](../../assets/ui/pack/icons/p_ag.ceiling-04-3x3-a.webp) |
| [ ] | Stone Ceiling 3×3 I (light) | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-03-3x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.ceiling-03-3x3-a-optimized.webp) |
| [ ] | Stone Ceiling 3×3 II (light) | floor | 3 × 0.14 × 3 | `rpgpp-ag/rpgpp-ag-ceiling-04-3x3-a-optimized` | ![](../../assets/ui/pack/icons/p_ag.ceiling-04-3x3-a-optimized.webp) |
| [ ] | Stone Floor 1½×1½ I | floor | 1.5 × 0.05 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-03-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.floor-03-1-5x3-c.webp) |
| [ ] | Stone Floor 1½×1½ II | floor | 1.5 × 0.05 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-04-1-5x3-c` | ![](../../assets/ui/pack/icons/p_ag.floor-04-1-5x3-c.webp) |
| [ ] | Stone Floor 1½×3 I | floor | 1.5 × 0.05 × 3 | `rpgpp-ag/rpgpp-ag-floor-03-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.floor-03-1-5x3-a.webp) |
| [ ] | Stone Floor 1½×3 II | floor | 1.5 × 0.05 × 3 | `rpgpp-ag/rpgpp-ag-floor-04-1-5x3-a` | ![](../../assets/ui/pack/icons/p_ag.floor-04-1-5x3-a.webp) |
| [ ] | Stone Floor 3×1½ I | floor | 3 × 0.05 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-03-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.floor-03-1-5x3-b.webp) |
| [ ] | Stone Floor 3×1½ II | floor | 3 × 0.05 × 1.5 | `rpgpp-ag/rpgpp-ag-floor-04-1-5x3-b` | ![](../../assets/ui/pack/icons/p_ag.floor-04-1-5x3-b.webp) |
| [ ] | Stone Floor 3×3 I | floor | 3 × 0.05 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3.webp) |
| [ ] | Stone Floor 3×3 II | floor | 3 × 0.05 × 3 | `rpgpp-ag/rpgpp-ag-floor-04a-3x3` | ![](../../assets/ui/pack/icons/p_ag.floor-04a-3x3.webp) |
| [ ] | Stone Floor 3×3 I (light) | floor | 3 × 0 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-optimized` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-optimized.webp) |
| [ ] | Stone Floor 3×3 II (light) | floor | 3 × 0 × 3 | `rpgpp-ag/rpgpp-ag-floor-04a-3x3-optimized` | ![](../../assets/ui/pack/icons/p_ag.floor-04a-3x3-optimized.webp) |
| [ ] | Stone Floor 3×3 I, edge (left) | floor | 3 × 0.25 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-ext-01-left` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-ext-01-left.webp) |
| [ ] | Stone Floor 3×3 II, edge (left) | floor | 3 × 0.25 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-ext-02-left` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-ext-02-left.webp) |
| [ ] | Stone Floor 3×3, edge (middle) | floor | 3 × 0.25 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-ext-01-middle` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-ext-01-middle.webp) |
| [ ] | Stone Floor 3×3 I, edge (right) | floor | 3 × 0.25 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-ext-01-right` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-ext-01-right.webp) |
| [ ] | Stone Floor 3×3 II, edge (right) | floor | 3 × 0.25 × 3 | `rpgpp-ag/rpgpp-ag-floor-03a-3x3-ext-02-right` | ![](../../assets/ui/pack/icons/p_ag.floor-03a-3x3-ext-02-right.webp) |
| [ ] | Tower Platform I | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-01a` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-01a.webp) |
| [ ] | Tower Platform II | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-01b` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-01b.webp) |
| [ ] | Tower Platform III | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-01c` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-01c.webp) |
| [ ] | Tower Platform IV | deck | 5 × 1.72 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-01d` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-01d.webp) |
| [ ] | Tower Platform V | deck | 5 × 3.52 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02a` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02a.webp) |
| [ ] | Tower Platform VI | deck | 5 × 3.52 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02b` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02b.webp) |
| [ ] | Tower Platform VII | deck | 5 × 3.52 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02c` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02c.webp) |
| [ ] | Tower Platform VIII | deck | 5 × 3.52 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02d` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02d.webp) |

### RPGPP · Roofs (150)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Awning I | trim (on any face) | 2.74 × 2.82 × 2.34 | `rpgpp-ag/rpgpp-ag-awning-01a` | ![](../../assets/ui/pack/icons/p_ag.awning-01a.webp) |
| [ ] | Awning II | trim (on any face) | 2.66 × 3.07 × 2.26 | `rpgpp-ag/rpgpp-ag-awning-01b` | ![](../../assets/ui/pack/icons/p_ag.awning-01b.webp) |
| [ ] | Balcony Roof 4 m I | trim (on any face) | 5.02 × 4.42 × 2.96 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-a-roof-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-a-roof-a.webp) |
| [ ] | Balcony Roof 4 m II | trim (on any face) | 4.8 × 4.73 × 3.02 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-a-roof-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-a-roof-b.webp) |
| [ ] | Balcony Roof 4 m III | trim (on any face) | 5.02 × 4.42 × 2.96 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-b-roof-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-b-roof-a.webp) |
| [ ] | Balcony Roof 4 m IV | trim (on any face) | 4.8 × 4.73 × 3.02 | `rpgpp-ag/rpgpp-ag-balcony-01-4m-b-roof-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-4m-b-roof-b.webp) |
| [ ] | Balcony Roof 6 m I | trim (on any face) | 6.14 × 4.43 × 2.94 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-a-roof-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-a-roof-a.webp) |
| [ ] | Balcony Roof 6 m II | trim (on any face) | 6.14 × 4.73 × 3.02 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-a-roof-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-a-roof-b.webp) |
| [ ] | Balcony Roof 6 m III | trim (on any face) | 6.14 × 4.43 × 2.94 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-b-roof-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-b-roof-a.webp) |
| [ ] | Balcony Roof 6 m IV | trim (on any face) | 6.14 × 4.73 × 3.02 | `rpgpp-ag/rpgpp-ag-balcony-01-6m-b-roof-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-6m-b-roof-b.webp) |
| [ ] | Gatehouse Roof I | trim (on any face) | 5.02 × 1.54 × 3.18 | `rpgpp-ag/rpgpp-ag-gate-balcony-02-roof-01` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-02-roof-01.webp) |
| [ ] | Gatehouse Roof II | trim (on any face) | 4.82 × 1.8 × 3.2 | `rpgpp-ag/rpgpp-ag-gate-balcony-02-roof-02` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-02-roof-02.webp) |
| [ ] | Gatehouse Roof III | trim (on any face) | 6.16 × 3.4 × 5.26 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-01a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-01a.webp) |
| [ ] | Gatehouse Roof IV | trim (on any face) | 6.3 × 3.28 × 5.26 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-01b.webp) |
| [ ] | Gatehouse Roof V | trim (on any face) | 6 × 2.82 × 6.02 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-02a` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-02a.webp) |
| [ ] | Gatehouse Roof VI | trim (on any face) | 6.06 × 3.37 × 6.04 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-02b` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-02b.webp) |
| [ ] | Gatehouse Roof III (same model) | trim (on any face) | 6.16 × 3.4 × 5.26 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-01a` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-01a.webp) |
| [ ] | Gatehouse Roof IV (same model) | trim (on any face) | 6.3 × 3.28 × 5.26 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-01b.webp) |
| [ ] | Gatehouse Roof V (same model) | trim (on any face) | 6 × 2.82 × 6.02 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-02a` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-02a.webp) |
| [ ] | Shingle Hip End 6×3 I | trim (on any face) | 8.6 × 3.96 × 4.36 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-02.webp) |
| [ ] | Shingle Hip End 6×3 II | trim (on any face) | 8.5 × 4.38 × 5.4 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-03.webp) |
| [ ] | Shingle Hip End 6×5 I | trim (on any face) | 8.1 × 5.84 × 4.12 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-02.webp) |
| [ ] | Shingle Hip End 6×5 II | trim (on any face) | 8.1 × 6.01 × 4.98 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-03.webp) |
| [ ] | Shingle Hip End 9×4 I | trim (on any face) | 11.14 × 5.52 × 7.12 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-02.webp) |
| [ ] | Shingle Hip End 9×4 II | trim (on any face) | 11.14 × 5.77 × 7.98 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-03.webp) |
| [ ] | Shingle Ridge Roof 6×3 I | ridge (both slopes) | 3 × 4.49 × 8.62 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x3.webp) |
| [ ] | Shingle Ridge Roof 6×3 II | ridge (both slopes) | 3 × 5.49 × 10.84 | `rpgpp-ag/rpgpp-ag-roof-01b-6x3x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-6x3x3.webp) |
| [ ] | Shingle Ridge Roof 6×3, 1½ m long | ridge (both slopes) | 1.51 × 4.49 × 8.61 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x1-5.webp) |
| [ ] | Shingle Ridge Roof 6×3, chimney hole | ridge (both slopes) | 3 × 4.43 × 8.62 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-chimney-01.webp) |
| [ ] | Shingle Ridge Roof 6×5 I | ridge (both slopes) | 3 × 6.46 × 8.12 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x3.webp) |
| [ ] | Shingle Ridge Roof 6×5 II | ridge (both slopes) | 3 × 8.11 × 10.4 | `rpgpp-ag/rpgpp-ag-roof-01b-6x5x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-6x5x3.webp) |
| [ ] | Shingle Ridge Roof 6×5, 1½ m long | ridge (both slopes) | 1.52 × 6.46 × 8.12 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x1-5.webp) |
| [ ] | Shingle Ridge Roof 6×5, chimney hole | ridge (both slopes) | 3 × 6.36 × 8.12 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-chimney-01.webp) |
| [ ] | Shingle Ridge Roof 9×4 I | ridge (both slopes) | 3 × 5.52 × 11.06 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x3.webp) |
| [ ] | Shingle Ridge Roof 9×4 II | ridge (both slopes) | 3 × 6.72 × 13.74 | `rpgpp-ag/rpgpp-ag-roof-01b-9x4x3` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-9x4x3.webp) |
| [ ] | Shingle Ridge Roof 9×4, 1½ m long | ridge (both slopes) | 1.5 × 5.52 × 11.05 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x1-5.webp) |
| [ ] | Shingle Ridge Roof 9×4, chimney hole | ridge (both slopes) | 3 × 5.44 × 11.06 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-chimney-01.webp) |
| [ ] | Shingle Roof 6×3 I | roof panel | 3 × 4.49 × 4.96 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x3-half.webp) |
| [ ] | Shingle Roof 6×3 II | roof panel | 3 × 5.49 × 6.07 | `rpgpp-ag/rpgpp-ag-roof-01b-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-6x3x3-half.webp) |
| [ ] | Shingle Roof 6×3 III | roof panel | 3.22 × 4.49 × 4.96 | `rpgpp-ag/rpgpp-ag-roof-01c-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-6x3x3-half.webp) |
| [ ] | Shingle Roof 6×3 IV | roof panel | 3 × 4.49 × 4.96 | `rpgpp-ag/rpgpp-ag-roof-01d-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-6x3x3-half.webp) |
| [ ] | Shingle Roof 6×3 V | roof panel | 4.01 × 4.61 × 5.66 | `rpgpp-ag/rpgpp-ag-roof-01e-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01e-6x3x3-half.webp) |
| [ ] | Shingle Roof 6×3, 1½ m long | roof panel | 1.51 × 4.49 × 4.96 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x1-5-half.webp) |
| [ ] | Shingle Roof 6×3, 1½ m long, cut | roof panel | 1.51 × 4.16 × 4.31 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x1-5-half-cut.webp) |
| [ ] | Shingle Roof 6×3, chimney hole | roof panel | 3 × 4.49 × 4.96 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-half-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-half-chimney-01.webp) |
| [ ] | Shingle Roof 6×3, cut | roof panel | 3 × 4.16 × 4.31 | `rpgpp-ag/rpgpp-ag-roof-01a-6x3x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x3x3-half-cut.webp) |
| [ ] | Shingle Roof 6×5 I | roof panel | 3 × 6.46 × 4.61 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x3-half.webp) |
| [ ] | Shingle Roof 6×5 II | roof panel | 3 × 8.11 × 5.75 | `rpgpp-ag/rpgpp-ag-roof-01b-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-6x5x3-half.webp) |
| [ ] | Shingle Roof 6×5 III | roof panel | 3.43 × 6.46 × 4.61 | `rpgpp-ag/rpgpp-ag-roof-01c-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-6x5x3-half.webp) |
| [ ] | Shingle Roof 6×5 IV | roof panel | 3 × 6.46 × 4.61 | `rpgpp-ag/rpgpp-ag-roof-01d-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-6x5x3-half.webp) |
| [ ] | Shingle Roof 6×5 V | roof panel | 4.35 × 6.09 × 5.07 | `rpgpp-ag/rpgpp-ag-roof-01e-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01e-6x5x3-half.webp) |
| [ ] | Shingle Roof 6×5, 1½ m long | roof panel | 1.5 × 6.46 × 4.61 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x1-5-half.webp) |
| [ ] | Shingle Roof 6×5, 1½ m long, cut | roof panel | 1.5 × 6.13 × 4.05 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x1-5-half-cut.webp) |
| [ ] | Shingle Roof 6×5, chimney hole | roof panel | 3 × 6.46 × 4.61 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-half-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-half-chimney-01.webp) |
| [ ] | Shingle Roof 6×5, cut | roof panel | 3 × 6.03 × 3.98 | `rpgpp-ag/rpgpp-ag-roof-01a-6x5x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-6x5x3-half-cut.webp) |
| [ ] | Shingle Roof 9×4 I | roof panel | 3 × 5.52 × 6.18 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x3-half.webp) |
| [ ] | Shingle Roof 9×4 II | roof panel | 3 × 6.72 × 7.52 | `rpgpp-ag/rpgpp-ag-roof-01b-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01b-9x4x3-half.webp) |
| [ ] | Shingle Roof 9×4 III | roof panel | 3.09 × 5.52 × 6.18 | `rpgpp-ag/rpgpp-ag-roof-01c-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-9x4x3-half.webp) |
| [ ] | Shingle Roof 9×4 IV | roof panel | 3 × 5.52 × 6.18 | `rpgpp-ag/rpgpp-ag-roof-01d-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-9x4x3-half.webp) |
| [ ] | Shingle Roof 9×4 V | roof panel | 4.35 × 5.59 × 6.9 | `rpgpp-ag/rpgpp-ag-roof-01e-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01e-9x4x3-half.webp) |
| [ ] | Shingle Roof 9×4, 1½ m long | roof panel | 1.5 × 5.52 × 6.18 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x1-5-half.webp) |
| [ ] | Shingle Roof 9×4, 1½ m long, cut | roof panel | 1.5 × 5.19 × 5.53 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x1-5-half-cut.webp) |
| [ ] | Shingle Roof 9×4, chimney hole | roof panel | 3 × 5.52 × 6.18 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-half-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-half-chimney-01.webp) |
| [ ] | Shingle Roof 9×4, cut | roof panel | 3 × 5.19 × 5.53 | `rpgpp-ag/rpgpp-ag-roof-01a-9x4x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-01a-9x4x3-half-cut.webp) |
| [ ] | Shingle Roof Corner 6×3 I | trim (on any face) | 6.66 × 4.49 × 6.66 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-corner-01.webp) |
| [ ] | Shingle Roof Corner 6×3 II | trim (on any face) | 4.36 × 3.96 × 4.3 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-corner-02.webp) |
| [ ] | Shingle Roof Corner 6×3, chimney hole | trim (on any face) | 6.66 × 4.49 × 6.66 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-corner-01-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-corner-01-chimney-01.webp) |
| [ ] | Shingle Roof Corner 6×5 I | trim (on any face) | 6.56 × 6.46 × 6.56 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-corner-01.webp) |
| [ ] | Shingle Roof Corner 6×5 II | trim (on any face) | 4.06 × 5.84 × 4.08 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-corner-02.webp) |
| [ ] | Shingle Roof Corner 6×5, chimney hole | trim (on any face) | 6.56 × 6.46 × 6.56 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-corner-01-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-corner-01-chimney-01.webp) |
| [ ] | Shingle Roof Corner 9×4 I | trim (on any face) | 8.16 × 5.52 × 8.16 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-corner-01.webp) |
| [ ] | Shingle Roof Corner 9×4 II | trim (on any face) | 7.02 × 5.52 × 7.12 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-corner-02.webp) |
| [ ] | Shingle Roof Corner 9×4, chimney hole | trim (on any face) | 8.16 × 5.53 × 8.16 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-corner-01-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-corner-01-chimney-01.webp) |
| [ ] | Shingle Roof Edge 6×3 I | gable cap | 8.46 × 4.37 × 0.82 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-01a.webp) |
| [ ] | Shingle Roof Edge 6×3 II | gable cap | 10.69 × 5.37 × 0.82 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-01b.webp) |
| [ ] | Shingle Roof Edge 6×3 I, one side | gable cap | 4.79 × 4.33 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-01a-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-01a-half.webp) |
| [ ] | Shingle Roof Edge 6×3 II, one side | gable cap | 5.91 × 5.33 × 0.82 | `rpgpp-ag/rpgpp-ag-roof-01-6x3x3-end-01b-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x3x3-end-01b-half.webp) |
| [ ] | Shingle Roof Edge 6×5 I | gable cap | 8.01 × 6.28 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-01a.webp) |
| [ ] | Shingle Roof Edge 6×5 II | gable cap | 10.28 × 7.93 × 0.82 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-01b.webp) |
| [ ] | Shingle Roof Edge 6×5 I, one side | gable cap | 4.49 × 6.27 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-01a-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-01a-half.webp) |
| [ ] | Shingle Roof Edge 6×5 II, one side | gable cap | 5.62 × 7.91 × 0.82 | `rpgpp-ag/rpgpp-ag-roof-01-6x5x3-end-01b-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-6x5x3-end-01b-half.webp) |
| [ ] | Shingle Roof Edge 9×4 I | gable cap | 10.89 × 5.39 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-01a.webp) |
| [ ] | Shingle Roof Edge 9×4 II | gable cap | 13.59 × 6.58 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-01b.webp) |
| [ ] | Shingle Roof Edge 9×4 I, one side | gable cap | 6.01 × 5.37 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-01a-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-01a-half.webp) |
| [ ] | Shingle Roof Edge 9×4 II, one side | gable cap | 7.36 × 6.56 × 0.8 | `rpgpp-ag/rpgpp-ag-roof-01-9x4x3-end-01b-half` | ![](../../assets/ui/pack/icons/p_ag.roof-01-9x4x3-end-01b-half.webp) |
| [ ] | Standing Awning I | on posts | 3.5 × 4.03 × 3.5 | `rpgpp-ag/rpgpp-ag-awning-standing-01a` | ![](../../assets/ui/pack/icons/p_ag.awning-standing-01a.webp) |
| [ ] | Standing Awning II | on posts | 3.5 × 4.03 × 3.5 | `rpgpp-ag/rpgpp-ag-awning-standing-01b` | ![](../../assets/ui/pack/icons/p_ag.awning-standing-01b.webp) |
| [ ] | Standing Awning III | on posts | 3.5 × 4.03 × 3.5 | `rpgpp-ag/rpgpp-ag-awning-standing-01c` | ![](../../assets/ui/pack/icons/p_ag.awning-standing-01c.webp) |
| [ ] | Stockpile Roof I | trim (on any face) | 6.16 × 3.4 × 5.26 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-01a` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-01a.webp) |
| [ ] | Stockpile Roof II | trim (on any face) | 6.3 × 3.28 × 5.26 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-01b.webp) |
| [ ] | Stockpile Roof III | trim (on any face) | 6 × 2.82 × 6.02 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-02a` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-02a.webp) |
| [ ] | Stockpile Roof IV | trim (on any face) | 6.06 × 3.37 × 6.04 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-02b` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-02b.webp) |
| [ ] | Stone Chimney 3 m I | block | 2 × 3.11 × 2 | `rpgpp-ag/rpgpp-ag-chimney-01a` | ![](../../assets/ui/pack/icons/p_ag.chimney-01a.webp) |
| [ ] | Stone Chimney 3 m II | block | 2 × 3.12 × 2 | `rpgpp-ag/rpgpp-ag-chimney-02a` | ![](../../assets/ui/pack/icons/p_ag.chimney-02a.webp) |
| [ ] | Stone Chimney 3 m III | block | 2 × 3.12 × 2 | `rpgpp-ag/rpgpp-ag-chimney-03a` | ![](../../assets/ui/pack/icons/p_ag.chimney-03a.webp) |
| [ ] | Stone Chimney 5 m I | block | 2 × 5.01 × 2 | `rpgpp-ag/rpgpp-ag-chimney-01b` | ![](../../assets/ui/pack/icons/p_ag.chimney-01b.webp) |
| [ ] | Stone Chimney 5 m II | block | 2 × 5.01 × 2 | `rpgpp-ag/rpgpp-ag-chimney-02b` | ![](../../assets/ui/pack/icons/p_ag.chimney-02b.webp) |
| [ ] | Stone Chimney 5 m III | block | 2 × 5.01 × 2 | `rpgpp-ag/rpgpp-ag-chimney-03b` | ![](../../assets/ui/pack/icons/p_ag.chimney-03b.webp) |
| [ ] | Thatch Hip End 6×3 I | trim (on any face) | 8.1 × 4.12 × 4.04 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-end-02.webp) |
| [ ] | Thatch Hip End 6×3 II | trim (on any face) | 8.1 × 4.12 × 3.9 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-end-03.webp) |
| [ ] | Thatch Hip End 6×3 III | ridge (both slopes) | 4.69 × 4.13 × 8.1 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-end-04.webp) |
| [ ] | Thatch Hip End 6×5 I | trim (on any face) | 8.04 × 6.17 × 4.02 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-end-02.webp) |
| [ ] | Thatch Hip End 6×5 II | trim (on any face) | 8.04 × 6.17 × 3.9 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-end-03.webp) |
| [ ] | Thatch Hip End 6×5 III | ridge (both slopes) | 4.7 × 6.16 × 8.02 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-end-04.webp) |
| [ ] | Thatch Hip End 9×4 I | trim (on any face) | 11.04 × 5.27 × 7.04 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-end-02.webp) |
| [ ] | Thatch Hip End 9×4 II | trim (on any face) | 11.08 × 5.27 × 7 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-end-03.webp) |
| [ ] | Thatch Hip End 9×4 III | ridge (both slopes) | 7.69 × 5.27 × 11.08 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-end-04.webp) |
| [ ] | Thatch Ridge Roof 6×3 I | ridge (both slopes) | 3 × 4.16 × 8.1 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x3.webp) |
| [ ] | Thatch Ridge Roof 6×3 II | ridge (both slopes) | 3 × 4.16 × 8.14 | `rpgpp-ag/rpgpp-ag-roof-02b-6x3x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-6x3x3.webp) |
| [ ] | Thatch Ridge Roof 6×3, 1½ m long | ridge (both slopes) | 1.5 × 4.16 × 8.05 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x1-5.webp) |
| [ ] | Thatch Ridge Roof 6×5 I | ridge (both slopes) | 3 × 6.19 × 8.04 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x3.webp) |
| [ ] | Thatch Ridge Roof 6×5 II | ridge (both slopes) | 3 × 6.19 × 7.94 | `rpgpp-ag/rpgpp-ag-roof-02b-6x5x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-6x5x3.webp) |
| [ ] | Thatch Ridge Roof 6×5, 1½ m long | ridge (both slopes) | 1.5 × 6.19 × 7.99 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x1-5.webp) |
| [ ] | Thatch Ridge Roof 9×4 I | ridge (both slopes) | 3 × 5.27 × 11.08 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x3.webp) |
| [ ] | Thatch Ridge Roof 9×4 II | ridge (both slopes) | 3 × 5.18 × 11 | `rpgpp-ag/rpgpp-ag-roof-02b-9x4x3` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-9x4x3.webp) |
| [ ] | Thatch Ridge Roof 9×4, 1½ m long | ridge (both slopes) | 1.5 × 5.27 × 11.03 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x1-5` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x1-5.webp) |
| [ ] | Thatch Roof 6×3 I | roof panel | 3 × 4.16 × 4.05 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x3-half.webp) |
| [ ] | Thatch Roof 6×3 II | roof panel | 3 × 4.16 × 4.07 | `rpgpp-ag/rpgpp-ag-roof-02b-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-6x3x3-half.webp) |
| [ ] | Thatch Roof 6×3 III | roof panel | 3 × 4.09 × 4.58 | `rpgpp-ag/rpgpp-ag-roof-02c-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02c-6x3x3-half.webp) |
| [ ] | Thatch Roof 6×3 IV | roof panel | 3 × 4.16 × 4.07 | `rpgpp-ag/rpgpp-ag-roof-02d-6x3x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-6x3x3-half.webp) |
| [ ] | Thatch Roof 6×3 I (same model) | roof panel | 3 × 4.16 × 4.05 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x3-half-cut.webp) |
| [ ] | Thatch Roof 6×3, 1½ m long | roof panel | 1.5 × 4.04 × 4 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x1-5-half.webp) |
| [ ] | Thatch Roof 6×3, 1½ m long (same model) | roof panel | 1.5 × 4.04 × 4 | `rpgpp-ag/rpgpp-ag-roof-02a-6x3x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x3x1-5-half-cut.webp) |
| [ ] | Thatch Roof 6×5 I | roof panel | 3 × 6.19 × 4.02 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x3-half.webp) |
| [ ] | Thatch Roof 6×5 II | roof panel | 3 × 6.19 × 3.97 | `rpgpp-ag/rpgpp-ag-roof-02b-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-6x5x3-half.webp) |
| [ ] | Thatch Roof 6×5 III | roof panel | 3 × 6.05 × 4.58 | `rpgpp-ag/rpgpp-ag-roof-02c-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02c-6x5x3-half.webp) |
| [ ] | Thatch Roof 6×5 IV | roof panel | 3 × 6.19 × 3.97 | `rpgpp-ag/rpgpp-ag-roof-02d-6x5x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-6x5x3-half.webp) |
| [ ] | Thatch Roof 6×5 I (same model) | roof panel | 3 × 6.19 × 4.02 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x3-half-cut.webp) |
| [ ] | Thatch Roof 6×5, 1½ m long | roof panel | 1.5 × 6.06 × 3.97 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x1-5-half.webp) |
| [ ] | Thatch Roof 6×5, 1½ m long (same model) | roof panel | 1.5 × 6.06 × 3.97 | `rpgpp-ag/rpgpp-ag-roof-02a-6x5x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-6x5x1-5-half-cut.webp) |
| [ ] | Thatch Roof 9×4 I | roof panel | 3 × 5.27 × 5.54 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x3-half.webp) |
| [ ] | Thatch Roof 9×4 II | roof panel | 3 × 5.18 × 5.5 | `rpgpp-ag/rpgpp-ag-roof-02b-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02b-9x4x3-half.webp) |
| [ ] | Thatch Roof 9×4 III | roof panel | 3 × 5.16 × 6.08 | `rpgpp-ag/rpgpp-ag-roof-02c-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02c-9x4x3-half.webp) |
| [ ] | Thatch Roof 9×4 IV | roof panel | 3 × 5.18 × 5.5 | `rpgpp-ag/rpgpp-ag-roof-02d-9x4x3-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-9x4x3-half.webp) |
| [ ] | Thatch Roof 9×4 I (same model) | roof panel | 3 × 5.27 × 5.54 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x3-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x3-half-cut.webp) |
| [ ] | Thatch Roof 9×4, 1½ m long | roof panel | 1.5 × 5.16 × 5.49 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x1-5-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x1-5-half.webp) |
| [ ] | Thatch Roof 9×4, 1½ m long (same model) | roof panel | 1.5 × 5.16 × 5.49 | `rpgpp-ag/rpgpp-ag-roof-02a-9x4x1-5-half-cut` | ![](../../assets/ui/pack/icons/p_ag.roof-02a-9x4x1-5-half-cut.webp) |
| [ ] | Thatch Roof Corner 6×3 I | trim (on any face) | 6 × 4.16 × 6 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-corner-01.webp) |
| [ ] | Thatch Roof Corner 6×3 II | trim (on any face) | 4.04 × 4.12 × 4 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-corner-02.webp) |
| [ ] | Thatch Roof Corner 6×5 I | trim (on any face) | 6 × 6.2 × 6 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-corner-01.webp) |
| [ ] | Thatch Roof Corner 6×5 II | trim (on any face) | 4.02 × 6.17 × 4.02 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-corner-02.webp) |
| [ ] | Thatch Roof Corner 9×4 I | trim (on any face) | 7.5 × 5.27 × 7.5 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-corner-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-corner-01.webp) |
| [ ] | Thatch Roof Corner 9×4 II | trim (on any face) | 7.04 × 5.27 × 7 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-corner-02` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-corner-02.webp) |
| [ ] | Thatch Roof Edge 6×3 | gable cap | 8.1 × 4.16 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-end-01.webp) |
| [ ] | Thatch Roof Edge 6×3, one side | gable cap | 4.05 × 4.16 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-6x3x3-end-01-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x3x3-end-01-half.webp) |
| [ ] | Thatch Roof Edge 6×5 | gable cap | 8.08 × 6.21 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-end-01.webp) |
| [ ] | Thatch Roof Edge 6×5, one side | gable cap | 4.04 × 6.21 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-6x5x3-end-01-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02-6x5x3-end-01-half.webp) |
| [ ] | Thatch Roof Edge 9×4 | gable cap | 11.08 × 5.28 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-end-01.webp) |
| [ ] | Thatch Roof Edge 9×4, one side | gable cap | 5.54 × 5.28 × 0.84 | `rpgpp-ag/rpgpp-ag-roof-02-9x4x3-end-01-half` | ![](../../assets/ui/pack/icons/p_ag.roof-02-9x4x3-end-01-half.webp) |
| [ ] | Tower Roof | trim (on any face) | 6.06 × 3.37 × 6.04 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-02b` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-02b.webp) |

### RPGPP · Gables (163)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Cobble Gable 6×3 | gable end | 6.82 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-d.webp) |
| [ ] | Cobble Gable 6×3 (light) | gable end | 6.82 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-d-optimized.webp) |
| [ ] | Cobble Gable 6×5 | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-d.webp) |
| [ ] | Cobble Gable 6×5 (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-d-optimized.webp) |
| [ ] | Cobble Gable 6×5 I, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04a-optimized.webp) |
| [ ] | Cobble Gable 6×5 I, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04a-optimized.webp) |
| [ ] | Cobble Gable 6×5 II, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04b-optimized.webp) |
| [ ] | Cobble Gable 6×5 II, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04b-optimized.webp) |
| [ ] | Cobble Gable 6×5 III, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04c-optimized.webp) |
| [ ] | Cobble Gable 6×5 III, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04c-optimized.webp) |
| [ ] | Cobble Gable 6×5 IV, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04d-optimized.webp) |
| [ ] | Cobble Gable 6×5 IV, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04d-optimized.webp) |
| [ ] | Cobble Gable 6×5 V, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04e-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04e-optimized.webp) |
| [ ] | Cobble Gable 6×5 I, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04a.webp) |
| [ ] | Cobble Gable 6×5 II, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04b.webp) |
| [ ] | Cobble Gable 6×5 III, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04c.webp) |
| [ ] | Cobble Gable 6×5 IV, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-04d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-04d.webp) |
| [ ] | Cobble Gable 6×5 I, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04a.webp) |
| [ ] | Cobble Gable 6×5 II, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04b.webp) |
| [ ] | Cobble Gable 6×5 III, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04c.webp) |
| [ ] | Cobble Gable 6×5 IV, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04d.webp) |
| [ ] | Cobble Gable 6×5 V, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-04e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-04e.webp) |
| [ ] | Cobble Gable 9×4 | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-d.webp) |
| [ ] | Cobble Gable 9×4 (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-d-optimized.webp) |
| [ ] | Cobble Gable 9×4 I, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04a-optimized.webp) |
| [ ] | Cobble Gable 9×4 I, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04a-optimized.webp) |
| [ ] | Cobble Gable 9×4 II, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04b-optimized.webp) |
| [ ] | Cobble Gable 9×4 II, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04b-optimized.webp) |
| [ ] | Cobble Gable 9×4 III, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04c-optimized.webp) |
| [ ] | Cobble Gable 9×4 III, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04c-optimized.webp) |
| [ ] | Cobble Gable 9×4 IV, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04d-optimized.webp) |
| [ ] | Cobble Gable 9×4 IV, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04d-optimized.webp) |
| [ ] | Cobble Gable 9×4 V, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04e-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04e-optimized.webp) |
| [ ] | Cobble Gable 9×4 I, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04a.webp) |
| [ ] | Cobble Gable 9×4 II, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04b.webp) |
| [ ] | Cobble Gable 9×4 III, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04c.webp) |
| [ ] | Cobble Gable 9×4 IV, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-04d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-04d.webp) |
| [ ] | Cobble Gable 9×4 I, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04a.webp) |
| [ ] | Cobble Gable 9×4 II, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04b.webp) |
| [ ] | Cobble Gable 9×4 III, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04c.webp) |
| [ ] | Cobble Gable 9×4 IV, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04d.webp) |
| [ ] | Cobble Gable 9×4 V, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-04e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-04e.webp) |
| [ ] | Gable Frame 6×3 | gable end | 6.96 × 3.47 × 0.66 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-beam-a.webp) |
| [ ] | Gable Frame 6×5 | gable end | 7.31 × 5 × 0.66 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-beam-a.webp) |
| [ ] | Gable Frame 9×4 | gable end | 9.6 × 4.57 × 0.66 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-beam-a.webp) |
| [ ] | Gable Timbers 6×3 I | trim (on any face) | 2.48 × 2.98 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-beam-a.webp) |
| [ ] | Gable Timbers 6×3 II | trim (on any face) | 3.06 × 2.98 × 0.5 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-beam-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-beam-b.webp) |
| [ ] | Gable Timbers 6×3 III | trim (on any face) | 3.6 × 3.01 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-beam-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-beam-c.webp) |
| [ ] | Gable Timbers 6×3 IV | trim (on any face) | 3.8 × 1.81 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-beam-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-beam-d.webp) |
| [ ] | Gable Timbers 6×3 V | trim (on any face) | 3.06 × 2.15 × 0.5 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-beam-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-beam-e.webp) |
| [ ] | Gable Timbers 6×5 I | trim (on any face) | 2.64 × 4.85 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-beam-a.webp) |
| [ ] | Gable Timbers 6×5 II | trim (on any face) | 4.3 × 4.86 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-beam-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-beam-b.webp) |
| [ ] | Gable Timbers 6×5 III | trim (on any face) | 3.7 × 4.86 × 0.62 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-beam-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-beam-c.webp) |
| [ ] | Gable Timbers 6×5 IV | trim (on any face) | 3.7 × 2.52 × 0.54 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-beam-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-beam-d.webp) |
| [ ] | Gable Timbers 6×5 V | trim (on any face) | 4.3 × 4.85 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-beam-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-beam-e.webp) |
| [ ] | Gable Timbers 9×4 I | trim (on any face) | 3.52 × 4.23 × 0.56 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-beam-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-beam-a.webp) |
| [ ] | Gable Timbers 9×4 II | trim (on any face) | 4.18 × 4.26 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-beam-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-beam-b.webp) |
| [ ] | Gable Timbers 9×4 III | trim (on any face) | 5.1 × 4.23 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-beam-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-beam-c.webp) |
| [ ] | Gable Timbers 9×4 IV | trim (on any face) | 5.1 × 2.56 × 0.54 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-beam-d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-beam-d.webp) |
| [ ] | Gable Timbers 9×4 V | trim (on any face) | 4.12 × 2.89 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-beam-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-beam-e.webp) |
| [ ] | Half Gable Frame 6×3 | half gable | 3.49 × 3.48 × 0.66 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-beam-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-beam-half-a.webp) |
| [ ] | Log Gable 6×3 | gable end | 6.83 × 3 × 0.44 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-a.webp) |
| [ ] | Log Gable 6×5 | gable end | 6.64 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-a.webp) |
| [ ] | Log Gable 6×5 I, door | gable end (doorway) | 6.65 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-01a.webp) |
| [ ] | Log Gable 6×5 II, door | gable end (doorway) | 6.65 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-01b.webp) |
| [ ] | Log Gable 6×5 III, door | gable end (doorway) | 6.65 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-01d.webp) |
| [ ] | Log Gable 6×5 I, window | gable end | 6.61 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-01a.webp) |
| [ ] | Log Gable 6×5 II, window | gable end | 6.6 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-01b.webp) |
| [ ] | Log Gable 6×5 III, window | gable end | 6.64 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-01c.webp) |
| [ ] | Log Gable 6×5 IV, window | gable end | 6.64 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-01d.webp) |
| [ ] | Log Gable 6×5 V, window | gable end | 6.64 × 5 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-01e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-01e.webp) |
| [ ] | Log Gable 9×4 | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-a.webp) |
| [ ] | Log Gable 9×4 I, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-01a.webp) |
| [ ] | Log Gable 9×4 II, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-01b.webp) |
| [ ] | Log Gable 9×4 III, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-01d.webp) |
| [ ] | Log Gable 9×4 I, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-01a.webp) |
| [ ] | Log Gable 9×4 II, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-01b.webp) |
| [ ] | Log Gable 9×4 III, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-01c.webp) |
| [ ] | Log Gable 9×4 IV, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-01d.webp) |
| [ ] | Log Gable 9×4 V, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-01e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-01e.webp) |
| [ ] | Log Half Gable 6×3 | half gable | 3.41 × 3 × 0.44 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-half-a.webp) |
| [ ] | Plaster Gable 6×3 | gable end | 6.82 × 3 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-e.webp) |
| [ ] | Plaster Gable 6×5 | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-e.webp) |
| [ ] | Plaster Gable 6×5 I, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-05a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-05a.webp) |
| [ ] | Plaster Gable 6×5 II, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-05b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-05b.webp) |
| [ ] | Plaster Gable 6×5 III, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-05c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-05c.webp) |
| [ ] | Plaster Gable 6×5 IV, door | gable end (doorway) | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-05d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-05d.webp) |
| [ ] | Plaster Gable 6×5 I, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-05a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-05a.webp) |
| [ ] | Plaster Gable 6×5 II, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-05b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-05b.webp) |
| [ ] | Plaster Gable 6×5 III, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-05c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-05c.webp) |
| [ ] | Plaster Gable 6×5 IV, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-05d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-05d.webp) |
| [ ] | Plaster Gable 6×5 V, window | gable end | 6.66 × 5 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-05e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-05e.webp) |
| [ ] | Plaster Gable 9×4 | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-e.webp) |
| [ ] | Plaster Gable 9×4 I, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-05a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-05a.webp) |
| [ ] | Plaster Gable 9×4 II, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-05b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-05b.webp) |
| [ ] | Plaster Gable 9×4 III, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-05c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-05c.webp) |
| [ ] | Plaster Gable 9×4 IV, door | gable end (doorway) | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-05d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-05d.webp) |
| [ ] | Plaster Gable 9×4 I, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-05a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-05a.webp) |
| [ ] | Plaster Gable 9×4 II, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-05b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-05b.webp) |
| [ ] | Plaster Gable 9×4 III, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-05c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-05c.webp) |
| [ ] | Plaster Gable 9×4 IV, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-05d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-05d.webp) |
| [ ] | Plaster Gable 9×4 V, window | gable end | 9.38 × 4 × 0.4 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-05e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-05e.webp) |
| [ ] | Stone Gable 6×3 | gable end | 6.8 × 3 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-c.webp) |
| [ ] | Stone Gable 6×3 (light) | gable end | 6.82 × 3 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-c-optimized.webp) |
| [ ] | Stone Gable 6×5 | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-c.webp) |
| [ ] | Stone Gable 6×5 (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-c-optimized.webp) |
| [ ] | Stone Gable 6×5 I, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03a-optimized.webp) |
| [ ] | Stone Gable 6×5 I, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03a-optimized.webp) |
| [ ] | Stone Gable 6×5 II, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03b-optimized.webp) |
| [ ] | Stone Gable 6×5 II, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03b-optimized.webp) |
| [ ] | Stone Gable 6×5 III, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03c-optimized.webp) |
| [ ] | Stone Gable 6×5 III, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03c-optimized.webp) |
| [ ] | Stone Gable 6×5 IV, door (light) | gable end (doorway) | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03d-optimized.webp) |
| [ ] | Stone Gable 6×5 IV, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03d-optimized.webp) |
| [ ] | Stone Gable 6×5 V, window (light) | gable end | 6.66 × 5 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03e-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03e-optimized.webp) |
| [ ] | Stone Gable 6×5 I, door | gable end (doorway) | 6.65 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03a.webp) |
| [ ] | Stone Gable 6×5 II, door | gable end (doorway) | 6.65 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03b.webp) |
| [ ] | Stone Gable 6×5 III, door | gable end (doorway) | 6.65 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03c.webp) |
| [ ] | Stone Gable 6×5 IV, door | gable end (doorway) | 6.65 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-03d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-03d.webp) |
| [ ] | Stone Gable 6×5 I, window | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03a.webp) |
| [ ] | Stone Gable 6×5 II, window | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03b.webp) |
| [ ] | Stone Gable 6×5 III, window | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03c.webp) |
| [ ] | Stone Gable 6×5 IV, window | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03d.webp) |
| [ ] | Stone Gable 6×5 V, window | gable end | 6.66 × 5 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-03e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-03e.webp) |
| [ ] | Stone Gable 9×4 | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-c.webp) |
| [ ] | Stone Gable 9×4 (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-c-optimized.webp) |
| [ ] | Stone Gable 9×4 I, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03a-optimized.webp) |
| [ ] | Stone Gable 9×4 I, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03a-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03a-optimized.webp) |
| [ ] | Stone Gable 9×4 II, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03b-optimized.webp) |
| [ ] | Stone Gable 9×4 II, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03b-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03b-optimized.webp) |
| [ ] | Stone Gable 9×4 III, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03c-optimized.webp) |
| [ ] | Stone Gable 9×4 III, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03c-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03c-optimized.webp) |
| [ ] | Stone Gable 9×4 IV, door (light) | gable end (doorway) | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03d-optimized.webp) |
| [ ] | Stone Gable 9×4 IV, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03d-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03d-optimized.webp) |
| [ ] | Stone Gable 9×4 V, window (light) | gable end | 9.38 × 4 × 0.24 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03e-optimized` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03e-optimized.webp) |
| [ ] | Stone Gable 9×4 I, door | gable end (doorway) | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03a.webp) |
| [ ] | Stone Gable 9×4 II, door | gable end (doorway) | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03b.webp) |
| [ ] | Stone Gable 9×4 III, door | gable end (doorway) | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03c.webp) |
| [ ] | Stone Gable 9×4 IV, door | gable end (doorway) | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-03d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-03d.webp) |
| [ ] | Stone Gable 9×4 I, window | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03a.webp) |
| [ ] | Stone Gable 9×4 II, window | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03b.webp) |
| [ ] | Stone Gable 9×4 III, window | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03c.webp) |
| [ ] | Stone Gable 9×4 IV, window | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03d.webp) |
| [ ] | Stone Gable 9×4 V, window | gable end | 9.38 × 4 × 0.42 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-03e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-03e.webp) |
| [ ] | Upright Log Gable 6×3 | gable end | 6.72 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x3-wall-b.webp) |
| [ ] | Upright Log Gable 6×5 | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-b.webp) |
| [ ] | Upright Log Gable 6×5 I, door | gable end (doorway) | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-02a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-02a.webp) |
| [ ] | Upright Log Gable 6×5 II, door | gable end (doorway) | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-02b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-02b.webp) |
| [ ] | Upright Log Gable 6×5 III, door | gable end (doorway) | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-door-02d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-door-02d.webp) |
| [ ] | Upright Log Gable 6×5 I, window | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-02a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-02a.webp) |
| [ ] | Upright Log Gable 6×5 II, window | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-02b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-02b.webp) |
| [ ] | Upright Log Gable 6×5 III, window | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-02c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-02c.webp) |
| [ ] | Upright Log Gable 6×5 IV, window | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-02d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-02d.webp) |
| [ ] | Upright Log Gable 6×5 V, window | gable end | 6.26 × 5 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-6x5-wall-window-02e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-6x5-wall-window-02e.webp) |
| [ ] | Upright Log Gable 9×4 | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-b.webp) |
| [ ] | Upright Log Gable 9×4 I, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-02a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-02a.webp) |
| [ ] | Upright Log Gable 9×4 II, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-02b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-02b.webp) |
| [ ] | Upright Log Gable 9×4 III, door | gable end (doorway) | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-door-02d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-door-02d.webp) |
| [ ] | Upright Log Gable 9×4 I, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-02a` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-02a.webp) |
| [ ] | Upright Log Gable 9×4 II, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-02b` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-02b.webp) |
| [ ] | Upright Log Gable 9×4 III, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-02c` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-02c.webp) |
| [ ] | Upright Log Gable 9×4 IV, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-02d` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-02d.webp) |
| [ ] | Upright Log Gable 9×4 V, window | gable end | 9.38 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-roof-end-01-9x4-wall-window-02e` | ![](../../assets/ui/pack/icons/p_ag.roof-end-01-9x4-wall-window-02e.webp) |

### RPGPP · Rafters (82)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Gatehouse Roof Frame I | trim (on any face) | 4.74 × 1.38 × 2.68 | `rpgpp-ag/rpgpp-ag-gate-balcony-02-roof-support-01` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-02-roof-support-01.webp) |
| [ ] | Gatehouse Roof Frame II | trim (on any face) | 5 × 2.54 × 4.74 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-support-01` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-support-01.webp) |
| [ ] | Gatehouse Roof Frame III | trim (on any face) | 4.68 × 1.91 × 4.18 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-roof-support-02` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-roof-support-02.webp) |
| [ ] | Gatehouse Roof Frame II (same model) | trim (on any face) | 5 × 2.54 × 4.74 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-support-01` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-support-01.webp) |
| [ ] | Gatehouse Roof Frame III (same model) | trim (on any face) | 4.68 × 1.91 × 4.18 | `rpgpp-ag/rpgpp-ag-tower-01-platform-02-roof-support-02` | ![](../../assets/ui/pack/icons/p_ag.tower-01-platform-02-roof-support-02.webp) |
| [ ] | Rafters 6×3 I | rafters | 3 × 3.59 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-a.webp) |
| [ ] | Rafters 6×3 II | rafters | 3 × 3.59 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-a-roof-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-a-roof-01c.webp) |
| [ ] | Rafters 6×3 III | rafters | 3 × 3.59 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-a-roof-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-a-roof-01d.webp) |
| [ ] | Rafters 6×3 IV | rafters | 3 × 3.59 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-a-roof-01e` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-a-roof-01e.webp) |
| [ ] | Rafters 6×3 V | rafters | 3 × 3.7 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-b.webp) |
| [ ] | Rafters 6×3 VI | rafters | 3 × 4.7 × 5.07 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-01b-half-a.webp) |
| [ ] | Rafters 6×3 VII | rafters | 3 × 4.6 × 5.07 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-01b-half-b.webp) |
| [ ] | Rafters 6×3 I, chimney hole | rafters | 3 × 3.59 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-a-chimney-01.webp) |
| [ ] | Rafters 6×3 II, chimney hole | rafters | 3 × 3.7 × 3.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-half-b-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-half-b-chimney-01.webp) |
| [ ] | Rafters 6×3 I, end | trim (on any face) | 2.26 × 2.06 × 0.54 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01-half-a.webp) |
| [ ] | Rafters 6×3 II, end | trim (on any face) | 3.16 × 2.86 × 0.6 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01-half-b.webp) |
| [ ] | Rafters 6×3 III, end | trim (on any face) | 3.3 × 3 × 0.54 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01b-half-a.webp) |
| [ ] | Rafters 6×3 IV, end | trim (on any face) | 4.2 × 3.8 × 0.6 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01b-half-b.webp) |
| [ ] | Rafters 6×5 I | rafters | 3 × 5.38 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-a.webp) |
| [ ] | Rafters 6×5 II | rafters | 3 × 5.29 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-a-roof-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-a-roof-01c.webp) |
| [ ] | Rafters 6×5 III | rafters | 3 × 5.29 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-a-roof-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-a-roof-01d.webp) |
| [ ] | Rafters 6×5 IV | rafters | 3 × 5.29 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-a-roof-01e` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-a-roof-01e.webp) |
| [ ] | Rafters 6×5 V | rafters | 3 × 5.27 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-b.webp) |
| [ ] | Rafters 6×5 VI | rafters | 3 × 6.76 × 4.76 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-01b-half-a.webp) |
| [ ] | Rafters 6×5 VII | rafters | 3 × 6.65 × 4.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-01b-half-b.webp) |
| [ ] | Rafters 6×5 I, chimney hole | rafters | 3 × 5.29 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-a-chimney-01.webp) |
| [ ] | Rafters 6×5 II, chimney hole | rafters | 3 × 5.38 × 3.78 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-half-b-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-half-b-chimney-01.webp) |
| [ ] | Rafters 6×5 I, end | trim (on any face) | 2.36 × 3.26 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01-half-a.webp) |
| [ ] | Rafters 6×5 II, end | trim (on any face) | 3.26 × 4.46 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01-half-b.webp) |
| [ ] | Rafters 6×5 III, end | trim (on any face) | 3.26 × 4.56 × 0.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01b-half-a.webp) |
| [ ] | Rafters 6×5 IV, end | trim (on any face) | 4.16 × 5.76 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01b-half-b.webp) |
| [ ] | Rafters 9×4 I | rafters | 3 × 4.78 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-a.webp) |
| [ ] | Rafters 9×4 II | rafters | 3 × 4.68 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-a-roof-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-a-roof-01c.webp) |
| [ ] | Rafters 9×4 III | rafters | 3 × 4.68 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-a-roof-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-a-roof-01d.webp) |
| [ ] | Rafters 9×4 IV | rafters | 3 × 4.68 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-a-roof-01e` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-a-roof-01e.webp) |
| [ ] | Rafters 9×4 V | rafters | 3 × 4.68 × 5.25 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-b.webp) |
| [ ] | Rafters 9×4 VI | rafters | 3 × 5.77 × 6.35 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-01b-half-a.webp) |
| [ ] | Rafters 9×4 VII | rafters | 3 × 5.6 × 6.31 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-01b-half-b.webp) |
| [ ] | Rafters 9×4 I, chimney hole | rafters | 3 × 4.68 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-a-chimney-01.webp) |
| [ ] | Rafters 9×4 II, chimney hole | rafters | 3 × 4.78 × 5.24 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-half-b-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-half-b-chimney-01.webp) |
| [ ] | Rafters 9×4 I, end | trim (on any face) | 3.66 × 3.26 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01-half-a.webp) |
| [ ] | Rafters 9×4 II, end | trim (on any face) | 4.56 × 3.96 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01-half-b.webp) |
| [ ] | Rafters 9×4 III, end | trim (on any face) | 4.66 × 4.16 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01b-half-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01b-half-a.webp) |
| [ ] | Rafters 9×4 IV, end | trim (on any face) | 5.56 × 4.86 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01b-half-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01b-half-b.webp) |
| [ ] | Roof Frame 6×3 I | ridge (both slopes) | 3 × 3.7 × 7.34 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3.webp) |
| [ ] | Roof Frame 6×3 II | ridge (both slopes) | 3 × 4.7 × 9.56 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-01b.webp) |
| [ ] | Roof Frame 6×3 V, end (same model) | trim (on any face) | 7.38 × 3.52 × 3.66 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-02-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-02-end-04.webp) |
| [ ] | Roof Frame 6×3, chimney hole | ridge (both slopes) | 3 × 2.9 × 7.34 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-chimney-01.webp) |
| [ ] | Roof Frame 6×3 I, corner | trim (on any face) | 6.3 × 3.85 × 6.26 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-corner-a.webp) |
| [ ] | Roof Frame 6×3 II, corner | trim (on any face) | 3.74 × 3.52 × 3.66 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-corner-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-corner-b.webp) |
| [ ] | Roof Frame 6×3, corner, chimney hole | trim (on any face) | 6.3 × 3.85 × 6.26 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-corner-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-corner-a-chimney-01.webp) |
| [ ] | Roof Frame 6×3 I, end | trim (on any face) | 6.06 × 2.86 × 0.6 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01.webp) |
| [ ] | Roof Frame 6×3 II, end | trim (on any face) | 8.12 × 3.8 × 0.6 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-01b.webp) |
| [ ] | Roof Frame 6×3 III, end | trim (on any face) | 7.38 × 3.52 × 3.66 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-end-02.webp) |
| [ ] | Roof Frame 6×3 IV, end | trim (on any face) | 7.38 × 3.52 × 4.2 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-01-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-01-end-03.webp) |
| [ ] | Roof Frame 6×3 V, end | trim (on any face) | 7.38 × 3.52 × 3.66 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x3x3-roof-02-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x3x3-roof-02-end-03.webp) |
| [ ] | Roof Frame 6×5 I | ridge (both slopes) | 3 × 5.38 × 6.98 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3.webp) |
| [ ] | Roof Frame 6×5 II | ridge (both slopes) | 3 × 6.76 × 8.96 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-01b.webp) |
| [ ] | Roof Frame 6×5, chimney hole | ridge (both slopes) | 3 × 4.24 × 6.98 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-chimney-01.webp) |
| [ ] | Roof Frame 6×5 I, corner | trim (on any face) | 6.28 × 5.49 × 6.22 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-corner-a.webp) |
| [ ] | Roof Frame 6×5 II, corner | trim (on any face) | 3.48 × 5.28 × 3.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-corner-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-corner-b.webp) |
| [ ] | Roof Frame 6×5, corner, chimney hole | trim (on any face) | 6.28 × 5.49 × 6.22 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-corner-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-corner-a-chimney-01.webp) |
| [ ] | Roof Frame 6×5 I, end | trim (on any face) | 6.26 × 4.46 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01.webp) |
| [ ] | Roof Frame 6×5 II, end | trim (on any face) | 8.06 × 5.76 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-01b.webp) |
| [ ] | Roof Frame 6×5 III, end | trim (on any face) | 6.94 × 5.28 × 3.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-end-02.webp) |
| [ ] | Roof Frame 6×5 IV, end | trim (on any face) | 6.94 × 5.28 × 3.82 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-01-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-01-end-03.webp) |
| [ ] | Roof Frame 6×5 V, end | trim (on any face) | 6.94 × 5.28 × 3.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-02-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-02-end-03.webp) |
| [ ] | Roof Frame 6×5 VI, end | trim (on any face) | 6.94 × 5.28 × 3.52 | `rpgpp-ag/rpgpp-ag-roof-support-01-6x5x3-roof-02-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-6x5x3-roof-02-end-04.webp) |
| [ ] | Roof Frame 9×4 I | ridge (both slopes) | 3 × 4.78 × 9.98 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3.webp) |
| [ ] | Roof Frame 9×4 II | ridge (both slopes) | 3 × 5.77 × 12.15 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-01b.webp) |
| [ ] | Roof Frame 9×4 V, end (same model) | trim (on any face) | 10 × 4.94 × 6.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-02-end-04` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-02-end-04.webp) |
| [ ] | Roof Frame 9×4, chimney hole | ridge (both slopes) | 3 × 4.08 × 9.98 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-chimney-01.webp) |
| [ ] | Roof Frame 9×4 I, corner | trim (on any face) | 7.66 × 4.77 × 7.84 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-corner-a` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-corner-a.webp) |
| [ ] | Roof Frame 9×4 II, corner | trim (on any face) | 6.4 × 4.94 × 6.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-corner-b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-corner-b.webp) |
| [ ] | Roof Frame 9×4, corner, chimney hole | trim (on any face) | 7.66 × 4.77 × 7.84 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-corner-a-chimney-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-corner-a-chimney-01.webp) |
| [ ] | Roof Frame 9×4 I, end | trim (on any face) | 8.86 × 3.96 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01.webp) |
| [ ] | Roof Frame 9×4 II, end | trim (on any face) | 10.86 × 4.86 × 0.74 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-01b.webp) |
| [ ] | Roof Frame 9×4 III, end | trim (on any face) | 10 × 4.94 × 6.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-end-02` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-end-02.webp) |
| [ ] | Roof Frame 9×4 IV, end | trim (on any face) | 10 × 4.94 × 7 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-01-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-01-end-03.webp) |
| [ ] | Roof Frame 9×4 V, end | trim (on any face) | 10 × 4.94 × 6.58 | `rpgpp-ag/rpgpp-ag-roof-support-01-9x4x3-roof-02-end-03` | ![](../../assets/ui/pack/icons/p_ag.roof-support-01-9x4x3-roof-02-end-03.webp) |
| [ ] | Stockpile Roof Frame I | trim (on any face) | 5 × 2.54 × 4.74 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-support-01` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-support-01.webp) |
| [ ] | Stockpile Roof Frame II | trim (on any face) | 4.68 × 1.91 × 4.18 | `rpgpp-ag/rpgpp-ag-stockpile-02-roof-support-02` | ![](../../assets/ui/pack/icons/p_ag.stockpile-02-roof-support-02.webp) |

### RPGPP · Doors (29)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Closed Gate I | beam | 2 × 0.4 × 0.43 | `rpgpp-ag/rpgpp-ag-door-gate-closed-01` | ![](../../assets/ui/pack/icons/p_ag.door-gate-closed-01.webp) |
| [ ] | Closed Gate II | beam | 2 × 0.42 × 0.37 | `rpgpp-ag/rpgpp-ag-door-gate-closed-02` | ![](../../assets/ui/pack/icons/p_ag.door-gate-closed-02.webp) |
| [ ] | Door I | door | 1.39 × 2.32 × 0.26 | `rpgpp-ag/rpgpp-ag-door-03a` | ![](../../assets/ui/pack/icons/p_ag.door-03a.webp) |
| [ ] | Door II | door | 1.37 × 2.41 × 0.46 | `rpgpp-ag/rpgpp-ag-door-04a` | ![](../../assets/ui/pack/icons/p_ag.door-04a.webp) |
| [ ] | Door III | door | 1.31 × 2.19 × 0.28 | `rpgpp-ag/rpgpp-ag-door-06a` | ![](../../assets/ui/pack/icons/p_ag.door-06a.webp) |
| [ ] | Door IV | door | 1.32 × 2.35 × 0.3 | `rpgpp-ag/rpgpp-ag-door-07a` | ![](../../assets/ui/pack/icons/p_ag.door-07a.webp) |
| [ ] | Door V | door | 1.49 × 2.47 × 0.34 | `rpgpp-ag/rpgpp-ag-door-08a` | ![](../../assets/ui/pack/icons/p_ag.door-08a.webp) |
| [ ] | Door I, lower half | door | 1.65 × 1.29 × 0.32 | `rpgpp-ag/rpgpp-ag-door-01-bottom` | ![](../../assets/ui/pack/icons/p_ag.door-01-bottom.webp) |
| [ ] | Door II, lower half | door | 1.44 × 1.13 × 0.34 | `rpgpp-ag/rpgpp-ag-door-02-bottom` | ![](../../assets/ui/pack/icons/p_ag.door-02-bottom.webp) |
| [ ] | Door I, upper half | door | 1.65 × 1.18 × 0.24 | `rpgpp-ag/rpgpp-ag-door-01-top` | ![](../../assets/ui/pack/icons/p_ag.door-01-top.webp) |
| [ ] | Door II, upper half | door | 1.44 × 1.13 × 0.24 | `rpgpp-ag/rpgpp-ag-door-02-top` | ![](../../assets/ui/pack/icons/p_ag.door-02-top.webp) |
| [ ] | Double Door, left | door | 1.03 × 2.26 × 0.34 | `rpgpp-ag/rpgpp-ag-door-05-left` | ![](../../assets/ui/pack/icons/p_ag.door-05-left.webp) |
| [ ] | Double Door, right | door | 1.02 × 2.26 × 0.34 | `rpgpp-ag/rpgpp-ag-door-05-right` | ![](../../assets/ui/pack/icons/p_ag.door-05-right.webp) |
| [ ] | Gate I, left | door | 2.04 × 3.7 × 0.46 | `rpgpp-ag/rpgpp-ag-door-gate-01-left` | ![](../../assets/ui/pack/icons/p_ag.door-gate-01-left.webp) |
| [ ] | Gate II, left | door | 2.11 × 3.72 × 0.48 | `rpgpp-ag/rpgpp-ag-door-gate-02-left` | ![](../../assets/ui/pack/icons/p_ag.door-gate-02-left.webp) |
| [ ] | Gate III, left | door | 2.08 × 3.72 × 0.44 | `rpgpp-ag/rpgpp-ag-door-gate-03-left` | ![](../../assets/ui/pack/icons/p_ag.door-gate-03-left.webp) |
| [ ] | Gate I, right | door | 2.04 × 3.7 × 0.46 | `rpgpp-ag/rpgpp-ag-door-gate-01-right` | ![](../../assets/ui/pack/icons/p_ag.door-gate-01-right.webp) |
| [ ] | Gate II, right | door | 2.08 × 3.69 × 0.48 | `rpgpp-ag/rpgpp-ag-door-gate-02-right` | ![](../../assets/ui/pack/icons/p_ag.door-gate-02-right.webp) |
| [ ] | Gate III, right | door | 2.08 × 3.72 × 0.44 | `rpgpp-ag/rpgpp-ag-door-gate-03-right` | ![](../../assets/ui/pack/icons/p_ag.door-gate-03-right.webp) |
| [ ] | Small Gate, left | door | 2.43 × 3.72 × 0.48 | `rpgpp-ag/rpgpp-ag-door-gate-small-01-left` | ![](../../assets/ui/pack/icons/p_ag.door-gate-small-01-left.webp) |
| [ ] | Small Gate, right | door | 2.43 × 3.7 × 0.48 | `rpgpp-ag/rpgpp-ag-door-gate-small-01-right` | ![](../../assets/ui/pack/icons/p_ag.door-gate-small-01-right.webp) |
| [ ] | Stone Door Frame I | wall (doorway) | 2 × 3 × 0.86 | `rpgpp-ag/rpgpp-ag-door-frame-07` | ![](../../assets/ui/pack/icons/p_ag.door-frame-07.webp) |
| [ ] | Stone Door Frame II | wall (doorway) | 2 × 3 × 0.8 | `rpgpp-ag/rpgpp-ag-door-frame-08` | ![](../../assets/ui/pack/icons/p_ag.door-frame-08.webp) |
| [ ] | Wooden Door Frame I | wall (doorway) | 2 × 3 × 0.8 | `rpgpp-ag/rpgpp-ag-door-frame-01` | ![](../../assets/ui/pack/icons/p_ag.door-frame-01.webp) |
| [ ] | Wooden Door Frame II | wall (doorway) | 2 × 3 × 0.88 | `rpgpp-ag/rpgpp-ag-door-frame-02` | ![](../../assets/ui/pack/icons/p_ag.door-frame-02.webp) |
| [ ] | Wooden Door Frame III | wall (doorway) | 2.5 × 3 × 0.96 | `rpgpp-ag/rpgpp-ag-door-frame-03` | ![](../../assets/ui/pack/icons/p_ag.door-frame-03.webp) |
| [ ] | Wooden Door Frame IV | wall (doorway) | 2.5 × 3 × 0.92 | `rpgpp-ag/rpgpp-ag-door-frame-04` | ![](../../assets/ui/pack/icons/p_ag.door-frame-04.webp) |
| [ ] | Wooden Door Frame V | wall (doorway) | 3 × 3 × 0.58 | `rpgpp-ag/rpgpp-ag-door-frame-05` | ![](../../assets/ui/pack/icons/p_ag.door-frame-05.webp) |
| [ ] | Wooden Door Frame VI | wall (doorway) | 2.5 × 3 × 0.64 | `rpgpp-ag/rpgpp-ag-door-frame-06` | ![](../../assets/ui/pack/icons/p_ag.door-frame-06.webp) |

### RPGPP · Windows (44)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Roof Window Shutter | trim (on any face) | 1.06 × 0.96 × 2.14 | `rpgpp-ag/rpgpp-ag-roof-01d-half-window-01-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-half-window-01-shutter-a.webp) |
| [ ] | Shingle Roof Window I | trim (on any face) | 0.54 × 2.29 × 2.92 | `rpgpp-ag/rpgpp-ag-roof-01c-half-window-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-half-window-01.webp) |
| [ ] | Shingle Roof Window II | trim (on any face) | 0.54 × 2.29 × 2.92 | `rpgpp-ag/rpgpp-ag-roof-01c-half-window-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-half-window-02.webp) |
| [ ] | Shingle Roof Window III | trim (on any face) | 0.54 × 2.29 × 2.92 | `rpgpp-ag/rpgpp-ag-roof-01c-half-window-03` | ![](../../assets/ui/pack/icons/p_ag.roof-01c-half-window-03.webp) |
| [ ] | Shingle Roof Window IV | trim (on any face) | 1.2 × 1.4 × 2.32 | `rpgpp-ag/rpgpp-ag-roof-01d-half-window-01` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-half-window-01.webp) |
| [ ] | Shingle Roof Window V | trim (on any face) | 1.2 × 1.4 × 2.32 | `rpgpp-ag/rpgpp-ag-roof-01d-half-window-02` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-half-window-02.webp) |
| [ ] | Shingle Roof Window VI | trim (on any face) | 1.2 × 1.4 × 2.32 | `rpgpp-ag/rpgpp-ag-roof-01d-half-window-03` | ![](../../assets/ui/pack/icons/p_ag.roof-01d-half-window-03.webp) |
| [ ] | Shutter I | trim (on any face) | 2.82 × 1.15 × 0.8 | `rpgpp-ag/rpgpp-ag-window-02-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.window-02-shutter-a.webp) |
| [ ] | Shutter II | trim (on any face) | 0.82 × 1.08 × 0.12 | `rpgpp-ag/rpgpp-ag-window-03-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.window-03-shutter-a.webp) |
| [ ] | Shutter III | trim (on any face) | 0.78 × 1.03 × 0.1 | `rpgpp-ag/rpgpp-ag-window-04-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.window-04-shutter-a.webp) |
| [ ] | Shutter IV | trim (on any face) | 0.78 × 1.17 × 0.6 | `rpgpp-ag/rpgpp-ag-window-04-shutter-b` | ![](../../assets/ui/pack/icons/p_ag.window-04-shutter-b.webp) |
| [ ] | Shutter V | trim (on any face) | 0.78 × 1.03 × 0.1 | `rpgpp-ag/rpgpp-ag-window-06-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.window-06-shutter-a.webp) |
| [ ] | Shutter VI | trim (on any face) | 0.84 × 1.28 × 0.12 | `rpgpp-ag/rpgpp-ag-window-07-shutter-a` | ![](../../assets/ui/pack/icons/p_ag.window-07-shutter-a.webp) |
| [ ] | Shutter, left | trim (on any face) | 0.78 × 1.01 × 0.1 | `rpgpp-ag/rpgpp-ag-window-01-shutter-l` | ![](../../assets/ui/pack/icons/p_ag.window-01-shutter-l.webp) |
| [ ] | Shutter, right | trim (on any face) | 0.78 × 1.01 × 0.1 | `rpgpp-ag/rpgpp-ag-window-01-shutter-r` | ![](../../assets/ui/pack/icons/p_ag.window-01-shutter-r.webp) |
| [ ] | Stone Window I | trim (on any face) | 1.22 × 1.46 × 0.78 | `rpgpp-ag/rpgpp-ag-window-06a` | ![](../../assets/ui/pack/icons/p_ag.window-06a.webp) |
| [ ] | Stone Window II | trim (on any face) | 1.22 × 1.46 × 0.78 | `rpgpp-ag/rpgpp-ag-window-06b` | ![](../../assets/ui/pack/icons/p_ag.window-06b.webp) |
| [ ] | Stone Window III | trim (on any face) | 1.22 × 1.46 × 0.78 | `rpgpp-ag/rpgpp-ag-window-06c` | ![](../../assets/ui/pack/icons/p_ag.window-06c.webp) |
| [ ] | Stone Window IV | trim (on any face) | 1.24 × 1.47 × 0.64 | `rpgpp-ag/rpgpp-ag-window-07a` | ![](../../assets/ui/pack/icons/p_ag.window-07a.webp) |
| [ ] | Stone Window V | trim (on any face) | 1.24 × 1.47 × 0.64 | `rpgpp-ag/rpgpp-ag-window-07b` | ![](../../assets/ui/pack/icons/p_ag.window-07b.webp) |
| [ ] | Stone Window VI | trim (on any face) | 1.24 × 1.47 × 0.64 | `rpgpp-ag/rpgpp-ag-window-07c` | ![](../../assets/ui/pack/icons/p_ag.window-07c.webp) |
| [ ] | Thatch Roof Window I | trim (on any face) | 5.24 × 1.65 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-02-end-03-window-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-02-end-03-window-01a.webp) |
| [ ] | Thatch Roof Window II | trim (on any face) | 5.24 × 1.65 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-02-end-03-window-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-02-end-03-window-01b.webp) |
| [ ] | Thatch Roof Window III | trim (on any face) | 3.32 × 1.69 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-02-end-04-window-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-02-end-04-window-01a.webp) |
| [ ] | Thatch Roof Window IV | trim (on any face) | 3.32 × 1.69 × 0.58 | `rpgpp-ag/rpgpp-ag-roof-02-end-04-window-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-02-end-04-window-01b.webp) |
| [ ] | Thatch Roof Window V | trim (on any face) | 0.5 × 1.38 × 2.18 | `rpgpp-ag/rpgpp-ag-roof-02d-half-window-01a` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-half-window-01a.webp) |
| [ ] | Thatch Roof Window VI | trim (on any face) | 0.5 × 1.38 × 2.18 | `rpgpp-ag/rpgpp-ag-roof-02d-half-window-01b` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-half-window-01b.webp) |
| [ ] | Thatch Roof Window VII | trim (on any face) | 0.5 × 1.38 × 2.18 | `rpgpp-ag/rpgpp-ag-roof-02d-half-window-01c` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-half-window-01c.webp) |
| [ ] | Thatch Roof Window VIII | trim (on any face) | 0.5 × 1.38 × 2.18 | `rpgpp-ag/rpgpp-ag-roof-02d-half-window-01d` | ![](../../assets/ui/pack/icons/p_ag.roof-02d-half-window-01d.webp) |
| [ ] | Wooden Window I | trim (on any face) | 2.2 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-01a` | ![](../../assets/ui/pack/icons/p_ag.window-01a.webp) |
| [ ] | Wooden Window II | trim (on any face) | 2.2 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-01b` | ![](../../assets/ui/pack/icons/p_ag.window-01b.webp) |
| [ ] | Wooden Window III | trim (on any face) | 2.2 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-01c` | ![](../../assets/ui/pack/icons/p_ag.window-01c.webp) |
| [ ] | Wooden Window IV | trim (on any face) | 3.1 × 1.35 × 0.52 | `rpgpp-ag/rpgpp-ag-window-02a` | ![](../../assets/ui/pack/icons/p_ag.window-02a.webp) |
| [ ] | Wooden Window V | trim (on any face) | 3.1 × 1.35 × 0.52 | `rpgpp-ag/rpgpp-ag-window-02b` | ![](../../assets/ui/pack/icons/p_ag.window-02b.webp) |
| [ ] | Wooden Window VI | trim (on any face) | 3.1 × 1.35 × 0.52 | `rpgpp-ag/rpgpp-ag-window-02c` | ![](../../assets/ui/pack/icons/p_ag.window-02c.webp) |
| [ ] | Wooden Window VII | trim (on any face) | 1.06 × 1.32 × 0.7 | `rpgpp-ag/rpgpp-ag-window-03a` | ![](../../assets/ui/pack/icons/p_ag.window-03a.webp) |
| [ ] | Wooden Window VIII | trim (on any face) | 1.06 × 1.32 × 0.7 | `rpgpp-ag/rpgpp-ag-window-03b` | ![](../../assets/ui/pack/icons/p_ag.window-03b.webp) |
| [ ] | Wooden Window IX | trim (on any face) | 1.06 × 1.32 × 0.7 | `rpgpp-ag/rpgpp-ag-window-03c` | ![](../../assets/ui/pack/icons/p_ag.window-03c.webp) |
| [ ] | Wooden Window X | trim (on any face) | 0.98 × 1.34 × 0.56 | `rpgpp-ag/rpgpp-ag-window-04a` | ![](../../assets/ui/pack/icons/p_ag.window-04a.webp) |
| [ ] | Wooden Window XI | trim (on any face) | 0.98 × 1.34 × 0.56 | `rpgpp-ag/rpgpp-ag-window-04b` | ![](../../assets/ui/pack/icons/p_ag.window-04b.webp) |
| [ ] | Wooden Window XII | trim (on any face) | 0.98 × 1.34 × 0.56 | `rpgpp-ag/rpgpp-ag-window-04c` | ![](../../assets/ui/pack/icons/p_ag.window-04c.webp) |
| [ ] | Wooden Window XIII | trim (on any face) | 1.38 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-05a` | ![](../../assets/ui/pack/icons/p_ag.window-05a.webp) |
| [ ] | Wooden Window XIV | trim (on any face) | 1.38 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-05b` | ![](../../assets/ui/pack/icons/p_ag.window-05b.webp) |
| [ ] | Wooden Window XV | trim (on any face) | 1.38 × 1.35 × 0.56 | `rpgpp-ag/rpgpp-ag-window-05c` | ![](../../assets/ui/pack/icons/p_ag.window-05c.webp) |

### RPGPP · Stairs (38)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Entrance Steps I | stairs | 2.52 × 1.5 × 2.5 | `rpgpp-ag/rpgpp-ag-stairs-entrance-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-entrance-01.webp) |
| [ ] | Entrance Steps II | stairs | 2.44 × 1.2 × 4 | `rpgpp-ag/rpgpp-ag-stairs-entrance-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-entrance-02.webp) |
| [ ] | Entrance Steps III | stairs | 2.42 × 1.2 × 1.8 | `rpgpp-ag/rpgpp-ag-stairs-entrance-03` | ![](../../assets/ui/pack/icons/p_ag.stairs-entrance-03.webp) |
| [ ] | Entrance Steps IV | stairs | 2.1 × 1.4 × 1.3 | `rpgpp-ag/rpgpp-ag-stairs-entrance-04` | ![](../../assets/ui/pack/icons/p_ag.stairs-entrance-04.webp) |
| [ ] | Ladder 1.7 m | ladder (no climbing) | 0.71 × 1.7 × 0.4 | `rpgpp-ag/rpgpp-ag-ladder-01b` | ![](../../assets/ui/pack/icons/p_ag.ladder-01b.webp) |
| [ ] | Ladder 2 m | ladder (no climbing) | 0.72 × 2 × 1 | `rpgpp-ag/rpgpp-ag-ladder-02` | ![](../../assets/ui/pack/icons/p_ag.ladder-02.webp) |
| [ ] | Ladder 3 m I | ladder (no climbing) | 0.71 × 3 × 0.59 | `rpgpp-ag/rpgpp-ag-ladder-01a` | ![](../../assets/ui/pack/icons/p_ag.ladder-01a.webp) |
| [ ] | Ladder 3 m II | ladder (no climbing) | 0.71 × 3 × 0.59 | `rpgpp-ag/rpgpp-ag-ladder-01c` | ![](../../assets/ui/pack/icons/p_ag.ladder-01c.webp) |
| [ ] | Platform Stairs | stairs | 2.22 × 1 × 1.5 | `rpgpp-ag/rpgpp-ag-stockpile-01-stairs` | ![](../../assets/ui/pack/icons/p_ag.stockpile-01-stairs.webp) |
| [ ] | Rampart Stairs 2 m I | stairs | 2.32 × 2 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-2m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-2m.webp) |
| [ ] | Rampart Stairs 2 m II | stairs | 2.52 × 2.25 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-2m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-2m.webp) |
| [ ] | Rampart Stairs 4 m I | stairs | 2.28 × 4 × 6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-4m.webp) |
| [ ] | Rampart Stairs 4 m II | stairs | 5.1 × 4 × 5 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01b-4m.webp) |
| [ ] | Rampart Stairs 4 m III | stairs | 2.32 × 4 × 8 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01c-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01c-4m.webp) |
| [ ] | Rampart Stairs 4 m IV | stairs | 2.52 × 4 × 6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-4m.webp) |
| [ ] | Rampart Stairs 4 m V | stairs | 5.52 × 4 × 5.5 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02b-4m.webp) |
| [ ] | Rampart Stairs 4 m VI | stairs | 2.66 × 4 × 8.5 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02c-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02c-4m.webp) |
| [ ] | Stairs 3 m | stairs | 2.24 × 3.34 × 5 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-3m.webp) |
| [ ] | Stairs 4 m | stairs | 2.12 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-4m.webp) |
| [ ] | Tower Ladder 4 m | ladder (no climbing) | 0.71 × 4 × 0.59 | `rpgpp-ag/rpgpp-ag-ladder-tower-01-4m` | ![](../../assets/ui/pack/icons/p_ag.ladder-tower-01-4m.webp) |
| [ ] | Turning Stairs 3 m I | stairs | 3.14 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01a-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01a-3m.webp) |
| [ ] | Turning Stairs 3 m II | stairs | 5.92 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01b-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01b-3m.webp) |
| [ ] | Turning Stairs 3 m III | stairs | 4.9 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01c-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01c-3m.webp) |
| [ ] | Turning Stairs 3 m IV | stairs | 6.22 × 3 × 5.5 | `rpgpp-ag/rpgpp-ag-stairs-interior-01d-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01d-3m.webp) |
| [ ] | Turning Stairs 3 m V | stairs | 6.22 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01e-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01e-3m.webp) |
| [ ] | Turning Stairs 3 m VI | stairs | 6.12 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-3m.webp) |
| [ ] | Turning Stairs 3 m VII | stairs | 5.22 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-3m.webp) |
| [ ] | Turning Stairs 3 m VIII | stairs | 6.24 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-3m.webp) |
| [ ] | Turning Stairs 3 m IX | stairs | 6.24 × 3 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-3m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-3m.webp) |
| [ ] | Turning Stairs 4 m I | stairs | 3.14 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01a-4m.webp) |
| [ ] | Turning Stairs 4 m II | stairs | 5.9 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01b-4m.webp) |
| [ ] | Turning Stairs 4 m III | stairs | 4.88 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01c-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01c-4m.webp) |
| [ ] | Turning Stairs 4 m IV | stairs | 6.22 × 4 × 5.5 | `rpgpp-ag/rpgpp-ag-stairs-interior-01d-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01d-4m.webp) |
| [ ] | Turning Stairs 4 m V | stairs | 6.22 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-01e-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01e-4m.webp) |
| [ ] | Turning Stairs 4 m VI | stairs | 6 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-4m.webp) |
| [ ] | Turning Stairs 4 m VII | stairs | 5.22 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-4m.webp) |
| [ ] | Turning Stairs 4 m VIII | stairs | 6.24 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-4m.webp) |
| [ ] | Turning Stairs 4 m IX | stairs | 6.24 × 4 × 6 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-4m` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-4m.webp) |

### RPGPP · Beams (47)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Balcony Beam | beam | 2 × 0.28 × 0.32 | `rpgpp-ag/rpgpp-ag-balcony-01-support-b` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-support-b.webp) |
| [ ] | Balcony Bracket | trim (on any face) | 0.32 × 1.98 × 2.16 | `rpgpp-ag/rpgpp-ag-balcony-01-support-a` | ![](../../assets/ui/pack/icons/p_ag.balcony-01-support-a.webp) |
| [ ] | Corner Post 1 m I | post | 0.63 × 1 × 0.63 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01a-1m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01a-1m.webp) |
| [ ] | Corner Post 1 m II | post | 1.09 × 1 × 1.1 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01b-1m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01b-1m.webp) |
| [ ] | Corner Post 3 m I | post | 0.63 × 3 × 0.64 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01a-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01a-3m.webp) |
| [ ] | Corner Post 3 m II | post | 1.1 × 3 × 1.1 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01b-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01b-3m.webp) |
| [ ] | Corner Post 3 m III | post | 0.62 × 3 × 0.62 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01c-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01c-3m.webp) |
| [ ] | Corner Post 3 m IV | post | 0.95 × 3 × 0.94 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-02-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-02-3m.webp) |
| [ ] | Corner Post 3 m V | post | 0.74 × 3 × 0.76 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-04-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-04-3m.webp) |
| [ ] | Corner Post 4 m I | post | 0.63 × 4 × 0.64 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01a-4m.webp) |
| [ ] | Corner Post 4 m II | post | 1.1 × 4 × 1.1 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01b-4m.webp) |
| [ ] | Corner Post 4 m III | post | 0.62 × 4 × 0.62 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-01c-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-01c-4m.webp) |
| [ ] | Corner Post 4 m IV | post | 0.95 × 4 × 0.94 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-02a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-02a-4m.webp) |
| [ ] | Corner Post 4 m V | post | 0.74 × 4 × 0.76 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-04-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-04-4m.webp) |
| [ ] | Gatehouse Trestle I | on posts | 5 × 3.87 × 4.5 | `rpgpp-ag/rpgpp-ag-gate-balcony-03-support-01` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-03-support-01.webp) |
| [ ] | Gatehouse Trestle II | on posts | 4.5 × 3.89 × 2.5 | `rpgpp-ag/rpgpp-ag-gate-balcony-support-01` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-support-01.webp) |
| [ ] | Gatehouse Trestle III | on posts | 4.5 × 2 × 2 | `rpgpp-ag/rpgpp-ag-gate-balcony-support-02` | ![](../../assets/ui/pack/icons/p_ag.gate-balcony-support-02.webp) |
| [ ] | Post 3 m I | post | 0.44 × 3 × 0.46 | `rpgpp-ag/rpgpp-ag-support-beam-int-01a-3m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01a-3m.webp) |
| [ ] | Post 3 m II | post | 0.44 × 3 × 1.79 | `rpgpp-ag/rpgpp-ag-support-beam-int-01b-3m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01b-3m.webp) |
| [ ] | Post 3 m III | post | 0.44 × 3 × 3.12 | `rpgpp-ag/rpgpp-ag-support-beam-int-01c-3m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01c-3m.webp) |
| [ ] | Post 4 m I | post | 0.44 × 4 × 0.46 | `rpgpp-ag/rpgpp-ag-support-beam-int-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01a-4m.webp) |
| [ ] | Post 4 m II | post | 0.44 × 4 × 1.79 | `rpgpp-ag/rpgpp-ag-support-beam-int-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01b-4m.webp) |
| [ ] | Post 4 m III | post | 0.44 × 4 × 3.12 | `rpgpp-ag/rpgpp-ag-support-beam-int-01c-4m` | ![](../../assets/ui/pack/icons/p_ag.support-beam-int-01c-4m.webp) |
| [ ] | Rampart Trestle 2×4 I | on posts | 4 × 1.9 × 2 | `rpgpp-ag/rpgpp-ag-wall-platform-01-2x4-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01-2x4-support-01a.webp) |
| [ ] | Rampart Trestle 2×4 II | on posts | 7 × 1.8 × 7 | `rpgpp-ag/rpgpp-ag-wall-platform-02-2x4-corner-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-2x4-corner-support-01a.webp) |
| [ ] | Rampart Trestle 2×4 III | on posts | 5 × 1.8 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-02-2x4-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-2x4-support-01a.webp) |
| [ ] | Rampart Trestle 2×4 IV | on posts | 4 × 1.8 × 2.5 | `rpgpp-ag/rpgpp-ag-wall-platform-02-2x4-support-01b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-2x4-support-01b.webp) |
| [ ] | Rampart Trestle 4 m I | on posts | 2.5 × 3.9 × 2 | `rpgpp-ag/rpgpp-ag-wall-platform-03-support-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-support-01a-4m.webp) |
| [ ] | Rampart Trestle 4 m II | on posts | 3 × 3.9 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-03-support-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-support-01b-4m.webp) |
| [ ] | Rampart Trestle 4×4 I | on posts | 4 × 3.9 × 2 | `rpgpp-ag/rpgpp-ag-wall-platform-01-4x4-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01-4x4-support-01a.webp) |
| [ ] | Rampart Trestle 4×4 II | on posts | 7 × 3.87 × 7 | `rpgpp-ag/rpgpp-ag-wall-platform-02-4x4-corner-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-4x4-corner-support-01a.webp) |
| [ ] | Rampart Trestle 4×4 III | on posts | 5 × 3.87 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-02-4x4-support-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-4x4-support-01a.webp) |
| [ ] | Rampart Trestle 4×4 IV | on posts | 5 × 3.87 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-02-4x4-support-01b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-4x4-support-01b.webp) |
| [ ] | Rampart Trestle 6 m I | on posts | 2.5 × 5.9 × 2 | `rpgpp-ag/rpgpp-ag-wall-platform-03-support-01a-6m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-support-01a-6m.webp) |
| [ ] | Rampart Trestle 6 m II | on posts | 3 × 5.9 × 3 | `rpgpp-ag/rpgpp-ag-wall-platform-03-support-01b-6m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-support-01b-6m.webp) |
| [ ] | Sill Beam I | beam | 3 × 0.2 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-connector-bottom-01a-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-bottom-01a-3m.webp) |
| [ ] | Sill Beam II | beam | 3 × 0.2 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-connector-bottom-01b-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-bottom-01b-3m.webp) |
| [ ] | Sill Corner I | trim (on any face) | 0.72 × 0.3 × 0.72 | `rpgpp-ag/rpgpp-ag-wall-connector-bottom-corner-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-bottom-corner-01a.webp) |
| [ ] | Sill Corner II | trim (on any face) | 1.3 × 0.3 × 1.3 | `rpgpp-ag/rpgpp-ag-wall-connector-bottom-corner-01b` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-bottom-corner-01b.webp) |
| [ ] | Stone Corner Post 3 m I | post | 0.56 × 3 × 0.63 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-03a-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-03a-3m.webp) |
| [ ] | Stone Corner Post 3 m II | post | 0.56 × 3 × 0.63 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-03b-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-03b-3m.webp) |
| [ ] | Stone Corner Post 4 m I | post | 0.58 × 4 × 0.63 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-03a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-03a-4m.webp) |
| [ ] | Stone Corner Post 4 m II | post | 0.57 × 4 × 0.63 | `rpgpp-ag/rpgpp-ag-wall-connector-corner-03b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-corner-03b-4m.webp) |
| [ ] | Tower Trestle I | on posts | 5.5 × 3.87 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-support-01a` | ![](../../assets/ui/pack/icons/p_ag.tower-01-support-01a.webp) |
| [ ] | Tower Trestle II | on posts | 5.5 × 3.87 × 5 | `rpgpp-ag/rpgpp-ag-tower-01-support-01b` | ![](../../assets/ui/pack/icons/p_ag.tower-01-support-01b.webp) |
| [ ] | Wall Post 3 m | post | 0.34 × 3 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-connector-between-01-3m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-between-01-3m.webp) |
| [ ] | Wall Post 4 m | post | 0.29 × 4 × 0.55 | `rpgpp-ag/rpgpp-ag-wall-connector-between-01-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-connector-between-01-4m.webp) |

### RPGPP · Fences (26)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Fence 3 m I | fence | 3 × 1.48 × 0.61 | `rpgpp-ag/rpgpp-ag-fence-01a-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-01a-2m.webp) |
| [ ] | Fence 3 m II | fence | 3 × 1.48 × 0.61 | `rpgpp-ag/rpgpp-ag-fence-01b-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-01b-2m.webp) |
| [ ] | Fence 4½ m I | fence | 4.5 × 1.74 × 0.59 | `rpgpp-ag/rpgpp-ag-fence-02a-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-02a-2m.webp) |
| [ ] | Fence 4½ m II | fence | 4.5 × 1.54 × 0.58 | `rpgpp-ag/rpgpp-ag-fence-02b-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-02b-2m.webp) |
| [ ] | Fence 4½ m III | fence | 4.5 × 1.74 × 0.59 | `rpgpp-ag/rpgpp-ag-fence-02c-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-02c-2m.webp) |
| [ ] | Fence 4½ m IV | fence | 4.5 × 1.54 × 0.58 | `rpgpp-ag/rpgpp-ag-fence-02d-2m` | ![](../../assets/ui/pack/icons/p_ag.fence-02d-2m.webp) |
| [ ] | Fence Corner I | trim (on any face) | 2.78 × 1.48 × 2.9 | `rpgpp-ag/rpgpp-ag-fence-01-2x2m-corner` | ![](../../assets/ui/pack/icons/p_ag.fence-01-2x2m-corner.webp) |
| [ ] | Fence Corner II | trim (on any face) | 4.4 × 1.74 × 4.22 | `rpgpp-ag/rpgpp-ag-fence-02a-2x2m-corner` | ![](../../assets/ui/pack/icons/p_ag.fence-02a-2x2m-corner.webp) |
| [ ] | Fence Corner III | trim (on any face) | 4.4 × 1.76 × 4.22 | `rpgpp-ag/rpgpp-ag-fence-02b-2x2m-corner` | ![](../../assets/ui/pack/icons/p_ag.fence-02b-2x2m-corner.webp) |
| [ ] | Fence Gate I | wall (doorway) | 7 × 5 × 4.36 | `rpgpp-ag/rpgpp-ag-gate-small-01` | ![](../../assets/ui/pack/icons/p_ag.gate-small-01.webp) |
| [ ] | Fence Gate II | wall (doorway) | 6.5 × 5.5 × 1.78 | `rpgpp-ag/rpgpp-ag-gate-small-02` | ![](../../assets/ui/pack/icons/p_ag.gate-small-02.webp) |
| [ ] | Fence Gate III | wall (doorway) | 7.5 × 5 × 1.1 | `rpgpp-ag/rpgpp-ag-gate-small-03` | ![](../../assets/ui/pack/icons/p_ag.gate-small-03.webp) |
| [ ] | Stockade 2×4 I | fence | 2 × 4.72 × 0.79 | `rpgpp-ag/rpgpp-ag-stockade-01a-2x4` | ![](../../assets/ui/pack/icons/p_ag.stockade-01a-2x4.webp) |
| [ ] | Stockade 2×4 II | fence | 2 × 4.52 × 0.8 | `rpgpp-ag/rpgpp-ag-stockade-01b-2x4` | ![](../../assets/ui/pack/icons/p_ag.stockade-01b-2x4.webp) |
| [ ] | Stockade 2×4 III | fence | 2 × 4.32 × 1 | `rpgpp-ag/rpgpp-ag-stockade-01c-2x4` | ![](../../assets/ui/pack/icons/p_ag.stockade-01c-2x4.webp) |
| [ ] | Stockade 2×6 I | fence | 2 × 6.92 × 0.79 | `rpgpp-ag/rpgpp-ag-stockade-01a-2x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01a-2x6.webp) |
| [ ] | Stockade 2×6 II | fence | 2 × 6.72 × 0.8 | `rpgpp-ag/rpgpp-ag-stockade-01b-2x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01b-2x6.webp) |
| [ ] | Stockade 2×6 III | fence | 2 × 6.52 × 1 | `rpgpp-ag/rpgpp-ag-stockade-01c-2x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01c-2x6.webp) |
| [ ] | Stockade 2×6, corner | post | 2.74 × 6.92 × 2.76 | `rpgpp-ag/rpgpp-ag-stockade-01a-2x6-corner` | ![](../../assets/ui/pack/icons/p_ag.stockade-01a-2x6-corner.webp) |
| [ ] | Stockade 4×4 | fence | 4 × 4.72 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01d-4x4` | ![](../../assets/ui/pack/icons/p_ag.stockade-01d-4x4.webp) |
| [ ] | Stockade 4×5.3 | fence | 4 × 5.32 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01h-4x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01h-4x6.webp) |
| [ ] | Stockade 4×6 I | fence | 4 × 6.72 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01d-4x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01d-4x6.webp) |
| [ ] | Stockade 4×6 II | fence | 4 × 6.92 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01e-4x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01e-4x6.webp) |
| [ ] | Stockade 4×6 III | fence | 4 × 6.92 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01f-4x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01f-4x6.webp) |
| [ ] | Stockade 4×6 IV | fence | 4 × 6.92 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-01g-4x6` | ![](../../assets/ui/pack/icons/p_ag.stockade-01g-4x6.webp) |
| [ ] | Stockade 4×6.7, end | fence | 4 × 6.72 × 0.84 | `rpgpp-ag/rpgpp-ag-stockade-end-01a` | ![](../../assets/ui/pack/icons/p_ag.stockade-end-01a.webp) |

### RPGPP · Trims (60)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Fence Corner II (same model) | trim (on any face) | 4.4 × 1.74 × 4.22 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-01-corner` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-01-corner.webp) |
| [ ] | Fence Corner III (same model) | trim (on any face) | 4.4 × 1.76 × 4.22 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-02-corner` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-02-corner.webp) |
| [ ] | Rampart Rail I | trim (on any face) | 2.48 × 1.03 × 2.38 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-01a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-01a.webp) |
| [ ] | Rampart Rail II | trim (on any face) | 2.48 × 0.91 × 2.24 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-01b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-01b.webp) |
| [ ] | Rampart Rail III | trim (on any face) | 2.48 × 1.03 × 2.38 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-01c` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-01c.webp) |
| [ ] | Rampart Rail IV | trim (on any face) | 2.8 × 1.48 × 3.04 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-02a` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-02a.webp) |
| [ ] | Rampart Rail V | trim (on any face) | 2.8 × 1.48 × 3.04 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-02b` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-02b.webp) |
| [ ] | Rampart Rail VI | trim (on any face) | 2.78 × 1.48 × 2.9 | `rpgpp-ag/rpgpp-ag-wall-platform-03-handrail-02c` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-03-handrail-02c.webp) |
| [ ] | Rampart Rail 4 m I | trim (on any face) | 3.9 × 0.89 × 0.16 | `rpgpp-ag/rpgpp-ag-wall-platform-01-handrail-01-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01-handrail-01-4m.webp) |
| [ ] | Rampart Rail 4 m II | trim (on any face) | 3.62 × 1.48 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-01-handrail-02-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-01-handrail-02-4m.webp) |
| [ ] | Rampart Rail 4 m III | trim (on any face) | 4.4 × 1.74 × 0.58 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-01a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-01a-4m.webp) |
| [ ] | Rampart Rail 4 m IV | trim (on any face) | 4.4 × 1.54 × 0.58 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-01b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-01b-4m.webp) |
| [ ] | Rampart Rail 4 m V | trim (on any face) | 4.4 × 1.74 × 0.58 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-02a-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-02a-4m.webp) |
| [ ] | Rampart Rail 4 m VI | trim (on any face) | 4.4 × 1.54 × 0.58 | `rpgpp-ag/rpgpp-ag-wall-platform-02-handrail-02b-4m` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-02-handrail-02b-4m.webp) |
| [ ] | Rampart Stair Rail 2 m I | trim (on any face) | 2.66 × 2.36 × 0.16 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-2m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-2m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 2 m II | trim (on any face) | 2.84 × 2.83 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-2m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-2m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 2 m III | trim (on any face) | 3.22 × 3.28 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-2m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-2m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 2 m IV | trim (on any face) | 3.22 × 3.28 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-2m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-2m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m I | trim (on any face) | 6.02 × 4.63 × 0.16 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m II | trim (on any face) | 5.6 × 4.73 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01a-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01a-4m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m III | trim (on any face) | 3.18 × 4.66 × 3.32 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01b-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01b-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m IV | trim (on any face) | 3.4 × 5.14 × 3.48 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01b-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01b-4m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m V | trim (on any face) | 8.12 × 4.66 × 0.2 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01c-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01c-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m VI | trim (on any face) | 7.84 × 4.85 × 0.68 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-01c-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-01c-4m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m VII | trim (on any face) | 6.22 × 5.28 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m VIII | trim (on any face) | 6.22 × 5.28 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02a-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02a-4m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m IX | trim (on any face) | 3.22 × 5.32 × 3.36 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02b-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02b-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m X | trim (on any face) | 3.22 × 5.32 × 3.36 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02b-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02b-4m-handrail-02.webp) |
| [ ] | Rampart Stair Rail 4 m XI | trim (on any face) | 8.36 × 5.26 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02c-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02c-4m-handrail-01.webp) |
| [ ] | Rampart Stair Rail 4 m XII | trim (on any face) | 8.36 × 5.26 × 0.6 | `rpgpp-ag/rpgpp-ag-wall-platform-stairs-02c-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.wall-platform-stairs-02c-4m-handrail-02.webp) |
| [ ] | Stair Rail 3 m I | trim (on any face) | 6.34 × 3.84 × 3.18 | `rpgpp-ag/rpgpp-ag-stairs-interior-01a-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01a-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m II | trim (on any face) | 4.32 × 3.66 × 4.24 | `rpgpp-ag/rpgpp-ag-stairs-interior-01b-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01b-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m III | trim (on any face) | 3.36 × 3.87 × 4.2 | `rpgpp-ag/rpgpp-ag-stairs-interior-01c-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01c-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m IV | trim (on any face) | 4.28 × 3.87 × 2.38 | `rpgpp-ag/rpgpp-ag-stairs-interior-01d-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01d-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m V | trim (on any face) | 4.3 × 3.67 × 4.22 | `rpgpp-ag/rpgpp-ag-stairs-interior-01e-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01e-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m VI | trim (on any face) | 6.64 × 4.48 × 3.38 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m VII | trim (on any face) | 6.64 × 4.51 × 3.38 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-3m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-3m-handrail-02.webp) |
| [ ] | Stair Rail 3 m VIII | trim (on any face) | 4.4 × 4.42 × 4.52 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m IX | trim (on any face) | 4.4 × 4.42 × 4.52 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-3m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-3m-handrail-02.webp) |
| [ ] | Stair Rail 3 m X | trim (on any face) | 3.36 × 4.42 × 4.46 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m XI | trim (on any face) | 3.36 × 4.42 × 4.46 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-3m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-3m-handrail-02.webp) |
| [ ] | Stair Rail 3 m XII | trim (on any face) | 4.48 × 4.4 × 4.4 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m XIII | trim (on any face) | 4.52 × 4.41 × 4.4 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-3m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-3m-handrail-02.webp) |
| [ ] | Stair Rail 3 m XIV | trim (on any face) | 4.48 × 4.4 × 2.34 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-3m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-3m-handrail-01.webp) |
| [ ] | Stair Rail 3 m XV | trim (on any face) | 4.52 × 4.41 × 2.34 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-3m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-3m-handrail-02.webp) |
| [ ] | Stair Rail 4 m I | trim (on any face) | 6.34 × 4.86 × 3.18 | `rpgpp-ag/rpgpp-ag-stairs-interior-01a-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01a-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m II | trim (on any face) | 4.22 × 4.74 × 4.24 | `rpgpp-ag/rpgpp-ag-stairs-interior-01b-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01b-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m III | trim (on any face) | 3.36 × 4.87 × 4.2 | `rpgpp-ag/rpgpp-ag-stairs-interior-01c-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01c-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m IV | trim (on any face) | 4.22 × 4.74 × 2.3 | `rpgpp-ag/rpgpp-ag-stairs-interior-01d-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01d-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m V | trim (on any face) | 4.3 × 4.74 × 4.12 | `rpgpp-ag/rpgpp-ag-stairs-interior-01e-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-01e-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m VI | trim (on any face) | 6.64 × 5.42 × 3.38 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m VII | trim (on any face) | 6.64 × 5.42 × 3.38 | `rpgpp-ag/rpgpp-ag-stairs-interior-02a-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02a-4m-handrail-02.webp) |
| [ ] | Stair Rail 4 m VIII | trim (on any face) | 4.4 × 5.46 × 4.52 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m IX | trim (on any face) | 4.4 × 5.46 × 4.52 | `rpgpp-ag/rpgpp-ag-stairs-interior-02b-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02b-4m-handrail-02.webp) |
| [ ] | Stair Rail 4 m X | trim (on any face) | 3.36 × 5.32 × 4.46 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m XI | trim (on any face) | 3.36 × 5.32 × 4.46 | `rpgpp-ag/rpgpp-ag-stairs-interior-02c-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02c-4m-handrail-02.webp) |
| [ ] | Stair Rail 4 m XII | trim (on any face) | 4.52 × 5.44 × 4.4 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m XIII | trim (on any face) | 4.52 × 5.38 × 4.4 | `rpgpp-ag/rpgpp-ag-stairs-interior-02d-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02d-4m-handrail-02.webp) |
| [ ] | Stair Rail 4 m XIV | trim (on any face) | 4.46 × 5.26 × 2.34 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-4m-handrail-01` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-4m-handrail-01.webp) |
| [ ] | Stair Rail 4 m XV | trim (on any face) | 4.46 × 5.22 × 2.34 | `rpgpp-ag/rpgpp-ag-stairs-interior-02e-4m-handrail-02` | ![](../../assets/ui/pack/icons/p_ag.stairs-interior-02e-4m-handrail-02.webp) |

## Vikings (72)

### Vikings · Floors (8)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Dock 01 | on posts | 5 × 4.43 × 6 | `polygonvikings/sm-prop-dock-01` | ![](../../assets/ui/pack/icons/p_vk.dock-01.webp) |
| [ ] | Dock 01 (snow) | on posts | 5 × 4.49 × 6 | `polygonvikings/sm-prop-dock-01-snow` | ![](../../assets/ui/pack/icons/p_vk.dock-01-snow.webp) |
| [ ] | Dock 02 | on posts | 5 × 4.43 × 6 | `polygonvikings/sm-prop-dock-02` | ![](../../assets/ui/pack/icons/p_vk.dock-02.webp) |
| [ ] | Dock 02 (snow) | on posts | 5 × 4.48 × 6 | `polygonvikings/sm-prop-dock-02-snow` | ![](../../assets/ui/pack/icons/p_vk.dock-02-snow.webp) |
| [ ] | Dock 03 | floor | 4 × 0.28 × 4 | `polygonvikings/sm-prop-dock-03` | ![](../../assets/ui/pack/icons/p_vk.dock-03.webp) |
| [ ] | Dock 03 (snow) | floor | 4 × 0.33 × 4 | `polygonvikings/sm-prop-dock-03-snow` | ![](../../assets/ui/pack/icons/p_vk.dock-03-snow.webp) |
| [ ] | Fence Platform 01 | on posts | 3 × 2.3 × 5.5 | `polygonvikings/sm-prop-fence-platform-01` | ![](../../assets/ui/pack/icons/p_vk.fence-platform-01.webp) |
| [ ] | Fence Platform 01 (snow) | on posts | 3 × 2.35 × 5.5 | `polygonvikings/sm-prop-fence-platform-01-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-platform-01-snow.webp) |

### Vikings · Roofs (8)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Roof 01 | ridge (both slopes) | 6 × 3.08 × 6 | `polygonvikings/sm-bld-roof-01` | ![](../../assets/ui/pack/icons/p_vk.roof-01.webp) |
| [ ] | Roof 01 (snow) | ridge (both slopes) | 6 × 3.15 × 6 | `polygonvikings/sm-bld-roof-01-snow` | ![](../../assets/ui/pack/icons/p_vk.roof-01-snow.webp) |
| [ ] | Roof 02 | ridge (both slopes) | 9 × 5.19 × 6 | `polygonvikings/sm-bld-roof-02` | ![](../../assets/ui/pack/icons/p_vk.roof-02.webp) |
| [ ] | Roof 02 (snow) | ridge (both slopes) | 9 × 5.26 × 6 | `polygonvikings/sm-bld-roof-02-snow` | ![](../../assets/ui/pack/icons/p_vk.roof-02-snow.webp) |
| [ ] | Roof Long 01 | ridge (both slopes) | 9 × 3.08 × 6 | `polygonvikings/sm-bld-roof-long-01` | ![](../../assets/ui/pack/icons/p_vk.roof-long-01.webp) |
| [ ] | Roof Long 01 (snow) | ridge (both slopes) | 9 × 3.16 × 6 | `polygonvikings/sm-bld-roof-long-01-snow` | ![](../../assets/ui/pack/icons/p_vk.roof-long-01-snow.webp) |
| [ ] | Stall Cover 01 | on posts | 4 × 3.48 × 2.5 | `polygonvikings/sm-bld-stall-cover-01` | ![](../../assets/ui/pack/icons/p_vk.stall-cover-01.webp) |
| [ ] | Stall Cover 01 (snow) | on posts | 4 × 3.51 × 3 | `polygonvikings/sm-bld-stall-cover-01-snow` | ![](../../assets/ui/pack/icons/p_vk.stall-cover-01-snow.webp) |

### Vikings · Doors (4)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Archway 01 | wall (doorway) | 4 × 3 × 0.36 | `polygonvikings/sm-prop-archway-01` | ![](../../assets/ui/pack/icons/p_vk.archway-01.webp) |
| [ ] | Archway 01 (snow) | wall (doorway) | 4 × 3 × 0.44 | `polygonvikings/sm-prop-archway-01-snow` | ![](../../assets/ui/pack/icons/p_vk.archway-01-snow.webp) |
| [ ] | Door 01 | door | 2.3 × 2.38 × 0.46 | `polygonvikings/sm-bld-door-01` | ![](../../assets/ui/pack/icons/p_vk.door-01.webp) |
| [ ] | Door 01 (snow) | door | 2.3 × 2.38 × 0.48 | `polygonvikings/sm-bld-door-01-snow` | ![](../../assets/ui/pack/icons/p_vk.door-01-snow.webp) |

### Vikings · Windows (4)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Roof Window 01 | trim (on any face) | 3.64 × 2.8 × 4.98 | `polygonvikings/sm-bld-roof-window-01` | ![](../../assets/ui/pack/icons/p_vk.roof-window-01.webp) |
| [ ] | Roof Window 01 (snow) | trim (on any face) | 3.7 × 2.85 × 5 | `polygonvikings/sm-bld-roof-window-01-snow` | ![](../../assets/ui/pack/icons/p_vk.roof-window-01-snow.webp) |
| [ ] | Window 01 | trim (on any face) | 1.32 × 1.12 × 0.58 | `polygonvikings/sm-bld-window-01` | ![](../../assets/ui/pack/icons/p_vk.window-01.webp) |
| [ ] | Window 01 (snow) | trim (on any face) | 1.32 × 1.15 × 0.58 | `polygonvikings/sm-bld-window-01-snow` | ![](../../assets/ui/pack/icons/p_vk.window-01-snow.webp) |

### Vikings · Stairs (4)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Ladder 01 | ladder (no climbing) | 1.14 × 5 × 0.56 | `polygonvikings/sm-prop-ladder-01` | ![](../../assets/ui/pack/icons/p_vk.ladder-01.webp) |
| [ ] | Ladder 01 (snow) | ladder (no climbing) | 1.14 × 5 × 0.56 | `polygonvikings/sm-prop-ladder-01-snow` | ![](../../assets/ui/pack/icons/p_vk.ladder-01-snow.webp) |
| [ ] | Ladder 02 | ladder (no climbing) | 0.98 × 3 × 0.48 | `polygonvikings/sm-prop-ladder-02` | ![](../../assets/ui/pack/icons/p_vk.ladder-02.webp) |
| [ ] | Ladder 02 (snow) | ladder (no climbing) | 0.98 × 3 × 0.48 | `polygonvikings/sm-prop-ladder-02-snow` | ![](../../assets/ui/pack/icons/p_vk.ladder-02-snow.webp) |

### Vikings · Beams (12)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Dock Pole 01 | post | 0.6 × 4.5 × 0.57 | `polygonvikings/sm-prop-dock-pole-01` | ![](../../assets/ui/pack/icons/p_vk.dock-pole-01.webp) |
| [ ] | Dock Pole 01 (snow) | post | 0.62 × 4.5 × 0.6 | `polygonvikings/sm-prop-dock-pole-01-snow` | ![](../../assets/ui/pack/icons/p_vk.dock-pole-01-snow.webp) |
| [ ] | Dock Pole 02 | post | 0.7 × 4.5 × 0.7 | `polygonvikings/sm-prop-dock-pole-02` | ![](../../assets/ui/pack/icons/p_vk.dock-pole-02.webp) |
| [ ] | Dock Pole 02 (snow) | post | 0.74 × 4.5 × 0.74 | `polygonvikings/sm-prop-dock-pole-02-snow` | ![](../../assets/ui/pack/icons/p_vk.dock-pole-02-snow.webp) |
| [ ] | Fence Wood Pole 01 | post | 0.82 × 3.5 × 0.74 | `polygonvikings/sm-prop-fence-wood-pole-01` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-01.webp) |
| [ ] | Fence Wood Pole 01 (snow) | post | 0.82 × 3.5 × 0.74 | `polygonvikings/sm-prop-fence-wood-pole-01-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-01-snow.webp) |
| [ ] | Fence Wood Pole 02 | post | 0.42 × 4 × 0.48 | `polygonvikings/sm-prop-fence-wood-pole-02` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-02.webp) |
| [ ] | Fence Wood Pole 02 (snow) | post | 0.45 × 4 × 0.5 | `polygonvikings/sm-prop-fence-wood-pole-02-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-02-snow.webp) |
| [ ] | Fence Wood Pole 03 | post | 0.56 × 3.5 × 0.66 | `polygonvikings/sm-prop-fence-wood-pole-03` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-03.webp) |
| [ ] | Fence Wood Pole 03 (snow) | post | 0.6 × 3.5 × 0.69 | `polygonvikings/sm-prop-fence-wood-pole-03-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-03-snow.webp) |
| [ ] | Fence Wood Pole 04 | post | 0.82 × 4.5 × 0.84 | `polygonvikings/sm-prop-fence-wood-pole-04` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-04.webp) |
| [ ] | Fence Wood Pole 04 (snow) | post | 0.82 × 4.5 × 0.84 | `polygonvikings/sm-prop-fence-wood-pole-04-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-pole-04-snow.webp) |

### Vikings · Fences (12)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Fence Stick 01 | fence | 4 × 1.18 × 0.27 | `polygonvikings/sm-prop-fence-stick-01` | ![](../../assets/ui/pack/icons/p_vk.fence-stick-01.webp) |
| [ ] | Fence Stick 01 (snow) | fence | 4 × 1.21 × 0.27 | `polygonvikings/sm-prop-fence-stick-01-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-stick-01-snow.webp) |
| [ ] | Fence Wood 01 | fence | 2.5 × 1.69 × 0.28 | `polygonvikings/sm-prop-fence-wood-01` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-01.webp) |
| [ ] | Fence Wood 01 (snow) | fence | 2.5 × 1.72 × 0.28 | `polygonvikings/sm-prop-fence-wood-01-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-01-snow.webp) |
| [ ] | Fence Wood 02 | fence | 2.5 × 1.67 × 0.28 | `polygonvikings/sm-prop-fence-wood-02` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-02.webp) |
| [ ] | Fence Wood 02 (snow) | fence | 2.5 × 1.71 × 0.29 | `polygonvikings/sm-prop-fence-wood-02-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-02-snow.webp) |
| [ ] | Fence Wood 03 | fence | 2 × 1.69 × 0.28 | `polygonvikings/sm-prop-fence-wood-03` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-03.webp) |
| [ ] | Fence Wood 03 (snow) | fence | 2 × 1.72 × 0.28 | `polygonvikings/sm-prop-fence-wood-03-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-03-snow.webp) |
| [ ] | Fence Wood Large 01 | fence | 4.5 × 3.61 × 0.76 | `polygonvikings/sm-prop-fence-wood-large-01` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-large-01.webp) |
| [ ] | Fence Wood Large 01 (snow) | fence | 4.5 × 3.67 × 0.76 | `polygonvikings/sm-prop-fence-wood-large-01-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-large-01-snow.webp) |
| [ ] | Fence Wood Large 02 | fence | 2 × 3.54 × 0.66 | `polygonvikings/sm-prop-fence-wood-large-02` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-large-02.webp) |
| [ ] | Fence Wood Large 02 (snow) | fence | 2 × 3.6 × 0.69 | `polygonvikings/sm-prop-fence-wood-large-02-snow` | ![](../../assets/ui/pack/icons/p_vk.fence-wood-large-02-snow.webp) |

### Vikings · Big (20)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Base 01 | block | 6 × 2.38 × 6 | `polygonvikings/sm-bld-base-01` | ![](../../assets/ui/pack/icons/p_vk.base-01.webp) |
| [ ] | Base 01 (snow) | block | 6 × 2.45 × 6 | `polygonvikings/sm-bld-base-01-snow` | ![](../../assets/ui/pack/icons/p_vk.base-01-snow.webp) |
| [ ] | Base 02 | block | 6 × 2.28 × 5.3 | `polygonvikings/sm-bld-base-02` | ![](../../assets/ui/pack/icons/p_vk.base-02.webp) |
| [ ] | Base 02 (snow) | block | 6 × 2.33 × 5.3 | `polygonvikings/sm-bld-base-02-snow` | ![](../../assets/ui/pack/icons/p_vk.base-02-snow.webp) |
| [ ] | Base Door 01 | block | 6 × 2.49 × 6 | `polygonvikings/sm-bld-base-door-01` | ![](../../assets/ui/pack/icons/p_vk.base-door-01.webp) |
| [ ] | Base Door 01 (snow) | block | 6 × 2.6 × 6 | `polygonvikings/sm-bld-base-door-01-snow` | ![](../../assets/ui/pack/icons/p_vk.base-door-01-snow.webp) |
| [ ] | Base Door 02 | block | 6 × 2.26 × 5.4 | `polygonvikings/sm-bld-base-door-02` | ![](../../assets/ui/pack/icons/p_vk.base-door-02.webp) |
| [ ] | Base Door 02 (snow) | block | 6 × 2.33 × 5.4 | `polygonvikings/sm-bld-base-door-02-snow` | ![](../../assets/ui/pack/icons/p_vk.base-door-02-snow.webp) |
| [ ] | Base Long 01 | block | 6 × 2.38 × 9 | `polygonvikings/sm-bld-base-long-01` | ![](../../assets/ui/pack/icons/p_vk.base-long-01.webp) |
| [ ] | Base Long 01 (snow) | block | 6 × 2.45 × 9 | `polygonvikings/sm-bld-base-long-01-snow` | ![](../../assets/ui/pack/icons/p_vk.base-long-01-snow.webp) |
| [ ] | Base Long 02 | block | 6 × 2.28 × 7.5 | `polygonvikings/sm-bld-base-long-02` | ![](../../assets/ui/pack/icons/p_vk.base-long-02.webp) |
| [ ] | Base Long 02 (snow) | block | 6 × 2.32 × 7.5 | `polygonvikings/sm-bld-base-long-02-snow` | ![](../../assets/ui/pack/icons/p_vk.base-long-02-snow.webp) |
| [ ] | Base Long Door 01 | block | 6 × 2.49 × 9 | `polygonvikings/sm-bld-base-long-door-01` | ![](../../assets/ui/pack/icons/p_vk.base-long-door-01.webp) |
| [ ] | Base Long Door 01 (snow) | block | 6 × 2.6 × 9 | `polygonvikings/sm-bld-base-long-door-01-snow` | ![](../../assets/ui/pack/icons/p_vk.base-long-door-01-snow.webp) |
| [ ] | Base Long Door 02 | block | 6 × 2.26 × 7.5 | `polygonvikings/sm-bld-base-long-door-02` | ![](../../assets/ui/pack/icons/p_vk.base-long-door-02.webp) |
| [ ] | Base Long Door 02 (snow) | block | 6 × 2.31 × 7.5 | `polygonvikings/sm-bld-base-long-door-02-snow` | ![](../../assets/ui/pack/icons/p_vk.base-long-door-02-snow.webp) |
| [ ] | Guard Tower 01 | block | 4.5 × 8 × 4.5 | `polygonvikings/sm-bld-guard-tower-01` | ![](../../assets/ui/pack/icons/p_vk.guard-tower-01.webp) |
| [ ] | Guard Tower 01 (snow) | block | 4.5 × 8.02 × 4.5 | `polygonvikings/sm-bld-guard-tower-01-snow` | ![](../../assets/ui/pack/icons/p_vk.guard-tower-01-snow.webp) |
| [ ] | Tower 01 | block | 3.5 × 5.65 × 4 | `polygonvikings/sm-bld-tower-01` | ![](../../assets/ui/pack/icons/p_vk.tower-01.webp) |
| [ ] | Tower 01 (snow) | block | 3.5 × 5.69 × 4 | `polygonvikings/sm-bld-tower-01-snow` | ![](../../assets/ui/pack/icons/p_vk.tower-01-snow.webp) |

## Empire (250)

### Empire · Walls (50)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Base Wall 01 | wall | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-base-wall-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-01.webp) |
| [ ] | Base Wall Circle 01 | wall (doorway) | 3 × 3 × 0.42 | `polygonancientempire/sm-bld-base-wall-circle-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-circle-01.webp) |
| [ ] | Base Wall Door 01 | wall (doorway) | 3 × 3 × 0.34 | `polygonancientempire/sm-bld-base-wall-door-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-door-01.webp) |
| [ ] | Base Wall Door Double 01 | wall (doorway) | 3 × 3 × 0.34 | `polygonancientempire/sm-bld-base-wall-door-double-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-door-double-01.webp) |
| [ ] | Base Wall Door Double Large 01 | wall (doorway) | 3 × 3 × 0.34 | `polygonancientempire/sm-bld-base-wall-door-double-large-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-door-double-large-01.webp) |
| [ ] | Base Wall Door Large 01 | wall (doorway) | 3 × 3 × 0.34 | `polygonancientempire/sm-bld-base-wall-door-large-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-door-large-01.webp) |
| [ ] | Base Wall Glass 01 | wall | 3 × 3 × 0.32 | `polygonancientempire/sm-bld-base-wall-glass-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-glass-01.webp) |
| [ ] | Base Wall Glass Blank 01 | wall | 3 × 3 × 0.3 | `polygonancientempire/sm-bld-base-wall-glass-blank-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-glass-blank-01.webp) |
| [ ] | Base Wall Glass Blank Half 01 | wall | 1.5 × 3 × 0.3 | `polygonancientempire/sm-bld-base-wall-glass-blank-half-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-glass-blank-half-01.webp) |
| [ ] | Base Wall Glass Door 01 | wall (doorway) | 3 × 3 × 0.34 | `polygonancientempire/sm-bld-base-wall-glass-door-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-glass-door-01.webp) |
| [ ] | Base Wall Glass Half 01 | wall | 1.5 × 3 × 0.32 | `polygonancientempire/sm-bld-base-wall-glass-half-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-glass-half-01.webp) |
| [ ] | Base Wall Half 01 | wall | 3 × 1.5 × 0.28 | `polygonancientempire/sm-bld-base-wall-half-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-half-01.webp) |
| [ ] | Base Wall Half 02 | wall | 1.5 × 3 × 0.28 | `polygonancientempire/sm-bld-base-wall-half-02` | ![](../../assets/ui/pack/icons/p_ae.base-wall-half-02.webp) |
| [ ] | Base Wall Quarter 01 | wall | 1.5 × 1.5 × 0.28 | `polygonancientempire/sm-bld-base-wall-quarter-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-quarter-01.webp) |
| [ ] | Base Wall Window 01 | wall | 3 × 3 × 0.3 | `polygonancientempire/sm-bld-base-wall-window-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-window-01.webp) |
| [ ] | Base Wall Window Double 01 | wall | 3 × 3 × 0.3 | `polygonancientempire/sm-bld-base-wall-window-double-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-window-double-01.webp) |
| [ ] | Base Wall Window Low 01 | wall | 3 × 3 × 0.3 | `polygonancientempire/sm-bld-base-wall-window-low-01` | ![](../../assets/ui/pack/icons/p_ae.base-wall-window-low-01.webp) |
| [ ] | Bath Edge 01 | wall | 3 × 1.5 × 0.58 | `polygonancientempire/sm-bld-bath-edge-01` | ![](../../assets/ui/pack/icons/p_ae.bath-edge-01.webp) |
| [ ] | Trellis 01 | wall | 3 × 3 × 0.14 | `polygonancientempire/sm-bld-trellis-01` | ![](../../assets/ui/pack/icons/p_ae.trellis-01.webp) |
| [ ] | Trellis 02 | wall | 3 × 0.9 × 0.14 | `polygonancientempire/sm-bld-trellis-02` | ![](../../assets/ui/pack/icons/p_ae.trellis-02.webp) |
| [ ] | Wall 01 | wall | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-01` | ![](../../assets/ui/pack/icons/p_ae.wall-01.webp) |
| [ ] | Wall Alcove 01 | wall | 3 × 3 × 1.1 | `polygonancientempire/sm-bld-wall-alcove-01` | ![](../../assets/ui/pack/icons/p_ae.wall-alcove-01.webp) |
| [ ] | Wall Alcove Large 01 | wall | 3 × 4.5 × 1.46 | `polygonancientempire/sm-bld-wall-alcove-large-01` | ![](../../assets/ui/pack/icons/p_ae.wall-alcove-large-01.webp) |
| [ ] | Wall Balcony 02 | wall | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-balcony-02` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-02.webp) |
| [ ] | Wall Balcony 03 | wall | 3 × 1 × 0.36 | `polygonancientempire/sm-bld-wall-balcony-03` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-03.webp) |
| [ ] | Wall Balcony 04 | wall | 3 × 1 × 0.28 | `polygonancientempire/sm-bld-wall-balcony-04` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-04.webp) |
| [ ] | Wall Balcony 05 | wall | 3 × 1 × 0.54 | `polygonancientempire/sm-bld-wall-balcony-05` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-05.webp) |
| [ ] | Wall Balcony 06 | wall | 3 × 1 × 0.7 | `polygonancientempire/sm-bld-wall-balcony-06` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-06.webp) |
| [ ] | Wall Door 01 | wall (doorway) | 3 × 3 × 0.72 | `polygonancientempire/sm-bld-wall-door-01` | ![](../../assets/ui/pack/icons/p_ae.wall-door-01.webp) |
| [ ] | Wall Door 02 | wall (doorway) | 3 × 3 × 0.6 | `polygonancientempire/sm-bld-wall-door-02` | ![](../../assets/ui/pack/icons/p_ae.wall-door-02.webp) |
| [ ] | Wall Door 03 | wall (doorway) | 3 × 3 × 0.68 | `polygonancientempire/sm-bld-wall-door-03` | ![](../../assets/ui/pack/icons/p_ae.wall-door-03.webp) |
| [ ] | Wall Door 04 | wall (doorway) | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-door-04` | ![](../../assets/ui/pack/icons/p_ae.wall-door-04.webp) |
| [ ] | Wall Door Double 01 | wall (doorway) | 3 × 3 × 0.56 | `polygonancientempire/sm-bld-wall-door-double-01` | ![](../../assets/ui/pack/icons/p_ae.wall-door-double-01.webp) |
| [ ] | Wall Door Double 02 | wall (doorway) | 3 × 3 × 0.62 | `polygonancientempire/sm-bld-wall-door-double-02` | ![](../../assets/ui/pack/icons/p_ae.wall-door-double-02.webp) |
| [ ] | Wall Door Double 03 | wall (doorway) | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-door-double-03` | ![](../../assets/ui/pack/icons/p_ae.wall-door-double-03.webp) |
| [ ] | Wall Door Double Large 01 | wall (doorway) | 3 × 3 × 0.54 | `polygonancientempire/sm-bld-wall-door-double-large-01` | ![](../../assets/ui/pack/icons/p_ae.wall-door-double-large-01.webp) |
| [ ] | Wall Door Double Large 02 | wall (doorway) | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-door-double-large-02` | ![](../../assets/ui/pack/icons/p_ae.wall-door-double-large-02.webp) |
| [ ] | Wall Door Large 01 | wall (doorway) | 3 × 3 × 0.72 | `polygonancientempire/sm-bld-wall-door-large-01` | ![](../../assets/ui/pack/icons/p_ae.wall-door-large-01.webp) |
| [ ] | Wall Door Large 02 | wall (doorway) | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-door-large-02` | ![](../../assets/ui/pack/icons/p_ae.wall-door-large-02.webp) |
| [ ] | Wall Large 01 | wall | 6 × 4.5 × 0.82 | `polygonancientempire/sm-bld-wall-large-01` | ![](../../assets/ui/pack/icons/p_ae.wall-large-01.webp) |
| [ ] | Wall Large Window 01 | wall | 6 × 4.5 × 0.82 | `polygonancientempire/sm-bld-wall-large-window-01` | ![](../../assets/ui/pack/icons/p_ae.wall-large-window-01.webp) |
| [ ] | Wall Seat 01 | wall | 3 × 3 × 1.2 | `polygonancientempire/sm-bld-wall-seat-01` | ![](../../assets/ui/pack/icons/p_ae.wall-seat-01.webp) |
| [ ] | Wall Seat Double 01 | wall | 6 × 3 × 1.2 | `polygonancientempire/sm-bld-wall-seat-double-01` | ![](../../assets/ui/pack/icons/p_ae.wall-seat-double-01.webp) |
| [ ] | Wall Tiny 01 | wall | 3 × 0.3 × 0.28 | `polygonancientempire/sm-bld-wall-tiny-01` | ![](../../assets/ui/pack/icons/p_ae.wall-tiny-01.webp) |
| [ ] | Wall Window 01 | wall | 3 × 3 × 0.3 | `polygonancientempire/sm-bld-wall-window-01` | ![](../../assets/ui/pack/icons/p_ae.wall-window-01.webp) |
| [ ] | Wall Window 02 | wall | 3 × 3 × 0.6 | `polygonancientempire/sm-bld-wall-window-02` | ![](../../assets/ui/pack/icons/p_ae.wall-window-02.webp) |
| [ ] | Wall Window 03 | wall | 3 × 3 × 0.6 | `polygonancientempire/sm-bld-wall-window-03` | ![](../../assets/ui/pack/icons/p_ae.wall-window-03.webp) |
| [ ] | Wall Window 04 | wall | 3 × 3 × 0.6 | `polygonancientempire/sm-bld-wall-window-04` | ![](../../assets/ui/pack/icons/p_ae.wall-window-04.webp) |
| [ ] | Wall Window 05 | wall | 3 × 3 × 0.58 | `polygonancientempire/sm-bld-wall-window-05` | ![](../../assets/ui/pack/icons/p_ae.wall-window-05.webp) |
| [ ] | Wall Window 06 | wall | 3 × 3 × 0.28 | `polygonancientempire/sm-bld-wall-window-06` | ![](../../assets/ui/pack/icons/p_ae.wall-window-06.webp) |

### Empire · Floors (7)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Balcony 01 | deck | 3 × 1.36 × 1.2 | `polygonancientempire/sm-bld-balcony-01` | ![](../../assets/ui/pack/icons/p_ae.balcony-01.webp) |
| [ ] | Base Ceiling 01 | floor | 3 × 0 × 3 | `polygonancientempire/sm-bld-base-ceiling-01` | ![](../../assets/ui/pack/icons/p_ae.base-ceiling-01.webp) |
| [ ] | Base Floor 01 | floor | 3 × 0 × 3 | `polygonancientempire/sm-bld-base-floor-01` | ![](../../assets/ui/pack/icons/p_ae.base-floor-01.webp) |
| [ ] | Base Floor Angled 01 | floor | 3 × 0 × 3 | `polygonancientempire/sm-bld-base-floor-angled-01` | ![](../../assets/ui/pack/icons/p_ae.base-floor-angled-01.webp) |
| [ ] | Base Floor Combined 01 | floor | 3 × 0.1 × 3 | `polygonancientempire/sm-bld-base-floor-combined-01` | ![](../../assets/ui/pack/icons/p_ae.base-floor-combined-01.webp) |
| [ ] | Ceiling 02 | floor | 3 × 0.13 × 3 | `polygonancientempire/sm-bld-ceiling-02` | ![](../../assets/ui/pack/icons/p_ae.ceiling-02.webp) |
| [ ] | Wall Balcony 01 | deck | 3 × 0.72 × 0.3 | `polygonancientempire/sm-bld-wall-balcony-01` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-01.webp) |

### Empire · Roofs (15)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Roof Base Corner 01 | trim (on any face) | 3.2 × 0.82 × 3.2 | `polygonancientempire/sm-bld-roof-base-corner-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-corner-01.webp) |
| [ ] | Roof Base Corner 02 | trim (on any face) | 3.2 × 0.82 × 3.2 | `polygonancientempire/sm-bld-roof-base-corner-02` | ![](../../assets/ui/pack/icons/p_ae.roof-base-corner-02.webp) |
| [ ] | Roof Base Flat 01 | floor | 3 × 0.75 × 3 | `polygonancientempire/sm-bld-roof-base-flat-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-flat-01.webp) |
| [ ] | Roof Base Flat 02 | floor | 3 × 0.07 × 3 | `polygonancientempire/sm-bld-roof-base-flat-02` | ![](../../assets/ui/pack/icons/p_ae.roof-base-flat-02.webp) |
| [ ] | Roof Base Flat 03 | floor | 3 × 0.33 × 3 | `polygonancientempire/sm-bld-roof-base-flat-03` | ![](../../assets/ui/pack/icons/p_ae.roof-base-flat-03.webp) |
| [ ] | Roof Base Peak 01 | ridge (both slopes) | 3 × 1.07 × 3 | `polygonancientempire/sm-bld-roof-base-peak-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-peak-01.webp) |
| [ ] | Roof Base Peak 02 | ridge (both slopes) | 3 × 1.07 × 3 | `polygonancientempire/sm-bld-roof-base-peak-02` | ![](../../assets/ui/pack/icons/p_ae.roof-base-peak-02.webp) |
| [ ] | Roof Base Straight 01 | roof panel | 3 × 0.75 × 3 | `polygonancientempire/sm-bld-roof-base-straight-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-straight-01.webp) |
| [ ] | Roof Base Straight Thin 01 | roof panel | 3 × 0.69 × 3 | `polygonancientempire/sm-bld-roof-base-straight-thin-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-straight-thin-01.webp) |
| [ ] | Roof Peak Large 01 | ridge (both slopes) | 9 × 0.39 × 3 | `polygonancientempire/sm-bld-roof-peak-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-peak-large-01.webp) |
| [ ] | Roof Straight Thin Large 01 | roof panel | 9 × 1.95 × 9 | `polygonancientempire/sm-bld-roof-straight-thin-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-straight-thin-large-01.webp) |
| [ ] | Trellis Roof 01 | floor | 3 × 0.28 × 3 | `polygonancientempire/sm-bld-trellis-roof-01` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-01.webp) |
| [ ] | Trellis Roof 02 | floor | 3 × 0.28 × 3 | `polygonancientempire/sm-bld-trellis-roof-02` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-02.webp) |
| [ ] | Trellis Roof Large 01 | floor | 6.3 × 0.34 × 6.3 | `polygonancientempire/sm-bld-trellis-roof-large-01` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-large-01.webp) |
| [ ] | Trellis Roof Large 02 | floor | 9.3 × 0.34 × 6.3 | `polygonancientempire/sm-bld-trellis-roof-large-02` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-large-02.webp) |

### Empire · Gables (7)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Roof Base Flat Side 01 | half gable | 3 × 0.8 × 0.32 | `polygonancientempire/sm-bld-roof-base-flat-side-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-flat-side-01.webp) |
| [ ] | Roof Base Peak Side 01 | gable end | 3 × 1.2 × 0.34 | `polygonancientempire/sm-bld-roof-base-peak-side-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-peak-side-01.webp) |
| [ ] | Roof Base Straight Side 01 | half gable | 3 × 0.8 × 0.34 | `polygonancientempire/sm-bld-roof-base-straight-side-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-straight-side-01.webp) |
| [ ] | Roof Peak Side Large 01 | gable end | 3 × 0.7 × 0.26 | `polygonancientempire/sm-bld-roof-peak-side-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-peak-side-large-01.webp) |
| [ ] | Roof Peak Side Large 02 | gable end | 3 × 1.1 × 0.26 | `polygonancientempire/sm-bld-roof-peak-side-large-02` | ![](../../assets/ui/pack/icons/p_ae.roof-peak-side-large-02.webp) |
| [ ] | Roof Side Large 01 | half gable | 9 × 2 × 0.26 | `polygonancientempire/sm-bld-roof-side-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-side-large-01.webp) |
| [ ] | Roof Side Large 02 | half gable | 9 × 4 × 0.26 | `polygonancientempire/sm-bld-roof-side-large-02` | ![](../../assets/ui/pack/icons/p_ae.roof-side-large-02.webp) |

### Empire · Doors (19)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Base Door 01 | door | 1.2 × 2.3 × 0.3 | `polygonancientempire/sm-bld-base-door-01` | ![](../../assets/ui/pack/icons/p_ae.base-door-01.webp) |
| [ ] | Base Door Large 01 | door | 1.35 × 2.47 × 0.3 | `polygonancientempire/sm-bld-base-door-large-01` | ![](../../assets/ui/pack/icons/p_ae.base-door-large-01.webp) |
| [ ] | Door 01 | door | 1.2 × 2.3 × 0.2 | `polygonancientempire/sm-bld-door-01` | ![](../../assets/ui/pack/icons/p_ae.door-01.webp) |
| [ ] | Door 02 | door | 1.2 × 2.3 × 0.18 | `polygonancientempire/sm-bld-door-02` | ![](../../assets/ui/pack/icons/p_ae.door-02.webp) |
| [ ] | Door 03 | door | 1.2 × 2.3 × 0.2 | `polygonancientempire/sm-bld-door-03` | ![](../../assets/ui/pack/icons/p_ae.door-03.webp) |
| [ ] | Door 04 | door | 1.2 × 2.3 × 0.12 | `polygonancientempire/sm-bld-door-04` | ![](../../assets/ui/pack/icons/p_ae.door-04.webp) |
| [ ] | Door 05 | door | 1.2 × 2.3 × 0.2 | `polygonancientempire/sm-bld-door-05` | ![](../../assets/ui/pack/icons/p_ae.door-05.webp) |
| [ ] | Door Half 01 | door | 0.6 × 2.3 × 0.28 | `polygonancientempire/sm-bld-door-half-01` | ![](../../assets/ui/pack/icons/p_ae.door-half-01.webp) |
| [ ] | Door Half 02 | door | 0.6 × 2.3 × 0.18 | `polygonancientempire/sm-bld-door-half-02` | ![](../../assets/ui/pack/icons/p_ae.door-half-02.webp) |
| [ ] | Door Half 03 | door | 0.61 × 2.3 × 0.18 | `polygonancientempire/sm-bld-door-half-03` | ![](../../assets/ui/pack/icons/p_ae.door-half-03.webp) |
| [ ] | Door Half 04 | door | 0.6 × 2.3 × 0.1 | `polygonancientempire/sm-bld-door-half-04` | ![](../../assets/ui/pack/icons/p_ae.door-half-04.webp) |
| [ ] | Door Half 05 | door | 0.6 × 2.3 × 0.2 | `polygonancientempire/sm-bld-door-half-05` | ![](../../assets/ui/pack/icons/p_ae.door-half-05.webp) |
| [ ] | Door Large 01 | door | 1.34 × 2.47 × 0.2 | `polygonancientempire/sm-bld-door-large-01` | ![](../../assets/ui/pack/icons/p_ae.door-large-01.webp) |
| [ ] | Door Large 02 | door | 1.35 × 2.47 × 0.22 | `polygonancientempire/sm-bld-door-large-02` | ![](../../assets/ui/pack/icons/p_ae.door-large-02.webp) |
| [ ] | Door Large Half 01 | door | 0.67 × 2.47 × 0.2 | `polygonancientempire/sm-bld-door-large-half-01` | ![](../../assets/ui/pack/icons/p_ae.door-large-half-01.webp) |
| [ ] | Door Large Half 02 | door | 0.67 × 2.47 × 0.2 | `polygonancientempire/sm-bld-door-large-half-02` | ![](../../assets/ui/pack/icons/p_ae.door-large-half-02.webp) |
| [ ] | Door Large Half 03 | door | 0.68 × 2.47 × 0.2 | `polygonancientempire/sm-bld-door-large-half-03` | ![](../../assets/ui/pack/icons/p_ae.door-large-half-03.webp) |
| [ ] | Door Large Half 04 | door | 0.67 × 2.47 × 0.12 | `polygonancientempire/sm-bld-door-large-half-04` | ![](../../assets/ui/pack/icons/p_ae.door-large-half-04.webp) |
| [ ] | Door Large Half 05 | door | 0.68 × 2.47 × 0.2 | `polygonancientempire/sm-bld-door-large-half-05` | ![](../../assets/ui/pack/icons/p_ae.door-large-half-05.webp) |

### Empire · Stairs (17)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Base Stairs 01 | stairs | 3 × 2 × 3 | `polygonancientempire/sm-bld-base-stairs-01` | ![](../../assets/ui/pack/icons/p_ae.base-stairs-01.webp) |
| [ ] | Base Stairs 03 | stairs | 3.22 × 3.5 × 3 | `polygonancientempire/sm-bld-base-stairs-03` | ![](../../assets/ui/pack/icons/p_ae.base-stairs-03.webp) |
| [ ] | Base Staris 02 | stairs | 3 × 3 × 3 | `polygonancientempire/sm-bld-base-staris-02` | ![](../../assets/ui/pack/icons/p_ae.base-staris-02.webp) |
| [ ] | Bath Stairs 01 | stairs | 1.54 × 1.3 × 2.4 | `polygonancientempire/sm-bld-bath-stairs-01` | ![](../../assets/ui/pack/icons/p_ae.bath-stairs-01.webp) |
| [ ] | Stairs 01 | stairs | 3 × 1.5 × 3 | `polygonancientempire/sm-bld-stairs-01` | ![](../../assets/ui/pack/icons/p_ae.stairs-01.webp) |
| [ ] | Stairs 02 | stairs | 3 × 1.5 × 3.3 | `polygonancientempire/sm-bld-stairs-02` | ![](../../assets/ui/pack/icons/p_ae.stairs-02.webp) |
| [ ] | Stairs 03 | stairs | 3 × 3 × 3 | `polygonancientempire/sm-bld-stairs-03` | ![](../../assets/ui/pack/icons/p_ae.stairs-03.webp) |
| [ ] | Stairs Corner 01 | stairs | 3 × 3 × 3 | `polygonancientempire/sm-bld-stairs-corner-01` | ![](../../assets/ui/pack/icons/p_ae.stairs-corner-01.webp) |
| [ ] | Stairs Corner 02 | stairs | 3.22 × 3.5 × 3 | `polygonancientempire/sm-bld-stairs-corner-02` | ![](../../assets/ui/pack/icons/p_ae.stairs-corner-02.webp) |
| [ ] | Step 01 | stairs | 3 × 1.5 × 3 | `polygonancientempire/sm-bld-step-01` | ![](../../assets/ui/pack/icons/p_ae.step-01.webp) |
| [ ] | Step 01 Corner 01 | trim (on any face) | 3 × 1.59 × 3 | `polygonancientempire/sm-bld-step-01-corner-01` | ![](../../assets/ui/pack/icons/p_ae.step-01-corner-01.webp) |
| [ ] | Step 01 Corner 02 | trim (on any face) | 3 × 1.59 × 3 | `polygonancientempire/sm-bld-step-01-corner-02` | ![](../../assets/ui/pack/icons/p_ae.step-01-corner-02.webp) |
| [ ] | Step 01 Insert 01 | trim (on any face) | 2.94 × 1.4 × 2.62 | `polygonancientempire/sm-bld-step-01-insert-01` | ![](../../assets/ui/pack/icons/p_ae.step-01-insert-01.webp) |
| [ ] | Step 02 | stairs | 3 × 1.5 × 3 | `polygonancientempire/sm-bld-step-02` | ![](../../assets/ui/pack/icons/p_ae.step-02.webp) |
| [ ] | Step 02 Corner 01 | trim (on any face) | 3 × 1.59 × 3 | `polygonancientempire/sm-bld-step-02-corner-01` | ![](../../assets/ui/pack/icons/p_ae.step-02-corner-01.webp) |
| [ ] | Step 02 Corner 02 | trim (on any face) | 3 × 1.59 × 3 | `polygonancientempire/sm-bld-step-02-corner-02` | ![](../../assets/ui/pack/icons/p_ae.step-02-corner-02.webp) |
| [ ] | Step 02 Insert 01 | trim (on any face) | 2.94 × 1.4 × 2.66 | `polygonancientempire/sm-bld-step-02-insert-01` | ![](../../assets/ui/pack/icons/p_ae.step-02-insert-01.webp) |

### Empire · Beams (49)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Base Pillar 01 | post | 0.52 × 3 × 0.52 | `polygonancientempire/sm-bld-base-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-01.webp) |
| [ ] | Base Pillar 02 | post | 0.52 × 3 × 0.52 | `polygonancientempire/sm-bld-base-pillar-02` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-02.webp) |
| [ ] | Base Pillar 03 | post | 0.52 × 3 × 0.26 | `polygonancientempire/sm-bld-base-pillar-03` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-03.webp) |
| [ ] | Base Pillar 04 | post | 0.26 × 3 × 0.26 | `polygonancientempire/sm-bld-base-pillar-04` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-04.webp) |
| [ ] | Base Pillar 05 | post | 0.13 × 3 × 0.14 | `polygonancientempire/sm-bld-base-pillar-05` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-05.webp) |
| [ ] | Base Pillar Half 01 | post | 0.46 × 1.5 × 0.46 | `polygonancientempire/sm-bld-base-pillar-half-01` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-half-01.webp) |
| [ ] | Base Pillar Half 02 | post | 0.46 × 1.5 × 0.46 | `polygonancientempire/sm-bld-base-pillar-half-02` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-half-02.webp) |
| [ ] | Base Pillar Half 03 | post | 0.46 × 1.5 × 0.23 | `polygonancientempire/sm-bld-base-pillar-half-03` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-half-03.webp) |
| [ ] | Base Pillar Half 04 | post | 0.23 × 1.5 × 0.23 | `polygonancientempire/sm-bld-base-pillar-half-04` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-half-04.webp) |
| [ ] | Base Pillar Half 05 | post | 0.13 × 1.5 × 0.14 | `polygonancientempire/sm-bld-base-pillar-half-05` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-half-05.webp) |
| [ ] | Base Pillar Metal 01 | post | 0.26 × 3 × 0.26 | `polygonancientempire/sm-bld-base-pillar-metal-01` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-metal-01.webp) |
| [ ] | Base Pillar Metal 02 | post | 0.32 × 3 × 0.32 | `polygonancientempire/sm-bld-base-pillar-metal-02` | ![](../../assets/ui/pack/icons/p_ae.base-pillar-metal-02.webp) |
| [ ] | Bath Corner 01 | post | 0.68 × 1.5 × 0.68 | `polygonancientempire/sm-bld-bath-corner-01` | ![](../../assets/ui/pack/icons/p_ae.bath-corner-01.webp) |
| [ ] | Beam 01 | beam | 3 × 0.14 × 0.28 | `polygonancientempire/sm-prop-beam-01` | ![](../../assets/ui/pack/icons/p_ae.beam-01.webp) |
| [ ] | Beam Large 01 | beam | 12 × 0.72 × 1.32 | `polygonancientempire/sm-bld-beam-large-01` | ![](../../assets/ui/pack/icons/p_ae.beam-large-01.webp) |
| [ ] | Pillar 01 | post | 0.84 × 3 × 0.84 | `polygonancientempire/sm-bld-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-01.webp) |
| [ ] | Pillar 02 | post | 0.84 × 3 × 0.84 | `polygonancientempire/sm-bld-pillar-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-02.webp) |
| [ ] | Pillar 03 | post | 0.92 × 3 × 0.84 | `polygonancientempire/sm-bld-pillar-03` | ![](../../assets/ui/pack/icons/p_ae.pillar-03.webp) |
| [ ] | Pillar 04 | post | 0.94 × 3 × 0.94 | `polygonancientempire/sm-bld-pillar-04` | ![](../../assets/ui/pack/icons/p_ae.pillar-04.webp) |
| [ ] | Pillar 05 | post | 0.88 × 3 × 0.88 | `polygonancientempire/sm-bld-pillar-05` | ![](../../assets/ui/pack/icons/p_ae.pillar-05.webp) |
| [ ] | Pillar 06 | post | 0.62 × 3 × 0.62 | `polygonancientempire/sm-bld-pillar-06` | ![](../../assets/ui/pack/icons/p_ae.pillar-06.webp) |
| [ ] | Pillar Base 01 | block | 1 × 1 × 1 | `polygonancientempire/sm-prop-pillar-base-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-base-01.webp) |
| [ ] | Pillar Base 02 | block | 1.2 × 1.5 × 1.2 | `polygonancientempire/sm-prop-pillar-base-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-base-02.webp) |
| [ ] | Pillar Large 01 | post | 0.84 × 6 × 0.84 | `polygonancientempire/sm-bld-pillar-large-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-01.webp) |
| [ ] | Pillar Large 02 | post | 0.84 × 6 × 0.84 | `polygonancientempire/sm-bld-pillar-large-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-02.webp) |
| [ ] | Pillar Large 03 | post | 0.92 × 6 × 0.84 | `polygonancientempire/sm-bld-pillar-large-03` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-03.webp) |
| [ ] | Pillar Large 04 | post | 0.94 × 6 × 0.94 | `polygonancientempire/sm-bld-pillar-large-04` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-04.webp) |
| [ ] | Pillar Large 04 Corner 01 | post | 0.94 × 6 × 0.94 | `polygonancientempire/sm-bld-pillar-large-04-corner-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-04-corner-01.webp) |
| [ ] | Pillar Large 05 | post | 0.88 × 6 × 0.88 | `polygonancientempire/sm-bld-pillar-large-05` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-05.webp) |
| [ ] | Pillar Large 06 | post | 0.62 × 6 × 0.62 | `polygonancientempire/sm-bld-pillar-large-06` | ![](../../assets/ui/pack/icons/p_ae.pillar-large-06.webp) |
| [ ] | Pillar Monument 01 | post | 1.8 × 12 × 1.8 | `polygonancientempire/sm-bld-pillar-monument-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-01.webp) |
| [ ] | Pillar Monument 01 Damaged 01 | post | 1.8 × 12 × 1.8 | `polygonancientempire/sm-bld-pillar-monument-01-damaged-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-01-damaged-01.webp) |
| [ ] | Pillar Monument 02 | post | 1.82 × 12 × 1.82 | `polygonancientempire/sm-bld-pillar-monument-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-02.webp) |
| [ ] | Pillar Monument Half 01 | post | 1.8 × 6 × 1.8 | `polygonancientempire/sm-bld-pillar-monument-half-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-half-01.webp) |
| [ ] | Pillar Monument Half 02 | post | 1.8 × 6 × 1.8 | `polygonancientempire/sm-bld-pillar-monument-half-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-half-02.webp) |
| [ ] | Pillar Top 01 | block | 1 × 0.25 × 1 | `polygonancientempire/sm-prop-pillar-top-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-top-01.webp) |
| [ ] | Roof Base Pillar 01 | post | 0.38 × 0.9 × 0.38 | `polygonancientempire/sm-bld-roof-base-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.roof-base-pillar-01.webp) |
| [ ] | Roof Base Pillar 02 | post | 0.22 × 0.8 × 0.22 | `polygonancientempire/sm-bld-roof-base-pillar-02` | ![](../../assets/ui/pack/icons/p_ae.roof-base-pillar-02.webp) |
| [ ] | Seat Bench 04 Pillar 01 | block | 1.2 × 1.72 × 0.9 | `polygonancientempire/sm-prop-seat-bench-04-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.seat-bench-04-pillar-01.webp) |
| [ ] | Trellis Pillar 01 | post | 0.38 × 3 × 0.38 | `polygonancientempire/sm-bld-trellis-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.trellis-pillar-01.webp) |
| [ ] | Wall Balcony Pillar 01 | post | 0.28 × 0.7 × 0.28 | `polygonancientempire/sm-bld-wall-balcony-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-pillar-01.webp) |
| [ ] | Wall Balcony Pillar 04 | post | 0.13 × 1 × 0.14 | `polygonancientempire/sm-bld-wall-balcony-pillar-04` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-pillar-04.webp) |
| [ ] | Wall Balcony Pillar 05 | post | 0.61 × 1 × 0.61 | `polygonancientempire/sm-bld-wall-balcony-pillar-05` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-pillar-05.webp) |
| [ ] | Wall Balcony Pillar 06 | post | 0.78 × 1 × 0.74 | `polygonancientempire/sm-bld-wall-balcony-pillar-06` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-pillar-06.webp) |
| [ ] | Wall Balcony Pillar Inner 06 | post | 0.66 × 1 × 0.7 | `polygonancientempire/sm-bld-wall-balcony-pillar-inner-06` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-pillar-inner-06.webp) |
| [ ] | Wall End 01 | post | 0.13 × 3 × 0.14 | `polygonancientempire/sm-bld-wall-end-01` | ![](../../assets/ui/pack/icons/p_ae.wall-end-01.webp) |
| [ ] | Wall End Half 01 | post | 0.13 × 1.5 × 0.14 | `polygonancientempire/sm-bld-wall-end-half-01` | ![](../../assets/ui/pack/icons/p_ae.wall-end-half-01.webp) |
| [ ] | Wall Large Pillar 01 | post | 1.1 × 4.5 × 1.1 | `polygonancientempire/sm-bld-wall-large-pillar-01` | ![](../../assets/ui/pack/icons/p_ae.wall-large-pillar-01.webp) |
| [ ] | Wall Tiny End 01 | post | 0.13 × 0.3 × 0.14 | `polygonancientempire/sm-bld-wall-tiny-end-01` | ![](../../assets/ui/pack/icons/p_ae.wall-tiny-end-01.webp) |

### Empire · Fences (4)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Fence Wood 01 | fence | 3 × 1.43 × 0.2 | `polygonancientempire/sm-env-fence-wood-01` | ![](../../assets/ui/pack/icons/p_ae.fence-wood-01.webp) |
| [ ] | Fence Wood 02 | fence | 3.3 × 1.5 × 0.23 | `polygonancientempire/sm-env-fence-wood-02` | ![](../../assets/ui/pack/icons/p_ae.fence-wood-02.webp) |
| [ ] | Fence Wood 03 | fence | 3 × 1.42 × 0.2 | `polygonancientempire/sm-env-fence-wood-03` | ![](../../assets/ui/pack/icons/p_ae.fence-wood-03.webp) |
| [ ] | Fence Wood Gate 01 | fence | 3 × 1.29 × 0.12 | `polygonancientempire/sm-env-fence-wood-gate-01` | ![](../../assets/ui/pack/icons/p_ae.fence-wood-gate-01.webp) |

### Empire · Trims (81)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Banner Roof 01 | trim (on any face) | 3.12 × 0.52 × 3.12 | `polygonancientempire/sm-prop-banner-roof-01` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-01.webp) |
| [ ] | Banner Roof 02 | trim (on any face) | 6.12 × 0.54 × 3.12 | `polygonancientempire/sm-prop-banner-roof-02` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-02.webp) |
| [ ] | Banner Roof 03 | trim (on any face) | 3.16 × 0.52 × 3.14 | `polygonancientempire/sm-prop-banner-roof-03` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-03.webp) |
| [ ] | Banner Roof 04 | trim (on any face) | 6.14 × 0.53 × 3.18 | `polygonancientempire/sm-prop-banner-roof-04` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-04.webp) |
| [ ] | Banner Roof 05 | trim (on any face) | 6.06 × 0.54 × 3.04 | `polygonancientempire/sm-prop-banner-roof-05` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-05.webp) |
| [ ] | Banner Roof 06 | trim (on any face) | 6.06 × 0.55 × 3 | `polygonancientempire/sm-prop-banner-roof-06` | ![](../../assets/ui/pack/icons/p_ae.banner-roof-06.webp) |
| [ ] | Floor Trim 01 | trim (on any face) | 3 × 0.14 × 1.16 | `polygonancientempire/sm-bld-floor-trim-01` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-01.webp) |
| [ ] | Floor Trim 02 | trim (on any face) | 3 × 0.47 × 1.24 | `polygonancientempire/sm-bld-floor-trim-02` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-02.webp) |
| [ ] | Floor Trim Corner 01 | trim (on any face) | 1.18 × 0.17 × 1.18 | `polygonancientempire/sm-bld-floor-trim-corner-01` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-corner-01.webp) |
| [ ] | Floor Trim Corner 02 | trim (on any face) | 1.24 × 0.47 × 1.22 | `polygonancientempire/sm-bld-floor-trim-corner-02` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-corner-02.webp) |
| [ ] | Floor Trim Corner 03 | trim (on any face) | 1.44 × 0.83 × 1.44 | `polygonancientempire/sm-bld-floor-trim-corner-03` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-corner-03.webp) |
| [ ] | Floor Trim Straight 02 | trim (on any face) | 3 × 0.47 × 1.24 | `polygonancientempire/sm-bld-floor-trim-straight-02` | ![](../../assets/ui/pack/icons/p_ae.floor-trim-straight-02.webp) |
| [ ] | Ladder 01 | trim (on any face) | 0.88 × 3.01 × 0.18 | `polygonancientempire/sm-prop-ladder-01` | ![](../../assets/ui/pack/icons/p_ae.ladder-01.webp) |
| [ ] | Ornament 01 | trim (on any face) | 0.88 × 0.74 × 0.16 | `polygonancientempire/sm-bld-ornament-01` | ![](../../assets/ui/pack/icons/p_ae.ornament-01.webp) |
| [ ] | Ornament 02 | trim (on any face) | 0.92 × 0.77 × 0.24 | `polygonancientempire/sm-bld-ornament-02` | ![](../../assets/ui/pack/icons/p_ae.ornament-02.webp) |
| [ ] | Ornament 04 | trim (on any face) | 0.88 × 0.74 × 0.18 | `polygonancientempire/sm-bld-ornament-04` | ![](../../assets/ui/pack/icons/p_ae.ornament-04.webp) |
| [ ] | Ornament 05 | trim (on any face) | 0.88 × 0.74 × 0.2 | `polygonancientempire/sm-bld-ornament-05` | ![](../../assets/ui/pack/icons/p_ae.ornament-05.webp) |
| [ ] | Ornament 06 | trim (on any face) | 0.72 × 0.64 × 0.16 | `polygonancientempire/sm-bld-ornament-06` | ![](../../assets/ui/pack/icons/p_ae.ornament-06.webp) |
| [ ] | Ornament 07 | trim (on any face) | 0.7 × 0.58 × 0.14 | `polygonancientempire/sm-bld-ornament-07` | ![](../../assets/ui/pack/icons/p_ae.ornament-07.webp) |
| [ ] | Ornament 08 | trim (on any face) | 0.7 × 0.58 × 0.14 | `polygonancientempire/sm-bld-ornament-08` | ![](../../assets/ui/pack/icons/p_ae.ornament-08.webp) |
| [ ] | Ornament 09 | trim (on any face) | 0.34 × 0.35 × 0.16 | `polygonancientempire/sm-bld-ornament-09` | ![](../../assets/ui/pack/icons/p_ae.ornament-09.webp) |
| [ ] | Pillar Monument Trim 01 | trim (on any face) | 1.86 × 0.67 × 1.86 | `polygonancientempire/sm-bld-pillar-monument-trim-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-trim-01.webp) |
| [ ] | Pillar Monument Trim 02 | trim (on any face) | 1.86 × 0.67 × 1.86 | `polygonancientempire/sm-bld-pillar-monument-trim-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-monument-trim-02.webp) |
| [ ] | Pillar Trim 01 | trim (on any face) | 0.64 × 0.29 × 0.64 | `polygonancientempire/sm-bld-pillar-trim-01` | ![](../../assets/ui/pack/icons/p_ae.pillar-trim-01.webp) |
| [ ] | Pillar Trim 02 | trim (on any face) | 0.64 × 0.29 × 0.64 | `polygonancientempire/sm-bld-pillar-trim-02` | ![](../../assets/ui/pack/icons/p_ae.pillar-trim-02.webp) |
| [ ] | Pillar Trim 03 | trim (on any face) | 0.64 × 0.29 × 0.64 | `polygonancientempire/sm-bld-pillar-trim-03` | ![](../../assets/ui/pack/icons/p_ae.pillar-trim-03.webp) |
| [ ] | Roof Corner Cap 01 | trim (on any face) | 0.88 × 0.15 × 0.86 | `polygonancientempire/sm-bld-roof-corner-cap-01` | ![](../../assets/ui/pack/icons/p_ae.roof-corner-cap-01.webp) |
| [ ] | Roof Detail 01 | trim (on any face) | 2.84 × 0.57 × 2.6 | `polygonancientempire/sm-bld-roof-detail-01` | ![](../../assets/ui/pack/icons/p_ae.roof-detail-01.webp) |
| [ ] | Roof Detail 02 | trim (on any face) | 2.82 × 0.58 × 2.6 | `polygonancientempire/sm-bld-roof-detail-02` | ![](../../assets/ui/pack/icons/p_ae.roof-detail-02.webp) |
| [ ] | Roof Detail Flat 01 | trim (on any face) | 2.82 × 0.11 × 2.58 | `polygonancientempire/sm-bld-roof-detail-flat-01` | ![](../../assets/ui/pack/icons/p_ae.roof-detail-flat-01.webp) |
| [ ] | Roof Detail Large 01 | trim (on any face) | 8.34 × 1.81 × 8.6 | `polygonancientempire/sm-bld-roof-detail-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-detail-large-01.webp) |
| [ ] | Roof Detail Large 02 | trim (on any face) | 8.82 × 1.81 × 8.58 | `polygonancientempire/sm-bld-roof-detail-large-02` | ![](../../assets/ui/pack/icons/p_ae.roof-detail-large-02.webp) |
| [ ] | Roof Edge Corner 01 | trim (on any face) | 3.52 × 0.16 × 3.52 | `polygonancientempire/sm-bld-roof-edge-corner-01` | ![](../../assets/ui/pack/icons/p_ae.roof-edge-corner-01.webp) |
| [ ] | Roof Edge Straight 01 | trim (on any face) | 3 × 0.16 × 0.74 | `polygonancientempire/sm-bld-roof-edge-straight-01` | ![](../../assets/ui/pack/icons/p_ae.roof-edge-straight-01.webp) |
| [ ] | Roof Edge Straight Large 01 | trim (on any face) | 9 × 1.02 × 0.5 | `polygonancientempire/sm-bld-roof-edge-straight-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-edge-straight-large-01.webp) |
| [ ] | Roof End Cap 01 | trim (on any face) | 0.26 × 0.15 × 0.6 | `polygonancientempire/sm-bld-roof-end-cap-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-cap-01.webp) |
| [ ] | Roof End Cap Large 01 | trim (on any face) | 0.5 × 1.02 × 0.5 | `polygonancientempire/sm-bld-roof-end-cap-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-cap-large-01.webp) |
| [ ] | Roof End Flat 01 | trim (on any face) | 0.26 × 0.14 × 3.04 | `polygonancientempire/sm-bld-roof-end-flat-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-flat-01.webp) |
| [ ] | Roof End Peak Large 01 | trim (on any face) | 0.5 × 1.31 × 3 | `polygonancientempire/sm-bld-roof-end-peak-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-peak-large-01.webp) |
| [ ] | Roof End Slope 01 | trim (on any face) | 0.26 × 0.72 × 3.06 | `polygonancientempire/sm-bld-roof-end-slope-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-slope-01.webp) |
| [ ] | Roof End Slope Large 01 | trim (on any face) | 0.5 × 2.88 × 9 | `polygonancientempire/sm-bld-roof-end-slope-large-01` | ![](../../assets/ui/pack/icons/p_ae.roof-end-slope-large-01.webp) |
| [ ] | Roof Peak Large 01 Trim 01 | trim (on any face) | 1.02 × 0.48 × 3.08 | `polygonancientempire/sm-bld-roof-peak-large-01-trim-01` | ![](../../assets/ui/pack/icons/p_ae.roof-peak-large-01-trim-01.webp) |
| [ ] | Roof Peak Large 01 Trim 02 | trim (on any face) | 9 × 0.34 × 1.5 | `polygonancientempire/sm-bld-roof-peak-large-01-trim-02` | ![](../../assets/ui/pack/icons/p_ae.roof-peak-large-01-trim-02.webp) |
| [ ] | Roof Straight Thin Large 01 Trim 01 | trim (on any face) | 1.02 × 2.04 × 9.1 | `polygonancientempire/sm-bld-roof-straight-thin-large-01-trim-01` | ![](../../assets/ui/pack/icons/p_ae.roof-straight-thin-large-01-trim-01.webp) |
| [ ] | Roof Topper 01 | trim (on any face) | 0.38 × 0.53 × 0.4 | `polygonancientempire/sm-bld-roof-topper-01` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-01.webp) |
| [ ] | Roof Topper 02 | trim (on any face) | 0.44 × 0.55 × 0.4 | `polygonancientempire/sm-bld-roof-topper-02` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-02.webp) |
| [ ] | Roof Topper 03 | trim (on any face) | 0.56 × 0.49 × 0.18 | `polygonancientempire/sm-bld-roof-topper-03` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-03.webp) |
| [ ] | Roof Topper 04 | trim (on any face) | 0.68 × 0.83 × 0.68 | `polygonancientempire/sm-bld-roof-topper-04` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-04.webp) |
| [ ] | Roof Topper 05 | trim (on any face) | 0.48 × 0.92 × 0.48 | `polygonancientempire/sm-bld-roof-topper-05` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-05.webp) |
| [ ] | Roof Topper 06 | trim (on any face) | 0.4 × 0.74 × 0.4 | `polygonancientempire/sm-bld-roof-topper-06` | ![](../../assets/ui/pack/icons/p_ae.roof-topper-06.webp) |
| [ ] | Stairs Wall 01 | trim (on any face) | 0.36 × 1.78 × 3 | `polygonancientempire/sm-bld-stairs-wall-01` | ![](../../assets/ui/pack/icons/p_ae.stairs-wall-01.webp) |
| [ ] | Stairs Wall 02 | trim (on any face) | 0.36 × 3.28 × 3 | `polygonancientempire/sm-bld-stairs-wall-02` | ![](../../assets/ui/pack/icons/p_ae.stairs-wall-02.webp) |
| [ ] | Stairs Wall Cap 01 | trim (on any face) | 0.46 × 0.36 × 0.46 | `polygonancientempire/sm-bld-stairs-wall-cap-01` | ![](../../assets/ui/pack/icons/p_ae.stairs-wall-cap-01.webp) |
| [ ] | Stairs Wall Edge 01 | beam | 3 × 0.28 × 0.36 | `polygonancientempire/sm-bld-stairs-wall-edge-01` | ![](../../assets/ui/pack/icons/p_ae.stairs-wall-edge-01.webp) |
| [ ] | Trellis Roof End 01 | trim (on any face) | 0.46 × 0.16 × 2.74 | `polygonancientempire/sm-bld-trellis-roof-end-01` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-end-01.webp) |
| [ ] | Trellis Roof End 02 | trim (on any face) | 0.38 × 0.09 × 2.72 | `polygonancientempire/sm-bld-trellis-roof-end-02` | ![](../../assets/ui/pack/icons/p_ae.trellis-roof-end-02.webp) |
| [ ] | Trim 01 | trim (on any face) | 3 × 0.1 × 0.1 | `polygonancientempire/sm-bld-trim-01` | ![](../../assets/ui/pack/icons/p_ae.trim-01.webp) |
| [ ] | Trim 01 Window 01 | trim (on any face) | 3 × 0.09 × 0.1 | `polygonancientempire/sm-bld-trim-01-window-01` | ![](../../assets/ui/pack/icons/p_ae.trim-01-window-01.webp) |
| [ ] | Trim 02 | trim (on any face) | 3 × 0.33 × 0.08 | `polygonancientempire/sm-bld-trim-02` | ![](../../assets/ui/pack/icons/p_ae.trim-02.webp) |
| [ ] | Trim 02 Window 01 | trim (on any face) | 3 × 0.33 × 0.08 | `polygonancientempire/sm-bld-trim-02-window-01` | ![](../../assets/ui/pack/icons/p_ae.trim-02-window-01.webp) |
| [ ] | Trim 03 | trim (on any face) | 3 × 0.32 × 0.1 | `polygonancientempire/sm-bld-trim-03` | ![](../../assets/ui/pack/icons/p_ae.trim-03.webp) |
| [ ] | Trim 03 Window 01 | trim (on any face) | 3 × 0.31 × 0.1 | `polygonancientempire/sm-bld-trim-03-window-01` | ![](../../assets/ui/pack/icons/p_ae.trim-03-window-01.webp) |
| [ ] | Trim 04 | trim (on any face) | 3 × 0.33 × 0.1 | `polygonancientempire/sm-bld-trim-04` | ![](../../assets/ui/pack/icons/p_ae.trim-04.webp) |
| [ ] | Trim 04 Window 01 | trim (on any face) | 3 × 0.33 × 0.1 | `polygonancientempire/sm-bld-trim-04-window-01` | ![](../../assets/ui/pack/icons/p_ae.trim-04-window-01.webp) |
| [ ] | Trim 05 | trim (on any face) | 3 × 0.5 × 0.16 | `polygonancientempire/sm-bld-trim-05` | ![](../../assets/ui/pack/icons/p_ae.trim-05.webp) |
| [ ] | Trim 05 Window 01 | trim (on any face) | 3 × 0.5 × 0.16 | `polygonancientempire/sm-bld-trim-05-window-01` | ![](../../assets/ui/pack/icons/p_ae.trim-05-window-01.webp) |
| [ ] | Trim Corner 01 | trim (on any face) | 0.22 × 0.09 × 0.22 | `polygonancientempire/sm-bld-trim-corner-01` | ![](../../assets/ui/pack/icons/p_ae.trim-corner-01.webp) |
| [ ] | Trim Corner 02 | trim (on any face) | 0.22 × 0.33 × 0.22 | `polygonancientempire/sm-bld-trim-corner-02` | ![](../../assets/ui/pack/icons/p_ae.trim-corner-02.webp) |
| [ ] | Trim Corner 03 | trim (on any face) | 0.22 × 0.31 × 0.22 | `polygonancientempire/sm-bld-trim-corner-03` | ![](../../assets/ui/pack/icons/p_ae.trim-corner-03.webp) |
| [ ] | Trim Corner 04 | trim (on any face) | 0.22 × 0.33 × 0.22 | `polygonancientempire/sm-bld-trim-corner-04` | ![](../../assets/ui/pack/icons/p_ae.trim-corner-04.webp) |
| [ ] | Trim Corner 05 | trim (on any face) | 0.3 × 0.5 × 0.3 | `polygonancientempire/sm-bld-trim-corner-05` | ![](../../assets/ui/pack/icons/p_ae.trim-corner-05.webp) |
| [ ] | Trim Large 01 | trim (on any face) | 9 × 0.96 × 0.64 | `polygonancientempire/sm-bld-trim-large-01` | ![](../../assets/ui/pack/icons/p_ae.trim-large-01.webp) |
| [ ] | Trim Large 02 | trim (on any face) | 9 × 0.97 × 0.4 | `polygonancientempire/sm-bld-trim-large-02` | ![](../../assets/ui/pack/icons/p_ae.trim-large-02.webp) |
| [ ] | Trim Large Corner 01 | trim (on any face) | 0.64 × 0.96 × 0.64 | `polygonancientempire/sm-bld-trim-large-corner-01` | ![](../../assets/ui/pack/icons/p_ae.trim-large-corner-01.webp) |
| [ ] | Trim Large Corner 02 | trim (on any face) | 0.5 × 0.96 × 0.5 | `polygonancientempire/sm-bld-trim-large-corner-02` | ![](../../assets/ui/pack/icons/p_ae.trim-large-corner-02.webp) |
| [ ] | Trim Large Single 01 | trim (on any face) | 3 × 0.96 × 0.64 | `polygonancientempire/sm-bld-trim-large-single-01` | ![](../../assets/ui/pack/icons/p_ae.trim-large-single-01.webp) |
| [ ] | Trim Large Single 02 | trim (on any face) | 3 × 0.97 × 0.4 | `polygonancientempire/sm-bld-trim-large-single-02` | ![](../../assets/ui/pack/icons/p_ae.trim-large-single-02.webp) |
| [ ] | Wall Balcony Stairs 01 | trim (on any face) | 3 × 2.22 × 0.28 | `polygonancientempire/sm-bld-wall-balcony-stairs-01` | ![](../../assets/ui/pack/icons/p_ae.wall-balcony-stairs-01.webp) |
| [ ] | Wall Beam Detail 01 | trim (on any face) | 2.44 × 0.16 × 0.46 | `polygonancientempire/sm-bld-wall-beam-detail-01` | ![](../../assets/ui/pack/icons/p_ae.wall-beam-detail-01.webp) |
| [ ] | Wall Large Cap 01 | trim (on any face) | 6.02 × 0.36 × 1.08 | `polygonancientempire/sm-bld-wall-large-cap-01` | ![](../../assets/ui/pack/icons/p_ae.wall-large-cap-01.webp) |
| [ ] | Wall Large Pillar Cap 01 | trim (on any face) | 1.54 × 0.48 × 1.48 | `polygonancientempire/sm-bld-wall-large-pillar-cap-01` | ![](../../assets/ui/pack/icons/p_ae.wall-large-pillar-cap-01.webp) |

### Empire · Big (1)

| Keep | Piece | As | Size in game (m) | Model | Picture |
|---|---|---|---|---|---|
| [ ] | Door Monument 01 | block | 6.3 × 9 × 0.9 | `polygonancientempire/sm-bld-door-monument-01` | ![](../../assets/ui/pack/icons/p_ae.door-monument-01.webp) |

## Left out (33)

- `rpgpp-ag/rpgpp-ag-building-exterior-01` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-02` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-03` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-04` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-05` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-06` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-07` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-08` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-09` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-10` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-11` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-12` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-13` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-14` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-building-exterior-15` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-shed-wood-01a` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-shed-wood-01b` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-shed-wood-02a` (Whole buildings)
- `rpgpp-ag/rpgpp-ag-shed-wood-02b` (Whole buildings)
- `polygonancientempire/sm-bld-amphitheatre-01` (Whole buildings)
- `polygonancientempire/sm-bld-amphitheatre-end-01` (Whole buildings)
- `polygonancientempire/sm-bld-temp-building-01` (Whole buildings)
- `polygonancientempire/sm-bld-temp-building-02` (Whole buildings)
- `polygonancientempire/sm-bld-temp-building-03` (Whole buildings)
- `polygonancientempire/sm-prop-pergola-01` (Market & awnings)
- `polygonvikings/sm-bld-boathouse-01` (Whole buildings)
- `polygonvikings/sm-bld-boathouse-02` (Whole buildings)
- `polygonvikings/sm-bld-wharf-01` (Whole buildings)
- `polygonvikings/sm-prop-crate-base-01` (Foundations)
- `polygonvikings/sm-bld-boathouse-01-snow` (Whole buildings)
- `polygonvikings/sm-bld-boathouse-02-snow` (Whole buildings)
- `polygonvikings/sm-bld-wharf-01-snow` (Whole buildings)
- `polygonvikings/sm-prop-crate-base-01-snow` (Foundations)
