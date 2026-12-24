// The creatures, shared. Each is run by one computer: that of the player it is after (or, at peace, the nearest to it), so a
// beast is always exactly where the one it hunts sees it, and their roll and their parry are met at once. The others are
// told of it some twelve times a second and show it a moment late, as they do each other (others.js); each works out for
// itself whether a blow lands on its own player, at the moment the blow is seen to fall. When a beast turns from one of you
// to another it is handed over whole (give): c.far is who runs it, nothing when it is this computer. A blow of yours on
// another's beast is worked out here and sent (struck), and its owner takes it off its health.
//   A boss the same, but handed over only between its moves; what it is doing (its move, how far into it, where it will
// fall) comes with its place, and the same code plays it on every screen (trial.js bossThink, c.far). What only one may do
// (calling its help, breaking what you built, what it leaves) its owner alone does.
//   With friends by, a beast is harder to kill and hits a little harder, Valheim's way (burden, menace).
import * as THREE from 'three';
import { LATE } from './others.js';
import { burst } from '../render/fx.js';
import { stoneEnd } from '../game/stone.js';
import { clamp, angDiff } from '../util/math.js';

const NEAR = 150, BOSS = 320, KEEP = 25;   // (how near one must be to be told of it, metres; and how much further before it is let go)
const STATES = ['idle', 'wander', 'graze', 'alert', 'chase', 'attack', 'throw', 'flee', 'search', 'return'];
const CALM = new Set(['idle', 'wander', 'graze']), BIT = { aware: 1, guard: 2, reel: 4, hit: 8, rise: 16, stun: 32, angered: 64, back: 128, intro: 256, fall: 512, enraged: 1024, tired: 2048 };
const TURN = { every: 0.4, least: 1.5, boss: 9, stay: 7, blow: 12, mind: 8 };   // (looked at every so many seconds; kept at least that long; how much nearer another must be, metres; what a blow counts for, metres, and for how long it is minded, s)
const GROUP = { r: 100, hp: 0.3, dmg: 0.04, most: 5 };   // (each friend within r metres: so much more health, so much harder blows, up to so many of you)
export const MOVE = ['dir', 'v', 'flip', 'secs', 'reel', 'more', 'bellow', 'enrage', 'wall', 'again', 'to', 'bite'];   // (what of a boss's move the others must be told, besides how far into it it is)
const SKIP = new Set(['body', 'T', 'pos', 'far', 'src', 'said', 'mother', 'brood', 'nav', 'route', 'move', 'ctl', 'ch', 'stone', 'dropped', 'arrows', 'saidMove', 'snaps', 'low', 'calledBy', 'born', 'id', 'v', 'down', 'shove', 'free', 'minds', 'at', 'gaveT', 'mineT', 'turnAt', 'reelMine', 'heard', 'lastMove', 'gone', 'dead']);
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000, num = Number.isFinite, vec = (a) => Array.isArray(a) && a.length === 3 && a.every(num);
// a plain copy of what can be sent: numbers, words, yes and no, places ({ $: [x, y, z] }) and lists and maps of them
function plain(o, skip = SKIP, deep = 0) {
  const out = {}; for (const [k, v] of Object.entries(o)) { if (skip.has(k)) continue; if (v?.isVector3) out[k] = { $: [r2(v.x), r2(v.y), r2(v.z)] }; else if (typeof v === 'number') { if (num(v)) out[k] = r3(v); } else if (typeof v === 'string' || typeof v === 'boolean' || v === null) out[k] = v; else if (deep < 3 && v && typeof v === 'object' && (Array.isArray(v) || v.constructor === Object)) out[k] = Array.isArray(v) ? Object.values(plain(v, NONE, deep + 1)) : plain(v, NONE, deep + 1); }
  return out;
}
const NONE = new Set(), LAID = new Set(['lobs', 'pools', 'vents', 'rings', 'see', 'heads', 'aim', 'seenAt']), WAVE = new Set(['foes']);
const whole = (o) => { if (!o || typeof o !== 'object') return o; if (vec(o.$)) return new THREE.Vector3().fromArray(o.$); if (Array.isArray(o)) return o.map(whole); const out = {}; for (const k of Object.keys(o)) if (k !== '__proto__') out[k] = whole(o[k]); return out; };

