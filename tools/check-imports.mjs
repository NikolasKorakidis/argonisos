// The game's own imports, without a browser (npm run check). The game has no build step, so a module that imports a name
// another no longer exports (a rename, a move) loads in no browser: the page stops at the import and the live site shows
// a black screen. ESLint (its recommended rules), Knip and Madge each pass such a mistake. Here every import in src/
// (static, re-exported, and a dynamic import() of a fixed path) must name a file that exists, and each name it takes
// must be one that file exports; 'three' is looked up through the import map, as the page does.
// And the world workers (terrain-worker.js and all it imports, pool.js) must stay free of three.js and the DOM: a worker
// has neither, and one that reached for them failed only when it ran.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { treeOf, exportsOf } from './exports.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src');
const MAP = { three: path.join(ROOT, 'vendor/three/three.module.js') };   // (index.html's import map)
const WORKERS = ['src/world/terrain-worker.js'];
// what a worker hasn't (named as a plain name, not as a property or through globalThis, which is how code that may run in
// either reaches the address or storage: render/quality.js)
const DOM = new Set(['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage', 'sessionStorage', 'Image', 'HTMLElement', 'HTMLCanvasElement', 'HTMLImageElement', 'AudioContext', 'Audio', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'getComputedStyle', 'alert']);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const rel = (f) => path.relative(ROOT, f);
const resolve = (from, spec) => MAP[spec] ?? (spec.startsWith('.') ? path.resolve(path.dirname(from), spec) : spec.startsWith('/') ? path.join(ROOT, spec) : null);
// every node of a tree, with its parent (ESLint's tree from the Linter has none)
function visit(n, f, parent = null, key = null) {
  if (!n || typeof n.type !== 'string') return; f(n, parent, key);
  for (const k in n) { if (k === 'parent' || k === 'loc' || k === 'range') continue; const v = n[k]; if (Array.isArray(v)) for (const c of v) visit(c, f, n, k); else if (v && typeof v.type === 'string') visit(v, f, n, k); }
}
// a module's imports: [{ spec, names, line }] (names null for a whole-module import or a dynamic one)
function importsOf(file) {
  const out = [], ast = treeOf(file);
  visit(ast, (n) => {
    if ((n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration' || (n.type === 'ExportNamedDeclaration' && n.source)) && typeof n.source.value === 'string') {
      const names = [];
      for (const s of n.specifiers || []) { if (s.type === 'ImportSpecifier') names.push(s.imported.name ?? s.imported.value); else if (s.type === 'ImportDefaultSpecifier') names.push('default'); else if (s.type === 'ExportSpecifier') names.push(s.local.name ?? s.local.value); }
      out.push({ spec: n.source.value, names, line: n.loc?.start.line, dynamic: false });
    } else if (n.type === 'ImportExpression' && n.source.type === 'Literal' && typeof n.source.value === 'string') out.push({ spec: n.source.value, names: [], line: n.loc?.start.line, dynamic: true });
  });
  return out;
}

const bad = [], files = walk(SRC); let n = 0;
for (const f of files) {
  let list; try { list = importsOf(f); } catch (e) { bad.push(`${rel(f)}: can't be parsed (${e.message})`); continue; }
  for (const { spec, names, line } of list) {
    const t = resolve(f, spec); if (!t) continue; n++;
    if (!fs.existsSync(t)) { bad.push(`${rel(f)}:${line} imports ${spec}, which doesn't exist`); continue; }
    if (!names.length) continue; const ex = exportsOf(t);
    for (const k of names) if (!ex.has(k)) bad.push(`${rel(f)}:${line} imports ${k} from ${spec}, which exports no such name`);
  }
}
// the workers' whole import graph (dynamic imports included)
for (const w of WORKERS) {
  const seen = new Map([[path.join(ROOT, w), null]]), todo = [path.join(ROOT, w)];
  const chain = (f) => { const c = []; for (let x = f; x; x = seen.get(x)) c.unshift(rel(x)); return c.join(' → '); };
  while (todo.length) {
    const f = todo.shift();
    if (f.startsWith(path.join(ROOT, 'vendor/three'))) { bad.push(`the worker reaches three.js: ${chain(f)}`); continue; }
    if (!fs.existsSync(f)) continue;
    let told = false;   // (one word a file)
    visit(treeOf(f), (nd, parent, key) => {
      if (told || nd.type !== 'Identifier' || !DOM.has(nd.name)) return;
      if (parent && ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed) || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition')) return;   // (a property's name, not the global)
      bad.push(`the worker reaches the DOM (${nd.name}, line ${nd.loc?.start.line}): ${chain(f)}`); told = true;
    });
    for (const { spec } of importsOf(f)) { const t = resolve(f, spec); if (t && !seen.has(t)) { seen.set(t, f); todo.push(t); } }
  }
}
if (bad.length) { console.error('Imports the browser would refuse:\n  ' + [...new Set(bad)].join('\n  ')); process.exit(1); }
console.log(`imports: ${n} in ${files.length} files, every file there and every name exported; the worker free of three.js and the DOM`);
