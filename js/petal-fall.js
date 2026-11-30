/* Dark rose petals drifting down over the whole page, in front of everything. Every petal enters over the top edge and
   leaves over an edge; none appears or fades out in mid-air. From the moment the splash appears a first flight comes in
   from above, spread out so they arrive one after another, and more keep drifting in. When the splash leaves, most of
   its petals ride up with the curtain and off the top, and a fresh wave comes in from above over the constructor.
   A few seconds later new ones stop, a gust carries the last ones down off the screen, and the layer is removed
   (js/splash.js drives it). The petals are drawn once into four small sprites and then onto one canvas over the page.
   That canvas is drawn in a worker (js/petal-worker.js, OffscreenCanvas), so the page's own thread, where the splash
   and the constructor run, does no petal work at all; browsers without OffscreenCanvas draw it on the page's thread
   with the same scene. Nothing under the canvas is restyled or repainted. */

const PETAL_AREA_GAP = 400000;    // px² · s: on a screen this big a new petal drifts in every second (sparse: light on the GPU)
const PETAL_GAP_S = [.2, .9];    // s between drifting petals, fastest and slowest
const PETAL_SEED_AREA = 85000;    // one petal in the first flight per this much screen area
const PETAL_SEED = [6, 16];
const PETAL_SEED_SPREAD = .95;    // the first flight waits above the screen spread over this many screen heights
const PETAL_BURST_AREA = 140000;  // one petal in the wave that comes with the departure per this much area
const PETAL_BURST = [3, 10];
const PETAL_BURST_SPREAD = .5;    // that wave is spread over this many screen heights above the screen
const PETAL_AFTER_GAP_X = 3;      // over the constructor new petals drift in this many times less often
const PETAL_KEEP_ON_LEAVE = .4;   // share of the splash's petals that stay when it leaves; the rest ride off with the curtain
const PETAL_AFTER_S = 4.5;        // s new petals keep drifting in over the constructor after the splash starts to leave
const PETAL_GUST_S = 1.5;         // then a gust builds up over this long
const PETAL_GUST_MAX = 2.6;       // to this many times the terminal speed, carrying the last petals off the screen
const PETAL_LINGER_MAX_S = 14;    // s after leaving the layer goes regardless, should a petal somehow never leave
const PETAL_SIZES = [26, 48];     // px, the square each petal is drawn in, smallest and largest
const PETAL_GRAVITY = 200;        // px/s²
const PETAL_FLUTTER_MIN = .5;     // narrowest a petal gets as it flutters (share of its width); it never turns over
const PETAL_DPR_MAX = 1;          // soft shapes: a denser canvas costs fill rate (2.25x the pixels at 1.5) without looking sharper
const PETAL_WORKER = 'js/petal-worker.js';
const PETAL_DT_MAX = .05;         // s: a long frame (a hidden tab) does not throw petals across the screen
/* shape and shade of each sprite: w = width, h = length, lean = how far the tip leans, curl = light on the turned-up edge,
   colours = [heart, body, edge] */
const PETAL_SHAPES = [
  { w: .78, h: 1, lean: .06, curl: .16, colours: ['#7E1022', '#3A040C', '#2A0208'] },
  { w: .92, h: .9, lean: -.08, curl: .22, colours: ['#6C0C1C', '#33030A', '#240207'] },
  { w: .7, h: 1, lean: .12, curl: .13, colours: ['#8C1728', '#45060F', '#2E030A'] },
  { w: .86, h: .95, lean: -.03, curl: .19, colours: ['#5E0917', '#2C0308', '#1E0105'] },
];

const petalClamp01 = v => Math.min(1, Math.max(0, v));
const petalLerp = (a, b, t) => a + (b - a) * t;
const petalWithin = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** seconds between drifting petals on a screen this size */
const ambientGap = (w, h) => petalWithin(PETAL_AREA_GAP / (w * h), PETAL_GAP_S);
/** seconds between drifting petals, over the splash or (left) over the constructor */
const spawnGap = (w, h, left) => ambientGap(w, h) * (left ? PETAL_AFTER_GAP_X : 1);
/** how many petals are in the first flight */
const seedCount = (w, h) => Math.round(petalWithin((w * h) / PETAL_SEED_AREA, PETAL_SEED));
/** how many come in with the departure */
const burstCount = (w, h) => Math.round(petalWithin((w * h) / PETAL_BURST_AREA, PETAL_BURST));

