# Объёмный букет, этап 3: упаковка из фото и плотный букет — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** В режиме `?engine=3d` упаковка рисуется фото пустой завёрнутой бумаги (задняя часть за цветами, передний край перед ними), бант — фото ленты, а букет стоит плотным высоким куполом; обычный режим не меняется.

**Architecture:** Ассеты: `tools/gen-wraps-fal.mjs` генерирует фото, пользователь выбирает варианты, `tools/wrap-calibrate.html` размечает вход в упаковку и перевязку, `tools/prep-wraps.mjs` (чистая часть — `tools/wrap-measure.js`) режет WebP и пишет блоки `WRAP_VIEWS` и `RIBBON_VIEWS` в `js/library.js`. Новый чистый модуль `js/wrap3d.js` по куполу (радиус и центр края шапки на экране) выбирает размер упаковки и считает, где и каким масштабом лежит фото, линию переднего края, перевязку, контур и рамку. `createScene3d` кладёт результат в состояние для рисования (как `screen` и `look` на этапах 1–2), `createScene` при его наличии рисует слои упаковки из фото вместо `wrapBackSvg`/`wrapFrontSvg`/стеблей/`bowSvg`.

**Tech Stack:** обычные скрипты без сборки, `node --test` (Node 21+); `sharp` (devDependency, только `tools/`); fal Seedream 5.5 (`bytedance/seedream/v5.5/text-to-image`, `background: 'transparent'`).

**Spec:** `docs/superpowers/specs/2026-12-02-bouquet-3d-photo-wrap-design.md` (продолжает `2026-11-30-bouquet-3d-design.md`). Принятый черновик: `docs/mockups/wrap-photo.html` (подгонка купола к эллипсу входа, обрезка переднего края, плотный купол).

## Global Constraints

- Всё за `?engine=3d`; обычный режим рисуется байт в байт как раньше (`wrap.js`, `bow.js`, `photo`). «Без упаковки» (`wrap: 'none'`) в 3D — прежний путь: рисованные стебли и `bowSvg`.
- Материалы упаковок прежние: `kraft` Крафт, `white` Белый матовый, `powder` Пудровый фетр, `graphite` Графит; каталог, цены (`js/shop.js`) и текст заказа не меняются. От Vverx — только форма (листы уголком наружу, мягкие складки, нахлёст, бумага поднимается вокруг шапки). Крафт и фетр — плотные и матовые, без полупрозрачности.
- Размеры упаковки: `s`, `m`, `l`, `xl` × виды `side` (спереди, камера на 40° сверху), `top` (строго сверху). Сбоку — без банта, стебли под перевязкой на фото есть.
- Ассеты: `assets/wraps/v2/<wrap>_<size>_<view>.webp` (~768 px по большей стороне), `assets/ribbons/v2/<ribbon>.webp`. Сырые генерации — `assets/wraps/fal/` и `assets/ribbons/fal/`, в `.gitignore`. Выбранная упаковка догружает ≤ ~0.4 МБ (2 вида размера + соседний размер).
- Деньги fal — только после «да» пользователя с названной ценой и числом снимков. Ключ `FAL_KEY` из `.env.local`, нигде не печатается.
- Головки держат размер по сантиметрам (`domeHeadSize`); подгоняется фото упаковки. Ширина нарисованного входа = `радиус края × WRAP_MARGIN`; на границе размеров меняется только картинка, ширина входа непрерывна.
- Маленький букет: ширина входа не меньше `0.7 ×` расчётной для `s`; ниже — бумага этого размера, купол опускается в неё.
- Купол: `DOME_CAP` 62 → 80, `DOME_FILL` 1 → 0.78; `DOME_TILT_MAX` и `PHYS_TILT_MAX` 75 → 88; `PHYS_PEN` .15 → .3.
- Видимость: сверху каждая головка цветка ≥ 35% (`SEEN_TOP`, одно число для любого букета); сбоку правила нет; бумаги между головками сверху внутри шапки ≤ 2%; зелень — каждая веточка ≥ 30% в обоих видах, в «бумагу между головками» не входит.
- Слои сбоку: тень на столе → задняя часть (фото целиком) → тень во входе → головки цветов по глубине → передний край (фото, обрезанное по нижней половине эллипса входа и ниже) → зелень → бант → подарки. Сверху: фото → тень → зелень → головки.
- Новые верхнеуровневые имена: префиксы `WRAP3D_`/`wrap3d…`, `WRAP_VIEWS`, `RIBBON_VIEWS` (`tests/scripts.test.js`). Неизменяемость, детерминизм — как на этапах 1–2.

