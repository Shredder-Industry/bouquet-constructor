# Бумага WebGL: квадратные листы (A3) — план исполнения

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** бумага на WebGL-сцене — квадратные листы, собранные у перевязки, с острыми углами и заломами, вместо гладкого конуса.

**Architecture:** построение листа из черновика `docs/mockups/wrap-sheets.js` переносится в `js/wrap-geom.js` как
`wrapGeomSquareSheet`; `wrapGeomPaper(heads, R)` строит из него 8 листов. Сигнатура и вид результата
`wrapGeomPaper` не меняются, поэтому `js/stage3d/*` не трогаем.

**Tech Stack:** классические скрипты (глобалы в браузере, `module.exports` в Node), `node --test`, three.js на сцене.

**Spec:** `docs/superpowers/specs/2026-12-04-bouquet-webgl-paper-sheets-design.md`

## Global Constraints

- Только `?engine=webgl`; обычный режим и `?engine=3d` не меняются.
- `wrapGeomPaper(heads, R)` → массив `{positions: Float32Array, uvs: Float32Array, indices: Uint32Array}`, без новых полей.
- Конус (`wrapGeomCone`, `wrapGeomFitTopR`, `wrapGeomPaperRadius`) не меняется; складки и отгиб — только наружу.
- `js/stage3d/wrap.js`, `stage.js`, `looks.js` не меняются.
- Бумага ≤ 60 000 треугольников на букет; iPhone, 51 стебель — ≥ 45 кадров/с.
- Новые глобальные имена в `js/wrap-geom.js` — с префиксом `wrapGeom` / `WRAP_GEOM_` (`tests/scripts.test.js`).
- Допуски нынешних тестов `tests/wrap-geom.test.js` не ослаблять.

## Review Focus

- Букет из 1 стебля и из 51: листы без NaN, головки внутри — тест в задаче 2 гоняет оба размера.
- Букет только из зелени (все `filler`): конус берёт минимальный радиус, листы строятся — тест в задаче 2.
- Стебли над передним краем / в щелях между передними листами — автотест щелей в задаче 2 + глаза в задаче 3.
- Вид «Сверху»: углы листов не закрывают головки сверху — глаза в задаче 3.
- Снимок «Показать вживую» (768×1024) с новой бумагой — глаза в задаче 3.

---

### Task 1: один квадратный лист

**Files:**
- Modify: `js/wrap-geom.js` (рядом с `wrapGeomSheet`; экспорт в конце файла)
- Test: `tests/wrap-geom.test.js`

**Interfaces:**
- Produces: `wrapGeomSquareSheet({R, phi, span, side, topY, topR, cornerY, push, pleats, seed}) →
  {positions, uvs, indices}`; сетка `WRAP_GEOM_SQ_NU = 72` по ширине, `WRAP_GEOM_SQ_NV = 44` по высоте, вершина
  `(i, j)` на индексе `j * (NU + 1) + i`, ряд `j = 0` — низ (под перевязкой), `j = NV` — верхний угол.
  Экспортируются также `WRAP_GEOM_SQ_NU`, `WRAP_GEOM_SQ_NV`, `wrapGeomCone`, `wrapGeomConeR`.

- [ ] **Step 1: тесты (падают).** В `tests/wrap-geom.test.js`, на `R` и `heads` из шапки файла, лист
  `sheet = wrapGeomSquareSheet({ R, phi: -Math.PI / 2, span: 2.3, side: 1.25, topY, topR, cornerY: topY, push: 0, pleats: 8, seed: 1 })`,
  где `{topY, topR} = wrapGeomCone(heads, R)`:
  - `'a square sheet pleats deeper at the tie than near its top'`: размах радиуса по ряду
    (`max − min` от `hypot(x, z)`) в ряду `j = Math.round(NV * .15)` больше, чем в ряду `j = Math.round(NV * .85)`.
  - `'a square sheet has a top corner above its side edges'`: `y` вершины `(NU / 2, NV)` больше `y` вершин
    `(0, NV)` и `(NU, NV)` хотя бы на `.1 * R`.
  - `'a square sheet never dips inside the cone'`: для каждой вершины
    `hypot(x, z) >= wrapGeomConeR(Math.min(y, topY), R, topY, topR) - .01 * R`.
  - `'a square sheet is a valid grid'`: `positions.length / 3 === (NU + 1) * (NV + 1)`, всё конечное, индексы в
    пределах, `uvs.length / 2 === positions.length / 3`.
- [ ] **Step 2:** `node --test tests/wrap-geom.test.js` → 4 новых падают (`wrapGeomSquareSheet is not a function`).
- [ ] **Step 3:** перенести `wrapSheetsSheet` и `wrapSheetsCrease` из `docs/mockups/wrap-sheets.js` как
  `wrapGeomSquareSheet` / `wrapGeomCrease`, константы с префиксом `WRAP_GEOM_SQ_`: `TIE_S .36`, `SKIRT .06`,
  `MAX_PLEAT .11`, `SHARP .55`, сетка 72 × 44. Значения — как в черновике сейчас (боковые углы `.66 + rand·.1`,
  край `pow(edge, 2.4)`, отгиб краёв `.05 R`, верха `.05 R`). Комментарии как в черновике.