/** a new petal, always above the screen: 'ambient' just over the edge, 'seed' (the first flight) and 'burst' (the wave
    with the departure) spread higher up, so they come in one after another */
function makePetal(rand, w, h, kind) {
  const size = petalLerp(PETAL_SIZES[0], PETAL_SIZES[1], rand());
  const spread = { ambient: 0, seed: PETAL_SEED_SPREAD, burst: PETAL_BURST_SPREAD }[kind] * h;
  return {
    x: rand() * w, y: -size / 2 - rand() * spread,
    vx: (rand() - .5) * 30, vy: petalLerp(30, 60, rand()),
    terminal: petalLerp(70, 130, size / PETAL_SIZES[1]),        // bigger petals fall a little faster: depth
    size, rot: rand() * Math.PI * 2, spin: (rand() - .5) * 1.8, age: 0,
    flutter: rand() * Math.PI * 2, flutterRate: petalLerp(1.5, 3.5, rand()),
    sway: petalLerp(16, 44, rand()), swayRate: petalLerp(.8, 1.8, rand()), phase: rand() * Math.PI * 2,
    shape: Math.floor(rand() * PETAL_SHAPES.length),
  };
}

/** the petal dt seconds later; lift = how far (px) the curtain has risen, boost = the gust (1 = still air) */
function stepPetal(p, dt, lift, boost) {
  const age = p.age + dt;
  const turned = { age, rot: p.rot + p.spin * dt, flutter: p.flutter + p.flutterRate * dt };
  if (p.rideFrom !== undefined) return { ...p, ...turned, y: p.rideFrom - lift };   // stuck to the rising curtain
  return {
    ...p, ...turned,
    vy: Math.min(p.terminal * boost, p.vy + PETAL_GRAVITY * dt),   // air holds a petal at its terminal speed
    x: p.x + (p.vx + Math.cos(age * p.swayRate + p.phase) * p.sway) * dt,
    y: p.y + p.vy * dt,
    vx: p.vx * (1 - Math.min(1, dt * .8)),
  };
}

/** width share as the petal flutters: it narrows and widens, but never mirrors or goes edge-on */
const petalFlutter = p => petalLerp(PETAL_FLUTTER_MIN, 1, (1 + Math.cos(p.flutter)) / 2);
/** whether any of the petal is on screen yet (until then it is not drawn) */
const isOnScreen = p => p.y + p.size / 2 > 0;
/** gone once it has left the screen: below the bottom, or (riding the curtain) above the top */
const isGone = (p, h) => (p.rideFrom !== undefined ? p.y + p.size / 2 < 0 : p.y - p.size / 2 >= h);
/** when the splash leaves, most of its petals on screen ride up with the curtain (lift = how far it has risen now);
    those still waiting above the screen have never been seen, so they are simply dropped */
const rideOnLeave = (petals, rand, lift) => petals
  .filter(p => p.y + p.size / 2 > 0)
  .map(p => (rand() < PETAL_KEEP_ON_LEAVE ? p : { ...p, rideFrom: p.y + lift }));
/** the gust once the splash has been leaving for `since` s (null while it is still on screen) */
const gust = since => {
  if (since === null) return 1;
  const t = petalClamp01((since - PETAL_AFTER_S) / PETAL_GUST_S);
  return 1 + (PETAL_GUST_MAX - 1) * t * t * (3 - 2 * t);
};

