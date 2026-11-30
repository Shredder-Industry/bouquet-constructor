/* Side-view florist wrap: a fan of sheets behind the flowers and two crossed sheets in front,
   with paper grain, pleats gathered at the binding, a rolled top edge and a soft shadow on the flowers.
   Pure string builders, no DOM. Classic script, see js/order.js. */

const WRAP_BACK_SHEETS = 6;
/* heights below the binding (bind.y): the front sheets meet under the ribbon, the back sheets start just above that */
const WRAP_GATHER_DY = 62, WRAP_BACK_BASE_DY = 40;
const WRAP_FRONT_TOP_DY = -28;  // the front sheets' top edge stays at least this far above the binding
/* the binding of an everyday bouquet; a wide one is tied lower (wrapBinding) */
const WRAP_BIND = { x: 200, y: 400 };
const WRAP_CONE = .42;          // front sheets at least this tall for their width, so the wrap stays a cone
const WRAP_PAD = 40;            // how far the paper reaches past the outermost flower
/* paper grain strength per material; unknown materials get plain paper */
const WRAP_GRAIN = { kraft: .2, paper: .08, felt: .12 };

/* amt in -1..1: towards black (negative) or white (positive) */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const channel = c => {
    const v = amt < 0 ? c * (1 + amt) : c + (255 - c) * amt;
    return Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  };
  return `#${channel(n >> 16 & 255)}${channel(n >> 8 & 255)}${channel(n & 255)}`;
}

const f1 = v => v.toFixed(1);

/* photo paper grain (assets/wrap/*.jpg: grey, centred on mid-grey, tileable) laid over the flat colour with soft-light,
   so the same texture works for every colour; clipped to the sheets it textures */
const WRAP_TEX = { kraft: 'kraft', paper: 'paper', felt: 'felt' };
const WRAP_TEX_SIZE = 150;
let texSeq = 0;
/* light: a paper light filter id; it goes on the sheets alone. On a group holding the 800×900 grain rect the filter region
   would cover the whole stage (a clip does not shrink a bounding box) and be recomputed on every redraw */
/* The clip takes only the filled sheets: an unfilled line (edge, pleat) still counts as a closed shape in a clip path,
   and the sliver it closed above the front edge let the grey grain through as a band */
const filledOnly = paths => paths.replace(/<path[^>]*fill="none"[^>]*\/>/g, '').replace(/<g[^>]*>|<\/g>/g, '');
function textured(paths, light) {
  const id = `wrapClip${++texSeq}`;
  return (light ? `<g filter="url(#${light})">${paths}</g>` : paths) + `<clipPath id="${id}">${filledOnly(paths)}</clipPath>`
    + `<rect x="-200" y="-200" width="800" height="900" fill="url(#wrapTex)" clip-path="url(#${id})" style="mix-blend-mode:soft-light" pointer-events="none"/>`;
}

/* grain is mixed in through the alpha channel of a noise layer, so it works on any colour */
const grainStrength = w => WRAP_GRAIN[w && w.texture] ?? WRAP_GRAIN.paper;

/* Paper under the scene light (js/light.js: from the top left): a ridged noise crumples the sheet into soft facets,
   the sheet's blurred outline rounds its edges, and the light shades both. Each layer gets its own crumple (seed),
   so overlapping sheets do not show the same creases. Felt barely creases, kraft creases most. */
/* low relief and broad facets: at 4 and a fine crumple the sheets read as hammered metal, not paper */
const PAPER_RELIEF = { kraft: 2.8, paper: 1.9, felt: 1 };
const PAPER_LAYERS = { paperLitBack: 3, paperLitFront: 11, paperLitTop: 17 };   // filter id: crumple seed
const PAPER_LIGHT = { azimuth: 225, elevation: 45, color: '#FFF6EC', gain: 1.3, base: .08 };

function paperLight(id, seed, relief) {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">`
    + `<feTurbulence type="turbulence" baseFrequency=".007 .011" numOctaves="2" seed="${seed}" result="crumple"/>`
    + '<feGaussianBlur in="SourceAlpha" stdDeviation="5" result="edge"/>'
    + '<feComposite in="crumple" in2="edge" operator="arithmetic" k1="0" k2=".55" k3=".45" k4="0" result="bump"/>'
    + `<feDiffuseLighting in="bump" surfaceScale="${relief}" diffuseConstant="1" lighting-color="${PAPER_LIGHT.color}" result="light">`
    + `<feDistantLight azimuth="${PAPER_LIGHT.azimuth}" elevation="${PAPER_LIGHT.elevation}"/></feDiffuseLighting>`
    + `<feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="${PAPER_LIGHT.gain}" k2="${PAPER_LIGHT.base}" k3="0" k4="0" result="shaded"/>`
    + '<feComposite in="shaded" in2="SourceAlpha" operator="in"/></filter>';
}

