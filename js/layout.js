/* Dense bouquet layout maths: how wide the dome is, where each head sits on the spiral,
   and where the decorative greenery bed goes. Pure functions. Classic script, see js/order.js. */

const PACK_OVERLAP = .7;    // heads overlap like in a real florist dome, no gaps between them
const PACK_FILL = 1;        // share of the dome covered by heads
const PACK_MIN_R = 30, PACK_MAX_R = 150;
const BED_MIN = 4, BED_MAX = 9, BED_PER_UNIT = 20;   // one sprig per this many units of radius

/* radius of a dome that holds heads of these widths without gaps */
function packRadius(sizes) {
  const area = sizes.reduce((sum, d) => sum + Math.PI * (d * PACK_OVERLAP / 2) ** 2, 0);
  const r = Math.sqrt(area / (Math.PI * PACK_FILL));
  return Math.round(Math.min(PACK_MAX_R, Math.max(PACK_MIN_R, r)));
}

/* share of the dome radius (0..1] for each head in order: each head takes a ring as wide as its area,
   so big heads listed first fill the centre */
function spiralRadii(sizes) {
  const areas = sizes.map(d => d * d), total = areas.reduce((a, b) => a + b, 0) || 1;
  let before = 0;
  return areas.map(a => {
    const mid = before + a / 2;
    before += a;
    return Math.sqrt(mid / total);
  });
}

/* greenery tucked under the edge of the dome; angles in degrees, dist as a share of the radius */
function bedSprigs(radius, seed) {
  const count = Math.min(BED_MAX, Math.max(BED_MIN, Math.round(radius / BED_PER_UNIT)));
  let s = (seed * 2654435761) >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: count }, (_, i) => ({
    angle: Math.round((i * 360 / count + (next() - .5) * 18) * 10) / 10,
    dist: Math.round((.82 + next() * .2) * 100) / 100,
    scale: Math.round((.8 + next() * .35) * 100) / 100,
  }));
}


/* Heads pushed apart after the spiral: a florist's bouquet is dense, buds overlap a little, but none hides another.
   Two heads may overlap by RELAX_OVERLAP of the smaller one's diameter (so a sprig of gypsophila is not swallowed by
   a peony; equal heads get (rA + rB) × (1 − RELAX_OVERLAP)). Closer pairs are pushed apart along the line between them; the push is
   shared by weight (a heavy peony moves less than a light rose) and a fixed head (the one just dropped) does not move.
   Deterministic: the same bouquet always settles the same way, so the florist sees the customer's layout. */
const RELAX_OVERLAP = .25;     // neighbours may overlap by this share of the smaller one's diameter
/* a heavy 51-stem dome needs several hundred sweeps to settle (120 left a gypsophila under a rose); it stops as soon as
   nothing moves, and runs only when the bouquet changes, never while a bud is dragged (about 85 ms at worst) */
const RELAX_ROUNDS = 800;
const RELAX_GOLDEN = Math.PI * (3 - Math.sqrt(5));   // direction for two heads on exactly the same spot
/* gather: for the first rounds every free head is drawn towards the bouquet's centre, a little less each round, while
   the pushes keep neighbours from overlapping more than allowed; the buds close up like a florist's hand-tied dome.
   Without it the spiral's gaps stayed (pushes only ever move buds apart). Greenery (pull: false) stays at the rim. */
const GATHER_ROUNDS = 200, GATHER_PULL = .08;

/**
 * @param {Array<{x: number, y: number, r: number, mass: number, fixed?: boolean}>} heads side-view centres and visible radii
 * @param {{bounds: {x0: number, x1: number, y0: number, y1: number}, overlap?: number, gather?: {x: number, y: number, squash?: number}}} opts
 *   gather: draw the free heads (not fixed, pull !== false) together towards this point first;
 *   squash (dome height / width, as in the side view) pulls harder vertically, so they close into a dome, not a column
 *   radius(i, x, y): the head's drawn radius where it stands now (the side view draws edge and deep buds smaller);
 *   laid out at its full size such a bud left a visible gap around it. Defaults to the head's r
 * @returns {Array<object>} the same heads, x and y moved (whole units); the input is not changed
 */
