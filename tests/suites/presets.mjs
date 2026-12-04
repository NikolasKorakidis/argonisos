// The lower graphics presets (every other suite plays on High): the game loads on Low and on Medium, a frame is drawn and
// isn't black, nothing is logged as an error, and each has its mist (Medium the player's mist of the post-processing,
// Low, which has none, the fog pulled in over where things thin out: main.js); Low thins the far grass as the near.
// A visit's ?gfx= is for that visit only: the preset the player chose stays stored (settings.js). And the world's
// workers (pool.js): a job that fails is answered, the pool goes on with the next, and the ground keeps streaming in.
const LOAD = async (t, base, q) => {
  await t.page.goto(`${base}/?play&${q}`); await t.page.waitForFunction(() => window.AG?.player.hero.model && AG.terrain.pending === 0, null, { timeout: 120000 });
  await t.eval(`g.save = () => false; AG.S.peaceful = true; AG.setWeather('clear'); g.weatherRain = () => 0; g.owl.st.done.push('intro', 'night', 'house', 'temple'); g.owl.st.queue = []; g.owl.st.met = true; AG.S.time = 0.3; AG.snapWeather(); return true;`);
};
// a frame drawn: draw calls made, and the middle of the picture not black
const DRAWN = `await frames(3); AG.render(); const calls = AG.renderer.info.render.calls, gl = AG.renderer.getContext(), px = new Uint8Array(4 * 16);
  gl.readPixels(Math.floor(gl.drawingBufferWidth / 2), Math.floor(gl.drawingBufferHeight / 2), 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px); const lit = px.reduce((a, b) => a + b, 0) - 16 * 255;`;

export default {
  name: 'Presets and streaming',
  async run(t, { base }) {
    await t.eval(`localStorage.setItem('argonisos.settings.v1', JSON.stringify({ graphics: 'high' })); return true;`);
    await LOAD(t, base, 'gfx=low');
    await t.step('Low: the game loads and a frame is drawn', `${DRAWN} const St = await import('/src/ui/settings.js'); return (St.SETTINGS.graphics === 'low' && calls > 20 && lit > 0) || JSON.stringify({ preset: St.SETTINGS.graphics, calls, lit });`);
    await t.step('Low: no post-processing, so the fog itself comes in from 60 m and has it all by some 720 m', `const R = await import('/src/render/core.js'); await frames(2); const f = AG.scene.fog;
      return (!R.GFX.post && f.near <= 60.01 && f.far <= 720.01 && f.far > f.near) || JSON.stringify({ post: R.GFX.post, near: f.near, far: f.far });`);
    await t.step('Low: the far grass is thinned as the near is', `const Gr = await import('/src/world/grass.js'), G = Gr.GRASS;
      return (G.far.count < G.far.userData.max * 0.5 && G.mesh.count < G.mesh.userData.max * 0.5) || JSON.stringify({ far: [G.far.count, G.far.userData.max], near: [G.mesh.count, G.mesh.userData.max] });`);
    await t.step('a visit\'s ?gfx= is not stored: the player\'s own preset stays, whatever setting is changed', `const St = await import('/src/ui/settings.js'); St.setVol(St.SETTINGS.volume);
      const kept = JSON.parse(localStorage.getItem('argonisos.settings.v1')).graphics; return (kept === 'high' && St.SETTINGS.graphics === 'low') || JSON.stringify({ kept, now: St.SETTINGS.graphics });`);
    // the pool: a job no worker knows fails (terrain-worker.js answers with the error), is tried again and given up on;
    // the next job is answered as ever, no worker is left holding the failed one, and the ground goes on streaming in
    await t.step('a world job that fails is answered with its error, and the workers go on with the next', `const pool = AG.pool, f0 = pool.failed;
      const failed = await pool.post({ type: 'no such job' }).then(() => 'answered', (e) => e.message);
      const next = await pool.post({ type: 'pickups', cx: 0, cz: 0 }).then((m) => Array.isArray(m.items), (e) => 'failed: ' + e.message);
      const stuck = pool.workers.filter((w) => w.job?.msg.type === 'no such job').length;
      return (/no such job/.test(failed) && pool.failed - f0 === 3 && next === true && stuck === 0) || JSON.stringify({ failed, tries: pool.failed - f0, next, stuck });`);
    await t.step('…and after a jump the ground streams in round the new place, the old place\'s far jobs dropped unsent', `const pool = AG.pool, d0 = pool.dropped; AG.teleport(600, 300); await sleep(700); AG.teleport(-500, -200);
      const ok = await until(() => AG.terrain.pending === 0 && AG.terrain.drawn > 40 && pool.busy === 0, 90000); return (ok && pool.dropped > d0) || JSON.stringify({ pending: AG.terrain.pending, drawn: AG.terrain.drawn, busy: pool.busy, dropped: pool.dropped - d0 });`);
    await LOAD(t, base, 'gfx=medium');
    await t.step('Medium: the game loads and a frame is drawn', `${DRAWN} const St = await import('/src/ui/settings.js'); return (St.SETTINGS.graphics === 'medium' && calls > 20 && lit > 0) || JSON.stringify({ preset: St.SETTINGS.graphics, calls, lit });`);
    await t.step('Medium: the player\'s mist is drawn in the post-processing', `const R = await import('/src/render/core.js'), A = await import('/src/render/atmosphere.js');
      return (R.GFX.post && A.ATMO.mzAmt.value > 0.3 && AG.scene.fog.far > 720) || JSON.stringify({ post: R.GFX.post, mist: A.ATMO.mzAmt.value, far: AG.scene.fog.far });`);
    await t.eval(`localStorage.removeItem('argonisos.settings.v1'); return true;`);
  },
};
