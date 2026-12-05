/* A living bouquet: each head turns its own way (twist), is a little bigger or smaller, sits a little deeper, and leans
   gently WITH its neighbours (a smooth low-frequency field over the dome, the approved docs/mockups/pose-spike.html).
   Pure. Classic script in an IIFE (tests/scripts.test.js); module.exports in Node. */

(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const HEAD_POSE_TILT = 0;      // deg: the strongest lean; 0: every head looks straight up (the user, 2026-12-05)
  const HEAD_POSE_WAVES = 3;     // plane waves of the lean field
  const HEAD_POSE_FREQ = 1.5;    // wave frequency (× π over the unit sphere)
  const HEAD_POSE_FADE = 35;     // deg from the top where the lean reaches full
  const HEAD_POSE_SIZE = .1;     // ± share of the head's size
  const HEAD_POSE_SINK = .04;    // share of the head's size a head may sink inward
  const FIELD_FULL = 1.2;        // |tangent field| that gives the full lean
  const SALT_TWIST = 1, SALT_SINK = 4, SALT_SIZE = 5;

  const mulberry32 = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /* a number in [0, 1) fixed by the head's id and a salt: the same head always turns the same way */
  const rand = (id, salt) => mulberry32((id * 2654435761 + salt * 40503) | 0)();

  const headPoseTwist = id => rand(id, SALT_TWIST) * Math.PI * 2;
  const headPoseScale = id => 1 + (rand(id, SALT_SIZE) * 2 - 1) * HEAD_POSE_SIZE;
  const headPoseSink = id => rand(id, SALT_SINK) * HEAD_POSE_SINK;

  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const len = v => Math.hypot(v.x, v.y, v.z);
  const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
  const scale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
  const unit = v => { const l = len(v); return l > 0 ? scale(v, 1 / l) : { x: 0, y: 1, z: 0 }; };
  const UP = { x: 0, y: 1, z: 0 };

  function wavesOf(seed) {
    const r = mulberry32(seed * 7919 + 17);
    const randUnit = () => { const z = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); return { x: s * Math.cos(t), y: z, z: s * Math.sin(t) }; };
    return Array.from({ length: HEAD_POSE_WAVES }, () => ({ w: randUnit(), e: randUnit(), phase: r() * Math.PI * 2 }));
  }

  const fieldAt = (waves, u) => waves.reduce((f, { w, e, phase }) => add(f, e, Math.sin(HEAD_POSE_FREQ * Math.PI * dot(w, u) + phase)), { x: 0, y: 0, z: 0 });

  /* d0 leaned by the field at u; a lean that would tip the head below its dome direction has its up-down part turned upward */
  function lean(waves, d0, u) {
    const polar = Math.acos(Math.min(1, Math.max(-1, u.y))) * 180 / Math.PI;
    const f = fieldAt(waves, u);
    let t = add(f, d0, -dot(f, d0));
    const strength = Math.min(1, len(t) / FIELD_FULL);
    if (dot(t, t) <= 1e-9) return d0;
    t = unit(t);
    const upT = add(UP, d0, -d0.y);
    if (dot(upT, upT) > 1e-6) { const k = dot(t, unit(upT)); if (k < 0) t = add(t, unit(upT), -2 * k); }
    const a = HEAD_POSE_TILT * Math.PI / 180 * Math.min(1, polar / HEAD_POSE_FADE) * strength;
    return unit(add(scale(d0, Math.cos(a)), t, Math.sin(a)));
  }

  /**
   * @param {{id, kind, head: {x,y,z}, dir: {x,y,z}, size: number, filler: boolean}[]} heads domePackHeads' shape
   * @param {number} seed
   * @returns new heads: every one gets `twist`; flowers also lean and sink inward, greenery keeps head and dir
   */
  function headPoseApply(heads, seed) {
    const waves = wavesOf(seed);
    return heads.map(h => {
      const twist = headPoseTwist(h.id);
      if (h.filler) return { ...h, twist };
      const d0 = unit(h.dir), u = unit(h.head);
      return {
        ...h, twist,
        dir: lean(waves, d0, u),
        head: add(h.head, d0, -h.size * headPoseSink(h.id)),
      };
    });
  }

  Object.assign(root, { HEAD_POSE_TILT, HEAD_POSE_WAVES, HEAD_POSE_FREQ, HEAD_POSE_FADE, HEAD_POSE_SIZE, HEAD_POSE_SINK,
    headPoseTwist, headPoseScale, headPoseSink, headPoseApply });
  if (inNode) module.exports = { HEAD_POSE_TILT, HEAD_POSE_WAVES, HEAD_POSE_FREQ, HEAD_POSE_FADE, HEAD_POSE_SIZE, HEAD_POSE_SINK,
    headPoseTwist, headPoseScale, headPoseSink, headPoseApply };
})(typeof window !== 'undefined' ? window : globalThis);
