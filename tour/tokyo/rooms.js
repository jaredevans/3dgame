// The rooms you can go into in Tokyo, as data: what's in each and where, and what you can use. Pure. A room's middle is the
// origin of its own space, its floor at 0; a prop's front is its +z, turned by yaw. room.js builds them; story.js says what
// using each thing does.
import { atDoor } from './door.js';

const Q = Math.PI / 2, BACK = Math.PI;

// the props' own sizes on the ground, m (as measured): [w, d], or [w, d, and where the middle of that is from its origin: x, z]
export const SIZES = {
  'helicopter-9d1986': [7.96, 11.4, 0, -1.28],
  'tool-case-d92909': [0.6, 0.36], 'fuel-drum-d65fa4': [0.6, 0.6], 'fuel-jerrycan-6f1d85': [0.32, 0.18],
  'site-traffic-cone-d3ce94': [0.34, 0.34], 'field-workbench-70f706': [2, 0.68], 'dining-chair-530532': [0.5, 0.5],
  'operating-table-af1a83': [2, 1.12, 0, 0.2], 'service-robot-93f82e': [1.6, 0.6], 'desk-monitor-32cfce': [0.6, 0.18],
  'small-server-rack-8ae0a4': [0.6, 0.6], 'biosafety-cabinet-a46204': [1.5, 1.2], 'sink-unit-with-drying-c5d11a': [2.4, 0.76],
  'lab-coat-rack-a089e3': [1.27, 0.38], 'vital-signs-monitor-632560': [0.64, 0.44], 'lab-stool-022713': [0.46, 0.44],
  'nitrogen-dewar-wheeled-c9986e': [0.6, 0.6], 'mobile-bench-cart-4b3ff5': [1.5, 0.6], 'walk-in-fume-hood-bbc294': [1.8, 1.2],
  'lanyard-and-badge-941f5a': [0.16, 0.14], 'dining-table-7af83a': [1.8, 0.9], 'sofa-9c0e7e': [2, 1],
  'flat-screen-television-97b1f3': [1.1, 0.26], 'bookshelf-5e881a': [0.44, 0.2], 'floor-lamp-f0ba3f': [0.36, 0.36],
  'area-rug-5c56e2': [2, 1.5], 'kitchen-sink-7ea438': [1, 0.5], 'fridge-freezer-fb9b5a': [0.6, 0.64],
  'video-slot-machine-bbecb9': [1, 0.67], 'classic-reel-slot-machine-8e790e': [1, 0.7], 'slot-machine-stool-c8af24': [0.64, 0.59],
  'roulette-table-75c9b1': [3, 1.4], 'blackjack-table-6794fe': [1.9, 1], 'crystal-chandelier-55d279': [1.6, 1.4],
};
const video = (x, z, yaw, more) => ({ id: 'video-slot-machine-bbecb9', x, z, yaw, ...more });
const reel = (x, z, yaw) => ({ id: 'classic-reel-slot-machine-8e790e', x, z, yaw });
const stool = (x, z, yaw = 0) => ({ id: 'slot-machine-stool-c8af24', x, z, yaw });
const rack = (x, z) => ({ id: 'small-server-rack-8ae0a4', x, z, yaw: -Q });
const drum = (x, z) => ({ id: 'fuel-drum-d65fa4', x, z, yaw: 0 });
const cone = (x, z) => ({ id: 'site-traffic-cone-d3ce94', x, z, yaw: 0 });

