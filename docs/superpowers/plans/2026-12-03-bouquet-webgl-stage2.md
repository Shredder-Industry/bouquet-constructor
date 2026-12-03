# WebGL-букет, этап 2 (упаковка, бант, размер и чёткость цветов) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на сцене `?engine=webgl` видны выбранные упаковка (4 + «Без упаковки») и лента (4), букет честных
пропорций (головки по сантиметрам, высота как обещано, плашка размера — со сцены), бутоны чётче при том же весе;
плюс четыре мелочи ревью этапа 1.

**Architecture:** материалы бумаги и ленты — новый модуль `js/stage3d/looks.js` (фактуры рисуются кодом, цвета из
каталога); сцена получает выбор третьим аргументом `update`. Пропорции — чистые функции в классических скриптах
(`js/dome.js`, новый `js/stage-size.js`, `js/wrap-geom.js`) с тестами в Node, общие для сцены и плашки размера.
Чёткость — обрезка модели по бутону и кадрирование текстуры при сборке (`js/bloom-cut.js` + `tools/compress-glb.mjs`).

**Tech Stack:** vanilla JS без сборщика, three.js (вендорено), node:test, sharp, meshoptimizer.

**Spec:** `docs/superpowers/specs/2026-12-03-bouquet-webgl-stage2-design.md` (на основе
`docs/superpowers/specs/2026-12-02-bouquet-webgl-design.md`). Проба материалов — `docs/mockups/wrap-looks/looks.js`
и `docs/mockups/wrap-looks.html` (не в git; задача 2 переносит и удаляет).

## Global Constraints

- Ветка `feat/bouquet-webgl-stage2` от `main` (5700603). PR с merge-коммитом, как #11–#15.
- Обычный режим и `?engine=3d` не меняются ни в чём: все существующие тесты зелёные, новые параметры по умолчанию
  дают старое поведение.
- Сохранённый букет и ссылка не пересобираются: места `az/tilt` не трогаются.
- Масштаб: роза 7 см = 86 единиц сцены (`DOME_HEAD_CM`, `DOME_HEAD_BASE` в `js/dome.js`).
- Бюджет: средний уровень всех моделей букета + фактуры ≤ **8 МБ**; ≥ **45 кадров/с** при вращении на телефоне.
- Цвета бумаги и лент — только из `js/library.js` (`wraps.*.front`, `ribbons.*.color`), в коде сцены не дублируются.
- Новые классические скрипты подключаются в `index.html` (и в `docs/mockups/stage3d-check.html`), все их
  верхнеуровневые имена начинаются с имени файла (`tests/scripts.test.js`): `stageSize*`, `bloomCut*`.
- fal не запускается (не нужен этому этапу).

## Review Focus

1. «Без упаковки» → другая упаковка → снова «Без упаковки» быстро подряд: бумага не остаётся и не дублируется,
   тень пересчитана. Проверка в браузере — задача 2.
2. Букет из одного цветка (лаванда, только зелень): высота и хвост считаются, нет деления на ноль, плашка не
   `NaN`. Тест — задача 4.
3. Пустой букет: `stageSizeOf` → `null`, плашка скрыта, сцена не падает. Тест — задача 4.
4. Неизвестный ключ упаковки или ленты (старая ссылка с удалённым видом): сцена рисует упаковку по умолчанию, не
   падает. Тест — задача 2 (`lookOfWrap`).
5. Модель-бутон загружена, а у вида старая (без метки) модель в кэше браузера: `heads.js` режет только модели без
   метки, обе показываются правильно. Проверка в браузере — задача 5.

---

### Task 1: UV у ленты

**Files:**
- Modify: `js/wrap-geom.js` (`wrapGeomRibbon`)
- Test: `tests/wrap-geom.test.js`

