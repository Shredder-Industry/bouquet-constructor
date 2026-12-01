# Объёмный букет, этап 1: модель, физика, камеры — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** За переключателем `?engine=3d` букет живёт в объёмной модели: стебли из перевязки в 3D, головки расталкивают друг друга, «сбоку» (камера 40°) и «сверху» — две камеры одной модели; старая сцена остаётся по умолчанию.

**Architecture:** Три новых чистых модуля (модель купола, камеры, физика) и `createScene3d`, который даёт тот же интерфейс, что `createScene`, считает раскладку в 3D, проецирует каждую головку в экранные координаты обоих видов и отдаёт рисование старому `createScene` через маленький крючок (экранные координаты и глубина на стебле). `app.js` выбирает сцену по `?engine=3d` и перестаёт сам считать координаты при перетаскивании — это делает сцена.

**Tech Stack:** обычные скрипты без сборки (классические `<script>` в `index.html`, `module.exports` для Node), `node --test` (Node 21+).

**Spec:** `docs/superpowers/specs/2026-11-30-bouquet-3d-design.md` (этап 1 из «Порядок работ»). Прототип с проверенными константами: `docs/mockups/dome-3d.html`.

## Global Constraints

- Без сборки и зависимостей; каждый новый модуль работает и в браузере (классический скрипт), и в Node (`module.exports`).
- Верхнеуровневые имена не должны совпадать между скриптами страницы (`tests/scripts.test.js`): у новых модулей префиксы `DOME_`, `CAM_`, `PHYS_` для констант и уникальные имена функций.
- Неизменяемость: функции возвращают новые объекты, вход не меняют.
- Детерминизм: без `Math.random`, `Date.now`, `performance.now` в расчётах; фиксированное число итераций; одинаковый вход → одинаковый выход.
- Камера сбоку: 40° сверху. Перекрытие головок не глубже 15% радиуса меньшей. Предельный наклон стебля 75°.
- Видимость (цель 3 спеки): сверху каждая головка цветка ≥ 60% (51 стебель ≥ 50%); сбоку ≥ 50% для головок, чьё лицо смотрит на камеру (скалярное произведение направления стебля и направления на камеру > 0). Зелень (`filler`) не считается.
- Бюджет: полная раскладка 51 стебля < 100 мс; локальное успокоение при перетаскивании < 4 мс для 25 стеблей (оба — в Node).
- До 51 стебля. Старая сцена по умолчанию работает как раньше: все существующие тесты проходят.
- Упаковка и бант в режиме 3D на этом этапе временные (старые `wrap.js`/`bow.js` по контуру проекции); конус — этап 3. Новые фото и выбор ракурса — этап 2.

## Review Focus

1. **Стебель без `az/tilt` попадает в режим 3D** (старое сохранение в `localStorage` из другого ключа, ссылка v1, только что добавленный стебель) — сцена должна молча перевести его (`fromLegacy`/`arrange`), а не нарисовать в (0,0) или упасть. Тест в Task 4.
2. **Палец уходит за край купола в виде сбоку** — бутон останавливается на краю купола (наклон 75°), не прыгает на заднюю сторону и не даёт `NaN`. Тест в Task 2.
3. **Две головки в одной точке** (один и тот же `az/tilt`, например две ручные) — физика их разводит детерминированно, без `NaN`. Тест в Task 3.
4. **Ссылка из режима 3D открыта у флориста** — ссылка содержит `?engine=3d`, иначе старая сцена её не прочтёт. Тест на сборку ссылки в Task 6 (ручная проверка) и формат v2 в Task 5.
5. **Мусор в ссылке v2** (`az = 1e9`, `tilt = -40`, строки вместо чисел) — `sanitizeBouquet` приводит к допустимому (`az` по модулю 360, `tilt` в 0..75), букет открывается. Тест в Task 5.

---

### Task 1: Модель купола (`js/dome.js`)

**Files:**
- Create: `js/dome.js`
- Test: `tests/dome.test.js`

