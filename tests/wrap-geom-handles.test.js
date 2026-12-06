// The owner's paper shown by 8 points round the edge (?shape=1, js/stage3d/paper-handles.js): wrapGeomWithHandles
const test = require('node:test');
const assert = require('node:assert/strict');
const { wrapGeomWithHandles } = require('../js/wrap-geom.js');

/* a plain cone: tied at y 0 with radius 10, edge at y 100 with radius 60, the same all round */
const R = 100;
const cone = { tieY: 0, edgeAt: () => 100, radiusAt: y => (y <= 0 ? 10 : 10 + 50 * Math.min(1, y / 100)) };
const still = () => Array.from({ length: 8 }, () => ({ dy: 0, dr: 0 }));
const at = k => k / 8 * 2 * Math.PI;

test('points left in place keep the paper as it was', () => {
  const s = wrapGeomWithHandles(cone, still(), R);
  for (const a of [0, .3, 1, 2.5, 4, 6]) {
    assert.equal(s.edgeAt(a), 100);
    for (const y of [-20, 0, 40, 100]) assert.ok(Math.abs(s.radiusAt(y, a) - cone.radiusAt(y, a)) < 1e-9);
  }
});

test('a point moves the edge up and out at its own angle, by its offsets × R', () => {
  const h = still().map((p, k) => (k === 2 ? { dy: .2, dr: .1 } : p));
  const s = wrapGeomWithHandles(cone, h, R);
  assert.ok(Math.abs(s.edgeAt(at(2)) - 120) < 1e-9);
  assert.ok(Math.abs(s.radiusAt(120, at(2)) - 70) < 1e-9);
  /* the far side does not move */
  assert.equal(s.edgeAt(at(6)), 100);
  assert.ok(Math.abs(s.radiusAt(100, at(6)) - 60) < 1e-9);
});

test('between two points the edge eases from one to the other, never past them', () => {
  const h = still().map((p, k) => (k === 2 ? { dy: .2, dr: 0 } : p));
  const s = wrapGeomWithHandles(cone, h, R);
  let last = s.edgeAt(at(1));
  for (let t = 1; t <= 20; t++) {
    const e = s.edgeAt(at(1) + t / 20 * (at(2) - at(1)));
    assert.ok(e >= last - 1e-9 && e <= 120 + 1e-9);
    last = e;
  }
  assert.ok(Math.abs(s.edgeAt((at(1) + at(2)) / 2) - 110) < 1e-9);
});

test('the side stays a straight cone from the tie to the moved edge, and the tie does not move', () => {
  const h = still().map(() => ({ dy: -.3, dr: .2 }));
  const s = wrapGeomWithHandles(cone, h, R);
  for (const a of [0, 1.7, 4.2]) {
    assert.equal(s.edgeAt(a), 70);
    assert.ok(Math.abs(s.radiusAt(0, a) - 10) < 1e-9);
    assert.ok(Math.abs(s.radiusAt(35, a) - (10 + 70 * .5)) < 1e-9);
    assert.ok(Math.abs(s.radiusAt(-20, a) - cone.radiusAt(-20, a)) < 1e-9);
  }
});

test('an edge dragged down to the tie stays a little over it', () => {
  const h = still().map(() => ({ dy: -5, dr: 0 }));
  const s = wrapGeomWithHandles(cone, h, R);
  assert.ok(s.edgeAt(1) > 0);
  assert.ok(Number.isFinite(s.radiusAt(s.edgeAt(1), 1)));
});
