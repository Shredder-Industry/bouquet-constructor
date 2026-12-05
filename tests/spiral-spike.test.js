/* The spiral spike (js/spiral-spike.js, on only with ?spiral=1): its layout keeps the dome pack's mix of kinds.
   The spike is loaded as the page loads it: globals, with location.search set before it reads the flag. */
const test = require('node:test');
const assert = require('node:assert/strict');

const g = globalThis;
Object.assign(g, require('../js/head-shapes-data.js'), require('../js/head-shape.js'), require('../js/stage-size.js'),
  require('../js/head-pose.js'));
g.location = { search: '?spiral=1' };
g.window = g;
require('../js/spiral-spike.js');
const dp = require('../js/dome-pack.js');
g.domePackHeads = dp.domePackHeads;
g.spiralSpikePatch();

const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { domeHeadSize } = require('../js/dome.js');

const kinds = applyShop(LIBRARY, SHOP).kinds;
/* the stage's head size for the pack (js/scene3d.js packs at 3/4 of the dome's head) */
const packSize = k => domeHeadSize(k) * .75;
const scaleOf = s => g.headPoseScale(s.id);

/** the spike's flower heads for nRed red then nCream cream roses, and the dome's R */
function spikeHeads(nRed, nCream) {
  const stems = Array.from({ length: nRed + nCream }, (_, i) =>
    ({ id: i + 1, kind: i < nRed ? 'rose_red' : 'rose_cream', rot: 0, manual: false }));
  const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, packSize, scaleOf), 1);
  return { heads: heads.filter(h => !h.filler), R };
}

const azOf = h => Math.atan2(h.head.z, h.head.x) * 180 / Math.PI;
/* the most heads of a list in one 90° sector round the axis */
const mostInQuarter = list => Math.max(...list.map(a => list.filter(o => ((azOf(o) - azOf(a)) % 360 + 360) % 360 < 90).length));

/* the dome-pack test's rule (tests/dome-pack.test.js «kinds are mixed»), on the spike's final heads: a head on the axis
   has no side, so heads within 5 % of R of it are left out; and each kind's mass sits near the axis */
const MIXES = [[5, 4], [4, 5], [13, 12], [12, 13], [26, 25]];
const CENTRE = .05, MASS_OFF = .15;

test('spiral spike: kinds stay mixed, no kind has more than half its heads in one 90° sector', () => {
  for (const [nRed, nCream] of MIXES) {
    const { heads, R } = spikeHeads(nRed, nCream);
    for (const kind of ['rose_red', 'rose_cream']) {
      const side = heads.filter(h => h.kind === kind && Math.hypot(h.head.x, h.head.z) > CENTRE * R);
      if (side.length < 4) continue;
      const most = mostInQuarter(side);
      assert.ok(most <= side.length / 2, `${nRed}+${nCream}: ${most} of ${side.length} ${kind} in one 90° sector`);
    }
  }
});

test("spiral spike: each kind's heads centre on the axis (off it by ≤ .15 R)", () => {
  for (const [nRed, nCream] of MIXES) {
    const { heads, R } = spikeHeads(nRed, nCream);
    for (const kind of ['rose_red', 'rose_cream']) {
      const own = heads.filter(h => h.kind === kind);
      const x = own.reduce((s, h) => s + h.head.x, 0) / own.length, z = own.reduce((s, h) => s + h.head.z, 0) / own.length;
      const off = Math.hypot(x, z) / R;
      assert.ok(off <= MASS_OFF, `${nRed}+${nCream}: ${kind} off the axis by ${off.toFixed(2)} R`);
    }
  }
});

/* the shade inside the bunch: a stem is dark under its head (light doesn't get in past the blooms) and its own green from
   the tie down, the shade falling off on the way */
test('spiral spike: stems are shaded under the heads, not below the tie', () => {
  const { heads, R } = spikeHeads(26, 25);
  const segs = g.wrapGeomStems(heads, R, -1.6 * R);
  const tieY = g.SPIRAL_SPIKE.tie * R;
  assert.ok(segs.every(s => Number.isFinite(s.shade) && s.shade >= 0 && s.shade <= 1), 'every segment has a shade 0..1');
  const top = segs.filter(s => Math.max(s.from.y, s.to.y) > tieY + .5 * R);
  const tail = segs.filter(s => Math.max(s.from.y, s.to.y) <= tieY + 1e-6);
  assert.ok(top.length && tail.length);
  assert.ok(Math.min(...top.map(s => s.shade)) > .6, 'dark under the heads');
  assert.ok(Math.max(...tail.map(s => s.shade)) === 0, 'plain below the tie');
});

/* look 1 (the default; ?look=1): every flower gets five sepals and two leaves, each a diamond (4 points, 2 triangles) with a colour per point */
test('spiral spike: sepals and leaves (on by default) come seven per flower with finite points and a colour each', () => {
  const { heads, R } = spikeHeads(13, 12);
  const [mesh] = g.spiralSpikeLeaves(heads, R);
  assert.equal(mesh.positions.length / 3, heads.length * 7 * 4);
  assert.equal(mesh.indices.length, heads.length * 7 * 6);
  assert.equal(mesh.colors.length, mesh.positions.length);
  assert.ok([...mesh.positions].every(Number.isFinite));
  g.SPIRAL_SPIKE.leaves = 0;
  try { assert.deepEqual(g.spiralSpikeLeaves(heads, R), [], 'none when off'); } finally { g.SPIRAL_SPIKE.leaves = 1; }
});
