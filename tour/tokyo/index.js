// The other Tokyo, put together: a world of its own, with its own scene, camera, light and figure, drawn by the tour's
// renderer while the tour stands still (main.js). Nothing of it is imported or fetched until the door is opened.
import * as THREE from 'three';
import { KITS, ACCOUNT_CDN } from '../config.js';
import { kitModule } from '../parts.js';
import { fetchPlace, buildPlace } from '../places.js';
import { updateHdLight } from '../hd.js';
import { makePlayer } from '../player.js';
import { tiltUp } from '../foot-view.js';
import { makeTeleportFx } from '../teleport-fx.js';
import { dissolveAt, glowAt, FIZZ } from '../teleport.js';
import { TOKYO, walkable } from './place.js';
import { makeGlow } from './glow.js';
import { arrivalAt } from './arrival.js';
import { makeClock } from './clocks.js';
import { makeGhosts } from './ghosts.js';
import { buildDoor } from './door.js';

const BLACK = new THREE.Color('#000000'), TWILIGHT = new THREE.Color('#2b2442');
const DIM = 0.006;                // of its light, what there is before any comes on
const PULSE = 2;                  // s: the blue light's
const HOME = { x: TOKYO.arrive.x, z: TOKYO.arrive.z + 10, reach: 1.6 };   // the way home for now, behind you as you come in
// clocks on posts round the crossing: where, and which way they look
const POSTS = [[-6.5, 14, Math.PI * 0.75], [15.5, 13.5, -Math.PI * 0.75], [12.8, -3.6, -Math.PI / 4], [-1.5, -20, Math.PI / 4]];

