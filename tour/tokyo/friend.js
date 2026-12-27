// The android, by the door in Downtown City, once it has brought you home. Awake. Nobody has explained it.
import { KITS } from '../config.js';
import { kitModule } from '../parts.js';
import { propModule } from './props.js';

// at: { x, z, yaw } in its parent's own frame -> { figure, update(dt) }
export async function makeFriend({ x, z, yaw }) {
  const [robot, { animate }] = await Promise.all([propModule('service-robot-93f82e'), kitModule(KITS.railway, 'clips.mjs')]);
  const figure = await robot.createAsset({}), anim = await animate(figure, { clips: ['Idle'] }).catch(() => null);
  anim?.play('Idle', { fade: 0 }); anim?.update(0);
  figure.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  figure.position.set(x, 0, z); figure.rotation.y = yaw;
  return { figure, update: (dt) => anim?.update(dt) };
}
