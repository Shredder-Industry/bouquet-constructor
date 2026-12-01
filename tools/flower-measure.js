/* Where the bloom is in a flower cutout, read from its alpha channel (tools/prep-flowers.mjs; the same idea as `measure`
   in docs/mockups/dome-3d.html). All results are shares of the side of a square picture, like photo.cx/cy/w in js/library.js.
   Pure functions, CommonJS: Node only, the page never loads it. */

const MEASURE_ALPHA = 40;      // a pixel counts as part of the cutout above this opacity (0..255)
const MEASURE_NARROW = .45;    // the head ends where the cutout narrows under this share of its widest row so far: the stem
const MEASURE_SKIP = .04;      // ...but not in the first rows (petal tips, a bud's point)
const MEASURE_TAIL = .1;       // ...and only if the cutout goes on below for this share of the side (a ball just ends)
const MEASURE_NECK = .7;       // the bloom has drawn in under its widest row: from here its narrowest row is the neck
const MEASURE_REGROW = 1.25;   // ...and the cutout widening this much below the neck is leaves, not bloom
const MEASURE_PAD = .04;      // margin kept round the cutout when it is cropped, share of the crop's side

const share = (v, size) => Math.round(v / size * 1000) / 1000;

/* each row's leftmost and rightmost filled pixel, or null for an empty row */
function rowSpans(alpha, size) {
  const rows = [];
  for (let y = 0; y < size; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < size; x++) if (alpha[y * size + x] > MEASURE_ALPHA) { if (x0 < 0) x0 = x; x1 = x; }
    rows.push(x0 < 0 ? null : [x0, x1]);
  }
  return rows;
}

/* the filled rows' extent; throws on a picture with nothing in it (a broken generation must not reach the library) */
function filledExtent(rows) {
  const filled = rows.map((r, y) => (r ? y : -1)).filter(y => y >= 0);
  if (!filled.length) throw new Error('empty cutout');
  return { top: filled[0], bottom: filled.at(-1) };
}

/* the last row of the head, going down: the first row narrower than MEASURE_NARROW of the widest above it with more
   cutout (the stem) below it; or the neck — the narrowest row after the bloom has drawn in to MEASURE_NECK of its widest,
   where the cutout widens again by MEASURE_REGROW (leaves under the bloom); none → the whole cutout */
function headEnd(rows, top, bottom, size) {
  let widest = 0, neck = null;
  for (let y = top; y <= bottom; y++) {
    if (!rows[y]) continue;
    const w = rows[y][1] - rows[y][0] + 1;
    if (y <= top + MEASURE_SKIP * size || !neck) widest = Math.max(widest, w);
    if (y <= top + MEASURE_SKIP * size) continue;
    if (w < widest * MEASURE_NARROW && bottom - y > MEASURE_TAIL * size) return y - 1;
    if (neck && w > neck.w * MEASURE_REGROW) return neck.y;
    if (w < widest * MEASURE_NECK && (!neck || w <= neck.w)) neck = { y, w };
  }
  return bottom;
}

/**
 * @param {Uint8Array} alpha size × size opacities @param {number} size @param {'head'|'whole'} mode
 * @returns {{cx: number, cy: number, w: number, h: number}} the bloom's box centre and size, shares of the side
 */
function measureBloom(alpha, size, mode) {
  const rows = rowSpans(alpha, size), { top, bottom } = filledExtent(rows);
  const end = mode === 'head' ? headEnd(rows, top, bottom, size) : bottom;
  const band = rows.slice(top, end + 1).filter(Boolean);
  const x0 = Math.min(...band.map(r => r[0])), x1 = Math.max(...band.map(r => r[1])) + 1;
  return { cx: share((x0 + x1) / 2, size), cy: share((top + end + 1) / 2, size), w: share(x1 - x0, size), h: share(end + 1 - top, size) };
}

/** @returns {{left: number, top: number, side: number}} a square round the whole cutout plus a margin; may reach past the edges */
function squareCrop(alpha, size) {
  const rows = rowSpans(alpha, size), { top, bottom } = filledExtent(rows);
  const spans = rows.filter(Boolean), x0 = Math.min(...spans.map(r => r[0])), x1 = Math.max(...spans.map(r => r[1])) + 1;
  const box = Math.max(x1 - x0, bottom + 1 - top), side = Math.ceil(box / (1 - 2 * MEASURE_PAD));
  return { left: Math.floor((x0 + x1 - side) / 2), top: Math.floor((top + bottom + 1 - side) / 2), side };
}

/** a flower from the side or at 3/4 is measured by its head (both show a stem with leaves); greenery and the top shot
    by the whole cutout */
const viewMode = (shot, kind) => (shot !== 'top' && !(kind && kind.filler) ? 'head' : 'whole');

/**
 * How much of the head box, taken as an ellipse, the cutout really covers: a rose seen from above leaves the corners
 * between its petal tips open, so drawn at its box width it looked smaller than its neighbours' gap allowed.
 * @param {Uint8Array} alpha @param {number} size @param {{cx, cy, w, h}} m measureBloom's box @returns {number} 0..1, to 0.01
 */
function discFill(alpha, size, m) {
  const cx = m.cx * size, cy = m.cy * size, rx = m.w * size / 2, ry = m.h * size / 2;
  let all = 0, filled = 0;
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(size, Math.ceil(cy + ry)); y++) {
    for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(size, Math.ceil(cx + rx)); x++) {
      if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 > 1) continue;
      all++;
      if (alpha[y * size + x] > MEASURE_ALPHA) filled++;
    }
  }
  return all ? Math.round(filled / all * 100) / 100 : 0;
}

/** runs one picture's work; a failure says which of the 48 pictures it was @returns {Promise<*>} what `work` returns */
async function namingFile(file, work) {
  try { return await work(); } catch (err) { throw new Error(`${file}: ${err.message}`); }
}

module.exports = { MEASURE_ALPHA, MEASURE_NARROW, MEASURE_PAD, measureBloom, squareCrop, viewMode, namingFile, discFill };
