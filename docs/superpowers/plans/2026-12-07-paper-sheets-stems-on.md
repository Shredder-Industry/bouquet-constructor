# Бумага из листов и живые стебли по умолчанию — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `js/paper-sheets.js` и `js/stem-swirl.js` работают по умолчанию везде, где включена спираль; `=0` в адресе
выключает каждую часть; ручки стали константами; правила закреплены тестами.

**Architecture:** Оба файла остаются надстройками над спиральной раскладкой (`js/spiral-spike.js`): они подменяют
глобальные функции внутри `spiralSpikePatch()`. Меняется только условие включения. Ручки `num(...)` становятся
константами. Для тестов каждый файл выставляет на `root` маленький объект с нужными расчётами. Тесты гоняют готовые
букеты в node, как уже делает `tests/spiral-spike.test.js`.

**Tech Stack:** классические скрипты с глобалами, three.js на сцене, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-paper-sheets-stems-on-design.md`

## Global Constraints

- Работа в основной папке `/Users/shyngysaa/Projects/bouquet-constructor`, ветка `spike/paper-sheets-stems`.
- Коммиты на английском, Conventional Commits, без Co-Authored-By, автор:
  `git -c user.name="Akezhan Shyngys" -c user.email="shyngysaa@Akezhans-MacBook-Air.local" commit`.
- **Коммитов по ходу задач нет.** Один коммит в конце (задача 5), и только после свежих снимков, цифр и «да» владельца.
  Push, PR и merge не делать.
- Не останавливать дев-сервер на порту 8001. Без голого `git stash`.
- Значения из спецификации, которые нельзя менять:
  - бумага: зелень ×1.35, выход над бумагой 1.1 размера, потолок 0.45 R над цветами, наклон зелени 50°;
    крайние розы: наклон 28°, подъём 0.18, сдвиг наружу 0;
  - стебли: наклон 8° при 5 стеблях → 22° при 51 и больше, по логарифму; толщины ×3.4 (роза 1, пион 1.2,
    подсолнух 1.75, тюльпан 1.25, гербера 1.05, хризантема .85, гвоздика .75, ромашка .6, лаванда .45,
    гипсофила .6, эвкалипт .7); изгиб ≤ 3% длины; 3–5 шипов у розы; узлы эвкалипта каждые 0.16 R.
- Остальные нынешние значения ручек тоже становятся константами без изменений:
  - бумага: `in` 6, `out` 7, `inLift` .3, `outLift` .7, `inBase` −.1, `outBase` −.4, `flare` .7, `hug` 0,
    `upright` .12, `valleyRim` 1;
  - стебли: `swirlDeg` 70, `bundle` .9.
- Три теста, которые падают и сейчас, остаются как есть; новых падений быть не должно. Сейчас: 614 из 617.

## Review Focus

1. `?spiral=0`: оба файла ничего не меняют, геометрия та же, что без них. Тест в задаче 1.
2. Букет из одного стебля: наклон 8°, без ошибок и без `NaN` в стеблях. Тест в задаче 3.
3. Букет только из зелени (нет цветов): бумага и зелень строятся без ошибок, как без файла. Тест в задаче 2.
4. Вид, которого нет в таблице толщин (например `chrysanthemum` без записи у пресета или незнакомый): толщина цветка
   3.4, зелени 3.4×.6, не `NaN`. Тест в задаче 3.
5. Большой букет на 201 стебель: строится без ошибок, наклон 22°, нет `NaN` в сетке стеблей. Тест в задаче 3.

---

### Task 1: Включение по умолчанию и выключатели

**Files:**
- Create: `tests/helpers/spiral-stage.js`, `tests/helpers/geometry-json.js`
- Create: `tests/paper-stems-switches.test.js`
- Modify: `js/paper-sheets.js:7-9` (условие включения), `js/stem-swirl.js` (условия включения в начале файла)

**Interfaces:**
- Produces: `tests/helpers/spiral-stage.js` exports `stageFor(preset: number | {items}) → { heads, R, seated, paper, segs, mesh }`:
  - `heads`: `headPoseApply(domePackHeads(...), 1)`, как в `scratchpad/valley-run.js`;
  - `seated = wrapGeomSeatGreens(heads, R)`, `paper = wrapGeomPaper(seated, R)`;
  - `segs = wrapGeomStems(seated, R, WRAP_GEOM_STEM_BOTTOM * R)`, `mesh = spiralSpikeStemMesh(segs)`.

  Модуль при первом `require` ставит `globalThis.location = { search: process.env.SPIRAL_SEARCH ?? '?spiral=1' }`.
  Файлы `paper-sheets.js` и `stem-swirl.js` грузит, только если не задан `process.env.BARE`. После этого вызывает
  `spiralSpikePatch()`. Порядок загрузки — как в `index.html`.

  Ещё задаёт `WRAP_GEOM_TIE_R`, `WRAP_GEOM_STEM_BOTTOM`, `WRAP_GEOM_PAPER_BOTTOM`, `WRAP_GEOM_UV_U`, `WRAP_GEOM_UV_V`
  на `globalThis`, если wrap-geom их не выставил.
- Produces: `tests/helpers/geometry-json.js` — CLI: `node tests/helpers/geometry-json.js <preset>`. Печатает SHA-1 от
  `JSON.stringify` всех массивов `stageFor` (Float32Array → обычный массив, числа округлены до 1e-6).
- Produces: на `root` флаги `PAPER_SHEETS`, `STEM_SWIRL`, `STEM_FORM`, `STEM_DETAIL` (true, когда часть работает).

- [ ] **Step 1: Написать падающий тест** `tests/paper-stems-switches.test.js`. Гонит CLI через `execFileSync` с env для
  пресетов 0, 1, 2, 4, 8:
  - `'all four off switches give the bare geometry'`: `SPIRAL_SEARCH='?spiral=1&sheets=0&swirl=0&stemform=0&stemdetail=0'`
    без `BARE` == `SPIRAL_SEARCH='?spiral=1'` с `BARE=1`;
  - `'with the spiral off the two files change nothing'`: `'?spiral=0'` без `BARE` == `'?spiral=0'` с `BARE=1`;
  - `'by default the sheets and stems are on'`: `'?spiral=1'` без `BARE` != с `BARE=1`.
- [ ] **Step 2: Запустить** `node --test tests/paper-stems-switches.test.js`. Ожидание: третий тест падает (сейчас по
  умолчанию выключено).
- [ ] **Step 3: Поменять условия.** `paper-sheets.js`: работает, если `q.get('sheets') !== '0'` и `q.get('spiral') !== '0'`.
  `stem-swirl.js`: каждая часть работает, если её флажок `!== '0'` и спираль не выключена. Если ни одна часть не
  работает — `return`, как сейчас.
- [ ] **Step 4: Запустить** тот же тест. Ожидание: 3 из 3 проходят. Потом `npm test`: падают только три известных.

### Task 2: Бумага — константы, расчёты для тестов, тесты

**Files:**
- Modify: `js/paper-sheets.js` (все `num(...)` → константы, шапка файла, `root.paperSheetsGeom`)
- Create: `tests/paper-sheets.test.js`

**Interfaces:**
- Consumes: `stageFor` из задачи 1.
- Produces: `root.paperSheetsGeom = { topAt(heads, R, a) → number, wallAt(heads, R, y, a) → number }`:
  - `topAt` — высота самого высокого листа над краем бумаги на угле `a` (нынешний `paperTop`);
  - `wallAt` — радиус внешнего листа на высоте `y` (стенка из нынешнего `poke`).

  `poke` и `inValleys` пользуются этими же функциями, расчёт не дублируется.

- [ ] **Step 1: Написать тесты** `tests/paper-sheets.test.js`, на всех `SHOP.presets`:
  - `'no greenery point lies outside the outer sheets under their top'`: для каждой точки
    `wrapGeomHeadPoints([s])` каждой веточки `s` из `seated`, у которой `p.y < topAt(a)`, выполняется
    `hypot(p.x, p.z) <= wallAt(p.y, a) + 1e-6`;
  - `'no sprig stands more than .45 R over the flowers'`: `max y` точек веточки ≤ `max y` точек цветов + `.45 * R + 1e-6`;
  - `'seen from above no rim rose stands apart'`: для каждой крайней розы (радиус ≥ .55 от самой дальней) зазор между
    её точками и точками ближайшей соседки по горизонтали ≤ порог. Порог подобрать (step 3);
  - `'a bunch of greenery only is built as without the sheets'` (Review Focus 3):
    `stageFor({ items: { eucalyptus: 5 } })` не бросает исключений; `paper` — массив листов без `NaN` в `positions`.
- [ ] **Step 2: Запустить** `node --test tests/paper-sheets.test.js`. Ожидание: падает, `paperSheetsGeom is not a function`.
- [ ] **Step 3: Заменить ручки константами** (значения — Global Constraints) и выставить `root.paperSheetsGeom`.
  Порог для «роза стоит отдельно» подобрать так:
  - временно поставить сдвиг крайних роз `RIM_OUT = .15` — на пресете 2 тест должен падать;
  - вернуть `0` — тест должен проходить.

  Шапку файла переписать без «SPIKE» и «Throwaway»: что файл делает, как выключить (`?sheets=0`), дата решения владельца.
- [ ] **Step 4: Запустить** `node --test tests/paper-sheets.test.js tests/paper-stems-switches.test.js`. Ожидание: все проходят.

### Task 3: Стебли — константы, расчёты для тестов, тесты

**Files:**
- Modify: `js/stem-swirl.js` (`num(...)` → константы, шапка, `root.stemSwirlLeanDeg`, `root.stemDetailParts`)
- Create: `tests/stem-swirl.test.js`

**Interfaces:**
- Consumes: `stageFor` из задачи 1.
- Produces: `root.stemSwirlLeanDeg(n: number) → number`, в градусах. Это нынешний `leanOf` без ветки `?lean=`.
- Produces: `root.stemDetailParts(segs, R) → Array<{ stem: number, type: string, part: 'thorn' | 'node', at: {x, y, z} }>`.
  Это места шипов и узлов; `details()` строит сетку по этому списку.
- Produces: на каждом сегменте из `wrapGeomStems` поля `type` и `low` (уже есть в коммите 7fbfcad).

- [ ] **Step 1: Написать тесты** `tests/stem-swirl.test.js`:
  - `'lean grows with the count, 8° at 5 stems to 22° at 51'`:
    - `stemSwirlLeanDeg(5) === 8`, `(51) === 22`, `(201) === 22`, `(1) === 8`;
    - `Math.abs(stemSwirlLeanDeg(15) - 14.6) < .05`;
    - значения при n = 5…51 не убывают;
  - `'every stem leans the same way round the bunch'`: на всех пресетах для каждого стебля, где `at` — первая точка
    `low`, а `toe` — последняя, выполняется `at.x * toe.z - at.z * toe.x > 0`;
  - `'every foot is cut at one height'`: все `to.y` сегментов с `foot: true` равны `WRAP_GEOM_STEM_BOTTOM * R`;
  - `'each kind has its own thickness'`: `width === 3.4 * THICK[type]` для видов из таблицы Global Constraints;
  - `'an unknown kind gets a flower or a sprig stalk'` (Review Focus 4): для вида без записи — `3.4` у цветка,
    `3.4 * .6` у зелени, не `NaN`;
  - `'thorns only on roses, nodes only on eucalyptus, all under the tie'`: у каждой части из `stemDetailParts`
    `part === 'thorn'` ⇒ `type === 'rose'`, `part === 'node'` ⇒ `type === 'eucalyptus'`, `at.y < WRAP_GEOM.TIE_Y * R`;
    у каждой розы 3–5 шипов;
  - `'one stem and 201 stems build without NaN'` (Review Focus 2 и 5):
    - `stageFor({ items: { rose_red: 1 } })` и `stageFor({ items: { rose_red: 201 } })`;
    - ни одного `NaN` в `segs` и `mesh[*].positions`.
- [ ] **Step 2: Запустить** `node --test tests/stem-swirl.test.js`. Ожидание: падает, `stemSwirlLeanDeg is not a function`.
- [ ] **Step 3: Заменить ручки константами, выставить две функции, переписать шапку.** Шапка — без «SPIKE»
  и «Throwaway», с выключателями и датой решения. `details()` строит сетку из `stemDetailParts`.
- [ ] **Step 4: Запустить** `node --test tests/stem-swirl.test.js tests/paper-stems-switches.test.js`. Ожидание: все проходят.

### Task 4: Страницы сравнения и подписи

**Files:**
- Modify: `tools/spiral-checks/compare.html` — «было» = `&sheets=0&swirl=0&stemform=0&stemdetail=0`, «стало» = без них.
- Modify: `tools/spiral-checks/stand.html` — передаёт в рамки все параметры своего адреса, кроме `view` и `spiral`
  (вместо одного `sheets`).
- Modify: `js/stage3d/looks.js:125`, `js/stage3d/wrap.js` — комментарии «SPIKE (?sheets=1)» → описание без флажка.

- [ ] **Step 1: Поправить страницы и комментарии.**
- [ ] **Step 2: Проверить в браузере.** Открыть `http://localhost:8001/tools/spiral-checks/compare.html?only=0,2` и
  `.../stand.html?view=side&swirl=0`. Ожидание:
  - на compare слева прежняя бумага и прямые стебли, справа новые;
  - на стенде в адресах рамок есть `swirl=0`.
