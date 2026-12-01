# Объёмный букет, этап 2: новые цветы и выбор ракурса — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (сам в этой сессии, один финальный ревью свежим агентом). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** В режиме `?engine=3d` головки рисуются новыми фото из fal (WebP, три ракурса на вид), ракурс выбирается по углу между стеблем и камерой; обычный режим не меняется.

**Architecture:** Скрипт `tools/prep-flowers.mjs` режет и сжимает картинки из `assets/flowers/fal/` в `assets/flowers/v2/` и сам меряет головку по альфе (чистая часть — `tools/flower-measure.js`, с тестами); результат он вписывает в сгенерированный блок `FLOWER_VIEWS` в `js/library.js`. Новый чистый модуль `js/shot.js` (по образцу `camera.js`) по стеблю и виду говорит, какой ракурс и под каким углом рисовать. `createScene3d` кладёт в каждый стебель `look` (как `screen` на этапе 1), а `createScene` рисует такой стебель спрайтом ровно в размере модели; без `look` всё как раньше.

**Tech Stack:** обычные скрипты без сборки, `node --test` (Node 21+); для подготовки картинок — `sharp` как devDependency (только `tools/`, сайт его не грузит).

**Spec:** `docs/superpowers/specs/2026-11-30-bouquet-3d-design.md` (этап 2 из «Порядок работ»; разделы «Цветы (ассеты)», «Камеры и рисование»). Прототип: `docs/mockups/dome-3d.html` (`measure`, `draw`).

## Global Constraints

- Сайт без сборки и без зависимостей; `sharp` только в `devDependencies` и только в `tools/prep-flowers.mjs`.
- Обычный режим (без `?engine=3d`) рисуется байт в байт как раньше: поле `photo` и `assets/flowers/*.png`, `assets/flowers/top/*.png` не трогаем; новые поля (`views`, `look`) читает только 3D.
- Картинки: `assets/flowers/v2/<вид>_{side,q34,top}.webp`, ~512 px по большей стороне, все 48 файлов вместе ≤ 6 МБ (6 291 456 байт).
- В git не попадают `assets/flowers/fal/` (сырые PNG) и `.env.local`; ключ fal нигде не печатается.
- Ракурс: угол = `acos(camFacing(stem, view))`; `< 30°` → `top`, `30–60°` → `q34`, `≥ 60°` → `side`. Доворот лица к камере не больше 15°. Вид сверху: цветы всегда `top`, зелень — свой побег сбоку, лёжа наружу.
- 3D-головка рисуется шириной ровно `headSize(kind)` (= радиус модели × 2) в обоих видах, без `TOP_HEAD_SCALE` и без «усадки к краю» (`PHOTO_EDGE_SHRINK`).
- Видимость (спека, цель 3): сверху ≥ 60% (больше 25 стеблей ≥ 50%), сбоку ≥ 50% для передней половины купола; зелень не считается. Размеры головок (`headSize`) не меняются.
- Новые верхнеуровневые имена с префиксами `SHOT_`, `shot…`, `FLOWER_VIEWS` (`tests/scripts.test.js`). Неизменяемость, детерминизм — как на этапе 1.
- Деньги fal — только после «да» пользователя с названной ценой.

## Review Focus

1. **Вид без файла ракурса** (магазин добавил вид в `LIBRARY`, а `prep` для него не запускали; `views` нет) — 3D рисует его старым способом (фото или нарисованная головка), а не битой картинкой. Тест в Task 4.
2. **Стебель строго вертикально в виде сверху или строго на камеру** (`tilt = 0`, проекция стебля — точка) — угол поворота спрайта конечный (0), без `NaN` в `transform`. Тест в Task 3.
3. **Картинка, где головка сбоку не сужается к стеблю** (гипсофила, хризантема-шар, вырезка без стебля) — замер берёт всю вырезку, а не обрывается на первой строке; `w`, `cx`, `cy` в (0, 1]. Тест в Task 1.
4. **Пустая или почти пустая альфа** (битый PNG из fal) — `prep` останавливается с понятной ошибкой и именем файла, не пишет `w = 0` в `library.js`. Тест в Task 1.
5. **Обычный режим случайно получил новые картинки** (через общий `render`) — разметка старого режима не содержит `assets/flowers/v2/`. Тест в Task 4.