## Review Focus

1. **Палец тащит крайний бутон, радиус края купола скачет у границы размеров** — бумага не мигает между двумя картинками: пока идёт перетаскивание, размер упаковки не переключается (переключение после отпускания). Тест в Task 6.
2. **Букет только из зелени или из одного цветка** — у купола нет цветов для радиуса края; упаковка встаёт в минимальном размере, без `NaN` в `transform`/`viewBox`. Тест в Task 6.
3. **Переключение упаковки на «Без упаковки» и обратно, смена ленты** — слои фото исчезают и возвращаются без остатков; при `none` разметка не содержит `assets/wraps/v2/`. Тест в Task 7.
4. **«Показать вживую» с фото упаковки** — PNG снимка остаётся меньше 2 МБ (лимит сервера `api/realistic.js`). Проверка в Task 8.
5. **Ссылка, собранная до этапа 3** (v2, стебли с наклоном до 75°) — открывается, купол успокаивается под новые константы, состав и сумма прежние. Тест в Task 1.

---

### Task 1: Плотный высокий купол

**Files:**
- Modify: `js/dome.js` (`DOME_CAP`, `DOME_FILL`, `DOME_TILT_MAX`), `js/physics.js` (`PHYS_PEN`, `PHYS_TILT_MAX`), `js/scene3d.js` (`SEEN_*`, `seenEnough`, `START_TILT`, `FILLER_TILT`)
- Test: `tests/dome.test.js`, `tests/physics.test.js`, `tests/scene3d.test.js`

**Interfaces:**
- Produces: те же функции `dome.js`/`physics.js`/`createScene3d`; новые значения констант из Global Constraints. `START_TILT` = 80, `FILLER_TILT` = `min(DOME_TILT_MAX, 84)`.

- [ ] **Step 1: Переписать тесты видимости и плотности в `tests/scene3d.test.js`**: для всех 9 `SHOP.presets` и для 51 стебля (`rose_red` ×15, `rose_white` ×15, `hydrangea_blue` ×6, `rose_spray` ×10, `peony_pink` ×5) после `arrange`:
  - `top: every flower head is at least 35% seen` — `camVisibleShares` по `top` ≥ 0.35 для каждой головки цветка;
  - `open paper between heads from above stays at most 2%` — `openShare(...) <= 0.02`;
  - `greenery sprigs are at least 30% seen in both views`;
  - `the dome is a tall cap` — max наклон цветка ≥ 70° для букетов ≥ 9 цветов.
  Тесты «сбоку ≥ 50% на передней половине» и «≥ 60/50% сверху» удалить. В `tests/dome.test.js`: `domeRadius` для тех же размеров меньше прежнего (ожидание через формулу с `DOME_CAP = 80`, `DOME_FILL = .78`).
- [ ] **Step 2: Тест старой ссылки** `a v2 link with stems leaning up to 75° opens and settles` — `fromLegacy` + `settle` на состоянии из `decodeBouquet` строки v2 (собрать в тесте `encodeBouquet` с наклонами 60–75°): состав по видам тот же, все `tilt ≤ 88`, без `NaN`.
- [ ] **Step 3: Запустить** `npm test` — новые тесты красные.
- [ ] **Step 4: Поменять константы** (Global Constraints) и `seenEnough`: только вид сверху, порог `SEEN_TOP = .35`; `PULLS` оставить. Если `openShare ≤ 2%` не выходит на каком-то пресете — сначала подбирать `DOME_FILL` в 0.72–0.85 и `PHYS_GATHER_PULL`, потом остальное.
- [ ] **Step 5: Запустить** `npm test` — всё зелёное, включая время раскладки 51 стебля (< 100 мс).
- [ ] **Step 6: Коммит** `feat: a dense, tall 3D dome — heads overlap, a flower shows at least a third from above`

