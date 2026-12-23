// The rooms on the live site: a Cloudflare Worker, one Durable Object to a room, so a room is one place in the world that all
// its players' lines go to, wherever they are (server/room.js is the room itself; docs/plans/coop.md how to put it up).
//   wss://…/room/ABC234 into a room, https://…/room/ABC234 a look into it.
// Its keys and values are kept in the object's own SQLite, written together every few seconds rather than at each change, to
// stay well inside what is free; a room nobody has come back to for KEEP days is let go.
import { Room, ROOM, goodCode } from './room.js';

const KEEP = 180, WRITE = 8000, DAY = 86400000;
// Who may open a line: the live site, and a page served on one's own computer. Anyone else's page is refused
const SITES = /^https:\/\/([\w-]+\.github\.io|([\w-]+\.)?argonisos\.\w+)$|^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });

export default {
  async fetch(req, env) {
    const m = /^\/room\/([A-Za-z0-9]{6})\/?$/.exec(new URL(req.url).pathname), code = m?.[1].toUpperCase();
    if (!goodCode(code)) return m ? json({ ok: false, why: 'none', players: [] }) : new Response('The rooms of Argonisos', { status: m === null ? 404 : 200 });
    const from = req.headers.get('origin'); if (req.headers.get('upgrade') && !(from && SITES.test(from))) return new Response('Not from here', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
  },
};

export class RoomObject {
  constructor(state) {
    this.state = state; this.sql = state.storage.sql; this.dirty = new Map(); this.room = null;
    state.blockConcurrencyWhile(async () => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID'); const data = new Map(); for (const r of this.sql.exec('SELECT k, v FROM kv')) data.set(r.k, JSON.parse(r.v));
      this.room = new Room({ data, max: ROOM.max, keep: (k, v) => { this.dirty.set(k, v); this.soon(); } });
    });
  }
  soon() { if (this.timer) return; this.timer = setTimeout(() => { this.timer = null; this.write(); }, WRITE); }
  write() {
    clearTimeout(this.timer); this.timer = null; if (!this.dirty.size) return; const list = [...this.dirty]; this.dirty.clear();
    this.state.storage.transactionSync(() => { for (const [k, v] of list) if (v === undefined) this.sql.exec('DELETE FROM kv WHERE k = ?', k); else this.sql.exec('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', k, JSON.stringify(v)); });
    this.state.storage.setAlarm(Date.now() + KEEP * DAY);
  }
  async alarm() { if (this.room.on.size) { await this.state.storage.setAlarm(Date.now() + KEEP * DAY); return; } await this.state.storage.deleteAll(); this.dirty.clear(); this.room = new Room({ keep: this.room.keep }); this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID'); }
  async fetch(req) {
    if (req.headers.get('upgrade') !== 'websocket') return json(this.room.peek());
    const [client, server] = Object.values(new WebSocketPair()); server.accept();
    const conn = { send: (s) => server.send(s), close: (code, why) => { try { server.close(code, why); } catch { /* closed already */ } } }, gone = () => { this.room.closed(conn); if (!this.room.on.size) this.write(); };
    this.room.open(conn); server.addEventListener('message', (e) => this.room.message(conn, e.data)); server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}
