// The dark in the other Tokyo (tokyo/dark.js): it closes on whoever lingers, and never on whoever keeps moving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DARK, makeDark, veilOf } from '../tokyo/dark.js';
import { twitchAt } from '../tokyo/clocks.js';
import { ALL } from '../tokyo/glow.js';
import { liftAt, flightAt, PARK, TOWER } from '../tokyo/flight.js';

const DT = 1 / 60, STEP = 2.4 * DT;
// s seconds of it, at(t) -> what it's told -> when it caught you, or null
const run = (dark, s, at) => { for (let t = 0; t < s; t += DT) if (dark.step(DT, { moved: 0, safe: false, held: 1, ...at(t) }) === 'caught') return t; return null; };
const begun = () => { const d = makeDark(); d.begin(); run(d, DARK.sink + DARK.wait, () => ({ moved: STEP })); return d; };

test('until the first item there is none of it', () => {
  const d = makeDark();
  assert.equal(run(d, 300, () => ({ held: 0 })), null);
  assert.equal(d.radius, ALL); assert.equal(d.sky, 1); assert.equal(d.blind, 0); assert.equal(d.on, false);
});
test('it sinks over some seconds, not at once; then it is a circle round you', () => {
  const d = makeDark(); d.begin();
  let last = d.radius;
  for (let t = 0; t < DARK.sink; t += DT) { d.step(DT, { moved: STEP, safe: false, held: 1 }); assert.ok(d.radius <= last + 1e-9 && last - d.radius < 4, `${last} to ${d.radius}`); last = d.radius; }
  assert.ok(Math.abs(d.radius - DARK.full) < 0.5); assert.equal(d.sky, 0);
});
test('standing still, it takes about 45 s to close; less with each item you hold, but never under 25', () => {
  const still = (held) => run(begun(), 90, () => ({ held }));
  const [a, b, c] = [1, 2, 3].map(still);
  assert.ok(Math.abs(a - 45) < 4, `${a}`);
  assert.ok(b < a - 2 && c < b - 2 && c > 25, `${a} ${b} ${c}`);
});
test('it never catches anyone who keeps moving, nor one who walks 5 s and looks round for 10', () => {
  for (const held of [1, 2, 3]) {
    assert.equal(run(begun(), 600, () => ({ moved: STEP, held })), null);
    const d = begun(); let least = 99;
    assert.equal(run(d, 600, (t) => { least = Math.min(least, d.radius); return { moved: t % 15 < 5 ? STEP : 0, held }; }), null);
    assert.ok(least > 8, `down to ${least}`);
  }
});
test('walking against a wall, or turning on the spot, is standing still', () => {
  assert.ok(run(begun(), 90, () => ({ moved: 0.0008 })) < 50);
});
test('rooms are safe, and it waits a little when you come out', () => {
  const d = begun();
  run(d, 20, () => ({}));
  const was = d.radius;
  assert.equal(run(d, 300, () => ({ safe: true })), null);
  assert.ok(d.radius >= was);
  const out = d.radius;
  run(d, DARK.wait - 0.2, () => ({}));
  assert.ok(d.radius >= out - 1e-6);
  run(d, 4, () => ({})); assert.ok(d.radius < out);
});
test('caught: black first, then told once; waking, all of the circle is back, and it waits', () => {
  const d = begun();
  const t = run(d, 90, () => ({}));
  assert.ok(t > 0 && d.blind === 1);
  d.wake();
  assert.ok(d.radius > DARK.full - 0.5);
  run(d, 0.3, () => ({})); assert.ok(d.blind < 1 && d.blind > 0);
  assert.equal(run(d, 20, () => ({})), null); assert.equal(d.blind, 0);
});
test('moving as the last light goes, you get away', () => {
  const d = begun();
  while (d.radius > 0.4) d.step(DT, { moved: 0, safe: false, held: 1 });
  assert.equal(run(d, 5, () => ({ moved: STEP })), null);
  assert.ok(d.radius > 5 && d.blind === 0);
});
test('a slow frame, or a long one, changes none of that', () => {
  const d = begun(); let t = 0;
  while (t < 90 && d.step(0.1, { moved: 0, safe: false, held: 1 }) !== 'caught') t += 0.1;
  assert.ok(Math.abs(t - 45) < 4);
});
test("the clocks' second hands twitch where they are, under three times a second", () => {
  let jumps = 0, was = twitchAt(0), most = 0;
  for (let t = 0; t < 60; t += 0.01) { const a = twitchAt(t); if (a > 0.02 && was <= 0.02) jumps++; was = a; most = Math.max(most, a); assert.ok(a >= 0); }
  assert.ok(jumps > 30 && jumps < 120, `${jumps}`);
  assert.ok(most < 0.2);
});
test('lifting off, the lights come on again outwards from what you had, all of them before the dark follows; no jump', () => {
  let last = null, end = 0;
  for (let t = 0; t < 12; t += DT) {
    end = t;
    const p = liftAt(t, 30, 0);
    if (last) { const by = Math.abs(p.radius - last.radius); assert.ok(p.x === last.x ? by < 2.5 : Math.min(p.radius, last.radius) > 145, `at ${t.toFixed(2)}`); assert.ok(Math.abs(p.sky - last.sky) < 0.02); }
    last = p;
  }
  const first = liftAt(0, 30, 0);
  assert.deepEqual([first.radius, first.sky, first.x, first.z], [30, 0, PARK.x, PARK.z]);
  assert.deepEqual([last.radius, last.x, last.z], [flightAt(end).radius, TOWER.x, TOWER.z]);
  assert.ok(Math.abs(liftAt(20, 30, 0).radius - flightAt(20).radius) < 1e-9);
});
test('going black by the dark and by a door at once, it is as black as the blacker of them; one going never lightens the other', () => {
  const seen = [], veils = veilOf((k) => seen.push(k)), byDark = veils(), byDoor = veils();
  byDark(0.5); byDoor(0.2); assert.equal(seen.at(-1), 0.5);
  byDoor(1); byDark(0.3); byDark(0); assert.equal(seen.at(-1), 1);
  byDoor(0.4); assert.equal(seen.at(-1), 0.4); byDoor(0); assert.equal(seen.at(-1), 0);
  const n = seen.length; byDark(0); byDoor(0); assert.equal(seen.length, n, 'nothing told twice');
});

test('how dark it is, for the ghosts: nothing before it begins; then more with each thing found, and most as it closes on you', () => {
  const g = makeDark(); assert.equal(g.dread(3), 0);
  g.begin(); assert.equal(g.dread(1), 0);
  for (let t = 0; t < DARK.sink + 1; t += 0.05) g.step(0.05, { moved: 0.07, safe: false, held: 1 });
  const [a, b, c] = [1, 2, 3].map((n) => g.dread(n)); assert.ok(a > 0.15 && b > a + 0.1 && c > b + 0.1 && c < 0.7, `${a} ${b} ${c}`);
  let was = a; for (let t = 0; t < 70 && g.k > 0; t += 0.05) { g.step(0.05, { moved: 0, safe: false, held: 1 }); assert.ok(g.dread(1) >= was); was = g.dread(1); }
  assert.ok(was > 0.99); g.wake(); assert.ok(g.dread(1) < a + 0.01);
});
