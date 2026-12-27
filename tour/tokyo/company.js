// The two that take you home (ending.js): the android and the helicopter. One of each, built with Tokyo and moved between
// its rooms and its street, as you are. (THREE is handed in)
import { propModule } from './props.js';
import { withTimeout } from '../hd-switch.js';
import { LAB, guttering } from './ending.js';

const Q = Math.PI / 2, BUILD = 20000;   // ms, at most, for each
const CLIPS = ['Idle', 'Walk', 'Run', 'Sitting', 'Stand up', 'Talking', 'Interact'];
const TABLE = 0.95, SEAT = 0.57;        // m: the top of the table it lies on; how high its feet's level is as it sits on the edge
const ID = { android: 'service-robot-93f82e', heli: 'helicopter-9d1986' };
const ease = (k) => k * k * (3 - 2 * k);

export const loadCompany = () => Promise.all([propModule(ID.android), propModule(ID.heli)]);

export async function makeCompany(THREE, [robot, copter], animate, look) {
  const [figure, craft] = await withTimeout(Promise.all([robot.createAsset({}), copter.createAsset({})]), BUILD, 'the android');
  for (const o of [figure, craft]) look.shadows(o);
  const anim = await withTimeout(animate(figure, { clips: CLIPS }).catch(() => null), BUILD, 'its clips').catch(() => null);
  return { android: makeAndroid(THREE, figure, anim), heli: makeHeli(THREE, craft) };
}

