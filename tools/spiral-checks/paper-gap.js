// Spike check: how well the paper hugs the dome's rim. Run from the repo root: node tools/spiral-checks/paper-gap.js [n]
// Round the bouquet (BINS angles), for the outermost head at each angle: how far the paper's edge is under the lowest point
// of its bloom (petals: model points over the bloom floor) — the band where the stems inside show — and how far the paper
// at the edge stands out past that head. Both × a mean head's size; the front is +Z (angle 90°).
const path = require('path');
const repo = process.cwd();
const g = globalThis;
const counts = (process.argv[2] || '9,25,51,101,201').split(',').map(Number);
/* KIND=sunflower (or a,b,…): the kinds laid in turn; default roses */
const KINDS = (process.env.KIND || 'rose_red,rose_cream').split(',');
Object.assign(g, require(path.join(repo, 'js/head-shapes-data.js')), require(path.join(repo, 'js/head-shape.js')),
  require(path.join(repo, 'js/stage-size.js')), require(path.join(repo, 'js/head-pose.js')));
g.location = { search: '?spiral=1' };
g.window = g;
require(path.join(repo, 'js/spiral-spike.js'));
const dp = require(path.join(repo, 'js/dome-pack.js'));
g.domePackHeads = dp.domePackHeads;
g.spiralSpikePatch();
const wg = require(path.join(repo, 'js/wrap-geom.js'));
const { LIBRARY } = require(path.join(repo, 'js/library.js'));
const { SHOP } = require(path.join(repo, 'js/shop.js'));
const { applyShop } = require(path.join(repo, 'js/catalog.js'));
const { domeHeadSize } = require(path.join(repo, 'js/dome.js'));
const kinds = applyShop(LIBRARY, SHOP).kinds;
const SEPAL = g.SPIRAL_SPIKE.sepal, BINS = 24;

const floorOf = kind => {
  const p = g.HEAD_SHAPES[kind].points;
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < p.length; i += 3) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  return y0 + (y1 - y0) * SEPAL;
};
const deg = a => Math.round(((a * 180 / Math.PI) % 360 + 360) % 360);

for (const n of counts) {
  const st = Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: KINDS[i % KINDS.length], rot: 0, manual: false }));
  const size = k => domeHeadSize(k) * .75, scaleOf = s => g.headPoseScale(s.id);
  const packed = dp.domePack(st, kinds, { headSize: size, scaleOf }).stems;
  const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
  const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, size, scaleOf), 1);
  const flowers = heads.filter(h => !h.filler);
  const shape = wg.wrapGeomPaperShape(heads, R);
  const mean = flowers.reduce((s, h) => s + h.size, 0) / flowers.length;
  const blooms = flowers.map(h => {
    const model = g.HEAD_SHAPES[h.kind].points, floor = floorOf(h.kind);
    return g.headShapePoints(h, g.HEAD_SHAPES[h.kind]).filter((_, i) => model[i * 3 + 1] >= floor);
  });
  const rows = [];
  for (let b = 0; b < BINS; b++) {
    const a = (b + .5) / BINS * 2 * Math.PI, half = Math.PI / BINS;
    /* the bloom points in this angle's wedge; the outermost of them belong to the rim */
    const pts = blooms.flat().filter(p => Math.abs(Math.atan2(Math.sin(Math.atan2(p.z, p.x) - a), Math.cos(Math.atan2(p.z, p.x) - a))) < half);
    if (!pts.length) continue;
    const reach = Math.max(...pts.map(p => Math.hypot(p.x, p.z)));
    const rim = pts.filter(p => Math.hypot(p.x, p.z) > reach - mean * .6);
    const low = Math.min(...rim.map(p => p.y)), edge = shape.edgeAt(a);
    rows.push({ a, under: (low - edge) / mean, out: (shape.radiusAt(edge, a) - reach) / mean });
  }
  const m = k => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  const worst = rows.reduce((w, r) => (r.under > w.under ? r : w));
  const front = rows.filter(r => Math.abs(deg(r.a) - 90) <= 30);
  const fm = k => (front.reduce((s, r) => s + r[k], 0) / front.length).toFixed(2);
  console.log(`n ${n}: edge under the rim blooms ${m('under')} heads (front ${fm('under')}, worst ${worst.under.toFixed(2)} at ${deg(worst.a)}°), ` +
    `paper out past them ${m('out')} (front ${fm('out')}, from ${Math.min(...rows.map(r => r.out)).toFixed(2)} to ${Math.max(...rows.map(r => r.out)).toFixed(2)})`);
}
