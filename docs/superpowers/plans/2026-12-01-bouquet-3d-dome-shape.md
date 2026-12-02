# Объёмный букет: форма купола и размеры цветов — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (сам в этой сессии, один финальный ревью свежим агентом). Steps use checkbox (`- [ ]`) syntax.

**Goal:** В режиме `?engine=3d` головки размером по сантиметрам, купол круглый (радиус по площади цветов букета), сверху без дыр, зелень выглядывает из-под края.

**Architecture:** `js/dome.js` получает размер головки по `cm.head` и радиус купола по набору размеров; `createScene3d` передаёт размер в `createScene` (новый необязательный параметр) и считает радиус из текущего букета в каждой функции, которая видит список стеблей; `toView`/`lean` получают список третьим аргументом. Физика (`js/physics.js`) держит слабую тягу к оси до конца решения. Зелень ставится ниже края и рисуется от основания.

**Tech Stack:** обычные скрипты, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-bouquet-3d-dome-shape-design.md` (основа — `2026-11-30-bouquet-3d-design.md`).

## Global Constraints

- Обычный режим не меняется (тесты `scene.test.js` + тест «плоская сцена без v2»).
- Ссылка v2 (`az, tilt, rot, manual`) и детерминизм не меняются; без `Math.random`/времени.
- Видимость: сверху ≥ 60% (больше 25 стеблей ≥ 50%), сбоку ≥ 50% для передней половины; зелень не считается.
- Размер: `86 × (cm/7)^0.6`, зелень × 0.75; кустовая роза — по `cm.spray = 7` (ширина ветки).
- Радиус купола: площадь цветочных головок × запас ложится в шапку до ~62°; пределы ~110…300; зелень × 0.8.
- Префиксы новых имён: `DOME_`, `dome…`, `PHYS_`.

## Review Focus

1. Букет из одного цветка или только из зелени — радиус не `NaN`/0, рисуется. Тест в Task 2.
2. Добавили/убрали цветок — радиус меняется, остальные стебли не «прыгают» через купол (insert/remove прежние тесты зелёные). Task 2.
3. Магазин переопределил `cm.head` в `shop.js` — размер в 3D следует за ним. Тест в Task 1.
4. `toView`/`lean` без списка (старый вызов) — не падают, считают по одному стеблю. Task 2.
5. Старая ссылка v1 открывается в 3D (`fromLegacy`) с новым радиусом без `NaN`. Существующий тест + Task 2.

---

### Task 1: Размер головки по сантиметрам

**Files:** `js/dome.js`, `js/scene.js` (необязательный `headSize` в `createScene`), `js/scene3d.js`, `js/library.js` (`rose_spray.cm.spray = 7`), tests `dome.test.js`, `scene3d.test.js`.

**Interfaces:** `DOME_HEAD_BASE = 86`, `DOME_HEAD_CM = 7`, `DOME_HEAD_POW = .6`, `DOME_FILLER_HEAD = .75`; `domeHeadSize(kind) → number` (`cm.spray || cm.head`); `createScene(catalog, {headSize}?)`.

- [ ] Tests: роза 86, пион ≈ 119 (±1), подсолнух = пион, ромашка = тюльпан ≈ 61, кустовая роза = роза, эвкалипт = `86·(5/7)^.6·.75`; магазин с `sizes: {sunflower: {head: 20}}` → больше 119; `scene3d.headSize` = `domeHeadSize`; рисунок сверху шириной ровно этот размер (существующий тест); плоская сцена `headSize('sunflower')` прежний (37.4).
- [ ] RED → реализация → `npm test` GREEN (видимость!) → commit `feat: 3D heads sized by their real centimetres`.

### Task 2: Радиус купола по букету

**Files:** `js/dome.js`, `js/scene3d.js`, `js/app.js` (`toView`, `lean` с `state.stems`), tests `dome.test.js`, `scene3d.test.js`.

**Interfaces:** `DOME_FILL = 1.25`, `DOME_CAP = 62`, `DOME_R_MIN = 110`, `DOME_R_MAX = 300`; `domeRadius(sizes: number[]) → number` (только цветы); `domeStemLength(kind, radius = DOME_LEN_BASE)`, `domeHead(stem, kind, radius = DOME_LEN_BASE)`; в 3D `toView(s, view, stems = [s])`, `lean(s, stems = [s])`.

- [ ] Tests: `domeRadius([])` = `DOME_R_MIN`, растёт с числом цветов, 51 роза ≤ `DOME_R_MAX`; каждая композиция: высота шапки / ширина ≥ 0.15, наибольший наклон ≥ 40°; радиус детерминирован; `toView` без списка конечен; перетаскивание под пальцем (тест передаёт список); видимость пресетов и 51 стебля; 51 стебель < 100 мс (мерить отдельно, машина шумит).
- [ ] RED → реализация → GREEN → commit `feat: the dome's radius follows the bouquet, small bouquets round up`.

### Task 3: Без дыр сверху

**Files:** `js/physics.js`, tests `physics.test.js`, `scene3d.test.js`.

**Interfaces:** `PHYS_HOLD_PULL` — постоянная слабая тяга к оси после фазы сбора (только `gather: true`); останов — когда никто не двигается дальше `PHYS_STILL` при постоянной тяге.

- [ ] Tests: каждая композиция — у каждого цветка ближайший сосед сверху не дальше `r_i + r_j + 0.15·min(r)`; нет «пустого центра»: в круге радиуса 0.5·(наименьший r) вокруг оси сверху лежит головка или её край; прежние тесты физики зелёные (перекрытие ≤ 15%, детерминизм).
- [ ] RED → реализация → GREEN → commit `feat: the dome keeps closing up, no holes from above`.

### Task 4: Зелень из-под края

**Files:** `js/physics.js` (`PHYS_FILLER_RIM` 6 → ~12), `js/scene.js` (`spriteHead`: зелень привязана основанием побега к точке головки, вершиной наружу), tests.

- [ ] Tests: сбоку верхний край каждого побега зелени не выше верхнего края самой высокой головки цветка; физический тест «greenery … under the outer ring» с новой константой.
- [ ] RED → реализация → GREEN → commit `feat: greenery peeks out from under the dome's rim`.

### Task 5: Глаза и PR

- [ ] Галерея «этап 2 / после» по 9 композициям, страница `?engine=3d` (оба вида, перетаскивание, 375 px), обычный режим без изменений; скриншоты.
- [ ] Финальное ревью свежим агентом; PR с базой `feat/bouquet-3d-stage2` (поверх PR #12, после его слияния база переключается на `main`), не сливать без «да».
