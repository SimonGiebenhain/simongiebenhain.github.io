/* Art attached to the page (scrolls with the content), drawn with the art.js grain pipeline:
 *  - a curved coordinate grid behind the About card,
 *  - an organised artwork beside every section banner (a ribbon with the section subtitle that grows
 *    to the right, themed objects scaling up along it); on narrow screens it sits above the banner,
 *  - optional (ART_CONFIG.streams): level-2 theme streams through the publication bubbles.
 */
(() => {
  'use strict';
  const A = window.__art;
  if (!A) return;
  const { gear, cube, leaf, eye, rrect, fibSphere, L, lines, ribbon, bez, offsetLine, circle, ellipse, arc, crystal, drop, prepare, bake, rng, gridSphere, arrow, getDPR } = A.lib;
  const CFG = window.ART_CONFIG || {};
  const cv = document.getElementById('docart');
  const g = cv.getContext('2d');
  const THEMES = [
    { id: 'P', name: 'parametric models', tone: 234, dark: false },
    { id: 'R', name: 'neural rendering', tone: 196, dark: false },
    { id: 'G', name: 'generative models', tone: 150, dark: true },
    { id: 'D', name: 'capture & data', tone: 104, dark: true },
    { id: 'S', name: '3D shape learning', tone: 64, dark: true },
  ];
  let pieces = [];
  const docRect = el => { const r = el.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height }; };

  // a long curve -> short ribbon chunks (small sprites, baked lazily)
  function streamPieces(pts, w0, w1, th, label) {
    const out = [], step = 18, n = pts.length;
    const edge = th.dark ? 'rgba(255,255,255,0.3)' : 'rgba(30,28,26,0.28)';
    for (let i = 0; i < n - 1; i += step) {
      const seg = pts.slice(i, Math.min(n, i + step + 1));
      if (seg.length < 2) break;
      const wa = w0 + (w1 - w0) * (i / (n - 1)), wb = w0 + (w1 - w0) * (Math.min(n - 1, i + step) / (n - 1));
      const lay = [
        L(ribbon(seg, wa, wb, 0), th.tone, { ang: 0, a: [0.22, 0.22] }, { lines: [lines([offsetLine(seg, -wa * 0.3), offsetLine(seg, wa * 0.3)], 0.8, edge)] }),
        L(ribbon(offsetLine(seg, wa * 0.36), wa * 0.26, wb * 0.26, 0), Math.max(20, th.tone - 50), { ang: 0, a: [0.35, 0.35] }, { op: 0.6 }),
      ];
      if (label && i === step) lay.push(L([seg[0], seg[1]], null, null, { text: { line: seg, str: th.name, size: 15, color: th.dark ? 'rgba(246,243,236,0.95)' : 'rgba(30,28,26,0.85)', spacing: 0.8 } }));
      out.push({ d: 0, layers: lay });
    }
    return out;
  }
  function curve(x0, y0, x1, y1) {
    const dy = y1 - y0, per = Math.max(24, Math.round(Math.hypot(x1 - x0, dy) / 9));
    return bez([x0, y0, x0, y0 + dy * 0.5, x1, y1 - dy * 0.5, x1, y1], per);
  }


  const TAU = Math.PI * 2;
  // ---------- curved coordinate grid that fully surrounds the About card ----------
  function aboutGrid(about, wide) {
    const m = wide ? 58 : Math.max(8, Math.min(40, about.l - 6));
    const x0 = about.l - m, y0 = about.t - m, x1 = about.r + m, y1 = about.b + m, Wd = x1 - x0, Hd = y1 - y0;
    const bx = wide ? 26 : 8, by = wide ? 24 : 12;   // outward (pincushion) bulge, never cuts into the card
    const P = (u, v) => [
      x0 + u * Wd + bx * Math.sin(Math.PI * v) * (2 * u - 1) + 6 * Math.sin(TAU * v + 3 * u),
      y0 + v * Hd + by * Math.sin(Math.PI * u) * (2 * v - 1) + 6 * Math.sin(TAU * u + 2 * v),
    ];
    const edge = [], N = 56;
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
    const grid = [], nu = 18, nv = 13;
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const b = []; for (let i = 0; i <= N; i++) b.push(P(i / N, k / nv)); grid.push(b); }
    pieces.push({ d: 0, layers: [L(edge, 240, { ang: 60, a: [0.0, 0.16] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.17)'), lines([edge], 1, 'rgba(30,28,26,0.32)', true)] })] });
    const o = P(0, 1), ex = P(0.26, 1), ey = P(0, 0.6);
    const ax = (a, b) => L(arrow(a[0], a[1], b[0], b[1], 14), 40, null, { lines: [lines([[a, b]], 1.5, 'rgba(30,28,26,0.8)', true)] });
    pieces.push({ d: 0, layers: [ax(o, ex), ax(o, ey), L(circle(o[0], o[1], 5), 40, null)] });
    // grid nodes along the right part of the top and bottom edges grow into spheres that leave the grid
    const W = document.documentElement.clientWidth;
    for (const [v, dir] of [[0, -1], [1, 1]]) {
      for (let k = 11; k <= nu; k++) { const [x, y] = P(k / nu, v); pieces.push({ d: 0, layers: [L(circle(x, y, 1.6 + (k - 11) * 0.45, 12), 50, null)] }); }
      const [cx0, cy0] = P(1, v), n = wide ? 8 : 4, reach = Math.min(wide ? 330 : 60, W - cx0 - 30);
      if (reach < 30) continue;
      let px = cx0, py = cy0;
      for (let k = 1; k <= n; k++) {
        const f = k / n, x = cx0 + reach * f, y = cy0 + dir * (wide ? 150 : 30) * f * f, r = 4 + (wide ? 22 : 8) * f * f;
        const lay = f < 0.35 ? [L(circle(x, y, r), 60, null)] : [L(circle(x, y, r), 232, { rad: [0.35, 0.3], r: 1, a: [0.02, 0.85] })];
        lay.push(L([[px, py], [x, y], [x + 0.5, y]], null, null, { lines: [lines([[[px, py], [x, y]]], 0.9, 'rgba(30,28,26,0.35)', true)] }));
        pieces.push({ d: 0, layers: lay });
        px = x; py = y;
      }
    }
    // anchors on the right edge for the projection arrows onto the face (drawn by art.js)
    window.__docart = { anchors: [0.22, 0.36, 0.5, 0.64, 0.78].map(v => P(1, v)) };
  }

  // ---------- About: grid and head as ONE artwork (wide screens) ----------
  const HEADC = [480, 228, 400, 228, 352, 270, 346, 335, 343, 352, 340, 365, 338, 378,
    334, 392, 326, 410, 314, 428, 302, 440, 296, 448, 300, 455, 306, 462, 318, 464, 330, 462,
    332, 470, 330, 476, 330, 480, 322, 486, 322, 492, 334, 494, 330, 500, 326, 508, 334, 514,
    340, 520, 334, 532, 336, 545, 338, 560, 360, 572, 392, 576, 398, 600, 400, 640, 396, 700,
    392, 760, 380, 800, 380, 800, 480, 800, 560, 800, 600, 800, 606, 720, 612, 650, 650, 600,
    700, 540, 712, 400, 672, 310, 632, 236, 560, 222, 480, 228];
  const HEAD = bez(HEADC);
  const lineLayer = (pls, w, c) => L([pls[0][0], pls[0][1] || pls[0][0], [pls[0][0][0] + 0.5, pls[0][0][1]]], null, null, { lines: [lines(pls, w, c, true)] });
  const dashed = (a, b, on = 5, off = 5) => { const out = [], L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L0, uy = (b[1] - a[1]) / L0; for (let d = 0; d < L0; d += on + off) out.push([[a[0] + ux * d, a[1] + uy * d], [a[0] + ux * Math.min(L0, d + on), a[1] + uy * Math.min(L0, d + on)]]); return out; };

  function aboutArt(A) {
    const W = document.documentElement.clientWidth, m = 58;
    const x0 = A.l - m, x1 = W - 22, y0 = A.t - m, y1 = A.b + m, Hd = y1 - y0;
    // head size: as tall as the grid allows, but it must leave room for the projection rays
    let s = (Hd * 0.86) / 572;
    s = Math.min(s, (x1 - A.r - 150) / 520);
    if (s < 0.5) { aboutGrid(A, true); return; }
    const hx = x1 - 60 - 210 * s, hy = y1 - 18;
    const X = lx => hx + (lx - 472) * s, Y = ly => hy - (800 - ly) * s;
    const C = [X(490), Y(470)], Rh = 300 * s;
    // grid: flat behind the card, bending outwards around the head (a lens in a curved space)
    const P = (u, v) => {
      let x = x0 + u * (x1 - x0) + 22 * Math.sin(Math.PI * v) * (u < 0.5 ? -1 : 0.4) * (1 - u) + 5 * Math.sin(TAU * v + 3 * u);
      let y = y0 + v * Hd + 22 * Math.sin(Math.PI * Math.min(1, u * 2.2)) * (2 * v - 1) + 5 * Math.sin(TAU * u + 2 * v);
      const dx = x - C[0], dy = y - C[1], d = Math.hypot(dx, dy) || 1, push = Rh * 0.55 * Math.exp(-Math.pow(d / (Rh * 1.25), 2));
      return [x + dx / d * push, y + dy / d * push * 0.8];
    };
    const edge = [], N = 90;
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
    const nu = Math.round((x1 - x0) / 44), nv = Math.round(Hd / 44), grid = [];
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const b = []; for (let i = 0; i <= N; i++) b.push(P(i / N, k / nv)); grid.push(b); }
    pieces.push({ d: 0, layers: [L(edge, 241, { ang: 60, a: [0.0, 0.14] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.2)'), lines([edge], 1, 'rgba(30,28,26,0.32)', true)] })] });
    const o = P(0, 1), ex = P(0.16, 1), ey = P(0, 0.62);
    const ax = (a, b) => L(arrow(a[0], a[1], b[0], b[1], 14), 40, null, { lines: [lines([[a, b]], 1.5, 'rgba(30,28,26,0.8)', true)] });
    pieces.push({ d: 0, layers: [ax(o, ex), ax(o, ey), L(circle(o[0], o[1], 5), 40, null)] });
    // the head sits ON the grid: opaque, outlined, with level lines, so the face reads clearly
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]);
    const iso = []; for (let k = 0; k < 9; k++) iso.push(ellipse(X(530), Y(430), (30 + 30 * k) * s, (40 + 38 * k) * s, -0.2));
    pieces.push({ d: 0, drift: [30, -30], layers: [
      L(headPts.map(([x, y]) => [x + 10, y + 12]), 60, null, { op: 0.18 }),
      L(headPts, 236, { ang: 15, a: [0.0, 0.5] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.75)'), lines([headPts], 1.6, 'rgba(30,28,26,0.75)', true)] }),
      ...eye(X(372), Y(380), 40 * s, -3),
    ] });
    pieces.push({ d: 0, drift: [10, -90], layers: [L(ellipse(X(490), Y(210), 72 * s, 18 * s), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(X(494), Y(177), 48 * s, 16 * s), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(X(492), Y(141), 22 * s), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    // projection rays: grid nodes just right of the card -> points on the face
    const FACE = [[346, 318], [372, 380], [298, 452], [322, 488], [332, 548]];
    const xr = A.r + 34, rays = [], heads = [], nodes = [];
    FACE.forEach(([fx, fy], k) => {
      const a = [xr, A.t + A.h * (0.2 + 0.15 * k)], b = [X(fx) - 4, Y(fy)];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), e = [b[0] - 10 * Math.cos(ang), b[1] - 10 * Math.sin(ang)];
      rays.push(...dashed(a, e)); heads.push(arrow(a[0], a[1], b[0], b[1], 11)); nodes.push(circle(a[0], a[1], 3.6, 12));
    });
    pieces.push({ d: 0, layers: [lineLayer(rays, 1.1, 'rgba(30,28,26,0.55)'), L(heads, 40, null), L(nodes, 40, null)] });
    // grid nodes along the top edge lift off into a ring of growing spheres (cameras) around the head
    const top = []; for (let k = 0; k <= 10; k++) { const t = Math.PI * (1.2 + 0.62 * k / 10); top.push([X(470) + 300 * s * Math.cos(t), Y(470) + 330 * s * Math.sin(t)]); }
    const startN = [xr, y0 + 6];
    pieces.push({ d: 0, drift: [0, -60], layers: [lineLayer([[startN, ...top]], 1, 'rgba(30,28,26,0.35)')] });
    top.forEach(([x, y], k) => {
      const r = 3 + 12 * s * Math.pow(k / 10, 1.2);
      pieces.push({ d: 0, drift: [(k - 6) * 12, -60 - k * 6], layers: [k < 4 ? L(circle(x, y, r), 60, null) : L(circle(x, y, r), 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })] });
    });
    // ... and at the bottom right they condense into spheres resting on the grid
    [[720, 750, 50, 1], [810, 780, 26, 0], [300, 790, 16, 0]].forEach(([lx, ly, r, gsph], k) => {
      const x = X(lx), y = Y(ly), R = r * s;
      if (x + R > x1 - 6) return;
      pieces.push({ d: 0, drift: [40 + k * 30, 40], layers: gsph ? [gridSphere(x, y - R, R)] : [L(circle(x, y - R, R), 234, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    });
    // keyword ribbon along the bottom edge of the grid
    const rb = bez([A.r + 40, y1 + 6, X(380), y1 + 30, X(560), y1 - 10, x1 - 12, y1 + 12]);
    pieces.push({ d: 0, layers: [L(ribbon(rb, 26, 26, 0), 52, { ang: 90, a: [0.2, 0.6] }), L([rb[0], rb[1]], null, null, { text: { line: rb, str: 'virtual avatars · generative models · dynamic 3D', size: 17, color: 'rgba(246,243,236,0.95)', spacing: 1 } })] });
  }

  // ---------- banners: a "mountain range" composed of the artworks' own objects ----------
  function headIcon(x, yb, R) {
    const h = 2.3 * R, s = h / 572, pts = HEAD.map(([px, py]) => [x + (px - 472) * s, yb - (800 - py) * s]);
    return { h, layers: [L(pts, 230, { ang: 15, a: [0, 0.55] }, { lines: [lines([pts], 1, 'rgba(30,28,26,0.6)', true)] }), L(circle(x + (366 - 472) * s, yb - (800 - 382) * s, Math.max(1.4, 14 * s)), 30, null)] };
  }
  const OBJ = {
    head: headIcon,
    sphere: (x, yb, R) => ({ h: 2 * R, layers: [L(circle(x, yb - R, R), 234, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] }),
    dark: (x, yb, R) => ({ h: 1.8 * R, layers: [L(circle(x, yb - 0.9 * R, 0.9 * R), 66, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.9] }, { lines: [lines([circle(x, yb - 0.9 * R, 0.62 * R)], 0.8, 'rgba(255,255,255,0.35)')] })] }),
    grid: (x, yb, R) => ({ h: 2 * R, layers: [gridSphere(x, yb - R, R)] }),
    points: (x, yb, R) => ({ h: 2 * R, layers: [L(circle(x, yb - R, R), 236, { rad: [0.33, 0.3], r: 1.05, a: [0, 0.55] }, { dots: fibSphere(x, yb - R, R, Math.round(40 + R * 4)) })] }),
    crystal: (x, yb, R) => ({ h: 2.8 * R, layers: crystal(x, yb - 1.4 * R, 1.1 * R, 2.8 * R) }),
    camera: (x, yb, R) => { const w = 1.9 * R, h = 1.2 * R, by = yb - h; return { h: h + 0.15 * R, layers: [
      L(rrect(x - w / 2, by, w, h, 0.18 * R), 70, { ang: 90, a: [0.1, 0.85] }),
      L(rrect(x - 0.35 * R, by - 0.2 * R, 0.7 * R, 0.25 * R, 0.08 * R), 110, null),
      L(circle(x - 0.1 * R, by + h / 2, 0.42 * R), 214, { rad: [0.35, 0.3], r: 1, a: [0, 0.8] }, { lines: [lines([circle(x - 0.1 * R, by + h / 2, 0.24 * R)], 0.8, 'rgba(30,28,26,0.5)')] }),
      lineLayer([[[x - w / 2, by + h * 0.35], [x - w / 2 - 1.3 * R, by - 0.1 * R]], [[x - w / 2, by + h * 0.65], [x - w / 2 - 1.3 * R, by + h + 0.2 * R]]], 0.8, 'rgba(30,28,26,0.4)')] }; },
    frame: (x, yb, R) => { const o = [x - 0.5 * R, yb - 0.3 * R], ax = (b) => L(arrow(o[0], o[1], b[0], b[1], 0.35 * R), 40, null, { lines: [lines([[o, b]], 1.2, 'rgba(30,28,26,0.8)', true)] });
      return { h: 2.1 * R, layers: [ax([x + 1.1 * R, o[1]]), ax([o[0], yb - 2.1 * R]), ax([x - 1.3 * R, yb + 0.25 * R]), L(circle(o[0], o[1], 0.16 * R), 40, null), L(circle(x + 0.35 * R, yb - 1.2 * R, 0.14 * R), 120, null), lineLayer(dashed([x + 0.35 * R, yb - 1.2 * R], [x + 0.35 * R, o[1]], 3, 3), 0.8, 'rgba(30,28,26,0.5)')] }; },
    net: (x, yb, R) => { const cols = [[-1, [-0.5, 0.5]], [0, [-1, 0, 1]], [1, [-0.5, 0.5]]], nodes = [], e = [];
      cols.forEach(([c, rows]) => rows.forEach(r0 => nodes.push([x + c * 0.9 * R, yb - R - r0 * 0.75 * R, c])));
      nodes.forEach(a => nodes.forEach(b => { if (b[2] === a[2] + 1) e.push([[a[0], a[1]], [b[0], b[1]]]); }));
      return { h: 2.1 * R, layers: [L(nodes.map(([a, b]) => circle(a, b, 0.24 * R)), 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines(e, 0.8, 'rgba(30,28,26,0.4)', true)] })] }; },
    splats: (x, yb, R) => { const r = rng(Math.round(x * 7 + yb)), lay = [];
      for (let k = 0; k < 6; k++) lay.push(L(ellipse(x + (r() - 0.5) * 1.1 * R, yb - R + (r() - 0.5) * 0.9 * R, (0.3 + 0.35 * r()) * R, (0.14 + 0.16 * r()) * R, r() * Math.PI), [234, 196, 150, 104][k % 4], { rad: [0.4, 0.4], r: 1, a: [0, 0.7] }, { op: 0.85 }));
      return { h: 2 * R, layers: lay }; },
    dome: (x, yb, R) => { const ribs = []; for (let q = 1; q < 4; q++) ribs.push(arc(x, yb, 1.3 * R * q / 4, 1.3 * R, Math.PI, TAU, 24)); ribs.push([[x, yb - 1.3 * R], [x, yb]]);
      return { h: 1.3 * R, layers: [L(arc(x, yb, 1.3 * R, 1.3 * R, Math.PI, TAU, 40).concat([[x - 1.3 * R, yb]]), 222, { ang: 180, a: [0.05, 0.6] }, { lines: [lines(ribs, 0.8, 'rgba(30,28,26,0.35)')] }), L(circle(x, yb - 0.45 * R, 0.4 * R), 240, { rad: [0.35, 0.3], r: 1, a: [0, 0.8] })] }; },
    cube: (x, yb, R) => ({ h: 1.9 * R, layers: cube(x, yb - 1.45 * R, 0.95 * R) }),
    chip: (x, yb, R) => { const sz = 1.5 * R, pins = []; for (let q = 0; q < 4; q++) { const o = x - sz / 2 + sz * (q + 0.5) / 4; pins.push(rrect(o - sz * 0.05, yb - sz - sz * 0.14, sz * 0.1, sz * 0.14, 1), rrect(o - sz * 0.05, yb - sz * 0.02, sz * 0.1, sz * 0.12, 1)); }
      return { h: sz * 1.14, layers: [L(pins, 140, null), L(rrect(x - sz / 2, yb - sz, sz, sz * 0.98, sz * 0.08), 66, { ang: 45, a: [0.15, 0.85] }), L(rrect(x - sz * 0.25, yb - sz * 0.75, sz * 0.5, sz * 0.5, sz * 0.04), 210, { ang: 45, a: [0, 0.5] })] }; },
    gear: (x, yb, R) => ({ h: 2 * R, layers: [L(gear(x, yb - R, R, 9), 176, { ang: 60, a: [0.1, 0.7] }, { cut: [circle(x, yb - R, 0.36 * R)] })] }),
    flower: (x, yb, R) => ({ h: 2.6 * R, layers: [L(ribbon([[x, yb], [x - 0.2 * R, yb - 1.2 * R], [x, yb - 1.8 * R]], 2.2, 1.4, 0), 70, null), L(leaf(x, yb - 1.8 * R, x - 0.8 * R, yb - 2.6 * R, 0.3 * R), 230, { ang: 300, a: [0.02, 0.55] }), L(leaf(x, yb - 1.8 * R, x + 0.8 * R, yb - 2.6 * R, 0.3 * R), 170, { ang: 240, a: [0.1, 0.7] }), L(leaf(x, yb - 1.8 * R, x, yb - 2.9 * R, 0.28 * R), 205, { ang: 270, a: [0.05, 0.6] })] }),
    dandelion: (x, yb, R) => { const d = []; for (let ring = 1; ring <= 2; ring++) { const n = 6 * ring + 2; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + ring; d.push(circle(x + 0.42 * R * ring * Math.cos(t), yb - 2 * R + 0.42 * R * ring * Math.sin(t), Math.max(1.1, 0.11 * R), 10)); } }
      return { h: 2.9 * R, layers: [lineLayer([[[x, yb], [x + 0.1 * R, yb - R], [x, yb - 2 * R]]], 1, 'rgba(30,28,26,0.5)'), L(d, 60, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })] }; },
    moon: (x, yb, R) => ({ h: 2 * R, layers: [L(circle(x, yb - R, R), 206, { ang: 45, a: [0.05, 0.75] }, { cut: [circle(x + 0.42 * R, yb - 1.3 * R, 0.88 * R)] })] }),
    stone: (x, yb, R) => ({ h: 0.8 * R, layers: [L(ellipse(x, yb - 0.4 * R, 1.1 * R, 0.4 * R), 150, { ang: 90, a: [0.1, 0.75] })] }),
    drop: (x, yb, R) => ({ h: 1.6 * R, layers: [L(drop(x, yb - 1.1 * R, 0.4 * R, 1.1 * R), 96, { ang: 90, a: [0.2, 0.75] })] }),
  };
  // composite objects for the summits
  OBJ.tower = (x, yb, R) => { const lay = []; for (let q = 0; q < 3; q++) lay.push(...cube(x, yb - 1.45 * R * 0.62 - q * 1.08 * R * 0.62 * 1.0 - q * 0.0, 0.62 * R)); return { h: 3 * 0.62 * R * 1.08 + 0.7 * R, layers: lay }; };
  OBJ.cairn = (x, yb, R) => { const lay = [], st = [[1.0, 0.36], [0.78, 0.3], [0.56, 0.26]]; let y = yb;
    st.forEach(([w, h], q) => { lay.push(L(ellipse(x, y - h * R, w * R, h * R), [196, 140, 176][q], { ang: 90, a: [0.1, 0.75] })); y -= 2 * h * R * 0.92; });
    lay.push(L(circle(x, y - 0.3 * R, 0.3 * R), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })); return { h: yb - y + 0.6 * R, layers: lay }; };
  const WID = { head: 1.4, sphere: 2, dark: 1.8, grid: 2, points: 2, crystal: 1.1, camera: 2.4, frame: 2.4, net: 2.3, splats: 2, dome: 2.6, cube: 1.7, chip: 1.5, gear: 2, flower: 1.6, dandelion: 1.7, moon: 2, stone: 2.2, drop: 0.8, tower: 1.1, cairn: 2 };
  // summits (tall) and foothills (small, in front) per section, drawn from that section's artworks
  const RANGE = {
    research: { hero: ['dome', 'head', 'grid', 'crystal', 'net', 'head', 'points', 'dome', 'crystal', 'splats'], foot: ['camera', 'sphere', 'splats', 'frame', 'dark', 'points'] },
    code: { hero: ['tower', 'points', 'chip', 'crystal', 'gear', 'tower', 'net', 'crystal'], foot: ['cube', 'chip', 'sphere', 'gear'] },
    misc: { hero: ['cairn', 'flower', 'moon', 'dandelion', 'cairn', 'flower', 'dark', 'dandelion'], foot: ['stone', 'sphere', 'drop', 'stone'] },
  };
  const hOf = kind => OBJ[kind](0, 0, 1).h;
  function objectRange(bc, wide) {
    const B = docRect(bc), set = bc.dataset.set, kit = RANGE[set] || RANGE.research, W = document.documentElement.clientWidth;
    const r = rng({ research: 3, code: 5, misc: 7 }[set] || 1);
    const xa = wide ? B.l + 0.5 * B.w : 8, xb = W - 6, ground = B.t + B.h * (wide ? 0.8 : 0.72);
    const Hmin = wide ? 50 : 34, Hmax = wide ? 270 : 120;
    const env = f => Hmin + (Hmax - Hmin) * Math.pow(f, 1.25);
    const back = [], front = [], foot = [];
    let x = xa, k = 0;
    while (x < xb + 20) {
      const f = Math.min(1, Math.max(0, (x - xa) / (xb - xa))), kind = kit.hero[k % kit.hero.length];
      const Hp = env(f) * (0.72 + 0.4 * r()), R = Hp / hOf(kind), w = WID[kind] * R;
      if (x + w > xb + 0.25 * w) break;
      (k % 2 ? back : front).push([kind, x + w / 2, R]);
      x += w * (k % 2 ? 0.55 : 0.7); k++;
    }
    // foothills between the summits
    for (let q = 0; q + 1 < front.length + back.length; q++) {
      const fx = xa + (xb - xa) * ((q + 0.5) / (front.length + back.length)), f = (fx - xa) / (xb - xa), kind = kit.foot[q % kit.foot.length];
      foot.push([kind, fx + (r() - 0.5) * 30, (env(f) * 0.22) / hOf(kind)]);
    }
    for (const [kind, cx, R] of back) pieces.push({ d: 0, alpha: 0.5, layers: OBJ[kind](cx, ground - 4, R).layers });
    for (const [kind, cx, R] of front) pieces.push({ d: 0, layers: OBJ[kind](cx, ground, R).layers });
    for (const [kind, cx, R] of foot) pieces.push({ d: 0, layers: OBJ[kind](cx, ground + 2, R).layers });
    pieces.push({ d: 0, layers: [lineLayer([[[xa - 40, ground + 3], [xb, ground + 3]]], 1, 'rgba(30,28,26,0.35)')] });
  }

  function build() {
    pieces = [];
    const wide = innerWidth >= 1000;
    const aboutEl = document.querySelector('.about-card');
    if (aboutEl) { if (wide) aboutArt(docRect(aboutEl)); else aboutGrid(docRect(aboutEl), false); }
    document.querySelectorAll('canvas.orn.banner[data-set]').forEach(bc => objectRange(bc, wide));
    if (CFG.streams && innerWidth >= 1100) buildStreams(docRect(aboutEl));
    const r = rng(1);
    pieces.forEach(p => prepare(p, r));
  }

  const OFF = [0, 360, 120, 380, 30, 300, 0, 370, 160, 380, 40, 330, 110, 380];
  function addThemeTags() {
    document.querySelectorAll('.pub[data-themes]').forEach(p => {
      if (p.querySelector('.themes')) return;
      const tags = p.dataset.themes.split(',').filter(Boolean);
      const div = document.createElement('div'); div.className = 'themes';
      div.innerHTML = tags.map(id => { const t = THEMES.find(x => x.id === id); return `<span><i style="background:rgb(${t.tone},${t.tone - 2},${t.tone - 6})"></i>${t.name}</span>`; }).join('');
      p.querySelector('h4').before(div);
    });
  }
  function layoutBubbles() {
    const wide = innerWidth >= 1100;
    document.documentElement.classList.toggle('l2-wide', wide);
    document.querySelectorAll('#research .pub').forEach((p, i) => { p.style.marginLeft = wide ? OFF[i % OFF.length] + 'px' : ''; });
  }
  function buildStreams(about) {
    const research = docRect(document.getElementById('research'));
    const pubs = [...document.querySelectorAll('#research .pub')].map(el => ({ el, r: docRect(el), tags: (el.dataset.themes || '').split(',').filter(Boolean) }));
    // theme streams
    const endY = research.b - 70;
    THEMES.forEach((th, t) => {
      const mine = pubs.filter(p => p.tags.includes(th.id));
      if (!mine.length) return;
      const slot = p => { const k = p.tags.indexOf(th.id), n = p.tags.length; return p.r.l + p.r.w * (0.2 + 0.6 * (n === 1 ? 0.5 : k / (n - 1))); };
      const width = remaining => 12 + 4.5 * remaining;
      let x = about.l + about.w * (0.12 + 0.19 * t), y = about.b - 24;
      mine.forEach((p, i) => {
        const sx = slot(p);
        pieces.push(...streamPieces(curve(x, y, sx, p.r.t + 24), width(mine.length - i), width(mine.length - i), th, i === 0));
        x = sx; y = p.r.b - 24;
      });
      const ex = research.l + 640 + t * 70, ey = endY - (t % 2) * 40;
      pieces.push(...streamPieces(curve(x, y, ex, ey), width(1), 3, th, false));
      const r = rng(t + 1), k = t % 3;
      const end = k === 0 ? crystal(ex, ey + 40, 26, 64) : k === 1 ? [L(circle(ex, ey + 26, 20), 234, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] : [L(drop(ex, ey + 40, 12, 32), th.tone, { ang: 90, a: [0.2, 0.8] })];
      pieces.push({ d: 0, layers: end });
      for (let s = 0; s < 3; s++) pieces.push({ d: 0, layers: [L(circle(ex + (r() - 0.5) * 90, ey + 70 + r() * 60, 2.5 + r() * 3, 12), 80, null)] });
    });
  }

  function size() { const D = getDPR(); cv.width = Math.round(innerWidth * D); cv.height = Math.round(innerHeight * D); }
  function frame() {
    const D = getDPR(), H = innerHeight;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const v0 = scrollY - 1.2 * H, v1 = scrollY + 2.2 * H;
    for (const p of pieces) {
      if (p.b[3] < v0 || p.b[1] > v1) { if (p.sprite && (p.b[3] < scrollY - 4 * H || p.b[1] > scrollY + 5 * H)) p.sprite = null; continue; }
      if (!p.sprite) bake(p, 1);
      if (p.b[3] + 400 < scrollY || p.b[1] - 400 > scrollY + H) continue;
      let ox = 0, oy = 0, a = p.alpha ?? 1;
      if (p.drift) { const t = Math.min(1, scrollY / (0.75 * H)), e = t * t; ox = p.drift[0] * e * 3; oy = p.drift[1] * e * 3; a *= 1 - 0.85 * e; }
      if (a < 0.01) continue;
      g.globalAlpha = a;
      g.setTransform(D, 0, 0, D, 0, 0);
      g.drawImage(p.sprite, p.b[0] - scrollX + ox, p.b[1] - scrollY + oy, p.b[2] - p.b[0], p.b[3] - p.b[1]);
      g.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }

  let tmr;
  const rebuild = () => { clearTimeout(tmr); tmr = setTimeout(() => { if (CFG.streams) layoutBubbles(); size(); build(); }, 200); };
  if (CFG.streams) { addThemeTags(); layoutBubbles(); }
  addEventListener('resize', rebuild);
  new ResizeObserver(rebuild).observe(document.querySelector('main'));
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(() => { size(); build(); requestAnimationFrame(frame); });
})();
