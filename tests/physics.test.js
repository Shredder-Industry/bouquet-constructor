const test = require('node:test');
const assert = require('node:assert/strict');
const { physSolve, physNear } = require('../js/physics.js');

const GOLDEN = Math.PI * (3 - Math.sqrt(5)), RAD = Math.PI / 180;
/* n flowers of radius 40 on 250-long stems, started on a golden-angle spiral as in docs/mockups/dome-3d.html */
const dome = n => Array.from({ length: n }, (_, i) => {
  const t = 62 * RAD * Math.sqrt((i + .5) / n), a = i * GOLDEN;
  return { x: Math.sin(t) * Math.cos(a) * 250, y: Math.cos(t) * 250, z: Math.sin(t) * Math.sin(a) * 250, r: 40, len: 250 };
});
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const pairs = list => list.flatMap((a, i) => list.slice(i + 1).map(b => [a, b]));
const tiltOf = b => Math.acos(b.y / b.len);

test('no two flower heads end up closer than r_i + r_j − 30% of the smaller', () => {
  const out = physSolve(dome(25), { gather: true });
  for (const [a, b] of pairs(out.filter(b => !b.filler))) assert.ok(dist(a, b) >= a.r + b.r - .6 * Math.min(a.r, b.r) - .5, `${dist(a, b)}`);
});

test('every head stays on its stem length and inside the 88° cone', () => {
  for (const b of physSolve(dome(51), { gather: true })) {
    assert.ok(Math.abs(Math.hypot(b.x, b.y, b.z) - b.len) < .01);
    assert.ok(tiltOf(b) / RAD <= 88 + 1e-6);
  }
});

test('same input, same output', () => {
  assert.deepEqual(physSolve(dome(30), { gather: true }), physSolve(dome(30), { gather: true }));
});

test('fixed bodies never move and the input is not changed', () => {
  const input = dome(12).map((b, i) => (i === 3 ? { ...b, fixed: true } : b)), copy = structuredClone(input);
  const out = physSolve(input, { gather: true });
  assert.deepEqual(input, copy);
  assert.deepEqual([out[3].x, out[3].y, out[3].z], [input[3].x, input[3].y, input[3].z]);
});

test('two heads on exactly the same spot are pulled apart without NaN', () => {
  const b = { x: 0, y: 250, z: 0, r: 40, len: 250 };
  const out = physSolve([b, { ...b }], { gather: false });
  assert.ok(out.every(o => [o.x, o.y, o.z].every(Number.isFinite)));
  assert.ok(dist(out[0], out[1]) >= 80 - 24 - .5);
});

test('greenery gives way to flowers and sits just under the outer ring', () => {
  const bodies = [...dome(10), { x: 0, y: 250, z: 0, r: 30, len: 200, filler: true }];
  const out = physSolve(bodies, { gather: true });
  const rim = Math.max(...out.slice(0, 10).map(tiltOf));
  assert.ok(Math.abs(tiltOf(out[10]) - Math.min(88 * RAD, rim + 6 * RAD)) < 1e-6);
});

test('gather closes the dome: heads end nearer the axis than they started', () => {
  const start = dome(15), out = physSolve(start, { gather: true });
  const spread = bs => bs.reduce((s, b) => s + Math.hypot(b.x, b.z), 0);
  assert.ok(spread(out) < spread(start));
});

test('a head on a shorter stem is not left standing under a taller neighbour (seen from above they do not stack)', () => {
  // a sunflower 33 units above a tulip and 20 to the side: as balls they barely touch, from above the tulip is gone
  const tulip = { x: 120, y: 190, z: 0, r: 23, len: Math.hypot(120, 190) };
  const over = { x: 140, y: 223, z: 0, r: 19, len: Math.hypot(140, 223) };
  const [a, b] = physSolve([tulip, over], { gather: false });
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r - .6 * Math.min(a.r, b.r) - .5, `plan gap ${Math.hypot(a.x - b.x, a.z - b.z)}`);
});

test('physNear lists the body itself and its close neighbours, in order', () => {
  const bs = [{ x: 0, y: 250, z: 0, r: 40 }, { x: 90, y: 250, z: 0, r: 40 }, { x: 400, y: 250, z: 0, r: 40 }];
  assert.deepEqual(physNear(bs, 0), [0, 1]);
});

test('tiltMax holds the flowers inside a narrower cone, greenery a rim further out', () => {
  const tilt = b => Math.acos(b.y / b.len) / RAD;
  const wide = Array.from({ length: 12 }, (_, i) => {   // started at 85°, well past the cone asked for
    const a = i * 30 * RAD;
    return { x: Math.sin(85 * RAD) * Math.cos(a) * 250, y: Math.cos(85 * RAD) * 250, z: Math.sin(85 * RAD) * Math.sin(a) * 250, r: 40, len: 250 };
  });
  const out = physSolve([...wide, { x: 250, y: 20, z: 0, r: 30, len: 300, filler: true }], { gather: false, tiltMax: 60 });
  for (const b of out.filter(b => !b.filler)) assert.ok(tilt(b) <= 60 + 1e-6, `${tilt(b)}`);
  assert.ok(tilt(out.at(-1)) <= 66 + 1e-6, `greenery ${tilt(out.at(-1))}`);
});
