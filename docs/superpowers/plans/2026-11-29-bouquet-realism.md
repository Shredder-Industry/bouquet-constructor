# Реалистичный букет: вес, свет, тени — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Бутоны на сцене объёмные, освещены сверху слева, отбрасывают тени по своему весу, тяжёлые крайние наклоняются наружу на выгнутых стеблях, брошенный бутон коротко покачивается.

**Architecture:** Два новых чистых модуля (classic script + `module.exports`, как `js/depth.js`): `js/weight.js` — наклон, изгиб стебля и покачивание по весу бутона; `js/light.js` — SVG-фильтры света и тени по весу. `js/app.js` подключает их в сцену вместо общего фильтра `photoShadow`; `js/motion.js` получает `sway`. Вес бутона = `KINDS[kind].cm.head` (см).

**Tech Stack:** чистый JS, SVG-фильтры (`feDiffuseLighting`, `feDistantLight`), Web Animations API, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-bouquet-realism-design.md`

## Global Constraints
- Без новых библиотек, чистый SVG. Расчёты — чистые функции с юнит-тестами (`npm test`).
- Наклон от веса не больше 25° (добавляется к прежнему наклону `PHOTO_LEAN` / `DIRECTIONAL`, его не трогаем — так выглядел одобренный прототип).
- Позиция бутона не меняется: наклон — только `rotate` вокруг центра бутона на внутренней группе, не на `.head` (её `transform` читает js/motion.js).
- Свет один для всей сцены: сверху слева (`azimuth` 225), в обоих видах.
- Цвет читается: розовый пион розовый, гортензия голубая, красная роза не бордовая (проверка глазами по скриншоту).
- При `prefers-reduced-motion: reduce` покачивания нет.
- Рамка этапа 1 не дёргается: тень на столе не входит в границы букета (`sceneBox`), покачивание не вызывает перерисовку.
- Значения ниже — из одобренного прототипа («сильнее»), их и переносим.

## Review Focus
1. **Цветок без `cm`** (новый цветок в library.js без размеров, или магазин без `sizes`) — сцена рисуется, вес по умолчанию 6 см. Тест в Task 1 и Task 2.
2. **Бутон точно по центру (`dx = 0`)** — ни наклона, ни изгиба, без `-0`/`NaN` в SVG. Тест в Task 1.
3. **Очень тяжёлый крайний бутон** (гортензия 18 см, или магазин поставил `head: 40`) — наклон упирается в 25°, тень не больше предела. Тесты в Task 1 и Task 2.
4. **Перетаскивание во время покачивания** — бутон берётся мышью, покачивание не мешает: анимация на внутренней группе, `.head` и `getScreenCTM` не трогаются. Проверка в браузере в Task 4.
5. **Снимок для ИИ-фото** (js/snapshot.js сериализует сцену) — фильтры света переносятся в снимок, фото не портится. Проверка в Task 5.

---

### Task 1: Вес бутона — наклон, изгиб стебля, покачивание

**Files:**
- Create: `js/weight.js`
- Test: `tests/weight.test.js`

**Interfaces:**
- Produces:
  - `DEFAULT_HEAD_CM = 6`
  - `headCm(kind: {cm?: {head: number}}): number` — `cm.head`, иначе `DEFAULT_HEAD_CM`.
  - `headTilt(dx: number, cm: number): number` — градусы, знак как у `dx`: `sign(dx) * min(25, cm * 2.3 * edge)`, `edge = min(1, |dx| / 120)`; округление до 0.1; `dx = 0` → `0` (не `-0`).
  - `stemBow(dx: number, cm: number): {x: number, y: number}` — сдвиг контрольной точки стебля: `x = sign(dx) * cm * 3.4 * edge`, `y = -cm * 1.7 * edge`; округление до 0.1; без `-0`.
  - `swayMotion(cm: number): {deg: number, ms: number}` — амплитуда первого качка `clamp(7 - cm * .25, 3, 7)` градусов, длительность `round(450 + cm * 15)` мс; тяжелее — качается меньше и дольше.

- [ ] **Step 1: Write the failing tests** (`tests/weight.test.js`)
  - `headTilt(0, 18)` → `0`, и `Object.is(headTilt(0, 18), 0)`.
  - `headTilt(60, 12)` → `13.8`; `headTilt(-60, 12)` → `-13.8`.
  - `headTilt(300, 18)` → `25`; `headTilt(300, 40)` → `25`; `headTilt(-300, 40)` → `-25`.
  - `headTilt(120, 7) > headTilt(120, 4)` (тяжелее — сильнее).
  - `stemBow(0, 12)` → `{x: 0, y: 0}` (оба `Object.is(…, 0)`); `stemBow(120, 10)` → `{x: 34, y: -17}`; `stemBow(-240, 10)` → `{x: -34, y: -17}`.
  - `headCm({cm: {head: 12, height: 45}})` → `12`; `headCm({})` → `6`.
  - `swayMotion(4)` → `{deg: 6, ms: 510}`; `swayMotion(18)` → `{deg: 3, ms: 720}`; `swayMotion(0)` → `{deg: 7, ms: 450}`.

- [ ] **Step 2: Run** `npm test` — Expected: FAIL, `Cannot find module '../js/weight.js'`.

- [ ] **Step 3: Implement `js/weight.js`** — константы с комментариями (`TILT_PER_CM = 2.3`, `MAX_TILT = 25`, `EDGE_SPAN = 120`, `BOW_PER_CM = 3.4`), шапка-комментарий как в js/depth.js, `module.exports` в конце.

- [ ] **Step 4: Run** `npm test` — Expected: PASS, всё зелёное.

- [ ] **Step 5: Commit** — `git add js/weight.js tests/weight.test.js` → `feat: head tilt, stem bow and sway from flower weight`

### Task 2: Свет и тень — SVG-фильтры по весу

**Files:**
- Create: `js/light.js`
- Test: `tests/light.test.js`

**Interfaces:**
- Produces:
  - `LIGHT_BUCKETS = [2, 5, 8, 12, 18]` — по одному фильтру на группу веса, а не на бутон.
  - `lightBucket(cm: number): number` — ближайшее значение из `LIGHT_BUCKETS` (`NaN` считается как 6 см → `5`).
  - `lightFilterId(cm: number): string` — `` `lit${lightBucket(cm)}` ``.
  - `headShadow(cm: number): {blur, dx, dy, opacity}` — `blur = 2 + cm * .55`, `dx = 1 + cm * .5`, `dy = 2 + cm * .9`, `opacity = min(.55, .36 + cm * .012)`; округление до 0.01.
  - `lightDefs(): string` — `<filter>` для каждого из `LIGHT_BUCKETS` плюс `<filter id="groundBlur">`. Фильтр бутона (из прототипа):

```
<filter id="lit{b}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="bump"/>
  <feDiffuseLighting in="bump" surfaceScale="11" diffuseConstant="1" lighting-color="#FFF6EC" result="light"><feDistantLight azimuth="225" elevation="36"/></feDiffuseLighting>
  <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="1.5" k2=".05" k3="0" k4="0" result="shaded"/>
  <feComposite in="shaded" in2="SourceAlpha" operator="in" result="body"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="{blur}" result="sb"/>
  <feOffset in="sb" dx="{dx}" dy="{dy}" result="so"/>
  <feFlood flood-color="#24160F" flood-opacity="{opacity}"/><feComposite in2="so" operator="in" result="shadow"/>
  <feMerge><feMergeNode in="shadow"/><feMergeNode in="body"/></feMerge>
