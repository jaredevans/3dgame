// How it ends (owner, 2026-12-27): the android wakes and leads; you follow it, without a key pressed, to the garage; it
// brings the helicopter out, you both get in, and it flies you to the roof of the tower, where it fits its own power unit
// in the door home, and is left behind. Pure: one act after another, each a generator that's handed the time gone by, dt, and tells a stage (index.js) what to
// do. It speaks as they do in Shakespeare's plays, in lines of his where one fits
// (owner, 2026-12-27). Everything in it takes a set time or is waited for only so long, so it always comes to an end.
import { PARK, LAND, PORTAL, EDGE, FLIGHT, flightAt, trail } from './flight.js';
import { NEEDS_CARD } from './story.js';

export const GAP = 2;                    // m you keep behind it
const WALK = 1.5, BRISK = 3, RUN = 5, Q = Math.PI / 2, SLOWEST = 0.1;   // m/s; s: the most one frame counts for
export const LAB = { hold: { x: 0, z: 1.8 }, sits: { x: 0, z: -0.85 }, stands: { x: 0, z: 0 } };   // in the lab: you; it
const OUT = { x: 0, z: 4.3 };            // by the lab's door
const LAB_DOOR = { x: -2.5, z: -54 }, GARAGE_DOOR = { x: 18, z: 12.4 };   // in the street
const IN = { x: PARK.x + 0.15, z: PARK.z - 1.7 };                         // by its open door, on the avenue
const DOWN = { x: LAND.x - 1.9, z: LAND.z };                              // and on the roof

// t s of f(k 0..1, dt, s gone), which always has its last at k = 1
function* beat(t, f = () => {}) {
  let u = 0;
  do { const dt = Math.min(SLOWEST, yield); u = Math.min(t, u + dt); f(t > 0 ? u / t : 1, dt, u); } while (u < t);
}
function* until(yes, most) { for (let u = 0; !yes() && u < most; u += Math.min(SLOWEST, yield)); return yes(); }
const ease = (k) => k * k * (3 - 2 * k);
function* tell(s, text) { s.say(text); yield* beat(1.5 + text.length * 0.055); }
// how bright the light round its chest is, the last of its power, k 0..1 of the way to its end: it flickers, ever weaker, and goes out
const DIPS = [[0.42, 0.46], [0.54, 0.56], [0.6, 0.67], [0.73, 0.76], [0.8, 0.88]], OFF = 0.93;
export const guttering = (k) => (k >= OFF ? 0 : k < DIPS[0][0] ? 1 : DIPS.some(([a, b]) => k >= a && k < b) ? 0.08 : 1 - 0.75 * ((k - DIPS[0][0]) / (OFF - DIPS[0][0])));
const face = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// it goes along points, and you after it; on(k): how far they've got
function* follow(s, points, pace, on = () => {}) {
  const you = { ...s.you }, t = trail([you, s.android, ...points]), start = far(you, s.android);
  let a = start, v = 0, p = 0;
  while (a < t.length) {
    const dt = Math.min(SLOWEST, yield);
    v = Math.min(pace, v + 5 * dt); a = Math.min(t.length, a + v * dt);
    s.walk(t.at(a), v);
    const to = Math.min(a - GAP, p + v * 1.3 * dt);   // (further behind than that, you make it up as you go)
    if (to > p) s.lead(t.at(p = to));
    on(a / t.length);
  }
  s.walk(t.at(a), 0);
}
// it goes alone, or you do
function* walks(s, points, pace = WALK) {
  const t = trail([s.android, ...points]);
  yield* beat(t.length / pace, (k) => s.walk(t.at(k * t.length), k < 1 ? pace : 0));
}
function* youWalk(s, points, pace = WALK) {
  const t = trail([s.you, ...points]);
  yield* beat(t.length / pace, (k) => s.lead(t.at(k * t.length)));
}
const both = function* (one, other) {   // side by side, till both are done
  let a = one.next(), b = other.next();
  while (!a.done || !b.done) { const dt = yield; if (!a.done) a = one.next(dt); if (!b.done) b = other.next(dt); }
};

