// Playing together: the room you are in and who is in it with you. Party.js is what the menus see of it, line.js the line,
// island.js the world shared, others.js the friends as you see them, beasts.js the creatures. How it is meant to go, and why
// each computer decides what it does: docs/plans/coop.md.
//   A room holds a world (the island and what has been done to it) and goes on holding it when everyone has gone. Whoever
// opened theirs (open) keeps a whole copy of it in their own save as well; a friend's save keeps their hero alone (what they
// wear and carry, what they have learnt and seen), who goes with them from world to world, as in Valheim.
//   One of those here is the lead: the first in the list who is looking at the game. The hour, the weather, the rain's wear on
// wood and such, which must be one for all, are the lead's word; when the lead goes, the next has it.
import { Line, ROOMS, newCode, codeOf, lookIn } from './line.js';
import { PARTY, DOES, tellParty } from './party.js';
import { Island, worldOf } from './island.js';
import { Beasts } from './beasts.js';
import { Other, standing, bowOf, gearOf, colourOf } from './others.js';
import { WORLD_LAYOUT, savedRoom } from '../game/save.js';
import { WEATHER, KINDS, setWeather } from '../world/weather.js';
import { biomeAt, BIOME_NAMES } from '../world/gen.js';
import { DAY_SECONDS } from '../world/sky.js';
import { backToTitle } from '../ui/film.js';

const RATE = 1 / 12, KEPT = /^(h\/|w\/|meta$)/;   // (how often you are told of to the others; and what is remembered here of the room's store once its world is in the game)
const PART = { n: 300, size: 180000 };   // (a world goes up in parts no bigger than this)
const LIMIT = 9000;   // (how long the title waits for a room before it says it can't be reached, ms)
const WHY = {
  away: 'The rooms could not be reached. Look to your connection and try again', closed: 'Playing together is not open yet on this site', none: 'There is no world with that code. Ask your friend to read it out again',
  full: 'That world is full', taken: 'That code is taken. Try again', twice: 'You are playing in this world in another window', old: 'Your game is older than theirs: reload the page', older: 'Their world was made with an older game than yours: whoever opened it must open it again',
  odd: 'The room did not understand this game. Reload the page and try again', big: 'The room did not understand this game. Reload the page and try again', fast: 'The line was cut off. Reload the page to come back',
};
const say = (why) => WHY[why] || WHY.away;

