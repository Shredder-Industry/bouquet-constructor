/* The bouquet stage as SVG: the dome layout of the heads and the drawing (stems, heads, wrap, bow, gifts), seen from the
   side or from above. createScene(catalog) → {arrange, settle, render, headBoxes, toView, fromView, extents, headSize, ...};
   catalog = {kinds, wraps, ribbons, gifts, library} with applyShop(LIBRARY, SHOP) from js/catalog.js.
   Pure: render(state, selectedId) → {base, label, markup}; app.js keeps the state, the events and the panels.
   Browser: needs layout, depth, weight, wrap, bow, light and art.js loaded first. Classic script in an IIFE (its helpers stay
   private, see tests/scripts.test.js); module.exports in Node tests, see js/order.js. */

(function (root, globals) {
  const inNode = !globals;
  if (inNode) require('./art.js');   // sets globalThis.ART
  const { packRadius, spiralRadii, bedSprigs, relaxHeads, nearHeads, relaxBounds, relaxOverlap, depthStyle, stemCurve,
    headCm, headTilt, stemBow, bouquetLoad, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, bowSvg,
    lightFilterId, lightDefs, groundShadow, litBud } = globals
    || { ...require('./layout.js'), ...require('./depth.js'), ...require('./weight.js'), ...require('./wrap.js'),
      ...require('./bow.js'), ...require('./light.js') };
  const { rng, DRAW, DRAW_TOP, ATTACH, DIRECTIONAL, GIFT_DRAW } = root.ART;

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

  function createScene({ kinds, wraps, ribbons, gifts, library }) {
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
    const viewPoint = toView;   // the drawing's own toView reads the view from the state
    const fromView = (x, y, s, view) => view === 'top'
      ? {x, y: 205 + (clamp(y, 30, TOP_H - 30) - TOP_CY) * SQUASH - (s.lift || 0)}
      : {x, y};


    /* ---------- drawing ---------- */
    const STEM_TAIL = 96;   // cut stems reach this far below the binding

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

    /* deeper buds: a little smaller and darker; greenery keeps its look. The .head transform stays a plain translate (js/motion.js reads it) */
    function deep(s, t, art) {
      if (kinds[s.kind].filler) return art;
      const d = depthStyle(t);
      return d.scale === 1 ? art : `<g transform="scale(${d.scale})" style="filter:brightness(${d.brightness})">${art}</g>`;
    }


    /* the bow under the scene light: the soft (top-view) light reads as satin, the strong bud light turns its far loop black */
    const BOW_SCALE = 1.15, BOW_LIGHT_CM = 5;
    function bow(rb, y) {
      return `<g class="bow" transform="translate(${BIND.x} ${y}) scale(${BOW_SCALE})">`
        + `<g filter="url(#${lightFilterId(BOW_LIGHT_CM, true)})">${bowSvg(rb)}</g></g>`;
    }

    const fillerFirst = (a, b) => (kinds[b.kind].filler ? 1 : 0) - (kinds[a.kind].filler ? 1 : 0);
    const emptyNote = () => '';   // the empty state is HTML over the stage (#emptyNote)

    const PHOTO_DEFS = `<defs>${lightDefs()}`
      + '<radialGradient id="domeShade" cx=".5" cy=".42" r=".58"><stop offset=".5" stop-color="#0B140D" stop-opacity="0"/>'
      + '<stop offset="1" stop-color="#0B140D" stop-opacity=".38"/></radialGradient></defs>';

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
      function stemPath(s, bind = BIND) {
        const k = kinds[s.kind];
        const hy = s.y + (usesPhoto(s.kind) ? k.photo.size * .3 : (ATTACH[k.type] || 0) * (k.scale || 1));
        const c = stemCurve({x: s.x, y: hy}, bind), b = k.filler ? {x: 0, y: 0} : stemBow(s.x - bind.x, headCm(k));
        return `<path data-stem="${s.id}" d="M${s.x} ${hy}Q${(c.ctrl.x + b.x).toFixed(1)} ${(c.ctrl.y + b.y).toFixed(1)} ${c.bindX.toFixed(1)} ${bind.y}L${c.endX.toFixed(1)} ${bind.y + STEM_TAIL}" fill="none" stroke="${kinds[s.kind].type === 'eucalyptus' ? '#5F7F70' : '#5C8A4C'}" stroke-width="2.3" stroke-linecap="round"/>`;
      }


      const usesPhoto = kind => !isTop() && Boolean(kinds[kind].photo);
      const litOf = k => lightFilterId(headCm(k), isTop());   // light and a shadow sized to the bud's weight, js/light.js

      /* the bud itself, without its hit circle and selection ring (layers: js/light.js litBud). It leans under its weight
         in the side view only, greenery does not droop; sprigs seen from above lie flat and cast no shadow */
      function budBody(s, t, art) {
        const k = kinds[s.kind], top = isTop();
        const tilt = top || k.filler ? 0 : headTilt(s.x - BIND.x, headCm(k));
        return litBud(deep(s, t, art), top && k.filler ? null : litOf(k), tilt);
      }

      function headSvg(s, t = 0) {
        const k = kinds[s.kind], sc = k.scale || 1, p = toView(s), top = isTop();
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

      function giftsScene(view, dropY = 0) {   // dropY: gifts stand lower beside a bouquet tied lower
        const shown = Object.keys(gifts).filter(k => state.gifts[k])
          .sort((a, b) => (gifts[a].group === 'toy' ? 0 : 1) - (gifts[b].group === 'toy' ? 0 : 1));
        return `<g pointer-events="none">` + shown.slice(0, GIFT_SLOTS[view].length).map((k, i) => {
          const slot = GIFT_SLOTS[view][i], n = state.gifts[k];
          const badge = n > 1 ? `<g transform="translate(24 -60)"><circle r="11" fill="var(--accent)"/>`
            + `<text y="4" text-anchor="middle" font-family="Manrope, sans-serif" font-size="12" font-weight="700" fill="var(--accent-ink)">×${n}</text></g>` : '';
          return `<g transform="translate(${slot.x} ${slot.y + dropY}) scale(${gifts[k].scale || 1})"><ellipse cy="1" rx="26" ry="4" fill="#000" opacity=".13"/>${drawGift(k)}${badge}</g>`;
        }).join('') + `</g>`;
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
        const heads = [...state.stems].sort((a, b) => fillerFirst(a, b) || a.y - b.y);
        const has = state.stems.length > 0;
        const cx = (e.minX + e.maxX) / 2, cy = (e.minY + e.maxY) / 2, rx = (e.maxX - e.minX) / 2 + 30, ry = (e.maxY - e.minY) / 2 + 26;
        const bind = has ? wrapBinding(e) : BIND;
        return PHOTO_DEFS + `<defs>${wrapDefs(w)}</defs>` + (has ? groundShadow(bind.x + GROUND_SHIFT, bind.y + GROUND_DY, groundWidth(e, hasWrap)) : '')
          + (hasWrap ? wrapBackSvg(w, e, bind, load) : '')
          + state.stems.map(s => stemPath(s, bind)).join('')
          + (has ? greeneryBed(cx, cy, rx, ry, bind.x, bind.y) : '')
          + heads.map(s => headSvg(s, e.maxY > e.minY ? (e.maxY - s.y) / (e.maxY - e.minY) : 0)).join('')
          + (hasWrap ? `<g pointer-events="none">${wrapFrontSvg(w, e, bind, load)}</g>` : '')
          + `<g pointer-events="none">${bow(rb, hasWrap ? bind.y + BOW_WRAPPED_DY : bind.y)}</g>` + giftsScene('side', bind.y - BIND.y) + emptyNote(210);
      }

      function topScene() {
        const w = wraps[state.wrap];
        const dist = s => { const p = toView(s); return Math.hypot(p.x - 200, p.y - TOP_CY); };
        const reach = state.stems.length ? Math.max(...state.stems.map(dist)) : 60;
        const R = clamp(reach + 44, 96, 192);
        const paper = state.wrap === 'none' ? ''
          : `<g pointer-events="none" transform="translate(200 ${TOP_CY})">${wrapTopSvg(w, R)}</g>`;
        const TOP_BED_INSET = .78, TOP_BED_SPRIG = .5;   // seen from above the greenery only peeks out from under the heads
        const bed = greeneryBed(200, TOP_CY, reach * TOP_BED_INSET + 10, reach * TOP_BED_INSET + 10, 200, TOP_CY, TOP_BED_SPRIG);
        // outer heads sit lower in the dome, so they are drawn first and the centre ends up on top
        const heads = [...state.stems].sort((a, b) => fillerFirst(a, b) || dist(b) - dist(a));
        return PHOTO_DEFS + `<defs>${wrapDefs(w)}</defs>` + paper + (state.stems.length ? bed : '') + heads.map(s => headSvg(s, dist(s) / reach)).join('')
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
        const p = viewPoint(s, view), r = headSize(s.kind) * headScale / 2;
        return {x: p.x - r, y: p.y - r, width: 2 * r, height: 2 * r};
      });
    }

    return {arrange, settle, drawnRadius, toView, fromView, extents, headSize, drawHead, drawGift, render, headBoxes,
      BIND, BOUNDS, TOP_H, TOP_CY, GIFT_SLOTS, PHOTO_HEAD_SCALE};
  }

  root.createScene = createScene;
  if (inNode) module.exports = { createScene };
})(typeof window !== 'undefined' ? window : globalThis,
  /* in the browser the other scripts' top-level names are shared globals, read here outside the IIFE (inside it their
     names are taken by its own consts); `const`s among them are not window properties */
  typeof module !== 'undefined' && module.exports ? null
    : { packRadius, spiralRadii, bedSprigs, relaxHeads, nearHeads, relaxBounds, relaxOverlap, depthStyle, stemCurve,
      headCm, headTilt, stemBow, bouquetLoad, wrapDefs, wrapBackSvg, wrapFrontSvg, wrapTopSvg, wrapBinding, bowSvg,
      lightFilterId, lightDefs, groundShadow, litBud });
