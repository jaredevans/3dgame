// The way out of the other Tokyo by air: from before the garage up over the city to the roof of the glass tower, the city
// going dark behind you, and the roof itself. Pure: no three.js. A yaw of 0 has the helicopter's nose to +z.
import { ALL } from './glow.js';

const Q = Math.PI / 2;
export const PARK = { x: 6.2, y: 0.09, z: 23, yaw: -Q };                       // on the avenue, just out of the garage
export const LAND = { x: -8.5, y: 60.25, z: -57.2, yaw: 0 };                   // on the roof, beside its plant room
export const PORTAL = { x: -8, y: 60.25, z: -46, yaw: Math.PI };               // the door home, under the blue light
export const EDGE = { x: -5.26, z: -45.26 };                                     // the inner faces of the wall round it, 1.2 m high: the east one, and the front
// whether you're near enough to it to go through
export const atPortal = (p) => Math.hypot(p.x - PORTAL.x, p.z - PORTAL.z) < 1.9;
export const TOWER = { x: -14, z: -54 };
export const FLIGHT = 40;   // s

// [t, x, y, z, yaw] and [t, the side of it you see it from (0: from +z), how far off, how far above]. It turns round over
// the roof with its tail to the west: the broadcast tower stands to the east
const WAY = [[0, PARK.x, PARK.y, PARK.z, PARK.yaw], [2, 6.2, 1.3, 23, -Q], [7, 6.2, 17, 22, -2.3], [12, 5, 32, 10, -3.1], [19, 3.5, 54, -14, -3.14],
  [25, 0.5, 72, -36, -3.2], [31, -7.6, 75, -55, -4.2], [35.5, LAND.x, 69, LAND.z, -6], [FLIGHT, LAND.x, LAND.y, LAND.z, -Math.PI * 2]];
// (from ahead of it, looking back over the city it leaves)
const SEEN = [[0, 3.05, 14, 3], [4, 3, 14, 4], [12, 3.05, 18, 11], [19, 3.2, 19, 12], [25, 3.45, 19, 10], [31, 3.7, 18, 8], [36, 3.75, 17, 8], [FLIGHT, 3.78, 14, 7]];
// how far from the tower the lights are still on: the dark is close behind you
const LIT = [[0, ALL], [4, 170], [9, 118], [12, 100], [19, 80], [25, 56], [33, 26], [FLIGHT, 24]];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// a smooth line through keys [t, ...values] at t, still at both its ends and never past a key it's to stop at
function through(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1);
  const slope = (k, n) => {
    if (k === 0 || k === keys.length - 1) return 0;
    const [p, q, r] = [keys[k - 1], keys[k], keys[k + 1]], m = (q[n] - p[n]) / (q[0] - p[0]), w = (r[n] - q[n]) / (r[0] - q[0]);
    return m * w <= 0 ? 0 : (2 * m * w) / (m + w);
  };
  return a.slice(1).map((v, j) => {
    const n = j + 1, u2 = u * u, u3 = u2 * u;
    return v * (2 * u3 - 3 * u2 + 1) + slope(i, n) * h * (u3 - 2 * u2 + u) + b[n] * (3 * u2 - 2 * u3) + slope(i + 1, n) * h * (u3 - u2);
  });
}

// t s into the flight: where it is and how it leans, where it's seen from, and how much of the city is still lit: the
// radius of the circle of light (glow.js) round the tower, and the sky's own light, 1 as it was
export function flightAt(t) {
  t = clamp(t, 0, FLIGHT);
  const at = (s) => through(WAY, clamp(s, 0, FLIGHT)), [x, y, z, yaw] = at(t), a = at(t - 0.4), b = at(t + 0.4);
  const vx = (b[0] - a[0]) / 0.8, vz = (b[2] - a[2]) / 0.8, on = vx * Math.sin(yaw) + vz * Math.cos(yaw), side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
  const [from, off, up] = through(SEEN, t), up01 = smooth(0, 2, t) * (1 - smooth(FLIGHT - 2, FLIGHT, t));
  return {
    x, y, z, yaw, pitch: clamp(on * 0.03, -0.2, 0.2) * up01, roll: clamp(-side * 0.03, -0.2, 0.2) * up01,
    cam: { x: x + Math.sin(from) * off, y: y + up, z: z + Math.cos(from) * off },
    radius: through(LIT, t)[0], sky: 1 - 0.7 * smooth(6, 36, t),
  };
}

// the lights at t s, when before it there was only a circle `radius` wide round you, with so much of the sky and its light: as you
// lift off they all come on once more, outwards, and then the dark follows as above -> the circle's middle and radius, the sky,
// its light, and how far you can see (as a circle's radius)
const LIFT = 5, WIDE = 200;
export function liftAt(t, radius, sky, level = 1) {
  const f = flightAt(t);
  if (t >= LIFT) return { x: TOWER.x, z: TOWER.z, radius: f.radius, sky: f.sky, level: f.sky, seen: ALL };
  const k = smooth(0, LIFT, t), r = radius + (Math.max(WIDE, radius) - radius) * (t / LIFT) ** 2;
  return { x: PARK.x, z: PARK.z, radius: r, sky: sky + (1 - sky) * k, level: level + (1 - level) * k, seen: r };
}

// the roof, as the walker takes its world: inside its parapet, round what stands on it
const ON_ROOF = [['the plant room', -19.1, -13.3, -58.1, -49.9], ['a skylight', -12.8, -10.9, -61.9, -58.9], ['a skylight', -12.8, -10.9, -49.1, -46.1],
  ['the helicopter', LAND.x - 1.2, LAND.x + 1.2, LAND.z - 6.9, LAND.z + 4.4], ['the door', PORTAL.x - 0.6, PORTAL.x + 0.6, PORTAL.z - 0.1, PORTAL.z + 0.2]];
export const roofWorld = {
  blocked: (x, z, r) => ON_ROOF.find(([, x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r)?.[0] ?? null,
  inBounds: (x, z) => x > -22 && x < -6 && z > -62 && z < -45.9,
  heightAt: () => LAND.y,
};

// the way through points [{ x, z }], by how far along it you are: at(s) -> { x, z, yaw: the way it goes there }
export function trail(points) {
  const legs = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d > 1e-6) { legs.push({ a, b, d, from: length }); length += d; }
  }
  const spot = (s) => {
    s = clamp(s, 0, length);
    const l = legs.findLast((k) => s >= k.from);
    if (!l) return { x: points[0].x, z: points[0].z };
    const u = (s - l.from) / l.d;
    return { x: l.a.x + (l.b.x - l.a.x) * u, z: l.a.z + (l.b.z - l.a.z) * u };
  };
  return {
    length,
    at(s) { const p = spot(s), a = spot(clamp(s, 0, length) - 0.4), b = spot(clamp(s, 0, length) + 0.4); return { ...p, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; },
  };
}
