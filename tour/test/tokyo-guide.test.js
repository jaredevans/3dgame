// The geisha's screens in the other Tokyo (tokyo/guide.js): where they stand, which way she looks, and how she moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCREENS, ROOM_SCREENS, WHERE, goalOf, sideOf, makeGuide, makeWays, roomAim, screenSolid, timeOver, painter, paintRate } from '../tokyo/guide.js';
import { makeStory, CODE } from '../tokyo/story.js';
import { SPRITE, VIEW } from '../life/geisha.js';
import { ROOMS, LOCKED } from '../tokyo/rooms.js';
import { findPath } from '../autopath.js';

const G = JSON.parse(readFileSync(new URL('./tokyo-ground.json', import.meta.url), 'utf8'));
const rows = G.rows.map((r) => [...r].map((c) => parseInt(c, 16).toString(2).padStart(4, '0')).join(''));
const open = (x, z) => rows[Math.floor((z - G.z0) / G.cell)]?.[Math.floor((x - G.x0) / G.cell)] === '1';
const world = { inBounds: open, blocked: (x, z, r) => screenSolid(x, z, r) };
const START = { x: 4, z: 12 };
const way = (a, b) => { const g = findPath(world, a, b); let r; do r = g.next(); while (!r.done); return r.value?.points ?? null; };
const long = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
// by eye level: a tall building hides what's behind it, but for where you can walk through it
const sees = (a, b) => {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  for (let s = 0.6; s < d - 0.6; s += 0.4) {
    const x = a.x + ((b.x - a.x) * s) / d, z = a.z + ((b.z - a.z) * s) / d;
    if ((x > 14 && x < 30 && z > 14 && z < 30) || (!open(x, z) && G.tall.some(([, x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1))) return false;
  }
  return true;
};
const LOW = SCREENS.filter((s) => s.y < 4);

test("her right is the viewer's right, whichever way the screen faces; straight out she looks out", () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const s = { yaw, from: { x: 10, z: 20 } }, out = [Math.sin(yaw), Math.cos(yaw)], right = [Math.cos(yaw), -Math.sin(yaw)];
    const to = (o, r) => sideOf(s, [s.from, { x: 10 + out[0] * o + right[0] * r, z: 20 + out[1] * o + right[1] * r }]);
    assert.equal(to(0, 9), 0); assert.equal(to(0, -9), 4);
    assert.equal(to(7, 7), 1); assert.equal(to(7, -7), 3);
    assert.equal(to(9, 0), 2); assert.equal(to(-6, 6), 0);
  }
});
test('a way that ends behind the screen: she looks to the side it goes round', () => {
  const s = { yaw: 0, from: { x: 0, z: 3 } };
  assert.equal(sideOf(s, [s.from, { x: 4, z: 3 }, { x: 0, z: -4 }]), 0);
  assert.equal(sideOf(s, [s.from, { x: -4, z: 3 }, { x: 0, z: -4 }]), 4);
});
test('she looks where the way is 15 m on, not where it ends', () => {
  const s = { yaw: 0, from: { x: 0, z: 0 } };
  assert.equal(sideOf(s, [s.from, { x: 20, z: 0 }, { x: 20, z: 90 }, { x: -90, z: 90 }]), 0);
});
test('from every one of her screens there is a way to every place, and from most of them she turns to it', () => {
  let turned = 0, all = 0;
  for (const s of SCREENS.filter((k) => k.from)) for (const [goal, at] of Object.entries(WHERE)) {
    const p = way(s.from, at);
    assert.ok(p, `${s.x}, ${s.z} to the ${goal}`);
    const v = sideOf(s, p); all++;
    assert.ok(v >= 0 && v <= 4);
    if (v !== 2) turned++;
  }
  assert.equal(SCREENS.filter((k) => !k.from).length, 1);
  assert.ok(turned / all > 0.75, `${turned} of ${all}`);
});
test('one of her screens can be seen from everywhere on every way there is to walk', () => {
  const at = Object.entries({ start: START, ...WHERE }), missed = [];
  let n = 0;
  for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
    const p = way(at[i][1], at[j][1]);
    assert.ok(p, `${at[i][0]} to ${at[j][0]}`);
    for (let k = 1; k < p.length; k++) for (let u = 0; u < 1; u += 0.1) {
      const q = { x: p[k - 1].x + (p[k].x - p[k - 1].x) * u, z: p[k - 1].z + (p[k].z - p[k - 1].z) * u }; n++;
      if (!LOW.some((s) => { const o = [Math.sin(s.yaw), Math.cos(s.yaw)], dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); return d < 27 && (dx * o[0] + dz * o[1]) / d > 0.4 && sees(q, { x: s.x + o[0] * 0.3, z: s.z + o[1] * 0.3 }); })) missed.push(`${q.x.toFixed(0)},${q.z.toFixed(0)}`);
    }
  }
  assert.ok(missed.length / n < 0.02, `${missed.length} of ${n}: ${[...new Set(missed)].join(' ')}`);
});
test('where you come out of each door, and at the lockers and the crossing, there is one to look at', () => {
  for (const [k, q] of Object.entries({ start: START, ...WHERE })) assert.ok(LOW.some((s) => { const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); return d < 27 && (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d > 0.4 && sees(q, { x: s.x + Math.sin(s.yaw) * 0.3, z: s.z + Math.cos(s.yaw) * 0.3 }); }), k);
});
test('the lower ones stand on the paving, clear of the doors, and are solid', () => {
  assert.ok(LOW.length >= 6 && SCREENS.length - LOW.length === 4);
  for (const s of LOW) {
    assert.ok(open(s.x, s.z) && open(s.from.x, s.from.z), `${s.x}, ${s.z}`);
    assert.ok(screenSolid(s.x, s.z, 0.3) && !screenSolid(s.from.x, s.from.z, 0.4));
    for (const d of [...Object.values(ROOMS).map((r) => r.door), ...LOCKED]) assert.ok(Math.hypot(d.x - s.x, d.z - s.z) > 2.4, `${s.x}, ${s.z} by the door at ${d.x}, ${d.z}`);
  }
});
test('where she leads: the garage, then the laboratory, then the nearer of what is open', () => {
  const s = makeStory(), far = (m) => (k) => m[k] ?? 99;
  assert.equal(goalOf(s, far({ casino: 1 })), 'garage');
  s.do('garage');
  assert.equal(goalOf(s, far({ casino: 1 })), 'lab');
  s.do('badge'); s.do('list');
  assert.equal(goalOf(s, far({ casino: 5, flat: 9 })), 'casino');
  assert.equal(goalOf(s, far({ casino: 15, flat: 9 })), 'flat');
  s.do('ticket');
  assert.equal(goalOf(s, far({ casino: 15, lockers: 9 })), 'lockers');
  s.do('locker'); assert.equal(goalOf(s, far({})), 'casino');
  s.do('keypad', '307'); assert.equal(goalOf(s, far({})), 'lab');
});
test('begun another way round: nobody holding something is sent back to the garage, nor made to start at the laboratory', () => {
  const s = makeStory({ power: true });
  assert.ok(!s.goals().includes('garage'));
  assert.equal(goalOf(s, () => 1), 'lab');
  assert.equal(goalOf(makeStory({ ticket: true }), (k) => ({ lockers: 20, casino: 9 })[k]), 'casino');
});
test('in a room she looks to what is still to be done there, or to the way out', () => {
  const aim = (id, facts) => roomAim(id, makeStory(facts));
  assert.equal(aim('garage', {}), 'out');
  assert.equal(aim('lab', {}), 'badge'); assert.equal(aim('lab', { name: true }), 'list'); assert.equal(aim('lab', { name: true, list: true }), 'out');
  assert.equal(aim('lab', { name: true, list: true, power: true }), 'android'); assert.equal(aim('lab', { card: true, power: true, awake: true }), 'android');
  assert.equal(aim('lab', { name: true, list: true, power: true, awake: true }), 'out');
  assert.equal(aim('flat', { name: true, list: true }), 'ticket'); assert.equal(aim('flat', { ticket: true }), 'out');
  assert.equal(aim('casino', {}), 'keypad'); assert.equal(aim('casino', { power: true }), 'out');
  for (const id of Object.keys(ROOMS)) for (const f of [{}, { power: true }, { card: true }]) assert.ok(ROOMS[id].things.some((t) => t.id === aim(id, f)), id);
});

