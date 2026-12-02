/* Prompts for the wrap and ribbon photos of the 3D bouquet (tools/gen-wraps-fal.mjs, fal Seedream 5.5, transparent PNG).
   The shape is Vverx Flowers' Korean wrap — sheets folded corner-out, soft folds, overlapping, rising round the flowers;
   the materials stay the shop's own (js/library.js wraps): kraft and felt are dense and matte, never see-through.
   Each wrap photo is empty (the flowers are drawn into it) and, from the side, has no ribbon (js/wrap3d.js puts the
   ribbon photo on its tie). Pure, CommonJS: Node only, the page never loads it. */

/* keys as in js/library.js wraps */
const WRAP_MATERIALS = {
  kraft: 'dense brown kraft paper, matte, with a fine paper grain and crisp natural creases',
  white: 'soft thin white matte wrapping paper, slightly translucent at the edges where it catches the light',
  powder: 'dense soft dusty powder-pink felt, matte and velvety, thick enough to hold soft rounded folds',
  graphite: 'dense matte graphite-grey wrapping paper with a soft paper grain',
};
/* how many flowers each size is made for */
const WRAP_SIZES = { s: 9, m: 21, l: 35, xl: 51 };
/* a bigger bouquet is wrapped wider and lower, its opening as wide as the wrap (the first trial gave four alike tall tulips) */
const WRAP_SHAPES = {
  s: 'about as wide as it is tall',
  m: 'a little wider than it is tall',
  l: 'clearly wider than it is tall, a broad open bowl',
  xl: 'about twice as wide as it is tall, a very wide low open bowl',
};
const WRAP_PROMPT_VIEWS = {
  side: 'seen from the front and 40 degrees above: the camera looks down into the wide open mouth of the wrap, which shows as a broad oval taking most of its width, the inside of the back sheets visible; '
    + 'the material is gathered tightly at the bottom into a neck with a few short green stems sticking out below it, nothing tied round the neck',
  top: 'seen from directly above, looking straight down into the empty round opening, the sheets spreading around it like a star, the centre an empty hollow with a solid floor of paper (no hole through it)',
};
const RIBBONS = {
  satin: 'an ivory white satin ribbon with a soft sheen',
  wine: 'a deep wine-red burgundy satin ribbon with a soft sheen',
  sage: 'a muted sage-green satin ribbon with a soft sheen',
  jute: 'natural rough jute twine, matte, with visible fibres',
};

const LIGHT = 'realistic studio product photo, soft diffuse daylight from the top left, gentle natural shadows';
const FRAME = 'centred, filling about two thirds of the frame with empty space on every side, isolated on a transparent background';

const known = (table, key, what) => { if (!table[key]) throw new Error(`unknown ${what}: ${key}`); return table[key]; };

/** @param {string} wrap @param {'s'|'m'|'l'|'xl'} size @param {'side'|'top'} view @returns {string} */
function wrapPrompt(wrap, size, view) {
  const material = known(WRAP_MATERIALS, wrap, 'wrap'), flowers = known(WRAP_SIZES, size, 'size'), seen = known(WRAP_PROMPT_VIEWS, view, 'view');
  return `an empty florist bouquet wrap with no flowers and nothing inside, sized for a hand-tied bouquet of ${flowers} flowers, `
    + `the wrap ${WRAP_SHAPES[size]}: several large square sheets of ${material}, wrapped round into a wide open cone exactly as a florist wraps a bouquet, `
    + `each sheet folded so that one corner points up and outwards, sheets overlapping, soft natural folds; ${seen}; ${LIGHT}; ${FRAME}`;
}

/** @param {string} ribbon key as in js/library.js ribbons @returns {string} */
function ribbonPrompt(ribbon) {
  const look = known(RIBBONS, ribbon, 'ribbon');
  return `a florist's ribbon bow tied round nothing, made of ${look}, two loops and two tails hanging down, seen from the front and slightly above; ${LIGHT}; ${FRAME}`;
}

module.exports = { WRAP_MATERIALS, WRAP_SIZES, wrapPrompt, ribbonPrompt };
