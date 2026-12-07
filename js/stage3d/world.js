/* The WebGL stage's world: renderer, light, the shadow-catching floor and the quality level's sharpness and shadow size.
   Values from the realism trial (docs/mockups/realism-trial/main.js). QUALITY and WRAP_GEOM are classic-script globals
   (js/quality.js, js/wrap-geom.js). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sunPosition } from './sun.js';
import { BACKGROUND, stageClear } from './clear.js';
import { STUDIO, studioGradient, contactPixels } from './studio.js';

const FLOOR_DROP = 2;          // the floor sits just under the stems' feet (scene units)
const FLOOR_SPAN = 8;          // × R: wide enough for the longest shadow
const SHADOW_SPAN = 1.8;       // × R: the sun's shadow box round the bouquet (before its size is known)
const SHADOW_AIR = .04;        // × the box's width: room round the fitted shadow box
const PAPER_REACH = 1.3;   // × R: the paper's flare reaches past the heads
const SHADOW_FOOT = 1.2;       // × the stems' depth below the binding, when that is the larger

/** @param {HTMLCanvasElement} canvas @param {string} level a QUALITY level
 *  @param {{transparent?: boolean}} [opts] transparent: the page behind the canvas shows through (a shop's backdrop) */
export function createWorld(canvas, level, { transparent = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: transparent });
  /* shadows drawn once per change: the bouquet stands still between updates, only the camera moves (a phone could not
     afford a shadow pass every frame). The stage sets needsUpdate after every change */
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const clear = stageClear(transparent);
  renderer.setClearColor(clear.color, clear.alpha);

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

  /* the studio (js/stage3d/studio.js): a screen-fixed sweep behind the bouquet and a baked contact shadow under it; both
     cost one texture each and no shadow pass */
  const sweep = new THREE.DataTexture(studioGradient(STUDIO.TOP, STUDIO.FLOOR), 1, STUDIO.ROWS);
  sweep.flipY = true;            // row 0 is the top colour: the texture's v = 1 is the screen's top
  sweep.colorSpace = THREE.SRGBColorSpace;
  sweep.magFilter = THREE.LinearFilter;
  sweep.needsUpdate = true;
  /* a transparent stage shows the shop's own backdrop: no sweep over it, only the contact shadow */
  const sweepOn = on => (on && !transparent ? sweep : null);
  scene.background = sweepOn(true);
  const blobTex = new THREE.DataTexture(contactPixels(), STUDIO.CONTACT_PX, STUDIO.CONTACT_PX);
  blobTex.magFilter = THREE.LinearFilter;
  blobTex.needsUpdate = true;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({
    color: STUDIO.CONTACT_COLOR, alphaMap: blobTex, transparent: true, opacity: STUDIO.CONTACT_OPACITY, depthWrite: false,
  }));
  contact.rotation.x = -Math.PI / 2;
  contact.renderOrder = -1;
  scene.add(contact);
  /** @param {boolean} on the studio look; off for «Показать вживую», which sends the bouquet on plain white */
  function setStudio(on) {
    scene.background = sweepOn(on);
    contact.visible = on;
  }

  /* the sun, its shadow box and the floor follow the bouquet's size; footY: where the stems end (js/stage-size.js).
     With the bouquet's top and reach the shadow box is the bouquet's own box seen from the sun (an asymmetric fit):
     a square box big enough for honest long stems blurred the heads' and paper's shadows three times over */
  function fit(R, footY = WRAP_GEOM.STEM_BOTTOM * R, topY = null, reach = null) {
    const at = sunPosition(R);
    sun.position.set(at.x, at.y, at.z);
    if (topY === null || reach === null) {
      const s = Math.max(SHADOW_SPAN * R, -footY * SHADOW_FOOT);   // long stems still cast their shadow
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: R * .5, far: R * 8 - footY * 2 });
    } else {
      Object.assign(sun.shadow.camera, shadowBox(footY - FLOOR_DROP, topY, Math.max(reach, PAPER_REACH * R)));
    }
    sun.shadow.camera.updateProjectionMatrix();
    floor.scale.set(R * FLOOR_SPAN, R * FLOOR_SPAN, 1);
    floor.position.y = footY - FLOOR_DROP;
    const blob = STUDIO.CONTACT_REACH * (reach === null ? PAPER_REACH * R : reach);
    contact.scale.set(blob, blob, 1);
    contact.position.y = floor.position.y + STUDIO.CONTACT_LIFT;
    renderer.shadowMap.needsUpdate = true;
  }

  /* the box round the bouquet (x, z within ±reach, y from the floor to the top) in the sun's view, as three's
     DirectionalLightShadow sees it (from the light, looking at its target at the origin), with a little air */
  function shadowBox(bottom, top, reach) {
    const view = new THREE.Matrix4().lookAt(sun.position, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity), v = new THREE.Vector3();
    for (const x of [-reach, reach]) for (const y of [bottom, top]) for (const z of [-reach, reach]) {
      v.set(x, y, z).applyMatrix4(view);
      lo.min(v); hi.max(v);
    }
    const air = (hi.x - lo.x) * SHADOW_AIR;
    return { left: lo.x - air, right: hi.x + air, bottom: lo.y - air, top: hi.y + air, near: Math.max(.1, -hi.z - air), far: -lo.z + air };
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

  function dispose() {
    scene.environment?.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
    sweep.dispose();
    blobTex.dispose();
    contact.geometry.dispose();
    contact.material.dispose();
    sun.shadow.map?.dispose();
    renderer.dispose();
  }

  setLevel(level);
  return { renderer, scene, fit, setLevel, setStudio, dispose, background: BACKGROUND, clear };
}
