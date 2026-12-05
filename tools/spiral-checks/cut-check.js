// Spike check: do any two heads' drawn model points cut into each other? Run from the repo root:
//   node tools/spiral-checks/cut-check.js [dens] [n] [kinds]   (env SEPAL, TOL)
const path = require('path');
const repo = process.cwd();
const g = globalThis;
const dens = process.argv[2] || '1', n = +(process.argv[3] || 51);
Object.assign(g, require(path.join(repo, 'js/head-shapes-data.js')), require(path.join(repo, 'js/head-shape.js')),
  require(path.join(repo, 'js/stage-size.js')), require(path.join(repo, 'js/head-pose.js')));
g.location = { search: `?spiral=1&dens=${dens}&tol=${process.env.TOL || .01}` };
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
const mix = (process.argv[4] || 'rose_red,rose_cream').split(',');
const st = Array.from({ length: n }, (_, i) => ({ id: i + 1, kind: mix[i % mix.length], rot: 0, manual: false }));
const size = k => domeHeadSize(k) * .75;
const packed = dp.domePack(st, kinds, { headSize: size, scaleOf: s => g.headPoseScale(s.id) }).stems;
const R = dp.domePackRadius(packed, kinds, k => domeHeadSize(k), s => g.headPoseScale(s.id));
const t0 = Date.now();
const heads = g.headPoseApply(g.domePackHeads(packed, kinds, R, size, s => g.headPoseScale(s.id)), 1).filter(h => !h.filler);
const ms = Date.now() - t0;

/* the same turn headShapePoints uses */
function turnFromUp(d) {
  const len = Math.hypot(d.x, d.y, d.z) || 1, x = d.x / len, y = d.y / len, z = d.z / len, r = y + 1;
  if (r < 1e-6) return { x: -1, y: 0, z: 0, w: 0 };
  const m = Math.hypot(z, x, r);
  return { x: z / m, y: 0, z: -x / m, w: r / m };
}
const rot = (q, v) => {
  const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]);
  return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx];
};
const conj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

