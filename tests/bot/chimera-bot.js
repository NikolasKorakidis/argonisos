// The bot that plays the Chimera's fight (tests/bot/chimera.mjs puts it in the page): through the controls only (keys, mouse
// buttons, the camera's turn), seeing only what a player could: what is coming (chimera-fight.js threats) a reaction time
// after it starts to show, and not always (see). SK: how good each player is. react and jitter seconds before it answers;
// see how often it notices at all; rollP how often it thinks to roll; err how badly it times one; keep the breath it saves
// for a roll, reserve for anything else; turn how fast it looks round (rad/s); greed how it strikes when it shouldn't; rest
// how much breath it goes off to get back; bow how often it tries for the goat's throat. The weapon is the one it is given
// ('bow': it keeps its distance and shoots); a shield is worn, but it never blocks. Time is stepped (VT), nothing drawn.
(async () => {
  const { input } = await import('/src/input.js');
  const { ITEMS } = await import('/src/game/items.js');
  const { SKILLS, xpForLevel } = await import('/src/player/stats.js');
  const { dropEnd } = await import('/src/game/bossend.js');
  const { bossAura } = await import('/src/render/bossfx.js');
  const g = AG.game, P = g.player, S = P.stats, T = g.trial, C = g.creatures;
  const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), rnd = (a, b) => a + Math.random() * (b - a), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75 * 0.7;
  g.hud.toast = () => {}; g.hud.region = () => {};
  S.onDeath = () => P.die(); g.save = () => false; g.graves.fall = () => {};
  // ---- the hero as they would come to this fight
  const armourIds = Object.values(ITEMS).filter((d) => d.type === 'armor' && /cretan/i.test(d.id)).map((d) => d.id);
  function gear(o = {}) {
    const inv = g.inv, slots = new Array(inv.slots.length).fill(null); let i = 0; const put = (id, n = 1) => { const d = ITEMS[id]; slots[i++] = { id, n, ...(d.dur ? { dur: d.dur } : {}) }; };
    const far = o.weapon === 'bow', bow = o.bow || 'crudeBow', w = far ? bow : o.weapon || 'lightstoneSpear', shield = !far && ITEMS[w].hands === 1 ? 'peltaShield' : null; put(w); if (shield) put(shield); if (!far) put(bow); put('lightstoneArrow', 100); i = 12; for (const a of armourIds) put(a);
    inv.slots = slots; inv.onChange?.();
    for (const id of [...armourIds, w, shield].filter(Boolean)) { const k = inv.slots.findIndex((s) => s?.id === id); if (k >= 0 && !inv.slots[k].worn) g.equip(k, { quiet: true }); }
    for (const k of Object.keys(SKILLS)) Object.assign(S.skills[k], { level: o.skill ?? 12, xp: xpForLevel(o.skill ?? 12), seen: true });
  }
  function fill(o = {}) { const F = ['cookedFish', 'cookedMeat', 'acorn']; S.food = F.map((id) => ({ id, t: ITEMS[id].food.duration, def: ITEMS[id].food })); for (const c of Object.keys(S.cond)) S.remove?.(c); if (o.rested !== false) S.add('rested'); S.health = S.maxHealth; S.stamina = S.maxStamina; }
  // ---- the log
  let L = null, inHit = false;
  const hit0 = g.combat.hitPlayer.bind(g.combat);
  const nameOf = (c, o) => c === T.boss || c?.T?.boss ? (o?.what || c.blowName || c.move?.k || c.state) : c?.blowName || c?.type || 'bolt';
  const CH = await import('/src/game/chimera-fight.js'), await0 = await import('/src/creatures/chimera-moves.js');
  g.combat.hitPlayer = (c, d, o) => { const k = nameOf(c, o); inHit = true; const r = hit0(c, d, o); inHit = false; if (L) { const m = (L.by[k] ||= { n: 0, dmg: 0, dodged: 0, blocked: 0, max: 0 }); if (typeof r === 'number') { if (!o?.tick) m.n++; else { m.ticks = (m.ticks || 0) + 1; } m.dmg += r; m.max = Math.max(m.max, r); L.last = k; L.now = k; } else m[r === 'dodged' ? 'dodged' : 'blocked']++; } return r; };
  const dmg0 = S.damage.bind(S); 
  S.damage = (n) => { if (L) { L.taken += n; if (!inHit) { const k = S.has('burning') ? 'burning' : S.has('poisoned') ? 'venom' : 'other'; const m = (L.by[k] ||= { n: 0, dmg: 0, dodged: 0, blocked: 0, max: 0 }); m.dmg += n; } const h = S.health; L.low = Math.min(L.low, h - n); if (n > L.worst) L.worst = n; } dmg0(n); };
  const hurt0 = C.hurt.bind(C);
  C.hurt = (c, list, from, o = {}) => { const n = hurt0(c, list, from, o); if (L && c === L.boss) { if (from === P.pos) { L.blows++; L.dealt += n; } else if (o.ranged) { L.arrows++; L.dealt += n; } else L.bolt += n; } return n; };
  // ---- what can hurt and when: chimera-fight.js threats, Zeus's bolts, its helpers' blows and the dryads' thorns
  function threats() {
    const c = T.boss, out = []; if (c && !c.dead) out.push(...CH.threats(T));
    for (const b of T.bolts) if (b.warn) out.push({ id: b, k: 'bolt', e: b.warn - b.t, tti: b.t, in: (x, z) => Math.hypot(x - b.p.x, z - b.p.z) < (b.r || 2.8) + 0.3 });
    for (const k of C.list) if (k !== c && !k.dead && k.state === 'attack' && !k.hitDone && k.pos.distanceTo(P.pos) < 5) out.push({ id: k.atkT, k: k.type, e: k.atkE, tti: k.hitAt - k.atkE, small: true, in: (x, z) => Math.hypot(x - k.pos.x, z - k.pos.z) < (k.T.reach || 1.5) + k.T.r + 0.7 });
    for (const t of g.combat.thorns) if (!t.rock && t.m.position.distanceTo(P.pos) < 12) out.push({ id: t, k: 'thorn', e: 9, tti: t.m.position.distanceTo(P.pos) / 11, small: true, in: () => true });
    return out;
  }
  // ---- the player
  const SK = {
    beginner: { react: 0.42, jitter: 0.12, see: 0.3, err: 0.16, rollP: 0.25, reserve: 0, turn: 3.5, greed: 1, spot: 'near', backoff: 0.25, keep: 0, rest: 0.12, helpers: 0.3, bow: 0, guard: 0 },
    average: { react: 0.3, jitter: 0.07, see: 0.78, err: 0.1, rollP: 0.8, reserve: 18, turn: 5, greed: 0.55, spot: 'flank', backoff: 0.35, keep: 10, rest: 0.4, helpers: 0.8, bow: 0.3, guard: 0 },
    good: { react: 0.25, jitter: 0.03, see: 0.96, err: 0.05, rollP: 1, reserve: 30, turn: 7, greed: 0.12, spot: 'flank', backoff: 0.3, keep: 16, rest: 0.5, helpers: 1, bow: 0.6, guard: 0 },
  };
  let K = SK.average, mind = null; const keys = input.keys, colls = g.colliders;
  const key = (k, on) => { if (on && !keys[k]) input.pressed.add(k); keys[k] = !!on; };
  const freeze = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) keys[k] = false; input.lmb = false; input.rmb = false; };
  // go that way (a heading in the world), by the keys against the camera
  function go(dir, sprint) { const a = ang(dir, P.camYaw + Math.PI), i = Math.round(a / (Math.PI / 4)); const f = [0, 1, -1].includes(i), b = Math.abs(i) >= 3, l = i >= 1 && i <= 3, r = i <= -1 && i >= -3; key('KeyW', f); key('KeyS', b); key('KeyA', l); key('KeyD', r); key('ShiftLeft', !!sprint); }
  const stop = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) keys[k] = false; };
  const look = (yaw, dt) => { const off = ang(yaw + Math.PI, P.camYaw); P.camYaw += Math.max(-K.turn * dt, Math.min(K.turn * dt, off)); };
  const blockedAt = (x, z) => { for (const k of colls.near(x, z, 0.6)) if (Math.hypot(x - k.x, z - k.z) < k.r + 0.5) return true; return false; };
  const bodyHit = (c, x, z) => C.gap(c, x, z).d < c.T.r * 0.9;
  // a heading that isn't walled off within a couple of metres, as near as can be to the one wanted
  function open(dir) { const c = T.boss; for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) { const a = dir + o; let ok = true; for (const r of [1, 2.2]) { const x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; if (blockedAt(x, z) || (c && !c.dead && bodyHit(c, x, z) && !bodyHit(c, P.pos.x, P.pos.z))) { ok = false; break; } } if (ok) return a; } return dir; }
  // the nearest way out of what is coming: the heading and how far, or null
  function wayOut(list, far = 18) { const was = mind?.went?.[list[0]?.id]; let best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; for (let r = 1; r <= far; r += 1) { const x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; if (blockedAt(x, z) || (T.boss && bodyHit(T.boss, x, z))) break; if (list.every((t) => !t.in(x, z))) { const cost = r + (was !== undefined ? Math.abs(ang(a, was)) * 2.5 : 0); if (!best || cost < best.cost) best = { a, r, cost }; break; } } } return best; }
  // the bow brought to bear on a point, allowing for the arrow's fall; returns how far off it still is
  function aimBow(q, dt) { const M = mind, dx = q.x - P.pos.x, dz = q.z - P.pos.z, l = Math.hypot(dx, dz), f = P.bow?.f || 0.2, v = 18 + 44 * f, t = Math.hypot(l, q.y - P.pos.y - 1.5) / v, up = Math.atan2(q.y - P.pos.y - 1.5 + 4.9 * t * t, l); look(Math.atan2(dx, dz) + M.aimErr[0], dt * 2); P.camPitch += Math.max(-4 * dt, Math.min(4 * dt, up + M.aimErr[1] - P.camPitch)); return Math.abs(ang(Math.atan2(dx, dz) + M.aimErr[0] + Math.PI, P.camYaw)) + Math.abs(up + M.aimErr[1] - P.camPitch); }
  function think(dt) {
    const c = T.boss; input.lmb = false; input.rmb = false; stop();
    if (!c || c.dead || T.arrival || P.dead) return; const M = mind;
    const q = C.gap(c, P.pos.x, P.pos.z), gapd = q.d - c.T.r, toB = Math.atan2(q.x - P.pos.x, q.z - P.pos.z), toC = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z);
    // what is seen coming: each threat noticed once, after a reaction time, if at all
    const all = threats(), seen = [];
    for (const t of all) { let n = M.seen.get(t.id); if (!n) M.seen.set(t.id, (n = { at: K.react + rnd(-K.jitter, K.jitter), ok: Math.random() < (t.k === 'bolt' ? Math.max(K.see, 0.6) : t.small ? K.see * 0.75 : K.see), roll: Math.random() < K.rollP, err: gauss() * K.err })); if (!n.ok && t.dur && t.tti <= 0 && t.in(P.pos.x, P.pos.z) && (n.felt = (n.felt || 0) + dt) > K.react + 0.2) n.ok = true; if (n.ok && t.e >= n.at) seen.push(Object.assign(t, { n })); }
    { const m = c.move, slot = (id) => g.inv.slots.findIndex((s) => s?.id === id), bowI = slot(M.bow), spearI = slot(M.weapon);
      if (!M.far && m?.k === 'breath' && m.fills && m !== M.saw && m.e > K.react + 0.1) { M.saw = m; const r = Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z); M.arch = Math.random() < K.bow && r > 7 && r < 26 && P.onGround ? m : null; if (M.arch) { g.equip(bowI, { quiet: true }); M.archs = (M.archs || 0) + 1; M.shot = 0; M.aimErr = [gauss() * K.err * 0.5, gauss() * K.err * 0.5]; } }
      if (M.arch) { const q = c.body.point('goatHead'), f = P.bow?.f || 0.2; if (c.move === M.arch && m.fills && q) { aimBow(q, dt); input.lmb = !(m.e > 1.75 && f > 0.26); return; } if (spearI >= 0 && !g.inv.slots[spearI].worn) g.equip(spearI, { quiet: true }); M.arch = null; P.camPitch = -0.25; } }
    for (const t of seen) if (t.k === 'charge' && !t.wide) { t.wide = t.in; const px = Math.cos(c.yaw) * 1.4, pz = -Math.sin(c.yaw) * 1.4, f = t.wide; t.in = (x, z) => f(x, z) || f(x + px, z + pz) || f(x - px, z - pz); }   // (a runaway beast is given room, not just missed)
    const danger = seen.filter((t) => t.in(P.pos.x, P.pos.z) && t.tti > -0.2);
    const st = S.stamina;
    if (P.dodge) { look(toC, dt); return; }
    if (S.has('stunned')) { look(toC, dt); return; }
    // (the serpent's strike at one standing by the body: stand still until it has set itself, so that it lands by the body, then
    // roll clear, and its fangs go into its own hide)
    { const m = c.move, t = danger.find((q) => q.k === 'strike'); if (c.ch?.phase > 2 && m?.k === 'strike' && m.to && t && C.gap(c, m.to.x, m.to.z).d < c.T.r + 2) {
      look(toC, dt); const L0 = (await0.MOVES.strike.lock); if (m.e < L0 + 0.02) return;
      if (t.n.roll && st >= 12.5 && P.onGround && !M.rolled.has(t.id) && P.dodgeCd <= 0 && P.swing <= 0) { if (t.tti <= 0.2 + t.n.err) { const away = Math.atan2(P.pos.x - c.pos.x, P.pos.z - c.pos.z); go(open(away), false); input.rmb = true; input.pressed.add('Space'); M.rolled.add(t.id); M.rolls++; M.selfRolls = (M.selfRolls || 0) + 1; } return; } } }
    if (danger.length) {
      danger.sort((a, b) => a.tti - b.tti); const t = danger[0], out = wayOut(danger), _ = out && ((M.went ||= {})[t.id] = out.a), sp = 6.6, need = out ? out.r / sp + 0.15 : 9;
      look(toC, dt);
      if (t.jump && (!out || (t.n.roll && (need > t.tti || out.r > 3)))) { if (t.tti < 0.18 + t.n.err && P.onGround) input.pressed.add('Space'); return; }   // (a low sweep: jumped, as a player would, unless a step or two clears it)
      const slow = out && t.k !== 'charge' && out.r / 4 + 0.2 < t.tti, sprint = !slow && st > K.keep;
      if (out && (need < t.tti + 0.05 || t.k === 'bolt' || t.dur)) { go(open(out.a), sprint); if (t.dur && t.tti <= (t.k === 'charge' ? 0.22 : 0.1) && t.n.roll && need > (t.k === 'charge' ? 0.2 : 0.5) && !M.rolled.has(t.id) && P.dodgeCd <= 0 && P.swing <= 0 && st > 13 && P.onGround) { input.rmb = true; input.pressed.add('Space'); M.rolled.add(t.id); M.rolls++; } return; }
      // (no time to walk out: roll through it as it lands)
      if (t.n.roll && st >= 12.5) { const when = 0.16 + t.n.err; if (t.tti <= when && P.onGround && !M.rolled.has(t.id) && P.dodgeCd <= 0 && P.swing <= 0) { go(open(out ? out.a : toC + Math.PI), false); input.rmb = true; input.pressed.add('Space'); M.rolled.add(t.id); M.rolls++; return; } if (t.tti > when) { if (out) go(open(out.a), st > Math.max(K.keep, 14)); return; } }
      if (out) go(open(out.a), st > 2); return;
    }
    // (in the way of nothing now, but keep out of what is marked: don't walk back into it)
    const held = seen.filter((t) => t.tti > -0.1 || t.dur);
    // resting: worn out, or badly hurt and careful
    const spent = c.tired > 0 || c.open > 0;
    if (M.rest) { if (st > S.maxStamina * (K.rest + 0.15) || spent) M.rest = false; } else if (st < Math.max(8, K.reserve) && !spent) M.rest = K.rest > 0.2 || st < 8;
    // its helpers near by
    let foe = null; for (const k of C.list) if (k !== c && !k.dead && k.summoned) { const kd = k.pos.distanceTo(P.pos); if (kd < 7 && (!foe || kd < foe.d)) foe = { k, d: kd }; } if (foe) { M.helpT = M.helpT || (Math.random() < K.helpers ? 1 : -1); if (M.helpT < 0 || (spent && foe.d > 3)) foe = null; } else M.helpT = 0;
    if (foe) { const a = Math.atan2(foe.k.pos.x - P.pos.x, foe.k.pos.z - P.pos.z); look(a, dt); if (foe.d > 2 + foe.k.T.r) go(open(a), false); else if (st > 8) input.lmb = true; return; }
    if (M.rest && K.spot !== 'near') {   // off to get breath back, out of its reach, round to one side
      look(toC, dt); const want = 12; if (gapd < want) { const ax = P.pos.x - c.arena.x, az = P.pos.z - c.arena.z, out = Math.hypot(ax, az); let w = toC + Math.PI + 0.7 * M.side; if (out > 20) { const t1 = Math.atan2(ax, az) + 1.9, t2 = t1 - 3.8; w = Math.abs(ang(t1, toC)) > Math.abs(ang(t2, toC)) ? t1 : t2; } const a = open(w); go(held.some((t) => t.in(P.pos.x + Math.sin(a) * 2, P.pos.z + Math.cos(a) * 2)) ? a + 1.2 : a, gapd < 7 && st > 14); } return;
    }
    if (M.far) {   // the archer: some way off it, a full draw at its body, or at the goat's throat as it fills
      const fills = c.move?.k === 'breath' && c.move.fills && M.arch !== c.move, q = (K.bow && fills && c.body.point('goatHead')) || (c.ch?.phase > 2 && c.body.point('snakeHead')) || c.pos.clone().setY(c.pos.y + 3.4), off = aimBow(q, dt), f = P.bow?.f || 0;
      if (gapd < 8 && !spent && !(f > 0.6)) { const a = open(toC + Math.PI + 0.6 * M.side); if (!held.some((t) => t.in(P.pos.x + Math.sin(a) * 2, P.pos.z + Math.cos(a) * 2))) { look(a, dt); go(a, st > 40); return; } }
      if (gapd > 26) { go(open(toB), false); } const loose = off < 0.05 && (f >= 0.98 || (fills && c.move.e > 2 && f > 0.3)); input.lmb = !loose; if (loose && M.loosed !== P.bow) { M.loosed = P.bow; M.aimErr = [gauss() * K.err * 0.35, gauss() * K.err * 0.2]; } return;
    }
    // where to strike from: the beginner the nearest of it, the others its flank by the hind leg, away from jaws and tail
    let aim = toB, want = gapd; if (K.spot === 'flank') { const f = c.flank || [-2.5, 1], sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw); const s2 = ((P.pos.x - c.pos.x) * sx + (P.pos.z - c.pos.z) * sz) >= 0 ? 1 : -1; const zz = spent && c.openAt ? c.openAt[0] : f[0], w = c.T.r + 1.2; const x = c.pos.x + Math.sin(c.yaw) * zz + sx * w * s2, z = c.pos.z + Math.cos(c.yaw) * zz + sz * w * s2; aim = Math.atan2(x - P.pos.x, z - P.pos.z); want = Math.hypot(x - P.pos.x, z - P.pos.z); }
    const reach = 2.5; look(gapd < reach + 1 ? toB : toC, dt);
    const free = spent || c.after || !c.move || !all.some((t) => !t.small && t.k !== 'pool' && t.in(P.pos.x, P.pos.z));
    if (gapd < reach) { if (K.spot === 'flank' && want > 2.2 && !spent) go(open(aim), false); const canHit = Math.abs(ang(toB, P.camYaw + Math.PI)) < 0.8; if (canHit && st > (spent ? 8 : K.reserve) && (free || Math.random() < K.greed * 4 * dt || M.combo > 0)) { input.lmb = true; } }
    else {   // (round what is marked if it can; a venom pool, which only stings, is walked through rather than waited out, as a player would)
      const a0 = open(want > 3 && K.spot === 'flank' ? aim : toB), hit = (a, pool) => held.some((t) => (pool || t.k !== 'pool') && t.in(P.pos.x + Math.sin(a) * 2, P.pos.z + Math.cos(a) * 2));
      const a = [0, 0.6, -0.6, 1.2, -1.2].map((d) => a0 + d * M.side).find((x) => !hit(x, true)) ?? (hit(a0, false) ? null : a0); if (a === null) return; go(a, (want > 8 || spent) && st > 30); }
  }
  // ---- one fight
  function reset() {
    T.arrival = null; T.calling = null; P.focus = null; if (T.boss && !T.boss.dead) T.end(); for (const c of [...C.list]) C.remove(c); T.boss = null; dropEnd(T); T.fell = false; T.away = false; T.healBar(false); T.tiredBar(false); T.calm(); T.bar.classList.add('hidden'); bossAura(null);
    T.st.down = {}; T.st.paid = {}; delete T.st.fight; T.chokes = T.crashes = T.bites = T.broke = T.cracked = 0; for (const d of [...g.pickups.drops]) g.pickups.take?.(d);
  }
  const VT = { t: performance.now(), cb: [], on: false };
  const now0 = performance.now.bind(performance), raf0 = window.requestAnimationFrame.bind(window);
  function virtual() {
    VT.on = true; VT.t = now0(); performance.now = () => VT.t; window.requestAnimationFrame = (f) => { VT.cb.push(f); return VT.cb.length; };
    const gl = AG.renderer.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'bufferSubData', 'bufferData', 'texSubImage2D', 'clear']) gl[k] = () => {};
    AG.scene.visible = false; AG.scene.matrixWorldAutoUpdate = false;
  }
  const step = (ms = 1000 / 60) => { VT.t += ms; const l = VT.cb; VT.cb = []; for (const f of l) f(VT.t); };
  const ready = () => new Promise((r) => { const w = () => (VT.cb.length ? r() : raf0(w)); raf0(w); });
  async function fight(skill, o = {}) {
    K = { ...SK[skill], ...(o.K || {}) }; reset(); if (P.dead) P.revive(P.pos.x, P.pos.z); P.hero.revive?.(); P.dead = false; S.dead = false;
    g.S.peaceful = true; g.S.time = 0.4; g.S.timeScale = 0; gear(o); fill({ rested: skill !== 'beginner' }); g.owl.st.queue = []; input.locked = true; input.uiOpen = false;
    const u = g.structures.uses.find((v) => v.kind === 'summon' && v.boss === 'chimera'); P.seat = null; g.acts.pose = null; P.spawn(u.center.x + 12, u.center.z + 8);
    T.st.down.chimera = false; T.st.revealed.chimera = true; g.give('dryadHeart', 3); g.give('pomegranate', 10); T.summon(u);
    mind = { seen: new Map(), rolled: new Set(), side: Math.random() < 0.5 ? 1 : -1, rolls: 0, rest: false, combo: 0, helpT: 0, weapon: o.weapon || 'lightstoneSpear', bow: o.bow || 'crudeBow', far: o.weapon === 'bow', aimErr: [0, 0] }; L = null; freeze();
    let lastM = null; const MV = {}; let t = 0, start = 0, boss = null, n = 0, tired = 0, wide = 0, held = 0, stuck = 0, inRock = 0; const was = [0, 0], freed0 = g.creatures.unsticks; const max = o.max || 600, tl = [];
    for (;;) {
      if (!boss && T.boss) boss = T.boss;
      if (boss && !T.arrival && !start) { start = t; S.health = S.maxHealth; S.stamina = S.maxStamina; L = { boss, by: {}, taken: 0, dealt: 0, bolt: 0, blows: 0, arrows: 0, low: 1e9, worst: 0, last: null }; }
      if (L) { L.far = Math.max(L.far || 0, Math.hypot(P.pos.x - boss.arena.x, P.pos.z - boss.arena.z)); if (T.away) L.awayT = (L.awayT || 0) + 1 / 60; if (boss.tired > 0) tired += 1 / 60;
        // (where it goes: how far from the middle, how long it wants to walk and can't, how deep its middle is in a rock or the scarp)
        wide = Math.max(wide, Math.hypot(boss.pos.x - boss.arena.x, boss.pos.z - boss.arena.z)); for (const k of colls.near(boss.pos.x, boss.pos.z, 3)) if (!k.low && k.ref?.sp === undefined) inRock = Math.max(inRock, k.r - Math.hypot(k.x - boss.pos.x, k.z - boss.pos.z));
        if (n % 60 === 0) { held = !boss.move && boss.state === 'chase' && boss.speed > 1.5 && Math.hypot(boss.pos.x - was[0], boss.pos.z - was[1]) < 0.4 ? held + 1 : 0; stuck = Math.max(stuck, held); was[0] = boss.pos.x; was[1] = boss.pos.z; } if (Math.floor((t - start) / 10) > tl.length - 1) tl.push([Math.round(S.health), Math.round(boss.hp)]); }
      if (L) { const ph = boss.ch?.phase; if (ph > 1 && !L.ph?.[ph]) (L.ph ||= {})[ph] = Math.round(t - start); }
      if (L && boss.move && boss.move !== lastM) { lastM = boss.move; MV[lastM.k] = (MV[lastM.k] || 0) + 1; }
      think(1 / 60); step(); t += 1 / 60; n++;
      if (L && (P.dead || boss.dead || t - start > max)) break; if (!L && t > 30) return { err: 'no fight' };
      if (n % 240 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    const r = { skill, win: !!boss.dead, secs: +(t - start).toFixed(0), hp: Math.round(S.health), bossHp: Math.round(Math.max(0, boss.hp)), taken: Math.round(L.taken), dealt: Math.round(L.dealt), bolt: Math.round(L.bolt), blows: L.blows, rolls: mind.rolls, worst: +L.worst.toFixed(1), killer: boss.dead ? null : P.dead ? L.last : 'time', by: L.by, waves: T.waves, tired: +tired.toFixed(0), tl: o.tl ? tl : undefined, chokes: T.chokes || 0, crashes: T.crashes || 0, bites: T.bites || 0, broke: T.broke || 0, phases: L.ph, selfRolls: mind.selfRolls || 0, archs: mind.archs || 0, far: +L.far.toFixed(0), awayT: L.awayT, moves: MV, phase: boss.ch?.phase, weapon: mind.weapon, arrows: L.arrows, wide: +wide.toFixed(1), stuck, inRock: +inRock.toFixed(1), freed: g.creatures.unsticks - freed0 }; T.chokes = T.crashes = 0;
    L = null; freeze(); return r;
  }
  window.BOT = { fight, virtual, step, ready, VT, gear, fill, SK, threats, reset, get mind() { return mind; } };
})();
