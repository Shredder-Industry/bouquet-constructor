/* The wrapped bouquet's geometry for the WebGL stage: one paper sheet shrink-wrapped round the heads, bare stems below the
   tie, a satin band and bow. Pure functions that return typed arrays (no three.js: js/stage3d/wrap.js builds the meshes), so
   they run in Node tests. Units: the dome's scene units, Y up, the binding at 0, the front (towards the side camera) is +Z;
   sizes are fractions of the dome radius R. Classic script, see js/dome.js; it reads HEAD_SHAPES (js/head-shapes-data.js),
   headShapePoints (js/head-shape.js) and STAGE_SIZE_WIDEN (js/stage-size.js) when called, not when loaded. */

const WRAP_GEOM_TIE_Y = (typeof SPIRAL_SPIKE_TIE !== "undefined" ? SPIRAL_SPIKE_TIE : -.85), WRAP_GEOM_TIE_R = .085;   // SPIKE: ?spiral=1 moves the tie   // where the ribbon binds the bunch, how thick the bunch is there
const WRAP_GEOM_PAPER_BOTTOM = -.93;                    // the paper gathers just under the tie
const WRAP_GEOM_STEM_BOTTOM = -1.6;                     // bare stems below
const WRAP_GEOM_BUNCH = .07;                            // × R: how far a stem sits from the axis at the tie (inside TIE_R)
const WRAP_GEOM_STEM_IN = .3;                           // × a head's size: a stem starts this far under its head's centre
const WRAP_GEOM_KNEE = .7;                              // × a head's size: the vertical stem turns in to the tie this far under it
const WRAP_GEOM_STEM_PAD = .06;                            // × R: a stem below a flower's base keeps this far inside the paper (it shows through otherwise)
const WRAP_GEOM_STEM_RUN = 4;                           // segments from a stem's knee to the tie
const WRAP_GEOM_STEM_SEGS = WRAP_GEOM_STEM_RUN + 2;     // a stem's segments: head to knee, the run, the tail
const WRAP_GEOM_FOOT_FAN = .12, WRAP_GEOM_TAIL_FAN = .14;  // the feet's spread: × R, or × the tail's length if longer
const WRAP_GEOM = { TIE_Y: WRAP_GEOM_TIE_Y, STEM_BOTTOM: WRAP_GEOM_STEM_BOTTOM };

/* The paper (the arrangement spike the user approved, docs/mockups/arrangement-trial/wrap-hug.js on spike/arrangement):
   - the flowers' outline is the heads as drawn: their models' points (HEAD_SHAPES), a ball for a kind without one;
   - at every angle round the bouquet and every height, how far out the flowers reach. From the tie the paper runs straight
     to that outline (the hull seen from the side), stands up along the widest heads and never leans in over them;
   - one sheet all round, no corners: its edge is a smooth wave at the heads' waist, a little lower at the front (+Z);
     soft folds run up from the tie, only ever outwards. */
const WRAP_GEOM_BINS = 96, WRAP_GEOM_LEVELS = 40;       // angles round the bouquet × heights the outline is sampled at
const WRAP_GEOM_AIR = (typeof SPIRAL_SPIKE_AIR !== 'undefined' ? SPIRAL_SPIKE_AIR : .05);   // SPIKE: ?spiral=1                              // × R: room between paper and heads
const WRAP_GEOM_WAIST = -.35;                           // the edge over the widest ring, × the mean head radius
const WRAP_GEOM_FRONT_DROP = .3;                        // the front edge this much lower (× mean head radius): faces show
const WRAP_GEOM_AIR_RISE = .35;                         // × R above the tie: the air grows to its full width
const WRAP_GEOM_SKIRT_FLARE = .35;                      // the paper under the tie opens this share of the tie's radius
const WRAP_GEOM_SPIKE_CLEAR = .05;                      // × a mean flower's size: the spike's paper off the outline
const WRAP_GEOM_FOLDS = 14, WRAP_GEOM_FOLD_DEPTH = .018;   // soft folds round the bouquet, × R deep
const WRAP_GEOM_RIM_TURN = .025;                        // × R: the rim turns out a little (up⁴)
const WRAP_GEOM_NU = 192, WRAP_GEOM_NV = 48;            // the sheet's grid: round the bouquet × from under the tie to the edge
const WRAP_GEOM_UV_U = 6, WRAP_GEOM_UV_V = 2.4;         // the paper texture's repeats round and up
const WRAP_GEOM_MIN_EDGE = .2;                          // × R above the tie: the edge never falls lower
const WRAP_GEOM_SPREAD_BINS = 0, WRAP_GEOM_SPREAD_LEVELS = 0;   // a point covers this many more neighbours (wrapGeomReach)
const WRAP_GEOM_RING_MAX = 1, WRAP_GEOM_RING_MEAN = 1;  // the radius round the bouquet: rolling max, then mean (± bins)
const WRAP_GEOM_EDGE_MAX = 6, WRAP_GEOM_EDGE_MEAN = 10; // the edge's height round the bouquet: the same, calmer
const WRAP_GEOM_BALL = { round: 12, up: 6 };            // a ball's samples for a head without a model shape
const WRAP_GEOM_NO_FLOWER_R = .3;                       // × R: the mean head radius of a bouquet of greenery only
/* the edge never shows a bare stem: over each flower on the rim (none further out in front of it) the edge stands this much
   above the point where its stem leaves its head, joined to the waist line with a soft max this wide */
