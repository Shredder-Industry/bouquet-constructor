# WebGL-букет, этап 1 (движок и цветы) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** за флагом `?engine=webgl` конструктор рисует букет настоящим 3D (three.js): модели fal всех 16 видов цветов
в трёх уровнях качества, 3D-бумага и бант одного вида, купол не круче 68°, вращение фоном, перетаскивание цветка,
«Сбоку»/«Сверху», качество подстраивается под телефон; заказы, ссылки и «Показать вживую» работают.

**Architecture:** раскладка остаётся в `js/scene3d.js` (классические скрипты, тесты в Node), получает параметр
`tiltMax`. Новая чистая математика (бумага, касание → направление стебля, выбор качества) — классическими скриптами
с тестами. Отрисовка — ES-модули `js/stage3d/*` на three.js из `vendor/three/`; `js/app.js` в режиме webgl
вместо SVG передаёт состояние холсту и получает от него касания.

**Tech Stack:** vanilla JS без сборщика, three.js r170 (вендорено), node:test, fal Hunyuan3D v3, sharp, meshoptimizer.

**Spec:** `docs/superpowers/specs/2026-12-02-bouquet-webgl-design.md`. Образец кода — `docs/mockups/realism-trial/`
(ветка `spike/realism-trial`): `wrap.js`, `heads-mesh.js`, `main.js`.

## Global Constraints

- Ветка: `feat/bouquet-webgl-stage1` от `spike/realism-trial` (там инструменты и проба).
- Старые режимы (плоский по умолчанию и `?engine=3d`) не меняют поведение: все существующие тесты зелёные.
- Купол webgl: внешний цветок не круче **68°**; зелень может отклоняться ещё на 6° (`PHYS_FILLER_RIM`).
- Уже собранный букет (сохранение, ссылка) не пересобирается: при наклоне больше 68° все наклоны один раз
  пропорционально сжимаются, `tilt × 68 / max`.
- Касание цветка — двигать его, касание фона — вращать букет.
- Уровни качества: высокий ~20 тыс. треуг./модель, текстура 1024, чёткость до 2×, тени 2048 мягкие; средний
  ~10 тыс., 768, 1.5×, 1024; низкий ~4 тыс., 512, 1×, 512. Старт со среднего или с сохранённого уровня.
- Вес: среднего уровня всех видов букета + фактуры ≤ **8 МБ**; three.js считается отдельно.
- Плавность: ≥ **45 кадров/с** при вращении любого допустимого букета (до 51 стебля) на выбранном уровне.
- Генерация fal платная (~$0.53 за модель): перед запуском — цена и согласие пользователя. Исходники моделей
  не в git (`assets/flowers/mesh-src/`), ключ только в `.env.local`.
- Новые классические скрипты подключаются в `index.html` и не конфликтуют именами (`tests/scripts.test.js`):
  префикс имени файла у всех верхнеуровневых имён.

## Review Focus

1. Ссылка v2 из `?engine=3d` с наклонами до 88° открыта в webgl — букет тот же по составу и соседству, только
   круче, без пересборки. Тест — задача 1.
2. Ссылка v1 (плоская, `{x, y}`) открыта в webgl — цветы не в начале координат, купол ≤ 68°. Тест — задача 1.
3. Палец ушёл за край букета во время перетаскивания (луч мимо сферы купола) — бутон остаётся у ближайшего края,
   не прыгает в центр и не пропадает. Тест — задача 3.
4. Цветок на задней стороне купола, видимый сквозь просвет: тянется по задней стороне, не перескакивает вперёд.
   Тест — задача 3.
5. Модель вида не загрузилась (сеть) — остальной букет виден, загрузка повторяется до 3 раз, при неудаче
   сообщение в консоли, сцена не пустая. Проверка — задача 7, шаг проверки в браузере с заблокированным файлом.

---

### Task 1: Купол-68 как параметр раскладки

**Files:**
- Modify: `js/dome.js` (`domeRadius`), `js/physics.js` (`physSolve`), `js/scene3d.js` (`createScene3d`)
- Test: `tests/dome.test.js`, `tests/physics.test.js`, `tests/scene3d.test.js`

