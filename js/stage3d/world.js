/* The WebGL stage's world: renderer, light, the shadow-catching floor and the quality level's sharpness and shadow size.
   Values from the realism trial (docs/mockups/realism-trial/main.js). QUALITY and WRAP_GEOM are classic-script globals
   (js/quality.js, js/wrap-geom.js). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const BACKGROUND = '#f3eee9';
const FLOOR_DROP = 2;          // the floor sits just under the stems' feet (scene units)
const FLOOR_SPAN = 8;          // × R: wide enough for the longest shadow
const SHADOW_SPAN = 1.8;       // × R: the sun's shadow box round the bouquet

/** @param {HTMLCanvasElement} canvas @param {string} level a QUALITY level */
export function createWorld(canvas, level) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  /* shadows drawn once per change: the bouquet stands still between updates, only the camera moves (a phone could not
     afford a shadow pass every frame). The stage sets needsUpdate after every change */
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(BACKGROUND);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  pmrem.dispose();
  scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight('#fff8f0', '#d9cfc4', .9));

  const sun = new THREE.DirectionalLight('#fff4e6', 2.2);
  sun.castShadow = true;
  sun.shadow.bias = -.0004;
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: .16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  /* the sun, its shadow box and the floor follow the bouquet's size */
  function fit(R) {
    sun.position.set(-R * 1.6, R * 3, R * 2.2);
    const s = SHADOW_SPAN * R;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: R * .5, far: R * 8 });
    sun.shadow.camera.updateProjectionMatrix();
    floor.scale.set(R * FLOOR_SPAN, R * FLOOR_SPAN, 1);
    floor.position.y = WRAP_GEOM.STEM_BOTTOM * R - FLOOR_DROP;
    renderer.shadowMap.needsUpdate = true;
  }

  /* sharpness and shadow detail of a quality level; a new shadow size needs a fresh shadow map */
  function setLevel(next) {
    const q = QUALITY[next];
    renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio));
    if (sun.shadow.mapSize.x !== q.shadowMap) {
      sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    renderer.shadowMap.needsUpdate = true;
  }

  setLevel(level);
  return { renderer, scene, fit, setLevel, background: BACKGROUND };
}
