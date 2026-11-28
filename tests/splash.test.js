const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldShowSplash, easeOut, swipeTarget, settleTarget, stepProgress, bloomOf, departOf, SPLASH_FLOWERS, SPLASH_BLOOM_END }
  = require('../js/splash.js');
const { FLOWER_MODELS } = require('../js/splash-flowers.js');

test('splash shows on the first visit only', () => {
  assert.equal(shouldShowSplash({seen: false, hash: '', search: ''}), true);
  assert.equal(shouldShowSplash({seen: true, hash: '', search: ''}), false);
});

test('splash is skipped when someone opens a shared bouquet link', () => {
  assert.equal(shouldShowSplash({seen: false, hash: '#b=abc', search: ''}), false);
});

test('?splash=1 forces the splash even after it was seen, ?splash=0 hides it', () => {
  assert.equal(shouldShowSplash({seen: true, hash: '', search: '?splash=1'}), true);
  assert.equal(shouldShowSplash({seen: false, hash: '', search: '?splash=0'}), false);
});

test('easeOut starts fast and lands on 0 and 1', () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(.5) > .5);
});

test('swipe up raises the target in proportion to the distance and clamps it to 0..1', () => {
  assert.equal(swipeTarget(0, 600, 340, 520), .5);
  assert.equal(swipeTarget(.5, 600, 0, 520), 1);
  assert.equal(swipeTarget(0, 300, 500, 520), 0);
});

test('scrolling first opens the flowers, then carries the splash away', () => {
  assert.equal(bloomOf(0), 0);
  assert.equal(bloomOf(SPLASH_BLOOM_END / 2), .5);
  assert.equal(bloomOf(SPLASH_BLOOM_END), 1);
  assert.equal(departOf(SPLASH_BLOOM_END), 0);
  assert.equal(departOf(1), 1);
  assert.ok(departOf((1 + SPLASH_BLOOM_END) / 2) > 0);
});

test('a release while blooming keeps the flowers as open as they are', () => {
  assert.equal(settleTarget(.2), .2);
});

test('a release after blooming finishes past the threshold and falls back to fully open below it', () => {
  assert.equal(settleTarget(.8), 1);
  assert.equal(settleTarget(SPLASH_BLOOM_END + .05), SPLASH_BLOOM_END);
});

test('progress eases towards the target and snaps when close', () => {
  const next = stepProgress(0, 1, .16);
  assert.ok(next > 0 && next < 1);
  assert.equal(stepProgress(.9995, 1, .16), 1);
});

test('every scene flower uses a known model and sits inside the screen grid', () => {
  for (const [model, x, y, size] of SPLASH_FLOWERS) {
    assert.ok(FLOWER_MODELS.includes(model), model);
    assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, model);
    assert.ok(size > 0, model);
  }
});
