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
