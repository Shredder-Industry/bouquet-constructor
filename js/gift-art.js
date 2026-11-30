/* Gifts drawn with volume, in the scene light from the top left (js/light.js): plush toys with fur and bead eyes,
   a heart box with depth and a satin ribbon, glossy macarons, chocolate strawberries in a kraft box, a chocolate bar
   in foil. Each stands on the ground at y = 0, about as big as the stage's gift slots expect (js/app.js GIFT_SLOTS).
   Gradient ids carry the palette, so two bears of different colours never share one. Pure string builders.
   Classic script, see js/order.js. */

/* amt in -1..1: towards black (negative) or white (positive) */
function giftTone(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = c => Math.round(Math.min(255, Math.max(0, amt < 0 ? c * (1 + amt) : c + (255 - c) * amt))).toString(16).padStart(2, '0');
  return `#${ch(n >> 16 & 255)}${ch(n >> 8 & 255)}${ch(n & 255)}`;
}
const giftKey = (name, color) => `${name}${(color || '').replace('#', '')}`;
const gN = v => (Math.round(v * 10) / 10 + 0).toString();

/* a round part lit from the top left: bright spot up-left, the colour, shade at the far edge */
const litRound = (id, c, spot = .3, edge = -.38) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".78">`
  + `<stop offset="0" stop-color="${giftTone(c, spot)}"/><stop offset=".5" stop-color="${c}"/>`
  + `<stop offset="1" stop-color="${giftTone(c, edge)}"/></radialGradient>`;
const litLinear = (id, c, a = .22, b = -.3, x2 = .4, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">`
  + `<stop offset="0" stop-color="${giftTone(c, a)}"/><stop offset="1" stop-color="${giftTone(c, b)}"/></linearGradient>`;
/* a soft dark patch where one part rests on another */
const contact = (cx, cy, rx, ry, op = .22) => `<ellipse cx="${gN(cx)}" cy="${gN(cy)}" rx="${gN(rx)}" ry="${gN(ry)}" fill="#1E120A" opacity="${op}" filter="url(#giftSoft)"/>`;
const gloss = (d, op = .55, w = 1.6) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;

/* the shared soft blur, defined once per drawing (duplicate identical defs are harmless) */
const GIFT_SOFT = '<filter id="giftSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>';

/* plush fur: the outline frays a little and fine fibres catch the light */
function furFilter(id) {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">`
    + '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/>'
    + '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="fuzzy"/>'
    + '<feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="8" result="fib"/>'
    + '<feColorMatrix in="fib" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -1.4 .6" result="lightFib"/>'
    + '<feComposite in="lightFib" in2="fuzzy" operator="in" result="fibres"/>'
    + '<feBlend in="fibres" in2="fuzzy" mode="soft-light"/></filter>';
}

/* ---------- plush toys ---------- */

const PLUSH_BOW = '#B3122E';
const plushEars = {
  bear: (k, p) => [-1, 1].map(s => `<circle cx="${s * 12}" cy="-64" r="6.8" fill="url(#${k}b)"/>`
    + `<circle cx="${s * 12}" cy="-63.5" r="3.6" fill="url(#${k}l)"/>`).join(''),
  bunny: (k, p) => [-1, 1].map(s => `<g transform="rotate(${s * 10} ${s * 7} -80)"><ellipse cx="${s * 7}" cy="-80" rx="5.8" ry="16.5" fill="url(#${k}b)"/>`
    + `<ellipse cx="${s * 7}" cy="-79" rx="2.8" ry="11.5" fill="url(#${k}ear)"/></g>`).join(''),
  cat: (k, p) => [-1, 1].map(s => `<path d="M${s * 16} -57L${s * 12.5} -75L${s * 2.5} -64Z" fill="url(#${k}b)"/>`
    + `<path d="M${s * 13} -60.5L${s * 12} -70L${s * 6} -64.5Z" fill="url(#${k}ear)"/>`).join(''),
};
const plushFace = {
  bear: () => '', bunny: () => '',
  /* a tabby's faint stripes on the forehead and whiskers */
  cat: (k, p) => `<path d="M-4 -66C-3.5 -62 -3.5 -60 -4 -57M0 -67.5V-58.5M4 -66C3.5 -62 3.5 -60 4 -57" fill="none" stroke="${p.dark}" stroke-opacity=".28" stroke-width="1.4" stroke-linecap="round"/>`
    + `<path d="M-6.5 -47H-17M-6.5 -45.5L-16 -42M6.5 -47H17M6.5 -45.5L16 -42" stroke="${giftTone(p.light, .3)}" stroke-opacity=".85" stroke-width=".6" stroke-linecap="round"/>`,
};