// ---- how she moves ----
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const watch = (seed, at, s = 60) => { const pose = makeGuide(rnd(seed)), out = []; for (let t = 0; t < s; t += 0.05) out.push({ t, ...pose(t, typeof at === 'function' ? at(t) : at) }); return out; };
test('near her she looks out, winks, and only then turns, a step at a time, to the way to go; then back', () => {
  const p = watch(7, { near: true, gaze: 1, view: 4 });
  let turns = 0;
  for (let i = 1; i < p.length; i++) {
    assert.ok(Math.abs(p[i].view - p[i - 1].view) <= 1);
    if (p[i - 1].view === 2 && p[i].view === 3) { turns++; assert.ok(p.some((q) => q.t < p[i].t && q.t > p[i].t - 1.6 && q.lids[1] === 1 && q.lids[0] === 0), `no wink before ${p[i].t}`); }
    assert.ok(p[i].view >= 2, 'never the wrong way');
  }
  assert.ok(turns >= 4, `${turns} turns`);
  const held = p.filter((q) => q.view === 4).length / p.length;
  assert.ok(held > 0.25 && held < 0.75, `held ${held}`);
  assert.ok(p.filter((q) => q.view === 2).every((q) => q.gaze === 1), 'her eyes on you');
});
test('never a loop: no two runs the same, nor two turns of one', () => {
  const at = { near: true, gaze: 0, view: 0 }, starts = (p) => p.filter((q, i) => i && p[i - 1].view === 2 && q.view === 1).map((q) => q.t);
  const a = starts(watch(3, at)), b = starts(watch(4, at)), gaps = a.slice(1).map((t, i) => (t - a[i]).toFixed(1));
  assert.notDeepEqual(a, b);
  assert.ok(new Set(gaps).size > gaps.length / 2);
});
test('with nobody near she only looks out: from far off a turned head would mislead; left, she turns back', () => {
  assert.ok(watch(5, { near: false, gaze: 0, view: 0 }).every((q) => q.view === 2));
  const p = watch(5, (t) => ({ near: t < 20, gaze: 0, view: 0 }));
  assert.ok(p.some((q) => q.view === 0) && p.filter((q) => q.t > 30).every((q) => q.view === 2));
});
test('no way known, or straight out: she winks and stays facing out', () => {
  for (const view of [null, 2]) { const p = watch(9, { near: true, gaze: 0, view }); assert.ok(p.every((q) => q.view === 2) && p.some((q) => q.lids[1] === 1 && q.lids[0] === 0)); }
});

