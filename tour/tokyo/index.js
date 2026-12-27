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
import { garageFront, entrance, locker7, portal } from './joinery.js';
import { makeVisits, clearSpot } from './visits.js';
import { makeStory, readSaved, ITEMS } from './story.js';
import { makeKeep, STORY } from './keep.js';
import { loadCompany, makeCompany, powerUnit } from './company.js';
import { play } from './ending.js';
import { LAND, PORTAL, atPortal, liftAt, roofWorld } from './flight.js';
import { makeDark, veilOf } from './dark.js';
import { makeSteps, makePrints, stepSound } from './steps.js';
import { findPath } from '../autopath.js';
import { makeWords } from './words.js';
import { geishaSheet } from '../life/future.js';
import { WHERE, makeWays, screenSolid } from './guide.js';
import { makeScreens } from './screens.js';
import { padKey } from './keypad.js';

const BLACK = new THREE.Color('#000000'), TWILIGHT = new THREE.Color('#2b2442');
const DIM = 0.006;                // of its light, what there is before any comes on
const PULSE = 2;                  // s: the blue light's
// clocks on posts round the crossing: where, and which way they look
const POSTS = [[-6.5, 14, Math.PI * 0.75], [12.4, 12.6, -Math.PI * 0.75], [12.8, -3.6, -Math.PI / 4], [-1.5, -20, Math.PI / 4]];

const SOON = 30000;   // ms: what's waited for once it has begun to build, at most