// sign: what's written at its door in the street. size: [w, h, d], m. door: where its door is in the street, and the way that looks out (you stand before it; leave: the way you face coming out, if not along the wall: a tree's there). enter: where
// you stand once in, and the way you face. props: y: m up (on something, or hung); own: true: company.js's, not built here. solid: false: walked past, over or
// under, or [w, d]: only so much of it is in your way. boxes: plain blocks of our own, { x, z, w, h, d, colour }. things:
// what can be used, from within r m of (x, z); do: story.js's name for it. clock: { x, y, z, yaw }, all at 3:07
export const ROOMS = {
  // an ordinary garage, but for what's in it; and somebody has set a chair to face the corner. As in the street, the
  // avenue is to its -x: the shutter's there, the helicopter's nose to it
  garage: {
    sign: 'GARAGE', size: [16, 6, 16], door: { x: 18, z: 14, yaw: BACK }, enter: { x: -4, z: -5.6, yaw: 0 },
    look: { wall: '#7d8187', floor: '#5b5e62', ceiling: '#4a4d52', lamp: '#dfe8ff', level: 1.1 },
    shutter: { z: 1, w: 10, h: 4.8 },
    props: [
      { id: 'helicopter-9d1986', x: -1, z: 1, yaw: -Q, solid: [2.4, 10.4], own: true },
      { id: 'field-workbench-70f706', x: -3, z: 7.6, yaw: BACK }, { id: 'tool-case-d92909', x: -1.2, z: 7.2, yaw: 2.8 },
      drum(7.5, -7.5), drum(6.8, -7.55), drum(7.5, -6.8), { id: 'fuel-jerrycan-6f1d85', x: 6.1, z: -7.6, yaw: 0.4 },
      cone(-6.6, -3), cone(-6.6, 5), cone(5.6, -2.4), cone(5.6, 4.4),
      { id: 'dining-chair-530532', x: 7.2, z: 7.2, yaw: Q / 2 },
    ],
    boxes: [],
    things: [
      { id: 'out', x: -4, z: -7.6, r: 1.3, prompt: 'Go out' },
      { id: 'panel', do: 'garage', x: -7.6, z: -5.2, r: 1.5, prompt: 'Look at the panel' },
      { id: 'heli', do: 'heli', x: -2.6, z: -0.6, r: 1.6, prompt: 'Try the helicopter' },
      { id: 'chair', do: 'chair', x: 6.7, z: 6.7, r: 1.1, prompt: 'Look at the chair' },
    ],
    clock: { x: 0, y: 4.2, z: -7.95, yaw: 0 },
  },
  // the lab on the glass tower's ground floor
  lab: {
    sign: 'LABORATORY', size: [12, 3.4, 10], door: { x: -4, z: -54, yaw: Q }, enter: { x: 0, z: 2.8, yaw: BACK },
    look: { wall: '#c9d0d2', floor: '#8b9497', ceiling: '#dfe4e4', lamp: '#d9f1ff', level: 0.9 },
    props: [
      { id: 'operating-table-af1a83', x: 0, z: -1.4, yaw: 0 }, { id: 'service-robot-93f82e', x: 0, z: -1.4, yaw: 0, y: 0.95, own: true },
      { id: 'vital-signs-monitor-632560', x: 1.6, z: -2.1, yaw: -0.5 },
      { id: 'dining-table-7af83a', x: 5.5, z: 1.4, yaw: -Q }, { id: 'desk-monitor-32cfce', x: 5.6, z: 1, yaw: -Q, y: 0.75 },
      { id: 'lanyard-and-badge-941f5a', x: 5.35, z: 1.85, yaw: -1.2, y: 0.75 }, { id: 'lab-stool-022713', x: 4.6, z: 0.8, yaw: 0 },
      rack(5.65, -4.6), rack(5.65, -3.95), rack(5.65, -3.3),
      { id: 'biosafety-cabinet-a46204', x: 2.6, z: -4.35, yaw: 0 }, { id: 'walk-in-fume-hood-bbc294', x: -5.35, z: -4, yaw: Q },
      { id: 'sink-unit-with-drying-c5d11a', x: -5.6, z: -1, yaw: Q }, { id: 'lab-coat-rack-a089e3', x: 3.4, z: 4.8, yaw: BACK, solid: false },
      { id: 'mobile-bench-cart-4b3ff5', x: -5.6, z: 2, yaw: Q }, { id: 'nitrogen-dewar-wheeled-c9986e', x: -5.5, z: 4.4, yaw: 1 },
    ],
    boxes: [],
    things: [
      { id: 'out', x: 0, z: 4.6, r: 1.1, prompt: 'Go out' },
      { id: 'android', do: 'android', x: 0, z: -0.4, r: 1.3, prompt: 'Look at the android' },
      { id: 'badge', do: 'badge', x: 5, z: 2, r: 1.1, prompt: 'Look at the badge' },
      { id: 'list', do: 'list', x: -2.2, z: -4.7, r: 1.4, prompt: 'Read the staff list' },
    ],
    list: { x: -2.2, y: 1.6, z: -4.99, yaw: 0, print: 0.011, heading: 0.075 },   // (m: letters too small to read from where you stand; what it is, you can see)
    clock: { x: 0, y: 2.7, z: -4.96, yaw: 0 },
  },
  // MORI SAYO's flat: left in the middle of dinner
  flat: {
    sign: 'RESIDENCE', size: [9, 3.2, 8], door: { x: 12, z: -38, yaw: -Q, leave: Math.PI - 0.5 }, enter: { x: 0, z: 1.9, yaw: BACK },
    look: { wall: '#b9a78c', floor: '#7a5a3e', ceiling: '#cfc6b4', lamp: '#ffd9a0', level: 0.75 },
    props: [
      { id: 'dining-table-7af83a', x: 0, z: -0.9, yaw: 0 }, { id: 'dining-chair-530532', x: -0.4, z: -1.7, yaw: 0 }, { id: 'dining-chair-530532', x: 0.5, z: 0, yaw: 2.7 },
      { id: 'area-rug-5c56e2', x: -2.6, z: 1.2, yaw: Q, solid: false }, { id: 'sofa-9c0e7e', x: -3.95, z: 1.2, yaw: Q },
      { id: 'flat-screen-television-97b1f3', x: 4.15, z: 1.2, yaw: -Q, y: 0.45 }, { id: 'floor-lamp-f0ba3f', x: -4.2, z: -0.3, yaw: 0 },
      { id: 'bookshelf-5e881a', x: -4.35, z: -2, yaw: Q, y: 0.7 }, { id: 'bookshelf-5e881a', x: -4.35, z: -2.5, yaw: Q, y: 0.7 },
      { id: 'fridge-freezer-fb9b5a', x: 4.15, z: -3.65, yaw: 0 }, { id: 'kitchen-sink-7ea438', x: 2.6, z: -3.7, yaw: 0, y: 0.72 },
    ],
    boxes: [
      { x: 2.45, z: -3.7, w: 2.7, h: 0.86, d: 0.58, colour: '#d8d2c4' }, { x: 4.2, z: 1.2, w: 0.5, h: 0.45, d: 1.8, colour: '#4a3524' },
      { x: -4.3, z: -2.25, w: 0.36, h: 0.7, d: 1.2, colour: '#4a3524' },
    ],
    things: [
      { id: 'out', x: 0, z: 3.6, r: 1.1, prompt: 'Go out' },
      { id: 'dinner', do: 'dinner', x: 0.6, z: -0.7, r: 1.2, prompt: 'Look at the table' },
      { id: 'picture', do: 'picture', x: -1.6, z: -3.7, r: 1.2, prompt: 'Look at the picture' },
      { id: 'ticket', do: 'ticket', x: 1.4, z: -3.2, r: 0.9, prompt: 'Look on the counter' },
    ],
    bowls: [[-0.4, -1.1], [0.5, -0.7]], ticket: { x: 1.4, y: 0.87, z: -3.6 },
    picture: { x: -1.6, y: 1.6, z: -3.97, w: 1.28, h: 0.96 },
    clock: { x: 1.6, y: 2.4, z: -3.96, yaw: 0 },
  },
  // the casino, all dark but one machine
  casino: {
    sign: 'CASINO', size: [14, 3.8, 12], door: { x: -40, z: 12, yaw: BACK }, enter: { x: 0, z: 3.8, yaw: BACK },
    look: { wall: '#4b1f2c', floor: '#3a1520', ceiling: '#1c1216', lamp: '#8fa0ff', level: 0.22 },
    props: [
      ...[-4.6, -3.4, -2.2, -1, 0.2].map((z) => video(-6.6, z, Q)), ...[-4.6, -3.4, -2.2, -1].map((z) => stool(-5.5, z, -Q)),
      reel(0.2, -2.6, 0), reel(1.4, -2.6, 0), video(2.6, -2.6, 0, { lit: true }), reel(3.8, -2.6, 0),
      stool(0.2, -1.5, BACK), stool(1.4, -1.5, BACK), stool(3.8, -1.5, BACK),
      { id: 'roulette-table-75c9b1', x: -2.6, z: 1.8, yaw: 0.3 }, { id: 'blackjack-table-6794fe', x: 4.4, z: 1.9, yaw: -0.4 },
      { id: 'crystal-chandelier-55d279', x: 0, z: 0.6, yaw: 0, y: -0.2, solid: false },
    ],
    boxes: [],
    things: [
      { id: 'out', x: 0, z: 5.6, r: 1.1, prompt: 'Go out' },
      { id: 'keypad', do: 'keypad', x: 2.6, z: -3.6, r: 0.8, prompt: 'Look at the panel' },
      { id: 'roulette', do: 'roulette', x: -2.4, z: 0.7, r: 1.1, prompt: 'Look at the table' },
    ],
    clock: { x: 0, y: 2.9, z: -5.95, yaw: 0 },
  },
};

