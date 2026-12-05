// Spike check: holes between the blooms seen from above (where the greenery and stems below show). Run from the repo root:
//   node tools/spiral-checks/gaps.js [n] [seed] [inner]   (env SEPAL, DENS, EXTRA=more query, e.g. jit=8&stag=.1; inner: share of the rim searched, default .7)
// Each head's petals (its model points over the bloom floor, drawn as the stage draws them) are projected on the plan and
// taken as a star-shaped outline round their centre; a grid cell no outline covers is open. Open cells that touch make a
// hole; holes inside `inner` × the rim are listed, in units of a mean head's disc.
const path = require('path');
const repo = process.cwd();
const g = globalThis;
const n = +(process.argv[2] || 201), seed = +(process.argv[3] || 1), inner = +(process.argv[4] || .7);
Object.assign(g, require(path.join(repo, 'js/head-shapes-data.js')), require(path.join(repo, 'js/head-shape.js')),
  require(path.join(repo, 'js/stage-size.js')), require(path.join(repo, 'js/head-pose.js')));
g.location = { search: `?spiral=1&sepal=${process.env.SEPAL || .6}&dens=${process.env.DENS || .87}&tol=${process.env.TOL || .01}${process.env.EXTRA ? '&' + process.env.EXTRA : ''}` };
g.window = g;
require(path.join(repo, 'js/spiral-spike.js'));
const dp = require(path.join(repo, 'js/dome-pack.js'));
g.domePackHeads = dp.domePackHeads;
g.spiralSpikePatch();
const { LIBRARY } = require(path.join(repo, 'js/library.js'));
const { SHOP } = require(path.join(repo, 'js/shop.js'));
const { applyShop } = require(path.join(repo, 'js/catalog.js'));
const { domeHeadSize } = require(path.join(repo, 'js/dome.js'));
const kinds = applyShop(LIBRARY, SHOP).kinds;
const st = Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: i % 2 ? 'rose_cream' : 'rose_red', rot: 0, manual: false }));
const size = k => domeHeadSize(k) * .75, scaleOf = s => g.headPoseScale(s.id);
const packed = dp.domePack(st, kinds, { headSize: size, scaleOf, shift: seed - 1 }).stems;
const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), scaleOf);
const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, size, scaleOf), 1).filter(h => !h.filler);

