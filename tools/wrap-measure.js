/* Where the paper is in a wrap photo, read from its alpha channel (tools/prep-wraps.mjs): its box, to crop the transparent
   margins, and its outline, for placing gifts beside the bouquet (js/wrap3d.js). Pictures may be any w × h.
   Pure functions, CommonJS: Node only, the page never loads it. */

const WRAP_MEASURE_CUT = 16;   // a pixel counts as paper above this opacity (0..255): drop the faint haze of a cutout

/* each row's leftmost and rightmost opaque pixel, or null */
function rowEnds(alpha, w, h, cut) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < w; x++) if (alpha[y * w + x] > cut) { if (x0 < 0) x0 = x; x1 = x; }
    rows.push(x0 < 0 ? null : [x0, x1]);
  }
  return rows;
}

/** @returns {{x: number, y: number, w: number, h: number}} the opaque pixels' box, in pixels */
function alphaBox(alpha, w, h, cut = WRAP_MEASURE_CUT) {
  const rows = rowEnds(alpha, w, h, cut);
  const ys = rows.map((r, y) => (r ? y : -1)).filter(y => y >= 0);
  if (!ys.length) throw new Error('empty alpha');
  const filled = rows.filter(Boolean);
  const x0 = Math.min(...filled.map(r => r[0])), x1 = Math.max(...filled.map(r => r[1]));
  return { x: x0, y: ys[0], w: x1 - x0 + 1, h: ys.at(-1) - ys[0] + 1 };
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/* convex hull (Andrew's monotone chain): with y down the chain runs clockwise on screen */
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => list.reduce((h, q) => {
    while (h.length >= 2 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop();
    h.push(q);
    return h;
  }, []);
  const lower = half(p), upper = half([...p].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/* `n` points evenly along a closed polygon's perimeter */
function evenly(poly, n) {
  const seg = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const total = seg.reduce((s, q) => s + q.len, 0);
  const out = [];
  let i = 0, walked = 0;
  for (let k = 0; k < n; k++) {
    const at = k * total / n;
    while (walked + seg[i].len < at) { walked += seg[i].len; i++; }
    const t = seg[i].len ? (at - walked) / seg[i].len : 0;
    out.push([seg[i].a[0] + (seg[i].b[0] - seg[i].a[0]) * t, seg[i].a[1] + (seg[i].b[1] - seg[i].a[1]) * t]);
  }
  return out;
}

const r3 = v => Math.round(v * 1000) / 1000;

/** @returns {Array<[number, number]>} `points` corners of the paper's convex outline, clockwise, as shares of the picture */
function alphaOutline(alpha, w, h, points = 20, cut = WRAP_MEASURE_CUT) {
  const ends = rowEnds(alpha, w, h, cut).flatMap((r, y) => (r ? [[r[0], y], [r[1] + 1, y], [r[0], y + 1], [r[1] + 1, y + 1]] : []));
  if (!ends.length) throw new Error('empty alpha');
  return evenly(hull(ends), points).map(([x, y]) => [r3(x / w), r3(y / h)]);
}

/** @returns {object} the same box with x/w as shares of the width, y/h of the height */
function toShares(px, w, h) {
  return { x: px.x / w, y: px.y / h, w: px.w / w, h: px.h / h };
}

/* First guesses for tools/wrap-calibrate.html, where they are checked by eye and corrected (the spec asks for the opening
   to be marked by hand; these only save placing 36 markers from nothing). Shares of the picture: x and widths of its width,
   y and heights of its height; a top-view radius of its width. */
const GUESS_NECK_BAND = [.55, .92];  // the neck (tie) is the narrowest row in this band of the paper's height; stems poke out below
const GUESS_MOUTH_ROW = .32;         // the mouth's centre this far down the paper
const GUESS_MOUTH_RX = .8;           // the mouth's half-width: this share of the widest upper row (sheet corners stick out past it)
const GUESS_MOUTH_SQUASH = .5;       // the mouth seen from 40° above: its height for its width
const GUESS_TOP_R = .66;             // from above, the opening's radius: this share of the paper's half-size
const GUESS_KNOT_ROW = .3;           // a bow's knot this far down its picture

/** side view @returns {{open: {cx, cy, rx, ry}, tie: {x, y}}} */
function guessSide(alpha, w, h, cut = WRAP_MEASURE_CUT) {
  const b = alphaBox(alpha, w, h, cut), rows = rowEnds(alpha, w, h, cut);
  const band = rows.map((r, y) => ({ r, y })).filter(({ r, y }) => r && y >= b.y + GUESS_NECK_BAND[0] * b.h && y <= b.y + GUESS_NECK_BAND[1] * b.h);
  const neck = band.reduce((m, q) => (q.r[1] - q.r[0] < m.r[1] - m.r[0] ? q : m), band[0]);
  const upper = rows.slice(b.y, Math.round(b.y + b.h / 2)).filter(Boolean);
  const widest = upper.reduce((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m), upper[0]);
  const rx = (widest[1] - widest[0] + 1) / 2 * GUESS_MOUTH_RX;
  return {
    open: { cx: r3((b.x + b.w / 2) / w), cy: r3((b.y + GUESS_MOUTH_ROW * b.h) / h), rx: r3(rx / w), ry: r3(rx * GUESS_MOUTH_SQUASH / h) },
    tie: { x: r3((neck.r[0] + neck.r[1] + 1) / 2 / w), y: r3(neck.y / h) },
  };
}

/** top view @returns {{open: {cx, cy, r}}} */
function guessTop(alpha, w, h, cut = WRAP_MEASURE_CUT) {
  const b = alphaBox(alpha, w, h, cut);
  return { open: { cx: r3((b.x + b.w / 2) / w), cy: r3((b.y + b.h / 2) / h), r: r3(Math.min(b.w, b.h) / 2 * GUESS_TOP_R / w) } };
}

/** a ribbon bow @returns {{knot: {x, y}}} */
function guessKnot(alpha, w, h, cut = WRAP_MEASURE_CUT) {
  const b = alphaBox(alpha, w, h, cut);
  return { knot: { x: r3((b.x + b.w / 2) / w), y: r3((b.y + GUESS_KNOT_ROW * b.h) / h) } };
}

module.exports = { alphaBox, alphaOutline, toShares, guessSide, guessTop, guessKnot, WRAP_MEASURE_CUT };
