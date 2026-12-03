/* Realism trial, variant B (spike): every head is a 3D model made from its 3/4 photo by fal image-to-3D
   (tools/gen-flowers-3d.mjs). Each model is cut to its bloom (the photo's stem and leaves below it are dropped),
   scaled to the head's width and turned so the bloom faces along its stem. One InstancedMesh per kind and part. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BLOOM_SHARE = .42;      // the top share of a model's height taken as its bloom (stem and leaves below)
/* the 3/4 photo shows a bloom tipped about this far towards the camera (+Z): the model is tipped back so it faces +Y */
const PHOTO_TIP = 35 * Math.PI / 180;

/* the model's vertices in one frame (Y up), tipped back, with its bloom box */
function measure(root) {
  root.updateMatrixWorld(true);
  const tip = new THREE.Matrix4().makeRotationX(-PHOTO_TIP);
  const parts = [];
  root.traverse(o => { if (o.isMesh) parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(tip), mat: o.material }); });
  const box = new THREE.Box3();
  parts.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  const cut = box.max.y - (box.max.y - box.min.y) * BLOOM_SHARE;
  const bloom = new THREE.Box3(), v = new THREE.Vector3();
  parts.forEach(p => {
    const a = p.geo.attributes.position;
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (v.y >= cut) bloom.expandByPoint(v); }
  });
  return { parts, bloom, cut };
}

/* the triangles with a corner above y: the bloom without the photo's stem and leaves */
function keepAbove(geo, y) {
  const a = geo.attributes.position, src = geo.index ? geo.index.array : Array.from({ length: a.count }, (_, i) => i), keep = [];
  for (let i = 0; i < src.length; i += 3) {
    if (a.getY(src[i]) >= y || a.getY(src[i + 1]) >= y || a.getY(src[i + 2]) >= y) keep.push(src[i], src[i + 1], src[i + 2]);
  }
  geo.setIndex(keep);
  return geo;
}

/** @returns {Promise<{group: THREE.Group, urls: string[], triangles: number}>} */
export async function makeMeshHeads(stems, base, model) {
  const loader = new GLTFLoader(), group = new THREE.Group(), urls = [];
  const kinds = [...new Set(stems.map(s => s.kind))];
  let triangles = 0;
  await Promise.all(kinds.map(async kind => {
    /* -lite: textures cut to 1024 px JPEG by tools/compress-glb.mjs (Hunyuan's raw files carry 10–14 MB PNGs) */
    const url = `assets/flowers/mesh-trial/${kind}_${model}-lite.glb`;
    urls.push(url);
    /* the plain static server (python http.server) drops a connection now and then under six parallel loads */
    let gltf;
    for (let tryNo = 1; !gltf; tryNo++) {
      try { gltf = await loader.loadAsync(base + url); } catch (err) { if (tryNo >= 3) throw err; }
    }
    const { parts, bloom, cut } = measure(gltf.scene);
    const filler = stems.find(s => s.kind === kind).filler;
    if (!filler) parts.forEach(p => keepAbove(p.geo, cut));
    const size = bloom.getSize(new THREE.Vector3()), centre = bloom.getCenter(new THREE.Vector3());
    const width = Math.max(size.x, size.z);
    const mine = stems.filter(s => s.kind === kind);
    const matrices = mine.map(s => {
      const d = new THREE.Vector3(s.dir.x, s.dir.y, s.dir.z);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (s.rot || 0) * 6 * Math.PI / 180));
      /* the measured bloom box takes in the sepals and leaves at the cut: the petals alone are about 15% narrower */
      const k = s.size / width * (s.filler ? 1.4 : 1.15);
      /* the bloom's centre on the head's place; greenery is the whole sprig, its middle on the place */
      const pivot = s.filler ? new THREE.Vector3(centre.x, (centre.y + bloom.min.y) / 2, centre.z) : centre;
      return new THREE.Matrix4().compose(new THREE.Vector3(s.head.x, s.head.y, s.head.z), turn, new THREE.Vector3(k, k, k))
        .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    });
    for (const p of parts) {
      const mats = Array.isArray(p.mat) ? p.mat : [p.mat];
      mats.forEach(m => { m.side = THREE.DoubleSide; if (m.map) m.map.anisotropy = 4; });
      const inst = new THREE.InstancedMesh(p.geo, p.mat, matrices.length);
      matrices.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.castShadow = inst.receiveShadow = true;
      group.add(inst);
      triangles += (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3 * matrices.length;
    }
  }));
  return { group, urls, triangles };
}
