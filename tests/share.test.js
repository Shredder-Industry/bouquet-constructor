const test = require('node:test');
const assert = require('node:assert/strict');
const { encodeBouquet, decodeBouquet } = require('../js/share.js');

const state = {
  wrap: 'kraft', ribbon: 'sage', view: 'side', seed: 3, nextId: 7,
  stems: [{ id: 4, kind: 'rose_red', x: 200.4, y: 180.6, rot: -12, lift: 20, manual: false },
          { id: 6, kind: 'daisy', x: 150, y: 210, rot: 8, manual: true }],
  gifts: { bear_small: 1 },
  card: { on: true, text: 'Мама, ты лучшая! 💐 & #1' },
};

test('bouquet survives a round trip', () => {
  const b = decodeBouquet(encodeBouquet(state));
  assert.equal(b.wrap, 'kraft');
  assert.equal(b.ribbon, 'sage');
  assert.equal(b.seed, 3);
  assert.equal(b.nextId, 3);
  assert.deepEqual(b.stems.map(s => [s.id, s.kind, s.x, s.y, s.rot, s.lift, s.manual]),
    [[1, 'rose_red', 200, 181, -12, 20, false], [2, 'daisy', 150, 210, 8, 0, true]]);
  assert.deepEqual(b.gifts, { bear_small: 1 });
  assert.deepEqual(b.card, { on: true, text: 'Мама, ты лучшая! 💐 & #1' });
});

test('code is URL-safe', () => {
  assert.match(encodeBouquet(state), /^[A-Za-z0-9_-]+$/);
});

test('a 51-stem bouquet fits in 2500 characters', () => {
  const stems = Array.from({ length: 51 }, (_, i) => ({ id: i + 1, kind: 'rose_powder', x: 100 + i, y: 150 + i, rot: -30 + i, manual: true }));
  assert.ok(encodeBouquet({ ...state, stems }).length <= 2500);
});

test('broken, truncated or foreign codes decode to null', () => {
  const good = encodeBouquet(state);
  for (const bad of ['', '!!!', good.slice(0, good.length / 2), btoa('{"v":3,"s":[]}'), btoa('[1,2,3]')]) {
    assert.equal(decodeBouquet(bad), null, bad);
  }
});

/* a link as the app wrote it before version 3 */
const v2Code = obj => Buffer.from(JSON.stringify({ v: 2, w: 'kraft', r: 'sage', e: 3, s: [], g: {}, c: null, ...obj })).toString('base64url');

test('a 3D bouquet round-trips as version 3', () => {
  const s3 = { ...state, stems: [{ id: 4, kind: 'rose_red', az: 123.4, tilt: 41.26, rot: -12, manual: true },
    { id: 9, kind: 'daisy', az: 359.7, tilt: 180, rot: 200, manual: false }, { id: 11, kind: 'rose_red', az: 0, tilt: 0, rot: 0, manual: false }] };
  const code = encodeBouquet(s3);
  assert.equal(JSON.parse(Buffer.from(code, 'base64url').toString()).v, 3);
  const b = decodeBouquet(code);
  assert.deepEqual(b.stems.map(s => [s.id, s.kind, s.az, s.tilt, s.rot, s.manual]),
    [[1, 'rose_red', 123, 41.3, -12, true], [2, 'daisy', 0, 180, -160, false], [3, 'rose_red', 0, 0, 0, false]]);
});

test('a version 2 link still decodes', () => {
  const b = decodeBouquet(v2Code({ s: [['rose_red', 123, 413, -12, 1]] }));
  assert.deepEqual(b.stems.map(s => [s.id, s.kind, s.az, s.tilt, s.rot, s.manual]), [[1, 'rose_red', 123, 41.3, -12, true]]);
});

test('a version 3 link with a broken stem block decodes to null; an unknown kind index is dropped', () => {
  const code = obj => Buffer.from(JSON.stringify({ v: 3, w: 'kraft', r: 'sage', e: 3, k: ['rose_red'], g: {}, c: null, ...obj })).toString('base64url');
  assert.equal(decodeBouquet(code({ s: 'AAA' })), null);
  assert.equal(decodeBouquet(code({ s: 42 })), null);
  assert.equal(decodeBouquet(code({ s: '!!!!!!!' })), null);
  const ok = decodeBouquet(code({ s: Buffer.from([0, 0, 0, 0, 0, 5, 0, 0, 0, 0]).toString('base64url') }));
  assert.deepEqual(ok.stems.map(s => s.kind), ['rose_red']);
});

test('version 1 links still decode', () => {
  const b = decodeBouquet(encodeBouquet(state));
  assert.equal(b.stems[0].x, 200);
  assert.equal(b.stems[0].az, undefined);
});

test('a 201-stem 3D bouquet of many kinds still fits in 2500 characters', () => {
  const kinds = ['rose_powder', 'rose_red', 'peony_white', 'eucalyptus', 'gypsophila'];
  const stems = Array.from({ length: 201 }, (_, i) => ({ id: i + 1, kind: kinds[i % 5], az: i * 7 % 360, tilt: 60.5, rot: -30 + i % 60, manual: true }));
  const code = encodeBouquet({ ...state, stems });
  assert.ok(code.length <= 2500, String(code.length));
  assert.equal(decodeBouquet(code).stems.length, 201);
});

test('card off encodes as no card', () => {
  assert.deepEqual(decodeBouquet(encodeBouquet({ ...state, card: { on: false, text: 'черновик' } })).card, { on: false, text: '' });
});

test('a link carries the layout version', () => {
  const code = encodeBouquet({ ...state, layout: 2 });
  assert.equal(JSON.parse(Buffer.from(code, 'base64url').toString()).l, 2);
  assert.equal(decodeBouquet(code).layout, 2);
});

test('an old v2 link decodes with layout 0', () => {
  assert.equal(decodeBouquet(v2Code({ s: [['rose_red', 123, 413, -12, 1]] })).layout, 0);
});

test('a link keeps where each kind stands', () => {
  const b = decodeBouquet(encodeBouquet({ ...state, place: { rose_red: 'edge', daisy: 'centre' } }));
  assert.deepEqual(b.place, { rose_red: 'edge', daisy: 'centre' });
  assert.deepEqual(decodeBouquet(encodeBouquet(state)).place, {});
});