// job: the trip's, for this load (door.js makeTrip)
export async function makeTokyo({ renderer, dom, job }) {
  if (!ACCOUNT_CDN) throw new Error('Tokyo is built from the account CDN: no link in tour/local.js');
  const def = { ...TOKYO, cdn: ACCOUNT_CDN };
  await fetchPlace(def, { onProgress: job.alive });
  if (job.off) throw new Error('given up on');
  job.building();
  const place = await buildPlace(def, { onProgress: job.alive }), world = walkable(place);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / Math.max(1, innerHeight), 0.05, 1200);
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog(BLACK, 60, 240);
  scene.add(place.group);

  const { stage } = await kitModule(KITS.railway, 'stage.mjs'), { animate } = await kitModule(KITS.railway, 'clips.mjs');
  const look = stage(renderer, scene, { time: 'moonlit', sky: false, fog: false, shadowSpan: 120 });
  const lights = [look.hemi, look.key, look.rim].map((l) => [l, l.intensity]);
  look.shadows(place.group);
  place.group.traverse((o) => { if (o.isMesh && [].concat(o.material).every((m) => m.transparent && !m.depthWrite)) o.castShadow = false; });
  look.update();   // (its windows and lamps on, as at night: then the circle of light decides which are)
  const ghosts = await makeGhosts(THREE, place.kitPlace.people ?? [], TOKYO.arrive, animate);
  const glow = makeGlow();
  glow.centre.x = TOKYO.arrive.x; glow.centre.z = TOKYO.arrive.z;

  // the blue light on the glass tower
  const roof = place.kitPlace.boxes().find((b) => b.key === 'glass-office-tower').box.max.y;
  const beacon = new THREE.Group(), blue = new THREE.MeshBasicMaterial({ color: '#5aa8ff', transparent: true, fog: false });
  const halo = new THREE.SpriteMaterial({ map: haloMap(), color: '#5aa8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const shine = new THREE.Sprite(halo);
  shine.scale.setScalar(26);
  beacon.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 12), blue), shine);
  beacon.position.set(TOKYO.beacon.x, roof + TOKYO.beacon.over, TOKYO.beacon.z);
  beacon.traverse((o) => { o.userData.alwaysLit = true; });
  scene.add(beacon);

  // the clocks
  const post = new THREE.MeshStandardMaterial({ color: '#20242b', roughness: 0.6 });
  for (const [x, z, yaw] of POSTS) {
    const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 10).translate(0, 1.55, 0), post);
    const front = makeClock(THREE, 0.42), back = makeClock(THREE, 0.42);
    front.position.set(0, 3.4, 0.05); back.position.set(0, 3.4, -0.05); back.rotation.y = Math.PI;
    g.add(pole, front, back);
    g.position.set(x, 0.05, z); g.rotation.y = yaw;
    look.shadows(g); scene.add(g); glow.add(g);
  }
  for (const d of TOKYO.dials) {
    const face = makeClock(THREE, d.r);
    face.position.set(d.x, d.y, d.z); face.rotation.y = d.yaw;
    scene.add(face); glow.add(face);
  }
  const home = buildDoor(THREE);
  home.position.set(HOME.x, 0.05, HOME.z); home.rotation.y = Math.PI;
  look.shadows(home); scene.add(home);
  glow.add(place.group);

  // you, and a little light of your own, or you'd see nothing at first
  const player = await makePlayer(scene, camera, dom, look), fx = makeTeleportFx(scene);
  const lamp = new THREE.PointLight('#aebcff', 5, 4.5, 1.8);
  scene.add(lamp);

  const free = (x, z) => world.inBounds(x, z) && !world.blocked(x, z, 0.3);   // where a ghost may follow you
  let since = 0, time = 0, arrived = null, chill = 0;
  function light() {
    arrived = arrivalAt(since);
    glow.radius = arrived.radius;
    const k = DIM + (1 - DIM) * arrived.sky;
    for (const [l, full] of lights) l.intensity = full * k;
    scene.background.lerpColors(BLACK, TWILIGHT, arrived.sky); scene.fog.color.copy(scene.background);
    const pulse = 0.55 + 0.45 * Math.cos((time / PULSE) * Math.PI * 2);
    blue.opacity = arrived.beacon; halo.opacity = arrived.beacon * pulse;
    beacon.visible = arrived.beacon > 0;
    updateHdLight(look.hemi);
  }
  const ahead = new THREE.Vector3();
  function draw() {
    camera.rotateX(tiltUp(player.view.pitch, Math.asin(camera.getWorldDirection(ahead).y)));   // (player.js aims it afresh each frame)
    lamp.position.set(player.state.x, player.state.y + 2.6, player.state.z);
    look.follow(player.figure); look.update();
    renderer.render(scene, camera);
  }
  const tokyo = {
    scene, camera, player, place, world, ghosts, glow,
    get arrived() { return arrived; },
    get chill() { return chill; },   // how far into a ghost you are, 0..1
    // come in: at the crossing, in the dark. `at`: s into the arrival (the debug hook's)
    enter(at = 0) {
      const { x, z, yaw, pitch } = TOKYO.arrive;
      since = at; chill = 0;
      player.enter(x, z, yaw, world.heightAt(x, z), pitch);
      player.dissolve(1);
      fx.at(x, world.heightAt(x, z), z);
      light(); draw();
    },
    leave() { player.exit(); },
    // a frame: input { fwd, right, run }, as the tour's walker takes
    frame(dt, input) {
      since += dt; time += dt;
      const u = Math.min(1, since / FIZZ), gone = dissolveAt(1 - u);
      player.dissolve(gone);
      fx.update(time, u < 1 ? glowAt(1 - u) : 0, gone * player.height / fx.height, renderer.domElement.height);
      player.update(dt, u < 1 ? STILL : input, world);
      chill = ghosts.update(player.state, dt, arrived.sky, free);
      light(); draw();
    },
    prompt: () => (nearHome() ? 'Temporary way home (E)' : ''),
    pressE: () => (nearHome() ? 'home' : null),
    resize(w, h) { camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); },
  };
  const nearHome = () => since > FIZZ && Math.hypot(player.state.x - HOME.x, player.state.z - HOME.z) < HOME.reach;

  // everything compiled and on the GPU before it's first seen: once each way round from the crossing, behind the veil
  tokyo.enter(1e3);
  await renderer.compileAsync(scene, camera);
  for (let k = 0; k < 4; k++) { camera.position.set(TOKYO.arrive.x, 3, TOKYO.arrive.z); camera.rotation.set(0, k * Math.PI / 2, 0); renderer.render(scene, camera); }
  tokyo.leave();
  return tokyo;
}
const STILL = { fwd: 0, right: 0, run: false };

// a soft round glow, for the beacon's halo
function haloMap() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
