// The unease put together (tokyo/unease.js): the dark, the ghosts and the step too many over whole trips, with stand-ins for
// what's drawn. Ghosts are the real ones, on stand-in figures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeUnease } from '../tokyo/unease.js';
import { makeGhosts } from '../tokyo/ghosts.js';
import { makeVisits } from '../tokyo/visits.js';
import { DARK, veilOf } from '../tokyo/dark.js';
import { ALL } from '../tokyo/glow.js';
import { makeGuide, painter } from '../tokyo/guide.js';
import { SPRITE, VIEW } from '../life/geisha.js';

const DT = 1 / 60, START = { x: 4, z: 12 };
const THREE = { Color: class {} };
const figure = (x, z) => ({ position: { x, y: 0, z }, rotation: { y: 0 }, visible: true, traverse() {} });
const people = (at) => makeGhosts(THREE, at.map(([x, z]) => ({ object: figure(x, z) })), [START], async () => null);
const CROWD = [[0, 60], [3, 60], [-3, 62], [0, -60], [3, -60], [-3, -62], [30, 0], [-30, 0]];
async function world(at = CROWD) {
  const seen = { black: 0, woke: 0, prints: [], heard: 0, cleared: 0 }, ghosts = await people(at);
  const player = { state: { ...START, yaw: 0 } }, veils = veilOf((k) => { seen.black = k; });
  const unease = makeUnease({
    player, ghosts, start: START, free: () => true, blacken: veils(), random: () => 0.1,
    prints: { lay: (p) => seen.prints.push(p), update() {}, clear() { seen.cleared++; } }, sound() { seen.heard++; },
    wakeUp() { seen.woke++; player.state = { ...START, yaw: 0 }; },
  });
  const now = { led: false, room: false, busy: false, away: false, cut: false, held: 1, arrived: true, sky: 1, eye: () => ({ x: player.state.x, y: 1.7, z: player.state.z, dx: 0, dy: 0, dz: 1, half: 0.8 }) };
  const run = (s, how = {}, walk = 0) => { let chill = 0; for (let t = 0; t < s; t += DT) { player.state.z += walk * DT; chill = unease.frame(DT, { ...now, ...how }); } return chill; };
  unease.enter();
  return { unease, ghosts, player, seen, run, veils };
}
const places = (ghosts) => ghosts.list.map((g) => [g.object.position.x, g.object.position.z, g.object.rotation.y]);

