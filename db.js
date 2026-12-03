"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — base de données locale (IndexedDB) : observations, photos, réglages. Tout est sur l'iPad, hors connexion.
//  Les observations sont aussi gardées en mémoire (quelques milliers d'entrées : lectures instantanées) ; chaque modification est écrite tout de suite.
// =====================================================================================================================
// ---- v1.4 : provenance des entrées (o.src absent = vos observations ; sinon nom de la base importée) ----
const ALL_SRC = Symbol("toutes"), MINE_SRC = "";
const srcMatch = (o, src) => src === ALL_SRC || (src === MINE_SRC ? !o.src : o.src === src);
const cleanSource = s => ([...String(s || "").split(/\s+/).filter(Boolean).join(" ").slice(0, 80)].filter(c => !/\p{C}/u.test(c)).join("")) || null;
function defaultSourceName(fname) { const st = String(fname || "").replace(/\.[^.]*$/, ""), m = st.match(/^(?:anatomyco|mycoid)-(?:base|references)-(\d{4})-(\d{2})-(\d{2})$/i);
  return m ? `Base reçue le ${m[3]}/${m[2]}/${m[1]}` : (cleanSource(st.replace(/_/g, " ")) || `Base reçue le ${frDateNow()}`); }
const frDateNow = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
const Store = {
  idb: null, obs: new Map(), species: new Map(), rev: 0, nextId: 1, _cache: {},
  _req(r) { return new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); },
  _tx(stores, mode = "readwrite") { return this.idb.transaction(stores, mode); },
  _done(tx) { return new Promise((ok, ko) => { tx.oncomplete = ok; tx.onerror = () => ko(tx.error); tx.onabort = () => ko(tx.error); }); },
  async open() {
    const r = indexedDB.open("anatomyco", 1); let fresh = false;
    r.onupgradeneeded = () => { fresh = true; const db = r.result; db.createObjectStore("obs", { keyPath: "id" }); db.createObjectStore("photos", { keyPath: "name" }); db.createObjectStore("kv", { keyPath: "k" }); };
    this.idb = await this._req(r);
    if (fresh) try { await this._adoptLegacy(); } catch (e) {}                     // v1.3 : base de l'ancienne version MycoID sur ce même site, recopiée une fois
    const all = await this._req(this._tx(["obs"], "readonly").objectStore("obs").getAll());
    for (const o of all) { this.obs.set(o.id, o); this.nextId = Math.max(this.nextId, o.id + 1); }
    const sp = await this.kvGet("species", {}); for (const [k, n] of Object.entries(sp)) this.species.set(k, n);
    for (const o of this.obs.values()) if (!this.species.has(nameKey(o.sp))) this.species.set(nameKey(o.sp), o.sp);
    try { if (navigator.storage && navigator.storage.persist) this.persisted = await navigator.storage.persist(); } catch (e) {}
    this.rev++;
  },
  async _adoptLegacy() {                                                            // copie (sans la modifier) la base « mycoid » si elle existe sur cet iPad
    const old = await new Promise(ok => { const q = indexedDB.open("mycoid"); q.onupgradeneeded = () => q.transaction.abort(); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); });
    if (!old) return;                                                               // absente : sa création a été annulée, rien n'est écrit
    try { const names = ["obs", "photos", "kv"]; if (!names.every(n => old.objectStoreNames.contains(n))) return;
      const data = {}; for (const n of names) data[n] = await this._req(old.transaction([n], "readonly").objectStore(n).getAll());
      const tx = this._tx(names); for (const n of names) for (const v of data[n]) tx.objectStore(n).put(v); await this._done(tx); } finally { old.close(); } },
  async kvGet(k, dflt = null) { const r = await this._req(this._tx(["kv"], "readonly").objectStore("kv").get(k)); return r ? r.v : dflt; },
  async kvSet(k, v) { const tx = this._tx(["kv"]); if (v === null || v === undefined) tx.objectStore("kv").delete(k); else tx.objectStore("kv").put({ k, v }); await this._done(tx); },
  async kvKeys(prefix) { const keys = await this._req(this._tx(["kv"], "readonly").objectStore("kv").getAllKeys()); return keys.filter(k => k.startsWith(prefix)); },
  _changed() { this.rev++; this._cache = {}; },
  async _putObs(list, del = []) { const tx = this._tx(["obs", "kv"]); const st = tx.objectStore("obs"); for (const o of list) st.put(o); for (const id of del) st.delete(id);
    tx.objectStore("kv").put({ k: "species", v: Object.fromEntries(this.species) }); await this._done(tx); },
  // ---- Espèces ----
  canonical(name) { return this.species.get(nameKey(name)) || null; },
  _spName(name) { const k = nameKey(name); if (!this.species.has(k)) this.species.set(k, cleanName(name)); return this.species.get(k); },
  _purgeSpecies() { const used = new Set([...this.obs.values()].map(o => nameKey(o.sp))); for (const k of [...this.species.keys()]) if (!used.has(k)) this.species.delete(k); },
  similarSpecies(name) { const k = nameKey(name), lk = looseKey(name), out = [];
    for (const n of new Set(this.species.values())) { if (nameKey(n) === k) continue; const r = looseKey(n) === lk ? 1 : seqRatio(looseKey(n), lk); if (r >= .88) out.push([r, n]); }
    return out.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? 1 : -1)).map(x => x[1]); },
  // ---- Écritures ----
  async save(name, traits, certain = true, created = null) { const o = { id: this.nextId++, sp: this._spName(name), certain: certain ? 1 : 0, created_at: created || nowStamp(), traits: { ...traits } };
    this.obs.set(o.id, o); this._changed(); await this._putObs([o]); return o.id; },
  async update(id, name, traits) { const o = this.obs.get(id); if (!o) return; o.sp = this._spName(name); o.traits = { ...traits }; this._purgeSpecies(); this._changed(); await this._putObs([o]); },
  async remove(id) { this.obs.delete(id); this._purgeSpecies(); this._changed(); await this._putObs([], [id]); },
  async setCertain(id, c) { const o = this.obs.get(id); if (!o) return; o.certain = c ? 1 : 0; this._changed(); await this._putObs([o]); },
  async renameSpecies(old, nw) {                                                    // renomme partout ; vers le nom d'une autre espèce : fusion. Renvoie le nom final.
    const ko = nameKey(old), kn = nameKey(nw), target = this.species.get(kn); if (!this.species.has(ko)) return null;
    const final = target && kn !== ko ? target : cleanName(nw); const changed = [];
    for (const o of this.obs.values()) if (nameKey(o.sp) === ko) { o.sp = final; changed.push(o); }
    this.species.delete(ko); this.species.set(kn, final); this._changed(); await this._putObs(changed); return final; },
  // ---- Lectures (mises en cache jusqu'à la prochaine modification) ----
  _c(key, make) { if (!(key in this._cache)) this._cache[key] = make(); return this._cache[key]; },
  all() { return this._c("all", () => [...this.obs.values()].sort((a, b) => a.id - b.id)); },
  refs() { return this._c("refs", () => this.all().filter(o => o.certain)); },
  counts(src = ALL_SRC) { return this._c("counts:" + String(src === ALL_SRC ? "*" : src), () => { let r = 0, u = 0; for (const o of this.obs.values()) if (srcMatch(o, src)) o.certain ? r++ : u++; return [r, u]; }); },
  // ---- v1.4 : bases importées (o.src : nom de la base ; absent = vos observations) ----
  sources() { return this._c("srcs", () => { const m = new Map(); for (const o of this.obs.values()) if (o.src) m.set(o.src, (m.get(o.src) || 0) + 1);
      return [...m].sort((a, b) => cf(a[0]) < cf(b[0]) ? -1 : 1); }); },
  async renameSource(old, nw) { const ch = []; for (const o of this.obs.values()) if (o.src === old) { o.src = nw; ch.push(o); } this._changed(); await this._putObs(ch); },
  async adoptSource(name) { const ch = []; for (const o of this.obs.values()) if (o.src === name) { delete o.src; ch.push(o); } this._changed(); await this._putObs(ch); },
  async deleteSource(name) { const del = [...this.obs.values()].filter(o => o.src === name).map(o => o.id); for (const id of del) this.obs.delete(id); this._purgeSpecies(); this._changed(); await this._putObs([], del); },
  speciesNames() { return this._c("names", () => [...new Set(this.refs().map(o => o.sp))].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0)); },
  speciesCounts() { return this._c("spc", () => { const m = {}; for (const o of this.refs()) m[nameKey(o.sp)] = (m[nameKey(o.sp)] || 0) + 1; return m; }); },
  referenceRows() { return this._c("rows", () => this.refs().map(o => [o.sp, o.traits])); },
  traitsBySpecies() { return this._c("tbs", () => { const res = {}; for (const o of this.refs()) { const t = res[o.sp] || (res[o.sp] = {}); for (const [k, v] of Object.entries(o.traits)) (t[k] || (t[k] = [])).push(v); } return res; }); },
  values(key) { return this._c("v:" + key, () => [...new Set(this.all().map(o => o.traits[key]).filter(v => typeof v === "string"))]); },
  observations(certain, src = ALL_SRC) {                                            // onglet Base de données (v1.4 : filtre de provenance)
    const l = this.all().filter(o => (certain === null || o.certain === certain) && srcMatch(o, src));
    return certain === 0 ? l.slice().sort((a, b) => a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id)
      : l.slice().sort((a, b) => { const x = a.sp.toLowerCase(), y = b.sp.toLowerCase(); return x < y ? -1 : x > y ? 1 : a.id - b.id; }); },
  nCrit(o) { return Object.keys(o.traits).filter(k => k !== "images" && k !== "notes").length; },
  images(certainOnly = false, spKey = null, src = ALL_SRC) {                         // [(fichier, id, espèce, date, certain)], les plus récentes d'abord
    const out = []; for (const o of this.all().slice().sort((a, b) => a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id)) {
      if (certainOnly && !o.certain) continue; if (spKey && nameKey(o.sp) !== spKey) continue; if (!srcMatch(o, src)) continue;
      for (const f of galleryList(o.traits.images)) if (this.photoNames.has(f)) out.push([f, o.id, o.sp, o.created_at, !!o.certain]); }
    return out; },
  locations() { const out = []; for (const o of this.all()) { const g = parseGps(o.traits.localisation); if (!g) continue;
      out.push([o.id, o.sp, o.created_at, !!o.certain, g[0], g[1], Object.fromEntries(D.MAP_TRAITS.filter(k => k in o.traits).map(k => [k, o.traits[k]]))]); } return out; },
  ficheSpecies() { return this._c("fiches", () => { const m = new Map(); for (const o of this.refs()) { const e = m.get(nameKey(o.sp)) || [o.sp, 0, ""]; e[1]++; if (o.created_at > e[2]) e[2] = o.created_at; m.set(nameKey(o.sp), e); }
      return [...m.values()].sort((a, b) => a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1); }); },
  collectionStats() { return this._c("coll", () => {                             // v1.3 : chiffres de l'onglet Collection (mêmes règles que la version PC) ; v1.4 : vos observations seulement
    const [ref, unc] = this.counts(MINE_SRC), [iref, iunc] = this.counts(), first = new Map(), unk = cf(D.UNKNOWN), mine = this.all().filter(o => !o.src);
    const vals = k => [...new Set(mine.map(o => o.traits[k]).filter(v => typeof v === "string"))];
    for (const o of mine) { if (!o.certain || cf(o.sp) === unk) continue; const k = nameKey(o.sp), d = o.created_at || "", e = first.get(k); if (!e || d < e[1]) first.set(k, [o.sp, d]); }
    const all = mine, places = new Set(), roundPy = x => { const r = Math.round(x); return (Math.abs(x % 1) === .5 && r % 2) ? r - 1 : r; };
    for (const v of vals("localisation")) { const g = parseGps(v); if (g) places.add(roundPy(g[0] * 100) + "," + roundPy(g[1] * 100)); }
    let photos = 0, maxT = 0, deadly = 0;
    for (const o of all) { photos += galleryList(o.traits.images).filter(f => this.photoNames.has(f)).length; maxT = Math.max(maxT, this.nCrit(o)); if (o.certain && o.traits.comestibilite === "Mortel") deadly++; }
    let latest = null; for (const e of first.values()) if (!latest || e[1] > latest[1]) latest = e;
    return { obs: ref + unc, ref, unc, imported: iref + iunc - ref - unc, species: first.size, names: new Map([...first].map(([k, e]) => [k, e[0]])), photos, places: places.size, latest,
      days: new Set(all.map(o => (o.created_at || "").slice(0, 10)).filter(Boolean)).size,
      seasons: new Set(vals("saison").map(seasonIndex).filter(i => i >= 0).map(i => Math.floor(i / 3))).size,
      hym: vals("hym_type").length, spore: vals("sporee").length, biotopes: new Set(vals("biotope").map(cf)).size, max_traits: maxT, deadly }; }); },
  summary(name) { const k = nameKey(name); const l = this.all().filter(o => nameKey(o.sp) === k); if (!l.length) return null;
    const s = buildSummary(l.map(o => ({ certain: !!o.certain, created_at: o.created_at, traits: o.traits }))); s.name = this.canonical(name) || l[0].sp; return s; },
  // ---- Photos ----
  photoNames: new Set(), _urls: new Map(), _thumbs: new Map(),
  async loadPhotoNames() { this.photoNames = new Set(await this._req(this._tx(["photos"], "readonly").objectStore("photos").getAllKeys())); },
  async putPhoto(name, blob) { const tx = this._tx(["photos"]); tx.objectStore("photos").put({ name, blob }); await this._done(tx); this.photoNames.add(name); },
  async getPhoto(name) { const r = await this._req(this._tx(["photos"], "readonly").objectStore("photos").get(name)); return r ? r.blob : null; },
  async photoURL(name) { if (this._urls.has(name)) return this._urls.get(name); const b = await this.getPhoto(name); if (!b) return null; const u = URL.createObjectURL(b); this._urls.set(name, u); return u; },
  async thumbURL(name, size = 168) {                                                // miniature carrée (mise en cache)
    const key = name + "@" + size; if (this._thumbs.has(key)) return this._thumbs.get(key);
    const b = await this.getPhoto(name); if (!b) return null;
    try { const bmp = await createImageBitmap(b); const s = Math.min(bmp.width, bmp.height), cv = document.createElement("canvas"); cv.width = cv.height = size * 2;
      cv.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size * 2, size * 2); bmp.close && bmp.close();
      const blob = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .85)); const u = URL.createObjectURL(blob); this._thumbs.set(key, u);
      if (this._thumbs.size > 600) { const [k0, u0] = this._thumbs.entries().next().value; URL.revokeObjectURL(u0); this._thumbs.delete(k0); }
      return u; } catch (e) { return null; } },
  async importImage(file) {                                                         // photo choisie : orientation respectée, réduite à 1600 px, JPEG
    try { const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); let w = bmp.width, h = bmp.height; const k = Math.min(1, 1600 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
      const blob = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .88)); if (!blob) return null;
      const name = crypto.getRandomValues(new Uint8Array(6)).reduce((s, b) => s + b.toString(16).padStart(2, "0"), "") + ".jpg"; await this.putPhoto(name, blob); return name; } catch (e) { return null; } },
  async purgePhotos(keep = new Set()) {                                             // au démarrage : photos qui ne sont plus utilisées par aucune entrée
    const used = new Set([...keep]); for (const o of this.obs.values()) for (const f of galleryList(o.traits.images)) used.add(f);
    const del = [...this.photoNames].filter(n => !used.has(n)); if (!del.length) return; const tx = this._tx(["photos"]); for (const n of del) { tx.objectStore("photos").delete(n); this.photoNames.delete(n); } await this._done(tx); },
  // ---- Partage : fichiers Anatomyco .amy (mêmes fichiers que la version PC ; les anciens .mycoid restent lisibles) ----
  async exportBundle(certain, withImages, src = ALL_SRC) {                         // v1.4 : src = ALL_SRC (avec les bases importées) ou MINE_SRC
    const obs = [], imgs = new Set();
    for (const o of this.all()) { if (certain !== null && o.certain !== certain) continue; if (!srcMatch(o, src)) continue; const tr = { ...o.traits };
      const files = withImages ? galleryList(tr.images).filter(f => this.photoNames.has(f)) : []; if (files.length) { tr.images = JSON.stringify(files); files.forEach(f => imgs.add(f)); } else delete tr.images;
      const e = { species: o.sp, certain: !!o.certain, created_at: o.created_at, traits: tr }; if (o.src) e.source = o.src; obs.push(e); }
    const doc = { format: D.BUNDLE_FORMAT, version: D.BUNDLE_VERSION, app: APP_NAME, exported_at: nowStamp(), criteria: D.CRITERIA_SIG, observations: obs };
    const files = { [D.BUNDLE_JSON]: [fflate.strToU8(JSON.stringify(doc, null, 1)), { level: 6 }] };
    for (const f of [...imgs].sort()) { const b = await this.getPhoto(f); if (b) files["images/" + f] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }]; }
    return [new Blob([fflate.zipSync(files)], { type: "application/zip" }), obs.length, new Set(obs.map(o => cf(o.species))).size, imgs.size];
  },
  readBundle(buf) {
    const bad = "Ce fichier n'est pas un fichier Anatomyco lisible.", jsons = [D.BUNDLE_JSON, ...Object.values(D.BUNDLE_LEGACY)];
    let z; try { z = fflate.unzipSync(new Uint8Array(buf), { filter: f => jsons.includes(f.name) }); } catch (e) { throw new Error(bad); }
    let doc; try { doc = JSON.parse(fflate.strFromU8(z[jsons.find(n => z[n])])); } catch (e) { throw new Error(bad); }
    if (!doc || (doc.format !== D.BUNDLE_FORMAT && !(doc.format in D.BUNDLE_LEGACY)) || !Array.isArray(doc.observations)) throw new Error(bad);
    if ((parseInt(doc.version) || 0) > D.BUNDLE_VERSION) throw new Error("Ce fichier a été créé par une version plus récente d'Anatomyco.");
    let names = []; try { names = Object.keys(fflate.unzipSync(new Uint8Array(buf), { filter: () => false })); } catch (e) {}
    const obs = [], rejected = [];
    for (const o of doc.observations) { if (!o || typeof o !== "object") { rejected.push(["?", "entrée illisible"]); continue; }
      const [name, tr, why] = checkEntry(o.species, o.traits); if (why) { rejected.push([String(o.species || "?").slice(0, 60), why]); continue; }
      obs.push([name, !!o.certain, String(o.created_at || "").slice(0, 19), tr, typeof o.source === "string" ? cleanSource(o.source) : null]); }
    return [obs, rejected];
  },
  // v1.4 : source = null : vos observations (sauvegarde, autre appareil ; chaque entrée garde la provenance du fichier) ; sinon nom de la base importée (créée ou complétée)
  async importBundle(buf, certainOverride = null, source = null) {
    const [obs, rejected] = this.readBundle(buf); const known = new Set(this.all().map(o => obsFingerprint(o.sp, o.traits))); let added = 0, dup = 0, copied = 0; const remap = {};
    const imgs = fflate.unzipSync(new Uint8Array(buf), { filter: f => f.name.startsWith("images/") && /^[\w-]{1,64}\.(png|jpe?g|webp|bmp|gif)$/i.test(f.name.slice(7)) && f.originalSize <= D.BUNDLE_MAX_IMAGE });
    const newObs = [];
    for (const [name, cert, date, tr0, src0] of obs) {
      const fp = obsFingerprint(name, tr0); if (known.has(fp)) { dup++; continue; } known.add(fp); const kept = [];
      for (const f of galleryList(tr0.images)) { const data = imgs["images/" + f]; if (!data) continue;
        if (!(f in remap)) { const ext = f.split(".").pop().toLowerCase(), type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", bmp: "image/bmp" }[ext];
          const blob = new Blob([data], { type }); let ok = true; try { (await createImageBitmap(blob)).close(); } catch (e) { ok = false; }
          if (!ok) { remap[f] = null; continue; } let dst = f;
          if (this.photoNames.has(dst)) { const cur = await this.getPhoto(dst); const same = cur && cur.size === data.length && new Uint8Array(await cur.arrayBuffer()).every((b, i) => b === data[i]);
            if (!same) dst = crypto.getRandomValues(new Uint8Array(6)).reduce((s, b) => s + b.toString(16).padStart(2, "0"), "") + "." + ext; }
          if (!this.photoNames.has(dst)) { await this.putPhoto(dst, blob); copied++; } remap[f] = dst; }
        if (remap[f]) kept.push(remap[f]); }
      const tr = { ...tr0 }; if (kept.length) tr.images = JSON.stringify(kept); else delete tr.images;
      const ok = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(date);
      const o = { id: this.nextId++, sp: this._spName(name), certain: (certainOverride === null ? cert : certainOverride) ? 1 : 0, created_at: ok ? date : nowStamp(), traits: tr };
      if (source || src0) o.src = source || src0;
      this.obs.set(o.id, o); newObs.push(o); added++; }
    this._changed(); await this._putObs(newObs); return [added, dup, copied, rejected];
  },
};
