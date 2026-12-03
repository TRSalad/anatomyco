"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — les onglets : Identifier, Enregistrer, Base de données, Collection, Carte, Fiches ; en-tête, modèle, brouillons.
// =====================================================================================================================
const TABS = [["identifier", "Identifier", "search"], ["enregistrer", "Enregistrer", "edit"], ["base", "Base de données", "data"], ["galerie", "Collection", "medal"], ["carte", "Carte", "map"], ["fiches", "Fiches", "sheet"]];
const App = { pages: {}, cur: null };
const medals = ["#D9A441", "#A7AEB5", "#B9794A"];

// ---- Visionneuse de photos ----
const Viewer = {
  async open(items, i, openObs = null) {
    let k = i; const img = h("img", { alt: "" }), cap = h("div", { class: "cap" }), sub = h("div", { class: "sub" });
    const prev = h("button", { class: "btn ghost", onclick: () => go(-1) }, "◀"), next = h("button", { class: "btn ghost", onclick: () => go(1) }, "▶");
    const goObs = openObs ? h("button", { class: "btn ghost", onclick: () => { close(); openObs(items[k][1], items[k][4]); } }, "🗂  Voir l'observation") : null;
    const v = h("div", { class: "viewer" }, img, cap, sub, h("div", { class: "vb" }, prev, goObs, h("button", { class: "btn ghost", onclick: () => close() }, "Fermer"), next));
    const close = () => { v.remove(); removeEventListener("keydown", key); }; const key = e => { if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1); else if (e.key === "Escape") close(); };
    const show = async () => { const [name, oid, sp, date, cert] = items[k]; img.src = await Store.photoURL(name) || ""; cap.textContent = sp;
      sub.textContent = oid === null ? `image ${k + 1} / ${items.length}` : `${localDate(date)}  ·  ${cert ? "✔ référence" : "🔎 à confirmer"}  ·  image ${k + 1} / ${items.length}`; prev.disabled = k <= 0; next.disabled = k >= items.length - 1; };
    const go = d => { if (0 <= k + d && k + d < items.length) { k += d; show(); } };
    let x0 = null; v.addEventListener("pointerdown", e => x0 = e.clientX); v.addEventListener("pointerup", e => { if (x0 !== null && Math.abs(e.clientX - x0) > 60) go(e.clientX < x0 ? 1 : -1); x0 = null; });
    addEventListener("keydown", key); document.body.append(v); show();
  },
};

// ---- Page avec formulaire (construit à la demande, comme la version PC 1.2) ----
class FormPage {
  constructor(id, barKids, exclude = new Set(), side = true) {
    this.id = id; this.exclude = exclude; this.sideOn = side; this._form = null; this.hooks = [];
    this.sum = h("span", { class: "stat" }, "0 critère renseigné"); this.bar = h("div", { class: "card bar" }, barKids, this.sum); this.extra = h("div", { style: { display: "contents" } });
    this.slot = h("div", { style: { flex: "1 1 auto", minHeight: 0, display: "flex" } }); this.el = h("div", { class: "page off" }, this.bar, this.extra, this.slot);
  }
  built() { return !!this._form; }
  onForm(f) { this.hooks.push(f); if (this._form) f(this._form); }
  get form() { if (!this._form) { const f = this._form = new Form(this.exclude, this.sideOn); f.on("count", n => this.sum.textContent = `${n} critère${plural(n)} renseigné${plural(n)}`); this.slot.append(f.el); this.hooks.forEach(fn => fn(f)); } return this._form; }
  show() { this.form; }
}

