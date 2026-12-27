// The thumb joystick (joystick.js): what a push walks and turns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { push, makeJoystick, STICK } from '../joystick.js';
import { footControls, FOOT_VIEW } from '../foot-view.js';
import { stepWalker, WALK, RUN } from '../walk.js';

const open = { blocked: () => null, inBounds: () => true };
// a push held for a second -> how far you go forward along your first heading, and how far you turn (left +)
const held = (dx, dy) => {
  const { input } = push(dx, dy);
  if (!input) return { m: 0, yaw: 0 };
  const c = footControls(input, 0.05), a = stepWalker({ x: 0, z: 0, yaw: 0 }, { ...c, yawDelta: 0 }, 0.05, open);
  return { m: a.z / 0.05, yaw: c.yawDelta / 0.05 };
};
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('a full push up runs, half way walks, and between them the further the faster', () => {
  near(held(0, -STICK.reach).m, RUN);
  near(held(0, -5 * STICK.reach).m, RUN);
  const half = held(0, -0.58 * STICK.reach).m;
  near(half, WALK, 0.01);
  let last = 0;
  for (let d = 0; d <= STICK.reach; d++) { const { m, yaw } = held(0, -d); assert.ok(m >= last - 1e-9, `slower at ${d}`); near(yaw, 0); last = m; }
});

test('pushed to the side you turn that way on the spot; up and to the side, both', () => {
  const right = held(STICK.reach, 0), left = held(-STICK.reach, 0);
  near(right.yaw, -FOOT_VIEW.turn); near(left.yaw, FOOT_VIEW.turn);
  near(right.m, 0); near(left.m, 0);
  const both = held(0.7 * STICK.reach, -0.7 * STICK.reach);
  assert.ok(both.m > WALK && both.yaw < -0.5, `${both.m} m/s, ${both.yaw} rad/s`);
});

test('pulled down you step back, never faster than a trot; hardly touched, nothing', () => {
  near(held(0, STICK.reach).m, -STICK.back);
  assert.equal(push(4, -5).input, null);
  assert.equal(push(0, 0).input, null);
});

test('running straight, a thumb a little to one side still runs straight', () => {
  near(held(0.15 * STICK.reach, -0.95 * STICK.reach).yaw, 0);
});

// the pad: a finger down, moved, lifted
function pad() {
  const on = {}, el = {
    firstElementChild: { style: {} }, classList: { add() {}, remove() {} }, setPointerCapture() {},
    addEventListener: (type, fn) => { (on[type] ??= []).push(fn); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 140, height: 140 }),
  };
  const win = { addEventListener: (type, fn) => { on[type] = [fn]; } };
  let pushes = 0;
  const stick = makeJoystick(el, () => pushes++, win);
  const fire = (type, pointerId, x = 70, y = 70) => { for (const fn of on[type]) fn({ pointerId, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} }); };
  return { stick, fire, get pushes() { return pushes; } };
}

test('it follows the finger that took it, no other, and lets go when that one lifts or the page loses you', () => {
  const p = pad();
  p.fire('pointerdown', 1);
  assert.equal(p.stick.input, null, 'touched in the middle: nothing yet');
  p.fire('pointermove', 1, 70, 0);
  near(p.stick.input.fwd, 1);
  p.fire('pointermove', 2, 70, 140); p.fire('pointerdown', 2, 70, 140); p.fire('pointerup', 2);
  near(p.stick.input.fwd, 1);
  assert.equal(p.pushes, 1);
  p.fire('pointerup', 1);
  assert.equal(p.stick.input, null);
  p.fire('pointerdown', 3, 70, 0); p.fire('blur', 3);
  assert.equal(p.stick.input, null);
});
