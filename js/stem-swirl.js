/* The stems under the tie on the WebGL stage with the spiral layout, as a florist's hand-tied bouquet (the owner kept all
   three steps on 2026-12-07, «Оставляем все три»; on by default since then, each step has its own off switch, and
   ?spiral=0 turns them all off with the spiral). It reshapes wrapGeomStems' segments and adds to spiralSpikeStemMesh
   from spiralSpikePatch(); heads, paper and the stage are untouched.
   1. The twist (?swirl=0 turns it off): every stem leans the same way round the bunch, so below the ribbon they read as
      a twisted fan, not as straight spokes out of one point. A stem crosses the tie at its own place in the bundle (a
      ring as thick as the ribbon holds them); above the tie it runs straight from its head, inside the paper.
   2. The stalks (?stemform=0): each kind its own thickness, a slight bow under the tie, every foot cut at one height.
   3. The details (?stemdetail=0): rose thorn stubs and eucalyptus nodes, under the tie.
   Tests: tests/stem-swirl.test.js, tests/paper-stems-switches.test.js. */
(function (root) {
  const q = new URLSearchParams(root.location ? root.location.search : '');
  const on = k => q.get('spiral') !== '0' && q.get(k) !== '0';
  const SWIRL_ON = on('swirl'), FORM_ON = on('stemform'), DETAIL_ON = on('stemdetail');
  if (!SWIRL_ON && !FORM_ON && !DETAIL_ON) return;
  root.STEM_SWIRL = SWIRL_ON;
  root.STEM_FORM = FORM_ON;
  root.STEM_DETAIL = DETAIL_ON;
  const SWIRL = 70 * Math.PI / 180;   // how far back round the axis a stem crosses the tie from its straight-through place
  /* each stem's lean round the bunch under the tie, off the plumb, by how many stems it has: a small bunch stands nearly
     straight, a big one twists more and opens wider at the foot (the owner's idea, 2026-12-07). From LEAN_FEW at FEW
     stems to LEAN_MANY at MANY, along the log of the count, in degrees */
  const FEW = 5, MANY = 51, LEAN_FEW = 8, LEAN_MANY = 22;
  const leanDeg = n => LEAN_FEW + (LEAN_MANY - LEAN_FEW) * Math.max(0, Math.min(1, Math.log(n / FEW) / Math.log(MANY / FEW)));
  root.stemSwirlLeanDeg = leanDeg;
  const BUNDLE = .9;                     // the bundle's radius at the tie, × the ribbon's (WRAP_GEOM_TIE_R)

  /* a stalk's thickness by its kind, × the spike's flower stem (a rose's, 3.4): from what florists' stems measure across,
     a rose's 6–8 mm, a sunflower's twice that, lavender's a third */
  const THICK = { rose: 1, peony: 1.2, sunflower: 1.75, tulip: 1.25, gerbera: 1.05, chrysanthemum: .85, carnation: .75,
    daisy: .6, lavender: .45, gypsophila: .6, eucalyptus: .7 };
  const ROSE_STEM = 3.4;
  const BEND = .03;   // × the stem's length under the tie: how far its middle bows off the straight line, at most
  const LOW_SEGS = 6;              // segments under the tie, so the bow reads as a curve, not a kink
  const rand = (i, k) => { const t = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return t - Math.floor(t); };
  const typeOf = h => (h ? h.type || String(h.kind || '').split('_')[0] : '');
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

  let lastR = 120;   // the bunch's R the stems were last laid for: the mesh is built from their segments alone
  function reshape(segs, heads, R, footY) {
    lastR = R;
    const byStem = new Map();
    segs.forEach(s => { if (!byStem.has(s.stem)) byStem.set(s.stem, []); byStem.get(s.stem).push(s); });
    /* the stem whose head stands farthest off the axis sits at the bundle's rim at the tie */
    const tops = [...byStem.values()].map(list => Math.hypot(list[0].from.x, list[0].from.z));
    const farthest = Math.max(1e-6, ...tops), ring = BUNDLE * WRAP_GEOM_TIE_R * R;
    const out = [], lean = leanDeg(byStem.size) * Math.PI / 180;
    [...byStem.entries()].forEach(([stem, list], n) => {
      const pts = [list[0].from, ...list.map(s => s.to)];
      const tieAt = pts.length - 3;   // spiralStems: head … tie, the middle below it, the foot
      const tie = pts[tieAt], foot = pts[pts.length - 1], start = pts[0];
      let at = tie, toe = foot;
      if (SWIRL_ON) {
        /* at the tie a little back round the axis, at its foot pushed on round it by its lean: every stem leans the same
           way round the bunch. Turned round the axis alone (70°) the feet moved a few degrees off the plumb, not seen */
        const a0 = Math.atan2(foot.z - tie.z, foot.x - tie.x), rho = ring * Math.sqrt(tops[n] / farthest);
        at = { x: tie.x + Math.cos(a0 - SWIRL / 2) * rho, y: tie.y, z: tie.z + Math.sin(a0 - SWIRL / 2) * rho };
        const side = Math.tan(lean) * (tie.y - foot.y);
        toe = { x: foot.x - Math.sin(a0) * side, y: foot.y, z: foot.z + Math.cos(a0) * side };
      }
      if (FORM_ON) toe = { ...toe, y: footY };   // cut level: the spike staggered the feet by stem
      const upper = list.slice(0, tieAt).map((s, j) => ({ ...s, from: lerp(start, at, j / tieAt), to: lerp(start, at, (j + 1) / tieAt) }));
      const width = FORM_ON ? ROSE_STEM * (THICK[typeOf(heads[stem])] || (list[0].width < ROSE_STEM ? .6 : 1)) : list[0].width;
      const low = list[tieAt], last = list[list.length - 1];
      let lower;
      if (FORM_ON) {
        /* a bow across the stem, its size and side its own */
        const len = Math.hypot(toe.x - at.x, toe.y - at.y, toe.z - at.z), sag = BEND * len * (.4 + .6 * rand(stem, 1));
        const a = rand(stem, 2) * 2 * Math.PI, bx = Math.cos(a), bz = Math.sin(a);
        const pt = t => { const p = lerp(at, toe, t), b = 4 * t * (1 - t) * sag; return { x: p.x + bx * b, y: p.y, z: p.z + bz * b }; };
        lower = [...Array(LOW_SEGS)].map((_, j) => ({ ...(j === LOW_SEGS - 1 ? last : low), from: pt(j / LOW_SEGS), to: pt((j + 1) / LOW_SEGS) }));
      } else {
        const mid = lerp(at, toe, .5);
        lower = [{ ...low, from: at, to: mid }, { ...last, from: mid, to: toe }];
      }
      const type = typeOf(heads[stem]);
      out.push(...upper.map(s => ({ ...s, width, type })), ...lower.map(s => ({ ...s, width, type, low: true })));
    });
    return out;
  }

  /* step 3: what a kind's stalk shows close up, under the tie. A rose's thorns are
     stripped by the florist: short stubs are left, darker than the stalk. Eucalyptus has a node where each pair of
     leaves was: a little ring thicker than the stalk. Each a small mesh of its own, appended to the stems' tube */
  const THORNS = [3, 5], THORN_H = .9, THORN_W = .55, THORN_DARK = .55;    // a stem's stubs; height and base × the stalk's radius; its green × this
  const NODE_EVERY = .16, NODE_W = 1.28, NODE_LEN = 1.1;   // × R apart; radius and length × the stalk's radius
  const STUB_SIDES = 6, RING_SIDES = 12;
  const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const unit = p => { const l = Math.hypot(p.x, p.y, p.z) || 1; return { x: p.x / l, y: p.y / l, z: p.z / l }; };
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const add = (p, d, k) => ({ x: p.x + d.x * k, y: p.y + d.y * k, z: p.z + d.z * k });

  /* the point a share `t` along a polyline, and its direction there */
  function along(pts, t) {
    const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y, p.z - pts[i].z));
    let left = t * lens.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lens.length; i++) {
      if (left <= lens[i] || i === lens.length - 1) {
        const k = Math.min(1, left / (lens[i] || 1));
        return { p: { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k, z: pts[i].z + (pts[i + 1].z - pts[i].z) * k },
          d: unit({ x: pts[i + 1].x - pts[i].x, y: pts[i + 1].y - pts[i].y, z: pts[i + 1].z - pts[i].z }) };
      }
      left -= lens[i];
    }
    return { p: pts[0], d: { x: 0, y: -1, z: 0 } };
  }

  /* where each stub and node sits on the stalks under the tie, and how it is turned */
  function detailParts(segs, R) {
    const parts = [];
    const byStem = new Map();
    segs.filter(s => s.low).forEach(s => { if (!byStem.has(s.stem)) byStem.set(s.stem, []); byStem.get(s.stem).push(s); });
    byStem.forEach((list, stem) => {
      const type = list[0].type, r = list[0].width, color = list[0].color || '#5f7a43';
      const pts = [list[0].from, ...list.map(s => s.to)];
      const len = pts.slice(1).reduce((t, p, i) => t + Math.hypot(p.x - pts[i].x, p.y - pts[i].y, p.z - pts[i].z), 0);
      if (type === 'rose') {
        const n = THORNS[0] + Math.floor(rand(stem, 5) * (THORNS[1] - THORNS[0] + 1));
        for (let k = 0; k < n; k++) {
          /* spread down the stalk, clear of the ribbon and the cut */
          const { p, d } = along(pts, .15 + .7 * (k + rand(stem, 10 + k)) / n);
          const side0 = unit(cross(d, Math.abs(d.y) < .9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }));
          const a = rand(stem, 20 + k) * 2 * Math.PI, side1 = cross(d, side0);
          const out = unit(add(add({ x: 0, y: 0, z: 0 }, side0, Math.cos(a)), side1, Math.sin(a)));
          parts.push({ stem, type, part: 'thorn', at: p, d, out, r, color });
        }
      }
      /* a node every NODE_EVERY of R: a stalk too long for them (a broken layout) gets none, not a hang */
      if (type === 'eucalyptus' && len < MAX_STALK * R) {
        const every = NODE_EVERY * R, n = Math.floor(len / every);
        for (let k = 1; k <= n; k++) {
          const t = (k - .5 + .3 * (rand(stem, 30 + k) - .5)) * every / len;
          if (t < .08 || t > .95) continue;
          const { p, d } = along(pts, t);
          parts.push({ stem, type, part: 'node', at: p, d, r, color });
        }
      }
    });
    return parts;
  }
  const MAX_STALK = 10;   // × R
  root.stemDetailParts = (segs, R) => detailParts(segs, R).map(({ stem, type, part, at }) => ({ stem, type, part, at }));

  function details(segs, R) {
    const pos = [], col = [], uv = [], idx = [];
    detailParts(segs, R).forEach(({ part, at: p, d, out, r, color }) => {
      const green = linear(color);
      if (part === 'thorn') {
        const base = add(p, out, r * .85), tip = add(add(p, out, r * (.85 + THORN_H)), d, r * .35);   // a stub leans down a little
        const e1 = d, e2 = cross(out, d), c = green.map(g => g * THORN_DARK), first = pos.length / 3;
        for (let q = 0; q < STUB_SIDES; q++) {
          const u = q / STUB_SIDES * 2 * Math.PI, w = r * THORN_W;
          const b = add(add(base, e1, Math.cos(u) * w), e2, Math.sin(u) * w);
          pos.push(b.x, b.y, b.z); col.push(...c); uv.push(0, 0);
        }
        pos.push(tip.x, tip.y, tip.z); col.push(...c); uv.push(0, 0);
        for (let q = 0; q < STUB_SIDES; q++) idx.push(first + q, first + (q + 1) % STUB_SIDES, first + STUB_SIDES);
        return;
      }
      const e1 = unit(cross(d, Math.abs(d.y) < .9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })), e2 = cross(d, e1);
      const first = pos.length / 3;
      /* a short barrel: the stalk's radius at its ends, NODE_W of it in the middle */
      [[-.5, 1], [0, NODE_W], [.5, 1]].forEach(([at, w]) => {
        const c0 = add(p, d, at * NODE_LEN * r);
        for (let q = 0; q < RING_SIDES; q++) {
          const u = q / RING_SIDES * 2 * Math.PI, b = add(add(c0, e1, Math.cos(u) * r * w), e2, Math.sin(u) * r * w);
          pos.push(b.x, b.y, b.z); col.push(...green); uv.push(q / RING_SIDES, at);
        }
      });
      for (let ring = 0; ring < 2; ring++) for (let q = 0; q < RING_SIDES; q++) {
        const a0 = first + ring * RING_SIDES + q, a1 = first + ring * RING_SIDES + (q + 1) % RING_SIDES;
        idx.push(a0, a0 + RING_SIDES, a1, a1, a0 + RING_SIDES, a1 + RING_SIDES);
      }
    });
    if (!idx.length) return [];
    return [{ positions: new Float32Array(pos), colors: new Float32Array(col), uvs: new Float32Array(uv), indices: new Uint32Array(idx) }];
  }

  const patch = root.spiralSpikePatch;
  if (typeof patch === 'function') root.spiralSpikePatch = function () {
    const before = root.wrapGeomStems;
    patch.apply(this, arguments);
    /* only the spiral's stems (head, tie, middle, foot): with ?spiral=0 the app's own are left alone */
    const stems = root.wrapGeomStems;
    if (typeof stems === 'function' && stems !== before) {
      root.wrapGeomStems = (heads, R, footY = WRAP_GEOM_STEM_BOTTOM * R) => reshape(stems(heads, R, footY), heads, R, footY);
    }
    const mesh = root.spiralSpikeStemMesh;
    if (DETAIL_ON && typeof mesh === 'function') {
      /* the tube is given segments only: the details take the R the stems were last laid for */
      root.spiralSpikeStemMesh = segs => [...mesh(segs), ...details(segs, lastR)];
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
