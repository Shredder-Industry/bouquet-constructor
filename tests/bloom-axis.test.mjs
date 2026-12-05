import test from 'node:test';
import assert from 'node:assert/strict';
import { bloomAxis, neckAxis, roundness } from '../tools/bloom-axis.mjs';

/* an open cup round +Y: rings widening from a narrow neck, one side's petals denser (fal's blooms are lopsided) */
function cup() {
  const pts = [];
  for (let j = 0; j <= 20; j++) {
    const h = j / 20, r = .15 + .7 * Math.sin(h * Math.PI * .6);
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * 2 * Math.PI;
      pts.push([r * Math.cos(a), h, r * Math.sin(a)]);
      if (Math.cos(a) > .5) pts.push([r * Math.cos(a) * .98, h, r * Math.sin(a) * .98]);   // the dense side
    }
  }
  return pts;
}

const turn = (pts, ax, az) => pts.map(([x, y, z]) => {
  const y1 = y * Math.cos(ax) - z * Math.sin(ax), z1 = y * Math.sin(ax) + z * Math.cos(ax);
  return [x * Math.cos(az) - y1 * Math.sin(az), x * Math.sin(az) + y1 * Math.cos(az), z1];
});
const degBetween = (a, b) => Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;

test('finds the axis of a cup tipped 30° and 15°', () => {
  const ax = 30 * Math.PI / 180, az = 15 * Math.PI / 180;
  const truth = turn([[0, 1, 0]], ax, az)[0];
  const found = bloomAxis(turn(cup(), ax, az));
  assert.ok(degBetween(found, truth) < 2.5, `off by ${degBetween(found, truth).toFixed(1)}°`);
});

test('points from the neck to the petals, not the other way', () => {
  const found = bloomAxis(cup());
  assert.ok(found[1] > .99, `axis ${found}`);
});

test('a lopsided cup pulls the neck → mass axis aside, the roundness search sets it straight', () => {
  const pts = cup(), neck = neckAxis(pts), found = bloomAxis(pts);
  assert.ok(roundness(pts, found) <= roundness(pts, neck));
  assert.ok(degBetween(found, [0, 1, 0]) <= degBetween(neck, [0, 1, 0]) + 1e-9);
});
