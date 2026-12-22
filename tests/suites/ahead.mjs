// What is about to be seen is sent to the graphics card before it is, a little a frame, and its shaders made before it
// comes (render/ahead.js; the tester, 22 Dec: "constant frame drops, to a freeze"). In counts, not in time: how much goes
// to the card in the worst frame of a walk towards Skotos, and how many shaders are made as creatures come, the hammer is
// taken up and the first pieces are built. Before, 74 MB went in one frame and seven shaders were made in play.
export default {
  name: 'Sent ahead', slow: true,
  async run(t) {
    await t.eval(`AG.S.timeScale = 0; AG.S.time = 0.3; AG.setWeather('clear'); AG.snapWeather(); g.weatherRain = () => 0; P.stats.god = true; return true;`);
    await t.step('once in the world, the queue empties: creatures, tools and pieces are ready before they are met', `const { AHEAD } = await import('/src/render/ahead.js'); let n = -1, still = 0;
      const ok = await until(() => { still = AHEAD.objects === n ? still + 1 : 0; n = AHEAD.objects; return n >= 20 && still > 240; }, 90000); return !!ok || JSON.stringify(AHEAD);`);
    await t.eval(`const gl = AG.renderer.getContext(), I = AG.renderer.info; window._sent = 0; window._most = 0; window._had = new Set(I.programs.map((p) => p.id));
      const one = gl.bufferData.bind(gl), two = gl.bufferSubData.bind(gl); gl.bufferData = (tg, d, ...r) => { window._sent += typeof d === 'number' ? 0 : d?.byteLength || 0; return one(tg, d, ...r); };
      gl.bufferSubData = (tg, o, d, so, l) => { window._sent += l ? l * (d.BYTES_PER_ELEMENT || 1) : d?.byteLength || 0; return so === undefined ? two(tg, o, d) : two(tg, o, d, so, l); };
      const tick = () => { window._most = Math.max(window._most, window._sent); window._sent = 0; requestAnimationFrame(tick); }; tick();
      window._made = () => { const l = I.programs.filter((p) => !window._had.has(p.id)); l.forEach((p) => window._had.add(p.id)); return l.length; }; return true;`);
    await t.step('no shader is made as a dryad and a skeleton come', `for (const k of ['dryad', 'skeleton']) { const c = g.creatures.spawn(k, P.pos.x + 7, P.pos.z); await sleep(2500); g.creatures.hurt(c, [[9999, 'blunt']], P.pos.clone(), { sure: true }); await sleep(1500); } const n = window._made(); return n === 0 || n + ' made';`);
    await t.step('nor as the hammer is taken up and the first pieces are built', `g.give('hammer', 1); g.equip(inv.slots.findIndex((s) => s?.id === 'hammer')); await sleep(800); AG.S.freeBuild = true;
      for (const [i, k] of ['workbench', 'wall', 'floor', 'door', 'chest', 'campfire', 'bed'].entries()) { const x = P.pos.x + 4 + i * 3, z = P.pos.z; B.place(k, new V(x, AG.heightAt(x, z), z), 0); await sleep(250); } AG.S.freeBuild = false; await sleep(800); const n = window._made(); return n === 0 || n + ' made';`);
    await t.step('coming within sight of Skotos and the Labyrinth never sends more than 8 MB in one frame', `window._most = 0; for (let x = 300; x < 1100; x += 20) { AG.teleport(x, -180 - (x - 300) * 0.4, 0, 0); await sleep(180); } await sleep(1000);
      const mb = window._most / 1e6; return (mb < 8 && mb > 0) || mb.toFixed(1) + ' MB';`);
    await t.step('the Labyrinth and Skotos are there once you are near', `const L = g.structures.lab.c; AG.teleport(L.x - 200, L.z, 0, 0); const s = await until(() => g.structures.dead.g.visible !== false && g.structures.dead.parts.some((q) => (q.mesh || q.m || q).visible), 5000); return !!s || 'not shown';`);
  },
};
