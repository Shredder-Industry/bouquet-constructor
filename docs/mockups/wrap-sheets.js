/* SPIKE (throwaway): square paper sheets gathered at the tie, for docs/mockups/wrap-sheets.html.
   A florist sets a square sheet corner-up behind the bunch and pinches it at the tie. Here each sheet is that square,
   standing on its diagonal: its middle is gathered into the tie, its top corner points up, its side corners stick out.
   The paper is wider than the cone it covers, so the extra width folds into pleats: deep at the tie, where much paper
   meets a thin bunch, shallow higher up. Uses js/wrap-geom.js's globals (cone, constants). Same output shape as
   wrapGeomPaper, so the stage takes it as is. */

const WRAP_SHEETS_NU = 72, WRAP_SHEETS_NV = 44;
const WRAP_SHEETS_TIE_S = .36;     // where along the sheet's vertical diagonal the tie pinches it (0 bottom corner, 1 top)
const WRAP_SHEETS_SKIRT = .06;     // a little paper below the tie
const WRAP_SHEETS_MAX_PLEAT = .11; // × R: the deepest a pleat goes out
const WRAP_SHEETS_SHARP = .55;     // < 1 makes the pleat's ridge sharp and its valley round, like a pressed crease

/* back ring: tall sheets round the bunch; front: lower, further out, so their edges and the shadow under them show */
const WRAP_SHEETS_LAYERS = [
  { n: 5, span: 2.3, side: 1.25, lift: .16, push: 0, start: -Math.PI / 2, pleats: 8 },
  { n: 3, span: 1.9, side: 1.1, lift: .16, push: .07, start: Math.PI / 2 - .85, pleats: 6 },
];

/* a pressed crease: 0 in the valleys, 1 on the ridges; the ridge is sharp */
function wrapSheetsCrease(x) {
  const tri = 1 - Math.abs(((x % 2) + 2) % 2 - 1);   // 0..1 triangle wave, period 2
  return Math.pow(tri, WRAP_SHEETS_SHARP);
}

function wrapSheetsSheet({ R, phi, span, side, topY, topR, cornerY, push, pleats, seed }) {
  const pos = [], uv = [], indices = [];
  const rand = k => Math.sin(seed * 12.9898 + k * 78.233) * .5 + .5;
  const yt = WRAP_GEOM_TIE_Y * R, bottom = WRAP_GEOM_PAPER_BOTTOM * R;
  const s0 = WRAP_SHEETS_TIE_S;
  const sideY = yt + (cornerY - yt) * (.66 + rand(3) * .1);         // the side corners: a little under half way up
  for (let j = 0; j <= WRAP_SHEETS_NV; j++) {
    const s = (s0 - WRAP_SHEETS_SKIRT) + (1 - s0 + WRAP_SHEETS_SKIRT) * (j / WRAP_SHEETS_NV);
    const hw = s < .5 ? s / .5 : (1 - s) / .5;                       // the diamond's half width, 1 at the side corners
    const up = Math.max(0, (s - s0) / (1 - s0));                     // 0 at the tie, 1 at the top corner
    for (let i = 0; i <= WRAP_SHEETS_NU; i++) {
      const t = i / WRAP_SHEETS_NU * 2 - 1;                          // across the sheet, −1..1
      const across = t * hw;                                         // the paper's own coordinate across (side corners at ±1)
      /* height: the middle line rises from the tie to the top corner; the edges towards the side corners stay lower */
      const midY = s < s0 ? bottom + (yt - bottom) * (s - (s0 - WRAP_SHEETS_SKIRT)) / WRAP_SHEETS_SKIRT : yt + (cornerY - yt) * up;
      const edge = Math.abs(t);
      const y = midY + (sideY - midY) * Math.pow(edge, 2.4) * (s >= .5 ? 1 : Math.min(1, up / ((.5 - s0) / (1 - s0))));
      const a = phi + across * span / 2;
      const coneR = wrapGeomConeR(Math.min(y, topY), R, topY, topR);
      /* pleats: the paper's width here against the arc it covers. Lots of paper on a thin bunch → deep folds */
      const paperW = 2 * hw * side * R, arc = Math.max(1e-6, span * hw * coneR);
      const extra = Math.max(0, 1 - arc / paperW);
      const depth = Math.min(WRAP_SHEETS_MAX_PLEAT * R, Math.sqrt(extra) * paperW / pleats * .5);
      const crease = wrapSheetsCrease(across * pleats + rand(1) * 2);
      /* the edges and corners flop outwards and a little down: paper is not stiff */
      const flop = Math.pow(edge * hw, 3) * .05 * R * up + Math.pow(up, 3) * .05 * R;
      const r = coneR + push * up + depth * crease + flop;
      pos.push(Math.cos(a) * r, y - flop * .25, Math.sin(a) * r);
      uv.push(across * side * 1.6, s * 2.4);
    }
  }
  for (let j = 0; j < WRAP_SHEETS_NV; j++) for (let i = 0; i < WRAP_SHEETS_NU; i++) {
    const a = j * (WRAP_SHEETS_NU + 1) + i, b = a + 1, c = a + WRAP_SHEETS_NU + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  return { positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(indices) };
}

/** same arguments and result as wrapGeomPaper (js/wrap-geom.js) */
function wrapSheetsPaper(heads, R) {
  const { topY, topR } = wrapGeomCone(heads, R);
  const frontEnd = WRAP_GEOM_FRONT_END * R;
  /* the top corner's height: high at the back (-Z), low at the front (+Z), so the flowers show */
  const cornerAt = (a, lift) => frontEnd + lift + (topY - frontEnd - lift) * Math.pow((1 - Math.sin(a)) / 2, .7);
  return WRAP_SHEETS_LAYERS.flatMap((L, li) => Array.from({ length: L.n }, (_, k) => {
    const phi = L.start + (li ? k * .85 : k * (2 * Math.PI / L.n));
    return wrapSheetsSheet({
      R, phi, span: L.span, side: L.side, topY, topR: topR + k * .012 * R, pleats: L.pleats, seed: li * 10 + k + 1,
      cornerY: cornerAt(phi, L.lift * R) + (Math.sin(k * 2.3 + li) * .06) * R, push: (L.push + k * .008) * R,
    });
  }));
}
