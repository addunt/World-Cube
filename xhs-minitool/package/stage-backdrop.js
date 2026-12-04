"use strict";

/* Stage backdrops in the same procedural, faceted language as the cube habitats.
   Palettes are taken from ground-surfaces.js, ground-eastern/fantasy/civilizations.js,
   and the snow/cabin/pine inks in ground-natural.js. Full-resolution static paint, then a backdrop-only blur and a pale cream wash. */
(function (global) {
  var canvas = null;
  var scratch = null;
  var blurTmp = null;
  var lastKey = "";
  var lastW = 0;
  var lastH = 0;
  var lastDpr = 0;

  // Soft recede: blur + pale cream wash on this canvas only (never on the cube / UI).
  var BLUR_CSS_PX = 10;
  var FILL = {
    title: [244, 242, 236],
    natural: [242, 244, 238],
    eastern: [244, 243, 236],
    fantasy: [236, 236, 244],
    civilizations: [246, 242, 234],
    original: [244, 242, 236]
  };
  // Screen-composite lift so the still-dark scenery reads as pale ink, not mid-gray mud.
  var LIFT_RGB = {
    title: [196, 196, 188],
    natural: [188, 198, 192],
    eastern: [196, 196, 186],
    fantasy: [186, 186, 198],
    civilizations: [200, 194, 184],
    original: [194, 198, 192]
  };
  var VEIL_RGB = {
    title: [250, 248, 242],
    natural: [248, 250, 244],
    eastern: [250, 248, 240],
    fantasy: [242, 242, 250],
    civilizations: [252, 248, 240],
    original: [250, 248, 242]
  };
  var VEIL_ALPHA = {
    title: 0.42,
    natural: 0.42,
    eastern: 0.42,
    fantasy: 0.40,
    civilizations: 0.42,
    original: 0.42
  };
  function clamp(n, a, b) {
    if (n < a) return a;
    if (n > b) return b;
    return n;
  }
  function mix(a, b, t) {
    t = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function shade(c, f) {
    return [clamp(c[0] * f, 0, 255), clamp(c[1] * f, 0, 255), clamp(c[2] * f, 0, 255)];
  }
  function rgb(c) {
    return "rgb(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + ")";
  }
  function rgba(c, a) {
    return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")";
  }
  function hex(h) {
    h = h.charAt(0) === "#" ? h.slice(1) : h;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function hash(i, j) {
    var n = Math.imul(i + 137 | 0, 1597334677) ^ Math.imul(j + 391 | 0, 3812015801);
    return (Math.imul(n ^ n >>> 16, 2246822519) >>> 0) / 4294967296;
  }
  function fade(x) {
    return x * x * (3 - 2 * x);
  }
  function field(x, y, k) {
    var u = x * k + 24.73,
      v = y * k + 37.26;
    var i = Math.floor(u),
      j = Math.floor(v),
      a = fade(u - i),
      b = fade(v - j);
    return (1 - a) * ((1 - b) * hash(i, j) + b * hash(i, j + 1)) + a * ((1 - b) * hash(i + 1, j) + b * hash(i + 1, j + 1));
  }
  function rnd(seed, n) {
    return hash(seed * 17 + n | 0, seed + n * 13);
  }
  function airMix(c, air, dist) {
    return mix(c, air, clamp(dist, 0, 0.72));
  }

  // Habitat / ground palettes (RGB), extracted from the suite sources.
  var SNOW = {
    light: hex("#eaf5f2"),
    mid: hex("#b7d2dc"),
    dark: hex("#6e8a99"),
    snow: hex("#f4f7ef"),
    snow2: hex("#c4dce3"),
    rock: hex("#657f88"),
    water: hex("#76c0b1"),
    waterDeep: hex("#4d9a99"),
    pineA: hex("#3c6266"),
    pineB: hex("#587c7c"),
    pineC: hex("#93b4b5"),
    trunk: hex("#655f58"),
    wood: hex("#654d42"),
    window: hex("#efc984")
  };
  var LAND = {
    bambooA: [53, 94, 60],
    bambooB: [131, 161, 99],
    islandA: [104, 147, 83],
    islandB: [184, 200, 125],
    fireflyA: [76, 91, 54],
    fireflyB: [125, 135, 78]
  };
  var EAST = {
    paper: hex("#ecf0e7"),
    pale: hex("#b4cbd8"),
    mist: hex("#91b0bc"),
    liLight: hex("#9ba17a"),
    liMid: hex("#4f7665"),
    liDark: hex("#204b52"),
    teaLight: hex("#8ca682"),
    teaMid: hex("#648147"),
    teaDark: hex("#365b36"),
    water: hex("#6c9e99"),
    waterDeep: hex("#23575c"),
    terraceA: hex("#aabd70"),
    terraceB: hex("#6b8e4c"),
    wall: hex("#d5d3b8"),
    roof: hex("#536166"),
    post: hex("#685b45")
  };
  var FANT = {
    night: hex("#282d50"),
    mid: hex("#373351"),
    deep: hex("#203d57"),
    aurora: hex("#407d91"),
    spring: hex("#498289"),
    veil: hex("#60748e"),
    cap: hex("#57516b"),
    iceL: hex("#dde5df"),
    iceM: hex("#96b2c6"),
    iceD: hex("#6c9ba9"),
    crystal: hex("#556a7d"),
    gold: hex("#efc984")
  };
  var CIV = {
    dust: hex("#bd8d60"),
    sand: hex("#e0bf87"),
    stoneA: hex("#776e60"),
    stoneB: hex("#b5aa8c"),
    farmA: hex("#798855"),
    farmB: hex("#c3ba73"),
    canal: hex("#2b707d"),
    canalL: hex("#78a99e"),
    mine: hex("#50565a"),
    mineL: hex("#8d8b7b"),
    wall: hex("#d0b890"),
    roof: hex("#66594e"),
    window: hex("#e0bf87")
  };
  var ORIG = {
    greenA: [89, 101, 57],
    greenB: [161, 144, 76],
    sand: [195, 158, 109],
    wet: [51, 110, 127],
    wetL: [99, 158, 156],
    glint: [228, 185, 125],
    cabin: [168, 140, 92],
    roof: [74, 58, 44],
    pineA: [55, 86, 61],
    pineB: [129, 130, 75]
  };
  function sky(ctx, w, h, stops) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    var i;
    for (i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], rgb(stops[i][1]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  function poly(ctx, pts, color) {
    if (!pts || pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    var i;
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = typeof color === "string" ? color : rgb(color);
    ctx.fill();
  }
  function oval(ctx, x, y, rx, ry, color, n) {
    n = n || 10;
    var pts = [],
      i,
      a;
    for (i = 0; i < n; i++) {
      a = Math.PI * 2 * i / n;
      pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
    }
    poly(ctx, pts, color);
  }
  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = typeof color === "string" ? color : rgb(color);
    ctx.fillRect(x, y, w, h);
  }
  function grit(ctx, w, h, amount) {
    var cw = Math.max(64, Math.floor(w / 6));
    var ch = Math.max(96, Math.floor(h / 6));
    var off = document.createElement("canvas");
    off.width = cw;
    off.height = ch;
    var octx = off.getContext("2d");
    var img = octx.createImageData(cw, ch);
    var i, j, k, n, a;
    for (j = 0; j < ch; j++) {
      for (i = 0; i < cw; i++) {
        n = (hash(i, j) - 0.5) * 2;
        a = Math.abs(n) * amount * 255;
        k = (j * cw + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = n > 0 ? 255 : 0;
        img.data[k + 3] = a;
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.drawImage(off, 0, 0, w, h);
  }
  function massif(ctx, cx, yBase, yTop, hw, pal, dist, seed, air) {
    var t = dist * 0.52;
    var light = airMix(pal.light, air, t);
    var mid = airMix(pal.mid, air, t);
    var dark = airMix(pal.dark, air, t);
    var snow = pal.snow ? airMix(pal.snow, air, t * 0.55) : null;
    var s = seed + (cx | 0) + (yTop | 0);
    var ht = yBase - yTop;
    // A short crest instead of a needle tip; wider feet so the body is a mass, not a spike.
    var tipLX = cx - hw * (0.10 + hash(s, 1) * 0.08);
    var tipLY = yTop + ht * (0.04 + hash(s, 2) * 0.04);
    var tipRX = cx + hw * (0.08 + hash(s, 3) * 0.08);
    var tipRY = yTop;
    var lsX = cx - hw * (0.52 + hash(s, 4) * 0.14);
    var lsY = yTop + ht * (0.38 + hash(s, 5) * 0.1);
    var rsX = cx + hw * (0.48 + hash(s, 6) * 0.14);
    var rsY = yTop + ht * (0.36 + hash(s, 7) * 0.1);
    var lfX = cx - hw * 1.08;
    var rfX = cx + hw * 1.08;
    var footX = cx + (hash(s, 8) - 0.5) * hw * 0.2;
    var shX = cx - hw * (0.72 + hash(s, 9) * 0.12);
    var shY = yTop + ht * (0.55 + hash(s, 10) * 0.1);
    var shW = hw * (0.38 + hash(s, 11) * 0.12);
    poly(ctx, [[lfX, yBase], [lsX, lsY], [footX, yBase]], shade(light, 0.9));
    poly(ctx, [[lsX, lsY], [tipLX, tipLY], [tipRX, tipRY], [footX, yBase]], light);
    poly(ctx, [[tipLX, tipLY], [tipRX, tipRY], [rsX, rsY]], shade(light, 1.05));
    poly(ctx, [[tipRX, tipRY], [rsX, rsY], [footX, yBase]], mid);
    poly(ctx, [[rsX, rsY], [rfX, yBase], [footX, yBase]], dark);
    // Secondary shoulder so the silhouette is a range, not one triangle.
    poly(ctx, [[lfX, yBase], [shX - shW, yBase], [shX, shY], [lsX, lsY]], shade(light, 0.84));
    poly(ctx, [[shX, shY], [lsX, lsY], [footX, yBase], [shX + shW * 0.4, yBase]], mid);
    if (snow) {
      var cap = ht * 0.16;
      poly(ctx, [[tipLX, tipLY], [tipRX, tipRY], [tipRX - hw * 0.02, tipRY + cap], [tipLX - hw * 0.12, tipLY + cap]], snow);
      poly(ctx, [[tipRX, tipRY], [tipRX + hw * 0.12, tipRY + cap * 0.85], [rsX, rsY + cap * 0.2], [tipRX - hw * 0.02, tipRY + cap]], shade(snow, 0.84));
    }
  }
  function mound(ctx, x, y, rx, ry, light, dark, n) {
    n = n || 8;
    var i,
      a0,
      a1,
      ptsL = [[x, y]],
      ptsR = [[x, y]];
    for (i = 0; i <= n; i++) {
      a0 = Math.PI + Math.PI * i / n;
      var px = x + Math.cos(a0) * rx,
        py = y + Math.sin(a0) * ry;
      if (i <= n / 2) ptsL.push([px, py]);
      if (i >= n / 2) ptsR.push([px, py]);
    }
    ptsL.push([x + rx, y]);
    poly(ctx, ptsL, light);
    poly(ctx, ptsR, dark);
  }
  function pineCrafted(ctx, x, y, h, pal, dist, air, snow) {
    var t = dist * 0.45;
    var a = airMix(pal.a, air, t);
    var b = airMix(pal.b, air, t);
    var trunk = pal.trunk || SNOW.trunk;
    var tw = Math.max(1.1, h * 0.06);
    var layers = 4,
      i,
      top,
      wid,
      bot,
      split;
    // Layered triangular crowns with a light/shadow split — the same evergreen
    // vocabulary as the cube pines, not stacked oval mounds.
    rect(ctx, x - tw * 0.45, y - h * 0.12, tw, h * 0.12, trunk);
    for (i = 0; i < layers; i++) {
      top = y - h + h * (0.04 + 0.18 * i);
      wid = h * (0.16 + i * 0.13);
      bot = Math.min(y - h * 0.04, top + h * (0.36 + i * 0.02));
      split = x + wid * 0.12;
      poly(ctx, [[x, top], [split, bot], [x - wid, bot]], i % 2 ? b : a);
      poly(ctx, [[x, top], [x + wid, bot], [split, bot]], shade(i % 2 ? a : b, 0.78));
    }
    if (snow) {
      var st = y - h * 0.98;
      var sw = h * 0.1;
      var sb = st + h * 0.16;
      poly(ctx, [[x, st], [x + sw * 0.2, sb], [x - sw, sb]], airMix(SNOW.snow, air, t * 0.5));
      poly(ctx, [[x, st], [x + sw, sb], [x + sw * 0.2, sb]], airMix(SNOW.snow2, air, t * 0.5));
    }
  }
  function pineRow(ctx, w, y, count, size, pal, dist, air, seed, snowChance) {
    var i, x, hh, dy, hasSnow;
    for (i = 0; i < count; i++) {
      x = w * ((i + 0.12 + rnd(seed, i) * 0.76) / count);
      hh = size * (0.62 + rnd(seed, i + 20) * 0.7);
      dy = (rnd(seed, i + 40) - 0.5) * size * 0.2;
      hasSnow = snowChance && rnd(seed, i + 60) < snowChance;
      pineCrafted(ctx, x, y + dy, hh, pal, dist, air, hasSnow);
    }
  }
  function cloud(ctx, x, y, rx, ry, light, dark, alpha, seed) {
    var i, dx, dy, rxx, ryy;
    for (i = 0; i < 4; i++) {
      dx = (rnd(seed, i) - 0.5) * rx * 1.2;
      dy = (rnd(seed, i + 8) - 0.5) * ry * 0.7;
      rxx = rx * (0.45 + rnd(seed, i + 16) * 0.5);
      ryy = ry * (0.55 + rnd(seed, i + 24) * 0.4);
      oval(ctx, x + dx, y + dy, rxx, ryy, rgba(i % 2 ? light : dark, alpha), 10);
    }
  }
  function moonCrafted(ctx, x, y, r, light, mid, dark) {
    oval(ctx, x, y, r * 1.55, r * 1.55, rgba(light, 0.08), 12);
    oval(ctx, x, y, r * 1.28, r * 1.28, rgba(light, 0.1), 12);
    // Faceted body: cap, mid split, lower, plus crater planes.
    oval(ctx, x, y, r, r, mid, 12);
    oval(ctx, x - r * 0.16, y - r * 0.18, r * 0.82, r * 0.82, light, 12);
    poly(ctx, [[x + r * 0.22, y - r * 0.7], [x + r * 0.72, y - r * 0.28], [x + r * 0.6, y + r * 0.05], [x + r * 0.18, y - r * 0.05]], shade(mid, 0.9));
    poly(ctx, [[x + r * 0.2, y + r * 0.02], [x + r * 0.62, y + r * 0.08], [x + r * 0.48, y + r * 0.55], [x + r * 0.05, y + r * 0.4]], shade(mid, 0.8));
    poly(ctx, [[x + r * 0.05, y + r * 0.4], [x + r * 0.48, y + r * 0.55], [x + r * 0.2, y + r * 0.78], [x - r * 0.15, y + r * 0.62]], dark);
    oval(ctx, x - r * 0.22, y - r * 0.08, r * 0.2, r * 0.16, shade(mid, 0.9), 8);
    oval(ctx, x - r * 0.28, y - r * 0.12, r * 0.12, r * 0.1, shade(light, 0.92), 8);
    oval(ctx, x + r * 0.12, y + r * 0.22, r * 0.16, r * 0.12, shade(dark, 1.08), 8);
    oval(ctx, x + r * 0.08, y + r * 0.18, r * 0.08, r * 0.06, shade(mid, 0.95), 8);
    oval(ctx, x + r * 0.28, y - r * 0.22, r * 0.11, r * 0.09, shade(mid, 0.84), 8);
  }
  function star(ctx, x, y, r, color) {
    poly(ctx, [[x, y - r], [x + r * 0.28, y], [x, y + r], [x - r * 0.28, y]], color);
  }
  function starField(ctx, w, h, count, yMax, seed, color) {
    var i, x, y, r, a;
    for (i = 0; i < count; i++) {
      x = w * rnd(seed, i);
      y = h * yMax * rnd(seed, i + 80);
      r = (0.5 + rnd(seed, i + 160) * 2.2) * (h / 844);
      a = 0.28 + rnd(seed, i + 240) * 0.62;
      star(ctx, x, y, r, rgba(color, a));
    }
  }
  function milkyWay(ctx, w, h, seed, color) {
    var i, x, y, u;
    for (i = 0; i < 90; i++) {
      u = rnd(seed, i);
      x = w * (0.15 + u * 0.7) + (rnd(seed, i + 3) - 0.5) * w * 0.12;
      y = h * (0.06 + u * 0.34) + (rnd(seed, i + 7) - 0.5) * h * 0.06;
      oval(ctx, x, y, 1.2 + rnd(seed, i + 11) * 2.2, 0.8 + rnd(seed, i + 13) * 1.4, rgba(color, 0.08 + rnd(seed, i) * 0.12), 8);
    }
  }
  function house(ctx, x, y, bw, bh, wall, roof, window, snowRoof) {
    rect(ctx, x - bw * 0.5, y - bh, bw, bh, wall);
    poly(ctx, [[x - bw * 0.62, y - bh], [x, y - bh - bh * 0.55], [x + bw * 0.62, y - bh]], roof);
    if (snowRoof) poly(ctx, [[x - bw * 0.5, y - bh - bh * 0.08], [x, y - bh - bh * 0.55], [x + bw * 0.5, y - bh - bh * 0.08]], snowRoof);
    if (window) rect(ctx, x - bw * 0.14, y - bh * 0.62, bw * 0.28, bh * 0.28, window);
  }
  function pavilion(ctx, x, y, s, wall, roof, post) {
    var w = s,
      h = s * 0.7;
    rect(ctx, x - w * 0.42, y - h * 0.15, w * 0.08, h * 0.15, post);
    rect(ctx, x + w * 0.34, y - h * 0.15, w * 0.08, h * 0.15, post);
    rect(ctx, x - w * 0.38, y - h * 0.7, w * 0.76, h * 0.42, wall);
    poly(ctx, [[x - w * 0.62, y - h * 0.66], [x, y - h * 1.12], [x + w * 0.62, y - h * 0.66]], roof);
    poly(ctx, [[x - w * 0.5, y - h * 0.66], [x, y - h * 0.86], [x + w * 0.5, y - h * 0.66]], shade(roof, 1.2));
  }
  function roofStack(ctx, x, y, w, stories, wall, roof) {
    var i, ww, hh, yy;
    hh = w * 0.28;
    for (i = 0; i < stories; i++) {
      ww = w * (1 - i * 0.18);
      yy = y - i * (hh + ww * 0.16);
      rect(ctx, x - ww * 0.5, yy - hh, ww, hh, shade(wall, 1 - i * 0.06));
      poly(ctx, [[x - ww * 0.62, yy - hh], [x, yy - hh - ww * 0.22], [x + ww * 0.62, yy - hh]], roof);
    }
  }
  function glow(ctx, x, y, rx, ry, color, alpha) {
    oval(ctx, x, y, rx, ry, rgba(color, alpha), 14);
    oval(ctx, x, y, rx * 0.55, ry * 0.55, rgba(color, alpha * 0.7), 12);
  }
  function waterBand(ctx, w, y0, y1, deep, lit, glint) {
    poly(ctx, [[0, y0], [w, y0 + (y1 - y0) * 0.08], [w, y1], [0, y1]], deep);
    poly(ctx, [[0, y0 + (y1 - y0) * 0.18], [w, y0 + (y1 - y0) * 0.06], [w, y0 + (y1 - y0) * 0.4], [0, y0 + (y1 - y0) * 0.52]], lit);
    if (glint) poly(ctx, [[w * 0.22, y0 + (y1 - y0) * 0.28], [w * 0.72, y0 + (y1 - y0) * 0.18], [w * 0.74, y0 + (y1 - y0) * 0.24], [w * 0.24, y0 + (y1 - y0) * 0.35]], rgba(glint, 0.28));
  }
  function river(ctx, pts, width, deep, lit) {
    var i, a, c, dx, dy, d, ox, oy, w0, w1;
    for (i = 0; i < pts.length - 1; i++) {
      a = pts[i];
      c = pts[i + 1];
      dx = c[0] - a[0];
      dy = c[1] - a[1];
      d = Math.hypot(dx, dy) || 1;
      ox = -dy / d;
      oy = dx / d;
      w0 = width * (0.7 + i * 0.12);
      w1 = width * (0.8 + (i + 1) * 0.12);
      poly(ctx, [[a[0] - ox * w0, a[1] - oy * w0], [c[0] - ox * w1, c[1] - oy * w1], [c[0] + ox * w1, c[1] + oy * w1], [a[0] + ox * w0, a[1] + oy * w0]], i % 2 ? lit : deep);
    }
  }

  // A luminous, still-beautiful pocket of air where the cube floats — not a dark well.
  function airPocket(ctx, w, h, color, alpha) {
    oval(ctx, w * 0.5, h * 0.42, w * 0.46, h * 0.2, rgba(color, alpha), 14);
    oval(ctx, w * 0.5, h * 0.4, w * 0.28, h * 0.12, rgba(color, alpha * 0.55), 12);
  }
  function paintTitle(ctx, w, h) {
    var air = [18, 28, 40];
    sky(ctx, w, h, [[0, [12, 16, 28]], [0.38, [18, 30, 44]], [0.68, [24, 40, 48]], [1, [16, 28, 32]]]);
    milkyWay(ctx, w, h, 3, [220, 226, 230]);
    starField(ctx, w, h, 90, 0.62, 5, [236, 238, 232]);
    cloud(ctx, w * 0.22, h * 0.2, w * 0.16, h * 0.03, [60, 78, 92], [36, 50, 62], 0.22, 11);
    cloud(ctx, w * 0.7, h * 0.28, w * 0.2, h * 0.035, [70, 88, 100], [40, 54, 66], 0.16, 17);
    moonCrafted(ctx, w * 0.78, h * 0.15, h * 0.055, [236, 230, 210], [186, 184, 168], [128, 128, 118]);
    // Distant alpine night ridge, real snow facets mixed toward night air.
    var pal = {
      light: SNOW.mid,
      mid: SNOW.dark,
      dark: SNOW.rock,
      snow: SNOW.snow
    };
    massif(ctx, w * 0.16, h * 0.9, h * 0.62, w * 0.28, pal, 0.62, 21, air);
    massif(ctx, w * 0.48, h * 0.92, h * 0.7, w * 0.3, pal, 0.7, 27, air);
    massif(ctx, w * 0.84, h * 0.9, h * 0.64, w * 0.26, pal, 0.58, 33, air);
    massif(ctx, w * 0.34, h * 0.94, h * 0.78, w * 0.22, {
      light: SNOW.dark,
      mid: SNOW.rock,
      dark: shade(SNOW.rock, 0.75),
      snow: SNOW.snow2
    }, 0.4, 39, air);
    var pinePal = {
      a: SNOW.pineA,
      b: SNOW.pineB,
      c: SNOW.pineC,
      trunk: SNOW.trunk
    };
    pineRow(ctx, w, h * 0.94, 11, h * 0.09, pinePal, 0.35, air, 44, 0.45);
    house(ctx, w * 0.18, h * 0.9, w * 0.07, h * 0.035, SNOW.wood, SNOW.rock, SNOW.window, SNOW.snow);
    glow(ctx, w * 0.5, h * 0.72, w * 0.4, h * 0.08, [40, 70, 78], 0.1);
  }
  function paintNatural(ctx, w, h) {
    var air = [186, 200, 204];
    sky(ctx, w, h, [[0, [18, 32, 46]], [0.28, [58, 90, 112]], [0.5, [196, 174, 140]], [0.7, [214, 206, 186]], [1, [46, 70, 68]]]);
    // Dawn glow in the mountain pass — the cube's air, still part of the landscape.
    glow(ctx, w * 0.5, h * 0.36, w * 0.42, h * 0.16, [236, 210, 160], 0.28);
    glow(ctx, w * 0.5, h * 0.38, w * 0.22, h * 0.08, [255, 236, 200], 0.16);
    cloud(ctx, w * 0.2, h * 0.18, w * 0.18, h * 0.028, [220, 226, 228], [170, 186, 196], 0.22, 8);
    cloud(ctx, w * 0.82, h * 0.22, w * 0.16, h * 0.025, [226, 220, 210], [180, 176, 168], 0.18, 12);
    var far = {
      light: SNOW.light,
      mid: SNOW.mid,
      dark: SNOW.dark,
      snow: SNOW.snow
    };
    massif(ctx, w * 0.1, h * 0.4, h * 0.16, w * 0.34, far, 0.62, 51, air);
    massif(ctx, w * 0.36, h * 0.4, h * 0.22, w * 0.26, far, 0.7, 57, air);
    massif(ctx, w * 0.66, h * 0.4, h * 0.2, w * 0.28, far, 0.66, 63, air);
    massif(ctx, w * 0.92, h * 0.4, h * 0.15, w * 0.32, far, 0.58, 69, air);
    // Low far slope in the pass, so the pocket is a distant valley, not a hole.
    massif(ctx, w * 0.5, h * 0.42, h * 0.32, w * 0.3, {
      light: SNOW.mid,
      mid: SNOW.dark,
      dark: SNOW.rock,
      snow: SNOW.snow2
    }, 0.78, 73, air);
    glow(ctx, w * 0.5, h * 0.4, w * 0.34, h * 0.07, [232, 220, 190], 0.14);
    var midPal = {
      light: mix(SNOW.mid, LAND.islandA, 0.25),
      mid: SNOW.dark,
      dark: SNOW.rock,
      snow: SNOW.snow2
    };
    massif(ctx, w * 0.0, h * 0.7, h * 0.42, w * 0.22, midPal, 0.4, 81, air);
    massif(ctx, w * 1.0, h * 0.7, h * 0.44, w * 0.24, midPal, 0.42, 87, air);
    // Distant valley water glint under the pass.
    river(ctx, [[w * 0.42, h * 0.44], [w * 0.48, h * 0.52], [w * 0.46, h * 0.62], [w * 0.52, h * 0.72]], w * 0.025, airMix(SNOW.waterDeep, air, 0.35), airMix(SNOW.water, air, 0.25));
    var farPine = {
      a: SNOW.pineA,
      b: SNOW.pineB,
      c: SNOW.pineC,
      trunk: SNOW.trunk
    };
    pineRow(ctx, w, h * 0.58, 16, h * 0.055, farPine, 0.55, air, 91, 0.35);
    airPocket(ctx, w, h, [230, 222, 200], 0.1);
    var nearPine = {
      a: shade(SNOW.pineA, 0.85),
      b: shade(SNOW.pineB, 0.9),
      c: SNOW.pineC,
      trunk: SNOW.trunk
    };
    pineRow(ctx, w, h * 0.96, 12, h * 0.13, nearPine, 0.18, air, 99, 0.4);
    pineRow(ctx, w, h * 0.9, 9, h * 0.08, farPine, 0.3, air, 107, 0.3);
  }
  function paintEastern(ctx, w, h) {
    var air = [220, 226, 220];
    sky(ctx, w, h, [[0, [22, 32, 36]], [0.3, [48, 66, 68]], [0.55, [140, 154, 148]], [0.78, [214, 220, 210]], [1, [70, 86, 82]]]);
    // Layered far pale karst (zentemple inks).
    var far = {
      light: mix(EAST.liLight, EAST.pale, 0.4),
      mid: mix(EAST.liMid, EAST.mist, 0.35),
      dark: EAST.liMid,
      snow: null
    };
    massif(ctx, w * 0.08, h * 0.42, h * 0.2, w * 0.24, far, 0.55, 121, air);
    massif(ctx, w * 0.3, h * 0.42, h * 0.24, w * 0.2, far, 0.62, 127, air);
    massif(ctx, w * 0.7, h * 0.42, h * 0.22, w * 0.22, far, 0.6, 133, air);
    massif(ctx, w * 0.92, h * 0.42, h * 0.18, w * 0.26, far, 0.52, 139, air);
    massif(ctx, w * 0.5, h * 0.42, h * 0.3, w * 0.22, far, 0.72, 145, air);
    oval(ctx, w * 0.5, h * 0.4, w * 0.7, h * 0.06, rgba(EAST.paper, 0.28), 12);
    // Mid ink mountains (li_river), sides, leaving the pass open.
    var mid = {
      light: EAST.liLight,
      mid: EAST.liMid,
      dark: EAST.liDark,
      snow: null
    };
    massif(ctx, w * 0.04, h * 0.62, h * 0.3, w * 0.22, mid, 0.32, 151, air);
    massif(ctx, w * 0.22, h * 0.6, h * 0.34, w * 0.18, mid, 0.36, 157, air);
    massif(ctx, w * 0.86, h * 0.6, h * 0.28, w * 0.22, mid, 0.3, 163, air);
    massif(ctx, w * 0.98, h * 0.64, h * 0.36, w * 0.2, mid, 0.34, 169, air);
    oval(ctx, w * 0.5, h * 0.58, w * 0.72, h * 0.055, rgba(EAST.paper, 0.22), 12);
    // River through the valley.
    river(ctx, [[w * 0.48, h * 0.44], [w * 0.42, h * 0.56], [w * 0.52, h * 0.68], [w * 0.46, h * 0.82], [w * 0.55, h * 0.96]], w * 0.03, EAST.waterDeep, EAST.water);
    oval(ctx, w * 0.5, h * 0.72, w * 0.6, h * 0.05, rgba(EAST.paper, 0.16), 12);
    var tea = {
      light: EAST.teaLight,
      mid: EAST.teaMid,
      dark: EAST.teaDark,
      snow: null
    };
    massif(ctx, w * -0.02, h * 0.96, h * 0.7, w * 0.2, tea, 0.15, 175, air);
    massif(ctx, w * 1.02, h * 0.96, h * 0.68, w * 0.22, tea, 0.16, 181, air);
    var pinePal = {
      a: EAST.teaDark,
      b: EAST.teaMid,
      c: EAST.teaLight,
      trunk: EAST.post
    };
    pineRow(ctx, w, h * 0.62, 8, h * 0.05, pinePal, 0.45, air, 187, 0);
    pavilion(ctx, w * 0.8, h * 0.58, w * 0.07, EAST.wall, EAST.roof, EAST.post);
    pavilion(ctx, w * 0.16, h * 0.7, w * 0.055, EAST.wall, EAST.roof, EAST.post);
    airPocket(ctx, w, h, EAST.paper, 0.12);
    pineRow(ctx, w, h * 0.96, 10, h * 0.1, pinePal, 0.12, air, 193, 0);
    pineCrafted(ctx, w * 0.78, h * 0.92, h * 0.12, pinePal, 0.1, air, false);
  }
  function paintFantasy(ctx, w, h) {
    var air = [48, 56, 88];
    sky(ctx, w, h, [[0, [14, 12, 28]], [0.35, [40, 32, 70]], [0.62, [32, 50, 72]], [1, [16, 24, 40]]]);
    // Quiet aurora facets, designed planes, not neon smear.
    poly(ctx, [[0, h * 0.22], [w * 0.18, h * 0.04], [w * 0.36, h * 0.2], [w * 0.2, h * 0.36]], rgba(FANT.aurora, 0.2));
    poly(ctx, [[w * 0.28, h * 0.18], [w * 0.5, 0], [w * 0.66, h * 0.16], [w * 0.48, h * 0.32]], rgba(FANT.spring, 0.16));
    poly(ctx, [[w * 0.6, h * 0.14], [w * 0.82, h * 0.02], [w, h * 0.18], [w * 0.78, h * 0.3]], rgba(FANT.veil, 0.14));
    milkyWay(ctx, w, h, 41, [230, 228, 240]);
    starField(ctx, w, h, 110, 0.7, 43, [236, 234, 244]);
    var i, x, y;
    for (i = 0; i < 14; i++) {
      x = w * rnd(44, i);
      y = h * 0.45 * rnd(44, i + 20);
      star(ctx, x, y, 1.6 + rnd(44, i + 40) * 2.0, rgba(FANT.gold, 0.4 + rnd(44, i) * 0.35));
    }
    moonCrafted(ctx, w * 0.76, h * 0.14, h * 0.058, [236, 228, 206], [170, 168, 188], [110, 108, 130]);
    var ice = {
      light: FANT.iceL,
      mid: FANT.iceM,
      dark: FANT.iceD,
      snow: FANT.iceL
    };
    massif(ctx, w * 0.12, h * 0.48, h * 0.18, w * 0.24, ice, 0.5, 201, air);
    massif(ctx, w * 0.88, h * 0.48, h * 0.16, w * 0.26, ice, 0.48, 207, air);
    massif(ctx, w * 0.5, h * 0.5, h * 0.36, w * 0.28, ice, 0.7, 213, air);
    glow(ctx, w * 0.5, h * 0.42, w * 0.3, h * 0.1, FANT.spring, 0.12);
    glow(ctx, w * 0.22, h * 0.78, w * 0.1, h * 0.04, FANT.gold, 0.16);
    // Landscape-scale mushroom caps and crystal shards at the margins.
    oval(ctx, w * 0.14, h * 0.86, w * 0.09, h * 0.035, FANT.cap, 10);
    oval(ctx, w * 0.14, h * 0.85, w * 0.07, h * 0.022, shade(FANT.veil, 1.1), 10);
    rect(ctx, w * 0.13, h * 0.86, w * 0.016, h * 0.07, [180, 180, 174]);
    oval(ctx, w * 0.88, h * 0.88, w * 0.07, h * 0.026, shade(FANT.cap, 1.15), 10);
    rect(ctx, w * 0.872, h * 0.88, w * 0.014, h * 0.06, [180, 180, 174]);
    var cr;
    for (i = 0; i < 5; i++) {
      cr = h * (0.03 + rnd(221, i) * 0.025);
      x = w * (0.08 + i * 0.06);
      y = h * (0.9 + rnd(221, i + 4) * 0.04);
      poly(ctx, [[x, y - cr * 1.6], [x + cr * 0.5, y], [x, y + cr * 0.3], [x - cr * 0.5, y]], i % 2 ? FANT.crystal : FANT.iceM);
    }
    var hill = {
      light: FANT.mid,
      mid: FANT.night,
      dark: shade(FANT.night, 0.75),
      snow: null
    };
    massif(ctx, w * 0.3, h * 0.98, h * 0.82, w * 0.28, hill, 0.2, 227, air);
    massif(ctx, w * 0.7, h * 0.98, h * 0.84, w * 0.3, hill, 0.22, 233, air);
    airPocket(ctx, w, h, [70, 86, 120], 0.1);
  }
  function paintCivilizations(ctx, w, h) {
    var air = [210, 196, 168];
    sky(ctx, w, h, [[0, [22, 20, 24]], [0.32, [54, 44, 40]], [0.52, [176, 130, 82]], [0.7, [198, 168, 124]], [1, [72, 64, 52]]]);
    glow(ctx, w * 0.5, h * 0.4, w * 0.4, h * 0.12, CIV.sand, 0.2);
    var far = {
      light: CIV.mineL,
      mid: CIV.mine,
      dark: shade(CIV.mine, 0.75),
      snow: null
    };
    massif(ctx, w * 0.16, h * 0.4, h * 0.18, w * 0.24, far, 0.55, 241, air);
    massif(ctx, w * 0.84, h * 0.4, h * 0.16, w * 0.26, far, 0.52, 247, air);
    massif(ctx, w * 0.5, h * 0.42, h * 0.3, w * 0.28, far, 0.7, 253, air);
    // Receding terraces with real risers, opening as a valley path in the center.
    var i, y, x0, x1, step, col, gap;
    for (i = 0; i < 8; i++) {
      y = h * (0.5 + i * 0.055);
      step = h * 0.03;
      gap = w * (0.08 + i * 0.012);
      x0 = w * (0.04 + i % 2 * 0.02);
      x1 = w * 0.5 - gap;
      col = i % 2 ? airMix(CIV.farmB, air, 0.15 + i * 0.04) : airMix(CIV.farmA, air, 0.15 + i * 0.04);
      poly(ctx, [[x0, y], [x1, y], [x1 - w * 0.01, y + step], [x0 + w * 0.02, y + step]], col);
      poly(ctx, [[x1, y], [x1 - w * 0.01, y + step], [x1 - w * 0.01, y + step + h * 0.01], [x1, y + h * 0.01]], shade(col, 0.75));
      x0 = w * 0.5 + gap;
      x1 = w * (0.96 - i % 3 * 0.02);
      col = i % 2 ? airMix(CIV.stoneB, air, 0.15 + i * 0.04) : airMix(CIV.stoneA, air, 0.15 + i * 0.04);
      poly(ctx, [[x0, y], [x1, y], [x1 - w * 0.02, y + step], [x0 + w * 0.01, y + step]], col);
      poly(ctx, [[x0, y], [x0 + w * 0.01, y + step], [x0 + w * 0.01, y + step + h * 0.01], [x0, y + h * 0.01]], shade(col, 0.75));
    }
    // Path down the valley.
    poly(ctx, [[w * 0.46, h * 0.5], [w * 0.54, h * 0.5], [w * 0.6, h * 0.96], [w * 0.4, h * 0.96]], airMix(CIV.dust, air, 0.15));
    var base = h * 0.62;
    house(ctx, w * 0.22, base, w * 0.07, h * 0.035, CIV.wall, CIV.roof, CIV.window, null);
    house(ctx, w * 0.3, base + h * 0.02, w * 0.055, h * 0.03, shade(CIV.wall, 0.92), CIV.roof, CIV.window, null);
    roofStack(ctx, w * 0.8, base + h * 0.01, w * 0.08, 3, CIV.stoneB, CIV.roof);
    house(ctx, w * 0.7, h * 0.74, w * 0.06, h * 0.032, CIV.wall, CIV.roof, CIV.window, null);
    house(ctx, w * 0.18, h * 0.8, w * 0.065, h * 0.034, shade(CIV.wall, 0.9), CIV.roof, null, null);
    // Aqueduct on the right margin.
    var ax = w * 0.88,
      ay = h * 0.7,
      aw = w * 0.1,
      ah = h * 0.08;
    rect(ctx, ax, ay, aw * 0.08, ah, CIV.mineL);
    rect(ctx, ax + aw, ay, aw * 0.08, ah, CIV.mineL);
    oval(ctx, ax + aw * 0.5, ay + ah * 0.2, aw * 0.5, ah * 0.7, shade(CIV.mine, 1.05), 10);
    oval(ctx, ax + aw * 0.5, ay + ah * 0.35, aw * 0.34, ah * 0.5, [54, 44, 40], 10);
    rect(ctx, ax - aw * 0.05, ay - h * 0.015, aw * 1.2, h * 0.018, CIV.stoneB);
    airPocket(ctx, w, h, [232, 214, 176], 0.1);
    var k, x0, yy;
    for (k = 0; k < 6; k++) {
      x0 = w * (0.06 + k * 0.15 + rnd(255, k) * 0.03);
      yy = h * (0.9 + rnd(255, k + 4) * 0.05);
      poly(ctx, [[x0, yy], [x0 + w * 0.08, yy - h * 0.01], [x0 + w * 0.07, yy + h * 0.03], [x0 - w * 0.016, yy + h * 0.026]], k % 2 ? CIV.mine : shade(CIV.stoneA, 0.85));
    }
  }
  function paintOriginal(ctx, w, h) {
    var air = [210, 196, 160];
    sky(ctx, w, h, [[0, [16, 24, 32]], [0.3, [52, 62, 72]], [0.5, [196, 132, 72]], [0.66, [214, 176, 118]], [1, [48, 70, 68]]]);
    glow(ctx, w * 0.5, h * 0.4, w * 0.44, h * 0.14, [236, 186, 110], 0.24);
    var far = {
      light: mix(ORIG.greenB, SNOW.mid, 0.3),
      mid: ORIG.greenA,
      dark: ORIG.pineA,
      snow: null
    };
    massif(ctx, w * 0.14, h * 0.42, h * 0.16, w * 0.26, far, 0.5, 261, air);
    massif(ctx, w * 0.86, h * 0.42, h * 0.14, w * 0.28, far, 0.48, 267, air);
    massif(ctx, w * 0.5, h * 0.44, h * 0.3, w * 0.24, far, 0.68, 273, air);
    var pinePal = {
      a: ORIG.pineA,
      b: ORIG.greenA,
      c: ORIG.pineB,
      trunk: SNOW.trunk
    };
    pineRow(ctx, w, h * 0.52, 10, h * 0.06, pinePal, 0.45, air, 279, 0);
    waterBand(ctx, w, h * 0.56, h * 0.88, ORIG.wet, shade(ORIG.wetL, 0.85), ORIG.glint);
    // Nearer shore.
    poly(ctx, [[0, h * 0.84], [w * 0.4, h * 0.8], [w * 0.46, h], [0, h]], mix(ORIG.sand, ORIG.greenA, 0.35));
    poly(ctx, [[w * 0.7, h * 0.86], [w, h * 0.8], [w, h], [w * 0.64, h]], mix(ORIG.sand, ORIG.greenA, 0.4));
    house(ctx, w * 0.22, h * 0.84, w * 0.09, h * 0.045, ORIG.cabin, ORIG.roof, SNOW.window, null);
    pineCrafted(ctx, w * 0.14, h * 0.84, h * 0.1, pinePal, 0.12, air, false);
    pineCrafted(ctx, w * 0.32, h * 0.85, h * 0.08, pinePal, 0.14, air, false);
    pineRow(ctx, w, h * 0.98, 10, h * 0.1, pinePal, 0.1, air, 285, 0);
    airPocket(ctx, w, h, [236, 210, 160], 0.1);
  }
  var painters = {
    title: paintTitle,
    natural: paintNatural,
    eastern: paintEastern,
    fantasy: paintFantasy,
    civilizations: paintCivilizations,
    original: paintOriginal
  };
  function currentKey() {
    var key = document.body.getAttribute("data-suite") || "title";
    return painters[key] ? key : "title";
  }
  function paint() {
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var w = canvas.width;
    var h = canvas.height;
    var key = currentKey();
    var rec = canvas.getBoundingClientRect();
    var cssW = Math.max(1, rec.width);
    var blurPx = Math.max(4, Math.round(BLUR_CSS_PX * (w / cssW)));
    var pad = blurPx * 2;
    var sw = w + pad * 2;
    var sh = h + pad * 2;
    var fill = FILL[key] || FILL.title;
    if (!scratch) scratch = document.createElement("canvas");
    if (scratch.width !== sw) scratch.width = sw;
    if (scratch.height !== sh) scratch.height = sh;
    var octx = scratch.getContext("2d");
    if (!octx) return;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.fillStyle = rgb(fill);
    octx.fillRect(0, 0, sw, sh);
    octx.save();
    octx.translate(pad, pad);
    (painters[key] || paintTitle)(octx, w, h);
    grit(octx, w, h, 0.032);
    octx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if (typeof ctx.imageSmoothingQuality === "string") ctx.imageSmoothingQuality = "low";
    ctx.fillStyle = rgb(fill);
    ctx.fillRect(0, 0, w, h);
    if (typeof ctx.filter === "string") {
      ctx.filter = "blur(" + blurPx + "px)";
      ctx.drawImage(scratch, -pad, -pad);
      ctx.filter = "none";
    } else {
      var scale = 0.28;
      var tw = Math.max(1, Math.round(sw * scale));
      var th = Math.max(1, Math.round(sh * scale));
      if (!blurTmp) blurTmp = document.createElement("canvas");
      if (blurTmp.width !== tw) blurTmp.width = tw;
      if (blurTmp.height !== th) blurTmp.height = th;
      var tctx = blurTmp.getContext("2d");
      if (tctx) {
        tctx.imageSmoothingEnabled = true;
        tctx.clearRect(0, 0, tw, th);
        tctx.drawImage(scratch, 0, 0, tw, th);
        ctx.drawImage(blurTmp, 0, 0, tw, th, -pad, -pad, sw, sh);
      } else {
        ctx.drawImage(scratch, -pad, -pad);
      }
    }
    var lift = LIFT_RGB[key] || LIFT_RGB.title;
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = rgb(lift);
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    var veil = VEIL_RGB[key] || VEIL_RGB.title;
    var alpha = VEIL_ALPHA[key];
    if (alpha == null) alpha = 0.42;
    ctx.fillStyle = rgba(veil, alpha);
    ctx.fillRect(0, 0, w, h);
    lastKey = key;
  }
  function fit(force) {
    if (!canvas) return;
    var rec = canvas.getBoundingClientRect();
    var cssW = Math.max(1, rec.width);
    var cssH = Math.max(1, rec.height);
    var cap = 1.5;
    var dpr = Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(2000000 / (cssW * cssH)));
    var w = Math.max(1, Math.round(cssW * dpr));
    var h = Math.max(1, Math.round(cssH * dpr));
    var key = currentKey();
    if (!force && w === lastW && h === lastH && Math.abs(dpr - lastDpr) < 0.01 && key === lastKey) return;
    canvas.width = w;
    canvas.height = h;
    lastW = w;
    lastH = h;
    lastDpr = dpr;
    paint();
  }
  function boot() {
    canvas = document.getElementById("stage-back");
    if (!canvas) return;
    fit(true);
    window.addEventListener("resize", function () {
      fit(false);
    });
    if (window.visualViewport && visualViewport.addEventListener) {
      visualViewport.addEventListener("resize", function () {
        fit(false);
      });
    }
    if (typeof MutationObserver === "function") {
      new MutationObserver(function () {
        fit(false);
      }).observe(document.body, {
        attributes: true,
        attributeFilter: ["data-suite"]
      });
    }
    if (typeof ResizeObserver === "function" && canvas.parentElement) {
      new ResizeObserver(function () {
        fit(false);
      }).observe(canvas.parentElement);
    }
  }
  global.StageBackdrop = {
    refresh: function () {
      fit(true);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);else boot();
})(window);