**Interfaces:**
- Produces: `wrapGeomRibbon(points, width, side)` и все части `wrapGeomBow(R)` возвращают ещё `uvs: Float32Array`
  (2 на вершину): `u` — доля длины ленты от 0 до 1 вдоль точек, `v` — 0 у первой вершины пары, 1 у второй.

- [ ] **Step 1: Write the failing test**

```js
test('every bow part carries uvs: u runs along the ribbon 0→1, v is 0/1 across it', () => {
  wrapGeomBow(120).forEach(part => {
    const n = part.positions.length / 3;
    assert.equal(part.uvs.length, n * 2);
    assert.equal(part.uvs[0], 0); assert.equal(part.uvs[1], 0);
    assert.equal(part.uvs[3], 1);                                   // the pair's second vertex
    assert.equal(part.uvs[(n - 2) * 2], 1);                          // the last pair is at u = 1
    for (let k = 2; k < n; k += 2) assert.ok(part.uvs[k * 2] >= part.uvs[(k - 2) * 2]);
  });
});
```

- [ ] **Step 2:** `node --test tests/wrap-geom.test.js` — FAIL (`uvs` undefined).
- [ ] **Step 3:** в `wrapGeomRibbon` добавить `uvs` (u = i / (points.length − 1)).
- [ ] **Step 4:** `npm test` — всё PASS.
- [ ] **Step 5:** `git commit -m "feat: the bow's ribbons carry uvs, for a ribbon texture"`

### Task 2: Упаковка и лента на сцене

**Files:**
- Create: `js/stage3d/look-keys.js` (чистый ES-модуль без three.js: выбор вида по ключу каталога)
- Create: `js/stage3d/looks.js` (материалы и фактуры из `docs/mockups/wrap-looks/looks.js`, цвета — из каталога)
- Modify: `js/stage3d/wrap.js`, `js/stage3d/stage.js`, `js/app.js` (вызов `webgl.update`, `createStage3d`)
- Test: `tests/look-keys.test.mjs`; в `package.json` скрипт `test` → `node --test "tests/*.test.js" "tests/*.test.mjs"`
- Delete: `docs/mockups/wrap-looks.html`, `docs/mockups/wrap-looks/` (проба, не в git)

**Interfaces:**
- Consumes: `uvs` ленты (задача 1).
- Produces:
  - `js/stage3d/look-keys.js`: `WRAP_STYLE` — `{kraft:{tex:'kraft', roughness:.95, bump:.3, glow:.22}, white:{tex:'white',
    roughness:.9, bump:.1, glow:.3}, powder:{tex:'felt', roughness:1, bump:.12, glow:.22, sheen:.5}, graphite:{tex:'graphite',
    roughness:.78, bump:.15, glow:.3}}` (значения пробы); `lookOfWrap(key, wraps) → {key, color, ...style} | null`
    (`null` для `none`; неизвестный ключ → `white`); `lookOfRibbon(key, ribbons) → {key, color, matte: boolean}`
    (неизвестный → первый ключ каталога).
  - `js/stage3d/looks.js`: `paperMaterial(look)`, `ribbonMaterial(look)` (кэш по `look.key`), `disposeLooks()`.
  - `createWrap({ wraps, ribbons })` → `{ group, set(heads, R), setLook({wrap, ribbon}), dispose() }`.
  - `createStage3d(opts)`: новые `opts.wraps`, `opts.ribbons` (каталог). `update(stems, selectedId, look = {})`,
    `look = {wrap, ribbon}`: смена только `look` не пересобирает головки и стебли, только материалы + тень.
  - `js/app.js`: `webgl.update(state.stems, selected, {wrap: state.wrap, ribbon: state.ribbon})`.

- [ ] **Step 1: Write the failing test** (`tests/look-keys.test.mjs`)

