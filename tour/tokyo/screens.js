// The geisha's screens in the other Tokyo, drawn (guide.js says where they are and how she is): each its own small picture,
// a block a pixel, as a wall of LEDs. They stay lit in the dark, and are seen through it: there's always one to walk to.
import * as THREE from 'three';
import { VIEW, lidsOf, geishaFrame } from '../life/geisha.js';
import { SCREENS, ROOM_SCREENS, makeGuide } from './guide.js';

const FPS = 12, IDLE = 2.5, SIGHT = 70;   // pictures a s near you, and further off; m: past this she isn't drawn afresh
const VERT = `varying vec2 vAt;
void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// uWide: how many of her widths the screen is; past her sides, a dark blue. The gaps between the LEDs fade out with distance
const FRAG = `varying vec2 vAt; uniform sampler2D uMap; uniform float uWide, uLight;
void main() {
  vec2 at = vec2((vAt.x - 0.5) * uWide + 0.5, 1.0 - vAt.y), cell = at * vec2(${VIEW.w}.0, ${VIEW.h}.0);
  vec3 c = at.x < 0.0 || at.x > 1.0 ? vec3(0.006, 0.01, 0.04) : texture2D(uMap, at).rgb;
  vec2 edge = min(vAt, 1.0 - vAt) * vec2(${VIEW.w}.0 * uWide, ${VIEW.h}.0);
  if (min(edge.x, edge.y) < 1.0) c = vec3(1.0, 0.08, 0.46);
  vec2 gap = step(0.75, fract(cell)), fine = fwidth(cell);
  c *= 1.0 - 0.3 * max(gap.x, gap.y) * clamp(1.5 - 2.0 * max(fine.x, fine.y), 0.0, 1.0);
  gl_FragColor = vec4(c * uLight, 1.0);
  #include <colorspace_fragment>
}`;

// sheet: her angles (life/future.js geishaSheet), or null: then the screens are dark. ways: guide.js makeWays
// -> { group: the street's; inRoom(id): a room's own; light(k): how far they've come on; update(dt, you, story, room) }
export function makeScreens(sheet, ways) {
  const lids = sheet && lidsOf(sheet), group = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#15181e', roughness: 0.6, metalness: 0.4 }), light = { value: 1 };
  group.name = "the geisha's screens";
  const build = (s, i) => {
    const g = new THREE.Group(), data = new Uint8Array(VIEW.w * VIEW.h * 4), map = new THREE.DataTexture(data, VIEW.w, VIEW.h);
    map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: false, uniforms: { uMap: { value: map }, uWide: { value: (s.w / s.h) / (VIEW.w / VIEW.h) }, uLight: i === null ? { value: 1 } : light } }));
    pane.name = 'geisha screen'; pane.userData.alwaysLit = true;
    pane.position.z = 0.065;
    g.add(pane);
    if (s.y < 4) {   // its case; and in the street the posts it stands on
      g.add(new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.12, s.h + 0.12, 0.11), steel));
      if (i !== null) for (const side of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, s.y - s.h / 2, 0.09).translate(side * s.w * 0.36, -(s.y + s.h / 2) / 2, 0), steel));
      g.traverse((o) => { if (o !== pane) o.castShadow = o.receiveShadow = true; });
    }
    g.position.set(s.x, s.y, s.z); g.rotation.y = s.yaw;
    const it = { s, i, g, map, due: 0, pose: makeGuide(), t: 0 };
    paint(it, 0, null, null);
    return it;
  };
  function paint(it, side, near, view) {
    if (!sheet) return;
    geishaFrame(sheet, lids, it.map.image.data, it.pose(it.t, { near: !!near, gaze: side, view }));
    it.map.needsUpdate = true;
  }
  const street = SCREENS.map(build), rooms = Object.fromEntries(Object.entries(ROOM_SCREENS).map(([id, s]) => [id, build(s, null)]));
  for (const it of street) group.add(it.g);
  // you before a screen: how far off, and to which side of straight out (1: the viewer's right)
  const before = ({ x, z, yaw }, you) => { const dx = you.x - x, dz = you.z - z, d = Math.hypot(dx, dz) || 1; return { d, out: (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d, right: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d }; };
  return {
    group, inRoom: (id) => rooms[id].g, light(k) { light.value = k; },
    // a frame: at most one of them is drawn afresh, the one that has waited longest for it. room: the one you're in, or null
    update(dt, you, story, room) {
      let next = null, most = 0;
      for (const it of room ? [rooms[room]] : street) {
        const b = before(it.s, you), near = b.out > 0.12 && b.d < it.s.near;
        it.t += dt; it.due += dt * (near ? FPS : b.d < SIGHT ? IDLE : 0);
        if (it.due >= 1 && it.due > most) { most = it.due; next = { it, near, side: Math.abs(b.right) < 0.22 ? 0 : Math.sign(b.right) }; }
      }
      if (next) { next.it.due = Math.min(1, next.it.due - 1); paint(next.it, next.side, next.near, next.near ? (room ? ways.inRoom(room, story) : ways.view(next.it.i, story)) : null); }
      if (!room) ways.step(1.5);
    },
  };
}
