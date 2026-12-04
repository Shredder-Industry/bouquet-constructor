/* Check page for assets/flowers/mesh/<kind>-<level>.glb (tools/build-flower-meshes.mjs): every kind turns next to the photo it was made from.
   Serve the repo root (node tools/dev-server.js) and open /docs/mockups/mesh-check.html. One shared renderer draws every card. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const KINDS = ['rose_red', 'rose_cream', 'rose_powder', 'rose_white', 'rose_spray', 'peony_pink', 'peony_white', 'hydrangea_blue',
  'tulip_yellow', 'tulip_lilac', 'sunflower', 'daisy', 'chrysanthemum', 'lavender', 'eucalyptus', 'gypsophila'];
const BASE = '../../assets/flowers/', VIEW = 240, TURN_PER_S = .6;
/* kinds made from another photo than the 3/4 one: a copy of PHOTO_OF in tools/build-flower-meshes.mjs */
const PHOTO_OF = { lavender: 's55_1', eucalyptus: 's55_2' };
const loader = new GLTFLoader();
let level = 'mid';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(VIEW, VIEW);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 3, 2); scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, .01, 100);

/* centred and scaled to unit size, so every kind fills its card the same */
function normalise(root) {
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  root.position.sub(centre);
  const wrap = new THREE.Group();
  wrap.add(root);
  wrap.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
  return wrap;
}

const cards = KINDS.map(kind => {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `<h3>${kind}</h3><div class="row"><img src="${BASE}fal/${kind}_${PHOTO_OF[kind] || 'q34'}.png" alt="${kind} photo"><canvas width="${VIEW}" height="${VIEW}"></canvas></div><div class="info">loading</div>`;
  document.getElementById('grid').append(el);
  return { kind, el, ctx: el.querySelector('canvas').getContext('2d'), info: el.querySelector('.info'), model: null };
});

async function load(card) {
  card.model = null;
  card.info.textContent = 'loading';
  try {
    const gltf = await loader.loadAsync(`${BASE}mesh/${card.kind}-${level}.glb`);
    let tris = 0;
    gltf.scene.traverse(o => { if (o.isMesh) { o.material.side = THREE.DoubleSide; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    card.model = normalise(gltf.scene);
    card.info.textContent = `${level}: ${Math.round(tris)} triangles`;
  } catch (err) { card.info.textContent = `failed: ${err.message}`; }
}

let visible = new Set();
const seen = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))), { rootMargin: '100px' });
cards.forEach(c => seen.observe(c.el));

function frame(ms) {
  for (const c of cards) {
    if (!c.model || !visible.has(c.el)) continue;
    c.model.rotation.y = ms / 1000 * TURN_PER_S;
    scene.add(c.model);
    camera.position.set(0, .5, 2.6); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    scene.remove(c.model);
    c.ctx.clearRect(0, 0, VIEW, VIEW);
    c.ctx.drawImage(renderer.domElement, 0, 0, VIEW, VIEW);
  }
  requestAnimationFrame(frame);
}

async function setLevel(next) {
  level = next;
  document.querySelectorAll('header button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
  for (const c of cards) await load(c);
}
document.querySelectorAll('header button').forEach(b => b.addEventListener('click', () => setLevel(b.dataset.level)));
setLevel(level);
requestAnimationFrame(frame);