```js
import { lookOfWrap, lookOfRibbon } from '../js/stage3d/look-keys.js';
const wraps = { kraft: { front: '#C8A276' }, white: { front: '#F5F3EF' }, none: { name: 'Без упаковки' } };
const ribbons = { satin: { color: '#F7F4EE' }, jute: { color: '#B99868', matte: true } };
test('a wrap look takes its colour from the catalogue', () => assert.equal(lookOfWrap('kraft', wraps).color, '#C8A276'));
test('no wrap draws no paper', () => assert.equal(lookOfWrap('none', wraps), null));
test('an unknown wrap falls back to white', () => assert.equal(lookOfWrap('gold', wraps).key, 'white'));
test('jute is matte, satin is not', () => { assert.equal(lookOfRibbon('jute', ribbons).matte, true); assert.equal(lookOfRibbon('satin', ribbons).matte, false); });
test('an unknown ribbon falls back to the first', () => assert.equal(lookOfRibbon('lace', ribbons).key, 'satin'));
```

- [ ] **Step 2:** `npm test` — FAIL (нет модуля).
- [ ] **Step 3:** `look-keys.js`, затем `looks.js` (фактуры canvas 256 px с сидом, как в пробе; бумага —
  `MeshStandardMaterial`/`MeshPhysicalMaterial` с `emissive = color × glow`; атлас — physical с `sheen`, `clearcoat .35`;
  джут — матовый с фактурой волокон, `repeat (6, 1)`), `wrap.js` (`setLook`: бумага скрыта при `null`, лента меняет
  материал; `dispose` освобождает геометрию, материалы, фактуры), `stage.js` (`update` с `look`, тень после смены),
  `app.js`.
- [ ] **Step 4:** `npm test` — PASS. Браузер `?engine=webgl` на 375 px и десктопе: каждая из 5 упаковок × 4 лент
  на «Нежном», белая не серая, графит не чёрный; Review Focus 1 (быстрые переключения «Без упаковки»); консоль без
  ошибок; обычный режим и `?engine=3d` — упаковки как раньше.
- [ ] **Step 5:** удалить пробу `docs/mockups/wrap-looks*`; `git commit -m "feat: the WebGL stage draws the chosen wrap and ribbon"`

### Task 3: Головки по сантиметрам (только webgl)

**Files:**
- Modify: `js/dome.js` (`domeHeadSize`), `js/scene3d.js` (`createScene3d` opts), `js/app.js` (`WEBGL_HEAD_POW`),
  `docs/mockups/stage3d-check.html` (тот же параметр)
- Test: `tests/dome.test.js`, `tests/scene3d.test.js`

**Interfaces:**
- Produces: `domeHeadSize(kind, pow = DOME_HEAD_POW)`; `createScene3d(catalog, { tiltMax, headPow })` — `headPow`
  идёт в `inner.headSize`, значит в радиус купола, физику и `layout3d(...).heads[].size`. `js/app.js`:
  `const WEBGL_HEAD_POW = 1` (начальное; задача 4 уточняет замером, но не меньше `.85`).

- [ ] **Step 1: Write the failing tests**

