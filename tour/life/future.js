// The Futuristic place's living things (owner, 2026-11-23): its outdoor screens (the Chrome Arcology kit's two holo
// billboards, kept out of its merged meshes for this: world-data.js `keep`) show a geisha, the owner's pixel art
// (2026-12-26): winking, turning her head from side to side (geisha.js), as a wall of LEDs: a dark gap
// round every block, a bright band rolling down, a flicker, a neon frame. One canvas, drawn LED.fps times a second, shared
// by both screens. If her picture doesn't load, the screens are left as the kit has them.
import * as THREE from 'three';
import { SPRITE, VIEW, makeMoves, lidsOf, geishaFrame } from './geisha.js';

// the screen's face on the billboard, in its own frame (measured: its four panels together, facing its +z)
const SCREEN = { x: [-1.74, 1.74], y: [0.81, 3.49], z: 0.345 };
const LED = { px: 4, gap: 'rgba(0,0,10,0.32)', fps: 12 };   // canvas px a block, the last of them its gap

// her angles' sheet, RGBA (and for the other Tokyo's screens: tokyo/screens.js)
export const geishaSheet = async () => {
  const w = SPRITE.views * SPRITE.w, h = SPRITE.h;
  const img = new Image();
  img.src = new URL('./geisha.png', import.meta.url).href;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, w, h).data;
};

// the screen's canvas, and draw(t): her as she is at t s
function makeScreen(sheet) {
  const lids = lidsOf(sheet), poseAt = makeMoves();
  const canvas = document.createElement('canvas'), small = document.createElement('canvas');
  const W = canvas.width = VIEW.w * LED.px, H = canvas.height = VIEW.h * LED.px;
  small.width = VIEW.w; small.height = VIEW.h;
  const ctx = canvas.getContext('2d'), sctx = small.getContext('2d'), frame = sctx.createImageData(VIEW.w, VIEW.h);
  ctx.imageSmoothingEnabled = false;
  return {
    canvas,
    draw(t) {
      geishaFrame(sheet, lids, frame.data, poseAt(t));
      sctx.putImageData(frame, 0, 0);
      ctx.drawImage(small, 0, 0, W, H);
      const band = Math.floor(((t * 0.22) % 1.3) * VIEW.h) * LED.px;
      ctx.fillStyle = 'rgba(120,220,255,0.10)'; ctx.fillRect(0, band - 10 * LED.px, W, 10 * LED.px);
      ctx.fillStyle = `rgba(120,220,255,${0.02 + 0.05 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.1))})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff4fb4';
      for (const r of [[0, 0, W, LED.px], [0, H - LED.px, W, LED.px], [0, 0, LED.px, H], [W - LED.px, 0, LED.px, H]]) ctx.fillRect(...r);
      ctx.fillStyle = LED.gap;
      for (let x = LED.px - 1; x < W; x += LED.px) ctx.fillRect(x, 0, 1, H);
      for (let y = LED.px - 1; y < H; y += LED.px) ctx.fillRect(0, y, W, 1);
    },
  };
}

export async function buildFutureLife({ place }) {
  const group = new THREE.Group();
  group.name = 'Futuristic life';
  const boards = place.kitPlace.of?.('holo-billboard-frame') ?? [];
  if (!boards.length || typeof document === 'undefined') return { group, update() {} };
  let screen;
  try { screen = makeScreen(await geishaSheet()); } catch (err) {
    console.warn(`the billboards' picture could not be loaded (${err?.message ?? err})`);
    return { group, update() {} };
  }
  const tex = new THREE.CanvasTexture(screen.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;   // (close up, her blocks stay sharp)
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const geo = new THREE.PlaneGeometry(SCREEN.x[1] - SCREEN.x[0], SCREEN.y[1] - SCREEN.y[0]);
  for (const b of boards) {
    // (its floating holo panels, over the screen, hidden: they cut across her face)
    b.traverse((o) => { if (o.isMesh && o.name.startsWith('holo-panel')) o.visible = false; });
    const m = new THREE.Mesh(geo, mat);
    m.name = 'geisha screen';
    m.position.set((SCREEN.x[0] + SCREEN.x[1]) / 2, (SCREEN.y[0] + SCREEN.y[1]) / 2, SCREEN.z);
    b.add(m);
  }
  screen.draw(0);
  let t = 0, due = 0;
  return {
    group,
    update(dt) {
      t += dt; due -= dt;
      if (due > 0) return;
      due = 1 / LED.fps;
      screen.draw(t);
      tex.needsUpdate = true;
    },
  };
}