test('one in each room, on a wall or a set there, and from it she turns to what is to be done', () => {
  for (const [id, r] of Object.entries(ROOMS)) {
    const s = ROOM_SCREENS[id], [w, h, d] = r.size, look = (facts) => { const t = r.things.find((k) => k.id === roomAim(id, makeStory(facts))); return sideOf(s, [s.from, t]); };
    assert.ok(Math.abs(s.x) < w / 2 && Math.abs(s.z) < d / 2 && s.y + s.h / 2 < h && s.y - s.h / 2 > 0.4, id);
    assert.notEqual(look({}), 2, id);
    assert.notEqual(look({ name: true, list: true, ticket: true, card: true, power: true }), 2, `${id}, all found`);
  }
});
test('the ways are searched for a little a frame, once each, and she turns when all that are open are known', () => {
  const s = makeStory({ garage: true, name: true, list: true }); let searches = 0, clock = 0;
  const ways = makeWays((a, b) => { searches++; return findPath(world, a, b); }, () => (clock += 0.5));   // (a slow machine: half a ms a look)
  assert.equal(ways.view(0, s), null);
  let frames = 0;
  while (ways.view(0, s) === null && frames < 5000) { ways.step(1.5); frames++; }
  assert.ok(frames > 4 && frames < 5000, `${frames} frames`);
  const near = ['flat', 'casino'].map((k) => [long(way(SCREENS[0].from, WHERE[k])), k]).sort((a, b) => a[0] - b[0])[0][1];
  assert.equal(ways.view(0, s), sideOf(SCREENS[0], way(SCREENS[0].from, WHERE[near])));
  for (let k = 0; k < 100; k++) { ways.view(0, s); ways.step(3); }
  assert.equal(searches, 2);
});
test('no way found: not known, for good, and nothing throws', () => {
  const ways = makeWays(function* () { return null; }), s = makeStory();
  for (let k = 0; k < 9; k++) { ways.view(0, s); ways.step(5); }
  assert.equal(ways.view(0, s), null);
  assert.equal(ways.view(SCREENS.findIndex((k) => !k.from), s), null);
});