---

### Task 0: Скриншоты «до» и окружение

**Files:**
- Modify: `.gitignore` (+ `assets/flowers/fal/`), `tools/dev-server.js` (MIME `'.webp': 'image/webp'`), `.claude/launch.json` (+ конфигурация `static-node`: `node tools/dev-server.js`, `PORT=8000` — на этой машине нет `python3`)

- [ ] **Step 1:** внести три правки выше; `git status` не показывает `assets/flowers/fal/`.
- [ ] **Step 2:** `npm test` → PASS (299).
- [ ] **Step 3:** открыть `http://localhost:8000/?engine=3d&splash=0`, снять «до»: 9 готовых композиций × «сбоку»/«сверху» на ширине 1280 и две композиции на 375 px. Скриншоты — в scratchpad (в git не идут).
- [ ] **Step 4: Commit** — `chore: ignore raw fal flowers, serve webp locally`.

---

### Task 1: Замер головки и подготовка картинок

**Files:**
- Create: `tools/flower-measure.js` (CommonJS, чистые функции), `tools/prep-flowers.mjs`
- Modify: `package.json` (`devDependencies: { sharp }`, скрипт `"prep:flowers": "node tools/prep-flowers.mjs"`)
- Test: `tests/flower-measure.test.js`

**Interfaces:**
- Produces (`tools/flower-measure.js`):
  - `MEASURE_ALPHA = 40` (порог непрозрачности, как в прототипе), `MEASURE_NARROW = .45` (сужение к стеблю), `MEASURE_PAD = .04` (поля вокруг вырезки, доля стороны).
  - `measureBloom(alpha, size, mode) → {cx, cy, w, h}` — `alpha: Uint8Array` длины `size²` (квадратная картинка), `mode: 'head' | 'whole'`; все поля — доли стороны, округлены до 0.001. `'whole'` — рамка всей вырезки. `'head'` — алгоритм `measure(im, side=true)` из прототипа: сверху вниз до первой строки (не раньше 4% стороны от верха) уже `MEASURE_NARROW` самой широкой строки; если сужения нет — вся вырезка. `h` — высота найденной полосы. Пустая альфа → `throw new Error('empty cutout')`.
  - `squareCrop(alpha, size) → {left, top, side}` — квадрат вокруг всей вырезки плюс `MEASURE_PAD`, центр квадрата = центр рамки; может выходить за край картинки (sharp дополнит прозрачным).
  - `viewMode(shot, kind) → 'head' | 'whole'` — `'head'` только для `shot === 'side'` и не `kind.filler`.
- Produces (`tools/prep-flowers.mjs`): для каждого вида из `LIBRARY.flowers` берёт `fal/<вид>_s55_N.png` по `picks.txt`, `fal/<вид>_q34.png`, `fal/<вид>_top.png`; `squareCrop` → ресайз до 512 → WebP (`quality: 80, alphaQuality: 90, effort: 6`) → `assets/flowers/v2/<вид>_<shot>.webp`; `measureBloom` считает по уже обрезанной 512-картинке. Пишет блок между `/* FLOWER_VIEWS:begin (tools/prep-flowers.mjs) */` и `/* FLOWER_VIEWS:end */` в `js/library.js`. В конце печатает размер всех файлов; > 6 291 456 байт → код выхода 1. Нет файла ракурса → ошибка с именем файла.

- [ ] **Step 1: Write the failing tests** (`tests/flower-measure.test.js`; картинки рисуются в тесте: `disc(a, cx, cy, r)` и `rect(a, x0, y0, x1, y1)` заливают альфу 255)

