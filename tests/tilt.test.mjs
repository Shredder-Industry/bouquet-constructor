import test from 'node:test';
import assert from 'node:assert/strict';
import { TILT, tiltTarget, tiltStep } from '../js/stage3d/tilt.js';

const base = { beta: 40, gamma: 5 };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('the spec values', () => {
  assert.deepEqual({ ...TILT }, { AZ_MAX: 10, EL_MAX: 6, FULL_AT: 25, DEAD: 1, EASE: .12, REDRAW: .05 });
});

test('tiltTarget is still at the base and inside the dead zone', () => {
  assert.deepEqual(tiltTarget(40, 5, base), { az: 0, el: 0 });
  assert.deepEqual(tiltTarget(40.9, 5.9, base), { az: 0, el: 0 });
});

test('tiltTarget reaches its full angle at FULL_AT and stops there', () => {
  assert.equal(tiltTarget(40, 5 + 25, base).az, 10);
  assert.equal(tiltTarget(40, 5 + 60, base).az, 10);
  assert.equal(tiltTarget(40 - 25, 5, base).el, -6);
});

test('tiltTarget is linear past the dead zone', () => {
  const t = tiltTarget(40 - 13, 5, base);   // 13° forward: (13 - 1) / 24 of the way
  assert.ok(near(t.el, -6 * 12 / 24), `el ${t.el}`);
  assert.equal(t.az, 0);
});

test('tiltTarget wraps a gamma flip past vertical instead of jumping', () => {
  const t = tiltTarget(40, -88, { beta: 40, gamma: 88 });   // a 4° move across the ±90 seam
  assert.ok(Math.abs(t.az) < 10, `az ${t.az}`);
  assert.ok(near(Math.abs(t.az), 10 * 3 / 24), `az ${t.az}`);
});

test('tiltStep eases to zero while held', () => {
  let cur = { az: 10, el: 6 };
  for (let i = 0; i < 60; i++) cur = tiltStep(cur, { az: 10, el: 6 }, 16.67, true).next;
  assert.ok(Math.abs(cur.az) < .05 && Math.abs(cur.el) < .05, JSON.stringify(cur));
});

test('tiltStep reports no change under the redraw threshold', () => {
  const r = tiltStep({ az: 5.01, el: 1 }, { az: 5, el: 1 }, 16.67, false);
  assert.equal(r.changed, false);
  assert.equal(tiltStep({ az: 0, el: 0 }, { az: 10, el: 0 }, 16.67, false).changed, true);
});

test('tiltStep corrects for frame time: one long frame equals two short ones', () => {
  const target = { az: 10, el: -6 };
  const one = tiltStep({ az: 0, el: 0 }, target, 33.34, false).next;
  const two = tiltStep(tiltStep({ az: 0, el: 0 }, target, 16.67, false).next, target, 16.67, false).next;
  assert.ok(near(one.az, two.az, 1e-6) && near(one.el, two.el, 1e-6), `${JSON.stringify(one)} vs ${JSON.stringify(two)}`);
});

test('tiltStep moves by EASE in one 60 fps frame', () => {
  assert.ok(near(tiltStep({ az: 0, el: 0 }, { az: 10, el: 0 }, 1000 / 60, false).next.az, 10 * .12, 1e-9));
});
