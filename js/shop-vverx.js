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
  gifts: {
    bear_small: 4900, bear_big: 9900, bunny: 5900, cat: 5400,
    choco_box: 4500, macarons: 3500, berries: 6500, choco_bar: 2000,
  },
  cardPrice: 500,
  presets: [
    {name:'25 красных роз', desc:'Классика с эвкалиптом — на любой повод', wrap:'graphite', ribbon:'wine', items:{rose_red:25, eucalyptus:4}},
    {name:'Пионы по сезону', desc:'Розовые и белые пионы, гипсофила', wrap:'powder', ribbon:'satin', items:{peony_pink:4, peony_white:3, gypsophila:3}},
    {name:'Нежность', desc:'Пудровые и кремовые розы, кустовая роза', wrap:'white', ribbon:'sage', items:{rose_powder:7, rose_cream:4, rose_spray:2, eucalyptus:3}},
    {name:'Гортензия и розы', desc:'Голубая гортензия, белые розы, эвкалипт', wrap:'white', ribbon:'satin', items:{hydrangea_blue:2, rose_white:7, eucalyptus:3}},
    {name:'Весенние тюльпаны', desc:'Жёлтые и сиреневые тюльпаны', wrap:'kraft', ribbon:'jute', items:{tulip_yellow:8, tulip_lilac:7}},
    {name:'Для мамы', desc:'Кремовые розы, хризантемы и конфеты', wrap:'kraft', ribbon:'wine', items:{rose_cream:7, chrysanthemum:4, leaf_pitt:3}, gifts:{choco_box:1}},
    {name:'Признание', desc:'15 красных роз, большой мишка, клубника', wrap:'graphite', ribbon:'wine', items:{rose_red:15, gypsophila:3}, gifts:{bear_big:1, berries:1}},
    {name:'Солнечный', desc:'Подсолнухи, ромашки, лаванда', wrap:'kraft', ribbon:'jute', items:{sunflower:3, daisy:6, lavender:4}},
    {name:'Коллегам', desc:'Аккуратный букет от компании, 9 роз', wrap:'white', ribbon:'sage', items:{rose_white:5, rose_powder:4, leaf_pitt:3}},
  ],
};

if (typeof module !== 'undefined') module.exports = { SHOP };
