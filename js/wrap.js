/* Side-view florist wrap: a fan of sheets behind the flowers and two crossed sheets in front,
   with paper grain, pleats gathered at the binding, a rolled top edge and a soft shadow on the flowers.
   Pure string builders, no DOM. Classic script, see js/order.js. */

const WRAP_BACK_SHEETS = 5;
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
function textured(paths, light) {
  const id = `wrapClip${++texSeq}`;
  return (light ? `<g filter="url(#${light})">${paths}</g>` : paths) + `<clipPath id="${id}">${paths}</clipPath>`
    + `<rect x="-200" y="-200" width="800" height="900" fill="url(#wrapTex)" clip-path="url(#${id})" style="mix-blend-mode:soft-light" pointer-events="none"/>`;
}

/* grain is mixed in through the alpha channel of a noise layer, so it works on any colour */
const grainStrength = w => WRAP_GRAIN[w && w.texture] ?? WRAP_GRAIN.paper;

/* Paper under the scene light (js/light.js: from the top left): a ridged noise crumples the sheet into soft facets,
   the sheet's blurred outline rounds its edges, and the light shades both. Each layer gets its own crumple (seed),
   so overlapping sheets do not show the same creases. Felt barely creases, kraft creases most. */
const PAPER_RELIEF = { kraft: 4, paper: 2.8, felt: 1.4 };
const PAPER_LAYERS = { paperLitBack: 3, paperLitFront: 11, paperLitTop: 17 };   // filter id: crumple seed
const PAPER_LIGHT = { azimuth: 225, elevation: 45, color: '#FFF6EC', gain: 1.3, base: .08 };

function paperLight(id, seed, relief) {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">`
    + `<feTurbulence type="turbulence" baseFrequency=".011 .016" numOctaves="2" seed="${seed}" result="crumple"/>`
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
    + '<filter id="wrapShadow" x="-10%" y="-20%" width="120%" height="140%">'
    + '<feDropShadow dx="0" dy="-3" stdDeviation="4" flood-color="#1C2A21" flood-opacity=".28"/></filter>';
}

