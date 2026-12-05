/* A touch ray turned into a stem direction on the dome (the WebGL stage drags a bud with its finger: three.js gives the
   ray, the stem must follow it). Origin = the binding, angles as in js/dome.js domeAngles. Pure functions. Classic
   script, see js/order.js: top-level names start with pick. */

const pickAngles = typeof domeAngles === 'function' ? domeAngles : require('./dome.js').domeAngles;

const pickFinite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

/* where the ray meets the sphere AHEAD of its origin (near or far crossing), or null when it misses or the sphere is
   wholly behind. From inside the sphere the near crossing is behind the camera: the other one is taken, a stem must
   never flip to the side the finger is not pointing at */
function pickHit(o, d, radius, far) {
  const b = o.x * d.x + o.y * d.y + o.z * d.z;
  const disc = b * b - (o.x * o.x + o.y * o.y + o.z * o.z - radius * radius);
  if (disc < 0) return null;
  const root = Math.sqrt(disc), t0 = -b - root, t1 = -b + root;
  const [first, second] = far ? [t1, t0] : [t0, t1];
  const t = first >= 0 ? first : second;
  if (t < 0) return null;
  return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
}

/* a missed ray still has a closest-approach point to the centre: its direction is the rim the finger is pointing at
   (angles do not depend on length, so it is not rescaled to the radius). Returning the origin instead would snap the
   stem straight up whenever the finger slips off the bouquet */
function pickRim(o, d) {
  const t = -(o.x * d.x + o.y * d.y + o.z * d.z);
  if (t < 0) return null;   // the ray points away from the sphere: nothing it passes is the bouquet
  return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
}

/* the angles of the stem whose head stands over p (vertical stems, js/dome-pack.js domePackHeads) */
function pickFlat(p, flatR) {
  const r = Math.hypot(p.x, p.z);
  const az = r ? ((Math.atan2(p.z, p.x) * 180 / Math.PI) + 360) % 360 : 0;
  return { az, tilt: Math.asin(Math.min(1, r / flatR)) * 180 / Math.PI };
}

/** @param {{x,y,z}} origin ray start (the binding is 0,0,0) @param {{x,y,z}} dir ray direction, any length
 * @param {number} radius the dragged stem's length @param {boolean} far take the far crossing (a bud on the back side)
 * @param {number} tiltMax degrees the stem may lean at most @param {{az, tilt}} [grab] pickGrab's offset, added to the angles
 * @param {number} [flatR] the packing sphere's radius (js/dome-pack.js domePackSphere): the stems stand vertical over their
 *   places on it, so the point hit gives the stem whose head stands over it (its distance off the axis r: tilt asin(r / flatR))
 * @returns {{az: number, tilt: number}|null} null for a ray with no direction, a non-finite input, or a sphere wholly
 * behind the ray (the drag caller keeps the bud where it was) */
function pickDomeAngles(origin, dir, radius, far, tiltMax, grab, flatR) {
  if (!origin || !dir || !pickFinite(origin) || !pickFinite(dir) || !(radius > 0)) return null;
  const len = Math.hypot(dir.x, dir.y, dir.z);
  if (!(len > 0) || !Number.isFinite(len)) return null;
  const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
  const p = pickHit(origin, d, radius, far) || pickRim(origin, d);
  if (!p || !pickFinite(p) || !Math.hypot(p.x, p.y, p.z)) return null;
  const a = flatR > 0 ? pickFlat(p, flatR) : pickAngles(p);
  if (!grab) return { az: a.az, tilt: Math.min(a.tilt, tiltMax) };
  return { az: (((a.az + grab.az) % 360) + 360) % 360, tilt: Math.max(0, Math.min(a.tilt + grab.tilt, tiltMax)) };
}

/** @param {{az: number, tilt: number}} stem the stem's own angles @returns {{az: number, tilt: number}|null} what to add to
 * the angles the finger points at so the stem stays where it is when picked (a head drawn lifted, a grab off its centre);
 * pass it as pickDomeAngles' last argument. null when the ray gives no angles */
function pickGrab(origin, dir, radius, far, stem, flatR) {
  const a = pickDomeAngles(origin, dir, radius, far, 360, null, flatR);
  if (!a) return null;
  const az = ((stem.az - a.az + 540) % 360) - 180;   // the short way round
  return { az, tilt: stem.tilt - a.tilt };
}

if (typeof module !== 'undefined') module.exports = { pickDomeAngles, pickGrab };
