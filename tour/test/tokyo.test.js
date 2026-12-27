// The other Tokyo, behind the door in Downtown City (tokyo/): its definition, the circle of light, the arrival, the clocks,
// the ghosts, where you may walk, and the trip through the door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO, PEOPLE, layRows } from '../tokyo/place.js';
import { litAt, patchGlow, makeGlow, ALL } from '../tokyo/glow.js';
import { ARRIVAL, arrivalAt } from '../tokyo/arrival.js';
import { clockAngles } from '../tokyo/clocks.js';
import { PLACES } from '../world-data.js';
import { hdPlaceOn } from '../hd-switch.js';
import { kitUrl } from '../config.js';

test('Tokyo is not on the ring', () => {
  assert.equal(PLACES.tokyo, undefined);
  assert.equal(TOKYO.id, 'tokyo');
  assert.equal(TOKYO.kit, 'contemporary-tokyo-downtown-da1b75');
  assert.deepEqual(TOKYO.rows, { 'glass-office-tower': { crown: 'flat' } });   // room to land on its roof (stage 4)
  assert.deepEqual(TOKYO.arrive, { x: 4, z: 12, yaw: Math.PI });               // the crossing, facing the glass tower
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
  assert.deepEqual(arrivalAt(0), { radius: 0, sky: 0, beacon: 0, done: false });
  assert.deepEqual(arrivalAt(ARRIVAL), { radius: ALL, sky: 1, beacon: 1, done: true });
  assert.deepEqual(arrivalAt(ARRIVAL + 5), arrivalAt(ARRIVAL));
  assert.equal(arrivalAt(ARRIVAL * 0.9).beacon, 0);
});
test('it only ever gets lighter, slowly at first', () => {
  let b = arrivalAt(0);
  for (let t = 0.1; t <= ARRIVAL; t += 0.1) { const a = arrivalAt(t); assert.ok(a.radius >= b.radius && a.sky >= b.sky); b = a; }
  assert.ok(arrivalAt(3).radius < 20);
  assert.ok(arrivalAt(3).radius > 4);
});
test('every clock says 3:07', () => {
  const { hour, minute, second } = clockAngles(), deg = (a) => a * 180 / Math.PI;
  assert.ok(Math.abs(deg(hour) - 93.5) < 1e-6 && Math.abs(deg(minute) - 42) < 1e-6 && second === 0);
});
