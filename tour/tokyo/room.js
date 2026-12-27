// A room off Tokyo's streets, built from rooms.js: its walls, its furniture, its light, and what changes in it as the story
// goes (story.js). Each is a small scene of its own; the camera, and you, are the street's, moved in while you're there.
import * as THREE from 'three';
import { hdLightPlace, updateHdLight } from '../hd.js';
import { withTimeout } from '../hd-switch.js';
import { ROOMS, roomWorld } from './rooms.js';
import { LAB } from './ending.js';
import { propModule, many } from './props.js';
import { makeClock } from './clocks.js';
import { writeBoard, plainDoor, shutter } from './joinery.js';

const COMPILE = 20000;   // ms: for a prop to be built, or the graphics made ready, at most
const std = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });

// ctx: { renderer, camera, player, story, picture: the canvas of you at the door, company: company.js's; screens: screens.js's }; job: the trip's (door.js makeTrip)
// -> { id, scene, world, enter, frame(dt), dispose }
export async function buildRoom(id, { renderer, camera, player, story, picture, company, screens }, job) {
  const room = ROOMS[id], [W, H, D] = room.size, scene = new THREE.Scene(), modules = new Map();
  await Promise.all([...new Set(room.props.filter((p) => !p.own).map((p) => p.id))].map(async (k) => { modules.set(k, await propModule(k)); job.alive(); }));
  if (job.off) throw new Error('given up on');
  job.building();

  const add = (o, x = 0, y = 0, z = 0, yaw = 0, shadow = true) => {
    o.position.set(x, y, z); o.rotation.y = yaw;
    if (shadow) o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    scene.add(o);
    return o;
  };
  // its walls, floor and ceiling, seen from inside only
  const { wall, floor, ceiling, lamp, level } = room.look, side = (c) => std(c, { side: THREE.BackSide });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [side(wall), side(wall), side(ceiling), side(floor), side(wall), side(wall)]);
  shell.position.y = H / 2; shell.receiveShadow = true;
  scene.add(shell);
  for (const b of room.boxes) add(new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d).translate(0, b.h / 2, 0), std(b.colour)), b.x, 0, b.z);

  // what's in it: three or more of a thing are one drawing
  const make = (k) => withTimeout(Promise.resolve(modules.get(k).createAsset({})), COMPILE, k);
  const built = new Map(), same = new Map();
  for (const p of room.props.filter((q) => !q.own)) {
    if (p.lit) { built.set(p, await make(p.id)); add(built.get(p), p.x, p.y ?? 0, p.z, p.yaw); }
    else same.set(p.id, [...same.get(p.id) ?? [], p]);
  }
  for (const [k, spots] of same) {
    const made = await make(k);
    if (spots.length > 2) add(many(made, spots));
    else spots.forEach((s, i) => add(i ? made.clone() : made, s.x, s.y ?? 0, s.z, s.yaw));
  }
  hdLightPlace(scene);

  // its light: a little from everywhere, and a lamp in the ceiling
  const hemi = new THREE.HemisphereLight(lamp, floor, 2 * level), spot = new THREE.SpotLight(lamp, 13 * level * H, 0, 1.25, 0.6, 1.4);
  spot.position.set(W * 0.12, H - 0.15, D * 0.1); spot.target.position.set(0, 0, 0);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.3; spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02;
  const own = new THREE.PointLight('#aebcff', 0.6, 4, 1.8);   // (and yours)
  scene.add(hemi, spot, spot.target, own);
  scene.background = new THREE.Color('#000000');

  const out = room.things.find((t) => t.id === 'out');
  add(plainDoor(THREE), out.x, 0, Math.sign(out.z) * D / 2, out.z > 0 ? Math.PI : 0);
  const { x, y, z, yaw } = room.clock, clock = add(makeClock(THREE, 0.24), x, y, z, yaw, false);

  scene.add(screens.inRoom(id));

  const does = DRESS[id]({ add, scene, room, built, modules, picture, company, W, H, D });
  const walls = roomWorld(room);
  const it = {
    id, room, scene, world: { ...walls, blocked: (x, z, r) => walls.blocked(x, z, r) ?? does.blocked?.(x, z, r) ?? null }, open: does.open, accept: does.accept, twitch: clock.userData.twitch,
    // a frame: what moves in it, and what the story has changed
    frame(dt) {
      does.frame?.(dt);
      does.story(story);
      own.position.set(player.state.x, 2.2, player.state.z);
      updateHdLight(hemi);
    },
  };
  // ready before it's seen, with you in it (you go back to the street after: index.js moves you in)
  it.frame(0);
  const guests = [player.figure, company.android.figure].filter((f) => f.parent !== scene).map((f) => ({ f, from: f.parent, seen: f.visible }));   // (it may come in with you)
  for (const { f } of guests) { scene.add(f); f.visible = true; }
  try {
    await withTimeout(renderer.compileAsync(scene, camera), COMPILE, 'the room');
    renderer.render(scene, camera);
  } finally { for (const { f, from, seen } of guests) { if (from) from.add(f); else scene.remove(f); f.visible = seen; } }
  return it;
}

