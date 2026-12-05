/* A flower model's own axis: the line its bloom grows along, from its neck through its middle. fal's models stand at
   whatever angle their photo was taken from: the stage turned each one round its stem by a random twist, so a bloom 10–60°
   off its stem looked a random way (docs/mockups/axis-probe.html). The stage turns this axis onto the stem
   (js/stage3d/heads.js, HEAD_SHAPES[kind].axis from tools/build-head-shapes.mjs), the twist then only turns the petals.
   Found in two steps (docs/mockups/bouquet-physics.js, approved by the user on the phone):
   1. neck → mass: the neck is the bloom's lowest tenth (along the start axis, +Y of the tipped-back model), the axis runs
      from it to the middle. Once: re-finding the neck along the new axis runs away on a lopsided bloom (its dense side
      pulls the axis over, the neck slides to the other side, and so on);
   2. symmetry: near that axis, the direction round which the outline is roundest (at every height the petals reach as far
      out on every side), searched on a grid of directions.
   A bloom open on one side only (rose_cream) fools both: tools/build-head-shapes.mjs AXIS_BY_EYE sets those by eye.
   Pure; points are [x, y, z]. */

const NECK_SHARE = .1;          // the lowest share of the bloom along the axis is its neck
const BANDS = 8, SECTORS = 12;  // the outline: heights × sectors round the axis
const COARSE_SPAN = 48, COARSE_STEP = 4, FINE_SPAN = 4, FINE_STEP = 1;   // degrees of the search
const MAX_POINTS = 4000;        // points looked at (every n-th): the search scores ~500 directions
const RAD = Math.PI / 180;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const mean = pts => { const s = [0, 0, 0]; pts.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return s.map(v => v / (pts.length || 1)); };

/* two unit vectors across the axis a */
function across(a) {
  const t1 = unit(cross(Math.abs(a[0]) < .9 ? [1, 0, 0] : [0, 0, 1], a));
  return [t1, cross(a, t1)];
}

/* the lowest share along a: its middle */
function neckOf(points, a) {
  const proj = points.map(p => dot(p, a));
  const lo = Math.min(...proj), hi = Math.max(...proj);
  return { neck: mean(points.filter((_, i) => proj[i] <= lo + (hi - lo) * NECK_SHARE)), proj, lo, hi };
}

/** @param {number[][]} points @param {number[]} start @returns {number[]} unit axis from the neck to the bloom's mass */
export function neckAxis(points, start = [0, 1, 0]) {
  return unit(sub(mean(points), neckOf(points, unit(start)).neck));
}

/** @returns {number} how far the outline round a is from round (0 = round at every height). Per height band (along a):
 * its middle is the middle of its extent (not its mean: a lopsided bloom's dense side would pull a mean over), and
 * (1) the bands' middles must lie on one line along a, (2) round its middle every band must reach as far on every side */
export function roundness(points, a) {
  const [e1, e2] = across(a), proj = points.map(p => dot(p, a));
  const lo = Math.min(...proj), span = Math.max(...proj) - lo || 1;
  const bands = Array.from({ length: BANDS }, () => []);
  points.forEach((p, i) => bands[Math.min(BANDS - 1, Math.floor((proj[i] - lo) / span * BANDS))].push([dot(p, e1), dot(p, e2)]));
  const rows = bands.slice(1).filter(b => b.length >= SECTORS).map(b => {   // the lowest band is the stem's stub
    const xs = b.map(q => q[0]), ys = b.map(q => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const reach = new Float64Array(SECTORS);
    b.forEach(([x, y]) => {
      const k = Math.floor((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI) * SECTORS) % SECTORS, r = Math.hypot(x - cx, y - cy);
      if (r > reach[k]) reach[k] = r;
    });
    return { cx, cy, reach, m: reach.reduce((s, r) => s + r, 0) / SECTORS };
  });
  if (!rows.length) return Infinity;
  const scale = Math.max(...rows.map(r => r.m)) || 1;
  const mx = rows.reduce((s, r) => s + r.cx, 0) / rows.length, my = rows.reduce((s, r) => s + r.cy, 0) / rows.length;
  const drift = rows.reduce((s, r) => s + (r.cx - mx) ** 2 + (r.cy - my) ** 2, 0) / rows.length / (scale * scale);
  const out = rows.reduce((s, r) => s + (r.m > 0 ? r.reach.reduce((t, q) => t + (q - r.m) ** 2, 0) / SECTORS / (r.m * r.m) : 0), 0) / rows.length;
  return drift + out;
}

/* the roundest direction on a grid round centre: ±span degrees in steps */
function searchRound(points, centre, span, step, best) {
  const [t1, t2] = across(centre);
  let found = best;
  for (let i = -span; i <= span + 1e-9; i += step) for (let j = -span; j <= span + 1e-9; j += step) {
    const ti = Math.tan(i * RAD), tj = Math.tan(j * RAD);
    const a = unit([centre[0] + t1[0] * ti + t2[0] * tj, centre[1] + t1[1] * ti + t2[1] * tj, centre[2] + t1[2] * ti + t2[2] * tj]);
    const score = roundness(points, a);
    if (score < found.score) found = { a, score };
  }
  return found;
}

/** @param {number[][]} points the bloom's vertices, the model tipped back (heads.js measure), any scale
 * @returns {number[]} the bloom's unit axis, pointing from its neck to its petals */
export function bloomAxis(points) {
  const step = Math.max(1, Math.ceil(points.length / MAX_POINTS));
  const sample = points.filter((_, i) => i % step === 0);
  const start = neckAxis(sample);
  const coarse = searchRound(sample, start, COARSE_SPAN, COARSE_STEP, { a: start, score: roundness(sample, start) });
  return searchRound(sample, coarse.a, FINE_SPAN, FINE_STEP, coarse).a;
}