const ACT = {
  *wake(s) {
    s.shot({ x: 2.7, y: 1.95, z: 2.6 }, { x: -0.35, y: 1, z: -0.5 });   // (from beside you, or you'd be in the way)
    yield* youWalk(s, [LAB.hold], 1.4);
    s.lead({ ...LAB.hold, yaw: Math.PI });
    yield* beat(1.6, (k) => s.unit(k));
    yield* beat(2.8, (k) => s.rise(k));
    yield* tell(s, 'What is the hour? Still seven minutes past three.');
    yield* tell(s, 'The time is out of joint.');
    yield* beat(1.5, (k) => s.stand(k));
    yield* tell(s, 'Good friend, thou hast given me back mine own heart. I was the pilot here.');
    if (!s.card) { yield* tell(s, NEEDS_CARD); return 'awake'; }
    s.act('Talking');
    yield* tell(s, 'That card thou bearest shall open the garage, and wake the helicopter within.');
    yield* tell(s, 'One charge was laid upon me: to bring the last soul home.');
    yield* tell(s, 'And thou art that soul. Come, follow me.');
    return null;
  },
  *lead(s) {
    s.stand(1);
    s.shot(null);
    yield* beat(0.4);
    yield* follow(s, [{ x: 1.1, z: 1.2 }, { x: 1.1, z: 3 }, OUT], WALK);
    s.leave();
    if (!(yield* until(() => !s.room, 5))) return 'lost';
    const way = s.way(LAB_DOOR, GARAGE_DOOR), t = trail(way);
    s.set(t.at(0)); s.put(t.at(GAP));
    let said = 0;
    const lines = [[0.1, 'By the pricking of my thumbs, something wicked this way comes.'], [0.55, 'Tarry not! The dark doth hunt whoso standeth still.']];
    yield* follow(s, way.filter((p, i) => i > 0 && far(p, way[0]) > GAP), RUN, (k) => { if (said < lines.length && k > lines[said][0]) s.say(lines[said++][1]); });
    s.go('garage');
    return (yield* until(() => s.room === 'garage' || s.stuck, 60)) && s.room === 'garage' ? null : 'lost';
  },
  *garage(s) {
    s.inside();
    s.put({ x: -5.6, z: -5.3, yaw: -Q });
    s.shot({ x: -2.6, y: 2.5, z: -7.5 }, { x: -7, y: 1.6, z: -3 });
    yield* walks(s, [{ x: -6.9, z: -5.2 }]);
    s.act('Interact');
    yield* beat(1.5);
    s.accept();
    s.say('Open, locks, whoever knocks!');
    yield* beat(4.5, (k) => s.open(ease(k)));
    s.shot({ x: 4.6, y: 3.6, z: -6.6 }, { x: -4.4, y: 1.5, z: -1.6 });
    yield* tell(s, 'Stay thou here. I shall bring it forth.');
    yield* walks(s, [{ x: -5, z: -3.4 }, { x: -1.15, z: -0.9 }], BRISK);
    yield* beat(0.8, (k) => s.door(k));
    s.hide();
    yield* beat(0.8, (k) => s.door(1 - k));
    yield* beat(2, (k) => s.spin(k));
    yield* beat(1.2, (k) => s.heli({ x: -1, y: 0.35 * ease(k), z: 1, yaw: -Q }));
    let going = false;
    yield* beat(3.6, (k) => { s.heli({ x: -1 - 13 * k * k, y: 0.35, z: 1, yaw: -Q, pitch: 0.05 * k }); if (k > 0.72 && !going) { going = true; s.leave(); } });
    return (yield* until(() => !s.room, 5)) ? null : 'lost';
  },
  *out(s) {
    s.outside(); s.open(1); s.spin(1); s.hide();
    const way = s.way(GARAGE_DOOR, { x: 9.8, z: 16.4 });
    s.set(trail(way).at(0));
    const eye = { x: -0.5, y: 2.6, z: 12.5 }, X0 = 21;
    yield* both(youWalk(s, way.slice(1), 2.2), beat(6.5, (k) => {
      const x = X0 + (PARK.x - X0) * (1 - (1 - k) ** 2);
      s.heli({ ...PARK, x, y: PARK.y + 0.4 }); s.shot(eye, { x: Math.min(x, 12), y: 1.7, z: 21.5 });
    }));
    yield* beat(1.2, (k) => s.heli({ ...PARK, y: PARK.y + 0.4 * (1 - ease(k)) }));
    yield* beat(1.5, (k) => { s.spin(1 - 0.7 * k); s.door(Math.max(0, k * 2 - 1)); });
    s.shot({ x: 1.6, y: 2.3, z: 16 }, { x: 7, y: 1.2, z: 20.8 });
    s.put({ x: IN.x, z: IN.z, yaw: Math.PI });
    yield* walks(s, [{ x: IN.x - 1.7, z: IN.z - 0.5 }]);
    s.put({ x: IN.x - 1.7, z: IN.z - 0.5, yaw: face({ x: IN.x - 1.7, z: IN.z - 0.5 }, s.you) });
    yield* tell(s, 'Get thee in, and quickly!');
    yield* youWalk(s, [{ x: IN.x + 0.4, z: IN.z - 1.6 }, IN], 2.2);
    s.aboard();
    yield* walks(s, [IN]);
    s.hide();
    yield* beat(0.8, (k) => s.door(1 - k));
    yield* beat(1.5, (k) => s.spin(0.3 + 0.7 * k));
    return null;
  },
  *flight(s) {
    s.outside(); s.open(1); s.aboard(); s.hide(); s.spin(1); s.door(0);
    let said = 0;
    const lines = [[3, 'Fair is foul, and foul is fair: hover through the fog and filthy air.'], [11, 'Look back! The dark doth swallow all behind us.'],
      [18, 'Put out the light, and then put out the light.'], [25.5, 'Upon yon roof there stands a door. When first it opened, time itself stood still.'], [33, 'What is past is prologue. Hold fast.']];
    yield* beat(FLIGHT, (k, dt, t) => {
      const p = flightAt(t);
      s.heli(p); s.fly(t); s.shot(p.cam, { x: p.x, y: p.y + 1.8 - 5 * Math.sin(Math.PI * k), z: p.z });   // (the city in view below it)
      if (said < lines.length && t > lines[said][0]) s.say(lines[said++][1]);
    });
    return null;
  },
  *roof(s) {
    s.outside(); s.aboard(); s.hide(); s.heli({ ...LAND, pitch: 0, roll: 0 }); s.fly(FLIGHT); s.unit(1);
    const c = flightAt(FLIGHT).cam;
    s.shot(c, { x: LAND.x, y: LAND.y + 1.8, z: LAND.z });
    yield* beat(2.5, (k) => { s.spin(1 - k); s.door(Math.max(0, k * 2 - 1)); });
    s.land({ ...DOWN, yaw: 0 });
    s.put({ x: DOWN.x, z: DOWN.z + GAP + 0.3, yaw: 0 });
    yield* beat(0.6);
    // it stops by the door; takes the power unit out of its own chest; and with what's left in it, fits it in the slot there
    const stop = { x: PORTAL.x + 1.1, z: PORTAL.z - 2.1 }, slot = { x: PORTAL.x + 0.74, z: PORTAL.z - 0.62 };
    const wall = { x: EDGE.x - 0.76, z: PORTAL.z - 1.7 };   // where it sits down, its back to the east wall
    yield* follow(s, [{ x: DOWN.x + 0.1, z: -51.6 }, { x: PORTAL.x - 0.2, z: PORTAL.z - 3.4 }, stop], WALK);
    s.shot({ x: PORTAL.x + 2.7, y: LAND.y + 2.2, z: PORTAL.z - 4 }, { x: PORTAL.x + 0.3, y: LAND.y + 0.9, z: PORTAL.z - 0.4 });
    s.put({ ...stop, yaw: face(stop, PORTAL) });
    yield* tell(s, 'The door is dead. It wanteth such a heart as mine.');
    s.put({ ...stop, yaw: face(stop, s.you) });   // (you see it do this)
    yield* tell(s, 'There is but one left in all this city, and I do carry it.');
    s.act('Interact');
    yield* beat(1, (k) => s.unit(1 - k));
    s.take();
    yield* beat(0.8);
    s.say('Here is my heart, thou dead door. Take it, and wake.');
    yield* walks(s, [slot], 0.7);
    s.put({ ...slot, yaw: 0 });
    s.act('Interact');
    yield* beat(1.1);
    s.install();
    yield* beat(2.4, (k) => s.portal(0.12 * k));
    // then it goes a few steps to the wall of the roof, sits down against it, its light goes, and it slumps
    s.shot({ x: PORTAL.x - 0.95, y: LAND.y + 1.6, z: PORTAL.z - 2.95 }, { x: PORTAL.x + 1.2, y: LAND.y + 0.85, z: PORTAL.z - 0.7 });   // (you're beside it, out of the way)
    yield* walks(s, [{ x: slot.x + 0.3, z: slot.z - 0.6 }, wall], 0.8);
    s.say('Nay, grieve not. I was charged to bring thee home, and it is done.');
    const came = face({ x: slot.x + 0.3, z: slot.z - 0.6 }, wall);
    yield* beat(0.9, (k) => s.put({ ...wall, yaw: came - (came + Q) * ease(k) }));
    yield* beat(2.8, (k) => s.sit(k, EDGE.x - wall.x));
    yield* beat(1.6);
    s.say('Out, out, brief candle! The rest is silence.');
    yield* beat(4.6, (k) => s.fade(k));
    yield* beat(1.1, (k) => s.fall(k));
    yield* beat(1.2);
    yield* beat(3.2, (k) => s.portal(0.12 + 0.88 * k));
    s.shot({ x: PORTAL.x - 1.4, y: LAND.y + 1.9, z: PORTAL.z - 5 }, { x: PORTAL.x + 0.9, y: LAND.y + 0.9, z: PORTAL.z - 0.9 });   // (from behind you, as you go to it)
    yield* youWalk(s, [{ x: PORTAL.x, z: PORTAL.z - 1.6 }]);
    s.lead({ x: PORTAL.x, z: PORTAL.z - 1.6, yaw: 0 });
    yield* beat(0.8);
    s.shot(null);
    return null;
  },
};
export const ACTS = Object.keys(ACT);

// the whole of it, from the act given -> 'roof': you're before the lit door, with your legs back; 'awake': the android is up,
// but wants the card; 'lost': a room wouldn't open. The last two leave it to be begun again, by speaking to the android
export function* play(s, from = 'wake') {
  for (const name of ACTS.slice(ACTS.indexOf(from))) { const end = yield* ACT[name](s); if (end) return end; }
  return 'roof';
}