/* speck alpha falls from about `g` to 0 across the noise range: darker flecks, never a flat tint */
function wrapDefs(w) {
  const relief = PAPER_RELIEF[w && w.texture] ?? PAPER_RELIEF.paper;
  const g = grainStrength(w);
  return Object.entries(PAPER_LAYERS).map(([id, seed]) => paperLight(id, seed, relief)).join('')
    + '<filter id="wrapGrain" x="0" y="0" width="100%" height="100%">'
    + '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="noise"/>'
    + `<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${(-3 * g).toFixed(2)} ${(2.1 * g).toFixed(2)}" result="speck"/>`
    + '<feComposite in="speck" in2="SourceGraphic" operator="in" result="grain"/>'
    + '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="grain"/></feMerge></filter>'
    + `<pattern id="wrapTex" patternUnits="userSpaceOnUse" width="${WRAP_TEX_SIZE}" height="${WRAP_TEX_SIZE}">`
    + `<image href="assets/wrap/${WRAP_TEX[w && w.texture] || 'paper'}.jpg" width="${WRAP_TEX_SIZE}" height="${WRAP_TEX_SIZE}"/></pattern>`
    + '<filter id="wrapBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>'
    /* the front sheets' top edge throws a soft shadow down into the cone and onto the stems */
    + '<filter id="wrapShadow" x="-10%" y="-20%" width="120%" height="140%">'
    + '<feDropShadow dx="0" dy="-2" stdDeviation="6" flood-color="#1C140E" flood-opacity=".22"/></filter>'
    /* each back sheet lies on the one behind it: a shadow down and to the right, away from the top-left light */
    + '<filter id="sheetShade" x="-20%" y="-20%" width="140%" height="140%">'
    + '<feDropShadow dx="3" dy="4" stdDeviation="4" flood-color="#1C140E" flood-opacity=".26"/></filter>'
    /* a cut paper edge is never ruler-straight: a faint, slow wobble (at 7 it looked torn) */
    /* the front sheets curve round the cone: in shade at both sides, lit a little left of the middle */
    + '<linearGradient id="coneShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1C140E" stop-opacity=".26"/>'
    + '<stop offset=".3" stop-color="#FFF8EE" stop-opacity=".12"/><stop offset=".55" stop-color="#FFF8EE" stop-opacity="0"/>'
    + '<stop offset=".82" stop-color="#1C140E" stop-opacity=".1"/><stop offset="1" stop-color="#1C140E" stop-opacity=".3"/></linearGradient>'
    + '<filter id="paperEdge" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018"'
    + ` numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${PAPER_WOBBLE}"`
    + ' xChannelSelector="R" yChannelSelector="G"/></filter>';
}

/* vertical light falloff: light at the top edge, darker down in the cone where the paper is gathered.
   lit: how much the sheet faces the top-left light (−1..1), so sheets on the left read lighter than those on the right */
function sheetGradient(id, color, lit = 0) {
  const c = shade(color, lit);
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${lit >= 0 ? .4 : -.4}" y2="1">`
    + `<stop offset="0" stop-color="${shade(c, .14)}"/><stop offset=".55" stop-color="${c}"/>`
    + `<stop offset="1" stop-color="${shade(c, -.32)}"/></linearGradient>`;
}

const WRAP_SIDE_BULGE = 10;      // sides of a sheet bow outwards instead of running straight
/* a heavy bouquet (load 1, js/weight.js bouquetLoad) pushes the paper open: wider, sides bowing out, top edges sagging,
   and the outer back sheets bend outwards under the flowers, their corners drooping */
const LOAD_SPREAD_BACK = 18, LOAD_SPREAD_FRONT = 14, LOAD_BULGE = 6, LOAD_SAG = 8, LOAD_TIP_LEAN = 26, LOAD_TIP_DROOP = 16;
const SIDE_LIGHT = .16;          // left sheets this much lighter, right ones this much darker
const PAPER_WOBBLE = 4;
const wrapHash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const wrapRound1 = v => Math.round(v * 10) / 10;

