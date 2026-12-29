// Dev server: serves the game and reloads open pages whenever a file in the project changes.
// No dependencies. Run with `npm run dev` (or `node tools/dev-server.mjs`), then open http://localhost:8000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { rooms } from '../server/local.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // (the project, one up from tools/)
const PORT = Number(process.env.PORT) || 8000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.fbx': 'application/octet-stream', '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
};
// injected into every HTML page: reload when the server says something changed, reconnect if the server restarts
const CLIENT = `<script>(() => { let up = false; const c = () => { const es = new EventSource('/__reload');
  es.onopen = () => { if (up) location.reload(); up = true; };
  es.onmessage = () => location.reload();
  es.onerror = () => { es.close(); setTimeout(c, 1000); }; }; c(); })();</script>`;

// Never served: the private design docs and the git histories (the licensed packs' backup among them). Compared lower-cased,
// since the Mac's disk ignores case and /Concept/ would otherwise walk straight past a plain prefix test
const PRIVATE = new Set(['concept', '.git', '.assets-git', '.rooms']);
// Playing together: the rooms, on this same port (server/room.js), kept between runs in .rooms/ (never in git)
const ROOMS = rooms({ dir: path.join(ROOT, '.rooms') });
const clients = new Set();
const server = http.createServer((req, res) => {
  if (ROOMS.http(req, res)) return;
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n'); clients.add(res); req.on('close', () => clients.delete(res));
    return;
  }
  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!file.startsWith(ROOT) || PRIVATE.has(path.relative(ROOT, file).split(path.sep)[0].toLowerCase())) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    // (a folder asked for without its slash, /dev, is sent on to /dev/, as any web server does: served as it was, the page's
    // own links, anims.html and the like, went looking at the root and came back "Not found")
    if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: url.pathname + '/' + url.search }).end(); return; }
    file = path.join(file, 'index.html');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html') { const s = data.toString(); data = s.includes('</body>') ? s.replace('</body>', CLIENT + '</body>') : s + CLIENT; }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
server.on('upgrade', ROOMS.upgrade);

// editors and scripts often write a file in several steps: wait for things to settle, then reload once
let timer = null;
fs.watch(ROOT, { recursive: true }, (_, name) => {
  if (!name || /(^|[\\/])(\.git|\.rooms|\.claude|node_modules|tests[\\/]reports)([\\/]|$)|\.DS_Store$|~$|\.swp$/.test(name)) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(`${new Date().toLocaleTimeString()}  changed ${name}, reloading ${clients.size} page(s)`);
    for (const c of clients) c.write('data: reload\n\n');
  }, 200);
});

// (open to the local network, so the game can be tried from another computer or a phone at home; the private files stay
// refused above whatever the case. npm run dev:local keeps it to this machine, e.g. on a network you don't trust)
const HOST = process.argv.includes('--local') ? '127.0.0.1' : process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`Argonisos dev server: http://localhost:${PORT}  (pages reload when files change)`);
  // (and where other machines on the network find it)
  if (HOST !== '127.0.0.1') for (const list of Object.values(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`  on your network: http://${a.address}:${PORT}`);
});
