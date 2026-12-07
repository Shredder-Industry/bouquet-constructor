/* The stage's studio look (docs/superpowers/specs/2026-12-07-stage-wow-design.md): a sweep from a light top to a warmer
   floor behind the bouquet, and a soft contact shadow under its stems. Pixel data only, no three import: tests read it,
   js/stage3d/world.js turns it into textures. */

export const STUDIO = Object.freeze({
  TOP: '#f6f1ec',        // the sweep's top
  FLOOR: '#e9e1d8',      // where it meets the floor
  ROWS: 256,             // the sweep's texture height (1 px wide: the screen-fixed background stretches it)
  CONTACT_PX: 64,        // the contact shadow's texture side
  CONTACT_COLOR: '#5a4a3c',
  CONTACT_OPACITY: .22,
  CONTACT_REACH: .9,     // × the bouquet's reach: the blob's radius
  CONTACT_LIFT: .1,      // scene units above the floor, so it never fights the shadow floor for depth
});

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** @param {string} top @param {string} floor '#rrggbb' @param {number} [n] rows
 * @returns {Uint8ClampedArray} RGBA rows, row 0 = top, row n-1 = floor, linear between */
export function studioGradient(top, floor, n = STUDIO.ROWS) {
  const a = rgb(top), b = rgb(floor), px = new Uint8ClampedArray(n * 4);
  for (let row = 0; row < n; row++) {
    const t = n > 1 ? row / (n - 1) : 0;
    for (let c = 0; c < 3; c++) px[row * 4 + c] = Math.round(a[c] + (b[c] - a[c]) * t);
    px[row * 4 + 3] = 255;
  }
  return px;
}

const smoothstep = t => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** @param {number} r01 distance from the blob's centre, 1 = its rim @returns {number} 1 at the centre → 0 at the rim */
export function contactAlpha(r01) {
  return 1 - smoothstep(r01);
}

/** @param {number} [side] @returns {Uint8ClampedArray} RGBA, contactAlpha as grey in r, g and b (three's alphaMap reads
 * the green channel), opaque alpha */
export function contactPixels(side = STUDIO.CONTACT_PX) {
  const px = new Uint8ClampedArray(side * side * 4), half = (side - 1) / 2;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const i = (y * side + x) * 4;
    px[i] = px[i + 1] = px[i + 2] = Math.round(255 * contactAlpha(Math.hypot(x - half, y - half) / half));
    px[i + 3] = 255;
  }
  return px;
}
