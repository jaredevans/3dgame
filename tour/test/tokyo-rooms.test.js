// Tokyo's rooms as they're laid out (tour/tokyo/rooms.js): you can walk to everything in them, and out again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, SIZES, roomWorld, thingNear, outline } from '../tokyo/rooms.js';
import { TOKYO, layClear, layMoved, walkable } from '../tokyo/place.js';
import { findPath, PATH } from '../autopath.js';
import { FOOT_VIEW, footCamera, insideRoom } from '../foot-view.js';

const run = (job) => { let r; do r = job.next(); while (!r.done); return r.value; };
const way = (w, a, b) => run(findPath(w, a, b, { cell: 0.25, clear: 0.05, margin: 4 }));
const all = Object.entries(ROOMS);

test('the four rooms, each with a door in the street', () => {
  assert.deepEqual(Object.keys(ROOMS), ['garage', 'lab', 'flat', 'casino']);
  for (const [id, r] of all) for (const v of [r.door.x, r.door.z, r.door.yaw, r.enter.x, r.enter.z, r.enter.yaw]) assert.ok(Number.isFinite(v), id);
});
for (const [id, r] of all) {
  const w = roomWorld(r), at = r.enter;
  test(`${id}: you come in clear of everything, and turned to it`, () => {
    assert.equal(w.inBounds(at.x, at.z), true); assert.equal(w.blocked(at.x, at.z, 0.4), null);
    const cam = footCamera({ ...at, y: 0 }, { yaw: 0, pitch: FOOT_VIEW.pitch }, () => 0, w.view.distance), p = insideRoom(cam.pos, cam.target, w.view.box);
    assert.ok(Math.hypot(p.x - cam.target.x, p.z - cam.target.z) > 1.6, 'the camera is in your head');
  });
  test(`${id}: everything in it can be walked to and used, and the way out from there`, () => {
    for (const t of r.things) {
      const spot = nextTo(w, r, t);
      assert.ok(spot, `${t.id}: nowhere to stand`);
      assert.equal(thingNear(r, spot)?.id, t.id, `${t.id}: something else answers there`);
      assert.ok(way(w, at, spot)?.points?.length, `${t.id}: no way to it`);
      assert.ok(way(w, spot, at)?.points?.length, `${t.id}: no way back`);
    }
    assert.ok(r.things.some((t) => t.id === 'out'));
  });
  test(`${id}: every prop is inside its walls, of a known size, and not in another`, () => {
    const [W, H, D] = r.size;
    assert.ok(H >= 3.2);
    const solid = [];
    for (const p of r.props) {
      assert.ok(SIZES[p.id], p.id);
      const o = outline(p, true);
      for (const [x, z] of o) assert.ok(Math.abs(x) <= W / 2 + 0.02 && Math.abs(z) <= D / 2 + 0.02, `${p.id} at ${p.x},${p.z} sticks out: ${x.toFixed(2)},${z.toFixed(2)}`);
      if (!p.y && p.solid !== false) solid.push([p, outline(p)]);
    }
    for (const [i, [p, a]] of solid.entries()) for (const [q, b] of solid.slice(i + 1)) assert.ok(!overlap(a, b), `${p.id} in ${q.id}`);
  });
}
// a place to stand by a thing, from which it's the one that answers
function nextTo(w, r, t) {
  for (let d = 0; d < t.r; d += 0.1) for (let k = 0; k < 24; k++) {
    const p = { x: t.x + Math.sin(k * Math.PI / 12) * d, z: t.z + Math.cos(k * Math.PI / 12) * d };
    if (w.inBounds(p.x, p.z) && !w.blocked(p.x, p.z, 0.4) && thingNear(r, p)?.id === t.id) return p;
  }
  return null;
}
const overlap = (a, b) => [a, b].every((o) => o.every(([x, z], i) => {
  const [X, Z] = o[(i + 1) % 4], n = [Z - z, x - X], on = (pts) => pts.map((p) => p[0] * n[0] + p[1] * n[1]);
  return Math.max(...on(a)) > Math.min(...on(b)) + 1e-6 && Math.max(...on(b)) > Math.min(...on(a)) + 1e-6;
}));
test('the keypad is on the back of the machine: not to be used from its front', () => {
  const r = ROOMS.casino, slot = r.props.find((p) => p.lit);
  assert.equal(thingNear(r, { x: slot.x, z: slot.z + 0.9 })?.id, undefined);
});
test('the helicopter stands clear of the shutter and the walls, its nose to the shutter', () => {
  const r = ROOMS.garage, h = r.props.find((p) => p.id.startsWith('helicopter')), xs = outline(h, true).map((p) => p[0]);
  assert.ok(Math.min(...xs) > -r.size[0] / 2 + 0.5);
  assert.ok(Math.abs(Math.sin(h.yaw) + 1) < 1e-9);
  assert.ok(r.shutter.w >= 9.5 && r.shutter.h >= 4.5 && r.shutter.h < r.size[1]);
});