- [ ] **Step 3: Запустить** `npm test`. Ожидание: падают только три известных.

### Task 5: Проверка, снимки и коммит

- [ ] **Step 1:** `npm test` — записать число прошедших и упавших; упасть должны только три известных.
- [ ] **Step 2:** Сверить SHA-1 отдаваемых сервером `js/paper-sheets.js`, `js/stem-swirl.js`, `index.html`,
  `js/stage3d/wrap.js`, `js/stage3d/looks.js` с `shasum` на диске. Все должны совпасть.
- [ ] **Step 3: Снимки.**
  - Все 9 пресетов сбоку и «Классика» сверху, «было» (`=0`) / «стало», одним изображением.
  - Стебли крупно: «Классика», «Солнечный», «Мишка и пионы».
  - Положить в `docs/research/shots-2026-12-07/`.
- [ ] **Step 4: Частота кадров.** Собрать в конструкторе букет на 51 стебель, включить счётчик
  (`js/stage3d/fps-overlay.js`), записать кадры/с на компьютере. Владельцу дать ссылку для iPhone.
- [ ] **Step 5:** Показать владельцу снимки и цифры, ждать «да».
- [ ] **Step 6: Коммит после «да».**

```bash
git add js/paper-sheets.js js/stem-swirl.js js/stage3d/looks.js js/stage3d/wrap.js tools/spiral-checks/*.html tests/helpers tests/paper-stems-switches.test.js tests/paper-sheets.test.js tests/stem-swirl.test.js docs/research/shots-2026-12-07 docs/superpowers/specs/2026-12-07-paper-sheets-stems-on-design.md docs/superpowers/plans/2026-12-07-paper-sheets-stems-on.md
git -c user.name="Akezhan Shyngys" -c user.email="shyngysaa@Akezhans-MacBook-Air.local" commit -m "feat: paper sheets and stem detail on by default, with off switches and tests"
```
