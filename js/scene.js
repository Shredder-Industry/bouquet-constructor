/* The bouquet stage as SVG: the dome layout of the heads and the drawing (stems, heads, wrap, bow, gifts), seen from the
   side or from above. createScene(catalog) → {arrange, settle, render, headBoxes, toView, fromView, extents, headSize, ...};
   catalog = {kinds, wraps, ribbons, gifts, library} with applyShop(LIBRARY, SHOP) from js/catalog.js.
   Pure: render(state, selectedId) → {base, label, markup}; app.js keeps the state, the events and the panels.
   Browser: needs layout, depth, weight, wrap, bow, light and art.js loaded first. Classic script in an IIFE (its helpers stay
   private, see tests/scripts.test.js); module.exports in Node tests, see js/order.js. */

(function (root, globals) {
  const inNode = !globals;
  // art.js takes the shaded gifts from js/gift-art.js when they are loaded (in the browser they load first)
  if (inNode) { globalThis.GIFT_ART = globalThis.GIFT_ART || require('./gift-art.js').GIFT_ART; require('./art.js'); }   // sets globalThis.ART
  const { packRadius, spiralRadii, interleave, bedSprigs, relaxHeads, nearHeads, relaxBounds, relaxOverlap, rimSpot, depthStyle, stemCurve,
    headCm, headTilt, stemBow, bouquetLoad, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, bowSvg,
    lightFilterId, lightDefs, groundShadow, litBud, budShadow, stemSvg, stemLook, stemTail, bundleHalf, giftLayout, GIFT_BOXES } = globals
    || { ...require('./layout.js'), ...require('./depth.js'), ...require('./weight.js'), ...require('./wrap.js'),
      ...require('./bow.js'), ...require('./light.js'), ...require('./stem.js'), ...require('./gift-layout.js') };
  const { rng, DRAW, DRAW_TOP, ATTACH, DIRECTIONAL, GIFT_DRAW } = root.ART;

  // ground points next to the bouquet: front-left, front-right, back-left, back-right
  const GIFT_SLOTS = {
    side:[{x:74,y:450},{x:328,y:458},{x:46,y:376},{x:356,y:384}],
    top: [{x:60,y:432},{x:340,y:432},{x:50,y:100},{x:350,y:100}],   // corners, clear of a big dome now gifts are larger
  };
  const BIND = {x:200, y:400};
  const BOUNDS = {x0:30, x1:370, y0:40, y1:330};
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const SQUASH = .62;            // dome height / width in the side view
  const TOP_H = 440, TOP_CY = 220; // top-view canvas

  const HEAD_SVG_SIZE = 34;   // drawn heads are about this wide at scale 1
  const DOME_LIFT = 36;   // centre heads stand this much higher than the rim
  /* greenery tucks in under the outer heads and only peeks out at the edge, it does not stand up over the dome */
  const FILLER_RING = .78, FILLER_RING_SPREAD = .12;

  /* photo heads (side view only): bigger in the centre, smaller and leaning outwards at the edge */
  const PHOTO_HEAD_SCALE = 1.2;   // photo heads drawn larger than their library size
  const PHOTO_EDGE_SHRINK = .2, PHOTO_HALF_SPAN = 150;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* options.headSize: the 3D stage sizes heads by centimetres (js/dome.js domeHeadSize); the flat stage keeps its own */
  function createScene({ kinds, wraps, ribbons, gifts, library }, options = {}) {
    const drawHead = kind => DRAW[kinds[kind].type](kinds[kind].pal || {});
    // scope: each place a gift is drawn gets its own ids (js/gift-art.js), or a hidden copy would steal its gradients
    const drawGift = (key, scope) => GIFT_DRAW[gifts[key].draw](gifts[key].pal || {}, `${scope}-${key}-`);
    const headSize = options.headSize
      || (kind => kinds[kind].photo ? kinds[kind].photo.size * PHOTO_HEAD_SCALE : HEAD_SVG_SIZE * (kinds[kind].scale || 1));

    /* flowers fill a dense spiral, each kind mixed evenly over the whole dome as a florist spreads accents through the mass
       (js/layout.js interleave); greenery tucks in under the edge */
    function arrange(stems, seed) {
      const r = rng(seed * 9973);
      const auto = stems.filter(s => !s.manual);
      const flowers = auto.filter(s => !kinds[s.kind].filler);
      const main = interleave(flowers.map(s => s.kind), seed).map(i => flowers[i]);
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

    /* how tall a bloom looks for its width from the side (js/layout.js relaxHeads aspect): an open rose or peony is a flat
       ellipse, a tulip a tall cup; greenery and drawn heads count as round. Laid out as circles, flat buds left a band of
       stems between the rows of the dome */
    const BLOOM_ASPECT = {rose: .62, peony: .62, tulip: 1.2};
    const bloomAspect = kind => (!kinds[kind].filler && kinds[kind].photo && BLOOM_ASPECT[kinds[kind].type]) || 1;

    /* buds settle so none hides another (js/layout.js relaxHeads). On arranging, the buds close up into a dome with no gaps
       between them and buds the customer placed by hand stay put;
       after a drop or a nudge only the bud just moved stays put, its neighbours make room, heavier ones less.
       gatherAll: arranging draws the whole dome together first; a saved bouquet, already gathered, only makes room */
    function settle(stems, movedId = null, gatherAll = true) {
      const heads = stems.map(s => ({x: s.x, y: s.y, r: headSize(s.kind) / 2, mass: headCm(kinds[s.kind]) ** 2,
        aspect: bloomAspect(s.kind), lift: s.lift || 0}));
      const sizes = heads.map(h => h.r * 2);
      const bounds = relaxBounds(sizes), overlap = relaxOverlap(sizes);   // a big bouquet: a roomier dome, the frame zooms out
      const moved = stems.findIndex(s => s.id === movedId);
      const free = new Set(moved < 0 ? [] : nearHeads(heads, moved));
      const fixed = (s, i) => moved < 0 ? s.manual : i === moved || !free.has(i);
      // greenery is drawn in too, so it hugs the flowers instead of floating at the old rim; drawn first, it stays behind them
      const gather = moved < 0 && gatherAll && heads.length
        ? {x: BIND.x, y: heads.reduce((sum, h) => sum + h.y, 0) / heads.length, squash: SQUASH} : null;
      // arranging the whole dome: buds give way by how big they look, so the mix stays even (heavy ones do not sink in)
      const out = relaxHeads(heads.map((h, i) => ({...h, fixed: fixed(stems[i], i)})), {bounds, overlap, gather,
        radius: drawnRadius(stems, heads), byArea: moved < 0});
      return stems.map((s, i) => out[i].x === s.x && out[i].y === s.y ? s : {...s, x: out[i].x, y: out[i].y});
    }

    /* the stems as heads for js/layout.js, at the size they are drawn */
    const headsOf = stems => stems.map(s => ({x: s.x, y: s.y, r: headSize(s.kind) / 2, kind: s.kind,
      mass: headCm(kinds[s.kind]) ** 2, aspect: bloomAspect(s.kind), lift: s.lift || 0}));
    /* the dome's centre in plan (lift taken off), where the rim is measured from */
    const domeCentre = heads => ({x: heads.reduce((sum, h) => sum + h.x, 0) / heads.length,
      y: heads.reduce((sum, h) => sum + h.y + h.lift, 0) / heads.length, squash: SQUASH});

    /* one flower added to the bouquet as it stands, as a florist adds a stem: in at the edge where the dome has a dent and
       its kind is scarce (js/layout.js rimSpot); only its neighbours make room. Re-arranging the whole dome for it sent a
       third of the buds flying across the bouquet */
    function insert(stems, stem) {
      if (!stems.length) return arrange([stem], 1);
      const heads = headsOf(stems), spot = rimSpot(heads, headSize(stem.kind) / 2, stem.kind, domeCentre(heads));
      const placed = {...stem, x: Math.round(spot.x), y: Math.round(spot.y), lift: 0};
      return settle([...stems, placed], placed.id);
    }

    /* one flower taken out: the buds around the gap lean in to close it, the rest of the bouquet stays as it was.
       Each neighbour moves towards the gap by part of the missing bud's radius, less the further it stands, then they
       only make room for each other (pulling them all into the gap's centre piled them up 40-80 units from home) */
    const CLOSE_REACH = 1.8;   // a neighbour of the gap: centres closer than this many times the two radii
    const CLOSE_IN = .7;       // the nearest neighbour moves this share of the missing bud's radius towards the gap
    function remove(stems, id) {
      const gone = stems.find(s => s.id === id), rest = stems.filter(s => s.id !== id);
      if (!gone || !rest.length) return rest;
      const r = headSize(gone.kind) / 2, holeY = gone.y + (gone.lift || 0);
      const closed = rest.map(s => {
        const sr = headSize(s.kind) / 2, reach = (sr + r) * CLOSE_REACH;
        const dx = gone.x - s.x, dy = (holeY - s.y - (s.lift || 0)) / SQUASH, d = Math.hypot(dx, dy);
        if (s.manual || d >= reach || d < 1e-6) return s;
        const step = r * CLOSE_IN * (1 - d / reach) / d;
        return {...s, x: Math.round(s.x + dx * step), y: Math.round(s.y + dy * SQUASH * step), near: true};
      });
      const heads = headsOf(closed), sizes = heads.map(h => h.r * 2);
      const out = relaxHeads(heads.map((h, i) => ({...h, fixed: !closed[i].near})), {
        bounds: relaxBounds(sizes), overlap: relaxOverlap(sizes), radius: drawnRadius(closed, heads), byArea: true});
      return closed.map((s, i) => {
        const {near, ...plain} = s;
        return out[i].x === s.x && out[i].y === s.y ? (near ? plain : s) : {...plain, x: out[i].x, y: out[i].y};
      });
    }

    function extents(stems) {
      if (!stems.length) return {minX:140, maxX:260, minY:170, maxY:250};
      const xs = stems.map(s => s.x), ys = stems.map(s => s.y);
      return {minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys)};
    }

    /* the top view reuses the side layout: undo the dome's squash and lift to get a round plan.
       A stem from the 3D bouquet (js/scene3d.js) carries its own screen place and depth in each view */
    const toView = (s, view) => s.screen ? s.screen[view] : view === 'top'
      ? {x: s.x, y: clamp(TOP_CY + (s.y + (s.lift || 0) - 205) / SQUASH, 20, TOP_H - 20)}
      : {x: s.x, y: s.y};
    const viewPoint = toView;   // the drawing's own toView reads the view from the state
    const fromView = (x, y, s, view) => view === 'top'
      ? {x, y: 205 + (clamp(y, 30, TOP_H - 30) - TOP_CY) * SQUASH - (s.lift || 0)}
      : {x, y};

    /* a bud moved by hand to a point of the view (finger) or by a step on screen (arrow keys): it stays where it is put.
       Its neighbours make room when it is put down (settle), not on every move */
    const moveTo = (s, x, y, view) => {
      const pos = fromView(x, y, s, view);
      return {...s, manual: true, x: clamp(Math.round(pos.x), BOUNDS.x0, BOUNDS.x1), y: clamp(Math.round(pos.y), BOUNDS.y0, BOUNDS.y1)};
    };
    const drag = (stems, id, x, y, view) => stems.map(s => s.id === id ? moveTo(s, x, y, view) : s);
    const nudge = (stems, id, dx, dy) => stems.map(s => s.id !== id ? s : {...s, manual: true,
      x: clamp(s.x + dx, BOUNDS.x0, BOUNDS.x1), y: clamp(s.y + dy, BOUNDS.y0, BOUNDS.y1)});
    /** @returns {number} how far right of the binding the bud stands (the way it sways) */
    const lean = s => s.x - BIND.x;


    /* ---------- drawing ---------- */
    /* a bare stalk from every head down through the binding to its cut end (look: js/stem.js) */
    const STEM_TAIL_REF = 100;   // stemCurve's endX is where a stem passes this far below the binding
    /* the heads shade the top of the stems under them: the bouquet reads as a mass, not a flat cut-out */
    const UNDER_HEADS_DY = 34, UNDER_HEADS_RY = 26, UNDER_HEADS_SHARE = .42;
    const underHeadsShade = e => `<ellipse cx="${((e.minX + e.maxX) / 2).toFixed(1)}" cy="${e.maxY + UNDER_HEADS_DY}"`
      + ` rx="${((e.maxX - e.minX) / 2 * UNDER_HEADS_SHARE + 14).toFixed(1)}" ry="${UNDER_HEADS_RY}" fill="#142010" opacity=".45"`
      + ` filter="url(#stemShade)" pointer-events="none"/>`;

    /* photo heads (side view only): bigger in the centre, smaller and leaning outwards at the edge (sizes: top of file) */
    const PHOTO_LEAN = .12, PHOTO_JITTER = .2;
    function photoHead(s, k) {
      const ph = k.photo, edge = Math.min(1, Math.abs(s.x - BIND.x) / PHOTO_HALF_SPAN);
      const head = ph.size * PHOTO_HEAD_SCALE * (1 - edge * PHOTO_EDGE_SHRINK), w = head / ph.w;
      const rot = (s.x - BIND.x) * PHOTO_LEAN + s.rot * PHOTO_JITTER;
      return `<g transform="rotate(${rot.toFixed(1)})"><image href="${ph.src}" x="${(-ph.cx * w).toFixed(1)}" y="${(-ph.cy * w).toFixed(1)}"`
        + ` width="${w.toFixed(1)}" height="${w.toFixed(1)}" pointer-events="none"/></g>`;
    }

    /* top view from side photos: a flower shows its head, cut round; greenery shows the whole sprig pointing outwards */
    const TOP_HEAD_SCALE = 1.25, TOP_SPRIG_BASE = .75, TOP_SPRIG_SCALE = .6;
    /* flowers with an overhead photo in assets/flowers/top/ (tools/gen_flowers.py --top); the rest fall back to the side photo */
    const TOP_PHOTO_DIR = 'assets/flowers/top';
    const TOP_PHOTOS = new Set(['rose_red', 'rose_cream', 'rose_powder', 'rose_spray', 'rose_white']);
    const TOP_PHOTO_FILL = 1.05, TOP_SPIN = 6;   // rot is ±30°, spun up to ±180° from above
    const TOP_HEAD_ASPECT = .62;   // a side-view head is about this tall for its width; stretched back to round from above
    function photoTopHead(s, k, p) {
      const ph = k.photo;
      if (k.filler) {
        const w = ph.size / ph.w * TOP_SPRIG_SCALE, outwards = Math.atan2(p.y - TOP_CY, p.x - 200) * 180 / Math.PI + 90;
        return `<g transform="rotate(${(outwards + s.rot * PHOTO_JITTER).toFixed(1)})"><image href="${ph.src}" x="${(-ph.cx * w).toFixed(1)}"`
          + ` y="${(-TOP_SPRIG_BASE * w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" pointer-events="none"/></g>`;
      }
      const head = ph.size * PHOTO_HEAD_SCALE * TOP_HEAD_SCALE;
      if (TOP_PHOTOS.has(s.kind)) {   // a real overhead photo: tight square cutout, the bloom fills it; spun so copies differ
        const d = (head * TOP_PHOTO_FILL).toFixed(1), half = (head * TOP_PHOTO_FILL / 2).toFixed(1);
        return `<g transform="rotate(${(s.rot * TOP_SPIN).toFixed(1)})"><image href="${TOP_PHOTO_DIR}/${s.kind}.png"`
          + ` x="-${half}" y="-${half}" width="${d}" height="${d}" pointer-events="none"/></g>`;
      }
      const w = head / ph.w, clip = `topHead${s.id}`;
      return `<clipPath id="${clip}"><ellipse rx="${(head * .5).toFixed(1)}" ry="${(head * .5 * TOP_HEAD_ASPECT).toFixed(1)}"/></clipPath>`
        + `<g transform="rotate(${s.rot}) scale(1 ${(1 / TOP_HEAD_ASPECT * .85).toFixed(2)})"><image href="${ph.src}" x="${(-ph.cx * w).toFixed(1)}" y="${(-ph.cy * w).toFixed(1)}"`
        + ` width="${w.toFixed(1)}" height="${w.toFixed(1)}" clip-path="url(#${clip})" pointer-events="none"/></g>`;
    }

    /* a 3D head (js/scene3d.js s.look): its v2 photo for the shot picked by angle (js/shot.js), exactly as wide as the
       model's head in both views; greenery shows its whole sprig a little larger, as the bouquet's leafy fill, measured
       along its length (a sprig is narrow: by its width it came out five heads long) */
    const SPRITE_FILLER = 1.6;
    /* a bloom seen face-on (top shot) leaves its box's corners open between petal tips: it is drawn so its petals cover
       as much as the model's disc (look.fill, tools/prep-flowers.mjs), or paper showed between heads that touch */
    const faceFill = look => (look.shot === 'top' && look.fill > 0 ? Math.sqrt(look.fill) : 1);
    function spriteHead(s, k, look) {
      const w = k.filler ? headSize(s.kind) * SPRITE_FILLER / Math.max(look.w, look.h) : headSize(s.kind) / (look.w * faceFill(look));
      return `<g transform="rotate(${look.rotate.toFixed(1)})"><image href="${look.src}" x="${(-look.cx * w).toFixed(1)}" y="${(-look.cy * w).toFixed(1)}"`
        + ` width="${w.toFixed(1)}" height="${w.toFixed(1)}" pointer-events="none"/></g>`;
    }

    /* deeper buds: a little smaller and darker; greenery keeps its look. The .head transform stays a plain translate (js/motion.js reads it) */
    function deep(s, t, art) {
      if (kinds[s.kind].filler) return art;
      const d = depthStyle(t);
      return d.scale === 1 ? art : `<g transform="scale(${d.scale})" style="filter:brightness(${d.brightness})">${art}</g>`;
    }


    /* the bow under the scene light: the soft (top-view) light reads as satin, the strong bud light turns its far loop black */
    const BOW_SCALE = 1.15, BOW_LIGHT_CM = 5;
    /* band: how wide the bare bundle is at the tie, so the ribbon visibly wraps it (0 over a wrap) */
    const BOW_BAND_MARGIN = 3;
    function bow(rb, y, band = 0) {
      return `<g class="bow" transform="translate(${BIND.x} ${y}) scale(${BOW_SCALE})">`
        + `<g filter="url(#${lightFilterId(BOW_LIGHT_CM, true)})">${bowSvg(rb, band ? (band + BOW_BAND_MARGIN) / BOW_SCALE : 0)}</g></g>`;
    }
    const TOP_GIFT_SCALE = 1.35;   // seen from above the gifts stand at the canvas corners, a little larger than drawn
    const WRAP_REACH = 40, WRAP_REACH_LOAD = 18, WRAP_TIPS = 60;   // the paper's reach past the flowers (js/wrap.js)
    const WRAP_FRONT_EDGE = 10;   // the front sheets' top edge stands this far below the lowest head centre (js/wrap.js)

    const fillerFirst = (a, b) => (kinds[b.kind].filler ? 1 : 0) - (kinds[a.kind].filler ? 1 : 0);
    const emptyNote = () => '';   // the empty state is HTML over the stage (#emptyNote)

    const PHOTO_DEFS = `<defs>${lightDefs()}`
      + '<radialGradient id="domeShade" cx=".5" cy=".42" r=".58"><stop offset=".5" stop-color="#0B140D" stop-opacity="0"/>'
      + '<stop offset="1" stop-color="#0B140D" stop-opacity=".38"/></radialGradient>'
      + '<filter id="stemShade" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter></defs>';

    /* decorative greenery under the flowers: not in the order, it only hides the gaps between heads */
    const BED_SPRIG = (Object.values(library.flowers).find(f => f.filler && f.photo) || {}).photo;
    const BED_GREEN = '#2F4A2A', BED_SPRIG_SCALE = .55, BED_SPRIG_BASE = .85;
    function bedSprig(x, y, outwards, scale) {  // scale: share of the full sprig length
      if (!BED_SPRIG) return '';
      const w = BED_SPRIG.size / BED_SPRIG.w * BED_SPRIG_SCALE * scale;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${outwards.toFixed(1)})"><image href="${BED_SPRIG.src}"`
        + ` x="${(-BED_SPRIG.cx * w).toFixed(1)}" y="${(-BED_SPRIG_BASE * w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}"/></g>`;
    }
    /* shared dome light: centre bright, rim in shade, drawn over the heads */
    const domeShade = (cx, cy, rx, ry) => `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"`
      + ` fill="url(#domeShade)" pointer-events="none"/>`;
    /* the bouquet's shadow on the table: under the cut stems, pushed a little away from the top-left light; the bow sits
       a little below the binding when wrapped. Both follow the binding, which a wide bouquet ties lower (js/wrap.js) */
    const GROUND_DY = 88, GROUND_SHIFT = 10, BOW_WRAPPED_DY = 38;
    /* the shadow on the table is as wide as the wrapped cone that stands over it: wider for a big wrapped bouquet */
    const GROUND_RX = 88, GROUND_WRAP_SHARE = .32;
    const groundWidth = (e, wrapped) => Math.round(wrapped ? Math.max(GROUND_RX, (e.maxX - e.minX + 80) * GROUND_WRAP_SHARE) : GROUND_RX);

    /* the scene for one state: these read the bouquet, the view and the selected bud */
    function stage(state, selected) {
      const isTop = () => state.view === 'top';
      const toView = s => viewPoint(s, state.view);
      /* spread: share of each head's offset kept at the tie (the bundle's thickness); depth: 0 front .. 1 back of the bundle */
      function stemPath(s, bind = BIND, spread = undefined, depth = 0) {
        const k = kinds[s.kind];
        const hy = s.look ? s.y   // a 3D stem ends at the head's centre, under the photo
          : s.y + (usesPhoto(s.kind) ? k.photo.size * .3 : (ATTACH[k.type] || 0) * (k.scale || 1));
        const c = stemCurve({x: s.x, y: hy}, bind, spread), b = k.filler ? {x: 0, y: 0} : stemBow(s.x - bind.x, headCm(k));
        const tail = stemTail(s.id);
        return stemSvg({id: s.id, head: {x: s.x, y: hy}, ctrl: {x: c.ctrl.x + b.x, y: c.ctrl.y + b.y}, bind: {x: c.bindX, y: bind.y},
          end: {x: c.bindX + (c.endX - c.bindX) * tail / STEM_TAIL_REF, y: bind.y + tail}}, stemLook(k, s.id, depth));
      }
      /* the bare stems of a whole bouquet: back ones first and in shade. At the tie they lie side by side, left to right
         in the order of their heads, evenly across a bundle as thick as their count (js/stem.js bundleHalf) */
      function stemsSvg(e, bind) {
        const n = state.stems.length, half = bundleHalf(n);
        const rank = new Map([...state.stems].sort((a, b) => a.x - b.x || a.id - b.id).map((s, i) => [s.id, i]));
        const spreadOf = s => {
          const dx = s.x - bind.x, off = n > 1 ? (rank.get(s.id) / (n - 1) * 2 - 1) * half : 0;
          return Math.abs(dx) < 1 ? 0 : off / dx;
        };
        const depthOf = s => e.maxY > e.minY ? (e.maxY - s.y) / (e.maxY - e.minY) : 0;
        return [...state.stems].sort((a, b) => depthOf(b) - depthOf(a))
          .map(s => stemPath(s, bind, spreadOf(s), depthOf(s))).join('');
      }


      const usesPhoto = kind => !isTop() && Boolean(kinds[kind].photo);
      /* the bud's soft shadow (js/light.js budShadow), as big as the bud is drawn: deeper buds are a little smaller */
      function shadowOf(s, k, t) {
        const r = headSize(s.kind) / 2 * (isTop() && !s.look ? TOP_HEAD_SCALE : 1) * (k.filler ? 1 : depthStyle(t).scale);
        return budShadow(headCm(k), r, isTop());
      }

      /* the bud itself, without its hit circle and selection ring (layers: js/light.js litBud). It leans under its weight
         in the side view only, greenery does not droop; sprigs seen from above lie flat and cast no shadow */
      function budBody(s, t, art) {
        const k = kinds[s.kind], top = isTop();
        const tilt = top || k.filler || s.look ? 0 : headTilt(s.x - BIND.x, headCm(k));   // a 3D head leans by its look.rotate
        return litBud(deep(s, t, art), top && k.filler ? null : shadowOf(s, k, t), tilt);
      }

      function headSvg(s, t = 0) {
        const k = kinds[s.kind], sc = k.scale || 1, p = toView(s), top = isTop();
        const look = s.look && s.look[state.view];
        if (look) {
          const ringEl = s.id === selected ? `<circle r="${(headSize(s.kind) * .55).toFixed(0)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>` : '';
          return `<g class="head" data-id="${s.id}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="30" fill="transparent"/>${budBody(s, t, spriteHead(s, k, look))}${ringEl}</g>`;
        }
        if (top && k.photo) {
          const ringEl = s.id === selected ? `<circle r="${(k.photo.size * TOP_HEAD_SCALE * .58).toFixed(0)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>` : '';
          return `<g class="head" data-id="${s.id}" transform="translate(${p.x} ${p.y.toFixed(1)})"><circle r="30" fill="transparent"/>${budBody(s, t, photoTopHead(s, k, p))}${ringEl}</g>`;
        }
        if (usesPhoto(s.kind)) {
          const ringEl = s.id === selected ? `<circle r="${(k.photo.size * .55).toFixed(0)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>` : '';
          return `<g class="head" data-id="${s.id}" transform="translate(${p.x} ${p.y.toFixed(1)})"><circle r="30" fill="transparent"/>${budBody(s, t, photoHead(s, k))}${ringEl}</g>`;
        }
        const rot = !top && DIRECTIONAL.has(k.type) ? (s.x - BIND.x) * .16 + s.rot * .15 : s.rot;
        const art = top && DRAW_TOP[k.type] ? DRAW_TOP[k.type](k.pal || {}) : drawHead(s.kind);
        const ringEl = s.id === selected ? `<circle r="34" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>` : '';
        return `<g class="head" data-id="${s.id}" transform="translate(${p.x} ${p.y.toFixed(1)})"><circle r="30" fill="transparent"/>`
          + `${budBody(s, t, `<g transform="rotate(${rot.toFixed(1)}) scale(${sc})">${art}</g>`)}${ringEl}</g>`;
      }


      /* how heavy the bouquet is for its wrap (js/weight.js) */
      const wrapLoad = () => bouquetLoad(state.stems.map(s => headCm(kinds[s.kind])));

      /* one gift standing at (x, y) at scale s; its count badge stays the same size whatever the gift's scale */
      function giftAt(k, x, y, s, view) {
        const n = state.gifts[k], box = GIFT_BOXES[gifts[k].draw] || GIFT_BOXES.bear;
        const badge = n > 1 ? `<g transform="translate(${(box.w * s * .42).toFixed(1)} ${(-box.h * s + 10).toFixed(1)})"><circle r="11" fill="var(--accent)"/>`
          + `<text y="4" text-anchor="middle" font-family="Manrope, sans-serif" font-size="12" font-weight="700" fill="var(--accent-ink)">×${n}</text></g>` : '';
        return `<g transform="translate(${x} ${y})"><g transform="scale(${s})"><ellipse cy="1" rx="26" ry="4" fill="#000" opacity=".13"/>`
          + `${drawGift(k, `stage-${view}`)}</g>${badge}</g>`;
      }
      /* side view: gifts stand beside the bouquet like in a product photo, sized to it (js/gift-layout.js);
         scene describes the bouquet's outline. Toys first, they take the front places */
      function giftsScene(view, scene = null) {
        const shown = Object.keys(gifts).filter(k => state.gifts[k])
          .sort((a, b) => (gifts[a].group === 'toy' ? 0 : 1) - (gifts[b].group === 'toy' ? 0 : 1)).slice(0, GIFT_SLOTS[view].length);
        if (view === 'side' && scene) {
          const places = giftLayout(shown.map(k => ({draw: gifts[k].draw, scale: gifts[k].scale})), scene);
          return `<g pointer-events="none">` + places.map((p, i) => ({p, k: shown[i]})).sort((a, b) => a.p.order - b.p.order)
            .map(({p, k}) => giftAt(k, p.x, p.y, p.scale, view)).join('') + `</g>`;
        }
        return `<g pointer-events="none">` + shown.map((k, i) => giftAt(k, GIFT_SLOTS[view][i].x, GIFT_SLOTS[view][i].y,
          (gifts[k].scale || 1) * TOP_GIFT_SCALE, view)).join('') + `</g>`;
      }
      /* ---------- the 3D bouquet in a photo wrap (state.wrapPhoto, js/scene3d.js + js/wrap3d.js) ---------- */
      const n1 = v => v.toFixed(1);
      const wrapImg = (p, cls, clip = '') => `<image class="${cls}" href="${p.href}" x="${n1(p.x)}" y="${n1(p.y)}" width="${n1(p.width)}" height="${n1(p.height)}"`
        + ` preserveAspectRatio="none"${clip ? ` clip-path="url(#${clip})"` : ''} pointer-events="none"/>`;
      const WRAP_SOFT = '<filter id="wrapSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>';
      /* side: back paper → the shade inside it → flowers (and the sprigs at the back of the dome) by depth → the front edge →
         the sprigs at the front peeking over it → the bow photo. A back sprig drawn after the front edge hid the back flowers */
      const D2R = Math.PI / 180;
      const frontHalf = s => Math.sin(s.tilt * D2R) * Math.sin(s.az * D2R) >= 0;   // js/camera.js camFrontHalf
      function photoSide(heads, depthOf, e) {
        const wp = state.wrapPhoto, p = wp.side, o = p.open, old = wp.prev && wp.prev.side;
        const isGreen = s => kinds[s.kind].filler;
        const flowers = heads.filter(s => !isGreen(s)), greens = heads.filter(s => isGreen(s) && frontHalf(s));
        const inside = heads.filter(s => !isGreen(s) || !frontHalf(s)).sort((a, b) => a.screen.side.z - b.screen.side.z);
        const headR = flowers.length ? Math.max(...flowers.map(s => headSize(s.kind))) / 2 : 0;
        const outline = {bind: p.tie, wrapped: true, flowersHalf: (e.maxX - e.minX) / 2 + headR * .8,
          top: Math.min(e.minY - headR, p.box.y), flowersBottom: o.cy + o.ry, halfTop: o.rx};
        const defs = `<defs>${WRAP_SOFT}<clipPath id="wrapLip"><path d="${p.lip}"/></clipPath>`
          + (old ? `<clipPath id="wrapLipOld"><path d="${old.lip}"/></clipPath>` : '') + '</defs>';
        return PHOTO_DEFS + defs + groundShadow(p.tie.x + GROUND_SHIFT, p.tie.y + GROUND_DY, groundWidth(e, true))
          + wrapImg(p, 'wrap-back') + (old ? wrapImg(old, 'wrap-out') : '')
          + `<ellipse cx="${n1(o.cx)}" cy="${n1(o.cy + o.ry * .25)}" rx="${n1(o.rx * .92)}" ry="${n1(o.ry * .8)}" fill="#3A2318" opacity=".3" filter="url(#wrapSoft)" pointer-events="none"/>`
          + inside.map(s => headSvg(s, depthOf(s))).join('')
          + wrapImg(p, 'wrap-lip', 'wrapLip') + (old ? wrapImg(old, 'wrap-out', 'wrapLipOld') : '')
          + greens.map(s => headSvg(s, depthOf(s))).join('')
          + (wp.bow ? wrapImg(wp.bow, 'wrap-bow') : '')
          + `<rect class="wrap-box" x="${n1(p.box.x)}" y="${n1(p.box.y)}" width="${n1(p.box.width)}" height="${n1(p.box.height)}" fill="none" pointer-events="none"/>`
          + giftsScene('side', outline) + emptyNote(210);
      }
      /* top: the paper photo and the shade inside it, under the greenery and the flowers */
      function photoTopPaper() {
        const wp = state.wrapPhoto, p = wp.top, o = p.open, old = wp.prev && wp.prev.top;
        return `<defs>${WRAP_SOFT}</defs>` + wrapImg(p, 'wrap-back') + (old ? wrapImg(old, 'wrap-out') : '')
          + `<circle cx="${n1(o.cx)}" cy="${n1(o.cy)}" r="${n1(o.r * .95)}" fill="#3A2318" opacity=".25" filter="url(#wrapSoft)" pointer-events="none"/>`
          + `<rect class="wrap-box" x="${n1(p.box.x)}" y="${n1(p.box.y)}" width="${n1(p.box.width)}" height="${n1(p.box.height)}" fill="none" pointer-events="none"/>`;
      }

      /* the side-view bouquet's outline for js/gift-layout.js: how high it stands, where its flowers end, how wide they are */
      function bouquetOutline(e, bind, hasWrap, load) {
        const headR = state.stems.length ? Math.max(...state.stems.map(s => headSize(s.kind))) / 2 : 0;
        const flowersHalf = (e.maxX - e.minX) / 2 + headR * .8;
        return {bind, wrapped: hasWrap, flowersHalf,
          // in a wrap the flowers show only down to the front sheets' top edge
          top: e.minY - (hasWrap ? WRAP_TIPS : headR), flowersBottom: e.maxY + (hasWrap ? WRAP_FRONT_EDGE : headR * .6),
          halfTop: hasWrap ? (e.maxX - e.minX) / 2 + WRAP_REACH + load * WRAP_REACH_LOAD : flowersHalf};
      }


      /* sprigs around an ellipse (cx, cy, rx, ry), each pointing away from (ox, oy); then a dark green mass under the heads */
      function greeneryBed(cx, cy, rx, ry, ox, oy, sprigScale = 1) {
        const deg = Math.PI / 180;
        const sprigs = bedSprigs(rx, state.seed).map(sp => {
          const x = cx + Math.cos(sp.angle * deg) * rx * sp.dist, y = cy + Math.sin(sp.angle * deg) * ry * sp.dist;
          return bedSprig(x, y, Math.atan2(y - oy, x - ox) / deg + 90, sp.scale * sprigScale);
        }).join('');
        return `<g pointer-events="none">${sprigs}</g>`;   // no dark blob under the heads: depth comes from the shadows between buds
      }
      function sideScene() {
        const w = wraps[state.wrap], rb = ribbons[state.ribbon], e = extents(state.stems);
        const hasWrap = state.wrap !== 'none', load = wrapLoad();
        // far to near: by depth along the camera for 3D stems, by height on screen for the flat layout
        const heads = [...state.stems].sort((a, b) => fillerFirst(a, b)
          || (a.screen && b.screen ? a.screen.side.z - b.screen.side.z : a.y - b.y));
        const zs = state.stems.filter(s => s.screen).map(s => s.screen.side.z);
        const zMin = Math.min(...zs), zMax = Math.max(...zs);
        const depthOf = s => s.screen ? (zMax > zMin ? (zMax - s.screen.side.z) / (zMax - zMin) : 0)
          : e.maxY > e.minY ? (e.maxY - s.y) / (e.maxY - e.minY) : 0;
        const has = state.stems.length > 0;
        if (state.wrapPhoto) return photoSide(heads, depthOf, e);
        const cx = (e.minX + e.maxX) / 2, cy = (e.minY + e.maxY) / 2, rx = (e.maxX - e.minX) / 2 + 30, ry = (e.maxY - e.minY) / 2 + 26;
        const bind = has ? wrapBinding(e) : BIND;
        return PHOTO_DEFS + `<defs>${wrapDefs(w)}</defs>` + (has ? groundShadow(bind.x + GROUND_SHIFT, bind.y + GROUND_DY, groundWidth(e, hasWrap)) : '')
          + (hasWrap ? wrapBackSvg(w, e, bind, load) : '')
          + (has ? stemsSvg(e, bind) : '') + (has && !hasWrap ? underHeadsShade(e) : '')
          + (has ? greeneryBed(cx, cy, rx, ry, bind.x, bind.y) : '')
          + heads.map(s => headSvg(s, depthOf(s))).join('')
          + (hasWrap ? `<g pointer-events="none">${wrapFrontSvg(w, e, bind, load)}</g>` : '')
          + `<g pointer-events="none">${bow(rb, hasWrap ? bind.y + BOW_WRAPPED_DY : bind.y, hasWrap ? 0 : bundleHalf(state.stems.length) * 2)}</g>`
          + giftsScene('side', bouquetOutline(e, bind, hasWrap, load)) + emptyNote(210);
      }

      function topScene() {
        const w = wraps[state.wrap];
        const dist = s => { const p = toView(s); return Math.hypot(p.x - 200, p.y - TOP_CY); };
        const reach = state.stems.length ? Math.max(...state.stems.map(dist)) : 60;
        const R = clamp(reach + 44, 96, 192);
        const paper = state.wrapPhoto ? photoTopPaper() : state.wrap === 'none' ? ''
          : `<g pointer-events="none" transform="translate(200 ${TOP_CY})">${wrapTopSvg(w, R)}</g>`;
        const TOP_BED_INSET = .78, TOP_BED_SPRIG = .5;   // seen from above the greenery only peeks out from under the heads
        const bed = greeneryBed(200, TOP_CY, reach * TOP_BED_INSET + 10, reach * TOP_BED_INSET + 10, 200, TOP_CY, TOP_BED_SPRIG);
        // outer heads sit lower in the dome, so they are drawn first and the centre ends up on top
        const heads = [...state.stems].sort((a, b) => fillerFirst(a, b)
          || (a.screen && b.screen ? a.screen.top.z - b.screen.top.z : dist(b) - dist(a)));
        // in a photo wrap the drawn sprigs go: the greenery is its own photos
        return PHOTO_DEFS + `<defs>${wrapDefs(w)}</defs>` + paper + (state.stems.length && !state.wrapPhoto ? bed : '') + heads.map(s => headSvg(s, dist(s) / reach)).join('')
          + giftsScene('top') + emptyNote(TOP_CY);
      }

      return {sideScene, topScene};
    }

    /* the whole stage as SVG markup: base is the view's full frame (js/frame.js fits the actual frame to the drawn bouquet) */
    const SIDE_BASE = {w:400, h:510}, TOP_BASE = {w:400, h:TOP_H};
    function render(state, selected) {
      const top = state.view === 'top', scene = stage(state, selected);
      return {base: top ? TOP_BASE : SIDE_BASE, label: top ? 'Букет, вид сверху' : 'Букет, вид сбоку',
        markup: top ? scene.topScene() : scene.sideScene()};
    }

    /* each head as a square box at its real size, for fitting the frame; seen from above heads are drawn larger */
    function headBoxes(stems, view) {
      const headScale = view === 'top' ? TOP_HEAD_SCALE * TOP_PHOTO_FILL : 1;
      return stems.map(s => {
        const p = viewPoint(s, view), r = headSize(s.kind) * (s.look ? 1 : headScale) / 2;   // 3D heads: model size
        return {x: p.x - r, y: p.y - r, width: 2 * r, height: 2 * r};
      });
    }

    return {arrange, settle, insert, remove, drawnRadius, bloomAspect, toView, fromView, drag, nudge, lean, extents, headSize, drawHead, drawGift, render, headBoxes,
      BIND, BOUNDS, TOP_H, TOP_CY, GIFT_SLOTS, PHOTO_HEAD_SCALE};
  }

  root.createScene = createScene;
  if (inNode) module.exports = { createScene };
})(typeof window !== 'undefined' ? window : globalThis,
  /* in the browser the other scripts' top-level names are shared globals, read here outside the IIFE (inside it their
     names are taken by its own consts); `const`s among them are not window properties */
  typeof module !== 'undefined' && module.exports ? null
    : { packRadius, spiralRadii, interleave, bedSprigs, relaxHeads, nearHeads, relaxBounds, relaxOverlap, rimSpot, depthStyle, stemCurve,
      headCm, headTilt, stemBow, bouquetLoad, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, bowSvg,
      lightFilterId, lightDefs, groundShadow, litBud, budShadow, stemSvg, stemLook, stemTail, bundleHalf, giftLayout, GIFT_BOXES });
