// The other Tokyo (owner, 2026-12-27): Polyfork's Contemporary Tokyo Downtown, as places.js builds a place from. It isn't
// one of world-data.js PLACES: no railway comes here. Pure data, no imports.

// its people, the kit's own: kept out of its merged meshes, and never solid (ghosts.js)
export const PEOPLE = ['office-worker-light-suit', 'teen-in-streetwear', 'tourist-with-backpack', 'elderly-woman-with-umbrella',
  'food-delivery-rider', 'police-officer', 'station-attendant'];

const SITE = { x0: 14, x1: 30, z0: 14, z1: 30, h: 7 };
export const TOKYO = {
  id: 'tokyo', name: 'Tokyo', kit: 'contemporary-tokyo-downtown-da1b75',
  centre: { x: 0, z: 0 }, y: 0, rot: 0, size: [128, 144],
  build: { keep: PEOPLE },
  // (and the footbridge over the avenue, whose outline is the whole of it: only what stands on the ground is in your way,
  // its posts and its stairs, as measured from its model)
  passable: [...PEOPLE, 'pedestrian-footbridge'],
  bridge: [[-2, -1, -33.25, -32.25], [9, 10, -33.25, -32.25], [-3.5, -2.5, -27.25, -26.25], [10.5, 11.5, -27.25, -26.25],
    [-4, -1.75, -25.5, -21.75], [9.75, 12, -25.5, -21.75]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1 })),
  // the glass tower with a flat roof, not the kit's stepped one: there's to be room on it
  rows: { 'glass-office-tower': { crown: 'flat' } },
  // what stood before the casino's door, moved along: a string of lanterns by one of its posts, and a street lamp
  moved: [{ part: 'hanging-lantern-string', x: -44, z: 10.6, to: -47 }, { part: 'avenue-street-light', x: -40, z: 8.6, to: -36.5 }],
  // and what stood before the garage's shutter, taken away: the helicopter comes out there
  gone: [{ part: 'low-floor-city-bus', x: 6, z: 28.1 }, { part: 'bus-stop-pole', x: 8.9, z: 23.2 }, { part: 'pedestrian-railing-run', x: 8.45, z: 20 }],
  clear: SITE,   // (the garage's)
  // where you come in: the middle of the crossing, facing the glass tower and looking up (pitch, rad) past yourself at the skyline; the view comes down as you move
  arrive: { x: 4, z: 12, yaw: Math.PI, pitch: 0.42 },
  // where the garage stands, in the little park by the crossing (its room: rooms.js; built in room.js), h m high: its
  // shutter to the avenue on its -x side, its door on its -z side
  garage: SITE,
  // the kit's own clocks, each to have a face of ours laid over it (clocks.js): its clock tower's four, and the one on the
  // station's departure board. yaw: the way it looks out; r: m
  dials: [
    ...[1, 3, 5, 7].map((k) => ({ x: -36.586 + Math.sin((k * Math.PI) / 4) * 1.4, y: 19.87, z: -8.586 + Math.cos((k * Math.PI) / 4) * 1.4, yaw: (k * Math.PI) / 4, r: 0.68 })),
    { x: -26.57, y: 11.437, z: 16.99, yaw: Math.PI / 2, r: 0.28 },
  ],
  // the blue light: at the front corner of the glass tower's roof (further back, the roof's edge hides it from the
  // street), and how far over it (m)
  beacon: { x: -5.5, z: -45.5, over: 4 },
};

// a kit's layout with params laid over the rows of some of its parts (rows: { [part key]: params }) -> a new layout, or
// the same one if there's nothing to lay
export const layRows = (layout, rows) => (rows
  ? layout.map((r) => (rows[r.part] ? { ...r, params: { ...r.params, ...rows[r.part] } } : r)) : layout);

// a kit's layout with some of its rows, each known by its part and where it stands, moved along the x axis (moved:
// [{ part, x, z, to: the new x }]) -> a new layout, or the same one if there's nothing to move
export const layMoved = (layout, moved) => (moved ? layout.map((r) => {
  const m = moved.find((k) => k.part === r.part && Math.abs(k.x - r.x) < 0.1 && Math.abs(k.z - r.z) < 0.1);
  return m ? { ...r, x: m.to } : r;
}) : layout);

// a kit's layout without some of its rows (gone: [{ part, x, z }]) -> a new layout, or the same one if there's nothing to go
export const layGone = (layout, gone) => (gone ? layout.filter((r) => !gone.some((k) => k.part === r.part && Math.abs(k.x - r.x) < 0.1 && Math.abs(k.z - r.z) < 0.1)) : layout);

// where you may walk: on the kit's paving (its tiles' top, PAVED m up; its own ground lies a metre lower), nowhere else
const PAVED = 0.05;
const inRect = ({ x0, x1, z0, z1 }, x, z, r) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
export const walkable = (place) => ({
  blocked(x, z, r) {
    if (inRect(TOKYO.garage, x, z, r)) return 'garage';
    if (TOKYO.bridge.some((b) => inRect(b, x, z, r))) return 'pedestrian-footbridge';
    return place.blocked(x, z, r);
  },
  inBounds: (x, z) => !!place.kitPlace.surfaceAt(x, z),
  heightAt: () => PAVED,
});

// a kit's layout with a site cleared in it (rect { x0, x1, z0, z1 }): all that stands on it or may reach over its edge is
// taken away, but the ground -> a new layout, or the same one if there's no site
const REACH = 2.6;   // m: how far a tree's or a canopy's row is from its edge at most
const GROUND = /tile|road|^_/;
export const layClear = (layout, rect) => (rect ? layout.filter((r) => GROUND.test(r.part) || !inRect(rect, r.x, r.z, REACH)) : layout);