test('caught: you are moved to where you came in, once, the dark opens, and you see again', async () => {
  const w = await world();
  w.player.state.x = 40;
  w.run(DARK.sink + DARK.wait + 45 + 3);
  assert.equal(w.seen.woke, 1); assert.deepEqual([w.player.state.x, w.player.state.z], [START.x, START.z]);
  assert.ok(w.unease.gloom.k > 0.95); w.run(2); assert.equal(w.seen.black, 0); assert.equal(w.seen.woke, 1);
});
test('it is your own steps that keep it off: walking never caught, and pushing at a wall is', async () => {
  const w = await world(); w.run(120, {}, 1.4); assert.equal(w.seen.woke, 0); assert.equal(w.unease.gloom.k, 1);
  const s = await world(); s.run(70); assert.equal(s.seen.woke, 1);
});
test('it cannot close while you are led, in a room, at a door or on the roof; nor begin before the lights are up, or with nothing found', async () => {
  for (const how of [{ led: true }, { room: true }, { busy: true }, { away: true }]) {
    const w = await world(); w.run(20); w.run(120, how); assert.equal(w.seen.woke, 0, JSON.stringify(how)); assert.equal(w.unease.gloom.k, 1);
  }
  for (const how of [{ arrived: false }, { held: 0 }]) { const w = await world(); w.run(90, how); assert.equal(w.unease.gloom.on, false); }
});
test('the light is round you once the dark has begun, and round where you came in before', async () => {
  const w = await world(); w.player.state.x = 50;
  assert.deepEqual(w.unease.light(ALL), { x: START.x, z: START.z, radius: ALL, seen: ALL, sky: 1, level: 1 });
  w.run(12, {}, 1.4);
  const l = w.unease.light(ALL); assert.deepEqual([l.x, l.z], [50, w.player.state.z]); assert.ok(Math.abs(l.radius - DARK.full) < 0.5 && l.sky === 0);
  assert.equal(w.unease.light(3).radius, 3, "never past the arrival's own");
});
test('lifting off, it opens from the circle you had', async () => {
  const w = await world(); w.run(30); const was = w.unease.light(ALL).radius; assert.ok(was < 35);
  w.unease.fly(0); const l = w.unease.light(ALL);
  assert.ok(Math.abs(l.radius - was) < 1e-9 && l.sky === 0); w.unease.fly(2); assert.ok(w.unease.light(ALL).radius > was + 10);
});
test('another trip begins as the first did: no dark, no black, no prints, the flight forgotten, each ghost where it first was', async () => {
  const w = await world(), first = places(w.ghosts);
  w.run(46); w.unease.fly(3); w.unease.out({ x: 0, z: 0 }, 0, false); assert.notDeepEqual(places(w.ghosts), first); assert.ok(w.unease.gloom.k < 0.3);
  const cleared = w.seen.cleared; w.unease.enter();
  assert.equal(w.seen.cleared, cleared + 1); assert.equal(w.seen.black, 0); assert.equal(w.unease.gloom.on, false);
  assert.deepEqual(places(w.ghosts), first); assert.equal(w.unease.light(ALL).radius, ALL);
  w.run(30); const r = w.unease.light(ALL).radius; w.unease.fly(0); assert.ok(Math.abs(w.unease.light(ALL).radius - r) < 1e-9, 'its own circle, not the last trip\'s');
});
test('while you are led, no ghost you can see ever changes; out of sight, they turn to you; told where to look, you may see any of them', async () => {
  const w = await world(), first = places(w.ghosts), ahead = [0, 1, 2], behind = [3, 4, 5];
  w.player.state.z = 0; w.player.state.x = 0;
  w.run(60, { cut: true, led: true }); assert.deepEqual(places(w.ghosts), first);
  w.ghosts.list.forEach((g) => { g.object.position.z *= 0.6; });
  w.run(60, { led: true });
  for (const i of ahead) assert.equal(w.ghosts.list[i].object.rotation.y, 0, `${i} in view`);
  for (const i of behind) { const o = w.ghosts.list[i].object; assert.ok(Math.abs(o.rotation.y - Math.atan2(-o.position.x, -o.position.z)) < 1e-6, `${i} behind`); }
});
test('they gather round the door you come out of, once the dark has begun, and not while you are led', async () => {
  const w = await world(), first = places(w.ghosts), near = () => w.ghosts.list.filter((g) => Math.hypot(g.object.position.x, g.object.position.z) < 1.5).length;
  w.unease.out({ x: 0, z: 0 }, 0, false); assert.deepEqual(places(w.ghosts), first);
  w.run(1); w.unease.out({ x: 0, z: 0 }, 0, true); assert.equal(near(), 0);
  w.unease.out({ x: 0, z: 0 }, 0, false); assert.equal(near(), 7);
});
test('caught inside a ghost: it does not come after you across the city', async () => {
  const w = await world([[40, 12], ...CROWD]); w.player.state.x = 40;
  for (let t = 0; t < 70 && !w.seen.woke; t += DT) w.run(DT / 2);
  assert.equal(w.seen.woke, 1); w.run(4); assert.deepEqual([w.ghosts.list.find((g) => g.object.position.x === 40)?.object.position.z], [12]);
});
test('the step too many is laid and heard, once the dark has begun; not while led, nor on the roof', async () => {
  const w = await world(), walkAndStop = (how) => { w.run(3, how, 1.4); w.run(1.5, how); };
  walkAndStop({}); assert.equal(w.seen.prints.length, 1); assert.equal(w.seen.heard, 1);
  walkAndStop({ led: true }); walkAndStop({ away: true }); assert.equal(w.seen.prints.length, 1);
});
test('going in at a door as it closes: the view only gets blacker till you are in, and then only clearer', async () => {
  for (const from of [0.2, 0.5, 0.9, 0.97]) {
    const w = await world(); let room = null; const blacks = [];
    const visits = makeVisits({ ids: ['flat'], load: async () => ({}), veil: w.veils(), onIn: (r) => { room = r; }, onOut() {}, onFail(e) { throw e; } });
    for (let i = 0; i < 6000 && w.seen.black < from; i++) w.run(DT / 2);
    visits.start('flat'); let inAt = null;
    for (let i = 0; i < 300; i++) { visits.step(DT); if (room && inAt === null) inAt = i; w.run(DT / 2, { room: !!room, busy: visits.busy }); blacks.push(w.seen.black); await null; }
    assert.ok(inAt > 10, `in at ${inAt}`); assert.equal(w.seen.woke, 0); assert.equal(blacks.at(-1), 0);
    for (let i = 1; i < 300; i++) assert.ok(i < inAt ? blacks[i] >= blacks[i - 1] - 1e-9 : i === inAt || blacks[i] <= blacks[i - 1] + 1e-9, `from ${from}, frame ${i}: ${blacks[i - 1]} to ${blacks[i]}`);
  }
});
test("her screens without her picture: nothing is painted, and nothing throws", () => {
  const data = new Uint8Array(16); assert.equal(painter(null)(data, { view: 2 }), false); assert.ok(data.every((v) => v === 0));
});
test('and with it, she is', () => {
  const w = SPRITE.w * SPRITE.views, sheet = new Uint8ClampedArray(w * SPRITE.h * 4).fill(200), data = new Uint8Array(VIEW.w * VIEW.h * 4);
  assert.equal(painter(sheet)(data, makeGuide(() => 0.5)(0, { near: false, gaze: 0, view: null })), true); assert.ok(data.filter((v) => v === 200).length > 1000);
});
test('the first thing found, in a room: they are at its door as you come out, that first time too', async () => {
  const w = await world(); w.run(5, { held: 0 }); w.run(1, { room: true, held: 0 }); w.run(1, { room: true });
  w.unease.out({ x: 0, z: 0 }, 0, false);
  assert.equal(w.ghosts.list.filter((g) => Math.hypot(g.object.position.x, g.object.position.z) < 1.5).length, 7);
});

