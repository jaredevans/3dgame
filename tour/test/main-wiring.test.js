// Wiring in main.js that no unit test reaches otherwise (it's a page module, not importable in Node).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../main.js', import.meta.url), 'utf8');

// the frame ticks each place with the THREE.Clock's elapsed time: its walkers walk and its figures' mixers run on it.
// A local of the same name in the frame (as the stall clock's frame time once was) hands them undefined, and they stop
// (NaN) without a word
test('main.js has one `clock`, the THREE.Clock the places are ticked with', () => {
  const decls = src.match(/\b(?:const|let|var)\s+clock\b/g) ?? [];
  assert.equal(decls.length, 1, `declared ${decls.length} times`);
  assert.match(src, /const clock = new THREE\.Clock\(\)/);
  assert.match(src, /p\.tick\(clock\.elapsedTime\)/);
});

// the guard brakes for a red signal or cattle on the line: the reactions' stopping distance reaches the train's brake
// (stepTrain's brakeKey), not just the HUD, or the train runs through them
test("main.js brakes the train when the guard must (mustBrake into stepTrain's brake)", () => {
  assert.match(src, /import \{[^}]*\bmustBrake\b[^}]*\} from '\.\/react\.js'/);
  const guard = src.match(/const (\w+) = [^;\n]*mustBrake\(/);
  assert.ok(guard, 'no guard brake worked out with mustBrake(');
  assert.match(src, new RegExp(`brakeKey: [^,]*\\b${guard[1]}\\b`), `the guard brake (${guard[1]}) is not in stepTrain's brakeKey`);
});

// boarding a train its leg's extras (suburbs, event actors) aren't in for leaves them out, so they're never built as
// you drive
test('board() leaves out the leg\'s extras', () => {
  const board = src.match(/function board\(w\) \{[\s\S]*?\n {2}\}/);
  assert.ok(board, 'no board()');
  assert.match(board[0], /\.leaveOutExtras\(\)/);
  assert.doesNotMatch(src, /leaveOutSuburbs/);
});

// the director's view (cameras.js) plans from this run's showpieces (a shot, no actor) and the events with a shot that
// start (an actor's: a showpiece's window opening would cut to it as a short event shot), in the leg's own leg-s and
// left (run.route is turned round on a back run)
test("main.js tells the director this run's showpieces and events, on the leg's route", () => {
  assert.match(src, /viewCtx\.showpieces = defs\.filter\(\(e\) => e\.shot && !e\.actor\)/);
  assert.match(src, /if \(e\?\.shot && e\.actor\) viewCtx\.started\.push\(e\)/);
  assert.match(src, /viewCtx\.route = routes\[run\.leg\]/);
  assert.match(src, /views\.update\(dt, train\.model, viewContext\(dt\)\)/);
  assert.match(src, /'Digit3'\) views\.set\('director'\)/);
  assert.match(src, /'Digit4' && state\.mode !== 'ride'\) views\.set\('nose'\)/);
});

