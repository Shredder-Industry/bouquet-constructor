# WebGL-букет, этап 3 (анимации, снимок, мелочи) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** на сцене `?engine=webgl` цветы появляются, уходят и переезжают плавно, бутон и хвосты ленты качаются;
снимок для «Показать вживую» — весь букет 3:4 768×1024; понятный экран при сбое загрузки; мелочи ревью этапов 1–2.

**Architecture:** вся анимация — внутри сцены: чистый модуль движения `js/stage3d/tween.js` (без three.js, тесты в Node)
считает, где каждая головка «сейчас»; `stage.js` каждый кадр рисует головки и стебли по нему, бумагу и тени
пересобирает один раз. Раскладка и состояние приложения не меняются. Кадр снимка — чистая функция в `js/stage-size.js`.

**Tech Stack:** vanilla JS без сборщика, three.js (вендорено), node:test.

**Spec:** `docs/superpowers/specs/2026-12-04-bouquet-webgl-stage3-design.md` (на основе дизайнов этапов 1 и 2 в той же папке).

## Global Constraints

- Ветка `feat/bouquet-webgl-stage3` от `main` (d04344a). PR с merge-коммитом.
- Только `?engine=webgl`; обычный режим и `?engine=3d` не меняются, все существующие тесты зелёные.
- `prefers-reduced-motion: reduce` — никаких анимаций: всё сразу на месте (функция `reducedMotion()` в `stage.js`).
- Анимации: пружинка с лёгким перелётом, 0.5–0.7 с; несколько новых цветов — с задержкой друг за другом, весь переход
  готового букета или «Перемешать» ≤ 1.5 с.
- Первое открытие, сохранённый букет, ссылка — без анимации; «Отменить» — с анимацией.
- Снимок: PNG **768×1024** (3:4), белый фон, весь букет от макушки до низа стеблей; горизонтальный угол — как у камеры
  клиента, наклон — как у вида «Сбоку» (`SIDE_DIR`).
- Экран сбоя: текст «Не удалось показать 3D-макет. Состав и заказ работают», кнопка «Попробовать снова».
- ≥ 45 кадров/с во время анимаций на 51 стебле на уровне, который сайт выбрал сам.
- Новые верхнеуровневые имена классических скриптов — с префиксом файла (`tests/scripts.test.js`).

## Review Focus

1. Клик «Добавить» 5 раз быстро подряд: каждый новый цветок растёт, уже растущие не прыгают в начало. Тест —
   задача 4 (`tweenPlan` с прерванной дорожкой).
2. Перетаскивание бутона во время чужой анимации: бутон под пальцем, не «догоняет». Проверка в браузере — задача 5.
3. Удаление последнего цветка (букет пустеет): уходящая головка уплывает, сцена не падает, кадр не прыгает в 0.
   Тест — задача 4 (план из одного уходящего), браузер — задача 5.
4. Снимок во время анимации: на PNG конечный букет. Проверка в браузере — задача 3/5.
5. «Попробовать снова» после сбоя, когда сеть вернулась: сцена появляется, кнопка «Показать вживую» снова активна.
   Проверка в браузере — задача 2.

---

### Task 1: Мелкие правки чистых функций

**Files:**
- Modify: `js/stage-size.js`, `js/stage3d/heads.js` (`FILLER_WIDEN` из `STAGE_SIZE_FILLER_WIDEN`), `js/stage3d/look-keys.js`,
  `js/scene3d.js` (`steepen`)
- Test: `tests/stage-size.test.js`, `tests/look-keys.test.mjs`, `tests/scene3d.test.js`

**Interfaces:**
- Produces: `STAGE_SIZE_FILLER_WIDEN = 1.4` (экспорт и глобал); `stageSizeOf` использует его для зелени;
  `lookOfWrap(key, wraps)`: ключ из каталога без стиля → `{key, color: wraps[key].front, ...WRAP_STYLE.white}`;
  ключ не из каталога → первая упаковка каталога со стилем, иначе первая с `front` (стиль `white`), иначе `null`;
  `steepen` ограничивает наклон зелени `tiltMax + PHYS_FILLER_RIM` (6°).

- [ ] **Step 1: Write the failing tests**

```js
// tests/stage-size.test.js
test('greenery is measured as wide as it is drawn (1.4)', () => {
  const L = { R: 100, heads: [{ kind: 'lavender', head: { x: 0, y: 200, z: 0 }, size: 40, filler: true }] };
  assert.equal(stageSizeOf(L, kinds, 0).topY, 200 + 40 * 1.4 / 2);
});
// tests/look-keys.test.mjs
test('a catalogue wrap without a style keeps its own colour', () => {
  assert.equal(lookOfWrap('gold', { ...wraps, gold: { front: '#D4AF37' } }).color, '#D4AF37');
});
test('without white in the shop an unknown key falls back to the first styled wrap', () => {
  assert.equal(lookOfWrap('lace', { kraft: { front: '#C8A276' } }).key, 'kraft');
});
// tests/scene3d.test.js
test('steepen keeps greenery within tiltMax + 6', () => {
  const s = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
  const out = s.steepen([{ id: 1, kind: 'rose_red', az: 0, tilt: 70, rot: 0, manual: false },
    { id: 2, kind: 'eucalyptus', az: 90, tilt: 88, rot: 0, manual: false }]);
  assert.ok(out.find(x => x.id === 2).tilt <= 74);
});
```

