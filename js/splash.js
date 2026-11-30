/* Intro splash: a studio flower photograph on a wine backdrop, the name in a large serif rising in letter by letter.
   Depth in three layers: the photo, the name, then the same flowers cut out in front of it, so the name sits among them.
   The layers drift apart with the pointer and on scroll. The photo runs on below the screen (stems and leaves),
   so lifting it never shows an empty backdrop.
   Scrolling / swiping up (or the button) lifts the photo and the name away and lets the light constructor through.
   Shown on every load, a reload included; skipped for shared bouquet links (?splash=0 hides it, ?splash=1 forces it). Styles: css/splash.css, photos: assets/splash/. */

const SPLASH_LEAVE_AT = .3;      // a release past this share of the way leaves, below it springs back
const SPLASH_SWIPE_PX = 520;     // finger travel for the whole way
const SPLASH_WHEEL_PX = 700;     // wheel travel for the whole way
const SPLASH_FOLLOW = .12;       // share of the remaining distance covered per frame
const SPLASH_LEAVE_MS = 2400;      // the departure from where the finger let go: unhurried, eased softly at both ends
const SPLASH_LEAVE_GRACE_MS = 600; // remove the splash this long after the departure should end, even if frames are throttled
const SPLASH_PHOTO_WAIT_MS = 1800;   // start anyway if the photo is slow; the wine backdrop alone still looks right
const SPLASH_PETALS_AFTER_MS = 900;  // petals start this long after the photo begins to show, so their worker, canvas and
                                     // sprites are not set up in the same frames as the photos' first upload to the GPU;
                                     // they enter over the top edge anyway, so the wait does not show
const SPLASH_LETTER_STEP_S = .085;  // s between letters of the name rising in
const SPLASH_NAME_START_S = .9;     // s after the photo starts settling in
const SPLASH_LETTER_RISE_S = 2;     // s each letter takes to rise into place: slow and soft
const SPLASH_POINTER_FOLLOW = .06;  // share of the way to the pointer the layers drift each frame
const SPLASH_NAME = ['Sana', 'Flowers'];   // one line each, like the reference's two-line title
const SHARED_LINK_PREFIX = '#b=';

/** @param {{hash: string, search: string}} env */
function shouldShowSplash({ hash, search }) {
  const forced = new URLSearchParams(search).get('splash');
  if (forced === '1') return true;
  if (forced === '0') return false;
  return !hash.startsWith(SHARED_LINK_PREFIX);
}
const easeOut = x => 1 - (1 - x) * (1 - x);
const clamp01 = v => Math.min(1, Math.max(0, v));
/** target after dragging from y0 to y (upwards is positive), starting at t0 */
const swipeTarget = (t0, y0, y, px) => clamp01(t0 + (y0 - y) / px);
/** where a released scroll comes to rest: far enough leaves, otherwise it springs back */
const settleTarget = target => (target > SPLASH_LEAVE_AT ? 1 : 0);
const easeInOut = x => (1 - Math.cos(Math.PI * x)) / 2;   // sine: gentler at both ends than a cubic
const smoothstep = x => { const t = clamp01(x); return t * t * (3 - 2 * t); };
/** progress during the departure: from p0 to 1 over ms (shorter when most of the way is already done) */
const leaveProgress = (p0, elapsed, ms) => {
  const dur = ms * Math.max(.45, 1 - p0);
  return p0 + (1 - p0) * easeInOut(clamp01(elapsed / dur));
};
const stepProgress = (p, target, k) => {
  const next = p + (target - p) * k;
  return Math.abs(target - next) < .001 ? target : next;
};

/** the name as lines of letters, each with its own delay so they rise one after another; returns markup and when the last one lands (s) */
function nameMarkup(lines = SPLASH_NAME) {
  let i = 0;
  const html = lines.map(word => `<span class="sp-line">${[...word].map(ch =>
    `<span class="sp-ch" style="--i:${(SPLASH_NAME_START_S + SPLASH_LETTER_STEP_S * i++).toFixed(3)}s">${ch}</span>`).join('')}</span>`).join('');
  return { html, done: SPLASH_NAME_START_S + SPLASH_LETTER_STEP_S * (i - 1) };
}

/** one photo layer: the full shot, or the flowers cut out of it (same framing, transparent backdrop) */
const photoMarkup = (wide, wideBig, tall, cls) => `<picture class="sp-photo ${cls}" aria-hidden="true">`
  + `<source media="(max-aspect-ratio: 4/5)" srcset="${tall}">`
  + `<img src="${wide}" ${wideBig ? `srcset="${wide} 1600w, ${wideBig} 2200w" sizes="max(100vw, 177.8vh)"` : ''} alt="" decoding="async"></picture>`;

/* the name lives between the photo and the cut-out flowers; the tagline and the button must stay in front and clickable,
   so the front layer repeats the name invisibly to keep exactly the same layout */