/**
 * Back sheets: square sheets folded on the diagonal, so each shows a soft corner on top, at uneven heights and tilts,
 * as a florist wraps by hand. Geometry only, for wrapBackSvg and the tests.
 * @returns {Array<{x0, x1, bx, midY, baseY, shoulderL, shoulderR, tip: {x, y}, light: number}>} left to right
 */
function backSheets(e, bind, load = 0) {
  const baseY = bind.y + WRAP_BACK_BASE_DY, pad = WRAP_PAD + load * LOAD_SPREAD_BACK;
  const L = e.minX - pad, R = e.maxX + pad, top = e.minY - 6, span = R - L, width = span / (WRAP_BACK_SHEETS - 1.8);
  return Array.from({ length: WRAP_BACK_SHEETS }, (_, i) => {
    const t = i / (WRAP_BACK_SHEETS - 1), cx = L + span * t, j = wrapHash(i + 3);
    const out = Math.sign(t - .5), edge = Math.abs(t - .5) * 2;   // which way and how far out the sheet stands
    const y = top - Math.sin(t * Math.PI) * 24 + (j - .5) * 18;   // the middle sheets stand taller
    return {
      x0: wrapRound1(cx - width / 2), x1: wrapRound1(cx + width / 2), bx: wrapRound1(bind.x + (t - .5) * 40),
      midY: wrapRound1((baseY + y) / 2 + 20), baseY,
      shoulderL: wrapRound1(y + 12 + wrapHash(i + 9) * 12), shoulderR: wrapRound1(y + 8 + wrapHash(i + 17) * 12),
      tip: {
        x: wrapRound1(cx + (t - .5) * width * .45 + (j - .5) * width * .3 + out * edge * load * LOAD_TIP_LEAN),
        y: wrapRound1(y - 14 - j * 10 + edge * load * LOAD_TIP_DROOP),
      },
      light: Math.round((.5 - t) * 2 * SIDE_LIGHT * 100) / 100,
    };
  });
}

/* a fold catching the light: a broad soft valley in shade with a narrow lit ridge beside it. The softness is layered
   strokes, wide and faint to narrow and darker: a blur filter on every fold was re-rendered on every frame the stage moved */
const FOLD_VALLEY = [[3.4, .07], [2.2, .09], [1.1, .12]], FOLD_RIDGE = [[1.2, .12], [.55, .16]];   // [width share, opacity]
const fold = (d, color, width = 2.5) => {
  const line = (c, [w, op], dx = 0) => `<path d="${d}"${dx ? ` transform="translate(${f1(dx)} 0)"` : ''} fill="none" stroke="${c}"`
    + ` stroke-opacity="${op}" stroke-width="${f1(width * w)}" stroke-linecap="round"/>`;
  const dark = shade(color, -.45), lit = shade(color, .45);
  return FOLD_VALLEY.map(v => line(dark, v)).join('') + FOLD_RIDGE.map(v => line(lit, v, width * 1.4)).join('');
};
/* a point share t of the way from p to q */
const towards = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

