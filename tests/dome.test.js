const test = require('node:test');
const assert = require('node:assert/strict');
const { domeDir, domeAngles, domeStemLength, domeHead, domeHeadSize } = require('../js/dome.js');
const { LIBRARY } = require('../js/library.js');

const round3 = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Math.round(v * 1000) / 1000 + 0]));

test('a stem standing straight up points along Y', () => {
  assert.deepEqual(round3(domeDir(0, 0)), { x: 0, y: 1, z: 0 });
});

test('az 90 at tilt 90 points at the side camera (+Z)', () => {
  assert.deepEqual(round3(domeDir(90, 90)), { x: 0, y: 0, z: 1 });
});

test('domeAngles inverts domeDir', () => {
  for (const [az, tilt] of [[0, 30], [135, 60], [270, 75], [359, 5]]) {
    const back = domeAngles(domeDir(az, tilt));
    assert.ok(Math.abs(back.az - az) < 1e-6 && Math.abs(back.tilt - tilt) < 1e-6, `${az},${tilt} → ${back.az},${back.tilt}`);
  }
});

test('domeAngles of a vertical vector gives az 0, and works for vectors that are not unit length', () => {
  assert.deepEqual(domeAngles({ x: 0, y: 7, z: 0 }), { az: 0, tilt: 0 });
  const back = domeAngles({ x: 0, y: 0, z: 250 });
  assert.ok(Math.abs(back.az - 90) < 1e-9 && Math.abs(back.tilt - 90) < 1e-9);
});

test('every flower is cut to the same dome length whatever its natural height; greenery is shorter', () => {
  // a 55 cm sunflower left long stood over the 40 cm daisies and hid them: a florist cuts all stems to the dome
  assert.equal(domeStemLength({ cm: { height: 50 } }), 250);
  assert.equal(domeStemLength({ cm: { height: 40 } }), 250);
  assert.equal(domeStemLength({ cm: { height: 55 } }), 250);
  assert.equal(domeStemLength({ cm: { height: 50 }, filler: true }), 200);
  assert.equal(domeStemLength({}), 250);
});

test('domeHead is the direction times the stem length', () => {
  const p = domeHead({ az: 0, tilt: 90 }, { cm: { height: 50 } });
  assert.deepEqual(round3(p), { x: 250, y: 0, z: 0 });
});

test('a head is as wide as its real centimetres, softened: 86 × (cm / 7)^0.6', () => {
  const F = LIBRARY.flowers, near = (a, b) => Math.abs(a - b) < 1;
  assert.equal(domeHeadSize(F.rose_red), 86);
  assert.ok(near(domeHeadSize(F.peony_pink), 119.3), String(domeHeadSize(F.peony_pink)));
  assert.equal(domeHeadSize(F.sunflower), domeHeadSize(F.peony_pink));
  assert.equal(domeHeadSize(F.daisy), domeHeadSize(F.tulip_yellow));
  assert.ok(near(domeHeadSize(F.daisy), 61.3));
  assert.ok(near(domeHeadSize(F.eucalyptus), 86 * Math.pow(5 / 7, .6) * .75));
});

test('a spray rose is sized by its whole sprig of blooms, not by one small bloom', () => {
  assert.equal(domeHeadSize(LIBRARY.flowers.rose_spray), domeHeadSize(LIBRARY.flowers.rose_red));
});
