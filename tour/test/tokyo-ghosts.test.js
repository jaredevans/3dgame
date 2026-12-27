// What Tokyo's ghosts do while nobody looks (tokyo/ghosts.js), and the step too many (tokyo/steps.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inView, restless, spread, ring, bold, setsOff, follow, walkedThrough, approach, makeGhosts } from '../tokyo/ghosts.js';
import { makeSteps, wetAt, DRY } from '../tokyo/steps.js';
import { ROOMS, before } from '../tokyo/rooms.js';

const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// an eye at (0, 1.7, 0) looking along `yaw`, as wide as the camera's corners
const eye = (yaw = 0, half = 0.8) => ({ x: 0, y: 1.7, z: 0, dx: Math.sin(yaw), dy: 0, dz: Math.cos(yaw), half });
test('seen: anything in the picture, or by its edge, or close by; not what is well behind you', () => {
  assert.ok(inView(eye(), { x: 0, z: 20 }));
  for (const a of [0.8, 0.84, -0.8]) assert.ok(inView(eye(), { x: 20 * Math.sin(a), z: 20 * Math.cos(a) }), `${a}`);
  assert.ok(!inView(eye(), { x: 0, z: -20 }) && !inView(eye(), { x: 20, z: -3 }));
  assert.ok(inView(eye(), { x: 0, z: -3 }), 'close behind');
});
test('one changes only after it has been out of sight a while; seen, it is as still as before', () => {
  const s = {}, r = rnd(5);
  for (let t = 0; t < 120; t += 0.05) assert.equal(restless(s, 0.05, false, r), false);
  let first = null;
  for (let t = 0; t < 60 && first === null; t += 0.05) if (restless(s, 0.05, true, r)) first = t;
  assert.ok(first >= 0.5, `${first}`);
  // a glance away and back, over and over: never in the first half second of a glance
  const g = {}; let away = 0;
  for (let t = 0; t < 200; t += 0.05) { const hidden = (t % 1) < 0.5; away = hidden ? away + 0.05 : 0; if (restless(g, 0.05, hidden, r)) assert.fail(`after ${away}`); }
});
test('a ring of them at the door you come out of: none on you, and no way out but through one', () => {
  for (const [id, { door }] of Object.entries(ROOMS)) {
    const at = { x: door.x + Math.sin(door.yaw) * 1.5, z: door.z + Math.cos(door.yaw) * 1.5 }, all = ring(at, door.yaw, () => true);
    assert.ok(all.length >= 5 && all.length <= 8, id);
    for (const g of all) {
      assert.ok(Math.hypot(g.x - at.x, g.z - at.z) > 0.9);
      assert.ok(Math.abs(Math.atan2(at.x - g.x, at.z - g.z) - g.yaw) < 1e-6, 'facing you');
    }
    for (let a = -2; a <= 2; a += 0.02) {
      let least = 9;
      for (let d = 0; d < 4; d += 0.05) { const x = at.x + Math.sin(door.yaw + a) * d, z = at.z + Math.cos(door.yaw + a) * d; least = Math.min(least, ...all.map((g) => Math.hypot(g.x - x, g.z - z))); }
      assert.ok(least < 0.45, `${id}, ${a.toFixed(2)}: ${least}`);
    }
  }
  assert.equal(ring({ x: 0, z: 0 }, 0, () => false).length, 0, 'none in a wall');
});
test('those kept are by every place you go, not only where you come in', () => {
  const at = []; for (let i = 0; i < 60; i++) at.push({ x: (i % 10) * 10, z: Math.floor(i / 10) * 10 });
  const places = [{ x: 0, z: 0 }, { x: 90, z: 50 }, { x: 90, z: 0 }], kept = spread(at, places, 24);
  assert.equal(new Set(kept).size, 24);
  for (const p of places) assert.ok(kept.filter((i) => Math.hypot(at[i].x - p.x, at[i].z - p.z) < 25).length >= 4);
  assert.equal(spread(at.slice(0, 5), places, 24).length, 5);
});
test('sometimes, when you stop, there is one step more behind you, and its print', () => {
  const s = makeSteps(rnd(11)), you = { x: 0, z: 0, yaw: 0 }; let prints = 0, stops = 0;
  for (let k = 0; k < 40; k++) {
    for (let t = 0; t < 3; t += 0.05) { you.z += 0.12; assert.equal(s(0.05, you), null, 'not while you walk'); }
    let here = 0; stops++;
    for (let t = 0; t < 4; t += 0.05) { const p = s(0.05, you); if (p) { here++; assert.ok(t > 0.25 && t < 1.2, `${t}`); assert.ok(p.z < you.z - 0.4 && p.z > you.z - 1.6 && Math.abs(p.x - you.x) < 0.4); } }
    assert.ok(here <= 1); prints += here;
  }
  assert.ok(prints > 8 && prints < 32, `${prints} of ${stops}`);
});
test('not for a shuffle, nor when you are set down somewhere else', () => {
  const s = makeSteps(() => 0), you = { x: 0, z: 0, yaw: 0 };
  for (let k = 0; k < 30; k++) { you.z += 0.05; assert.equal(s(0.05, { ...you }), null); for (let t = 0; t < 2; t += 0.05) assert.equal(s(0.05, { ...you }), null); you.z = 0; }
  you.x = 60; for (let t = 0; t < 3; t += 0.05) assert.equal(s(0.05, { ...you }), null);
});
test('a print shines as it is made, is plain to see for a good while, and dries away without a jump', () => {
  assert.ok(wetAt(0).shine > 3 * wetAt(3).shine);
  for (let t = 0; t < 20; t += 0.5) assert.ok(wetAt(t).opacity > 0.6 && wetAt(t).shine > 0.1, `${t}`);
  assert.equal(wetAt(DRY).opacity, 0);
  for (let t = 0; t < DRY; t += 0.05) { const a = wetAt(t), b = wetAt(t + 0.05); assert.ok(a.opacity >= b.opacity && a.opacity - b.opacity < 0.05 && a.shine - b.shine < 0.2); }
});

