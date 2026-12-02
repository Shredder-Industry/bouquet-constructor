/* Shared library: how each item looks. Shops choose from it and set prices in js/shop.js. Classic script, see js/order.js.
   photo: transparent side-view PNG; cx/cy/w = head centre and head width as a share of the image,
   size = head width in scene units. cm: typical head diameter and bouquet height in cm (spray: a spray rose's whole sprig of blooms, sizes it in 3D); a shop may override them in js/shop.js. Items without a photo fall back to the drawn SVG head.
   views (3D stage only, js/shot.js): the same flower shot from the side, at three quarters (q34) and from above (top) —
   assets/flowers/v2/*.webp, made and measured by tools/prep-flowers.mjs, which rewrites the FLOWER_VIEWS block below;
   cx/cy/w/h = head box as a share of the square picture. The flat stage keeps using photo. */

/* FLOWER_VIEWS:begin (tools/prep-flowers.mjs) */
const FLOWER_VIEWS = {
  rose_red: {
    side: {src:'assets/flowers/v2/rose_red_side.webp', cx:0.501, cy:0.295, w:0.701, h:0.508, fill:0.91},
    q34: {src:'assets/flowers/v2/rose_red_q34.webp', cx:0.501, cy:0.442, w:0.92, h:0.744, fill:0.93},
    top: {src:'assets/flowers/v2/rose_red_top.webp', cx:0.501, cy:0.501, w:0.92, h:0.822, fill:0.89},
  },
  rose_cream: {
    side: {src:'assets/flowers/v2/rose_cream_side.webp', cx:0.478, cy:0.289, w:0.693, h:0.5, fill:0.91},
    q34: {src:'assets/flowers/v2/rose_cream_q34.webp', cx:0.501, cy:0.471, w:0.92, h:0.852, fill:0.91},
    top: {src:'assets/flowers/v2/rose_cream_top.webp', cx:0.501, cy:0.5, w:0.92, h:0.891, fill:0.92},
  },
  rose_powder: {
    side: {src:'assets/flowers/v2/rose_powder_side.webp', cx:0.501, cy:0.423, w:0.881, h:0.764, fill:0.9},
    q34: {src:'assets/flowers/v2/rose_powder_q34.webp', cx:0.5, cy:0.501, w:0.902, h:0.92, fill:0.83},
    top: {src:'assets/flowers/v2/rose_powder_top.webp', cx:0.501, cy:0.5, w:0.92, h:0.852, fill:0.95},
  },
  rose_white: {
    side: {src:'assets/flowers/v2/rose_white_side.webp', cx:0.501, cy:0.32, w:0.717, h:0.559, fill:0.88},
    q34: {src:'assets/flowers/v2/rose_white_q34.webp', cx:0.5, cy:0.5, w:0.918, h:0.809, fill:0.93},
    top: {src:'assets/flowers/v2/rose_white_top.webp', cx:0.501, cy:0.501, w:0.92, h:0.803, fill:0.94},
  },
  rose_spray: {
    side: {src:'assets/flowers/v2/rose_spray_side.webp', cx:0.501, cy:0.265, w:0.725, h:0.447, fill:0.74},
    q34: {src:'assets/flowers/v2/rose_spray_q34.webp', cx:0.501, cy:0.277, w:0.791, h:0.473, fill:0.76},
    top: {src:'assets/flowers/v2/rose_spray_top.webp', cx:0.501, cy:0.501, w:0.885, h:0.92, fill:0.74},
  },
  peony_pink: {
    side: {src:'assets/flowers/v2/peony_pink_side.webp', cx:0.501, cy:0.5, w:0.92, h:0.871, fill:0.85},
    q34: {src:'assets/flowers/v2/peony_pink_q34.webp', cx:0.504, cy:0.365, w:0.914, h:0.641, fill:0.92},
    top: {src:'assets/flowers/v2/peony_pink_top.webp', cx:0.501, cy:0.501, w:0.92, h:0.893, fill:0.93},
  },
  peony_white: {
    side: {src:'assets/flowers/v2/peony_white_side.webp', cx:0.501, cy:0.433, w:0.92, h:0.736, fill:0.89},
    q34: {src:'assets/flowers/v2/peony_white_q34.webp', cx:0.5, cy:0.42, w:0.918, h:0.738, fill:0.92},
    top: {src:'assets/flowers/v2/peony_white_top.webp', cx:0.499, cy:0.5, w:0.92, h:0.871, fill:0.9},
  },
  hydrangea_blue: {
    side: {src:'assets/flowers/v2/hydrangea_blue_side.webp', cx:0.5, cy:0.501, w:0.852, h:0.92, fill:0.85},
    q34: {src:'assets/flowers/v2/hydrangea_blue_q34.webp', cx:0.5, cy:0.5, w:0.918, h:0.809, fill:0.93},
    top: {src:'assets/flowers/v2/hydrangea_blue_top.webp', cx:0.5, cy:0.5, w:0.918, h:0.859, fill:0.93},
  },
  tulip_yellow: {
    side: {src:'assets/flowers/v2/tulip_yellow_side.webp', cx:0.379, cy:0.24, w:0.41, h:0.398, fill:0.94},
    q34: {src:'assets/flowers/v2/tulip_yellow_q34.webp', cx:0.5, cy:0.5, w:0.918, h:0.918, fill:0.78},
    top: {src:'assets/flowers/v2/tulip_yellow_top.webp', cx:0.501, cy:0.5, w:0.92, h:0.898, fill:0.95},
  },
  tulip_lilac: {
    side: {src:'assets/flowers/v2/tulip_lilac_side.webp', cx:0.495, cy:0.245, w:0.408, h:0.408, fill:0.97},
    q34: {src:'assets/flowers/v2/tulip_lilac_q34.webp', cx:0.5, cy:0.412, w:0.699, h:0.742, fill:0.91},
    top: {src:'assets/flowers/v2/tulip_lilac_top.webp', cx:0.5, cy:0.499, w:0.922, h:0.896, fill:0.96},
  },
  sunflower: {
    side: {src:'assets/flowers/v2/sunflower_side.webp', cx:0.527, cy:0.322, w:0.637, h:0.563, fill:0.79},
    q34: {src:'assets/flowers/v2/sunflower_q34.webp', cx:0.5, cy:0.431, w:0.918, h:0.717, fill:0.81},
    top: {src:'assets/flowers/v2/sunflower_top.webp', cx:0.501, cy:0.501, w:0.904, h:0.92, fill:0.83},
  },
  daisy: {
    side: {src:'assets/flowers/v2/daisy_side.webp', cx:0.5, cy:0.377, w:0.883, h:0.672, fill:0.85},
    q34: {src:'assets/flowers/v2/daisy_q34.webp', cx:0.5, cy:0.382, w:0.875, h:0.686, fill:0.86},
    top: {src:'assets/flowers/v2/daisy_top.webp', cx:0.5, cy:0.5, w:0.918, h:0.914, fill:0.89},
  },
  chrysanthemum: {
    side: {src:'assets/flowers/v2/chrysanthemum_side.webp', cx:0.539, cy:0.293, w:0.719, h:0.504, fill:0.91},
    q34: {src:'assets/flowers/v2/chrysanthemum_q34.webp', cx:0.5, cy:0.392, w:0.871, h:0.705, fill:0.9},
    top: {src:'assets/flowers/v2/chrysanthemum_top.webp', cx:0.499, cy:0.499, w:0.92, h:0.916, fill:0.9},
  },
  lavender: {
    side: {src:'assets/flowers/v2/lavender_side.webp', cx:0.5, cy:0.5, w:0.434, h:0.922, fill:0.37},
    q34: {src:'assets/flowers/v2/lavender_q34.webp', cx:0.499, cy:0.5, w:0.729, h:0.918, fill:0.3},
    top: {src:'assets/flowers/v2/lavender_top.webp', cx:0.5, cy:0.501, w:0.805, h:0.92, fill:0.55},
  },
  eucalyptus: {
    side: {src:'assets/flowers/v2/eucalyptus_side.webp', cx:0.5, cy:0.501, w:0.32, h:0.92, fill:0.68},
    q34: {src:'assets/flowers/v2/eucalyptus_q34.webp', cx:0.5, cy:0.5, w:0.59, h:0.918, fill:0.48},
    top: {src:'assets/flowers/v2/eucalyptus_top.webp', cx:0.501, cy:0.501, w:0.869, h:0.92, fill:0.83},
  },
  gypsophila: {
    side: {src:'assets/flowers/v2/gypsophila_side.webp', cx:0.5, cy:0.499, w:0.859, h:0.92, fill:0.31},
    q34: {src:'assets/flowers/v2/gypsophila_q34.webp', cx:0.501, cy:0.501, w:0.92, h:0.908, fill:0.4},
    top: {src:'assets/flowers/v2/gypsophila_top.webp', cx:0.501, cy:0.501, w:0.92, h:0.814, fill:0.52},
  },
};
/* FLOWER_VIEWS:end */

