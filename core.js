"use strict";
// =====================================================================================================================
//  Anatomyco (iPad) — logique pure : critères, validation, similarité, modèle bayésien, explications, fiches, empreintes.
//  Traduction fidèle de anatomyco-v1.3.py (version PC). Utilisable aussi dans le Web Worker de calibration (aucun accès à la page).
// =====================================================================================================================
const APP_NAME = "Anatomyco v1.3 (iPad)", APP_TITLE = "Anatomyco";
const FIELDS = {}, BLOCK_OF = {};
for (const [b, , fl] of D.BLOCKS) for (const f of fl) { FIELDS[f[0]] = f; BLOCK_OF[f[0]] = b; }      // f = [clé, libellé, type, options, aide de saisie]
const RULES = [                                                                    // (champ pilote, condition, champs dépendants)
  ["volve", v => v === "Présente", ["volve_forme"]],
  ["anneau", v => v === "Présent", ["anneau_forme", "anneau_bourrelets"]],
  ["latex", v => v === "Présent", ["latex_abondance", "latex_couleur", "latex_evolution"]],
  ["chair_changement", v => v !== "" && v !== "Aucun", ["chair_vitesse"]],
  ["hym_type", v => v === "Lamelles" || v === "Plis", ["hym_espacement", "hym_nervure", "hym_epaisseur"]],
  ["hym_type", v => v === "Lamelles" || v === "Pores", ["hym_separable"]],
  ["hym_type", v => v === "Lamelles", ["hym_lamellules", "hym_arete", "hym_arete_couleur"]],
  ["hym_type", v => v === "Pores", ["hym_pores"]],
  ["gregarite", v => v === "En groupe" || v === "Cespiteux", ["disposition"]]];
const DEPENDENT = new Set(RULES.flatMap(r => r[2]));
const NONE_WORDS = new Set(D.NONE_WORDS), ID_EXCLUDE = new Set(D.ID_EXCLUDE), KEY_FIELDS = new Set(D.KEY_FIELDS), MODEL_SKIP = new Set(D.MODEL_SKIP);
const UNKNOWN = D.UNKNOWN, EDIBLE = D.EDIBLE, DANGER = D.DANGER;

// ---- Texte ----
const cf = s => String(s).toLowerCase().replace(/ß/g, "ss").replace(/ſ/g, "s");      // casefold (approché)
const cleanName = s => String(s || "").normalize("NFC").split(/\s+/).filter(Boolean).join(" ");
const nameKey = s => cf(cleanName(s));
const looseKey = s => cf(cleanName(s)).normalize("NFKD").replace(/[^\x00-\x7f]/g, "").replace(/[\W_]+/g, " ").trim().split(/\s+/).filter(Boolean).join(" ");
const sortKey = t => cf(t).normalize("NFKD").replace(/[^\x00-\x7f]/g, "");
const bySortKey = (a, b) => { const x = sortKey(a), y = sortKey(b); return x < y ? -1 : x > y ? 1 : 0; };
const slug = s => cf(s).replace(/[^\p{L}\p{N}_]+/gu, "_").replace(/^_+|_+$/g, "");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, s = "s") => n > 1 ? s : "";
function seqRatio(a, b) {                                                           // difflib.SequenceMatcher(None, a, b).ratio()
  const blocks = (a0, a1, b0, b1) => {
    let best = [a0, b0, 0]; const prev = new Map();
    for (let i = a0; i < a1; i++) { const cur = new Map();
      for (let j = b0; j < b1; j++) if (a[i] === b[j]) { const k = (prev.get(j - 1) || 0) + 1; cur.set(j, k); if (k > best[2]) best = [i - k + 1, j - k + 1, k]; }
      prev.clear(); for (const [k, v] of cur) prev.set(k, v); }
    if (!best[2]) return 0;
    return best[2] + blocks(a0, best[0], b0, best[1]) + blocks(best[0] + best[2], a1, best[1] + best[2], b1);
  };
  const t = a.length + b.length; return t ? 2 * blocks(0, a.length, 0, b.length) / t : 1;
}
function fnum(x, d = 1) { if (!d) return x.toFixed(0); return x.toFixed(d).replace(/0+$/, "").replace(/\.$/, "").replace(".", ","); }
const pct = x => x == null ? "—" : (x >= .99995 ? "100" : (x * 100).toFixed(1).replace(".", ",")) + " %";
const pct0 = x => Math.round(x * 100) + " %";
function nnDate(s) { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)(?::(\d\d))?/.exec(s || ""); return m ? `${m[3]}/${m[2]}/${m[1]} à ${m[4]}:${m[5]}${m[6] ? ":" + m[6] : ""}` : String(s || ""); }
const nowStamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");   // comme SQLite CURRENT_TIMESTAMP (UTC)
function localDate(s) { const d = new Date((s || "").replace(" ", "T") + "Z"); return isNaN(d) ? (s || "").slice(0, 10) : d.toLocaleDateString("fr-FR"); }

// ---- Hasard reproductible (dessins, calibration) ----
function RNG(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { random: r, uniform: (x, y) => x + (y - x) * r(), randint: (x, y) => x + Math.floor(r() * (y - x + 1)), randrange: n => Math.floor(r() * n), choice: arr => arr[Math.floor(r() * arr.length)],
    sample(arr, k) { const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c.slice(0, k); } };
}