**Interfaces:**
- Consumes: вид из каталога `{cm: {head, height}, filler?}`.
- Produces:
  - `DOME_LEN_BASE = 250` (единиц сцены при `cm.height = 50`), `DOME_FILLER_LEN = .8`, `DOME_TILT_MAX = 75` (градусы).
  - `domeStemLength(kind) → number` — `DOME_LEN_BASE * sqrt(cm.height / 50)`, у `filler` × `DOME_FILLER_LEN`; без `cm.height` считать 50.
  - `domeDir(az, tilt) → {x, y, z}` — единичный вектор; углы в градусах; `x = sin t·cos a`, `y = cos t`, `z = sin t·sin a` (Y вверх, Z на зрителя; `az = 90` смотрит на камеру сбоку).
  - `domeHead(stem, kind) → {x, y, z}` — центр головки относительно перевязки: `domeDir(stem.az, stem.tilt) × domeStemLength(kind)`.
  - `domeAngles({x, y, z}) → {az, tilt}` — обратное к `domeDir`, `az` в 0..360, `tilt` в 0..180, вектор не обязан быть единичным; для вертикального вектора `az = 0`.

- [ ] **Step 1: Write the failing tests** (`tests/dome.test.js`)

```js
test('a stem standing straight up points along Y', () => {
  assert.deepEqual(round3(domeDir(0, 0)), { x: 0, y: 1, z: 0 });
});
test('az 90 at tilt 90 points at the side camera (+Z)', () => {
  assert.deepEqual(round3(domeDir(90, 90)), { x: 0, y: 0, z: 1 });
});
test('domeAngles inverts domeDir', () => {
  for (const [az, tilt] of [[0, 30], [135, 60], [270, 75], [359, 5]]) {
    const back = domeAngles(domeDir(az, tilt));
    assert.ok(Math.abs(back.az - az) < 1e-6 && Math.abs(back.tilt - tilt) < 1e-6, `${az},${tilt}`);
  }
});
test('stem length grows with the square root of the height; greenery is shorter', () => {
  assert.equal(domeStemLength({ cm: { height: 50 } }), 250);
  assert.equal(Math.round(domeStemLength({ cm: { height: 200 } })), 500);
  assert.equal(domeStemLength({ cm: { height: 50 }, filler: true }), 200);
  assert.equal(domeStemLength({}), 250);
});
test('domeHead is the direction times the stem length', () => {
  const p = domeHead({ az: 0, tilt: 90 }, { cm: { height: 50 } });
  assert.deepEqual(round3(p), { x: 250, y: 0, z: 0 });
});
```
(`round3` — локальная помощница в тесте: округляет каждое поле до 3 знаков, `-0` → `0`.)

- [ ] **Step 2: Run to verify it fails** — `node --test tests/dome.test.js` → FAIL: `Cannot find module '../js/dome.js'`.
- [ ] **Step 3: Implement `js/dome.js`** с сигнатурами из Interfaces; шапка-комментарий в стиле соседних модулей («Pure functions. Classic script, see js/order.js.»); `module.exports` в конце.
- [ ] **Step 4: Run** — `node --test tests/dome.test.js` → PASS.
- [ ] **Step 5: Commit** — `git add js/dome.js tests/dome.test.js && git commit -m "feat: dome model maths for the 3D bouquet"`

---

### Task 2: Камеры (`js/camera.js`)

**Files:**
- Create: `js/camera.js`
- Test: `tests/camera.test.js`

