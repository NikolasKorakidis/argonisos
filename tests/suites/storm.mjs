// Zeus's storm wall (Patch 45, docs/plans/storm-wall.md) held to what it promises: it stands dark over the island from
// afar and fills the view close to; a ray through it takes no more looks into its textures than it is allowed (counted by
// the shader itself, PROBE: the same on every machine, however busy); nothing of it is drawn while it is out of view; what
// is kept from frame to frame neither jumps as you walk nor trails behind as you turn; it lies behind what stands in front
// of it and no line runs across it; and with "reduce flashing" on, its lightning is far softer.
//   STORM_SHOTS=<dir> saves a picture of each view.
import fs from 'node:fs';
import path from 'node:path';

// In the page: the storm's passes; the picture kept of it (read(): its colour and cover, a mean for each of 24 × 14
// blocks); go(): the camera flown to a place so far outside the border on a bearing from the storm's middle, and settled
const SETUP = `AG.S.peaceful = true; AG.S.timeScale = 0; AG.S.time = 0.36; AG.setWeather('clear'); AG.snapWeather(); g.owl.update = () => {}; P.stats.god = true; AG.STORM_WALL.quiet = true; g.setFly(true);
  for (const c of [...g.creatures.list]) g.creatures.remove(c); g.creatures.update = () => {};
  const RC = await import('/src/render/core.js'), SW = await import('/src/world/stormwall.js'), W = window._st = { SP: RC.composer.passes.find((p) => p.constructor.name === 'StormPass'), COST: SW.STORM_COST, SW }; RC.ADAPT.on = false; const gl = AG.renderer.getContext();
  const back = (rt) => { const w = rt.width, h = rt.height, a = new Float32Array(w * h * 4); AG.renderer.setRenderTarget(rt); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); AG.renderer.setRenderTarget(null); return { w, h, a }; };
  W.read = () => { const { w, h, a } = back(W.SP.hist[W.SP.frame & 1]), X = 24, Y = 14, o = new Float32Array(X * Y * 2), n = new Float32Array(X * Y); let cover = 0, sum = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, k = Math.floor(y * Y / h) * X + Math.floor(x * X / w), l = 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]; o[k * 2] += l; o[k * 2 + 1] += a[i + 3]; n[k]++; sum += l; if (a[i + 3] > 0.9) cover++; }
    for (let k = 0; k < n.length; k++) { o[k * 2] /= n[k]; o[k * 2 + 1] /= n[k]; } return { o, cover: cover / w / h, mean: sum / w / h }; };
  W.probe = () => { const m = W.SP.march.material, p = m.clone(); p.uniforms = m.uniforms; p.defines = { ...m.defines, PROBE: 1 }; const q = new W.FSQ(p); AG.renderer.setRenderTarget(W.SP.rt); AG.renderer.clear(); q.render(AG.renderer); const { a } = back(W.SP.rt); let s = 0, most = 0; for (let i = 0; i < a.length; i += 4) { s += a[i]; most = Math.max(most, a[i]); } p.dispose(); q.dispose(); return { looks: Math.round(s / (a.length / 4) * 10) / 10, most }; };
  W.FSQ = (await import('/vendor/three/jsm/postprocessing/Pass.js')).FullScreenQuad;
  // (the picture itself, row by row, for the horizon and for what stands before the wall; and frames counted as drawn, the
  // game's clock a sixtieth on for each, so that a busy machine moves things no further between two of them)
  const draw = RC.composer.render.bind(RC.composer), now0 = performance.now.bind(performance); let tick = 0, base = now0(); W.on = null; RC.composer.render = (...a) => { draw(...a); tick++; W.on?.(); };
  W.clock = (on) => { if (on) { tick = 0; base = now0(); performance.now = () => base + tick * 1000 / 60; } else delete performance.now; };
  W.pic = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); AG.renderer.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return { w, h, b }; };
  W.shot = () => new Promise((ok) => { W.on = () => { W.on = null; ok(W.pic()); }; });
  const v = (x, z) => AG.biomeWeights(x, z).v; W.at = (a, out) => { const dx = Math.cos(a), dz = Math.sin(a); let last = 0; for (let r = 0; r < 2200; r += 2) if (v(-950 + dx * r, 950 + dz * r) > 0.3) last = r; return [-950 + dx * (last + out), 950 + dz * (last + out)]; };
  W.go = async (p, up, pitch, turn = 0) => { const [x, z] = p, y = Math.max(AG.heightAt(x, z), 0) + up; P.spawn(x, z); AG.fly.pos.set(x, y, z); AG.fly.yaw = Math.atan2(950 + x, z - 950) + turn; AG.fly.pitch = pitch; AG.snapWeather(); await until(() => AG.terrain.pending === 0, 30000); await frames(6); await until(() => AG.pool.busy === 0, 30000); await frames(24); };   // (and the trees: one that came late stood before the wall all at once, and was taken for a jump in it)
  W.faces = async () => { await W.go(W.at(-0.75, 420), 6, 0.42); }; return true;`;