const WRAP_GEOM_STEM_COVER = .03, WRAP_GEOM_EDGE_SOFT = .04;   // × R
/* those stem points spread round the bouquet: a rolling max then a mean, both ±this many bins (the max as wide as the
   mean keeps the floor above every stem point) */
const WRAP_GEOM_STEM_SMOOTH = 4;
const WRAP_GEOM_RIM_OVERLAP = .25;                      // × the two heads' sizes: a head further out this close hides one
/* the greenery stands over the paper's edge, never out of its side: the paper's outline is the flowers' alone, and a sprig
   that would stand outside the paper under its edge is seated (wrapGeomSeatGreens): lifted, then drawn shorter */
const WRAP_GEOM_GREEN_SINK = .04;   // × R: how deep under the edge a sprig point may stand outside the paper (a leaf tip)
/* the shortest a long rim sprig is drawn, × its own size: so short it neither pokes out of the paper's side nor stands over
   the flowers */
const WRAP_GEOM_SEAT_MIN = .35;
const WRAP_GEOM_SEAT_STEP = .9;     // a sprig still too deep after the lift shrinks by this factor a step

/* the globals of the scripts loaded around this one, or their modules in Node */
function wrapGeomDeps() {
  if (typeof HEAD_SHAPES !== 'undefined') return { HEAD_SHAPES, headShapePoints, STAGE_SIZE_WIDEN, STAGE_SIZE_FILLER_WIDEN };
  return { ...require('./head-shapes-data.js'), ...require('./head-shape.js'), ...require('./stage-size.js') };
}

/* a head drawn as a ball (size × the stage's widening) */
function wrapGeomBallPoints(h, widen) {
  const r = h.size / 2 * widen, out = [];
  for (let i = 0; i < WRAP_GEOM_BALL.round; i++) for (let j = 0; j <= WRAP_GEOM_BALL.up; j++) {
    const a = i / WRAP_GEOM_BALL.round * 2 * Math.PI, e = (j / WRAP_GEOM_BALL.up - .5) * Math.PI;
    out.push({ x: h.head.x + Math.cos(e) * Math.cos(a) * r, y: h.head.y + Math.sin(e) * r, z: h.head.z + Math.cos(e) * Math.sin(a) * r });
  }
  return out;
}

/** @param {{kind: string, head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean}[]} heads layout3d's heads
 * @returns {{x: number, y: number, z: number}[]} the points of every head as drawn (flowers and greenery), scene units */
function wrapGeomHeadPoints(heads) {
  const d = wrapGeomDeps();
  return heads.flatMap(h => (d.HEAD_SHAPES[h.kind] ? d.headShapePoints(h, d.HEAD_SHAPES[h.kind])
    : wrapGeomBallPoints(h, h.filler ? d.STAGE_SIZE_FILLER_WIDEN : d.STAGE_SIZE_WIDEN)));
}

const wrapGeomBinOf = a => ((Math.floor(((a / (2 * Math.PI)) % 1 + 1) % 1 * WRAP_GEOM_BINS)) + WRAP_GEOM_BINS) % WRAP_GEOM_BINS;
const wrapGeomRingIndex = (arr, b) => arr[(b + WRAP_GEOM_BINS) % WRAP_GEOM_BINS];

/* rolling mean / max round the bouquet, ±n bins */
function wrapGeomRingMean(arr, n) {
  return arr.map((_, b) => {
    let s = 0;
    for (let k = -n; k <= n; k++) s += wrapGeomRingIndex(arr, b + k);
    return s / (2 * n + 1);
  });
}
function wrapGeomRingMax(arr, n) {
  return arr.map((_, b) => {
    let m = -Infinity;
    for (let k = -n; k <= n; k++) m = Math.max(m, wrapGeomRingIndex(arr, b + k));
    return m;
  });
}

/* the heights the outline is sampled at: LEVELS rows from just above the tie to the top of the heads. levelPos(y) is y's
   place between the rows (the paper's radius is read between rows floor and floor + 1) */
function wrapGeomLevels(pts, R) {
  const yt = WRAP_GEOM_TIE_Y * R, rt = WRAP_GEOM_TIE_R * R;
  const top = pts.reduce((m, p) => Math.max(m, p.y), yt + WRAP_GEOM_MIN_EDGE * R);
  const ys = Array.from({ length: WRAP_GEOM_LEVELS }, (_, j) => yt + (top - yt) * (j + 1) / WRAP_GEOM_LEVELS);
  const levelPos = y => Math.max(0, Math.min(WRAP_GEOM_LEVELS - 1, (y - yt) / (top - yt) * WRAP_GEOM_LEVELS - 1));
  return { yt, rt, top, ys, levelPos };
}

/* angle a's place between the bins (a ring is read between bins floor and floor + 1) */
const wrapGeomBinPos = a => ((a / (2 * Math.PI)) % 1 + 1) % 1 * WRAP_GEOM_BINS - .5;

/* how far out the points reach at each angle and level. A point fills the two bins and the two rows the paper's radius is
   read between at its angle and height (wrapGeomRingAt, wrapGeomRadiusFn), so the paper read there never falls inside it;
   SPREAD more on each side */