// ---- Périodes, heures, couleurs, GPS ----
const SEASON_EMOJI = Object.fromEntries(D.SEASON_UI.map(([n, e]) => [n, e])); const SEASON_NAMES = D.SEASON_UI.map(s => s[0]);
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
function seasonIndex(t) { const bits = String(t || "").split(" "); if (bits.length < 2) return -1; const p = cap1(bits[0]), s = cap1(bits.slice(1).join(" "));
  return D.PARTS.includes(p) && SEASON_NAMES.includes(s) ? SEASON_NAMES.indexOf(s) * 3 + D.PARTS.indexOf(p) : -1; }
const seasonName = i => i >= 0 ? `${D.PARTS[i % 3]} ${D.SEASON_UI[Math.floor(i / 3)][0].toLowerCase()}` : "";
function seasonSim(a, b) { const i = seasonIndex(a), j = seasonIndex(b); if (i < 0 || j < 0) return 0; let d = Math.abs(i - j); d = Math.min(d, 12 - d); return Math.max(0, 1 - d / 3); }
function hourIndex(t) { const m = /^\s*(\d{1,2})\s*h(?:\s*00)?\s*$/i.exec(t || ""); return m && +m[1] <= 24 ? +m[1] % 24 : -1; }
const hourName = i => i >= 0 ? `${i} h` : "";
const hourPeriod = i => i < 5 || i >= 22 ? "nuit" : i < 8 ? "aube" : i < 12 ? "matin" : i < 14 ? "midi" : i < 18 ? "après-midi" : "soir";
function hourSim(a, b) { const i = hourIndex(a), j = hourIndex(b); if (i < 0 || j < 0) return 0; let d = Math.abs(i - j); d = Math.min(d, 24 - d); return Math.max(0, 1 - d / 4); }
function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
const rgbHex = (r, g, b) => "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return rgbHex(...x.map((v, i) => v * (1 - t) + y[i] * t)); }
function hourColor(h) { h = ((h % 24) + 24) % 24; const S = D.HOUR_STOPS;
  for (let i = 0; i < S.length - 1; i++) { const [a, ca] = S[i], [b, cb] = S[i + 1]; if (a <= h && h <= b) return mix(ca, cb, (h - a) / (b - a)); } return S[0][1]; }
function colorHex(v) { const s = String(v || "").trim(); if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  for (const [n, h] of Object.entries(D.NAMED_COLORS)) if (cf(n) === cf(s)) return h; return null; }
const _LABC = new Map();
function lab(h) { if (_LABC.has(h)) return _LABC.get(h);
  const [r, g, b] = hexRgb(h).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  const out = [116 * y - 16, 500 * (x - y), 200 * (y - z)]; _LABC.set(h, out); return out; }
function labToHex([l, a, b]) { const fy = (l + 16) / 116, fx = fy + a / 500, fz = fy - b / 200; const inv = t => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787;
  const X = inv(fx) * .95047, Y = inv(fy), Z = inv(fz) * 1.08883; const g = c => c <= .0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - .055;
  return rgbHex(...[3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .2040 * Y + 1.0570 * Z].map(c => g(c) * 255)); }
const colorDist = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const STEMS = [["brun", "Brun"], ["jaun", "Jaune"], ["noir", "Noir"], ["roug", "Rouge"], ["ros", "Rose"], ["vert", "Vert"], ["verd", "Vert"], ["gris", "Gris"], ["blanc", "Blanc"],
  ["blanch", "Blanc"], ["orang", "Orange"], ["ocre", "Ocre"], ["viol", "Violet"], ["crème", "Crème"], ["creme", "Crème"]];
function colorHexLoose(v) { const h = colorHex(v); if (h) return h; const t = cf(v || ""); const s = STEMS.find(([st]) => t.includes(st)); return s ? D.NAMED_COLORS[s[1]] : null; }
function colorSim(a, b) { a = colorHex(a); b = colorHex(b); return a && b ? Math.max(0, 1 - colorDist(a, b) / 40) : 0; }
function colorName(h) { if (!h) return "?"; let best = null, bd = 1e9; for (const [n, c] of Object.entries(D.NAMED_COLORS)) { const d = colorDist(h, c); if (d < bd) { bd = d; best = n; } } return best; }
function parseGps(s) {
  s = String(s || "").trim();
  const m = /^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/.exec(s) || /^(-?\d+(?:,\d+)?)\s*(?:;|,\s|\s)\s*(-?\d+(?:,\d+)?)$/.exec(s);
  if (!m) return null; const a = parseFloat(m[1].replace(",", ".")), b = parseFloat(m[2].replace(",", "."));
  return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null; }