**Interfaces:**
- Produces:
  - `domeRadius(sizes: number[], cap = DOME_CAP): number`
  - `physSolve(bodies, opts)` — новое `opts.tiltMax` (градусы, по умолчанию `PHYS_TILT_MAX` = 88): предел для
    цветов; зелень — `tiltMax + PHYS_FILLER_RIM`.
  - `createScene3d(catalog, opts = {})`, `opts.tiltMax` (по умолчанию 88 — старое поведение). При `tiltMax`
    меньше 88: `START_TILT` и `FILLER_TILT` масштабируются в `tiltMax / 88`, `keptInPlan`, `insert` и физика
    берут `tiltMax`, радиус — `domeRadius(sizes, DOME_CAP * tiltMax / 88)`.
  - `scene.steepen(stems): stems` — если наибольший наклон цветов больше `tiltMax`, все наклоны (и зелени тоже)
    умножаются на `tiltMax / max`, округление как у остальных (`round1`); иначе тот же массив.
  - `scene.dragTo(stems, id, az, tilt): stems` — как `drag`, но сразу в градусах: бутон `manual`, наклон
    ограничен `tiltMax`, соседи расступаются (`settle(list, id)`).
  - `scene.fromLegacy(stems)` при `tiltMax < 88` после перевода возвращает `steepen(...)`.

- [ ] **Step 1: Write failing tests** (`tests/scene3d.test.js`, сцена `createScene3d({...catalog, library: LIBRARY}, {tiltMax: 68})`)
  - `'tiltMax 68: every preset arranges with no flower leaning past 68°'` — для каждого `catalog.presets`:
    `max(tilt of flowers) <= 68`, зелень `<= 74`.
  - `'tiltMax 68: 51 stems — from above every flower head is at least 35% seen'` — как существующий тест на 51
    стебель, `assertVisibility(list, { top: .35 })`.
  - `'steepen keeps order and neighbours, only scales the lean'` — стебли с наклонами `[0, 40, 88]` и зеленью 88:
    результат `[0, 30.9, 68]`, зелень `68`, `az`, `id`, `manual` прежние; букет с max 60 возвращается тем же
    объектом (`assert.equal`).
  - `'a v2 link from ?engine=3d opens steeper, not re-arranged'` — `fromLegacy` на стеблях с `az/tilt` (max 88)
    даёт ровно `steepen` от них (`deepEqual`).
  - `'a v1 flat link opens in the 68° dome'` — стебли `{x, y}` без `az/tilt`: у всех есть конечные `az/tilt`,
    цветы `<= 68`.
  - `'dragTo puts the bud where asked, capped at 68°, neighbours make room'` — `dragTo(list, id, 120, 80)`:
    у бутона `az 120`, `tilt 68`, `manual true`; ни одна пара головок не перекрыта больше `PHYS_PEN`.
  - `'without opts the scene is as before'` — `createScene3d(catalog)` и тот же `arrange(stems(25), 3)` дают
    те же `az/tilt`, что сейчас (зафиксировать снимком до изменений).
  - `tests/dome.test.js`: `domeRadius(sizes, 60) > domeRadius(sizes)` для одних и тех же размеров.
  - `tests/physics.test.js`: `physSolve` с `tiltMax: 60` — ни одно тело-цветок не наклонено больше 60°.
- [ ] **Step 2: Run** `npm test` — новые тесты FAIL (нет `opts`, `steepen`, `dragTo`).
- [ ] **Step 3: Implement** параметры и методы по Interfaces. Константы `js/dome.js` и `js/physics.js` не меняются.
  Если тест видимости на 51 стебель не проходит при 68°, допустимая подстройка — меньшая сила стягивания
  (`PULLS`) для `tiltMax < 88`; порог `SEEN_TOP` не снижать.
- [ ] **Step 4: Run** `npm test` — все PASS, включая старые тесты (старые режимы не тронуты).
- [ ] **Step 5: Commit** `feat: the dome's steepest lean is a layout option (68° for the WebGL stage)`.

### Task 2: Геометрия бумаги, стеблей и банта (чистые функции)

**Files:**
- Create: `js/wrap-geom.js` (классический скрипт, без three.js; подключить в `index.html` после `js/dome.js`)
- Test: `tests/wrap-geom.test.js`

