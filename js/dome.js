/* The bouquet as a dome in 3D: every stem leaves the binding in its own direction, its head sits at the stem's end.
   Origin = the binding, Y up, Z towards the viewer of the side view. az: degrees around the vertical (90 faces the side
   camera); tilt: degrees from the vertical (0 = straight up in the centre). Pure functions. Classic script, see js/order.js. */

/* a florist cuts every flower to the dome, whatever its natural height (cm.height still gives the bouquet's size in cm,
   js/measure.js): left at their own lengths, a 55 cm sunflower stood over 40 cm daisies and hid them */
const DOME_LEN_BASE = 250;      // scene units of stem above the binding
const DOME_FILLER_LEN = .8;     // greenery is cut shorter: it tucks in under the flower heads
const DOME_TILT_MAX = 75;       // the steepest a stem may lean out of the bundle
const DOME_RAD = Math.PI / 180;

/** @param {{filler?: boolean}} kind @returns {number} stem length above the binding */
function domeStemLength(kind) {
  return DOME_LEN_BASE * (kind && kind.filler ? DOME_FILLER_LEN : 1);
}

/** @param {number} az @param {number} tilt degrees @returns {{x: number, y: number, z: number}} unit vector */
function domeDir(az, tilt) {
  const a = az * DOME_RAD, t = tilt * DOME_RAD;
  return { x: Math.sin(t) * Math.cos(a), y: Math.cos(t), z: Math.sin(t) * Math.sin(a) };
}

/** @param {{az: number, tilt: number}} stem @param {object} kind @returns {{x: number, y: number, z: number}} head centre */
function domeHead(stem, kind) {
  const d = domeDir(stem.az, stem.tilt), len = domeStemLength(kind);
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

if (typeof module !== 'undefined') module.exports = { DOME_LEN_BASE, DOME_FILLER_LEN, DOME_TILT_MAX, domeStemLength, domeDir, domeHead, domeAngles };
