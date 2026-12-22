// What each part of the picture costs the graphics card (Shift+F4, with the performance overlay open): everything is
// drawn as it is, then without one part, then everything again, and so on through the list, each timed for a moment
// while the player stands still. What a part costs is what the card saves without it against the whole picture just
// before and just after (a card's speed wanders, with its heat and whatever else it is doing: against one whole picture at
// the start the same part came out costing twice as much or less than nothing), by the middle frame of each moment. The
// table goes into the report F4 copies.
// Our own machines say little about another's card (19 Dec: an RTX 5080 on Windows at 32 frames a second where a laptop
// made 50), so the player's own measures itself. Nothing here runs, or costs anything, until it is asked for.
// What is left out is hidden only while the frame is drawn and put back at once after, so the game never sees it gone;
// lights are never hidden (their number is built into every shader), nor is anything that holds one.
import { ShaderPass } from '../../vendor/three/jsm/postprocessing/ShaderPass.js';
import { CopyShader } from '../../vendor/three/jsm/shaders/CopyShader.js';
import { scene, composer, renderer, atmosphere, bloom, GPU, GFX, ADAPT, setScale, setSamples } from '../render/core.js';

export const COST = { on: false, table: null };
const SETTLE = 0.4, TIME = 0.7, kinds = new Map();   // (seconds: to settle after a change, and timed)
const kind = (o) => { const n = o.name; return n === 'vegetation' ? 'trees' : n === 'terrain' ? 'ground' : n === 'grass' ? 'grass' : /^(sea|river|fall)/.test(n) ? 'water' : n === 'sky' ? 'sky' : 'rest'; };
const lit = (o) => { let l = false; o.traverse((q) => { l ||= q.isLight; }); return l; };
const hide = (k) => ({ before() { this.was = scene.children.filter((o) => { if (!kinds.has(o)) kinds.set(o, lit(o) ? 'lit' : kind(o)); return o.visible && kinds.get(o) === k; }); for (const o of this.was) o.visible = false; }, after() { for (const o of this.was) o.visible = true; } });
const without = (pass) => ({ before() { this.was = pass.enabled; pass.enabled = false; }, after() { pass.enabled = this.was; } });
// (the atmosphere's pass hands the picture from the scene's buffer to the next: left out, what comes after it was drawn into
// the scene's own many-sampled buffer, and the whole game ran a fifth slower from then on. A plain copy stands in for it)
let copy = null; const plain = (pass) => ({ before() { copy ||= new ShaderPass(CopyShader); this.at = composer.passes.indexOf(pass); composer.passes[this.at] = copy; }, after() { composer.passes[this.at] = pass; } });
const WHOLE = ['everything', {}], PARTS = [
  ['at half the resolution', { start() { this.k = ADAPT.k; ADAPT.k *= 0.5; setScale(); }, stop() { ADAPT.k = this.k; setScale(); } }],
  ['no smoothed edges (MSAA)', { start() { this.n = GFX.samples; setSamples(0); }, stop() { setSamples(this.n); } }],
  ['shadows not redrawn', { before() { this.was = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; }, after() { renderer.shadowMap.autoUpdate = this.was; } }],
  ['no mist, shafts or shade (atmosphere)', plain(atmosphere)], ['no bloom', without(bloom)],
  ['no trees', hide('trees')], ['no grass', hide('grass')], ['no ground', hide('ground')], ['no water', hide('water')], ['no sky', hide('sky')], ['no buildings, places or creatures', hide('rest')],
], STEPS = [WHOLE, ...PARTS.flatMap((p) => [p, WHOLE])];
let i = -1, t = 0, frames = [], timing = false, done = null, rows = [];

const mid = (a) => [...a].sort((p, q) => p - q)[a.length >> 1], drew = (r) => `${r.calls} draws, ${(r.tris / 1e6).toFixed(2)}M triangles`;

// (begins; finished gets the table's text, or null if it was broken off)
export function timeCard(finished) { if (COST.on) return; COST.on = true; done = finished; rows = []; kinds.clear(); ADAPT.on = false; next(); }
function next() { STEPS[i]?.[1].stop?.(); i++; t = 0; timing = false; if (i < STEPS.length) STEPS[i][1].start?.(); else finish(); }
function finish() {
  const ok = rows.length === STEPS.length; i = -1; COST.on = false; ADAPT.on = true;
  // (what everything draws: the middle of all its goes, since the first may come while the last trees are still coming in)
  GPU.log = null; if (ok) { const all0 = rows.filter((r) => r.name === 'everything'), whole = all0.map((r) => r.ms), usual = [...all0].sort((p, q) => p.tris - q.tris)[all0.length >> 1]; COST.table = [`what each part costs the card (${GPU.ok ? 'its own time' : 'by the frame: it can\'t be timed here'}, ms a frame):`, `  everything: ${mid(whole).toFixed(1)} (from ${Math.min(...whole).toFixed(1)} to ${Math.max(...whole).toFixed(1)}) · ${drew(usual)}`, ...PARTS.map(([name], k) => { const r = rows[k * 2 + 1], all = (rows[k * 2].ms + rows[k * 2 + 2].ms) / 2; return `  ${name}: ${r.ms.toFixed(1)} (saves ${(all - r.ms).toFixed(1)} of ${all.toFixed(1)}) · ${drew(r)}`; })].join('\n'); }
  done?.(ok ? COST.table : null); done = null;
}
export function stopCard() { if (!COST.on) return; STEPS[i][1].stop?.(); i = STEPS.length; finish(); }
// either side of a frame's drawing, main.js
export function costBefore() { if (COST.on) STEPS[i][1].before?.(); }
export function costAfter(dt) {
  if (!COST.on) return; STEPS[i][1].after?.(); t += dt;
  if (!timing) { if (t >= SETTLE) { timing = true; t = 0; frames = []; GPU.log = []; } return; }
  frames.push(dt * 1000); if (t < TIME || (GPU.ok && GPU.log.length < 8 && t < 5)) return;
  const r = renderer.info.render; rows.push({ name: STEPS[i][0], ms: mid(GPU.log.length ? GPU.log : frames), calls: r.calls, tris: r.triangles }); next();
}
