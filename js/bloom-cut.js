/* Cutting a flower model down to its bloom. fal's models are the whole photo: bloom, stem and leaves, one texture for
   all of it. The stage shows only the bloom, so tools/compress-glb.mjs --bloom cuts the rest away when the levels are built
   (the triangles budget goes to the bloom). Shipped models carry the mark (asset.extras.bloomCut) and are not cut again;
   js/stage3d/heads.js cuts only models without it, at BLOOM_CUT_SHARE. Pure. Classic script; module.exports in Node. */

const BLOOM_CUT_SHARE = .42;                 // the top share of a model's height that is its bloom
/* the 3/4 photo shows a bloom tipped about this far towards the camera (+Z): the model is tipped back so it faces +Y
   before its height is measured */
const BLOOM_CUT_TIP = 35 * Math.PI / 180;
/* the tulips are closed buds made from an upright side photo (assets/flowers/fal/tulip_*_detail.png; an open cup with
   leaves came out as loose petal shells with gaps between them). Their stem stub is the lowest tenth. compress-glb --upright turns them forward by the photo's tip, so
   the stage tipping every model back sets them upright, and cuts them at their neck: the bud is most of their height */
const BLOOM_UPRIGHT_KINDS = ['tulip_yellow', 'tulip_lilac'];
/* the stub stays in (cut lower, the bud's bottom opens and the stage's stem shows through it); compress-glb --stub-paint
   paints its green over so it does not show from above as a green dot between the petal tips */
const BLOOM_CUT_SHARES = { tulip_yellow: .9, tulip_lilac: .9 };

/* a model made from another photo carries that photo's tip in its file (asset.extras.photoTip, radians: 0 for a side
   photo, written by tools/compress-glb.mjs --tip); a model without the mark came from a 3/4 photo */
/** @param {{photoTip?: number}} [extras] the GLB's asset.extras @returns {number} radians to tip the model back */
function photoTipOf(extras) {
  return extras && Number.isFinite(extras.photoTip) ? extras.photoTip : BLOOM_CUT_TIP;
}

/** @param {string} kind @returns {number} the top share of the kind's model that is its bloom */
const bloomCutShare = kind => BLOOM_CUT_SHARES[kind] ?? BLOOM_CUT_SHARE;

/** @param {number[]} q a node's rotation [x, y, z, w] @returns {number[]} it, then turned forward by BLOOM_CUT_TIP round X */
function bloomUprightRotation([x, y, z, w]) {
  const s = Math.sin(BLOOM_CUT_TIP / 2), c = Math.cos(BLOOM_CUT_TIP / 2);   // [s, 0, 0, c] ⊗ q
  return [c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x];
}

/** @param {ArrayLike<number>} ys every vertex's height, the model tipped back @param {number} [share] the bloom's share
 * @returns {number} the height of the cut */
function bloomCutY(ys, share = BLOOM_CUT_SHARE) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < ys.length; i++) { if (ys[i] < lo) lo = ys[i]; if (ys[i] > hi) hi = ys[i]; }
  return hi - (hi - lo) * share;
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

/** Drops the loose bits: keeps only the connected triangle groups with a vertex at or above the cut. Vertices are joined by
 * position (quantised to 1e-5 of the model's height), not by index: fal's models split vertices on UV seams.
 * @param {ArrayLike<number>} indices triangles @param {ArrayLike<number>} xs @param {ArrayLike<number>} ys
 * @param {ArrayLike<number>} zs every vertex, the model tipped back @param {number} cutY
 * @returns {Uint32Array} the triangles of the groups that reach the cut */
function bloomDropIslands(indices, xs, ys, zs, cutY) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < ys.length; i++) { if (ys[i] < lo) lo = ys[i]; if (ys[i] > hi) hi = ys[i]; }
  const step = Math.max((hi - lo) * 1e-5, Number.MIN_VALUE), ids = new Map(), parent = [];
  const idOf = v => {
    const key = `${Math.round(xs[v] / step)},${Math.round(ys[v] / step)},${Math.round(zs[v] / step)}`;
    if (!ids.has(key)) { ids.set(key, parent.length); parent.push(parent.length); }
    return ids.get(key);
  };
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const corner = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const a = find(corner.get(indices[i]) ?? corner.set(indices[i], idOf(indices[i])).get(indices[i]));
    for (let k = 1; k < 3; k++) {
      const v = indices[i + k], b = corner.get(v) ?? corner.set(v, idOf(v)).get(v);
      parent[find(b)] = find(a);
    }
  }
  const alive = new Set();
  for (const [v, id] of corner) if (ys[v] >= cutY) alive.add(find(id));
  const keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    if (alive.has(find(corner.get(indices[i])))) keep.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  return Uint32Array.from(keep);
}

if (typeof module !== 'undefined') module.exports = { bloomCutY, bloomCutKeep, bloomDropIslands, bloomCutShare, bloomUprightRotation, photoTipOf, BLOOM_UPRIGHT_KINDS, BLOOM_CUT_SHARE,
  BLOOM_CUT_TIP };
