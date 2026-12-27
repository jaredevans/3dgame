// How it ends (owner, 2026-12-27): the android wakes and leads; you follow it, without a key pressed, to the garage; it
// brings the helicopter out, you both get in, and it flies you to the roof of the tower, where it gives its own power unit
// to the door home. Pure: one act after another, each a generator that's handed the time gone by, dt, and tells a stage (index.js) what to
// do. Everything in it takes a set time or is waited for only so long, so it always comes to an end.
import { PARK, LAND, PORTAL, FLIGHT, flightAt, trail } from './flight.js';
import { NEEDS_CARD } from './story.js';

export const GAP = 2;                    // m you keep behind it
const WALK = 2, RUN = 5, Q = Math.PI / 2, SLOWEST = 0.1;   // m/s; s: the most one frame counts for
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
function* tell(s, text) { s.say(text); yield* beat(1.3 + text.length * 0.05); }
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
    yield* youWalk(s, [LAB.hold], 1.4);
    s.lead({ ...LAB.hold, yaw: Math.PI });
    yield* beat(1.6, (k) => s.unit(k));
    yield* beat(2.8, (k) => s.rise(k));
    yield* tell(s, 'Three. Oh. Seven.');
    yield* tell(s, 'It is still three oh seven.');
    yield* beat(1.5, (k) => s.stand(k));
    yield* tell(s, 'This unit is mine. I was the pilot.');
    if (!s.card) { yield* tell(s, NEEDS_CARD); return 'awake'; }
    s.act('Talking');
    yield* tell(s, 'Your card opens the garage. It unlocks the helicopter.');
    yield* tell(s, 'My last order: bring the last person home.');
    return null;
  },
  *lead(s) {
    s.stand(1);
    yield* tell(s, 'That is you. Follow me.');
    yield* follow(s, [{ x: 1.1, z: 1.2 }, { x: 1.1, z: 3 }, OUT], WALK);
    s.leave();
    if (!(yield* until(() => !s.room, 5))) return 'lost';
    const way = s.way(LAB_DOOR, GARAGE_DOOR), t = trail(way);
    s.set(t.at(0)); s.put(t.at(GAP));
    let said = 0;
    const lines = [[0.12, 'Do not stop.'], [0.5, 'The dark follows whoever stops.']];
    yield* follow(s, way.filter((p, i) => i > 0 && far(p, way[0]) > GAP), RUN, (k) => { if (said < lines.length && k > lines[said][0]) s.say(lines[said++][1]); });
    s.go('garage');
    return (yield* until(() => s.room === 'garage' || s.stuck, 60)) && s.room === 'garage' ? null : 'lost';
  },
  *garage(s) {
    s.inside();
    s.put({ x: -5.6, z: -5.3, yaw: -Q });
    s.shot({ x: 4.6, y: 3.6, z: -6.6 }, { x: -4.4, y: 1.5, z: -1.6 });
    yield* walks(s, [{ x: -6.9, z: -5.2 }]);
    s.act('Interact');
    yield* beat(1.5);
    s.accept();
    s.say('CARD ACCEPTED. PILOT PRESENT.');
    yield* beat(4.5, (k) => s.open(ease(k)));
    yield* tell(s, 'Wait there. I will bring it out.');
    yield* walks(s, [{ x: -5, z: -3.4 }, { x: -1.15, z: -0.9 }]);
    yield* beat(0.8, (k) => s.door(k));
    s.hide();
    yield* beat(0.8, (k) => s.door(1 - k));
    yield* beat(3, (k) => s.spin(k));
    yield* beat(1.2, (k) => s.heli({ x: -1, y: 0.35 * ease(k), z: 1, yaw: -Q }));
    let going = false;
    yield* beat(4.5, (k) => { s.heli({ x: -1 - 13 * k * k, y: 0.35, z: 1, yaw: -Q, pitch: 0.05 * k }); if (k > 0.72 && !going) { going = true; s.leave(); } });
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
    s.put({ x: IN.x, z: IN.z, yaw: Math.PI });
    yield* walks(s, [{ x: IN.x - 1.7, z: IN.z - 0.5 }]);
    s.put({ x: IN.x - 1.7, z: IN.z - 0.5, yaw: face({ x: IN.x - 1.7, z: IN.z - 0.5 }, s.you) });
    yield* tell(s, 'Get in.');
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
    const lines = [[4, 'Do not look down for long.'], [14, 'It is putting the lights out behind us.'], [25, 'There is a door on the roof. It is why everything stopped.']];
    yield* beat(FLIGHT, (k, dt, t) => {
      const p = flightAt(t);
      s.heli(p); s.fly(p); s.shot(p.cam, { x: p.x, y: p.y + 1.8, z: p.z });
      if (said < lines.length && t > lines[said][0]) s.say(lines[said++][1]);
    });
    return null;
  },
  *roof(s) {
    s.outside(); s.aboard(); s.hide(); s.heli({ ...LAND, pitch: 0, roll: 0 }); s.fly(flightAt(FLIGHT)); s.unit(1);
    const c = flightAt(FLIGHT).cam;
    s.shot(c, { x: LAND.x, y: LAND.y + 1.8, z: LAND.z });
    yield* beat(2.5, (k) => { s.spin(1 - k); s.door(Math.max(0, k * 2 - 1)); });
    s.land({ ...DOWN, yaw: 0 });
    s.put({ x: DOWN.x, z: DOWN.z + GAP + 0.3, yaw: 0 });
    yield* beat(0.6);
    const stop = { x: PORTAL.x - 1.3, z: PORTAL.z - 1.2 };
    yield* follow(s, [{ x: DOWN.x + 0.1, z: -51.6 }, { x: PORTAL.x - 0.6, z: PORTAL.z - 2.6 }, stop], WALK);
    s.put({ ...stop, yaw: face(stop, PORTAL) });
    yield* tell(s, 'The door is dead. It needs a power unit.');
    yield* tell(s, 'There is one left. Mine.');
    s.put({ ...stop, yaw: face(stop, s.you) });
    yield* tell(s, 'Last order: bring the last person home. Done.');
    s.put({ ...stop, yaw: face(stop, PORTAL) });
    s.act('Interact');
    yield* beat(1.6, (k) => s.unit(1 - k));
    s.sleep();
    yield* beat(3.2, (k) => s.portal(k));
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
