import test from 'node:test';
import assert from 'node:assert/strict';
import { finished, startByAndroid, startFresh } from '../tokyo/keep.js';
import { makeStory, readSaved } from '../tokyo/story.js';
test('whether you have been home by the roof: from what was kept, whatever state that is in', () => {
  const of = (v) => finished(() => ({ getItem: (n) => (n === 'tokyo-story' ? v : null) }));
  assert.equal(of('{"done":true}'), true);
  for (const v of [null, '', '{', '[]', 'null', '{"done":1}', '{"card":true}']) assert.equal(of(v), false, String(v));
  assert.equal(finished(() => { throw new Error('refused'); }), false);
});
test('?fresh forgets Tokyo, once: it is taken off the address, so a reload keeps what you do next', () => {
  const kept = { 'tokyo-story': '{"done":true}', other: '1' }, went = [];
  const storage = () => ({ removeItem: (n) => { delete kept[n]; } }), history = { replaceState: (a, b, to) => went.push(to) };
  startFresh('http://x/tour.html?hdplace=city', storage, history);
  assert.ok(kept['tokyo-story']); assert.deepEqual(went, []);
  startFresh('http://x/tour.html?hdplace=city&fresh', storage, history);
  assert.deepEqual(kept, { other: '1' }); assert.deepEqual(went, ['/tour.html?hdplace=city']);
  assert.doesNotThrow(() => startFresh('http://x/tour.html?fresh', () => { throw new Error('refused'); }, history));
  assert.equal(went.at(-1), '/tour.html');
});
test('?android: the story as it is with the power unit and the card in hand, each time it is loaded', () => {
  const kept = { 'tokyo-story': '{"done":true,"awake":true}' }, storage = () => ({ setItem: (n, v) => { kept[n] = v; } });
  assert.equal(startByAndroid('http://x/tour.html?fresh', storage), false);
  assert.equal(kept['tokyo-story'], '{"done":true,"awake":true}');
  assert.equal(startByAndroid('http://x/tour.html?android', storage), true);
  const story = makeStory(readSaved(kept['tokyo-story']));
  assert.deepEqual(story.items, ['card', 'power']);
  assert.ok(!story.has('awake') && !story.has('done'));
  assert.equal(story.do('android').act, 'wake');
});
