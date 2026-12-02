/* Realism trial (spike): the shared 3D wrap — paper sheets fanned round the dome as a florist lays them, bare stems
   below the tie, a satin band and bow. Units: the dome's scene units (a 7 cm rose head = 86), Y up, the binding at 0. */
import * as THREE from 'three';

const TIE_Y = -.85, TIE_R = .085;        // × R: where the ribbon binds the bunch, how thick the bunch is there
const PAPER_BOTTOM = -.93;               // the paper gathers just under the tie
const STEM_BOTTOM = -1.6;                // bare stems below
const FLARE = .75;                       // the cone's profile: < 1 opens fast above the tie, like a real wrap
const HEAD_CLEAR = 1.05;                // the whole head stays inside (variant B draws heads 15% wider than their size)

/* the paper's radius at height y for a cone through the tie and (topY, topR) */
function coneR(y, R, topY, topR) {
  const yt = TIE_Y * R, rt = TIE_R * R;
  if (y <= yt) return rt * (1 + .35 * (yt - y) / (yt - PAPER_BOTTOM * R + 1e-6));
  return rt + (topR - rt) * Math.pow((y - yt) / (topY - yt), FLARE);
}

/* the narrowest top radius at which every head stays inside the cone (the wrap follows the dome, as in the app) */
function fitTopR(stems, R, topY) {
  const yt = TIE_Y * R, rt = TIE_R * R;
  let need = 1.1 * R;
  for (const s of stems) {
    const y = s.head.y;
    if (s.filler || y <= yt || y >= topY) continue;
    const want = Math.hypot(s.head.x, s.head.z) + s.size / 2 * HEAD_CLEAR;
    need = Math.max(need, rt + (want - rt) / Math.pow((y - yt) / (topY - yt), FLARE));
  }
  return need;
}

/* one sheet: a band of the cone round azimuth phi, its top edge waved and curled out, soft folds growing upwards */
function sheetGeometry({ R, phi, span, topY, topR, push, seed, endY = topY }) {
  const NU = 48, NV = 40, pos = [], uv = [], idx = [];
  const rand = k => Math.sin(seed * 12.9898 + k * 78.233) * .5 + .5;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, a = phi + (u - .5) * span;
      const wave = Math.sin(u * Math.PI * (2 + rand(1) * 2) + seed) * .05 * R + Math.sin(u * Math.PI * 7 + seed * 3) * .012 * R;
      const top = (typeof endY === 'function' ? endY(a) : endY) + wave * v;
      const y = PAPER_BOTTOM * R + (top - PAPER_BOTTOM * R) * v;
      const s = Math.max(0, (y - TIE_Y * R) / (topY - TIE_Y * R));
      const curl = Math.pow(Math.max(0, (v - .8) / .2), 2);
      const folds = (Math.sin(u * Math.PI * (3 + rand(2) * 2) + seed * 5) * .03 + Math.sin(u * Math.PI * 11 + seed) * .008) * R * s;
      const edgeIn = -Math.pow(Math.abs(u - .5) * 2, 6) * .03 * R * s;
      const r = coneR(y, R, topY, topR) + push * s + folds + edgeIn + curl * .14 * R;
      pos.push(Math.cos(a) * r, y - curl * .03 * R, Math.sin(a) * r);
      uv.push(u * span * 1.6, v * 2.2);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** @returns {THREE.Group} back and front sheets, sized to the bouquet */
export function makePaper(stems, R, { texture, color }) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: texture, color, roughness: .92, metalness: 0, side: THREE.DoubleSide });
  const backTop = .72 * R, frontEnd = .14 * R;
  const backR = fitTopR(stems, R, backTop) * 1.04;
  /* the edge slopes from high at the back (-Z) to low at the front (+Z, towards the side camera): flowers show in front */
  const sloped = lift => a => frontEnd + lift + (backTop - frontEnd - lift) * Math.pow((1 - Math.sin(a)) / 2, .7);
  const layers = [
    { n: 6, span: 1.45, endY: sloped(.12 * R), push: 0, start: -Math.PI / 2 },                   // round the bunch
    { n: 3, span: 1.3, endY: sloped(0), push: .035 * R, start: Math.PI / 2 - .9 },               // the front skirt, outside
  ];
  layers.forEach((L, li) => {
    for (let k = 0; k < L.n; k++) {
      const phi = L.start + (li ? k * .9 : k * (2 * Math.PI / L.n));
      const mesh = new THREE.Mesh(sheetGeometry({ R, phi, span: L.span, topY: backTop, topR: backR + k * .012 * R, endY: L.endY, push: L.push + k * .01 * R, seed: li * 10 + k + 1 }), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  });
  return group;
}

/** @returns {THREE.Group} stems: the visible part runs from the head through the binding and fans a little below */
export function makeStems(stems, R) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#5f7a43', roughness: .7 });
  const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
  const tie = new THREE.Vector3(0, TIE_Y * R, 0);
  const seg = (a, b, w) => {
    const m = new THREE.Mesh(geo, mat), len = a.distanceTo(b);
    m.scale.set(w, len, w);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true;
    group.add(m);
  };
  stems.forEach((s, i) => {
    const head = new THREE.Vector3(s.head.x, s.head.y, s.head.z).multiplyScalar(.82);
    const at = tie.clone().add(new THREE.Vector3(s.dir.x, 0, s.dir.z).multiplyScalar(.03 * R));
    const foot = new THREE.Vector3(-s.dir.x * .12 * R, STEM_BOTTOM * R - (i % 3) * .03 * R, -s.dir.z * .12 * R);
    seg(head, at, s.filler ? 2.2 : 3.4);
    seg(at, foot, s.filler ? 2.2 : 3.4);
  });
  return group;
}

