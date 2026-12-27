// Tokyo's people: ghosts (owner, 2026-12-27). Pale, half there, stopped in mid-step. You walk straight through one: it thins
// to almost nothing round you, and gathers again behind you, facing you. The rules are pure; THREE is handed to makeGhosts.
const FAR = 2, SOLID = 0.55, FAINT = 0.06;   // m from you where it begins to thin; how solid it looks from there, and at 0
const IN = 0.45, OUT = 0.7;                  // m: in it; and out of it again
const HOW_MANY = 24, PALE = '#b9c8e6', GLOW = 0.16;   // (a little light of their own, to be seen by at night)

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
  return true;
}
// the n of `points` nearest to p -> their places in the list, nearest first
export const nearestOf = (points, p, n) => points.map((q, i) => [Math.hypot(q.x - p.x, q.z - p.z), i])
  .sort((a, b) => a[0] - b[0]).slice(0, n).map(([, i]) => i);

// the kit's people made ghosts: those nearest to `from`, the rest taken away. animate: Polyfork's clips.mjs, which puts each
// into a walk and stops it there (without it they'd stand with their arms out) -> { list, update(p) }
export async function makeGhosts(THREE, people, from, animate) {
  const all = people.map((x) => x.object), keep = new Set(nearestOf(all.map((o) => o.position), from, HOW_MANY));
  const list = [];
  await Promise.all(all.map(async (object, i) => {
    if (!keep.has(i)) { object.visible = false; return; }
    const anim = await animate(object, { clips: ['Walk'] }).catch(() => null);
    anim?.play('Walk', { fade: 0 });
    anim?.update(0.15 + ((i * 0.37) % 1));   // each stopped at a moment of its own
    list.push({ object, materials: ghostly(THREE, object), state: {}, seen: null });
  }));
  return {
    list,
    // a frame, you being at p, and the sky's light `sky` (0..1: in the black before it comes, they can't be seen) -> how far
    // into one you are, 0..1
    update(p, sky = 1) {
      let nearest = Infinity;
      for (const g of list) {
        const at = g.object.position, d = Math.hypot(p.x - at.x, p.z - at.z), solid = thin(d);
        nearest = Math.min(nearest, d);
        const seen = solid * sky;
        if (seen !== g.seen) { g.seen = seen; for (const m of g.materials) { m.opacity = seen; if (m.emissive) m.emissiveIntensity = GLOW * sky; } }
        if (walkedThrough(g.state, at, p)) g.object.rotation.y = Math.atan2(p.x - at.x, p.z - at.z);
      }
      return Math.max(0, 1 - nearest);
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
