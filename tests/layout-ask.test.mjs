// The stage's layouts asked off the page's thread (js/stage3d/layout-ask.js): asked once, taken once, one at a time,
// and on the page's own thread for the first bouquet, for one needed at once and after the worker fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayoutAsk } from '../js/stage3d/layout-ask.js';

/* a worker whose answers come when the test says: calls[i].answer(layout) / .fail(err) */
function fakeWorker() {
  const calls = [];
  const layoutAsync = stems => new Promise((answer, fail) => calls.push({ stems, answer, fail }));
  return { calls, layoutAsync };
}
const tick = () => new Promise(r => setImmediate(r));
const laidHere = stems => ({ here: true, n: stems.length });

test('the first bouquet and one needed at once are laid out on this thread, nothing is asked', () => {
  const w = fakeWorker(), ask = createLayoutAsk(laidHere, w.layoutAsync, () => {});
  const a = [{ id: 1 }];
  assert.deepEqual(ask.layoutFor(a, true, { first: true }), { here: true, n: 1 });
  assert.deepEqual(ask.layoutFor(a, true, { now: true }), { here: true, n: 1 });
  assert.equal(w.calls.length, 0);
});

test('a changed bouquet is asked for, and its answer is taken once, for the same stems and wrap', async () => {
  const w = fakeWorker();
  let answers = 0;
  const ask = createLayoutAsk(laidHere, w.layoutAsync, () => { answers++; });
  const b = [{ id: 1 }, { id: 2 }];
  assert.equal(ask.layoutFor(b, true), null);
  assert.equal(ask.asking(), true);
  assert.equal(ask.layoutFor(b, true), null, 'asked once while it is on its way');
  assert.equal(w.calls.length, 1);
  w.calls[0].answer({ worker: true });
  await tick();
  assert.equal(answers, 1);
  assert.deepEqual(ask.layoutFor(b, true), { worker: true });
  assert.equal(ask.layoutFor(b, true), null, 'taken once: asked again');
  assert.equal(w.calls.length, 2);
});

test('one at a time: a newer bouquet waits for the answer on its way, which is not taken for it', async () => {
  const w = fakeWorker(), ask = createLayoutAsk(laidHere, w.layoutAsync, () => {});
  const b = [{ id: 1 }], c = [{ id: 1 }, { id: 2 }];
  ask.layoutFor(b, true);
  assert.equal(ask.layoutFor(c, true), null);
  assert.equal(w.calls.length, 1);
  w.calls[0].answer({ for: 'b' });
  await tick();
  assert.equal(ask.layoutFor(c, true), null, "b's answer is not c's: c is asked for");
  assert.equal(w.calls.length, 2);
  assert.equal(w.calls[1].stems, c);
});

test('the paper put on or taken off meanwhile: the answer is not taken', async () => {
  const w = fakeWorker(), ask = createLayoutAsk(laidHere, w.layoutAsync, () => {});
  const b = [{ id: 1 }];
  ask.layoutFor(b, true);
  w.calls[0].answer({ wrapped: true });
  await tick();
  assert.equal(ask.layoutFor(b, false), null);
});

test('laid out here meanwhile (now): the answer that comes later is dropped', async () => {
  const w = fakeWorker();
  let answers = 0;
  const ask = createLayoutAsk(laidHere, w.layoutAsync, () => { answers++; });
  const b = [{ id: 1 }];
  ask.layoutFor(b, true);
  assert.deepEqual(ask.layoutFor(b, true, { now: true }), { here: true, n: 1 });
  w.calls[0].answer({ worker: true });
  await tick();
  assert.equal(answers, 0);
  assert.equal(ask.asking(), false);
});

test('a worker that fails: the stage looks again and lays out on this thread from then on', async () => {
  const w = fakeWorker();
  let answers = 0;
  const ask = createLayoutAsk(laidHere, w.layoutAsync, () => { answers++; });
  const warn = console.warn;
  console.warn = () => {};
  try {
    const b = [{ id: 1 }];
    ask.layoutFor(b, true);
    w.calls[0].fail(new Error('no worker'));
    await tick();
  } finally { console.warn = warn; }
  assert.equal(answers, 1);
  assert.deepEqual(ask.layoutFor([{ id: 1 }, { id: 2 }], true), { here: true, n: 2 });
  assert.equal(w.calls.length, 1);
});

test('no worker at all: every layout on this thread', () => {
  const ask = createLayoutAsk(laidHere, undefined, () => {});
  assert.deepEqual(ask.layoutFor([{ id: 1 }], true), { here: true, n: 1 });
});
