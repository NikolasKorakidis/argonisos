// The skeletons think (creatures.js SMART, creatures/nav.js), Valheim's way: in a maze built of colliders here (ten-metre
// corridors with dead ends and loops, as the Labyrinth's, plus a U-shaped trap and a doorway) a skeleton finds its way to
// you, never stuck for more than about two seconds; a group spreads out and takes turns, no more than three swinging at
// once; one that sees you calls the others; one that loses you searches where it last saw you, then goes back to its
// post; it hears you sprint behind it but not sneak; no blow ever lands through a wall or from beyond its reach; and ten
// of them finding their ways through the maze cost little a frame. Pictures from above as they go.
import { visit } from '../lib/places.mjs';

// in the page: walls of colliders (rows of posts, as the sites' are, twenty metres tall) along segments [x0, z0, x1, z1]
// about (cx, cz), each drawn as a low grey box so the pictures show them; _unmaze takes them away again. _grid: a maze of
// n × n cells s metres across (a seeded depth-first one, with a few more walls opened for loops), as segments
const MAZE = `window._maze = (segs, cx, cz) => { const list = [], T3 = AG.THREE, G = window._mazeG ||= new T3.Group(), mat = window._mazeM ||= new T3.MeshStandardMaterial({ color: 0x9a8f7c, roughness: 0.9 }); g.scene.add(G);
    for (const [x0, z0, x1, z1] of segs) { const ax = cx + x0, az = cz + z0, bx = cx + x1, bz = cz + z1, len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 0.6));
      for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; list.push({ x, z, r: 0.45, h: 20, y: AG.heightAt(x, z) - 1, wall: true, ref: { site: true } }); }
      const m = new T3.Mesh(new T3.BoxGeometry(0.9, 5, len + 0.9), mat); m.position.set((ax + bx) / 2, (AG.heightAt(ax, az) + AG.heightAt(bx, bz)) / 2 + 1.5, (az + bz) / 2); m.rotation.y = Math.atan2(bx - ax, bz - az); m.castShadow = m.receiveShadow = true; G.add(m); }
    g.colliders.addGroup('testmaze', list); return list.length; };
  window._unmaze = () => { g.colliders.removeGroup('testmaze'); const G = window._mazeG; if (G) for (const m of [...G.children]) { m.geometry.dispose(); G.remove(m); } };
  window._grid = (n, s, seed) => { let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, E = new Array(n * n).fill(true), S = new Array(n * n).fill(true), seen = new Array(n * n).fill(false), st = [0]; seen[0] = true;
    while (st.length) { const c = st[st.length - 1], i = c % n, j = (c - i) / n, nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen[b * n + a]);
      if (!nb.length) { st.pop(); continue; } const [a, b] = nb[Math.floor(rnd() * nb.length)], k = b * n + a; if (a > i) E[c] = false; else if (a < i) E[k] = false; else if (b > j) S[c] = false; else S[k] = false; seen[k] = true; st.push(k); }
    for (let q = 0; q < n; q++) { const c = Math.floor(rnd() * n * n); if (c % n < n - 1) E[c] = false; else if (c < n * (n - 1)) S[c] = false; }   // (loops)
    const h = n * s / 2, segs = [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i, x = -h + i * s, z = -h + j * s; if (i < n - 1 && E[c]) segs.push([x + s, z, x + s, z + s]); if (j < n - 1 && S[c]) segs.push([x, z + s, x + s, z + s]); }
    return segs; };
  window._cellAt = (n, s, i, j) => ({ x: -n * s / 2 + (i + 0.5) * s, z: -n * s / 2 + (j + 0.5) * s });`;
// in the page: you held at (x, z), unhurt (a few of them at once would kill a fresh hero, and the hunt would end); the blows that land on you counted (where from, how far, through a wall?)
const HOLD = `window._pin = (x, z) => { clearInterval(window._pinT); if (P.dead) P.revive(x, z); P.stats.god = true; P.spawn(x, z); window._pinT = setInterval(() => { P.pos.x = x; P.pos.z = z; P.hv.set(0, 0, 0); P.stats.health = P.stats.maxHealth; }, 50); };
  window._unpin = () => { clearInterval(window._pinT); P.stats.god = false; };
  if (!window._blows) { window._blows = []; const real = g.combat.hitPlayer.bind(g.combat); g.combat.hitPlayer = (c, dmg, o) => { if (!o?.from && c && !c.boss) { const d = c.pos.distanceTo(P.pos); window._blows.push({ type: c.type, d: +d.toFixed(2), reach: +(c.T.reach + c.T.r + 0.6).toFixed(2), walled: g.creatures.walled(c, P.pos, d), e: +(c.atkE ?? 0).toFixed(2), tense: !!c.body.move?.tense }); } return real(c, dmg, o); }; }
  window._clear = () => { for (const c of [...g.creatures.list]) g.creatures.remove(c); };
  window._sk = (x, z, o = {}) => { const c = g.creatures.spawn('skeleton', x, z, { level: 0, ...o }); return c; };
  window._over ||= (q) => { if (!window._overUp) { const up = P.update.bind(P); window._overUp = up; P.update = function (dt) { const r = up(dt), w = window._overAt; if (w) { AG.camera.position.set(w[0], w[1], w[2]); AG.camera.lookAt(w[3], w[4], w[5]); } return r; }; } window._overAt = q; };`;
