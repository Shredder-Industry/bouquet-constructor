import test from 'node:test';
import assert from 'node:assert/strict';
import { TWEEN, tweenSpring, tweenPlan, tweenAt, tweenShown, tweenSway, tweenPoseOf, tweenDrawn } from '../js/stage3d/tween.js';

const pose = (x, y, z) => ({ head: { x, y, z }, dir: { x: 0, y: 1, z: 0 }, size: 80, scale: 1 });
const opts = { tieY: -80, still: null };

test('a new head grows from the tie', () => {
  const plan = tweenPlan(new Map(), new Map([[1, pose(0, 200, 0)]]), 0, opts);
  assert.equal(plan.get(1).kind, 'grow');
  assert.deepEqual(tweenAt(plan.get(1), 0).pose.head, { x: 0, y: -80, z: 0 });
  assert.equal(tweenAt(plan.get(1), 0).pose.scale, 0);
  const end = tweenAt(plan.get(1), 10000);
  assert.equal(end.done, true);
  assert.deepEqual(end.pose, pose(0, 200, 0));
});

test('a removed head leaves upwards and shrinks to nothing', () => {
  const plan = tweenPlan(new Map([[1, pose(0, 200, 0)]]), new Map(), 0, opts);
  const t = plan.get(1);
  assert.equal(t.kind, 'leave');
  const end = tweenAt(t, 10000);
  assert.equal(end.done, true);
  assert.equal(end.pose.scale, 0);
  assert.ok(end.pose.head.y > 200);
});

test('a head that stays glides from where it was', () => {
  const plan = tweenPlan(new Map([[1, pose(0, 200, 0)]]), new Map([[1, pose(50, 200, 0)]]), 0, opts);
  assert.equal(plan.get(1).kind, 'move');
  assert.deepEqual(tweenAt(plan.get(1), 0).pose.head, { x: 0, y: 200, z: 0 });
});

test('an interrupted grow restarts from where it is seen, not from the tie', () => {
  const a = tweenPlan(new Map(), new Map([[1, pose(0, 200, 0)]]), 0, opts);
  const seen = tweenShown(a, 300);
  const b = tweenPlan(seen, new Map([[1, pose(10, 200, 0)]]), 300, opts);
  assert.deepEqual(tweenAt(b.get(1), 300).pose, seen.get(1));
});

test('the dragged head has no track', () => {
  const plan = tweenPlan(new Map([[1, pose(0, 200, 0)]]), new Map([[1, pose(40, 200, 0)]]), 0, { ...opts, still: 1 });
  assert.equal(plan.has(1), false);
});

test('51 new heads all finish within 1.5 s', () => {
  const next = new Map(Array.from({ length: 51 }, (_, i) => [i + 1, pose(i, 200, 0)]));
  const plan = tweenPlan(new Map(), next, 1000, opts);
  const last = Math.max(...[...plan.values()].map(t => t.start + t.ms));
  assert.ok(last - 1000 <= TWEEN.maxTotalMs, `${last - 1000}`);
  assert.ok(plan.get(51).start > plan.get(1).start, 'they grow one after another');
});

test('the spring overshoots and settles at 1', () => {
  assert.equal(tweenSpring(0), 0);
  assert.equal(tweenSpring(1), 1);
  assert.ok([.5, .6, .7, .8].some(t => tweenSpring(t) > 1));
});

test('the sway dies out', () => {
  assert.equal(tweenSway(1, .1), 0);
  assert.ok(Math.abs(tweenSway(.1, .1)) > 0);
});

test('the last head leaving: one leave track, nothing else', () => {
  const plan = tweenPlan(new Map([[7, pose(0, 200, 0)]]), new Map(), 0, opts);
  assert.deepEqual([...plan.keys()], [7]);
  assert.equal(plan.get(7).kind, 'leave');
});

import { tweenSeen } from '../js/stage3d/tween.js';
test('a head without a track (the dropped bud) is seen where it was laid out, not as a new one', () => {
  const tracks = tweenPlan(new Map([[1, pose(0, 200, 0)], [2, pose(50, 200, 0)]]),
    new Map([[1, pose(0, 200, 0)], [2, pose(60, 200, 0)]]), 0, { tieY: -80, still: 1 });
  const seen = tweenSeen(tracks, 100, new Map([[1, pose(5, 200, 0)], [2, pose(60, 200, 0)]]));
  assert.deepEqual(seen.get(1), pose(5, 200, 0));
  const drop = tweenPlan(seen, new Map([[1, pose(5, 200, 0)], [2, pose(60, 200, 0)]]), 100, { tieY: -80, still: null });
  assert.equal(drop.get(1).kind, 'move');
});

test('a head keeps its twist through a move, a grow and a leave, and into the drawn head', () => {
  const twisted = { ...pose(0, 200, 0), twist: .7 };
  const moved = { ...pose(50, 220, 0), twist: .7 };
  const plan = tweenPlan(new Map([[1, twisted], [3, twisted]]), new Map([[1, moved], [2, moved]]), 0, opts);
  for (const id of [1, 2, 3]) {
    for (const t of [0, 100, 200, 10000]) assert.equal(tweenAt(plan.get(id), t).pose.twist, .7, `head ${id} at ${t}`);
  }
  const meta = { id: 1, kind: 'rose_red', filler: false };
  const drawn = tweenDrawn(meta, tweenAt(plan.get(1), 200).pose, { x: 0, y: 1, z: 0 });
  assert.equal(drawn.twist, .7);
  assert.equal(tweenPoseOf({ ...moved, twist: .3 }).twist, .3);
});