```js
test('side head: a wide bloom on a thin stem is measured down to the stem', () => {
  const a = blank(100); disc(a, 50, 30, 20); rect(a, 48, 50, 52, 95);
  const m = measureBloom(a, 100, 'head');
  assert.ok(Math.abs(m.cx - .5) < .02 && Math.abs(m.w - .41) < .03 && m.cy < .35 && m.h < .45);
});
test('whole: the same picture is measured to its full height', () => {
  const a = blank(100); disc(a, 50, 30, 20); rect(a, 48, 50, 52, 95);
  assert.ok(measureBloom(a, 100, 'whole').h > .8);
});
test('a cutout that never narrows (a ball of gypsophila) is measured whole', () => {
  const a = blank(100); disc(a, 50, 50, 40);
  const m = measureBloom(a, 100, 'head');
  assert.ok(m.h > .78 && m.w > .78 && m.w <= 1 && m.cx > 0 && m.cy > 0);
});
test('an empty cutout is an error, never w = 0', () => {
  assert.throws(() => measureBloom(blank(50), 50, 'head'), /empty cutout/);
});
test('squareCrop is a square around the cutout with a margin', () => {
  const a = blank(200); rect(a, 20, 40, 60, 160);
  const c = squareCrop(a, 200);
  assert.ok(c.side >= 120 && c.left <= 20 && c.top <= 40 && c.left + c.side >= 61 && c.top + c.side >= 161);
});
test('greenery and the q34/top shots are measured whole, a side flower by its head', () => {
  assert.equal(viewMode('side', { filler: true }), 'whole');
  assert.equal(viewMode('q34', {}), 'whole');
  assert.equal(viewMode('side', {}), 'head');
});
```

- [ ] **Step 2: Run** — `node --test tests/flower-measure.test.js` → FAIL (нет модуля).
- [ ] **Step 3: Implement** `tools/flower-measure.js` по Interfaces.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5:** `npm i -D sharp`; написать `tools/prep-flowers.mjs` (читает `js/library.js` через `require`, пишет блок, правит только текст между маркерами; маркеров нет → ошибка, а не запись в конец).
- [ ] **Step 6: Commit** — `feat: measure flower heads from the alpha channel and prepare v2 webp sprites`.

---

### Task 2: Три ракурса в `js/library.js`

**Files:**
- Modify: `js/library.js` (маркеры блока, `const FLOWER_VIEWS = {...}` над `LIBRARY`, у каждого из 16 видов `views: FLOWER_VIEWS.<вид>`; шапка-комментарий про `views`)
- Create: `assets/flowers/v2/*.webp` (48 файлов, вывод `npm run prep:flowers`)
- Test: `tests/library.test.js`

**Interfaces:**
- Produces: `LIBRARY.flowers[k].views = {side, q34, top}`, каждый `{src: 'assets/flowers/v2/<k>_<shot>.webp', cx, cy, w, h}` (доли стороны квадратной картинки). `photo`, `size`, `cm` прежние.

- [ ] **Step 1: Write the failing tests** (`tests/library.test.js`)

```js
test('every flower has all three v2 shots, measured and on disk', () => {
  for (const [k, f] of Object.entries(LIBRARY.flowers)) for (const shot of ['side', 'q34', 'top']) {
    const v = f.views && f.views[shot];
    assert.ok(v, `${k}.${shot}`);
    assert.equal(v.src, `assets/flowers/v2/${k}_${shot}.webp`);
    for (const n of ['cx', 'cy', 'w', 'h']) assert.ok(v[n] > 0 && v[n] <= 1, `${k}.${shot}.${n}`);
    assert.ok(fs.existsSync(v.src), v.src);
  }
});
test('the v2 sprites stay within the 6 MB budget', () => {
  const total = fs.readdirSync('assets/flowers/v2').reduce((s, f) => s + fs.statSync(`assets/flowers/v2/${f}`).size, 0);
  assert.ok(total <= 6 * 1024 * 1024, `${total} bytes`);
});
test('the flat stage keeps its photos', () => {
  assert.equal(LIBRARY.flowers.rose_red.photo.src, 'assets/flowers/rose_red.png');
});
```

