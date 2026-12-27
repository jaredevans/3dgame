// HD editions: which of the trains' cars has one, and whether the tour uses them (hd-switch.js, pure).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAIN_SPECS, HD_EDITIONS } from '../trains/specs.js';
import { isAccountCdn, hdOn, hdCarUrl, hdPlaceOn, hdPartUrls, plainGlass, bakeColour, litColours } from '../hd-switch.js';
import { PLACES } from '../world-data.js';
import { KIT_IDS } from '../kit-ids.js';

const ACCOUNT = 'https://polyfork.dev/c/tok123/';
const bases = (first) => [first, './kits/parts/', 'https://polyfork.dev/cdn/'];

test('each kit car with an HD edition names its catalogue asset; the diesel and the Silver Arrow have none', () => {
  assert.deepEqual(HD_EDITIONS, {
    'passenger-carriage': 'passenger-carriage-de9d58',
    'brake-coach': 'brake-coach-f83456',
    'coal-tender': 'coal-tender-0e3647',
    'tank-locomotive': 'tank-steam-locomotive-314bb1',
    'tender-locomotive': 'tender-steam-locomotive-8e2a82',
    'guideway-rail-shuttle': 'guideway-rail-shuttle-3d67d7',
  });
  assert.equal(HD_EDITIONS['mainline-diesel'], undefined);
  assert.equal(TRAIN_SPECS.westFuture.cars, undefined, 'the Silver Arrow is built in code');
  // every car of the HD trains has one: the Highland Climber, the Canyon Express and the Metro Glide are HD throughout
  for (const id of ['oceanMountain', 'mountainWest', 'futureCity']) {
    for (const [key] of TRAIN_SPECS[id].cars) assert.ok(HD_EDITIONS[key], `${TRAIN_SPECS[id].name}: ${key}`);
  }
  // the Seaside Excursion's coaches are; its diesel stays flat
  assert.deepEqual(TRAIN_SPECS.cityOcean.cars.map(([key]) => !!HD_EDITIONS[key]), [false, true, true, true]);
});

test('an account CDN link is told by its /c/<token>/ path', () => {
  assert.equal(isAccountCdn(ACCOUNT), true);
  assert.equal(isAccountCdn('https://polyfork.dev/cdn/'), false, "Polyfork's public CDN");
  assert.equal(isAccountCdn('./kits/parts/'), false);
  assert.equal(isAccountCdn('http://127.0.0.1:8765/kits/parts/'), false);
  assert.equal(isAccountCdn('https://mirror.test/c/'), false, 'no token');
  assert.equal(isAccountCdn(undefined), false);
});

test('HD is on when the first part base is the account CDN, and ?hd=0 turns it off', () => {
  assert.equal(hdOn('', bases(ACCOUNT)), true);
  assert.equal(hdOn('?debug', bases(ACCOUNT)), true);
  assert.equal(hdOn('?debug&hd=1', bases(ACCOUNT)), true);
  assert.equal(hdOn('?hd=0', bases(ACCOUNT)), false);
  assert.equal(hdOn('?debug&hd=0', bases(ACCOUNT)), false);
  assert.equal(hdOn('?hd=off', bases(ACCOUNT)), false);
  // no tour/local.js: the parts folder comes first
  assert.equal(hdOn('', ['./kits/parts/', 'https://polyfork.dev/cdn/']), false);
  // ?cdn= replaces every base with that address
  assert.equal(hdOn('?cdn=https://mirror.test/x', ['https://mirror.test/x/']), false);
  assert.equal(hdOn('', []), false);
});

test("a car's HD module is <account CDN><asset id>-hd.mjs, only while HD is on and only for a car that has one", () => {
  assert.equal(hdCarUrl('passenger-carriage', { on: true, bases: bases(ACCOUNT) }), `${ACCOUNT}passenger-carriage-de9d58-hd.mjs`);
  assert.equal(hdCarUrl('guideway-rail-shuttle', { on: true, bases: bases(ACCOUNT) }), `${ACCOUNT}guideway-rail-shuttle-3d67d7-hd.mjs`);
  assert.equal(hdCarUrl('mainline-diesel', { on: true, bases: bases(ACCOUNT) }), null);
  assert.equal(hdCarUrl('passenger-carriage', { on: false, bases: bases(ACCOUNT) }), null);
  // on, but the first base isn't the account's (it is never built from another base)
  assert.equal(hdCarUrl('passenger-carriage', { on: true, bases: bases('./kits/parts/') }), null);
});

