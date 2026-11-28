/* Vector flowers for the intro splash, seen from above. Every petal is its own element, so CSS can open the flower
   with the scroll: --bloom (0 bud … 1 open) is set on the splash, each ring starts opening at its own delay (--o).
   Outer rings open first, like a real flower. */

const FLOWER_MODELS = ['rose', 'peony', 'anemone', 'cosmos', 'ranunculus'];

/* petal outlines: base at 0,0, tip at 0,-r, half-width w */
const PETAL_SHAPES = {
  broad: (r, w) => `M0 0C${-w} ${-r * .15} ${-w * 1.1} ${-r * .85} 0 ${-r}C${w * 1.1} ${-r * .85} ${w} ${-r * .15} 0 0Z`,
  ruffled: (r, w) => `M0 0C${-w} ${-r * .2} ${-w * 1.15} ${-r * .78} ${-w * .55} ${-r * .96}Q${-w * .3} ${-r * .88} ${-w * .12} ${-r * .99}`
    + `Q0 ${-r * .93} ${w * .12} ${-r * .99}Q${w * .3} ${-r * .88} ${w * .55} ${-r * .96}C${w * 1.15} ${-r * .78} ${w} ${-r * .2} 0 0Z`,
  notched: (r, w) => `M0 0C${-w} ${-r * .3} ${-w * 1.2} ${-r * .8} ${-w * .7} ${-r}L${-w * .25} ${-r * .9}L0 ${-r * .99}L${w * .25} ${-r * .9}`
    + `L${w * .7} ${-r}C${w * 1.2} ${-r * .8} ${w} ${-r * .3} 0 0Z`,
  cupped: (r, w) => `M0 0C${-w * 1.2} ${-r * .25} ${-w * 1.05} ${-r * 1.02} 0 ${-r}C${w * 1.05} ${-r * 1.02} ${w * 1.2} ${-r * .25} 0 0Z`,
};

/* [petals, radius, opening delay, width share, twist when closed (deg)] from the outside in */
const MODELS = {
  rose: { shape: 'broad', base: '#A85F68', tip: '#F6DCD3', center: 'spiral',
    rings: [[5, 48, 0, .62, 30], [5, 40, .12, .6, -30], [5, 31, .24, .58, 30], [4, 22, .36, .56, -35], [3, 14, .48, .55, 40]] },
  peony: { shape: 'ruffled', base: '#C8707F', tip: '#FCE5E6', center: 'tuft',
    rings: [[9, 48, 0, .5, 20], [8, 41, .1, .48, -20], [8, 34, .2, .48, 22], [7, 27, .3, .46, -24], [6, 19, .42, .46, 26], [5, 12, .54, .45, -30]] },
  anemone: { shape: 'broad', base: '#CFC6BD', tip: '#FFFEFB', center: 'stamens',
    rings: [[6, 48, 0, .72, 18], [6, 40, .14, .7, -18]] },
  cosmos: { shape: 'notched', base: '#B36A8E', tip: '#F6DAE6', center: 'disc',
    rings: [[8, 48, 0, .34, 15]] },
  ranunculus: { shape: 'cupped', base: '#D27F55', tip: '#FCE2CB', center: 'tuft',
    rings: [[10, 46, 0, .4, 14], [9, 39, .08, .4, -16], [9, 32, .16, .4, 18], [8, 25, .26, .4, -20], [7, 18, .36, .4, 22], [6, 11, .46, .4, -24]] },
};

const LIGHT_FROM = -45;        // degrees: the light comes from the top left
const LIGHT_HIGHLIGHT = .5, LIGHT_SHADE = .32;
const PETAL_SIZE_JITTER = .025;   // petals of one ring differ by up to ±10%, so the flower is not a stamp

