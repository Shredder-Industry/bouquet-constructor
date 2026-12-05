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

test('every flower has a stem tail below the tie: cm.tail in (0, 1]', () => {
  for (const [key, f] of Object.entries(LIBRARY.flowers))
    assert.ok(Number.isFinite(f.cm.tail) && f.cm.tail > 0 && f.cm.tail <= 1, `${key}: ${f.cm.tail}`);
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

/* stage 3: wrap and ribbon photos for the 3D bouquet (tools/prep-wraps.mjs writes WRAP_VIEWS and RIBBON_VIEWS) */
const inOpen = v => typeof v === 'number' && v > 0 && v < 1;
const exists = src => fs.existsSync(path.join(__dirname, '..', src));

test('every wrap but "none" has four photo sizes s, m, l, xl, growing in flowers, each with a side and a top view', () => {
  for (const [key, w] of Object.entries(LIBRARY.wraps).filter(([k]) => k !== 'none')) {
    const sizes = w.views && w.views.sizes;
    assert.ok(Array.isArray(sizes), `${key}: views.sizes`);
    assert.deepEqual(sizes.map(s => s.key), ['s', 'm', 'l', 'xl'], key);
    assert.ok(sizes.every((s, i) => !i || s.flowers > sizes[i - 1].flowers), `${key}: flowers grow`);
    for (const s of sizes) for (const view of ['side', 'top']) {
      const v = s[view];
      assert.ok(exists(v.src), `${key} ${s.key} ${view}: ${v.src}`);
      assert.ok(inUnit(v.w) && inUnit(v.h) && Math.max(v.w, v.h) === 1, `${key} ${s.key} ${view}: w/h proportions`);
      assert.ok(v.outline.length >= 12 && v.outline.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1), `${key} ${s.key} ${view}: outline`);
      if (view === 'side') {
        assert.ok([v.open.cx, v.open.cy, v.open.rx, v.open.ry, v.tie.x, v.tie.y].every(inOpen), `${key} ${s.key} side: open/tie`);
      } else assert.ok([v.open.cx, v.open.cy, v.open.r].every(inOpen), `${key} ${s.key} top: open`);
    }
  }
  assert.equal(LIBRARY.wraps.none.views, undefined);
});

test('every ribbon has a bow photo with its knot marked', () => {
  for (const [key, r] of Object.entries(LIBRARY.ribbons)) {
    assert.ok(r.views && exists(r.views.src), `${key}: views.src`);
    assert.ok(inOpen(r.views.knot.x) && inOpen(r.views.knot.y), `${key}: knot`);
    assert.ok(inUnit(r.views.w) && inUnit(r.views.h), `${key}: w/h`);
  }
});

test('one wrap with all its sizes and views weighs at most 1.2 MB', () => {
  for (const [key, w] of Object.entries(LIBRARY.wraps).filter(([k]) => k !== 'none')) {
    const bytes = w.views.sizes.flatMap(s => [s.side.src, s.top.src]).reduce((sum, src) => sum + fs.statSync(path.join(__dirname, '..', src)).size, 0);
    assert.ok(bytes <= 1.2 * 1024 * 1024, `${key}: ${(bytes / 1024).toFixed(0)} KB`);
  }
});
