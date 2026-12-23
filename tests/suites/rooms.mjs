// The rooms friends play in (server/room.js), without the game: over real WebSockets to the same server the game's tests
// use (server/local.mjs, server/ws.mjs). What one says the others hear, what is kept is kept, one of two who reach for the
// same thing gets it, and nobody is let in who shouldn't be.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { serve } from '../lib/server.mjs';
import { rooms } from '../../server/local.mjs';
import { Room, goodName, goodCode } from '../../server/room.js';

const pid = (n) => `player${String(n).padStart(6, '0')}`;
class Friend {
  constructor(base, code, n, over = {}) {
    this.got = []; this.over = false; this.ws = new WebSocket(base.replace('http', 'ws') + '/room/' + code);
    this.ws.onmessage = (e) => { this.got.push(JSON.parse(e.data)); for (const f of [...(this.on || [])]) f(); }; this.ws.onclose = () => { this.over = true; for (const f of [...(this.on || [])]) f(); };
    this.open = new Promise((ok) => { this.ws.onopen = () => { this.say({ t: 'hi', v: 1, layout: 15, pid: pid(n), name: 'Friend ' + n, look: { body: 'man' }, ...over }); ok(); }; });
  }
  say(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  has(f, ms = 3000) { return new Promise((ok) => { const see = () => { const m = this.got.find(f); if (m) { (this.on ||= new Set()).delete(see); clearTimeout(t); ok(m); } }, t = setTimeout(() => { this.on?.delete(see); ok(null); }, ms); (this.on ||= new Set()).add(see); see(); }); }
  async in() { await this.open; await this.has((m) => m.t === 'kv' && !m.more); this.say({ t: 'enter' }); return this.has((m) => m.t === 'who' && m.you); }
  close() { this.ws.close(); }
}
const still = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  name: 'Rooms', node: true,
  async run(t) {
    const s = await serve(), look = async (c) => (await fetch(`${s.url}/room/${c}`)).json();
    t.check('a code has no letters that read as others', goodCode('ABC234') && !goodCode('ABC2O4') && !goodCode('ABC21') && !goodCode('abc234'), 'goodCode');
    t.check('a name can carry no tags, and is never empty', goodName('<b>Νίκος</b>') === 'bΝίκοςb' && goodName('  ') === 'Traveller' && goodName('x'.repeat(40)).length === 16, goodName('<b>Νίκος</b>'));
    t.check('an empty room is nobody\'s', (await look('ABC234')).why === 'none', 'peek');
    const no = new Friend(s.url, 'ABC234', 9); t.check('and can\'t be joined', (await no.has((m) => m.t === 'no'))?.why === 'none', JSON.stringify(no.got));
    // one makes it, in parts
    const a = new Friend(s.url, 'ABC234', 1, { make: true }); await a.open; await a.has((m) => m.t === 'in');
    const world = Array.from({ length: 1500 }, (_, i) => [`t/${i},0,1`, 1]); for (let i = 0; i < world.length; i += 400) a.say({ t: 'up', e: world.slice(i, i + 400) });
    const early = new Friend(s.url, 'ABC234', 8); t.check('not before it is all there', (await early.has((m) => m.t === 'no'))?.why === 'none', JSON.stringify(early.got));
    a.say({ t: 'up', e: [['w/time', { day: 4, time: 0.3 }]] }); a.say({ t: 'ready' }); const wa = await a.has((m) => m.t === 'who' && m.you); t.check('the one who made it is the first in it', wa?.players.length === 1 && wa.players[0].slot === 0, JSON.stringify(wa));
    const p = await look('ABC234'); t.check('looking in tells who is there and what day it is', p.ok && p.day === 4 && p.players[0].name === 'Friend 1' && !('pid' in p.players[0]), JSON.stringify(p));
    // a second comes in: the whole world, then what changes
    const b = new Friend(s.url, 'ABC234', 2); await b.open; await b.has((m) => m.t === 'kv' && !m.more); const n = b.got.filter((m) => m.t === 'kv').reduce((q, m) => q + m.e.length, 0);
    t.check('a friend is given the whole world', n === 1502, `${n} of 1502 (the trees, the hour and the room's own card)`);
    t.check('and watches before they are in', !a.got.some((m) => m.came), 'came early'); a.say({ t: 'k', e: [['b/x1', { id: 'wall' }]] }); t.check('hearing what changes meanwhile', !!(await b.has((m) => m.t === 'k' && m.e[0][0] === 'b/x1')), 'nothing heard');
    b.say({ t: 'k', e: [['b/evil', 1]] }); b.say({ t: 'enter' }); const wb = await b.has((m) => m.t === 'who' && m.you); t.check('then they are a player, next in line', wb?.players.length === 2 && wb.players[1].slot === 1 && !!(await a.has((m) => m.came === wb.you)), JSON.stringify(wb));
    t.check('a watcher changes nothing', !s.rooms.open.get('ABC234').data.has('b/evil'), 'the watcher wrote');
    a.say({ t: 's', p: [1, 2, 3] }); const st = await b.has((m) => m.t === 's'); t.check('how one stands reaches the other, signed', st?.i === wa.you && st.p[2] === 3, JSON.stringify(st));
    b.say({ t: 'e', n: 'wave', to: wa.you }); t.check('a word to one is heard', !!(await a.has((m) => m.t === 'e' && m.n === 'wave' && m.i === wb.you)), 'unheard');
    // the same sword, two hands
    a.say({ t: 'k', e: [['d/1', { item: 'sword' }]] }); await b.has((m) => m.t === 'k' && m.e[0][0] === 'd/1'); a.say({ t: 'take', r: 1, k: 'd/1' }); b.say({ t: 'take', r: 1, k: 'd/1' });
    const ra = await a.has((m) => m.t === 're'), rb = await b.has((m) => m.t === 're'); t.check('of two who reach for one thing, one gets it', !!ra && !!rb && ra.ok !== rb.ok, JSON.stringify([ra, rb]));
    a.say({ t: 'add', r: 2, k: 'l/1', v: 1 }); b.say({ t: 'add', r: 2, k: 'l/1', v: 2 }); const xa = await a.has((m) => m.t === 're' && m.r === 2), xb = await b.has((m) => m.t === 're' && m.r === 2); t.check('and of two who would make it, one does', xa && xb && xa.ok !== xb.ok, JSON.stringify([xa, xb]));
    // who may not
    const old = new Friend(s.url, 'ABC234', 3, { layout: 14 }), later = new Friend(s.url, 'ABC234', 3, { layout: 16 }), proto = new Friend(s.url, 'ABC234', 3, { v: 0 }), odd = new Friend(s.url, 'ABC234', 3, { pid: '../x' });
    const why = await Promise.all([old, later, proto, odd].map(async (f) => (await f.has((m) => m.t === 'no'))?.why)); t.check('another version of the island, or a strange card, is turned away', why.join() === 'old,older,old,odd', why.join());
    const c = new Friend(s.url, 'ABC234', 3), d = new Friend(s.url, 'ABC234', 4); await c.in(); await d.in(); const e = new Friend(s.url, 'ABC234', 5); t.check('four, and no fifth', (await e.has((m) => m.t === 'no'))?.why === 'full' && (await look('ABC234')).why === 'full', JSON.stringify(e.got.slice(-1)));
    const b2 = new Friend(s.url, 'ABC234', 2); const w2 = await b2.in(); t.check('the same player again takes their own place', w2?.players.length === 4 && w2.players.find((q) => q.id === w2.you).slot === 1 && (await b.has((m) => m.t === 'no'))?.why === 'twice', JSON.stringify(w2));
    d.close(); t.check('one who goes is said to have gone', !!(await a.has((m) => m.left)), 'nothing said');
    c.say('not json'); t.check('nonsense ends the line it came on', (await c.has((m) => m.t === 'no'))?.why === 'odd', 'still on'); await still(50); t.check('and nobody else\'s', !a.over && !b2.over, 'more than one closed');
    for (let i = 0; i < 1200; i++) b2.say({ t: 'pi', x: i }); t.check('a flood is cut off', (await b2.has((m) => m.t === 'no'))?.why === 'fast', 'let through');
    for (const f of [a, b, b2, c, d]) f.close(); await still(80);
    const back = new Friend(s.url, 'ABC234', 2); const wk = await back.in(); t.check('the world stays when everyone has gone', wk?.players.length === 1 && back.got.filter((m) => m.t === 'kv').reduce((q, m) => q + m.e.length, 0) >= 1502, 'lost'); back.close(); s.close();
    // kept on disk between runs of the dev server
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-')); fs.writeFileSync(path.join(dir, 'KEEP22.json'), JSON.stringify([['meta', { v: 1, layout: 15 }], ['w/time', { day: 9, time: 0 }]]));
    const R = rooms({ dir }), h = http.createServer((q, r) => { R.http(q, r); }); h.on('upgrade', R.upgrade); await new Promise((ok) => h.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${h.address().port}`;
    t.check('a room kept on disk opens again', (await (await fetch(url + '/room/KEEP22')).json()).day === 9, 'gone'); const k = new Friend(url, 'KEEP22', 1); await k.in(); k.say({ t: 'k', e: [['b/2', 1]] });
    let kept = false; for (let i = 0; i < 40 && !kept; i++) { await still(100); kept = fs.readFileSync(path.join(dir, 'KEEP22.json'), 'utf8').includes('b/2'); } t.check('and what changes in it is written down', kept, 'not in the file'); k.close(); h.close(); fs.rmSync(dir, { recursive: true });
    // the store's own limits
    const r = new Room(); t.check('nothing too big is kept', !r.set('a', 'x'.repeat(130000)) && !r.set('k'.repeat(200), 1) && r.set('a', 1) && r.size > 0 && r.set('a') && r.size === 0, String(r.size));
  },
};