/** a midrib and two side veins fanning from the base */
function veinsPath(r, w) {
  return `M0 -1Q${ff(w * .05)} ${ff(-r * .45)} 0 ${ff(-r * .82)}`
    + `M0 ${ff(-r * .12)}Q${ff(-w * .35)} ${ff(-r * .4)} ${ff(-w * .5)} ${ff(-r * .7)}`
    + `M0 ${ff(-r * .12)}Q${ff(w * .35)} ${ff(-r * .4)} ${ff(w * .5)} ${ff(-r * .7)}`;
}

const LEAF_BEHIND = 'M0 0C-9 -14 -10 -40 0 -62C10 -40 9 -14 0 0Z';
const LEAF_BEHIND_TONES = ['#7E9A76', '#8FA886', '#6F8A68'];

const ff = n => n.toFixed(1);
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => {
  const v = Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t);
  return v.toString(16).padStart(2, '0');
}).join('');

/** rings of a model, outside in, as objects */
function petalRings(model) {
  const m = MODELS[model];
  if (!m) throw new Error(`Unknown flower model: ${model}`);
  return m.rings.map(([count, radius, delay, width, twist]) => ({ count, radius, delay, width, twist }));
}

function centerSvg(kind, m, id) {
  if (kind === 'spiral') {   // the tight heart of a rose: curled strokes
    return `<g class="sp-fcenter"><circle r="7" fill="${mix(m.base, m.tip, .2)}"/>`
      + `<path d="M-4 1C-4 -4 3 -5 4 0C5 4 -1 6 -2 2C-3 -1 1 -2 1 0" stroke="${mix(m.base, '#000000', .25)}" stroke-width="1" fill="none" opacity=".6"/></g>`;
  }
  if (kind === 'stamens') {   // dark heart with a ring of stamens
    const dots = Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * Math.PI * 2, r = 12 + (i % 2) * 2.5;
      return `<line x1="0" y1="0" x2="${ff(Math.cos(a) * r)}" y2="${ff(Math.sin(a) * r)}" stroke="#4A3F44" stroke-width=".5" opacity=".5"/>`
        + `<circle cx="${ff(Math.cos(a) * r)}" cy="${ff(Math.sin(a) * r)}" r="1.3" fill="#2E2A2B"/>`;
    }).join('');
    return `<g class="sp-fcenter">${dots}<circle r="7.5" fill="url(#${id}-c)"/></g>`;
  }
  if (kind === 'disc') {   // golden disc with florets
    const florets = Array.from({ length: 18 }, (_, i) => {
      const a = i * 2.4, r = Math.sqrt(i / 18) * 8;
      return `<circle cx="${ff(Math.cos(a) * r)}" cy="${ff(Math.sin(a) * r)}" r="1.1" fill="#B98A28" opacity=".7"/>`;
    }).join('');
    return `<g class="sp-fcenter"><circle r="10" fill="url(#${id}-c)"/>${florets}</g>`;
  }
  return `<g class="sp-fcenter"><circle r="5" fill="${mix(m.base, m.tip, .35)}"/></g>`;   // tuft: inner petals do the work
}

/** light falls from the top left of the screen: a petal turned towards it catches a highlight, one turned away sits in shade.
    angle is the petal's direction on screen (0 = up, clockwise) */
function litOverlay(d, angle, id) {
  const lit = Math.cos((angle - LIGHT_FROM) * Math.PI / 180);
  return lit > 0
    ? `<path class="sp-flit" d="${d}" fill="url(#${id}-sheen)" opacity="${(lit * LIGHT_HIGHLIGHT).toFixed(2)}"/>`
    : `<path class="sp-fdark" d="${d}" fill="#3A2226" opacity="${(-lit * LIGHT_SHADE).toFixed(2)}"/>`;
}

