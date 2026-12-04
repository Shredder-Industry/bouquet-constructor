# Мобильный конструктор: букет на весь экран + панель — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на телефоне (< 960 px) букет занимает экран над выдвижной панелью каталога с тремя положениями; двойной тап не
приближает страницу.

**Architecture:** новый классический скрипт `js/sheet.js` (IIFE, как `js/stage-size.js`): чистые функции высот и снапа +
подключение к DOM через `initSheet()`. Раскладка — CSS в `css/app.css` внутри `@media (max-width:959px)`; высота сцены
задаётся CSS-переменной `--sheet-h` на `<html>`, ResizeObserver в `js/stage3d/stage.js` перестраивает камеру сам.
Мобильная ветка `layoutStage` (compact/mini/expand) в `js/app.js` убирается.

**Tech Stack:** чистый JS (классические скрипты с общей глобальной областью), CSS, тесты `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-04-mobile-sheet-design.md`

## Global Constraints

- Только ширина < 960 px; при ≥ 960 px вёрстка и поведение как до изменений.
- Без новых зависимостей.
- Новые top-level имена в `js/sheet.js` не должны совпадать с именами других скриптов страницы (`tests/scripts.test.js`).
- Положения: `peek` (свёрнута) = 92 px; `half` (по умолчанию) = 45% высоты экрана; `full` = экран − 96 px − высота `.bar`.
  Высоты — без `.bar`.
- Сцена получает новую высоту только после доезда панели, не на каждом кадре протяжки.
- `prefers-reduced-motion: reduce` — без анимации доезда.
- Щипок двумя пальцами не запрещаем; запрещаем только зум двойным тапом (`touch-action: manipulation`).
- Тексты интерфейса по-русски.

## Review Focus

- Список прокручен не в начало и палец тянет вниз по списку → прокручивается список, панель стоит (тянется панель только при `scrollTop === 0`).
- Быстрые повторные тапы «+» в каталоге → страница не приближается, панель не двигается.
- Фокус в открытке открывает клавиатуру iOS → панель `full`, поле видно; после blur — прежнее положение.
- Поворот телефона / изменение размера окна → высоты пересчитаны, положение то же, сцена не обрезана.
- Экран заказа на телефоне → страница скроллится как раньше; возврат → панель в прежнем положении.

---

### Task 1: Отключить зум двойным тапом

**Files:**
- Modify: `css/app.css` (базовые стили, рядом с правилом `button,input,textarea` ~строка 40)
- Test: `tests/mobile-css.test.js` (создать)

- [ ] **Step 1: Написать падающий тест** `tests/mobile-css.test.js`:
  `test('the page does not zoom on double tap')` — читает `css/app.css`, ассерт
  `/html\s*\{[^}]*touch-action:\s*manipulation/` совпадает.
  `test('text fields are at least 16px so iOS does not zoom on focus')` — для каждого правила в `css/app.css`, в
  селекторе которого есть `textarea` или `input[type=text]`, а в теле `font-size:Npx` → `N >= 16`.
