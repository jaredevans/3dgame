// The door in Downtown City that nothing but the sign over it mentions (owner, 2026-12-27).
const STEEL = '#2b2f36', BLUE = '#5aa8ff';

// a plain steel door in its frame, light the colour of the tower's showing under it: its foot at the origin,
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

// the sign over it (owner, 2026-12-27), as its lines: before you've been through, and once you've come back. A weathered
// board, lettered by hand, standing out a little from the wall over the door buildDoor makes -> a Mesh, whose
// userData.write(lines) letters it afresh
export const SIGN = { before: ['Beware all ye', 'who enter!'], after: ['Beware Nevermore'] };
export function buildSign(THREE, lines) {
  const W = 1.7, H = 0.68, cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.width = 1024; cv.height = Math.round(1024 * H / W);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const write = (say) => {
    c.fillStyle = '#4a3524'; c.fillRect(0, 0, cv.width, cv.height);
    for (let k = 0; k < 90; k++) {   // the grain, and the gaps between its three planks
      c.fillStyle = k % 2 ? 'rgba(20,12,6,.16)' : 'rgba(150,115,80,.10)';
      c.fillRect((k * 397) % 1024 - 200, (k * 61) % cv.height, 260 + (k * 83) % 500, 1 + k % 3);
    }
    c.fillStyle = 'rgba(12,7,3,.75)';
    for (const y of [1, 2]) c.fillRect(0, (cv.height * y) / 3 - 2, cv.width, 4);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9dcc0';
    c.font = "bold 150px 'Luminari', 'Papyrus', 'Palatino Linotype', Palatino, Georgia, serif";
    say.forEach((line, i) => c.fillText(line, cv.width / 2, cv.height * (0.51 + 0.44 * (i - (say.length - 1) / 2)), cv.width * 0.92));
    map.needsUpdate = true;
  };
  write(lines);
  const wood = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 0.95 });
  const front = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18, roughness: 0.95 });   // (read by night too)
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.06), [wood, wood, wood, wood, front, wood]);   // (its fifth side: +z)
  board.name = 'the sign over the door'; board.userData.write = write;
  board.position.set(0, 2.66, 0.09); board.rotation.z = -0.035;   // (hung a little crooked)
  return board;
}

// where it is: in the City kit's own frame, in the blank side wall of a walk-up on the east street, looking out over the
// street; and how close you must be to it (m)
export const DOOR = { x: 56, z: 16, yaw: Math.PI / 2, reach: 1.6 };

// whether you (p) are at a door standing at spot { x, z, yaw }: in front of it, close to
export function atDoor(p, spot, reach = DOOR.reach) {
  const dx = p.x - spot.x, dz = p.z - spot.z, sin = Math.sin(spot.yaw), cos = Math.cos(spot.yaw);
  const out = dx * sin + dz * cos, along = dx * cos - dz * sin;
  return out > 0 && out <= reach && Math.abs(along) <= 0.9;
}

// where you stand coming back through it, and the way you face: before it, along its wall. (Facing out from it, the camera
// behind you would be inside the building)
export const backAt = ({ x, z, yaw }) => ({ x: x + Math.sin(yaw) * 1.2, z: z + Math.cos(yaw) * 1.2, yaw: yaw + Math.PI / 2 });

// The trip through it and back: a black veil closes, the other world is loaded behind it (once: kept for the next trip,
// unless it failed or never answered), and it opens there; the same coming home, with nothing to load.
//   phase: 'home' -> 'closing' -> 'loading' -> 'away' -> 'returning' -> 'home'
// load(job) -> a promise of the world; veil(k): how far closed it is, 0..1; onAway(world), onHome(), onFail(err): called with
// it closed. patience: s to wait with nothing coming in before giving up (err.stalled). The load says how it's doing:
// job.alive() as each piece comes in; job.building() once it begins to build, before which it must look at job.off (given
// up on: stop there). Given up on while it builds, it's let finish, and kept for the next try: there's never a second world
const VEIL = 0.6;   // s to close, or open
export function makeTrip({ load, veil, onAway, onHome, onFail, patience = 45 }) {
  let phase = 'home', shut = 0, loading = null, got = null, waited = 0;   // loading: the job of the load under way, or done
  const move = (to, dt) => {
    const next = to > shut ? Math.min(to, shut + dt / VEIL) : Math.max(to, shut - dt / VEIL);
    if (next !== shut) { shut = next; veil(shut); }
    return shut === to;
  };
  const drop = () => { loading = got = null; };
  const fail = (err) => { phase = 'home'; onFail(err); };
  const ask = () => {
    const mine = loading = { off: false, built: false, alive() { waited = 0; }, building() { mine.built = true; } };
    load(mine).then((world) => { if (loading === mine) got = { world }; }, (err) => {
      if (loading !== mine) return;
      if (phase === 'home') drop(); else got = { err };   // (home: given up on already, and nobody's waiting)
    });
  };
  const giveUp = () => {
    if (!loading.built) { loading.off = true; drop(); }
    fail(Object.assign(new Error('nothing more came in'), { stalled: true }));
  };
  return {
    get phase() { return phase; },
    start() { if (phase !== 'home') return false; phase = 'closing'; return true; },
    leave() { if (phase !== 'away') return false; phase = 'returning'; return true; },
    step(dt) {
      if (phase === 'closing') { if (move(1, dt)) { phase = 'loading'; waited = 0; if (!loading) ask(); } }
      else if (phase === 'loading') {
        waited += dt;
        if (got?.err) { const { err } = got; drop(); fail(err); }
        else if (got) { phase = 'away'; onAway(got.world); }
        else if (waited > patience) giveUp();
      } else if (phase === 'returning') { if (move(1, dt)) { phase = 'home'; onHome(); } }
      else move(0, dt);
    },
  };
}
