# Вид букета: размер и глубина (этап 1) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Букет на сцене крупнее и по центру, рядом честная подсказка размера в сантиметрах, у бутонов глубина — без изменения состава.

**Architecture:** Три новых чистых модуля (classic script + `module.exports`, как `js/layout.js`): `js/measure.js` — сантиметры по составу, `js/frame.js` — рамка сцены по границам нарисованного букета, `js/depth.js` — коэффициенты глубины и форма стебля. `js/app.js` только подключает их; `js/motion.js` получает плавную смену `viewBox`. Размеры цветов — в `js/library.js`, магазин переопределяет их в `js/shop.js` через `applyShop`.

**Tech Stack:** ванильный JS, SVG, `node:test`. Без новых зависимостей.

**Spec:** `docs/superpowers/specs/2026-11-28-bouquet-view-size-depth-design.md`

## Global Constraints

- Без новых зависимостей, чистый SVG.
- Приближение не больше ×1,6 от нынешней рамки (400×510 сбоку, 400×440 сверху).
- Букет занимает ~80% высоты сцены, по центру по горизонтали, снизу поле чуть больше верхнего. Пропорции сцены не меняются.
- Глубина: размер бутона не меньше −8%, яркость не меньше −10%. Ни один бутон не прячется целиком.
- В подписи размера всегда «≈», округление до 5 см.
- Рамка не меняется во время перетаскивания, пересчёт после отпускания.
- `.head` сохраняет `transform="translate(x y)"` без добавок — его разбирает `js/motion.js`.
- Все тесты зелёные: `npm test`.

## Review Focus

1. **Пустой букет** — рамка возвращается к базовой 400×510 / 400×440, чип размера скрыт. (Task 3, Task 2)
2. **Букет с подарками** — мишка и коробки входят в рамку, не обрезаются краем. (Task 4: bbox берётся с отрисованной сцены, проверка в браузере)
3. **Огромный букет (51 стебель, пионы)** — рамка становится больше базовой, ничего не обрезано. (Task 3)
4. **Выбор бутона кликом** — кольцо выделения не дёргает рамку. (Task 4: порог 4 единицы)
5. **Цветок без `cm`** (новый цветок в библиотеке без размеров) — подсказка считается по остальным, без NaN. (Task 2)

---

### Task 1: Типичные размеры цветов и переопределение магазином

**Files:**
- Modify: `js/library.js` (все записи `flowers`), `js/catalog.js` (`applyShop`), `package.json`
- Test: `tests/catalog.test.js`, `tests/library.test.js`

**Interfaces:**
- Produces: у каждого элемента `catalog.kinds[key]` поле `cm: {head: number, height: number}` (диаметр бутона, высота букета из этого цветка, см). `SHOP.sizes?: {[key]: Partial<{head, height}>}` переопределяет библиотеку по полям.

- [ ] **Step 1: Почини `npm test` на Windows.** В `package.json`: `"test": "node --test \"tests/*.test.js\""` (node сам раскрывает glob). Run: `npm test` → Expected: 79 pass.
- [ ] **Step 2: Тесты.**

```js
// tests/library.test.js
test('every flower has typical sizes in cm', () => {
  for (const [key, f] of Object.entries(LIBRARY.flowers)) {
    assert.ok(f.cm && f.cm.head > 0 && f.cm.height >= 30 && f.cm.height <= 80, key);
  }
});
// tests/catalog.test.js — library.flowers.rose_red получает cm: {head: 7, height: 50}
test('shop sizes override library sizes field by field', () => {
  const c = applyShop(library, { ...shop, sizes: { rose_red: { height: 60 } } });
  assert.deepEqual(c.kinds.rose_red.cm, { head: 7, height: 60 });
});
test('without shop sizes the library sizes pass through', () => {
  assert.deepEqual(applyShop(library, shop).kinds.rose_red.cm, { head: 7, height: 50 });
});
```

- [ ] **Step 3: Run** `npm test` → Expected: 3 новых FAIL.
- [ ] **Step 4: Впиши размеры** (head / height, см): rose_red, rose_cream, rose_powder, rose_white 7/50; rose_spray 4/40; peony_pink, peony_white 12/45; hydrangea_blue 18/45; tulip_yellow, tulip_lilac 4/40; sunflower 12/55; daisy 4/40; chrysanthemum 8/50; lavender 2/40; eucalyptus 5/50; gypsophila 1/45. В `applyShop`: `pricedEntries` для flowers дополнительно сливает `cm: {...item.cm, ...shop.sizes?.[key]}` (только если `item.cm` есть). В `js/shop.js` над `flowers` — комментарий: `sizes: { rose_red: { head: 8, height: 60 } }` переопределяет типичные размеры.
- [ ] **Step 5: Run** `npm test` → Expected: всё PASS.
- [ ] **Step 6: Commit** `feat: typical flower sizes in cm, overridable by the shop`

