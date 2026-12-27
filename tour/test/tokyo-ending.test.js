import test from 'node:test';
import assert from 'node:assert/strict';
import { PARK, LAND, PORTAL, EDGE, FLIGHT, atPortal, flightAt, roofWorld, trail } from '../tokyo/flight.js';
import { NEEDS_CARD, makeStory } from '../tokyo/story.js';
import { ACTS, GAP, play, guttering } from '../tokyo/ending.js';
import { TOKYO, layGone } from '../tokyo/place.js';
import { ROOMS, roomWorld } from '../tokyo/rooms.js';

// the tall things by the way, as measured: [x0, x1, z0, z1, top]
const TALL = [[-24, -4, -64, -44, 61.45], [-19.1, -13.3, -58.1, -49.9, 63.75], [-3, 11, -70.1, -56.1, 112.1], [12, 32, -48, -28, 64.8], [12, 28, -28, -4, 35.8],
  [-16, -4, 12, 28, 28.1], [-20, -4, -44, -36, 38.9], [14, 30, 14, 30, 7.4], [-24, -8, -36, -4, 34.1], [-12, -4, 28, 40, 23.8], [-1.2, 4.2, 29.5, 30.5, 6.9], [-1.1, 2.17, 21.4, 22.6, 10.1]];
const DT = 1 / 60, turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('the flight goes from where it is parked to the roof, smoothly, clear of everything, and so does what you see it from', () => {
  const a = flightAt(0), b = flightAt(FLIGHT);
  for (const k of ['x', 'y', 'z']) { assert.ok(Math.abs(a[k] - PARK[k]) < 1e-6); assert.ok(Math.abs(b[k] - LAND[k]) < 1e-6); }
  assert.ok(turn(a.yaw, PARK.yaw) < 1e-6 && turn(b.yaw, LAND.yaw) < 1e-6);
  let was = a;
  for (let t = DT; t <= FLIGHT; t += DT) {
    const p = flightAt(t);
    assert.ok(Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) / DT < 14, `speed at ${t}`);
    assert.ok(turn(p.yaw, was.yaw) / DT < 1.2, `turning at ${t}`);
    assert.ok(Math.hypot(p.cam.x - was.cam.x, p.cam.y - was.cam.y, p.cam.z - was.cam.z) / DT < 22, `the camera at ${t}`);
    const tail = { x: p.x - Math.sin(p.yaw) * 6.9, z: p.z - Math.cos(p.yaw) * 6.9 };
    for (const [x0, x1, z0, z1, top] of TALL) {
      const off = (q) => Math.hypot(Math.max(x0 - q.x, 0, q.x - x1), Math.max(z0 - q.z, 0, q.z - z1));
      assert.ok(p.y + 3 > top || off(p) > 4, `the rotor at ${t.toFixed(1)} by ${x0},${z0}`);
      assert.ok(p.y + 1.3 > top || off(tail) > 0.4, `the tail at ${t.toFixed(1)} by ${x0},${z0}`);
      assert.ok(p.cam.y > top + 0.8 || off(p.cam) > 0.8, `the camera at ${t.toFixed(1)} by ${x0},${z0}`);
    }
    assert.ok(p.radius <= was.radius + 1e-9 && p.sky <= was.sky + 1e-9, 'it only ever gets darker');
    was = p;
  }
  assert.ok(a.radius >= 200 && b.radius < 40);
});
test('a trail is walked at an even pace, and gives the way you face', () => {
  const t = trail([{ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 0, z: 4 }, { x: 3, z: 4 }]);
  assert.equal(t.length, 7);
  assert.deepEqual([t.at(5).x, t.at(5).z, t.at(-1).z, t.at(99).x], [1, 4, 0, 3]);
  assert.ok(turn(t.at(2).yaw, 0) < 1e-6 && turn(t.at(6).yaw, Math.PI / 2) < 1e-6);
});
test('on the roof you walk between its edge, the plant room, the skylights and the helicopter, and can reach the door', () => {
  const w = roofWorld;
  for (const [x, z] of [[-16, -54], [-12, -60], [LAND.x, LAND.z], [-12, -47.5]]) assert.ok(w.blocked(x, z, 0.35), `${x},${z}`);
  for (const [x, z] of [[-5.4, -54], [-14, -45.5], [-30, -54]]) assert.ok(!w.inBounds(x, z));
  assert.ok(w.inBounds(PORTAL.x, PORTAL.z - 1.2) && !w.blocked(PORTAL.x, PORTAL.z - 1.2, 0.35));
  assert.equal(w.heightAt(0, 0), LAND.y);
});
test('what stood before the shutter is gone, and nothing else', () => {
  const rows = [...TOKYO.gone, { part: 'low-floor-city-bus', x: 6, z: 38 }];
  assert.deepEqual(layGone(rows, TOKYO.gone), [rows.at(-1)]);
  assert.equal(layGone(rows, undefined), rows);
});

