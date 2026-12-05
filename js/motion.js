/* SPIKE (throwaway): motion for the bouquet stage.
   The stage is still redrawn with innerHTML; we snapshot heads before the redraw and diff after it:
   new heads grow in on a drawn stem, removed heads float away, the rest glide to their new spots. */
(function () {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPRING = 'cubic-bezier(.34,1.56,.64,1)', EASE = 'cubic-bezier(.22,1,.36,1)';
  const GROW_MS = 700, MOVE_MS = 520, LEAVE_MS = 420, STEM_MS = 520, STAGGER_MS = 45, MAX_STAGGER = 12;

  const posOf = el => {
    const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(el.getAttribute('transform') || '');
    return m ? {x: +m[1], y: +m[2]} : null;
  };
  const tr = (p, extra = '') => `translate(${p.x}px, ${p.y}px) ${extra}`;

  function before(svg) {
    const heads = new Map();
    svg.querySelectorAll('.head').forEach(el => heads.set(el.dataset.id, {pos: posOf(el), node: el.cloneNode(true)}));
    return {heads, viewBox: svg.getAttribute('viewBox')};
  }

  function grow(svg, el, id, delay) {
    const p = posOf(el);
    el.animate([
      {transform: tr(p, 'scale(0) rotate(-30deg)'), opacity: 0},
      {transform: tr(p, 'scale(1.1) rotate(4deg)'), opacity: 1, offset: .65},
      {transform: tr(p, 'scale(1) rotate(0deg)'), opacity: 1},
    ], {duration: GROW_MS, delay: delay + STEM_MS * .45, easing: EASE, fill: 'backwards'});
    // a stem is a group of strokes (js/stem.js): each one draws itself in
    svg.querySelectorAll(`[data-stem="${id}"] path`).forEach(stem => {
      if (!stem.getTotalLength) return;
      const len = stem.getTotalLength();
      stem.animate([{strokeDasharray: len, strokeDashoffset: -len}, {strokeDasharray: len, strokeDashoffset: 0}],
        {duration: STEM_MS, delay, easing: EASE, fill: 'backwards'});
    });
  }

  function leave(svg, node) {
    const p = posOf(node);
    if (!p) return;
    node.classList.remove('head');
    node.setAttribute('pointer-events', 'none');
    svg.appendChild(node);
    node.animate([
      {transform: tr(p, 'scale(1)'), opacity: 1},
      {transform: tr({x: p.x, y: p.y - 6}, 'scale(1.08)'), opacity: 1, offset: .25},
      {transform: tr({x: p.x, y: p.y - 40}, 'scale(.2) rotate(25deg)'), opacity: 0},
    ], {duration: LEAVE_MS, easing: EASE, fill: 'forwards'}).finished.then(() => node.remove(), () => node.remove());
  }

  function glide(el, from) {
    const to = posOf(el);
    if (!to || (Math.abs(to.x - from.x) < .5 && Math.abs(to.y - from.y) < .5)) return false;
    el.animate([{transform: tr(from)}, {transform: tr(to)}], {duration: MOVE_MS, easing: SPRING});
    return true;
  }

  function after(svg, snap) {
    if (!snap || reduced() || snap.viewBox !== svg.getAttribute('viewBox')) return;
    let changed = false, n = 0;
    const seen = new Set();
    svg.querySelectorAll('.head').forEach(el => {
      const id = el.dataset.id, old = snap.heads.get(id);
      seen.add(id);
      if (!old) { grow(svg, el, id, Math.min(n++, MAX_STAGGER) * STAGGER_MS); changed = true; }
      else if (old.pos && glide(el, old.pos)) changed = true;
    });
    snap.heads.forEach((old, id) => { if (!seen.has(id)) { leave(svg, old.node); changed = true; } });
    if (changed) restart(svg, 'breathe');
  }

  /* restarts a CSS animation: the class comes off now and back on the next frame. Reading the layout to force the
     restart (getBoundingClientRect) recalculated the whole page right after the stage was redrawn: ~10 ms a change */
  function restart(el, cls) {
    el.classList.remove(cls);
    requestAnimationFrame(() => el.classList.add(cls));
  }

  /* price roll + stepper bump: only when the value really changed */
  const lastText = new WeakMap(), lastCounts = new Map();
  function rollIfChanged(el) {
    if (lastText.has(el) && lastText.get(el) !== el.textContent && !reduced()) restart(el, 'roll');
    lastText.set(el, el.textContent);
  }
  let primed = false;
  function bumpSteppers(root) {
    const now = new Map();
    root.querySelectorAll('.stepper').forEach(st => {
      /* a flower's count is a field (js/app.js), a gift's an output: both carry .value */
      const key = st.getAttribute('aria-label'), out = st.querySelector('output, input');
      now.set(key, out.value);
      if (!primed || reduced()) return;
      if (!lastCounts.has(key)) st.classList.add('pop');
      else if (lastCounts.get(key) !== out.value) out.classList.add('bump');
    });
    lastCounts.clear(); now.forEach((v, k) => lastCounts.set(k, v)); primed = true;
  }

  /* the stage frame glides to a new viewBox. The new frame is set at once and the stage's own layer (#stage has
     will-change, css/boutique.css) glides from the old look to it with a CSS scale + translate (js/frame.js frameFlip):
     the compositor moves one bitmap. Gliding the viewBox itself re-rasterised the whole bouquet, photos and paper, on
     every frame of the glide. A newer call takes over from where the running glide shows the stage */
  const FRAME_MS = 450;
  let flip = null, box = null, observed = null;
  /* the stage's size on screen, kept by a ResizeObserver: measuring it on each change would force a layout */
  function boxOf(svg) {
    if (observed !== svg && typeof ResizeObserver !== 'undefined') {
      observed = svg;
      new ResizeObserver(([e]) => { box = {w: e.contentRect.width, h: e.contentRect.height}; }).observe(svg);
    }
    return box && box.w > 0 && box.h > 0 ? box : null;
  }
  /* the scale and translate the stage shows now: part way through a running glide, or none */
  function shownTransform(svg) {
    if (!flip || flip.playState !== 'running') return {k: 1, tx: 0, ty: 0};
    const cs = getComputedStyle(svg), [tx = 0, ty = 0] = (cs.translate === 'none' ? '' : cs.translate).split(' ').map(parseFloat);
    return {k: cs.scale === 'none' ? 1 : parseFloat(cs.scale) || 1, tx: tx || 0, ty: ty || 0};
  }
  function tweenViewBox(svg, to, ms = FRAME_MS) {
    const size = boxOf(svg);
    if (reduced() || !size || !svg.animate) { setViewBox(svg, to); return; }
    const from = parseViewBox(svg.getAttribute('viewBox')), now = shownTransform(svg);
    if (flip) flip.cancel();
    svg.setAttribute('viewBox', frameToViewBox(to));
    const f = frameFlip(from, to, size, now);
    flip = svg.animate([{translate: `${f.tx}px ${f.ty}px`, scale: String(f.k)}, {translate: '0px 0px', scale: '1'}],
      {duration: ms, easing: EASE});
  }

  /* jump straight to a frame (view switch, first paint): a glide still running would drag it back */
  function setViewBox(svg, to) {
    boxOf(svg);   // starts watching the stage's size, so the first glide already knows it
    if (flip) { flip.cancel(); flip = null; }
    svg.setAttribute('viewBox', frameToViewBox(to));
  }

  /* a dropped bud rocks on its stem and settles; heavier buds swing less and longer (js/weight.js).
     Only the inner .sway group moves: .head keeps its plain translate, so dragging and the stage frame do not notice */
  function sway(svg, id, cm, dir) {
    if (reduced()) return;
    const el = svg.querySelector(`.head[data-id="${id}"] .sway`);
    if (!el) return;
    const {deg, ms} = swayMotion(cm), d = deg * (dir < 0 ? -1 : 1);
    el.getAnimations().forEach(a => a.cancel());
    // pivot on the bud's own centre (the .head origin), not the middle of the photo with its transparent margins
    el.style.transformBox = 'view-box';
    el.style.transformOrigin = '0 0';
    el.animate([0, d, -.45 * d, .18 * d, 0].map(a => ({transform: `rotate(${a}deg)`})), {duration: ms, easing: 'ease-out'});
  }

  /* the ribbon tails hang from the knot and swing a little after the bouquet moves; pivot at the knot (0, 0) */
  const TAIL_SWING_DEG = 4, TAIL_SWING_MS = 900;
  function swayTails(svg, dir) {
    if (reduced()) return;
    const el = svg.querySelector('.bow-tails');
    if (!el) return;
    const d = TAIL_SWING_DEG * (dir < 0 ? 1 : -1);   // tails lag behind: they swing away from where the weight went
    el.getAnimations().forEach(a => a.cancel());
    el.style.transformBox = 'view-box';
    el.style.transformOrigin = '0 0';
    el.animate([0, d, -.5 * d, .2 * d, 0].map(a => ({transform: `rotate(${a}deg)`})), {duration: TAIL_SWING_MS, easing: 'ease-out'});
  }

  window.stageMotion = {before, after, rollIfChanged, bumpSteppers, tweenViewBox, setViewBox, sway, swayTails};
})();
