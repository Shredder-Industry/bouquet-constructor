/* Intro splash: "Sana Flowers" framed by vines, with vector flowers in three layers of depth.
   Scrolling / swiping up first opens the flowers as far as you scroll, then carries the splash away to the constructor.
   Shown on the first visit only; skipped for shared bouquet links. Flowers: js/splash-flowers.js, vines: js/splash-vines.js. */

const SPLASH_SEEN_KEY = 'sf-splash-seen';
const SPLASH_BLOOM_END = .45;   // share of the scroll spent opening the flowers; the rest carries the splash away
const SPLASH_DEPART_AT = .6;    // a release past this share leaves, below it stays fully open
const SPLASH_BUD = .1;          // how open the flowers are before any scroll
const SPLASH_SWIPE_PX = 620;    // finger travel for the whole thing
const SPLASH_WHEEL_PX = 1000;   // wheel travel for the whole thing
const SPLASH_FOLLOW = .14;      // share of the remaining distance covered per frame
const SPLASH_SMALL = 700;       // narrower screens get smaller flowers and fewer petals
const SPLASH_PETALS = 14;
const SPLASH_BOKEH = 9;          // soft discs of light drifting in the air
const SHARED_LINK_PREFIX = '#b=';

/* [model, x%, y%, size px on desktop, rotation°, layer] */
const SPLASH_FLOWERS = [
  ['peony', 18, 24, 180, 10, 'far'], ['cosmos', 84, 18, 150, -20, 'far'], ['rose', 12, 76, 160, 30, 'far'],
  ['ranunculus', 88, 74, 170, 0, 'far'], ['anemone', 52, 9, 120, 15, 'far'],
  ['cosmos', 27, 35, 115, 10, 'mid'], ['rose', 74, 33, 105, -15, 'mid'], ['anemone', 25, 66, 110, 25, 'mid'],
  ['peony', 76, 68, 120, -30, 'mid'], ['ranunculus', 70, 84, 88, 20, 'mid'],
  ['peony', 7, 10, 250, 18, 'near'], ['rose', 94, 11, 215, -20, 'near'], ['ranunculus', 6, 91, 225, -10, 'near'],
  ['anemone', 95, 90, 230, 14, 'near'],
];
/* vector sprigs floating in the middle layer: [x%, y%, size px, rotation°, bend variant] */
const SPLASH_SPRIGS = [[36, 18, 110, -70, 2], [60, 20, 100, 60, 0], [16, 50, 120, 100, 1], [86, 50, 120, -100, 2], [30, 82, 100, 200, 0]];
const SPLASH_VINE_LEAF = { big: 22, small: 15 };   // px, leaf size of the frame
const SPLASH_VINE_OVERLAP = 24;   // px the corner vines run past the middle, so they meet without a gap
const SPLASH_CORNERS = [['tl', -1], ['tr', 1], ['bl', -1], ['br', 1]];   // corner, sideways direction it parts to
const SPLASH_APPEAR_DELAY = { far: 0, mid: .35, near: .15 };   // s; layers appear one after another

/** @param {{seen: boolean, hash: string, search: string}} env */
function shouldShowSplash({ seen, hash, search }) {
  const forced = new URLSearchParams(search).get('splash');
  if (forced === '1') return true;
  if (forced === '0') return false;
  return !seen && !hash.startsWith(SHARED_LINK_PREFIX);
}
const easeOut = x => 1 - (1 - x) * (1 - x);
const clamp01 = v => Math.min(1, Math.max(0, v));
/** target after dragging from y0 to y (upwards is positive), starting at t0 */
const swipeTarget = (t0, y0, y, px) => clamp01(t0 + (y0 - y) / px);
/** how open the flowers are (0..1) at progress p */
const bloomOf = p => clamp01(p / SPLASH_BLOOM_END);
/** how far the splash has left (0..1) at progress p */
const departOf = p => clamp01((p - SPLASH_BLOOM_END) / (1 - SPLASH_BLOOM_END));
/** where a released scroll comes to rest: blooming stays put, leaving finishes or falls back to fully open */
const settleTarget = target => {
  if (target <= SPLASH_BLOOM_END) return target;
  return target > SPLASH_DEPART_AT ? 1 : SPLASH_BLOOM_END;
};
const stepProgress = (p, target, k) => {
  const next = p + (target - p) * k;
  return Math.abs(target - next) < .001 ? target : next;
};