```js
test('pow 1 sizes heads in proportion to their centimetres', () => {
  assert.equal(domeHeadSize({ cm: { head: 18 } }, 1), 86 * 18 / 7);
  assert.equal(domeHeadSize({ cm: { head: 7 } }, 1), 86);
});
test('the default softening is unchanged', () => assert.equal(domeHeadSize({ cm: { head: 18 } }), 86 * Math.pow(18 / 7, .6)));
test('headPow reaches the layout: a hydrangea is drawn by its centimetres', () => {
  const s = createScene3d(cat, { tiltMax: 68, headPow: 1 });
  const { heads } = s.layout3d(s.arrange([{ id: 1, kind: 'hydrangea_blue', rot: 0, manual: false }], 1));
  assert.equal(heads[0].size, 86 * 18 / 7);
});
test('without headPow the 3D layout is the old one', () => { /* layout3d of a preset with and without {tiltMax: 68}
  only: same sizes as before this change (compare to domeHeadSize(kind) with the default pow) */ });
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** реализовать; `FLOWER_WIDEN` в `heads.js` пока не трогать (задача 4 подбирает).
- [ ] **Step 4:** `npm test` — PASS; браузер: «Нежный» в webgl — цветы без дыр и налезаний; `?engine=3d` не изменился
  (скриншот до/после).
- [ ] **Step 5:** `git commit -m "feat: on the WebGL stage heads are sized by their centimetres"`

### Task 4: Честная высота, плашка размера со сцены, кадр

**Files:**
- Create: `js/stage-size.js` (классический, подключить в `index.html` после `js/measure.js` и `js/wrap-geom.js`, и в
  `docs/mockups/stage3d-check.html`)
- Modify: `js/wrap-geom.js` (`wrapGeomStems` — низ стеблей параметром), `js/stage3d/world.js` (`fit` — пол по низу),
  `js/stage3d/wrap.js`, `js/stage3d/stage.js` (камера по высоте букета), `js/app.js` (`renderSizePill` в webgl),
  `js/stage3d/heads.js` (`FLOWER_WIDEN` по замеру)
- Test: `tests/stage-size.test.js`, `tests/wrap-geom.test.js`

**Interfaces:**
- Consumes: `layout3d` с `headPow` (задача 3), `bouquetSizeCm` (`js/measure.js`), `WRAP_GEOM`.
- Produces:
  - `STAGE_SIZE_CM_PER_UNIT = DOME_HEAD_CM / DOME_HEAD_BASE`, `STAGE_SIZE_MIN_TAIL = 1 / 3` (доля высоты от банта до
    макушки), `STAGE_SIZE_WIDEN` = значение `FLOWER_WIDEN` (один источник: `heads.js` читает его отсюда).
  - `stageSizeOf(layout, kinds, wrapPadCm) → {footY, topY, heightCm, diameterCm} | null`: `topY` — макушка самой высокой
    головки (`head.y + size × widen / 2`), `footY = min(topY − height(bouquetSizeCm) / CM_PER_UNIT, tieY − (topY − tieY) × MIN_TAIL)`,
    `heightCm = (topY − footY) × CM_PER_UNIT`, `diameterCm` — по самой дальней от оси головке + `2 × wrapPadCm`;
    округление как в `bouquetSizeCm` (до 5 см). `null` для пустого букета.
  - `wrapGeomStems(heads, R, footY = WRAP_GEOM_STEM_BOTTOM * R)`; `world.fit(R, footY)`.
  - Сцена: `update` считает `stageSizeOf` и отдаёт пол/стебли; камера (`fitCamera`) берёт цель — середину между
    `topY` и `footY` — и расстояние так, чтобы вся высота влезла в кадр «Сбоку» при текущем `aspect`.
  - `js/app.js` в webgl: плашка = `stageSizeOf(SCENE.layout3d(state.stems), KINDS, wrapPad)`; в других режимах —
    как было.

- [ ] **Step 1: Write the failing tests**

```js
test('a rose bouquet stands as tall as promised', () => {   // «Нежный», headPow 1
  const sz = stageSizeOf(layoutOf('Нежный'), kinds, 0);
  assert.equal(sz.heightCm, bouquetSizeCm(kindsOf('Нежный'), 0).height);
});
test('51 hydrangeas: taller than promised, the tail never shorter than a third above the tie', () => {
  const sz = stageSizeOf(layoutOf51('hydrangea_blue'), kinds, 0), L = layoutOf51('hydrangea_blue');
  const tie = WRAP_GEOM.TIE_Y * L.R;
  assert.ok(sz.heightCm > 45);
  assert.ok(tie - sz.footY >= (sz.topY - tie) / 3 - 1e-9);
});
test('one lavender: a size, no NaN', () => { const sz = stageSizeOf(layoutOfOne('lavender'), kinds, 0); assert.ok(Number.isFinite(sz.heightCm) && Number.isFinite(sz.diameterCm)); });
test('an empty bouquet has no size', () => assert.equal(stageSizeOf({ R: 70, heads: [] }, kinds, 0), null));
test('the stems end at footY', () => { /* wrapGeomStems(heads, R, -300): every second segment's to.y is about -300 (±0.1 R) */ });
test('all presets: diameter within 15% of bouquetSizeCm', () => { /* for each catalog preset, |sz.diameterCm − promised| ≤ .15 × promised */ });
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** реализовать. Подобрать `WEBGL_HEAD_POW` (≥ .85) и `STAGE_SIZE_WIDEN` так, чтобы тест диаметра
  прошёл для всех готовых букетов и на глаз не было дыр; записать подобранное в комментарий с таблицей
  «обещано / на сцене» по 9 букетам.