Перенос из `docs/mockups/realism-trial/wrap.js` без THREE: вершины — `Float32Array`, индексы — `Uint32Array`.
Константы — как в пробе (`TIE_Y -.85`, `TIE_R .085`, `PAPER_BOTTOM -.93`, `STEM_BOTTOM -1.6`, `FLARE .75`,
`HEAD_CLEAR 1.05`, `backTop .72`, `frontEnd .14`, слои 6 + 3 листа), всё в долях радиуса купола `R`.
Передняя сторона — `+Z` (az 90°).

**Interfaces:**
- Consumes: стебли раскладки `{head: {x,y,z}, dir: {x,y,z}, size, filler}` (собирает задача 7 из
  `domeHead`/`domeDir`/`domeHeadSize`).
- Produces:
  - `wrapGeomPaper(heads, R): Array<{positions: Float32Array, uvs: Float32Array, indices: Uint32Array}>`
  - `wrapGeomStems(heads, R): Array<{from: {x,y,z}, to: {x,y,z}, width: number}>` (по 2 отрезка на стебель)
  - `wrapGeomBow(R): Array<{positions: Float32Array, indices: Uint32Array}>` (лента, 2 петли, 2 хвоста, узел)
  - `WRAP_GEOM = { TIE_Y, STEM_BOTTOM }` (доли `R`)

- [ ] **Step 1: Write failing tests**
  - `'every flower head is inside the paper cone'` — для раскладки 25 стеблей (`createScene3d(..., {tiltMax: 68})`):
    для каждой головки-цветка ниже края радиус бумаги на её высоте ≥ `hypot(x, z) + size / 2`.
  - `'the edge is high at the back and low at the front'` — наибольший `y` вершин бумаги с `z < 0` больше, чем с
    `z > 0`, не меньше чем на `.4 R`.
  - `'paper, stems and bow have no NaN and valid indices'` — все координаты конечны, индексы < числа вершин.
  - `'stems meet at the tie'` — у каждого стебля конец первого отрезка на высоте `TIE_Y * R` ± 1.
- [ ] **Step 2: Run** `node --test tests/wrap-geom.test.js` — FAIL.
- [ ] **Step 3: Implement** по Interfaces.
- [ ] **Step 4: Run** `npm test` — PASS (в т. ч. `tests/scripts.test.js`).
- [ ] **Step 5: Commit** `feat: paper, stem and bow geometry for the WebGL stage`.

### Task 3: Касание → направление стебля

**Files:**
- Create: `js/pick.js` (классический; подключить после `js/camera.js`)
- Test: `tests/pick.test.js`

**Interfaces:**
- Produces: `pickDomeAngles(origin: {x,y,z}, dir: {x,y,z}, radius: number, far: boolean, tiltMax: number): {az, tilt}`
  — пересечение луча (единичный `dir`) со сферой радиуса `radius` с центром в перевязке (начало координат);
  `far` — брать дальнее пересечение (бутон на задней стороне). Луч мимо сферы — ближайшая к лучу точка сферы.
  Наклон ограничен `tiltMax`. `az`, `tilt` — как в `domeAngles` (`js/dome.js`).

- [ ] **Step 1: Write failing tests**
  - `'a ray straight down at the crown gives tilt 0'` — origin `(0, 10R, 0)`, dir `(0,-1,0)` → `tilt 0`.
  - `'a ray from the front hits the front side, az 90'` — origin `(0, 0, 10R)`, dir `(0,0,-1)`, `far false` →
    `az 90`, `tilt` = `tiltMax` (луч на экваторе, ограничен).
  - `'far picks the back side'` — тот же луч, `far true` → `az 270`.
  - `'a ray that misses the sphere gives its nearest rim point, not the origin'` — origin `(3R, 0.5R, 10R)`,
    dir `(0,0,-1)` → `az` около 0 (±15°), конечные числа.
- [ ] **Step 2: Run** `node --test tests/pick.test.js` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Commit** `feat: a touch ray turned into a stem direction on the dome`.

### Task 4: Выбор уровня качества

**Files:**
- Create: `js/quality.js` (классический; подключить в `index.html`)
- Test: `tests/quality.test.js`

