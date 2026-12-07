/* The wrap of the WebGL stage: the paper (one sheet), bare stems and the bow, built as meshes from the typed arrays of js/wrap-geom.js
   (classic-script globals wrapGeomPaper / wrapGeomStems / wrapGeomBow). Look from the realism trial (docs/mockups/realism-trial/wrap.js). */
import * as THREE from 'three';
import { lookOfWrap, lookOfRibbon } from './look-keys.js';
import { createLooks, SHADE_FROM } from './looks.js';

const STEM_COLOR = '#5f7a43';
const STEM_SIDES = 14;   // 6 read as a pencil's flats
/* a stem's skin: fine lengthwise streaks, lighter and darker, round it (u) and the same all along it (v); a map and a faint
   bump, so a stalk reads as a plant's, not a painted stick */
const STEM_TEX_W = 256, STEM_TEX_H = 4, STEM_STREAKS = 90, STEM_BUMP = 1.2;
function stemTexture() {
  const c = document.createElement('canvas');
  c.width = STEM_TEX_W; c.height = STEM_TEX_H;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(236,236,236)';
  x.fillRect(0, 0, STEM_TEX_W, STEM_TEX_H);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < STEM_STREAKS; i++) {
    const at = rnd() * STEM_TEX_W, w = 1 + rnd() * 2.5, v = Math.round(185 + rnd() * 70);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(at, 0, w, STEM_TEX_H);
    if (at + w > STEM_TEX_W) x.fillRect(at - STEM_TEX_W, 0, w, STEM_TEX_H);   // round the seam
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const UP = new THREE.Vector3(0, 1, 0);
/* a stem deep in the bunch: STEM_COLOR times this tint is a deep shaded green (#24321c), dark but still green, not black */
const STEM_SHADE = '#24321c', WHITE = new THREE.Color(1, 1, 1);
const shadeTint = (() => { const s = new THREE.Color(STEM_SHADE), b = new THREE.Color(STEM_COLOR); return new THREE.Color(s.r / b.r, s.g / b.g, s.b / b.b); })();

/* wrap-geom's arrays carry no normals: they are worked out here, the paper's folds need them for light */
function geometryOf({ positions, uvs, indices, colors }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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

/* SPIKE (?spiral=1&look=2): small leaves drawn on a canvas, overlapping, in light and shade, to paint the bed with */
const LEAF_TEX_PX = 512, LEAF_TEX_COUNT = 260;
function leafTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = LEAF_TEX_PX;
  const x = c.getContext('2d');
  x.fillStyle = '#16210f';
  x.fillRect(0, 0, LEAF_TEX_PX, LEAF_TEX_PX);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < LEAF_TEX_COUNT; i++) {
    const px = rnd() * LEAF_TEX_PX, py = rnd() * LEAF_TEX_PX, len = 26 + rnd() * 34, a = rnd() * Math.PI * 2, light = .45 + rnd() * .6;
    /* drawn three times shifted by a tile, so the leaves cross the edges and the picture repeats seamlessly */
    for (const [ox, oy] of [[0, 0], [-LEAF_TEX_PX, 0], [0, -LEAF_TEX_PX], [-LEAF_TEX_PX, -LEAF_TEX_PX]]) {
      x.save();
      x.translate(px + (px + len > LEAF_TEX_PX ? ox : 0), py + (py + len > LEAF_TEX_PX ? oy : 0));
      x.rotate(a);
      const g = x.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, `rgb(${Math.round(30 * light)},${Math.round(62 * light)},${Math.round(24 * light)})`);
      g.addColorStop(1, `rgb(${Math.round(52 * light)},${Math.round(90 * light)},${Math.round(38 * light)})`);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(len * .45, -len * .32, len, 0);
      x.quadraticCurveTo(len * .45, len * .32, 0, 0);
      x.fill();
      x.strokeStyle = `rgba(10,20,6,.5)`;
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(len * .9, 0); x.stroke();
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** @param {{wraps: object, ribbons: object}} catalog the catalogue's wraps and ribbons (js/library.js) */
export function createWrap({ wraps, ribbons }) {
  const group = new THREE.Group();
  const paper = new THREE.Group(), stems = new THREE.Group(), bow = new THREE.Group(), bed = new THREE.Group();
  group.add(paper, stems, bow, bed);
  /* SPIKE (?spiral=1): the bed under the blooms (js/spiral-spike.js spiralSpikeBed), as dark as the stems deep in the shade */
  const bedTex = typeof SPIRAL_SPIKE !== 'undefined' && SPIRAL_SPIKE.bedTex ? leafTexture() : null;
  const bedMat = bedTex ? new THREE.MeshStandardMaterial({ map: bedTex, roughness: .9, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: STEM_SHADE, roughness: 1, side: THREE.DoubleSide });
  /* SPIKE (?spiral=1&look=1): sepals and leaves, each its own green (vertex colours) */
  const leaves = new THREE.Group();
  group.add(leaves);
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
  const { paperMaterial, ribbonMaterial, dispose: disposeLooks } = createLooks();
  /* SPIKE (?spiral=1): matte stems, no highlight lines in the shade between the heads */
  const stemTex = stemTexture();
  const stemMat = new THREE.MeshStandardMaterial({ color: STEM_COLOR, map: stemTex, bumpMap: stemTex, bumpScale: STEM_BUMP,
    roughness: typeof SPIRAL_SPIKE_ROUND !== 'undefined' ? .85 : .7 });
  const stemGeo = new THREE.CylinderGeometry(1, 1, 1, STEM_SIDES, 1);
  /* SPIKE (?spiral=1): each stem one tube of its own (js/spiral-spike.js spiralSpikeStemMesh), its colours in its vertices */
  const tubeMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: stemTex, bumpMap: stemTex, bumpScale: STEM_BUMP, roughness: .8, side: THREE.DoubleSide });
  let bowR = null;
  let paperLook = lookOfWrap(Object.keys(wraps)[0], wraps), ribbonLook = lookOfRibbon(Object.keys(ribbons)[0], ribbons);
  /* the sheets are always built (hidden without a wrap), so a later wrap needs no rebuild: they wear the last paper chosen */
  let lastPaper = paperLook || lookOfWrap(Object.keys(wraps).find(k => lookOfWrap(k, wraps)), wraps);
  const paperMat = () => paperMaterial(lastPaper);
  const LINING = '#f3ebdd';
  const liningMat = () => paperMaterial({ ...lastPaper, key: `${lastPaper.key}:lining`, color: LINING, lit: true });

  /** heads: layout3d's heads; R: the dome's radius; footY: where the stems end (js/stage-size.js). Paper and stems
   * follow the heads; the bow only R. paperHeads: the flowers the paper is built for, when they are drawn sunk into it
   * (js/paper-sheets.js paperSheetsSink) */
  function set(heads, R, footY, paperHeads = heads) {
    clearGroup(paper);
    const sheets = wrapGeomPaper(paperHeads, R);
    /* the sheet paper (js/paper-sheets.js, on with the spiral; ?sheets=0 off): the inner lining wears a light paper */
    addMeshes(paper, sheets.filter(s => !s.inner), paperMat());
    addMeshes(paper, sheets.filter(s => s.inner), liningMat());
    paper.children.forEach((mesh, k) => { mesh.userData.inner = k >= sheets.filter(s => !s.inner).length; });
    if (typeof spiralSpikeShadeFrom === 'function') SHADE_FROM.value = spiralSpikeShadeFrom(sheets[0], heads, sheets[0].nu || WRAP_GEOM_NU);
    paper.visible = Boolean(paperLook);
    setStems(heads, R, footY);
    clearGroup(bed);
    if (typeof spiralSpikeBed === 'function') addMeshes(bed, spiralSpikeBed(heads, R), bedMat);
    clearGroup(leaves);
    if (typeof spiralSpikeLeaves === 'function') addMeshes(leaves, spiralSpikeLeaves(heads, R), leafMat);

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
    if (typeof spiralSpikeStemMesh === 'function') {
      clearGroup(stems, stemGeo);
      addMeshes(stems, spiralSpikeStemMesh(segs), tubeMat);
      return;
    }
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
    /* SPIKE (?spiral=1): a segment's shade (0..1, js/spiral-spike.js) darkens it toward STEM_SHADE; none: its own green */
    if (segs.some(s => s.shade > 0) || inst.instanceColor) {
      segs.forEach((s, i) => inst.setColorAt(i, shadeTint.clone().lerp(WHITE, 1 - (s.shade || 0))));
      inst.instanceColor.needsUpdate = true;
    }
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
    paper.children.forEach(m => { m.material = m.userData.inner ? liningMat() : paperMat(); });
    bow.children.forEach(m => { m.material = ribbonMaterial(ribbonLook); });
    return changed;
  }

  function dispose() {
    clearGroup(paper);
    clearGroup(stems);
    clearGroup(bow);
    clearGroup(bed);
    clearGroup(leaves);
    stemGeo.dispose();
    stemMat.dispose();
    tubeMat.dispose();
    stemTex.dispose();
    bedMat.dispose();
    bedTex?.dispose();
    leafMat.dispose();
    disposeLooks();
  }

  return { group, set, setStems, setLook, swayTails, dispose };
}