- [ ] **Step 4:** `node --test tests/wrap-geom.test.js` → всё проходит.
- [ ] **Step 5:** `git commit -m "feat: a square paper sheet gathered at the tie (wrap-geom)"`

### Task 2: бумага букета из квадратных листов

**Files:**
- Modify: `js/wrap-geom.js` — `wrapGeomPaper`, `WRAP_GEOM_LAYERS`; удалить `wrapGeomSheet` и `WRAP_GEOM_NU/NV`,
  если больше не нужны
- Test: `tests/wrap-geom.test.js`

**Interfaces:**
- Consumes: `wrapGeomSquareSheet` (задача 1).
- Produces: `wrapGeomPaper(heads, R)` — прежняя сигнатура; 8 листов: сначала 5 задних, потом 3 передних.

- [ ] **Step 1: тесты (падают на старой бумаге).**
  - `'the paper is eight square sheets, the front three outside the back five'`: `paper.length === 8`; у каждого
    переднего листа (индексы 5–7) средний радиус вершин верхней половины больше среднего радиуса задних (0–4) на тех
    же азимутах (бин ±.2 рад) — хотя бы в 2/3 бинов, где есть оба.
  - `'the paper stays under 60k triangles'`: `Σ indices.length / 3 <= 60000`.
  - `'no deep gap between front sheets'`: в передней половине (`z > 0`) 48 бинов по азимуту, край бина = max `y`;
    для каждого бина `edge[k] >= Math.min(max(edge[k-6..k-1]), max(edge[k+1..k+6])) - .15 * R` (бины без вершин
    пропустить).
  - `'paper builds for 1 and 51 stems and for greenery only'`: `wrapGeomPaper` на букете из 1 розы, из 51
    (`kinds[i % kinds.length]`) и из одних `eucalyptus` — 8 листов, всё конечное.
- [ ] **Step 2:** `node --test tests/wrap-geom.test.js` → новые падают (листов 9, не 8).
- [ ] **Step 3:** `wrapGeomPaper` = `wrapSheetsPaper` из черновика: слои
  `{ n: 5, span: 2.3, side: 1.25, lift: .16, push: 0, start: -π/2, pleats: 8 }` и
  `{ n: 3, span: 1.9, side: 1.1, lift: .16, push: .07, start: π/2 − .85, pleats: 6 }`, верхний угол по той же
  наклонной (`frontEnd + lift + (topY − frontEnd − lift) · ((1 − sin a)/2)^.7`) плюс `sin(k·2.3 + li)·.06 R`.
- [ ] **Step 4:** `npm test` → всё зелёное, включая старые проверки бумаги (головки внутри, листы окружают головки,
  край сзади выше на `.4 R`). Если падает тест щелей — поднять передние листы / нахлёст, а не порог.
  Известный нестабильный тест «one drag step … under 4 ms» перезапустить отдельно.
- [ ] **Step 5:** `git commit -m "feat: the WebGL paper is square sheets gathered at the tie, pleated and layered"`

### Task 3: просмотр, черновик, проверка

**Files:**
- Delete: `docs/mockups/wrap-sheets.html`, `docs/mockups/wrap-sheets.js` (бумага теперь в приложении, смотреть её —
  `docs/mockups/stage3d-check.html` и само приложение)

- [ ] **Step 1:** удалить черновые файлы; `grep -rn "wrap-sheets" --include='*.js' --include='*.html' --include='*.md' .`
  находит только спеку/план.
- [ ] **Step 2: глаза в браузере** (`static`, `/?engine=webgl&splash=0`): 9 готовых букетов × крафт / белая / фетр /
  графит, «Сбоку» и «Сверху»; 51 стебель. Нет: головок сквозь бумагу, стеблей над передним краем и в щелях, «крыльев».
  Снимок «Показать вживую» — без артефактов (смотреть `stage.snapshot()` на `stage3d-check.html`, без запроса в fal).
  Найденное — правка чисел в `js/wrap-geom.js`, тесты снова зелёные.
- [ ] **Step 3:** `npm test` — зелёный.
- [ ] **Step 4:** `git commit -m "chore: the paper-sheets spike is in the app now; drop the mockup"`
- [ ] **Step 5: ревью всей ветки** одним свежим ревьюером (самая сильная модель), исправить критичное и важное.
- [ ] **Step 6: iPhone пользователя:** `http://<ipconfig getifaddr en0>:8000/?engine=webgl&fps=1`, 51 стебель,
  ≥ 45 кадров/с, бумага на 4 упаковках. После «ок» — PR с merge-коммитом.
