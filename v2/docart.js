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
  const { cube, leaf, eye, L, lines, ribbon, bez, offsetLine, circle, ellipse, arc, crystal, drop, prepare, bake, rng, gridSphere, arrow, getDPR } = A.lib;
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


  // ---------- curved coordinate grid behind the About card ----------
  function aboutGrid(about) {
    const x0 = about.l - 34, y0 = about.t - 46, x1 = about.r + 34, y1 = about.b + 64, Wd = x1 - x0, Hd = y1 - y0;
    const P = (u, v) => [
      x0 + u * Wd + 34 * Math.sin(Math.PI * v) * (0.5 - u) * 2 + 10 * Math.sin(TAU * v),
      y0 + v * Hd - 44 * Math.sin(Math.PI * u) * (v - 0.35) + 16 * Math.sin(TAU * u + 1) * (1 - v),
    ];
    const edge = [], N = 48;
    for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
    for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
    for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
    const grid = [], nu = 16, nv = 11;
    for (let k = 1; k < nu; k++) { const a = []; for (let i = 0; i <= N; i++) a.push(P(k / nu, i / N)); grid.push(a); }
    for (let k = 1; k < nv; k++) { const b = []; for (let i = 0; i <= N; i++) b.push(P(i / N, k / nv)); grid.push(b); }
    pieces.push({ d: 0, layers: [L(edge, 240, { ang: 60, a: [0.0, 0.16] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.17)'), lines([edge], 1, 'rgba(30,28,26,0.3)', true)] })] });
    const o = P(0, 1), ex = P(0.3, 1), ey = P(0, 0.62);
    const ax = (a, b) => L(arrow(a[0], a[1], b[0], b[1], 14), 40, null, { lines: [lines([[a, b]], 1.5, 'rgba(30,28,26,0.8)', true)] });
    pieces.push({ d: 0, layers: [ax(o, [ex[0], ex[1]]), ax(o, ey), L(circle(o[0], o[1], 5), 40, null)] });
  }

  // ---------- organised artwork beside each section banner ----------
  const TAU = Math.PI * 2;
  function objectAt(set, k, c, R) {
    const [x, y] = c;
    const sphere = (r, tone = 234) => [L(circle(x, y, r), tone, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })];
    if (set === 'research') return [sphere(R), crystal(x, y, R * 1.1, R * 2.6), [gridSphere(x, y, R)], crystal(x, y, R * 0.9, R * 2.2), [...sphere(R * 1.05, 226), L(ellipse(x, y, R * 1.7, R * 0.36, -0.25), null, null, { lines: [lines([ellipse(x, y, R * 1.7, R * 0.36, -0.25)], 1, 'rgba(30,28,26,0.45)', true)] })]][k];
    if (set === 'code') return k === 2 ? crystal(x, y, R * 1.1, R * 2.6) : cube(x, y - R * 0.5, R * 0.95);
    // misc
    if (k === 1 || k === 4) return [L(circle(x, y, R), 206, { ang: 45, a: [0.05, 0.75] }, { cut: [circle(x + R * 0.42, y - R * 0.3, R * 0.88)] })];
    if (k === 2) return [L(drop(x, y + R * 0.3, R * 0.45, R * 1.3), 110, { ang: 90, a: [0.2, 0.75] })];
    return [L(leaf(x - R * 0.9, y + R * 0.6, x + R * 0.9, y - R * 0.6, R * 0.45), k ? 170 : 214, { ang: 45, a: [0.05, 0.65] }, { lines: [lines([[[x - R * 0.9, y + R * 0.6], [x + R * 0.9, y - R * 0.6]]], 0.8, 'rgba(255,255,255,0.5)')] })];
  }
  function gapArt(bc, wide) {
    const B = docRect(bc), set = bc.dataset.set, sub = bc.dataset.sub || '';
    const W = document.documentElement.clientWidth;
    let S, E, w0, w1, R, s0, s1;
    if (wide) { S = [B.r - 70, B.t + B.h * 0.6]; E = [Math.min(W - 36, B.r + 470), B.t + B.h * 0.12]; w0 = 18; w1 = 50; R = 22; s0 = 14; s1 = 28; }
    else { S = [B.l + 8, B.t - 26]; E = [W - 10, B.t - 112]; w0 = 12; w1 = 34; R = 15; s0 = 11; s1 = 19; }
    const dx = E[0] - S[0];
    const c = bez([S[0], S[1], S[0] + dx * 0.18, S[1] + 34, S[0] + dx * 0.36, E[1] + 70, S[0] + dx * 0.55, E[1] + 16,
      S[0] + dx * 0.72, E[1] - 30, E[0] - dx * 0.1, E[1] - 6, E[0], E[1]], Math.max(30, Math.round(dx / 20)));
    pieces.push({ d: 0, layers: [L(ribbon(c, w0, w1, 0.04), 58, { ang: 90, a: [0.15, 0.7] }, {
      lines: [lines([offsetLine(c, -w0 * 0.42), offsetLine(c, w0 * 0.42)], 0.7, 'rgba(255,255,255,0.28)')],
      text: { line: c, str: sub, size: s0, sizeEnd: s1, from: 0.1, color: 'rgba(246,243,236,0.95)', spacing: 1 } })] });
    // objects scaling up along the ribbon, alternating sides
    const n = c.length;
    [0.24, 0.43, 0.61, 0.79, 0.97].forEach((f, k) => {
      const i = Math.min(n - 2, Math.round(f * (n - 1))), a = c[Math.max(0, i - 1)], b = c[i + 1];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln;
      const side = k % 2 ? 1 : -1, sc = 0.55 + 0.75 * f, wAt = w0 + (w1 - w0) * f, r = R * sc;
      const ctr = [c[i][0] + nx * side * (wAt / 2 + r * 1.4 + 8), c[i][1] + ny * side * (wAt / 2 + r * 1.4 + 8)];
      pieces.push({ d: 0, layers: [L([c[i], ctr, [ctr[0] + 0.5, ctr[1]]], null, null, { lines: [lines([[c[i], ctr]], 0.8, 'rgba(30,28,26,0.35)', true)] }), ...objectAt(set, k, ctr, r).flat()] });
    });
    // a few ordered sparkles trailing off the ribbon end
    for (let k = 0; k < 4; k++) pieces.push({ d: 0, layers: [L(circle(E[0] - 30 - k * 26, E[1] - 30 - k * 9, 2 + k * 0.6, 12), 90, null)] });
  }

  function build() {
    pieces = [];
    const wide = innerWidth >= 1000;
    const aboutEl = document.querySelector('.about-card');
    if (aboutEl) aboutGrid(docRect(aboutEl));
    document.querySelectorAll('canvas.orn.banner[data-set]').forEach(bc => gapArt(bc, wide));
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