- [ ] **Step 2: Run** — `node --test tests/library.test.js` → FAIL.
- [ ] **Step 3:** добавить маркеры и `views:` в `library.js`, запустить `npm run prep:flowers` → печатает размер ≤ 6 МБ.
- [ ] **Step 4:** глазами: сводная страница-проверка в scratchpad (все 48 WebP с рамкой `cx, cy, w, h` поверх) — рамка лежит на головке, у зелени на всём побеге. Плохой замер → поправить константы `MEASURE_*`, не руками в `library.js`.
- [ ] **Step 5: Run** — `npm test` → PASS.
- [ ] **Step 6: Commit** — `feat: three measured v2 shots per flower in the library` (WebP + `library.js` + `package.json`/lock).

---

### Task 3: Выбор ракурса (`js/shot.js`)

**Files:**
- Create: `js/shot.js`
- Modify: `index.html` (`js/shot.js` после `js/camera.js`)
- Test: `tests/shot.test.js`

**Interfaces:**
- Consumes: `camFacing`, `camProject`, `CAM_BIND`, `CAM_TOP` (`camera.js`); `domeHead` (`dome.js`).
- Produces:
  - `SHOT_TOP_MAX = 30`, `SHOT_Q34_MAX = 60` (градусы), `SHOT_SIDE_LEAN = .55` (спрайт сбоку клонится со стеблем не до конца, как в прототипе), `SHOT_SPIN = 6` (сверху `rot` ±30° → ±180°, как `TOP_SPIN` в `scene.js`).
  - `shotName(angle) → 'top' | 'q34' | 'side'` по порогам.
  - `shotAngle(stem, view) → number` — `acos(camFacing)` в градусах, 0..180.
  - `shotPose(stem, kind, view) → {shot, rotate}` — `rotate` — поворот спрайта в плоскости экрана, градусы, конечное число:
    - вид сверху: цветок → `top`, `rotate = rot·SHOT_SPIN`; зелень → `side`, `rotate` = направление от центра вида сверху к головке + 90 (побег лежит вершиной наружу) + `rot·.2`.
    - вид сбоку: `shot = shotName(shotAngle)`; `top` → `rot·SHOT_SPIN`; иначе направление проекции стебля (перевязка → головка на экране, 0 = вверх, по часовой) × (`side` ? `SHOT_SIDE_LEAN` : 1) + `rot·.2`. Проекция короче 1 единицы → направление 0.
  - Доворот лица к камере не используется (0 из разрешённых 15°); зеркалирование не используется — оба решения в Rulings.

- [ ] **Step 1: Write the failing tests** (`tests/shot.test.js`)

```js
test('the thresholds: under 30° top, 30–60° three-quarter, 60° and more side', () => {
  assert.deepEqual([0, 29.9, 30, 59.9, 60, 120].map(shotName), ['top', 'top', 'q34', 'q34', 'side', 'side']);
});
test('from the side camera (40° up) a stem leaning 40° towards it is looked into, the dome top is a 3/4, the back is a profile', () => {
  assert.equal(shotPose({ az: 90, tilt: 40, rot: 0 }, {}, 'side').shot, 'top');
  assert.equal(shotPose({ az: 0, tilt: 0, rot: 0 }, {}, 'side').shot, 'q34');
  assert.equal(shotPose({ az: 270, tilt: 60, rot: 0 }, {}, 'side').shot, 'side');
});
test('from above every flower is a top shot and greenery lies as a side sprig', () => {
  for (const tilt of [0, 40, 75]) assert.equal(shotPose({ az: 10, tilt, rot: 0 }, {}, 'top').shot, 'top');
  assert.equal(shotPose({ az: 10, tilt: 70, rot: 0 }, { filler: true }, 'top').shot, 'side');
});
test('a stem leaning right on screen turns its sprite clockwise, one leaning left anticlockwise', () => {
  assert.ok(shotPose({ az: 0, tilt: 70, rot: 0 }, {}, 'side').rotate > 0);
  assert.ok(shotPose({ az: 180, tilt: 70, rot: 0 }, {}, 'side').rotate < 0);
});
test('a stem seen end-on gives a finite rotation, never NaN', () => {
  for (const view of ['side', 'top']) for (const s of [{ az: 0, tilt: 0, rot: 0 }, { az: 90, tilt: 40, rot: 0 }])
    assert.ok(Number.isFinite(shotPose(s, { filler: true }, view).rotate) && Number.isFinite(shotPose(s, {}, view).rotate));
});
test('every library flower has a picture for every shot the picker can return', () => {
  for (const [k, f] of Object.entries(LIBRARY.flowers)) for (const shot of ['top', 'q34', 'side']) assert.ok(f.views[shot], `${k}.${shot}`);
});
```