function wrapGeomReach(pts, lv) {
  const reach = Array.from({ length: WRAP_GEOM_BINS }, () => new Float64Array(WRAP_GEOM_LEVELS));
  pts.forEach(p => {
    if (p.y <= lv.yt) return;
    const d = Math.hypot(p.x, p.z), b0 = Math.floor(wrapGeomBinPos(Math.atan2(p.z, p.x))), j0 = Math.floor(lv.levelPos(p.y));
    const jLo = Math.max(0, j0 - WRAP_GEOM_SPREAD_LEVELS), jHi = Math.min(WRAP_GEOM_LEVELS - 1, j0 + 1 + WRAP_GEOM_SPREAD_LEVELS);
    for (let b = b0 - WRAP_GEOM_SPREAD_BINS; b <= b0 + 1 + WRAP_GEOM_SPREAD_BINS; b++) {
      const col = reach[(b % WRAP_GEOM_BINS + WRAP_GEOM_BINS) % WRAP_GEOM_BINS];
      for (let j = jLo; j <= jHi; j++) if (d > col[j]) col[j] = d;
    }
  });
  return reach.map(col => Array.from(col));
}

/* one angle's hull: from the tie straight to the outline, then straight up past the widest ring. widestY is null where no
   head reaches */
function wrapGeomHullColumn(col, lv) {
  const { yt, rt, ys } = lv;
  const r = col.map((_, j) => {
    let most = Math.max(rt, col[j]);
    for (let k = j; k < WRAP_GEOM_LEVELS; k++) if (col[k] > 0) most = Math.max(most, rt + (col[k] - rt) * (ys[j] - yt) / (ys[k] - yt));
    return most;
  });
  const w = r.indexOf(Math.max(...r));
  return { r: r.map((x, j) => (j > w ? r[w] : x)), widestY: col.some(v => v > 0) ? ys[w] : null };
}

/* the edge's base height round the bouquet: the widest ring, smoothed; an angle no head reaches takes the mean of the rest */
function wrapGeomEdgeBase(hull, lv) {
  const known = hull.map(h => h.widestY).filter(y => y !== null);
  const fill = known.length ? known.reduce((s, y) => s + y, 0) / known.length : lv.yt;
  const widest = hull.map(h => (h.widestY === null ? fill : h.widestY));
  return wrapGeomRingMean(wrapGeomRingMax(widest, WRAP_GEOM_EDGE_MAX), WRAP_GEOM_EDGE_MEAN);
}

/* a ring's value at angle a, between its two nearest bins */
function wrapGeomRingAt(ring, a) {
  const f = wrapGeomBinPos(a), b0 = (Math.floor(f) + WRAP_GEOM_BINS) % WRAP_GEOM_BINS, t = f - Math.floor(f);
  return ring[b0] * (1 - t) + ring[(b0 + 1) % WRAP_GEOM_BINS] * t;
}

/* the paper's radius at (y, a) from the smoothed hull rows */
function wrapGeomRadiusFn(radius, lv, R, air = WRAP_GEOM_AIR * R) {
  const { yt, rt } = lv, bottom = WRAP_GEOM_PAPER_BOTTOM * R;
  return (y, a) => {
    if (y <= yt) return rt * (1 + WRAP_GEOM_SKIRT_FLARE * (yt - y) / (yt - bottom + 1e-6));
    const f = lv.levelPos(y), j = Math.floor(f), t = f - j;
    const r0 = wrapGeomRingAt(radius[j], a), r1 = wrapGeomRingAt(radius[Math.min(WRAP_GEOM_LEVELS - 1, j + 1)], a);
    return r0 + (r1 - r0) * t + air * Math.min(1, (y - yt) / (WRAP_GEOM_AIR_RISE * R));
  };
}

/* the hull of some points, one column per angle */
const wrapGeomHull = (pts, lv) => wrapGeomReach(pts, lv).map(col => wrapGeomHullColumn(col, lv));

/* the flowers on the rim: no other flower stands further out in front of them, so their stems could show over the paper */
function wrapGeomRimFlowers(flowers) {
  const d = h => Math.hypot(h.head.x, h.head.z), az = h => Math.atan2(h.head.z, h.head.x);
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  /* a head hides another only if it is close in height too: posed heads (sunk inward, leaning) stand at their own heights */
  /* SPIKE (?spiral=1): the stems run in to the tie, so only the outermost heads' stems can show; heights don't matter */
  const spiral = typeof SPIRAL_SPIKE_ROUND !== 'undefined';
  return flowers.filter(h => !flowers.some(o => o !== h && d(o) > d(h)
    && apart(az(o), az(h)) * d(h) < (h.size + o.size) * WRAP_GEOM_RIM_OVERLAP
    && (spiral || Math.abs(o.head.y - h.head.y) < (h.size + o.size) * WRAP_GEOM_RIM_OVERLAP)));
}

/* the lowest the edge may be at each angle: just above the rim flowers' stems where they leave their heads */
function wrapGeomStemFloor(flowers, R) {
  const floor = new Array(WRAP_GEOM_BINS).fill(-Infinity);
  wrapGeomRimFlowers(flowers).forEach(h => {
    const x = h.head.x - h.dir.x * h.size / 2, y = h.head.y - h.dir.y * h.size / 2, z = h.head.z - h.dir.z * h.size / 2;
    const b = wrapGeomBinOf(Math.atan2(z, x));
    floor[b] = Math.max(floor[b], y + WRAP_GEOM_STEM_COVER * R);
  });
  return wrapGeomRingMean(wrapGeomRingMax(floor, WRAP_GEOM_STEM_SMOOTH), WRAP_GEOM_STEM_SMOOTH);
}

