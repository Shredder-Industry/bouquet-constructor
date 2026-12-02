const test = require('node:test');
const assert = require('node:assert');
const { pickDomeAngles } = require('../js/pick.js');

const R = 100, TILT_MAX = 68, ORIGIN_FAR = 10 * R;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('a ray straight down at the crown gives tilt 0', () => {
  const a = pickDomeAngles({ x: 0, y: ORIGIN_FAR, z: 0 }, { x: 0, y: -1, z: 0 }, R, false, TILT_MAX);
  near(a.tilt, 0);
});

test('a ray from the front hits the front side, az 90', () => {
  const a = pickDomeAngles({ x: 0, y: 0, z: ORIGIN_FAR }, { x: 0, y: 0, z: -1 }, R, false, TILT_MAX);
  near(a.az, 90);
  near(a.tilt, TILT_MAX);
});

test('far picks the back side', () => {
  const a = pickDomeAngles({ x: 0, y: 0, z: ORIGIN_FAR }, { x: 0, y: 0, z: -1 }, R, true, TILT_MAX);
  near(a.az, 270);
});

test('a ray that misses the sphere gives its nearest rim point, not the origin', () => {
  const a = pickDomeAngles({ x: 3 * R, y: 0.5 * R, z: ORIGIN_FAR }, { x: 0, y: 0, z: -1 }, R, false, TILT_MAX);
  assert.ok(Number.isFinite(a.az) && Number.isFinite(a.tilt));
  assert.ok(a.tilt >= 0 && a.tilt <= TILT_MAX);
  const off = Math.min(a.az, 360 - a.az);
  assert.ok(off <= 15, `az ${a.az}`);
});

test('a ray that skims above the crown is clamped, not NaN', () => {
  const a = pickDomeAngles({ x: 0, y: 2 * R, z: ORIGIN_FAR }, { x: 0, y: 0, z: -1 }, R, false, TILT_MAX);
  near(a.tilt, 0);
});

test('a zero-length, NaN or infinite dir gives null', () => {
  const o = { x: 0, y: 0, z: ORIGIN_FAR };
  assert.strictEqual(pickDomeAngles(o, { x: 0, y: 0, z: 0 }, R, false, TILT_MAX), null);
  assert.strictEqual(pickDomeAngles(o, { x: NaN, y: 0, z: -1 }, R, false, TILT_MAX), null);
  assert.strictEqual(pickDomeAngles({ x: Infinity, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, R, false, TILT_MAX), null);
  assert.strictEqual(pickDomeAngles(o, { x: 0, y: 0, z: -1 }, 0, false, TILT_MAX), null);
});

test('a non-unit dir gives the same answer as a unit one', () => {
  const o = { x: 0, y: 0, z: ORIGIN_FAR };
  const a = pickDomeAngles(o, { x: 0, y: 0, z: -5 }, R, true, TILT_MAX);
  near(a.az, 270);
});

test('from inside the sphere the crossing ahead is taken, not the one behind the camera', () => {
  const o = { x: 0, y: 0, z: 0.5 * R }, d = { x: 0, y: 0, z: -1 };
  near(pickDomeAngles(o, d, R, false, TILT_MAX).az, 270);
  near(pickDomeAngles(o, d, R, true, TILT_MAX).az, 270);
});

test('a sphere wholly behind the camera gives null: the drag keeps the bud where it was', () => {
  const a = pickDomeAngles({ x: 0, y: 0, z: ORIGIN_FAR }, { x: 0, y: 0, z: 1 }, R, false, TILT_MAX);
  assert.strictEqual(a, null);
});

test('a sphere behind an off-axis ray gives null, not the point behind the origin', () => {
  assert.strictEqual(pickDomeAngles({ x: 5 * R, y: 0, z: ORIGIN_FAR }, { x: 0, y: 0, z: 1 }, R, false, TILT_MAX), null);
});