test("an animal's zones are its colour knobs' defaults, for the zones its -params.json says what they're made of", async () => {
  const { animalDress } = await import('../hd-switch.js');
  const params = {
    coat: { type: 'color', default: '#b88a53' }, hoof: { type: 'color', default: '#493321' },
    eye: { type: 'color', default: '#211b12' }, withers: { type: 'range', default: 1.2 },
  };
  const materials = { coat: { kind: 'fur', finish: 'short' }, hoof: { kind: 'keratin', finish: 'natural' } };
  assert.deepEqual(animalDress({ params, materials }), {
    zones: { coat: '#b88a53', hoof: '#493321' }, materials,
  }, 'eye has no material named: left out');
  // none named (the wild horse): guessed from the knobs, if a guesser is given
  const guess = (p) => Object.fromEntries(Object.keys(p).filter((k) => p[k].type === 'color').map((k) => [k, { kind: 'fur', guessed: true }]));
  assert.deepEqual(animalDress({ params }, guess).zones, { coat: '#b88a53', hoof: '#493321', eye: '#211b12' });
  assert.equal(animalDress({ params }), null, 'nothing to dress it with');
  assert.equal(animalDress(null), null);
  assert.equal(animalDress({ params: { withers: { type: 'range' } }, materials: {} }), null);
});

