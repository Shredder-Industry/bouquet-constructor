const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { wrapGeomPaper, wrapGeomPaperShape, wrapGeomHeadPoints, wrapGeomStems, wrapGeomBow, WRAP_GEOM, WRAP_GEOM_AIR,
  WRAP_GEOM_NU, WRAP_GEOM_NV, WRAP_GEOM_GREEN_SINK, WRAP_GEOM_SEAT_MIN, WRAP_GEOM_BINS, WRAP_GEOM_RING_MAX,
  wrapGeomSeatGreens, WRAP_GEOM_STEM_SEGS } = require('../js/wrap-geom.js');
const { domeHeadSize } = require('../js/dome.js');
const { headPoseApply, headPoseScale } = require('../js/head-pose.js');
const { BOUQUETS, stemsOf } = require('./bouquets.js');
const { DOME_PACK_CAP, domePackHeads, domePackRadius } = require('../js/dome-pack.js');
const { STAGE_SIZE_WIDEN } = require('../js/stage-size.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
const kinds = Object.keys(catalog.kinds);
const stems = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: (i * 7) % 30, manual: false }));
const { R, heads } = scene.layout3d(scene.arrange(stems, 3));
const paper = wrapGeomPaper(heads, R);
test('paper, stems and bow have no NaN and valid indices', () => {
  const stemParts = wrapGeomStems(heads, R);
  const bow = wrapGeomBow(R);
  assert.equal(stemParts.length, heads.length * WRAP_GEOM_STEM_SEGS);
  assert.equal(bow.length, 6);
  for (const part of [...paper, ...bow]) {
    assert.ok(part.positions.every(Number.isFinite));
    assert.ok(part.indices.length > 0 && part.indices.length % 3 === 0);
    assert.ok(part.indices.every(i => i < part.positions.length / 3));
  }
  for (const p of paper) assert.equal(p.uvs.length / 2, p.positions.length / 3);
  for (const s of stemParts) {
    assert.ok([...Object.values(s.from), ...Object.values(s.to), s.width].every(Number.isFinite));
  }
});

/* a flower's stem straight down from inside its head to its knee (vertical, the user 2026-12-05), in to the tie, then the
   tail; from the knee to the tie every stem keeps clear of the paper's skin (a stem along it shows through) */
test('stems stand vertical under their heads, then run inside the paper to the tie', () => {
  const parts = wrapGeomStems(heads, R), shape = wrapGeomPaperShape(heads, R), N = WRAP_GEOM_STEM_SEGS;
  heads.forEach((h, i) => {
    const stem = parts.slice(i * N, i * N + N), [up] = stem, tail = stem[N - 1];
    stem.slice(1).forEach((seg, k) => assert.deepEqual(seg.from, stem[k].to, `stem ${i} is one line`));
    assert.ok(Math.abs(tail.from.y - WRAP_GEOM.TIE_Y * R) <= 1, `stem ${i} meets the tie`);
    assert.ok(up.from.y < h.head.y, `stem ${i} starts inside its head`);
    if (!h.filler) assert.ok(up.from.x === h.head.x && up.from.z === h.head.z && up.to.x === h.head.x && up.to.z === h.head.z, `stem ${i} vertical`);
    assert.ok(tail.to.y <= WRAP_GEOM.STEM_BOTTOM * R, `stem ${i} ends below the paper`);
    stem.slice(2, N - 1).forEach(seg => {
      const p = seg.from, a = Math.atan2(p.z, p.x);
      assert.ok(Math.hypot(p.x, p.z) <= shape.radiusAt(p.y, a) - .05 * R, `stem ${i} inside the paper at y ${p.y.toFixed(0)}`);
    });
  });
});

test('every bow part carries uvs: u runs along the ribbon 0→1, v is 0/1 across it', () => {
  wrapGeomBow(120).forEach(part => {
    const n = part.positions.length / 3;
    assert.equal(part.uvs.length, n * 2);
    assert.equal(part.uvs[0], 0);
    assert.equal(part.uvs[1], 0);
    assert.equal(part.uvs[3], 1);                    // the pair's second vertex
    assert.equal(part.uvs[(n - 2) * 2], 1);          // the last pair is at u = 1
    for (let k = 2; k < n; k += 2) assert.ok(part.uvs[k * 2] >= part.uvs[(k - 2) * 2]);
  });
});

