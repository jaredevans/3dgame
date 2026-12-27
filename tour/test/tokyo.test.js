// The other Tokyo, behind the door in Downtown City (tokyo/): its definition, the circle of light, the arrival, the clocks,
// the ghosts, where you may walk, and the trip through the door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO, PEOPLE, layRows, walkable } from '../tokyo/place.js';
import { litAt, patchGlow, makeGlow, ALL } from '../tokyo/glow.js';
import { ARRIVAL, BLACK, OTHERS, arrivalAt } from '../tokyo/arrival.js';
import { clockAngles } from '../tokyo/clocks.js';
import { thin, walkedThrough, follow, nearestOf } from '../tokyo/ghosts.js';
import { SIGN, atDoor, backAt, makeTrip } from '../tokyo/door.js';
import { FIZZ } from '../teleport.js';
import { FOOT_VIEW, footCamera, tiltUp } from '../foot-view.js';
import { PLACES } from '../world-data.js';
import { hdPlaceOn } from '../hd-switch.js';
import { kitUrl } from '../config.js';

test('Tokyo is not on the ring', () => {
  assert.equal(PLACES.tokyo, undefined);
  assert.equal(TOKYO.id, 'tokyo');
  assert.equal(TOKYO.kit, 'contemporary-tokyo-downtown-da1b75');
  assert.deepEqual(TOKYO.rows, { 'glass-office-tower': { crown: 'flat' } });   // room to land on its roof (stage 4)
  assert.deepEqual(TOKYO.arrive, { x: 4, z: 12, yaw: Math.PI, pitch: 0.42 });               // the crossing, facing the glass tower
  assert.equal(PEOPLE.length, 7);
  for (const k of PEOPLE) assert.ok(TOKYO.passable.includes(k) && TOKYO.build.keep.includes(k), k);
});
test('it is built in HD, unless ?hdplace=none', () => {
  assert.equal(hdPlaceOn('tokyo', '', true), true);
  assert.equal(hdPlaceOn('tokyo', '?hdplace=none', true), false);
});
test('layRows lays params over the rows of a part, and leaves the layout it was given alone', () => {
  const layout = [{ part: 'a', params: { x: 1, y: 2 } }, { part: 'b' }];
  assert.deepEqual(layRows(layout, { a: { y: 3 } }), [{ part: 'a', params: { x: 1, y: 3 } }, { part: 'b' }]);
  assert.equal(layout[0].params.y, 2);
  assert.equal(layRows(layout), layout);
});
test("its kit's shared files and layout come from the account CDN, whatever the tour's own kits do", () => {
  const cdn = 'https://example.test/c/x/';
  assert.equal(kitUrl(TOKYO.kit, 'kit.mjs', './kits/', cdn), `${cdn}kit.mjs`);
  assert.equal(kitUrl(TOKYO.kit, 'LAYOUT.json', './kits/', cdn), `${cdn}kit-${TOKYO.kit}-layout.json`);
});

