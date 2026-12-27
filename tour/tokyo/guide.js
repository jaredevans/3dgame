// The geisha's screens in the other Tokyo (owner, 2026-12-27): she looks out at you, winks, then looks the way you should go
// next. Where they are, where she leads, which of her five angles (life/geisha.js ANGLES) looks that way, and how she moves.
// Pure: screens.js draws her.
import { ROOMS, LOCKERS } from './rooms.js';
import { CODE } from './story.js';
import { VIEW, lidsOf, geishaFrame } from '../life/geisha.js';

const Q = Math.PI / 2;
// the lower ones, on posts by the ways you walk, W x H m, their middles at EYE
const W = 2.2, H = W * 111 / 144, EYE = 1.95, NEAR = 15;
const low = (x, z, yaw) => ({ x, y: EYE, z, yaw, w: W, h: H, near: NEAR, from: { x: x + Math.sin(yaw) * 2.6, z: z + Math.cos(yaw) * 2.6 } });
// and the kit's own four giant ones (as measured; each laid over its display). yaw: the way it faces; near: from how far off
// she knows you; from: where you'd stand to look at it, if you can
export const SCREENS = [
  low(-4.5, 16.5, 2 * Q), low(-5, -1, -Q), low(11.5, -9.5, -Q), low(21, 10.5, -Q), low(-9.5, -25, Q), low(-1.5, -31.5, 0), low(11.5, -30.5, -Q),
  low(7, -46.5, -Q), low(-32.5, -5, 0),
  { x: -11.01, y: 26.59, z: -12, yaw: Q, w: 12, h: 7, near: 45, from: { x: 4, z: -12 } },
  { x: -12, y: 30.08, z: -33.74, yaw: 0, w: 12, h: 7, near: 60, from: { x: 0, z: -14 } },
  { x: 18.3, y: 17.13, z: -60.7, yaw: Q, w: 8, h: 4.5, near: 45 },   // (over ground nobody can walk to: there she only looks out)
  { x: -38.6, y: 21.99, z: -42.39, yaw: 2 * Q, w: 8, h: 4.5, near: 45, from: { x: -2, z: -56 } },
];
// and one in each room, in its own space (rooms.js)
export const ROOM_SCREENS = {
  garage: { x: -1.2, y: 2.2, z: -7.93, yaw: 0, w: 1.7, h: 1.31, near: 20, from: { x: -1.2, z: -6.2 } },
  lab: { x: 1.9, y: 2.72, z: -4.93, yaw: 0, w: 1.15, h: 0.89, near: 20, from: { x: 1.9, z: -2.6 } },
  flat: { x: 3.98, y: 0.86, z: 1.2, yaw: -Q, w: 1, h: 0.56, near: 20, from: { x: 2, z: 1.2 } },   // (its television)
  casino: { x: 5, y: 2.75, z: -5.93, yaw: 0, w: 1.3, h: 1, near: 20, from: { x: 5, z: -3.6 } },
};
// the lower ones are in your way
export const screenSolid = (x, z, r) => SCREENS.some((s) => {
  if (s.y !== EYE) return false;
  const dx = x - s.x, dz = z - s.z, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
  return Math.abs(dx * cos - dz * sin) < W / 2 + r && Math.abs(dx * sin + dz * cos) < 0.14 + r;
}) ? 'a screen' : null;

// the places she leads to: where you stand before each
export const WHERE = {
  ...Object.fromEntries(Object.entries(ROOMS).map(([id, { door: d }]) => [id, { x: d.x + Math.sin(d.yaw) * 1.8, z: d.z + Math.cos(d.yaw) * 1.8 }])),
  lockers: { x: LOCKERS.x, z: LOCKERS.z },
};
// which of them, as the story stands: the garage first, so that the helicopter's seen early, then the laboratory; from then on
// the nearer of what's open. far(goal): m to walk there
export function goalOf(story, far) {
  const open = story.goals();
  if (open[0] === 'garage') return 'garage';
  if (open.includes('lab') && !['ticket', 'card', 'power'].some((k) => story.has(k))) return 'lab';
  return open.reduce((best, k) => (far(k) < far(best) ? k : best));
}
// in a room: which of its things she looks to (rooms.js), by what's still to be done there
export function roomAim(id, story) {
  const has = story.has;
  if (id === 'lab') {
    if (has('power') && (!has('awake') || has('card'))) return 'android';
    return has('ticket') || has('card') ? 'out' : !has('name') ? 'badge' : !has('list') ? 'list' : 'out';
  }
  if (id === 'flat') return has('ticket') || has('card') ? 'out' : 'ticket';
  if (id === 'casino') return has('power') ? 'out' : 'keypad';
  return 'out';
}