- [ ] **Step 2:** `node --test tests/mobile-css.test.js` → первый тест FAIL.
- [ ] **Step 3:** добавить `html{touch-action:manipulation}` в `css/app.css`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "fix: double tap no longer zooms the page on iPhone"`

### Task 2: Чистая логика панели

**Files:**
- Create: `js/sheet.js`
- Test: `tests/sheet.test.js`

**Interfaces:**
- Produces (глобально в браузере, `module.exports` в Node):
  - `SHEET = { PEEK_H: 92, HALF_SHARE: .45, FULL_GAP: 96, FLICK_V: .5 }` (FLICK_V — px/мс)
  - `sheetHeights(viewH: number, barH: number) -> {peek: number, half: number, full: number}` — округлённые px;
    гарантия `peek <= half <= full` (на очень низком экране `half` и `full` прижимаются к `peek`).
  - `sheetSnap(h: number, v: number, heights) -> 'peek'|'half'|'full'` — `h` текущая высота панели, `v` скорость
    (px/мс, > 0 — панель растёт). берётся ближайшее по высоте положение; если `|v| > FLICK_V` — от него на один шаг в
    сторону движения (у края остаётся на краю).
  - `sheetTapNext(pos, prev) -> 'peek'|'half'|'full'` — цикл peek → half → full → half → peek; `prev` — положение до
    текущего (для `half`: если пришли из `full` — вниз в `peek`, иначе вверх в `full`).

- [ ] **Step 1: Написать падающие тесты** `tests/sheet.test.js`:
  - `sheetHeights(844, 76)` → `{peek: 92, half: 380, full: 672}`.
  - `sheetHeights(400, 76)` → `peek === 92`, `half >= 92`, `full >= half`.
  - `sheetSnap(390, 0, H)` → `'half'`; `sheetSnap(150, 0, H)` → `'peek'`; `sheetSnap(600, 0, H)` → `'full'`
    (`H = sheetHeights(844, 76)`).
  - `sheetSnap(400, .8, H)` → `'full'`; `sheetSnap(400, -.8, H)` → `'peek'`; `sheetSnap(660, .8, H)` → `'full'`;
    `sheetSnap(100, -.8, H)` → `'peek'`.
  - `sheetTapNext('peek')` → `'half'`; `sheetTapNext('half', 'peek')` → `'full'`; `sheetTapNext('full')` → `'half'`;
    `sheetTapNext('half', 'full')` → `'peek'`.
- [ ] **Step 2:** `node --test tests/sheet.test.js` → FAIL (нет модуля).
- [ ] **Step 3:** реализовать в `js/sheet.js` (IIFE по образцу `js/stage-size.js`: `(function (root, globals) {...})`,
  `module.exports` в Node). Пока без DOM-части.
- [ ] **Step 4:** `npm test` → PASS (вкл. `tests/scripts.test.js` — файл ещё не в `index.html`, это нормально).
- [ ] **Step 5:** `git commit -m "feat: sheet heights and snapping for the phone catalogue panel"`

### Task 3: Раскладка «экран + панель» и жесты

**Files:**
- Modify: `index.html` (ручка `<button class="sheet-handle m-only" id="sheetHandle" type="button" aria-label="Панель каталога: наполовину"><span></span></button>` первым ребёнком `.panel`; `<script src="js/sheet.js"></script>` перед `js/app.js`)
- Modify: `js/sheet.js` (DOM-часть)
- Modify: `js/app.js:559-575` (мобильная ветка `layoutStage`, обработчики `cardText`, `expand`)
- Modify: `css/app.css` (новый блок `@media (max-width:959px)`)

**Interfaces:**
- Consumes: Task 2.
- Produces: `initSheet({panel: Element, handle: Element, grips: Element[], list: Element}) -> {set(pos), get(), refresh()}`;
  ставит на `<html>` переменную `--sheet-h` (высота текущего положения, px) и класс `sheet-dragging` на время протяжки;
  атрибут `data-sheet="peek|half|full"` на `.panel`.

- [ ] **Step 1: CSS** в `@media (max-width:959px)` (не при `body.ordering`):
  - `body:not(.ordering)` — `height:100dvh; overflow:hidden`; `.shop` скрыта (`display:none`).
  - `.stage-col` — `position:fixed; inset:0 0 auto 0; height:calc(100dvh - var(--sheet-h) - var(--bar-h) - env(safe-area-inset-bottom,0px))`; `.stage` — `height:100%`, без скругления сверху.
  - `.panel` — `position:fixed; left:0; right:0; bottom:calc(var(--bar-h) + env(safe-area-inset-bottom,0px)); height:var(--sheet-h); z-index:16`; скругление сверху, тень; `transition:height .28s var(--ease)`; при `html.sheet-dragging` — `transition:none`.
  - Список внутри (`.tabpanel`) — `overflow-y:auto; overscroll-behavior:contain; flex:1`. `.tabs` — `position:static`.
  - `.sheet-handle` — во всю ширину, высота 20 px, полоска 36×4 по центру; `touch-action:none` на ручке и `.tabs`.
  - Скрыть `.expand`; отключить правила `.compact` / `.mini` на телефоне.
  - `@media (prefers-reduced-motion:reduce)` — `.panel{transition:none}`.
- [ ] **Step 2: DOM-часть `initSheet`** в `js/sheet.js`:
  - pointerdown на ручке/вкладках или на списке при `list.scrollTop === 0` и движении вниз → протяжка: класс
    `sheet-dragging`, `panel.style.height` по пальцу (зажато между `peek` и `full`), скорость по последним ~80 мс.
  - Протяжка начинается только после сдвига > 6 px по вертикали (иначе это тап по вкладке).
  - pointerup → `sheetSnap` → `set(pos)`: убрать inline-высоту, обновить `--sheet-h`, `data-sheet`, `aria-label` ручки.
  - Тап по ручке → `set(sheetTapNext(...))`.
  - `resize` / `visualViewport.resize` → `refresh()` (пересчёт высот, положение то же).
  - Старт: `half`.
  - Ничего не делает при ширине ≥ 960 px (`matchMedia('(max-width:959px)')`, слушать `change`).
- [ ] **Step 3: `js/app.js`:** вызвать `initSheet(...)` после рендера панели; на телефоне `layoutStage` не ставит
  `compact`/`mini`; `cardText` focus → `sheet.set('full')` с запоминанием прежнего, blur → вернуть; `expand` — только
  десктопная логика или удалить, если на десктопе скрыт (он скрыт: `.expand{display:none}` в desktop-блоке → удалить
  кнопку и обработчик целиком).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Проверка в браузере** (`preview_start` `static-node`, `resize_window` 375×812): букет сверху ~55%,
  панель `half`; протяжка ручки вниз/вверх снапает; тап по ручке циклит; несколько «+» подряд — без зума, панель
  стоит; ширина 1280 — вёрстка как до изменений (скриншот до/после). Консоль без ошибок.
- [ ] **Step 6:** `git commit -m "feat: phone builder shows the bouquet full screen over a draggable catalogue panel"`

### Task 4: Плавающие элементы и экран заказа

**Files:**
- Modify: `css/app.css` (`.toast`, `.banners`, `.sel-bar`, `.pill` — в мобильном блоке)
- Modify: `js/app.js` (`closeOrder` → `sheet.refresh()`)

- [ ] **Step 1: CSS:** `.toast` на телефоне — `bottom: calc(var(--bar-h) + var(--sheet-h) + 12px + env(safe-area-inset-bottom,0px))`;
  `#status` (`.banners`) — `position:absolute` внутри `.stage-col`, сверху под кнопками ракурса (`top:58px; left:10px; right:10px`); `.sel-bar`, `.pill`, `.size-pill` остаются у нижнего края `.stage` (он теперь кончается над панелью — проверить).
- [ ] **Step 2:** `closeOrder()` вызывает `sheet.refresh()`; при `body.ordering` мобильные правила панели не действуют, страница скроллится.
- [ ] **Step 3: Проверка в браузере** 375×812 и 375×667: баннер «чётное число» виден поверх букета; тост над панелью; выбор цветка показывает `sel-bar` над панелью; «Заказать» → экран заказа скроллится; «Изменить букет» → панель в прежнем положении; фокус в открытке → `full`, blur → прежнее; поворот (812×375) — сцена не обрезана.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git commit -m "feat: banners, toast and order view fit the phone panel layout"`
