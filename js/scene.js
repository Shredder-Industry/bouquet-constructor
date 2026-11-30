/* The bouquet stage: the dome layout of the heads, seen from the side or from above.
   createScene(catalog) → {arrange, settle, toView, fromView, extents, headSize, ...}; catalog = {kinds, wraps, ribbons, gifts, library}
   with applyShop(LIBRARY, SHOP) from js/catalog.js. Pure: state in, positions out.
   Browser: needs art.js, layout.js, depth.js and weight.js loaded first. Classic script in an IIFE (its helpers stay
   private, see tests/scripts.test.js); module.exports in Node tests, see js/order.js. */

(function (root, globals) {
  const inNode = !globals;
  if (inNode) require('./art.js');   // sets globalThis.ART
  const { packRadius, spiralRadii, relaxHeads, nearHeads, relaxBounds, relaxOverlap, depthStyle, headCm } = globals
    || { ...require('./layout.js'), ...require('./depth.js'), ...require('./weight.js') };
  const { rng, DRAW, GIFT_DRAW } = root.ART;

  // ground points next to the bouquet: front-left, front-right, back-left, back-right
  const GIFT_SLOTS = {
    side:[{x:74,y:450},{x:328,y:458},{x:46,y:376},{x:356,y:384}],
    top: [{x:66,y:398},{x:334,y:398},{x:54,y:104},{x:346,y:104}],
  };
  const BIND = {x:200, y:400};
  const BOUNDS = {x0:30, x1:370, y0:40, y1:330};
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const SQUASH = .62;            // dome height / width in the side view
  const TOP_H = 440, TOP_CY = 220; // top-view canvas

  const HEAD_SVG_SIZE = 34;   // drawn heads are about this wide at scale 1
  const DOME_LIFT = 36;   // centre heads stand this much higher than the rim
  const FILLER_RING = .86, FILLER_RING_SPREAD = .12;   // greenery tucks into the gaps between the outer heads

  /* photo heads (side view only): bigger in the centre, smaller and leaning outwards at the edge */
  const PHOTO_HEAD_SCALE = 1.2;   // photo heads drawn larger than their library size
  const PHOTO_EDGE_SHRINK = .2, PHOTO_HALF_SPAN = 150;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function createScene({ kinds, gifts }) {
    const drawHead = kind => DRAW[kinds[kind].type](kinds[kind].pal || {});
    const drawGift = key => GIFT_DRAW[gifts[key].draw](gifts[key].pal || {});
    const headSize = kind => kinds[kind].photo ? kinds[kind].photo.size * PHOTO_HEAD_SCALE : HEAD_SVG_SIZE * (kinds[kind].scale || 1);

    /* flowers fill a dense spiral, biggest in the centre; greenery goes in a ring around the edge */
    function arrange(stems, seed) {
      const r = rng(seed * 9973);
      const auto = stems.filter(s => !s.manual);
      const main = auto.filter(s => !kinds[s.kind].filler)
        .map(s => ({s, key: (kinds[s.kind].tier || 0) * 1000 - headSize(s.kind) + r() * 20}))
        .sort((a, b) => a.key - b.key).map(o => o.s);
      const fillers = auto.filter(s => kinds[s.kind].filler);
      const sizes = main.map(s => headSize(s.kind));
      const rx = packRadius(sizes), ry = rx * SQUASH, radii = spiralRadii(sizes), offset = r() * Math.PI * 2;
      const place = (rad, th) => {
        const lift = Math.round(Math.max(0, 1 - rad * rad) * DOME_LIFT);
        return {x: clamp(Math.round(200 + rad * Math.cos(th) * rx), BOUNDS.x0, BOUNDS.x1),
          y: clamp(Math.round(205 + rad * Math.sin(th) * ry - lift), BOUNDS.y0, BOUNDS.y1), lift};
      };
      const placed = new Map([
        ...main.map((s, i) => [s.id, place(radii[i], i * GOLDEN + offset)]),
        ...fillers.map((s, i) => [s.id, place(FILLER_RING + r() * FILLER_RING_SPREAD, offset + (i + .5) * Math.PI * 2 / fillers.length)]),
      ]);
      return settle(stems.map(s => placed.has(s.id) ? {...s, ...placed.get(s.id)} : s));
    }

    /* how big a bud is actually drawn where it stands in the side view: photo heads shrink towards the edge (photoHead),
       flowers shrink with depth (deep). Depth is read against the bouquet's height before it settles: close enough. */
    function drawnRadius(stems, heads) {
      const ys = stems.map(s => s.y), top = Math.min(...ys), bottom = Math.max(...ys);
      return (i, x, y) => {
        const k = kinds[stems[i].kind];
        const edge = k.photo ? 1 - Math.min(1, Math.abs(x - BIND.x) / PHOTO_HALF_SPAN) * PHOTO_EDGE_SHRINK : 1;
        const depth = k.filler || bottom <= top ? 1 : depthStyle((bottom - y) / (bottom - top)).scale;
        return heads[i].r * edge * depth;
      };
    }

    /* buds settle so none hides another (js/layout.js relaxHeads). On arranging, the buds close up into a dome with no gaps
       between them and buds the customer placed by hand stay put;
       after a drop or a nudge only the bud just moved stays put, its neighbours make room. Heavier buds move less. */
    function settle(stems, movedId = null) {
      const heads = stems.map(s => ({x: s.x, y: s.y, r: headSize(s.kind) / 2, mass: headCm(kinds[s.kind]) ** 2}));
      const sizes = heads.map(h => h.r * 2);
      const bounds = relaxBounds(sizes), overlap = relaxOverlap(sizes);   // a big bouquet: a roomier dome, the frame zooms out
      const moved = stems.findIndex(s => s.id === movedId);
      const free = new Set(moved < 0 ? [] : nearHeads(heads, moved));
      const fixed = (s, i) => moved < 0 ? s.manual : i === moved || !free.has(i);
      // greenery is drawn in too, so it hugs the flowers instead of floating at the old rim; drawn first, it stays behind them
      const gather = moved < 0 && heads.length
        ? {x: BIND.x, y: heads.reduce((sum, h) => sum + h.y, 0) / heads.length, squash: SQUASH} : null;
      const out = relaxHeads(heads.map((h, i) => ({...h, fixed: fixed(stems[i], i)})), {bounds, overlap, gather,
        radius: drawnRadius(stems, heads)});
      return stems.map((s, i) => out[i].x === s.x && out[i].y === s.y ? s : {...s, x: out[i].x, y: out[i].y});
    }

    function extents(stems) {
      if (!stems.length) return {minX:140, maxX:260, minY:170, maxY:250};
      const xs = stems.map(s => s.x), ys = stems.map(s => s.y);
      return {minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys)};
    }

    /* the top view reuses the side layout: undo the dome's squash and lift to get a round plan */
    const toView = (s, view) => view === 'top'
      ? {x: s.x, y: clamp(TOP_CY + (s.y + (s.lift || 0) - 205) / SQUASH, 20, TOP_H - 20)}
      : {x: s.x, y: s.y};
    const fromView = (x, y, s, view) => view === 'top'
      ? {x, y: 205 + (clamp(y, 30, TOP_H - 30) - TOP_CY) * SQUASH - (s.lift || 0)}
      : {x, y};

    return {arrange, settle, drawnRadius, toView, fromView, extents, headSize, drawHead, drawGift,
      BIND, BOUNDS, TOP_H, TOP_CY, GIFT_SLOTS, PHOTO_HEAD_SCALE};
  }

  root.createScene = createScene;
  if (inNode) module.exports = { createScene };
})(typeof window !== 'undefined' ? window : globalThis,
  /* in the browser the other scripts' top-level names are shared globals, read here outside the IIFE (inside it their
     names are taken by its own consts); `const`s among them are not window properties */
  typeof module !== 'undefined' && module.exports ? null
    : { packRadius, spiralRadii, relaxHeads, nearHeads, relaxBounds, relaxOverlap, depthStyle, headCm });
