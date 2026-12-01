const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { shotName, shotAngle, shotPose } = require('../js/shot.js');

test('the thresholds: under 30° top, 30–60° three-quarter, 60° and more side', () => {
  assert.deepEqual([0, 29.9, 30, 59.9, 60, 120].map(shotName), ['top', 'top', 'q34', 'q34', 'side', 'side']);
});

test('shotAngle is the angle between the stem and the way to the camera', () => {
  assert.ok(Math.abs(shotAngle({ az: 90, tilt: 50 }, 'side')) < 1e-5);
  assert.ok(Math.abs(shotAngle({ az: 0, tilt: 0 }, 'side') - 50) < 1e-5);
  assert.ok(Math.abs(shotAngle({ az: 123, tilt: 35 }, 'top') - 35) < 1e-5);
});

test('from the side camera (40° up) a stem leaning 40° towards it is looked into, the dome top is a 3/4, the back is a profile', () => {
  assert.equal(shotPose({ az: 90, tilt: 40, rot: 0 }, {}, 'side').shot, 'top');
  assert.equal(shotPose({ az: 0, tilt: 0, rot: 0 }, {}, 'side').shot, 'q34');
  assert.equal(shotPose({ az: 270, tilt: 60, rot: 0 }, {}, 'side').shot, 'side');
});

test('from above every flower is a top shot and greenery lies as a side sprig', () => {
  for (const tilt of [0, 40, 75]) assert.equal(shotPose({ az: 10, tilt, rot: 0 }, {}, 'top').shot, 'top');
  assert.equal(shotPose({ az: 10, tilt: 70, rot: 0 }, { filler: true }, 'top').shot, 'side');
});

test('a stem leaning right on screen turns its sprite clockwise, one leaning left anticlockwise', () => {
  assert.ok(shotPose({ az: 0, tilt: 70, rot: 0 }, {}, 'side').rotate > 0);
  assert.ok(shotPose({ az: 180, tilt: 70, rot: 0 }, {}, 'side').rotate < 0);
});

test('a sprig from above points away from the centre', () => {
  const right = shotPose({ az: 0, tilt: 70, rot: 0 }, { filler: true }, 'top').rotate;
  const down = shotPose({ az: 90, tilt: 70, rot: 0 }, { filler: true }, 'top').rotate;
  assert.ok(Math.abs(right - 90) < 1e-6 && Math.abs(down - 180) < 1e-6, `${right} ${down}`);
});

test('a stem seen end-on gives a finite rotation, never NaN', () => {
  for (const view of ['side', 'top']) for (const s of [{ az: 0, tilt: 0, rot: 0 }, { az: 90, tilt: 40, rot: 0 }])
    assert.ok(Number.isFinite(shotPose(s, { filler: true }, view).rotate) && Number.isFinite(shotPose(s, {}, view).rotate));
});

test('every library flower has a picture for every shot the picker can return', () => {
  for (const [k, f] of Object.entries(LIBRARY.flowers)) for (const shot of ['top', 'q34', 'side']) assert.ok(f.views[shot], `${k}.${shot}`);
});
