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

/* measured from the bouquet's own middle: the snug paper's circle is centred on the tie (its rim heads set it), so the
   heads' middle may stand a little off the axis; a kind gathered on one side shows against that middle */
test("spiral spike: each kind's heads centre on the bouquet's middle (off it by ≤ .15 R)", () => {
  const mean = (list, k) => list.reduce((s, h) => s + h.head[k], 0) / list.length;
  for (const [nRed, nCream] of MIXES) {
    const { heads, R } = spikeHeads(nRed, nCream);
    for (const kind of ['rose_red', 'rose_cream']) {
      const own = heads.filter(h => h.kind === kind);
      const off = Math.hypot(mean(own, 'x') - mean(heads, 'x'), mean(own, 'z') - mean(heads, 'z')) / R;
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

/* only where the fitted cone is kept (the tulip: OWNER_PAPER in js/spiral-spike.js); under the owner's narrower paper the
   blooms stand out over it on purpose, as the owner showed on peonies (2026-12-06), see the next test */
const fittedStems = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: i % 2 ? 'tulip_lilac' : 'tulip_yellow', rot: 0, manual: false }));
test('spiral spike: the fitted paper stands clear of every bloom under its edge (no petal tip pokes through)', () => {
  /* 5 tulips: a cup pokes .04 heads through, as it already did before the owner's paper (left for the tulips' turn) */
  for (const n of [25, 51]) {
    const stems = fittedStems(n);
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

/* the owner's paper (2026-12-06, the mean of the 8 points they dragged on peonies, carried to every kind but the tulip):
   the fitted cone's edge raised by .091 R and its rim drawn in by .21 R, all round */
const OWNER_DY = .091, OWNER_DR = -.21;
function paperWithTrim(items, trimOn) {
  const had = g.SPIRAL_SPIKE_PAPER_TRIM;
  if (!trimOn) g.SPIRAL_SPIKE_PAPER_TRIM = () => null;
  try {
    wg.wrapGeomPaperShape(mixHeads({ rose_red: 1 }).heads, 1);   // a one-entry memo: put another bouquet in it first
    const b = mixHeads(items), paper = wg.wrapGeomPaperShape(b.heads, b.R), edge = paper.edgeAt(0);
    return { R: b.R, edge, rim: paper.radiusAt(edge, 0) };
  } finally { g.SPIRAL_SPIKE_PAPER_TRIM = had; }
}
test("spiral spike: every kind but the tulip gets the owner's paper: edge .091 R higher, rim .21 R narrower", () => {
  for (const items of [{ peony_pink: 5, peony_white: 3, eucalyptus: 3 }, { rose_red: 25 }, { sunflower: 3, daisy: 6, lavender: 3 }, { hydrangea_blue: 7 }]) {
    const fitted = paperWithTrim(items, false), owner = paperWithTrim(items, true), R = owner.R;
    assert.ok(Math.abs(owner.edge - fitted.edge - OWNER_DY * R) < 1e-6 * R, `${JSON.stringify(items)}: edge`);
    assert.ok(Math.abs(owner.rim - fitted.rim - OWNER_DR * R) < 1e-6 * R, `${JSON.stringify(items)}: rim`);
  }
  for (const items of [{ tulip_yellow: 5, tulip_lilac: 4 }, { tulip_yellow: 5, eucalyptus: 2 }]) {
    const fitted = paperWithTrim(items, false), owner = paperWithTrim(items, true);
    assert.ok(Math.abs(owner.edge - fitted.edge) < 1e-9 && Math.abs(owner.rim - fitted.rim) < 1e-9, `${JSON.stringify(items)}: tulips keep the fitted cone`);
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

test("spiral spike: sepals and diamond leaves under roses, each other kind its own leaves, none under greenery", () => {
  const roses = mixHeads({ rose_red: 2, gypsophila: 2 }), [roseMesh] = g.spiralSpikeLeaves(roses.heads, roses.R);
  assert.equal(roseMesh.positions.length / 3, 2 * 7 * 4, 'five sepals and two leaves per rose, four corners each');
  const tulips = mixHeads({ tulip_yellow: 5 }), [tulipMesh] = g.spiralSpikeLeaves(tulips.heads, tulips.R);
  assert.ok(tulipMesh.positions.length > 0, 'a tulip bunch shows its leaves');
  assert.equal(tulipMesh.positions.length / 3 % 3, 0, 'tulip leaves are straps of three points a row');
  /* peonies stand tight in the snug paper (the owner 2026-12-06): no gap shows a stem, so they need no leaves */
  for (const kind of ['sunflower', 'daisy', 'chrysanthemum', 'hydrangea_blue']) {
    const b = mixHeads({ [kind]: 9 }), [mesh] = g.spiralSpikeLeaves(b.heads, b.R);
    assert.ok(mesh && mesh.positions.length > 0, `${kind}: its own leaves`);
  }
  assert.deepEqual(g.spiralSpikeLeaves(mixHeads({ lavender: 6 }).heads, tulips.R), []);
});

/* under the fitted cone (the tulip) its leaves are clipped to the paper; under the owner's narrower paper leaves and
   greenery may hang out from under the collar (the owner 2026-12-06: «он может вывалиться из-под воротника») */
test("spiral spike: a tulip's leaves do not stand out of the fitted paper's side", () => {
  /* the stage's paper (a classic-script global there) clips the leaves; here it is lent for this test only */
  const had = g.wrapGeomPaperShape;
  g.wrapGeomPaperShape = wg.wrapGeomPaperShape;
  try {
  for (const kind of ['tulip_yellow', 'tulip_lilac']) for (const n of [5, 25]) {
    const b = mixHeads({ [kind]: n }), [mesh] = g.spiralSpikeLeaves(b.heads, b.R), paper = wg.wrapGeomPaperShape(b.heads, b.R);
    const P3 = mesh.positions;
    let worst = 0;
    for (let i = 0; i < P3.length; i += 3) {
      const x = P3[i], y = P3[i + 1], z = P3[i + 2], a = Math.atan2(z, x);
      if (y < paper.edgeAt(a)) worst = Math.max(worst, Math.hypot(x, z) / paper.radiusAt(y, a));
    }
    assert.ok(worst <= 1, `${kind} × ${n}: a leaf point at ${worst.toFixed(3)} of the paper's radius`);
  }
  } finally { g.wrapGeomPaperShape = had; }
});

/* the owner 2026-12-06: «бумага всегда должна иметь круглую форму, но лишь изменяться в размерах в соответствии с
   количеством цветов». From above the paper is a circle on the tie at every height, and the flowers fill it all round */
const ROUND_CASES = [{ peony_pink: 5, peony_white: 3, eucalyptus: 3 }, { peony_pink: 9 }, { rose_red: 25 }, { hydrangea_blue: 7 },
  { sunflower: 3, daisy: 6, lavender: 3 }, { tulip_yellow: 5, tulip_lilac: 4 }, { chrysanthemum: 51 }, { rose_red: 201 }];
test('spiral spike: the paper is a circle on the tie from above, for every kind and count', () => {
  for (const items of ROUND_CASES) {
    const b = mixHeads(items), paper = wg.wrapGeomPaperShape(b.heads, b.R);
    const edge = paper.edgeAt(0), rs = [...Array(36)].map((_, i) => paper.radiusAt(edge, i / 36 * 2 * Math.PI));
    const es = [...Array(36)].map((_, i) => paper.edgeAt(i / 36 * 2 * Math.PI));
    assert.ok(Math.max(...rs) - Math.min(...rs) < 1e-6 * b.R, `${JSON.stringify(items)}: radius ${Math.min(...rs).toFixed(1)}..${Math.max(...rs).toFixed(1)}`);
    assert.ok(Math.max(...es) - Math.min(...es) < 1e-6 * b.R, `${JSON.stringify(items)}: the edge is not level`);
  }
});

/* and the bouquet stands in its middle: in each eighth round the tie the flowers reach most of the way to the paper (a
   bunch to one side left the paper empty on the other) */
const ROUND_FILL = .7;
test('spiral spike: the flowers fill the round paper on every side', () => {
  for (const items of ROUND_CASES.filter(c => !c.sunflower)) {
    const b = mixHeads(items), paper = wg.wrapGeomPaperShape(b.heads, b.R), circle = paper.radiusAt(paper.edgeAt(0), 0);
    const reach = new Array(8).fill(0);
    wg.wrapGeomHeadPoints(b.heads.filter(h => !h.filler)).forEach(p => {
      const k = Math.floor(((Math.atan2(p.z, p.x) / (2 * Math.PI)) % 1 + 1) % 1 * 8);
      reach[k] = Math.max(reach[k], Math.hypot(p.x, p.z) / circle);
    });
    assert.ok(Math.min(...reach) >= ROUND_FILL, `${JSON.stringify(items)}: reach by eighths ${reach.map(r => r.toFixed(2)).join(' ')}`);
  }
});

test("spiral spike: a peony bunch domes higher than a rose bunch of the same count", () => {
  const rise = items => {
    const f = mixHeads(items).heads.filter(h => !h.filler), mean = f.reduce((t, h) => t + h.size, 0) / f.length;
    return (Math.max(...f.map(h => h.head.y)) - Math.min(...f.map(h => h.head.y))) / mean;
  };
  assert.ok(rise({ peony_pink: 25 }) > rise({ rose_red: 25 }) * 1.5, `peony ${rise({ peony_pink: 25 }).toFixed(2)}, rose ${rise({ rose_red: 25 }).toFixed(2)}`);
});

/* a big peony bunch is a low lens as the roses' (the owner 2026-12-07: 140 peonies and 61 hydrangeas stood a pyramid) */
test("spiral spike: a big peony bunch domes no higher than roses of the same count", () => {
  const depth = items => {
    const f = mixHeads(items).heads.filter(h => !h.filler);
    const rim = Math.max(...f.map(h => Math.hypot(h.head.x, h.head.z)));
    return (Math.max(...f.map(h => h.head.y)) - Math.min(...f.map(h => h.head.y))) / rim;
  };
  const rose = depth({ rose_red: 201 });
  for (const items of [{ peony_pink: 201 }, { peony_pink: 80, peony_white: 60, hydrangea_blue: 61 }]) {
    const d = depth(items);
    assert.ok(d <= rose * 1.1, `${JSON.stringify(items)}: depth ${d.toFixed(2)} of the rim, roses ${rose.toFixed(2)}`);
  }
});

test('spiral spike: every bouquet sits in a collar, roses too (the tall roomy cone read as a bowl on the stand)', () => {
  const flowersOf = items => mixHeads(items).heads.filter(h => !h.filler);
  for (const items of [{ rose_cream: 7, rose_powder: 2, eucalyptus: 3 }, { rose_red: 15, gypsophila: 3 }, { tulip_yellow: 4, tulip_lilac: 3 }]) {
    const flowers = flowersOf(items), paper = g.spiralSpikePaper(flowers);
    const mean = flowers.reduce((t, h) => t + h.size, 0) / flowers.length;
    /* never raised; a small tulip bunch's edge is lowered, since its looser, wider bunch lifts the edge (WRAP_GEOM_WAIST) */
    if (items.tulip_yellow) assert.ok(paper.lift < 0, `${JSON.stringify(items)}: lift ${(paper.lift / mean).toFixed(2)} heads`);
    else assert.equal(paper.lift, 0, JSON.stringify(items));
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

/* «Перемешать» (js/app.js) packs the dome again with shift = seed − 1: a bouquet of different-sized kinds laid its heads
   by each stem's own size alone, which the seed never touches, so the button left it as it was (the owner, 2026-12-07,
   80 + 60 peonies with 61 hydrangeas) */
function seededHeads(items, shift) {
  let id = 0;
  const stems = Object.entries(items).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ id: ++id, kind, rot: 0, manual: false })));
  const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf, shift }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  return g.domePackHeads(packed, kinds, R, packSize, scaleOf).filter(h => !h.filler);
}
const placesOf = heads => heads.map(h => `${h.id}:${h.head.x.toFixed(3)},${h.head.z.toFixed(3)}`).sort().join(' ');

test('spiral spike: a shuffle lays a mixed-size bouquet out anew, every seed its own layout', () => {
  for (const items of [{ peony_pink: 80, peony_white: 60, hydrangea_blue: 61 }, { tulip_yellow: 15, rose_white: 9 }]) {
    const layouts = new Set([0, 1, 2, 3].map(shift => placesOf(seededHeads(items, shift))));
    assert.equal(layouts.size, 4, `${Object.keys(items).join('+')}: ${layouts.size} layouts for 4 seeds`);
  }
});

/* the placement chips (js/app.js PLACES): a kind put in the centre, in a ring, on the edge, mixed through or to one side
   stands there, whatever its size; a kind with no place set keeps the bouquet's own order */
const MIX = { peony_pink: 80, peony_white: 60, hydrangea_blue: 61 };
function placedHeads(items, place, shift = 0) {
  let id = 0;
  const stems = Object.entries(items).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ id: ++id, kind, rot: 0, manual: false })));
  const packed = dp.domePack(stems, kinds, { headSize: packSize, scaleOf, shift }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  return g.domePackHeads(packed, kinds, R, packSize, scaleOf, { place }).filter(h => !h.filler);
}
const radii = (heads, kind) => heads.filter(h => h.kind === kind).map(h => Math.hypot(h.head.x, h.head.z));
const mean = list => list.reduce((t, x) => t + x, 0) / list.length;

test('placement: pink peonies put in the centre stand inside the hydrangeas', () => {
  const heads = placedHeads(MIX, { peony_pink: 'centre' });
  assert.ok(Math.max(...radii(heads, 'peony_pink')) < Math.max(...radii(heads, 'hydrangea_blue')));
  assert.ok(mean(radii(heads, 'peony_pink')) < mean(radii(heads, 'hydrangea_blue')) * .7);
});

test('placement: hydrangeas put on the edge ring the peonies', () => {
  const heads = placedHeads(MIX, { hydrangea_blue: 'edge' });
  const peonies = [...radii(heads, 'peony_pink'), ...radii(heads, 'peony_white')];
  assert.ok(mean(radii(heads, 'hydrangea_blue')) > Math.max(...peonies) * .9);
});

test('placement: hydrangeas in a ring have peonies both inside and outside them', () => {
  const heads = placedHeads(MIX, { hydrangea_blue: 'ring' });
  const hyd = radii(heads, 'hydrangea_blue'), peonies = [...radii(heads, 'peony_pink'), ...radii(heads, 'peony_white')];
  assert.ok(peonies.filter(r => r < Math.min(...hyd)).length >= 10, 'peonies inside the ring');
  assert.ok(peonies.filter(r => r > Math.max(...hyd)).length >= 10, 'peonies outside the ring');
});

test('placement: hydrangeas mixed through stand from the middle to the rim', () => {
  const heads = placedHeads(MIX, { hydrangea_blue: 'mix' });
  const hyd = radii(heads, 'hydrangea_blue'), all = heads.map(h => Math.hypot(h.head.x, h.head.z));
  const rim = Math.max(...all);
  assert.ok(Math.min(...hyd) < rim * .3 && Math.max(...hyd) > rim * .8);
  assert.ok(Math.abs(mean(hyd) - mean(all)) < rim * .1);
});

test('placement: hydrangeas to one side gather in one half of the bouquet', () => {
  const heads = placedHeads(MIX, { hydrangea_blue: 'side' }).filter(h => h.kind === 'hydrangea_blue');
  const c = heads.reduce((t, h) => { const a = Math.atan2(h.head.z, h.head.x); return { x: t.x + Math.cos(a), z: t.z + Math.sin(a) }; }, { x: 0, z: 0 });
  const toward = Math.atan2(c.z, c.x);
  const inHalf = heads.filter(h => Math.cos(Math.atan2(h.head.z, h.head.x) - toward) > 0).length;
  assert.ok(inHalf >= heads.length * .9, `${inHalf} of ${heads.length} in one half`);
});

test('placement: a shuffle still lays a placed bouquet out anew', () => {
  const layouts = new Set([0, 1, 2].map(shift => placesOf(placedHeads(MIX, { peony_pink: 'centre' }, shift))));
  assert.equal(layouts.size, 3);
});

test('placement: no place set leaves the layout exactly as it was', () => {
  assert.equal(placesOf(placedHeads(MIX, {})), placesOf(seededHeads(MIX, 0)));
  assert.equal(placesOf(placedHeads(MIX, { hydrangea_blue: 'nowhere' })), placesOf(seededHeads(MIX, 0)));
});
