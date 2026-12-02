"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — dessins (chapeau, pied, sols, icônes des pastilles), traduits de la version PC (QPainter -> Canvas 2D).
// =====================================================================================================================
const HALF = Math.PI / 2, INK = D.INK;

// ---- Couleurs (mêmes calculs que QColor) ----
function C(c) { if (Array.isArray(c)) return c; const [r, g, b] = hexRgb(c); return [r, g, b, 255]; }
const css = c => { c = C(c); return `rgba(${c[0]},${c[1]},${c[2]},${(c[3] / 255).toFixed(3)})`; };
const rgba = (c, a) => { c = C(c); return [c[0], c[1], c[2], Math.max(0, Math.min(255, Math.round(a)))]; };
function toHsv([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) { if (mx === r) h = 60 * (((g - b) / d) % 6); else if (mx === g) h = 60 * ((b - r) / d + 2); else h = 60 * ((r - g) / d + 4); }
  if (h < 0) h += 360; return [Math.round(h), mx ? Math.round(d * 255 / mx) : 0, mx]; }
function fromHsv(h, s, v) { s /= 255; v /= 255; const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; let r, g, b;
  [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; }
function lighter(c, f = 150) { c = C(c); if (f < 100) return darker(c, 10000 / f); let [h, s, v] = toHsv(c); v = Math.floor(f * v / 100);
  if (v > 255) { s -= v - 255; if (s < 0) s = 0; v = 255; } return [...fromHsv(h, s, v), c[3]]; }
function darker(c, f = 200) { c = C(c); if (f < 100) return lighter(c, 10000 / f); const [h, s, v] = toHsv(c); return [...fromHsv(h, s, Math.floor(v * 100 / f)), c[3]]; }
const lightness = c => { c = C(c); return Math.floor((Math.max(c[0], c[1], c[2]) + Math.min(c[0], c[1], c[2])) / 2); };
const qmix = (a, b, t) => { a = C(a); b = C(b); return [0, 1, 2].map(i => Math.trunc(a[i] * (1 - t) + b[i] * t)).concat([255]); };

// ---- Chemins (équivalent de QPainterPath) ----
class QP {
  constructor(x, y) { this.ops = []; this._p = null; if (x !== undefined) this.moveTo(x, y); }
  moveTo(x, y) { this.ops.push(["M", x, y]); this._p = null; return this; }
  lineTo(x, y) { this.ops.push(["L", x, y]); this._p = null; return this; }
  cubicTo(a, b, c, d, e, f) { this.ops.push(["C", a, b, c, d, e, f]); this._p = null; return this; }
  quadTo(a, b, c, d) { this.ops.push(["Q", a, b, c, d]); this._p = null; return this; }
  close() { this.ops.push(["Z"]); this._p = null; return this; }
  ellipse(cx, cy, rx, ry) { const k = .5522847498, ox = rx * k, oy = ry * k;
    return this.moveTo(cx + rx, cy).cubicTo(cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry).cubicTo(cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy)
      .cubicTo(cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry).cubicTo(cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy).close(); }
  rrect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); const k = .5522847498 * r;
    return this.moveTo(x + r, y).lineTo(x + w - r, y).cubicTo(x + w - r + k, y, x + w, y + r - k, x + w, y + r).lineTo(x + w, y + h - r).cubicTo(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)
      .lineTo(x + r, y + h).cubicTo(x + r - k, y + h, x, y + h - r + k, x, y + h - r).lineTo(x, y + r).cubicTo(x, y + r - k, x + r - k, y, x + r, y).close(); }
  translated(dx, dy) { const q = new QP(); q.ops = this.ops.map(o => o[0] === "Z" ? o : [o[0], ...o.slice(1).map((v, i) => v + (i % 2 ? dy : dx))]); return q; }
  p2d() { if (this._p) return this._p; const p = new Path2D();
    for (const o of this.ops) { if (o[0] === "M") p.moveTo(o[1], o[2]); else if (o[0] === "L") p.lineTo(o[1], o[2]); else if (o[0] === "C") p.bezierCurveTo(o[1], o[2], o[3], o[4], o[5], o[6]);
      else if (o[0] === "Q") p.quadraticCurveTo(o[1], o[2], o[3], o[4]); else p.closePath(); }
    return this._p = p; }
  flatten() {                                                                        // polygone (comme toFillPolygon)
    const pts = []; let cx = 0, cy = 0, sx = 0, sy = 0;
    for (const o of this.ops) {
      if (o[0] === "M") { cx = sx = o[1]; cy = sy = o[2]; pts.push([cx, cy]); }
      else if (o[0] === "L") { cx = o[1]; cy = o[2]; pts.push([cx, cy]); }
      else if (o[0] === "C") { for (let i = 1; i <= 16; i++) { const t = i / 16, u = 1 - t; pts.push([u * u * u * cx + 3 * u * u * t * o[1] + 3 * u * t * t * o[3] + t * t * t * o[5], u * u * u * cy + 3 * u * u * t * o[2] + 3 * u * t * t * o[4] + t * t * t * o[6]]); } cx = o[5]; cy = o[6]; }
      else if (o[0] === "Q") { for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; pts.push([u * u * cx + 2 * u * t * o[1] + t * t * o[3], u * u * cy + 2 * u * t * o[2] + t * t * o[4]]); } cx = o[3]; cy = o[4]; }
      else { cx = sx; cy = sy; pts.push([sx, sy]); } }
    return pts; }
  bounds() { const p = this.flatten(); const xs = p.map(a => a[0]), ys = p.map(a => a[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
}

// ---- Pinceau (équivalent de QPainter, pour une traduction ligne à ligne) ----
class Painter {
  constructor(ctx) { this.c = ctx; this.pen = null; this.brush = null; this.st = []; ctx.lineCap = "square"; ctx.lineJoin = "bevel"; }
  setPen(col, w = 1, cap = "square", join = "bevel", dash = null) { this.pen = col == null ? null : { col, w, cap, join, dash }; }
  ink(w = 1.8, col = null) { this.setPen(col || INK, w, "round", "round"); }
  setBrush(b) { this.brush = b; }
  _fill(p) { if (this.brush == null) return; this.c.fillStyle = this.brush instanceof CanvasGradient ? this.brush : css(this.brush); this.c.fill(p, "evenodd"); }
  _stroke(p) { const P = this.pen; if (!P) return; this.c.strokeStyle = css(P.col); this.c.lineWidth = P.w; this.c.lineCap = P.cap; this.c.lineJoin = P.join; this.c.setLineDash(P.dash || []); this.c.stroke(p); }
  drawPath(q) { const p = q instanceof QP ? q.p2d() : q; this._fill(p); this._stroke(p); }
  drawEllipse(cx, cy, rx, ry) { this.drawPath(new QP().ellipse(cx, cy, rx, ry)); }
  drawRect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); this._fill(p); this._stroke(p); }
  drawRoundedRect(x, y, w, h, r) { this.drawPath(new QP().rrect(x, y, w, h, r)); }
  drawLine(a, b, c, d) { const p = new Path2D(); p.moveTo(a, b); p.lineTo(c, d); this._stroke(p); }
  drawPolygon(...pts) { const q = new QP(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) q.lineTo(x, y); q.close(); this.drawPath(q); }
  fillRect(x, y, w, h, col) { this.c.fillStyle = css(col); this.c.fillRect(x, y, w, h); }
  save() { this.c.save(); this.st.push([this.pen, this.brush]); }
  restore() { this.c.restore(); [this.pen, this.brush] = this.st.pop(); }
  clip(q) { this.c.clip(q instanceof QP ? q.p2d() : q, "evenodd"); }
  clipRect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); this.c.clip(p); }
  subtracted(a, dx, dy) {                                                           // remplit (chemin a) privé de (a décalé de dx, dy) avec le pinceau courant
    if (this.brush == null) return; const p = new Path2D(a.p2d()); p.addPath(a.translated(dx, dy).p2d()); this.save(); this.clip(a); this.c.fillStyle = css(this.brush); this.c.fill(p, "evenodd"); this.restore(); }
  linear(x1, y1, x2, y2, stops) { const g = this.c.createLinearGradient(x1, y1, x2, y2); for (const [t, c] of stops) g.addColorStop(t, css(c)); return g; }
  radial(x, y, r, stops) { const g = this.c.createRadialGradient(x, y, 0, x, y, r); for (const [t, c] of stops) g.addColorStop(t, css(c)); return g; }
  ln(a, b, c, d) { this.drawLine(a, b, c, d); }
}