/* the name is written by hand: a soft-edged mask sweeps left to right like a pen while the letter outlines draw and the ink fills in */
const HELLO_SVG = '<svg class="sp-hello" viewBox="0 0 1000 300" aria-hidden="true"><defs>'
  + '<linearGradient id="sp-ink" x1="0" x2="1"><stop offset="0" stop-color="#8E4E58"/><stop offset="1" stop-color="#5E3238"/></linearGradient>'
  + '<linearGradient id="sp-pen"><stop offset="0" stop-color="#fff"/><stop offset=".92" stop-color="#fff"/>'
  + '<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
  + '<mask id="sp-write" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="300">'
  + '<rect class="sp-pen" x="-1120" y="0" width="1120" height="300" fill="url(#sp-pen)"/></mask></defs>'
  + '<g mask="url(#sp-write)"><text class="sp-ink-line" x="500" y="205" text-anchor="middle">Sana Flowers</text>'
  + '<text class="sp-ink-fill" x="500" y="205" text-anchor="middle">Sana Flowers</text></g></svg>';
/* a hand-drawn sprig under the name, drawn once the name is written */
const FLOURISH_SVG = '<svg class="sp-flourish" viewBox="0 0 240 30" aria-hidden="true" fill="none" stroke-linecap="round">'
  + '<path class="sp-fl-line" pathLength="1" d="M8 18C60 8 100 26 120 15C140 4 180 24 232 12"/>'
  + '<path class="sp-fl-leaf" d="M120 15C112 6 116 1 124 2C126 8 124 12 120 15Z"/>'
  + '<path class="sp-fl-leaf" d="M120 15C128 22 126 28 118 27C115 22 116 18 120 15Z"/></svg>';
const HELLO_FONT = '200px "Great Vibes"';
const HELLO_FONT_WAIT_MS = 1500;   // start writing anyway if the font is slow; the fallback script face is close enough

/** one corner of the frame: half the screen each way plus an overlap, so the corners meet in the middle of every edge */
const frameVine = small => vineSvg(Math.ceil(innerWidth / 2) + SPLASH_VINE_OVERLAP, Math.ceil(innerHeight / 2) + SPLASH_VINE_OVERLAP,
  small ? SPLASH_VINE_LEAF.small : SPLASH_VINE_LEAF.big);

function splashMarkup(small) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const k = small ? .62 : 1;
  const sway = () => { const t = rnd(5, 9); return `--amp:${rnd(3, 7).toFixed(1)}deg;--t:${t.toFixed(1)}s;--d0:-${rnd(0, t).toFixed(1)}s`; };
  const item = (x, y, s, r, inner, extra = '') => `<div class="sp-item" style="--x:${x}%;--y:${y}%;--s:${Math.round(s * k)}px;`
    + `--sx:${((x - 50) / 50).toFixed(2)}"><div class="sp-sway" style="--r:${r}deg;${sway()}"><div class="sp-pop"${extra}>${inner}</div></div></div>`;
  const flowers = layer => SPLASH_FLOWERS.filter(f => f[5] === layer).map(([model, x, y, s, r], i) =>
    item(x, y, s, r, flowerSvg(model, `spf-${layer}${i}`, r), ` style="--a:${(i * .1 + SPLASH_APPEAR_DELAY[layer]).toFixed(2)}s"`)).join('');
  const vines = SPLASH_CORNERS.map(([c, dir]) => `<div class="sp-vine sp-${c}" style="--sx:${dir};${sway()}">`
    + frameVine(small) + '</div>').join('');
  const sprigs = SPLASH_SPRIGS.map(([x, y, s, r, v]) => item(x, y, s, r, sprigSvg(v))).join('');
  const petals = Array.from({ length: small ? SPLASH_PETALS / 2 : SPLASH_PETALS }, () =>
    `<span class="sp-petal" style="--x:${rnd(0, 100).toFixed(0)}%;--w:${rnd(10, 20).toFixed(0)}px;--t:${rnd(10, 18).toFixed(1)}s;`
    + `--d0:-${rnd(0, 18).toFixed(1)}s;--dx:${rnd(-140, 140).toFixed(0)}px;--rot:${rnd(240, 720).toFixed(0)}deg"></span>`).join('');
  const bokeh = Array.from({ length: small ? 5 : SPLASH_BOKEH }, () =>
    `<span class="sp-bokeh" style="--x:${rnd(5, 95).toFixed(0)}%;--y:${rnd(5, 95).toFixed(0)}%;--w:${rnd(40, 140).toFixed(0)}px;`
    + `--t:${rnd(14, 24).toFixed(1)}s;--d0:-${rnd(0, 24).toFixed(1)}s;--dx:${rnd(-40, 40).toFixed(0)}px;--dy:${rnd(-60, -20).toFixed(0)}px"></span>`).join('');
  return `<div class="sp-light" aria-hidden="true"></div><div class="sp-layer sp-far">${flowers('far')}</div>`
    + `<div class="sp-haze" aria-hidden="true"></div><div class="sp-layer sp-petals">${bokeh}${petals}</div>`
    + `<div class="sp-layer sp-mid">${sprigs}${flowers('mid')}</div>`
    + `<div class="sp-brand"><h1 aria-label="Sana Flowers">${HELLO_SVG}</h1>${FLOURISH_SVG}`
    + `<p class="sp-tag">Соберите букет — мы привезём его таким же</p></div>`
    + `<div class="sp-layer sp-near">${vines}${flowers('near')}</div>`
    + `<div class="sp-hint" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"`
    + ` stroke-width="1.6"><path d="M6 14l6-6 6 6"/></svg><span>Прокрутите — цветы раскроются</span></div>`
    + `<button type="button" class="sp-skip">Пропустить</button>`;
}

