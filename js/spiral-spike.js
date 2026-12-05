/* SPIKE (throwaway, branch spike/spiral-skeleton): the florist's spiral skeleton, on only with ?spiral=1.
   Every stem is a straight line through one binding point (the tie); a head looks along its stem, softened toward up
   (LEAN); the heads lie on a dome; greenery in the gaps peeks just over the flowers, the collar lies out over the
   paper's edge; below the tie the stems carry on straight (the hourglass). Not tested, not for main. */

(function (root) {
  const q = new URLSearchParams(root.location ? root.location.search : '');
  const on = q.get('spiral') === '1';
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
    round: num('round', .4),    // the paper pulled this far toward a round outline and an even edge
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
    return prof.r[b] * p.h.size / prof.width * WIDEN();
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
  const PAPER_AIR_BY_COUNT = [[51, .12], [101, 0], [201, 0]];
  function spiralSpikePaper(flowers) {
    const n = flowers.length, mean = n ? flowers.reduce((t, h) => t + h.size, 0) / n : 0;
    return { lift: byCount(PAPER_LIFT_BY_COUNT, n) * mean, air: byCount(PAPER_AIR_BY_COUNT, n) * mean };
  }

  /* the florist's hand closing the bunch: every head drawn toward the axis, then pushed off its neighbours until their
     real outlines (profileOf, turned by the head's twist) just touch, times DENS, measured in 3D on the dome. Gap sprigs
     take part, small, so they stay between the flowers */
  /* the sunflower spiral: the k-th flower (inner first, as the pack had them) at radius c·√(k + ½), turned k golden angles,
     c so one flower's share of the plan is a hexagon cell of the mean contact distance; gap sprigs keep their place, scaled */
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  function seedSpiral(flowers, sprigs) {
    if (flowers.length < 3) return;
    const meanReach = flowers.reduce((t, p) => t + p.h.size * WIDEN() / 2, 0) / flowers.length;
    const d = 2 * meanReach * P.dens, c = d * Math.sqrt(Math.sqrt(3) / (2 * Math.PI));
    const r0 = Math.max(1e-6, ...flowers.map(p => Math.hypot(p.x, p.z)));
    const r1 = c * Math.sqrt(flowers.length);
    /* each slot, inner first, takes the flower whose packed place (scaled to the spiral's size) is nearest it: the pack
       mixed the kinds round the axis, and a flower keeps its side (by radius order alone a kind could end up on one side) */
    const slots = flowers.map((_, k) => { const r = c * Math.sqrt(k + .5), t = k * GOLDEN; return { x: r * Math.cos(t), z: r * Math.sin(t) }; });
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
  function gather(items, R, dome) {
    const pts = items.map(h => ({ h, x: h.head.x, z: h.head.z, twist: twistOf(h) }));
    const flowersOnly = pts.filter(p => !p.h.filler);
    if (P.phyl) seedSpiral(flowersOnly, pts.filter(p => p.h.filler));
    const pull = P.phyl ? 0 : ROUNDS;
    /* each head's widest reach: a pair farther apart than the two summed (× DENS) cannot touch, so it is skipped before
       the angle and the outlines are looked up (reachOf never exceeds it, so the result is the same) */
    const reachMax = pts.map(p => {
      const prof = profileOf(p.h.kind);
      if (!prof || p.h.filler) return reachOf(p, 0);
      return Math.max(...prof.r) * p.h.size / prof.width * WIDEN();
    });
    for (let k = 0; k < pull + RELAX; k++) {
      const rim = Math.max(1, ...flowersOnly.map(p => Math.hypot(p.x, p.z)));
      const y = p => R - dome * (p.x * p.x + p.z * p.z) / rim;
      if (k < pull) pts.forEach(p => { p.x *= 1 - GATHER; p.z *= 1 - GATHER; });
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j];
        const dx = a.x - b.x, dz = a.z - b.z, far = (reachMax[i] + reachMax[j]) * P.dens;
        if (dx > far || -dx > far || dz > far || -dz > far) continue;
        const dy = y(a) - y(b);
        if (dy > far || -dy > far) continue;
        const ang = Math.atan2(dz, dx);   // from b toward a
        const d = Math.hypot(dx, dy, dz), need = (reachOf(a, ang + Math.PI) + reachOf(b, ang)) * P.dens;
        if (d >= need) continue;
        const plan = Math.hypot(dx, dz) || 1e-6, push = (need - d) / 2;
        const ux = plan > 1e-6 ? dx / plan : Math.cos(i + j), uz = plan > 1e-6 ? dz / plan : Math.sin(i + j);
        a.x += ux * push; a.z += uz * push; b.x -= ux * push; b.z -= uz * push;
      }
    }
    return new Map(pts.map(p => [p.h.id, { x: p.x, z: p.z }]));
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
    for (let i = 0; i < s.points.length; i += 3) {
      const x = s.points[i], y = s.points[i + 1], z = s.points[i + 2];
      if (y < floor) continue;
      const b = Math.min(BANDS - 1, Math.floor((y - y0) / (y1 - y0) * BANDS));
      const sec = ((Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
      r[b][sec] = Math.max(r[b][sec], Math.hypot(x, z));
    }
    /* the solid's reach (model units): a point farther from the axis, or off its height span, is outside it */
    const rMax = Math.max(0, ...r.map(band => Math.max(...band)));
    /* the bloom's own points (model point indices), so a head's sepals are skipped without a look */
    const bloom = [];
    for (let i = 0; i < s.points.length / 3; i++) if (s.points[i * 3 + 1] >= floor) bloom.push(i);
    const solid = { y0, y1, r, width: s.width, rMax, bloom };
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
  const rotate = (q, a) => {
    const tx = 2 * (q.y * a[2] - q.z * a[1]), ty = 2 * (q.z * a[0] - q.x * a[2]), tz = 2 * (q.x * a[1] - q.y * a[0]);
    return [a[0] + q.w * tx + q.y * tz - q.z * ty, a[1] + q.w * ty + q.z * tx - q.x * tz, a[2] + q.w * tz + q.x * ty - q.y * tx];
  };
  /* how deep a's drawn points reach into b's solid, scene units (0: none does) */
  function depthInto(a, b, ptsA = headShapePoints(a, HEAD_SHAPES[a.kind])) {
    const solid = solidOf(b.kind), k = b.size / solid.width * WIDEN();
    const bloomA = solidOf(a.kind).bloom, floorB = bloomFloor(b.kind);
    const q0 = turnFromUp(b.dir), q = { x: -q0.x, y: -q0.y, z: -q0.z, w: q0.w };
    const c = Math.cos(b.twist || 0), s = Math.sin(b.twist || 0);
    /* a cheap cull before the turn: height along b's axis and distance off it, with a hair of slack so no point the exact
       test below would keep is lost to rounding */
    const dl = Math.hypot(b.dir.x, b.dir.y, b.dir.z) || 1, ax = b.dir.x / dl, ay = b.dir.y / dl, az = b.dir.z / dl;
    const SLACK = 1e-6, lo = (Math.max(solid.y0, floorB) - SLACK) * k, hi = (solid.y1 + SLACK) * k;
    const reach2 = (solid.rMax * k * (1 + SLACK)) ** 2 + SLACK;
    let deepest = 0;
    for (const i of bloomA) {
      const p = ptsA[i], wx = p.x - b.head.x, wy = p.y - b.head.y, wz = p.z - b.head.z;
      const along = wx * ax + wy * ay + wz * az;
      if (along < lo || along > hi || wx * wx + wy * wy + wz * wz - along * along > reach2) continue;
      const l = rotate(q, [wx, wy, wz]);
      const my = l[1] / k;
      if (my < Math.max(solid.y0, floorB) || my > solid.y1) continue;
      const mx = (l[0] * c - l[2] * s) / k, mz = (l[0] * s + l[2] * c) / k;
      const band = Math.min(BANDS - 1, Math.floor((my - solid.y0) / (solid.y1 - solid.y0) * BANDS));
      const sec = ((Math.floor((Math.atan2(mz, mx) / (2 * Math.PI) + 1) * BINS) % BINS) + BINS) % BINS;
      deepest = Math.max(deepest, (solid.r[band][sec] - Math.hypot(mx, mz)) * k);
    }
    return deepest;
  }
  /* the hand's last squeeze undone where it went too far: a pair whose drawn points still cut into each other is pushed
     apart in plan by the depth, re-stood on the dome, until no pair cuts deeper than CUT_TOL of a head (or ROUNDS run out) */
  /* squeeze: a share of each head's plan place per round toward the axis. On a flat dome the plan distance is the 3D one,
     so a harder squeeze (.006) pressed 201 heads into each other faster than the settle rounds part them */
  const CUT_TOL = P.tol, CUT_ROUNDS = 90, CUT_SQUEEZE = .004, CUT_SETTLE = 50;
  function unCut(heads, poseAt) {
    if (typeof HEAD_SHAPES === 'undefined') return heads;
    let list = heads.filter(h => HEAD_SHAPES[h.kind]);
    const rest = heads.filter(h => !HEAD_SHAPES[h.kind]);
    for (let round = 0; round < CUT_ROUNDS; round++) {
      /* the hand keeps closing (all but the last SETTLE rounds), so a pair pushed a little too far comes back to touch */
      const squeeze = round < CUT_ROUNDS - CUT_SETTLE ? CUT_SQUEEZE : 0;
      const moves = list.map(h => ({ x: -h.plan.x * squeeze, z: -h.plan.z * squeeze }));
      /* a head's drawn points, made only for heads that have a near neighbour this round */
      const pts = new Array(list.length);
      const ptsOf = i => pts[i] || (pts[i] = headShapePoints(list[i], HEAD_SHAPES[list[i].kind]));
      let any = false;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const hx = a.head.x - b.head.x, hy = a.head.y - b.head.y, hz = a.head.z - b.head.z, near = (a.size + b.size) * WIDEN() * .6;
        if (hx > near || -hx > near || hy > near || -hy > near || hz > near || -hz > near) continue;
        if (Math.hypot(hx, hy, hz) > near) continue;
        const d = Math.max(depthInto(a, b, ptsOf(i)), depthInto(b, a, ptsOf(j)));
        if (d <= CUT_TOL * Math.min(a.size, b.size)) continue;
        any = true;
        const dx = a.plan.x - b.plan.x, dz = a.plan.z - b.plan.z, plan = Math.hypot(dx, dz) || 1e-6;
        const push = d * (squeeze ? .5 : .65);
        moves[i].x += dx / plan * push; moves[i].z += dz / plan * push;
        moves[j].x -= dx / plan * push; moves[j].z -= dz / plan * push;
      }
      if (!any && !squeeze) break;
      list = list.map((h, i) => poseAt(h, h.plan.x + moves[i].x, h.plan.z + moves[i].z));
    }
    return [...list, ...rest];
  }

  /* the dome heads, re-stood on the skeleton */
  function spiralHeads(base0, R) {
    const tieY = P.tie * R, B = v(0, tieY, 0);
    const rOf0 = h => Math.hypot(h.head.x, h.head.z);
    const rim0 = Math.max(1, ...base0.filter(h => !h.filler).map(rOf0));
    const inside = base0.filter(h => !h.filler || rOf0(h) <= rim0 * 1.02);
    const dome = domeOf(base0.filter(h => !h.filler).length);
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
    const dirAt = (x, y, z, k = P.lean) => {
      const r = Math.hypot(x, z);
      if (r < 1e-6) return v(0, 1, 0);
      const t = Math.atan2(r, y - B.y) * k;
      const stem = v(Math.sin(t) * x / r, Math.cos(t), Math.sin(t) * z / r);
      /* the dome's normal (y = R − dome·r²/rim): out of the dome, as a florist turns each head */
      const g = 2 * dome / rim, nl = unit(v(g * x, 1, g * z));
      return unit(v(stem.x + (nl.x - stem.x) * P.normal, stem.y + (nl.y - stem.y) * P.normal, stem.z + (nl.z - stem.z) * P.normal));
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
    const poseAt = (h, x, z) => {
      const y0 = surf(Math.hypot(x, z)) - sinkOf(h), d0 = dirAt(x, y0, z);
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

  /* stems: straight from inside the head through the binding point, then on straight below it (the hourglass) */
  function spiralStems(heads, R, footY) {
    const B = v(0, P.tie * R, 0);
    const SEGS = typeof WRAP_GEOM_STEM_SEGS !== 'undefined' ? WRAP_GEOM_STEM_SEGS : 6;
    return heads.flatMap((s, i) => {
      const width = s.filler ? 2.2 : 3.4;
      const d = unit(s.dir);
      const start = v(s.head.x - d.x * .3 * s.size, s.head.y - d.y * .3 * s.size, s.head.z - d.z * .3 * s.size);
      /* a head on the axis: a golden-angle hair off it, so its stem crosses too */
      const off = Math.hypot(start.x, start.z) > 1e-3 ? start : v(Math.cos(i * 2.4) * 2, start.y, Math.sin(i * 2.4) * 2);
      const down = off.y - B.y, k = (B.y - footY) / Math.max(1e-6, down);
      const foot = v(B.x - (off.x - B.x) * k * .55, footY - (i % 3) * .03 * R, B.z - (off.z - B.z) * k * .55);
      const pts = [];
      const upper = SEGS - 2;
      for (let j = 0; j <= upper; j++) { const t = j / upper; pts.push(v(start.x + (B.x - start.x) * t, start.y + (B.y - start.y) * t, start.z + (B.z - start.z) * t)); }
      pts.push(v((B.x + foot.x) / 2, (B.y + foot.y) / 2, (B.z + foot.z) / 2), foot);
      /* the shade inside the bunch: dark under the heads, where no light gets past the blooms, easing off toward the tie
         (t: the segment's middle from the head, 0, to the tie, 1); the tail below the tie is in the open */
      return pts.slice(1).map((to, j) => ({ from: pts[j], to, width, shade: j < upper ? 1 - ((j + .5) / upper) ** 5 : 0 }));
    });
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
    /* a rose's five sepals and two leaves: other kinds are built otherwise (a tulip has no sepals) */
    const flowers = heads.filter(h => !h.filler && isRose(h.kind) && typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[h.kind]);
    if (!P.leaves || !flowers.length) return [];
    const pos = [], col = [], idx = [];
    const rnd = (id, k) => { const t = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
    /* a diamond from `at` along `dir`, `len` long, `w` wide across `side`; its tip dips by `dip` × len */
    const diamond = (at, dir, side, len, w, green, dip) => {
      const tip = v(at.x + dir.x * len, at.y + dir.y * len - dip * len, at.z + dir.z * len);
      const mid = t => v(at.x + dir.x * len * t, at.y + dir.y * len * t - dip * len * t * t, at.z + dir.z * len * t);
      const m = mid(.4), base = pos.length / 3;
      [at, v(m.x + side.x * w, m.y + side.y * w, m.z + side.z * w), tip, v(m.x - side.x * w, m.y - side.y * w, m.z - side.z * w)]
        .forEach(p => { pos.push(p.x, p.y, p.z); col.push(...green); });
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

  root.spiralSpikePatch = function () {
    if (!on) return;
    const pack = root.domePackHeads;
    root.domePackHeads = (stems, kinds, R, headSize, scaleOf) => spiralHeads(pack(stems, kinds, R, headSize, scaleOf), R);
    root.wrapGeomSeatGreens = heads => heads;
    /* head-pose keeps its twist (0 with twist off) and lean; its sink is already in the head (spiralHeads) */
    const pose = root.headPoseApply;
    root.headPoseApply = (heads, seed) => pose(heads, seed).map((h, i) => ({ ...h, head: heads[i].head, ...(P.twist ? {} : { twist: 0 }) }));
    root.wrapGeomStems = spiralStems;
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
