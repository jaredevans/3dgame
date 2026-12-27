// Tokyo's people: ghosts (owner, 2026-12-27). Pale, half there, stopped in mid-step. You walk straight through one: it thins
// to almost nothing round you, gathers again behind you, facing you, and walks after you for 2 s; then it's frozen again. Once
// the dark has begun they set off after you by themselves: the darker, the more of them, from further, for longer (bold). The
// rules are pure; THREE is handed to makeGhosts.
const FAR = 2, SOLID = 0.55, FAINT = 0.06;   // m from you where it begins to thin; how solid it looks from there, and at 0
const IN = 0.45, OUT = 0.7;                  // m: in it; and out of it again
const FOLLOW = 2, PACE = 1.05, GAP = 0.9;    // s it walks after you; m/s (the clip's own pace, or its feet would slide); how near it comes
const CLOSE = 5, EDGE = 0.09, TALL = 1.1, AWAY = 0.6, WAIT = [3, 14], TURNS = 45;   // m: never changed nearer than this; rad past the picture's edge; how big one is, m; s out of sight at least; s between changes; m: those that turn to you
const TURN = 3, BESIDE = 0.75, LEFT = 6;   // rad/s, walking; m between two of them; m: how far you've gone from a door for those at it to come after you
const HOW_MANY = 24, PALE = '#b9c8e6', GLOW = 0.5;   // (a little light of their own, to be seen by at night)

export function thin(d) {
  const k = Math.min(1, Math.max(0, d / FAR));
  return k === 1 ? SOLID : FAINT + (SOLID - FAINT) * k * k * (3 - 2 * k);
}
// whether you (p) have just come out of the ghost at g, having been in it (state: its own, kept between frames); then
// it has `long` s of walking after you in it
export function walkedThrough(state, g, p, long = FOLLOW) {
  const d = Math.hypot(p.x - g.x, p.z - g.z);
  if (d < IN) state.in = true;
  if (!state.in || d < OUT) return false;
  state.in = false;
  state.left = long; state.guard = false;
  return true;
}
// what the dark lets them do (dark: how dark it is round you, 0..1). follow: s one walks after you, walked through; and by
// themselves: how many at once, from how many m off, for about how many s, after about how many s of standing
export const bold = (dark) => ({ follow: FOLLOW + 10 * dark, many: dark > 0 ? Math.round(2 + 12 * dark) : 0, reach: dark > 0 ? 12 + 20 * dark : 0, walk: 3 + 9 * dark, rest: 12 - 10.5 * dark });
// whether one standing d m from you sets off after you now. state.guard: it's at a door you came out of, and waits till you've gone
export function setsOff(state, dt, { many, reach, walk, rest }, d, random = Math.random) {
  if (d > LEFT) state.guard = false;
  if (!many || state.guard || state.left > 0 || d > reach || d < GAP + 0.3) return false;
  state.rest = (state.rest ?? 0.4 + 1.2 * random()) - dt / rest;
  if (state.rest > 0) return false;
  state.rest = null; state.left = walk * (0.6 + 0.8 * random()); state.side = random() < 0.5 ? -1 : 1;
  return true;
}
// one with walking left in it (state.left, s) comes after you, at p: moves g -> how far. It stops GAP m short, and then waits
// for you to go on; free(x, z): whether it may stand there. What's in its way it goes round, by the side it began with
// (state.side) if it can; state.way: the way it went, rad
const ROUND = [0.6, 1.2, 1.65, 2.1, 2.6];
export function follow(state, g, p, dt, free = () => true) {
  const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
  if (!(state.left > 0) || d <= GAP) return 0;
  state.left -= dt;
  const step = Math.min(PACE * dt, d - GAP), side = state.side ?? 1;
  for (const off of [0, ...ROUND.map((a) => a * side), ...ROUND.map((a) => -a * side)]) {
    const c = Math.cos(off), n = Math.sin(off), ux = (dx * c + dz * n) / d, uz = (dz * c - dx * n) / d, x = g.x + ux * step, z = g.z + uz * step;
    if (!free(x, z)) continue;
    g.x = x; g.z = z; state.way = Math.atan2(ux, uz);
    if (off) state.side = Math.sign(off);
    return step;
  }
  return 0;
}
// a yaw turned towards another, by `most` rad at the most
export function turned(yaw, to, most) {
  const d = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
  return Math.abs(d) <= most ? to : yaw + Math.sign(d) * most;
}
// the n of `points` nearest to p -> their places in the list, nearest first
export const nearestOf = (points, p, n) => points.map((q, i) => [Math.hypot(q.x - p.x, q.z - p.z), i])
  .sort((a, b) => a[0] - b[0]).slice(0, n).map(([, i]) => i);