- [ ] **Step 2: Run** — `node --test tests/shot.test.js` → FAIL.
- [ ] **Step 3: Implement** `js/shot.js` (классический скрипт; в Node `require('./camera.js')`, `require('./dome.js')`, как `camera.js` берёт `dome.js`).
- [ ] **Step 4: Run** — `npm test` → PASS (включая `tests/scripts.test.js`).
- [ ] **Step 5: Commit** — `feat: pick a flower's shot by the angle between its stem and the camera`.

---

### Task 4: Рисование спрайтов в 3D (крючок `look`)

**Files:**
- Modify: `js/scene3d.js` (`withScreen` добавляет `look`; `seenEnough` меряет по форме выбранного ракурса)
- Modify: `js/scene.js` (`headSvg`, `shadowOf`, `budBody`, `headBoxes`, `stemPath`: ветка для стебля с `look`; без `look` — без изменений)
- Test: `tests/scene3d.test.js`, `tests/scene.test.js`

**Interfaces:**
- Consumes: `shotPose` (Task 3), `kinds[k].views` (Task 2).
- Produces:
  - Стебель в рисовании 3D: `look: {side: L, top: L}`, `L = {src, cx, cy, w, rotate, shot}`; есть только у видов с `views`.
  - `createScene`: если у стебля есть `look[view]` — головка = `<image href=src>` шириной `W = headSize/w` (зелень: `× SPRITE_FILLER = 1.6`, как в прототипе), смещение `−cx·W, −cy·W`, `rotate(L.rotate)`; без `TOP_HEAD_SCALE`, без `PHOTO_EDGE_SHRINK`, без `headTilt` (наклон уже в `rotate`); тень и обводка выбора — по радиусу `headSize/2`; `headBoxes` — квадрат `headSize`. Стебель (`stemPath`) кончается в центре головки. Глубина (`deep`) — как раньше.
  - `seenEnough` в виде сбоку: `aspect` = `views[shot].h / views[shot].w` выбранного ракурса (то, что реально нарисовано); вид без `views` — `bloomAspect`, как сейчас.

- [ ] **Step 1: Write the failing tests**