// ---- 3:07 (owner, 2026-12-27: the panel's code, flashed now and then) ----
const flashes = (p) => p.reduce((all, q, i) => { if (q.time && !p[i - 1]?.time) all.push({ at: q.t, s: 0 }); if (q.time) all.at(-1).s = q.t - all.at(-1).at + 0.05; return all; }, []);
test('now and then the time flashes up, by chance: long enough to read, never as she winks or turns, near you or not', () => {
  for (const at of [{ near: true, gaze: 0, view: 4 }, { near: false, gaze: 0, view: null }]) {
    const p = watch(3, at, 600), f = flashes(p), gaps = f.slice(1).map((q, i) => q.at - f[i].at);
    assert.ok(f.length > 25 && f.length < 80, `${f.length} in 10 minutes`);
    assert.ok(f.every((q) => q.s > 0.5 && q.s < 1.2), 'how long');
    assert.ok(p.every((q) => !q.time || (q.view === 2 && !q.smile)));
    assert.ok(new Set(gaps.map((g) => g.toFixed(0))).size > 5 && Math.min(...gaps) > 4, 'never a loop, nor a flicker');
    assert.equal(p[0].time, false);
  }
  assert.notDeepEqual(flashes(watch(3, { near: true, gaze: 0, view: 4 })), flashes(watch(4, { near: true, gaze: 0, view: 4 })));
});
test('far off she is drawn but twice a second: a flash is still seen there, and still ends', () => {
  const pose = makeGuide(rnd(8)); let on = 0, longest = 0, run = 0;
  for (let t = 0; t < 600; t += 0.4) { run = pose(t, { near: false, gaze: 0, view: null }).time ? run + 1 : 0; on += run === 1; longest = Math.max(longest, run); }
  assert.ok(on > 25 && longest <= 3, `${on}, ${longest}`);
});
test("it is the panel's own code, as a clock shows it, the right way round, she behind it", () => {
  const { w, h } = VIEW, data = new Uint8Array(w * h * 4).fill(100);
  timeOver(data);
  const lit = (x, y) => data[(y * w + x) * 4] > 200, cols = [...Array(w).keys()].filter((x) => [...Array(h).keys()].some((y) => lit(x, y)));
  assert.ok(cols[0] > 0 && cols.at(-1) < w - 1 && cols.length > w * 0.6, 'big, and all on the screen');
  assert.ok(Math.abs(cols[0] + cols.at(-1) - (w - 1)) <= 1, 'in the middle');
  const rowsLit = [...Array(h).keys()].filter((y) => cols.some((x) => lit(x, y))), size = rowsLit.length / 7, text = [];
  for (let r = 0; r < 7; r++) text.push([...Array(19)].map((_, c) => (lit(cols[0] + Math.floor((c + 0.5) * size), rowsLit[0] + Math.floor((r + 0.5) * size)) ? '#' : '.')).join(''));
  assert.equal(CODE, '307');
  assert.deepEqual(text, [
    '.###.....###..#####',
    '#...#...#...#.....#',
    '....#.#.#...#....#.',
    '..##....#...#...#..',
    '....#.#.#...#..#...',
    '#...#...#...#..#...',
    '.###.....###...#...']);
  assert.ok(data[3] === 100 || data[3] === 255); assert.ok(data[0] < 60 && data[0] > 0, 'she is dim behind it');
});
test('drawn only while it flashes', () => {
  const sw = SPRITE.w * SPRITE.views, sheet = new Uint8ClampedArray(sw * SPRITE.h * 4).fill(150), draw = painter(sheet), pose = makeGuide(rnd(2))(0, { near: false, gaze: 0, view: null });
  const at = (time) => { const d = new Uint8Array(VIEW.w * VIEW.h * 4); draw(d, { ...pose, time }); return d; };
  assert.ok(at(false).every((v) => v === 150 || v === 255)); assert.ok(at(true).some((v) => v < 60));
});
test('walked far away from as it flashes, a screen is not left stuck at 3:07: it is drawn till the flash has gone, and only then left', () => {
  assert.ok(paintRate({ near: true, d: 5, time: false }) > paintRate({ near: false, d: 40, time: false }) && paintRate({ near: false, d: 40, time: false }) > 1);
  assert.equal(paintRate({ near: false, d: 90, time: false }), 0);
  const pose = makeGuide(rnd(8)); let t = 0, up = false, stuck = 0, flashed = 0;
  for (let k = 0; k < 40; k++) {
    while (!up) { t += 0.4; up = pose(t, { near: false, gaze: 0, view: null }).time; }   // (near enough to be drawn, till it flashes)
    flashed++;
    for (let due = 0, u = 0; u < 5; u += 0.05) { t += 0.05; due += 0.05 * paintRate({ near: false, d: 90, time: up }); if (due >= 1) { due--; up = pose(t, { near: false, gaze: 0, view: null }).time; } }
    if (up) stuck++;
  }
  assert.equal(flashed, 40); assert.equal(stuck, 0);
});