function splashMarkup() {
  const name = nameMarkup().html;
  /* the backdrop is a soft plate with no fine detail: the 1600 px version serves every screen, half the GPU memory of 2200 */
  return `<div class="sp-layer sp-back">${photoMarkup('assets/splash/hero-wide-1600.webp', '', 'assets/splash/hero-tall.webp', 'sp-photo-back')}</div>`
    + '<div class="sp-smoke" aria-hidden="true"></div>'
    + `<div class="sp-layer sp-mid"><div class="sp-stack"><h1 class="sp-name" aria-label="Sana Flowers"><span aria-hidden="true">${name}</span></h1>`
    + '<p class="sp-tag sp-ghost" aria-hidden="true">.</p><span class="sp-cta sp-ghost" aria-hidden="true">.</span></div></div>'
    + `<div class="sp-layer sp-fore">${photoMarkup('assets/splash/fg-wide.webp', '', 'assets/splash/fg-tall.webp', 'sp-photo-fore')}</div>`
    + '<div class="sp-hem" aria-hidden="true"></div>'
    + `<div class="sp-layer sp-front"><div class="sp-stack"><div class="sp-name sp-ghost" aria-hidden="true">${name}</div>`
    + '<p class="sp-tag">Соберите букет — мы привезём его таким же</p>'
    + '<button type="button" class="sp-cta">Собрать букет</button></div></div>'
    + '<p class="sp-logo" aria-hidden="true">Sana Flowers</p>'
    + '<div class="sp-hint" aria-hidden="true"><span>Прокрутите вниз</span><i></i></div>'
    + '<button type="button" class="sp-skip">Пропустить</button>';
}

/** how far up the curtain is (0..1) at departure progress e: it starts once the name has melted, easing in and out */
const curtainRise = e => smoothstep((e - .3) / .7);
/* depth layers: how far each drifts against the pointer (px at the screen edge) and rises as the splash leaves
   (% of the screen height); nearer layers move more, which reads as depth */
const SPLASH_LAYERS = {
  back: { depth: 10, lift: 46 }, mid: { depth: 22, lift: 30 }, fore: { depth: 44, lift: 68 }, front: { depth: 22, lift: 30 },
};
const SPLASH_POINTER_Y = .6;      // vertical drift is gentler than horizontal
const SPLASH_STACK_MELT = .45;    // the name and the button are gone by this share of the departure
const SPLASH_STACK_SHRINK = .06;  // and shrink by this much over the whole of it
/** a layer's offset in px for pointer offset (mx, my: -.5..5 from the centre), departure progress e and screen height vh */
const layerOffset = ({ depth, lift }, mx, my, e, vh) => ({
  x: -mx * depth,
  y: -my * depth * SPLASH_POINTER_Y - e * lift * vh / 100,
});
/** how the name and the button look at departure progress e */
const stackLook = e => ({ scale: 1 - e * SPLASH_STACK_SHRINK, opacity: clamp01(1 - e / SPLASH_STACK_MELT) });
/** how opaque the veil over the constructor is at departure progress e: it melts away while the curtain rises */
const veilOpacity = e => 1 - smoothstep((e - .3) / .6);

/** resolves once the photos can be painted at once, or after the wait, so the scene never pops in half-loaded */
function photoReady(imgs) {
  const decoded = Promise.all(imgs.map(img => (img.decode ? img.decode().catch(() => {}) : null)));
  return Promise.race([decoded, new Promise(r => setTimeout(r, SPLASH_PHOTO_WAIT_MS))]);
}

