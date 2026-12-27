// The other Tokyo (owner, 2026-12-27): Polyfork's Contemporary Tokyo Downtown, as places.js builds a place from. It isn't
// one of world-data.js PLACES: no railway comes here. Pure data, no imports.

// its people, the kit's own: kept out of its merged meshes, and never solid (ghosts.js)
export const PEOPLE = ['office-worker-light-suit', 'teen-in-streetwear', 'tourist-with-backpack', 'elderly-woman-with-umbrella',
  'food-delivery-rider', 'police-officer', 'station-attendant'];

export const TOKYO = {
  id: 'tokyo', name: 'Tokyo', kit: 'contemporary-tokyo-downtown-da1b75',
  centre: { x: 0, z: 0 }, y: 0, rot: 0, size: [128, 144],
  build: { keep: PEOPLE },
  passable: PEOPLE,
  // the glass tower with a flat roof, not the kit's stepped one: there's to be room on it
  rows: { 'glass-office-tower': { crown: 'flat' } },
  // where you come in: the middle of the crossing, facing the glass tower and looking up (pitch, rad) past yourself at the skyline; the view comes down as you move
  arrive: { x: 4, z: 12, yaw: Math.PI, pitch: 0.42 },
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

// where you may walk: on the kit's paving (its tiles' top, PAVED m up; its own ground lies a metre lower), nowhere else
const PAVED = 0.05;
export const walkable = (place) => ({
  blocked: (x, z, r) => place.blocked(x, z, r),
  inBounds: (x, z) => !!place.kitPlace.surfaceAt(x, z),
  heightAt: () => PAVED,
});