/** one petal sprite, tip up: a narrow rounded base widening to a broad, softly waved top; one edge turned up to the light */
function petalSprite({ w, h, lean, curl, colours }, px, makeCanvas) {
  const c = makeCanvas(px);
  c.width = c.height = px;
  const g = c.getContext('2d');
  const s = px / 2, W = s * .78 * w, H = s * .92 * h, L = lean * s, B = W * .2;
  const fillAll = paint => { g.fillStyle = paint; g.fillRect(-s, -s, px, px); };
  g.translate(s, s);
  g.beginPath();
  g.moveTo(-B, H);
  g.bezierCurveTo(-B * 2.2, H * .7, -W * 1.08, H * .25, -W * 1.02 + L * .5, -H * .2);
  g.bezierCurveTo(-W * .98 + L, -H * .62, -W * .62 + L, -H * .98, -W * .2 + L, -H * .97);
  g.bezierCurveTo(-W * .05 + L, -H * .9, W * .08 + L, -H * .92, W * .22 + L, -H * .99);
  g.bezierCurveTo(W * .7 + L, -H, W * 1.02 + L, -H * .6, W + L * .5, -H * .18);
  g.bezierCurveTo(W * 1.05, H * .25, B * 2.2, H * .7, B, H);
  g.quadraticCurveTo(0, H * 1.06, -B, H);
  g.closePath();
  const body = g.createRadialGradient(L * .4, -H * .3, s * .04, 0, -H * .15, s * .95);
  colours.forEach((col, i) => body.addColorStop([0, .65, 1][i], col));
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  const base = g.createLinearGradient(0, H, 0, H * .1);       // darker where it was attached to the bloom
  base.addColorStop(0, 'rgba(22,0,5,.8)');
  base.addColorStop(1, 'rgba(22,0,5,0)');
  fillAll(base);
  const lit = g.createLinearGradient(-W * 1.05 + L, 0, -W * .55 + L, 0);   // the turned-up edge catches the light
  lit.addColorStop(0, `rgba(255,175,190,${curl})`);
  lit.addColorStop(1, 'rgba(255,175,190,0)');
  fillAll(lit);
  const shade = g.createLinearGradient(W * .5, 0, W * 1.05, 0);
  shade.addColorStop(0, 'rgba(10,0,2,0)');
  shade.addColorStop(1, 'rgba(10,0,2,.35)');
  fillAll(shade);
  g.strokeStyle = 'rgba(255,170,185,.06)';                    // faint veins fanning out from the base
  g.lineWidth = px / 150;
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(i * B * .2, H * .95);
    g.quadraticCurveTo(i * W * .16, H * .1, i * W * .26 + L * .6, -H * .85);
    g.stroke();
  }
  g.restore();
  return c;
}

/** the petals and their drawing, independent of where they are drawn (the page's thread or a worker).
    ctx = the 2D context of the screen canvas (sized w·dpr × h·dpr by the owner), makeCanvas(px) = a blank canvas for a
    sprite. frame(now) draws one frame and returns whether the scene is still running. */
