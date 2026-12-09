/* SPIKE (branch spike/spiral-skeleton, now the page's default): the florist's spiral skeleton, off with ?spiral=0.
   Every stem is a straight line through one binding point (the tie); a head looks along its stem, softened toward up
   (LEAN); the heads lie on a dome; greenery in the gaps peeks just over the flowers, the collar lies out over the
   paper's edge; below the tie the stems carry on straight (the hourglass). Not tested, not for main. */

(function (root) {
  const q = new URLSearchParams(root.location ? root.location.search : '');
  /* on by default in the page (the owner 2026-12-06: the round paper and the ring layout everywhere); ?spiral=0 shows the
     old layout. Off in Node, where there is no page: the tests of the app's own layout run without it */
  const on = root.location ? q.get('spiral') !== '0' : false;
  const num = (k, d) => (q.has(k) && Number.isFinite(+q.get(k)) ? +q.get(k) : d);
  /* what shows in the gaps between the heads, four looks side by side (?look=1..4; a knob in the address wins):
     1 sepals under each bloom and leaves on the stems, no bed; 2 a bed painted with small leaves; 3 no bed, only the
     shade deepening down the stems and the paper's inside; 4 bigger blooms, so the gaps close */
  const LOOKS = { 1: { bed: 0, leaves: 1 }, 2: { bed: 1, bedTex: 1 }, 3: { bed: 0 }, 4: { bed: 0, grow: 1.25 } };
  const look = LOOKS[q.get('look')] || {};
  const lk = (k, d) => (k in look ? look[k] : d);
  const P = {
    on,
    tie: num('tie', -.45),      // × R: the binding point's height (the app's tie: -.85)
    lean: num('lean', .8),      // a head's tilt = this × its stem's tilt
    normal: num('normal', .7),  // and this far turned from there onto the dome's normal (florists: a head looks out of the dome)
    dome: num('dome', 1),       // × the florists' dome for this many flowers (domeOf: flat at 9, a half ball at 101)
    peek: num('peek', .12),     // × a mean flower: how far gap greenery rises over the flowers' tops
    collar: num('collar', 62),  // degrees the collar's sprigs lean out
    twist: num('twist', 1),     // 1: each head turned round its own axis; 0: all the same way
    tol: num('tol', .01),       // × the smaller head: how deep one bloom's petals may press into its neighbour's
    sepal: num('sepal', .6),    // the bottom share of a head (sepals, the cup) that gives way under a neighbour's bloom
    bed: num('bed', lk('bed', 0)),         // 1: a bed closing the hollow under the blooms (look 2); off: sepals and leaves show in the gaps
    phyl: num('phyl', 1),       // 1: the flowers seeded on a sunflower spiral (golden angle), near-hexagonal, before the hand closes
    dens: num('dens', .87),     // contact: × the two blooms' outlines toward each other (1: the edges just meet; under: pressed)
    round: num('round', 1),     // the paper pulled this far toward a round outline and an even edge (.4 left a bump over each rim head, the owner 2026-12-06)
    air: num('air', .015),      // × R: room between paper and heads (the app's .05)
    tail: num('tail', .5),      // stems below the tie at most this × the height above it (florists: 1:2)
    stem: num('stem', 0),       // cm: a rose's length, cut to cut; the tail is what is left past the tie. 0: the shortest standard rose that leaves a grip
    jit: num('jit', 0),         // degrees: a flat-standing head (the dome's middle) leans this far its own way, so neighbours shingle
    stag: num('stag', 0),       // × a head: a flat-standing head sits up to this much lower, so its neighbours' petals overhang it
    grow: num('grow', lk('grow', 1.15)),
    leaves: num('leaves', lk('leaves', 1)),   // 1: sepals under each bloom, two leaves on its stem (look 1, the one chosen)
    bedTex: num('bedTex', lk('bedTex', 0)),   // 1: the bed painted with small leaves, not one colour (look 2)
    look: +q.get('look') || 0,       // the blooms drawn this much bigger than they were packed: petals reach into the gaps, as pressed roses do
  };
  root.SPIRAL_SPIKE = P;
  /* the stems' foot (js/stage-size.js): a rose is P.stem cm long; past the tie on the longest run (the rim head's) what is
     left is the tail. A small bouquet's stems are cut to the florists' 1:2; never shorter than a hand's grip */
  const TAIL_MIN_CM = 8, GRIP_CM = 12;
  const STEM_LENGTHS_CM = [40, 50, 60, 70, 80, 90, 100];   // the lengths roses are sold in
  function spiralSpikeFootY(heads, tieY, topY, cmPerUnit, kinds = {}) {
    const flowers = heads.filter(h => !h.filler), list = flowers.length ? flowers : heads;
    const run = Math.max(...list.map(h => Math.hypot(h.head.x, h.head.y - tieY, h.head.z))) * cmPerUnit;
    const cut = P.tail * (topY - tieY) * cmPerUnit;
    /* left to itself: roses come in sold lengths, the shortest that leaves a grip past the tie (or the florists' cut, if
       shorter); another kind is as long as the catalogue says (cm.height), and the shortest stem in the bunch rules */
    const rose = STEM_LENGTHS_CM.find(l => l - run >= Math.min(GRIP_CM, cut)) || STEM_LENGTHS_CM[STEM_LENGTHS_CM.length - 1];
    const lengths = list.map(h => (/^rose_/.test(h.kind) ? rose : kinds[h.kind]?.cm?.height ?? rose));
    const stem = P.stem || Math.min(...lengths);
    const cm = Math.max(TAIL_MIN_CM, Math.min(cut, stem - run));
    return tieY - cm / cmPerUnit;
  }
  if (on) Object.assign(root, { SPIRAL_SPIKE_TIE: P.tie, SPIRAL_SPIKE_ROUND: P.round, SPIRAL_SPIKE_FOOT: spiralSpikeFootY, SPIRAL_SPIKE_AIR: P.air });

  const v = (x, y, z) => ({ x, y, z });
  /* what the spike learnt from photos of roses (the cone, the sepals and leaves, sold lengths) holds for roses only */
  const isRose = kind => /^rose_/.test(kind);
  const unit = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return v(a.x / l, a.y / l, a.z / l); };

  /* each kind's own look (docs/research/2026-12-06-flower-kinds.md), as multipliers on what was tuned on a 7 cm rose:
     dome depth, contact distance, height scatter (× head), the head's lean along its stem and its turn onto the dome's
     normal, a sway of its own (degrees) and the paper's edge over the heads (× head). small: up to SMALL_N flowers, big:
     from BIG_N on, read between on log n. A kind not listed is a rose. The owner approved the table 2026-12-06 */
  const SMALL_N = 25, BIG_N = 51;
  /* huge (a kind's own, optional): from HUGE_N on, read between big and huge on log n */
  const HUGE_N = 101;
  /* rise: the share of the height scatter that lifts a head (the rest sinks it); .5 keeps the dome's height, more lifts
     heads over it (tulips: a lifted rim head stood over the centre in a loose bunch of sunflowers, a bowl) */
  const ROSE_LOOK = { dome: 1, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 };
  /* dens 1 and no height scatter (jit 0) for every kind (the owner 2026-12-06: «все вплотную», petals touching and a
     little pressed, as the roses): the loose sunflower, camomile and tulip bunches and the looser peony and hydrangea
     balls were dropped; a head scattered lower pinned the snug paper's edge under the others' stems */
  const KIND_PROFILE = {
    /* 9–25: a loose bunch, cups at uneven heights standing straighter than a dome, their sides touching so the green
       shows between them; the photos sank them half a cup in a tall cone, but on the stage a higher edge hid the cups
       (the bowl again). The looser bunch is wider and the edge rises with its width (js/wrap-geom.js WRAP_GEOM_WAIST),
       so paper is lowered to keep the cups' tops out as far as the roses'; 51–101: a low dome like the roses', its top uneven */
    tulip: {
      small: { dome: .6, dens: 1, jit: 0, lean: .5, normal: .4, sway: 7, paper: -.3, rise: .7 },
      big: { dome: 1, dens: 1, jit: 0, lean: 1, normal: 1, sway: 3, paper: 0, rise: .7 },
    },
    /* a strong dome, at 15–25 near a half ball (the rose's dome ×1.6 read as flat on the stage), balls touching; the
       paper's edge at the rim peonies' equator */
    peony: {
      small: { dome: 2.6, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 },
      big: { dome: 2.2, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 },
      /* a big bunch a low lens as the roses': the strong dome kept up to 201 stems stood a steep pyramid (140 peonies and
         61 hydrangeas, the owner 2026-12-07: «букет становится как пирамида») */
      huge: { dome: 1, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 },
    },
    /* 1–3 balls side by side at one height, 5–7 a flat cap */
    hydrangea: {
      small: { dome: .5, dens: 1, jit: 0, lean: .6, normal: .6, sway: 0, paper: .1, rise: .5 },
      big: { dome: .6, dens: 1, jit: 0, lean: .8, normal: .8, sway: 0, paper: 0, rise: .5 },
    },
    /* a loose bunch, discs a third of a disc apart at uneven heights, looking forward and up. The photos keep the edge half a
       disc under them, but on the stage an edge that low read as an empty cone, and from the top view (the camera not
       straight down) the discs slid off the paper: the edge as close under them as the roses' */
    sunflower: {
      small: { dome: .8, dens: 1, jit: 0, lean: .5, normal: .5, sway: 6, paper: .05, rise: .5 },
      big: { dome: .9, dens: 1, jit: 0, lean: .8, normal: .8, sway: 3, paper: .05, rise: .5 },
    },
    /* camomile: a loose cloud of small heads over the edge */
    daisy: {
      small: { dome: .8, dens: 1, jit: 0, lean: .6, normal: .6, sway: 6, paper: .05, rise: .5 },
      big: { dome: .9, dens: 1, jit: 0, lean: .8, normal: .8, sway: 4, paper: .05, rise: .5 },
    },
    /* single-headed: as the roses, the dome a little fuller */
    chrysanthemum: {
      small: { dome: 1.1, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 },
      big: { dome: 1.1, dens: 1, jit: 0, lean: 1, normal: 1, sway: 0, paper: 0, rise: .5 },
    },
  };
  /* hydrangea and chrysanthemum share a catalogue type with peony and daisy, but are bunched their own way */
  const OWN_TYPE = { hydrangea: 'hydrangea', chrysanthemum: 'chrysanthemum' };
  const typeOf = h => { const k = String(h.kind || '').split('_')[0]; return OWN_TYPE[k] || h.type || k; };
  /* the share of a head's size its bloom fills from above, against a rose's: the snug paper (js/wrap-geom.js) is fitted
     to these circles, and fitted to the full size it stood clear of the smaller blooms (hydrangea balls, chrysanthemums).
     The bloom's reach is the model's widest point above its sepals (HEAD_SHAPES), over the rose's; a sunflower's model
     carries a ring of its own leaves round the disc, so its share is measured on the stage's top view */
  const PETAL_SHARE = { sunflower: .75, hydrangea: .74, chrysanthemum: .76, peony: .86, daisy: .87, tulip: .87 };
  root.SPIRAL_SPIKE_PETAL = h => PETAL_SHARE[typeOf(h)] || 1;
  /* kinds whose model carries a ring of its own leaves round the bloom (under the hydrangea's ball, round the sunflower's
     disc): the snug paper holds only their petals' circle and lets that ring hang over the edge (js/wrap-geom.js) */
  const PACK_SHARE = { sunflower: .95, hydrangea: .74 };
  root.SPIRAL_SPIKE_LEAF_RING = h => typeOf(h) in PACK_SHARE;
  /* how much of a head's model reach is its bloom, for packing: such a ring lies under the neighbours' petals, so the
     heads stand bloom to bloom (the owner 2026-12-06: «все вплотную»); packed by the ring, 15 sunflowers stood with
     paper showing between the discs. A sunflower's petals reach past its paper share (.75): packed by that, a disc hid
     under its neighbours' petals */
  const packShare = h => PACK_SHARE[typeOf(h)] || 1;
  /* where the snug paper's edge takes a kind's bloom to start (its model's bottom share, along its axis): a rose's bottom
     .6 is its cup and the sepals hanging from it, but a peony's is the lower half of the ball itself, widest just there:
     an edge over it had to hold the ball's belly under it and stood a third of a head clear of the blooms. The edge at
     the ball's bottom: the peony wholly over the paper, hugged from below (the owner 2026-12-06) */
  const BLOOM_BASE = { peony: .35 };
  root.SPIRAL_SPIKE_BLOOM_BASE = h => BLOOM_BASE[typeOf(h)] ?? P.sepal;
  const smallOf = n => (n <= SMALL_N ? 1 : n >= BIG_N ? 0 : Math.log(BIG_N / n) / Math.log(BIG_N / SMALL_N));
  /* a head's look for a bouquet of n flowers */
  const hugeOf = n => (n <= BIG_N ? 0 : n >= HUGE_N ? 1 : Math.log(n / BIG_N) / Math.log(HUGE_N / BIG_N));
  function lookOf(h, n) {
    const prof = KIND_PROFILE[typeOf(h)];
    if (!prof) return ROSE_LOOK;
    const s = smallOf(n), u = prof.huge ? hugeOf(n) : 0, huge = prof.huge || prof.big;
    return Object.fromEntries(Object.keys(ROSE_LOOK).map(k => [k, prof.big[k] + (prof.small[k] - prof.big[k]) * s + (huge[k] - prof.big[k]) * u]));
  }
  /* the bouquet's look: its flowers' looks averaged (a mixed bunch is as much of each kind as it holds) */
  function bunchLook(flowers) {
    const n = flowers.length;
    if (!n) return ROSE_LOOK;
    const looks = flowers.map(h => lookOf(h, n));
    return Object.fromEntries(Object.keys(ROSE_LOOK).map(k => [k, looks.reduce((t, l) => t + l[k], 0) / n]));
  }

  /* how far a head's drawn points reach over its centre, standing upright (HEAD_SHAPES) */
  function topAbove(h) {
    if (typeof HEAD_SHAPES === 'undefined' || !HEAD_SHAPES[h.kind]) return h.size / 2;
    const pts = headShapePoints({ ...h, head: v(0, 0, 0), dir: v(0, 1, 0), twist: 0 }, HEAD_SHAPES[h.kind]);
    return Math.max(...pts.map(p => p.y));
  }

  const WIDEN = () => (typeof STAGE_SIZE_WIDEN !== 'undefined' ? STAGE_SIZE_WIDEN : 1.15);
  const GATHER = .012, ROUNDS = 360, RELAX = 80;

  /* a kind's outline round its own axis: the farthest model point in each of BINS sectors (± one sector, so a petal
     between two samples is not missed), in model units; drawn ×(size / width × widen) */
  const BINS = 48, profiles = new Map();
  /* where a kind's bloom starts: model y over which its points are petals, under it sepals and cup */
  const bloomFloors = new Map();
  function bloomFloor(kind) {
    if (bloomFloors.has(kind)) return bloomFloors.get(kind);
    const s = HEAD_SHAPES[kind];
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < s.points.length; i += 3) { y0 = Math.min(y0, s.points[i]); y1 = Math.max(y1, s.points[i]); }
    const f = y0 + (y1 - y0) * P.sepal;
    bloomFloors.set(kind, f);
    return f;
  }
  function profileOf(kind) {
    if (profiles.has(kind)) return profiles.get(kind);
    const s = typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[kind];
    let prof = null;
    if (s) {
      const raw = new Array(BINS).fill(0);
      const floor = bloomFloor(kind);
      for (let i = 0; i < s.points.length; i += 3) {
        if (s.points[i + 1] < floor) continue;
        const x = s.points[i], z = s.points[i + 2], b = ((Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
        raw[b] = Math.max(raw[b], Math.hypot(x, z));
      }
      prof = { width: s.width, r: raw.map((_, b) => Math.max(raw[(b + BINS - 1) % BINS], raw[b], raw[(b + 1) % BINS])) };
    }
    profiles.set(kind, prof);
    return prof;
  }
  const twistOf = h => (P.twist && typeof headPoseTwist === 'function' ? headPoseTwist(h.id) : 0);
  /* how far a head's drawn edge reaches toward world angle a (plan): its outline at its own angle a + twist */
  function reachOf(p, a) {
    const prof = profileOf(p.h.kind);
    if (!prof || p.h.filler) return p.h.size * WIDEN() / 2 * (p.h.filler ? .45 : 1);
    const phi = a + p.twist, b = ((Math.floor((phi / (2 * Math.PI) + 1000) * BINS) % BINS) + BINS) % BINS;
    return prof.r[b] * p.h.size / prof.width * WIDEN() * packShare(p.h);
  }
  /* reachOf with a point's kind looked up once (the pair loop asks it ~10⁵ times a layout): the same sums, in the same
     order, so the layout comes out bit for bit the same */
  function reacher(p) {
    const prof = profileOf(p.h.kind);
    if (!prof || p.h.filler) { const r = reachOf(p, 0); return () => r; }
    const { r } = prof, size = p.h.size, width = prof.width, widen = WIDEN(), share = packShare(p.h), twist = p.twist;
    return a => {
      const b = ((Math.floor(((a + twist) / (2 * Math.PI) + 1000) * BINS) % BINS) + BINS) % BINS;
      return r[b] * size / width * widen * share;
    };
  }

  /* the dome's depth: a small bouquet a gentle cap, a big one nearly half a ball (the florists' 51-rose domes) */
  /* the dome's depth (rim drop ÷ rim radius) by the number of flowers, from side photos of 9…201-rose bouquets
     (docs/research/2026-12-06-rose-bouquets-by-count.md): nearly flat at 9, a low cap growing slowly with the count; even
     201 roses are a wide shallow lens, its height about a quarter of its width (height ÷ width = depth ÷ 2); read between
     on log n */
  const DOME_BY_COUNT = [[1, .05], [9, .1], [19, .16], [35, .24], [51, .3], [101, .42], [201, .5]];
  const byCount = (table, n) => {
    if (n <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) if (n <= table[i][0]) {
      const [n0, v0] = table[i - 1], [n1, v1] = table[i], t = Math.log(n / n0) / Math.log(n1 / n0);
      return v0 + (v1 - v0) * t;
    }
    return table[table.length - 1][1];
  };
  const domeOf = n => byCount(DOME_BY_COUNT, n) * P.dome;
  /* the paper by the number of flowers, in mean heads: the photos (docs/research/2026-12-06-rose-bouquets-by-count.md)
     stood a few roses deep in a tall cone with room round them, a big dome on a low collar that hugs it. On the stage the
     tall cone read as a bowl hiding the flowers (tools/spiral-checks/stand.html, the ready bouquets), roses or not, so
     every bouquet takes the collar. lift: the edge over its usual height; air: room at the side */
  const PAPER_LIFT_BY_COUNT = [[51, 0], [101, .05], [201, 0]];
  const PAPER_AIR_BY_COUNT = [[51, .03], [101, 0], [201, 0]];   // .12 left the small bouquets loose in their paper (the owner 2026-12-06: as tight as it goes)
  function spiralSpikePaper(flowers) {
    const n = flowers.length, mean = n ? flowers.reduce((t, h) => t + h.size, 0) / n : 0;
    return { lift: (byCount(PAPER_LIFT_BY_COUNT, n) + bunchLook(flowers).paper) * mean, air: byCount(PAPER_AIR_BY_COUNT, n) * mean };
  }

  /* the florist's hand closing the bunch: every head drawn toward the axis, then pushed off its neighbours until their
     real outlines (profileOf, turned by the head's twist) just touch, times DENS, measured in 3D on the dome. Gap sprigs
     take part, small, so they stay between the flowers */
  /* the sunflower spiral: the k-th flower (inner first, as the pack had them) at radius c·√(k + ½), turned k golden angles,
     c so one flower's share of the plan is a hexagon cell of the mean contact distance; gap sprigs keep their place, scaled */
  const GOLDEN = Math.PI * (3 - Math.sqrt(5)), MIXED_SIZES = 1.3;
  function seedSpiral(flowers, sprigs) {
    if (flowers.length < 3) return;
    const meanReach = flowers.reduce((t, p) => t + p.h.size * WIDEN() / 2 * packShare(p.h), 0) / flowers.length;
    const d = 2 * meanReach * P.dens * bunchLook(flowers.map(p => p.h)).dens, c = d * Math.sqrt(Math.sqrt(3) / (2 * Math.PI));
    const r0 = Math.max(1e-6, ...flowers.map(p => Math.hypot(p.x, p.z)));
    const r1 = c * Math.sqrt(flowers.length);
    /* each slot, inner first, takes the flower whose packed place (scaled to the spiral's size) is nearest it: the pack
       mixed the kinds round the axis, and a flower keeps its side (by radius order alone a kind could end up on one side) */
    const slots = roundPlan(flowers.length, d);
    /* a bouquet of big and small flowers (sunflowers with daisies, peonies with roses): the big ones take the middle and
       the small ones ring them, as florists set the focal flowers; laid by place alone, the big ones on the rim set a
       wide circle that the small ones left half empty */
    const sizes = flowers.map(p => p.h.size), mixed = Math.max(...sizes) > MIXED_SIZES * Math.min(...sizes);
    if (flowers.some(p => PLACED.includes(p.h.place))) {
      placeByTemplate(flowers, slots, mixed);
      sprigs.forEach(p => { p.x *= r1 / r0; p.z *= r1 / r0; });
      return;
    }
    if (Math.max(...sizes) > MIXED_PLAN_SIZES * Math.min(...sizes)) {
      mixedPlan(flowers, P.dens * bunchLook(flowers.map(p => p.h)).dens);
      sprigs.forEach(p => { p.x *= r1 / r0; p.z *= r1 / r0; });
      return;
    }
    if (mixed) {
      seatByRings([...flowers].sort((a, b) => b.h.size - a.h.size), slots);
      sprigs.forEach(p => { p.x *= r1 / r0; p.z *= r1 / r0; });
      return;
    }
    const was = flowers.map(p => ({ p, x: p.x * r1 / r0, z: p.z * r1 / r0 }));
    slots.forEach(slot => {
      let best = 0;
      for (let i = 1; i < was.length; i++) {
        if (Math.hypot(was[i].x - slot.x, was[i].z - slot.z) < Math.hypot(was[best].x - slot.x, was[best].z - slot.z)) best = i;
      }
      const [{ p }] = was.splice(best, 1);
      p.x = slot.x; p.z = slot.z;
    });
    sprigs.forEach(p => { p.x *= r1 / r0; p.z *= r1 / r0; });
  }
  /* a mixed bouquet's plan: the big heads round the middle at their own spacing, the small ones in rings round them at
     theirs. On one plan at the mean spacing three sunflowers in the middle of six daisies stood on each other, the hand's
     push then threw two of them to the rim, and the daisies sank under their petals (Солнечный) */
  const reachOfHead = h => h.size * WIDEN() / 2 * packShare(h);
  /* sizes this far apart get their own plan (on the stage a sunflower is three daisies); nearer (a peony is 1.8 roses)
     the one plan sorted by size stays rounder: round a pair of peonies the roses made an oval half a head wider */
  const MIXED_PLAN_SIZES = 2.2;
  /* the customer's places for the kinds (js/bouquet.js BOUQUET_PLACES, the chips under a selected bud): the flowers are
     ranked middle to rim and seated ring by ring (seatByRings), so a shuffle still turns them round their rings.
     side: the kind takes the slots nearest the side it was packed toward, a wedge from the middle to the rim; of the rest,
     centre the first ranks, edge the last, ring a block about RING_AT of the way out, mix spread evenly through what is
     left, and the kinds with no place fill the gaps in the bouquet's own order (by size when sizes differ, else by how far
     out they were packed). The big-and-small plan (mixedPlan) gives way to these: the customer's word wins */
  const PLACED = ['centre', 'ring', 'edge', 'mix', 'side'], RING_AT = .5;
  function placeByTemplate(flowers, slots, bySize) {
    const ownOrder = list => [...list].sort(bySize ? (a, b) => b.h.size - a.h.size : (a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const of = zone => ownOrder(flowers.filter(p => p.h.place === zone));
    const angle = q => Math.atan2(q.z, q.x);
    let free = slots.map((_, i) => i);
    const side = of('side');
    if (side.length) {
      const c = side.reduce((t, p) => ({ x: t.x + p.x, z: t.z + p.z }), { x: 0, z: 0 }), toward = Math.atan2(c.z, c.x);
      const wedge = [...free].sort((i, j) => turnApart(angle(slots[i]), toward) - turnApart(angle(slots[j]), toward)
        || Math.hypot(slots[i].x, slots[i].z) - Math.hypot(slots[j].x, slots[j].z)).slice(0, side.length);
      seatByRings(side, wedge.sort((i, j) => i - j).map(i => ({ ...slots[i], ring: 0 })));
      free = free.filter(i => !wedge.includes(i));
    }
    const m = free.length, ranks = new Array(m).fill(null);
    const put = (p, at) => { ranks[at] = p; };
    of('centre').forEach((p, k) => put(p, k));
    const edge = of('edge');
    edge.forEach((p, k) => put(p, m - edge.length + k));
    const ring = of('ring'), centreN = of('centre').length;
    const ringAt = Math.max(centreN, Math.min(m - edge.length - ring.length, Math.round(RING_AT * m - ring.length / 2)));
    ring.forEach((p, k) => put(p, ringAt + k));
    const open = () => ranks.map((p, k) => (p ? -1 : k)).filter(k => k >= 0);
    const mix = of('mix'), gaps = open();
    mix.forEach((p, k) => put(p, gaps[Math.floor((k + .5) * gaps.length / mix.length)]));
    const rest = ownOrder(flowers.filter(p => !PLACED.includes(p.h.place)));
    open().forEach((at, k) => put(rest[k], at));
    seatByRings(ranks, free.map(i => slots[i]));
  }
  function mixedPlan(flowers, dens) {
    const sizes = flowers.map(p => p.h.size), cut = (Math.max(...sizes) + Math.min(...sizes)) / 2;
    const big = flowers.filter(p => p.h.size >= cut).sort((a, b) => b.h.size - a.h.size);
    const small = flowers.filter(p => p.h.size < cut).sort((a, b) => b.h.size - a.h.size);
    const meanOf = list => list.reduce((t, p) => t + reachOfHead(p.h), 0) / list.length;
    const bigReach = meanOf(big), slots = roundPlan(big.length, 2 * bigReach * dens);
    seatByRings(big, slots);
    if (!small.length) return;
    /* the small ones' rings: the first against the big ones, each small head as near the axis along its own direction as
       clears every big one (round a pair of peonies that is an oval, not a circle round the pair's widest); each next ring
       HEX_STEP spacings further out, each as full as it holds, the last spread evenly all round */
    const smallReach = meanOf(small), d = 2 * smallReach * dens, clear = (bigReach + smallReach) * dens;
    const against = t => {
      const ux = Math.cos(t), uz = Math.sin(t);
      return slots.reduce((m, q) => {
        const along = q.x * ux + q.z * uz, off2 = q.x * q.x + q.z * q.z - along * along;
        return off2 >= clear * clear ? m : Math.max(m, along + Math.sqrt(clear * clear - off2));
      }, 0);
    };
    const mean = [...Array(TURN_SAMPLES)].reduce((t, _, j) => t + against(j * 2 * Math.PI / TURN_SAMPLES), 0) / TURN_SAMPLES;
    let left = small.length, ring = 0;
    const smallSlots = [];
    while (left > 0) {
      const out = ring * HEX_STEP * d, k = Math.min(left, Math.max(1, Math.floor(2 * Math.PI * (mean + out) / d)));
      for (let j = 0; j < k; j++) {
        const t = ring * GOLDEN + j * 2 * Math.PI / k, r = against(t) + out;
        smallSlots.push({ x: r * Math.cos(t), z: r * Math.sin(t), ring });
      }
      left -= k; ring++;
    }
    seatByRings(small, smallSlots);
  }
  const TURN_SAMPLES = 36;
  /* the plan of n heads d apart, round from above (the owner 2026-12-06: the paper is always a circle, only its size
     changes, so the heads must fill a circle): rings round the axis, as a florist turns the bunch. The middle is one
     head or a small ring of 2–5; each next ring stands HEX_STEP·d further out and holds as many as fit round it; the
     last one's heads are spread evenly all round, never bunched on one side. Of the middles, the one with the smallest
     outer ring wins, then the fullest outer ring. Inner first, like the sunflower spiral it replaces */
  const HEX_STEP = Math.sqrt(3) / 2, PART_STEP = .5, MIDDLES = [1, 2, 3, 4, 5];
  function ringsOf(n, d, middle) {
    const rings = [{ r: middle === 1 ? 0 : d / (2 * Math.sin(Math.PI / middle)), cap: middle }];
    let left = n - middle;
    while (left > 0) {
      const r = rings[rings.length - 1].r + (rings.length === 1 && middle === 1 ? 1 : HEX_STEP) * d;
      const cap = Math.max(1, Math.floor(2 * Math.PI * r / d));
      rings.push({ r, cap });
      left -= cap;
    }
    const counts = rings.map(g => g.cap);
    counts[counts.length - 1] += left;   // left ≤ 0: the outer ring holds what is left
    /* a part-filled outer ring stood with wide gaps between its heads: it comes in toward the last full ring, as far as
       its heads still fit round it (PART_STEP·d at least), and its heads sit in that ring's gaps (the relax opens them) */
    const last = rings.length - 1;
    if (last > 0 && counts[last] < rings[last].cap) {
      rings[last] = { ...rings[last], r: Math.max(rings[last - 1].r + PART_STEP * d, counts[last] * d / (2 * Math.PI), rings[last - 1].r + (last === 1 && middle === 1 ? 1 : 0) * d) };
    }
    return rings.map((g, i) => ({ ...g, k: counts[i] }));
  }
  function roundPlan(n, d) {
    const options = MIDDLES.filter(m => m <= n).map(m => ringsOf(n, d, m));
    const outer = rs => rs[rs.length - 1];
    const best = options.reduce((a, b) => {
      const ra = outer(a).r, rb = outer(b).r;
      if (Math.abs(ra - rb) > .05 * d) return rb < ra ? b : a;
      return outer(b).k / outer(b).cap > outer(a).k / outer(a).cap ? b : a;
    });
    /* each ring turned its own way (golden angle), so the heads of two rings never line up in spokes */
    return best.flatMap((g, i) => [...Array(g.k)].map((_, j) => {
      const t = i * GOLDEN + j * 2 * Math.PI / g.k;
      return { x: g.r * Math.cos(t), z: g.r * Math.sin(t), ring: i };
    }));
  }
  /* flowers ranked (biggest first) onto slots ranked (inner ring first): each ring takes the next of the ranked flowers,
     as many as it holds, and round the ring each slot takes the flower whose packed place lies nearest its direction.
     The pack turns with the seed (js/dome-pack.js shift), so «Перемешать» moves the flowers round their rings; by rank
     alone each stem's own size, which no seed changes, set its place and the button did nothing */
  const turnApart = (a, b) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
  function seatByRings(ranked, slots) {
    const az = new Map(ranked.map(p => [p, Math.atan2(p.z, p.x)]));
    let at = 0;
    while (at < slots.length && at < ranked.length) {
      let end = at;
      while (end < slots.length && slots[end].ring === slots[at].ring) end++;
      const left = ranked.slice(at, end);
      slots.slice(at, end).forEach(slot => {
        const t = Math.atan2(slot.z, slot.x);
        const best = left.reduce((b, p, i) => (turnApart(az.get(p), t) < turnApart(az.get(left[b]), t) ? i : b), 0);
        const [p] = left.splice(best, 1);
        p.x = slot.x; p.z = slot.z;
      });
      at = end;
    }
  }
  function gather(items, R, dome) {
    const pts = items.map(h => ({ h, x: h.head.x, z: h.head.z, twist: twistOf(h) }));
    const flowersOnly = pts.filter(p => !p.h.filler);
    /* each head's contact (× DENS): a kind's own, a sprig's the rose's */
    const densOf = pts.map(p => P.dens * (p.h.filler ? 1 : lookOf(p.h, flowersOnly.length).dens));
    if (P.phyl) seedSpiral(flowersOnly, pts.filter(p => p.h.filler));
    const pull = P.phyl ? 0 : ROUNDS;
    /* each head's widest reach: a pair farther apart than the two summed (× DENS) cannot touch, so it is skipped before
       the angle and the outlines are looked up (reachOf never exceeds it, so the result is the same) */
    const reachMax = pts.map(p => {
      const prof = profileOf(p.h.kind);
      if (!prof || p.h.filler) return reachOf(p, 0);
      return Math.max(...prof.r) * p.h.size / prof.width * WIDEN() * packShare(p.h);
    });
    const reach = pts.map(reacher), n = pts.length;
    for (let k = 0; k < pull + RELAX; k++) {
      const rim = Math.max(1, ...flowersOnly.map(p => Math.hypot(p.x, p.z)));
      if (k < pull) pts.forEach(p => { p.x *= 1 - GATHER; p.z *= 1 - GATHER; });
      for (let i = 0; i < n; i++) {
        const a = pts[i], densA = densOf[i], maxA = reachMax[i];
        for (let j = i + 1; j < n; j++) {
        const b = pts[j];
        const dens = (densA + densOf[j]) / 2;
        const dx = a.x - b.x, dz = a.z - b.z, far = (maxA + reachMax[j]) * dens;
        if (dx > far || -dx > far || dz > far || -dz > far) continue;
        const dy = (R - dome * (a.x * a.x + a.z * a.z) / rim) - (R - dome * (b.x * b.x + b.z * b.z) / rim);
        if (dy > far || -dy > far) continue;
        const ang = Math.atan2(dz, dx);   // from b toward a
        const d = Math.hypot(dx, dy, dz), need = (reach[i](ang + Math.PI) + reach[j](ang)) * dens;
        if (d >= need) continue;
        const plan = Math.hypot(dx, dz) || 1e-6, push = (need - d) / 2;
        const ux = plan > 1e-6 ? dx / plan : Math.cos(i + j), uz = plan > 1e-6 ? dz / plan : Math.sin(i + j);
        a.x += ux * push; a.z += uz * push; b.x -= ux * push; b.z -= uz * push;
        }
      }
    }
    /* the bunch round the tie: a few flowers on the sunflower spiral lean to one side, and the paper, centred on the tie,
       left an empty side there. Everything moves so the flowers' smallest enclosing circle is centred on the axis */
    const c = enclosingCentre(flowersOnly.map(p => p.x), flowersOnly.map(p => p.z), flowersOnly.map(p => reachMax[pts.indexOf(p)]));
    return new Map(pts.map(p => [p.h.id, { x: p.x - c.x, z: p.z - c.z }]));
  }
  /* the centre of the smallest circle round discs (x, z, r), near enough: step toward the farthest disc's edge by a
     shrinking share (Bădoiu–Clarkson); none: the axis */
  const CENTRE_ROUNDS = 300;
  function enclosingCentre(xs, zs, rs, only = null) {
    if (!xs.length) return { x: 0, z: 0 };
    let cx = xs.reduce((t, x) => t + x, 0) / xs.length, cz = zs.reduce((t, z) => t + z, 0) / zs.length;
    const look = only || xs.map((_, i) => i);
    for (let k = 1; k <= CENTRE_ROUNDS; k++) {
      let far = 0, fx = cx, fz = cz;
      for (const i of look) {
        const dx = xs[i] - cx, dz = zs[i] - cz, d = Math.hypot(dx, dz) || 1e-9, reach = d + rs[i];
        if (reach > far) { far = reach; fx = cx + dx / d * reach; fz = cz + dz / d * reach; }
      }
      cx += (fx - cx) / (k + 1); cz += (fz - cz) / (k + 1);
    }
    return { x: cx, z: cz };
  }
  /* the points on the outline round a set (indices, in their own order): from any centre the farthest point is one of
     them, so the centring rounds look at a few dozen points, not the thousands of every head's petals */
  function hullOf(xs, zs) {
    const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b] || zs[a] - zs[b]);
    const cross = (o, a, b) => (xs[a] - xs[o]) * (zs[b] - zs[o]) - (zs[a] - zs[o]) * (xs[b] - xs[o]);
    const half = list => list.reduce((h, i) => {
      while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], i) <= 0) h.pop();
      h.push(i);
      return h;
    }, []);
    return [...new Set([...half(order), ...half([...order].reverse())])].sort((a, b) => a - b);
  }

  /* a kind's solid, rough: per height band and angle sector of its own frame, the farthest model point (model units) */
  const BANDS = 6, solids = new Map();
  function solidOf(kind) {
    if (solids.has(kind)) return solids.get(kind);
    const s = HEAD_SHAPES[kind];
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 1; i < s.points.length; i += 3) { y0 = Math.min(y0, s.points[i]); y1 = Math.max(y1, s.points[i]); }
    const r = Array.from({ length: BANDS }, () => new Array(BINS).fill(0));
    const floor = bloomFloor(kind);
    /* a kind with a ring of its own leaves round the bloom: the solid is the bloom inside its petals' circle, so the ring
       slides under a neighbour's petals instead of pushing the heads apart (packShare) */
    const ringCap = packShare({ kind }) < 1 ? s.width / 2 * packShare({ kind }) / WIDEN() : Infinity;
    const inBloom = i => s.points[i * 3 + 1] >= floor && Math.hypot(s.points[i * 3], s.points[i * 3 + 2]) <= ringCap;
    for (let i = 0; i < s.points.length; i += 3) {
      const x = s.points[i], y = s.points[i + 1], z = s.points[i + 2];
      if (!inBloom(i / 3)) continue;
      const b = Math.min(BANDS - 1, Math.floor((y - y0) / (y1 - y0) * BANDS));
      const sec = ((Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
      r[b][sec] = Math.max(r[b][sec], Math.hypot(x, z));
    }
    /* the solid's reach (model units): a point farther from the axis, or off its height span, is outside it */
    const rMax = Math.max(0, ...r.map(band => Math.max(...band)));
    /* the bloom's own points (model point indices), so a head's sepals are skipped without a look */
    const bloom = [];
    for (let i = 0; i < s.points.length / 3; i++) if (inBloom(i)) bloom.push(i);
    const solid = { y0, y1, r, width: s.width, rMax, bloom, clusters: clustersOf(s, bloom) };
    solids.set(kind, solid);
    return solid;
  }
  /* the turn headShapePoints gives a head (+Y onto dir), as a quaternion */
  function turnFromUp(d) {
    const l = Math.hypot(d.x, d.y, d.z) || 1, x = d.x / l, y = d.y / l, z = d.z / l, r = y + 1;
    if (r < 1e-6) return { x: -1, y: 0, z: 0, w: 0 };
    const m = Math.hypot(z, x, r);
    return { x: z / m, y: 0, z: -x / m, w: r / m };
  }
  /* a kind's bloom points in lumps (a grid of CLUSTER_CELLS cells across the model's width), each with the ball round
     it (model units), and the ball round the whole bloom first: depthInto skips a bloom, or a lump, whose ball lies
     outside the other head's solid without placing or looking at its points */
  const CLUSTER_CELLS = 3;
  function ballOf(P, idx) {
    const mean = c => idx.reduce((t, i) => t + P[i * 3 + c], 0) / idx.length;
    const x = mean(0), y = mean(1), z = mean(2);
    return { x, y, z, r: Math.max(0, ...idx.map(i => Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z))) };
  }
  function clustersOf(shape, bloom) {
    const P = shape.points, cell = shape.width / CLUSTER_CELLS, cells = new Map();
    for (const i of bloom) {
      const key = [0, 1, 2].map(c => Math.floor(P[i * 3 + c] / cell)).join(',');
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
    const lumps = [...cells.values()].map(idx => ({ idx: Int32Array.from(idx), ...ballOf(P, idx) }));
    /* balls: the whole bloom's, then each lump's (x, y, z, r) */
    const balls = new Float64Array((lumps.length + 1) * 4);
    [ballOf(P, bloom), ...lumps].forEach((b, n) => balls.set([b.x, b.y, b.z, b.r], n * 4));
    return { lumps, balls };
  }
  /* a head as unCut sees it in one round, made once for all its pairs. As the one cutting in: its balls placed (centre,
     radius in scene units) and its points placed only when a lump is looked into (xyz by model point index, as
     headShapePoints gives them). As the one cut into: its solid's turn, scale and cull (depthInto). buf: last round's
     drawing of the same kind, its arrays reused */
  function drawnOf(h, buf) {
    const shape = HEAD_SHAPES[h.kind], solid = solidOf(h.kind), { lumps, balls } = solid.clusters, place = headShapePlacer(h, shape);
    const placedBalls = buf ? buf.balls : new Float64Array(balls.length);
    for (let n = 0; n < balls.length; n += 4) {
      place.at(balls[n], balls[n + 1], balls[n + 2], placedBalls, n);
      placedBalls[n + 3] = balls[n + 3] * place.scale;
    }
    const placed = buf ? buf.placed.fill(0) : new Uint8Array(lumps.length);
    const xyz = buf ? buf.xyz : new Float64Array(shape.points.length);
    /* as the one cut into */
    const k = h.size / solid.width * WIDEN(), floor = bloomFloor(h.kind);
    const q0 = turnFromUp(h.dir), q = { x: -q0.x, y: -q0.y, z: -q0.z, w: q0.w };
    const c = Math.cos(h.twist || 0), s = Math.sin(h.twist || 0);
    /* a cheap cull before the turn: height along the axis and distance off it, with a hair of slack so no point the exact
       test would keep is lost to rounding */
    const dl = Math.hypot(h.dir.x, h.dir.y, h.dir.z) || 1, ax = h.dir.x / dl, ay = h.dir.y / dl, az = h.dir.z / dl;
    const SLACK = 1e-6, lo = (Math.max(solid.y0, floor) - SLACK) * k, hi = (solid.y1 + SLACK) * k;
    const reach2 = (solid.rMax * k * (1 + SLACK)) ** 2 + SLACK;
    return {
      lumps, balls: placedBalls, place, xyz, placed,
      solid, k, q, c, s, ax, ay, az, lo, hi, reach2, reach: Math.sqrt(reach2), bottom: Math.max(solid.y0, floor),
      hx: h.head.x, hy: h.head.y, hz: h.head.z,
    };
  }
  /* a ball (centre minus the solid's head, radius) wholly under, over or off a solid's cylinder (along the unit axis a
     from lo to hi, reach off it): none of its points passes depthInto's cull. slack: a share of the sizes added, so float
     rounding never skips one the point test keeps */
  const CLUSTER_SLACK = 1e-7;
  function ballOff(B, cx, cy, cz, rad) {
    const w2 = cx * cx + cy * cy + cz * cz, mid = cx * B.ax + cy * B.ay + cz * B.az;
    const slack = CLUSTER_SLACK * (Math.sqrt(w2) + rad + B.reach + Math.abs(B.lo) + Math.abs(B.hi));
    return mid + rad + slack < B.lo || mid - rad - slack > B.hi || Math.sqrt(Math.max(0, w2 - mid * mid)) - rad - slack > B.reach;
  }
  /* how deep a's drawn points reach into b's solid, scene units (0: none does); A, B: drawnOf(a), drawnOf(b) */
  function depthInto(A, B) {
    const { solid, k, q, c, s, ax, ay, az, lo, hi, reach2, bottom, hx, hy, hz } = B;
    const { lumps, balls, xyz, placed, place } = A;
    if (ballOff(B, balls[0] - hx, balls[1] - hy, balls[2] - hz, balls[3])) return 0;
    let deepest = 0;
    for (let n = 0; n < lumps.length; n++) {
      const o = (n + 1) * 4;
      if (ballOff(B, balls[o] - hx, balls[o + 1] - hy, balls[o + 2] - hz, balls[o + 3])) continue;
      const { idx } = lumps[n];
      if (!placed[n]) { place.points(idx, xyz); placed[n] = 1; }
      for (let m = 0; m < idx.length; m++) {
        const o = idx[m] * 3, wx = xyz[o] - hx, wy = xyz[o + 1] - hy, wz = xyz[o + 2] - hz;
        const along = wx * ax + wy * ay + wz * az;
        if (along < lo || along > hi || wx * wx + wy * wy + wz * wz - along * along > reach2) continue;
        /* rotate(q, [wx, wy, wz]) written out: no array per point */
        const tx = 2 * (q.y * wz - q.z * wy), ty = 2 * (q.z * wx - q.x * wz), tz = 2 * (q.x * wy - q.y * wx);
        const l0 = wx + q.w * tx + q.y * tz - q.z * ty, l1 = wy + q.w * ty + q.z * tx - q.x * tz, l2 = wz + q.w * tz + q.x * ty - q.y * tx;
        const my = l1 / k;
        if (my < bottom || my > solid.y1) continue;
        const mx = (l0 * c - l2 * s) / k, mz = (l0 * s + l2 * c) / k;
        const band = Math.min(BANDS - 1, Math.floor((my - solid.y0) / (solid.y1 - solid.y0) * BANDS));
        const sec = ((Math.floor((Math.atan2(mz, mx) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
        deepest = Math.max(deepest, (solid.r[band][sec] - Math.hypot(mx, mz)) * k);
      }
    }
    return deepest;
  }
  /* the hand's last squeeze undone where it went too far: a pair whose drawn points still cut into each other is pushed
     apart in plan by the depth, re-stood on the dome, until no pair cuts deeper than CUT_TOL of a head (or ROUNDS run out) */
  /* squeeze: a share of each head's plan place per round toward the axis. On a flat dome the plan distance is the 3D one,
     so a harder squeeze (.006) pressed 201 heads into each other faster than the settle rounds part them */
  const CUT_TOL = P.tol, CUT_ROUNDS = 90, CUT_SQUEEZE = .004, CUT_SETTLE = 50;
  /* how far a small head stands under a much bigger one's bloom, seen from above: a daisy sunk a little lower (tops flush)
     never cut a sunflower's solid, so the closing hand slid it under the petals where it hid (Солнечный). A small head
     keeps its head out: its centre at least HIDE_SHOW of its own reach past the big one's bloom */
  const HIDE_SHOW = 1;
  function hiddenUnder(a, b) {
    const [big, small] = a.size >= b.size ? [a, b] : [b, a];
    if (big.size < MIXED_PLAN_SIZES * small.size) return 0;
    const plan = Math.hypot(a.head.x - b.head.x, a.head.z - b.head.z);
    return Math.max(0, reachOfHead(big) + HIDE_SHOW * reachOfHead(small) - plan);
  }
  function unCut(heads, poseAt) {
    if (typeof HEAD_SHAPES === 'undefined') return heads;
    let list = heads.filter(h => HEAD_SHAPES[h.kind]);
    const rest = heads.filter(h => !HEAD_SHAPES[h.kind]);
    const n = list.length;
    /* each head's drawing, its arrays reused round after round (a head keeps its kind and its index) */
    const bufs = new Array(n);
    /* a pair's cut, kept while neither head moves: in the settle rounds a head nothing pushes stands where it stood */
    let moved = new Uint8Array(n).fill(1);
    const cuts = new Map();
    for (let round = 0; round < CUT_ROUNDS; round++) {
      /* the hand keeps closing (all but the last SETTLE rounds), so a pair pushed a little too far comes back to touch */
      const squeeze = round < CUT_ROUNDS - CUT_SETTLE ? CUT_SQUEEZE : 0;
      const moves = list.map(h => ({ x: -h.plan.x * squeeze, z: -h.plan.z * squeeze }));
      /* a head's drawing, made only for heads that have a near neighbour this round */
      const drawn = new Array(n);
      const drawnAt = i => drawn[i] || (drawn[i] = bufs[i] = drawnOf(list[i], bufs[i]));
      let any = false;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = list[i], b = list[j];
        const hx = a.head.x - b.head.x, hy = a.head.y - b.head.y, hz = a.head.z - b.head.z, near = (a.size + b.size) * WIDEN() * .6;
        if (hx > near || -hx > near || hy > near || -hy > near || hz > near || -hz > near) continue;
        if (Math.hypot(hx, hy, hz) > near) continue;
        const key = i * n + j;
        let d = moved[i] || moved[j] ? undefined : cuts.get(key);
        if (d === undefined) {
          d = Math.max(depthInto(drawnAt(i), drawnAt(j)), depthInto(drawnAt(j), drawnAt(i)), hiddenUnder(a, b));
          cuts.set(key, d);
        }
        if (d <= CUT_TOL * Math.min(a.size, b.size)) continue;
        any = true;
        const dx = a.plan.x - b.plan.x, dz = a.plan.z - b.plan.z, plan = Math.hypot(dx, dz) || 1e-6;
        const push = d * (squeeze ? .5 : .65);
        moves[i].x += dx / plan * push; moves[i].z += dz / plan * push;
        moves[j].x -= dx / plan * push; moves[j].z -= dz / plan * push;
      }
      if (!any && !squeeze) break;
      /* a head whose place comes out the very same is posed the very same (poseAt looks only at its id, kind and size
         and the place): it is kept, and so are its pairs' cuts */
      moved = new Uint8Array(n);
      list = list.map((h, i) => {
        const x = h.plan.x + moves[i].x, z = h.plan.z + moves[i].z;
        if (Object.is(x, h.plan.x) && Object.is(z, h.plan.z)) return h;
        moved[i] = 1;
        return poseAt(h, x, z);
      });
    }
    return [...list, ...rest];
  }

  /* the dome heads, re-stood on the skeleton */
  function spiralHeadsLaid(base0, R) {
    const tieY = P.tie * R, B = v(0, tieY, 0);
    const rOf0 = h => Math.hypot(h.head.x, h.head.z);
    const rim0 = Math.max(1, ...base0.filter(h => !h.filler).map(rOf0));
    const inside = base0.filter(h => !h.filler || rOf0(h) <= rim0 * 1.02);
    const flowers0 = base0.filter(h => !h.filler);
    const dome = domeOf(flowers0.length) * bunchLook(flowers0).dome;
    const placed = gather(inside, R, dome);
    const base = base0.map(h => (placed.has(h.id) ? { ...h, head: v(placed.get(h.id).x, h.head.y, placed.get(h.id).z), gap: true }
      : { ...h, collarAz: Math.atan2(h.head.z, h.head.x) }));
    const flowers = base.filter(h => !h.filler);
    const rOf = h => Math.hypot(h.head.x, h.head.z);
    const rim = Math.max(1, ...flowers.map(rOf));
    const meanSize = flowers.length ? flowers.reduce((s, h) => s + h.size, 0) / flowers.length : R * .3;
    const surf = r => R - dome * r * r / rim;                   // the dome: R at the centre, R − dome·rim at the rim
    /* tops flush: a smaller head a little lower (js/dome-pack.js DOME_PACK_SINK .15) */
    const biggest = Math.max(0, ...flowers.map(h => h.size));
    const sinkOf = h => .15 * Math.max(0, biggest - h.size);
    const dirAt = (x, y, z, k = P.lean, toNormal = P.normal) => {
      const r = Math.hypot(x, z);
      if (r < 1e-6) return v(0, 1, 0);
      const t = Math.atan2(r, y - B.y) * k;
      const stem = v(Math.sin(t) * x / r, Math.cos(t), Math.sin(t) * z / r);
      /* the dome's normal (y = R − dome·r²/rim): out of the dome, as a florist turns each head */
      const g = 2 * dome / rim, nl = unit(v(g * x, 1, g * z));
      return unit(v(stem.x + (nl.x - stem.x) * toNormal, stem.y + (nl.y - stem.y) * toNormal, stem.z + (nl.z - stem.z) * toNormal));
    };
    const flowerTop = flowers.length ? flowers.reduce((s, h) => s + topAbove(h), 0) / flowers.length : 0;
    /* head-pose's own sink (a head a little deeper along its stem) done here, so the uncut pass sees where it is drawn */
    const poseSink = h => (typeof headPoseSink === 'function' ? headPoseSink(h.id) * h.size : 0);
    /* the middle of the dome, where heads stand near upright, only touches: round blooms there leave gaps between them.
       A flat head (weight 1 upright, 0 from FLAT_TILT on) leans a little its own way and sits a little lower or not */
    const FLAT_TILT = 30, rnd = (id, k) => { const t = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
    const flatOf = d => Math.max(0, 1 - Math.acos(Math.min(1, d.y)) * 180 / Math.PI / FLAT_TILT);
    const shingle = (h, d) => {
      const w = flatOf(d);
      if (!w || !P.jit) return d;
      const a = rnd(h.id, 1) * 2 * Math.PI, t = P.jit * w * (.5 + .5 * rnd(h.id, 2)) * Math.PI / 180;
      return unit(v(d.x + Math.sin(t) * Math.cos(a), d.y, d.z + Math.sin(t) * Math.sin(a)));
    };
    /* a kind's own sway: the head tipped this many degrees its own way (a tulip's cup wanders) */
    const sway = (h, d, deg) => {
      if (!deg) return d;
      const a = rnd(h.id, 4) * 2 * Math.PI, t = deg * (.4 + .6 * rnd(h.id, 6)) * Math.PI / 180;
      return unit(v(d.x + Math.sin(t) * Math.cos(a), d.y, d.z + Math.sin(t) * Math.sin(a)));
    };
    const looks = new Map(flowers.map(h => [h.id, lookOf(h, flowers.length)]));
    const poseAt = (h, x, z) => {
      const lk = looks.get(h.id) || ROSE_LOOK;
      /* the kind's scatter: a spread of 2 × jit × head (about one cup at .5), mostly upward so a low cup does not sink
         under the paper's edge; the same each time for this head */
      const lift = (rnd(h.id, 5) - 1 + lk.rise) * 2 * lk.jit * h.size;
      const y0 = surf(Math.hypot(x, z)) - sinkOf(h) + lift, d0 = sway(h, dirAt(x, y0, z, P.lean * lk.lean, P.normal * lk.normal), lk.sway);
      const y = y0 - P.stag * flatOf(d0) * rnd(h.id, 3) * h.size, d = shingle(h, d0), k = poseSink(h);
      return { ...h, plan: { x, z }, head: v(x - d.x * k, y - d.y * k, z - d.z * k), dir: d, twist: twistOf(h) };
    };
    const posed = unCut(flowers.map(h => poseAt(h, h.head.x, h.head.z)), poseAt);
    const flowerOf = new Map(posed.map(h => [h.id, h]));
    return base.map(h => {
      const r = rOf(h);
      if (!h.filler) {
        const { twist, plan, ...p } = flowerOf.get(h.id);
        if (P.grow === 1) return p;
        /* grown round its bloom's middle, not its centre: the cup sinks a little so the tops stay where they were */
        const sink = (P.grow - 1) * p.size * .35;
        return { ...p, size: p.size * P.grow, head: v(p.head.x - p.dir.x * sink, p.head.y - p.dir.y * sink, p.head.z - p.dir.z * sink) };
      }
      const az = h.gap ? Math.atan2(h.head.z, h.head.x) : h.collarAz;
      if (h.gap || !flowers.length) {
        /* a gap sprig: its top just over the flowers round it, looking the way they look */
        const y = surf(r) + flowerTop + P.peek * meanSize - topAbove(h);
        return { ...h, head: v(h.head.x, y, h.head.z), dir: dirAt(h.head.x, y, h.head.z) };
      }
      /* the collar: just outside the rim heads, low, leaning out over the paper's edge */
      const rc = rim + meanSize * .45, x = Math.cos(az) * rc, z = Math.sin(az) * rc, y = surf(rim) - flowerTop * .2;
      const t = P.collar * Math.PI / 180;
      return { ...h, head: v(x, y, z), dir: v(Math.sin(t) * Math.cos(az), Math.cos(t), Math.sin(t) * Math.sin(az)) };
    });
  }

  /* the paper is a circle round the axis (js/wrap-geom.js), so the bouquet must stand in its middle: posed heads lean out
     and the uncut pass pushes them apart, which left a few flowers to one side and the paper empty on the other. All the
     heads move so the smallest circle round the flowers' petals is centred on the tie */
  function spiralHeads(base0, R) {
    const laid = spiralHeadsLaid(base0, R), flowers = laid.filter(h => !h.filler);
    if (!flowers.length) return laid;
    /* centred on what the snug paper must hold (js/wrap-geom.js wrapGeomConeShape): each head's drawn points, a leaf-ring
       kind's within its bloom only (its ring may hang over). By the petal circles alone, a rim head leaning further out
       than the rest set the paper's width on its side and left a strip of empty paper on the other (Мишка и пионы) */
    const pts = typeof wrapGeomHeadPoints !== 'function'
      ? flowers.map(h => ({ x: h.head.x, z: h.head.z, r: h.size / 2 * root.SPIRAL_SPIKE_PETAL(h) }))
      : flowers.flatMap(h => {
        const own = root.SPIRAL_SPIKE_LEAF_RING(h) ? h.size / 2 * root.SPIRAL_SPIKE_PETAL(h) : Infinity;
        return wrapGeomHeadPoints([h]).filter(p => Math.hypot(p.x - h.head.x, p.z - h.head.z) <= own).map(p => ({ x: p.x, z: p.z, r: 0 }));
      });
    const xs = pts.map(p => p.x), zs = pts.map(p => p.z), rs = pts.map(p => p.r);
    const c = enclosingCentre(xs, zs, rs, rs.every(r => r === 0) ? hullOf(xs, zs) : null);
    return laid.map(h => ({ ...h, head: v(h.head.x - c.x, h.head.y, h.head.z - c.z) }));
  }

  /* the owner's paper, shown by dragging its edge on the peonies (?shape=1, stand 4 «Мишка и пионы», 2026-12-06): the
     mean of their eight points, × R — the edge a little higher (dy) and narrower (dr) than the cone fitted round the
     heads (js/wrap-geom.js wrapGeomConeShape). The heads stay where they lie and fill the paper's mouth, the outer ones
     bulging a little over its edge; pressed in to fit the cone instead they stood in a clump in the middle, the paper
     empty round them. The owner had it carried to every kind (2026-12-06); OWNER_PAPER keeps a kind's own (null: the
     fitted cone). The tulip keeps the fitted cone: its tall cups stand deep under the edge (docs/research/
     2026-12-06-flower-kinds.md: the cups sunk half a cup in a high cone) and the narrower paper cut through them, pieces
     of cup standing out of its side. A bouquet whose kinds ask for different papers keeps the fitted cone */
  const OWNER_PAPER_ALL = { dy: .091, dr: -.21 };
  const OWNER_PAPER = { tulip: null };
  root.SPIRAL_SPIKE_PAPER_TRIM = flowers => {
    const trims = flowers.map(h => (typeOf(h) in OWNER_PAPER ? OWNER_PAPER[typeOf(h)] : OWNER_PAPER_ALL));
    return trims.length && trims.every(t => t === trims[0]) ? trims[0] : null;
  };

  /* a stalk's own green (js/stem.js STEM_COLORS, by type, else by the kind's first word), each copy a touch lighter or
     darker; none outside the page */
  const STALK_SPREAD = .1;
  function stalkColor(h) {
    if (typeof STEM_COLORS === 'undefined') return undefined;
    const pair = STEM_COLORS[typeOf(h)] || STEM_COLORS[String(h.kind).split('_')[0]] || STEM_DEFAULT_COLORS;
    return stemTone(pair[0], 1 + (stemRand(h.id) - .5) * 2 * STALK_SPREAD);
  }
  /* stems: straight from inside the head through the binding point, then on straight below it (the hourglass) */
  const STEM_MIN_DOWN = .3;   // × R: the least height over the tie a stem's spread below it is reckoned from
  function spiralStems(heads, R, footY) {
    const B = v(0, P.tie * R, 0);
    const SEGS = typeof WRAP_GEOM_STEM_SEGS !== 'undefined' ? WRAP_GEOM_STEM_SEGS : 6;
    return heads.flatMap((s, i) => {
      const width = s.filler ? 2.2 : 3.4;
      const d = unit(s.dir);
      const start = v(s.head.x - d.x * .3 * s.size, s.head.y - d.y * .3 * s.size, s.head.z - d.z * .3 * s.size);
      /* a head on the axis: a golden-angle hair off it, so its stem crosses too */
      const off = Math.hypot(start.x, start.z) > 1e-3 ? start : v(Math.cos(i * 2.4) * 2, start.y, Math.sin(i * 2.4) * 2);
      /* greenery alone stands at or under the tie: by its tiny (or negative) height over it the foot was thrown 10⁸ off
         the axis. Every ready bouquet's heads stand .9 R or more over the tie, so this leaves them as they were */
      const down = off.y - B.y, k = (B.y - footY) / Math.max(STEM_MIN_DOWN * R, down);
      const foot = v(B.x - (off.x - B.x) * k * .55, footY - (i % 3) * .03 * R, B.z - (off.z - B.z) * k * .55);
      const pts = [];
      const upper = SEGS - 2;
      for (let j = 0; j <= upper; j++) { const t = j / upper; pts.push(v(start.x + (B.x - start.x) * t, start.y + (B.y - start.y) * t, start.z + (B.z - start.z) * t)); }
      pts.push(v((B.x + foot.x) / 2, (B.y + foot.y) / 2, (B.z + foot.z) / 2), foot);
      /* the shade inside the bunch: dark under the heads, where no light gets past the blooms, easing off toward the tie
         (t: the segment's middle from the head, 0, to the tie, 1); the tail below the tie is in the open */
      const color = stalkColor(s), last = pts.length - 2;
      return pts.slice(1).map((to, j) => ({ from: pts[j], to, width, color, stem: i, foot: j === last, shade: j < upper ? 1 - ((j + .5) / upper) ** 5 : 0 }));
    });
  }

  /* each stem one tube (the stage draws it with a streaked skin, js/stage3d/wrap.js): round, a little thinner up under
     the heads than at its cut (js/stem.js STEM_UPPER_SHARE), no seams where its segments meet; its kind's green darkened
     by the shade inside the bunch; its foot cut slanting, as florists cut, the cut face pale (the stalk's inside) */
  const TUBE_SIDES = 14, TUBE_TOP = .82, CUT_SLANT = 40, CUT_PALE = [.79, .84, .66];
  const TUBE_SHADE = [.14, .2, .11];   // linear: the green deep in the bunch is multiplied toward this share of itself
  const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  function spiralSpikeStemMesh(segs) {
    const pos = [], col = [], uv = [], idx = [];
    const byStem = new Map();
    segs.forEach(s => { if (!byStem.has(s.stem)) byStem.set(s.stem, []); byStem.get(s.stem).push(s); });
    const cross = (a, b) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    const pale = CUT_PALE.map(c => c ** 2.2), slant = Math.tan(CUT_SLANT * Math.PI / 180);
    byStem.forEach(list => {
      const pts = [list[0].from, ...list.map(s => s.to)], n = pts.length;
      const green = linear(list[0].color || '#5f7a43');
      /* each point's shade: the segments' either side, averaged */
      const shade = pts.map((_, k) => ((list[k - 1]?.shade ?? list[k].shade) + (list[k]?.shade ?? list[k - 1].shade)) / 2);
      const tan = pts.map((_, k) => unit(v(pts[Math.min(n - 1, k + 1)].x - pts[Math.max(0, k - 1)].x,
        pts[Math.min(n - 1, k + 1)].y - pts[Math.max(0, k - 1)].y, pts[Math.min(n - 1, k + 1)].z - pts[Math.max(0, k - 1)].z)));
      /* a frame carried along the stem, so its streaks do not twist at a bend */
      let nrm = unit(cross(tan[0], Math.abs(tan[0].y) < .9 ? v(0, 1, 0) : v(1, 0, 0)));
      let along = 0;
      const first = pos.length / 3;
      pts.forEach((p, k) => {
        if (k) along += Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y, p.z - pts[k - 1].z);
        nrm = unit(cross(cross(tan[k], nrm), tan[k]));
        const bin = cross(tan[k], nrm), r = list[0].width * (TUBE_TOP + (1 - TUBE_TOP) * k / (n - 1));
        const c = green.map((g, j) => g * (1 - shade[k] * (1 - TUBE_SHADE[j] / green[j])));
        for (let q = 0; q <= TUBE_SIDES; q++) {
          const u = q / TUBE_SIDES * 2 * Math.PI, cu = Math.cos(u), su = Math.sin(u);
          /* the foot ring slants: pushed along the stem by the cut's slope across its width */
          const lift = k === n - 1 ? -slant * r * cu : 0;
          pos.push(p.x + r * (cu * nrm.x + su * bin.x) + tan[k].x * lift, p.y + r * (cu * nrm.y + su * bin.y) + tan[k].y * lift,
            p.z + r * (cu * nrm.z + su * bin.z) + tan[k].z * lift);
          col.push(...c);
          uv.push(q / TUBE_SIDES, along / (r * 40));
        }
        if (k) {
          const a = first + (k - 1) * (TUBE_SIDES + 1), b = a + TUBE_SIDES + 1;
          for (let q = 0; q < TUBE_SIDES; q++) idx.push(a + q, b + q, a + q + 1, a + q + 1, b + q, b + q + 1);
        }
      });
      /* the cut face: a fan over the slanted foot ring, its own pale points */
      const ring = first + (n - 1) * (TUBE_SIDES + 1), centre = pos.length / 3;
      const foot = pts[n - 1];
      pos.push(foot.x, foot.y, foot.z); col.push(...pale); uv.push(.5, 0);
      for (let q = 0; q <= TUBE_SIDES; q++) {
        pos.push(pos[(ring + q) * 3], pos[(ring + q) * 3 + 1], pos[(ring + q) * 3 + 2]); col.push(...pale); uv.push(.5, 0);
      }
      for (let q = 0; q < TUBE_SIDES; q++) idx.push(centre, centre + 1 + q + 1, centre + 1 + q);
    });
    if (!idx.length) return [];
    return [{ positions: new Float32Array(pos), colors: new Float32Array(col), uvs: new Float32Array(uv), indices: new Uint32Array(idx) }];
  }

  /* the bed: a dark surface just under the blooms' cups (where each bloom's petals start, bloomFloor), smoothed between
     heads, reaching a little past the rim and falling there under the paper's edge. In a real bunch the gaps between heads
     are shade, leaves and crowded stems; here they would show bare sticks and the paper's lining */
  const BED_RINGS = 16, BED_SECTORS = 72;
  function spiralSpikeBed(heads, R) {
    const flowers = heads.filter(h => !h.filler && typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[h.kind]);
    if (!P.bed || flowers.length < 2) return [];
    const bases = flowers.map(h => {
      const s = HEAD_SHAPES[h.kind], k = h.size / s.width * WIDEN(), d = unit(h.dir), f = bloomFloor(h.kind) * k - .2 * h.size;
      return { x: h.head.x + d.x * f, y: h.head.y + d.y * f, z: h.head.z + d.z * f, size: h.size };
    });
    const meanSize = flowers.reduce((t, h) => t + h.size, 0) / flowers.length;
    const rim = Math.max(...bases.map(b => Math.hypot(b.x, b.z))) + meanSize * .45;
    const sigma = meanSize * .55;
    const heightAt = (x, z) => {
      let w = 0, y = 0, nearest = Infinity, ny = 0;
      for (const b of bases) {
        const d2 = (x - b.x) ** 2 + (z - b.z) ** 2, e = Math.exp(-d2 / (2 * sigma * sigma));
        w += e; y += e * b.y;
        if (d2 < nearest) { nearest = d2; ny = b.y; }
      }
      let out = w > 1e-6 ? y / w : ny;
      /* never over a head's own cup: under a head the bed is at most where that head's petals start */
      for (const b of bases) if ((x - b.x) ** 2 + (z - b.z) ** 2 < (b.size * .6) ** 2) out = Math.min(out, b.y);
      return out;
    };
    const pos = [0, heightAt(0, 0), 0];
    for (let i = 1; i <= BED_RINGS; i++) {
      const r = rim * i / BED_RINGS, fall = i === BED_RINGS ? meanSize * .6 : 0;
      for (let j = 0; j < BED_SECTORS; j++) {
        const a = j / BED_SECTORS * 2 * Math.PI, x = r * Math.cos(a), z = r * Math.sin(a);
        pos.push(x * (i === BED_RINGS ? .97 : 1), heightAt(x, z) - fall, z * (i === BED_RINGS ? .97 : 1));
      }
    }
    const idx = [];
    const at = (i, j) => 1 + (i - 1) * BED_SECTORS + (j % BED_SECTORS);
    for (let j = 0; j < BED_SECTORS; j++) idx.push(0, at(1, j + 1), at(1, j));
    for (let i = 1; i < BED_RINGS; i++) for (let j = 0; j < BED_SECTORS; j++) {
      idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
    }
    /* look 2: planar uvs, the leaf picture repeating every half a head or so */
    const uvs = P.bedTex ? new Float32Array(pos.flatMap((c, i) => (i % 3 === 1 ? [] : [c / (meanSize * 1.6)]))) : undefined;
    return [{ positions: new Float32Array(pos), indices: new Uint32Array(idx), uvs }];
  }

  /* look 1: what a rose really has under its bloom: five sepals bending out and down from the cup, and two leaves on the
     stem a little lower, each a flat diamond, a shade of green of its own (colors). In the gaps they show as leaves in light
     and shade, not as bare sticks */
  const SEPALS = 5, SEPAL_LEN = .42, SEPAL_W = .1, SEPAL_DROP = .55;
  const LEAVES = [[.75, .55, .22, 0], [1.05, .62, .25, 2.4]];   // [down the stem × size, length × size, width × size, turn]
  /* sRGB greens; the stage's vertex colours are linear, so they go in squared-ish (^2.2) */
  const LEAF_GREENS = [[.17, .29, .11], [.22, .35, .14], [.13, .23, .09], [.26, .38, .16]].map(c => c.map(x => x ** 2.2));
  function spiralSpikeLeaves(heads, R) {
    /* a rose's five sepals and two leaves; each other kind its own leaves (kindLeaves, KIND_LEAVES) */
    const shaped = heads.filter(h => !h.filler && typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[h.kind]);
    const flowers = shaped.filter(h => isRose(h.kind)), leafy = shaped.filter(h => KIND_LEAVES[typeOf(h)]);
    if (!P.leaves || !(flowers.length + leafy.length)) return [];
    const pos = [], col = [], idx = [];
    const paper = paperOf(heads, R), n = heads.filter(h => !h.filler).length;
    for (const [type, style] of Object.entries(KIND_LEAVES)) {
      kindLeaves(leafy.filter(h => typeOf(h) === type), style, n, R, pos, col, idx, paper);
    }
    const rnd = (id, k) => { const t = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
    /* a diamond from `at` along `dir`, `len` long, `w` wide across `side`; its tip dips by `dip` × len */
    const diamond = (at, dir, side, len, w, green, dip) => {
      const tip = v(at.x + dir.x * len, at.y + dir.y * len - dip * len, at.z + dir.z * len);
      const mid = t => v(at.x + dir.x * len * t, at.y + dir.y * len * t - dip * len * t * t, at.z + dir.z * len * t);
      const m = mid(.4), base = pos.length / 3;
      const corners = [at, v(m.x + side.x * w, m.y + side.y * w, m.z + side.z * w), tip, v(m.x - side.x * w, m.y - side.y * w, m.z - side.z * w)];
      if (corners.some(p => outsidePaper(paper, p))) return;   // it would cut through the paper: left off
      corners.forEach(p => { pos.push(p.x, p.y, p.z); col.push(...green); });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    flowers.forEach(h => {
      const s = HEAD_SHAPES[h.kind], k = h.size / s.width * WIDEN(), d = unit(h.dir);
      const f = bloomFloor(h.kind) * k - .15 * h.size, cup = v(h.head.x + d.x * f, h.head.y + d.y * f, h.head.z + d.z * f);
      /* two axes across the head's own axis */
      const a0 = Math.abs(d.y) < .9 ? v(0, 1, 0) : v(1, 0, 0);
      const e1 = unit(v(a0.y * d.z - a0.z * d.y, a0.z * d.x - a0.x * d.z, a0.x * d.y - a0.y * d.x));
      const e2 = v(d.y * e1.z - d.z * e1.y, d.z * e1.x - d.x * e1.z, d.x * e1.y - d.y * e1.x);
      const turn0 = rnd(h.id, 7) * 2 * Math.PI;
      for (let i = 0; i < SEPALS; i++) {
        const t = turn0 + i / SEPALS * 2 * Math.PI, c = Math.cos(t), sn = Math.sin(t);
        const out = v(e1.x * c + e2.x * sn, e1.y * c + e2.y * sn, e1.z * c + e2.z * sn);
        const dir = unit(v(out.x - d.x * SEPAL_DROP, out.y - d.y * SEPAL_DROP, out.z - d.z * SEPAL_DROP));
        const side = v(-e1.x * sn + e2.x * c, -e1.y * sn + e2.y * c, -e1.z * sn + e2.z * c);
        diamond(cup, dir, side, SEPAL_LEN * h.size * (.85 + .3 * rnd(h.id, 10 + i)), SEPAL_W * h.size, LEAF_GREENS[(h.id + i) % 4], .3);
      }
      /* the leaves: down the stem (toward the tie), sticking out from it, sideways to the head's outward look */
      const B = v(0, P.tie * R, 0), stem = unit(v(B.x - cup.x, B.y - cup.y, B.z - cup.z));
      LEAVES.forEach(([down, len, w, turn], j) => {
        const at = v(cup.x + stem.x * down * h.size, cup.y + stem.y * down * h.size, cup.z + stem.z * down * h.size);
        const t = turn0 + turn, c = Math.cos(t), sn = Math.sin(t);
        const out = v(e1.x * c + e2.x * sn, e1.y * c + e2.y * sn, e1.z * c + e2.z * sn);
        const dir = unit(v(out.x - stem.x * .4, out.y - stem.y * .4 + .25, out.z - stem.z * .4));
        const side = unit(v(dir.y * stem.z - dir.z * stem.y, dir.z * stem.x - dir.x * stem.z, dir.x * stem.y - dir.y * stem.x));
        diamond(at, dir, side, len * h.size, w * h.size, LEAF_GREENS[(h.id + j + 2) % 4], .25);
      });
    });
    return [{ positions: new Float32Array(pos), indices: new Uint32Array(idx), colors: new Float32Array(col) }];
  }

  /* a tulip's leaves: long wide straps, blue-green, growing low on the stem, rising beside the cup and arching out, their
     tips beside the cup (photos of 9–25 tulip bunches: they stand between the cups and round the rim). Each strap is
     folded down its middle, a shallow channel. A small bunch shows two per tulip, a big one only the rim tulips' */
  const TULIP_LEAF = { down: 1.3, len: 2.3, width: .26, out: .8, rise: .1, keel: .06, segs: 8 };   // × head, but out and rise
  /* a rim tulip's leaf grows from just under its cup, over the paper's edge, not through the paper's side */
  const TULIP_RIM_LEAF = { down: .45, len: 1.4, out: .45 };
  /* the low leaves round the stem: short, wide, close along it, up to just under the cup */
  const TULIP_SHEATH = { down: 1.2, len: 1.15, out: .35, width: .36 };
  const TULIP_GREENS = [[.36, .5, .34], [.42, .56, .4], [.31, .45, .3], [.39, .52, .42]].map(c => c.map(x => x ** 2.2));
  const lin = cs => cs.map(c => c.map(x => x ** 2.2));
  /* each kind's own leaves, drawn the tulip's way (kindLeaves): leaf, rim leaf and low sheath (× head), its greens, the
     shape (strap: widest a third up; oval: widest in the middle), and how many: `two` on a small bunch, else the rim's
     only; `every` two on every flower; `rim` the rim's only. The photos (docs/research/2026-12-06-flower-kinds.md, «под головками») */
  const KIND_LEAVES = {
    tulip: { leaf: TULIP_LEAF, rim: TULIP_RIM_LEAF, sheath: TULIP_SHEATH, greens: TULIP_GREENS, shape: 'strap', count: 'two' },
    /* broad, rough, dark leaves between the discs and under them: the stems show bare between loose discs otherwise */
    sunflower: {
      leaf: { down: .7, len: 1.1, width: .42, out: 1.1, rise: -.15, keel: .05, segs: 8 },
      rim: { down: .45, len: .9, out: .7 },
      sheath: { down: 1.1, len: .8, out: .6, width: .38 },
      greens: lin([[.2, .34, .12], [.24, .38, .14], [.17, .3, .1], [.27, .4, .16]]), shape: 'oval', count: 'every',
    },
    /* camomile: narrow cut leaves all along the branching stems, seen everywhere between the heads */
    daisy: {
      leaf: { down: .6, len: 1.2, width: .14, out: .9, rise: .05, keel: .03, segs: 6 },
      rim: { down: .4, len: 1, out: .6 },
      sheath: { down: 1.1, len: 1, out: .5, width: .16 },
      greens: lin([[.24, .4, .15], [.28, .44, .18], [.2, .35, .13], [.3, .46, .2]]), shape: 'strap', count: 'every',
    },
    /* dark leaves under the heads, filling the small gaps a dome of round heads leaves */
    chrysanthemum: {
      leaf: { down: .5, len: .75, width: .26, out: 1, rise: 0, keel: .04, segs: 6 },
      rim: { down: .35, len: .7, out: .7 },
      sheath: { down: .8, len: .7, out: .6, width: .28 },
      greens: lin([[.15, .26, .1], [.18, .3, .12], [.13, .22, .09], [.2, .32, .13]]), shape: 'oval', count: 'every',
    },
    /* peonies stand tight: only low leaves under the balls, so the odd gap between them is green, not a bare stem */
    peony: {
      leaf: { down: .45, len: .75, width: .26, out: 1.1, rise: .6, keel: .04, segs: 6 },
      rim: { down: .5, len: 1, out: 3, rise: -.2 }, fan: .7,
      sheath: { down: .6, len: .6, out: .7, width: .26 },
      greens: lin([[.16, .28, .11], [.2, .32, .13], [.14, .25, .1], [.22, .34, .15]]), shape: 'oval', count: 'every',
    },
    /* one to three big leaves at a ball's base */
    hydrangea: {
      leaf: { down: .6, len: .8, width: .3, out: 1.6, rise: -.25, keel: .04, segs: 6 },
      rim: { down: .3, len: .65, out: .9 },
      sheath: null,
      greens: lin([[.2, .36, .14], [.24, .4, .16], [.17, .31, .12], [.26, .42, .18]]), shape: 'oval', count: 'two',
    },
  };
  /* the paper round these heads (js/wrap-geom.js), or none outside the stage */
  const paperOf = (heads, R) => (typeof wrapGeomPaperShape === 'function' ? wrapGeomPaperShape(heads, R) : null);
  /* a point under the paper's edge and outside its side (less a hair, the sheet's folds): a leaf there cuts through it */
  const PAPER_HAIR = .97;
  const outsidePaper = (paper, p) => {
    if (!paper) return false;
    const a = Math.atan2(p.z, p.x);
    return p.y < paper.edgeAt(a) && Math.hypot(p.x, p.z) > paper.radiusAt(p.y, a) * PAPER_HAIR;
  };
  function kindLeaves(tulips, style, n, R, pos, col, idx, paper) {
    if (!tulips.length) return;
    const rnd = (id, k) => { const t = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
    const B = v(0, P.tie * R, 0), L = style.leaf, two = style.count === 'every' || (style.count === 'two' && smallOf(n) > .5);
    const GREENS = style.greens;
    const rim = Math.max(1e-6, ...tulips.map(h => Math.hypot(h.head.x, h.head.z)));
    const cross = (a, b) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    const add = (a, b, k) => v(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
    /* the cups as rough cylinders (axis, floor to top, radius), so a leaf ends where it would pass into one: from above
       a leaf shows only in the gaps between the cups, never through a cup */
    const cups = tulips.map(h => {
      const k = h.size / HEAD_SHAPES[h.kind].width * WIDEN(), d = unit(h.dir), sol = solidOf(h.kind);
      const r = sol.rMax * k;
      /* the bloom, and under it the cup's middle: an open cup shows what passes under its petals near its axis. A ball
         with no cup (BLOOM_BASE: the peony) has nothing open under it, and its own leaves grow there, from its stem: for
         them only its bloom counts (its wide under-cylinder cut 16 of a peony bunch's 20 leaves at the root) */
      return { h, d, lo: sol.y0 * k, floor: bloomFloor(h.kind) * k, hi: sol.y1 * k, r2: (r * .9) ** 2, under2: (r * .5) ** 2,
        ball: typeOf(h) in BLOOM_BASE };
    });
    const inCup = (p, own) => cups.some(({ h, d, lo, floor, hi, r2, under2, ball }) => {
      const c = h.head, wx = p.x - c.x, wy = p.y - c.y, wz = p.z - c.z, along = wx * d.x + wy * d.y + wz * d.z;
      if (along < lo || along > hi) return false;
      if (along < floor && ball && h === own) return false;
      return wx * wx + wy * wy + wz * wz - along * along < (along >= floor ? r2 : under2);
    });
    /* the strap's middle line: it parts from the stem steeply, so it clears its own cup, then turns up */
    const spine = (base, up, out, len, lean) => {
      const pts = [base];
      for (let i = 1; i <= L.segs; i++) {
        const t = (i - 1) / L.segs, dir = unit(add(up, out, lean * (1 - t) + L.rise * t));
        pts.push(add(pts[i - 1], dir, len / L.segs));
      }
      return pts;
    };
    /* a strap's rows: its edge, its folded middle, its other edge, at each point of its spine */
    const rowsOf = (pts, out, side, size, width) => pts.map((at, i) => {
      const t = i / (pts.length - 1);
      /* strap: wide a third of the way up, narrowing to a point; oval: widest in the middle. The middle sits back
         toward the stem (the fold) */
      const w = style.shape === 'oval'
        ? width * size * Math.max(.12, Math.sin(Math.PI * t) ** .6)
        : width * size * Math.sin(Math.PI * Math.min(1, .15 + .85 * t)) ** .7 * (t < .1 ? .6 + 4 * t : 1);
      return [add(at, side, -w), add(at, out, -L.keel * size * (1 - t)), add(at, side, w)];
    });
    /* the longest leaf (in steps of a segment) that stays out of every cup, and whose edges too stay inside the paper
       (its middle alone inside let a wide leaf's edge stand through the paper's side); it keeps its pointed tip */
    const fitted = (own, base, up, out, side, len, lean, size, width) => {
      for (let n = L.segs; n >= 2; n--) {
        const l = len * n / L.segs, pts = spine(base, up, out, l, lean), rows = rowsOf(pts, out, side, size, width);
        if (!rows.slice(1).flat().some(p => outsidePaper(paper, p)) && !pts.slice(2).some(p => inCup(p, own))) return rows;
      }
      return null;
    };
    const strap = (own, base, up, out, size, green, len, lean = L.out, width = L.width) => {
      /* in its own plane, so its width stays across it */
      const side = unit(cross(up, out)), rows = fitted(own, base, up, out, side, len, lean, size, width);
      if (!rows) return;
      const first = pos.length / 3;
      rows.forEach((row, i) => {
        row.forEach(p => { pos.push(p.x, p.y, p.z); col.push(...green); });
        if (i) {
          const r = first + i * 3, q = r - 3;
          idx.push(q, q + 1, r, q + 1, r + 1, r, q + 1, q + 2, r + 1, q + 2, r + 2, r + 1);
        }
      });
    };
    tulips.forEach(h => {
      const s = HEAD_SHAPES[h.kind], k = h.size / s.width * WIDEN(), d = unit(h.dir);
      const f = bloomFloor(h.kind) * k, cup = add(h.head, d, f);
      const stem = unit(v(B.x - cup.x, B.y - cup.y, B.z - cup.z)), up = v(-stem.x, -stem.y, -stem.z);
      /* across the stem: e1 toward the outside of the bunch (or any way, on the axis), e2 round it */
      const r = Math.hypot(h.head.x, h.head.z), radial = r > 1e-3 ? v(h.head.x / r, 0, h.head.z / r) : v(1, 0, 0);
      const e1 = unit(add(radial, up, -(radial.x * up.x + radial.z * up.z))), e2 = unit(cross(up, e1));
      const outer = r / rim > .7;
      /* the low leaves clasping the stem under the cup, every tulip: in a real bunch the inside under the cups is full of
         them, so the stems do not show bare between the cups (the roses have their sepals and leaves for this) */
      const ts = rnd(h.id, 27) * 2 * Math.PI, SH = style.sheath;
      if (SH) [ts, ts + Math.PI * (.8 + .4 * rnd(h.id, 28))].forEach((t, j) => {
        const out = unit(add(v(e1.x * Math.cos(t), e1.y * Math.cos(t), e1.z * Math.cos(t)), e2, Math.sin(t)));
        const base = add(cup, stem, SH.down * h.size * (.85 + .3 * rnd(h.id, 29 + j)));
        strap(h, base, up, out, h.size, GREENS[(h.id + j + 1) % 4], SH.len * h.size, SH.out, SH.width);
      });
      if (!two && !outer) return;
      /* a rim tulip's first leaf leans out of the bunch, an inner one's any way; the second across from the first.
         `fan`: a rim head's two leaves both lean out, this far (radians) either side of straight out — the peony's, so
         they fill the hollow between its ball's belly and the paper that an oblique view sees, not the middle */
      const t0 = outer ? (rnd(h.id, 21) - .5) * 1.2 : rnd(h.id, 21) * 2 * Math.PI;
      const fan = outer && two && style.fan;
      const turns = fan ? [t0 - style.fan, t0 + style.fan] : two ? [t0, t0 + Math.PI * (.75 + .5 * rnd(h.id, 22))] : [t0];
      turns.forEach((t, j) => {
        const out = unit(add(v(e1.x * Math.cos(t), e1.y * Math.cos(t), e1.z * Math.cos(t)), e2, Math.sin(t)));
        /* the first leaf of a rim tulip is the rim one; the rest grow low between the cups */
        const g = outer && (!j || fan) ? { ...L, ...style.rim } : L;
        const base = add(cup, stem, g.down * h.size * (.85 + .3 * rnd(h.id, 23 + j)));
        strap(h, base, up, out, h.size, GREENS[(h.id + j) % 4], g.len * h.size * (.85 + .3 * rnd(h.id, 25 + j)), g.out);
      });
    });
  }

  /* called after head-pose.js, before scene3d.js captures the globals */
  /* the paper's inside is in shade under the blooms and lit above them (js/stage3d/looks.js): the row share of the sheet
     (0 its bottom, 1 its edge) at the lowest bloom's base, where the shade has given way to the light (a small bouquet sunk
     in its cone showed a dark ring of paper all round the flowers) */
  const SHADE_LIT_MIN = .3;
  function spiralSpikeShadeFrom(sheet, heads, nu) {
    const flowers = heads.filter(h => !h.filler), P3 = sheet.positions, cols = nu + 1;
    if (!flowers.length) return 1;
    const bottom = P3[1], top = P3.length / 3 - cols;
    let edge = 0;
    for (let i = 0; i < cols; i++) edge += P3[(top + i) * 3 + 1] / cols;
    const floor = Math.min(...flowers.map(h => h.head.y - h.size / 2));
    return Math.max(SHADE_LIT_MIN, Math.min(1, (floor - bottom) / (edge - bottom)));
  }
  root.spiralSpikeShadeFrom = spiralSpikeShadeFrom;

  const SEAT_SHOW = .4;   // × its size: how far over the owner's edge a seated sprig's top stands at least
  const HANG_BARE = new Set(['lavender']);   // sprigs on a bare stem: they never hang out from under the collar
  const SEAT_IN = .94, SEAT_IN_STEPS = 26;   // a sprig moves in by this share of its distance off the axis a step
  const SEAT_TURNS = [0, .12, -.12, .25, -.25, .4, -.4];   // radians round the axis tried at each step, nearest first
  const SEAT_LEAN = [1, .6, .3];   // the share of its lean off the vertical a moved sprig keeps, tried in turn
  const SEAT_CUT_SHARE = .02, SEAT_OVER = .5, SEAT_DROPS = [0, -.25, .25, -.5, .5, -.75, .75, -1, 1, 1.5, 2, 2.5];   // a sprig cuts a bloom if more than this share of its points lie inside one
  /* the blooms as rough solids (axis, height span, radius at its widest): enough to tell a sprig standing in one */
  function bloomSolids(flowers) {
    return flowers.filter(h => typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[h.kind]).map(h => {
      const sol = solidOf(h.kind), k = h.size / sol.width * WIDEN();
      /* and a little over its top: a sprig lying on a bloom read as cutting through it, as much as one standing in it */
      const hi = sol.y1 * k + SEAT_OVER * h.size;
      return { c: h.head, d: unit(h.dir), lo: bloomFloor(h.kind) * k, hi, r2: (sol.rMax * k * .92) ** 2, reach: Math.hypot(hi, sol.rMax * k) };
    });
  }
  function cutsBlooms(sprig, blooms0) {
    /* only the blooms near enough to touch it, so a big bouquet is not searched point by point */
    const s0 = sprig.head, span = sprig.size * WIDEN();
    const blooms = blooms0.filter(b => Math.hypot(b.c.x - s0.x, b.c.y - s0.y, b.c.z - s0.z) < b.reach + span);
    if (!blooms.length) return false;
    const pts = wrapGeomHeadPoints([sprig]);
    const inside = pts.filter(p => blooms.some(({ c, d, lo, hi, r2 }) => {
      const wx = p.x - c.x, wy = p.y - c.y, wz = p.z - c.z, along = wx * d.x + wy * d.y + wz * d.z;
      return along > lo && along < hi && wx * wx + wy * wy + wz * wz - along * along < r2;
    })).length;
    return inside > pts.length * SEAT_CUT_SHARE;
  }
  root.spiralSpikePatch = function () {
    if (!on) return;
    const pack = root.domePackHeads;
    /* opts.place: where each kind stands (js/bouquet.js BOUQUET_PLACES), read by seedSpiral */
    root.domePackHeads = (stems, kinds, R, headSize, scaleOf, opts = {}) =>
      spiralHeads(pack(stems, kinds, R, headSize, scaleOf).map(h => ({ ...h, type: kinds[h.kind]?.type, place: opts.place?.[h.kind] })), R);
    /* a sprig that would stand out of the paper's side looks for the nearest place inside it that cuts no bloom: moved
       in toward the axis a step at a time, a little round it either way (it keeps its lean and size, the spiral's look).
       Where there is none it is seated the app's way, lifted then drawn shorter. The tight paper (a circle round the heads) left
       collar sprigs cutting through it; moved straight in, they cut through the tulips. A gap sprig that cuts a bloom
       looks round its place the same way */
    const seat = root.wrapGeomSeatGreens;
    root.wrapGeomSeatGreens = (heads, R) => {
      if (typeof wrapGeomShapeOf !== 'function' || !heads.some(h => !h.filler)) return heads;
      const { shape } = wrapGeomShapeOf(heads, R);
      const blooms = bloomSolids(heads.filter(h => !h.filler));
      /* a sprig's head past the paper's rim: its stem, straight to the tie, runs down outside the paper's side (a
         lavender sprig moved off the blooms hung its stem over the kraft) */
      /* a sprig may stand out past the paper and hang over its edge (the owner 2026-12-06), but its stem runs straight
         from the tie to its head and must pass over the edge, not through the paper's side */
      const beyond = s => {
        const a = Math.atan2(s.head.z, s.head.x), edge = shape.edgeAt(a), r = Math.hypot(s.head.x, s.head.z);
        /* tumbling out from under the collar: a leafy sprig only. A lavender's stem is bare, and run straight to the tie
           from a spike out past the rim it lay across the kraft's face (Солнечный, 2026-12-07) */
        if (shape.hang && !HANG_BARE.has(typeOf(s)) && s.head.y >= edge - shape.hang) return false;
        if (s.head.y <= edge) return r > shape.radiusAt(s.head.y, a) * PAPER_HAIR;
        return r * (edge - shape.tieY) / (s.head.y - shape.tieY) > shape.radiusAt(edge, a) * PAPER_HAIR;
      };
      /* the owner's narrower paper (SPIRAL_SPIKE_PAPER_TRIM): a sprig first follows its edge in and up (js/wrap-geom.js
         wrapGeomFollowEdge) and looks for its place from there. Searched from where the fitted cone left it, it went in
         and down till clear, under the flowers, and the eucalyptus was gone from the bouquet */
      const follow = h => (shape.follow && typeof wrapGeomFollowEdge === 'function' ? wrapGeomFollowEdge(h, shape, R) : h);
      /* under the owner's paper a place where the sprig's top stays under the edge hides it in the paper: the search went
         on in at its height till clear and the roses' eucalyptus stood wholly inside the cone */
      const sunk = s => shape.follow && Math.max(...wrapGeomHeadPoints([s]).map(p => p.y))
        < shape.edgeAt(Math.atan2(s.head.z, s.head.x)) + SEAT_SHOW * s.size;
      const placed = heads.map(h0 => {
        if (!h0.filler) return h0;
        const outAt = s => wrapGeomSideDepth(s, shape, R) > 0 || beyond(s);
        const h = outAt(h0) ? follow(h0) : h0;
        const out = outAt(h);
        if (!out && !cutsBlooms(h, blooms) && !sunk(h)) return h;
        /* one out of the paper moves in; one in a gap that cuts a bloom moves either way, the nearest place first */
        const r0 = Math.hypot(h.head.x, h.head.z), a0 = Math.atan2(h.head.z, h.head.x);
        const steps = out ? [...Array(SEAT_IN_STEPS)].map((_, k) => SEAT_IN ** (k + 1))
          : [1, ...[...Array(SEAT_IN_STEPS)].flatMap((_, k) => [SEAT_IN ** (k + 1), SEAT_IN ** -(k + 1)])];
        /* and, where no place at its height is clear, sunk deeper into the gap (no lower than SEAT_DROPS heads) */
        let best = { s: h, depth: wrapGeomSideDepth(h, shape, R) };
        /* a sprig leaning far out off the rim stood its long stalk through the paper's side: it may stand up a little */
        for (const keep of SEAT_LEAN) for (const drop of SEAT_DROPS) for (const f of steps) for (const da of SEAT_TURNS) {
          const r = r0 * f, a = a0 + da, d = unit(v(h.dir.x * keep, h.dir.y + (1 - keep), h.dir.z * keep));
          const s = { ...h, dir: d, head: v(Math.cos(a) * r, h.head.y - drop * h.size, Math.sin(a) * r) };
          const depth = wrapGeomSideDepth(s, shape, R);
          if (beyond(s) || cutsBlooms(s, blooms) || sunk(s)) continue;
          if (!(depth > 0)) return s;
          if (depth < best.depth) best = { s, depth };
        }
        /* no clear place (a few big blooms fill the cone's mouth): the place that stands least out of the paper, lifted
           straight up till nothing stands out. It may rise over the flowers' top: in a mixed bouquet lavender and branches
           stand over the blooms (docs/research/2026-12-06-flower-kinds.md), but never through the paper */
        if (!(best.depth > 0)) return best.s;
        return { ...best.s, head: v(best.s.head.x, best.s.head.y + best.depth + WRAP_GEOM_GREEN_SINK * R, best.s.head.z) };
      });
      return seat(placed, R);
    };
    /* head-pose keeps its twist (0 with twist off) and lean; its sink is already in the head (spiralHeads) */
    const pose = root.headPoseApply;
    root.headPoseApply = (heads, seed) => pose(heads, seed).map((h, i) => ({ ...h, head: heads[i].head, ...(P.twist ? {} : { twist: 0 }) }));
    root.wrapGeomStems = spiralStems;
    root.spiralSpikeStemMesh = spiralSpikeStemMesh;
    root.spiralSpikeBed = spiralSpikeBed;
    root.spiralSpikeLeaves = spiralSpikeLeaves;
    root.spiralSpikePaper = spiralSpikePaper;
  };

  /* the trial's panel: before / after and the knobs; a change reloads the page with them in the address */
  function panel() {
    if (q.has('stand')) return;   // the stand page (tools/spiral-checks/stand.html) shows the stage alone
    if (P.look) {
      const badge = document.createElement('div');
      badge.style.cssText = 'position:fixed;left:12px;top:64px;z-index:9999;background:rgba(20,20,20,.88);color:#fff;font:600 15px/1 system-ui;padding:9px 13px;border-radius:10px';
      badge.textContent = `Вариант ${P.look}`;
      document.body.appendChild(badge);
      document.title = `${P.look} · ${document.title}`;
      return;
    }
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;right:8px;bottom:90px;z-index:9999;background:rgba(20,20,20,.88);color:#fff;font:12px/1.35 system-ui;padding:10px 12px;border-radius:10px;max-width:260px';
    const knobs = [
      ['tie', 'Перевязка (высота × R)', -1, 0, .05],
      ['lean', 'Головка вдоль стебля', 0, 1, .05],
      ['dome', 'Купол × (по числу цветов)', 0, 2, .05],
      ['normal', 'Головка по куполу', 0, 1, .05],
      ['peek', 'Зелень над цветами', -.2, .5, .02],
      ['collar', 'Воротник, °', 20, 90, 2],
      ['dens', 'Плотность (касание)', .5, 1.1, .01],
      ['tol', 'Вжатие лепестков', 0, .15, .01],
      ['sepal', 'Чашелистики уступают (низ головки)', 0, .6, .05],
      ['round', 'Бумага ровнее', 0, 1, .05],
      ['stem', 'Длина розы, см (0 = авто)', 0, 100, 10],
      ['tail', 'Хвост не длиннее (× верха)', .2, 1, .05],
    ];
    const rows = knobs.map(([k, label, min, max, step]) =>
      `<label style="display:block;margin:4px 0">${label}: <b id="sp-${k}-v">${P[k]}</b><br>` +
      `<input id="sp-${k}" type="range" min="${min}" max="${max}" step="${step}" value="${P[k]}" style="width:100%"></label>`).join('');
    box.innerHTML = `<b>Проба: спиральный скелет</b>
      <div style="margin:6px 0"><button id="sp-off">До</button> <button id="sp-on">После</button>
      <label style="margin-left:6px"><input id="sp-twist" type="checkbox" ${P.twist ? 'checked' : ''}> поворот</label></div>
      ${on ? rows + '<button id="sp-go">Применить</button>' : ''}`;
    document.body.appendChild(box);
    const go = extra => {
      const u = new URL(root.location.href);
      Object.entries(extra).forEach(([k, val]) => u.searchParams.set(k, val));
      root.location.href = u.toString();
    };
    const read = () => Object.fromEntries(knobs.map(([k]) => [k, document.getElementById('sp-' + k).value]));
    knobs.forEach(([k]) => { const el = document.getElementById('sp-' + k); if (el) el.oninput = () => { document.getElementById(`sp-${k}-v`).textContent = el.value; }; });
    document.getElementById('sp-off').onclick = () => go({ spiral: 0 });
    document.getElementById('sp-on').onclick = () => go({ spiral: 1 });
    document.getElementById('sp-twist').onchange = e => go({ twist: e.target.checked ? 1 : 0 });
    const apply = document.getElementById('sp-go');
    if (apply) apply.onclick = () => go({ spiral: 1, ...read() });
  }
  if (root.document && q.has('spiral')) root.addEventListener('DOMContentLoaded', panel);
})(typeof window !== 'undefined' ? window : globalThis);