// ---- Courbes ----
function smoothPath(pts) {
  const q = new QP(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    q.cubicTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]); }
  return q; }
function profilePath(prof, cx, y0, a, h) { const left = prof.map(([x, y]) => [cx - x * a, y0 - y * h]), right = prof.slice().reverse().map(([x, y]) => [cx + x * a, y0 - y * h]).slice(1);
  return smoothPath(left.concat(right)).close(); }
function capGeometry(f) { const P = D.CAP_PROFILES[f] || D.CAP_PROFILES["Convexe"], pts = P.points, miny = Math.min(...pts.map(p => p[1]));
  const lowx = Math.max(...pts.filter(([, y]) => y <= miny + .06).map(p => p[0])) || .3; return [P, lowx, Math.max(...pts.map(p => p[1]))]; }
function closedPath(pts) { const q = new QP(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) q.lineTo(x, y); return q.close(); }
function blobPath(x, y, rx, ry, rnd, k = 8, lo = .72, hi = 1.12) { const a0 = rnd.uniform(0, 6.28);
  const pts = []; for (let i = 0; i < k; i++) pts.push([x + Math.cos(a0 + i * 6.283 / k) * rx * rnd.uniform(lo, hi), y + Math.sin(a0 + i * 6.283 / k) * ry * rnd.uniform(lo, hi)]);
  return smoothPath(pts.concat(pts.slice(0, 2))).close(); }

// ---- Surface en volume (chapeau, pied) ----
class Surface {
  constructor(path, cx, top, bottom, bow = .2, inv = false, n = 72) {
    const pts = path.flatten(); Object.assign(this, { cx, top, bot: bottom, bow, inv, n }); this.tab = [];
    for (let i = 0; i <= n; i++) this.tab.push(this._scan(pts, top + (bottom - top) * i / n));
    this.wmax = Math.max(...this.tab) || 1; this.h = Math.max(bottom - top, 1); }
  _scan(pts, y) { let w = 0; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      if (y0 !== y1 && (y0 - y) * (y1 - y) <= 0) w = Math.max(w, Math.abs(x0 + (x1 - x0) * (y - y0) / (y1 - y0) - this.cx)); } return w; }
  hw(v) { const t = Math.min(Math.max(v, 0), 1) * this.n, i = Math.min(Math.floor(t), this.n - 1); return this.tab[i] + (this.tab[i + 1] - this.tab[i]) * (t - i); }
  v_at(rho) { return this.inv ? 1 - rho : rho; }
  v_of_radius(r) { if (this.inv) { for (let i = this.n; i >= 0; i--) if (this.tab[i] >= r * this.wmax) return i / this.n; return 0; }
    for (let i = 0; i <= this.n; i++) if (this.tab[i] >= r * this.wmax) return i / this.n; return 1; }
  pt(v, phi) { const w = this.hw(v); return [this.cx + w * Math.sin(phi), this.top + v * this.h + this.bow * w * Math.cos(phi)]; }
  frame(v, phi) { const d = this.inv ? -.03 : .03; let v2 = v + d, sgn = 1; if (!(0 <= v2 && v2 <= 1)) { v2 = v - d; sgn = -1; }
    const [x, y] = this.pt(v, phi), [x2, y2] = this.pt(v2, phi); const dx = (x2 - x) * sgn, dy = (y2 - y) * sgn, L = Math.hypot(dx, dy) || 1;
    const dw = Math.abs(this.hw(v2) - this.hw(v)), dh = Math.abs(v2 - v) * this.h;
    return [x, y, dx / L, dy / L, Math.max(.3, Math.cos(phi)), .45 + .55 * dh / (Math.hypot(dw, dh) || 1)]; }
  line(pts) { return smoothPath(pts.map(([v, phi]) => this.pt(v, phi))); }
  arc(v, a0 = -HALF, a1 = HALF, n = 28) { const o = []; for (let i = 0; i <= n; i++) o.push(this.pt(v, a0 + (a1 - a0) * i / n)); return o; }
}
function scatter(s, rnd, n, power = 1, lim = 1.46) { const pts = []; for (let i = 0; i < n; i++) pts.push([s.v_at(rnd.random() ** power), rnd.uniform(-lim, lim)]); return pts.sort((a, b) => s.pt(...a)[1] - s.pt(...b)[1]); }

// ---- Décorations du chapeau ----
function capFibrilles(p, c) { const rnd = RNG(31), s = c.s; p.setBrush(null);
  for (let i = 0; i < 190; i++) { const phi = rnd.uniform(-1.5, 1.5), r0 = rnd.uniform(.03, .8), r1 = Math.min(1, r0 + rnd.uniform(.12, .45)), wob = rnd.uniform(-.04, .04), k = Math.max(.3, Math.cos(phi)), dark = rnd.random() < .78;
    p.setPen(dark ? rgba(c.edge, rnd.uniform(45, 125)) : rgba(c.light, rnd.uniform(40, 95)), rnd.uniform(.6, 1.3) * (.5 + .5 * k), "round");
    const pts = []; for (let j = 0; j < 6; j++) pts.push([s.v_at(r0 + (r1 - r0) * j / 5), phi + wob * Math.sin(j * 1.3 + i)]); p.drawPath(s.line(pts)); } }
function _scale(s, v, phi, size, length) { const [x, y, tx, ty, kx, ky] = s.frame(v, phi), hx = size * .5 * kx, L = length * (.55 + .45 * ky); const q = new QP(x - hx, y).lineTo(x + hx, y);
  q.cubicTo(x + hx + tx * L * .7, y + ty * L * .7, x + tx * L + hx * .5, y + ty * L, x + tx * L, y + ty * L); q.cubicTo(x + tx * L - hx * .5, y + ty * L, x - hx + tx * L * .7, y + ty * L * .7, x - hx, y); return [q, [x - hx, y, x + hx, y]]; }
