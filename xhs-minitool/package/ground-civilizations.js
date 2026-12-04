"use strict";

// Original miniature mechanical settlements; MIT repository attribution retained.
(root => {
  const W = root.GroundCivilizationWorld,
    tau = 2 * Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const palettes = {
    civ_station: ['#776e60', '#b5aa8c', '#485c60', '#8b9c91'],
    civ_farm: ['#798855', '#c3ba73', '#3e777a', '#8bb4a2'],
    civ_canal: ['#9b8771', '#d0b890', '#2b707d', '#78a99e'],
    civ_mine: ['#50565a', '#8d8b7b', '#66594e', '#b09972'],
    civ_caravan: ['#bd8d60', '#e0bf87', '#8d6b54', '#c2a37d'],
    civ_greenhouse: ['#627679', '#9aada7', '#334f5e', '#86b6ad']
  };
  const quad = (b, p, c, a = 1) => {
      b.face([p[0], p[1], p[2]], c, a);
      b.face([p[0], p[2], p[3]], c, a);
    },
    beam = (b, a, c, r, col) => b.branch(a, c, r, r, col, 5),
    identity = p => p;
  function box(b, x, y, z, sx, sy, sz, col, point = identity) {
    const rings = [-1, 1].map(k => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => point([x + i * sx / 2, y + j * sy / 2, z + k * sz / 2])));
    quad(b, rings[1], col);
    quad(b, rings[0], col);
    for (let i = 0; i < 4; i++) quad(b, [rings[0][i], rings[0][(i + 1) % 4], rings[1][(i + 1) % 4], rings[1][i]], col);
  }
  function disk(b, x, y, z, r, col, n = 12) {
    b.face(Array.from({
      length: n
    }, (_, i) => [x + r * cos(tau * i / n), y + r * sin(tau * i / n), z]), col);
  }
  function wheel(b, c, r, q, col, n = 12) {
    const ring = Array.from({
      length: n
    }, (_, i) => [c[0] + r * cos(tau * i / n), c[1], c[2] + r * sin(tau * i / n)]);
    b.face(ring, col);
    for (let i = 0; i < 4; i++) {
      const a = q + i * tau / 4;
      beam(b, c, [c[0] + r * .85 * cos(a), c[1] - .006, c[2] + r * .85 * sin(a)], .009, '#f6e1ae');
    }
  }
  function roof(b, x, y, z, w, d, h, col = '#6c7774') {
    const p = [x - w / 2, y - d / 2, z],
      q = [x + w / 2, y - d / 2, z],
      r = [x + w / 2, y + d / 2, z],
      s = [x - w / 2, y + d / 2, z],
      a = [x - w / 2, y, z + h],
      c = [x + w / 2, y, z + h];
    quad(b, [p, q, c, a], col);
    quad(b, [r, s, a, c], '#536263');
    b.face([p, s, a], '#bb9b76');
    b.face([q, r, c], '#cfaf87');
  }
  function arch(b, x, y, base, w, h, thick, d, col) {
    const inner = w / 2 - thick,
      rise = Math.min(w / 2, h * .62),
      zc = base + h - rise;
    for (const side of [-1, 1]) box(b, x + side * (w / 2 - thick / 2), y, (base + zc) / 2, thick, d, zc - base, col);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * i / 8,
        c = Math.PI * (i + 1) / 8,
        p = q => [x + w / 2 * cos(q), y - d / 2, zc + rise * sin(q)],
        r = q => [x + inner * cos(q), y - d / 2, zc + (rise - thick) * sin(q)],
        front = [p(a), p(c), r(c), r(a)],
        back = front.map(p => [p[0], p[1] + d, p[2]]);
      quad(b, front, i % 2 ? col : '#bca58d');
      quad(b, back, col);
      for (let k = 0; k < 4; k++) quad(b, [front[k], front[(k + 1) % 4], back[(k + 1) % 4], back[k]], col);
    }
  }
  function terrain(b, id) {
    const clip = (pts, dry) => {
      const out = [];
      let a = pts.at(-1),
        sa = W.surface(id, ...a),
        inside = sa >= 0;
      for (const c of pts) {
        const sc = W.surface(id, ...c),
          next = sc >= 0;
        if (inside !== next) {
          let l = a,
            r = c,
            sl = sa;
          for (let n = 0; n < 18; n++) {
            const p = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2],
              s = W.surface(id, ...p);
            if (s >= 0 === sl >= 0) {
              l = p;
              sl = s;
            } else r = p;
          }
          out.push([(l[0] + r[0]) / 2, (l[1] + r[1]) / 2]);
        }
        if (next === dry) out.push(c);
        a = c;
        sa = sc;
        inside = next;
      }
      return out;
    };
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
      const x = -1.5 + i * .25,
        y = -1.5 + j * .25;
      for (const tri of [[[x, y], [x + .25, y], [x + .25, y + .25]], [[x, y], [x + .25, y + .25], [x, y + .25]]]) for (const dry of [true, false]) {
        const pts = clip(tri, dry);
        if (pts.length >= 3) b.face(pts.map(([a, c]) => [a, c, dry ? .025 : id === 'civ_farm' ? .075 : .045]), palettes[id][dry ? (i + j) % 2 : 2], dry ? .15 : .3);
      }
    }
  }
  function stationFixed(b) {
    terrain(b, 'civ_station');
    box(b, -.4, .45, .12, 1.25, .65, .19, '#998a76');
    for (const side of [-1, 1]) box(b, -.4 + side * .4125, .56, .38, .425, .43, .48, '#ae7962');
    box(b, -.4, .56, .59, .40, .43, .06, '#ae7962');
    box(b, -.4, .77, .38, .4, .035, .33, '#42595a');
    roof(b, -.4, .46, .62, 1.33, .73, .17, '#516970');
    arch(b, -.4, .30, .215, .40, .35, .065, .04, '#ba9580');
    for (const x of [-.88, .08]) {
      box(b, x, .335, .43, .13, .018, .18, '#344f55');
      box(b, x, .32, .43, .015, .018, .17, '#d9b875');
    }
    box(b, -.88, .70, .5775, .33, .33, 1.105, '#a57a63');
    roof(b, -.88, .70, 1.13, .40, .4, .05, '#4e646b');
    wheel(b, [-.88, .523, .97], .105, Math.PI / 2, '#ecdfb8');
    for (const a of [0, Math.PI / 2]) beam(b, [-.88, .511, .97], [-.88 + .075 * cos(a), .511, .97 + .075 * sin(a)], .009, '#455b60');
    for (const x of [.7, 1]) for (const y of [.27, .55]) beam(b, [x, y, .025], [x, y, .61], .023, '#786a56');
    b.branch([.85, .41, .58], [.85, .41, .86], .19, .19, '#7b9c98', 10);
    disk(b, .85, .41, .87, .20, '#b6c6b6');
    for (const y of [-.70, -.50]) box(b, 0, y, .035, 2.68, .026, .02, '#515e65');
    for (let i = 0; i < 15; i++) box(b, -1.28 + i * .18, -.60, .031, .07, .36, .012, '#796f5d');
    for (const x of [.91, 1.09]) beam(b, [x, .18, .025], [x, .18, 1.05], .022, '#697779');
    beam(b, [.89, .18, 1.05], [1.10, -.08, 1.05], .025, '#697779');
    beam(b, [1.10, -.08, 1.05], [1, -.08, 1.05], .025, '#697779');
    for (const z of [.24, .42, .60]) box(b, 1.11, .16, z, .08, .05, .012, '#e6d6aa');
  }
  // Train-only Y-axis drums: retain the prescribed gauge instead of widening rails.
  // The upper body keeps its silhouette; lower side recesses clear the six wheels.
  function trainDrum(b, point, x, y0, y1, z, r, cap, side = cap) {
    const rings = [y0, y1].map(y => Array.from({
      length: 12
    }, (_, i) => point([x + r * cos(tau * i / 12), y, z + r * sin(tau * i / 12)])));
    for (const ring of rings) b.face(ring, cap);
    for (let i = 0; i < 12; i++) quad(b, [rings[0][i], rings[0][(i + 1) % 12], rings[1][(i + 1) % 12], rings[1][i]], side);
  }
  function stationLive(b, m) {
    const p = v => W.at(m.train, v);
    box(b, 0, 0, .2825, .72, .28, .095, '#bd5e4a', p);
    box(b, 0, 0, .1925, .72, .14, .085, '#bd5e4a', p);
    for (const [x, w] of [[-.35, .02], [-.12, .04], [.12, .04], [.35, .02]]) box(b, x, 0, .1925, w, .28, .085, '#bd5e4a', p);
    box(b, -.16, 0, .405, .27, .25, .15, '#303f4e', p);
    box(b, -.16, 0, .495, .31, .29, .03, '#f6e1ae', p);
    box(b, .18, 0, .445, .09, .09, .33, '#303f4e', p);
    box(b, .18, 0, .62, .14, .12, .025, '#303f4e', p);
    for (const x of [-.24, 0, .24]) trainDrum(b, p, x, -.09, .09, .135, .011, '#79868a');
    for (const side of [-1, 1]) {
      const pins = [];
      for (const x of [-.24, 0, .24]) {
        trainDrum(b, p, x, side * .09, side * .11, .135, .09, '#303f4e', '#46565e');
        box(b, x, side * .075, .15, .04, .024, .05, '#69787b', p);
        for (let i = 0; i < 4; i++) {
          const q = m.train.wheel + i * tau / 4;
          beam(b, p([x, side * .11, .135]), p([x + .0765 * cos(q), side * .116, .135 + .0765 * sin(q)]), .009, '#f6e1ae');
        }
        const px = x + .05 * cos(m.train.wheel),
          pz = .135 + .05 * sin(m.train.wheel);
        trainDrum(b, p, px, side * .11, side * .17, pz, .012, '#dbc58e');
        pins.push(p([px, side * .17, pz]));
      }
      beam(b, pins[0], pins[2], .010, '#edcb83');
    }
    box(b, ...m.crate, .28, .24, .20, '#f3c878');
    for (const x of [.90, 1.10]) box(b, x, m.crate[1] - .124, m.crate[2], .016, .012, .20, '#936848');
    beam(b, [1, -.08, 1.05], [...m.crate.slice(0, 2), m.crate[2] + .10], .008, '#d3d7c0');
  }
  function farmFixed(b) {
    terrain(b, 'civ_farm');
    const x = -.65,
      y = .45;
    const lo = [[-.27, -.24], [.27, -.24], [.27, .24], [-.27, .24]].map(p => [x + p[0], y + p[1], .025]),
      hi = lo.map(p => [x + (p[0] - x) * .48, y + (p[1] - y) * .48, .95]);
    for (let i = 0; i < 4; i++) quad(b, [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]], i % 2 ? '#c5b994' : '#e1d0a4');
    roof(b, x, y, .95, .33, .32, .17, '#945f4b');
    box(b, x, .204, .20, .12, .025, .32, '#665d51');
    beam(b, [x, .45, .80], [x, .13, .80], .035, '#796f57');
    box(b, .80, .60, .25, .55, .48, .45, '#a77b55');
    roof(b, .80, .60, .475, .65, .57, .08, '#a95f47');
    box(b, .80, .352, .20, .17, .02, .33, '#5f6d58');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 10; i++) {
      const a = (-140 + j * 48) * Math.PI / 180,
        r = .40 + i * .075,
        cx = .2 + r * cos(a),
        cy = -.25 + r * sin(a);
      if (Math.abs(cx) > .34 || cy < -.05) {
        beam(b, [cx, cy, .025], [cx, cy, .11], .008, '#a5a15c');
        beam(b, [cx - .025, cy, .07], [cx + .025, cy, .12], .011, '#d7bd70');
      }
    }
    for (const y of [-.79, -.45]) box(b, .72, y, .06, 1.20, .025, .07, '#b2aa84');
    for (const x of [.64, .92]) beam(b, [x, -.57, .025], [.78, -.57, .31], .018, '#6f796a');
    beam(b, [.78, -.69, .31], [.78, -.52, .31], .025, '#6b776b');
  }
  function farmLive(b, m) {
    for (const [i, p] of m.sails.entries()) {
      quad(b, p, i ? '#f2dfb2' : '#b05a42');
      beam(b, [-.65, .17, .80], p[1], .009, '#927f5e');
    }
    for (const [i, p] of m.buckets.entries()) {
      const color = i < 2 ? '#dfb956' : '#b7d2ba';
      quad(b, p, color);
      quad(b, p.map(v => [v[0], v[1] - .055, v[2]]), '#8d6850');
      for (let k = 0; k < 4; k++) quad(b, [p[k], p[(k + 1) % 4], [p[(k + 1) % 4][0], p[(k + 1) % 4][1] - .055, p[(k + 1) % 4][2]], [p[k][0], p[k][1] - .055, p[k][2]]], color);
      beam(b, [.78, -.61, .31], p[0], .009, '#80785f');
    }
    wheel(b, [-.65, .145, .80], .045, m.windAngle, '#7e6854', 8);
  }
  function canalFixed(b) {
    terrain(b, 'civ_canal');
    for (const [x, y, w, d, h, col] of [[-.98, -.20, .55, .55, .67, '#bda58c'], [-1.03, .49, .53, .62, .78, '#c78c72'], [-.83, 1.03, .55, .45, .98, '#d2b68f']]) {
      box(b, x, y, (h - .10 + .025) / 2, w, d, h - .10 - .025, col);
      roof(b, x, y, h - .10, w + .08, d + .08, .10, '#657272');
      for (const z of [.23, .47, .70]) if (z < h - .1) for (const dx of [-.14, .14]) box(b, x + dx, y - d / 2 - .01, z, .08, .02, .13, '#425e61');
    }
    box(b, .93, -.02, .12, .72, .70, .19, '#aa8a65');
    for (const x of [.63, 1.21]) for (const y of [-.32, .28]) beam(b, [x, y, .025], [x, y, .57], .016, '#786e58');
    quad(b, [[.56, -.38, .57], [1.28, -.38, .57], [1.28, .35, .62], [.56, .35, .62]], '#4b7887');
    for (let i = 0; i < 3; i++) box(b, .72 + i * .20, -.2, .27, .14, .24, .16, ['#d2aa68', '#a86857', '#778f6b'][i]);
    arch(b, 0, .85, .025, 1.20, .54, .10, .24, '#baa892');
    box(b, 0, .85, .545, 1.28, .31, .035, '#d2c09b');
    for (const x of [-.44, .44]) for (const y of [-.45, .36]) beam(b, [x, y, .025], [x, y, .19], .017, '#b4b18c');
    beam(b, [.96, -.75, .025], [.96, -.75, .90], .023, '#82765e');
    beam(b, [.96, -.75, .90], [.78, -.76, .90], .022, '#82765e');
    for (const z of [.24, .42, .60]) box(b, .99, -.75, z, .055, .04, .012, '#e4d7b5');
  }
  function canalLive(b, m) {
    const p = v => W.at(m.boat, v),
      top = [[-.31, -.13, .10], [.22, -.13, .10], [.31, 0, .10], [.22, .13, .10], [-.31, .13, .10]].map(p),
      low = [[-.27, -.085, -.025], [.17, -.085, -.025], [.25, 0, -.025], [.17, .085, -.025], [-.27, .085, -.025]].map(p);
    b.face(top, '#936141');
    b.face(low, '#936141');
    for (let i = 0; i < 5; i++) quad(b, [top[i], top[(i + 1) % 5], low[(i + 1) % 5], low[i]], '#936141');
    box(b, -.11, 0, .215, .22, .20, .23, '#5a9b91', p);
    box(b, .13, -.02, .155, .14, .17, .11, '#d89e58', p);
    box(b, -.12, -.105, .235, .018, .012, .20, '#c86653', p);
    box(b, ...m.basket, .28, .28, .20, '#edcf8c');
    for (const dz of [-.06, .06]) box(b, m.basket[0], m.basket[1] - .145, m.basket[2] + dz, .28, .014, .018, '#92724a');
    beam(b, [.78, -.76, .9], [.78, -.76, m.basket[2] + .10], .008, '#d2d0b4');
  }
  function mineFixed(b) {
    terrain(b, 'civ_mine');
    for (const [x, y, w, d, h] of [[-.65, .69, 1.32, 1.16, .20], [-.73, .81, 1.04, .88, .45], [-.85, .98, .78, .64, .72]]) box(b, x, y, (.025 + h) / 2, w, d, h - .025, '#69757b');
    for (let i = 0; i < 4; i++) {
      const x = -1.12 + i * .25,
        h = [.95, 1.20, 1.08, .88][i];
      quad(b, [[x - .15, 1.15, .45], [x + .15, 1.20, .45], [x + .10, 1.28, h], [x - .12, 1.23, h - .10]], i % 2 ? '#849298' : '#546570');
      b.face([[x - .12, 1.23, h - .10], [x + .1, 1.28, h], [x + .06, .92, h - .18]], '#9b9d8c');
    }
    for (let i = 0; i < 4; i++) box(b, -1.13 + i * .23, .355, .24, .12, .015, .05, '#c69862');
    for (const x of [-1, -.60]) {
      beam(b, [x, -.53, .025], [x, -.53, 1.10], .019, '#75858a');
      beam(b, [x, -.67, .025], [x, -.67, 1.10], .013, '#a6ada0');
    }
    beam(b, [-1.02, -.53, 1.10], [-.58, -.53, 1.10], .027, '#8e9995');
    wheel(b, [-.8, -.54, 1.065], .055, 0, '#a7b6ac', 8);
    for (const x of [.38, 1.02]) for (const y of [-.28, -.02]) beam(b, [x, y, .025], [x, y, .61], .019, '#625d54');
    roof(b, .70, -.14, .60, .78, .35, .04, '#6b6f6c');
    box(b, .66, -.72, .09, .34, .28, .13, '#6c7678');
    box(b, .66, -.72, .18, .39, .26, .04, '#b8c0b5');
    box(b, .90, -.17, .22, .24, .20, .39, '#a16d53');
    box(b, .90, -.285, .22, .12, .012, .13, '#e3b273');
    for (const x of [.415, .905]) beam(b, [x, -.63, .025], [x, -.63, .85], .018, '#718584');
    beam(b, [.66, -.45, .025], [.66, -.45, .63], .035, '#657478');
    wheel(b, [.66, -.46, .63], .19, 0, '#626e72', 12);
  }
  function mineLive(b, m) {
    box(b, ...m.lift, .32, .26, .20, '#84b6ab');
    box(b, -.8, -.688, m.lift[2] - .03, .32, .014, .04, '#c39068');
    beam(b, [-.8, -.55, 1.10], [-.8, -.55, m.lift[2] + .10], .009, '#d4d6b5');
    box(b, ...m.hammer, .30, .24, .16, '#a9c0c5');
    const z = m.pin[2];
    for (const x of [.415, .905]) box(b, x, -.63, z, .12, .06, .10, '#b18f61');
    for (const dz of [-.04, .04]) box(b, .66, -.63, z + dz, .40, .04, .03, '#dfac69');
    for (const x of [.475, .845]) box(b, x, -.63, z, .03, .04, .05, '#dfac69');
    for (const x of [.57, .75]) beam(b, [x, -.63, z - .055], [x, -.72, m.hammer[2] + .08], .013, '#c39863');
    beam(b, m.crank, [m.pin[0], -.45, m.pin[2]], .018, '#c8834f');
    b.branch([m.pin[0], -.65, z], [m.pin[0], -.425, z], .020, .020, '#ecd593', 8);
  }
  function caravanFixed(b) {
    terrain(b, 'civ_caravan');
    for (const side of [-1, 1]) box(b, side * .67, .73, .2725, .74, .20, .495, '#b77c56');
    for (const x of [-.98, .98]) box(b, x, .25, .2725, .20, .90, .495, '#b77c56');
    for (let i = 0; i < 12; i++) box(b, -1.02 + i * .185, .73, .55, .10, .22, .06, '#c18b61');
    arch(b, 0, .60, .025, .60, .85, .11, .23, '#cb9c6b');
    box(b, .94, .72, .55, .36, .40, 1.05, '#ba8159');
    roof(b, .94, .72, 1.075, .42, .46, .045, '#d4ad78');
    for (const z of [.35, .66, .90]) box(b, .94, .512, z, .055, .015, .15, '#5f6256');
    for (const x of [.32, .86]) beam(b, [x, .15, .025], [x, .15, .59], .014, '#7f6d55');
    quad(b, [[.28, .14, .59], [.90, .14, .59], [.90, .51, .56], [.28, .51, .56]], '#4c9091');
    for (let i = 0; i < 6; i++) {
      const x = -1.30 + i * .025,
        y = -1.23 + i * .055;
      b.face([[x - .07, y - .11, .025], [x + .10, y + .07, .025], [x + .04, y, .10 + i * .01]], '#d7b17a');
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) box(b, -.87 + i * .25, -1.20 + j * .40, .027, .23, .32, .004, '#bda887');
    for (const x of [-.77, -.33]) beam(b, [x, .58, .025], [x, .58, .90], .022, '#9b7955');
    beam(b, [-.79, .58, .90], [-.31, .58, .90], .027, '#9b7955');
    beam(b, [-.55, .58, .90], [-.55, .50, .90], .023, '#9b7955');
    b.branch([-.78, .54, .025], [-.78, .54, .12], .105, .105, '#c5b48e', 10);
    disk(b, -.78, .54, .121, .08, '#5f7f78');
  }
  function caravanLive(b, m) {
    for (const pose of m.animals) {
      const p = v => W.at(pose, v);
      box(b, 0, 0, .285, .30, .18, .22, '#cda573', p);
      box(b, .17, 0, .365, .12, .12, .16, '#e8ca91', p);
      box(b, .205, 0, .385, .05, .14, .07, '#cda573', p);
      for (const s of [-1, 1]) box(b, .16, s * .046, .475, .028, .025, .11, '#cda573', p);
      box(b, 0, 0, .415, .22, .14, .18, '#728f91', p);
      box(b, 0, -.075, .415, .04, .014, .18, '#a75e45', p);
      for (const x of [-.105, .10]) for (const y of [-.065, .065]) {
        const q = pose.gait + (x * y > 0 ? 0 : Math.PI),
          lift = .045 * Math.max(0, sin(q)),
          step = .038 * cos(q),
          foot = p([x + step, y, lift]),
          hip = p([x, y, .23]);
        beam(b, hip, foot, .016, '#ab865f');
        box(b, x + step, y, .015 + lift, .052, .042, .03, '#a75e45', p);
      }
      beam(b, p([-.15, 0, .31]), p([-.23, 0, .24]), .010, '#8f7159');
    }
    box(b, ...m.bucket, .28, .20, .18, '#58b2ab');
    box(b, m.bucket[0], m.bucket[1] - .105, m.bucket[2] + .03, .28, .012, .022, '#acd9c5');
    beam(b, [-.55, .50, .90], [-.55, .50, m.bucket[2] + .09], .008, '#e0d3a8');
    const c = [-.79, .55, .76],
      end = [c[0] + .10 * cos(m.crankAngle), c[1] - .03, c[2] + .10 * sin(m.crankAngle)];
    beam(b, c, end, .012, '#c45e49');
    beam(b, end, [end[0], end[1] - .06, end[2]], .017, '#f0dfb1');
  }
  function greenhouseFixed(b) {
    terrain(b, 'civ_greenhouse');
    b.branch([0, 0, .025], [0, 0, .12], .70, .70, '#a0b0a5', 18);
    for (let i = 0; i < 6; i++) {
      const q = tau * i / 6,
        x = .44 * cos(q),
        y = .44 * sin(q);
      for (let j = 0; j < 4; j++) {
        const a = q + j * tau / 4;
        beam(b, [x, y, .12], [x + .12 * cos(a), y + .12 * sin(a), .26], .018, '#6d9976');
        b.face([[x, y, .17], [x + .17 * cos(a), y + .17 * sin(a), .25], [x + .12 * cos(a + .45), y + .12 * sin(a + .45), .31]], j % 2 ? '#96bd80' : '#588b77');
      }
    }
    for (const rib of W.ribs) for (let i = 1; i < rib.length; i++) beam(b, rib[i - 1], rib[i], .014, '#c3d3ce');
    for (const i of [0, 1]) {
      const a = W.ribs[i],
        c = W.ribs[i + 1];
      for (let j = 1; j < 3; j++) quad(b, [a[j], a[j + 1], c[j + 1], c[j]], '#92c7c5', .13);
    }
    box(b, .90, .65, .34, .42, .40, .63, '#acbcb4');
    roof(b, .90, .65, .655, .46, .43, .035, '#c2d1bf');
    box(b, .90, .442, .34, .18, .015, .37, '#577b85');
    box(b, -.92, -.73, .255, .39, .38, .46, '#719c9b');
    box(b, -.92, -.73, .50, .40, .39, .03, '#c2d4c2');
    for (const z of [.18, .31, .43]) box(b, -.92, -.928, z, .22, .012, .02, '#c8dec4');
    beam(b, [0, 0, .12], [0, 0, .57], .034, '#b8c5b8');
    for (const x of [-.65, .65]) {
      for (const dx of [-.20, .20]) beam(b, [x + dx, .60, .025], [x + dx, .45, .85], .012, '#9bb6af');
      beam(b, [x - .23, .45, .85], [x + .23, .45, .85], .017, '#b9cec2');
    }
  }
  function greenhouseLive(b, m) {
    const p = v => W.at(m.scanner, v);
    box(b, .31, 0, .55, .62, .08, .04, '#c5d1b8', p);
    box(b, .62, 0, .52, .26, .20, .18, '#efbc65', p);
    box(b, .62, -.105, .50, .18, .01, .06, '#99673e', p);
    for (const panel of m.panels) {
      quad(b, panel, '#aad8cc');
      quad(b, panel.map(v => [v[0], v[1] + .007, v[2] - .01]), '#7aa9a8');
      beam(b, panel[0], panel[1], .012, '#789e9a');
    }
  }
  const fixed = [stationFixed, farmFixed, canalFixed, mineFixed, caravanFixed, greenhouseFixed],
    live = [stationLive, farmLive, canalLive, mineLive, caravanLive, greenhouseLive],
    ids = ['civ_station', 'civ_farm', 'civ_canal', 'civ_mine', 'civ_caravan', 'civ_greenhouse'];
  function draw(id, b, t) {
    const i = ids.indexOf(id);
    if (i < 0) throw Error('Unknown civilization ' + id);
    b.static('civilizations:' + id, () => fixed[i](b));
    live[i](b, W.motion(id, t));
  }
  root.GroundCivilizations = Object.freeze({
    draw,
    palettes,
    surface: W.surface,
    height: W.height,
    bounds: W.bounds
  });
})(globalThis);