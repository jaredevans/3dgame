// The slot machine's keypad, and what's kept in the browser (tour/tokyo/keypad.js, keep.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeKeypad, padKey } from '../tokyo/keypad.js';
import { makeKeep } from '../tokyo/keep.js';

test('three digits, then it answers, and is clear for the next try', () => {
  const tried = [], k = makeKeypad(3, (c) => tried.push(c));
  k.press('1'); k.press('2'); assert.deepEqual(tried, []); assert.equal(k.text, '1 2 –');
  k.back(); assert.equal(k.text, '1 – –');
  k.press('4'); k.press('5'); assert.deepEqual(tried, ['145']); assert.equal(k.text, '– – –');
  k.back(); assert.equal(k.text, '– – –');
  k.press('9'); k.clear(); assert.equal(k.text, '– – –');
});
test('the keys it takes: digits either way, Backspace, Escape; no others', () => {
  assert.equal(padKey('Digit3'), '3'); assert.equal(padKey('Numpad0'), '0'); assert.equal(padKey('Backspace'), 'back'); assert.equal(padKey('Escape'), 'close');
  for (const c of ['KeyE', 'KeyW', 'F3', 'NumpadEnter', '']) assert.equal(padKey(c), null);
});
test('what you found is kept, and storage that fails is done without', () => {
  const held = {}, k = makeKeep(() => ({ getItem: (n) => held[n] ?? null, setItem: (n, v) => { held[n] = v; } }), 'x');
  assert.equal(k.read(), null);
  k.write({ card: true }); assert.equal(k.read(), '{"card":true}');
  for (const bad of [() => { throw new Error('refused'); }, () => null, () => ({ getItem() { throw new Error(); }, setItem() { throw new Error(); } })]) {
    const b = makeKeep(bad, 'x');
    b.write({ card: true }); assert.equal(b.read(), null);
  }
});
