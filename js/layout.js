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

/**
 * Order for a mixed dome: each kind spread all over it, as a florist mixes accents through the mass instead of grouping
 * them. The spiral's places are filled one by one; each goes to the kind with the most room there (farthest from its own
 * heads already placed), helped by how many places it still needs. Spacing a kind evenly along the spiral was not enough:
 * every 5th or 8th place of a golden-angle spiral runs along one arm, so the kind piled up on one side.
 * @param {string[]} kinds one per head @param {number} seed breaks ties between kinds
 * @returns {number[]} indices into kinds, in spiral order
 */
const MIX_NEED = .75;   // how much a kind's remaining need counts against its room
function interleave(kinds, seed) {
  const n = kinds.length, groups = new Map();
  kinds.forEach((k, i) => groups.set(k, [...(groups.get(k) || []), i]));
  let s = (seed * 2654435761) >>> 0;
  const tie = new Map([...groups.keys()].map(k => { s = (s * 1664525 + 1013904223) >>> 0; return [k, s / 4294967296 * 1e-6]; }));
  const placed = new Map([...groups.keys()].map(k => [k, []]));
  const order = [];
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + .5) / n), p = { x: r * Math.cos(i * RELAX_GOLDEN), y: r * Math.sin(i * RELAX_GOLDEN) };
    let best = null, bestScore = -Infinity;
    for (const [k, left] of groups) {
      if (!left.length) continue;
      const room = Math.min(2, ...placed.get(k).map(q => Math.hypot(p.x - q.x, p.y - q.y)));
      const score = room + MIX_NEED * left.length / (n - i) + tie.get(k);
      if (score > bestScore) { bestScore = score; best = k; }
    }
    order.push(groups.get(best).shift());
    placed.get(best).push(p);
  }
  return order;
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
/* settled: no pair overlaps more than this (scene units, a tenth of a pixel or less). The drawn size shifts a little as a
   bud moves (edge, depth), so without it sub-pixel nudges never stopped and every change ran all 800 rounds */
const RELAX_SETTLED = .1;
const RELAX_GOLDEN = Math.PI * (3 - Math.sqrt(5));   // direction for two heads on exactly the same spot
/* gather: for the first rounds every free head is drawn towards the bouquet's centre, a little less each round, while
   the pushes keep neighbours from overlapping more than allowed; the buds close up like a florist's hand-tied dome.
   Without it the spiral's gaps stayed (pushes only ever move buds apart). Greenery (pull: false) stays at the rim. */
/* the same total pull as 200 rounds at .08 in 120 rounds: every added flower re-gathers the whole dome, and these rounds
   are most of its cost. Shorter (80 rounds) left heavy heads sinking in and small domes not closed */
const GATHER_ROUNDS = 120, GATHER_PULL = .13;

/* a head's height for its width as seen (aspect, default 1: round); two heads meet as if both had their average */
const aspectOf = h => (h.aspect > 0 ? h.aspect : 1);
const pairAspect = (a, b) => (aspectOf(a) + aspectOf(b)) / 2;
const liftOf = h => h.lift || 0;   // how much higher the dome holds this bud than its place in plan

/**
 * @param {Array<{x: number, y: number, r: number, mass: number, fixed?: boolean, aspect?: number}>} heads side-view centres
 *   and visible half-widths; aspect: height for width of the bloom as drawn (a side-view rose is about 0.6), default round;
 *   lift: how much higher the dome holds the bud than its place in plan (the top view adds it back)
 * @param {{bounds: {x0: number, x1: number, y0: number, y1: number}, overlap?: number, gather?: {x: number, y: number, squash?: number}}} opts
 *   gather: draw the free heads (not fixed, pull !== false) together towards this point first;
 *   squash (dome height / width, as in the side view) pulls harder vertically, so they close into a dome, not a column
 *   radius(i, x, y): the head's drawn radius where it stands now (the side view draws edge and deep buds smaller);
 *   laid out at its full size such a bud left a visible gap around it. Defaults to the head's r;
 *   byArea: free heads give way by their drawn area instead of their mass (arranging a whole dome keeps its mix)
 * @returns {Array<object>} the same heads, x and y moved (whole units); the input is not changed
 */