// how long a skeleton stood stuck: wanting to go (hunting or searching its way there, not swinging, reeling or at your
// side) yet moving under 5 cm in a tenth of a second, counted in a row; and its own count of the same (c.jam)
const WATCH = `window._watch = (cs) => { const w = { worst: 0, jam: 0, run: cs.map(() => 0), last: cs.map((c) => c.pos.clone()) }; w.iv = setInterval(() => { cs.forEach((c, i) => { if (c.dead) return; const moved = Math.hypot(c.pos.x - w.last[i].x, c.pos.z - w.last[i].z); w.last[i].copy(c.pos);
      const going = (c.state === 'chase' && c.pos.distanceTo(P.pos) > 4.5) || (c.state === 'search' && !c.arrived) || c.state === 'return'; w.run[i] = going && !(c.staggerT > 0) && moved < 0.05 ? w.run[i] + 0.1 : 0; w.worst = Math.max(w.worst, w.run[i]); w.jam = Math.max(w.jam, c.jam || 0); }); }, 100); return w; };`;
const SETUP = `${MAZE} ${HOLD} ${WATCH}`;
const N = 5, S = 10;   // (the maze: five cells of ten metres a side, its corridors nine metres wide between the walls)

export default {
  name: 'Skeletons',
  slow: true,
  async run(t) {
    await visit(t, 'meadow');
    await t.eval(`AG.S.still = false; AG.S.timeScale = 0; AG.S.time = 0.3; window._C = P.pos.clone().add(new V(0, 0, 40)); return true;`);
    // the maze, a little way off from the clearing's middle (its trees in it too: they are in the way like the walls)
    const built = await t.eval(`${SETUP} window._clear(); const O = window._C; return window._maze(window._grid(${N}, ${S}, 11), O.x, O.z);`);
    t.metric('maze posts', built);
    await t.eval(`${SETUP} const O = window._C, a = window._cellAt(${N}, ${S}, 0, 0); window._pin(O.x + a.x, O.z + a.z); await sleep(2500); return true;`);
    await t.shot('maze', { hud: false });

    // ---- through the maze: from the far corner to you, by the way round its walls
    const run = await t.eval(`${SETUP} const O = window._C, a = window._cellAt(${N}, ${S}, 0, 0), b = window._cellAt(${N}, ${S}, ${N - 1}, ${N - 1}); window._clear(); window._pin(O.x + a.x, O.z + a.z); await sleep(300);
      const c = window._sk(O.x + b.x, O.z + b.z, { aware: true }); c.state = 'chase'; const w = window._watch([c]), t0 = performance.now(); const u0 = g.creatures.unjams;
      let got = 0, len = 0, prev = c.pos.clone(); window._over([O.x, O.y + 75, O.z + 22, O.x, O.y, O.z]);
      while (performance.now() - t0 < 60000) { len += Math.hypot(c.pos.x - prev.x, c.pos.z - prev.z); prev.copy(c.pos); const d = c.pos.distanceTo(P.pos); if (d < 3.2 && !g.creatures.walled(c, P.pos, d)) { got = (performance.now() - t0) / 1000; break; } await frames(1); }
      clearInterval(w.iv); window._over(null); const straight = Math.hypot(a.x - b.x, a.z - b.z); return { got: +got.toFixed(1), walked: +len.toFixed(0), straight: +straight.toFixed(0), worst: +w.worst.toFixed(1), jam: +w.jam.toFixed(2), unjams: g.creatures.unjams - u0, state: c.state };`);
    t.metric('one through the maze (s to reach you, metres walked against the straight line, the longest it stood stuck)', run);
    t.check('a skeleton finds its way to you through the maze, from its far corner, within 60 s', run.got > 0 && run.walked > run.straight * 1.2, JSON.stringify(run));
    t.check('…never stuck for more than 2 s on the way', run.worst <= 2 && run.jam <= 2, JSON.stringify(run));

    // ---- a picture sequence: four of them coming through the maze to you, from above
    await t.eval(`${SETUP} const O = window._C, a = window._cellAt(${N}, ${S}, 0, 0); window._clear(); window._pin(O.x + a.x, O.z + a.z); for (const [i, j] of [[4, 4], [4, 0], [0, 4], [2, 2]]) { const b = window._cellAt(${N}, ${S}, i, j), c = window._sk(O.x + b.x, O.z + b.z, { aware: true }); c.state = 'chase'; } window._over([O.x, O.y + 75, O.z + 22, O.x, O.y, O.z]); return true;`);
    for (const s of [1, 5, 10, 16]) { await t.eval(`await sleep(${s === 1 ? 1000 : s === 5 ? 4000 : s === 10 ? 5000 : 6000}); return true;`); await t.shot(`maze-${s}s`, { hud: false }); }
    await t.eval(`window._over(null); return true;`);

    // ---- the U-shaped trap: it starts at the bottom of a U whose closed end faces you, and must walk out of its mouth and
    // round, not push into the wall between; then a doorway: through it, not into the wall beside it
    const trap = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(70, 0, 0));
      window._maze([[-6, -4, 6, -4], [-6, -4, -6, 8], [6, -4, 6, 8], [-14, 18, -1.6, 18], [1.6, 18, 14, 18]], O.x, O.z);
      window._pin(O.x, O.z - 14); await sleep(400); const out = {};
      for (const [k, x, z, px, pz] of [['u', 0, 0, 0, -14], ['door', 0, 26, 0, 10]]) { window._pin(O.x + px, O.z + pz); await sleep(200); window._clear(); const c = window._sk(O.x + x, O.z + z, { aware: true }); c.state = 'chase'; c.yaw = Math.atan2(px - x, pz - z);
        const w = window._watch([c]), t0 = performance.now(); let got = 0, tr = [], tn = 0; while (performance.now() - t0 < 30000) { const d = c.pos.distanceTo(P.pos); if (d < 3.2 && !g.creatures.walled(c, P.pos, d)) { got = (performance.now() - t0) / 1000; break; } if (performance.now() - t0 > tn) { tn += 2000; tr.push([+(c.pos.x - O.x).toFixed(1), +(c.pos.z - O.z).toFixed(1), c.state, +d.toFixed(1)]); } await frames(1); }
        clearInterval(w.iv); out[k] = { got: +got.toFixed(1), worst: +w.worst.toFixed(1), jam: +w.jam.toFixed(2), trace: got ? undefined : tr }; }
      window._over([O.x, O.y + 45, O.z + 2, O.x, O.y, O.z + 2]); await sleep(600); return out;`);
    await t.shot('trap', { hud: false }); await t.eval(`window._over(null); return true;`);
    t.metric('the U-shaped trap and the doorway (s to reach you, longest stuck)', trap);
    t.check('out of the U-shaped trap and round to you within 30 s, never stuck more than 2 s', trap.u?.got > 0 && trap.u.worst <= 2, JSON.stringify(trap.u));
    t.check('through the doorway to you within 30 s, never stuck more than 2 s', trap.door?.got > 0 && trap.door.worst <= 2, JSON.stringify(trap.door));

    // ---- one alone, in the open (the user, 2 Dec: "way too unpredictable"): it walks straight at you, its heading
    // changing smoothly; it stops at striking distance; its blows come at a steady beat, each after its held wind-up; and
    // it never backs off from you unless you're right on top of it
    const steady = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(-60, 0, -30)); window._pin(O.x, O.z); await sleep(300); const c = window._sk(O.x + 9, O.z + 13, { aware: true }); c.state = 'chase'; await until(() => c.body.mixer, 20000);
      const stopAt = c.T.reach + c.T.r * 0.5, t0 = performance.now(); let y0 = c.yaw, turn = 0, rate = 0, prev = performance.now(), back = 0, starts = [], was = c.state, lastD = c.pos.distanceTo(P.pos), arrived = 0;
      await until(() => { const now = performance.now(), dt = (now - prev) / 1000; prev = now; const d = c.pos.distanceTo(P.pos);
        if (!arrived && d < stopAt + 0.3) arrived = (now - t0) / 1000;
        if (!arrived && now - t0 > 600 && dt > 0) { const dy = Math.abs(Math.atan2(Math.sin(c.yaw - y0), Math.cos(c.yaw - y0))); turn += dy; rate = Math.max(rate, dy / dt); }
        if (c.state === 'attack' && was !== 'attack') starts.push(now / 1000); was = c.state;
        if (arrived && c.state === 'chase' && !(c.staggerT > 0) && dt > 0 && (d - lastD) / dt > 0.6 && d > stopAt - 0.8) back++;
        y0 = c.yaw; lastD = d; return now - t0 > 20000; }, 21000);
      const gaps = starts.slice(1).map((s, i) => +(s - starts[i]).toFixed(2)); return { arrived: +arrived.toFixed(1), turnDeg: +(turn * 57.3).toFixed(0), maxDegS: +(rate * 57.3).toFixed(0), gaps, spread: gaps.length ? +(Math.max(...gaps) - Math.min(...gaps)).toFixed(2) : null, back };`);
    t.metric('one alone (s to reach striking distance, the whole turn of its heading and its fastest on the way, s between its blows, back-offs without a reason)', steady);
    t.check('one alone walks straight at you, its heading changing smoothly (under 30° in all, under 120°/s), and stops at striking distance', steady.arrived > 0 && steady.turnDeg < 30 && steady.maxDegS < 120, JSON.stringify(steady));
    t.check('…its blows come at a steady beat (at least four, their gaps within 0.4 s of one another), and it never backs off without a reason', steady.gaps.length >= 3 && steady.spread <= 0.4 && steady.back === 0, JSON.stringify(steady));

    // ---- a group in the open: six of them about you; they spread round you and take turns, three at most swinging at
    // once (five or more: three may press you), the others circling a few metres out; more than three of them get a turn
    const group = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(-60, 0, 0)); window._pin(O.x, O.z); await sleep(300); P.stats.god = true;
      const cs = [0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.047, c = window._sk(O.x + Math.cos(a) * 9, O.z + Math.sin(a) * 9, { aware: true }); c.state = 'chase'; return c; }); const n0 = window._blows.length;
      let most = 0, gap = 99, struck = new Set(), engaged = 0, wd = 0, wn = 0, back = 0, flips = 0, fastest = 0; const t0 = performance.now(), ang = cs.map(() => null), dir = cs.map(() => 0), dist = cs.map((c) => c.pos.distanceTo(P.pos)); let prev = t0; P.camDist = 9;
      const why = []; while (performance.now() - t0 < 22000) { const now = performance.now(), q = now - prev >= 250, dt = q ? (now - prev) / 1000 : 0; if (q) prev = now; const atk = cs.filter((c) => c.state === 'attack'); most = Math.max(most, atk.length); for (const c of atk) struck.add(c); engaged = Math.max(engaged, cs.filter((c) => c.engaged).length);
        cs.forEach((c, i) => { const d = c.pos.distanceTo(P.pos), a = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z), stopAt = c.T.reach + c.T.r * 0.5;
          if (now - t0 > 5000 && dt > 0) {
            if (c.engaged && c.state === 'chase' && !(c.staggerT > 0) && (d - dist[i]) / dt > 0.6 && d > stopAt - 0.8 && d < 4) { back++; if (why.length < 6) why.push({ d: +d.toFixed(2), was: +dist[i].toFixed(2), atkCd: +c.atkCd.toFixed(2), backing: c.backing, free: c.free?.t > 0, shove: c.shove?.t > 0, speed: +c.speed.toFixed(2), wait: !!c.waiting }); }   // (backing off from you, its turn on, though you're not on top of it)
            if (!c.engaged && c.waiting && c.state === 'chase' && Math.abs(d - 5.5) < 1.2 && ang[i] !== null) { const w = Math.atan2(Math.sin(a - ang[i]), Math.cos(a - ang[i])) / dt; fastest = Math.max(fastest, Math.abs(w)); const sg = Math.abs(w) > 0.05 ? Math.sign(w) : 0; if (sg && dir[i] && sg !== dir[i]) flips++; if (sg) dir[i] = sg; }
          } else if (!(dt > 0)) return; ang[i] = a; dist[i] = d; });
        if (now - t0 > 5000) { for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) gap = Math.min(gap, cs[i].pos.distanceTo(cs[j].pos)); for (const c of cs) if (!c.engaged && c.state === 'chase') { wd += c.pos.distanceTo(P.pos); wn++; } } await frames(1); }
      P.stats.god = false; return { most, struck: struck.size, engaged, gap: +gap.toFixed(2), blows: window._blows.length - n0, waiting: +(wd / Math.max(1, wn)).toFixed(1), back, flips, fastest: +fastest.toFixed(2), why };`);
    await t.shot('group'); t.metric('six about you (most swinging at once, how many had a turn, closest two, blows landed, how far the waiting stand)', group);
    t.check('a group spreads round you and takes turns: no more than three swing at once, and more than three of the six get a turn', group.most <= 3 && group.most >= 1 && group.struck >= 4 && group.engaged <= 3, JSON.stringify(group));
    t.check('…keeping apart (never closer than a metre) and the waiting ones a few metres off', group.gap > 1 && group.waiting > 3.5, JSON.stringify(group));
    // (the waiting ones hold the ring, drifting slowly round it one way, turning back now and then as they make room for
    // one another or for one whose turn is over, never darting: measured a quarter second at a time; those whose turn it
    // is don't back off from you)
    t.check('…the waiting ones hold a steady ring (under 0.6 rad/s round you, turning back under ten times among them all in 17 s) and none whose turn it is backs off without a reason', group.fastest < 0.6 && group.flips < 10 && group.back === 0, JSON.stringify(group));

    // ---- calling the others: three guards at their posts, two of them round a corner with a wall between them and you; the
    // one that sees you cries out and the others come, though they never saw you
    const call = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(-60, 0, 30)); window._maze([[-8, 4, 8, 4]], O.x, O.z); window._pin(O.x, O.z - 14); await sleep(300);
      const a = window._sk(O.x - 3, O.z - 2, { post: { yaw: Math.PI } }), b = window._sk(O.x + 2, O.z + 8, { post: { yaw: 0 } }), d = window._sk(O.x - 3, O.z + 9, { post: { yaw: 0 } }); const n0 = g.creatures.calls;
      const before = [a, b, d].map((c) => c.state), saw = await until(() => a.state !== 'idle', 3000); const bSaw = b.sees || d.sees;
      const came = await until(() => b.state === 'chase' && d.state === 'chase', 4000); return { before, saw: a.state, called: g.creatures.calls - n0, by: b.calledBy === a && d.calledBy === a, bSaw, came: !!came, states: [a.state, b.state, d.state] };`);
    t.metric('calling the others (states before, the one that saw, how many it called)', call);
    t.check('one that sees you cries out and the others nearby come, though a wall hid you from them', call.before.every((s) => s === 'idle') && call.called >= 2 && call.by && !call.bSaw && call.came, JSON.stringify(call));

    // ---- losing you: a guard sees you and comes; you're taken off behind the maze's walls out of its sight; it goes to
    // where it last saw you, looks about there, then walks back to its post and stands its watch again
    const lose = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C; window._maze(window._grid(${N}, ${S}, 11), O.x, O.z); const a = window._cellAt(${N}, ${S}, 2, 2), b = window._cellAt(${N}, ${S}, 2, 0);
      const post = { x: O.x + a.x, z: O.z + a.z }; window._pin(post.x + 1, post.z + 4); await sleep(300); const c = window._sk(post.x, post.z, { post: { yaw: 0 } }); const w = window._watch([c]); void b;
      const seen = await until(() => c.state === 'chase', 5000); await sleep(600); window._pin(O.x - 40, O.z - 40);   // (taken off out of the maze altogether)
      const t0 = performance.now(), seq = []; let at = null, frames_ = 0, slow = 0, last = t0; await until(() => { const now = performance.now(); frames_++; slow = Math.max(slow, now - last); last = now; if (seq[seq.length - 1] !== c.state) seq.push(c.state); if (c.state === 'search' && c.arrived && !at) at = c.pos.clone(); return c.state === 'idle' && Math.hypot(c.pos.x - post.x, c.pos.z - post.z) < 2.2; }, 50000);
      clearInterval(w.iv); return { seen: !!seen, seq, home: +Math.hypot(c.pos.x - post.x, c.pos.z - post.z).toFixed(1), secs: +((performance.now() - t0) / 1000).toFixed(1), searched: at ? +Math.hypot(at.x - c.lastSeen.x, at.z - c.lastSeen.z).toFixed(1) : null, worst: +w.worst.toFixed(1), seenT: +c.seenT.toFixed(1), none: !!c.navNone, d: +c.pos.distanceTo(P.pos).toFixed(1), fps: +(frames_ * 1000 / (performance.now() - t0)).toFixed(1), slowest: Math.round(slow), ...(c.state === 'idle' ? {} : { gone: !!c.gone, dead: !!c.dead, listed: g.creatures.list.includes(c), paused: !!g.paused, held: !!g.creatures.hold, arrived: c.arrived, searchT: c.searchT, searchE: c.searchE }) };`);   // (once in a while it stops thinking here, before co-op too: what had stopped it, to catch it by)
    t.metric('losing you (states it went through, how far from its post at the end, s, how far its search was from where it lost you)', lose);
    t.check('one that loses sight of you searches where it last saw you, then goes back to its post and stands watch', lose.seen && lose.seq.includes('search') && lose.seq.includes('return') && lose.seq.at(-1) === 'idle' && lose.home < 2.2 && lose.searched !== null && lose.searched < 8 && lose.worst <= 2, JSON.stringify(lose));

    // ---- hearing: you sprint past behind a guard (it turns and comes to look); you sneak past behind it as near (it hears nothing)
    const hear = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(-60, 0, -30)); window._unpin(); P.spawn(O.x, O.z - 12); await sleep(300); const out = {};
      const up = P.update.bind(P);
      for (const k of ['sprint', 'sneak']) { window._clear(); P.spawn(O.x - 10, O.z - 7); await sleep(300); const c = window._sk(O.x, O.z, { post: { yaw: 0 } }); await sleep(300); const v = k === 'sprint' ? 5.5 : 1.5;
        P.update = (dt) => { const r = up(dt); P.pos.x += v * dt; P.pos.z = O.z - 7; P.sprinting = k === 'sprint'; P.sneaking = k === 'sneak'; return r; };
        const st = new Set(); const t0 = performance.now(); while (performance.now() - t0 < 4000) { st.add(c.state); await frames(1); } P.update = up;
        out[k] = { states: [...st], noticed: st.has('search') || st.has('alert') || st.has('chase'), dist: +c.pos.distanceTo(P.pos).toFixed(1) }; }
      P.sneaking = false; return out;`);
    t.metric('hearing you behind it (sprinting past, sneaking past)', hear);
    t.check('a guard hears you sprint past behind it and comes to look, but not you sneaking by', hear.sprint?.noticed && !hear.sneak?.noticed, JSON.stringify(hear));

    // ---- no blows through walls: you stand against a wall, a skeleton right on its far side; it must come round (a long
    // wall, its end 14 m off), and no blow it or any other skeleton struck in this suite came through a wall or from beyond reach
    const wall = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(70, 0, 40)); window._maze([[-14, 0, 14, 0]], O.x, O.z); window._pin(O.x, O.z - 1.2); await sleep(300);
      const n0 = window._blows.length, c = window._sk(O.x + 0.5, O.z + 1.3, { aware: true }); c.state = 'chase'; c.atkCd = 0; let started = 0, walledStart = 0, was = c.state; const t0 = performance.now();
      while (performance.now() - t0 < 25000) { if (c.state === 'attack' && was !== 'attack') { started++; if (g.creatures.walled(c, P.pos, c.pos.distanceTo(P.pos))) walledStart++; } was = c.state; const d = c.pos.distanceTo(P.pos); if (window._blows.length > n0 && !g.creatures.walled(c, P.pos, d)) break; await frames(1); }
      return { secs: +((performance.now() - t0) / 1000).toFixed(1), walledStart, landed: window._blows.length - n0, side: Math.sign(c.pos.z - O.z), all: window._blows.length, bad: window._blows.filter((b) => b.walled || b.d > b.reach) };`);
    t.metric('a wall between (s till its first blow landed round it, swings begun through the wall, all blows in the suite)', wall);
    t.check('with a wall between, it never swings at you through it, but comes round and strikes from your side', wall.walledStart === 0 && wall.landed >= 1 && wall.side < 0, JSON.stringify(wall));
    t.check('no blow in all of this landed through a wall or from beyond reach', wall.bad.length === 0 && wall.all > 0, JSON.stringify(wall.bad));
    const unread = await t.eval(`return window._blows.filter((b) => b.type === 'skeleton' && (!b.tense || b.e < 0.66));`);   // (0.8 before Patch 40's quicker enemies)
    t.check('…and every skeleton\'s blow came after its held wind-up (0.66 s at least)', unread.length === 0, JSON.stringify(unread.slice(0, 4)));

    // ---- the shield: between its blows, once it's raised (plain to see), it takes every blow from in front; none just
    // after its swing (open), none from behind; a heavy blow breaks its guard and it reels
    const shield = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(-60, 0, -60)); window._pin(O.x, O.z); await sleep(300); P.stats.god = true; const { ITEMS } = await import('/src/game/items.js');
      const c = window._sk(O.x, O.z + 3, { aware: true }); c.state = 'chase'; c.hp = c.max = 5000; await until(() => c.body.mixer, 20000); const out = { front: 0, frontBlocked: 0, back: 0, backBlocked: 0, open: 0, openBlocked: 0 };
      for (let i = 0; i < 4; i++) { c.atkCd = 3; c.recoverE = 0; await frames(2); P.yaw = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z); c.yaw = P.yaw + Math.PI; const b0 = c.blocks || 0; g.creatures.hurt(c, ITEMS.lightstoneSword.dmg, P.pos, { knock: 0 }); out.open++; if ((c.blocks || 0) > b0) out.openBlocked++; c.staggerT = 0; await frames(3); }
      for (let i = 0; i < 12; i++) { c.atkCd = 3; await until(() => c.guarding && c.state === 'chase' && c.body.guardK > 0.8, 3000); P.yaw = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z); c.yaw = P.yaw + Math.PI; const b0 = c.blocks || 0; const h0 = c.hp;
        c.pos.set(P.pos.x + Math.sin(P.yaw) * 1.6, c.pos.y, P.pos.z + Math.cos(P.yaw) * 1.6); g.creatures.hurt(c, ITEMS.lightstoneSword.dmg, P.pos, { knock: 0 }); out.front++; if ((c.blocks || 0) > b0) out.frontBlocked++; c.staggerT = 0; await frames(5); }
      for (let i = 0; i < 6; i++) { c.atkCd = 3; c.yaw = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z); const b0 = c.blocks || 0; c.guarding = true; g.creatures.hurt(c, ITEMS.lightstoneSword.dmg, P.pos, { knock: 0 }); out.back++; if ((c.blocks || 0) > b0) out.backBlocked++; await frames(3); }
      c.yaw = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z); c.state = 'chase'; c.guarding = true; c.staggerT = 0; let broke = false; for (let i = 0; i < 8 && !broke; i++) { c.guarding = true; c.staggerT = 0; const b0 = c.blocks || 0; g.creatures.hurt(c, [[60, 'blunt']], P.pos, { knock: 0.3 }); broke = (c.blocks || 0) > b0 && c.staggerT > 0; await frames(2); }
      P.stats.god = false; return { ...out, broke };`);
    t.metric('the shield (blows from in front and how many it took on it, from behind, a heavy blow breaking its guard)', shield);
    t.check('between its blows, once raised, its shield takes every blow from in front; none just after its swing, none from behind; a heavy blow breaks its guard (it reels)', shield.frontBlocked === shield.front && shield.openBlocked === 0 && shield.backBlocked === 0 && shield.broke, JSON.stringify(shield));

    // ---- the archer: too close, it backs off to its range and shoots; with a wall between, or one of its own in the way, it
    // holds its arrow (none loosed into a wall or a friend) and comes round until it has a clear line
    const arch = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C.clone().add(new V(70, 0, 40)); window._pin(O.x, O.z - 6); await sleep(300); const K = g.creatures, s0 = K.shots || 0, k0 = K.kinShot || 0;
      const a = K.spawn('skeletonArcher', O.x, O.z - 2, { aware: true, level: 0 }); a.state = 'chase'; await until(() => a.body.ready, 20000); a.rangedCd = 1.5; const t0 = performance.now(); let far = 0, shotAt = 0, fast = 0, n = s0, last = a.pos.clone(), prev = t0; const times = [];
      await until(() => { const now = performance.now(), dt = now - prev >= 250 ? (now - prev) / 1000 : 0; if (dt) prev = now; far = Math.max(far, a.pos.distanceTo(P.pos)); if (dt > 0) { const v = Math.hypot(a.pos.x - last.x, a.pos.z - last.z) / dt; if (v > fast && now - t0 > 600) { fast = v; window._fastAt = { st: a.state, d: +a.pos.distanceTo(P.pos).toFixed(1), dt: +dt.toFixed(3), shove: !!(a.shove?.t > 0), free: !!(a.free?.t > 0) }; } last.copy(a.pos); }
        if ((K.shots || 0) > n) { n = K.shots; times.push(now / 1000); if (!shotAt) shotAt = (now - t0) / 1000; } return now - t0 > 14000; }, 15000);
      const gaps = times.slice(1).map((s, i) => +(s - times[i]).toFixed(2)); const out = { backedTo: +far.toFixed(1), fastest: +fast.toFixed(2), fastAt: window._fastAt, walk: +(a.T.speed[0] * 1.25).toFixed(2), shotAt: +shotAt.toFixed(1), shots: (K.shots || 0) - s0, gaps, clear: a.shotOk, d: +a.pos.distanceTo(P.pos).toFixed(1) };
      window._clear(); window._maze([[-14, 0, 14, 0]], O.x, O.z); window._pin(O.x, O.z - 4); await sleep(300); const s1 = K.shots || 0, b = K.spawn('skeletonArcher', O.x, O.z + 10, { aware: true, level: 0 }); b.state = 'chase'; await until(() => b.body.ready, 20000); b.rangedCd = 0;
      let walled = 0; const t1 = performance.now(); await until(() => { if ((K.shots || 0) > s1 + walled && !K.sightLine(b, P.pos)) walled++; return performance.now() - t1 > 15000 || (K.shots || 0) > s1 + 1; }, 16000); out.wall = { walledShots: walled, shots: (K.shots || 0) - s1, side: Math.sign(b.pos.z - O.z), secs: +((performance.now() - t1) / 1000).toFixed(1) };
      window._unmaze(); window._clear(); window._pin(O.x, O.z - 4); await sleep(300); const s2 = K.shots || 0, f = window._sk(O.x, O.z + 3, { post: { yaw: Math.PI } }), c = K.spawn('skeletonArcher', O.x, O.z + 12, { aware: true, level: 0 }); c.state = 'chase'; await until(() => c.body.ready, 20000); c.rangedCd = 0;
      g.creatures.hold = false; const fx = f.pos.clone(), pin = setInterval(() => { f.pos.x = fx.x; f.pos.z = fx.z; f.state = 'idle'; f.t = 99; }, 30); await sleep(9000); clearInterval(pin);
      out.friend = { shots: (K.shots || 0) - s2, kin: (K.kinShot || 0) - k0, held: K.held || 0, moved: +Math.hypot(c.pos.x - O.x, c.pos.z - O.z - 12).toFixed(1) }; return out;`);
    t.metric('the archer (how far it backed off, s to its first shot, shots; a wall between; one of its own in the way)', arch);
    t.check('an archer too close backs off to its range at a walk (no quicker than a brisk one) and shoots at a steady beat (its gaps within 0.4 s)', arch.backedTo >= 7.5 && arch.fastest <= arch.walk && arch.shots >= 2 && Math.max(...arch.gaps) - Math.min(...arch.gaps) <= 0.4, JSON.stringify(arch));
    t.check('…never looses into a wall or one of its own, but moves round until it has a clear line', arch.wall.walledShots === 0 && arch.friend.kin === 0 && (arch.wall.shots >= 1 || arch.friend.shots >= 1), JSON.stringify(arch));

    // ---- what it costs: ten skeletons finding their ways through the maze to you (the creatures' whole update, and the
    // ways: grids laid, flows spread, paths found)
    const perf = await t.eval(`${SETUP} window._unmaze(); window._clear(); const O = window._C; window._maze(window._grid(${N}, ${S}, 11), O.x, O.z); const a = window._cellAt(${N}, ${S}, 0, 0); window._pin(O.x + a.x, O.z + a.z); await sleep(500);
      const cs = []; for (let i = 0; i < 10; i++) { const b = window._cellAt(${N}, ${S}, 1 + (i % 4), 1 + Math.floor(i / 4) % 4); const c = window._sk(O.x + b.x + (i % 2) * 2, O.z + b.z, { aware: true }); c.state = i % 3 ? 'chase' : 'search'; if (i % 3 === 0) g.creatures.seek(c, O.x + a.x, O.z + a.z); cs.push(c); }
      await until(() => cs.every((c) => c.body.mixer), 20000); const up = g.creatures.update.bind(g.creatures), ms = [], think = [], still = [];
      g.creatures.hold = true; g.creatures.update = (dt) => { const t0 = performance.now(); up(dt); still.push(performance.now() - t0); }; await sleep(3000); g.creatures.hold = false;   // (first standing still, the arena's peaceful AI: their bodies alone)
      const N0 = { ...g.creatures.nav.stats }, th = g.creatures.think.bind(g.creatures), Nv = g.creatures.nav, nu = Nv.update.bind(Nv); let tk = 0;
      g.creatures.think = (...a) => { const t0 = performance.now(), r = th(...a); tk += performance.now() - t0; return r; }; Nv.update = (...a) => { const t0 = performance.now(), r = nu(...a); tk += performance.now() - t0; return r; };
      g.creatures.update = (dt) => { tk = 0; const t0 = performance.now(); up(dt); ms.push(performance.now() - t0); think.push(tk); };
      await sleep(10000); g.creatures.update = up; g.creatures.think = th; Nv.update = nu; const N1 = g.creatures.nav.stats, q = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.floor(s.length * p)].toFixed(2); }, avg = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
      const per = (k) => N1[k + 's'] - N0[k + 's'], mean = (k, n) => +(((N1[k] - N0[k]) / Math.max(1, per(n)))).toFixed(3);
      return { frames: ms.length, still: { avg: avg(still), p95: q(still, 0.95) }, update: { avg: avg(ms), p95: q(ms, 0.95), max: q(ms, 0.999) }, think: { avg: avg(think), p95: q(think, 0.95) }, flows: per('flow'), flowMs: mean('flowMs', 'flow'), builds: per('build'), buildMs: mean('buildMs', 'build'), paths: per('path'), pathMs: mean('pathMs', 'path'), pathMax: +N1.pathMax.toFixed(2), reached: cs.filter((c) => c.pos.distanceTo(P.pos) < 6).length };`);
    t.metric('ten skeletons pathing through the maze (ms a frame: the creatures\' update standing still and pathing, their thinking and ways in it; the ways: flows, grids, paths and ms each)', perf);
    // (their thinking and their ways, nav.js, alone: the rest of the update is their bodies walking, the same as any creature's)
    t.check('ten skeletons finding their ways through the maze cost little: their thinking and their ways under 1 ms a frame, a flow under 2 ms, a path under 1', perf.think.avg < 1 && perf.flowMs < 2 && perf.pathMs < 1, JSON.stringify(perf));
    await t.eval(`window._unpin?.(); window._unmaze?.(); window._clear?.(); return true;`);
  },
};
