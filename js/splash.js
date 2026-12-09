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
const SPLASH_TAGLINE = 'Соберите букет — мы привезём его таким же';
/* the default pictures: the backdrop (a clean plate) and the same flowers cut out in the same framing */
const SPLASH_ART = {
  back: { wide: 'assets/splash/hero-wide-1600.webp', wideBig: '', tall: 'assets/splash/hero-tall.webp' },
  fore: { wide: 'assets/splash/fg-wide.webp', tall: 'assets/splash/fg-tall.webp' },
};
/** the shop's name, tagline and pictures from js/shop.js (SHOP.splash may set back and logo).
    Without a shop the default look; with a logo the name is drawn as the shop's own mark instead of letters */
const splashBrand = () => {
  const shop = typeof SHOP !== 'undefined' ? SHOP : null;
  const art = shop?.splash || {};
  const name = shop?.name?.trim() || SPLASH_NAME.join(' ');
  return {
    name, lines: name.split(/\s+/), tagline: shop?.splashTagline || SPLASH_TAGLINE,
    back: art.back || SPLASH_ART.back, logo: art.logo || null,
  };
};
/* how the shop's mark comes in (?intro= picks one, for comparing): rises out of the flowers, is written in liquid copper,
   gathers from copper sparks, or clears out of the haze; and when each has finished, for the line and the button under it (s) */
const SPLASH_INTROS = { grow: 3.2, ink: 3.6, sparks: 3.8, mist: 3.4 };
const SPLASH_SPARKS = 46;         // copper sparks that gather into the script (intro "sparks")
const SPLASH_RISING_PETALS = 16;  // light petals drifting up behind and in front of the mark

/** which intro the mark uses: the ?intro= in the address, else the shop's own, else "grow" */
const splashIntro = (search, logo) => {
  const asked = new URLSearchParams(search).get('intro');
  return [asked, logo?.intro].find(k => k && k in SPLASH_INTROS) || 'grow';
};

/** n spans, each with its own custom properties from vars(i): the copper sparks and the rising petals.
    Random positions are fine here: nothing is laid out from them */
const spans = (n, cls, vars) => Array.from({ length: n }, (_, i) =>
  `<i class="${cls}" style="${Object.entries(vars(i)).map(([k, v]) => `--${k}:${v}`).join(';')}"></i>`).join('');
const rnd = (a, b) => (a + Math.random() * (b - a)).toFixed(2);

/** the script inside a wipe: the window slides in while the text slides back by as much, so the text stands still and
    only transforms move (they keep running on the compositor while the page boots behind the splash) */
const scriptWipe = (kind, text) => `<span class="sp-wipe sp-wipe-${kind}"><span class="sp-fill">${text}</span></span>`;

/** the shop's mark: the brush script with a small word above and below; the ghost is the same box, unseen, so every
    layer lays out alike. Sparks (intro "sparks") fly in from all round the screen to points inside the script */
const logoMarkup = (logo, ghost = false) => {
  const sparks = ghost ? '' : `<span class="sp-sparks">${spans(SPLASH_SPARKS, 'sp-spark', () => ({
    x0: `${rnd(-60, 60)}vw`, y0: `${rnd(-50, 50)}vh`, x1: `${rnd(4, 96)}%`, y1: `${rnd(30, 75)}%`, d: `${rnd(.4, 1.4)}s`,
  }))}</span>`;
  return `<div class="sp-mark${ghost ? ' sp-ghost' : ''}" aria-hidden="true"><span class="sp-mark-top">${logo.top}</span>`
    + `<span class="sp-mark-script">${scriptWipe('ink', logo.script)}${scriptWipe('shine', logo.script)}</span>${sparks}`
    + `<span class="sp-mark-bottom">${logo.bottom}</span></div>`;
};

