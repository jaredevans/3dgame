// The dark in the other Tokyo (owner, 2026-12-27: "the dark catches you"). It begins with the first thing you pick up: the sky
// sinks to black, and what's left is a circle of light round you (glow.js). Stand still and it closes, lamp by lamp; walk, and
// it opens again. If it closes altogether you wake where you came in, with all you had. Pure.
import { ALL } from './glow.js';

// all there is to tune. m: the circle at its widest; s: to sink to that; to close from there with one item in hand, two, three;
// to open again, walking; it waits so long when you come out of a room, or wake; to go black at the end, and to see again.
// dread: how dark it is for the ghosts, the circle at its widest, with one item, two, three (it's 1 as it closes)
export const DARK = { full: 42, sink: 6, close: [45, 38, 32], open: 13, wait: 5, black: 1.6, wake: 1.3, dread: [0.25, 0.4, 0.55] };
const MOVING = 0.5;   // m/s
const clamp01 = (v) => Math.min(1, Math.max(0, v)), smooth = (k) => k * k * (3 - 2 * k);

// one black for several that darken the view: -> each one's own (k), and what's shown is the blackest of them
export function veilOf(show) {
  const parts = [];
  let shown = 0;
  return () => {
    const i = parts.push(0) - 1;
    return (k) => { parts[i] = k; const now = Math.max(...parts); if (now !== shown) { shown = now; show(now); } };
  };
}

// step(dt, { moved: m you went, safe: it can't close now, held: how many items you've found,
// hold: it gets no clearer (you're going in at a door, and that's to go black) }) -> 'caught', once, when all's black; then
// wake(). radius: the circle's; k: that, 0..1; sky, level: how much of the sky's colour is left, and of the light it gives;
// blind: how black the view is, 0..1
export function makeDark() {
  let on = false, sunk = 0, k = 1, wait = 0, speed = 0, blind = 0, caught = false;
  return {
    get on() { return on; }, get k() { return k; }, get blind() { return blind; },
    get radius() { return on ? DARK.full * k + (ALL - DARK.full) * (1 - sunk) ** 2 : ALL; },
    get sky() { return 1 - smooth(sunk); },
    get level() { return 1 - smooth(sunk) * (0.86 - 0.46 * k); },
    // how dark it is, for the ghosts (ghosts.js bold), 0..1
    dread(held) { const least = DARK.dread[Math.min(DARK.dread.length, Math.max(1, held)) - 1]; return on ? smooth(sunk) * (least + (1 - least) * (1 - k)) : 0; },
    begin() { if (!on) { on = true; wait = DARK.wait; } },
    wake() { k = 1; wait = DARK.wait; caught = false; speed = 0; },
    step(dt, { moved, safe, held, hold = false }) {
      if (!on || caught) return null;
      speed += (moved / Math.max(dt, 1e-3) - speed) * (1 - Math.exp(-dt * 8));
      const go = speed > MOVING;
      if (safe) wait = DARK.wait; else { sunk = clamp01(sunk + dt / DARK.sink); wait = Math.max(0, wait - dt); }
      if (safe || go) k = clamp01(k + dt / DARK.open);
      else if (!wait && sunk === 1) k = clamp01(k - dt / DARK.close[Math.min(DARK.close.length, Math.max(1, held)) - 1]);
      blind = clamp01(blind + (k > 0 ? (hold ? 0 : -dt / DARK.wake) : dt / DARK.black));
      if (blind < 1) return null;
      caught = true;
      return 'caught';
    },
  };
}