// ---- Identifier ----
function buildIdentify() {
  const bId = h("button", { class: "btn", onclick: () => runId() }, "🔍  Identifier"), bCl = h("button", { class: "btn ghost", onclick: () => { P.form.clear(); res.classList.add("hidden"); draftSoon(); } }, "Effacer");
  const nameId = h("input", { class: "txt", placeholder: "Identité supposée (facultatif)", style: { maxWidth: "300px" }, list: "species-list", oninput: draftSoon });
  const bKeep = h("button", { class: "btn ghost", onclick: () => runKeep() }, "📌  Conserver l'observation");
  const P = new FormPage("identifier", [bId, bCl, h("span", { class: "grow" }), nameId, bKeep], ID_EXCLUDE); App.nameId = nameId;
  const thr = h("select", { class: "txt", style: { width: "88px", minHeight: "34px", padding: "4px 8px", fontSize: "14px" }, onchange: () => showResults() }, [.01, .05, .10, .20, .30].map(v => h("option", { value: v, selected: v === .05 }, Math.round(v * 100) + " %")));
  const thrL = h("span", { class: "muted" }, "Seuil de probabilité"), note = h("div", { class: "muted" }), body = h("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } });
  const res = h("div", { class: "card results hidden" }, h("div", { class: "rhead" }, h("span", { class: "ttl" }, "Résultats"), thrL, thr, h("button", { class: "btn mini", onclick: () => res.classList.add("hidden") }, "✕")), note, body);
  P.extra.append(res); P.form.on("valid", ok => { bId.disabled = !ok; bKeep.disabled = !ok; }); P.form.on("edited", draftSoon);
  let pred = null;
  function runId() {
    let q; try { q = P.form.get(); } catch (e) { return info("Champs invalides", "Corrigez les champs en rouge :\n" + e.message); }
    if (!Object.keys(informative(q)).length) return info("Info", "Renseignez au moins un critère d'observation.");
    const data = Store.traitsBySpecies(), sim = Object.fromEntries(identify(q, data).map(([s, n, c]) => [n, [s, c]])); MM.refresh();
    pred = [data, sim, MM.predict(q), q]; showResults(); res.classList.remove("hidden"); res.scrollTop = 0; }
  function worstOf(data, nm) { const ed = (data[nm] && data[nm].comestibilite || []).map(String).filter(v => EDIBLE.includes(v)); return ed.length ? ed.reduce((a, b) => EDIBLE.indexOf(b) > EDIBLE.indexOf(a) ? b : a) : null; }
  function showResults() {
    if (!pred) return; const [data, sim, probs, q] = pred, model = probs ? MM.model : null, t = +thr.value, useModel = !!probs; body.innerHTML = ""; thr.classList.toggle("hidden", !useModel); thrL.classList.toggle("hidden", !useModel);
    let items;
    if (useModel) { items = probs.filter(([, p]) => p >= t).slice(0, 6);
      note.textContent = "🧠  Probabilités estimées par le modèle, relatives aux seules espèces de référence de la base (jamais une certitude). ⚠ À faire valider par un expert avant toute consommation ; la pastille de danger est celle de l'espèce de référence, pas une analyse de votre spécimen.";
      if (!items.length) { const b = probs[0]; body.append(h("div", {}, `Aucune espèce n'atteint le seuil de ${Math.round(t * 100)} %. Meilleure hypothèse : ${b[0]} (${pct0(b[1])}). Baissez le seuil ou précisez des critères.`)); items = [b]; } }
    else { const why = MM.status === "nodata" ? "il faut au moins 2 espèces de référence" : "aucun critère utilisable par le modèle";
      note.textContent = `Classement par similarité simple (modèle inactif : ${why}). ⚠ Indicatif : à faire valider par un expert avant toute consommation ; la pastille de danger est celle de l'espèce de référence, pas une analyse de votre spécimen.`;
      items = Object.entries(sim).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([n, [s]]) => [n, s / 100]); if (!items.length) body.append(h("div", {}, "Aucune espèce de référence comparable dans la base.")); }
    items.forEach(([name, p], r) => { const rank = r + 1, score = 100 * p, n = (sim[name] || [0, 0])[1];
      const th = h("img", { class: "rthumb", src: ghostURL(54, 50), alt: "" }); const files = (data[name] && data[name].images || []).flatMap(v => galleryList(String(v))).filter(f => Store.photoNames.has(f));
      if (files.length) Store.thumbURL(files[0], 54).then(u => { if (u) th.src = u; });
      const worst = worstOf(data, name), top = h("div", { style: { display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" } }, h("span", { class: "rname" }, name));
      if (worst && DANGER[worst]) { const [ic, bg, fg] = DANGER[worst]; top.append(h("span", { class: "pill", style: { background: bg, color: fg } }, `${ic}  ${worst}`)); }
      const ex = explain(name, q, data, model), np = ex.filter(e => e.status === "pour").length, nc = ex.filter(e => e.status === "contre").length;
      const mid = h("div", { class: "rmid" }, top, h("div", { class: "muted", html: [np ? `<span style="color:${D.ACCENT};font-weight:700">✓ ${np}</span> en faveur` : "", nc ? `<span style="color:${D.RED};font-weight:700">✕ ${nc}</span> en défaveur` : ""].filter(Boolean).join("  ·  ") || "aucun critère décisif" }));
      if (worst && !DANGER[worst]) { const c_ = D.TINT_ONLY.comestibilite[worst]; mid.append(h("span", { class: "pill", style: { background: mix(c_, "#FFFFFF", .7), color: mix(c_, "#000000", .6), fontSize: "11px", alignSelf: "flex-start" } }, `${D.EMOJI.comestibilite[worst]} ${worst}`)); }
      const col = score >= (useModel ? 50 : 70) ? D.ACCENT : score >= (useModel ? 20 : 40) ? "#D9A441" : "#C98A7A";
      const why = h("div", { class: "why hidden" }), wb = h("button", { class: "btn mini", onclick: e => { e.stopPropagation(); const on = why.classList.toggle("hidden"); wb.textContent = on ? "Pourquoi ?  ▾" : "Pourquoi ?  ▴"; if (!why.childElementCount) whyPanel(why, ex); } }, "Pourquoi ?  ▾");
      const kb = h("button", { class: "btn mini", onclick: e => { e.stopPropagation(); nameId.value = name; toast(`« ${name} » retenu pour « Conserver l'observation ».`); } }, "Retenir");
      body.append(h("div", { class: "rrow" + (rank === 1 ? " top" : ""), onclick: () => App.openFiche(name) }, h("div", { class: "rank", style: { background: rank <= 3 ? medals[rank - 1] : "#CFC6AE" } }, rank), th, mid,
        h("div", { class: "rbar" }, h("i", { style: { width: Math.round(score) + "%", background: col } })), h("div", { class: "rpct", style: { color: mix(col, "#000000", .25) } }, `${Math.round(score)} %`), wb, kb), why); });
    hint(q, data, probs, sim, model);
  }
  function whyPanel(box, rows) {
    box.append(h("div", {}, explainSentence(rows))); const shown = rows.filter(r => r.status === "pour").slice(0, 4).concat(rows.filter(r => r.status === "contre").slice(0, 4));
    if (shown.length) { const g = h("div", { class: "whyg" });
      for (const r of shown) { const pro = r.status === "pour", col = pro ? D.ACCENT : D.RED, lvl = Math.abs(r.w) < .4 ? 1 : Math.abs(r.w) < .75 ? 2 : 3, go = () => P.form.focusField(r.k);
        g.append(h("b", { style: { color: col }, onclick: go }, pro ? "✓" : "✕"), h("span", { style: { fontWeight: 600 }, onclick: go }, FIELDS[r.k][1]), h("span", { onclick: go }, `vous : ${r.mine}`),
          h("span", { class: "muted wr", onclick: go }, `références : ${r.refs}`), h("span", { class: "wd", style: { color: col, letterSpacing: "1px" }, onclick: go }, "●".repeat(lvl) + "○".repeat(3 - lvl))); }
      box.append(g); }
    const more = rows.filter(r => ["pour", "contre"].includes(r.status) && !shown.includes(r)).map(r => FIELDS[r.k][1]); if (more.length) box.append(h("div", { class: "muted small" }, `Autres critères qui comptent : ${more.join(", ")}.`));
    const neu = rows.filter(r => r.status === "neutre").map(r => FIELDS[r.k][1]), ab = rows.filter(r => r.status === "absent").map(r => FIELDS[r.k][1]);
    const foot = [neu.length ? `Sans effet notable : ${neu.join(", ")}` : "", ab.length ? `Jamais renseignés dans ses références : ${ab.join(", ")}` : ""].filter(Boolean).join(" · "); if (foot) box.append(h("div", { class: "muted small" }, foot)); }
  function hint(q, data, probs, sim, model) {
    let cands; if (probs) cands = probs.slice(0, 4).filter(([, p]) => p >= .03); else { const rk = Object.entries(sim).sort((a, b) => b[1][0] - a[1][0]); cands = rk.slice(0, 3).filter(([, [s]]) => rk.length && s >= rk[0][1][0] - 15).map(([n, [s]]) => [n, s / 100]); }
    const danger = cands.filter(([n]) => DANGER[worstOf(data, n)]), close = cands.length >= 2 && cands[0][1] < (probs ? .85 : 1.01); if (cands.length < 2 || !(close || danger.length)) return;
    const bq = bestQuestion(q, cands, data, model); if (!bq) return; const [k, typ] = bq, warn = danger.length > 0;
    const who = cands.slice(0, 3).map(([n]) => `« ${esc(n)} »` + (DANGER[worstOf(data, n)] ? ` (${DANGER[worstOf(data, n)][0]} ${worstOf(data, n).toLowerCase()})` : "")).join(" et ");
    const blk = D.BLOCKS.find(b => b[2].some(f => f[0] === k))[1].split("·")[1].trim();
    body.append(h("div", { class: "hint", style: { background: warn ? "#FBF1D6" : D.SOFT, border: `1px solid ${warn ? "#EBD597" : "#BFDCC9"}` } },
      h("div", { style: { flex: 1 }, html: `${warn ? "⚠" : "💡"}  Pour départager ${who}, observez « <b>${esc(FIELDS[k][1])}</b> » (${esc(blk)}).<br><span style="color:${D.MUTED}">` + Object.entries(typ).slice(0, 3).map(([n, v]) => `${esc(n)} : ${esc(v)}`).join("  ·  ") + "</span>" }),
      h("button", { class: "btn mini", onclick: () => P.form.focusField(k) }, "Aller au critère  ›"))); }
  async function runKeep() {
    let t; try { t = P.form.get(); } catch (e) { return info("Champs invalides", "Corrigez les champs en rouge :\n" + e.message); }
    if (!Object.keys(informative(t)).length && !("images" in t) && !("notes" in t)) return info("Erreur", "Aucun critère renseigné.");
    const n = nameId.value.trim() ? await resolveName(nameId.value) : UNKNOWN; if (n === null) return;
    await Store.save(n, t, false); info("Observation conservée", `« ${n} » est conservée dans Base de données › À confirmer.\nElle ne sert pas de référence tant que son identité n'est pas confirmée.`);
    P.form.clear(); nameId.value = ""; res.classList.add("hidden"); pred = null; App.refreshAll(); draftSave(); }
  App.resHide = () => res.classList.add("hidden");
  return P;
}

// ---- Enregistrer ----
function buildRegister() {
  const name = h("input", { class: "txt", placeholder: "ex. Cèpe de Bordeaux", style: { maxWidth: "340px" }, list: "species-list", oninput: () => { sync(); draftSoon(); } });
  const bSv = h("button", { class: "btn", onclick: () => run() }, "💾  Enregistrer"), bCl = h("button", { class: "btn ghost", onclick: () => { if (P.built()) P.form.clear(); draftSoon(); } }, "Effacer");
  const P = new FormPage("enregistrer", [h("span", { class: "lbl-muted" }, "Nom du champignon"), name, bSv, bCl, h("span", { class: "grow" })]); App.regName = name;
  const lock = h("div", { class: "muted lockhint" }); P.extra.append(lock);
  P.onForm(f => { f.on("valid", () => sync()); f.on("edited", draftSoon); sync(); });
  function sync() { const n = name.value.trim(); if (P.built()) P.form.setLocked(!n); bSv.disabled = !(n && (P.built() ? P.form._valid : true)); const cnt = Store.speciesCounts()[nameKey(n)] || 0, sim = n && !cnt ? Store.similarSpecies(n) : [];
    lock.textContent = !n ? "🔒  Saisissez d'abord le nom du champignon pour débloquer les champs." : cnt ? `✓  Espèce déjà en référence sous le nom « ${Store.canonical(n)} » (${cnt} observation${plural(cnt)}) : celle-ci s'ajoutera aux autres.`
      : sim.length ? `⚠  Nom proche d'une espèce existante : « ${sim[0]} ». Vérifiez l'orthographe (la question vous sera posée à l'enregistrement).` : "✨  Nouvelle espèce : elle sera ajoutée à la base de référence."; }
  async function run() {
    let n = name.value.trim(); if (!n) return info("Erreur", "Indiquez le nom du champignon."); let t; try { t = P.form.get(); } catch (e) { return info("Champs invalides", "Corrigez les champs en rouge :\n" + e.message); }
    if (!Object.keys(informative(t)).length) return info("Erreur", "Aucun critère renseigné."); n = await resolveName(n); if (n === null) return;
    await Store.save(n, t, true); const k = Object.keys(t).filter(x => !["img", "txt"].includes(FIELDS[x][2])).length; toast(`« ${n} » ajouté aux références (${k} critères).`);
    P.form.clear(); name.value = ""; App.refreshAll(); draftSave(); MM.autoLater(); setTimeout(() => Geo.onTab("enregistrer"), 600); }
  P.sync = sync; sync(); return P;
}

// ---- Base de données ----
function buildData() {
  const D_ = { oid: null, dirty: false, mode: 1 };
  const bRef = h("button", { class: "seg", onclick: () => setMode(1) }), bUnc = h("button", { class: "seg", onclick: () => setMode(0) });
  const search = h("input", { class: "txt", placeholder: "Rechercher une espèce…", oninput: () => reload() }), list = h("div", { class: "list" }), count = h("div", { class: "muted" });
  const srcSel = h("select", { class: "txt", onchange: async () => { if (!(await guard())) return fillSources(); D_.src = srcSel.value === "*" ? ALL_SRC : srcSel.value === "~" ? MINE_SRC : srcSel.value; D_.dirty = false; reload(); } });   // v1.4
  const bSrc = h("button", { class: "btn mini ghost", onclick: () => manageSources() }, "Bases importées…");
  const share = h("div", { class: "card share" }, h("div", { class: "flabel", style: { marginBottom: 0 } }, "Partager la base"), h("div", { class: "r" }, h("button", { class: "btn mini", onclick: () => importDb() }, icon("import"), "Importer…"), h("button", { class: "btn mini", onclick: () => exportDb() }, icon("export"), "Exporter…")));
  share.append(bSrc); D_.src = ALL_SRC;
  const left = h("div", { class: "left" }, h("div", { style: { display: "flex", gap: "6px" } }, bRef, bUnc), srcSel, search, list, count, share);
  function fillSources() {                                                           // « Toutes les bases / Ma base / bases importées » (masqué sans base importée)
    const srcs = Store.sources(); if (D_.src !== ALL_SRC && D_.src !== MINE_SRC && !srcs.some(([n]) => n === D_.src)) D_.src = ALL_SRC; const [r0, u0] = Store.counts(MINE_SRC);
    srcSel.replaceChildren(h("option", { value: "*" }, "Toutes les bases"), h("option", { value: "~" }, `Ma base · ${r0 + u0}`), ...srcs.map(([n, c]) => h("option", { value: n }, `📥 ${n} · ${c}`)));
    srcSel.value = D_.src === ALL_SRC ? "*" : D_.src === MINE_SRC ? "~" : D_.src; srcSel.classList.toggle("hidden", !srcs.length); bSrc.classList.toggle("hidden", !srcs.length); }
  async function manageSources() {                                                  // renommer (ou réunir), intégrer à votre base, supprimer
    if (!(await guard())) return; D_.dirty = false;
    for (;;) { const srcs = Store.sources(); if (!srcs.length) break; let act = null;
      const rows = h("div", { class: "srclist" }, srcs.map(([n, c]) => h("div", { class: "srow" }, h("div", { class: "grow" }, h("b", {}, n), h("div", { class: "muted" }, `${c} entrée${plural(c)}`)),
        h("button", { class: "btn mini ghost", onclick: () => { act = ["ren", n]; bg().click(); } }, "Renommer"), h("button", { class: "btn mini ghost", onclick: () => { act = ["adopt", n]; bg().click(); } }, "Intégrer à ma base"),
        h("button", { class: "btn mini danger", onclick: () => { act = ["del", n, c]; bg().click(); } }, "Supprimer"))));
      const bg = () => rows.closest(".modal-bg");
      await ask("Bases importées", "Elles servent à identifier (leurs références entraînent le modèle) mais ne comptent pas dans votre Collection ni vos succès.", [{ text: "Fermer" }], rows);
      if (!act) break; const [k, n, c] = act;
      if (k === "ren") { const nw = cleanSource(await askText("Renommer la base", "Nouveau nom (un nom existant réunit les deux bases) :", n, "Renommer")); if (nw && nw !== n) { await Store.renameSource(n, nw); if (D_.src === n) D_.src = nw; } }
      else if (k === "adopt") { if (await confirmBox("Intégrer à ma base", `Les entrées de « ${n} » deviendront vos observations : elles compteront dans votre Collection et vos succès.\n\nContinuer ?`)) await Store.adoptSource(n); }
      else if (await confirmBox("Supprimer la base", `Supprimer définitivement les ${c} entrée${plural(c)} de « ${n} » ?\nVos propres observations ne sont pas touchées.`, "Supprimer", "Annuler")) await Store.deleteSource(n);
      show(null); reload(); App.refreshAll(); MM.autoLater(); } }
  const name = h("input", { class: "txt", list: "species-list", oninput: () => { D_.dirty = true; draftSoon(); } }), meta = h("div", { class: "muted" });
  const bFiche = h("button", { class: "btn ghost", onclick: () => App.openFiche(name.value.trim()) }, "Fiche"), bSave = h("button", { class: "btn", onclick: () => save() }, "💾  Enregistrer");
  const bConf = h("button", { class: "btn", onclick: () => setStatus(true) }, "✔  Confirmer l'identité"), bDem = h("button", { class: "btn ghost", onclick: () => setStatus(false) }, "↩  À confirmer");
  const bDel = h("button", { class: "btn danger", onclick: () => del() }, "🗑");
  const empty = h("div", { class: "empty" }, h("img", { src: ghostURL(120, 70), alt: "" }), "Sélectionnez une entrée dans la liste\npour la consulter ou la modifier.");
  const P = new FormPage("base", [h("span", { class: "lbl-muted" }, "Nom"), name, h("div", { class: "bacts" }, bFiche, bSave, bConf, bDem, bDel)], new Set(), false);   // v1.4 : disposition fixe (voir .dbar)
  P.bar.classList.add("dbar");
  P.el.className = "page off"; P.el.innerHTML = ""; const right = h("div", { class: "right" }, P.bar, meta, P.extra, empty, P.slot); P.el.append(h("div", { class: "split" }, left, right)); P.sum.remove();
  P.onForm(f => { f.on("edited", () => { D_.dirty = true; draftSoon(); }); f.on("valid", ok => bSave.disabled = !(ok && D_.oid !== null)); });
  async function guard() { return !D_.dirty || await confirmBox("Modifications non enregistrées", "Abandonner les modifications en cours ?"); }
  async function setMode(m) { if (m !== D_.mode && !(await guard())) return; if (m !== D_.mode) { D_.mode = m; show(null); } reload(); }
  function reload() {
    fillSources(); const txt = cf(search.value.trim()), rows = Store.observations(D_.mode, D_.src), [ref, unc] = Store.counts(D_.src); bRef.textContent = `📚  Références · ${ref}`; bUnc.textContent = `🔎  À confirmer · ${unc}`;
    bRef.classList.toggle("on", D_.mode === 1); bUnc.classList.toggle("on", D_.mode === 0); list.innerHTML = ""; let n = 0; const frag = document.createDocumentFragment();
    for (const o of rows) { if (txt && !cf(o.sp).includes(txt)) continue; n++; const c = Store.nCrit(o);
      frag.append(h("div", { class: "li" + (o.id === D_.oid ? " on" : ""), "data-id": o.id, onclick: () => pick(o.id) }, h("div", { class: "a" }, o.sp), h("div", { class: "b" }, `${localDate(o.created_at)}  ·  ${c} critère${plural(c)}` + (o.src && D_.src === ALL_SRC ? `  ·  📥 ${o.src}` : "")))); }
    list.append(frag); count.textContent = `${n} entrée(s) sur ${rows.length}`; if (D_.oid !== null && !rows.some(o => o.id === D_.oid)) show(null); }
  async function pick(id) { if (id === D_.oid) return; if (!(await guard())) return; show(id); list.querySelectorAll(".li").forEach(e => e.classList.toggle("on", +e.dataset.id === id)); }
  function show(id) {
    D_.oid = id; const on = id !== null; const o = on ? Store.obs.get(id) : null; empty.classList.toggle("hidden", on); P.slot.classList.toggle("hidden", !on); name.disabled = !on; bDel.disabled = !on;
    bFiche.disabled = !(on && Store.speciesCounts()[nameKey(o.sp)]); bConf.classList.toggle("hidden", !(on && D_.mode === 0)); bDem.classList.toggle("hidden", !(on && D_.mode === 1));
    if (!on) { name.value = ""; meta.textContent = ""; bSave.disabled = true; if (P.built()) P.form.clear(); }
    else { name.value = o.sp; meta.textContent = `n°${id}  ·  ${o.created_at}  ·  ${D_.mode === 1 ? "référence" : "à confirmer"}  ·  ` + (o.src ? `📥 base importée « ${o.src} »` : "votre observation"); P.form.load(o.traits); bSave.disabled = !P.form._valid; }
    D_.dirty = false; }
  async function commit() {
    let n = name.value.trim(); if (!n) { info("Erreur", "Indiquez le nom du champignon."); return false; }
    let t; try { t = P.form.get(); } catch (e) { info("Champs invalides", "Corrigez les champs en rouge :\n" + e.message); return false; }
    if (!Object.keys(t).length) { info("Erreur", "Aucun critère renseigné : supprimez l'entrée si elle est inutile."); return false; }
    if (nameKey(n) !== nameKey(Store.obs.get(D_.oid).sp)) { n = await resolveName(n); if (n === null) return false; name.value = n; }
    await Store.update(D_.oid, n, t); D_.dirty = false; return true; }
  async function save() { if (!(await commit())) return; const k = Object.keys(P.form.get()).filter(x => !["img", "txt"].includes(FIELDS[x][2])).length; reload(); App.refreshAll(); MM.autoLater(); draftSave();
    toast(`« ${name.value.trim()} » modifié (${k} critères).`); }
  async function setStatus(certain) { if (D_.oid === null) return; const nm = name.value.trim();
    if (certain) { if (!nm || cf(nm) === cf(UNKNOWN)) return info("Nom manquant", "Donnez d'abord à cette entrée le nom exact de l'espèce.");
      if (!(await confirmBox("Confirmer l'identité", `« ${nm} » deviendra une observation de RÉFÉRENCE : elle servira à identifier d'autres champignons.\n\nSon identité est-elle certaine à 100 % ?`))) return; }
    else if (!(await confirmBox("Remettre à confirmer", `« ${nm} » ne servira plus de référence pour l'identification. Continuer ?`))) return;
    if (!(await commit())) return; await Store.setCertain(D_.oid, certain); show(null); reload(); App.refreshAll(); MM.autoLater(); draftSave(); }
  async function del() { if (!(await confirmBox("Supprimer", `Supprimer définitivement cette entrée (${name.value}) ?`, "Supprimer", "Annuler"))) return; await Store.remove(D_.oid); D_.oid = null; D_.dirty = false; reload(); App.refreshAll(); MM.autoLater(); draftSave(); }
  async function exportDb() {
    const [ref, unc] = Store.counts(); if (!(ref + unc)) return info("Base vide", "Il n'y a encore aucune entrée à exporter.");
    const [r0, u0] = Store.counts(MINE_SRC), imp = ref + unc - r0 - u0, ns = Store.sources().length;
    const cb = h("input", { type: "checkbox", checked: true }), cbi = h("input", { type: "checkbox", checked: true });
    const opts = h("div", { class: "opts" }, h("label", { class: "check" }, cb, "Inclure les photos jointes"),
      imp ? h("label", { class: "check" }, cbi, h("span", {}, `Inclure les bases importées (${imp} entrée${plural(imp)})`, h("small", {}, "Elles restent séparées de vos observations à l'import ; décochez pour ne partager que les vôtres."))) : null);
    const i = await ask("Exporter la base", `Votre base : ${r0} référence${plural(r0)} et ${u0} observation${plural(u0)} à confirmer.` + (imp ? `\nBases importées : ${imp} entrée${plural(imp)} (${ns} base${plural(ns)}).` : ""),
      [{ text: "Annuler", ghost: true }, { text: "Références seules", ghost: true }, { text: "Toutes les entrées" }], opts);
    const src = imp && !cbi.checked ? MINE_SRC : ALL_SRC, [rs, us] = Store.counts(src);
    if (i < 1) return; if (!(i === 1 ? rs : rs + us)) return info("Rien à exporter", "Aucune entrée ne correspond à ce choix."); toast("Préparation du fichier…", 1500);
    const [blob, n, sp, im] = await Store.exportBundle(i === 1 ? 1 : null, cb.checked, src); const fname = `anatomyco-${i === 1 ? "references" : "base"}-${new Date().toISOString().slice(0, 10)}.${D.BUNDLE_EXT}`;
    if (await saveBlob(blob, fname)) toast(`${n} entrée${plural(n)} (${sp} espèce${plural(sp)}) et ${im} photo${plural(im)} exportées dans « ${fname} ».`, 4500); }
  async function importDb() {
    if (!(await guard())) return; const [f] = await pickFile(""); if (!f) return; let buf, obs, rej;
    try { buf = await f.arrayBuffer(); [obs, rej] = Store.readBundle(buf); } catch (e) { return info("Import impossible", e.message || String(e)); }
    const rejTxt = rej.length ? `\n\n⚠ ${rej.length} entrée${plural(rej.length)} contenant des données invalides ${rej.length > 1 ? "seront ignorées" : "sera ignorée"}, par exemple :\n` + rej.slice(0, 5).map(([s, w]) => `• ${s} — ${w}`).join("\n") + (rej.length > 5 ? `\n… et ${rej.length - 5} autres.` : "") : "";
    if (!obs.length) return info("Rien à importer", "Ce fichier ne contient aucune entrée valide." + rejTxt);
    const ref = obs.filter(o => o[1]).length, sp = new Set(obs.map(o => cf(o[0]))).size;
    const inner = [...new Set(obs.map(o => o[4]).filter(Boolean))], nIn = obs.filter(o => o[4]).length, srcs = Store.sources().map(([n]) => n);
    const nameIn = h("input", { class: "txt", value: defaultSourceName(f.name), maxlength: 80, list: "src-list" }), dl = h("datalist", { id: "src-list" }, srcs.map(n => h("option", { value: n })));
    const form = h("div", { class: "opts" },
      h("div", { class: "flabel" }, "À qui sont ces observations ?"),
      radio("own", "ext", "À quelqu'un d'autre : une base externe, gardée à part", "Ses références servent à identifier, mais ne comptent ni dans votre Collection ni dans vos succès.", true),
      h("div", { class: "indent" }, h("div", { class: "muted" }, "Nom de la base"), nameIn, dl, h("small", { class: "muted" }, srcs.length ? "Même nom qu'une base déjà importée : les nouvelles entrées la complètent, sans doublons." : "Ce nom permet de retrouver, filtrer ou retirer ces entrées plus tard.")),
      radio("own", "mine", "À moi : une sauvegarde, ou mes observations d'un autre appareil", "Elles rejoignent votre base et comptent dans votre Collection ; les bases importées du fichier restent à part."),
      h("div", { class: "flabel", style: { marginTop: "10px" } }, "Statut des entrées"),
      radio("st", "keep", "Garder leur statut", "Références et observations à confirmer", true), radio("st", "unc", "Tout mettre « à confirmer »", "Rien ne sert à identifier avant votre confirmation"));
    form.addEventListener("change", () => nameIn.disabled = radioVal(form, "own") !== "ext");
    const i = await ask("Importer une base", `${f.name}\n${obs.length} entrée${plural(obs.length)} · ${sp} espèce${plural(sp)}, dont ${ref} référence${plural(ref)} et ${obs.length - ref} à confirmer.`
      + (inner.length ? `\n${nIn} de ces entrées viennent elles-mêmes de bases importées : ${inner.slice(0, 3).join(", ")}${inner.length > 3 ? "…" : ""}.` : "") + rejTxt,
      [{ text: "Annuler", ghost: true }, { text: "Importer" }], form); if (i < 1) return;
    const ext = radioVal(form, "own") === "ext", source = ext ? (cleanSource(nameIn.value) || defaultSourceName(f.name)) : null, keep = radioVal(form, "st") === "keep";
    const mine0 = Store.counts(MINE_SRC).reduce((a, b) => a + b, 0); toast("Import en cours…", 2000); let r; try { r = await Store.importBundle(buf, keep ? null : false, source); } catch (e) { return info("Import impossible", "L'import a échoué :\n" + (e.message || e)); }
    const [added, dup, copied, rj] = r; show(null); reload(); App.refreshAll(); MM.autoLater();
    info("Base importée", `${added} entrée${plural(added)} ajoutée${plural(added)}${source ? ` à la base importée « ${source} »` : (() => { const k = Store.counts(MINE_SRC).reduce((a, b) => a + b, 0) - mine0; return k === added ? " à votre base" : ` : ${k} à votre base, les autres à leurs bases importées`; })()}, ${copied} photo${plural(copied)} copiée${plural(copied)}.` + (dup ? `\n${dup} entrée${plural(dup)} déjà présente${plural(dup)}, ignorée${plural(dup)}.` : "") + (rj.length ? `\n${rj.length} entrée${plural(rj.length)} rejetée${plural(rj.length)} (données invalides).` : "")); }
  Object.assign(P, { reload, setMode, show, select: id => { show(id); reload(); setTimeout(() => { const e = list.querySelector(`[data-id="${id}"]`); if (e) e.scrollIntoView({ block: "center" }); }, 50); }, state: D_, nameEl: name, search });
  P.show = () => reload(); empty.classList.remove("hidden"); P.slot.classList.add("hidden"); reload(); return P;
}

// ---- Collection (« Galerie » avant la v1.3) : avancement de la collection façon jeu, puis toutes les photos ----
const frInt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
const rankOf = n => { let i = 0; D.RANKS.forEach((r, k) => { if (n >= r[0]) i = k; }); return [D.RANKS[i], D.RANKS[i + 1] || null]; };
const badgesWon = st => new Set(D.BADGES.filter(b => st[b[4]] >= b[5]).map(b => b[0]));
const frDate = s => /^\d{4}-\d{2}-\d{2}/.test(s || "") ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : (s || "").slice(0, 10);
function collectionHeader() {
  const tile = (emo, label, tip, bar) => { const n = h("div", { class: "n" }), s = h("div", { class: "s" }), b = bar ? h("div", { class: "pbar thin" }, h("i")) : null;
    const el = h("div", { class: "ctile", onclick: () => bubble(el, tip) }, h("div", { class: "l" }, emo + "  " + label.toUpperCase()), n, b, s); return { el, n, s, b }; };
  const tSp = tile("🍄", "Espèces trouvées", `Espèces différentes parmi vos références (identité certaine). Pour mesurer le chemin : environ ${frInt(D.KNOWN_SPECIES)} espèces de champignons à chapeau sont décrites dans le monde (champignons à lames, bolets, russules, lactaires…).`, true);
  const tObs = tile("📒", "Observations", "Toutes vos entrées : références et observations à confirmer. Les bases importées ne comptent pas dans votre collection."), tPh = tile("📷", "Photos", "Photos jointes à vos observations");
  const tDay = tile("📅", "Sorties", "Jours différents où vous avez noté au moins une observation, et saisons couvertes");
  const emb = h("div", { class: "cemb" }), rk = h("div", { class: "rname" }), rbar = h("div", { class: "pbar" }, h("i")), rtx = h("div", { class: "muted" });
  const rankTip = "Rang du cueilleur, selon le nombre d'espèces de référence : " + D.RANKS.map(([n, t, e]) => `${e} ${t} (${frInt(n)})`).join(" · ");
  const rank = h("div", { class: "crank", onclick: () => bubble(rank, rankTip) }, emb, h("div", { class: "grow" }, rk, rbar, rtx));
  const blbl = h("div", { class: "flabel" }), medals = h("div", { class: "medals" });
  const el = h("div", { class: "card chead" }, h("div", { class: "ctiles" }, tSp.el, tObs.el, tPh.el, tDay.el), h("div", { class: "crow" }, rank, h("div", { class: "cbadges" }, blbl, medals)));
  function set(st) {
    const n = st.species, small = t => h("small", {}, t);
    tSp.n.replaceChildren(frInt(n), small(`  / ≈ ${frInt(D.KNOWN_SPECIES)}`)); tSp.s.textContent = `espèces à chapeau décrites dans le monde · ${(100 * n / D.KNOWN_SPECIES).toFixed(2).replace(".", ",")} %`;
    tSp.b.firstChild.style.width = Math.max(n ? 1.2 : 0, 100 * n / D.KNOWN_SPECIES) + "%";
    tObs.n.replaceChildren(frInt(st.obs)); tObs.s.textContent = `${frInt(st.ref)} référence${plural(st.ref)} · ${frInt(st.unc)} à confirmer` + (st.imported ? ` · + ${frInt(st.imported)} dans les bases importées (hors collection)` : "");
    tPh.n.replaceChildren(frInt(st.photos)); tPh.s.textContent = st.photos ? "jointes à vos observations" : "ajoutez-en dans le bloc « Images »";
    tDay.n.replaceChildren(frInt(st.days)); tDay.s.textContent = `jour${plural(st.days)} de cueillette · ${st.seasons}/4 saisons`;
    const [[lo, title, emo], nxt] = rankOf(n); emb.textContent = emo; rk.textContent = "Rang : " + title;
    if (nxt) { rbar.firstChild.style.width = (100 * (n - lo) / (nxt[0] - lo)) + "%"; const k = nxt[0] - n; rtx.textContent = `Encore ${frInt(k)} espèce${plural(k)} de référence avant « ${nxt[1]} » ${nxt[2]}`; }
    else { rbar.firstChild.style.width = "100%"; rtx.textContent = "Rang le plus haut atteint : bravo !"; }
    const won = badgesWon(st); blbl.textContent = `SUCCÈS · ${won.size} / ${D.BADGES.length}`;
    medals.replaceChildren(...D.BADGES.map(([key, emo, ttl, cond, stat, goal]) => { const v = st[stat], ok = v >= goal;
      const m = h("button", { class: "medal" + (ok ? " won" : ""), style: { "--p": Math.min(1, v / goal) }, "aria-label": ttl }, h("span", {}, emo));
      m.onclick = () => bubble(m, `${emo} ${ttl} — ${cond}. ` + (ok ? "✔ Succès obtenu" : `Progression : ${Math.min(v, goal)} / ${goal}`)); return m; }));
    tSp.el.onclick = () => bubble(tSp.el, `Pour mesurer le chemin : environ ${frInt(D.KNOWN_SPECIES)} espèces de champignons à chapeau sont décrites dans le monde (champignons à lames, bolets, russules, lactaires…).` + (st.latest ? ` Dernière nouvelle espèce : ${st.latest[0]} (${frDate(st.latest[1])}).` : "")); }
  return { el, set };
}
// v1.3 : annonce d'une nouvelle espèce, d'un succès ou d'un rang (après un enregistrement, une confirmation, un import…)
App.collAnnounce = () => {
  const st = Store.collectionStats(), snap = [new Set(st.names.keys()), badgesWon(st), rankOf(st.species)[0]], prev = App._coll; App._coll = snap; if (!prev) return;
  const lines = [], nw = [...snap[0]].filter(k => !prev[0].has(k));
  if (nw.length && snap[0].size > prev[0].size) lines.push(nw.length === 1 ? ["🍄  ", h("b", {}, "Nouvelle espèce dans votre collection"), ` : ${st.names.get(nw[0])}  ·  ${frInt(st.species)} / ≈ ${frInt(D.KNOWN_SPECIES)}`]
    : ["🍄  ", h("b", {}, `${nw.length} nouvelles espèces dans votre collection`), `  ·  ${frInt(st.species)} / ≈ ${frInt(D.KNOWN_SPECIES)}`]);
  const nb = D.BADGES.filter(b => snap[1].has(b[0]) && !prev[1].has(b[0]));                // plusieurs succès d'un coup (import) : une seule ligne
  if (nb.length > 2) lines.push(["🏅  ", h("b", {}, `${nb.length} succès obtenus`), " : " + nb.map(b => b[1] + " " + b[2]).join(", ")]);
  else for (const b of nb) lines.push([b[1] + "  ", h("b", {}, "Succès obtenu : " + b[2]), " — " + b[3]]);
  if (snap[2][0] > prev[2][0]) lines.push([snap[2][2] + "  ", h("b", {}, "Nouveau rang : " + snap[2][1])]);
  if (!lines.length) return; document.querySelectorAll(".ctoast").forEach(t => t.remove()); clearTimeout(App._collT);   // bandeau à part, en haut : ne remplace pas les autres messages
  const t = h("div", { class: "ctoast", onclick: () => t.remove() }, lines.map(l => h("div", {}, l))); document.body.append(t); App._collT = setTimeout(() => t.remove(), 9000); };
function buildGallery() {
  let mode = null, items = [], shown = [];
  const search = h("input", { class: "txt", placeholder: "Rechercher une espèce…", oninput: () => apply() }); const segs = [[null, "Toutes"], [1, "✔  Références"], [0, "🔎  À confirmer"]].map(([m, t]) => h("button", { class: "seg", onclick: () => { mode = m; apply(); } }, t));
  const count = h("span", { class: "muted" }), grid = h("div", { class: "ggrid" }), empty = h("div", { class: "empty" }, h("img", { src: ghostURL(120, 70) }), "Aucune photo dans la collection pour l'instant.\nAjoutez des images dans le bloc « Images » d'une observation enregistrée.");
  const head = collectionHeader();
  const impC = h("input", { type: "checkbox" }), impL = h("label", { class: "check small" }, impC, "Bases importées");   // v1.4 : photos des bases importées (hors collection)
  let res; impC.addEventListener("change", () => res.show());
  const el = h("div", { class: "page off coll" }, head.el, h("div", { class: "card bar" }, h("div", { class: "grow", style: { minWidth: "200px" } }, search), segs, impL, count), grid, empty);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const im = e.target; io.unobserve(im); Store.thumbURL(im.dataset.n, 168).then(u => { if (u) im.src = u; }); } }), { root: grid, rootMargin: "300px" });
  function apply() {
    const txt = cf(search.value.trim()); shown = items.filter(it => (!txt || cf(it[2]).includes(txt)) && (mode === null || +it[4] === mode)); segs.forEach((s, i) => s.classList.toggle("on", [null, 1, 0][i] === mode));
    const nsp = new Set(shown.map(it => cf(it[2]))).size; count.textContent = `${shown.length} photo${plural(shown.length)} · ${nsp} espèce${plural(nsp)}`; grid.innerHTML = ""; const frag = document.createDocumentFragment();
    shown.forEach((it, i) => { const im = h("img", { alt: "", "data-n": it[0] }); io.observe(im);
      frag.append(h("div", { class: "gtile", onclick: () => Viewer.open(shown, i, (oid, c) => App.openObs(oid, c)) }, im, h("div", { class: "a" }, it[2]), h("div", { class: "b" }, `${localDate(it[3])}  ·  ${it[4] ? "✔" : "🔎"}`))); });
    grid.append(frag); empty.classList.toggle("hidden", !!items.length); grid.classList.toggle("hidden", !items.length); }
  return res = { el, show() { const st = Store.collectionStats(); impL.classList.toggle("hidden", !st.imported); items = Store.images(false, null, st.imported && impC.checked ? ALL_SRC : MINE_SRC); head.set(st); apply(); } };
}

