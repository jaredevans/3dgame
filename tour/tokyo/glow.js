// Tokyo's circle of light: its windows, signs and lamps are on within a radius of a point and off past it, one by one.
// Coming in, the circle grows from nothing (arrival.js). The kit merges its lamps into a few meshes, so they can't be
// switched as objects: the rule is in their materials' shaders, on where each bit of them stands. The same rule is here in
// JavaScript, for the tests and for anything that must know what's lit. Pure: no three.js.

// a light belongs to the CELL m cube of space it is in, so a whole lamp or window comes on at once. The cubes are SHIFT m
// off the kit's own 4 m grid: its walls stand on that, and would otherwise lie along the border of two
const CELL = 4, SHIFT = 1.3, SPREAD = 6;   // (each comes on up to SPREAD m sooner or later than its distance says)
export const ALL = 260;                    // m: a radius past everything there

const fract = (v) => v - Math.floor(v);
// how wide the circle must be for the light at (x, y, z)
function edgeOf(x, y, z, c) {
  const [i, j, k] = [x, y, z].map((v) => Math.floor((v + SHIFT) / CELL));
  const mid = (n) => (n + 0.5) * CELL - SHIFT;
  const own = fract(Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453) * 2 - 1;
  return Math.max(0, Math.hypot(mid(i) - c.x, mid(k) - c.z) + own * SPREAD);
}
export const litAt = (x, y, z, c, radius) => radius > edgeOf(x, y, z, c);

const VARY = 'varying vec3 vGlowAt;\n';
const f = (n) => n.toFixed(2);
// uGlow: the circle's middle (x, z) and its radius. A light warms up over the metre after the circle reaches it
const RULE = `${VARY}uniform vec3 uGlow;
float glowLit() {
  vec3 cell = floor((vGlowAt + ${f(SHIFT)}) / ${f(CELL)});
  vec2 mid = (cell.xz + 0.5) * ${f(CELL)} - ${f(SHIFT)};
  float own = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 2.0 - 1.0;
  return clamp(uGlow.z - max(0.0, distance(mid, uGlow.xy) + own * ${f(SPREAD)}), 0.0, 1.0);
}
`;
const PLACED = `#include <project_vertex>
  vec4 glowAt = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  glowAt = instanceMatrix * glowAt;
#endif
  vGlowAt = (modelMatrix * glowAt).xyz;`;

// swap one piece of a shader; one that isn't there is an error: missed quietly, a light would stay on in the dark
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`glow: this version of three.js has no "${from}" to patch`);
  return text.replace(from, () => to);
}
// pool: a pool of light laid on the ground (a see-through basic material); else a surface that glows
export function patchGlow(shader, uniform, pool) {
  shader.uniforms.uGlow = uniform;
  shader.vertexShader = swap(swap(shader.vertexShader, '#include <common>', `${VARY}#include <common>`), '#include <project_vertex>', PLACED);
  const own = swap(shader.fragmentShader, '#include <common>', `#include <common>\n${RULE}`);
  shader.fragmentShader = pool
    ? swap(own, '#include <opaque_fragment>', 'diffuseColor.a *= glowLit();\n#include <opaque_fragment>')
    : swap(own, 'totalSpecular + totalEmissiveRadiance;', 'totalSpecular + totalEmissiveRadiance * glowLit();');
}

const isSignal = (m) => /walkLight/.test(m.name ?? '');   // the crossings' walk signals
const isPool = (m) => !!m.isMeshBasicMaterial && !!m.transparent && !m.depthWrite;
const glows = (m) => !!m.emissive && m.emissive.getHex() !== 0;

export function makeGlow() {
  const uniform = { value: { x: 0, y: 0, z: 0 } }, own = { value: { x: 0, y: 0, z: 0 } }, u = uniform.value, w = own.value, done = new WeakSet();
  return {
    centre: { get x() { return u.x; }, set x(v) { u.x = w.x = v; }, get z() { return u.y; }, set z(v) { u.y = w.y = v; } },
    get radius() { return u.z; }, set radius(v) { u.z = v; },
    get signals() { return w.z; }, set signals(v) { w.z = v; },   // the walk signals' own radius
    // put everything that glows under root in the circle, but what's marked userData.alwaysLit. The kit's materials have
    // hooks of their own (their lit colours): those run first, and each keeps a program of its own
    add(root) {
      root.traverse((o) => {
        if (!o.isMesh || o.userData.alwaysLit) return;
        for (const m of [].concat(o.material)) {
          if (done.has(m) || !(glows(m) || isPool(m))) continue;
          done.add(m);
          const hook = m.onBeforeCompile, key = m.customProgramCacheKey(), pool = !glows(m);
          m.onBeforeCompile = function (shader, renderer) { hook?.call(this, shader, renderer); patchGlow(shader, isSignal(m) ? own : uniform, pool); };
          m.customProgramCacheKey = () => `${key}|glow`;
          m.needsUpdate = true;
        }
      });
    },
  };
}
