// Tokyo's clocks: they all stopped at 3:07. Once the dark has begun their second hands twitch, and get nowhere.
const HOUR = 3, MINUTE = 7, TURN = Math.PI * 2;

// the hands, in radians clockwise from 12
export const clockAngles = () => ({ hour: ((HOUR + MINUTE / 60) / 12) * TURN, minute: (MINUTE / 60) * TURN, second: 0 });

// how far the second hand has jumped at t s, in radians: up, and slowly back, not quite evenly
export function twitchAt(t) {
  const n = Math.floor(t), u = t - n - 0.25 * Math.abs(Math.sin(n * 12.9898));
  return u < 0 ? 0 : 0.11 * Math.min(1, u / 0.05) * Math.exp(-5 * Math.max(0, u - 0.05));
}

// a clock face r m in radius, looking out along its +z, its middle at the origin: lit from behind, so it can be read at
// night -> a Group, whose userData.twitch(t) moves its second hand. (THREE is handed in: this file's hands are tested without it)
export function makeClock(THREE, r) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#16181d', roughness: 0.6 });
  g.name = 'clock at 3:07';
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ color: '#d9d4c2', emissive: '#f2e6c0', emissiveIntensity: 0.55, roughness: 0.8 }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 8, 48), dark);
  g.add(face, rim);
  const bar = (w, from, to, angle, z, m = dark, on = g) => {   // a bar along the way `angle` points, from..to of the radius
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * r, (to - from) * r, 0.02 * r), m);
    b.position.set(Math.sin(angle) * r * (from + to) / 2, Math.cos(angle) * r * (from + to) / 2, z * r);
    b.rotation.z = -angle;
    on.add(b);
  };
  for (let k = 0; k < 12; k++) bar(k % 3 ? 0.035 : 0.07, 0.8, 0.93, (k / 12) * TURN, 0.02);
  const { hour, minute, second } = clockAngles();
  bar(0.09, -0.1, 0.5, hour, 0.04);
  bar(0.06, -0.12, 0.76, minute, 0.06);
  const hand = new THREE.Group();
  bar(0.02, -0.15, 0.8, second, 0.08, new THREE.MeshStandardMaterial({ color: '#a3211b', roughness: 0.6 }), hand);
  g.add(hand);
  g.userData.twitch = (t) => { hand.rotation.z = -twitchAt(t); };
  return g;
}
