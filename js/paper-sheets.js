/* The paper on the WebGL stage with the spiral layout, made of sheets as florists wrap (the owner chose it 2026-12-07,
   «Да, лучше»; on by default since then, ?sheets=0 gives back the one-piece paper, ?spiral=0 turns it off with the
   spiral). An inner light lining stands against the rim flowers with a soft wave on top, so no gap down to the stems
   shows; round it overlapping kraft sheets whose corners stand up over the flowers. Both follow a cone hugging the
   flowers, so from above it is still a circle growing with the count. The greenery stands in the valleys between the
   corners, in the gaps between rim flowers; the rim flowers lean out over the paper. It replaces wrapGeomPaper,
   wrapGeomShapeOf, wrapGeomSeatGreens and domePackHeads from spiralSpikePatch(); the stage (js/stage3d/wrap.js) draws a
   sheet marked inner with a light paper. Tests: tests/paper-sheets.test.js, tests/paper-stems-switches.test.js. */
(function (root) {
  const q = new URLSearchParams(root.location ? root.location.search : '');
  if (q.get('spiral') === '0' || q.get('sheets') === '0' || typeof root.wrapGeomPaperShape !== 'function') return;
  root.PAPER_SHEETS = true;

  /* the owner's narrower cone was for the one-sheet paper: the sheets stand on the fitted one. A trim of nothing keeps the
     greenery's rules under it (js/spiral-spike.js: a sprig shows over the edge and may hang out from under the collar);
     with no trim at all the eucalyptus was seated under the sheets and gone. The tulip keeps its own (null) */
  const ownerTrim = root.SPIRAL_SPIKE_PAPER_TRIM;
  root.SPIRAL_SPIKE_PAPER_TRIM = flowers => (typeof ownerTrim === 'function' && ownerTrim(flowers) ? { dy: 0, dr: 0 } : null);

  /* the rim flowers stand a little higher and lean out over the paper, as on photos of big rose bouquets: upright at the
     rim, the inside of the lining showed between them and the paper as a grey ring from above (2026-12-07) */
  const RIM_FROM = .55;                    // share of the rim's distance off the axis where the lean out starts
  const RIM_MIDDLE = 2;                    // flowers inside RIM_FROM a bunch needs before its rim leans out
  const RIM_TILT = 28 * Math.PI / 180, RIM_UP = .18, RIM_OUT = 0;   // at the rim; × a head's size (pushed out .15, a rim rose stood apart from the rest seen from above, 2026-12-07)
  function leanRim(heads) {
    const flowers = heads.filter(h => !h.filler);
    const rim = Math.max(1e-6, ...flowers.map(h => Math.hypot(h.head.x, h.head.z)));
    /* a bunch with no flowers of its own in the middle (5 peonies: every one at the rim) opened a hole there, leant out */
    if (flowers.filter(h => Math.hypot(h.head.x, h.head.z) / rim < RIM_FROM).length < RIM_MIDDLE) return heads;
    return heads.map(h => {
      const r = Math.hypot(h.head.x, h.head.z), t = (r / rim - RIM_FROM) / (1 - RIM_FROM);
      if (h.filler || r < 1e-6 || t <= 0) return h;
      const ox = h.head.x / r, oz = h.head.z / r, k = Math.min(1, t);
      const tilt = RIM_TILT * k, d = h.dir || { x: 0, y: 1, z: 0 };
      /* turned out round the horizontal axis across its direction off the bouquet's axis */
      const out = d.x * ox + d.z * oz, up = d.y;
      const a = Math.atan2(out, up) + tilt, len = Math.hypot(out, up);
      const side = { x: d.x - out * ox, z: d.z - out * oz };
      const dir = { x: side.x + Math.sin(a) * len * ox, y: Math.cos(a) * len, z: side.z + Math.sin(a) * len * oz };
      const n = Math.hypot(dir.x, dir.y, dir.z);
      return { ...h, dir: { x: dir.x / n, y: dir.y / n, z: dir.z / n },
        head: { x: h.head.x + ox * RIM_OUT * h.size * k, y: h.head.y + RIM_UP * h.size * k, z: h.head.z + oz * RIM_OUT * h.size * k } };
    });
  }
  const patch = root.spiralSpikePatch;
  if (typeof patch === 'function') root.spiralSpikePatch = function () {
    patch.apply(this, arguments);
    const pack = root.domePackHeads;
    root.domePackHeads = (...args) => leanRim(pack(...args));
    /* the valleys first; the spiral's own seating only for a sprig none of them takes. Seated by the spiral first, under
       the hugging cone its search found almost no place and tried every one (700 ms on Нежный), and the valleys then
       moved the sprig anyway; seating runs on every frame of a bloom's drag (js/stage3d/stage.js) */
    const seat = root.wrapGeomSeatGreens;
    root.wrapGeomSeatGreens = (heads, R) => {
      const valley = inValleys(heads, R);
      const rest = seat(heads.filter((h, i) => valley[i] === h), R);
      let k = 0;
      return heads.map((h, i) => (valley[i] === h ? rest[k++] : valley[i]));
    };
  };

  /* the greenery stands in the valleys between the outer sheets' corners, as florists tuck eucalyptus between the
     wrap's sheets (the owner chose it 2026-12-07): its stem inside the paper, its top over the valley. Held under the
     hugging cone it was hidden in the paper */
  const VALLEY_SHOW = 1.1;   // × its size: how far its top stands over the paper there
  const VALLEY_RIM = 1;   // share of the paper's radius at its height where it stands
  const VALLEY_LEAN = 50 * Math.PI / 180;   // its lean out off the vertical: nearer upright, its long branch's low leaves stood through the sheets
  function inValleys(heads, R) {
    const flowers = heads.filter(h => !h.filler);
    if (!flowers.length || !heads.some(h => h.filler)) return heads;
    const { shape } = wrapGeomShapeOf(heads, R), m = meanSize(flowers, R), n = LAYERS.outer.n;
    const valleys = [...Array(n)].map((_, i) => OUTER_TURN + (i + .5) / n * 2 * Math.PI);
    const rim = Math.max(...flowers.map(h => Math.hypot(h.head.x, h.head.z)));
    const rims = flowers.filter(h => Math.hypot(h.head.x, h.head.z) >= RIM_FROM * rim);
    const used = new Map(), ceiling = Math.max(...wrapGeomHeadPoints(flowers).map(p => p.y)) + VALLEY_OVER * R;
    return heads.map(h => {
      if (!h.filler) return h;
      const a0 = Math.atan2(h.head.z, h.head.x);
      /* the nearest valley, or the next one either side if that one is taken */
      const nearest = valleys.reduce((b, v) => (angleGap(v, a0) < angleGap(b, a0) ? v : b), valleys[0]);
      const step = 2 * Math.PI / n, free = valleys.filter(v => !used.get(v) && angleGap(v, a0) <= angleGap(nearest, a0) + step + 1e-9);
      const near = used.get(nearest) && free.length ? free.reduce((b, v) => (angleGap(v, a0) < angleGap(b, a0) ? v : b)) : nearest;
      /* a second sprig in one valley stands a little to its side */
      const k = used.get(near) || 0; used.set(near, k + 1);
      const a = between(near, rims) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .12;
      const top = paperTop(shape, m, a);
      let s = { ...h, dir: { x: Math.cos(a) * Math.sin(VALLEY_LEAN), y: Math.cos(VALLEY_LEAN), z: Math.sin(a) * Math.sin(VALLEY_LEAN) } };
      /* its leaves low on the branch stood out through the sheets' face: the place nearest the rim where none does,
         lifted no higher than the flowers' top; where there is none, a smaller sprig (a long eucalyptus branch spans
         over a radius of the bunch, and placed deep for it, it was hidden under the roses) */
      for (const scale of VALLEY_SCALES) for (const rim of VALLEY_RIMS) {
        const put = y => { const r = shape.radiusAt(Math.min(y, shape.edgeAt(a)), a) * rim; return { ...s, size: h.size * scale, head: { x: Math.cos(a) * r, y, z: Math.sin(a) * r } }; };
        let c = put(h.head.y);
        c = put(c.head.y + top + VALLEY_SHOW * c.size - highest(c));
        /* the last poke is kept: c is asked again only when it moved */
        let d = poke(c, shape, m, R);
        for (let i = 0; i < 6 && d > 0; i++) { c = put(c.head.y + d); d = poke(c, shape, m, R); }
        if (!(d > 0) && highest(c) <= ceiling) return c;
      }
      return h;
    });
  }
  const VALLEY_RIMS = [VALLEY_RIM, .85, .75, .65, .55, .45];   // at the paper's very rim first: the owner wanted more greenery seen (2026-12-07)
  const VALLEY_GROW = 1.35;   // a seated sprig's size × this: the owner wanted more greenery seen (2026-12-07)
  const VALLEY_SCALES = [1, .85, .7, .55].map(k => k * VALLEY_GROW);
  const VALLEY_OVER = .45;   // × R: how far over the flowers' top a sprig may stand
  /* in front of a rim bloom its top leaves lay over the bloom, seen from that side (Классика, Нежный, 2026-12-07): it
     stands in the gap between two rim blooms, as florists tuck greenery between them, a little round from its valley */
  const GAP_TURNS = [-.3, -.2, -.1, 0, .1, .2, .3];   // radians tried round its valley
  function between(a0, rims) {
    if (!rims.length) return a0;
    const room = a => Math.min(...rims.map(h => angleGap(a, Math.atan2(h.head.z, h.head.x)) * Math.hypot(h.head.x, h.head.z) / h.size));
    return GAP_TURNS.map(t => a0 + t).reduce((b, a) => (room(a) > room(b) + 1e-9 || (Math.abs(room(a) - room(b)) <= 1e-9 && Math.abs(a - a0) < Math.abs(b - a0)) ? a : b), a0);
  }
  const highest = s => Math.max(...wrapGeomHeadPoints([s]).map(p => p.y));
  /* how far under the sheets' top a sprig point stands outside the outer sheets (≤ 0: none shows on their face; one
     between them and the lining is behind the outer sheet) */
  function poke(s, shape, m, R) {
    return wrapGeomHeadPoints([s]).reduce((most, p) => {
      const a = Math.atan2(p.z, p.x), top = paperTop(shape, m, a);
      if (p.y >= top) return most;
      return Math.hypot(p.x, p.z) > outerWall(shape, R, p.y, a) ? Math.max(most, top - p.y) : most;
    }, -Infinity);
  }
  /* the outer sheets' face (their first, innermost sheet, folds and side curl left out) at a height and an angle */
  function outerWall(shape, R, y, a) {
    const edge = shape.edgeAt(a), up = Math.max(0, Math.min(1, (y - shape.tieY) / (edge - shape.tieY)));
    return shape.radiusAt(Math.min(y, edge), a) + LAYERS.outer.out * R * Math.sqrt(up) + Math.max(0, y - edge) * LAYERS.outer.flare;
  }
  const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  /* the highest sheet over the paper's edge at an angle */
  function paperTop(shape, m, a) {
    let top = -Infinity, edge;
    for (const { L, c, w } of sheetsRound()) {
      /* a sheet plainly turned away is skipped before the trigonometry: the turn from its middle, wrapped by arithmetic,
         agrees with the atan2 below to far within SHEET_SLACK (poke asks this of every sprig point, for every place tried) */
      const turn = a - c, wrapped = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
      if (Math.abs(wrapped) > w + SHEET_SLACK) continue;
      const d = Math.atan2(Math.sin(a - c), Math.cos(a - c));
      if (edge === undefined) edge = shape.edgeAt(a);
      if (Math.abs(d) <= w) top = Math.max(top, edge + (L.base + L.lift * topOf(L.kind, d / w)) * m);
    }
    return top;
  }
  const SHEET_SLACK = 1e-6;   // radians
  /* every sheet round the paper: its layer, its middle's angle and its half-width (radians), worked out once */
  let sheetsMemo = null;
  const sheetsRound = () => sheetsMemo || (sheetsMemo = [LAYERS.outer, LAYERS.inner].flatMap(L => [...Array(L.n)].map((_, i) => ({
    L, c: (L === LAYERS.outer ? OUTER_TURN : 0) + i / L.n * 2 * Math.PI, w: Math.PI / L.n * L.spread }))));
  const LAYERS = {
    inner: { n: 6, spread: 1.3, lift: .3, base: -.1, kind: 'wave', out: .015, flare: .25, curl: .04, from: -.05 },
    outer: { n: 7, spread: 1.45, lift: .7, base: -.4, kind: 'corner', out: .06, flare: .7, curl: .12, from: 1 },
  };
  const OUTER_TURN = .37;                 // radians: the outer sheets' corners stand between the lining's
  const CU = 14, CV = 18;                 // a sheet's grid, across and up
  const OVERLAP_STEP = .006;              // × R: each next sheet of a layer lies this much further out
  const FOLD = .025, FOLDS = 1.5;         // × R: soft folds up a sheet from the tie, how many across it

  /* the top of a sheet over the paper's edge, as a share of the lift, across it (t from −1 to 1) */
  const topOf = (kind, t) => (kind === 'corner' ? 1 - Math.abs(t) : .55 + .45 * Math.cos(Math.PI * t / 1.15));

  function sheet(shape, R, m, L, i, turn) {
    const N = L.n, a0 = turn + i / N * 2 * Math.PI, w = Math.PI / N * L.spread;
    const bottom = WRAP_GEOM_PAPER_BOTTOM * R, tieY = shape.tieY;
    const startY = L.from < 1 ? tieY + L.from * R : bottom;
    const pos = new Float32Array((CU + 1) * (CV + 1) * 3), uv = new Float32Array((CU + 1) * (CV + 1) * 2);
    for (let c = 0; c <= CU; c++) {
      const t = c / CU * 2 - 1, a = a0 + w * t, edge = shape.edgeAt(a);
      const top = edge + (L.base + L.lift * topOf(L.kind, t)) * m;
      for (let r = 0; r <= CV; r++) {
        const s = r / CV, y = startY + (top - startY) * s;
        const up = Math.max(0, Math.min(1, (y - tieY) / (edge - tieY)));
        const over = Math.max(0, y - edge);
        let rad = shape.radiusAt(Math.min(y, edge), a)
          + (L.out + i * OVERLAP_STEP) * R * Math.sqrt(up)
          + over * L.flare                                     // over the edge the sheet opens out
          + L.curl * R * t * t * up * up                       // its sides curl out a little
          + FOLD * R * (.5 - .5 * Math.cos(2 * Math.PI * FOLDS * (t + 1) / 2)) * Math.sqrt(up);
        const k = r * (CU + 1) + c;
        pos.set([Math.cos(a) * rad, y, Math.sin(a) * rad], 3 * k);
        uv.set([a / (2 * Math.PI) * WRAP_GEOM_UV_U, s * WRAP_GEOM_UV_V], 2 * k);
      }
    }
    const indices = new Uint32Array(CU * CV * 6);
    for (let r = 0; r < CV; r++) for (let c = 0; c < CU; c++) {
      const p = r * (CU + 1) + c, b = p + 1, d = p + CU + 1, e = d + 1;
      indices.set([p, d, b, b, d, e], 6 * (r * CU + c));
    }
    return { positions: pos, uvs: uv, indices, nu: CU, inner: L === LAYERS.inner };
  }

  /* the cone the sheets stand on: straight from the tie, just wide enough that no flower point stands out of it (the
     fitted cone's rim left a ring of empty paper round the roses, seen from above). Round, so from above a circle */
  const CLEAR = .06;   // × a mean flower's size off the farthest petal
  const HUG_ABOVE = 0;   // × a head's size over its centre: the bloom's points the paper is held off
  const UPRIGHT = .12;   // how much the paper still opens over the widest petal, per unit up
  function hugCone(base, flowers, m) {
    const tieY = base.tieY, rt = base.radiusAt(tieY, 0);
    let k = 0, yc = tieY;
    /* only the part of each bloom over its middle: a rose model's widest points are its low petals and sepals, hidden
       under the face; held off them the paper stood a ring of its inside away from the faces seen from above */
    flowers.flatMap(h => wrapGeomHeadPoints([h]).filter(p => p.y >= h.head.y + HUG_ABOVE * h.size)).forEach(p => {
      if (p.y <= tieY + 1e-6) return;
      const kp = (Math.hypot(p.x, p.z) + CLEAR * m - rt) / (p.y - tieY);
      if (kp > k) { k = kp; yc = p.y; }
    });
    /* over the widest petal the paper stands nearly straight up: a cone kept opening left a ring of paper round the heads */
    const rc = rt + k * (yc - tieY);
    const radiusAt = (y, a) => (y <= tieY ? base.radiusAt(y, a) : y <= yc ? rt + k * (y - tieY) : rc + UPRIGHT * (y - yc));
    return { ...base, radiusAt };
  }

  const meanSize = (flowers, R) => (flowers.length ? flowers.reduce((t, h) => t + h.size, 0) / flowers.length : .2 * R);

  /* everything that reads the paper's shape reads the hugging cone: the greenery seated against the wider fitted cone
     stood outside the sheets, its stem down their face (eucalyptus on Для мамы, gypsophila on Признание) */
  const shapeOf = root.wrapGeomShapeOf, hugged = new WeakMap();
  if (typeof shapeOf === 'function') root.wrapGeomShapeOf = (heads, R) => {
    const o = shapeOf(heads, R), flowers = heads.filter(h => !h.filler);
    if (!flowers.length) return o;
    /* and no sprig hangs from under the sheets (hang off): hung past them, its stem and leaves lay on their face */
    if (!hugged.has(o)) hugged.set(o, { ...o, shape: { ...hugCone(o.shape, flowers, meanSize(flowers, R)), hang: 0 } });
    return hugged.get(o);
  };

  /* the sheets' top and their outer face for a seated bunch, as the greenery is placed against them (tests read these) */
  const geomOf = (heads, R) => ({ shape: wrapGeomShapeOf(heads, R).shape, m: meanSize(heads.filter(h => !h.filler), R) });
  root.paperSheetsGeom = {
    topAt: (heads, R, a) => { const { shape, m } = geomOf(heads, R); return paperTop(shape, m, a); },
    wallAt: (heads, R, y, a) => outerWall(geomOf(heads, R).shape, R, y, a),
  };

  /* the flowers sit deeper in the paper, as the owner showed with the point on ?tune=1 (2026-12-07): × R by the count of
     flowers, straight between the counts the owner set; the paper stays where it is built for the flowers before they sink */
  const SINK_BY_COUNT = [[20, .15], [100, .06], [150, .08]];
  function sinkFor(n) {
    const pts = SINK_BY_COUNT;
    if (n <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (n <= pts[i][0]) {
      const [n0, s0] = pts[i - 1], [n1, s1] = pts[i];
      return s0 + (s1 - s0) * (n - n0) / (n1 - n0);
    }
    return pts[pts.length - 1][1];
  }
  /* a kind the owner set apart: tulips stand nearly as they are (Сладкое утро, 9 tulips: 0.02 R, 2026-12-07). The rest by
     the count; a mixed bunch sinks by the mean of its flowers */
  const SINK_BY_KIND = [[/^tulip/, .02]];
  function sinkOf(flowers) {
    const byCount = sinkFor(flowers.length);
    const each = flowers.map(h => (SINK_BY_KIND.find(([re]) => re.test(h.kind)) || [null, byCount])[1]);
    return each.reduce((t, x) => t + x, 0) / Math.max(1, each.length);
  }
  /* the lining's inner face (the innermost sheet, folds and curl left out) at a height and an angle */
  function innerWall(shape, R, y, a) {
    const edge = shape.edgeAt(a), up = Math.max(0, Math.min(1, (y - shape.tieY) / (edge - shape.tieY)));
    return shape.radiusAt(Math.min(y, edge), a) + LAYERS.inner.out * R * Math.sqrt(up) + Math.max(0, y - edge) * LAYERS.inner.flare;
  }
  const SINK_CLEAR = .01;   // × R: a sunk bloom's points keep this far inside the lining
  const SINK_PULLS = 4;     // passes pulling a bloom in (a point's angle and height change a little as it moves)
  /* how far a bloom's points stand out of the paper (≤ 0: none): under the sheets' top, past the lining */
  const TOP_BINS = 360;   // the sheets' top looked up round the bouquet, a degree a bin
  function outOf(h, shape, R, tops) {
    return wrapGeomHeadPoints([h]).reduce((most, p) => {
      const a = Math.atan2(p.z, p.x), bin = Math.round((a / (2 * Math.PI) + 1) * TOP_BINS) % TOP_BINS;
      if (p.y <= shape.tieY || p.y >= tops[bin]) return most;
      return Math.max(most, Math.hypot(p.x, p.z) - innerWall(shape, R, p.y, a) + SINK_CLEAR * R);
    }, -Infinity);
  }
  /* the flowers lowered into the paper built for them as they were: a bloom that would then stand through the sheets
     (the narrower cone lower down, a rim rose leant out) moves in toward the axis until it is inside. Greenery stays
     seated where it is. Not mutated: new objects for the flowers */
  function sinkFlowers(heads, R) {
    const flowers = heads.filter(h => !h.filler);
    if (!flowers.length) return heads;
    const { shape } = wrapGeomShapeOf(heads, R), m = meanSize(flowers, R), s = sinkOf(flowers) * R;
    const tops = Array.from({ length: TOP_BINS }, (_, i) => paperTop(shape, m, i / TOP_BINS * 2 * Math.PI));
    return heads.map(h => {
      if (h.filler) return h;
      let c = { ...h, head: { ...h.head, y: h.head.y - s } };
      /* a bloom well inside (its points within a head's size of its centre, the lining narrowest under it) is not walked:
         this runs on every frame of a drag */
      const r0 = Math.hypot(c.head.x, c.head.z), low = Math.max(shape.tieY, c.head.y - h.size);
      if (r0 + h.size + SINK_CLEAR * R < innerWall(shape, R, low, Math.atan2(c.head.z, c.head.x))) return c;
      for (let i = 0; i < SINK_PULLS; i++) {
        const over = outOf(c, shape, R, tops), r = Math.hypot(c.head.x, c.head.z);
        if (!(over > 0) || r < 1e-6) break;
        const k = Math.max(0, r - over) / r;
        c = { ...c, head: { ...c.head, x: c.head.x * k, z: c.head.z * k } };
      }
      return c;
    });
  }
  /* ?sink=0: the flowers as seated, not sunk (to compare) */
  if (q.get('sink') !== '0') root.paperSheetsSink = sinkFlowers;
  root.paperSheetsSinkFor = sinkFor;
  root.paperSheetsSinkOf = sinkOf;

  root.wrapGeomPaper = function (heads, R) {
    const flowers = heads.filter(h => !h.filler), m = meanSize(flowers, R);
    const shape = wrapGeomPaperShape(heads, R);   // the hugging cone (wrapGeomShapeOf above)
    const out = [];
    /* the outer sheets first: sheets[0] is read for the inside's shade (js/spiral-spike.js spiralSpikeShadeFrom) */
    for (let i = 0; i < LAYERS.outer.n; i++) out.push(sheet(shape, R, m, LAYERS.outer, i, OUTER_TURN));
    for (let i = 0; i < LAYERS.inner.n; i++) out.push(sheet(shape, R, m, LAYERS.inner, i, 0));
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
