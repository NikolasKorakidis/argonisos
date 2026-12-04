// What a module exports, read from its syntax tree (ESLint's parser) and never run: shared by the checks of the tests'
// in-page imports (check-snippets.mjs) and of the game's own (check-imports.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { Linter } from 'eslint';

const linter = new Linter(), cache = new Map(), trees = new Map();
// (the only way ESLint hands out its tree: a rule that keeps the Program node)
export function tree(code) {
  let ast = null;
  const msgs = linter.verify(code, { plugins: { t: { rules: { keep: { create: () => ({ Program: (n) => { ast = n; } }) } } } }, rules: { 't/keep': 'error' }, languageOptions: { ecmaVersion: 2024, sourceType: 'module' } });
  if (!ast) throw new Error(msgs[0]?.message || 'unparsable'); return ast;
}
// a file's tree, parsed once
export function treeOf(file) { if (!trees.has(file)) trees.set(file, tree(fs.readFileSync(file, 'utf8'))); return trees.get(file); }
// the names a declaration's pattern binds (const { a, b: [c] } = …)
export const names = (p, out) => { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') for (const q of p.properties) names(q.type === 'RestElement' ? q.argument : q.value, out); else if (p.type === 'ArrayPattern') for (const q of p.elements) names(q, out); else if (p.type === 'AssignmentPattern') names(p.left, out); else if (p.type === 'RestElement') names(p.argument, out); return out; };
export function exportsOf(file, seen = new Set()) {
  if (cache.has(file)) return cache.get(file); if (seen.has(file)) return new Set(); seen.add(file);
  const out = new Set(), ast = treeOf(file);
  for (const n of ast.body) {
    if (n.type === 'ExportDefaultDeclaration') out.add('default');
    else if (n.type === 'ExportAllDeclaration') { if (n.exported) out.add(n.exported.name); else for (const k of exportsOf(path.resolve(path.dirname(file), n.source.value), seen)) if (k !== 'default') out.add(k); }
    else if (n.type === 'ExportNamedDeclaration') {
      const d = n.declaration; if (d?.declarations) for (const v of d.declarations) for (const k of names(v.id, [])) out.add(k); else if (d?.id) out.add(d.id.name);
      for (const s of n.specifiers) out.add(s.exported.name ?? s.exported.value);
    }
  }
  cache.set(file, out); return out;
}
