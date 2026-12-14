/* Scroll-driven grain illustrations.
 * Each composition = list of pieces in a 1000x1000 unit frame. A piece is baked once into a
 * sprite (flat tone + stippled "ink" gradient + fine line work), then moved rigidly on scroll:
 * compositions scatter apart (more sparkles) or pull together as you pass section boundaries.
 */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  // phone variants, chosen with ?m=N (prototype switch): 0 strips only, 1 fan-out across the page,
  // 2 art bands between papers, 3 art in the right margin, 4 full-screen opening, 5 = 2 + 4
  const QS = new URLSearchParams(location.search);
  const MOB = +(QS.get('m') ?? window.MOBILE_MODE ?? 6);   // 6 = margin art, gaps between boxes, calm motion
  const DESK = +(QS.get('d') ?? window.DESK_MODE ?? ((window.ART_CONFIG || {}).streams ? 0 : 6));   // 6 = content left of centre, art tucked behind it on the right
  document.documentElement.classList.add('m' + MOB, 'd' + DESK);
  // phone 6-8 are calmer variants of the margin layout (3)
  const marginLike = MOB === 3 || MOB >= 6;
  const narrowFan = MOB === 1 || marginLike;
  // calmness presets. mot: scatter / collapse / travel / drift, wob: idle wobble + mouse parallax,
  // keep: share of pieces kept (largest first), spark: sparkles per artwork, alpha: overall strength
  const DESKP = {
    0: { mot: 1, wob: 1, keep: 1, spark: 70, alpha: 1 },
    // 1 = base: calm, taller-than-wide artworks, gradual piece-by-piece transitions
    1: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 1, cx: 0.81, ws: 0.54, hs: 0.78, sx: 0.76, sy: 1.2, grad: true },
    5: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 1, cx: 0.845, ws: 0.5, hs: 0.78, sx: 0.72, sy: 1.2, grad: true, tubes: true },
    6: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 0.92, cx: 0.76, ws: 0.6, hs: 0.84, sx: 0.76, sy: 1.2, grad: true },
    9: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 1, cx: 0.78, ws: 0.44, hs: 0.95 },
    // centred content: 7 = every artwork split into a left and a right wing, 8 = whole artworks alternating sides,
    // 10 = artworks on the right, timeline tubes on the left
    7: { mot: 0.45, wob: 0.35, keep: 0.8, spark: 34, alpha: 1, grad: true, ctr: true, wings: true },
    8: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 1, grad: true, ctr: true, alt: true },
    10: { mot: 0.45, wob: 0.35, keep: 0.75, spark: 30, alpha: 1, grad: true, ctr: true, tubes: true },
    2: { mot: 0.3, wob: 0.25, keep: 0.6, spark: 16, alpha: 0.85, cx: 0.85, ws: 0.34, hs: 0.85 },
    3: { mot: 0, wob: 0.2, keep: 0.65, spark: 20, alpha: 0.7, cx: 0.78, ws: 0.44, hs: 0.95, fade: true },
    4: { mot: 0.3, wob: 0.25, keep: 0.75, spark: 24, alpha: 1, cx: 0.81, ws: 0.4, hs: 0.9 },
  }[DESK] || { mot: 1, wob: 1, keep: 1, spark: 70, alpha: 1 };
  const PHONEP = MOB >= 6 ? { mot: 0.3, wob: 0.25, keep: 0.7, spark: 20, alpha: MOB === 8 ? 0.75 : 1, grad: true } : null;   // grad: gradual piece-by-piece swaps
  const CALM = () => (layout.wide ? DESKP : PHONEP || DESKP);
  const canvas = document.getElementById('art');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const NS = 512;
  const NOISE = new Float32Array(NS * NS);
  { const r = rng(7); for (let i = 0; i < NOISE.length; i++) NOISE[i] = r(); }

  // ---------- geometry helpers (all return point lists in units) ----------
  function ellipse(cx, cy, rx, ry, rot = 0, n = 120) {
    const p = [], c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, x = rx * Math.cos(t), y = ry * Math.sin(t);
      p.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    return p;
  }
  const circle = (cx, cy, r, n) => ellipse(cx, cy, r, r, 0, n || Math.max(24, Math.round(r * 1.2)));
  function arc(cx, cy, rx, ry, a0, a1, n = 80) {
    const p = [];
    for (let i = 0; i <= n; i++) {
      const t = a0 + (a1 - a0) * (i / n);
      p.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return p;
  }
  // cubic bezier chain: [x0,y0, c1x,c1y,c2x,c2y,x1,y1, ...]
  function bez(a, per = 28) {
    const p = [[a[0], a[1]]];
    for (let i = 2; i + 5 < a.length; i += 6) {
      const x0 = a[i - 2], y0 = a[i - 1];
      for (let k = 1; k <= per; k++) {
        const t = k / per, u = 1 - t;
        p.push([
          u * u * u * x0 + 3 * u * u * t * a[i] + 3 * u * t * t * a[i + 2] + t * t * t * a[i + 4],
          u * u * u * y0 + 3 * u * u * t * a[i + 1] + 3 * u * t * t * a[i + 3] + t * t * t * a[i + 5],
        ]);
      }
    }
    return p;
  }
  // thick band along a centreline; width from w0 to w1 (with a soft swell)
  function ribbon(c, w0, w1, swell = 0.25) {
    const L = [], R = [], n = c.length;
    for (let i = 0; i < n; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const t = i / (n - 1);
      const w = (w0 + (w1 - w0) * t) * (1 + swell * Math.sin(Math.PI * t)) / 2;
      L.push([c[i][0] - dy * w, c[i][1] + dx * w]);
      R.push([c[i][0] + dy * w, c[i][1] - dx * w]);
    }
    return L.concat(R.reverse());
  }
  function offsetLine(c, d) {
    const out = [], n = c.length;
    for (let i = 0; i < n; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      out.push([c[i][0] - (dy / len) * d, c[i][1] + (dx / len) * d]);
    }
    return out;
  }
  const diamond = (cx, cy, w, h) => [[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]];
  function drop(cx, cy, r, h) { // tip up
    const p = [], n = 48;
    for (let i = 0; i <= n; i++) { const t = Math.PI * (i / n); p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    p.push([cx, cy - h]);
    return p.reverse();
  }
  function leaf(x0, y0, x1, y1, bulge) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    const nx = -dy / L, ny = dx / L;
    const A = bez([x0, y0, mx + nx * bulge - dx * 0.2, my + ny * bulge - dy * 0.2, mx + nx * bulge + dx * 0.25, my + ny * bulge + dy * 0.25, x1, y1]);
    const B = bez([x1, y1, mx - nx * bulge + dx * 0.25, my - ny * bulge + dy * 0.25, mx - nx * bulge - dx * 0.2, my - ny * bulge - dy * 0.2, x0, y0]);
    return A.concat(B.slice(1));
  }
  function rrect(x, y, w, h, r) {
    const p = [];
    const cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
    for (const [cx, cy, a] of cs) for (let i = 0; i <= 12; i++) { const t = a + (Math.PI / 2) * (i / 12); p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    return p;
  }
  function cloud(cx, cy, w) {
    const h = w * 0.16;
    return [
      rrect(cx - w / 2, cy - h, w, h, h / 2),
      circle(cx - w * 0.12, cy - h * 1.15, w * 0.2),
      circle(cx + w * 0.16, cy - h * 0.95, w * 0.14),
      circle(cx - w * 0.33, cy - h * 0.75, w * 0.1),
    ].map(poly => poly.map(([x, y]) => [x, Math.min(y, cy)]));
  }
  const bboxOf = (polys) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of polys) for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return [x0, y0, x1, y1];
  };
  function toPath(polys, close = true) {
    const P = new Path2D();
    for (const p of polys) {
      P.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) P.lineTo(p[i][0], p[i][1]);
      if (close) P.closePath();
    }
    return P;
  }

  // ---------- layer shorthands ----------
  // L(polys, tone, ink, extra): tone = flat grey (0-255) or null; ink = {ang, a:[a0,a1]} linear in degrees
  // (alpha goes a0 -> a1 along that direction) or {rad:[rx,ry], r, a:[a0,a1]} radial (relative to bbox).
  const L = (polys, tone, ink, extra = {}) => Object.assign({ polys: Array.isArray(polys[0][0]) ? polys : [polys], tone, ink }, extra);
  const lines = (pls, w = 1, c = 'rgba(255,255,255,0.55)', noclip = false) => ({ pls, w, c, noclip });

  function eye(cx, cy, w, look = 0) {
    const h = w * 0.42;
    const alm = bez([cx - w / 2, cy, cx - w / 4, cy - h, cx + w / 4, cy - h, cx + w / 2, cy, cx + w / 4, cy + h, cx - w / 4, cy + h, cx - w / 2, cy]);
    const ir = h * 0.85;
    return [
      L(alm, 246, { rad: [0.5, 0.5], r: 0.7, a: [0.02, 0.35] }),
      L(circle(cx + look, cy, ir), 120, { rad: [0.4, 0.35], r: 0.8, a: [0.15, 0.85] }, { clipTo: alm }),
      L(circle(cx + look, cy, ir * 0.45), 22, null, { clipTo: alm }),
      L(arc(cx + look, cy, ir, ir, Math.PI, TAU).concat([[cx + look - ir, cy]]), 40, { ang: 90, a: [0.6, 0.9] }, { clipTo: alm, op: 0.85 }),
      L(circle(cx + look + ir * 0.3, cy + ir * 0.3, ir * 0.16), 255, null, { clipTo: alm }),
    ];
  }
  function gridSphere(cx, cy, r, tone = 226) {
    const pls = [];
    for (let k = 1; k < 6; k++) { const ry = r * Math.sin((k / 6) * Math.PI); pls.push(ellipse(cx, cy + r * Math.cos((k / 6) * Math.PI), Math.sqrt(r * r - (r * Math.cos((k / 6) * Math.PI)) ** 2), r * 0.18 * Math.sin((k / 6) * Math.PI) + 0.01)); void ry; }
    for (let k = 1; k < 6; k++) pls.push(ellipse(cx, cy, r * Math.cos((k / 6) * Math.PI), r));
    return L(circle(cx, cy, r), tone, { rad: [0.32, 0.28], r: 1.05, a: [0, 0.8] }, { lines: [lines(pls, 0.8, 'rgba(30,28,26,0.32)')] });
  }
  function cube(cx, cy, s, tones = [238, 176, 118]) {
    const dx = s * 0.866, h = s;
    const top = [[cx, cy - s / 2], [cx + dx, cy], [cx, cy + s / 2], [cx - dx, cy]];
    const left = [[cx - dx, cy], [cx, cy + s / 2], [cx, cy + s / 2 + h], [cx - dx, cy + h]];
    const right = [[cx + dx, cy], [cx, cy + s / 2], [cx, cy + s / 2 + h], [cx + dx, cy + h]];
    return [
      L(top, tones[0], { ang: 90, a: [0.0, 0.18] }),
      L(left, tones[1], { ang: 90, a: [0.1, 0.5] }),
      L(right, tones[2], { ang: 90, a: [0.25, 0.75] }),
    ];
  }
  function crystal(cx, cy, w, h) {
    return [
      L([[cx, cy - h / 2], [cx, cy + h / 2], [cx - w / 2, cy]], 236, { ang: 90, a: [0.0, 0.35] }),
      L([[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2]], 120, { ang: 90, a: [0.25, 0.8] }),
      L([[cx - w / 2, cy], [cx, cy + h * 0.12], [cx + w / 2, cy], [cx, cy + h / 2]], 90, { ang: 90, a: [0.2, 0.7] }, { op: 0.55 }),
    ];
  }
  function fibSphere(cx, cy, r, n, rot = 0.6) {
    const dots = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.399963;
      let x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      const x2 = x * Math.cos(rot) - z * Math.sin(rot); z = x * Math.sin(rot) + z * Math.cos(rot); x = x2;
      if (z < -0.1) continue;
      dots.push([cx + x * r * 0.94, cy + y * r * 0.94, 1.0 + 2.2 * z, `rgba(28,26,24,${0.25 + 0.5 * z})`]);
    }
    return dots;
  }

  function banner(c, str, d) {
    return { d, rib: true, layers: [L(ribbon(c, 40, 34, 0.12), 58, { ang: 90, a: [0.2, 0.75] }, {
      lines: [lines([offsetLine(c, -16), offsetLine(c, 16)], 0.7, 'rgba(255,255,255,0.3)')],
      text: { line: c, str, size: 21, color: 'rgba(246,243,236,0.95)', spacing: 1.2 } })] };
  }
  function textOnPath(g, tx) {
    const pts = tx.line, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1];
    g.font = `italic ${tx.size}px "Instrument Serif", Georgia, serif`;
    g.fillStyle = tx.color; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (tx.sizeEnd) { // text growing along the path, left-aligned at tx.from
      let at = total * (tx.from || 0.05), j = 0;
      for (const ch of tx.str) {
        const sz = tx.size + (tx.sizeEnd - tx.size) * Math.min(1, at / total);
        g.font = `italic ${sz}px "Instrument Serif", Georgia, serif`;
        const w = g.measureText(ch).width + (tx.spacing || 0), m = at + w / 2;
        if (m > total) break;
        while (j < cum.length - 2 && cum[j + 1] < m) j++;
        const a = pts[j], b = pts[j + 1], f = (m - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
        g.save(); g.translate(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + sz * 0.06);
        g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillText(ch, 0, 0); g.restore();
        at += w;
      }
      return;
    }
    const chars = [...tx.str], widths = chars.map(ch => g.measureText(ch).width + (tx.spacing || 0));
    let at = total / 2 - widths.reduce((a, b) => a + b, 0) / 2, j = 0;
    chars.forEach((ch, i) => {
      const m = at + widths[i] / 2;
      while (j < cum.length - 2 && cum[j + 1] < m) j++;
      const a = pts[j], b = pts[j + 1], f = (m - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
      g.save(); g.translate(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + tx.size * 0.06);
      g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillText(ch, 0, 0); g.restore();
      at += widths[i];
    });
  }

  // ---------- compositions ----------
  function compAbout() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(520, 500, 470), null, { rad: [0.52, 0.5], r: 0.5, a: [0.11, 0] })] });
    P.push({ d: 0.25, layers: [L(circle(785, 235, 108), 214, { ang: 45, a: [0.0, 0.6] }, { lines: [lines([circle(785, 235, 84), circle(785, 235, 60)], 0.8, 'rgba(255,255,255,0.45)')] })] });
    const rc = bez([590, 300, 700, 250, 830, 350, 770, 460, 710, 570, 800, 640, 870, 580]);
    P.push({ d: 0.5, layers: [L(ribbon(rc, 84, 20, 0.3), 240, { ang: 75, a: [0.03, 0.55] }, { lines: [lines([offsetLine(rc, -18), offsetLine(rc, 0), offsetLine(rc, 18)], 0.8, 'rgba(255,255,255,0.65)')] })] });
    const head = bez([480, 228, 400, 228, 352, 270, 346, 335, 343, 352, 340, 365, 338, 378,
      334, 392, 326, 410, 314, 428, 302, 440, 296, 448, 300, 455, 306, 462, 318, 464, 330, 462,
      332, 470, 330, 476, 330, 480, 322, 486, 322, 492, 334, 494, 330, 500, 326, 508, 334, 514,
      340, 520, 334, 532, 336, 545, 338, 560, 360, 572, 392, 576, 398, 600, 400, 640, 396, 700,
      392, 760, 380, 800, 380, 800, 500, 800, 640, 800, 640, 800, 646, 700, 648, 500, 640, 360,
      630, 270, 560, 228, 480, 228]);
    const iso = []; for (let k = 0; k < 10; k++) iso.push(ellipse(520, 420, 30 + 28 * k, 40 + 36 * k, -0.2));
    P.push({ id: 'head', d: 0.6, layers: [L(head, 233, { ang: 15, a: [0.0, 0.58] }, { lines: [lines(iso, 0.9, 'rgba(255,255,255,0.7)')] })] });
    P.push({ d: 0.85, layers: eye(372, 380, 40, -3) });
    P.push({ d: 0.7, layers: [L(ellipse(490, 210, 72, 18), 196, { ang: 90, a: [0.1, 0.7] }), L(ellipse(494, 177, 48, 16), 140, { ang: 80, a: [0.15, 0.8] }), L(circle(492, 141, 22), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    P.push(banner(bez([430, 860, 560, 790, 640, 900, 760, 840, 840, 800, 900, 850, 990, 800]), 'virtual avatars · generative models · dynamic 3D', 0.5));
    const camArc = arc(480, 480, 410, 410, Math.PI * 1.08, Math.PI * 1.62, 120), cams = [];
    for (let i = 0; i <= 11; i++) { const t = Math.PI * 1.08 + (Math.PI * 0.54) * (i / 11); cams.push(circle(480 + 410 * Math.cos(t), 480 + 410 * Math.sin(t), 9)); }
    P.push({ d: 0.2, layers: [L(cams, 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] }, { lines: [lines([camArc], 1.1, 'rgba(30,28,26,0.4)', true)] })] });
    P.push({ d: 0.8, layers: [gridSphere(800, 690, 72)] });
    P.push({ d: 0.4, layers: [L(drop(300, 845, 9, 26), 90, { ang: 90, a: [0.2, 0.7] }, { lines: [lines([ellipse(300, 905, 50, 9), ellipse(300, 905, 85, 15), ellipse(300, 905, 120, 21)], 0.9, 'rgba(30,28,26,0.38)', true)] })] });
    P.push({ d: 0.95, layers: [L([[948, 40], [949, 40], [949, 330], [948, 330]], 60, null), ...crystal(948, 130, 30, 76), ...crystal(948, 255, 22, 54)] });
    // the head artwork now lives on the page (docart.js) together with the coordinate grid
    if (!window.ART_CONFIG || !window.ART_CONFIG.oldAbout) return { pieces: [P[0]], seed: 11, intro: 'converge', outro: 'scatter', fewSparks: true };
    return { pieces: P, seed: 11, intro: 'converge', outro: 'scatter' };
  }

  function compResearch() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(500, 540, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    for (const [ax, ay, bx, by] of [[430, 470, 520, 520], [520, 440, 600, 500], [600, 520, 660, 600]])
      P.push({ d: 0.3, layers: [L([[880, 150], [ax, ay], [bx, by]], null, { ang: 135, a: [0.35, 0.0] })] });
    const dome = arc(500, 650, 330, 330, Math.PI, TAU, 120).concat([[170, 650]]);
    const ribs = [], leds = [];
    for (let k = -4; k <= 4; k++) if (k) ribs.push(arc(500, 650, (330 * Math.abs(k)) / 5, 330, Math.PI, TAU, 60));
    ribs.push([[500, 320], [500, 650]]);
    for (let k = 1; k <= 4; k++) { const phi = (k / 5) * (Math.PI / 2), y = 650 - 330 * Math.sin(phi), hw = 330 * Math.cos(phi); ribs.push([[500 - hw, y], [500 + hw, y]]); for (let j = -4; j <= 4; j++) leds.push(circle(500 + (hw * j) / 5, y, 4.5, 12)); }
    P.push({ d: 0.2, layers: [L(dome, 222, { ang: 180, a: [0.05, 0.55] }, { lines: [lines(ribs, 0.9, 'rgba(30,28,26,0.33)')] }), L(leds, 250, null, { lines: [lines(leds, 0.8, 'rgba(30,28,26,0.45)', true)] })] });
    P.push({ d: 0.6, layers: [L(circle(500, 545, 104), 238, { rad: [0.72, 0.28], r: 1.0, a: [0, 0.88] }, { lines: [lines([ellipse(500, 560, 160, 34, -0.2)], 1.0, 'rgba(30,28,26,0.45)', true)] })] });
    P.push({ d: 0.85, layers: [L(circle(882, 148, 26), 246, { rad: [0.6, 0.35], r: 1, a: [0, 0.5] }, { lines: [lines([ellipse(882, 148, 44, 44), ellipse(882, 148, 62, 62)], 0.8, 'rgba(30,28,26,0.3)', true)] })] });
    P.push({ d: 0.4, layers: [L(ellipse(500, 652, 385, 44), 74, { ang: 90, a: [0.2, 0.85] }), L(ellipse(500, 646, 350, 30), 210, { ang: 270, a: [0.0, 0.5] })] });
    P.push(banner(bez([250, 720, 400, 800, 540, 700, 680, 760, 790, 805, 860, 760, 960, 850]), 'capture · reconstruction · relighting · rendering', 0.6));
    P.push({ d: 0.8, layers: [L(circle(165, 320, 80), 62, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.9] }, { lines: [lines([circle(165, 320, 62), circle(165, 320, 47)], 1, 'rgba(255,255,255,0.35)')] }), L(circle(165, 320, 32), 226, { rad: [0.35, 0.3], r: 1, a: [0, 0.8] }), L(circle(155, 310, 7), 255, null), L(arc(165, 320, 110, 110, -0.6, 0.6, 40), null, null, { lines: [lines([arc(165, 320, 110, 110, -0.55, 0.55, 40), arc(165, 320, 140, 140, -0.5, 0.5, 40), arc(165, 320, 170, 170, -0.45, 0.45, 40)], 1, 'rgba(30,28,26,0.35)', true)] })] });
    P.push({ d: 0.7, layers: [L(cloud(870, 600, 180), 150, { ang: 90, a: [0.05, 0.6] })] });
    P.push({ d: 0.75, layers: [L(drop(845, 645, 6, 18), 90, { ang: 90, a: [0.2, 0.7] }), L(drop(905, 672, 8, 22), 120, { ang: 90, a: [0.2, 0.7] })] });
    const lf = leaf(190, 800, 350, 600, 70);
    const veins = [[[190, 800], [350, 600]]]; for (let i = 1; i < 6; i++) { const t = i / 6, x = 190 + 160 * t, y = 800 - 200 * t; veins.push([[x, y], [x + 50, y + 18]], [[x, y], [x - 18, y - 50]]); }
    P.push({ d: 0.5, layers: [L(lf, 198, { ang: 45, a: [0.05, 0.65] }, { lines: [lines(veins, 0.8, 'rgba(255,255,255,0.55)')] })] });
    return { pieces: P, seed: 23, intro: 'bloom', outro: 'scatter' };
  }

  function compCode() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(520, 520, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    const fl = [[520, 650], [830, 770], [520, 890], [210, 770]], grid = [];
    for (let i = 1; i < 8; i++) { const t = i / 8; grid.push([[520 + (210 - 520) * t, 650 + 120 * t], [830 + (520 - 830) * t, 770 + 120 * t]]); grid.push([[520 + 310 * t, 650 + 120 * t], [210 + 310 * t, 770 + 120 * t]]); }
    P.push({ d: 0.2, layers: [L(fl, 224, { ang: 90, a: [0.02, 0.45] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.28)')] })] });
    const s = 62, stack = [[420, 640], [420, 578 - 0], [420, 516], [474, 485], [366, 485], [420, 392]];
    stack.forEach(([x, y], i) => P.push({ d: 0.4 + 0.08 * i, layers: cube(x, y - s, s) }));
    P.push({ d: 0.9, layers: crystal(420, 230, 70, 150) });
    P.push({ d: 0.5, layers: [L(circle(715, 420, 150), 234, { rad: [0.33, 0.3], r: 1.05, a: [0, 0.62] }, { dots: fibSphere(715, 420, 150, 520) })] });
    const nodes = [[790, 150], [850, 105], [905, 175], [840, 230], [930, 260], [770, 245], [880, 310]], edges = [];
    nodes.forEach((a, i) => nodes.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1]), j]).sort((x, y) => x[0] - y[0]).slice(1, 3).forEach(([, j]) => edges.push([a, nodes[j]])));
    P.push({ d: 0.85, layers: [L(nodes.map(([x, y]) => circle(x, y, 11)), 64, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.85] }, { lines: [lines(edges, 1, 'rgba(30,28,26,0.45)', true)] })] });
    P.push({ d: 0.7, layers: [L(circle(205, 235, 92), 202, { ang: 45, a: [0.05, 0.7] }, { cut: [circle(245, 205, 82)] })] });
    P.push(banner(bez([170, 820, 300, 900, 430, 950, 540, 930, 650, 910, 770, 880, 880, 800]), 'open code · datasets · benchmarks', 0.65));
    const rc = bez([110, 600, 200, 480, 280, 640, 360, 540, 400, 490, 440, 470, 470, 500]);
    P.push({ d: 0.6, layers: [L(ribbon(rc, 44, 12, 0.2), 104, { ang: 90, a: [0.2, 0.75] }, { lines: [lines([offsetLine(rc, 0)], 0.7, 'rgba(255,255,255,0.4)')] })] });
    const beads = []; for (let i = 0; i < 6; i++) beads.push(ellipse(905, 470 + i * 62, 11, 17));
    P.push({ d: 0.95, layers: [L([[904, 420], [905, 420], [905, 860], [904, 860]], 60, null), L(beads, 96, { rad: [0.35, 0.3], r: 1, a: [0.05, 0.8] }), L(drop(905, 890, 7, 20), 110, { ang: 90, a: [0.2, 0.7] })] });
    return { pieces: P, seed: 37, intro: 'bloom', outro: 'scatter' };
  }

  function compMisc() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(520, 520, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    P.push({ d: 0.2, layers: [L(circle(640, 330, 175), 226, { rad: [0.3, 0.3], r: 1.0, a: [0, 0.55] }, { lines: [lines([circle(690, 300, 22), circle(590, 380, 34), circle(700, 410, 14)], 0.8, 'rgba(30,28,26,0.25)')] })] });
    const ridge = [[470, 420], [430, 520], [455, 600], [410, 760]];
    P.push({ d: 0.4, layers: [L([[230, 770], [455, 425], [485, 425], [700, 770]], 204, { ang: 0, a: [0.03, 0.7] }, { lines: [lines([ridge], 0.9, 'rgba(255,255,255,0.5)')] })] });
    P.push({ d: 0.5, layers: [L([[500, 770], [700, 530], [722, 530], [930, 770]], 140, { ang: 20, a: [0.15, 0.8] })] });
    const wave = (y, amp, th, ph) => { const top = [], bot = []; for (let i = 0; i <= 90; i++) { const x = 170 + (720 * i) / 90; top.push([x, y + amp * Math.sin(i / 9 + ph)]); bot.push([x, y + th + amp * Math.sin(i / 9 + ph + 0.6)]); } return top.concat(bot.reverse()); };
    P.push({ d: 0.6, layers: [L(wave(752, 12, 34, 0), 232, { ang: 90, a: [0.02, 0.4] })] });
    P.push({ d: 0.7, layers: [L(wave(792, 13, 34, 1.4), 172, { ang: 90, a: [0.1, 0.6] })] });
    P.push({ d: 0.8, layers: [L(wave(832, 14, 36, 2.6), 108, { ang: 90, a: [0.2, 0.8] })] });
    P.push(banner(bez([150, 900, 320, 860, 480, 930, 640, 890, 760, 860, 850, 880, 940, 850]), 'teaching · talks · service · life', 0.85));
    const stem = bez([250, 790, 240, 680, 280, 590, 250, 470]);
    P.push({ d: 0.75, layers: [L(ribbon(stem, 7, 4, 0), 70, null), L(leaf(250, 470, 175, 335, 42), 236, { ang: 300, a: [0.02, 0.5] }), L(leaf(250, 470, 330, 335, 42), 170, { ang: 240, a: [0.1, 0.7] }), L(leaf(250, 470, 252, 300, 40), 212, { ang: 270, a: [0.05, 0.6] }, { lines: [lines([[[250, 470], [252, 310]]], 0.8, 'rgba(255,255,255,0.5)')] }), L(leaf(248, 640, 330, 600, 22), 150, { ang: 0, a: [0.1, 0.6] })] });
    const dand = (cx, cy, r0) => { const d = []; for (let ring = 1; ring <= 3; ring++) { const n = 6 * ring + 2; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + ring; d.push(circle(cx + r0 * ring * Math.cos(t), cy + r0 * ring * Math.sin(t), 4.5 - ring, 10)); } } return d; };
    P.push({ d: 0.85, layers: [L(bez([800, 760, 790, 700, 815, 640, 805, 560]), null, null, { lines: [lines([bez([800, 760, 790, 700, 815, 640, 805, 560])], 1.1, 'rgba(30,28,26,0.5)', true)] }), L(dand(805, 545, 17), 60, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })] });
    P.push({ d: 0.9, layers: [L(bez([880, 760, 885, 720, 870, 690, 878, 650]), null, null, { lines: [lines([bez([880, 760, 885, 720, 870, 690, 878, 650])], 1, 'rgba(30,28,26,0.5)', true)] }), L(dand(878, 638, 11), 70, { rad: [0.3, 0.3], r: 1, a: [0.1, 0.8] })] });
    return { pieces: P, seed: 53, intro: 'converge', outro: 'none' };
  }

  // ---------- sparkles ----------
  // ---- extra helpers for the topic compositions ----
  function capsule(x0, y0, x1, y1, w) { return ribbon([[x0, y0], [x1, y1]], w, w, 0); }
  function arrow(x0, y0, x1, y1, head = 16) {
    const a = Math.atan2(y1 - y0, x1 - x0), h = head;
    return [[x1, y1], [x1 - h * Math.cos(a - 0.35), y1 - h * Math.sin(a - 0.35)], [x1 - h * Math.cos(a + 0.35), y1 - h * Math.sin(a + 0.35)]];
  }
  function gear(cx, cy, r, teeth, depth = 0.18) {
    const p = [], n = teeth * 16;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, ph = (i % 16) / 16;
      const k = ph < 0.4 ? 1 : ph < 0.5 ? 1 - (ph - 0.4) * 10 * depth : ph < 0.9 ? 1 - depth : 1 - depth + (ph - 0.9) * 10 * depth;
      p.push([cx + r * k * Math.cos(t), cy + r * k * Math.sin(t)]);
    }
    return p;
  }
  const label = (x, y, str, size = 26, color = 'rgba(30,28,26,0.85)') => ({ line: [[x - 40, y], [x + 40, y]], str, size, color });

  function compLearning() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(520, 520, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    // curved loss landscape, oblique projection
    const hgt = (u, v) => 0.55 * Math.sin(2.2 * u + 0.6) * Math.cos(1.7 * v) + 0.35 * (u * u + v * v) - 0.2;
    const pr = (u, v) => [520 + (u - v) * 0.866 * 300, 600 + (u + v) * 0.5 * 300 - hgt(u, v) * 150];
    const edge = []; const N = 40;
    for (let i = 0; i <= N; i++) edge.push(pr(-1 + 2 * i / N, -1));
    for (let i = 0; i <= N; i++) edge.push(pr(1, -1 + 2 * i / N));
    for (let i = N; i >= 0; i--) edge.push(pr(-1 + 2 * i / N, 1));
    for (let i = N; i >= 0; i--) edge.push(pr(-1, -1 + 2 * i / N));
    const grid = [];
    for (let k = 0; k <= 12; k++) { const a = -1 + 2 * k / 12, g1 = [], g2 = []; for (let i = 0; i <= N; i++) { const b = -1 + 2 * i / N; g1.push(pr(a, b)); g2.push(pr(b, a)); } grid.push(g1, g2); }
    P.push({ d: 0.3, layers: [L(edge, 222, { ang: 70, a: [0.0, 0.55] }, { lines: [lines(grid, 0.8, 'rgba(30,28,26,0.3)'), lines([edge], 1.1, 'rgba(30,28,26,0.45)', true)] })] });
    // gradient-descent trail ending in a ball
    const trail = []; let u = -0.85, v = 0.75;
    for (let i = 0; i < 14; i++) { const [x, y] = pr(u, v); trail.push(circle(x, y - 6, 3.5 + i * 0.25, 14)); const e = 1e-3, gu = (hgt(u + e, v) - hgt(u - e, v)) / (2 * e), gv = (hgt(u, v + e) - hgt(u, v - e)) / (2 * e); u -= 0.09 * gu + 0.025; v -= 0.09 * gv + 0.02; }
    const [bx, by] = pr(u, v);
    P.push({ d: 0.7, layers: [L(trail, 60, null), L(circle(bx, by - 22, 20), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] })] });
    // small network
    const cols = [[170, 3], [260, 5], [350, 3]], nodes = [], edges = [];
    cols.forEach(([x, n], ci) => { const col = []; for (let i = 0; i < n; i++) col.push([x, 230 + (i - (n - 1) / 2) * 46]); nodes.push(col); });
    for (let c = 0; c < 2; c++) for (const a of nodes[c]) for (const b of nodes[c + 1]) edges.push([a, b]);
    P.push({ d: 0.8, layers: [L(nodes.flat().map(([x, y]) => circle(x, y, 13)), 226, { rad: [0.3, 0.3], r: 1, a: [0.05, 0.85] }, { lines: [lines(edges, 0.8, 'rgba(30,28,26,0.35)', true)] })] });
    // latent clusters
    const r = rng(5), cl = [[[760, 190], 60], [[860, 290], 46], [[720, 320], 40]];
    cl.forEach(([[cx, cy], rad], i) => {
      const dots = []; for (let k = 0; k < 26; k++) { const a = r() * TAU, d = Math.sqrt(r()) * rad; dots.push(circle(cx + d * Math.cos(a), cy + d * Math.sin(a) * 0.8, 3 + r() * 3, 12)); }
      P.push({ d: 0.6 + 0.1 * i, layers: [L(dots, [70, 140, 190][i], null, { lines: [lines([ellipse(cx, cy, rad + 14, (rad + 14) * 0.8)], 0.8, 'rgba(30,28,26,0.3)', true)] })] });
    });
    // noise -> sample strip (diffusion)
    const tiles = [];
    for (let i = 0; i < 4; i++) {
      const x = 120 + i * 92, y = 845, nz = 0.75 - i * 0.24;
      const lay = [L(rrect(x, y, 72, 72, 10), 232 - i * 4, { ang: 90, a: [nz, nz] })];
      if (i > 0) lay.push(L(circle(x + 36, y + 32, 16 + i * 2), 120, { rad: [0.4, 0.3], r: 1, a: [0.1, 0.4 + i * 0.12] }, { op: i / 3 }));
      tiles.push(...lay);
    }
    P.push({ d: 0.5, layers: tiles });
    P.push(banner(bez([150, 760, 300, 700, 420, 800, 560, 760, 700, 720, 820, 800, 960, 740]), 'generative models · diffusion · transformers', 0.6));
    return { pieces: P, seed: 61, intro: 'converge', outro: 'collapse' };
  }

  function compCoords() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(500, 520, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    const O = [500, 470], Ls = 300, X = [0.866, 0.5], Y = [-0.866, 0.5];
    const at = (a, b, c) => [O[0] + (X[0] * a + Y[0] * b) * Ls, O[1] + (X[1] * a + Y[1] * b) * Ls - c * Ls];
    const wallL = [at(0, 0, 0), at(0, 1, 0), at(0, 1, 1), at(0, 0, 1)], wallR = [at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1)], floor = [at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)];
    const gl = [], gr = [], gf = [];
    for (let i = 1; i < 6; i++) { const t = i / 6; gl.push([at(0, t, 0), at(0, t, 1)], [at(0, 0, t), at(0, 1, t)]); gr.push([at(t, 0, 0), at(t, 0, 1)], [at(0, 0, t), at(1, 0, t)]); gf.push([at(t, 0, 0), at(t, 1, 0)], [at(0, t, 0), at(1, t, 0)]); }
    P.push({ d: 0.15, layers: [L(wallL, 236, { ang: 0, a: [0.0, 0.42] }, { lines: [lines(gl, 0.8, 'rgba(30,28,26,0.28)')] })] });
    P.push({ d: 0.2, layers: [L(wallR, 222, { ang: 180, a: [0.0, 0.5] }, { lines: [lines(gr, 0.8, 'rgba(30,28,26,0.25)')] })] });
    P.push({ d: 0.25, layers: [L(floor, 196, { ang: 90, a: [0.45, 0.05] }, { lines: [lines(gf, 0.8, 'rgba(30,28,26,0.25)')] })] });
    // axes from the front corner
    const C = at(0, 0, 0), ax = [[C, at(1.25, 0, 0), 'x'], [C, at(0, 1.25, 0), 'y'], [C, at(0, 0, 1.25), 'z']];
    ax.forEach(([a, b, nm], i) => P.push({ d: 0.85, layers: [L(arrow(a[0], a[1], b[0], b[1], 18), 40, null, { lines: [lines([[a, b]], 1.6, 'rgba(30,28,26,0.85)', true)], text: label(b[0] + (i === 2 ? 20 : i === 0 ? 10 : -10), b[1] + (i === 2 ? 4 : 24), nm) })] }));
    P.push({ d: 0.9, layers: [L(circle(C[0], C[1], 7), 40, null)] });
    // gaussian splats
    const r = rng(9), spl = [];
    for (let k = 0; k < 16; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 85; spl.push([520 + d * Math.cos(a), 560 + d * Math.sin(a) * 1.15, 22 + r() * 34, 9 + r() * 13, r() * Math.PI, 150 + r() * 95]); }
    spl.sort((a, b) => a[1] - b[1]);
    for (let g = 0; g < 3; g++) P.push({ d: 0.55 + 0.1 * g, layers: spl.filter((_, k) => k % 3 === g).map(([x, y, rx, ry, rot, tone]) => L(ellipse(x, y, rx, ry, rot), tone, { rad: [0.4, 0.35], r: 0.8, a: [0.0, 0.7] }, { op: 0.92 })) });
    // camera frustum looking at the splats
    const cam = [850, 230], near = [[700, 400], [760, 460], [690, 520], [630, 455]];
    P.push({ d: 0.8, layers: [L(near, null, null, { lines: [lines([[cam, near[0]], [cam, near[1]], [cam, near[2]], [cam, near[3]], near.concat([near[0]])], 1, 'rgba(30,28,26,0.5)', true)] }), L(rrect(820, 195, 64, 46, 8), 64, { ang: 90, a: [0.2, 0.8] }), L(circle(852, 218, 15), 200, { rad: [0.35, 0.3], r: 1, a: [0, 0.8] })] });
    // floating point with projection lines
    const p3 = at(0.25, 0.3, 0.65), pf = at(0.25, 0.3, 0);
    P.push({ d: 0.7, layers: [L(circle(p3[0], p3[1], 15), 236, { rad: [0.35, 0.3], r: 1, a: [0, 0.85] }, { lines: [lines([[p3, pf]], 1, 'rgba(30,28,26,0.45)', true)] }), L(ellipse(pf[0], pf[1], 12, 6), 60, null)] });
    P.push(banner(bez([160, 880, 300, 820, 440, 900, 580, 870, 700, 840, 820, 900, 960, 850]), 'neural fields · parametric heads · 3D Gaussians', 0.6));
    return { pieces: P, seed: 71, intro: 'converge', outro: 'collapse' };
  }

  function compMachines() {
    const P = [];
    P.push({ d: 0.05, layers: [L(circle(520, 520, 470), null, { rad: [0.5, 0.5], r: 0.5, a: [0.1, 0] })] });
    // CPU chip with pins and traces
    const cx0 = 190, cy0 = 150, cs = 210, pins = [], traces = [], pads = [];
    for (let i = 0; i < 8; i++) {
      const o = cx0 + 22 + i * ((cs - 44) / 7);
      pins.push(rrect(o - 5, cy0 - 18, 10, 18, 2), rrect(o - 5, cy0 + cs, 10, 18, 2));
      pins.push(rrect(cx0 - 18, cy0 + 22 + i * ((cs - 44) / 7) - 5, 18, 10, 2), rrect(cx0 + cs, cy0 + 22 + i * ((cs - 44) / 7) - 5, 18, 10, 2));
      if (i % 2 === 0) { const y = cy0 + 22 + i * ((cs - 44) / 7), x1 = cx0 + cs + 18; traces.push([[x1, y], [x1 + 40 + i * 6, y], [x1 + 70 + i * 6, y + 30], [x1 + 70 + i * 6, y + 60 + i * 4]]); pads.push(circle(x1 + 70 + i * 6, y + 64 + i * 4, 6, 12)); }
      if (i % 3 === 1) { const x = cx0 + 22 + i * ((cs - 44) / 7), y1 = cy0 + cs + 18; traces.push([[x, y1], [x, y1 + 40], [x - 30, y1 + 70]]); pads.push(circle(x - 33, y1 + 73, 6, 12)); }
    }
    P.push({ d: 0.3, layers: [L(pads, 70, null, { lines: [lines(traces, 1.4, 'rgba(30,28,26,0.5)', true)] })] });
    const die = [], dl = []; for (let i = 1; i < 6; i++) { const t = cx0 + 55 + i * 17; dl.push([[t, cy0 + 55], [t, cy0 + cs - 55]], [[cx0 + 55, cy0 + 55 + i * 17], [cx0 + cs - 55, cy0 + 55 + i * 17]]); }
    die.push(L(pins, 150, { ang: 90, a: [0.1, 0.6] }), L(rrect(cx0, cy0, cs, cs, 18), 66, { ang: 45, a: [0.15, 0.85] }), L(rrect(cx0 + 50, cy0 + 50, cs - 100, cs - 100, 8), 214, { ang: 45, a: [0.0, 0.55] }, { lines: [lines(dl, 0.8, 'rgba(30,28,26,0.35)')] }), L(circle(cx0 + 26, cy0 + 26, 6), 120, null));
    P.push({ d: 0.6, layers: die });
    // gears
    P.push({ d: 0.5, layers: [L(gear(215, 700, 86, 12), 160, { ang: 45, a: [0.05, 0.75] }, { cut: [circle(215, 700, 22)], lines: [lines([circle(215, 700, 55)], 1, 'rgba(255,255,255,0.4)')] })] });
    P.push({ d: 0.65, layers: [L(gear(320, 590, 52, 9, 0.22), 214, { ang: 45, a: [0.0, 0.6] }, { cut: [circle(320, 590, 14)] })] });
    // robot arm grabbing a soda can
    const base = [[450, 880], [610, 880], [585, 830], [475, 830]];
    P.push({ d: 0.3, layers: [L(ellipse(530, 882, 120, 18), 80, { ang: 90, a: [0.2, 0.8] }), L(base, 120, { ang: 0, a: [0.1, 0.75] }), L(ellipse(530, 830, 56, 12), 200, { ang: 90, a: [0.0, 0.5] })] });
    const J1 = [530, 800], J2 = [450, 580], J3 = [690, 430], W = [780, 470];
    P.push({ d: 0.45, layers: [L(capsule(J1[0], J1[1], J2[0], J2[1], 54), 226, { ang: 160, a: [0.02, 0.6] }, { lines: [lines([[[J1[0] - 6, J1[1] - 18], [J2[0] + 10, J2[1] + 20]]], 0.9, 'rgba(255,255,255,0.6)')] }), L(circle(J1[0], J1[1], 36), 90, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.85] })] });
    P.push({ d: 0.6, layers: [L(capsule(J2[0], J2[1], J3[0], J3[1], 44), 232, { ang: 90, a: [0.02, 0.6] }), L(circle(J2[0], J2[1], 32), 80, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.85] })] });
    const can = { x: 740, y: 560, w: 80, h: 150 };
    P.push({ d: 0.7, layers: [
      L(rrect(can.x, can.y, can.w / 2 + 1, can.h, 6), 212, { ang: 180, a: [0.05, 0.7] }),
      L(rrect(can.x + can.w / 2, can.y, can.w / 2, can.h, 6), 212, { ang: 0, a: [0.05, 0.75] }),
      L(rrect(can.x, can.y + 50, can.w, 44, 2), 120, { ang: 0, a: [0.1, 0.6] }, { lines: [lines([bez([can.x, can.y + 80, can.x + 25, can.y + 56, can.x + 55, can.y + 96, can.x + can.w, can.y + 64])], 1.2, 'rgba(255,255,255,0.7)')] }),
      L(ellipse(can.x + can.w / 2, can.y, can.w / 2, 10), 236, { ang: 90, a: [0.3, 0.05] }, { lines: [lines([ellipse(can.x + can.w / 2, can.y, can.w / 2 - 8, 6)], 0.8, 'rgba(30,28,26,0.4)')] }),
    ] });
    P.push({ d: 0.75, layers: [
      L(capsule(J3[0], J3[1], W[0], W[1], 30), 226, { ang: 90, a: [0.02, 0.6] }), L(circle(J3[0], J3[1], 24), 70, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.85] }),
      L(rrect(718, 482, 124, 22, 8), 100, { ang: 90, a: [0.1, 0.7] }),
      L(rrect(722, 500, 14, 100, 6), 140, { ang: 0, a: [0.1, 0.7] }), L(rrect(824, 500, 14, 100, 6), 140, { ang: 0, a: [0.1, 0.7] }),
      L(circle(W[0], W[1], 15), 90, { rad: [0.35, 0.3], r: 1, a: [0.1, 0.8] }),
    ] });
    // radar dish + waves
    P.push({ d: 0.85, layers: [L(arc(860, 200, 46, 46, 0.2 * Math.PI, 1.2 * Math.PI, 40).concat([[860, 200]]), 210, { ang: 45, a: [0.0, 0.7] }), L(capsule(860, 200, 860, 255, 8), 80, null), L(ellipse(860, 258, 30, 8), 90, null), L(arc(860, 200, 120, 120, -1.6, -0.4, 30), null, null, { lines: [lines([arc(845, 185, 80, 80, -2.6, -2.0, 30), arc(845, 185, 115, 115, -2.55, -2.05, 30), arc(845, 185, 150, 150, -2.5, -2.1, 30)], 1.1, 'rgba(30,28,26,0.45)', true)] })] });
    P.push(banner(bez([120, 940, 260, 900, 400, 960, 560, 930, 700, 900, 820, 950, 960, 900]), 'perception · keypoints · robotics', 0.55));
    return { pieces: P, seed: 83, intro: 'bloom', outro: 'scatter' };
  }

  function makeSparkles(seed, n = 70) {
    const r = rng(seed), S = [];
    for (let i = 0; i < n; i++) {
      const ang = r() * TAU, rad = 300 + r() * 260;
      const x = 500 + Math.cos(ang) * rad, y = 500 + Math.sin(ang) * rad * 0.95;
      const k = r(); let layers;
      if (k < 0.38) { const w = 9 + r() * 18; layers = r() < 0.45 ? crystal(x, y, w, w * 2.4) : [L(diamond(x, y, w, w * 2.3), 150, { ang: 90, a: [0.05, 0.75] })]; }
      else if (k < 0.66) layers = [L(circle(x, y, 2.5 + r() * 4.5, 16), 80 + r() * 90, null)];
      else if (k < 0.86) layers = [L(circle(x, y, 7 + r() * 13), 228, { rad: [0.3, 0.28], r: 1, a: [0, 0.85] })];
      else layers = [L(drop(x, y, 4 + r() * 5, 14 + r() * 8), 110, { ang: 90, a: [0.15, 0.7] })];
      S.push({ layers, th: r(), d: 0.4 + r() * 0.6, sparkle: true });
    }
    return S;
  }

  // ---------- baking ----------
  let bakeK = 0, DPR = 1;
  function prepare(piece, r) {
    const all = [];
    for (const l of piece.layers) {
      l.path = toPath(l.polys);
      l.bbox = bboxOf(l.polys);
      if (l.clipTo) l.clipPath = toPath([l.clipTo]);
      if (l.cut) l.cutPath = toPath(l.cut);
      all.push(...l.polys);
      if (l.lines) for (const ln of l.lines) { ln.path = toPath(ln.pls, false); if (ln.noclip) all.push(...ln.pls); }
      if (l.text) { const z = l.text.size; all.push(l.text.line.map(([x, y]) => [x, y - z]), l.text.line.map(([x, y]) => [x, y + z])); }
      if (l.dots) for (const d of l.dots) all.push([[d[0] - d[2], d[1] - d[2]], [d[0] + d[2], d[1] + d[2]]]);
    }
    const b = bboxOf(all);
    piece.b = [b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4];
    piece.cx = (b[0] + b[2]) / 2; piece.cy = (b[1] + b[3]) / 2;
    let dx = piece.cx - 500 + (r() - 0.5) * 120, dy = piece.cy - 500 + (r() - 0.5) * 120;
    const len = Math.hypot(dx, dy) || 1;
    piece.dir = [dx / len, dy / len];
    piece.fly = 170 + 300 * piece.d + r() * 90;
    piece.spin = (r() - 0.5) * 1.6;
    piece.ph = r() * TAU; piece.fr = 0.6 + r() * 0.8;
    if (piece.th === undefined) piece.th = -1;
  }

  function inkGradient(g, l) {
    const [x0, y0, x1, y1] = l.bbox, w = x1 - x0, h = y1 - y0, ink = l.ink;
    let grad;
    if (ink.rad) {
      const cx = x0 + w * ink.rad[0], cy = y0 + h * ink.rad[1];
      grad = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * ink.r);
    } else {
      const a = (ink.ang * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a);
      const ext = (Math.abs(ux) * w + Math.abs(uy) * h) / 2, mx = x0 + w / 2, my = y0 + h / 2;
      grad = g.createLinearGradient(mx - ux * ext, my - uy * ext, mx + ux * ext, my + uy * ext);
    }
    grad.addColorStop(0, `rgba(0,0,0,${ink.a[0]})`);
    grad.addColorStop(1, `rgba(0,0,0,${ink.a[1]})`);
    return grad;
  }

  const SCR = {};
  function scratch(cw, ch) {
    if (!SCR.tmp) {
      SCR.tmp = document.createElement('canvas'); SCR.t = SCR.tmp.getContext('2d', { willReadFrequently: true });
      SCR.lay = document.createElement('canvas'); SCR.lg = SCR.lay.getContext('2d');
    }
    for (const c of [SCR.tmp, SCR.lay]) { if (c.width < cw || c.height < ch) { c.width = Math.max(c.width, cw); c.height = Math.max(c.height, ch); } }
    for (const g of [SCR.t, SCR.lg]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); }
    return { tmp: SCR.tmp, t: SCR.t, lay: SCR.lay, lg: SCR.lg };
  }
  function bake(piece, k) {
    const s = k * DPR, [bx0, by0, bx1, by1] = piece.b;
    const cw = Math.max(1, Math.ceil((bx1 - bx0) * s)), ch = Math.max(1, Math.ceil((by1 - by0) * s));
    const out = document.createElement('canvas'); out.width = cw; out.height = ch;
    const g = out.getContext('2d');
    const { tmp, t, lay, lg } = scratch(cw, ch);
    const T = [s, 0, 0, s, -bx0 * s, -by0 * s];
    const gs = Math.max(1, Math.round(DPR * 1.1));
    const ox = (Math.random() * NS) | 0, oy = (Math.random() * NS) | 0;
    for (const l of piece.layers) {
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, cw, ch); lg.setTransform(...T);
      lg.save();
      if (l.clipPath) lg.clip(l.clipPath);
      if (l.tone !== null && l.tone !== undefined) { const v = Math.round(l.tone); lg.fillStyle = `rgb(${v},${v - 2},${v - 6})`; lg.fill(l.path); }
      if (l.ink) {
        t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, cw, ch); t.setTransform(...T);
        t.fillStyle = inkGradient(t, l); t.fill(l.path);
        t.setTransform(1, 0, 0, 1, 0, 0);
        const img = t.getImageData(0, 0, cw, ch), d = img.data;
        const light = l.inkLight;
        for (let y = 0; y < ch; y++) {
          const row = (((y / gs) | 0) + oy) % NS * NS;
          for (let x = 0; x < cw; x++) {
            const i = (y * cw + x) * 4, a = d[i + 3];
            if (!a) continue;
            const av = a / 255, n = NOISE[row + ((((x / gs) | 0) + ox) % NS)];
            const v = 0.28 * (n < av ? 1 : 0) + 0.72 * Math.min(1, Math.max(0, av + (n - 0.5) * 0.55 * Math.min(1, av * 3)));
            d[i] = light ? 250 : 30; d[i + 1] = light ? 248 : 28; d[i + 2] = light ? 242 : 26;
            d[i + 3] = Math.min(255, v * 255);
          }
        }
        t.putImageData(img, 0, 0);
        lg.setTransform(1, 0, 0, 1, 0, 0); lg.drawImage(tmp, 0, 0, cw, ch, 0, 0, cw, ch); lg.setTransform(...T);
      }
      if (l.dots) for (const [x, y, r, c] of l.dots) { lg.fillStyle = c; lg.beginPath(); lg.arc(x, y, r, 0, TAU); lg.fill(); }
      if (l.lines) for (const ln of l.lines) {
        lg.save(); if (!ln.noclip) lg.clip(l.path);
        lg.strokeStyle = ln.c; lg.lineWidth = ln.w / k; lg.lineCap = 'round'; lg.lineJoin = 'round';
        lg.stroke(ln.path); lg.restore();
      }
      if (l.text) textOnPath(lg, l.text);
      lg.restore();
      if (l.cutPath) { lg.globalCompositeOperation = 'destination-out'; lg.fill(l.cutPath); lg.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = l.op ?? 1; g.drawImage(lay, 0, 0, cw, ch, 0, 0, cw, ch); g.globalAlpha = 1;
    }
    piece.sprite = out;
  }

  // ---------- setup ----------
  const comps = [compAbout(), compLearning(), compResearch(), compCoords(), compMachines(), compCode(), compMisc()];
  comps.forEach((c, i) => {
    const r = rng(c.seed);
    const P0 = innerWidth >= 1000 ? DESKP : PHONEP || DESKP;
    c.sparkles = makeSparkles(c.seed * 7 + 1, c.fewSparks ? 0 : P0.spark);
    for (const p of c.pieces) { prepare(p, r); p.ox = c.ox || 0; }
    if (P0.keep < 1) {   // fewer objects: keep the largest pieces (and ribbons / aura)
      const area = p => (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]);
      const rest = c.pieces.filter(p => p.d > 0.05 && !p.rib).sort((x, y) => area(y) - area(x));
      const keepSet = new Set(rest.slice(0, Math.ceil(rest.length * P0.keep)));
      c.pieces = c.pieces.filter(p => p.d <= 0.05 || p.rib || keepSet.has(p));
    }
    if (P0.tubes) c.pieces = c.pieces.filter(p => !p.rib);   // keyword ribbons are replaced by the timeline tubes
    // order in which pieces leave / arrive during a transition: top of the artwork first
    const main = c.pieces.filter(p => p.d > 0.05 && !p.rib).sort((x, y) => x.cy - y.cy);
    c.pieces.forEach(p => (p.ord = 0.5)); main.forEach((p, j) => (p.ord = j / Math.max(1, main.length - 1)));
    for (const p of c.sparkles) { prepare(p, r); p.ox = c.ox || 0; p.ord = r(); }
    c.baked = false;
    c.index = i;
  });

  let W = 0, H = 0, layout = { cx: 0, cy: 0, k: 1, wide: true };
  let bakeQueue = [];
  function computeLayout() {
    W = innerWidth; H = innerHeight; DPR = Math.min(1.5, devicePixelRatio || 1);   // 1.5: grain looks the same, ~45 % less canvas memory (Safari)
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    const wide = W >= 1000;
    const AC = window.ART_CONFIG || {};
    const S = wide ? Math.min(H * (AC.hScale || 1.12), W * (AC.wScale || 0.64)) : Math.min(W * 1.15, H * 0.85);
    layout = { cx: wide ? W * (AC.cx || 0.64) : W * 0.5, cy: H * 0.53, k: S / 1000, wide };
    if (wide && DESKP.cx) layout = { cx: W * DESKP.cx, cy: H * 0.53, k: Math.min(H * DESKP.hs, W * DESKP.ws) / 1000, wide, sx: DESKP.sx || 1, sy: DESKP.sy || 1 };
    if (wide && DESKP.ctr) {
      const wing = (W - 640) / 2;
      if (DESKP.wings) layout = { cx: W / 2, cy: H * 0.53, k: clamp(Math.min(H * 0.8, wing * 2.3) / 1000, 0.4, 0.95), wide, wing, wings: true };
      else layout = { cx: W - wing * 0.5, cxL: wing * 0.5, cxR: W - wing * 0.5, cy: H * 0.53, k: clamp(Math.min(H * 0.8, wing * 2.1) / 1000, 0.4, 0.95), wide, wing, sx: 0.62, sy: 1.3, alt: !!DESKP.alt, ctr: true };
      layout.ctr = true;
    }
    if (!wide && (MOB === 3 || MOB === 6)) layout = { cx: W * 0.96, cy: H * 0.5, k: (H * 0.8) / 1000, wide };
    if (!wide && MOB === 7) layout = { cx: W * 0.9, cy: H * 0.5, k: (H * 0.72) / 1000, wide };
    document.documentElement.classList.toggle('art-narrow', !wide);
    if (Math.abs(layout.k - bakeK) / (bakeK || 1) > 0.12) {
      bakeK = layout.k * 1.1;
      comps.forEach(c => (c.baked = false));
      bakeQueue = comps.slice();
    }
  }
  function bakeComp(c) {
    for (const p of c.pieces) bake(p, bakeK);
    for (const p of c.sparkles) bake(p, bakeK);
    c.baked = true;
  }
  function pumpBakes(ci) {
    // keep sprites only for the current composition and its neighbours (bounded canvas memory)
    comps.forEach((c, i) => {
      if (!layout.wide && BANDS.length) return;
      if (Math.abs(i - ci) > 1 && c.baked) { for (const p of c.pieces) p.sprite = null; for (const p of c.sparkles) p.sprite = null; c.baked = false; }
    });
    const cur = comps[ci];
    if (cur && !cur.baked) bakeComp(cur);
    const next = [comps[ci + 1], comps[ci - 1]].find(c => c && !c.baked);
    if (next && !pumpBakes.busy) { pumpBakes.busy = true; (window.requestIdleCallback || setTimeout)(() => { if (!next.baked) bakeComp(next); pumpBakes.busy = false; }); }
  }


  // ---------- phone art bands (variants 2 and 5) ----------
  const BANDS = [];
  if (MOB === 2 || MOB === 5) {
    const zones = [...document.querySelectorAll('[data-comp]')];
    const add = (before, ci) => { if (!before) return; const b = document.createElement('div'); b.className = 'artband'; b.dataset.band = ci; before.parentNode.insertBefore(b, before); BANDS.push(b); };
    zones.forEach((el, i) => {
      const pubs = el.querySelectorAll('.pub');
      if (i === 1) add(pubs[2], 1);
      if (i >= 2 && i <= 4) add(pubs[0], i);
      if (i === 5) add(el.querySelector('.dataset') && el.querySelector('h3.tag'), 4);
    });
  }
  function drawBands(time) {
    if (layout.wide || !BANDS.length) return;
    const keep = layout;
    for (const el of BANDS) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -250 || r.top > H + 250) continue;
      const c = comps[+el.dataset.band];
      if (!c.baked) bakeComp(c);
      const mid = r.top + r.height / 2, off = clamp(Math.abs(mid - H * 0.5) / (H * 0.6));
      layout = { cx: W / 2, cy: mid, k: Math.min(W * 0.95, r.height * 1.5) / 1000, wide: false };
      const s = { scatter: 1.1 * ease(off), collapse: 0, alpha: 1 - 0.5 * ease(off), drift: 0, dy: 0 };
      for (const p of c.pieces) if (p.d > 0.05 && !p.rib) drawPiece(ctx, p, s, time, false);
      c.sparkles.forEach(p => drawPiece(ctx, p, s, time, true));
    }
    layout = keep;
  }

  // ---------- scroll choreography ----------
  let sections = [];
  function measure() {
    sections = [...document.querySelectorAll('[data-comp]')].map(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollY, bottom: r.bottom + scrollY, banner: el.querySelector('canvas.orn.banner') };
    });
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => x * x * (3 - 2 * x);
  const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));

  const t0 = performance.now();
  // Transitions: the outgoing composition drifts up (and scatters / collapses) while the next one
  // rises from below and assembles; both stay visible for most of the window.
  function states() {
    const focus = scrollY + H * 0.5, n = comps.length;
    const hgt = j => sections[j] ? sections[j].bottom - sections[j].top : H;
    const GR = !!CALM().grad;
    const Tb = j => Math.min(H * (GR ? 1.15 : 0.8), 0.5 * Math.min(hgt(j), hgt(j + 1)));
    const st = [];
    const loadP = reduceMotion ? 1 : ease(clamp((performance.now() - t0 - 150) / 1700));
    for (let i = 0; i < n; i++) {
      const sec = sections[i] || { top: 0, bottom: 1 };
      const inP = i === 0 ? loadP : clamp((focus - (sections[i - 1].bottom - Tb(i - 1))) / (2 * Tb(i - 1)));
      const outP = i === n - 1 ? 0 : clamp((focus - (sec.bottom - Tb(i))) / (2 * Tb(i)));
      const c = comps[i];
      let scatter = 0, collapse = 0;
      let ein = 1 - ease(inP);
      const eout = ease(outP);
      let strip = null;
      if (sec.banner) {
        const br = sec.banner.getBoundingClientRect();
        // fan-out runs while the banner travels from 75 % to 20 % of the screen height
        const fan = layout.wide ? smooth(H * 0.75, H * 0.2, br.top) : narrowFan ? smooth(H * 0.5, H * 0.04, br.top) : 0;   // phones: the bunting stays intact until the banner is near the top
        const vis = smooth(H + 40, H - 80, br.top) * (layout.wide || narrowFan ? 1 : 1 - smooth(60, -br.height, br.top));
        strip = { fan: i === 1 && layout.wide ? Math.max(fan, smooth(H * 0.16, H * 0.58, scrollY)) : fan, vis, br };
        ein = 0;
      }
      const CP = CALM();
      if (c.intro === 'converge') scatter += 0.75 * ein; else if (c.intro === 'bloom') collapse += 0.85 * ein;
      if (c.outro === 'scatter') scatter += 0.9 * eout; else if (c.outro === 'collapse') collapse += 0.8 * eout;
      scatter *= CP.mot; collapse *= CP.mot;
      const travel = H * (CP.fade ? 0.12 : 0.62 * Math.max(0.35, CP.mot));
      const dy = (i === 0 || strip ? 0 : ein * travel) - eout * travel;
      const dip = (layout.wide ? 0.6 : 0) * Math.sin(Math.PI * outP) * (comps[i + 1] && sections[i + 1] && sections[i + 1].banner ? 1 : 0);
      let alpha = (i === 0 ? smooth(0, 0.6, inP) : smooth(0.0, 0.35, inP)) * (1 - smooth(0.65, 1, outP)) * (1 - dip);
      if (strip) alpha = (layout.wide || narrowFan ? Math.max(strip.vis, smooth(0, 0.35, inP)) : strip.vis) * (1 - smooth(0.65, 1, outP));
      if (!layout.wide && !strip && !narrowFan) alpha = 0;
      if (!layout.wide && MOB === 1) alpha *= strip ? 1 - 0.5 * strip.fan : 0.5;   // faint behind the cards once fanned out
      const span = Math.max(1, sec.bottom - sec.top);
      const drift = clamp((focus - sec.top) / span, -0.5, 1.5) - 0.5;
      if (CP.grad && (layout.wide || narrowFan)) {
        // gradual: the artwork loosens slowly while its zone scrolls by, then the change speeds up at the end;
        // pieces leave and arrive one after another (see xformArt), so there is no single swap moment
        const gz = clamp((focus - sec.top) / span);
        const sIn = strip ? 0 : i === 0 ? 1 - loadP : 1 - clamp((inP - 0.34) / 0.5);   // the next artwork starts once the old one is thinning out
        const sOut = i === n - 1 ? 0 : Math.min(1, 0.3 * Math.pow(gz, 2.2) + 0.7 * Math.pow(clamp(outP / 0.56), 1.5));
        let al = strip ? Math.max(strip.vis, smooth(0, 0.35, inP)) : 1;
        if (sIn >= 1 || sOut >= 1) al = 0;
        st.push({ grad: true, sIn, sOut, intro: c.intro, outro: c.outro, travel, mot: CP.mot, gz,
          scatter: CP.mot * (0.75 * ease(sIn) + 0.9 * sOut * sOut), collapse: 0, alpha: al * CP.alpha, drift: drift * CP.mot, dy: 0, strip, active: inP > 0.5 && outP < 0.5 });
        continue;
      }
      st.push({ scatter, collapse: Math.min(collapse, 1), alpha: alpha * CP.alpha, drift: drift * CP.mot, dy, strip, active: inP > 0.5 && outP < 0.5 });
    }
    // while a section's strip waits beside its banner, the previous artwork steps back
    st.forEach((s, i) => { if (s.strip && i > 0) st[i - 1].alpha *= s.grad ? 1 - (layout.wide ? smooth(H + 40, H * 0.45, s.strip.br.top) : smooth(H * 1.1, H * 0.25, s.strip.br.top)) : 1 - 0.95 * s.strip.vis * (layout.wide ? 1 - s.strip.fan : 1); });
    return st;
  }

  const fg = document.getElementById('art-fg');
  const fctx = fg ? fg.getContext('2d') : null;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  addEventListener('pointermove', e => { tmx = (e.clientX / W) * 2 - 1; tmy = (e.clientY / H) * 2 - 1; }, { passive: true });

  function drawPiece(g, p, s, time, isSpark) {
    if (p.rib && !layout.wide) return;   // no keyword ribbons on phones: they get cut off in the narrow margin
    const X = xform(p, s, time, isSpark);
    if (!X || !p.sprite) return;
    if (window.__dbg) window.__dbg.push([p.uid || (p.uid = ++drawPiece.n || (drawPiece.n = 1)), X.a, X.x, X.y, isSpark ? 1 : 0]);
    const [bx0, by0, bx1, by1] = p.b;
    g.globalAlpha = X.a;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.translate(X.x, X.y);
    g.rotate(X.rot);
    g.scale(X.sc * layout.k, X.sc * layout.k);
    g.drawImage(p.sprite, bx0 - p.cx, by0 - p.cy, bx1 - bx0, by1 - by0);
  }
  // local composition point -> screen point, following a piece's current transform
  function toScreen(p, X, lx, ly) {
    const k = layout.k * X.sc, c = Math.cos(X.rot), s = Math.sin(X.rot), dx = (lx - p.cx) * k, dy = (ly - p.cy) * k;
    return [X.x + c * dx - s * dy, X.y + s * dx + c * dy];
  }
  // projection arrows from the About grid (docart.js anchors) onto the face profile
  const FACE = [[346, 318], [338, 384], [298, 450], [322, 486], [330, 548]];
  function drawProjections(s, time) {
    const D = window.__docart, head = comps[0].pieces.find(p => p.id === 'head');
    if (!D || !D.anchors || !head || !layout.wide) return;
    const X = xform(head, s, time, false); if (!X) return;
    const a = X.a * (1 - clamp(s.scatter * 1.6)); if (a < 0.02) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(30,28,26,0.5)'; ctx.fillStyle = 'rgba(30,28,26,0.75)'; ctx.lineWidth = 1;
    D.anchors.forEach(([ax, ay], i) => {
      const sx = ax - scrollX, sy = ay - scrollY, [fx, fy] = toScreen(head, X, ...FACE[i % FACE.length]);
      const ang = Math.atan2(fy - sy, fx - sx), ex = fx - Math.cos(ang) * 6, ey = fy - Math.sin(ang) * 6;
      ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 9 * Math.cos(ang - 0.4), fy - 9 * Math.sin(ang - 0.4)); ctx.lineTo(fx - 9 * Math.cos(ang + 0.4), fy - 9 * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  // centred layout: the pieces of an artwork are regrouped into two columns, one in each page margin.
  // Pieces that overlap stay together; the groups are stacked top to bottom, and wide ones tuck behind the content.
  function layoutWings(c) {
    const key = [W, H].join(); if (c.wingKey === key) return; c.wingKey = key;
    const k = layout.k, wing = layout.wing, main = c.pieces.filter(p => p.d > 0.05 && !p.rib);
    const par = main.map((_, i) => i), find = i => (par[i] === i ? i : (par[i] = find(par[i])));
    const ar = p => (p.b[2] - p.b[0]) * (p.b[3] - p.b[1]);
    for (let i = 0; i < main.length; i++) for (let j = i + 1; j < main.length; j++) {
      const A = main[i].b, B = main[j].b, ix = Math.min(A[2], B[2]) - Math.max(A[0], B[0]), iy = Math.min(A[3], B[3]) - Math.max(A[1], B[1]);
      if (ix <= 0 || iy <= 0) continue;
      const [sm, lg] = ar(main[i]) < ar(main[j]) ? [main[i], main[j]] : [main[j], main[i]], ov = (ix * iy) / ar(sm), ratio = ar(sm) / ar(lg);
      // similar-sized pieces that overlap belong together; a small piece only when it sits in the middle of a large one
      const mid = Math.abs(sm.cx - lg.cx) < (lg.b[2] - lg.b[0]) * 0.22 && Math.abs(sm.cy - lg.cy) < (lg.b[3] - lg.b[1]) * 0.22;
      if ((ratio > 0.3 && ov > 0.3) || (ov > 0.6 && mid)) par[find(i)] = find(j);
    }
    const groups = {}; main.forEach((p, i) => (groups[find(i)] = groups[find(i)] || []).push(p));
    const cl = Object.values(groups).map(ps => {
      const b = [Math.min(...ps.map(p => p.b[0])), Math.min(...ps.map(p => p.b[1])), Math.max(...ps.map(p => p.b[2])), Math.max(...ps.map(p => p.b[3]))];
      return { ps, w: b[2] - b[0], h: b[3] - b[1], cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2 };
    }).sort((x, y) => y.w * y.h - x.w * x.h);
    const first = c.index % 2 ? -1 : 1, hs = { '-1': 0, 1: 0 };
    // the largest group takes one margin, the others fill the opposite one first
    cl.forEach((g, j) => { g.side = j === 0 ? first : hs[-1] <= hs[1] ? -1 : 1; hs[g.side] += g.h; });
    if (cl[0]) cl[0].f = Math.max(0.7, Math.min(1, (wing * 1.55) / (cl[0].w * k)));
    const ribSide = -first, A = (H * 0.8) / k;
    for (const side of [-1, 1]) {
      const col = cl.filter(g => g.side === side).sort((x, y) => x.cy - y.cy), n = col.length; if (!n) continue;
      const raw = col.reduce((s, g) => s + g.h * (g.f || 1), 0), grow = Math.max(1, Math.min(1.6, (0.72 * A) / raw));
      col.forEach(g => { if (!g.f) g.f = Math.min(grow, Math.max(1, (wing - 30) / (g.w * k))); g.h *= g.f; g.w *= g.f; });
      const sum = col.reduce((s, g) => s + g.h, 0), pad = side === ribSide && c.pieces.some(p => p.rib) ? 34 : 0;
      let y, step;
      if (sum <= A) { const gap = Math.min(110, (A - sum) / Math.max(1, n)); y = -(sum + gap * (n - 1)) / 2; step = g => g.h + gap; }
      else { const f = (A - col[n - 1].h) / Math.max(1, sum - col[n - 1].h); y = -A / 2; step = g => g.h * f; }
      col.forEach((g, j) => {
        const wpx = g.w * k, inner = wing - 24 - pad;
        const px = wpx <= inner ? (side < 0 ? pad + 12 + inner / 2 : W - pad - 12 - inner / 2) + (j % 2 ? 1 : -1) * (inner - wpx) * 0.3
          : side < 0 ? pad + 12 + wpx / 2 : W - pad - 12 - wpx / 2;
        const ty = y + g.h / 2; y += step(g);
        for (const p of g.ps) { p.wx = (px - W / 2) / k + (p.cx - g.cx) * g.f; p.wy = ty + (p.cy - g.cy) * g.f; p.wsc = g.f; }
      });
    }
    for (const p of c.pieces) if (p.rib) { p.wx = ((ribSide < 0 ? 30 : W - 30) - W / 2) / k; p.wy = 0; p.wrot = ribSide < 0 ? -Math.PI / 2 : Math.PI / 2; p.wsc = 0.85; }
    for (const p of c.sparkles) { const side = p.cx < 500 ? -1 : 1; p.wx = ((side < 0 ? wing / 2 : W - wing / 2) - W / 2) / k + (p.cx - 500 - side * 250) * 0.5; p.wy = (p.cy - 500) * 1.2; }
    c.slotKey = null;
  }
  function stripSlots(c, br) {
    const wide = layout.wide, items = c.pieces.filter(p => p.d > 0.05 && !p.rib);
    const key = [Math.round(br.left), Math.round(br.width), W].join();
    if (c.slotKey === key) return;
    c.slotKey = key;
    const x0 = wide ? br.right - 6 : 14, x1 = W - (wide ? 30 : 14), gap = wide ? 10 : 6;
    const order = items.slice().sort((a, b) => (layout.wings ? a.wx - b.wx : a.cx - b.cx));
    const asp = order.map(p => clamp((p.b[2] - p.b[0]) / Math.max(1, p.b[3] - p.b[1]), 0.45, 2.4));
    // a loose cluster in two rows: sizes vary, pieces tilt a little and overlap their neighbours
    const r = rng(c.seed * 3 + 5), szs = order.map(() => 0.7 + 0.6 * r());
    let hs = wide ? 66 : 44;
    const rowW = q => order.reduce((acc, p, j) => acc + (j % 2 === q ? asp[j] * szs[j] * hs * 0.82 : 0), 0);
    const need = Math.max(rowW(0), rowW(1) + hs * 0.5);
    hs *= Math.min(wide ? 1.7 : 1.15, ((x1 - x0) * (wide ? 0.85 : 1)) / need);   // spread over most of the free width
    const xs = [x0, x0 + hs * 0.5];
    if (wide) {
      // around the banner: from behind its left tail, arching over it, then growing past its right end and down
      const bw0 = br.width, bh0 = br.height;
      const path = layout.ctr
        // centred: bunting across the page, from the left margin over the banner into the right margin
        ? bez([-290, bh0 * 1.15, -210, -bh0 * 0.7, bw0 * 0.12, -bh0 * 1.3, bw0 * 0.5, -bh0 * 1.3, bw0 * 0.88, -bh0 * 1.3, bw0 + 210, -bh0 * 0.7, bw0 + 290, bh0 * 1.15], 30)
        : bez([30, bh0 * 0.0, bw0 * 0.3, -bh0 * 0.5, bw0 * 0.8, -bh0 * 0.55, bw0 + 40, -bh0 * 0.25, bw0 + 170, bh0 * 0.25, bw0 + 300, bh0 * 0.95, bw0 + 470, bh0 * 0.55], 30) || bez([30, bh0 * 0.1, bw0 * 0.3, -bh0 * 1.0, bw0 * 0.8, -bh0 * 1.15, bw0 + 40, -bh0 * 0.5, bw0 + 170, bh0 * 0.2, bw0 + 300, bh0 * 0.9, bw0 + 460, bh0 * 0.5], 30);
      const cum = [0]; for (let q = 1; q < path.length; q++) cum.push(cum[q - 1] + Math.hypot(path[q][0] - path[q - 1][0], path[q][1] - path[q - 1][1]));
      const at = t => { const d = t * cum[cum.length - 1]; let q = 1; while (q < cum.length - 1 && cum[q] < d) q++; const f = (d - cum[q - 1]) / ((cum[q] - cum[q - 1]) || 1); return [path[q - 1][0] + (path[q][0] - path[q - 1][0]) * f, path[q - 1][1] + (path[q][1] - path[q - 1][1]) * f, Math.atan2(path[q][1] - path[q - 1][1], path[q][0] - path[q - 1][0])]; };
      c.slotPath = path;
      const n = order.length;
      order.forEach((p, j) => {
        const t = (j + 0.5) / n, [px, py, ang] = at(t), ce = Math.abs(2 * t - 1), h = (layout.ctr ? 56 + 64 * Math.pow(ce, 1.2) : 40 + 104 * Math.pow(t, 1.5)) * szs[j];
        const w = asp[j] * h, bw = p.b[2] - p.b[0], bh = p.b[3] - p.b[1], side = (j % 2 ? 1 : -1) * (0.12 + 0.2 * r()) * h;
        p.slot = { rel: true, ax: px, ay: py, rx: px - Math.sin(ang) * side, ry: py + Math.cos(ang) * side, rot: (r() - 0.5) * 0.5, sc: Math.min(w / bw, h / bh) / layout.k, j: layout.ctr ? ce : t, h };
      });
      return;
    }
    {
      // phone: bunting from the left screen edge, arching over the banner, down to the right edge; larger towards the ends
      const bw0 = br.width, bh0 = br.height, xl = 8 - br.left, xrr = W - 8 - br.left, xm = (xl + xrr) / 2;
      const path = bez([xl + 6, bh0 * 0.55, xl + 10, -bh0 * 0.9, xm - 60, -bh0 * 1.25, xm, -bh0 * 1.25, xm + 60, -bh0 * 1.25, xrr - 10, -bh0 * 0.9, xrr - 6, bh0 * 0.55], 30);
      const cum = [0]; for (let q = 1; q < path.length; q++) cum.push(cum[q - 1] + Math.hypot(path[q][0] - path[q - 1][0], path[q][1] - path[q - 1][1]));
      const at = t => { const d = t * cum[cum.length - 1]; let q = 1; while (q < cum.length - 1 && cum[q] < d) q++; const f = (d - cum[q - 1]) / ((cum[q] - cum[q - 1]) || 1); return [path[q - 1][0] + (path[q][0] - path[q - 1][0]) * f, path[q - 1][1] + (path[q][1] - path[q - 1][1]) * f, Math.atan2(path[q][1] - path[q - 1][1], path[q][0] - path[q - 1][0])]; };
      c.slotPath = path;
      const n = order.length, per = cum[cum.length - 1] / n;
      order.forEach((p, j) => {
        const t = (j + 0.5) / n, [px, py, ang] = at(t), ce = Math.abs(2 * t - 1), h = Math.min(per * 1.5, 34 + 30 * ce) * szs[j];
        const w = asp[j] * h, bw = p.b[2] - p.b[0], bh = p.b[3] - p.b[1], side = (j % 2 ? 1 : -1) * (0.1 + 0.15 * r()) * h;
        p.slot = { rel: true, ax: px, ay: py, rx: px - Math.sin(ang) * side, ry: py + Math.cos(ang) * side, rot: (r() - 0.5) * 0.5, sc: Math.min(w / bw, h / bh) / layout.k, j: ce, h };
      });
      return;
    }
    order.forEach((p, j) => {
      const q = j % 2, h = hs * szs[j], w = asp[j] * h, bw = p.b[2] - p.b[0], bh = p.b[3] - p.b[1];
      const yoff = (q ? 0.42 : -0.42) * hs + (r() - 0.5) * 0.25 * hs;
      p.slot = { x: xs[q] + w / 2, yoff, rot: (r() - 0.5) * 0.5, sc: Math.min(w / bw, h / bh) / layout.k, j: j / Math.max(1, order.length - 1), h: hs * 1.9 };
      xs[q] += w * 0.82;
    });
  }
  function xform(p, s, time, isSpark) {
    const X = xformArt(p, s, time, isSpark);
    if (!s.strip) return X;
    const { fan, br } = s.strip;
    if (isSpark || !p.slot || p.d <= 0.05 || p.rib) { if (X) X.a *= ease(fan); return X && X.a > 0.004 ? X : null; }
    // staggered: the rightmost pieces leave the strip first
    const e = ease(clamp((fan - 0.35 * (1 - p.slot.j)) / 0.65));
    const sy = p.slot.rel ? br.top + p.slot.ry : br.top - p.slot.h * 0.5 - 4 + p.slot.yoff;
    const S = { x: p.slot.rel ? br.left + p.slot.rx : p.slot.x, y: sy, rot: p.slot.rot, sc: p.slot.sc, a: s.alpha };
    if (!X) return e < 0.999 && s.alpha * (1 - e) > 0.004 ? { ...S, a: s.alpha * (1 - e) } : null;
    return { x: S.x + (X.x - S.x) * e, y: S.y + (X.y - S.y) * e, rot: S.rot + (X.rot - S.rot) * e, sc: S.sc + (X.sc - S.sc) * e, a: s.alpha * (1 - e) + X.a * e };
  }
  function xformArt(p, s, time, isSpark) {
    let { cx, cy, k } = layout, rot0 = 0;
    let x = (p.cx - 500) * (layout.sx || 1) + (layout.wide ? p.ox : 0), y = (p.cy - 500) * (layout.sy || 1);
    if (layout.wings && p.wx !== undefined) { x = p.wx; y = p.wy; rot0 = p.wrot || 0; }
    else if (layout.ctr && !layout.wings) {
      const side = layout.alt && s.ci % 2 ? -1 : 1; cx = side < 0 ? layout.cxL : layout.cxR;
      if (p.rib) { x = ((side < 0 ? W - 30 : 30) - cx) / k; y = 0; rot0 = side < 0 ? Math.PI / 2 : -Math.PI / 2; }   // keywords run down the opposite margin
    }
    let sc0 = s.scatter, co = s.collapse, gdy = 0, ga = 1, gsc = 1;
    if (s.grad) {
      const SG = 0.9, ord = isSpark ? p.ord : p.ord;
      const ii = clamp(s.sIn * (1 + SG) - SG * (1 - ord)), oi = clamp(s.sOut * (1 + SG) - SG * ord);
      const ei = ease(ii), eo = oi * oi;
      if (!isSpark) {
        sc0 = s.mot * ((s.intro === 'converge' ? 0.75 * ei : 0) + (s.outro === 'scatter' ? 0.9 * eo : 0.4 * eo));
        co = s.mot * (s.intro === 'bloom' ? 0.85 * ei : 0);
      }
      gdy = H * 0.42 * ei - H * 0.8 * eo - (s.gz - 0.5) * H * 0.1;
      ga = (1 - smooth(0.3, 0.9, ii)) * (1 - smooth(0.04, 0.5, oi));
      gsc = 1 - 0.34 * eo;
    }
    const fly = isSpark ? 120 + 260 * p.d : p.fly;
    x += p.dir[0] * fly * sc0; y += p.dir[1] * fly * sc0;
    const pull = 1 - 0.82 * co;
    x *= pull; y *= pull;
    let rot = rot0 + p.spin * sc0 + p.spin * 2.2 * co;
    const sc = gsc * (1 + 0.12 * sc0 * p.d) * (1 - 0.55 * co) * (layout.wings && p.wsc ? p.wsc : 1);
    y -= p.d * s.drift * 70;
    if (!reduceMotion) {
      const tt = time * 0.00035 * p.fr + p.ph;
      const wb = CALM().wob;
      x += Math.sin(tt) * 5 * p.d * wb; y += Math.cos(tt * 0.8) * 6 * p.d * wb;
      rot += Math.sin(tt * 0.6) * 0.012 * p.d * wb;
      x += mx * 22 * p.d * wb; y += my * 14 * p.d * wb;
    }
    let a = s.alpha * ga;
    if (isSpark) {
      const level = 0.32 + 0.75 * sc0 - 0.25 * co;
      a *= smooth(p.th, p.th + 0.12, level);
      if (!reduceMotion) a *= 0.75 + 0.25 * Math.sin(time * 0.0012 * p.fr + p.ph);
    }
    if (a <= 0.004) return null;
    return { x: cx + x * k, y: cy + s.dy + gdy + y * k, rot, sc, a };
  }

  function frame(time) {
    mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
    const st = states();
    const cur = st.findIndex(s => s.active);
    pumpBakes(cur < 0 ? 0 : cur);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (fctx) { fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fg.width, fg.height); }
    st.forEach((s, i) => {
      const c = comps[i];
      s.ci = i;
      if (s.alpha <= 0.003) return;
      if (!c.baked) bakeComp(c);
      if (layout.wings) layoutWings(c);
      if (s.strip) stripSlots(c, s.strip.br);
      if (s.strip && c.slotPath && s.strip.fan < 0.6) {
        // a string from the banner's tail through the waiting pieces, like bunting
        const br = s.strip.br, sa = s.alpha * (1 - ease(s.strip.fan / 0.6));
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = sa;
        ctx.strokeStyle = 'rgba(30,28,26,0.5)'; ctx.lineWidth = 1.1; ctx.beginPath();
        c.slotPath.forEach(([x, y], q) => (q ? ctx.lineTo(br.left + x, br.top + y) : ctx.moveTo(br.left + x, br.top + y)));
        ctx.stroke();
        ctx.fillStyle = 'rgba(30,28,26,0.75)';
        for (const p of c.pieces) if (p.slot && p.slot.rel) { ctx.beginPath(); ctx.arc(br.left + p.slot.ax, br.top + p.slot.ay, 2.6, 0, TAU); ctx.fill(); }
      }
      for (const p of c.pieces) drawPiece(ctx, p, s, time, false);
      // every 4th sparkle floats in front of the page content
      c.sparkles.forEach((p, j) => drawPiece(fctx && j % 4 === 0 ? fctx : ctx, p, s, time, true));
    });
    drawBands(time);
    ctx.globalAlpha = 1; if (fctx) fctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  // ---------- ornaments: dividers, rules and emblems in the page, drawn with the same grain ----------
  function ornament(kind, cv) {
    const P = [];
    if (kind === 'banner') {
      // swallow-tailed heading banner in the style of the keyword ribbons
      const txt = (cv && cv.dataset.text) || '';
      const c = bez([150, 118, 330, 88, 500, 140, 670, 104, 760, 92, 820, 112, 850, 118]);
      const tailL = [[40, 80], [190, 92], [190, 172], [40, 166], [86, 124]];
      const tailR = [[960, 82], [810, 94], [810, 172], [960, 166], [914, 124]];
      P.push({ d: 0, layers: [L(tailL, 44, { ang: 0, a: [0.55, 0.25] }, { lines: [lines([[[60, 100], [180, 104]], [[60, 150], [180, 156]]], 0.7, 'rgba(255,255,255,0.25)')] })] });
      P.push({ d: 0, layers: [L(tailR, 44, { ang: 180, a: [0.55, 0.25] }, { lines: [lines([[[820, 104], [940, 100]], [[820, 156], [940, 150]]], 0.7, 'rgba(255,255,255,0.25)')] })] });
      P.push({ d: 0, layers: [L([[150, 76], [192, 92], [192, 110]], 24, null), L([[850, 78], [808, 94], [808, 112]], 24, null)] });
      P.push({ d: 0, layers: [L(ribbon(c, 96, 96, 0.04), 60, { ang: 90, a: [0.15, 0.7] }, {
        lines: [lines([offsetLine(c, -38), offsetLine(c, 38)], 0.8, 'rgba(255,255,255,0.35)')],
        text: { line: c, str: txt, size: 84, color: 'rgba(246,243,236,0.96)', spacing: 1.5 } })] });
      return { P, fw: 1000, fh: 200 };
    }
    if (kind === 'divider') {
      const cl = []; for (let i = 0; i <= 200; i++) cl.push([i * 5, 30 + 4 * Math.sin((i / 200) * TAU * 1.5)]);
      P.push({ d: 0, layers: [L(ribbon(cl, 0.8, 0.8, 5), 70, { ang: 0, a: [0.6, 0.2] })] });
      P.push({ d: 0, layers: crystal(500, 30, 18, 46) });
      P.push({ d: 0, layers: [L([circle(462, 30, 3.2), circle(538, 30, 3.2), circle(440, 30, 2), circle(560, 30, 2)], 60, null)] });
      P.push({ d: 0, layers: [L(circle(985, 30 + 4 * Math.sin(TAU * 1.5 * 0.985), 7), 230, { rad: [0.3, 0.3], r: 1, a: [0, 0.85] })] });
      return { P, fw: 1000, fh: 60 };
    }
    if (kind === 'rule') {
      P.push({ d: 0, layers: [L(ribbon([[14, 8], [1000, 8]], 2.6, 0.4, 0), null, { ang: 0, a: [0.85, 0.0] })] });
      P.push({ d: 0, layers: [L(diamond(6, 8, 7, 14), 110, { ang: 90, a: [0.1, 0.7] })] });
      return { P, fw: 1000, fh: 16 };
    }
    if (kind === 'eye') { P.push({ d: 0, layers: [L(circle(50, 50, 44), 220, { rad: [0.3, 0.3], r: 1, a: [0, 0.6] }), ...eye(50, 52, 62, 0)] }); }
    if (kind === 'dome') {
      const ribs = []; for (let k = 1; k < 4; k++) ribs.push(arc(50, 72, 40 * k / 4, 40, Math.PI, TAU, 30));
      P.push({ d: 0, layers: [L(arc(50, 72, 40, 40, Math.PI, TAU, 60).concat([[10, 72]]), 222, { ang: 180, a: [0.05, 0.6] }, { lines: [lines(ribs, 0.8, 'rgba(30,28,26,0.35)')] }), L(circle(52, 62, 12), 240, { rad: [0.7, 0.3], r: 1, a: [0, 0.85] }), L(ellipse(50, 74, 46, 6), 70, { ang: 90, a: [0.2, 0.8] })] });
    }
    if (kind === 'hobbies') {
      // one landscape: overlapping ridges; the sun is a camera lens; a boulder with a climbing route; a ball of yarn whose thread
      // runs through the foreground and ends in a wire spiral; a clay vase and two firs
      const wl = 'rgba(255,255,255,0.55)', dk = 'rgba(30,28,26,0.4)';
      const ridge = (pts, tone, a0, a1, ang = 70) => L(pts.concat([[1000, 300], [0, 300]]), tone, { ang, a: [a0, a1] });
      // lens-sun
      const bl = []; for (let q = 0; q < 7; q++) { const t0 = q / 7 * TAU; bl.push([[690 + 58 * Math.cos(t0), 104 + 58 * Math.sin(t0)], [690 + 22 * Math.cos(t0 + 1.2), 104 + 22 * Math.sin(t0 + 1.2)]]); }
      P.push({ d: 0, layers: [L(circle(690, 104, 86), 150, { ang: 45, a: [0.1, 0.6] }), L(circle(690, 104, 73), 236, { ang: 225, a: [0.03, 0.55] }), L(circle(690, 104, 58), 170, { rad: [0.4, 0.4], r: 0.9, a: [0.05, 0.7] }, { lines: [lines(bl, 1, wl)] }), L(circle(690, 104, 21), 70, null), L(ellipse(664, 76, 14, 7, -0.7), 255, null, { op: 0.55 })] });
      // far ridge
      P.push({ d: 0, layers: [ridge([[0, 190], [120, 120], [200, 160], [330, 70], [430, 150], [520, 118], [640, 196], [760, 150], [880, 96], [1000, 170]], 236, 0.02, 0.5)] });
      // main peak with snow and a climbing route
      const holds = [[236, 250], [252, 228], [246, 204], [264, 184], [258, 160], [276, 140], [272, 116], [288, 98]].map(([x, y]) => circle(x, y, 3.4, 10));
      P.push({ d: 0, layers: [ridge([[60, 300], [180, 150], [230, 190], [300, 60], [360, 150], [400, 130], [520, 300]], 214, 0.05, 0.78, 60), L([[300, 60], [278, 104], [294, 96], [304, 116], [318, 98], [330, 106]], 250, null, { op: 0.9 }), L(holds, 50, null), L(ribbon(bez([236, 250, 262, 200, 250, 150, 288, 98]), 0.9, 0.9, 0), 60, null, { op: 0.6 })] });
      // right ridge in front of the lens
      P.push({ d: 0, layers: [ridge([[470, 300], [560, 214], [640, 236], [760, 176], [840, 220], [930, 160], [1000, 200]], 190, 0.08, 0.8, 110, )] });
      // firs
      const fir = (x, y, h) => [L([[x, y - h], [x - h * 0.2, y - h * 0.55], [x - h * 0.1, y - h * 0.55], [x - h * 0.28, y - h * 0.18], [x + h * 0.28, y - h * 0.18], [x + h * 0.1, y - h * 0.55], [x + h * 0.2, y - h * 0.55]], 90, { ang: 0, a: [0.2, 0.6] }), L([[x - 2.5, y - h * 0.18], [x + 2.5, y - h * 0.18], [x + 2.5, y], [x - 2.5, y]], 60, null)];
      P.push({ d: 0, layers: [...fir(884, 232, 70), ...fir(926, 246, 50), ...fir(470, 262, 44)] });
      // boulder with holds
      P.push({ d: 0, layers: [L([[40, 300], [52, 232], [96, 204], [150, 214], [184, 252], [196, 300]], 168, { ang: 40, a: [0.1, 0.8] }, { lines: [lines([[[96, 204], [110, 250], [100, 300]], [[150, 214], [140, 262]]], 0.9, wl)] }), L([circle(76, 262, 4, 10), circle(98, 236, 3.6, 10), circle(128, 228, 3.6, 10), circle(154, 252, 3.4, 10)], 40, null)] });
      // clay vase
      P.push({ d: 0, layers: [L(bez([596, 300, 560, 268, 566, 226, 592, 214, 586, 200, 592, 192, 628, 192, 634, 200, 628, 214, 654, 226, 660, 268, 624, 300], 60), 206, { ang: 0, a: [0.05, 0.8] }, { lines: [lines([[[572, 246], [648, 246]], [[568, 258], [652, 258]]], 0.9, wl)] }), L(ellipse(610, 193, 18, 4), 70, null)] });
      // yarn ball + needles, its thread wandering off and curling into a wire spiral
      const th = []; for (let q = 0; q < 8; q++) th.push(arc(770, 250, 46, 12 + q * 4.6, 0.25 + q * 0.45, 0.25 + q * 0.45 + Math.PI, 26));
      for (let q = 0; q < 6; q++) th.push(arc(770, 250, 12 + q * 6.4, 46, -0.9, 2.2, 26));
      const sp = []; for (let q = 0; q <= 70; q++) { const t0 = q / 70 * TAU * 2.6, rr = 26 - 20 * q / 70; sp.push([392 + rr * Math.cos(t0 + 0.4), 268 + rr * Math.sin(t0 + 0.4)]); }
      P.push({ d: 0, layers: [L(ribbon([[812, 170], [742, 296]], 3.4, 1.4, 0), 70, null), L(ribbon([[836, 190], [716, 284]], 3.4, 1.4, 0), 100, null), L([circle(812, 170, 5, 12), circle(836, 190, 5, 12)], 40, null),
        L(circle(770, 250, 46), 226, { ang: 40, a: [0.05, 0.85] }, { lines: [lines(th, 0.9, 'rgba(255,255,255,0.6)')] }),
        L(ribbon(bez([730, 276, 690, 300, 660, 270, 560, 290, 500, 300, 450, 262, 418, 268]), 1.6, 1.6, 0), 60, null), L(ribbon(sp, 1.6, 1.2, 0), 60, null)] });
      P.push({ d: 0, layers: [L(ribbon([[0, 298], [1000, 298]], 1.6, 1.6, 0), 80, null)] });
      return { P, fw: 1000, fh: 300 };
    }
    if (kind === 'peak') {   // mountains, a low sun, and a line of climbing holds
      P.push({ d: 0, layers: [L(circle(70, 30, 15), 240, { rad: [0.35, 0.3], r: 1, a: [0, 0.75] })] });
      P.push({ d: 0, layers: [L([[4, 88], [36, 26], [52, 56], [62, 42], [96, 88]], 222, { ang: 60, a: [0.05, 0.8] }, { lines: [lines([[[36, 26], [44, 52], [38, 60], [48, 88]], [[62, 42], [66, 60], [60, 70]]], 0.8, 'rgba(255,255,255,0.55)')] }), L([[36, 26], [29, 40], [35, 37], [39, 44], [44, 40]], 250, null, { op: 0.85 })] });
      P.push({ d: 0, layers: [L([circle(22, 78, 2.4, 10), circle(30, 66, 2.2, 10), circle(27, 53, 2, 10), circle(35, 43, 1.8, 10)], 40, null), L(ribbon([[2, 90], [98, 90]], 1.4, 1.4, 0), 60, null)] });
    }
    if (kind === 'lens') {   // camera lens: barrel rings, aperture blades, a highlight
      const bl = []; for (let q = 0; q < 6; q++) { const t0 = q / 6 * TAU; bl.push([[50 + 30 * Math.cos(t0), 50 + 30 * Math.sin(t0)], [50 + 12 * Math.cos(t0 + 1.25), 50 + 12 * Math.sin(t0 + 1.25)]]); }
      P.push({ d: 0, layers: [L(circle(50, 50, 44), 70, { ang: 45, a: [0.2, 0.75] }), L(circle(50, 50, 37), 228, { ang: 225, a: [0.05, 0.7] }), L(circle(50, 50, 30), 120, { rad: [0.4, 0.4], r: 0.9, a: [0.1, 0.9] }, { lines: [lines(bl, 0.9, 'rgba(255,255,255,0.5)')] }), L(circle(50, 50, 11), 30, null), L(ellipse(39, 38, 7, 4, -0.7), 255, null, { op: 0.6 })] });
    }
    if (kind === 'yarn') {   // a ball of yarn with its loose thread, and two needles
      const th = []; for (let q = 0; q < 7; q++) th.push(arc(46, 56, 31, 8 + q * 3.6, 0.25 + q * 0.5, 0.25 + q * 0.5 + Math.PI, 24));
      for (let q = 0; q < 5; q++) th.push(arc(46, 56, 8 + q * 5.2, 31, -0.9, 2.2, 24));
      P.push({ d: 0, layers: [L(ribbon([[70, 8], [24, 92]], 2.6, 1.2, 0), 60, null), L(ribbon([[86, 22], [8, 80]], 2.6, 1.2, 0), 90, null), L([circle(70, 8, 3.6, 12), circle(86, 22, 3.6, 12)], 40, null)] });
      P.push({ d: 0, layers: [L(circle(46, 56, 31), 226, { ang: 40, a: [0.05, 0.85] }, { lines: [lines(th, 0.8, 'rgba(255,255,255,0.6)')] })] });
      P.push({ d: 0, layers: [L(ribbon(bez([70, 76, 84, 92, 92, 70, 98, 86]), 1.5, 1.2, 0), 70, null)] });
    }
    if (kind === 'cube') P.push({ d: 0, layers: [...cube(50, 34, 30), ...crystal(80, 20, 9, 22)] });
    if (kind === 'moon') P.push({ d: 0, layers: [L(circle(48, 52, 38), 205, { ang: 45, a: [0.05, 0.75] }, { cut: [circle(64, 40, 33)] }), L(circle(72, 64, 6), 236, { rad: [0.3, 0.3], r: 1, a: [0, 0.8] })] });
    return { P, fw: 100, fh: 100 };
  }
  function drawOrnaments() {
    document.querySelectorAll('canvas.orn').forEach(cv => {
      const w = cv.clientWidth; if (!w) return;
      const { P, fw, fh } = ornament(cv.dataset.orn, cv);
      const k = w / fw, h = Math.round(fh * k);
      cv.style.height = h + 'px';
      cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
      const g = cv.getContext('2d'), r = rng(3);
      for (const p of P) {
        prepare(p, r); bake(p, k);
        g.drawImage(p.sprite, Math.round(p.b[0] * k * DPR), Math.round(p.b[1] * k * DPR));
      }
    });
  }

  function onResize() { computeLayout(); measure(); drawOrnaments(); }
  addEventListener('resize', () => { clearTimeout(onResize.t); onResize.t = setTimeout(onResize, 120); });
  new ResizeObserver(measure).observe(document.body);
  const sizeFg = () => { if (fg) { fg.width = canvas.width; fg.height = canvas.height; } };
  addEventListener('resize', sizeFg);
  computeLayout(); sizeFg(); measure(); drawOrnaments();
  // text on the banners needs the serif loaded before baking
  Promise.race([document.fonts.load('italic 21px "Instrument Serif"'), new Promise(r => setTimeout(r, 1500))])
    .then(() => { drawOrnaments(); requestAnimationFrame(frame); });
  window.__art = { comps, states, layout: () => layout,
    lib: { gear, cloud, cube, leaf, eye, fibSphere, L, lines, ribbon, bez, offsetLine, circle, ellipse, arc, crystal, diamond, drop, rrect, prepare, bake, rng, gridSphere, arrow, getDPR: () => DPR } };
  window.dispatchEvent(new Event('art-ready'));
})();
