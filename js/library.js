/* Shared library: how each item looks. Shops choose from it and set prices in js/shop.js. Classic script, see js/order.js.
   photo: transparent side-view PNG; cx/cy/w = head centre and head width as a share of the image,
   size = head width in scene units. cm: typical head diameter and bouquet height in cm, tail = how long the stem runs below the tie as a share of the height above it (spray: the whole sprig's width where one head is not the sprig — a spray rose's blooms, lavender's three spikes, gypsophila's cloud — sizes it in 3D); a shop may override them in js/shop.js. Items without a photo fall back to the drawn SVG head.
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
  leaf_pitt: {
    side: {src:'assets/flowers/v2/leaf_pitt_side.webp', cx:0.5, cy:0.501, w:0.469, h:0.92, fill:0.67},
    q34: {src:'assets/flowers/v2/leaf_pitt_q34.webp', cx:0.513, cy:0.497, w:0.486, h:0.916, fill:0.56},
    top: {src:'assets/flowers/v2/leaf_pitt_top.webp', cx:0.501, cy:0.5, w:0.498, h:0.922, fill:0.64},
  },
};
/* FLOWER_VIEWS:end */

/* wrap and ribbon photos of the 3D bouquet (stage 3, js/wrap3d.js): assets/wraps/v2/<wrap>_<size>_<view>.webp and
   assets/ribbons/v2/<ribbon>.webp, cropped and measured by tools/prep-wraps.mjs, which rewrites the two blocks below.
   Each wrap has sizes s…xl (made for `flowers` flowers); a view's w/h are its proportions (the larger 1), open the opening
   (side: an ellipse cx, cy, rx, ry; top: a circle cx, cy, r — x and widths as shares of the width, y and heights of the
   height, r of the width), tie where the paper is gathered, outline its convex outline. A ribbon's knot is where it sits
   on the tie. The flat stage keeps js/wrap.js and js/bow.js */
