"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — le formulaire d'observation (le même pour Identifier, Enregistrer et Base de données) et ses éléments de saisie.
// =====================================================================================================================
const DIALS = new Set(D.DIALS), WIDE = new Set(D.WIDE), CENTER_LAST = new Set(D.CENTER_LAST), PLATE_ROW = new Set(D.PLATE_ROW);
const blockColors = bid => { const c = D.BLOCK_COLORS[bid]; return { c, soft: mix(c, "#FFFFFF", .86), dark: mix(c, "#000000", .28), d2: mix(c, "#000000", .2) }; };

const CHIP_RO = new ResizeObserver(es => { for (const e of es) { const g = e.target._group; if (g) g._fit(e.contentRect.width); } });
// ---- Pastilles (choix fermé ; un second appui sur la pastille active la désélectionne ; appui long : aide) ----
class ChipGroup {
  constructor(key, opts, blk) {
    this.key = key; this.opts = [...opts]; this.idx = -1; this.blk = blk; this.onchange = null; this.el = h("div", { class: "chips" }); this.el._group = this; this._build();
  }
  _icons() { const k = this.key;
    if (k === "chap_forme") return [Object.fromEntries(this.opts.map(o => [o, ["img", capIconURL(o)]])), "under"];
    if (k === "pied_geometrie") return [Object.fromEntries(this.opts.map(o => [o, ["img", stipeIconURL(o)]])), "under"];
    if (k === "sol_nature") return [Object.fromEntries(this.opts.filter(o => D.SOILS.includes(o)).map(o => [o, ["soil", soilIconURL(o)]])), "beside"];
    if (D.DOT_COLORS[k]) return [Object.fromEntries(Object.entries(D.DOT_COLORS[k]).map(([o, c]) => [o, ["dot", c]])), "beside"]; return [{}, "under"]; }
  _build() {
    this.el.innerHTML = ""; const n = this.opts.length, longest = Math.max(1, ...this.opts.map(o => o.length)), [icons, pos] = this._icons(), center = CENTER_LAST.has(this.key), span = center ? 2 : 1;
    let cols; if (Object.keys(icons).length && pos === "under") cols = Math.min(n, n > 8 ? 5 : 4); else { const mx = longest <= 13 ? 5 : longest <= 17 ? 4 : 3, rows = Math.ceil(n / mx); cols = Math.ceil(n / rows); }
    // v1.4 : largeur minimale d'une pastille ; le nombre de colonnes est réduit si la colonne des champs est étroite (voir _fit)
    this.maxCols = cols; this.minW = Object.keys(icons).length && pos === "under" ? 84 : Math.min(150, 34 + longest * 7.4 + (Object.keys(icons).length || Object.keys(D.EMOJI[this.key] || {}).length ? 22 : 0));
    const bc = blockColors(this.blk), tints = D.DOT_COLORS[this.key] || D.TINT_ONLY[this.key] || {}, emoji = D.EMOJI[this.key] || {}, help = D.HELP[this.key] || {};
    this.el.style.setProperty("--bc", bc.c); this.el.style.setProperty("--bcd", bc.d2); this.el.style.setProperty("--bs", bc.soft); this.el.style.setProperty("--bk", bc.dark);
    this.btns = this.opts.map((o, i) => {
      const ic = icons[o], b = h("button", { class: "chip" + (ic && pos === "under" ? " under ico" : "") + (ic && pos === "beside" ? " ico" : "") + (tints[o] ? " tint" : "") + (ic && ic[0] === "soil" ? " tex" : ""), type: "button" });
      if (ic && ic[0] === "img") b.append(h("img", { class: "ci", src: ic[1], alt: "" })); else if (ic && ic[0] === "soil") b.append(h("img", { class: "cs", src: ic[1], alt: "" })); else if (ic && ic[0] === "dot") b.append(h("span", { class: "dotc", style: { background: ic[1], boxShadow: `inset 0 0 0 1.2px ${css(darker(ic[1], 140))}` } }));
      b.append(h("span", { class: "tl" }, (emoji[o] ? emoji[o] + " " : "") + o));
      if (tints[o]) { const t = tints[o]; b.style.setProperty("--tbg", mix(t, "#FFFFFF", .62)); b.style.setProperty("--tbd", mix(t, "#000000", .22)); b.style.setProperty("--tfg", mix(t, "#000000", .62)); }
      if (ic && ic[0] === "soil") b.dataset.tex = soilTextureURL(o, 140, 42);
      b.addEventListener("click", () => { if (!this.enabled) return; this.setIndex(this.idx === i ? -1 : i, true); });
      if (help[o]) longPress(b, () => bubble(b, help[o])); return b; });
    this.el.append(...this.btns); this.enabled = true; this._paint(); this.cols = 0; this._place(cols); CHIP_RO.observe(this.el);
  }
  _fit(w) { if (w > 0) this._place(Math.max(1, Math.min(this.maxCols, Math.floor((w + 7) / (this.minW + 7))))); }
  _place(cols) {                                                                         // répartit les pastilles sur « cols » colonnes (dernière ligne centrée si demandé)
    if (cols === this.cols) return; this.cols = cols; const n = this.btns.length, center = CENTER_LAST.has(this.key), span = center ? 2 : 1, rows = Math.ceil(n / cols);
    this.el.style.gridTemplateColumns = `repeat(${cols * span}, minmax(0, 1fr))`;
    this.btns.forEach((b, i) => { const row = Math.floor(i / cols), col = i % cols, off = center && row === rows - 1 ? cols - (n - cols * (rows - 1)) : 0; b.style.gridColumn = `${col * span + off + 1} / span ${span}`; }); }
  _paint() { this.btns.forEach((b, i) => { b.classList.toggle("on", i === this.idx); if (b.dataset.tex) b.style.backgroundImage = i === this.idx ? `url(${b.dataset.tex})` : ""; }); }
  get() { return this.idx >= 0 ? this.opts[this.idx] : ""; }
  setIndex(i, user = false) { if (i !== this.idx) { this.idx = i; this._paint(); if (this.onchange) this.onchange(user); } }
  set(t) { t = t || ""; if (t && !this.opts.includes(t)) { this.opts.push(t); this._build(); } this.setIndex(t ? this.opts.indexOf(t) : -1); }
  clear() { this.setIndex(-1); }
  setEnabled(on) { this.enabled = on; this.el.classList.toggle("dis", !on); this.btns.forEach(b => b.disabled = !on); }
}

