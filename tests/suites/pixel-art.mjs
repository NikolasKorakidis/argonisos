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