// ---- the garage's site in the street (place.js) ----
test("the garage's site is cleared of all that stands on it or over its edge, but the paving", () => {
  const rows = [{ part: 'plaza-granite-tile', x: 18, z: 18 }, { part: 'ginkgo-street-tree', x: 32, z: 18 }, { part: 'subway-entrance', x: 30, z: 28 }, { part: 'granite-plaza-bench', x: 20, z: 21 }, { part: 'ginkgo-street-tree', x: 40, z: 18 }, { part: '_terrain', x: 20, z: 20 }];
  assert.deepEqual(layClear(rows, TOKYO.garage).map((r) => r.part + r.x), ['plaza-granite-tile18', 'ginkgo-street-tree40', '_terrain20']);
  assert.equal(layClear(rows, undefined), rows);
});
test('nobody walks through the garage: all of it is solid from the street, and you can stand at its door', () => {
  const w = walkable({ kitPlace: { surfaceAt: () => 'tile' }, blocked: () => null }), g = TOKYO.garage, d = ROOMS.garage.door;
  assert.equal(w.blocked(22, 22, 0.35), 'garage');
  assert.equal(w.blocked(g.x0 - 0.2, 20, 0.35), 'garage');
  assert.equal(w.blocked(d.x + Math.sin(d.yaw) * 1.2, d.z + Math.cos(d.yaw) * 1.2, 0.35), null);
  assert.equal(w.blocked(g.x0 - 0.6, 20, 0.35), null);
});
test('the footbridge on the way to the lab is walked under: only its posts and its stairs are in your way', () => {
  assert.ok(TOKYO.passable.includes('pedestrian-footbridge'));   // (the kit's own outline of it closes the whole road)
  const w = walkable({ kitPlace: { surfaceAt: () => 'tile' }, blocked: () => null });
  for (let x = -1; x <= 9; x += 0.5) for (let z = -36; z <= -20; z += 0.5) if (x > -0.6 && x < 8.6) assert.equal(w.blocked(x, z, 0.35), null, `${x},${z}`);
  for (const [x, z] of [[-1.5, -32.7], [9.5, -32.7], [-3, -26.7], [11, -26.7], [-3, -24], [11, -23]]) assert.equal(w.blocked(x, z, 0.35), 'pedestrian-footbridge', `${x},${z}`);
});
test("the lanterns and the lamp that stood before the casino's door are moved along; nothing else is", () => {
  const rows = [{ part: 'hanging-lantern-string', x: -44, z: 10.6, ry: -180 }, { part: 'hanging-lantern-string', x: -44, z: -2.6 }, { part: 'avenue-street-light', x: -40, z: 8.6 }, { part: 'avenue-street-light', x: -40, z: 0.4 }];
  const now = layMoved(rows, TOKYO.moved), d = ROOMS.casino.door;
  assert.equal(now[0].ry, -180); assert.deepEqual([now[1], now[3]], [rows[1], rows[3]]); assert.equal(rows[0].x, -44);
  assert.ok(now[0].x + 4.17 < d.x - 2 && now[0].x - 4.17 > -52, 'the string (8.34 m long) is clear of the porch and its sign');
  assert.ok(Math.abs(now[2].x - d.x) > 2.5);
  assert.equal(layMoved(rows, undefined), rows);
});
test("the staff list on the lab's wall can't be read from where you stand: E is for that (owner, 2026-12-27)", () => {
  const { list, things } = ROOMS.lab, px = 1440 / (2 * Math.tan(Math.PI / 6));   // (px a m, 1 m off, on a big screen)
  assert.ok((list.print * px) / 2.5 < 7, 'its print is too small'); assert.ok((list.heading * px) / 5 > 12, 'but you can see what it is');
  assert.match(things.find((t) => t.id === 'list').prompt, /^Read/);
});