/** @param {{base: string, light: string, dark: string}} p @param {'bear'|'bunny'|'cat'} kind */
function plush(p, kind) {
  const k = giftKey(`gift-${kind}`, p.base), seam = `stroke="${p.dark}" stroke-opacity=".3" stroke-width=".7" stroke-dasharray="1.6 1.4" fill="none"`;
  const defs = `<defs>${GIFT_SOFT}${furFilter(`${k}fur`)}${litRound(`${k}b`, p.base)}${litRound(`${k}l`, p.light, .35, -.18)}`
    + `${litRound(`${k}ear`, '#EFA9B8', .25, -.25)}`
    + `<radialGradient id="${k}eye" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="${giftTone(p.dark, .35)}"/><stop offset="1" stop-color="${giftTone(p.dark, -.6)}"/></radialGradient>`
    + `${litLinear(`${k}bow`, PLUSH_BOW, .25, -.35, 1, 1)}</defs>`;
  const furry = plushEars[kind](k, p)
    // sitting body, belly patch, feet with pads facing us
    + `<ellipse cy="-24" rx="18.5" ry="19.5" fill="url(#${k}b)"/>`
    + `<ellipse cy="-21" rx="10.5" ry="11.5" fill="url(#${k}l)" opacity=".9"/>`
    + `<path d="M0 -33V-6" ${seam}/>`
    + contact(-11, -4, 10, 4) + contact(11, -4, 10, 4)
    + [-1, 1].map(s => `<ellipse cx="${s * 12}" cy="-6.5" rx="9.5" ry="7.5" fill="url(#${k}b)"/>`
      + `<ellipse cx="${s * 12.5}" cy="-5.5" rx="5.4" ry="4.4" fill="url(#${k}l)"/>`
      + `<ellipse cx="${s * 12.5}" cy="-5.5" rx="5.4" ry="4.4" ${seam}/>`).join('')
    // arms resting on the sides of the belly, their shadow on it
    + contact(-13, -24, 5, 10, .2) + contact(13, -24, 5, 10, .2)
    + [-1, 1].map(s => `<ellipse cx="${s * 19}" cy="-28" rx="6.2" ry="11.5" transform="rotate(${-s * 20} ${s * 19} -28)" fill="url(#${k}b)"/>`).join('')
    // head with a shadow under the chin
    + contact(0, -37, 13, 4, .28)
    + `<circle cy="-52" r="16.5" fill="url(#${k}b)"/><path d="M0 -68V-56" ${seam}/>`;
  const muzzle = `<ellipse cy="-46" rx="7.8" ry="5.8" fill="url(#${k}l)"/>` + plushFace[kind](k, p);
  // bead eyes, nose and stitched mouth are hard and smooth: drawn over the fur, not frayed by it
  const face = `<ellipse cy="-48.6" rx="2.9" ry="2.1" fill="url(#${k}eye)"/>${gloss('M-1.2 -49.3L.2 -49.6', .7, .7)}`
    + `<path d="M0 -46.5V-44.5M0 -44.5C-1.5 -43 -3 -43 -3.8 -43.8M0 -44.5C1.5 -43 3 -43 3.8 -43.8" fill="none" stroke="${p.dark}" stroke-opacity=".7" stroke-width=".7" stroke-linecap="round"/>`
    + [-1, 1].map(s => `<circle cx="${s * 6}" cy="-55" r="2.2" fill="url(#${k}eye)"/><circle cx="${gN(s * 6 - .7)}" cy="-55.8" r=".7" fill="#fff" opacity=".9"/>`).join('');
  // a satin bow at the neck: two loops, a knot, light on the upper edges
  const bow = `<path d="M0 -37C-4 -41.5 -10 -42 -10 -37C-10 -32 -4 -32.5 0 -37Z" fill="url(#${k}bow)"/>`
    + `<path d="M0 -37C4 -41.5 10 -42 10 -37C10 -32 4 -32.5 0 -37Z" fill="url(#${k}bow)"/>`
    + gloss('M-2.5 -38.8C-5 -40.5 -8 -40.5 -8.6 -38.4', .45, .8) + gloss('M2.5 -38.8C5 -40.5 8 -40.5 8.6 -38.4', .3, .8)
    + `<ellipse cy="-37" rx="2.4" ry="2.6" fill="${giftTone(PLUSH_BOW, -.25)}"/>`;
  return defs + `<g filter="url(#${k}fur)">${furry}${muzzle}</g>${face}${bow}`;
}

