/* Demo shop for Vverx Flowers (loaded by index.html instead of js/shop.js on the demo/vverx branch). Keys come from js/library.js.
   Demo for Vverx Flowers: prices below are placeholders until the shop sends its price list. Classic script, see js/order.js. */

const SHOP = {
  id: 'vverx-flowers', // part of the localStorage key
  name: 'Vverx Flowers',
  tagline: 'Цветы с доставкой за 1–2 часа',
  splashTagline: 'Соберите букет — привезём за 1–2 часа',
  /* the intro: a warm sky, their copper brush script "Vverx" with ВВЕРХ above and FLOWERS below (as in
     vverx-flowers.kz/images/logo.png, without its frame), a band of peonies and roses along the foot, light petals rising.
     ?intro=grow|ink|sparks|mist picks how the script comes in */
  splash: {
    back: { wide: 'assets/splash/vverx/sky-wide-1600.webp', wideBig: 'assets/splash/vverx/sky-wide.webp', tall: 'assets/splash/vverx/sky-tall.webp' },
    logo: { script: 'Vverx', top: 'ВВЕРХ', bottom: 'FLOWERS', band: 'assets/splash/vverx/band.webp', intro: 'ink' },
  },
  /* the builder: the florist's workshop shelf (js/workshop.js) over the splash's own sky, the 3D stage cleared to transparent */
  catalogue: 'workshop',
  stage: { transparent: true },
  whatsapp: '77025555490', // demo: the shop's main WhatsApp from vverx-flowers.kz
  currency: '₸',
  /* demo prices: rough Astana market levels (2GIS lists roses from 800 ₸, hydrangeas from 2 800 ₸) until the shop sends its list */
  flowers: {
    rose_red: 900, rose_cream: 850, rose_powder: 850,
    rose_white: 850, rose_spray: 1200,
    peony_pink: 2500, peony_white: 2500,
    hydrangea_blue: 2800, chrysanthemum: 900,
    tulip_yellow: 700, tulip_lilac: 750,
    sunflower: 1300, daisy: 500,
    lavender: 400, eucalyptus: 800, gypsophila: 600, leaf_pitt: 600,
  },
  wraps: { kraft: 1000, white: 1500, powder: 1500, graphite: 1500, none: 0 },
  ribbons: ['satin', 'wine', 'sage', 'jute'],
  /* the shelf shows the florist's own stock instead of colour swatches (tools/gen-shelf-props.mjs, tools/prep-shelf-props.mjs) */
  shelfArt: {
    wraps: { kraft: 'assets/shelf/roll-kraft.webp', white: 'assets/shelf/roll-white.webp',
      powder: 'assets/shelf/roll-powder.webp', graphite: 'assets/shelf/roll-graphite.webp' },
    ribbons: { satin: 'assets/shelf/spool-satin.webp', wine: 'assets/shelf/spool-wine.webp',
      sage: 'assets/shelf/spool-sage.webp', jute: 'assets/shelf/spool-jute.webp' },
    card: 'assets/shelf/card.webp',
  },
  gifts: {
    bear_small: 4900, bear_big: 9900, bunny: 5900, cat: 5400,
    choco_box: 4500, macarons: 3500, berries: 6500, choco_bar: 2000,
  },
  cardPrice: 500,
  /* the shelf opens with four compositions after Vverx's own Instagram (@vverx_flowers, highlights 10–20K, 20–30K, 40–50K),
     made only of the flowers stocked here: their gerberas, craspedia and pink hydrangea are left out. Priced from the stems */
  presets: [
    {name:'Софи', desc:'Пышный букет из кустовых роз', thumb:'assets/compositions/sofi.webp', wrap:'white', ribbon:'satin', items:{rose_spray:41}},
    {name:'Искусство дарить эмоции', desc:'Голубая гортензия, красные розы, хризантемы', thumb:'assets/compositions/emotions.webp', wrap:'white', ribbon:'satin', items:{hydrangea_blue:3, rose_red:7, chrysanthemum:5}},
    {name:'Нежность', desc:'Кустовые, пудровые и белые розы, хризантемы', thumb:'assets/compositions/nezhnost.webp', wrap:'powder', ribbon:'satin', items:{rose_spray:5, rose_powder:5, rose_white:5, chrysanthemum:4}},
    {name:'Нежность и красота', desc:'Кремовые розы, хризантемы, эвкалипт', thumb:'assets/compositions/nezhnost-krasota.webp', wrap:'powder', ribbon:'sage', items:{rose_cream:9, chrysanthemum:6, eucalyptus:4}},
  ],
};

if (typeof module !== 'undefined') module.exports = { SHOP };
