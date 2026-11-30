/* Depth on the stage: buds deeper in the dome are a little smaller and darker, stems fan out from the binding.
   Pure functions. Classic script, see js/order.js. */

const DEPTH_SHRINK = .08;   // the deepest bud is this much smaller...
const DEPTH_DIM = .1;       // ...and this much darker; small enough that a powder rose stays powder
const STEM_BIND_SPREAD = .05, STEM_TAIL_SPREAD = .2;   // how far apart stems meet at the binding and leave it below

const round3 = v => Math.round(v * 1000) / 1000;

/**
 * @param {number} t depth from 0 (front, or centre seen from above) to 1 (deepest); clamped, NaN counts as 0
 * @returns {{scale: number, brightness: number}}
 */
function depthStyle(t) {
  const d = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  return { scale: round3(1 - DEPTH_SHRINK * d), brightness: round3(1 - DEPTH_DIM * d) };
}

/**
 * A stem runs straight from its head to the binding, then carries on past it to the other side, as in a spiral bouquet.
 * @param {{x: number, y: number}} head where the stem leaves the head
 * @param {{x: number, y: number}} bind the binding point
 * @param {number} [spread] share of the head's offset kept at the binding: the bundle's thickness there
 * @returns {{ctrl: {x: number, y: number}, bindX: number, endX: number}} quadratic control point, x at the binding, x of the cut end
 */
function stemCurve(head, bind, spread = STEM_BIND_SPREAD) {
  const dx = head.x - bind.x, bindX = bind.x + dx * spread;
  return {
    ctrl: { x: (head.x + bindX) / 2, y: (head.y + bind.y) / 2 },
    bindX,
    endX: bindX - dx * STEM_TAIL_SPREAD,
  };
}

if (typeof module !== 'undefined') module.exports = { depthStyle, stemCurve };
