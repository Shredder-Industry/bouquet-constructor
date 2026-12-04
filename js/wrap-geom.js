/* The wrapped bouquet's geometry for the WebGL stage: paper sheets fanned round the dome, bare stems below the tie, a satin
   band and bow. Pure functions that return typed arrays (no three.js: a later task builds the meshes), so they run in Node tests.
   Ported from the realism trial (docs/mockups/realism-trial/wrap.js). Units: the dome's scene units, Y up, the binding at 0,
   the front (towards the side camera) is +Z; sizes are fractions of the dome radius R. Classic script, see js/dome.js. */

const WRAP_GEOM_TIE_Y = -.85, WRAP_GEOM_TIE_R = .085;   // where the ribbon binds the bunch, how thick the bunch is there
const WRAP_GEOM_PAPER_BOTTOM = -.93;                    // the paper gathers just under the tie
const WRAP_GEOM_STEM_BOTTOM = -1.6;                     // bare stems below
const WRAP_GEOM_BUNCH = .07;                            // × R: how far a stem sits from the axis at the tie (inside TIE_R)
const WRAP_GEOM_FOOT_FAN = .12, WRAP_GEOM_TAIL_FAN = .14;  // the feet's spread: × R, or × the tail's length if longer
const WRAP_GEOM_FLARE = .75;                            // the cone's profile: < 1 opens fast above the tie, like a real wrap
const WRAP_GEOM_HEAD_CLEAR = 1.05;                      // the whole head stays inside (heads are drawn a little wider than their size)
const WRAP_GEOM_BACK_TOP = .72, WRAP_GEOM_FRONT_END = .14;   // the edge's height at the back (-Z) and at the front (+Z)
const WRAP_GEOM_MIN_TOP_R = 1.1;                        // the paper never opens narrower than this at its top
const WRAP_GEOM_NU = 48, WRAP_GEOM_NV = 40;             // a sheet's grid
const WRAP_GEOM = { TIE_Y: WRAP_GEOM_TIE_Y, STEM_BOTTOM: WRAP_GEOM_STEM_BOTTOM };

/* two layers of sheets: six round the bunch, three as a front skirt outside them */
const WRAP_GEOM_LAYERS = [
  { n: 6, span: 1.45, lift: .12, push: 0, start: -Math.PI / 2 },
  { n: 3, span: 1.3, lift: 0, push: .035, start: Math.PI / 2 - .9 },
];

/* the paper's radius at height y for a cone through the tie and (topY, topR) */
function wrapGeomConeR(y, R, topY, topR) {
  const yt = WRAP_GEOM_TIE_Y * R, rt = WRAP_GEOM_TIE_R * R;
  if (y <= yt) return rt * (1 + .35 * (yt - y) / (yt - WRAP_GEOM_PAPER_BOTTOM * R + 1e-6));
  return rt + (topR - rt) * Math.pow((y - yt) / (topY - yt), WRAP_GEOM_FLARE);
}

/* the narrowest top radius at which every flower head stays inside the cone; greenery is left out, it peeks over the edge */
function wrapGeomFitTopR(heads, R, topY) {
  const yt = WRAP_GEOM_TIE_Y * R, rt = WRAP_GEOM_TIE_R * R;
  return heads.reduce((need, s) => {
    const y = s.head.y;
    if (s.filler || y <= yt || y >= topY) return need;
    const want = Math.hypot(s.head.x, s.head.z) + s.size / 2 * WRAP_GEOM_HEAD_CLEAR;
    return Math.max(need, rt + (want - rt) / Math.pow((y - yt) / (topY - yt), WRAP_GEOM_FLARE));
  }, WRAP_GEOM_MIN_TOP_R * R);
}

/* the back cone every sheet follows: its top height and the radius there. One source for the paper and for the tests */
function wrapGeomCone(heads, R) {
  const topY = WRAP_GEOM_BACK_TOP * R;
  return { topY, topR: wrapGeomFitTopR(heads, R, topY) * 1.04 };
}

/** @param {{head: {x,y,z}, size: number, filler: boolean}[]} heads @param {number} R
 * @returns {(y: number) => number} the (back) paper cone's radius at height y; its `topY` property is where heads are no longer checked */
function wrapGeomPaperRadius(heads, R) {
  const { topY, topR } = wrapGeomCone(heads, R);
  return Object.assign(y => wrapGeomConeR(y, R, topY, topR), { topY });
}

