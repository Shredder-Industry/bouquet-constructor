const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { domeHeadSize } = require('../js/dome.js');
const { domePack, domePackHeads, domePackPetals, DOME_PACK_KISS, DOME_PACK_CAP } = require('../js/dome-pack.js');
const { STAGE_SIZE_WIDEN } = require('../js/stage-size.js');
const { BLOOM_UPRIGHT_KINDS } = require('../js/bloom-cut.js');
const { headPoseScale } = require('../js/head-pose.js');

const catalog = applyShop(LIBRARY, SHOP);
const kinds = catalog.kinds;
const headSize = k => domeHeadSize(k, 1);
const RAD = Math.PI / 180;

const { BOUQUETS, stemsOf } = require('./bouquets.js');

const isFlower = s => !kinds[s.kind].filler;
const packOf = (items, opts = {}) => domePack(stemsOf(items), kinds, { headSize, ...opts });
const ownScale = s => (kinds[s.kind].filler ? 1 : headPoseScale(s.id));
/* a dome the stage arranged was packed with each head's own size (scaled: true) */
const headsOf = packed => domePackHeads(packed.stems, kinds, packed.R, headSize, packed.scaled ? ownScale : undefined);
const unit = p => { const l = Math.hypot(p.x, p.y, p.z); return { x: p.x / l, y: p.y / l, z: p.z / l }; };
const angle = (a, b) => { const u = unit(a), v = unit(b); return Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y + u.z * v.z))); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/* a stem's place on the packing sphere (domePack's R): the unit vector of its az, tilt. The stage stands each head
   vertical over it (domePackHeads), so the packing is checked on these and the stage's heads in the plane */
const slotOf = s => ({ x: Math.sin(s.tilt * RAD) * Math.cos(s.az * RAD), y: Math.cos(s.tilt * RAD), z: Math.sin(s.tilt * RAD) * Math.sin(s.az * RAD) });
const slotAngle = (packed, a, b) => angle(slotOf(packed.stems.find(s => s.id === a.id)), slotOf(packed.stems.find(s => s.id === b.id)));

/* the stage's arrange (js/scene3d.js) turns the mix by its seed: every preset laid with seeds 2–5 meets the same checks
   (seed 1 is the preset itself above) */
const { createScene3d } = require('../js/scene3d.js');
const { domePackRadius, domePackSphere, DOME_PACK_STAGE_CAP, DOME_PACK_DOME, DOME_PACK_SINK } = require('../js/dome-pack.js');
const stage = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: DOME_PACK_CAP, headPow: 1 });
const SEEDS = [2, 3, 4, 5];
const arranged = Object.fromEntries(SHOP.presets.flatMap(p => SEEDS.map(seed => {
  const stems = stage.arrange(stemsOf(p.items), seed);
  return [`preset ${p.name} seed ${seed}`, { R: domePackSphere(stems, kinds, headSize, ownScale), stems, scaled: true }];
})));
const packedAll = { ...Object.fromEntries(Object.entries(BOUQUETS).map(([name, items]) => [name, packOf(items)])), ...arranged };
const withFlowers = Object.entries(packedAll).filter(([, p]) => p.stems.some(isFlower));

test('heads touch: no flower is further than its own width from its nearest neighbour', () => {
  for (const [name, packed] of withFlowers) {
    const flowers = headsOf(packed).filter(h => !h.filler);
    if (flowers.length < 2) continue;
    for (const h of flowers) {
      const gap = Math.min(...flowers.filter(o => o !== h).map(o => dist(h.head, o.head) - h.size / 2 - o.size / 2));
      assert.ok(gap <= h.size, `${name}: ${h.kind} #${h.id} is ${gap.toFixed(1)} from its neighbour, wider than ${h.size.toFixed(1)}`);
    }
  }
});

/* the heads stand vertical, so seen from above they are discs of their petals (size × domePackPetals): two of them may
   only touch, their petal tips meeting by KISS of the pair's reach (the tulips cut through each other at 30 %) */
function assertNoCutThrough(name, flowers) {
  for (let i = 0; i < flowers.length; i++) for (let j = i + 1; j < flowers.length; j++) {
    const a = flowers[i], b = flowers[j];
    const min = (a.size * domePackPetals(a.kind) + b.size * domePackPetals(b.kind)) / 2 * (1 - DOME_PACK_KISS) * (1 - 1e-3);
    const d = Math.hypot(a.head.x - b.head.x, a.head.z - b.head.z);
    assert.ok(d >= min, `${name}: #${a.id} and #${b.id} are ${d.toFixed(2)} apart from above, under ${min.toFixed(2)}`);
  }
}

