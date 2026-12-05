import test from 'node:test';
import assert from 'node:assert/strict';
import { SUN_TILT_DEG, SUN_TURN_DEG, sunPosition, shadowOffset } from '../js/stage3d/sun.js';

const R = 100;
const deg = (rad) => rad * 180 / Math.PI;

test('the sun is nearly overhead: 5° ≤ angle from vertical ≤ 12°', () => {
  const { x, y, z } = sunPosition(R);
  const angle = deg(Math.atan2(Math.hypot(x, z), y));
  assert.ok(angle >= 5 && angle <= 12, `angle ${angle}`);
  assert.ok(Math.abs(angle - SUN_TILT_DEG) < 1e-9);
});

test('the sun stands at 4R from the origin', () => {
  const { x, y, z } = sunPosition(R);
  assert.ok(Math.abs(Math.hypot(x, y, z) - 4 * R) < 1e-9);
});

test('the sun is turned SUN_TURN_DEG from +X towards +Z', () => {
  const { x, z } = sunPosition(R);
  const diff = (deg(Math.atan2(z, x)) - SUN_TURN_DEG + 720) % 360;
  assert.ok(Math.min(diff, 360 - diff) < 1e-9);
});

test('the sun is back-left of the bouquet, so the side camera (at +Z) sees the shadow in front', () => {
  const { x, z } = sunPosition(R);
  assert.ok(x < 0 && z < 0, `sun at x ${x}, z ${z}`);
});

test("the heads' shadow falls under the bouquet: shadowOffset(R, 1.2R, −4R) ≤ .8 R", () => {
  assert.ok(shadowOffset(R, 1.2 * R, -4 * R) <= .8 * R);
});

test('the shadow offset grows with the height above the floor and is zero at the floor', () => {
  assert.equal(shadowOffset(R, -4 * R, -4 * R), 0);
  assert.ok(shadowOffset(R, 2 * R, -4 * R) > shadowOffset(R, R, -4 * R));
});
