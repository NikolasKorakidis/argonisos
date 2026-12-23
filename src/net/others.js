// The other players as you see them: each a hero of their own (player/hero.js, the very one yours is), driven by what their own
// computer says of them some twelve times a second and shown a moment late, so there is always a place to go to and they walk
// rather than hops. What they do (a roll, a wave, sitting down, dying) comes as the actions their hero was given, by name.
// To the rest of the game each looks enough like the player (pos, dead, sneaking…) for a beast to hunt them: Other.
import * as THREE from 'three';
import { Hero, strikeOf, normLook } from '../player/hero.js';
import { HEIGHT } from '../player/speeds.js';
import { heldModel, isLeftHanded } from '../player/held.js';
import { ITEMS } from '../game/items.js';
import { askLight } from '../render/lights.js';
import { burnLight } from '../render/flame.js';
import { camera } from '../render/core.js';
import { angDiff, clamp } from '../util/math.js';
import { waterAt } from '../world/river.js';

// each player's colour, by their place in the room: their name's, their mark's on the map (a clear step apart from one another)
export const COLOURS = ['#e8b84a', '#6fb7e8', '#e0714a', '#8fc65a', '#c08ae6', '#5fd0b8', '#f0a0b8', '#e6e0cc'];
export const colourOf = (slot) => COLOURS[((slot % COLOURS.length) + COLOURS.length) % COLOURS.length];
export const LATE = 130;
const SEEN = 170, FAR = 70;   // (LATE: how late they are shown, ms; past SEEN metres not drawn, past FAR posed every other frame)
const FLAG = { ground: 1, sprint: 2, sneak: 4, swim: 8, dead: 16, block: 32, guard: 64, jump: 128, away: 256, torch: 512, bed: 1024, moving: 2048 };
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;

// ---- yours, told to them
// how you stand: [x, y, z, yaw, vx, vz, vy, flags, how the legs go against the facing, how high a seat lifts you]
export function standing(g, away) {
  const P = g.player, st = P.told || {}; let f = 0; const on = (k, v) => { if (v) f |= FLAG[k]; };
  on('ground', P.onGround); on('sprint', P.sprinting); on('sneak', P.sneaking); on('swim', P.swimming); on('dead', P.dead); on('block', P.blocking && !P.dodge); on('guard', P.guard); on('jump', P.jumped); on('away', away); on('torch', g.torchLit?.()); on('bed', g.acts?.pose?.kind === 'sleep' || g.waiting); on('moving', st.moving);
  return [r2(P.pos.x), r2(P.pos.y), r2(P.pos.z), r3(P.yaw), r2(P.hv.x), r2(P.hv.z), r2(P.vel.y), f, r2(st.moveRel || 0), r2(st.baseY || 0)];
}
// the bow in your hands: where the draw stands and what you aim at
export const bowOf = (P) => { const b = P.bow; return b ? [b.st, r2(b.t), r2(b.ph || 0), b.fromC, b.fromT === undefined ? undefined : r2(b.fromT), P.aiming && P.aimPt ? [r2(P.aimPt.x), r2(P.aimPt.y), r2(P.aimPt.z)] : null] : null; };
export function gearOf(g) { const w = {}; for (const s of g.inv.slots) if (s?.worn && s.worn !== 'ammo') w[s.worn] = s.id; const bare = g.acts?.cine?.bareHands; if (bare) { delete w.hand; delete w.left; } if (g._bid) w.back = g._bid; return w; }

