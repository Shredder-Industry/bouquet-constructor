(() => {
  const CATALOG = applyShop(LIBRARY, SHOP);
  const {kinds: KINDS, wraps: WRAPS, ribbons: RIBBONS, gifts: GIFTS, presets: PRESETS, problems: SHOP_PROBLEMS} = CATALOG;
  // a typo in js/shop.js must not pass unnoticed: the shop's developer sees it in the console, buyers see the library sizes
  if (SHOP_PROBLEMS.length) console.warn(`js/shop.js: пропущены неверные размеры\n${SHOP_PROBLEMS.join('\n')}`);
  const GIFT_MAX = 3;
  /* the dome layout (js/scene3d.js), steep enough for the paper to hug it, drawn by the WebGL stage (js/stage3d/) */
  const WEBGL_TILT_MAX = 68;
  /* a bud dragged on the WebGL stage: the heads are packed on a flat cap (js/dome-pack.js DOME_PACK_CAP 30°) and stand
     vertical over it, so a drag reaches a little past its rim, not to the old dome's 68° */
  const WEBGL_DRAG_TILT_MAX = 40;
  const WEBGL_HEAD_POW = 1;   // heads by their centimetres on the WebGL stage (js/dome.js domeHeadSize)
  /* the heads drawn this much smaller against the paper and stems (picked by eye on a 100/75/50 % stand, the user 2026-12-05) */
  const WEBGL_HEAD_SCALE = .75;
  /* the catalogue: the list of rows, or the florist's workshop shelf (js/workshop.js, the shop's or ?catalogue=) */
  const CATALOGUE = catalogueMode(location.search, SHOP);
  document.documentElement.dataset.catalogue = CATALOGUE;
  let workshop = null;   // the shelf's gestures (js/workshop-ui.js), wired below once the panel is set up
  const SCENE_OPTS = {tiltMax: WEBGL_TILT_MAX, headPow: WEBGL_HEAD_POW, headScale: WEBGL_HEAD_SCALE};
  const SCENE = createScene3d({...CATALOG, library: LIBRARY}, SCENE_OPTS);
  const {BOUNDS, GIFT_SLOTS, drawHead, drawGift} = SCENE;   // drawHead, drawGift: the catalogue thumbnails
  /* the same key the flat stage saved under: a customer's old bouquet opens on the new stage */
  const STORE_KEY = `bouquet-workshop-v2-${SHOP.id}`;
  /* stems from outside (a save, a link, sanitized): laid with this packing they stay as the customer left them; laid
     with an older one (or flat) they are laid again */
  const inScene = saved => (saved.layout === SCENE.LAYOUT_VERSION ? saved.stems : SCENE.arrange(saved.stems, saved.seed));

  const rub = n => formatMoney(n, SHOP.currency);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const {rng, ATTACH} = ART;
  /* ---------- state ---------- */
  const MAX_STEMS = 201;
  const CARD = {price: SHOP.cardPrice, maxLength:200};
  let state = {stems:[], gifts:{}, card:{on:false, text:''}, wrap: Object.keys(WRAPS)[0], ribbon: Object.keys(RIBBONS)[0], seed:1, nextId:1, view:'side', layout: SCENE.LAYOUT_VERSION, place:{}};
  let selected = null;

  /* the one gate for any outside bouquet, from localStorage or from a link anyone could send (js/bouquet.js) */
  const LIMITS = {maxStems: MAX_STEMS, giftMax: GIFT_MAX, cardMax: CARD.maxLength, bounds: BOUNDS};
  const sanitize = saved => sanitizeBouquet(saved, CATALOG, LIMITS);
  function load() {
    try {
      const clean = sanitize(JSON.parse(localStorage.getItem(STORE_KEY)));
      if (clean) { state = {...state, ...clean, stems: inScene(clean), layout: SCENE.LAYOUT_VERSION}; return true; }
    } catch (e) { /* storage unavailable: start from a preset */ }
    return false;
  }
  /* a stand page (tools/spiral-checks/stand.html): ?stand=N shows ready bouquet N, laid from a fixed seed, the stage
     filling the window, and never touches the visitor's saved bouquet */
  const STAND_QUERY = new URLSearchParams(location.search);
  /* ?stand=x&items=peony_pink:25,peony_white:10&wrap=…: a monobouquet of any kind on the same stand */
  const standItems = q => Object.fromEntries((q.get('items') || '').split(',').map(p => p.split(':'))
    .filter(([k, n]) => KINDS[k] && Number(n) > 0).map(([k, n]) => [k, Math.min(Number(n), 201)]));
  const STAND = !STAND_QUERY.has('stand') ? null
    : STAND_QUERY.has('items') ? { items: standItems(STAND_QUERY), wrap: STAND_QUERY.get('wrap') || PRESETS[0]?.wrap, ribbon: STAND_QUERY.get('ribbon') || PRESETS[0]?.ribbon }
    : PRESETS[Number(STAND_QUERY.get('stand'))] || null;
  /* ?stand=N&cutout=1: the stage clear behind the bouquet, so tools/preset-shots.html can take its card picture */
  const STAND_CUTOUT = Boolean(STAND) && STAND_QUERY.has('cutout');
  function save() {
    if (STAND) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* not persisted in this browser */ }
  }

  const NEW_ROT = 2;   // degrees a new stem's head is turned at most, either way: the packed dome looks combed, not tossed
  const newStem = (kind, r) => ({id: state.nextId++, kind, x:200, y:200, rot: Math.round((r() - .5) * 2 * NEW_ROT), manual:false});

  function update(next, {rearrange = true} = {}) {
    const merged = {...state, ...next, layout: SCENE.LAYOUT_VERSION};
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

  /* a count typed in the stepper: the bouquet gets that many of the kind at once (js/bouquet.js countTarget). Many in or
     out at a time re-arranges the dome, as a preset does: one by one would glide every bud a hundred times */
  function setCountTo(kind, text) {
    const have = countOf(kind), want = countTarget(text, {have, total: state.stems.length, max: MAX_STEMS});
    if (want === have) { renderCatalog(); return; }
    if (want > have) {
      const r = rng(state.nextId * 31);
      update({stems: [...state.stems, ...Array.from({length: want - have}, () => newStem(kind, r))]});
      return;
    }
    const drop = new Set(state.stems.filter(s => s.kind === kind).slice(want).map(s => s.id));
    update({stems: state.stems.filter(s => !drop.has(s.id))});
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
    document.getElementById('undo').hidden = false;
    document.getElementById('toastText').textContent = message;
    document.getElementById('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, TOAST_MS);
  }
  /** a message without «Вернуть», in the same toast */
  function notice(message) {
    undoState = null;
    document.getElementById('undo').hidden = true;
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
    replaceWithUndo({stems, gifts: {...(p.gifts || {})}, wrap:p.wrap, ribbon:p.ribbon, seed: Math.floor(r() * 1e6), place: {}},
      `Собрали «${p.name}»`);
  }

  /* ---------- stage: js/stage3d/ draws the bouquet on a canvas ----------
     Its module (js/stage3d/boot.js) runs after this script and says so with 'stage3d-ready'. The stage turns the camera and
     drags buds on their sphere itself; the layout stays here. Gifts are not drawn on it, they stay in the order */
  let webgl = null, shownView = 'side';   // the view the WebGL camera was last sent to

  /* arrow-key nudges are put down like a drag is, once the keys rest */
  const NUDGE_SETTLE_MS = 500;
  let nudgeHold = 0;
  function settleAfterNudge(id) {
    clearTimeout(nudgeHold);
    nudgeHold = setTimeout(() => { nudgeHold = 0; putDown(id); }, NUDGE_SETTLE_MS);
  }
  /* where the bud being moved (by finger or arrows) was when its move began: {id, az, tilt, manual} */
  let dragFrom = null;
  function holdFrom(id) {
    if (dragFrom && dragFrom.id !== id) { clearTimeout(nudgeHold); nudgeHold = 0; putDown(dragFrom.id); }
    const s = state.stems.find(x => x.id === id);
    if (!dragFrom && s) dragFrom = {id, az: s.az, tilt: s.tilt, manual: s.manual};
  }
  /* a bud put down by hand: it swaps places with the nearest bud of its class, the others make room */
  function putDown(id) {
    const from = dragFrom && dragFrom.id === id ? dragFrom : null;
    dragFrom = null;
    if (from && state.stems.some(s => s.id === id)) {
      state = {...state, stems: SCENE.dropSwap(state.stems, id, from)};
      save();
      renderOrderLinks(receiptLines());
    }
    renderStage();
  }
  function renderStage() {
    if (!webgl) return;   // nothing until the stage is ready, see below
    webgl.update(state.stems, selected, {wrap: state.wrap, ribbon: state.ribbon});
    // the camera follows the state's view, so «Отменить» turns it back too (the stage keeps a view asked before its first fit)
    if (state.view !== shownView) { webgl.setView(state.view); shownView = state.view; }
    syncTilt();
  }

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
  /* the layout's options, read from the state as it is when called (state is reassigned) */
  const stageOpts = () => ({seed: state.seed, wrapped: state.wrap !== 'none', place: state.place});
  function startStage() {
    const canvas = document.getElementById('stage3dCanvas');
    document.getElementById('stageError').hidden = true;
    whenStage3d().then(({createStage3d}) => {
      webgl = createStage3d({canvas, transparent: STAND_CUTOUT || Boolean(SHOP.stage && SHOP.stage.transparent), kinds: KINDS, wraps: WRAPS, ribbons: RIBBONS, tiltMax: WEBGL_DRAG_TILT_MAX, layoutOf: stems => SCENE.layout3d(stems, stageOpts()),
        layoutAsync: LAYOUT_WORKER ? stems => LAYOUT_WORKER.layout('stage', stems, stageOpts()) : undefined,
        onPick: id => { selected = id; render(); },
        onDrag: (id, az, tilt) => { holdFrom(id); state = {...state, stems: SCENE.dragTo(state.stems, id, az, tilt)}; renderStage(); },
        onDrop: id => putDown(id),
        onEmpty: () => { selected = null; render(); },
      });
      shownView = null;   // the new stage opens on its side view: renderStage hands it the state's view
      setTiltOn(false);   // and without the sway: the button says so too
      render();
      showTurnCue();
    }).catch(showStageError);
  }
  /* variant A: the first time on a phone, a small «Крутите пальцем» over the 3D bouquet, until the first touch on it or
     TURN_CUE_MS; once per browser (kept even when storage is missing: then it shows on each visit) */
  const TURN_CUE_KEY = 'bouquet-turn-cue-v1';
  const TURN_CUE_MS = 5000;
  function showTurnCue() {
    const cue = document.getElementById('turnCue');
    let seen = false;
    try { seen = localStorage.getItem(TURN_CUE_KEY) === '1'; } catch (e) { /* no storage: show it */ }
    if (seen || !cue.hidden || !matchMedia('(max-width:959px)').matches || state.view === 'top' || !state.stems.length) return;
    const canvas = document.getElementById('stage3dCanvas');
    const hide = () => {
      cue.hidden = true;
      clearTimeout(timer);
      canvas.removeEventListener('pointerdown', hide);
      try { localStorage.setItem(TURN_CUE_KEY, '1'); } catch (e) { /* not remembered in this browser */ }
    };
    const timer = setTimeout(hide, TURN_CUE_MS);
    canvas.addEventListener('pointerdown', hide);
    cue.hidden = false;
  }
  /* a failed module download stays failed for the page's life (three.js included): only a reload fetches it anew. The
     bouquet itself is kept (js/app.js saves it), so the customer loses nothing */
  document.getElementById('stageRetry').addEventListener('click', () => location.reload());
  startStage();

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
    capture: () => (webgl ? webgl.snapshot() : Promise.reject(new Error(STAGE_LOADING))),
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
        + (attr === 'kind'
          ? `<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${n}" data-count="${key}" aria-label="Сколько: ${esc(name)}">`
          : `<output aria-live="polite">${n}</output>`)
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

  /* the workshop's flower shelf: a row of buckets per flower group (js/workshop.js), the kinds the filter shows */
  function renderShelf(shown, full) {
    const sections = shelfSections(KINDS, countOf, FLOWER_GROUPS, flowerGroup, !full)
      .map(s => ({...s, items: s.items.filter(i => shown.includes(i.kind))})).filter(s => s.items.length);
    /* every change redraws the shelf: each row keeps its sideways scroll and a focused bucket keeps the focus */
    const kept = shelfSnapshot($('catalog'));
    $('catalog').innerHTML = !sections.length
      ? `<p class="list-empty">В букете пока нет цветов. <button type="button" class="link" data-filter="all">Показать все</button></p>`
      : sections.map(s => `<section class="ws-section" aria-label="${esc(s.label)}"><p class="list-label">${esc(s.label)}</p>`
        + `<div class="ws-row" data-group="${s.key}">${s.items.map(i => bucketHtml(i, preview(i.kind), `${rub(i.price)}`)).join('')}</div></section>`).join('');
    shelfRestore($('catalog'), kept);
    workshop?.refresh();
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
    if (CATALOGUE === 'workshop') renderShelf(shown, full);
    else $('catalog').innerHTML = !shown.length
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
    ? `${location.origin}${location.pathname}#b=${encodeBouquet(state)}` : undefined;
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

  /* variant A (docs/superpowers/plans/2026-12-09-screen-variant-a.md): on a phone the «odd number» note is brief — it
     shows for ODD_NOTE_MS after the count changes, then goes; the warnings stay (css/app.css keeps the stage's strip
     only for them). The desktop keeps the note */
  const ODD_NOTE_MS = 4000;
  const oddNote = {n: null, until: 0, timer: 0};
  function oddNoteShown(n) {
    if (!matchMedia('(max-width:959px)').matches) return true;
    if (n !== oddNote.n) {
      oddNote.n = n;
      oddNote.until = Date.now() + ODD_NOTE_MS;
      clearTimeout(oddNote.timer);
      oddNote.timer = setTimeout(renderStatus, ODD_NOTE_MS + 50);
    }
    return Date.now() < oddNote.until;
  }

  function renderStatus() {
    const n = flowerCount(), all = state.stems.length;
    const banner = (cls, text, action = '') => `<div class="banner ${cls}" role="status">${icon('info')}<span>${text}</span>${action}</div>`;
    const out = [];
    if (all >= MAX_STEMS) out.push(banner('err', `Максимум — ${MAX_STEMS} стебель. Чтобы добавить другой цветок, уберите один`));
    else if (n && n % 2 === 0) out.push(banner('warn', 'Чётное число дарят на траурных церемониях',
      `<button type="button" data-plus="${leadKind()}">+1 цветок</button>`));
    // one line on a phone too, so it is as tall as the even-number warning it alternates with
    else if (n && oddNoteShown(n)) out.push(banner('ok', `${n} — нечётное число, подходит для подарка<span class="d-only">. Максимум — ${MAX_STEMS} стебель</span>`));
    else if (!all) out.push(banner('info', 'Для подарка выбирайте нечётное число стеблей'));
    const giftKinds = Object.keys(state.gifts).length, slots = GIFT_SLOTS.side.length;
    if (giftKinds > slots) out.push(banner('info', `На макете ${slots} подарка из ${giftKinds}, в заказе все`));
    /* on a phone the brief note goes last, under the lasting ones, so they keep their strip when it comes and goes */
    if (matchMedia('(max-width:959px)').matches) out.sort((a, b) => a.includes('banner ok') - b.includes('banner ok'));
    $('status').innerHTML = out.join('');

    $('countPill').innerHTML = `${icon('stem')}${all >= MAX_STEMS ? `${all} из ${MAX_STEMS}` : stemsText(all)}`;
    $('emptyNote').hidden = all > 0;
    renderSizePill();
    $('shuffle').disabled = $('clear').disabled = !all && !giftCount();
    realPhoto.setEnabled(all > 0 && Boolean(webgl));   // the WebGL stage gives the picture
    const sel = selected && state.stems.find(s => s.id === selected);
    $('selBar').hidden = !sel;
    if (sel) renderSelBar(sel);
    $('tabFlowersN').textContent = all || '';
    $('tabGiftsN').textContent = giftCount() || '';
  }

  /* the size pill reads the bouquet as the WebGL stage draws it (js/stage-size.js: heads by their centimetres, stems as long as
     the shortest kind allows). Only the wrap margin is converted from the drawing, at the library rose's scale. */
  const REF_ROSE = LIBRARY.flowers.rose_red;
  const WRAP_PAD_CM = WRAP_PAD * REF_ROSE.cm.head / (REF_ROSE.photo.size * SCENE.PHOTO_HEAD_SCALE);
  /* the pill measures the bouquet with the heads at their real centimetres: a smaller drawn head (WEBGL_HEAD_SCALE) only
     changes how it looks against the paper, not the flowers the florist cuts */
  const SIZE_SCENE_OPTS = {tiltMax: WEBGL_TILT_MAX, headPow: WEBGL_HEAD_POW};
  const SIZE_SCENE = WEBGL_HEAD_SCALE === 1 ? SCENE : createScene3d({...CATALOG, library: LIBRARY}, SIZE_SCENE_OPTS);
  /* the two layouts a change of the bouquet needs, the stage's and the pill's, worked out off the page's thread
     (js/layout-worker.js): on this thread a tap on «+» stalled the page 0.4–0.7 s on a laptop with 44 stems. null where
     there is no worker: both are laid out here, as before */
  const LAYOUT_WORKER = typeof createLayoutWorker === 'function' ? createLayoutWorker({stage: SCENE_OPTS, size: SIZE_SCENE_OPTS}) : null;
  const LAYOUT_WORKER_OK = {size: true};
  /* the last measure, kept while the same flowers stand in the same wrap: the pill is a florist's rough size («≈»), and a
     shuffle, a drag or a swap moves the same flowers about without changing it. Measured anew on each, the whole layout
     behind it ran a second time after the stage's own (≈ 340 ms for 201 peonies and hydrangeas on a laptop) */
  let sizeMemo = null;
  const flowersKey = stems => stems.map(s => `${s.id}:${s.kind}`).sort().join(',');
  /* off the page's thread (js/layout-client.js) the measure comes a moment later: the pill keeps the last one meanwhile
     and is drawn again when it comes. sizeAsking: the latest measure asked for (an older one that comes is dropped) */
  let sizeAsking = null;
  const sizeMemoFits = (memo, key, wrapped, pad) => memo && memo.key === key && memo.wrapped === wrapped && memo.pad === pad;
  function stagedSize(pad) {
    const opts = stageOpts(), key = flowersKey(state.stems);
    if (sizeMemoFits(sizeMemo, key, opts.wrapped, pad)) return sizeMemo.staged;
    if (LAYOUT_WORKER && LAYOUT_WORKER_OK.size) {
      if (!sizeMemoFits(sizeAsking, key, opts.wrapped, pad)) askSize(key, opts, pad);
      return sizeMemo ? sizeMemo.staged : undefined;
    }
    const staged = stageSizeOf(SIZE_SCENE.layout3d(state.stems, opts), KINDS, pad);
    sizeMemo = {key, wrapped: opts.wrapped, pad, staged};
    return staged;
  }
  function askSize(key, opts, pad) {
    const call = sizeAsking = {key, wrapped: opts.wrapped, pad};
    LAYOUT_WORKER.layout('size', state.stems, opts).then(laid => {
      if (sizeAsking !== call) return;
      sizeAsking = null;
      sizeMemo = {...call, staged: stageSizeOf(laid, KINDS, pad)};
      renderSizePill();
    }, () => {
      LAYOUT_WORKER_OK.size = false;   // measured on this thread from now on
      if (sizeAsking === call) { sizeAsking = null; renderSizePill(); }
    });
  }
  function renderSizePill() {
    const pad = state.wrap === 'none' ? 0 : WRAP_PAD_CM;
    const staged = stagedSize(pad);
    if (staged === undefined) return;   // the first measure is on its way
    const size = staged && {height: staged.heightCm, diameter: staged.diameterCm};
    $('sizePill').hidden = !size;
    if (size) $('sizePill').textContent = `≈ ${size.height} см · Ø ${size.diameter} см`;
  }

  function render() {
    renderStage(); renderCatalog(); renderDecor(); renderReceipt(); renderStatus(); renderCard();
    document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
  }

  /* ---------- presets ---------- */
  const PRESET_THUMBS = 3;
  /* the bouquet itself where its shot is taken (js/preset-card.js), else its main flowers, most numerous first, as
     overlapping round photos */
  const giftTag = p => (p.gifts ? '<span class="tag">с подарком</span>' : '');
  const presetThumbs = p => {
    const shot = presetShot(p, PRESET_SHOTS);
    return shot ? `<span class="cthumbs cshot" aria-hidden="true">${giftTag(p)}${shot}</span>` : presetRounds(p);
  };
  const presetRounds = p => `<span class="cthumbs" aria-hidden="true">${giftTag(p)}${Object.entries(p.items)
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
    workshop?.closePop();   // the bucket's stepper belongs to the flowers tab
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
  /* the stepper's number is a field: type a count, Enter or leaving the field applies it */
  const panelEl = document.querySelector('.panel');
  panelEl.addEventListener('change', ev => {
    const f = ev.target.closest('input[data-count]');
    if (f && hasKey(KINDS, f.dataset.count)) setCountTo(f.dataset.count, f.value);
  });
  panelEl.addEventListener('focusin', ev => { if (ev.target.matches('input[data-count]')) ev.target.select(); });
  panelEl.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.matches('input[data-count]')) { ev.preventDefault(); ev.target.blur(); }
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
  const sheet = initSheet({panel: document.querySelector('.panel'), handle: $('sheetHandle'), grips: [$('sheetHandle'), $('tabs')], bar: $('bar'),
    half: CATALOGUE === 'workshop' ? SHEET.SHELF_H : undefined});
  let sheetBeforeCard = null;
  /* the workshop's gestures: a tap or a drag adds one flower; the long-press stepper is the list's row for the kind */
  workshop = CATALOGUE !== 'workshop' ? null : initWorkshopShelf({
    shelf: $('catalog'), panel: document.querySelector('.panel'), stage: $('stageBox'),
    add: kind => { const had = state.stems.length; setCount(kind, 1); return state.stems.length > had; },
    popHtml: kind => rowItem({attr:'kind', key:kind, name:KINDS[kind].name, price:KINDS[kind].price, n:countOf(kind),
      art:preview(kind), canAdd: state.stems.length < MAX_STEMS}),
  });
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

  /* «Оживить» (docs/superpowers/specs/2026-12-07-stage-wow-design.md): the bouquet sways with the phone's tilt. Off on
     every visit; off by itself when the tab hides, the view turns to «Сверху», the order opens or no sensor answers */
  const TILT_SILENT_MS = 1000;   // no orientation event this long after switching on: no sensor
  const tiltMode = tiltAvailability({
    hasEvent: typeof DeviceOrientationEvent !== 'undefined',
    coarse: matchMedia('(pointer: coarse)').matches,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    needsPermission: typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function',
  });
  let tiltOn = false, tiltWatch = 0;
  /* a browser without a sensor still sends one event, with null angles: only real angles count as an answer */
  function heardTilt(e) {
    if (e.beta === null || e.gamma === null) return;
    clearTimeout(tiltWatch);
    removeEventListener('deviceorientation', heardTilt);
  }
  function setTiltOn(on) {
    tiltOn = on;
    $('tiltBtn').setAttribute('aria-pressed', String(on));
    clearTimeout(tiltWatch);
    removeEventListener('deviceorientation', heardTilt);
    webgl?.setTilt(on);
    if (!on) return;
    addEventListener('deviceorientation', heardTilt);
    tiltWatch = setTimeout(() => { setTiltOn(false); notice('Датчик наклона не найден'); }, TILT_SILENT_MS);
  }
  /* the button shows on a touch phone with a sensor, in the side view, in the builder */
  function syncTilt() {
    const shown = tiltMode !== 'none' && state.view !== 'top' && !!webgl;
    $('tiltBtn').hidden = !shown;
    if (!shown && tiltOn) setTiltOn(false);
  }
  $('tiltBtn').addEventListener('click', async () => {
    if (tiltOn) { setTiltOn(false); return; }
    if (tiltMode === 'ask') {
      /* iOS asks once per visit, and only inside a tap */
      let answer = 'denied';
      try { answer = await DeviceOrientationEvent.requestPermission(); } catch (err) { console.warn('tilt: the motion sensor request failed', err); }
      if (answer !== 'granted') { notice('Без доступа к датчику движения букет не оживёт'); return; }
    }
    setTiltOn(true);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && tiltOn) setTiltOn(false); });
  $('toOrder').addEventListener('click', () => { if (tiltOn) setTiltOn(false); });
  $('toOrderSum').addEventListener('click', () => { if (tiltOn) setTiltOn(false); });
  $('views').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-view]');
    if (!b) return;
    update({view: b.dataset.view}, {rearrange:false});   // renderStage turns the WebGL camera
  });

  /* the selected bud's card: its kind, how many of it, «Убрать» one or all of the kind, and where the kind stands
     (js/bouquet.js BOUQUET_PLACES, laid out by js/spiral-spike.js). The places show for a flower in a bouquet of two
     kinds of flower or more: in a monobouquet every bud is the same, and greenery keeps its collar */
  const PLACES = [['auto', 'Авто'], ['centre', 'В центре'], ['ring', 'Кольцом'], ['edge', 'По краю'], ['mix', 'Вперемешку'], ['side', 'Сбоку']];
  const flowerKinds = () => new Set(state.stems.filter(s => !KINDS[s.kind].filler).map(s => s.kind));
  function renderSelBar(sel) {
    const n = countOf(sel.kind);
    $('selName').textContent = n > 1 ? `${KINDS[sel.kind].name} · ${n}` : KINDS[sel.kind].name;
    $('removeKind').hidden = n < 2;
    $('removeKindN').textContent = n;
    $('removeKind').setAttribute('aria-label', `Убрать все: ${KINDS[sel.kind].name}, ${n}`);
    const placeable = !KINDS[sel.kind].filler && flowerKinds().size > 1;
    $('selPlace').hidden = !placeable;
    if (!placeable) return;
    /* «Авто» is no place of the customer's: the bouquet's own order. Each chip shows its plan (js/place-thumb.js) */
    const on = state.place[sel.kind] || 'auto', paper = WRAPS[state.wrap]?.front || null;
    $('placeChips').innerHTML = PLACES.map(([key, label]) =>
      `<button type="button" data-place="${key}" aria-pressed="${on === key}">`
      + `${thumbSvg(thumbPlan(KINDS, state.stems, sel.kind, key), paper)}${label}</button>`).join('');
  }
  /* a chip puts the selected bud's kind there; «Авто» or the chip already on takes it off (the bouquet's own order). The
     stems are handed over as a new list so the stage lays them out again (js/stage3d/relayout.js), where they stand */
  $('placeChips').addEventListener('click', ev => {
    const b = ev.target.closest('button[data-place]');
    const sel = selected && state.stems.find(s => s.id === selected);
    if (!b || !sel) return;
    const {[sel.kind]: was, ...others} = state.place;
    const to = b.dataset.place, place = to === 'auto' || was === to ? others : {...others, [sel.kind]: to};
    update({place, stems: [...state.stems]}, {rearrange: false});
  });
  /* all of the selected bud's kind out at once (61 hydrangeas were 61 taps on «−»), with the undo toast */
  $('removeKind').addEventListener('click', () => {
    const sel = selected && state.stems.find(s => s.id === selected);
    if (!sel) return;
    const {[sel.kind]: _gone, ...place} = state.place;
    replaceWithUndo({stems: state.stems.filter(s => s.kind !== sel.kind), place}, `Убраны все: ${KINDS[sel.kind].name.toLowerCase()}`);
  });

  const removeSelected = () => { if (selected) update({stems: SCENE.remove(state.stems, selected)}, {rearrange:false}); };
  $('removeSel').addEventListener('click', removeSelected);
  const NUDGE = {ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1]};
  const NUDGE_STEP = 6, NUDGE_STEP_FAST = 18;
  /* a step is in degrees on the bud's sphere: ←/→ round the bouquet, ↑/↓ up and down its lean */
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
    holdFrom(selected);
    state = {...state, stems: nudgeOnSphere(selected, dir, step)};
    save();
    renderOrderLinks(receiptLines());
    settleAfterNudge(selected);
    renderStage();
  });
  $('shuffle').addEventListener('click', () =>
    update({seed: state.seed + 1, stems: state.stems.map(s => ({...s, manual:false}))}));
  $('clear').addEventListener('click', () => replaceWithUndo({stems: [], gifts: {}, place: {}}, 'Букет очищен'));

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

  if (STAND) {
    const r = rng((Number(STAND_QUERY.get('stand')) || 0) + 1), view = STAND_QUERY.get('view') === 'top' ? 'top' : 'side';
    const stems = Object.entries(STAND.items).flatMap(([kind, n]) => Array.from({length:n}, () => newStem(kind, r)));
    document.body.classList.add('stand');
    /* the stand's card picture (tools/preset-shots.html): waits for the stage, then js/stage3d/stage.js snapshot() */
    window.standShot = () => whenStage3d().then(() => (webgl
      ? webgl.snapshot({cutout: STAND_CUTOUT}) : Promise.reject(new Error(STAGE_LOADING))));
    document.body.append($('stageBox'));   // the stage alone: css/app.css hides the rest of the page
    update({stems, gifts: {}, wrap: STAND.wrap, ribbon: STAND.ribbon, seed: Math.floor(r() * 1e6), view});
  }
  const returning = !STAND && load();
  document.body.classList.toggle('returning', returning);
  if (STAND) { /* drawn above */ }
  else if (returning) { render(); showTab('flowers', {scroll:false}); }
  else { if (PRESETS.length) applyPreset(PRESETS[0]); else render(); showTab('presets', {scroll:false}); }
  layoutStage();

  /* a bouquet link from an order message: show it as the florist's checklist, keep the visitor's own bouquet one "undo" away */
  const LINK_PREFIX = '#b=';
  if (location.hash.startsWith(LINK_PREFIX)) {
    const clean = sanitize(decodeBouquet(location.hash.slice(LINK_PREFIX.length)));
    history.replaceState(null, '', location.pathname + location.search);
    /* positions come from the link as they are (inScene lays again only a link from an older packing): re-arranging
       would move the stems the customer never touched */
    if (clean) {
      replaceWithUndo({...clean, stems: inScene(clean), view: state.view}, 'Открыт букет по ссылке', {rearrange: false});
      floristMode = true;
      openOrder();
    }
  }
})();
