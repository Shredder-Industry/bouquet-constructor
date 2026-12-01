const test = require('node:test');
const assert = require('node:assert/strict');
const { domeDir, domeHead } = require('../js/dome.js');
const { camProject, camFacing, camFrontHalf, camScreenToDome, camVisibleShares, CAM_ELEV } = require('../js/camera.js');

const round1 = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Math.round(v * 10) / 10 + 0]));
const angleGap = (a, b) => {
  const u = domeDir(a.az, a.tilt), v = domeDir(b.az, b.tilt);
  return Math.acos(Math.min(1, u.x * v.x + u.y * v.y + u.z * v.z)) * 180 / Math.PI;
};

test('the side camera looks down at 40°', () => {
  assert.equal(CAM_ELEV, 40);
});

test('the binding projects onto CAM_BIND seen from the side and onto the top centre from above', () => {
  assert.deepEqual(round1(camProject({ x: 0, y: 0, z: 0 }, 'side')), { x: 200, y: 400, z: 0 });
  assert.deepEqual(round1(camProject({ x: 0, y: 0, z: 0 }, 'top')), { x: 200, y: 220, z: 0 });
});

test('from the side a head nearer the viewer is drawn lower and in front', () => {
  const back = camProject({ x: 0, y: 200, z: -100 }, 'side'), front = camProject({ x: 0, y: 200, z: 100 }, 'side');
  assert.ok(front.y > back.y && front.z > back.z);
});

test('from above a higher head is in front', () => {
  assert.ok(camProject({ x: 0, y: 240, z: 0 }, 'top').z > camProject({ x: 0, y: 100, z: 0 }, 'top').z);
});

test('camFacing: a stem pointing at the camera faces it, one pointing away does not', () => {
  assert.ok(camFacing({ az: 90, tilt: 60 }, 'side') > 0);
  assert.ok(camFacing({ az: 270, tilt: 70 }, 'side') < 0);
  assert.equal(Math.round(camFacing({ az: 0, tilt: 0 }, 'top') * 1000) / 1000, 1);
});

test('camFrontHalf: the half of the dome nearer the side camera, the very top counting as front', () => {
  assert.equal(camFrontHalf({ az: 90, tilt: 40 }), true);
  assert.equal(camFrontHalf({ az: 0, tilt: 0 }), true);
  assert.equal(camFrontHalf({ az: 299, tilt: 25 }), false, 'a near-upright head at the back faces the raised camera, but is behind');
  assert.equal(camFrontHalf({ az: 180, tilt: 60 }), true, 'exactly at the side');
});

test('camScreenToDome inverts the projection on the visible half, both views', () => {
  for (const view of ['side', 'top']) for (const [az, tilt] of [[90, 40], [30, 60], [150, 20], [0, 0]]) {
    if (view === 'side' && camFacing({ az, tilt }, 'side') <= 0) continue;
    const p = camProject(domeHead({ az, tilt }, { cm: { height: 50 } }), view);
    const back = camScreenToDome(p.x, p.y, view, 250);
    assert.ok(angleGap(back, { az, tilt }) < .5, `${view} ${az},${tilt} → ${back.az},${back.tilt}`);
  }
});

test('camScreenToDome with far = true finds a head on the far side of the dome', () => {
  const back = { az: 255, tilt: 65 }, p = camProject(domeHead(back, {}), 'side');
  assert.ok(angleGap(camScreenToDome(p.x, p.y, 'side', 250, true), back) < .5);
  assert.ok(camFacing(camScreenToDome(p.x, p.y, 'side', 250), 'side') > 0, 'the near side by default');
});

test('a finger beyond the dome edge stops the stem at the 75° limit, never NaN', () => {
  for (const view of ['side', 'top']) for (const [x, y] of [[2000, 50], [-900, 900], [200, -3000]]) {
    const d = camScreenToDome(x, y, view, 250);
    assert.ok(Number.isFinite(d.az) && Number.isFinite(d.tilt), `${view} ${x},${y}`);
    assert.ok(d.tilt <= 75 + 1e-9, `${view} ${x},${y} tilt ${d.tilt}`);
  }
});

test('camVisibleShares: a head fully behind a bigger nearer one is hidden, a lone head is fully seen', () => {
  const s = camVisibleShares([{ x: 0, y: 0, z: 0, r: 20 }, { x: 0, y: 0, z: 10, r: 40 }, { x: 300, y: 0, z: 0, r: 20 }]);
  assert.deepEqual(s, [0, 1, 1]);
});

test('camVisibleShares: half covered from the side reads about a half', () => {
  const [share] = camVisibleShares([{ x: 0, y: 0, z: 0, r: 40 }, { x: 40, y: 0, z: 5, r: 40 }]);
  assert.ok(share > .3 && share < .7, `share ${share}`);
});