// those of `points` to keep, n of them: the nearest to each of `places` in turn -> their places in the list
export function spread(points, places, n) {
  const near = places.map((p) => nearestOf(points, p, points.length)), kept = new Set();
  for (let k = 0; kept.size < Math.min(n, points.length); k++) { const i = near[k % near.length].find((j) => !kept.has(j)); if (i !== undefined) kept.add(i); }
  return [...kept];
}
// Nobody sees one move, but as you walk through it. Whether one standing at `at` may be in the picture: eye { x, y, z, dx, dy,
// dz: the way it looks, half: rad from its middle to its corner }. Sooner yes than no
export function inView(eye, at) {
  const x = at.x - eye.x, y = 0.9 - eye.y, z = at.z - eye.z, d = Math.hypot(x, y, z);
  if (d < CLOSE) return true;
  return Math.acos(Math.min(1, Math.max(-1, (x * eye.dx + y * eye.dy + z * eye.dz) / d))) < eye.half + Math.asin(Math.min(1, TALL / d)) + EDGE;
}
// whether one out of sight (hidden) changes now (state: its own): it must have been so for a while, and its time come
export function restless(state, dt, hidden, random = Math.random) {
  state.wait ??= WAIT[0] + (WAIT[1] - WAIT[0]) * random();
  state.wait -= dt;
  state.away = hidden ? (state.away ?? 0) + dt : 0;
  if (state.wait > 0 || state.away < AWAY) return false;
  state.wait = null; state.away = 0;
  return true;
}
// where they stand round a door as you come out of it to `at`, the door looking out along yaw: close, and too close to get by but
// through one. free(x, z): whether one may stand there -> [{ x, z, yaw: facing you }]
const RING = 1.15, APART = 40 * Math.PI / 180;
export function ring(at, yaw, free) {
  return [-3, -2, -1, 0, 1, 2, 3].map((k) => { const a = yaw + k * APART; return { x: at.x + Math.sin(a) * RING, z: at.z + Math.cos(a) * RING, yaw: Math.atan2(-Math.sin(a), -Math.cos(a)) }; })
    .filter((g) => free(g.x, g.z));
}
// where n more stand as you come out: some way off before the door, with a clear way to you, and apart -> as ring. (Where
// there's little room there may be fewer)
const FROM = [7, 17], WIDE = 75 * Math.PI / 180;
export function approach(at, yaw, free, n, random = Math.random) {
  const all = [];
  for (let k = 0; k < 400 && all.length < n; k++) {
    const a = yaw + WIDE * (2 * random() - 1), d = FROM[0] + (FROM[1] - FROM[0]) * random(), sin = Math.sin(a), cos = Math.cos(a), x = at.x + sin * d, z = at.z + cos * d;
    let clear = all.every((g) => Math.hypot(g.x - x, g.z - z) > 1.2);
    for (let s = RING; clear && s <= d; s += 0.4) clear = free(at.x + sin * s, at.z + cos * s);
    if (clear && free(x, z)) all.push({ x, z, yaw: Math.atan2(-sin, -cos) });
  }
  return all;
}