/* ---------- sweets ---------- */

const HEART = 'M0 -6C-34 -24 -30 -60 -15 -60C-6 -60 0 -53 0 -46C0 -53 6 -60 15 -60C30 -60 34 -24 0 -6Z';
function heartBox() {
  const red = '#B3122E', gold = '#E2BC63';
  const defs = `<defs>${GIFT_SOFT}${litRound('giftHeartLid', red, .22, -.42)}${litLinear('giftHeartSide', red, -.35, -.6, 1, 0)}`
    + `${litLinear('giftRibbon', gold, .35, -.25, 1, 0)}${litLinear('giftRibbonV', gold, .3, -.3, 0, 1)}</defs>`;
  // the box's depth shows below and to the right of the lid, away from the light
  const side = `<path d="${HEART}" transform="translate(3.5 4)" fill="url(#giftHeartSide)"/>`;
  const lid = `<path d="${HEART}" fill="url(#giftHeartLid)"/>`
    + `<path d="${HEART}" fill="none" stroke="${giftTone(red, .3)}" stroke-opacity=".45" stroke-width="1.2" transform="translate(0 .6) scale(.96)"/>`
    + gloss('M-22 -50C-19 -55 -13 -56 -9 -53', .5, 2.2) + gloss('M-26 -40C-26 -36 -24 -32 -21 -29', .22, 1.4);
  // a satin ribbon crossing the lid, tied in a bow on the upper lobe
  const ribbon = '<path d="M-1.6 -46V-7.5H1.6V-46Z" fill="url(#giftRibbonV)"/>'
    + '<path d="M-26.5 -38.4H26.5V-34.8H-26.5Z" fill="url(#giftRibbon)"/>'
    + `<path d="M0 -47C-4 -54 -13 -55 -12 -49C-11 -44 -4 -45 0 -47Z" fill="url(#giftRibbon)"/>`
    + `<path d="M0 -47C4 -54 13 -55 12 -49C11 -44 4 -45 0 -47Z" fill="url(#giftRibbon)"/>`
    + `<path d="M-1 -46C-4 -42 -6 -39 -7 -35M1 -46C4 -42 6 -40 8 -36" fill="none" stroke="${giftTone(gold, -.15)}" stroke-width="2.2" stroke-linecap="round"/>`
    + `<ellipse cy="-47" rx="2.6" ry="2.4" fill="${giftTone(gold, -.2)}"/>` + gloss('M-3.5 -50.5C-6 -52.5 -9 -52.5 -10 -50', .55, .8);
  return defs + contact(4, -2, 18, 3, .25) + side + lid + ribbon;
}

