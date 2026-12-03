/* The WebGL bouquet's real size: where its stems end and how tall and wide it stands, in the rose's scale (a 7 cm rose is
   86 scene units, js/dome.js). One function for the stage (floor, stems, camera) and the size pill, so the pill says what
   the stage shows. Pure. Classic script in an IIFE (helpers private, tests/scripts.test.js); module.exports in Node tests.

   Honest sizes (stage 2 design, the user's call): heads keep their centimetres; the stems below the tie are as long as it
   takes for the promised height (js/measure.js), but never shorter than a third of the bouquet above the tie — a big dome
   that does not fit the promise stands taller, and the pill says so. */

(function (root, globals) {
  const inNode = !globals;
  const { DOME_HEAD_CM, DOME_HEAD_BASE, WRAP_GEOM, bouquetSizeCm } = globals
    || { ...require('./dome.js'), ...require('./wrap-geom.js'), ...require('./measure.js') };

  const CM_PER_UNIT = DOME_HEAD_CM / DOME_HEAD_BASE;
  const MIN_TAIL = 1 / 3;          // × the height from the tie to the top of the heads
  /* a head's model is drawn this much wider than its size: the measured bloom box takes in the sepals and leaves at the
     cut, the petals alone are narrower (js/stage3d/heads.js reads it from here) */
  const WIDEN = 1.15;
  const FILLER_WIDEN = 1.4;        // greenery is drawn as a sprig a little larger than its head size (heads.js too)
  const SIZE_STEP_CM = 5;          // the pill's rounding, as js/measure.js
  const round = v => Math.max(SIZE_STEP_CM, Math.round(v / SIZE_STEP_CM) * SIZE_STEP_CM);

  /**
   * @param {{R: number, heads: {kind: string, head: {x,y,z}, size: number}[]}} layout js/scene3d.js layout3d
   * @param {object} kinds the catalogue's kinds (cm.height, cm.head)
   * @param {number} wrapPadCm how far the paper reaches past the heads on each side, 0 without a wrap
   * @returns {{footY: number, topY: number, reach: number, heightCm: number, diameterCm: number, diameterExactCm: number} | null}
   *   reach: how far the widest head reaches from the axis, scene units
   *   footY / topY in scene units (the stems' foot, the top of the highest head); cm rounded to 5 like the old pill;
   *   null for an empty bouquet
   */
  function stageSizeOf(layout, kinds, wrapPadCm) {
    if (!layout.heads.length) return null;
    const half = h => h.size * (h.filler ? FILLER_WIDEN : WIDEN) / 2;
    const topY = Math.max(...layout.heads.map(h => h.head.y + half(h)));
    const reach = Math.max(...layout.heads.map(h => Math.hypot(h.head.x, h.head.z) + half(h)));
    const tieY = WRAP_GEOM.TIE_Y * layout.R;
    const promised = bouquetSizeCm(layout.heads.map(h => kinds[h.kind]), 0);
    const byPromise = promised ? topY - promised.height / CM_PER_UNIT : -Infinity;
    const footY = Math.min(byPromise, tieY - (topY - tieY) * MIN_TAIL);
    const diameterExactCm = 2 * reach * CM_PER_UNIT + 2 * wrapPadCm;
    return { footY, topY, reach, heightCm: round((topY - footY) * CM_PER_UNIT), diameterCm: round(diameterExactCm), diameterExactCm };
  }

  /* a dragged bud moves the top a little and the promised foot with it: the camera and the floor follow only a real change,
     not every pointermove (a camera snapping back after each drop undid the customer's own zoom) */
  const REFIT_SHARE = .15;   // × R
  /** @param {{topY, footY}|null} prev @param {{topY, footY}|null} next @param {number} prevR @param {number} nextR
   * @returns {boolean} whether the stage refits its camera, floor and shadow box */
  function stageSizeRefit(prev, next, prevR, nextR) {
    if (prevR !== nextR || !prev || !next) return true;
    const far = REFIT_SHARE * nextR;
    return Math.abs(next.topY - prev.topY) > far || Math.abs(next.footY - prev.footY) > far;
  }

  /* «Показать вживую» sends the whole bouquet, stems and all, in a frame of one shape on every screen (stage 3 design) */
  const SHOT = { width: 768, height: 1024, margin: 1.08 };
  /** @param {{topY: number, footY: number, reach: number}} size stageSizeOf's
   * @param {{fovDeg: number, aspect: number, margin: number}} frame the camera's vertical field of view, width/height, air
   * @returns {{targetY: number, dist: number}} where the shot camera looks and how far back it stands so the whole height
   *   and the whole width fit */
  function stageSizeShot(size, { fovDeg, aspect, margin }) {
    const tan = Math.tan(fovDeg / 2 * Math.PI / 180), half = (size.topY - size.footY) / 2;
    return { targetY: (size.topY + size.footY) / 2, dist: Math.max(half * margin / tan, size.reach * margin / (tan * aspect)) };
  }

  /** @param {number} was the camera's distance now @param {number} prevFit the fitted distance it was zoomed from
   * @param {number} nextFit the fitted distance for the new canvas @returns {number} the same zoom on the new canvas */
  function stageSizeKeepZoom(was, prevFit, nextFit) {
    return prevFit > 0 && was > 0 ? nextFit * was / prevFit : nextFit;
  }

  root.stageSizeOf = stageSizeOf;
  root.stageSizeKeepZoom = stageSizeKeepZoom;
  root.stageSizeShot = stageSizeShot;
  root.STAGE_SIZE_SHOT = SHOT;
  root.stageSizeRefit = stageSizeRefit;
  root.STAGE_SIZE_WIDEN = WIDEN;
  root.STAGE_SIZE_FILLER_WIDEN = FILLER_WIDEN;
  if (inNode) module.exports = { stageSizeOf, stageSizeRefit, stageSizeKeepZoom, stageSizeShot, STAGE_SIZE_SHOT: SHOT, STAGE_SIZE_WIDEN: WIDEN, STAGE_SIZE_FILLER_WIDEN: FILLER_WIDEN, STAGE_SIZE_CM_PER_UNIT: CM_PER_UNIT };
})(typeof window !== 'undefined' ? window : globalThis,
  typeof module !== 'undefined' && module.exports ? null : { DOME_HEAD_CM, DOME_HEAD_BASE, WRAP_GEOM, bouquetSizeCm });
