// The line to a room (server/room.js says what goes over it): one WebSocket, kept up. Dropped, it is opened again by itself,
// sooner at first and then less often, and the room's own copy of the world comes down anew. Nothing here knows the game.
//
// Where the rooms are: beside the game itself on this computer or the local network (the dev server and the tests' answer
// /room/…); for the live site, the address of the Cloudflare worker (server/wrangler.toml; docs/plans/coop.md); left
// empty, playing together says it isn't open yet. ?rooms=wss://… tries another, on this computer only.
const LIVE = 'wss://argonisos-rooms.korakidisn.workers.dev';
const here = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/.test(location.hostname);
const asked = here && new URLSearchParams(location.search).get('rooms');
export const ROOMS = asked || (here ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}` : LIVE);
// The letters of a code: no I, O, 0 or 1, which read out over the phone are one another
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => LETTERS[b % LETTERS.length]).join('');
export const codeOf = (s) => { const c = String(s || '').toUpperCase().replace(/^.*[?&]ROOM=/, '').replace(/[^A-Z0-9]/g, '').slice(0, 6); return c.length === 6 && [...c].every((l) => LETTERS.includes(l)) ? c : null; };

const BACK = [0.5, 1, 2, 4, 8, 15], QUIET = 12000;   // (seconds before each new try; and how long with nothing heard before the line is taken for dead, ms)
export class Line {
  // on: { up(first), all(entries) the room's world, whole, keys(entries, from) changes to it, who(message), state(message), event(message), down(keys whose change may never have got there), refused(why) }
  constructor(code, hello, on) {
    this.code = code; this.hello = hello; this.on = on; this.ws = null; this.up = false; this.over = false; this.tries = 0; this.ups = 0; this.waits = new Map(); this.flying = new Map(); this.n = 1; this.r = 1; this.id = 0; this.ping = 0; this.skew = 0; this.sent = 0; this.got = 0;
  }
  open() {
    if (this.over) return; let ws; try { ws = new WebSocket(`${ROOMS}/room/${this.code}`); } catch { this.over = true; this.on.refused('away'); return; }
    this.ws = ws; this.heard = performance.now(); let world = [];
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'hi', ...this.hello(this.ups === 0) })); };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return; this.heard = performance.now(); this.got += e.data.length; let m; try { m = JSON.parse(e.data); } catch { return; }
      switch (m.t) {
        case 's': this.on.state(m); break;
        case 'k': this.on.keys(m.e, m.i); break;
        case 'e': this.on.event(m); break;
        case 'ak': for (const [k, n] of this.flying) if (n <= m.n) this.flying.delete(k); break;
        case 're': { const f = this.waits.get(m.r); this.waits.delete(m.r); f?.(m.ok); break; }
        case 'po': { const rtt = performance.now() - m.x; this.ping = this.ping ? this.ping * 0.7 + rtt * 0.3 : rtt; this.skew = m.now + rtt / 2 - Date.now(); break; }
        case 'who': if (m.you) this.id = m.you; this.on.who(m); break;
        case 'in': this.up = true; this.tries = 0; this.max = m.max; this.on.up(this.ups++ === 0, m); break;
        case 'kv': world.push(...m.e); if (!m.more) { const w = world; world = []; this.on.all(w); } break;
        case 'no': this.over = m.why !== 'fast'; if (this.over) this.on.refused(m.why); break;
        default: break;
      }
    };
    ws.onclose = () => { if (ws === this.ws) this.fell(); }; ws.onerror = () => {};
  }
  fell() {
    const was = this.up; this.up = false; this.ws = null; for (const f of this.waits.values()) f(false); this.waits.clear(); if (this.over) return;
    if (was) { this.on.down([...this.flying.keys()]); this.flying.clear(); } else if (this.ups === 0 && this.tries >= 2) { this.over = true; this.on.refused('away'); return; }   // (never yet up: a few tries, and then it is said)
    this.timer = setTimeout(() => this.open(), BACK[Math.min(this.tries++, BACK.length - 1)] * 1000);
  }
  close() { this.over = true; clearTimeout(this.timer); for (const f of this.waits.values()) f(false); this.waits.clear(); const ws = this.ws; this.ws = null; this.up = false; ws?.close(); }
  send(m) { if (!this.up || this.ws?.readyState !== 1) return false; const s = JSON.stringify(m); this.sent += s.length; this.ws.send(s); return true; }
  // a change to the world: set (last word wins; flying: the keys whose change is still on its way), or asked for first (add, take: true if it was yours to do)
  set(e) { if (!e.length) return true; const n = this.n++; if (!this.send({ t: 'k', n, e })) return false; for (const [k] of e) this.flying.set(k, n); return true; }
  ask(t, k, v) { return new Promise((res) => { const r = this.r++; this.waits.set(r, res); if (!this.send({ t, r, k, v })) { this.waits.delete(r); res(false); } }); }
  add(k, v) { return this.ask('add', k, v); }
  take(k) { return this.ask('take', k); }
  tell(n, d, to) { return this.send({ t: 'e', n, d, ...(to ? { to } : {}) }); }
  beat() { if (this.up) { this.send({ t: 'pi', x: performance.now() }); if (performance.now() - this.heard > QUIET) { const ws = this.ws; this.fell(); ws?.close(); } } }
}
// A look into a room without going in: { ok, why, day, players: [{ name, slot }] }
export async function lookIn(code) {
  if (!ROOMS) return { ok: false, why: 'closed', players: [] };
  try { const r = await fetch(`${ROOMS.replace(/^ws/, 'http')}/room/${code}`, { signal: AbortSignal.timeout?.(6000) }); return await r.json(); } catch { return { ok: false, why: 'away', players: [] }; }
}
