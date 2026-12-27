// Coming into Tokyo: black for a while, but for yourself, with not one light; then the walk signals round the crossing,
// alone; then all its lights, one by one, outwards (glow.js), and the sky lifts from black to a dim twilight, never to day;
// the blue light on the tower last of all (owner, 2026-12-27). Pure.
import { ALL } from './glow.js';

export const BLACK = 4.5, OTHERS = 6.7, ARRIVAL = 20;   // s: not one light till then; the walk signals alone till then; and all of it
const ROUND = 32;   // m: from how far off they come on
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// t s in: the circle of light's radius, and the walk signals' own; and how far these have come up, 0..1: what little shows
// of its walls (dim), the sky and the light it gives, the geisha's screens, the tower's light
export function arrivalAt(t) {
  const k = clamp01((t - OTHERS) / (ARRIVAL - OTHERS)), radius = ALL * k * k;
  return { radius, signals: Math.max(radius, ROUND * clamp01((t - BLACK) / 0.9)), dim: smooth(0, 0.15, k), sky: smooth(0.1, 0.95, k), screens: smooth(0.78, 0.86, k), beacon: smooth(0.92, 1, k), done: k === 1 };
}