// ---- Carte ----
const MAP_COL = { status: ["Statut", [["Référence", D.ACCENT], ["À confirmer", D.MAP_UNC]], it => it[3] ? "Référence" : "À confirmer"],
  season: ["Saison", D.SEASON_UI.map(([n, , c]) => [n, c]).concat([[D.MAP_NA, D.MAP_NA_COLOR]]), it => { const i = seasonIndex(String(it[6].saison || "")); return i >= 0 ? D.SEASON_UI[Math.floor(i / 3)][0] : D.MAP_NA; }],
  quality: ["Qualité", D.QUALITY_GROUPS.map(([g, , c]) => [g, c]).concat([[D.MAP_NA, D.MAP_NA_COLOR]]), it => { const v = String(it[6].comestibilite || ""); const g = D.QUALITY_GROUPS.find(([, vals]) => vals.includes(v)); return g ? g[0] : D.MAP_NA; }] };
const merc = (lat, lon) => { const la = Math.max(-D.MAP_LAT, Math.min(D.MAP_LAT, lat)) * Math.PI / 180; return [lon, -Math.log(Math.tan(Math.PI / 4 + la / 2)) * 180 / Math.PI]; };
const mercInv = (x, y) => [(2 * Math.atan(Math.exp(-y * Math.PI / 180)) - Math.PI / 2) * 180 / Math.PI, x];
let _world = null;
function worldPath() { if (_world) return _world; const p = new Path2D();
  for (const country of WORLD.split("|").filter(Boolean)) for (const ring of country.split(";").slice(1)) { let x = 0, y = 0, first = true;
    for (const tok of ring.split(" ")) { const [dx, dy] = tok.split(",").map(Number); x += dx; y += dy; const [mx, my] = merc(y / 10, x / 10); if (first) { p.moveTo(mx, my); first = false; } else p.lineTo(mx, my); } p.closePath(); }
  return _world = p; }
