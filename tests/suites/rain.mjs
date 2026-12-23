// The rain must cost next to nothing (the user on a high-end Windows PC, 19 Dec 2026: "some lags when it's raining").
// Counts, not timings, so they hold on any machine: in a base of nearly a thousand pieces, what each frame draws in the
// rain against clear weather; how often the two shelter maps (wetness.js) are drawn, standing still, walking and as you
// build; that a roof just built still shelters within half a second; that a first storm links no shader and bakes no sky;
// and that round after round of rain, lightning and walking leaves nothing behind.
// (a village of houses of some 33 pieces each, with fires in every third and torches by every second)
const VILLAGE = `const F4 = [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]], list = []; let uid = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const ox = 40 + (i - 2.5) * 10, oz = -60 + (j - 2) * 12; let y = -1e9; for (const a of [-3, 0, 3]) for (const b of [-3, 0, 3]) y = Math.max(y, AG.heightAt(ox + a, oz + b)); y += 0.1;
    const put = (id, x, yy, z, r = 0) => list.push({ uid: 'pc' + (90000 + uid++), id, x: ox + x, y: y + yy, z: oz + z, rot: r, hp: 100 });
    for (const [x, z] of F4) { put('floor', x, 0, z); put('floor', x, 3, z); } for (const yy of [0, 3]) { put('wall', -1.5, yy, -3); if (yy) put('wall', 1.5, yy, -3); else { put('doorframe', 1.5, 0, -3); put('door', 0.8, 0, -3); }
      put('wall', -1.5, yy, 3); put('wall', 1.5, yy, 3); for (const z of [-1.5, 1.5]) { put('wall', -3, yy, z, Math.PI / 2); put('wall', 3, yy, z, Math.PI / 2); } }
    for (const x of [-1.5, 1.5]) { put('roof63', x, 6, -3, Math.PI); put('roof63', x, 6, 3); } put('end63', -3, 6, 0, Math.PI / 2); put('end63', 3, 6, 0, Math.PI / 2);
    if ((i + j) % 3 === 0) put('campfire', 0, 0.05, 0); if ((i + j) % 2 === 0) put('torchStand', 2, 0, -2); put('chest', -2, 0.05, 2); }
  B.load(list);`;
// (each frame's draws, program switches and shader look-ups, ms of them; three asks a material's customProgramCacheKey once at every look-up)
const FRAMES = `const rec = async (n, f) => { const a = []; let c = { ...window._c }; for (let i = 0; i < n; i++) { f?.(i); await frames(1); const q = { ...window._c }; a.push({ draws: q.draws - c.draws, look: q.look - c.look, fb: q.fb - c.fb }); c = q; } return a; }, mid = (a, k, p = 0.5) => a.map((x) => x[k]).sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];`;
const key = (type) => `dispatchEvent(new KeyboardEvent('${type}', { code: 'KeyW' }));`;
// what the shaders read from the shelter map over (x, z): the height of the cover, or under -1e5 for none
const COVER = `const W = await import('/src/world/wetness.js'), T3 = AG.THREE; const _rt = new T3.WebGLRenderTarget(1, 1, { type: T3.FloatType }), _at = { value: new T3.Vector2() }, _sc = new T3.Scene(), _q = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ uniforms: { ...W.WET_U, at: _at }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: W.SHELTER + 'uniform vec2 at; void main() { gl_FragColor = vec4(coverTop(uShelter, at), coverTop(uCanopy, at), 0.0, 1.0); }' })); _q.frustumCulled = false; _sc.add(_q);
  const coverAt = (x, z) => { _at.value.set(x, z); const r = AG.renderer, o = r.getRenderTarget(), px = new Float32Array(4); r.setRenderTarget(_rt); r.render(_sc, new T3.Camera()); r.readRenderTargetPixels(_rt, 0, 0, 1, 1, px); r.setRenderTarget(o); return px; };`;
const settle = `await until(() => AG.terrain.pending === 0 && !AG.veg.nearDirty && [...AG.veg.near.values()].every((c) => c.items), 60000);`;

