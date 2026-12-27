// Where Oceanside's sea creatures swim (life/oceanside.js), in the coast kit's own frame (world east is its -x, the sea its
// +z; its waterline about z 26 east of the composed place): each kind's loop (its middle, half-length along the coast and
// across, m/s), where the others keep to it, and how often a whale breaches. Pure data, so the hydroplanes' course
// (actors/hydro-plan.js), which comes round between them and the dock, can be tested against it.
//
// The whales some 145 m out, beyond the race; the dolphins off the dock's and the jetty's east side, some 45 m from
// either; the rays between them and the beach, 15 m out. (All moved out of the race's way when it was brought in to the
// dock, 2026-12-26.)
export const SEA_LIFE = {
  whales: { x: -20, z: 170, a: 70, b: 22, speed: 1.4, breachEvery: 21, lanes: [-18, 0, 20] },
  dolphins: { x: -123, z: 66, a: 30, b: 12, speed: 5, offsets: [[0, 0], [-7, 4], [5, -3], [-3, -6]] },
  rays: { x: -104, z: 41, a: 14, b: 4, speed: 2, offsets: [[0, 0], [5, 3], [-5, 2]] },
};
