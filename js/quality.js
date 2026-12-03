/* Quality level picked by the frame rate the phone actually holds. Pure functions: the WebGL stage calls qualityStep
   every 2 s with the measured fps and performance.now(); tools/build-flower-meshes.mjs reads QUALITY[level].tex/.tris.
   Classic script, see js/dome.js. */

const QUALITY_LEVELS = ['low', 'mid', 'high'];
/* textures (stage 2): fal's atlas is half empty and that half costs a JPEG almost nothing, so a bigger texture adds only
   5–25% to a model's file — the mid level got 1024 and the high one 2048 for sharper blooms */
const QUALITY = {
  low: { pixelRatio: 1, shadowMap: 512, tex: 512, tris: 4000 },
  mid: { pixelRatio: 1.5, shadowMap: 1024, tex: 1024, tris: 10000 },
  high: { pixelRatio: 2, shadowMap: 2048, tex: 2048, tris: 20000 },
};

const QUALITY_UP_FPS = 58;       // a window this smooth counts towards stepping up
const QUALITY_UP_WINDOWS = 2;    // in a row: one lucky window is not a trend
const QUALITY_DOWN_FPS = 45;     // one window below this is already visible stutter: step down at once
const QUALITY_HOLD_MS = 5000;    // after a change the new level needs time to show its real frame rate

/** @param {string|null} saved level remembered on this device @returns {string} */
function qualityStart(saved) {
  return QUALITY_LEVELS.includes(saved) ? saved : 'mid';
}

/** @param {string} level @param {number} now ms @returns {{level: string, since: number, upWindows: number, downgraded: boolean}} */
function qualityState(level, now) {
  return { level, since: now, upWindows: 0, downgraded: false };
}

function qualityShift(st, delta, now) {
  const level = QUALITY_LEVELS[QUALITY_LEVELS.indexOf(st.level) + delta];
  const downgraded = st.downgraded || delta < 0;   // a slow window at the bottom still counts: no climbing back and oscillating
  return level ? { ...st, level, since: now, upWindows: 0, downgraded } : { ...st, upWindows: 0, downgraded };
}

/** @param {{level: string, since: number, upWindows: number, downgraded: boolean}} st
 * @param {number} fps frame rate of the last 2 s window @param {number} now ms @returns {object} the next state; st is untouched */
function qualityStep(st, fps, now) {
  if (!Number.isFinite(fps)) return st;
  // inside the hold the window is not trusted, and it must not feed a streak either
  if (now - st.since < QUALITY_HOLD_MS) return { ...st, upWindows: 0 };
  if (fps < QUALITY_DOWN_FPS) return qualityShift(st, -1, now);
  if (fps < QUALITY_UP_FPS || st.downgraded) return { ...st, upWindows: 0 };
  const upWindows = st.upWindows + 1;
  return upWindows >= QUALITY_UP_WINDOWS ? qualityShift(st, 1, now) : { ...st, upWindows };
}

if (typeof module !== 'undefined') module.exports = { QUALITY_LEVELS, QUALITY, qualityStart, qualityState, qualityStep };
