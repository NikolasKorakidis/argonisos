// The Chimera's serpent, frame by frame through a whole fight (tests/lib/serpent.mjs): its neck once leapt about, worked out
// afresh each frame as a curve with many ways of lying (in a third of the frames some joint of it went faster than 40 m/s,
// 485 at its worst, folded flat on itself). It is one heavy body now (creatures/serpent.js), and this is what a body may do:
//                 calm: outside its blows      in a blow     as it was, calm and in a blow
//   speed  m/s    no joint of it faster                      485      713
//   acc    m/s²   nor taken from still to that in a frame    44,400   209,000
//   turn   rad/s  nor any bone turning faster                215      773
//   bend   °      nor folded further on the next             180      180
//   twist  °      nor wrung further round on it              180      180
//   ground m      nor deeper in the ground                   1.2
//   body   m      nor in the beast's own trunk               2.9
import { begin } from '../lib/chimera.mjs';
import { FIGHT_THROUGH } from '../lib/serpent.mjs';
const MAY = { calm: { speed: 80, acc: 4200, turn: 52, bend: 95, twist: 60, ground: 0.15, body: 0.4 }, blow: { speed: 110, acc: 8000, turn: 75, bend: 95, twist: 60, ground: 0.3, body: 0.6 } };
const UNIT = { speed: 'm/s', acc: 'm/s²', turn: 'rad/s', bend: '°', twist: '°', ground: 'm', body: 'm' };
export default {
  name: 'The Chimera: how its serpent moves',
  slow: true,
  viewport: { w: 640, h: 360, query: 'arena', setup: false },
  async run(t) {
    await begin(t);
    const r = await t.eval(FIGHT_THROUGH(30));
    await t.step('a fight through every phase of it, its moves broken off and run together, and its end', `return ${r.burnt && r.fell && r.calm.n > 5000 && r.blow.n > 900} || ${JSON.stringify(JSON.stringify({ burnt: r.burnt, fell: r.fell, calm: r.calm.n, blow: r.blow.n }))}`);
    for (const [when, may] of Object.entries(MAY)) for (const [k, most] of Object.entries(may)) {
      const v = r[when][k]; await t.step(`${when === 'calm' ? 'outside its blows' : 'in a blow'}, ${k} never over ${most} ${UNIT[k]} (${v.toFixed(k === 'ground' || k === 'body' ? 2 : 0)})`, `return ${v <= most} || ${JSON.stringify(`${v.toFixed(2)} at ${r[when]['at_' + k]}`)}`);
    }
  },
};
