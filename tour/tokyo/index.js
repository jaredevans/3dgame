// The other Tokyo, put together: a world of its own, with its own scene, camera, light and figure, drawn by the tour's
// renderer while the tour stands still (main.js). Nothing of it is imported or fetched until the door is opened.
import * as THREE from 'three';
import { KITS, ACCOUNT_CDN } from '../config.js';
import { kitModule, forgetPending } from '../parts.js';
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
import { withTimeout } from '../hd-switch.js';
import { ROOMS, LOCKER, thingNear, streetThing } from './rooms.js';
import { buildRoom } from './room.js';
import { garageFront, entrance, locker7 } from './joinery.js';
import { makeVisits, clearSpot } from './visits.js';
import { makeStory, readSaved, ITEMS } from './story.js';
import { makeKeep } from './keep.js';
import { makeWords } from './words.js';
import { padKey } from './keypad.js';

const BLACK = new THREE.Color('#000000'), TWILIGHT = new THREE.Color('#2b2442');
const DIM = 0.006;                // of its light, what there is before any comes on
const PULSE = 2;                  // s: the blue light's
const HOME = { x: TOKYO.arrive.x, z: TOKYO.arrive.z + 10, reach: 1.6 };   // the way home for now, behind you as you come in
// clocks on posts round the crossing: where, and which way they look
const POSTS = [[-6.5, 14, Math.PI * 0.75], [12.4, 12.6, -Math.PI * 0.75], [12.8, -3.6, -Math.PI / 4], [-1.5, -20, Math.PI / 4]];

const SOON = 30000;   // ms: what's waited for once it has begun to build, at most