**Interfaces:**
- Consumes: `domeDir`, `domeAngles`, `DOME_TILT_MAX` из Task 1.
- Produces:
  - `CAM_ELEV = 40` (градусы), `CAM_BIND = {x: 200, y: 400}` (перевязка на экране сбоку, как `BIND` в `scene.js`), `CAM_TOP = {x: 200, y: 220, scale: .8}` (центр и масштаб вида сверху; 220 = `TOP_CY` в `scene.js`).
  - `camProject(p, view) → {x, y, z}` — `p` относительно перевязки; `z` — глубина: больше = ближе к камере.
    - `'side'`: `x = CAM_BIND.x + p.x`, `y = CAM_BIND.y − (p.y·cos e − p.z·sin e)`, `z = p.z·cos e + p.y·sin e`, `e = CAM_ELEV`.
    - `'top'`: `x = CAM_TOP.x + p.x·scale`, `y = CAM_TOP.y + p.z·scale`, `z = p.y`.
  - `camToward(view) → {x, y, z}` — единичный вектор на камеру: сбоку `(0, sin e, cos e)`, сверху `(0, 1, 0)`.
  - `camFacing(stem, view) → number` — `dot(domeDir(az, tilt), camToward(view))`.
  - `camScreenToDome(x, y, view, len) → {az, tilt}` — точка экрана → направление стебля длины `len`:
    - `'top'`: план `(px, pz) = ((x − CAM_TOP.x)/scale, (y − CAM_TOP.y)/scale)`; `r = min(hypot, len·sin 75°)`; `py = sqrt(len² − r²)`; `domeAngles`.
    - `'side'`: луч параллелен `−camToward('side')` через точку экрана; пересечь со сферой радиуса `len`, взять ближнюю к камере точку; если луч мимо — ближайшая к лучу точка сферы. Результат с `tilt > 75` прижать к 75 с тем же `az`.
  - `camVisibleShares(heads) → number[]` — `heads = [{x, y, z, r, aspect?}]` в экранных координатах; доля (0..1, до 0.01) точек головки `i` (центр + кольца 0.35/0.7/0.92 по 24 точки, эллипс `r × r·aspect`), не закрытых головками с большей `z` (закрывающий эллипс радиуса `0.95·r`). Тот же подход, что `visibleShare` в `js/layout.js` и в прототипе.

- [ ] **Step 1: Write the failing tests** (`tests/camera.test.js`)

```js
test('the binding projects onto CAM_BIND seen from the side and onto the top centre from above', () => {
  assert.deepEqual(round1(camProject({ x: 0, y: 0, z: 0 }, 'side')), { x: 200, y: 400, z: 0 });
  assert.deepEqual(round1(camProject({ x: 0, y: 0, z: 0 }, 'top')), { x: 200, y: 220, z: 0 });
});
test('from the side a head nearer the viewer is drawn lower and in front', () => {
  const back = camProject({ x: 0, y: 200, z: -100 }, 'side'), front = camProject({ x: 0, y: 200, z: 100 }, 'side');
  assert.ok(front.y > back.y && front.z > back.z);
});
test('camFacing: a stem pointing at the camera faces it, one pointing away does not', () => {
  assert.ok(camFacing({ az: 90, tilt: 60 }, 'side') > 0);
  assert.ok(camFacing({ az: 270, tilt: 70 }, 'side') < 0);
  assert.equal(Math.round(camFacing({ az: 0, tilt: 0 }, 'top') * 1000) / 1000, 1);
});
test('camScreenToDome inverts the projection on the visible half, both views', () => {
  for (const view of ['side', 'top']) for (const [az, tilt] of [[90, 40], [30, 60], [150, 20], [0, 0]]) {
    if (view === 'side' && camFacing({ az, tilt }, 'side') <= 0) continue;
    const p = camProject(domeHead({ az, tilt }, { cm: { height: 50 } }), view);
    const back = camScreenToDome(p.x, p.y, view, 250);
    assert.ok(angleGap(back, { az, tilt }) < .5, `${view} ${az},${tilt} → ${back.az},${back.tilt}`);
  }
});
test('a finger beyond the dome edge stops the stem at the 75° limit, never NaN', () => {
  for (const view of ['side', 'top']) {
    const d = camScreenToDome(2000, 50, view, 250);
    assert.ok(Number.isFinite(d.az) && Number.isFinite(d.tilt));
    assert.ok(d.tilt <= 75 + 1e-9);
  }
});
test('camVisibleShares: a head fully behind a bigger nearer one is hidden, a lone head is fully seen', () => {
  const s = camVisibleShares([{ x: 0, y: 0, z: 0, r: 20 }, { x: 0, y: 0, z: 10, r: 40 }, { x: 300, y: 0, z: 0, r: 20 }]);
  assert.deepEqual(s, [0, 1, 1]);
});
```
(`round1` округляет поля до 1 знака; `angleGap(a, b)` — угол в градусах между `domeDir(a)` и `domeDir(b)`.)