- [ ] **Step 4:** `npm test` — PASS. Браузер webgl 320 / 375 px и десктоп, «Сбоку»: весь букет со стеблями в кадре
  у «Нежного» и у 51 гортензии; плашка совпадает со сценой; обычный режим — плашка прежняя.
- [ ] **Step 5:** `git commit -m "feat: the WebGL bouquet stands at its real height; the size pill reads the stage"`

### Task 5: Модели-бутоны с кадрированной текстурой

**Files:**
- Create: `js/bloom-cut.js` (классический + `module.exports`; общие константы с `heads.js`)
- Modify: `tools/compress-glb.mjs` (флаг `--bloom`), `tools/build-flower-meshes.mjs` (`--bloom` для не-зелени),
  `js/stage3d/heads.js` (константы из `bloom-cut.js`, метка), `index.html` (подключить), `docs/mockups/mesh-check.js`,
  `assets/flowers/mesh/*.glb` (пересборка, 48 файлов)
- Test: `tests/bloom-cut.test.js`

**Interfaces:**
- Produces:
  - `BLOOM_CUT_SHARE = .42`, `BLOOM_CUT_TIP = 35 * Math.PI / 180` (`heads.js` берёт их отсюда вместо своих).
  - `bloomCutY(ys) → number` — высота среза по Y уже повёрнутой модели: `max − (max − min) × SHARE`.
  - `bloomCutKeep(indices, ys, cutY) → Uint32Array` — треугольники, у которых хотя бы одна вершина ≥ `cutY` (как
    `keepAbove`).
  - `bloomCutUvBox(indices, uvs) → {u0, v0, u1, v1}` — рамка UV оставшихся треугольников.
  - `bloomCutRemap(uvs, box) → Float32Array` — UV в долях рамки.
  - `compress-glb.mjs SIZE in out --bloom`: позиции с мировыми матрицами узлов и наклоном `BLOOM_CUT_TIP` → `bloomCutY`
    → обрезка индексов → упрощение до `--tris` уже бутона → кадрирование текстуры по рамке (в пикселях исходника,
    с полем 4 px) → уменьшение до `SIZE` → UV в рамку; в JSON `asset.extras.bloomCut = true`. Печатает «пикселей
    текстуры на бутон: до N → после M».
  - `heads.js`: если `gltf.asset?.extras?.bloomCut`, модель не режется (рамка бутона = вся модель).

- [ ] **Step 1: Write the failing tests**

