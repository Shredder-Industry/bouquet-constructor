/* Which photo of a flower to draw on the 3D bouquet and how to turn it (js/library.js views; spec «Камеры и рисование»).
   The shot follows the angle between the stem (the way the bloom faces) and the way to the camera: looking into the bloom
   → top, at an angle → q34, past 60° → side. From above every flower shows its top shot; greenery lies as its side sprig,
   tip outwards. Pure functions. Classic script, see js/order.js. */

const SHOT_TOP_MAX = 30;       // degrees between the stem and the camera: under this we look into the bloom
const SHOT_Q34_MAX = 60;       // ...under this at three quarters, from here on in profile
const SHOT_SIDE_LEAN = .55;    // a bloom in profile leans with its stem on screen, but not all the way (docs/mockups/dome-3d.html)
const SHOT_SPIN = 6;           // a bloom seen face-on is spun by its roll: rot ±30° → ±180°, so copies differ (TOP_SPIN in js/scene.js)
const SHOT_JITTER = .2;        // a bloom seen from the side keeps a little of its roll (PHOTO_JITTER in js/scene.js)
const SHOT_SHORT = 1;          // a stem shorter than this on screen (seen end-on) has no direction: upright
const SHOT_PROBE = 100;        // length of the stem direction projected to find its direction on screen
const SHOT_DEG = 180 / Math.PI;

const shotCam = typeof camProject === 'function'
  ? { camProject, camFacing, CAM_BIND, CAM_TOP } : require('./camera.js');
const shotDir = typeof domeDir === 'function' ? domeDir : require('./dome.js').domeDir;

/** @param {number} angle degrees between the stem and the way to the camera @returns {'top'|'q34'|'side'} */
function shotName(angle) {
  return angle < SHOT_TOP_MAX ? 'top' : angle < SHOT_Q34_MAX ? 'q34' : 'side';
}

/** @param {{az: number, tilt: number}} stem @param {'side'|'top'} view @returns {number} degrees, 0..180 */
function shotAngle(stem, view) {
  return Math.acos(Math.max(-1, Math.min(1, shotCam.camFacing(stem, view)))) * SHOT_DEG;
}

/* the way the stem runs on screen, from the binding to the head: degrees clockwise from straight up, 0 when seen end-on */
function shotScreenLean(stem, view) {
  const d = shotDir(stem.az, stem.tilt);
  const head = shotCam.camProject({ x: d.x * SHOT_PROBE, y: d.y * SHOT_PROBE, z: d.z * SHOT_PROBE }, view);
  const base = view === 'top' ? shotCam.CAM_TOP : shotCam.CAM_BIND;
  const dx = head.x - base.x, dy = head.y - base.y;
  return Math.hypot(dx, dy) < SHOT_SHORT ? 0 : Math.atan2(dx, -dy) * SHOT_DEG;
}

/**
 * @param {{az: number, tilt: number, rot?: number}} stem @param {{filler?: boolean}} kind @param {'side'|'top'} view
 * @returns {{shot: 'top'|'q34'|'side', rotate: number}} rotate: degrees clockwise on screen
 */
function shotPose(stem, kind, view) {
  const roll = stem.rot || 0;
  if (view === 'top' && kind && kind.filler) return { shot: 'side', rotate: shotScreenLean(stem, 'top') + roll * SHOT_JITTER };
  const shot = view === 'top' ? 'top' : shotName(shotAngle(stem, view));
  if (shot === 'top') return { shot, rotate: roll * SHOT_SPIN };
  const lean = shotScreenLean(stem, view) * (shot === 'side' ? SHOT_SIDE_LEAN : 1);
  return { shot, rotate: lean + roll * SHOT_JITTER };
}

if (typeof module !== 'undefined') module.exports = { SHOT_TOP_MAX, SHOT_Q34_MAX, shotName, shotAngle, shotPose };