/** the layer in front of the mark: the band of flowers at the foot of the screen and light petals rising past it */
const logoForeMarkup = logo => `<div class="sp-band" aria-hidden="true"><img src="${logo.band}" alt="" decoding="async"></div>`
  + `<div class="sp-rise" aria-hidden="true">${spans(SPLASH_RISING_PETALS, 'sp-rise-petal', i => ({
    x: `${rnd(2, 98)}vw`, s: rnd(.5, 1.4), t: `${rnd(11, 19)}s`, d: `${rnd(-18, 0)}s`, sw: `${rnd(-8, 8)}vw`,
    r: `${rnd(-200, 200)}deg`, c: i % 3 ? '#FFF3EA' : '#F6C9CF', b: `${i % 4 ? 0 : rnd(1, 3)}px`,
  }))}</div>`;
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

/** the layer in front of the name: the cut-out flowers, or the shop's band of flowers and rising petals */
const foreMarkup = logo => (logo ? logoForeMarkup(logo) : photoMarkup(SPLASH_ART.fore.wide, '', SPLASH_ART.fore.tall, 'sp-photo-fore'));

/* the name lives between the photo and the cut-out flowers; the tagline and the button must stay in front and clickable,
   so the front layer repeats the name invisibly to keep exactly the same layout */