- [ ] **Step 2:** `npm test` — FAIL (три новых).
- [ ] **Step 3:** реализовать (фильтр `filler` в `stageSizeOf`; `heads.js` берёт `FILLER_WIDEN` из глобала внутри
  `createHeads` — см. задачу 2; новый вид `lookOfWrap`; в `steepen` после масштаба `Math.min(tilt, tiltMax + 6)` для зелени).
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** `git commit -m "fix: greenery measured as drawn; a wrap without a style keeps its colour; steepen caps greenery"`

### Task 2: Надёжность сцены и экран сбоя

**Files:**
- Modify: `js/stage3d/boot.js`, `js/stage3d/heads.js`, `js/stage3d/looks.js`, `js/stage3d/wrap.js`, `js/stage3d/stage.js`,
  `js/app.js`, `index.html`, `css/app.css`

**Interfaces:**
- Produces:
  - `boot.js`: при ошибке импорта — событие `stage3d-failed`; `window.stage3dRetry()` повторяет импорт
    (`import('./stage.js?retry=' + n)`) и при успехе шлёт `stage3d-ready`.
  - `app.js`: `whenStage3d()` отклоняется по `stage3d-failed`; при отказе или исключении `createStage3d` (нет WebGL) —
    показывает `<div id="stageError">` поверх места сцены: «Не удалось показать 3D-макет. Состав и заказ работают» и
    `<button id="stageRetry">Попробовать снова</button>`; «Показать вживую» (`realBtn`, `realBtnOrder`) недоступны, пока
    сцены нет; повтор — `stage3dRetry()` и заново `createStage3d`.
  - `heads.js`: глобалы (`BLOOM_CUT_*`, `STAGE_SIZE_*`) читаются внутри `createHeads`, не при импорте; флаг `disposed`:
    модель, догрузившаяся после `dispose()`, сразу освобождается; после загрузки модели вид перерисовывается, если его
    меш на другой модели, чем `modelFor(kind)` (смена уровня).
  - `looks.js`: `createLooks() → {paperMaterial(look), ribbonMaterial(look), dispose()}` — кэш свой у каждой сцены;
    `wrap.js` создаёт свой.
  - `stage.js`: `setView` сначала вызывает `applyPending()`.

- [ ] **Step 1:** браузер, до правки: заблокировать `js/stage3d/stage.js` (DevTools → Network → block) — видно вечное
  «Макет ещё загружается»; записать.
- [ ] **Step 2:** реализовать.
- [ ] **Step 3:** браузер: с блоком — экран сбоя, заказ открывается, «Показать вживую» неактивна; снять блок →
  «Попробовать снова» → сцена появилась, кнопка активна (Review Focus 5); без блока всё как раньше; смена уровня с
  новым видом в букете — модель нового уровня (`?fps=1` показывает уровень); `npm test` — PASS.
- [ ] **Step 4:** `git commit -m "fix: a stage that fails to load says so and can retry; robust dispose and level swaps"`

### Task 3: Снимок 3:4 всего букета

**Files:**
- Modify: `js/stage-size.js` (`reach` в результате, `stageSizeShot`), `js/stage3d/stage.js` (`snapshot`), `js/app.js`
  (`SNAPSHOT_WIDTH` → размер кадра)
- Test: `tests/stage-size.test.js`

**Interfaces:**
- Produces:
  - `stageSizeOf(...)` возвращает ещё `reach` (единицы сцены: самая дальняя от оси точка головки).
  - `stageSizeShot(size, { fovDeg, aspect, margin }) → { targetY, dist }`: цель — середина `topY..footY`;
    `dist = max(H / 2 × margin / tan(fov/2), reach × margin / (tan(fov/2) × aspect))`, `H = topY − footY`.
  - `STAGE_SIZE_SHOT = { width: 768, height: 1024, margin: 1.08 }`.
  - `stage.snapshot()` (без аргумента): отдельная камера `PerspectiveCamera(FOV, 3/4)`, направление — азимут камеры клиента
    + наклон `SIDE_DIR`; рендер 768×1024 на белом; анимации на время снимка доводятся до конца.
    `app.js`: `capture: () => webgl.snapshot()`.

- [ ] **Step 1: Write the failing tests**

