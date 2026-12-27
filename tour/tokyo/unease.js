// What makes the other Tokyo one to get out of, put together a frame at a time: the dark that closes on you (dark.js), the
// ghosts (ghosts.js), and the step too many (steps.js). Pure but for what it's handed.
import { ALL } from './glow.js';
import { makeDark } from './dark.js';
import { makeSteps } from './steps.js';
import { liftAt } from './flight.js';

const JUMP = 1;   // m a frame: you were set down somewhere else, and didn't walk
const COME = [5, 7, 9];   // how many walk to you as you come out of a room, besides those at the door: with one thing found, two, three

// player: its state { x, z, yaw } is read; start { x, z }: where you come in; free(x, z): whether a ghost may stand there;
// prints: steps.js makePrints; sound(): a footfall; blacken(k): the dark's part of the veil; wakeUp(): it has caught you: to be
// put where you came in
export function makeUnease({ player, ghosts, prints, sound, blacken, wakeUp, free, start, random = Math.random }) {
  let gloom = makeDark(), steps = makeSteps(random), was = null, before = null, flight = null, found = 0;
  return {
    get gloom() { return gloom; },
    // a trip begins, with nothing of the last one's
    enter() {
      gloom = makeDark(); steps = makeSteps(random); was = before = flight = null;
      prints.clear(); ghosts.reset(); blacken(0);
    },
    // a frame, once you've moved. led: it's the ending that moves you; room: you're in one; busy: at its door, on the way in or
    // out; away: up in the air, or on the roof; cut: you're told where to look; held: how many things you've found; arrived: the
    // lights are up; sky: how far the sky is, 0..1; eye(): ghosts.js inView's -> how far into a ghost you are, 0..1
    frame(dt, { led, room, busy, away, cut, held, arrived, sky, eye }) {
      if (arrived && held) gloom.begin();
      found = held;
      const { x, z } = player.state, d = was && !room ? Math.hypot(x - was.x, z - was.z) : 0;
      const caught = gloom.step(dt, { moved: d > JUMP ? 0 : d, safe: !!(led || room || busy || away), held, hold: !!busy && !room });
      if (caught) { gloom.wake(); ghosts.forget(); wakeUp(); }
      blacken(gloom.blind);
      was = room ? null : { x: player.state.x, z: player.state.z };
      if (room) return 0;
      const chill = away ? 0 : ghosts.update(player.state, dt, sky, free, cut ? null : eye(), led || cut ? 0 : gloom.dread(held)) * sky;   // (told where to look, you may see any of them)
      const print = gloom.on && !led && !away ? steps(dt, player.state) : null;
      if (print) { prints.lay(print); sound(); }
      prints.update(dt);
      return chill;
    },
    // you come out of a room to `at`, its door looking out along yaw: they're there (nobody saw them come), and others
    // come to you
    out(at, yaw, led) { if (gloom.on && !led) ghosts.gather(at, yaw, free, COME[Math.min(COME.length, Math.max(1, found)) - 1]); },
    // t s into the flight: the lights come on once more, from what was left of them
    fly(t) { before ??= { radius: gloom.radius, sky: gloom.sky, level: gloom.level }; flight = liftAt(t, before.radius, before.sky, before.level); },
    // the circle of light, `most` m at the most (the arrival's); how much of the sky's colour there is, and of its light; how far you see
    light(most = ALL) {
      const l = flight ?? { ...(gloom.on ? { x: player.state.x, z: player.state.z } : { x: start.x, z: start.z }), radius: gloom.radius, seen: gloom.radius, sky: gloom.sky, level: gloom.level };
      return { ...l, radius: Math.min(most, l.radius) };
    },
  };
}