### Task 2: Замер фото упаковки

**Files:**
- Create: `tools/wrap-measure.js`
- Test: `tests/wrap-measure.test.js`

**Interfaces:**
- Produces (CommonJS, как `tools/flower-measure.js`):
  - `alphaBox(alpha: Uint8Array, w: number, h: number, cut = 16) → {x, y, w, h}` — рамка непрозрачного, в пикселях; бросает `Error` с текстом `empty alpha`, если непрозрачного нет.
  - `alphaOutline(alpha, w, h, points = 20, cut = 16) → [[x, y], …]` — выпуклая оболочка непрозрачного, прорежённая до `points` вершин по часовой, в долях картинки (0..1).
  - `toShares(px: {x, y, …}, w, h)` — пиксели → доли картинки.

- [ ] **Step 1: Тесты**: прямоугольник 10×20 в 100×100 → `alphaBox` `{x:…, y:…, w:10, h:20}`; круг → `alphaOutline` 20 вершин, все на расстоянии радиуса ±3% от центра, по часовой; пустая альфа → `throws /empty alpha/`; полупрозрачная дымка ниже `cut` не попадает в рамку.
- [ ] **Step 2: Запустить** `node --test tests/wrap-measure.test.js` — FAIL.
- [ ] **Step 3: Реализовать** (оболочка — монотонная цепь Эндрю по крайним точкам строк, прореживание — равномерно по периметру).
- [ ] **Step 4: Запустить** — PASS.
- [ ] **Step 5: Коммит** `feat: measure a wrap photo — its box and outline from the alpha channel`

### Task 3: Генератор фото упаковок и бантов

**Files:**
- Create: `tools/gen-wraps-fal.mjs`, `tools/wrap-prompts.js`
- Modify: `.gitignore` (+ `assets/wraps/fal/`, `assets/ribbons/fal/`)
- Test: `tests/wrap-prompts.test.js`

**Interfaces:**
- Produces: `wrap-prompts.js` (CommonJS): `WRAP_MATERIALS` (по ключам `library.wraps` без `none`), `WRAP_SIZES = { s: 9, m: 21, l: 35, xl: 51 }` (на сколько цветов рассчитан размер), `wrapPrompt(wrap, size, view) → string`, `ribbonPrompt(ribbon) → string`.
- CLI: `node --env-file=.env.local tools/gen-wraps-fal.mjs wraps OUT [--variants=2] wrap:size:view …` и `… ribbons OUT [--variants=2] ribbon …`; пишет `OUT/<wrap>_<size>_<view>_v<n>.png`, `OUT/<ribbon>_v<n>.png`. Очередь, опрос и скачивание — как в `tools/gen-flowers-fal.mjs` (повтор только GET, по 4 задачи за раз).

- [ ] **Step 1: Тесты промптов**: `wrapPrompt('kraft','m','side')` содержит `kraft`, `empty`, `no flowers`, `40 degrees`, `transparent background` и не содержит `translucent`/`see-through`/`bow`; `wrapPrompt('white','xl','top')` содержит `directly above` и `translucent`; размеры различаются числом цветов в тексте; `ribbonPrompt('jute')` — `jute twine`, матовая, без `satin`; неизвестный ключ → `throws`.
- [ ] **Step 2: Запустить** — FAIL.
- [ ] **Step 3: Реализовать** `wrap-prompts.js` (текст — по промпту черновика из спеки; материал: крафт — плотная коричневая крафт-бумага, белый матовый — мягкая тонкая матовая белая, пудровый фетр — плотный мягкий пудровый фетр, графит — матовая графитовая) и `gen-wraps-fal.mjs`.
- [ ] **Step 4: Запустить** `npm test` — PASS.
- [ ] **Step 5: Коммит** `feat: prompts and a fal generator for wrap and ribbon photos`

### Task 4: Ассеты: генерация, выбор, разметка (с пользователем)