/* WRAP_VIEWS:begin (tools/prep-wraps.mjs) */
const WRAP_VIEWS = {
  graphite: { sizes: [
    { key:'s', flowers:9,
      side: {src:'assets/wraps/v2/graphite_s_side.webp',w:0.842,h:1,open:{cx:0.5,cy:0.327,rx:0.379,ry:0.16},tie:{x:0.497,y:0.762},outline:[[0.022,0.229],[0.125,0.122],[0.23,0.02],[0.393,0.028],[0.557,0.036],[0.72,0.044],[0.851,0.114],[0.968,0.21],[0.93,0.337],[0.871,0.465],[0.803,0.591],[0.735,0.716],[0.667,0.841],[0.588,0.96],[0.431,0.969],[0.338,0.863],[0.27,0.738],[0.202,0.613],[0.134,0.487],[0.075,0.359]]},
      top: {src:'assets/wraps/v2/graphite_s_top.webp',w:1,h:0.896,open:{cx:0.5,cy:0.5,r:0.282},outline:[[0.02,0.621],[0.025,0.457],[0.068,0.31],[0.167,0.189],[0.266,0.069],[0.394,0.029],[0.541,0.043],[0.687,0.056],[0.811,0.115],[0.901,0.245],[0.979,0.378],[0.964,0.541],[0.944,0.702],[0.839,0.816],[0.733,0.93],[0.604,0.973],[0.458,0.964],[0.311,0.95],[0.19,0.887],[0.104,0.754]]},
    },
    { key:'m', flowers:21,
      side: {src:'assets/wraps/v2/graphite_m_side.webp',w:0.914,h:1,open:{cx:0.5,cy:0.327,rx:0.378,ry:0.173},tie:{x:0.493,y:0.779},outline:[[0.021,0.1],[0.176,0.058],[0.331,0.018],[0.493,0.023],[0.654,0.027],[0.808,0.057],[0.948,0.13],[0.971,0.261],[0.958,0.408],[0.873,0.533],[0.788,0.659],[0.703,0.784],[0.618,0.91],[0.491,0.981],[0.369,0.902],[0.286,0.776],[0.202,0.649],[0.119,0.523],[0.039,0.395],[0.03,0.248]]},
      top: {src:'assets/wraps/v2/graphite_m_top.webp',w:1,h:0.935,open:{cx:0.501,cy:0.5,r:0.296},outline:[[0.02,0.416],[0.083,0.277],[0.152,0.144],[0.284,0.08],[0.421,0.036],[0.565,0.027],[0.702,0.047],[0.821,0.135],[0.914,0.244],[0.954,0.393],[0.977,0.544],[0.924,0.68],[0.83,0.798],[0.719,0.892],[0.586,0.953],[0.453,0.944],[0.321,0.88],[0.189,0.817],[0.097,0.715],[0.058,0.566]]},
    },
    { key:'l', flowers:35,
      side: {src:'assets/wraps/v2/graphite_l_side.webp',w:1,h:0.987,open:{cx:0.501,cy:0.327,rx:0.381,ry:0.193},tie:{x:0.507,y:0.781},outline:[[0.018,0.224],[0.122,0.12],[0.228,0.02],[0.373,0.036],[0.519,0.053],[0.664,0.07],[0.81,0.086],[0.918,0.183],[0.954,0.297],[0.885,0.428],[0.815,0.559],[0.746,0.689],[0.676,0.82],[0.599,0.943],[0.462,0.976],[0.36,0.88],[0.291,0.749],[0.223,0.618],[0.154,0.487],[0.086,0.356]]},
      top: {src:'assets/wraps/v2/graphite_l_top.webp',w:1,h:0.895,open:{cx:0.5,cy:0.5,r:0.282},outline:[[0.02,0.572],[0.028,0.407],[0.048,0.249],[0.16,0.142],[0.286,0.067],[0.432,0.042],[0.578,0.027],[0.723,0.055],[0.843,0.128],[0.927,0.264],[0.98,0.411],[0.98,0.576],[0.918,0.72],[0.837,0.858],[0.719,0.937],[0.576,0.976],[0.428,0.98],[0.289,0.926],[0.156,0.853],[0.076,0.725]]},
    },
    { key:'xl', flowers:51,
      side: {src:'assets/wraps/v2/graphite_xl_side.webp',w:1,h:0.883,open:{cx:0.5,cy:0.328,rx:0.371,ry:0.209},tie:{x:0.504,y:0.808},outline:[[0.02,0.422],[0.061,0.273],[0.14,0.154],[0.252,0.072],[0.389,0.054],[0.525,0.036],[0.66,0.035],[0.786,0.097],[0.897,0.178],[0.952,0.318],[0.977,0.471],[0.895,0.588],[0.799,0.699],[0.703,0.81],[0.607,0.922],[0.487,0.974],[0.375,0.896],[0.286,0.777],[0.196,0.659],[0.107,0.541]]},
      top: {src:'assets/wraps/v2/graphite_xl_top.webp',w:1,h:0.853,open:{cx:0.5,cy:0.5,r:0.268},outline:[[0.02,0.363],[0.098,0.228],[0.198,0.12],[0.322,0.048],[0.462,0.039],[0.601,0.03],[0.735,0.043],[0.844,0.145],[0.953,0.247],[0.98,0.396],[0.979,0.56],[0.902,0.683],[0.797,0.79],[0.691,0.898],[0.578,0.968],[0.443,0.927],[0.316,0.86],[0.2,0.768],[0.085,0.675],[0.045,0.524]]},
    },
  ] },
  kraft: { sizes: [
    { key:'s', flowers:9,
      side: {src:'assets/wraps/v2/kraft_s_side.webp',w:0.843,h:1,open:{cx:0.5,cy:0.327,rx:0.378,ry:0.159},tie:{x:0.491,y:0.761},outline:[[0.022,0.137],[0.162,0.062],[0.317,0.025],[0.483,0.022],[0.65,0.02],[0.802,0.052],[0.933,0.14],[0.947,0.258],[0.896,0.392],[0.832,0.522],[0.768,0.652],[0.704,0.781],[0.64,0.911],[0.509,0.979],[0.36,0.928],[0.297,0.799],[0.235,0.668],[0.174,0.537],[0.113,0.407],[0.064,0.272]]},
      top: {src:'assets/wraps/v2/kraft_s_top.webp',w:1,h:0.901,open:{cx:0.5,cy:0.5,r:0.284},outline:[[0.018,0.399],[0.084,0.261],[0.165,0.138],[0.28,0.048],[0.413,0.021],[0.553,0.023],[0.694,0.025],[0.793,0.109],[0.867,0.242],[0.941,0.375],[0.959,0.514],[0.911,0.66],[0.808,0.765],[0.7,0.865],[0.591,0.962],[0.452,0.974],[0.318,0.926],[0.242,0.795],[0.167,0.663],[0.092,0.531]]},
    },
    { key:'m', flowers:21,
      side: {src:'assets/wraps/v2/kraft_m_side.webp',w:0.894,h:1,open:{cx:0.499,cy:0.327,rx:0.383,ry:0.17},tie:{x:0.503,y:0.768},outline:[[0.02,0.163],[0.145,0.072],[0.285,0.019],[0.446,0.023],[0.606,0.026],[0.767,0.029],[0.901,0.098],[0.962,0.206],[0.911,0.342],[0.847,0.474],[0.782,0.606],[0.717,0.737],[0.652,0.868],[0.554,0.971],[0.402,0.95],[0.327,0.825],[0.256,0.696],[0.185,0.567],[0.115,0.437],[0.066,0.301]]},
      top: {src:'assets/wraps/v2/kraft_m_top.webp',w:1,h:0.907,open:{cx:0.5,cy:0.5,r:0.287},outline:[[0.02,0.527],[0.065,0.378],[0.134,0.246],[0.239,0.139],[0.344,0.033],[0.481,0.04],[0.623,0.061],[0.764,0.081],[0.851,0.204],[0.937,0.33],[0.969,0.47],[0.945,0.625],[0.872,0.758],[0.791,0.886],[0.692,0.974],[0.55,0.957],[0.409,0.939],[0.277,0.902],[0.19,0.777],[0.104,0.652]]},
    },
    { key:'l', flowers:35,
      side: {src:'assets/wraps/v2/kraft_l_side.webp',w:0.883,h:1,open:{cx:0.499,cy:0.327,rx:0.372,ry:0.164},tie:{x:0.496,y:0.725},outline:[[0.021,0.158],[0.139,0.056],[0.289,0.024],[0.454,0.022],[0.619,0.021],[0.784,0.02],[0.921,0.096],[0.976,0.221],[0.927,0.356],[0.861,0.49],[0.795,0.623],[0.729,0.756],[0.662,0.89],[0.547,0.976],[0.386,0.96],[0.306,0.839],[0.245,0.704],[0.184,0.569],[0.122,0.434],[0.063,0.298]]},
      top: {src:'assets/wraps/v2/kraft_l_top.webp',w:1,h:0.92,open:{cx:0.5,cy:0.499,r:0.291},outline:[[0.02,0.359],[0.101,0.235],[0.183,0.111],[0.28,0.026],[0.419,0.043],[0.559,0.061],[0.698,0.078],[0.837,0.096],[0.91,0.219],[0.975,0.354],[0.918,0.486],[0.838,0.611],[0.755,0.735],[0.673,0.858],[0.577,0.969],[0.443,0.952],[0.34,0.855],[0.248,0.74],[0.16,0.622],[0.087,0.492]]},
    },
    { key:'xl', flowers:51,
      side: {src:'assets/wraps/v2/kraft_xl_side.webp',w:0.975,h:1,open:{cx:0.5,cy:0.327,rx:0.378,ry:0.184},tie:{x:0.5,y:0.75},outline:[[0.02,0.195],[0.14,0.106],[0.261,0.02],[0.411,0.037],[0.561,0.053],[0.711,0.07],[0.859,0.092],[0.979,0.176],[0.931,0.315],[0.871,0.45],[0.801,0.58],[0.732,0.711],[0.662,0.842],[0.583,0.962],[0.438,0.97],[0.351,0.856],[0.285,0.724],[0.218,0.592],[0.152,0.46],[0.085,0.328]]},
      top: {src:'assets/wraps/v2/kraft_xl_top.webp',w:1,h:0.891,open:{cx:0.5,cy:0.5,r:0.281},outline:[[0.02,0.595],[0.032,0.434],[0.05,0.278],[0.163,0.178],[0.277,0.079],[0.402,0.027],[0.546,0.039],[0.689,0.052],[0.803,0.129],[0.899,0.25],[0.962,0.386],[0.975,0.547],[0.928,0.682],[0.825,0.794],[0.721,0.906],[0.604,0.971],[0.462,0.95],[0.319,0.929],[0.211,0.834],[0.114,0.715]]},
    },
  ] },
  powder: { sizes: [
    { key:'s', flowers:9,
      side: {src:'assets/wraps/v2/powder_s_side.webp',w:0.829,h:1,open:{cx:0.5,cy:0.327,rx:0.372,ry:0.154},tie:{x:0.503,y:0.8},outline:[[0.022,0.225],[0.146,0.138],[0.295,0.083],[0.445,0.027],[0.599,0.056],[0.753,0.102],[0.907,0.147],[0.959,0.241],[0.92,0.373],[0.859,0.499],[0.79,0.622],[0.721,0.745],[0.652,0.868],[0.562,0.978],[0.401,0.966],[0.32,0.851],[0.246,0.73],[0.172,0.609],[0.098,0.487],[0.05,0.359]]},
      top: {src:'assets/wraps/v2/powder_s_top.webp',w:1,h:0.911,open:{cx:0.5,cy:0.5,r:0.288},outline:[[0.018,0.426],[0.089,0.284],[0.16,0.141],[0.251,0.034],[0.399,0.028],[0.546,0.021],[0.69,0.062],[0.832,0.104],[0.911,0.228],[0.967,0.378],[0.936,0.526],[0.873,0.673],[0.811,0.82],[0.739,0.954],[0.591,0.962],[0.443,0.97],[0.296,0.978],[0.196,0.862],[0.099,0.739],[0.058,0.583]]},
    },
    { key:'m', flowers:21,
      side: {src:'assets/wraps/v2/powder_m_side.webp',w:0.955,h:1,open:{cx:0.499,cy:0.327,rx:0.383,ry:0.183},tie:{x:0.482,y:0.742},outline:[[0.019,0.178],[0.153,0.102],[0.29,0.036],[0.446,0.03],[0.602,0.024],[0.752,0.037],[0.881,0.121],[0.979,0.22],[0.969,0.368],[0.916,0.504],[0.836,0.632],[0.757,0.76],[0.677,0.888],[0.56,0.973],[0.408,0.968],[0.311,0.859],[0.238,0.727],[0.166,0.595],[0.093,0.463],[0.038,0.326]]},
      top: {src:'assets/wraps/v2/powder_m_top.webp',w:1,h:0.844,open:{cx:0.5,cy:0.5,r:0.266},outline:[[0.018,0.597],[0.029,0.435],[0.088,0.292],[0.164,0.157],[0.269,0.07],[0.403,0.037],[0.538,0.04],[0.673,0.071],[0.793,0.126],[0.861,0.268],[0.928,0.41],[0.966,0.551],[0.886,0.684],[0.806,0.817],[0.708,0.918],[0.574,0.954],[0.44,0.963],[0.308,0.921],[0.191,0.85],[0.103,0.724]]},
    },
    { key:'l', flowers:35,
      side: {src:'assets/wraps/v2/powder_l_side.webp',w:0.983,h:1,open:{cx:0.5,cy:0.327,rx:0.365,ry:0.179},tie:{x:0.492,y:0.768},outline:[[0.02,0.165],[0.148,0.086],[0.281,0.02],[0.433,0.024],[0.585,0.029],[0.734,0.04],[0.864,0.118],[0.947,0.229],[0.98,0.375],[0.9,0.501],[0.818,0.626],[0.736,0.752],[0.654,0.878],[0.547,0.974],[0.399,0.959],[0.312,0.841],[0.234,0.712],[0.157,0.584],[0.08,0.455],[0.042,0.313]]},
      top: {src:'assets/wraps/v2/powder_l_top.webp',w:1,h:0.924,open:{cx:0.5,cy:0.5,r:0.292},outline:[[0.018,0.349],[0.113,0.229],[0.209,0.108],[0.318,0.023],[0.465,0.029],[0.612,0.036],[0.758,0.043],[0.841,0.162],[0.913,0.301],[0.978,0.44],[0.915,0.583],[0.852,0.726],[0.789,0.87],[0.674,0.937],[0.528,0.956],[0.383,0.975],[0.262,0.903],[0.15,0.8],[0.099,0.654],[0.058,0.502]]},
    },
    { key:'xl', flowers:51,
      side: {src:'assets/wraps/v2/powder_xl_side.webp',w:1,h:0.949,open:{cx:0.5,cy:0.327,rx:0.368,ry:0.193},tie:{x:0.501,y:0.785},outline:[[0.02,0.372],[0.066,0.228],[0.149,0.107],[0.256,0.022],[0.4,0.031],[0.544,0.039],[0.688,0.047],[0.825,0.068],[0.904,0.195],[0.982,0.323],[0.905,0.451],[0.828,0.579],[0.75,0.707],[0.673,0.835],[0.589,0.956],[0.451,0.968],[0.351,0.867],[0.268,0.743],[0.184,0.62],[0.1,0.496]]},
      top: {src:'assets/wraps/v2/powder_xl_top.webp',w:1,h:0.946,open:{cx:0.5,cy:0.5,r:0.3},outline:[[0.02,0.322],[0.123,0.212],[0.226,0.101],[0.341,0.024],[0.487,0.039],[0.633,0.054],[0.78,0.068],[0.871,0.161],[0.926,0.305],[0.98,0.449],[0.95,0.6],[0.92,0.752],[0.794,0.829],[0.664,0.902],[0.535,0.976],[0.406,0.913],[0.29,0.818],[0.174,0.722],[0.059,0.626],[0.036,0.476]]},
    },
  ] },
  white: { sizes: [
    { key:'s', flowers:9,
      side: {src:'assets/wraps/v2/white_s_side.webp',w:0.927,h:1,open:{cx:0.5,cy:0.327,rx:0.376,ry:0.174},tie:{x:0.497,y:0.764},outline:[[0.021,0.128],[0.167,0.069],[0.315,0.02],[0.474,0.025],[0.633,0.029],[0.78,0.072],[0.92,0.142],[0.977,0.257],[0.963,0.402],[0.88,0.527],[0.797,0.653],[0.714,0.779],[0.631,0.904],[0.51,0.98],[0.374,0.927],[0.294,0.799],[0.215,0.671],[0.136,0.544],[0.056,0.416],[0.027,0.275]]},
      top: {src:'assets/wraps/v2/white_s_top.webp',w:1,h:0.906,open:{cx:0.5,cy:0.5,r:0.286},outline:[[0.018,0.557],[0.038,0.397],[0.084,0.251],[0.192,0.14],[0.3,0.03],[0.446,0.025],[0.593,0.022],[0.727,0.055],[0.833,0.168],[0.938,0.281],[0.97,0.432],[0.979,0.594],[0.918,0.732],[0.826,0.859],[0.732,0.98],[0.586,0.959],[0.44,0.938],[0.294,0.918],[0.189,0.822],[0.103,0.69]]},
    },
    { key:'m', flowers:21,
      side: {src:'assets/wraps/v2/white_m_side.webp',w:1,h:0.915,open:{cx:0.5,cy:0.328,rx:0.38,ry:0.208},tie:{x:0.492,y:0.778},outline:[[0.02,0.341],[0.044,0.193],[0.163,0.111],[0.283,0.028],[0.42,0.045],[0.559,0.072],[0.698,0.1],[0.837,0.127],[0.948,0.187],[0.978,0.336],[0.897,0.462],[0.815,0.588],[0.734,0.714],[0.652,0.84],[0.569,0.964],[0.432,0.965],[0.346,0.844],[0.264,0.718],[0.182,0.593],[0.1,0.467]]},
      top: {src:'assets/wraps/v2/white_m_top.webp',w:1,h:0.895,open:{cx:0.501,cy:0.5,r:0.282},outline:[[0.02,0.451],[0.076,0.305],[0.145,0.172],[0.271,0.099],[0.398,0.026],[0.538,0.038],[0.679,0.058],[0.814,0.089],[0.887,0.225],[0.961,0.362],[0.957,0.511],[0.923,0.666],[0.856,0.796],[0.742,0.89],[0.619,0.965],[0.481,0.957],[0.345,0.908],[0.21,0.86],[0.128,0.745],[0.073,0.598]]},
    },
    { key:'l', flowers:35,
      side: {src:'assets/wraps/v2/white_l_side.webp',w:0.972,h:1,open:{cx:0.5,cy:0.327,rx:0.377,ry:0.182},tie:{x:0.488,y:0.778},outline:[[0.019,0.176],[0.149,0.102],[0.279,0.028],[0.427,0.028],[0.577,0.039],[0.728,0.05],[0.858,0.105],[0.969,0.204],[0.918,0.331],[0.847,0.46],[0.777,0.59],[0.706,0.719],[0.636,0.849],[0.554,0.967],[0.409,0.96],[0.332,0.841],[0.269,0.708],[0.206,0.575],[0.143,0.442],[0.08,0.309]]},
      top: {src:'assets/wraps/v2/white_l_top.webp',w:1,h:0.919,open:{cx:0.501,cy:0.5,r:0.291},outline:[[0.018,0.347],[0.106,0.224],[0.206,0.116],[0.334,0.044],[0.472,0.024],[0.616,0.031],[0.753,0.055],[0.86,0.159],[0.939,0.286],[0.977,0.431],[0.963,0.587],[0.921,0.727],[0.799,0.809],[0.677,0.89],[0.554,0.972],[0.416,0.947],[0.298,0.863],[0.191,0.759],[0.093,0.649],[0.055,0.498]]},
    },
    { key:'xl', flowers:51,
      side: {src:'assets/wraps/v2/white_xl_side.webp',w:0.982,h:1,open:{cx:0.501,cy:0.327,rx:0.38,ry:0.186},tie:{x:0.505,y:0.76},outline:[[0.019,0.4],[0.028,0.25],[0.096,0.133],[0.222,0.048],[0.366,0.025],[0.518,0.035],[0.671,0.046],[0.815,0.083],[0.947,0.158],[0.976,0.289],[0.947,0.432],[0.866,0.559],[0.785,0.687],[0.703,0.814],[0.622,0.941],[0.479,0.981],[0.362,0.896],[0.275,0.772],[0.189,0.648],[0.102,0.524]]},
      top: {src:'assets/wraps/v2/white_xl_top.webp',w:1,h:0.918,open:{cx:0.5,cy:0.5,r:0.29},outline:[[0.02,0.272],[0.121,0.162],[0.223,0.051],[0.357,0.024],[0.501,0.023],[0.645,0.021],[0.775,0.086],[0.895,0.166],[0.979,0.288],[0.953,0.442],[0.888,0.577],[0.797,0.698],[0.707,0.82],[0.614,0.94],[0.484,0.978],[0.356,0.931],[0.261,0.814],[0.171,0.692],[0.081,0.57],[0.034,0.428]]},
    },
  ] },
};
/* WRAP_VIEWS:end */
/* RIBBON_VIEWS:begin (tools/prep-wraps.mjs) */
const RIBBON_VIEWS = {
  satin: {src:'assets/ribbons/v2/satin.webp',w:0.996,h:1,knot:{x:0.499,y:0.308}},
  wine: {src:'assets/ribbons/v2/wine.webp',w:0.94,h:1,knot:{x:0.5,y:0.307}},
  sage: {src:'assets/ribbons/v2/sage.webp',w:1,h:0.842,knot:{x:0.5,y:0.309}},
  jute: {src:'assets/ribbons/v2/jute.webp',w:1,h:0.981,knot:{x:0.5,y:0.308}},
};
/* RIBBON_VIEWS:end */

