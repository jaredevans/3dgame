// Going into a room off Tokyo's streets and coming out again: each by the trip its door makes (door.js makeTrip: a black
// veil, the room built behind it the first time, and kept), one at a time.
import { makeTrip } from './door.js';

// ids: the rooms'. load(id, job) -> a promise of the room; veil(k); called with the veil closed: onIn(room, id), onOut(id),
// onFail(err, id). -> { room: the id of the one you're in, or null; busy: on the way in or out; opening: waiting on its load }
export function makeVisits({ ids, load, veil, onIn, onOut, onFail }) {
  const trips = ids.map((id) => [id, makeTrip({
    load: (job) => load(id, job), veil,
    onAway: (room) => onIn(room, id), onHome: () => onOut(id), onFail: (err) => onFail(err, id),
  })]);
  const now = () => trips.find(([, t]) => t.phase !== 'home');
  return {
    get room() { const n = now(); return n && (n[1].phase === 'away' || n[1].phase === 'returning') ? n[0] : null; },
    get busy() { const n = now(); return !!n && n[1].phase !== 'away'; },
    get opening() { return now()?.[1].phase === 'loading'; },
    start(id) { return !now() && trips.find(([k]) => k === id)[1].start(); },
    leave() { return now()?.[1].leave() ?? false; },
    step(dt) { for (const [, t] of trips) t.step(dt); },
  };
}

// the nearest place to p that free(x, z) says yes to, within 3 m (p itself, if there's none)
export function clearSpot(p, free) {
  if (free(p.x, p.z)) return p;
  for (let r = 0.2; r <= 3; r += 0.2) for (let k = 0; k < 16; k++) {
    const x = p.x + Math.sin(k * Math.PI / 8) * r, z = p.z + Math.cos(k * Math.PI / 8) * r;
    if (free(x, z)) return { x, z };
  }
  return p;
}
