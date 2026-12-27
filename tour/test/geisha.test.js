// The Futuristic place's billboards (life/geisha.js): the owner's pixel-art geisha, moved in whole blocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIEW, SPRITE, ANGLES, CLIP, poseAt, geishaFrame, lidsOf } from '../life/geisha.js';

const STILL = { view: 2, sway: 0, gaze: 0, lids: [0, 0], smile: false, swing: 0, glitch: null };
const W = SPRITE.views * SPRITE.w;
const sheet = (paint) => { const s = new Uint8ClampedArray(W * SPRITE.h * 4); for (let y = 0; y < SPRITE.h; y++) for (let x = 0; x < W; x++) s.set([...paint(Math.floor(x / SPRITE.w), x % SPRITE.w, y), 255], (y * W + x) * 4); return s; };
const frame = (src, pose) => geishaFrame(src, lidsOf(src), new Uint8ClampedArray(VIEW.w * VIEW.h * 4), { ...STILL, ...pose });
const at = (f, x, y) => { const i = (y * VIEW.w + x - SPRITE.spare) * 4; return [...f.slice(i, i + 3)]; };   // (x, y on the angle)
const every = (fn) => { for (let t = 0; t < 2 * CLIP; t += 1 / 12) fn(poseAt(t), t); };
const where = sheet((v, x, y) => [x, y, 200 + v]);   // every block its own colour

test('at rest the frame is the angle itself; swaying, all of it moves whole blocks, never past its spare edge', () => {
  for (const view of [0, 1, 2, 3, 4]) for (const [x, y] of [[3, 0], [75, 50], [146, 110]]) assert.deepEqual(at(frame(where, { view }), x, y), [x, y, 200 + view]);
  assert.deepEqual(at(frame(where, { sway: 2 }), 75, 50), [73, 50, 202]);
  every((p) => {
    assert.ok(Number.isInteger(p.sway) && Math.abs(p.sway) <= SPRITE.spare, `sway ${p.sway}`);
    assert.ok(Number.isInteger(p.gaze) && Math.abs(p.gaze) <= 1);
  });
});

test('she turns her head through all five angles, a step at a time, full face for more than half the clip', () => {
  const seen = new Set();
  let last = null, front = 0, n = 0;
  every(({ view }) => {
    seen.add(view); n++;
    if (view === 2) front++;
    if (last !== null) assert.ok(Math.abs(view - last) <= 1, `jumped from ${last} to ${view}`);
    last = view;
  });
  assert.equal(seen.size, 5);
  assert.ok(front / n > 0.5 && front / n < 0.75, `full face for ${(front / n).toFixed(2)} of it`);
});

test('she blinks, both eyes, at every pause, and winks one slowly, smiling, only full face; mostly her eyes are open', () => {
  const blinked = new Set();
  let open = 0, wink = 0, n = 0;
  every(({ view, lids: [a, b], smile }) => {
    n++;
    if (!a && !b) open++;
    if (a === 1 && b === 1) blinked.add(view);
    if (a !== b) { wink++; assert.ok(smile, 'a wink comes with a smile'); assert.equal(view, 2); }
  });
  assert.ok(open / n > 0.75, `open ${(open / n).toFixed(2)}`);
  for (const v of [0, 2, 3, 4]) assert.ok(blinked.has(v), `never blinks at angle ${v}`);
  assert.ok(wink >= 30, `${wink} frames of winks`);
});

test("an eye shuts down to its lower lid, in the picture's own blocks, the other as it was", () => {
  // every eye a dark band, rows 71 to 74, pink above it
  const s = sheet((v, x, y) => (y >= 71 && y <= 74 ? [5, 5, 9] : y === 69 || y === 70 ? [240, 100, 150] : [230, 245, 245]));
  for (const [view, { eyes }] of ANGLES.entries()) {
    const x = (eyes[0][0] + eyes[0][1]) >> 1, f = frame(s, { view, lids: [1, 0] });
    for (let y = 70; y < 74; y++) assert.deepEqual(at(f, x, y), [240, 100, 150], `angle ${view}: lid at ${y}`);
    assert.deepEqual(at(f, x, 74), [5, 5, 9], 'the lashes');
    assert.deepEqual(at(f, x, 75), [230, 245, 245]);
    if (eyes[1]) assert.deepEqual(at(f, (eyes[1][0] + eyes[1][1]) >> 1, 72), [5, 5, 9], 'the other eye');
  }
});

test('her beads swing from where they hang: still at the top, furthest at the ends', () => {
  const f = frame(where, { swing: 1 });
  assert.deepEqual(at(f, 27, 57), [27, 57, 202]);
  assert.deepEqual(at(f, 27, 95), [25, 95, 202]);
  assert.deepEqual(at(f, 75, 95), [75, 95, 202], 'her face stays');
});