export class Beasts {
  constructor(g, net) {
    this.g = g; this.net = net; this.by = new Map(); this.n = 0; this.tag = net.pid.slice(0, 5) + Math.floor(Math.random() * 46656).toString(36) + '.'; this.t = 0; this.gave = 0; this.got = 0;
    (net.adds ||= []).push((m, all) => this.tell(m, all)); (net.gone ||= []).push((id) => this.left(id));
    net.hear('hurt', (d, o) => this.struck(d, o)); net.hear('dead', (d, o) => this.fallen(d, o)); net.hear('give', (d, o) => this.given(d, o)); net.hear('reel', (d, o) => this.reeled(d, o));
    net.hear('call', (d) => g.trial.called(String(d?.boss || ''))); net.hear('lost', (d, o) => { const c = this.by.get(d?.id); if (c && c.far === o.id && c.boss) g.trial.lost(); });
    net.hear('lay', (d, o) => { const c = g.trial.boss; if (c?.far === o.id && c.ch) g.trial.laidBy(c, d); }); net.hear('shot', (d) => g.combat.theirShot(d)); net.hear('roar', (d) => { if (vec(d)) g.trial.roarSeen(new THREE.Vector3().fromArray(d)); });
    net.hear('say', (d) => { if (d && g.trial.boss && typeof d.k === 'string') g.trial.told2(d); });
  }
  get on() { return this.net.on && this.net.others.size > 0; }
  // who runs it, as something to be hunted: you, or the friend it is after
  prey(c) { return (c?.far && this.net.others.get(c.far)) || this.g.player; }
  // how many of you there are about a place (friends lying dead or gone from the game don't count), and what comes of it
  about(pos) { if (!this.on) return 1; let n = 1; for (const o of this.net.others.values()) if (o.here && !o.dead && !o.away && o.pos.distanceTo(pos) < GROUP.r) n++; return Math.min(n, GROUP.most); }
  burden(pos) { return 1 + GROUP.hp * (this.about(pos) - 1); }
  menace(pos) { return 1 + GROUP.dmg * (this.about(pos) - 1); }
  // whose it is to bring new beasts to the land where you are: the first of those near one another
  spawns(P) { if (!this.on) return true; for (const o of this.net.others.values()) if (o.here && !o.away && !o.dead && o.slot < this.net.slot && o.pos.distanceTo(P) < 80) return false; return true; }
  // is a place too near a friend for something to appear there out of nothing?
  watched(x, z, r) { if (this.on) for (const o of this.net.others.values()) if (o.here && Math.hypot(o.pos.x - x, o.pos.z - z) < r) return true; return false; }
  name(c) { if (!c.id) { c.id = this.tag + ++this.n; c.v = 1; } if (this.by.get(c.id) !== c) this.by.set(c.id, c); return c.id; }

