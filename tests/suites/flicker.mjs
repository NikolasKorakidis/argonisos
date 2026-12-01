// Far off holds steady (the player, 1 Dec: "when we look far away everything is blinking, like the whole map is blinking,
// and the clouds are blinking… on the edges of the clouds… like flickering"). The camera is held, or moved very slowly
// (turned a fifth of a pixel or slid a millimetre and a half each frame, about as fast as the title's own sway), and each
// pixel's brightness is followed over 16 frames: a pixel flickers where it rises and then falls back (or falls and rises)
// by more than 10 of 255 in consecutive frames. Moving that slowly, an edge passing over a pixel changes it one way only;
// the sea's floor showing through the sea (each a single plane kilometres wide, whose depth the card worked out tens of
// metres wrong far off), the cloud sea and the ridges through it fighting over which lies in front, and the duckweed's
// pattern far finer than a pixel all flickered. Where it does: the share of pixels that flickered at least once, over the
// picture and in a band of it, the fifth of six from the top on the title (the far land, sea and cloud sea under the
// horizon) and the fourth in play (the sea far off), with the hero
// still and the motes, eagles and wind held (S.still) or, on the title, as they run (its own sway).
//   FLICKER_SHOTS=<dir> saves each view's first frame and a map of where it flickered (red) or changed (green).
import fs from 'node:fs';
import path from 'node:path';

// In the page: the picture read back after each frame while frames are wanted, and the camera taken over (held where it
// is, slid along its right by step metres and turned by turn radians a frame); flicker(n, step, turn, live) measures.
const HOOK = `const RC = await import('/src/render/core.js'), gl = AG.renderer.getContext(), cam = AG.camera;
  if (!window._fl) { const draw = RC.composer.render.bind(RC.composer); window._fl = { want: 0, frames: [] };
    RC.composer.render = (...a) => { draw(...a); const f = window._fl; if (!f.want) return; f.want--;
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); AG.renderer.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); f.frames.push({ w, h, b }); }; }
  const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), right = new AG.THREE.Vector3(1, 0, 0).applyQuaternion(q0), own = Object.hasOwn(P, 'updateCamera') ? P.updateCamera : null;
  const c = window._cam = { k: 0, step: 0, turn: 0 }, mine = () => { cam.position.copy(p0).addScaledVector(right, c.k * c.step); cam.quaternion.copy(q0); cam.rotateY(c.k * c.turn); cam.updateMatrixWorld(); c.k++; };
  for (const e of document.querySelectorAll('body > *')) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden';
  window._flicker = async (n, step, turn, live, shots, far) => { const f = window._fl; AG.S.still = !live; if (live && own) P.updateCamera = own; else P.updateCamera = mine;
    c.k = 0; c.step = step; c.turn = turn; await frames(3); c.k = 0; f.frames = []; f.want = n; await until(() => f.frames.length >= n, 30000);
    const { w, h } = f.frames[0], N = w * h, L = f.frames.map((fr) => { const l = new Float32Array(N); for (let i = 0; i < N; i++) l[i] = 0.2126 * fr.b[i * 4] + 0.7152 * fr.b[i * 4 + 1] + 0.0722 * fr.b[i * 4 + 2]; return l; });
    const T = 10, fl = new Uint8Array(N), ch = new Uint8Array(N);
    for (let k = 1; k < n; k++) for (let i = 0; i < N; i++) { const d = L[k][i] - L[k - 1][i]; if (Math.abs(d) > T) ch[i] = 1; if (k > 1) { const d0 = L[k - 1][i] - L[k - 2][i]; if (Math.abs(d) > T && Math.abs(d0) > T && Math.sign(d) !== Math.sign(d0)) fl[i] = 1; } }
    let all = 0, changed = 0; const bands = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < N; i++) { changed += ch[i]; if (fl[i]) { all++; bands[5 - Math.floor(Math.floor(i / w) * 6 / h)]++; } }
    let pics = null; if (shots) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x2 = cv.getContext('2d'), im = x2.createImageData(w, h), F = f.frames[0].b;
      const pic = (fn) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (h - 1 - y) * w + x, o = (y * w + x) * 4, v = fn(i); im.data[o] = v[0]; im.data[o + 1] = v[1]; im.data[o + 2] = v[2]; im.data[o + 3] = 255; } x2.putImageData(im, 0, 0); return cv.toDataURL('image/png'); };
      pics = { frame: pic((i) => [F[i * 4], F[i * 4 + 1], F[i * 4 + 2]]), heat: pic((i) => { const g = L[0][i] * 0.35; return fl[i] ? [255, 60, 40] : ch[i] ? [g, g + 70, g] : [g, g, g]; }) }; }
    f.frames = []; return { all: +(all / N * 100).toFixed(3), far: +(bands[far] / (N / 6) * 100).toFixed(3), changed: +(changed / N * 100).toFixed(3), pics }; };
  return true;`;

