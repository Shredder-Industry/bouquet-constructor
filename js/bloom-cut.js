/* Cutting a flower model down to its bloom. fal's models are the whole 3/4 photo: bloom, stem and leaves, one texture for
   all of it. The stage shows only the bloom, so tools/compress-glb.mjs --bloom cuts the rest away when the levels are built
   (the triangles budget goes to the bloom). Shipped models carry the mark (asset.extras.bloomCut) and are not cut again;
   js/stage3d/heads.js cuts only models without it, with a plain cut (no plug, see BLOOM_PLUG_KINDS). Pure. Classic script; module.exports in Node. */

const BLOOM_CUT_SHARE = .42;                 // the top share of a model's height that is its bloom
/* the 3/4 photo shows a bloom tipped about this far towards the camera (+Z): the model is tipped back so it faces +Y
   before its height is measured */
const BLOOM_CUT_TIP = 35 * Math.PI / 180;
/* the cut can slice a cup (a tulip's) above its floor, and the bloom would show a hole at its middle. So the triangles
   that lie below the cut but inside this round the bloom's axis (× the bloom's wider side), down to this far below the cut
   (× the model's height), stay: they close the cup (and add a short stem stub the stage hides) */
const BLOOM_PLUG_RADIUS = .12;
const BLOOM_PLUG_DEPTH = .25;
/* the plug is opt-in: only the kinds whose cup floor the cut slices, so a rebuild of any other kind stays as shipped.
   tools/build-flower-meshes.mjs passes --bloom-plug to compress-glb for these */
const BLOOM_PLUG_KINDS = ['tulip_yellow', 'tulip_lilac'];

/** @param {ArrayLike<number>} ys every vertex's height, the model tipped back @returns {number} the height of the cut */
function bloomCutY(ys) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < ys.length; i++) { if (ys[i] < lo) lo = ys[i]; if (ys[i] > hi) hi = ys[i]; }
  return hi - (hi - lo) * BLOOM_CUT_SHARE;
}

/** Where the cup's floor is, if the cut slices through it.
 * @param {ArrayLike<number>} xs @param {ArrayLike<number>} ys @param {ArrayLike<number>} zs every vertex, the model tipped back
 * @param {number} cutY @returns {{cx: number, cz: number, radius: number, floorY: number}} the bloom's axis (the middle of
 *   its box above the cut), the radius round it and the height below which nothing is kept */
function bloomPlug(xs, ys, zs, cutY) {
  /* the bloom's box is the extents of the vertices at or above the cut (as the stage measures it), its axis the middle of
     that box. Nothing at or above the cut gives an infinite box: the plug then keeps nothing (NaN compares false). */
  let lo = Infinity, hi = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < ys.length; i++) {
    if (ys[i] < lo) lo = ys[i];
    if (ys[i] > hi) hi = ys[i];
    if (ys[i] < cutY) continue;
    if (xs[i] < x0) x0 = xs[i];
    if (xs[i] > x1) x1 = xs[i];
    if (zs[i] < z0) z0 = zs[i];
    if (zs[i] > z1) z1 = zs[i];
  }
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, radius: Math.max(x1 - x0, z1 - z0) * BLOOM_PLUG_RADIUS, floorY: cutY - (hi - lo) * BLOOM_PLUG_DEPTH };
}

/** @param {ArrayLike<number>} indices triangles @param {ArrayLike<number>} ys heights per vertex @param {number} cutY
 * @param {{xs: ArrayLike<number>, zs: ArrayLike<number>, cx: number, cz: number, radius: number, floorY: number}} [plug]
 *   bloomPlug's, with this primitive's xs and zs: also keeps the triangles below the cut that lie in its cylinder
 * @returns {Uint32Array} the triangles with a corner at or above the cut (and the plug's) */
function bloomCutKeep(indices, ys, cutY, plug) {
  const keep = [];
  const inPlug = v => ys[v] >= plug.floorY && Math.hypot(plug.xs[v] - plug.cx, plug.zs[v] - plug.cz) <= plug.radius;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (ys[a] >= cutY || ys[b] >= cutY || ys[c] >= cutY || (plug && inPlug(a) && inPlug(b) && inPlug(c))) keep.push(a, b, c);
  }
  return Uint32Array.from(keep);
}

if (typeof module !== 'undefined') module.exports = { bloomCutY, bloomCutKeep, bloomPlug, BLOOM_PLUG_KINDS, BLOOM_CUT_SHARE, BLOOM_CUT_TIP, BLOOM_PLUG_RADIUS, BLOOM_PLUG_DEPTH };
