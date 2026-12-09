const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldShowSplash, splashIntro, easeOut, easeInOut, leaveProgress, swipeTarget, settleTarget, stepProgress, nameMarkup, SPLASH_LEAVE_AT }
  = require('../js/splash.js');

test('splash shows on every visit, a reload included', () => {
  assert.equal(shouldShowSplash({hash: '', search: ''}), true);
  assert.equal(shouldShowSplash({seen: true, hash: '', search: ''}), true);
});

test('splash is skipped when someone opens a shared bouquet link', () => {
  assert.equal(shouldShowSplash({hash: '#b=abc', search: ''}), false);
});

test('?splash=1 forces the splash even on a shared link, ?splash=0 hides it', () => {
  assert.equal(shouldShowSplash({hash: '#b=abc', search: '?splash=1'}), true);
  assert.equal(shouldShowSplash({hash: '', search: '?splash=0'}), false);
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
  assert.ok(Math.abs(easeInOut(.5) - .5) < 1e-12);
  assert.equal(easeInOut(1), 1);
  assert.ok(easeInOut(.1) < .1);                       // starts gently
  assert.equal(leaveProgress(0, 5000, 1900), 1);
});

test('a departure starts from where the finger let go and never jumps back', () => {
  assert.equal(leaveProgress(.4, 0, 1900), .4);
  assert.ok(leaveProgress(.4, 300, 1900) > .4);
  assert.ok(leaveProgress(.8, 900, 1900) === 1);         // little way left, shorter trip
});

test('the veil over the constructor clears smoothly from a third of the way to near the end', () => {
  const { veilOpacity } = require('../js/splash.js');
  assert.equal(veilOpacity(0), 1);
  assert.equal(veilOpacity(.3), 1);
  assert.ok(Math.abs(veilOpacity(.6) - .5) < 1e-12);
  assert.equal(veilOpacity(.9), 0);
  assert.equal(veilOpacity(1), 0);
  assert.ok(1 - veilOpacity(.33) < .02);                 // no sudden start
});

test('the curtain rises smoothly from a third of the way, all the way up by the end', () => {
  const { curtainRise } = require('../js/splash.js');
  assert.equal(curtainRise(0), 0);
  assert.equal(curtainRise(.3), 0);
  assert.ok(Math.abs(curtainRise(.65) - .5) < 1e-12);
  assert.equal(curtainRise(1), 1);
  assert.ok(curtainRise(.32) < .01);                     // no sudden start
});

test('each layer drifts against the pointer by its depth and rises by its own lift as the splash leaves', () => {
  const { layerOffset, SPLASH_LAYERS } = require('../js/splash.js');
  const back = SPLASH_LAYERS.back, fore = SPLASH_LAYERS.fore;
  { const o = layerOffset(back, 0, 0, 0, 900); assert.ok(o.x === 0 && o.y === 0); }
  const right = layerOffset(fore, .5, 0, 0, 900);
  assert.ok(right.x < 0 && right.x === -.5 * fore.depth);           // moves away from the pointer
  assert.ok(Math.abs(layerOffset(fore, 0, .5, 0, 900).y - -.5 * fore.depth * .6) < 1e-9);
  assert.ok(Math.abs(layerOffset(back, 0, 0, 1, 900).y - -back.lift * 9) < 1e-9);   // lift is in % of the screen height
  assert.ok(layerOffset(fore, 0, 0, 1, 900).y < layerOffset(back, 0, 0, 1, 900).y); // near flowers rise faster: depth
});

test('the name and the button shrink a little and melt away in the first part of the departure', () => {
  const { stackLook } = require('../js/splash.js');
  assert.deepEqual(stackLook(0), { scale: 1, opacity: 1 });
  assert.equal(stackLook(.45).opacity, 0);
  assert.ok(stackLook(.2).opacity > 0 && stackLook(.2).opacity < 1);
  assert.ok(Math.abs(stackLook(1).scale - .94) < 1e-9);
});

test('the mark intro comes from ?intro=, else the shop, else "grow"; unknown names are ignored', () => {
  assert.equal(splashIntro('?intro=mist', { intro: 'ink' }), 'mist');
  assert.equal(splashIntro('?intro=nope', { intro: 'ink' }), 'ink');
  assert.equal(splashIntro('', { intro: 'nope' }), 'grow');
  assert.equal(splashIntro('', null), 'grow');
});

const { splashLook, leaveKeyframes, leaveDuration, SPLASH_LAYERS, SPLASH_LEAVE_MS } = require('../js/splash.js');

test('the splash look moves only transform and opacity, at rest nothing is moved yet', () => {
  const look = splashLook(0, { x: 0, y: 0 }, 800);
  const props = [look.curtain, look.fade, look.stack, look.veil, ...Object.values(look.layers)].flatMap(Object.keys);
  assert.deepEqual([...new Set(props)].sort(), ['opacity', 'transform']);
  assert.equal(look.curtain.transform, 'translate3d(0, 0.000%, 0)');
  assert.equal(look.veil.opacity, '1.0000');
  assert.deepEqual(Object.keys(look.layers).sort(), Object.keys(SPLASH_LAYERS).sort());
});

test('the departure keyframes run from where the finger let go to the curtain fully up', () => {
  const frames = leaveKeyframes(.4, { x: 0, y: 0 }, 800, 10);
  assert.equal(frames.duration, leaveDuration(.4));
  assert.equal(frames.curtain.length, 11);
  assert.equal(frames.curtain[0].offset, 0);
  assert.equal(frames.curtain[10].offset, 1);
  assert.deepEqual({ ...frames.curtain[0], offset: undefined }, { ...splashLook(.4, { x: 0, y: 0 }, 800).curtain, offset: undefined });
  assert.equal(frames.curtain[10].transform, 'translate3d(0, -100.000%, 0)');
  assert.equal(frames.veil[10].opacity, '0.0000');
  assert.equal(frames.layers.fore.length, 11);
});

test('a departure that starts further along is shorter, but never under 45% of the full length', () => {
  assert.equal(leaveDuration(0), SPLASH_LEAVE_MS);
  assert.ok(leaveDuration(.5) < leaveDuration(.2));
  assert.equal(leaveDuration(.9), SPLASH_LEAVE_MS * .45);
});
