/* Approximate bouquet size in cm for the stage hint. Pure function. Classic script, see js/order.js. */

const SIZE_STEP_CM = 5;   // the hint is rough on purpose: whole 5 cm steps, never zero
const roundSize = v => Math.max(SIZE_STEP_CM, Math.round(v / SIZE_STEP_CM) * SIZE_STEP_CM);

/**
 * @param {Array<{cm?: {head: number, height: number}}>} kinds one entry per stem; entries without cm are skipped
 * @param {number} spanUnits width of the flower dome in scene units, heads included
 * @param {number} cmPerUnit centimetres per scene unit
 * @param {number} wrapPadUnits how far the wrap reaches past the flowers on each side, 0 without wrap
 * @returns {{height: number, diameter: number} | null} null when nothing in the bouquet has a size
 */
function bouquetSizeCm(kinds, spanUnits, cmPerUnit, wrapPadUnits) {
  const heights = kinds.filter(k => k && k.cm).map(k => k.cm.height);
  if (!heights.length) return null;
  return {
    height: roundSize(Math.max(...heights)),
    diameter: roundSize((spanUnits + 2 * wrapPadUnits) * cmPerUnit),
  };
}

if (typeof module !== 'undefined') module.exports = { bouquetSizeCm };