const MANY = [...CROWD, ...Array.from({ length: 16 }, (_, i) => [50 + i, 50])];
const about = (w, m, n = 0) => w.ghosts.list.filter((g) => { const d = Math.hypot(g.object.position.x - w.player.state.x, g.object.position.z - w.player.state.z); return d >= n && d < m; }).length;
test('out of a room with something found: some at the door, and the others about you, walking to you; more of them the more you have', async () => {
  const came = [];
  for (const held of [1, 2, 3]) {
    const w = await world(MANY); w.run(1, { held }); w.run(1, { room: true, held });
    w.player.state = { x: 0, z: 0, yaw: 0 }; w.unease.out({ x: 0, z: 0 }, 0, false);
    assert.equal(about(w, 1.5), 7); const others = about(w, 18.5, 5); assert.ok(others >= 5, `${others}`); came.push(others);
    const far = () => w.ghosts.list.map((g) => Math.hypot(g.object.position.x, g.object.position.z)).filter((d) => d > 1.5 && d < 30).reduce((a, b) => a + b, 0), was = far();
    w.run(3, { held }); assert.ok(far() < was - 2 * others, 'coming'); assert.equal(about(w, 1.5), 7, 'those at the door wait');
    w.run(20, { held }); assert.equal(about(w, 18.5, 5), 0); assert.ok(about(w, 5) >= 7 + others);
  }
  assert.ok(came[0] < came[1] && came[1] < came[2]);
});
test('stand still in the dark and they come; led, none does', async () => {
  const at = [[10, 12], [4, 20], [-4, 12], [4, 2], [12, 20], [-6, 4]];
  const w = await world(at); w.run(45); assert.ok(about(w, 3) >= 3, `${about(w, 3)}`);
  const l = await world(at), first = places(l.ghosts).map((p) => p.slice(0, 2)); l.run(45, { led: true }); assert.deepEqual(places(l.ghosts).map((p) => p.slice(0, 2)), first);
});