/* a flat ribbon along points; side(t) gives the direction its width lies in */
function ribbonStrip(points, width, side) {
  const pos = [], idx = [];
  points.forEach((p, i) => {
    const w = side(i / (points.length - 1)).normalize().multiplyScalar(width / 2);
    pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z);
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** @returns {THREE.Group} the band round the tie and a bow at the front (az 90 = towards the side camera, +Z) */
export function makeBow(R, color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: .42, sheen: .8, sheenRoughness: .4, sheenColor: new THREE.Color(color).offsetHSL(0, -.1, .2), side: THREE.DoubleSide });
  const y = TIE_Y * R, r = TIE_R * R * 1.12, W = .1 * R;
  const add = g => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m); };
  const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  // the band
  add(ribbonStrip(curve(48, t => new THREE.Vector3(Math.cos(t * 2 * Math.PI) * r, y, Math.sin(t * 2 * Math.PI) * r)), W, () => new THREE.Vector3(0, 1, 0)));
  const knot = new THREE.Vector3(0, y, r + 4);
  /* two loops: each a flattened ring lying out to the side, its ribbon face towards the viewer (width along Y);
     a tail hangs from the knot, its face forward too, with a little twist */
  [-1, 1].forEach(sx => {
    const L = .4 * R, D = .07 * R;
    add(ribbonStrip(curve(48, t => {
      const a = t * 2 * Math.PI;
      return new THREE.Vector3(sx * (1 - Math.cos(a)) / 2 * L, knot.y + (1 - Math.cos(a)) / 2 * .1 * R, knot.z + Math.sin(a) * D);
    }), W * 1.15, t => new THREE.Vector3(sx * .35 * Math.sin(t * Math.PI), 1, 0)));
    add(ribbonStrip(curve(30, t => new THREE.Vector3(sx * (.03 + t * .14) * R, knot.y - t * .6 * R, knot.z + .02 * R + Math.sin(t * Math.PI) * .04 * R)),
      W, t => new THREE.Vector3(1, sx * .25, Math.sin(t * 2.4) * .5)));
  });
  // the knot: a short wrap of ribbon round the middle
  add(ribbonStrip(curve(24, t => {
    const a = t * 2 * Math.PI;
    return new THREE.Vector3(0, knot.y + Math.sin(a) * .035 * R, knot.z + .01 * R + Math.cos(a) * .025 * R);
  }), W * .8, () => new THREE.Vector3(1, 0, 0)));
  return group;
}

export const WRAP = { TIE_Y, STEM_BOTTOM };
