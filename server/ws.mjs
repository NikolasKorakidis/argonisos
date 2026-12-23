// A WebSocket server in a page of code, for the dev server and the tests (the live rooms run on Cloudflare, which has its
// own): the handshake, text messages in one frame or several, pings and the close. Nothing else is needed, so the project
// needs no package for it.
import { createHash } from 'node:crypto';
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', MOST = 2e6;
const frame = (op, body) => { const n = body.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]); return Buffer.concat([h, body]); };
// (on: { text(string), close() }.) Returns { send(string), close(code, why) }, or null for a request that isn't one
export function accept(req, socket, on) {
  const key = req.headers['sec-websocket-key']; if (!key || !/websocket/i.test(req.headers.upgrade || '')) { socket.destroy(); return null; }
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + GUID).digest('base64')}\r\n\r\n`); socket.setNoDelay(true);
  let buf = Buffer.alloc(0), parts = [], size = 0, over = false;
  const end = () => { if (over) return; over = true; clearInterval(beat); on.close(); socket.destroy(); };
  const me = { send: (s) => { if (!over) socket.write(frame(1, Buffer.from(s))); }, close: (code = 1000, why = '') => { if (over) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); socket.write(frame(8, Buffer.concat([b, Buffer.from(why)])), () => end()); } };
  let alive = true; const beat = setInterval(() => { if (!alive) { end(); return; } alive = false; socket.write(frame(9, Buffer.alloc(0))); }, 15000); beat.unref?.();
  socket.on('data', (d) => {
    alive = true; buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 2 && !over) {
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let n = buf[1] & 127, i = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); i = 10; }
      if (!masked || n + size > MOST) { end(); return; } if (buf.length < i + 4 + n) return;
      const mask = buf.subarray(i, i + 4), body = Buffer.from(buf.subarray(i + 4, i + 4 + n)); for (let k = 0; k < n; k++) body[k] ^= mask[k & 3]; buf = buf.subarray(i + 4 + n);
      if (op === 8) { end(); return; } if (op === 9) { socket.write(frame(10, body)); continue; } if (op === 10) continue;
      parts.push(body); size += n; if (fin) { const s = Buffer.concat(parts).toString('utf8'); parts = []; size = 0; on.text(s); }
    }
  });
  socket.on('close', end); socket.on('error', end); return me;
}