  // ---- what is told: yours that a friend is near enough to see, each a row: what it is called, how often it has changed hands,
  // where it stands and faces and how fast it goes, its health, what it is about, and what more there is to say of it
  tell(m, all) {
    if (!this.on) return; const near = [...this.net.others.values()].filter((o) => o.here), rows = [];
    for (const c of this.g.creatures.list) {
      if (c.far || c.dead) continue; const r = c.boss ? BOSS : NEAR; if (!near.some((o) => Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < r)) continue; this.name(c);
      let f = 0; const on = (k, v) => { if (v) f |= BIT[k]; };
      on('aware', c.aware); on('guard', c.guarding); on('reel', c.staggerT > 0); on('hit', c.hitT > 0); on('rise', c.rise > 0); on('stun', c.stunT > 0); on('angered', c.angered); on('back', c.body.dir < 0); on('intro', c.intro > 0); on('fall', c.fall !== undefined); on('enraged', c.enraged); on('tired', c.tired > 0);
      const row = [c.id, c.v, r2(c.pos.x), r2(c.pos.y), r2(c.pos.z), r3(c.yaw), r2(c.speed), Math.round(c.hp), Math.max(0, STATES.indexOf(c.state)), f], x = {};
      if (c.state === 'attack' || c.state === 'throw') x.a = [c.blowN || 0, r2(c.atkE), r2(c.hitAt), r2(c.atkT)];
      if (all || c.said !== c.v) { c.said = c.v; x.b = this.birth(c); } if (c.boss) this.bossRow(c, x); if (Object.keys(x).length) row.push(x); rows.push(row);
    }
    m.b = rows;
  }
  // what one needs to make it: its kind, its look (by where it was born: models.js), and what else marks it out
  birth(c) { return { y: c.type, l: c.level, g: !!c.young, k: c.born || [r2(c.home.x), r2(c.home.z)], m: Math.round(c.max), d: r3(c.dmgK), s: !!c.summoned, o: !!c.boss, p: c.labPost, w: c.cave, e: r3(c.pace ?? 1), u: c.pick, ...(c.arena ? { a: [r2(c.arena.x), r2(c.arena.y), r2(c.arena.z), c.arena.navR || 0, c.arena.fleeR || 0] } : {}) }; }
  bossRow(c, x) {
    const m = c.move; if (m !== c.saidMove) { c.saidMove = m; if (m) c.moveN = (c.moveN || 0) + 1; }
    if (m) { const q = { n: c.moveN, k: m.k, ph: m.ph !== undefined ? m.ph : m.over ? 2 : m.run ? 1 : 0, e: r2(m.e || 0), h: r2(m.hit || 0), u: r2(m.dur || 0), t: m.t === undefined ? undefined : r2(m.t) }; for (const k of MOVE) { const v = m[k]; if (v === undefined || v === null) continue; q[k] = v.isVector3 ? [r2(v.x), r2(v.y), r2(v.z)] : typeof v === 'number' ? r3(v) : v; } x.m = q; }
    const S = c.stone, F = c.ch; if (S) x.s = [S.ph, r2(S.t), S.set ? 1 : 0, S.wave, S.up ? 1 : 0, S.up ? S.due + S.foes.filter((f) => !f.out).length : 0]; x.f = c.floor ? Math.round(c.floor) : 0;
    if (F) x.c = [F.phase, F.out.goat > 0 ? 1 : 0, F.out.snake > 0 ? 1 : 0, F.beaten ? 1 : 0, F.woke ? 1 : 0, F.slain ? 1 : 0, F.rising ? 1 : 0, F.mood || 0, F.hush, F.grow, F.lost > 0.6 ? 1 : 0, F.aim ? [r2(F.aim.ta), r2(F.aim.tr), r2(F.aim.ty), F.aim.wave, F.aim.sj] : 0];
  }
  // ---- what is heard (others.js hear): o's beasts, as they stood by o's clock c
  hear(o, rows, clock) {
    if (!Array.isArray(rows) || !this.net.on) return; const C = this.g.creatures, me = this.g.player.pos, now = performance.now();
    for (const q of rows) {
      if (!Array.isArray(q) || typeof q[0] !== 'string' || !q.slice(1, 10).every(num)) continue; const [id, v, x, y, z] = q, X = q[10] && typeof q[10] === 'object' ? q[10] : {}; let c = this.by.get(id); if (c?.gone) { this.by.delete(id); c = null; }
      if (c && !c.far) { if (v > c.v || (v === c.v && o.id < this.net.id)) this.yield(c, o, v); else continue; }   // (both thought it theirs, a line having dropped: the later hand has it, or the first of you)
      if (c && c.far !== o.id) { if (v < c.v) continue; c.far = o.id; c.snaps = []; } if (c?.dead) continue;
      const d = Math.hypot(x - me.x, z - me.z), R = c?.boss || X.b?.o ? BOSS : NEAR; if (!c) { if (d > R || !X.b || !C.knows(X.b.y)) continue; c = this.make(id, v, x, y, z, q, X.b, o); if (!c) continue; } else if (d > R + KEEP && !c.boss) { C.remove(c); this.by.delete(id); continue; }
      c.v = v; c.heard = null; c.at = now; const S = c.snaps ||= []; if (S.length && clock <= S[S.length - 1].c) S.length = 0; S.push({ c: clock, q, X }); if (S.length > 10) S.shift();
    }
  }
  make(id, v, x, y, z, q, b, o) {
    const C = this.g.creatures, lv = clamp(b.l | 0, 0, 2), T = this.g.trial; if (b.o && T.boss && !T.boss.dead) { if (!T.boss.far && T.boss.id < id) return null; T.dropBoss(); }
    if (b.p !== undefined || b.w !== undefined) { const had = C.list.find((k) => !k.dead && !k.far && (b.p !== undefined ? k.labPost === b.p : k.cave === b.w)); if (had) { if (this.net.id < o.id) return null; C.remove(had); } }   // (two of you came upon the same post at once: one guard, not two)
    const c = C.spawn(b.y, x, z, { level: lv, young: !!b.g, far: true, boss: !!b.o || undefined, summoned: !!b.s, aware: false, ...(b.u && typeof b.u === 'object' ? { look: b.u.look, age: b.u.age } : { look: Array.isArray(b.k) ? b.k.map(Number) : undefined }) });
    Object.assign(c, { id, v, far: o.id, max: +b.m || c.max, dmgK: +b.d || 1, labPost: b.p, cave: b.w, pace: +b.e || 1, born: b.k, pick: b.u, summoned: !!b.s, guard: b.w !== undefined }); c.pos.set(x, y, z); c.yaw = q[5]; c.hp = q[7]; c.snaps = []; this.by.set(id, c);
    if (b.p !== undefined) (T.labLive ||= [])[b.p] = c; if (b.w !== undefined) T.caveGiants[b.w] = c; if (Array.isArray(b.a) && b.a.every(num)) { c.arena = new THREE.Vector3(b.a[0], b.a[1], b.a[2]); if (b.a[3]) c.arena.navR = b.a[3]; if (b.a[4]) c.arena.fleeR = b.a[4]; }
    if (b.o) T.joined(c); return c;
  }
  // ---- another's beast this frame: between the two words either side of the moment shown (as others.js update). Returns whether it is still here
  follow(c, dt) {
    const S = c.snaps, o = this.net.others.get(c.far), now = performance.now(); if (!o || !S?.length) { if (now - (c.at || 0) < 2500) return true; } if (!o || !S?.length || now - c.at > (c.boss ? 6000 : 2500)) { if (c.boss) this.g.trial.lost(); else this.g.creatures.remove(c); this.by.delete(c.id); return false; }
    const at = now - o.offs - LATE; let i = S.length - 1; while (i > 0 && S[i].c > at) i--; const a = S[i], b = S[i + 1], A = a.q, late = clamp((at - a.c) / 1000, 0, 0.6); let x = A[2], y = A[3], z = A[4], yaw = A[5], sp = A[6];
    if (b) { const k = clamp((at - a.c) / (b.c - a.c), 0, 1), B = b.q; if (Math.hypot(B[2] - x, B[4] - z) < 9) { x += (B[2] - x) * k; y += (B[3] - y) * k; z += (B[4] - z) * k; yaw += angDiff(B[5], yaw) * k; sp += (B[6] - sp) * k; } }
    const mx = x - c.pos.x, mz = z - c.pos.z; if (Math.hypot(mx, mz) > 9) c.pos.set(x, y, z); else { const k = Math.min(1, dt * 20); c.pos.x += mx * k; c.pos.z += mz * k; c.pos.y += (y - c.pos.y) * k; }
    const turn = angDiff(yaw, c.yaw) * Math.min(1, dt * 16); c.yaw += turn; c.body.turn = dt > 0 ? turn / dt : 0; c.speed = sp; c.hp = Math.min(c.max, A[7]); const f = A[9], on = (k) => !!(f & BIT[k]);
    c.state = STATES[A[8]] || 'idle'; c.aware = on('aware'); c.guarding = on('guard'); c.angered = on('angered'); c.hitT = on('hit') ? Math.max(c.hitT, 0.1) : 0; c.staggerT = on('reel') ? Math.max(c.staggerT || 0, 0.12) : Math.min(c.staggerT || 0, c.reelMine > now ? 9 : 0); c.rise = on('rise') ? 1 : 0; c.body.dir = on('back') ? -1 : 1; c.home.copy(c.pos);
    if (on('stun')) { c.stunT = Math.max(c.stunT || 0, 1); c.staggerT = Math.max(c.staggerT, 0.2); } else c.stunT = 0;
    // (a blow begun: from here it is timed on this computer, so that what is seen is what hurts)
    const w = a.X.a; if (w && w[0] !== c.blowN) { c.blowN = w[0]; c.atkE = w[1] + late; c.hitAt = w[2]; c.atkT = w[3]; c.hitDone = c.atkE > c.hitAt + 0.25; c.blowAt = null; this.g.creatures.windup(c, c.state); } if (!w && (c.state === 'attack' || c.state === 'throw')) c.state = 'chase';
    if (c.boss) { c.enraged = on('enraged'); c.intro = on('intro') ? 1 : 0; c.fall = on('fall') ? 0 : undefined; c.floor = a.X.f || 0; this.g.trial.follow(c, a.X, late, S[S.length - 1].X); }
    return true;
  }