/* a head's solid, rough: per height band and angle sector, the farthest model point (model units) */
const BANDS = 6, SECT = 48;
const SEPAL = +(process.env.SEPAL || 0);
const floorOf = shape => { let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < shape.points.length; i += 3) { y0 = Math.min(y0, shape.points[i]); y1 = Math.max(y1, shape.points[i]); } return y0 + (y1 - y0) * SEPAL; };
function solidOf(shape) {
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < shape.points.length; i += 3) { y0 = Math.min(y0, shape.points[i]); y1 = Math.max(y1, shape.points[i]); }
  const r = Array.from({ length: BANDS }, () => new Array(SECT).fill(0));
  for (let i = 0; i < shape.points.length; i += 3) {
    const [x, y, z] = [shape.points[i], shape.points[i + 1], shape.points[i + 2]];
    if (y < floorOf(shape)) continue;
    const b = Math.min(BANDS - 1, Math.floor((y - y0) / (y1 - y0) * BANDS));
    const s = ((Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * SECT) % SECT) + SECT) % SECT;
    r[b][s] = Math.max(r[b][s], Math.hypot(x, z));
  }
  return { y0, y1, r };
}
const WIDEN = g.STAGE_SIZE_WIDEN;
let worst = 0, cut = 0, pairs = 0;
const bad = [];
for (const b of heads) {
  const shape = g.HEAD_SHAPES[b.kind], solid = solidOf(shape), k = b.size / shape.width * WIDEN;
  const q = conj(turnFromUp(b.dir)), c = Math.cos(b.twist || 0), s = Math.sin(b.twist || 0);
  for (const a of heads) {
    if (a === b) continue;
    if (Math.hypot(a.head.x - b.head.x, a.head.y - b.head.y, a.head.z - b.head.z) > (a.size + b.size) * WIDEN) continue;
    pairs++;
    let deepest = 0;
    const fa = floorOf(g.HEAD_SHAPES[a.kind]), fb = floorOf(shape), ma = g.HEAD_SHAPES[a.kind].points;
    for (const [pi, p] of g.headShapePoints(a, g.HEAD_SHAPES[a.kind]).entries()) {
      if (ma[pi * 3 + 1] < fa) continue;
      const [lx, ly, lz] = rot(q, [p.x - b.head.x, p.y - b.head.y, p.z - b.head.z]);
      /* undo the twist: x' = x c + z s, z' = −x s + z c */
      const mx = (lx * c - lz * s) / k, mz = (lx * s + lz * c) / k, my = ly / k;
      if (my < Math.max(solid.y0, fb) || my > solid.y1) continue;
      const band = Math.min(BANDS - 1, Math.floor((my - solid.y0) / (solid.y1 - solid.y0) * BANDS));
      const sec = ((Math.floor((Math.atan2(mz, mx) / (2 * Math.PI) + 1) * SECT) % SECT) + SECT) % SECT;
      const depth = (solid.r[band][sec] - Math.hypot(mx, mz)) / shape.width;   // share of b's width
      if (depth > deepest) deepest = depth;
    }
    if (deepest > .02) { cut++; bad.push(`${a.id}->${b.id} ${(deepest * 100).toFixed(1)}%`); }
    worst = Math.max(worst, deepest);
  }
}
const sizes = heads.map(h => h.size);
const gaps = heads.map(a => Math.min(...heads.filter(b => b !== a).map(b => Math.hypot(a.head.x - b.head.x, a.head.z - b.head.z) / ((a.size + b.size) / 2 * WIDEN))));
console.log(`dens ${dens} n ${n}: layout ${ms} ms, pairs checked ${pairs}, cutting >2%: ${cut}, worst ${(worst * 100).toFixed(1)}% of a width`);
console.log(`nearest neighbour (plan, × mean drawn width): min ${Math.min(...gaps).toFixed(3)} mean ${(gaps.reduce((t, v) => t + v, 0) / gaps.length).toFixed(3)}`);
if (bad.length) console.log(bad.slice(0, 8).join(', '));
/* 3D: nearest neighbour centre distance, and the height step to it, × mean drawn width */
const nn3 = heads.map(a => {
  let best = null, bd = Infinity;
  for (const b of heads) if (b !== a) { const d = Math.hypot(a.head.x - b.head.x, a.head.y - b.head.y, a.head.z - b.head.z); if (d < bd) { bd = d; best = b; } }
  const w = (a.size + best.size) / 2 * WIDEN;
  return { d: bd / w, dy: Math.abs(a.head.y - best.head.y) / w };
});
const avg = f => nn3.reduce((t, v) => t + f(v), 0) / nn3.length;
console.log(`3D nearest: mean ${avg(v => v.d).toFixed(3)}, its height step mean ${avg(v => v.dy).toFixed(3)}`);
const h0 = heads.map(h => h.head.y), topY = Math.max(...h0), rimR = Math.max(...heads.map(h => Math.hypot(h.head.x, h.head.z)));
console.log(`dome: top ${(topY / R).toFixed(3)} R, rim ${(rimR / R).toFixed(3)} R, head size/R ${(heads[0].size * WIDEN / R).toFixed(3)}, drop top->rim ${((topY - Math.min(...h0)) / (heads[0].size * WIDEN)).toFixed(2)} widths`);
const kth = [0, 1, 2, 3, 4, 5].map(k => heads.reduce((t, a) => {
  const ds = heads.filter(b => b !== a).map(b => Math.hypot(a.head.x - b.head.x, a.head.y - b.head.y, a.head.z - b.head.z) / ((a.size + b.size) / 2 * WIDEN)).sort((x, y) => x - y);
  return t + ds[k];
}, 0) / heads.length);
console.log('3D k-th neighbour mean (1..6):', kth.map(v => v.toFixed(2)).join(' '));
const rimR2 = Math.max(...heads.map(h => Math.hypot(h.head.x, h.head.z)));
const inner = heads.filter(h => Math.hypot(h.head.x, h.head.z) < rimR2 * .7);
const kthIn = [0, 1, 2, 3, 4, 5].map(k => inner.reduce((t, a) => {
  const ds = heads.filter(b => b !== a).map(b => Math.hypot(a.head.x - b.head.x, a.head.y - b.head.y, a.head.z - b.head.z) / ((a.size + b.size) / 2 * WIDEN)).sort((x, y) => x - y);
  return t + ds[k];
}, 0) / inner.length);
console.log(`inner ${inner.length} heads, k-th neighbour (1..6):`, kthIn.map(v => v.toFixed(2)).join(' '));