function km(a, b) { const r = Math.PI / 180, p1 = a[0] * r, p2 = b[0] * r, dl = (b[1] - a[1]) * r;
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
const fmtCoord = (la, lo) => `${Math.abs(la).toFixed(4)}° ${la >= 0 ? "N" : "S"}  ·  ${Math.abs(lo).toFixed(4)}° ${lo >= 0 ? "E" : "O"}`;
function galleryList(s) { try { const v = s ? JSON.parse(s) : []; return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; } catch (e) { return []; } }

// ---- Critères ----
const isNum = k => FIELDS[k] && FIELDS[k][2] === "n";
function informative(tr) { const o = {}; for (const [k, v] of Object.entries(tr)) if (FIELDS[k] && !["img", "txt"].includes(FIELDS[k][2])) o[k] = v; return o; }
function edibleSim(a, b) { if (cf(a) === cf(b)) return 1; const ia = EDIBLE.findIndex(o => cf(o) === cf(a)), ib = EDIBLE.findIndex(o => cf(o) === cf(b));
  return ia < 0 || ib < 0 ? 0 : Math.max(0, 1 - Math.abs(ia - ib) / 2); }
function numSim(k, a, b) { const [mode, tol] = D.NUM_TOL[k] || ["ratio", 4];
  if (mode === "abs") return Math.max(0, 1 - Math.abs(a - b) / tol); if (a <= 0 || b <= 0) return 0; return Math.max(0, 1 - Math.abs(Math.log(a / b)) / Math.log(tol)); }
const maxOf = (it, f) => { let m = 0; for (const x of it) { const v = f(x); if (v > m) m = v; } return m; };
function critSim(k, qv, vals) {
  const kind = FIELDS[k][2];
  if (typeof qv === "number") return maxOf(vals.filter(v => typeof v === "number"), v => numSim(k, qv, v));
  if (kind === "col") return maxOf(vals, v => colorSim(qv, v));
  if (kind === "gps") { const a = parseGps(qv); return a ? maxOf(vals.map(parseGps).filter(Boolean), b => Math.max(0, 1 - km(a, b) / 500)) : 0; }
  if (k === "autres_especes") { const toks = s => new Set(String(s).split(",").map(t => cf(t.trim())).filter(Boolean)); const qs = toks(qv);
    return maxOf(vals, v => { const ts = toks(v); const u = new Set([...qs, ...ts]); if (!u.size) return 0; let i = 0; for (const t of qs) if (ts.has(t)) i++; return i / u.size; }); }
  if (k === "heure") return maxOf(vals, v => hourSim(qv, String(v)));
  if (k === "comestibilite") return maxOf(vals, v => edibleSim(qv, String(v)));
  if (k === "saison") return maxOf(vals, v => seasonSim(qv, String(v)));
  return maxOf(vals, v => cf(qv) === cf(String(v)) ? 1 : 0);
}
function identify(query, data) {                                                    // similarité simple : [(score 0-100, espèce, critères communs)]
  const q = Object.entries(query).filter(([k]) => FIELDS[k] && !["img", "txt"].includes(FIELDS[k][2])); if (!q.length) return [];
  const out = [];
  for (const [name, tr] of Object.entries(data)) { let hit = 0, common = 0;
    for (const [k, qv] of q) { if (!(k in tr)) continue; common++; hit += critSim(k, qv, tr[k]); }
    if (common) out.push([100 * hit / common * Math.sqrt(common / q.length), name, common]); }
  return out.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? 1 : -1));
}

// ---- Contrôle d'une entrée (import, comme la version PC) ----
function upgradeTraits(tr) { tr = { ...tr };
  for (const [key, old, nw] of D.RENAMED) if (tr[key] === old) tr[key] = nw;
  if (D.MARGIN_ORNAMENTS.includes(tr.chap_marge)) { if (!("chap_marge_orn" in tr)) tr.chap_marge_orn = tr.chap_marge; delete tr.chap_marge; }
  if (["Plus foncée", "Plus claire"].includes(tr.hym_arete)) { if (!("hym_arete_couleur" in tr)) tr.hym_arete_couleur = tr.hym_arete; delete tr.hym_arete; }
  return tr; }
function checkEntry(name, traits) {
  if (typeof name !== "string" || !cleanName(name)) return [null, null, "nom d'espèce manquant"];
  name = cleanName(name);
  if (name.length > 120 || /\p{C}/u.test(name)) return [null, null, "nom d'espèce invalide (trop long ou caractères de contrôle)"];
  if (!traits || typeof traits !== "object" || Array.isArray(traits) || !Object.keys(traits).length) return [null, null, "aucun critère"];
  const out = {};
  for (let [k, v] of Object.entries(upgradeTraits(traits))) {
    if (!FIELDS[k]) return [null, null, `critère inconnu « ${String(k).slice(0, 40)} »`];
    const [, lab_, kind, opts] = FIELDS[k]; const bad = why => [null, null, `${lab_} : ${why}`];
    if (kind === "n") { if (typeof v !== "number" || !isFinite(v)) return bad(`nombre attendu, reçu « ${String(v).slice(0, 30)} »`);
      const [lo, hi, excl] = D.LIMITS[k]; if (v < lo || (excl && v === lo) || v > hi) return bad(`${v} hors des limites (${lo} à ${hi})`); out[k] = v; continue; }
    if (typeof v !== "string" || !v.trim()) return bad("texte attendu"); v = v.trim();
    if (k === "saison") { if (seasonIndex(v) < 0) return bad(`période inconnue « ${v.slice(0, 30)} »`); out[k] = seasonName(seasonIndex(v)); }
    else if (k === "heure") { if (hourIndex(v) < 0) return bad(`heure illisible « ${v.slice(0, 30)} »`); out[k] = hourName(hourIndex(v)); }
    else if (kind === "c") { const o = opts.find(o => cf(o) === cf(v)); if (o == null) return bad(`valeur inconnue « ${v.slice(0, 30)} »`); out[k] = o; }
    else if (kind === "col") { const h = colorHex(v); if (!h) return bad(`couleur illisible « ${v.slice(0, 30)} »`); out[k] = h; }
    else if (kind === "gps") { const g = parseGps(v); if (!g) return bad(`coordonnées illisibles « ${v.slice(0, 30)} »`); out[k] = `${g[0].toFixed(6)}, ${g[1].toFixed(6)}`; }
    else if (kind === "img") { let l; try { l = JSON.parse(v); } catch (e) { return bad("liste de photos illisible"); } if (!Array.isArray(l) || !l.every(x => typeof x === "string")) return bad("liste de photos illisible"); out[k] = v; }
    else { if (v.length > (D.IMPORT_MAX[kind] || 200)) return bad(`texte trop long (${v.length} caractères)`); out[k] = v; }
  }
  for (const [ctrl, pred, deps] of RULES) if (!pred(out[ctrl] || "")) for (const d of deps) delete out[d];
  return [name, out, null];
}