test('petals: a tulip bud is petals to its drawn edge, another bloom reaches its size (sepals make its box wider)', () => {
  for (const kind of BLOOM_UPRIGHT_KINDS) assert.equal(domePackPetals(kind), STAGE_SIZE_WIDEN);
  assert.equal(domePackPetals('rose_red'), 1);
});

test('heads do not cut through each other seen from above (their petals touch by KISS at most)', () => {
  for (const [name, packed] of withFlowers) assertNoCutThrough(name, headsOf(packed).filter(h => !h.filler));
});

test('the packing cap is near flat: no flower past 30° on the packing sphere; the stage\'s R is the 68° sphere\'s', () => {
  assert.equal(DOME_PACK_CAP, 30);
  assert.equal(DOME_PACK_STAGE_CAP, 68);
  for (const [name, packed] of withFlowers) {
    const most = Math.max(...packed.stems.filter(isFlower).map(s => s.tilt));
    assert.ok(most <= 30, `${name}: ${most}°`);
  }
});

test('every stem stands vertical: every head looks straight up, the centre a little higher than the rim (a gentle dome)', () => {
  for (const [name, packed] of withFlowers) {
    const hs = headsOf(packed).filter(h => !h.filler);
    hs.forEach(h => assert.deepEqual(h.dir, { x: 0, y: 1, z: 0 }, `${name} #${h.id}`));
    /* unsunk (SINK × (biggest − size) back), every head stands on the dome R − DOME × r² / R */
    const biggest = Math.max(...hs.map(h => h.size));
    hs.forEach(h => {
      const r = Math.hypot(h.head.x, h.head.z), dome = packed.R - DOME_PACK_DOME * r * r / packed.R;
      assert.ok(Math.abs(h.head.y + DOME_PACK_SINK * (biggest - h.size) - dome) < 1e-6, `${name} #${h.id}: on the dome`);
    });
  }
});

test('a small bouquet is small: 3 roses fit R ≤ 1.2 × rose size; 5 is denser than 15', () => {
  const rose = headSize(kinds.rose_red);
  const stageR = items => domePackRadius(stemsOf(items), kinds, headSize);
  const R3 = stageR({ rose_red: 3 }), R5 = stageR({ rose_red: 5 }), R15 = stageR({ rose_red: 15 });
  assert.ok(R3 <= 1.2 * rose, `3 roses: R ${R3.toFixed(1)} > ${(1.2 * rose).toFixed(1)}`);
  assert.ok(R3 <= R5 && R5 < R15, `R grows with the number: ${R3.toFixed(1)}, ${R5.toFixed(1)}, ${R15.toFixed(1)}`);
});

/* a bouquet that is mostly one kind (≥ 75 % of its flowers) cannot spread that kind's few others evenly: it is skipped.
   A head whose petals cover the axis (its tilt on the packing sphere under its own half width) stands in the middle, on
   no side: its azimuth is not counted */
const onAxis = (s, packed) => s.tilt * RAD * packed.R < headSize(kinds[s.kind]) * (packed.scaled ? ownScale(s) : 1) / 2;
test('kinds are mixed: no kind has more than half its stems in one 90° sector', () => {
  for (const [name, packed] of withFlowers) {
    const flowers = packed.stems.filter(s => isFlower(s) && !onAxis(s, packed));
    const byKind = new Map();
    flowers.forEach(s => byKind.set(s.kind, [...(byKind.get(s.kind) || []), s]));
    if (Math.max(...[...byKind.values()].map(g => g.length)) >= .75 * flowers.length) continue;
    for (const [kind, group] of byKind) {
      if (group.length < 4) continue;
      const most = Math.max(...group.map(s => group.filter(o => (o.az - s.az + 360) % 360 < 90).length));
      assert.ok(most <= group.length / 2, `${name}: ${most} of ${group.length} ${kind} in one 90° sector`);
    }
  }
});

test("the flowers' mass sits on the axis: |Σ area·dir.xz| / Σ area ≤ .1", () => {
  for (const [name, packed] of withFlowers) {
    const flowers = headsOf(packed).filter(h => !h.filler);
    const area = h => Math.PI * (h.size / 2) ** 2;
    const total = flowers.reduce((s, h) => s + area(h), 0);
    const slot = h => slotOf(packed.stems.find(s => s.id === h.id));
    const x = flowers.reduce((s, h) => s + area(h) * slot(h).x, 0), z = flowers.reduce((s, h) => s + area(h) * slot(h).z, 0);
    const off = Math.hypot(x, z) / total;
    assert.ok(off <= .1, `${name}: ${off.toFixed(3)}`);
  }
});

