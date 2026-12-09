/* The WebGL stage: the bouquet drawn with three.js — 3D flower models, paper, stems, bow, light — turned
   by OrbitControls, a bud dragged on its own sphere with a finger. The layout stays with the app: every head's place comes
   from opts.layoutOf (js/scene3d.js layout3d), never worked out here. This file: the API, the camera and the pointer.
   Classic-script globals used: pickDomeAngles (js/pick.js), qualityStart / qualityState / qualityStep
   (js/quality.js), wrapGeom* (js/wrap-geom.js, through wrap.js). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld } from './world.js';
import { createHeads } from './heads.js';
import { createWrap } from './wrap.js';
import { createFpsOverlay, fpsOverlayWanted } from './fps-overlay.js';
import { createPaperHandles, paperHandlesWanted } from './paper-handles.js';
import { TWEEN, tweenPlan, tweenShown, tweenSeen, tweenEase, tweenSway, tweenPoseOf, tweenDrawn } from './tween.js';
import { relayoutNeeded, relayoutWrapped } from './relayout.js';
import { createLayoutAsk } from './layout-ask.js';
import { tiltTarget, tiltStep, tiltPhi } from './tilt.js';

const QUALITY_KEY = 'bouquet-quality';
const QUALITY_WINDOW_MS = 2000;   // qualityStep's window
const TAP_PX = 6;                 // a pointer that moved less than this is a tap, not a drag or a turn
const FLY_MS = 600;               // setView's camera flight
const FOV = 30;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
/* the side view: a little above the bouquet, looking down at it by SIDE_ELEV_DEG. The trial's ≈ 4.3° put the camera at the
   paper's edge (≈ .5 R up, ≈ 12 R away): the rim was seen edge-on and hid the front heads' faces; at 10° it is ≈ 1.6 R up,
   above the heads, and looks down over the rim at them */
const SIDE_ELEV_DEG = 10;
const SIDE_DIR = new THREE.Vector3(0, Math.sin(SIDE_ELEV_DEG * Math.PI / 180), Math.cos(SIDE_ELEV_DEG * Math.PI / 180));
const TOP_DIR = new THREE.Vector3(0, 1, .001).normalize();   // a hair off the pole: OrbitControls cannot look straight down
/* the lowest the camera goes: level with the bouquet's middle, never under it (the owner 2026-12-07: «в любом букете
   можно заглянуть под букет») */
const CAMERA_FLOOR_DEG = 90;
const TARGET_Y = -.35;            // × R, until the bouquet's size is known
const FRAME_MARGIN = 1.12;        // the framed height plus a little air above and below
/* the frame runs from the top of the heads down past the tie by this share of the height above the tie: the rest of an
   honest long tail runs off the bottom edge, so a phone's short stage still shows the flowers large (the size pill gives
   the real height, and zooming out shows the whole stems) */
const FRAME_TAIL = .6;
const DIST = 8, DIST_ASPECT = 1.05;   // × R; a tall phone canvas steps back so the bouquet's width still fits
const SNAPSHOT_WAIT_MS = 8000;   // how long a snapshot waits for the flower models still downloading
const FLOWERS_LOADING = 'Цветы ещё загружаются — попробуйте через пару секунд';
/* a quality window counts only if nearly every rAF tick drew a frame: an idle stage draws nothing, and its quiet windows
   must not read as a slow phone and step the level down */
const BUSY_SHARE = .9;
/** whether the intro splash (js/splash.js) still hides the whole stage: it sets window.splashCovers while it does */
const coveredBySplash = () => typeof window !== 'undefined' && window.splashCovers === true;
/** whether the splash is moving (a swipe, its departure): it sets window.splashBusy */
const splashMoving = () => typeof window !== 'undefined' && typeof window.splashBusy === 'function' && window.splashBusy();

function requireGlobals() {
  /* typeof never throws, and the classic scripts' top-level consts are visible from a module (one global scope) */
  const found = { pickDomeAngles: typeof pickDomeAngles, pickGrab: typeof pickGrab, qualityStart: typeof qualityStart, qualityState: typeof qualityState,
    qualityStep: typeof qualityStep, stageSizeRefit: typeof stageSizeRefit, stageSizeShot: typeof stageSizeShot, stageSizeKeepZoom: typeof stageSizeKeepZoom, stageSizeMinDistance: typeof stageSizeMinDistance, QUALITY: typeof QUALITY, wrapGeomPaper: typeof wrapGeomPaper, WRAP_GEOM: typeof WRAP_GEOM,
    stageSizeOf: typeof stageSizeOf, STAGE_SIZE_WIDEN: typeof STAGE_SIZE_WIDEN,
    STAGE_SIZE_FILLER_WIDEN: typeof STAGE_SIZE_FILLER_WIDEN, BLOOM_CUT_SHARE: typeof BLOOM_CUT_SHARE, BLOOM_CUT_TIP: typeof BLOOM_CUT_TIP, photoTipOf: typeof photoTipOf };
  const missing = Object.keys(found).filter(name => found[name] === 'undefined');
  if (missing.length) throw new Error(`stage3d: classic scripts not loaded first (${missing.join(', ')})`);
}

