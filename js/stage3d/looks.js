/* Paper and ribbon materials of the WebGL stage, from a look of js/stage3d/look-keys.js. The grain is drawn in code on a
   small canvas (no texture file, nothing added to a bouquet's download) and is also the bump map. */
import * as THREE from 'three';

const GRAIN_PX = 256;
const PAPER_REPEAT = { kraft: 2, white: 2, felt: 3, graphite: 2 };
const JUTE_REPEAT = [6, 1];          // strands along the ribbon (u), one band across it
const JUTE_BUMP = 1.2;

/* a seeded random: the grain is the same on every load */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function noise(g, lo, hi, r) {
  const img = g.createImageData(GRAIN_PX, GRAIN_PX);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = lo + r() * (hi - lo);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

/* soft large blotches: kraft and felt are never one flat tone */
function blotches(g, n, alpha, r) {
  for (let k = 0; k < n; k++) {
    const x = r() * GRAIN_PX, y = r() * GRAIN_PX, rad = 20 + r() * 50;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, r() < .5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function fibres(g, n, len, style, r) {
  g.strokeStyle = style;
  g.lineWidth = 1;
  for (let k = 0; k < n; k++) {
    const x = r() * GRAIN_PX, y = r() * GRAIN_PX, a = r() * Math.PI, l = len * (.4 + r());
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l / 2 + (r() - .5) * 4, y + Math.sin(a) * l / 2 + (r() - .5) * 4,
      x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}

/* twine: strands along the ribbon's length, a little wavy */
function strands(g, r) {
  for (let y = 0; y < GRAIN_PX; y += 6) {
    g.strokeStyle = `rgba(60,35,10,${.15 + r() * .15})`;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= GRAIN_PX; x += 8) g.lineTo(x, y + Math.sin(x * .2 + y) * 2);
    g.stroke();
  }
}

const GRAINS = {
  kraft: g => { const r = rng(11); noise(g, 215, 250, r); blotches(g, 40, .07, r); fibres(g, 260, 10, 'rgba(70,40,10,.18)', r); fibres(g, 120, 16, 'rgba(255,240,215,.25)', r); },
  white: g => { const r = rng(22); noise(g, 238, 255, r); fibres(g, 90, 12, 'rgba(255,255,255,.5)', r); },
  felt: g => { const r = rng(33); noise(g, 232, 255, r); blotches(g, 40, .03, r); fibres(g, 900, 5, 'rgba(255,255,255,.3)', r); fibres(g, 400, 4, 'rgba(0,0,0,.05)', r); },
  graphite: g => { const r = rng(44); noise(g, 225, 255, r); blotches(g, 30, .05, r); fibres(g, 120, 12, 'rgba(255,255,255,.2)', r); },
  jute: g => { const r = rng(55); noise(g, 170, 235, r); strands(g, r); fibres(g, 300, 7, 'rgba(255,230,190,.25)', r); },
};

function grain(name, [rx, ry]) {
  const c = document.createElement('canvas');
  c.width = c.height = GRAIN_PX;
  GRAINS[name](c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* SPIKE (?spiral=1): the paper's inner side is the bunch's hollow, where no light gets past the blooms: drawn in shade
   (its glow too), so what shows between the heads reads as depth, not a lit white wall */
const SPIKE_ON = () => typeof globalThis.SPIRAL_SPIKE_ROUND !== 'undefined';
/* deep inside it is in shade (a third of its light); the top band by the edge still catches light from over the rim, so the inside fades
   up to RIM_LIGHT there instead of showing a hard black ring (row: the sheet's height share, 0 under the tie, 1 the edge,
   from its uv: js/wrap-geom.js lays v = row × WRAP_GEOM_UV_V) */
const INSIDE_LIGHT = .3, RIM_LIGHT = .85, RIM_BAND = .2;
/* where the inside is lit through: the blooms' base (js/spiral-spike.js spiralSpikeShadeFrom, set by js/stage3d/wrap.js);
   the shade gives way over RIM_BAND under it, so the paper above a small bouquet's blooms is lit, not a dark ring */
export const SHADE_FROM = { value: 1 };
function shadeInside(mat) {
  const f = v => v.toFixed(3), uvV = globalThis.WRAP_GEOM_UV_V || 2.4;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uShadeFrom = SHADE_FROM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRow = uv.y / ${f(uvV)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRow;\nuniform float uShadeFrom;')
      .replace('#include <dithering_fragment>',
        `if (!gl_FrontFacing) gl_FragColor.rgb *= mix(${f(INSIDE_LIGHT)}, ${f(RIM_LIGHT)}, smoothstep(uShadeFrom - ${f(RIM_BAND)}, uShadeFrom, vRow));\n#include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => 'paper-shade-inside';
  return mat;
}

/** @returns {{paperMaterial, ribbonMaterial, dispose}} materials built once per look and kept by one stage: switching
 * back and forth between wraps does not rebuild them, and disposing one stage leaves another's alone */
export function createLooks() {
  const made = new Map();   // `paper:<key>` / `ribbon:<key>` → material
  function once(id, make) {
    if (!made.has(id)) made.set(id, make());
    return made.get(id);
  }

  /** @param {{key, color, tex, roughness, bump, glow, sheen?}} look lookOfWrap's (not null) @returns {THREE.Material} */
  function paperMaterial(look) {
    return once(`paper:${look.key}`, () => {
      const n = PAPER_REPEAT[look.tex] || 2, map = grain(look.tex, [n, n]);
      const opts = { map, bumpMap: map, bumpScale: look.bump, color: look.color, roughness: look.roughness, metalness: 0,
        emissive: look.color, emissiveIntensity: look.glow, side: THREE.DoubleSide };
      const mat = look.sheen
        ? new THREE.MeshPhysicalMaterial({ ...opts, sheen: look.sheen, sheenRoughness: .8, sheenColor: new THREE.Color(look.color).offsetHSL(0, -.1, .12) })
        : new THREE.MeshStandardMaterial(opts);
      /* the sheet paper (js/paper-sheets.js, on with the spiral; ?sheets=0 off): the light lining is not darkened inside: between the rim flowers it read as a hole */
      return SPIKE_ON() && !look.lit ? shadeInside(mat) : mat;
    });
  }

  /** @param {{key, color, matte}} look lookOfRibbon's: satin has a sheen and a soft highlight along it, jute is matte twine */
  function ribbonMaterial(look) {
    return once(`ribbon:${look.key}`, () => {
      if (look.matte) {
        const map = grain('jute', JUTE_REPEAT);
        return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: JUTE_BUMP, color: look.color, roughness: 1, side: THREE.DoubleSide });
      }
      return new THREE.MeshPhysicalMaterial({ color: look.color, roughness: .32, metalness: 0, sheen: 1, sheenRoughness: .3,
        sheenColor: new THREE.Color(look.color).offsetHSL(0, -.05, .25), clearcoat: .35, clearcoatRoughness: .25, side: THREE.DoubleSide });
    });
  }

  function dispose() {
    made.forEach(m => { m.map?.dispose(); m.dispose(); });
    made.clear();
  }

  return { paperMaterial, ribbonMaterial, dispose };
}