/* one sheet: a band of the cone round azimuth phi, its top edge waved and curled out, soft folds growing upwards */
function wrapGeomSheet({ R, phi, span, topY, topR, push, seed, endY }) {
  const pos = [], uv = [], indices = [];
  const rand = k => Math.sin(seed * 12.9898 + k * 78.233) * .5 + .5;
  const yt = WRAP_GEOM_TIE_Y * R, bottom = WRAP_GEOM_PAPER_BOTTOM * R;
  for (let j = 0; j <= WRAP_GEOM_NV; j++) {
    const v = j / WRAP_GEOM_NV;
    for (let i = 0; i <= WRAP_GEOM_NU; i++) {
      const u = i / WRAP_GEOM_NU, a = phi + (u - .5) * span;
      const wave = Math.sin(u * Math.PI * (2 + rand(1) * 2) + seed) * .05 * R + Math.sin(u * Math.PI * 7 + seed * 3) * .012 * R;
      const top = endY(a) + wave * v;
      const y = bottom + (top - bottom) * v;
      const s = Math.max(0, (y - yt) / (topY - yt));
      const curl = Math.pow(Math.max(0, (v - .8) / .2), 2);
      const folds = (Math.sin(u * Math.PI * (3 + rand(2) * 2) + seed * 5) * .03 + Math.sin(u * Math.PI * 11 + seed) * .008) * R * s;
      const edgeIn = -Math.pow(Math.abs(u - .5) * 2, 6) * .03 * R * s;
      const r = wrapGeomConeR(y, R, topY, topR) + push * s + folds + edgeIn + curl * .14 * R;
      pos.push(Math.cos(a) * r, y - curl * .03 * R, Math.sin(a) * r);
      uv.push(u * span * 1.6, v * 2.2);
    }
  }
  for (let j = 0; j < WRAP_GEOM_NV; j++) for (let i = 0; i < WRAP_GEOM_NU; i++) {
    const a = j * (WRAP_GEOM_NU + 1) + i, b = a + 1, c = a + WRAP_GEOM_NU + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  return { positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(indices) };
}

/* A3: square paper sheets. A florist sets a square sheet corner-up behind the bunch and pinches it at the tie: here each
   sheet is that square standing on its diagonal, its middle gathered into the tie, its top corner pointing up, its side
   corners out. The paper is wider than the cone it covers, so the extra width folds into pleats: deep at the tie, where
   much paper meets a thin bunch, shallow higher up. Pleats and flop only push outwards, so the cone's fit holds. */
const WRAP_GEOM_SQ_NU = 72, WRAP_GEOM_SQ_NV = 44;
const WRAP_GEOM_SQ_TIE_S = .36;     // where along the sheet's vertical diagonal the tie pinches it (0 bottom corner, 1 top)
const WRAP_GEOM_SQ_SKIRT = .06;     // a little paper below the tie
const WRAP_GEOM_SQ_MAX_PLEAT = .11; // × R: the deepest a pleat goes out
const WRAP_GEOM_SQ_SHARP = .55;     // < 1 makes the pleat's ridge sharp and its valley round, like a pressed crease


/* a pressed crease: 0 in the valleys, 1 on the ridges; the ridge is sharp */
function wrapGeomCrease(x) {
  const tri = 1 - Math.abs(((x % 2) + 2) % 2 - 1);   // 0..1 triangle wave, period 2
  return Math.pow(tri, WRAP_GEOM_SQ_SHARP);
}

/** @param {{R, phi, span, side, topY, topR, cornerY, push, pleats, seed}} o @returns {{positions, uvs, indices}} a (NU+1)×(NV+1) grid, row 0 under the tie */
function wrapGeomSquareSheet({ R, phi, span, side, topY, topR, cornerY, push, pleats, seed }) {
  const pos = [], uv = [], indices = [];
  const rand = k => Math.sin(seed * 12.9898 + k * 78.233) * .5 + .5;
  const yt = WRAP_GEOM_TIE_Y * R, bottom = WRAP_GEOM_PAPER_BOTTOM * R;
  const s0 = WRAP_GEOM_SQ_TIE_S;
  const sideY = yt + (cornerY - yt) * (.66 + rand(3) * .1);         // the side corners: a little under half way up
  for (let j = 0; j <= WRAP_GEOM_SQ_NV; j++) {
    const s = (s0 - WRAP_GEOM_SQ_SKIRT) + (1 - s0 + WRAP_GEOM_SQ_SKIRT) * (j / WRAP_GEOM_SQ_NV);
    const hw = s < .5 ? s / .5 : (1 - s) / .5;                       // the diamond's half width, 1 at the side corners
    const up = Math.max(0, (s - s0) / (1 - s0));                     // 0 at the tie, 1 at the top corner
    for (let i = 0; i <= WRAP_GEOM_SQ_NU; i++) {
      const t = i / WRAP_GEOM_SQ_NU * 2 - 1;                          // across the sheet, −1..1
      const across = t * hw;                                         // the paper's own coordinate across (side corners at ±1)
      /* height: the middle line rises from the tie to the top corner; the edges towards the side corners stay lower */
      const midY = s < s0 ? bottom + (yt - bottom) * (s - (s0 - WRAP_GEOM_SQ_SKIRT)) / WRAP_GEOM_SQ_SKIRT : yt + (cornerY - yt) * up;
      const edge = Math.abs(t);
      const y = midY + (sideY - midY) * Math.pow(edge, 2.4) * (s >= .5 ? 1 : Math.min(1, up / ((.5 - s0) / (1 - s0))));
      const a = phi + across * span / 2;
      const coneR = wrapGeomConeR(Math.min(y, topY), R, topY, topR);
      /* pleats: the paper's width here against the arc it covers. Lots of paper on a thin bunch → deep folds */
      const paperW = 2 * hw * side * R, arc = Math.max(1e-6, span * hw * coneR);
      const extra = Math.max(0, 1 - arc / paperW);
      const depth = Math.min(WRAP_GEOM_SQ_MAX_PLEAT * R, Math.sqrt(extra) * paperW / pleats * .5);
      const crease = wrapGeomCrease(across * pleats + rand(1) * 2);
      /* the edges and corners flop outwards and a little down: paper is not stiff */
      const flop = Math.pow(edge * hw, 3) * .05 * R * up + Math.pow(up, 3) * .05 * R;
      const r = coneR + push * up + depth * crease + flop;
      pos.push(Math.cos(a) * r, y - flop * .25, Math.sin(a) * r);
      uv.push(across * side * 1.6, s * 2.4);
    }
  }
  for (let j = 0; j < WRAP_GEOM_SQ_NV; j++) for (let i = 0; i < WRAP_GEOM_SQ_NU; i++) {
    const a = j * (WRAP_GEOM_SQ_NU + 1) + i, b = a + 1, c = a + WRAP_GEOM_SQ_NU + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  return { positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(indices) };
}

/** @param {{head: {x,y,z}, size: number, filler: boolean}[]} heads layout3d's heads @param {number} R the dome's radius
 * @returns {{positions: Float32Array, uvs: Float32Array, indices: Uint32Array}[]} sheets: the back ones first, then the front skirt */
function wrapGeomPaper(heads, R) {
  const { topY: backTop, topR: backR } = wrapGeomCone(heads, R);
  const frontEnd = WRAP_GEOM_FRONT_END * R;
  /* the edge slopes from high at the back (-Z) to low at the front (+Z, towards the side camera): flowers show in front */
  const sloped = lift => a => frontEnd + lift + (backTop - frontEnd - lift) * Math.pow((1 - Math.sin(a)) / 2, .7);
  return WRAP_GEOM_LAYERS.flatMap((L, li) => Array.from({ length: L.n }, (_, k) => wrapGeomSheet({
    R, phi: L.start + (li ? k * .9 : k * (2 * Math.PI / L.n)), span: L.span, topY: backTop, topR: backR + k * .012 * R,
    endY: sloped(L.lift * R), push: (L.push + k * .01) * R, seed: li * 10 + k + 1,
  })));
}

/** @param {number} [footY] where the stems end (js/stage-size.js: the bouquet's real height); default the old short tail
 * @returns {{from: {x,y,z}, to: {x,y,z}, width: number}[]} two segments per stem: the visible part runs from the head
 * through the binding, then fans a little below it */
function wrapGeomStems(heads, R, footY = WRAP_GEOM_STEM_BOTTOM * R) {
  return heads.flatMap((s, i) => {
    const width = s.filler ? 2.2 : 3.4;
    /* the stem ends a little inside its head (.82), so the cut end does not poke out of the petals */
    const head = { x: s.head.x * .82, y: s.head.y * .82, z: s.head.z * .82 };
    /* the bunch fills the tie (a dozen stems is a hand-thick bundle, not one strand) and its tail fans with its length:
       stage 2's honest tails are several R long, and a fixed spread read as a lollipop stick */
    const tieY = WRAP_GEOM_TIE_Y * R, fan = Math.max(WRAP_GEOM_FOOT_FAN * R, WRAP_GEOM_TAIL_FAN * (tieY - footY));
    const tie = { x: s.dir.x * WRAP_GEOM_BUNCH * R, y: tieY, z: s.dir.z * WRAP_GEOM_BUNCH * R };
    const foot = { x: -s.dir.x * fan, y: footY - (i % 3) * .03 * R, z: -s.dir.z * fan };
    return [{ from: head, to: tie, width }, { from: tie, to: foot, width }];
  });
}

/* a flat ribbon along points; side(t) gives the direction its width lies in (any length, it is normalised here) */
function wrapGeomRibbon(points, width, side) {
  const pos = [], uv = [], indices = [];
  points.forEach((p, i) => {
    const d = side(i / (points.length - 1)), len = Math.hypot(d.x, d.y, d.z) || 1, k = width / 2 / len;
    pos.push(p.x - d.x * k, p.y - d.y * k, p.z - d.z * k, p.x + d.x * k, p.y + d.y * k, p.z + d.z * k);
    const u = i / (points.length - 1);   // along the ribbon; v across it, for a woven or twine texture
    uv.push(u, 0, u, 1);
    if (i) indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  });
  return { positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(indices) };
}

const wrapGeomCurve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** @returns {{positions: Float32Array, indices: Uint32Array}[]} the band round the tie, two loops, two tails and the knot of a bow
 * at the front (+Z) */
function wrapGeomBow(R) {
  const y = WRAP_GEOM_TIE_Y * R, r = WRAP_GEOM_TIE_R * R * 1.12, W = .1 * R, L = .4 * R, D = .07 * R;
  const knot = { x: 0, y, z: r + 4 };
  const band = wrapGeomRibbon(wrapGeomCurve(48, t => ({ x: Math.cos(t * 2 * Math.PI) * r, y, z: Math.sin(t * 2 * Math.PI) * r })),
    W, () => ({ x: 0, y: 1, z: 0 }));
  /* two loops: each a flattened ring lying out to the side, its ribbon face towards the viewer (width along Y);
     a tail hangs from the knot, its face forward too, with a little twist */
  const sides = [-1, 1].flatMap(sx => [
    wrapGeomRibbon(wrapGeomCurve(48, t => {
      const a = t * 2 * Math.PI;
      return { x: sx * (1 - Math.cos(a)) / 2 * L, y: knot.y + (1 - Math.cos(a)) / 2 * .1 * R, z: knot.z + Math.sin(a) * D };
    }), W * 1.15, t => ({ x: sx * .35 * Math.sin(t * Math.PI), y: 1, z: 0 })),
    wrapGeomRibbon(wrapGeomCurve(30, t => ({ x: sx * (.03 + t * .14) * R, y: knot.y - t * .6 * R, z: knot.z + .02 * R + Math.sin(t * Math.PI) * .04 * R })),
      W, t => ({ x: 1, y: sx * .25, z: Math.sin(t * 2.4) * .5 })),
  ]);
  const knotBand = wrapGeomRibbon(wrapGeomCurve(24, t => {
    const a = t * 2 * Math.PI;
    return { x: 0, y: knot.y + Math.sin(a) * .035 * R, z: knot.z + .01 * R + Math.cos(a) * .025 * R };
  }), W * .8, () => ({ x: 1, y: 0, z: 0 }));
  return [band, ...sides, knotBand];
}

if (typeof module !== 'undefined') module.exports = { wrapGeomPaper, wrapGeomStems, wrapGeomBow, wrapGeomPaperRadius, WRAP_GEOM,
  wrapGeomSquareSheet, wrapGeomCone, wrapGeomConeR, WRAP_GEOM_SQ_NU, WRAP_GEOM_SQ_NV };