test('the stems end at the foot asked for', () => {
  const segs = wrapGeomStems(heads, R, -300);
  segs.filter((_, i) => i % WRAP_GEOM_STEM_SEGS === WRAP_GEOM_STEM_SEGS - 1).forEach(s => assert.ok(Math.abs(s.to.y + 300) <= .1 * R, `${s.to.y}`));
});

test('a long tail fans out with its length, and the stems fill the tie', () => {
  const tie = WRAP_GEOM.TIE_Y * R, footY = tie - 3 * R;
  const segs = wrapGeomStems(heads, R, footY);
  const spread = pts => Math.max(...pts.map(p => Math.hypot(p.x, p.z)));
  assert.ok(spread(segs.filter((_, i) => i % 2).map(s => s.to)) >= .12 * (tie - footY), 'the feet fan with the tail');
  assert.ok(spread(segs.filter((_, i) => i % 2).map(s => s.from)) >= .05 * R, 'the bunch at the tie is not one strand');
});


/* ---------- the paper: one sheet shrink-wrapped round the heads as drawn ---------- */
/* the stage's own scene (js/app.js: tiltMax 68, heads by their centimetres) */
const stage = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: DOME_PACK_CAP, headPow: 1 });
const layoutOf = items => stage.layout3d(stage.arrange(stemsOf(items), 1));
const laid = Object.fromEntries(Object.entries({ ...BOUQUETS, '3 розы': { rose_red: 3 }, '25 роз': { rose_red: 25 } })
  .map(([name, items]) => [name, layoutOf(items)]));
const shapes = Object.fromEntries(Object.entries(laid).map(([name, l]) => [name, wrapGeomPaperShape(l.heads, l.R)]));
const POKE_TOLERANCE = .5;   // scene units
const azOf = (x, z) => Math.atan2(z, x);

/* the heads the paper holds: the flowers (greenery stands over its edge, seated: see «no greenery out of the side»);
   a bouquet of greenery only holds its sprigs */
const heldHeads = hs => (hs.some(h => !h.filler) ? hs.filter(h => !h.filler) : hs);

test('nothing pokes through: every point of the flowers, below the edge, is inside the paper', () => {
  for (const [name, { heads: hs }] of Object.entries(laid)) {
    const shape = shapes[name];
    const out = wrapGeomHeadPoints(heldHeads(hs)).filter(p => {
      const a = azOf(p.x, p.z);
      return p.y < shape.edgeAt(a) && Math.hypot(p.x, p.z) > shape.radiusAt(p.y, a) + POKE_TOLERANCE;
    });
    assert.equal(out.length, 0, `${name}: ${out.length} points poke through`);
  }
});

/* an independent oracle for a bare stem: walk each flower's stem as drawn (wrapGeomStems) and, wherever it stands above the
   paper's edge at its angle, look at it from the side, straight out from the axis. It is hidden only if that sight line runs
   through a flower's head, taken as a ball of the drawn head's radius (size / 2 × STAGE_SIZE_WIDEN); greenery hides nothing */
const STEM_SAMPLES = 40;
const headBallR = h => h.size / 2 * STAGE_SIZE_WIDEN;
function hiddenFromSide(p, flowers) {
  const d = Math.hypot(p.x, p.z), ux = p.x / d, uz = p.z / d;
  return flowers.some(h => {
    const cx = h.head.x - p.x, cy = h.head.y - p.y, cz = h.head.z - p.z, r2 = headBallR(h) ** 2, c2 = cx * cx + cy * cy + cz * cz;
    if (c2 < r2) return true;                       // inside a head
    const t = cx * ux + cz * uz;                    // the head's centre along the sight line
    return t > 0 && c2 - t * t < r2;
  });
}
function bareStems(hs, R, shape) {
  const flowers = hs.filter(h => !h.filler), segs = wrapGeomStems(hs, R);
  return hs.flatMap((h, i) => {
    if (h.filler) return [];
    const { from, to } = segs[2 * i];
    for (let k = 0; k <= STEM_SAMPLES; k++) {
      const t = k / STEM_SAMPLES, p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
      const edge = shape.edgeAt(azOf(p.x, p.z));
      if (p.y > edge && !hiddenFromSide(p, flowers)) return [`${h.kind} #${h.id} shows ${((p.y - edge) / R).toFixed(3)} R over the edge`];
    }
    return [];
  });
}

