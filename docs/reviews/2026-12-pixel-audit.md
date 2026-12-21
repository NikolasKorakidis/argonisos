# Pixel audit: every asset, near, middle and far (21 December 2026)

The user: "review all the assets… think every asset in different distances… slowly I'd like to settle in one style… the
mild one… we're going for a Valheim style." Every kind of thing in the game was photographed at some 5, 25 and 80 metres
and beyond, by day, dusk and night (48 views), before and after.

## What was wrong

**Texels only existed close up.** Every surface's squares faded out from about 12 m and were gone by 25 m, and the far
ground's began past 100 m. Everything between was smooth, so the picture had two styles in it with a gap in the middle.

## The rule now

**A texel never fades: it grows.** Sixteen to the metre close by; as you go away it doubles, and doubles again, so it
always covers about three pixels of a 720-line picture (the same share of the screen's height on a bigger one). The
sizes nest, and one gives way to the next square by square, so no line shows where they change. One function,
`pxGrowL` in `src/render/pixel.js`, for every surface; the reflections (`pxrefl.js`) and the far ground keep to the same
size on screen. The river and the sea are left out: their reflections stay smooth (the user, 21 Dec). The texels' own tones ease off with distance (`pxEase`), or a far wall is a chequerboard.

What Valheim does, and what this keeps to: low-resolution surfaces and simple shapes, with modern, smooth light, shadow
and fog over them. So the light is never cut into squares on Mild; only what a surface is painted with.

## Asset by asset

| Asset | Before | Now |
|---|---|---|
| Boulders, cliffs, the lair's rock | squares to 12 m, then smooth | squares at every distance; painted: broken faces, crevices, cracks |
| Tree trunks | long smooth streaks | painted: plates and furrows up the bark |
| Crowns | each leaf card in squares of its own, a noise | one grid over the whole crown, in clumps |
| Far trees (impostors) | smooth pictures | squares, a trunk no longer breaks up |
| Bare ground, sand, ash | nearly flat past a few metres | painted: clods and pebbles |
| Grass, flowers | squares near | the same, down to one colour a blade far off |
| Plaster, painted walls, marble, statues | the stone's strong patches near, smooth far | painted: clouds, veins and chips in the marble, brush strokes and hairlines in the plaster |
| Roofs, planks, beams | squares near | squares at every distance; painted: grain and knots along the plank |
| The Labyrinth's walls | smooth past 25 m | squares, the joints and reliefs kept |
| Skeleton warriors | one flat colour: their model is stored a hundredth of its size, so a texel was as big as the body | armour, bone and shield as painted |
| Clouds, the storm deck | smooth | light in steps, on a grid of each cloud's own |
| Zeus's storm wall | a blur | squares and clusters, trees crisp against it |
| Sun, moon, stars, Milky Way, aurora | round and soft | square, the glow round them smooth |
| Focus blur | on: smeared the far squares | off unless you switch it on |

## Painted, not diced (21 Dec, later)

The first version gave each texel of stone, marble and plaster a random tone. The user: "for elements like the temple…
and still the rocks the textures look really ugly". A boulder looked like static on a screen and the temple's marble like
camouflage: there was no drawing in it. `render/paint.js` now paints six tiles at start-up (rock, marble, plaster, earth,
bark, wood), 32 texels to the metre, in a few tones, as shapes. A texel grown with distance takes the mean of what it
covers (its mip level), so a wall keeps its colour and calms down by itself far off. Random tones stay only on small or
plain things (cloth, plants, fur, tools), weaker than before.

## Left as it is, and why

- **Rain streaks and wind lines**: a pixel or two wide already.
- **The silhouettes of clouds**: their edges are the models' own; only the light on them is in squares.
- **Dark coats (the boar)**: the squares are there, but the coat is nearly black.
- **Rock's cracks at the lair** read less than they did in the middle distance, under the squares.