// ---- the circle of light (glow.js) ----
const O = { x: 0, z: 0 };
test('nothing is lit at radius 0, everything at ALL', () => {
  for (let x = -66; x <= 62; x += 7) for (let z = -70; z <= 74; z += 7) for (const y of [1, 30, 60]) {
    assert.equal(litAt(x, y, z, O, 0), false); assert.equal(litAt(x, y, z, O, ALL), true);
  }
});
test('once lit, a light stays lit as the circle grows', () => {
  let on = false;
  for (let r = 0; r < 80; r += 0.5) { const now = litAt(30, 5, 12, O, r); assert.ok(now || !on); on = now; }
  assert.ok(on);
});
test('lights come on one at a time, not in rings', () => {
  const at = (x, y, z) => { let r = 0; while (!litAt(x, y, z, O, r)) r += 0.1; return r; };
  const same = [at(20, 2, 2), at(-20, 2, 2), at(2, 2, 20), at(2, 2, -20)];
  assert.ok(Math.max(...same) - Math.min(...same) > 1);
});
test("a wall on the kit's 4 m grid never lies along the border of two cells", () => {
  for (let r = 0; r < 60; r += 0.5) for (const g of [-24, 0, 20, 44]) {
    assert.equal(litAt(g - 0.05, 5, 9, O, r), litAt(g + 0.05, 5, 9, O, r));
    assert.equal(litAt(9, 5, g - 0.05, O, r), litAt(9, 5, g + 0.05, O, r));
  }
});
test('it is centred on where you came in', () => {
  assert.equal(litAt(40, 2, 40, { x: 40, z: 40 }, 14), true);
  assert.equal(litAt(40, 2, 40, O, 14), false);
});
test("the shader's patch: glow is dimmed where it's added up, and a shader without that line is an error, not a light left on", () => {
  const lit = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\nvec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;' });
  const s = lit(), u = { value: 1 };
  patchGlow(s, u, false);
  assert.equal(s.uniforms.uGlow, u);
  assert.match(s.fragmentShader, /totalSpecular \+ totalEmissiveRadiance \* glowLit\(\)/);
  const pool = { ...lit(), fragmentShader: '#include <common>\n#include <opaque_fragment>' };
  patchGlow(pool, u, true);
  assert.match(pool.fragmentShader, /diffuseColor\.a \*= glowLit\(\);\n#include <opaque_fragment>/);
  assert.throws(() => patchGlow({ ...lit(), fragmentShader: '#include <common>' }, u, false), /glow/);
});
test('a patched material keeps the kit\'s own hook and its own program, and is patched once', () => {
  let ran = 0;
  const m = { isMeshStandardMaterial: true, emissive: { getHex: () => 0xffffff }, onBeforeCompile() { ran++; }, customProgramCacheKey: () => 'kit' };
  const glass = { isMeshStandardMaterial: true, transparent: true, depthWrite: false, emissive: { getHex: () => 0 } };
  const always = { ...m }, mesh = (material, userData = {}) => ({ isMesh: true, material, userData });
  const glow = makeGlow(), root = { traverse(f) { [mesh(m), mesh([m, glass]), mesh(always, { alwaysLit: true })].forEach(f); } };
  glow.add(root); glow.add(root);
  assert.equal(m.customProgramCacheKey(), 'kit|glow');
  m.onBeforeCompile({ uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\nvec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;' });
  assert.equal(ran, 1);
  assert.equal(glass.onBeforeCompile, undefined);
  assert.equal(always.customProgramCacheKey(), 'kit');
});

// ---- arriving (arrival.js), and the clocks (clocks.js) ----
test('it begins black, and ends all lit, the tower last', () => {
  assert.deepEqual(arrivalAt(0), { radius: 0, signals: 0, dim: 0, sky: 0, screens: 0, beacon: 0, done: false });
  assert.deepEqual(arrivalAt(ARRIVAL), { radius: ALL, signals: ALL, dim: 1, sky: 1, screens: 1, beacon: 1, done: true });
  assert.deepEqual(arrivalAt(ARRIVAL + 5), arrivalAt(ARRIVAL));
  assert.equal(arrivalAt(ARRIVAL * 0.9).beacon, 0);
});
test("the geisha's screens come on after the lamps, before the tower", () => {
  const on = (k) => { let t = 0; while (arrivalAt(t)[k] < 0.5 && t < 60) t += 0.05; return t; };
  assert.ok(on('screens') < on('beacon') - 0.5 && arrivalAt(ARRIVAL * 0.7).screens === 0 && arrivalAt(ARRIVAL).screens === 1);
});
test('first it is black, and long enough to be felt once you are all there: not one light, nor a signal by the crossing', () => {
  assert.ok(BLACK > FIZZ + 2 && BLACK < 7);
  for (let t = 0; t < BLACK; t += 0.1) {
    const a = arrivalAt(t);
    assert.deepEqual([a.radius, a.signals, a.dim, a.sky, a.screens, a.beacon], [0, 0, 0, 0, 0, 0], `${t}`);
    for (let x = -6; x <= 14; x++) for (let z = 2; z <= 22; z++) assert.equal(litAt(x, 2.5, z, TOKYO.arrive, a.radius), false);
  }
  assert.ok(arrivalAt(OTHERS + 1).radius > 0 && arrivalAt(OTHERS + 2).dim > 0.5);
});
test('then the walk signals, alone, all those about the crossing; and only then the rest, the signals never going out for it', () => {
  assert.ok(OTHERS >= BLACK + 1.5 && OTHERS <= BLACK + 4);
  for (let t = BLACK + 1; t < OTHERS; t += 0.1) { const a = arrivalAt(t); assert.ok(a.signals >= 25); assert.deepEqual([a.radius, a.dim, a.sky, a.screens, a.beacon], [0, 0, 0, 0, 0]); }
  let was = 0; for (let t = 0; t < ARRIVAL + 1; t += 0.05) { const a = arrivalAt(t); assert.ok(a.signals >= was && a.signals >= a.radius); was = a.signals; }
});
test('the walk signals have a circle of their own, never less than the rest; the others go by the one', () => {
  const material = (name) => ({ name, emissive: { getHex: () => 1 }, customProgramCacheKey: () => 'k' }), walk = material('merged:walkLight'), lamp = material('lamp'), glow = makeGlow();
  glow.add({ traverse(f) { [walk, lamp].forEach((m) => f({ isMesh: true, material: m, userData: {} })); } });
  const u = (m) => { const s = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\nvec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;' }; m.onBeforeCompile(s); return s.uniforms.uGlow.value; };
  glow.radius = 0; glow.signals = 30; glow.centre.x = 4; glow.centre.z = 12;
  assert.deepEqual({ ...u(walk) }, { x: 4, y: 12, z: 30 }); assert.deepEqual({ ...u(lamp) }, { x: 4, y: 12, z: 0 });
  glow.radius = 50; glow.signals = 50; assert.equal(u(walk).z, 50); assert.equal(u(lamp).z, 50); assert.equal(glow.radius, 50);
});
test('it only ever gets lighter, slowly at first', () => {
  let b = arrivalAt(0);
  for (let t = 0.1; t <= ARRIVAL; t += 0.1) { const a = arrivalAt(t); assert.ok(a.radius >= b.radius && a.sky >= b.sky && a.dim >= b.dim); b = a; }
  assert.ok(arrivalAt(OTHERS + 3).radius < 20);
  assert.ok(arrivalAt(OTHERS + 3).radius > 4);
});
test('every clock says 3:07', () => {
  const { hour, minute, second } = clockAngles(), deg = (a) => a * 180 / Math.PI;
  assert.ok(Math.abs(deg(hour) - 93.5) < 1e-6 && Math.abs(deg(minute) - 42) < 1e-6 && second === 0);
});

// ---- the ghosts (ghosts.js) ----
test('a ghost is half there, and thins to almost nothing as you walk through it', () => {
  assert.equal(thin(10), 0.55);
  assert.equal(thin(2), 0.55);
  assert.equal(thin(0), 0.06);
  assert.ok(thin(1) < 0.55 && thin(1) > 0.06);
});
test('it turns to face you once you have walked through it, while it is still thin', () => {
  const g = { x: 0, z: 0 }, s = {};
  assert.equal(walkedThrough(s, g, { x: 0, z: 0.8 }), false, 'coming up to it');
  assert.equal(walkedThrough(s, g, { x: 0, z: 0.2 }), false, 'in it');
  assert.equal(walkedThrough(s, g, { x: 0, z: -0.6 }), false, 'hardly out');
  assert.equal(walkedThrough(s, g, { x: 0, z: -0.75 }), true);
  assert.ok(thin(0.75) < 0.25);
  assert.equal(walkedThrough(s, g, { x: 0, z: -1.5 }), false, 'once');
  assert.equal(walkedThrough({}, g, { x: 0.6, z: 0 }), false, 'only passed by');
});
test('the ghosts kept are the ones nearest where you come in', () => {
  const at = [{ x: 50, z: 0 }, { x: 1, z: 0 }, { x: -9, z: 0 }];
  assert.deepEqual(nearestOf(at, { x: 0, z: 0 }, 2), [1, 2]);
});

// ---- where you may walk (place.js) ----
test("you walk on the kit's paving only, at its level", () => {
  const w = walkable({ kitPlace: { surfaceAt: (x) => (x < 10 ? 'plaza-granite-tile' : null) }, blocked: (x) => (x < 0 ? 'wall' : null) });
  assert.equal(w.inBounds(5, 0), true);
  assert.equal(w.inBounds(12, 0), false);
  assert.equal(w.heightAt(5, 0), 0.05);
  assert.equal(w.blocked(-1, 0, 0.35), 'wall');
});

// ---- the door in Downtown City, and the trip through it (door.js) ----
test("you're at the door from in front of it, close to", () => {
  const spot = { x: 184, z: -58, yaw: Math.PI / 2 };   // looking out along +x
  assert.equal(atDoor({ x: 185.2, z: -58 }, spot), true);
  assert.equal(atDoor({ x: 186, z: -58 }, spot), false, '2 m off');
  assert.equal(atDoor({ x: 183, z: -58 }, spot), false, 'behind the wall');
  assert.equal(atDoor({ x: 185, z: -56.5 }, spot), false, 'along the wall');
});
const settle = () => new Promise((r) => setTimeout(r));
function trip(load, more = {}) {
  const log = [], seen = [], t = makeTrip({ load, veil: (k) => seen.push(k), onAway: () => log.push('away'), onHome: () => log.push('home'), onFail: () => log.push('fail'), ...more });
  const run = async (s) => { for (let k = 0; k < s * 60; k++) t.step(1 / 60); await settle(); for (let k = 0; k < 60; k++) t.step(1 / 60); };
  return { t, log, seen, run };
}
test('E again while it loads does nothing: one trip', async () => {
  let loads = 0; const { t, log, run } = trip(async () => { loads++; });
  assert.equal(t.start(), true); assert.equal(t.start(), false);
  await run(1); assert.equal(t.start(), false);
  assert.deepEqual([loads, t.phase, log], [1, 'away', ['away']]);
});
test('a load that fails brings you home, and the door can be tried again', async () => {
  const { t, log, seen, run } = trip(async () => { throw new Error('offline'); });
  t.start(); await run(1);
  assert.deepEqual([t.phase, log, seen.at(-1)], ['home', ['fail'], 0]);
  assert.equal(t.start(), true);
});
test('a load that never answers is given up on', async () => {
  const { t, log, run } = trip(() => new Promise(() => {}), { patience: 2 });
  t.start(); await run(3);
  assert.deepEqual([t.phase, log], ['home', ['fail']]);
});
test('a second trip loads nothing', async () => {
  let loads = 0; const { t, log, run } = trip(async () => { loads++; });
  t.start(); await run(1); assert.equal(t.leave(), true); await run(1);
  assert.equal(t.phase, 'home');
  t.start(); await run(1);
  assert.deepEqual([loads, log], [1, ['away', 'home', 'away']]);
});
test('the worlds change only behind a closed veil', async () => {
  const shut = [], at = () => shut.push(seen.at(-1)); const { t, seen, run } = trip(async () => {}, { onAway: () => at(), onHome: () => at() });
  t.start(); await run(1); t.leave(); await run(1);
  assert.deepEqual(shut, [1, 1]);
  assert.equal(seen.at(-1), 0);
});
test("you come back beside the door, along its wall: the camera behind you isn't in the building", () => {
  const spot = { x: 184, z: -58, yaw: Math.PI / 2 }, p = backAt(spot), cam = footCamera({ ...p, y: 0 }, { yaw: 0, pitch: FOOT_VIEW.pitch }).pos;
  assert.equal(atDoor(p, spot), true);
  assert.ok(cam.x > spot.x + 0.8, `${cam.x}`);
});

// ---- the blue light on the tower ----
test('as you come in, the blue light is in the picture, over the edge of the roof', () => {
  const { arrive, beacon } = TOKYO, ROOF = { y: 63.7, z: -44 };   // (the glass tower's front edge, as built)
  const at = { x: arrive.x, y: 0.05, z: arrive.z, yaw: arrive.yaw }, cam = footCamera(at, { yaw: 0, pitch: arrive.pitch }, () => 0.05);
  const up = (y, x, z) => Math.atan2(y - cam.pos.y, Math.hypot(x - cam.pos.x, z - cam.pos.z));
  const light = up(ROOF.y + beacon.over, beacon.x, beacon.z), edge = up(ROOF.y, beacon.x, ROOF.z);
  const now = Math.atan2(cam.target.y - cam.pos.y, Math.hypot(cam.target.x - cam.pos.x, cam.target.z - cam.pos.z));
  const top = now + tiltUp(arrive.pitch, now) + (55 / 2) * Math.PI / 180;
  assert.ok(light > edge, 'behind the roof');
  assert.ok(light < top - 0.03, 'above the picture');
});
test('the camera tilts up only to make up for being stopped by the ground', () => {
  assert.equal(tiltUp(-0.34, -0.36), 0);
  assert.equal(tiltUp(0.3, 0.3), 0);
  assert.ok(Math.abs(tiltUp(0.42, 0.24) - 0.18) < 1e-9);
});

// ---- the sign over the City's door (owner, 2026-12-27) ----
test('the sign over the door warns you off, and once you have been and come back, no more', () => {
  assert.equal(SIGN.before.join(' '), 'Beware all ye who enter');
  assert.equal(SIGN.after.join(' '), 'Beware Nevermore');
});
test('left to itself, a load is given up on in under a minute, not left black', async () => {
  const { t, log, run } = trip(() => new Promise(() => {}));
  t.start(); await run(50);
  assert.deepEqual([t.phase, log], ['home', ['fail']]);
});

// ---- a ghost you've walked through follows you for 2 s (owner, 2026-12-27) ----
const after = (state, g, move, s, free) => { let gone = 0; for (let k = 0; k < s * 60; k++) gone += follow(state, g, move(k / 60), 1 / 60, free); return gone; };
test('walked through, it walks towards you for 2 s, then stands frozen again', () => {
  const g = { x: 0, z: 0 }, s = {};
  walkedThrough(s, g, { x: 0, z: 0.1 });
  assert.equal(follow(s, g, { x: 0, z: -5 }, 1 / 60), 0, 'not before you are out of it');
  walkedThrough(s, g, { x: 0, z: -0.8 });
  const away = (t) => ({ x: 0, z: -0.95 - 1.4 * t }), gone = after(s, g, away, 2.1);
  assert.ok(gone > 1.8 && gone < 2.3, `${gone}`);
  assert.ok(Math.abs(g.z + gone) < 1e-6 && g.x === 0, 'towards you');
  assert.equal(after(s, g, away, 3), 0, 'frozen');
});
test('walk through it again, and it follows again', () => {
  const g = { x: 0, z: 0 }, s = {};
  for (let n = 0; n < 2; n++) {
    walkedThrough(s, g, g); walkedThrough(s, g, { x: g.x, z: g.z - 0.8 });
    assert.ok(after(s, g, () => ({ x: g.x, z: -30 }), 4) > 1.8);
  }
});
test("it never walks into you: stand still and it waits, close behind, for you to go on", () => {
  const g = { x: 0, z: 0 }, s = {};
  walkedThrough(s, g, g); walkedThrough(s, g, { x: 0, z: -0.8 });
  after(s, g, () => ({ x: 0, z: -1.5 }), 10);
  assert.ok(Math.abs(g.z + 0.6) < 0.02, `${g.z}`);
  assert.ok(after(s, g, () => ({ x: 0, z: -30 }), 5) > 1, 'then on again');
});
test("it doesn't walk into a wall", () => {
  const g = { x: 0, z: 0 }, s = {};
  walkedThrough(s, g, g); walkedThrough(s, g, { x: 0, z: -0.8 });
  after(s, g, () => ({ x: 0, z: -9 }), 4, (x, z) => z > -0.5);
  assert.ok(g.z > -0.5);
});

// ---- a slow or stalled load ----
test('a slow load is waited for as long as something still comes in', async () => {
  let job, done; const { t, log, run } = trip((j) => { job = j; return new Promise((r) => { done = r; }); });
  t.start(); await run(1);
  for (let k = 0; k < 5; k++) { await run(30); job.alive(); }
  assert.equal(t.phase, 'loading');
  done({}); await run(1);
  assert.deepEqual(log, ['away']);
});
test("given up on before it's built, it's told so, and must build nothing; the next try is a load of its own", async () => {
  const jobs = []; const { t, log, run } = trip((j) => { jobs.push(j); return new Promise(() => {}); });
  t.start(); await run(50);
  assert.equal(jobs[0].off, true);
  t.start(); await run(1);
  assert.deepEqual([jobs.length, jobs[1].off, log], [2, false, ['fail']]);
});
test('given up on while being built, it is kept: one world, there for the next try', async () => {
  let loads = 0, done; const { t, log, run } = trip((j) => { loads++; j.building(); return new Promise((r) => { done = r; }); });
  t.start(); await run(50); assert.equal(t.phase, 'home');
  done({}); await settle();
  t.start(); await run(1);
  assert.deepEqual([loads, t.phase, log], [1, 'away', ['fail', 'away']]);
});
test('kept, but it failed in the end: the next try starts afresh', async () => {
  let loads = 0, fail; const { t, run } = trip((j) => { j.building(); return ++loads === 1 ? new Promise((_, r) => { fail = r; }) : Promise.resolve({}); });
  t.start(); await run(50); fail(new Error('late')); await settle();
  t.start(); await run(1);
  assert.deepEqual([loads, t.phase], [2, 'away']);
});

// ---- the kit's own clocks (its clock tower's four faces, the station's departure board) ----
test("each of the kit's own clocks has a face of ours laid over it, looking out", () => {
  const { dials } = TOKYO, tower = dials.filter((d) => d.y > 15), mid = { x: -36.586, z: -8.586 };
  assert.deepEqual([dials.length, tower.length], [5, 4]);
  for (const d of tower) {
    const out = (d.x - mid.x) * Math.sin(d.yaw) + (d.z - mid.z) * Math.cos(d.yaw);
    assert.ok(out > 1.3 && out < 1.5 && d.r >= 0.66, `${out}`);
  }
  assert.equal(new Set(tower.map((d) => d.yaw)).size, 4);
});