function makeAndroid(THREE, figure, anim) {
  const bones = [], visor = [], V = THREE.Vector3, UP = new V(0, 1, 0);
  figure.traverse((o) => {
    if (o.isBone) bones.push(o);
    if (!o.isMesh) return;
    o.frustumCulled = false;   // (its box is of its first pose)
    if (/visor/.test(o.name)) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    if (/visor/.test(o.name)) visor.push(...[].concat(o.material).filter((m) => m.emissive));
  });
  const bright = visor.map((m) => [m.emissive.clone(), m.color.clone()]);
  const sees = (yes, k = yes ? 1 : 0) => visor.forEach((m, i) => { m.emissive.copy(bright[i][0]).multiplyScalar(k); m.color.copy(bright[i][1]).multiplyScalar(0.12 + 0.88 * k); });
  // lying along the table, its arms by its sides; and sitting on the edge of it
  const pose = () => bones.map((b) => [b.quaternion.clone(), b.position.clone()]);
  const strike = (a, b = a, k = 0) => bones.forEach((o, i) => { o.quaternion.slerpQuaternions(a[i][0], b[i][0], k); o.position.lerpVectors(a[i][1], b[i][1], k); });
  const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 0, 1), new V(1, 0, 0), new V(0, 1, 0))), up = new THREE.Quaternion();
  for (const b of bones) { if (b.name === 'LeftArm') b.rotation.z -= 1.22; if (b.name === 'RightArm') b.rotation.z += 1.22; }
  const lying = pose(), hips = bones.find((b) => b.name === 'Hips'), bed = new V(-0.8, TABLE + 0.17, -1.4);
  let sitting = null, rested = null, asleep = true, playing = null;
  // the slot in its chest: dark, a cold rim round it; and lit, with the power unit in it
  const std = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });
  const slot = new THREE.Group(), unit = std('#020305', { emissive: '#7cc4ff', emissiveIntensity: 0 });
  const edge = std('#2f6fb8', { emissive: '#3b8ae0' }), blue = edge.color.clone(), grey = new THREE.Color('#34373c');
  const rim = (k) => { edge.emissiveIntensity = 0.8 * k; edge.color.lerpColors(grey, blue, k); };
  rim(1);
  slot.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.21), edge), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.18), unit));
  figure.position.copy(bed); figure.quaternion.copy(flat);
  slot.position.set(0.42, TABLE + 0.31, -1.4);
  figure.updateMatrixWorld(true); slot.updateMatrixWorld(true);
  bones.find((b) => b.name === 'Spine2').attach(slot);

  // the power unit itself, in its hand
  const core = powerUnit(THREE);
  core.visible = false; core.position.set(0, 0.09, 0.05);
  figure.updateMatrixWorld(true);
  const hand = bones.find((b) => b.name === 'RightHand'), size = hand.getWorldScale(new V()).x;
  core.scale.setScalar(1 / size); core.position.divideScalar(size);
  hand.add(core);
  // against a wall: on its way down it, its knees bent; sitting on the ground, one knee up, its hands beside it (further in, they'd reach the ground before it did); and slumped there, its light out.
  // Each of its lying pose; how high it is and how far back, settle sees to
  const bent = (turns) => {
    strike(lying);
    for (const [n, x, y = 0, z = 0] of turns) { const b = bones.find((o) => o.name === n); if (b) { b.rotation.x += x; b.rotation.y += y; b.rotation.z += z; } }
    const p = pose();
    strike(lying);
    return p;
  };
  const squat = bent([['LeftUpLeg', -1.3], ['RightUpLeg', -1.35], ['LeftLeg', 1.5], ['RightLeg', 1.6], ['LeftFoot', -0.2], ['RightFoot', -0.25], ['Neck', 0.15]]);
  const seat = bent([['LeftUpLeg', -1.67], ['RightUpLeg', -2.66], ['LeftLeg', 0.1], ['RightLeg', 1.9], ['RightFoot', 0.1], ['Spine', -0.06], ['Neck', 0.12], ['Head', 0.05], ['LeftArm', 0, 0, 0.42], ['RightArm', 0, 0, -0.42]]);
  const limp = bent([['LeftUpLeg', -1.67, 0.12], ['RightUpLeg', -1.69, -0.2], ['LeftLeg', 0.08], ['RightLeg', 0.12], ['Spine', 0.04, 0, 0.06], ['Spine1', 0.12, 0, 0.05], ['Neck', 0.42, 0, 0.1], ['Head', 0.4, 0, 0.12], ['LeftArm', 0, 0, 0.27], ['RightArm', 0, 0, -0.5]]);
  let from = null, spot = null, wall = 0, start = 0;
  // whatever its pose, its lowest point is on the ground, and its back `back` m behind where it stands: of its own skin
  const at = new V(), extent = () => {
    figure.position.copy(spot); figure.updateMatrixWorld(true);
    const s = Math.sin(2 * Math.atan2(figure.quaternion.y, figure.quaternion.w)), c = Math.cos(2 * Math.atan2(figure.quaternion.y, figure.quaternion.w));
    let low = Infinity, back = -Infinity;
    figure.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      for (let i = 0, n = o.geometry.attributes.position.count; i < n; i += 2) {
        o.getVertexPosition(i, at).applyMatrix4(o.matrixWorld);
        low = Math.min(low, at.y - spot.y); back = Math.max(back, -(at.x - spot.x) * s - (at.z - spot.z) * c);
      }
    });
    return { low, back, s, c };
  };
  const settle = (back) => {
    const e = extent(), by = e.back - (back ?? wall);
    figure.position.set(spot.x + e.s * by, spot.y - e.low, spot.z + e.c * by);
  };

  const play = (name, more) => { if (playing === name) return; playing = name; anim?.play(name, { fade: 0.25, ...more }); };
  const upright = (x, y, z, yaw) => { figure.position.set(x, y, z); figure.quaternion.setFromAxisAngle(UP, yaw); };
  const android = {
    figure,
    // where the story has it when nothing's going on: on the table, or standing by it
    rest(scene, awake) {
      if (rested === awake && figure.parent === scene) return;
      scene.add(figure); figure.visible = true; asleep = !awake; playing = null; core.visible = false;
      anim?.mixer?.stopAllAction();
      sees(awake); rim(1); android.unit(awake ? 1 : 0);
      if (awake) { upright(LAB.stands.x, 0, LAB.stands.z, 0); play('Idle', { fade: 0 }); anim?.update(0); if (!anim) strike(lying); }
      else { strike(lying); figure.position.copy(bed); figure.quaternion.copy(flat); }
      rested = awake;
    },
    put(scene, { x, z, yaw = figure.rotation.y }, y) { rested = null; if (figure.parent !== scene) scene.add(figure); figure.visible = true; asleep = false; upright(x, y, z, yaw); play('Idle'); },
    // moving there at v m/s, turning as it goes
    walk({ x, z, yaw }, v, y, dt) {
      const now = 2 * Math.atan2(figure.quaternion.y, figure.quaternion.w), by = Math.atan2(Math.sin(yaw - now), Math.cos(yaw - now));
      rested = null; playing = v > 0.1 ? 'on the move' : 'Idle';
      upright(x, y, z, v > 0.1 ? now + by * Math.min(1, dt * 10) : now);
      if (v > 0.1) anim?.locomotion(v); else anim?.play('Idle', { fade: 0.25 });
    },
    act(name) { play(name); },
    unit(k) { unit.emissiveIntensity = 1.6 * k; },
    // k 0..1: from lying on the table to sitting on its edge, its eyes coming on
    rise(k) {
      rested = null;
      if (!sitting || k === 0) { asleep = true; if (anim) { playing = 'Sitting'; anim.play('Sitting', { fade: 0 }); anim.update(0.5); } sitting = pose(); }
      const e = ease(k), hy = new V();
      strike(lying, sitting, e);
      figure.quaternion.slerpQuaternions(flat, up, e);
      hy.copy(hips.position).applyQuaternion(figure.quaternion);
      const from = new V(bed.x + lying[bones.indexOf(hips)][1].y, bed.y, bed.z), to = new V(LAB.sits.x, SEAT, LAB.sits.z).add(sitting[bones.indexOf(hips)][1]);
      figure.position.lerpVectors(from, to, e).sub(hy);
      figure.position.y += 0.12 * Math.sin(Math.PI * e);
      sees(k > 0.35);
      if (k >= 1) { asleep = false; sitting = null; }
    },
    // and from sitting there to standing before it
    stand(k) {
      rested = null; asleep = false;
      if (k >= 1) { upright(LAB.stands.x, 0, LAB.stands.z, 0); play('Idle'); return; }
      play('Stand up', { loop: false, fade: 0.1 });
      const e = ease(k);
      upright(LAB.stands.x, SEAT * (1 - e), LAB.sits.z + (LAB.stands.z - LAB.sits.z) * e, 0);
    },
    hide() { figure.visible = false; },
    take() { android.unit(0); core.visible = true; },   // out of its chest, into its hand
    let() { core.visible = false; },
    // k 0..1: down to the ground, its back to the wall `back` m behind it; its eyes going out, its head sinking, and last the light round its chest; and slumped
    sit(k, back) {
      if (!from) { from = pose(); spot = figure.position.clone(); asleep = true; wall = back; start = extent().back; }
      const e = ease(k);
      if (e < 0.5) strike(from, squat, e * 2); else strike(squat, seat, e * 2 - 1);
      settle(start + (wall - start) * ease(Math.min(1, k * 3)));
      if (k >= 1) from = null;
    },
    fade(k) {
      sees(true, 1 - ease(Math.min(1, k * 2))); rim(guttering(k)); strike(seat, limp, 0.3 * ease(k));
      settle();
    },
    fall(k) {
      strike(seat, limp, 0.3 + 0.7 * k * k);
      settle();
    },
    reset() { rested = from = null; figure.parent?.remove(figure); },
    update(dt) { if (!asleep && figure.visible) anim?.update(dt); },
  };
  return android;
}

