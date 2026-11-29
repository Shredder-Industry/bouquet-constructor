const test = require('node:test');
const assert = require('node:assert/strict');
const { headCm, headTilt, stemBow, swayMotion, bouquetLoad } = require('../js/weight.js');

test('a bud right above the binding stays upright', () => {
  assert.ok(Object.is(headTilt(0, 18), 0));
});

test('a bud leans outwards, halfway out it gets half the lean', () => {
  assert.equal(headTilt(60, 12), 13.8);
  assert.equal(headTilt(-60, 12), -13.8);
});

test('the lean never passes 25 degrees, however heavy the bud', () => {
  assert.equal(headTilt(300, 18), 25);
  assert.equal(headTilt(300, 40), 25);
  assert.equal(headTilt(-300, 40), -25);
});

test('a heavier bud leans further than a light one at the same spot', () => {
  assert.ok(headTilt(120, 7) > headTilt(120, 4));
});

test('the stem bows outwards and up under a heavy edge bud, not at all in the centre', () => {
  const centre = stemBow(0, 12);
  assert.ok(Object.is(centre.x, 0) && Object.is(centre.y, 0), JSON.stringify(centre));
  assert.deepEqual(stemBow(120, 10), { x: 34, y: -17 });
  assert.deepEqual(stemBow(-240, 10), { x: -34, y: -17 });
});

test('weight comes from the head size in cm, 6 cm when a flower has none', () => {
  assert.equal(headCm({ cm: { head: 12, height: 45 } }), 12);
  assert.equal(headCm({}), 6);
});

test('a heavier bud sways less and longer', () => {
  assert.deepEqual(swayMotion(4), { deg: 6, ms: 510 });
  assert.deepEqual(swayMotion(18), { deg: 3, ms: 720 });
  assert.deepEqual(swayMotion(0), { deg: 7, ms: 450 });
});

test('bouquet load grows with head area and is capped at 1', () => {
  assert.equal(bouquetLoad([]), 0);
  assert.equal(bouquetLoad([7, 7, 7, 7, 7]), .32);          // 5 roses: square root of 245 of 2450, already visible
  assert.equal(bouquetLoad(Array(11).fill(7)), .47);         // 11 roses: about half open
  assert.equal(bouquetLoad(Array(51).fill(7)), 1);           // 51 roses and beyond
  assert.ok(bouquetLoad([12, 12, 12]) > bouquetLoad([7, 7, 7]));
});
