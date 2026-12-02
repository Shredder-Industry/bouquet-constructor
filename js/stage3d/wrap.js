/* The wrap of the WebGL stage: paper sheets, bare stems and the bow, built as meshes from the typed arrays of js/wrap-geom.js
   (classic-script globals wrapGeomPaper / wrapGeomStems / wrapGeomBow). Look from the realism trial (docs/mockups/realism-trial/wrap.js). */
import * as THREE from 'three';

/* stage 1 draws every wrap in one paper and ribbon (js/library.js: powder wrap, sage ribbon); wrap choice is a later stage */
const PAPER_COLOR = '#EBC9C7', RIBBON_COLOR = '#8DA58F', STEM_COLOR = '#5f7a43';
const STEM_SIDES = 6;
const UP = new THREE.Vector3(0, 1, 0);

/* a light paper grain drawn here (assets/wrap/paper.jpg is a dark sample for the old flat drawing): speckle and fibres */
function paperGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 236 + Math.random() * 19;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,.35)';
  for (let k = 0; k < 140; k++) {
    const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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

export function createWrap() {
  const group = new THREE.Group();
  const paper = new THREE.Group(), stems = new THREE.Group(), bow = new THREE.Group();
  group.add(paper, stems, bow);
  const paperMat = new THREE.MeshStandardMaterial({ map: paperGrain(), color: PAPER_COLOR, roughness: .92, metalness: 0, side: THREE.DoubleSide });
  const stemMat = new THREE.MeshStandardMaterial({ color: STEM_COLOR, roughness: .7 });
  const stemGeo = new THREE.CylinderGeometry(1, 1, 1, STEM_SIDES, 1);
  const bowMat = new THREE.MeshPhysicalMaterial({ color: RIBBON_COLOR, roughness: .42, sheen: .8, sheenRoughness: .4,
    sheenColor: new THREE.Color(RIBBON_COLOR).offsetHSL(0, -.1, .2), side: THREE.DoubleSide });
  let bowR = null;

  /** heads: layout3d's heads; R: the dome's radius. Paper and stems follow the heads; the bow only R */
  function set(heads, R) {
    clearGroup(paper);
    addMeshes(paper, wrapGeomPaper(heads, R), paperMat);

    clearGroup(stems, stemGeo);
    const segs = wrapGeomStems(heads, R);
    if (segs.length) {
      // one draw for every stem: a bouquet of 51 stems is 102 segments
      const inst = new THREE.InstancedMesh(stemGeo, stemMat, segs.length);
      segs.forEach((s, i) => inst.setMatrixAt(i, segmentMatrix(s)));
      inst.castShadow = true;
      inst.computeBoundingSphere();
      stems.add(inst);
    }

    if (R !== bowR) {
      clearGroup(bow);
      addMeshes(bow, wrapGeomBow(R), bowMat);
      bowR = R;
    }
  }

  return { group, set };
}
