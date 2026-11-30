/* Weight on the stage: heavy buds at the edge of the dome lean outwards on bowed stems, a dropped bud sways.
   Weight is the real head size in cm (js/library.js, the shop may correct it in js/shop.js). Pure functions. Classic script, see js/order.js. */

const DEFAULT_HEAD_CM = 6;     // a flower without a size counts as a medium bud
const TILT_PER_CM = 2.3;       // degrees of lean per cm of head, at the full edge
const MAX_TILT = 25;           // the lean never hides a bud: at most this many degrees
const EDGE_SPAN = 120;         // scene units from the binding where a bud counts as fully at the edge
const BOW_PER_CM = 3.4;        // how far a stem bows outwards per cm of head, at the full edge
const SWAY_MAX_DEG = 7, SWAY_MIN_DEG = 3, SWAY_DEG_PER_CM = .25;
const SWAY_BASE_MS = 450, SWAY_MS_PER_CM = 15;

const round1 = v => Math.round(v * 10) / 10 + 0;   // + 0 turns -0 into 0, so the SVG never says "-0"
const edgeShare = dx => Math.min(1, Math.abs(dx) / EDGE_SPAN);

/** @param {{cm?: {head: number}}} kind @returns {number} head diameter in cm */
const headCm = kind => (kind && kind.cm && kind.cm.head) || DEFAULT_HEAD_CM;

/**
 * @param {number} dx head x minus the binding x, scene units (negative = left)
 * @param {number} cm head diameter in cm
 * @returns {number} extra lean in degrees, outwards (same sign as dx)
 */
function headTilt(dx, cm) {
  return round1(Math.sign(dx) * Math.min(MAX_TILT, cm * TILT_PER_CM * edgeShare(dx)));
}

/**
 * @param {number} dx head x minus the binding x
 * @param {number} cm head diameter in cm
 * @returns {{x: number, y: number}} shift of the stem's control point: outwards and up
 */
function stemBow(dx, cm) {
  const bow = cm * BOW_PER_CM * edgeShare(dx);
  return { x: round1(Math.sign(dx) * bow), y: round1(-bow / 2) };
}

/** @param {number} cm @returns {{deg: number, ms: number}} first swing and how long the sway lasts */
function swayMotion(cm) {
  return {
    deg: Math.min(SWAY_MAX_DEG, Math.max(SWAY_MIN_DEG, SWAY_MAX_DEG - cm * SWAY_DEG_PER_CM)),
    ms: Math.round(SWAY_BASE_MS + cm * SWAY_MS_PER_CM),
  };
}

/* how heavy the whole bouquet is for its wrap: head area summed, 1 = about 51 roses (the largest bouquet).
   Square root, so the paper already opens visibly for an everyday 11-rose bouquet (about half) and keeps opening after */
const LOAD_FULL_CM2 = 2450;

/** @param {number[]} cms head diameters in cm, one per stem @returns {number} 0..1, rounded to 0.01 */
function bouquetLoad(cms) {
  const area = cms.reduce((sum, cm) => sum + cm * cm, 0);
  return Math.round(Math.sqrt(Math.min(1, area / LOAD_FULL_CM2)) * 100) / 100;
}

if (typeof module !== 'undefined') module.exports = { DEFAULT_HEAD_CM, headCm, headTilt, stemBow, swayMotion, bouquetLoad };
