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

module.exports = { alphaBox, alphaOutline, toShares, WRAP_MEASURE_CUT };