// the kit's people made ghosts: those nearest to `places` [{ x, z }], the rest taken away. animate: Polyfork's clips.mjs, which puts each
// into a walk and stops it there (without it they'd stand with their arms out) -> { list, update(p, dt, sky, free, eye, dark), gather(at, yaw, free, more), forget(): none has met you; reset(): and each is where it
// first stood }
export async function makeGhosts(THREE, people, places, animate, random = Math.random) {
  const all = people.map((x) => x.object), keep = new Set(spread(all.map((o) => o.position), places, HOW_MANY));
  const list = [];
  await Promise.all(all.map(async (object, i) => {
    if (!keep.has(i)) { object.visible = false; return; }
    const anim = await animate(object, { clips: ['Walk'] }).catch(() => null);
    anim?.play('Walk', { fade: 0 });
    anim?.update(0.15 + ((i * 0.37) % 1));   // each stopped at a moment of its own
    list.push({ object, anim, solid: SOLID, materials: ghostly(THREE, object), state: {}, seen: null, first: { x: object.position.x, z: object.position.z, yaw: object.rotation.y } });
  }));
  const forget = () => { for (const g of list) { g.state = {}; g.after = g.walking = false; } };
  return {
    list, forget,
    reset() { forget(); for (const { object: { position, rotation }, first } of list) { position.x = first.x; position.z = first.z; rotation.y = first.yaw; } },
    // a frame, you being at p, and the sky's light `sky` (0..1: in the black before it comes, they can't be seen) -> how far
    // into one you are, 0..1. dt: s since the last; free: follow's; eye: inView's; dark: bold's
    update(p, dt = 0, sky = 1, free = () => true, eye = null, dark = 0) {
      const can = bold(dark);
      let nearest = Infinity, going = list.reduce((n, g) => n + (g.state.left > 0), 0);
      for (const g of list) {
        const at = g.object.position, d = Math.hypot(p.x - at.x, p.z - at.z), near = thin(d);
        nearest = Math.min(nearest, d);
        // one that has come after you doesn't thin for being near you, till you walk into it again; and it gathers slowly
        if (d < OUT) g.after = false;
        const want = g.after ? SOLID : near;
        g.solid = want < g.solid ? want : g.solid + (want - g.solid) * (1 - Math.exp(-dt * 4));
        const seen = g.solid * sky;
        if (seen !== g.seen) { g.seen = seen; for (const m of g.materials) { m.opacity = seen; if (m.emissive) m.emissiveIntensity = GLOW * sky; } }
        const to = Math.atan2(p.x - at.x, p.z - at.z);
        if (walkedThrough(g.state, at, p, can.follow)) { g.after = g.state.facing = true; g.object.rotation.y = to; }
        else if (going < can.many && setsOff(g.state, dt, can, d, random)) { g.after = g.state.facing = true; going++; }
        if (!g.state.facing) {
          if (eye && d < TURNS && restless(g.state, dt, !inView(eye, at), random)) g.object.rotation.y = to;
          continue;
        }
        // it turns to you first, and then comes; and none walks into another
        const { rotation } = g.object, ready = Math.abs(Math.sin((to - rotation.y) / 2)) < 0.4 || g.walking;
        const gone = ready ? follow(g.state, at, p, dt, (x, z) => free(x, z) && list.every((o) => {
          if (o === g) return true;
          const q = o.object.position, now = Math.hypot(x - q.x, z - q.z);
          return now > BESIDE || now >= Math.hypot(at.x - q.x, at.z - q.z);
        })) : 0;
        g.walking = gone > 0;
        rotation.y = turned(rotation.y, gone ? g.state.way : to, TURN * dt);
        if (gone) g.anim?.update(gone / PACE);   // (its feet move only as far as it does)
        if (!(g.state.left > 0)) g.state.facing = g.walking = false;
      }
      return Math.max(0, 1 - nearest);
    },
    // while you're in a room: the nearest come and stand round its door, where you'll come out; and `more` others further
    // off, who walk to you from there
    gather(at, yaw, free, more = 0) {
      const door = ring(at, yaw, free), others = approach(at, yaw, free, more, random);
      nearestOf(list.map((g) => g.object.position), at, door.length + others.length).forEach((i, k) => {
        const g = list[i], comes = k >= door.length, s = comes ? others[k - door.length] : door[k];
        g.object.position.x = s.x; g.object.position.z = s.z; g.object.rotation.y = s.yaw;
        g.state = comes ? { facing: true, left: Math.hypot(s.x - at.x, s.z - at.z) / PACE + 3, side: random() < 0.5 ? -1 : 1 } : { guard: true };
        g.after = comes; g.walking = false;
      });
    },
  };
}

// a figure's own pale, see-through materials -> those materials. Each of its meshes is drawn twice, after everything solid:
// first only its depth, so that its far side and the arm behind it don't show through its front
function ghostly(THREE, object) {
  const meshes = [], made = new Map(), pale = new THREE.Color(PALE);
  object.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const turn = (m) => {
    if (!made.has(m)) {
      const c = m.clone();
      c.color?.lerp(pale, 0.55);
      c.emissive?.set(PALE);
      Object.assign(c, { transparent: true, opacity: SOLID, depthWrite: false, depthFunc: THREE.LessEqualDepth });
      made.set(m, c);
    }
    return made.get(m);
  };
  for (const o of meshes) {
    o.material = Array.isArray(o.material) ? o.material.map(turn) : turn(o.material);
    o.castShadow = false; o.renderOrder = 2; o.userData.alwaysLit = true;
    const veil = o.clone(false);   // (a skinned mesh's shares its bones)
    veil.material = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    veil.renderOrder = 1; veil.castShadow = false; veil.receiveShadow = false;
    o.parent.add(veil);
  }
  return [...made.values()];
}