**Interfaces:**
- Produces:
  - `QUALITY_LEVELS = ['low', 'mid', 'high']`, `QUALITY = { low: {pixelRatio: 1, shadowMap: 512, tex: 512, tris: 4000},
    mid: {1.5, 1024, 768, 10000}, high: {2, 2048, 1024, 20000} }`
  - `qualityStart(saved: string|null): 'low'|'mid'|'high'` — сохранённый, если он из списка, иначе `'mid'`.
  - `qualityStep(st, fps: number, now: number): st` — `st = {level, since, upWindows, downgraded}`. Окна по 2 с:
    `fps >= 58` два окна подряд → уровень выше (если не было понижения в этой сессии); `fps < 45` в окне → ниже;
    после смены уровня следующие 5 с не меняется. Возвращает новый объект, исходный не меняет.

- [ ] **Step 1: Write failing tests**
  - `'starts mid, or at the level saved on this device'` — `qualityStart(null)` → `'mid'`, `('high')` → `'high'`,
    `('ultra')` → `'mid'`.
  - `'two smooth windows step up, one slow window steps down'` — mid: 60, 60 → high; mid: 40 → low.
  - `'no change within 5 s of the last one'` — после перехода на high окно с 30 кадрами через 3 с — high, через 6 с — mid.
  - `'once stepped down, it never climbs back in the same session'` — mid → low → много окон 60 → low.
  - `'never above high or below low'`.
- [ ] **Step 2: Run** `node --test tests/quality.test.js` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Commit** `feat: quality level picked by the frame rate the phone holds`.

### Task 5: Модели всех видов цветов в трёх уровнях

**Files:**
- Modify: `tools/gen-flowers-3d.mjs` (только Hunyuan, вывод в `OUT_DIR/<kind>.glb`), `.gitignore`
  (`assets/flowers/mesh-src/`; правило `mesh-trial` оставить)
- Create: `tools/build-flower-meshes.mjs`, `docs/mockups/mesh-check.html` (+ `docs/mockups/mesh-check.js`)
- Output: `assets/flowers/mesh/<kind>-{high,mid,low}.glb` для всех ключей `LIBRARY.flowers` (16 × 3)

**Interfaces:**
- Produces: файлы `assets/flowers/mesh/<kind>-<level>.glb`; уровни совпадают с `QUALITY` задачи 4 (`tex`, `tris`).
- `node tools/build-flower-meshes.mjs` — для каждого вида: нет `assets/flowers/mesh-src/<kind>.glb` → печатает
  список недостающих и выходит (генерация отдельной командой); есть → три вызова `compress-glb` с
  `--match assets/flowers/fal/<kind>_q34.png`. Печатает таблицу: вид, вес каждого уровня, треугольники.

- [ ] **Step 1:** Скопировать 6 готовых исходников из пробы: `assets/flowers/mesh-trial/<kind>_hunyuan.glb` →
  `assets/flowers/mesh-src/<kind>.glb` (rose_red, peony_pink, hydrangea_blue, rose_spray, gypsophila, eucalyptus).
- [ ] **Step 2:** Показать пользователю: осталось 10 видов × $0.525 ≈ **$5.25**, повторы неудачных — сверху.
  Ждать согласия. Затем
  `node --env-file=.env.local tools/gen-flowers-3d.mjs assets/flowers/mesh-src rose_cream rose_powder rose_white peony_white tulip_yellow tulip_lilac sunflower daisy chrysanthemum lavender`.
- [ ] **Step 3:** `node tools/build-flower-meshes.mjs` — 48 файлов. Ожидание: `mid` каждого вида ≤ 0.4 МБ,
  сумма `mid` по 16 видам ≤ 8 МБ (если больше — текстура `mid` 640 и пересобрать).
- [ ] **Step 4:** `docs/mockups/mesh-check.html`: сетка всех видов, каждый вращается, переключатель уровня,
  рядом 3/4-фото. Открыть, сравнить каждый вид с фото. Неудачную форму (комок, обрезка не по бутону, лишние
  листья) — показать пользователю, с согласия перегенерировать (по $0.525).
- [ ] **Step 5: Commit** `assets: 3D flower models, three quality levels for all 16 kinds` (только `mesh/*.glb`,
  инструменты, страница проверки).

### Task 6: three.js в репозитории и загрузка модулей сцены

**Files:**
- Create: `vendor/three/` — `three.module.min.js`, `addons/loaders/GLTFLoader.js`, `addons/controls/OrbitControls.js`,
  `addons/environments/RoomEnvironment.js`, `addons/utils/BufferGeometryUtils.js` (r170), `vendor/three/LICENSE`
