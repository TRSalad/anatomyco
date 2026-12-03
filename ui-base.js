"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — interface : outils, fenêtres, icônes, modèle d'identification, brouillons.
// =====================================================================================================================
function h(tag, attrs = {}, ...kids) {                                             // h("div", {class: "x", onclick: f}, enfants…)
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style" && typeof v === "object") { for (const [sk, sv] of Object.entries(v)) if (sk.startsWith("--")) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k === "html") el.innerHTML = v; else if (k in el && k !== "list" && typeof v !== "string") el[k] = v; else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const ICON_PATHS = {
  search: '<circle cx="7.8" cy="7.8" r="4.8"/><path d="M11.4 11.4L15.2 15.2"/>',
  edit: '<path d="M3.4 14.6L4.2 11.3L11.7 3.8L14.2 6.3L6.7 13.8Z"/><path d="M10.1 5.4L12.6 7.9"/>',
  data: '<ellipse cx="9" cy="4.8" rx="5.2" ry="2.1"/><path d="M3.8 4.8V13.2M14.2 4.8V13.2M3.8 9C3.8 11.8 14.2 11.8 14.2 9M3.8 13.2C3.8 16 14.2 16 14.2 13.2"/>',
  image: '<rect x="2.6" y="3.6" width="12.8" height="10.8" rx="2.2"/><path d="M4.4 12.3L7.6 8.7L10.1 11.2L11.7 9.8L13.7 11.9"/><circle cx="11.4" cy="6.8" r=".9" fill="currentColor"/>',
  net: '<path d="M4.4 9L9.2 4.6M4.4 9L9.2 13.4M9.2 4.6L14 9M9.2 13.4L14 9M4.4 9H14"/><g fill="currentColor"><circle cx="4.4" cy="9" r="1.9"/><circle cx="9.2" cy="4.6" r="1.9"/><circle cx="9.2" cy="13.4" r="1.9"/><circle cx="14" cy="9" r="1.9"/></g>',
  map: '<path d="M2.6 4.6L6.6 3L11.4 4.8L15.4 3.2V13.4L11.4 15L6.6 13.2L2.6 14.8Z"/><path d="M6.6 3V13.2M11.4 4.8V15"/>',
  import: '<path d="M3 10.6V14.6H15V10.6M9 2.8V11.2M5.9 8.1L9 11.2L12.1 8.1"/>', export: '<path d="M3 10.6V14.6H15V10.6M9 2.8V11.2M5.9 5.9L9 2.8L12.1 5.9"/>',
  fit: '<path d="M3.4 6.8V3.4H6.8M14.6 6.8V3.4H11.2M3.4 11.2V14.6H6.8M14.6 11.2V14.6H11.2"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/>',
  sheet: '<rect x="3" y="2.4" width="12" height="13.2" rx="2.2"/><rect x="5.4" y="4.8" width="3.6" height="3.4" rx=".8"/><path d="M10.4 5.6H12.6M10.4 7.6H11.6M5.4 10.8H12.6M5.4 13H10.4"/>',
  medal: '<path d="M5.6 2.4L7.9 6.9M12.4 2.4L10.1 6.9"/><circle cx="9" cy="11.2" r="4.4"/><circle cx="9" cy="11.2" r="1.5" fill="currentColor"/>',
  globe: '<circle cx="9" cy="9" r="6.4"/><ellipse cx="9" cy="9" rx="3" ry="6.4"/><path d="M2.6 9H15.4"/>', pin: '<path d="M9 16S4 10.8 4 7.2a5 5 0 0 1 10 0C14 10.8 9 16 9 16Z"/><circle cx="9" cy="7.2" r="1.8"/>',
};
const icon = k => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 18 18"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.6"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.innerHTML = ICON_PATHS[k]; return s; };