```js
test('the cut is 42% down from the top', () => assert.equal(bloomCutY([0, 100]), 58));
test('a triangle with one corner above the cut is kept', () => {
  assert.deepEqual([...bloomCutKeep([0, 1, 2, 3, 4, 5], [0, 0, 60, 0, 0, 10], 58)], [0, 1, 2]);
});
test('the uv box spans only the kept triangles', () => {
  assert.deepEqual(bloomCutUvBox([0, 1, 2], [.2, .3, .4, .3, .2, .5, .9, .9]), { u0: .2, v0: .3, u1: .4, v1: .5 });
});
test('remapped uvs fill 0..1 inside the box', () => {
  assert.deepEqual([...bloomCutRemap([.2, .3, .4, .5], { u0: .2, v0: .3, u1: .4, v1: .5 })].map(x => +x.toFixed(6)), [0, 0, 1, 1]);
});
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** реализовать чистые функции, флаг, сборку, метку в `heads.js`.
- [ ] **Step 4:** замер до пересборки: сохранить текущие `assets/flowers/mesh/*` во временную папку вне git
  (scratchpad), снимок одной розы и пиона крупно (`?engine=webgl`, high).
- [ ] **Step 5:** `node tools/build-flower-meshes.mjs` (все 16 видов; исходники `assets/flowers/mesh-src/` есть на этом
  Mac). Ожидается: для каждого вида «до → после» пикселей на бутон, рост ≥ 2× у цветов; вес среднего уровня всех видов
  не больше прежнего; сумма среднего уровня 16 видов ≤ 8 МБ.
- [ ] **Step 6:** браузер: те же снимки крупно — чётче; `docs/mockups/mesh-check.html` показывает бутоны; Review
  Focus 5 (старая модель без метки по-прежнему режется); `npm test` — PASS.
- [ ] **Step 7:** `git commit -m "perf: flower models keep only the bloom, with its texture cropped to it"` (модели
  отдельным коммитом: `chore: rebuild flower models as blooms`).

### Task 6: Мелочи ревью этапа 1

**Files:**
- Modify: `index.html`, `css/app.css`, `js/app.js`, `docs/mockups/stage3d-check.html` (id холста),
  `js/stage3d/stage.js` (`setView` до первого кадра, `dispose`), `js/stage3d/heads.js` (`dispose`)

**Interfaces:**
- Produces: холст `id="stage3dCanvas"` (обращения `#stage3d` в CSS и `getElementById` — на новый id); `setView(view)`
  до первой раскладки запоминает вид и применяет его, когда `R` известен (без полёта); `app.js` больше не делает
  `requestAnimationFrame(() => webgl.setView(...))`; `renderStage` в webgl вызывает `webgl.setView(state.view)`, если
  вид в состоянии отличается от показанного (отмена возвращает и камеру); `stage.dispose()` освобождает головки
  (`heads.dispose()` — модели, геометрию, материалы), обёртку (`wrap.dispose()`), мир (renderer, тени, окружение).

- [ ] **Step 1:** браузер, до правки — воспроизвести: «Сверху» → «Отменить» камеру не двигает; открыть ссылку с
  видом `top` — вид сверху сразу.
- [ ] **Step 2:** реализовать.
- [ ] **Step 3:** браузер: «Сверху» → действие → «Отменить» — камера перелетает; ссылка с видом `top` — сверху без
  мигания; `window.stage3d` — объект модуля, не холст; консоль чистая; `npm test` — PASS.
- [ ] **Step 4:** `git commit -m "fix: undo moves the camera; setView before the first frame; the canvas id; dispose frees everything"`

### Task 7: Проверка всего этапа

- [ ] **Step 1:** `npm test` — PASS.
- [ ] **Step 2:** браузер `?engine=webgl`: все 9 готовых букетов × «Сбоку»/«Сверху»; 51 стебель; 5 упаковок × 4 ленты;
  320 / 375 px и десктоп; заказ и «Показать вживую» (снимок с новой бумагой) работают.
- [ ] **Step 3:** обычный режим и `?engine=3d` — скриншоты до/после совпадают.
- [ ] **Step 4:** вес первого открытия на среднем уровне (вкладка Network, без кэша) у «Нежного» и у букета из всех
  16 видов — ≤ 8 МБ без three.js.
- [ ] **Step 5:** попросить пользователя: iPhone, `?engine=webgl&fps=1`, вращение и перетаскивание на 51 стебле —
  ≥ 45 кадров/с; чёткость бутонов на глаз.
- [ ] **Step 6:** ревью всей ветки, PR в `main` с merge-коммитом.