// ---- Empreintes (identiques à la version PC : sha1 du même JSON) ----
function sha1Hex(str) {
  const bytes = new TextEncoder().encode(str), l = bytes.length, n = ((l + 8 >> 6) + 1) * 16, w = new Int32Array(n);
  for (let i = 0; i < l; i++) w[i >> 2] |= bytes[i] << (24 - (i & 3) * 8);
  w[l >> 2] |= 0x80 << (24 - (l & 3) * 8); w[n - 1] = l * 8;
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0; const W = new Int32Array(80);
  for (let i = 0; i < n; i += 16) { let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let t = 0; t < 80; t++) { W[t] = t < 16 ? w[i + t] : ((x) => (x << 1) | (x >>> 31))(W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16]);
      const f = t < 20 ? (b & c) | (~b & d) : t < 40 ? b ^ c ^ d : t < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d, K = t < 20 ? 0x5A827999 : t < 40 ? 0x6ED9EBA1 : t < 60 ? 0x8F1BBCDC : 0xCA62C1D6;
      const tmp = (((a << 5) | (a >>> 27)) + f + e + K + W[t]) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = tmp; }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; }
  return [h0, h1, h2, h3, h4].map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
function pyFloat(v) {                                                               // repr() d'un flottant Python
  if (Number.isInteger(v) && Math.abs(v) < 1e16) return v.toFixed(1);
  const a = Math.abs(v); if (a >= 1e16 || (a < 1e-4 && a > 0)) { let s = v.toExponential(); s = s.replace(/e([+-])(\d)$/, "e$10$2"); return s; } return String(v); }