export default {
  name: 'Flicker far off',
  viewport: { w: 1280, h: 720 },
  async run(t, { base }) {
    const dir = process.env.FLICKER_SHOTS; if (dir) fs.mkdirSync(dir, { recursive: true });
    const measure = async (name, n, step, turn, live = false, far = 4) => {
      const r = await t.eval(`return window._flicker(${n}, ${step}, ${turn}, ${live}, ${!!dir}, ${far});`);
      if (dir && r.pics) for (const [k, u] of Object.entries(r.pics)) fs.writeFileSync(path.join(dir, `${name}-${k}.png`), Buffer.from(u.split(',')[1], 'base64'));
      t.metric(`${name}: pixels flickering, all / far band (changed at all)`, `${r.all}% / ${r.far}% (${r.changed}%)`); return r;
    };
    // in play, from over the top of Olympos (25 m up, the hero hidden), looking out over the sea in the morning
    await t.eval(`const s = g.SITES.peak; AG.teleport(s.x, s.z); await until(() => P.onGround, 8000); g.S.time = 0.3; await until(() => AG.terrain.pending === 0, 60000); await frames(200);
      P.root.visible = false; const v = AG.camera; v.position.set(s.x + 10, AG.heightAt(s.x + 10, s.z + 22) + 25, s.z + 22); v.lookAt(v.position.x + Math.sin(3.6) * 100, v.position.y - 6, v.position.z + Math.cos(3.6) * 100); ${HOOK}`);
    let r = await measure('play-still', 10, 0, 0, false, 3);
    t.check('in play, a held view out to sea from the top of Olympos doesn\'t flicker', r.all < 0.03, JSON.stringify(r));
    r = await measure('play-turn', 16, 0, 0.0002, false, 3);
    t.check('…and turned very slowly, under 0.25% of it flickers (it was 4.7%, the sea\'s floor showing through the sea)', r.all < 0.25, JSON.stringify(r));
    // the title: the hero on his crag over the sea of cloud, the sway held at its middle so the camera is the same each run
    await t.page.goto(`${base}/`);
    await t.page.waitForFunction(() => document.querySelector('#title .tmenu:not(.hidden)') && window.AG?.player.hero.model, null, { timeout: 180000 });
    await t.eval(`const M = (await import('/src/ui/summit.js')).SUMMIT; Object.assign(M.view, { turn: 1e9, rk: 0, hk: 0 }); await until(() => AG.terrain.pending === 0, 60000); await frames(120); ${HOOK}`);
    r = await measure('title-turn', 16, 0, 0.0002);
    t.check('the title, turned very slowly: under 0.3% of the picture flickers, and under 0.6% of the far land, sea and cloud sea', r.all < 0.3 && r.far < 0.6, JSON.stringify(r));
    r = await measure('title-slide', 16, 0.0015, 0);
    t.check('…slid very slowly: under 0.1%, and under 0.2% far off', r.all < 0.1 && r.far < 0.2, JSON.stringify(r));
    await t.eval(`Object.assign((await import('/src/ui/summit.js')).SUMMIT.view, { turn: 150, rk: 0.5, hk: 0.25 }); return true;`);
    r = await measure('title-live', 16, 0, 0, true);
    t.check('…and as it runs, swaying, the hero breathing, motes drifting: under 0.3%, and under 0.6% far off', r.all < 0.3 && r.far < 0.6, JSON.stringify(r));
  },
};