export class Other {
  constructor(g, p) {
    this.g = g; this.id = p.id; this.pid = p.pid; this.slot = p.slot; this.name = p.name; this.far = false; this.states = []; this.offs = null;
    this.hero = new Hero(g.scene, normLook(p.look || {})); this.root = this.hero.root; this.root.userData.nearShadow = true; this.pos = this.root.position; this.pos.set(0, -500, 0); this.lookSaid = JSON.stringify(p.look || {});
    this.hv = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.dead = true; this.sprinting = this.sneaking = this.swimming = false; this.onGround = true; this.speed = 0; this.swing = 0; this.here = false;
    this.hp = this.maxHp = 100; this.place = ''; this.ping = 0; this.gear = {}; this.chest = null; this.bed = false; this.away = false; this.t = 0; this.held = new Map(); this.stats = { skills: { sneaking: { level: 1 } }, has: () => false, dead: false };
    this.hero.onFootfall = (side) => { const d = this.pos.distanceTo(camera.position); if (d < 22 && !this.sneaking && !this.swimming) g.sound('step', 'ground', 0.5 * (1 - d / 22)); void side; };
    this.plate = document.createElement('div'); this.plate.className = 'friend'; this.plate.innerHTML = '<b></b><span><u></u></span>'; this.plate.style.setProperty('--mate', this.colour); this.plate.firstChild.textContent = p.name; document.getElementById('hud').appendChild(this.plate);
  }
  get colour() { return colourOf(this.slot); }
  get tall() { return this.hero.height || HEIGHT.man; }
  up(h) { return this.pos.y + h * this.hero.k; }
  // the room's word on who they are: a new name, a new look, their place in it
  is(p) { this.slot = p.slot; this.pid = p.pid; if (p.name !== this.name) { this.name = p.name; this.plate.firstChild.textContent = p.name; } this.plate.style.setProperty('--mate', this.colour); const l = JSON.stringify(p.look || {}); if (p.look && l !== this.lookSaid) { this.lookSaid = l; this.hero.setLook(p.look); } }
  // a word from their computer: { c (its clock), p (standing), h [health, most], w (gear, when it changed), s [a swing: number, kind, which of its moves], q (kit taken up or put away), o (bow), l (the actions that last), x (the chest open), n (the land), g (ping) }
  hear(m) {
    const now = performance.now(), off = now - m.c; this.offs = this.offs === null ? off : off < this.offs ? off : this.offs + (off - this.offs) * 0.01;   // (the shortest way over the line there has been, easing up should it get longer)
    if (Array.isArray(m.p) && m.p.length >= 10 && m.p.every(Number.isFinite)) { const q = m.p; if (this.states.length && m.c <= this.states[this.states.length - 1].c) this.states.length = 0; this.states.push({ c: m.c, p: q }); if (this.states.length > 12) this.states.shift(); if (!this.here) { this.here = true; this.pos.set(q[0], q[1], q[2]); this.yaw = q[3]; } }
    if (m.h) { this.hp = +m.h[0] || 0; this.maxHp = +m.h[1] || 100; } if (typeof m.n === 'string') this.place = m.n.slice(0, 40); if (m.g !== undefined) this.ping = +m.g || 0; this.chest = m.x || null; if (Array.isArray(m.T) && m.T.every(Number.isFinite)) this.T = { said: m.T, at: now }; if (Array.isArray(m.W)) this.W = m.W;
    if (m.b) this.g.net.beasts.hear(this, m.b, m.c);
    if (m.w && typeof m.w === 'object') this.wear(m.w);
    if (m.s && m.s[0] !== this.swingN) { const first = this.swingN === undefined; this.swingN = m.s[0]; if (!first) { this.swing = 1; this.kind = String(m.s[1]); try { this.move = strikeOf(this.kind, m.s[2] | 0); } catch { this.swing = 0; } this.g.sound('swing', { kind: this.kind === 'punch' ? 'unarmed' : this.kind, at: this.pos.clone() }); } }
    if (m.q && m.q[0] !== this.kitN) { const first = this.kitN === undefined; this.kitN = m.q[0]; if (!first) this.equip = { kind: m.q[1] === 'equip' ? 'equip' : 'disarm', t: 0 }; }
    this.bow = m.o ? { st: m.o[0], t: m.o[1], ph: m.o[2], fromC: m.o[3], fromT: m.o[4], got: now } : null; if (m.o?.[5]) (this.aimPt ||= new THREE.Vector3()).fromArray(m.o[5]);
    // (what lasts, a seat, a sleep, a death: begun if its beginning was missed, and ended once they no longer say it)
    if (Array.isArray(m.l)) { for (const [name, h] of this.held) if (!m.l.some((x) => x[0] === name)) { h.stop(name.startsWith('death') ? 0 : 0.35); this.held.delete(name); } for (const x of m.l) if (!this.held.has(x[0])) this.act(x[0], x[1]); }
  }
  act(name, o = {}) { if (typeof name !== 'string' || !/^\w{1,24}$/.test(name)) return; let h; try { h = this.hero.action(name, { ...o }); } catch { return; } if (o.hold || o.loop) this.held.set(name, h); }
  wear(w) {
    const ok = (id) => (typeof id === 'string' && ITEMS[id] ? id : null), H = this.hero, G = { hand: ok(w.hand), left: ok(w.left), back: ok(w.back), head: ok(w.head), body: ok(w.body), legs: ok(w.legs), cape: ok(w.cape) }, was = this.gear; this.gear = G;
    if (G.hand !== was.hand) { H.holdRight(null); this.torchLight = null; if (G.hand && !isLeftHanded(G.hand)) heldModel(G.hand).then((m) => { if (this.gear.hand === G.hand && !this.gone) { H.holdRight(m); this.torchLight = m?.userData.light || null; } }); }
    if (G.left !== was.left) { H.holdLeft(null); if (G.left) heldModel(G.left).then((m) => { if (this.gear.left === G.left && !this.gone) H.holdLeft(m); }); }
    if (G.back !== was.back) { H.slingShield(null); if (G.back) heldModel(G.back).then((m) => { if (this.gear.back === G.back && !this.gone) H.slingShield(m); }); }
    H.wear({ head: G.head, body: G.body, legs: G.legs, cape: G.cape });
  }
  // their place and pose this frame, between the two words either side of the moment shown
  update(dt) {
    if (!this.here) return; const S = this.states, at = performance.now() - this.offs - LATE; let i = S.length - 1; while (i > 0 && S[i].c > at) i--;
    const a = S[i], b = S[i + 1], A = a.p, f = A[7], P = this.pos, was = this.dead; let x = A[0], y = A[1], z = A[2], yaw = A[3];
    if (b) { const k = clamp((at - a.c) / (b.c - a.c), 0, 1), B = b.p; if (Math.hypot(B[0] - x, B[2] - z) < 12) { x += (B[0] - x) * k; y += (B[1] - y) * k; z += (B[2] - z) * k; yaw += angDiff(B[3], yaw) * k; } }
    else { const k = Math.min(0.25, Math.max(0, (at - a.c) / 1000)); x += A[4] * k; z += A[5] * k; }   // (no newer word yet: on the way they were going, a quarter of a second at most)
    if (P.distanceTo(_v.set(x, y, z)) > 12) P.set(x, y, z); else P.lerp(_v, Math.min(1, dt * 22)); this.yaw += angDiff(yaw, this.yaw) * Math.min(1, dt * 18);
    this.hv.set(A[4], 0, A[5]); this.vel.set(A[4], A[6], A[5]); this.speed = Math.hypot(A[4], A[5]); const on = (k) => !!(f & FLAG[k]);
    this.onGround = on('ground'); this.sprinting = on('sprint'); this.sneaking = on('sneak'); this.swimming = on('swim'); this.dead = this.stats.dead = on('dead'); this.away = on('away'); this.bed = on('bed'); this.blocking = on('block');
    if (was && !this.dead) { this.hero.revive(); this.held.clear(); }
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt / (this.move?.time || 0.6)); if (this.equip) { this.equip.t += dt / 0.9; if (this.equip.t >= 1) this.equip = null; }
    const d = P.distanceTo(camera.position); this.root.visible = d < SEEN; this.d = d; this.draw(on('torch') && !this.dead, d, dt); if (d > SEEN) return;
    this.n = (this.n || 0) + 1; this.owed = (this.owed || 0) + dt; if (d > FAR && this.n & 1) return; dt = Math.min(0.1, this.owed); this.owed = 0;
    this.root.rotation.set(0, this.yaw, 0); this.hero.step.set(0, 0, 0);
    if (this.bow) this.bow.t += dt;
    this.hero.update(dt, { baseY: A[9], speed: this.speed < 0.05 ? 0 : this.speed, sprinting: this.sprinting, onGround: this.onGround || this.swimming, jumped: on('jump'), vy: A[6], moving: on('moving'), swimming: this.swimming, water: this.swimming ? waterAt(P.x, P.z) : undefined, moveRel: A[8], sneaking: this.sneaking && !this.swimming, guard: on('guard'), blocking: this.blocking, swing: this.swing, swingKind: this.kind, strike: this.swing > 0 ? this.move : null, equip: this.equip, bow: this.bow, aimPt: this.aimPt, ground: d < FAR ? (this.ground ||= (gx, gz, gy) => this.g.player.groundHere(gx, gz, gy)) : undefined, rootY: P.y, floorY: A[9] ? P.y + A[9] : undefined });
  }
  // the torch they carry lights what is round them, as yours does; their name over their head, their health under it when it isn't whole
  draw(torch, d, dt) {
    if (torch && this.torchLight && d < 60) { const q = this.torchLight.getWorldPosition(this.lamp ||= new THREE.Vector3()), b = burnLight(q, 40 + this.id, 0.04); askLight(q, 7.6 * b.k, 14, b.col, undefined, false, undefined, b.at); }
    const e = this.plate; _v.copy(this.pos); _v.y += this.hero.height + 0.35; _v.project(camera); const show = _v.z < 1 && d < 120 && !this.g.S.still && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; if (show !== this.shown) { this.shown = show; e.style.display = show ? '' : 'none'; } if (!show) return;
    e.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`; e.style.opacity = clamp(1.25 - d / 100, 0.35, 1).toFixed(2);
    const k = clamp(this.hp / Math.max(1, this.maxHp), 0, 1), s = `${Math.round(k * 50)}${this.dead}${this.away}`; if (s !== this.barSaid) { this.barSaid = s; e.lastChild.style.display = k < 0.995 && !this.dead ? '' : 'none'; e.lastChild.firstChild.style.width = k * 100 + '%'; e.classList.toggle('fallen', this.dead); e.classList.toggle('away', this.away); } void dt;
  }
  remove() { this.gone = true; this.root.removeFromParent(); this.plate.remove(); this.hero.stopActions(0); this.root.traverse((m) => { if (m.isSkinnedMesh) m.skeleton?.dispose?.(); }); }
}
const _v = new THREE.Vector3();
