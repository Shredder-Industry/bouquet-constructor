(() => {
  const CATALOG = applyShop(LIBRARY, SHOP);
  const {kinds: KINDS, wraps: WRAPS, ribbons: RIBBONS, gifts: GIFTS, presets: PRESETS, problems: SHOP_PROBLEMS} = CATALOG;
  // a typo in js/shop.js must not pass unnoticed: the shop's developer sees it in the console, buyers see the library sizes
  if (SHOP_PROBLEMS.length) console.warn(`js/shop.js: пропущены неверные размеры\n${SHOP_PROBLEMS.join('\n')}`);
  const GIFT_MAX = 3;
  /* the dome layout and the stage's geometry: the flat one (js/scene.js), the 3D bouquet behind ?engine=3d (js/scene3d.js),
     or the same 3D layout, steeper, on the WebGL stage behind ?engine=webgl (js/stage3d/) while they are being built;
     each keeps its own save, their stems are not the same shape */
  const ENGINE = new URLSearchParams(location.search).get('engine');
  const ENGINE_3D = ENGINE === '3d', ENGINE_WEBGL = ENGINE === 'webgl', IN_3D = ENGINE_3D || ENGINE_WEBGL;
  const WEBGL_TILT_MAX = 68;
  const WEBGL_HEAD_POW = 1;   // heads by their centimetres on the WebGL stage (js/dome.js domeHeadSize)
  const SCENE = IN_3D ? createScene3d({...CATALOG, library: LIBRARY}, ENGINE_WEBGL ? {tiltMax: WEBGL_TILT_MAX, headPow: WEBGL_HEAD_POW, spreadSettle: true} : {})
    : createScene({...CATALOG, library: LIBRARY});
  const {BOUNDS, GIFT_SLOTS, drawHead, drawGift} = SCENE;
  const ENGINE_QUERY = IN_3D ? `?engine=${ENGINE}` : '';   // kept in the bouquet link
  const STORE_KEY = `bouquet-workshop-v2-${SHOP.id}${IN_3D ? `-${ENGINE}` : ''}`;
  /* stems from outside (a save, a link) in the scene's own shape: the 3D scene turns old flat stems into directions */
  const inScene = stems => (IN_3D ? SCENE.fromLegacy(stems) : stems);

  const rub = n => formatMoney(n, SHOP.currency);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const {rng, ATTACH} = ART;
  /* ---------- state ---------- */
  const MAX_STEMS = 51;
  const CARD = {price: SHOP.cardPrice, maxLength:200};
  let state = {stems:[], gifts:{}, card:{on:false, text:''}, wrap: Object.keys(WRAPS)[0], ribbon: Object.keys(RIBBONS)[0], seed:1, nextId:1, view:'side'};
  let selected = null;

  /* the one gate for any outside bouquet, from localStorage or from a link anyone could send (js/bouquet.js) */
  const LIMITS = {maxStems: MAX_STEMS, giftMax: GIFT_MAX, cardMax: CARD.maxLength, bounds: BOUNDS};
  const sanitize = saved => sanitizeBouquet(saved, CATALOG, LIMITS);
  function load() {
    try {
      const clean = sanitize(JSON.parse(localStorage.getItem(STORE_KEY)));
      /* a bouquet saved before buds made room for each other settles now; hand-placed buds stay where they were put.
         No gathering: the saved dome is gathered already, and re-gathering it cost ~60 ms behind the splash.
         The 3D scene keeps a 3D save as it was and only turns old flat stems into directions */
      if (clean) { state = {...state, ...clean, stems: IN_3D ? inScene(clean.stems) : SCENE.settle(clean.stems, null, false)}; return true; }
    } catch (e) { /* storage unavailable: start from a preset */ }
    return false;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* not persisted in this browser */ }
  }

  const newStem = (kind, r) => ({id: state.nextId++, kind, x:200, y:200, rot: Math.round((r() - .5) * 60), manual:false});

  function update(next, {rearrange = true} = {}) {
    const merged = {...state, ...next};
    state = rearrange ? {...merged, stems: SCENE.arrange(merged.stems, merged.seed)} : merged;
    if (selected && !state.stems.some(s => s.id === selected)) selected = null;
    save();
    render();
  }

  const countOf = kind => state.stems.filter(s => s.kind === kind).length;

  function setCount(kind, delta) {
    /* one flower in or out changes the bouquet as it stands (js/scene.js insert / remove): only its neighbours move.
       Re-arranging the whole dome for it sent a third of the buds flying across the bouquet, each one gliding */
    if (delta > 0) {
      if (state.stems.length >= MAX_STEMS) return;
      update({stems: SCENE.insert(state.stems, newStem(kind, rng(state.nextId * 31)))}, {rearrange:false});
      return;
    }
    const idx = state.stems.map(s => s.kind).lastIndexOf(kind);
    if (idx < 0) return;
    update({stems: SCENE.remove(state.stems, state.stems[idx].id)}, {rearrange:false});
  }

  function setGift(key, delta) {
    const n = clamp((state.gifts[key] || 0) + delta, 0, GIFT_MAX);
    const {[key]: _, ...rest} = state.gifts;
    update({gifts: n ? {...rest, [key]: n} : rest}, {rearrange:false});
  }

  /* replacing the whole bouquet is the only destructive action, so it always offers undo */
  let undoState = null, toastTimer = 0;
  const TOAST_MS = 6000;
  function hideToast() { document.getElementById('toast').hidden = true; undoState = null; clearTimeout(toastTimer); }
  function replaceWithUndo(next, message, {rearrange = true} = {}) {
    const hadContent = state.stems.length || Object.keys(state.gifts).length;
    const prev = state;
    selected = null;
    update(next, {rearrange});
    if (!hadContent) return;
    undoState = prev;
    document.getElementById('toastText').textContent = message;
    document.getElementById('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, TOAST_MS);
  }
  function undo() {
    if (!undoState) return;
    state = undoState;
    selected = null;
    hideToast();
    save();
    render();
  }

  function applyPreset(p) {
    const r = rng(Date.now() & 0xffff);
    const stems = Object.entries(p.items).flatMap(([kind, n]) => Array.from({length:n}, () => newStem(kind, r)));
    replaceWithUndo({stems, gifts: {...(p.gifts || {})}, wrap:p.wrap, ribbon:p.ribbon, seed: Math.floor(r() * 1e6)},
      `Собрали «${p.name}»`);
  }

  /* ---------- stage ---------- */
  const svg = document.getElementById('stage');

  const toView = s => SCENE.toView(s, state.view, state.stems);

  /* the frame follows the drawn bouquet; it stays put while a bud is dragged and catches up on release */
  /* what the eye sees as the bouquet: drawn shapes (wrap, stems, bow, gifts) plus each head at its real size.
     Not svg.getBBox(): the paper grain is an 800×900 clipped rect and the flower photos have wide transparent margins. */
  const SHAPES = 'path, ellipse:not(.ground), polygon, circle:not([fill="transparent"]):not([stroke-dasharray]), rect.wrap-box';   // wrap-box: a photo wrap's paper (js/scene.js)
  function sceneBox() {
    const toRoot = svg.getScreenCTM()?.inverse();
    // not laid out (hidden), or no flowers yet (the empty wrap is a placeholder): the base frame
    if (!toRoot || !state.stems.length) return {x:0, y:0, width:0, height:0};
    const shapes = [...svg.querySelectorAll(SHAPES)].filter(el => !el.closest('defs, clipPath, .head')).map(el => {
      const b = el.getBBox(), m = toRoot.multiply(el.getScreenCTM());
      const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
        .map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
      return {x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys)};
    });
    return unionBox([...shapes, ...SCENE.headBoxes(state.stems, state.view)]);
  }

  let framedView = null, frameTarget = null;   // frameTarget: where the frame is or is gliding to
  /* arrow-key nudges hold the frame like a drag does; it catches up once the keys rest */
  const NUDGE_SETTLE_MS = 500;
  let nudgeHold = 0;
  function holdFrameForNudge(id) {
    clearTimeout(nudgeHold);
    nudgeHold = setTimeout(() => { nudgeHold = 0; putDown(id); }, NUDGE_SETTLE_MS);
  }
  /* a bud put down by hand: its neighbours make room and glide aside (js/motion.js), the frame catches up, the bud sways */
  function putDown(id) {
    if (state.stems.some(s => s.id === id)) {
      state = {...state, stems: SCENE.settle(state.stems, id)};
      save();
      renderOrderLinks(receiptLines());
    }
    renderStage();
    if (!ENGINE_WEBGL) swayStem(id);   // the WebGL stage has no sway yet
  }
  /* the bud just put down rocks towards the edge it leans to */
  function swayStem(id) {
    const s = state.stems.find(x => x.id === id);
    if (!s) return;
    const side = Math.sign(SCENE.lean(s, state.stems));
    window.stageMotion?.sway(svg, id, headCm(KINDS[s.kind]), side);
    window.stageMotion?.swayTails(svg, side);   // the bouquet shifts, the ribbon tails swing after it
  }
  /* a jump also stops a glide still running from the other view */
  const setFrame = f => window.stageMotion ? window.stageMotion.setViewBox(svg, f) : svg.setAttribute('viewBox', frameToViewBox(f));
  /* the first paint is still: under the splash every bud used to grow in and every stem draw itself (~290 animations),
     each frame repainting the whole stage behind the splash, which stuttered on it */
  let stageStill = true;
  /* the chosen wrap's photos, every size and view (~0.3 MB), fetched once: a size change then swaps a picture already loaded */
  const preloaded = new Set();
  function preloadWrap(key) {
    const views = ENGINE_3D && CATALOG.wraps[key] && CATALOG.wraps[key].views;
    if (!views || preloaded.has(key)) return;
    preloaded.add(key);
    views.sizes.forEach(s => ['side', 'top'].forEach(v => { new Image().src = s[v].src; }));
  }
  function renderStage(quiet) {
    if (ENGINE_WEBGL) {
      if (!webgl) return;   // nothing until the stage is ready, see below
      webgl.update(state.stems, selected, {wrap: state.wrap, ribbon: state.ribbon});
      // the camera follows the state's view, so «Отменить» turns it back too (the stage keeps a view asked before its first fit)
      if (state.view !== shownView) { webgl.setView(state.view); shownView = state.view; }
      return;
    }
    const snap = quiet || stageStill ? null : window.stageMotion?.before(svg);
    // while a bud is dragged the 3D stage keeps the wrap photo's size, so the paper does not flicker (js/scene3d.js)
    const {base, label, markup} = SCENE.render(state, selected, {dragging: Boolean(drag || nudgeHold)}), jump = framedView !== state.view;
    preloadWrap(state.wrap);
    if (jump) {
      frameTarget = {x:0, y:0, ...base};
      setFrame(frameTarget);
    }
    framedView = state.view;
    svg.setAttribute('aria-label', label);
    svg.innerHTML = markup;
    // measured before after(): heads that float away are appended there and must not widen the frame
    const next = drag || nudgeHold ? null : fitFrame(sceneBox(), base);
    window.stageMotion?.after(svg, snap);   // still the old viewBox, so new heads grow in
    if (!next || sameFrame(next, frameTarget)) return;
    frameTarget = next;
    if (jump || !window.stageMotion) setFrame(next);
    else window.stageMotion.tweenViewBox(svg, next);
  }

  /* drag & select */
  let drag = null;
  const toSvg = ev => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  svg.addEventListener('pointerdown', ev => {
    const g = ev.target.closest('.head');
    if (!g) { selected = null; render(); return; }
    const id = Number(g.dataset.id), s = state.stems.find(x => x.id === id), p = toSvg(ev), v = toView(s);
    selected = id;
    drag = {id, dx: v.x - p.x, dy: v.y - p.y, moved:false};
    svg.setPointerCapture(ev.pointerId);
    render();
  });
  svg.addEventListener('pointermove', ev => {
    if (!drag) return;
    // the scene moves the bud under the finger (the 3D one also makes its neighbours give way at once)
    const p = toSvg(ev);
    drag.moved = true;
    state = {...state, stems: SCENE.drag(state.stems, drag.id, p.x + drag.dx, p.y + drag.dy, state.view)};
    renderStage(true);
    svg.querySelector(`.head[data-id="${drag.id}"]`)?.classList.add('dragging');
  });
  /* a moved stem changes the layout link inside the order message */
  const endDrag = () => {
    const moved = drag?.moved, id = drag?.id;
    drag = null;
    if (moved) putDown(id);   // the frame was frozen during the drag
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  /* ---------- the WebGL stage (?engine=webgl): js/stage3d/ draws the bouquet on a canvas in place of the SVG ----------
     Its module (js/stage3d/boot.js) runs after this script and says so with 'stage3d-ready'. The stage turns the camera and
     drags buds on their sphere itself; the layout stays here. Gifts are not drawn on it yet, they stay in the order */
  let webgl = null, shownView = 'side';   // the view the WebGL camera was last sent to
  /* the module's own events (js/stage3d/boot.js); a failed download rejects, so the error screen shows instead of an
     endless «loading» */
  const whenStage3d = () => new Promise((resolve, reject) => {
    if (typeof window.stage3d?.createStage3d === 'function') return resolve(window.stage3d);
    if (window.stage3dFailed) return reject(new Error('the WebGL stage module did not load'));
    const ready = () => { document.removeEventListener('stage3d-failed', failed); resolve(window.stage3d); };
    const failed = () => { document.removeEventListener('stage3d-ready', ready); reject(new Error('the WebGL stage module did not load')); };
    document.addEventListener('stage3d-ready', ready, {once: true});
    document.addEventListener('stage3d-failed', failed, {once: true});
  });
  /* no stage (the module did not load, no WebGL): say so where the bouquet would be; the list, prices and the order work */
  function showStageError(err) {
    console.error('stage3d: the WebGL stage did not start', err);
    document.getElementById('stageError').hidden = false;
    render();   // «Показать вживую» needs the stage's picture: render() keeps it off while webgl is null
  }
  function startStage() {
    const canvas = document.getElementById('stage3dCanvas');
    document.getElementById('stageError').hidden = true;
    whenStage3d().then(({createStage3d}) => {
      webgl = createStage3d({canvas, kinds: KINDS, wraps: WRAPS, ribbons: RIBBONS, tiltMax: WEBGL_TILT_MAX, layoutOf: SCENE.layout3d,
        onPick: id => { selected = id; render(); },
        onDrag: (id, az, tilt) => { state = {...state, stems: SCENE.dragTo(state.stems, id, az, tilt)}; renderStage(); },
        onDrop: id => putDown(id),
        onEmpty: () => { selected = null; render(); },
      });
      shownView = null;   // the new stage opens on its side view: renderStage hands it the state's view
      render();
    }).catch(showStageError);
  }
  if (ENGINE_WEBGL) {
    svg.setAttribute('hidden', '');
    document.getElementById('stage3dCanvas').hidden = false;
    /* a failed module download stays failed for the page's life (three.js included): only a reload fetches it anew. The
       bouquet itself is kept (js/app.js saves it), so the customer loses nothing */
    document.getElementById('stageRetry').addEventListener('click', () => location.reload());
    startStage();
  }

  /* ---------- panel ---------- */
  const $ = id => document.getElementById(id);
  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
  };
  const stemsText = n => `${n} ${plural(n, 'стебель', 'стебля', 'стеблей')}`;
  const icon = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));

  const flowerCount = () => state.stems.filter(s => !KINDS[s.kind].filler).length;
  const giftCount = () => Object.values(state.gifts).reduce((a, n) => a + n, 0);

  /* AI photo of the assembled bouquet */
  const STAGE_LOADING = 'Макет ещё загружается, попробуйте через пару секунд';
  const realPhoto = initRealisticPhoto({
    dialog: $('realDialog'), triggers: [$('realBtn'), $('realBtnOrder')], stage: $('stage'),
    getComposition: () => composition(state.stems, state.wrap, state.ribbon),
    onOrder: () => openOrder(),
    ...(ENGINE_WEBGL ? {capture: () => (webgl ? webgl.snapshot() : Promise.reject(new Error(STAGE_LOADING)))} : {}),
  });
  const preview = kind => flowerThumb(KINDS[kind])   // js/catalog.js: the new side photo where there is one
    ? `<img src="${flowerThumb(KINDS[kind])}" alt="" loading="lazy" width="96" height="96">`
    : `<svg viewBox="-34 -46 68 92" aria-hidden="true"><path d="M0 ${ATTACH[KINDS[kind].type] || 0}V46" stroke="#5C8A4C" stroke-width="2.3"/>${drawHead(kind)}</svg>`;
  const giftPreview = key => `<svg viewBox="-36 -86 72 90" aria-hidden="true">${drawGift(key, 'list')}</svg>`;

  /* one catalog row: "Добавить" until picked, then a stepper */
  function rowItem({attr, key, name, price, n, art, canAdd}) {
    const control = n
      ? `<div class="stepper" role="group" aria-label="Количество: ${esc(name)}">`
        + `<button type="button" data-${attr}="${key}" data-d="-1" aria-label="Убрать один: ${esc(name)}">${icon('minus')}</button>`
        + `<output aria-live="polite">${n}</output>`
        + `<button type="button" data-${attr}="${key}" data-d="1" aria-label="Добавить ещё: ${esc(name)}"${canAdd ? '' : ' disabled'}>${icon('plus')}</button></div>`
      : `<button type="button" class="add" data-${attr}="${key}" data-d="1" aria-label="Добавить: ${esc(name)}"${canAdd ? '' : ' disabled'}>${icon('plus')}<span>Добавить</span></button>`;
    return `<div class="row-item${n ? ' on' : ''}"><div class="thumb">${art}</div>`
      + `<div class="row-text"><b>${esc(name)}</b><span>${rub(price)} / шт</span></div>${control}</div>`;
  }

  /* catalog filter: 'all', 'picked' or a FLOWER_GROUPS key; view state only, not saved */
  let flowerFilter = 'all';
  const matchesFilter = (kind, filter) => filter === 'all' || (filter === 'picked' ? countOf(kind) > 0 : flowerGroup(KINDS[kind]) === filter);

  function renderFilters() {
    const kinds = Object.keys(KINDS), picked = kinds.filter(k => countOf(k) > 0).length;
    const chips = [{key:'all', label:'Все'},
      ...FLOWER_GROUPS.filter(g => kinds.some(k => flowerGroup(KINDS[k]) === g.key)).map(g => ({key:g.key, label:g.label})),
      {key:'picked', label:'В букете', n:picked}];
    $('flowerFilters').innerHTML = chips.map(c =>
      `<button type="button" data-filter="${c.key}" aria-pressed="${c.key === flowerFilter}">${c.label}${c.n ? `<span class="badge">${c.n}</span>` : ''}</button>`).join('');
  }

  let renderedGifts = null;
  function renderCatalog() {
    const full = state.stems.length >= MAX_STEMS;
    const shown = Object.keys(KINDS).filter(kind => matchesFilter(kind, flowerFilter));
    const row = kind => rowItem({attr:'kind', key:kind, name:KINDS[kind].name, price:KINDS[kind].price, n:countOf(kind), art:preview(kind), canAdd:!full});
    /* on "Все" the picked flowers come first, so the steppers stay in one place */
    const picked = flowerFilter === 'all' ? shown.filter(k => countOf(k)) : [];
    const rest = shown.filter(k => !picked.includes(k));
    renderFilters();
    $('catalog').innerHTML = !shown.length
      ? `<p class="list-empty">В букете пока нет цветов. <button type="button" class="link" data-filter="all">Показать все</button></p>`
      : (picked.length ? `<p class="list-label">В букете · ${picked.length}</p>${picked.map(row).join('')}<p class="list-label">Ещё цветы</p>` : '')
        + rest.map(row).join('');
    // the gift list (shaded drawings, ~40 KB of markup) is rebuilt only when the gifts change, not on every added flower
    const giftsKey = JSON.stringify(state.gifts);
    if (giftsKey !== renderedGifts) {
      renderedGifts = giftsKey;
      $('gifts').innerHTML = Object.entries(GIFTS).map(([key, g]) => {
        const n = state.gifts[key] || 0;
        return rowItem({attr:'gift', key, name:g.name, price:g.price, n, art:giftPreview(key), canAdd: n < GIFT_MAX});
      }).join('');
    }
    window.stageMotion?.bumpSteppers($('builder'));
  }

  const wrapFill = v => v.front ? `background:linear-gradient(135deg,${v.front} 50%,${v.side} 50%)`
    : 'background:repeating-linear-gradient(45deg,transparent 0 4px,rgba(127,127,127,.35) 4px 6px)';
  function renderDecor() {
    $('wraps').innerHTML = Object.entries(WRAPS).map(([key, v]) =>
      `<button type="button" class="opt" data-wrap="${key}" aria-pressed="${key === state.wrap}"><i style="${wrapFill(v)}"></i>`
      + `<span>${esc(v.name)}<small>${v.price ? '+' + rub(v.price) : 'бесплатно'}</small></span></button>`).join('');
    $('ribbons').innerHTML = Object.entries(RIBBONS).map(([key, v]) =>
      `<button type="button" class="rib" data-ribbon="${key}" aria-pressed="${key === state.ribbon}"><i style="background:${v.color}"></i>${esc(v.name)}</button>`).join('');
  }

  /* the receipt and the order message (js/bouquet.js); the preset whose flowers match exactly gives a friendlier title */
  const receiptLines = () => orderLines(state, CATALOG, CARD.price);
  const presetMatch = () => matchingPreset(state, CATALOG, PRESETS);
  function bouquetSummary() {
    const g = giftCount(), p = presetMatch();
    const base = state.stems.length ? stemsText(state.stems.length) : 'Букет пустой';
    return `${p ? `${p.name} · ` : ''}${base}${g ? ` + ${g} ${plural(g, 'подарок', 'подарка', 'подарков')}` : ''}`;
  }

  function renderBar(lines) {
    $('barTotal').textContent = rub(orderTotal(lines));
    window.stageMotion?.rollIfChanged($('barTotal'));
    $('barMeta').textContent = state.stems.length || giftCount() ? `${bouquetSummary()} · состав` : 'Букет пустой';
    const empty = !lines.length;
    $('toOrder').disabled = empty;
    $('toOrder').lastChild.textContent = empty ? 'Добавьте цветы' : 'Заказать';
  }

  let floristMode = false;   // opened from a florist link: a read-only checklist
  function renderOrderView(lines) {
    const noteHtml = l => l.note === undefined ? '' : `<small>${l.note ? '«' + esc(l.note) + '»' : 'Текст пока не написан'}</small>`;
    const qty = l => l.n ? `<small>${l.n} × ${rub(l.unit)}</small>` : '';
    const check = floristMode ? `<input type="checkbox" aria-label="Собрано">` : '';
    $('lines').innerHTML = lines.length
      ? lines.map(l => `<li><span>${check}<span>${esc(l.name || l.label)}${qty(l)}${noteHtml(l)}</span></span>`
        + `<span class="sum">${l.sum ? rub(l.sum) : 'бесплатно'}</span></li>`).join('')
      : `<li class="empty">Букет пока пустой</li>`;
    $('total').textContent = rub(orderTotal(lines));
    const p = presetMatch();
    $('orderTitle').textContent = floristMode ? 'Макет заказа' : p ? p.name : 'Ваш заказ';
    $('orderEyebrow').textContent = floristMode ? `${SHOP.name} · просмотр` : p ? 'Ваш заказ' : SHOP.name;
    $('orderLead').textContent = floristMode
      ? `${bouquetSummary()}. Отметьте собранное — макет выше по кнопке «Посмотреть макет».`
      : `${bouquetSummary()}. Ссылка на этот макет будет в сообщении — флорист соберёт так же.`;
    $('backLabel').textContent = floristMode ? 'Посмотреть макет' : 'Изменить букет';
    $('msgBox').hidden = floristMode;
    $('wa').hidden = floristMode;
    $('cloneLink').hidden = !floristMode;
    $('msgPreview').textContent = orderText(lines, {heading: ORDER_GREETING, link: bouquetLink()});
  }

  function renderReceipt() {
    const lines = receiptLines();
    renderBar(lines);
    renderOrderLinks(lines);
    if (!$('orderView').hidden) renderOrderView(lines);
  }

  const shopPhone = normalizePhone(SHOP.whatsapp);
  const orderText = (lines, opts) => orderMessage(lines, {currency: SHOP.currency, ...opts});
  /* only a published page has an address the florist can open */
  const bouquetLink = () => /^https?:$/.test(location.protocol) && state.stems.length
    ? `${location.origin}${location.pathname}${ENGINE_QUERY}#b=${encodeBouquet(state)}` : undefined;
  /* null while the order cannot be sent: empty bouquet or no shop number */
  function orderLink(lines) {
    if (!lines.length || !shopPhone) return null;
    return whatsappUrl(shopPhone, orderText(lines, {heading: ORDER_GREETING, link: bouquetLink()}));
  }
  /* plain links, not window.open: the Instagram in-app browser blocks pop-ups */
  function renderOrderLinks(lines) {
    const href = orderLink(lines);
    const label = !lines.length ? 'Добавьте цветы' : !shopPhone ? 'Номер магазина не настроен' : 'Заказать в WhatsApp';
    for (const a of [$('wa'), $('waBar')]) {
      if (href) { a.href = href; a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
      a.lastChild.textContent = label;
    }
  }

  function renderCard() {
    document.querySelectorAll('#cardMode button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.card === 'on') === state.card.on)));
    $('cardField').hidden = !state.card.on;
    const ta = $('cardText');
    if (ta.value !== state.card.text) ta.value = state.card.text;
    $('cardCounter').textContent = `${state.card.text.length} / ${CARD.maxLength}`;
  }

  /* the main flower the bouquet has most of: the one "+1" adds */
  const leadKind = () => Object.keys(KINDS).filter(k => !KINDS[k].filler && countOf(k)).sort((a, b) => countOf(b) - countOf(a))[0];

  function renderStatus() {
    const n = flowerCount(), all = state.stems.length;
    const banner = (cls, text, action = '') => `<div class="banner ${cls}" role="status">${icon('info')}<span>${text}</span>${action}</div>`;
    const out = [];
    if (all >= MAX_STEMS) out.push(banner('err', `Максимум — ${MAX_STEMS} стебель. Чтобы добавить другой цветок, уберите один`));
    else if (n && n % 2 === 0) out.push(banner('warn', 'Чётное число дарят на траурных церемониях',
      `<button type="button" data-plus="${leadKind()}">+1 цветок</button>`));
    // one line on a phone too, so it is as tall as the even-number warning it alternates with
    else if (n) out.push(banner('ok', `${n} — нечётное число, подходит для подарка<span class="d-only">. Максимум — ${MAX_STEMS} стебель</span>`));
    else if (!all) out.push(banner('info', 'Для подарка выбирайте нечётное число стеблей'));
    const giftKinds = Object.keys(state.gifts).length, slots = GIFT_SLOTS.side.length;
    if (giftKinds > slots) out.push(banner('info', `На макете ${slots} подарка из ${giftKinds}, в заказе все`));
    $('status').innerHTML = out.join('');

    $('countPill').innerHTML = `${icon('stem')}${all >= MAX_STEMS ? `${all} из ${MAX_STEMS}` : stemsText(all)}`;
    $('emptyNote').hidden = all > 0;
    renderSizePill();
    $('shuffle').disabled = $('clear').disabled = !all && !giftCount();
    realPhoto.setEnabled(all > 0 && (!ENGINE_WEBGL || Boolean(webgl)));   // the WebGL stage gives the picture
    const sel = selected && state.stems.find(s => s.id === selected);
    $('selBar').hidden = !sel;
    if (sel) $('selName').textContent = KINDS[sel.kind].name;
    $('tabFlowersN').textContent = all || '';
    $('tabGiftsN').textContent = giftCount() || '';
  }

  /* rough bouquet size from typical flower sizes (js/library.js), the shop may correct them in js/shop.js.
     Only the wrap margin is converted from the drawing, at the library rose's scale. */
  const REF_ROSE = LIBRARY.flowers.rose_red;
  const WRAP_PAD_CM = WRAP_PAD * REF_ROSE.cm.head / (REF_ROSE.photo.size * SCENE.PHOTO_HEAD_SCALE);
  function renderSizePill() {
    const pad = state.wrap === 'none' ? 0 : WRAP_PAD_CM;
    // the WebGL stage stands at its real size, which a big dome may take past the promise: the pill reads the stage
    const staged = ENGINE_WEBGL && stageSizeOf(SCENE.layout3d(state.stems), KINDS, pad);
    const size = ENGINE_WEBGL ? staged && {height: staged.heightCm, diameter: staged.diameterCm} : bouquetSizeCm(state.stems.map(s => KINDS[s.kind]), pad);
    $('sizePill').hidden = !size;
    if (size) $('sizePill').textContent = `≈ ${size.height} см · Ø ${size.diameter} см`;
  }

  function render() {
    renderStage(); renderCatalog(); renderDecor(); renderReceipt(); renderStatus(); renderCard();
    document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
  }

  /* ---------- presets ---------- */
  const PRESET_THUMBS = 3;
  /* the preset's main flowers, most numerous first, as overlapping round photos */
  const presetThumbs = p => `<span class="cthumbs" aria-hidden="true">${p.gifts ? '<span class="tag">с подарком</span>' : ''}${Object.entries(p.items)
    .filter(([k]) => !KINDS[k].filler).sort((a, b) => b[1] - a[1]).slice(0, PRESET_THUMBS)
    .map(([k]) => `<span class="ct">${preview(k)}</span>`).join('')}</span>`;
  $('presets').innerHTML = PRESETS.map((p, i) =>
    `<button type="button" class="combo" data-preset="${i}">${presetThumbs(p)}<span class="cn">${esc(p.name)}</span>`
    + `<span class="cd">${esc(p.desc)} · ${presetStems(p)} шт</span><span class="cp">${rub(presetPrice(p, CATALOG))}</span></button>`).join('');

  /* ---------- tabs ---------- */
  const TABS = ['presets', 'flowers', 'gifts', 'wrap', 'card'];
  let tab = 'presets';
  function showTab(name, {focus = false, scroll = true} = {}) {
    tab = name;
    for (const t of TABS) {
      const b = $(`t-${t}`), on = t === name;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      $(`p-${t}`).hidden = !on;
    }
    if (focus) $(`t-${name}`).focus();
    $(`t-${name}`).scrollIntoView({block:'nearest', inline:'nearest'});
    /* keep the tab bar where it was: a short panel must not leave the page scrolled past it */
    if (scroll && window.scrollY > tabsAnchor()) window.scrollTo({top: tabsAnchor()});
  }
  const tabsAnchor = () => $('tabs').getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle($('tabs')).top || 0);
  $('tabs').addEventListener('click', ev => { const b = ev.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  $('tabs').addEventListener('keydown', ev => {
    const d = {ArrowRight:1, ArrowLeft:-1}[ev.key];
    if (!d) return;
    ev.preventDefault();
    showTab(TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length], {focus:true});
  });

  /* ---------- panel events ---------- */
  document.querySelector('.panel').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b || b.closest('#tabs') || b.closest('#bar')) return;
    if (b.dataset.filter) {
      flowerFilter = b.dataset.filter;
      renderCatalog();
      document.querySelector(`#flowerFilters [data-filter="${flowerFilter}"]`).scrollIntoView({block:'nearest', inline:'nearest'});
      return;
    }
    if (b.dataset.goto) showTab(b.dataset.goto);
    else if (b.dataset.kind) setCount(b.dataset.kind, Number(b.dataset.d));
    else if (b.dataset.gift) setGift(b.dataset.gift, Number(b.dataset.d));
    else if (b.dataset.wrap) update({wrap: b.dataset.wrap}, {rearrange:false});
    else if (b.dataset.ribbon) update({ribbon: b.dataset.ribbon}, {rearrange:false});
    else if (b.dataset.preset) applyPreset(PRESETS[Number(b.dataset.preset)]);
    else if (b.dataset.phrase) {
      const t = state.card.text.trim(), next = (t ? `${t} ${b.dataset.phrase}` : b.dataset.phrase);
      update({card: {on:true, text: Array.from(next).slice(0, CARD.maxLength).join('')}}, {rearrange:false});
    }
    else if (b.dataset.card) {
      update({card: {...state.card, on: b.dataset.card === 'on'}}, {rearrange:false});
      if (state.card.on) $('cardText').focus();
    }
  });
  $('status').addEventListener('click', ev => {
    const b = ev.target.closest('[data-plus]');
    if (b && hasKey(KINDS, b.dataset.plus)) setCount(b.dataset.plus, 1);
  });

  /* typing must not re-render the panel, or the textarea would lose focus */
  $('cardText').addEventListener('input', ev => {
    state = {...state, card: {...state.card, text: ev.target.value.slice(0, CARD.maxLength)}};
    save();
    renderReceipt();
    $('cardCounter').textContent = `${state.card.text.length} / ${CARD.maxLength}`;
  });

  /* ---------- stage size: full → compact while scrolling the list → mini while typing the card ---------- */
  const stageCol = document.querySelector('.stage-col');
  const COMPACT_AFTER = 24;
  let mini = false, expanded = false, lastTabsTop = '';
  const phoneLayout = matchMedia('(max-width:959px)');
  /* on phones the stage fills the screen above the catalogue panel (js/sheet.js): no compact / mini sizes there */
  const sheet = initSheet({panel: document.querySelector('.panel'), handle: $('sheetHandle'), grips: [$('sheetHandle'), $('tabs')], bar: $('bar')});
  let sheetBeforeCard = null;
  function layoutStage() {
    if (phoneLayout.matches) {
      stageCol.classList.remove('mini', 'compact');
      $('expand').hidden = true;
      return;
    }
    const scrolled = window.scrollY > tabsAnchor() + COMPACT_AFTER - stageCol.offsetHeight;
    stageCol.classList.toggle('mini', mini && !expanded);
    stageCol.classList.toggle('compact', !mini && scrolled && !expanded);
    $('expand').hidden = !(mini || scrolled) || expanded;
    // runs on every scroll event: the root's style is touched only when the value changes, or the whole page restyles
    const tabsTop = `${stageCol.offsetHeight}px`;
    if (tabsTop !== lastTabsTop) { lastTabsTop = tabsTop; document.documentElement.style.setProperty('--tabs-top', tabsTop); }
  }
  addEventListener('scroll', () => { if (expanded && window.scrollY < 4) expanded = false; layoutStage(); }, {passive:true});
  addEventListener('resize', layoutStage);
  $('cardText').addEventListener('focus', () => {
    mini = true; expanded = false;
    if (phoneLayout.matches) { sheetBeforeCard = sheet.get(); sheet.set('full'); }
    layoutStage();
  });
  $('cardText').addEventListener('blur', () => {
    mini = false;
    if (phoneLayout.matches && sheetBeforeCard) { sheet.set(sheetBeforeCard); sheetBeforeCard = null; }
    layoutStage();
  });
  phoneLayout.addEventListener('change', layoutStage);
  $('expand').addEventListener('click', () => { expanded = true; layoutStage(); });

  /* ---------- order view ---------- */
  function openOrder({push = true} = {}) {
    if (!receiptLines().length && !floristMode) return;
    $('orderView').hidden = false;
    document.body.classList.add('ordering');
    renderOrderView(receiptLines());
    window.scrollTo({top:0});
    /* a history entry, so the phone's back button returns to the builder instead of leaving the shop */
    if (push) history.pushState({order:true}, '');
    $('orderTitle').focus({preventScroll:true});
  }
  function closeOrder() {
    $('orderView').hidden = true;
    document.body.classList.remove('ordering');
    sheet.refresh();
    layoutStage();
  }
  $('orderTitle').tabIndex = -1;
  $('toOrder').addEventListener('click', () => openOrder());
  $('toOrderSum').addEventListener('click', () => openOrder());
  $('backToBuilder').addEventListener('click', () => { if (history.state?.order) history.back(); else closeOrder(); });
  addEventListener('popstate', () => { if (!history.state?.order) closeOrder(); });
  $('cloneLink').addEventListener('click', () => { floristMode = false; $('backToBuilder').click(); });

  $('undo').addEventListener('click', undo);
  $('views').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-view]');
    if (!b) return;
    update({view: b.dataset.view}, {rearrange:false});   // renderStage turns the WebGL camera
  });

  const removeSelected = () => { if (selected) update({stems: SCENE.remove(state.stems, selected)}, {rearrange:false}); };
  $('removeSel').addEventListener('click', removeSelected);
  const NUDGE = {ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1]};
  const NUDGE_STEP = 6, NUDGE_STEP_FAST = 18;
  /* on the WebGL stage a step is in degrees on the bud's sphere: ←/→ round the bouquet, ↑/↓ up and down its lean */
  const nudgeOnSphere = (id, [dx, dy], step) => {
    const s = state.stems.find(x => x.id === id);
    return SCENE.dragTo(state.stems, id, s.az + dx * step, s.tilt + dy * step);
  };
  document.addEventListener('keydown', ev => {
    if (!selected || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.closest('#tabs')) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); removeSelected(); return; }
    if (ev.key === 'Escape') { selected = null; render(); return; }
    const dir = NUDGE[ev.key];
    if (!dir) return;
    ev.preventDefault();
    const step = ev.shiftKey ? NUDGE_STEP_FAST : NUDGE_STEP;
    state = {...state, stems: ENGINE_WEBGL ? nudgeOnSphere(selected, dir, step) : SCENE.nudge(state.stems, selected, dir[0] * step, dir[1] * step, state.view)};
    save();
    renderOrderLinks(receiptLines());
    holdFrameForNudge(selected);
    renderStage();
  });
  $('shuffle').addEventListener('click', () =>
    update({seed: state.seed + 1, stems: state.stems.map(s => ({...s, manual:false}))}));
  $('clear').addEventListener('click', () => replaceWithUndo({stems: [], gifts: {}}, 'Букет очищен'));

  const COPIED_MS = 1800;
  $('copy').addEventListener('click', () => {
    const btn = $('copy'), text = orderText(receiptLines()), fb = $('copyFallback');
    const showFallback = () => { fb.value = text; fb.hidden = false; fb.focus(); fb.select(); };
    try {
      navigator.clipboard.writeText(text).then(() => {
        fb.hidden = true;
        btn.textContent = 'Скопировано — вставьте в любой чат';
        setTimeout(() => { btn.textContent = 'Скопировать состав'; }, COPIED_MS);
      }, showFallback);
    } catch (e) { showFallback(); }
  });

  /* header comes from the shop config; textContent, not markup */
  document.title = SHOP.name;
  $('shopName').textContent = SHOP.name;
  $('shopTagline').textContent = SHOP.tagline;
  $('logo').textContent = SHOP.name.trim().charAt(0).toUpperCase();
  const contact = $('waContact');
  if (shopPhone) contact.href = whatsappUrl(shopPhone, 'Здравствуйте! У меня вопрос по букету');
  else contact.hidden = true;
  $('cardPrice').textContent = '+' + rub(CARD.price);

  const returning = load();
  document.body.classList.toggle('returning', returning);
  if (returning) { render(); showTab('flowers', {scroll:false}); }
  else { if (PRESETS.length) applyPreset(PRESETS[0]); else render(); showTab('presets', {scroll:false}); }
  layoutStage();

  /* a bouquet link from an order message: show it as the florist's checklist, keep the visitor's own bouquet one "undo" away */
  const LINK_PREFIX = '#b=';
  if (location.hash.startsWith(LINK_PREFIX)) {
    const clean = sanitize(decodeBouquet(location.hash.slice(LINK_PREFIX.length)));
    history.replaceState(null, '', location.pathname + location.search);
    /* positions come from the link as they are: re-arranging would move the stems the customer never touched */
    if (clean) {
      replaceWithUndo({...clean, stems: inScene(clean.stems), view: state.view}, 'Открыт букет по ссылке', {rearrange: false});
      floristMode = true;
      openOrder();
    }
  }
  stageStill = false;   // from here on, changes the customer makes move on the stage
})();
