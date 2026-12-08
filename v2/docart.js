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
  const { cube, leaf, eye, rrect, L, lines, ribbon, bez, offsetLine, circle, ellipse, arc, crystal, drop, prepare, bake, rng, gridSphere, arrow, getDPR } = A.lib;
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

  // ---------- landscape behind each section banner, growing towards the right ----------
  function ridgeLine(r, xa, xb, ground, hAt, step0, jag) {
    const pts = [[xa, ground]]; let x = xa, up = true;
    while (x < xb) {
      const fx = (x - xa) / (xb - xa), stp = step0 * (0.6 + 1.1 * fx) * (0.6 + 0.8 * r());
      x = Math.min(xb, x + stp);
      const h = up ? hAt(x) * (0.65 + 0.45 * r()) : hAt(x) * (jag * (0.2 + 0.3 * r()));
      pts.push([x, ground - h]); up = !up;
    }
    pts.push([xb, ground]);
    return pts;
  }
  const yOn = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i], f = (x - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * f; } return pts[pts.length - 1][1]; };
  function themed(set, k, x, y, R) {
    const sphere = (cx, cy, r, tone = 234) => L(circle(cx, cy, r), tone, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] });
    const stand = (h) => L([[x - 1.2, y], [x + 1.2, y], [x + 1.2, y - h], [x - 1.2, y - h]], 70, null);
    if (set === 'research') {
      const opts = [
        () => { const nodes = [[x - R, y - R * 1.6], [x, y - R * 2.4], [x + R, y - R * 1.4], [x - R * 0.3, y - R * 0.6]]; const e = [[nodes[0], nodes[1]], [nodes[1], nodes[2]], [nodes[0], nodes[3]], [nodes[3], nodes[2]], [nodes[1], nodes[3]]]; return [L(nodes.map(([a, b]) => circle(a, b, R * 0.28)), 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines(e, 0.9, 'rgba(30,28,26,0.45)', true)] })]; },
        () => [stand(R * 1.2), sphere(x, y - R * 2.1, R)],
        () => { const ribs = []; for (let q = 1; q < 4; q++) ribs.push(arc(x, y, R * 1.5 * q / 4, R * 1.5, Math.PI, TAU, 24)); return [L(arc(x, y, R * 1.5, R * 1.5, Math.PI, TAU, 40).concat([[x - R * 1.5, y]]), 222, { ang: 180, a: [0.05, 0.6] }, { lines: [lines(ribs, 0.8, 'rgba(30,28,26,0.35)')] }), sphere(x + R * 0.1, y - R * 0.55, R * 0.45, 240)]; },
        () => crystal(x, y - R * 1.5, R * 1.1, R * 2.8),
        () => [gridSphere(x, y - R * 1.05, R * 1.05)],
        () => { const s = R * 1.6, pins = []; for (let q = 0; q < 5; q++) { const o = x - s / 2 + s * (q + 0.5) / 5; pins.push(rrect(o - s * 0.04, y - s - s * 0.12, s * 0.08, s * 0.12, 1), rrect(o - s * 0.04, y - s * 0.02, s * 0.08, s * 0.1, 1)); } return [L(pins, 140, null), L(rrect(x - s / 2, y - s * 1.02, s, s, s * 0.08), 66, { ang: 45, a: [0.15, 0.85] }), L(rrect(x - s * 0.25, y - s * 0.77, s * 0.5, s * 0.5, s * 0.04), 210, { ang: 45, a: [0, 0.5] })]; },
      ];
      return opts[k % opts.length]();
    }
    if (set === 'code') {
      if (k % 3 === 2) return crystal(x, y - R * 1.5, R * 1.1, R * 2.8);
      const n = 1 + (k % 3), out = [];
      for (let q = 0; q < n; q++) out.push(...cube(x, y - R * 1.5 - q * R * 1.15, R * 0.9));
      return out;
    }
    // misc: flowers, dandelions, a moon in the sky
    if (k % 3 === 0) return [L(ribbon([[x, y], [x - R * 0.2, y - R * 1.2], [x, y - R * 2.2]], 2.5, 1.5, 0), 70, null), L(leaf(x, y - R * 2.2, x - R * 0.8, y - R * 3.2, R * 0.32), 230, { ang: 300, a: [0.02, 0.55] }), L(leaf(x, y - R * 2.2, x + R * 0.8, y - R * 3.2, R * 0.32), 170, { ang: 240, a: [0.1, 0.7] }), L(leaf(x, y - R * 2.2, x, y - R * 3.5, R * 0.3), 205, { ang: 270, a: [0.05, 0.6] })];
    if (k % 3 === 1) { const d = []; for (let ring = 1; ring <= 2; ring++) { const n = 6 * ring + 2; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + ring; d.push(circle(x + R * 0.45 * ring * Math.cos(t), y - R * 2.4 + R * 0.45 * ring * Math.sin(t), Math.max(1.2, R * 0.12), 10)); } } return [L([[x, y], [x, y - R * 2.4], [x + 0.5, y]], null, null, { lines: [lines([[[x, y], [x + R * 0.1, y - R * 1.2], [x, y - R * 2.4]]], 1, 'rgba(30,28,26,0.5)', true)] }), L(d, 60, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })]; }
    return [L(circle(x, y - R * 3.2, R), 206, { ang: 45, a: [0.05, 0.75] }, { cut: [circle(x + R * 0.42, y - R * 3.5, R * 0.88)] })];
  }
  function landscape(bc, wide) {
    const B = docRect(bc), set = bc.dataset.set, W = document.documentElement.clientWidth;
    const r = rng({ research: 3, code: 5, misc: 7 }[set] || 1);
    const xa = wide ? Math.max(0, B.l - 60) : 0, xb = W, ground = B.t + B.h * (wide ? 0.8 : 0.72);
    const base = wide ? 40 : 30, grow = wide ? 210 : 120;
    const hAt = x => base + grow * Math.pow(Math.max(0, (x - xa) / (xb - xa)), 1.5);
    const back = ridgeLine(r, xa, xb, ground, x => hAt(x) * 1.15, wide ? 90 : 60, 0.55);
    const mid = ridgeLine(r, xa, xb, ground, x => hAt(x) * 0.85, wide ? 70 : 46, 0.45);
    const front = ridgeLine(r, xa, xb, ground + 4, x => hAt(x) * 0.42, wide ? 60 : 40, 0.5);
    const flanks = []; for (let i = 1; i < mid.length - 1; i += 2) { const p = mid[i], q = mid[i + 1] || p; flanks.push([p, [p[0] + (q[0] - p[0]) * 0.35, p[1] + (q[1] - p[1]) * 0.6]]); }
    pieces.push({ d: 0, layers: [L(back, 230, { ang: 0, a: [0.0, 0.3] })] });
    pieces.push({ d: 0, layers: [L(mid, 196, { ang: 0, a: [0.03, 0.48] }, { lines: [lines(flanks, 0.9, 'rgba(255,255,255,0.45)')] })] });
    pieces.push({ d: 0, layers: [L(front, 150, { ang: 90, a: [0.1, 0.6] })] });
    // themed objects standing on the front ridge, growing to the right
    const fr = wide ? [0.42, 0.53, 0.63, 0.73, 0.83, 0.93] : [0.12, 0.38, 0.64, 0.9];
    fr.forEach((f, k) => {
      const x = xa + (xb - xa) * f, y = yOn(front, x) + 2, R = (wide ? 11 : 9) + (wide ? 34 : 16) * Math.pow(f, 1.5);
      pieces.push({ d: 0, layers: themed(set, k, x, y, R).flat() });
    });
    // a calm arc of sparkles in the sky above the ridge
    for (let k = 0; k < (wide ? 7 : 4); k++) {
      const f = 0.35 + 0.6 * (k / 6), x = xa + (xb - xa) * f, y = ground - hAt(x) * 1.45 - 20 - 18 * Math.sin(Math.PI * f), s = 3 + 7 * f;
      pieces.push({ d: 0, layers: k % 2 ? [L(circle(x, y, s * 0.45, 12), 90, null)] : crystal(x, y, s, s * 2.4) });
    }
  }

  function build() {
    pieces = [];
    const wide = innerWidth >= 1000;
    const aboutEl = document.querySelector('.about-card');
    if (aboutEl) aboutGrid(docRect(aboutEl), wide);
    document.querySelectorAll('canvas.orn.banner[data-set]').forEach(bc => landscape(bc, wide));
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
      if (p.b[3] < scrollY || p.b[1] > scrollY + H) continue;
      g.setTransform(D, 0, 0, D, 0, 0);
      g.drawImage(p.sprite, p.b[0] - scrollX, p.b[1] - scrollY, p.b[2] - p.b[0], p.b[3] - p.b[1]);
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
