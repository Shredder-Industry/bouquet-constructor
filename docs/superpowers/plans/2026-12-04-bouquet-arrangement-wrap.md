# Раскладка цветов и бумага по форме букета — план исполнения

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** аккуратный плотный купол из любых цветов, бумага одним листом облегает настоящие формы головок, стебли
пропорциональны, перетаскивание меняет цветы местами, модели без дыр.

**Architecture:** инструмент снимает с каждой модели выборку точек её контура в `js/head-shapes-data.js` (классический
скрипт, заранее, в репозитории). Новая чистая раскладка `js/dome-pack.js` (по пробе `layout-new.js`) заменяет физику в
`js/scene3d.js`. `wrapGeomPaper` строит одну поверхность по точкам головок, поставленных как на сцене
(`js/head-shape.js`). Всё детерминировано и проверяется в Node.

**Tech Stack:** классические скрипты (глобалы в браузере, `module.exports` в Node), `node --test`, three.js на сцене,
GLB без сжатия (только `KHR_materials_specular`, `asset.extras.bloomCut`).

**Spec:** `docs/superpowers/specs/2026-12-04-bouquet-arrangement-wrap-design.md`. Проба: ветка `spike/arrangement`,
`docs/mockups/arrangement-trial/{layout-new,wrap-hug,head-shapes}.js` — отправная точка для кода задач 3 и 5.

## Global Constraints