// ---- Fenêtres de dialogue, messages, bulles ----
function ask(title, body, buttons, extra = null) {                                 // -> indice du bouton choisi (-1 : annulé) ; extra : élément ajouté (case à cocher…)
  return new Promise(ok => {
    const close = i => { bg.remove(); ok(i); };
    const bg = h("div", { class: "modal-bg", onclick: e => { if (e.target === bg) close(-1); } },
      h("div", { class: "modal" }, h("h3", {}, title), typeof body === "string" ? h("div", { class: "body" }, body) : body, extra,
        h("div", { class: "btns" }, buttons.map((b, i) => h("button", { class: "btn" + (b.ghost ? " ghost" : "") + (b.danger ? " danger" : ""), onclick: () => close(i) }, b.text || b)))));
    document.body.append(bg);
  });
}
const confirmBox = async (title, text, yes = "Oui", no = "Non") => (await ask(title, text, [{ text: no, ghost: true }, { text: yes }])) === 1;
const info = (title, text) => ask(title, text, ["OK"]);
// v1.4 : petits éléments de formulaire pour les boîtes de dialogue
const radio = (name, value, text, sub, checked = false) => h("label", { class: "radio" }, h("input", { type: "radio", name, value, checked }), h("span", {}, h("b", {}, text), sub ? h("small", {}, sub) : null));
const radioVal = (root, name) => { const r = root.querySelector(`input[name="${name}"]:checked`); return r ? r.value : null; };
async function askText(title, text, value = "", okText = "OK") { const inp = h("input", { class: "txt", value, maxlength: 80, enterkeyhint: "done" });
  setTimeout(() => inp.focus(), 50); return (await ask(title, text, [{ text: "Annuler", ghost: true }, { text: okText }], inp)) === 1 ? inp.value : null; }
let _toastT = null;
function toast(text, ms = 3200) { document.querySelectorAll(".toast").forEach(t => t.remove()); const t = h("div", { class: "toast" }, text); document.body.append(t); clearTimeout(_toastT); _toastT = setTimeout(() => t.remove(), ms); }
function bubble(el, text) { if (!text) return; document.querySelectorAll(".bubble").forEach(b => b.remove()); const r = el.getBoundingClientRect(), b = h("div", { class: "bubble" }, text); document.body.append(b);
  const bw = b.offsetWidth, bh = b.offsetHeight; b.style.left = Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)) + "px"; b.style.top = (r.top - bh - 8 < 8 ? r.bottom + 8 : r.top - bh - 8) + "px";
  setTimeout(() => b.remove(), 3200); }
function longPress(el, fn, ms = 480) {                                             // appui long (aide) ; annule le clic qui suit
  let t = null, fired = false, x0 = 0, y0 = 0;
  el.addEventListener("pointerdown", e => { fired = false; x0 = e.clientX; y0 = e.clientY; t = setTimeout(() => { fired = true; fn(e); }, ms); });
  el.addEventListener("pointermove", e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) { clearTimeout(t); t = null; } });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => { clearTimeout(t); t = null; });
  el.addEventListener("click", e => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
  el.addEventListener("contextmenu", e => e.preventDefault());
}
function helpSheet(k) {                                                             // aide d'un critère : ce qu'il décrit, puis chacune de ses valeurs
  const f = FIELDS[k], helps = D.HELP[k] || {}, opts = f[3].filter(o => helps[o]);
  const body = h("div", {}, h("div", {}, D.FIELD_HELP[k] || ""), opts.map(o => h("div", { class: "helpitem" }, h("b", {}, o), helps[o])));
  ask(f[1], body, ["Fermer"]);
}
function pickFile(accept, multiple = false) { return new Promise(ok => { const i = h("input", { type: "file", accept, multiple, style: { display: "none" } });
  i.addEventListener("change", () => { ok([...i.files]); i.remove(); }); document.body.append(i); i.click(); }); }
