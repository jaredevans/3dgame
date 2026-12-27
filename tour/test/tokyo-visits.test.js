// Going into Tokyo's rooms and out again (tour/tokyo/visits.js), and what there is to use in its streets (rooms.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeVisits, clearSpot } from '../tokyo/visits.js';
import { ROOMS, LOCKED, LOCKERS, streetThing } from '../tokyo/rooms.js';
import { makeStory } from '../tokyo/story.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
function setUp(load) {
  const log = [], veil = [];
  const v = makeVisits({ ids: ['lab', 'flat'], load, veil: (k) => veil.push(k), onIn: (room, id) => log.push(`in ${id}`), onOut: (id) => log.push(`out ${id}`), onFail: (err, id) => log.push(`fail ${id}: ${err.message}`) });
  const run = async (s) => { for (let t = 0; t < s; t += 0.1) { v.step(0.1); await tick(); } };
  return { v, log, veil, run };
}
test('in through the black, out through it, and a room is built once', async () => {
  let built = 0;
  const { v, log, veil, run } = setUp(async (id) => { built++; return { id }; });
  assert.equal(v.start('lab'), true);
  assert.equal(v.busy, true);
  await run(2);
  assert.deepEqual([v.room, v.busy], ['lab', false]);
  assert.equal(veil.at(-1), 0);
  assert.equal(v.leave(), true); await run(2);
  assert.equal(v.room, null); assert.equal(v.busy, false);
  v.start('lab'); await run(2);
  assert.deepEqual(log, ['in lab', 'out lab', 'in lab']); assert.equal(built, 1);
});
test('one door at a time: another E as it opens does nothing', async () => {
  const { v, log, run } = setUp(async (id) => ({ id }));
  v.start('lab');
  assert.equal(v.start('lab'), false); assert.equal(v.start('flat'), false); assert.equal(v.leave(), false);
  await run(2);
  assert.equal(v.start('flat'), false);   // (from inside another)
  assert.deepEqual(log, ['in lab']);
});
test("a room that won't load leaves you in the street, seeing again, and can be tried once more", async () => {
  let n = 0;
  const { v, log, veil, run } = setUp(async (id) => { if (!n++) throw new Error('no net'); return { id }; });
  v.start('lab'); await run(2);
  assert.deepEqual(log, ['fail lab: no net']);
  assert.equal(v.room, null); assert.equal(v.busy, false); assert.equal(veil.at(-1), 0);
  v.start('lab'); await run(2);
  assert.deepEqual(log, ['fail lab: no net', 'in lab']);
});
test('while a room loads it says so', async () => {
  let go; const { v, run } = setUp(() => new Promise((r) => { go = r; }));
  v.start('lab'); await run(1); assert.equal(v.opening, true);
  go({}); await run(1); assert.equal(v.opening, false);
});

test('the street: each room\'s door, the lockers and the locked doors answer where you stand; nothing in the open', () => {
  for (const [id, r] of Object.entries(ROOMS)) {
    const t = streetThing({ x: r.door.x + Math.sin(r.door.yaw) * 1.5, z: r.door.z + Math.cos(r.door.yaw) * 1.5 });
    assert.equal(t?.room, id);
    assert.equal(streetThing({ x: r.door.x - Math.sin(r.door.yaw), z: r.door.z - Math.cos(r.door.yaw) })?.room, undefined);
  }
  assert.equal(streetThing(LOCKERS)?.do, 'locker');
  assert.ok(LOCKED.length >= 6);
  for (const d of LOCKED) assert.equal(streetThing({ x: d.x + Math.sin(d.yaw), z: d.z + Math.cos(d.yaw) })?.locked, true);
  assert.equal(streetThing({ x: 4, z: 4 }), null);
});
test('the story has something to say about everything that can be used', () => {
  const s = makeStory();
  for (const r of Object.values(ROOMS)) for (const t of r.things) if (t.id !== 'out') assert.ok(s.do(t.do, '').text, t.do);
  assert.ok(s.do('locked').text);
});
test('coming out, you stand clear of whatever is by the door', () => {
  const free = (x, z) => Math.hypot(x, z) > 0.8;   // (something 0.8 m round stands just there)
  const p = clearSpot({ x: 0, z: 0 }, free);
  assert.ok(free(p.x, p.z) && Math.hypot(p.x, p.z) < 1.3);
  assert.deepEqual(clearSpot({ x: 5, z: 5 }, free), { x: 5, z: 5 });
  assert.deepEqual(clearSpot({ x: 1, z: 2 }, () => false), { x: 1, z: 2 });   // (nowhere: as good as any)
});
test('every room\'s door in the street can be told for one: each has its name to go over it', () => {
  assert.deepEqual(Object.values(ROOMS).map((r) => r.sign), ['GARAGE', 'LABORATORY', 'RESIDENCE', 'CASINO']);
});
test("a room's door answers from a step before its porch, not only from in it", () => {
  for (const [id, r] of Object.entries(ROOMS)) for (const [d, there] of [[0.8, true], [2.3, true], [2.7, false]]) {
    assert.equal(streetThing({ x: r.door.x + Math.sin(r.door.yaw) * d, z: r.door.z + Math.cos(r.door.yaw) * d })?.room === id, there, `${id} ${d}`);
  }
});
