// The air and the lights (the user, 22 Dec: what is light is smooth, never in pixels, but the reflections; and better fog).
// The ground mist by the hour, a fire's glow in the air (read from the haze the pass itself made), what glows drawn
// round, and the storm wall behind the woods' haze rather than over it.
const AIR = `const { ATMO } = await import('/src/render/atmosphere.js');`;
const at = (time) => `AG.S.time = ${time}; AG.snapWeather(); await frames(20);`;
export default {
  name: 'The air: mist, glow and smooth lights',
  viewport: { w: 960, h: 540 },
  async run(t) {
    await t.eval(`AG.S.timeScale = 0; AG.S.freeBuild = true; for (const c of [...g.creatures.list]) g.creatures.remove(c); g.creatures.update = () => {}; g.owl.update = () => {}; g.owl.o.g.visible = false;
      const R = await import('/src/render/core.js'); R.ADAPT.on = false; AG.teleport(-220, 360, 2.2, -0.12); await until(() => AG.terrain.pending === 0, 30000); return true;`);
    const k = await t.eval(`${AIR} const o = {}; for (const [n, h] of [['dawn', 0.03], ['noon', 0.375], ['night', 0.875]]) { ${at('h')} o[n] = ATMO.gmK.value; } return o;`);
    t.check('the ground mist: thick at first light, some by night, next to none at noon in the open', k.dawn > 0.012 && k.night > 0.003 && k.noon < 0.002, JSON.stringify(k));
    await t.step('the wind carries it', `${AIR} const a = ATMO.gmOff.value.clone(); await sleep(600); return ATMO.gmOff.value.distanceTo(a) > 0.02 || 'it stood still';`);
    // the haze's own light (its blended buffer), a square of it round a place on the screen
    const glow = await t.eval(`${AIR} const R = await import('/src/render/core.js'); ${at(0.875)} const x = P.pos.x - Math.sin(P.camYaw) * 5, z = P.pos.z - Math.cos(P.camYaw) * 5, y = AG.heightAt(x, z), v = new V(x, y + 1.6, z);
      const read = () => { const A = R.atmosphere, rt = A.hist[A.hi], q = v.clone().project(AG.camera), px = Math.round((q.x * 0.5 + 0.5) * rt.width), py = Math.round((q.y * 0.5 + 0.5) * rt.height), f = new Float32Array(16 * 16 * 4), gl = AG.renderer.getContext(); AG.renderer.setRenderTarget(rt); gl.readPixels(px - 8, py - 8, 16, 16, gl.RGBA, gl.FLOAT, f); AG.renderer.setRenderTarget(null); let r = 0, b = 0; for (let i = 0; i < f.length; i += 4) { r += f[i]; b += f[i + 2]; } return { r: r / 256, b: b / 256 }; };
      const before = read(), p = B.place('campfire', new V(x, y, z), 0); p.state.fuel = 99; p.state.lit = true; await sleep(1500); const lit = read(); B.remove(p, false); await sleep(1500); return { before, lit, after: read() };`);
    t.check('a fire at night glows warm in the air round it, and the glow goes with it', glow.lit.r > glow.before.r * 1.5 && glow.lit.r > glow.lit.b * 1.5 && glow.after.r < glow.lit.r * 0.7, JSON.stringify(glow));
    await t.step('what glows is drawn round, not in squares: fireflies, moon and stars, the pillar, the body going to light', `const src = async (f) => (await fetch(f)).text(); const bad = [];
      for (const [f, no] of [['/src/world/fireflies.js', /floor\\(gl_PointCoord/], ['/src/world/sky.js', /uTexel/], ['/src/render/blessfx.js', /floor\\(vL/]]) if (no.test(await src(f))) bad.push(f); return !bad.length || bad.join(', ');`);
    await t.step('what is only light in the pool of particles (a mote, or anything that hides nothing) is marked as light, a thing (dust, a chip of stone) is not', `const { spawn, EMIT } = await import('/src/render/emit.js'), n = EMIT.born; spawn(P.pos, new V(), { glow: true, life: 0.2 }); spawn(P.pos, new V(), { cover: 0, life: 0.2 }); spawn(P.pos, new V(), { cover: 1, life: 0.2 }); await frames(3); let pts; (await import('/src/render/core.js')).over.traverse((o) => { if (o.isPoints && o.geometry.attributes.aC) pts = o; }); const c = pts.geometry.attributes.aC, max = c.count; const w = [0, 1, 2].map((i) => c.getW((n + i) % max)); return (w[0] === -1 && w[1] === -1 && w[2] >= 0) || w.join(' ');`);
  },
};