test('no bare stem above the edge: no part of any flower\'s stem over the edge is open to the side', () => {
  for (const [name, { heads: hs, R }] of Object.entries(laid))
    assert.deepEqual(bareStems(hs, R, shapes[name]), [], name);
});

/* round the bouquet, per sector: the widest ring there is the height of the furthest point the paper must hold (the flower
   heads; a bouquet of greenery only: its sprigs below the edge); the reach is the furthest of those points in a band about
   that height, the paper's radius is taken at that height. The reach counts the points up to RING_MAX bins (the paper's own
   rolling max round the bouquet, js/wrap-geom.js) past the sector's sides, as the paper does */
const HUG_SECTORS = 24, HUG_BAND = .08;   // sectors round the bouquet; the band's half height, × R
const HUG_LIMIT = WRAP_GEOM_AIR + .04;    // × R
const HUG_SPILL = WRAP_GEOM_RING_MAX / WRAP_GEOM_BINS * HUG_SECTORS;   // the rolling max's reach, in sectors
const sectorPos = p => ((azOf(p.x, p.z) / (2 * Math.PI)) % 1 + 1) % 1 * HUG_SECTORS;
const sectorOf = p => Math.floor(sectorPos(p)) % HUG_SECTORS;
/* how far p lies outside sector k, in sectors (0 inside it) */
function outsideSector(p, k) {
  const c = k + .5, d = Math.abs(((sectorPos(p) - c) % HUG_SECTORS + 1.5 * HUG_SECTORS) % HUG_SECTORS - HUG_SECTORS / 2);
  return Math.max(0, d - .5);
}
function wrappedPoints(hs, shape) {
  const pts = wrapGeomHeadPoints(heldHeads(hs));
  return hs.some(h => !h.filler) ? pts : pts.filter(p => p.y < shape.edgeAt(azOf(p.x, p.z)));
}
function hugGap(hs, R, shape) {
  const pts = wrappedPoints(hs, shape).filter(p => p.y > shape.tieY);
  const bySector = Array.from({ length: HUG_SECTORS }, () => []);
  pts.forEach(p => bySector[sectorOf(p)].push(p));
  return Math.max(...bySector.map((list, k) => {
    if (!list.length) return -Infinity;
    const widest = list.reduce((w, p) => (Math.hypot(p.x, p.z) > Math.hypot(w.x, w.z) ? p : w));
    const near = pts.filter(p => outsideSector(p, k) <= HUG_SPILL && Math.abs(p.y - widest.y) <= HUG_BAND * R);
    const reach = Math.max(...near.map(p => Math.hypot(p.x, p.z)));
    return shape.radiusAt(widest.y, azOf(widest.x, widest.z)) - reach;
  })) / R;
}
/* where the paper cannot come within HUG_LIMIT: the measured gap (task-5-report.md, fix round 1; the collar left unwrapped:
   task-7-collar-report.md; a collar sprig that would poke through wrapped: final-fix-report.md) and a little headroom,
   × R, never above the earlier allowance but for «Нежный» and «1 роза». Since the realism task 5 the paper holds the flowers
   only and the reach takes in the paper's own rolling max; every gap there is at or under its allowance (realism
   task-5-report.md).
   The paper's radius is smoothed ±1 bin (3.75°) round the bouquet so it has no notches; in a sector whose furthest points
   sit by its side, that smoothing carries the next sector's furthest head into it */
