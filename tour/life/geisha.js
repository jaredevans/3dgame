// The geisha on the Futuristic place's billboards (life/future.js), from the owner's pixel art (2026-12-26): she looks out,
// swaying a little, glancing about, blinking, winking slowly with a smile, then turns her head to one side and the other,
// her beads swinging; now and then the signal slips. geisha.png is five angles of her side by side, cut to the screen's
// shape, made coarser (a block a pixel), and lined up by her eyes. Everything drawn is its own blocks, moved a whole block
// at a time. Pure, on arrays of RGBA: no canvas, no three.js.

export const SPRITE = { w: 150, h: 111, spare: 3, views: 5 };             // one angle: `spare` blocks each side to sway into
export const VIEW = { w: SPRITE.w - 2 * SPRITE.spare, h: SPRITE.h };      // the blocks on the screen, its own shape (1.3 to 1)
const SHEET = SPRITE.views * SPRITE.w, FRONT = 2;

// the angles, left to right: 0 her profile facing the picture's right, 1 three-quarters, 2 full face, 3 three-quarters the
// other way, 4 the other profile. Where things are on each, in blocks: the columns and rows to look for each eye in, and
// her strings of beads, which swing from their top row
const EYE_ROWS = [68, 76];
export const ANGLES = [
  { eyes: [[84, 101]], beads: [{ x: [39, 49], y: [54, 102] }] },
  { eyes: [[68, 88], [95, 106]], beads: [{ x: [37, 45], y: [54, 100] }, { x: [108, 118], y: [66, 99] }] },
  { eyes: [[55, 69], [81, 95]], beads: [{ x: [22, 31], y: [57, 97] }, { x: [117, 127], y: [61, 95] }, { x: [41, 51], y: [89, 100] }] },
  { eyes: [[46, 57], [66, 84]], beads: [{ x: [34, 43], y: [64, 98] }, { x: [106, 117], y: [62, 100] }] },
  { eyes: [[48, 67]], beads: [{ x: [100, 110], y: [63, 100] }] },
];
// full face only: her irises, to glance about, and the ends of her lips, a block higher as she smiles
const IRIS = { x: [[61, 66], [84, 89]], y: [72, 73] };
const LIPS = { row: 95, ends: [[67, 68], [81, 82]] };

// ---- how she moves ----
// the clip: [angle, for how long (s), when in it she blinks, when she winks]
const SHOTS = [
  [2, 6.4, [1.1, 3.2], 4.6], [1, 0.3], [0, 1.8, [0.9]], [1, 0.3],
  [2, 2.4, [], 0.7], [3, 0.3], [4, 1.8, [0.9]], [3, 1.3, [0.5]],
];
const BLINK = 0.25, WINK = 0.9;
export const CLIP = SHOTS.reduce((s, [, d]) => s + d, 0);
const shutting = (t, from, dur) => {
  const k = (t - from) / dur;
  return k <= 0 || k >= 1 ? 0 : Math.round(4 * Math.min(1, 1.6 * Math.sin(Math.PI * k))) / 4;
};

// how she is at t s: which angle, how far each eye is shut (0..1, the picture's left one first), and the rest
export function poseAt(t) {
  let at = t % CLIP, i = 0;
  while (i < SHOTS.length - 1 && at >= SHOTS[i][1]) at -= SHOTS[i++][1];
  const [view, , blinks = [], winkAt = Infinity] = SHOTS[i];
  const blink = Math.max(0, ...blinks.map((b) => shutting(at, b, BLINK))), wink = shutting(at, winkAt, WINK);
  const look = Math.sin(t * 0.7) + 0.5 * Math.sin(t * 0.31), slip = t % 11;
  return {
    view,
    sway: Math.round(2 * Math.sin(t * 0.6)),
    gaze: view !== FRONT ? 0 : look > 0.8 ? 1 : look < -0.8 ? -1 : 0,
    lids: [blink, Math.max(blink, wink)],
    smile: at > winkAt - 0.1 && at < winkAt + WINK + 0.5,
    swing: Math.sin(t * 1.9),
    glitch: slip > 10.7 ? { y: Math.floor((t * 37) % 90), h: 9, dx: Math.floor(t * 12) % 2 ? 5 : -4 } : null,
  };
}

