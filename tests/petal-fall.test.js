const test = require('node:test');
const assert = require('node:assert/strict');
const { ambientGap, spawnGap, seedCount, burstCount, makePetal, stepPetal, petalFlutter, isGone, gust, rideOnLeave,
  PETAL_AFTER_S, PETAL_GUST_S, PETAL_GUST_MAX, PETAL_KEEP_ON_LEAVE } = require('../js/petal-fall.js');

const seq = values => { let i = 0; return () => values[i++ % values.length]; };
const H = 800;

test('petals drift in less often on a phone than on a large screen, within bounds', () => {
  assert.ok(ambientGap(375, 812) > ambientGap(1440, 900));
  assert.ok(ambientGap(5120, 2880) >= .2 && ambientGap(320, 480) <= .9);
});

test('over the constructor new petals drift in far less often than over the splash', () => {
  assert.equal(spawnGap(1440, 900, false), ambientGap(1440, 900));
  assert.ok(spawnGap(1440, 900, true) >= 3 * ambientGap(1440, 900));
});

test('fewer petals start and arrive with the departure on a phone, capped on a huge screen', () => {
  assert.ok(seedCount(375, 812) < seedCount(1440, 900));
  assert.ok(burstCount(375, 812) < burstCount(1440, 900));
  assert.equal(seedCount(5120, 2880), 16);
  assert.equal(burstCount(5120, 2880), 10);
  assert.ok(seedCount(320, 480) >= 6 && burstCount(320, 480) >= 3);
});

test('every petal, of every kind, starts above the screen: none appears out of thin air', () => {
  for (const kind of ['ambient', 'seed', 'burst']) {
    for (const v of [0, .3, .6, .99]) {
      const p = makePetal(seq([v]), 1000, H, kind);
      assert.ok(p.y + p.size / 2 <= 0, `${kind} at ${v} starts at ${p.y}`);
    }
  }
});

test('the first petals are spread out above the screen, so they come in one after another, not in a wall', () => {
  const ys = [.05, .5, .95].map(v => makePetal(seq([v]), 1000, H, 'seed').y);
  assert.ok(ys[0] > ys[1] && ys[1] > ys[2]);
  assert.ok(ys[0] - ys[2] > H * .6);
});

test('a falling petal comes down and never faster than its terminal speed (times the gust)', () => {
  let p = makePetal(seq([.5]), 1000, H, 'ambient');
  const y0 = p.y;
  for (let i = 0; i < 400; i++) p = stepPetal(p, 1 / 60, 0, 1);
  assert.ok(p.y > y0);
  assert.ok(p.vy > 0 && p.vy <= p.terminal + 1e-9);
  for (let i = 0; i < 400; i++) p = stepPetal(p, 1 / 60, 0, PETAL_GUST_MAX);
  assert.ok(p.vy > p.terminal && p.vy <= p.terminal * PETAL_GUST_MAX + 1e-9);
});

test('stepping returns a new petal and leaves the old one untouched', () => {
  const p = makePetal(seq([.3, .7]), 1000, H, 'seed');
  const frozen = JSON.stringify(p);
  assert.notEqual(stepPetal(p, .016, 0, 1), p);
  assert.equal(JSON.stringify(p), frozen);
});

test('a petal flutters by narrowing, but never mirrors or vanishes edge-on', () => {
  let p = makePetal(seq([.4, .8]), 1000, H, 'seed');
  for (let i = 0; i < 300; i++) {
    p = stepPetal(p, 1 / 60, 0, 1);
    const f = petalFlutter(p);
    assert.ok(f >= .5 && f <= 1);
  }
});

test('when the splash leaves, most of its petals ride up with the curtain and leave over the top edge', () => {
  const petals = Array.from({ length: 100 }, () => ({ ...makePetal(seq([.5]), 1000, H, 'seed'), y: 400 }));
  const after = rideOnLeave(petals, seq([.1, .3, .5, .7, .9]), 0);
  const riding = after.filter(p => p.rideFrom !== undefined);
  assert.equal(after.length, petals.length);
  assert.ok(riding.length > 40 && riding.length < 80);
  assert.ok(PETAL_KEEP_ON_LEAVE < .5);
  const moved = stepPetal(riding[0], 1 / 60, 300, 1);              // the curtain has risen 300 px
  assert.equal(moved.y, 400 - 300);                                 // stuck to the curtain
  assert.equal(isGone(stepPetal(riding[0], 1 / 60, 900, 1), H), true);   // carried off the top
  assert.equal(petals.some(p => p.rideFrom !== undefined), false);
});

