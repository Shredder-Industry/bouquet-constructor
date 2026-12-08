# Phone screen, variant A — plan

Mockups: canvas «Варианты экрана конструктора» (https://claude.ai/artifact/PUG9gtCK94bZ8ha4hbEHKW), variant A and its
three states. Phone only (< 960 px); the desktop builder does not change.

Goal: the bouquet takes about two thirds of the phone screen, the catalogue panel opens lower by default, all five
tabs fit in one row, the «odd number» note no longer holds a strip of the stage, and a first-visit cue says the bouquet
turns under a finger. No feature is removed or hidden behind a new menu.

## Steps (each: test first where there is logic, then the browser check at 375×812 and 375×667)

1. **Lower default panel** — `js/sheet.js`: `HALF_SHARE` .45 → .30, new `HALF_MIN` 220 px floor (a short phone keeps
   the tabs, the filter chips and a row). Peek stays 92. The workshop's `SHELF_H` default is untouched.
   Tests: `tests/sheet.test.js` heights for 844 and 667 screens.
2. **Five tabs in one row** — `index.html`: an icon per tab (new `<symbol>`s), the label in a span; the wrap tab reads
   «Упаковка» on a phone, «Оформление» on the desktop. `css/app.css` phone block: a 5-column grid, icon over label,
   counts as a badge on the icon, the selected tab a filled pill. Same ids, roles, `aria-controls`, `data-tab`.
3. **Brief odd-number note** — `js/app.js renderStatus`: on a phone the green «N — нечётное число…» note shows for a few
   seconds after the count changes, then goes. Warnings (even number with «+1 цветок», the limit, empty bouquet, gifts
   off the stage) stay as they are. `css/app.css`: the stage keeps its banner strip only for those lasting notes.
4. **Turn cue** — a small «↻ Крутите пальцем» pill over the stage on the WebGL side view, until the first touch on the
   bouquet or a few seconds; shown once per browser (`localStorage`, safe when storage is missing).

## Features that must keep working (checked after the last step)

- [ ] Сбоку / Сверху; «Показать вживую» (and in the order view); Перемешать; Очистить + «Вернуть» in the toast
- [ ] Stem count pill, size pill, tilt button (sensor phones), selection bar (Убрать, Все N, «Где стоят» chips)
- [ ] Empty-bouquet note, 3D error with «Попробовать снова»
- [ ] All banners: limit, even number with «+1 цветок», odd number, empty, gifts off the stage
- [ ] Panel: handle tap cycle, drag peek / half / full, list scroll, the tab row as a grip
- [ ] Tabs: Готовые (presets, «соберите с нуля»), Цветы (filters, add, steppers, count badge), Подарки (count badge),
      Оформление (wraps, ribbons), Открытка (mode, text, counter, phrases)
- [ ] Order bar: sum opens the order, «Заказать», WhatsApp link on the desktop; order view and back
- [ ] Workshop catalogue (`?catalogue=workshop`): shelf, default shelf height
- [ ] Desktop (1280): unchanged
- [ ] `npm test`: no new failures (baseline 2026-12-09: 709 / 712, 3 greenery-geometry failures already on main)