function capSquames(p, c) { const rnd = RNG(12), s = c.s, dark = qmix(c.base, "#2B1B0E", .58); p.setPen(null);
  const [x, y] = s.pt(s.v_at(0), 0); p.setBrush(p.radial(x, y, c.a * .55, [[0, rgba(dark, 150)], [.45, rgba(dark, 95)], [1, rgba(dark, 0)]])); p.drawPath(c.path);
  let rho = .1, j = 0; const todo = [];
  while (rho < 1.02) { const v = s.v_at(Math.min(rho, 1)), size = 4 + 9 * rho, n = Math.max(3, Math.floor(Math.PI * s.hw(v) / (size * 1.3)));
    for (let i = 0; i < n; i++) { const phi = -HALF + (i + (j % 2 ? .5 : 0) + rnd.uniform(.3, .7)) * Math.PI / n; if (Math.abs(phi) < 1.5) todo.push([v, phi, size * rnd.uniform(.75, 1.2), size * rnd.uniform(.7, 1.05), rnd.uniform(0, .32)]); }
    rho += size * .78 / s.h; j++; }
  todo.sort((a, b) => s.pt(a[0], a[1])[1] - s.pt(b[0], b[1])[1]);
  for (const [v, phi, sz, L, tint] of todo) { const [q, [x0, y0, x1, y1]] = _scale(s, v, phi, sz, L); p.setPen(null);
    p.setBrush(rgba("#1E130A", 62)); p.drawPath(q.translated(.9, 1.7)); p.setBrush(qmix(dark, c.base, tint)); p.drawPath(q);
    p.setPen(rgba(c.light, 80), .8, "round"); p.ln(x0 + .6, y0, x1 - .6, y1); } }
function capMechules(p, c) { const rnd = RNG(5), s = c.s, dark = qmix(c.base, "#2B1B0E", .62);
  for (const [v, phi] of scatter(s, rnd, 170, 1.45)) { const [x, y, tx, ty, kx] = s.frame(v, phi), rho = s.inv ? 1 - v : v, L = rnd.uniform(4.2, 7.4) * (.75 + .5 * rho), b = L * .4 * kx;
    const dx = tx * .45 + Math.sin(phi) * .9, dy = ty * .45 - (.4 + .5 * (1 - rho)), n = Math.hypot(dx, dy) || 1, tx_ = x + dx / n * L, ty_ = y + dy / n * L;
    p.setPen(null); p.setBrush(rgba("#1E130A", 55)); p.drawEllipse(x + .8, y + 1.1, b * 1.25, 1.5);
    const q = new QP(x - b, y).quadTo(x - b * .2, y + (ty_ - y) * .6, tx_, ty_).quadTo(x + b * .9, y + (ty_ - y) * .35, x + b, y).close();
    p.setBrush(qmix(dark, c.base, rnd.uniform(0, .25))); p.drawPath(q); p.setPen(rgba(c.light, 105), .8, "round"); p.ln(x - b * .7, y - .4, tx_, ty_); } }
function capCraquele(p, c) { const rnd = RNG(23), s = c.s, crack = qmix(c.base, "#FFF1DA", .62), R = 7, N = 13, ph = []; for (let i = 0; i <= R; i++) ph.push([rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)]);
  const ring = (j, phi) => Math.min(1, Math.max(0, (j / R) ** .85 + (0 < j && j < R ? .02 * (Math.sin(phi * 5 + ph[j][0]) + Math.sin(phi * 9 + ph[j][1])) : 0)));
  const lines = [];
  for (let j = 1; j < R; j++) { const pts = []; for (let i = 0; i <= 40; i++) { const phi = -1.55 + 3.1 * i / 40; pts.push([s.v_at(ring(j, phi)), phi]); } lines.push([.7 + 1.3 * j / R, pts]); }
  for (let j = 0; j < R; j++) { const n = Math.max(3, Math.round(N * (.35 + .65 * (j + 1) / R))), off = rnd.random();
    for (let i = 0; i < n; i++) { const phi = -1.5 + 3 * (i + off) / n + rnd.uniform(-.05, .05);
      if (Math.abs(phi) < 1.52) lines.push([.7 + 1.3 * (j + .5) / R, [[s.v_at(ring(j, phi)), phi], [s.v_at((ring(j, phi) + ring(j + 1, phi)) / 2), phi + rnd.uniform(-.05, .05)], [s.v_at(ring(j + 1, phi)), phi]]]); } }
  p.setBrush(null);
  for (const [w, pts] of lines) { p.setPen(rgba("#2B1B0E", 110), w, "round", "round"); p.drawPath(s.line(pts).translated(.6, .8)); }
  for (const [w, pts] of lines) { p.setPen(crack, w, "round", "round"); p.drawPath(s.line(pts)); } }
function capRide(p, c) { const rnd = RNG(17), s = c.s; p.setBrush(null);
  for (let i = 0; i < 52; i++) { const phi = rnd.uniform(-1.45, 1.45), r0 = rnd.uniform(0, .4), r1 = Math.min(1, r0 + rnd.uniform(.2, .55)), amp = rnd.uniform(.03, .08), fr = rnd.uniform(6, 11), k = Math.max(.35, Math.cos(phi));
    const pts = []; for (let j = 0; j < 9; j++) { const r = r0 + (r1 - r0) * j / 8; pts.push([s.v_at(r), phi + amp * Math.sin(r * fr + i)]); } const q = s.line(pts);
    p.setPen(rgba(c.edge, 120), 1.6 * k, "round"); p.drawPath(q); p.setPen(rgba(c.light, 125), 1 * k, "round"); p.drawPath(q.translated(-1.1, -.7)); } }
function capZone(p, c) { const rnd = RNG(9), s = c.s; let r = .14; p.setPen(null);
  while (r < .97) { const w = rnd.uniform(.035, .085), b = Math.min(r + w, 1); p.setBrush(rgba(c.edge, rnd.uniform(45, 100))); p.drawPath(closedPath(s.arc(s.v_at(r)).concat(s.arc(s.v_at(b)).reverse()))); r = b + rnd.uniform(.045, .1); }
  p.setBrush(null); p.setPen(rgba(c.light, 70), .9); for (const r2 of [.3, .55, .8]) p.drawPath(smoothPath(s.arc(s.v_at(r2 + rnd.uniform(-.04, .04))))); }
function capPruineux(p, c) { const rnd = RNG(41), s = c.s, [x, y] = s.pt(s.v_at(.12), -.3); p.setPen(null); p.setBrush(p.radial(x, y, c.a * 1.1, [[0, rgba("#FFFFFF", 95)], [1, rgba("#FFFFFF", 0)]])); p.drawPath(c.path);
  for (const [v, phi] of scatter(s, rnd, 1500, 1.5, 1.54)) { p.setBrush(rgba("#FFFFFF", rnd.uniform(80, 200))); const r = rnd.uniform(.45, 1.05), [x2, y2] = s.pt(v, phi); p.drawEllipse(x2, y2, r, r); } }