test('a petal is gone only once it has left the screen, never while still on it', () => {
  const p = makePetal(seq([.5]), 1000, H, 'ambient');
  assert.equal(isGone(p, H), false);                                // waiting above the screen is not gone
  assert.equal(isGone({ ...p, y: 400 }, H), false);
  assert.equal(isGone({ ...p, y: H + p.size }, H), true);
});

test('a few seconds after leaving, a gust carries the last petals down and off the screen', () => {
  assert.equal(gust(null), 1);
  assert.equal(gust(PETAL_AFTER_S), 1);
  assert.ok(gust(PETAL_AFTER_S + PETAL_GUST_S / 2) > 1);
  assert.equal(gust(PETAL_AFTER_S + PETAL_GUST_S + 1), PETAL_GUST_MAX);
});

test('petals still waiting above the screen when the splash leaves are dropped unseen, so the constructor gets few', () => {
  const waiting = { ...makePetal(seq([.5]), 1000, H, 'seed'), y: -300 };
  const visible = { ...makePetal(seq([.5]), 1000, H, 'seed'), y: 300 };
  const after = rideOnLeave([waiting, visible, visible], seq([.1]), 0);   // .1 < keep: visible ones stay as they are
  assert.equal(after.length, 2);
  assert.ok(after.every(p => p.y === 300));
});

test('a petal waiting above the screen is not drawn yet; one that has come in is', () => {
  const { isOnScreen } = require('../js/petal-fall.js');
  const p = makePetal(seq([.5]), 1000, H, 'seed');
  assert.equal(isOnScreen({ ...p, y: -p.size }), false);
  assert.equal(isOnScreen({ ...p, y: 0 }), true);
});

/* a stand-in for a 2D context: every drawing call is accepted and counted, gradients take colour stops */
function fakeCanvas(px = 0) {
  const calls = { drawImage: 0, clearRect: 0 };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (_, name) => {
      if (name === 'createRadialGradient' || name === 'createLinearGradient') return () => gradient;
      return (...args) => { calls[name] = (calls[name] || 0) + 1; return args; };
    },
    set: () => true,
  });
  return { width: px, height: px, getContext: () => ctx, calls };
}

test('the scene draws the petals that have come in, then winds down and stops on its own after the splash leaves', () => {
  const { createPetalScene, PETAL_AFTER_S, PETAL_LINGER_MAX_S } = require('../js/petal-fall.js');
  const screen = fakeCanvas();
  const scene = createPetalScene({ w: 1000, h: 800, dpr: 1, ctx: screen.getContext(), makeCanvas: fakeCanvas });
  let now = 0, running = true;
  for (let i = 0; i < 180; i++) running = scene.frame(now += 1000 / 60);   // 3 s on the splash
  assert.equal(running, true);
  assert.ok(screen.calls.drawImage > 0);
  scene.setLift(0);
  scene.leave();
  let frames = 0;
  while (running && frames < 60 * (PETAL_LINGER_MAX_S + 2)) { scene.setLift(Math.min(1, frames / 140) * 1100); running = scene.frame(now += 1000 / 60); frames++; }
  assert.equal(running, false);
  assert.ok(frames / 60 > PETAL_AFTER_S);                           // keeps going over the constructor for a while
  assert.ok(frames / 60 <= PETAL_LINGER_MAX_S + .1);
});

test('the scene follows a resized screen', () => {
  const { createPetalScene } = require('../js/petal-fall.js');
  const scene = createPetalScene({ w: 1000, h: 800, dpr: 1, ctx: fakeCanvas().getContext(), makeCanvas: fakeCanvas });
  scene.resize(400, 900);
  assert.deepEqual(scene.size(), { w: 400, h: 900 });
});