function readSavedLevel() {
  try { return localStorage.getItem(QUALITY_KEY); } catch { return null; }
}
function saveLevel(level) {
  try { localStorage.setItem(QUALITY_KEY, level); } catch { /* not remembered in this browser */ }
}

const ease = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {{canvas: HTMLCanvasElement, kinds: object, tiltMax: number, layoutOf: (stems: object[]) => {R: number, heads: object[]},
 *   layoutAsync?: (stems: object[]) => Promise<{R: number, heads: object[]}>, wraps: object, ribbons: object, onPick?: (id) => void, onDrag?: (id, az: number, tilt: number) => void, onDrop?: (id) => void, onEmpty?: () => void,
 *   base?: string|URL}} opts base = the site root the model paths are relative to (default: two folders above this file);
 *   layoutAsync: the same layout worked out off this thread (js/layout-client.js): a bouquet changed after the first is
 *   shown as it stood until its layout comes back. layoutOf stays for the first bouquet, for the calls that need the
 *   latest one at once (a view's flight, a snapshot) and for when layoutAsync fails
 */
export function createStage3d(opts) {
  requireGlobals();
  const { canvas, kinds, tiltMax, layoutOf } = opts;
  const noop = () => {};
  const onPick = opts.onPick || noop, onDrag = opts.onDrag || noop, onDrop = opts.onDrop || noop, onEmpty = opts.onEmpty || noop;
  const base = opts.base ? new URL(opts.base, document.baseURI) : new URL('../../', import.meta.url);

  let quality = qualityState(qualityStart(readSavedLevel()), performance.now());
  const world = createWorld(canvas, quality.level, { transparent: Boolean(opts.transparent) });
  const { renderer, scene } = world;
  const wrap = createWrap({ wraps: opts.wraps, ribbons: opts.ribbons });
  /* the stage draws only when something changed (a phone's battery): every change below calls markDirty */
  let dirty = true;
  const markDirty = () => { dirty = true; };
  const heads = createHeads({ base, kinds, onChange: () => { renderer.shadowMap.needsUpdate = true; markDirty(); } });
  scene.add(wrap.group, heads.group);
  heads.setLevel(quality.level);
  /* SPIKE (?shape=1): points round the paper's edge the owner drags to show the paper they want; the paper is rebuilt
     as they move (js/stage3d/paper-handles.js) */
  const paperHandles = paperHandlesWanted() ? createPaperHandles({ scene, onChange: () => {
    if (!layout.heads.length) return;
    wrap.set(layout.heads, layout.R, footY(), layout.paperHeads);
    paperHandles.place(layout.heads, layout.R);
    renderer.shadowMap.needsUpdate = true;
    markDirty();
  } }) : null;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
  const target = new THREE.Vector3();
  let R = null, layout = { R: 0, heads: [] }, fitPending = false, fly = null;
  let size = null;   // stageSizeOf: the bouquet's top and the stems' foot, for the camera (as last fitted)
  let refitTo = null;   // {R, size} waiting for fitCamera (a refit asked for during a drag)

  /* ---------- camera ---------- */
  /* far enough for the dome's width (the trial's R × DIST) and for the whole height with the stems (stage 2: honest
     heights reach well below the old short tail) */
  /** @returns {{top: number, bottom: number}|null} the heights the side view frames */
  function framed() {
    if (!size) return null;
    const tieY = WRAP_GEOM.TIE_Y * R;
    return { top: size.topY, bottom: Math.max(size.footY, tieY - (size.topY - tieY) * FRAME_TAIL) };
  }
  const fitDistance = () => {
    const byWidth = R * DIST * Math.max(1, DIST_ASPECT / camera.aspect), f = framed();
    const own = f ? Math.max(byWidth, (f.top - f.bottom) / 2 * FRAME_MARGIN / Math.tan(FOV / 2 * Math.PI / 180)) : byWidth;
    return own;   // framed to its own size: docs/superpowers/specs/2026-12-07-stage-wow-design.md
  };
  /* the camera steps to the bouquet's size, keeping the way it looks (the first time, the trial's side view) */
  /* glide: the camera moves to its new frame over the flowers' own motion, instead of jumping (stage 3) */
  /* dist: a distance to keep (a resize keeps the customer's zoom) instead of the fitted one */
  function fitCamera({ glide = false, dist: keep = null } = {}) {
    unsway();
    const fromTarget = target.clone(), fromPos = camera.position.clone();
    const sameDome = !refitTo || refitTo.R === R;   // a new radius (a new bouquet) frames afresh, whatever the zoom
    if (refitTo) {
      ({ R, size } = refitTo);
      refitTo = null;
      world.fit(R, size ? size.footY : WRAP_GEOM.STEM_BOTTOM * R, size ? size.topY : null, size ? size.reach : null);
    }
    if (!R) return;
    const first = viewBeforeFit === 'top' ? TOP_DIR.clone() : SIDE_DIR.clone();
    viewBeforeFit = null;
    /* a view flight still on its way: the new frame takes the view it was flying to, and a glide carries on from here
       (otherwise the flight landed on its own old frame and the glide then pulled the camera back to the old view) */
    const flyingTo = fly ? fly.endDir.clone() : null;
    if (fly) { fly = null; controls.enabled = !drag; glide = true; }
    const placed = camera.position.lengthSq() > 0;
    const dir = flyingTo || (placed ? camera.position.clone().sub(target).normalize() : first);
    const was = placed ? camera.position.distanceTo(target) : 0;
    const f = framed();
    target.set(0, f ? (f.top + f.bottom) / 2 : TARGET_Y * R, 0);
    // a customer who zoomed out (to see the whole stems) stays out; a closer camera steps back to the bouquet's size
    const dist = keep ?? (sameDome ? Math.max(fitDistance(), was) : fitDistance());
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.near = R * .05;
    camera.far = R * 30;
    camera.updateProjectionMatrix();
    controls.target.copy(target);
    controls.minDistance = stageSizeMinDistance(R, size ? size.topY : null, target.y);   // a single tall bloom: not from inside it
    // zooming out reaches the whole honest height, stems and all
    // round the target (pan is off), which sits above the honest middle: the larger half decides
    const whole = size ? Math.max(size.topY - target.y, target.y - size.footY) * FRAME_MARGIN / Math.tan(FOV / 2 * Math.PI / 180) : 0;
    controls.maxDistance = Math.max(R * 9, dist * 1.2, whole * 1.1);
    fitPending = false;
    camGlide = glide && placed && !reducedMotion()
      ? { fromTarget, fromPos, toTarget: target.clone(), toPos: camera.position.clone(), start: performance.now(), ms: TWEEN.moveMs }
      : null;
    if (camGlide) { target.copy(fromTarget); controls.target.copy(fromTarget); camera.position.copy(fromPos); }
    markDirty();
  }

  let camGlide = null;
  /* the glide jumps to its end: the camera's target and place are the new frame's before anything else moves it */
  function endCamGlide() {
    if (!camGlide) return;
    unsway();   // before the camera is placed: taking the sway off later would put back the glide's middle
    target.copy(camGlide.toTarget);
    controls.target.copy(target);
    camera.position.copy(camGlide.toPos);
    camGlide = null;
    markDirty();
  }
  function stepCamGlide(now) {
    const k = tweenEase((now - camGlide.start) / camGlide.ms);
    target.lerpVectors(camGlide.fromTarget, camGlide.toTarget, k);
    controls.target.copy(target);
    camera.position.lerpVectors(camGlide.fromPos, camGlide.toPos, k);
    camera.lookAt(target);
    markDirty();
    if (k >= 1) camGlide = null;
  }

  /* a turned phone or a resized window keeps the customer's zoom: the same share of the fitted distance */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    unsway();        // the zoom and the glide's end work from the camera's own place
    endCamGlide();   // the zoom is measured from where the camera is going, not from the middle of a glide
    const placed = R && camera.position.lengthSq() > 0;
    const prevFit = placed ? fitDistance() : 0, was = placed ? camera.position.distanceTo(target) : 0;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    markDirty();
    if (drag) fitPending = true;
    else fitCamera({ dist: placed && !refitTo ? stageSizeKeepZoom(was, prevFit, fitDistance()) : null });
  }

  /* pointerdown is listened to BEFORE OrbitControls connects: a press on a head switches the controls off before they see it */
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = CAMERA_FLOOR_DEG * Math.PI / 180;
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.addEventListener('change', markDirty);
  // the customer's own turn or pinch wins over a glide: it stops where it is, nothing lerps over their gesture
  controls.addEventListener('start', () => { camGlide = null; });   // fires on every turn, zoom and damping step

  /* ---------- pointer ---------- */
  const pointers = new Set();
  let drag = null;   // {id, pointerId, x0, y0, moved, far, radius}
  let press = null;  // a press on the background: {pointerId, x0, y0, moved}
  let handleDrag = null;   // ?shape=1: the pointer dragging a point of the paper's edge

  function rayAt(e) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    return ray.ray;
  }
  const moved = (p, e) => Math.hypot(e.clientX - p.x0, e.clientY - p.y0) >= TAP_PX;
  /* where a ray crosses the sphere of radius r round the origin: its near crossing, or its far one (a bud on the back) */
  function sphereCross(ray, r, far) {
    const b = ray.origin.dot(ray.direction), c = ray.origin.lengthSq() - r * r, disc = b * b - c;
    if (disc < 0) return null;
    const t = -b + (far ? 1 : -1) * Math.sqrt(disc);
    return t > 0 ? ray.origin.clone().addScaledVector(ray.direction, t) : null;
  }
  /* the heads as drawn: the bud under the finger where the finger has it (drag.head), the rest as laid */
  const drawn = list => (drag && drag.head
    ? list.map(h => (h.id === drag.id ? { ...h, head: { x: drag.head.x, y: drag.head.y, z: drag.head.z } } : h)) : list);

  function onDown(e) {
    pointers.add(e.pointerId);
    if (drag && pointers.size > 1 && e.pointerId !== drag.pointerId) { pinchOverDrag(); return; }
    // a second finger belongs to OrbitControls (pinch); only a lone first press may pick a head
    if (pointers.size > 1 || drag || fly) { press = null; return; }
    if (paperHandles) {
      const k = paperHandles.pick(rayAt(e));
      if (k >= 0) {
        controls.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        paperHandles.begin(k, camera);
        handleDrag = e.pointerId;
        return;
      }
    }
    const hit = heads.pick(rayAt(e));
    if (!hit) { press = { pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; return; }
    const h = layout.heads.find(s => s.id === hit.id);
    if (!h) return;
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    const head = new THREE.Vector3(h.head.x, h.head.y, h.head.z);
    /* a head facing away from the camera is on the back of the dome: the finger moves it over the back, not through
       the bouquet to the front (pickDomeAngles' far crossing) */
    const far = new THREE.Vector3(h.dir.x, h.dir.y, h.dir.z).dot(camera.position.clone().sub(head)) < 0;
    drag = { id: h.id, pointerId: e.pointerId, pointerType: e.pointerType, x0: e.clientX, y0: e.clientY, moved: false, far, radius: head.length(), grab: null,
      at: { clientX: e.clientX, clientY: e.clientY, pageX: e.pageX, pageY: e.pageY } };
    /* the bud follows the finger on its own sphere: where the finger first touched it, and where its head was then */
    drag.from = { head, hit: sphereCross(rayAt(e), drag.radius, far) || head.clone() };
    /* a seated sprig is drawn lifted off its stem's angles: the offset between the stem's own angles and what the finger
       points at is kept, so the first move does not jump (js/pick.js pickGrab) */
    const stem = shown && shown.stems.find(s => s.id === h.id);
    if (stem) {
      const ray = rayAt(e);
      drag.grab = pickGrab(ray.origin, ray.direction, drag.radius, far, stem, layout.sphere);
    }
    onPick(h.id);
  }

  function onMove(e) {
    if (handleDrag === e.pointerId) { paperHandles.drag(rayAt(e)); return; }
    if (press && e.pointerId === press.pointerId && moved(press, e)) press.moved = true;
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.at = { clientX: e.clientX, clientY: e.clientY, pageX: e.pageX, pageY: e.pageY };
    if (!drag.moved && !moved(drag, e)) return;
    drag.moved = true;
    const ray = rayAt(e);
    const a = pickDomeAngles(ray.origin, ray.direction, drag.radius, drag.far, tiltMax, drag.grab, layout.sphere);
    const at = sphereCross(ray, drag.radius, drag.far);
    if (at) drag.head = drag.from.head.clone().add(at.sub(drag.from.hit));
    if (a) onDrag(drag.id, a.az, a.tilt);   // null: the sphere is behind the ray, the bud stays where it was
  }

  function endDrag(e, dropped) {
    const d = drag;
    /* the bud stays where the finger left it: the layout after the drop glides it on from there, not from its old place */
    if (d.head) layout = { ...layout, heads: drawn(layout.heads) };
    drag = null;
    controls.enabled = !fly;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (dropped && d.moved) {
      if (!reducedMotion()) budSway = { id: d.id, start: performance.now() };   // the bud nods as it settles
      onDrop(d.id);
    }
    if (fitPending) fitCamera();
  }

  /* a second finger while a bud is held: the customer is pinching, not moving the bud. Zoomed in close, the whole screen
     is buds, so the first finger always caught one and the camera never got the pinch: the bud is put down where it is
     and the first finger is handed to OrbitControls (it never saw it: the controls were off), so this finger and that
     one make its pinch */
  function pinchOverDrag() {
    const d = drag;
    endDrag({ pointerId: d.pointerId }, true);
    press = null;
    if (fly || !controls.enabled) return;
    try {
      controls._onPointerDown({ pointerId: d.pointerId, pointerType: d.pointerType, button: 0, ...d.at });
    } catch (err) {
      console.warn('stage3d: the held finger could not be handed to the camera', err);
    }
  }

  /* a point of the paper's edge let go (?shape=1) */
  function endHandleDrag(e) {
    if (handleDrag !== e.pointerId) return false;
    handleDrag = null;
    paperHandles.end();
    controls.enabled = !fly;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    markDirty();
    return true;
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (endHandleDrag(e)) return;
    if (drag && e.pointerId === drag.pointerId) { endDrag(e, true); return; }
    if (press && e.pointerId === press.pointerId) {
      const tap = !press.moved && !moved(press, e);
      press = null;
      if (tap) onEmpty();
    }
  }

  /* a cancelled drag (the system took the touch) still lets the neighbours settle where the bud was left */
  function onCancel(e) {
    pointers.delete(e.pointerId);
    if (endHandleDrag(e)) return;
    if (drag && e.pointerId === drag.pointerId) endDrag(e, true);
    if (press && e.pointerId === press.pointerId) press = null;
  }

  /* ---------- tilt («оживить», js/stage3d/tilt.js) ---------- */
  /* the sway is an offset on top of the camera OrbitControls places: taken off before controls.update(), put back after.
     Taking it off puts back the place the camera had before it (not a turn back: a sway clipped at the floor or the pole
     would not undo exactly). Code that places the camera itself (fitCamera, setView, resize, endCamGlide) takes it off
     first, so it works from the camera's own place */
  const DEG = Math.PI / 180, PHI_EDGE = .01;
  const sway = { on: false, base: null, now: null, cur: { az: 0, el: 0 }, held: false, last: 0, unswayed: null };
  function swayCamera(az, el) {
    if (!az && !el) return;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    if (!s.radius) return;
    sway.unswayed = camera.position.clone();
    s.theta += az * DEG;
    s.phi = tiltPhi(s.phi, el, PHI_EDGE, controls.maxPolarAngle);   // never under the owner's horizon
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
    camera.lookAt(target);
  }
  function unsway() {
    if (!sway.unswayed) return;
    camera.position.copy(sway.unswayed);
    camera.lookAt(target);
    sway.unswayed = null;
  }
  function onOrientation(e) {
    if (e.beta === null || e.gamma === null) return;
    sway.now = { beta: e.beta, gamma: e.gamma };
    if (!sway.base) sway.base = sway.now;   // the way the phone is held now is the bouquet's rest
  }
  /** @param {boolean} on listen to the phone's tilt; off eases the bouquet back to rest */
  function setTilt(on) {
    if (on === sway.on) return;
    sway.on = on;
    sway.base = null;
    sway.now = null;
    if (on) addEventListener('deviceorientation', onOrientation);
    else removeEventListener('deviceorientation', onOrientation);
    markDirty();
  }
  /* one frame: called after the camera is placed for this frame, sway taken off before */
  function stepSway(now) {
    const dt = sway.last ? now - sway.last : 0;
    sway.last = now;
    /* a finger on the stage, a view flight or a camera glide own the camera: the sway eases out under them */
    const held = pointers.size > 0 || !!fly || !!camGlide;
    if (sway.held && !held) sway.base = null;   // let go: the phone's tilt now is the new rest
    sway.held = held;
    const goal = sway.on && sway.base && sway.now ? tiltTarget(sway.now.beta, sway.now.gamma, sway.base) : { az: 0, el: 0 };
    const { next, changed } = tiltStep(sway.cur, goal, dt, held);
    sway.cur = next;
    swayCamera(next.az, next.el);
    if (changed) markDirty();
  }

  /* ---------- views ---------- */
  /* a view asked for before the first bouquet has a size (a saved or linked top view) is kept and taken as the camera's
     first place when it fits, without a flight (a flight from nowhere would start at distance 0) */
  let viewBeforeFit = null;
  function setView(view) {
    unsway();
    if (view === 'top') setTilt(false);   // from straight above a sway only wobbles the plan
    applyPending(true);   // an undo brings the bouquet and its view together: fly to the new bouquet's frame, not the old one
    endCamGlide();    // a glide still running would land after the flight, back on the old view
    if (!R) { viewBeforeFit = view; return; }
    const dir = (view === 'top' ? TOP_DIR : SIDE_DIR).clone();
    const dist = camera.position.distanceTo(target) || fitDistance();
    const to = target.clone().addScaledVector(dir, dist);
    if (reducedMotion()) { fly = null; camera.position.copy(to); controls.update(); markDirty(); return; }
    /* fly on the sphere round the target (a straight line would dive through the bouquet between the two views) */
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    const end = new THREE.Spherical().setFromVector3(to.clone().sub(target));
    let dTheta = end.theta - from.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));   // the short way round
    fly = { from, dTheta, dPhi: end.phi - from.phi, dRadius: end.radius - from.radius, start: performance.now(), endDir: dir };
    /* a press during the flight must not pile up OrbitControls deltas that jump in when it lands (a head drag cannot
       start during a flight, so this never fights the drag's own switch) */
    controls.enabled = false;
  }

  function stepFly(now) {
    const t = Math.min(1, (now - fly.start) / FLY_MS), k = ease(t);
    const s = new THREE.Spherical(fly.from.radius + fly.dRadius * k, fly.from.phi + fly.dPhi * k, fly.from.theta + fly.dTheta * k);
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
    camera.lookAt(target);
    markDirty();
    if (t >= 1) { fly = null; controls.enabled = !drag; }
  }

  /* ---------- quality ---------- */
  let ticks = 0, frames = 0, windowStart = performance.now();
  function measure(now, drew) {
    ticks++;
    if (drew) frames++;
    const span = now - windowStart;
    if (span < QUALITY_WINDOW_MS) return;
    /* a window the tab spent hidden (rAF paused) or the stage spent mostly idle says nothing about the phone's speed;
       a busy one is measured by its ticks: when rendering is slow, rAF itself slows down */
    if (span < QUALITY_WINDOW_MS * 2 && !document.hidden && frames >= ticks * BUSY_SHARE) {
      const next = qualityStep(quality, ticks * 1000 / span, now);
      if (next.level !== quality.level) switchLevel(next.level);
      quality = next;
    }
    ticks = frames = 0;
    windowStart = now;
  }

  /* the new level's models load first; the old level stays on screen until they are in, then sharpness and shadows switch */
  function switchLevel(level) {
    saveLevel(level);
    heads.setLevel(level).then(swapped => {
      if (!swapped) return;
      world.setLevel(level);
      resize();
      renderer.shadowMap.needsUpdate = true;
      markDirty();
    });
  }

  /* ---------- drawing ---------- */
  let pending = null, shown = null;   // {stems, selectedId, wrapped}
  let lastTriangles = 0;              // the renderer's own count for the last drawn frame (the ?fps=1 readout)
  const overlay = fpsOverlayWanted()
    ? createFpsOverlay({ canvas, read: () => ({ level: heads.level(), stems: shown ? shown.stems.length : 0, triangles: lastTriangles }) })
    : null;
  let raf = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    /* under the intro splash none of the stage shows. While the splash moves under the finger the stage does nothing at
       all, not even the bouquet's layout: the swipe is drawn on this thread and a stage frame can take a few hundred ms
       on a phone. While the splash stands still the stage draws as usual, unseen: that warms it up (shaders, textures,
       the shadow pass), so the first frame as the curtain lifts does not stall. The quality is not judged from these
       ticks (the window they span is dropped) */
    const covered = coveredBySplash();
    if (covered && splashMoving()) return;
    applyPending();
    unsway();
    if (fly) stepFly(now); else controls.update();
    if (camGlide && !fly) stepCamGlide(now);
    stepSway(now);
    if (tracks.size || budSway || tailSway) stepMotion(now);
    if (covered) {
      if (dirty) { renderer.render(scene, camera); dirty = false; }
      return;
    }
    const drew = dirty;
    if (dirty) { renderer.render(scene, camera); dirty = false; lastTriangles = renderer.info.render.triangles; overlay?.frame(now); }
    measure(now, drew);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  raf = requestAnimationFrame(tick);

  /* a bouquet changed after the first is laid out off this thread (js/stage3d/layout-ask.js) and shown as it stood
     until its layout comes: waiting, the latest update() it is for, is applied again then */
  let waiting = null;
  const layouts = createLayoutAsk(layoutOf, opts.layoutAsync, () => { pending = pending || waiting; waiting = null; });

  /* update() only remembers the latest bouquet: pointermove can outrun the screen, and the paper, stems and heads are
     rebuilt at most once per frame, here. now: the latest bouquet laid out at once, even off a layout on its way */
  function applyPending(now = false) {
    if (now && !pending && waiting) { pending = waiting; waiting = null; }
    if (!pending) return;
    const { stems, selectedId, look } = pending;
    pending = null;
    waiting = null;   // this update is the latest: a layout on its way for an older one is not shown when it comes
    const wrapped = relayoutWrapped(shown && shown.wrapped, look);
    markDirty();
    // a new wrap or ribbon only swaps materials (and the paper's shadow): heads and stems stay as they are
    if (wrap.setLook(look)) renderer.shadowMap.needsUpdate = true;
    // the same stems with another selection: only the instance colours change, no geometry and no shadow pass
    if (!relayoutNeeded(shown, stems, wrapped)) {
      if (shown.selectedId !== selectedId) heads.select(selectedId);
      shown = { stems, selectedId, wrapped };
      return;
    }
    /* a bud dragged: only it moves (under the finger, drawn()), the rest wait for the drop, when the bouquet is laid out
       again once. Laid out on every pointermove (the spiral's gather: ≈ 250 ms for 101 roses on a laptop), the drag
       stuttered at a few frames a second */
    if (drag && drag.moved && shown.wrapped === wrapped && onlyMoved(shown.stems, stems, drag.id)) {
      shown = { stems, selectedId, wrapped };
      if (tracks.size) drawMotion(performance.now());
      else drawLaid(selectedId);
      return;
    }
    // other stems, or paper put on / taken off (the greenery is seated over the paper): laid out again
    const first = !shown;
    const next = layouts.layoutFor(stems, wrapped, { first, now });
    if (!next) { waiting = { stems, selectedId, look }; return; }   // shown as it stands until its layout comes back
    shown = { stems, selectedId, wrapped };
    const before = layout;
    layout = next;
    rots = new Map(stems.map(s => [s.id, s.rot]));
    planMotion(before, first);
    const nextSize = stageSizeOf(layout, kinds, 0);
    if (stageSizeRefit(size, nextSize, R, layout.R)) {
      // the camera and the floor do not move under a dragging finger: they refit when the bud is dropped
      refitTo = { R: layout.R, size: nextSize };
      if (drag) fitPending = true; else fitCamera({ glide: !first });
    }
    /* the stems end where the floor is: a small change (a bud dragged a little) keeps the last fitted foot. The paper and
       bow are built once, for the new bouquet; while heads move only the stems follow them (stepMotion) */
    wrap.set(layout.heads, layout.R, footY(), layout.paperHeads);
    if (paperHandles) paperHandles.place(layout.heads, layout.R);
    if (tracks.size) drawMotion(performance.now());
    else { heads.set(layout.heads, id => rots.get(id), selectedId); renderer.shadowMap.needsUpdate = true; }
  }

  /* the same buds, one of them moved */
  const onlyMoved = (was, now, id) => was.length === now.length
    && was.every((s, i) => s === now[i] || (s.id === id && now[i].id === id && s.kind === now[i].kind));
  /* the laid heads and their stems, the dragged bud where the finger has it */
  function drawLaid(selectedId) {
    const list = drawn(layout.heads);
    heads.set(list, id => rots.get(id), selectedId);
    wrap.setStems(list, layout.R, footY());
    markDirty();
  }

  /* ---------- motion (js/stage3d/tween.js) ---------- */
  let tracks = new Map(), rots = new Map();
  /* a dropped bud nods, the ribbon tails swing after a change: {id?, start}; drawn by stepMotion, no shadow pass */
  let budSway = null, tailSway = null;
  const BUD_SWAY = { ms: 1000, amp: 4 * Math.PI / 180 }, TAIL_SWAY = { ms: 1200, amp: 6 * Math.PI / 180 };
  const swayTailsNow = () => { if (!reducedMotion()) tailSway = { start: performance.now() }; };
  let metaOf = new Map();   // id → {id, kind, filler} of every head drawn, leaving ones included
  const footY = () => (size ? size.footY : WRAP_GEOM.STEM_BOTTOM * (layout.R || R || 1));
  const poseOf = tweenPoseOf;

  /* tracks from where heads are seen now to the new layout; the first bouquet, a saved one or a link appear at once, as
     does everything with reduced motion. The head under the finger has no track: it follows the finger */
  function planMotion(before, first) {
    const now = performance.now();
    const next = new Map(layout.heads.map(h => [h.id, poseOf(h)]));
    const seen = tweenSeen(tracks, now, new Map(before.heads.map(h => [h.id, poseOf(h)])));
    layout.heads.forEach(h => metaOf.set(h.id, { id: h.id, kind: h.kind, filler: h.filler }));
    if (first || reducedMotion()) { tracks = new Map(); metaOf = new Map(layout.heads.map(h => [h.id, metaOf.get(h.id)])); return; }
    tracks = tweenPlan(seen, next, now, { tieY: WRAP_GEOM.TIE_Y * layout.R, still: drag ? drag.id : null });
    if (![...tracks.values()].some(t => t.from !== t.to)) tracks = new Map();
    // a bud dragged around moves its neighbours every pointermove: the tails swing once it is dropped, not all along
    if (tracks.size && !drag) swayTailsNow();
  }

  /* heads and stems where the tracks have them at `now` (heads by their meta, poses from the tracks or the layout) */
  function drawMotion(now) {
    const seen = tweenShown(tracks, now);
    const list = [];
    const nod = budSway ? tweenSway((now - budSway.start) / BUD_SWAY.ms, BUD_SWAY.amp) : 0;
    for (const [id, meta] of metaOf) {
      const pose = seen.get(id) || (tracks.has(id) ? null : layout.heads.find(h => h.id === id));
      if (!pose) continue;
      const dir = nod && budSway.id === id ? nodded(pose.dir, nod) : pose.dir;
      list.push(tweenDrawn(meta, pose, dir));
    }
    if (tailSway) wrap.swayTails(tweenSway((now - tailSway.start) / TAIL_SWAY.ms, TAIL_SWAY.amp));
    const shownList = drawn(list);
    heads.set(shownList, id => rots.get(id), shown ? shown.selectedId : null);
    wrap.setStems(shownList, layout.R, footY());
    markDirty();
  }

  /* each frame while anything moves; when all are done the bouquet is drawn as laid out and its shadows once */
  function stepMotion(now) {
    drawMotion(now);
    if (budSway && now - budSway.start >= BUD_SWAY.ms) budSway = null;
    if (tailSway && now - tailSway.start >= TAIL_SWAY.ms) { tailSway = null; wrap.swayTails(0); }
    if ([...tracks.values()].some(t => now < t.start + t.ms)) return;
    if (tracks.size) finishMotion();
  }
  /* a head's direction tipped by `angle` round the horizontal axis across it: a nod in place */
  function nodded(dir, angle) {
    const d = new THREE.Vector3(dir.x, dir.y, dir.z);
    const axis = new THREE.Vector3().crossVectors(d, UP_AXIS);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);   // standing straight up: nod towards the viewer
    d.applyAxisAngle(axis.normalize(), angle);
    return { x: d.x, y: d.y, z: d.z };
  }
  function finishMotion() {
    if (!tracks.size) return;
    tracks = new Map();
    metaOf = new Map(layout.heads.map(h => [h.id, { id: h.id, kind: h.kind, filler: h.filler }]));
    heads.set(layout.heads, id => rots.get(id), shown ? shown.selectedId : null);
    wrap.setStems(layout.heads, layout.R, footY());
    renderer.shadowMap.needsUpdate = true;
    markDirty();
  }

  /** stems: the app's state (a new array when the bouquet changed); selectedId: the stem drawn a little brighter;
   * look: {wrap, ribbon} catalogue keys (js/library.js wraps / ribbons) */
  function update(stems, selectedId, look = {}) {
    pending = { stems, selectedId, look };
  }

  /* the shot's camera: the side the customer looks from (the horizontal angle of their camera), the side view's tilt —
     from the top the stems hide under the dome, and the picture must show the whole bouquet (stage 3 design) */
  function shotCamera(sz, elevDeg) {
    const flat = camera.position.clone().sub(target).setY(0);
    if (flat.lengthSq() < 1e-6) flat.set(0, 0, 1);   // straight from the top: the side view's own side
    flat.normalize();
    /* elevDeg (the shelf thumbnails): a steeper look that shows the dome of heads, as a florist photographs a bouquet */
    const lift = elevDeg === undefined ? SIDE_DIR.y : Math.sin(elevDeg * Math.PI / 180);
    const along = elevDeg === undefined ? Math.hypot(SIDE_DIR.x, SIDE_DIR.z) : Math.cos(elevDeg * Math.PI / 180);
    const dir = new THREE.Vector3(flat.x * along, lift, flat.z * along).normalize();
    const { width, height, margin } = STAGE_SIZE_SHOT;
    const { targetY, dist } = stageSizeShot(sz, { fovDeg: FOV, aspect: width / height, margin });
    const aim = new THREE.Vector3(0, targetY, 0);
    const shot = new THREE.PerspectiveCamera(FOV, width / height, dist * .05, dist * 4);
    shot.position.copy(aim).addScaledVector(dir, dist);
    shot.lookAt(aim);
    return shot;
  }

  /** @returns {Promise<string>} PNG base64 without the data: prefix: the whole bouquet, STAGE_SIZE_SHOT (768×1024, 3:4) on
   * white, from the customer's side. The drawing buffer is read in the same task it is drawn in (no preserveDrawingBuffer);
   * the canvas is put back before the browser paints, the customer never sees the shot.
   * cutout: the bouquet on a clear background with its contact shadow (the ready-bouquet cards, tools/preset-shots.html);
   * only a transparent stage has an alpha channel to read
   * elevDeg: the camera's height over the bouquet, as shotCamera takes it
   * @param {{cutout?: boolean, elevDeg?: number}} [opts] */
  async function snapshot({ cutout = false, elevDeg } = {}) {
    if (cutout && world.clear.alpha !== 0) throw new Error('cutout needs a transparent stage');
    applyPending(true);   // the heads know which kinds are drawn
    let timer;
    const timeout = new Promise(r => { timer = setTimeout(r, SNAPSHOT_WAIT_MS); });
    await Promise.race([heads.ready(), timeout]);
    clearTimeout(timer);
    applyPending(true);   // the picture shows the latest bouquet, even if no frame has drawn it yet
    finishMotion();   // the bouquet as it ends up, not a frame of its motion
    if (heads.missing().length) throw new Error(FLOWERS_LOADING);   // never a frame without flowers
    const sz = stageSizeOf(layout, kinds, 0);
    if (!sz) throw new Error(FLOWERS_LOADING);
    return new Promise((resolve, reject) => {
      try {
        const { width: w, height: h } = STAGE_SIZE_SHOT;
        const ratio = renderer.getPixelRatio(), was = renderer.getSize(new THREE.Vector2());
        renderer.setPixelRatio(1);
        renderer.setSize(w, h, false);
        if (cutout) renderer.setClearColor(0x000000, 0);   // a transparent stage keeps only the contact shadow
        else {
          renderer.setClearColor('#ffffff');
          world.setStudio(false);   // the AI photo gets the bouquet on plain white, without the studio sweep or blob
        }
        renderer.render(scene, shotCamera(sz, elevDeg));
        const png = canvas.toDataURL('image/png');
        world.setStudio(true);
        renderer.setClearColor(world.clear.color, world.clear.alpha);   // a transparent stage stays transparent
        renderer.setPixelRatio(ratio);
        renderer.setSize(was.x, was.y, false);
        renderer.render(scene, camera);
        markDirty();
        resolve(png.slice(png.indexOf(',') + 1));
      } catch (err) { world.setStudio(true); reject(err); }
    });
  }

  function dispose() {
    cancelAnimationFrame(raf);
    removeEventListener('deviceorientation', onOrientation);
    overlay?.dispose();
    observer.disconnect();
    controls.dispose();
    wrap.dispose();
    if (paperHandles) paperHandles.dispose();
    heads.dispose();
    world.dispose();
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((t, i) => canvas.removeEventListener(t, [onDown, onMove, onUp, onCancel][i]));
  }

  /* moving(): heads are still on their way (checks and tests; the app does not need it) */
  return { update, setView, setTilt, snapshot, level: () => heads.level(), moving: () => tracks.size > 0, dispose };
}