/** an svg string of one flower; id prefixes its gradient ids, rotation (deg) is how the flower is turned on screen, so the light stays put */
function flowerSvg(model, id, rotation = 0) {
  const m = MODELS[model];
  if (!m) throw new Error(`Unknown flower model: ${model}`);
  const rings = petalRings(model);
  const grads = rings.map((ring, i) => {
    const t = i / Math.max(1, rings.length - 1);
    return `<linearGradient id="${id}-r${i}" x1="0" y1="1" x2="0" y2="0">`
      + `<stop offset="0" stop-color="${mix(m.base, '#3A2A2A', .22 + t * .1)}"/>`
      + `<stop offset=".5" stop-color="${mix(m.base, m.tip, .42 + t * .15)}"/><stop offset="1" stop-color="${m.tip}"/></linearGradient>`;
  }).join('');
  const centerGrad = m.center === 'stamens'
    ? `<radialGradient id="${id}-c"><stop offset="0" stop-color="#4A3F44"/><stop offset="1" stop-color="#1F1B1D"/></radialGradient>`
    : `<radialGradient id="${id}-c"><stop offset="0" stop-color="#F2CC5B"/><stop offset="1" stop-color="#D49A2A"/></radialGradient>`;
  const fx = `<radialGradient id="${id}-shade"><stop offset=".55" stop-color="#3A2A2A" stop-opacity=".22"/>`
    + `<stop offset="1" stop-color="#3A2A2A" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="${id}-sheen" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>`
    + `<stop offset="1" stop-color="#FFFFFF" stop-opacity=".85"/></linearGradient>`
    + `<radialGradient id="${id}-drop"><stop offset=".5" stop-color="#4A3030" stop-opacity=".28"/>`
    + `<stop offset="1" stop-color="#4A3030" stop-opacity="0"/></radialGradient>`;
  const leaves = [35, 150, 255].map((a, i) => `<path d="${LEAF_BEHIND}" transform="rotate(${a})" fill="${LEAF_BEHIND_TONES[i]}"/>`
    + `<path d="M0 -4V-56" transform="rotate(${a})" stroke="#FFFDFA" stroke-opacity=".3" stroke-width=".8"/>`).join('');
  const petals = rings.map((ring, ri) => {
    const step = 360 / ring.count, offset = ri * step / 2, k = (1 / (1 - ring.delay)).toFixed(3);
    const edge = mix(m.base, '#000000', .2), vein = mix(m.base, '#3A2A2A', .3);
    const els = Array.from({ length: ring.count }, (_, i) => {
      const jitter = ((i * 37 + ri * 11) % 11 - 5), r = ring.radius * (1 + ((i * 53 + ri * 7) % 9 - 4) * PETAL_SIZE_JITTER);
      return `<g transform="rotate(${ff(offset + i * step + jitter)})"><g class="sp-fpetal" style="--o:${ring.delay};--k:${k};--tw:${ring.twist}deg">`
        + `<path d="${PETAL_SHAPES[m.shape](r, r * ring.width)}" fill="url(#${id}-r${ri})" stroke="${edge}" stroke-opacity=".2" stroke-width=".5"/>`
        + `<path d="${veinsPath(r, r * ring.width)}" fill="none" stroke="${vein}" stroke-opacity=".22" stroke-width=".35" stroke-linecap="round"/>`
        + litOverlay(PETAL_SHAPES[m.shape](r, r * ring.width), offset + i * step + jitter + rotation, id) + '</g></g>';
    }).join('');
    /* the next ring casts a soft shadow onto this one, so the layers read as depth */
    const shade = ri < rings.length - 1 ? `<circle class="sp-fshade" r="${ff(rings[ri + 1].radius * 1.1)}" fill="url(#${id}-shade)"/>` : '';
    return els + shade;
  }).join('');
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><defs>${grads}${centerGrad}${fx}</defs>`
    + `<circle class="sp-fdrop" cx="5" cy="7" r="44" fill="url(#${id}-drop)"/>`
    + `<g class="sp-fleaves">${leaves}</g>${petals}${centerSvg(m.center, m, id)}</svg>`;
}

if (typeof module !== 'undefined') module.exports = { FLOWER_MODELS, flowerSvg, petalRings };