function buildMap() {
  let items = [], mode = null, coloring = "status", first = true; const R = 14;
  const search = h("input", { class: "txt", placeholder: "Rechercher une espèce…", oninput: () => apply(true) }), count = h("span", { class: "muted" }), resetB = h("button", { class: "btn mini", onclick: () => reset() }, "Réinitialiser les filtres");
  const togg = h("button", { class: "btn mini", onclick: () => filters.classList.toggle("closed") }, "☰ Filtres");
  const segs = [[null, "Toutes"], [1, "Références"], [0, "À confirmer"]].map(([m, t]) => h("button", { class: "seg", onclick: () => { mode = m; apply(true); } }, t));
  const facet = (label, color) => { const b = h("button", { class: "facet", onclick: () => { b.classList.toggle("on"); apply(true); } }, h("span", { class: "d", style: { background: color } }), h("span", {}, label), h("span", { class: "n" }, "0")); b.key = label; return b; };
  const fSeason = D.SEASON_UI.map(([n, , c]) => facet(n, c)), fQual = D.QUALITY_GROUPS.map(([g, , c]) => facet(g, c));
  const ECO = [["biotope", "Tous les milieux"], ["substrat", "Tous les substrats"], ["arbre_hote", "Tous les arbres hôtes"]]; const eco = {};
  for (const [k] of ECO) eco[k] = h("select", { class: "txt", onchange: () => apply(true) });
  const fPhoto = h("button", { class: "seg", onclick: () => { fPhoto.classList.toggle("on"); apply(true); } }, "🖼   Avec photos seulement");
  const colB = Object.entries(MAP_COL).map(([k, [t]]) => h("button", { class: "seg", onclick: () => { coloring = k; sync(); draw(); } }, t));
  const filters = h("div", { class: "card filters closed" }, h("h4", {}, "STATUT"), h("div", { style: { display: "flex", gap: "6px" } }, segs), h("h4", {}, "SAISON"), fSeason, h("h4", {}, "QUALITÉ"), fQual,
    h("h4", {}, "MILIEU"), ECO.map(([k]) => eco[k]), h("div", { style: { height: "4px" } }), fPhoto, h("h4", {}, "COULEUR DES POINTS"), h("div", { style: { display: "flex", gap: "6px" } }, colB));
  if (innerWidth > 1000) filters.classList.remove("closed");
  const cv = h("canvas"), wrap = h("div", { class: "mapwrap" }, cv, h("div", { class: "mapbtns" }, h("button", { onclick: () => zoom(2) }, "+"), h("button", { onclick: () => zoom(.5) }, "−"), h("button", { onclick: () => fit() }, icon("fit")), h("button", { onclick: () => world() }, icon("globe"))));
  const el = h("div", { class: "page off" }, h("div", { class: "card bar" }, togg, h("div", { class: "grow", style: { minWidth: "200px" } }, search), count, resetB), h("div", { style: { flex: 1, minHeight: 0, display: "flex", gap: "14px", position: "relative" } }, filters, wrap));
  const V = { k: 0, cx: 0, cy: 0, W: 0, H: 0, pts: [], groups: [] };
  const ybounds = () => [merc(D.MAP_TOP, 0)[1], merc(D.MAP_BOTTOM, 0)[1]];
  const kmin = () => { const [y0, y1] = ybounds(); return Math.max(V.W / 360, V.H / (y1 - y0)); };
  function clamp() { V.k = Math.max(kmin(), Math.min(D.MAP_KMAX, V.k || kmin())); const hw = V.W / 2 / V.k, hh = V.H / 2 / V.k, [y0, y1] = ybounds(); V.cx = Math.max(-180 + hw, Math.min(180 - hw, V.cx)); V.cy = Math.max(y0 + hh, Math.min(y1 - hh, V.cy)); }
  const toScreen = (x, y) => [V.W / 2 + (x - V.cx) * V.k, V.H / 2 + (y - V.cy) * V.k], toMap = (sx, sy) => [V.cx + (sx - V.W / 2) / V.k, V.cy + (sy - V.H / 2) / V.k];
  function world() { V.k = 0; V.cx = 12; V.cy = merc(30, 0)[1]; clamp(); regroup(); }
  function fit(pts = null) { pts = pts || V.pts; if (!pts.length) return world(); const xy = pts.map(p => merc(p[4], p[5])), xs = xy.map(a => a[0]), ys = xy.map(a => a[1]);
    V.cx = (Math.min(...xs) + Math.max(...xs)) / 2; V.cy = (Math.min(...ys) + Math.max(...ys)) / 2; V.k = Math.min(V.W * .78 / Math.max(Math.max(...xs) - Math.min(...xs), 1e-6), V.H * .72 / Math.max(Math.max(...ys) - Math.min(...ys), 1e-6), 90); clamp(); regroup(); }
  function zoom(f, at = null) { at = at || [V.W / 2, V.H / 2]; const [mx, my] = toMap(...at); V.k *= f; clamp(); V.cx = mx - (at[0] - V.W / 2) / V.k; V.cy = my - (at[1] - V.H / 2) / V.k; clamp(); regroup(); }
  function regroup() {                                                              // même regroupement que la version PC (grille de cases de 2R pixels)
    if (V._src !== V.pts) { V._src = V.pts; V._xy = V.pts.slice().sort((a, b) => b[4] - a[4] || a[5] - b[5]).map(p => [p, merc(p[4], p[5])]); }
    const D2 = 2 * R, ox = V.W / 2 - V.cx * V.k, oy = V.H / 2 - V.cy * V.k, G = [], cells = new Map();
    for (const [pt, [mx, my]] of V._xy) { const x = ox + mx * V.k, y = oy + my * V.k; if (!(x >= -40 && x <= V.W + 40 && y >= -40 && y <= V.H + 40)) continue;
      const cx = Math.floor(x / D2), cy = Math.floor(y / D2); let best = null;
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const gi of cells.get(i + "," + j) || []) if ((best === null || gi < best) && Math.hypot(G[gi][0] - x, G[gi][1] - y) < D2) best = gi;
      if (best === null) { G.push([x, y, [pt]]); const c = cx + "," + cy; (cells.get(c) || cells.set(c, []).get(c)).push(G.length - 1); continue; }
      const g = G[best], old = Math.floor(g[0] / D2) + "," + Math.floor(g[1] / D2); g[2].push(pt); const n = g[2].length; g[0] += (x - g[0]) / n; g[1] += (y - g[1]) / n;
      const nw = Math.floor(g[0] / D2) + "," + Math.floor(g[1] / D2); if (nw !== old) { const l = cells.get(old); l.splice(l.indexOf(best), 1); (cells.get(nw) || cells.set(nw, []).get(nw)).push(best); } }
    V.groups = G; draw(); }
  const catOf = it => { const [, legend, fn] = MAP_COL[coloring], c = fn(it); return [c, (legend.find(l => l[0] === c) || [0, D.MAP_NA_COLOR])[1]]; };
  function draw() {
    const dpr = devicePixelRatio || 1, W = V.W, H = V.H; if (!W) return; const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = D.MAP_OCEAN; ctx.fillRect(0, 0, W, H); if (!V.k) return;
    ctx.strokeStyle = D.MAP_GRID; ctx.lineWidth = 1; const step = V.k < 6 ? 30 : V.k < 25 ? 10 : V.k < 60 ? 5 : 1; ctx.beginPath();
    for (let lon = -180; lon <= 180; lon += step) { const x = toScreen(lon, 0)[0]; ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let lat = -80; lat <= 80; lat += step) { const y = toScreen(0, merc(lat, 0)[1])[1]; ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    ctx.save(); ctx.setTransform(dpr * V.k, 0, 0, dpr * V.k, dpr * (W / 2 - V.cx * V.k), dpr * (H / 2 - V.cy * V.k)); ctx.fillStyle = D.MAP_LAND; ctx.strokeStyle = D.MAP_BORDER; ctx.lineWidth = .9 / V.k; ctx.lineJoin = "round";
    const wp = worldPath(); ctx.fill(wp, "evenodd"); ctx.stroke(wp); ctx.restore();
    ctx.setLineDash([4, 4]); ctx.strokeStyle = css(rgba(D.MAP_BORDER, 130)); ctx.beginPath(); const ye = toScreen(0, 0)[1]; ctx.moveTo(0, ye); ctx.lineTo(W, ye); ctx.stroke(); ctx.setLineDash([]);
    const ff = getComputedStyle(document.body).fontFamily;
    for (const [x, y, its] of V.groups) { const cats = new Map(); for (const it of its) { const [c, col] = catOf(it); const e = cats.get(c) || [col, 0]; e[1]++; cats.set(c, e); }
      const parts = [...cats.values()].sort((a, b) => b[1] - a[1]), col = parts[0][0];
      if (its.length === 1) { ctx.fillStyle = "rgba(30,42,34,.22)"; ctx.beginPath(); ctx.arc(x + .8, y + 1.6, 8, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 7); ctx.fill(); ctx.stroke(); }
      else { const r = Math.min(22, 11 + 2.6 * Math.log2(its.length));
        if (parts.length === 1) { ctx.fillStyle = css(rgba(col, 60)); ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.fill(); }
        else { let a0 = -Math.PI / 2; for (const [c_, n_] of parts) { const sp = n_ / its.length * 2 * Math.PI; ctx.fillStyle = css(rgba(c_, 215)); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r + 5, a0, a0 + sp); ctx.closePath(); ctx.fill(); a0 += sp; } }
        ctx.fillStyle = col; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `700 ${its.length < 100 ? 12 : 10}px ${ff}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(its.length), x, y + .5); } }
    const present = new Set(V.pts.map(it => catOf(it)[0])), legend = MAP_COL[coloring][1].filter(([t]) => present.has(t));
    if (V.pts.length && legend.length) { ctx.font = `11px ${ff}`; const w = legend.reduce((s, [t]) => s + ctx.measureText(t).width + 30, 16);
      ctx.fillStyle = "rgba(255,255,255,.93)"; ctx.strokeStyle = D.LINE; ctx.beginPath(); ctx.roundRect(12, H - 40, w, 26, 13); ctx.fill(); ctx.stroke(); let lx = 24;
      for (const [t, c] of legend) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(lx + 4, H - 27, 5, 0, 7); ctx.fill(); ctx.fillStyle = D.MUTED; ctx.textAlign = "left"; ctx.fillText(t, lx + 14, H - 26.5); lx += 14 + ctx.measureText(t).width + 16; } }
    if (!V.pts.length) { const msg = V.empty || ""; ctx.font = `13px ${ff}`; ctx.textAlign = "center"; const lines = msg.split("\n"), w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 44;
      ctx.fillStyle = "rgba(255,255,255,.94)"; ctx.strokeStyle = D.LINE; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H / 2 - 28, w, 56, 16); ctx.fill(); ctx.stroke(); ctx.fillStyle = D.MUTED; lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 8 + i * 18)); } }
  function resize() { const r = wrap.getBoundingClientRect(), dpr = devicePixelRatio || 1; if (!r.width) return; V.W = r.width; V.H = r.height; cv.width = Math.round(V.W * dpr); cv.height = Math.round(V.H * dpr); if (V.k) { clamp(); regroup(); } else fit(); }
  new ResizeObserver(() => resize()).observe(wrap);
  const ptrs = new Map(); let drag = null, moved = false, pinch = null, lastTap = 0;
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = false;
    if (ptrs.size === 1) drag = [e.offsetX, e.offsetY, V.cx, V.cy]; else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = [Math.hypot(a[0] - b[0], a[1] - b[1]), V.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; drag = null; } });
  cv.addEventListener("pointermove", e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); const f = pinch[1] * d / pinch[0] / V.k; moved = true; zoom(f, [pinch[2], pinch[3]]); }
    else if (drag) { const dx = e.offsetX - drag[0], dy = e.offsetY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved) { V.cx = drag[2] - dx / V.k; V.cy = drag[3] - dy / V.k; clamp(); regroup(); } } });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (ptrs.size === 0) { const was = drag; drag = null; if (!moved && was) tap(e.offsetX, e.offsetY); } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch = null; drag = null; });
  cv.addEventListener("wheel", e => { e.preventDefault(); zoom(1.0016 ** -e.deltaY, [e.offsetX, e.offsetY]); }, { passive: false });
  function groupAt(x, y) { let best = null, bd = 1e9; for (const g of V.groups) { const d = Math.hypot(g[0] - x, g[1] - y); if (d < bd) { bd = d; best = g; } } return best && bd <= (best[2].length > 1 ? R + 8 : 16) ? best : null; }
  const samePlace = its => { const xy = its.map(it => merc(it[4], it[5])); return Math.max(Math.max(...xy.map(a => a[0])) - Math.min(...xy.map(a => a[0])), Math.max(...xy.map(a => a[1])) - Math.min(...xy.map(a => a[1]))) * D.MAP_KMAX < 2 * R; };
  function tap(x, y) { const now = Date.now(), g = groupAt(x, y);
    if (!g) { if (now - lastTap < 350) zoom(2, [x, y]); lastTap = now; return; }
    const its = g[2]; if (its.length > 1 && !samePlace(its)) return fit(its);
    const sorted = its.slice().sort((a, b) => cf(a[1]) < cf(b[1]) ? -1 : cf(a[1]) > cf(b[1]) ? 1 : a[2] < b[2] ? -1 : 1).slice(0, 30); let chosen = null;
    const list = h("div", { class: "sheetlist" }, sorted.map(it => h("div", { class: "li", onclick: () => { chosen = it; document.querySelector(".modal-bg .btns .btn").click(); } }, h("div", { class: "a" }, `${it[3] ? "✔" : "🔎"}  ${it[1]}`), h("div", { class: "b" }, `${localDate(it[2])}  ·  ${fmtCoord(it[4], it[5])}`))));
    ask(its.length > 1 ? `${its.length} observations à cet endroit` : "Observation", list, ["Fermer"]).then(() => { if (chosen) App.openObs(chosen[0], chosen[3]); }); }
  function sync() { segs.forEach((s, i) => s.classList.toggle("on", [null, 1, 0][i] === mode)); colB.forEach((b, i) => b.classList.toggle("on", Object.keys(MAP_COL)[i] === coloring)); }
  const sel = () => [new Set(fSeason.filter(f => f.classList.contains("on")).map(f => f.key)), new Set(fQual.filter(f => f.classList.contains("on")).map(f => f.key)), Object.fromEntries(Object.entries(eco).filter(([, s]) => s.value).map(([k, s]) => [k, s.value]))];
  function match(it, skip = null) { const [ss, qs, ec] = sel(), tr = it[6], txt = cf(search.value.trim());
    if (txt && !cf(it[1]).includes(txt)) return false; if (skip !== "status" && mode !== null && +it[3] !== mode) return false;
    if (skip !== "season" && ss.size && !ss.has(MAP_COL.season[2](it))) return false; if (skip !== "quality" && qs.size && !qs.has(MAP_COL.quality[2](it))) return false;
    if (Object.entries(ec).some(([k, v]) => cf(String(tr[k] || "").trim()) !== v)) return false; if (fPhoto.classList.contains("on") && !galleryList(tr.images).length) return false; return true; }
  function apply(doFit = false) {
    sync(); const shown = items.filter(it => match(it)), bs = items.filter(it => match(it, "season")), bq = items.filter(it => match(it, "quality"));
    fSeason.forEach(f => { const n = bs.filter(it => MAP_COL.season[2](it) === f.key).length; f.lastChild.textContent = n; f.disabled = !n && !f.classList.contains("on"); });
    fQual.forEach(f => { const n = bq.filter(it => MAP_COL.quality[2](it) === f.key).length; f.lastChild.textContent = n; f.disabled = !n && !f.classList.contains("on"); });
    const [ss, qs, ec] = sel(), active = ss.size + qs.size + Object.keys(ec).length + (mode !== null) + fPhoto.classList.contains("on") + !!search.value.trim();
    resetB.disabled = !active; resetB.textContent = active ? `Réinitialiser les filtres (${active})` : "Réinitialiser les filtres"; togg.textContent = active ? `☰ Filtres (${active})` : "☰ Filtres";
    const nsp = new Set(shown.map(it => cf(it[1]))).size; count.textContent = `${shown.length} sur ${items.length} observation${plural(items.length)} · ${nsp} espèce${plural(nsp)}`;
    V.empty = !items.length ? "Aucune observation géolocalisée pour l'instant.\nRenseignez « Localisation (GPS) » dans le bloc Écologie." : "Aucune observation ne correspond à ces filtres.\nDécochez un filtre ou touchez « Réinitialiser les filtres ».";
    V.pts = shown; if ((doFit && shown.length) || !V.k) fit(); else regroup(); }
  function reset() { fSeason.concat(fQual).forEach(f => f.classList.remove("on")); fPhoto.classList.remove("on"); Object.values(eco).forEach(s => s.value = ""); search.value = ""; mode = null; apply(true); }
  function reload() { items = Store.locations();
    for (const [k, all] of ECO) { const s = eco[k], cur = s.value, n = new Map(); for (const it of items) { const v = String(it[6][k] || "").trim(); if (v) { const e = n.get(cf(v)) || [v, 0]; e[1]++; n.set(cf(v), e); } }
      s.innerHTML = ""; s.append(h("option", { value: "" }, all)); [...n.entries()].sort((a, b) => bySortKey(a[1][0], b[1][0])).forEach(([key, [lab_, c]]) => s.append(h("option", { value: key }, `${lab_}  (${c})`)));
      s.value = [...n.keys()].includes(cur) ? cur : ""; s.disabled = !n.size; }
    apply(first); first = false; }
  return { el, show() { reload(); requestAnimationFrame(resize); }, filterSpecies(name) { reset(); search.value = name; apply(true); } };
}

// ---- Fiches ----
function buildFiches() {
  let rows = [], cur = null, curRev = -1;
  const search = h("input", { class: "txt", placeholder: "Rechercher une espèce…", oninput: () => fill() }), list = h("div", { class: "list" }), count = h("div", { class: "muted" });
  const box = h("div", { class: "fiche hidden" }), empty = h("div", { class: "empty" }, h("img", { src: ghostURL(120, 70) }), h("div", { class: "et" }, "Choisissez une espèce dans la liste.\nSa fiche réunit toutes ses observations de référence."));
  const el = h("div", { class: "page off" }, h("div", { class: "split" }, h("div", { class: "left" }, search, list, count), h("div", { class: "right" }, empty, box)));
  function fill() { const txt = cf(search.value.trim()); list.innerHTML = ""; let n = 0;
    for (const [name, k, last] of rows) { if (txt && !cf(name).includes(txt)) continue; n++; list.append(h("div", { class: "li" + (cur && cf(cur) === cf(name) ? " on" : ""), onclick: () => showSp(name) }, h("div", { class: "a" }, name), h("div", { class: "b" }, `${k} référence${plural(k)}  ·  ${localDate(last)}`))); }
    count.textContent = `${n} espèce${plural(n)} sur ${rows.length}`; }
  function reload() { rows = Store.ficheSpecies(); fill(); if (cur) { if (!rows.some(r => cf(r[0]) === cf(cur))) { cur = null; box.classList.add("hidden"); empty.classList.remove("hidden"); } else if (curRev !== Store.rev) showSp(cur, true); } }
  const card = (bid, title, sub) => { const o = h("div", { class: "card fblock" }), hd = h("div", { style: { display: "flex", gap: "12px", alignItems: "center" } });
    if (D.BLOCK_ICONS[bid]) { const b = h("div", { class: "badge", style: { width: "38px", height: "38px", background: blockColors(bid).soft } }); const u = blockIcon(bid); if (u) b.append(h("img", { src: u, style: { width: "38px", height: "38px" } })); else b.textContent = D.BLOCK_ICONS[bid]; hd.append(b); }
    hd.append(h("div", {}, h("div", { class: "btitle", style: { fontSize: "18px" } }, title), sub ? h("div", { class: "muted" }, sub) : null)); o.append(hd); return o; };
  function viz(k, s, col, n) {
    const kind = FIELDS[k][2];
    if (kind === "n") { const [cnt, m, sd] = numStats(s), u = D.NUM_UNIT[k] || "", X = v => (numScale(k, v) * 100).toFixed(2) + "%";
      const txt = Math.abs(s.max - s.min) < 1e-9 ? `${fnum(s.min)} ${u}` : `${fnum(s.min)} – ${fnum(s.max)} ${u}`;
      return h("div", { class: "range" }, h("div", { class: "big" }, h("b", {}, txt.trim()), h("span", { class: "muted small" }, `moy. ${fnum(m)}` + (cnt > 1 ? ` ± ${fnum(sd)}` : "") + `  ·  ${cnt} obs.`)),
        h("div", { class: "rule" }, h("div", { style: { left: 0, right: 0, background: D.LINE } }), cnt > 1 && sd > 0 ? h("div", { style: { left: X(m - sd), width: `calc(${X(m + sd)} - ${X(m - sd)})`, top: "1px", height: "14px", background: css(rgba(col, 70)) } }) : null,
          h("div", { style: { left: `calc(${X(s.min)} - 3px)`, width: `calc(${X(s.max)} - ${X(s.min)} + 6px)`, background: col } }), h("div", { style: { left: `calc(${X(m)} - 5px)`, top: "3px", width: "10px", height: "10px", borderRadius: "5px", background: mix(col, "#000000", .35), border: "2px solid #fff" } }))); }
    if (k === "saison" || k === "heure") { const mx = Math.max(...s.bins) || 1;
      return h("div", { class: "cyc" }, s.bins.map((c, i) => { const base = k === "saison" ? D.SEASON_UI[Math.floor(i / 3)][2] : hourColor(i + .5); const lab_ = k === "saison" ? D.MONTH_INI[i] : (i % 3 === 0 ? String(i) : "");
        return h("div", { title: `${k === "saison" ? seasonName(i) : hourName(i)} : ${c} obs.` }, h("i", { style: { background: c ? css(rgba(base, 70 + 185 * c / mx)) : D.PANEL, boxShadow: c === mx && c ? `inset 0 0 0 1.4px ${mix(base, "#000000", .35)}` : "" } }), lab_); })); }
    if (kind === "col") { const items = Object.values(s.counts || {}).sort((a, b) => b[1] - a[1]), tot = items.reduce((a, b) => a + b[1], 0), mean = labToHex((s.lab || [0, 0, 0]).map(c => c / Math.max(s.n, 1)));
      return h("div", {}, h("div", { class: "colband" }, items.map(([hx, c]) => h("div", { title: `${colorName(hx)} (${hx}) : ${c} obs.`, style: { flex: c, background: hx } }))),
        h("div", { style: { display: "flex", alignItems: "center", gap: "8px", marginTop: "8px" } }, h("span", { style: { width: "14px", height: "14px", borderRadius: "7px", background: mean, boxShadow: `0 0 0 1.2px ${css(darker(mean, 135))}` } }), h("span", { class: "muted" }, `moyenne ≈ ${colorName(mean)}  ·  ${items.length} teinte${plural(items.length)}  ·  ${s.n} obs.`))); }
    if (kind === "gps") { const pts = s.pts, la = pts.reduce((a, p) => a + p[0], 0) / pts.length, lo = pts.reduce((a, p) => a + p[1], 0) / pts.length; let ext = 0; for (const a of pts) for (const b of pts.slice(0, 60)) ext = Math.max(ext, km(a, b));
      return h("div", { html: `<b>${pts.length}</b> lieu${pts.length > 1 ? "x" : ""}<br><span class="muted">centre ≈ ${fmtCoord(la, lo).replace("·", ",")}` + (pts.length > 1 ? `<br>étendue ≈ ${ext >= 10 ? fnum(ext, 0) : fnum(ext)} km</span>` : "</span>") }); }
    const items = Object.values(s.counts || {}).sort((a, b) => b[1] - a[1] || (cf(a[0]) < cf(b[0]) ? -1 : 1)), N = Math.max(s.n, 1), MAXR = 5; let rowsV = items, rest = [];
    if (items.length > MAXR) { rest = items.slice(MAXR - 1); rowsV = items.slice(0, MAXR - 1).concat([[`${rest.length} autres valeurs`, rest.reduce((a, b) => a + b[1], 0), true]]); }
    const tints = D.DOT_COLORS[k] || D.TINT_ONLY[k] || {};
    return h("div", {}, rowsV.map(([v, c, other]) => { const cc = other ? css(rgba(col, 120)) : (tints[v] || col); const help = (D.HELP[k] || {})[v];
      return h("div", { class: "drow", title: other ? rest.map(([a, b]) => `${a} : ${b}`).join("\n") : (help || "") }, h("span", { class: "k", style: { color: other ? D.MUTED : D.TEXT } }, v),
        h("div", { class: "t" }, h("i", { style: { width: `max(8px, ${100 * c / N}%)`, background: cc, boxShadow: lightness(cc) > 225 ? "inset 0 0 0 1px #CFC6AE" : "" } })), h("span", { class: "v" }, `${c}  ·  ${pct0(c / N)}`)); })); }
  async function showSp(name, force = false) {
    if (!name) return; if (!rows.length) { rows = Store.ficheSpecies(); fill(); }
    const d = Store.summary(name); if (!d || !d.n) { cur = null; box.classList.add("hidden"); empty.classList.remove("hidden"); empty.querySelector(".et").textContent = `« ${name} » n'a pas encore d'observation de référence :\nsa fiche apparaîtra dès qu'une observation sera confirmée.`; return; }
    if (!force && cur && cf(cur) === cf(d.name) && curRev === Store.rev && !box.classList.contains("hidden")) return;
    cur = d.name; curRev = Store.rev; fill(); empty.classList.add("hidden"); box.classList.remove("hidden"); box.innerHTML = ""; box.scrollTop = 0;
    const imgs = Store.images(true, nameKey(cur)), pic = h("img", { class: "pic", src: ghostURL(120, 70) }); if (imgs.length) Store.thumbURL(imgs[0][0], 120).then(u => { if (u) pic.src = u; });
    const n = d.n, span = d.first.slice(0, 10) !== d.last.slice(0, 10) ? `du ${localDate(d.first)} au ${localDate(d.last)}` : `le ${localDate(d.first)}`;
    const tv = h("div", { style: { flex: 1, display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 } }, h("div", { class: "nm" }, d.name), h("div", { class: "muted" }, `Synthèse de ${n} observation${plural(n)} de référence, enregistrée${plural(n)} ${span}.`));
    if (d.n_unc) tv.append(h("div", { class: "muted" }, `🔎  ${d.n_unc} autre${plural(d.n_unc)} observation${plural(d.n_unc)} « à confirmer » porte${d.n_unc > 1 ? "nt" : ""} ce nom : non comptée${plural(d.n_unc)} ici.`));
    const ed = (d.fields.comestibilite || {}).counts || {}, vals = Object.values(ed).map(x => x[0]).filter(v => EDIBLE.includes(v));
    if (vals.length) { const worst = vals.reduce((a, b) => EDIBLE.indexOf(b) > EDIBLE.indexOf(a) ? b : a), c_ = D.TINT_ONLY.comestibilite[worst];
      tv.append(h("span", { class: "pill", style: { alignSelf: "flex-start", background: mix(c_, "#FFFFFF", .7), color: mix(c_, "#000000", .6) }, title: D.HELP.comestibilite[worst] }, `${D.EMOJI.comestibilite[worst]}  ${worst}`)); }
    const gps = (d.fields.localisation || {}).pts;
    const bt = h("div", { class: "bt" }, h("button", { class: "btn mini", disabled: !gps, onclick: () => App.mapSpecies(cur) }, icon("map"), "Voir sur la carte"), h("button", { class: "btn mini", onclick: () => App.dataSpecies(cur) }, icon("data"), "Voir les observations"),
      h("button", { class: "btn mini", onclick: () => rename() }, icon("edit"), "Renommer / fusionner…"));
    box.append(h("div", { class: "card fhead" }, pic, tv, bt));
    for (const [bid, title, fields] of D.BLOCKS) { if (bid === "b8" || bid === "b9") continue; const F = d.fields, shown = fields.filter(f => (F[f[0]] || {}).n); if (!shown.length) continue;
      const missing = fields.filter(f => !(F[f[0]] || {}).n).map(f => f[1]), c = card(bid, title.split("·")[1].trim(), `${shown.length} critère${plural(shown.length)} renseigné${plural(shown.length)} sur ${fields.length}`), g = h("div", { class: "fgrid" });
      for (const [k, label] of shown) { const s = F[k]; g.append(h("div", { class: "fact" }, h("div", { class: "h" }, h("span", { class: "flabel", style: { marginBottom: 0 }, onclick: () => helpSheet(k) }, label), h("span", { class: "muted small" }, `${s.n}/${n} obs.`)), viz(k, s, D.BLOCK_COLORS[bid], n))); }
      c.append(g); if (missing.length) c.append(h("div", { class: "muted small", style: { marginTop: "12px" } }, "Jamais renseignés : " + missing.join(", ") + ".")); box.append(c); }
    if (imgs.length) { const c = card("b8", "Photos", `${imgs.length} photo${plural(imgs.length)} de référence`), g = h("div", { class: "fphotos", style: { marginTop: "12px" } });
      imgs.slice(0, 24).forEach((it, i) => { const im = h("img", { src: ghostURL(112, 60), onclick: () => Viewer.open(imgs, i, (oid, cc) => App.openObs(oid, cc)) }); Store.thumbURL(it[0], 112).then(u => { if (u) im.src = u; }); g.append(im); });
      c.append(g); if (imgs.length > 24) c.append(h("div", { class: "muted" }, `… et ${imgs.length - 24} autres (flèches de la visionneuse, ou onglet Collection).`)); box.append(c); }
    const notes = (d.fields.notes || {}).items; if (notes) { const c = card("b9", "Notes", `${notes.length} note${plural(notes.length)}, de la plus récente à la plus ancienne`);
      notes.slice(0, 12).forEach(([dt, t]) => c.append(h("div", { class: "note", style: { marginTop: "10px" } }, h("div", { class: "muted small", style: { fontWeight: 700 } }, localDate(dt)), h("div", { style: { whiteSpace: "pre-wrap" } }, t)))); box.append(c); }
  }
  async function rename() {
    const old = cur, sims = Store.similarSpecies(old), inp = h("input", { class: "txt", value: old });
    const i = await ask("Renommer / fusionner l'espèce", h("div", {}, "Nouveau nom de l'espèce (toutes ses observations, références et à confirmer).\nPour fusionner deux doublons, indiquez le nom de l'autre espèce" + (sims.length ? ` (noms proches : ${sims.slice(0, 3).map(x => "« " + x + " »").join(", ")})` : "") + " :", h("div", { style: { marginTop: "10px" } }, inp)), [{ text: "Annuler", ghost: true }, { text: "Valider" }]);
    let nw = cleanName(inp.value); if (i !== 1 || !nw || nw === old) return; let target = Store.canonical(nw);
    if (!target) { nw = await resolveName(nw); if (nw === null) return; target = Store.canonical(nw); }
    if (target && nameKey(target) !== nameKey(old)) { const n_ = [...Store.obs.values()].filter(o => nameKey(o.sp) === nameKey(old)).length;
      if (!(await confirmBox("Fusionner deux espèces", `« ${target} » existe déjà.\n\nLes ${n_} observation${plural(n_)} de « ${old} » rejoindront « ${target} » et « ${old} » disparaîtra. Continuer ?`))) return; }
    const final = await Store.renameSpecies(old, target || nw); if (final) { cur = null; App.refreshAll(); reload(); showSp(final, true); MM.autoLater(); } }
  return { el, show: reload, showSp };
}

// ---- Panneau du modèle ----
function modelPanel() {
  document.querySelectorAll(".panel").forEach(p => p.remove()); const p = h("div", { class: "card panel" }); document.body.append(p);
  const close = e => { if (!p.contains(e.target) && !e.target.closest(".modelbtn")) { p.remove(); removeEventListener("pointerdown", close, true); } }; addEventListener("pointerdown", close, true);
  const render = () => {
    if (!p.isConnected) return; const mm = MM, [st] = mm.ui(), busy = mm.status === "training", i = mm.info, nsp = new Set(mm.rows.map(r => r[0])).size, chg = mm.changesText(); p.innerHTML = "";
    let inf = `Base actuelle : ${mm.rows.length} observation${plural(mm.rows.length)} de référence, ${nsp} espèce${plural(nsp)}.` + (mm.status === "nodata" ? " Il faut au moins 2 espèces pour utiliser le modèle." : mm.status === "uncalibrated" ? " Jamais calibré : réglages par défaut." : mm.calibrated() ? ` Dernière calibration le ${nnDate(i.trained_at)}` + (chg ? ` ; depuis : ${chg}.` : ", sur les références actuelles.") : "");
    if (mm.calibrated() && i.acc1 == null) inf += " Précision non mesurable : il faut au moins une espèce avec 2 observations de référence."; else if (mm.calibrated() && (i.cases || 0) < D.MODEL_MIN_TUNE) inf += ` Peu de données : précision mesurée sur seulement ${i.cases || 0} recherches simulées, à prendre comme une indication (réglages par défaut conservés).`;
    const every = h("select", { class: "txt", style: { width: "130px", minHeight: "34px", fontSize: "14px" }, onchange: () => mm.setSettings({ every: +every.value }) }, D.AUTO_EVERY.map(n => h("option", { value: n, selected: n === mm.settings.every }, n ? String(n) : "aucune limite")));
    const cb = h("input", { type: "checkbox", checked: mm.settings.new_species, style: { width: "20px", height: "20px" }, onchange: () => mm.setSettings({ new_species: cb.checked }) });
    const hist = (i.history || []).filter(x => x && typeof x === "object");
    p.append(h("div", { style: { display: "flex", alignItems: "center" } }, h("b", { style: { font: "700 19px var(--serif)", marginRight: "auto" } }, "Modèle d'identification"), h("span", { class: "pillstate " + st }, { ok: mm.status === "uptodate" ? "À jour" : "Utilisable", stale: "À calibrer", busy: "Calibration…", off: "Indisponible" }[st])),
      h("div", { class: "muted" }, inf), h("div", { class: "stats" }, [["bonne espèce en 1er", "acc1"], ["parmi les 3 premiers", "acc3"], ["confiance moyenne", "conf"]].map(([l, k]) => h("div", {}, h("b", {}, mm.calibrated() ? pct(i[k]) : "—"), h("span", { class: "muted" }, l)))),
      busy ? h("div", { class: "pbar" }, h("i", { style: { width: mm.pct + "%" } })) : h("button", { class: "btn" + (["uncalibrated", "due"].includes(mm.status) ? "" : " ghost"), disabled: ["nodata"].includes(mm.status), onclick: () => mm.start() }, mm.calibrated() ? "Recalibrer maintenant" : "Calibrer maintenant"),
      busy ? h("button", { class: "btn ghost", onclick: () => mm.cancel() }, "Interrompre") : null,
      mm.error ? h("div", { style: { color: "#96691A" } }, "⚠ " + mm.error) : mm.last && mm.last.new.acc1 != null ? h("div", { class: "muted" }, `Dernière calibration : précision ${mm.perfText(mm.last.new, mm.last.prev)} · parmi les 3 premiers ${pct(mm.last.new.acc3)}.`) : null,
      h("div", { class: "flabel", style: { marginTop: "4px" } }, "Recalibration automatique (en arrière-plan)"), h("label", { style: { display: "flex", gap: "10px", alignItems: "center" } }, cb, "Dès qu'une nouvelle espèce de référence a été ajoutée"),
      h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } }, "Après", every, h("span", { class: "muted" }, "modifications des références (ajouts, corrections, suppressions)")),
      h("div", { class: "flabel", style: { marginTop: "4px" } }, "Historique des calibrations"),
      h("div", { class: "hist" }, hist.length ? hist.map((x, n) => h("div", { class: "hrow" + (n === 0 ? " first" : "") }, h("b", {}, nnDate(x.date || "").slice(0, -3)), h("span", { class: "muted" }, `${x.n_obs || 0} obs. · ${x.n_species || 0} espèces`), h("span", { style: { marginLeft: "auto", fontWeight: 700, color: D.ACCENT_D } }, mm.perfText(x, hist[n + 1] || null)), h("span", { class: "muted" }, `3 premiers : ${pct(x.acc3)}`))) : h("div", { class: "muted", style: { textAlign: "center", padding: "10px" } }, "Aucune calibration pour l'instant.")),
      h("div", { class: "muted small" }, "Classifieur bayésien : chaque espèce est décrite par la fréquence de chaque valeur dans ses références ; un critère non renseigné est ignoré. Les espèces ajoutées sont proposées immédiatement ; la calibration ne fait qu'ajuster deux réglages et mesurer la précision."));
  };
  render(); Bus.on("model", render);
}

