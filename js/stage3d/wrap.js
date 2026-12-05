/* The wrap of the WebGL stage: the paper (one sheet), bare stems and the bow, built as meshes from the typed arrays of js/wrap-geom.js
   (classic-script globals wrapGeomPaper / wrapGeomStems / wrapGeomBow). Look from the realism trial (docs/mockups/realism-trial/wrap.js). */
import * as THREE from 'three';
import { lookOfWrap, lookOfRibbon } from './look-keys.js';
import { createLooks } from './looks.js';

const STEM_COLOR = '#5f7a43';
const STEM_SIDES = 6;
const UP = new THREE.Vector3(0, 1, 0);

/* wrap-geom's arrays carry no normals: they are worked out here, the paper's folds need them for light */
function geometryOf({ positions, uvs, indices }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
}

/* the stems' cylinder is shared and kept; the paper's and bow's geometry is the mesh's own */
function clearGroup(group, keep = null) {
  [...group.children].forEach(m => {
    group.remove(m);
    if (m.geometry !== keep) m.geometry.dispose();
    if (m.isInstancedMesh) m.dispose();
  });
}

function addMeshes(group, list, mat) {
  list.forEach(arrays => {
    const m = new THREE.Mesh(geometryOf(arrays), mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
}

/* one stem segment's matrix: a unit cylinder stretched from `from` to `to`, `width` thick */
function segmentMatrix({ from, to, width }) {
  const a = new THREE.Vector3(from.x, from.y, from.z), b = new THREE.Vector3(to.x, to.y, to.z);
  const len = a.distanceTo(b) || 1e-3;
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  return new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), turn, new THREE.Vector3(width, len, width));
}

/** @param {{wraps: object, ribbons: object}} catalog the catalogue's wraps and ribbons (js/library.js) */
export function createWrap({ wraps, ribbons }) {
  const group = new THREE.Group();
  const paper = new THREE.Group(), stems = new THREE.Group(), bow = new THREE.Group(), bed = new THREE.Group();
  group.add(paper, stems, bow, bed);
  /* SPIKE (?spiral=1): the dark bed under the blooms (js/spiral-spike.js spiralSpikeBed) */
  const bedMat = new THREE.MeshStandardMaterial({ color: '#1e2b18', roughness: 1, side: THREE.DoubleSide });
  const { paperMaterial, ribbonMaterial, dispose: disposeLooks } = createLooks();
  const stemMat = new THREE.MeshStandardMaterial({ color: STEM_COLOR, roughness: .7 });
  const stemGeo = new THREE.CylinderGeometry(1, 1, 1, STEM_SIDES, 1);
  let bowR = null;
  let paperLook = lookOfWrap(Object.keys(wraps)[0], wraps), ribbonLook = lookOfRibbon(Object.keys(ribbons)[0], ribbons);
  /* the sheets are always built (hidden without a wrap), so a later wrap needs no rebuild: they wear the last paper chosen */
  let lastPaper = paperLook || lookOfWrap(Object.keys(wraps).find(k => lookOfWrap(k, wraps)), wraps);
  const paperMat = () => paperMaterial(lastPaper);

  /** heads: layout3d's heads; R: the dome's radius; footY: where the stems end (js/stage-size.js). Paper and stems
   * follow the heads; the bow only R */
  function set(heads, R, footY) {
    clearGroup(paper);
    addMeshes(paper, wrapGeomPaper(heads, R), paperMat());
    paper.visible = Boolean(paperLook);
    setStems(heads, R, footY);
    clearGroup(bed);
    if (typeof spiralSpikeBed === 'function') addMeshes(bed, spiralSpikeBed(heads, R), bedMat);

    if (R !== bowR) {
      clearGroup(bow);
      addMeshes(bow, wrapGeomBow(R), ribbonMaterial(ribbonLook));
      bowR = R;
    }
  }

  /** only the stems (the motion of stage 3 moves them every frame; the paper is built once for the new bouquet): one
   * draw for every stem, its instance buffer reused while the count fits */
  function setStems(heads, R, footY) {
    const segs = wrapGeomStems(heads, R, footY);
    let inst = stems.children[0];
    if (!inst || inst.instanceMatrix.count < segs.length) {
      clearGroup(stems, stemGeo);
      if (!segs.length) return;
      inst = new THREE.InstancedMesh(stemGeo, stemMat, segs.length);   // a bouquet of 51 stems is 306 segments (WRAP_GEOM_STEM_SEGS)
      inst.castShadow = true;
      stems.add(inst);
    }
    inst.count = segs.length;
    segs.forEach((s, i) => inst.setMatrixAt(i, segmentMatrix(s)));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }

  /* the two tails hang from the knot (wrapGeomBow: band, loop, tail, loop, tail, knot): a swing turns them round it */
  const TAILS = [2, 4];
  /** @param {number} angle radians round the knot, in the front plane; 0 puts them back */
  function swayTails(angle) {
    if (bowR === null) return;
    const r = WRAP_GEOM_TIE_R * bowR * 1.12, pivot = new THREE.Vector3(0, WRAP_GEOM.TIE_Y * bowR, r + 4);
    const c = Math.cos(angle), s = Math.sin(angle);
    TAILS.forEach(i => {
      const m = bow.children[i];
      if (!m) return;
      m.rotation.z = angle;
      // turn round the knot, not round the bouquet's axis: position = pivot − R·pivot
      m.position.set(pivot.x - (pivot.x * c - pivot.y * s), pivot.y - (pivot.x * s + pivot.y * c), 0);
    });
  }

  /** @param {{wrap?: string, ribbon?: string}} look catalogue keys; @returns {boolean} whether anything changed (a new shadow) */
  function setLook({ wrap, ribbon } = {}) {
    const nextPaper = wrap === undefined ? paperLook : lookOfWrap(wrap, wraps);
    const nextRibbon = ribbon === undefined ? ribbonLook : lookOfRibbon(ribbon, ribbons);
    const changed = nextPaper?.key !== paperLook?.key || nextRibbon.key !== ribbonLook.key;
    paperLook = nextPaper;
    ribbonLook = nextRibbon;
    if (paperLook) lastPaper = paperLook;
    // «Без упаковки» only hides the sheets: they keep following the heads, ready for the next paper
    paper.visible = Boolean(paperLook);
    paper.children.forEach(m => { m.material = paperMat(); });
    bow.children.forEach(m => { m.material = ribbonMaterial(ribbonLook); });
    return changed;
  }

  function dispose() {
    clearGroup(paper);
    clearGroup(stems);
    clearGroup(bow);
    stemGeo.dispose();
    stemMat.dispose();
    disposeLooks();
  }

  return { group, set, setStems, setLook, swayTails, dispose };
}