const AHEAD = 15, ASIDE = 1.5, OUT = 25 * Math.PI / 180, SIDE = 68 * Math.PI / 180;   // m along the way she looks to; m; the edges of her angles
// her angle for the way `points` [{ x, z }] from where you'd stand before a screen { yaw, from }: 2 straight out, 1 and 0 to the
// viewer's right, 3 and 4 to their left. What's behind the screen: to the side the way first goes
export function sideOf({ yaw, from }, points) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw), right = (p) => (p.x - from.x) * cos - (p.z - from.z) * sin, out = (p) => (p.x - from.x) * sin + (p.z - from.z) * cos;
  let left = AHEAD, at = points[points.length - 1], aside = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (aside === null && Math.abs(right(b)) > ASIDE) aside = Math.sign(right(b));
    if (d >= left) { at = { x: a.x + ((b.x - a.x) * left) / d, z: a.z + ((b.z - a.z) * left) / d }; break; }
    left -= d;
  }
  const a = Math.atan2(right(at), out(at)), size = Math.abs(a);
  if (size <= OUT) return 2;
  const way = Math.PI - size < OUT && aside ? aside : Math.sign(a);
  return size <= SIDE ? (way > 0 ? 1 : 3) : (way > 0 ? 0 : 4);
}

// each screen's way to each place, searched for once and kept. search(from, to) -> a generator, as autopath.js findPath
export function makeWays(search, now = () => performance.now()) {
  const known = new Map(), queue = [];   // '3 lab' -> { view, far }
  const key = (i, goal) => `${i} ${goal}`;
  const length = (p) => p.reduce((m, q, i) => (i ? m + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
  return {
    // which way she looks on screen i as the story stands; null: not known (yet)
    view(i, story) {
      if (!SCREENS[i].from) return null;
      const open = story.goals(), missing = open.filter((g) => !known.has(key(i, g)));
      for (const g of missing) if (!queue.some((q) => q.key === key(i, g))) queue.push({ key: key(i, g), i, goal: g, job: null });
      if (missing.length) return null;
      return known.get(key(i, goalOf(story, (g) => known.get(key(i, g)).far))).view;
    },
    inRoom: (id, story) => { const s = ROOM_SCREENS[id], t = ROOMS[id].things.find((k) => k.id === roomAim(id, story)); return sideOf(s, [s.from, t]); },
    // go on searching for ms
    step(ms) {
      for (const end = now() + ms; queue.length && now() < end;) {
        const q = queue[0], from = SCREENS[q.i].from;
        q.job ??= search(from, WHERE[q.goal]);
        const { done, value } = q.job.next();
        if (!done) continue;
        queue.shift();
        known.set(q.key, value ? { view: sideOf(SCREENS[q.i], value.points), far: length(value.points) } : { view: null, far: Infinity });
      }
    },
  };
}

// ---- how she moves: every length of time by chance, never a loop. All in s ----
const FRONT = 2, BLINK = 0.25, WINK = 0.9;
const LOOK = [1.3, 3.2], AFTER = [0.12, 0.45], STEP = [0.2, 0.32], HOLD = [2.6, 5.5], BLINKS = [1.4, 3];
const FLASH = [0.6, 0.9], FLASHES = [5, 14];   // the time flashes up on her screen: for so long, so long after the last
const shutting = (t, dur) => (t <= 0 || t >= dur ? 0 : Math.round(4 * Math.min(1, 1.6 * Math.sin((Math.PI * t) / dur))) / 4);

// pose(t, { near, gaze, view }): her at t s, t never going back. near: you're before her; gaze: the side you're on, -1..1 (1: the
// viewer's right); view: the angle that looks the way to go (null: not known) -> as life/geisha.js makeMoves gives it, and time: whether 3:07 is up
export function makeGuide(random = Math.random) {
  const between = ([a, b]) => a + (b - a) * random();
  // doing: 'look' (out), 'wink', 'turn' (to `to`), 'hold', 'back'
  let doing = 'look', view = FRONT, to = FRONT, since = 0, dur = between(LOOK), blink = between([0.5, 1.5]);
  const own = random() * 100;   // (no two of her in step)
  let shown = -Infinity, lit = 0, flash = between(FLASHES);
  const next = (at, what, long) => { since = at; doing = what; dur = long; };
  return (t, { near, gaze, view: way }) => {
    while (t >= since + dur) {
      const at = since + dur;
      if (doing === 'look') near ? next(at, 'wink', WINK + between(AFTER)) : next(at, 'look', between(LOOK));
      else if (doing === 'wink') {
        to = way ?? FRONT;
        if (to === FRONT || !near) next(at, 'look', between(LOOK)); else { view += Math.sign(to - view); next(at, view === to ? 'hold' : 'turn', between(view === to ? HOLD : STEP)); }
      } else if (doing === 'turn') { view += Math.sign(to - view); next(at, view === to ? 'hold' : 'turn', between(view === to ? HOLD : STEP)); }
      else { view += Math.sign(FRONT - view); next(at, view === FRONT ? 'look' : 'back', between(view === FRONT ? LOOK : STEP)); }
    }
    if (t >= blink + BLINK) blink = t + between(BLINKS);
    // (while she looks out, and has time left to: her wink and her turn are never covered)
    if (t >= flash && doing === 'look') { const long = between(FLASH); if (since + dur - t > long) { shown = t; lit = long; flash = t + long + between(FLASHES); } }
    const shut = doing === 'wink' ? 0 : shutting(t - blink, BLINK), wink = doing === 'wink' ? shutting(t - since, WINK) : 0, s = t + own, slip = s % 11;
    return {
      view, gaze: view === FRONT ? gaze : 0,
      sway: Math.round(2 * Math.sin(s * 0.6)), lids: [shut, Math.max(shut, wink)], smile: doing === 'wink', swing: Math.sin(s * 1.9),
      time: t < shown + lit,
      glitch: slip > 10.7 ? { y: Math.floor((s * 37) % 90), h: 9, dx: Math.floor(s * 12) % 2 ? 5 : -4 } : null,
    };
  };
}

// the time every clock stopped at, which is the panel's code (owner, 2026-12-27), over the picture `data`, that dims behind it:
// each figure's rows, top to bottom, a bit a dot
const FIGURES = { 0: [14, 17, 17, 17, 17, 17, 14], 3: [14, 17, 1, 6, 1, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], ':': [0, 0, 1, 0, 1, 0, 0] }, DOT = 7, RED = [255, 52, 60];
export function timeOver(data) {
  const text = `${CODE[0]}:${CODE.slice(1)}`, wide = (c) => (c === ':' ? 1 : 5), all = [...text].reduce((n, c) => n + wide(c) + 1, -1);
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] *= 0.22;
  let x0 = Math.floor((VIEW.w - all * DOT) / 2);
  const y0 = Math.floor((VIEW.h - 7 * DOT) / 2);
  for (const c of text) {
    const w = wide(c) * DOT;
    for (let y = 0; y < 7 * DOT; y++) for (let x = 0; x < w; x++) {
      if (FIGURES[c][Math.floor(y / DOT)] >> (wide(c) - 1 - Math.floor(x / DOT)) & 1) data.set(RED, ((y0 + y) * VIEW.w + x0 + x) * 4);
    }
    x0 += w + DOT;
  }
}
// how many times a s a screen is drawn: as you're before it; further off; and past SIGHT not at all, once the time isn't up on it
// (or it would be stuck there). d: m from you; time: what it last showed
const FPS = 12, IDLE = 2.5, SIGHT = 70;
export const paintRate = ({ near, d, time }) => (near ? FPS : d < SIGHT || time ? IDLE : 0);
// what draws her: (data: a screen's pixels, pose) -> whether it did. sheet: her angles (life/future.js geishaSheet), or null: she's never drawn
export function painter(sheet) {
  if (!sheet) return () => false;
  const lids = lidsOf(sheet);
  return (data, pose) => { geishaFrame(sheet, lids, data, pose); if (pose.time) timeOver(data); return true; };
}