// ---- Roues : période de l'année (12 secteurs) et heure (24 secteurs) ----
class Dial {
  constructor(kind) {
    this.kind = kind; this.idx = -1; this.hover = -1; this.R = 108; this.r = 60; this.onchange = null; this.enabled = true; this.N = kind === "saison" ? 12 : 24;
    this.cv = h("canvas", { width: 480, height: 480, style: { width: "100%", maxWidth: "240px", aspectRatio: "1" } }); this.big = h("div", { class: "big" }); this.sub = h("div", { class: "sub" });
    this.el = h("div", { class: "dials" }, this.cv, this.big, this.sub);
    let drag = false;
    this.cv.addEventListener("pointerdown", e => { if (!this.enabled) return; const i = this._hit(e); if (i < 0) return; this.idx = i === this.idx && this.kind === "saison" ? -1 : (i === this.idx ? -1 : i);
      drag = this.kind === "heure" && this.idx >= 0; this.cv.setPointerCapture(e.pointerId); this._changed(); });
    this.cv.addEventListener("pointermove", e => { if (!drag) return; const i = this._hit(e); if (i >= 0 && i !== this.idx) { this.idx = i; this._changed(); } });
    this.cv.addEventListener("pointerup", () => drag = false); this.cv.addEventListener("pointercancel", () => drag = false); this.paint();
  }
  _hit(e) { const r = this.cv.getBoundingClientRect(), s = 240 / (r.width || 240), dx = (e.clientX - r.left) * s - 120, dy = (e.clientY - r.top) * s - 120, d = Math.hypot(dx, dy); if (!(this.r - 2 <= d && d <= this.R + 12)) return -1;
    const th = ((Math.atan2(dx, -dy) * 180 / Math.PI) % 360 + 360) % 360;
    return this.kind === "saison" ? ((Math.floor(((th + 15) % 360) / 30) - 2) % 12 + 12) % 12 : ((Math.floor(((th + 7.5) % 360) / 15) - 12) % 24 + 24) % 24; }
  _changed() { this.paint(); if (this.onchange) this.onchange(true); }
  _sector(p, i, R, r) { const N = this.N, step = 360 / N, a = (this.kind === "saison" ? ((i + 2) % 12) * 30 - 15 : ((i + 12) % 24) * 15 - 7.5), rad = x => (x - 90) * Math.PI / 180;
    const q = new Path2D(); q.arc(120, 120, R, rad(a), rad(a + step)); q.arc(120, 120, r, rad(a + step), rad(a), true); q.closePath(); return q; }
  _color(i) { if (this.kind === "heure") return C(hourColor(i + .5)); const c = C(D.SEASON_UI[Math.floor(i / 3)][2]); return [lighter(c, 124), c, darker(c, 118)][i % 3]; }
  paint() {
    const ctx = this.cv.getContext("2d"); ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, 240, 240); const p = new Painter(ctx);
    p.setPen(null); p.setBrush(D.PANEL); p.drawEllipse(120, 120, this.R + 14, this.R + 14);
    const order = [...Array(this.N).keys()].filter(k => k !== this.idx).concat(this.idx >= 0 ? [this.idx] : []);
    for (const i of order) { const sel = i === this.idx, R = this.R + (sel ? 10 : i === this.hover ? 4 : 0); let col = C(this._color(i)).slice(); if (this.idx >= 0 && !sel) col[3] = this.kind === "saison" ? 140 : 150;
      p.setPen(sel ? "#FFFFFF" : D.CARD, sel ? 3 : (this.kind === "saison" ? 2.5 : 2)); p.setBrush(col); p.drawPath(this._sector(p, i, R, this.r));
      const th = (this.kind === "saison" ? ((i + 2) % 12) * 30 : ((i + 12) % 24) * 15) * Math.PI / 180, mid = (R + this.r) / 2, x = 120 + mid * Math.sin(th), y = 120 - mid * Math.cos(th);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (this.kind === "saison") { const milieu = i % 3 === 1; ctx.font = `${milieu ? 400 : 700} ${milieu ? 17 : 12}px ${getComputedStyle(document.body).fontFamily}`; ctx.fillStyle = `rgba(52,47,34,${milieu ? 1 : .69})`;
        ctx.fillText(milieu ? D.SEASON_UI[Math.floor(i / 3)][1] : D.MONTH_INI[i], x, y); }
      else if ([0, 6, 12, 18].includes(i)) { ctx.font = `15px ${getComputedStyle(document.body).fontFamily}`; ctx.fillStyle = D.TEXT; ctx.fillText(D.HOUR_EMOJI[hourPeriod(i)], x, y); }
      else if (i % 3 === 0) { ctx.font = `700 11px ${getComputedStyle(document.body).fontFamily}`; ctx.fillStyle = lightness(col) < 150 ? "#FFFFFF" : "rgba(52,47,34,.78)"; ctx.fillText(String(i), x, y); } }
    p.setPen(D.LINE, 1.2); p.setBrush(D.CARD); p.drawEllipse(120, 120, this.r - 8, this.r - 8); const ff = getComputedStyle(document.body).fontFamily;
    if (this.idx >= 0) { const i = this.idx; ctx.fillStyle = D.TEXT;
      if (this.kind === "saison") { ctx.font = `30px ${ff}`; ctx.fillText(D.SEASON_UI[Math.floor(i / 3)][1], 120, 99); ctx.font = `700 14px ${ff}`; ctx.fillText(D.PARTS[i % 3], 120, 127); ctx.font = `12px ${ff}`; ctx.fillStyle = D.MUTED; ctx.fillText(D.SEASON_UI[Math.floor(i / 3)][0].toLowerCase(), 120, 143); }
      else { ctx.font = `26px ${ff}`; ctx.fillText(D.HOUR_EMOJI[hourPeriod(i)], 120, 96); ctx.font = `700 18px ${ff}`; ctx.fillText(hourName(i), 120, 125); ctx.font = `12px ${ff}`; ctx.fillStyle = D.MUTED; ctx.fillText(hourPeriod(i), 120, 144); } }
    else { ctx.fillStyle = "#CFC6AE"; ctx.font = `28px ${ff}`; ctx.fillText(this.kind === "saison" ? "↻" : "◔", 120, 106); ctx.font = `12px ${ff}`; ctx.fillStyle = D.MUTED;
      ctx.fillText(this.kind === "saison" ? "Choisir une" : "Choisir une", 120, 130); ctx.fillText(this.kind === "saison" ? "période" : "heure", 120, 145); }
    const i = this.idx;
    if (this.kind === "saison") { this.big.textContent = i >= 0 ? `${D.SEASON_UI[Math.floor(i / 3)][1]}  ${seasonName(i)}` : "Aucune période"; this.sub.textContent = i >= 0 ? `≈ ${D.MONTHS[i]}  ·  hémisphère nord` : "Appui sur la roue  ·  second appui sur le même secteur : effacer"; }
    else { this.big.textContent = i >= 0 ? `${D.HOUR_EMOJI[hourPeriod(i)]}  ${hourName(i)}  ·  ${hourPeriod(i)}` : "Aucune heure"; this.sub.textContent = i >= 0 ? "Heure approximative  ·  appui ou glissé sur la roue" : "Midi en haut, minuit en bas  ·  second appui : effacer"; }
  }
  get() { return this.kind === "saison" ? seasonName(this.idx) : hourName(this.idx); }
  set(t) { this.idx = this.kind === "saison" ? seasonIndex(t) : hourIndex(t); this.paint(); }
  clear() { this.idx = -1; this.paint(); }
  setEnabled(on) { this.enabled = on; this.el.style.opacity = on ? "" : ".5"; }
}

