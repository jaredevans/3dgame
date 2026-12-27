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

// the staff list: a sheet of paper pinned to a cork board, looking out along +z, its back at the origin
export function staffBoard(THREE, { print, heading }, staff) {
  const W = 0.44, H = 0.6, K = 1700, cv = document.createElement('canvas'), c = cv.getContext('2d'), g = new THREE.Group();
  cv.width = W * K; cv.height = H * K;
  const line = (text, size, x, y, align = 'left') => { c.font = `${size > 0.02 ? 'bold ' : ''}${Math.round(size * K)}px ui-monospace, Menlo, Consolas, monospace`; c.textAlign = align; c.fillText(text, x * K, y * K); };
  c.fillStyle = '#f3f1e8'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#20242b'; line('STAFF', heading, W / 2, 0.13, 'center'); c.fillRect(0.05 * K, 0.165 * K, (W - 0.1) * K, 3);
  staff.forEach(([name, flat], i) => { const y = 0.215 + i * 0.036; line(name, print, 0.07, y); line(flat, print, W - 0.07, y, 'right'); });
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const box = (w, h, d, x, y, z, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ roughness: 0.9, ...mat })); b.position.set(x, y, z); g.add(b); };
  box(1.06, 0.82, 0.03, 0, 0, 0.015, { color: '#5d4a36' }); box(0.98, 0.74, 0.01, 0, 0, 0.031, { color: '#a9835a' });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12, roughness: 0.8 }));
  paper.position.z = 0.04; g.add(paper);
  box(0.022, 0.022, 0.015, 0, H / 2 - 0.025, 0.045, { color: '#c33a2e' });
  return g;
}

// a door in a wall, looking out along +z, its foot at the origin
export function plainDoor(THREE, colour = '#5a4a3c', lit = 0) {   // lit: how far it's seen in the dark
  const g = new THREE.Group(), m = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...more });
  const box = (w, h, d, x, y, z, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); };
  const frame = m('#22252a');
  box(1, 2.1, 0.05, 0, 1.05, 0.03, m(colour, { emissive: colour, emissiveIntensity: lit }));
  box(0.09, 2.2, 0.1, -0.55, 1.1, 0.04, frame); box(0.09, 2.2, 0.1, 0.55, 1.1, 0.04, frame); box(1.19, 0.09, 0.1, 0, 2.17, 0.04, frame);
  box(0.12, 0.03, 0.05, 0.36, 1.02, 0.08, m('#9aa1aa', { metalness: 0.8, roughness: 0.35 }));
  return g;
}

// a roller shutter w x h m, looking out along +z, the middle of its foot at the origin, with nothing to be seen behind it
// -> a Group, with userData.open(k: 0 shut .. 1 rolled up)
export function shutter(THREE, w, h) {
  const g = new THREE.Group(), n = Math.round(h / 0.16), slat = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, w, 6, 1).rotateZ(Math.PI / 2).scale(1, 1, 0.45), new THREE.MeshStandardMaterial({ color: '#8b939c', roughness: 0.55, metalness: 0.45 }), n);
  for (let k = 0; k < n; k++) slat.setMatrixAt(k, new THREE.Matrix4().makeTranslation(0, (k + 0.5) * h / n, 0));
  const rail = new THREE.MeshStandardMaterial({ color: '#33383f', roughness: 0.6, metalness: 0.4 });
  const box = (bw, bh, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.16), rail); b.position.set(x, y, 0.02); g.add(b); };
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#020305' }));
  dark.position.set(0, h / 2, -0.045);
  g.add(slat, dark);
  g.userData.open = (k) => { const left = Math.max(0.04, 1 - k); slat.scale.y = left; slat.position.y = h * (1 - left); };
  box(0.16, h, -w / 2 - 0.08, h / 2); box(0.16, h, w / 2 + 0.08, h / 2); box(w + 0.32, 0.4, 0, h + 0.2);
  return g;
}