test('half the greenery is between flowers, the rest in the collar', () => {
  for (const [name, packed] of withFlowers) {
    const green = packed.stems.filter(s => !isFlower(s));
    if (!green.length) continue;
    const rim = Math.max(...packed.stems.filter(isFlower).map(s => s.tilt));
    const collar = green.filter(s => s.tilt >= rim + 5).length;
    const want = green.length - Math.round(green.length / 2);
    assert.ok(Math.abs(collar - want) <= 1, `${name}: ${collar} of ${green.length} sprigs in the collar, want ${want}`);
  }
});

test('fixed buds do not move', () => {
  const first = packOf(BOUQUETS['51 микс']);
  const fixed = new Set([3, 20, 40, 47]);
  const moved = first.stems.map(s => (fixed.has(s.id) ? { ...s, az: (s.az + 40) % 360, tilt: Math.min(60, s.tilt + 10), manual: true } : s));
  const again = domePack(moved, kinds, { headSize, fixed, from: moved });
  for (const id of fixed) {
    const was = moved.find(s => s.id === id), now = again.stems.find(s => s.id === id);
    const r1 = x => Math.round(x * 10) / 10;   // the packing rounds angles to 0.1°; s.az + 40 above can leave a float tail
    assert.equal(now.az, r1(was.az), `#${id} az`);
    assert.equal(now.tilt, r1(was.tilt), `#${id} tilt`);
  }
});

/* a move is a head's change of place on the packing sphere (angle × R): the dome grows by the added rose's area (R × 1.01 for the
   51), which alone takes a gypsophila sprig 3 units further out — more than a quarter of its 9.
   Every head stays within its own width (the neighbours shift a little, nobody jumps across the bouquet); in a bouquet of
   15 flowers or more at most 3 others move by more than a quarter of a head */
