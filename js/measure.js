/* Approximate bouquet size in cm for the stage hint. Pure function. Classic script, see js/order.js.
   Works from the real head sizes, not the drawing: drawn heads are not to scale with photo heads. */

const SIZE_STEP_CM = 5;       // the hint is rough on purpose: whole 5 cm steps, never zero
const HEAD_OVERLAP = .7;      // heads overlap in the dome; same as PACK_OVERLAP in js/layout.js
const roundSize = v => Math.max(SIZE_STEP_CM, Math.round(v / SIZE_STEP_CM) * SIZE_STEP_CM);

/**
 * Height: the tallest stem. Diameter: a dome packed from the flower heads (greenery rings the edge,
 * so it counts only when there are no flowers), plus one widest head for the rim, plus the wrap on both sides.
 * A sprig wider than its head (cm.spray: lavender's spikes) rings the rim as wide as it is, when it is the widest there.
 * @param {Array<{filler?: boolean, cm?: {head: number, height: number, spray?: number}}>} kinds one entry per stem; no cm = skipped
 * @param {number} wrapPadCm how far the wrap reaches past the flowers on each side, 0 without wrap
 * @returns {{height: number, diameter: number} | null} null when nothing in the bouquet has a size
 */
function bouquetSizeCm(kinds, wrapPadCm) {
  const sized = kinds.filter(k => k && k.cm);
  if (!sized.length) return null;
  const flowers = sized.filter(k => !k.filler), dome = flowers.length ? flowers : sized;
  const radius = Math.sqrt(dome.reduce((sum, k) => sum + (k.cm.head * HEAD_OVERLAP / 2) ** 2, 0));
  const sprigs = sized.filter(k => k.filler && k.cm.spray).map(k => k.cm.spray);
  const widest = Math.max(...dome.map(k => k.cm.head), ...sprigs);
  return {
    height: roundSize(Math.max(...sized.map(k => k.cm.height))),
    diameter: roundSize(2 * radius + widest + 2 * wrapPadCm),
  };
}

if (typeof module !== 'undefined') module.exports = { bouquetSizeCm };