test("the HD materials' environment follows the daylight: full by day, dim at night and in a tunnel", async () => {
  const { envLevel } = await import('../hd-switch.js');
  const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${b} ± ${tol}, got ${a}`);
  // stage()'s hemisphere light (its strength and its sky colour, linear): by day 0.92 white, at night 0.7 deep blue
  near(envLevel(0.92, { r: 1, g: 1, b: 1 }), 1, 0.001, 'day');
  const night = envLevel(0.7, { r: 0.0865, g: 0.1274, b: 0.3419 });
  assert.ok(night > 0.05 && night < 0.15, `night ${night}`);
  near(envLevel(0.92 * 0.15, { r: 1, g: 1, b: 1 }), 0.15, 0.001, 'dimmed 85% in a tunnel');
  assert.equal(envLevel(0, { r: 1, g: 1, b: 1 }), 0);
  assert.ok(envLevel(5, { r: 1, g: 1, b: 1 }) <= 1.2, 'never far over day');
  assert.equal(envLevel(0.9123, { r: 1, g: 1, b: 1 }), 0.99, 'in steps of 1%: written only as it changes');
});

// the materials engine makes each kind of surface's maps on first use (a coat's fur takes ~75 ms): the HD animals' are
// made at boot, behind the loading screen, so no actor's build stalls a frame on them. That needs every animal the
// actors load named here
test('every animal the actors load is one whose HD maps are made at boot', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { HD_ANIMALS } = await import('../hd-switch.js');
  const loaded = new Set();
  // (the actors along the legs, and the rides' set pieces)
  for (const sub of ['../actors/', '../rides/']) {
    const dir = new URL(sub, import.meta.url);
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.js')) continue;
      for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/loadAnimal\('([^']+)'\)/g)) loaded.add(m[1]);
    }
  }
  assert.ok(loaded.size >= 4, `found ${[...loaded]}`);
  for (const id of loaded) assert.ok(HD_ANIMALS.includes(id), `${id} is not in HD_ANIMALS`);
});

// an HD load from the account CDN that hangs (the host never answers) must not stall a build for ever: it's given up on
// after a while and the flat model is built instead
test('withTimeout settles with the promise, or rejects once the time is up (marked as a timeout)', async () => {
  const { withTimeout } = await import('../hd-switch.js');
  assert.equal(await withTimeout(Promise.resolve(7), 50), 7);
  await assert.rejects(withTimeout(Promise.reject(new Error('404')), 50), /404/);
  const hung = new Promise(() => {});
  const t0 = Date.now();
  await assert.rejects(withTimeout(hung, 30, 'the coach'), (err) => err.timeout === true && /the coach/.test(err.message) && /30 ms/.test(err.message));
  assert.ok(Date.now() - t0 < 1000);
  // a late answer after the time is up changes nothing (no unhandled rejection either)
  let late;
  const slow = new Promise((r, j) => { late = j; });
  await assert.rejects(withTimeout(slow, 10), (err) => err.timeout === true);
  late(new Error('too late'));
  await new Promise((r) => setTimeout(r, 5));
});

test("the account CDN's link is masked in messages", async () => {
  const { maskAccount } = await import('../hd-switch.js');
  assert.equal(maskAccount('https://polyfork.dev/c/abc123/deer-base.glb isn\'t self-hosted'), "<account CDN>/deer-base.glb isn't self-hosted");
  assert.equal(maskAccount('failed: http://10.255.255.1/c/x/a-hd.mjs and https://polyfork.dev/c/y/b.mjs'), 'failed: <account CDN>/a-hd.mjs and <account CDN>/b.mjs');
  assert.equal(maskAccount('./kits/parts/deer-base.glb from https://polyfork.dev/cdn/deer-base.glb'), './kits/parts/deer-base.glb from https://polyfork.dev/cdn/deer-base.glb');
});

// a part's JSON (an animal's or the lighthouse's -params.json) from a host that never answers: given up on, marked as a
// timeout, so firstOf skips that base from then on (a fetch's own abort is no timeout to it); the fetch is aborted
test('jsonWithin: a JSON fetch that hangs is a timeout (and aborted), so firstOf skips its base after', async () => {
  const { jsonWithin } = await import('../hd-switch.js');
  const { firstOf } = await import('../parts.js');
  const signals = [];
  const hung = (url, { signal }) => { signals.push(signal); return new Promise(() => {}); };
  await assert.rejects(jsonWithin('https://slow.example/c/tok/deer-base-params.json', 20, hung),
    (err) => err.timeout === true && !/slow\.example|tok/.test(err.message) && /deer-base-params\.json/.test(err.message));
  assert.equal(signals[0].aborted, true);
  // an answer that isn't ok is a failure naming its status, not a timeout; an ok one is its JSON
  const notFound = async () => ({ ok: false, status: 404, json: async () => ({}) });
  await assert.rejects(jsonWithin('https://x/p.json', 50, notFound), (err) => !err.timeout && /404/.test(err.message));
  assert.deepEqual(await jsonWithin('https://x/p.json', 50, async () => ({ ok: true, json: async () => ({ a: 1 }) })), { a: 1 });
  // through firstOf: the hung base is skipped from then on
  const skip = new Set(), tried = [];
  const fetcher = (url, opts) => { tried.push(url); return url.startsWith('https://hung/') ? hung(url, opts) : Promise.resolve({ ok: true, json: async () => ({ from: url }) }); };
  const load = (url) => jsonWithin(url, 20, fetcher);
  assert.deepEqual(await firstOf(['https://hung/', 'https://ok/'], 'a.json', load, () => {}, { wait: 5, skip }), { from: 'https://ok/a.json' });
  assert.ok(skip.has('https://hung/'));
  await firstOf(['https://hung/', 'https://ok/'], 'b.json', load, () => {}, { wait: 5, skip });
  assert.deepEqual(tried, ['https://hung/a.json', 'https://ok/a.json', 'https://ok/b.json']);
});

test('the City, Oceanside and the Futuristic place are built in HD (owner, 2026-12-26 and 27), unless ?hdplace=none or HD is off', () => {
  for (const id of ['city', 'ocean', 'future']) {
    assert.equal(hdPlaceOn(id, '', true), true, id);
    assert.equal(hdPlaceOn(id, '?hdplace=west', true), true, 'another asked for as well');
    assert.equal(hdPlaceOn(id, '?hdplace=none', true), false);
    assert.equal(hdPlaceOn(id, '', false), false, 'HD off');
  }
});

test('any other place is built in HD only if ?hdplace= names it (or all), and only while HD is on', () => {
  assert.equal(hdPlaceOn('west', '', true), false, 'not asked for');
  assert.equal(hdPlaceOn('west', '?hdplace=west', true), true);
  assert.equal(hdPlaceOn('mountain', '?hdplace=west', true), false);
  assert.equal(hdPlaceOn('mountain', '?debug&hdplace=west,mountain', true), true);
  assert.equal(hdPlaceOn('west', '?hdplace=all', true), true);
  assert.equal(hdPlaceOn('west', '?hdplace=west', false), false, 'HD off');
});

test("an HD place's parts: those its account CDN layout says have an HD edition, by key and by id", () => {
  const parts = { hut: { id: 'hut-1a2b3c', hd: true }, tuft: { id: 'tuft-4d5e6f' }, pier: { id: 'pier-777aaa', hd: true } };
  assert.deepEqual(hdPartUrls(['hut', 'tuft', 'gone'], parts, ACCOUNT), [{ key: 'hut', id: 'hut-1a2b3c', url: `${ACCOUNT}hut-1a2b3c-hd.mjs` }]);
  assert.deepEqual(hdPartUrls(['hut'], undefined, ACCOUNT), []);
});

// Polyfork withdrew the slab apartment block: the CDN serves it no more. The Futuristic place leaves it out wherever its
// kit comes from, and stands the kit's own capsule towers on its two plots, lit after dark
test("the Futuristic place's withdrawn slab blocks are left out, a lit tower on each of their plots", () => {
  const f = PLACES.future;
  assert.ok(f.build.skip.includes('slab-apartment-block'));
  assert.deepEqual(f.extras.map((e) => [e.x, e.z]), [[-40, -30], [-40, -18]]);
  for (const e of f.extras) { assert.ok(KIT_IDS[f.kit][e.key], `${e.key} is not in the kit`); assert.ok(!f.build.skip.includes(e.key)); assert.equal(e.lit, true); }
});

test("an HD place's light-transmitting glass is made plain see-through glass; anything else is left alone", () => {
  const glass = { transmission: 1, opacity: 1, transparent: false, depthWrite: true };
  assert.equal(plainGlass(glass), true);
  assert.equal(glass.transmission, 0, 'no second drawing of the scene');
  assert.ok(glass.transparent && glass.opacity > 0.2 && glass.opacity < 0.5 && !glass.depthWrite);
  const paint = { transmission: 0, opacity: 1, transparent: false };
  assert.equal(plainGlass(paint), false);
  assert.deepEqual(paint, { transmission: 0, opacity: 1, transparent: false });
});

// the kit lights a window or a lamp by finding its faces' vertex colour; an HD part has that colour on its material, its
// vertices white (so none of Oceanside's lit, in HD, 2026-12-26)
test("an HD zone's colour is baked onto its vertices, over whatever shading they carry", () => {
  const pane = { r: 0.7, g: 0.75, b: 0.72 }, near = (a, b) => a.length === b.length && [...a].every((v, i) => Math.abs(v - b[i]) < 1e-6);
  assert.ok(near(bakeColour(null, 3, 2, pane), [0.7, 0.75, 0.72, 0.7, 0.75, 0.72]), 'no colours of its own');
  assert.ok(near(bakeColour([1, 1, 1, 0.5, 0.5, 0.5], 3, 2, pane), [0.7, 0.75, 0.72, 0.35, 0.375, 0.36]));
  assert.ok(near(bakeColour([1, 1, 1, 1], 4, 1, pane), [0.7, 0.75, 0.72]), 'an alpha is dropped');
});

// the City's shop fronts and its cars' headlights: lit by the kit, but not on their HD editions' own lists (2026-12-27)
test("the colours a kit lights on a part after dark, from its night list: that part's, or every part's", () => {
  const night = [{ from: '#EDEAE3', to: '#fff1d2', parts: ['shop'] }, { from: '#2f3f52', to: '#ffd9a0', parts: ['tower', 'shop'] }, { from: '#ffffff', to: '#fff000' }];
  assert.deepEqual([...litColours(night, 'shop')].sort(), ['2f3f52', 'edeae3', 'ffffff']);
  assert.deepEqual([...litColours(night, 'tree')], ['ffffff']);
  assert.equal(litColours(undefined, 'shop').size, 0);
});
