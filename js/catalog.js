/* Joins the shared flower library with one shop's stock and prices. Classic script, see js/order.js. */

const hasKey = (map, key) => Object.prototype.hasOwnProperty.call(map, key);

/* Library entries the shop prices, in library order, each with the shop's price attached. */
function pricedEntries(libraryMap, prices) {
  return Object.fromEntries(Object.entries(libraryMap)
    .filter(([key]) => hasKey(prices, key))
    .map(([key, item]) => [key, { ...item, price: prices[key] }]));
}

/* sane cm per field: anything else in js/shop.js is a typo, so it is skipped and reported */
const SIZE_LIMITS_CM = { head: [0.5, 40], height: [10, 150] };
const sizeProblem = (key, field, v) => {
  if (!hasKey(SIZE_LIMITS_CM, field)) return `sizes.${key}.${field}: неизвестное поле, есть только head и height`;
  const [lo, hi] = SIZE_LIMITS_CM[field];
  return typeof v === 'number' && v >= lo && v <= hi ? null : `sizes.${key}.${field}: ${JSON.stringify(v)}, нужно число от ${lo} до ${hi} см`;
};

/** shop sizes checked against the stocked flowers: the fields to apply per key, and what was skipped */
function checkShopSizes(kinds, sizes) {
  const good = {}, problems = [];
  for (const [key, entry] of Object.entries(sizes || {})) {
    if (!hasKey(kinds, key) || !kinds[key].cm) { problems.push(`sizes.${key}: такого цветка с размерами нет в продаже`); continue; }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { problems.push(`sizes.${key}: нужен объект вида { head: 8, height: 60 }`); continue; }
    const fields = Object.entries(entry).map(([field, v]) => [field, v, sizeProblem(key, field, v)]);
    problems.push(...fields.filter(f => f[2]).map(f => f[2]));
    good[key] = Object.fromEntries(fields.filter(f => !f[2]).map(([field, v]) => [field, v]));
  }
  return { good, problems };
}

/* the shop's own sizes win over the library's typical ones, field by field */
function withShopSizes(kinds, good) {
  return Object.fromEntries(Object.entries(kinds).map(([key, item]) =>
    [key, hasKey(good, key) ? { ...item, cm: { ...item.cm, ...good[key] } } : item]));
}

function presetIsAvailable(preset, catalog) {
  const allIn = (counts, map) => Object.keys(counts || {}).every(key => hasKey(map, key));
  return hasKey(catalog.wraps, preset.wrap) && hasKey(catalog.ribbons, preset.ribbon)
    && allIn(preset.items, catalog.kinds) && allIn(preset.gifts, catalog.gifts);
}

/* Catalog filters. A flower lands in the first group listing its type; greenery goes by the filler flag. */
const FLOWER_GROUPS = [
  { key: 'roses',  label: 'Розы',              types: ['rose'] },
  { key: 'lush',   label: 'Пионы и гортензии', types: ['peony'] },
  { key: 'tulips', label: 'Тюльпаны',          types: ['tulip'] },
  { key: 'field',  label: 'Полевые',           types: ['daisy', 'sunflower'] },
  { key: 'green',  label: 'Зелень',            types: [] },
  { key: 'other',  label: 'Другие',            types: [] },
];

function flowerGroup(item) {
  if (item.filler) return 'green';
  const group = FLOWER_GROUPS.find(g => g.types.includes(item.type));
  return group ? group.key : 'other';
}

/** the picture on a flower's card and in a preset's circles: the new side photo (js/library.js views), else the old one
 *  @returns {string|null} null: no photo, the card draws the head */
function flowerThumb(item) {
  if (item.views && item.views.side) return item.views.side.src;
  return item.photo ? item.photo.src : null;
}

function applyShop(library, shop) {
  const ribbons = Object.fromEntries(Object.entries(library.ribbons)
    .filter(([key]) => (shop.ribbons || []).includes(key)));
  const priced = pricedEntries(library.flowers, shop.flowers || {});
  const sizes = checkShopSizes(priced, shop.sizes);
  const catalog = {
    kinds: withShopSizes(priced, sizes.good),
    wraps: pricedEntries(library.wraps, shop.wraps || {}),
    ribbons,
    gifts: pricedEntries(library.gifts, shop.gifts || {}),
  };
  return { ...catalog, presets: (shop.presets || []).filter(p => presetIsAvailable(p, catalog)), problems: sizes.problems };
}

if (typeof module !== 'undefined') module.exports = { applyShop, hasKey, flowerGroup, flowerThumb, FLOWER_GROUPS };
