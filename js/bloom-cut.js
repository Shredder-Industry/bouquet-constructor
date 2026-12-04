/* Cutting a flower model down to its bloom. fal's models are the whole 3/4 photo: bloom, stem and leaves, one texture for
   all of it. The stage shows only the bloom, so tools/compress-glb.mjs --bloom cuts the rest away when the levels are built
   (the triangles budget goes to the bloom). js/stage3d/heads.js cuts models without that mark (asset.extras.bloomCut)
   the same way on load. Pure. Classic script; module.exports in Node. */

const BLOOM_CUT_SHARE = .42;                 // the top share of a model's height that is its bloom
/* the 3/4 photo shows a bloom tipped about this far towards the camera (+Z): the model is tipped back so it faces +Y
   before its height is measured */
const BLOOM_CUT_TIP = 35 * Math.PI / 180;

/* a model made from another photo carries that photo's tip in its file (asset.extras.photoTip, radians: 0 for a side
   photo, written by tools/compress-glb.mjs --tip); a model without the mark came from a 3/4 photo */
/** @param {{photoTip?: number}} [extras] the GLB's asset.extras @returns {number} radians to tip the model back */
function photoTipOf(extras) {
  return extras && Number.isFinite(extras.photoTip) ? extras.photoTip : BLOOM_CUT_TIP;
}

/** @param {ArrayLike<number>} ys every vertex's height, the model tipped back @returns {number} the height of the cut */
function bloomCutY(ys) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < ys.length; i++) { if (ys[i] < lo) lo = ys[i]; if (ys[i] > hi) hi = ys[i]; }
  return hi - (hi - lo) * BLOOM_CUT_SHARE;
}

/** @param {ArrayLike<number>} indices triangles @param {ArrayLike<number>} ys heights per vertex @param {number} cutY
 * @returns {Uint32Array} the triangles with a corner at or above the cut */
function bloomCutKeep(indices, ys, cutY) {
  const keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (ys[a] >= cutY || ys[b] >= cutY || ys[c] >= cutY) keep.push(a, b, c);
  }
  return Uint32Array.from(keep);
}

if (typeof module !== 'undefined') module.exports = { bloomCutY, bloomCutKeep, photoTipOf, BLOOM_CUT_SHARE, BLOOM_CUT_TIP };