function relaxHeads(heads, { bounds, overlap = RELAX_OVERLAP, gather = null, radius = null, byArea = false }) {
  const pos = heads.map(h => ({ x: h.x, y: h.y }));
  /* byArea: a head gives way by its drawn area, not its weight. Run over a whole dome, real weights (a hydrangea weighs
     6.6 roses but looks 1.8 of one) let the light buds yield until the heavy ones had sunk into the centre; equal shares
     pushed the big ones out to the rim instead (a big head has more neighbours pushing it). Area keeps an even mix even.
     Weight is for a drop, where it reads right */
  const give = heads.map(h => (h.fixed ? 0 : 1 / Math.max(1e-6, byArea ? h.r * h.r : h.mass)));
  const keepIn = p => {
    p.x = Math.min(bounds.x1, Math.max(bounds.x0, p.x));
    p.y = Math.min(bounds.y1, Math.max(bounds.y0, p.y));
  };
  const pulled = heads.map((h, i) => Boolean(gather) && give[i] > 0 && h.pull !== false);
  const n = heads.length, lift = heads.map(liftOf), aspect = heads.map(aspectOf), r = heads.map(h => h.r);
  /* only the free buds move: after a drop or an added flower that is a handful of the dome. Fixed buds are measured once
     and only pairs with a free bud are checked (every pair of a 49-bud dome was checked 800 times for 5 moving buds) */
  const free = heads.map((_, i) => i).filter(i => give[i] > 0);
  if (radius) for (let i = 0; i < n; i++) r[i] = radius(i, pos[i].x, pos[i].y);
  for (let round = 0; round < RELAX_ROUNDS; round++) {
    const pull = gather && round < GATHER_ROUNDS ? GATHER_PULL * (1 - round / GATHER_ROUNDS) : 0;
    let moved = pull > 0;   // still gathering: keep going even if no pair overlaps yet
    const pullY = Math.min(.5, pull / (gather && gather.squash || 1));
    if (pull) pos.forEach((p, i) => { if (pulled[i]) { p.x += (gather.x - p.x) * pull; p.y += (gather.y - p.y) * pullY; } });
    // each moving bud's drawn size where it stands, once per round (it was measured again for every pair)
    if (radius) for (const i of free) r[i] = radius(i, pos[i].x, pos[i].y);
    for (const i of free) {
      for (let j = 0; j < n; j++) {
        if (j === i || (j < i && give[j] > 0)) continue;   // each pair once: two free buds meet when i < j
        const share = give[i] + give[j];
        const a = pos[i], b = pos[j], ri = r[i], rj = r[j];
        const min = ri + rj - 2 * overlap * Math.min(ri, rj);
        /* flat buds are ellipses: measured with y stretched by 1 / aspect they are circles again, pushed apart there.
           A lifted bud (the dome's centre stands higher) is measured where it stands in plan, its lift taken off */
        const k = (aspect[i] + aspect[j]) / 2;
        let dx = b.x - a.x;
        if (dx >= min || -dx >= min) continue;   // too far apart sideways to touch: skip the square root
        let dy = (b.y + lift[j] - a.y - lift[i]) / k, d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 1e-6) { dx = Math.cos(j * RELAX_GOLDEN); dy = Math.sin(j * RELAX_GOLDEN); d = 1; }
        const push = (min - d) / d;
        a.x -= dx * push * give[i] / share; a.y -= dy * k * push * give[i] / share;
        b.x += dx * push * give[j] / share; b.y += dy * k * push * give[j] / share;
        keepIn(a); keepIn(b);
        // an overlap too small to see still gets its nudge, but does not keep the whole dome settling
        if (min - d > RELAX_SETTLED) moved = true;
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
    points.push({ x: h.x + Math.cos(a * Math.PI / 12) * h.r * f, y: h.y + Math.sin(a * Math.PI / 12) * h.r * f * aspectOf(h) });
  }
  const seen = points.filter(p => !front.some(o => Math.hypot(p.x - o.x, (p.y - o.y) / aspectOf(o)) < o.r)).length;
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

/* Where a flower added to an arranged bouquet goes: in at the edge, as a florist adds a stem, not a re-arranged dome
   (re-arranging for one flower sent a third of the buds flying across it). Candidate places round the rim, in plan
   (the side view's squash and the dome's lift undone); each scores for the dent it fills (a round dome) and for its
   distance from buds of the same kind (an even mix), with a slight lean to the front, where the new flower shows. */
const RIM_STEP_DEG = 5;
const RIM_TUCK = .4;                 // the new bud's centre sits this share of its radius inside the rim: it touches its neighbours
const RIM_DENT_W = 2, RIM_ROOM_W = 1, RIM_FRONT_W = .1;
const RIM_ROOM_SPAN = 4;             // distance to the nearest bud of its kind counts up to this many radii
/**
 * @param {Array<{x: number, y: number, r: number, kind: string, lift?: number}>} heads the bouquet as it stands (side view)
 * @param {number} r the new bud's radius @param {string} kind its kind
 * @param {{x: number, y: number, squash: number}} centre the dome's centre in plan and the side view's squash
 * @returns {{x: number, y: number}} where the new bud stands in the side view (no lift: it sits at the rim)
 */
function rimSpot(heads, r, kind, centre) {
  if (!heads.length) return { x: centre.x, y: centre.y };
  const plan = heads.map(h => ({ x: h.x - centre.x, y: (h.y + liftOf(h) - centre.y) / centre.squash, r: h.r, kind: h.kind }));
  const same = plan.filter(h => h.kind === kind);
  const candidates = [];
  for (let deg = 0; deg < 360; deg += RIM_STEP_DEG) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const reach = Math.max(...plan.map(h => h.x * c + h.y * s + h.r));   // how far the dome reaches this way
    const d = Math.max(0, reach - r * RIM_TUCK);
    candidates.push({ x: d * c, y: d * s, reach, front: s });
  }
  const widest = Math.max(...candidates.map(p => p.reach));
  const best = candidates.reduce((top, p) => {
    const room = same.length ? Math.min(1, Math.min(...same.map(h => Math.hypot(p.x - h.x, p.y - h.y))) / (r * RIM_ROOM_SPAN)) : 1;
    const score = RIM_DENT_W * (widest - p.reach) / widest + RIM_ROOM_W * room + RIM_FRONT_W * p.front;
    return score > top.score ? { ...p, score } : top;
  }, { score: -Infinity });
  return { x: centre.x + best.x, y: centre.y + best.y * centre.squash };
}

if (typeof module !== 'undefined') module.exports = { packRadius, spiralRadii, interleave, bedSprigs, relaxHeads, visibleShare, nearHeads, relaxBounds, relaxOverlap, rimSpot };
