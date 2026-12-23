// The title on the summit of Olympos (1 Dec): the title screen shows the hero standing at the edge of a crag on the top,
// the camera swaying behind him (ui/summit.js), saving nothing; Continue goes through the loading screen and lands where the
// save left him, with what he carried, the day and the hour, the summit's land let go; Return to Main Menu brings the
// summit back; a new trial, through the character creator, lands by the river (sites.js START), where he wakes in the grass
// and gets up before he's yours. Saving stays on here, as
// in the menu suite, each page a fresh browser profile.
const SETUP = `AG.S.peaceful = true; AG.setWeather('clear'); g.weatherRain = () => 0; g.owl.st.done.push('intro', 'night', 'house', 'temple'); g.owl.st.queue = []; g.owl.st.met = true; return true;`;
const titleUp = (page) => page.waitForFunction(() => document.querySelector('#title .tmenu:not(.hidden)') && window.AG?.player.hero.model, null, { timeout: 180000 });
// (on the summit: the hero on his crag, standing in the breathing idle, the scene on, the camera a few metres off him and
// above his feet)
const ON_TOP = `const L = g.structures.ledge, M = (await import('/src/ui/summit.js')).SUMMIT, s = g.SITES.peak, c = AG.camera.position, d = Math.hypot(P.pos.x - L.x, P.pos.z - L.z), cd = c.distanceTo(P.pos);
  return (M.on && d < 0.3 && Math.abs(P.pos.y - L.y) < 0.3 && !g.acts.pose && P.hero.actions.some((a) => a.name === 'breathe' && a.playing) && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 30 && cd > 4 && cd < 14 && c.y > P.pos.y && !g.started) || JSON.stringify({ on: M.on, d, dy: P.pos.y - L.y, pose: g.acts.pose?.kind, acts: P.hero.actions.map((a) => a.name), cd, started: g.started });`;