const QUARTER_FROM = 15;
const slotAngle2 = (before, after, id) => angle(slotOf(before.stems.find(s => s.id === id)), slotOf(after.stems.find(s => s.id === id)));
function movesOf(before, after) {
  const was = new Map(headsOf(before).map(h => [h.id, h]));
  return headsOf(after).filter(h => was.has(h.id)).map(h => ({ h, by: slotAngle2(before, after, h.id) * after.R / h.size }));
}
function assertSmallMoves(name, before, after) {
  const moves = movesOf(before, after), flowers = before.stems.filter(isFlower).length;
  const far = moves.filter(m => m.by > 1);
  assert.equal(far.length, 0, `${name}: ${far.map(m => `${m.h.kind} #${m.h.id} by ${m.by.toFixed(2)} heads`).join(', ')}`);
  if (flowers < QUARTER_FROM) return;
  const moved = moves.filter(m => m.by > .25);
  assert.ok(moved.length <= 3, `${name}: ${moved.length} heads moved by more than a quarter (${moved.map(m => m.h.id)})`);
}

test('from: an added rose moves at most 3 others by more than a quarter of a head', () => {
  for (const [name, packed] of Object.entries(packedAll)) {
    const added = { id: 999, kind: 'rose_red', rot: 0, manual: false, az: 0, tilt: 0 };
    assertSmallMoves(name, packed, domePack([...packed.stems, added], kinds, { headSize, from: packed.stems }));
  }
});

test('from: a removed flower moves at most 3 others by more than a quarter of a head', () => {
  for (const [name, packed] of withFlowers) {
    const flowers = packed.stems.filter(isFlower), gone = flowers[Math.floor(flowers.length / 2)];
    const left = packed.stems.filter(s => s !== gone);
    assertSmallMoves(name, packed, domePack(left, kinds, { headSize, from: packed.stems }));
  }
});

test('the same bouquet packs the same way', () => {
  const a = packOf(BOUQUETS['51 микс']), b = packOf(BOUQUETS['51 микс']);
  assert.deepEqual(a, b);
});

test('51 stems pack in under 50 ms', () => {
  for (const name of ['51 микс', '51 гортензия']) {
    const stems = stemsOf(BOUQUETS[name]);
    assert.equal(stems.length, 51);
    domePack(stems, kinds, { headSize });
    const RUNS = 5, t0 = performance.now();
    for (let i = 0; i < RUNS; i++) domePack(stems, kinds, { headSize });
    const mean = (performance.now() - t0) / RUNS;
    assert.ok(mean < 50, `${name}: ${mean.toFixed(1)} ms`);
  }
});

test('one stem: az 0, tilt 0; only greenery: no NaN', () => {
  const one = packOf({ rose_red: 1 });
  assert.equal(one.stems[0].az, 0);
  assert.equal(one.stems[0].tilt, 0);
  const green = packOf(BOUQUETS['только зелень']);
  assert.ok(Number.isFinite(green.R));
  green.stems.forEach(s => assert.ok(Number.isFinite(s.az) && Number.isFinite(s.tilt), `#${s.id}`));
  headsOf(green).forEach(h => ['x', 'y', 'z'].forEach(c => assert.ok(Number.isFinite(h.head[c]) && Number.isFinite(h.dir[c]), `#${h.id}`)));
});

test('stems keep their order and fields; angles are rounded to 0.1°; heads have the stage shape', () => {
  const stems = stemsOf(BOUQUETS['Много зелени']).map(s => ({ ...s, rot: 2, extra: 'x' }));
  const packed = domePack(stems, kinds, { headSize });
  assert.deepEqual(packed.stems.map(s => s.id), stems.map(s => s.id));
  packed.stems.forEach(s => {
    assert.equal(s.rot, 2); assert.equal(s.extra, 'x');
    assert.equal(Math.round(s.az * 10) / 10, s.az); assert.equal(Math.round(s.tilt * 10) / 10, s.tilt);
    assert.ok(s.az >= 0 && s.az < 360);
  });
  const h = headsOf(packed)[0];
  assert.deepEqual(Object.keys(h).sort(), ['dir', 'filler', 'head', 'id', 'kind', 'size']);
  /* Y up, az from +X towards +Z, as js/dome.js domeDir: the head stands over its place on the packing sphere */
  const s = packed.stems[0], u = slotOf(s);
  assert.ok(Math.abs(h.head.x - u.x * packed.R) < 1e-9 && Math.abs(h.head.z - u.z * packed.R) < 1e-9);
});

/* per-stem size (opts.scaleOf): every size the packing uses is the kind's × the stem's own factor; greenery keeps its size */
const scaleOf = s => (kinds[s.kind].filler ? 1 : headPoseScale(s.id));
const scaledOf = s => headSize(kinds[s.kind]) * scaleOf(s);
const scaledPack = (items, opts = {}) => domePack(stemsOf(items), kinds, { headSize, scaleOf, ...opts });
const scaledHeads = packed => domePackHeads(packed.stems, kinds, packed.R, headSize, scaleOf);
/* the stage's heads with the size the test knows each stem has (not the one domePackHeads reports) */
const ownSized = packed => scaledHeads(packed).filter(h => !h.filler)
  .map(h => ({ ...h, size: scaledOf(packed.stems.find(s => s.id === h.id)) }));
const SCALED_CASES = [['51 roses', { rose_red: 51 }], ['51 микс', BOUQUETS['51 микс']]]
  .flatMap(([name, items]) => [1, 2, 3].map(seed => [`${name} seed ${seed}`, scaledPack(items, { shift: (seed - 1) * 7 })]));

function assertScaledOverlap(name, packed) {
  assertNoCutThrough(name, ownSized(packed));
}

test('scaleOf: heads do not cut through each other with their own sizes (51 roses, 51 микс, seeds 1–3)', () => {
  for (const [name, packed] of SCALED_CASES) assertScaledOverlap(name, packed);
});

test('scaleOf: no flower further than its own width from its nearest neighbour (no holes)', () => {
  for (const [name, packed] of SCALED_CASES) {
    const flowers = ownSized(packed);
    for (const h of flowers) {
      const gap = Math.min(...flowers.filter(o => o !== h).map(o => dist(h.head, o.head) - h.size / 2 - o.size / 2));
      assert.ok(gap <= h.size, `${name}: #${h.id} is ${gap.toFixed(1)} from its neighbour, wider than ${h.size.toFixed(1)}`);
    }
  }
});

test('scaleOf: domePackHeads gives each head its scaled size; domePackRadius grows with the scaled area', () => {
  const { domePackRadius, domePackSphere, DOME_PACK_STAGE_CAP, DOME_PACK_DOME, DOME_PACK_SINK } = require('../js/dome-pack.js');
  const [, packed] = SCALED_CASES[0];
  for (const h of scaledHeads(packed)) {
    const s = packed.stems.find(x => x.id === h.id);
    assert.ok(Math.abs(h.size - scaledOf(s)) < 1e-9, `#${h.id}: ${h.size} vs ${scaledOf(s)}`);
  }
  const stems = stemsOf({ rose_red: 51 });
  const big = domePackRadius(stems, kinds, headSize, () => 1.1), small = domePackRadius(stems, kinds, headSize, () => .9);
  assert.ok(small < domePackRadius(stems, kinds, headSize) && domePackRadius(stems, kinds, headSize) < big);
  assert.equal(domePackRadius(stems, kinds, headSize, () => 1), domePackRadius(stems, kinds, headSize));
  assert.equal(packed.R, domePackSphere(packed.stems, kinds, headSize, scaleOf));
});

test('scaleOf after an edit: dropSwap / insert / remove keep heads from cutting through each other with scaled sizes', () => {
  const opts = { headSize, scaleOf };
  for (const [name, packed] of SCALED_CASES.filter(([n]) => n.endsWith('seed 1'))) {
    const flowers = packed.stems.filter(isFlower);
    const added = { id: 999, kind: 'rose_red', rot: 0, manual: false, az: 0, tilt: 0 };
    assertScaledOverlap(`${name} insert`, domePack([...packed.stems, added], kinds, { ...opts, from: packed.stems }));
    assertScaledOverlap(`${name} remove`, domePack(packed.stems.filter(s => s !== flowers[10]), kinds, { ...opts, from: packed.stems }));
    const [a, b] = [flowers[3], flowers[20]];
    const swapped = packed.stems.map(s => (s === a ? { ...s, az: b.az, tilt: b.tilt, manual: true } : s === b ? { ...s, az: a.az, tilt: a.tilt, manual: true } : s));
    assertScaledOverlap(`${name} dropSwap`, domePack(swapped, kinds, { ...opts, from: swapped, fixed: new Set([a.id]) }));
  }
});

/* «Листья (питтоспорум)» from the real catalogue */
const { wrapGeomPaperShape, wrapGeomHeadPoints, WRAP_GEOM_GREEN_SINK } = require('../js/wrap-geom.js');
const { HEAD_SHAPES } = require('../js/head-shapes-data.js');

const LEAF = 'leaf_pitt', LEAF_POKE_TOLERANCE = .005;   // × R, as the other checks
const leafStage = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68, headPow: 1 });
const azimuth = (x, z) => Math.atan2(z, x);