const LIBRARY = {
  flowers: {
    rose_red:    {name:'Роза красная',      type:'rose',     pal:{base:'#B3122E',light:'#D23047',dark:'#6C0A1B'}, photo:{src:'assets/flowers/rose_red.png', cx:.53, cy:.34, w:.56, size:72}, cm:{head:7, height:50, tail:.85}, views:FLOWER_VIEWS.rose_red},
    rose_cream:  {name:'Роза кремовая',     type:'rose',     pal:{base:'#F1E2C6',light:'#FBF3E3',dark:'#BFA77C'}, photo:{src:'assets/flowers/rose_cream.png', cx:.51, cy:.34, w:.60, size:72}, cm:{head:7, height:50, tail:.85}, views:FLOWER_VIEWS.rose_cream},
    rose_powder: {name:'Роза пудровая',     type:'rose',     pal:{base:'#E4A3AE',light:'#F1C4CB',dark:'#B26A78'}, photo:{src:'assets/flowers/rose_powder.png', cx:.51, cy:.29, w:.58, size:72}, cm:{head:7, height:50, tail:.85}, views:FLOWER_VIEWS.rose_powder},
    rose_white:  {name:'Роза белая',        type:'rose',     pal:{base:'#F4F1EA',light:'#FFFFFF',dark:'#CFC8B8'}, photo:{src:'assets/flowers/rose_white.png', cx:.58, cy:.47, w:.82, size:72}, cm:{head:7, height:50, tail:.85}, views:FLOWER_VIEWS.rose_white},
    rose_spray:  {name:'Роза кустовая',     type:'rose',     pal:{base:'#F2B5BC',light:'#F9D3D7',dark:'#C17C86'}, scale:.85, tier:1, photo:{src:'assets/flowers/rose_spray.png', cx:.45, cy:.45, w:.80, size:88}, cm:{head:4, height:40, spray:7, tail:.6}, views:FLOWER_VIEWS.rose_spray},
    peony_pink:  {name:'Пион розовый',      type:'peony',    pal:{base:'#E57CA1',light:'#F2A8C2',dark:'#B04B74'}, scale:1.15, photo:{src:'assets/flowers/peony_pink.png', cx:.50, cy:.34, w:.59, size:80}, cm:{head:12, height:45, tail:.85}, views:FLOWER_VIEWS.peony_pink},
    peony_white: {name:'Пион белый',        type:'peony',    pal:{base:'#F2EAEC',light:'#FFFFFF',dark:'#C7B8BE'}, scale:1.15, photo:{src:'assets/flowers/peony_white.png', cx:.50, cy:.52, w:.55, size:80}, cm:{head:12, height:45, tail:.85}, views:FLOWER_VIEWS.peony_white},
    hydrangea_blue:{name:'Гортензия голубая', type:'peony',  pal:{base:'#8DB4DE',light:'#B9D3EE',dark:'#5A82AE'}, scale:1.3, photo:{src:'assets/flowers/hydrangea_blue.png', cx:.50, cy:.49, w:.68, size:96}, cm:{head:18, height:45, tail:.85}, views:FLOWER_VIEWS.hydrangea_blue},
    tulip_yellow:{name:'Тюльпан жёлтый',    type:'tulip',    pal:{base:'#F0BE2C',light:'#F8D96A',dark:'#B9880B'}, photo:{src:'assets/flowers/tulip_yellow.png', cx:.49, cy:.27, w:.29, size:38}, cm:{head:4, height:40, tail:.6}, views:FLOWER_VIEWS.tulip_yellow},
    tulip_lilac: {name:'Тюльпан сиреневый', type:'tulip',    pal:{base:'#A57AC8',light:'#C3A1DE',dark:'#6F4B92'}, cm:{head:4, height:40, tail:.6}, views:FLOWER_VIEWS.tulip_lilac},
    sunflower:   {name:'Подсолнух',         type:'sunflower', scale:1.1, cm:{head:12, height:55, tail:.85}, views:FLOWER_VIEWS.sunflower},
    daisy:       {name:'Ромашка',           type:'daisy',     scale:.85, tier:1, cm:{head:4, height:40, tail:.6}, views:FLOWER_VIEWS.daisy},
    chrysanthemum:{name:'Хризантема',        type:'daisy',    scale:1.1, photo:{src:'assets/flowers/chrysanthemum.png', cx:.52, cy:.41, w:.78, size:76}, cm:{head:8, height:50, tail:.85}, views:FLOWER_VIEWS.chrysanthemum},
    lavender:    {name:'Лаванда',           type:'lavender',  tier:2, filler:true, cm:{head:2, height:40, spray:5, tail:.6}, views:FLOWER_VIEWS.lavender},
    eucalyptus:  {name:'Эвкалипт',          type:'eucalyptus',scale:1.1, tier:2, filler:true, photo:{src:'assets/flowers/eucalyptus.png', cx:.50, cy:.40, w:.40, size:56}, cm:{head:5, height:50, tail:.85}, views:FLOWER_VIEWS.eucalyptus},
    gypsophila:  {name:'Гипсофила',         type:'gypsophila',tier:2, filler:true, cm:{head:1, height:45, spray:5, tail:.6}, views:FLOWER_VIEWS.gypsophila},
    leaf_pitt:   {name:'Листья (питтоспорум)', type:'eucalyptus', tier:2, filler:true, cm:{head:5, height:45, tail:.85}, views:FLOWER_VIEWS.leaf_pitt},
  },
  /* texture: kraft | paper | felt, sets the paper grain in js/wrap.js */
  wraps: {
    kraft:   {name:'Крафт',         front:'#C8A276', side:'#B08856', back:'#A07A4B', texture:'kraft', views:WRAP_VIEWS.kraft},
    white:   {name:'Белый матовый', front:'#F5F3EF', side:'#E1DCD3', back:'#D3CDC2', texture:'paper', views:WRAP_VIEWS.white},
    powder:  {name:'Пудровый фетр', front:'#EBC9C7', side:'#D9ACA9', back:'#C99896', texture:'felt', views:WRAP_VIEWS.powder},
    graphite:{name:'Графит',        front:'#43484E', side:'#33373C', back:'#282B2F', texture:'paper', views:WRAP_VIEWS.graphite},
    none:    {name:'Без упаковки'},
  },
  ribbons: {
    satin: {name:'Атлас белый', color:'#F7F4EE', dark:'#D8D1C4', views:RIBBON_VIEWS.satin},
    wine:  {name:'Бордо',       color:'#7A1F33', dark:'#561221', views:RIBBON_VIEWS.wine},
    sage:  {name:'Шалфей',      color:'#8DA58F', dark:'#667F69', views:RIBBON_VIEWS.sage},
    jute:  {name:'Джут',        color:'#B99868', dark:'#8E7145', matte:true, views:RIBBON_VIEWS.jute},   // twine has no satin sheen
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
