/* The 3D bouquet stage: the same interface as createScene (js/scene.js), with the layout in 3D. Each stem is a direction
   from the binding (az, tilt in degrees, js/dome.js); heads settle by js/physics.js; js/camera.js projects them for the
   side and the top view. Drawing stays with createScene: each stem is handed over with its screen place and depth in both
   views (s.screen), so the two views are always one bouquet. The state keeps only {id, kind, rot, manual, az, tilt}.
   Classic script in an IIFE (its helpers stay private, see tests/scripts.test.js); module.exports in Node tests. */

(function (root, globals) {
  const inNode = !globals;
  const { DOME_TILT_MAX, DOME_CAP, domeHeadSize, domeRadius, domeStemLength, domeHead, domeDir, domeAngles, camProject, camScreenToDome, camFrontHalf, camFacing, camVisibleShares, CAM_BIND,
    physSolve, physNear, physMinGap, PHYS_FILLER_RIM, interleave, spiralRadii, createScene, shotPose, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow } = globals
    || { ...require('./dome.js'), ...require('./camera.js'), ...require('./physics.js'), ...require('./layout.js'), ...require('./shot.js'), ...require('./wrap3d.js'),
      createScene: require('./scene.js').createScene };
  const { rng } = root.ART;   // js/art.js; in Node it is loaded by js/scene.js above

  const DEG = 180 / Math.PI, GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const START_TILT = 80;       // the outermost flower's lean on the starting spiral, before the dome closes up
  const FILLER_TILT = Math.min(DOME_TILT_MAX, 84);     // greenery starts just outside the flowers; physics tucks it under their outer ring
  /* visibility rule (stage 3 spec): from above every flower head at least this much; the dome is dense, heads overlap and
     the back of it hides from the side, as in a real big bouquet (the old 50–60% rule spread the flowers apart) */
  const SEEN_TOP = .35, BIG_BOUQUET = 25;
  const PULLS = [1, .6, .3];   // a dome too tight to show every flower is gathered less hard
  const LOCAL_ROUNDS = 60;
  /* old flat layout → direction (js/scene.js: dome centre 200,205, squash .62, plan radius up to about 150) */
  const LEGACY_CX = 200, LEGACY_CY = 205, LEGACY_SQUASH = .62, LEGACY_REACH = 150;

  const round1 = v => Math.round(v * 10) / 10 + 0;
  const hasAngles = s => Number.isFinite(s.az) && Number.isFinite(s.tilt);

  /* opts.tiltMax: the steepest a flower may lean, degrees (default DOME_TILT_MAX, the old dome). A lower one, like the
     WebGL stage's 68°, is a steeper bundle: the start leans and the radius's cap follow it, so the same flowers still fit */
  function createScene3d(catalog, opts = {}) {
    const tiltMax = opts.tiltMax == null ? DOME_TILT_MAX : opts.tiltMax;
    const scale = tiltMax / DOME_TILT_MAX;
    const startTilt = START_TILT * scale, fillerTilt = FILLER_TILT * scale;
    /* opts.headPow: how much big heads are softened (js/dome.js domeHeadSize); the WebGL stage draws them closer to their
       real centimetres. It sizes the dome's radius and the physics too, so heads neither overlap nor gape */
    const headPow = opts.headPow == null ? undefined : opts.headPow;
    const inner = createScene(catalog, { headSize: kind => domeHeadSize(catalog.kinds[kind], headPow) });   // heads by centimetres
    const { kinds } = catalog;
    const headR = s => inner.headSize(s.kind) / 2;
    /* every place depends on the dome's radius, which follows the bouquet's flowers (js/dome.js domeRadius): each function
       that sees the bouquet works it out once and hands it on */
    const radiusOf = list => domeRadius(list.filter(s => !kinds[s.kind].filler).map(s => inner.headSize(s.kind)), DOME_CAP * scale);
    const lenOf = (s, R) => domeStemLength(kinds[s.kind], R);

    /* a stem from the old flat layout gets the direction of its place in plan */
    function legacyAngles(s) {
      const px = (Number.isFinite(s.x) ? s.x : LEGACY_CX) - LEGACY_CX;
      const pz = ((Number.isFinite(s.y) ? s.y : LEGACY_CY) + (s.lift || 0) - LEGACY_CY) / LEGACY_SQUASH;
      const r = Math.min(1, Math.hypot(px, pz) / LEGACY_REACH);
      return { az: r ? round1((Math.atan2(pz, px) * DEG + 360) % 360) : 0, tilt: round1(startTilt * r) };
    }
    /* the state's stem: its direction, nothing drawn */
    function clean(s) {
      const { x, y, lift, screen, ...rest } = s;
      return hasAngles(s) ? rest : { ...rest, ...legacyAngles(s) };
    }
    const place = (s, view, R) => camProject(domeHead(s, kinds[s.kind], R), view);
    /* the photo a head is drawn with in each view (js/shot.js), for kinds with v2 views; the rest keep the old drawing */
    const shotOf = (s, view) => shotPose(clean(s), kinds[s.kind], view).shot;
    function lookOf(s, view) {
      const { shot, rotate } = shotPose(s, kinds[s.kind], view);
      return { ...kinds[s.kind].views[shot], shot, rotate };
    }
    /* how tall a head is drawn for its width from the side: the shot's own measured box; greenery and kinds without
       views as in createScene (bloomAspect); from above every bloom counts as round */
    function drawnAspect(s, view) {
      const k = kinds[s.kind];
      if (view === 'top') return 1;
      if (!k.views || k.filler) return inner.bloomAspect(s.kind);
      const v = k.views[shotOf(s, view)];
      return v.h / v.w;
    }
    function withScreen(s, R) {
      const c = clean(s), side = place(c, 'side', R), top = place(c, 'top', R);
      const look = kinds[c.kind].views ? { look: { side: lookOf(c, 'side'), top: lookOf(c, 'top') } } : {};
      return { ...c, x: Math.round(side.x), y: Math.round(side.y), lift: 0, screen: { side, top }, ...look };
    }

    const bodyOf = (s, fixed, R) => ({ ...domeHead(s, kinds[s.kind], R), r: headR(s), len: lenOf(s, R), filler: Boolean(kinds[s.kind].filler), fixed });
    /* solved bodies back to stems; a stem whose direction did not change stays the same object */
    function fromBodies(list, out) {
      return list.map((s, i) => {
        const a = domeAngles(out[i]), az = round1(a.az), tilt = round1(a.tilt);
        return az === s.az && tilt === s.tilt ? s : { ...s, az, tilt };
      });
    }

    function seenEnough(list) {
      const R = radiusOf(list);
      const flowers = list.filter(s => !kinds[s.kind].filler);
      // from above, in the shape drawn (drawnAspect); from the side the back row and the bottom hide, as in a real bouquet
      const shares = camVisibleShares(flowers.map(s => ({ ...place(s, 'top', R), r: headR(s), aspect: drawnAspect(s, 'top') })));
      return flowers.every((_, i) => shares[i] >= SEEN_TOP);
    }

    /* the whole dome settles (hand-placed buds stay); after a drop only the moved bud's neighbours make room */
    function settle(stems, movedId = null) {
      const list = stems.map(clean), R = radiusOf(list);
      const moved = list.findIndex(s => s.id === movedId);
      if (moved < 0) {
        let out = list;
        for (const pull of PULLS) {
          out = fromBodies(list, physSolve(list.map(s => bodyOf(s, s.manual, R)), { gather: true, pull, tiltMax }));
          if (seenEnough(out)) break;
        }
        return out;
      }
      const bodies = list.map(s => bodyOf(s, false, R)), near = new Set(physNear(bodies, moved));
      const solveFree = () => physSolve(bodies.map((b, i) => ({ ...b, fixed: i === moved || !near.has(i) })), { gather: false, rounds: LOCAL_ROUNDS, tiltMax });
      let solved = solveFree();
      /* opts.spreadSettle (the WebGL stage): the neighbours pushed out may still sink into heads that were held still;
         those are freed too and the push solved again, a ring further each pass */
      for (let pass = 0; opts.spreadSettle && pass < SPREAD_PASSES; pass++) {
        const grew = sunkInto(solved).filter(i => i !== moved && !near.has(i));
        if (!grew.length) break;
        grew.forEach(i => near.add(i));
        solved.forEach((b, i) => { bodies[i] = { ...bodies[i], x: b.x, y: b.y, z: b.z }; });
        solved = solveFree();
      }
      return fromBodies(list, solved);
    }

    /* the heads that sink into a neighbour past the physics allowance (js/physics.js physMinGap) */
    const SPREAD_PASSES = 3, SUNK_SLACK = .5;
    function sunkInto(bodies) {
      const out = new Set();
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < physMinGap(a, b) - SUNK_SLACK) { out.add(i); out.add(j); }
      }
      return [...out];
    }

    /* how much paper shows between the flower heads from above, inside the bouquet (its inner OPEN_REACH): heads are
       columns (js/physics.js), so their plan discs are what the customer sees */
    const OPEN_REACH = .8, OPEN_STEP = 4;
    function openShare(list) {
      const R = radiusOf(list);
      const heads = list.filter(s => !kinds[s.kind].filler).map(s => ({ ...domeHead(s, kinds[s.kind], R), r: headR(s) }));
      const reach = Math.max(0, ...heads.map(h => Math.hypot(h.x, h.z))) * OPEN_REACH;
      let all = 0, open = 0;
      for (let x = -reach; x <= reach; x += OPEN_STEP) for (let z = -reach; z <= reach; z += OPEN_STEP) {
        if (Math.hypot(x, z) > reach) continue;
        all++;
        if (!heads.some(h => Math.hypot(x - h.x, z - h.z) < h.r)) open++;
      }
      return all ? open / all : 0;
    }

    /* flowers on a golden-angle spiral from the dome's centre outwards, each kind mixed through the dome (js/layout.js
       interleave); greenery evenly round the rim; then the dome closes up. The spiral's start decides the packing: a ring
       closed round an empty centre stays so (the pull to the axis squeezes it evenly), and big heads round a small one
       leave gaps. A bouquet up to BIG_BOUQUET stems is laid both ways — the biggest (focal) flower in the centre, or the
       mixed order — and keeps the one with less paper showing from above; a big one, the focal start only (time) */
    function arrange(stems, seed) {
      const r = rng(seed * 9973), offset = r() * Math.PI * 2;
      const list = stems.map(clean);
      const free = list.filter(s => !s.manual);
      const flowers = free.filter(s => !kinds[s.kind].filler), fillers = free.filter(s => kinds[s.kind].filler);
      const mixed = interleave(flowers.map(s => s.kind), seed).map(i => flowers[i]);
      const focal = mixed.reduce((best, s, i) => (inner.headSize(s.kind) > inner.headSize(mixed[best].kind) ? i : best), 0);
      const starts = !mixed.length ? [[]] : [[mixed[focal], ...mixed.filter((_, i) => i !== focal)], ...(list.length <= BIG_BOUQUET && focal ? [mixed] : [])];
      const fillerPlaces = fillers.map((s, i) => [s.id, { az: round1(((offset + (i + .5) * 2 * Math.PI / fillers.length) * DEG) % 360), tilt: fillerTilt }]);
      const laid = starts.map(order => {
        const radii = spiralRadii(order.map(s => inner.headSize(s.kind)));
        const placed = new Map([...order.map((s, i) => [s.id, { az: round1(((i * GOLDEN + offset) * DEG) % 360),
          tilt: i ? round1(startTilt * radii[i]) : 0 }]), ...fillerPlaces]);
        return settle(list.map(s => (placed.has(s.id) ? { ...s, ...placed.get(s.id) } : s)));
      });
      return laid.length > 1 && openShare(laid[1]) < openShare(laid[0]) ? laid[1] : laid[0];
    }

    /* one flower in or out changes the bouquet as it stands, not a re-arranged dome (as createScene insert/remove) */
    const RIM_SHARE = .6;       // stems leaning at least this share of the outermost one form the rim
    const GAP_PULL = .5;        // the buds round a gap are gathered this hard to close it
    const GAP_REACH = 1.4;      // ...and only those this close (× the two radii): in a round, tight dome 1.6 reached half the bouquet
    const rimTilt = list => Math.max(startTilt / 2, ...list.filter(s => !kinds[s.kind].filler).map(s => s.tilt));
    /* the middle of the widest gap between the rim's stems, going round */
    function widestGap(list, rim) {
      const azs = list.filter(s => s.tilt >= rim * RIM_SHARE).map(s => s.az).sort((a, b) => a - b);
      if (!azs.length) return 0;
      let best = { from: azs.at(-1), size: azs[0] + 360 - azs.at(-1) };
      azs.slice(1).forEach((az, i) => { if (az - azs[i] > best.size) best = { from: azs[i], size: az - azs[i] }; });
      return (best.from + best.size / 2) % 360;
    }
    /* a flower in or out changes the dome's radius (radiusOf); the other heads keep their places in plan, their stems
       just lean less or more. Kept at their angles, every head slid out with a growing radius and paper showed between
       all of them once a bouquet was built up with the + button */
    function keptInPlan(list, from, to) {
      if (from === to) return list;
      const most = Math.sin(tiltMax / DEG);
      return list.map(s => {
        const tilt = round1(Math.asin(Math.min(most, Math.sin(s.tilt / DEG) * from / to)) * DEG);
        return tilt === s.tilt ? s : { ...s, tilt };
      });
    }
    /* after a flower goes in or out the florist's hand closes the bunch again: the whole dome is drawn a little to its
       axis, each head where it was (no new spiral), buds placed by hand stay */
    function squeezed(list) {
      const R = radiusOf(list);
      return fromBodies(list, physSolve(list.map(s => bodyOf(s, s.manual, R)), { gather: true, pull: GAP_PULL, rounds: LOCAL_ROUNDS, tiltMax }));
    }
    /* a new flower at the rim, in its widest gap; its neighbours make room, then the bunch closes up */
    function insert(stems, stem) {
      if (!stems.length) return arrange([stem], 1);
      const before = stems.map(clean), fresh = clean(stem);
      const list = keptInPlan(before, radiusOf(before), radiusOf([...before, fresh]));
      const rim = rimTilt(list), filler = kinds[stem.kind].filler;
      const placed = { ...fresh, az: round1(widestGap(list, rim)), tilt: round1(filler ? Math.min(tiltMax, rim + 6) : rim) };
      return squeezed(settle([...list, placed], placed.id));
    }
    /* a flower taken out: the buds around the gap lean in to close it, the rest of the bouquet stays as it was */
    function remove(stems, id) {
      const gone = stems.find(s => s.id === id), all0 = stems.map(clean);
      if (!gone || all0.length < 2) return all0.filter(s => s.id !== id);
      const R = radiusOf(all0.filter(s => s.id !== id));
      const kept = keptInPlan(all0, radiusOf(all0), R);
      const rest = kept.filter(s => s.id !== id), all = [...rest, kept.find(s => s.id === id)].map(s => bodyOf(s, false, R));
      const near = new Set(physNear(all, rest.length, GAP_REACH));
      const bodies = rest.map((s, i) => ({ ...all[i], fixed: s.manual || !near.has(i) }));
      return squeezed(fromBodies(rest, physSolve(bodies, { gather: true, pull: GAP_PULL, rounds: LOCAL_ROUNDS, tiltMax })));
    }

    /* the side of the dome a bud stands on, seen from the side: one at the back is moved over the back, not pulled
       through the dome to the front (camScreenToDome's near side) */
    const atBack = (s, view) => view === 'side' && camFacing(s, 'side') < 0;
    const underPoint = (s, x, y, view, R) => camScreenToDome(x, y, view, lenOf(s, R), atBack(s, view));

    /* a bud under the finger: on the dome shell, hand-placed, its neighbours make room at once */
    function drag(stems, id, x, y, view) {
      const s = stems.find(t => t.id === id);
      if (!s) return stems;
      const a = underPoint(clean(s), x, y, view, radiusOf(stems.map(clean)));
      const list = stems.map(t => (t.id === id ? { ...clean(t), az: round1(a.az), tilt: round1(a.tilt), manual: true } : t));
      return settle(list, id);
    }
    /* a bud put at a direction in degrees (the WebGL stage drags on the sphere itself): capped at tiltMax, neighbours make room */
    function dragTo(stems, id, az, tilt) {
      if (!stems.some(t => t.id === id)) return stems;
      const put = { az: round1(((az % 360) + 360) % 360), tilt: round1(Math.min(tiltMax, Math.max(0, tilt))), manual: true };
      return settle(stems.map(t => (t.id === id ? { ...clean(t), ...put } : t)), id);
    }
    /* an arrow-key step on screen; neighbours make room when the keys rest (settle) */
    function nudge(stems, id, dx, dy, view) {
      const s = stems.find(t => t.id === id);
      if (!s) return stems;
      const c = clean(s), R = radiusOf(stems.map(clean)), p = place(c, view, R), a = underPoint(c, p.x + dx, p.y + dy, view, R);
      return stems.map(t => (t.id === id ? { ...clean(t), az: round1(a.az), tilt: round1(a.tilt), manual: true } : t));
    }

    /* a bouquet laid out for the wider dome, opened in a steeper one: every lean is scaled by the same share, so the order
       and the neighbours stay as they were and nothing is re-arranged. Within tiltMax already, it is the same array */
    function steepen(stems) {
      const flowers = stems.filter(s => !kinds[s.kind].filler);
      const most = Math.max(...flowers.map(s => s.tilt));
      const fillerMax = tiltMax + PHYS_FILLER_RIM;   // greenery may lean past the flowers, as physics lets it
      const capped = s => (kinds[s.kind].filler && s.tilt > fillerMax ? { ...s, tilt: fillerMax } : s);
      if (!(most > tiltMax)) return stems.some(s => capped(s) !== s) ? stems.map(capped) : stems;
      return stems.map(s => capped({ ...s, tilt: round1(s.tilt * tiltMax / most) }));
    }

    /* what a renderer needs to build the bouquet: the dome's radius and, for every stem, where its head is and which way
       its stem points; the same places toView projects (js/camera.js) */
    function layout3d(stems) {
      const list = stems.map(clean), R = radiusOf(list);
      return { R, heads: list.map(s => ({ id: s.id, kind: s.kind, head: domeHead(s, kinds[s.kind], R), dir: domeDir(s.az, s.tilt),
        size: inner.headSize(s.kind), filler: Boolean(kinds[s.kind].filler) })) };
    }

    /* the wrap photo (js/wrap3d.js) for a bouquet in a wrap that has photos: its size follows the dome, kept while a bud is
       dragged; after a size change the old photo is handed over once more to fade out. Not stored in the state or the link */
    let lastWrap = null, lastSize = null;
    function wrapPhotoOf(state, dragging) {
      const w = catalog.wraps[state.wrap];
      if (!w || !w.views) { lastWrap = null; return null; }
      const list = state.stems.map(clean), R = radiusOf(list);
      const heads = list.filter(s => !kinds[s.kind].filler).map(s => ({ ...domeHead(s, kinds[s.kind], R), r: headR(s) }));
      const rim = { side: wrap3dRim(heads, 'side'), top: wrap3dRim(heads, 'top') };
      const same = lastWrap === state.wrap;
      const size = wrap3dPick(w.views, rim.side ? rim.side.r : NaN, dragging && same ? lastSize : null);
      const prev = same && lastSize && lastSize !== size ? lastSize : null;
      lastWrap = state.wrap; lastSize = size;
      const both = key => ({ side: wrap3dPlace(w.views, key, 'side', rim.side), top: wrap3dPlace(w.views, key, 'top', rim.top) });
      const now = both(size), rb = catalog.ribbons[state.ribbon];
      return { size, ...now, bow: rb && rb.views ? wrap3dBow(rb.views, now.side) : null, prev: prev ? both(prev) : null };
    }

    return {
      ...inner,
      arrange, settle, insert, remove, drag, dragTo, nudge, steepen, layout3d, shotOf, drawnAspect,
      /* only a bouquet with old flat stems settles; one already in 3D is the customer's layout as it was */
      fromLegacy: stems => {
        const list = stems.every(hasAngles) ? stems.map(clean) : settle(stems.map(clean));
        return tiltMax < DOME_TILT_MAX ? steepen(list) : list;
      },
      /* stems: the bouquet the stem stands in (its dome's radius); alone it is a bouquet of one */
      toView: (s, view, stems = [s]) => place(clean(s), view, radiusOf(stems.map(clean))),
      lean: (s, stems = [s]) => place(clean(s), 'side', radiusOf(stems.map(clean))).x - CAM_BIND.x,
      render: (state, selected, opts = {}) => {
        const R = radiusOf(state.stems.map(clean));
        const wrapPhoto = wrapPhotoOf(state, Boolean(opts.dragging));
        return inner.render({ ...state, stems: state.stems.map(s => withScreen(s, R)), ...(wrapPhoto ? { wrapPhoto } : {}) }, selected);
      },
      headBoxes: (stems, view) => { const R = radiusOf(stems.map(clean)); return inner.headBoxes(stems.map(s => withScreen(s, R)), view); },
      extents: stems => { const R = radiusOf(stems.map(clean)); return inner.extents(stems.map(s => withScreen(s, R))); },
    };
  }

  root.createScene3d = createScene3d;
  if (inNode) module.exports = { createScene3d };
})(typeof window !== 'undefined' ? window : globalThis,
  typeof module !== 'undefined' && module.exports ? null
    : { DOME_TILT_MAX, DOME_CAP, domeHeadSize, domeRadius, domeStemLength, domeHead, domeDir, domeAngles, camProject, camScreenToDome, camFrontHalf, camFacing, camVisibleShares, CAM_BIND,
      physSolve, physNear, physMinGap, PHYS_FILLER_RIM, interleave, spiralRadii, createScene, shotPose, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow });
