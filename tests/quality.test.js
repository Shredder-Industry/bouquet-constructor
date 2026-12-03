const test = require('node:test');
const assert = require('node:assert/strict');
const { QUALITY_LEVELS, QUALITY, qualityStart, qualityState, qualityStep } = require('../js/quality.js');

/* feeds one fps reading per 2 s window, the first at `from` ms */
function feed(st, fpsList, from = 6000) {
  return fpsList.reduce((s, fps, i) => qualityStep(s, fps, from + i * 2000), st);
}

test('the levels carry the exact budgets', () => {
  assert.deepEqual(QUALITY_LEVELS, ['low', 'mid', 'high']);
  assert.deepEqual(QUALITY.low, { pixelRatio: 1, shadowMap: 512, tex: 512, tris: 4000 });
  assert.deepEqual(QUALITY.mid, { pixelRatio: 1.5, shadowMap: 1024, tex: 1024, tris: 10000 });
  assert.deepEqual(QUALITY.high, { pixelRatio: 2, shadowMap: 2048, tex: 2048, tris: 20000 });
});

test('starts mid, or at the level saved on this device', () => {
  assert.equal(qualityStart(null), 'mid');
  assert.equal(qualityStart('high'), 'high');
  assert.equal(qualityStart('ultra'), 'mid');
});

test('two smooth windows step up, one slow window steps down', () => {
  assert.equal(feed(qualityState('mid', 0), [60, 60]).level, 'high');
  assert.equal(feed(qualityState('mid', 0), [40]).level, 'low');
});

test('one smooth window alone does not step up, a dip between resets the count', () => {
  assert.equal(feed(qualityState('mid', 0), [60]).level, 'mid');
  assert.equal(feed(qualityState('mid', 0), [60, 50, 60]).level, 'mid');
});

test('no change within 5 s of the last one', () => {
  const high = feed(qualityState('mid', 0), [60, 60]);
  assert.equal(high.level, 'high');
  assert.equal(qualityStep(high, 30, high.since + 3000).level, 'high');
  assert.equal(qualityStep(high, 30, high.since + 6000).level, 'mid');
});

test('once stepped down, it never climbs back in the same session', () => {
  const low = feed(qualityState('mid', 0), [40]);
  assert.equal(low.level, 'low');
  assert.equal(low.downgraded, true);
  assert.equal(feed(low, Array(20).fill(60), low.since + 6000).level, 'low');
});

test('never above high or below low', () => {
  assert.equal(feed(qualityState('high', 0), Array(10).fill(60)).level, 'high');
  assert.equal(feed(qualityState('low', 0), [10, 10, 10]).level, 'low');
});

test('a non-finite reading is ignored; the input is never mutated', () => {
  const st = qualityState('mid', 0);
  assert.equal(qualityStep(st, NaN, 6000), st);
  assert.equal(qualityStep(st, Infinity, 6000), st);
  const snap = JSON.stringify(st);
  const next = qualityStep(st, 40, 6000);
  assert.notEqual(next, st);
  assert.equal(JSON.stringify(st), snap);
});

test('a slow window at low still bars climbing back', () => {
  const low = feed(qualityState('low', 0), [40]);
  assert.equal(low.downgraded, true);
  assert.equal(feed(low, Array(10).fill(60), low.since + 6000).level, 'low');
});

test('a smooth window inside the hold does not count towards the streak', () => {
  const st = qualityState('mid', 0);
  const held = qualityStep(st, 60, 3000);
  assert.equal(qualityStep(held, 60, 6000).level, 'mid');
});