function splashMarkup() {
  const brand = splashBrand();
  const name = nameMarkup(brand.lines).html;
  const title = brand.logo ? logoMarkup(brand.logo) : `<span aria-hidden="true">${name}</span>`;
  const ghost = brand.logo ? logoMarkup(brand.logo, true) : `<div class="sp-name sp-ghost" aria-hidden="true">${name}</div>`;
  /* the backdrop is a soft plate with no fine detail: the 1600 px version serves every screen, half the GPU memory of 2200 */
  return `<div class="sp-layer sp-back">${photoMarkup(brand.back.wide, brand.back.wideBig, brand.back.tall, 'sp-photo-back')}</div>`
    + '<div class="sp-smoke" aria-hidden="true"></div>'
    + `<div class="sp-layer sp-mid"><div class="sp-stack"><h1 class="sp-name" aria-label="${brand.name}">${title}</h1>`
    + '<p class="sp-tag sp-ghost" aria-hidden="true">.</p><span class="sp-cta sp-ghost" aria-hidden="true">.</span></div></div>'
    + `<div class="sp-layer sp-fore">${foreMarkup(brand.logo)}</div>`
    + '<div class="sp-hem" aria-hidden="true"></div>'
    + `<div class="sp-layer sp-front"><div class="sp-stack">${ghost}`
    + `<p class="sp-tag">${brand.tagline}</p>`
    + '<button type="button" class="sp-cta">Собрать букет</button></div></div>'
    + `<p class="sp-logo" aria-hidden="true">${brand.name}</p>`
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

/** every moving part's style at departure progress e, pointer offset at ({x, y}) and screen height vh: the curtain, the
    band under it, the four depth layers, the two stacks (name and button) and the veil. Only transform and opacity */
function splashLook(e, at, vh) {
  const rise = curtainRise(e);
  const stack = stackLook(e);
  const layers = {};
  Object.keys(SPLASH_LAYERS).forEach(name => {
    const { x, y } = layerOffset(SPLASH_LAYERS[name], at.x, at.y, e, vh);
    layers[name] = { transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` };
  });
  return {
    curtain: { transform: `translate3d(0, ${(-rise * 100).toFixed(3)}%, 0)` },
    /* the band rides the curtain by the curtain's own height, in screen units, so nothing has to be measured */
    fade: { transform: `translate3d(0, calc(${(-rise).toFixed(4)} * (100dvh + var(--feather) - var(--fade))), 0)` },
    layers,
    stack: { transform: `scale(${stack.scale.toFixed(4)})`, opacity: stack.opacity.toFixed(4) },
    veil: { opacity: veilOpacity(e).toFixed(4) },
  };
}

const SPLASH_LEAVE_STEPS = 48;   // keyframes sampled along the departure: its curves are followed to well under a pixel
/** how long the departure from p0 takes, ms (shorter when most of the way is already done) */
const leaveDuration = p0 => SPLASH_LEAVE_MS * Math.max(.45, 1 - p0);
/** the whole departure from p0 as keyframes per moving part, for element.animate(): it then runs on the compositor and
    keeps its pace while the page behind the splash is busy (the 3D stage lays out and draws its first bouquet then).
    Sampled from leaveProgress and splashLook, so it is the same motion the frame loop drew */
function leaveKeyframes(p0, at, vh, steps = SPLASH_LEAVE_STEPS) {
  const dur = leaveDuration(p0);
  const looks = Array.from({ length: steps + 1 }, (_, i) => {
    const offset = i / steps;
    return { offset, look: splashLook(leaveProgress(p0, offset * dur, SPLASH_LEAVE_MS), at, vh) };
  });
  const track = pick => looks.map(({ offset, look }) => ({ offset, ...pick(look) }));
  const layers = {};
  Object.keys(SPLASH_LAYERS).forEach(name => { layers[name] = track(look => look.layers[name]); });
  return {
    duration: dur, curtain: track(look => look.curtain), fade: track(look => look.fade), layers,
    stack: track(look => look.stack), veil: track(look => look.veil),
  };
}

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
  const brand = splashBrand();
  el.setAttribute('aria-label', brand.name);
  const intro = brand.logo ? splashIntro(location.search, brand.logo) : '';
  if (brand.logo) el.classList.add('sp-logo-look', `sp-intro-${intro}`);
  el.innerHTML = splashMarkup();
  /* the tagline and the button follow once the last letter has landed */
  el.style.setProperty('--sp-rise', `${SPLASH_LETTER_RISE_S}s`);
  el.style.setProperty('--sp-written', `${(brand.logo ? SPLASH_INTROS[intro] : nameMarkup(brand.lines).done + SPLASH_LETTER_RISE_S * .6).toFixed(2)}s`);
  /* the constructor shows through a plain veil in the page colour that fades out, rather than fading the constructor
     itself: one composited layer changes opacity, so its thousand elements are neither restyled nor repainted per frame */
  const veil = document.createElement('div');
  veil.id = 'splash-veil';
  const fade = document.createElement('div');   // the band under the curtain where it thins out into the page
  fade.id = 'splash-fade';
  body.prepend(el, fade, veil);
  el.addEventListener('animationend', e => { if (e.animationName === 'sp-letter') e.target.classList.add('sp-landed'); });
  body.classList.add('splash-on');
  /* the 3D stage (js/stage3d/stage.js) is hidden while this is set (the splash and its veil cover all of it): it only
     warms up then, and not at all while the splash moves */
  window.splashCovers = true;
  /* dark rose petals drift over the whole page as soon as the splash appears, and carry on past its departure */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* no dark petals over the shop's mark: dark specks on a light sky read as dirt; it has its own light ones rising */
  const petals = !calm && !brand.logo;
  let fall = null;
  photoReady([...el.querySelectorAll('.sp-photo img, .sp-band img')]).then(() => {
    el.classList.add('sp-go');
    setTimeout(() => { if (petals && window.startPetalFall && !leaving && !fall) fall = window.startPetalFall(); }, SPLASH_PETALS_AFTER_MS);
  });

  let p = 0, target = 0, raf = 0, drag = null, wheelTimer = 0, leaving = null;
  let aim = { x: 0, y: 0 }, at = { x: 0, y: 0 }, floatRaf = 0;
  let curtainPx = 0;   // the splash's height incl. its soft hem, read once on leaving: petals riding the curtain follow it
  /* while the splash moves under the finger or leaves, the hidden 3D stage holds back even its warm-up frames
     (js/stage3d/stage.js): a frame of the stage can take a few hundred ms on a phone and would stall the swipe */
  window.splashBusy = () => !!(drag || leaving || raf);
  /* the swipe and the pointer drift are written straight onto the nine elements that move (not through inherited
     custom properties, which would restyle every letter of the name each frame); only transform and opacity change, so
     each frame is a composite, not a repaint. The departure itself runs as Web Animations from the same looks */
  const parts = { back: el.querySelector('.sp-back'), mid: el.querySelector('.sp-mid'), fore: el.querySelector('.sp-fore'), front: el.querySelector('.sp-front') };
  const stacks = [...el.querySelectorAll('.sp-mid .sp-stack, .sp-front .sp-stack')];
  const paint = (node, style) => Object.entries(style).forEach(([k, v]) => { node.style[k] = v; });
  const draw = () => {
    const look = splashLook(p, at, innerHeight);
    paint(el, look.curtain);
    paint(fade, look.fade);
    Object.keys(parts).forEach(name => paint(parts[name], look.layers[name]));
    stacks.forEach(stack => paint(stack, look.stack));
    paint(veil, look.veil);
    window.splashCovers = veilOpacity(p) >= 1;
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
    window.splashCovers = false;
    window.splashBusy = null;
  };
  /* while dragging the splash follows the finger, drawn here frame by frame. Once let go past the threshold it leaves
     on a clock, on the compositor (leave()); this loop then only follows its progress: when the veil starts to thin,
     the stage may draw again, and petals riding the curtain keep up with it */
  const tick = now => {
    if (leaving) {
      p = leaveProgress(leaving.p0, now - leaving.t0, SPLASH_LEAVE_MS);
      if (leaving.drawn) draw();
      else window.splashCovers = veilOpacity(p) >= 1;
      if (fall) fall.lift(curtainRise(p) * curtainPx);
    } else {
      p = stepProgress(p, target, SPLASH_FOLLOW);
      draw();
    }
    if (p >= 1) { raf = 0; finish(); return; }
    raf = !leaving && p === target && !drag ? 0 : requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  /* the layers drift apart a little with the pointer (mouse only, not with reduced motion), eased so they float */
  const float = () => {
    at = { x: at.x + (aim.x - at.x) * SPLASH_POINTER_FOLLOW, y: at.y + (aim.y - at.y) * SPLASH_POINTER_FOLLOW };
    if (!raf) draw();   // while the swipe runs, its own frame already draws the drift
    floatRaf = Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > .0005 && !done && !leaving ? requestAnimationFrame(float) : 0;
  };
  el.addEventListener('pointermove', e => {
    if (calm || e.pointerType !== 'mouse' || leaving) return;
    aim = { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5 };
    if (!floatRaf) floatRaf = requestAnimationFrame(float);
  });
  /* the departure as Web Animations on transform and opacity: the compositor plays them, so the curtain keeps its pace
     even while the stage behind it lays out and draws its first bouquet on the main thread */
  const playLeave = p0 => {
    const frames = leaveKeyframes(p0, at, innerHeight);
    const timing = { duration: frames.duration, fill: 'forwards' };
    const runs = [el.animate(frames.curtain, timing), fade.animate(frames.fade, timing), veil.animate(frames.veil, timing),
      ...Object.keys(parts).map(name => parts[name].animate(frames.layers[name], timing)),
      ...stacks.map(stack => stack.animate(frames.stack, timing))];
    runs[0].finished.then(finish, () => {});   // cancelled only when the splash is already gone
  };
  const leave = () => {
    if (leaving) return;
    cancelAnimationFrame(floatRaf);
    floatRaf = 0;
    leaving = { p0: p, t0: performance.now() };
    el.classList.add('sp-leaving');
    /* most petals ride off with the curtain, a fresh wave comes in from above; el's height includes its soft hem */
    if (petals && window.startPetalFall) {
      fall = fall || window.startPetalFall();
      curtainPx = el.offsetHeight;
      fall.lift(curtainRise(p) * curtainPx);
      fall.leave();
    }
    if (typeof el.animate === 'function') playLeave(p);
    else leaving.drawn = true;   // no Web Animations: the frame loop draws the departure itself
    setTimeout(finish, SPLASH_LEAVE_MS + SPLASH_LEAVE_GRACE_MS);
    cancelAnimationFrame(raf);
    raf = 0;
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
  shouldShowSplash, splashIntro, easeOut, easeInOut, leaveProgress, swipeTarget, settleTarget, stepProgress, nameMarkup, veilOpacity, curtainRise, layerOffset, stackLook, logoMarkup, splashLook, leaveKeyframes, leaveDuration, SPLASH_LAYERS, SPLASH_LEAVE_AT, SPLASH_LEAVE_MS,
};
