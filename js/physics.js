/* Physics of the 3D bouquet (js/dome.js): heads are balls of their real size that push each other apart in 3D, each held
   on its stem's length and inside the bundle's cone; early on they are drawn towards the bundle's axis so the dome closes
   up like a hand-tied bouquet. Greenery gives way to flowers and tucks in just under their outer ring.
   Position-based, fixed rounds, pairs in a fixed order: the same bouquet always settles the same way (the florist must see
   the customer's layout). Pure functions. Classic script, see js/order.js. */

const PHYS_PEN = .3;             // a head may sink into a neighbour by this share of the smaller one's radius
const PHYS_ROUNDS = 400;
const PHYS_GATHER_ROUNDS = 220, PHYS_GATHER_PULL = .05;
const PHYS_FILLER_SOFT = .6;     // greenery is soft: flowers press this share of the smaller radius further into it
const PHYS_FILLER_RIM = 6;       // degrees greenery leans out past the outermost flower
const PHYS_TILT_MAX = 88;
const PHYS_STILL = .01;          // a round in which nothing moved further than this ends the solve
const PHYS_NEAR_REACH = 1.6;
const PHYS_RAD = Math.PI / 180;

const physTiltOf = (p, len) => Math.acos(Math.max(-1, Math.min(1, p.y / len)));

/* put a point on the sphere of its stem length at the given tilt, keeping its azimuth */
function physPlace(p, len, tilt) {
  const flat = Math.hypot(p.x, p.z);
  const ux = flat ? p.x / flat : 1, uz = flat ? p.z / flat : 0;
  p.x = ux * Math.sin(tilt) * len; p.z = uz * Math.sin(tilt) * len; p.y = Math.cos(tilt) * len;
}

/* back onto the stem's length, then inside the cone */
function physHold(p, len, tiltMax) {
  const d = Math.hypot(p.x, p.y, p.z);
  if (d < 1e-9) { p.x = 0; p.y = len; p.z = 0; return; }
  p.x *= len / d; p.y *= len / d; p.z *= len / d;
  if (physTiltOf(p, len) > tiltMax * PHYS_RAD) physPlace(p, len, tiltMax * PHYS_RAD);
}

/* how far apart two heads must stay; greenery against a flower is soft */
function physMinGap(a, b) {
  const small = Math.min(a.r, b.r);
  return a.r + b.r - 2 * PHYS_PEN * small - (a.filler !== b.filler ? PHYS_FILLER_SOFT * small : 0);
}

/* shares of a push: greenery yields fully to a flower, otherwise free bodies split it evenly, fixed ones never move */
function physShares(a, b) {
  if (a.fixed && b.fixed) return [0, 0];
  if (a.fixed) return [0, 1];
  if (b.fixed) return [1, 0];
  if (a.filler !== b.filler) return a.filler ? [1, 0] : [0, 1];
  return [.5, .5];
}

/**
 * @param {Array<{x: number, y: number, z: number, r: number, len: number, filler?: boolean, fixed?: boolean}>} bodies
 *   head centres relative to the binding
 * @param {{rounds?: number, gather?: boolean, pull?: number, tiltMax?: number}} [opts] pull scales the gather (1 = full);
 *   tiltMax: degrees the flowers may lean (PHYS_TILT_MAX), greenery PHYS_FILLER_RIM further
 * @returns {Array<object>} new bodies with new x, y, z; the input is not changed
 */
function physSolve(bodies, opts = {}) {
  const rounds = opts.rounds || PHYS_ROUNDS, gather = Boolean(opts.gather), pullScale = opts.pull == null ? 1 : opts.pull;
  const tiltMax = opts.tiltMax == null ? PHYS_TILT_MAX : opts.tiltMax;
  const P = bodies.map(b => ({ ...b }));
  const before = P.map(() => ({ x: 0, y: 0, z: 0 }));
  for (let round = 0; round < rounds; round++) {
    P.forEach((p, i) => { before[i].x = p.x; before[i].y = p.y; before[i].z = p.z; });
    const pull = gather && round < PHYS_GATHER_ROUNDS ? PHYS_GATHER_PULL * pullScale * (1 - round / PHYS_GATHER_ROUNDS) : 0;
    if (pull) for (const p of P) if (!p.fixed && !p.filler) { p.x -= p.x * pull; p.z -= p.z * pull; }
    for (let i = 0; i < P.length; i++) {
      for (let j = i + 1; j < P.length; j++) {
        const a = P[i], b = P[j];
        if (a.filler && b.filler) continue;
        /* measured across, not in 3D: heads are columns, so one on a shorter stem cannot hide under a taller one
           (as balls on different stem lengths they stacked, and from above the lower one vanished) */
        const min = physMinGap(a, b);
        let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d >= min) continue;
        if (d < 1e-6) { dx = Math.cos(j); dz = Math.sin(j); d = 1; }
        const push = (min - d) / d, [ga, gb] = physShares(a, b);
        a.x -= dx * push * ga; a.z -= dz * push * ga;
        b.x += dx * push * gb; b.z += dz * push * gb;
      }
    }
    for (const p of P) if (!p.fixed) physHold(p, p.len, tiltMax);
    const flowers = P.filter(p => !p.filler);
    if (flowers.length) {
      const rim = Math.max(...flowers.map(p => physTiltOf(p, p.len)));
      /* greenery leans a little past the cone, but never past the bundle's own 88° */
      const tilt = Math.min(Math.min(PHYS_TILT_MAX, tiltMax + PHYS_FILLER_RIM) * PHYS_RAD, rim + PHYS_FILLER_RIM * PHYS_RAD);
      for (const p of P) if (p.filler && !p.fixed) physPlace(p, p.len, tilt);
    }
    const moved = P.some((p, i) => Math.hypot(p.x - before[i].x, p.y - before[i].y, p.z - before[i].z) > PHYS_STILL);
    if (!moved && !pull) break;
  }
  return P;
}

/** @returns {number[]} indices of bodies whose centres are closer than (r_i + r_j) × reach to body i, i included */
function physNear(bodies, i, reach = PHYS_NEAR_REACH) {
  const h = bodies[i];
  return bodies.map((o, j) => (Math.hypot(o.x - h.x, o.y - h.y, o.z - h.z) < (o.r + h.r) * reach ? j : -1)).filter(j => j >= 0);
}

if (typeof module !== 'undefined') module.exports = { PHYS_PEN, PHYS_ROUNDS, PHYS_TILT_MAX, PHYS_FILLER_RIM, physSolve, physNear, physMinGap };
