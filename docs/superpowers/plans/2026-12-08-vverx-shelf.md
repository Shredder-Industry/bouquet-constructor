# Конструктор Vverx: одна полка флориста — план реализации (шаги 0 и 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** конструктор Vverx на небе заставки с одной полкой без вкладок, четырьмя композициями Vverx, столбиком кнопок, биркой с суммой и медной кнопкой заказа — и выкладка в публичный `main` одним коммитом без разбора для питча.

**Architecture:** вкладки и выезжающая шторка заменяются одним горизонтальным рядом `#shelf`, в котором стоят прежние контейнеры (`#presets`, `#catalog`, `#wraps`, `#ribbons`, `#gifts`, блок открытки) с теми же id, чтобы существующие рендеры и делегирование событий в `js/app.js` продолжили работать. Чистая логика (порядок разделов, ярлык ведра, проверка композиций) — в `js/workshop.js` с тестами; раскладка — в `css/workshop.css`, цвета Vverx — в `css/vverx.css`.

**Tech Stack:** ванильный JS (классические скрипты в IIFE + ES-модули `js/stage3d/`), CSS, three.js, `node --test`, sharp (webp), Playwright MCP для снимков.

**Spec:** `docs/superpowers/specs/2026-12-08-vverx-shelf-design.md`