// riding, the views are the seat, the chase and the director (owner's ruling R23): V cycles those three, 4 (the nose)
// does nothing; driving, V cycles all four as before
test('main.js: on a ride V cycles the seat, chase and director only, and 4 gives no nose; a train keeps all four', () => {
  assert.match(src, /const RIDE_VIEWS = \['cab', 'drone', 'director'\];/);
  const v = src.match(/if \(e\.code === 'KeyV'\) \{[\s\S]*?\n {4}\}/);
  assert.ok(v, 'no V handler');
  assert.match(v[0], /if \(state\.mode === 'ride'\) views\.set\(RIDE_VIEWS\[\(RIDE_VIEWS\.indexOf\(views\.mode\) \+ 1\) % RIDE_VIEWS\.length\]\);/);
  assert.match(v[0], /else views\.cycle\(\);/);
  // (and the cycle itself is unchanged for trains: cameras.js's four)
  const cams = readFileSync(new URL('../cameras.js', import.meta.url), 'utf8');
  assert.match(cams, /const MODES = \['cab', 'nose', 'drone', 'director'\];/);
  // the director never looks steeply down on a train or ride from close by (owner, 2026-11-22): a wide shot is stood
  // out and brought down (director.test.js steepOver), but for the balloon's; and a moving shot past a route's end goes
  // on along its heading rather than standing over the vehicle at its pad
  assert.match(cams, /unsteep\(shot, ctx, sign, at, lateral \* f\);/);
  assert.match(cams, /function unsteep\(shot, ctx, sign, at, lateral\) \{\n\s*if \(ctx\.overhead\) return;/);
  assert.match(cams, /const on = Math\.min\(route\.length, Math\.max\(0, s\)\), past = s - on;/);
  // in a tunnel the director's view rides the train's nose, its planner going on, and puts its shot on afresh after
  assert.match(cams, /const \{ shot, cut \} = director\.step\(ctx\);\n[\s\S]{0,200}if \(tunnelAt\(ctx\.tunnels, ctx\.legS\)\) \{[\s\S]{0,160}shotCam\.fresh = true;\n\s*noseView\(dt, train\);/);
});

// auto mode (Z by train, X by ride) presses what a player would: its throttle steps join yours, its brake is
// stepTrain's brake key (with the guard's, so the guard still stops it), and on foot its keys are what the walker steps with
test('main.js: Z and X toggle the auto tours, whose throttle, brake and walking keys go through the player\'s inputs', () => {
  assert.match(src, /import \{[^}]*\btourKey\b[^}]*\} from '\.\/autopilot\.js'/);
  assert.match(src, /if \(e\.code === 'KeyZ' \|\| e\.code === 'KeyX'\) \{\n\s*const next = tourKey\(e\.code, \{ mode: state\.mode, tour: auto\.on \? auto\.tour : null, afterRide: autoAfterRide \}\);/);
  assert.match(src, /if \(auto\.on && TAKE_OVER\[state\.mode\]\.has\(e\.code\)\) stopAuto\(\)/);
  assert.match(src, /brakeKey: keys\.has\('Space'\) \|\| \(auto\.on && auto\.out\.brake\) \|\| arr\.hold \|\| guard/);
  assert.match(src, /if \(auto\.on\) throttleSteps \+= auto\.out\.throttleSteps/);
  assert.match(src, /player\.update\(dt, auto\.on \? auto\.keys : footInput\(\), walkWorld\(\)\)/);
  // E and H are the same for both: auto gets out, boards and sounds the horn through them
  assert.match(src, /if \(e\.code === 'KeyE'\) \{ pressE\(\); return; \}/);
  assert.match(src, /if \(e\.code === 'KeyH'\) pressH\(\)/);
  const step = src.match(/function autoStep\(dt\) \{[\s\S]*?\n {2}\}/);
  assert.ok(step, 'no autoStep()');
  assert.match(step[0], /pressE\(\)/);
  assert.match(step[0], /pressH\(\)/);
  assert.doesNotMatch(step[0], /\bgetOut\(\)|\bboard\(/, 'auto gets out and boards only as E does');
  // it gets out only at the run's destination (just after boarding, stopHere() is the platform it's leaving), and
  // boards only the onward train
  assert.match(step[0], /stopHere\(\) === run\.to/);
  assert.match(step[0], /departureFor\(state\.place\)\.leg/);
  // it draws up where the guard wants it stopped (a red signal, cattle), rather than creeping on each time he lets go
  assert.match(step[0], /auto\.to\.stopS = autoMark\(run\.stopS, drive\.s, evOut\?\.brakeTo\)/);
  assert.match(step[0], /autoThrottle\(drive, auto\.to, auto\.out\)/);
  // its search for the way runs on a slicer of its own, ticked each frame
  assert.match(src, /autoSlicer\.tick\(AUTO_SLICE\)/);
  // both tours watch from the director's view only (owner, 2026-11-22): no cycling through the views
  assert.match(src, /function autoView\(\) \{\n\s*if \(views\.mode !== 'director'\) views\.set\('director'\);/);
  assert.doesNotMatch(src, /auto\.cycle|makeViewCycle/);
  // the ride tour: on foot it goes to the place's ride, and takes it only within reach and once it's ready
  assert.match(step[0], /if \(auto\.tour === 'rides'\) \{ autoRideStep\(dt, k\); return; \}/);
  const ride = src.match(/function autoRideStep\(dt, k\) \{[\s\S]*?\n {2}\}/);
  assert.ok(ride, 'no autoRideStep()');
  assert.match(ride[0], /if \(nearRide\(player\.state, ride, RIDE_REACH\)\) \{\n\s*if \(!rideReady\(leg\)\) return;[\s\S]*takeRide\(leg\);[\s\S]*autoView\(\);/);
  assert.match(ride[0], /autoPlanTo\(ride\.board, \{ reach: AUTO_RIDE_REACH \}\)/);
  assert.doesNotMatch(ride[0], /\bboard\(|pressE\(\)/, 'the ride tour never boards a train');
});

// teleport (T): the list opens only when T may work (canTeleport), its numbers are taken before the views' 1-4, and
// nothing else answers a key while you fizz; meanwhile auto mode waits, the train is braked, you stand still, and both
// where you are and where you're going are wanted until you're moved there
test('main.js: T teleports, and the frame holds everything else still meanwhile', () => {
  assert.match(src, /import \{[^}]*\bmakeTeleport\b[^}]*\bcanTeleport\b[^}]*\} from '\.\/teleport\.js'/);
  assert.match(src, /e\.code === 'KeyT'\) \{ if \(tpListOpen\) closeTeleportList\(\); else if \(tp\.active\) tp\.cancel\(\); else if \(tpCan\(\)\) openTeleportList\(\);/);
  assert.match(src, /e\.code === 'Escape'\) \{[^}]*tp\.cancel\(\);/);
  // Esc with the map open closes only the map (a second Esc cancels the teleport)
  assert.match(src, /e\.code === 'Escape'\) \{ if \(mapView\.open\) return void mapView\.close\(\); closeTeleportList\(\); tp\.cancel\(\);/);
  const digits = src.indexOf("pickTeleport(+e.code.slice(5))"), views = src.indexOf("'Digit1') views.set('cab')");
  assert.ok(digits > 0 && views > digits, 'the list\'s numbers come before the views\'');
  assert.match(src, /if \(tp\.active\) return;/);
  assert.match(src, /if \(tp\.active\) teleportStep\(dt\);[^\n]*\n\s*else if \(auto\.on\) autoStep\(dt\);/);
  assert.match(src, /brakeKey: [^}]*\|\| tp\.active,/);
  assert.match(src, /state\.mode === 'foot' && tp\.active\) player\.update\(dt, STILL_KEYS, walkWorld\(\)\)/);
  // till you're moved, all that was wanted where you stood (worked out once, at the pick) and where you're going
  assert.match(src, /if \(tp\.active && !tp\.swapped\) for \(const id of tpKeep\) set\.add\(id\)/);
  assert.match(src, /tpKeep = new Set\(\[\.\.\.wanted\(here\), \.\.\.wanted\(\{ place: c\.id \}\)\]\)/);
  // you're moved as journey.teleport says, and its trains put at their stations
  const swap = src.match(/function teleportSwap\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(swap, 'no teleportSwap()');
  assert.match(swap[0], /journey\.teleport\(state, tp\.to\)/);
  assert.match(swap[0], /fleet\.wait\(w\.leg, w\.dir\)/);
  assert.match(swap[0], /turnPending\(\)/);
});