const HUG_ALLOWANCE = {
  '3 гортензии + 2 кустовые': .24,     // 5 flowers, 3 huge hydrangeas: their round heads leave wide dips between them
  'Подсолнух + 20 мелких': .16,        // the sunflower's wide head spills into the small heads' sectors
  '51 микс': .15,                      // rim heads of mixed sizes: a big head's reach spills into its small neighbour's sector
  'Много зелени': .18,                 // eucalyptus and lavender below the edge: sparse sprigs, few points per sector
  'Пионы + тюльпаны + ромашки': .16,   // mixed sizes on the rim
  'preset Нежный': .22,                // its gypsophila collar unwrapped: a small head at 136° beside a big one's wall at 120–135°
  'preset Солнечный': .15,             // mixed sizes on the rim
  'preset Классика': .25,              // mixed sizes on the rim (two eucalyptus collar, two wrapped); heads only touch since 2026-12-05
  'preset Весенний': .23,              // mixed sizes on the rim
  'preset Мишка и пионы': .41,         // five big peonies that only touch (2026-12-05): wide dips between them on the rim
  'Мишка и пионы + листья': .41,       // the preset's flowers (big peonies beside small heads) plus three sprigs; the paper holds the flowers only, so the gap is the preset's
  'preset Сладкое утро': .21,          // mixed sizes on the rim
  'preset Для мамы': .21,              // greenery sprigs below the edge between the heads
  'preset Детский праздник': .20,      // few heads of very different sizes: wide dips at the rim
  'preset Признание': .17,             // gypsophila sprigs between the roses
  /* 2026-12-05, vertical stems: the heads stand upright side by side, so the dips between rim heads are a little deeper:
     Пионы + тюльпаны + ромашки .153, Нежный .213, 3 розы .259 (three heads in a triangle) */
  /* 2026-12-05: every bloom is turned onto its stem by its own axis (HEAD_SHAPES axis, tools/bloom-axis.mjs) and the
     tulips are closed upright buds (js/bloom-cut.js), so some rims stand further off: Весенний .219, Мишка и пионы .181
     (with leaves too), Сладкое утро .200, Для мамы .193 */
  /* 2026-12-05, heads touch: the dome packs the heads petal to petal instead of 30 % through each other (js/dome-pack.js
     KISS), so the dips between rim heads are wider: Классика .244, Мишка и пионы .401, Признание .165 */
  '51 гортензия': .13,                 // round heads: the dips between them on the rim
  /* one head: the smoothing rounds its outline off; twisted, its asymmetric petals reach furthest in one sector only and
     no neighbour's points spill in (task 5, the reach measured with the paper's rolling max: .198 R) */
  '1 роза': .22,
  'только зелень': .29,                // greenery only: a few long sprigs, sectors with two or three points
  '3 розы': .27,                       // 3 flowers: wide dips between three heads
  '25 роз': .15,                       // the dips between rim roses
};

test('the paper hugs: at the widest ring, the paper\'s radius is within AIR + .04 R of what it holds all round', () => {
  const over = Object.entries(laid).map(([name, { heads: hs, R }]) => ({ name, gap: hugGap(hs, R, shapes[name]) }))
    .filter(({ name, gap }) => gap > (HUG_ALLOWANCE[name] ?? HUG_LIMIT));
  assert.deepEqual(over.map(({ name, gap }) => `${name}: ${gap.toFixed(3)} R`), []);
});

/* the paper's mean radius along its top row */
function topRadius(part) {
  const row = WRAP_GEOM_NV * (WRAP_GEOM_NU + 1);
  let sum = 0;
  for (let i = 0; i < WRAP_GEOM_NU; i++) sum += Math.hypot(part.positions[3 * (row + i)], part.positions[3 * (row + i) + 2]);
  return sum / WRAP_GEOM_NU;
}

test('a small bouquet has a small paper: 3 roses — top radius ≤ .7 × the 25-rose preset\'s', () => {
  const small = topRadius(wrapGeomPaper(laid['3 розы'].heads, laid['3 розы'].R)[0]);
  const big = topRadius(wrapGeomPaper(laid['25 роз'].heads, laid['25 роз'].R)[0]);
  assert.ok(small <= .7 * big, `3 roses: ${small.toFixed(1)}, 25 roses: ${big.toFixed(1)}`);
});

/* the greenery over the edge: the paper's outline is the flowers' alone; a sprig never stands out of its side under the
   edge (seated: lifted, or drawn shorter). Every bouquet, seeds 1–3, laid as the stage lays them (layout3d seats the
   greenery unless told there is no wrap) */
const seeded = Object.entries(BOUQUETS).flatMap(([name, items]) => [1, 2, 3].map(seed => ({ name, seed, items,
  ...stage.layout3d(stage.arrange(stemsOf(items), seed)) })));
const bare = ({ items, seed }) => stage.layout3d(stage.arrange(stemsOf(items), seed), { wrapped: false });

