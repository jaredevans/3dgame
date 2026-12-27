// The rooms' furniture: single Polyfork parts, from the account CDN: its HD edition, or as it is if there's none (or HD's off).
import * as THREE from 'three';
import { ACCOUNT_CDN } from '../config.js';
import { urlModule } from '../parts.js';
import { HD } from '../hd.js';

// (these have no HD edition: not asked for)
const FLAT = new Set(['helicopter-9d1986', 'service-robot-93f82e', 'lab-coat-rack-a089e3', 'slot-machine-stool-c8af24']);

// the module of the part `id`, loaded once
export function propModule(id) {
  const flat = () => urlModule(`${ACCOUNT_CDN}${id}.mjs`);
  return HD && !FLAT.has(id) ? urlModule(`${ACCOUNT_CDN}${id}-hd.mjs`).catch(flat) : flat();
}

// `made` (a prop, built) standing at each of spots [{ x, y, z, yaw }]: one drawing for however many -> a Group
export function many(made, spots) {
  const g = new THREE.Group(), at = spots.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y ?? 0, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.yaw, 0)), new THREE.Vector3(1, 1, 1)));
  made.updateMatrixWorld(true);
  const m = new THREE.Matrix4();
  made.traverse((o) => {
    if (!o.isMesh) return;
    const all = new THREE.InstancedMesh(o.geometry, o.material, spots.length);
    at.forEach((a, i) => all.setMatrixAt(i, m.multiplyMatrices(a, o.matrixWorld)));
    g.add(all);
  });
  return g;
}
