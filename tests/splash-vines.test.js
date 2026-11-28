const test = require('node:test');
const assert = require('node:assert/strict');
const { bezierPoint, bezierAngle, leavesAlong, vineSvg, sprigSvg } = require('../js/splash-vines.js');

const curve = [[0, 0], [30, 0], [70, 0], [100, 0]];   // a straight line along x

test('bezierPoint lands on the ends and moves along the curve', () => {
  assert.deepEqual(bezierPoint(curve, 0), [0, 0]);
  assert.deepEqual(bezierPoint(curve, 1), [100, 0]);
  const [x, y] = bezierPoint(curve, .5);
  assert.ok(Math.abs(x - 50) < 1e-9 && y === 0);
});

test('bezierAngle follows the direction of the curve in degrees', () => {
  assert.equal(bezierAngle(curve, .5), 0);
  assert.equal(Math.round(bezierAngle([[0, 0], [0, 30], [0, 70], [0, 100]], .5)), 90);
});

test('leaves alternate sides, point away from the stem and shrink towards the tip', () => {
  const leaves = leavesAlong(curve, {count: 6, size: 20, from: .1, to: .9});
  assert.equal(leaves.length, 6);
  assert.deepEqual(leaves.map(l => l.side), [1, -1, 1, -1, 1, -1]);
  assert.ok(leaves.every(l => Math.abs(Math.abs(l.angle) - 50) < 1e-9), 'leaves sit 50° off the stem');
  assert.ok(leaves[0].size > leaves[5].size);
  assert.ok(leaves[0].x < leaves[5].x);
});

test('a corner vine fills a half-screen box, so the four corners meet in the middle of every edge', () => {
  const svg = vineSvg(700, 450, 22);
  assert.match(svg, /^<svg[^>]+viewBox="0 0 700 450"/);
  const xs = [...svg.matchAll(/d="M[\d.,]+C[\d.,]+ [\d.,]+ ([\d.]+),[\d.]+"/g)].map(m => Number(m[1]));
  assert.ok(Math.max(...xs) >= 699.9, 'the top stem reaches the far edge of the box');
  assert.ok((svg.match(/class="sp-stem"/g) || []).length >= 3);
  assert.ok((svg.match(/class="sp-leaf/g) || []).length >= 20);
  assert.match(svg, /class="sp-bud"/);
});

test('a sprig is a small self-contained svg', () => {
  const svg = sprigSvg(0);
  assert.match(svg, /^<svg[^>]+viewBox="0 0 100 100"/);
  assert.ok((svg.match(/class="sp-leaf/g) || []).length >= 4);
});