  // ---- blows, across the line. Yours on another's beast: what it came to here (creatures.js hurt), for its owner to take off
  hit(c, n, from, o, broke) { const v = (p) => (p ? [r2(p.x), r2(p.y), r2(p.z)] : 0), H = o.head; this.net.tellAll('hurt', { id: c.id, n: r2(n), f: v(from), k: o.knock || 0, r: o.ranged ? 1 : 0, b: o.by ? 1 : 0, s: broke ? 1 : 0, u: o.sure ? 1 : 0, w: this.net.id, ...(H !== undefined ? { h: H ? [H.k, v(H.q)] : 0 } : {}) }); }
  struck(d, o) {
    if (!d || d.to && d.to !== this.net.id) return; const c = this.by.get(d.id); if (!c || c.dead || !num(d.n) || d.n < 0) return;
    if (c.far) { if (c.gaveT > performance.now() && !d.to) this.net.tellAll('hurt', { ...d, to: c.far }); return; }   // (just handed on: the blow goes after it)
    const who = d.w === this.net.id ? null : this.net.others.get(d.w) || o, from = vec(d.f) ? new THREE.Vector3().fromArray(d.f) : null; (c.minds ||= new Map()).set(who?.id || 0, performance.now());
    this.g.creatures.hurt(c, [[Math.min(d.n, 1e7), 'force']], from, { told: true, who, knock: +d.k || 0, ranged: !!d.r, broke: !!d.s, sure: !!d.u, ...(d.b ? { by: c } : {}), ...(d.h !== undefined ? { head: Array.isArray(d.h) && vec(d.h[1]) ? { k: String(d.h[0]), q: new THREE.Vector3().fromArray(d.h[1]), d: 0 } : false } : {}) }); c.turnAt = 0;
  }
  // a parry, a roar: it reels, on its owner's word (secs; stun: the roar's long one)
  reel(c, secs, stun) { c.reelMine = performance.now() + 400; const P = this.g.player.pos; this.net.tellAll('reel', { id: c.id, s: r2(secs), t: stun ? 1 : 0, f: [r2(P.x), r2(P.y), r2(P.z)] }); }
  reeled(d, o) { const c = this.by.get(d?.id); if (!c || c.far || c.dead || !num(d.s) || !vec(d.f)) return; const from = new THREE.Vector3().fromArray(d.f), s = clamp(d.s, 0, 60); (c.minds ||= new Map()).set(o.id, performance.now()); if (c.boss) this.g.trial.reel(c, s, from); else if (d.t) this.g.creatures.stun(c, s); else this.g.creatures.stagger(c, from, s); }
  // one of yours has fallen: how it falls, so that it lies the same way for all of you
  died(c, from, x) { if (!c.id || !this.on) return; this.net.tellAll('dead', { id: c.id, p: [r2(c.pos.x), r2(c.pos.y), r2(c.pos.z)], y: r3(c.yaw), d: c.down ? [c.down.how, r3(c.down.a)] : 0, f: from ? [r2(from.x), r2(from.y), r2(from.z)] : 0, ...(x || {}) }); this.by.delete(c.id); }
  fallen(d, o) {
    const c = this.by.get(d?.id); if (!c || c.dead || !vec(d.p) || (c.far && c.far !== o.id)) return; c.far = o.id; c.pos.fromArray(d.p); if (num(d.y)) c.yaw = d.y; c.body.obj.rotation.y = c.yaw; this.by.delete(d.id);
    this.g.creatures.kill(c, vec(d.f) ? new THREE.Vector3().fromArray(d.f) : null, { how: Array.isArray(d.d) ? d.d : null, end: d });
  }

