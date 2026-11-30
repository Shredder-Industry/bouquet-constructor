/* The two cameras on the 3D bouquet (js/dome.js): from the side, looking down at CAM_ELEV like a product photo, and from
   straight above. Projections are orthographic, so sizes read honestly. z is depth along the camera: larger = nearer.
   Pure functions. Classic script, see js/order.js. */

const CAM_ELEV = 40;                         // degrees the side camera looks down
const CAM_BIND = { x: 200, y: 400 };         // the binding on the side-view canvas (BIND in js/scene.js)
const CAM_TOP = { x: 200, y: 220, scale: 1 };   // the binding seen from above (TOP_CY in js/scene.js); plan at full size, heads keep their real size there
const CAM_RAD = Math.PI / 180;
const CAM_E = CAM_ELEV * CAM_RAD, CAM_COS = Math.cos(CAM_E), CAM_SIN = Math.sin(CAM_E);
/* a bloom's visibility is sampled on its centre and three rings; a nearer bloom covers a little less than its full disc */
const CAM_RINGS = [.35, .7, .92], CAM_RING_POINTS = 24, CAM_COVER = .95;

const camDomeAngles = typeof domeAngles === 'function' ? domeAngles : require('./dome.js').domeAngles;
const camDomeDir = typeof domeDir === 'function' ? domeDir : require('./dome.js').domeDir;
const camTiltMax = typeof DOME_TILT_MAX === 'number' ? DOME_TILT_MAX : require('./dome.js').DOME_TILT_MAX;

/** @param {{x: number, y: number, z: number}} p relative to the binding @param {'side'|'top'} view @returns {{x, y, z}} */
function camProject(p, view) {
  if (view === 'top') return { x: CAM_TOP.x + p.x * CAM_TOP.scale, y: CAM_TOP.y + p.z * CAM_TOP.scale, z: p.y };
  return { x: CAM_BIND.x + p.x, y: CAM_BIND.y - (p.y * CAM_COS - p.z * CAM_SIN), z: p.z * CAM_COS + p.y * CAM_SIN };
}

/** @param {'side'|'top'} view @returns {{x, y, z}} unit vector towards the camera */
function camToward(view) {
  return view === 'top' ? { x: 0, y: 1, z: 0 } : { x: 0, y: CAM_SIN, z: CAM_COS };
}

/** @param {{az: number, tilt: number}} stem @param {'side'|'top'} view @returns {number} > 0: the bloom faces the camera */
function camFacing(stem, view) {
  const d = camDomeDir(stem.az, stem.tilt), c = camToward(view);
  return d.x * c.x + d.y * c.y + d.z * c.z;
}

/* the half of the dome nearer the side camera (the head no further back than the binding); the visibility rule from the
   side applies only there: from a raised camera even a near-upright head at the back "faces" it, yet stands behind the dome */
const CAM_FRONT_SLACK = 1e-9;
/** @param {{az: number, tilt: number}} stem @returns {boolean} */
function camFrontHalf(stem) {
  return camDomeDir(stem.az, stem.tilt).z >= -CAM_FRONT_SLACK;
}

/* an angle past the cone keeps its azimuth and stops at the limit */
function camWithinCone(a) {
  return a.tilt > camTiltMax ? { az: a.az, tilt: camTiltMax } : a;
}

/**
 * The stem direction that puts a head of a stem `len` long under a point of the screen.
 * Side: the camera ray through the point meets the dome shell on its near side, or on its far side when `far` (a bud
 * that stands at the back stays at the back: the near side would pull it through the dome); a ray that misses takes the
 * shell's nearest point. Top: the point is the head's place in plan.
 * @returns {{az: number, tilt: number}} degrees, tilt at most DOME_TILT_MAX
 */
function camScreenToDome(x, y, view, len, far = false) {
  if (view === 'top') {
    let px = (x - CAM_TOP.x) / CAM_TOP.scale, pz = (y - CAM_TOP.y) / CAM_TOP.scale;
    const flat = Math.hypot(px, pz), reach = len * Math.sin(camTiltMax * CAM_RAD);
    if (flat > reach) { px *= reach / flat; pz *= reach / flat; }
    const py = Math.sqrt(Math.max(0, len * len - px * px - pz * pz));
    return camWithinCone(camDomeAngles({ x: px, y: py, z: pz }));
  }
  // screen right = X axis, screen up = (0, cos e, −sin e), towards the camera = (0, sin e, cos e)
  let across = x - CAM_BIND.x, up = CAM_BIND.y - y;
  const flat = Math.hypot(across, up);
  if (flat > len) { across *= len / flat; up *= len / flat; }
  const depth = Math.sqrt(Math.max(0, len * len - across * across - up * up)) * (far ? -1 : 1);
  const p = { x: across, y: up * CAM_COS + depth * CAM_SIN, z: -up * CAM_SIN + depth * CAM_COS };
  return camWithinCone(camDomeAngles(p));
}

/**
 * Share of each head not covered by heads nearer the camera, in screen coordinates.
 * @param {Array<{x: number, y: number, z: number, r: number, aspect?: number}>} heads aspect: height for width, default 1
 * @returns {number[]} 0..1, rounded to 0.01
 */
function camVisibleShares(heads) {
  const aspectOf = h => (h.aspect > 0 ? h.aspect : 1);
  return heads.map((h, i) => {
    const nearer = heads.filter((o, j) => j !== i && o.z > h.z);
    const points = [{ x: h.x, y: h.y }];
    for (const f of CAM_RINGS) for (let a = 0; a < CAM_RING_POINTS; a++) {
      const t = a * 2 * Math.PI / CAM_RING_POINTS;
      points.push({ x: h.x + Math.cos(t) * h.r * f, y: h.y + Math.sin(t) * h.r * f * aspectOf(h) });
    }
    const seen = points.filter(p => !nearer.some(o => Math.hypot(p.x - o.x, (p.y - o.y) / aspectOf(o)) < o.r * CAM_COVER)).length;
    return Math.round(seen / points.length * 100) / 100;
  });
}

if (typeof module !== 'undefined') module.exports = { CAM_ELEV, CAM_BIND, CAM_TOP, camProject, camToward, camFacing, camFrontHalf, camScreenToDome, camVisibleShares };