async function saveBlob(blob, name) {                                               // iPad : feuille de partage (Fichiers, AirDrop, Mail…) ; sinon téléchargement
  const file = new File([blob], name, { type: blob.type || "application/octet-stream" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === "AbortError") return false; } }
  const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); return true;
}
function resolveName(name) {                                                       // nom existant de même clé ; sinon, nom approchant : la personne choisit. null = annulé
  name = cleanName(name); const canon = name ? Store.canonical(name) : null; if (!name || canon) return Promise.resolve(canon || name);
  const sim = Store.similarSpecies(name); if (!sim.length) return Promise.resolve(name);
  return ask("Espèce déjà enregistrée ?", `« ${name} » ressemble au nom d'une espèce déjà enregistrée :\n\n« ${sim[0]} »` + (sim.length > 1 ? `\n(autres noms proches : ${sim.slice(1, 3).map(x => "« " + x + " »").join(", ")})` : "")
    + "\n\nS'agit-il de la même espèce ? Deux orthographes différentes créeraient deux espèces distinctes.", [{ text: "Annuler", ghost: true }, { text: "Non, c'est une autre espèce", ghost: true }, { text: `Oui, utiliser « ${sim[0]} »` }])
    .then(i => i === 2 ? sim[0] : i === 1 ? name : null);
}

