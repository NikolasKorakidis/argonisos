// A room: the island a few friends share. It knows nothing of the game: it keeps a store of keys and values (every tree
// felled, every piece built, whose turn the sun is on) and passes messages between the players. Pure JavaScript, nothing of
// Node's or Cloudflare's in it, so the dev server, the tests' server (server/local.mjs) and the live one (server/worker.js)
// all run this same file.
//
// What a player sends (JSON, one letter for a type sent often):
//   hi { v, layout, pid, name, look, make }  the first word: into the room as a watcher, who is given all it keeps and hears
//        every change, but isn't one of the players yet (the title screen, while the world loads); make: a room to be made
//   up { e: [[key, value], …] }              the world put into a room being made, in parts; then ready {}
//   enter {}                                 from watcher to player
//   me { name, look }                        a new name or look
//   k { n, e: [[key, value] | [key], …] }    set, or without a value forget: the last to say so is right; answered ak { n },
//        so whoever sent it knows that what they hear of the same keys before that is older than their own word
//   add { r, k, v } / take { r, k }          set only if nobody has, forget only if it is there: re { r, ok } to the one who
//        asked, so only one of two who fell the same tree, or reach for the same sword, gets it
//   s { … }                                  how I stand, and the creatures I move: to every other player, never kept
//   e { to, n, d }                           something that happened (n its name, d what of it): to one, or to all others
//   pi { x }                                 answered po { x, now }
// What they hear besides: in { id, slot, max, players }, kv { e, more }, who { players }, no { why } and then the end.
export const ROOM = { proto: 1, max: 4, most: 8, text: 900000, keys: 60000, value: 120000, total: 40e6, part: 400, rate: 240, burst: 900, bytes: 3e6, name: 16 };
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;   // (no I, O, 0 or 1: read out over the phone they are one another)
export const goodCode = (c) => typeof c === 'string' && CODE.test(c);
// A name as the others may see it: letters, numbers, spaces and a little punctuation, never a tag's brackets
export const goodName = (n) => String(n ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, ROOM.name) || 'Traveller';
const small = (o, n) => { try { const s = JSON.stringify(o); return s && s.length <= n ? o : null; } catch { return null; } };