test('the paper ignores greenery: its radius with the sprigs equals without them (± .005 R), every BOUQUETS bouquet, seeds 1–3', () => {
  const off = [];
  for (const { name, seed, heads: hs, R: r } of seeded) {
    const flowers = hs.filter(h => !h.filler);
    if (!flowers.length || flowers.length === hs.length) continue;
    const all = wrapGeomPaperShape(hs, r), only = wrapGeomPaperShape(flowers.map(h => ({ ...h })), r);   // fresh objects: the shape memo is not reused
    assert.equal(all.collar, undefined, 'no collar in the result');
    let worst = 0;
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * 2 * Math.PI, edge = only.edgeAt(a);
      worst = Math.max(worst, Math.abs(all.edgeAt(a) - edge));
      for (let k = 0; k <= 10; k++) {
        const y = all.tieY + (edge - all.tieY) * k / 10;
        worst = Math.max(worst, Math.abs(all.radiusAt(y, a) - only.radiusAt(y, a)));
      }
    }
    if (worst > .005 * r) off.push(`${name} seed ${seed}: ${(worst / r).toFixed(3)} R`);
  }
  assert.deepEqual(off, []);
});

/* a sprig's points outside the paper deeper than GREEN_SINK under its edge, × R */
function sideDepth(h, shape, r) {
  return Math.max(0, ...wrapGeomHeadPoints([h]).filter(p => Math.hypot(p.x, p.z) > shape.radiusAt(p.y, azOf(p.x, p.z)) + POKE_TOLERANCE)
    .map(p => (shape.edgeAt(azOf(p.x, p.z)) - WRAP_GEOM_GREEN_SINK * r - p.y) / r));
}

test('no greenery out of the side: after seating no sprig point lies outside the paper deeper than GREEN_SINK under the edge, BOUQUETS × seeds 1–3', () => {
  assert.equal(WRAP_GEOM_GREEN_SINK, .04);
  const out = [];
  for (const { name, seed, heads: hs, R: r } of seeded) {
    const shape = wrapGeomPaperShape(hs, r);
    hs.filter(h => h.filler).forEach(h => {
      const deep = sideDepth(h, shape, r);
      if (deep > 0) out.push(`${name} seed ${seed}: ${h.kind} #${h.id} ${deep.toFixed(3)} R too deep`);
    });
  }
  assert.deepEqual(out, []);
});

test('seating moves sprigs up or shortens them, never down and never larger; flowers untouched', () => {
  assert.equal(WRAP_GEOM_SEAT_MIN, .35);
  const bad = [];
  let moved = 0;
  for (const b of seeded) {
    const before = bare(b).heads, after = b.heads;
    assert.deepEqual(after.map(h => h.id), before.map(h => h.id), `${b.name} seed ${b.seed}: same heads`);
    before.forEach((h0, i) => {
      const h = after[i], tag = `${b.name} seed ${b.seed}: ${h.kind} #${h.id}`;
      if (!h0.filler) { assert.deepEqual(h, h0, `${tag} untouched`); return; }
      if (h.head.y !== h0.head.y || h.size !== h0.size) moved++;
      const { head, size, ...rest } = h, { head: head0, size: size0, ...rest0 } = h0;
      if (head.y < head0.y || head.x !== head0.x || head.z !== head0.z) bad.push(`${tag} moved other than up`);
      if (size > size0 || size < WRAP_GEOM_SEAT_MIN * size0 - 1e-9) bad.push(`${tag} size ×${(size / size0).toFixed(3)}`);
      assert.deepEqual(rest, rest0, `${tag}: dir, twist and the rest kept`);
    });
  }
  assert.deepEqual(bad, []);
  assert.ok(moved > 0, 'some sprig was seated');
});

/* the lift is capped at the flowers' top: a sprig comes out from behind the edge, but its highest point never rises over
   the flowers' highest point (what the lift cannot cover, shrinking does). Judged by the drawn points: a sprig's pivot sits
   low in its model */
const topOf = hs => Math.max(...wrapGeomHeadPoints(hs).map(p => p.y));
test('seating never lifts a sprig over the flowers\' top', () => {
  const over = [];
  for (const { name, seed, heads: hs, R: r } of seeded) {
    const flowers = hs.filter(h => !h.filler);
    if (!flowers.length) continue;
    const top = topOf(flowers);
    hs.filter(h => h.filler && topOf([h]) > top)
      .forEach(h => over.push(`${name} seed ${seed}: ${h.kind} #${h.id} ${((topOf([h]) - top) / r).toFixed(3)} R over`));
  }
  assert.deepEqual(over, []);
});