/* the edge's height at each bin: the heads' waist, lower at the front (+Z), never under a rim flower's stem */
function wrapGeomEdgeRing(flowers, flowerPts, lv, R) {
  const rMean = flowers.length ? flowers.reduce((s, h) => s + h.size / 2, 0) / flowers.length : WRAP_GEOM_NO_FLOWER_R * R;
  const base = wrapGeomEdgeBase(wrapGeomHull(flowerPts, lv), lv), floor = wrapGeomStemFloor(flowers, R);
  const k = WRAP_GEOM_EDGE_SOFT * R;
  /* SPIKE (?spiral=1): no front drop, the edge stands as high in front as round the back (the paper hugs the dome) */
  const frontDrop = typeof SPIRAL_SPIKE_ROUND !== 'undefined' ? 0 : WRAP_GEOM_FRONT_DROP;
  const softMax = (a, b) => (b === -Infinity ? a : (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2);
  const ring = base.map((y, b) => {
    const a = (b + .5) / WRAP_GEOM_BINS * 2 * Math.PI;
    const waist = y + WRAP_GEOM_WAIST * rMean - frontDrop * rMean * Math.max(0, Math.sin(a));   // +Z is the front
    return Math.max(lv.yt + WRAP_GEOM_MIN_EDGE * R, softMax(waist, floor[b]));
  });
  /* SPIKE (?spiral=1): the edge's ups and downs flattened toward its mean, an even rim */
  const roundK = typeof SPIRAL_SPIKE_ROUND !== 'undefined' ? SPIRAL_SPIKE_ROUND : 0;
  if (!(roundK > 0)) return ring;
  const mean = ring.reduce((t, y) => t + y, 0) / ring.length;
  /* and lifted by the bouquet's size: a few flowers stand deep in a tall cone, a big dome over a low collar */
  const lift = typeof spiralSpikePaper === 'function' ? spiralSpikePaper(flowers).lift : 0;
  return ring.map(y => y + (mean - y) * roundK + lift);
}

/** @param {{kind, head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean}[]} heads layout3d's heads @param {number} R
 * @returns {{radiusAt: (y: number, a: number) => number, edgeAt: (a: number) => number, tieY: number}} the paper: its radius
 *   at height y and angle a (a = atan2(z, x), +Z the front), its edge's height at angle a, and where it is tied. Outline,
 *   heights and edge are the flowers' alone: the greenery stands over the edge (wrapGeomSeatGreens keeps it out of the
 *   paper's side). A bouquet of greenery only wraps its sprigs below the edge, their edge following them */
function wrapGeomPaperShape(heads, R) {
  const { shape } = wrapGeomShapeOf(heads, R);
  /* SPIKE (?shape=1): the owner's own edge, set by dragging points round it (js/stage3d/paper-handles.js) */
  const handles = typeof WRAP_GEOM_HANDLES !== 'undefined' ? WRAP_GEOM_HANDLES : null;
  return handles ? wrapGeomWithHandles(shape, handles, R) : { ...shape };
}

/* SPIKE (?shape=1): the owner shows the paper they want by dragging points spread evenly round its edge (point k at angle
   k/n × 2π, a = atan2(z, x)). Each moves the edge up (dy) and out (dr), × R, at its angle; between two points the change
   eases from one to the other. The side stays a straight line from the tie to the moved edge; under the tie nothing moves */
const WRAP_GEOM_HANDLE_MIN_RISE = .05;   // × R: an edge dragged down stays this far over the tie
function wrapGeomHandleAt(handles, a, key) {
  const n = handles.length, t = ((a / (2 * Math.PI)) % 1 + 1) % 1 * n, i = Math.floor(t) % n, f = t - Math.floor(t);
  const s = f * f * (3 - 2 * f);
  return handles[i][key] * (1 - s) + handles[(i + 1) % n][key] * s;
}
/** @param {{radiusAt: Function, edgeAt: Function, tieY: number}} shape @param {{dy: number, dr: number}[]} handles
 * @param {number} R @returns {{radiusAt: Function, edgeAt: Function, tieY: number}} the shape with its edge moved */
function wrapGeomWithHandles(shape, handles, R) {
  const yt = shape.tieY;
  const edgeAt = a => Math.max(yt + WRAP_GEOM_HANDLE_MIN_RISE * R, shape.edgeAt(a) + wrapGeomHandleAt(handles, a, 'dy') * R);
  const radiusAt = (y, a) => {
    if (y <= yt) return shape.radiusAt(y, a);
    const rt = shape.radiusAt(yt, a), rim = shape.radiusAt(shape.edgeAt(a), a) + wrapGeomHandleAt(handles, a, 'dr') * R;
    return rt + (rim - rt) * Math.min(1, (y - yt) / (edgeAt(a) - yt));
  };
  return { ...shape, edgeAt, radiusAt };
}

/* the last shape built: layout3d seats the greenery with it and wrapGeomPaper then asks for the same one (drag relayouts
   do both every frame). It depends only on the outline heads (the flowers; every sprig when there are none) and R, so it
   is keyed on those head objects, by reference and order. Nothing outside sees it: wrapGeomPaperShape hands out a copy */
let wrapGeomShapeMemo = null;
const wrapGeomSameHeads = (a, b) => a.length === b.length && a.every((h, i) => h === b[i]);

/* the paper's shape and the outline's top (its highest model point), the outline's points worked out once */
function wrapGeomShapeOf(heads, R) {
  const flowers = heads.filter(h => !h.filler), outline = flowers.length ? flowers : heads;
  const m = wrapGeomShapeMemo;
  if (m && m.R === R && wrapGeomSameHeads(m.outline, outline)) return m;
  const pts = wrapGeomHeadPoints(outline);
  const lv = wrapGeomLevels(pts, R);
  if (typeof SPIRAL_SPIKE_ROUND !== 'undefined' && flowers.length) {
    const cone = wrapGeomConeShape(flowers, lv, R);
    /* the owner's edge for a kind, round the whole bouquet (js/spiral-spike.js SPIRAL_SPIKE_PAPER_TRIM: the peony) */
    const trim = typeof SPIRAL_SPIKE_PAPER_TRIM === 'function' ? SPIRAL_SPIKE_PAPER_TRIM(flowers) : null;
    const shape = trim ? { ...wrapGeomWithHandles(cone, [trim], R), follow: { in: Math.max(0, -trim.dr) * R, up: Math.max(0, trim.dy) * R }, hang: WRAP_GEOM_GREEN_HANG * R } : cone;
    wrapGeomShapeMemo = { R, outline, shape, top: pts.reduce((t, p) => Math.max(t, p.y), -Infinity) };
    return wrapGeomShapeMemo;
  }
  const edgeRing = wrapGeomEdgeRing(flowers, pts, lv, R);
  const edgeAt = a => wrapGeomRingAt(edgeRing, a);
  const held = flowers.length ? pts : pts.filter(p => p.y < edgeAt(Math.atan2(p.z, p.x)));
  /* SPIKE (?spiral=1): the paper's room round the heads by the bouquet's size (spiralSpikePaper) */
  const air = typeof spiralSpikePaper === 'function' && flowers.length ? spiralSpikePaper(flowers).air : undefined;
  const shape = { radiusAt: wrapGeomRadiusOf(held, lv, R, air), edgeAt, tieY: lv.yt };
  wrapGeomShapeMemo = { R, outline, shape, top: pts.reduce((t, p) => Math.max(t, p.y), -Infinity) };
  return wrapGeomShapeMemo;
}

/* SPIKE (?spiral=1, the page's default): the paper as the owner set it 2026-12-06 — a straight cone from the tie to a
   level round edge just under the heads, snug against the rim heads' undersides like a jacket of the right size (the
   flowers are packed tight to fit it, the paper never bends round them). The edge: at the lowest bloom's base (the edge
   under the lowest model point left the stems bare between the paper and the heads: a head's sepals hang low and a rim
   head leaning out drops its inner side). Its radius: to the outer heads' petals */
const WRAP_GEOM_CONE_SEPAL = .6;                              // a head's sepals and cup, its model's bottom share (the spike's P.sepal)
const WRAP_GEOM_CONE_BELOW = .15;                             // × the mean flower's size: the points under the edge the cone holds
const WRAP_GEOM_CONE_CLEAR = .06;                             // × the mean flower's size: a held point's room (the drawn petal between sample points reaches further)
const WRAP_GEOM_CONE_ROOM = .02;                              // × R: room between the cone and the heads
function wrapGeomConeShape(flowers, lv, R) {
  const { yt, rt } = lv, bottom = WRAP_GEOM_PAPER_BOTTOM * R;
  const each = flowers.map(h => wrapGeomHeadPoints([h]));
  /* a bloom's base: where its petals start. Along its own axis the bottom share of a head's model is the sepals and the
     green cup (js/spiral-spike.js SPIRAL_SPIKE_BLOOM_BASE; a peony's ball has none, its base is the ball's bottom); an
     edge under them left that green standing bare over the paper like stems (the chrysanthemums' cups) */
  const sepal = typeof SPIRAL_SPIKE_BLOOM_BASE === 'function' ? SPIRAL_SPIKE_BLOOM_BASE : () => WRAP_GEOM_CONE_SEPAL;
  const base = Math.min(...flowers.map((h, i) => {
    const t = each[i].map(p => (p.x - h.head.x) * h.dir.x + (p.y - h.head.y) * h.dir.y + (p.z - h.head.z) * h.dir.z);
    const t0 = Math.min(...t), cut = t0 + (Math.max(...t) - t0) * sepal(h);
    return Math.min(...each[i].filter((_, k) => t[k] >= cut).map(p => p.y));
  }));
  /* how wide: to the outer heads' petals, each head's centre plus half its size (the catalogue's head width: the bloom).
     The model points reached further: a sunflower's model carries its own leaves round the disc, so paper fitted to them
     stood a third of a disc out */
  const petal = typeof SPIRAL_SPIKE_PETAL === 'function' ? SPIRAL_SPIKE_PETAL : () => 1;
  const discs = flowers.reduce((m, h) => Math.max(m, Math.hypot(h.head.x, h.head.z) + h.size / 2 * petal(h)), rt);
  /* and wide enough that no flower point just under the edge (a rim head's cup leaning out) pokes through the cone: the
     points down to CONE_BELOW heads under it, each pulled out to the edge along the cone. Deeper points stay near the axis
     and only blew the cone up (one low point stretched up to the edge). Only a head's own bloom is held, its points within
     its petals' circle from above, for the kinds whose model carries a ring of its own leaves past it (the hydrangea's under
     the ball, the sunflower's round the disc): greenery the owner lets hang over the edge, and held it set the paper a
     ball wide. A rose's sepals reach past its petals' circle too, but they are its drawn head and are held */
  const ring = typeof SPIRAL_SPIKE_LEAF_RING === 'function' ? SPIRAL_SPIKE_LEAF_RING : () => false;
  const mean = flowers.reduce((t, h) => t + h.size, 0) / flowers.length;
  const held = flowers.flatMap((h, i) => {
    const own = ring(h) ? h.size / 2 * petal(h) : Infinity;
    return each[i].filter(p => p.y > yt && Math.hypot(p.x - h.head.x, p.z - h.head.z) <= own)
      .map(p => ({ y: p.y, r: Math.hypot(p.x, p.z) + WRAP_GEOM_CONE_CLEAR * mean }));
  });
  const edge = Math.max(yt + WRAP_GEOM_MIN_EDGE * R, base);
  const rim = held.reduce((m, p) => (p.y >= edge || p.y < edge - WRAP_GEOM_CONE_BELOW * mean ? m
    : Math.max(m, rt + (p.r - rt) * (edge - yt) / (p.y - yt))), discs) + WRAP_GEOM_CONE_ROOM * R;
  const radiusAt = y => {
    if (y <= yt) return rt * (1 + WRAP_GEOM_SKIRT_FLARE * (yt - y) / (yt - bottom + 1e-6));
    return rt + (rim - rt) * Math.min(1, (y - yt) / (edge - yt));
  };
  return { radiusAt, edgeAt: () => edge, tieY: yt };
}

/* how far a sprig's points outside the paper reach below GREEN_SINK under its edge (≤ 0: none does) */
/* under the owner's paper (shape.hang) a sprig may tumble out from under its collar (the owner 2026-12-06: «он может
   вывалиться из-под воротника»): its branch hangs out of the paper anywhere under the edge, its head no deeper than
   WRAP_GEOM_GREEN_HANG under it (js/spiral-spike.js beyond). Held in the narrower paper, a long eucalyptus branch only
   fitted in the middle, under the roses */
const WRAP_GEOM_GREEN_HANG = .5;   // × R
function wrapGeomSideDepth(h, shape, R) {
  if (shape.hang) return -Infinity;
  const sink = WRAP_GEOM_GREEN_SINK * R;
  return wrapGeomHeadPoints([h]).reduce((most, p) => {
    const a = Math.atan2(p.z, p.x);
    return Math.hypot(p.x, p.z) > shape.radiusAt(p.y, a) ? Math.max(most, shape.edgeAt(a) - sink - p.y) : most;
  }, -Infinity);
}

/* one sprig seated: lifted straight up (dir and twist kept) by its depth, so it comes out from behind the edge, but never
   so far that its top passes the flowers' top (top: their highest model point); if points still poke, it shrinks by
   SEAT_STEP steps, never below SEAT_MIN of its own size */
/* a sprig out of a narrowed paper's side (the owner's edge, js/spiral-spike.js SPIRAL_SPIKE_PAPER_TRIM: shape.follow)
   first follows the edge: in toward the axis as far as the paper narrowed and up as far as its edge rose. It stood where
   the fitted cone left it room; lifted and shrunk instead it came out a third of its size, gone among the flowers, and
   moved only in it sank under the edge, hidden in the paper */
const WRAP_GEOM_FOLLOW_MAX = 2, WRAP_GEOM_FOLLOW_STEPS = 8;   // follows in up to twice the narrowing, in steps, while it still stands out
function wrapGeomFollowEdge(h, shape, R) {
  const f = shape.follow, r = Math.hypot(h.head.x, h.head.z);
  if (!f || r < 1e-6) return h;
  const at = t => { const k = Math.max(0, r - f.in * t) / r; return { ...h, head: { x: h.head.x * k, y: h.head.y + f.up, z: h.head.z * k } }; };
  let moved = at(1);
  for (let i = 1; i <= WRAP_GEOM_FOLLOW_STEPS && wrapGeomSideDepth(moved, shape, R) > 0; i++)
    moved = at(1 + (WRAP_GEOM_FOLLOW_MAX - 1) * i / WRAP_GEOM_FOLLOW_STEPS);
  return moved;
}
function wrapGeomSeatOne(h0, shape, R, top) {
  if (!(wrapGeomSideDepth(h0, shape, R) > 0)) return h0;
  const h = wrapGeomFollowEdge(h0, shape, R), depth = wrapGeomSideDepth(h, shape, R);
  if (!(depth > 0)) return h;
  const room = Math.max(0, top - Math.max(...wrapGeomHeadPoints([h]).map(p => p.y)));
  let seated = { ...h, head: { ...h.head, y: h.head.y + Math.min(depth, room) } };
  const least = WRAP_GEOM_SEAT_MIN * h.size;
  while (seated.size > least && wrapGeomSideDepth(seated, shape, R) > 0)
    seated = { ...seated, size: Math.max(least, seated.size * WRAP_GEOM_SEAT_STEP) };
  return seated;
}

/** @param {{kind, head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean}[]} heads layout3d's posed heads @param {number} R
 * @returns the heads with every sprig that would stand out of the paper's side (deeper than GREEN_SINK under its edge)
 *   seated over it: new objects for the sprigs moved; flowers untouched. No flowers: `heads` itself (nothing to stand over) */
function wrapGeomSeatGreens(heads, R) {
  if (!heads.some(h => !h.filler)) return heads;
  const { shape, top } = wrapGeomShapeOf(heads, R);
  return heads.map(h => (h.filler ? wrapGeomSeatOne(h, shape, R, top) : h));
}

/* the paper's radius at (y, a) round some points: their hull, each row smoothed round the bouquet */
/* SPIKE: the circle's room past the farthest head, × its radius: the drawn mesh's petal tips between the sampled points
   reach a little further (the oval it replaced kept the same room with its soft max) */
const WRAP_GEOM_CIRCLE_ROOM = .015;
function wrapGeomRadiusOf(pts, lv, R, air) {
  const hull = wrapGeomHull(pts, lv);
  const radius = lv.ys.map((_, j) => wrapGeomRingMean(wrapGeomRingMax(hull.map(h => h.r[j]), WRAP_GEOM_RING_MAX), WRAP_GEOM_RING_MEAN));
  /* SPIKE (?spiral=1): each row pulled toward a circle on the axis round its farthest head: the paper is round from above,
     only its size follows the bouquet (the owner 2026-12-06: «бумага всегда должна иметь круглую форму»). The heads are
     laid round and centred on the tie (js/spiral-spike.js roundPlan), so the circle stays tight */
  const roundK = typeof SPIRAL_SPIKE_ROUND !== 'undefined' ? SPIRAL_SPIKE_ROUND : 0;
  if (roundK > 0) radius.forEach((row, j) => {
    const circle = Math.max(...row) * (1 + WRAP_GEOM_CIRCLE_ROOM);
    radius[j] = row.map(r => r + (circle - r) * roundK);
  });
  return wrapGeomRadiusFn(radius, lv, R, air);
}

/** @param {{head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean}[]} heads layout3d's heads @param {number} R the dome's radius
 * @returns {{positions: Float32Array, uvs: Float32Array, indices: Uint32Array}[]} one sheet: a (NU+1)×(NV+1) grid, columns
 *   round the bouquet, rows from under the tie to the edge */
function wrapGeomPaper(heads, R) {
  const shape = wrapGeomPaperShape(heads, R), bottom = WRAP_GEOM_PAPER_BOTTOM * R, yt = shape.tieY;
  const NU = WRAP_GEOM_NU, NV = WRAP_GEOM_NV;
  /* SPIKE (?spiral=1): the rim doesn't turn out, it stays against the heads */
  const rimTurn = typeof SPIRAL_SPIKE_ROUND !== 'undefined' ? 0 : WRAP_GEOM_RIM_TURN;
  /* SPIKE: the sheet hugs the heads' sampled outline, but the stage draws each head's full mesh, whose petal edges between
     the outline's points reach a little further: a rim petal stood through the paper as a dark dot. A small clearance. */
  const flowers = heads.filter(h => !h.filler);
  const clear = typeof SPIRAL_SPIKE_ROUND !== 'undefined' && flowers.length
    ? WRAP_GEOM_SPIKE_CLEAR * flowers.reduce((sum, h) => sum + h.size, 0) / flowers.length : 0;
  const pos = new Float32Array((NU + 1) * (NV + 1) * 3), uv = new Float32Array((NU + 1) * (NV + 1) * 2);
  for (let i = 0; i <= NU; i++) {
    const a = i / NU * 2 * Math.PI, edge = shape.edgeAt(a);
    const fold = (1 - Math.cos(a * WRAP_GEOM_FOLDS + Math.sin(a * 3) * .8)) / 2;   // 0..1, uneven like real paper
    for (let j = 0; j <= NV; j++) {
      const s = j / NV, y = bottom + (edge - bottom) * s, up = Math.max(0, (y - yt) / (edge - yt));
      const r = shape.radiusAt(y, a) + clear * Math.sqrt(up) + WRAP_GEOM_FOLD_DEPTH * R * fold * Math.sqrt(up) + Math.pow(up, 4) * rimTurn * R;
      const k = j * (NU + 1) + i;
      pos.set([Math.cos(a) * r, y, Math.sin(a) * r], 3 * k);
      uv.set([i / NU * WRAP_GEOM_UV_U, s * WRAP_GEOM_UV_V], 2 * k);
    }
  }
  const indices = new Uint32Array(NU * NV * 6);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    indices.set([a, c, b, b, c, d], 6 * (j * NU + i));
  }
  return [{ positions: pos, uvs: uv, indices }];
}