const MACARON_COLORS = ['#F2A7BC', '#B9D79A', '#C8B2E6'];
/* one macaron seen from the side: two domed shells, their ruffled feet, the cream between */
function macaron(x, y, c, i) {
  const id = `giftMac${i}`, feet = Array.from({ length: 9 }, (_, j) => `${gN(x - 11.5 + j * 2.9)} ${gN(y - (j % 2 ? 4.2 : 5.6))}`).join('L');
  return `<ellipse cx="${x}" cy="${y}" rx="13" ry="4.6" fill="url(#${id})"/>`
    + `<path d="M${gN(x - 12)} ${gN(y - 3.4)}L${feet}L${gN(x + 12)} ${gN(y - 3.4)}Z" fill="${giftTone(c, .12)}"/>`
    + `<rect x="${gN(x - 11)}" y="${gN(y - 8.6)}" width="22" height="3.6" rx="1.8" fill="url(#giftCream)"/>`
    + `<path d="M${gN(x - 12)} ${gN(y - 8.6)}L${Array.from({ length: 9 }, (_, j) => `${gN(x - 11.5 + j * 2.9)} ${gN(y - (j % 2 ? 8 : 9.4))}`).join('L')}L${gN(x + 12)} ${gN(y - 8.6)}Z" fill="${giftTone(c, .12)}"/>`
    + `<path d="M${gN(x - 13)} ${gN(y - 9.6)}C${gN(x - 12)} ${gN(y - 17)} ${gN(x + 12)} ${gN(y - 17)} ${gN(x + 13)} ${gN(y - 9.6)}Z" fill="url(#${id})"/>`
    + gloss(`M${gN(x - 8)} ${gN(y - 13.4)}C${gN(x - 5)} ${gN(y - 15.4)} ${gN(x)} ${gN(y - 15.6)} ${gN(x + 3)} ${gN(y - 15)}`, .55, 1.3);
}
function macarons() {
  const defs = `<defs>${GIFT_SOFT}${MACARON_COLORS.map((c, i) => litRound(`giftMac${i}`, c, .3, -.25)).join('')}`
    + litLinear('giftCream', '#FFF4E4', .2, -.12, 0, 1)
    + '<radialGradient id="giftPlate" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9D4CA"/></radialGradient></defs>';
  const plate = '<ellipse cy="-1.6" rx="28" ry="5" fill="url(#giftPlate)"/><ellipse cy="-2.6" rx="21" ry="3.2" fill="#ECE8E0"/>'
    + gloss('M-22 -4C-14 -6.2 -4 -6.6 4 -6.4', .7, .9);
  return defs + contact(0, -1, 24, 3, .2) + plate + contact(0, -6, 22, 3, .2)
    + macaron(-12, -7, MACARON_COLORS[0], 0) + macaron(12, -7, MACARON_COLORS[1], 1)
    + contact(0, -20, 12, 2.6, .25) + macaron(0, -21, MACARON_COLORS[2], 2);
}

/* a strawberry dipped tip-up in chocolate: red shoulders with seeds at the box rim, a glossy chocolate tip, white drizzle */
function berry(x, y) {
  const seeds = [[-3, 4], [2.5, 5], [-.5, 7], [4, 2]].map(([dx, dy]) => `<ellipse cx="${gN(x + dx)}" cy="${gN(y + dy)}" rx=".6" ry=".9" fill="#F4D35E"/>`).join('');
  return `<path d="M${gN(x - 7)} ${gN(y + 8)}C${gN(x - 8)} ${gN(y - 2)} ${gN(x - 4)} ${gN(y - 12)} ${gN(x)} ${gN(y - 13)}C${gN(x + 4)} ${gN(y - 12)} ${gN(x + 8)} ${gN(y - 2)} ${gN(x + 7)} ${gN(y + 8)}Z" fill="url(#giftBerry)"/>`
    + seeds
    + `<path d="M${gN(x - 7.4)} ${gN(y + 1)}C${gN(x - 7.6)} ${gN(y - 5)} ${gN(x - 4)} ${gN(y - 12.6)} ${gN(x)} ${gN(y - 13.4)}C${gN(x + 4)} ${gN(y - 12.6)} ${gN(x + 7.6)} ${gN(y - 5)} ${gN(x + 7.4)} ${gN(y + 1)}`
    + `C${gN(x + 5)} ${gN(y + 3)} ${gN(x + 3)} ${gN(y)} ${gN(x + 1)} ${gN(y + 2.4)}C${gN(x - 1.5)} ${gN(y + 4.6)} ${gN(x - 4)} ${gN(y + .5)} ${gN(x - 7.4)} ${gN(y + 1)}Z" fill="url(#giftChoco)"/>`
    + `<path d="M${gN(x - 5.5)} ${gN(y - 6)}L${gN(x - 2.5)} ${gN(y - 3.6)}L${gN(x + .5)} ${gN(y - 6.6)}L${gN(x + 3.5)} ${gN(y - 4)}L${gN(x + 6)} ${gN(y - 6.4)}" fill="none" stroke="#F5EBDD" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>`
    + gloss(`M${gN(x - 3.6)} ${gN(y - 9.6)}C${gN(x - 2.6)} ${gN(y - 11.4)} ${gN(x - 1)} ${gN(y - 12.2)} ${gN(x + .4)} ${gN(y - 12.2)}`, .6, 1.1);
}
function berries() {
  const kraft = '#C8A276';
  const defs = `<defs>${GIFT_SOFT}${litRound('giftBerry', '#C8102E', .25, -.4)}${litRound('giftChoco', '#4A2A1A', .35, -.45)}`
    + `${litLinear('giftKraftFront', kraft, .1, -.25, 1, .4)}${litLinear('giftKraftBack', kraft, -.35, -.5, 0, 1)}</defs>`;
  const back = '<path d="M-26 -27H26L28 -24H-28Z" fill="url(#giftKraftBack)"/>';
  const front = '<path d="M-28 -24H28L24 0H-24Z" fill="url(#giftKraftFront)"/>'
    + `<path d="M-28 -24H28" stroke="${giftTone(kraft, .35)}" stroke-width="1.2"/>`
    + `<path d="M-24 0L-28 -24M24 0L28 -24" stroke="${giftTone(kraft, -.3)}" stroke-opacity=".5" stroke-width=".8"/>`
    + gloss('M-25 -21H-6', .25, 1);
  return defs + contact(0, -1, 25, 3, .25) + back
    // raised so the red shoulders show above the rim, under the chocolate
    + [-12, 0, 12].map(x => berry(x, -37)).join('') + contact(0, -27, 24, 3, .35)
    + [-18, -6, 6, 18].map(x => berry(x, -32)).join('') + front;
}