// ---- Couleur : palette + couleur libre ----
class ColorField {
  constructor(ph) { this.value = ""; this.onchange = null; this.sw = h("span", { class: "sw" }); this.t = h("span", { class: "muted" }, ph); this.ph = ph;
    this.el = h("div", { class: "colf", onclick: () => this.enabled && this.pick() }, this.sw, this.t); this.enabled = true; }
  async pick() {
    const custom = h("input", { type: "color", value: this.value || "#B98B5E", style: { width: "56px", height: "40px", border: "none", background: "none" } }); let chosen = null;
    const pal = h("div", { class: "palette" }, Object.entries(D.NAMED_COLORS).map(([n, hx]) => h("button", { title: n, style: { background: hx }, onclick: () => { chosen = hx; document.querySelector(".modal-bg .btns .btn:last-child").click(); } })));
    const body = h("div", { style: { display: "flex", flexDirection: "column", gap: "14px" } }, pal, h("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, custom, h("span", { class: "muted" }, "Autre couleur : touchez le carré, puis « Valider »")));
    const i = await ask("Couleur", body, [{ text: "Aucune", ghost: true }, { text: "Annuler", ghost: true }, { text: "Valider" }]);
    if (i === 0) this.set("", true); else if (i === 2) this.set(chosen || custom.value.toUpperCase(), true);
  }
  set(hx, user = false) { const old = this.value; this.value = hx ? hx.toUpperCase() : ""; const n = colorName(this.value);
    this.sw.style.background = this.value || ""; this.sw.classList.toggle("set", !!this.value); this.t.className = this.value ? "" : "muted";
    this.t.textContent = !this.value ? this.ph : D.NAMED_COLORS[n] === this.value ? n : `${this.value}  ·  ≈ ${n}`; if (old !== this.value && this.onchange) this.onchange(user); }
  get() { return this.value; } clear() { this.set(""); }
  setEnabled(on) { this.enabled = on; this.el.classList.toggle("dis", !on); }
}

// ---- Texte libre avec suggestions (liste ouverte, plusieurs valeurs séparées par des virgules, nombres, GPS) ----
class TextField {
  constructor(kind, ph, items = () => []) {
    this.kind = kind; this.items = items; this.onchange = null; this.enabled = true;
    this.inp = h("input", { class: "txt", type: "text", placeholder: ph, autocomplete: "off", autocapitalize: kind === "gps" || kind === "n" ? "off" : "sentences", inputmode: kind === "n" ? "decimal" : null, enterkeyhint: "done" });
    this.inp.addEventListener("input", () => { this._sugg(); if (this.onchange) this.onchange(true); });
    this.inp.addEventListener("focus", () => this._sugg()); this.inp.addEventListener("blur", () => setTimeout(() => this._close(), 180));
    if (kind === "gps") { const b = h("button", { class: "btn mini", type: "button", title: "Position actuelle de l'iPad", onclick: () => this.locate() }, icon("pin"), "Ma position"); this.el = h("div", { class: "gpsrow" }, this.inp, b); this.gb = b; }
    else this.el = this.inp;
  }
  locate(quiet = false) {                                                             // quiet (v1.4) : remplissage automatique, sans message de recherche ni d'erreur
    if (!navigator.geolocation) { if (!quiet) toast("La localisation n'est pas disponible sur cet appareil."); return Promise.resolve(false); }
    if (!quiet) toast("Recherche de la position…");
    return new Promise(ok => navigator.geolocation.getCurrentPosition(p => { if (quiet && this.get().trim()) return ok(true); this.set(`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`); if (this.onchange) this.onchange(true);
        toast(quiet ? `📍 Position de l'observation ajoutée (précision ≈ ${Math.round(p.coords.accuracy)} m).` : `Position trouvée (précision ≈ ${Math.round(p.coords.accuracy)} m).`); ok(true); },
      e => { if (e.code === 1) { if (!quiet) Geo.deniedHelp(); } else if (!quiet) toast("Position introuvable : " + e.message); ok(e.code === 1 ? "denied" : false); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 })); }
  _sugg() {
    if (!["e", "m"].includes(this.kind) || !this.enabled) return; const all = this.items(); if (!all.length) return this._close();
    const cur = this.kind === "m" ? this.inp.value.split(",").pop().trim() : this.inp.value.trim(), q = cf(cur);
    const help = D.HELP[this.key] || {}; const list = all.filter(o => !q || cf(o).includes(q)).filter(o => cf(o) !== q).slice(0, 40); if (!list.length) return this._close();
    if (!this.box) { this.box = h("div", { class: "sugg" }); document.body.append(this.box); }
    this.box.innerHTML = ""; for (const o of list) this.box.append(h("div", { onpointerdown: e => { e.preventDefault(); this._choose(o); } }, o, help[o] ? h("div", { class: "muted small" }, help[o]) : null));
    const r = this.inp.getBoundingClientRect(); Object.assign(this.box.style, { left: r.left + "px", top: (r.bottom + 4) + "px", width: Math.max(r.width, 240) + "px", maxHeight: Math.min(260, innerHeight - r.bottom - 20) + "px" });
  }
  _choose(o) { if (this.kind === "m") { const parts = this.inp.value.split(","); parts.pop(); this.inp.value = (parts.length ? parts.map(s => s.trim()).filter(Boolean).join(", ") + ", " : "") + o; } else this.inp.value = o;
    this._close(); if (this.onchange) this.onchange(true); }
  _close() { if (this.box) { this.box.remove(); this.box = null; } }
  get() { return this.inp.value; } set(v) { this.inp.value = v == null ? "" : String(v); } clear() { this.inp.value = ""; }
  setEnabled(on) { this.enabled = on; this.inp.disabled = !on; if (this.gb) this.gb.disabled = !on; }
  setBad(b) { this.inp.classList.toggle("bad", !!b); }
}

// ---- Photos de l'observation ----
class Photos {
  constructor() { this.files = []; this.onchange = null; this.grid = h("div", { class: "thumbs hidden" });
    this.drop = h("div", { class: "drop", onclick: () => this.addDialog() }, "🖼   Ajouter des photos  ·  appareil photo ou photothèque");
    this.el = h("div", {}, this.grid, this.drop);
    this.el.addEventListener("dragover", e => e.preventDefault()); this.el.addEventListener("drop", e => { e.preventDefault(); const fs = [...e.dataTransfer.files].filter(f => f.type.startsWith("image/")); if (fs.length) this.add(fs); }); }
  async addDialog() { const fs = await pickFile("image/*", true); if (fs.length) this.add(fs); }
  async add(files) { let bad = 0; toast(`Ajout de ${files.length} photo${plural(files.length)}…`, 1500);
    for (const f of files) { const n = await Store.importImage(f); if (n) this.files.push(n); else bad++; } this._rebuild(); if (this.onchange) this.onchange(true);
    if (bad) info("Image illisible", `${bad} fichier${plural(bad)} n'${bad > 1 ? "ont" : "a"} pas pu être lu${plural(bad)} comme une image.`); }
  _rebuild() { this.grid.innerHTML = ""; this.grid.classList.toggle("hidden", !this.files.length);
    this.files.forEach(n => { const im = h("img", { alt: "" }); Store.thumbURL(n, 104).then(u => { if (u) im.src = u; });
      this.grid.append(h("div", { class: "thumb", onclick: () => Viewer.open(this.files.map(f => [f, null, "Photo de l'observation", "", true]), this.files.indexOf(n)) }, im,
        h("button", { class: "x", type: "button", onclick: e => { e.stopPropagation(); this.files = this.files.filter(f => f !== n); this._rebuild(); if (this.onchange) this.onchange(true); } }, "✕"))); }); }
  get() { return this.files.length ? JSON.stringify(this.files) : ""; } set(t) { this.files = galleryList(t); this._rebuild(); } clear() { this.set(""); }
  setEnabled(on) { this.el.style.pointerEvents = on ? "" : "none"; this.el.style.opacity = on ? "" : ".5"; }
}
class Notes { constructor(ph) { this.onchange = null; this.el = h("textarea", { class: "txt", placeholder: ph, rows: 6, style: { minHeight: "150px", resize: "vertical" } }); this.el.addEventListener("input", () => this.onchange && this.onchange(true)); }
  get() { return this.el.value; } set(t) { this.el.value = t || ""; } clear() { this.el.value = ""; } setEnabled(on) { this.el.disabled = !on; } }

// ---- Illustrations d'un bloc ----
const ZONE_KEYED = {
  volve: st => st.volve === "Absente" ? "absente" : st.volve === "Présente" ? (slug(st.volve_forme || "") || "presente") : null,
  anneau: st => st.anneau === "Absent" ? "absent" : st.anneau === "Présent" ? (slug(st.anneau_forme || "") || "present") : null,
  voile: st => slug(st.voile_partiel || "") || null, bourrelets: st => slug(st.anneau_bourrelets || "") || null };
const _sceneCache = new Map();
class ImageZone {
  constructor(bid, linked, shape, title, scene) {
    this.bid = bid; this.linked = linked; this.shape = shape; this.scene = scene; this.value = null; const [W, H] = D.ZONE_SIZES[shape]; this.W = W; this.H = H;
    this.folder = `${bid}/${scene || (typeof linked === "string" ? linked : "")}`;
    this.cv = h("canvas", { width: W * 2, height: H * 2, style: { width: "100%", maxWidth: W + "px", aspectRatio: `${W} / ${H}` } }); this.cap = h("div", { class: "zc" });
    this.cv.addEventListener("click", () => this.menu()); this.el = h("div", { class: "zone" }, title ? h("div", { class: "zt" }, title) : null, this.cv, this.cap); this.reset(); }
  reset() { this.scene ? this.showScene({}) : this.showValue(null); }
  _src(value) { const s = slug(value || ""); return UserImg.url(`img:${this.folder}:${s}`) || ((ASSETS[this.folder] || {})[s]) || null; }
  _user(value) { return !!UserImg.url(`img:${this.folder}:${slug(value || "")}`); }
  _ctx() { const ctx = this.cv.getContext("2d"); ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, this.W, this.H); return ctx; }
  _frame(p, dashed) { const W = this.W, H = this.H; p.setBrush(null); if (dashed) p.setPen("#DDD3BC", 1.5, "square", "bevel", [4, 4]); else p.setPen(D.LINE, 1.5);
    if (this.shape === "circle") p.drawEllipse(W / 2, H / 2, (W - 2) / 2, (H - 2) / 2); else p.drawRoundedRect(.75, .75, W - 1.5, H - 1.5, 14); }
  _clipPath() { return this.shape === "circle" ? new QP().ellipse(this.W / 2, this.H / 2, (this.W - 2) / 2, (this.H - 2) / 2) : new QP().rrect(0, 0, this.W, this.H, 14); }
  _empty(text) { const ctx = this._ctx(), p = new Painter(ctx), W = this.W, H = this.H; p.save(); p.clip(this._clipPath()); p.fillRect(0, 0, W, H, "#FBF7EC"); p.restore(); this._frame(p, true);
    drawGhost(p, W / 2, H * .4, Math.min(W, H) * .15); ctx.fillStyle = D.MUTED; ctx.font = `12px ${getComputedStyle(document.body).fontFamily}`; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(text, W / 2, H * .68, W - 32); }
  async _image(src) { const tok = this._tok = {}; const im = await loadImg(src); if (this._tok !== tok) return; if (!im) return this._empty(this.value || "Aperçu");
    const ctx = this._ctx(), p = new Painter(ctx), W = this.W, H = this.H, s = Math.max(W / im.width, H / im.height), w = im.width * s, hh = im.height * s;
    p.save(); p.clip(this._clipPath()); p.fillRect(0, 0, W, H, "#FBF7EC"); ctx.drawImage(im, (W - w) / 2, (H - hh) / 2, w, hh); p.restore(); this._frame(p, false); }
  showValue(value, key = null) { this.value = value || null; this._key = key; this._tok = null;
    const src = value ? this._src(value) : null; if (src) this._image(src); else this._empty(value || "Aperçu");
    this.cap.textContent = !value ? "Choisissez une valeur" : this.scene ? value : value + "\nappui : changer l'image"; }
  showScene(st) {
    st = Object.fromEntries(Object.entries(st).filter(([k, v]) => v && (FIELDS[k][2] !== "n" || sceneNum({ [k]: v }, k) !== null)));
    if (!Object.keys(st).length || (SCENES[this.scene] && Object.entries(st).every(([k, v]) => D.DEFAULTS[k] === v))) return this.showValue(null);
    if (ZONE_KEYED[this.scene]) return this.showKeyed(st);
    this.value = null; this._tok = null; const key = this.scene + JSON.stringify(Object.entries(st).sort()); let cv = _sceneCache.get(key);
    if (!cv) { cv = canvasOf(this.W, this.H, (p, W, H) => { p.save(); p.clip(new QP().rrect(0, 0, W, H, 14)); SCENES[this.scene](p, W, H, st); p.restore(); }); _sceneCache.set(key, cv); if (_sceneCache.size > 96) _sceneCache.delete(_sceneCache.keys().next().value); }
    const ctx = this._ctx(); ctx.drawImage(cv, 0, 0, this.W, this.H); this._frame(new Painter(ctx), false);
    this.cap.textContent = Object.entries(st).map(([k, v]) => FIELDS[k][2] === "col" ? colorName(colorHex(v)) : FIELDS[k][2] === "n" ? `${({ pied_hauteur: "H", pied_diametre: "Ø" })[k] || ""} ${v} cm`.trim() : v).join(" · "); }
  showKeyed(st) {
    const key = ZONE_KEYED[this.scene](st); if (!key) return this.showValue(null);
    const vals = this.linked.map(k => st[k]).filter(Boolean);
    if (vals.every(v => NONE_WORDS.has(cf(v)))) { this.showValue(null); this.cap.textContent = vals.join(" · "); return; }
    this.value = key; this._key = null; const src = this._src(key); if (src) this._image(src); else this._empty(vals.join(" · "));
    this.cap.textContent = vals.join(" · ") + "\n" + (this._user(key) ? "votre image" : "appui : mettre votre image"); }
  editable() { return !!this.value && (!this.scene || ZONE_KEYED[this.scene]); }
  async menu() {
    if (!this.editable()) return; const has = this._user(this.value);
    const i = await ask("Illustration", `« ${this.value} » : choisir une photo ou un dessin pour cette valeur (il remplace l'illustration fournie, sur cet iPad).`, [{ text: "Annuler", ghost: true }].concat(has ? [{ text: "Retirer mon image", danger: true }] : []).concat([{ text: "Choisir une image…" }]));
    if (i < 1) return; const k = `img:${this.folder}:${slug(this.value)}`;
    if (has && i === 1) { await UserImg.set(k, null); } else { const [f] = await pickFile("image/*"); if (!f) return; const b = await UserImg.fromFile(f); if (b) await UserImg.set(k, b); }
    this.redraw && this.redraw();
  }
}

// ---- Le formulaire ----
// ---- v1.4 : menu des sections repliable (réduit aux icônes ; mémorisé sur les grands écrans ; sur écran étroit, il s'ouvre par-dessus le formulaire) ----
const NAV_KEY = "anatomyco_menu", narrowNav = () => innerWidth < 1000;
function setNavRail(rail, user = false) {
  document.body.classList.toggle("navrail", rail); document.body.classList.toggle("navfloat", !rail && narrowNav());
  if (user && !narrowNav()) try { localStorage.setItem(NAV_KEY, rail ? "rail" : "open"); } catch (e) {} }
function initNavRail() { let pref = null; try { pref = localStorage.getItem(NAV_KEY); } catch (e) {} setNavRail(narrowNav() ? true : pref === "rail"); }
let _navW = innerWidth; addEventListener("resize", () => { if ((innerWidth < 1000) !== (_navW < 1000)) initNavRail(); _navW = innerWidth; });
initNavRail();
class Form {
  constructor(exclude = new Set(), side = true) {
    this.w = {}; this.lab = {}; this.cells = {}; this.zones = {}; this.cards = []; this.counts = {}; this.err = {}; this._busy = true; this._valid = true; this._locked = false; this.listeners = { edited: [], valid: [], count: [] };
    this.blocks = D.BLOCKS.map(([b, t, fl]) => [b, t, fl.filter(f => !exclude.has(f[0]))]);
    this.nav = h("div", { class: "nav" }); this.sumLbl = h("div", { class: "muted" }); this.sumBar = h("i", { style: { width: "0%" } });
    this.navTog = h("button", { class: "navtog", type: "button", onclick: () => setNavRail(!document.body.classList.contains("navrail"), true) }, h("span", { class: "chev" }), h("span", { class: "lbl" }, "Sections"));
    this.side = h("div", { class: "side" + (side ? "" : " hidden") }, this.navTog, this.nav, h("div", { class: "card sumbox" }, this.sumLbl, h("div", { class: "pbar" }, this.sumBar)));
    this.plates = {}; this.zoneOf = {};
    this.body = h("div", { class: "blocks" }); this.scroll = h("div", { class: "scroll" }, this.body); this.el = h("div", { class: "form" }, this.side, this.scroll);
    this.navItems = [];
    this.blocks.forEach(([bid, title, fields], bi) => {
      const bc = blockColors(bid), nm = title.split("·")[1].trim(), sub = title.split("·")[0].trim() + (fields.every(f => ["img", "txt"].includes(f[2])) ? "" : `  ·  ${fields.length} critère${plural(fields.length)}`);
      const badge = h("div", { class: "badge", style: { background: bc.soft } }); this._badge(badge, bid, 48);
      const cnt = h("div", { class: "count", style: { background: bc.soft, color: bc.dark } }); this.counts[bid] = cnt;
      const grid = h("div", { class: "fields" }), bbody = h("div", { class: "bbody" }, grid);
      const card = h("div", { class: "card block", "data-b": bid }, h("div", { class: "bhead" }, badge, h("div", {}, h("div", { class: "btitle" }, nm), h("div", { class: "bsub" }, sub), h("div", { class: "accentbar", style: { background: bc.c } })), cnt), bbody);
      this.cards.push(card);
      for (const [key, label, kind, opts, ph] of fields) {
        let w;
        if (key === "saison" || key === "heure") w = new Dial(key);
        else if (kind === "c") w = new ChipGroup(key, opts, bid);
        else if (kind === "e") { w = new TextField("e", ph, () => this._suggest(key)); w.key = key; }
        else if (kind === "m") { w = new TextField("m", ph, () => this._suggest(key)); w.key = key; }
        else if (kind === "img") w = new Photos(); else if (kind === "txt") w = new Notes(ph); else if (kind === "col") w = new ColorField(ph);
        else w = new TextField(kind, ph);
        w.onchange = user => this.onChange(key, user); this.w[key] = w;
        const lab = h("div", { class: "flabel", onclick: () => helpSheet(key) }, label, (D.FIELD_HELP[key] || D.HELP[key]) ? h("span", { class: "q" }, "?") : null); this.lab[key] = lab;
        const errEl = h("div", { class: "muted hidden", style: { color: D.RED, marginTop: "4px" } }); this.err[key] = errEl;
        const wide = WIDE.has(key) || ["m", "img", "txt"].includes(kind) || (kind === "c" && opts.length > 3 && !DIALS.has(key));
        const cell = h("div", { class: "cell" + (wide ? " wide" : "") }, lab, w.el, errEl); this.cells[key] = cell;
        if (key === "saison" || key === "heure") { let row = grid.querySelector(".dialrow"); if (!row) grid.append(row = h("div", { class: "dialrow" })); row.append(cell); }   // v1.4 : les deux roues côte à côte
        else grid.append(cell);
      }
      if (D.IMAGES[bid]) {
        const plate = h("div", { class: "plate", style: { background: mix(D.PANEL, bc.c, .08), border: `1px solid ${mix(D.LINE, bc.c, .3)}`, "--bc": bc.c } }), stage = h("div", { class: "stage" }); this.zones[bid] = [];
        D.IMAGES[bid].forEach(([linked, shape, ztitle, scene], zi) => { const z = new ImageZone(bid, linked, shape, ztitle, scene); z.redraw = () => this._zonesFor(Array.isArray(linked) ? linked[0] : linked, true);
          this.zones[bid].push(z); stage.append(z.el); for (const k of [].concat(linked)) this.zoneOf[k] = [bid, zi]; });
        const zs = this.zones[bid], P = this.plates[bid] = { plate, cur: -1, manual: 0, dots: [] };
        if (zs.length > 1) {
          P.dots = zs.map((z, i) => h("button", { class: "zdot", type: "button", "aria-label": D.IMAGES[bid][i][2], onclick: () => this.showZone(bid, i, true) }));
          plate.append(h("div", { class: "zpager" }, h("button", { class: "zarrow", type: "button", "aria-label": "Illustration précédente", onclick: () => this._stepZone(bid, -1) }, "‹"),
            h("div", { class: "zdots" }, P.dots), h("button", { class: "zarrow", type: "button", "aria-label": "Illustration suivante", onclick: () => this._stepZone(bid, 1) }, "›")));
          let x0 = null; stage.addEventListener("touchstart", e => x0 = e.touches[0].clientX, { passive: true });          // balayage horizontal : illustration suivante / précédente
          stage.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) this._stepZone(bid, dx < 0 ? 1 : -1); }, { passive: true });
        }
        plate.append(stage); bbody.classList.add("withplate"); bbody.append(plate); this.showZone(bid, 0);
      }
      this.body.append(card);
      const it = h("div", { class: "navi", style: { "--c": bc.c }, onclick: () => this.goto(bi) }, h("div", { class: "ic", style: { background: bc.soft } }), h("div", { class: "tt" }, h("div", { class: "nm" }, nm), h("div", { class: "tr" }, h("div", { class: "track" }, h("i", { style: { width: "0%" } })), h("span", { class: "n" }, `0/${fields.length}`))));
      this._badge(it.firstChild, bid, 32); this.navItems.push(it); this.nav.append(it);
    });
    this.scroll.addEventListener("scroll", () => { if (!this._raf) this._raf = requestAnimationFrame(() => { this._raf = 0; this._spy(); this._follow(); }); }, { passive: true }); Bus.on("userimg", () => { this.blocks.forEach(([bid], i) => { this._badge(this.cards[i].querySelector(".badge"), bid, 48); this._badge(this.navItems[i].firstChild, bid, 32); }); this.refreshZones(); });
    this._busy = false; this.clear(); this._setNav(0);
  }
  // ---- v1.4 : l'illustration affichée suit le champ en cours (modifié, ou à hauteur de lecture pendant le défilement) ----
  _visibleZones(bid) { return this.zones[bid].map((z, i) => i).filter(i => !this.zones[bid][i].el.classList.contains("hidden")); }
  showZone(bid, i, manual = false) { const P = this.plates[bid]; if (!P) return; const vis = this._visibleZones(bid); if (!vis.length) return;
    if (!vis.includes(i)) i = vis.find(j => j > i) ?? vis[vis.length - 1]; if (manual) P.manual = Date.now(); if (i === P.cur) return; P.cur = i;
    this.zones[bid].forEach((z, j) => z.el.classList.toggle("off", j !== i)); P.dots.forEach((d, j) => { d.classList.toggle("on", j === i); d.classList.toggle("hidden", !vis.includes(j)); }); }
  _stepZone(bid, d) { const P = this.plates[bid], vis = this._visibleZones(bid); if (!vis.length) return; const k = vis.indexOf(P.cur); this.showZone(bid, vis[((k < 0 ? 0 : k + d) % vis.length + vis.length) % vis.length], true); }
  _syncPlates() { for (const bid in this.plates) { const P = this.plates[bid], c = P.cur; P.cur = -1; this.showZone(bid, c < 0 ? 0 : c); } }
  _follow() {                                                                            // pendant le défilement : illustration du dernier champ illustré passé sous la ligne de lecture
    const top = this.scroll.getBoundingClientRect().top, line = top + this.scroll.clientHeight * .38, now = Date.now();
    for (const bid in this.plates) { const P = this.plates[bid]; if (this.zones[bid].length < 2 || now - P.manual < 2500) continue;
      const card = this.cards[this.blocks.findIndex(b => b[0] === bid)].getBoundingClientRect(); if (card.bottom < top || card.top > line + 200) continue;
      let best = null; for (const [k, [b, zi]] of Object.entries(this.zoneOf)) { if (b !== bid || !this.cells[k] || this.cells[k].classList.contains("dis")) continue; const y = this.cells[k].getBoundingClientRect().top;
        if (y <= line && (!best || y > best[0])) best = [y, zi]; }
      if (best) this.showZone(bid, best[1]); else this.showZone(bid, this._visibleZones(bid)[0]); } }
  _badge(el, bid, s) { const u = blockIcon(bid); el.innerHTML = ""; if (u) el.append(h("img", { src: u, alt: "", style: { width: s + "px", height: s + "px" } })); else el.textContent = D.BLOCK_ICONS[bid]; }
  _suggest(k) { const opts = FIELDS[k][3]; if (FIELDS[k][2] === "m") { const names = new Set(Store.speciesNames()); for (const v of Store.values(k)) v.split(",").map(t => t.trim()).filter(Boolean).forEach(t => names.add(t)); return [...names].sort(bySortKey); }
    const seen = new Set(), out = []; for (const v of opts.concat(Store.values(k).sort(bySortKey))) if (!seen.has(cf(v))) { seen.add(cf(v)); out.push(v); } return out; }
  on(ev, f) { this.listeners[ev].push(f); } _emit(ev, ...a) { for (const f of this.listeners[ev]) f(...a); }
  goto(i) { if (document.body.classList.contains("navfloat")) setNavRail(true);      // menu ouvert par-dessus (écran étroit) : refermé après le choix
    this._lock = true; this.scroll.scrollTo({ top: Math.max(0, this.cards[i].offsetTop - 4), behavior: "smooth" }); this._setNav(i); clearTimeout(this._lt); this._lt = setTimeout(() => this._lock = false, 700); }
  _setNav(i) { this.navItems.forEach((n, k) => n.classList.toggle("on", k === i)); }
  _spy() { if (this._lock) return; const v = this.scroll.scrollTop; let i = 0; this.cards.forEach((c, k) => { if (c.offsetTop - 90 <= v) i = k; }); if (v >= this.scroll.scrollHeight - this.scroll.clientHeight - 2) i = this.cards.length - 1; this._setNav(i); }
  focusField(k) { if (!this.lab[k]) return; const lab = this.lab[k], top = this.cells[k].getBoundingClientRect().top - this.scroll.getBoundingClientRect().top + this.scroll.scrollTop - 40;
    this.scroll.scrollTo({ top, behavior: "smooth" }); const i = this.blocks.findIndex(b => b[2].some(f => f[0] === k)); if (i >= 0) this._setNav(i); lab.classList.add("flash"); setTimeout(() => lab.classList.remove("flash"), 2600); }
  text(k) { const t = String(this.w[k].get() || "").trim(); return t === "—" ? "" : t; }
  _on(k) { return !this.cells[k].classList.contains("dis"); }
  setLocked(locked) { if (locked === this._locked) return; this._locked = locked; this.el.style.pointerEvents = locked ? "none" : ""; if (locked) { this._veil = this._veil || h("div", { class: "veil" }); this.el.append(this._veil); } else if (this._veil) this._veil.remove(); }
  check(k) { const s = this.text(k), kind = FIELDS[k][2]; if (!s || !this._on(k)) return null;
    if (kind === "n") { const v = Number(s.replace(",", ".")); if (!s.match(/^\s*-?\d+([.,]\d+)?\s*$/) || !isFinite(v)) return "Nombre attendu (ex. 8.5)"; const [lo, hi, excl] = D.LIMITS[k];
      if (v < lo || (excl && v === lo)) return excl ? `Doit être supérieur à ${lo}` : `Minimum : ${lo}`; if (v > hi) return `Maximum : ${hi}`; }
    if (kind === "gps" && !parseGps(s)) return "Format attendu : latitude, longitude (ex. 47.3769, 8.5417 ou 47,3769 8,5417)"; return null; }
  errors() { return Object.keys(this.w).map(k => [FIELDS[k][1], this.check(k)]).filter(x => x[1]); }
  mark(k) { const e = this.check(k), el = this.err[k]; el.textContent = e || ""; el.classList.toggle("hidden", !e); if (this.w[k].setBad) this.w[k].setBad(e); }
  _put(k, v) { const b = this._busy; this._busy = true; this.w[k].set(v); this._busy = b; }
  applyRules() {
    for (const [ctrl, pred, deps] of RULES) { const on = pred(this.text(ctrl));
      for (const d of deps) { if (!this.w[d] || this._on(d) === on) continue; this.cells[d].classList.toggle("dis", !on); this.w[d].setEnabled(on); if (!on) this._put(d, ""); } }
    for (const zs of Object.values(this.zones)) for (const z of zs) if (typeof z.linked === "string" && DEPENDENT.has(z.linked) && this.w[z.linked]) z.el.classList.toggle("hidden", !this._on(z.linked));
    this._syncPlates();
  }
  _zonesFor(key) { const val = this.text(key);
    for (const z of this.zones[BLOCK_OF[key]] || []) {
      if (Array.isArray(z.linked)) { if (z.linked.includes(key)) z.showScene(Object.fromEntries(z.linked.map(k => [k, this.w[k] ? this.text(k) : ""]))); }
      else if (z.linked === key) z.showValue(val || null); } }
  onChange(key, user = true) {
    if (this._busy) return; this._emit("edited"); this.applyRules(); for (const k in this.w) this.mark(k);
    if (user && this.zoneOf[key]) this.showZone(...this.zoneOf[key], true);                   // v1.4 : montre l'illustration du champ modifié
    this._zonesFor(key); for (const [, , deps] of RULES) for (const d of deps) if (this.w[d] && !this._on(d)) this._zonesFor(d);
    this.refreshNav(); const ok = !this.errors().length; if (ok !== this._valid) { this._valid = ok; this._emit("valid", ok); } }
  refreshNav() {
    let tot = 0, allf = 0;
    this.blocks.forEach(([bid, title, fields], i) => {
      const crit = fields.filter(f => !["img", "txt"].includes(f[2])), n = fields.filter(f => this.text(f[0])).length; tot += crit.filter(f => this.text(f[0])).length; allf += crit.length;
      const it = this.navItems[i]; it.querySelector(".track i").style.width = (n ? Math.max(4, 100 * n / fields.length) : 0) + "%"; it.querySelector(".n").textContent = `${n}/${fields.length}`;
      let label = n ? `${n} / ${fields.length} renseignés` : "Rien de renseigné";
      for (const f of fields) { if (f[2] === "img" && n) { const k_ = galleryList(this.text(f[0])).length; label = `${k_} image${plural(k_)}`; } else if (f[2] === "txt" && n) label = "Notes rédigées"; }
      this.counts[bid].textContent = label; this.counts[bid].classList.toggle("zero", !n); });
    const pl = plural(tot); this.sumLbl.textContent = `${tot} critère${pl} renseigné${pl}`; this.sumBar.style.width = Math.floor(tot * 100 / Math.max(allf, 1)) + "%"; this._emit("count", tot);
  }
  refreshZones() { for (const [bid, zs] of Object.entries(this.zones)) for (const z of zs) {
      if (Array.isArray(z.linked)) z.showScene(Object.fromEntries(z.linked.map(k => [k, this.w[k] ? this.text(k) : ""]))); else if (z.linked) z.showValue(this.w[z.linked] ? this.text(z.linked) || null : null); } }
  load(traits) {
    this.clear(); this._busy = true; traits = { ...traits }; const old = traits.chap_marge;
    if (D.MARGIN_ORNAMENTS.includes(old) || old === "Serrulée") { delete traits.chap_marge; if (!("chap_marge_orn" in traits)) traits.chap_marge_orn = old; }
    for (const [k, v] of Object.entries(traits)) { if (!this.w[k]) continue; const kind = FIELDS[k][2];
      if (kind === "col") this.w[k].set(colorHexLoose(String(v)) || ""); else if (kind === "n") this.w[k].set(typeof v === "number" ? String(+v.toPrecision(6)) : String(v)); else this.w[k].set(String(v)); }
    this.applyRules(); for (const k in this.w) this.mark(k); this.refreshZones(); this.refreshNav(); this._busy = false; const ok = !this.errors().length; if (ok !== this._valid) { this._valid = ok; this._emit("valid", ok); }
  }
  get() { const errs = this.errors(); if (errs.length) throw new Error(errs.map(([l, e]) => `• ${l} : ${e}`).join("\n"));
    const out = {}; for (const k in this.w) { const s = this.text(k); if (!s || !this._on(k)) continue; const kind = FIELDS[k][2];
      if (kind === "n") out[k] = Number(s.replace(",", ".")); else if (kind === "gps") { const g = parseGps(s); out[k] = `${g[0].toFixed(6)}, ${g[1].toFixed(6)}`; }
      else if (kind === "col") out[k] = s.toUpperCase(); else if (kind === "img" || kind === "txt") out[k] = s;
      else if (kind === "m") out[k] = s.split(",").map(t => t.trim()).filter(Boolean).join(", "); else out[k] = s[0].toUpperCase() + s.slice(1); }
    return out; }
  values() { const o = {}; for (const k in this.w) { const t = this.text(k); if (t) o[k] = t; } return o; }
  clear() { this._busy = true; for (const k in this.w) this.w[k].clear(); for (const zs of Object.values(this.zones)) for (const z of zs) z.reset(); this.applyRules(); this._busy = false;
    for (const k in this.w) this.mark(k); this.refreshNav(); if (!this._valid) { this._valid = true; this._emit("valid", true); } }
}