function pyJson(x) {                                                                // json.dumps(x, ensure_ascii=False)
  if (x === null) return "null"; if (typeof x === "number") return pyFloat(x); if (typeof x === "string") return JSON.stringify(x);
  if (Array.isArray(x)) return "[" + x.map(pyJson).join(", ") + "]"; return "{" + Object.entries(x).map(([k, v]) => JSON.stringify(k) + ": " + pyJson(v)).join(", ") + "}";
}
const round6 = v => Math.round(v * 1e6) / 1e6;
function obsFingerprint(name, traits) {
  const norm = Object.entries(traits).filter(([k]) => k !== "images").map(([k, v]) => [k, typeof v === "number" ? round6(v) : String(v).trim()]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return sha1Hex(pyJson([nameKey(name), norm]));
}

// =====================================================================================================================
//  MODÈLE D'IDENTIFICATION — CLASSIFIEUR BAYÉSIEN À NOYAUX (même principe et mêmes réglages que la version PC)
// =====================================================================================================================
const MODEL_FIELDS = D.MODEL_FIELDS;
const modelKind = k => k === "saison" || k === "heure" ? "cyc" : ({ c: "cat", e: "cat", n: "num", col: "col", m: "tok" })[FIELDS[k][2]];
const _ENC = new Map();
function modelEnc(k, v) {
  const key = k + "\u0001" + (typeof v === "number" ? "n" + v : "s" + v); if (_ENC.has(key)) return _ENC.get(key);
  const t = modelKind(k); let r = null;
  if (t === "cat") { const s = cf(String(v).split(/\s+/).filter(Boolean).join(" ")); r = s || null; }
  else if (t === "cyc") { const i = k === "saison" ? seasonIndex(String(v)) : hourIndex(String(v)); r = i >= 0 ? i : null; }
  else if (t === "num") { const f = typeof v === "number" ? v : parseFloat(v); if (isFinite(f)) r = D.NUM_KERNEL[k][0] ? Math.log(Math.max(f, 1e-3)) : f; }
  else if (t === "col") { const h = colorHexLoose(String(v)); r = h ? lab(h) : null; }
  else if (t === "tok") { const toks = [...new Set(String(v).split(",").map(x => cf(x.trim())).filter(Boolean))].sort(); r = toks.length ? toks : null; }
  if (_ENC.size > 200000) _ENC.clear(); _ENC.set(key, r); return r;
}
class BayesModel {
  constructor(rows, beta = D.MODEL_DEFAULT.beta, tau = D.MODEL_DEFAULT.tau) {
    this.beta = beta; this.tau = tau; this.classes = [...new Set(rows.map(r => r[0]))].sort(bySortKey); const ci = new Map(this.classes.map((c, i) => [c, i]));
    const N = this.N = rows.length, S = this.S = this.classes.length; this.y = Int32Array.from(rows, r => ci.get(r[0])); this.f = {};
    this.ix = new Map(this.classes.map((c, i) => [nameKey(c), i]));
    for (const k of MODEL_FIELDS) {
      const vals = rows.map(([, tr]) => k in tr ? modelEnc(k, tr[k]) : null); const m = vals.map(v => v !== null); let M = 0; m.forEach(x => M += x); if (!M) continue;
      const t = modelKind(k), n_s = new Float64Array(S); for (let i = 0; i < N; i++) if (m[i]) n_s[this.y[i]]++;
      const d = { t, m, n_s, M };
      if (t === "cat") {
        const voc = new Map(); for (const v of vals) if (v !== null && !voc.has(v)) voc.set(v, voc.size);
        const V = Math.max(voc.size, FIELDS[k][3].length, 1), J = voc.size, vi = Int32Array.from(vals, v => v === null ? -1 : voc.get(v)), C = new Float64Array(S * J);
        for (let i = 0; i < N; i++) if (vi[i] >= 0) C[this.y[i] * J + vi[i]]++;
        const g = new Float64Array(J); for (let j = 0; j < J; j++) { let s = 0; for (let c = 0; c < S; c++) s += C[c * J + j]; g[j] = (s + 1) / (M + V); }
        Object.assign(d, { voc, J, v: vi, C, g });
      } else if (t === "tok") {
        const voc = new Map(); for (const v of vals) if (v) for (const x of v) if (!voc.has(x)) voc.set(x, voc.size);
        const J = voc.size, P = vals.map(v => new Set(v ? v.map(x => voc.get(x)) : [])), C = new Float64Array(S * J);
        P.forEach((set, i) => { for (const j of set) C[this.y[i] * J + j]++; }); Object.assign(d, { voc, J, P, C });
      } else if (t === "cyc") {
        const B = k === "saison" ? 12 : 24, s = D.CYC_SIGMA[k], KB = new Float64Array(B * B);
        for (let a = 0; a < B; a++) { let tot = 0; for (let b = 0; b < B; b++) { let dd = Math.abs(a - b); dd = Math.min(dd, B - dd); const e = Math.exp(-dd * dd / (2 * s * s)); KB[a * B + b] = e; tot += e; } for (let b = 0; b < B; b++) KB[a * B + b] /= tot; }
        const vi = Int32Array.from(vals, v => v === null ? -1 : v), C = new Float64Array(S * B); for (let i = 0; i < N; i++) if (vi[i] >= 0) C[this.y[i] * B + vi[i]]++;
        const colsum = new Float64Array(B); for (let c = 0; c < S; c++) for (let b = 0; b < B; b++) colsum[b] += C[c * B + b];
        const gb = new Float64Array(B); for (let x = 0; x < B; x++) { let s2 = 0; for (let b = 0; b < B; b++) s2 += colsum[b] * KB[b * B + x]; gb[x] = .7 * s2 / M + .3 / B; }
        Object.assign(d, { B, KB, v: vi, C, gb });
      } else if (t === "num") {
        const x = Float64Array.from(vals, v => v === null ? 0 : v), h = D.NUM_KERNEL[k][1]; let lo = Infinity, hi = -Infinity; for (let i = 0; i < N; i++) if (m[i]) { lo = Math.min(lo, x[i]); hi = Math.max(hi, x[i]); }
        Object.assign(d, { v: x, h, rng: Math.max(hi - lo, 8 * h) });
      } else d.v = vals.map(v => v || [0, 0, 0]);
      this.f[k] = d;
    }
  }
  index(sp) { const i = this.ix.get(nameKey(sp)); return i === undefined ? null : i; }
  _term(k, x, ex = null) {                                                          // [sommes des noyaux par espèce, effectifs par espèce, densité globale]
    const d = this.f[k], S = this.S, y = this.y; const exc = ex !== null && d.m[ex]; let sums, g, n_s = d.n_s;
    if (d.t === "cat") { const j = d.voc.get(x); if (j === undefined) return null; sums = new Float64Array(S); for (let c = 0; c < S; c++) sums[c] = d.C[c * d.J + j]; g = d.g[j]; if (exc && d.v[ex] === j) sums[y[ex]] -= 1; }
    else if (d.t === "cyc") { const B = d.B; sums = new Float64Array(S); for (let c = 0; c < S; c++) { let s = 0; for (let b = 0; b < B; b++) s += d.C[c * B + b] * d.KB[b * B + x]; sums[c] = s; }
      g = d.gb[x]; if (exc) sums[y[ex]] -= d.KB[d.v[ex] * B + x]; }
    else { const N = this.N; sums = new Float64Array(S); let tot = 0;
      if (d.t === "num") { const c0 = 1 / (d.h * 2.5066283); for (let i = 0; i < N; i++) { if (!d.m[i] || (exc && i === ex)) continue; const z = (d.v[i] - x) / d.h, K = Math.exp(-z * z / 2) * c0; sums[y[i]] += K; tot += K; } g = .7 * tot / d.M + .3 / d.rng; }
      else { const s2 = 2 * D.COL_SIGMA ** 2, c0 = 1 / ((2 * Math.PI) ** 1.5 * D.COL_SIGMA ** 3); for (let i = 0; i < N; i++) { if (!d.m[i] || (exc && i === ex)) continue; const v = d.v[i];
          const K = Math.exp(-((v[0] - x[0]) ** 2 + (v[1] - x[1]) ** 2 + (v[2] - x[2]) ** 2) / s2) * c0; sums[y[i]] += K; tot += K; } g = .7 * tot / d.M + .3 / 4e6; } }
    if (exc) { n_s = Float64Array.from(n_s); n_s[y[ex]] -= 1; }
    return [sums, n_s, g];
  }
  loglik(tr, betas = null, ex = null) {                                             // Float64Array (bêtas × espèces)
    const b = betas || [this.beta], S = this.S, L = new Float64Array(b.length * S);
    for (const [k, v] of Object.entries(tr)) {
      if (!this.f[k]) continue; const x = modelEnc(k, v); if (x === null) continue; const d = this.f[k];
      if (d.t === "tok") { let n_s = d.n_s; if (ex !== null && d.m[ex]) { n_s = Float64Array.from(n_s); n_s[this.y[ex]] -= 1; }
        for (const tok of x) { const j = d.voc.get(tok); if (j === undefined) continue; const sums = new Float64Array(S); let tot = 0; for (let c = 0; c < S; c++) { sums[c] = d.C[c * d.J + j]; tot += sums[c]; }
          const g = (tot + 1) / (d.M + 2); if (ex !== null && d.P[ex].has(j)) sums[this.y[ex]] -= 1; const lg = Math.log(g);
          for (let bi = 0; bi < b.length; bi++) for (let c = 0; c < S; c++) L[bi * S + c] += Math.log((sums[c] + b[bi] * g) / (n_s[c] + b[bi])) - lg; }
        continue; }
      const r = this._term(k, x, ex); if (!r) continue; const [sums, n_s, g] = r, lg = Math.log(g);
      for (let bi = 0; bi < b.length; bi++) for (let c = 0; c < S; c++) L[bi * S + c] += Math.log((Math.max(sums[c], 0) + b[bi] * g) / (Math.max(n_s[c], 0) + b[bi])) - lg;
    }
    return L;
  }
  contributions(tr, sp) {                                                           // {critère: [log du rapport de vraisemblance, l'espèce le renseigne ?]}
    const i = this.index(sp), out = {}; if (i === null) return out;
    for (const [k, v] of Object.entries(tr)) {
      if (!this.f[k]) continue; const x = modelEnc(k, v); if (x === null) continue; const d = this.f[k], b = this.beta;
      if (d.n_s[i] === 0) { out[k] = [0, false]; continue; }
      if (d.t === "tok") { let t = 0; for (const tok of x) { const j = d.voc.get(tok); if (j === undefined) continue; let tot = 0; for (let c = 0; c < this.S; c++) tot += d.C[c * d.J + j];
          const g = (tot + 1) / (d.M + 2); t += Math.log((d.C[i * d.J + j] + b * g) / (d.n_s[i] + b)) - Math.log(g); } out[k] = [t, true]; continue; }
      const r = this._term(k, x); out[k] = r ? [Math.log((r[0][i] + b * r[2]) / (r[1][i] + b)) - Math.log(r[2]), true] : [0, true];
    }
    return out;
  }
  valueDist(k, i) { const d = this.f[k]; if (!d || d.t !== "cat" || d.n_s[i] === 0) return null; const p = new Float64Array(d.J); let s = 0;
    for (let j = 0; j < d.J; j++) { p[j] = (d.C[i * d.J + j] + this.beta * d.g[j]) / (d.n_s[i] + this.beta); s += p[j]; } for (let j = 0; j < d.J; j++) p[j] /= s; return p; }
  proba(tr) { const L = this.loglik(tr), z = new Float64Array(this.S); let mx = -Infinity; for (let c = 0; c < this.S; c++) { z[c] = this.tau * L[c]; if (z[c] > mx) mx = z[c]; }
    let s = 0; for (let c = 0; c < this.S; c++) { z[c] = Math.exp(z[c] - mx); s += z[c]; } for (let c = 0; c < this.S; c++) z[c] /= s; return z; }
  predict(tr) {
    if (this.S < 2 || !Object.entries(tr).some(([k, v]) => this.f[k] && modelEnc(k, v) !== null)) return null;
    const p = this.proba(tr); return [...p.keys()].sort((a, b) => p[b] - p[a]).map(i => [this.classes[i], p[i]]);
  }
}
function modelCalibrate(rows, progress = null, cancelled = () => false) {
  const m = new BayesModel(rows), cnt = {}; for (const [s] of rows) cnt[s] = (cnt[s] || 0) + 1;
  const rng = RNG(4242); let cases = [];
  rows.forEach(([s, tr], i) => { if (cnt[s] < 2) return; const keys = Object.keys(tr).filter(k => m.f[k]);
    for (let r = 0; r < 2; r++) { const keep = rng.uniform(.15, .6); let q = {}; for (const k of keys) if (rng.random() < keep) q[k] = tr[k];
      if (!Object.keys(q).length && keys.length) q = { [keys[0]]: tr[keys[0]] }; if (Object.keys(q).length) cases.push([i, q]); } });
  if (cases.length > D.MODEL_LOO_MAX) cases = rng.sample(cases, D.MODEL_LOO_MAX);
  if (!cases.length) return { ...D.MODEL_DEFAULT, acc1: null, acc3: null, conf: null, cases: 0, species_eval: 0 };
  const B = D.MODEL_BETAS, S = m.S, nb = B.length, Ls = new Float64Array(cases.length * nb * S), ys = new Int32Array(cases.length);
  for (let n = 0; n < cases.length; n++) { if (cancelled()) return null; const [i, q] = cases[n]; Ls.set(m.loglik(q, B, i), n * nb * S); ys[n] = m.y[i];
    if (progress && n % 20 === 0) progress(Math.floor(90 * n / cases.length)); }
  let grid = []; B.forEach((beta, bi) => D.MODEL_TAUS.forEach(tau => grid.push([bi, beta, tau])));
  if (cases.length < D.MODEL_MIN_TUNE) grid = [[B.indexOf(D.MODEL_DEFAULT.beta), D.MODEL_DEFAULT.beta, D.MODEL_DEFAULT.tau]];
  let best = null; const p = new Float64Array(S);
  for (const [bi, beta, tau] of grid) { let nll = 0, r1 = 0, r3 = 0, cs = 0;
    for (let n = 0; n < cases.length; n++) { const o = (n * nb + bi) * S; let mx = -Infinity; for (let c = 0; c < S; c++) { p[c] = tau * Ls[o + c]; if (p[c] > mx) mx = p[c]; }
      let s = 0; for (let c = 0; c < S; c++) { p[c] = Math.exp(p[c] - mx); s += p[c]; } const pt = p[ys[n]] / s; nll -= Math.log(Math.max(pt, 1e-6));
      let rank = 0; for (let c = 0; c < S; c++) if (p[c] / s > pt) rank++; r1 += rank === 0; r3 += rank < 3; cs += pt; }
    nll /= cases.length; if (!best || nll < best[0]) best = [nll, beta, tau, r1 / cases.length, r3 / cases.length, cs / cases.length]; }
  if (progress) progress(100);
  return { beta: best[1], tau: best[2], acc1: best[3], acc3: best[4], conf: best[5], cases: cases.length, species_eval: Object.values(cnt).filter(c => c >= 2).length };
}
const refFingerprint = (sp, tr) => obsFingerprint(sp, Object.fromEntries(Object.entries(tr).filter(([k]) => MODEL_FIELDS.includes(k)))).slice(0, 12);

// ---- Explication des résultats ----
function fmtVal(k, v) { const kind = FIELDS[k][2];
  if (kind === "col") { const h = colorHexLoose(String(v)); return h ? colorName(h).toLowerCase() : String(v); }
  if (kind === "n") { const x = typeof v === "number" ? v : parseFloat(v); if (!isFinite(x)) return String(v); return k === "sol_ph" ? `pH ${fnum(x)}` : `${fnum(x)} ${D.NUM_UNIT[k] || ""}`.trim(); }
  if (kind === "img") return `${galleryList(v).length} photo(s)`; return String(v); }
function refSummary(k, vals) {
  vals = (vals || []).filter(v => v !== null && v !== ""); if (!vals.length) return "non renseigné";
  if (FIELDS[k][2] === "n") { const xs = vals.filter(v => typeof v === "number"); if (!xs.length) return "—"; const lo = Math.min(...xs), hi = Math.max(...xs);
    if (Math.abs(hi - lo) < 1e-9) return fmtVal(k, lo); return k === "sol_ph" ? `pH ${fnum(lo)} – ${fnum(hi)}` : `${fnum(lo)} – ${fnum(hi)} ${D.NUM_UNIT[k] || ""}`.trim(); }
  const items = FIELDS[k][2] === "m" ? vals.flatMap(v => String(v).split(",").map(t => t.trim()).filter(Boolean)) : vals.map(v => fmtVal(k, v));
  const cnt = new Map(); for (const t of items) { const e = cnt.get(cf(t)) || [t, 0]; e[1]++; cnt.set(cf(t), e); }
  const top = [...cnt.values()].sort((a, b) => b[1] - a[1]); return top.slice(0, 2).map(([v, c]) => c > 1 ? `${v} ×${c}` : v).join(", ") + (top.length > 2 ? " …" : "");
}
function explain(name, query, data, model = null) {
  const tr = data[name] || {}, out = []; const contrib = model ? model.contributions(query, name) : null;
  for (const [k, qv] of Object.entries(query)) {
    if (!FIELDS[k] || ["img", "txt", "gps"].includes(FIELDS[k][2]) || ID_EXCLUDE.has(k)) continue; const refs = refSummary(k, tr[k]); let w, st;
    if (contrib && k in contrib) { const [t, has] = contrib[k]; w = has ? Math.tanh(t / 1.6) : 0; st = !has ? "absent" : t > .25 ? "pour" : t < -.25 ? "contre" : "neutre"; }
    else if (!contrib) { if (!(k in tr)) { w = 0; st = "absent"; } else { const sv = critSim(k, qv, tr[k]); w = 2 * sv - 1; st = sv >= .7 ? "pour" : sv <= .3 ? "contre" : "neutre"; } }
    else continue;
    out.push({ k, mine: fmtVal(k, qv), refs, w, status: st });
  }
  return out.sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
}
function explainSentence(rows) {
  const pro = rows.filter(r => r.status === "pour").slice(0, 3), con = rows.filter(r => r.status === "contre").slice(0, 2);
  const lab_ = r => `${FIELDS[r.k][1].split("(")[0].trim().toLowerCase()} (${r.mine.toLowerCase()})`;
  return (pro.length ? "Retenue surtout pour : " + pro.map(lab_).join(", ") + "." : "Aucun critère ne plaide nettement en sa faveur.")
    + (con.length ? " Principal désaccord : " + con.map(lab_).join(", ") + "." : " Aucun désaccord avec ses références.");
}
function bestQuestion(query, cands, data, model = null) {
  if (cands.length < 2) return null;
  const active = k => RULES.every(([ctrl, pred, deps]) => !deps.includes(k) || pred(query[ctrl] || ""));
  const fields = Object.keys(FIELDS).filter(k => ["c", "e"].includes(FIELDS[k][2]) && !(k in query) && !ID_EXCLUDE.has(k) && k !== "saison" && k !== "heure" && active(k));
  let best = null; const names = cands.map(c => c[0]); const p0 = cands.map(c => c[1]);
  for (const k of fields) { let gain;
    if (model) {
      const idx = names.map(n => model.index(n)), dists = idx.map(i => i !== null ? model.valueDist(k, i) : null);
      if (dists.filter(Boolean).length < 1 || !model.f[k]) continue;
      const V = model.f[k].J; let g = Array.from(model.f[k].g); const gs = g.reduce((a, b) => a + b, 0); g = g.map(x => x / gs);
      const P = dists.map(d => d ? Array.from(d) : g), ps = p0.reduce((a, b) => a + b, 0), p = p0.map(x => x / ps);
      const H = q => -q.reduce((s, x) => s + x * Math.log(Math.max(x, 1e-12)), 0);
      let after = 0; for (let v = 0; v < V; v++) { let pv = 0; const post = p.map((pi, s) => { pv += pi * P[s][v]; return pi * P[s][v] ** model.tau; }); const t = post.reduce((a, b) => a + b, 0);
        after += pv * H(post.map(x => x / t)); }
      gain = H(p) - after;
    } else { const sets = names.map(n => new Set((data[n] && data[n][k] || []).map(v => cf(String(v))))); gain = 0;
      for (let a = 0; a < sets.length; a++) for (let b = a + 1; b < sets.length; b++) if (sets[a].size && sets[b].size && ![...sets[a]].some(x => sets[b].has(x))) gain++; }
    gain *= KEY_FIELDS.has(k) ? 1.15 : 1;
    if (gain > (model ? .08 : 0) && (!best || gain > best[0])) best = [gain, k];
  }
  return best ? [best[1], Object.fromEntries(names.map(n => [n, refSummary(best[1], data[n] && data[n][best[1]])]))] : null;
}

// ---- Fiche d'une espèce (synthèse de ses références) ----
function buildSummary(obsList) {                                                    // obsList : [{certain, created_at, traits}]
  const refs = obsList.filter(o => o.certain), F = {};
  const out = { n: refs.length, n_unc: obsList.length - refs.length, first: refs.reduce((a, o) => !a || o.created_at < a ? o.created_at : a, ""), last: refs.reduce((a, o) => o.created_at > a ? o.created_at : a, ""), fields: F };
  const count = (s, v) => { const c = s.counts || (s.counts = {}); const e = c[cf(v)] || (c[cf(v)] = [v, 0]); e[1]++; };
  for (const o of refs) for (const [k, v] of Object.entries(o.traits)) {
    if (!FIELDS[k] || v === null || v === "") continue; const kind = FIELDS[k][2], s = F[k] || (F[k] = { n: 0 });
    if (kind === "n") { const x = typeof v === "number" ? v : parseFloat(v); if (!isFinite(x)) continue; s.sum = (s.sum || 0) + x; s.sq = (s.sq || 0) + x * x; s.min = Math.min(s.min ?? x, x); s.max = Math.max(s.max ?? x, x); }
    else if (k === "saison" || k === "heure") { const i = k === "saison" ? seasonIndex(String(v)) : hourIndex(String(v)); if (i < 0) continue; (s.bins || (s.bins = new Array(k === "saison" ? 12 : 24).fill(0)))[i]++; }
    else if (kind === "col") { const h = colorHexLoose(String(v)); if (!h) continue; count(s, h); const L = lab(h); s.lab = (s.lab || [0, 0, 0]).map((a, i) => a + L[i]); }
    else if (kind === "gps") { const g = parseGps(String(v)); if (!g) continue; (s.pts || (s.pts = [])).push([round6(g[0]), round6(g[1])]); }
    else if (kind === "m") { const toks = String(v).split(",").map(t => t.trim()).filter(Boolean); if (!toks.length) continue; toks.forEach(t => count(s, t)); }
    else if (kind === "img") { if (!galleryList(v).length) continue; }
    else if (kind === "txt") (s.items || (s.items = [])).push([o.created_at, String(v).slice(0, 1200)]);
    else count(s, String(v));
    s.n++;
  }
  for (const s of Object.values(F)) { if (s.items) s.items = s.items.sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 30); if (s.pts) s.pts = s.pts.slice(-500); }
  return out;
}
function numStats(s) { const n = s.n, m = s.sum / n, v = n > 1 ? (s.sq - n * m * m) / (n - 1) : 0; return [n, m, Math.sqrt(Math.max(v, 0))]; }
function numScale(k, x) { const [lo, hi, lg] = D.NUM_SCALE[k] || [D.LIMITS[k][0], D.LIMITS[k][1], false];
  const u = lg ? (Math.log(Math.max(x, 1e-3)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (x - lo) / (hi - lo); return Math.min(1, Math.max(0, u)); }

if (typeof self !== "undefined" && typeof window === "undefined") {             // Web Worker de calibration
  self.onmessage = e => { const { rows } = e.data; let stop = false;
    try { const res = modelCalibrate(rows, p => self.postMessage({ progress: p }), () => stop); self.postMessage({ done: res }); } catch (err) { self.postMessage({ error: String(err && err.message || err) }); } };
}