// the figure's teleport cut (player.js) and the cabs' shells are clipped planes: local clipping is on from the renderer's
// making, not left to the cabs' fitting having run first
test('main.js turns on local clipping where it makes the renderer', () => {
  assert.match(src, /const renderer = new THREE\.WebGLRenderer\([^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*renderer\.localClippingEnabled = true;/);
});

// a ride (Phase 4): E on foot takes it only from beside where it waits (nearRide) once it's ready (readyToRide), and
// never ahead of a train you're beside (auto's E, beside the onward train, boards that); riding, E and the driving keys
// do nothing but the views still answer; the runner's done sets you down (journey.landed)
test('main.js: E takes a ride only near it and ready; riding ignores the driving keys; done lands you', () => {
  assert.match(src, /import \{[^}]*\breadyToRide\b[^}]*\} from '\.\/streaming\.js'/);
  assert.match(src, /import \{[^}]*\bnearRide\b[^}]*\bmakeRideRunner\b[^}]*\} from '\.\/ride-run\.js'/);
  const near = src.match(/const rideNear = \(\) => \{[\s\S]*?\n {2}\};/);
  assert.ok(near, 'no rideNear()');
  assert.match(near[0], /nearRide\(player\.state, \w+, RIDE_REACH\)/);
  assert.match(src, /import \{[^}]*\bRIDE_REACH\b[^}]*\} from '\.\/ride-run\.js'/);   // (6 m: ride-run.test.js)
  const press = src.match(/function pressE\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(press, 'no pressE()');
  assert.match(press[0], /const w = boardable\(\);/);
  assert.match(press[0], /else if \(!w && !auto\.on\) \{ const r = rideNear\(\); if \(r && rideReady\(r\.leg\)\) takeRide\(r\.leg\); \}/);
  assert.match(src, /const rideReady = \(leg\) => readyToRide\(leg, /);
  const take = src.match(/function takeRide\(leg\) \{[\s\S]*?\n {2}\}/);
  assert.ok(take, 'no takeRide()');
  assert.match(take[0], /state = journey\.ride\(state, leg\)/);
  assert.match(take[0], /\.leaveOutExtras\(\)/);
  assert.match(take[0], /turnPending\(\)/);
  assert.match(take[0], /player\.exit\(\)/);
  assert.match(take[0], /runner\.start\(/);
  // riding: only the views; no throttle, horn or E
  assert.match(src, /if \(state\.mode !== 'drive' && state\.mode !== 'ride'\) return;/);
  assert.match(src, /if \(state\.mode === 'drive'\) \{\n\s*if \(e\.code === 'KeyW' \|\| e\.code === 'ArrowUp'\) throttleSteps\+\+;/);
  assert.match(src, /ride: new Set\(\),/);
  // Z mid-ride waits for the landing; T doesn't work mid-ride
  assert.match(src, /autoAfterRide = next\.afterRide;/);   // (Z mid-ride: autopilot.test.js tourKey)
  assert.match(src, /const tpCan = \(\) => !controls && state\.mode !== 'ride' && canTeleport\(/);
  // the frame: the runner, then landing when it's done
  assert.match(src, /ridden = runner\.update\(dt, rideEnv\);/);
  assert.match(src, /if \(ridden\.done\) stepOff\(\);/);
  const land = src.match(/function stepOff\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(land, 'no stepOff()');
  assert.match(land[0], /journey\.landed\(state\)/);
  assert.match(land[0], /fleet\.wait\(w\.leg, w\.dir\)/);
  assert.match(land[0], /player\.enter\(/);
  assert.match(land[0], /runner\.stop\(\)/);
  assert.match(land[0], /if \(autoAfterRide\) \{ autoAfterRide = false; startAuto\('train'\); \}/);
  // nothing lands, nor is freed, on a ride's moving frames; the ride's kit stays wanted while riding (where.ride)
  assert.match(src, /mayLand = state\.mode === 'ride' \? false : /);
  assert.match(src, /if \(\(state\.mode === 'foot' \|\| \(state\.mode === 'drive' && Math\.abs\(drive\.v\) < 0\.05\)\)/);
  assert.match(src, /where\.ride = true/);
  assert.match(src, /views\.update\(dt, runner\.train, rideViewContext\(dt\)\)/);
  // the prompts by a ride: ready, or still being built
  assert.match(src, /if \(r\) prompt = rideReady\(r\.leg\) \? `Take the \$\{r\.name\} to \$\{PLACES\[r\.to\]\.name\} \(E\)` : `Getting the \$\{r\.name\} ready…`;/);
  // the vehicle you stepped off, let go of or wanted again where it waits, is put back on its own pad
  assert.match(src, /if \(kit\) parkVehicle\(kit, rideFor\(rideKeep\.leg\), 0\);/);
  // every ride's path worked out behind the loading screen, before the first places are asked for
  const warmAt = src.indexOf('for (const leg of RIDE_LEGS) rideFor(leg)'), firstWant = src.indexOf('await streamer.want(wanted({ place: state.place }))');
  assert.ok(warmAt > 0 && warmAt < firstWant, 'the rides are worked out before the first want');
});

// Ruling R10: riding a leg, its `always` actors are told it's a ride (their frame's `ride` flag), so the signal's work
// train, a train event, doesn't run for the ride as it would for a train at the ride's leg-s
test('main.js tells the leg\'s actors a ride\'s frame from a train\'s; the signal keeps its work train for trains', () => {
  const frame = src.match(/function actorFrame\(leg, id, on, dt\) \{[\s\S]*?\n {2}\}/);
  assert.ok(frame, 'no actorFrame()');
  const [rideBranch, trainBranch] = frame[0].split(/\n {4}return \{\n {6}legS: mine/);
  assert.match(rideBranch, /state\.mode === 'ride' && state\.leg === leg/);
  assert.match(rideBranch, /\bride: true\b/);
  assert.doesNotMatch(trainBranch, /\bride: true\b/);
  const climb = readFileSync(new URL('../actors/climb.js', import.meta.url), 'utf8');
  assert.match(climb, /import \{[^}]*\bworkTrainRuns\b[^}]*\} from '\.\/paths\.js'/);
  assert.match(climb, /if \(!workTrainRuns\(f\)\) \{ workS = WORK\.at; work\.group\.visible = false; return; \}/);
});

// the rides' vehicles are solid on foot (walk-world.js vehicles): every built ride's but the one you're on, its
// footprint where its holder stands now (waiting, or landed and kept); the walk world gets them each time it's made
test('main.js gives the walk world the rides\' standing vehicles', () => {
  assert.match(src, /import \{[^}]*\bsolidVehicles\b[^}]*\} from '\.\/walk-world\.js'/);
  const fn = src.match(/function rideVehicles\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(fn, 'no rideVehicles()');
  assert.match(fn[0], /for \(let k = 0; k < RIDE_IDS\.length; k\+\+\)/);
  assert.match(fn[0], /if \(!kit \|\| kit === runner\.kit\) continue;/);
  assert.match(fn[0], /foot: vehicleFoot\(kit\.vehicle\), holder: kit\.vehicle\.holder/);
  assert.match(fn[0], /return solidVehicles\(rideStanding, player\.state\.x, player\.state\.z, BODY, rideSolid\);/);
  assert.match(src, /const walkWorld = \(\) => makeWalkWorld\(\{[\s\S]*?vehicles: rideVehicles\(\),\n {2}\}\);/);
});

// riding, the far place's trains are put at their platforms out of view (rides.js placeFarTrains, this frame's camera,
// after the views have moved it), and as you land if they never were
test('main.js puts the far place\'s trains at their platforms on a frame neither is in view, after the views move', () => {
  assert.match(src, /import \{[^}]*\bplaceFarTrains\b[^}]*\} from '\.\/rides\.js'/);
  const views = src.indexOf("else if (state.mode === 'ride') views.update(dt, runner.train, rideViewContext(dt));");
  const place = src.indexOf("if (state.mode === 'ride' && !rideLeg.placed && placeFarTrains(ridden.legS, routes[state.leg].length, farTrainsSeen))");
  assert.ok(views > 0 && place > views, 'the trains are placed before the camera has moved this frame');
  assert.doesNotMatch(src, /ridden\.legS > routes\[state\.leg\]\.length \/ 2/);
  assert.match(src, /farView\.frustum\.setFromProjectionMatrix\(farView\.m\)/);
});

// a hidden tab has no frames, but WebAudio plays on: the ride's engine (and any sound) is suspended while it's hidden
test('main.js quiets the sound while the tab is hidden', () => {
  assert.match(src, /import \{[^}]*\bhideSound\b[^}]*\} from '\.\/audio\.js'/);
  assert.match(src, /document\.addEventListener\('visibilitychange', \(\) => \{[^\n]*hideSound\(document\.hidden\)/);
});

// the ride loop makes nothing new each frame: an always actor's ride frame is its own, kept and filled
test('main.js keeps each always actor\'s ride frame, not a new one a frame', () => {
  const frame = src.match(/function actorFrame\(leg, id, on, dt\) \{[\s\S]*?\n {2}\}/);
  const [rideBranch] = frame[0].split(/\n {4}return \{\n {6}legS: mine/);
  assert.match(rideBranch, /let f = rideFrames\.get\(id\);/);
  assert.match(rideBranch, /return f;/);
  assert.equal((rideBranch.match(/\{ front:/g) ?? []).length, 1, 'its train made more than once');
  assert.match(src, /rideLeg\.on = rideLeg\.track\.step\(rideLegAt\);/);
});

// the other Tokyo (tokyo/): nothing of its world is loaded before its door is opened, so the tour starts no slower; while
// you're there the tour stands still; and auto mode never opens the door
test("main.js: Tokyo's world is imported only as its door opens, and the tour stands still meanwhile", () => {
  assert.doesNotMatch(src, /^import[^;]*tokyo\/index\.js/m);
  assert.match(src, /import\('\.\/tokyo\/index\.js'\)/);
  const step = src.match(/function frameStep\(dt\) \{[\s\S]*?if \(tp\.active\) teleportStep/);
  assert.ok(step, 'no frameStep()');
  assert.match(step[0], /if \(away\(\)\) return void tokyoFrame\(dt\);/);
  const near = src.match(/const atTheDoor = \(\) => [^;]*;/);
  assert.ok(near, 'no atTheDoor');
  assert.match(near[0], /!auto\.on/);
  assert.match(src, /if \(!away\(\)\) hideSound\(document\.hidden\)/);
});

test("main.js: the City's door has the sign over it; the way home in Tokyo has none", () => {
  const door = src.match(/function cityDoor\(place\) \{[\s\S]*?\n  \}/);
  assert.ok(door, 'no cityDoor()');
  assert.match(door[0], /buildSign\(THREE, been \? SIGN\.after : SIGN\.before\)/);
  // it changes behind the closed veil as you come home; and a door that wouldn't open changes nothing
  const home = src.match(/onHome\(\) \{[\s\S]*?\n    \},/), fail = src.match(/onFail\(err\) \{[\s\S]*?\n    \},/);
  assert.match(home[0], /been = true;[^\n]*\n\s*doorSign\?\.userData\.write\(SIGN\.after\)/);
  assert.doesNotMatch(fail[0], /been|SIGN/);
  // "The door won't open", from a try before, isn't shown when you come home
  assert.match(src.match(/onAway\(world\) \{[\s\S]*?\n    \},/)[0], /toastLeft = 0;/);
  assert.doesNotMatch(readFileSync(new URL('../tokyo/index.js', import.meta.url), 'utf8'), /buildSign/);
});

test('main.js: what the City\'s door reads is there before any place is built', () => {
  const at = src.indexOf('let been = finished(() => localStorage), doorSign = null;'), built = src.indexOf("if (id === 'city') place.group.add(cityDoor(place));");
  assert.ok(at > 0 && built > 0 && at < built);
});

test("while Tokyo loads, the black says so: the page isn't stuck", () => {
  assert.match(src, /trip\.step\(dt\);\n\s*document\.body\.classList\.toggle\('opening', trip\.phase === 'loading'[^;]*\);/);
  const html = readFileSync(new URL('../../tour.html', import.meta.url), 'utf8');
  assert.match(html, /<div id="veil"><p>The door is opening…<\/p><\/div>/);
  assert.match(html, /body\.opening #veil p \{/);
});

test("Tokyo: a load given up on builds nothing, and a stalled one's imports are forgotten", () => {
  const index = readFileSync(new URL('../tokyo/index.js', import.meta.url), 'utf8');
  assert.match(index, /await fetchPlace\(def, \{ onProgress: job\.alive \}\);\n\s*if \(job\.off\) throw[^\n]*\n\s*job\.building\(\);/);
  assert.match(src, /onFail\(err\) \{\n\s*if \(err\.stalled \|\| err\.timeout\) forgetPending\(\);/);
});

// ---- Tokyo's rooms (tokyo/visits.js, room.js) ----
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('main.js: there, the keys the keypad wants reach Tokyo, and E still goes home', () => {
  const down = src.match(/if \(trip\.phase !== 'home'\) \{[\s\S]*?return;\n    \}/);
  assert.ok(down);
  assert.match(down[0], /trip\.phase === 'away' && tokyo\.key\(e\.code\) === 'home'/);
});
test('while a room loads the black says so too', () => {
  assert.match(src, /toggle\('opening', trip\.phase === 'loading' \|\| \(away\(\) && tokyo\.opening\)\)/);
});
// (make: room.js's own, a prop built, itself given only so long)
test('Tokyo: nothing that could hang is waited on for ever once it has begun to build, nor in its rooms', () => {
  for (const f of ['tokyo/index.js', 'tokyo/room.js']) {
    const s = read(f), after = s.slice(s.indexOf('job.building();'));
    assert.ok(s.includes('job.building();'), f);
    for (const m of after.matchAll(/await ([^;]*);/g)) assert.match(m[1], /^withTimeout\(|^make\(|^buildRoom\(/, `${f}: await ${m[1].slice(0, 70)}`);
  }
  assert.match(src, /if \(err\.stalled \|\| err\.timeout\) forgetPending\(\);/);
});
test('Tokyo: a room that fails says so where it can be seen, and the one figure is moved, not made again', () => {
  const index = read('tokyo/index.js');
  assert.match(index, /onFail\(err\) \{[\s\S]*?words\.say\("It won't open\."\)/);
  assert.equal(index.match(/makePlayer\(/g).length, 1);
  assert.doesNotMatch(read('tokyo/room.js'), /makePlayer/);
});
test("the keypad's buttons aren't taken for the tour's own keys", () => {
  const html = read('../tour.html'), pad = html.match(/<div id="keypad">[\s\S]*?<\/div>/);
  assert.ok(pad); assert.doesNotMatch(pad[0], /<kbd/);
  for (const d of '0123456789') assert.ok(pad[0].includes(`<button data-key="${d}">`), d);
  assert.match(html, /<div id="say"/); assert.match(html, /<ul id="items"/);
});
test("K hides the tour's own panels only in the tour", () => {
  assert.match(read('hud-toggle.js'), /KeyK' && !e\.repeat && !\['away', 'opening'\]\.some\(\(c\) => doc\.body\.classList\.contains\(c\)\)/);
});
test("Tokyo: what was said in one place isn't still up in the next", () => {
  const index = read('tokyo/index.js');
  for (const f of ['onIn', 'onOut']) assert.match(index.match(new RegExp(`${f}\\([^)]*\\) \\{[\\s\\S]*?\\n?    \\},`))[0], /words\.hush\(\)/, f);
});
test('Tokyo: each room gets an entrance in the street, lit with the rest', () => {
  assert.match(read('tokyo/index.js'), /Object\.values\(ROOMS\)\.map\(\(\{ door, sign \}\) => \{[\s\S]*?entrance\(THREE, sign\)/);
});
test("starting at the City's door is this machine's own setting: off unless tour/local.js asks, and never on the published site", () => {
  assert.match(read('config.js'), /export const START_AT_DOOR = local\.startAtDoor === true;/);
  assert.match(src, /let toTheDoor = START_AT_DOOR;/);
  assert.match(src.match(/function startAtDoor\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '', /toTheDoor = false;[\s\S]*getOut\(\);[\s\S]*player\.enter\(/);
  assert.doesNotMatch(readFileSync(new URL('../../.github/workflows/pages.yml', import.meta.url), 'utf8'), /startAtDoor/);
});
test("?android puts you by the android, for trying the ending: only where the tour starts at the City's door", () => {
  assert.match(src, /let toTheAndroid = START_AT_DOOR && startByAndroid\(location\.href, \(\) => localStorage\);/);
  assert.match(src.match(/function startAtDoor\(\) \{[\s\S]*?\n  \}/)[0], /player\.enter\([^\n]*\n    if \(toTheAndroid\) openDoor\(\);/);
  assert.match(src, /tokyo\.enter\(toTheAndroid \? 1e3 : 0\);\s*if \(toTheAndroid\) \{ toTheAndroid = false; tokyo\.toAndroid\(\); \}/);
  assert.match(read('tokyo/index.js'), /toAndroid\(\) \{ beside = visits\.start\('lab'\); \}/);
});
test('in a room you are not drawn while the camera is as good as in your head; and you are again in the street', () => {
  assert.match(read('player.js'), /if \(world\.view\) figure\.visible = !overYou\(camPos, target\);/);
  assert.match(read('player.js').match(/enter\(x, z, yaw, y[\s\S]*?\n    \},/)[0], /figure\.visible = true;/);
});
test('Tokyo: every light at its doors and lockers comes on with the rest, not before (glow.js can hold back only what glows)', () => {
  const s = read('tokyo/joinery.js');
  for (const m of s.matchAll(/MeshBasicMaterial\(\{([^}]*)\}/g)) assert.match(m[1], /transparent: true|color: '#0\d0\d0\d'/, m[1]);
});
// ---- how Tokyo ends (tokyo/ending.js, company.js) ----
test('Tokyo: there is no way home but by the roof, and only when its door is lit', () => {
  const index = read('tokyo/index.js');
  assert.doesNotMatch(index, /nearHome|Temporary/);
  assert.match(index, /story\.do\('home'\);\s*return 'home';/);
  assert.match(index.match(/const thing = [\s\S]*?;\n/)[0], /ending \|\| visits\.busy \? null/);
});
test('Tokyo: while the android leads, no key of yours moves you, and an ending that breaks leaves you able to go on', () => {
  const index = read('tokyo/index.js');
  assert.match(index, /if \(ending \|\| visits\.busy\) input = led \? \{ \.\.\.STILL, at: led \} : STILL;/);
  // in a room you stay in it: taken out of it, its trip would go on, and no door would open again
  assert.match(index, /catch \(err\) \{ console\.error\(err\); if \(room\) \{ over\(\); android\.reset\(\); \} else tokyo\.enter\(1e3\); \}/);
  assert.match(index, /const over = \(\) => \{ ending = led = shot = null; company\.busy = false; settle\(\); \};/);
  assert.match(read('player.js'), /const next = at \? [^\n]*: stepWalker\(state, steer, dt, world\);/);
});
test('Tokyo: neither the android nor the helicopter is put back in its place while the ending is moving it', () => {
  const room = read('tokyo/room.js');
  assert.match(room, /if \(!company\.busy && !company\.heli\.out\) company\.heli\.rest\(scene\)/);
  assert.match(room, /if \(!company\.busy\) company\.android\.rest\(/);
  assert.equal(room.match(/\.rest\(/g).length, 2);
});
test('Tokyo: one android and one helicopter, moved between its places; without its clips the android glides', () => {
  assert.equal(read('tokyo/index.js').match(/makeCompany\(/g).length, 1);
  assert.match(read('tokyo/room.js'), /filter\(\(p\) => !p\.own\)/);
  assert.match(read('tokyo/company.js'), /animate\(figure, \{ clips: CLIPS \}\)\.catch\(\(\) => null\)/);
});
test("the android stays behind in Tokyo (owner, 2026-12-27): only the sign over the City's door remembers", () => {
  assert.match(src, /let been = finished\(\(\) => localStorage\)/);
  assert.doesNotMatch(src, /friend/);
});
test("what the android says is shown as subtitles, apart from what you find", () => {
  assert.match(read('tokyo/words.js'), /say\(text, spoken = false\) \{[^\n]*classList\.toggle\('spoken', spoken\)/);
  assert.match(read('tokyo/index.js'), /say: \(text\) => words\.say\(text, true\)/);
  assert.match(read('../tour.html'), /#say\.spoken \{/);
});
test('main.js: ?fresh is seen to before anything asks whether you have been to Tokyo', () => {
  const at = src.indexOf('startFresh(location.href, () => localStorage, history);');
  assert.ok(at > 0 && at < src.indexOf('let been = finished('));
});

// ---- the geisha's screens in Tokyo (tokyo/guide.js, screens.js) ----
test("Tokyo: her screens stay lit in the dark and in the fog, are waited for only so long, and the world goes on without her picture", () => {
  const screens = read('tokyo/screens.js'), index = read('tokyo/index.js');
  assert.match(screens, /userData\.alwaysLit = true/); assert.match(screens, /fog: false/);
  assert.match(index, /withTimeout\(geishaSheet\(\), \w+, [^)]*\)\.catch\(/);
  assert.match(index, /screenSolid\(x, z, r\)/);
  assert.match(index, /if \(it\.id === 'garage'\) story\.do\('seen'\)/);
});

// ---- the unease in Tokyo (tokyo/unease.js: its own tests say what it does) ----
test('Tokyo: the unease is told how things stand every frame, in the street and in a room, once you have moved', () => {
  const index = read('tokyo/index.js'), frame = index.match(/    frame\(dt, input\) \{[\s\S]*?\n    \},/)[0];
  assert.match(frame, /unease\.frame\(dt, \{ led: !!ending, room: !!room, busy: visits\.busy, away: aboard \|\| onRoof, cut: !!shot, held: holds\(\), arrived: arrived\.done, sky: arrived\.sky, eye \}\)/);
  assert.match(frame, /player\.update\(dt, input, room\.world\);\s*stir\(\);[\s\S]*return;[\s\S]*player\.update\([\s\S]*\bstir\(\);\s*light\(\); draw\(\);/);
});
test('Tokyo: before its lights come on there is none at all, not even the little that shows its walls', () => {
  assert.match(read('tokyo/index.js'), /k = DIM \* arrived\.dim \+ \(1 - DIM\) \* arrived\.sky \* now\.level;/);
  assert.match(read('tokyo/index.js'), /lamp\.distance = aboard \? 22 : 3\.2 \+ 1\.3 \* arrived\.dim;/, 'your own lamp shows you, and not the sign over the crossing');
});
test('Tokyo: the walk signals come on first; once all is lit they go out with the rest, in the dark', () => {
  assert.match(read('tokyo/index.js'), /glow\.signals = arrived\.done \? now\.radius : arrived\.signals;/);
});
test('Tokyo: coming in, all is as it first was; caught, you are put there; the lights and the flight are the unease\'s', () => {
  const index = read('tokyo/index.js'), enter = index.match(/    enter\(at = 0\) \{[\s\S]*?\n    \},/)[0], woken = index.match(/  function wakeUp\(\) \{[\s\S]*?\n  \}/)[0];
  for (const it of ['ending = led = shot = null', 'unease.enter()', 'android.reset()', 'garage.userData.open(0)', 'home.userData.light(0)', 'home.userData.fit(false)']) assert.ok(enter.includes(it), it);
  assert.match(woken, /player\.enter\(x, z, yaw, world\.heightAt\(x, z\), pitch\); settle\(\);/);
  assert.match(index, /makeUnease\(\{ player, ghosts, prints, sound: stepSound, blacken: veils\(\), wakeUp, free, start: TOKYO\.arrive \}\)/);
  assert.match(index, /unease\.light\(arrived\.radius\);\s*glow\.radius = now\.radius; glow\.centre\.x = now\.x; glow\.centre\.z = now\.z;/);
  assert.match(index, /fly: unease\.fly/);
  assert.match(index, /veil: veils\(\)/);
  assert.match(index.match(/onOut\(id\) \{[\s\S]*?\n    \},/)[0], /unease\.out\(at, yaw, !!ending\)/);
});
test("Tokyo: a door's solid part is gone while it's looked at from inside its wall", () => {
  assert.match(read('tokyo/joinery.js').match(/export function entrance[\s\S]*?\n\}/)[0], /g\.userData\.solid = solid;/);
  assert.match(read('tokyo/index.js'), /function draw\(\) \{[\s\S]*?ways\.forEach\(\(e, i\) => \{ e\.userData\.solid\.visible = before\(doors\[i\], camera\.position\); \}\);[\s\S]*?renderer\.render\(scene, camera\);\n  \}/);
});
test('Tokyo: the android sits on the floor and against the wall, whatever its pose: held there every frame', () => {
  const c = read('tokyo/company.js');
  for (const k of ['sit', 'fade', 'fall']) assert.match(c.match(new RegExp(`\\n    ${k}\\(k[^\\n]*\\{[\\s\\S]*?\\n    \\},`))[0], /settle\(/, k);
  assert.match(c, /fade\(k\) \{[^}]*rim\(guttering\(k\)\);/); assert.match(c.match(/\n    rest\([\s\S]*?\n    \},/)[0], /rim\(1\);/, 'lit again on another trip');
  assert.match(read('tokyo/index.js'), /sit: android\.sit, fade: android\.fade, fall: android\.fall/);
});
test('Tokyo: each of her screens is drawn as often as guide.js says, by what it last showed', () => {
  const s = read('tokyo/screens.js');
  assert.match(s, /it\.due \+= dt \* paintRate\(\{ near, d: b\.d, time: it\.time \}\);/);
  assert.match(s, /const pose = it\.pose\([^;]*\);\s*it\.time = pose\.time;\s*if \(draw\(it\.map\.image\.data, pose\)\)/);
});
test('Tokyo: E holds the staff list up to be read; E, Esc or walking away puts it down', () => {
  const index = read('tokyo/index.js'), words = read('tokyo/words.js'), html = read('../tour.html');
  assert.match(html, /<div id="sheet"/); assert.match(html, /#sheet\.on \{ display: block; \}/);
  assert.match(words, /STAFF\.map\(/); assert.match(read('tokyo/room.js'), /staffBoard\(THREE, room\.list, STAFF\)/);
  assert.match(index, /t\.do === 'list'\) \{ use\('list'\); words\.open\('list'\); \}/);
  assert.match(index, /if \(words\.up && thing\(\)\?\.do !== words\.up\) words\.close\(\);/);
  assert.match(index, /if \(code === 'KeyE'\) \{ if \(words\.up\) \{ words\.close\(\); return null; \} return pressE\(\); \}/);
  assert.match(index, /if \(words\.up === 'list'\) return 'Put it down \(E\)';/);   // (a phone has only that to tap)
  assert.match(words, /if \(key === 'close'\) return void words\.close\(\);/);
});