export default {
  name: 'Title on the summit',
  viewport: { w: 1280, h: 720, setup: false },
  async run(t, { base }) {
    // a game somewhere known, saved: in the meadows, day 5, a few things in the pack, mid-morning
    await t.eval(`${SETUP.replace('return true;', '')} AG.teleport(30, 20); await until(() => P.onGround, 5000); P.yaw = 1.1; P.camYaw = 2.2; g.S.day = 5; g.S.time = 0.21; inv.slots.fill(null); g.give('wood', 7); g.give('stone', 3); g.give('crudeAxe', 1); g.equip(inv.slots.findIndex((q) => q?.id === 'crudeAxe')); P.equip = null; await frames(5); return g.save();`);
    const at = await t.eval(`return { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, cam: P.camYaw };`);
    // the studios' logos first, every time (ui/film.js), over the title as it loads: any key or click skips them, on to the
    // title. The film comes once a new trial is begun, further down. (A browser that won't play sound before a key asks for
    // one first: that key begins the logos.)
    const NOW = `const b = document.querySelector('#film'), v = b?.querySelector('video'), now = { file: v?.currentSrc.split('/').pop(), t: v?.currentTime, ask: !!b && !b.querySelector('p').classList.contains('hidden'), hold: AG.MUSIC.hold, error: v?.error?.code };`;
    await t.page.goto(`${base}/`); await t.page.waitForFunction(() => window.AG?.game, null, { timeout: 120000 });
    // (they are up long before the game is: begun again here, from the first of them, to be watched from its start)
    await t.eval(`const F = await import('/src/ui/film.js'); if (document.querySelector('#film')) { for (let i = 0; i < 4 && document.querySelector('#film:not(.out)'); i++) { dispatchEvent(new PointerEvent('pointerdown')); await sleep(500); } await until(() => !document.querySelector('#film'), 8000); } window._reel = F.studioLogos(); return true;`);
    await t.step('the first studio\'s logo plays first, over everything, the title\'s music held', `const ok = await until(() => { ${NOW} return now.file === 'studio-5peaks.mp4' && (now.t > 0.3 || now.ask) && now.hold; }, 30000); ${NOW} return !!ok || JSON.stringify(now);`);
    if (await t.eval(`${NOW} return now.ask;`)) { await t.page.keyboard.press('KeyG'); await t.wait(600); }
    await t.step('…and left alone, the second follows it by itself', `document.querySelector('#film video').currentTime = 6.6; const ok = await until(() => { ${NOW} return now.file === 'studio-sleeping-giant-2.mp4' && now.t > 0.2; }, 20000); ${NOW} return !!ok || JSON.stringify(now);`);
    await t.step('…and after it the title, no film before it, the music let go', `document.querySelector('#film video').currentTime = 7.3; let film = false; const ok = await until(() => { ${NOW} film ||= /^intro/.test(now.file || ''); return !b && !now.hold; }, 20000); return (!!ok && !film) || JSON.stringify({ ok, film });`);
    await t.eval(`window._reel = (await import('/src/ui/film.js')).studioLogos(); await until(() => { ${NOW} return now.file === 'studio-5peaks.mp4' && now.t > 0.2; }, 20000); await sleep(450); return true;`); await t.page.mouse.click(400, 300);
    await t.step('a click during the first logo skips both', `return (await until(() => !document.querySelector('#film') && !AG.MUSIC.hold, 8000)) || 'still up';`);
    await titleUp(t.page);
    await t.step('the title opens on the summit: the hero standing at the edge of his crag, the camera swaying behind him', `${ON_TOP}`);
    await t.step('…the light and the air held for it: late in the day, clear, no rain', `const M = (await import('/src/ui/summit.js')).SUMMIT; return (Math.abs(g.S.time - M.time) < 1e-6 && AG.WEATHER.forced === 'clear' && AG.WEATHER.k.rain < 0.01) || JSON.stringify({ time: g.S.time, forced: AG.WEATHER.forced, rain: AG.WEATHER.k.rain });`);
    const p0 = await t.eval(`return AG.camera.position.toArray();`); await t.wait(2500);
    await t.step('…and it does sway, slowly', `const a = ${JSON.stringify(p0)}, b = AG.camera.position, d = Math.hypot(b.x - a[0], b.z - a[2]); return (d > 0.05 && d < 4) || 'moved ' + d.toFixed(2) + ' m in 2.5 s';`);
    await t.step('…empty-handed: the axe he holds in the save is out of sight up here', `const H = P.hero; return (inv.slots.some((q) => q?.id === 'crudeAxe' && q.worn) && H.handR.children.length > 0 && !H.handR.visible && !H.handL.visible && !H.armL.visible) || JSON.stringify({ worn: inv.slots.find((q) => q?.id === 'crudeAxe')?.worn, held: H.handR.children.length, vis: [H.handR.visible, H.handL.visible, H.armL.visible] });`);
    await t.step('…and nothing is saved meanwhile (the save still has the game where it was left)', `const r = g.save(), sv = JSON.parse(localStorage.getItem('argonisos.world.v1')); return (r === false && Math.hypot(sv.player.x - ${at.x}, sv.player.z - ${at.z}) < 0.5) || JSON.stringify({ r, x: sv?.player.x, z: sv?.player.z });`);
    await t.shot('title');
    // Continue: the loading screen over the summit, then the game where it was left
    await t.page.click('#tCont'); await t.until('document.getElementById("loading")?.classList.contains("on")', 5000); await t.wait(700);
    await t.shot('loading');
    await t.until('AG.game.started', 60000); await t.wait(300); await t.shot('fade-in', { hud: true });
    await t.until('!document.getElementById("loading")', 5000);
    await t.step('Continue lets the summit go: its light, weather, clouds and air, and its trees no longer streamed', `const M = (await import('/src/ui/summit.js')).SUMMIT, CL = (await import('/src/world/clouds.js')).CLOUDS, { CELL } = await import('/src/world/flora.js'), s = g.SITES.peak;
      const far = [...AG.veg.near.keys()].filter((k) => { const [cx, cz] = k.split(',').map(Number); return Math.hypot((cx + 0.5) * CELL - s.x, (cz + 0.5) * CELL - s.z) < 300; }).length;
      return (!M.on && !AG.WEATHER.forced && !CL.HOLD.mtn && !CL.HOLD.deck && far === 0 && !Object.hasOwn(P, 'updateCamera') && g.S.timeScale === 1) || JSON.stringify({ on: M.on, forced: AG.WEATHER.forced, hold: CL.HOLD, far, cam: Object.hasOwn(P, 'updateCamera'), scale: g.S.timeScale });`);
    await t.step('…and lands where the save left him, facing as he was, with his pack, the day and the hour', `const d = Math.hypot(P.pos.x - ${at.x}, P.pos.z - ${at.z});
      return (d < 0.3 && Math.abs(P.pos.y - ${at.y}) < 0.3 && Math.abs(P.yaw - ${at.yaw}) < 0.01 && Math.abs(P.camYaw - ${at.cam}) < 0.01 && inv.count('wood') === 7 && inv.count('stone') === 3 && inv.count('crudeAxe') === 1 && g.S.day === 5 && g.S.time >= 0.209 && g.S.time < 0.26 /* (the clock runs on from the moment play starts: on a busy machine the steps between take a while) */ && !g.acts.pose && !P.seat)
        || JSON.stringify({ d, dy: P.pos.y - ${at.y}, yaw: P.yaw, cam: P.camYaw, wood: inv.count('wood'), stone: inv.count('stone'), day: g.S.day, time: g.S.time, pose: g.acts.pose?.kind });`);
    await t.step('…the axe back in his hand', `const H = P.hero; return (H.handR.visible && H.handL.visible && H.armL.visible && H.handR.children.length > 0) || JSON.stringify({ vis: [H.handR.visible, H.handL.visible, H.armL.visible], held: H.handR.children.length });`);
    await t.step('…and the game saves again', `${SETUP.replace('return true;', '')} return g.save() === true || 'save refused';`);
    // Return to Main Menu: back on the summit
    await t.eval(`g.pause(true); return true;`);
    await Promise.all([t.page.waitForNavigation({ timeout: 120000 }), t.page.click('#pMain')]); await titleUp(t.page);
    await t.step('Return to Main Menu brings the summit back', ON_TOP);
    await t.step('…without the logos or the film again: that is for starting the game', `return (!document.querySelector('#film') && !AG.MUSIC.hold) || 'the film came up again';`);
    // a new trial: the creator (the hero on his feet on the summit), then the loading screen and the river
    t.page.once('dialog', (d) => d.accept());
    await Promise.all([t.page.waitForNavigation({ timeout: 120000 }), t.page.click('#tNew')]); await titleUp(t.page);
    await t.step('a fresh title, without a save, is on the summit too', ON_TOP);
    await t.page.click('#tNew'); await t.until('AG.game.creator.open', 5000); await t.wait(800);
    await t.step('the character creator has the hero on his feet on the summit', `const s = g.SITES.peak; return (!g.acts.pose && !P.seat && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 30) || JSON.stringify({ pose: g.acts.pose?.kind, d: Math.hypot(P.pos.x - s.x, P.pos.z - s.z) });`);
    // sweeping the pointer down the rows leaves the camera where it is; resting on a face row takes it there smoothly
    // (the player, 1 Dec: "jumping too fast, back and forth")
    await t.step('…sweeping over its rows doesn\'t throw the camera about; resting on one eases it there smoothly', `const CR = g.creator, rows = [...document.querySelectorAll('.crow')], body = rows.find((r) => r.dataset.k === 'body'), face = rows.find((r) => r.dataset.k === 'hair');
      body.dispatchEvent(new PointerEvent('pointerenter')); await until(() => CR.view < 0.02, 4000); let max = 0;
      for (const r of [...rows, ...rows]) { r.dispatchEvent(new PointerEvent('pointerenter')); await sleep(80); r.dispatchEvent(new PointerEvent('pointerleave')); max = Math.max(max, CR.view); }
      for (let i = 0; i < 20; i++) { await frames(1); max = Math.max(max, CR.view); }
      face.dispatchEvent(new PointerEvent('pointerenter')); let step = 0, prev = CR.view; const t0 = performance.now();
      const got = await until(() => { step = Math.max(step, CR.view - prev); prev = CR.view; return CR.view > 0.98; }, 5000); const secs = (performance.now() - t0) / 1000;
      return (rows.length >= 6 && max < 0.05 && got && step < 0.12 && secs > 0.8) || JSON.stringify({ rows: rows.length, max, got, step, secs });`);
    // the intro film, before he wakes by the river (the tester, 22 Dec): its words under it, nothing of the world drawn
    // behind it, [E] to Skip shown after ten seconds, and nothing but E skips it
    await t.page.click('#cDone');
    await t.step('a new trial begins with the film, nothing said yet of skipping it', `const ok = await until(() => { ${NOW} return /^intro/.test(now.file) && now.t > 0.2 && now.hold && document.querySelectorAll('#film video').length === 1; }, 20000); ${NOW} return (!!ok && !document.querySelector('#film .skip').classList.contains('on')) || JSON.stringify(now);`);
    await t.step('…with its words under it as they are said', `const v = document.querySelector('#film video'), sub = document.querySelector('#film .sub'); v.currentTime = 5.6; const ok = await until(() => sub.classList.contains('on') && sub.querySelector('.said') && sub.querySelector('span:not(.said)'), 8000); const r = sub.getBoundingClientRect(); return (!!ok && r.bottom <= innerHeight + 1 && r.top > innerHeight / 2) || JSON.stringify({ ok: !!ok, text: sub.textContent });`);
    await t.step('…and nothing of the world drawn behind it', `const n = AG.renderer.info.render.frame; await sleep(1200); const d = AG.renderer.info.render.frame - n; return (d === 0 && !!document.querySelector('#film:not(.out)')) || d + ' passes drawn behind the film';`);
    await t.page.keyboard.press('Space'); await t.page.mouse.click(400, 300);
    await t.step('…another key or a click doesn\'t skip it; from ten seconds in it says [E] to Skip, bottom right', `const v = document.querySelector('#film video'); v.currentTime = 9.8; const e = document.querySelector('#film .skip'), ok = await until(() => e.classList.contains('on'), 20000); const r = e.getBoundingClientRect(); return (!!ok && /E\\s*to Skip/.test(e.textContent) && r.right > innerWidth * 0.8 && r.bottom > innerHeight * 0.85 && !!document.querySelector('#film:not(.out)')) || JSON.stringify({ ok: !!ok, text: e.textContent, at: v.currentTime, paused: v.paused, ready: v.readyState });`);
    await t.shot('film-skip', { hud: true }); await t.wait(500); await t.page.keyboard.press('KeyE');
    await t.step('…E skips it, into the loading screen', `return (await until(() => document.getElementById('loading')?.classList.contains('on'), 8000)) || 'no loading screen';`);
    await t.until('AG.game.started && !document.getElementById("loading")', 60000);
    await t.step('…and the new trial begins by the river with an empty pack', `${SETUP.replace('return true;', '')} const d = Math.hypot(P.pos.x - g.spawnAt.x, P.pos.z - g.spawnAt.z); return (g.started && d < 2 && !inv.slots.some(Boolean)) || JSON.stringify({ started: g.started, d });`);
    // (the player, 2 Dec: "the character to be in the sleeping position and then slowly wakes up from it. And then the game starts")
    await t.step('…he wakes there: lying asleep in the grass as the picture comes up, the camera low by him', `const p = g.acts.pose, c = AG.camera.position; return ((p?.kind === 'sleep' || p?.kind === 'wake') && !!P.seat && g.acts.cine && c.y - P.pos.y < 1.6 && c.distanceTo(P.pos) < 4) || JSON.stringify({ pose: p?.kind, seat: !!P.seat, cine: !!g.acts.cine, up: c.y - P.pos.y, d: c.distanceTo(P.pos) });`);
    await t.step('…gets up slowly, and only on his feet is he the player\'s, the follow camera back', `const R = g.acts.cine, got = await until(() => !g.acts.pose && !P.seat && (!g.acts.cine || g.acts.cine.done), 60000); await frames(10);
      return (got && R.t > 4.5 && R.t < 9 && !Object.hasOwn(P, 'updateCamera') && !document.body.classList.contains('bare')) || JSON.stringify({ got, t: R?.t, pose: g.acts.pose?.kind, cam: Object.hasOwn(P, 'updateCamera') });`);
  },
};