- Create: `js/stage3d/boot.js`
- Modify: `index.html` (importmap `three` → `./vendor/three/three.module.min.js`, `three/addons/` →
  `./vendor/three/addons/`; `<script type="module" src="js/stage3d/boot.js">` после классических скриптов)

**Interfaces:**
- Produces: `window.whenStage3d(): Promise<{createStage3d}>` — объявляется классическим кодом в начале `js/app.js`
  (задача 8) как ожидание события `stage3d-ready`; `boot.js` импортирует `./stage.js`, кладёт `createStage3d` в
  `window.stage3d` и шлёт `document.dispatchEvent(new Event('stage3d-ready'))`. Без `?engine=webgl` `boot.js`
  ничего не импортирует (`import()` по флагу), старые режимы не грузят three.js.

- [ ] **Step 1:** Скачивание: показать пользователю файлы, источник (npm `three@0.170.0`, `build/` и
  `examples/jsm/`) и размер (~0.7 МБ без сжатия), ждать согласия; затем скопировать файлы в `vendor/three/`.
- [ ] **Step 2:** `boot.js` и importmap. Проверка: сервер `static-node` из `.claude/launch.json` (порт 8000), страница без флага — в сети нет запросов к
  `vendor/three`; с `?engine=webgl` — `window.stage3d.createStage3d` — функция (консоль).
- [ ] **Step 3: Commit** `chore: three.js r170 in vendor/, loaded only for ?engine=webgl`.

### Task 7: Сцена `createStage3d`

**Files:**
- Create: `js/stage3d/stage.js` (API, камера, указатель), `js/stage3d/world.js` (рендерер, свет, пол, уровень
  качества), `js/stage3d/heads.js` (модели, `InstancedMesh`, попадание лучом), `js/stage3d/wrap.js`
  (меши из `wrapGeom*`), `docs/mockups/stage3d-check.html` (подключает `createStage3d` с готовым букетом)

**Interfaces:**
- Consumes: `wrapGeomPaper/Stems/Bow` (задача 2), `pickDomeAngles` (3), `QUALITY`, `qualityStart`, `qualityStep`
  (4), файлы моделей (5), `domeHead`, `domeDir`, `domeHeadSize`, `domeRadius` (`js/dome.js`, с `cap` из задачи 1).
- Produces: `createStage3d({canvas, kinds, tiltMax, onPick(id), onDrag(id, az, tilt), onDrop(id), onEmpty()})` →
  - `update(stems, selectedId)` — пересобрать головки, бумагу, стебли; перерисовать тени один раз
    (`shadowMap.needsUpdate`); выделенный цветок подсвечен (лёгкое осветление его экземпляра).
  - `setView('side'|'top')` — перелёт камеры за 600 мс (`prefers-reduced-motion` — сразу).
  - `snapshot(width): Promise<string>` — PNG base64 без префикса, белый фон, текущий ракурс.
  - `level(): 'low'|'mid'|'high'`.
- Поведение (из `docs/mockups/realism-trial/`): свет, тени один раз, чёткость/тени по `QUALITY[level]`, головки
  как `heads-mesh.js` (обрезка 42%, наклон 35°, +15%, зелень целиком), бумага пудровая `#EBC9C7`, лента шалфей
  `#8DA58F`. Камера: расстояние от `R` (как в пробе, `R × 8 × max(1, 1.05 / aspect)`), не меняется во время
  перетаскивания.
- Указатель: `pointerdown` — луч по головкам; попал → `OrbitControls.enabled = false`, `onPick(id)`, далее
  `pointermove` → `pickDomeAngles(..., far = головка смотрит от камеры)` → `onDrag`, `pointerup` → `onDrop`,
  controls снова включены; не попал → вращение OrbitControls, а короткое касание без движения (< 6 px) → `onEmpty`.
- Качество: каждые 2 с `qualityStep`; смена уровня — `localStorage['bouquet-quality']`, загрузка моделей нового
  уровня, затем замена (старый уровень виден до готовности нового).
- Загрузка модели: до 3 попыток; неудача — `console.error` с видом, остальные головки видны.

