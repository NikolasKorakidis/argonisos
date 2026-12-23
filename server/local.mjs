// The rooms on this computer, for the dev server and the tests: ws://…/room/ABC234, and GET /room/ABC234 to look in without
// joining. dir: a folder to keep them in between runs (one JSON file each), or nothing to forget them.
import fs from 'node:fs';
import path from 'node:path';
import { Room, goodCode } from './room.js';
import { accept } from './ws.mjs';
export function rooms({ dir = null, max } = {}) {
  const open = new Map(), file = (code) => path.join(dir, code + '.json');
  const room = (code) => {
    if (open.has(code)) return open.get(code);
    let data = new Map(); if (dir) try { data = new Map(JSON.parse(fs.readFileSync(file(code), 'utf8'))); } catch { /* none yet */ }
    let timer = null; const write = () => { timer = null; if (!r.made) return; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(code), JSON.stringify([...r.data])); } catch (e) { console.warn('room', code, 'could not be kept:', e.message); } };
    const r = new Room({ data, max, keep: () => { if (dir && !timer) { timer = setTimeout(write, 2000); timer.unref?.(); } } }); open.set(code, r); return r;
  };
  const codeOf = (url) => { const m = /^\/room\/([A-Za-z0-9]{6})(?:[/?]|$)/.exec(url || ''); const c = m?.[1].toUpperCase(); return goodCode(c) ? c : null; };
  return {
    open, make: room,   // (the rooms there are, by code; and one of this code, made if it isn't there: for the tests)
    // (true when it was a room's and is answered)
    http(req, res) { if (!req.url.startsWith('/room/')) return false; const c = codeOf(req.url); res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(c ? room(c).peek() : { ok: false, why: 'none', players: [] })); return true; },
    upgrade(req, socket) { const c = codeOf(req.url); if (!c) { socket.destroy(); return; } const r = room(c); const conn = accept(req, socket, { text: (s) => r.message(conn, s), close: () => r.closed(conn) }); if (conn) r.open(conn); },
  };
}
