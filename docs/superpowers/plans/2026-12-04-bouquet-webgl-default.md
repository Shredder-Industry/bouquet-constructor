# WebGL-букет по умолчанию (этап 5, ч. 1) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** обычная ссылка без параметров открывает WebGL-букет (`js/stage3d/`); флагов `?engine=` больше нет.

**Architecture:** `js/app.js` всегда строит `createScene3d` с параметрами WebGL-купола и всегда запускает сцену
`js/stage3d/`; ветки SVG-сцены из `app.js` убираются. Файлы SVG-режима (`scene.js`, `motion.js`, `frame.js`,
`snapshot.js`) пока остаются подключёнными: `createScene3d` оборачивает `createScene`, миниатюры каталога берут
`drawHead`/`drawGift`, `stageMotion` анимирует степперы и сумму. Их удаление — следующий PR.

**Tech Stack:** чистый JS, классические скрипты + ES-модуль three.js, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-04-bouquet-webgl-default-design.md`

## Global Constraints

- Купол: `tiltMax: 68`, `headPow: 1`, `spreadSettle: true` (как у нынешнего `?engine=webgl`).
- Ключ сохранения: `` `bouquet-workshop-v2-${SHOP.id}` `` без суффикса; сохранения `-webgl` / `-3d` не читаются.
- Ссылка на букет: `` `${location.origin}${location.pathname}#b=…` `` — без `?engine`.
- Подарки на сцене не рисуются (решение пользователя), в заказе и чеке — как есть.
- fal платный: «Показать вживую» в проверке не нажимать без «да» пользователя.

## Review Focus

1. Старое плоское сохранение (стебли только с `x, y`) под прежним ключом → открывается куполом через
   `SCENE.fromLegacy`, без ошибок в консоли.
2. Старая ссылка `?engine=3d#b=…` или `?engine=webgl#b=…` → букет открывается как макет флориста; ссылка в
   сообщении заказа уже без `?engine`.
3. Модуль сцены не загрузился / нет WebGL → виден `#stageError`, на 375 px он не перекрыт панелью каталога;
   состав, цена и заказ работают, «Показать вживую» выключена.
4. Стрелки клавиатуры двигают выбранный бутон, через 500 мс соседи расступаются (бывший `holdFrameForNudge`).
5. До готовности сцены (`webgl === null`) `render()` ничего не роняет: ранний `renderStage` просто выходит.

Пункты 1–5 проверяются в браузере (задача 3): `app.js` — IIFE без модульных тестов.

---

### Task 1: WebGL всегда, без флагов

**Files:**
- Test: `tests/webgl-default.test.js` (новый)
- Modify: `js/app.js` (строки ~7–20, 112–275, 296, 415, 460, 475–476, 644), `js/stage3d/boot.js`, `index.html:54-55`

**Interfaces:**
- Consumes: `createScene3d(catalog, {tiltMax, headPow, spreadSettle})`, `SCENE.fromLegacy`, `SCENE.layout3d`,
  `SCENE.dragTo`, `stageSizeOf`, `window.stage3d.createStage3d` (без изменений).
- Produces: ничего нового.

- [ ] **Step 1: Написать падающий тест** `tests/webgl-default.test.js` (чтение файлов, как `tests/scripts.test.js`):
  - `'the page opens the WebGL stage: the canvas is shown, the SVG stage is hidden'` —
    в `index.html` тег `<canvas id="stage3dCanvas" …>` без `hidden`, `<svg id="stage" …>` с `hidden`.
  - `'the WebGL stage loads without a URL flag'` — `js/stage3d/boot.js` не содержит `engine`.
  - `'no ?engine flag is read or written'` — `js/app.js` не содержит `engine` (регистр не важен, искать `/engine/i`).
- [ ] **Step 2: `npm test -- tests/webgl-default.test.js` (или `node --test tests/webgl-default.test.js`)** — три FAIL.
- [ ] **Step 3: `js/stage3d/boot.js`** — `await loadStage()` без условия; комментарий без `?engine=webgl`.
- [ ] **Step 4: `index.html`** — `hidden` переезжает с холста на `<svg id="stage">`.
- [ ] **Step 5: `js/app.js`:**
  - убрать `ENGINE*`, `IN_3D`, `ENGINE_QUERY`, `inScene` (→ прямо `SCENE.fromLegacy`), константы `WEBGL_*`
    оставить; `SCENE = createScene3d({...CATALOG, library: LIBRARY}, {tiltMax: WEBGL_TILT_MAX, headPow: WEBGL_HEAD_POW, spreadSettle: true})`;
    `STORE_KEY` без суффикса; `load()` → `stems: SCENE.fromLegacy(clean.stems)`.
  - удалить SVG-код: `svg`, `toView`, `SHAPES`/`sceneBox`, `framedView`/`frameTarget`, `swayStem`, `setFrame`,
    `stageStill`, `preloaded`/`preloadWrap`, SVG-ветку `renderStage`, `drag`/`toSvg`/pointer-обработчики/`endDrag`,
    `svg.setAttribute('hidden')` в запуске сцены (запуск — безусловный).
  - `holdFrameForNudge` → `settleAfterNudge` (та же логика: через `NUDGE_SETTLE_MS` вызвать `putDown`); `putDown` без `swayStem`.
  - `realPhoto`: `capture` всегда; `setEnabled(all > 0 && Boolean(webgl))`; размер — только `stageSizeOf`;
    стрелки — только `nudgeOnSphere`; `bouquetLink` без `ENGINE_QUERY`.
  - комментарии, упоминающие `?engine`, переписать.
- [ ] **Step 6: `node --test tests/webgl-default.test.js`** — PASS; `npm test` — всё зелёное (известный нестабильный
  «one drag step … under 4 ms» перезапустить отдельно).
- [ ] **Step 7: Commit** `feat: the WebGL bouquet opens by default, no ?engine flag`

### Task 2: README

**Files:** Modify: `README.md`

- [ ] **Step 1:** убрать `?engine=3d` / `?engine=webgl` как способы включения; WebGL — основной режим; без WebGL —
  экран ошибки, состав и заказ работают. Commit `docs: README — WebGL is the bouquet stage`.

### Task 3: Проверка в браузере

- [ ] `.claude/launch.json` → `static` (8000). Панель браузера кэширует скрипты: `fetch(src,{cache:'reload'})` для
  изменённых `js/*` + перезагрузка, затем проверить, что в странице нет `ENGINE`.
- [ ] 375×812 и компьютер: пресет, «+»/«−» цветка, перетаскивание бутона, «Сбоку»/«Сверху», стрелки, консоль чистая.
- [ ] Review Focus 1: `localStorage['bouquet-workshop-v2-<shop>']` = плоский букет `{stems:[{id,kind,x,y,rot}]…}` → перезагрузка.
- [ ] Review Focus 2: `?engine=3d#b=<код>` → макет флориста; текст сообщения без `engine`.
- [ ] Review Focus 3: заблокировать `three.module.min.js` (или `window.stage3dFailed`-сценарий) → `#stageError` на 375 px.
- [ ] Скриншоты телефона и компьютера.