- [ ] **Step 1:** Реализовать модули. Проверка на `docs/mockups/stage3d-check.html` (букет «Нежный» из
  `catalog.presets`, `tiltMax 68`): букет виден, вращается фоном, цветок тянется и соседи расступаются
  (`onDrag` в странице вызывает `scene.dragTo` и `update`), ошибок в консоли нет.
- [ ] **Step 2:** Review Focus 5: в DevTools заблокировать `rose_red-mid.glb` — букет без роз виден,
  3 попытки и `console.error`.
- [ ] **Step 3: Commit** `feat: the WebGL stage — models, paper, bow, light, touch and quality`.

### Task 8: Конструктор за `?engine=webgl`

**Files:**
- Modify: `js/app.js`, `index.html` (`<canvas id="stage3d" hidden>` рядом с `#stage`), `js/realistic-ui.js`
  (опция `capture`), `css/app.css` (`.stage canvas#stage3d` на месте `svg#stage`, те же отступы, `touch-action: none`)
- Test: `tests/realistic.test.js` (опция `capture`)

**Interfaces:**
- Consumes: `createStage3d` (7), `scene.dragTo`, `scene.steepen`, `scene.fromLegacy` (1).
- `ENGINE_WEBGL = engine === 'webgl'`; `SCENE = createScene3d(catalog, {tiltMax: 68})`; `STORE_KEY` с `-webgl`;
  `inScene` — `fromLegacy`; ссылка на букет — `?engine=webgl#b=…` (ссылка v2).
- В режиме webgl: `#stage` скрыт, `#stage3d` показан; `renderStage` → `stage.update(state.stems, selected)`
  (до готовности сцены — ничего, после `stage3d-ready` — первый `update`); `onPick` → `selected`, `render()`;
  `onDrag` → `state.stems = SCENE.dragTo(...)`; `onDrop` → `putDown(id)` (без `swayStem` и кадра — этап 3);
  `onEmpty` → `selected = null`. Кнопки видов → `stage.setView`. Стрелки: ←/→ `az ∓ 6°` (Shift 18°), ↑/↓
  `tilt ∓ 6°` через `dragTo`, затем `holdFrameForNudge` как сейчас. Подарки на сцене не рисуются (этап 4),
  в составе и заказе остаются.
- `initRealisticPhoto({..., capture})`: по умолчанию `() => svgToPngBase64(stage)`; в webgl —
  `() => stage.snapshot(SNAPSHOT_WIDTH)`.

- [ ] **Step 1: Write failing test** `tests/realistic.test.js`: `'a capture function replaces the SVG snapshot'` —
  при переданном `capture` запрос `/api/realistic` уходит с его результатом в `image`, `svgToPngBase64` не вызван.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** `capture`. **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5:** Подключить сцену в `js/app.js` по Interfaces. Проверка в браузере `?engine=webgl`: каждый
  готовый букет; добавить/убрать цветок; перетащить; «Сбоку»/«Сверху»; стрелки; «Отменить»; ссылка на букет
  открывается в новой вкладке тем же букетом; ссылка из `?engine=3d` и ссылка v1 открываются (Review Focus 1–2);
  «Показать вживую» отправляет кадр с холста. Без флага и с `?engine=3d` — всё как раньше.
- [ ] **Step 6: Commit** `feat: the constructor on the WebGL stage behind ?engine=webgl`.

### Task 9: Замер на телефонах

**Files:** нет кода, если замер в норме; иначе — пороги в `js/quality.js` и числа `QUALITY`.

- [ ] **Step 1:** Временно показывать уровень и кадры/с в углу холста при `?engine=webgl&fps=1`
  (в `stage.js`, только с параметром).
- [ ] **Step 2:** iPhone пользователя: букет из 51 стебля и «Нежный» — уровень должен подняться до `high`, кадров ≥ 55.
- [ ] **Step 3:** Android среднего уровня (или Chrome с замедлением CPU ×4 и сетью «Fast 4G»): уровень `mid` или
  `low`, ≥ 45 кадров/с, вес первого открытия по `?engine=webgl` ≤ 8 МБ + three.js (вкладка Network).
- [ ] **Step 4:** Если не так — подстроить `QUALITY`/пороги, пересобрать модели (задача 5, шаг 3), повторить.
  `npm test` — PASS.
- [ ] **Step 5: Commit** `perf: quality levels tuned on an iPhone and a mid-range Android` (если были изменения).