```js
test('the shot fits the whole height when the bouquet is tall', () => {
  const s = stageSizeShot({ topY: 200, footY: -400, reach: 100 }, { fovDeg: 30, aspect: .75, margin: 1 });
  assert.equal(s.targetY, -100);
  assert.ok(Math.abs(s.dist - 300 / Math.tan(15 * Math.PI / 180)) < 1e-6);
});
test('the shot fits the width when the bouquet is wide', () => {
  const s = stageSizeShot({ topY: 100, footY: -100, reach: 300 }, { fovDeg: 30, aspect: .75, margin: 1 });
  assert.ok(Math.abs(s.dist - 300 / (Math.tan(15 * Math.PI / 180) * .75)) < 1e-6);
});
test('stageSizeOf gives the reach in scene units', () => { /* «Нежный»: reach × CM_PER_UNIT × 2 ≈ diameterExactCm (wrapPad 0) */ });
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** `npm test` — PASS; браузер на 375 px и десктопе, виды «Сбоку» и «Сверху»: `stage3d-check.html` →
  «Снимок» — 768×1024, весь букет со стеблями, на белом.
- [ ] **Step 5:** `git commit -m "feat: the live-photo snapshot is the whole bouquet, 3:4, from the customer's side"`

### Task 4: Модуль движения (чистый)

**Files:**
- Create: `js/stage3d/tween.js` (ES-модуль без three.js)
- Test: `tests/tween.test.mjs`

**Interfaces:**
- Produces:
  - `TWEEN = { growMs: 650, moveMs: 520, leaveMs: 420, staggerMs: 45, maxTotalMs: 1500 }`.
  - `tweenSpring(t) → number` — 0→1 с перелётом (как `cubic-bezier(.34,1.56,.64,1)`), `tweenEase(t)` — без перелёта.
  - Положение головки — `{ head: {x,y,z}, dir: {x,y,z}, size, scale }`.
  - `tweenPlan(shown: Map<id, Pose>, next: Map<id, Pose>, now, { tieY, still: id|null }) → Map<id, Track>`;
    `Track = { from: Pose, to: Pose, start, ms, kind: 'grow'|'move'|'leave' }`: новый — `grow` от банта (`head` в
    `(0, tieY, 0)`, `scale 0`); исчезнувший — `leave` к `head` выше на 0.3 его размера, `scale 0`; остальные — `move`
    от показанного положения; `still` (перетаскиваемый) — без дорожки. Задержки роста — `staggerMs × i`, обрезанные так,
    чтобы последний закончил ≤ `maxTotalMs`.
  - `tweenAt(track, now) → { pose, done }`; `tweenShown(tracks, now) → Map<id, Pose>` (для прерывания — новое изменение
    стартует с видимых положений).
  - `tweenSway(t, amp) → number` — затухающее покачивание (радианы), 0 при `t ≥ 1`.

- [ ] **Step 1: Write the failing tests**

```js
test('a new head grows from the tie', () => {
  const plan = tweenPlan(new Map(), new Map([[1, pose(0, 200, 0)]]), 0, { tieY: -80, still: null });
  assert.equal(plan.get(1).kind, 'grow');
  assert.deepEqual(tweenAt(plan.get(1), 0).pose.head, { x: 0, y: -80, z: 0 });
  assert.equal(tweenAt(plan.get(1), 0).pose.scale, 0);
  assert.equal(tweenAt(plan.get(1), 10000).done, true);
});
test('a removed head leaves upwards and shrinks to nothing', () => { /* kind 'leave', end scale 0, end y > start y */ });
test('an interrupted grow restarts from where it is seen, not from the tie', () => {
  const a = tweenPlan(new Map(), new Map([[1, pose(0, 200, 0)]]), 0, { tieY: -80, still: null });
  const seen = tweenShown(a, 300);
  const b = tweenPlan(seen, new Map([[1, pose(10, 200, 0)]]), 300, { tieY: -80, still: null });
  assert.deepEqual(tweenAt(b.get(1), 300).pose, seen.get(1));
});
test('the dragged head has no track', () => { /* still: 1 → plan has no key 1 */ });
test('51 new heads all finish within 1.5 s', () => { /* max(start + ms) − now ≤ 1500 */ });
test('the spring overshoots and settles at 1', () => { /* some t in (0,1) gives > 1; tweenSpring(1) === 1 */ });
test('the sway dies out', () => { /* tweenSway(1, .1) === 0; |tweenSway(.1, .1)| > 0 */ });
test('the last head leaving: one leave track, nothing else', () => { /* Review Focus 3 */ });
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** реализовать.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** `git commit -m "feat: a pure motion planner for the WebGL stage"`

### Task 5: Анимации на сцене

**Files:**
- Modify: `js/stage3d/stage.js`, `js/stage3d/heads.js` (рисует данные положения, у головки `scale`), `js/stage3d/wrap.js`
  (`setStems(heads, R, footY)` отдельно от бумаги)