- [ ] **Step 2: Run** — `node --test tests/camera.test.js` → FAIL (нет модуля).
- [ ] **Step 3: Implement `js/camera.js`** по Interfaces. В Node `require('./dome.js')`; в браузере имена из `dome.js` — общие глобалы (как `scene.js` читает `layout.js`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** — `git add js/camera.js tests/camera.test.js && git commit -m "feat: side and top cameras for the 3D bouquet"`

---

### Task 3: Физика (`js/physics.js`)

**Files:**
- Create: `js/physics.js`
- Test: `tests/physics.test.js`

**Interfaces:**
- Consumes: ничего из других задач (работает с точками).
- Produces:
  - `PHYS_PEN = .15`, `PHYS_ROUNDS = 400`, `PHYS_GATHER_ROUNDS = 220`, `PHYS_GATHER_PULL = .05`, `PHYS_FILLER_SOFT = .6`, `PHYS_FILLER_RIM = 6` (градусы), `PHYS_TILT_MAX = 75`.
  - `physSolve(bodies, opts) → bodies` — `bodies = [{x, y, z, r, len, filler?, fixed?}]` относительно перевязки; `opts = {rounds?, gather? (true|false), pull? (множитель тяги, по умолчанию 1)}`. Возвращает новый массив новых объектов с теми же полями и новыми `x, y, z`. `fixed` не двигаются никогда.
  - `physNear(bodies, i, reach = 1.6) → number[]` — индексы тел, чьи центры ближе `(r_i + r_j) × reach` к телу `i` (включая `i`), по порядку.

Алгоритм `physSolve` (из прототипа, он не следует из сигнатуры):

```
for round in 0 .. rounds-1 (стоп раньше, если ни одно тело не сдвинулось больше чем на 0.01):
  pull = gather && round < GATHER_ROUNDS ? GATHER_PULL·pull·(1 − round/GATHER_ROUNDS) : 0
  каждый свободный не-filler: x −= x·pull; z −= z·pull           // тяга к оси пучка
  для пар i<j по порядку (обе filler — пропуск):
    min = r_i + r_j − 2·PEN·min(r_i, r_j) − (одна filler ? FILLER_SOFT·min(r_i, r_j) : 0)
    если d < min: раздвинуть вдоль линии центров; доли сдвига:
      filler против цветка — двигается только filler; иначе поровну между свободными; fixed — 0
      d≈0: направление (cos j, 0, sin j)
  rim = наибольший наклон среди цветов; каждый свободный filler ставится на наклон min(75°, rim + FILLER_RIM) с тем же азимутом
  каждый свободный: вернуть на сферу радиуса len; наклон > 75° прижать к 75° с тем же азимутом
```

- [ ] **Step 1: Write the failing tests** (`tests/physics.test.js`) — генератор тел: `n` цветов `r = 40`, `len = 250`, стартовые направления по золотому углу с наклоном `62°·sqrt((i+.5)/n)` (как в прототипе).

```js
test('no two flower heads end up closer than r_i + r_j − 15% of the smaller', () => {
  const out = physSolve(dome(25), { gather: true });
  for (const [a, b] of pairs(out.filter(b => !b.filler))) assert.ok(dist(a, b) >= a.r + b.r - .3 * Math.min(a.r, b.r) - .5);
});
test('every head stays on its stem length and inside the 75° cone', () => {
  for (const b of physSolve(dome(51), { gather: true })) {
    assert.ok(Math.abs(Math.hypot(b.x, b.y, b.z) - b.len) < .01);
    assert.ok(Math.acos(b.y / b.len) * 180 / Math.PI <= 75 + 1e-6);
  }
});
test('same input, same output', () => {
  assert.deepEqual(physSolve(dome(30), { gather: true }), physSolve(dome(30), { gather: true }));
});
test('fixed bodies never move and the input is not changed', () => {
  const input = dome(12).map((b, i) => (i === 3 ? { ...b, fixed: true } : b)), copy = structuredClone(input);
  const out = physSolve(input, { gather: true });
  assert.deepEqual(input, copy);
  assert.deepEqual([out[3].x, out[3].y, out[3].z], [input[3].x, input[3].y, input[3].z]);
});
test('two heads on exactly the same spot are pulled apart without NaN', () => {
  const b = { x: 0, y: 250, z: 0, r: 40, len: 250 };
  const out = physSolve([b, { ...b }], { gather: false });
  assert.ok(out.every(o => [o.x, o.y, o.z].every(Number.isFinite)));
  assert.ok(dist(out[0], out[1]) >= 80 - 12 - .5);
});
test('greenery gives way to flowers and sits just under the outer ring', () => {
  const bodies = [...dome(10), { x: 0, y: 250, z: 0, r: 30, len: 200, filler: true }];
  const out = physSolve(bodies, { gather: true });
  const rim = Math.max(...out.slice(0, 10).map(b => Math.acos(b.y / b.len)));
  assert.ok(Math.abs(Math.acos(out[10].y / out[10].len) - Math.min(75 * Math.PI / 180, rim + 6 * Math.PI / 180)) < 1e-6);
});
test('gather closes the dome: heads end nearer the axis than they started', () => {
  const start = dome(15), out = physSolve(start, { gather: true });
  const spread = bs => bs.reduce((s, b) => s + Math.hypot(b.x, b.z), 0);
  assert.ok(spread(out) < spread(start));
});
```

- [ ] **Step 2: Run** — `node --test tests/physics.test.js` → FAIL.
- [ ] **Step 3: Implement `js/physics.js`** по алгоритму выше; рабочие копии точек внутри функции (вход не меняется).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** — `git add js/physics.js tests/physics.test.js && git commit -m "feat: position-based dome physics for the 3D bouquet"`

---

### Task 4: Сцена 3D (`js/scene3d.js`) и крючок в `js/scene.js`

**Files:**
- Create: `js/scene3d.js`
- Modify: `js/scene.js` (`viewPoint`/`toView`, сортировка и глубина в `sideScene`/`topScene`, новые методы `drag`, `nudge`, `lean`)
- Test: `tests/scene3d.test.js`; дополнить `tests/scene.test.js`

**Interfaces:**
- Consumes: Task 1–3; `interleave`, `spiralRadii` из `js/layout.js`; `createScene` из `js/scene.js`.
- Produces — `createScene3d(catalog)` с тем же набором, что `createScene` (`arrange, settle, render, headBoxes, toView, extents, headSize, drawHead, drawGift, BIND, BOUNDS, TOP_H, TOP_CY, GIFT_SLOTS, PHOTO_HEAD_SCALE`) плюс:
  - `drag(stems, id, x, y, view) → stems` — бутон под пальцем (`camScreenToDome` с длиной его стебля), `manual: true`, затем локальное успокоение соседей (как `settle(stems, id)`).
  - `nudge(stems, id, dx, dy, view) → stems` — экранная точка бутона + шаг → `camScreenToDome`, `manual: true`, без успокоения (его делает `settle` после паузы, как сейчас).
  - `lean(stem) → number` — экранное `x` сбоку минус `CAM_BIND.x` (знак — куда качнётся бутон).
  - `fromLegacy(stems) → stems` — стеблям без конечных `az`/`tilt` даёт направление из старых `x, y, lift`: план `(x − 200, (y + lift − 205) / .62)`, `r = min(1, hypot / 150)`, `tilt = 62·r`, `az = atan2(planY, planX)` в градусах 0..360; `manual` сохраняется; затем `settle(stems)`.
  - Стебель 3D в состоянии: `{id, kind, rot, manual, az, tilt}` (`az`, `tilt` в градусах, округлены до 0.1). Экранные `x, y, screen` в состояние не пишутся — их добавляет `render`/`headBoxes`/`extents`/`toView` на лету.
- Produces — в `createScene` (старая сцена):
  - Если у стебля есть `screen: {side: {x, y, z}, top: {x, y, z}}`, то `toView(s, view)` возвращает `screen[view]`, порядок рисования в обоих видах — по возрастанию `screen[view].z`, глубина для `depthStyle` — `1 − (z − zMin)/(zMax − zMin)`. Без `screen` всё как сейчас.
  - `drag(stems, id, x, y, view)`: то, что сейчас делает `pointermove` в `app.js` (`fromView` + зажать в `BOUNDS` + `manual: true`), без успокоения.
  - `nudge(stems, id, dx, dy, view)`: то, что сейчас делает обработчик стрелок в `app.js`.
  - `lean(stem) → stem.x − BIND.x`.

Как `createScene3d` устроен (решения, которых нет в сигнатурах):
- Радиус головки — `headSize(kind) / 2` старой сцены (на этом этапе картинки старые, размеры должны совпасть с ними).
- `arrange(stems, seed)`: ручные (`manual`) сохраняют `az/tilt`; цветы — порядок `interleave(kinds, seed)`, наклон `62 · spiralRadii(sizes)[i]`, азимут `i·золотой угол + сдвиг(seed)` (сдвиг из `rng(seed·9973)` из `art.js`, как в `scene.js`); зелень — равномерно по кругу на наклоне 66°; затем `settle`.
- `settle(stems, movedId = null)`: без `movedId` — все свободны, кроме `manual`, `gather: true`; после решения проверить видимость по правилу (Global Constraints) в обоих видах; если не выполнено — пересчитать с `pull` 0.6, затем 0.3 и взять первый удачный (или последний). С `movedId` — свободны только `physNear(moved)` без самого `moved`, `gather: false`, `rounds: 60`. Вернуть новые стебли; стебель, чьи `az/tilt` не изменились, — тот же объект.
- `render(state, sel)`: стебли с экранными координатами (`x, y` = вид сбоку, `lift: 0`, `screen`) → `createScene.render`.

- [ ] **Step 1: Write the failing tests** (`tests/scene3d.test.js`)

```js
test('createScene3d offers everything app.js uses from createScene', () => {
  for (const name of ['arrange', 'settle', 'render', 'headBoxes', 'toView', 'extents', 'headSize', 'drag', 'nudge', 'lean'])
    assert.equal(typeof scene3d[name], 'function', name);
});
test('arrange is repeatable and keeps hand-placed stems where they were', () => {
  const input = [...stems(10), { id: 99, kind: 'rose_red', rot: 0, manual: true, az: 100, tilt: 30 }];
  const a = scene3d.arrange(input, 5);
  assert.deepEqual(a, scene3d.arrange(input, 5));
  assert.deepEqual([a.at(-1).az, a.at(-1).tilt], [100, 30]);
});
for (const p of catalog.presets) test(`preset "${p.name}": visibility rule holds in both views`, () => {
  assertVisibility(scene3d.arrange(presetStems(p), 1), { top: .6, side: .5 });
});
test('51 stems: visibility rule holds with the big-bouquet threshold', () => {
  assertVisibility(scene3d.arrange(stems(51), 3), { top: .5, side: .5 });
});
test('arranging 51 stems takes under 100 ms', () => {
  const t = process.hrtime.bigint(); scene3d.arrange(stems(51), 3);
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 100);
});
test('one drag step with 25 stems settles in under 4 ms', () => {
  const s = scene3d.arrange(stems(25), 2), p = scene3d.toView(s[0], 'side');
  const t = process.hrtime.bigint(); scene3d.drag(s, s[0].id, p.x + 8, p.y, 'side');
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 4);
});
test('drag marks the stem manual and moves it under the finger', () => {
  const s = scene3d.arrange(stems(7), 1), p = scene3d.toView(s[0], 'top');
  const out = scene3d.drag(s, s[0].id, p.x + 20, p.y, 'top'), moved = out.find(x => x.id === s[0].id);
  assert.equal(moved.manual, true);
  assert.ok(Math.abs(scene3d.toView(moved, 'top').x - (p.x + 20)) < 1.5);
});
test('stems without az/tilt (old saves, v1 links) are converted, not drawn at the origin', () => {
  const out = scene3d.fromLegacy([{ id: 1, kind: 'rose_red', x: 260, y: 200, lift: 0, rot: 0, manual: true }, ...stems(4)]);
  assert.ok(out.every(s => Number.isFinite(s.az) && Number.isFinite(s.tilt)));
  assert.equal(out[0].manual, true);
  assert.ok(scene3d.toView(out[0], 'side').x > 200, 'a bud right of centre stays on the right');
});
test('render draws one head per stem in both views', () => {
  const s = scene3d.arrange(stems(9), 4);
  for (const view of ['side', 'top']) {
    const { markup } = scene3d.render({ ...baseState, view, stems: s }, null);
    assert.equal((markup.match(/class="head"/g) || []).length, 9);
  }
});
```
(`assertVisibility(stems, {top, side})` в тесте: для каждого вида строит `heads` из `toView` + `screen.z` + радиуса, считает `camVisibleShares`, для цветов (не `filler`) проверяет порог; в виде сбоку только для `camFacing(stem, 'side') > 0`. `presetStems(p)` — стебли из `p.items` через `presetStems` из `js/bouquet.js`.)

В `tests/scene.test.js` добавить:

```js
test('a stem with screen coordinates is placed and ordered by them', () => {
  const s = [{ id: 1, kind: 'rose_red', x: 0, y: 0, rot: 0, screen: { side: { x: 150, y: 220, z: 5 }, top: { x: 120, y: 200, z: 1 } } },
             { id: 2, kind: 'rose_red', x: 0, y: 0, rot: 0, screen: { side: { x: 150, y: 210, z: -5 }, top: { x: 130, y: 200, z: 2 } } }];
  assert.deepEqual(scene.toView(s[0], 'top'), { x: 120, y: 200, z: 1 });
  const { markup } = scene.render({ ...baseState, view: 'side', stems: s }, null);
  assert.ok(markup.indexOf('data-id="2"') < markup.indexOf('data-id="1"'), 'the deeper stem is drawn first');
});
test('drag and nudge in the old scene clamp to BOUNDS and mark the stem manual', () => {
  const s = [{ id: 1, kind: 'rose_red', x: 200, y: 200, rot: 0, manual: false }];
  const d = scene.drag(s, 1, 5000, -5000, 'side')[0];
  assert.deepEqual([d.x, d.y, d.manual], [scene.BOUNDS.x1, scene.BOUNDS.y0, true]);
  assert.equal(scene.nudge(s, 1, 6, 0, 'side')[0].x, 206);
});
```

- [ ] **Step 2: Run** — `node --test tests/scene3d.test.js tests/scene.test.js` → FAIL.
- [ ] **Step 3: Add the hook and `drag/nudge/lean` to `js/scene.js`** (поведение без `screen` не меняется).
- [ ] **Step 4: Implement `js/scene3d.js`** (IIFE, как `scene.js`; в браузере берёт глобалы `dome.js`, `camera.js`, `physics.js`, `layout.js`, `createScene`).
- [ ] **Step 5: Run the whole suite** — `npm test` → PASS, включая старые тесты сцены.
- [ ] **Step 6: Commit** — `git add js/scene3d.js js/scene.js tests/scene3d.test.js tests/scene.test.js && git commit -m "feat: 3D scene behind the old renderer, with drag and nudge moved into the scenes"`

---

### Task 5: Ссылка v2 и проверка стеблей 3D

**Files:**
- Modify: `js/share.js` (кодирование v2, чтение v1 и v2)
- Modify: `js/bouquet.js` (`sanitizeBouquet` пропускает `az/tilt`)
- Test: `tests/share.test.js`, `tests/bouquet.test.js`

**Interfaces:**
- Produces:
  - `encodeBouquet(state)`: если у всех стеблей конечные `az` и `tilt` — версия 2, стебель `[kind, round(az), round(tilt·10), round(rot), manual ? 1 : 0]`; иначе как сейчас версия 1.
  - `decodeBouquet(code)`: принимает `v: 1` (как сейчас) и `v: 2` → стебли `{id, kind, az, tilt: t/10, rot, manual}`; другие версии → `null`.
  - `sanitizeBouquet`: если у стебля `az` и `tilt` — конечные числа, добавляет `az` (по модулю 360, 0..360) и `tilt` (зажат в 0..75); `x, y` по-прежнему зажимаются как сейчас (у стеблей v2 они 0).

- [ ] **Step 1: Write the failing tests**

`tests/share.test.js`:
```js
test('a 3D bouquet round-trips as version 2', () => {
  const s3 = { ...state, stems: [{ id: 4, kind: 'rose_red', az: 123.4, tilt: 41.26, rot: -12, manual: true }] };
  const b = decodeBouquet(encodeBouquet(s3));
  assert.deepEqual(b.stems.map(s => [s.kind, s.az, s.tilt, s.rot, s.manual]), [['rose_red', 123, 41.3, -12, true]]);
});
test('version 1 links still decode', () => {
  assert.equal(decodeBouquet(encodeBouquet(state)).stems[0].x, 200);
});
test('a 51-stem 3D bouquet still fits in 2500 characters', () => {
  const stems = Array.from({ length: 51 }, (_, i) => ({ id: i + 1, kind: 'rose_powder', az: i * 7, tilt: 60.5, rot: -30 + i, manual: true }));
  assert.ok(encodeBouquet({ ...state, stems }).length <= 2500);
});
```

`tests/bouquet.test.js`:
```js
test('sanitize keeps az/tilt in range and survives garbage', () => {
  const out = sanitizeBouquet({ stems: [
    { id: 1, kind: 'rose_red', az: 1e9 + 30, tilt: -40 }, { id: 2, kind: 'rose_red', az: 'x', tilt: 20 },
    { id: 3, kind: 'rose_red', az: -90, tilt: 400 } ] }, catalog, limits).stems;
  assert.ok(out[0].az >= 0 && out[0].az < 360 && out[0].tilt === 0);
  assert.equal(out[1].az, undefined);
  assert.deepEqual([out[2].az, out[2].tilt], [270, 75]);
});
```

- [ ] **Step 2: Run** — `node --test tests/share.test.js tests/bouquet.test.js` → FAIL.
- [ ] **Step 3: Implement** в `js/share.js` и `js/bouquet.js` по Interfaces (`BOUQUET_CODE_VERSION` остаётся 1 для старой сцены; версия 2 — отдельная константа `BOUQUET_CODE_VERSION_3D = 2`).
- [ ] **Step 4: Run** — `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add js/share.js js/bouquet.js tests/share.test.js tests/bouquet.test.js && git commit -m "feat: version 2 layout links for the 3D bouquet, version 1 still opens"`

---

### Task 6: Подключение в `app.js` и `index.html`

**Files:**
- Modify: `index.html` (скрипты `js/dome.js`, `js/camera.js`, `js/physics.js` после `js/layout.js`; `js/scene3d.js` после `js/scene.js`)
- Modify: `js/app.js`

**Interfaces:**
- Consumes: `createScene3d`, `scene.drag/nudge/lean/fromLegacy` из Task 4; формат v2 из Task 5.

Изменения в `js/app.js`:
- `const ENGINE_3D = new URLSearchParams(location.search).get('engine') === '3d';` → `SCENE = ENGINE_3D ? createScene3d(...) : createScene(...)`.
- Ключ хранилища в режиме 3D — `${STORE_KEY}-3d` (сохранения двух режимов не смешиваются).
- `load()` и открытие ссылки: в режиме 3D стебли проходят `SCENE.fromLegacy` (стебли без `az/tilt`), иначе как сейчас.
- `pointermove`: `state = {...state, stems: SCENE.drag(state.stems, drag.id, p.x + drag.dx, p.y + drag.dy, state.view)}` вместо ручного `fromView` + зажима.
- Стрелки: `SCENE.nudge(state.stems, selected, dir[0]·step, dir[1]·step, state.view)`.
- `swayStem`: знак из `SCENE.lean(s)` вместо `s.x − BIND.x`.
- Ссылка для заказа в режиме 3D: `${location.origin}${location.pathname}?engine=3d#b=…`.

- [ ] **Step 1: Run the suite before touching the page** — `npm test` → PASS (в том числе `tests/scripts.test.js` с новыми скриптами в `index.html`, без конфликтов имён).
- [ ] **Step 2: Make the changes above.**
- [ ] **Step 3: Run** — `npm test` → PASS.
- [ ] **Step 4: Check the old scene in the browser** — `preview_start` `static`, открыть `http://localhost:8000/?splash=0`: готовая композиция рисуется как раньше, перетаскивание и стрелки работают, консоль без ошибок.
- [ ] **Step 5: Check the 3D scene in the browser** — `http://localhost:8000/?engine=3d&splash=0`: все 9 готовых композиций в видах «сбоку» и «сверху»; перетаскивание в обоих видах двигает бутон под пальцем и соседи расступаются; стрелки двигают; «Перемешать», «Очистить», «Отмена»; ссылка в заказе содержит `?engine=3d` и открывается в новой вкладке тем же букетом; ссылка v1 (собрать в старом режиме) открывается в режиме 3D; ширина 375 px (телефон). Консоль без ошибок. Скриншоты «старый / 3D» обоих видов.
- [ ] **Step 6: Commit** — `git add index.html js/app.js && git commit -m "feat: ?engine=3d switches the stage to the 3D bouquet"`

---

## После этапа 1

Этапы 2 (ассеты v2 и выбор ракурса), 3 (упаковка-конус) и 4 (включение по умолчанию, удаление старой раскладки) получают свои планы, когда этот будет принят.
