/* Motion of the WebGL stage's heads (stage 3): where every head is shown at a moment while the bouquet changes. Pure, no
   three.js: the stage asks tweenShown each frame and draws heads and stems there. The character follows the old SVG
   stage (js/motion.js): a springy grow with a little overshoot, a soft glide, a quick leave.
   A pose is {head: {x,y,z}, dir: {x,y,z}, size, scale, twist}; a track {from, to, start, ms, kind: 'grow'|'move'|'leave'}. */

export const TWEEN = { growMs: 650, moveMs: 520, leaveMs: 420, staggerMs: 45, maxTotalMs: 1500 };
const LEAVE_RISE = .3;           // × the head's size: a leaving head floats up this far as it shrinks
const BACK = 1.70158;            // easeOutBack's overshoot, close to the old cubic-bezier(.34,1.56,.64,1)
const SWAY_TURNS = 2.5, SWAY_DAMP = 4;

const clamp01 = t => Math.min(1, Math.max(0, t));

/** @param {number} t 0..1 @returns {number} 0→1 with a little overshoot before it settles */
export function tweenSpring(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t - 1;
  return 1 + (BACK + 1) * u ** 3 + BACK * u ** 2;
}

/** @param {number} t 0..1 @returns {number} 0→1, fast then gentle, no overshoot */
export function tweenEase(t) {
  return 1 - (1 - clamp01(t)) ** 4;
}

const mix = (a, b, k) => a + (b - a) * k;
const mixV = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
function unit(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/**
 * @param {Map<any, object>} shown where every head is shown now (tweenShown, or the last drawn bouquet)
 * @param {Map<any, object>} next where every head of the new bouquet belongs
 * @param {number} now ms
 * @param {{tieY: number, still: any}} opts tieY: the binding's height (a new head grows from there along its stem);
 *   still: the head under the finger, which follows it without a track
 * @returns {Map<any, object>} a track for every head that moves, grows or leaves
 */
export function tweenPlan(shown, next, now, { tieY, still }) {
  const tracks = new Map();
  const grows = [...next.keys()].filter(id => id !== still && !shown.has(id));
  const stagger = grows.length > 1
    ? Math.min(TWEEN.staggerMs, (TWEEN.maxTotalMs - TWEEN.growMs) / (grows.length - 1)) : 0;
  grows.forEach((id, i) => {
    const to = next.get(id);
    tracks.set(id, { kind: 'grow', from: { ...to, head: { x: 0, y: tieY, z: 0 }, scale: 0 }, to, start: now + i * stagger, ms: TWEEN.growMs });
  });
  for (const [id, to] of next) {
    if (id === still || !shown.has(id)) continue;
    tracks.set(id, { kind: 'move', from: shown.get(id), to, start: now, ms: TWEEN.moveMs });
  }
  for (const [id, from] of shown) {
    if (id === still || next.has(id)) continue;
    const to = { ...from, head: { ...from.head, y: from.head.y + from.size * LEAVE_RISE }, scale: 0 };
    tracks.set(id, { kind: 'leave', from, to, start: now, ms: TWEEN.leaveMs });
  }
  return tracks;
}

/** @returns {{pose: object, done: boolean}} the track's pose at `now` */
export function tweenAt(track, now) {
  const t = (now - track.start) / track.ms;
  if (t <= 0) return { pose: track.from, done: false };
  if (t >= 1) return { pose: track.to, done: true };
  const { from, to, kind } = track;
  const k = kind === 'leave' ? t * t : tweenEase(t);         // a leave speeds up as it goes
  const s = kind === 'grow' ? tweenSpring(t) : k;           // a growing bloom swells past its size and settles
  return { pose: { head: mixV(from.head, to.head, k), dir: unit(mixV(from.dir, to.dir, k)), size: mix(from.size, to.size, k),
    scale: mix(from.scale, to.scale, s), twist: to.twist }, done: false };   // the twist is the head's own, constant per id
}

/** @param {{head, dir, size, twist?}} h a laid-out head @returns {object} its pose, as the tracks carry it */
export function tweenPoseOf(h) {
  return { head: h.head, dir: h.dir, size: h.size, scale: 1, twist: h.twist };
}

/** @param {{id, kind, filler}} meta @param {object} pose where it is seen now @param {{x,y,z}} dir its direction (maybe nodded)
 * @returns {object} the head as heads.set takes it: the twist rides along with the pose */
export function tweenDrawn(meta, pose, dir) {
  return { ...meta, head: pose.head, dir, size: pose.size, scale: pose.scale ?? 1, twist: pose.twist };
}

/** @returns {Map<any, object>} every head's pose at `now`; a finished leave is gone */
export function tweenShown(tracks, now) {
  const out = new Map();
  for (const [id, track] of tracks) {
    const { pose, done } = tweenAt(track, now);
    if (!(done && track.kind === 'leave')) out.set(id, pose);
  }
  return out;
}

/** @param {Map<any, object>} base the last laid-out poses @returns {Map<any, object>} what is seen at `now`: the tracks'
 * poses over the layout's. A head with no track (the bud under the finger) is where it was laid out: without that a
 * bud dropped while its neighbours still move would look new and grow again from the tie */
export function tweenSeen(tracks, now, base) {
  const out = new Map(base);
  for (const [id, track] of tracks) {
    const { pose, done } = tweenAt(track, now);
    if (done && track.kind === 'leave') out.delete(id);
    else out.set(id, pose);
  }
  return out;
}

/** @param {number} t 0..1 of the sway's time @param {number} amp radians @returns {number} a dying swing, 0 from t = 1 */
export function tweenSway(t, amp) {
  if (t <= 0 || t >= 1) return 0;
  return amp * Math.exp(-SWAY_DAMP * t) * Math.sin(2 * Math.PI * SWAY_TURNS * t) * (1 - t);
}
