#!/usr/bin/env node
// Picks the trees birds sing in and writes them into src/world/bird-points.js: node tools/bird-points.mjs, after any change to
// how the trees are laid out (tests/suites/world.mjs says when the ones there are no longer trees). It lays out a cell of
// trees for each, some seconds of work, too much to do in the game at every start. Always the same ones: dice of their own.
// Nearly half lie within a walk of where you start, so the meadows are not silent; none stand near another, and none where
// nothing lives.
import { writeFileSync } from 'node:fs';
import { heightAt, biomeWeights } from '../src/world/gen.js';
import { START } from '../src/world/sites.js';
import { layoutCell, treeDensity, mtnK, SPECIES, SP, STRIDE, CELL } from '../src/world/flora.js';
import { deadAt } from '../src/world/dead-form.js';
import { burntAt } from '../src/world/lair-form.js';
import { hash21 } from '../src/util/math.js';

const BIRDS_N = 150;   // (ninety until 23 Dec: long walks had no song at all)
const HOME = 60, HOME_R = 560, LAND_R = 1500, APART = 62;   // (how many near the start, how near; how far out the rest go; the least distance between two)
// [x, y, z, cell x, cell z, index in the cell] for each, y up in the crown
function birdPoints() {
  const out = [], w = {}, apart = (x, z) => out.every((b) => Math.hypot(b[0] - x, b[2] - z) >= APART);
  for (let k = 0; out.length < BIRDS_N && k < 9000; k++) {
    const home = out.length < HOME && k < 3000, a = hash21(k, 71.3) * Math.PI * 2, r = Math.sqrt(hash21(k, 19.7)) * (home ? HOME_R : LAND_R), x = (home ? START.x : 0) + Math.cos(a) * r, z = (home ? START.z : 0) + Math.sin(a) * r;
    const h = heightAt(x, z); if (h < 1.5 || !apart(x, z) || mtnK(x, z) > 0.2 || treeDensity(x, z, h, biomeWeights(x, z, w)) * 36 < 0.3 || deadAt(x, z) > 0.05 || burntAt(x, z) > 0.05) continue;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), it = layoutCell(cx, cz); let best = -1, bd = 26;
    for (let o = 0; o < it.length; o += STRIDE) { if (it[o] === SP.titan || SPECIES[it[o]].res !== 'tree' || !(it[o + 6] > 0)) continue; const d = Math.hypot(it[o + 2] - x, it[o + 4] - z); if (d < bd) { bd = d; best = o; } }
    if (best >= 0 && apart(it[best + 2], it[best + 4])) out.push([+it[best + 2].toFixed(1), +(it[best + 3] + 5.5 * Math.min(1.5, it[best + 6])).toFixed(1), +it[best + 4].toFixed(1), cx, cz, best / STRIDE]);
  }
  return out;
}

const P = birdPoints();
writeFileSync(new URL('../src/world/bird-points.js', import.meta.url), `// Where birds sing (the tester, 22 Dec: "bird sounds to have particular points, on trees, 90 in the whole world"; the user, 23 Dec: 150; loud under the tree
// and gone from 20 m away): each a tree of the layout, [x, y up in its crown, z, cell x, cell z, index in the cell]. Written by
// tools/bird-points.mjs; a tree felled takes its bird with it (game.js).
export const BIRD_R = 20;   // (how far one is heard, metres)
export const BIRDS = [
${P.map((p) => '  ' + JSON.stringify(p)).join(',\n')},
];
`);
console.log(`${P.length} trees with a bird in them`);
