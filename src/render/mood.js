// The sky in the Chimera's fight (the user, 20 Dec: "I really love the idea of the sky changing in its face"): Zeus's storm
// while the lion fights, the air red with fire once the goat is awake, and a sickly green over the serpent at the last.
// Each look eases in and out by a weight of its own, so one passes into the next; the grade (atmosphere.js grade) and the
// fog's colour (weather.js, and the sky dome with it in the storm, sky.js fogSky) are drawn towards them by that weight.
// game/chimera-fight.js says which is wanted (wantMood) and steps it every frame (stepMood); nothing else here knows the game.
// tint, sat, shadow, contrast: the grade's (atmosphere.js); fog: the air's colour by day (dimmed by night, not to black)
export const LOOKS = {
  // (the lair itself, by where you stand and not by the fight: a pall of smoke over it, brown and dim, MOOD.place)
  pall: { tint: [0.98, 0.9, 0.81], sat: 0.8, shadow: [0.014, -0.004, -0.012], contrast: 0.46, fog: [0.17, 0.135, 0.115], night: 0.45 },
  // (Skotos, the dead country round the Labyrinth: the light gone out of the sky and a deep red left in it; and under the
  // Labyrinth's own roof, colder and darker still. Both by where you stand: MOOD.dead, MOOD.maze; the tester, 22 Dec)
  skotos: { tint: [0.96, 0.8, 0.75], sat: 0.9, shadow: [0.026, -0.012, -0.014], contrast: 0.48, fog: [0.15, 0.045, 0.036], night: 0.4 },
  maze: { tint: [0.9, 0.9, 0.88], sat: 0.78, shadow: [0.0, -0.002, 0.0], contrast: 0.5, fog: [0.02, 0.014, 0.013], night: 0.8 },
  ember: { tint: [1.17, 0.9, 0.74], sat: 1.1, shadow: [0.05, -0.012, -0.03], contrast: 0.32, fog: [0.46, 0.13, 0.05], night: 0.55 },
  venom: { tint: [0.88, 1.08, 0.82], sat: 0.76, shadow: [-0.02, 0.035, -0.012], contrast: 0.3, fog: [0.14, 0.22, 0.07], night: 0.45 },
};
export const MOOD = { want: null, place: 0, dead: 0, maze: 0, w: { ember: 0, venom: 0 } };
const IN = 4, OUT = 2.5;   // (seconds for a look to come in, and to go)
export function wantMood(k) { MOOD.want = k; }
export function stepMood(dt) { for (const k in MOOD.w) { const w = MOOD.w[k], on = MOOD.want === k; MOOD.w[k] = on ? Math.min(1, w + dt / IN) : Math.max(0, w - dt / OUT); } }
// each look that shows, with its weight eased: [[look, weight]...]
export function moods() { const out = MOOD.place > 0 ? [[LOOKS.pall, MOOD.place]] : []; if (MOOD.dead > 0) out.push([LOOKS.skotos, MOOD.dead]); if (MOOD.maze > 0) out.push([LOOKS.maze, MOOD.maze]); for (const k in MOOD.w) { const w = MOOD.w[k]; if (w > 0) out.push([LOOKS[k], w * w * (3 - 2 * w)]); } return out; }