**Interfaces:**
- Consumes: `tween.js` (задача 4).
- Produces:
  - `heads.set(heads, rotOf, selectedId)` принимает у головки необязательный `scale` (размер × scale);
  - `wrap.set(heads, R, footY)` строит бумагу и бант; `wrap.setStems(heads, R, footY)` — только матрицы стеблей;
  - `stage`: при новом букете — бумага один раз под конечный букет, дорожки `tweenPlan` от показанных положений
    (первый показ и `reducedMotion()` — без дорожек), каждый кадр пока есть дорожки: `heads.set` + `wrap.setStems`
    по `tweenShown`, `markDirty`; когда все `done` — конечный букет, `shadowMap.needsUpdate`, пол (`world.fit`).
    Камера к новому кадру — тем же временем (`moveMs`), правило зума этапа 2 сохраняется. Перетаскиваемый бутон —
    `still`. Выбор лучом — по нарисованному.

- [ ] **Step 1:** реализовать.
- [ ] **Step 2:** браузер `?engine=webgl`: добавить / убрать / «Перемешать» / готовый букет / перетащить и отпустить /
  «Отменить» — движения как в спеке; Review Focus 1–4; `prefers-reduced-motion` (эмуляция) — всё сразу; первое
  открытие и ссылка — без анимации; консоль чистая; `npm test` — PASS.
- [ ] **Step 3:** `git commit -m "feat: flowers grow, leave and glide on the WebGL stage"`

### Task 6: Покачивание бутона и хвостов ленты

**Files:**
- Modify: `js/stage3d/stage.js`, `js/stage3d/heads.js` (необязательный `sway` у головки — поворот вокруг её основания),
  `js/stage3d/wrap.js` (`swayTails(angle)` — хвосты вокруг узла банта; хвосты — отдельные меши `wrapGeomBow`, части 2 и 4)

**Interfaces:**
- Consumes: `tweenSway` (задача 4).
- Produces: отпущенный бутон качается ~1 с (амплитуда ~4°); хвосты — ~1.2 с (~6°) после вставки, удаления, отпускания;
  без `reducedMotion`; тени не пересчитываются ради покачивания.

- [ ] **Step 1:** реализовать.
- [ ] **Step 2:** браузер: отпустить бутон — качается и замирает; добавить цветок — хвосты качнулись; reduced motion —
  нет; `npm test` — PASS.
- [ ] **Step 3:** `git commit -m "feat: a dropped bud and the ribbon tails sway"`

### Task 7: Камера и тени

**Files:**
- Modify: `js/stage-size.js` (`stageSizeKeepZoom`), `js/stage3d/stage.js` (`resize`), `js/stage3d/world.js` (`fit`)
- Test: `tests/stage-size.test.js`

**Interfaces:**
- Produces: `stageSizeKeepZoom(was, prevFit, nextFit) → number` = `nextFit × was / prevFit` (при `prevFit` 0 — `nextFit`);
  `resize` сохраняет приближение клиента в этой доле; `world.fit(R, footY, topY)` — цель солнца в середине высоты, коробка
  тени по ширине `SHADOW_SPAN × R`, по высоте — до `topY..footY` (не раздувается во все стороны).

- [ ] **Step 1: Write the failing test**

```js
test('a zoom of half the fit stays half after a resize', () => assert.equal(stageSizeKeepZoom(400, 800, 1000), 500));
test('no previous fit: the new fit', () => assert.equal(stageSizeKeepZoom(0, 0, 1000), 1000));
```

- [ ] **Step 2:** `npm test` — FAIL. **Step 3:** реализовать. **Step 4:** `npm test` — PASS; браузер: приблизить, повернуть
  окно (resize) — приближение то же; тени головок чёткие, как на этапе 1 (скриншот «Нежного» до/после).
- [ ] **Step 5:** `git commit -m "fix: a resize keeps the customer's zoom; the shadow box fits the bouquet"`

### Task 8: Перекрытия после перестановки и проверка этапа

- [ ] **Step 1:** браузер: «Нежный», «Классика», 51 стебель — перетащить и отпустить 10 бутонов, смотреть перекрытия
  головок; если есть — поднять `LOCAL_ROUNDS` в `js/scene3d.js` (тест `settle` для 25 стеблей ≤ 4 мс должен остаться
  в силе), записать решение.
- [ ] **Step 2:** `npm test` — PASS; браузер: обычный режим и `?engine=3d` без изменений; заказ работает.
- [ ] **Step 3:** ревью всей ветки (свежий ревьюер), исправления, PR в `main` с merge-коммитом.
- [ ] **Step 4:** попросить пользователя: iPhone, `?engine=webgl&fps=1`, 51 стебель — анимации ≥ 45 кадров/с, на глаз.
