/* Realism trial (spike, throwaway): the bouquet laid out by the app's own 3D dome (js/scene3d.js arrange), so both
   variants show the same flowers in the same places. Uses the classic scripts' globals loaded by the page. */

/* a lush mixed bouquet, 25 stems (eustoma is not in the catalogue yet: spray roses instead) */
export const MIX = [['rose_red', 7], ['peony_pink', 3], ['hydrangea_blue', 2], ['rose_spray', 4], ['gypsophila', 4], ['eucalyptus', 5]];
const SEED = 7;

/** @returns {{R: number, kinds: object, stems: Array<{id, kind, rot, az, tilt, size, filler, head: {x,y,z}, dir: {x,y,z}}>}} */
export function bouquetLayout() {
  /* globals of the classic scripts (js/library.js, js/shop.js, js/catalog.js, js/dome.js, js/scene3d.js) */
  const catalog = { ...applyShop(LIBRARY, SHOP), library: LIBRARY };
  const scene = createScene3d(catalog);
  const r = ART.rng(SEED);
  let id = 0;
  const stems = MIX.flatMap(([kind, n]) => Array.from({ length: n }, () => ({ id: id++, kind, rot: Math.round((r() - .5) * 60), manual: false })));
  const laid = scene.arrange(stems, SEED);
  const { kinds } = catalog;
  const R = domeRadius(laid.filter(s => !kinds[s.kind].filler).map(s => domeHeadSize(kinds[s.kind])));
  return {
    R, kinds,
    stems: laid.map(s => {
      const filler = Boolean(kinds[s.kind].filler), h = domeHead(s, kinds[s.kind], R);
      /* greenery at the app's rim lies flat outside the paper: tucked in and up so its sprigs peek over the edge */
      const head = filler ? { x: h.x * .78, y: h.y + .12 * R, z: h.z * .78 } : h;
      return { ...s, size: domeHeadSize(kinds[s.kind]), filler, head, dir: domeDir(s.az, s.tilt) };
    }),
  };
}