function wrapBackSvg(w, e, bind, load = 0) {
  const sheets = backSheets(e, bind, load), soft = w.texture === 'felt' ? 1.4 : 1;
  const bulge = (WRAP_SIDE_BULGE + load * LOAD_BULGE) * soft;
  const drawn = sheets.map((sh, i) => {
    const color = i % 2 ? w.side : w.back, { x0, x1, bx, midY, baseY, tip } = sh;
    /* the corner of a square sheet: two almost straight cut edges meeting in a point, not a rounded cap */
    const edgeL = `Q${f1((x0 + tip.x) / 2 - 2)} ${f1((sh.shoulderL + tip.y) / 2 - 3)} ${f1(tip.x)} ${f1(tip.y)}`;
    const d = `M${f1(bx - 10)} ${baseY}Q${f1(x0 - bulge)} ${f1(midY)} ${f1(x0)} ${f1(sh.shoulderL)}`
      + `${edgeL}Q${f1((x1 + tip.x) / 2 + 2)} ${f1((sh.shoulderR + tip.y) / 2 - 2)} ${f1(x1)} ${f1(sh.shoulderR)}`
      + `Q${f1(x1 + bulge)} ${f1(midY)} ${f1(bx + 10)} ${baseY}Z`;
    /* the sheet is doubled over: along one cut edge its folded layer shows as a slightly lighter band */
    const turn = `M${f1(x0)} ${f1(sh.shoulderL)}${edgeL}L${f1(tip.x - 2)} ${f1(tip.y + 7)}`
      + `Q${f1((x0 + tip.x) / 2)} ${f1((sh.shoulderL + tip.y) / 2 + 6)} ${f1(x0 + 3)} ${f1(sh.shoulderL + 8)}Z`;
    const diagonal = `M${f1(bx)} ${baseY}Q${f1((bx + tip.x) / 2 + 4)} ${f1(midY)} ${f1(tip.x)} ${f1(tip.y + 8)}`;
    /* gathered folds rise from the binding and die out halfway up the sheet */
    const pleats = [.3, .7].map((p, k) => {
      const px = x0 + (x1 - x0) * p, reach = .45 + wrapHash(i * 5 + k) * .2;
      const end = towards({ x: bx, y: baseY }, { x: px + (p - .5) * 10, y: Math.max(sh.shoulderL, sh.shoulderR) + 10 }, reach);
      return fold(`M${f1(bx + (p - .5) * 14)} ${baseY}Q${f1((bx + end.x) / 2 + (p - .5) * 8)} ${f1((baseY + end.y) / 2)} ${f1(end.x)} ${f1(end.y)}`, color);
    }).join('');
    return `<g filter="url(#sheetShade)"><path d="${d}" fill="url(#wrapBack${i})"/>`
      + `<path d="${turn}" fill="${shade(color, .16)}" opacity=".7"/>${pleats}${fold(diagonal, color, 1.6)}</g>`;
  });
  const span = sheets.at(-1).x1 - sheets[0].x0;
  return `<defs>${sheets.map((sh, i) => sheetGradient(`wrapBack${i}`, i % 2 ? w.side : w.back, sh.light)).join('')}</defs>`
    + `<g filter="url(#paperEdge)"><g style="isolation:isolate">${textured(drawn.join(''), 'paperLitBack')}</g></g>`
    + `<ellipse cx="${bind.x}" cy="${f1((e.minY + e.maxY) / 2 + 16)}" rx="${f1(span * .4)}" ry="${f1((e.maxY - e.minY) / 2 + 44)}"`
    + ` fill="#000" opacity=".1" filter="url(#wrapBlur)"/>`;   // the hollow of the cone behind the flowers
}

/* one front sheet: top edge from corner a to corner b (a slanted edge: the two sheets cross in a V), gathered at the
   binding between gx0..gx1. The edge is turned out (turn ±1: which way), showing a narrow band of the paper's lighter inside */
function frontSheet(id, color, a, b, gx0, gx1, sag, gatherY, turn) {
  /* the paper is smooth up top and gathered into folds only towards the binding: each fold starts part way down */
  const pleats = [.18, .38, .56, .74, .9].map((t, k) => {
    const top = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 6 }, g = { x: gx0 + (gx1 - gx0) * t, y: gatherY };
    const start = towards(top, g, .22 + wrapHash(k * 7 + (turn > 0 ? 1 : 2)) * .25);
    return fold(`M${f1(start.x)} ${f1(start.y)}Q${f1((start.x + g.x) / 2 + 4 * turn)} ${f1((start.y + g.y) / 2)} ${f1(g.x)} ${gatherY}`, color, 2.6);
  }).join('');
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 14 + sag };   // the edge sags between its corners
  const edge = `Q${f1(mid.x)} ${f1(mid.y)} ${f1(b.x)} ${f1(b.y)}`;
  const sideB = `C${f1(b.x + 2)} ${f1(b.y + 50)} ${f1(gx1 + 16)} ${gatherY - 46} ${f1(gx1)} ${gatherY}`;
  const sideA = `C${f1(gx0 - 16)} ${gatherY - 46} ${f1(a.x - 6)} ${f1(a.y + 70)} ${f1(a.x)} ${f1(a.y)}`;
  const lip = `M${f1(a.x)} ${f1(a.y)}${edge}L${f1(b.x + turn * 2)} ${f1(b.y + 9)}Q${f1(mid.x)} ${f1(mid.y + 9)} ${f1(a.x + turn * 4)} ${f1(a.y + 10)}Z`;
  const outline = `M${f1(a.x)} ${f1(a.y)}${edge}${sideB}L${f1(gx0)} ${gatherY}${sideA}Z`;
  return `<path d="${outline}" fill="url(#${id})"/><path d="${outline}" fill="url(#coneShade)"/>${pleats}`
    + `<path d="${lip}" fill="${shade(color, .22)}"/>`
    + `<path class="front-edge" d="M${f1(a.x)} ${f1(a.y)}${edge}" fill="none" stroke="${shade(color, .45)}" stroke-width="1.4" opacity=".8"/>`;
}