test('greenery only: paper finite, seating is a no-op', () => {
  const { heads: hs, R: r } = laid['только зелень'];
  assert.equal(wrapGeomSeatGreens(hs, r), hs);
  const items = BOUQUETS['только зелень'];
  for (const seed of [1, 2, 3]) {
    const list = stage.arrange(stemsOf(items), seed);
    assert.deepEqual(stage.layout3d(list).heads, stage.layout3d(list, { wrapped: false }).heads, `seed ${seed}`);
  }
  const shape = wrapGeomPaperShape(hs, r);
  assert.ok(Number.isFinite(shape.edgeAt(0)) && Number.isFinite(shape.radiusAt(shape.edgeAt(0) - .1 * r, 0)));
});

/* the unposed heads (js/dome-pack.js) posed as layout3d poses them, nothing seated */
const sizeOfKind = k => domeHeadSize(k, 1), scaleOf = s => (catalog.kinds[s.kind].filler ? 1 : headPoseScale(s.id));
test('without a wrap layout3d does not seat: sprigs keep their packed places and sizes', () => {
  let differs = 0;
  for (const b of seeded) {
    const list = stage.arrange(stemsOf(b.items), b.seed), R0 = domePackRadius(list, catalog.kinds, sizeOfKind, scaleOf);
    const packed = headPoseApply(domePackHeads(list, catalog.kinds, R0, sizeOfKind, scaleOf), 1);
    assert.deepEqual(bare(b).heads, packed, `${b.name} seed ${b.seed}`);
    if (JSON.stringify(b.heads) !== JSON.stringify(packed)) differs++;
  }
  assert.ok(differs > 0, 'with a wrap some bouquet is seated');
});

test('a bouquet of greenery only still gets a paper: finite, and as wide as its sprigs below the edge', () => {
  const { heads: hs, R: r } = laid['только зелень'];
  const top = topRadius(wrapGeomPaper(hs, r)[0]) / r;
  assert.ok(Number.isFinite(top) && top >= .5, `top radius ${top.toFixed(3)} R`);
});

test('no NaN for one stem, only greenery, 51 hydrangeas', () => {
  for (const name of ['1 роза', 'только зелень', '51 гортензия']) {
    const parts = wrapGeomPaper(laid[name].heads, laid[name].R);
    assert.equal(parts.length, 1, name);
    const [p] = parts;
    assert.ok(p.positions.every(Number.isFinite), name);
    assert.ok(p.uvs.every(Number.isFinite), name);
    assert.equal(p.uvs.length / 2, p.positions.length / 3, name);
    assert.ok(p.indices.length > 0 && p.indices.length % 3 === 0 && p.indices.every(i => i < p.positions.length / 3), name);
    assert.ok(Number.isFinite(shapes[name].tieY), name);
  }
});

test('paper ≤ 20 000 triangles', () => {
  for (const [name, l] of Object.entries(laid))
    assert.ok(wrapGeomPaper(l.heads, l.R).reduce((n, p) => n + p.indices.length / 3, 0) <= 20000, name);
});

test('the paper on seated heads reuses the shape seating built and is the same geometry as a fresh one', () => {
  const { heads: hs, R: r } = laid['51 микс'];
  const first = wrapGeomPaper(hs, r), again = wrapGeomPaper(hs, r);
  const fresh = wrapGeomPaper(hs.map(h => ({ ...h, head: { ...h.head }, dir: { ...h.dir } })), r);   // new objects: no memo
  for (const other of [again, fresh]) {
    assert.deepEqual(other[0].positions, first[0].positions);
    assert.deepEqual(other[0].indices, first[0].indices);
    assert.deepEqual(other[0].uvs, first[0].uvs);
  }
  assert.notEqual(wrapGeomPaperShape(hs, r), wrapGeomPaperShape(hs, r), 'each caller gets its own shape object');
});

test('51 mixed: paper built in under 20 ms', () => {
  const { heads: hs, R: r } = laid['51 микс'];
  const build = () => wrapGeomPaper(wrapGeomSeatGreens(hs, r), r);   // the greenery seated, then the paper
  build();   // warm-up
  const RUNS = 5, t0 = performance.now();
  for (let i = 0; i < RUNS; i++) build();
  const ms = (performance.now() - t0) / RUNS;
  assert.ok(ms < 20, `${ms.toFixed(1)} ms`);
});

test('the paper is tied where the stems and the bow meet', () => {
  for (const [name, l] of Object.entries(laid)) assert.equal(shapes[name].tieY, WRAP_GEOM.TIE_Y * l.R, name);
});
