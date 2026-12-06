/* SPIKE (?shape=1): the owner shows the paper they want. Eight points stand round the paper's edge; a point dragged up or
   down moves the edge there, dragged out or in widens or narrows it (js/wrap-geom.js wrapGeomWithHandles). «Все вместе»
   moves every point as the one dragged. The offsets are kept in this browser and shown in centimetres in a small panel;
   window.__paperShape gives them for reading out. Off by default: nothing of this is built without ?shape=1. */
import * as THREE from 'three';

const COUNT = 8;
const STORE_KEY = 'paper-shape-v1';
const DOT = .05;            // × R: a point's radius on the stage
const DOT_COLOR = 0xc2185b, DOT_HOT = 0x1e88e5;
/* where each point stands, by its angle (a = atan2(z, x), +Z the front, +X the right as the camera first looks) */
const NAMES = ['справа', 'справа-спереди', 'спереди', 'слева-спереди', 'слева', 'слева-сзади', 'сзади', 'справа-сзади'];

export const paperHandlesWanted = () => new URLSearchParams(location.search).get('shape') === '1';

const still = () => Array.from({ length: COUNT }, () => ({ dy: 0, dr: 0 }));
function loadHandles() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    const ok = Array.isArray(saved) && saved.length === COUNT && saved.every(p => Number.isFinite(p.dy) && Number.isFinite(p.dr));
    return ok ? saved : still();
  } catch { return still(); }
}
function saveHandles(handles) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(handles)); } catch { /* not kept in this browser */ }
}
const cmPerUnit = () => (typeof DOME_HEAD_CM !== 'undefined' && typeof DOME_HEAD_BASE !== 'undefined' ? DOME_HEAD_CM / DOME_HEAD_BASE : 1);
const angleOf = k => k / COUNT * 2 * Math.PI;

/**
 * @param {{scene: THREE.Scene, onChange: () => void}} opts onChange: the edge moved, the paper is to be rebuilt
 */
export function createPaperHandles({ scene, onChange }) {
  let handles = loadHandles(), together = false, R = 0, base = [];
  globalThis.WRAP_GEOM_HANDLES = handles;

  const group = new THREE.Group();
  group.renderOrder = 10;
  const geo = new THREE.SphereGeometry(1, 16, 12);
  const dots = handles.map((_, k) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: DOT_COLOR, depthTest: false, transparent: true, opacity: .9 }));
    m.renderOrder = 10;
    m.userData.k = k;
    group.add(m);
    return m;
  });
  scene.add(group);

  const panel = buildPanel();

  /* the paper as built from the bouquet alone (no offsets), so a drag is measured from it */
  function place(heads, nextR) {
    R = nextR;
    if (!R || !heads.length || typeof wrapGeomPaperShape !== 'function') { group.visible = false; return; }
    const keep = globalThis.WRAP_GEOM_HANDLES;
    globalThis.WRAP_GEOM_HANDLES = undefined;
    const plain = wrapGeomPaperShape(heads, R);
    globalThis.WRAP_GEOM_HANDLES = keep;
    base = handles.map((_, k) => { const a = angleOf(k), edge = plain.edgeAt(a); return { edge, rim: plain.radiusAt(edge, a) }; });
    const shaped = wrapGeomPaperShape(heads, R);
    dots.forEach((m, k) => {
      const a = angleOf(k), edge = shaped.edgeAt(a), rim = shaped.radiusAt(edge, a);
      m.position.set(Math.cos(a) * rim, edge, Math.sin(a) * rim);
      m.scale.setScalar(DOT * R);
    });
    group.visible = true;
    showNumbers();
  }

  const caster = new THREE.Raycaster();
  /** @returns {number} the point under the ray, or -1 */
  function pick(ray) {
    if (!group.visible) return -1;
    caster.ray.copy(ray);
    const hit = caster.intersectObjects(dots, false)[0];
    return hit ? hit.object.userData.k : -1;
  }

  let grab = null;   // {k, plane}
  function begin(k, camera) {
    const at = dots[k].position.clone();
    const facing = camera.position.clone().sub(at).normalize();
    grab = { k, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(facing, at) };
    dots[k].material.color.setHex(DOT_HOT);
  }
  /* the point follows the finger on a plane facing the camera through it: up and down is the edge's height, and the part
     of the move along the point's own direction out of the bouquet is the width (seen from the side, a point at the side) */
  function drag(ray) {
    if (!grab || !R || !base.length) return;
    const p = ray.intersectPlane(grab.plane, new THREE.Vector3());
    if (!p) return;
    const { k } = grab, a = angleOf(k);
    const out = p.x * Math.cos(a) + p.z * Math.sin(a);
    const moved = { dy: (p.y - base[k].edge) / R, dr: (out - base[k].rim) / R };
    handles = handles.map((h, j) => (together || j === k ? moved : h));
    globalThis.WRAP_GEOM_HANDLES = handles;
    saveHandles(handles);
    onChange();
  }
  function end() {
    if (grab) dots[grab.k].material.color.setHex(DOT_COLOR);
    grab = null;
  }

  function reset() {
    handles = still();
    globalThis.WRAP_GEOM_HANDLES = handles;
    saveHandles(handles);
    onChange();
  }

  function readOut() {
    const cm = cmPerUnit() * R;
    return handles.map((h, k) => ({ where: NAMES[k], upCm: +(h.dy * cm).toFixed(1), outCm: +(h.dr * cm).toFixed(1), dy: h.dy, dr: h.dr }));
  }
  globalThis.__paperShape = () => ({ together, R, cmPerUnit: cmPerUnit(), points: readOut() });

  function buildPanel() {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:12px;top:64px;z-index:10000;background:rgba(255,255,255,.92);border-radius:12px;'
      + 'padding:10px 12px;font:12px/1.4 system-ui,sans-serif;color:#333;box-shadow:0 2px 10px rgba(0,0,0,.12);max-width:240px';
    box.innerHTML = '<b>Бумага: тяните точки</b><br>вверх-вниз — высота края, в сторону — ширина'
      + '<label style="display:block;margin:6px 0"><input type="checkbox" data-together> Все вместе</label>'
      + '<button type="button" data-reset style="font:inherit;padding:2px 8px">Сбросить</button>'
      + '<div data-numbers style="margin-top:6px;white-space:pre"></div>';
    box.querySelector('[data-together]').addEventListener('change', e => { together = e.target.checked; });
    box.querySelector('[data-reset]').addEventListener('click', reset);
    (document.getElementById('stageBox') || document.body).append(box);
    return box;
  }
  function showNumbers() {
    const sign = v => (v > 0 ? '+' : '') + v;
    panel.querySelector('[data-numbers]').textContent = readOut()
      .map(p => `${p.where}: выше ${sign(p.upCm)} см, шире ${sign(p.outCm)} см`).join('\n');
  }

  function dispose() {
    scene.remove(group);
    geo.dispose();
    dots.forEach(m => m.material.dispose());
    panel.remove();
    globalThis.WRAP_GEOM_HANDLES = undefined;
  }

  return { place, pick, begin, drag, end, dispose, get dragging() { return Boolean(grab); } };
}
