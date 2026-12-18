# Moving to the latest three.js: what it takes and what it costs

> Status: investigated 18 December 2026, on the branch `three-r187` (not merged, not pushed). Step A (three r187, still
> WebGLRenderer) runs there and looks like r160. Step B (WebGPU and TSL) is an estimate, with a small proof that isn't
> in the repository.

## The short answer

- **The latest three on WebGL: yes, and the work is done on the branch.** 16 source files changed, 88 lines in and 60
  out. The game loads, plays, and matches r160's pictures on all four quality presets.
- **WebGPU and TSL: possible, but it is a rewrite of every shader the game has**, about 180 KB of GLSL in 33 files.
  Estimate: 62 to 80 working days to get back to today's look, before any gain.
- **Recommendation: merge r187 on WebGL once the checks under "Before merging" are done. Don't start the WebGPU
  port now.** If the far view later needs what only WebGPU gives, do it in the stages at the end.

## 1. How much of three's insides the game depends on

Counted on `main` at 3dbfa85 (r160):

| What | Files | Uses | Notes |
|---|---|---|---|
| `onBeforeCompile` patches | 18 | 46 | wetness, pixel, rock, wood, trees (wind, leaves), terrain, grass, vegetation, impostors, hero look, built-piece batches, ground cut, Labyrinth fall, occlusion fade, structures, river, pickups, anim stage |
| `customProgramCacheKey` | 17 | 38 | the shared program keys from the perf audit |
| `#include <chunk>` replaced or added | 22 | 160 | 26 different chunks; most used `color_fragment` (18), `tonemapping_fragment` (17), `begin_vertex` (16), `project_vertex` (14) |
| `ShaderChunk` rewritten globally | 2 | 11 | core.js: the custom tone map with its grade, the sun's two cascades in `shadowmap_pars_fragment`, `lights_fragment_begin` and `lights_fragment_end` (the sky's light cut in shade) |
| Own `ShaderMaterial`s | 17 | 30 | sky dome, clouds, storm wall (a ray-marched volume) and its rings, rain, wind lines, fireflies, motes, GPU particles (`emit.js`), boss aura and blows, sea, river (refraction, SSR, falls), impostor baking, the environment copy, lightning |
| GLSL in strings | 33 | ~180 KB | biggest: atmosphere 26 KB, river 17 KB, storm 16 KB, clouds 10 KB, boss fx 9 KB, rock 8 KB, hero look 8 KB, wood 7.5 KB |
| `EffectComposer` and passes | 4 | 18 | RenderPass, the game's AtmospherePass (mist, haze march, AO, shafts, flecks, sea SSR, focus, grade, vignette), UnrealBloomPass with the lens dirt folded into its composite, OutputPass |
| `WebGLRenderTarget` | 7 | 9 | scene buffer with depth texture, shelter maps, impostor atlas, river grab, storm noise, sky keeping |
| Shadow internals | 4 | — | `renderer.shadowMap.render` replaced (per-light layers, casters lists, the far map cached), shadow maps read as RGBA-packed depth in atmosphere, river and motes |
| PMREM internals | 1 | 2 | `pmrem._allocateTargets` overridden to keep two bake targets; the bake copied texel by texel |
| Raw WebGL | 4 | 6 | `getContext()`: GPU timer queries, `gl.finish` in the perf suite, `MAX_SAMPLES` |
| Light units, colour | 17 (colour) | 56 | No `useLegacyLights` or `physicallyCorrectLights` anywhere, so the light units needed nothing; nor did the colour spaces |
| `envMapIntensity` on a material | 5 | 21 | means something else since r160: see breakage 10 |

Also on three: `legacy/` (both prototypes load `vendor/three`), the dev pages (`dev/index.html`, `dev/anims.html`) and
`tools/assets/fbx.html`, which mixes `vendor/three` with `node_modules/three/examples` (still 0.160 in `package.json`).

## 2. Step A: three r187 with WebGLRenderer

`vendor/three/three.module.js` is r187's, which now imports `three.core.js` beside it; the import map is unchanged. The 20
add-on files are r187's too, but for `Sky.js`, kept at r160's. The game uses it only to bake the sky's light, and the new
one has no gamma curve, clouds of its own and a far brighter sun disc, which lit the world wrongly.

### What broke, and the fixes

