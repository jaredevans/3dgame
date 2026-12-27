// Coming into Tokyo: black, but for yourself; then its lights come on round you one by one, outwards (glow.js), and the sky
// lifts from black to a dim twilight, never to day; the blue light on the tower last of all (owner, 2026-12-27). Pure.
import { ALL } from './glow.js';

export const ARRIVAL = 15;   // s
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// t s in: the circle of light's radius, how far the sky and the light it gives have come up, the geisha's screens, and the tower's light (0..1)
export function arrivalAt(t) {
  const k = clamp01(t / ARRIVAL);
  return { radius: ALL * k * k, sky: smooth(0.1, 0.95, k), screens: smooth(0.78, 0.86, k), beacon: smooth(0.92, 1, k), done: k === 1 };
}
