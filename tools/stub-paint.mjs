/* Painting over a tulip's stem stub (compress-glb --stub-paint). The tulips are cut at their neck (js/bloom-cut.js) and
   the stub stays in: cut lower, the bud's bottom opens and the stage's stem shows through it. From above, though, the stub
   showed as a green dot between the petal tips. So the green triangles in the bloom's lowest band get the band's own colour,
   darkened (the deep inside of the bud), painted over their charts in the texture once its colours are matched. Pure; uv as glTF has it (v down). */

const GREEN_MARGIN = 10;   // green over red and blue by this much: a stem, not a grey or a lilac's shadow
const STUB_BAND = .15;     // the lowest share of the bloom's height where the stub is
const STUB_DARKEN = .6;    // the inside of the bud is in its own shadow
const STUB_PAD = 1.5;      // px painted past a triangle's edges: bilinear filtering and mips reach that far

/** @param {number[]} rgb @returns {boolean} */
export const isGreen = ([r, g, b]) => g > r + GREEN_MARGIN && g > b + GREEN_MARGIN;

/**
 * @param {ArrayLike<number>} indices the bloom's triangles @param {ArrayLike<number>} ys every vertex's height, the model upright
 * @param {ArrayLike<number>} uv every vertex's [u, v] @param {(u: number, v: number) => number[]} sample the texture's rgb at uv
 * @param {{band?: number, darken?: number, look?: (rgb: number[]) => number[]}} [opts] look: the colour as the stage shows it
 *   (the texture's colours are matched to the photo: an olive stub turns green there); the fill is in that colour too
 * @returns {{tris: number[][][], fill: number[]|null}} the stub's triangles in uv, and the colour to paint them
 */
export function stubTriangles(indices, ys, uv, sample, { band = STUB_BAND, darken = STUB_DARKEN, look = rgb => rgb } = {}) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < indices.length; i++) { const y = ys[indices[i]]; if (y < lo) lo = y; if (y > hi) hi = y; }
  const top = lo + (hi - lo) * band, tris = [], sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const corners = [indices[i], indices[i + 1], indices[i + 2]];
    if (corners.reduce((s, c) => s + ys[c], 0) / 3 > top) continue;
    const pts = corners.map(c => [uv[c * 2], uv[c * 2 + 1]]);
    const rgb = sample((pts[0][0] + pts[1][0] + pts[2][0]) / 3, (pts[0][1] + pts[1][1] + pts[2][1]) / 3);
    const shown = look(rgb);
    if (isGreen(shown)) { tris.push(pts); continue; }
    shown.forEach((v, k) => { sum[k] += v; });
    n++;
  }
  return { tris, fill: n ? sum.map(v => Math.round(v / n * darken)) : null };
}

/**
 * @param {Uint8Array} raw pixels, `channels` per pixel @param {number} w @param {number} h @param {number} channels
 * @param {number[][][]} tris triangles in uv @param {number[]} rgb @param {number} [pad] px past the edges
 * @returns {Uint8Array} a copy with the triangles painted
 */
export function paintTriangles(raw, w, h, channels, tris, rgb, pad = STUB_PAD) {
  const out = Uint8Array.from(raw);
  for (const t of tris) {
    const p = t.map(([u, v]) => [u * w, v * h]);
    const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (!area) continue;
    const sign = Math.sign(area);
    /* the distance of (x, y) inside each edge, positive inside */
    const edges = [0, 1, 2].map(k => {
      const [ax, ay] = p[k], [bx, by] = p[(k + 1) % 3], len = Math.hypot(bx - ax, by - ay) || 1;
      return (x, y) => sign * ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / len;
    });
    const x0 = Math.max(0, Math.floor(Math.min(...p.map(q => q[0])) - pad)), x1 = Math.min(w - 1, Math.ceil(Math.max(...p.map(q => q[0])) + pad));
    const y0 = Math.max(0, Math.floor(Math.min(...p.map(q => q[1])) - pad)), y1 = Math.min(h - 1, Math.ceil(Math.max(...p.map(q => q[1])) + pad));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!edges.every(e => e(x + .5, y + .5) >= -pad)) continue;
        const o = (y * w + x) * channels;
        for (let k = 0; k < 3; k++) out[o + k] = rgb[k];
      }
    }
  }
  return out;
}
