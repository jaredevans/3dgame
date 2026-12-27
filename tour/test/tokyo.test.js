// The other Tokyo, behind the door in Downtown City (tokyo/): its definition, the circle of light, the arrival, the clocks,
// the ghosts, where you may walk, and the trip through the door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO, PEOPLE, layRows } from '../tokyo/place.js';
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
