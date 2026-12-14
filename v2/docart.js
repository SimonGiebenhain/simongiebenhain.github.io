/* Art attached to the page (scrolls with the content), drawn with the art.js grain pipeline:
 *  - About: a pillow-shaped coordinate grid around the card that funnels into a bottleneck, out of which
 *    rays, forms and the head emerge (wide); a plain grid around the card on narrow screens,
 *  (the section banners' strips live in art.js: each composition starts as a strip beside its banner),
 *  - optional (ART_CONFIG.streams): level-2 theme streams through the publication bubbles.
 */
(() => {
  'use strict';
  const A = window.__art;
  if (!A) return;
  const { gear, cube, leaf, eye, rrect, fibSphere, L, lines, ribbon, bez, offsetLine, circle, ellipse, arc, crystal, drop, prepare, bake, rng, gridSphere, arrow, getDPR } = A.lib;
  const CFG = window.ART_CONFIG || {};
  const DESK = +(new URLSearchParams(location.search).get('d') ?? window.DESK_MODE ?? (CFG.streams ? 0 : 6));
  const CTR = DESK === 7 || DESK === 8 || DESK === 10;
  const TALL = DESK === 1 || DESK === 5 || DESK === 6;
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

  function gridPanel(A, mr = 48) {
    const W = document.documentElement.clientWidth;
    // 1) distorted pillow-shaped grid panel around the card, with a margin to the page rim
    const x0 = Math.max(18, A.l - 44), y0 = Math.max(74, A.t - 40), y1 = A.b + 44, xr = A.r + mr;
    const Hd = y1 - y0, b = 26;
    // a strongly warped sheet: pillow bulge, a diagonal shear wave and a twist towards the right edge
    const P = (u, v) => {
      const bu = b * Math.sin(Math.PI * u), bv = b * Math.sin(Math.PI * v);
      let x = x0 + u * (xr - x0) + bv * (2 * u - 1), y = y0 + v * Hd + bu * (2 * v - 1);
      x += 22 * Math.sin(TAU * (0.9 * v + 0.35 * u) + 0.5) * Math.sin(Math.PI * u);
      y += 20 * Math.sin(TAU * (0.8 * u + 0.4 * v) + 1.2) * Math.sin(Math.PI * v);
      y += 26 * u * u * (v - 0.5) * Math.sin(Math.PI * u * 0.9);
      return [x, y];
    };
    const edge = [], N = 90;
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
    const nu = Math.round((xr - x0) / 40), nv = Math.round(Hd / 40), grid = [];
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const c = []; for (let i = 0; i <= N; i++) c.push(P(i / N, k / nv)); grid.push(c); }
    pieces.push({ d: 0, layers: [L(edge, 240, { ang: 20, a: [0.0, 0.2] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.2)'), lines([edge], 1.1, 'rgba(30,28,26,0.45)', true)] })] });
    const o = P(0, 1), ex = P(0.12, 1), ey = P(0, 0.72);
    const ax = (a, c) => L(arrow(a[0], a[1], c[0], c[1], 13), 40, null, { lines: [lines([[a, c]], 1.5, 'rgba(30,28,26,0.8)', true)] });
    pieces.push({ d: 0, layers: [ax(o, ex), ax(o, ey), L(circle(o[0], o[1], 4.5), 40, null)] });
    return { P, x0, y0, y1, xr, Hd, W };
  }
  const STR = [
    { name: 'parametric models', tone: 234, dark: false, v: 0.16, w: 22, to: [346, 318] },
    { name: 'neural rendering', tone: 196, dark: false, v: 0.33, w: 26, to: [372, 380] },
    { name: 'generative models', tone: 150, dark: true, v: 0.5, w: 30, to: [298, 452] },
    { name: 'capture & data', tone: 104, dark: true, v: 0.67, w: 24, to: [322, 488] },
    { name: '3D shape learning', tone: 64, dark: true, v: 0.84, w: 20, to: [332, 548] },
  ];
  // ---------- centred About: capture on the left -> the grid around the card -> streams -> the head on the right ----------
  function aboutCentered(A) {
    const { P, x0, y0, y1, xr, Hd, W } = gridPanel(A, 36);
    const wingR = W - xr, n = STR.length, lw = 20, nw = 7;
    const s = Math.min(0.9, (wingR - 86) / 450, (0.7 * Hd - 56) / 578);
    // left margin: an arc of cameras looking at the grid
    const sL = Math.min(1.15, Math.max(0.55, x0 / 300));
    if (x0 > 150) {
      const cxA = x0 + 50 * sL, cyA = (y0 + y1) / 2, R = Math.min(x0 + 50 * sL - 34, Hd * 0.56), arc = [], cams = [], rays = [], ends = [];
      for (let i = 0; i <= 60; i++) { const t = Math.PI * (0.64 + 0.72 * i / 60); arc.push([cxA + R * Math.cos(t), cyA - R * Math.sin(t)]); }
      for (let i = 0; i <= 8; i++) {
        const t = Math.PI * (0.64 + 0.72 * i / 8), c = [cxA + R * Math.cos(t), cyA - R * Math.sin(t)], e = P(0.015, 0.1 + 0.8 * i / 8);
        cams.push(circle(c[0], c[1], 8.5 * sL)); rays.push(...dashed([c[0] + 12, c[1]], [e[0] - 4, e[1]], 4, 5)); ends.push(circle(e[0] - 3, e[1], 2.4, 10));
      }
      pieces.push({ d: 0, drift: [-10, 0], alpha: 0.9, layers: [lineLayer(rays, 0.9, 'rgba(30,28,26,0.36)'), L(ends, 60, null)] });
      pieces.push({ d: 0, drift: [-70, 0], layers: [L(cams, 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines([arc], 1.1, 'rgba(30,28,26,0.4)', true)] })] });
      const dc = [16 + 46 * sL, y0 + 50 * sL];
      pieces.push({ d: 0, drift: [-50, -70], layers: [L(circle(dc[0], dc[1], 44 * sL), 214, { ang: 45, a: [0.0, 0.6] }, { lines: [lines([circle(dc[0], dc[1], 33 * sL), circle(dc[0], dc[1], 22 * sL)], 0.8, 'rgba(255,255,255,0.45)')] }), ...crystal(dc[0] + 10 * sL, dc[1] + 86 * sL, 10 * sL, 26 * sL)] });
      const cq = [14 + 56 * sL, y1 + 6];
      pieces.push({ d: 0, drift: [-40, 80], layers: [L(ellipse(cq[0], cq[1], 58 * sL, 15 * sL), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(cq[0] + 3, cq[1] - 27 * sL, 39 * sL, 13 * sL), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(cq[0] + 1, cq[1] - 56 * sL, 18 * sL), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
      const dq = [x0 * 0.72, y1 + 42];
      pieces.push({ d: 0, drift: [-10, 60], layers: [L(drop(dq[0], dq[1] - 44 * sL, 7 * sL, 20 * sL), 90, { ang: 90, a: [0.2, 0.7] }, { lines: [lines([ellipse(dq[0], dq[1], 34 * sL, 6 * sL), ellipse(dq[0], dq[1], 60 * sL, 10 * sL), ellipse(dq[0], dq[1], 86 * sL, 15 * sL)], 0.9, 'rgba(30,28,26,0.38)', true)] })] });
    }
    if (s < 0.28) return;
    // right margin: the streams leave the grid, fall as labelled lanes, squeeze through an upright bottleneck and fan onto the face
    const laneC = xr + 78, hb = Math.min(y1 + 70, Math.max(y1, innerHeight - 14)), hx = laneC + 210 * s, neckY = hb - 578 * s - 8;
    const X = lx => hx + (lx - 472) * s, Y = ly => hb - (800 - ly) * s;
    const disc = [X(650), Y(250)], rc = bez([590, 300, 700, 250, 830, 350, 770, 460, 710, 570, 800, 640, 870, 580]).map(([x, y]) => [X(x), Y(y)]);
    pieces.push({ d: 0, drift: [50, -60], layers: [L(circle(disc[0], disc[1], 108 * s), 214, { ang: 45, a: [0.0, 0.6] }, { lines: [lines([circle(disc[0], disc[1], 84 * s), circle(disc[0], disc[1], 60 * s)], 0.8, 'rgba(255,255,255,0.45)')] })] });
    pieces.push({ d: 0, drift: [60, -10], layers: [L(ribbon(rc, 84 * s, 20 * s, 0.3), 240, { ang: 75, a: [0.03, 0.55] }, { lines: [lines([offsetLine(rc, -18 * s), offsetLine(rc, 0), offsetLine(rc, 18 * s)], 0.8, 'rgba(255,255,255,0.65)')] })] });
    STR.forEach((st, k) => {
      const lx = laneC + ((n - 1) / 2 - k) * lw, nx = laneC + ((n - 1) / 2 - k) * nw, sq0 = neckY - 78;
      const [ex0, ey0] = P(0.97, 0.05 + 0.036 * k), a0 = [ex0 - 12, ey0], r0 = Math.max(18, lx - a0[0]);
      const c1 = bez([a0[0], a0[1], lx, a0[1], lx, a0[1], lx, a0[1] + r0], 16), y1s = a0[1] + r0;
      for (let y = y1s + 8; y < sq0; y += 8) c1.push([lx, y]); c1.push([lx, sq0]);
      const cS = bez([lx, sq0, lx, sq0 + 34, nx, neckY - 52, nx, neckY - 18], 20), c2 = [[nx, neckY - 18], [nx, neckY + 18]];
      const tgt = [X(st.to[0]) - 7, Y(st.to[1])];
      const c3 = bez([nx, neckY + 18, nx, neckY + 18 + (tgt[1] - neckY) * 0.62, tgt[0] - 40 * s - 8, tgt[1], tgt[0] - 10, tgt[1]], 40);
      const edge = st.dark ? 'rgba(255,255,255,0.3)' : 'rgba(30,28,26,0.3)';
      const lay = [
        L(ribbon(c1, lw, lw, 0), st.tone, { ang: 0, a: [0.25, 0.25] }, { lines: [lines([offsetLine(c1, -lw * 0.32)], 0.7, edge)] }),
        L(ribbon(cS, lw, nw, 0), st.tone, { ang: 0, a: [0.25, 0.25] }),
        L(ribbon(c2, nw, nw, 0), st.tone, { ang: 0, a: [0.3, 0.3] }),
        L(ribbon(c3, nw, 2.5, 0), st.tone, { ang: 0, a: [0.25, 0.25] }, { lines: [lines([offsetLine(c3, 0)], 0.6, edge)] }),
        L(arrow(c3[c3.length - 2][0], c3[c3.length - 2][1], tgt[0], tgt[1], 11), Math.max(30, st.tone - 40), null),
      ];
      const lab = c1.filter(q => q[0] === lx && q[1] >= y1s + 4).map(q => [q[0] - 4, q[1]]);
      if (lab.length > 9) lay.push(L([lab[0], lab[1]], null, null, { text: { line: lab, str: st.name, size: 11, color: st.dark ? 'rgba(246,243,236,0.95)' : 'rgba(30,28,26,0.85)', spacing: 0.5 } }));
      pieces.push({ d: 0, layers: lay });
    });
    const cw = (n * nw) / 2 + 6;
    pieces.push({ d: 0, layers: [L(rrect(laneC - cw - 7, neckY - 30, 7, 60, 3), 52, { ang: 0, a: [0.2, 0.7] }), L(rrect(laneC + cw, neckY - 30, 7, 60, 3), 52, { ang: 0, a: [0.2, 0.7] }),
      L(ellipse(laneC, neckY - 30, cw + 6, 5), 70, { ang: 90, a: [0.2, 0.7] }), L(ellipse(laneC, neckY + 30, cw + 6, 5), 70, { ang: 90, a: [0.2, 0.7] })] });
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]);
    const iso = []; for (let k = 0; k < 10; k++) iso.push(ellipse(X(520), Y(420), (30 + 28 * k) * s, (40 + 36 * k) * s, -0.2));
    pieces.push({ d: 0, drift: [30, -20], layers: [
      L(headPts.map(([x, y]) => [x + 9, y + 10]), 60, null, { op: 0.14 }),
      L(headPts, 233, { ang: 15, a: [0.0, 0.58] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.7)'), lines([headPts], 1.4, 'rgba(30,28,26,0.6)', true)] }),
      ...eye(X(372), Y(380), 40 * s, -3),
    ] });
    pieces.push({ d: 0, drift: [20, -90], layers: [L(ellipse(X(490), Y(210), 72 * s, 18 * s), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(X(494), Y(177), 48 * s, 16 * s), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(X(492), Y(141), 22 * s), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    pieces.push({ d: 0, drift: [40, 60], layers: [gridSphere(X(250), Y(772), 44 * s)] });
    const r = rng(23);
    for (let k = 0; k < 8; k++) { const x = X(240 + r() * 520), y = Y(-60 + r() * 900); if (x > W - 12 || x < xr + 20 || (x < laneC + 70 && y < neckY + 40)) continue; pieces.push({ d: 0, drift: [(r() - 0.5) * 200, (r() - 0.5) * 200], layers: r() < 0.5 ? crystal(x, y, 7 + r() * 8, 18 + r() * 16) : [L(circle(x, y, 2 + r() * 3.5, 12), 90, null)] }); }
  }

  // ---------- About artworks without bottleneck (?a=1..3): a convex, sharp-cornered coordinate sheet next to the card ----------
  const ABOUT = +(new URLSearchParams(location.search).get('a') ?? window.ABOUT_MODE ?? 7);
  // convex sheet: four sharp corners, edges bowed outwards, optional bump in the interior (zero at the rim)
  function sheet(c00, c10, c11, c01, bow, bump) {
    const un = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    const eu = un(c00, c10), ev = un(c00, c01);
    return (u, v) => {
      const x = (1 - u) * (1 - v) * c00[0] + u * (1 - v) * c10[0] + u * v * c11[0] + (1 - u) * v * c01[0];
      const y = (1 - u) * (1 - v) * c00[1] + u * (1 - v) * c10[1] + u * v * c11[1] + (1 - u) * v * c01[1];
      const bu = bow * Math.sin(Math.PI * v) * (2 * u - 1), bv = bow * Math.sin(Math.PI * u) * (2 * v - 1);
      return [x + eu[0] * bu + ev[0] * bv, y + eu[1] * bu + ev[1] * bv - (bump ? bump(u, v) * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) : 0)];
    };
  }
  function sheetPiece(P, nu, nv, tone, drift) {
    const N = 60, edge = [], grid = [];
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 1; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N - 1; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N - 1; i > 0; i--) edge.push(P(0, i / N));
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(i / N, k / nv)); grid.push(a); }
    pieces.push({ d: 0, drift, layers: [L(edge.map(([x, y]) => [x + 7, y + 9]), 60, null, { op: 0.1 }), L(edge, 246, { ang: 25, a: [0.0, 0.95] }, { lines: [lines(grid, 0.8, 'rgba(255,255,255,0.5)'), lines([edge], 1.2, 'rgba(30,28,26,0.55)', true)] })] });
  }
  const label = (a, b, str, size = 12, color = 'rgba(30,28,26,0.78)') => { const pts = []; for (let i = 0; i <= 20; i++) pts.push([a[0] + (b[0] - a[0]) * i / 20, a[1] + (b[1] - a[1]) * i / 20]); return L([pts[0], pts[1]], null, null, { text: { line: pts, str, size, color, spacing: 0.6 } }); };
  const axis = (a, b, w = 1.4) => L(arrow(a[0], a[1], b[0], b[1], 11), 40, null, { lines: [lines([[a, b]], w, 'rgba(30,28,26,0.8)', true)] });
  function headPiece(hx, hb, s, drift) {
    const X = lx => hx + (lx - 472) * s, Y = ly => hb - (800 - ly) * s;
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]);
    const iso = []; for (let k = 0; k < 10; k++) iso.push(ellipse(X(520), Y(420), (30 + 28 * k) * s, (40 + 36 * k) * s, -0.2));
    pieces.push({ d: 0, drift, layers: [
      L(headPts.map(([x, y]) => [x + 9, y + 10]), 60, null, { op: 0.14 }),
      L(headPts, 233, { ang: 15, a: [0.0, 0.58] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.7)'), lines([headPts], 1.4, 'rgba(30,28,26,0.6)', true)] }),
      ...eye(X(372), Y(380), 40 * s, -3),
    ] });
    return { X, Y };
  }
  const FACE = [[346, 318], [372, 380], [298, 452], [322, 488], [332, 548]];
  function aboutNew(A) {
    const W = document.documentElement.clientWidth;
    const x0 = A.r - 150, x1 = W - 12, y0 = 86, y1 = A.b + 44, w = x1 - x0, h = y1 - y0;
    if (w < 420) return;
    const at = (fx, fy) => [x0 + fx * w, y0 + fy * h], r = rng(31);
    const disc = (c, R, dr) => pieces.push({ d: 0, drift: dr, layers: [L(circle(c[0], c[1], R), 214, { ang: 45, a: [0.0, 0.6] }, { lines: [lines([circle(c[0], c[1], R * 0.78), circle(c[0], c[1], R * 0.56)], 0.8, 'rgba(255,255,255,0.45)')] })] });
    const cairn = (x, y, s, dr) => pieces.push({ d: 0, drift: dr, layers: [L(ellipse(x, y, 72 * s, 18 * s), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(x + 4 * s, y - 33 * s, 48 * s, 16 * s), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(x + 2 * s, y - 69 * s, 22 * s), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    // flowing folded band, cloud and strings of diamonds: the vocabulary of the reference artworks
    const flow = (f, w0, w1, tone, ang, dr, sw = 0.35) => { const c = bez(f.flatMap((v, i) => (i % 2 ? y0 + v * h : x0 + v * w)), 60); pieces.push({ d: 0, drift: dr, layers: [L(ribbon(c, w0, w1, sw), 246, { ang, a: [0.0, 0.92] }, { lines: [lines([offsetLine(c, -w0 * 0.22), offsetLine(c, 0), offsetLine(c, w0 * 0.22)], 0.8, 'rgba(255,255,255,0.5)')] })] }); };
    const cloudP = (cx, cy, cw) => { const ch = cw * 0.16; return [rrect(cx - cw / 2, cy - ch, cw, ch, ch / 2), circle(cx - cw * 0.12, cy - ch * 1.15, cw * 0.2), circle(cx + cw * 0.16, cy - ch * 0.95, cw * 0.14), circle(cx - cw * 0.33, cy - ch * 0.75, cw * 0.1)].map(pl => pl.map(([x, y]) => [x, Math.min(y, cy)])); };
    const cloud = (p, cw, dr) => pieces.push({ d: 0, drift: dr, layers: [L(cloudP(p[0], p[1], cw), 150, { ang: 90, a: [0.15, 0.8] })] });
    const string = (p, n, sz, dr) => { const lay = []; let y = p[1]; for (let i = 0; i < n; i++) { const k = 1 - 0.22 * i; lay.push(...crystal(p[0], y, sz * k, sz * 2.4 * k)); y += sz * 3.3 * k; } lay.push(L(drop(p[0], y + sz * 0.6, sz * 0.32, sz * 0.9), 90, { ang: 90, a: [0.2, 0.7] })); pieces.push({ d: 0, drift: dr, layers: lay }); };
    const sparks = (n, ok) => { for (let k = 0; k < n; k++) { const p = at(0.24 + r() * 0.74, r()); if (!ok(p)) continue; pieces.push({ d: 0, drift: [(r() - 0.5) * 200, (r() - 0.5) * 200], layers: r() < 0.5 ? crystal(p[0], p[1], 7 + r() * 9, 18 + r() * 18) : [L(circle(p[0], p[1], 2 + r() * 3.5, 12), 90, null)] }); } };

    if (ABOUT === 1) {
      // 1) latent space -> avatar: a curved latent sheet with samples and an optimisation path; one code is decoded into the head
      const P = sheet(at(0.0, 0.66), at(0.5, 0.44), at(0.97, 0.72), at(0.44, 0.985), 14, (u, v) => 0.2 * h * Math.exp(-((u - 0.52) ** 2 + (v - 0.48) ** 2) / 0.07) - 0.06 * h * Math.exp(-((u - 0.2) ** 2 + (v - 0.7) ** 2) / 0.03));
      const s = Math.min((0.5 * h) / 578, (0.34 * w) / 378), hx = x0 + 0.63 * w, hb = y0 + 0.6 * h;
      flow([1.03, 0.0, 0.74, 0.06, 1.02, 0.34, 0.8, 0.5, 0.62, 0.64, 0.52, 0.9, 0.2, 0.84], 190 * s, 46 * s, 236, 70, [60, -20]);
      disc([hx + 150 * s, hb - 470 * s], 118 * s, [50, -60]);
      sheetPiece(P, 13, 13, 238, [10, 50]);
      const o = P(0, 1), e1 = P(0.22, 1), e2 = P(0, 0.74);
      pieces.push({ d: 0, drift: [0, 40], layers: [axis(o, e1), axis(o, e2), L(circle(o[0], o[1], 4), 40, null)] });
      // samples on the sheet (three soft clusters) and a descent path up the hill
      const dots = [[], [], []];
      for (let k = 0; k < 54; k++) { const g = k % 3, c = [[0.28, 0.42], [0.74, 0.62], [0.45, 0.8]][g], u = c[0] + (r() - 0.5) * 0.3, v = c[1] + (r() - 0.5) * 0.3; if (u < 0.06 || u > 0.94 || v < 0.06 || v > 0.94) continue; const p = P(u, v); dots[g].push(circle(p[0], p[1], 2.2 + r() * 2.2, 10)); }
      pieces.push({ d: 0, drift: [10, 50], layers: [L(dots[0], 40, null), L(dots[1], 246, null, { lines: [lines(dots[1], 0.7, 'rgba(30,28,26,0.55)', true)] }), L(dots[2], 246, null, { lines: [lines(dots[2], 0.7, 'rgba(30,28,26,0.55)', true)] })] });
      const path = [], steps = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40; path.push(P(0.16 + 0.37 * t + 0.08 * Math.sin(t * 5), 0.84 - 0.36 * t)); }
      for (let i = 0; i < 9; i++) { const p = path[Math.round(i * 4.6)]; steps.push(circle(p[0], p[1], 1.6 + i * 0.45, 10)); }
      const z = path[40];
      pieces.push({ d: 0, drift: [10, 50], layers: [lineLayer([path], 1.1, 'rgba(255,255,255,0.75)'), L(steps, 30, null), L(circle(z[0], z[1], 11), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] }, { lines: [lines([circle(z[0], z[1], 11)], 1, 'rgba(30,28,26,0.6)', true)] })] });
      const { X, Y } = headPiece(hx, hb, s, [30, -30]);
      cairn(X(490), Y(210), s, [20, -90]);
      // decoder: the code z fans out onto the face
      const fan = FACE.map(([fx, fy]) => { const t = [X(fx) - 8, Y(fy)]; return { c: bez([z[0], z[1] - 12, z[0] - 30 * s, z[1] - 120 * s, t[0] - 90 * s, t[1] + 30 * s, t[0], t[1]], 30), t }; });
      pieces.push({ d: 0, drift: [0, 0], layers: [...fan.map((f, k) => L(ribbon(f.c, 6.5, 1.6, 0), 50 + 36 * k, { ang: 0, a: [0.25, 0.25] })), L(fan.map(f => arrow(f.c[27][0], f.c[27][1], f.t[0], f.t[1], 9)), 50, null)] });
      cloud(at(0.36, 0.3), 0.17 * w, [-30, -40]); string(at(0.3, 0.05), 3, 9, [-20, -80]); string([Math.min(W - 26, X(800)), Y(560)], 2, 8, [60, 30]);
      const cams = [], arc = []; for (let i = 0; i <= 40; i++) { const t = Math.PI * (1.12 + 0.5 * i / 40); arc.push([X(480 + 390 * Math.cos(t)), Y(470 + 390 * Math.sin(t))]); if (i % 5 === 0) cams.push(circle(arc[i][0], arc[i][1], 8.5 * s)); }
      pieces.push({ d: 0, drift: [-20, -70], layers: [L(cams, 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines([arc], 1.1, 'rgba(30,28,26,0.4)', true)] })] });
      sparks(12, p => p[1] < y0 + 0.4 * h && p[0] > A.r + 20 && (p[0] < z[0] - 150 * s || p[0] > X(730)));
    } else if (ABOUT === 2) {
      // 2) image -> network -> avatar: a pixel plane, a small network, and the head it predicts
      const P = sheet(at(0.17, 0.2), at(0.385, 0.32), at(0.37, 0.86), at(0.13, 0.98), 10, null), nu = 8, nv = 10;
      flow([0.2, 0.16, 0.42, -0.02, 0.6, 0.3, 0.8, 0.16, 0.96, 0.06, 1.04, 0.3, 0.9, 0.5], 60 * 1, 150 * 1, 236, 60, [40, -40]);
      sheetPiece(P, nu, nv, 238, [-30, 30]);
      const cells = [[], []]; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = r(); if (q > 0.34) continue; (q < 0.14 ? cells[0] : cells[1]).push([P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)]); }
      pieces.push({ d: 0, drift: [-30, 30], layers: [L(cells[0], 70, null, { op: 0.75 }), L(cells[1], 150, null, { op: 0.6 })] });
      const s = Math.min((0.62 * h) / 578, (0.27 * w) / 378), hx = x1 - 250 * s, hb = y0 + 0.84 * h;
      disc([hx + 120 * s, hb - 480 * s], 112 * s, [50, -60]);
      const { X, Y } = headPiece(hx, hb, s, [40, -20]);
      cairn(X(490), Y(210), s, [20, -90]);
      const cols = [4, 6, 6, 4], cx = k => x0 + w * (0.455 + 0.062 * k), cyN = y0 + 0.57 * h, gap = Math.min(46, (0.5 * h) / 5);
      const node = (k, i) => [cx(k) + 6 * Math.sin(i * 1.7 + k), cyN + (i - (cols[k] - 1) / 2) * gap];
      const edges = []; for (let k = 0; k < 3; k++) for (let i = 0; i < cols[k]; i++) for (let j = 0; j < cols[k + 1]; j++) edges.push([node(k, i), node(k + 1, j)]);
      const inp = []; for (let i = 0; i < cols[0]; i++) { const a = P(1, 0.2 + 0.6 * i / (cols[0] - 1)); inp.push(...dashed([a[0] + 4, a[1]], node(0, i), 4, 4)); }
      const out = FACE.slice(0, 4).map(([fx, fy], i) => { const a = node(3, i), t = [X(fx) - 8, Y(fy)]; return { c: bez([a[0], a[1], a[0] + 40 * s, a[1], t[0] - 50 * s, t[1], t[0], t[1]], 24), t }; });
      pieces.push({ d: 0, drift: [0, 10], alpha: 0.95, layers: [lineLayer(edges, 0.6, 'rgba(30,28,26,0.22)'), lineLayer(inp, 0.9, 'rgba(30,28,26,0.4)'), ...out.map((f, k) => L(ribbon(f.c, 5.5, 1.6, 0), 60 + 30 * k, { ang: 0, a: [0.25, 0.25] })), L(out.map(f => arrow(f.c[21][0], f.c[21][1], f.t[0], f.t[1], 9)), 50, null)] });
      cols.forEach((n, k) => { const cs = []; for (let i = 0; i < n; i++) { const p = node(k, i); cs.push(circle(p[0], p[1], 9.5)); } pieces.push({ d: 0, drift: [(k - 1.5) * 12, 20], layers: [L(cs, [226, 170, 120, 70][k], { rad: [0.35, 0.3], r: 1, a: [0.05, 0.75] }, { lines: [lines(cs, 0.9, 'rgba(30,28,26,0.5)', true)] })] }); });
      // a neuron on a string of beads, a cloud and diamonds instead of labels
      const nb = at(0.5, 0.12), den = []; for (let q = 0; q < 7; q++) { const t = q / 7 * TAU + 0.3, l = (30 + 16 * ((q * 7) % 3)); den.push(ribbon(bez([nb[0], nb[1], nb[0] + l * 0.5 * Math.cos(t + 0.3), nb[1] + l * 0.5 * Math.sin(t + 0.3), nb[0] + l * Math.cos(t), nb[1] + l * Math.sin(t)], 12), 4.5, 0.8, 0)); }
      const beads = []; for (let q = 0; q < 6; q++) beads.push(circle(nb[0], nb[1] + 26 + q * 15, 4.2 - q * 0.45, 12));
      pieces.push({ d: 0, drift: [0, -70], layers: [L(den, 60, null), L(beads, 60, null), ...eye(nb[0], nb[1], 26, 0)] });
      cloud(at(0.78, 0.2), 0.16 * w, [40, -50]); string(at(0.66, 0.02), 3, 8, [10, -80]);
      sparks(10, p => p[0] > A.r + 16 && p[1] > y0 + 0.24 * h && (p[1] < cyN - 3.2 * gap || p[1] > cyN + 3.2 * gap) && (p[0] < X(300) || p[0] > X(730)));
    } else {
      // 3) capture volume: the head on a ground grid with x / y / z axes, cameras around it, its back dissolving into 3D Gaussians
      const P = sheet(at(0.02, 0.74), at(0.5, 0.56), at(0.97, 0.76), at(0.46, 0.985), 12, null);
      const s = Math.min((0.66 * h) / 578, (0.36 * w) / 378), hx = x0 + 0.56 * w, hb = y0 + 0.8 * h;
      flow([0.16, 0.5, 0.3, 0.2, 0.5, 0.42, 0.66, 0.2, 0.86, -0.04, 1.06, 0.2, 0.96, 0.44], 54, 170 * s, 236, 60, [40, -40]);
      disc([hx + 170 * s, hb - 450 * s], 108 * s, [50, -60]);
      sheetPiece(P, 12, 12, 238, [10, 50]);
      const o = P(0.5, 1), ax1 = P(0.8, 1), ax2 = P(0.22, 1), ax3 = [o[0], o[1] - 0.2 * h];
      pieces.push({ d: 0, drift: [0, 40], layers: [axis(o, ax1), axis(o, ax2), axis(o, ax3), L(circle(o[0], o[1], 4), 40, null), label([ax1[0] + 6, ax1[1] + 4], [ax1[0] + 30, ax1[1] + 4], 'x', 14), label([ax2[0] - 16, ax2[1] + 4], [ax2[0] + 10, ax2[1] + 4], 'y', 14), label([ax3[0] + 8, ax3[1] + 6], [ax3[0] + 30, ax3[1] + 6], 'z', 14)] });
      // camera ring behind the head
      const rc = [hx + 30 * s, hb - 330 * s], rx = Math.min(0.46 * w, 520 * s), ry = 0.13 * h, ring = ellipse(rc[0], rc[1], rx, ry), view = [], camsB = [], camsF = [];
      for (let i = 0; i < 8; i++) { const t = (i + 0.35) / 8 * TAU, c = [rc[0] + rx * Math.cos(t), rc[1] + ry * Math.sin(t)], front = Math.sin(t) > 0; if (c[0] < A.r + 14 || c[0] > W - 16) continue; (front ? camsF : camsB).push(c); view.push(...dashed(c, [rc[0] + (c[0] - rc[0]) * 0.3, rc[1] + (c[1] - rc[1]) * 0.3 - 20 * s], 4, 5)); }
      const camL = cs => cs.flatMap(c => eye(c[0], c[1], 34, c[0] < rc[0] ? 3 : -3));   // the cameras are eyes
      pieces.push({ d: 0, drift: [0, -30], alpha: 0.9, layers: [lineLayer([ring], 1, 'rgba(30,28,26,0.35)'), lineLayer(view, 0.8, 'rgba(30,28,26,0.32)'), ...camL(camsB)] });
      const { X, Y } = headPiece(hx, hb, s, [30, -20]);
      // 3D Gaussians: the back of the head breaks up into splats
      const sp = [[], [], []]; for (let k = 0; k < 46; k++) { const d = r(), a0 = -1.2 + r() * 2.1, rad = (150 + 330 * d) * s, c = [X(540) + rad * Math.cos(a0) * 1.05, Y(470) + rad * Math.sin(a0) * 0.95]; if (c[0] > W - 14 || c[1] < y0 || c[0] < X(540)) continue; const sz = (26 - 16 * d) * s; sp[k % 3].push(ellipse(c[0], c[1], sz * (0.8 + r()), sz * (0.3 + 0.4 * r()), r() * Math.PI)); }
      pieces.push({ d: 0, drift: [90, -20], layers: [L(sp[0], 200, { ang: 60, a: [0.1, 0.6] }, { op: 0.85 }), L(sp[1], 130, { ang: 20, a: [0.1, 0.6] }, { op: 0.8 }), L(sp[2], 70, { ang: 100, a: [0.1, 0.6] }, { op: 0.75 })] });
      pieces.push({ d: 0, drift: [0, 20], layers: camL(camsF) });
      cloud(at(0.34, 0.16), 0.16 * w, [-30, -50]); string(at(0.27, 0.3), 3, 8, [-20, -40]);
      sparks(9, p => p[1] < y0 + 0.3 * h && p[0] > A.r + 20 && (p[0] < X(300) || p[0] > X(730)));
    }
  }

  // ---------- About artwork 4: one dense, flowing composition in the idiom of the reference artworks ----------
  // an avatar whose head unfurls into bands: a gridded band (curved space), a film strip that dissolves into noise (video diffusion),
  // a fabric fold with eyes (vision), plus a neuron on a string of beads, a wire sphere and a small gripper holding a diamond
  function aboutRef(A) {
    const W = document.documentElement.clientWidth;
    const x0 = A.r - 150, x1 = W - 12, y0 = 86, y1 = A.b + 44, w = x1 - x0, h = y1 - y0;
    if (w < 420) return;
    const s = Math.min(w / 700, h / 650), bx = x1 - 700 * s, by = y0 + (h - 650 * s) / 2;
    const U = (x, y) => [bx + x * s, by + y * s], UU = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(bx + a[i] * s, by + a[i + 1] * s); return o; };
    const r = rng(47), white = a => `rgba(255,255,255,${a})`, dark = a => `rgba(30,28,26,${a})`;
    const band = (ctrl, w0, w1, sw, n = 70) => { const c = bez(UU(ctrl), n); return { c, poly: ribbon(c, w0 * s, w1 * s, sw) }; };
    const veins = (b, fr) => fr.map(f => b.poly.slice(0, b.c.length).map((p, i) => { const q = b.poly[b.poly.length - 1 - i]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }));
    const ribs = (b, step) => { const o = []; for (let i = step; i < b.c.length - 1; i += step) o.push([b.poly[i], b.poly[b.poly.length - 1 - i]]); return o; };
    // two concave coordinate sheets frame the card: one shifted up and to the left, one down and to the right (the card covers the rest).
    // The axes of the first run left-to-right and top-to-bottom, those of the second right-to-left and bottom-to-top.
    const frame = (xa, ya, xb, yb, ang, oc) => {
      const PF = sheet([xa, ya], [xb, ya], [xb, yb], [xa, yb], -Math.min(26, 0.09 * Math.min(xb - xa, yb - ya)), null), N = 60, edge = [], grid = [], nu = Math.round((xb - xa) / 48), nv = Math.round((yb - ya) / 48);
      for (let i = 0; i <= N; i++) edge.push(PF(i / N, 0)); for (let i = 1; i <= N; i++) edge.push(PF(1, i / N)); for (let i = N - 1; i >= 0; i--) edge.push(PF(i / N, 1)); for (let i = N - 1; i > 0; i--) edge.push(PF(0, i / N));
      for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(PF(k / nu, i / N)); grid.push(a); }
      for (let k = 1; k < nv; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(PF(i / N, k / nv)); grid.push(a); }
      const o = PF(oc, oc), e1 = PF(oc, oc ? 0.64 : 0.36), e2 = PF(oc ? 0.7 : 0.3, oc);
      pieces.push({ d: 0, layers: [L(edge, 244, { ang, a: [0.0, 0.3] }, { lines: [lines(grid, 0.8, dark(0.34)), lines([edge], 1.2, dark(0.5), true)] }), axis(o, e1), axis(o, e2), L(circle(o[0], o[1], 4.5), 40, null)] });
    };
    frame(A.l - 58, A.t - 46, A.r - 110, A.b - 90, 200, 0);
    frame(A.r - 236, A.b - 150, A.r + 44, A.b + 36, 20, 1);   // small: it only balances the first one across the diagonal
    // 0) soft dark haze behind the whole mass
    const hz = U(480, 330);
    pieces.push({ d: 0, drift: [0, 0], layers: [L(circle(hz[0], hz[1], 350 * s), null, { rad: [0.5, 0.5], r: 0.5, a: [ABOUT >= 5 ? 0.22 : 0.34, 0] })] });
    if (ABOUT >= 5) {   // faceless alternatives, same idiom: 5 manifold landscape, 6 sliced bust, 7 balanced totem
      const sh = (poly, d = 8) => L(poly.map(([x, y]) => [x + d * 0.7 * s, y + d * s]), 40, null, { op: 0.12 });
      const film = (ctrl, drift, np = 84, sw = 0.05) => {
        const fs = band(ctrl, 56, 48, sw, np), n = fs.c.length, frames = [], holes = [];
        for (let i = 3; i + 6 < n; i += 9) { const a = fs.c[i], b2 = fs.c[i + 6], dx = b2[0] - a[0], dy = b2[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 17 * s, ny = dx / l * 17 * s; frames.push([[a[0] + nx, a[1] + ny], [b2[0] + nx, b2[1] + ny], [b2[0] - nx, b2[1] - ny], [a[0] - nx, a[1] - ny]]); }
        for (const off of [-23, 23]) offsetLine(fs.c, off * s).forEach((p, i) => { if (i % 3 === 1) holes.push([p[0], p[1], 1.8 * s, 'rgba(246,243,236,0.85)']); });
        pieces.push({ d: 0, drift, layers: [sh(fs.poly), L(fs.poly, 104, { ang: 90, a: [0.08, 0.4] }, { dots: holes }), ...frames.map((f, k) => { const q = Math.min(0.55, frames.length > 9 ? 0.55 * k / (frames.length - 1) : 0.1 * k); return L(f, 240, { ang: 40 + 30 * k, a: [0.06 + q, 0.16 + q] }); })] });
        const fe = fs.c[n - 1], pe = fs.c[n - 4], ux = fe[0] - pe[0], uy = fe[1] - pe[1], ul = Math.hypot(ux, uy) || 1, sq = [], gr = [];
        for (let k = 0; k < 4; k++) { const c = [fe[0] + ux / ul * (30 + 40 * k) * s + (r() - 0.5) * 22 * s, fe[1] + uy / ul * (30 + 40 * k) * s + (r() - 0.5) * 22 * s], z = (15 - 3 * k) * s, a = 0.5 + r(); sq.push([[c[0] - z * Math.cos(a), c[1] - z * Math.sin(a)], [c[0] + z * Math.sin(a), c[1] - z * Math.cos(a)], [c[0] + z * Math.cos(a), c[1] + z * Math.sin(a)], [c[0] - z * Math.sin(a), c[1] + z * Math.cos(a)]]); }
        for (let k = 0; k < 18; k++) { const d = r(); gr.push(circle(fe[0] + ux / ul * (20 + 200 * d) * s + (r() - 0.5) * (30 + 90 * d) * s, fe[1] + uy / ul * (20 + 200 * d) * s + (r() - 0.5) * (30 + 90 * d) * s, (3 - 2.2 * d) * s, 8)); }
        pieces.push({ d: 0, drift: [drift[0] * 1.6, drift[1] * 1.6], layers: [L(sq, 236, { ang: 60, a: [0.3, 0.62] }, { op: 0.9 }), L(gr, 90, null, { op: 0.8 })] });
      };
      const cloudAt = (x, y, cw, drift) => { const p = U(x, y), w2 = cw * s, ch = w2 * 0.16; pieces.push({ d: 0, drift, layers: [L([rrect(p[0] - w2 / 2, p[1] - ch, w2, ch, ch / 2), circle(p[0] - w2 * 0.12, p[1] - ch * 1.15, w2 * 0.2), circle(p[0] + w2 * 0.16, p[1] - ch * 0.95, w2 * 0.14), circle(p[0] - w2 * 0.33, p[1] - ch * 0.75, w2 * 0.1)].map(pl => pl.map(([a, b]) => [a, Math.min(b, p[1])])), 176, { ang: 90, a: [0.12, 0.6] })] }); };
      const beads = (x, y, len, m, drift, top) => { const p = U(x, y), lay = [lineLayer([[[p[0], p[1]], [p[0], p[1] + len * s]]], 0.9, dark(0.5))], bd = []; for (let q = 0; q < m; q++) bd.push(circle(p[0], p[1] + (26 + q * (len - 30) / m) * s, (5.2 - q * 0.45) * s, 12)); lay.push(L(bd, 100, null)); if (top) lay.push(L(circle(p[0], p[1], top * s), 110, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.6] })); pieces.push({ d: 0, drift, layers: lay }); };
      const gems = (x, y, m, sz, drift) => { const p = U(x, y), lay = []; let yy = p[1]; for (let i = 0; i < m; i++) { const k = 1 - 0.22 * i; lay.push(...crystal(p[0], yy, sz * k * s, sz * 2.4 * k * s)); yy += sz * 3.3 * k * s; } lay.push(L(drop(p[0], yy + sz * 0.6 * s, sz * 0.32 * s, sz * 0.9 * s), 90, { ang: 90, a: [0.2, 0.7] })); pieces.push({ d: 0, drift, layers: lay }); };
      const disc = (x, y, R, rings, drift, ang = 30, morph = 0, ph = 0) => { const p = U(x, y), iso = [];
        // morph > 0: the outer rings are circles; towards the middle they turn gradually into an organic blob and drift off-centre
        for (let k = 1; k <= rings; k++) { const rk = R * s * k / (rings + 0.5), t = morph ? Math.pow(1 - k / rings, 1.4) : 0, pl = [];
          for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, f = 1 + morph * t * (0.5 * Math.sin(2 * a + 0.6 + ph) + 0.34 * Math.sin(3 * a + 2.1 + 2.3 * ph) + 0.2 * Math.sin(5 * a + 4.0 + 0.7 * ph) + 0.1 * Math.sin(7 * a + 1.3 + 1.9 * ph)); pl.push([p[0] + morph * t * 0.3 * R * s * 0.5 + rk * f * Math.cos(a), p[1] - morph * t * 0.2 * R * s * 0.5 + rk * f * Math.sin(a)]); }
          iso.push(pl); } const c = circle(p[0], p[1], R * s, 120); pieces.push({ d: 0, drift, layers: [sh(c, 10), L(c, 246, { ang, a: [0.0, 0.6] }, { lines: [lines(iso, 0.9, white(0.75)), lines([c], 1.2, dark(0.42), true)] })] }); };
      const pebbles = (x, y, k, drift) => { const p = U(x, y); pieces.push({ d: 0, drift, layers: [L(ellipse(p[0], p[1], 46 * k * s, 12 * k * s), 214, { ang: 90, a: [0.08, 0.6] }), L(ellipse(p[0] + 3 * k * s, p[1] - 21 * k * s, 30 * k * s, 10 * k * s), 168, { ang: 80, a: [0.1, 0.62] }), L(circle(p[0] + 1 * k * s, p[1] - 44 * k * s, 14 * k * s), 240, { rad: [0.35, 0.3], r: 1, a: [0, 0.9] })] }); };
      if (ABOUT === 5) {
        // 5) MANIFOLD: a ringed disc rises behind a warped sheet; a ball rolls down the sheet; the film strip dissolves into noise
        disc(455, 215, 168, 9, [10, -70]);
        const g1 = band([700, 150, 640, 60, 520, 20, 400, 70, 330, 150], 70, 30, 0.3);
        pieces.push({ d: 0, drift: [40, -80], layers: [sh(g1.poly), L(g1.poly, 244, { ang: 200, a: [0.0, 0.9] }, { lines: [lines(veins(g1, [0.5]).concat(ribs(g1, 6)), 0.8, dark(0.28)), lines([g1.poly], 1.1, dark(0.5), true)] })] });
        const P = sheet(U(170, 420), U(520, 330), U(700, 500), U(300, 650), 0, (u, v) => (70 * Math.exp(-((u - 0.3) ** 2 + (v - 0.35) ** 2) * 9) - 46 * Math.exp(-((u - 0.72) ** 2 + (v - 0.62) ** 2) * 10)) * s * 2.2);
        sheetPiece(P, 12, 10, 244, [-20, 60]);
        const path = [], pb = []; for (let i = 0; i <= 30; i++) { const t = i / 30; path.push(P(0.3 + 0.42 * t + 0.08 * Math.sin(t * 5), 0.35 + 0.27 * t)); }
        path.forEach((p, i) => { if (i % 3 === 0 && i < 28) pb.push(circle(p[0], p[1] - 2 * s, (1.6 + i * 0.07) * s, 8)); });
        const e = path[30]; pieces.push({ d: 0, drift: [-10, 70], layers: [lineLayer([path], 1, dark(0.45)), L(pb, 40, null), L(circle(e[0], e[1] - 13 * s, 14 * s), 240, { rad: [0.35, 0.3], r: 1, a: [0, 0.9] })] });
        const sp = U(640, 330); pieces.push({ d: 0, drift: [70, 10], layers: [gridSphere(sp[0], sp[1], 46 * s)] });
        film([250, 330, 215, 270, 228, 200, 285, 172], [-50, -30]);
        pebbles(585, 392, 0.9, [60, -40]); cloudAt(250, 110, 96, [-50, -30]); beads(668, 178, 120, 5, [60, -60], 8); gems(300, 400, 2, 7, [-30, 30]);
      } else if (ABOUT === 6) {
        // 6) SLICED BUST: a head and shoulders built from stacked slices, like a scan; an orbit of cameras; a band of curved space behind
        const g1 = band([330, 600, 230, 470, 215, 250, 330, 120, 450, 20, 610, 40, 650, 170], 104, 40, 0.45);
        pieces.push({ d: 0, drift: [-40, -60], layers: [sh(g1.poly), L(g1.poly, 244, { ang: 20, a: [0.0, 0.9] }, { lines: [lines(veins(g1, [0.33, 0.66]).concat(ribs(g1, 6)), 0.8, dark(0.28)), lines([g1.poly], 1.1, dark(0.5), true)] })] });
        const prof = y => y < 330 ? 96 * Math.sqrt(Math.max(0.04, 1 - ((y - 232) / 104) ** 2)) : y < 392 ? 52 + 8 * Math.cos((y - 330) / 62 * Math.PI) : 44 + 150 * Math.min(1, ((y - 392) / 70)) ** 0.6;
        const cx = 452, lay = [];
        for (let y = 600; y >= 140; y -= 23) { const w2 = prof(y) * s, p = U(cx + (y < 330 ? -6 : 0), y), el = ellipse(p[0], p[1], w2, w2 * 0.27, 0, 80); lay.push(L(el.map(([a, b]) => [a + 2 * s, b + 7 * s]), 40, null, { op: 0.22 }), L(el, 243, { ang: 8, a: [0.02, 0.82] }, { lines: [lines([el], 1.1, dark(0.5), true)] })); }
        pieces.push({ d: 0, drift: [-10, 10], layers: lay });
        const oc = U(cx, 250), orb = ellipse(oc[0], oc[1], 205 * s, 58 * s, -0.22, 120), front = orb.filter((_, i) => i < 62), cams = [10, 24, 38, 52].map(i => orb[i]);
        pieces.push({ d: 0, drift: [30, -50], layers: [lineLayer([front], 1, dark(0.45)), L(cams.map(c => circle(c[0], c[1], 6 * s, 14)), 45, null), L(cams.map(c => circle(c[0], c[1], 11 * s, 20)), null, { rad: [0.5, 0.5], r: 0.5, a: [0.5, 0] })] });
        film([560, 520, 620, 590, 700, 560, 705, 470, 668, 420], [50, 50]);
        pebbles(452, 118, 0.85, [0, -90]); cloudAt(250, 170, 96, [-50, -30]); beads(672, 190, 130, 5, [60, -60], 8); gems(262, 330, 2, 7, [-30, 20]);
      } else {
        // 7) TOTEM: balanced forms stacked on a plinth (slab, wire sphere, crystal, ringed disc), a film strip winding behind and dissolving into noise
        const TV = +(new URLSearchParams(location.search).get('t') ?? window.TOTEM_MODE ?? 2);   // 0 symmetric original, 1-5 asymmetric variations
        const st = (x, y, rx, ry, tone, a, rot = 0) => { const p = U(x, y), el = ellipse(p[0], p[1], rx * s, ry * s, rot, 80); return [L(el.map(([q, b]) => [q + 3 * s, b + 8 * s]), 40, null, { op: 0.14 }), L(el, Math.round(tone + (255 - tone) * 0.4), { ang: 10, a: [a[0] * 0.7, a[1] * 0.72] }, { lines: [lines([el], 1.1, dark(0.4), true)] })]; };
        const put = (drift, ...ls) => pieces.push({ d: 0, drift, layers: ls.flat() });
        const ball = (x, y, R, drift) => { const p = U(x, y); put(drift, [gridSphere(p[0], p[1], R * s)]); };
        const cryst = (x, y, w2, h2, drift) => { const p = U(x, y); put(drift, crystal(p[0], p[1], w2 * s, h2 * s)); };
        const plinth = (x, k = 1) => put([0, 60], st(x, 600, 150 * k, 30 * k, 150, [0.2, 0.8]), st(x + 4 * (k < 1 ? 0 : 1), 600 - 34 * k, 104 * k, 22 * k, 236, [0.02, 0.8]), st(x, 600 - 62 * k, 66 * k, 15 * k, 110, [0.2, 0.85]));
        const strip = ctrl => film(ctrl, [-40, -40], 200, 0.5);
        const S0 = [250, 610, 190, 480, 330, 400, 520, 360, 690, 320, 705, 170, 610, 100];
        if (TV === 1) {          // leaning stack: every element shifted off the axis, the disc hangs out to the left
          strip(S0);
          put([0, 60], st(470, 600, 150, 30, 150, [0.2, 0.8]), st(452, 566, 104, 22, 236, [0.02, 0.8]), st(482, 538, 66, 15, 110, [0.2, 0.85]));
          ball(496, 462, 64, [30, 20]);
          put([-20, -20], st(468, 392, 82, 16, 238, [0.02, 0.8], -0.07), st(504, 366, 44, 11, 120, [0.2, 0.85], -0.07));
          cryst(486, 314, 34, 92, [10, -40]); disc(424, 176, 106, 7, [-20, -80]); pebbles(378, 62, 0.75, [-10, -110]);
          cloudAt(258, 300, 96, [-50, -30]); beads(668, 80, 130, 5, [60, -60], 8); gems(600, 250, 2, 6, [30, -20]);
        } else if (TV === 2) {   // moon: a large ringed disc sits off to the left behind a slimmer stack
          const SV = +(new URLSearchParams(location.search).get('s') ?? window.STRIP_MODE ?? 5);   // film-strip path: 0 original S, 1-5 alternatives
          const SP = [S0,
            [215, 540, 300, 650, 560, 675, 705, 540, 712, 330, 655, 170],                 // 1 one open C-curve under the stack
            [200, 530, 380, 420, 650, 450, 730, 300, 650, 140, 480, 96, 392, 168],       // 2 loop: around the stack and back over the moon
            [235, 635, 170, 470, 430, 480, 525, 380, 650, 270, 515, 200, 615, 80],       // 3 tighter double bend
            [250, 625, 380, 515, 570, 530, 700, 420, 640, 290, 560, 130, 690, 55],       // 4 falling ribbon with a hook at the top
            [190, 470, 300, 400, 400, 568, 530, 566, 664, 596, 722, 462, 672, 330]];     // 5 low wave
          // three ringed discs of different size: together they read as a three-mode distribution
          disc(585, 118, 92, 8, [50, -90], 60, 0.6, 1.7); disc(350, 236, 152, 11, [-40, -60], 30, 0.62); disc(292, 566, 58, 6, [-70, 50], 10, 0.6, 3.4); strip(SP[SV] || S0);
          plinth(520, 0.9); ball(520, 476, 58, [30, 20]);
          put([-20, -20], st(520, 412, 72, 15, 238, [0.02, 0.8]), st(520, 390, 40, 10, 120, [0.2, 0.85]));
          cryst(520, 340, 32, 88, [10, -40]); pebbles(520, 268, 0.8, [0, -100]);
          beads(240, 60, 120, 5, [-40, -60], 8); gems(668, 262, 2, 6, [30, -20]);
        } else if (TV === 3) {   // two stacks of different height, the strip passes between them
          strip([700, 610, 600, 520, 430, 520, 330, 420, 370, 260, 520, 160, 650, 80]);
          put([-30, 50], st(296, 612, 84, 18, 150, [0.2, 0.8]), st(296, 590, 52, 12, 236, [0.02, 0.8]));
          cryst(296, 526, 28, 84, [-30, -10]); pebbles(296, 452, 0.6, [-30, -70]);
          plinth(506, 0.86); ball(506, 482, 56, [30, 20]);
          put([10, -20], st(506, 422, 70, 14, 238, [0.02, 0.8]), st(506, 402, 38, 9, 120, [0.2, 0.85]));
          disc(506, 300, 90, 6, [10, -70]); pebbles(506, 196, 0.8, [10, -110]);
          cloudAt(300, 200, 96, [-50, -30]); beads(672, 200, 120, 5, [60, -40], 8); gems(400, 120, 2, 6, [-10, -40]);
        } else if (TV === 4) {   // cantilever: a long slab reaches out to the left and carries a small sphere; the disc sits high on the right
          strip(S0);
          plinth(524, 0.92); ball(524, 474, 60, [30, 20]);
          put([-30, -10], st(446, 404, 176, 19, 238, [0.02, 0.8], -0.05), st(520, 382, 46, 11, 120, [0.2, 0.85]));
          ball(304, 372, 30, [-60, -20]); cryst(540, 332, 32, 88, [10, -40]);
          disc(566, 196, 92, 6, [30, -80]); pebbles(578, 92, 0.75, [30, -110]);
          cloudAt(300, 190, 96, [-50, -30]); beads(250, 420, 110, 5, [-40, 40], 7); gems(420, 250, 2, 6, [-10, -30]);
        } else if (TV === 5) {   // the disc stands low behind the stack, the strip passes in front of the base and behind the top
          disc(392, 452, 132, 8, [-50, 10]); plinth(516, 0.95); ball(516, 470, 62, [30, 20]);
          strip([230, 640, 320, 540, 430, 590, 580, 520, 700, 440, 690, 260, 600, 150]);
          put([-20, -20], st(516, 398, 76, 16, 238, [0.02, 0.8]), st(516, 376, 42, 10, 120, [0.2, 0.85]));
          cryst(516, 324, 34, 92, [10, -40]); pebbles(516, 252, 1.0, [0, -100]);
          cloudAt(300, 220, 96, [-50, -30]); beads(650, 60, 120, 5, [60, -60], 8); gems(380, 250, 2, 6, [-20, -40]);
        } else {
          strip(S0);
          plinth(452); ball(452, 462, 64, [30, 20]);
          put([-20, -20], st(452, 392, 78, 16, 238, [0.02, 0.8]), st(452, 368, 44, 11, 120, [0.2, 0.85]));
          cryst(452, 318, 34, 92, [10, -40]); disc(452, 178, 96, 6, [0, -80]); pebbles(452, 72, 0.8, [0, -110]);
          cloudAt(258, 190, 96, [-50, -30]); beads(668, 80, 130, 5, [60, -60], 8); gems(300, 300, 2, 7, [-30, 20]); gems(600, 250, 2, 6, [30, -20]);
        }
      }
      return;
    }
    // 2) gridded band: a piece of curved space rising from behind the head and curling over it
    const g1 = band([450, 330, 345, 255, 315, 80, 450, 32, 570, -5, 684, 60, 652, 170], 112, 44, 0.45);
    pieces.push({ d: 0, drift: [-30, -70], layers: [
      L(g1.poly.map(([x, y]) => [x + 6 * s, y + 9 * s]), 40, null, { op: 0.16 }),
      L(g1.poly, 244, { ang: 20, a: [0.0, 0.9] }, { lines: [lines(veins(g1, [0.33, 0.66]).concat(ribs(g1, 6)), 0.8, dark(0.28)), lines([g1.poly], 1.1, dark(0.5), true)] })] });
    // wire sphere tucked behind the film strip
    const sp = U(612, 432);
    pieces.push({ d: 0, drift: [60, 30], layers: [gridSphere(sp[0], sp[1], 66 * s)] });
    // 3) the avatar: a head in profile, covered by a face mesh
    const hs = 0.66 * s, hx = bx + 396 * s, hb = by + 566 * s, X = lx => hx + (lx - 472) * hs, Y = ly => hb - (800 - ly) * hs;
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]), iso = [];
    for (let k = 0; k < 10; k++) iso.push(ellipse(X(520), Y(420), (30 + 28 * k) * hs, (40 + 36 * k) * hs, -0.2));
    pieces.push({ d: 0, drift: [-10, -10], layers: [
      L(headPts.map(([x, y]) => [x + 10 * s, y + 12 * s]), 40, null, { op: 0.2 }),
      L(headPts, 242, { ang: 12, a: [0.0, 0.86] }, { lines: [lines(iso, 0.9, white(0.7)), lines([headPts], 1.4, dark(0.6), true)] }),
      ...eye(X(372), Y(380), 42 * hs, -3)] });
    // pebbles balanced on the head
    pieces.push({ d: 0, drift: [10, -90], layers: [L(ellipse(X(490), Y(212), 70 * hs, 18 * hs), 190, { ang: 90, a: [0.1, 0.8] }), L(ellipse(X(494), Y(180), 46 * hs, 15 * hs), 120, { ang: 80, a: [0.15, 0.85] }), L(circle(X(492), Y(146), 21 * hs), 240, { rad: [0.35, 0.3], r: 1, a: [0, 0.9] })] });
    // 4) film strip leaving the neck: its frames fill with noise and break up into grain (video diffusion)
    const fs = band([478, 522, 540, 600, 645, 640, 692, 545, 716, 470, 664, 425, 628, 470], 62, 54, 0.05, 84), n = fs.c.length, frames = [], holes = [];
    for (let i = 3; i + 6 < n; i += 9) { const a = fs.c[i], b2 = fs.c[i + 6], dx = b2[0] - a[0], dy = b2[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 19 * s, ny = dx / l * 19 * s; frames.push([[a[0] + nx, a[1] + ny], [b2[0] + nx, b2[1] + ny], [b2[0] - nx, b2[1] - ny], [a[0] - nx, a[1] - ny]]); }
    for (const off of [-26, 26]) offsetLine(fs.c, off * s).forEach((p, i) => { if (i % 3 === 1) holes.push([p[0], p[1], 1.9 * s, 'rgba(246,243,236,0.85)']); });
    pieces.push({ d: 0, drift: [40, 60], layers: [
      L(fs.poly.map(([x, y]) => [x + 5 * s, y + 8 * s]), 40, null, { op: 0.18 }),
      L(fs.poly, 52, { ang: 90, a: [0.1, 0.5] }, { dots: holes }),
      ...frames.map((f, k) => L(f, 240, { ang: 40 + 30 * k, a: [0.06 + 0.1 * k, 0.16 + 0.1 * k] }))] });
    const fe = fs.c[n - 1], grain = [[], []];
    for (let k = 0; k < 4; k++) { const c = [fe[0] - (34 + 44 * k) * s + (r() - 0.5) * 16 * s, fe[1] + (14 + 30 * k) * s * (k % 2 ? 0.4 : 1) - 8 * k * s], z = (17 - 3.2 * k) * s, a = 0.5 + r(); grain[0].push([[c[0] - z * Math.cos(a), c[1] - z * Math.sin(a)], [c[0] + z * Math.sin(a), c[1] - z * Math.cos(a)], [c[0] + z * Math.cos(a), c[1] + z * Math.sin(a)], [c[0] - z * Math.sin(a), c[1] + z * Math.cos(a)]]); }
    for (let k = 0; k < 22; k++) { const d = r(), a = Math.PI * (0.55 + r() * 0.75); grain[1].push(circle(fe[0] + Math.cos(a) * (30 + 190 * d) * s, fe[1] + Math.sin(a) * (20 + 120 * d) * s * 0.8, (3.2 - 2.4 * d) * s, 8)); }
    pieces.push({ d: 0, drift: [-20, 80], layers: [L(grain[0], 236, { ang: 60, a: [0.45, 0.8] }, { op: 0.9 }), L(grain[1], 40, null, { op: 0.85 })] });
    // 6) neuron on a string of beads, with ripples where it ends
    const nb = U(684, 222), den = [], beads = [];
    for (let q = 0; q < 7; q++) { const t = q / 7 * TAU + 0.3, l = (28 + 15 * ((q * 7) % 3)) * s; den.push(ribbon(bez([nb[0], nb[1], nb[0] + l * 0.5 * Math.cos(t + 0.35), nb[1] + l * 0.5 * Math.sin(t + 0.35), nb[0] + l * Math.cos(t), nb[1] + l * Math.sin(t)], 12), 5 * s, 0.9 * s, 0)); }
    for (let q = 0; q < 6; q++) beads.push(circle(nb[0], nb[1] + (30 + q * 21) * s, (5.4 - q * 0.42) * s, 12));
    pieces.push({ d: 0, drift: [50, -80], layers: [lineLayer([[[nb[0], nb[1]], [nb[0], nb[1] + 150 * s]]], 0.9, dark(0.5)), L(den, 50, null), L(beads, 50, null), L(circle(nb[0], nb[1], 9 * s), 50, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.6] })] });
    // 8) ornaments: cloud, strings of diamonds, drops, dots
    const cloudP = (cx, cy, cw) => { const ch = cw * 0.16; return [rrect(cx - cw / 2, cy - ch, cw, ch, ch / 2), circle(cx - cw * 0.12, cy - ch * 1.15, cw * 0.2), circle(cx + cw * 0.16, cy - ch * 0.95, cw * 0.14), circle(cx - cw * 0.33, cy - ch * 0.75, cw * 0.1)].map(pl => pl.map(([x, y]) => [x, Math.min(y, cy)])); };
    const cl = U(250, 150); pieces.push({ d: 0, drift: [-50, -30], layers: [L(cloudP(cl[0], cl[1], 96 * s), 130, { ang: 90, a: [0.2, 0.85] })] });
    const string = (p, m, sz, dr) => { const lay = []; let y = p[1]; for (let i = 0; i < m; i++) { const k = 1 - 0.22 * i; lay.push(...crystal(p[0], y, sz * k * s, sz * 2.4 * k * s)); y += sz * 3.3 * k * s; } lay.push(L(drop(p[0], y + sz * 0.6 * s, sz * 0.32 * s, sz * 0.9 * s), 90, { ang: 90, a: [0.2, 0.7] })); pieces.push({ d: 0, drift: dr, layers: lay }); };
    string(U(560, 190), 2, 8, [20, -60]);
  }

  function aboutArt(A) {
    const { P, x0, y0, y1, xr, Hd, W } = gridPanel(A);
    // head (original composition coordinates) placed to the right; everything of the first artwork returns around it
    // everything right of the grid scales together: bottleneck gap (190 s) + ray gap (140 s) + head and blobs (597 s)
    let s = Math.min((Hd * 0.8) / 572, (W - 26 - xr) / 927, (W - 26 - xr - 160) / 597);
    // tall layout: the head is as large as the width allows (shapes behind it may run off the page edge),
    // and the shapes stack above and below it so the artwork fills the height
    const HT = 940;
    if (TALL) s = Math.min(0.95, (W - 10 - xr - 196) / 440, (Math.max(y1 + 110, innerHeight - 16) - 84) / HT);
    if (s < 0.3) return;
    let bx = xr + Math.max(150, 190 * s), by = y0 + 0.56 * Hd;           // the bottleneck
    let fx0 = bx + Math.max(100, 140 * s);
    let hx = fx0 + (472 - 296) * s, hy = Math.min(y1 + 20, by + 330 * s);
    if (TALL) {
      bx = xr + 112; fx0 = bx + 78; hx = fx0 + (472 - 296) * s;
      const ytop = Math.max(84, Math.min((y0 + y1) / 2 - HT * s / 2 + 24, innerHeight - 14 - HT * s));
      hy = ytop + (800 - 70) * s; by = hy - (800 - 440) * s;
    }
    const X = lx => hx + (lx - 472) * s, Y = ly => hy - (800 - ly) * s;
    const Q = TALL   // shape positions: [disc, grid sphere, drop, ripples, crystal column x, ribbon]
      ? { disc: [690, 200], gs: [640, 895, 62], drop: [330, 852], rip: [330, 918], cryx: 772, cry0: 430,
          rb: [250, 985, 360, 935, 470, 1005, 580, 960, 660, 935, 720, 972, 810, 945] }
      : { disc: [785, 235], gs: [800, 690, 72], drop: [300, 845], rip: [300, 905], cryx: 948, cry0: 40,
          rb: [430, 860, 560, 790, 640, 900, 760, 840, 840, 800, 900, 850, 990, 800] };
    // 2) flow streams (a separate layer, like a revenue-flow diagram): they leave the grid's right edge,
    //    squeeze through a bottleneck, then fan out onto the face and the shapes around it
    const nw = 7, neckTop = by - (STR.length * nw) / 2;
    STR.forEach((st, k) => {
      const [sx, sy] = P(0.97, st.v), a0 = [sx - 14, sy], n0 = [bx - 26, neckTop + nw * (k + 0.5)], n1 = [bx + 26, n0[1]];
      const tgt = [X(st.to[0]) - 7, Y(st.to[1])];
      const c1 = bez([a0[0], a0[1], a0[0] + (n0[0] - a0[0]) * 0.55, a0[1], n0[0] - (n0[0] - a0[0]) * 0.45, n0[1], n0[0], n0[1]], 40);
      const c2 = [n0, n1];
      const c3 = bez([n1[0], n1[1], n1[0] + (tgt[0] - n1[0]) * 0.5, n1[1], tgt[0] - (tgt[0] - n1[0]) * 0.5, tgt[1], tgt[0] - 10, tgt[1]], 40);
      const edge = st.dark ? 'rgba(255,255,255,0.3)' : 'rgba(30,28,26,0.3)';
      const lay = [
        L(ribbon(c1, st.w, nw, 0), st.tone, { ang: 0, a: [0.25, 0.25] }, { lines: [lines([offsetLine(c1, 0)], 0.7, edge)] }),
        L(ribbon(c2, nw, nw, 0), st.tone, { ang: 0, a: [0.3, 0.3] }),
        L(ribbon(c3, nw, 2.5, 0), st.tone, { ang: 0, a: [0.25, 0.25] }, { lines: [lines([offsetLine(c3, 0)], 0.6, edge)] }),
        L(arrow(c3[c3.length - 2][0], c3[c3.length - 2][1], tgt[0], tgt[1], 11), Math.max(30, st.tone - 40), null),
      ];
      const lab = c1.slice(3, 26);
      lay.push(L([lab[0], lab[1]], null, null, { text: { line: lab, str: st.name, size: 11.5, color: st.dark ? 'rgba(246,243,236,0.95)' : 'rgba(30,28,26,0.85)', spacing: 0.6 } }));
      pieces.push({ d: 0, layers: lay });
    });
    // the bottleneck: a dark clamp around the squeezed streams
    const ch = STR.length * nw / 2 + 6;
    pieces.push({ d: 0, layers: [L(rrect(bx - 30, by - ch - 7, 60, 7, 3), 52, { ang: 90, a: [0.2, 0.7] }), L(rrect(bx - 30, by + ch, 60, 7, 3), 52, { ang: 90, a: [0.2, 0.7] }),
      L(ellipse(bx - 30, by, 5, ch + 6), 70, { ang: 0, a: [0.2, 0.7] }), L(ellipse(bx + 30, by, 5, ch + 6), 70, { ang: 0, a: [0.2, 0.7] })] });
    // 4) the first artwork around the head
    const disc = [X(Q.disc[0]), Y(Q.disc[1])], rc = bez([590, 300, 700, 250, 830, 350, 770, 460, 710, 570, 800, 640, 870, 580]).map(([x, y]) => [X(x), Y(y)]);
    pieces.push({ d: 0, drift: [40, -60], layers: [L(circle(disc[0], disc[1], 108 * s), 214, { ang: 45, a: [0.0, 0.6] }, { lines: [lines([circle(disc[0], disc[1], 84 * s), circle(disc[0], disc[1], 60 * s)], 0.8, 'rgba(255,255,255,0.45)')] })] });
    pieces.push({ d: 0, drift: [60, -10], layers: [L(ribbon(rc, 84 * s, 20 * s, 0.3), 240, { ang: 75, a: [0.03, 0.55] }, { lines: [lines([offsetLine(rc, -18 * s), offsetLine(rc, 0), offsetLine(rc, 18 * s)], 0.8, 'rgba(255,255,255,0.65)')] })] });
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]);
    const iso = []; for (let k = 0; k < 10; k++) iso.push(ellipse(X(520), Y(420), (30 + 28 * k) * s, (40 + 36 * k) * s, -0.2));
    pieces.push({ d: 0, drift: [20, -20], layers: [
      L(headPts.map(([x, y]) => [x + 9, y + 10]), 60, null, { op: 0.14 }),
      L(headPts, 233, { ang: 15, a: [0.0, 0.58] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.7)'), lines([headPts], 1.4, 'rgba(30,28,26,0.6)', true)] }),
      ...eye(X(372), Y(380), 40 * s, -3),
    ] });
    pieces.push({ d: 0, drift: [10, -90], layers: [L(ellipse(X(490), Y(210), 72 * s, 18 * s), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(X(494), Y(177), 48 * s, 16 * s), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(X(492), Y(141), 22 * s), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    const camArc = [], cams = [];
    for (let i = 0; i <= 60; i++) { const t = Math.PI * 1.15 + Math.PI * 0.5 * i / 60; camArc.push([X(480 + 380 * Math.cos(t)), Y(480 + 380 * Math.sin(t))]); }
    for (let i = 0; i <= 9; i++) { const t = Math.PI * 1.15 + Math.PI * 0.5 * i / 9; cams.push(circle(X(480 + 380 * Math.cos(t)), Y(480 + 380 * Math.sin(t)), 9 * s)); }
    pieces.push({ d: 0, drift: [-20, -70], layers: [L(cams, 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines([camArc], 1.1, 'rgba(30,28,26,0.4)', true)] })] });
    if (X(Q.gs[0] + Q.gs[2]) < W - 8) pieces.push({ d: 0, drift: [70, 40], layers: [gridSphere(X(Q.gs[0]), Y(Q.gs[1]), Q.gs[2] * s)] });
    pieces.push({ d: 0, drift: [-30, 50], layers: [L(drop(X(Q.drop[0]), Y(Q.drop[1]), 9 * s, 26 * s), 90, { ang: 90, a: [0.2, 0.7] }, { lines: [lines([ellipse(X(Q.rip[0]), Y(Q.rip[1]), 50 * s, 9 * s), ellipse(X(Q.rip[0]), Y(Q.rip[1]), 85 * s, 15 * s), ellipse(X(Q.rip[0]), Y(Q.rip[1]), 120 * s, 21 * s)], 0.9, 'rgba(30,28,26,0.38)', true)] })] });
    if (X(Q.cryx) + 20 < W - 6) pieces.push({ d: 0, drift: [80, -40], layers: [L([[X(Q.cryx), Y(Q.cry0)], [X(Q.cryx + 1), Y(Q.cry0)], [X(Q.cryx + 1), Y(Q.cry0 + 290)], [X(Q.cryx), Y(Q.cry0 + 290)]], 60, null), ...crystal(X(Q.cryx), Y(Q.cry0 + 90), 30 * s, 76 * s), ...crystal(X(Q.cryx), Y(Q.cry0 + 215), 22 * s, 54 * s)] });
    const rb = bez(Q.rb).map(([x, y]) => [Math.min(W - 14, X(x)), Y(y)]);
    if (DESK !== 5) pieces.push({ d: 0, drift: [0, 40], layers: [L(ribbon(rb, 40 * s, 34 * s, 0.12), 58, { ang: 90, a: [0.2, 0.75] }, { lines: [lines([offsetLine(rb, -16 * s), offsetLine(rb, 16 * s)], 0.7, 'rgba(255,255,255,0.3)')], text: { line: rb, str: 'virtual avatars · generative models · dynamic 3D', size: Math.max(13, 21 * s), color: 'rgba(246,243,236,0.95)', spacing: 1.2 } })] });
    // a few sparkles
    const r = rng(19);
    for (let k = 0; k < 9; k++) { const x = X(330 + r() * 640), y = Y(80 + r() * 860); if (x > W - 12) continue; pieces.push({ d: 0, drift: [(r() - 0.5) * 200, (r() - 0.5) * 200], layers: r() < 0.5 ? crystal(x, y, 8 + r() * 10, 20 + r() * 20) : [L(circle(x, y, 2 + r() * 4, 12), 90, null)] }); }
  }

  // ---------- phone opening (variants 4, 5): the About artwork fills the first screen, vertically ----------
  function mobileHero() {
    const W = document.documentElement.clientWidth, H = innerHeight, par = 0.5, P0 = [];
    const x0 = 16, x1 = W - 16, y0 = 100, y1 = H * 0.35, b = 12;
    const P = (u, v) => {
      let x = x0 + u * (x1 - x0) + b * Math.sin(Math.PI * v) * (2 * u - 1), y = y0 + v * (y1 - y0) + b * Math.sin(Math.PI * u) * (2 * v - 1);
      x += 9 * Math.sin(TAU * (0.9 * v + 0.35 * u) + 0.5) * Math.sin(Math.PI * u);
      y += 8 * Math.sin(TAU * (0.8 * u + 0.4 * v) + 1.2) * Math.sin(Math.PI * v);
      return [x, y];
    };
    const edge = [], N = 70;
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
    const nu = Math.round((x1 - x0) / 30), nv = Math.round((y1 - y0) / 30), grid = [];
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const c = []; for (let i = 0; i <= N; i++) c.push(P(i / N, k / nv)); grid.push(c); }
    P0.push({ d: 0, layers: [L(edge, 240, { ang: 20, a: [0.0, 0.2] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.22)'), lines([edge], 1.1, 'rgba(30,28,26,0.45)', true)] })] });
    const o = P(0, 1), ax = (a, c) => L(arrow(a[0], a[1], c[0], c[1], 11), 40, null, { lines: [lines([[a, c]], 1.4, 'rgba(30,28,26,0.8)', true)] });
    P0.push({ d: 0, layers: [ax(o, P(0.2, 1)), ax(o, P(0, 0.55)), L(circle(o[0], o[1], 4), 40, null)] });
    // head at the bottom right, facing left
    const fx0 = W * 0.4, s = Math.min((H * 0.36) / 572, (W - 14 - fx0) / 416), hy = H * 0.97;
    const X = lx => fx0 + (lx - 296) * s, Y = ly => hy - (800 - ly) * s;
    // streams fall from the grid into an upright bottleneck, then bend right onto the face
    const STR = [[234, false, 0.18, [346, 318]], [196, false, 0.38, [372, 380]], [150, true, 0.58, [298, 452]], [104, true, 0.78, [322, 488]], [64, true, 0.9, [332, 548]]];
    const nw = 6, bx = W * 0.2, by = H * 0.46, left = bx - (STR.length * nw) / 2;
    STR.forEach(([tone, dark, u, to], k) => {
      const [sx, sy] = P(u, 0.97), nx = left + nw * (k + 0.5), n0 = [nx, by - 22], n1 = [nx, by + 22], t = [X(to[0]) - 7, Y(to[1])];
      const c1 = bez([sx, sy, sx, sy + (n0[1] - sy) * 0.55, nx, n0[1] - (n0[1] - sy) * 0.45, nx, n0[1]], 36);
      const c3 = bez([n1[0], n1[1], n1[0], n1[1] + (t[1] - n1[1]) * 0.7, t[0] - (t[0] - n1[0]) * 0.5, t[1], t[0] - 9, t[1]], 36);
      const edgeC = dark ? 'rgba(255,255,255,0.3)' : 'rgba(30,28,26,0.3)';
      P0.push({ d: 0, layers: [
        L(ribbon(c1, 16, nw, 0), tone, { ang: 0, a: [0.25, 0.25] }, { lines: [lines([offsetLine(c1, 0)], 0.6, edgeC)] }),
        L(ribbon([n0, n1], nw, nw, 0), tone, { ang: 0, a: [0.3, 0.3] }),
        L(ribbon(c3, nw, 2.2, 0), tone, { ang: 0, a: [0.25, 0.25] }),
        L(arrow(c3[c3.length - 2][0], c3[c3.length - 2][1], t[0], t[1], 9), Math.max(30, tone - 40), null),
      ] });
    });
    const cw = STR.length * nw / 2 + 5;
    P0.push({ d: 0, layers: [L(rrect(bx - cw - 6, by - 26, 6, 52, 3), 52, { ang: 0, a: [0.2, 0.7] }), L(rrect(bx + cw, by - 26, 6, 52, 3), 52, { ang: 0, a: [0.2, 0.7] }),
      L(ellipse(bx, by - 26, cw + 5, 4), 70, { ang: 90, a: [0.2, 0.7] }), L(ellipse(bx, by + 26, cw + 5, 4), 70, { ang: 90, a: [0.2, 0.7] })] });
    const headPts = HEAD.map(([x, y]) => [X(x), Y(y)]);
    const iso = []; for (let k = 0; k < 9; k++) iso.push(ellipse(X(520), Y(420), (30 + 28 * k) * s, (40 + 36 * k) * s, -0.2));
    P0.push({ d: 0, drift: [30, -10], layers: [L(headPts.map(([x, y]) => [x + 7, y + 8]), 60, null, { op: 0.14 }), L(headPts, 233, { ang: 15, a: [0.0, 0.58] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.7)'), lines([headPts], 1.3, 'rgba(30,28,26,0.6)', true)] }), ...eye(X(372), Y(380), 40 * s, -3)] });
    P0.push({ d: 0, drift: [10, -60], layers: [L(ellipse(X(490), Y(210), 72 * s, 18 * s), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(X(494), Y(177), 48 * s, 16 * s), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(X(492), Y(141), 22 * s), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    const cams = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * 1.25 + Math.PI * 0.5 * i / 8, x = X(480 + 330 * Math.cos(t)), y = Y(470 + 330 * Math.sin(t)); if (x > 8 && x < W - 8) cams.push(circle(x, y, 7 * s + 2)); }
    P0.push({ d: 0, drift: [-20, -50], layers: [L(cams, 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })] });
    // a few floating forms on the left, under the bottleneck
    const r = rng(29);
    [['sphere', 0.12, 0.62, 9], ['crystal', 0.28, 0.7, 8], ['grid', 0.1, 0.8, 16], ['cube', 0.3, 0.86, 9], ['splats', 0.16, 0.93, 12]].forEach(([kind, fx, fy, R], q) => {
      P0.push({ d: 0, drift: [-40 - q * 10, (r() - 0.5) * 80], layers: OBJ[kind](W * fx, H * fy + R, R).layers });
    });
    for (const p of P0) { p.par = par; if (!p.drift) p.drift = [0, 0]; pieces.push(p); }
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
  // ---------- add-on (?d=5): timeline tubes beside the papers instead of the keyword ribbons ----------
  // keywords are placeholders for how the research and the field developed (newest at the top, like the list)
  const TUBES = [
    { tone: 84, dark: true, w: 17, labels: [[2026, 'video diffusion models'], [2025, 'feed-forward reconstruction'], [2024, '3D Gaussian splatting'], [2023, 'neural radiance fields'], [2021, 'implicit neural shapes']] },
    { tone: 226, dark: false, w: 17, labels: [[2026, 'generative video avatars'], [2025, 'single-image 3D faces'], [2024, 'photorealistic head avatars'], [2023, 'neural parametric head models'], [2021, 'shapes · keypoints · radar']] },
    { tone: 150, dark: true, w: 15, labels: [[2025, 'light stage · in-the-wild video'], [2023, '3D scans · multi-view capture']] },
  ];
  function buildTimeline(LEFT) {
    const els = [...document.querySelectorAll('#research .pub')]; if (!els.length) return;
    const R = els.map(docRect); let last = 2026;
    const years = els.map(el => { const m = ((el.querySelector('.venue') || {}).textContent || '').match(/20\d\d/); if (m) last = +m[0]; return last; });
    const xb = LEFT ? R[0].l - 124 : R[0].r + 30, yA = R[0].t - 70, yB = R[R.length - 1].b + 40;
    const yOfYear = yr => { const k = years.findIndex(v => v <= yr); return k < 0 ? null : R[k].t + 30; };
    // three lanes; the tubes swap lanes between the years (they cross like the flows of a revenue diagram)
    const PERM = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [0, 2, 1], [0, 1, 2], [2, 1, 0]];
    const cuts = [...new Set(years)].slice(1).map(yr => yOfYear(yr) - 150).filter(v => v !== null);
    const sm = v => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
    const xOf = (t, y) => {
      let lane = PERM[0][t];
      cuts.forEach((yc, q) => { const a = PERM[Math.min(q, PERM.length - 1)][t], b = PERM[Math.min(q + 1, PERM.length - 1)][t]; lane += (b - a) * sm((y - yc + 110) / 220); });
      return xb + 24 + lane * 26 + 8 * Math.sin((y - yA) / 190 + t * 2.1);
    };
    TUBES.forEach((tb, t) => {
      const pts = []; for (let y = yA; y <= yB; y += 10) pts.push([xOf(t, y), y]);
      const edge = tb.dark ? 'rgba(255,255,255,0.3)' : 'rgba(30,28,26,0.28)', n = pts.length, step = 30;
      for (let i = 0; i < n - 1; i += step) {
        const seg = pts.slice(i, Math.min(n, i + step + 3)); if (seg.length < 2) break;
        const f0 = Math.min(1, i / 8), w0 = 3 + (tb.w - 3) * f0, w1 = i + step >= n - 1 ? 3 : tb.w;
        pieces.push({ d: 0, layers: [L(ribbon(seg, w0, w1, 0), tb.tone, { ang: 0, a: [0.24, 0.24] }, { lines: [lines([offsetLine(seg, -tb.w * 0.3)], 0.7, edge)] })] });
      }
      tb.labels.forEach(([yr, str]) => {
        const y0 = yOfYear(yr); if (y0 === null) return;
        const i0 = Math.max(1, Math.round((y0 + t * 16 - yA) / 10)), seg = pts.slice(i0, i0 + 30); if (seg.length < 12) return;
        pieces.push({ d: 0, layers: [L([seg[0], seg[1]], null, null, { text: { line: seg, str, size: 11.5, color: tb.dark ? 'rgba(246,243,236,0.96)' : 'rgba(30,28,26,0.88)', spacing: 0.7 } })] });
      });
    });
    // every paper hangs on the tubes: a dot on the nearest tube and a thin leader to its card; year marks at each new year
    els.forEach((el, k) => {
      const y = R[k].t + 30, xs = TUBES.map((_, t) => xOf(t, y)), xn = LEFT ? Math.max(...xs) : Math.min(...xs);
      pieces.push({ d: 0, layers: [lineLayer([[[LEFT ? R[k].l - 2 : R[k].r + 2, y], [xn, y]]], 1, 'rgba(30,28,26,0.45)'), L(circle(xn, y, 4.2, 14), 34, null), L(circle(xn, y, 1.8, 10), 240, null)] });
      if (k === 0 || years[k] !== years[k - 1]) {
        const xm = LEFT ? Math.min(...xs) - 72 : Math.max(...xs) + 16;
        pieces.push({ d: 0, layers: [lineLayer([[[xm - 8, y], [xm + 2, y]]], 1, 'rgba(30,28,26,0.5)'), L([[xm + 6, y], [xm + 60, y]], null, null, { text: { line: [[xm + 6, y], [xm + 56, y]], str: String(years[k]), size: 17, color: 'rgba(30,28,26,0.8)', spacing: 0.5 } })] });
      }
    });
    const ye = yB + 6; TUBES.forEach((tb, t) => pieces.push({ d: 0, layers: t === 1 ? crystal(xOf(t, yB), ye + 22, 18, 44) : [L(circle(xOf(t, yB), ye + 12, 9), 234, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] }));
  }

  function build() {
    pieces = [];
    const wide = innerWidth >= 1000;
    const aboutEl = document.querySelector('.about-card');
    const MOB = +(new URLSearchParams(location.search).get('m') ?? window.MOBILE_MODE ?? 6);
    if (aboutEl) { if (wide) (CTR ? aboutCentered : ABOUT >= 4 ? aboutRef : ABOUT > 0 ? aboutNew : aboutArt)(docRect(aboutEl)); else if (MOB === 4 || MOB === 5) mobileHero(); else aboutGrid(docRect(aboutEl), false); }
    if (CFG.streams && innerWidth >= 1100) buildStreams(docRect(aboutEl));
    if (wide && (DESK === 5 || DESK === 10)) buildTimeline(DESK === 10);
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
      const sy = p.par ? scrollY * (1 - p.par) : scrollY;
      if (p.b[3] < sy - 1.2 * H || p.b[1] > sy + 2.2 * H) { if (p.sprite && (p.b[3] < sy - 4 * H || p.b[1] > sy + 5 * H)) p.sprite = null; continue; }
      if (!p.sprite) bake(p, 1);
      if (p.b[3] + 400 < sy || p.b[1] - 400 > sy + H) continue;
      let ox = 0, oy = 0, a = p.alpha ?? 1;
      let zs = 1;
      // the opening artwork clears out early: its pieces fly apart, shrink and fade to nothing before the next artwork has formed
      if (p.drift) { const t = Math.min(1, scrollY / (0.42 * H)), e = t * t * (3 - 2 * t); ox = p.drift[0] * e * 4.5; oy = p.drift[1] * e * 4.5 - e * H * 0.12; a *= 1 - e; zs = 1 - 0.3 * e; }
      if (a < 0.01) continue;
      g.globalAlpha = a;
      g.setTransform(D, 0, 0, D, 0, 0);
      { const pw = p.b[2] - p.b[0], ph = p.b[3] - p.b[1]; g.drawImage(p.sprite, p.b[0] - scrollX + ox + pw * (1 - zs) / 2, p.b[1] - sy + oy + ph * (1 - zs) / 2, pw * zs, ph * zs); }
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