### Task 2: Сантиметры по составу (`js/measure.js`)

**Files:**
- Create: `js/measure.js`; Modify: `index.html` (подключить после `js/layout.js`)
- Test: `tests/measure.test.js`

**Interfaces:**
- Produces: `bouquetSizeCm(kinds: Array<{cm?:{head,height}}>, spanUnits: number, cmPerUnit: number, wrapPadUnits: number) -> {height: number, diameter: number} | null`
  - `kinds` — по элементу на стебель; без `cm` пропускаются; если ни у кого нет `cm` или список пуст → `null`.
  - `diameter = round5((spanUnits + 2 * wrapPadUnits) * cmPerUnit)`, `height = round5(max(cm.height))`, где `round5(v) = max(5, round(v / 5) * 5)`.

- [ ] **Step 1: Тесты.**

```js
const rose = { cm: { head: 7, height: 50 } }, euc = { cm: { head: 5, height: 50 } }, sun = { cm: { head: 12, height: 55 } };
test('classic 11 roses in wrap come out about 30 cm wide and 50 cm tall', () => {
  assert.deepEqual(bouquetSizeCm([...Array(11).fill(rose), ...Array(4).fill(euc)], 286, 7 / 86.4, 40), { height: 50, diameter: 30 });
});
test('the tallest flower sets the height', () => {
  assert.equal(bouquetSizeCm([rose, sun], 200, .081, 0).height, 55);
});
test('flowers without sizes are skipped, no NaN', () => {
  assert.deepEqual(bouquetSizeCm([rose, {}], 100, .081, 0), { height: 50, diameter: 10 });
});
test('empty or unsized bouquet has no size', () => {
  assert.equal(bouquetSizeCm([], 0, .081, 40), null);
  assert.equal(bouquetSizeCm([{}], 100, .081, 40), null);
});
test('never rounds down to zero', () => {
  assert.equal(bouquetSizeCm([rose], 10, .081, 0).diameter, 5);
});
```

- [ ] **Step 2: Run** `npm test` → Expected: FAIL `bouquetSizeCm is not a function`.
- [ ] **Step 3: Реализуй** `bouquetSizeCm` в `js/measure.js` (шапка-комментарий и `module.exports` как в `js/layout.js`).
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: bouquet height and diameter in cm from its flowers`

### Task 3: Рамка сцены (`js/frame.js`)

**Files:**
- Create: `js/frame.js`; Modify: `index.html` (подключить перед `js/motion.js`)
- Test: `tests/frame.test.js`

**Interfaces:**
- Produces: `fitFrame(bbox: {x,y,width,height}, base: {w,h}, opts?: {fill=.8, maxZoom=1.6, pad=.06, topShare=.45}) -> {x,y,w,h}` (целые числа).
  - пустой bbox (`width` или `height` ≤ 0) → `{x:0, y:0, w:base.w, h:base.h}`;
  - по порядку, каждое значение сразу `Math.round`: `h = max(bbox.height / fill, bbox.width / (1 - 2*pad) * base.h / base.w, base.h / maxZoom)`; `w = h * base.w / base.h`; `x = bbox.x + bbox.width/2 - w/2`; `y = bbox.y - (h - bbox.height) * topShare` (с уже округлёнными `h` и `w`).
- Produces: `sameFrame(a, b, tol = 4) -> boolean` — все четыре поля отличаются меньше чем на `tol`.
- Produces: `frameToViewBox(f) -> string` (`"x y w h"`), `parseViewBox(s) -> {x,y,w,h}`.

- [ ] **Step 1: Тесты.**

```js
const SIDE = { w: 400, h: 510 };
test('a small bouquet is zoomed in no more than x1.6', () => {
  assert.deepEqual(fitFrame({ x: 150, y: 150, width: 100, height: 100 }, SIDE), { x: 75, y: 51, w: 250, h: 319 });
});
test('a tall bouquet fills 80% of the height, centred, bottom margin larger', () => {
  const f = fitFrame({ x: 100, y: 60, width: 200, height: 400 }, SIDE);
  assert.equal(f.h, 500);
  assert.equal(f.x + f.w / 2, 200);
  assert.ok((f.y + f.h) - 460 > 60 - f.y);
});
test('a huge bouquet gets a frame larger than the base, nothing cut', () => {
  const f = fitFrame({ x: -20, y: 0, width: 440, height: 600 }, SIDE);
  assert.ok(f.x <= -20 && f.x + f.w >= 420 && f.y <= 0 && f.y + f.h >= 600);
});
test('a wide bouquet is fitted by width with side padding', () => {
  const f = fitFrame({ x: 0, y: 200, width: 400, height: 100 }, SIDE);
  assert.ok(f.w >= 400 / .88 - 1);
});
test('empty bbox gives the base frame', () => {
  assert.deepEqual(fitFrame({ x: 0, y: 0, width: 0, height: 0 }, SIDE), { x: 0, y: 0, w: 400, h: 510 });
});
test('sameFrame ignores jitter under 4 units', () => {
  assert.ok(sameFrame({ x: 0, y: 0, w: 300, h: 382 }, { x: 3, y: -2, w: 303, h: 385 }));
  assert.ok(!sameFrame({ x: 0, y: 0, w: 300, h: 382 }, { x: 0, y: 0, w: 310, h: 395 }));
});
test('viewBox strings round-trip', () => {
  assert.deepEqual(parseViewBox(frameToViewBox({ x: -5, y: 12, w: 250, h: 319 })), { x: -5, y: 12, w: 250, h: 319 });
});
```

- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Реализуй** в `js/frame.js`.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: fit the stage frame to the drawn bouquet`

