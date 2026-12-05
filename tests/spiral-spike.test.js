/* The spiral spike (js/spiral-spike.js, on only with ?spiral=1): its layout keeps the dome pack's mix of kinds.
   The spike is loaded as the page loads it: globals, with location.search set before it reads the flag. */
const test = require('node:test');
const assert = require('node:assert/strict');

const g = globalThis;
/* the spike first: js/stage-size.js requires js/wrap-geom.js, which reads the spike's tie as it loads */
g.location = { search: '?spiral=1' };
g.window = g;
require('../js/spiral-spike.js');
Object.assign(g, require('../js/head-shapes-data.js'), require('../js/head-shape.js'), require('../js/stage-size.js'),
  require('../js/head-pose.js'));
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

/* the paper's drawn sheet (wrapGeomPaper's grid) is read at a bloom point's angle and height; the stage draws each head's
   full mesh, far denser than its HEAD_SHAPES sample, so a petal tip between sample points stood up to ~1 unit through the
   sheet (a dark dot on the front of the paper). The sheet keeps a clearance from every sampled petal under its edge. */
const wg = require('../js/wrap-geom.js');
const PAPER_CLEAR = .06;   // × the head's size

function paperRadiusAt(sheet, a, y) {
  const NU = wg.WRAP_GEOM_NU, NV = wg.WRAP_GEOM_NV, P = sheet.positions;
  const u = ((a / (2 * Math.PI)) % 1 + 1) % 1 * NU, i = Math.floor(u), t = u - i;
  const colR = c => {
    for (let j = 0; j < NV; j++) {
      const k0 = (j * (NU + 1) + c) * 3, k1 = ((j + 1) * (NU + 1) + c) * 3;
      if (y >= P[k0 + 1] && y <= P[k1 + 1]) {
        const s = (y - P[k0 + 1]) / (P[k1 + 1] - P[k0 + 1] || 1);
        return Math.hypot(P[k0], P[k0 + 2]) * (1 - s) + Math.hypot(P[k1], P[k1 + 2]) * s;
      }
    }
    return null;
  };
  const r0 = colR(i), r1 = colR(i + 1);
  return r0 === null || r1 === null ? null : r0 * (1 - t) + r1 * t;
}

test('spiral spike: the paper stands clear of every bloom under its edge (no petal tip pokes through)', () => {
  for (const n of [25, 101, 201]) {
    const stems = Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: i % 2 ? 'rose_cream' : 'rose_red', rot: 0, manual: false }));
    const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf }).stems;
    const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
    const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, packSize, scaleOf), 1);
    const [sheet] = wg.wrapGeomPaper(heads, R);
    let worst = Infinity;
    heads.filter(h => !h.filler).forEach(h => g.headShapePoints(h, g.HEAD_SHAPES[h.kind]).forEach(p => {
      const r = paperRadiusAt(sheet, Math.atan2(p.z, p.x), p.y);
      if (r !== null) worst = Math.min(worst, (r - Math.hypot(p.x, p.z)) / h.size);
    }));
    assert.ok(worst >= PAPER_CLEAR, `${n}: a bloom point only ${worst.toFixed(3)} heads inside the paper`);
  }
});

/* stems below the tie: a rose is only so long (cut to cut). The tail is what is left of it past the tie on the longest run
   (the rim head's), cut to the florists' 1:2 on a small bouquet, never under a hand's grip. Left to itself (stem 0) the
   spike takes the shortest standard rose that leaves a grip, as a florist picks roses long enough for the bouquet */
const TAIL_MIN_CM = 8, GRIP_CM = 12;
function sizeOf(n) {
  const stems = Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: i % 2 ? 'rose_cream' : 'rose_red', rot: 0, manual: false }));
  const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, packSize, scaleOf), 1);
  const size = g.stageSizeOf({ R, heads }, kinds, 0), cm = g.STAGE_SIZE_CM_PER_UNIT, tieY = wg.WRAP_GEOM.TIE_Y * R;
  const run = Math.max(...heads.filter(h => !h.filler).map(h => Math.hypot(h.head.x, h.head.y - tieY, h.head.z))) * cm;
  return { tail: (tieY - size.footY) * cm, above: (size.topY - tieY) * cm, run };
}
const withStem = (cm, fn) => {
  const was = g.SPIRAL_SPIKE.stem;
  g.SPIRAL_SPIKE.stem = cm;
  try { return fn(); } finally { g.SPIRAL_SPIKE.stem = was; }
};

test('spiral spike: a chosen rose length: the tail is what it has left past the tie, ≥ a grip, ≤ the florists 1:2', () => {
  assert.equal(wg.WRAP_GEOM.TIE_Y, g.SPIRAL_SPIKE.tie);
  for (const stem of [40, 60, 80]) withStem(stem, () => {
    for (const n of [9, 25, 51, 101, 201]) {
      const { tail, above, run } = sizeOf(n);
      assert.ok(tail >= TAIL_MIN_CM - 1e-6, `${stem} cm, ${n}: tail ${tail.toFixed(1)} cm under a grip`);
      assert.ok(tail <= Math.max(TAIL_MIN_CM, g.SPIRAL_SPIKE.tail * above) + 1e-6, `${stem} cm, ${n}: tail ${tail.toFixed(1)} cm over 1:2 of ${above.toFixed(1)}`);
      assert.ok(tail <= Math.max(TAIL_MIN_CM, stem - run) + 1e-6, `${stem} cm, ${n}: tail ${tail.toFixed(1)} + run ${run.toFixed(1)} over the rose`);
    }
  });
  withStem(60, () => assert.ok(sizeOf(201).tail < 10, '201 roses of 60 cm: barely a grip past the tie'));
});