// ---- Images des blocs (icône personnalisée possible) et illustrations personnelles ----
const UserImg = {
  map: new Map(),                                                                   // clé -> URL (images choisies sur l'iPad, gardées dans la base)
  async load() { for (const k of await Store.kvKeys("img:")) { const b = await Store.kvGet(k); if (b) this.map.set(k, URL.createObjectURL(b)); } },
  url(k) { return this.map.get(k) || null; },
  async set(k, blob) { if (this.map.has(k)) URL.revokeObjectURL(this.map.get(k)); if (blob) { await Store.kvSet(k, blob); this.map.set(k, URL.createObjectURL(blob)); } else { await Store.kvSet(k, null); this.map.delete(k); } Bus.emit("userimg"); },
  async fromFile(file, maxw = 520) { try { const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); const k = Math.min(1, maxw / Math.max(bmp.width, bmp.height));
      const cv = h("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); return await new Promise(ok => cv.toBlob(ok, "image/png")); } catch (e) { return null; } },
};
const blockIcon = bid => UserImg.url("img:icons:" + bid) || (ASSETS.icons && ASSETS.icons[bid]) || null;
const logoURL = () => UserImg.url("img:icons:logo") || (ASSETS.icons && ASSETS.icons.logo) || "icons/icon-192.png";
const Bus = { ev: {}, on(n, f) { (this.ev[n] || (this.ev[n] = [])).push(f); }, emit(n, ...a) { for (const f of this.ev[n] || []) f(...a); } };
const imgCache = new Map();
function loadImg(src) { if (!src) return Promise.resolve(null); if (!imgCache.has(src)) imgCache.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return imgCache.get(src); }

// =====================================================================================================================
//  Modèle d'identification : construit sur les références actuelles, calibré en arrière-plan (Web Worker)
// =====================================================================================================================
const MM = {
  info: {}, settings: { new_species: true, every: 10 }, status: "loading", rows: [], fps: [], _rev: -1, _model: null, _mkey: null, worker: null, pct: 0, error: "", last: null, n_changes: 0, new_species: [], _fp: new WeakMap(),
  async init() { this.info = await Store.kvGet("model", {}) || {}; const s = await Store.kvGet("model_settings", {}) || {};
    this.settings = { new_species: s.new_species !== false, every: D.AUTO_EVERY.includes(s.every) ? s.every : 10 };
    if (this.info.sig !== D.CRITERIA_SIG) this.info = Array.isArray(this.info.history) ? { history: this.info.history } : {}; this.refresh(); },
  calibrated() { return "beta" in this.info; },
  params() { return this.calibrated() ? [this.info.beta, this.info.tau] : [D.MODEL_DEFAULT.beta, D.MODEL_DEFAULT.tau]; },
  species() { return [...new Set(this.rows.map(r => r[0]))].sort(bySortKey); },
  get model() { const n = new Set(this.rows.map(r => r[0])).size; if (n < 2) return null; const key = this.fps.join() + "|" + this.params().join();
    if (!this._model || this._mkey !== key) { this._model = new BayesModel(this.rows, ...this.params()); this._mkey = key; } return this._model; },
  refresh() {
    if (this._rev !== Store.rev) { this.rows = Store.referenceRows();
      this.fps = this.rows.map(([sp, tr]) => { const c = this._fp.get(tr); if (c && c[0] === sp) return c[1]; const f = refFingerprint(sp, tr); this._fp.set(tr, [sp, f]); return f; }).sort(); this._rev = Store.rev; }
    const nsp = new Set(this.rows.map(r => r[0])).size;
    if (this.calibrated()) { const a = {}, b = {}; for (const x of this.fps) a[x] = (a[x] || 0) + 1; for (const x of this.info.fps || []) b[x] = (b[x] || 0) + 1;
      let add = 0, rem = 0; for (const x in a) add += Math.max(0, a[x] - (b[x] || 0)); for (const x in b) rem += Math.max(0, b[x] - (a[x] || 0)); this.n_changes = Math.max(add, rem);
      const known = new Set((this.info.species || []).map(cf)); this.new_species = this.species().filter(s => !known.has(cf(s))); }
    else { this.n_changes = this.rows.length; this.new_species = this.species(); }
    this.status = this.worker ? "training" : nsp < 2 ? "nodata" : !this.calibrated() ? "uncalibrated" : !this.n_changes ? "uptodate" : this.policyDue() ? "due" : "changed";
    Bus.emit("model");
  },
  policyDue() { return !!(this.settings.new_species && this.new_species.length) || !!(this.settings.every && this.n_changes >= this.settings.every); },
  needsTraining() { return this.status === "due" || (this.status === "uncalibrated" && new Set(this.rows.map(r => r[0])).size >= 2); },
  async setSettings(kw) { Object.assign(this.settings, kw); await Store.kvSet("model_settings", this.settings); this.refresh(); },
  autoLater() { clearTimeout(this._auto); this._auto = setTimeout(() => { this.refresh(); if (this.needsTraining() && !this.worker) this.start(); }, 2500); },   // recalibration automatique (règle choisie)
  start() {
    if (this.worker || new Set(this.rows.map(r => r[0])).size < 2) return; this.error = ""; this.pct = 0; const rows = this.rows.map(([s, t]) => [s, t]);
    const w = this.worker = new Worker("worker.js"); w.onmessage = e => { const d = e.data; if ("progress" in d) { this.pct = d.progress; Bus.emit("model"); } else this._done(d.done || null, d.error || "", rows); };
    w.onerror = e => this._done(null, String(e.message || "erreur"), rows); w.postMessage({ rows }); this.refresh(); },
  cancel() { if (this.worker) { this.worker.terminate(); this.worker = null; this.error = ""; this.refresh(); } },
  async _done(res, err, rows) {
    if (this.worker) this.worker.terminate(); this.worker = null;
    if (res) { const prev = this.calibrated() ? { acc1: this.info.acc1, acc3: this.info.acc3, conf: this.info.conf } : null, now = nowStamp().replace(/T/, " ");
      const entry = { date: now, n_obs: rows.length, n_species: new Set(rows.map(r => r[0])).size, acc1: res.acc1, acc3: res.acc3, conf: res.conf, beta: res.beta, tau: res.tau, cases: res.cases, species_eval: res.species_eval };
      const hist = [entry].concat((this.info.history || []).filter(x => x && typeof x === "object")).slice(0, D.MODEL_HISTORY);
      this.info = { sig: D.CRITERIA_SIG, version: D.MODEL_VERSION, app: APP_NAME, trained_at: now, beta: res.beta, tau: res.tau, acc1: res.acc1, acc3: res.acc3, conf: res.conf, cases: res.cases, species_eval: res.species_eval,
        n_obs: entry.n_obs, n_species: entry.n_species, fps: rows.map(([s, t]) => refFingerprint(s, t)).sort(), species: [...new Set(rows.map(r => r[0]))].sort(bySortKey), history: hist };
      try { await Store.kvSet("model", this.info); } catch (e) { err = "Enregistrement impossible : " + e; }
      this.last = { new: entry, prev }; this._model = null; }
    this.error = err; this.refresh(); Bus.emit("calibrated");
  },
  predict(tr) { const m = this.status === "nodata" ? null : this.model; return m ? m.predict(tr) : null; },
  perfText(d, prev = null) { if (d.acc1 == null) return "non mesurable"; let s = pct(d.acc1);
    if (prev && prev.acc1 != null) { const dl = (d.acc1 - prev.acc1) * 100; s += Math.abs(dl) < .05 ? " (=)" : ` (${dl > 0 ? "+" : "−"}${Math.abs(dl).toFixed(1).replace(".", ",")} pt${Math.abs(dl) >= 2 ? "s" : ""})`; } return s; },
  changesText() { const p = []; const n = this.new_species.length; if (n) p.push(`${n} nouvelle${plural(n)} espèce${plural(n)}`); if (this.n_changes) p.push(`${this.n_changes} modification${plural(this.n_changes)} des références`); return p.join(" et "); },
  ui() {                                                                            // [état, texte du bouton]
    const i = this.info;
    if (this.status === "loading") return ["off", "Modèle…"]; if (this.status === "training") return ["busy", `Calibration… ${this.pct} %`];
    if (this.status === "nodata") return ["off", "Modèle : données insuffisantes"]; if (this.status === "uncalibrated") return ["stale", "Calibrer le modèle"];
    if (this.status === "uptodate") return ["ok", `Modèle à jour · ${this.perfText(i)}`];
    return this.status === "due" ? ["stale", `Modèle · ${this.changesText().split(" et ")[0]}`] : ["ok", `Modèle · ${this.perfText(i)}`];
  },
};

// =====================================================================================================================
//  Brouillons : formulaires en cours gardés automatiquement (0,8 s après chaque modification, et quand l'app passe en arrière-plan)
// =====================================================================================================================
const DRAFT_KEY = "anatomyco_brouillon", DRAFT_SLOTS = { identifier: "Identifier", enregistrer: "Enregistrer", base: "Base de données" };
const Drafts = {
  slots: {}, recover: {},
  init() { let d = {}; try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}"); } catch (e) {} const old = {};
    for (const part of ["recover", "slots"]) for (const [slot, dr] of Object.entries(d[part] || {}))
      if (DRAFT_SLOTS[slot] && dr && typeof dr.values === "object" && (Object.keys(dr.values).length || dr.name) && (!old[slot] || String(dr.saved_at || "") > String(old[slot].saved_at || ""))) old[slot] = dr;
    this.recover = old; this.slots = {}; this._write(); },
  _write() { try { if (Object.keys(this.recover).length || Object.keys(this.slots).length) localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, slots: this.slots, recover: this.recover })); else localStorage.removeItem(DRAFT_KEY); } catch (e) {} },
  put(slot, dr) { const strip = x => x && JSON.stringify({ ...x, saved_at: 0 }); if (strip(this.slots[slot]) === strip(dr)) return; if (dr) this.slots[slot] = dr; else delete this.slots[slot]; this._write(); },
  take(slot) { const d = this.recover[slot]; delete this.recover[slot]; this._write(); return d; },
  images() { const s = new Set(); for (const d of [...Object.values(this.slots), ...Object.values(this.recover)]) galleryList((d.values || {}).images).forEach(f => s.add(f)); return s; },
};
