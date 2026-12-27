// What Tokyo's ghosts do while nobody looks (tokyo/ghosts.js), and the step too many (tokyo/steps.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inView, restless, spread, ring } from '../tokyo/ghosts.js';
import { makeSteps, wetAt, DRY } from '../tokyo/steps.js';
import { ROOMS } from '../tokyo/rooms.js';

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
