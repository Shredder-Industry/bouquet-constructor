/* The bouquet as a dome in 3D: every stem leaves the binding in its own direction, its head sits at the stem's end.
   Origin = the binding, Y up, Z towards the viewer of the side view. az: degrees around the vertical (90 faces the side
   camera); tilt: degrees from the vertical (0 = straight up in the centre). Pure functions. Classic script, see js/order.js. */

/* a florist cuts every flower to the dome, whatever its natural height (cm.height still gives the bouquet's size in cm,
   js/measure.js): left at their own lengths, a 55 cm sunflower stood over 40 cm daisies and hid them */
const DOME_LEN_BASE = 250;      // scene units of stem above the binding
const DOME_FILLER_LEN = 1.2;    // greenery stands a little longer: it peeks out round the cap, between the flowers and the paper
const DOME_TILT_MAX = 88;       // the steepest a stem may lean out of the bundle: a tall cap reaches down its sides
const DOME_RAD = Math.PI / 180;

/* a head's width in scene units from its real size: a rose (7 cm) is 86, softened by a power so a 18 cm hydrangea does
   not dwarf the bouquet (docs/mockups/dome-3d.html); greenery is drawn as a lighter sprig. A spray rose is a sprig of
   small blooms: it is as wide as the sprig (cm.spray), not as one bloom */
const DOME_HEAD_BASE = 86, DOME_HEAD_CM = 7, DOME_HEAD_POW = .6, DOME_FILLER_HEAD = .75;
/** @param {{cm?: {head?: number, spray?: number}, filler?: boolean}} kind
 * @param {number} [pow] the softening; 1 sizes heads by their centimetres (the WebGL stage, js/scene3d.js headPow)
 * @returns {number} head width in scene units */
function domeHeadSize(kind, pow = DOME_HEAD_POW) {
  const cm = (kind && kind.cm && (kind.cm.spray || kind.cm.head)) || DOME_HEAD_CM;
  return DOME_HEAD_BASE * Math.pow(cm / DOME_HEAD_CM, pow) * (kind && kind.filler ? DOME_FILLER_HEAD : 1);
}

/* the dome's radius (the flowers' stem length) follows the bouquet: its flower heads fill a cap
   down to DOME_CAP from the vertical. One radius for every bouquet left a few flowers on the flat top of a big sphere:
   seen from the side they stood in rows like a wall, not a dome */
const DOME_FILL = .78;          // cap area per head area: heads overlap (physics PHYS_PEN), the bouquet reads as a mass of flowers
const DOME_CAP = 80;            // degrees: the outermost flowers lean about this far (a round, tall cap as in a real big bouquet)
const DOME_R_MIN = 70, DOME_R_MAX = 400;   // a single flower still has a stem; 51 of the biggest heads (hydrangea) fit
/** @param {number[]} sizes the flower heads' widths (greenery not counted)
 * @param {number} [cap] degrees the outermost flowers lean: a steeper layout (js/scene3d.js tiltMax) has a lower cap, so a bigger dome
 * @returns {number} dome radius */
function domeRadius(sizes, cap = DOME_CAP) {
  const area = sizes.reduce((sum, d) => sum + Math.PI * (d / 2) ** 2, 0) * DOME_FILL;
  const r = Math.sqrt(area / (2 * Math.PI * (1 - Math.cos(cap * DOME_RAD))));
  return Math.min(DOME_R_MAX, Math.max(DOME_R_MIN, r));
}

/** @param {{filler?: boolean}} kind @param {number} [radius] the dome's (domeRadius) @returns {number} stem length above the binding */
function domeStemLength(kind, radius = DOME_LEN_BASE) {
  return radius * (kind && kind.filler ? DOME_FILLER_LEN : 1);
}

/** @param {number} az @param {number} tilt degrees @returns {{x: number, y: number, z: number}} unit vector */
function domeDir(az, tilt) {
  const a = az * DOME_RAD, t = tilt * DOME_RAD;
  return { x: Math.sin(t) * Math.cos(a), y: Math.cos(t), z: Math.sin(t) * Math.sin(a) };
}

/** @param {{az: number, tilt: number}} stem @param {object} kind @param {number} [radius] @returns {{x, y, z}} head centre */
function domeHead(stem, kind, radius = DOME_LEN_BASE) {
  const d = domeDir(stem.az, stem.tilt), len = domeStemLength(kind, radius);
  return { x: d.x * len, y: d.y * len, z: d.z * len };
}

/** @param {{x: number, y: number, z: number}} p any length @returns {{az: number, tilt: number}} az 0..360, tilt 0..180 */
function domeAngles(p) {
  const flat = Math.hypot(p.x, p.z), len = Math.hypot(flat, p.y);
  if (!len) return { az: 0, tilt: 0 };
  const tilt = Math.acos(Math.max(-1, Math.min(1, p.y / len))) / DOME_RAD;
  const az = flat ? ((Math.atan2(p.z, p.x) / DOME_RAD) + 360) % 360 : 0;
  return { az, tilt };
}

if (typeof module !== 'undefined') module.exports = { DOME_HEAD_CM, DOME_HEAD_BASE, domeHeadSize, domeRadius, DOME_CAP, DOME_R_MIN, DOME_R_MAX, DOME_LEN_BASE, DOME_FILLER_LEN, DOME_TILT_MAX, domeStemLength, domeDir, domeHead, domeAngles };
