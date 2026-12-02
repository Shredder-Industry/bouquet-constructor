const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { domeRadius, DOME_CAP } = require('../js/dome.js');
const { camProject, CAM_ELEV } = require('../js/camera.js');
const { WRAP3D_MARGIN, WRAP3D_FLOOR, wrap3dNominalRim, wrap3dRim, wrap3dPick, wrap3dPlace, wrap3dBow } = require('../js/wrap3d.js');

const views = LIBRARY.wraps.kraft.views;
const RAD = Math.PI / 180;
/* a dome of n roses as js/scene3d.js would lay it, heads in model units round the binding */
function roses(n) {
  const R = domeRadius(Array(n).fill(86)), cap = DOME_CAP * RAD;
  return Array.from({ length: n }, (_, i) => {
    const t = Math.acos(1 - (1 - Math.cos(cap)) * (i + .5) / n), a = i * 2.39996;
    return { x: Math.sin(t) * Math.cos(a) * R, y: Math.cos(t) * R, z: Math.sin(t) * Math.sin(a) * R, r: 43 };
  });
}
const openingOf = (place, view) => {
  const v = views.sizes.find(s => place.href === s[view].src)[view];
  return view === 'side' ? { rx: v.open.rx * place.width, ry: v.open.ry * place.height, cx: place.x + v.open.cx * place.width, cy: place.y + v.open.cy * place.height }
    : { r: v.open.r * place.width, cx: place.x + v.open.cx * place.width, cy: place.y + v.open.cy * place.height };
};

test('rim: the outer ring of the cap — centre over the binding, radius past the outermost heads; null without flowers', () => {
  const heads = roses(21), rim = wrap3dRim(heads, 'side'), top = wrap3dRim(heads, 'top');
  const reach = Math.max(...heads.map(h => Math.hypot(h.x, h.z)));
  assert.ok(rim.r > reach && rim.r < reach + 43, `${rim.r} vs ${reach}`);
  assert.equal(top.r, rim.r);
  assert.ok(Math.abs(top.cx - camProject({ x: 0, y: 0, z: 0 }, 'top').x) < 1e-9);
  assert.equal(wrap3dRim([], 'side'), null);
});

test('pick: the size grows with the dome, each step chosen for its flower count', () => {
  assert.deepEqual([9, 21, 35, 51].map(n => wrap3dPick(views, wrap3dRim(roses(n), 'side').r, null)), ['s', 'm', 'l', 'xl']);
  for (const s of views.sizes) assert.equal(wrap3dPick(views, wrap3dNominalRim(s.flowers), null), s.key);
});

test('pick: while dragging the size is kept', () => {
  assert.equal(wrap3dPick(views, wrap3dNominalRim(35), 'm'), 'm');
});

test('place: the drawn opening is rim × WRAP3D_MARGIN wide, centred on the rim, both views', () => {
  const heads = roses(21);
  for (const view of ['side', 'top']) {
    const rim = wrap3dRim(heads, view), p = wrap3dPlace(views, 'm', view, rim), o = openingOf(p, view);
    assert.ok(Math.abs((view === 'side' ? o.rx : o.r) - rim.r * WRAP3D_MARGIN) < 1e-6, view);
    assert.ok(Math.abs(o.cx - rim.cx) < 1e-6 && Math.abs(o.cy - rim.cy) < 1e-6, `${view}: centre`);
    assert.equal(p.sink, 0);
  }
});

test('place: at a size step the opening width is continuous', () => {
  const step = Math.sqrt(wrap3dNominalRim(21) * wrap3dNominalRim(35));
  const rim = r => ({ cx: 200, cy: 300, r });
  const a = wrap3dPlace(views, wrap3dPick(views, step * .999, null), 'side', rim(step * .999));
  const b = wrap3dPlace(views, wrap3dPick(views, step * 1.001, null), 'side', rim(step * 1.001));
  assert.notEqual(a.href, b.href);
  const ra = openingOf(a, 'side').rx, rb = openingOf(b, 'side').rx;
  assert.ok(Math.abs(ra - rb) / ra < .01, `${ra} vs ${rb}`);
});

test('place: a tiny bouquet keeps the paper at least WRAP3D_FLOOR of s and sinks the dome into it', () => {
  // DOME_R_MIN keeps even one rose's rim near s, so the floor is checked on a rim smaller than any real dome
  const rim = { cx: 200, cy: 300, r: 40 }, p = wrap3dPlace(views, 's', 'side', rim), o = openingOf(p, 'side');
  assert.ok(Math.abs(o.rx - wrap3dNominalRim(9) * WRAP3D_FLOOR * WRAP3D_MARGIN) < 1e-6, `${o.rx}`);
  assert.ok(p.sink > 0);
  // the paper rises round the dome: the rim's front stays inside the opening, not below its lower edge
  const rimFront = rim.cy + rim.r * Math.sin(CAM_ELEV * RAD);
  assert.ok(rimFront <= o.cy + o.ry + 1e-6, `${rimFront} vs ${o.cy + o.ry}`);
});

test('place: no flowers (only greenery) → size s at its floor, every number finite', () => {
  for (const view of ['side', 'top']) {
    const p = wrap3dPlace(views, wrap3dPick(views, NaN, null), view, null);
    assert.ok(p.href.includes('_s_'));
    assert.ok([p.x, p.y, p.width, p.height, p.box.x, p.box.y, p.box.width, p.box.height].every(Number.isFinite), view);
    assert.doesNotMatch(JSON.stringify(p), /NaN|null,"y"/);
  }
});

test('place: the lip clip is the paper below the front half of the opening, side view only', () => {
  const rim = wrap3dRim(roses(21), 'side'), p = wrap3dPlace(views, 'm', 'side', rim), o = openingOf(p, 'side');
  assert.match(p.lip, /^M[-\d.]+ [-\d.]+L[-\d.]+ [-\d.]+A[-\d.]+ [-\d.]+ 0 0 0 [-\d.]+ [-\d.]+L/);
  assert.ok(p.lip.includes(`A${o.rx.toFixed(1)} ${o.ry.toFixed(1)} 0 0 0`));
  assert.equal(wrap3dPlace(views, 'm', 'top', wrap3dRim(roses(21), 'top')).lip, null);
});

test('place: outline and box are in scene units around the paper; the tie is on the photo', () => {
  const rim = wrap3dRim(roses(21), 'side'), p = wrap3dPlace(views, 'm', 'side', rim);
  for (const [x, y] of p.outline) assert.ok(x >= p.box.x - 1e-6 && x <= p.box.x + p.box.width + 1e-6 && y >= p.box.y - 1e-6 && y <= p.box.y + p.box.height + 1e-6);
  assert.ok(p.box.width <= p.width + 1e-6 && p.box.height <= p.height + 1e-6);
  assert.ok(p.tie.y > rim.cy && p.tie.x > p.x && p.tie.x < p.x + p.width);
});

test('bow: the knot on the tie, sized with the paper', () => {
  const rim = wrap3dRim(roses(21), 'side'), p = wrap3dPlace(views, 'm', 'side', rim);
  const rb = LIBRARY.ribbons.sage.views, b = wrap3dBow(rb, p);
  assert.equal(b.href, rb.src);
  assert.ok(Math.abs(b.x + rb.knot.x * b.width - p.tie.x) < 1e-6 && Math.abs(b.y + rb.knot.y * b.height - p.tie.y) < 1e-6);
  assert.ok(b.width > 0 && b.width < p.width);
  assert.ok(Math.abs(b.height / b.width - rb.h / rb.w) < 1e-6);
});