// the power unit: a small block, lit
export function powerUnit(THREE) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.05), new THREE.MeshStandardMaterial({ color: '#020305', emissive: '#7cc4ff', emissiveIntensity: 1.6 })),
    new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.03, 0.062), new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.4, metalness: 0.6 })));
  return g;
}

function makeHeli(THREE, craft) {
  const part = (n) => craft.getObjectByName(n), main = part('rotor-main'), tail = part('rotor-tail'), side = part('door-right');
  craft.rotation.order = 'YXZ';
  craft.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^nav|^beacon/.test(m.name) && m.emissive) { m.emissive.set({ navRed: '#ff3a24', navGreen: '#46ff6e', navWhite: '#fff4e6', beacon: '#ff2a18' }[m.name] ?? '#ffffff'); m.emissiveIntensity = 1.4; } });
  let turning = 0;
  const heli = {
    craft, out: false,   // out: it has left the garage
    rest(scene) { if (craft.parent !== scene) scene.add(craft); heli.put({ x: -1, y: 0, z: 1, yaw: -Q }); heli.door(0); turning = 0; },
    put({ x, y, z, yaw, pitch = 0, roll = 0 }) { craft.position.set(x, y, z); craft.rotation.set(pitch, yaw, roll); },
    spin(k) { turning = k; },
    door(k) { side.position.set(-0.07 * Math.min(1, k * 6), 0, -0.95 * k); },
    update(dt) { if (turning) { main.rotation.y += dt * turning * 23; tail.rotation.x += dt * turning * 41; } },
  };
  return heli;
}