  // ---- whose it is. Now and then each of yours looks at who is about: the nearest of you, but for whoever has just struck it,
  // and it stays with the one it has unless another is clearly nearer
  minds(c, pos, id, now) { const t = c.minds?.get(id); return pos.distanceTo(c.pos) - (t && now - t < TURN.mind * 1000 ? TURN.blow : 0); }
  step(dt) {
    if ((this.t -= dt) > 0) return; this.t = TURN.every; if (!this.on) return; const P = this.g.player, now = performance.now(), C = this.g.creatures, others = [...this.net.others.values()].filter((o) => o.here && !o.away && !o.dead);
    if (!others.length) return;
    for (const c of [...C.list]) {
      if (c.far || c.dead || c.gone || (c.mother && !c.mother.dead && !c.mother.gone)) continue; const reach = c.boss ? c.arena?.fleeR ?? 105 : 130; let best = null, bs = 1e9; for (const o of others) { const s = this.minds(c, o.pos, o.id, now); if (s < bs) { bs = s; best = o; } }
      if (!best) continue; const at = c.boss && c.arena ? c.arena : c.pos, there = (p) => Math.hypot(p.x - at.x, p.z - at.z) < reach, mine = this.minds(c, P.pos, 0, now), gone = P.dead || document.hidden || !there(P.pos); if (!there(best.pos)) continue;
      if (gone) { if (c.boss && c.stone && c.stone.ph === 'kneel') continue; this.give(c, best); continue; }
      const held = now - (c.mineT || 0), busy = c.state === 'attack' || c.state === 'throw' || c.rise > 0 || c.staggerT > 0 || c.stunT > 0; if (busy) continue;
      if (c.boss) {   // (a boss: only between its moves, standing on its feet; to whoever is nearer, or now and then to another of you, so that nobody is let be)
        if (c.move || c.stone || c.intro > 0 || c.fall !== undefined || c.homing || c.ch?.slain && !(c.ch.phase > 2) || c.ch?.woke || held < TURN.boss * 1000) continue;
        if (bs < mine * 0.6 || Math.random() < 0.12) this.give(c, best); continue; }
      if (held < TURN.least * 1000) continue; if (bs + TURN.stay < mine) this.give(c, best);
    }
  }
  // handed over whole: all that it is and has in mind; its young with it
  give(c, o) {
    if (c.far) return; this.name(c); const kin = (c.brood || []).filter((k) => !k.dead && !k.gone); c.v++; c.said = 0; const T = this.g.trial;
    const d = { id: c.id, v: c.v, to: o.id, b: this.birth(c), p: [r2(c.pos.x), r2(c.pos.y), r2(c.pos.z)], c: plain(c), kin: kin.map((k) => this.name(k)), m: c.mother && !c.mother.gone ? c.mother.id : undefined };
    if (c.boss) { T.cancelMove(c); d.t = { helperT: r2(T.helperT), waves: T.waves }; if (c.ch) d.ch = plain(c.ch, LAID); if (c.stone) d.st = { ...plain(c.stone, WAVE), foes: c.stone.foes.filter((f) => !f.out && f.k.id).map((f) => [f.k.id, r2(f.at.x), r2(f.at.z), f.moved]) }; }
    this.net.tellAll('give', d); this.gave++; c.far = o.id; c.snaps = [this.snap(c, o)]; c.at = performance.now(); c.gaveT = c.at + 1500; if (c.boss) T.passed(c); for (const k of kin) this.give(k, o);
  }
  snap(c, o) { return { c: performance.now() - o.offs - LATE, q: [c.id, c.v, c.pos.x, c.pos.y, c.pos.z, c.yaw, 0, c.hp, Math.max(0, STATES.indexOf(c.state === 'attack' || c.state === 'throw' ? 'chase' : c.state)), c.aware ? 1 : 0], X: {} }; }
  yield(c, o, v) { c.far = o.id; c.v = v; c.snaps = []; c.at = performance.now(); if (c.boss) { this.g.trial.cancelMove(c); this.g.trial.passed(c); } }
  given(d, o) {
    if (!d || typeof d.id !== 'string' || !num(d.v) || !vec(d.p) || !d.b) return; let c = this.by.get(d.id); if (c?.gone) c = null;
    if (d.to !== this.net.id) { if (c && c.far) { c.far = d.to; c.v = d.v; c.snaps = []; c.at = performance.now(); } return; }
    if (!c) { c = this.make(d.id, d.v, ...d.p, [0, 0, 0, 0, 0, 0, 0, d.c?.hp || 1], d.b, o); if (!c) return; } if (c.dead) return;
    const keep = { body: c.body, pos: c.pos, T: c.T, arena: c.arena }; Object.assign(c, whole(d.c), keep, { id: d.id, v: d.v }); c.said = 0; this.got++; const P = this.g.player; if (c.boss && c.arena) c.boss = true;
    c.lastP ||= new THREE.Vector3(); c.lastP.copy(c.pos); c.home ||= c.pos.clone(); c.atkCd = Math.max(c.atkCd || 0, 0.35); if (c.state === 'attack' || c.state === 'throw') c.state = 'chase'; if (c.T.smart) { (c.lastSeen ||= new THREE.Vector3()).copy(P.pos); c.lastVel ||= new THREE.Vector3(); if (!CALM.has(c.state) && c.state !== 'return') c.seenT = 0; }
    if (Array.isArray(d.kin) && d.kin.length) { c.brood = d.kin.map((id) => this.by.get(id)).filter(Boolean); for (const k of c.brood) k.mother = c; } if (d.m) { const M = this.by.get(d.m); if (M) { c.mother = M; if (!(M.brood ||= []).includes(c)) M.brood.push(c); } }
    this.mine(c); if (c.boss) { if (d.ch) c.ch = Object.assign(c.ch || {}, whole(d.ch), c.ch ? {} : { lobs: [], pools: [], vents: [], rings: [] }); const S = d.st; if (!S && c.stone) stoneEnd(c); if (S) { c.stone = Object.assign(c.stone || {}, whole(S)); c.stone.foes = S.foes.map(([id, x, z, moved]) => { const k = this.by.get(id); return k && { k, at: { x, z }, p: k.pos.clone(), idle: 0, moved, out: false }; }).filter(Boolean); } this.g.trial.took(c, d.t || {}); }
  }
  mine(c) { c.far = null; c.snaps = null; c.move = null; c.ctl = null; c.nav = null; c.route = null; c.stuck = 0; c.jam = 0; c.mineT = performance.now(); }
  // one has gone from the game: their beasts are taken up, as they last stood, by the first of you near each
  left(id) {
    for (const c of [...this.g.creatures.list]) {
      if (c.far !== id || c.dead) continue; const near = (p) => Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < (c.boss ? 130 : NEAR), P = this.g.player; let first = near(P.pos) ? this.net.slot : 99; for (const o of this.net.others.values()) if (o.here && !o.away && near(o.pos)) first = Math.min(first, o.slot);
      if (this.net.on && first !== this.net.slot) { if (first === 99 && !c.boss) { this.g.creatures.remove(c); this.by.delete(c.id); } continue; }
      const S = c.stone; c.v++; c.said = 0; this.mine(c); c.t ??= 1; if (c.boss) { if (S) { S.foes = this.g.creatures.list.filter((k) => k.summoned && !k.dead).map((k) => ({ k, at: { x: k.pos.x, z: k.pos.z }, p: k.pos.clone(), idle: 0, moved: 0, out: false })); S.due = 0; S.did ||= {}; } this.g.trial.took(c, {}); }
    }
  }
  // (a puff where one you strike stands, at once: its owner's word on it comes a moment later)
  felt(c, at, n) { burst(at, { color: c.T.blood ?? 0x8a1a10, n: 8 + Math.min(12, n), speed: 2.6, size: 0.06 }); }
}
