/* Level-2 prototype: publications as bubbles on theme streams (Sankey-like), drawn in document
 * coordinates with the same grain pipeline as art.js. Streams leave the About card, pass through
 * every paper tagged with their theme (thinning as fewer papers remain), cross between the
 * zig-zagging bubbles and end in art pieces at the bottom of the Research section.
 */
(() => {
  'use strict';
  const A = window.__art;
  if (!A) return;
  const { L, lines, ribbon, bez, offsetLine, circle, crystal, drop, prepare, bake, rng, arrow, getDPR } = A.lib;
  const cv = document.getElementById('streams');
  const g = cv.getContext('2d');

  const THEMES = [
    { id: 'P', name: 'parametric models', tone: 234, dark: false },
    { id: 'R', name: 'neural rendering', tone: 196, dark: false },
    { id: 'G', name: 'generative models', tone: 150, dark: true },
    { id: 'D', name: 'capture & data', tone: 104, dark: true },
    { id: 'S', name: '3D shape learning', tone: 64, dark: true },
  ];
  const OFF = [0, 360, 120, 380, 30, 300, 0, 370, 160, 380, 40, 330, 110, 380];
  let pieces = [], wide = false;

  const docRect = el => { const r = el.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height }; };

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
    wide = innerWidth >= 1100;
    document.documentElement.classList.toggle('l2-wide', wide);
    document.querySelectorAll('#research .pub').forEach((p, i) => { p.style.marginLeft = wide ? OFF[i % OFF.length] + 'px' : ''; });
  }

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

  function build() {
    layoutBubbles();
    pieces = [];
    if (!wide) return;
    const about = docRect(document.querySelector('.about-card'));
    const research = docRect(document.getElementById('research'));
    const pubs = [...document.querySelectorAll('#research .pub')].map(el => ({ el, r: docRect(el), tags: (el.dataset.themes || '').split(',').filter(Boolean) }));

    // curved coordinate system under the About card
    {
      const x0 = about.l - 80, y0 = about.t - 70, x1 = about.r + 380, y1 = about.b + 120, Wd = x1 - x0, Hd = y1 - y0;
      const P = (u, v) => [x0 + u * Wd + 46 * Math.sin(Math.PI * v) * (1 - u), y0 + v * Hd - 60 * Math.sin(Math.PI * u) * v];
      const edge = [], N = 40;
      for (let i = 0; i <= N; i++) edge.push(P(i / N, 0));
      for (let i = 0; i <= N; i++) edge.push(P(1, i / N));
      for (let i = N; i >= 0; i--) edge.push(P(i / N, 1));
      for (let i = N; i >= 0; i--) edge.push(P(0, i / N));
      const grid = [];
      for (let k = 1; k < 18; k++) { const a = [], b = []; for (let i = 0; i <= N; i++) { a.push(P(k / 18, i / N)); if (k < 11) b.push(P(i / N, k / 11)); } grid.push(a); if (b.length) grid.push(b); }
      pieces.push({ d: 0, layers: [L(edge, 240, { ang: 45, a: [0.0, 0.14] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.16)'), lines([edge], 1, 'rgba(30,28,26,0.3)', true)] })] });
      const o = P(0, 1), ex = P(0.42, 1), ey = P(0, 0.35);
      pieces.push({ d: 0, layers: [L(arrow(o[0], o[1], ex[0], ex[1], 18), 40, null, { lines: [lines([[o, ex]], 1.6, 'rgba(30,28,26,0.8)', true)] }), L(arrow(o[0], o[1], ey[0], ey[1], 18), 40, null, { lines: [lines([[o, ey]], 1.6, 'rgba(30,28,26,0.8)', true)] }), L(circle(o[0], o[1], 6), 40, null)] });
    }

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
    const r = rng(1);
    pieces.forEach(p => prepare(p, r));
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
  const rebuild = () => { clearTimeout(tmr); tmr = setTimeout(() => { size(); build(); }, 200); };
  addThemeTags();
  addEventListener('resize', rebuild);
  new ResizeObserver(rebuild).observe(document.querySelector('main'));
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(() => { size(); build(); requestAnimationFrame(frame); });
})();
