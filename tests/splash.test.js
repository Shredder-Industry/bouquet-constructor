const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldShowSplash, easeOut, easeInOut, leaveProgress, swipeTarget, settleTarget, stepProgress, nameMarkup, SPLASH_LEAVE_AT }
  = require('../js/splash.js');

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

test('a release past the threshold leaves, a short one springs back', () => {
  assert.equal(settleTarget(SPLASH_LEAVE_AT + .05), 1);
  assert.equal(settleTarget(SPLASH_LEAVE_AT - .05), 0);
});

test('progress eases towards the target and snaps when close', () => {
  const next = stepProgress(0, 1, .16);
  assert.ok(next > 0 && next < 1);
  assert.equal(stepProgress(.9995, 1, .16), 1);
});

test('the name rises letter by letter: one slot per line, delays grow across both lines', () => {
  const { html, done } = nameMarkup(['Ab', 'C']);
  assert.equal((html.match(/class="sp-line"/g) || []).length, 2);
  const delays = [...html.matchAll(/--i:([\d.]+)s/g)].map(m => +m[1]);
  assert.equal(delays.length, 3);
  assert.ok(delays[0] < delays[1] && delays[1] < delays[2]);
  assert.equal(done.toFixed(3), delays[2].toFixed(3));
});

test('the departure eases in and out and lands exactly on 1', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(.5), .5);
  assert.equal(easeInOut(1), 1);
  assert.ok(easeInOut(.1) < .1);                       // starts gently
  assert.equal(leaveProgress(0, 5000, 1900), 1);
});

test('a departure starts from where the finger let go and never jumps back', () => {
  assert.equal(leaveProgress(.4, 0, 1900), .4);
  assert.ok(leaveProgress(.4, 300, 1900) > .4);
  assert.ok(leaveProgress(.8, 900, 1900) === 1);         // little way left, shorter trip
});
