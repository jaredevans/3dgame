// What Tokyo's rooms and its garage need made: boards with writing on, a plain door, a roller shutter, the garage's
// outside, the open locker. (THREE is handed in, as to door.js)

// a board w x h m with lines written on it, looking out along +z. size: the letters' height, m; glow: how far it's lit from within
export function writeBoard(THREE, w, h, { ground, ink, size, glow = 0, lines }) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), k = 640 / Math.max(w, h);
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  c.fillStyle = ground; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `bold ${Math.round(size * k)}px ui-monospace, Menlo, Consolas, monospace`;
  const step = Math.min(size * 1.45 * k, cv.height / lines.length);
  lines.forEach((l, i) => c.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * step, cv.width * 0.92));
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow, roughness: 0.8 }));
}

// a door in a wall, looking out along +z, its foot at the origin
export function plainDoor(THREE, colour = '#5a4a3c') {
  const g = new THREE.Group(), m = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...more });
  const box = (w, h, d, x, y, z, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); };
  const frame = m('#22252a');
  box(1, 2.1, 0.05, 0, 1.05, 0.03, m(colour));
  box(0.09, 2.2, 0.1, -0.55, 1.1, 0.04, frame); box(0.09, 2.2, 0.1, 0.55, 1.1, 0.04, frame); box(1.19, 0.09, 0.1, 0, 2.17, 0.04, frame);
  box(0.12, 0.03, 0.05, 0.36, 1.02, 0.08, m('#9aa1aa', { metalness: 0.8, roughness: 0.35 }));
  return g;
}

// a roller shutter w x h m, shut, looking out along +z, the middle of its foot at the origin
export function shutter(THREE, w, h) {
  const g = new THREE.Group(), n = Math.round(h / 0.16), slat = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, w, 6, 1).rotateZ(Math.PI / 2).scale(1, 1, 0.45), new THREE.MeshStandardMaterial({ color: '#8b939c', roughness: 0.55, metalness: 0.45 }), n);
  for (let k = 0; k < n; k++) slat.setMatrixAt(k, new THREE.Matrix4().makeTranslation(0, (k + 0.5) * h / n, 0));
  const rail = new THREE.MeshStandardMaterial({ color: '#33383f', roughness: 0.6, metalness: 0.4 });
  const box = (bw, bh, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.16), rail); b.position.set(x, y, 0.02); g.add(b); };
  g.add(slat);
  box(0.16, h, -w / 2 - 0.08, h / 2); box(0.16, h, w / 2 + 0.08, h / 2); box(w + 0.32, 0.4, 0, h + 0.2);
  return g;
}

// the garage from the street: site { x0, x1, z0, z1, h }, its room (rooms.js), PAVED m up
export function garageFront(THREE, site, room, y) {
  const g = new THREE.Group(), w = site.x1 - site.x0, d = site.z1 - site.z0, x = (site.x0 + site.x1) / 2, z = (site.z0 + site.z1) / 2;
  const box = (bw, bh, bd, bx, by, bz, color) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshStandardMaterial({ color, roughness: 0.92 })); b.position.set(bx, by, bz); g.add(b); };
  box(w, site.h, d, x, y + site.h / 2, z, '#83888e');
  box(w + 0.3, 0.35, d + 0.3, x, y + site.h, z, '#4a4e54');
  box(w + 0.1, 0.5, d + 0.1, x, y + 0.25, z, '#50545a');
  const s = shutter(THREE, room.shutter.w, room.shutter.h), door = plainDoor(THREE, '#3b4b59');
  s.position.set(site.x0 - 0.1, y, z + room.shutter.z); s.rotation.y = -Math.PI / 2;
  door.position.set(room.door.x, y, room.door.z - 0.06); door.rotation.y = room.door.yaw;
  // a lamp over the door, and its light down the wall
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.16), new THREE.MeshBasicMaterial({ color: '#ffe2a8' }));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), fade = c.createRadialGradient(64, 20, 2, 64, 40, 84);
  fade.addColorStop(0, 'rgba(255,214,140,.75)'); fade.addColorStop(1, 'rgba(255,214,140,0)');
  c.fillStyle = fade; c.fillRect(0, 0, 128, 128);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  lamp.position.set(room.door.x, y + 2.5, room.door.z - 0.1);
  pool.position.set(room.door.x, y + 1.45, room.door.z - 0.075); pool.rotation.y = Math.PI;
  g.add(s, door, lamp, pool);
  return g;
}

// locker 7 of the bank by the station, laid over the kit's: its number, its light, and once it's opened, its door standing
// wide. In the wall's own way: looking out along +z, its middle at the origin -> a Group, with userData.open(whether)
export function locker7(THREE) {
  const g = new THREE.Group(), W = 0.325, H = 0.285, paint = new THREE.MeshStandardMaterial({ color: '#dfe3ea', roughness: 0.7 });
  const leaf = new THREE.Group(), plate = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.016).translate(W / 2, 0, 0), paint);
  const seven = writeBoard(THREE, 0.1, 0.1, { ground: '#dfe3ea', ink: '#16181d', size: 0.09, glow: 0.35, lines: ['7'] });
  seven.position.set(W * 0.42, 0, 0.01); leaf.add(plate, seven); leaf.position.x = -W / 2;
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: '#040506' }));
  hole.position.z = -0.006;
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: '#5aa8ff' }));
  light.position.set(W * 0.36, H * 0.3, 0.02);
  g.add(leaf, hole, light);
  g.userData.open = (yes) => { leaf.rotation.y = yes ? -1.9 : 0; light.visible = !yes; };
  return g;
}