// the corners of a prop on the ground [[x, z] x 4]; whole: all of it, not only what's in your way
export function outline(p, whole = false) {
  const own = SIZES[p.id] ?? [p.w, p.d], [w, d] = !whole && Array.isArray(p.solid) ? p.solid : own, [, , ox = 0, oz = 0] = own;
  const sin = Math.sin(p.yaw ?? 0), cos = Math.cos(p.yaw ?? 0);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const x = ox + (a * w) / 2, z = oz + (b * d) / 2;
    return [p.x + x * cos + z * sin, p.z - x * sin + z * cos];
  });
}

const VIEW = 3.2, CLEAR = 0.2, WALL = 0.4;   // m: the camera behind you indoors; its own room by a wall; yours
// a room as the walker takes its world
export function roomWorld(room) {
  const [W, H, D] = room.size;
  const solids = [...room.props.filter((p) => !p.y && p.solid !== false), ...room.boxes].map((p) => ({ key: p.id ?? 'box', at: outline(p) }));
  return {
    blocked: (x, z, r) => solids.find((s) => within(s.at, x, z, r))?.key ?? null,
    inBounds: (x, z) => Math.abs(x) <= W / 2 - WALL && Math.abs(z) <= D / 2 - WALL,
    heightAt: () => 0,
    view: { distance: VIEW, box: { min: { x: -W / 2 + CLEAR, y: 0.3, z: -D / 2 + CLEAR }, max: { x: W / 2 - CLEAR, y: H - CLEAR, z: D / 2 - CLEAR } } },
  };
}
// whether a circle touches a box given by its corners in turn
function within(at, x, z, r) {
  const [[ax, az], [bx, bz], , [dx, dz]] = at, w = Math.hypot(bx - ax, bz - az), d = Math.hypot(dx - ax, dz - az);
  const u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / w, v = ((x - ax) * (dx - ax) + (z - az) * (dz - az)) / d;
  return Math.hypot(u - Math.min(w, Math.max(0, u)), v - Math.min(d, Math.max(0, v))) < r;
}

