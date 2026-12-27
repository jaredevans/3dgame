import test from 'node:test';
import assert from 'node:assert/strict';
import { finished } from '../tokyo/keep.js';
test('whether you have been home by the roof: from what was kept, whatever state that is in', () => {
  const of = (v) => finished(() => ({ getItem: (n) => (n === 'tokyo-story' ? v : null) }));
  assert.equal(of('{"done":true}'), true);
  for (const v of [null, '', '{', '[]', 'null', '{"done":1}', '{"card":true}']) assert.equal(of(v), false, String(v));
  assert.equal(finished(() => { throw new Error('refused'); }), false);
});