**Files:**
- Create: `tools/wrap-calibrate.html`, `assets/wraps/fal/picks.txt`, `assets/wraps/fal/calib.json`, `assets/ribbons/fal/picks.txt`, `assets/ribbons/fal/calib.json` (последние четыре — не в git, как вся `fal/`)

**Interfaces:**
- Produces: `picks.txt` — строки `kraft_m_side=kraft_m_side_v2.png`, `satin=satin_v1.png`; `calib.json` — `{ "kraft_m_side": {"open": {"cx", "cy", "rx", "ry"}, "tie": {"x", "y"}}, "kraft_m_top": {"open": {"cx", "cy", "r"}}, "satin": {"knot": {"x", "y"}} }`, всё в долях исходной картинки.

- [ ] **Step 1: Цена**: 4 упаковки × 4 размера × 2 вида × 2 варианта = 64 снимка + 4 ленты × 2 = 8; назвать пользователю число и цену по прайсу fal на Seedream 5.5, ждать «да».
- [ ] **Step 2: Пробный размер**: сгенерировать один набор (`powder` × 4 размера × 2 вида), показать пользователю листом рядом (страница в `docs/mockups/`), поправить промпт, если размеры не читаются или в упаковке что-то есть.
- [ ] **Step 3: Остальное**: сгенерировать оставшиеся упаковки и ленты; лист-обзор всех вариантов; пользователь выбирает → `picks.txt`.
- [ ] **Step 4: Калибровщик** `tools/wrap-calibrate.html` (из черновика `wrap-photo.html`): список выбранных фото, на каждом перетаскиваемый эллипс/круг входа и точка перевязки/узла, проверочный купол из роз внутри, кнопка «скопировать JSON». Разметить все 32 + 4, сохранить `calib.json`.
- [ ] **Step 5: Проверка**: в `calib.json` 36 записей, у всех `side` есть `open` и `tie`, у `top` — `open.r`, у лент — `knot`.

### Task 5: Подготовка ассетов в библиотеку

**Files:**
- Create: `tools/prep-wraps.mjs`
- Modify: `js/library.js` (блоки `WRAP_VIEWS:begin/end`, `RIBBON_VIEWS:begin/end`; поле `views` у каждой упаковки, кроме `none`, и у каждой ленты), `package.json` (`"prep:wraps": "node tools/prep-wraps.mjs"`)
- Test: `tests/library.test.js`

**Interfaces:**
- Consumes: Task 2 `alphaBox`, `alphaOutline`, `toShares`; Task 4 `picks.txt`, `calib.json`.
- Produces: в `library.js`
  ```js
  WRAP_VIEWS.kraft = { sizes: [ { key: 's', flowers: 9,
      side: { src, w, h, open: {cx, cy, rx, ry}, tie: {x, y}, outline: [[x, y], …] },
      top:  { src, w, h, open: {cx, cy, r}, outline: [[x, y], …] } }, … ] }   // доли картинки после обрезки, w/h — пропорции
  RIBBON_VIEWS.satin = { src, w, h, knot: {x, y}, width }                     // width — доля ширины фото, занятая бантом
  ```
  `library.wraps.kraft.views = WRAP_VIEWS.kraft`, `library.ribbons.satin.views = RIBBON_VIEWS.satin`.

- [ ] **Step 1: Тесты** в `tests/library.test.js`: у каждой упаковки, кроме `none`, `views.sizes` из 4 размеров `s,m,l,xl` по возрастанию `flowers`; у каждого вида файл существует, `open` в (0, 1), `outline` ≥ 12 точек; у каждой ленты `views.knot` в (0, 1); сумма размеров файлов одной упаковки (все её размеры и виды) ≤ 1.2 МБ.
- [ ] **Step 2: Запустить** — FAIL.
- [ ] **Step 3: Реализовать** `prep-wraps.mjs` по образцу `prep-flowers.mjs`: обрезка прозрачных полей (`alphaBox` + отступ 2%), WebP `{quality: 80, alphaQuality: 90, effort: 6}` до 768 px по большей стороне, пересчёт `open`/`tie`/`knot` из исходных долей в доли обрезанной картинки, `outline` по обрезанной; переписывание обоих блоков между маркерами. Запустить `npm run prep:wraps`.
- [ ] **Step 4: Запустить** `npm test` — PASS; обычный режим не читает `views` у упаковок (тест из Task 7 подтвердит).
- [ ] **Step 5: Коммит** `feat: wrap and ribbon photos in the library — cropped webp, opening, tie and outline`

