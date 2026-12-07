/* «Оживить»: the bouquet sways with the phone's tilt (docs/superpowers/specs/2026-12-07-stage-wow-design.md). Pure math,
   no three import: tests read it, js/stage3d/stage.js turns the angles into a camera offset. Degrees throughout. */

export const TILT = Object.freeze({
  AZ_MAX: 10,     // the camera's turn round the bouquet for a full sideways tilt
  EL_MAX: 6,      // its rise or fall for a full forward or back tilt
  FULL_AT: 25,    // phone tilt from where it was held that gives the full angle
  DEAD: 1,        // hand tremor below this is ignored
  EASE: .12,      // share of the way to the target covered in one 60 fps frame
  REDRAW: .05,    // a smaller change of the smoothed angle draws no frame
});

const FRAME_MS = 1000 / 60;

/* gamma lives in −90..90 and jumps by 180 when the phone passes vertical: a delta is taken the short way round */
const wrap180 = d => ((d + 90) % 180 + 180) % 180 - 90;

function axis(delta, max) {
  const mag = Math.abs(delta) - TILT.DEAD;
  if (mag <= 0) return 0;
  return Math.sign(delta) * Math.min(1, mag / (TILT.FULL_AT - TILT.DEAD)) * max;
}

/**
 * @param {number} beta @param {number} gamma the phone's DeviceOrientationEvent angles now
 * @param {{beta: number, gamma: number}} base the angles when the sway was switched on (or the finger let go)
 * @returns {{az: number, el: number}} where the camera should turn and rise, degrees
 */
export function tiltTarget(beta, gamma, base) {
  return {
    az: axis(wrap180(gamma - base.gamma), TILT.AZ_MAX) || 0,
    el: axis(wrap180(beta - base.beta), TILT.EL_MAX) || 0,
  };
}

/**
 * One frame of smoothing. While a finger holds the stage the sway eases out to nothing.
 * @param {{az: number, el: number}} cur @param {{az: number, el: number}} target @param {number} dtMs since the last frame
 * @param {boolean} held a finger is on the stage
 * @returns {{next: {az: number, el: number}, changed: boolean}} changed: worth drawing a frame for
 */
export function tiltStep(cur, target, dtMs, held) {
  const goal = held ? { az: 0, el: 0 } : target;
  const k = 1 - Math.pow(1 - TILT.EASE, Math.max(0, dtMs) / FRAME_MS);
  const next = { az: cur.az + (goal.az - cur.az) * k, el: cur.el + (goal.el - cur.el) * k };
  const changed = Math.abs(next.az - cur.az) > TILT.REDRAW || Math.abs(next.el - cur.el) > TILT.REDRAW;
  return { next, changed };
}

/**
 * The camera's polar angle after a sway of `el` degrees up, kept between the pole and the camera's floor (the owner's
 * horizon, 2026-12-07: the camera never goes under the bouquet's middle).
 * @param {number} phi radians, 0 = straight above @param {number} el degrees, > 0 raises the camera
 * @param {number} minPhi @param {number} maxPhi radians @returns {number}
 */
export function tiltPhi(phi, el, minPhi, maxPhi) {
  return Math.min(maxPhi, Math.max(minPhi, phi - el * Math.PI / 180));
}