/* vertical light falloff: light at the top edge, darker where the paper is gathered */
function sheetGradient(id, color) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="${shade(color, .12)}"/><stop offset=".55" stop-color="${color}"/>`
    + `<stop offset="1" stop-color="${shade(color, -.28)}"/></linearGradient>`;
}

const WRAP_SIDE_BULGE = 10;      // sides of a sheet bow outwards instead of running straight
/* a heavy bouquet (load 1, js/weight.js bouquetLoad) pushes the paper open: wider, sides bowing out, top edges sagging */
const LOAD_SPREAD_BACK = 18, LOAD_SPREAD_FRONT = 14, LOAD_BULGE = 6, LOAD_SAG = 8;

function wrapBackSvg(w, e, bind, load = 0) {
  const baseY = bind.y + WRAP_BACK_BASE_DY;
  const pad = WRAP_PAD + load * LOAD_SPREAD_BACK;
  const L = e.minX - pad, R = e.maxX + pad, top = e.minY - 6, span = R - L;
  const width = span / (WRAP_BACK_SHEETS - 1.6), soft = w.texture === 'felt' ? 1.4 : 1;
  const sheets = Array.from({ length: WRAP_BACK_SHEETS }, (_, i) => {
    const t = i / (WRAP_BACK_SHEETS - 1), cx = L + span * t;
    const rise = Math.sin(t * Math.PI) * 26;            // the middle sheets stand taller
    const y = top - rise + (i % 2) * 10, x0 = cx - width / 2, x1 = cx + width / 2;
    const bx = bind.x + (t - .5) * 36, midY = (baseY + y) / 2 + 24;
    const color = i % 2 ? w.side : w.back;
    const peak = y - 14 - (i % 2 ? 0 : 8), lean = (t - .5) * width * .35;   // a rounded crown, tilted outwards
    const bulge = (WRAP_SIDE_BULGE + load * LOAD_BULGE) * soft;
    const d = `M${f1(bx - 10)} ${baseY}`
      + `Q${f1(x0 - bulge)} ${f1(midY)} ${f1(x0)} ${f1(y + 14)}`
      + `C${f1(x0 + width * .2 + lean)} ${f1(peak)} ${f1(x1 - width * .2 + lean)} ${f1(peak + 4)} ${f1(x1)} ${f1(y + 8)}`
      + `Q${f1(x1 + bulge)} ${f1(midY)} ${f1(bx + 10)} ${baseY}Z`;
    const crease = `M${f1(bx)} ${baseY}Q${f1(cx + lean * .4 + 6)} ${f1(midY)} ${f1(cx + lean)} ${f1(peak + 10)}`;
    return `<path d="${d}" fill="url(#wrapBack${i % 2})"/>`
      + `<path d="${crease}" fill="none" stroke="${shade(color, -.35)}" stroke-opacity=".18" stroke-width="1.2"/>`;
  });
  return `<defs>${sheetGradient('wrapBack0', w.back)}${sheetGradient('wrapBack1', w.side)}</defs>`
    + `<g style="isolation:isolate">${textured(sheets.join(''), 'paperLitBack')}</g>`
    + `<ellipse cx="${bind.x}" cy="${f1((e.minY + e.maxY) / 2 + 16)}" rx="${f1(span * .4)}" ry="${f1((e.maxY - e.minY) / 2 + 44)}"`
    + ` fill="#000" opacity=".1" filter="url(#wrapBlur)"/>`;   // the hollow of the cone behind the flowers
}

/* one front sheet: top edge from (ax,ay) to (bx,by), gathered at the binding between gx0..gx1 */
function frontSheet(id, color, a, b, gx0, gx1, felt, sag, gatherY) {
  const lip = felt ? 1.5 : 3;
  const dip = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 12 + sag};   // the top edge sags between its corners
  const pleats = [.22, .5, .76].map(t => {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, gx = gx0 + (gx1 - gx0) * t;
    return `<path d="M${f1(x)} ${f1(y + 2)}Q${f1((x + gx) / 2 + 6)} ${f1((y + gatherY) / 2)} ${f1(gx)} ${gatherY}"`
      + ` stroke="${shade(color, -.4)}" stroke-opacity=".18" stroke-width="1.2" fill="none"/>`
      + `<path d="M${f1(x + 3)} ${f1(y + 3)}Q${f1((x + gx) / 2 + 9)} ${f1((y + gatherY) / 2)} ${f1(gx + 2)} ${gatherY}"`
      + ` stroke="${shade(color, .35)}" stroke-opacity=".14" stroke-width="1" fill="none"/>`;
  }).join('');
  const edge = `Q${f1(dip.x)} ${f1(dip.y + 12)} ${f1(b.x)} ${f1(b.y)}`;
  /* sides curve in towards the binding, so the sheet reads as soft paper rather than a triangle */
  const sideB = `C${f1(b.x + 4)} ${f1(b.y + 60)} ${f1(gx1 + 18)} ${gatherY - 50} ${f1(gx1)} ${gatherY}`;
  const sideA = `C${f1(gx0 - 18)} ${gatherY - 50} ${f1(a.x - 4)} ${f1(a.y + 60)} ${f1(a.x)} ${f1(a.y)}`;
  return `<path d="M${f1(a.x)} ${f1(a.y)}${edge}${sideB}L${f1(gx0)} ${gatherY}${sideA}Z" fill="url(#${id})"/>`
    + pleats
    + `<path d="M${f1(a.x)} ${f1(a.y)}${edge}" fill="none" stroke="${shade(color, .3)}" stroke-width="${lip}" stroke-linecap="round" opacity=".7"/>`;
}

function wrapFrontSvg(w, e, bind, load = 0) {
  const spread = load * LOAD_SPREAD_FRONT, sag = load * LOAD_SAG;
  const gatherY = bind.y + WRAP_GATHER_DY;
  const top = Math.min(e.maxY + 10, bind.y + WRAP_FRONT_TOP_DY), L = e.minX - 22 - spread, R = e.maxX + 22 + spread;
  const mid = bind.x + (R - L) * .06, felt = w.texture === 'felt';
  const left = frontSheet('wrapFront0', w.front, { x: L, y: top - 8 }, { x: mid + 12, y: top + 24 }, bind.x - 24, bind.x + 10, felt, sag, gatherY);
  const right = frontSheet('wrapFront1', w.side, { x: mid - 18, y: top + 20 }, { x: R, y: top - 10 }, bind.x - 6, bind.x + 24, felt, sag, gatherY);
  return `<defs>${sheetGradient('wrapFront0', w.front)}${sheetGradient('wrapFront1', w.side)}</defs>`
    + `<g filter="url(#wrapShadow)"><g style="isolation:isolate">${textured(left + right, 'paperLitFront')}</g></g>`;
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

if (typeof module !== 'undefined') module.exports = { shade, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, WRAP_GRAIN };