### Task 6: Где лежит упаковка (`js/wrap3d.js`)

**Files:**
- Create: `js/wrap3d.js`; Modify: `index.html` (подключить после `js/camera.js`)
- Test: `tests/wrap3d.test.js`

**Interfaces:**
- Consumes: Task 5 формат `WRAP_VIEWS`/`RIBBON_VIEWS`.
- Produces (чистые функции, классический скрипт + `module.exports`):
  - `WRAP3D_MARGIN = 1.08` — ширина входа к радиусу края шапки (из черновика: 1/0.9 ≈ 1.1, уточнить глазами); `WRAP3D_FLOOR = .7`.
  - `wrap3dRim(heads: [{x, y, r}], view) → {cx, cy, r} | null` — центр и радиус края шапки на экране (сбоку — по передне-заднему эллипсу крайних головок, сверху — окружность), `null`, если цветов нет.
  - `wrap3dPick(views, rimR: number, keep: string | null) → string` — ключ размера: ближайший по `flowers`-радиусу (`domeRadius` расчётного числа роз × край); при `keep` (идёт перетаскивание) возвращает `keep`.
  - `wrap3dPlace(views, sizeKey, view, rim: {cx, cy, r} | null) → { href, x, y, width, height, lip: string | null, tie: {x, y} | null, outline: [[x, y], …], box: {x, y, width, height}, sink: number }` — всё в координатах сцены; `lip` — путь `d` клипа переднего края (только `side`); `sink` — на сколько единиц купол опускается при нижнем пределе (0 обычно); `rim = null` → минимальный размер `s` по центру `CAM_BIND`/`CAM_TOP`.
  - `wrap3dBow(ribbonViews, tie, scale) → {href, x, y, width, height}`.

- [ ] **Step 1: Тесты**:
  - `pick: the size grows with the dome, each step chosen for its flower count` — для куполов 9/21/35/51 роз — `s/m/l/xl`;
  - `place: the drawn opening is rim × WRAP3D_MARGIN wide, centred on the rim` (сбоку и сверху);
  - `place: at a size step the opening width is continuous` — радиус чуть меньше и чуть больше границы: разные `href`, ширина входа отличается < 1%;
  - `place: a tiny bouquet keeps the paper at least WRAP3D_FLOOR of s and sinks the dome` — 1 роза: ширина входа = 0.7 × расчётной `s`, `sink > 0`, передний край шапки не ниже низа эллипса входа;
  - `place: no flowers (only greenery) → size s, finite numbers` (Review Focus 2);
  - `pick: while dragging the size is kept` — `keep: 'm'` при радиусе размера `l` → `'m'` (Review Focus 1);
  - `place: the lip clip is the shell below the front half of the opening` — точка под центром эллипса внутри клипа, точка над ним — нет;
  - `place: outline and box are in scene units around the paper` — рамка содержит все точки `outline`.
- [ ] **Step 2: Запустить** — FAIL.
- [ ] **Step 3: Реализовать.** Масштаб фото = `rim.r × WRAP3D_MARGIN / (open.rx × width)`; клип — как в черновике (`M0 cy L cx-rx cy A rx ry 0 0 0 cx+rx cy L W cy L W H L0 H Z`), в координатах сцены.
- [ ] **Step 4: Запустить** `npm test` — PASS, включая `tests/scripts.test.js`.
- [ ] **Step 5: Коммит** `feat: where the wrap photo lies — size by the dome, opening on its rim, a floor for tiny bouquets`

### Task 7: Упаковка из фото на сцене

