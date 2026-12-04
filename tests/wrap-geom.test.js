const test = require('node:test');
const assert = require('node:assert/strict');
const { LIBRARY } = require('../js/library.js');
const { SHOP } = require('../js/shop.js');
const { applyShop } = require('../js/catalog.js');
const { createScene3d } = require('../js/scene3d.js');
const { wrapGeomPaper, wrapGeomStems, wrapGeomBow, wrapGeomPaperRadius, WRAP_GEOM, wrapGeomSquareSheet, wrapGeomCone, wrapGeomConeR,
  WRAP_GEOM_SQ_NU: NU, WRAP_GEOM_SQ_NV: NV } = require('../js/wrap-geom.js');

const catalog = applyShop(LIBRARY, SHOP);
const scene = createScene3d({ ...catalog, library: LIBRARY }, { tiltMax: 68 });
const kinds = Object.keys(catalog.kinds);
const stems = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: (i * 7) % 30, manual: false }));
const { R, heads } = scene.layout3d(scene.arrange(stems, 3));
const paper = wrapGeomPaper(heads, R);
/* the highest paper vertex among those `keep(x, z)` accepts */
const maxY = (parts, keep) => Math.max(...parts.flatMap(p => {
  const ys = [];
  for (let i = 0; i < p.positions.length; i += 3) if (keep(p.positions[i], p.positions[i + 2])) ys.push(p.positions[i + 1]);
  return ys;
}));

test('every flower head is inside the paper cone', () => {
  const radiusAt = wrapGeomPaperRadius(heads, R);
  const inside = heads.filter(h => !h.filler && h.head.y > WRAP_GEOM.TIE_Y * R && h.head.y < radiusAt.topY);
  assert.ok(inside.length > 5, 'the bouquet has heads below the paper edge');
  for (const h of inside)
    assert.ok(radiusAt(h.head.y) >= Math.hypot(h.head.x, h.head.z) + h.size / 2, `${h.kind} #${h.id} sticks out of the paper`);
});

/* the real sheets, not the idealised cone: folds move a vertex in or out by up to .038 R, so the outermost vertex near a
   head's height and azimuth must reach its outer edge within that */
test('the paper sheets themselves enclose every flower head', () => {
  const FOLDS = .04 * R, NEAR_Y = .06 * R, NEAR_AZ = .15, EDGE_CLEAR = .1 * R;
  const azOf = (x, z) => Math.atan2(z, x);
  const dAz = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  let checked = 0;
  for (const h of heads.filter(f => !f.filler && f.head.y > WRAP_GEOM.TIE_Y * R)) {
    const az = azOf(h.head.x, h.head.z);
    let edge = -Infinity, outer = 0;
    for (const p of paper) for (let i = 0; i < p.positions.length; i += 3) {
      const x = p.positions[i], y = p.positions[i + 1], z = p.positions[i + 2];
      if (dAz(azOf(x, z), az) >= NEAR_AZ) continue;
      edge = Math.max(edge, y);
      if (Math.abs(y - h.head.y) < NEAR_Y) outer = Math.max(outer, Math.hypot(x, z));
    }
    /* a head above the paper's edge there (the front is cut low so flowers show) is not wrapped: nothing to enclose it */
    if (h.head.y > edge - EDGE_CLEAR) continue;
    checked++;
    assert.ok(outer >= Math.hypot(h.head.x, h.head.z) + h.size / 2 - FOLDS, `${h.kind} #${h.id}: paper ${outer}`);
  }
  /* the square sheets sit lower than the old cone band: most heads stand above the edge, as in the approved spike (A3) */
  assert.ok(checked >= 1, 'some heads stand inside the paper');
});

test('the edge is high at the back and low at the front', () => {
  /* the edge slopes smoothly round the cone, so just past the sides (z = 0) back and front are close: compare along the
     view axis, the strip within .1 R of x = 0 */
  const onAxis = x => Math.abs(x) < .1 * R;
  assert.ok(maxY(paper, (x, z) => onAxis(x) && z < 0) - maxY(paper, (x, z) => onAxis(x) && z > 0) >= .4 * R);
});

test('paper, stems and bow have no NaN and valid indices', () => {
  const stemParts = wrapGeomStems(heads, R);
  const bow = wrapGeomBow(R);
  assert.equal(stemParts.length, heads.length * 2);
  assert.equal(bow.length, 6);
  for (const part of [...paper, ...bow]) {
    assert.ok(part.positions.every(Number.isFinite));
    assert.ok(part.indices.length > 0 && part.indices.length % 3 === 0);
    assert.ok(part.indices.every(i => i < part.positions.length / 3));
  }
  for (const p of paper) assert.equal(p.uvs.length / 2, p.positions.length / 3);
  for (const s of stemParts) {
    assert.ok([...Object.values(s.from), ...Object.values(s.to), s.width].every(Number.isFinite));
  }
});