test('spiral spike: by default the roses are long enough: a grip under the tie (or the 1:2), a short tail on 201', () => {
  assert.equal(g.SPIRAL_SPIKE.stem, 0);
  for (const n of [9, 25, 51, 101, 201]) {
    const { tail, above } = sizeOf(n), cut = g.SPIRAL_SPIKE.tail * above;
    assert.ok(tail >= Math.min(GRIP_CM, cut) - 1e-6, `${n}: tail ${tail.toFixed(1)} cm, no grip`);
    assert.ok(tail <= Math.max(TAIL_MIN_CM, cut) + 1e-6, `${n}: tail ${tail.toFixed(1)} cm over 1:2 of ${above.toFixed(1)}`);
  }
  const big = sizeOf(201);
  assert.ok(big.tail < .5 * big.above * .75, `201: tail ${big.tail.toFixed(1)} cm, under the old 1:2`);
});

/* what we learnt on roses stays on roses (the ready bouquets, tools/spiral-checks/stand.html): a tulip has no rose's
   sepals; the tall roomy cone is from photos of rose bouquets only; a kind's stem is no longer than the catalogue says */
function mixHeads(items) {
  let id = 0;
  const stems = Object.entries(items).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ id: ++id, kind, rot: 0, manual: false })));
  const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  return { heads: g.headPoseApply(g.domePackHeads(packed, kinds, R, packSize, scaleOf), 1), R };
}

test('spiral spike: sepals and leaves only under roses', () => {
  const { heads, R } = mixHeads({ tulip_yellow: 4, tulip_lilac: 3, rose_red: 2, gypsophila: 2 });
  const [mesh] = g.spiralSpikeLeaves(heads, R);
  assert.equal(mesh.positions.length / 3, 2 * 7 * 4, 'the two roses only');
  assert.deepEqual(g.spiralSpikeLeaves(mixHeads({ tulip_yellow: 5 }).heads, R), []);
});

test('spiral spike: every bouquet sits in a collar, roses too (the tall roomy cone read as a bowl on the stand)', () => {
  const flowersOf = items => mixHeads(items).heads.filter(h => !h.filler);
  for (const items of [{ rose_cream: 7, rose_powder: 2, eucalyptus: 3 }, { rose_red: 15, gypsophila: 3 }, { tulip_yellow: 4, tulip_lilac: 3 }]) {
    const flowers = flowersOf(items), paper = g.spiralSpikePaper(flowers);
    const mean = flowers.reduce((t, h) => t + h.size, 0) / flowers.length;
    assert.equal(paper.lift, 0, JSON.stringify(items));
    assert.ok(paper.air <= .12 * mean + 1e-9, `${JSON.stringify(items)}: air ${(paper.air / mean).toFixed(2)} heads`);
  }
});

test("spiral spike: a kind's stem is as long as the catalogue says: tulips' tail + run ≤ 40 cm", () => {
  const { heads, R } = mixHeads({ tulip_yellow: 4, tulip_lilac: 3, gypsophila: 2 });
  const size = g.stageSizeOf({ R, heads }, kinds, 0), cm = g.STAGE_SIZE_CM_PER_UNIT, tieY = wg.WRAP_GEOM.TIE_Y * R;
  const run = Math.max(...heads.filter(h => !h.filler).map(h => Math.hypot(h.head.x, h.head.y - tieY, h.head.z))) * cm;
  const tail = (tieY - size.footY) * cm;
  assert.ok(tail <= Math.max(TAIL_MIN_CM, kinds.tulip_yellow.cm.height - run) + 1e-6, `tail ${tail.toFixed(1)} + run ${run.toFixed(1)}`);
});

test("spiral spike: the paper's inside is lit from the blooms' base up (its row share on the sheet), by the edge on 201", () => {
  for (const items of [{ rose_cream: 7, rose_powder: 2 }, { tulip_yellow: 4, tulip_lilac: 3 }, { rose_red: 101, rose_cream: 100 }]) {
    const { heads, R } = mixHeads(items), [sheet] = wg.wrapGeomPaper(heads, R), P3 = sheet.positions, cols = wg.WRAP_GEOM_NU + 1;
    let edge = 0;
    for (let i = 0; i < cols; i++) edge += P3[(P3.length / 3 - cols + i) * 3 + 1] / cols;
    const floor = Math.min(...heads.filter(h => !h.filler).map(h => h.head.y - h.size / 2));
    const want = Math.max(.3, Math.min(1, (floor - P3[1]) / (edge - P3[1])));
    const got = g.spiralSpikeShadeFrom(sheet, heads, wg.WRAP_GEOM_NU);
    assert.ok(Math.abs(got - want) < 1e-9, `${JSON.stringify(items)}: ${got} vs ${want}`);
    if (heads.length > 200) assert.ok(got > .85, `201 roses: lit from ${got.toFixed(2)}`);
  }
});
