/* Realism trial, variant A (spike): every head is its photo (js/library.js views top / q34 / side) turned to the camera,
   the shot picked by the angle between the stem and the way to the camera like js/shot.js, cross-faded near the switch.
   An invisible disc across the stem casts each head's shadow, so shadows do not swing with the camera. */
import * as THREE from 'three';

/* degrees, as js/shot.js; BAND: half the cross-fade (9° left two half-clear photos of a bloom over a wide arc) */
const TOP_MAX = 30, Q34_MAX = 60, BAND = 3;
const SIDE_LEAN = .55, SPIN = 6, JITTER = .2; // js/shot.js SHOT_SIDE_LEAN, SHOT_SPIN, SHOT_JITTER
const VIEWS = ['top', 'q34', 'side'];
const DEG = Math.PI / 180;
const clamp01 = v => Math.min(1, Math.max(0, v));

/* a quad the size of the whole photo, moved so the bloom's centre (cx, cy) is at the origin; sized as js/scene.js
   spriteHead: bloom width = size, a face-on bloom by its petal fill, greenery's whole sprig 1.6× along its length */
function viewGeometry(view, size, name, filler) {
  const side = filler ? size * 1.6 / Math.max(view.w, view.h)
    : size / (view.w * (name === 'top' && view.fill > 0 ? Math.sqrt(view.fill) : 1));
  const g = new THREE.PlaneGeometry(side, side);
  g.translate((.5 - view.cx) * side, (view.cy - .5) * side, 0);
  return g;
}

/** @returns {{group: THREE.Group, update: (camera: THREE.Camera) => void, urls: string[]}} */
export function makePhotoHeads(stems, kinds, R, base) {
  const group = new THREE.Group(), loader = new THREE.TextureLoader(), textures = new Map(), urls = [];
  const tex = src => {
    if (!textures.has(src)) {
      const t = loader.load(base + src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      textures.set(src, t);
      urls.push(src);
    }
    return textures.get(src);
  };
  const casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const casterGeo = new THREE.CircleGeometry(1, 16);
  const heads = stems.map(s => {
    const views = kinds[s.kind].views;
    const p = new THREE.Vector3(s.head.x, s.head.y, s.head.z), d = new THREE.Vector3(s.dir.x, s.dir.y, s.dir.z);
    /* light: heads low on the dome sit in the paper's shade, the crown is brightest (no real light reaches a photo) */
    const shade = .74 + .26 * clamp01((s.head.y / R + .1) / .9);
    const planes = VIEWS.filter(v => views[v]).map(v => {
      const mat = new THREE.MeshBasicMaterial({ map: tex(views[v].src), transparent: true, alphaTest: .02, depthWrite: false,
        color: new THREE.Color(shade, shade, shade), toneMapped: false });
      const mesh = new THREE.Mesh(viewGeometry(views[v], s.size, v, s.filler), mat);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      return { v, mesh };
    });
    const caster = new THREE.Mesh(casterGeo, casterMat);
    caster.scale.setScalar(s.size * .42);
    caster.position.copy(p);
    caster.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    caster.castShadow = true;
    group.add(caster);
    return { s, p, d, planes };
  });

  const z = new THREE.Vector3(), y = new THREE.Vector3(), x = new THREE.Vector3(), up = new THREE.Vector3(), stemOn = new THREE.Vector3();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  function update(camera) {
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const h of heads) {
      z.copy(camera.position).sub(h.p).normalize();
      const angle = Math.acos(Math.max(-1, Math.min(1, h.d.dot(z)))) / DEG;
      const wTop = h.s.filler ? 0 : clamp01((TOP_MAX + BAND - angle) / (2 * BAND));
      const wSide = h.s.filler ? 1 : clamp01((angle - (Q34_MAX - BAND)) / (2 * BAND));
      const w = { top: wTop, side: wSide, q34: clamp01(1 - wTop - wSide) };
      up.copy(camUp).addScaledVector(z, -camUp.dot(z)).normalize();
      stemOn.copy(h.d).addScaledVector(z, -h.d.dot(z));
      const stemLen = stemOn.length();
      for (const { v, mesh } of h.planes) {
        mesh.visible = w[v] > .01;
        if (!mesh.visible) continue;
        mesh.material.opacity = w[v];
        if (v === 'top' || stemLen < .05) y.copy(up);
        else y.copy(up).lerp(stemOn.normalize(), v === 'side' && !h.s.filler ? SIDE_LEAN : 1).normalize();
        x.crossVectors(y, z).normalize();
        m.makeBasis(x, y.crossVectors(z, x), z);
        const roll = (h.s.rot || 0) * (v === 'top' ? SPIN : JITTER) * DEG;
        q.setFromAxisAngle(z, -roll);
        m.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).setPosition(h.p);
        mesh.matrix.copy(m);
        mesh.matrixWorldNeedsUpdate = true;
      }
    }
  }
  return { group, update, urls };
}