const VIEWS = {   // (how much of the picture must be the storm, and the most looks a ray may take, on average and at worst)
  'from the summit': { go: '[350, -1020], 12, 0.03', cover: 0.12, looks: 72 },
  'across the meadows': { go: 'W.at(-0.9, 1300), 30, 0.12', cover: 0.3, looks: 68 },
  'at the shelf\'s edge': { go: 'W.at(-0.75, 420), 6, 0.42', cover: 0.6, looks: 160 },
  'under the shelf': { go: 'W.at(-0.75, 140), 26, 0.32', cover: 0.6, looks: 220 },
};
export default {
  name: 'The storm wall',
  viewport: { w: 960, h: 540 },
  async run(t) {
    const dir = process.env.STORM_SHOTS; if (dir) fs.mkdirSync(dir, { recursive: true });
    await t.eval(SETUP);
    for (const [name, v] of Object.entries(VIEWS)) {
      const r = await t.eval(`const W = window._st; await W.go(${v.go}); const { cover, mean } = W.read(); return { cover: +cover.toFixed(3), mean: +mean.toFixed(4), ...W.probe() };`);
      t.check(`${name} it stands over the picture (${v.cover * 100}% of it or more, all but solid)`, r.cover > v.cover, JSON.stringify(r));
      t.check(`…for ${v.looks} looks a ray at most on average, and no ray over 600`, r.looks > 3 && r.looks <= v.looks && r.most < 600, JSON.stringify(r)); t.metric(`${name}: looks a ray, most`, `${r.looks}, ${r.most}`);
      if (dir) fs.writeFileSync(path.join(dir, `${name.replace(/\W+/g, '-')}.png`), await t.page.screenshot());
    }
    const cost = await t.eval(`const W = window._st, c = W.COST, gl = AG.renderer.getContext(), a = { ...c }; await frames(20); return { share: c.march / (gl.drawingBufferWidth * gl.drawingBufferHeight), layers: (c.layers - a.layers) / (c.drawn - a.drawn), drawn: c.drawn - a.drawn };`);
    t.check('a sixteenth of the picture\'s pixels marched a frame, and two layers of its light at a time', cost.share < 0.066 && cost.layers <= 2 && cost.drawn >= 19, JSON.stringify(cost));
    await t.step('it is slate, not white and not black: by noon it is darker than the sky beside it, and by night it can still be made out', `const W = window._st, tone = async () => { const { w, h, b } = await W.shot(), { o } = W.read(); let s = [0, 0], k = [0, 0]; for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) { const c = o[(y * 24 + x) * 2 + 1], n = c > 0.98 ? 0 : c < 0.01 && y > 8 ? 1 : -1; if (n < 0) continue; const i = (Math.floor((y + 0.5) * h / 14) * w + Math.floor((x + 0.5) * w / 24)) * 4; s[n] += 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2]; k[n]++; } return [s[0] / k[0], s[1] / k[1]]; };
      await W.go([350, -1020], 12, 0.03); const day = await tone(); AG.S.time = 0.87; await W.go([350, -1020], 12, 0.03); const night = await tone(); AG.S.time = 0.36; AG.snapWeather(); return (day[0] < day[1] * 0.85 && day[0] > 25 && night[0] > 6 && night[0] < 70) || JSON.stringify({ day, night });`);
    await t.step('no line runs across it where the far sea ends behind it', `const W = window._st; await W.go([-552, 579], 30, 0.15); const wet = (await import('/src/render/core.js')).over.getObjectByName('rain'), vis = wet.visible; Object.defineProperty(wet, 'visible', { configurable: true, get: () => false, set() {} }); AG.S.still = true; await frames(8); const { w, h, b } = await W.shot(); AG.S.still = false; delete wet.visible; wet.visible = vis; const x0 = Math.round(w * 0.2), n = Math.round(w * 0.16), r = []; for (let y = 0; y < h; y++) { let s = 0; for (let i = 0; i < n; i++) s += b[(y * w + x0 + i) * 4 + 1]; r.push(s / n); }
      let k = 0; for (let y = Math.round(h * 0.28); y < h * 0.5; y++) k = Math.max(k, Math.abs(r[y + 1] - r[y])); return k < 2.5 || 'a step of ' + k.toFixed(2) + ' of 255';`);   // (without the rain, which falls through the picture there: it is the sky that is looked at)
    // ---- what is kept from frame to frame
    const walk = await t.eval(`const W = window._st; await W.faces(); W.clock(true); const p0 = AG.fly.pos.clone(), upd = P.updateCamera; let worst = 0, sum = 0, n = 0, last = null; const step = async (f) => { await frames(1); f?.(); const { o } = W.read(); if (last) { let d = 0; for (let i = 0; i < o.length; i += 2) d = Math.max(d, Math.abs(o[i] - last[i])); worst = Math.max(worst, d); sum += d; n++; } last = o; };
      try { await frames(12); for (let i = 0; i < 90; i++) await step(() => { AG.fly.pos.x += (-950 - p0.x) / Math.hypot(950 + p0.x, 950 - p0.z) * 0.12; AG.fly.pos.z += (950 - p0.z) / Math.hypot(950 + p0.x, 950 - p0.z) * 0.12; }); } finally { W.clock(false); } const { mean } = W.read(); return { worst: worst / mean, usual: sum / n / mean };`);
    t.check('walking towards it at a run (7 m/s), no part of it jumps from one frame to the next (the greatest change of a block, of the picture\'s mean)', walk.worst < 0.12, JSON.stringify(walk));
    const turn = await t.eval(`const W = window._st; await W.faces(); W.clock(true); let out; try { await frames(30); const y0 = AG.fly.yaw; for (let i = 1; i <= 20; i++) { AG.fly.yaw = y0 + i * 0.04; await frames(1); } await frames(1); const now = W.read(); await frames(24); const then = W.read(); let d = 0; for (let i = 0; i < now.o.length; i += 2) d += Math.abs(now.o[i] - then.o[i]); out = { off: d / (now.o.length / 2) / then.mean }; } finally { W.clock(false); } return out;`);
    t.check('turned fast (140° a second), it is where it belongs at once: nothing of the old view trails in it', turn.off < 0.06, JSON.stringify(turn));
    await t.step('held still (S.still, the screenshots), it is the same picture every time', `const W = window._st; await W.faces(); AG.S.still = true; await frames(60); const a = W.read().o; await frames(9); const b = W.read().o; AG.S.still = false; let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d < 0.0039 || 'it moved by ' + d;`);   // (less than one step of a screen's colour: its light's grid eases a while yet)
    await t.step('nothing of it is drawn while your back is to it, and it is whole again the moment you turn round', `const W = window._st; await W.go(W.at(-0.75, 1500), 45, 0, Math.PI); await sleep(700); await frames(2); const n = W.COST.drawn; await frames(20); if (W.COST.drawn !== n) return 'drawn ' + (W.COST.drawn - n) + ' times'; AG.fly.yaw += Math.PI; AG.fly.pitch = 0.15; await frames(3); const a = W.read(); await frames(24); const b = W.read(); return (a.cover > 0.2 && Math.abs(a.mean - b.mean) < b.mean * 0.08) || JSON.stringify([a.cover, a.mean, b.cover, b.mean]);`);
    await t.step('what stands before it hides it, and it hides what stands in it', `const W = window._st, T = AG.THREE; await W.faces(); const c = AG.camera, dir = c.getWorldDirection(new V()), mesh = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ color: 0xff0000, fog: false })); AG.scene.add(mesh);
      const red = async (d, r) => { mesh.position.copy(c.position).addScaledVector(dir, d); mesh.scale.setScalar(r); await frames(6); const { w, h, b } = await W.shot(), i = (Math.floor(h / 2) * w + Math.floor(w / 2)) * 4; return b[i] - b[i + 2]; };
      const near = await red(40, 4), far = await red(1500, 150); AG.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); return (near > 90 && far < 25) || 'red before it ' + near + ', in it ' + far;`);
    // ---- its lightning, and "reduce flashing"
    const flash = await t.eval(`const W = window._st, L = await import('/src/world/lightning.js'); AG.S.time = 0.87; await W.faces(); W.clock(true); const dir = AG.camera.getWorldDirection(new V()), at = AG.camera.position.clone().addScaledVector(dir, 420), out = {};
      const sent = async (soft) => { L.LIGHTNING.soft = soft; await frames(20); const dark = W.read().mean; let peak = 0, jump = 0, last = dark; L.strike({ at, r: 260, ground: null, light: 0.2, big: 1, hear: 0 }); for (let i = 0; i < 70; i++) { await frames(1); const m = W.read().mean; peak = Math.max(peak, m); jump = Math.max(jump, m - last); last = m; } await frames(60); return { dark, lit: peak / dark, jump: jump / dark, left: W.read().mean / dark }; };
      try { out.full = await sent(false); out.soft = await sent(true); } finally { L.LIGHTNING.soft = false; W.clock(false); AG.S.time = 0.36; AG.snapWeather(); } return out;`);
    t.check('by night a flash in it lights it from within, well over twice as bright, and is gone a moment later', flash.full.lit > 2 && flash.full.left < 1.15, JSON.stringify(flash));
    t.check('…and with "reduce flashing" on it is far softer, and comes on more slowly', flash.soft.lit - 1 < (flash.full.lit - 1) * 0.65 && flash.soft.jump < flash.full.jump * 0.65, JSON.stringify(flash));
    // ---- the presets: fewer, longer strides on Medium and no smallest heads
    await t.step('Medium pays less for it than High, and still sees it all', `const W = window._st, { GFX } = await import('/src/render/core.js'), was = GFX.level; await W.faces(); const o = {}; try { for (const k of ['high', 'medium']) { GFX.level = k; await frames(24); o[k] = { ...W.probe(), cover: W.read().cover, steps: W.COST.steps }; } } finally { GFX.level = was; }
      return (o.medium.looks < o.high.looks * 0.85 && o.medium.steps < o.high.steps && Math.abs(o.medium.cover - o.high.cover) < 0.06) || JSON.stringify(o);`);
  },
};
