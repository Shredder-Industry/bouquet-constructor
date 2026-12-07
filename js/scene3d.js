/* The 3D bouquet stage: the same interface as createScene (js/scene.js), with the layout in 3D. Each stem is a direction
   from the binding (az, tilt in degrees, js/dome.js); the dome is laid by js/dome-pack.js; js/camera.js projects them for
   the side and the top view. Drawing stays with createScene: each stem is handed over with its screen place and depth in both
   views (s.screen), so the two views are always one bouquet. The state keeps only {id, kind, rot, manual, az, tilt}.
   Classic script in an IIFE (its helpers stay private, see tests/scripts.test.js); module.exports in Node tests. */

(function (root, globals) {
  const inNode = !globals;
  const { DOME_TILT_MAX, DOME_CAP, domeHeadSize, domeRadius, domeStemLength, domeHead, camProject, camScreenToDome, camFacing, CAM_BIND,
    domePack, domePackHeads, domePackRadius, domePackSphere, headPoseApply, headPoseScale, createScene, shotPose, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow,
    wrapGeomSeatGreens } = globals
    || { ...require('./dome.js'), ...require('./camera.js'), ...require('./dome-pack.js'), ...require('./head-pose.js'), ...require('./shot.js'), ...require('./wrap3d.js'),
      ...require('./wrap-geom.js'),
      createScene: require('./scene.js').createScene };

  const DEG = 180 / Math.PI;
  const START_TILT = 80;       // the outermost flower's lean in the old flat layout's plan (legacyAngles)
  /* the packing a saved bouquet or a link was laid with: one with another (or none) is re-laid when it opens (js/app.js).
     4: vertical stems, the heads packed on a flat cap (js/dome-pack.js DOME_PACK_CAP 30) */
  const LAYOUT_VERSION = 4;
  /* a drop (dropSwap): closer to where the bud came from than this share of its width is no move; a bud of its class
     further than this many of that bud's widths is too far to swap with */
  const DROP_STILL = .25, SWAP_REACH = 2;
  /* old flat layout → direction (js/scene.js: dome centre 200,205, squash .62, plan radius up to about 150) */
  const LEGACY_CX = 200, LEGACY_CY = 205, LEGACY_SQUASH = .62, LEGACY_REACH = 150;

  const round1 = v => Math.round(v * 10) / 10 + 0;
  const hasAngles = s => Number.isFinite(s.az) && Number.isFinite(s.tilt);
  const unitOf = s => ({ x: Math.sin(s.tilt / DEG) * Math.cos(s.az / DEG), y: Math.cos(s.tilt / DEG), z: Math.sin(s.tilt / DEG) * Math.sin(s.az / DEG) });
  /* degrees between two directions on the dome */
  function apart(a, b) {
    const p = unitOf(a), q = unitOf(b);
    return Math.acos(Math.max(-1, Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z))) * DEG;
  }

  /* opts.tiltMax: the steepest a flower may lean, degrees (default DOME_TILT_MAX, the old dome); the WebGL stage's 68° is
     the cap a dragged bud is held to (the packing's own cap is js/dome-pack.js DOME_PACK_CAP) */
  function createScene3d(catalog, opts = {}) {
    const tiltMax = opts.tiltMax == null ? DOME_TILT_MAX : opts.tiltMax;
    const scale = tiltMax / DOME_TILT_MAX;
    const startTilt = START_TILT * scale;
    /* opts.headPow: how much big heads are softened (js/dome.js domeHeadSize); the WebGL stage draws them closer to their
       real centimetres. The packing sizes heads the same way, so they neither overlap nor gape */
    const headPow = opts.headPow == null ? undefined : opts.headPow;
    const inner = createScene(catalog, { headSize: kind => domeHeadSize(catalog.kinds[kind], headPow) });   // heads by centimetres
    const { kinds } = catalog;
    /* opts.headScale: the WebGL heads drawn (and packed) this much smaller; the stems' length and the paper's scale stay
       those of full-size heads (layout3d's R), so smaller heads read smaller against the paper */
    const headScale = opts.headScale > 0 ? opts.headScale : 1;
    const fullSize = k => domeHeadSize(k, headPow);
    const packSize = k => fullSize(k) * headScale;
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

    /* the dome packing (js/dome-pack.js): fixed buds stay where they are; from: the bouquet as it stood, so the others
       go on from there (a stem not in it is new and starts in the widest gap of the rim); shift: a fresh dome's mix turned */
    /* a flower's own size factor (js/head-pose.js); greenery keeps its size */
    const scaleOf = s => (kinds[s.kind].filler ? 1 : headPoseScale(s.id));
    const pack = (list, fixed, from, shift = 0) => domePack(list, kinds, { headSize: packSize, scaleOf, fixed, shift, ...(from ? { from } : {}) }).stems;
    const manualIds = list => new Set(list.filter(s => s.manual).map(s => s.id));

    /* a fresh dome: the packing's spiral and gather, mixed kinds, greenery in the gaps and the collar. The seed turns the
       mixed order round (seed 1: as mixed), so «Перемешать» puts other kinds in the centre and the rings; the same seed
       always gives the same dome. Every bud is placed by the packing, so none stays hand-placed (an old save's or link's
       manual buds would otherwise be held fixed by the next insert) */
    function arrange(stems, seed) {
      return pack(stems.map(s => ({ ...clean(s), manual: false })), new Set(), null, Number.isFinite(seed) ? seed - 1 : 0);
    }
    /* one flower in: it starts in the widest gap of the rim, the others go on from where they stand, hand-placed buds stay */
    function insert(stems, stem) {
      if (!stems.length) return arrange([stem], 1);
      const before = stems.map(clean);
      return pack([...before, clean(stem)], manualIds(before), before);
    }
    /* one flower out: the others close the gap from where they stand, hand-placed buds stay */
    function remove(stems, id) {
      const before = stems.map(clean), rest = before.filter(s => s.id !== id);
      if (rest.length === before.length || !rest.length) return rest;
      return pack(rest, manualIds(rest), before);
    }

    /* the side of the dome a bud stands on, seen from the side: one at the back is moved over the back, not pulled
       through the dome to the front (camScreenToDome's near side) */
    const atBack = (s, view) => view === 'side' && camFacing(s, 'side') < 0;
    const underPoint = (s, x, y, view, R) => camScreenToDome(x, y, view, lenOf(s, R), atBack(s, view));
    /* the bud put at a direction, hand-placed; no other stem changes (the same objects) */
    const putAt = (stems, id, az, tilt) => stems.map(t => (t.id === id
      ? { ...clean(t), az: round1(((az % 360) + 360) % 360), tilt: round1(Math.min(tiltMax, Math.max(0, tilt))), manual: true } : t));

    /* a bud under the finger: on the dome shell, hand-placed; its neighbours wait for the drop (dropSwap) */
    function drag(stems, id, x, y, view) {
      const s = stems.find(t => t.id === id);
      if (!s) return stems;
      const a = underPoint(clean(s), x, y, view, radiusOf(stems.map(clean)));
      return putAt(stems, id, a.az, a.tilt);
    }
    /* a bud put at a direction in degrees (the WebGL stage drags on the sphere itself): capped at tiltMax, nobody else moves */
    function dragTo(stems, id, az, tilt) {
      return stems.some(t => t.id === id) ? putAt(stems, id, az, tilt) : stems;
    }
    /* an arrow-key step on screen; the bud is put down when the keys rest (dropSwap) */
    function nudge(stems, id, dx, dy, view) {
      const s = stems.find(t => t.id === id);
      if (!s) return stems;
      const c = clean(s), R = radiusOf(stems.map(clean)), p = place(c, view, R), a = underPoint(c, p.x + dx, p.y + dy, view, R);
      return putAt(stems, id, a.az, a.tilt);
    }

    /* a bud's width on the dome, degrees */
    const widthOf = (s, R) => packSize(kinds[s.kind]) * scaleOf(s) / R * DEG;
    /* the bud of the same class (flower or greenery) nearest to the dropped one, itself aside */
    function nearestLike(list, dropped) {
      const filler = Boolean(kinds[dropped.kind].filler);
      return list.filter(s => s.id !== dropped.id && Boolean(kinds[s.kind].filler) === filler)
        .reduce((best, s) => (!best || apart(s, dropped) < apart(best, dropped) ? s : best), null);
    }
    /* a bud put down (from: {az, tilt, manual?}, where its drag started): the nearest bud of its class takes its old
       place and it takes that bud's; both stay where the customer put them and the rest make room. Dropped where it
       started, or with no bud of its class within reach: it goes back to from */
    function dropSwap(stems, id, from) {
      const list = stems.map(clean), dropped = list.find(s => s.id === id);
      if (!dropped || !from) return stems;
      const R = domePackSphere(list, kinds, packSize, scaleOf), other = nearestLike(list, dropped);
      const still = apart(dropped, from) < DROP_STILL * widthOf(dropped, R);
      if (still || !other || apart(other, dropped) > SWAP_REACH * widthOf(other, R)) {
        const back = { az: from.az, tilt: from.tilt, manual: from.manual == null ? dropped.manual : from.manual };
        return stems.map(t => (t.id === id ? { ...clean(t), ...back } : t));
      }
      const swapped = list.map(s => (s.id === id ? { ...s, az: other.az, tilt: other.tilt, manual: true }
        : s.id === other.id ? { ...s, az: from.az, tilt: from.tilt, manual: true } : s));
      return pack(swapped, manualIds(swapped), swapped);
    }

    /* what a renderer needs to build the bouquet: the dome's radius and, for every stem, where its head is and which way
       it faces (js/dome-pack.js domePackHeads), then posed (js/head-pose.js: twist, lean, sink; seed turns the leans).
       In a wrap (opts.wrapped, unless false) the greenery is seated over the paper's edge (js/wrap-geom.js
       wrapGeomSeatGreens: lifted or drawn shorter, never out of the paper's side); without one it keeps its packed places */
    function layout3d(stems, opts = {}) {
      const seed = Number.isFinite(opts.seed) ? opts.seed : 1;
      const list = stems.map(clean), R = domePackRadius(list, kinds, fullSize, scaleOf);
      const posed = headPoseApply(domePackHeads(list, kinds, R, packSize, scaleOf, { place: opts.place }), seed);
      /* sphere: the packing sphere's radius, which turns a point under the finger into a stem's angles (js/pick.js) */
      const sphere = domePackSphere(list, kinds, packSize, scaleOf);
      if (opts.wrapped === false) return { R, sphere, heads: posed };
      /* the sheet paper (js/paper-sheets.js) is built for the flowers as seated (paperHeads); they are drawn sunk into it */
      const seated = wrapGeomSeatGreens(posed, R), sink = root.paperSheetsSink;
      return typeof sink === 'function' ? { R, sphere, heads: sink(seated, R), paperHeads: seated } : { R, sphere, heads: seated };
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
      LAYOUT_VERSION, arrange, insert, remove, drag, dragTo, nudge, dropSwap, layout3d, shotOf, drawnAspect,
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
    : { DOME_TILT_MAX, DOME_CAP, domeHeadSize, domeRadius, domeStemLength, domeHead, camProject, camScreenToDome, camFacing, CAM_BIND,
      domePack, domePackHeads, domePackRadius, domePackSphere, headPoseApply, headPoseScale, createScene, shotPose, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow,
      wrapGeomSeatGreens });
