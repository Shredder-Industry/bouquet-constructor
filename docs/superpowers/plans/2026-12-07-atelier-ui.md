# «Ателье» — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** перекрасить и переоформить всю оболочку конструктора в стиль «Ателье» новым слоем `css/atelier.css`, не трогая сцену и поведение.

**Architecture:** `app.css` остаётся каркасом (раскладка, шторка, отступы под баннеры). `css/atelier.css` подключается после него
вместо `css/boutique.css` и задаёт токены и облик компонентов. JS не меняется. Структурные гарантии проверяет `node:test`,
внешний вид — скриншоты в браузере.

**Tech Stack:** статичные HTML/CSS, Google Fonts (Tenor Sans, Inter Tight, Cormorant Garamond для заставки), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-atelier-ui-design.md`

## Global Constraints

- Токены: `--bg #FAF6F0`, `--surface #FFFCF7`, `--surface2 #F1E9DE`, `--peony #EBC3B8`, `--peony-soft #F6E2DB`, `--sage-soft #E3E8DE`,
  `--stem #1E3A2F`, `--terra #A8502F`, `--text #1E2A24`, `--text2 #5F6761`, `--line #E6DDD1`, `--line-strong #CFC2B2`.
- Шрифты: `--f-head:"Tenor Sans"`, `--f-ui:"Inter Tight"`; у `#splash` своя `--f-head` = Cormorant Garamond.
- Лепестковый угол: `--r-leaf: 22px 22px 22px 4px` (крупный вариант `30px 30px 30px 6px`). Только рама и холст сцены,
  миниатюры, капсула заказа, чек, `.sel-bar`, поле открытки, окно «вживую».
- Анимации: только `transform` и `opacity`, `--ease: cubic-bezier(.22,1,.36,1)`, 160–320 мс.
- Не трогать: `js/**`, `css/splash.css`, правила `app.css` с `touch-action`, числа 58 / 40 / 104 / 150, строки `.tilt-btn`.
- Поля ввода ≥ 16 px. Контраст текста ≥ 4.5 : 1.
- Тесты: не больше пяти падений из базовой линии (геометрия упаковки ×3, тайминги ×2).

## Review Focus

- Телефон 320 px: переключатель вида, кнопки инструментов и «вживую» помещаются в одну строку над рамой.
- Пустой букет: подсказка на сцене читается на пионовой раме, «Заказать» выключена и видно, что выключена.
- Шторка в положении «открыта» и «свёрнута»: капсула заказа не наезжает на список, `--bar-h` совпадает с высотой `.bar`.
- Длинное название цвета или букета (например «Листья (питтоспорум)»): переносится, не ломает строку со степпером.
- Фокус с клавиатуры на тёмной капсуле и на пионовой раме виден (не тот же зелёный на зелёном).

---

### Task 1: Слой темы, токены и шрифты

**Files:**
- Create: `css/atelier.css`
- Delete: `css/boutique.css`
- Modify: `index.html` (строка шрифтов и `<link>` на тему)
- Test: `tests/atelier-css.test.js`

**Interfaces:**
- Produces: токены из Global Constraints, `--r-leaf`, `--r-leaf-lg`, ключевые кадры `pop`, `bump`, `roll`, `breathe`, `panel-in`.

- [ ] **Step 1: Тест** `tests/atelier-css.test.js`:
  - `index.html` подключает `css/atelier.css` после `css/app.css` и не подключает `boutique.css`;
  - шрифты в `index.html` содержат `Tenor+Sans`, `Inter+Tight`, `Cormorant+Garamond` и не содержат `Great+Vibes`;
  - в `atelier.css` у `:root` все токены из Global Constraints с этими значениями;
  - в `atelier.css` у `#splash` задана `--f-head` с `Cormorant`;
  - в `atelier.css` нет `font-size` меньше 16 px у правил с `textarea`/`input`;
  - в `atelier.css` в `transition` и `@keyframes` не анимируются `width`, `height`, `top`, `left`, `margin`, `padding`.
