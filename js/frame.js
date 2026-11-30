/* Stage frame: a viewBox fitted around the drawn bouquet, same aspect as the base canvas.
   Pure functions. Classic script, see js/order.js. */

const FRAME_DEFAULTS = {
  fill: .8,        // the bouquet takes this share of the frame height
  maxZoom: 1.6,    // never closer than this, so 5 roses do not look like 51
  pad: .06,        // side padding as a share of the frame width
  topShare: .45,   // share of the spare height above the bouquet; the rest goes below, under the chips
};
const FRAME_TOLERANCE = 4;   // smaller moves (a selection ring, rounding) keep the current frame

/**
 * @param {{x: number, y: number, width: number, height: number}} bbox drawn bouquet bounds in scene units
 * @param {{w: number, h: number}} base the canvas the scene is drawn on
 * @param {Partial<typeof FRAME_DEFAULTS>} [opts]
 * @returns {{x: number, y: number, w: number, h: number}}
 */
function fitFrame(bbox, base, opts = {}) {
  if (!(bbox.width > 0) || !(bbox.height > 0)) return { x: 0, y: 0, w: base.w, h: base.h };
  const { fill, maxZoom, pad, topShare } = { ...FRAME_DEFAULTS, ...opts };
  const h = Math.round(Math.max(bbox.height / fill, bbox.width / (1 - 2 * pad) * base.h / base.w, base.h / maxZoom));
  const w = Math.round(h * base.w / base.h);
  return {
    x: Math.round(bbox.x + bbox.width / 2 - w / 2),
    y: Math.round(bbox.y - (h - bbox.height) * topShare),
    w,
    h,
  };
}

const sameFrame = (a, b, tol = FRAME_TOLERANCE) => ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) < tol);
const frameToViewBox = f => `${f.x} ${f.y} ${f.w} ${f.h}`;
function parseViewBox(s) {
  const [x, y, w, h] = String(s).trim().split(/[\s,]+/).map(Number);
  return { x, y, w, h };
}

/** smallest box around all non-empty boxes; {0,0,0,0} when there are none */
function unionBox(boxes) {
  const real = boxes.filter(b => b.width > 0 || b.height > 0);
  if (!real.length) return { x: 0, y: 0, width: 0, height: 0 };
  const x = Math.min(...real.map(b => b.x)), y = Math.min(...real.map(b => b.y));
  return {
    x, y,
    width: Math.max(...real.map(b => b.x + b.width)) - x,
    height: Math.max(...real.map(b => b.y + b.height)) - y,
  };
}

if (typeof module !== 'undefined') module.exports = { fitFrame, sameFrame, frameToViewBox, parseViewBox, unionBox };