`tests/scene3d.test.js`:
```js
test('3D heads are v2 sprites: side view mixes shots by angle, top view shows top shots for flowers', () => {
  const s = scene3d.arrange(stems(15), 2);
  const side = scene3d.render({ ...baseState, view: 'side', stems: s }, null).markup;
  assert.match(side, /assets\/flowers\/v2\/\w+_(side|q34)\.webp/);
  const top = scene3d.render({ ...baseState, view: 'top', stems: s }, null).markup;
  const flowerSrcs = [...top.matchAll(/v2\/(\w+?)_(side|q34|top)\.webp/g)].filter(m => !catalog.kinds[m[1]].filler);
  assert.ok(flowerSrcs.length && flowerSrcs.every(m => m[2] === 'top'));
});
test('from above a 3D head is drawn exactly at its model size', () => {
  const s = scene3d.arrange([{ id: 1, kind: 'rose_red', rot: 0 }], 1);
  const m = scene3d.render({ ...baseState, view: 'top', stems: s }, null).markup.match(/_top\.webp"[^>]*width="([\d.]+)"/);
  const v = catalog.kinds.rose_red.views.top;
  assert.ok(Math.abs(Number(m[1]) * v.w - scene3d.headSize('rose_red')) < .2);
  const box = scene3d.headBoxes(s, 'top')[0];
  assert.ok(Math.abs(box.width - scene3d.headSize('rose_red')) < 1e-9);
});
test('a kind without v2 views falls back to the old drawing in 3D', () => {
  const kinds = { ...catalog.kinds, rose_red: { ...catalog.kinds.rose_red, views: undefined } };
  const sc = createScene3d({ ...catalog, kinds }), s = sc.arrange([{ id: 1, kind: 'rose_red', rot: 0 }], 1);
  assert.doesNotMatch(sc.render({ ...baseState, view: 'side', stems: s }, null).markup, /flowers\/v2\//);
});
```
`tests/scene.test.js`:
```js
test('the flat stage never draws v2 sprites', () => {
  for (const view of ['side', 'top'])
    assert.doesNotMatch(scene.render({ ...baseState, view, stems: scene.arrange(stems(12), 1) }, null).markup, /flowers\/v2\//);
});
```
(существующие тесты видимости пресетов и 51 стебля в `tests/scene3d.test.js` остаются как есть.)

- [ ] **Step 2: Run** — `node --test tests/scene3d.test.js tests/scene.test.js` → новые FAIL.
- [ ] **Step 3: Implement** ветку `look` в `scene.js` и `look` + `aspect` в `scene3d.js`.
- [ ] **Step 4: Run** — `npm test` → PASS. **Если покраснела видимость** (пресет или 51 стебель) из-за новых `aspect`: стоп, не менять `headSize` и пороги; записать, какие пресеты, какие доли и почему (какой ракурс), и прийти с этим к пользователю.
- [ ] **Step 5: Commit** — `feat: the 3D stage draws v2 sprites at model size, shot picked by angle`.

---

### Task 5: Перегенерация слабых «вполоборота» (платно, только после «да»)

**Files:**
- Modify: `tools/gen-flowers-fal.mjs` (меняется только `VIEWS.q34`, `SPRIG_VIEWS` не трогаем; режим `angles` получает необязательный `--variants=2`: `num_images: 2`, файлы `<вид>_q34_v1.png`, `_v2.png`)
- Не в git: `assets/flowers/fal/old/` (старые `q34` для «до»), страница сравнения в scratchpad.

Новый `VIEWS.q34`: «the camera is raised high and looks down at the flower at a steep 45 degree angle from above, as if standing over a table: the open face of the bloom faces the camera and fills most of the view as a wide oval, its spiral centre clearly visible in the upper middle; the outer side of the bloom shows only as a thin band below; the stem is almost hidden, only a short stub below».

- [ ] **Step 1:** перенести `rose_red_q34.png`, `rose_white_q34.png`, `rose_cream_q34.png`, `hydrangea_blue_q34.png` в `assets/flowers/fal/old/`.
- [ ] **Step 2:** правка промпта и `--variants`; `node --check tools/gen-flowers-fal.mjs`.
- [ ] **Step 3: Спросить пользователя:** 4 вида × 2 варианта = 8 картинок Seedream 5.5 edit, ≈ $0.20; нужен `FAL_KEY` в `.env.local` этой рабочей папки. Без «да» не запускать.
- [ ] **Step 4:** `node --env-file=.env.local tools/gen-flowers-fal.mjs angles assets/flowers/fal --variants=2 rose_red=assets/flowers/fal/rose_red_s55_2.png …` (стороны — по `picks.txt`).
- [ ] **Step 5:** страница «до / v1 / v2» в scratchpad → показать пользователю; выбранный вариант скопировать в `<вид>_q34.png`. Если оба хуже старого — вернуть старый.
- [ ] **Step 6:** `npm run prep:flowers` → `npm test` → PASS.
- [ ] **Step 7: Commit** — `feat: regenerated three-quarter shots for the red, white and cream roses and the hydrangea` (WebP, `library.js`, генератор).