/** @param {number} [footY] where the stems end (js/stage-size.js: the bouquet's real height); default the old short tail
 * @returns {{from: {x,y,z}, to: {x,y,z}, width: number}[]} WRAP_GEOM_STEM_SEGS segments per stem: straight down from the head
 *   to its knee (WRAP_GEOM_KNEE head sizes under its centre), STEM_RUN in to the binding inside the paper, then the tail
 *   fanning a little below it */
function wrapGeomStems(heads, R, footY = WRAP_GEOM_STEM_BOTTOM * R) {
  const tieY = WRAP_GEOM_TIE_Y * R, fan = Math.max(WRAP_GEOM_FOOT_FAN * R, WRAP_GEOM_TAIL_FAN * (tieY - footY));
  const flowers = heads.filter(h => !h.filler), shape = wrapGeomShapeOf(heads, R).shape, pad = WRAP_GEOM_STEM_PAD * R;
  /* the lowest flower's base: a sprig's stem turns in to the bunch no higher than it, under the flowers */
  const inY = flowers.length ? Math.min(...flowers.map(h => h.head.y - h.size / 2)) : Infinity;
  /* a point r out at height y and angle az, no nearer the paper's skin than PAD (the paper curves in to the tie: a
     straight run from the knee would lie along it and show through) */
  const inside = (r, y, az) => Math.max(0, Math.min(r, shape.radiusAt(y, az) - pad));
  return heads.flatMap((s, i) => {
    const width = s.filler ? 2.2 : 3.4;
    /* the stem starts a little inside its head, so the cut end does not poke out of the petals; it stands vertical (every
       head looks up, js/dome-pack.js domePackHeads) down to its knee, where the paper already hides it */
    const head = { x: s.head.x, y: s.head.y - WRAP_GEOM_STEM_IN * s.size, z: s.head.z };
    /* the bunch fills the tie (a dozen stems is a hand-thick bundle, not one strand) and its tail fans with its length,
       each stem on its head's side (a head on the axis takes a golden-angle side) */
    const off = Math.hypot(s.head.x, s.head.z), az = off > 1e-6 ? Math.atan2(s.head.z, s.head.x) : i * 2.39996;
    const c = Math.cos(az), n = Math.sin(az), at = (r, y) => ({ x: c * r, y, z: n * r });
    const kneeY = Math.max(tieY + .1 * R, Math.min(s.head.y - WRAP_GEOM_KNEE * s.size, s.filler ? inY : Infinity));
    /* a flower's knee stays under its head (its stem vertical); greenery stands over the paper's edge, often out past
       the flowers, so a sprig's knee is pulled inside */
    const kneeR = s.filler ? inside(off, kneeY, az) : off;
    const knee = s.filler ? at(kneeR, kneeY) : { x: s.head.x, y: kneeY, z: s.head.z };
    const tie = at(WRAP_GEOM_BUNCH * R, tieY);
    /* knee to tie in STEM_RUN steps, each point kept inside the paper */
    const run = Array.from({ length: WRAP_GEOM_STEM_RUN - 1 }, (_, k) => {
      const t = (k + 1) / WRAP_GEOM_STEM_RUN, y = kneeY + (tieY - kneeY) * t;
      return at(inside(kneeR + (WRAP_GEOM_BUNCH * R - kneeR) * t, y, az), y);
    });
    const foot = { x: -c * fan, y: footY - (i % 3) * .03 * R, z: -n * fan };
    const path = [head, knee, ...run, tie, foot];
    return path.slice(1).map((to, k) => ({ from: path[k], to, width }));
  });
}

