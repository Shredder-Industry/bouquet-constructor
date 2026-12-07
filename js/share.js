/* Bouquet <-> short URL-safe code, so the florist opens exactly the layout the customer built.
   Decoding only checks the shape; catalog limits are enforced by sanitize() in index.html. Classic script, see js/order.js. */

const BOUQUET_CODE_VERSION = 1;

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(code) {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - b64.length % 4) % 4)), c => c.charCodeAt(0));
}

const toBase64Url = text => bytesToBase64Url(new TextEncoder().encode(text));
const fromBase64Url = code => new TextDecoder('utf-8', { fatal: true }).decode(base64UrlToBytes(code));

/* version 2: the 3D bouquet (js/scene3d.js), each stem a direction [kind, az°, tilt in tenths of a degree, rot, manual].
   Only decoded now: links written before version 3 */
const BOUQUET_CODE_VERSION_3D = 2;
const isStem3d = s => Number.isFinite(s.az) && Number.isFinite(s.tilt);

/* version 3: the 3D bouquet packed, so 201 stems still fit a WhatsApp order link (version 2 took ~40 characters a stem).
   The kinds go once in a table; each stem is 5 bytes: its kind's index, then 32 bits of az° (9) · tilt in tenths (11) ·
   rot° + 256 (9) · manual (1) */
const BOUQUET_CODE_VERSION_PACKED = 3;
const PACKED_STEM_BYTES = 5;
const PACKED_TILT_MAX = 1800;
const ROT_BIAS = 256;
const wrapDegrees = d => ((Math.round(d) + 180) % 360 + 360) % 360 - 180;   // -180..179

function packStems(stems) {
  const kinds = [...new Set(stems.map(s => s.kind))];
  const bytes = new Uint8Array(stems.length * PACKED_STEM_BYTES);
  stems.forEach((s, i) => {
    const az = (Math.round(s.az) % 360 + 360) % 360;
    const tilt = Math.min(PACKED_TILT_MAX, Math.max(0, Math.round(s.tilt * 10)));
    const word = ((az << 21) | (tilt << 10) | ((wrapDegrees(s.rot) + ROT_BIAS) << 1) | (s.manual ? 1 : 0)) >>> 0;
    bytes.set([kinds.indexOf(s.kind), word >>> 24, (word >>> 16) & 255, (word >>> 8) & 255, word & 255], i * PACKED_STEM_BYTES);
  });
  return { kinds, code: bytesToBase64Url(bytes) };
}

/** @returns {object[]|null} the stems; null when the block is not whole. A stem of a kind not in the table is dropped */
function unpackStems(kinds, code) {
  if (!Array.isArray(kinds) || typeof code !== 'string') return null;
  let bytes;
  try {
    bytes = base64UrlToBytes(code);
  } catch (e) {
    return null;   // not base64
  }
  if (bytes.length % PACKED_STEM_BYTES) return null;
  const stems = [];
  for (let at = 0; at < bytes.length; at += PACKED_STEM_BYTES) {
    const kind = kinds[bytes[at]];
    if (typeof kind !== 'string') continue;
    const word = ((bytes[at + 1] << 24) | (bytes[at + 2] << 16) | (bytes[at + 3] << 8) | bytes[at + 4]) >>> 0;
    stems.push({ id: stems.length + 1, kind, az: word >>> 21, tilt: ((word >>> 10) & 2047) / 10,
      rot: ((word >>> 1) & 511) - ROT_BIAS, manual: (word & 1) === 1 });
  }
  return stems;
}

function encodeBouquet(state) {
  const is3d = state.stems.length > 0 && state.stems.every(isStem3d);
  const card = state.card && state.card.on ? state.card.text : null;
  const head = { w: state.wrap, r: state.ribbon, e: state.seed, l: state.layout };
  const tail = { g: state.gifts || {}, c: card, ...(state.place && Object.keys(state.place).length ? { p: state.place } : {}) };
  if (is3d) {
    const { kinds, code } = packStems(state.stems);
    return toBase64Url(JSON.stringify({ v: BOUQUET_CODE_VERSION_PACKED, ...head, k: kinds, s: code, ...tail }));
  }
  const stems = state.stems.map(s => [s.kind, Math.round(s.x), Math.round(s.y), Math.round(s.rot), Math.round(s.lift || 0), s.manual ? 1 : 0]);
  return toBase64Url(JSON.stringify({ v: BOUQUET_CODE_VERSION, ...head, s: stems, ...tail }));
}

const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const toInt = v => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/* versions 1 and 2: a row of numbers a stem */
function stemsOfRows(data) {
  if ((data.v !== BOUQUET_CODE_VERSION && data.v !== BOUQUET_CODE_VERSION_3D) || !Array.isArray(data.s)) return null;
  const rows = data.s.filter(s => Array.isArray(s) && typeof s[0] === 'string');
  return data.v === BOUQUET_CODE_VERSION_3D
    ? rows.map(([kind, az, tilt, rot, manual], i) => ({ id: i + 1, kind, az: toInt(az), tilt: toInt(tilt) / 10, rot: toInt(rot), manual: manual === 1 }))
    : rows.map(([kind, x, y, rot, lift, manual], i) => ({ id: i + 1, kind, x: toInt(x), y: toInt(y), rot: toInt(rot), lift: toInt(lift), manual: manual === 1 }));
}

function decodeBouquet(code) {
  let data;
  try {
    data = JSON.parse(fromBase64Url(String(code || '')));
  } catch (e) {
    return null; // not base64, not UTF-8 or not JSON: an unusable link, the caller falls back
  }
  if (!isPlainObject(data)) return null;
  const stems = data.v === BOUQUET_CODE_VERSION_PACKED ? unpackStems(data.k, data.s) : stemsOfRows(data);
  if (!stems) return null;
  return {
    wrap: String(data.w),
    ribbon: String(data.r),
    seed: toInt(data.e) || 1,
    layout: toInt(data.l),   // the packing it was laid with (js/scene3d.js LAYOUT_VERSION); 0 for a link from before
    nextId: stems.length + 1,
    stems,
    gifts: isPlainObject(data.g) ? data.g : {},
    card: typeof data.c === 'string' ? { on: true, text: data.c } : { on: false, text: '' },
    place: isPlainObject(data.p) ? data.p : {},   // checked against the catalog by sanitizeBouquet (js/bouquet.js)
  };
}

if (typeof module !== 'undefined') module.exports = { encodeBouquet, decodeBouquet };