test('stems meet at the tie', () => {
  const parts = wrapGeomStems(heads, R);
  for (let i = 0; i < parts.length; i += 2)
    assert.ok(Math.abs(parts[i].to.y - WRAP_GEOM.TIE_Y * R) <= 1, `stem ${i / 2}`);
  heads.forEach((h, i) => {
    const [up, down] = parts.slice(i * 2, i * 2 + 2);
    assert.deepEqual(up.from, { x: h.head.x * .82, y: h.head.y * .82, z: h.head.z * .82 }, `stem ${i} starts at its head`);
    assert.ok(down.to.y <= WRAP_GEOM.STEM_BOTTOM * R, `stem ${i} ends below the paper`);
  });
});

test('every bow part carries uvs: u runs along the ribbon 0→1, v is 0/1 across it', () => {
  wrapGeomBow(120).forEach(part => {
    const n = part.positions.length / 3;
    assert.equal(part.uvs.length, n * 2);
    assert.equal(part.uvs[0], 0);
    assert.equal(part.uvs[1], 0);
    assert.equal(part.uvs[3], 1);                    // the pair's second vertex
    assert.equal(part.uvs[(n - 2) * 2], 1);          // the last pair is at u = 1
    for (let k = 2; k < n; k += 2) assert.ok(part.uvs[k * 2] >= part.uvs[(k - 2) * 2]);
  });
});

test('the stems end at the foot asked for', () => {
  const segs = wrapGeomStems(heads, R, -300);
  segs.filter((_, i) => i % 2).forEach(s => assert.ok(Math.abs(s.to.y + 300) <= .1 * R, `${s.to.y}`));
});

test('a long tail fans out with its length, and the stems fill the tie', () => {
  const tie = WRAP_GEOM.TIE_Y * R, footY = tie - 3 * R;
  const segs = wrapGeomStems(heads, R, footY);
  const spread = pts => Math.max(...pts.map(p => Math.hypot(p.x, p.z)));
  assert.ok(spread(segs.filter((_, i) => i % 2).map(s => s.to)) >= .12 * (tie - footY), 'the feet fan with the tail');
  assert.ok(spread(segs.filter((_, i) => i % 2).map(s => s.from)) >= .05 * R, 'the bunch at the tie is not one strand');
});

/* ---------- one square sheet (A3: docs/superpowers/specs/2026-12-04-bouquet-webgl-paper-sheets-design.md) ---------- */
const cone = wrapGeomCone(heads, R);
const sheet = wrapGeomSquareSheet({ R, phi: -Math.PI / 2, span: 2.3, side: 1.25, topY: cone.topY, topR: cone.topR,
  cornerY: cone.topY, push: 0, pleats: 8, seed: 1 });
const vert = (i, j) => { const k = 3 * (j * (NU + 1) + i); return { x: sheet.positions[k], y: sheet.positions[k + 1], z: sheet.positions[k + 2] }; };
const rowSpread = j => {
  const rs = Array.from({ length: NU + 1 }, (_, i) => { const v = vert(i, j); return Math.hypot(v.x, v.z); });
  return Math.max(...rs) - Math.min(...rs);
};

test('a square sheet pleats deeper at the tie than near its top', () => {
  assert.ok(rowSpread(Math.round(NV * .15)) > rowSpread(Math.round(NV * .85)));
});

test('a square sheet has a top corner above its side edges', () => {
  const top = vert(NU / 2, NV).y;
  assert.ok(top >= vert(0, NV).y + .1 * R);
  assert.ok(top >= vert(NU, NV).y + .1 * R);
});

test('a square sheet never dips inside the cone', () => {
  for (let k = 0; k < sheet.positions.length; k += 3) {
    const x = sheet.positions[k], y = sheet.positions[k + 1], z = sheet.positions[k + 2];
    assert.ok(Math.hypot(x, z) >= wrapGeomConeR(Math.min(y, cone.topY), R, cone.topY, cone.topR) - .01 * R, `vertex ${k / 3} inside`);
  }
});