// ---- Brouillons ----
let _draftT = null; const draftSoon = () => { clearTimeout(_draftT); _draftT = setTimeout(draftSave, 800); };
function draftOf(slot) {
  const pg = App.pages[slot]; if (slot === "base" && (pg.state.oid === null || !pg.state.dirty)) return null;
  const vals = pg.built() ? pg.form.values() : {}, name = (slot === "identifier" ? App.nameId : slot === "enregistrer" ? App.regName : pg.nameEl).value.trim();
  if (!Object.keys(vals).length && !name) return null; const d = { saved_at: nowStamp(), name, values: vals }; if (slot === "base") Object.assign(d, { oid: pg.state.oid, mode: pg.state.mode }); return d; }
function draftSave() { if (!App.ready) return; for (const s of Object.keys(DRAFT_SLOTS)) Drafts.put(s, draftOf(s)); }
function draftBanner(slot) {
  const d = Drafts.recover[slot], vals = d.values || {}, n = Object.keys(vals).filter(k => FIELDS[k] && !["img", "txt"].includes(FIELDS[k][2])).length, nm = d.name || "";
  const crit = `${n} critère${plural(n)}` + (vals.images ? `, ${galleryList(vals.images).length} photo(s)` : "") + (vals.notes ? ", des notes" : "");
  let what = slot === "base" ? `modification non enregistrée de l'entrée n°${d.oid} « ${esc(nm)} » (${crit})` : nm ? `« ${esc(nm)} », ${crit}` : crit;
  if (slot === "base" && !Store.obs.has(d.oid)) what += " — l'entrée n'existe plus : le brouillon s'ouvrira dans Enregistrer";
  const b = h("div", { class: "draft" }, h("div", { class: "grow", html: `📝  <b>Brouillon retrouvé</b> : ${what}.<br><span class="small">Gardé automatiquement le ${nnDate(d.saved_at || "").slice(0, -3)}, l'application ayant été fermée avant l'enregistrement.</span>` }),
    h("button", { class: "btn mini", onclick: () => restore() }, "Restaurer"), h("button", { class: "btn mini", onclick: () => { Drafts.take(slot); done(); } }, "Ignorer"));
  const pg = App.pages[slot]; pg.extra.prepend(b); App.markTab(slot, true);
  const done = () => { b.remove(); App.markTab(slot, false); };
  async function restore() {
    const dr = Drafts.recover[slot]; if (!dr) return done(); const vals = dr.values || {}, nm = dr.name || "";
    if (slot === "base" && Store.obs.has(dr.oid)) { const P = App.pages.base; if (P.state.dirty && !(await confirmBox("Restaurer le brouillon", "Abandonner les modifications en cours dans Base de données ?"))) return;
      P.state.dirty = false; App.openObs(dr.oid, dr.mode === 1); P.nameEl.value = nm; P.form.load(vals); P.state.dirty = true; }
    else { const target = slot === "identifier" ? "identifier" : "enregistrer", P = App.pages[target], field = target === "identifier" ? App.nameId : App.regName;
      if (draftOf(target) && !(await confirmBox("Restaurer le brouillon", `Le formulaire « ${DRAFT_SLOTS[target]} » n'est pas vide : le remplacer par le brouillon ?`))) return;
      App.go(target); field.value = nm; if (P.sync) P.sync(); P.form.load(vals); if (P.sync) P.sync(); }
    Drafts.take(slot); done(); draftSave(); }
}

