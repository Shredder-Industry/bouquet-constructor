const test = require('node:test');
const assert = require('node:assert/strict');
const { stemLook, stemTail, stemSvg, bundleHalf } = require('../js/stem.js');

test('more stems make a thicker bundle at the tie, within reason', () => {
  assert.ok(bundleHalf(15) > bundleHalf(5));
  assert.ok(bundleHalf(1) >= 2);
  assert.ok(bundleHalf(51) <= 16);
  assert.equal(bundleHalf(0), bundleHalf(1));
});

test('stems deeper in the bouquet are in shade', () => {
  const front = stemLook({ type: 'rose', cm: { head: 7 } }, 3, 0), back = stemLook({ type: 'rose', cm: { head: 7 } }, 3, 1);
  const lum = c => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0);
  assert.ok(lum(back.body) < lum(front.body) * .85);
  assert.deepEqual(stemLook({ type: 'rose' }, 3), stemLook({ type: 'rose' }, 3, 0), 'depth defaults to the front');
});

const rose = { type: 'rose', cm: { head: 7 } };
const peony = { type: 'peony', cm: { head: 14 } };
const euc = { type: 'eucalyptus', filler: true };

test('a heavy head stands on a thicker stem, greenery on a thin one', () => {
  const r = stemLook(rose, 1), p = stemLook(peony, 1), e = stemLook(euc, 1);
  assert.ok(p.width > r.width, 'peony thicker than rose');
  assert.ok(e.width < r.width, 'eucalyptus thinner than rose');
  assert.ok(p.width <= 4.2 && e.width >= 1.4, 'widths stay in a sane range');
});

test('copies of one flower differ a little in shade, the same stem always looks the same', () => {
  assert.deepEqual(stemLook(rose, 3), stemLook(rose, 3));
  assert.notEqual(stemLook(rose, 3).body, stemLook(rose, 4).body);
  assert.match(stemLook(rose, 3).body, /^#[0-9a-f]{6}$/);
  assert.match(stemLook(rose, 3).light, /^#[0-9a-f]{6}$/);
});

test('eucalyptus keeps its grey-blue stem', () => {
  const { body } = stemLook(euc, 2);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(body.slice(i, i + 2), 16));
  assert.ok(b > r && Math.abs(g - b) < 40, `grey-blue, got ${body}`);
});

test('the cut ends are not one ruler-straight line', () => {
  const tails = [1, 2, 3, 4, 5, 6].map(stemTail);
  assert.ok(new Set(tails).size > 3);
  tails.forEach(t => assert.ok(t >= 84 && t <= 100, `tail ${t}`));
});

test('a stem is one group with a shaded body, a lit side and a pale cut', () => {
  const svg = stemSvg({ id: 7, head: { x: 250, y: 200 }, ctrl: { x: 230, y: 300 }, bind: { x: 202, y: 400 }, end: { x: 189, y: 492 } },
    stemLook(rose, 7));
  assert.match(svg, /^<g data-stem="7"/);
  assert.equal((svg.match(/<path /g) || []).length, 5, 'upper and lower body, upper and lower light, cut');
  assert.ok(!svg.includes('NaN'));
});
