// The camera in a room (foot-view.js insideRoom, and a world's view.distance): it stays in there with you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOOT_VIEW, footCamera, insideRoom, overYou } from '../foot-view.js';

const box = { min: { x: -4, y: 0.2, z: -5 }, max: { x: 4, y: 3, z: 5 } }, head = { x: 0, y: 1.6, z: 4 };
const inside = (p) => ['x', 'y', 'z'].every((k) => p[k] >= box.min[k] - 1e-9 && p[k] <= box.max[k] + 1e-9);
test('behind a wall or over the ceiling, it comes in along the line to you', () => {
  for (const p of [{ x: 0, y: 2.6, z: 7 }, { x: 0, y: 5, z: 4.5 }, { x: 9, y: 9, z: 9 }]) {
    const q = insideRoom(p, head, box);
    assert.ok(inside(q), JSON.stringify(q));
    const k = Math.hypot(q.x - head.x, q.y - head.y, q.z - head.z) / Math.hypot(p.x - head.x, p.y - head.y, p.z - head.z);
    for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(q[a] - (head[a] + (p[a] - head[a]) * k)) < 1e-9);
  }
});
test('in the room already, it stays where it is', () => {
  assert.deepEqual(insideRoom({ x: 1, y: 2, z: 2 }, head, box), { x: 1, y: 2, z: 2 });
});
test('a world can have it stand closer; with nothing said it is the tour\'s own', () => {
  const p = { x: 0, y: 0, z: 0, yaw: 0 }, v = { yaw: 0, pitch: FOOT_VIEW.pitch }, away = (c) => Math.hypot(c.pos.x - c.target.x, c.pos.y - c.target.y, c.pos.z - c.target.z);
  assert.ok(Math.abs(away(footCamera(p, v)) - FOOT_VIEW.distance) < 1e-9);
  assert.ok(Math.abs(away(footCamera(p, v, undefined, 3.2)) - 3.2) < 1e-9);
});
test('with your back to a wall there is no room behind you: then you see past yourself, not the inside of your head', () => {
  assert.equal(overYou({ x: 0, y: 1.8, z: 0.5 }, { x: 0, y: 1.6, z: 0 }), true);
  assert.equal(overYou({ x: 0, y: 2.6, z: 1.5 }, { x: 0, y: 1.6, z: 0 }), false);
});
