/* Flower heads of the WebGL stage: every head is a 3D model (assets/flowers/mesh/<kind>-<level>.glb, tools/build-flower-meshes.mjs)
   drawn as one InstancedMesh per kind and per GLB part. Ported from the realism trial (docs/mockups/realism-trial/heads-mesh.js):
   each model is cut to its bloom, tipped back from the photo it was made from (3/4 unless its file says otherwise), scaled to the head's width and turned along its stem. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/* the bloom's share of a model's height and the tip of the photo a model was made from: js/bloom-cut.js (classic-script globals), shared with
   tools/compress-glb.mjs --bloom, which cuts models when they are built */
/* read when used, not when this module is imported: a page without the classic scripts gets the stage's own readable
   message (stage.js requireGlobals), not a bare ReferenceError at import */
const BLOOM_SHARE = () => BLOOM_CUT_SHARE;
const PHOTO_TIP_OF = extras => photoTipOf(extras);
/* the measured bloom box takes in the sepals and leaves at the cut: the petals alone are narrower. One value with the
   bouquet's size (js/stage-size.js, a classic-script global), so the size pill measures the heads as drawn */
const FLOWER_WIDEN = () => STAGE_SIZE_WIDEN;
const FILLER_WIDEN = () => STAGE_SIZE_FILLER_WIDEN;   // greenery is kept whole: its sprig is drawn a little larger
const TWIST_PER_ROT = 6 * Math.PI / 180;   // a stem's rot (±30) turns its head round its own axis, so equal kinds differ
const MIN_SCALE = 1e-3;
const LOAD_TRIES = 3;         // the plain static server drops a connection now and then under many parallel loads
const SELECTED_GLOW = 1.25;   // the selected head's colour multiplier (texture × instance colour)

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const GLOW = new THREE.Color(SELECTED_GLOW, SELECTED_GLOW, SELECTED_GLOW);

/* a flower's own axis in the tipped-back model (HEAD_SHAPES[kind].axis, tools/bloom-axis.mjs): turned onto +Y, so the head
   looks along its stem whatever its twist. Read when used (a classic-script global); a kind without one stays as tipped */
const AXIS_OF = kind => (typeof HEAD_SHAPES !== 'undefined' && HEAD_SHAPES[kind] && HEAD_SHAPES[kind].axis) || null;

/* the model's parts in one frame (Y up), tipped back, cut to the bloom (unless precut: asset.extras.bloomCut.y, the height
   it was cut at when built, or greenery, kept whole), its bloom axis turned onto +Y; with the bloom's box. tipRad: the tip of the photo it was made from (photoTipOf) */
function measure(root, precutY, filler, axis, tipRad) {
  root.updateMatrixWorld(true);
  const tip = new THREE.Matrix4().makeRotationX(-tipRad);
  const parts = [];
  root.traverse(o => {
    if (o.isMesh) parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(tip), mat: o.material });
  });
  const box = new THREE.Box3();
  parts.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  const cut = precutY ?? box.max.y - (box.max.y - box.min.y) * BLOOM_SHARE();
  if (!filler && !Number.isFinite(precutY)) parts.forEach(p => keepAbove(p.geo, cut));
  if (!filler && axis) {
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...axis).normalize(), UP);
    parts.forEach(p => p.geo.applyQuaternion(turn));
  }
  /* the bloom: the vertices the kept triangles use (greenery: those at or above the cut, as before) */
  const bloom = new THREE.Box3(), v = new THREE.Vector3();
  parts.forEach(p => {
    const a = p.geo.attributes.position;
    const used = filler || !p.geo.index ? null : p.geo.index.array;
    if (used) for (let i = 0; i < used.length; i++) bloom.expandByPoint(v.fromBufferAttribute(a, used[i]));
    else for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (filler ? v.y >= cut : true) bloom.expandByPoint(v); }
  });
  return { parts, bloom };
}

