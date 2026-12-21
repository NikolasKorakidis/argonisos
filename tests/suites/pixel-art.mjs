// The Pixel texture setting's Pixel art (render/pixel.js PX_ART and pxaMat; the light in core.js): its code is only in
// programs of its own (PXA_ON), Mild after it is as Mild before it, nothing fails to compile with it, and the tour's places are
// pictured with Mild and with Pixel art side by side (tests/reports/shots/pixel-art-<place>-<mild|art>.png, for the eye).
import { visit } from '../lib/places.mjs';
import { read, shrink, compare } from '../lib/image.mjs';

export default {
  name: 'Pixel art',
  slow: true,
  viewport: { w: 1280, h: 720 },
  async run(t) {
    await t.eval(`for (const e of document.querySelectorAll('body > *')) if (e.tagName !== 'CANVAS') e.style.visibility = 'hidden'; return true;`);
    const set = (v) => t.eval(`const S = await import('/src/ui/settings.js'); S.setPixel('${v}'); await frames(4); return true;`);
    // Mild is the game's one look (21 Dec): not in the menu, and another tried for a test is not kept
    await set('strong');
    t.check('one look for everyone: no Pixel texture row in the menu, and nothing of it stored', await t.eval(`const S = await import('/src/ui/settings.js'); S.setSens(S.SETTINGS.sens); return !document.querySelector('#sPix') && !('pixel' in JSON.parse(localStorage.getItem('argonisos.settings.v1')));`), 'the row or the stored choice is still there');
    // A body's texels are measured on its shape at rest: one stored smaller than it stands (the skeleton's, a hundredth)
    // had texels as big as itself, and was one flat colour from head to foot
    const bodies = await t.eval(`AG.S.peaceful = true; const U = await import('/src/render/pixel.js'), T3 = await import('/vendor/three/three.module.js'), out = {};
      for (const ty of ['skeleton', 'skeletonArcher', 'giant', 'dryad', 'deer', 'hog']) { const c = g.creatures.spawn(ty, P.pos.x + 8, P.pos.z, { level: 2, young: false }); let m = null;
        await until(() => { (c.obj || c.body.obj).traverse((o) => { if (o.isSkinnedMesh) m ||= o; }); return m; }, 8000); if (!m) { out[ty] = 'no body'; g.creatures.remove(c); continue; }
        m.updateWorldMatrix(true, false); m.geometry.computeBoundingBox(); const s = Math.max(...m.geometry.boundingBox.getSize(new T3.Vector3()).multiply(new T3.Vector3().setFromMatrixScale(m.matrixWorld)).toArray());
        out[ty] = +(s * U.pxDense(m.material) * 16).toFixed(1); g.creatures.remove(c); } return out;`);
    t.check('every body is some sixteen texels tall or more', Object.values(bodies).every((n) => n > 14), JSON.stringify(bodies));
    let first = null;
    for (const name of ['meadow', 'grove', 'forest', 'temple', 'summit', 'golden']) {
      await set('mild'); await visit(t, name);
      await t.shot(`${name}-mild`, { hud: false }); if (!first) first = shrink(read(await t.page.screenshot()), 4);
      await set('art'); await t.wait(1500);
      await t.shot(`${name}-art`, { hud: false });
      const art = await t.eval(`return AG.renderer.info.programs.filter((p) => p.cacheKey.includes('PXA_ON')).length;`);
      t.check(`${name}: Pixel art draws with programs of its own (${art})`, art >= 10, `${art} with PXA_ON`);
    }
    // (back at the first place, on Mild again: as it was before Pixel art was ever on)
    await set('mild'); await visit(t, 'meadow');
    const c = compare(first, shrink(read(await t.page.screenshot()), 4));
    t.check('Mild after Pixel art looks as Mild before it', c.changed <= 0.02 && c.mean <= 4, `${(c.changed * 100).toFixed(1)}% changed, mean ${c.mean.toFixed(1)}`);
  },
};
