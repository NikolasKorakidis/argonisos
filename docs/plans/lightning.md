# Lightning: the plan

> Status: done (29 Nov): the strikes are rebuilt in `world/lightning.js` (the channel, its strokes, the light it throws,
> thunder), drawn by the storm wall's bolt pass (`stormwall.js`); the impact is `render/bossblows.js` `boltFx`. "Not
> done, worth doing later" is still open.

Our own summary, November 2026. The player asked for lightning "as good as the best in games": the strikes are seen a
lot, in the weather's thunderstorms, in Zeus's storm wall, in the boss fights and in Zeus's bolt on a slain boss. This
page lists what a real flash does, how games and papers draw one, and what we built. Public sources only.

## What a real cloud-to-ground flash does

From high-speed footage (the US National Weather Service's slow-motion clips, filmed at 4,000 frames a second) and the
NWS and NOAA lightning pages:

- **Stepped leader.** A faint, heavily branched channel works its way down from the cloud in jerks, many tips at once,
  over some 7 to 50 ms. It is dim: the eye barely sees it. Near the ground, upward streamers rise from what stands
  there (trees, roofs, the ground itself) to meet it.
- **Return stroke.** The first tip to connect discharges the whole channel: a blinding surge runs up it in microseconds.
  The branches that had grown light up with it, fainter, and die first; the main channel stays lit longest.
- **Subsequent strokes.** After a pause of some 20 to 80 ms a dart leader runs down the same channel, smoothly and much
  faster, and another return stroke follows, usually without branches. A typical negative flash has 3 or 4 strokes in
  all, some a dozen; the flash lasts 0.2 to 0.5 s. That is the flicker: the eye can just resolve the gaps. Some strokes
  carry a continuing current, a dimmer glow lasting tens of milliseconds more.
- **Colour.** The channel is so hot that its core is white (incandescence); the air round it glows with nitrogen's
  emission lines, which are blue, and violet where there is moisture (hydrogen's lines). So: a white core in a
  blue-violet glow.
- **The air and the eye.** Rain and haze scatter the light into a wide soft halo round the channel (the "atmospheric
  point spread function" Kim and Lin convolve their bolts with); a far bolt is thin and hazy, a near one has a halo
  metres wide. The cloud is lit from inside, the land for a split second, and the channel lingers on the eye a moment
  after it has gone.
- **In-cloud and cloud-to-cloud flashes** are the commonest: the cloud flickers from within, and now and then a
  branching channel crawls along the cloud base ("spider" lightning).

## How it is drawn in games and papers

- **The shape.** Midpoint displacement (halve each segment, push the middle aside by a share of its length, again and
  again) gives a jagged path at every scale; Michael Hoffman's tutorial (Tuts+, "How to Generate Shockingly Good 2D
  Lightning Effects") uses sorted random points pulled towards their neighbours, branches forking 30° off at 3 to 5
  places, each the rest of the length. Reed and Wyvill (SIGGRAPH 1994) grow the channel segment by segment, each turning
  about 16° from the last, and branch it at random. Physically based methods (the dielectric breakdown model: Kim and
  Lin, Pacific Graphics 2004 and IEEE TVCG 2007; a cheap 2D take of it on Game Developer, "Rendering lo-fi lightning")
  grow a tree towards the ground through a field, which gives the leader's look for free but needs a grid solve; least-
  cost paths (Xu and Mould) give dendritic shapes cheaply. Space colonisation (Runions et al. 2007) is a tree method,
  not used for lightning in what we found.
- **The look.** Every game method found draws the channel as camera-facing ribbons with a bright, near-white core and a
  wider coloured glow (blue to violet), added together (additive blending), so overlaps brighten; Unreal's Niagara beam
  guide uses ribbons with a short lifetime so the bolt flickers. The glow is the bloom's and the halo's job together.
- **Games.** No official breakdown of Valheim's, Red Dead Redemption 2's, Ghost of Tsushima's or God of War's lightning
  was found. What players and reviews describe of them: a storm's strikes light the whole land for a split second and
  the clouds from within (Valheim, RDR2), bolts that strike near you and set the grass alight (Ghost of Tsushima), a
  god's bolt heavier than any storm's (God of War's Zeus). VFX artists add the "seasoning": sparks, flares and a light
  at the impact (Sokolov on 80.lv).

## What we built

`world/lightning.js`, one system for every strike, drawn in the storm wall's bolt pass (after the atmosphere, before the
bloom, hidden behind what stands in front of it).

- **The channel.** A main channel from the cloud to the ground, jagged at every scale (midpoint displacement, coarse
  meanders then fine kinks), with branches forking off down and away (two generations, more and longer on bigger
  bolts), each tapering to its tip; near the ground a few upward streamers. One continuous ribbon per line (each point
  turned by its own tangent, so the joints neither gap nor double up), written into a buffer made at load, a slot per
  bolt (6), only that slot sent to the card.
- **Its timing.** Each point knows when the leader reaches it: the leader steps down over 60 to 100 ms (stylised: the
  real 20 ms is one frame), faint with brighter tips, the branches growing with it; whatever had grown when it touched
  down lights in the first return stroke. Then 2 to 4 strokes (boss bolts 3 to 5, Zeus's 5) 40 to 130 ms apart along
  the main channel only, the branches lit by the first alone and dying sooner; some carry a continuing current. A short
  flicker in the cloud first (the build-up), and after the last stroke the channel lingers violet on the eye for a few
  tenths of a second (the afterimage).
- **Its look.** A thin white-hot core (never thinner than about a pixel, dimmer for it), a blue-violet glow and a wide
  faint halo; brighter low down, flickering along its length. Far off it is thinner, hazier and dimmer, and inside the
  player's mist its foot fades into it. The top melts into the cloud. Close by, the core and glow are held to a few
  pixels (a lens sees a near channel's glow as a few degrees, not metres) and the segments are split finer until none
  is longer than some 15 pixels. The ribbons are blended by the brighter of bolt and scene, not added: added, the
  overlapping glows of a jagged channel close by piled up into a white blaze that hid the bolt (our first try).
- **The light.** The cloud round the strike lights from within (the storm clouds' and the wall's shaders), the sky and
  the fog flare towards it, the land is lit cold and bright by the sky's light, and a strike close by lights the ground
  round its foot (a point light following the strokes) and all but blinds you. Each stroke flickers all of it.
- **The impact** (strikes within a few hundred metres, and every boss bolt): a flare where the channel meets the ground,
  a burst of white sparks, stone and earth, a ring of dust, smoke and embers rising a while, cracks glowing white-blue
  then orange, and a scorch that fades over 15 to 25 s (bossblows.js).
- **Its weight.** Everyday storm strikes as above; in-cloud flashes subtle (the cloud flickering, now and then a faint
  channel crawling along the cloud base); boss-fight bolts thicker, brighter, with more strokes and a bigger impact,
  their return stroke landing exactly when the blow does; Zeus's bolt the heaviest of all.
- **Thunder** as before, from where it struck at the speed of sound, now counted from the return stroke.
- **Reduce flashing** dims the flashes, the scene's light and the afterimage, fewer and slower strokes, nothing
  blinds; the bolt itself stays clearly visible.
- **Cost.** Nothing allocated per strike but the path's points; no program made at strike time (the pass is drawn once
  under the loading screen); the pass and the depth it keeps run only while a bolt is lit.

## Not done, worth doing later

- Bolts on Low (no post passes): the channel is drawn only in the storm wall's pass.
- Strikes hitting tall things (trees, roofs) in preference to open ground, and setting the grass alight.
- A dart leader visibly running down before each later stroke (it lasts under a millisecond in life).

## Sources

- NWS, "Lightning science: slow-motion flashes": https://www.weather.gov/safety/lightning-science-slow-motion-flashes
- NWS, "Dart leaders and subsequent return strokes": https://www.weather.gov/safety/lightning-science-dart-leaders
- National Academies, *The Earth's Electrical Environment* (1986), chapter on lightning: https://books.nap.edu/read/898/chapter/21
- Webexhibits, "Causes of Color: lightning": https://www.webexhibits.org/causesofcolor/4.html; Wikipedia, "Ionized-air glow"
- M. Hoffman, "How to Generate Shockingly Good 2D Lightning Effects" (Tuts+):
  https://code.tutsplus.com/how-to-generate-shockingly-good-2d-lightning-effects--gamedev-2681t
- T. Reed and B. Wyvill, "Visual simulation of lightning", SIGGRAPH 1994
- T. Kim and M. Lin, "Physically based animation and rendering of lightning" (Pacific Graphics 2004) and "Fast animation
  of lightning using an adaptive mesh" (IEEE TVCG 2007): https://gamma.cs.unc.edu/FAST_LIGHTNING/
- "Rendering lo-fi lightning", Game Developer: https://gamedeveloper.com/programming/rendering-lo-fi-lightning
- Epic Games, "How to create a beam effect in Niagara":
  https://dev.epicgames.com/documentation/unreal-engine/how-to-create-a-beam-effect-in-niagara-for-unreal-engine
- 80.lv, "Creating a lightning strike effect in UE4": https://80.lv/articles/creating-a-lightning-strike-effect-in-ue4
- Runions, Lane and Prusinkiewicz, "Modeling trees with a space colonization algorithm" (2007):
  https://www.algorithmicbotany.org/papers/colonization.egwnp2007.pdf; Xu and Mould on least-cost paths:
  https://gigl.scs.carleton.ca/papers/lightning2.pdf