const FRONT_CORNER_RISE = 46;    // the front sheets' outer corners stand this much higher than where they cross

function wrapFrontSvg(w, e, bind, load = 0) {
  const spread = load * LOAD_SPREAD_FRONT, sag = load * LOAD_SAG, gatherY = bind.y + WRAP_GATHER_DY;
  const top = Math.min(e.maxY + 10, bind.y + WRAP_FRONT_TOP_DY), L = e.minX - 26 - spread, R = e.maxX + 26 + spread;
  const left = frontSheet('wrapFront0', w.front, { x: L, y: top - FRONT_CORNER_RISE }, { x: bind.x + 34, y: top + 30 },
    bind.x - 24, bind.x + 10, sag, gatherY, 1);
  const right = frontSheet('wrapFront1', w.side, { x: bind.x - 40, y: top + 26 }, { x: R, y: top - FRONT_CORNER_RISE - 4 },
    bind.x - 6, bind.x + 24, sag, gatherY, -1);
  return `<defs>${sheetGradient('wrapFront0', w.front, SIDE_LIGHT * .6)}${sheetGradient('wrapFront1', w.side, -SIDE_LIGHT * .4)}</defs>`
    + `<g filter="url(#wrapShadow)"><g filter="url(#paperEdge)"><g style="isolation:isolate">${textured(right + left, 'paperLitFront')}</g></g></g>`;
}

/**
 * Where the bouquet is tied, side view. A wide bouquet (a big one spreads sideways, js/layout.js relaxBounds) is tied
 * lower, so its front sheets keep the cone's proportions instead of flattening into a strip with the narrowing back
 * sheets showing under it like torn paper.
 * @param {{minX: number, maxX: number, maxY: number}} e extents of the head centres
 * @returns {{x: number, y: number}}
 */
function wrapBinding(e) {
  const frontWidth = e.maxX - e.minX + 44;
  const coneTop = e.maxY + 10, needY = coneTop + frontWidth * WRAP_CONE - WRAP_GATHER_DY;
  return { x: WRAP_BIND.x, y: Math.max(WRAP_BIND.y, Math.round(needY)) };
}

const WRAP_TOP_SHEETS = 12;

/* top view: sheets fan out from under the flowers, darker towards the centre where the cone narrows */
function wrapTopSvg(w, R) {
  const half = R * .28, soft = w.texture === 'felt' ? 1.4 : 1;
  const sheets = Array.from({ length: WRAP_TOP_SHEETS }, (_, i) => {
    const angle = i * 360 / WRAP_TOP_SHEETS + (i % 2 ? 7 : -4), reach = R * (i % 2 ? .94 : 1);
    const d = `M${f1(-half)} ${f1(-R * .3)}`
      + `Q${f1(-half - WRAP_SIDE_BULGE * soft)} ${f1(-reach * .7)} ${f1(-half * 1.25)} ${f1(-reach * .9)}`
      + `C${f1(-half * .6)} ${f1(-reach * 1.04)} ${f1(half * .6)} ${f1(-reach * 1.02)} ${f1(half * 1.25)} ${f1(-reach * .88)}`
      + `Q${f1(half + WRAP_SIDE_BULGE * soft)} ${f1(-reach * .7)} ${f1(half)} ${f1(-R * .3)}Z`;
    return `<path d="${d}" transform="rotate(${f1(angle)})" fill="url(#wrapTop${i % 2})"/>`;
  });
  const radial = (id, color) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${f1(R)}">`
    + `<stop offset=".3" stop-color="${shade(color, -.3)}"/><stop offset="1" stop-color="${shade(color, .1)}"/></radialGradient>`;
  return `<defs>${radial('wrapTop0', w.front)}${radial('wrapTop1', w.side)}</defs>`
    + `<g style="isolation:isolate">${textured(sheets.join(''), 'paperLitTop')}</g>`
    + `<circle r="${f1(R * .6)}" fill="#000" opacity=".12" filter="url(#wrapBlur)"/>`;
}

if (typeof module !== 'undefined') module.exports = { shade, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, backSheets, WRAP_GRAIN };
