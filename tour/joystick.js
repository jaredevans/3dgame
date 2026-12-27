// The thumb joystick, on a phone or tablet: while you're on foot, a pad at the bottom of the screen that walks and turns
// you (owner, 2026-12-26: the panel's W and D keys were almost impossible to walk with). Push it up to go forward, the
// further the faster, all the way to run; down to step back; to either side to turn, both at once to go round a bend. The
// keys still work beside it. No three.js: Node tests what a push means.
import { WALK, RUN } from './walk.js';

export const STICK = { reach: 52, dead: 0.16, walk: 0.5, back: WALK * 2 };   // px of a full push; the parts of it (0..1) that do nothing, and that walk; m/s back

// a push (dx right, dy down, px from the pad's middle) -> what the walker does (walk.js, foot-view.js): fwd and right as
// parts of a run and of the fastest turn, -1..1, or null: hardly pushed. And where the knob is, px
export function push(dx, dy) {
  const d = Math.hypot(dx, dy), k = d > STICK.reach ? STICK.reach / d : 1;
  const x = (dx * k) / STICK.reach, y = (-dy * k) / STICK.reach;
  const past = (v) => Math.max(0, (Math.abs(v) - STICK.dead) / (1 - STICK.dead));   // 0..1 beyond the dead middle
  const far = past(y), slow = STICK.walk;
  const pace = far <= slow ? (WALK * far) / slow : WALK + ((RUN - WALK) * (far - slow)) / (1 - slow);
  const fwd = y >= 0 ? pace / RUN : -Math.min(pace, STICK.back) / RUN;
  const right = Math.sign(x) * past(x) ** 1.5;   // (gently at first, to keep to a line)
  const knob = { x: dx * k, y: dy * k };
  return { input: fwd || right ? { fwd: fwd || 0, right: right || 0, run: true } : null, knob };
}

// the pad `el` (its knob its first child) -> { input: what it's asking for now, or null; reset() }. onPush: called as a
// finger's push first asks for something (auto mode gives you the controls)
export function makeJoystick(el, onPush = () => {}, win = window) {
  const knob = el.firstElementChild, stick = { input: null, reset };
  let finger = null, cx = 0, cy = 0;
  function move(e) {
    const p = push(e.clientX - cx, e.clientY - cy);
    knob.style.transform = `translate(${p.knob.x}px, ${p.knob.y}px)`;
    if (p.input && !stick.input) onPush();
    stick.input = p.input;
  }
  function reset() { finger = null; stick.input = null; knob.style.transform = ''; el.classList.remove('held'); }
  // (each kept to the pad: the finger isn't also dragging the view round, player.js)
  const on = (type, fn) => el.addEventListener(type, (e) => { e.stopPropagation(); if (finger === null ? type === 'pointerdown' : e.pointerId === finger) fn(e); });
  on('pointerdown', (e) => {
    e.preventDefault();
    const r = el.getBoundingClientRect();
    finger = e.pointerId; cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    el.setPointerCapture?.(e.pointerId);   // (held though the finger slides off the pad)
    el.classList.add('held');
    move(e);
  });
  on('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, reset);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  win.addEventListener('blur', reset);
  return stick;
}

// a touch screen, or the first touch of one on a computer that has both: the page shows the joystick (tour.html)
export function noteTouch(doc = document, win = window) {
  const yes = () => doc.body.classList.add('touch');
  if (win.matchMedia?.('(pointer: coarse)').matches) yes();
  else doc.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') yes(); }, true);
}