export default {
  name: 'Rain',
  slow: true,
  viewport: { w: 960, h: 540 },
  async run(t) {
    await t.eval(`AG.S.timeScale = 0; AG.S.time = 0.4; AG.S.freeBuild = true; AG.snapWeather(); for (const c of [...g.creatures.list]) g.creatures.remove(c); g.owl.update = () => {}; g.owl.o.g.visible = false;
      const R = await import('/src/render/core.js'); R.ADAPT.on = false; if (R.ADAPT.k !== 1) { R.ADAPT.k = 1; R.setScale(); }
      const c = window._c = { draws: 0, links: 0, look: 0, fb: 0 }, G = WebGL2RenderingContext.prototype, w = (n, k) => { const o = G[n]; G[n] = function (...a) { c[k]++; return o.apply(this, a); }; };
      for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) w(n, 'draws'); w('linkProgram', 'links'); w('bindFramebuffer', 'fb');
      for (const M of [AG.THREE.MeshDepthMaterial, AG.THREE.MeshDistanceMaterial]) M.prototype.customProgramCacheKey = function () { c.look++; return AG.THREE.Material.prototype.customProgramCacheKey.call(this); };
      AG.teleport(-220, 360, 2.2, -0.12); await sleep(3000); ${settle} return true;`);

    // ---- the first storm, in the open
    const storm = await t.eval(`${FRAMES} await frames(30); const calm = await rec(60), l0 = window._c.links; AG.setWeather('heavyRain'); const coming = await rec(150); AG.snapWeather(); await frames(30); AG.setWeather('thunder'); AG.snapWeather(); AG.WEATHER.boltT = 0.2; const Lg = await import('/src/world/lightning.js');
      const s = P.pos; Lg.strike({ at: new V(s.x + 60, AG.heightAt(s.x + 40, s.z) + 230, s.z), ground: new V(s.x + 40, AG.heightAt(s.x + 40, s.z), s.z) }); await rec(120); AG.setWeather('clear'); const going = await rec(150); AG.snapWeather();
      return { links: window._c.links - l0, calm: mid(calm, 'draws'), coming: mid(coming, 'draws', 1), going: mid(going, 'draws', 1), over: [coming, going].map((l) => l.filter((f) => f.fb > mid(l, 'fb') + 12).length), fb: mid(coming, 'fb') };`);
    t.metric('the first rain and thunderstorm', `${storm.links} programs linked · a frame draws ${storm.calm} in clear weather, at most ${storm.coming} as the rain comes in and ${storm.going} as it goes`);
    t.check('the first rain and the first thunderstorm link no shader program', storm.links === 0, `${storm.links} linked`);
    // (the sky's light was baked again some thirty times at every change of weather, some forty targets each)
    t.check('as the weather turns, next to no frame draws much more than usual (no bake of an unchanged sky)', storm.over[0] + storm.over[1] <= 4, `${storm.over} of 300 frames went through a dozen targets more than the usual ${storm.fb}`);

    // ---- a big base in the rain
    await t.eval(`AG.teleport(40, -52, 0, -0.1); await sleep(2500); ${VILLAGE} ${settle} AG.snapWeather(); await sleep(4000); return true;`);
    const base = await t.eval(`${FRAMES} const W = await import('/src/world/wetness.js'); const clear = await rec(90); AG.setWeather('heavyRain'); AG.snapWeather(); g.weatherRain = () => 1; await frames(60); await sleep(1500); const r0 = W.SHELTER_MAPS.redraws, rain = await rec(240), still = W.SHELTER_MAPS.redraws - r0, worst = mid(rain, 'draws', 0.99), fires = (await import('/src/render/lights.js')).FIRE_SHADOW.casters;
      const p0 = P.pos.clone(), r1 = W.SHELTER_MAPS.redraws; ${key('keydown')} await until(() => Math.hypot(P.pos.x - p0.x, P.pos.z - p0.z) > 28, 20000); ${key('keyup')} const far = Math.hypot(P.pos.x - p0.x, P.pos.z - p0.z), walk = W.SHELTER_MAPS.redraws - r1;
      return { pieces: B.placed.length, clear: mid(clear, 'draws'), rain: mid(rain, 'draws'), look: +(rain.reduce((a, f) => a + f.look, 0) / rain.length).toFixed(1), still, walk, fire: fires, shed: worst, far: Math.round(far), V: AG.veg.nearV };`);
    t.metric('a base in heavy rain', `${base.pieces} pieces · ${base.clear} draws a frame in clear weather, ${base.rain} in the rain (the fullest frames ${base.shed}, the fire's shadow from ${base.fire} casters) · shelter maps drawn ${base.still} times in 240 frames standing still, ${base.walk} walking ${base.far} m · ${base.look} look-ups of a shadow's program a frame`);
    t.check('heavy rain adds next to no draws to a frame of a big base', base.pieces > 850 && base.rain <= base.clear + 40, `${base.clear} → ${base.rain}`);
    // (each of the fire's six faces drew every batch of pieces the light could reach: 1,200 draws, every other frame)
    t.check('by a fire in the base, its shadow draws the pieces round it as a few meshes, not as batch after batch', base.fire > 0 && base.fire <= 40 && base.shed <= base.rain + 260, `${base.fire} casters, the fullest frames ${base.shed} draws`);
    t.check('standing in the rain, the shelter maps are not drawn again while nothing over you changes', base.still <= 1, `${base.still} times in 240 frames`);
    t.check('…and walking, only every dozen metres or so (and as trees come in)', base.walk <= 10, `${base.walk} in ${base.far} m`);
    t.check('a base\'s doors among its batches send no shadow material looking its program up every frame', base.look < 6, `${base.look} a frame`);

    // ---- what is built shelters at once, and stops when it is gone
    await t.step('a roof just built keeps the rain off within half a second, and no longer once it is taken down', `${COVER} AG.teleport(-220, 360, 2.2, -0.12); ${settle} await sleep(1500); const x = P.pos.x + 3, z = P.pos.z + 3, gy = AG.heightAt(x, z), before = coverAt(x, z)[0], held = [B.place('wall', new V(x, gy, z + 1.5), 0), B.place('wall', new V(x, gy, z - 1.5), 0)]; await sleep(1000);
      // (the half second by the game's own clock: a busy machine's frames are held to a twentieth of a second each)
      const wait = async (f) => { let s = 0, last = performance.now(); while (s < 3) { if (f()) return s; await frames(1); const n = performance.now(); s += Math.min(0.05, (n - last) / 1000); last = n; } return 99; };
      const r0 = W.SHELTER_MAPS.redraws, p = B.place('floor', new V(x, held[0].pos.y + 3, z), 0), on = await wait(() => Math.abs(coverAt(x, z)[0] - p.pos.y) < 0.6), n = W.SHELTER_MAPS.redraws - r0; B.remove(p, false); const off = await wait(() => coverAt(x, z)[0] < -1e5); for (const w of held) B.remove(w, false);
      return (before < -1e5 && on <= 0.5 && off <= 0.5 && n <= 2) || JSON.stringify({ before, on, off, redraws: n });`);
    await t.step('a door that swings is seen by the shelter map; pieces in a batch are drawn by it without their own meshes in the world', `${COVER} AG.teleport(40, -52, 0, -0.1); ${settle} await sleep(1500); const d = B.placed.find((q) => q.def.door && Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) < 20), r0 = W.SHELTER_MAPS.redraws; B.setDoor(d, !d.state.open);
      const seen = await until(() => W.SHELTER_MAPS.redraws > r0, 4000), roof = B.placed.find((q) => q.id === 'roof63' && Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) < 20), c = coverAt(roof.pos.x, roof.pos.z);
      return (!!seen && c[0] > roof.pos.y - 2 && roof.obj.parent === B.still) || JSON.stringify({ seen: !!seen, c: [...c], y: roof.pos.y });`);

    // ---- where the drops come down (the user, 21 Dec: "pixelated droplets… 6 pixels max each"): one draw for them all, on the
    // ground or the water, a few new ones a frame and no more, and none once the rain has gone
    await t.step('the drops splash on the ground and on the water, six squares each at the most, in one draw, and stop with the rain', `const { SPLASH } = await import('/src/world/rain.js'), { waterAt, RIVER } = await import('/src/world/river.js'), { groundAt } = await import('/src/world/groundcut.js'), out = {}; AG.setWeather('heavyRain'); AG.snapWeather();
      const look = async () => { await sleep(1500); let off = 0, wet = 0, n = 0; for (let i = 0; i < SPLASH.born.length; i++) { const [x, y, z] = SPLASH.sites.slice(i * 4, i * 4 + 3); if ((x < -900 && y < -900) || Math.hypot(x - P.pos.x, z - P.pos.z) < 0.8) continue; n++;   // (not those on the hero's own shoulders)
        const w = waterAt(x, z), g0 = groundAt(x, z); off = Math.max(off, Math.abs(y - Math.max(w, g0))); if (w > g0) wet++; } return { n, wet, off: +off.toFixed(3) }; };
      AG.teleport(-220, 360, 2.2, -0.12); out.land = await look(); const i = Math.floor(RIVER.n * 0.55); AG.teleport(RIVER.X[i] + 7, RIVER.Z[i] + 7, 0.8, -0.3); out.river = await look(); let most = 0, v0 = SPLASH.mesh.geometry.attributes.aSite.version; for (let k = 0; k < 60; k++) { const b = SPLASH.born.slice(); await frames(1); most = Math.max(most, SPLASH.born.reduce((a, v, j) => a + (v !== b[j]), 0)); } out.most = most; out.on = SPLASH.mesh.visible; AG.setWeather('clear'); AG.snapWeather(); await sleep(400); out.after = SPLASH.mesh.visible;
      return (SPLASH.most === 6 && out.land.n > 250 && out.land.off < 0.01 && out.river.wet > 40 && out.river.off < 0.01 && out.on && !out.after && most < 80) || JSON.stringify(out);`);

    // ---- as far as you can see, and on what stands in it (the user, 23 Dec: "it looks like there's a circle around us
    // raining and nowhere else… if there's a boulder around, the rain to touch the boulder")
    await t.step('it rains out past a hundred and fifty metres with no gap between one box of drops and the next, in one draw', `const { TIERS } = await import('/src/world/rain.js'); let gap = null; for (let d = 2; d <= 150; d += 2) { const e = (a, b) => Math.min(1, Math.max(0, (d - a) / (b - a))), k = TIERS.reduce((s, q) => s + e(...q.in) * (1 - e(...q.out)), 0); if (k < 0.35) gap = [d, k]; } return gap === null || JSON.stringify(gap);`);
    await t.step('a boulder keeps the rain off what is under it, and the drops break on its top', `${COVER} const F = await import('/src/world/flora.js'); AG.teleport(600, 393, 0, -0.1); ${settle} await sleep(1500); let best = null; for (const c of g.colliders.near(P.pos.x, P.pos.z, 55)) if (c.ref && F.SPECIES[c.ref.sp]?.name === 'boulder' && (!best || c.r > best.r)) best = c; if (!best) return 'no boulder near';
      const y = AG.heightAt(best.x, best.z), top = coverAt(best.x, best.z)[0]; return (top > y + 0.8 && top < y + 12) || JSON.stringify({ y, top });`);

    // ---- nothing left behind
    const round = `for (const [x, z] of [[40, -52], [500, 500], [-120, 140]]) { AG.teleport(x, z, 0.6, -0.1); await sleep(1200); ${key('keydown')} for (const w of ['heavyRain', 'thunder', 'clear']) { AG.setWeather(w); AG.snapWeather(); if (w === 'thunder') AG.WEATHER.boltT = 0.1; await sleep(1500); } ${key('keyup')} }
      AG.teleport(40, -52, 0, -0.1); ${settle} await sleep(5000); for (const c of [...g.creatures.list]) g.creatures.remove(c); await frames(3); return true;`;
    const counts = `const PF = await import('/src/ui/perf.js'); let objs = 0; AG.scene.traverse(() => objs++); return { links: window._c.links, progs: AG.renderer.info.programs.length, vram: Math.round((PF.VRAM.tex + PF.VRAM.rb + PF.VRAM.buf) / 1048576), tex: AG.renderer.info.memory.textures, geo: AG.renderer.info.memory.geometries, objs };`;
    // (as in perf-steady: the woods make a batch now and then for some rounds, so one round that adds nothing is enough)
    const less = (a, b) => b.progs === a.progs && b.tex - a.tex <= 2 && b.vram - a.vram <= 8 && b.objs - a.objs <= 12 && b.geo - a.geo <= 24;
    await t.eval(round); let a = await t.eval(counts), b, n = 0; const first = a, added = [];
    for (;;) { await t.eval(round); b = await t.eval(counts); added.push({ progs: b.progs - a.progs, tex: b.tex - a.tex, vram: b.vram - a.vram, objs: b.objs - a.objs, geo: b.geo - a.geo }); if (less(a, b) || ++n >= 5) break; a = b; }
    t.metric('rounds of storms and walking', `${added.length} compared · programs ${first.progs} → ${b.progs} · textures ${first.tex} → ${b.tex} · card ${first.vram} → ${b.vram} MB · geometries ${first.geo} → ${b.geo} · objects ${first.objs} → ${b.objs}`);
    t.check('storm after storm, walking, comes to add no programs, textures, memory on the card or objects', less(a, b), JSON.stringify(added));
  },
};
