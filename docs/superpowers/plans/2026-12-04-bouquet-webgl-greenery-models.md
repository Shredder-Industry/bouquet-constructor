# A1: лаванда и эвкалипт заново — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (исполнение сам + один свежий ревьюер). Steps use checkbox (`- [ ]`) syntax.

**Goal:** новые модели лаванды и эвкалипта с прямых фото сбоку, которые сцена ставит прямо.

**Architecture:** наклон фото, по которому сделана модель, едет в самом GLB (`asset.extras.photoTip`, радианы);
`compress-glb.mjs --tip DEG` его пишет, сцена (`heads.js`) читает через чистую функцию из `js/bloom-cut.js`. Без
отметки — прежние 35°.

**Tech Stack:** Node (node:test), three.js, sharp, fal Hunyuan3D v3.

**Spec:** `docs/superpowers/specs/2026-12-04-bouquet-webgl-greenery-models-design.md`

## Global Constraints
- fal: $0.525 за модель, $1.05 за обе; запуск только после «да» пользователя на точную цену.
- `lavender-mid.glb` + `eucalyptus-mid.glb` ≤ 1.32 МБ вместе (средний уровень всех 16 ≤ 8 МБ).
- Остальные 14 видов, обычный режим и `?engine=3d` не меняются.
- `mesh-src/` и `fal/` не в git; старые исходники откладываются в `assets/flowers/mesh-src/old-a1/`, не удаляются.

## Review Focus
- Модель без `extras` или с `extras` без `photoTip` (14 старых видов) — наклон 35°, как раньше → тест в Task 1.
- `photoTip: 0` — наклона нет (0 не путается с «нет отметки») → тест в Task 1.
- `photoTip` не число (строка, NaN) — 35°, без падения → тест в Task 1.
- `--tip` с нечисловым значением — `compress-glb.mjs` падает с понятной ошибкой, файл не пишется → проверка в Task 2.
- Зелень в букете из 51 стебля не торчит выше роз и не пропадает → глазами в Task 4.

---

### Task 1: наклон из отметки в файле

**Files:**
- Modify: `js/bloom-cut.js`, `js/stage3d/heads.js:12,31,61-63`
- Test: `tests/bloom-cut.test.js`

**Interfaces:**
- Produces: `photoTipOf(extras: object|undefined) → number` (радианы) в `js/bloom-cut.js`, экспорт в `module.exports`
  и classic-script global.

- [ ] **Step 1: тесты**
```js
test('a model without a mark is tipped back the 3/4 photo\'s 35 degrees', () => {
  assert.equal(photoTipOf(undefined), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({}), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({ bloomCut: { y: 1 } }), BLOOM_CUT_TIP);
});
test('a model made from a side photo is not tipped', () => { assert.equal(photoTipOf({ photoTip: 0 }), 0); });
test('a broken mark falls back to 35 degrees', () => {
  assert.equal(photoTipOf({ photoTip: 'x' }), BLOOM_CUT_TIP);
  assert.equal(photoTipOf({ photoTip: NaN }), BLOOM_CUT_TIP);
});
```
- [ ] **Step 2:** `npm test` — три новых падают (`photoTipOf is not a function`).
- [ ] **Step 3:** `photoTipOf` — `Number.isFinite(extras?.photoTip) ? extras.photoTip : BLOOM_CUT_TIP`. В `heads.js`
  `measure(root, precutY, tip)` берёт наклон параметром; `prepare` передаёт `photoTipOf(gltf.asset?.extras)`;
  `PHOTO_TIP` заменяется на `PHOTO_TIP_OF = extras => photoTipOf(extras)` (читается при вызове, как остальные globals).
  Поправить шапку-комментарий heads.js («tipped back from its photo»).
- [ ] **Step 4:** `npm test` — зелёный.
- [ ] **Step 5:** коммит `feat: the stage tips a model by the photo it was made from (asset.extras.photoTip)`.

### Task 2: сборка пишет отметку

**Files:**
- Modify: `tools/compress-glb.mjs`, `tools/build-flower-meshes.mjs:23-25,48`, `docs/mockups/mesh-check.js:34`