// a stage that only takes notes. opens: whether the garage will
function fake({ card = true, opens = true, room = 'lab' } = {}) {
  const s = {
    log: [], card, room, you: { x: 0.6, z: 0.4, yaw: Math.PI }, android: { x: 0, z: 0 }, steps: [], world: null,
    say: (t) => s.log.push(t), way: (a, b) => [a, { x: a.x + 5, z: a.z + 20 }, b],
    leave: () => { s.room = null; }, go: (id) => { if (opens) s.room = id; else s.shut = true; }, get stuck() { return !!s.shut; },
    lead(p) { s.steps.push([s.room, Math.hypot(p.x - s.you.x, p.z - s.you.z), Math.hypot(p.x - s.android.x, p.z - s.android.z)]); s.check?.(p, 'you'); s.you = { ...p }; },
    set: (p) => { s.you = { ...p }; },
    walk(p) { s.check?.(p, 'android'); s.android = { x: p.x, z: p.z }; }, put(p) { s.android = { x: p.x, z: p.z }; },
  };
  for (const k of ['act', 'aboard', 'heli', 'spin', 'door', 'unit', 'rise', 'stand', 'open', 'accept', 'shot', 'fly', 'land', 'portal', 'take', 'install', 'sit', 'fade', 'fall', 'outside', 'inside', 'hide']) s[k] = (...a) => { s[`last_${k}`] = a; if (!['heli', 'spin', 'door', 'unit', 'rise', 'stand', 'open', 'shot', 'fly', 'portal', 'sit', 'fade', 'fall'].includes(k) || a[0] === 1) s.log.push(k); };
  s.land = (p) => { s.log.push('land'); s.you = { ...p }; };
  return s;
}
function run(s, from, dt = DT) { const g = play(s, from); let r = g.next(), t = 0; while (!r.done && t < 400) { r = g.next(dt); t += dt; } return { end: r.value, t }; }