</filter>
```
    `groundBlur`: `x="-50%" y="-300%" width="200%" height="700%"`, `feGaussianBlur stdDeviation="8"`.
  - `groundShadow(cx: number, cy: number): string` — `<ellipse class="ground" cx cy rx="88" ry="8" fill="#2A1C14" opacity=".42" filter="url(#groundBlur)" pointer-events="none"/>`.

- [ ] **Step 1: Write the failing tests** (`tests/light.test.js`)
  - `lightBucket(7)` → `8`; `lightBucket(1)` → `2`; `lightBucket(40)` → `18`; `lightBucket(NaN)` → `5`.
  - `lightFilterId(12)` → `'lit12'`.
  - `headShadow(18)` → `{blur: 11.9, dx: 10, dy: 18.2, opacity: .55}`; `headShadow(2)` → `{blur: 3.1, dx: 2, dy: 3.8, opacity: .38}`.
  - `headShadow(12).blur > headShadow(4).blur` и то же для `dy` (крупнее — шире и длиннее тень).
  - `lightDefs()` содержит `id="lit2"`, …, `id="lit18"`, `id="groundBlur"`, `azimuth="225"`; ровно 6 `<filter`.
  - `groundShadow(210, 488)` содержит `class="ground"` и `cx="210"`.

- [ ] **Step 2: Run** `npm test` — Expected: FAIL, `Cannot find module '../js/light.js'`.

- [ ] **Step 3: Implement `js/light.js`** — шапка-комментарий, именованные константы (`LIGHT_AZIMUTH = 225`, `LIGHT_ELEVATION = 36`, `RELIEF = 11`, …), `module.exports`.

- [ ] **Step 4: Run** `npm test` — Expected: PASS.

- [ ] **Step 5: Commit** — `git add js/light.js tests/light.test.js` → `feat: light and weight-sized shadow filters for buds`

### Task 3: Сцена — свет, тени, наклон, стебли, тень на столе

**Files:**
- Modify: `index.html` (подключить `js/weight.js`, `js/light.js` после `js/depth.js`)
- Modify: `js/app.js` — `PHOTO_DEFS` (~264), `photoHead` (~175), `photoTopHead` (~197), `headSvg` (~223), `stemPath` (~155), `sideScene` (~290), `SHAPES` (~323)

**Interfaces:**
- Consumes: `headCm`, `headTilt`, `stemBow` (Task 1); `lightDefs`, `lightFilterId`, `groundShadow` (Task 2).
- Produces: у каждого бутона внутри `.head` группа `<g class="sway">` — всё, что рисует сам бутон (без прозрачного круга-цели и кольца выделения). Task 4 анимирует её.

- [ ] **Step 1: Фильтры.** В `PHOTO_DEFS` убрать `photoShadow`, добавить `lightDefs()` (`domeShade` оставить). Все `filter="url(#photoShadow)"` (photoHead, photoTopHead — оба варианта, рисованный бутон в headSvg) заменить на `` `url(#${lightFilterId(headCm(k))})` ``. Grep `photoShadow` по `js/` после правки → пусто.
- [ ] **Step 2: Наклон.** В `headSvg` для вида сбоку: `tilt = headTilt(p.x - BIND.x, headCm(k))`; тело бутона (результат `deep(...)`) обернуть в `<g class="sway"><g transform="rotate(${tilt})">…</g></g>`. Сверху `tilt = 0`, но обёртка `.sway` та же. Наклон только для не-`filler` (зелень не тяжелеет) — `filler` получает `tilt = 0`.
- [ ] **Step 3: Изгиб стебля.** В `stemPath`: `b = stemBow(s.x - BIND.x, headCm(k))` (для `filler` — `{x: 0, y: 0}`); контрольная точка `Q` = `c.ctrl.x + b.x`, `c.ctrl.y + b.y`.
- [ ] **Step 4: Тень на столе.** В `sideScene` при `has`: `groundShadow(BIND.x + 10, 488)` сразу после `<defs>`, до упаковки. В `SHAPES` исключить её: `ellipse:not(.ground)`.
- [ ] **Step 5: Run** `npm test` — Expected: PASS (новые модули не ломают старые тесты).
- [ ] **Step 6: Проверка в браузере** (`preview_start` `static`, окно 1280×900): пресет «Признание» + 2 гортензии, 3 розовых пиона, 2 белых пиона, 3 эвкалипта — вид сбоку совпадает с одобренным прототипом (объём, тени, наклон крайних, тень под стеблями); вид сверху — объём и тени в ту же сторону (вправо-вниз), без наклона; консоль без ошибок; перетаскивание и стрелки двигают бутон как раньше; кадр после отпускания подстраивается один раз. Скриншоты обоих видов.
- [ ] **Step 7: Commit** — `git add index.html js/app.js` → `feat: lit, shadowed and weighted buds on the stage`

### Task 4: Покачивание брошенного бутона

**Files:**
- Modify: `js/motion.js` (новая `sway`, экспорт в `window.stageMotion`)
- Modify: `js/app.js` — `endDrag` (~390), обработчик стрелок (~745)

**Interfaces:**
- Consumes: `swayMotion` (Task 1), `.sway` (Task 3).
- Produces: `window.stageMotion.sway(svg: SVGSVGElement, id: number, cm: number, dir: number): void` — `dir` = знак наклона (`-1`/`1`, `0` → `1`).

- [ ] **Step 1: Implement `sway`** в js/motion.js: при `reduced()` — ничего; иначе `const {deg, ms} = swayMotion(cm)`, на `svg.querySelector(`.head[data-id="${id}"] .sway`)` — `animate` поворота `0 → deg·dir → -0.45·deg·dir → 0.18·deg·dir → 0` за `ms`, `easing: 'ease-out'`, `transformOrigin: 'center'`, `transformBox: 'fill-box'` в стиле элемента. Новый вызов отменяет прежний на том же элементе (`el.getAnimations().forEach(a => a.cancel())`).
- [ ] **Step 2: Вызовы.** В `endDrag` после `renderStage(true)`, если `moved`: `stageMotion?.sway(svg, id, headCm(KINDS[s.kind]), Math.sign(s.x - BIND.x))`. Для стрелок — в колбэке `holdFrameForNudge` после `renderStage(true)` (один раз, когда клавиши отпущены), для `selected`.
- [ ] **Step 3: Run** `npm test` — Expected: PASS.
- [ ] **Step 4: Проверка в браузере:** перетащить крайний пион и отпустить — покачивание ~0,5 с, затухает; перетащить бутон сразу во время покачивания — берётся нормально; с эмуляцией `prefers-reduced-motion: reduce` покачивания нет; кадр не дёргается.
- [ ] **Step 5: Commit** — `git add js/motion.js js/app.js` → `feat: a dropped bud sways and settles`

### Task 5: Итоговая проверка и документы

**Files:**
- Modify: `README.md` (строка о свете, тенях и весе рядом с описанием сцены, если там есть описание этапа 1)
- Modify: `docs/superpowers/specs/2026-11-29-bouquet-realism-design.md` (отметить, что было уточнено при реализации, если было)

- [ ] **Step 1: Снимок для ИИ-фото.** В браузере на букете из Task 3 вызвать сборку снимка из js/snapshot.js (как это делает кнопка ИИ-фото, без отправки запроса) и посмотреть картинку: свет и тени есть, бутоны не чёрные, фон не тёмный. Если фильтры в снимке ломаются — отключить их только для снимка и записать это в спеку.
- [ ] **Step 2: Цвет.** Скриншот крупно: розовый пион, белый пион, голубая гортензия, пудровая роза читаются своими цветами. Если нет — уменьшить `k1` в js/light.js и обновить тест.
- [ ] **Step 3: Run** `npm test` — Expected: PASS, число тестов выросло на тесты Task 1–2.
- [ ] **Step 4: Commit** — `docs: stage 2 realism notes` (только если были правки).
