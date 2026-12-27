// Tokyo's story (tour/tokyo/story.js): what can be found, in what order, and that nobody gets stuck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStory, readSaved, CODE, FACTS, STAFF } from '../tokyo/story.js';

const MOVES = ['garage', 'badge', 'list', 'android', 'dinner', 'picture', 'flatDoor', 'ticket', 'locker'].map((a) => (s) => s.do(a));
MOVES.push((s) => s.do('keypad', CODE));
const from = (facts) => makeStory(Object.fromEntries(facts.map((f) => [f, true])));
const key = (s) => JSON.stringify(s.save());

test('wherever you are in it, however you got there, both can still be found', () => {
  for (let n = 0; n < 2 ** FACTS.length; n++) {
    const s = from(FACTS.filter((_, k) => n & (1 << k)));
    for (let round = 0; round < 4; round++) for (const m of MOVES) m(s);
    assert.ok(s.has('card') && s.has('power'), key(s));
    assert.deepEqual(s.goals(), ['lab']);
    assert.equal(s.do('android').act, 'lead', key(s));
  }
});
test('every order there is of doing things ends with both', () => {
  const seen = new Set(), todo = [{}];
  while (todo.length) {
    const saved = todo.pop(), before = JSON.stringify(saved);
    for (const m of MOVES) {
      const s = makeStory(saved); m(s);
      const now = s.save(), k = JSON.stringify(now);
      if (!seen.has(k)) { seen.add(k); if (k !== before) todo.push(now); }
    }
  }
  const ends = [...seen].map((k) => makeStory(JSON.parse(k))).filter((s) => s.do('android').act === 'lead');
  assert.ok(seen.size > 20 && ends.length > 0);
});
test("the flat opens once you know whose it is and which: the badge and the list, either first", () => {
  for (const order of [['badge', 'list'], ['list', 'badge', 'list']]) {
    const s = makeStory();
    assert.equal(s.do('flatDoor').ok, false);
    s.do(order[0]); assert.equal(s.do('flatDoor').ok, false);
    order.slice(1).forEach((a) => s.do(a));
    assert.equal(s.do('flatDoor').ok, true);
  }
});
test('the list tells you which flat only when you have the name', () => {
  const s = makeStory();
  assert.doesNotMatch(s.do('list').text, /1107/);
  s.do('badge');
  assert.match(s.do('list').text, /1107/);
});
test('the locker wants the ticket, gives the card once, and keeps the ticket', () => {
  const s = makeStory();
  assert.equal(s.do('locker').ok, false);
  s.do('badge'); s.do('list'); assert.equal(s.do('ticket').got, 'ticket');
  assert.deepEqual(s.items, ['ticket']);
  assert.equal(s.do('locker').got, 'card');
  assert.deepEqual(s.items, ['card']);
  assert.equal(s.do('locker').got, undefined);
  assert.equal(s.do('ticket').got, undefined);
});
test('307 opens the panel, at any time; nothing else does; three wrong tries bring a hint', () => {
  const s = makeStory();
  assert.equal(s.do('keypad', '123').ok, false);
  assert.doesNotMatch(s.do('keypad', '000').text, /time/);
  assert.match(s.do('keypad', '999').text, /What time is it here\?/);
  assert.equal(s.has('power'), false);
  assert.equal(CODE, '307');
  assert.equal(s.do('keypad', '307').got, 'power');
  assert.equal(s.do('keypad', '307').got, undefined);
});
test('nothing you only look at counts as an item', () => {
  const s = makeStory();
  for (const a of ['garage', 'android', 'dinner', 'picture', 'badge', 'list']) s.do(a);
  assert.equal(s.items.length, 0);
});
test('what is still to do: the garage and the lab first, then whatever is open', () => {
  const s = makeStory();
  assert.deepEqual(s.goals(), ['garage', 'lab', 'casino']);
  s.do('garage'); s.do('badge'); s.do('list');
  assert.deepEqual(s.goals(), ['flat', 'casino']);
  s.do('ticket');
  assert.deepEqual(s.goals(), ['lockers', 'casino']);
});
test('the garage counts as seen once you have been in it', () => {
  const s = makeStory();
  assert.equal(s.do('seen').text, '');
  assert.ok(!s.goals().includes('garage'));
});
test('it says when it changes, and only then', () => {
  let n = 0; const s = makeStory(null, () => n++);
  s.do('dinner'); s.do('locker'); assert.equal(n, 0);
  s.do('badge'); s.do('badge'); assert.equal(n, 1);
});
test('a save goes round, and a damaged one starts afresh', () => {
  const s = makeStory(); s.do('badge'); s.do('keypad', CODE);
  assert.deepEqual(makeStory(readSaved(JSON.stringify(s.save()))).save(), s.save());
  for (const bad of [null, '', '{', '[]', '7', 'null', '"card"', '{"card":"yes","moon":true}', '{"__proto__":{"card":true}}']) assert.deepEqual(makeStory(readSaved(bad)).save(), makeStory().save(), String(bad));
});
test('the helicopter knows when you have its card: then what it wants is a pilot', () => {
  const s = makeStory(); assert.match(s.do('heli').text, /slot for a card/);
  assert.match(makeStory({ card: true }).do('heli').text, /pilot/i);
});
test("the residence's door says what you still need, and where to look for it", () => {
  const say = (f) => makeStory(f).do('flatDoor').text;
  assert.match(say({}), /name.*laboratory/i);
  assert.match(say({ name: true }), /MORI SAYO.*staff list.*laboratory/i);
  assert.match(say({ list: true }), /badge.*laboratory/i);
  assert.match(makeStory({ name: true }).do('list').text, /residence/i);
  assert.match(makeStory({ list: true }).do('badge').text, /1107.*residence/i);   // (the list read already: now you know which)
});
test('the power unit wakes the android; it leads once you have the card too, whichever came first', () => {
  const s = makeStory({ power: true }), first = s.do('android');
  assert.equal(first.act, 'wake'); assert.ok(s.has('awake')); assert.ok(!s.items.includes('power'));
  assert.equal(s.do('android').act, undefined); assert.match(s.do('android').text, /access card.*coin lockers/i);
  assert.equal(makeStory({ awake: true, card: true }).do('android').act, 'lead');
  assert.equal(makeStory({ card: true }).do('android').act, undefined);
  assert.deepEqual(makeStory({ power: true, card: true, garage: true }).goals(), ['lab']);
});
test('home again: only that is remembered, and it can all be played afresh; an android awake has had its power unit', () => {
  const kept = [], s = makeStory({ power: true, card: true, awake: true }, () => kept.push(1));
  s.do('home');
  assert.deepEqual(s.save(), { done: true }); assert.deepEqual(s.items, []); assert.ok(kept.length);
  assert.equal(s.do('keypad', '307').got, 'power');
  assert.ok(makeStory({ awake: true }).has('power'));
});
test("the staff list has the name on the badge, and beside it the apartment that's hers", () => {
  const s = makeStory(), badge = s.do('badge').text, own = STAFF.filter(([name]) => badge.includes(name));
  assert.equal(STAFF.length, 4); assert.equal(own.length, 1); assert.ok(s.do('list').text.includes(own[0][1]));
  assert.equal(new Set(STAFF.map(([, flat]) => flat)).size, 4);
});
