// A plain static server for the tests: the dev server's live reload would restart the game mid-test whenever a file
// changes (including the reports the tests write), so tests serve the project themselves on a free port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rooms } from '../../server/local.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

// (never served, compared lower-cased because the Mac's disk ignores case: the private design docs and the git histories)
const PRIVATE = new Set(['concept', '.git', '.assets-git']);
export function serve() {
  const R = rooms();   // (the rooms for playing together, forgotten with the run: tests/suites/coop*.mjs)
  const server = http.createServer((req, res) => {
    if (R.http(req, res)) return;
    let file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT) || PRIVATE.has(path.relative(ROOT, file).split(path.sep)[0].toLowerCase())) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  server.on('upgrade', R.upgrade);
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, rooms: R.open, close: () => server.close() })));
}