// ---- Application ----
App.go = function (id) { if (App.cur === id) return; App.cur = id; for (const [k, pg] of Object.entries(App.pages)) pg.el.classList.toggle("off", k !== id); App.tabs.forEach(t => t.classList.toggle("on", t.dataset.id === id)); App.pages[id].show && App.pages[id].show();
  if (id === "identifier" || id === "enregistrer") setTimeout(() => Geo.onTab(id), 350); };
// ---- v1.4 : autorisation de la position (onglets Identifier et Enregistrer) ----
//  Position non autorisée : une fenêtre propose de l'autoriser (iPadOS affiche alors sa propre demande) ; refusée : elle explique où la réactiver.
//  Autorisée : les coordonnées GPS d'une nouvelle observation sont remplies automatiquement (champ « Localisation » vide seulement).
const Geo = {
  KEY: "anatomyco_position", asked: false,
  pref() { try { return localStorage.getItem(this.KEY) || ""; } catch (e) { return ""; } }, setPref(v) { try { localStorage.setItem(this.KEY, v); } catch (e) {} },
  async state() { try { if (navigator.permissions && navigator.permissions.query) return (await navigator.permissions.query({ name: "geolocation" })).state; } catch (e) {} return "unknown"; },
  field(id) { const P = App.pages[id]; return P && P.built && P.built() && P.form.w.localisation ? P.form.w.localisation : null; },
  fill(id) { const w = this.field(id); return w && !w.get().trim() ? w.locate(true) : Promise.resolve(false); },
  async onTab(id) {
    if (!navigator.geolocation || !App.ready || App.cur !== id || document.querySelector(".modal-bg")) return;
    const st = await this.state();
    if (st === "granted" || (st === "unknown" && this.pref() === "ok")) { if (this.pref() !== "off") { const r = await this.fill(id); if (r === "denied") this.setPref(""); } return; }
    if (this.asked || this.pref() === "never" || this.pref() === "off") return; this.asked = true;
    if (st === "denied") return this.deniedHelp(true);
    const i = await ask("📍 Utiliser votre position ?", "Anatomyco peut noter automatiquement l'endroit de chaque observation (coordonnées GPS du champ « Localisation »).\n\n"
      + "La position reste sur cet iPad : elle n'est envoyée nulle part, et vous pouvez toujours la modifier ou l'effacer.\n\nAprès « Autoriser », l'iPad vous demandera aussi votre accord.",
      [{ text: "Ne plus demander", ghost: true }, { text: "Plus tard", ghost: true }, { text: "Autoriser la position" }]);
    if (i === 0) return this.setPref("never"); if (i !== 2) return;
    this.setPref("ok"); const w = this.field(id), r = w ? await w.locate(true) : await new Promise(ok => navigator.geolocation.getCurrentPosition(() => ok(true), e => ok(e.code === 1 ? "denied" : false)));
    if (r === "denied") { this.setPref(""); this.deniedHelp(); } else if (r === true && !w) toast("📍 Position autorisée.");
  },
  async deniedHelp(offer = false) {                                                    // l'iPad a refusé : où réactiver la localisation
    const i = await ask("📍 Localisation désactivée", "L'iPad n'autorise pas Anatomyco à connaître votre position. Pour l'activer :\n\n"
      + "1. Réglages › Confidentialité et sécurité › Service de localisation : activé.\n"
      + "2. Dans cette même liste, « Sites web Safari » (ou Réglages › Apps › Safari › Localisation) : « Demander » ou « Lorsque l'app est active ».\n"
      + "3. Relancez Anatomyco, puis touchez « Ma position » (bloc Écologie) ou revenez sur cet onglet.",
      offer ? [{ text: "Ne plus afficher", ghost: true }, { text: "OK" }] : [{ text: "OK" }]);
    if (offer && i === 0) this.setPref("never");
  },
};
App.markTab = (slot, on) => { const t = App.tabs.find(x => x.dataset.id === slot); if (t) t.querySelector(".dot").textContent = on ? " •" : ""; };
App.openFiche = name => { if (!name) return; App.go("fiches"); App.pages.fiches.showSp(name); };
App.openObs = (oid, certain) => { App.go("base"); const P = App.pages.base; P.search.value = ""; P.state.mode = certain ? 1 : 0; P.select(oid); };
App.mapSpecies = name => { App.go("carte"); App.pages.carte.filterSpecies(name); };
App.dataSpecies = name => { App.go("base"); const P = App.pages.base; P.state.mode = 1; P.search.value = name; P.reload(); };
App.updateStat = () => { const [ref, unc] = Store.counts(), nsp = Store.speciesNames().length; App.stat.innerHTML = [[nsp, "espèce"], [ref, "référence"], [unc, "à confirmer"]].map(([n, w]) => `<b>${n}</b><span class="w">&nbsp;${w}${n > 1 && w !== "à confirmer" ? "s" : ""}</span>`).join('<span style="color:#CFC8B6">&nbsp;&nbsp;·&nbsp;&nbsp;</span>');
  $("#species-list").innerHTML = Store.speciesNames().map(n => `<option value="${esc(n)}">`).join(""); };