### Task 4: Подключить рамку и плавную смену `viewBox`

**Files:**
- Modify: `js/app.js` (`renderStage`, обработчики перетаскивания), `js/motion.js`

**Interfaces:**
- Consumes: `fitFrame`, `sameFrame`, `frameToViewBox`, `parseViewBox` (Task 3).
- Produces: `window.stageMotion.tweenViewBox(svg: SVGSVGElement, to: {x,y,w,h}, ms = 450): void` — анимирует атрибут `viewBox` через `requestAnimationFrame` с той же кривой `EASE`; при `prefers-reduced-motion` ставит сразу; новый вызов отменяет предыдущий.

- [ ] **Step 1: `tweenViewBox` в `js/motion.js`** — интерполяция четырёх чисел от `parseViewBox(svg.getAttribute('viewBox'))` к `to`.
- [ ] **Step 2: `renderStage` в `js/app.js`.** Базы: `SIDE_BASE = {w:400, h:510}`, `TOP_BASE = {w:400, h:TOP_H}`. Порядок:
  1. `snap = before(svg)`; запомнить `prevView`.
  2. Если ракурс сменился или это первая отрисовка — сразу поставить базовый `viewBox` нового ракурса.
  3. `svg.innerHTML = …` (атрибут `viewBox` не трогать).
  4. Если не идёт перетаскивание (`!drag`): `next = fitFrame(svg.getBBox(), base)` — до `after()`, чтобы улетающие бутоны не попали в границы.
  5. `stageMotion.after(svg, snap)` — `viewBox` ещё старый, поэтому «врастание» работает.
  6. Если `next` и `!sameFrame(next, current)`: при смене ракурса/первой отрисовке — `setAttribute` сразу, иначе `tweenViewBox(svg, next)`.
- [ ] **Step 3: Перетаскивание.** `pointermove` уже вызывает `renderStage(true)` при живом `drag` — рамка не пересчитывается (п. 4). В `endDrag` после сброса `drag` вызвать `renderStage(true)`, чтобы рамка подстроилась.
- [ ] **Step 4: Проверка в браузере** (`.claude/launch.json` → `bouquet`, `http://localhost:3000`). Скриншоты 1280×860 и 375×812, сбоку и сверху, для: пустого букета, «Нежный», «Признание» (15 роз + большой мишка + клубника), 3 розы, 51 стебель. Expected: букет крупный и по центру; подарки целиком в кадре; 3 розы заметно меньше 15; клик по бутону не сдвигает кадр; перетаскивание не дёргает кадр, после отпускания кадр плавно подстраивается; добавление цветка — бутон «врастает» и кадр плавно меняется.
- [ ] **Step 5: ИИ-снимок.** В консоли: `await svgToPngBase64(document.getElementById('stage'))` → открыть как `data:image/png;base64,…`. Expected: букет крупно, ничего не обрезано, пропорции как у сцены.
- [ ] **Step 6: Run** `npm test` → PASS. **Commit** `feat: stage frame follows the bouquet with a smooth zoom`

### Task 5: Подсказка размера на сцене

**Files:**
- Modify: `index.html` (рядом с `#countPill`: `<span class="pill" id="sizePill" hidden></span>`), `css/app.css` (позиция рядом с `#countPill`, тот же стиль), `js/app.js`

**Interfaces:**
- Consumes: `bouquetSizeCm` (Task 2); `cm` у `KINDS` (Task 1); `extents()`, `headSize()`, `WRAP_PAD` (`js/wrap.js`).
- Produces: в `js/app.js` константа `CM_PER_UNIT = KINDS.rose_red ? LIBRARY.flowers.rose_red.cm.head / (LIBRARY.flowers.rose_red.photo.size * PHOTO_HEAD_SCALE) : 0.081` — берётся из библиотеки, а не из магазина, чтобы правка размеров магазином меняла сантиметры, а не масштаб сцены.

