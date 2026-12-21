// The graphics card timed part by part (Shift+F4 with the overlay open, src/ui/cost.js): it goes through its list, puts
// everything back as it was, makes no new shaders that stay behind, and its table is in the report F4 copies.
export default {
  name: 'Timing the card',
  async run(t) {
    const r = await t.eval(`g.weatherRain = () => 0; AG.S.peaceful = true; const { COST } = await import('/src/ui/cost.js'), { perfReport } = await import('/src/ui/perf.js'), { GFX, ADAPT, composer, atmosphere, bloom } = await import('/src/render/core.js'), { setPerfOverlay } = await import('/src/ui/settings.js'), { input } = await import('/src/input.js');
      setPerfOverlay(true); await sleep(1500); ADAPT.min = ADAPT.max = 1; const px = () => AG.renderer.domElement.width; const state = () => JSON.stringify({ samples: GFX.samples, adapt: ADAPT.on, passes: [composer.passes.includes(atmosphere), bloom.enabled], shadows: AG.renderer.shadowMap.autoUpdate, named: ['vegetation', 'terrain', 'grass', 'sea', 'sky'].map((n) => AG.scene.children.filter((o) => o.name === n).some((o) => o.visible)) });
      ADAPT.on = true; const before = state(), px0 = px(); input.keys.ShiftLeft = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift' })); dispatchEvent(new KeyboardEvent('keydown', { code: 'F4', key: 'F4', shiftKey: true })); dispatchEvent(new KeyboardEvent('keyup', { code: 'F4', key: 'F4' }));
      const began = await until(() => COST.on, 3000); dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' })); input.keys.ShiftLeft = false; const ended = began && await until(() => !COST.on, 120000); await frames(3);
      const out = { began: !!began, ended: !!ended, same: state() === before && px() === px0, before, after: state(), table: COST.table, told: !!COST.table && perfReport(AG.renderer).includes(COST.table) }; setPerfOverlay(false); return out;`, 180000);
    console.log(r.table);
    t.check('Shift+F4 times each part of the picture', r.began && r.ended && (r.table?.split('\n').length || 0) === 13, JSON.stringify(r));
    t.check('…everything back as it was after', r.same, r.before + ' → ' + r.after);
    t.check('…and the report F4 copies has it', r.told);
    const ms = (name) => { const l = r.table?.split('\n').find((q) => q.trim().startsWith(name + ':')); return l ? [+l.match(/: ([\d.]+)/)[1], +l.match(/draws, ([\d.]+)M/)[1]] : [0, 0]; };
    t.check('…each part really left out: fewer triangles without the trees, the ground, the grass', ['no trees', 'no ground', 'no grass'].every((n) => ms(n)[1] < ms('everything')[1]), JSON.stringify(['everything', 'no trees', 'no ground', 'no grass'].map((n) => [n, ...ms(n)])));
  },
};