## Global Constraints
- Рабочая папка: `/Users/shyngysaa/Projects/bouquet-constructor/.claude/worktrees/vverx-main`, ветка `feat/vverx-main`. Папку `spiral-201` не менять (там незакоммиченная задача 8, из неё только читать).
- Отвечать пользователю по-русски; код, идентификаторы и сообщения коммитов — по-английски.
- **Коммит только после «да» пользователя**, которому показаны свежий снимок и цифры `npm test`. Поэтому задачи 1–7 не коммитят; коммиты — в задаче 8 (локально) и 9 (выкладка).
- `npm test`: сейчас 705 тестов, 702 проходят; допустимы только 3 известных падения wrap-geom («nothing pokes through», «no greenery out of the side», «seating never lifts a sprig over the flowers' top»).
- В публичный `main` не попадают `docs/pitch/` и история веток `demo/vverx` / `feat/vverx-main`.
- Не использовать голый `git stash`; не печатать `FAL_KEY`.
- Цвета: медь `#99531F`, слива `#2B0B1D`; шрифты: Mr Dafoe («Vverx»), Cormorant Garamond (подписи, ярлыки, цены).
- Чётное/нечётное, максимум 201 стебель, подарки, открытка, «Вернуть», «Показать вживую», «оживить», «Сбоку/Сверху», перемешать, очистить — всё продолжает работать.
- Перед проверкой в браузере: хэш отдаваемого `js/app.js` совпадает с файлом на диске (сервер `vverx-main`, порт 8042, `.claude/launch.json` в `spiral-201`).

## Review Focus
1. **Пропавший id.** `app.js` обращается к `$('toOrderSum')`, `$('tabs')`, `$('barTotal')`, `$('sheetHandle')`… — удалить элемент из `index.html`, не убрав обращение, значит упасть при загрузке. Тест в задаче 5: каждый `$('…')` из `js/app.js` есть в `index.html`.
2. **Пустой букет.** Бирки нет, кнопка заказа неактивна с текстом «Добавьте цветы», подпись «Для подарка выбирайте нечётное число стеблей». Тест `orderCta` в задаче 6, глазами — в задаче 7.
3. **Композиция при 201 стебле и при пустом букете.** Вёдра выключены, но композиция всё равно заменяет букет; на пустом букете тоста «Вернуть» нет, на собранном есть, и «Вернуть» возвращает букет целиком. Проверка в браузере в задаче 7 (логика уже в `replaceWithUndo`).
4. **Узкий экран 320 px и длинные названия** («Искусство дарить эмоции», «Гортензия голубая»): ярлыки переносятся в две строки, не вылезают за ведро/карточку, ряд листается. Снимок 320×640 в задаче 7.
5. **Экран заказа и «назад».** Бирка и кнопка открывают заказ, «Изменить букет» и жест «назад» (popstate) возвращают на полку, «оживить» выключается при открытии заказа. Проверка в задаче 7.

---

### Task 0: Закончить слияние `main`

**Files:**
- Modify: `index.html` (конфликт уже решён), `css/vverx.css:2` (комментарий уже поправлен)

- [ ] **Step 1:** `git diff --name-only --diff-filter=U` — пусто после `git add index.html css/vverx.css`.
- [ ] **Step 2:** `npm test` → `ℹ pass 702`, `ℹ fail 3` (только три wrap-geom).
- [ ] **Step 3:** не коммитить: слияние закоммитится в задаче 8 вместе с остальным (`git merge --continue` откладывается). Если исполнителю нужен чистый индекс — оставить слияние незавершённым, MERGE_HEAD сохраняется.

### Task 1: Небо под конструктором (задача 8)

**Files:**
- Modify: `css/vverx.css` (дописать блок из `spiral-201`), `js/shop-vverx.js` (`catalogue`, `stage`)

**Interfaces:**
- Produces: `html[data-catalogue="workshop"]` получает небо, прозрачную сцену, лепестки, медную «Vverx» над сценой — на это опираются задачи 5–7.

- [ ] **Step 1:** перенести изменения: `git -C ../spiral-201 diff -- css/vverx.css js/shop-vverx.js > /private/tmp/claude-501/s/669499980032/scratchpad/task8.patch`, затем `git apply --3way` этого патча в `vverx-main`. Файлы в `spiral-201` не трогать.
- [ ] **Step 2:** всё, что в патче опирается на правила `boutique.css`, проверить по `css/atelier.css` (фон `body`, `.stage-col`, `.stage`, полоса заказа) и перебить в `vverx.css`, если «Ателье» красит поверх неба.
- [ ] **Step 3:** снимок `http://localhost:8042/?splash=0` на 375×812: небо видно за букетом и за полкой, медная «Vverx» сверху, консоль без ошибок. Снимок `?splash=1` после конца заставки: шва нет.

### Task 2: Четыре композиции Vverx

**Files:**
- Modify: `js/shop-vverx.js` (`presets`)
- Create: `tests/vverx-shop.test.js`

**Interfaces:**
- Produces: `SHOP.presets` — ровно 4 записи `{name, desc, wrap, ribbon, items, thumb}`; `thumb` — путь `assets/compositions/<slug>.webp` (slug: `sofi`, `emotions`, `nezhnost`, `nezhnost-krasota`).

- [ ] **Step 1: тест** `tests/vverx-shop.test.js`:
```js
const { SHOP } = require('../js/shop-vverx.js');
test('the Vverx shelf has the four Instagram compositions, in order', () =>
  assert.deepEqual(SHOP.presets.map(p => p.name), ['Софи', 'Искусство дарить эмоции', 'Нежность', 'Нежность и красота']));
test('every composition uses only flowers, wraps and ribbons the shop sells', () => {
  for (const p of SHOP.presets) {
    for (const k of Object.keys(p.items)) assert.ok(k in SHOP.flowers, `${p.name}: ${k}`);
    assert.ok(p.wrap in SHOP.wraps); assert.ok(SHOP.ribbons.includes(p.ribbon));
    assert.match(p.thumb, /^assets\/compositions\/[a-z-]+\.webp$/);
  }
});
test('applyShop keeps all four', () => assert.equal(applyShop(LIBRARY, SHOP).presets.length, 4));
```
(`applyShop` и `LIBRARY` — как в `tests/catalog.test.js`.)
- [ ] **Step 2:** `node --test tests/vverx-shop.test.js` → FAIL (сейчас 9 заготовок).
- [ ] **Step 3:** заменить `presets` составами из таблицы спецификации: «Софи» `rose_spray:41`, `white`/`satin`; «Искусство дарить эмоции» `hydrangea_blue:3, rose_red:7, chrysanthemum:5`, `white`/`satin`; «Нежность» `rose_spray:5, rose_powder:5, rose_white:5, chrysanthemum:4`, `powder`/`satin`; «Нежность и красота» `rose_cream:9, chrysanthemum:6, eucalyptus:4`, `powder`/`sage`. `desc` — одна короткая строка состава. Если `applyShop` отбрасывает поле `thumb` — пропустить его через (`js/catalog.js`).
- [ ] **Step 4:** тест → PASS; `npm test` → только 3 известных падения.

### Task 3: Миниатюры композиций

**Files:**
- Modify: `js/app.js` (режим снимка `?shot=1`), `css/workshop.css` (правило `html.shot`)
- Create: `assets/compositions/{sofi,emotions,nezhnost,nezhnost-krasota}.webp`, `tools/prep-compositions.mjs`

**Interfaces:**
- Consumes: `SHOP.presets[i].thumb` (задача 2), существующий `?stand=<i>` в `js/app.js:54`.
- Produces: четыре webp 240×300 на фоне цвета карточки полки (`#FBF4EE`).

- [ ] **Step 1:** `?shot=1` добавляет `html.shot`: всё, кроме `#stage3dCanvas`, скрыто, фон страницы `#FBF4EE`, сцена квадратом 600×750 без студийного фона. Только CSS + одна строка в `app.js`.
- [ ] **Step 2:** через Playwright MCP для каждого `i` от 0 до 3: `browser_navigate http://localhost:8042/?stand=<i>&splash=0&shot=1`, дождаться отрисовки голов, `browser_take_screenshot` элемента canvas в `/private/tmp/claude-501/s/669499980032/scratchpad/comp-<i>.png`.
- [ ] **Step 3:** `tools/prep-compositions.mjs <in.png> <out.webp>` — sharp: обрезать пустые поля (`trim`), вписать в 240×300, webp quality 82. Прогнать четыре файла.
- [ ] **Step 4:** показать пользователю четыре миниатюры рядом (одно изображение); при «не похоже» подправить числа стеблей в задаче 2 и переснять.

### Task 4: Порядок полки и ярлык ведра

**Files:**
- Modify: `js/workshop.js` (`shelfSections`, `bucketHtml`), `tests/workshop.test.js`

**Interfaces:**
- Produces: `SHELF_ORDER` — `['compositions','roses','lush','tulips','field','green','other','wrap','ribbon','gifts','card']`; `shelfOrder(flowerSections: {key}[]) => string[]` — порядок ключей разделов полки: композиции, затем группы цветов как есть, затем `wrap, ribbon, gifts, card`. `bucketHtml(item, art, priceText)` — без `.ws-badge` и `.ws-minus`; ярлык `<span class="ws-tag"><b>Роза красная</b><small>900 ₸</small><i>× 25</i></span>`, `<i>` только при `n > 0`; `aria-label` прежний.

- [ ] **Step 1: тесты** (заменить тест «a bucket shows a badge and a minus…»):
```js
test('a picked bucket shows its count on the paper tag, no badge, no minus', () => {
  const h = bucketHtml({kind:'rose_red', name:'Роза красная', n:25, canAdd:true}, '<i></i>', '900 ₸');
  assert.match(h, /class="ws-tag"[^]*Роза красная[^]*900 ₸[^]*× 25/);
  assert.doesNotMatch(h, /ws-badge|ws-minus/);
});
test('an unpicked bucket has no count', () =>
  assert.doesNotMatch(bucketHtml({kind:'daisy', name:'Ромашка', n:0, canAdd:true}, '', '500 ₸'), /×/));
test('the shelf runs compositions, the flower groups, then wrap, ribbon, gifts, card', () =>
  assert.deepEqual(shelfOrder([{key:'roses'},{key:'green'}]), ['compositions','roses','green','wrap','ribbon','gifts','card']));
```
- [ ] **Step 2:** `node --test tests/workshop.test.js` → новые FAIL.
- [ ] **Step 3:** реализовать в `js/workshop.js`, экспортировать `shelfOrder` (и в `module.exports`).
- [ ] **Step 4:** тесты → PASS.

### Task 5: Одна полка вместо вкладок и шторки

**Files:**
- Modify: `index.html:98-160` (панель), `js/app.js` (вкладки, фильтры, шторка, `renderShelf`, пресеты), `css/workshop.css`
- Create: `tests/markup-ids.test.js`

**Interfaces:**
- Consumes: `shelfOrder`, новый `bucketHtml` (задача 4), `SHOP.presets[].thumb` (задача 2).
- Produces: `<div class="shelf" id="shelf">` с разделами `<section class="shelf-sec" data-sec="<key>" aria-label="…"><p class="shelf-label">…</p>…</section>` в порядке `shelfOrder`; внутри прежние контейнеры с прежними id: `#presets`, `#catalog`, `#wraps`, `#ribbons`, `#gifts`, `#cardMode`/`#cardField`. `#tabs`, `.tabpanel`, `#flowerFilters`, `#sheetHandle` удалены.

- [ ] **Step 1: тест** `tests/markup-ids.test.js`: собрать все `$('<id>')` и `getElementById('<id>')` из `js/app.js`, `js/workshop-ui.js`, `js/tilt-ui.js` — каждый id есть в `index.html` как `id="<id>"`. Запустить до правок → PASS; он страхует шаги ниже.
- [ ] **Step 2:** `index.html`: вкладки и `tabpanel` заменить одним `#shelf`; заголовки разделов — `.shelf-label` («Композиции», названия групп цветов, «Бумага», «Лента», «Подарки», «Открытка»). Карточка композиции: `<button class="combo" data-preset="i"><img src="thumb" alt=""><b>name</b><small>цена</small></button>`.
- [ ] **Step 3:** `js/app.js`: удалить `TABS`/`showTab`/обработчики `#tabs` и `data-goto`; `flowerFilter` всегда `'all'`, `renderFilters` удалить; в режиме `workshop` секции цветов рендерятся в `#catalog` как разделы полки (каждая группа — своя `.shelf-sec` с ярлыком); `initSheet` не вызывать при `CATALOGUE === 'workshop'` (`sheet` = `null`, все `sheet.` → `sheet?.`); открытка: нажатие на раздел «Открытка» раскрывает `#cardField` во всплывающем окне, как `openPop` в `workshop-ui.js`. Режим `list` (`?catalogue=list`) — те же разделы столбиком, без горизонтальной прокрутки.
- [ ] **Step 4:** `css/workshop.css`: `.shelf` — один ряд `display:flex; overflow-x:auto; scroll-snap-type:x proximity`, разделы встык, ярлык раздела рукописной подписью над первым предметом; высота полки на 375×812 — один ряд вёдер целиком. Без капсул, чипов и кругов. На ширине ≥ 960 px та же схема: букет по центру на небе, полка во всю ширину внизу (снять двухколоночную раскладку `.builder` из `atelier.css` для `html[data-catalogue="workshop"]`).
- [ ] **Step 4a:** тост композиции: кнопка «Вернуть мой букет» вместо «Вернуть» при замене композицией (`applyPreset` → `replaceWithUndo`, текст кнопки `#undo` задаётся там же).
- [ ] **Step 5:** `npm test` → только 3 известных падения (включая `tests/markup-ids.test.js`, `tests/scripts.test.js`, `tests/webgl-default.test.js`; если они проверяли вкладки — поправить под полку).

### Task 6: Кнопки столбиком, подпись, бирка, медная кнопка

**Files:**
- Modify: `index.html` (сцена и бывшая `#bar`), `js/app.js` (`renderBar`, `renderStatus`, обработчики `#toOrderSum`/`#waBar`), `js/workshop.js` (`orderCta`), `tests/workshop.test.js`, `css/workshop.css`, `css/vverx.css`

**Interfaces:**
- Produces: `.stage-rail` — столбик у правого края сцены: `#views` (две кнопки-значка), `#realBtn` (значок без подписи, подпись в `title`/`aria-label`), `#tiltBtn`, `#shuffle`, `#clear`. `.stage-caption` под букетом: `#countPill`, `#sizePill`, `#status` одной строкой текста без подложек. `#priceTag` (`<button>`) — бирка у букета с суммой, открывает заказ; заменяет `#toOrderSum`. `#toOrder` — одна кнопка во всю ширину под полкой, и на компьютере тоже (`#waBar` удалён). `orderCta(empty: boolean) => {text: string, disabled: boolean}` — `'Добавьте цветы'`/`true` или `'Заказать в WhatsApp'`/`false`.

- [ ] **Step 1: тест**
```js
test('the order button waits for flowers', () => assert.deepEqual(orderCta(true), {text:'Добавьте цветы', disabled:true}));
test('the order button names WhatsApp', () => assert.deepEqual(orderCta(false), {text:'Заказать в WhatsApp', disabled:false}));
```
→ FAIL → реализовать в `js/workshop.js` → PASS.
- [ ] **Step 2:** разметка и `app.js`: `renderBar` пишет сумму в `#priceTag` (скрыт при пустом букете) и `orderCta` в `#toOrder`; все обращения к `toOrderSum`/`barTotal`/`barMeta`/`waBar` перевести на `#priceTag`/`#toOrder` (тест задачи 5 ловит забытые); `renderStatus` выводит баннеры как `<span class="line …">` без значков-капсул; `#status` переехал в `.stage-caption`.
- [ ] **Step 3:** CSS: значки тонкие, без кружков-подложек, столбик с отступом от `safe-area`; бирка — бумажный ярлык на нитке (медная обводка, Cormorant Garamond), привязан к нижнему левому краю букета; `#toOrder` — медь `#99531F`, во всю ширину, высота ≥ 48 px. Тёмной полосы нет.
- [ ] **Step 4:** `npm test` → только 3 известных падения.

### Task 7: Проверка глазами

**Files:** только правки CSS/JS по найденному.

- [ ] **Step 1:** хэш `js/app.js` на `http://localhost:8042` = на диске.
- [ ] **Step 2:** снимки 375×812, 320×640, 1280×800 (`?splash=0`) и снимок конца заставки (`?splash=1`); консоль без ошибок.
- [ ] **Step 3:** пройти Review Focus 1–5 и вручную: нажатие и перетаскивание из ведра, долгое нажатие «− n +», «Вернуть», «Показать вживую», «Сверху», перемешать, очистить, подарок, бумага, лента, открытка с текстом, экран заказа и назад.
- [ ] **Step 4:** покачивание «оживить» и прокрутка полки — `?fps=1`, около 60 кадров/с в видимой панели.

### Task 8: Показать пользователю и закоммитить на ветке

- [ ] **Step 1:** показать пользователю снимки 375×812 и 1280×800, четыре миниатюры и строку `ℹ tests … pass … fail 3`.
- [ ] **Step 2:** после «да»: `git add -A` (кроме `.claude/`), `git commit` (сообщение `feat: Vverx builder as one florist shelf on the splash sky` — это завершит и слияние `main`).

### Task 9: Выкладка в `main` без питча и истории

- [ ] **Step 1:** `git fetch origin && git worktree add -b feat/vverx-site ../vverx-site origin/main`.
- [ ] **Step 2:** в `vverx-site`: `git checkout feat/vverx-main -- .` затем `git rm -r --cached docs/pitch` и удалить папку; `git diff --cached --stat origin/main` — нет `docs/pitch`, нет `.claude/`, нет `.impeccable/` (если не нужен сайту).
- [ ] **Step 3:** `npm test` в `vverx-site` → только 3 известных падения. Показать пользователю итог и ждать «да» на публикацию.
- [ ] **Step 4:** один коммит `feat: Vverx Flowers site: splash, sky and the florist shelf`; `git log origin/main..HEAD --oneline` — ровно одна строка; `git ls-tree -r HEAD --name-only | grep docs/pitch` — пусто.
- [ ] **Step 5:** `git push -u origin feat/vverx-site`, PR в `main`, привязать PR (`ccd_pr`), после «да» пользователя — слить; дождаться `pages build and deployment` (`gh run list`), сверить хэш `index.html` на сайте с `main`, дать ссылку https://shredder-industry.github.io/bouquet-constructor/.
- [ ] **Step 6:** обновить handoff (`docs/handoff/`) коротко: Vverx теперь основной сайт, где лежит разбор питча (локальная `demo/vverx`), что осталось (шаг 2: картинки рулонов, катушек, открытки).