- [ ] **Step 1:** В функции, где обновляется `#countPill` (~`js/app.js:536`): `span = (e.maxX - e.minX) + max(headSize)`; `size = bouquetSizeCm(state.stems.map(s => KINDS[s.kind]), span, CM_PER_UNIT, state.wrap === 'none' ? 0 : WRAP_PAD)`. Если `size` — текст `≈ ${height} см · Ø ${diameter} см`, `title="Примерный размер, точный подскажет флорист"`, `hidden = false`; иначе `hidden = true`.
- [ ] **Step 2: Проверка в браузере.** «Классика» → «≈ 50 см · Ø 30 см» (±5); пустой букет — чипа нет; на 375 px чипы не налезают друг на друга и на панель выбранного бутона.
- [ ] **Step 3: Run** `npm test` → PASS. **Commit** `feat: show approximate bouquet size on the stage`

### Task 6: Глубина бутонов и веер стеблей (`js/depth.js`)

**Files:**
- Create: `js/depth.js`; Modify: `index.html`, `js/app.js` (`headSvg`, `stemPath`, `sideScene`, `topScene`)
- Test: `tests/depth.test.js`

**Interfaces:**
- Produces: `depthStyle(t: number) -> {scale: number, brightness: number}`: `t` обрезается до [0,1]; `scale = 1 - .08*t`, `brightness = 1 - .10*t` (округление до 0,001).
- Produces: `stemCurve(head: {x,y}, bind: {x,y}, bottomY: number) -> {ctrl:{x,y}, bindX: number, endX: number}`: `bindX = bind.x + (head.x - bind.x) * .05`; `ctrl` — середина отрезка от `head` до `(bindX, bind.y)` (без провиса, стебель прямой к перевязке); `endX = bind.x - (head.x - bind.x) * .35` (ниже перевязки стебли расходятся в другую сторону).

- [ ] **Step 1: Тесты.**

```js
test('deepest bud is 8% smaller and 10% darker, front bud unchanged', () => {
  assert.deepEqual(depthStyle(1), { scale: .92, brightness: .9 });
  assert.deepEqual(depthStyle(0), { scale: 1, brightness: 1 });
});
test('depth outside 0..1 is clamped', () => {
  assert.deepEqual(depthStyle(5), depthStyle(1));
  assert.deepEqual(depthStyle(-1), depthStyle(0));
  assert.deepEqual(depthStyle(NaN), depthStyle(0));
});
test('stems run straight to the binding and fan out below it', () => {
  const c = stemCurve({ x: 300, y: 150 }, { x: 200, y: 400 }, 496);
  assert.equal(c.bindX, 205);
  assert.deepEqual(c.ctrl, { x: 252.5, y: 275 });
  assert.equal(c.endX, 165);
});
```

- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Реализуй** `js/depth.js`.
- [ ] **Step 4: Подключи в `js/app.js`.**
  - Глубина сбоку: `t = (e.maxY - s.y) / (e.maxY - e.minY)` (0, если разброс 0); сверху: `t = dist(s) / reach` (как в `topScene`). Зелень (`filler`) — без глубины.
  - В `headSvg` обернуть рисунок бутона (всё, кроме прозрачного круга и кольца выделения) в `<g transform="scale(k)" style="filter:brightness(b)">`. Атрибут `transform` у `.head` остаётся только `translate(...)`.
  - `stemPath` строит `d` из `stemCurve(...)`: `M head Q ctrl bindX,BIND.y L endX,496`.
  - Тень: существующий `#photoShadow` и есть «мягкая тень на соседей»; если по скриншотам её мало для глубины — подстроить `flood-opacity` в пределах .35–.5.
- [ ] **Step 5: Проверка в браузере** на «Нежный» и «Признание», сбоку и сверху. Expected: число видимых бутонов то же, что до изменения (посчитать `.head` и сравнить с числом стеблей); пудровая роза остаётся пудровой; стебли веером сходятся к банту. Проверить ИИ-снимок (Task 4 Step 5): затемнение видно и в PNG.
- [ ] **Step 6: Run** `npm test` → PASS. **Commit** `feat: depth for buds and fanned stems`

### Task 7: Итоговая проверка

- [ ] **Step 1:** `npm test` → всё PASS.
- [ ] **Step 2:** Сравнить скриншоты до/после (сбоку, сверху, 1280 и 375) по всем 9 готовым композициям; приложить в PR.
- [ ] **Step 3:** Обновить README: раздел «Каталог и цены» — про `cm` в библиотеке и `sizes` в магазине. **Commit** `docs: flower sizes in the catalog`
