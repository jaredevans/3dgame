// Tokyo's people: ghosts (owner, 2026-12-27). Pale, half there, stopped in mid-step. You walk straight through one: it thins
// to almost nothing round you, gathers again behind you, facing you, and walks after you for 2 s; then it's frozen again. The
// rules are pure; THREE is handed to makeGhosts.
const FAR = 2, SOLID = 0.55, FAINT = 0.06;   // m from you where it begins to thin; how solid it looks from there, and at 0
const IN = 0.45, OUT = 0.7;                  // m: in it; and out of it again
const FOLLOW = 2, PACE = 1.05, GAP = 0.9;    // s it walks after you; m/s (the clip's own pace, or its feet would slide); how near it comes
const CLOSE = 5, EDGE = 0.09, TALL = 1.1, AWAY = 0.6, WAIT = [3, 14], TURNS = 45;   // m: never changed nearer than this; rad past the picture's edge; how big one is, m; s out of sight at least; s between changes; m: those that turn to you
const HOW_MANY = 24, PALE = '#b9c8e6', GLOW = 0.5;   // (a little light of their own, to be seen by at night)

export function thin(d) {
  const k = Math.min(1, Math.max(0, d / FAR));
  return k === 1 ? SOLID : FAINT + (SOLID - FAINT) * k * k * (3 - 2 * k);
}
// whether you (p) have just come out of the ghost at g, having been in it (state: its own, kept between frames)
export function walkedThrough(state, g, p) {
  const d = Math.hypot(p.x - g.x, p.z - g.z);
  if (d < IN) state.in = true;
  if (!state.in || d < OUT) return false;
  state.in = false;
  state.left = FOLLOW;
  return true;
}
// a ghost you've walked through (state.left: s of walking left in it) comes after you, at p: moves g -> how far. It stops
// GAP m short, and then waits for you to go on; free(x, z): whether it may stand there
export function follow(state, g, p, dt, free = () => true) {
  const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
  if (!(state.left > 0) || d <= GAP) return 0;
  state.left -= dt;
  const step = Math.min(PACE * dt, d - GAP), x = g.x + (dx / d) * step, z = g.z + (dz / d) * step;
  if (!free(x, z)) return 0;
  g.x = x; g.z = z;
  return step;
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

// the kit's people made ghosts: those nearest to `places` [{ x, z }], the rest taken away. animate: Polyfork's clips.mjs, which puts each
// into a walk and stops it there (without it they'd stand with their arms out) -> { list, update(p, dt, sky, free, eye), gather(at, yaw, free), forget(): none has met you; reset(): and each is where it
// first stood }
export async function makeGhosts(THREE, people, places, animate) {
  const all = people.map((x) => x.object), keep = new Set(spread(all.map((o) => o.position), places, HOW_MANY));
  const list = [];
  await Promise.all(all.map(async (object, i) => {
    if (!keep.has(i)) { object.visible = false; return; }
    const anim = await animate(object, { clips: ['Walk'] }).catch(() => null);
    anim?.play('Walk', { fade: 0 });
    anim?.update(0.15 + ((i * 0.37) % 1));   // each stopped at a moment of its own
    list.push({ object, anim, solid: SOLID, materials: ghostly(THREE, object), state: {}, seen: null, first: { x: object.position.x, z: object.position.z, yaw: object.rotation.y } });
  }));
  const forget = () => { for (const g of list) { g.state = {}; g.after = false; } };
  return {
    list, forget,
    reset() { forget(); for (const { object: { position, rotation }, first } of list) { position.x = first.x; position.z = first.z; rotation.y = first.yaw; } },
    // a frame, you being at p, and the sky's light `sky` (0..1: in the black before it comes, they can't be seen) -> how far
    // into one you are, 0..1. dt: s since the last; free: follow's; eye: inView's
    update(p, dt = 0, sky = 1, free = undefined, eye = null) {
      let nearest = Infinity;
      for (const g of list) {
        const at = g.object.position, d = Math.hypot(p.x - at.x, p.z - at.z), near = thin(d);
        nearest = Math.min(nearest, d);
        // one that has come after you doesn't thin for being near you, till you walk into it again; and it gathers slowly
        if (d < OUT) g.after = false;
        const want = g.after ? SOLID : near;
        g.solid = want < g.solid ? want : g.solid + (want - g.solid) * (1 - Math.exp(-dt * 4));
        const seen = g.solid * sky;
        if (seen !== g.seen) { g.seen = seen; for (const m of g.materials) { m.opacity = seen; if (m.emissive) m.emissiveIntensity = GLOW * sky; } }
        if (walkedThrough(g.state, at, p)) { g.after = true; g.state.facing = true; }
        if (!g.state.facing) {
          if (eye && d < TURNS && restless(g.state, dt, !inView(eye, at))) g.object.rotation.y = Math.atan2(p.x - at.x, p.z - at.z);
          continue;
        }
        g.object.rotation.y = Math.atan2(p.x - at.x, p.z - at.z);
        const gone = follow(g.state, at, p, dt, free);
        if (gone) g.anim?.update(gone / PACE);   // (its feet move only as far as it does)
        if (!(g.state.left > 0)) g.state.facing = false;
      }
      return Math.max(0, 1 - nearest);
    },
    // while you're in a room: the nearest come and stand round its door, where you'll come out
    gather(at, yaw, free) {
      const spots = ring(at, yaw, free), near = nearestOf(list.map((g) => g.object.position), at, spots.length);
      near.forEach((i, k) => {
        const g = list[i], s = spots[k];
        g.object.position.x = s.x; g.object.position.z = s.z; g.object.rotation.y = s.yaw;
        g.state = {}; g.after = false;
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