**Interfaces:**
- Consumes: `photoTipOf`, `BLOOM_CUT_TIP` из `js/bloom-cut.js`.
- Produces: `compress-glb.mjs SIZE in out [--tip DEG]` → `asset.extras.photoTip = DEG·π/180`; `bloomTriangles`
  наклоняет на него. Без `--tip` файл как сейчас (без `photoTip`).

- [ ] **Step 1:** `--tip` в `parseArgs`; нечисловое → `throw new Error('--tip is degrees, like 0 or 35')` до записи.
  `bloomTriangles(json, bin, tip)`; `extras` дописывается так же, как `bloomCut` (не затирая его).
- [ ] **Step 2:** `build-flower-meshes.mjs`: `PHOTO_OF = { lavender: 's55_1', eucalyptus: 's55_2' }`,
  `SIDE_TIP_DEG = 0`; для видов из `PHOTO_OF` добавляет `--tip 0`. Комментарий над `PHOTO_OF` — без «R12 … for now».
- [ ] **Step 3:** `mesh-check.js`: фото рядом с моделью — `<kind>_s55_1` / `_s55_2` для этих двух (та же таблица,
  копией с комментарием-ссылкой на build-flower-meshes.mjs).
- [ ] **Step 4 (проверка):** `node tools/compress-glb.mjs 512 assets/flowers/mesh-src/rose_red.glb /tmp/x.glb --tip abc`
  → ошибка, файла нет; `node tools/build-flower-meshes.mjs rose_red` даёт те же размеры, что в git (`git status`
  чистый по rose_red). Скретч: временные файлы в scratchpad, не в `/tmp`.
- [ ] **Step 5:** коммит `feat: build-flower-meshes marks models made from a side photo (--tip 0)`.

### Task 3: генерация (платно) и сборка уровней

- [ ] **Step 1:** назвать цену ($1.05 за 2 модели) и дождаться «да».
- [ ] **Step 2:** `mkdir -p assets/flowers/mesh-src/old-a1 && mv assets/flowers/mesh-src/{lavender,eucalyptus}.glb assets/flowers/mesh-src/old-a1/`
- [ ] **Step 3:** `node --env-file=.env.local tools/gen-flowers-3d.mjs assets/flowers/mesh-src lavender --photo=s55_1`,
  затем `… eucalyptus --photo=s55_2` (фоном; при сбое — перезапуск той же командой, он продолжит по `.request.json`).
- [ ] **Step 4:** `node tools/build-flower-meshes.mjs lavender eucalyptus` → сумма mid обоих ≤ 1.32 МБ. Если больше —
  показать пользователю цифры и предложить меньшую текстуру для них.

### Task 4: глазами, размер, iPhone

- [ ] **Step 1:** `mesh-check.html` (перезагрузка `cache:'reload'`): обе модели стоят, колоса раздельно, листья круглые,
  цвет как на фото. Снимки пользователю.
- [ ] **Step 2:** букет `?engine=webgl`: 11 роз + 4 эвкалипта + 3 лаванды и пресет на 51 стебель — зелень видна,
  не выше роз заметно. Если длина/размер плохие — подстройка размера только для этих моделей (решение показать
  пользователю до коммита).
- [ ] **Step 3:** одобрение пользователя глазами; iPhone: `http://<ipconfig getifaddr en0>:8000/?engine=webgl&fps=1`.
- [ ] **Step 4:** коммит GLB `assets/flowers/mesh/{lavender,eucalyptus}-{high,mid,low}.glb`:
  `assets: lavender and eucalyptus rebuilt from their side photos`.

### Task 5: ревью и PR
- [ ] `npm test` зелёный (нестабильный «one drag step … under 4 ms» — перепрогнать отдельно).
- [ ] Один свежий ревьюер на весь diff; исправить важное.
- [ ] Ветка `feat/webgl-greenery-models`, PR, merge-коммит после одобрения; предложить обновить
  `~/Desktop/Dev Settings/PROJECTS.md`.