function startSplash() {
  const body = document.body;
  const el = document.createElement('div');
  el.id = 'splash';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Sana Flowers');
  el.innerHTML = splashMarkup();
  /* the tagline and the button follow once the last letter has landed */
  el.style.setProperty('--sp-rise', `${SPLASH_LETTER_RISE_S}s`);
  el.style.setProperty('--sp-written', `${(nameMarkup().done + SPLASH_LETTER_RISE_S * .6).toFixed(2)}s`);
  /* the constructor shows through a plain veil in the page colour that fades out, rather than fading the constructor
     itself: one composited layer changes opacity, so its thousand elements are neither restyled nor repainted per frame */
  const veil = document.createElement('div');
  veil.id = 'splash-veil';
  const fade = document.createElement('div');   // the band under the curtain where it thins out into the page
  fade.id = 'splash-fade';
  body.prepend(el, fade, veil);
  el.addEventListener('animationend', e => { if (e.animationName === 'sp-letter') e.target.classList.add('sp-landed'); });
  body.classList.add('splash-on');
  /* dark rose petals drift over the whole page as soon as the splash appears, and carry on past its departure */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fall = null;
  photoReady([...el.querySelectorAll('.sp-photo img')]).then(() => {
    el.classList.add('sp-go');
    setTimeout(() => { if (!calm && window.startPetalFall && !leaving && !fall) fall = window.startPetalFall(); }, SPLASH_PETALS_AFTER_MS);
  });

  let p = 0, target = 0, raf = 0, drag = null, wheelTimer = 0, leaving = null;
  let aim = { x: 0, y: 0 }, at = { x: 0, y: 0 }, floatRaf = 0;
  let curtainPx = 0;   // the splash's height incl. its soft hem, read once on leaving: petals riding the curtain follow it
  /* the departure and the pointer drift are written straight onto the seven elements that move (not through inherited
     custom properties, which would restyle every letter of the name each frame); only transform-like properties and
     opacity change, so each frame is a composite, not a repaint */
  const layers = Object.keys(SPLASH_LAYERS).map(name => [el.querySelector(`.sp-${name}`), SPLASH_LAYERS[name]]);
  const stacks = [...el.querySelectorAll('.sp-mid .sp-stack, .sp-front .sp-stack')];
  const draw = () => {
    const vh = innerHeight;
    const rise = curtainRise(p);
    el.style.translate = `0 ${(-rise * 100).toFixed(3)}%`;
    /* the band rides the curtain by the curtain's own height, in screen units, so nothing has to be measured per frame */
    fade.style.translate = `0 calc(${(-rise).toFixed(4)} * (100dvh + var(--feather) - var(--fade)))`;
    layers.forEach(([layer, depth]) => {
      const { x, y } = layerOffset(depth, at.x, at.y, p, vh);
      layer.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    });
    const look = stackLook(p);
    stacks.forEach(stack => { stack.style.scale = look.scale.toFixed(4); stack.style.opacity = look.opacity.toFixed(4); });
    veil.style.opacity = veilOpacity(p).toFixed(4);
    if (leaving && fall) fall.lift(curtainRise(p) * curtainPx);
  };
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', onKey);
    el.remove();
    fade.remove();
    veil.remove();
    body.classList.remove('splash-on');
  };
  /* while dragging the splash follows the finger; once it is let go past the threshold it leaves on a clock */
  const tick = now => {
    p = leaving ? leaveProgress(leaving.p0, now - leaving.t0, SPLASH_LEAVE_MS) : stepProgress(p, target, SPLASH_FOLLOW);
    draw();
    if (p >= 1) { raf = 0; finish(); return; }
    raf = !leaving && p === target && !drag ? 0 : requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  /* the layers drift apart a little with the pointer (mouse only, not with reduced motion), eased so they float */
  const float = () => {
    at = { x: at.x + (aim.x - at.x) * SPLASH_POINTER_FOLLOW, y: at.y + (aim.y - at.y) * SPLASH_POINTER_FOLLOW };
    if (!raf) draw();   // while the departure runs, its own frame already draws the drift
    floatRaf = Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > .0005 && !done ? requestAnimationFrame(float) : 0;
  };
  el.addEventListener('pointermove', e => {
    if (calm || e.pointerType !== 'mouse' || leaving) return;
    aim = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 };
    if (!floatRaf) floatRaf = requestAnimationFrame(float);
  });
  const leave = () => {
    if (leaving) return;
    leaving = { p0: p, t0: performance.now() };
    el.classList.add('sp-leaving');
    /* most petals ride off with the curtain, a fresh wave comes in from above; el's height includes its soft hem */
    if (!calm && window.startPetalFall) {
      fall = fall || window.startPetalFall();
      curtainPx = el.offsetHeight;
      fall.lift(curtainRise(p) * curtainPx);
      fall.leave();
    }
    setTimeout(finish, SPLASH_LEAVE_MS + SPLASH_LEAVE_GRACE_MS);
    kick();
  };
  const settle = () => { target = settleTarget(target); if (target === 1) leave(); else kick(); };
  const onKey = e => { if (['ArrowDown', 'PageDown', ' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); leave(); } };

  el.addEventListener('pointerdown', e => {
    if (leaving || e.target.closest('button')) return;
    drag = { y: e.clientY, t0: target };
    el.classList.add('sp-grabbing');
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    target = swipeTarget(drag.t0, drag.y, e.clientY, SPLASH_SWIPE_PX);
    kick();
  });
  const release = () => { if (!drag) return; drag = null; el.classList.remove('sp-grabbing'); settle(); };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('wheel', e => {
    e.preventDefault();
    if (leaving) return;
    target = clamp01(target + e.deltaY / SPLASH_WHEEL_PX);
    kick();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(settle, 160);
  }, { passive: false });
  el.querySelectorAll('.sp-skip, .sp-cta').forEach(b => b.addEventListener('click', leave));
  addEventListener('keydown', onKey);
  draw();
  el.querySelector('.sp-cta').focus({ preventScroll: true });
}

if (typeof window !== 'undefined'
  && shouldShowSplash({ hash: location.hash, search: location.search })) startSplash();

if (typeof module !== 'undefined') module.exports = {
  shouldShowSplash, easeOut, easeInOut, leaveProgress, swipeTarget, settleTarget, stepProgress, nameMarkup, veilOpacity, curtainRise, layerOffset, stackLook, SPLASH_LAYERS, SPLASH_LEAVE_AT,
};
