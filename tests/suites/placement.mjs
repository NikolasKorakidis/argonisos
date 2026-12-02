// Building as a player does it: aim, and the ghost should go where you mean. Each scenario builds part of a house (also
// turned 35°, which is how most houses end up), then aims at it many slightly different ways, from outside and inside,
// and checks the ghost lands in the one spot a player would expect, allowed (green). Failures list the aims that missed.
import { LIB } from '../lib/building.mjs';

const SCENARIOS = [
  // floors: aim at the ground just past an edge and the next tile goes there
  ['a floor tile goes beside the floor you aim past (front)', `floors(); return check('floor', 0, [-1.5, 0, -4.5], 0, grid(-1.5, -0.1, -4.4, 1, 0.1, 0.8).map((t) => [[t[0], 2.4, -10], t]));`],
  ['a floor tile goes beside the floor you aim past (side)', `floors(); return check('floor', 0, [4.5, 0, 1.5], 0, grid(4.4, -0.1, 1.5, 0.8, 0.1, 1).map((t) => [[10, 2.4, t[2]], t]));`],
  ['a floor tile fills the gap between two floors', `put('floor', -1.5, 0, 0); put('floor', 4.5, 0, 0); return check('floor', 0, [1.5, 0, 0], 0, grid(1.5, 0, 0, 1, 0, 1).map((t) => [[t[0], 4, -8], t]));`],
  // walls: aim at the floor near an edge and the wall stands on that edge
  ['a wall goes on the edge of the floor you aim at (front)', `floors(); return check('wall', 0, [-1.5, 0, -3], 0, grid(-1.5, 0, -2.6, 1, 0, 0.5).map((t) => [[t[0] + 0.5, 3, -9], t]));`],
  ['a wall goes on the edge of the floor you aim at (side, from inside)', `floors(); return check('wall', Math.PI / 2, [3, 0, 1.5], Math.PI / 2, grid(2.6, 0, 1.5, 0.5, 0, 1).map((t) => [[-1, 2.6, 1.5], t, [0, 0, 1.5]]));`],
  ['a wall goes on top of the wall you aim at', `floors(); walls(); return check('wall', 0, [-1.5, 3, -3], 0, grid(-1.5, 2.85, -3.1, 1, 0.2, 0).map((t) => [[t[0] + 0.4, 4, -10], t]));`],
  // roofs: the playtest report (15 Oct), from outside and from inside, on both long sides
  ['a roof panel goes on the top of the wall you aim at (outside, front)', `floors(); walls(); return check('roof63', Math.PI, [-1.5, 3, -3], Math.PI, grid(-1.5, 2.9, -3.05, 1, 0.2, 0).map((t) => [[t[0] + 0.5, 3.6, -12], t]));`],
  ['a roof panel goes on the top of the wall you aim at (outside, back)', `floors(); walls(); return check('roof63', 0, [1.5, 3, 3], 0, grid(1.5, 2.9, 3.05, 1, 0.2, 0).map((t) => [[t[0] - 0.5, 3.6, 12], t]));`],
  ['a roof panel goes on the top of the wall you aim at (inside)', `floors(); walls(); return check('roof63', Math.PI, [1.5, 3, -3], Math.PI, grid(1.5, 2.9, -2.95, 1, 0.2, 0).map((t) => [[0.3, 2.4, 2.4], t, [0, 0, 1.4]]));`],
  ['a roof panel fills the gap between two others', `put('floor', -3, 0, -1.5); put('floor', 0, 0, -1.5); put('floor', 3, 0, -1.5); for (const x of [-3, 0, 3]) put('wall', x, 0, -3); put('roof63', -3, 3, -3, Math.PI); put('roof63', 3, 3, -3, Math.PI);
    return check('roof63', Math.PI, [0, 3, -3], Math.PI, grid(0, 4.6, -1.6, 1.4, 0.8, 0.6).map((t) => [[t[0] + 0.5, 6, -9], t]));`],
  ['a gable end goes on the top of the side wall you aim at', `floors(); walls(); return check('end63', Math.PI / 2, [-3, 3, 0], Math.PI / 2, grid(-3.05, 2.9, 0, 0, 0.2, 1).map((t) => [[-10, 3.5, t[2] + 0.3], t]));`],
  // the ridge (the reviewer, batch 9: no piece joined two panels back to back): aimed at the meeting line from outside or
  // from inside, it sits on it, whichever of the two panels the aim meets
  ['a ridge goes on the line where two roof panels meet back to back (45°)', `floors(); walls(); for (const x of [-1.5, 1.5]) { put('roof63', x, 3, -3, Math.PI); put('roof63', x, 3, 3, 0); }
    return check('ridge63', 0, [-1.5, 6, 0], 0, [...grid(-1.5, 5.9, -0.3, 1, 0.3, 0.6).map((t) => [[t[0] + 0.5, 8, -11], t]), ...grid(-1.5, 5.6, 0.2, 1, 0.2, 0.3).map((t) => [[t[0] + 0.3, 2.4, 1.5], t, [0, 0, 1]])]);`],
  ['a ridge goes on the line where two low roof panels meet back to back (26°)', `floors(); walls(); for (const x of [-1.5, 1.5]) { put('roof615', x, 3, -3, Math.PI); put('roof615', x, 3, 3, 0); }
    return check('ridge615', 0, [1.5, 4.5, 0], 0, grid(1.5, 4.45, 0.3, 1, 0.2, 0.6).map((t) => [[t[0] - 0.5, 6.5, 11], t]));`],
  // gates (batch 9: Gate Left and Right fitted nothing, the stockade had none): each aimed at the ground in its gap, from
  // in front or through it from behind, fills it, standing on the ground (which a fence row follows: so its height may
  // differ a little from the row's, put on the house's level here)
  ['a gate goes into a 2 m gap in a fence row, and a pair of gates into a 4 m one, as a double gate', `const gy = (x, z) => AG.heightAt(W(x, 0, z).x, W(x, 0, z).z) - H.y; for (const x of [-5, -1, 5]) put('fence', x, Math.min(gy(x - 1, -6), gy(x + 1, -6)), -6);
    const gate = (id, want, aims) => { const bad = []; for (const [cam, tg] of aims) { const r = aim(id, 0, cam, tg); if (!r || r.why || Math.hypot(r.at[0] - want[0], r.at[2] - want[2]) > 0.05 || Math.abs(r.at[1] - gy(r.at[0], -6)) > 0.6 || Math.abs(norm(r.rot)) > 0.05) bad.push(id + ' aimed at ' + tg.join(',') + ' → ' + (r ? r.at.map((v) => v.toFixed(2)) + (r.why ? ' (' + r.why + ')' : '') : 'no ghost')); } return bad; };
    const bad = [...gate('gateL', [-4, 0, -6], [[[-3, 2, -13], [-3, gy(-3, -6), -6]], [[-3.4, 2.5, -12], [-2.6, gy(-2.6, -6.2), -6.2]], [[-3, 1.6, 2], [-3, gy(-3, -9), -9]]]), ...gate('gateR', [4, 0, -6], [[[3, 2, -13], [3, gy(3, -6), -6]], [[2.6, 2.5, -12], [3.4, gy(3.4, -5.8), -5.8]]])];
    B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; if (bad.length) return bad.join(' | ');
    const r1 = aim('gateL', 0, [1, 2, -13], [1, gy(1, -6), -6]), r2 = aim('gateR', 0, [3, 2, -13], [3, gy(3, -6), -6]); B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; if (!r1 || r1.why || !r2 || r2.why) return 'pair: ' + JSON.stringify([r1, r2]);
    const L = put('gateL', r1.at[0], r1.at[1], r1.at[2]), Rt = put('gateR', r2.at[0], r2.at[1], r2.at[2]); B.recompute();
    return (Math.abs(r1.at[0]) < 0.05 && Math.abs(r2.at[0] - 4) < 0.05 && B.partner(L) === Rt && B.partner(Rt) === L && L.support > 0.99 && Rt.support > 0.99) || JSON.stringify({ r1: r1.at, r2: r2.at, partner: B.partner(L)?.id });`],
  ['a stockade gate goes into the gap in a stockade row', `const gy = (x, z) => AG.heightAt(W(x, 0, z).x, W(x, 0, z).z) - H.y; for (const x of [-6, -2, 6]) put('stockade', x, Math.min(gy(x - 2, 6), gy(x + 2, 6)), 6); const bad = [], y = gy(2, 6);
    for (const [cam, tg] of [[[2, y + 2.5, -4], [2, y, 6]], [[1.4, y + 3, -3], [2.6, y + 0.1, 6]], [[2, y + 2.5, -2], [2, y + 1.2, 6]], [[2, y + 2.5, 14], [2, y, 6]]]) { const r = aim('stockadeGate', 0, cam, tg); if (!r || r.why || Math.hypot(r.at[0] - 2, r.at[2] - 6) > 0.05 || Math.abs(norm(r.rot)) > 0.05 && Math.abs(Math.abs(norm(r.rot)) - Math.PI) > 0.05) bad.push('aimed at ' + tg.join(',') + ' → ' + (r ? r.at.map((v) => v.toFixed(2)) + ' turn ' + r.rot.toFixed(2) + (r.why ? ' (' + r.why + ')' : '') : 'no ghost')); }
    B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; return bad.length === 0 || bad.join(' | ');`],
  // doors: only ever into a door frame, never hanging in the air
  ['a door frame goes in the gap in a wall line', `floors(); walls(['f2']); return check('doorframe', 0, [1.5, 0, -3], 0, grid(1.5, 0, -2.6, 1, 0, 0.4).map((t) => [[t[0], 3, -9], t]));`],
  ['a door goes into the door frame you aim at (outside)', `floors(); walls(['f2']); put('doorframe', 1.5, 0, -3); return check('door', 0, [0.8, 0, -3], 0, grid(1.5, 1.2, -3, 1.1, 1.6, 0).map((t) => [[t[0], 2.2, -9], t]));`],
  ['a door goes into the door frame you aim at (inside)', `floors(); walls(['f2']); put('doorframe', 1.5, 0, -3); return check('door', Math.PI, [2.2, 0, -3], Math.PI, grid(1.5, 1.2, -3, 1.1, 1.6, 0).map((t) => [[t[0], 2.2, 2.5], t, [t[0], 0, 1]]));`],
  ['aimed anywhere else, a door is refused rather than hung in the air', `floors(); walls(['f2']); put('doorframe', 1.5, 0, -3); const bad = [];
    for (const t of [[-1.5, 2.9, -3.05], [3, 1, 0], [0, 0, 0], [-3.05, 1.5, 1.5]]) { const r = aim('door', 0, [t[0] * 1.5, 3, -10], t); if (r && !r.why) bad.push(t.join(',') + ' → ' + r.at.map((v) => v.toFixed(2))); }
    return bad.length === 0 || 'placed away from a frame: ' + bad.join(' | ');`],
  // a second storey, posts and beams, half walls, stairs
  ['a floor tile goes on top of the walls you aim at (second storey, from inside)', `floors(); walls(); return check('floor', 0, [-1.5, 3, -1.5], 0, grid(-1.5, 2.95, -2.95, 1, 0.1, 0).map((t) => [[t[0] + 0.3, 2.3, 1.5], t, [0, 0, 1]]));`],
  ['a post goes on the corner of the floor you aim at', `floors(); return check('beamV', 0, [3, 0, -3], null, grid(2.85, 0, -2.85, 0.3, 0, 0.3).map((t) => [[7, 3, -7], t]));`],
  ['a beam goes across the tops of two posts', `floors(); put('beamV', 3, 0, -3); put('beamV', 3, 0, 0); return check('beamH', Math.PI / 2, [3, 3, -1.5], Math.PI / 2, grid(3, 3, -1.5, 0, 0.1, 1.2).map((t) => [[8, 4, t[2]], t]));`],
  ['a half wall goes on the edge of the floor you aim at', `floors(); return check('wallHalf', 0, [1.5, 0, -3], 0, grid(1.5, 0, -2.6, 1, 0, 0.4).map((t) => [[t[0], 3, -9], t]));`],
  // the pieces of Patch 23: a window wall, a narrow wall and a triangle wall on a floor's edge, the low roof on a wall's
  // top, log posts and beams as the plank ones
  ['a window wall goes on the edge of the floor you aim at', `floors(); return check('wallWindow', 0, [-1.5, 0, -3], 0, grid(-1.5, 0, -2.6, 1, 0, 0.5).map((t) => [[t[0] + 0.5, 3, -9], t]));`],
  ['a narrow wall goes on the edge of the floor you aim at, by its nearer half', `floors(); return check('wallNarrow', 0, [-2.25, 0, -3], 0, grid(-2.25, 0, -2.7, 0.4, 0, 0.3).map((t) => [[t[0], 3, -9], t]));`],
  ['a triangle wall goes on the edge of the floor you aim at', `floors(); return check('wallTri', 0, [1.5, 0, -3], 0, grid(1.5, 0, -2.6, 1, 0, 0.4).map((t) => [[t[0], 3, -9], t]));`],
  ['a low roof panel goes on the top of the wall you aim at', `floors(); walls(); return check('roof615', Math.PI, [-1.5, 3, -3], Math.PI, grid(-1.5, 2.9, -3.05, 1, 0.2, 0).map((t) => [[t[0] + 0.5, 3.6, -12], t]));`],
  ['a log post goes on the corner of the floor you aim at', `floors(); return check('postLog', 0, [3, 0, -3], null, grid(2.85, 0, -2.85, 0.3, 0, 0.3).map((t) => [[7, 3, -7], t]));`],
  ['a log beam goes across the tops of two log posts', `floors(); put('postLog', 3, 0, -3); put('postLog', 3, 0, 0); return check('beamLog', Math.PI / 2, [3, 3, -1.5], Math.PI / 2, grid(3, 3, -1.5, 0, 0.1, 1.2).map((t) => [[8, 4, t[2]], t]));`],
  // playtest (15 Oct): long stairs never attached to an upper floor. A front terrace on two posts, one storey up; the long
  // stairs climb to its outer edge from the ground in front, aimed at the edge they should reach or at where they start
  ['long stairs reach the edge of an upper floor (aimed at the top)', `floors(); walls(); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 3, z); put('beamV', -3, 0, -6); put('beamV', 0, 0, -6); put('floor', -1.5, 3, -4.5);
    return stairsCheck(grid(-1.5, 2.95, -6.05, 1, 0.1, 0).map((t) => [[t[0] + 0.4, 2.2, -14], t, [t[0], 0, -11.5]]));`],
  ['long stairs reach the edge of an upper floor (aimed at where they start)', `floors(); walls(); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) put('floor', x, 3, z); put('beamV', -3, 0, -6); put('beamV', 0, 0, -6); put('floor', -1.5, 3, -4.5);
    return stairsCheck(grid(-1.5, -0.1, -9.8, 0.8, 0.1, 0.6).map((t) => [[t[0] + 0.4, 3.5, -16], t, [t[0], 0, -13]]));`],
  // what a click does: the piece goes where the ghost was
  ['clicking places the piece where the ghost stood', `floors(); walls(); const I = (await import('/src/input.js')).input; const r = aim('roof63', Math.PI, [-1, 3.6, -12], [-1.5, 2.9, -3.05]); if (!r || r.why) return 'ghost: ' + JSON.stringify(r);
    const before = new Set(B.placed); I.clicks.push(0); B.update(0.016); I.clicks.length = 0; const fresh = B.placed.filter((q) => !before.has(q)), p = fresh[0]; if (!p) return 'nothing placed'; const at = local(p.pos);
    B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null; return (fresh.length === 1 && p.id === 'roof63' && Math.hypot(at[0] + 1.5, at[1] - 3, at[2] + 3) < 0.05) || 'placed ' + p?.id + ' at ' + at.map((v) => v.toFixed(2));`],
  // a sweep of random aims with every kind of piece: whatever the ghost offers as allowed must be held by something
  ['300 random aims: an allowed ghost always stands on the ground, joins something built, or (a door) fills a frame', `floors(); walls(['f2']); put('doorframe', 1.5, 0, -3); put('roof63', -1.5, 3, -3, Math.PI);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; const ids = ['floor', 'wall', 'wallHalf', 'doorframe', 'door', 'beamV', 'beamH', 'stairs', 'roof63', 'end63', 'fence', 'wallWindow', 'wallNarrow', 'wallTri', 'roof615', 'postLog', 'beamLog'], bad = []; let allowed = 0;
    const snapsAll = B.placed.flatMap((q) => q.snaps);
    for (let k = 0; k < 300; k++) {
      const id = ids[Math.floor(rnd() * ids.length)], a = rnd() * 6.283, r0 = 4 + rnd() * 8, cam = [Math.cos(a) * r0, 1.5 + rnd() * 4, Math.sin(a) * r0], tg = [(rnd() - 0.5) * 8, rnd() * 4, (rnd() - 0.5) * 8];
      const r = aim(id, Math.floor(rnd() * 4) * Math.PI / 2, cam, tg); if (!r || r.why) continue; allowed++;
      const def = B.piece(id), pos = W(...r.at), rot = r.rot + R, mine = B.snapsOf(def, pos, rot);
      const held = B.grounded(def, pos, rot) || mine.some((m) => snapsAll.some((q) => q.distanceTo(m) < 0.05)) || (def.door && B.doorFrameAt(pos, rot));
      if (!held || B.blocked(def, pos, rot)) bad.push(id + ' at ' + r.at.map((v) => v.toFixed(2)) + (held ? ' overlapping' : ' in the air'));
    }
    B.sel = null; if (B.ghost) AG.scene.remove(B.ghost); B.ghost = null;
    return (bad.length === 0 && allowed > 60) || (allowed + ' allowed, ' + bad.length + ' bad: ' + bad.slice(0, 4).join(' | '));`],
];

export default {
  name: 'Placement',
  async run(t) {
    await t.eval(`window._spot = { x: P.pos.x + 30, z: P.pos.z + 10 }; return true;`);   // (the same spot for both runs)
    for (const [label, R] of [['', 0], [' (house turned 35°)', 35 * Math.PI / 180]]) {
      await t.eval(`const { x, z } = window._spot; window._H = { x, z, y: AG.heightAt(x, z) + 0.05, R: ${R} }; return true;`);
      for (const [name, code] of SCENARIOS) await t.step(name + label, `${LIB} ${code}`);
    }
  },
};