- [ ] **Step 2:** `node --test tests/atelier-css.test.js` → FAIL (нет файла).
- [ ] **Step 3:** создать `atelier.css` с токенами, шрифтами, базой (`body`, `.display`, `.btn`, `.icon-btn`, нажатие `.96`)
  и ключевыми кадрами. Поправить `index.html`, удалить `boutique.css`.
- [ ] **Step 4:** тест → PASS, `npm test` → ≤ 5 падений.
- [ ] **Step 5:** коммит `feat: atelier theme layer, tokens and fonts`.

### Task 2: Сцена и всё поверх неё

**Files:** Modify: `css/atelier.css`.

- [ ] Пионовая рама `.stage`, холст с `--r-leaf`. Переключатель и иконки в молочном, активное зелёным, `.tilt-btn[aria-pressed=true]`
  зелёная. Таблички `.pill` на раме Tenor в верхнем регистре без подложки. `.sel-bar` молочная с лепестковым углом,
  «Убрать» терракотой. `.empty-note`, `.stage-error`. Баннеры `ok` / `warn` / `err` / `info`, высоты не менять.
- [ ] Проверка: скриншоты 375 и 320 px (Review Focus 1, 2, 5), консоль без новых ошибок.
- [ ] Коммит `feat: atelier stage frame and overlays`.

### Task 3: Шторка, вкладки, каталог

**Files:** Modify: `css/atelier.css`.

- [ ] Шторка и ручка, вкладки-пилюли и терракотовый `.tab-n`, чипсы, `.badge`, `.list-label`. Строки без рамок, `.thumb`
  с чередованием тонов через `nth-child(3n+…)`, `.row-item.on` с терракотовой точкой. `.add` с заливкой при наведении,
  степпер «−» льняной, «+» зелёный. `.list-empty`.
- [ ] Проверка: скриншот 375 px вкладки «Цветы» с выбранными цветами (Review Focus 4), шторка «открыта» и «свёрнута» (3).
- [ ] Коммит `feat: atelier sheet, tabs and catalog`.

### Task 4: Готовые букеты, оформление, открытка

**Files:** Modify: `css/atelier.css`.

- [ ] `.combos`: первый `.combo` на всю ширину (`grid-column:1/-1`), остальные в две колонки; пионовая шапка `.cthumbs`,
  `.tag` терракотой, выбранный обведён зелёным. `.opt` и `.rib`. `.seg.wide`, поле открытки, фразы.
- [ ] Проверка: скриншоты этих трёх вкладок на 375 px.
- [ ] Коммит `feat: atelier presets, wrap and card tabs`.

### Task 5: Капсула заказа, экран заказа, шапка, окно, тост, десктоп

**Files:** Modify: `css/atelier.css`.

- [ ] `.bar` полной ширины, капсула — `::before` с `--r-leaf-lg`, сумма Tenor, CTA пионовая. Экран заказа: чек, итог,
  сообщение, действия; убрать мелкую надпись капсом над заголовком только стилем (без правки разметки): сделать её
  обычной строкой текста. Шапка на десктопе: знак «SANA», шаги, кнопка флористу. `.real-dialog`, `.toast`. Правила
  `@media (min-width:960px)` для панели и капсулы.
- [ ] Проверка: скриншоты 1440 × 900 (конструктор и экран заказа) и 375 px (экран заказа).
- [ ] Коммит `feat: atelier order bar, order view and desktop`.

### Task 6: Итоговая проверка и PR

- [ ] `npm test` → ≤ 5 падений, те же, что в базовой линии.
- [ ] Скриншоты: 375 × 812, 320 × 640, 1440 × 900; «оживить» включается; консоль без новых ошибок.
- [ ] Push `feat/atelier-ui`, PR в `main` с описанием, базой (#33), скриншотами и тест-планом. Мерж и деплой — только после «да».
