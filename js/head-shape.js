/* A flower head's outline on the stage: js/head-shapes-data.js (HEAD_SHAPES, from the real models, tools/build-head-shapes.mjs)
   placed the way js/stage3d/heads.js places the model: turned from +Y along the stem, scaled to the head's size, set on the head.
   Pure. Classic script in an IIFE (tests/scripts.test.js); module.exports in Node. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  /* read when used: index.html loads stage-size.js after this file */
  const widen = filler => {
    const g = typeof STAGE_SIZE_WIDEN !== 'undefined' ? { STAGE_SIZE_WIDEN, STAGE_SIZE_FILLER_WIDEN } : require('./stage-size.js');
    return filler ? g.STAGE_SIZE_FILLER_WIDEN : g.STAGE_SIZE_WIDEN;
  };

  /* the quaternion turning +Y to the unit vector d: THREE.Quaternion.setFromUnitVectors(UP, d) */
  function turnFromUp(d) {
    const len = Math.hypot(d.x, d.y, d.z) || 1, x = d.x / len, y = d.y / len, z = d.z / len;
    const r = y + 1;
    if (r < 1e-6) return { x: -1, y: 0, z: 0, w: 0 };   // straight down: half a turn about X
    const n = Math.hypot(z, x, r);                       // (UP × d, 1 + UP·d) = (z, 0, -x, r), normalised
    return { x: z / n, y: 0, z: -x / n, w: r / n };
  }

  const rotate = (q, v) => {
    const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]);
    return [
      v[0] + q.w * tx + q.y * tz - q.z * ty,
      v[1] + q.w * ty + q.z * tx - q.x * tz,
      v[2] + q.w * tz + q.x * ty - q.y * tx,
    ];
  };

  /**
   * @param {{head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean, twist?: number}} head layout3d's head (no `rot`); twist in radians
   * @param {{width: number, points: number[]}} shape HEAD_SHAPES[kind]
   * @returns {{x: number, y: number, z: number}[]} the outline in scene units
   */
  function headShapePoints(head, shape) {
    const { at } = headShapePlacer(head, shape), out = [], p = [0, 0, 0];
    for (let i = 0; i < shape.points.length; i += 3) {
      at(shape.points[i], shape.points[i + 1], shape.points[i + 2], p, 0);
      out.push({ x: p[0], y: p[1], z: p[2] });
    }
    return out;
  }

  /**
   * The turn, scale and twist headShapePoints gives a head, worked out once — the same arithmetic as headShapePoints, so
   * the same numbers, with no object per point (js/spiral-spike.js unCut places only the points it looks at):
   * at(x, y, z, out, o) writes the model point (x, y, z) where it is drawn to out[o], out[o + 1], out[o + 2];
   * points(indices, out) does so for the shape's points by index, point i at out[3 i]
   * @param {{head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean, twist?: number}} head
   * @param {{width: number, points: number[]}} shape HEAD_SHAPES[kind]
   * @returns {{scale: number, at: Function, points: (indices: ArrayLike<number>, out: ArrayLike<number>) => void}} scale: model → scene units
   */
  function headShapePlacer(head, shape) {
    const q = turnFromUp(head.dir), k = head.size / shape.width * widen(head.filler);
    const c = Math.cos(head.twist || 0), s = Math.sin(head.twist || 0);   // axisAngle(Y, twist): x' = x c + z s, z' = −x s + z c
    const hx = head.head.x, hy = head.head.y, hz = head.head.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w, P = shape.points;
    const at = (px, py, pz, out, o) => {
      const x = px * k, z = pz * k, v0 = x * c + z * s, v1 = py * k, v2 = -x * s + z * c;
      /* rotate(q, [v0, v1, v2]) written out, term for term */
      const tx = 2 * (qy * v2 - qz * v1), ty = 2 * (qz * v0 - qx * v2), tz = 2 * (qx * v1 - qy * v0);
      out[o] = hx + (v0 + qw * tx + qy * tz - qz * ty);
      out[o + 1] = hy + (v1 + qw * ty + qz * tx - qx * tz);
      out[o + 2] = hz + (v2 + qw * tz + qx * ty - qy * tx);
    };
    const points = (indices, out) => {
      for (let n = 0; n < indices.length; n++) {
        const o = indices[n] * 3;
        at(P[o], P[o + 1], P[o + 2], out, o);
      }
    };
    return { scale: k, at, points };
  }

  root.headShapePoints = headShapePoints;
  root.headShapePlacer = headShapePlacer;
  if (inNode) module.exports = { headShapePoints, headShapePlacer };
})(typeof window !== 'undefined' ? window : globalThis);