- Основа — ветка `feat/webgl-default` (PR #24): WebGL — единственный режим; PR этой работы — в неё.
- Подарки на сцене не рисуются; в заказе и чеке остаются (не трогать).
- Состояние стебля: `{id, kind, rot, manual, az, tilt}`; ссылка v2 и `localStorage` хранят `az/tilt/manual`.
- `rot` нового стебля ∈ [-2, 2] (× 6° = ±12°, `TWIST_PER_ROT` в `js/stage3d/heads.js` не меняется).
- Наклон самого внешнего цветка ≤ 68° (`WEBGL_TILT_MAX`).
- Раскладка + бумага на 51 стебель ≤ 50 мс в Node на компьютере; iPhone, 51 стебель — ≥ 45 кадров/с.
- `js/head-shapes-data.js` ≤ 120 КБ.
- Новые глобальные имена: префиксы `headShape`/`HEAD_SHAPE`, `domePack`/`DOME_PACK_`, `wrapGeom`/`WRAP_GEOM_`
  (`tests/scripts.test.js`).
- Проверка «ничего не торчит» — по точкам из `js/head-shapes-data.js`, и для цветов, и для зелени.
- fal не вызывать без цены и «да» пользователя.

## Review Focus

- Букет из одного стебля и букет только из зелени: раскладка и бумага без NaN, бумага не шире нужного — тесты в
  задачах 3 и 5.
- 51 стебель одного крупного вида (гортензия) и 51 смешанный: ничего не торчит, ≤ 50 мс — тесты в задачах 3 и 5.
- Обмен местами цветка с зеленью и с самим собой (отпустили на месте): ничего не меняется — тест в задаче 4.
- Старая ссылка v2 без версии раскладки и старое плоское сохранение: пересобираются, состав тот же — тест в задаче 4.
- Букет «без упаковки»: бумага скрыта (`paper.visible`, `js/stage3d/wrap.js`), стебли и лента как сейчас; хвост и
  плашка без поля бумаги — тест в задаче 6 (`wrapPadCm = 0`) и глаза в задаче 7.

## Файлы

| Файл | Отвечает за |
|---|---|
| `tools/glb-read.mjs` (новый) | чтение GLB без сжатия: позиции с трансформом узла, треугольники, `bloomCut.y` |
| `tools/build-head-shapes.mjs` (новый) | `js/head-shapes-data.js` из `assets/flowers/mesh/<kind>-mid.glb` |
| `js/head-shapes-data.js` (генерируется) | `HEAD_SHAPES = {kind: {width, points: [x,y,z, …]}}` |
| `js/head-shape.js` (новый) | `headShapePoints(head, shape)` — точки головки в букете, как `headMatrix` |
| `js/dome-pack.js` (новый) | чистая укладка купола (места на сфере, притяжение к макушке, центровка, зелень) |
| `js/scene3d.js` | arrange / insert / remove / dropSwap / layout3d на новой укладке, `LAYOUT_VERSION` |
| `js/wrap-geom.js` | `wrapGeomPaperShape`, `wrapGeomPaper` одной поверхностью; ромбы и конус удаляются |
| `js/stage-size.js` | хвост по видам, высота плашки по нарисованному |
| `js/share.js`, `js/bouquet.js`, `js/app.js` | версия раскладки, пересборка старого, обмен при отпускании, `rot` ±2 |
| `index.html` | новые скрипты перед `js/scene3d.js` / `js/wrap-geom.js` |

---

### Task 1: Точки моделей и поиск дыр

**Files:**
- Create: `tools/glb-read.mjs`, `tools/build-head-shapes.mjs`, `js/head-shapes-data.js` (вывод инструмента),
  `js/head-shape.js`, `tests/head-shapes.test.mjs`
- Modify: `index.html` (скрипты `js/head-shapes-data.js`, `js/head-shape.js` перед `js/wrap-geom.js`),
  `tests/scripts.test.js` (если он перечисляет файлы)

**Interfaces:**
- Produces:
  - `readGlb(file: string): Promise<{positions: Float32Array, triangles: Uint32Array, bloomCutY: number|null}>` —
    позиции с матрицей узла меша; `tools/glb-read.mjs`.
  - `headShapeFrame(glb, filler): {points: number[][], width: number, triangles: number[][]}` — как
    `js/stage3d/heads.js` `measure` + `prepare`: поворот `-BLOOM_CUT_TIP` вокруг X, обрезка (если нет `bloomCutY` и не
    зелень: вершины ниже `cut − 3 %` высоты отбрасываются), центр бутона в 0 (для зелени — середина между центром и
    низом), `width = max(size.x, size.z)` бокса бутона. В `tools/build-head-shapes.mjs`.
  - Глобал `HEAD_SHAPES[kind] = {width: number, points: number[]}` (плоский массив x,y,z, 3 знака после запятой).
    Выборка контура: бины 24 по углу вокруг оси Y × 12 по высоте, в каждом — самая дальняя от оси точка, плюс самая
    верхняя и самая нижняя точки модели.
  - `headShapePoints(head: {head:{x,y,z}, dir:{x,y,z}, size:number, filler:boolean}, shape): {x,y,z}[]` — поворот
    от (0,1,0) к `dir`, масштаб `size / shape.width × (filler ? STAGE_SIZE_FILLER_WIDEN : STAGE_SIZE_WIDEN)`, сдвиг на
    `head`. Без поворота `rot`. В `js/head-shape.js`.

- [ ] **Step 1: Тесты** — `tests/head-shapes.test.mjs`:
  - `every flower kind of the library has a head shape`: для каждого ключа `LIBRARY.flowers` есть
    `HEAD_SHAPES[kind]`, `width > 0`, `points.length % 3 === 0`, `points.length / 3 >= 100`.
  - `head-shapes-data.js stays under 120 KB` (размер файла).
  - `headShapePoints places a shape like the stage does`: для формы-квадрата `{width: 2, points: [1,0,0, -1,0,0]}`,
    головки `{head:{x:10,y:20,z:0}, dir:{x:0,y:1,z:0}, size:2, filler:false}` → точки `x = 10 ± STAGE_SIZE_WIDEN`,
    `y = 20`; для `dir:{x:1,y:0,z:0}` (поворот от +Y к +X вокруг −Z, как `Quaternion.setFromUnitVectors`) точка
    `(1,0,0)` → `(10, 20 − STAGE_SIZE_WIDEN, 0)`.
  - `no flower model has a hole at its middle seen along its stem`: для каждого не-зелёного вида — луч из
    `(0, +∞, 0)` вниз по оси головки (в системе `headShapeFrame`) пересекает хотя бы один треугольник модели в круге
    радиуса `0.08 × width` вокруг оси (≥ 80 % из 25 лучей сетки 5×5 в этом круге попадают).
- [ ] **Step 2:** `node --test tests/head-shapes.test.mjs` — падает (нет модулей).
- [ ] **Step 3:** Написать `tools/glb-read.mjs`, `tools/build-head-shapes.mjs`, `js/head-shape.js`; запустить
  `node tools/build-head-shapes.mjs` (пишет `js/head-shapes-data.js`). Тест дыр читает `.glb` через `readGlb` и
  `headShapeFrame`.
- [ ] **Step 4:** Тест — все проходят, кроме, ожидаемо, дыры у `tulip_yellow` (и, возможно, других). Записать в
  коммит, какие виды падают. Тест дыр пока пометить `{todo: 'Task 2'}` только для упавших видов.
- [ ] **Step 5: Commit** `feat: head shapes from the real models, and a check for holes in them`

### Task 2: Дыра в модели тюльпана

**Files:** по итогам разбора — `tools/compress-glb.mjs` / `js/bloom-cut.js` (если виновата обрезка) или
`assets/flowers/mesh/<kind>-{high,mid,low}.glb` (пересборка `node tools/build-flower-meshes.mjs <kind>`).

- [ ] **Step 1:** Разбор по `superpowers:systematic-debugging`: посмотреть сырой `assets/flowers/mesh-src/<kind>.glb`
  (есть ли дыра до обрезки) и `-mid.glb` в `docs/mockups/mesh-check.html`; проверить `bloomCutKeep` (не выкинуты ли
  треугольники середины). Записать причину в сообщение коммита.
- [ ] **Step 2:** Если причина — обрезка/сборка: исправить, тест на `bloomCutKeep` в `tests/bloom-cut.test.js` с
  треугольником, лежащим ниже среза в середине чашечки, пересобрать модели вида. Если дыра в самой сырой модели —
  **остановиться**: сказать пользователю цену перегенерации (~$0.53 за вид) и ждать «да».
- [ ] **Step 3:** `node tools/build-head-shapes.mjs`; снять `todo`; `node --test tests/head-shapes.test.mjs` — всё
  зелёное.
- [ ] **Step 4: Commit** `fix: <причина> — no hole in the middle of the <kind> model`

### Task 3: Укладка купола

**Files:**
- Create: `js/dome-pack.js`, `tests/dome-pack.test.js`
- Modify: `index.html` (перед `js/scene3d.js`)

**Interfaces:**
- Consumes: `domeHeadSize(kind, 1)` (`js/dome.js`).
- Produces (`js/dome-pack.js`):
  - `domePack(stems, kinds, opts): {R: number, stems: object[]}` — `stems` с новыми `az, tilt` (0.1°), порядок и
    прочие поля те же. `opts = {headSize: kind => number, fixed?: Set<id>, from?: stems}`: `fixed` — бутоны, что не
    двигаются (`manual`), `from` — начальные места (добавление/удаление: укладка продолжается с них, без спирали).
  - `domePackHeads(stems, kinds, R, headSize): {id, kind, head:{x,y,z}, dir:{x,y,z}, size, filler}[]` — расстояние
    центра `R + DOME_PACK_SINK × (biggest − size)` для цветов; зелень в щелях — то же; зелень воротника (`tilt` больше
    самого внешнего цветка на ≥ 5°) — `1.2 R`; `dir` цветка = направление с наклоном `tilt × DOME_PACK_LIFT`.
  - Константы из пробы: `DOME_PACK_CAP 68`, `FILL .9`, `PEN .2`, `SINK .15`, `LIFT .85`, `GRAVITY .006`,
    `ROUNDS 420`, `RELAX 80`, `COLLAR_EXTRA 9`, `IN_GAPS .5`; «самый крупный в центр» — нет; центровка массы на ось.
    Алгоритм — `layout-new.js` пробы (`packFlowers`, `centred`, `widestGap`, `interleaveKinds`), детерминированный.

- [ ] **Step 1: Тесты** `tests/dome-pack.test.js` (букеты — 5 из пробы + все `presets` каталога + 51 гортензия + 1 роза
  + только зелень):
  - `heads touch: no flower is further than its own width from its nearest neighbour` (по `domePackHeads`).
  - `heads overlap at most by PEN` (угловое расстояние ≥ `(a_i+a_j)(1−.2) − 1e-3`).
  - `the outermost flower leans at most 68°`.
  - `a small bouquet is small: 3 roses fit R ≤ 1.2 × rose size; 5 is denser than 15` (R растёт с числом).
  - `kinds are mixed: no kind has more than half its stems in one 90° sector` (для видов ≥ 4 шт.).
  - `the flowers' mass sits on the axis: |Σ area·dir.xz| / Σ area ≤ .1`.
  - `half the greenery is between flowers, the rest in the collar` (±1).
  - `fixed buds do not move`, `from: an added rose moves at most 3 others by more than a quarter of a head`.
  - `the same bouquet packs the same way` и `51 stems pack in under 50 ms` (среднее 5 прогонов, после прогрева).
  - `one stem: az 0, tilt 0; only greenery: no NaN`.
- [ ] **Step 2:** `node --test tests/dome-pack.test.js` — FAIL (нет модуля).
- [ ] **Step 3:** Перенести алгоритм пробы в `js/dome-pack.js` (классический скрипт, `module.exports` в Node), без
  `location`-ручек.
- [ ] **Step 4:** Тест — PASS.
- [ ] **Step 5: Commit** `feat: dome packing — a dense even dome, centred, greenery in gaps and collar`

### Task 4: Сцена на новой укладке, обмен местами, старые букеты

**Files:**
- Modify: `js/scene3d.js`, `js/share.js`, `js/bouquet.js`, `js/app.js`, `tests/scene3d.test.js`,
  `tests/share.test.js`, `tests/bouquet.test.js`

**Interfaces:**
- Consumes: `domePack`, `domePackHeads` (Task 3).
- Produces (`createScene3d` результат):
  - `LAYOUT_VERSION = 2`.
  - `arrange(stems, seed)` — `domePack` без `fixed`; `insert(stems, stem)` — новый на самой широкой щели края, затем
    `domePack` с `fixed` = `manual` и `from` = нынешние; `remove(stems, id)` — то же без него.
  - `dragTo(stems, id, az, tilt)` — двигает только этот бутон (≤ 68°), соседей не трогает.
  - `dropSwap(stems, id, from: {az, tilt}): stems` — ближайший к месту отпускания бутон того же класса (цветок/зелень),
    кроме самого, встаёт на `from`, отпущенный — на его место; оба `manual: true`; затем `domePack` с
    `fixed` = все `manual`, `from` = текущие (соседи доукладываются вокруг, если размеры разные). Если ближайший дальше двух его ширин или отпустили на месте — вернуть `from`.
  - `layout3d(stems)` → `{R, heads}` через `domePackHeads`.
  - `fromLegacy` удаляется; вместо него в `js/app.js`: сохранение/ссылка без `layout === LAYOUT_VERSION` →
    `arrange(stems, seed)`.
- `js/share.js`: `encodeBouquet` пишет `l: state.layout`; `decodeBouquet` возвращает `layout: toInt(data.l)` (0, если
  нет). `js/bouquet.js` `sanitizeBouquet` пропускает `layout` (целое ≥ 0).
- `js/app.js`: `state.layout = SCENE.LAYOUT_VERSION` при каждом `update`; `newStem` — `rot` ∈ [-2, 2];
  при первом `onDrag` запомнить `dragFrom = {id, az, tilt}`, в `putDown(id)` — `SCENE.dropSwap(stems, id, dragFrom)`
  вместо `settle`; стрелки — тот же путь (`dragFrom` ставится при первом нажатии).

- [ ] **Step 1: Тесты:**
  - scene3d: `dropSwap puts the dropped rose where the nearest rose was and that rose where the dropped one came from`;
    `a rose dropped on a eucalyptus sprig swaps with the nearest rose, not the sprig`; `dropped where it started —
    nothing changes`; `insert keeps manual buds where they are`; `layout3d heads come from domePackHeads`.
  - share: `a link carries the layout version`; `an old v2 link decodes with layout 0`.
  - bouquet: `sanitize keeps layout, drops a negative or non-integer one`.
  - Старые тесты физики в `tests/scene3d.test.js` (settle, spreadSettle, steepen, fromLegacy) — удалить вместе с
    кодом; тест «старая ссылка v2 открывается круче» заменить на `an old link is re-laid by the new packing, same
    kinds and counts`.
- [ ] **Step 2:** Тесты — FAIL.
- [ ] **Step 3:** Реализовать по Interfaces.
- [ ] **Step 4:** `npm test` — всё зелёное (известный нестабильный «one drag step … under 4 ms» — удалить вместе со
  старым `drag`, если он про него).
- [ ] **Step 5: Commit** `feat: the stage lays bouquets with the new packing; a dropped bud swaps places`

### Task 5: Бумага одним листом по формам головок

**Files:**
- Modify: `js/wrap-geom.js`, `tests/wrap-geom.test.js`, `js/stage3d/wrap.js` (только если сигнатура требует)

**Interfaces:**
- Consumes: `HEAD_SHAPES`, `headShapePoints` (Task 1), `layout3d` heads (Task 4).
- Produces (`js/wrap-geom.js`):
  - `wrapGeomHeadPoints(heads): {x,y,z}[]` — точки всех головок (цветы и зелень), `HEAD_SHAPES` или шар, если вида нет.
  - `wrapGeomPaperShape(heads, R): {radiusAt(y, a): number, edgeAt(a): number, tieY: number}` — алгоритм
    `wrap-hug.js` пробы: бины 96 × уровни 40, силуэт точек **цветов**, оболочка от перевязки, выше самого широкого —
    вертикально, сглаживание (max ±4, среднее ±4 по кругу; край — max ±6, среднее ±10). Константы:
    `WRAP_GEOM_AIR .05` (× R), `WAIST −.35`, `FRONT_DROP .3` (× средний радиус головки; +Z букета), складки 14 ×
    `.018 R` только наружу, отгиб края `up⁴ × .025 R`.
  - Зелень: точки зелени, что ниже края, тоже должны быть внутри — силуэт строится по точкам цветов **и** зелени ниже
    будущего края (зелень воротника выше края — над бумагой, это нормально).
  - `wrapGeomPaper(heads, R)` → `[ {positions, uvs, indices} ]` — одна поверхность 192 × 48, двусторонний материал как
    сейчас. Удаляются `wrapGeomSquareSheet`, `wrapGeomCone`, `wrapGeomConeR`, `wrapGeomFitTopR`,
    `wrapGeomPaperRadius`, `WRAP_GEOM_LAYERS` и их тесты.

- [ ] **Step 1: Тесты** `tests/wrap-geom.test.js` (те же букеты, что в Task 3, через `createScene3d(...).layout3d`):
  - `nothing pokes through: every head point (flowers and greenery) below the edge is inside the paper` — 0 точек
    снаружи (допуск 0.5 единицы сцены).
  - `no bare stem above the edge: each flower's stem point at its head's bottom is below the edge at its angle`.
  - `the paper hugs: at the widest ring, the paper's radius is within AIR + .04 R of the flowers' reach all round`.
  - `a small bouquet has a small paper: 3 roses — top radius ≤ .7 × the 25-rose preset's`.
  - `no NaN for one stem, only greenery, 51 hydrangeas`; `paper ≤ 20 000 triangles`;
    `51 mixed: paper built in under 20 ms`.
- [ ] **Step 2:** Тесты — FAIL.
- [ ] **Step 3:** Реализовать; `js/stage3d/wrap.js` вызывает `wrapGeomPaper(heads, R)` как раньше.
- [ ] **Step 4:** `npm test` — зелёное.
- [ ] **Step 5: Commit** `feat: one paper sheet shrink-wrapped round the heads as drawn`

### Task 6: Стебли по видам и высота на плашке

**Files:**
- Modify: `js/stage-size.js`, `js/library.js` (поле `cm.tail` у видов), `tests/stage-size.test.js`,
  `js/measure.js` + `tests/measure.test.js` (убрать, что больше не используется)

**Interfaces:**
- `LIBRARY.flowers[kind].cm.tail` — доля хвоста ниже перевязки от высоты над перевязкой: `daisy, tulip_*, rose_spray,
  lavender, gypsophila` — `.6`; остальные — `.85`.
- `stageSizeOf(layout, kinds, wrapPadCm)` — та же сигнатура; `footY = tieY − (topY − tieY) × min(tail видов букета)`
  (флорист режет все стебли по самому короткому); «обещанная высота» из `bouquetSizeCm` больше не участвует;
  `heightCm = round((topY − footY) × CM_PER_UNIT)` — плашка показывает нарисованное.

- [ ] **Step 1: Тесты:** `a daisy bouquet's tail is .6 of its height over the tie`; `roses with one daisy take the
  daisy's .6`; `the pill's height is the drawn height`; `a 51-stem bouquet is taller than a 5-stem one`; `no wrap: the diameter has no paper margin` (`wrapPadCm = 0`).
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** `npm test` — зелёное.
- [ ] **Step 5: Commit** `feat: stems as long as the kind allows; the size pill reads the drawn bouquet`

### Task 7: Проверка вживую и PR

- [ ] **Step 1:** `preview_start` `static-node`; на 375 px и на компьютере: 5 букетов пробы (через ссылки, собранные
  `encodeBouquet`), все готовые букеты, 51 стебель — сбоку, сверху, сзади (поворот пальцем); обмен перетаскиванием,
  стрелки; добавление/удаление; «без упаковки»; плашка размера; «Показать вживую» — кнопка активна (fal не вызывать).
- [ ] **Step 2:** Один свежий ревьюер всей ветки (`superpowers:requesting-code-review`), исправить важное.
- [ ] **Step 3:** Push, PR в `feat/webgl-default` (после слияния #24 — в `main`), в теле: что сделано, план
  проверки на iPhone (5 букетов, три ракурса, 51 стебель — кадры/с), отложенное (удаление `js/physics.js` и прочего
  мёртвого кода — PR очистки этапа 5).
- [ ] **Step 4:** Ссылку для iPhone пользователю (dev-сервер `dev-lan` или `mockups`), ждать его проверки.
