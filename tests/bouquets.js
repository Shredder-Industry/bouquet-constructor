/* Bouquets the dome and wrap tests share: the 5 bouquets of the spike the user approved
   (docs/mockups/arrangement-trial.html on spike/arrangement), every catalogue preset, and the edge cases. */
const { SHOP } = require('../js/shop.js');

const BOUQUETS = {
  '3 гортензии + 2 кустовые': { hydrangea_blue: 3, rose_spray: 2 },
  'Подсолнух + 20 мелких': { sunflower: 1, daisy: 10, tulip_yellow: 5, rose_spray: 5 },
  '51 микс': { rose_red: 8, rose_cream: 8, peony_pink: 5, chrysanthemum: 6, tulip_lilac: 8, daisy: 6, eucalyptus: 6, gypsophila: 4 },
  'Много зелени': { rose_powder: 7, peony_white: 2, eucalyptus: 5, gypsophila: 4, lavender: 3 },
  'Пионы + тюльпаны + ромашки': { peony_pink: 3, tulip_yellow: 6, daisy: 6, eucalyptus: 2 },
  ...Object.fromEntries(SHOP.presets.map(p => [`preset ${p.name}`, p.items])),
  'Мишка и пионы + листья': { peony_pink: 3, peony_white: 2, eucalyptus: 3, leaf_pitt: 3 },
  '51 гортензия': { hydrangea_blue: 51 },
  '1 роза': { rose_red: 1 },
  'только зелень': { eucalyptus: 3, gypsophila: 2, lavender: 2 },
};

/** @param {{[kind: string]: number}} items @returns the state's stems, ids from 1 */
function stemsOf(items) {
  let id = 1;
  return Object.entries(items).flatMap(([kind, n]) =>
    Array.from({ length: n }, () => ({ id: id++, kind, rot: 0, manual: false, az: 0, tilt: 0 })));
}

module.exports = { BOUQUETS, stemsOf };
