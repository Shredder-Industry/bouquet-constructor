# Снимки готовых букетов в карточках — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** во вкладке «Готовые» каждая карточка показывает снимок самого букета с 3D-сцены вместо кружков с цветами.

**Architecture:** снимки делаются заранее со стенда (`?stand=N&cutout=1`) на прозрачной сцене, сжимаются `sharp` в `assets/presets/<id>.webp`; размеры пишутся в `js/preset-shots.js`. Карточку рисует чистая функция из `js/preset-card.js`; без снимка — прежние кружки.

**Tech Stack:** классические скрипты в браузере (без сборки), three.js-модуль сцены, `node --test`, `sharp`.

**Spec:** `docs/superpowers/specs/2026-12-08-preset-shots-design.md`

## Global Constraints
- Без сборки и новых зависимостей на сайте; `sharp` только в `tools/`.
- Классический скрипт: глобальные имена не пересекаются с другими `js/*.js` (`tests/scripts.test.js`).
- Картинки: `loading="lazy"`, `width`/`height` заданы, `alt=""` (название уже в карточке).
- Все снимки вместе — ориентир до 400 КБ.

## Review Focus
- Букет без `id` или без снимка в `PRESET_SHOTS` → прежние кружки, не пустая плашка. (Task 2, тест)
- `id` с кавычками/угловыми скобками не ломает разметку → экранирование. (Task 2, тест)
- `cutout` на непрозрачной сцене → понятная ошибка, а не белый фон. (Task 1, код)
- Снимок, сделанный пока модели цветов ещё грузятся → `snapshot` уже ждёт `heads.ready()` и бросает `FLOWERS_LOADING`; инструмент показывает ошибку и даёт повторить. (Task 3)
- Новый `<id>.png` в `raw/` без пары в `shop.js` → `prep:presets` пропускает с предупреждением. (Task 3)

---

### Task 1: прозрачный снимок со стенда

**Files:**
- Modify: `js/stage3d/stage.js` (`snapshot`)
- Modify: `js/app.js` (STAND-блок, `startStage`)

**Interfaces:**
- Produces: `snapshot({ cutout?: boolean }) → Promise<string>` (PNG base64). `cutout: true` — прозрачный фон, студия не выключается (на прозрачной сцене это только контактная тень); на непрозрачной сцене — `Error('cutout needs a transparent stage')`.
- Produces: на странице `?stand=N&cutout=1` сцена прозрачная, `window.standShot() → Promise<string>` (ждёт, пока сцена создана).

- [ ] Step 1: в `snapshot` ветка `cutout`: `setClearColor(0x000000, 0)` вместо белого, `setStudio(false)` не вызывать; проверка `world.clear.alpha === 0`.
- [ ] Step 2: в `app.js` `STAND_CUTOUT = STAND && STAND_QUERY.has('cutout')`; `transparent: STAND_CUTOUT || SHOP.stage?.transparent`; `window.standShot` в STAND-режиме.
- [ ] Step 3: проверка в браузере: `?stand=0&cutout=1&splash=0`, `await standShot()` → PNG с прозрачными углами.
- [ ] Step 4: `npm test` — без новых падений (база: 3 известных падения wrap-geom).

### Task 2: карточка со снимком

**Files:**
- Create: `js/preset-card.js`, `js/preset-shots.js`, `tests/preset-card.test.js`
- Modify: `js/shop.js` (поле `id` у 9 букетов), `js/app.js` (`presetThumbs`), `index.html` (два скрипта перед `app.js`), `css/atelier.css`

**Interfaces:**
- Produces: `PRESET_SHOTS: {[id]: {w: number, h: number}}` (пишется Task 3; пока пустой объект).
- Produces: `presetShot(preset, shots) → string|null` — HTML `<img class="cshot-img" src="assets/presets/<id>.webp" alt="" loading="lazy" width height>` или `null`.

- [ ] Step 1: тесты: со снимком → `src="assets/presets/gentle.webp"`, `width="w"`, `height="h"`, `loading="lazy"`, `alt=""`; без `id` → `null`; `id` нет в `shots` → `null`; `id` `a"<b` экранирован.
- [ ] Step 2: `npm test -- tests/preset-card.test.js` → FAIL.
- [ ] Step 3: реализация; `presetThumbs` в `app.js`: `presetShot(p, PRESET_SHOTS)` → `<span class="cthumbs cshot">тег + картинка</span>`, иначе прежние кружки.
- [ ] Step 4: id: `gentle, sunny, classic, spring, bear-peony, sweet-morning, for-mom, kids-party, confession`.
- [ ] Step 5: CSS: `.cshot` выше плашки (≈150px, первая ≈200px), картинка по высоте, низ по нижнему краю.
- [ ] Step 6: `npm test` → зелёно, кроме трёх известных.

### Task 3: инструмент и подготовка снимков

**Files:**
- Create: `tools/preset-shots.html`, `tools/prep-presets.mjs`, `assets/presets/*.webp`
- Modify: `package.json` (`prep:presets`), `.gitignore` (`assets/presets/raw/`), `js/preset-shots.js` (переписан скриптом)

**Interfaces:**
- Consumes: `window.standShot`, `SHOP.presets[].id`.
- Produces: `assets/presets/<id>.webp`, `PRESET_SHOTS` с размерами.

- [ ] Step 1: `tools/preset-shots.html`: iframe на каждый букет `../index.html?stand=i&cutout=1&splash=0`, превью + ссылка «скачать `<id>.png`», кнопка «Скачать все», ошибка — «Повторить».
- [ ] Step 2: `prep-presets.mjs`: `raw/<id>.png` → `trim()` → высота 360 → WebP (quality 80, alphaQuality 90) → `assets/presets/<id>.webp`; пишет `js/preset-shots.js`; предупреждает о файлах без букета и букетах без файла; печатает общий размер.
- [ ] Step 3: снять 9 PNG, `npm run prep:presets`, сумма ≤ 400 КБ.
- [ ] Step 4: браузер 375×812 и 1440×900: снимки в карточках, без прямоугольника фона, консоль чистая; `npm test`.
- [ ] Step 5: коммиты по задачам, push, PR в `main`; мерж — после «да» пользователя (мерж = выкладка на Pages).