/* a flat ribbon along points; side(t) gives the direction its width lies in (any length, it is normalised here) */
function wrapGeomRibbon(points, width, side) {
  const pos = [], uv = [], indices = [];
  points.forEach((p, i) => {
    const d = side(i / (points.length - 1)), len = Math.hypot(d.x, d.y, d.z) || 1, k = width / 2 / len;
    pos.push(p.x - d.x * k, p.y - d.y * k, p.z - d.z * k, p.x + d.x * k, p.y + d.y * k, p.z + d.z * k);
    const u = i / (points.length - 1);   // along the ribbon; v across it, for a woven or twine texture
    uv.push(u, 0, u, 1);
    if (i) indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  });
  return { positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(indices) };
}

const wrapGeomCurve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** @returns {{positions: Float32Array, indices: Uint32Array}[]} the band round the tie, two loops, two tails and the knot of a bow
 * at the front (+Z) */
function wrapGeomBow(R) {
  const y = WRAP_GEOM_TIE_Y * R, r = WRAP_GEOM_TIE_R * R * 1.12, W = .1 * R, L = .4 * R, D = .07 * R;
  const knot = { x: 0, y, z: r + 4 };
  const band = wrapGeomRibbon(wrapGeomCurve(48, t => ({ x: Math.cos(t * 2 * Math.PI) * r, y, z: Math.sin(t * 2 * Math.PI) * r })),
    W, () => ({ x: 0, y: 1, z: 0 }));
  /* two loops: each a flattened ring lying out to the side, its ribbon face towards the viewer (width along Y);
     a tail hangs from the knot, its face forward too, with a little twist */
  const sides = [-1, 1].flatMap(sx => [
    wrapGeomRibbon(wrapGeomCurve(48, t => {
      const a = t * 2 * Math.PI;
      return { x: sx * (1 - Math.cos(a)) / 2 * L, y: knot.y + (1 - Math.cos(a)) / 2 * .1 * R, z: knot.z + Math.sin(a) * D };
    }), W * 1.15, t => ({ x: sx * .35 * Math.sin(t * Math.PI), y: 1, z: 0 })),
    wrapGeomRibbon(wrapGeomCurve(30, t => ({ x: sx * (.03 + t * .14) * R, y: knot.y - t * .6 * R, z: knot.z + .02 * R + Math.sin(t * Math.PI) * .04 * R })),
      W, t => ({ x: 1, y: sx * .25, z: Math.sin(t * 2.4) * .5 })),
  ]);
  const knotBand = wrapGeomRibbon(wrapGeomCurve(24, t => {
    const a = t * 2 * Math.PI;
    return { x: 0, y: knot.y + Math.sin(a) * .035 * R, z: knot.z + .01 * R + Math.cos(a) * .025 * R };
  }), W * .8, () => ({ x: 1, y: 0, z: 0 }));
  return [band, ...sides, knotBand];
}

if (typeof module !== 'undefined') module.exports = { wrapGeomPaper, wrapGeomPaperShape, wrapGeomWithHandles, wrapGeomHeadPoints, wrapGeomStems, wrapGeomBow,
  wrapGeomSeatGreens, WRAP_GEOM, WRAP_GEOM_STEM_SEGS, WRAP_GEOM_AIR, WRAP_GEOM_NU, WRAP_GEOM_NV, WRAP_GEOM_BINS, WRAP_GEOM_RING_MAX, WRAP_GEOM_GREEN_SINK,
  WRAP_GEOM_SEAT_MIN, wrapGeomShapeOf, wrapGeomSideDepth, wrapGeomFollowEdge };