**Files:**
- Modify: `js/scene3d.js` (`render`, `headBoxes`, `extents` кладут `state.wrapPhoto`; учёт `sink`), `js/scene.js` (`sideScene`, `topScene`, `bouquetOutline`: путь для `state.wrapPhoto`), `js/app.js` (`SHAPES` + `rect.wrap-box`; передать признак перетаскивания в `render` для `keep`), `css/app.css` (класс `.wrap-out` — затухание 200 мс)
- Test: `tests/scene3d.test.js`

**Interfaces:**
- Consumes: Task 6 `wrap3dRim`, `wrap3dPick`, `wrap3dPlace`, `wrap3dBow`.
- Produces: `createScene3d(...).render(state, selected, {dragging?: boolean})`; `state.wrapPhoto = { side: place, top: place, bow, sizeKey }` внутри рендера (в сохранённое состояние и ссылку не попадает). В разметке: `<image class="wrap-back">`, `<image class="wrap-lip" clip-path=…>`, `<image class="wrap-bow">`, `<rect class="wrap-box" fill="none">`. Смена `sizeKey` между кадрами — прежняя картинка ещё один кадр с классом `wrap-out`.

- [ ] **Step 1: Тесты** (разметка `render` для пресета «Нежный», `wrap: 'white'`, `ribbon: 'sage'`):
  - `side: layers go back paper → flowers → lip → greenery → bow` — индексы в строке: `wrap-back` < первая головка цветка < `wrap-lip` < первая зелень < `wrap-bow`;
  - `top: paper → greenery → flowers, no lip, no bow`;
  - `wrap none in 3D draws the old stems and bow, no wrap photos` и `the flat stage never draws wrap photos` — нет `assets/wraps/v2/` (Review Focus 3);
  - `changing the ribbon swaps only the bow photo`;
  - `gifts stand by the paper` — `bouquetOutline` для фото: `bind` = `tie`, `halfTop` = половина ширины входа, `top` = min(верх головок, верх `outline`);
  - `the frame box covers the paper` — `<rect class="wrap-box">` совпадает с `box` из `wrap3dPlace`;
  - `the cap rises above the back paper edge from the side` — верх самой высокой головки выше верха эллипса входа (спека).
- [ ] **Step 2: Запустить** — FAIL.
- [ ] **Step 3: Реализовать**: в `scene3d.render` — `wrap3dRim` по экранным головкам цветов, `wrap3dPick` (с `keep` = последний `sizeKey`, если `dragging`), `wrap3dPlace` для обоих видов, `sink` — сдвиг всех экранных позиций вниз; в `scene.js` для `state.wrapPhoto` — слои по порядку из Global Constraints, стебли модели и `wrapBackSvg/wrapFrontSvg/bowSvg` не рисуются, `fillerFirst` в этом пути заменяется на «цветы, потом зелень»; `bouquetOutline` из `outline`/`tie`; `app.js` — `rect.wrap-box` в `SHAPES`, `dragging` в `render`, после кадра — заранее загрузить (`new Image()`) оба вида соседнего размера выбранной упаковки (спека: выбранная бумага догружает ≤ ~0.4 МБ).
- [ ] **Step 4: Запустить** `npm test` — PASS (весь набор, включая старые тесты обычного режима).
- [ ] **Step 5: Коммит** `feat: the 3D stage wraps the bouquet in photo paper — back sheets, flowers, front edge, a photo bow`

### Task 8: Проверка глазами и снимок

**Files:**
- Modify: по найденному; `README.md` не трогаем (этап 4)

- [ ] **Step 1:** dev-сервер (`.claude/launch.json`, `?engine=3d&splash=0`): 9 композиций × 4 упаковки × оба вида; 1, 7, 15, 51 стебель (кнопкой «+»); перетаскивание крайнего бутона у границы размеров — бумага не мигает; «Без упаковки» туда-обратно; смена ленты. Консоль чистая, 0 битых картинок, `NaN` нет.
- [ ] **Step 2:** ширина 375 px и тёмная тема.
- [ ] **Step 3:** «Показать вживую»: размер PNG в запросе < 2 МБ (Review Focus 4).
- [ ] **Step 4:** скриншоты «до/после» и рядом фото Vverx — показать пользователю.
- [ ] **Step 5:** `npm test` — всё зелёное; коммит правок `fix: …` по найденному.