// job: the trip's, for this load (door.js makeTrip); veil(k): the black, for its rooms' doors too; settle(): let go of the
// keys held down; picture: a canvas, you at the door as you came through it (version: which time)
export async function makeTokyo({ renderer, dom, job, veil = () => {}, settle = () => {}, picture = null }) {
  if (!ACCOUNT_CDN) throw new Error('Tokyo is built from the account CDN: no link in tour/local.js');
  const def = { ...TOKYO, cdn: ACCOUNT_CDN };
  const [{ stage }, { animate }] = await Promise.all([kitModule(KITS.railway, 'stage.mjs'), kitModule(KITS.railway, 'clips.mjs')]);
  const modules = await loadCompany();
  await fetchPlace(def, { onProgress: job.alive });
  if (job.off) throw new Error('given up on');
  job.building();
  const place = await withTimeout(buildPlace(def, { onProgress: job.alive }), SOON, 'Tokyo'), ground = walkable(place);
  const world = { ...ground, blocked: (x, z, r) => screenSolid(x, z, r) ?? ground.blocked(x, z, r) };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / Math.max(1, innerHeight), 0.05, 1200);
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog(BLACK, 60, 240);
  scene.add(place.group);

  const look = stage(renderer, scene, { time: 'moonlit', sky: false, fog: false, shadowSpan: 120 });
  const lights = [look.hemi, look.key, look.rim].map((l) => [l, l.intensity]);
  look.shadows(place.group);
  place.group.traverse((o) => { if (o.isMesh && [].concat(o.material).every((m) => m.transparent && !m.depthWrite)) o.castShadow = false; });
  look.update();   // (its windows and lamps on, as at night: then the circle of light decides which are)
  const ghosts = await withTimeout(makeGhosts(THREE, place.kitPlace.people ?? [], [TOKYO.arrive, ...Object.values(WHERE)], animate), SOON, 'the people');
  const glow = makeGlow();
  glow.centre.x = TOKYO.arrive.x; glow.centre.z = TOKYO.arrive.z;

  // the geisha's screens: dark, if her picture won't load
  const sheet = await withTimeout(geishaSheet(), SOON, 'her picture').catch((err) => { console.warn(err); return null; });
  const screens = makeScreens(sheet, makeWays((from, to) => findPath(world, from, to)));
  look.shadows(screens.group); scene.add(screens.group);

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
  const clocks = [];
  const post = new THREE.MeshStandardMaterial({ color: '#20242b', roughness: 0.6 });
  for (const [x, z, yaw] of POSTS) {
    const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 10).translate(0, 1.55, 0), post);
    const front = makeClock(THREE, 0.42), back = makeClock(THREE, 0.42);
    front.position.set(0, 3.4, 0.05); back.position.set(0, 3.4, -0.05); back.rotation.y = Math.PI;
    g.add(pole, front, back);
    g.position.set(x, 0.05, z); g.rotation.y = yaw;
    look.shadows(g); scene.add(g); glow.add(g); clocks.push(front, back);
  }
  for (const d of TOKYO.dials) {
    const face = makeClock(THREE, d.r);
    face.position.set(d.x, d.y, d.z); face.rotation.y = d.yaw;
    scene.add(face); glow.add(face); clocks.push(face);
  }
  const home = portal(THREE, buildDoor(THREE), halo.map, powerUnit(THREE));
  home.position.set(PORTAL.x, PORTAL.y, PORTAL.z); home.rotation.y = PORTAL.yaw;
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
  const company = await withTimeout(makeCompany(THREE, modules, animate, look), SOON, 'the android'), { android, heli } = company;
  const lamp = new THREE.PointLight('#aebcff', 5, 4.5, 1.8);
  scene.add(lamp);

  const free = (x, z) => world.inBounds(x, z) && !world.blocked(x, z, 0.3);   // where a ghost may follow you
  let since = 0, time = 0, arrived = null, chill = 0;
  // how it ends (ending.js), while it's going on: where you're led, where it's seen from, whether you're in the helicopter,
  // on the roof, and the city going dark ({ radius, sky })
  let ending = null, led = null, shot = null, aboard = false, onRoof = false, dark = null, shut = false, step = 0;
  // the dark that closes on you (dark.js), once you've found something; what was left of the light as you took off
  const FINDS = ['ticket', 'card', 'power'], holds = () => FINDS.filter((f) => story.has(f)).length;
  const prints = makePrints(THREE, 0.05);
  scene.add(prints.group);
  let steps = makeSteps();
  let gloom = makeDark(), before = null;
  const veils = veilOf(veil), blacken = veils();
  const stir = () => { if (arrived.done && holds()) gloom.begin(); };   // it begins
  function light() {
    arrived = arrivalAt(since);
    stir();
    const now = dark ?? gloom, seen = dark?.seen ?? gloom.radius;
    glow.radius = Math.min(arrived.radius, now.radius);
    if (dark) { glow.centre.x = dark.x; glow.centre.z = dark.z; } else if (gloom.on) { glow.centre.x = player.state.x; glow.centre.z = player.state.z; }
    scene.fog.near = Math.min(60, seen * 0.35); scene.fog.far = Math.min(240, seen * 1.2 + 5);
    const sky = arrived.sky * now.sky, k = DIM + (1 - DIM) * arrived.sky * now.level;
    for (const [l, full] of lights) l.intensity = full * k;
    scene.background.lerpColors(BLACK, TWILIGHT, sky); scene.fog.color.copy(scene.background);
    const pulse = 0.55 + 0.45 * Math.cos((time / PULSE) * Math.PI * 2);
    blue.opacity = arrived.beacon; halo.opacity = arrived.beacon * pulse * (onRoof ? 0.3 : 1);   // (you're right under it)
    beacon.visible = arrived.beacon > 0;
    screens.light(arrived.screens);
    updateHdLight(look.hemi);
  }
  const ahead = new THREE.Vector3();
  const aim = () => { if (shot) { camera.position.set(shot.pos.x, shot.pos.y, shot.pos.z); camera.lookAt(shot.at.x, shot.at.y, shot.at.z); } return !!shot; };
  function draw() {
    if (!aim()) camera.rotateX(tiltUp(player.view.pitch, Math.asin(camera.getWorldDirection(ahead).y)));   // (player.js aims it afresh each frame)
    const up = heli.craft.position, { x, y, z } = player.state;
    if (aboard) lamp.position.copy(camera.position).lerp(up, 0.45).setY(up.y + 5); else lamp.position.set(x, y + 2.6, z);
    lamp.distance = aboard ? 22 : 4.5; lamp.intensity = aboard ? 90 : 5 * (0.25 + 0.75 * Math.min(1, gloom.k * 3));   // (enough to see the helicopter by)
    look.follow(aboard ? heli.craft : player.figure); look.update();
    renderer.render(scene, camera);
  }
  // the story, as it was left last time; what's said; and the rooms
  const keep = makeKeep(() => globalThis.localStorage, STORY);
  const story = makeStory(readSaved(keep.read()), () => { keep.write(story.save()); show(); });
  const words = makeWords(document, (code) => { if (use('keypad', code).ok) words.closeKeypad(); });
  const show = () => { words.hold(story.items.map((k) => ITEMS[k])); locker.userData.open(story.has('card')); };
  const use = (action, ...more) => { const said = story.do(action, ...more); words.say(said.text, said.spoken); return said; };
  let room = null;   // the one you're in (room.js)
  let beside = false;   // to be set down by the android there, not at the door (toAndroid)
  const stand = (at, y, where) => { where.add(player.figure); player.enter(at.x, at.z, at.yaw, y); settle(); };
  const visits = makeVisits({
    ids: Object.keys(ROOMS), veil: veils(),
    load: (id, its) => buildRoom(id, { renderer, camera, player, story, picture, company, screens }, its),
    onIn(it) { room = it; if (it.id === 'garage') story.do('seen'); words.hush(); stand(beside ? { x: 0, z: 0.7, yaw: Math.PI } : it.room.enter, 0, it.scene); beside = false; },
    onOut(id) {
      const { x, z, yaw, leave = yaw + Math.PI / 2 } = ROOMS[id].door;
      const at = clearSpot({ x: x + Math.sin(yaw) * 1.5, z: z + Math.cos(yaw) * 1.5 }, (a, b) => world.inBounds(a, b) && !world.blocked(a, b, 0.4));
      room = null; words.hush();
      stir();   // (you may have found it in there)
      if (gloom.on && !ending) ghosts.gather(at, yaw, free);   // (nobody saw them come)
      stand({ ...at, yaw: leave }, world.heightAt(x, z), scene);
    },
    onFail(err) {
      shut = true;
      if (err.stalled || err.timeout) forgetPending();
      console.error(err);
      words.say("It won't open.");
    },
  });
  // what the ending does, done (ending.js says when)
  const here = () => (room ? room.scene : scene), level = () => (room ? 0 : onRoof ? PORTAL.y : world.heightAt());
  const acts = {
    say: (text) => words.say(text, true),
    get card() { return story.has('card'); }, get room() { return room?.id ?? null; }, get stuck() { return shut; },
    get you() { const { x, z, yaw } = led ?? player.state; return { x, z, yaw }; },
    get android() { const { x, z } = android.figure.position; return { x, z }; },
    lead(p) { led = p; },
    set(p) { led = null; player.enter(p.x, p.z, p.yaw, level()); },
    put: (p) => android.put(here(), p, level()), walk: (p, v) => android.walk(p, v, level(), step), act: android.act, hide: android.hide,
    unit: android.unit, rise: android.rise, stand: android.stand,
    take: android.take, install() { android.let(); home.userData.fit(true); }, sit: android.sit, fade: android.fade, fall: android.fall,
    leave() { led = shot = null; visits.leave(); }, go(id) { shut = false; visits.start(id); },
    way: (from, to) => { const search = findPath(world, from, to); let r; do r = search.next(); while (!r.done); return r.value?.points ?? [from, to]; },
    shot(pos, at) { shot = pos && { pos, at }; },
    inside() { led = null; heli.rest(room.scene); room.open(0); room.accept(false); },
    outside() { shot = null; heli.out = true; scene.add(heli.craft); garage.userData.open(1); },
    open(k) { garage.userData.open(k); room?.open?.(k); }, accept() { room.accept(true); },
    heli: heli.put, spin: heli.spin, door: heli.door,
    aboard() { aboard = true; led = null; },
    fly(t) { before ??= { radius: gloom.radius, sky: gloom.sky, level: gloom.level }; dark = liftAt(t, before.radius, before.sky, before.level); },
    land(p) { aboard = false; onRoof = true; shot = led = null; player.enter(p.x, p.z, p.yaw, LAND.y); },
    portal: home.userData.light,
  };
  // the roof as you walk it: round the android too, where it lies
  const rooftop = { ...roofWorld, blocked: (x, z, r) => roofWorld.blocked(x, z, r) ?? (Math.hypot(x - android.figure.position.x, z - android.figure.position.z) < r + 0.3 ? 'the android' : null) };
  function begin(act) { words.closeKeypad(); company.busy = true; ending = play(acts, act); ending.next(); settle(); }
  const over = () => { ending = led = shot = null; company.busy = false; settle(); };   // you're your own again, where you are
  function stepEnding(dt) {
    step = dt;
    try {
      const { done, value } = ending.next(dt);
      if (!done) return;
      over();
      company.busy = value === 'roof';
      if (value !== 'roof' && !room) android.reset();   // (it's to be found in the lab again)
    } catch (err) { console.error(err); if (room) { over(); android.reset(); } else tokyo.enter(1e3); }   // (in a room, you stay: its way out still works)
  }
  // caught by it: you come to where you came in, with all you had
  function wake() {
    const { x, z, yaw, pitch } = TOKYO.arrive;
    gloom.wake();
    player.enter(x, z, yaw, world.heightAt(x, z), pitch); settle();
    words.say('You wake where you came in. What you found is still with you.');
  }
  // what you see: your camera, as ghosts.js asks
  const looking = new THREE.Vector3();
  const eye = () => {
    const up = Math.tan((camera.fov * Math.PI) / 360), { x: dx, y: dy, z: dz } = camera.getWorldDirection(looking), { x, y, z } = camera.position;
    return { x, y, z, dx, dy, dz, half: Math.atan(Math.hypot(up, up * camera.aspect)) };
  };
  const thing = () => (ending || visits.busy ? null : onRoof ? (atPortal(player.state) ? { do: 'home', prompt: 'Go through' } : null) : room ? thingNear(room.room, player.state) : since > FIZZ ? streetThing(player.state) : null);
  function pressE() {
    if (visits.busy) return null;
    const t = thing();
    if (!t) return null;
    if (t.do === 'home') { story.do('home'); return 'home'; }
    if (t.id === 'out') { words.closeKeypad(); visits.leave(); }
    else if (t.room) { if (t.room !== 'flat' || story.do('flatDoor').ok) visits.start(t.room); else use('flatDoor'); }
    else if (t.do === 'keypad' && !story.has('power')) { words.say('A panel, with a keypad. Three digits.'); words.openKeypad(); }
    else { const { act } = use(t.do); if (act) begin(act); }
    return null;
  }
  const tokyo = {
    camera, player, place, world, ghosts, screens, glow, story, visits, words, company,
    begin,   // (the debug hook's: any act of the ending)
    get ending() { return !!ending; },
    get scene() { return room ? room.scene : scene; },
    get room() { return room; },
    get opening() { return visits.opening; },
    get arrived() { return arrived; },
    get gloom() { return gloom; },
    get chill() { return chill; },   // how far into a ghost you are, 0..1
    // come in: at the crossing, in the dark. `at`: s into the arrival (the debug hook's)
    enter(at = 0) {
      const { x, z, yaw, pitch } = TOKYO.arrive;
      since = at; chill = 0;
      ending = led = shot = dark = before = null; gloom = makeDark(); blacken(0); steps = makeSteps(); prints.clear(); aboard = onRoof = company.busy = heli.out = false;
      glow.centre.x = x; glow.centre.z = z;
      android.reset(); heli.craft.parent?.remove(heli.craft); garage.userData.open(0); home.userData.light(0); home.userData.fit(false);
      room = null; scene.add(player.figure); show();
      player.enter(x, z, yaw, world.heightAt(x, z), pitch);
      player.dissolve(1);
      fx.at(x, world.heightAt(x, z), z);
      light(); draw();
    },
    toAndroid() { beside = visits.start('lab'); },   // (for trying the ending: main.js ?android)
    leave() { player.exit(); words.hide(); },
    // a frame: input { fwd, right, run }, as the tour's walker takes
    frame(dt, input) {
      since += dt; time += dt;
      const { x: wasX, z: wasZ } = player.state;
      visits.step(dt); words.update(dt);
      if (ending) stepEnding(Math.min(0.1, dt));
      android.update(dt); heli.update(dt);
      screens.update(dt, player.state, story, room?.id ?? null);
      if (gloom.on) for (const c of room ? [room] : clocks) (c.twitch ?? c.userData.twitch)(time);
      if (ending || visits.busy) input = led ? { ...STILL, at: led } : STILL;
      if (words.keypad && thing()?.do !== 'keypad') words.closeKeypad();   // (you've walked away from it)
      const safe = () => ({ safe: !!(ending || room || visits.busy || onRoof), held: holds() });
      if (room) {
        gloom.step(dt, { moved: 0, ...safe() });
        blacken(gloom.blind);
        player.update(dt, input, room.world);
        chill = 0;
        if (aim()) player.figure.visible = true; else camera.rotateX(tiltUp(player.view.pitch, Math.asin(camera.getWorldDirection(ahead).y)));
        room.frame(dt);
        renderer.render(room.scene, camera);
        return;
      }
      const u = Math.min(1, since / FIZZ), gone = dissolveAt(1 - u);
      player.dissolve(gone);
      fx.update(time, u < 1 ? glowAt(1 - u) : 0, gone * player.height / fx.height, renderer.domElement.height);
      if (!aboard) player.update(dt, u < 1 ? STILL : input, onRoof ? rooftop : world);
      player.figure.visible = !aboard;
      const end = gloom.step(dt, { moved: Math.hypot(player.state.x - wasX, player.state.z - wasZ), ...safe() });
      if (end) wake();
      blacken(gloom.blind);
      chill = aboard || onRoof ? 0 : ghosts.update(player.state, dt, arrived.sky, free, shot ? null : eye()) * arrived.sky;   // (told where to look, you may see any of them)
      const print = gloom.on && !ending && !onRoof ? steps(dt, player.state) : null;
      if (print) { prints.lay(print); stepSound(); }
      prints.update(dt);
      light(); draw();
    },
    prompt() {
      if (visits.busy || words.keypad) return '';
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

  // everything compiled and on the GPU before it's first seen: once each way round from the crossing, behind the veil
  tokyo.enter(1e3);
  android.put(scene, TOKYO.arrive, 0); scene.add(heli.craft); heli.put({ x: 4, y: 0, z: 0, yaw: 0 }); home.userData.light(1);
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
