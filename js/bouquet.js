/* What a bouquet is made of and what it costs: pure functions over the bouquet state and the shop catalog.
   catalog = applyShop(LIBRARY, SHOP) from js/catalog.js. Classic script, see js/order.js. */

const bouquetHasKey = typeof hasKey === 'function' ? hasKey : require('./catalog.js').hasKey;
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
const finiteOr0 = v => (Number.isFinite(v) ? v : 0);

/* a stem of the 3D bouquet (js/scene3d.js) keeps its direction: az wrapped into 0..360, tilt within the bundle's cone */
const STEM_TILT_MAX = 75;
const stemDirection = s => (Number.isFinite(s.az) && Number.isFinite(s.tilt)
  ? { az: ((s.az % 360) + 360) % 360, tilt: clampTo(s.tilt, 0, STEM_TILT_MAX) } : {});

/* where a flower kind stands in the bouquet (the chips under a selected bud, js/app.js; laid out by js/spiral-spike.js):
   in the middle, in a ring between the middle and the rim, round the rim, mixed through, or gathered to one side */
const BOUQUET_PLACES = ['centre', 'ring', 'edge', 'mix', 'side'];
const bouquetPlacesOf = (saved, kinds) => (saved && typeof saved === 'object' && !Array.isArray(saved)
  ? Object.fromEntries(Object.entries(saved)
    .filter(([k, v]) => bouquetHasKey(kinds, k) && !kinds[k].filler && BOUQUET_PLACES.includes(v)))
  : {});

/* The one gate for any outside bouquet, from localStorage or from a link anyone could send: a clean state patch or null.
   limits = {maxStems, giftMax, cardMax, bounds: {x0, x1, y0, y1}} */
function sanitizeBouquet(saved, catalog, limits) {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.stems)) return null;
  const { kinds, wraps, ribbons, gifts: giftCatalog } = catalog;
  const { maxStems, giftMax, cardMax, bounds } = limits;
  const gifts = Object.fromEntries(Object.entries(saved.gifts || {})
    .filter(([k, n]) => bouquetHasKey(giftCatalog, k) && Number.isInteger(n) && n > 0).map(([k, n]) => [k, Math.min(n, giftMax)]));
  /* cut by code points: a half emoji would make encodeURIComponent throw on every render */
  const card = { on: saved.card?.on === true, text: Array.from(String(saved.card?.text || '')).slice(0, cardMax).join('') };
  const stems = saved.stems.filter(s => s && bouquetHasKey(kinds, s.kind) && Number.isInteger(s.id)).slice(0, maxStems)
    .map(s => ({ id: s.id, kind: s.kind, rot: finiteOr0(s.rot), lift: finiteOr0(s.lift), manual: s.manual === true,
      x: clampTo(finiteOr0(s.x), bounds.x0, bounds.x1), y: clampTo(finiteOr0(s.y), bounds.y0, bounds.y1), ...stemDirection(s) }));
  const nextId = Math.max(Number.isInteger(saved.nextId) ? saved.nextId : 1, ...stems.map(s => s.id + 1));
  /* a wrap or ribbon the shop stopped selling falls back to its first one; the flowers stay */
  const wrap = bouquetHasKey(wraps, saved.wrap) ? saved.wrap : Object.keys(wraps)[0];
  const ribbon = bouquetHasKey(ribbons, saved.ribbon) ? saved.ribbon : Object.keys(ribbons)[0];
  /* the packing the stems were laid with (js/scene3d.js LAYOUT_VERSION); 0: unknown, the stage lays them again */
  const layout = Number.isInteger(saved.layout) && saved.layout >= 0 ? saved.layout : 0;
  return { stems, gifts, card, nextId, wrap, ribbon, layout, place: bouquetPlacesOf(saved.place, kinds),
    seed: Number.isInteger(saved.seed) ? saved.seed : 1, view: saved.view === 'top' ? 'top' : 'side' };
}

const stemCounts = stems => stems.reduce((acc, s) => ({ ...acc, [s.kind]: (acc[s.kind] || 0) + 1 }), {});

/* label is the message text; name, n and unit are for the receipt */
function orderLines(state, catalog, cardPrice) {
  const { kinds, wraps, ribbons, gifts } = catalog;
  const counts = stemCounts(state.stems);
  const flowers = Object.entries(kinds).filter(([kind]) => counts[kind])
    .map(([kind, k]) => ({ label: `${k.name} × ${counts[kind]}`, name: k.name, n: counts[kind], unit: k.price, sum: k.price * counts[kind] }));
  const decor = state.stems.length ? [
    { label: `Упаковка: ${wraps[state.wrap].name.toLowerCase()}`, sum: wraps[state.wrap].price },
    { label: `Лента: ${ribbons[state.ribbon].name.toLowerCase()}`, sum: 0 },
  ] : [];
  const giftLines = Object.entries(gifts).filter(([key]) => state.gifts[key])
    .map(([key, g]) => ({ label: `${g.name} × ${state.gifts[key]}`, name: g.name, n: state.gifts[key], unit: g.price, sum: g.price * state.gifts[key] }));
  const card = state.card.on ? [{ label: 'Открытка с текстом', sum: cardPrice, note: state.card.text.trim() }] : [];
  return [...flowers, ...decor, ...giftLines, ...card];
}

const orderTotal = lines => lines.reduce((a, l) => a + l.sum, 0);

/* the preset whose flowers match the bouquet exactly, for a friendlier title */
function matchingPreset(state, catalog, presets) {
  const counts = stemCounts(state.stems.filter(s => bouquetHasKey(catalog.kinds, s.kind)));
  return presets.find(p => Object.keys(p.items).length === Object.keys(counts).length
    && Object.entries(p.items).every(([k, n]) => counts[k] === n));
}

const priceOf = (counts, map) => Object.entries(counts || {}).reduce((a, [k, n]) => a + map[k].price * n, 0);
const presetPrice = (p, catalog) => priceOf(p.items, catalog.kinds) + catalog.wraps[p.wrap].price + priceOf(p.gifts, catalog.gifts);
const presetStems = p => Object.values(p.items).reduce((a, n) => a + n, 0);

/* a count typed in a stepper (text) as the number of that kind to keep: a whole number from 0 up to what the bouquet's
   maximum leaves (the other kinds stay); anything not a number keeps the count it had */
function countTarget(text, { have, total, max }) {
  const n = Number(String(text).trim());
  if (String(text).trim() === '' || !Number.isFinite(n)) return have;
  return clampTo(Math.trunc(n), 0, max - (total - have));
}

if (typeof module !== 'undefined') module.exports = { BOUQUET_PLACES, sanitizeBouquet, orderLines, orderTotal, matchingPreset, presetPrice, presetStems, countTarget };