test('a square sheet is a valid grid', () => {
  assert.equal(sheet.positions.length / 3, (NU + 1) * (NV + 1));
  assert.ok(sheet.positions.every(Number.isFinite));
  assert.ok(sheet.indices.every(i => i < sheet.positions.length / 3));
  assert.equal(sheet.uvs.length / 2, sheet.positions.length / 3);
});

/* ---------- the bouquet's paper: eight square sheets ---------- */
const azOf = (x, z) => Math.atan2(z, x);
const BACK = 5;

test('the paper is eight square sheets, the front three outside the back five', () => {
  assert.equal(paper.length, 8);
  const BIN = .2, nb = Math.ceil(2 * Math.PI / BIN);
  /* mean radius of the upper half of each layer, per azimuth bin */
  const meanR = parts => {
    const sum = new Array(nb).fill(0), n = new Array(nb).fill(0);
    for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) {
      const x = p.positions[i], y = p.positions[i + 1], z = p.positions[i + 2];
      if (y < WRAP_GEOM.TIE_Y * R / 2) continue;
      const b = Math.floor((azOf(x, z) + Math.PI) / BIN) % nb;
      sum[b] += Math.hypot(x, z); n[b]++;
    }
    return sum.map((s, b) => (n[b] ? s / n[b] : null));
  };
  const back = meanR(paper.slice(0, BACK)), front = meanR(paper.slice(BACK));
  /* the front sector, where the front sheets lie whole (their own side edges fade into the back ones) */
  const inFront = k => Math.abs(-Math.PI + (k + .5) * BIN - Math.PI / 2) <= .8;
  const both = back.map((b, k) => (inFront(k) && b !== null && front[k] !== null ? [b, front[k]] : null)).filter(Boolean);
  assert.ok(both.length > 3, 'the layers share azimuths');
  assert.ok(both.filter(([b, f]) => f > b).length >= both.length * 2 / 3);
});

test('the paper stays under 60k triangles', () => {
  assert.ok(paper.reduce((n, p) => n + p.indices.length / 3, 0) <= 60000);
});

test('no deep gap between front sheets', () => {
  const NB = 48, edge = new Array(NB).fill(-Infinity);
  for (const p of paper) for (let i = 0; i < p.positions.length; i += 3) {
    const x = p.positions[i], y = p.positions[i + 1], z = p.positions[i + 2];
    if (z <= 0) continue;
    const b = Math.min(NB - 1, Math.floor(azOf(x, z) / Math.PI * NB));
    edge[b] = Math.max(edge[b], y);
  }
  const maxOf = (from, to) => Math.max(...edge.slice(Math.max(0, from), Math.max(0, to)));
  for (let k = 0; k < NB; k++) {
    if (edge[k] === -Infinity) continue;
    const left = maxOf(k - 6, k), right = maxOf(k + 1, k + 7);
    if (left === -Infinity || right === -Infinity) continue;
    assert.ok(edge[k] >= Math.min(left, right) - .15 * R, `gap at bin ${k}: ${edge[k]} vs ${Math.min(left, right)}`);
  }
});

test('paper builds for 1 and 51 stems and for greenery only', () => {
  const bouquets = [
    [{ id: 1, kind: 'rose_red', rot: 0, manual: false }],
    Array.from({ length: 51 }, (_, i) => ({ id: i + 1, kind: kinds[i % kinds.length], rot: 0, manual: false })),
    Array.from({ length: 5 }, (_, i) => ({ id: i + 1, kind: 'eucalyptus', rot: 0, manual: false })),
  ];
  for (const b of bouquets) {
    const l = scene.layout3d(scene.arrange(b, 3));
    const parts = wrapGeomPaper(l.heads, l.R);
    assert.equal(parts.length, 8);
    assert.ok(parts.every(p => p.positions.every(Number.isFinite)));
  }
});

/* review of A3: the low front sheets showed more bare stem than the old paper (its front edge never fell under .24 R) */
test('the front edge stays as high as the old paper, so stems do not show over it', () => {
  const NB = 20, edge = new Array(NB).fill(-Infinity);
  for (const p of paper) for (let i = 0; i < p.positions.length; i += 3) {
    const x = p.positions[i], y = p.positions[i + 1], z = p.positions[i + 2], a = azOf(x, z) - Math.PI / 2;
    if (Math.abs(a) > .5) continue;
    const b = Math.min(NB - 1, Math.floor((a + .5) * NB));
    edge[b] = Math.max(edge[b], y);
  }
  assert.ok(Math.min(...edge) >= .24 * R, `front edge falls to ${Math.min(...edge) / R} R`);
});
