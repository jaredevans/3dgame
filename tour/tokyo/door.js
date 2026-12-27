// The door in Downtown City that nothing points out (owner, 2026-12-27).
const STEEL = '#2b2f36', BLUE = '#5aa8ff';

// a plain steel door in its frame, no sign on it, light the colour of the tower's showing under it: its foot at the origin,
// looking out along its +z -> a Group. (THREE is handed in: this file's rules are tested without it)
export function buildDoor(THREE) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.55, metalness: 0.5 });
  g.name = 'a door';
  const box = (w, h, d, x, y, z, m = steel) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const frame = new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.7, metalness: 0.3 });
  box(1, 2.06, 0.06, 0, 1.07, 0.05);
  box(0.09, 2.2, 0.14, -0.55, 1.1, 0.05, frame); box(0.09, 2.2, 0.14, 0.55, 1.1, 0.05, frame); box(1.19, 0.09, 0.14, 0, 2.17, 0.05, frame);
  box(0.03, 0.16, 0.07, 0.38, 1.05, 0.1, new THREE.MeshStandardMaterial({ color: '#8b929c', roughness: 0.35, metalness: 0.8 }));
  const light = new THREE.MeshBasicMaterial({ color: BLUE });
  for (const o of [box(0.98, 0.03, 0.05, 0, 0.02, 0.05, light)]) o.userData.alwaysLit = true;
  // and a little of it on the ground before it
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.16, depthWrite: false }));
  spill.position.set(0, 0.03, 0.45); spill.userData.alwaysLit = true;
  g.add(spill);
  return g;
}

// where it is: in the City kit's own frame, in the blank side wall of a walk-up on the east street, looking out over the
// street; and how close you must be to it (m)
export const DOOR = { x: 56, z: 16, yaw: Math.PI / 2, reach: 1.6 };

// whether you (p) are at a door standing at spot { x, z, yaw }: in front of it, close to
export function atDoor(p, spot) {
  const dx = p.x - spot.x, dz = p.z - spot.z, sin = Math.sin(spot.yaw), cos = Math.cos(spot.yaw);
  const out = dx * sin + dz * cos, along = dx * cos - dz * sin;
  return out > 0 && out <= DOOR.reach && Math.abs(along) <= 0.9;
}

// where you stand coming back through it, and the way you face: before it, along its wall. (Facing out from it, the camera
// behind you would be inside the building)
export const backAt = ({ x, z, yaw }) => ({ x: x + Math.sin(yaw) * 1.2, z: z + Math.cos(yaw) * 1.2, yaw: yaw + Math.PI / 2 });

// The trip through it and back: a black veil closes, the other world is loaded behind it (once: kept for the next trip,
// unless it failed or never answered), and it opens there; the same coming home, with nothing to load.
//   phase: 'home' -> 'closing' -> 'loading' -> 'away' -> 'returning' -> 'home'
// load() -> a promise of the world; veil(k): how far closed it is, 0..1; onAway(world), onHome(), onFail(err): called with
// it closed. patience: s to wait for a load
const VEIL = 0.6;   // s to close, or open
export function makeTrip({ load, veil, onAway, onHome, onFail, patience = 90 }) {
  let phase = 'home', shut = 0, loading = null, got = null, waited = 0;
  const move = (to, dt) => {
    const next = to > shut ? Math.min(to, shut + dt / VEIL) : Math.max(to, shut - dt / VEIL);
    if (next !== shut) { shut = next; veil(shut); }
    return shut === to;
  };
  const fail = (err) => { loading = got = null; phase = 'home'; onFail(err); };
  const ask = () => {
    const mine = loading = load();
    mine.then((world) => { if (loading === mine) got = { world }; }, (err) => { if (loading === mine) got = { err }; });
  };
  return {
    get phase() { return phase; },
    start() { if (phase !== 'home') return false; phase = 'closing'; waited = 0; return true; },
    leave() { if (phase !== 'away') return false; phase = 'returning'; return true; },
    step(dt) {
      if (phase === 'closing') { if (move(1, dt)) { phase = 'loading'; if (!loading) ask(); } }
      else if (phase === 'loading') {
        waited += dt;
        if (got?.err) fail(got.err);
        else if (got) { phase = 'away'; onAway(got.world); }
        else if (waited > patience) fail(new Error('it never answered'));
      } else if (phase === 'returning') { if (move(1, dt)) { phase = 'home'; onHome(); } }
      else move(0, dt);
    },
  };
}