const LIBRARY = {
  flowers: {
    rose_red:    {name:'Роза красная',      type:'rose',     pal:{base:'#B3122E',light:'#D23047',dark:'#6C0A1B'}, photo:{src:'assets/flowers/rose_red.png', cx:.53, cy:.34, w:.56, size:72}, cm:{head:7, height:50}, views:FLOWER_VIEWS.rose_red},
    rose_cream:  {name:'Роза кремовая',     type:'rose',     pal:{base:'#F1E2C6',light:'#FBF3E3',dark:'#BFA77C'}, photo:{src:'assets/flowers/rose_cream.png', cx:.51, cy:.34, w:.60, size:72}, cm:{head:7, height:50}, views:FLOWER_VIEWS.rose_cream},
    rose_powder: {name:'Роза пудровая',     type:'rose',     pal:{base:'#E4A3AE',light:'#F1C4CB',dark:'#B26A78'}, photo:{src:'assets/flowers/rose_powder.png', cx:.51, cy:.29, w:.58, size:72}, cm:{head:7, height:50}, views:FLOWER_VIEWS.rose_powder},
    rose_white:  {name:'Роза белая',        type:'rose',     pal:{base:'#F4F1EA',light:'#FFFFFF',dark:'#CFC8B8'}, photo:{src:'assets/flowers/rose_white.png', cx:.58, cy:.47, w:.82, size:72}, cm:{head:7, height:50}, views:FLOWER_VIEWS.rose_white},
    rose_spray:  {name:'Роза кустовая',     type:'rose',     pal:{base:'#F2B5BC',light:'#F9D3D7',dark:'#C17C86'}, scale:.85, tier:1, photo:{src:'assets/flowers/rose_spray.png', cx:.45, cy:.45, w:.80, size:88}, cm:{head:4, height:40, spray:7}, views:FLOWER_VIEWS.rose_spray},
    peony_pink:  {name:'Пион розовый',      type:'peony',    pal:{base:'#E57CA1',light:'#F2A8C2',dark:'#B04B74'}, scale:1.15, photo:{src:'assets/flowers/peony_pink.png', cx:.50, cy:.34, w:.59, size:80}, cm:{head:12, height:45}, views:FLOWER_VIEWS.peony_pink},
    peony_white: {name:'Пион белый',        type:'peony',    pal:{base:'#F2EAEC',light:'#FFFFFF',dark:'#C7B8BE'}, scale:1.15, photo:{src:'assets/flowers/peony_white.png', cx:.50, cy:.52, w:.55, size:80}, cm:{head:12, height:45}, views:FLOWER_VIEWS.peony_white},
    hydrangea_blue:{name:'Гортензия голубая', type:'peony',  pal:{base:'#8DB4DE',light:'#B9D3EE',dark:'#5A82AE'}, scale:1.3, photo:{src:'assets/flowers/hydrangea_blue.png', cx:.50, cy:.49, w:.68, size:96}, cm:{head:18, height:45}, views:FLOWER_VIEWS.hydrangea_blue},
    tulip_yellow:{name:'Тюльпан жёлтый',    type:'tulip',    pal:{base:'#F0BE2C',light:'#F8D96A',dark:'#B9880B'}, photo:{src:'assets/flowers/tulip_yellow.png', cx:.49, cy:.27, w:.29, size:38}, cm:{head:4, height:40}, views:FLOWER_VIEWS.tulip_yellow},
    tulip_lilac: {name:'Тюльпан сиреневый', type:'tulip',    pal:{base:'#A57AC8',light:'#C3A1DE',dark:'#6F4B92'}, cm:{head:4, height:40}, views:FLOWER_VIEWS.tulip_lilac},
    sunflower:   {name:'Подсолнух',         type:'sunflower', scale:1.1, cm:{head:12, height:55}, views:FLOWER_VIEWS.sunflower},
    daisy:       {name:'Ромашка',           type:'daisy',     scale:.85, tier:1, cm:{head:4, height:40}, views:FLOWER_VIEWS.daisy},
    chrysanthemum:{name:'Хризантема',        type:'daisy',    scale:1.1, photo:{src:'assets/flowers/chrysanthemum.png', cx:.52, cy:.41, w:.78, size:76}, cm:{head:8, height:50}, views:FLOWER_VIEWS.chrysanthemum},
    lavender:    {name:'Лаванда',           type:'lavender',  tier:2, filler:true, cm:{head:2, height:40}, views:FLOWER_VIEWS.lavender},
    eucalyptus:  {name:'Эвкалипт',          type:'eucalyptus',scale:1.1, tier:2, filler:true, photo:{src:'assets/flowers/eucalyptus.png', cx:.50, cy:.40, w:.40, size:56}, cm:{head:5, height:50}, views:FLOWER_VIEWS.eucalyptus},
    gypsophila:  {name:'Гипсофила',         type:'gypsophila',tier:2, filler:true, cm:{head:1, height:45}, views:FLOWER_VIEWS.gypsophila},
  },
  /* texture: kraft | paper | felt, sets the paper grain in js/wrap.js */
  wraps: {
    kraft:   {name:'Крафт',         front:'#C8A276', side:'#B08856', back:'#A07A4B', texture:'kraft'},
    white:   {name:'Белый матовый', front:'#F5F3EF', side:'#E1DCD3', back:'#D3CDC2', texture:'paper'},
    powder:  {name:'Пудровый фетр', front:'#EBC9C7', side:'#D9ACA9', back:'#C99896', texture:'felt'},
    graphite:{name:'Графит',        front:'#43484E', side:'#33373C', back:'#282B2F', texture:'paper'},
    none:    {name:'Без упаковки'},
  },
  ribbons: {
    satin: {name:'Атлас белый', color:'#F7F4EE', dark:'#D8D1C4'},
    wine:  {name:'Бордо',       color:'#7A1F33', dark:'#561221'},
    sage:  {name:'Шалфей',      color:'#8DA58F', dark:'#667F69'},
    jute:  {name:'Джут',        color:'#B99868', dark:'#8E7145', matte:true},   // twine has no satin sheen
  },
  gifts: {
    bear_small:{name:'Мишка, 25 см',             group:'toy',   draw:'bear',  pal:{base:'#A8724A',light:'#DDB98F',dark:'#4A2F1B'}},
    bear_big:  {name:'Мишка, 40 см',             group:'toy',   draw:'bear',  pal:{base:'#C9A27A',light:'#EED8BC',dark:'#5A3D25'}, scale:1.3},
    bunny:     {name:'Зайка, 30 см',             group:'toy',   draw:'bunny', pal:{base:'#E8E1DC',light:'#F8F4F1',dark:'#6E6560'}},
    cat:       {name:'Котик, 25 см',             group:'toy',   draw:'cat',   pal:{base:'#9D9B98',light:'#DAD8D4',dark:'#3E3C3A'}},
    choco_box: {name:'Конфеты в коробке-сердце', group:'sweet', draw:'heartBox'},
    macarons:  {name:'Макарон, 6 шт',            group:'sweet', draw:'macarons'},
    berries:   {name:'Клубника в шоколаде, 9 шт',group:'sweet', draw:'berries'},
    choco_bar: {name:'Шоколад ручной работы',    group:'sweet', draw:'bar'},
  },
};

if (typeof module !== 'undefined') module.exports = { LIBRARY };