/* a chocolate bar in its wrapper, opened at the top: foil, the squares of the bar, a paper sleeve with a label */
function bar() {
  const green = '#2F4B3C', gold = '#D9B45A', choco = '#5A3520';
  const defs = `<defs>${GIFT_SOFT}${litLinear('giftSleeve', green, .18, -.35, 1, 0)}${litLinear('giftFoil', gold, .45, -.25, 1, .3)}`
    + `${litLinear('giftChocoBar', choco, .15, -.3, 1, 1)}</defs>`;
  const squares = [0, 1].flatMap(c => [0, 1].map(r => {
    const x = -11 + c * 11.3, y = -58 + r * 8.6;
    return `<rect x="${gN(x)}" y="${gN(y)}" width="10.2" height="7.6" rx="1.2" fill="url(#giftChocoBar)"/>`
      + `<path d="M${gN(x + 1)} ${gN(y + 6.8)}V${gN(y + 1)}H${gN(x + 9.2)}" fill="none" stroke="${giftTone(choco, .35)}" stroke-opacity=".7" stroke-width=".7"/>`;
  })).join('');
  // the torn foil round the open end, then the sleeve, its label and a highlight down its lit edge
  const foil = '<path d="M-13 -42L-13 -47L-10 -45.5L-7 -48L-3.5 -45.8L0 -48.2L3.5 -45.6L7 -48L10 -45.4L13 -47.6L13 -42Z" fill="url(#giftFoil)"/>';
  const sleeve = '<rect x="-13" y="-44" width="26" height="42" rx="1.6" fill="url(#giftSleeve)"/>'
    + `<rect x="-13" y="-44" width="26" height="4" fill="${giftTone(gold, -.1)}"/>`
    + '<rect x="-9" y="-30" width="18" height="15" rx="1.6" fill="#F3EBDD"/>'
    + `<path d="M-6 -25H6M-6 -21H3" stroke="${green}" stroke-width="1.1" stroke-linecap="round"/>`
    + gloss('M-11 -38V-5', .2, 1.4);
  return defs + `<g transform="rotate(-8)">${contact(0, -1, 14, 2.6, .3)}<rect x="-12.4" y="-59" width="24.8" height="20" rx="1.6" fill="${giftTone(choco, -.3)}"/>`
    + squares + foil + sleeve + '</g>';
}

/* scope: a prefix for every id in one drawing and the references to them. The gift list and the stage draw the same gift;
   with shared ids the stage's gift took its gradients from the hidden list (display: none) and was left unpainted */
const scopeIds = (svg, scope) => (scope
  ? svg.replace(/ id="([^"]+)"/g, ` id="${scope}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${scope}$1)`)
  : svg);
const scoped = draw => (p = {}, scope = '') => scopeIds(draw(p), scope);

const GIFT_ART = {
  bear: scoped(p => plush(p, 'bear')),
  bunny: scoped(p => plush(p, 'bunny')),
  cat: scoped(p => plush(p, 'cat')),
  heartBox: scoped(heartBox), macarons: scoped(macarons), berries: scoped(berries), bar: scoped(bar),
};

if (typeof module !== 'undefined') module.exports = { GIFT_ART, giftTone };