| # | Broke | Why | Fix |
|---|---|---|---|
| 1 | The game stopped at load, at its own guard in `core.js` | three's shadow line has a new argument | The line is found by a pattern |
| 2 | The sun's two cascades | Shadow maps are now depth textures read through a comparing sampler; `PCFSoftShadowMap` is gone | `SUN_SHADOW` rewritten for `sampler2DShadow`. Such a sampler can't give the depth, so how high a caster stands comes from two more looks, 3 m and 8 m up |
| 3 | The game stopped in `sky.js` | The sky's light (PMREM) is now a cube, not a flat atlas | Our copy of it is drawn face by face and level by level |
| 4 | An error each frame in `grass.js` | `copyTextureToTexture` takes its arguments in another order | Reordered |
| 5 | The woods' haze, the sun flecks, the river's shade and the motes would have read an empty texture | They read the shadow maps' colour; the depth is now in `depthTexture` | `sampler2DShadow` in `atmosphere.js`, `river-water.js` and `ambient.js` |
| 6 | The picture flat and washed out | r187's `OutputPass` applies a custom tone map; r160's ignored it | `OutputPass` drawn without tone mapping, as before |
| 7 | Lens dirt and rings over everything | The bloom is added differently, about five times as strong for the same setting | Strength 0.18 squared; the lens light no longer divided by the bloom's alpha |
| 8 | After the giant forest, shade almost black everywhere, for good | `giantwood.js` multiplied `scene.environmentIntensity` each frame. r160 has no such property, so it did nothing; r187 has, and nothing reset it | Line removed (`sky.js` already dims that light there) |
| 9 | A warning that `Clock` is deprecated | Replaced by `Timer` | `Timer` in `main.js` and the dev pages |
| 10 | Ground, marble and the Labyrinth's stone pale; the weather suite failed ("soaked ground is darker") | A material's `envMapIntensity` now counts only if it has an `envMap` of its own, so materials set to 0.3 to 0.5 of the sky's light took all of it | Such materials are handed the scene's environment as their own (`sky.js`) |
| 11 | Leaves, bark and cypresses with a grey sheen, the picture about 10 in 255 brighter by day | three now looks up a surface's reflection at a glancing angle in a table instead of r160's formula | r160's formula put back (`core.js`); take it out to see three's newer, more accurate one |
| 12 | Every lightning flash left the world brighter, for good | `lightning.js` added to `scene.environmentIntensity`, the same trap as 8: after one load in a thunderstorm the light stood at 4.3 times what it should be | Line removed |
| 13 | Capsules (the statues' limbs) half as round | `capSegments` now counts one end, not both | Doubled in the five places and two dev stand-ins that use them. Cones also lose the empty triangles at their tip, which changes no shape but does change the sites' fingerprint: recorded again |

Only 1, 3, 4 and 9 said anything in the console. The rest showed in the pictures, in a fingerprint, or only after walking
somewhere or waiting out a storm. Number 12 passed the visual suite and the quick suites, and was found only by comparing
the two versions from several fresh loads. After it, every name three has added since r160 was checked against what the
game sets: `environmentIntensity` was the only trap of that kind.

Times, by the clock: 1 to 5 and 9 took about eight minutes from swapping the files to a clean load; 6 to 8 another
twenty; 10 and 11 were found two hours later, from the weather suite's failure, and took about ten; 12 and 13 took
another hour, nearly all of it finding them. Nearly all the
afternoon went on waiting for test runs on a loaded machine.

Number 6 is worth knowing for the art: **on Medium, High and Ultra the AgX tone map and grade in `core.js` have never
run**, on r160 either. Only Low uses them.

### How it looks

r187 against r160, both shot the same afternoon (not against the stored baselines, which r160 itself misses here: the
giant forest by 31%, the grove by 3.9%):

| Place | Pixels changed | Mean shift (of 255) | Brightness r160 → r187 |
|---|---|---|---|
| meadow | 0.1% | 1.0 | 119.5 → 120.1 |
| grove | 1.9% | 3.3 | 74.5 → 75.0 |
| forest | 0.2% | 2.0 | 62.6 → 63.2 |
| giant forest | 1.4% | 3.6 | 71.9 → 73.1 |
| temple | 0.2% | 1.5 | 95.9 → 96.2 |
| Labyrinth | 0.1% | 0.8 | 134.1 → 133.9 |
| summit | 0.1% | 0.7 | 134.0 → 134.1 |
| golden hour | 0.0% | 2.9 | 40.1 → 41.3 |
| night | 0.1% | 0.6 | 18.9 → 18.9 |

All nine are inside the suite's own limits (2% and 4). These are on High. In a wood at noon, in the morning and at night,
the middle of the picture on Low, Medium, High and Ultra differs by 2.0 in 255 at most, with the brightness within 0.6.
Not compared by picture: the boss fights, a storm while it rages, and the inside of the caves.

### Performance

**No measurable difference.** The `perf` suite (High, 1280 × 720), two runs of each in turn, on a nearly idle machine
(load average 2 to 7). Milliseconds to draw a frame uncapped, then frames per second:

| Place | r187, load 2.2 | r160, load 5.9 | r187, load 5.9 | r160, load 7.4 |
|---|---|---|---|---|
| meadow | 1.76 / 60 | 1.51 / 60 | 1.77 / 60 | 1.71 / 60 |
| forest | 2.95 / 54 | 3.84 / 45 | 3.79 / 42 | 3.74 / 40 |
| giant forest | 1.46 / 53 | 1.53 / 48 | 1.61 / 45 | 1.49 / 43 |
| temple | 2.71 / 60 | 2.21 / 60 | 2.33 / 60 | 1.99 / 60 |
| Labyrinth | 2.67 / 60 | 2.08 / 60 | 2.18 / 60 | 2.07 / 60 |
| summit | 2.84 / 60 | 4.10 / 59 | 3.49 / 60 | 4.44 / 54 |
| night | 2.81 / 56 | 3.17 / 52 | 2.98 / 52 | 3.26 / 46 |
| forest walk: frames over 50 ms, worst | 2, 117 ms | 1, 50 ms | 1, 67 ms | 14, 50 ms |

The frame rates fall from left to right whichever version is running: that is the machine warming up or getting busier, not
three. The temple and the Labyrinth read a little slower on r187 in both pairs (0.1 to 0.6 ms), the summit a little faster
(0.6 to 1.3 ms); two runs are too few to call either real.

- The work is the same: equal draw calls and triangles at every place (the forest's 491 and 3.41 million, for instance).
  Only the first r187 run's night differed, 435 draws against 463.
- No hitches from shader compiles: `perf-steady` links no program on r187, and a second round of the walk adds no memory.
- Loading on High, six times each in turn on a busy machine (load 20 to 35): 20 to 77 s on r160, 20 to 62 s on r187.

### Tests

On the final code, unless said otherwise:

- `npm run check`: all passed, the world's fingerprint unchanged.
- `perf` and `perf-steady`: 31 of 31 on one r187 run, 30 of 31 on the other (the forest, 54 fps but with its slowest
  frames at 33 ms; r160 passed both times). `light`, `combat`, `creatures` and `structures`: all passed.
- `skeletons`: one failure, then 20 of 20 the second time; r160 failed another of its checks the same evening.
- `visual` against the stored baselines: the grove and the giant forest fail, as they do on r160.
- The quick suites were run in full before fixes 10 to 13: 806 passed, 3 failed (flicker, weather, sites, all since put
  right). On the final code only those and the suites for the presets, Olympos and the river were run again: 62 of 63. The
  miss was the title's shimmer, once, with another suite running beside it; alone it passed four times out of four, as on
  r160. **The whole quick set has not been run again on the final code.**

### Before merging

- Run `npm run test:quick` once more on the final code (well over an hour on a busy machine).
- Play a boss fight and a thunderstorm, and go into a cave: nobody has looked at those on r187.
- `package.json` still has `three` 0.160.0. `tools/assets/fbx.html` takes its add-ons from there and its core from
  `vendor/`, so it now mixes the two versions: bump it, `npm install`, and convert one model to check. The FBX loader
  also turns Z-up files upright by itself since r184.
- The two prototypes in `legacy/` and the two dev pages opened on r187 with no errors; nobody has played them.

### What r187 offers on WebGL

- `BatchedMesh`, with a geometry chosen per instance: a level of detail per tree in one batch.
- `scene.environmentIntensity`: could replace part of `sky.js`'s copy of the sky's light.
- `compileAsync` no longer trips over a material disposed while it waits, the reason `main.js` avoids it.
- `SunLight`, an add-on with two shadow cascades built in, for both renderers.

## 3. Step B: WebGPURenderer and TSL

`WebGPURenderer` draws node materials only. It converts the standard materials itself, but has **no support for
`ShaderMaterial`, and ignores `onBeforeCompile`** (checked in r187's source). Nearly all of the game's look lives in those
two, and would be written again in TSL, three's shader language in JavaScript.

**Browsers.** It need not drop any: the renderer falls back to WebGL 2 by itself, with the same TSL. The far-view gains
do need WebGPU. By web.dev's table of November 2025, the latest I found, that means Chrome and Edge on Windows, macOS,
ChromeOS and Android 12+; Safari 26; Firefox on Windows and on Apple-silicon Macs. Linux, Firefox on Android and on
Intel Macs were still in progress. Check again before deciding.

### Piece by piece

| Part | TSL equivalent | Kind of work | Days |
|---|---|---|---|
| Renderer, loop, colour, tone map (the grade is a `toneMappingNode`), info and GPU timing (`trackTimestamp` in place of the raw timer queries), lost device in place of lost context, resolution scaling | direct | port | 3-4 |
| The material patches (46 hooks: wetness, pixel, rock, wood, wind and leaves, terrain, grass, hero look, batch glow, fades, Labyrinth fall, ground cut) | `colorNode`, `normalNode`, `roughnessNode`, `positionNode`, `opacityNode` on node materials; patches compose as nodes, no program keys needed | rewrite, but simpler than now: chaining is what TSL is for | 10-13 |
| The sun's two cascades, the sky's light cut in shade, the far map drawn only when you move, the near-only casters, the fire's casters list | `SunLight` + shadow nodes for the cascades; the sky cut needs a custom lighting model; `autoUpdate`/`needsUpdate` still work, so the far map can stay cached; the casters lists have no hook like our `shadowMap.render` patch | rewrite and redesign | 5-7 |
| The game's own shaders (30): sky dome, clouds, storm wall and rings, sea, river, impostor baking, lightning | TSL by hand; the storm's ray march and the river's refraction and SSR are the big ones | rewrite | 16-20 |
| Particles (rain, wind lines, fireflies, motes, `emit.js`, boss aura and ash) | compute shaders with storage buffers: better than now | rewrite | 5-6 |
| Post: the atmosphere pass (mist, haze march, AO, shafts, flecks, sea SSR, focus, grade), bloom and lens dirt, output | `RenderPipeline` (PostProcessing's new name since r183) with `pass()`, and three's own `bloom`, `GTAONode`, `GodraysNode`, `SSRNode`, `DepthOfFieldNode`, `lensDirt` where they fit; the haze march and mist by hand | rewrite | 9-11 |
| The sky's light (PMREM bake and its tint), shelter maps, grass maps, impostor atlas, river grab | render targets and `pmremTexture` nodes | port | 3-4 |
| Warm-up and hitch rules (`docs/plans/perf-audit.md`) | `compileAsync`, pipeline cache: all the program-key work starts again on a different model | redo and measure | 2-3 |
| Tests (the perf suite calls `gl.finish`, snippets read WebGL state), dev pages, asset browser | — | port | 3-4 |
| Matching the look to the baselines, place by place, and perf tuning | — | — | 6-8 |
| **Parity** | | | **62-80** |

These are working days for one developer who knows the code, and they are judgement, not measurement: they come from the
inventory above and the size of each shader. Add a quarter for surprises.

### What it would buy for the far view

Our distant trees are already octahedral impostors blending three views, with depth on Ultra, so the impostors themselves
would gain little. The gain is in not drawing what can't be seen:

- **Culling on the GPU**: a compute pass tests each tree against the view and the last frame's depth and writes the draw
  calls. `veg.cull`'s packing leaves the CPU, and trees behind a hill cost nothing. Guess: 6 to 8 days after parity.
- **Detail chosen per cluster, Nanite's way**, for rocks, ruins and mountains: no bands that pop. Research, 10 days or
  more.

Two projects show it. [threejs-nanites](https://github.com/VictorZakharov/threejs-nanites) does both
and reports 2.4 to 10.3 ms of GPU time, on an RTX 4070 Ti.
[threejs-impostor-trees](https://github.com/bkhan23544/threejs-impostor-trees) claims a million impostors at 60 fps on an
M1, but its shaders are raw WGSL, not TSL, so it is something to learn from rather than to take in. These are their
authors' figures; neither was run here.

### The proof

The pack's far oak, 20,000 of them with the sun's shadow and a simple sway written in TSL, drew in headless Chrome on
both backends from the same code. One run each on a loaded machine gave 60 ms a frame on WebGPU and 71 ms on WebGL 2 for
25.5 million triangles: too close, and too noisy, to call a difference. The leaves came out white, as the proof doesn't
load their texture. It shows that the models, instancing and shadows carry over; it says nothing about the game's own
shaders.

## 4. Risks

- **Silent changes.** Nine of the thirteen breakages gave no message. Trust the pictures and a walk round the island.
- **Two patches now hold r160's look in place** (10 and 11). They are the first suspects at the next upgrade.
- **Leaning on internals.** Every jump will break some of section 1. Smaller, more frequent upgrades are cheaper.
- **The port would double the work while it lasts**: every shader changed on WebGL meanwhile is changed twice, and the
  hitch rules of the perf audit would have to be learnt again for another way of compiling.

## 5. Recommendation

1. **Merge Step A** after the checks under "Before merging".
2. **Improve the far view on WebGL first.** `BatchedMesh` and the existing impostors have room, and the work carries over.
3. **Port to WebGPU only if that isn't enough**, behind a `?webgpu` switch: the renderer, standard materials and three's own
   post nodes first; then the material patches, family by family; then the game's own shaders, particles first; the GPU
   culling last. Stop after the first stage if the frame times don't justify the rest.