// job: the trip's, for this load (door.js makeTrip); veil(k): the black, for its rooms' doors too; settle(): let go of the
// keys held down; picture: a canvas, you at the door as you came through it (version: which time)
export async function makeTokyo({ renderer, dom, job, veil = () => {}, settle = () => {}, picture = null }) {
  if (!ACCOUNT_CDN) throw new Error('Tokyo is built from the account CDN: no link in tour/local.js');
  const def = { ...TOKYO, cdn: ACCOUNT_CDN };
  const [{ stage }, { animate }] = await Promise.all([kitModule(KITS.railway, 'stage.mjs'), kitModule(KITS.railway, 'clips.mjs')]);
  await fetchPlace(def, { onProgress: job.alive });
  if (job.off) throw new Error('given up on');
  job.building();
  const place = await withTimeout(buildPlace(def, { onProgress: job.alive }), SOON, 'Tokyo'), world = walkable(place);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / Math.max(1, innerHeight), 0.05, 1200);
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog(BLACK, 60, 240);
  scene.add(place.group);

  const look = stage(renderer, scene, { time: 'moonlit', sky: false, fog: false, shadowSpan: 120 });
  const lights = [look.hemi, look.key, look.rim].map((l) => [l, l.intensity]);
  look.shadows(place.group);
  place.group.traverse((o) => { if (o.isMesh && [].concat(o.material).every((m) => m.transparent && !m.depthWrite)) o.castShadow = false; });
  look.update();   // (its windows and lamps on, as at night: then the circle of light decides which are)
  const ghosts = await withTimeout(makeGhosts(THREE, place.kitPlace.people ?? [], TOKYO.arrive, animate), SOON, 'the people');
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
  const garage = garageFront(THREE, TOKYO.garage, ROOMS.garage, 0.05), locker = locker7(THREE);
  locker.position.set(LOCKER.x, LOCKER.y, LOCKER.z);
  const ways = Object.values(ROOMS).map(({ door, sign }) => {
    const e = entrance(THREE, sign);
    e.position.set(door.x, 0.05, door.z); e.rotation.y = door.yaw;
    return e;
  });
  for (const o of [garage, locker, ...ways]) { look.shadows(o); scene.add(o); glow.add(o); }
  glow.add(place.group);

  // you, and a little light of your own, or you'd see nothing at first
  const player = await withTimeout(makePlayer(scene, camera, dom, look), SOON, 'you'), fx = makeTeleportFx(scene);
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
  // the story, as it was left last time; what's said; and the rooms
  const keep = makeKeep(() => globalThis.localStorage, 'tokyo-story');
  const story = makeStory(readSaved(keep.read()), () => { keep.write(story.save()); show(); });
  const words = makeWords(document, (code) => { if (use('keypad', code).ok) words.closeKeypad(); });
  const show = () => { words.hold(story.items.map((k) => ITEMS[k])); locker.userData.open(story.has('card')); };
  const use = (action, ...more) => { const said = story.do(action, ...more); words.say(said.text); return said; };
  let room = null;   // the one you're in (room.js)
  const stand = (at, y, where) => { where.add(player.figure); player.enter(at.x, at.z, at.yaw, y); settle(); };
  const visits = makeVisits({
    ids: Object.keys(ROOMS), veil,
    load: (id, its) => buildRoom(id, { renderer, camera, player, story, picture }, its),
    onIn(it) { room = it; words.hush(); stand(it.room.enter, 0, it.scene); },
    onOut(id) {
      const { x, z, yaw, leave = yaw + Math.PI / 2 } = ROOMS[id].door;
      room = null; words.hush();
      stand({ ...clearSpot({ x: x + Math.sin(yaw) * 1.5, z: z + Math.cos(yaw) * 1.5 }, (a, b) => world.inBounds(a, b) && !world.blocked(a, b, 0.4)), yaw: leave }, world.heightAt(x, z), scene);
    },
    onFail(err) {
      if (err.stalled || err.timeout) forgetPending();
      console.error(err);
      words.say("It won't open.");
    },
  });
  const thing = () => (visits.busy ? null : room ? thingNear(room.room, player.state) : since > FIZZ ? streetThing(player.state) : null);
  function pressE() {
    if (visits.busy) return null;
    if (!room && nearHome()) return 'home';
    const t = thing();
    if (!t) return null;
    if (t.id === 'out') { words.closeKeypad(); visits.leave(); }
    else if (t.room) { if (t.room !== 'flat' || story.do('flatDoor').ok) visits.start(t.room); else use('flatDoor'); }
    else if (t.do === 'keypad' && !story.has('power')) { words.say('A panel, with a keypad. Three digits.'); words.openKeypad(); }
    else use(t.do);
    return null;
  }
  const tokyo = {
    camera, player, place, world, ghosts, glow, story, visits, words,
    get scene() { return room ? room.scene : scene; },
    get room() { return room; },
    get opening() { return visits.opening; },
    get arrived() { return arrived; },
    get chill() { return chill; },   // how far into a ghost you are, 0..1
    // come in: at the crossing, in the dark. `at`: s into the arrival (the debug hook's)
    enter(at = 0) {
      const { x, z, yaw, pitch } = TOKYO.arrive;
      since = at; chill = 0;
      room = null; scene.add(player.figure); show();
      player.enter(x, z, yaw, world.heightAt(x, z), pitch);
      player.dissolve(1);
      fx.at(x, world.heightAt(x, z), z);
      light(); draw();
    },
    leave() { player.exit(); words.hide(); },
    // a frame: input { fwd, right, run }, as the tour's walker takes
    frame(dt, input) {
      since += dt; time += dt;
      visits.step(dt); words.update(dt);
      if (visits.busy) input = STILL;
      if (words.keypad && thing()?.do !== 'keypad') words.closeKeypad();   // (you've walked away from it)
      if (room) {
        player.update(dt, input, room.world);
        chill = 0;
        camera.rotateX(tiltUp(player.view.pitch, Math.asin(camera.getWorldDirection(ahead).y)));
        room.frame(dt);
        renderer.render(room.scene, camera);
        return;
      }
      const u = Math.min(1, since / FIZZ), gone = dissolveAt(1 - u);
      player.dissolve(gone);
      fx.update(time, u < 1 ? glowAt(1 - u) : 0, gone * player.height / fx.height, renderer.domElement.height);
      player.update(dt, u < 1 ? STILL : input, world);
      chill = ghosts.update(player.state, dt, arrived.sky, free) * arrived.sky;
      light(); draw();
    },
    prompt() {
      if (visits.busy || words.keypad) return '';
      if (!room && nearHome()) return 'Temporary way home (E)';
      const t = thing();
      return t ? `${t.prompt} (E)` : '';
    },
    // a key pressed: -> 'home' if it takes you home
    key(code) {
      if (code === 'KeyE') { if (words.keypad) { words.closeKeypad(); return null; } return pressE(); }
      const k = padKey(code);
      if (k) words.press(k);
      return null;
    },
    resize(w, h) { camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); },
  };
  const nearHome = () => since > FIZZ && Math.hypot(player.state.x - HOME.x, player.state.z - HOME.z) < HOME.reach;

  // everything compiled and on the GPU before it's first seen: once each way round from the crossing, behind the veil
  tokyo.enter(1e3);
  await withTimeout(renderer.compileAsync(scene, camera), SOON, 'the graphics');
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
