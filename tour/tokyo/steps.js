// In the dark, now and then, as you stop there is one step more behind you: heard, and there's its wet print on the ground
// (nothing here is told by sound alone). makeSteps is pure; THREE is handed to makePrints.
const STRIDE = 2.5, STILL = 0.35, LATE = 0.45, HOW_OFTEN = 0.5, JUMP = 1;   // m walked before a stop counts; s you've stood; and till it falls; of the stops; m a frame: set down elsewhere

// -> step(dt, { x, z, yaw }): a frame -> null, or the print just made: { x, z, yaw }
export function makeSteps(random = Math.random) {
  let was = null, gone = 0, still = 0, due = false;
  return (dt, { x, z, yaw }) => {
    const d = was ? Math.hypot(x - was.x, z - was.z) : 0;
    was = { x, z };
    if (d > JUMP) { gone = 0; due = false; return null; }
    if (d > 0.2 * dt) { gone += d; still = 0; due = false; return null; }
    const before = still;
    still += dt;
    if (before < STILL && still >= STILL) { due = gone >= STRIDE && random() < HOW_OFTEN; gone = 0; }
    if (!due || still < STILL + LATE) return null;
    due = false;
    const back = 0.7 + 0.4 * random(), side = random() < 0.5 ? 0.12 : -0.12, sin = Math.sin(yaw), cos = Math.cos(yaw);
    return { x: x - sin * back + cos * side, z: z - cos * back - sin * side, yaw };
  };
}

// a print t s old: how much of it there is, and how it shines: brightly as it's made, so that it's seen, then as wet ground does
export const DRY = 45;
export const wetAt = (t) => ({ opacity: 0.85 * Math.min(1, Math.max(0, DRY - t) / 15), shine: 0.22 + 1.1 * Math.exp(-t * 1.6) });

// the prints, wet, drying over DRY s: -> { group, lay({ x, z, yaw }), update(dt) }
const MOST = 6;
export function makePrints(THREE, y) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), group = new THREE.Group();
  cv.width = 64; cv.height = 128;
  c.fillStyle = '#fff'; c.filter = 'blur(2px)';
  c.beginPath(); c.ellipse(32, 42, 17, 38, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(32, 104, 13, 20, 0, 0, Math.PI * 2); c.fill();
  const map = new THREE.CanvasTexture(cv), flat = new THREE.PlaneGeometry(0.2, 0.46).rotateX(-Math.PI / 2).rotateY(Math.PI);
  const all = Array.from({ length: MOST }, () => {
    const m = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: '#6f86b4', emissive: '#9fb6e6', roughness: 0.08, metalness: 0.3, alphaMap: map, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.visible = false; m.userData.old = DRY; group.add(m);
    return m;
  });
  let next = 0;
  return {
    group,
    lay(p) { const m = all[next++ % MOST]; m.position.set(p.x, y + 0.012, p.z); m.rotation.y = p.yaw; m.userData.old = 0; m.visible = true; },
    update(dt) { for (const m of all) if (m.visible) { m.userData.old += dt; const w = wetAt(m.userData.old); m.material.opacity = w.opacity; m.material.emissiveIntensity = w.shine; m.visible = w.opacity > 0; } },
    clear() { for (const m of all) m.visible = false; },
  };
}

// one soft wet footfall
let audio = null;
export function stepSound() {
  try {
    audio ||= new AudioContext();
    const long = 0.16, buffer = audio.createBuffer(1, audio.sampleRate * long, audio.sampleRate), a = buffer.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.exp((-7 * i) / a.length);
    const from = audio.createBufferSource(), low = audio.createBiquadFilter(), loud = audio.createGain();
    from.buffer = buffer; low.type = 'lowpass'; low.frequency.value = 520; loud.gain.value = 0.35;
    from.connect(low).connect(loud).connect(audio.destination);
    from.start();
  } catch { /* no sound to be had: its print is there */ }
}