// what there is to use where you stand (p): the nearest within its reach, or null
export function thingNear(room, p) {
  let best = null, least = Infinity;
  for (const t of room.things) {
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d <= t.r && d < least) { best = t; least = d; }
  }
  return best;
}

// ---- and in the street ----
// the doors that don't open: where, and the way each looks out
export const LOCKED = [
  { x: 12, z: -17.3, yaw: -Q }, { x: 26.5, z: -4, yaw: 0 }, { x: -4, z: 20, yaw: Q }, { x: -4, z: 52, yaw: Q },
  { x: -4, z: -40, yaw: Q }, { x: -8, z: -31.8, yaw: Q }, { x: -4, z: -6, yaw: Q }, { x: 12, z: -52, yaw: -Q },
];
export const LOCKER = { x: -21.02, y: 1.286, z: -3.225 };   // number 7's door, in the kit's bank of them
export const LOCKERS = { x: -20.5, z: -2.4 };   // where you stand at the coin lockers
// what there is to use where you stand (p) in the street -> { room } | { do: 'locker' } | { locked: true }, each with its
// prompt; or null
export function streetThing(p) {
  for (const [id, r] of Object.entries(ROOMS)) if (atDoor(p, r.door, 2.4)) return { room: id, prompt: 'Go in' };
  if (Math.hypot(p.x - LOCKERS.x, p.z - LOCKERS.z) <= 1.3) return { do: 'locker', prompt: 'Look at the lockers' };
  if (LOCKED.some((d) => atDoor(p, d))) return { do: 'locked', locked: true, prompt: 'Try the door' };
  return null;
}
// whether p is on the street's side of a room's door
export const before = ({ x, z, yaw }, p) => (p.x - x) * Math.sin(yaw) + (p.z - z) * Math.cos(yaw) > 0;
