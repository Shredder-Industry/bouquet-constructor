const test = require('node:test');
const assert = require('node:assert/strict');
const { fitFrame, sameFrame, frameToViewBox, parseViewBox, unionBox, frameFlip } = require('../js/frame.js');

/* where a scene point shows on screen: the svg box (w, h) fits the frame centred (preserveAspectRatio meet); then a CSS
   scale k and translate (tx, ty) about the box's centre */
function onScreen(p, f, box, t = { k: 1, tx: 0, ty: 0 }) {
  const s = Math.min(box.w / f.w, box.h / f.h);
  const q = { x: (box.w - f.w * s) / 2 + (p.x - f.x) * s, y: (box.h - f.h * s) / 2 + (p.y - f.y) * s };
  return { x: t.k * (q.x - box.w / 2) + box.w / 2 + t.tx, y: t.k * (q.y - box.h / 2) + box.h / 2 + t.ty };
}
const close = (a, b) => Math.abs(a.x - b.x) < .01 && Math.abs(a.y - b.y) < .01;   // a hundredth of a pixel

/* performance: gliding the viewBox re-rasterised the whole stage every frame of the glide (~45 fps after each change).
   The new frame is drawn once and a CSS scale + translate on the stage's own layer glides from the old look to it */
test('frameFlip: the new frame, scaled and moved, shows every point where the old frame showed it', () => {
  const box = { w: 560, h: 380 }, from = { x: 0, y: 0, w: 400, h: 510 }, to = { x: -60, y: -40, w: 520, h: 663 };
  const flip = frameFlip(from, to, box);
  for (const p of [{ x: 0, y: 0 }, { x: 200, y: 300 }, { x: 380, y: 90 }]) {
    assert.ok(close(onScreen(p, to, box, flip), onScreen(p, from, box)), JSON.stringify(p));
  }
});

test('frameFlip: a glide still running is taken over from where it shows now, without a jump', () => {
  const box = { w: 560, h: 380 }, a = { x: 0, y: 0, w: 400, h: 510 }, b = { x: -60, y: -40, w: 520, h: 663 }, c = { x: 20, y: 10, w: 360, h: 459 };
  const midway = { k: .9, tx: 12, ty: -5 };   // b shown part way through its glide
  const flip = frameFlip(b, c, box, midway);
  for (const p of [{ x: 0, y: 0 }, { x: 250, y: 200 }]) assert.ok(close(onScreen(p, c, box, flip), onScreen(p, b, box, midway)));
});

test('frameFlip: the same frame needs no move', () => {
  const f = { x: 10, y: 20, w: 400, h: 510 };
  assert.deepEqual(frameFlip(f, f, { w: 560, h: 380 }), { k: 1, tx: 0, ty: 0 });
});

const SIDE = { w: 400, h: 510 };

test('a small bouquet is zoomed in no more than x1.6', () => {
  assert.deepEqual(fitFrame({ x: 150, y: 150, width: 100, height: 100 }, SIDE), { x: 75, y: 51, w: 250, h: 319 });
});

test('a tall bouquet fills 80% of the height, centred, bottom margin larger', () => {
  const f = fitFrame({ x: 100, y: 60, width: 200, height: 400 }, SIDE);
  assert.equal(f.h, 500);
  assert.equal(f.x + f.w / 2, 200);
  assert.ok((f.y + f.h) - 460 > 60 - f.y);
});

test('a huge bouquet gets a frame larger than the base, nothing cut', () => {
  const f = fitFrame({ x: -20, y: 0, width: 440, height: 600 }, SIDE);
  assert.ok(f.x <= -20 && f.x + f.w >= 420 && f.y <= 0 && f.y + f.h >= 600);
});

test('a wide bouquet is fitted by width with side padding', () => {
  const f = fitFrame({ x: 0, y: 200, width: 400, height: 100 }, SIDE);
  assert.ok(f.w >= 400 / .88 - 1);
});

test('empty bbox gives the base frame', () => {
  assert.deepEqual(fitFrame({ x: 0, y: 0, width: 0, height: 0 }, SIDE), { x: 0, y: 0, w: 400, h: 510 });
});

test('sameFrame ignores jitter under 4 units', () => {
  assert.ok(sameFrame({ x: 0, y: 0, w: 300, h: 382 }, { x: 3, y: -2, w: 303, h: 385 }));
  assert.ok(!sameFrame({ x: 0, y: 0, w: 300, h: 382 }, { x: 0, y: 0, w: 310, h: 395 }));
});

test('viewBox strings round-trip', () => {
  assert.deepEqual(parseViewBox(frameToViewBox({ x: -5, y: 12, w: 250, h: 319 })), { x: -5, y: 12, w: 250, h: 319 });
});

test('unionBox covers every box and skips empty ones', () => {
  assert.deepEqual(unionBox([{ x: 10, y: 20, width: 30, height: 40 }, { x: -5, y: 50, width: 10, height: 30 }, { x: 0, y: 0, width: 0, height: 0 }]),
    { x: -5, y: 20, width: 45, height: 60 });
});

test('unionBox of nothing is an empty box', () => {
  assert.deepEqual(unionBox([]), { x: 0, y: 0, width: 0, height: 0 });
});
