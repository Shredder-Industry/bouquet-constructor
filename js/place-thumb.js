/* The little plan on each place chip under a selected bud (js/app.js renderSelBar): the bouquet seen from above as
   19 dots on a round of paper. The selected kind's dots stand where the chip would put it, the other flower kinds fill
   the rest by their share. A typical picture, not the real layout: laying the bouquet out five times costs ~1.5 s.
   Pure functions, classic script, see js/order.js. */

/* a hex of 19 dots one spacing apart, ranked from the middle out (then by angle): 1 + 6 + 12. y points down */
const THUMB_DOTS = (() => {
  const dots = [{ x: 0, y: 0 }];
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    dots.push({ x: Math.cos(a), y: Math.sin(a) });
    dots.push({ x: 2 * Math.cos(a), y: 2 * Math.sin(a) });
    dots.push({ x: Math.sqrt(3) * Math.cos(a + Math.PI / 6), y: Math.sqrt(3) * Math.sin(a + Math.PI / 6) });
  }
  const r = d => Math.round(Math.hypot(d.x, d.y) * 1e6);
  const turn = d => (Math.atan2(d.y, d.x) + 2 * Math.PI) % (2 * Math.PI);
  return dots.sort((a, b) => r(a) - r(b) || turn(a) - turn(b));
})();
const THUMB_N = THUMB_DOTS.length;

/* kinds drawn on the stage with no palette (js/art.js paints them by type) */
const THUMB_TYPE_COLORS = { sunflower: '#F2B32A', daisy: '#F7F4EA' };
const THUMB_FALLBACK = '#C9C2B8';
const kindColor = kind => kind.pal?.base || THUMB_TYPE_COLORS[kind.type] || THUMB_FALLBACK;
const headOf = kind => kind.cm?.head || 0;

/* dots per kind by its share of the flowers (largest remainder), every kind at least one */
function thumbCounts(shares) {
  const total = shares.reduce((t, s) => t + s.n, 0);
  const exact = shares.map(s => s.n / total * THUMB_N);
  const counts = exact.map(e => Math.max(1, Math.floor(e)));
  const byRest = exact.map((e, i) => i).sort((i, j) => (exact[j] % 1) - (exact[i] % 1));
  for (let left = THUMB_N - counts.reduce((t, c) => t + c, 0), k = 0; left > 0; left--, k++) counts[byRest[k % byRest.length]]++;
  for (let over = counts.reduce((t, c) => t + c, 0) - THUMB_N; over > 0; over--) {
    const big = counts.indexOf(Math.max(...counts));
    counts[big]--;
  }
  return counts;
}

/* the ranks the selected kind takes, k of them, for each place */
const THUMB_SIDE = Math.PI;   // «Сбоку» gathers to the left
const turnFromSide = d => (d.x === 0 && d.y === 0 ? Math.PI / 2
  : Math.abs(((Math.atan2(d.y, d.x) - THUMB_SIDE + 3 * Math.PI) % (2 * Math.PI)) - Math.PI));
const THUMB_PATTERNS = {
  centre: k => [...Array(k).keys()],
  edge: k => [...Array(k).keys()].map(i => THUMB_N - k + i),
  ring: k => [...Array(k).keys()].map(i => Math.min(1, THUMB_N - k) + i),
  mix: k => [...Array(k).keys()].map(i => Math.floor((i + .5) * THUMB_N / k)),
  side: k => THUMB_DOTS.map((d, i) => i)
    .sort((i, j) => turnFromSide(THUMB_DOTS[i]) - turnFromSide(THUMB_DOTS[j]) || i - j).slice(0, k),
};

/**
 * @param {object} kinds catalog kinds
 * @param {{kind: string}[]} stems the bouquet's stems
 * @param {string} sel the selected bud's kind
 * @param {string} place a BOUQUET_PLACES value or 'auto' (no place: the bigger kinds in the middle)
 * @returns {{x: number, y: number, kind: string, color: string}[]} THUMB_DOTS with their kind
 */
function thumbPlan(kinds, stems, sel, place) {
  const n = {};
  stems.forEach(s => { if (kinds[s.kind] && !kinds[s.kind].filler) n[s.kind] = (n[s.kind] || 0) + 1; });
  if (!n[sel]) n[sel] = 1;
  const others = Object.keys(n).filter(k => k !== sel).sort((a, b) => headOf(kinds[b]) - headOf(kinds[a]));
  const counts = thumbCounts([sel, ...others].map(k => ({ n: n[k] })));
  const biggest = Object.keys(n).every(k => headOf(kinds[k]) <= headOf(kinds[sel]));
  const pattern = THUMB_PATTERNS[place] || THUMB_PATTERNS[biggest ? 'centre' : 'edge'];
  const mine = new Set(pattern(counts[0]));
  const rest = others.flatMap((k, i) => Array(counts[i + 1]).fill(k));
  return THUMB_DOTS.map((d, i) => {
    const kind = mine.has(i) ? sel : rest.shift();
    return { ...d, kind, color: kindColor(kinds[kind]) };
  });
}

/* the plan as a 22 px svg: the paper round (none with no wrap), the dots with a thin dark rim so a white peony still
   shows on white paper */
const THUMB_PX = 22, THUMB_DOT_R = .42, THUMB_PAPER_R = 3.05;
const thumbNum = v => +v.toFixed(2);
function thumbSvg(plan, paper) {
  const round = paper ? `<circle r="${THUMB_PAPER_R}" fill="${paper}"/>` : '';
  const dots = plan.map(d => `<circle cx="${thumbNum(d.x)}" cy="${thumbNum(d.y)}" r="${THUMB_DOT_R}" fill="${d.color}"/>`).join('');
  return `<svg class="place-thumb" aria-hidden="true" width="${THUMB_PX}" height="${THUMB_PX}" viewBox="-3.15 -3.15 6.3 6.3">`
    + `${round}<g stroke="rgba(40,30,30,.45)" stroke-width=".12">${dots}</g></svg>`;
}

if (typeof module !== 'undefined') module.exports = { THUMB_DOTS, thumbPlan, thumbSvg, kindColor };