// the way into a room, from the street, so that it can't be taken for a window (owner, 2026-12-27): a dark porch with a solid
// red door in it, light on the ground before it, its name over it, and a lit sign standing out from the wall, to be
// read as you come along the street. Its foot at the origin against the wall, looking out along +z
export function entrance(THREE, name) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.6 }), lit = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffe2a8' });
  const box = (w, h, d, x, y, z, m = dark, on = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); on.add(b); };
  const solid = new THREE.Group();   // what fills the way in: gone while it's looked at from inside the wall (index.js), as the kit's walls are
  g.add(solid); g.userData.solid = solid;
  box(2.3, 3.1, 0.12, 0, 1.55, 0.06, dark, solid);                                                   // behind it all
  box(0.22, 3.1, 0.62, -1.15, 1.55, 0.31); box(0.22, 3.1, 0.62, 1.15, 1.55, 0.31); box(2.52, 0.16, 0.7, 0, 3.1, 0.35);
  const door = plainDoor(THREE, '#c23a28', 0.75);
  door.position.z = 0.13;
  solid.add(door);
  box(1.5, 0.05, 0.12, 0, 2.99, 0.42, lit);
  const ink = { ground: '#b3221a', ink: '#fff6e2', glow: 1 };
  const over = writeBoard(THREE, 1.9, 0.42, { ...ink, size: 0.26, lines: [name] });
  over.position.set(0, 2.58, 0.15);
  solid.add(over);
  // the sign on the wall beside it, a letter to a line, read from both ways along the street
  const H = 0.36 * name.length + 0.3;
  box(0.1, H + 0.1, 0.72, 1.5, 3.3 + H / 2, 0.5);
  for (const side of [-1, 1]) {
    const b = writeBoard(THREE, 0.62, H, { ...ink, size: 0.3, lines: [...name] });
    b.position.set(1.5 + side * 0.056, 3.3 + H / 2, 0.5); b.rotation.y = side * Math.PI / 2;
    g.add(b);
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), fade = c.createRadialGradient(64, 40, 4, 64, 48, 64);
  fade.addColorStop(0, 'rgba(255,205,125,.85)'); fade.addColorStop(1, 'rgba(255,205,125,0)');
  c.fillStyle = fade; c.fillRect(0, 0, 128, 128);
  const light = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.6).rotateX(-Math.PI / 2), light);
  pool.position.set(0, 0.03, 1.5);
  g.add(pool);
  return g;
}

// the garage from the street: site { x0, x1, z0, z1, h }, its room (rooms.js), PAVED m up
export function garageFront(THREE, site, room, y) {
  const g = new THREE.Group(), w = site.x1 - site.x0, d = site.z1 - site.z0, x = (site.x0 + site.x1) / 2, z = (site.z0 + site.z1) / 2;
  const box = (bw, bh, bd, bx, by, bz, color) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshStandardMaterial({ color, roughness: 0.92 })); b.position.set(bx, by, bz); g.add(b); };
  box(w, site.h, d, x, y + site.h / 2, z, '#83888e');
  box(w + 0.3, 0.35, d + 0.3, x, y + site.h, z, '#4a4e54');
  box(w + 0.1, 0.5, d + 0.1, x, y + 0.25, z, '#50545a');
  const s = shutter(THREE, room.shutter.w, room.shutter.h);
  s.position.set(site.x0 - 0.1, y, z + room.shutter.z); s.rotation.y = -Math.PI / 2;
  g.add(s);
  g.userData.open = s.userData.open;
  return g;
}

// the door home, on the roof (door: door.js buildDoor's): dead, till light(k: 0..1) fills it; beside it a slot, for
// a power unit (core), empty till fit(true) -> a Group, with userData.light(k) and .fit(yes)
export function portal(THREE, door, halo, core) {
  const box = (w, h, d, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial(m)); b.position.set(-0.74, 1.1, z); door.add(b); };
  box(0.24, 0.34, 0.12, 0.06, { color: '#2b2f36', roughness: 0.55, metalness: 0.5 }); box(0.15, 0.23, 0.02, 0.122, { color: '#2f6fb8', emissive: '#3b8ae0', emissiveIntensity: 0.5 }); box(0.12, 0.2, 0.02, 0.126, { color: '#020305' });
  core.position.set(-0.74, 1.1, 0.13); core.visible = false; door.add(core);
  door.userData.fit = (yes) => { core.visible = yes; };
  const lamps = door.children.filter((o) => o.userData.alwaysLit), fill = new THREE.MeshBasicMaterial({ color: '#8cc8ff', transparent: true, depthWrite: false, fog: false });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.06), fill), shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#5aa8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  pane.position.set(0, 1.07, 0.13); shine.position.set(0, 1.1, 0.2); shine.scale.set(4.4, 5.4, 1);
  pane.renderOrder = 2;   // (over the light round it, which would cut through it)
  door.add(pane, shine);
  door.userData.light = (k) => { for (const o of [...lamps, pane, shine]) o.visible = k > 0; fill.opacity = 0.92 * k; shine.material.opacity = 0.75 * k; };
  door.userData.light(0);
  return door;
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
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#5aa8ff' }));
  light.position.set(W * 0.36, H * 0.3, 0.02);
  g.add(leaf, hole, light);
  g.userData.open = (yes) => { leaf.rotation.y = yes ? -1.9 : 0; light.visible = !yes; };
  return g;
}
