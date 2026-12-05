/* The bouquet's layout on the WebGL stage: a dense, even, round dome of flower heads (head tops flush with one outer
   sphere), kinds mixed one by one, the flowers' mass on the bouquet's axis, half the greenery in the gaps between the
   flowers and the rest as a collar round the rim. Ported from the spike the user approved on the phone
   (spike/arrangement: docs/mockups/arrangement-trial/layout-new.js), deterministic. Same coordinates as js/dome.js:
   Y up, az degrees round the vertical from +X towards +Z, tilt degrees from the vertical.
   Pure. Classic script in an IIFE (tests/scripts.test.js); module.exports in Node. */

const DOME_PACK_CAP = 68;           // degrees: the outermost flower's lean (the WebGL dome, WEBGL_TILT_MAX)
const DOME_PACK_FILL = .9;          // cap area per head area: denser than js/dome.js DOME_FILL, the gather closes the rest
const DOME_PACK_PEN = .2;           // heads may overlap by this share of the pair's angular reach
const DOME_PACK_SINK = .15;         // a head's centre sits this share of its width under the outer sphere: tops flush
const DOME_PACK_LIFT = .85;         // a head faces along its stem's lean × this: rim heads look outward and a little up
const DOME_PACK_GRAVITY = .006;     // radians per round towards the top (the florist's hand closing the bunch)
const DOME_PACK_ROUNDS = 420;       // rounds with the gather
const DOME_PACK_RELAX = 80;         // rounds after it, pushing apart only
const DOME_PACK_COLLAR_EXTRA = 9;   // degrees greenery of the collar leans past the outermost flower
const DOME_PACK_IN_GAPS = .5;       // share of the greenery that goes into the gaps between flowers
const DOME_PACK_COLLAR_MIN = 5;     // degrees past the outermost flower from which a sprig is in the collar (domePackHeads)
const DOME_PACK_COLLAR_R = 1.2;     // the collar's sprigs stand on stems this many dome radii long
const DOME_PACK_R_MIN = 60;         // a single flower still has a stem

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const defaultHeadSize = inNode ? require('./dome.js').domeHeadSize : (k, pow) => root.domeHeadSize(k, pow);
  const RAD = Math.PI / 180;
  const GAP_MIN = -.5;          // a gap takes a sprig while the flowers round it cover at most this share of its radius
                                // (the spike's .35 left most sprigs of a dense dome without a gap: 8 of 10 in the collar)
  const GAP_KEEP = -1;          // after an edit a sprig stays in its gap unless a flower came over its centre
  const NEARBY_REACH = .9;      // share of its own width a sprig pushed out of its gap may move (it never jumps)
  const NEARBY_RINGS = 3, NEARBY_DIRS = 12;   // the spots tried round it
  const GAP_TUCK = .3;          // a sprig in a gap may reach this share of its radius over the flowers round it
  const GAP_SAMPLES = 900;      // points of the golden spiral searched for the widest gap
  const RIM_SAMPLES = 360;      // points of the rim searched for an added flower's place
  const COLLAR_TILT_MAX = 84;   // degrees: the collar never hangs below the binding's level
  const COLLAR_TILT_ALONE = 20; // degrees the outermost "flower" is taken to lean in a bouquet of greenery only
  const COLLAR_TURN = 17;       // degrees: the collar's first sprig is turned off the +X axis
  const GOLDEN_DEG = 137.508;   // the spiral's turn per head
  const APART_TURN = 47, APART_TILT = 30;   // two heads on one spot: the second one is pushed this way (deterministic)
  const PACK_EPS = 1e-6;
  const CAP_TOUCH = 1e-6;       // degrees: a head this near the cap's edge is pressed to it
  const PACK_MARGIN = .004;     // radians the heads are pushed past (a + b)(1 − PEN): the rounding to 0.1° stays clear of it
  const CENTRE_SLACK = .05;     // radians the flowers' mass may stay off the axis after an edit: turning the whole bunch
                                // back onto it would move every head
  const SWAP_EVERY = 20;        // rounds of the gather between two passes of trading places (mixSwaps)
  const SWAP_UNTIL = .75;       // share of the gather's rounds after which heads of different sizes no longer trade places
  const SWAP_GAIN = 1e-3;       // the least easing of the crowding worth a trade
  const SWAP_FINAL = 8;         // passes at most of trading places between heads of one size, after the gather
  const CROWD_DEG = 90;         // degrees apart in azimuth from which two heads of one kind no longer crowd each other

  const v = (x, y, z) => ({ x, y, z });
  const UP = v(0, 1, 0);
  const len = p => Math.hypot(p.x, p.y, p.z);
  const unit = p => { const l = len(p) || 1; return v(p.x / l, p.y / l, p.z / l); };
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  const fromAngles = (az, tilt) => v(Math.sin(tilt * RAD) * Math.cos(az * RAD), Math.cos(tilt * RAD), Math.sin(tilt * RAD) * Math.sin(az * RAD));
  const tiltOf = p => Math.acos(Math.max(-1, Math.min(1, p.y))) / RAD;
  const azOf = p => (Math.hypot(p.x, p.z) < PACK_EPS ? 0 : (Math.atan2(p.z, p.x) / RAD + 360) % 360);
  const round1 = x => Math.round(x * 10) / 10;

  /* move a unit point by a tangent step towards (step > 0) or away from another */
  function slide(p, toward, step) {
    const k = dot(p, toward), t = v(toward.x - p.x * k, toward.y - p.y * k, toward.z - p.z * k), l = len(t);
    if (l < 1e-9) return p;
    return unit(v(p.x + t.x / l * step, p.y + t.y / l * step, p.z + t.z / l * step));
  }
  const capAt = (p, maxTilt) => (tiltOf(p) <= maxTilt ? p : fromAngles(azOf(p), maxTilt));

  /* even mix of kinds: each kind spread through the order (round robin by share) */
  function interleaveKinds(list) {
    const groups = new Map();
    list.forEach(s => groups.set(s.kind, [...(groups.get(s.kind) || []), s]));
    const keyed = [...groups.values()].flatMap(g => g.map((s, i) => ({ s, at: (i + .5) / g.length })));
    return keyed.sort((a, b) => a.at - b.at).map(k => k.s);
  }

  /* how firmly a head holds its place: a fixed bud does not move, one pressed to the cap's edge only if the other cannot */
  const hold = p => (p.fixed ? 2 : tiltOf(p.u) >= p.cap - CAP_TOUCH ? 1 : 0);

  /* how near two heads may come: (a + b)(1 − PEN), and its cosine for a quick test */
  const reachOf = (a, b) => { const min = (a.a + b.a) * (1 - DOME_PACK_PEN) + PACK_MARGIN; return { min, cos: Math.cos(min) }; };

  /* one pair pushed apart to its reach: the one that holds less gives way, of two alike the small one more */
  function pushApart(a, b, j, reach) {
    if (dot(a.u, b.u) <= reach.cos || (a.fixed && b.fixed)) return;
    const min = reach.min, d = angle(a.u, b.u);
    if (d >= min) return;
    const push = min - d, ha = hold(a), hb = hold(b);
    if (d < PACK_EPS) {
      const away = fromAngles(j * APART_TURN, APART_TILT);
      if (b.fixed) a.u = slide(a.u, away, push); else b.u = slide(b.u, away, push);
      return;
    }
    const wa = ha !== hb ? Number(ha < hb) : b.m / (a.m + b.m), wb = 1 - wa;
    if (wa) a.u = slide(a.u, b.u, -push * wa);
    if (wb) b.u = slide(b.u, a.u, -push * wb);
  }

  /* kinds mixed: two heads of one kind close together round the axis (in azimuth, as seen from above) crowd each other.
     Two heads of different kinds trade places when that eases both kinds' crowding; the gather then settles them */
  const crowd = (az1, az2) => { const d = Math.abs(((az1 - az2) % 360 + 540) % 360 - 180); return Math.max(0, 1 - d / CROWD_DEG); };
  function crowdAt(members, az, at, skip) {
    let sum = 0;
    for (const k of members) if (k !== skip) sum += crowd(at, az[k]);
    return sum;
  }

  function mixSwaps(P, sameSize) {
    const az = P.map(p => azOf(p.u)), byKind = new Map();
    P.forEach((p, i) => byKind.set(p.s.kind, [...(byKind.get(p.s.kind) || []), i]));
    let swaps = 0;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      if (a.s.kind === b.s.kind || a.fixed || b.fixed || (sameSize && a.k !== b.k)) continue;
      const ka = byKind.get(a.s.kind), kb = byKind.get(b.s.kind);
      const now = crowdAt(ka, az, az[i], i) + crowdAt(kb, az, az[j], j);
      const then = crowdAt(ka, az, az[j], i) + crowdAt(kb, az, az[i], j);
      if (then >= now - SWAP_GAIN) continue;
      [a.u, b.u] = [b.u, a.u];
      [az[i], az[j]] = [az[j], az[i]];
      swaps++;
    }
    return swaps;
  }

  /* the gather: every round the heads slide towards the top and push apart; the bodies are this function's own copies */
  function packFlowers(bodies, rounds, mix) {
    const P = bodies.map(b => ({ ...b }));
    const reach = P.map((a, i) => P.map((b, j) => (j > i ? reachOf(a, b) : null)));
    const start = DOME_PACK_ROUNDS - rounds;
    const apart = () => {
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) pushApart(P[i], P[j], j, reach[i][j]);
      P.forEach(p => { if (!p.fixed) p.u = capAt(p.u, p.cap); });
    };
    for (let round = start; round < DOME_PACK_ROUNDS + DOME_PACK_RELAX; round++) {
      const g = round < DOME_PACK_ROUNDS ? DOME_PACK_GRAVITY * (1 - round / DOME_PACK_ROUNDS * .5) : 0;
      if (g) P.forEach(p => { if (!p.fixed) p.u = slide(p.u, UP, Math.min(g, tiltOf(p.u) * RAD)); });
      if (mix && round < DOME_PACK_ROUNDS * SWAP_UNTIL && round % SWAP_EVERY === 0) mixSwaps(P, false);
      apart();
    }
    /* heads of one kind-size trade places without moving anyone: the last of the mixing. Their own sizes may differ
       (scaleOf), so after a trade the relax rounds part any that now overlap more than PEN */
    let traded = 0;
    for (let pass = 0, n = 1; mix && pass < SWAP_FINAL && n; pass++) { n = mixSwaps(P, true); traded += n; }
    if (traded) for (let round = 0; round < DOME_PACK_RELAX; round++) apart();
    return P;
  }

  /* the widest open spot on the dome down to maxTilt, as an angular clearance to the nearest head's edge */
  function widestGap(placed, maxTilt) {
    let best = null;
    const golden = Math.PI * (3 - Math.sqrt(5)), drop = 1 - Math.cos(maxTilt * RAD);
    for (let i = 0; i < GAP_SAMPLES; i++) {
      const y = 1 - (i / (GAP_SAMPLES - 1)) * drop, r = Math.sqrt(Math.max(0, 1 - y * y)), t = i * golden;
      const p = v(Math.cos(t) * r, y, Math.sin(t) * r);
      const clear = clearAt(p, placed);
      if (!best || clear > best.clear) best = { u: p, clear };
    }
    return best;
  }

  /* p turned by ang round the unit axis k (Rodrigues) */
  function turn(p, k, ang) {
    const cos = Math.cos(ang), sin = Math.sin(ang), kd = dot(k, p);
    return unit(v(p.x * cos + (k.y * p.z - k.z * p.y) * sin + k.x * kd * (1 - cos),
      p.y * cos + (k.z * p.x - k.x * p.z) * sin + k.y * kd * (1 - cos),
      p.z * cos + (k.x * p.y - k.y * p.x) * sin + k.z * kd * (1 - cos)));
  }

  /* the flowers' mass (by area) turned onto the bouquet's axis: a bunch lying to one side left open paper on the other.
     slack: radians it may stay off the axis (after an edit: a turn of the whole bunch would move every head) */
  function centred(P, slack) {
    if (P.length < 2) return P.map(p => ({ ...p, u: UP }));
    const c = unit(P.reduce((s, p) => v(s.x + p.u.x * p.m, s.y + p.u.y * p.m, s.z + p.u.z * p.m), v(0, 0, 0)));
    const ang = angle(c, UP) - slack;
    if (ang < 1e-4) return P;
    const k = unit(v(-c.z, 0, c.x));   // the axis c × up: turning by +ang about it takes c to up
    return P.map(p => ({ ...p, u: capAt(turn(p.u, k, ang), p.cap) }));
  }

  /* the dome's radius: the flower heads (× FILL) cover a cap down to CAP */
  function radiusOf(sizes) {
    const area = sizes.reduce((a, d) => a + Math.PI * (d / 2) ** 2, 0) * DOME_PACK_FILL;
    return Math.max(DOME_PACK_R_MIN, Math.sqrt(area / (2 * Math.PI * (1 - Math.cos(DOME_PACK_CAP * RAD)))));
  }

  /* fresh bouquet: the flowers on a golden spiral by area, so the gather closes them evenly */
  function spiralBodies(flowers, body) {
    const total = flowers.reduce((a, s) => a + body(s).m, 0) || 1;
    let acc = 0;
    return flowers.map((s, i) => {
      const b = body(s);
      acc += b.m;
      return { ...b, u: fromAngles(i * GOLDEN_DEG, DOME_PACK_CAP * Math.sqrt((acc - b.m / 2) / total)) };
    });
  }

  /* the widest open spot on the ring at the rim's tilt, as an angular clearance to the nearest head's edge */
  function widestRimGap(placed, rim) {
    let best = null;
    for (let i = 0; i < RIM_SAMPLES; i++) {
      const u = fromAngles(i * 360 / RIM_SAMPLES, rim), clear = clearAt(u, placed);
      if (!best || clear > best.clear) best = { u, clear };
    }
    return best;
  }

  /* an added or removed stem: the others start where they were (opts.from), a new one at the rim, in its widest gap
     clear of the sprigs there (sprigs: {u, a}): its neighbours shift a little, nobody crosses the bouquet */
  function continuedBodies(flowers, body, from, sprigs) {
    const kept = flowers.filter(s => from.has(s.id)).map(s => ({ ...body(s), u: fromAngles(from.get(s.id).az, from.get(s.id).tilt) }));
    const placed = [...kept], rim = Math.max(0, ...kept.map(b => tiltOf(b.u)));
    flowers.filter(s => !from.has(s.id)).forEach(s => {
      const gap = placed.length ? widestRimGap([...placed, ...sprigs], rim) : { u: UP };
      placed.push({ ...body(s), u: gap.u });
    });
    const byId = new Map(placed.map(b => [b.s.id, b]));
    return flowers.map(s => byId.get(s.id));
  }

  /* where a stem starts: fixed buds where they stand */
  function startBodies(flowers, body, opts, sprigs) {
    const from = opts.from ? new Map(opts.from.map(s => [s.id, s])) : null;
    const bodies = from ? continuedBodies(flowers, body, from, sprigs) : spiralBodies(flowers, body);
    return bodies.map(b => (b.fixed ? { ...b, u: fromAngles(b.s.az, b.s.tilt) } : b));
  }

  /* the angular clearance at u to the nearest placed head's edge */
  function clearAt(u, placed) {
    let clear = Infinity;
    for (const h of placed) clear = Math.min(clear, angle(u, h.u) - h.a);
    return clear;
  }

  /* the clearest spot within reach (radians) of u: rings round it, NEARBY_DIRS points each */
  function nearbySpot(u, placed, reach) {
    const side = unit(Math.abs(u.y) < .9 ? v(-u.z, 0, u.x) : v(1, 0, 0));
    const other = v(u.y * side.z - u.z * side.y, u.z * side.x - u.x * side.z, u.x * side.y - u.y * side.x);
    let best = { u, clear: clearAt(u, placed) };
    for (let ring = 1; ring <= NEARBY_RINGS; ring++) for (let k = 0; k < NEARBY_DIRS; k++) {
      const d = reach * ring / NEARBY_RINGS, t = k * 2 * Math.PI / NEARBY_DIRS;
      const w = v(side.x * Math.cos(t) + other.x * Math.sin(t), side.y * Math.cos(t) + other.y * Math.sin(t), side.z * Math.cos(t) + other.z * Math.sin(t));
      const p = unit(v(u.x * Math.cos(d) + w.x * Math.sin(d), u.y * Math.cos(d) + w.y * Math.sin(d), u.z * Math.cos(d) + w.z * Math.sin(d)));
      const clear = clearAt(p, placed);
      if (clear > best.clear) best = { u: p, clear };
    }
    return best;
  }

  /* where each sprig was before (opts.from), and whether it was in a gap or in the collar */
  function previousGreenery(from, kinds) {
    if (!from) return new Map();
    const rim = Math.max(0, ...from.filter(s => !kinds[s.kind].filler).map(s => s.tilt));
    return new Map(from.filter(s => kinds[s.kind].filler)
      .map(s => [s.id, { u: fromAngles(s.az, s.tilt), az: s.az, tilt: s.tilt, inGap: s.tilt < rim + DOME_PACK_COLLAR_MIN }]));
  }

  /* after an edit the flowers stay COLLAR_MIN inside the collar there was, so the collar's sprigs need not step down */
  function capUnderCollar(prev) {
    const collar = [...prev.values()].filter(g => !g.inGap).map(g => g.tilt);
    return Math.min(DOME_PACK_CAP, ...collar.map(t => t - DOME_PACK_COLLAR_MIN));
  }

  /* greenery: IN_GAPS of it into the widest gaps between the flowers (a sprig that was in a gap and still fits stays), the
     rest round the rim */
  function gapGreenery(fillers, flowerSpots, rim, radius, prev) {
    const placed = [...flowerSpots], spots = new Map(), target = Math.round(fillers.length * DOME_PACK_IN_GAPS);
    const tuck = (s, u, clear) => {
      placed.push({ u, a: Math.max(0, Math.min(radius(s), clear + radius(s) * GAP_TUCK)) });
      spots.set(s.id, u);
    };
    /* a sprig that was in a gap stays there, or moves to the clearest spot within its own width when a flower came over it */
    const tryKept = s => {
      const was = prev.get(s.id);
      if (!was || !was.inGap || spots.size >= target) return;
      const clear = clearAt(was.u, placed);
      const spot = clear > radius(s) * GAP_KEEP ? { u: was.u, clear } : nearbySpot(was.u, placed, 2 * radius(s) * NEARBY_REACH);
      tuck(s, spot.u, spot.clear);
    };
    const tryGap = s => {
      const was = prev.get(s.id);
      if (spots.has(s.id) || spots.size >= target || !flowerSpots.length || (was && !was.inGap)) return;
      const gap = widestGap(placed, rim);
      if (gap.clear > radius(s) * GAP_MIN) tuck(s, gap.u, gap.clear);
    };
    fillers.forEach(tryKept);
    fillers.forEach(tryGap);
    return spots;
  }

  /* the middle of the widest stretch between the azimuths taken (degrees) */
  function widestStretch(taken) {
    const sorted = [...taken].sort((x, y) => x - y);
    const widest = sorted.reduce((best, x, i) => {
      const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360;
      return next - x > best.span ? { at: x, span: next - x } : best;
    }, { at: 0, span: -1 });
    return (widest.at + widest.span / 2) % 360;
  }

  /* the collar: sprigs evenly round the rim; after an edit (prev) the ones there stay (lower only as far as the rim came
     down to them) and a new one takes the middle of the widest stretch between them */
  function collarGreenery(collar, tilt, rim, prev) {
    const kept = s => prev.has(s.id) && !prev.get(s.id).inGap;
    if (!collar.some(kept)) return collar.map((s, i) => [s.id, fromAngles((i + .5) * 360 / collar.length + COLLAR_TURN, tilt)]);
    const taken = collar.filter(kept).map(s => prev.get(s.id).az);
    return collar.map(s => {
      if (!kept(s)) { const az = widestStretch(taken); taken.push(az); return [s.id, fromAngles(az, tilt)]; }
      const was = prev.get(s.id);
      return [s.id, fromAngles(was.az, Math.min(COLLAR_TILT_MAX, Math.max(was.tilt, rim + DOME_PACK_COLLAR_MIN)))];
    });
  }

  function placeGreenery(fillers, flowerSpots, rim, radius, prev) {
    const spots = gapGreenery(fillers, flowerSpots, rim, radius, prev);
    const tilt = Math.min(COLLAR_TILT_MAX, (flowerSpots.length ? rim : COLLAR_TILT_ALONE) + DOME_PACK_COLLAR_EXTRA);
    collarGreenery(fillers.filter(s => !spots.has(s.id)), tilt, rim, prev).forEach(([id, u]) => spots.set(id, u));
    return spots;
  }

  /**
   * @param {Array<{id: number, kind: string, az?: number, tilt?: number}>} stems
   * @param {object} kinds the catalogue's kinds
   * @param {{headSize?: (kind: object) => number, scaleOf?: (stem: object) => number, fixed?: Set<number>, from?: object[],
   *   shift?: number}} [opts] headSize: a head's width (js/dome.js domeHeadSize with pow 1, the default); scaleOf: a stem's
   *   own size factor (1, the default), every size the packing uses is headSize × scaleOf; fixed: ids that stay where they are; from: the stems
   *   as they were before a stem was added or removed (the packing goes on from there, no spiral); shift: a fresh dome
   *   only — the mixed order of the flowers is turned round by this many places before it is laid on the spiral, so
   *   another kind takes the centre and the rings (0, the default: as mixed)
   * @returns {{R: number, stems: object[]}} the stems in their order with new az, tilt (0.1°)
   */
  function domePack(stems, kinds, opts = {}) {
    const headSize = opts.headSize || (k => defaultHeadSize(k, 1));
    const fixed = opts.fixed || new Set();
    const scaleOf = opts.scaleOf || (() => 1);
    const sizeOf = s => headSize(kinds[s.kind]) * scaleOf(s);
    const isFiller = s => Boolean(kinds[s.kind].filler);
    const fresh = !opts.from;   // after an edit nobody trades places: the heads stay where the customer saw them
    const flowers = turnedBy(interleaveKinds(stems.filter(s => !isFiller(s))), fresh ? opts.shift : 0);
    const R = radiusOf(flowers.map(sizeOf));
    const prev = previousGreenery(opts.from, kinds), radius = s => sizeOf(s) / 2 / R;
    const cap = fresh ? DOME_PACK_CAP : capUnderCollar(prev);
    const body = s => ({ s, a: sizeOf(s) / 2 / R, k: headSize(kinds[s.kind]) / 2 / R, m: sizeOf(s) ** 2, fixed: fixed.has(s.id), cap });
    const sprigs = stems.filter(s => prev.has(s.id) && prev.get(s.id).inGap).map(s => ({ u: prev.get(s.id).u, a: radius(s) }));
    const packedRaw = packFlowers(startBodies(flowers, body, opts, sprigs), fresh ? DOME_PACK_ROUNDS : 0, fresh);
    /* centring may tip a rim head past the cap, where it is held back onto others: the relax rounds part them again */
    const packed = packedRaw.some(p => p.fixed) ? packedRaw : packFlowers(centred(packedRaw, fresh ? 0 : CENTRE_SLACK), 0, fresh);
    const rim = Math.max(0, ...packed.map(p => tiltOf(p.u)));
    const spots = new Map(packed.map(p => [p.s.id, p.u]));
    const fillers = stems.filter(s => isFiller(s) && !fixed.has(s.id));
    placeGreenery(fillers, packed.map(p => ({ u: p.u, a: p.a })), rim, radius, prev)
      .forEach((u, id) => spots.set(id, u));
    return { R, stems: stems.map(s => (spots.has(s.id) ? withAngles(s, spots.get(s.id)) : s)) };
  }

  /* the list turned round by shift places (cyclic, any integer) */
  function turnedBy(list, shift) {
    const k = list.length ? ((Math.round(shift || 0) % list.length) + list.length) % list.length : 0;
    return k ? [...list.slice(k), ...list.slice(0, k)] : list;
  }

  function withAngles(s, u) {
    const tilt = round1(tiltOf(u)), az = tilt ? round1(azOf(u)) % 360 : 0;
    return { ...s, az, tilt };
  }

  /**
   * What the stage draws: where each head is and which way it faces. Flowers (and sprigs in the gaps) sit
   * R + SINK × (biggest − size) out, so their tops are flush; the collar's sprigs (a tilt ≥ COLLAR_MIN past the
   * outermost flower) stand at COLLAR_R × R; a flower faces along its stem's lean × LIFT.
   * @param {Array<{id: number, kind: string, az: number, tilt: number}>} stems @param {object} kinds
   * @param {number} R the dome's radius (domePack) @param {(kind: object) => number} headSize
   * @param {(stem: object) => number} [scaleOf] a stem's own size factor, as given to domePack (1, the default)
   * @returns {Array<{id, kind, head: {x, y, z}, dir: {x, y, z}, size: number, filler: boolean}>}
   */
  function domePackHeads(stems, kinds, R, headSize, scaleOf = () => 1) {
    const flowers = stems.filter(s => !kinds[s.kind].filler);
    const rim = Math.max(0, ...flowers.map(s => s.tilt));
    const biggest = Math.max(0, ...flowers.map(s => headSize(kinds[s.kind]) * scaleOf(s)));
    return stems.map(s => {
      const filler = Boolean(kinds[s.kind].filler), size = headSize(kinds[s.kind]) * scaleOf(s);
      const collar = filler && s.tilt >= rim + DOME_PACK_COLLAR_MIN;
      const dist = collar ? DOME_PACK_COLLAR_R * R : R + DOME_PACK_SINK * (biggest - size);
      const u = fromAngles(s.az, s.tilt);
      return { id: s.id, kind: s.kind, head: v(u.x * dist, u.y * dist, u.z * dist),
        dir: fromAngles(s.az, s.tilt * (filler ? 1 : DOME_PACK_LIFT)), size, filler };
    });
  }

  /* the dome's radius domePack gives these stems, without packing them (what the stage draws a bouquet with) */
  function domePackRadius(stems, kinds, headSize = k => defaultHeadSize(k, 1), scaleOf = () => 1) {
    return radiusOf(stems.filter(s => !kinds[s.kind].filler).map(s => headSize(kinds[s.kind]) * scaleOf(s)));
  }

  root.domePack = domePack;
  root.domePackHeads = domePackHeads;
  root.domePackRadius = domePackRadius;
  if (inNode) {
    module.exports = { domePack, domePackHeads, domePackRadius, DOME_PACK_CAP, DOME_PACK_FILL, DOME_PACK_PEN, DOME_PACK_SINK, DOME_PACK_LIFT,
      DOME_PACK_GRAVITY, DOME_PACK_ROUNDS, DOME_PACK_RELAX, DOME_PACK_COLLAR_EXTRA, DOME_PACK_IN_GAPS, DOME_PACK_COLLAR_MIN,
      DOME_PACK_COLLAR_R, DOME_PACK_R_MIN };
  }
})(typeof window !== 'undefined' ? window : globalThis);