App.refreshAll = () => { App.updateStat(); MM.refresh(); if (App.pages.enregistrer.sync) App.pages.enregistrer.sync(); const c = App.pages[App.cur]; if (c && c.show && App.cur !== "identifier" && App.cur !== "enregistrer") c.show(); App.collAnnounce(); };
async function boot() {
  const app = $("#app");
  try { await Store.open(); await Store.loadPhotoNames(); await UserImg.load(); } catch (e) { app.innerHTML = `<div class="empty">Impossible d'ouvrir la base de l'iPad.<br>${esc(e.message || e)}<br><br>Vérifiez que Safari n'est pas en navigation privée.</div>`; return; }
  Drafts.init(); await Store.purgePhotos(Drafts.images()); await MM.init();
  App.stat = h("span", { class: "stat" }); const mb = h("button", { class: "modelbtn", onclick: () => modelPanel() }, icon("net"), h("span", { class: "t" }));
  Bus.on("model", () => { const [st, txt] = MM.ui(); mb.className = "modelbtn " + st; mb.lastChild.textContent = txt; });
  App.tabs = TABS.map(([id, label, ic]) => h("button", { class: "tab", "data-id": id, onclick: () => App.go(id) }, icon(ic), h("span", { class: "lbl" }, label), h("span", { class: "dot" })));
  const logo = h("img", { src: logoURL(), alt: "" }); Bus.on("userimg", () => logo.src = logoURL());
  app.append(h("header", {}, h("div", { class: "brand" }, logo, h("b", {}, APP_TITLE)), h("nav", { class: "tabs" }, h("div", { class: "tabdock" }, App.tabs)), h("div", { class: "status" }, App.stat, mb)),
    h("datalist", { id: "species-list" }));
  const main = h("main"); app.append(main);
  App.pages = { identifier: buildIdentify(), enregistrer: buildRegister(), base: buildData(), galerie: buildGallery(), carte: buildMap(), fiches: buildFiches() };
  for (const pg of Object.values(App.pages)) main.append(pg.el);
  App.updateStat(); Bus.emit("model"); App.go("identifier"); App.ready = true; App.collAnnounce();      // état de départ de la collection (sans annonce)
  for (const slot of Object.keys(Drafts.recover)) draftBanner(slot);
  for (const sig of [App.nameId]) sig.addEventListener("input", draftSoon);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") draftSave(); }); addEventListener("pagehide", draftSave);
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { if (App.cur === "identifier") App.pages.identifier.bar.querySelector(".btn").click(); else if (App.cur === "enregistrer") App.pages.enregistrer.bar.querySelector(".btn").click(); } });
  MM.autoLater();
  if (!Store.persisted && navigator.storage && navigator.storage.persist && Store.obs.size) setTimeout(() => toast("Astuce : ajoutez Anatomyco à l'écran d'accueil (Partager › Sur l'écran d'accueil) pour que l'iPad conserve vos données durablement.", 6000), 1500);
}
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => {});
  // v1.4 : une nouvelle version vient d'être installée (fichiers mis en ligne) : proposer de l'afficher tout de suite, au lieu d'attendre le lancement suivant
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || App._upd) return; App._upd = true;
    const b = h("div", { class: "ctoast", style: { zIndex: 140 } }, h("div", {}, "✨  ", h("b", {}, "Nouvelle version d'Anatomyco installée.")),
      h("div", { style: { display: "flex", gap: "8px", marginTop: "6px" } }, h("button", { class: "btn mini", onclick: () => { draftSave && draftSave(); location.reload(); } }, "Afficher maintenant"), h("button", { class: "btn mini ghost", onclick: () => b.remove() }, "Plus tard")));
    document.body.append(b); });
}
boot();