test('coming out with your back to the door you see the street, and who is in it: seen from behind its wall, a door is not there', () => {
  for (const { door } of Object.values(ROOMS)) {
    const at = (m, aside = 0) => ({ x: door.x + Math.sin(door.yaw) * m + Math.cos(door.yaw) * aside, z: door.z + Math.cos(door.yaw) * m - Math.sin(door.yaw) * aside });
    assert.ok(before(door, at(0.3)) && before(door, at(9, 5)) && !before(door, at(-0.3)) && !before(door, at(-2.5, 1)));
  }
});

// ---- the darker it is, the freer they are (owner, 2026-12-27) ----
test('before the dark they are as they were: 2 s after you, and none sets off by itself; the darker, the longer, the further off, the more, the oftener', () => {
  const none = bold(0); assert.equal(none.follow, 2); assert.equal(none.many, 0);
  let b = bold(0.05); assert.ok(b.many >= 2);
  for (let k = 0.1; k <= 1; k += 0.05) { const a = bold(k); assert.ok(a.follow > b.follow && a.many >= b.many && a.reach > b.reach && a.walk > b.walk && a.rest < b.rest, `${k}`); b = a; }
  assert.ok(bold(1).follow >= 10 && bold(1).many >= 12 && bold(1).reach < 36 && bold(1).rest > 0.5);
  const s = {}; walkedThrough(s, { x: 0, z: 0 }, { x: 0, z: 0 }, 9); walkedThrough(s, { x: 0, z: 0 }, { x: 0, z: 1 }, 9); assert.equal(s.left, 9);
});
test('one sets off by chance, when you are within its reach and not already by it; one at a door waits for you to go', () => {
  const at = (dark, d, state = {}, r = rnd(4)) => { for (let t = 0; t < 200; t += 0.05) if (setsOff(state, 0.05, bold(dark), d, r)) return t; return null; };
  assert.ok(at(0.4, 8) > 1); assert.ok(at(1, 8) < at(0.2, 8)); assert.notEqual(at(0.4, 8, {}, rnd(4e8)), at(0.4, 8, {}, rnd(9e8)));
  assert.equal(at(0, 3), null); assert.equal(at(0.4, 35), null); assert.equal(at(0.4, 0.9), null);
  assert.equal(at(1, 3, { guard: true }), null); assert.ok(at(1, 9, { guard: true }) !== null, 'you have gone: it comes after you');
});
test('it goes round what is in its way, never through it, and does not dither', () => {
  for (const side of [1, -1]) {
    const g = { x: 0, z: 0 }, s = { left: 60, side }, you = { x: 0.3, z: 12 }, free = (x, z) => !(Math.abs(x) < 3 && z > 4 && z < 6);
    let far = 0;
    for (let t = 0; t < 40; t += 1 / 60) { const was = { ...g }; far += follow(s, g, you, 1 / 60, free); assert.ok(free(g.x, g.z)); assert.ok(Math.hypot(g.x - was.x, g.z - was.z) < 0.02); }
    assert.ok(Math.hypot(g.x - you.x, g.z - you.z) < 1, `${g.x}, ${g.z}`); assert.ok(far < 22, `${far} m`);
  }
});
test('the others, as you come out: some way off, before the door, apart, facing you and with a clear way to you', () => {
  for (const { door } of Object.values(ROOMS)) {
    const at = { x: door.x + Math.sin(door.yaw) * 1.5, z: door.z + Math.cos(door.yaw) * 1.5 }, wall = (x, z) => Math.hypot(x - at.x - 5 * Math.sin(door.yaw + 0.8), z - at.z - 5 * Math.cos(door.yaw + 0.8)) > 1.2;
    const all = approach(at, door.yaw, wall, 8, rnd(6)); assert.equal(all.length, 8);
    all.forEach((g, i) => {
      const d = Math.hypot(g.x - at.x, g.z - at.z); assert.ok(d >= 6 && d <= 18);
      assert.ok(Math.cos(Math.atan2(g.x - at.x, g.z - at.z) - door.yaw) > 0.1, 'not behind the wall you came through');
      assert.ok(Math.abs(Math.sin((Math.atan2(at.x - g.x, at.z - g.z) - g.yaw) / 2)) < 1e-6);
      for (let k = 0; k <= 1; k += 0.05) assert.ok(wall(at.x + (g.x - at.x) * k, at.z + (g.z - at.z) * k));
      for (const h of all.slice(i + 1)) assert.ok(Math.hypot(g.x - h.x, g.z - h.z) > 1);
    });
  }
  assert.equal(approach({ x: 0, z: 0 }, 0, () => false, 8, rnd(1)).length, 0);
});
const crowd = (at, seed = 3) => makeGhosts({ Color: class {} }, at.map(([x, z]) => ({ object: { position: { x, y: 0, z }, rotation: { y: 0 }, visible: true, traverse() {} } })), [{ x: 0, z: 0 }], async () => null, rnd(seed));
const spots = (g) => g.list.map((k) => ({ ...k.object.position, yaw: k.object.rotation.y }));
test('in the dark those about you come to you, seen or not: at a walk, turning no faster than one turns, and never into each other or you', async () => {
  const at = []; for (let i = 0; i < 20; i++) at.push([Math.sin(i) * (5 + i), Math.cos(i) * (5 + i)]);
  const g = await crowd(at), you = { x: 0, z: 0 }, near = () => spots(g).filter((p) => Math.hypot(p.x, p.z) < 3).length; assert.equal(near(), 0);
  let was = spots(g), most = 0;
  for (let t = 0; t < 60; t += 1 / 60) {
    g.update(you, 1 / 60, 1, () => true, eye(), 1);
    const now = spots(g); let moving = 0;
    now.forEach((p, i) => {
      const d = Math.hypot(p.x - was[i].x, p.z - was[i].z); moving += d > 0; assert.ok(d < 1.06 / 60, `${d}`);
      if (inView(eye(), was[i])) assert.ok(Math.abs(Math.sin((p.yaw - was[i].yaw) / 2)) < 0.03, 'no jerk');
      assert.ok(Math.hypot(p.x, p.z) > 0.85);
      if (d) for (let j = 0; j < now.length; j++) if (j !== i) assert.ok(Math.hypot(p.x - now[j].x, p.z - now[j].z) > 0.6 || Math.hypot(was[i].x - was[j].x, was[i].z - was[j].z) <= 0.75);
    });
    most = Math.max(most, moving); was = now;
  }
  assert.ok(near() >= 8, `${near()} came`); assert.ok(most <= bold(1).many && most > 5, `${most} at once`);
});
test('with no dark, in one minute, not one of them moves', async () => {
  const g = await crowd([[3, 6], [-5, 9], [8, 12]]), first = spots(g);
  for (let t = 0; t < 60; t += 0.05) g.update({ x: 0, z: 0 }, 0.05, 1, () => true, null, 0);
  assert.deepEqual(spots(g), first);
});