test('15 leaves on 5 roses: every sprig is in a gap or the collar, none poke through the paper after seating', () => {
  assert.ok(HEAD_SHAPES[LEAF], 'the sprig has a head shape');
  const items = { rose_red: 5, [LEAF]: 15 };
  for (const seed of [1, 2, 3]) {
    const { R, heads } = leafStage.layout3d(leafStage.arrange(stemsOf(items), seed));
    const sprigs = heads.filter(h => h.kind === LEAF), roses = heads.filter(h => !h.filler);
    assert.equal(sprigs.length, 15);
    assert.equal(roses.length, 5);
    const shape = wrapGeomPaperShape(heads, R);
    sprigs.forEach(h => {
      assert.ok(Object.values(h.head).every(Number.isFinite) && h.size > 0, `seed ${seed}: sprig #${h.id} is finite`);
      const deep = Math.max(0, ...wrapGeomHeadPoints([h])
        .filter(p => Math.hypot(p.x, p.z) > shape.radiusAt(p.y, azimuth(p.x, p.z)) + LEAF_POKE_TOLERANCE * R)
        .map(p => (shape.edgeAt(azimuth(p.x, p.z)) - WRAP_GEOM_GREEN_SINK * R - p.y) / R));
      assert.equal(deep, 0, `seed ${seed}: sprig #${h.id} pokes ${deep.toFixed(3)} R through the paper`);
    });
    /* each sprig is in a gap (inside the flowers' rim) or in the collar (past it) */
    const rim = Math.max(...leafStage.arrange(stemsOf(items), seed).filter(s => s.kind !== LEAF).map(s => s.tilt));
    const inGap = leafStage.arrange(stemsOf(items), seed).filter(s => s.kind === LEAF && s.tilt < rim + 5).length;
    const collar = 15 - inGap;
    assert.ok(inGap > 0 && collar > 0, `seed ${seed}: ${inGap} in gaps, ${collar} in the collar`);
  }
});

test('no leaves ordered, none on the stage: layout3d heads contain leaf_pitt only when the stems do', () => {
  const without = leafStage.layout3d(leafStage.arrange(stemsOf({ rose_red: 5, eucalyptus: 2 }), 1)).heads;
  assert.equal(without.filter(h => h.kind === LEAF).length, 0);
  const withLeaves = leafStage.layout3d(leafStage.arrange(stemsOf({ rose_red: 5, [LEAF]: 3 }), 1)).heads;
  assert.equal(withLeaves.filter(h => h.kind === LEAF).length, 3);
  assert.equal(withLeaves.length, 8);
});