function readSeen() {
  try { return localStorage.getItem(SPLASH_SEEN_KEY) === '1'; } catch { return false; }   // private mode may block storage
}
function markSeen() {
  try { localStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch { /* not remembered: the splash shows again next time */ }
}

function startSplash() {
  const body = document.body;
  const el = document.createElement('div');
  el.id = 'splash';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Sana Flowers');
  el.innerHTML = splashMarkup(innerWidth < SPLASH_SMALL);
  body.prepend(el);
  body.classList.add('splash-on');
  /* write the name only once its font is in, otherwise the pen would trace a fallback face and then jump */
  const go = () => el.classList.add('sp-go');
  Promise.race([document.fonts ? document.fonts.load(HELLO_FONT) : Promise.resolve(), new Promise(r => setTimeout(r, HELLO_FONT_WAIT_MS))])
    .then(go, go);

  let p = 0, target = 0, raf = 0, drag = null, wheelTimer = 0, mouse = { x: 0, y: 0 }, lastBloom = '';
  const flowerEls = [...el.querySelectorAll('.sp-pop > svg')], layerEls = [...el.querySelectorAll('.sp-layer')];
  /* custom properties restyle everything below where they are set, so each lives as low as it can:
     --sp-e on body (the constructor fades in with it), --sp-bloom on each flower only, the pointer offset on each layer */
  const draw = () => {
    body.style.setProperty('--sp-e', easeOut(departOf(p)).toFixed(4));
    const bloom = (SPLASH_BUD + (1 - SPLASH_BUD) * easeOut(bloomOf(p))).toFixed(3);
    if (bloom !== lastBloom) { flowerEls.forEach(f => f.style.setProperty('--sp-bloom', bloom)); lastBloom = bloom; }
    layerEls.forEach(l => { l.style.setProperty('--sp-mx', mouse.x.toFixed(3)); l.style.setProperty('--sp-my', mouse.y.toFixed(3)); });
  };
  const finish = () => {
    markSeen();
    removeEventListener('keydown', onKey);
    removeEventListener('resize', onResize);
    el.remove();
    body.classList.remove('splash-on');
    body.style.removeProperty('--sp-e');
  };
  const tick = () => {
    p = stepProgress(p, target, SPLASH_FOLLOW);
    draw();
    if (p === 1) { raf = 0; finish(); return; }
    raf = p === target && !drag ? 0 : requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const settle = () => { target = settleTarget(target); kick(); };
  const leave = () => { target = 1; kick(); };
  const onKey = e => { if (['ArrowDown', 'PageDown', ' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); leave(); } };

  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.sp-skip')) return;
    drag = { y: e.clientY, t0: target };
    el.classList.add('sp-grabbing');
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') mouse = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 };
    if (drag) target = swipeTarget(drag.t0, drag.y, e.clientY, SPLASH_SWIPE_PX);
    kick();
  });
  const release = () => { if (!drag) return; drag = null; el.classList.remove('sp-grabbing'); settle(); };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('wheel', e => {
    e.preventDefault();
    target = clamp01(target + e.deltaY / SPLASH_WHEEL_PX);
    kick();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(settle, 160);
  }, { passive: false });
  el.querySelector('.sp-skip').addEventListener('click', leave);
  let resizeTimer = 0;   // the frame is sized to the screen: redraw it after a rotation or window resize
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => el.querySelectorAll('.sp-vine').forEach(v => { v.innerHTML = frameVine(innerWidth < SPLASH_SMALL); }), 200);
  };
  addEventListener('resize', onResize);
  addEventListener('keydown', onKey);
  draw();
  el.querySelector('.sp-skip').focus({ preventScroll: true });
}

if (typeof window !== 'undefined'
  && shouldShowSplash({ seen: readSeen(), hash: location.hash, search: location.search })) startSplash();

if (typeof module !== 'undefined') module.exports = {
  shouldShowSplash, easeOut, swipeTarget, settleTarget, stepProgress, bloomOf, departOf, SPLASH_FLOWERS, SPLASH_SPRIGS, SPLASH_BLOOM_END,
};