function relaxHeads(heads, { bounds, overlap = RELAX_OVERLAP, gather = null, radius = null }) {
  const pos = heads.map(h => ({ x: h.x, y: h.y }));
  const give = heads.map(h => (h.fixed ? 0 : 1 / Math.max(1e-6, h.mass)));
  const keepIn = p => {
    p.x = Math.min(bounds.x1, Math.max(bounds.x0, p.x));
    p.y = Math.min(bounds.y1, Math.max(bounds.y0, p.y));
  };
  const pulled = heads.map((h, i) => Boolean(gather) && give[i] > 0 && h.pull !== false);
  for (let round = 0; round < RELAX_ROUNDS; round++) {
    const pull = gather && round < GATHER_ROUNDS ? GATHER_PULL * (1 - round / GATHER_ROUNDS) : 0;
    let moved = pull > 0;   // still gathering: keep going even if no pair overlaps yet
    const pullY = Math.min(.5, pull / (gather && gather.squash || 1));
    if (pull) pos.forEach((p, i) => { if (pulled[i]) { p.x += (gather.x - p.x) * pull; p.y += (gather.y - p.y) * pullY; } });
    for (let i = 0; i < heads.length; i++) {
      for (let j = i + 1; j < heads.length; j++) {
        const share = give[i] + give[j];
        if (!share) continue;
        const a = pos[i], b = pos[j];
        const ri = radius ? radius(i, a.x, a.y) : heads[i].r, rj = radius ? radius(j, b.x, b.y) : heads[j].r;
        const min = ri + rj - 2 * overlap * Math.min(ri, rj);
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 1e-6) { dx = Math.cos(j * RELAX_GOLDEN); dy = Math.sin(j * RELAX_GOLDEN); d = 1; }
        const push = (min - d) / d;
        a.x -= dx * push * give[i] / share; a.y -= dy * push * give[i] / share;
        b.x += dx * push * give[j] / share; b.y += dy * push * give[j] / share;
        keepIn(a); keepIn(b);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return heads.map((h, i) => ({ ...h, x: Math.round(pos[i].x), y: Math.round(pos[i].y) }));
}

/**
 * Share of head i not covered by heads drawn in front of it (a larger y is nearer the viewer, drawn later).
 * Sampled on rings across the head. @returns {number} 0..1, rounded to 0.01
 */
function visibleShare(heads, i) {
  const h = heads[i];
  const front = heads.filter((o, j) => j !== i && (o.y > h.y || (o.y === h.y && j > i)));
  const points = [{ x: h.x, y: h.y }];
  for (const f of [.35, .7, .95]) for (let a = 0; a < 24; a++) {
    points.push({ x: h.x + Math.cos(a * Math.PI / 12) * h.r * f, y: h.y + Math.sin(a * Math.PI / 12) * h.r * f });
  }
  const seen = points.filter(p => !front.some(o => Math.hypot(p.x - o.x, p.y - o.y) < o.r)).length;
  return Math.round(seen / points.length * 100) / 100;
}

/* After a drop only the dropped bud's neighbours make room: freeing the whole bouquet let one push travel through
   a dense dome and shuffle buds the customer never touched */
const NEAR_REACH = 1.6;   // a neighbour: centres closer than this many times the two radii

/** @returns {number[]} indices of heads near head i, i itself included, in order */
function nearHeads(heads, i, reach = NEAR_REACH) {
  const h = heads[i];
  return heads.map((o, j) => (Math.hypot(o.x - h.x, o.y - h.y) < (o.r + h.r) * reach ? j : -1)).filter(j => j >= 0);
}

/* Where heads may settle (side view). An everyday bouquet keeps the canvas dome; a big one gets a little more room,
   in proportion to its flowers, and stays a dome (the stage frame zooms out, js/frame.js), never lower than the front of
   the wrap. A fixed box piled a heavy 51-stem bouquet up against its edges; a much wider box spread it into a flat fan
   that did not settle in time and still hid a bud. A dome with a little more overlap between its buds settles reliably. */
const RELAX_CENTRE_X = 200, RELAX_FLOOR = 345, RELAX_MIN_HALF = 190, RELAX_MIN_HEIGHT = 355, RELAX_ROOM = .38;
const RELAX_OVERLAP_BIG = .3;   // a big dome: buds may overlap a little more than in an everyday bouquet

const domeHalf = sizes => Math.sqrt(sizes.reduce((sum, d) => sum + d * d, 0)) * RELAX_ROOM;

/** @param {number[]} sizes head widths @returns {number} how much neighbours may overlap (see relaxHeads) */
const relaxOverlap = sizes => domeHalf(sizes) > RELAX_MIN_HALF ? RELAX_OVERLAP_BIG : RELAX_OVERLAP;

/** @param {number[]} sizes head widths in scene units @returns {{x0: number, x1: number, y0: number, y1: number}} */
function relaxBounds(sizes) {
  const half = Math.max(RELAX_MIN_HALF, domeHalf(sizes));
  return {
    x0: Math.round(RELAX_CENTRE_X - half), x1: Math.round(RELAX_CENTRE_X + half),
    y0: Math.round(RELAX_FLOOR - Math.max(RELAX_MIN_HEIGHT, half)), y1: RELAX_FLOOR,
  };
}

if (typeof module !== 'undefined') module.exports = { packRadius, spiralRadii, bedSprigs, relaxHeads, visibleShare, nearHeads, relaxBounds, relaxOverlap };