---

### Task 6: Проверка в браузере и PR

- [ ] **Step 1:** `http://localhost:8000/?engine=3d&splash=0`: 9 композиций × «сбоку»/«сверху»; перетаскивание в обоих видах (головка под пальцем, ракурс меняется на ходу, соседи расступаются); стрелки; ширина 375 px; консоль без ошибок, нет 404 на `.webp`. Скриншоты «после» тех же кадров, что в Task 0.
- [ ] **Step 2:** `http://localhost:8000/?splash=0` (обычный режим) — без изменений, старые картинки.
- [ ] **Step 3:** финальное ревью ветки свежим агентом; поправить CRITICAL/HIGH.
- [ ] **Step 4:** PR в `main` с Rulings и скриншотами «до/после»; не сливать без «да».

---

## Rulings (решения этого плана, с ценой ошибки)

| # | Решение | Почему | Цена ошибки |
|---|---|---|---|
| R1 | `sharp` как devDependency для `prep` | В Node нет кодирования WebP и чтения PNG без библиотек; сайт её не грузит | Низкая: `npm i` для тех, кто перегенерирует; на сайт не влияет |
| R2 | Картинка режется в квадрат вокруг вырезки (+4%) | Тогда `cx, cy, w` — доли одной стороны, как у `photo`; рисование не знает про пропорции | Низкая: немного прозрачных полей в файле |
| R3 | Данные пишутся в сгенерированный блок `FLOWER_VIEWS` в `library.js`, виды ссылаются на него | Пользователь просил три ракурса в `library.js`; блок между маркерами переписывается скриптом без ручных правок | Низкая: при ручной правке внутри блока её сотрёт следующий запуск |
| R4 | `headSize` (радиус модели) не меняется ни у одного вида | Требование «size прежний», тесты видимости на нём | Средняя: см. вопрос ниже про 5 видов без старого фото |
| R5 | Зелень сверху — свой побег сбоку, лёжа наружу, × 1.6 | Так в прототипе; `*_top.png` зелени — вид на кончик побега, рядом с цветами выглядит как ещё одна «головка» | Низкая: переключается одной строкой в `shotPose` |
| R6 | Доворот лица к камере не применяется (0 из 15°), зеркалирования нет | Пороги 30/60 — по честному углу; зеркало перевернуло бы свет «слева сверху» | Низкая: если в браузере плохо — включить доворот до 15° |
| R7 | Старые `q34` не удаляются, а переносятся в `fal/old/` | Нужны для «до/после» и для отката, если новые хуже | Нулевая: папка вне git |
| R8 | Видимость сбоку считается по форме нарисованного ракурса (`h/w`) | Спека: «считается по нарисованной форме» | Средняя: может покраснеть пресет — тогда стоп и отчёт (Task 4 Step 4) |
| R9 | Превью — `node tools/dev-server.js` на порту 8000 вместо `python3 -m http.server` | На этой машине нет Python; сервер того же проекта, добавлен только MIME `.webp` | Нулевая |

## Вопрос пользователю (один)

У пяти видов нет старого фото: подсолнух, ромашка, тюльпан сиреневый, лаванда, гипсофила. Их `headSize` в 3D — размер старой рисованной головки (34 × scale): подсолнух 37 единиц, ромашка 29, тогда как роза 86, пион 96. С новыми фото подсолнух будет заметно меньше розы, хотя в жизни (12 см) больше. **Рекомендую на этом этапе оставить как есть** (R4, тесты не трогаем) и выровнять размеры по `cm.head` отдельной задачей; альтернатива — выровнять сейчас (физика и видимость пересчитаются, возможно придётся разбираться с тестами).