// ---- drawing her ----
// each angle's eyes: x -> [its top lashes' row, where they lie when it's shut]. Shut, they lie along one smooth curve: the
// parabola nearest to the lowest dark block of every column
export function lidsOf(sheet) {
  const [y0, y1] = EYE_ROWS;
  return ANGLES.map(({ eyes }, v) => eyes.map(([x0, x1]) => {
    const dark = (x, y) => { const i = (y * SHEET + v * SPRITE.w + x) * 4; return Math.max(sheet[i], sheet[i + 1], sheet[i + 2]) < 105; };
    const cols = [];
    for (let x = x0; x <= x1; x++) {
      let top = y0, low = y1;
      while (top <= y1 && !dark(x, top)) top++;
      while (low > top && !dark(x, low)) low--;
      if (top <= y1) cols.push([x, top, low]);
    }
    const shut = parabola(cols.map(([x, , low]) => [(x - x0) / (x1 - x0), low]));
    return new Map(cols.map(([x, top]) => [x, [top, Math.min(y1, Math.max(top, Math.round(shut((x - x0) / (x1 - x0)))))]]));
  }));
}
// the least-squares parabola through [x, y] points -> its y at x
function parabola(points) {
  const m = [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => points.reduce((s, [x, y]) => s + x ** r * (c < 3 ? x ** c : y), 0)));
  for (let i = 0; i < 3; i++) {
    const p = m[i][i] || 1e-9;
    for (let c = i; c < 4; c++) m[i][c] /= p;
    for (let r = 0; r < 3; r++) if (r !== i) { const k = m[r][i]; for (let c = i; c < 4; c++) m[r][c] -= k * m[i][c]; }
  }
  return (x) => m[0][3] + m[1][3] * x + m[2][3] * x * x;
}

// her in the pose, from the sheet (RGBA, its angles side by side; lids: lidsOf(sheet)), into `out` (RGBA, VIEW.w x
// VIEW.h) -> out
export function geishaFrame(sheet, lids, out, pose) {
  const { view, glitch: g } = pose, { beads } = ANGLES[view], eyes = lids[view];
  // where on the angle the block at (x, y) comes from
  const from = (x, y) => {
    for (const { x: [x0, x1], y: [y0, y1] } of beads) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      return [Math.min(x1, Math.max(x0, x - Math.round(2 * pose.swing * ((y - y0) / (y1 - y0))))), y];
    }
    for (let e = 0; e < eyes.length; e++) {
      // (in profile she has the one eye: it only blinks)
      const col = eyes[e].get(x), shut = pose.lids[e];
      if (col && shut) {
        const [top, low] = col, edge = top + Math.round((low - top) * shut);   // her lashes, come down to here
        if (y >= top - 1 && y < edge) return [x, top - 2];                      // her eyeshadow above them
        if (y === edge) return [x, Math.min(EYE_ROWS[1], top + 1)];
        if (shut === 1 && y > edge && y <= EYE_ROWS[1]) return [x, EYE_ROWS[1] + 1];   // shut, her cheek below them
      }
      if (pose.gaze && view === FRONT && y >= IRIS.y[0] && y <= IRIS.y[1]) {
        const [i0, i1] = IRIS.x[e];
        if (x >= i0 - 1 && x <= i1 + 1) return [Math.min(i1 + 1, Math.max(i0 - 1, x - pose.gaze)), y];
      }
    }
    if (pose.smile && view === FRONT) {
      for (const [x0, x1] of LIPS.ends) if (x >= x0 && x <= x1 && (y === LIPS.row || y === LIPS.row - 1)) return [x, y === LIPS.row ? LIPS.row + 3 : LIPS.row];
    }
    return [x, y];
  };
  for (let y = 0; y < VIEW.h; y++) {
    const slip = g && y >= g.y && y < g.y + g.h ? g.dx : 0;
    for (let x = 0; x < VIEW.w; x++) {
      const px = Math.min(SPRITE.w - 1, Math.max(0, x + SPRITE.spare - pose.sway - slip));
      const [sx, sy] = from(px, y), i = (sy * SHEET + view * SPRITE.w + sx) * 4, o = (y * VIEW.w + x) * 4;
      out[o] = sheet[i]; out[o + 1] = sheet[i + 1]; out[o + 2] = sheet[i + 2]; out[o + 3] = 255;
    }
  }
  return out;
}