const CAP_DECOR = { "Fibrilles": capFibrilles, "Squames": capSquames, "Méchules": capMechules, "Craquelé": capCraquele, "Ridé": capRide, "Zoné": capZone, "Pruineux": capPruineux };

// ---- Restes de voile général ----
const VEIL_LINE = "#7A6B4A";
function veilSpots(s, n, seed, jitter = .06) { const rnd = RNG(seed), out = [];
  for (let i = 0; i < n; i++) { const r = Math.min(1, Math.sqrt((i + .5) / n) + rnd.uniform(-jitter, jitter)); let phi = ((i * 2.39996 + rnd.uniform(-.2, .2) + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (Math.abs(phi) < 1.42 && r < .97) out.push([s.v_of_radius(Math.max(r, .02)), phi, r]); }
  return [out.sort((a, b) => s.pt(a[0], a[1])[1] - s.pt(b[0], b[1])[1]), rnd]; }
const veilBrush = (p, x, y, r) => p.radial(x - r * .35, y - r * .4, r * 1.7, [[0, "#FFFFFF"], [1, "#E6DCC4"]]);
function capFlocons(p, c) { const [spots, rnd] = veilSpots(c.s, 130, 3);
  for (const [v, phi, r] of spots) { const [x, y, , , kx, ky] = c.s.frame(v, phi), sz = rnd.uniform(2.2, 3.4) * (1 - .3 * r); const tuft = []; const n = rnd.randint(2, 4);
    for (let i = 0; i < n; i++) tuft.push([x + rnd.uniform(-sz, sz) * kx, y + rnd.uniform(-sz, sz) * .6 * ky, sz * rnd.uniform(.7, 1.1)]);
    p.setPen(null); p.setBrush(rgba("#2B1B0E", 50)); for (const [bx, by, br] of tuft) p.drawEllipse(bx + .8, by + 1.2, br * kx, br * ky);
    for (const [bx, by, br] of tuft) { p.setBrush(veilBrush(p, bx, by, br)); p.setPen(rgba(VEIL_LINE, 95), .6); p.drawEllipse(bx, by, br * kx, br * ky); } } }
function capVerrues(p, c) { const [spots, rnd] = veilSpots(c.s, 44, 7);
  for (const [v, phi, r] of spots) { const [x, y, , , kx, ky] = c.s.frame(v, phi), sz = rnd.uniform(6.8, 9.8) * (1 - .42 * r), rx = sz * kx, ry = sz * .68 * ky, q = blobPath(x, y, rx, ry, rnd, 7);
    p.setPen(null); p.setBrush(rgba("#2B1B0E", 70)); p.drawPath(q.translated(1.1, 1.9)); p.setBrush(veilBrush(p, x, y, sz)); p.setPen(rgba(VEIL_LINE, 150), .8); p.drawPath(q);
    p.setPen(rgba(VEIL_LINE, 70), .6); p.ln(x - rx * .35, y + ry * .1, x + rx * .25, y - ry * .2); } }
function capVerruesPyr(p, c) { const [spots, rnd] = veilSpots(c.s, 64, 11);
  for (const [v, phi, r] of spots) { const [x, y, , , kx, ky] = c.s.frame(v, phi), sz = rnd.uniform(5, 7) * (1 - .35 * r), rx = sz * kx, ry = sz * .6 * ky, hgt = sz * 1.15;
    const L = [x - rx, y], R = [x + rx, y], F = [x, y + ry], B = [x, y - ry], A = [x + Math.sin(phi) * hgt * .55, y - hgt * (.55 + .45 * ky)];
    p.setPen(null); p.setBrush(rgba("#2B1B0E", 65)); p.drawPolygon([L[0] + 1, L[1] + 1.6], [F[0] + 1.4, F[1] + 2], [R[0] + 2, R[1] + 1.6], B);
    p.setPen(rgba(VEIL_LINE, 150), .7, "round", "round");
    for (const [tri, col] of [[[L, B, A], "#EFE6CF"], [[B, R, A], "#D5C8AA"], [[L, F, A], "#FFFDF6"], [[F, R, A], "#DDD0B3"]]) { p.setBrush(col); p.drawPolygon(...tri); } } }
function capPlaques(p, c) { const rnd = RNG(19), s = c.s; const spots = [[.1, -.2], [.42, .75], [.5, -.85], [.66, .1], [.78, -1.1], [.8, 1.05], [.33, -.45]].map(([r, phi]) => [s.v_of_radius(r), phi]);
  spots.sort((a, b) => s.pt(...a)[1] - s.pt(...b)[1]);
  for (const [v, phi] of spots) { const [x, y, , , kx, ky] = s.frame(v, phi), rx = rnd.uniform(13, 21) * kx, ry = rnd.uniform(8, 12.5) * ky, q = blobPath(x, y, rx, ry, rnd, 10, .6, 1.15);
    p.setPen(null); p.setBrush(rgba("#2B1B0E", 55)); p.drawPath(q.translated(.9, 1.5)); p.setBrush(veilBrush(p, x, y, Math.max(rx, ry))); p.setPen(rgba(VEIL_LINE, 150), .8); p.drawPath(q);
    p.save(); p.clip(q); p.setPen(rgba(VEIL_LINE, 60), .6); for (let k = 0; k < 3; k++) p.ln(x - rx + rnd.uniform(0, rx), y - ry * .5 + k * ry * .45, x + rnd.uniform(0, rx), y - ry * .6 + k * ry * .5); p.restore(); } }
const CAP_VEIL = { "Flocons": capFlocons, "Verrues": capVerrues, "Verrues pyramidales": capVerruesPyr, "Plaques": capPlaques };

// ---- Décorations du pied ----
function stStrie(p, c) { const rnd = RNG(2), s = c.s; p.setBrush(null);
  for (let i = 0; i < 64; i++) { const phi = rnd.uniform(-1.5, 1.5), v0 = rnd.uniform(0, .75), v1 = Math.min(1, v0 + rnd.uniform(.2, .7)), k = Math.max(.3, Math.cos(phi));
    p.setPen(rgba(c.edge, rnd.uniform(70, 150)), rnd.uniform(.7, 1.25) * (.5 + .5 * k), "round"); const pts = []; for (let j = 0; j < 7; j++) pts.push([v0 + (v1 - v0) * j / 6, phi]); p.drawPath(s.line(pts)); } }
function stFibrilleux(p, c) { const rnd = RNG(4), s = c.s; p.setBrush(null);
  for (let i = 0; i < 230; i++) { const phi = rnd.uniform(-1.5, 1.5), v0 = rnd.uniform(0, .95), v1 = Math.min(1, v0 + rnd.uniform(.05, .2)), k = Math.max(.3, Math.cos(phi)), wob = rnd.uniform(.02, .07);
    p.setPen(rnd.random() < .65 ? rgba(c.edge, rnd.uniform(50, 120)) : rgba(c.light, rnd.uniform(70, 150)), rnd.uniform(.5, 1) * (.5 + .5 * k), "round");
    const pts = []; for (let j = 0; j < 5; j++) pts.push([v0 + (v1 - v0) * j / 4, phi + wob * Math.sin(j * 1.7 + i)]); p.drawPath(s.line(pts)); } }
function stReticule(p, c) { const s = c.s, col = lightness(c.base) > 120 ? c.edge : c.light, hwm = Math.max(s.hw(.2), 4), dphi = 8.5 / hwm, K = Math.floor(3.4 / dphi) + 2, step = 2 / s.h;
  for (const sgn of [-1, 1]) for (let k = -K; k <= K; k++) { let phi = k * dphi, v = 0;
    while (v < .86) { const cell = 9 + 22 * v, phi2 = phi + sgn * dphi / cell * 2, v2 = v + step;
      if (Math.abs(phi) < 1.52 && Math.abs(phi2) < 1.52) { const kx = Math.max(.3, Math.cos(phi)); p.setPen(rgba(col, 185 * (1 - v / .86) ** .8), 1.25 * (.45 + .55 * kx), "round"); const a = s.pt(v, phi), b = s.pt(v2, phi2); p.ln(a[0], a[1], b[0], b[1]); }
      phi = phi2; v = v2; } } }
function stChine(p, c) { const rnd = RNG(6), s = c.s; let y = 9;
  while (y < s.h - 4) { const v = y / s.h, n = 9, ph0 = rnd.uniform(0, 1), amp = rnd.uniform(2.2, 3.6) / s.h;
    for (let i = -1; i <= n; i++) { const a0 = -1.5 + 3 * (i + ph0) / n, a1 = -1.5 + 3 * (i + ph0 + 1) / n; if (rnd.random() < .14 || a0 < -1.52 || a1 > 1.52) continue;
      const kx = Math.max(.3, Math.cos((a0 + a1) / 2)); p.setPen(rgba(c.edge, rnd.uniform(120, 190)), rnd.uniform(1.6, 3.2) * (.5 + .5 * kx), "round");
      const A = s.pt(v + (i % 2 ? amp : -amp), a0), B = s.pt(v + (i % 2 ? -amp : amp), a1); p.ln(A[0], A[1], B[0], B[1]); }
    y += rnd.uniform(9.5, 14); } }
function stPonctue(p, c) { const rnd = RNG(8), s = c.s; p.setPen(null);
  for (let i = 0; i < Math.floor(9 * s.h); i++) { const v = rnd.random(), phi = rnd.uniform(-1.5, 1.5), [x, y] = s.pt(v, phi), r = rnd.uniform(.45, 1); p.setBrush(rgba(c.edge, rnd.uniform(110, 200))); p.drawEllipse(x, y, r * Math.max(.4, Math.cos(phi)), r); } }
function stScabre(p, c) { const rnd = RNG(10), s = c.s, dark = qmix(c.base, "#1E1610", .82); p.setPen(null);
  for (let i = 0; i < Math.floor(1.15 * s.h); i++) { const v = rnd.random(), phi = (rnd.randrange(17) - 8) * .185 + rnd.uniform(-.07, .07), [x, y] = s.pt(v, phi), kx = Math.max(.3, Math.cos(phi)), sz = rnd.uniform(1.2, 2.2) * (.7 + .9 * v);
    p.setBrush(rgba("#000000", 40)); p.drawEllipse(x + .6, y + .9, sz * kx, sz * .8); p.setBrush(rgba(dark, rnd.uniform(170, 240))); p.drawPath(blobPath(x, y, sz * kx, sz * rnd.uniform(.8, 1.4), rnd, 5, .6, 1.2)); } }
function stMechuleux(p, c) { const rnd = RNG(12), s = c.s, dark = qmix(c.base, "#2B1B0E", .5); let y = 8, j = 0;
  while (y < s.h - 3) { const v = y / s.h, n = 7;
    for (let i = 0; i <= n; i++) { const phi = -1.45 + 2.9 * (i + (j % 2 ? .5 : 0) + rnd.uniform(-.15, .15)) / n; if (Math.abs(phi) > 1.46) continue;
      const [x, y_] = s.pt(v, phi), kx = Math.max(.3, Math.cos(phi)), L = rnd.uniform(4.5, 7), b = L * .5 * kx, tx_ = x + Math.sin(phi) * L * .75 + rnd.uniform(-1, 1) * kx, ty_ = y_ - L * .75;
      p.setPen(null); p.setBrush(rgba("#1E130A", 45)); p.drawEllipse(x + .6, y_ + 1.2, b * 1.2, 1.5);
      const q = new QP(x - b, y_).quadTo(x - b * .3, y_ - L * .25, tx_, ty_).quadTo(x + b * .8, y_ - L * .1, x + b, y_).quadTo(x, y_ + 2.2, x - b, y_);
      p.setBrush(qmix(dark, c.base, rnd.uniform(.1, .45))); p.drawPath(q); p.setPen(rgba(c.light, 120), .8, "round"); p.ln(x - b * .7, y_ - .5, tx_, ty_); }
    y += rnd.uniform(8.5, 11.5); j++; } }
function stPruineux(p, c) { const rnd = RNG(14), s = c.s; p.setPen(null); p.setBrush(p.linear(0, s.top, 0, s.top + s.h * .6, [[0, rgba("#FFFFFF", 110)], [1, rgba("#FFFFFF", 0)]])); p.drawRect(0, s.top, c.W, s.h * .6);
  for (let i = 0; i < Math.floor(7 * s.h); i++) { const v = rnd.random() ** 2.1 * .8, phi = rnd.uniform(-1.54, 1.54), [x, y] = s.pt(v, phi), r = rnd.uniform(.45, 1); p.setBrush(rgba("#FFFFFF", rnd.uniform(110, 220))); p.drawEllipse(x, y, r, r); } }
function stVeloute(p, c) { const rnd = RNG(16), s = c.s; p.setPen(null); p.setBrush(p.linear(0, s.top + s.h * .25, 0, s.bot, [[0, rgba("#2A1A10", 0)], [1, rgba("#2A1A10", 125)]])); p.drawRect(0, s.top, c.W, s.h);
  for (let i = 0; i < Math.floor(11 * s.h); i++) { const v = rnd.random(), phi = rnd.uniform(-1.54, 1.54), [x, y] = s.pt(v, phi), L = rnd.uniform(1.4, 3), kx = Math.max(.3, Math.cos(phi));
    p.setPen(rnd.random() < .75 ? rgba(c.edge, rnd.uniform(35, 105)) : rgba(c.light, rnd.uniform(50, 110)), .7, "round"); p.ln(x, y, x + (Math.sin(phi) * .8 + rnd.uniform(-.4, .4)) * kx, y - L); } }
const STIPE_DECOR = { "Fibrilleux": stFibrilleux, "Strié": stStrie, "Réticulé": stReticule, "Chiné": stChine, "Ponctué": stPonctue, "Scabre": stScabre, "Méchuleux": stMechuleux, "Pruineux": stPruineux, "Velouté": stVeloute };

// ---- Chapeau ----
function capSurface(P, path, cx, y0, a, h) { const pts = P.points, ys = pts.map(p => p[1]), top = y0 - Math.max(...ys) * h;
  if ((P.underside ?? 1) < 1) return new Surface(path, cx, top, y0, .08, true);
  let rim = pts[pts.length - 1]; for (let i = 0; i < pts.length - 1; i++) { const [xa, ya] = pts[i], [xb, yb] = pts[i + 1]; if (xb - xa <= 1e-6 || (yb - ya) / (xb - xa) > 1.3) { rim = [xa, ya]; break; } }
  const bow = rim[1] * h / Math.max(rim[0] * a, 1);
  if (bow > .45 || rim[0] < .2) return new Surface(path, cx, top, y0 - Math.min(...ys) * h, .12);
  return new Surface(path, cx, top, y0 - rim[1] * h, bow); }
function drawCap(p, W, H, st) {
  const base = C(colorHex(st.chap_couleur) || "#B98B5E"), edge = qmix(base, INK, .55), f = st.chap_forme || "Convexe"; const [P, , my] = capGeometry(f), cx = W / 2, a = W * .36, h = P.height * H;
  const y0 = H * .47 + my * h / 2, top = y0 - my * h, path = profilePath(P.points, cx, y0, a, h); p.fillRect(0, 0, W, H, "#FBF7EC"); p.setPen(null);
  { const sw = W * .08, rnd = RNG(21), ink = "#6E5E40", flat = "#EFE7D2", jit = () => rnd.uniform(-.9, .9), ys = []; for (let k = 0; k < 6; k++) ys.push(y0 - 6 + (H - y0 + 14) * k / 5);
    const stem = smoothPath(ys.map(y => [cx - sw + jit(), y]).concat(ys.slice().reverse().map(y => [cx + sw + jit(), y]))).close();
    p.setPen(null); p.setBrush(flat); p.drawPath(stem); p.save(); p.clip(stem); p.setBrush(rgba("#8A7A55", 70)); p.drawRect(cx + sw * .35, 0, sw, H);
    p.setBrush(rgba("#6E5E40", 120)); const sh = new QP(cx - sw - 2, y0 - 2).lineTo(cx + sw + 2, y0 - 2).lineTo(cx + sw + 2, y0 + 15).quadTo(cx, y0 + 30, cx - sw - 2, y0 + 15).close(); p.drawPath(sh);
    p.setPen(rgba("#6E5E40", 150), 1.1, "round"); for (let k = 0; k < 5; k++) { const yy = y0 + 28 + k * 11; p.ln(cx + sw * .48, yy, cx + sw * .9, yy - 5); }
    p.restore(); p.setBrush(null); p.setPen(ink, 1.9, "round", "round"); p.drawPath(stem); p.setPen(null); }
  p.setBrush(base); p.drawPath(path); const span0 = y0 - top;
  p.save(); p.clip(path); p.setBrush(lighter(base, 116)); p.subtracted(path, a * .13, span0 * .11);
  p.setBrush(rgba("#3A2A14", 46)); p.subtracted(path, -a * .17, -span0 * .15); p.setBrush(rgba("#3A2A14", 30)); p.drawRect(0, y0 - span0 * .16, W, span0 * .2);
  p.setBrush(null); const c = { cx, a, top, y0, span: y0 - top, path, base, edge, light: qmix(base, "#FFFFFF", .6), W, H, s: capSurface(P, path, cx, y0, a, h) };
  const fn = CAP_DECOR[st.chap_decor]; if (fn) fn(p, c); const fv = CAP_VEIL[st.chap_voile]; if (fv) fv(p, c);
  p.restore(); p.setBrush(null); p.setPen(edge, 1.8, "round", "round"); p.drawPath(path); }

// ---- Pied ----
function stipePoints(geom, hpx, sy = 1) { const [A, U] = D.STIPE_SHAPES[geom] || D.STIPE_SHAPES["Cylindrique"], dense = [];
  for (let i = 0; i < A.length - 1; i++) { const [t0, m0] = A[i], [t1, m1] = A[i + 1]; for (let k = 0; k < 3; k++) { const f = k / 3; dense.push([t0 + (t1 - t0) * f, m0 + (m1 - m0) * f]); } }
  dense.push(A[A.length - 1]); return dense.map(([t, m]) => [-t * hpx, m, 0]).concat(U.map(([dy, m, o]) => [dy * sy, m, (o || 0) * sy])); }
function stipeOutline(pts, cx, G, u) { const left = pts.map(([dy, m, ox]) => [cx + ox - m * u, G + dy]), right = pts.map(([dy, m, ox]) => [cx + ox + m * u, G + dy]);
  return smoothPath(left.concat(right.reverse().slice(1))).close(); }
const stipeSides = (pts, cx, G, u) => [-1, 1].map(s => smoothPath(pts.map(([dy, m, ox]) => [cx + ox + s * m * u, G + dy])));
function sceneNum(st, k) { const v = parseFloat(String(st[k] ?? "").replace(",", ".")); if (!isFinite(v)) return null; const [lo, hi, excl] = D.LIMITS[k]; return (excl ? v > lo : v >= lo) && v <= hi ? v : null; }
function stipeLayout(st, geom, W, H, G) { const [A, U] = D.STIPE_SHAPES[geom] || D.STIPE_SHAPES["Cylindrique"], maxA = Math.max(...A.map(a => a[1])), maxAll = Math.max(...A.map(a => a[1]), ...U.map(o => o[1]));
  const h = sceneNum(st, "pied_hauteur"), d = sceneNum(st, "pied_diametre"); let k = 14; const ytop = H * .11;
  if (h) k = Math.min(k, (G - ytop) / h); if (d) k = Math.min(k, W * .46 / (d / 2 * maxAll / maxA));
  const hpx = h ? h * k : G + 40, u = d ? (d * k / 2) / maxA : Math.min(W * .085, W * .46 / maxAll), sy = Math.min(Math.max(u / (W * .085), .8), 1.1, (H - G - 14) / Math.max(...U.map(o => o[0])));
  return [u, hpx, !!h, sy]; }
function wavyFill(p, y, W, H, amp, ph, col) { const q = new QP(0, H).lineTo(0, y + amp * Math.sin(ph)); for (let x = 0; x < W + 6; x += 6) q.lineTo(x, y + amp * Math.sin(x / 23 + ph)); q.lineTo(W, H).close(); p.setPen(null); p.setBrush(col); p.drawPath(q); }
function drawGround(p, W, H, G, seed = 3) { const rnd = RNG(seed), d = H - G, layers = [[G, 1.6, 0, "#A67D56"], [G + d * .36, 2.2, 1.3, "#946E49"], [G + d * .68, 2.6, 2.4, "#82603F"]];
  for (const [y, amp, ph, col] of layers) wavyFill(p, y, W, H, amp, ph, col); p.setBrush(null);
  layers.forEach(([y, amp, ph], k) => { const q = new QP(0, y + amp * Math.sin(ph)); for (let x = 0; x < W + 6; x += 6) q.lineTo(x, y + amp * Math.sin(x / 23 + ph)); if (k === 0) p.ink(1.9); else p.setPen(rgba(INK, 80), 1); p.drawPath(q); });
  p.setPen(null); for (let i = 0; i < Math.floor(W * d / 420); i++) { p.setBrush(rnd.choice(["#6F4F31", "#C2A27A", "#5C3F26"])); const r = rnd.uniform(.7, 1.6); p.drawEllipse(rnd.uniform(0, W), rnd.uniform(G + 6, H), r, r); }
  p.setPen(rgba(INK, 75), 1, "round"); for (let i = 0; i < Math.floor(W * d / 2600); i++) { const x = rnd.uniform(6, W - 6), y = rnd.uniform(G + 10, H - 6); p.ln(x, y, x + 4, y - 3); }
  for (let i = 0; i < Math.max(2, Math.floor(W * d / 6500)); i++) { const px = rnd.uniform(10, W - 10), py = rnd.uniform(G + 16, H - 8), r = rnd.uniform(3, 6.5); p.setBrush(rnd.choice(["#E3D8C0", "#CFC3AA", "#D8CBB0"])); p.ink(1.1); p.drawEllipse(px, py, r * 1.25, r); }
  p.setBrush(null); for (let i = 0; i < 3; i++) { p.setPen(rgba("#EADFC2", 190), 1.1, "round"); const sx = rnd.choice([rnd.uniform(0, W * .25), rnd.uniform(W * .75, W)]), sy = G + rnd.uniform(4, 18);
    p.drawPath(new QP(sx, sy).cubicTo(sx + rnd.uniform(-30, 30), sy + 20, sx + rnd.uniform(-40, 40), sy + 40, sx + rnd.uniform(-30, 30), sy + rnd.uniform(50, 90))); } }
function drawGrass(p, xs, G, seed = 11) { const rnd = RNG(seed); p.setBrush(null); p.setPen("#557A3A", 1.9, "round");
  for (const x of xs) for (let [d_, h_] of [[-7, 12], [-2, 18], [4, 14], [9, 9]]) { h_ *= rnd.uniform(.8, 1.15); p.drawPath(new QP(x + d_ * .4, G + 1).quadTo(x + d_ * .3, G - h_ * .6, x + d_, G - h_)); } }
function drawCapBase(p, W, H, yc, cx) { const rx = W * .43, ry = H * .035;
  const cap = new QP(-4, -4).lineTo(W + 4, -4).lineTo(W + 4, yc - H * .07).quadTo(cx + rx * 1.12, yc - H * .035, cx + rx, yc).lineTo(cx - rx, yc).quadTo(cx - rx * 1.12, yc - H * .035, -4, yc - H * .07).close();
  p.ink(1.8); p.setBrush("#CFA270"); p.drawPath(cap); p.save(); p.clip(cap); p.setPen(null); p.setBrush(rgba("#3A2A14", 40)); p.drawRect(0, yc - H * .035, W, H * .05); p.restore();
  p.setBrush("#EADBB8"); p.ink(1.6); p.drawEllipse(cx, yc, rx, ry); p.setPen(rgba(INK, 95), .9, "round");
  for (let i = -12; i <= 12; i++) { const a_ = i / 12 * Math.PI * .5; p.ln(cx + Math.sin(a_) * W * .04, yc + Math.cos(a_) * ry * .12, cx + Math.sin(a_) * rx * .96, yc + Math.cos(a_) * ry * .8); } }
function drawStipe(p, W, H, st) {
  const base = C(colorHex(st.pied_couleur) || "#EDE3C8"), g = st.pied_geometrie || "Cylindrique", G = H * .45, cx = W / 2; p.fillRect(0, 0, W, H, "#FBF7EC");
  const [u, hpx, hasH, sy] = stipeLayout(st, g, W, H, G), yc = G - hpx; if (hasH) drawCapBase(p, W, H, yc, cx);
  drawGround(p, W, H, G); const pts = stipePoints(g, hpx, sy), path = stipeOutline(pts, cx, G, u), top = hasH ? yc : 0;
  p.setPen(null); p.setBrush(base); p.drawPath(path); p.save(); p.clip(path);
  const grd = D.STIPE_GRADIENT[st.pied_gradient]; if (grd) { p.setBrush(p.linear(0, top, 0, G, grd.map(([t, col, al]) => [t, rgba(col, al)]))); p.drawRect(0, top, W, G - top); }
  p.setBrush(rgba("#FFFFFF", 38)); p.subtracted(path, Math.max(2, u * .45), 0); p.setBrush(rgba("#4A3A1E", 46)); p.subtracted(path, -Math.max(3, u * .6), 0);
  p.save(); p.clipRect(0, G, W, H - G); p.setBrush(rgba("#6B4A2B", 80)); p.drawRect(0, G, W, H - G); p.restore();
  const edge = qmix(base, INK, .55); p.setBrush(null); p.save(); p.clipRect(0, 0, W, G + 1);
  const c = { cx, G, W, H, base, edge, light: qmix(base, "#FFFFFF", .65), u, top, path, s: new Surface(path, cx, top, G, .1) }; const fn = STIPE_DECOR[st.pied_decor]; if (fn) fn(p, c);
  p.restore(); p.setPen(null); p.setBrush(rgba("#3A2A14", 38)); p.drawRect(0, G - 9, W, 9);
  if (hasH) { p.setBrush(rgba("#3A2A14", 60)); p.drawPath(new QP(0, yc).lineTo(W, yc).lineTo(W, yc + 12).quadTo(cx, yc + 34, 0, yc + 12).close()); }
  p.restore(); p.setBrush(null); p.ink(1.9); for (const s_ of stipeSides(pts, cx, G, u)) p.drawPath(s_);
  const rnd = RNG(8); p.setPen(rgba("#F2E8CC", 210), 1, "round");
  for (const [dy, m, ox] of pts.filter(q => q[0] >= 8)) for (const sgn of [-1, 1]) if (rnd.random() < .7) { const x = cx + ox + sgn * m * u, y = G + dy;
    p.drawPath(new QP(x, y).quadTo(x + sgn * rnd.uniform(6, 14), y + rnd.uniform(-3, 6), x + sgn * rnd.uniform(12, 24), y + rnd.uniform(2, 12))); }
  const [dyl, , oxl] = pts[pts.length - 1]; for (let k = 0; k < 5; k++) p.drawPath(new QP(cx + oxl, G + dyl).quadTo(cx + oxl + (k - 2) * 7, G + dyl + 10, cx + oxl + (k - 2) * 12, G + dyl + rnd.uniform(14, 22)));
  const hw0 = (pts.find(q => q[0] >= 0) || [0, 1])[1] * u; p.setBrush("#946E49"); p.ink(1.2); for (const sgn of [-1, 1]) p.drawEllipse(cx + sgn * (hw0 + 5), G + 1, 9, 4);
  drawGrass(p, [cx - hw0 - 22, cx + hw0 + 24, W * .1, W * .9], G); }

// ---- Petits dessins : fantôme, sols, icônes des pastilles ----
function drawGhost(p, cx, cy, s, alpha = 80) { p.save(); p.setBrush(null); p.setPen(rgba(INK, alpha), 1.7, "round", "round");
  p.drawPath(new QP(cx - s, cy).cubicTo(cx - s, cy - s * 1.15, cx + s, cy - s * 1.15, cx + s, cy).quadTo(cx, cy + s * .3, cx - s, cy));
  p.drawPath(new QP(cx - s * .3, cy + s * .12).cubicTo(cx - s * .22, cy + s * .6, cx - s * .26, cy + s * .9, cx - s * .3, cy + s * 1.1).quadTo(cx, cy + s * 1.25, cx + s * .3, cy + s * 1.1).cubicTo(cx + s * .26, cy + s * .9, cx + s * .22, cy + s * .6, cx + s * .3, cy + s * .12));
  p.setPen(null); p.setBrush(rgba(INK, alpha * .5)); for (const [dx, dy, r] of [[-.45, -.35, .1], [.05, -.62, .12], [.5, -.3, .09]]) p.drawEllipse(cx + dx * s, cy + dy * s, r * s, r * s); p.restore(); }
function _blobs(p, rnd, W, H, cols, n, r0, r1, al) { p.setPen(null); for (let i = 0; i < Math.floor(n); i++) { p.setBrush(rgba(rnd.choice(cols), al)); const r = rnd.uniform(r0, r1); p.drawEllipse(rnd.uniform(0, W), rnd.uniform(0, H), r * rnd.uniform(1, 1.8), r); } }
function _grains(p, rnd, W, H, cols, n, r0, r1) { p.setPen(null); for (let i = 0; i < Math.floor(n); i++) { p.setBrush(rnd.choice(cols)); const r = rnd.uniform(r0, r1); p.drawEllipse(rnd.uniform(0, W), rnd.uniform(0, H), r, r * rnd.uniform(.6, 1)); } }
function _shards(p, rnd, W, H, cols, n, s0, s1) { p.setPen(null);
  for (let i = 0; i < Math.floor(n); i++) { const x = rnd.uniform(0, W), y = rnd.uniform(0, H), s = rnd.uniform(s0, s1), k = rnd.randint(4, 6), a0 = rnd.uniform(0, 6.28); p.setBrush(rnd.choice(cols));
    const pts = []; for (let j = 0; j < k; j++) pts.push([x + Math.cos(a0 + j * 6.283 / k) * s * rnd.uniform(.55, 1.15), y + Math.sin(a0 + j * 6.283 / k) * s * rnd.uniform(.55, 1)]); p.drawPolygon(...pts); } }
function drawSoil(p, kind, W, H) { const rnd = RNG([...kind].reduce((a, ch) => a + ch.charCodeAt(0), 0)), area = W * H; p.fillRect(0, 0, W, H, D.SOIL_BASE[kind]);
  if (kind === "Calcaire") { _blobs(p, rnd, W, H, ["#F6F3EA", "#D4CEBB"], area / 300, 3, 8, 90); _shards(p, rnd, W, H, ["#FBFAF4", "#CFC8B4", "#B9B2A0", "#F1EEE2"], area / 200, 1.5, 4.2); _grains(p, rnd, W, H, ["#8E8776", "#6F6959"], area / 900, .5, 1); }
  else if (kind === "Argileux") { _blobs(p, rnd, W, H, ["#CB7D50", "#8E4A2B", "#A85A34"], area / 220, 4, 10, 85); _grains(p, rnd, W, H, ["#DA9468", "#7A3F22"], area / 500, .5, 1.1);
    p.setPen(rgba("#5E2F18", 175), .9); p.setBrush(null); for (let i = 0; i < Math.max(3, Math.floor(W / 26)); i++) { let x = rnd.uniform(0, W), y = rnd.uniform(0, H); const q = new QP(x, y); for (let j = 0; j < 4; j++) { x += rnd.uniform(-9, 9); y += rnd.uniform(-8, 8); q.lineTo(x, y); } p.drawPath(q); } }
  else if (kind === "Siliceux") { _shards(p, rnd, W, H, ["#E9E5DA", "#F6F3EA", "#6B665E", "#C9B8A0", "#8D8A82", "#D7C6C0", "#4F4B45"], area / 85, 1.3, 3.2); _grains(p, rnd, W, H, ["#FFFFFF"], area / 700, .4, .8); }
  else if (kind === "Sableux") { _grains(p, rnd, W, H, ["#F0D79A", "#C9A55E", "#E8C98A", "#B8914C", "#FFF1C8"], area / 16, .5, 1.1); p.setPen(rgba("#B58E4A", 75), .9); p.setBrush(null);
    for (let yy = 3; yy < H; yy += 8) { const q = new QP(0, yy); for (let x = 0; x < W + 4; x += 4) q.lineTo(x, yy + 1.6 * Math.sin(x / 9 + yy)); p.drawPath(q); } }
  else { _blobs(p, rnd, W, H, ["#A58C69", "#6F5B40", "#9A8260", "#B49C78"], area / 200, 3, 9, 75); _grains(p, rnd, W, H, ["#C9B591", "#5A4A33"], area / 40, .4, .9); p.setPen(rgba("#5A4A33", 55), .8); p.setBrush(null);
    for (let yy = 5; yy < H; yy += 9) p.ln(0, yy, W, yy + rnd.uniform(-2, 2)); } }
function canvasOf(w, h, fn, ratio = 2) { const cv = document.createElement("canvas"); cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio); const ctx = cv.getContext("2d"); ctx.scale(ratio, ratio); const p = new Painter(ctx); fn(p, w, h); return cv; }
const _URLS = new Map();
function iconURL(key, w, h, fn) { if (!_URLS.has(key)) _URLS.set(key, canvasOf(w, h, fn).toDataURL()); return _URLS.get(key); }
const capIconURL = name => iconURL("cap:" + name, 58, 42, (p, W, H) => { const [P] = capGeometry(name), path = profilePath(P.points, 0, 0, 1, P.height / .36), r = path.bounds();
  const s = Math.min((W - 8) / r.w, (H - 8) / r.h); p.c.translate(W / 2, H / 2 + r.h * s / 2 - (r.y + r.h) * s); p.c.scale(s, s); p.setBrush("#D2AE7E"); p.setPen(INK, 1.7 / s, "round", "round"); p.drawPath(path); });
const stipeIconURL = name => iconURL("stipe:" + name, 58, 42, (p, W, H) => { const G = H * .5, path = stipeOutline(stipePoints(name, 60, .25), W / 2, G, 5.2);
  p.setPen(null); p.setBrush("#A67D56"); p.drawRect(0, G, W, H - G); p.ink(1.2); p.ln(0, G, W, G); p.setBrush("#EFE6CF"); p.ink(1.2); p.drawPath(path); });
const soilIconURL = kind => iconURL("soil:" + kind, 16, 16, (p, W, H) => { const c = new QP().ellipse(W / 2, H / 2, (W - 2) / 2, (H - 2) / 2); p.save(); p.clip(c); drawSoil(p, kind, W, H); p.restore(); p.setPen("#6E5E40", 1); p.setBrush(null); p.drawPath(c); });
const soilTextureURL = (kind, W, H) => iconURL(`soilt:${kind}:${W}x${H}`, W, H, (p) => drawSoil(p, kind, W, H));
const ghostURL = (s, alpha = 90) => iconURL(`ghost:${s}:${alpha}`, s, s, p => drawGhost(p, s / 2, s * .42, s * .3, alpha));
const SCENES = { cap: drawCap, stipe: drawStipe };
