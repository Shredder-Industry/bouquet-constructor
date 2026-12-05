const test = require('node:test');
const assert = require('node:assert');
const { pickDomeAngles, pickGrab } = require('../js/pick.js');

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

test('a grabbed stem does not jump on the first move: the offset from its own angles is kept', () => {
  const ray = { origin: { x: 0, y: 0, z: ORIGIN_FAR }, dir: { x: 0, y: 0, z: -1 } };
  const stem = { az: 100, tilt: 40 };   // the head is drawn lifted, so the finger points at az 90, tilt TILT_MAX
  const grab = pickGrab(ray.origin, ray.dir, R, false, stem);
  const same = pickDomeAngles(ray.origin, ray.dir, R, false, TILT_MAX, grab);
  near(same.az, stem.az);
  near(same.tilt, stem.tilt);
  assert.ok(pickDomeAngles(ray.origin, ray.dir, R, false, 30, grab).tilt <= 30, 'still clamped to tiltMax');
  const wrap = pickGrab(ray.origin, ray.dir, R, false, { az: 350, tilt: TILT_MAX });
  near(pickDomeAngles({ x: 0, y: 0, z: ORIGIN_FAR }, { x: 0, y: 0, z: -1 }, R, false, TILT_MAX, wrap).az, 350);
});

/* vertical stems (js/dome-pack.js domePackHeads): the point under the finger is where a head stands; its distance off the
   axis r gives the stem's tilt asin(r / flatR) on the packing sphere */
test('flatR: a finger over a point off the axis gives the stem standing over it', () => {
  const flatR = 2 * R, r = .5 * R;   // asin(.25)
  const a = pickDomeAngles({ x: r, y: ORIGIN_FAR, z: 0 }, { x: 0, y: -1, z: 0 }, R, false, TILT_MAX, null, flatR);
  near(a.az, 0);
  near(a.tilt, Math.asin(r / flatR) * 180 / Math.PI);
  const grab = pickGrab({ x: r, y: ORIGIN_FAR, z: 0 }, { x: 0, y: -1, z: 0 }, R, false, { az: 0, tilt: 20 }, flatR);
  near(pickDomeAngles({ x: r, y: ORIGIN_FAR, z: 0 }, { x: 0, y: -1, z: 0 }, R, false, TILT_MAX, grab, flatR).tilt, 20);
});