/* the bloom floor, as the spike takes it: model y over which a head's points are petals */
const SEPAL = +(process.env.SEPAL || .6);
const floorOf = kind => {
  const p = g.HEAD_SHAPES[kind].points;
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < p.length; i += 3) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  return y0 + (y1 - y0) * SEPAL;
};
const BINS = 64;
const outlines = heads.map(h => {
  const model = g.HEAD_SHAPES[h.kind].points, floor = floorOf(h.kind);
  const pts = g.headShapePoints(h, g.HEAD_SHAPES[h.kind]).filter((_, i) => model[i * 3 + 1] >= floor);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
  const r = new Array(BINS).fill(0);
  pts.forEach(p => {
    const b = ((Math.floor((Math.atan2(p.z - cz, p.x - cx) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
    r[b] = Math.max(r[b], Math.hypot(p.x - cx, p.z - cz));
  });
  /* a bin no point fell in takes the smaller of the nearest filled bins on either side (sparse sampling, no spikes) */
  const near = (b, step) => { for (let k = 1; k < BINS; k++) { const v = r[((b + step * k) % BINS + BINS) % BINS]; if (v) return v; } return 0; };
  const full = r.map((v, b) => v || Math.min(near(b, 1), near(b, -1)));
  return { cx, cz, r: full, reach: Math.max(...full) };
});
const covered = (x, z) => outlines.some(o => {
  const dx = x - o.cx, dz = z - o.cz, d = Math.hypot(dx, dz);
  if (d > o.reach) return false;
  const b = ((Math.floor((Math.atan2(dz, dx) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
  return d <= o.r[b];
});

const meanSize = heads.reduce((s, h) => s + h.size, 0) / heads.length;
const rim = Math.max(...outlines.map(o => Math.hypot(o.cx, o.cz)));
const cell = meanSize / 24, lim = rim * inner, N = Math.ceil(lim / cell);
const open = new Map();
for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
  const x = i * cell, z = j * cell;
  if (Math.hypot(x, z) <= lim && !covered(x, z)) open.set(`${i},${j}`, [i, j]);
}
/* holes: open cells that touch (4-neighbours) */
const holes = [], seen = new Set();
for (const [key, [i0, j0]] of open) {
  if (seen.has(key)) continue;
  const stack = [[i0, j0]], cells = [];
  seen.add(key);
  while (stack.length) {
    const [i, j] = stack.pop();
    cells.push([i, j]);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${i + di},${j + dj}`;
      if (open.has(k) && !seen.has(k)) { seen.add(k); stack.push([i + di, j + dj]); }
    }
  }
  const x = cells.reduce((s, c) => s + c[0], 0) / cells.length * cell, z = cells.reduce((s, c) => s + c[1], 0) / cells.length * cell;
  holes.push({ area: cells.length * cell * cell / (Math.PI * (meanSize / 2) ** 2), r: Math.hypot(x, z) / rim, x, z });
}
holes.sort((a, b) => b.area - a.area);
const big = holes.filter(h => h.area >= .05);
console.log(`n ${n} seed ${seed}: open ${(open.size * cell * cell / (Math.PI * lim * lim) * 100).toFixed(1)}% of the inner ${inner} rim, ` +
  `holes ≥ 5% of a head: ${big.length}`);
big.slice(0, 8).forEach(h => console.log(`  hole ${(h.area * 100).toFixed(0)}% of a head at r ${h.r.toFixed(2)} rim`));
if (process.env.DEBUG) {
  const nn = outlines.map((o, i) => Math.min(...outlines.filter((_, j) => j !== i).map(p => Math.hypot(p.cx - o.cx, p.cz - o.cz))));
  const meanR = outlines.reduce((s, o) => s + o.r.reduce((a, b) => a + b, 0) / BINS, 0) / outlines.length;
  console.log(`mean outline radius ${meanR.toFixed(1)}, mean nearest centre ${(nn.reduce((a, b) => a + b, 0) / nn.length).toFixed(1)}, mean size ${meanSize.toFixed(1)}, rim ${rim.toFixed(0)}, R ${R.toFixed(0)}`);
  const h = heads[0]; console.log('head0 size', h.size.toFixed(1), 'dir', JSON.stringify(h.dir), 'pts', g.HEAD_SHAPES[h.kind].points.length / 3, 'width', g.HEAD_SHAPES[h.kind].width);
}
if (process.env.BANDS) {
  const W = meanSize * (g.STAGE_SIZE_WIDEN || 1.15), rimH = Math.max(...heads.map(h => Math.hypot(h.head.x, h.head.z)));
  const rows = Array.from({ length: 5 }, () => ({ plan: [], d3: [], tilt: [] }));
  heads.forEach(h => {
    const others = heads.filter(o => o !== h);
    const plan = Math.min(...others.map(o => Math.hypot(o.head.x - h.head.x, o.head.z - h.head.z)));
    const d3 = Math.min(...others.map(o => Math.hypot(o.head.x - h.head.x, o.head.y - h.head.y, o.head.z - h.head.z)));
    const b = rows[Math.min(4, Math.floor(Math.hypot(h.head.x, h.head.z) / rimH * 5))];
    b.plan.push(plan / W); b.d3.push(d3 / W); b.tilt.push(Math.acos(h.dir.y) * 180 / Math.PI);
  });
  const m = a => (a.reduce((s, v) => s + v, 0) / a.length).toFixed(3);
  rows.forEach((b, i) => console.log(`band ${(i / 5).toFixed(1)}-${((i + 1) / 5).toFixed(1)} rim: heads ${b.plan.length}, nearest plan ${m(b.plan)}, 3D ${m(b.d3)}, head tilt ${m(b.tilt)}°`));
}