export class Room {
  // data: what it kept from before (a Map); keep(key, value): told of each change, undefined for one forgotten; max: players
  constructor({ data = new Map(), keep = () => {}, max = ROOM.max, now = () => Date.now() } = {}) {
    this.data = data; this.keep = keep; this.max = Math.min(max, ROOM.most); this.now = now; this.on = new Map(); this.seq = 1;
    this.size = 0; for (const [k, v] of data) this.size += k.length + JSON.stringify(v).length;
  }
  get made() { return this.data.has('meta'); }
  get players() { return [...this.on.values()].filter((p) => p.in); }
  list() { return this.players.sort((a, b) => a.slot - b.slot).map((p) => ({ id: p.id, slot: p.slot, pid: p.pid, name: p.name, look: p.look })); }
  // what someone about to come in is shown (and no more than that: no positions, no ids)
  peek() { if (!this.made) return { ok: false, why: 'none', players: [] }; const P = this.players; return { ok: P.length < this.max, why: P.length < this.max ? '' : 'full', max: this.max, day: this.data.get('w/time')?.day ?? 1, players: P.sort((a, b) => a.slot - b.slot).map((p) => ({ name: p.name, slot: p.slot })) }; }
  say(conn, m) { try { conn.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* gone: closed() is on its way */ } }
  // to every one here but one (players and those watching: a change to the world is news to both)
  others(conn, m, onlyPlayers) { const s = JSON.stringify(m); for (const [c, p] of this.on) if (c !== conn && p.said && (p.in || !onlyPlayers)) this.say(c, s); }
  refuse(conn, why) { this.say(conn, { t: 'no', why }); conn.close?.(4000, why); this.closed(conn); }
  set(k, v) {
    if (typeof k !== 'string' || !k || k.length > 120) return false;
    const old = this.data.get(k), was = old === undefined ? 0 : k.length + JSON.stringify(old).length;
    if (v === undefined || v === null) { if (old === undefined) return false; this.data.delete(k); this.size -= was; this.keep(k, undefined); return true; }
    const n = k.length + JSON.stringify(v).length; if (n > ROOM.value || this.size - was + n > ROOM.total || (old === undefined && this.data.size >= ROOM.keys)) return false;
    this.data.set(k, v); this.size += n - was; this.keep(k, v); return true;
  }
  open(conn) { this.on.set(conn, { id: this.seq++, slot: -1, in: false, said: false, name: '', look: null, pid: '', tokens: ROOM.burst, bytes: ROOM.bytes * 2, at: this.now() }); }
  closed(conn) { const p = this.on.get(conn); if (!p) return; this.on.delete(conn); if (p.in) this.others(conn, { t: 'who', players: this.list(), left: p.id }); }
  message(conn, text) {
    const p = this.on.get(conn); if (!p) return; if (typeof text !== 'string' || text.length > ROOM.text) { this.refuse(conn, 'big'); return; }
    // (so many a second and no more, with room for a burst: one broken page mustn't drown the others)
    const t = this.now(), dt = Math.max(0, (t - p.at) / 1000); p.at = t; p.tokens = Math.min(ROOM.burst, p.tokens + dt * ROOM.rate) - 1; p.bytes = Math.min(ROOM.bytes * 4, p.bytes + dt * ROOM.bytes) - text.length;
    if (p.tokens < 0 || (p.bytes < 0 && !p.making)) { this.refuse(conn, 'fast'); return; }
    let m; try { m = JSON.parse(text); } catch { this.refuse(conn, 'odd'); return; } if (!m || typeof m !== 'object') { this.refuse(conn, 'odd'); return; }
    if (!p.said) { if (m.t === 'hi') this.hello(conn, p, m); else this.refuse(conn, 'odd'); return; }
    switch (m.t) {
      case 's': if (p.in) { m.i = p.id; this.others(conn, m, true); } break;
      case 'e': if (p.in) { m.i = p.id; if (m.to) { for (const [c, q] of this.on) if (q.in && q.id === m.to) this.say(c, m); } else this.others(conn, m, true); } break;
      case 'k': { if (!p.in || !Array.isArray(m.e)) break; const e = m.e.filter((q) => Array.isArray(q) && this.set(q[0], q[1])); if (e.length) this.others(conn, { t: 'k', i: p.id, e }); if (m.n) this.say(conn, { t: 'ak', n: m.n }); break; }
      case 'add': { if (!p.in) break; const ok = !this.data.has(m.k) && this.set(m.k, m.v); this.say(conn, { t: 're', r: m.r, ok }); if (ok) this.others(conn, { t: 'k', i: p.id, e: [[m.k, m.v]] }); break; }
      case 'take': { if (!p.in) break; const ok = this.data.has(m.k) && this.set(m.k); this.say(conn, { t: 're', r: m.r, ok }); if (ok) this.others(conn, { t: 'k', i: p.id, e: [[m.k]] }); break; }
      case 'pi': this.say(conn, { t: 'po', x: m.x, now: this.now() }); break;
      case 'me': if (m.name !== undefined) p.name = goodName(m.name); if (m.look !== undefined) p.look = small(m.look, 2000); if (p.in) this.others(conn, { t: 'who', players: this.list() }); break;
      case 'enter': this.enter(conn, p); break;
      case 'up': if (p.making && Array.isArray(m.e)) for (const q of m.e) if (Array.isArray(q)) this.set(q[0], q[1]); break;
      case 'ready': if (p.making) { p.making = false; this.set('meta', { ...p.game, made: this.now(), by: p.pid }); this.enter(conn, p); } break;
      default: break;   // (from a newer game than this server: not for it)
    }
  }
  hello(conn, p, m) {
    p.game = { v: ROOM.proto, layout: m.layout | 0 }; if (m.v !== ROOM.proto) { this.refuse(conn, 'old'); return; }
    if (typeof m.pid !== 'string' || !/^[a-z0-9]{8,40}$/.test(m.pid)) { this.refuse(conn, 'odd'); return; }
    p.pid = m.pid; p.name = goodName(m.name); p.look = small(m.look, 2000);
    if (m.make) {
      if (this.made || [...this.on.values()].some((q) => q.making)) { this.refuse(conn, 'taken'); return; }
      for (const k of [...this.data.keys()]) this.set(k);   // (what a room never finished left behind)
      p.said = p.making = true; this.say(conn, { t: 'in', id: p.id, slot: -1, max: this.max, players: [] }); return;
    }
    if (!this.made) { this.refuse(conn, 'none'); return; }
    const meta = this.data.get('meta'); if (meta.layout !== p.game.layout) { this.refuse(conn, meta.layout > p.game.layout ? 'old' : 'older'); return; }
    // (the same player again, their old line not yet given up: the new one is them)
    for (const [c, q] of [...this.on]) if (q !== p && q.pid === p.pid) { this.say(c, { t: 'no', why: 'twice' }); c.close?.(4000, 'twice'); this.closed(c); }
    if (this.players.length >= this.max) { this.refuse(conn, 'full'); return; }
    p.said = true; this.say(conn, { t: 'in', id: p.id, slot: -1, max: this.max, players: this.list() });
    // (all it keeps, in parts, so no message is too long for the line)
    let e = [], n = 0; for (const [k, v] of this.data) { e.push([k, v]); n += k.length + (typeof v === 'object' ? JSON.stringify(v).length : 8); if (e.length >= ROOM.part || n > 200000) { this.say(conn, { t: 'kv', e, more: true }); e = []; n = 0; } }
    this.say(conn, { t: 'kv', e, more: false });
  }
  enter(conn, p) {
    if (p.in) return; if (this.players.length >= this.max) { this.refuse(conn, 'full'); return; }
    const used = new Set(this.players.map((q) => q.slot)); p.slot = 0; while (used.has(p.slot)) p.slot++;
    p.in = true; const players = this.list(); this.say(conn, { t: 'who', you: p.id, players }); this.others(conn, { t: 'who', players, came: p.id });
  }
}