/* the triangles with a corner above y: the bloom without the photo's stem and leaves */
function keepAbove(geo, y) {
  const a = geo.attributes.position;
  const src = geo.index ? geo.index.array : Array.from({ length: a.count }, (_, i) => i);
  const keep = [];
  for (let i = 0; i < src.length; i += 3) {
    if (a.getY(src[i]) >= y || a.getY(src[i + 1]) >= y || a.getY(src[i + 2]) >= y) keep.push(src[i], src[i + 1], src[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingSphere();
  return geo;
}

/* a loaded model ready to instance: its parts, the point of it set on the head's place, and its width */
function prepare(gltf, filler, kind) {
  const precutY = gltf.asset?.extras?.bloomCut?.y;
  const { parts, bloom } = measure(gltf.scene, Number.isFinite(precutY) ? precutY : null, filler, AXIS_OF(kind), PHOTO_TIP_OF(gltf.asset?.extras));
  parts.forEach(p => {
    (Array.isArray(p.mat) ? p.mat : [p.mat]).forEach(m => {
      m.side = THREE.DoubleSide;          // cut blooms and thin petals show their back faces
      if (m.map) m.map.anisotropy = 4;
    });
  });
  const size = bloom.getSize(new THREE.Vector3()), centre = bloom.getCenter(new THREE.Vector3());
  /* the bloom's centre on the head's place; greenery is the whole sprig, its middle on the place */
  const pivot = filler ? new THREE.Vector3(centre.x, (centre.y + bloom.min.y) / 2, centre.z) : centre;
  return { parts, pivot, width: Math.max(size.x, size.z) || 1, filler };
}

function disposeModel(model) {
  model.parts.forEach(p => {
    p.geo.dispose();
    (Array.isArray(p.mat) ? p.mat : [p.mat]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}

/* one head's matrix: on its place, turned along its stem, scaled to its size */
function headMatrix(h, rot, model) {
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(h.dir.x, h.dir.y, h.dir.z).normalize())
    .multiply(new THREE.Quaternion().setFromAxisAngle(UP, Number.isFinite(h.twist) ? h.twist : (rot || 0) * TWIST_PER_ROT));
  /* h.scale: a head growing in or leaving (js/stage3d/tween.js); never quite 0, a singular matrix breaks the picking */
  const k = h.size / model.width * (h.filler ? FILLER_WIDEN() : FLOWER_WIDEN()) * Math.max(MIN_SCALE, h.scale ?? 1);
  const p = model.pivot;
  return new THREE.Matrix4().compose(new THREE.Vector3(h.head.x, h.head.y, h.head.z), turn, new THREE.Vector3(k, k, k))
    .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}

/**
 * @param {{base: URL|string, kinds: object, onChange: () => void}} opts base = the site root the asset paths are relative
 *   to; kinds = the catalogue's kinds (filler flags); onChange = a model arrived or a level was swapped in (redraw shadows)
 */
export function createHeads({ base, kinds, onChange }) {
  const loader = new GLTFLoader();
  const group = new THREE.Group();
  const models = new Map();     // `${kind}-${level}` → {promise, model|null, failed}
  const meshes = new Map();     // kind → {model, list: InstancedMesh[], ids: number[]}
  let active = null;            // the level whose models are drawn
  let wanted = null;            // the level last asked for (a newer ask overrides an older one still loading)
  let last = null;              // the last set(): redrawn when a model arrives
  let disposed = false;

  const urlOf = (kind, level) => new URL(`assets/flowers/mesh/${kind}-${level}.glb`, base).href;

  async function loadWithTries(kind, level) {
    let lastErr;
    for (let tryNo = 1; tryNo <= LOAD_TRIES; tryNo++) {
      try { return await loader.loadAsync(urlOf(kind, level)); } catch (err) { lastErr = err; }
    }
    throw lastErr;
  }

  /* one load per kind and level; a failure is logged once and remembered, the other heads still show */
  function load(kind, level) {
    const key = `${kind}-${level}`;
    if (models.has(key)) return models.get(key).promise;
    const entry = { model: null, failed: false, promise: null };
    entry.promise = loadWithTries(kind, level)
      .then(gltf => {
        const model = prepare(gltf, Boolean(kinds[kind] && kinds[kind].filler), kind);
        if (disposed) disposeModel(model);   // the stage is gone: nothing will ever draw or free it
        else entry.model = model;
      })
      .catch(err => {
        entry.failed = true;
        console.error(`stage3d: the ${kind} model (${level}) failed after ${LOAD_TRIES} tries; drawn without it`, err);
      });
    models.set(key, entry);
    return entry.promise;
  }

  /* the model a kind is drawn with: the active level's, else any level already loaded (a failed level must not hide a kind) */
  function modelFor(kind) {
    const own = models.get(`${kind}-${active}`);
    if (own && own.model) return own.model;
    for (const [key, e] of models) if (e.model && key.startsWith(`${kind}-`)) return e.model;
    return null;
  }

  function dropMesh(kind) {
    const m = meshes.get(kind);
    if (!m) return;
    m.list.forEach(inst => { group.remove(inst); inst.dispose(); });
    meshes.delete(kind);
  }

  /* the kind's instanced meshes for n heads: rebuilt only when its model changes or it needs more room */
  function meshFor(kind, model, n) {
    const had = meshes.get(kind);
    if (had && had.model === model && had.list[0].instanceMatrix.count >= n) return had;
    dropMesh(kind);
    const list = model.parts.map(p => {
      const inst = new THREE.InstancedMesh(p.geo, p.mat, n);
      inst.castShadow = inst.receiveShadow = true;
      inst.userData.kind = kind;
      group.add(inst);
      return inst;
    });
    const m = { model, list, ids: [] };
    meshes.set(kind, m);
    return m;
  }

  /* the selected head a little brighter: its instance colour multiplies the texture */
  function paint(inst, ids, selectedId) {
    ids.forEach((id, i) => inst.setColorAt(i, id === selectedId ? GLOW : WHITE));
    inst.instanceColor.needsUpdate = true;
  }

  function draw() {
    if (!last) return;
    const { heads, rotOf, selectedId } = last;
    const byKind = new Map();
    heads.forEach(h => { if (!byKind.has(h.kind)) byKind.set(h.kind, []); byKind.get(h.kind).push(h); });
    [...meshes.keys()].filter(k => !byKind.has(k)).forEach(dropMesh);
    for (const [kind, list] of byKind) {
      /* a kind still loading is drawn once it arrives; a failed one stays out (no redraw, or it would loop) */
      /* redrawn when the kind's model arrives, or when a better one does (a kind added while the level was switching
         first draws with the old level's model) */
      if (active) load(kind, active).then(() => {
        if (disposed || !modelFor(kind) || meshes.get(kind)?.model === modelFor(kind) || !last.heads.some(h => h.kind === kind)) return;
        draw();
        onChange();
      });
      const model = modelFor(kind);
      if (!model) { dropMesh(kind); continue; }
      const m = meshFor(kind, model, list.length);
      const matrices = list.map(h => headMatrix(h, rotOf(h.id), model));
      m.ids = list.map(h => h.id);
      m.list.forEach(inst => {
        inst.count = list.length;
        matrices.forEach((mx, i) => inst.setMatrixAt(i, mx));
        paint(inst, m.ids, selectedId);
        inst.instanceMatrix.needsUpdate = true;
        // the bounds are cached: stale ones cull heads that moved and miss them when picking
        inst.computeBoundingSphere();
        inst.computeBoundingBox();
      });
    }
  }

  /** heads: layout3d's heads; rotOf(id): the stem's rot; selectedId: the head drawn a little brighter */
  function set(heads, rotOf, selectedId) {
    last = { heads, rotOf, selectedId };
    draw();
  }

  /** only the selection changed: the instance colours are repainted, no matrices, bounds or geometry */
  function select(selectedId) {
    if (!last) return;
    last = { ...last, selectedId };
    meshes.forEach(m => m.list.forEach(inst => paint(inst, m.ids, selectedId)));
  }

  /** @returns {Promise<boolean>} the level's models for the drawn kinds are loaded (or failed) and swapped in; false when
   * a newer level was asked for meanwhile. The old level stays on screen until then */
  async function setLevel(level) {
    wanted = level;
    if (active === null) active = level;   // the first level: heads appear one kind at a time as they load
    const kindsNow = last ? [...new Set(last.heads.map(h => h.kind))] : [];
    await Promise.all(kindsNow.map(k => load(k, level)));
    if (wanted !== level) return false;
    active = level;
    draw();
    release(level);
    return true;
  }

  /* models of other levels no head draws any more: their geometry and textures are freed */
  function release(keep) {
    const inUse = new Set([...meshes.values()].map(m => m.model));
    for (const [key, e] of models) {
      if (key.endsWith(`-${keep}`) || !e.model || inUse.has(e.model)) continue;
      disposeModel(e.model);
      models.delete(key);
    }
  }

  const drawnKinds = () => (last ? [...new Set(last.heads.map(h => h.kind))] : []);

  /** @returns {Promise<void>} every drawn kind's load for the active level has settled (loaded or failed: never rejects) */
  async function ready() {
    if (active === null) return;
    await Promise.all(drawnKinds().map(k => load(k, active)));
  }

  /** @returns {string[]} the drawn kinds that have no model to draw with (still loading, or failed) */
  function missing() {
    return drawnKinds().filter(k => !meshes.has(k) && !modelFor(k));
  }

  const raycaster = new THREE.Raycaster();
  /** @returns {{id: number, point: THREE.Vector3}|null} the nearest head under the ray */
  function pick(ray) {
    raycaster.ray.copy(ray);
    const hit = raycaster.intersectObjects(group.children, false).find(h => h.instanceId != null);
    if (!hit) return null;
    const m = meshes.get(hit.object.userData.kind);
    const id = m && m.ids[hit.instanceId];
    return id == null ? null : { id, point: hit.point };
  }

  /* every instanced mesh and every loaded model (geometry, material, texture): the stage's dispose */
  function dispose() {
    disposed = true;
    [...meshes.keys()].forEach(dropMesh);
    models.forEach(e => { if (e.model) disposeModel(e.model); });
    models.clear();
  }

  return { group, set, select, setLevel, ready, missing, pick, dispose, level: () => active };
}