// ---- who you are to the others: a number of your own, never shown, and the name you go by, kept on this computer. A second
// window of the same browser is somebody else (its own number, and no say in the save), so two can be tried side by side
const ME = 'argonisos.me';
export async function whoAmI() {
  let me = null; try { me = JSON.parse(localStorage.getItem(ME) || 'null'); } catch { /* damaged: a new one */ }
  if (!me?.pid) { me = { pid: [...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join(''), name: '' }; try { localStorage.setItem(ME, JSON.stringify(me)); } catch { /* private mode: for this visit */ } }
  let second = false;
  if (navigator.locks) second = await new Promise((ok) => { navigator.locks.request('argonisos.me', { ifAvailable: true }, (lock) => { ok(!lock); return lock ? new Promise(() => {}) : undefined; }).catch(() => ok(false)); });
  return second ? { pid: me.pid + 'b', name: me.name ? `${me.name.slice(0, 13)} II` : '', second } : { ...me, second };
}

export class Net {
  constructor(me) {
    this.pid = me.pid; this.name = me.name || 'Traveller'; this.second = me.second; this.on = false; this.lead = true; this.id = 0; this.slot = 0; this.line = null; this.store = null; this.code = ''; this.mine = false; this.others = new Map(); this.g = null; this.island = null;
    this.t = 0; this.homeT = 6; this.timeT = 2; this.beatT = 0; this.swings = 0; this.kits = 0; this.acts = []; this.fresh = 0; this.asked = null; this.list = []; this.skew = null; this.night = null; this.hooks = [];
    PARTY.name = me.name || '';
  }
  // Is anyone here with you just now? The world doesn't stop for a menu then, nor slow down for a blow
  get together() { return this.on && this.others.size > 0; }
  // the others within r metres of a place, near to far (living ones only, if asked)
  near(pos, r, living) { const out = []; for (const o of this.others.values()) { if (!o.here || (living && o.dead)) continue; const d = o.pos.distanceTo(pos); if (d <= r) out.push([d, o]); } return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]); }

  // ---- the line
  dial(code, make) {
    this.code = code; PARTY.code = code; PARTY.link = `${location.origin}${location.pathname}?room=${code}`; const line = this.line = new Line(code, (first) => ({ v: 1, layout: WORLD_LAYOUT, pid: this.pid, name: this.name, look: this.g?.player.hero.look || this.look || null, ...(make && first ? { make: true } : {}) }), {
      up: (first, m) => { PARTY.max = m.max; this.list = m.players || []; if (make && first) this.upload(); },
      all: (w) => { this.store = new Map(w.filter(([k]) => !this.island || KEPT.test(k))); if (this.island) this.again(w); else { this.pending = []; this.ok?.(true); } },
      keys: (e) => this.heard(e), who: (m) => this.who(m), state: (m) => this.others.get(m.i)?.hear(m) ?? this.early(m), event: (m) => this.event(m),
      down: (lost) => { for (const k of lost) this.island?.forget(k); this.state('lost'); this.clear(); }, refused: (why) => this.refused(why),
    }); line.open(); return line;
  }
  state(s, why = '') { PARTY.state = s; PARTY.why = why; this.tell(); }
  refused(why) { this.no = why; const was = this.on; this.on = false; this.lead = true; this.clear(); this.ok?.(false); this.state('refused', say(why)); if (was) this.g?.hud.toast(`<b>You are playing alone now.</b> ${say(why)}`); }
  // aboard before the game is put together (main.js): the room's world is read in place of the save's (game/save.js load)
  async board(code, look) {
    this.look = look; if (!ROOMS) { this.no = 'closed'; this.state('refused', say('closed')); return false; }
    this.state('opening'); const got = new Promise((ok) => { this.ok = ok; setTimeout(() => ok(false), LIMIT); }); this.dial(code);
    const ok = await got; this.ok = null; if (!ok) { if (!this.no) { this.no = 'away'; this.line.close(); this.state('refused', say('away')); } this.line = null; this.code = PARTY.code = PARTY.link = ''; return false; }
    const meta = this.store.get('meta') || {}; this.mine = meta.by === this.pid; return true;
  }
  world() { return this.store && worldOf(this.store); }
  home(pid = this.pid) { return this.store?.get('h/' + pid) || null; }
  // where the one who has been longest here last was: beside them is where a friend first stands
  host() { for (const [k, v] of this.store || []) if (k.startsWith('h/') && k !== 'h/' + this.pid) return v; return null; }
  // the game is in: from here on what changes is kept in step
  install(g) {
    this.g = g; this.island = new Island(g, this); this.beasts = new Beasts(g, this); for (const f of this.hooks) f(this);
    // (what your hero does is told as it is begun: hero.js action)
    const H = g.player.hero, base = H.action.bind(H); H.action = (name, o = {}) => { const h = base(name, o); if (this.on) { const q = {}; for (const [k, v] of Object.entries(o)) if (['string', 'number', 'boolean'].includes(typeof v)) q[k] = v; h.told = q; this.line.tell('do', [name, q]); } return h; };
    if (this.line) { this.island.settle(); if (this.pending?.length) this.island.take(this.pending); this.pending = null; for (const k of [...this.store.keys()]) if (!KEPT.test(k)) this.store.delete(k); PARTY.state = 'on'; this.tell(); }
    DOES.open = () => this.open(); DOES.join = (c) => this.join(c); DOES.leave = () => this.leave(); DOES.rename = (n) => this.rename(n);
    DOES.peek = async (c) => { const code = codeOf(c); if (!code) return { ok: false, players: [], why: 'A code has six letters and numbers, like ABC-234' }; const r = await lookIn(code); return { ok: !!r.ok, day: r.day, code, players: (r.players || []).map((p) => ({ name: p.name, colour: colourOf(p.slot) })), why: r.ok ? '' : say(r.why) }; };
    addEventListener('visibilitychange', () => { if (this.on) this.line.send(this.word()); });
  }
  heard(e) {
    if (this.store) for (const [k, v] of e) if (!this.island || KEPT.test(k)) { if (v === undefined || v === null) this.store.delete(k); else this.store.set(k, v); }
    if (!this.island) { this.pending?.push(...e); return; }
    const mine = this.island.take(e, false, this.line.flying); this.send(mine);
  }
  // back on the line after it dropped: the room's word on everything, but for what was done here meanwhile
  again(w) { this.owed = this.island.take(w, true); if (this.playing) { this.entered = false; this.enter(); } }
  send(e) { for (let i = 0; i < e.length; i += PART.n) this.line.set(e.slice(i, i + PART.n)); }

  // ---- opening your world, and going into one
  async open() {
    if (this.on || PARTY.state === 'opening') return; if (!ROOMS) { this.state('refused', say('closed')); return; }
    this.no = null; this.store = new Map(); this.mine = this.entered = this.playing = true; this.state('opening');
    const ok = new Promise((res) => { this.opened = res; setTimeout(() => res(false), LIMIT * 2); }); this.dial(newCode(), true);
    if (!await ok) { this.line?.close(); this.line = null; if (PARTY.state === 'opening') this.state('refused', say(this.no || 'away')); return; }
    this.g.save?.();
  }
  upload() {
    const g = this.g, e = this.island.whole(); e.push(['w/time', { day: g.S.day, time: g.S.time }], ['h/' + this.pid, this.place()]);
    let part = [], size = 0; for (const q of e) { part.push(q); size += JSON.stringify(q).length; if (part.length >= PART.n || size > PART.size) { this.line.send({ t: 'up', e: part }); part = []; size = 0; } }
    this.line.send({ t: 'up', e: part }); this.line.send({ t: 'ready' });
  }
  async join(c) {
    const code = codeOf(c); if (!code) return; if (this.line && this.code === code) { this.enter(); return; }
    this.g?.save?.(); if (this.g) this.g.leaving = true; const u = new URL(location.href); u.searchParams.delete('play'); u.searchParams.set('room', code); u.searchParams.set('aboard', '1'); backToTitle(); location.href = u.href;
  }
  // let in by a link, and not gone in yet: the title asks first (ui/party.js). day: the island's; home(): not going after all, back
  // to one's own world, with the page begun again, since the land as it stands here is theirs
  get waiting() { return !!this.asked && !!this.line && !this.entered && !this.g?.started; }
  get day() { return this.store?.get('w/time')?.day || 0; }
  turnBack() { this.g.leaving = true; this.g.save = () => false; backToTitle(); const u = new URL(location.href); u.searchParams.delete('room'); u.searchParams.delete('aboard'); location.replace(u.href); }
  // from watching to playing: as the game starts (tick)
  enter() { if (this.entered || !this.line?.up) return; this.entered = this.playing = true; this.line.send({ t: 'me', name: this.name, look: this.g.player.hero.look }); this.line.send({ t: 'enter' }); }
  // back to playing alone. A friend's hero goes home with them (the page begun again on their own world); the one whose world
  // it is goes on where they stand, and the room keeps its copy for the others
  async leave() {
    const g = this.g; if (!this.line) { this.state('off'); return; } if (this.on) this.line.set([['h/' + this.pid, this.place()]]); g.save?.();
    const mine = this.mine; this.line.close(); this.line = null; this.lead = true; this.clear(); this.playing = false; this.code = PARTY.code = PARTY.link = ''; this.state('off');
    if (mine) { g.save?.(); return; } g.leaving = true; g.save = () => false; backToTitle(); const u = new URL(location.href); u.searchParams.delete('room'); u.searchParams.delete('aboard'); u.searchParams.delete('play'); location.replace(u.href);
  }
  async rename(n) {
    const name = String(n || '').replace(/[^\p{L}\p{M}\p{N} '’._-]/gu, '').trim().slice(0, 16); if (!name) return; this.name = PARTY.name = name;
    if (!this.second) try { const me = JSON.parse(localStorage.getItem(ME) || '{}'); localStorage.setItem(ME, JSON.stringify({ ...me, pid: me.pid || this.pid, name })); } catch { /* for this visit */ }
    if (this.line?.up) this.line.send({ t: 'me', name }); this.tell();
  }

  // ---- who is here
  who(m) {
    const was = new Set(this.others.keys());
    if (m.you) { this.id = m.you; this.on = true; this.opened?.(true); PARTY.state = 'on'; PARTY.why = ''; this.fresh = 0; this.island.live = true; if (this.owed) { this.send(this.owed); this.owed = null; } }
    this.list = m.players; if (!this.on) { this.tell(); return; }
    for (const p of m.players) { if (p.id === this.id) { this.slot = p.slot; continue; } was.delete(p.id); const o = this.others.get(p.id); if (o) o.is(p); else this.others.set(p.id, new Other(this.g, p)); }
    for (const id of was) { this.others.get(id).remove(); this.others.delete(id); }
    if (m.came && this.others.has(m.came)) this.g.sound('reveal');   // (the word that they have come or gone is the crew list's: ui/party.js)
    this.fresh = 0; this.leads(); this.tell(); for (const f of this.gone || []) for (const id of was) f(id);
  }
  clear() { const ids = [...this.others.keys()]; for (const o of this.others.values()) o.remove(); this.others.clear(); this.on = false; this.entered = false; this.leads(); this.tell(); for (const f of this.gone || []) for (const id of ids) f(id); }
  early() {}   // (a word from one not yet on the list)
  leads() { const was = this.lead; let least = document.hidden ? 99 : this.slot; for (const o of this.others.values()) if (!o.away && o.slot < least) least = o.slot; this.lead = !this.on || least === this.slot || (least === 99); if (this.lead && !was && this.on) { setWeather(null); this.timeT = 0; } }
  tell() {
    const g = this.g, P = g?.player, me = { id: this.id, me: true, name: this.name, colour: colourOf(this.slot), look: P?.hero.look, hp: P?.stats.health ?? 0, maxHp: P?.stats.maxHealth ?? 100, dead: !!P?.dead, place: this.where(), ping: Math.round(this.line?.ping || 0) };
    // (let in by a link and still on the title: those who are there, as the room lists them)
    if (PARTY.state === 'on' && !this.on) { PARTY.players = [me, ...this.list.filter((p) => p.id !== this.id).map((p) => ({ id: p.id, me: false, name: p.name, colour: colourOf(p.slot), look: p.look }))]; tellParty(); return; }
    PARTY.players = PARTY.state === 'on' || PARTY.state === 'lost' ? [me, ...[...this.others.values()].sort((a, b) => a.slot - b.slot).map((o) => ({ id: o.id, me: false, name: o.name, colour: o.colour, look: o.hero.look, hp: o.hp, maxHp: o.maxHp, dead: o.dead && o.here, place: o.place, ping: o.ping }))] : []; tellParty();
  }
  // (the healths and places read as they are: not worth telling the menus of, each time)
  refresh() { const L = PARTY.players; if (!L.length) return; const P = this.g.player; Object.assign(L[0], { hp: P.stats.health, maxHp: P.stats.maxHealth, dead: P.dead, place: this.where(), ping: Math.round(this.line?.ping || 0) }); for (const p of L) { const o = this.others.get(p.id); if (o) Object.assign(p, { hp: o.hp, maxHp: o.maxHp, dead: o.dead && o.here, place: o.place, ping: o.ping }); } }
  where() { const p = this.g?.player.pos; return p ? BIOME_NAMES[biomeAt(p.x, p.z)] : ''; }
  place() { const g = this.g, P = g.player, r = g.acts?.restSpot || P.pos; return { x: +r.x.toFixed(2), y: +r.y.toFixed(2), z: +r.z.toFixed(2), yaw: +P.yaw.toFixed(2), bed: g.S.bed, name: this.name }; }

  // ---- each frame (main.js), also behind a menu
  tick(dt) {
    const g = this.g; if (!this.line || !g) return;
    if (!this.entered && g.started && this.line.up && this.store) this.enter();
    if ((this.beatT -= dt) <= 0) { this.beatT = 3; this.line.beat(); if (this.on) this.refresh(); }
    if (!this.on) return; const P = g.player;
    if (P.swing > 0.98 && !this.swung) { this.swung = true; this.swings++; } else if (P.swing < 0.9) this.swung = false; if (P.swing > 0 && P.strikeMove !== this.lastMove && P.strikeMove) { this.lastMove = P.strikeMove; }
    if (P.equip !== this.kit) { if (P.equip) this.kits++; this.kit = P.equip; }
    for (const o of this.others.values()) o.update(dt); this.leads();
    if ((this.t -= dt) <= 0) { this.t = Math.max(this.t + RATE, 0); this.line.send(this.word()); }
    this.send(this.island.look(dt)); this.island.step();
    if ((this.homeT -= dt) <= 0) { this.homeT = 12; const h = this.place(), s = JSON.stringify(h); if (s !== this.homeSaid) { this.homeSaid = s; this.line.set([['h/' + this.pid, h]]); } }
    if (this.lead && (this.timeT -= dt) <= 0) { this.timeT = 8; this.line.set([['w/time', { day: g.S.day, time: +g.S.time.toFixed(5) }]]); }
    if (!this.lead) this.follow(dt); this.sleepers();
  }
  // how you stand, for the others: always where, the rest as it changes and all of it again every few seconds (and to whoever comes)
  word() {
    const g = this.g, P = g.player, H = P.hero, away = document.hidden, m = { t: 's', c: Math.round(performance.now()), p: standing(g, away) }, all = (this.fresh -= RATE) <= 0; if (all) this.fresh = 4;
    const put = (k, v) => { const s = JSON.stringify(v); if (all || s !== this.said?.[k]) { (this.said ||= {})[k] = s; m[k] = v; } };
    put('h', [Math.round(P.stats.health), Math.round(P.stats.maxHealth ?? 100)]); put('w', gearOf(g)); put('n', this.where()); put('g', Math.round(this.line.ping / 10) * 10); put('s', [this.swings, P.swingKind, P.combo || 0]); put('q', [this.kits, P.equip?.kind]);
    const o = bowOf(P); if (o) m.o = o; const l = H.actions.filter((h) => !h.done && !h.end && h.told && (h.o.loop || h.o.hold)).map((h) => [h.name, h.told]); m.l = l; if (g.build.chest) m.x = g.build.chest.uid;
    if (this.lead) { m.T = [g.S.day, +g.S.time.toFixed(5), g.S.timeScale]; m.W = [WEATHER.biome, WEATHER.forced || WEATHER.type, WEATHER.forced ? 1 : 0]; }
    for (const f of this.adds || []) f(m, all); return m;
  }
  // the lead's hour and weather: drawn towards the hour a little faster or slower, or set to it if it is far off; the sky the
  // same only in the same land, as each land has its own
  follow(dt) {
    let L = null; for (const o of this.others.values()) if (!o.away && (!L || o.slot < L.slot)) L = o; if (!L?.T || this.g.acts?.cine) return; const S = this.g.S, [day, time] = L.T.said, d = day + time + ((performance.now() - L.T.at) / 1000) * (L.T.said[2] / DAY_SECONDS) - (S.day + S.time);
    if (Math.abs(d) > 0.01) { S.day = day; S.time = time; } else S.time = Math.max(0, S.time + d * Math.min(1, dt * 0.5)); if (S.time >= 1) { S.time -= 1; S.day++; }
    if (L.W && L.W[0] === WEATHER.biome && KINDS.has(L.W[1]) && !this.g.trial.boss) { if (L.W[1] !== WEATHER.type && !WEATHER.forced) WEATHER.type = L.W[1]; WEATHER.timer = Math.max(WEATHER.timer, 20); }
  }
  // ---- the night: it passes once everyone who is here has lain down (acts.js), and for all of them at once
  sleepers() { if (!this.g.waiting) return; const up = [...this.others.values()].filter((o) => o.here && !o.away && !o.bed); if (!up.length) { const f = this.g.waiting; this.g.waiting = null; f(); } else if (this.waitSaid !== up.length) { this.waitSaid = up.length; this.g.hud.toast(up.length === 1 ? `The night will pass when <b>${esc(up[0].name)}</b> lies down too` : `The night will pass when all lie down: ${up.length} are still up`); } }
  // ---- what happens at once and is over
  event(m) {
    const o = this.others.get(m.i); if (!o) return; const d = m.d;
    switch (m.n) {
      case 'do': if (Array.isArray(d)) o.act(d[0], d[1] || {}); break;
      case 'fell': if (d) this.island.felled(d); break;
      default: try { this.on_?.[m.n]?.(d, o); } catch (e) { console.warn('from', o.name, m.n, e); }
    }
  }
  // (the code that sends and hears of its own kinds of word: beasts.js)
  hear(n, f) { (this.on_ ||= {})[n] = f; }
  tellAll(n, d) { if (this.on) this.line.tell(n, d); }
  // whose it is to lay down what a boss left: the one who decided it (by), or the lead if they have gone
  lays(by) { return by === this.pid || (this.lead && ![...this.others.values()].some((o) => o.pid === by)); }
  // ---- asked first: a thing on the ground two may reach for at once (game.js); got(true) if it was yours to take. One that the
  // room has never heard of (dropped this instant), or with the line down, is simply taken
  claim(v, got) {
    const K = this.g.pickups, i = K.drops.indexOf(v), known = this.island.shelves.get('d').known; if (i < 0) { got(false); return; } K.drops.splice(i, 1); K.dirty = true;
    if (!this.line?.up || !known.has(v.id)) { got(true); return; } known.delete(v.id); this.line.take('d/' + v.id).then((ok) => { if (ok || !this.line?.up) got(true); else got(false); });
  }
  // whoever has this chest open, or null
  chestOf(p) { for (const o of this.others.values()) if (o.chest === p.uid) return o; return null; }
}
const esc = (s) => String(s ?? '').replace(/[<>&"]/g, '');

// ---- as the page opens (main.js): into a room if the link or the save says so. Never holds the game up: with no room to be
// had, the save's own copy of the world is what is played
export async function setSail(query) {
  const me = await whoAmI(), net = new Net(me), asked = query.has('room') ? codeOf(query.get('room')) : null, own = asked || query.has('alone') || query.has('arena') || query.has('olympos') ? null : savedRoom(me.second);
  // (linked: this page was opened by a link, good or not; sure: by Come aboard on the title, so it isn't asked again; mine: your own
  // island, open to friends, is looked for, and what to do if it can't be reached is the title's to ask: ui/title.js)
  net.asked = asked; net.linked = query.has('room'); net.sure = query.has('aboard'); net.wanted = asked || own; if (query.has('room') && !asked) { net.no = 'none'; net.state('refused', say('none')); }
  if (net.wanted && !await net.board(net.wanted, null) && own) { net.apart = net.no; net.state('off'); } return net;
}