test('it wakes, leads you to the garage, brings the helicopter out, you both get in, it flies, and the door is lit', () => {
  const s = fake(); let seen = 0; s.shot = () => { seen++; }; const { end, t } = run(s, 'wake'); assert.ok(seen);
  assert.equal(end, 'roof'); assert.ok(t > 90 && t < 200, `${t.toFixed(0)} s`);
  const at = (k) => s.log.indexOf(k), order = ['rise', 'stand', 'accept', 'open', 'outside', 'aboard', 'land', 'take', 'install', 'sit', 'fade', 'fall', 'portal'];
  order.reduce((a, k) => { assert.ok(at(k) > a, `${k} comes in its turn: ${s.log}`); return at(k); }, -1);
  assert.deepEqual(s.last_portal, [1]);
});
test('without the card it wakes and says what it needs, and no more', () => {
  const s = fake({ card: false });
  assert.equal(run(s, 'wake').end, 'awake'); assert.match(s.log.at(-1), /access card/i); assert.equal(s.room, 'lab');
});
test('if the garage will not open, you have your legs back', () => { assert.equal(run(fake({ opens: false }), 'lead').end, 'lost'); });
test('however slow the frames, it all ends the same; and any act can be begun from', () => {
  for (const dt of [0.1, 0.031]) assert.equal(run(fake(), 'wake', dt).end, 'roof');
  for (const a of ACTS) assert.equal(run(fake(), a).end, 'roof', a);
});
test('you follow at a walking distance, never jumping, and neither of you goes through anything indoors', () => {
  const s = fake(), worlds = { lab: roomWorld(ROOMS.lab), garage: roomWorld(ROOMS.garage) };
  s.check = (p, who) => { const w = worlds[s.room]; if (!w) return; assert.ok(w.inBounds(p.x, p.z), `${who} out of the ${s.room} at ${p.x},${p.z}`); if (who === 'you') assert.equal(w.blocked(p.x, p.z, 0.3), null, `you in the ${s.room} at ${p.x},${p.z}`); };
  run(s, 'wake');
  assert.ok(s.steps.length > 300);
  for (const [room, moved] of s.steps) assert.ok(moved < 0.2, `${moved} in ${room}`);
  assert.ok(GAP >= 1.5 && GAP <= 3);
});
test('from the air you look back at the city, and the dark comes on close behind you, never past you', () => {
  for (let t = 5; t <= 30; t += 0.5) {
    const p = flightAt(t), d = Math.hypot(p.x + 14, p.z + 54);
    assert.ok(p.cam.z < p.z - 8, `seen from ahead of it at ${t}`);
    if (t >= 10) assert.ok(p.radius > d && p.radius < d + 40, `the dark's edge at ${t}: ${p.radius.toFixed(0)}, it is at ${d.toFixed(0)}`);
  }
});
test('on the roof neither of you walks through anything, and you end where the door can be used', () => {
  const s = fake({ room: null });
  let on = false; const land = s.land; s.land = (p) => { on = true; land(p); };
  s.check = (p, who) => { if (on) { assert.equal(roofWorld.blocked(p.x, p.z, 0.3), null, `${who} at ${p.x},${p.z}`); assert.ok(roofWorld.inBounds(p.x, p.z), `${who} at ${p.x},${p.z}`); } };
  assert.equal(run(s, 'roof').end, 'roof');
  assert.ok(s.android.x > PORTAL.x + 0.8, 'it stands clear of the skylight, where you see it');
  assert.ok(atPortal(s.you), 'E takes you through from where you are left'); assert.ok(turn(s.you.yaw, 0) < 0.1, 'facing it');
  assert.deepEqual(s.last_shot, [null]);
});
test("the android speaks as they do in Shakespeare's plays (owner, 2026-12-27): thou, never you; and still says plainly what's to be done", () => {
  const said = []; for (const card of [true, false]) { const s = fake({ card }); s.say = (t) => said.push(t); run(s, 'wake'); }
  said.push(makeStory({ awake: true, card: true }).do('android').text, NEEDS_CARD);
  assert.ok(said.length > 14);
  for (const t of said) assert.doesNotMatch(t, /\b(you|your|yours|does|has)\b/i, t);
  const all = said.join(' ');
  for (const plain of [/follow me/i, /card/i, /coin lockers/i, /station/i, /garage/i, /helicopter/i, /get thee in/i, /roof/i, /door/i, /home/i]) assert.match(all, plain);
  assert.ok(said.every((t) => t.length <= 96), 'none too long to read as it goes by');
});
test('it carries its power unit to the door and fits it there, sits, fades and falls; and only then does the door light up', () => {
  const s = fake({ room: null }), at = {}; let lit = 0;
  for (const k of ['take', 'install']) s[k] = () => { at[k] = { ...s.android }; };
  const put = s.put; s.put = (p) => { put(p); s.yaw = p.yaw; }; const take = s.take; s.take = () => { take(); at.facing = s.yaw; s.saw = { ...s.you }; };
  s.portal = (k) => { if (k > 0.3 && !lit) lit = s.fell ? 1 : -1; }; s.fall = (k) => { if (k === 1) s.fell = true; };
  run(s, 'roof');
  assert.ok(Math.hypot(at.take.x - at.install.x, at.take.z - at.install.z) > 0.8, 'it walks there with it');
  assert.ok(Math.hypot(at.install.x - PORTAL.x, at.install.z - PORTAL.z) < 1.3, 'to the door');
  assert.ok(turn(at.facing, Math.atan2(s.saw.x - at.take.x, s.saw.z - at.take.z)) < 0.1, 'facing you as it takes it out');
  assert.equal(lit, 1);
  assert.ok(Math.hypot(s.android.x - s.you.x, s.android.z - s.you.z) > 1, 'it lies clear of your way through');
});
test('its work done, it walks a few steps to the wall of the roof, turns its back to it, and sits down against it (owner, 2026-12-27)', () => {
  const s = fake({ room: null }), yaws = []; let from = null, at = null, backs = new Set(), went = 0;
  s.install = () => { from = { ...s.android }; };
  const put = s.put, walk = s.walk; s.put = (p) => { put(p); if (from && !at) yaws.push(p.yaw); s.yaw = p.yaw; }; s.walk = (p, v) => { if (from) { went += Math.hypot(p.x - s.android.x, p.z - s.android.z); s.yaw = p.yaw; } walk(p, v); };
  s.sit = (k, back) => { at ??= { ...s.android, yaw: s.yaw }; backs.add(back); assert.deepEqual([s.android.x, s.android.z], [at.x, at.z]); };
  run(s, 'roof');
  assert.ok(went > 1.4 && went < 3.5, `${went} m`);
  assert.ok(turn(at.yaw, -Math.PI / 2) < 1e-6, 'its back to the east wall, its face to the roof');
  assert.deepEqual([...backs], [EDGE.x - at.x]); assert.ok(EDGE.x - at.x > 0.4 && EDGE.x - at.x < 0.9, 'the wall just behind it');
  for (let i = 1; i < yaws.length; i++) assert.ok(turn(yaws[i], yaws[i - 1]) < 0.35, 'it turns, and does not jump round');
  assert.equal(roofWorld.blocked(at.x - 0.9, at.z, 0.3), null, 'room for its legs');
});
test('the light round its chest is the last of its power (owner, 2026-12-27): steady at first, it flickers, ever weaker, and goes out for good', () => {
  const at = (k) => guttering(k); assert.equal(at(0), 1); for (let k = 0; k < 0.4; k += 0.01) assert.equal(at(k), 1);
  let dips = 0, was = 1, best = [0, 0]; for (let k = 0.4; k < 1; k += 0.002) { const v = at(k); assert.ok(v >= 0 && v <= 1); if (v < 0.25 && was >= 0.25) dips++; was = v; const half = k < 0.7 ? 0 : 1; best[half] = Math.max(best[half], v); }
  assert.ok(dips >= 3 && dips <= 8, `${dips} dips`); assert.ok(best[1] < best[0]);
  for (let k = 0.95; k <= 1; k += 0.01) assert.equal(at(k), 0); assert.equal(at(1), 0);
});