// what each has of its own -> { story(story): as it now stands; frame(dt) }
const DRESS = {
  garage({ add, scene, room, company, W }) {
    const { z, w, h } = room.shutter;
    const door = add(shutter(THREE, w, h), -W / 2 + 0.06, 0, z, Math.PI / 2);
    const panel = writeBoard(THREE, 0.9, 0.5, { ground: '#0c0f12', ink: '#ff5a4a', size: 0.2, glow: 0.9, lines: ['CARD REQUIRED.', 'PILOT REQUIRED.'] });
    add(panel, -W / 2 + 0.03, 1.6, -5.2, Math.PI / 2, false);
    const yes = add(writeBoard(THREE, 0.9, 0.5, { ground: '#0c0f12', ink: '#7dffb0', size: 0.2, glow: 0.9, lines: ['CARD ACCEPTED.', 'PILOT PRESENT.'] }), -W / 2 + 0.035, 1.6, -5.2, Math.PI / 2, false);
    const accept = (ok) => { yes.visible = ok; };
    accept(false);
    return { open: door.userData.open, accept, story() { if (!company.busy) { door.userData.open(0); accept(false); } if (!company.busy && !company.heli.out) company.heli.rest(scene); } };
  },
  lab({ add, scene, room, company }) {
    const { x, y, z, yaw } = room.list;
    add(writeBoard(THREE, 1.5, 1, { ground: '#eef0ee', ink: '#20242b', size: 0.105, glow: 0.12, lines: ['STAFF', '', 'HAYASHI JUN          0412', 'MORI SAYO            1107', 'ONO TETSU             0903', 'KATO EMI               1520'] }), x, y, z, yaw, false);
    let up = false;   // whether it's standing there: then it's in your way
    return {
      story(story) { up = story.has('awake') && !company.busy; if (!company.busy) company.android.rest(scene, story.has('awake')); },
      blocked: (x, z, r) => (up && Math.hypot(x - LAB.stands.x, z - LAB.stands.z) < r + 0.25 ? 'the android' : null),
    };
  },
  flat({ add, room, picture }) {
    // dinner for one: two bowls, chopsticks, and the steam off them
    const china = std('#2c4a63', { roughness: 0.4 }), rice = std('#efe9da'), stick = std('#7a2f22'), puffs = [], map = soft();
    for (const [x, z] of room.bowls) {
      const bowl = new THREE.Group();
      bowl.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.045, 0.07, 20).translate(0, 0.035, 0), china), new THREE.Mesh(new THREE.SphereGeometry(0.076, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(0, 0.066, 0), rice));
      add(bowl, x, 0.75, z);
      for (let k = 0; k < 5; k++) {
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
        puff.userData = { x, z, t: k / 5 };
        add(puff, 0, 0, 0, 0, false); puffs.push(puff);
      }
    }
    for (const dz of [0, 0.03]) add(new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.008, 0.008), stick), -0.12, 0.755, -1.05 + dz, 0.2);
    // the picture, in its frame
    const { x, y, z, w, h } = room.picture, shot = picture ? new THREE.CanvasTexture(picture) : null;
    if (shot) { shot.colorSpace = THREE.SRGBColorSpace; shot.anisotropy = 4; }
    add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.04), std('#2a1d14', { roughness: 0.6 })), x, y, z + 0.01);
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), shot ? new THREE.MeshStandardMaterial({ map: shot, emissive: '#ffffff', emissiveMap: shot, emissiveIntensity: 0.35, roughness: 0.8 }) : std('#15181d')), x, y, z + 0.035, 0, false);
    const ticket = writeBoard(THREE, 0.16, 0.1, { ground: '#f1e3b8', ink: '#8c2a1e', size: 0.06, glow: 0.25, lines: ['7'] });
    add(ticket, room.ticket.x, room.ticket.y, room.ticket.z, 0, false);
    ticket.rotation.x = -Math.PI / 2;
    let was = null;
    return {
      story(story) {
        ticket.visible = !story.has('ticket') && !story.has('card');
        if (shot && picture.version !== was) { was = picture.version; shot.needsUpdate = true; }   // (taken afresh each time you come through the door)
      },
      frame(dt) {
        for (const p of puffs) {
          const u = p.userData; u.t = (u.t + dt / 3) % 1;
          p.position.set(u.x + Math.sin(u.t * 5 + u.z * 9) * 0.03, 0.83 + u.t * 0.45, u.z);
          p.scale.setScalar(0.08 + u.t * 0.16); p.material.opacity = 0.22 * Math.sin(u.t * Math.PI);
        }
      },
    };
  },
  casino({ add, scene, built, modules }) {
    // the one machine that's on: its own lit zones, and its light on the carpet before it
    const [spot, machine] = [...built].find(([p]) => p.lit), night = modules.get(spot.id).night ?? {}, on = [];
    machine.traverse((o) => {
      if (!o.isMesh) return;
      const lit = [].concat(o.material).map((m) => { if (!night[m.name]) return m; const c = m.clone(); c.emissive = new THREE.Color(night[m.name].color); c.userData.lit = night[m.name].intensity * 1.6; on.push(c); return c; });
      o.material = Array.isArray(o.material) ? lit : lit[0];
    });
    const glow = new THREE.PointLight('#ff5fb8', 2.4, 3.6, 1.8);
    glow.position.set(spot.x, 1.5, spot.z + 0.7); scene.add(glow);
    // the panel in its back, with its keypad: hanging open, and empty, once you've had what was in it
    const back = spot.z - 0.36, hole = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: '#030304' }));
    add(hole, spot.x, 1.05, back, 0, false);
    const leaf = new THREE.Group(), plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.02).translate(-0.23, 0, 0), std('#3d4148', { roughness: 0.5, metalness: 0.5 }));
    leaf.add(plate);
    const keys = writeBoard(THREE, 0.2, 0.28, { ground: '#0c1a12', ink: '#8dffb0', size: 0.055, glow: 1, lines: ['- - -', '1 2 3', '4 5 6', '7 8 9', '0'] });
    keys.position.set(-0.23, 0.02, -0.014); keys.rotation.y = Math.PI;
    leaf.add(keys);
    add(leaf, spot.x + 0.23, 1.05, back - 0.02, 0, false);
    const green = new THREE.PointLight('#8dffb0', 0.9, 2.2, 1.6);
    green.position.set(spot.x, 1.1, back - 0.8); scene.add(green);
    let t = 0;
    return {
      story(story) { leaf.rotation.y = story.has('power') ? 1.9 : 0; green.intensity = story.has('power') ? 0.15 : 0.9; },
      frame(dt) { t += dt; const k = 0.8 + 0.2 * Math.sin(t * 2.2); for (const m of on) m.emissiveIntensity = m.userData.lit * k; glow.intensity = 2.4 * k; },
    };
  },
};

// a soft round puff
function soft() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