function createPetalScene({ w, h, dpr, ctx, makeCanvas }) {
  const spritePx = Math.ceil(PETAL_SIZES[1] * dpr);
  const sprites = PETAL_SHAPES.map(shape => petalSprite(shape, spritePx, makeCanvas));
  let size = { w, h };
  let petals = Array.from({ length: seedCount(w, h) }, () => makePetal(Math.random, w, h, 'seed'));
  let last = null, now = 0, sinceSpawn = 0, leftAt = null, lift = 0;

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size.w * dpr, size.h * dpr);
    for (const p of petals) {
      if (!isOnScreen(p) || p.x < -p.size || p.x > size.w + p.size) continue;   // above the screen or blown off a side
      const k = (p.size * dpr) / spritePx, f = petalFlutter(p);
      const cos = Math.cos(p.rot), sin = Math.sin(p.rot);
      ctx.setTransform(cos * k * f, sin * k * f, -sin * k, cos * k, p.x * dpr, p.y * dpr);
      ctx.drawImage(sprites[p.shape], -spritePx / 2, -spritePx / 2);
    }
  };

  return {
    frame(at) {
      const dt = last === null ? 0 : Math.min(PETAL_DT_MAX, (at - last) / 1000);
      last = at;
      now += dt;
      const since = leftAt === null ? null : now - leftAt;
      const spawning = since === null || since < PETAL_AFTER_S;
      sinceSpawn += dt;
      if (spawning && sinceSpawn >= spawnGap(size.w, size.h, since !== null)) {
        sinceSpawn = 0;
        petals = [...petals, makePetal(Math.random, size.w, size.h, 'ambient')];
      }
      const boost = gust(since);
      petals = petals.map(p => stepPetal(p, dt, lift, boost)).filter(p => !isGone(p, size.h));
      draw();
      return spawning || (petals.length > 0 && since <= PETAL_LINGER_MAX_S);
    },
    /** how far (px) the curtain has risen; send it before leave() and on every frame while it rises */
    setLift(px) { lift = px; },
    leave() {
      if (leftAt !== null) return;
      leftAt = now;
      const wave = Array.from({ length: burstCount(size.w, size.h) }, () => makePetal(Math.random, size.w, size.h, 'burst'));
      petals = [...rideOnLeave(petals, Math.random, lift), ...wave];
    },
    resize(nw, nh) { size = { w: nw, h: nh }; },
    size: () => size,
  };
}

/** starts the petals over the page; returns { lift(px), leave() } for js/splash.js */
function startPetalFall() {
  const dpr = Math.min(PETAL_DPR_MAX, devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.className = 'petal-fall';
  canvas.setAttribute('aria-hidden', 'true');
  const fit = target => { target.width = Math.round(innerWidth * dpr); target.height = Math.round(innerHeight * dpr); };
  document.body.append(canvas);
  const inWorker = typeof Worker !== 'undefined' && 'transferControlToOffscreen' in canvas;
  return inWorker ? petalsInWorker(canvas, dpr) : petalsOnPage(canvas, dpr, fit);
}

/** the scene runs in a worker that owns the canvas; this thread only passes on the curtain and the screen size */
function petalsInWorker(canvas, dpr) {
  const offscreen = canvas.transferControlToOffscreen();
  const worker = new Worker(PETAL_WORKER);
  const onResize = () => worker.postMessage({ type: 'resize', w: innerWidth, h: innerHeight });
  const stop = () => { worker.terminate(); canvas.remove(); removeEventListener('resize', onResize); };
  worker.onmessage = ({ data }) => { if (data.type === 'done') stop(); };
  worker.onerror = stop;   // no petals is better than a stuck canvas
  worker.postMessage({ type: 'start', canvas: offscreen, w: innerWidth, h: innerHeight, dpr }, [offscreen]);
  addEventListener('resize', onResize);
  return {
    lift: px => worker.postMessage({ type: 'lift', px }),
    leave: () => worker.postMessage({ type: 'leave' }),
  };
}

/** fallback: the same scene on this thread */
function petalsOnPage(canvas, dpr, fit) {
  fit(canvas);
  const scene = createPetalScene({
    w: innerWidth, h: innerHeight, dpr, ctx: canvas.getContext('2d'),
    makeCanvas: () => document.createElement('canvas'),
  });
  const onResize = () => { fit(canvas); scene.resize(innerWidth, innerHeight); };
  addEventListener('resize', onResize);
  const loop = now => {
    if (scene.frame(now)) requestAnimationFrame(loop);
    else { canvas.remove(); removeEventListener('resize', onResize); }
  };
  requestAnimationFrame(loop);
  return { lift: px => scene.setLift(px), leave: () => scene.leave() };
}

if (typeof window !== 'undefined') window.startPetalFall = startPetalFall;

if (typeof module !== 'undefined') module.exports = {
  ambientGap, spawnGap, seedCount, burstCount, makePetal, stepPetal, petalFlutter, isOnScreen, isGone,
  gust, rideOnLeave, createPetalScene, PETAL_LINGER_MAX_S,
  PETAL_AFTER_S, PETAL_GUST_S, PETAL_GUST_MAX, PETAL_KEEP_ON_LEAVE,
};
