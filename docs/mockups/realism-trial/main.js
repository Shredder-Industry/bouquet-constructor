/* Realism trial (spike, throwaway): one bouquet in two ways side by side, one camera for both.
   ?show=both|a|b (measure fps with one alone), ?mesh=trellis|hunyuan (variant B's models). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bouquetLayout } from './layout.js';
import { makePaper, makeStems, makeBow, WRAP } from './wrap.js';
import { makePhotoHeads } from './heads-photo.js';
import { makeMeshHeads } from './heads-mesh.js';

const BASE = '../../';
const params = new URLSearchParams(location.search);
const show = params.get('show') || 'both';
const meshModel = params.get('mesh') === 'hunyuan' ? 'hunyuan' : 'trellis';
const PAPER_COLOR = '#EBC9C7', RIBBON_COLOR = '#8DA58F';   // js/library.js: powder wrap, sage ribbon

const { R, kinds, stems } = bouquetLayout();
const camera = new THREE.PerspectiveCamera(30, 1, R * .05, R * 30);
camera.position.set(0, R * .6, R * 8);
const target = new THREE.Vector3(0, -R * .35, 0);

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
const paperTex = paperGrain();

function makeWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  /* light enough for a phone: 1.5× pixels (2× on a 3× iPhone screen cost frames, not visible sharpness), and shadows
     drawn once — the bouquet stands still, only the camera moves (renderShadows after the heads load) */
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor('#f3eee9');
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight('#fff8f0', '#d9cfc4', .9));
  const sun = new THREE.DirectionalLight('#fff4e6', 2.2);
  sun.position.set(-R * 1.6, R * 3, R * 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -R * 1.8, right: R * 1.8, top: R * 1.8, bottom: -R * 1.8, near: R * .5, far: R * 8 });
  sun.shadow.bias = -.0004;
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R * 8, R * 8), new THREE.ShadowMaterial({ opacity: .16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = WRAP.STEM_BOTTOM * R - 2;
  floor.receiveShadow = true;
  scene.add(floor, makePaper(stems, R, { texture: paperTex, color: PAPER_COLOR }), makeStems(stems, R), makeBow(R, RIBBON_COLOR));
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.minDistance = R * 2;
  controls.maxDistance = R * 9;
  return { renderer, scene, controls, canvas };
}

const worlds = [];
const panes = { a: document.getElementById('pane-a'), b: document.getElementById('pane-b') };
if (show !== 'b') {
  const w = makeWorld(panes.a.querySelector('canvas'));
  const photo = makePhotoHeads(stems, kinds, R, BASE);
  w.scene.add(photo.group);
  w.update = () => photo.update(camera);
  w.urls = photo.urls;
  w.label = panes.a.querySelector('.stat');
  worlds.push(w);
} else panes.a.remove();
if (show !== 'a') {
  const w = makeWorld(panes.b.querySelector('canvas'));
  w.label = panes.b.querySelector('.stat');
  w.urls = [];
  panes.b.querySelector('h2 small').textContent = meshModel;
  makeMeshHeads(stems, BASE, meshModel).then(m => {
    w.scene.add(m.group);
    w.renderer.shadowMap.needsUpdate = true;
    w.urls = m.urls;
    w.triangles = m.triangles;
  }).catch(err => { w.label.textContent = `ошибка: ${err.message}`; });
  worlds.push(w);
} else panes.b.remove();

/* bytes of each variant's head files (the paper is drawn in code, three.js is shared), from the server's Content-Length:
   Safari's resource timing gave 0 for every file */
const sizes = new Map();
function weightOf(urls) {
  for (const u of urls) {
    if (sizes.has(u)) continue;
    sizes.set(u, 0);
    fetch(BASE + u, { method: 'HEAD' })
      .then(r => sizes.set(u, Number(r.headers.get('content-length')) || 0))
      .catch(() => sizes.delete(u));
  }
  return urls.reduce((a, u) => a + (sizes.get(u) || 0), 0);
}

function resize() {
  for (const w of worlds) {
    const { clientWidth: cw, clientHeight: ch } = w.canvas;
    if (w.canvas.width !== Math.round(cw * w.renderer.getPixelRatio())) w.renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
  }
  /* a tall phone pane: step back so the bouquet's width still fits */
  const dist = R * 8 * Math.max(1, 1.05 / camera.aspect);
  camera.position.sub(target).setLength(dist).add(target);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let auto = params.get('spin') !== '0', frames = 0, last = performance.now();
document.getElementById('spin').addEventListener('click', () => { auto = !auto; });
const spinAxis = new THREE.Vector3(0, 1, 0);
function tick(now) {
  if (auto) camera.position.sub(target).applyAxisAngle(spinAxis, .004).add(target);
  for (const w of worlds) {
    w.controls.update();
    if (w.update) w.update();
    w.renderer.render(w.scene, camera);
  }
  frames++;
  if (now - last > 1000) {
    const fps = Math.round(frames * 1000 / (now - last));
    for (const w of worlds) {
      const mb = (weightOf(w.urls) / 1048576).toFixed(1);
      const tri = w.triangles ? ` · ${Math.round(w.triangles / 1000)} тыс. треуг.` : '';
      if (!w.label.textContent.startsWith('ошибка')) w.label.textContent = `${fps} кадр/с · ${mb} МБ${tri}`;
    }
    frames = 0; last = now;
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
