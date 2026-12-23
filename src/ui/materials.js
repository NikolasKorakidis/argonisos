// What the menus are made of: dark wood, fired clay, worn marble and the bronze frame round a panel, each painted once, as
// the page loads, into a small tile the stylesheet lays down (ui.css: --wood, --clay-tile, --marble, --frame). Pictures
// and not SVG filters or gradients in the stylesheet, since those are worked out again each time anything over them is
// drawn: a tile is only copied. Until they are painted, or if they never are, the stylesheet's plain colours stand in.
import { clamp, seeded } from '../util/math.js';

// Noise that tiles, px by py cells across the tile, so that it can be drawn out along one way as grain is: 0 to 1
function grain(w, h, px, py, octaves, seed) {
  const f = new Float32Array(w * h), rnd = seeded(seed), T = Array.from({ length: 1024 }, rnd), at = (x, y) => T[(x * 57 + y * 131 + x * y * 7) & 1023];
  let a = 0.5, sum = 0;
  for (let o = 0; o < octaves; o++, a *= 0.5, px *= 2, py *= 2) {
    sum += a;
    for (let y = 0; y < h; y++) {
      const v = (y / h) * py, yi = Math.floor(v), t = v - yi, ty = t * t * (3 - 2 * t), y0 = yi % py, y1 = (yi + 1) % py;
      for (let x = 0; x < w; x++) {
        const u = (x / w) * px, xi = Math.floor(u), s = u - xi, tx = s * s * (3 - 2 * s), x0 = xi % px, x1 = (xi + 1) % px;
        f[y * w + x] += a * ((at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty) + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty);
      }
    }
  }
  for (let i = 0; i < f.length; i++) f[i] /= sum;
  return f;
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// A tile from a rule giving each point's colour: rule(x, y, i) → [r, g, b]
function tile(w, h, rule) {
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const [r, gg, b] = rule(x, y, i); d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// Planks, four to the tile, the grain running along them, a dark seam between two and each a little lighter or darker
function wood() {
  const W = 512, H = 512, long = grain(W, H, 3, 48, 3, 11), fine = grain(W, H, 5, 180, 2, 23), cloud = grain(W, H, 3, 4, 3, 31), P = 128, tone = [0, 0.09, -0.05, 0.05];
  return tile(W, H, (x, y, i) => {
    const q = y % P, seam = Math.min(q, P - 1 - q), k = 0.34 + (long[i] - 0.5) * 0.75 + (fine[i] - 0.5) * 0.34 + (cloud[i] - 0.5) * 0.4 + tone[Math.floor(y / P)];
    const c = mix([25, 16, 11], [66, 43, 28], clamp(k, 0, 1));
    return seam < 1 ? mix(c, [12, 8, 5], 0.55) : seam < 3 && q < 4 ? mix(c, [98, 68, 44], 0.12) : c;   // (faint, since words lie over it)
  });
}
// Fired clay: warm, faintly turned on the wheel, darker where the fire caught it, and here and there a pore
function clay() {
  const W = 512, H = 256, cloud = grain(W, H, 5, 3, 4, 7), turn = grain(W, H, 2, 60, 2, 17), dust = grain(W, H, 200, 100, 1, 41), rnd = seeded(5);
  const c = tile(W, H, (x, y, i) => mix([156, 77, 38], [214, 131, 78], clamp(0.52 + (cloud[i] - 0.5) * 1.05 + (turn[i] - 0.5) * 0.3 + (dust[i] - 0.5) * 0.22, 0, 1)));
  const g = c.getContext('2d'); for (let n = 0; n < 150; n++) { g.fillStyle = `rgba(60,26,12,${0.12 + rnd() * 0.3})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd()); }
  return c;
}
// Worn marble, the warm white of old stone with a grey vein or two in it
function marble() {
  const W = 256, H = 256, cloud = grain(W, H, 3, 3, 4, 19), warp = grain(W, H, 4, 4, 3, 29);
  return tile(W, H, (x, y, i) => { const v = Math.abs(Math.sin(((x + y) / W) * Math.PI * 2 + (warp[i] - 0.5) * 9)); return mix(mix([246, 238, 221], [218, 203, 175], clamp((cloud[i] - 0.3) * 1.4, 0, 1)), [176, 160, 136], clamp(1 - v * 9, 0, 1) * 0.35); });
}
// The bronze frame, cut in nine by the stylesheet: a band all round, bevelled, and at each corner a plate held by a stud.
// (drawn at twice its size, S to a corner, so it stays sharp on a fine screen)
function frame() {
  const S = 88, N = S * 3, c = canvas(N, N), g = c.getContext('2d'), rnd = seeded(13), t = 14;
  const bar = (x, y, w, h) => {   // (one length of the band, lit from above: its top edge bright, its foot dark)
    const flat = w > h, gr = flat ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
    for (const [k, col] of [[0, '#1a0f08'], [0.14, '#1a0f08'], [0.16, '#d9a865'], [0.3, '#a8723a'], [0.7, '#7d4f26'], [0.84, '#54341a'], [0.86, '#120a06'], [1, '#120a06']]) gr.addColorStop(k, col);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  };
  bar(0, 0, N, t); bar(0, N - t, N, t); bar(0, 0, t, N); bar(N - t, 0, t, N);
  const plate = (sx, sy) => {
    g.save(); g.translate(sx > 0 ? 0 : N, sy > 0 ? 0 : N); g.scale(sx, sy);
    const shape = (o, r) => { g.beginPath(); g.moveTo(o, o); g.lineTo(62 - o, o); g.quadraticCurveTo(58 - o, 22, 40 - o * 0.6, 26 - o * 0.4); g.quadraticCurveTo(28 - o * 0.4, 28 - o * 0.4, 26 - o * 0.4, 40 - o * 0.6); g.quadraticCurveTo(22, 58 - o, o, 62 - o); g.closePath(); };
    g.fillStyle = '#120a06'; shape(0); g.fill();
    const gr = g.createLinearGradient(0, 0, 44, 44); if (sy > 0) { gr.addColorStop(0, '#d6a562'); gr.addColorStop(0.55, '#96622f'); gr.addColorStop(1, '#6b431f'); } else { gr.addColorStop(0, '#8a5829'); gr.addColorStop(0.6, '#a06a35'); gr.addColorStop(1, '#c08b4c'); }
    g.fillStyle = gr; shape(3); g.fill();
    g.strokeStyle = 'rgba(30,16,8,.55)'; g.lineWidth = 1.6; shape(8); g.stroke();   // (a line cut in along its edge)
    g.fillStyle = '#2a180c'; g.beginPath(); g.arc(17, 17, 6.6, 0, 7); g.fill(); g.fillStyle = '#c99655'; g.beginPath(); g.arc(17, 17, 5, 0, 7); g.fill(); g.fillStyle = '#f2d398'; g.beginPath(); g.arc(17 - 1.4 * sx, 17 - 1.6 * sy, 1.9, 0, 7); g.fill();
    g.restore();
  };
  plate(1, 1); plate(-1, 1); plate(1, -1); plate(-1, -1);
  // (wear: dark specks and a breath of green in the metal, nowhere else)
  g.globalCompositeOperation = 'source-atop'; for (let n = 0; n < 900; n++) { g.fillStyle = rnd() < 0.25 ? 'rgba(92,128,104,.22)' : rnd() < 0.5 ? 'rgba(20,10,4,.2)' : 'rgba(255,222,165,.14)'; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2.4, 1 + rnd() * 1.4); }
  return c;
}

export function paintMaterials() {
  const root = document.documentElement.style;
  for (const [name, make] of [['--wood', wood], ['--clay-tile', clay], ['--marble', marble], ['--frame', frame]]) make().toBlob((b) => { if (b) root.setProperty(name, `url(${URL.createObjectURL(b)})`); });
}
paintMaterials();
