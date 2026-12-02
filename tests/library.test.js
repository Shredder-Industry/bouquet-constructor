const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { LIBRARY } = require('../js/library.js');

const withPhoto = Object.entries(LIBRARY.flowers).filter(([, f]) => f.photo);
const inUnit = v => typeof v === 'number' && v > 0 && v <= 1;

test('library has flowers with photos', () => {
  assert.ok(withPhoto.length > 0);
});

test('each photo has a source and a head anchor inside the image', () => {
  for (const [key, { photo }] of withPhoto) {
    assert.match(photo.src, /^assets\/flowers\/[\w-]+\.png$/, key);
    assert.ok(inUnit(photo.cx) && inUnit(photo.cy) && inUnit(photo.w), `${key}: anchor out of range`);
    assert.ok(photo.size > 0, `${key}: size must be positive`);
  }
});

test('each photo file exists when assets are present', t => {
  const root = path.join(__dirname, '..');
  if (!fs.existsSync(path.join(root, 'assets/flowers'))) return t.skip('assets/flowers not checked out');
  for (const [key, { photo }] of withPhoto) assert.ok(fs.existsSync(path.join(root, photo.src)), `${key}: ${photo.src} missing`);
});

test('every flower has typical sizes in cm', () => {
  for (const [key, f] of Object.entries(LIBRARY.flowers)) {
    assert.ok(f.cm && f.cm.head > 0 && f.cm.height >= 30 && f.cm.height <= 80, key);
  }
});

test('every flower has all three v2 shots, measured and on disk', () => {
  for (const [k, f] of Object.entries(LIBRARY.flowers)) for (const shot of ['side', 'q34', 'top']) {
    const v = f.views && f.views[shot];
    assert.ok(v, `${k}.${shot}`);
    assert.equal(v.src, `assets/flowers/v2/${k}_${shot}.webp`);
    for (const n of ['cx', 'cy', 'w', 'h']) assert.ok(inUnit(v[n]), `${k}.${shot}.${n}`);
    assert.ok(fs.existsSync(path.join(__dirname, '..', v.src)), v.src);
  }
});

test('the v2 sprites stay within the 6 MB budget', () => {
  const dir = path.join(__dirname, '..', 'assets/flowers/v2');
  const total = fs.readdirSync(dir).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
  assert.ok(total <= 6 * 1024 * 1024, `${total} bytes`);
});

test('the flat stage keeps its photos', () => {
  assert.equal(LIBRARY.flowers.rose_red.photo.src, 'assets/flowers/rose_red.png');
});

test('every v2 shot knows how much of its head box the petals cover', () => {
  for (const [k, f] of Object.entries(LIBRARY.flowers)) for (const shot of ['side', 'q34', 'top'])
    assert.ok(inUnit(f.views[shot].fill), `${k}.${shot}.fill`);
});
