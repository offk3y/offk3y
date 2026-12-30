
"use strict";
if (window.OFFK3Y_GESCHLOSSEN) throw new Error("Zugang geschlossen – Kurier nur noch im Code-Haus");
window.torNeuDarf = window.torNeuDarf || function (seitFehlerMs) {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  if (l.length >= 2 || seitFehlerMs < 90000) return false;
  return !l.length || Date.now() - l[l.length - 1] >= 180000;
};
window.torNeuMerken = window.torNeuMerken || function () {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  l.push(Date.now()); try { localStorage.setItem("bvk_tor_neu", JSON.stringify(l)); } catch (x) {   }
};

const ERSATZ = new Map();
function $(s) {
  const el = document.querySelector(s);
  if (el) return el;
  if (!ERSATZ.has(s)) {
    const e = document.createElement("div");
    e.className = "weg";
    e.dataset.fehlt = s;
    ERSATZ.set(s, e);
  }
  return ERSATZ.get(s);
}
const SVG_NS = "http://www.w3.org/2000/svg";

const FASSUNG = "V 1.140.26.K";
const PRAEFIX_NACHRICHT = "QRK2.";
const PRAEFIX_VERTEILER = "QRKV1.";
const CHAT_SERVER = "~server", CHAT_BV = "~bv";
const CHAT_KAUF = "~kauf", CHAT_SUPPORT = "~support", CHAT_PROBLEM = "~problem";
function adminChat(adr) { return adr === CHAT_SERVER || adr === CHAT_KAUF || adr === CHAT_SUPPORT || adr === CHAT_PROBLEM; }
const ADMIN_CODEC_FEST = "BARkewCIcgoPurMTjUwZoFMZ0V2Uu-6Glu5hyL2W1HkaK9r4veeHZ2kEJaaoi92q2P2aLwJN-g-fmJHefrOCYU8";
const ADMIN_CODEC_SIG_FEST = "BOuCJES0tSAXV1qUxjYG0NzDI3Dd0yCBA9Tz4PNTsc-DLCATLsrpH2qgYt2ycUC9GEwippcfB-JI9xG9-WCF194";
async function ecdsaOk(pubB64u, sigB64u, text) {
  try {
    const k = await crypto.subtle.importKey("raw", vonB64u(pubB64u), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, vonB64u(String(sigB64u || "")), new TextEncoder().encode(text));
  } catch (x) { return false; }
}
function systemChat(adr) { return adminChat(adr) || adr === CHAT_BV; }
const PRAEFIX_OEFF = "QRKO.";
const ZOOM_START = 1;
const SITZUNG_MS = 15 * 60 * 60 * 1000;
function sitzungLesen() { try { return JSON.parse(sessionStorage.getItem("bvk_sitzung") || "null"); } catch (x) { return null; } }
function sitzungSchreiben(z) { try { sessionStorage.setItem("bvk_sitzung", JSON.stringify(z)); } catch (x) {   } }
const PRAEFIX_KONTAKT = "QRKK1.";
const PRAEFIX_BEIDE = "QRKK2.";
const PRAEFIX_ADRESSE = "BVK1.";
const PRAEFIX_PAKET = "BVP1.";
const ANHANG = "|K";
const KUERZEL = 8;
const HOLEN_MS = 5000;
const HOLEN_RUHIG_MS = 10000;
const RUHE_AB_MS = 120000;
let letzteRegung = Date.now();
function regung() {
  const warRuhig = Date.now() - letzteRegung >= RUHE_AB_MS;
  letzteRegung = Date.now();
  if (warRuhig && !document.hidden && typeof postHolen === "function") postHolen(true);
}
document.addEventListener("pointerdown", regung, { capture: true, passive: true });
document.addEventListener("keydown", regung, { capture: true, passive: true });
const CODE_MAX = 270000;
const TEXT_MAX = 65000;
const TON_MAX_MS = 3600000;
const TON_BITS = 32000;
const PAKET_GROSS_MAX = 6000000;
const NACHRICHTEN_MAX = 4000;
const NORMAL_MS = 10 * 24 * 60 * 60 * 1000;
const QRYPTO_MS = 48 * 60 * 60 * 1000;
const OEFF_MS = 24 * 60 * 60 * 1000;
const KURVE = { name: "ECDH", namedCurve: "P-256" };

function lies(name, ersatz) {
  if (window.tresor && window.tresor.betrifft(name)) return window.tresor.lies(name, ersatz);
  try { const v = window.kammer.betrifft(name) ? window.kammer.lesen(name) : localStorage.getItem("bvk_" + name); return v === null ? ersatz : JSON.parse(v); }
  catch (x) { return ersatz; }
}
function schreib(name, wert) {
  if (window.tresor && window.tresor.betrifft(name)) { window.tresor.schreib(name, wert); return; }
  if (window.kammer.betrifft(name)) { window.kammer.schreiben(name, JSON.stringify(wert)); return; }
  try { localStorage.setItem("bvk_" + name, JSON.stringify(wert)); } catch (x) {   }
}
(function iosErlaubnisHinweis() {
  try {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const app = !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone;
    const md = navigator.mediaDevices;
    if (!ios || !app || !md || !md.getUserMedia || localStorage.getItem("bvk_ios_erlaubnis_hinweis")) return;
    const original = md.getUserMedia.bind(md);
    let gezeigt = false;
    md.getUserMedia = async (vorgabe) => {
      const strom = await original(vorgabe);
      if (!gezeigt) {
        gezeigt = true;
        const warten = setInterval(() => {
          if (strom.getTracks().some((t) => t.readyState !== "ended")) return;
          clearInterval(warten);
          try { localStorage.setItem("bvk_ios_erlaubnis_hinweis", "1"); } catch (x) {   }
          hinweisFenster("Damit dein iPhone nicht jedes Mal fragt",
            "Einmal einstellen, dann fragt es nicht mehr nach Kamera und Mikrofon:\n\n" +
            "1. Einstellungen öffnen → Apps → Safari (ältere iPhones: Safari direkt in der Liste)\n" +
            "2. Ganz unten „Einstellungen für Websites“\n" +
            "3. Kamera → „Erlauben“\n" +
            "4. Mikrofon → „Erlauben“\n" +
            "5. OFFK3Y einmal ganz schließen und neu öffnen", "info");
        }, 1500);
      }
      return strom;
    };
  } catch (x) {   }
})();
let geheim = lies("geheim", null);
let meineAdresse = lies("adresse", null);
let meinName = lies("name", "");
let zuListe = new Set(lies("zu_kontakte", []));
let kontakte = lies("kontakte", []);
let gruppen = lies("gruppen", []);
let oeffentlich = lies("oeffentlich", []);
const CHAT_FEST = true;
let blasenUnten = true;
function istGruppe(adr) { return typeof adr === "string" && adr.indexOf("g:") === 0; }
function gruppeVon(adr) { return istGruppe(adr) ? gruppen.find((g) => "g:" + g.id === adr) || null : null; }
let nachrichten = lies("nachrichten", []);

const CODE_AUSLAGERN = 20000;
let codesDraussen = new Set(lies("codes_draussen", []));
const codeSchluessel = (id) => "code_" + id;
function codesAuslagern(liste) {
  const neu = [];
  const aus = liste.map((e) => {
    if (!e || typeof e.code !== "string" || e.code.length <= CODE_AUSLAGERN || !e.id) return e;
    if (!codesDraussen.has(e.id)) { neu.push(e); return e; }
    const k = Object.assign({}, e); k.code = ""; k.cg = 1; k.ch = e.code.slice(-16); return k;
  });
  if (neu.length) setTimeout(() => codesHinaus(neu), 0);
  return aus;
}
let codesLaeuft = false;
async function codesHinaus(liste) {
  if (codesLaeuft) { setTimeout(() => codesHinaus(liste), 400); return; }
  codesLaeuft = true; let mehr = false;
  try {
    for (const e of liste) {
      if (codesDraussen.has(e.id) || typeof e.code !== "string" || !e.code) continue;
      try { await tonLegen(codeSchluessel(e.id), new Blob([e.code], { type: "text/plain" })); codesDraussen.add(e.id); mehr = true; } catch (x) {   }
    }
  } finally { codesLaeuft = false; }
  if (mehr) { schreib("codes_draussen", [...codesDraussen]); speichern(); }
}
function codesAufraeumen(liste) {
  const da = new Set(liste.map((e) => e && e.id));
  const weg = [...codesDraussen].filter((id) => !da.has(id));
  if (!weg.length) return;
  for (const id of weg) { codesDraussen.delete(id); tonTat("readwrite", (st) => st.delete(codeSchluessel(id))).catch(() => {   }); }
  schreib("codes_draussen", [...codesDraussen]);
}
function nachrichtenSchreiben(liste) { schreib("nachrichten", codesAuslagern(liste)); codesAufraeumen(liste); }
async function codeNachladen(e) {
  if (!e || e.code || !e.cg || !e.id) return !!(e && e.code);
  try { const b = await tonHolen(codeSchluessel(e.id)); if (b) { e.code = await b.text(); delete e.cg; delete e.ch; } } catch (x) {   }
  return !!e.code;
}
setTimeout(async () => {
  const fehlt = nachrichten.filter((e) => e && e.cg && !e.code);
  if (!fehlt.length) return;
  for (const e of fehlt) await codeNachladen(e);
  try { if (typeof blasenZeigen === "function") blasenZeigen(true); } catch (x) {   }
}, 0);
{ let n = 0; for (const e of nachrichten) if (e && e.u) { delete e.u; if (e.r === "aus") { e.f = true; n++; } } if (n) setTimeout(() => { try { speichern(); } catch (x) {   } }, 0); }
function unterwegsAn(e) { if (e) e.u = Date.now(); return e; }
function unterwegsAus(e) { if (!e || !e.u) return; delete e.u; speichern(); if (offenerChat === e.wer) blasenZeigen(); }
if (lies("server", "")) schreib("server", "");
let ruhigAn = lies("ruhig", false) === true;

function hex(bytes) { return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
function vonHex(s) { const b = new Uint8Array(s.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(s.substr(i * 2, 2), 16); return b; }
function b64(buf) {
  const u = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode.apply(null, u.subarray(i, i + 4096));
  return btoa(s);
}
function vonB64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

let idbWach = null;
function idbBereit() {
  if (idbWach) return idbWach;
  idbWach = !indexedDB.databases ? Promise.resolve() : new Promise((ok) => {
    let uhr = 0;
    const fertig = () => { clearInterval(uhr); ok(); };
    const stups = () => { try { indexedDB.databases().then(fertig, fertig); } catch (x) { fertig(); } };
    uhr = setInterval(stups, 100); stups();
    setTimeout(fertig, 3000);
  });
  return idbWach;
}
function idbOeffnen(name, laden) {
  return idbBereit().then(() => new Promise((ok, schief) => {
    const frist = setTimeout(() => schief(new Error("IndexedDB antwortet nicht")), 5000);
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => laden(r.result);
    r.onsuccess = () => { clearTimeout(frist); ok(r.result); };
    r.onerror = () => { clearTimeout(frist); schief(r.error); };
  }));
}
let tonDb = null;
function tonOeffnen() {
  if (tonDb) return tonDb;
  tonDb = idbOeffnen("bvk_ton", (db) => db.createObjectStore("ton")).catch((x) => { tonDb = null; throw x; });
  return tonDb;
}
async function tonTat(art, fn) {
  const db = await tonOeffnen();
  return new Promise((ok, schief) => {
    const tx = db.transaction("ton", art), st = tx.objectStore("ton");
    const r = fn(st);
    tx.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    tx.onerror = () => schief(tx.error);
  });
}
async function tonLegen(id, blob) { const v = window.tresor ? await window.tresor.blobZu(blob) : blob; return tonTat("readwrite", (st) => st.put(v, id)); }
async function tonHolen(id) { const v = await tonTat("readonly", (st) => st.get(id)); return window.tresor ? window.tresor.blobAuf(v) : v; }
async function tonAufraeumen() {
  if (window.tresor && window.tresor.zu()) return;
  try {
    const da = new Set(nachrichten.filter((e) => e.art === "sprache" || e.art === "bild" || e.art === "video").map((e) => e.id));
    for (const e of nachrichten) if (e.art === "video") da.add(e.id + "_p");
    for (const o of oeffentlich) { if (o.bild) da.add(o.bild); if (o.video) da.add(o.video); }
    da.add("pb_quelle");
    for (const id of codesDraussen) da.add(codeSchluessel(id));
    const schluessel = await tonTat("readonly", (st) => st.getAllKeys());
    const weg = (schluessel || []).filter((k) => !da.has(k));
    if (weg.length) await tonTat("readwrite", (st) => { for (const k of weg) st.delete(k); });
  } catch (x) {   }
}
async function medienSchluessel(roh, nutz) { return crypto.subtle.importKey("raw", roh, "AES-GCM", false, [nutz]); }
const MEDIEN_MARKEN_MAX = 1000, MEDIEN_KOPIEN_MAX = 20;
const medienMarken = {};
function medienMarkeFuer(inhalt, k) {
  try {
    if (inhalt && typeof inhalt === "object" && typeof inhalt.s === "string" && inhalt.s.startsWith("G1.") && k) return medienMarkeFuerGross(inhalt, k);
    if (!inhalt || typeof inhalt !== "object" || typeof inhalt.r !== "string" || !k || !medienMarken[inhalt.r]) return inhalt;
    const m = medienMarken[inhalt.r];
    let t = m.an[k.adresse];
    if (!t && m.liste.length) { t = m.liste.shift(); m.an[k.adresse] = t; }
    if (!t) return inhalt;
    const roh = new Uint8Array(80); roh.set(m.k, 0); roh.set(vonHex(t.t), 64);
    return Object.assign({}, inhalt, { r: t.r, s: b64(roh) });
  } catch (x) { return inhalt; }
}
function medienAuffuellen(roh) {
  if (roh.length === STUECK_ROH) return roh;
  const n = roh.length + 8, s = n <= 1048576 ? 65536 : 262144, b = new Uint8Array(Math.ceil(n / s) * s);
  b.set(roh); b.set([79, 75, 70, 49], b.length - 8); new DataView(b.buffer).setUint32(b.length - 4, roh.length);
  return b;
}
function medienKuerzen(b) {
  const e = b.length - 8; if (e < 0 || b[e] !== 79 || b[e + 1] !== 75 || b[e + 2] !== 70 || b[e + 3] !== 49) return b;
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(e + 4);
  return n <= e ? b.subarray(0, n) : b;
}
const SCHEIN_N = "zhasXq6yzTP2ryipaVEOJNWXBVd3c-f0nuJh_kl8LHXWUR5OENP-OT48T0cJBH7d-su3Tgqt9pBuVJWwfqSiDGdnhal7QN-KcwaUNM1UI5HAppujds6tgaOKIzmsk6bEbL1G-uNE5wSr3INNJXIfXq5iKNfdgS13GvLHlt6AcdRRATH0JulSyY3saYmhpSq_kIIWbLhcNgi__2_oSLWTs8QvzhTycWlE4Da7LdLcZNu2OO_h4v0_KAqs7axyW_91c4Gqsen1fenNEYvbdMgAErSNyU6-FAofV836FIM6XEDt9B7X5sjJZl27QufGSLGM-cl18AF0S5N19WOL_nKU8Q";
const SCHEIN_STAPEL = 50, SCHEIN_VORRAT = 200;
let scheinModul = 0n, scheineLaeuft = null;
const zahlAus = (b) => BigInt("0x" + (hex(b) || "0"));
const zahlZu = (x) => b64uKurz(vonHex(x.toString(16).padStart(512, "0")));
function scheinPruef(x, n) { let r = x; for (let i = 0; i < 16; i++) r = r * r % n; return r * x % n; }
function scheinKehr(a, n) { let [x, y, u, v] = [a % n, n, 1n, 0n]; while (x) { const g = y / x; [y, x] = [x, y - g * x]; [v, u] = [u, v - g * u]; } return y === 1n ? ((v % n) + n) % n : 0n; }
async function scheinZahl(t) {
  const aus = new Uint8Array(256);
  for (let i = 0; i < 8; i++) aus.set(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OFFK3Y-SCHEIN1|" + i + "|" + t))), i * 32);
  return zahlAus(aus) % scheinModul;
}
async function scheineStapel() {
  if (!scheinModul) scheinModul = zahlAus(vonB64u(SCHEIN_N));
  const n = scheinModul, neu = [];
  while (neu.length < SCHEIN_STAPEL) {
    const t = hex(crypto.getRandomValues(new Uint8Array(16))), r = zahlAus(crypto.getRandomValues(new Uint8Array(264))) % n, k = scheinKehr(r, n);
    if (r < 2n || !k) continue;
    const m = await scheinZahl(t); neu.push({ t, m, k, b: zahlZu(m * scheinPruef(r, n) % n) });
  }
  const a = await ruf("/api/medien/scheine", { geheim, b: neu.map((x) => x.b) });
  if (!a || !a.ok || !Array.isArray(a.s) || a.s.length !== neu.length) return false;
  const gut = [];
  for (let i = 0; i < neu.length; i++) { const s = zahlAus(vonB64u(String(a.s[i]))) * neu[i].k % n; if (scheinPruef(s, n) !== neu[i].m) return false; gut.push([neu[i].t, zahlZu(s)]); }
  schreib("scheine", lies("scheine", []).concat(gut).slice(-SCHEIN_VORRAT)); return true;
}
function scheineHolen(voll) {
  if (!scheineLaeuft) scheineLaeuft = (async () => { do { if (!(await scheineStapel())) return false; } while (voll && lies("scheine", []).length < SCHEIN_VORRAT); return true; })().catch(() => false).finally(() => { scheineLaeuft = null; });
  return scheineLaeuft;
}
async function scheinNehmen() {
  if (!lies("scheine", []).length) await scheineHolen(false);
  const l = lies("scheine", []), s = l.shift(); if (!s) throw new Error("Ablage nicht möglich");
  schreib("scheine", l); return s;
}
setInterval(() => {
  if (!geheim || !meinPaar || !eingerichtet() || (window.tresor && window.tresor.zu()) || Date.now() < (Number(lies("schein_t", 0)) || 0)) return;
  schreib("schein_t", Date.now() + 1800000);
  scheineHolen(!lies("scheine", []).length).then((ok) => { if (ok) schreib("schein_t", Date.now() + 43200000 + crypto.getRandomValues(new Uint32Array(1))[0] % 86400000); });
}, 30000);
async function medienAblegen(blob, n, stunden) {
  const roh = medienAuffuellen(new Uint8Array(await blob.arrayBuffer()));
  const k1 = crypto.getRandomValues(new Uint8Array(32)), k2 = crypto.getRandomValues(new Uint8Array(32));
  const v1 = crypto.getRandomValues(new Uint8Array(12)), v2 = crypto.getRandomValues(new Uint8Array(12));
  const c1 = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: v1 }, await medienSchluessel(k1, "encrypt"), roh));
  const innen = new Uint8Array(12 + c1.length); innen.set(v1); innen.set(c1, 12);
  const c2 = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: v2 }, await medienSchluessel(k2, "encrypt"), innen));
  const aussen = new Uint8Array(12 + c2.length); aussen.set(v2); aussen.set(c2, 12);
  const daten = b64(aussen), liste = [];
  let rest = Math.max(3, (Number(n) || 1) + 2), r0 = "";
  for (let kopie = 0; rest > 0 && kopie < MEDIEN_KOPIEN_MAX; kopie++) {
    const zahl = Math.min(MEDIEN_MARKEN_MAX, rest), marken = [], pruef = [];
    for (let i = 0; i < zahl; i++) {
      const t = crypto.getRandomValues(new Uint8Array(16));
      marken.push(hex(t)); pruef.push(hex(new Uint8Array(await crypto.subtle.digest("SHA-256", t))).slice(0, 32));
    }
    let a = null;
    for (let v = 0; v < 3; v++) { a = await ruf("/api/medien/ablegen", { schein: await scheinNehmen(), daten, n: zahl, stunden, t: pruef }); if (!a || a.fehler !== "schein") break; }
    if (!a || !a.ok || !/^[0-9a-f]{32}$/.test(a.id || "")) {
      if (!kopie) throw new Error((a && a.fehler && a.fehler !== "schein" && a.fehler) || "Ablage nicht möglich");
      break;
    }
    if (!kopie) r0 = a.id;
    for (const t of marken) liste.push({ r: a.id, t });
    rest -= zahl;
  }
  const k = new Uint8Array(64); k.set(k1); k.set(k2, 32);
  const s0 = new Uint8Array(80); s0.set(k, 0); s0.set(vonHex(liste[0].t), 64);
  medienMarken[r0] = { k, liste: liste.slice(1), an: {} };
  const alt = Object.keys(medienMarken); for (let i = 0; i < alt.length - 3000; i++) delete medienMarken[alt[i]];
  return { r: r0, s: b64(s0) };
}
function medienEndgueltig(text) { const x = new Error(text); x.endgueltig = true; return x; }
async function medienHolen(r, s, typ) {
  if (!/^[0-9a-f]{32}$/.test(r || "") || typeof s !== "string") throw medienEndgueltig("ungültig");
  let k; try { k = vonB64(s); } catch (x) { throw medienEndgueltig("ungültig"); }
  if (k.length !== 80) throw medienEndgueltig("ungültig");
  const a = await ruf("/api/medien/holen", { id: r, t: hex(k.slice(64, 80)) });
  if (!a || !a.ok || typeof a.daten !== "string") { if (a && (a.fehler === "weg" || a.fehler === "ungueltig")) throw medienEndgueltig("nicht mehr da"); throw new Error("Server antwortet nicht"); }
  try {
    const aussen = vonB64(a.daten);
    const innen = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: aussen.slice(0, 12) }, await medienSchluessel(k.slice(32, 64), "decrypt"), aussen.slice(12)));
    const roh = await crypto.subtle.decrypt({ name: "AES-GCM", iv: innen.slice(0, 12) }, await medienSchluessel(k.slice(0, 32), "decrypt"), innen.slice(12));
    return new Blob([medienKuerzen(new Uint8Array(roh))], { type: typ || "application/octet-stream" });
  } catch (x) { throw medienEndgueltig("kaputt"); }
}
async function medienVideoSichern(id, r, s, m, fortschritt) { const blob = await medienHolen(r, s, videoTyp(m), fortschritt); await tonLegen(id, blob); return blob; }
const STUECK_ROH = 3145728;
const SENDUNG_MAX = 524288000;
const INLINE_MAX = 600000;
async function medienAblegenGross(blob, n, stunden, fortschritt) {
  if (blob.size <= STUECK_ROH) { const a = await medienAblegen(blob, n, stunden); if (fortschritt) fortschritt(1); return a; }
  const teile = [], zahl = Math.ceil(blob.size / STUECK_ROH);
  const stand = (i) => { try { if (window.ladeFortschritt) window.ladeFortschritt(i < zahl ? "Teil " + (i + 1) + " von " + zahl + " wird hochgeladen" : ""); } catch (x) {   } };
  try {
  for (let pos = 0; pos < blob.size; pos += STUECK_ROH) {
    stand(teile.length);
    let a = null;
    for (let versuch = 0; !a; versuch++) {
      try { a = await medienAblegen(blob.slice(pos, pos + STUECK_ROH), n, stunden); }
      catch (x) { if (versuch >= 4) throw x; await new Promise((ok) => setTimeout(ok, 4000 * (versuch + 1))); }
    }
    teile.push(a);
    if (fortschritt) { try { fortschritt(Math.min(1, (pos + STUECK_ROH) / blob.size)); } catch (x) {   } }
  }
  } finally { stand(zahl); }
  const roh = new Uint8Array(teile.length * 96);
  teile.forEach((a, i) => { roh.set(vonHex(a.r), i * 96); roh.set(vonB64(a.s), i * 96 + 16); });
  return { r: teile[0].r, s: "G1." + b64(roh) };
}
function medienMarkeFuerGross(inhalt, k) {
  const roh = vonB64(inhalt.s.slice(3));
  if (!roh.length || roh.length % 96) return inhalt;
  const neu = new Uint8Array(roh);
  for (let i = 0; i < roh.length; i += 96) {
    const r = hex(roh.slice(i, i + 16)), eins = medienMarkeFuer({ r, s: b64(roh.slice(i + 16, i + 96)) }, k);
    if (eins && eins.r && eins.s) { neu.set(vonHex(eins.r), i); neu.set(vonB64(eins.s), i + 16); }
  }
  return Object.assign({}, inhalt, { r: hex(neu.slice(0, 16)), s: "G1." + b64(neu) });
}
const medienHolenEins = medienHolen;
async function medienHolenGross(r, s, typ, fortschritt) {
  if (typeof s !== "string" || !s.startsWith("G1.")) return medienHolenEins(r, s, typ);
  let roh; try { roh = vonB64(s.slice(3)); } catch (x) { throw medienEndgueltig("ungültig"); }
  if (!roh.length || roh.length % 96 || roh.length / 96 > 400) throw medienEndgueltig("ungültig");
  const teile = [], n = roh.length / 96;
  for (let i = 0; i < n; i++) {
    teile.push(await medienHolenEins(hex(roh.slice(i * 96, i * 96 + 16)), b64(roh.slice(i * 96 + 16, i * 96 + 96))));
    if (fortschritt) { try { fortschritt((i + 1) / n); } catch (x) {   } }
  }
  return new Blob(teile, { type: typ || "application/octet-stream" });
}
medienHolen = medienHolenGross;
window.medienAblegen = medienAblegen; window.medienAblegenGross = medienAblegenGross; window.medienHolen = medienHolen; window.medienVideoSichern = medienVideoSichern;
window.SENDUNG_MAX = SENDUNG_MAX; window.INLINE_MAX = INLINE_MAX;
function blobZuB64(blob) {
  return new Promise((ok, schief) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => schief(r.error);
    r.readAsDataURL(blob);
  });
}
const videoTyp = (m) => { const t = String(m || "").split(";")[0]; return /^video\/(mp4|webm|quicktime)$/.test(t) ? t : "video/mp4"; };
function dauerText(ms) { const s = Math.max(0, Math.round((ms || 0) / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

async function sicherheitsnummer(adresse, pub) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("BVK1" + adresse + (pub || ""))));
  const bloecke = [];
  for (let i = 0; i < 5; i++) bloecke.push(String(((h[2 * i] << 8) | h[2 * i + 1]) % 10000).padStart(4, "0"));
  return bloecke.join(" ");
}
function pruefZiffer(nummer) {
  const z = String(nummer || "").replace(/\D/g, "");
  let s = 0;
  for (let i = 0; i < z.length; i++) { let d = +z[z.length - 1 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } s += d; }
  return (10 - s % 10) % 10;
}
function nummerMitPruef(nummer) { return nummer + " – " + pruefZiffer(nummer); }

let meinPaar = null;
let meinOeffentlich = "";

function schluesselDb() {
  return idbOeffnen("bvk_schluessel", (db) => db.createObjectStore("s"));
}
async function schluesselTat(art, fn) {
  const db = await schluesselDb();
  return new Promise((ok, schief) => {
    const tx = db.transaction("s", art), st = tx.objectStore("s");
    const r = fn(st);
    tx.oncomplete = () => { db.close(); ok(r && "result" in r ? r.result : undefined); };
    tx.onerror = () => { db.close(); schief(tx.error); };
  });
}
async function gleicherSchluessel(a, b, pubHex) {
  const gegen = await crypto.subtle.generateKey(KURVE, false, ["deriveBits"]);
  const x = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: gegen.publicKey }, a, 256));
  const y = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: gegen.publicKey }, b, 256));
  return pubHex.length === 130 && x.length === y.length && x.every((v, i) => v === y[i]);
}
async function schluesselAblegen(privat, pubHex, vergleich) {
  await schluesselTat("readwrite", (st) => st.put({ privat, pub: pubHex }, "paar"));
  const zurueck = await schluesselTat("readonly", (st) => st.get("paar"));
  if (!zurueck || !zurueck.privat || zurueck.pub !== pubHex) throw new Error("nicht zurückgelesen");
  if (vergleich && !(await gleicherSchluessel(zurueck.privat, vergleich, pubHex))) throw new Error("rechnet anders");
  return zurueck.privat;
}
async function schluesselUmzug() {
  const hin = (d) => schluesselTat("readwrite", (st) => st.put(d, "umz"));
  if (!meinPaar.privateKey.chip) {
    if (!(await window.kammer.umziehen(meinPaar.privateKey, meinOeffentlich, hin))) { protokollKurz("Schlüsselkammer: Umzug noch nicht möglich"); return; }
    meinPaar = { privateKey: { chip: meinOeffentlich } };
    schreib("paar", { pub: meinOeffentlich, sicher: 1, chip: 1 });
  }
  const l = await rotLaden(); let alle = true;
  for (const r of l) { if (r.privat.chip) continue; if (await window.kammer.umziehen(r.privat, r.p, hin)) r.privat = { chip: r.p }; else alle = false; }
  await schluesselTat("readwrite", (st) => st.put(l, "rot"));
  await schluesselTat("readwrite", (st) => { st.delete("umz"); return st.delete("paar"); });
  window.kammer.umgezogen();
  protokollKurz(alle ? "Schlüsselkammer: alle Schlüssel liegen im Sicherheitsspeicher des Handys" : "Schlüsselkammer: ein Briefkasten-Schlüssel fehlt noch");
}
async function ausweisFallsNoetig() {
  try { await window.kammer.bereit(); } catch (x) { speicherHaengt(); throw x; }
  if (window.tresor) {
    let auf = false; try { auf = await window.tresor.selbstOeffnen(); } catch (x) { speicherHaengt(); throw x; }
    if (auf) { try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   } location.reload(); await new Promise(() => {}); }
  }
  if (!geheim) geheim = lies("geheim", null);
  if (!geheim || !meineAdresse) {
    geheim = hex(crypto.getRandomValues(new Uint8Array(32)));
    meineAdresse = hex(await crypto.subtle.digest("SHA-256", vonHex(geheim))).slice(0, 32);
    schreib("geheim", geheim); await window.kammer.fest();
    if (lies("geheim", null) !== geheim) { speicherHaengt(); throw new Error("Geheimnis nicht gespeichert"); }
    schreib("adresse", meineAdresse);
    schreib("gen", GEN_AKTUELL);
  }
  const gespeichert = lies("paar", null);
  if (gespeichert && gespeichert.pub && window.kammer.art === "app") {
    let d = -1; for (let i = 0; i < 8 && d < 0; i++) { d = window.kammer.da(gespeichert.pub); if (d < 0) await new Promise((r) => setTimeout(r, 500)); }
    if (d > 0) {
      meinPaar = { privateKey: { chip: gespeichert.pub } }; meinOeffentlich = gespeichert.pub;
      try {
        if (!gespeichert.chip) schreib("paar", { pub: gespeichert.pub, sicher: 1, chip: 1 });
        if (await schluesselTat("readonly", (st) => st.get("paar")) || (await rotLaden()).some((r) => !r.privat.chip)) await schluesselUmzug();
      } catch (x) {   }
      return;
    }
    if (d < 0 || gespeichert.chip) { speicherHaengt(); throw new Error("Schluesselkammer antwortet nicht"); }
  }
  for (let versuch = 0; versuch < 3; versuch++) {
    try {
      const d = await schluesselTat("readonly", (st) => st.get("paar"));
      if (d && d.privat && d.pub && (!gespeichert || !gespeichert.pub || gespeichert.pub === d.pub)) {
        meinPaar = { privateKey: d.privat };
        meinOeffentlich = d.pub;
        if (!gespeichert || gespeichert.priv) schreib("paar", { pub: d.pub, sicher: 1 });
        if (window.kammer.art === "app") { try { await schluesselUmzug(); } catch (x) { protokollKurz("Schlüsselkammer: " + ((x && x.message) || x)); } }
        return;
      }
      break;
    } catch (x) { await new Promise((r) => setTimeout(r, 1500)); }
  }
  if (gespeichert && gespeichert.pub) { speicherHaengt(); throw new Error("Schluesselspeicher antwortet nicht"); }
  if (window.kammer.art === "app") {
    const pub = window.kammer.neu(); if (!pub) { speicherHaengt(); throw new Error("Schluesselkammer legt keinen Schluessel an"); }
    meinPaar = { privateKey: { chip: pub } }; meinOeffentlich = pub;
    schreib("paar", { pub, sicher: 1, chip: 1 }); schreib("anm_runde", ANM_RUNDE); return;
  }
  try {
    const paar = await crypto.subtle.generateKey(KURVE, false, ["deriveBits"]);
    const pub = hex(await crypto.subtle.exportKey("raw", paar.publicKey));
    meinPaar = { privateKey: await schluesselAblegen(paar.privateKey, pub, null) };
    meinOeffentlich = pub;
    schreib("paar", { pub, sicher: 1 });
    schreib("anm_runde", ANM_RUNDE);
  } catch (x) { speicherHaengt(); throw x; }
}
function sperrSchirm(an) {
  if (an && (Number(lies("gen", 0)) || 0) < GEN_AKTUELL) { schreib("zugang_gesperrt", false); abgelaufenSchirm(); return; }
  schreib("zugang_gesperrt", !!an);
  let d = document.getElementById("sperr-schirm");
  if (!an) { if (d) d.remove(); return; }
  if (d) return;
  d = document.createElement("div");
  d.id = "sperr-schirm"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true");
  d.style.cssText = "position:fixed;inset:0;z-index:99998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;" +
    "padding:32px;background:#05080d;color:#e8f1ff;font:17px/1.5 system-ui,sans-serif;text-align:center";
  const h = document.createElement("h2"); h.textContent = "Zugang gesperrt"; h.style.cssText = "margin:0;color:#ff5a5a;font-weight:400;letter-spacing:.04em";
  const p = document.createElement("p"); p.textContent = "Dein OFFK3Y-Zugang wurde gesperrt. Bitte wende dich auf offk3y.de unter „Support“ an uns."; p.style.cssText = "margin:0;max-width:320px";
  const a = document.createElement("p"); a.textContent = "Support: offk3y.de/#support im Browser öffnen";
  a.style.cssText = "margin:0;padding:12px 22px;border:1px solid #ff5a5a;color:#ff8a8a;letter-spacing:.06em;user-select:text;-webkit-user-select:text";
  d.append(h, p, a);
  document.body.appendChild(d);
}
setTimeout(() => { if (lies("zugang_gesperrt", false) === true) sperrSchirm(true); }, 0);
const GEN_AKTUELL = 1;
let genLaeuft = false;
async function generationPruefen() {
  if (genLaeuft || !meineAdresse || !/^[0-9a-f]{32}$/.test(String(meineAdresse))) return;
  if ((Number(lies("gen", 0)) || 0) >= GEN_AKTUELL) return;
  if (window.tresor && window.tresor.zu()) return;
  genLaeuft = true;
  try {
    const r = await fetch(serverBasis() + "/api/neu1", { cache: "no-store" });
    if (!r || !r.ok) return;
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length < 10 + 64) return;
    const d = b.subarray(0, b.length - 64), n = d[8] * 256 + d[9];
    if (d.length !== 10 + 16 * n || !(await wsPruefen("OKNEU1", d, b.subarray(b.length - 64)))) return;
    for (let i = 0; i < n; i++) if (hex(d.subarray(10 + 16 * i, 26 + 16 * i)) === meineAdresse) { schreib("gen", GEN_AKTUELL); return; }
    abgelaufenSchirm();
  } catch (x) {   } finally { genLaeuft = false; }
}
function kurierDatenLoeschen() {
  try { Object.keys(localStorage).filter((k) => k.startsWith("bvk_")).forEach((k) => localStorage.removeItem(k)); } catch (x) {   }
  window.kammer.loeschen(); window.kammer.sitzungLeeren();
  setTimeout(() => location.reload(), 300);
}
function abgelaufenSchirm() {
  if (document.getElementById("gen-schirm")) return;
  const d = document.createElement("div");
  d.id = "gen-schirm"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true");
  d.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;overflow-y:auto;-webkit-overflow-scrolling:touch;" +
    "padding:28px 24px;background:#05080d;color:#e8f1ff;font:17px/1.5 system-ui,sans-serif;text-align:center";
  const w = document.createElement("div"); w.style.cssText = "margin:auto;max-width:340px;display:flex;flex-direction:column;align-items:center;gap:18px";
  const satz = (t, css) => { const p = document.createElement("p"); p.textContent = t; p.style.cssText = "margin:0;" + (css || ""); return p; };
  const h = document.createElement("h2"); h.textContent = "OFFK3Y zieht um"; h.style.cssText = "margin:0;color:#3cc4f5;font-weight:400;letter-spacing:.06em";
  w.append(h);
  const k = document.createElement("button"); k.type = "button";
  k.style.cssText = "padding:13px 28px;border:1px solid #3cc4f5;border-radius:999px;background:none;color:#8fdcff;font:inherit;cursor:pointer";
  w.append(satz("Dein alter Kurier wird gelöscht. Danach richtest du ihn neu ein."));
  k.textContent = "Neu starten";
  k.onclick = () => { k.disabled = true; kurierDatenLoeschen(); };
  w.append(k); d.appendChild(w);
  document.body.appendChild(d);
}
function speicherHaengt() {
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:32px;" +
    "background:#0b1220;color:#e8f1ff;font:17px/1.5 system-ui,sans-serif;text-align:center";
  d.textContent = "Der sichere Speicher deines Handys antwortet gerade nicht. Bitte OFFK3Y ganz schließen (aus der App-Übersicht wischen) und neu öffnen. Deine Kontakte und Chats bleiben erhalten.";
  document.body.appendChild(d);
}
function protokollKurz(text) { try { console.info("[Kurier] " + text); } catch (x) {   } kProt(text); }
const KPROT_MAX = 60;
function kProt(text) {
  try {
    const l = JSON.parse(localStorage.getItem("ok_kprot") || "[]"), d = new Date(), z = (n) => (n < 10 ? "0" : "") + n;
    const t = String(text).replace(/\s+/g, " ").slice(0, 160), letzte = l.length ? l[l.length - 1] : "";
    const m = /^(.{16})(.*?)(?: ×(\d+))?$/.exec(letzte);
    if (m && m[2] === t) l[l.length - 1] = m[1] + t + " ×" + ((+m[3] || 1) + 1);
    else l.push(z(d.getDate()) + "." + z(d.getMonth() + 1) + ". " + z(d.getHours()) + ":" + z(d.getMinutes()) + " " + t);
    while (l.length > KPROT_MAX) l.shift();
    localStorage.setItem("ok_kprot", JSON.stringify(l));
  } catch (x) {   }
}
window.addEventListener("error", (e) => kProt("FEHLER " + (e.message || "?") + " (" + String(e.filename || "").split("/").pop() + ":" + (e.lineno || "?") + ")"));
window.addEventListener("unhandledrejection", (e) => { const r = e.reason; kProt("FEHLER (async) " + String((r && r.message) || r || "?").slice(0, 120)); });
function meinCodeText() {
  return PRAEFIX_ADRESSE + meineAdresse + "." + encodeURIComponent(meinName || "") + "." + gsNeu() + meinOeffentlich;
}
const GS_GILT = 10 * 60000, GS_OFFEN = 7 * 86400000, GS_WECHSEL = 60000;
let kontaktGs = null;
function gsNeu() {
  try {
    const i = crypto.getRandomValues(new Uint8Array(8)), s = crypto.getRandomValues(new Uint8Array(32)), j = Date.now(), o = lies("gs_offen", {});
    for (const x of Object.keys(o)) if (!o[x] || j - (Number(o[x].t) || 0) > GS_OFFEN) delete o[x];
    const ks = Object.keys(o).sort((a, b) => o[a].t - o[b].t); while (ks.length >= 80) delete o[ks.shift()];
    const t = Math.floor(j / 1000), r = new Uint8Array(44); r.set(i); r.set([t >>> 24, (t >>> 16) & 255, (t >>> 8) & 255, t & 255], 8); r.set(s, 12);
    o[hex(i)] = { s: b64(s), t: j, u: "" }; schreib("gs_offen", o); if (!lies("gs_offen", {})[hex(i)]) return "";
    return "GS1" + b64uKurz(r) + ".";
  } catch (x) { return ""; }
}
function gsLesen(teil) {
  try {
    if (!/^GS1[A-Za-z0-9_-]{59}$/.test(teil)) return null;
    const r = vonB64u(teil.slice(3)); if (r.length !== 44) return null;
    const t = ((r[8] << 24) | (r[9] << 16) | (r[10] << 8) | r[11]) >>> 0;
    return Math.abs(Date.now() - t * 1000) <= GS_GILT ? { i: hex(r.slice(0, 8)), s: b64(r.slice(12)), t: t * 1000 } : null;
  } catch (x) { return null; }
}
function gsDazu(k, g) {
  const l = Array.isArray(k.gs) ? k.gs : []; if (l.some((e) => e.i === g.i)) return false;
  const alle = l.concat([{ i: g.i, s: g.s, t: g.t, o: 0 }]).sort((a, b) => b.t - a.t);
  k.gs = alle.filter((e) => e.o).slice(0, 2).concat(alle.filter((e) => !e.o && Date.now() - e.t < 14 * 86400000).slice(0, 2)); return true;
}
async function gsHmac(s, text) {
  const h = await crypto.subtle.importKey("raw", vonB64(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", h, text));
}
async function gsProbe(s, von, vonPub, an, anPub) { return hex((await gsHmac(s, new TextEncoder().encode("OFFK3Y GS1|" + [von, vonPub, an, anPub].join("|")))).slice(0, 16)); }
async function gsMischen(s, p) { const v = new TextEncoder().encode("OFFK3Y GS1 mix|"), r = new Uint8Array(v.length + p.length); r.set(v); r.set(p, v.length); return gsHmac(s, r); }
const gsAktiv = (k) => (Array.isArray(k && k.gs) ? k.gs : []).filter((e) => e.o).sort((a, b) => b.t - a.t)[0] || null;
function gsStand(k) {
  if (!k || !Array.isArray(k.gs) || k.getrennt) return "";
  if (gsAktiv(k)) return window.codecPQ && window.codecPQ.geschuetzt(k) ? "ja" : "warten";
  return k.gs.some((e) => !e.o && Date.now() - e.t < GS_OFFEN) ? "warten" : "";
}
async function gsNachweise(k) {
  const aus = []; for (const e of Array.isArray(k.gs) ? k.gs : []) aus.push([e.i, await gsProbe(e.s, meineAdresse, meinOeffentlich, k.adresse, k.pub)]);
  return aus;
}
async function gsVerarbeiten(k, liste, zeit) {
  const l = (Array.isArray(liste) ? liste : []).slice(0, 4).filter((x) => Array.isArray(x) && /^[0-9a-f]{16}$/.test(x[0] || "") && /^[0-9a-f]{32}$/.test(x[1] || ""));
  let anders = false, antworten = false;
  for (const [i, p] of l) {
    let e = (Array.isArray(k.gs) ? k.gs : []).find((x) => x.i === i);
    if (e && e.o) continue;
    const o = e ? null : lies("gs_offen", {})[i], s = e ? e.s : o && (!o.u || o.u === k.adresse) && Date.now() - o.t < GS_OFFEN ? o.s : "";
    if (!s || await gsProbe(s, k.adresse, k.pub, meineAdresse, meinOeffentlich) !== p) continue;
    if (!e) {
      const oo = lies("gs_offen", {}); if (!oo[i] || (oo[i].u && oo[i].u !== k.adresse)) continue;
      oo[i].u = k.adresse; schreib("gs_offen", oo);
      gsDazu(k, { i, s, t: oo[i].t }); e = k.gs.find((x) => x.i === i); antworten = true; if (!e) continue;
    }
    e.o = Date.now(); anders = true;
  }
  const da = new Set(l.map((x) => x[0])), weg = (Array.isArray(k.gs) ? k.gs : []).filter((e) => e.o && !da.has(e.i) && Number(zeit) > e.o + 120000);
  if (weg.length) {
    k.gs = k.gs.filter((e) => !weg.includes(e)); anders = true;
    if (!gsAktiv(k)) merken({ wer: k.adresse, r: "ein", art: "spiel", t: Date.now(), text: "🔑 Das Geheimnis aus eurem persönlichen Scannen gibt es bei „" + k.name + "“ nicht mehr. Scannt beim nächsten Treffen eure Codes noch einmal." });
  }
  if (anders) { schreib("kontakte", kontakte); if (window.kontaktMarkenNeu) window.kontaktMarkenNeu(k.adresse); }
  if (antworten) huelleZustandSenden(k);
}

async function schluesselAusRoh(a, b) {
  const roh = new Uint8Array(64);
  roh.set(new Uint8Array(a), 0);
  roh.set(new Uint8Array(b), 32);
  const basis = await crypto.subtle.importKey("raw", roh, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("BV-Kurier K10") },
    basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
async function schluesselAusRoh2(a, b, ephRoh, vonPub, anPub, p) {
  const roh = new Uint8Array(p ? 96 : 64);
  roh.set(new Uint8Array(a), 0);
  roh.set(new Uint8Array(b), 32);
  if (p) roh.set(p, 64);
  const basis = await crypto.subtle.importKey("raw", roh, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(ephRoh), info: new TextEncoder().encode((p ? "OFFK3Y-Kurier Q2|" : "OFFK3Y-Kurier P2|") + vonPub + "|" + anPub) },
    basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
const ROT_NEU = 7 * 86400000, ROT_HALTEN = 28 * 86400000, ROT_NUTZEN = 21 * 86400000, ROT_GEHOERT = 14 * 86400000;
let rotListe = null, rotLaeuft = null;
async function schluesselAusRoh3(a, b, ephRoh, rid, vonPub, anPub, p) {
  const roh = new Uint8Array(p ? 96 : 64);
  roh.set(new Uint8Array(a), 0);
  roh.set(new Uint8Array(b), 32);
  if (p) roh.set(p, 64);
  const basis = await crypto.subtle.importKey("raw", roh, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(ephRoh), info: new TextEncoder().encode((p ? "OFFK3Y-Kurier Q3|" : "OFFK3Y-Kurier P3|") + rid + "|" + vonPub + "|" + anPub) },
    basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
async function rotLaden() {
  if (rotListe) return rotListe;
  try {
    const l = await schluesselTat("readonly", (st) => st.get("rot"));
    rotListe = Array.isArray(l) ? l.filter((x) => x && x.privat && typeof x.i === "string" && typeof x.p === "string") : [];
  } catch (x) { rotListe = []; }
  return rotListe;
}
async function rotPruefen() {
  const jetzt = Date.now();
  let l = await rotLaden();
  let neu = l.reduce((m, x) => (!m || x.t > m.t ? x : m), null);
  const faellig = !neu || jetzt - neu.t > ROT_NEU || window.kammer.schwach(neu.privat.chip), alt = l.some((x) => jetzt - x.t > ROT_HALTEN);
  if (faellig || alt) {
    if (faellig) {
      const chip = window.kammer.neu(), paar = chip ? null : await crypto.subtle.generateKey(KURVE, false, ["deriveBits"]);
      neu = { i: hex(crypto.getRandomValues(new Uint8Array(8))), p: chip || hex(await crypto.subtle.exportKey("raw", paar.publicKey)), t: jetzt, privat: chip ? { chip } : paar.privateKey };
      l = l.concat([neu]);
    }
    for (const x of l) if (jetzt - x.t > ROT_HALTEN && x.privat.chip) window.kammer.chipWeg(x.p);
    l = l.filter((x) => jetzt - x.t <= ROT_HALTEN);
    await schluesselTat("readwrite", (st) => st.put(l, "rot"));
    rotListe = null;
    const zurueck = await rotLaden();
    if (!zurueck.some((x) => x.i === neu.i)) return null;
  }
  return { i: neu.i, p: neu.p, t: neu.t };
}
function rotAktuell() {
  if (!rotLaeuft) rotLaeuft = rotPruefen().catch(() => null).then((r) => { setTimeout(() => { rotLaeuft = null; }, 60000); return r; });
  return rotLaeuft;
}
function rotGueltig(r) {
  return !!r && typeof r.i === "string" && /^[0-9a-f]{16}$/.test(r.i) && typeof r.p === "string" && /^04[0-9a-f]{128}$/.test(r.p) && Number.isFinite(Number(r.t));
}
function rotNutzbar(k) {
  const r = k && k.rot, j = Date.now();
  return rotGueltig(r) && r.k === k.pub && j - Number(r.t) < ROT_NUTZEN && j - (Number(r.s) || 0) < ROT_GEHOERT;
}
function rotMerken(k, r) {
  if (!rotGueltig(r)) return;
  const t = Number(r.t), j = Date.now();
  if (!k.rot || !rotGueltig(k.rot) || k.rot.k !== k.pub || (r.i !== k.rot.i && t > Number(k.rot.t))) { k.rot = { i: r.i, p: r.p, t, s: j, k: k.pub }; schreib("kontakte", kontakte); }
  else if (r.i === k.rot.i && j - (Number(k.rot.s) || 0) > 86400000) { k.rot.s = j; schreib("kontakte", kontakte); }
}
const BRIEF_STUFEN = [1024, 2048, 4096, 8192, 16384, 29696];
function briefAuffuellen(nutz) {
  const n = new TextEncoder().encode(JSON.stringify(nutz)).length + 7;
  const ziel = BRIEF_STUFEN.find((x) => x >= n) || Math.ceil(n / 65536) * 65536;
  return new TextEncoder().encode(JSON.stringify(Object.assign({}, nutz, { f: "0".repeat(ziel - n) })));
}
async function pubEinlesen(h) { return crypto.subtle.importKey("raw", vonHex(h), KURVE, true, []); }
const HUELLE_HALTEN = 3;
const heuteTag = () => Math.floor(Date.now() / 86400000);
async function huelleWeiter(k) {
  const h = await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", h, new TextEncoder().encode("OFFK3Y H2 weiter")));
}
async function huelleRoh(adr, tag) {
  const e = lies("huelle", {})[adr];
  if (!e || !(tag >= e.d) || tag > heuteTag() + 1) return null;
  let k = vonB64(e.k);
  for (let d = e.d; d < tag; d++) k = await huelleWeiter(k);
  return k;
}
async function huelleKey(adr, tag) { const r = await huelleRoh(adr, tag); return r ? crypto.subtle.importKey("raw", r, "AES-GCM", false, ["encrypt", "decrypt"]) : null; }
function huelleBasis(adr) { const e = lies("huelle", {})[adr]; return e ? e.d : 0; }
function huelleKannSenden(adr) { const ok = lies("huelle_ok", {})[adr]; return !!huelleBasis(adr) && typeof ok === "number" && ok > 0 && ok <= heuteTag(); }
function huelleOkMerken(adr, hb) {
  const m = lies("huelle_ok", {}), neu = typeof hb === "number" && hb > 0 ? hb : 0;
  if ((m[adr] || 0) === neu) return;
  if (neu) m[adr] = neu; else delete m[adr];
  schreib("huelle_ok", m);
}
async function huelleAltesWeg() {
  const m = lies("huelle", {}), grenze = heuteTag() - HUELLE_HALTEN; let anders = false;
  for (const adr of Object.keys(m)) if (m[adr].d < grenze) { const r = await huelleRoh(adr, grenze); if (r) { m[adr] = Object.assign({}, m[adr], { d: grenze, k: b64(r) }); anders = true; } }
  if (anders) schreib("huelle", m);
}
const pq2 = window.codecPQneu ? window.codecPQneu() : null;
const pq2Von = (k) => ({ get pq() { return k.pq2; }, set pq(v) { k.pq2 = v; } });
let pq2Stand = null;
function pq2Bereit() {
  if (pq2Stand) return pq2Stand;
  if (window.tresor && window.tresor.zu()) return Promise.resolve(false);
  pq2Stand = (async () => {
    if (!pq2 || !(await pqBereit())) return false;
    pq2.init({ lesen: async () => lies("pq2_eigen", null), schreiben: async (st) => schreib("pq2_eigen", st), signieren: null, heute: () => heuteTag(), vertraut: true, ohneKennt: true, lesenTage: 10 });
    if (!(await pq2.selbsttest())) return false;
    await pq2.eigen(); await pq2Pflegen(); return true;
  })().catch(() => false);
  return pq2Stand;
}
async function pq2Pflegen() { try { if (await pq2.pflegen(kontakte.map(pq2Von))) schreib("kontakte", kontakte); } catch (x) {   } }
setInterval(async () => { if (pq2Stand && await pq2Stand) await pq2Pflegen(); }, 3600000);
async function huelleMischen(roh, p) {
  const h = await crypto.subtle.importKey("raw", roh, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), v = new TextEncoder().encode("OFFK3Y H2 pq|"), t = new Uint8Array(v.length + p.length);
  t.set(v); t.set(p, v.length); return crypto.subtle.importKey("raw", await crypto.subtle.sign("HMAC", h, t), "AES-GCM", false, ["encrypt", "decrypt"]);
}
function pq2Melden(k, hq) {
  const p = k.pq2; if (!p || !p.aus || !p.aus.ok || hq === p.aus.id || (p.ausNeu && hq === p.ausNeu.id)) return;
  delete p.aus; delete p.ausNeu; schreib("kontakte", kontakte);
}
let geraetKeyRueck = null, geraetKeyRueckFuer = "";
async function geraetSchluesselRueck() {
  const c = meinOffline(); if (!c || !meinPaar) return null;
  if (geraetKeyRueck && geraetKeyRueckFuer === c) return geraetKeyRueck;
  try {
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)); if (b[0] !== 2) return null;
    const n = b[1], enc = b.slice(2 + n, 2 + n + 65);
    const pub = await crypto.subtle.importKey("raw", enc, KURVE, true, []);
    const z = await window.kammer.rechnen(meinPaar.privateKey, pub);
    const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveKey"]);
    geraetKeyRueck = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("OFFK3Y KG1"), info: new TextEncoder().encode("geraet->kurier") },
      basis, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    geraetKeyRueckFuer = c;
    return geraetKeyRueck;
  } catch (x) { return null; }
}
async function huelleAusGeraet(text) {
  const m = /\|R([A-Za-z0-9_-]{20,})/.exec(text); if (!m) return 0;
  try {
    const key = await geraetSchluesselRueck(); if (!key) return 0;
    const b = vonB64u(m[1]);
    const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, key, b.slice(12))));
    standQuittung(o);
    if (o && typeof o.b === "number" && o.b !== lies("geraet_build", 0)) schreib("geraet_build", o.b);
    const h = lies("huelle", {}); let n = 0;
    for (const e of (o && Array.isArray(o.h) ? o.h : []).slice(0, 60)) {
      const adr = e && e[0], d = e && e[1], s = e && e[2];
      if (!/^[0-9a-f]{32}$/.test(adr || "") || typeof d !== "number" || typeof s !== "string") continue;
      const roh = vonB64u(s); if (roh.length !== 32) continue;
      if (h[adr] && d >= h[adr].d) { const ab = await huelleRoh(adr, d); if (ab && b64(ab) === b64(roh)) continue; }
      h[adr] = { d, k: b64(roh) }; n++;
    }
    if (n) schreib("huelle", h);
    return n;
  } catch (x) { return 0; }
}
async function huelleZustandSenden(k) {
  try { const p = await paketBauen(k, "h", {}); if (p) await ruf("/api/senden", { an: k.adresse, code: p, still: true }); } catch (x) {   }
}
const HUELLE_RUNDEN = 500;
let huelleAltT = 0, pfGanz = false, huelleRunden = Number(lies("huelle_runden", 0)) || 0;
function huelleAltSpaetestens() { if (++huelleRunden >= HUELLE_RUNDEN) { huelleAltT = 0; huelleAltNachLeer(); } else if (huelleRunden % 10 === 0) schreib("huelle_runden", huelleRunden); }
function huelleAltNachLeer() { if (Date.now() - huelleAltT < 3600000) return; huelleAltT = Date.now(); huelleRunden = 0; schreib("huelle_runden", 0); huelleAltesWeg().catch(() => { huelleAltT = 0; }); }
function huelleGeraetWeg() {
  const h = lies("huelle", {}), ok = lies("huelle_ok", {}); let anders = false;
  for (const adr of Object.keys(h)) if (h[adr].q !== "sb") { delete h[adr]; if (ok[adr] !== undefined) delete ok[adr]; anders = true; }
  if (anders) { schreib("huelle", h); schreib("huelle_ok", ok); }
}
const BRIEF_SIEGEL = "BK_lOud5XoFA4_lu-w4lHmCJd7diHeNYSf3zT0Fs8wj6S_72lK1XSiw668oQAbB5JMuUYYmE3vFibQ9xd1PFdbE";
async function briefScheinOk(i, adr, b) {
  if (typeof b !== "string" || !b || typeof adr !== "string") return false;
  try { return await wsPruefen("SBB2|", new TextEncoder().encode(i + "|" + adr), vonB64u(b)); } catch (x) { return false; }
}
async function briefNachweis(priv, i) {
  try {
    const te = new TextEncoder(), wk = await crypto.subtle.importKey("raw", vonB64u(WK_FEST), KURVE, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: wk }, priv, 256));
    const k = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", briefZus(te.encode("SBA1 k"), z)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hex(new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode("SBA1|" + i + "|" + meineAdresse))));
  } catch (x) { return ""; }
}
let briefScheinZuletzt = 0;
async function briefScheinHolen() {
  const mb = briefMein(); if (!mb || mb.b2 || !geheim || Date.now() - briefScheinZuletzt < 1700000) return;
  briefScheinZuletzt = Date.now();
  const priv = await briefPrivat(), m = priv ? await briefNachweis(priv, mb.i) : ""; if (!m) return;
  let r = null; try { r = await ruf("/api/brief/binden", { geheim, i: mb.i, p: mb.p, s: mb.s, m }); } catch (x) { r = null; }
  if (!r || !r.ok || !r.b2 || !await briefScheinOk(mb.i, meineAdresse, r.b2)) return;
  const jetzt = briefMein(); if (!jetzt || jetzt.i !== mb.i) return;
  const neu = Object.assign({}, jetzt, { b2: r.b2 }); delete neu.b; schreib("brief", neu);
  for (const k of kontakte.filter((x) => x.pub && !x.getrennt && !x.einseitig)) { await huelleZustandSenden(k); await new Promise((ok) => setTimeout(ok, 200)); }
}
const BRIEF_TAG0 = 20760;
let briefPrivCache = null;
function briefMein() { const b = lies("brief", null); return b && typeof b.i === "string" ? b : null; }
function briefZus(...t) { const n = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of t) { o.set(x, i); i += x.length; } return o; }
async function briefSiegelOk(i, pRoh, sRoh) {
  try {
    const k = await crypto.subtle.importKey("raw", vonB64u(BRIEF_SIEGEL), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, sRoh, briefZus(new TextEncoder().encode("SB1"), vonHex(i), pRoh));
  } catch (x) { return false; }
}
async function briefImport(dRoh, pRoh) {
  return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: b64uKurz(dRoh), x: b64uKurz(pRoh.subarray(1, 33)), y: b64uKurz(pRoh.subarray(33, 65)), ext: false },
    KURVE, false, ["deriveBits"]);
}
async function briefPrivat() {
  const m = briefMein(); if (!m) return null;
  if (briefPrivCache && briefPrivCache.i === m.i) return briefPrivCache.k;
  try { const k = await briefImport(vonB64u(m.d), vonB64u(m.p)); briefPrivCache = { i: m.i, k }; return k; } catch (x) { return null; }
}
async function huelleFp(adr, tag) {
  try {
    const r = await huelleRoh(adr, tag); if (!r) return "";
    const h = await crypto.subtle.importKey("raw", r, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hex(new Uint8Array(await crypto.subtle.sign("HMAC", h, new TextEncoder().encode("OFFK3Y H2 fp"))).slice(0, 8));
  } catch (x) { return ""; }
}
function geraetVomKontaktWeg(k) {
  k.offline = false; k.ohneG = Date.now(); schreib("kontakte", kontakte);
  const gc = lies("geraet_codes", {}); if (gc[k.adresse]) { delete gc[k.adresse]; schreib("geraet_codes", gc); }
  const h = lies("huelle", {}); if (h[k.adresse] && h[k.adresse].q !== "sb") { delete h[k.adresse]; schreib("huelle", h); huelleOkMerken(k.adresse, 0); }
  torNeuZeigen();
  briefHuelle(k).then((neu) => { if (neu) huelleZustandSenden(k); }).catch(() => {});
}
function geraetEncAus(c) {
  try { const b = vonB64u(String(c).split("|")[0].slice(PRAEFIX_BEIDE.length)); if (b[0] !== 2) return null; const n = b[1]; return b.slice(2 + n, 2 + n + 65); } catch (x) { return null; }
}
async function briefHuelle(k) {
  const m = briefMein(); if (!m || !k || !k.adresse) return false;
  if (istOfflineKurier()) return false;
  const gc = lies("geraet_codes", {})[k.adresse], dEnc = gc && gc.c ? geraetEncAus(gc.c) : null;
  if (!dEnc && !(k.sb && k.sb.p)) return false;
  const ziel = dEnc ? b64uKurz(dEnc) : k.sb.p, kenn = dEnc ? "G|" + m.i : [m.i, k.sb.i].sort().join("|");
  const h = lies("huelle", {}), e = h[k.adresse];
  if (e && e.q !== "sb") return false;
  if (e && e.bz === ziel && e.mi === m.i) return false;
  const priv = await briefPrivat(); if (!priv) return false;
  try {
    const pub = await crypto.subtle.importKey("raw", dEnc || vonB64u(k.sb.p), KURVE, false, []);
    const z = await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
    const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveBits"]);
    let kk = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("OFFK3Y SB1"),
      info: new TextEncoder().encode(kenn) }, basis, 256));
    let d = BRIEF_TAG0; const grenze = heuteTag() - HUELLE_HALTEN;
    while (d < grenze) { kk = await huelleWeiter(kk); d++; }
    const h2 = lies("huelle", {});
    if (h2[k.adresse] && h2[k.adresse].q !== "sb") return false;
    h2[k.adresse] = { d, k: b64(kk), q: "sb", bz: ziel, mi: m.i };
    schreib("huelle", h2);
    return true;
  } catch (x) { return false; }
}
function ohneGeraetListe() { return kontakte.filter((k) => k.ohneG).map((k) => k.adresse).slice(0, 500); }
function briefKontakte() {
  if (!meinOffline()) return [];
  const gc = lies("geraet_codes", {}), h = lies("huelle", {}), aus = [];
  for (const k of kontakte) {
    if (!k.sb || !k.sb.p || !k.sb.s || k.getrennt || k.einseitig || istGesperrt(k.adresse) || (gc[k.adresse] && gc[k.adresse].c)) continue;
    aus.push([k.adresse, k.sb.i, k.sb.p, k.sb.s, h[k.adresse] && !h[k.adresse].q ? 1 : 0]);
  }
  return aus.slice(0, 200);
}
async function briefHuellenAlle() { if (!briefMein()) return; for (const k of kontakte.slice()) { if (await briefHuelle(k)) { huelleZustandSenden(k); torNeuZeigen(); } } }
async function briefVomKontakt(k, sb) {
  if (!sb || typeof sb !== "object" || typeof sb.i !== "string" || !/^[0-9a-f]{16}$/.test(sb.i) || typeof sb.p !== "string" || typeof sb.s !== "string") return;
  const gleich = !!k.sb && k.sb.i === sb.i && k.sb.p === sb.p && k.sb.s === sb.s;
  if (gleich ? typeof sb.b === "string" && sb.b !== k.sb.b && await briefScheinOk(sb.i, k.adresse, sb.b) : true) {
    let ok = false; try { ok = await briefSiegelOk(sb.i, vonB64u(sb.p), vonB64u(sb.s)); } catch (x) { ok = false; }
    if (!ok) return;
    if (!gleich && !await briefScheinOk(sb.i, k.adresse, sb.b)) return;
    k.sb = { i: sb.i, p: sb.p, s: sb.s, b: sb.b }; schreib("kontakte", kontakte); torNeuZeigen();
  }
  if (briefMein() && await briefHuelle(k)) { huelleZustandSenden(k); torNeuZeigen(); return true; }
  return false;
}
async function briefFremdOk(adr, sb) {
  if (!sb || typeof sb !== "object" || typeof sb.i !== "string" || !/^[0-9a-f]{16}$/.test(sb.i) || typeof sb.p !== "string" || typeof sb.s !== "string") return false;
  try { return !!(await briefSiegelOk(sb.i, vonB64u(sb.p), vonB64u(sb.s)) && await briefScheinOk(sb.i, adr, sb.b)); } catch (x) { return false; }
}
async function briefGescannt(text) {
  let roh = null; try { roh = vonB64u(text.slice(6)); } catch (x) { roh = null; }
  if (!roh || roh.length !== 169) { hinweisFenster("Goldbrief", "Dieser Code ist kein gültiger Goldbrief.", "info"); return; }
  const i = hex(roh.subarray(0, 8)), d = roh.slice(8, 40), p = roh.slice(40, 105), s = roh.slice(105, 169);
  if (!await briefSiegelOk(i, p, s)) { hinweisFenster("Goldbrief", "Dieser Goldbrief ist nicht von OFFK3Y unterschrieben – er wird nicht benutzt.", "info"); return; }
  try { await briefImport(d, p); } catch (x) { hinweisFenster("Goldbrief", "Dieser Goldbrief ist beschädigt.", "info"); return; }
  const alt = briefMein();
  if (alt && alt.i === i) { hinweisFenster("Goldbrief", "Dieser Goldbrief ist auf deinem OFFK3Y schon aktiv.", "ok"); return; }
  let r = null;
  try { r = await ruf("/api/brief/binden", { geheim, i, p: b64uKurz(p), s: b64uKurz(s), m: await briefNachweis(await briefImport(d, p), i) }); } catch (x) { r = null; }
  if (!r || !r.ok) {
    const f = r && r.fehler;
    hinweisFenster("Goldbrief", f === "benutzt" ? "Dieser Goldbrief wurde schon von einem anderen OFFK3Y benutzt – er funktioniert kein zweites Mal. Bitte melde dich bei OFFK3Y (Menü → Problem melden)."
      : f === "unecht" ? "Dieser Goldbrief ist nicht echt."
      : f === "gesperrt" ? "Dieser Goldbrief wurde gesperrt (z. B. als verloren gemeldet) und lässt sich nicht aktivieren. Bitte melde dich bei OFFK3Y (Menü → Problem melden)."
      : "Der Server ist gerade nicht erreichbar – bitte gleich nochmal scannen.", "info");
    return;
  }
  if (alt && !await bestaetigen("Neuen Goldbrief nutzen?", "Dieser Goldbrief gehört jetzt zu deinem OFFK3Y. Du hast aber schon einen – soll der neue ihn ersetzen? Du kannst den neuen auch später noch einmal scannen.", "Ersetzen")) return;
  schreib("brief", { i, d: b64uKurz(d), p: b64uKurz(p), s: b64uKurz(s), ...(r.b2 && await briefScheinOk(i, meineAdresse, r.b2) ? { b2: r.b2 } : {}) }); briefPrivCache = null; briefScheinZuletzt = Date.now();
  if (alt) { const h = lies("huelle", {}); for (const a of Object.keys(h)) if (h[a].q === "sb") delete h[a]; schreib("huelle", h); }
  for (const k of kontakte) await briefHuelle(k);
  hinweisFenster("Goldbrief aktiv ✓", "Mit jedem Kontakt, der auch einen Goldbrief oder ein OFFK3Y-Gerät hat, liegt jede Nachricht jetzt in zwei Umschlägen. Ein Umschlag oder Schloss im Wappen am Profilbild zeigt: Dieser Kontakt hat einen Goldbrief oder ein OFFK3Y-Gerät.\n\nDeine Kontakte sehen dein Wappen, sobald der OFFK3Y-Offline-Server deinen Brief bestätigt hat. Das passiert von selbst.\n\nDen Brief kannst du jetzt vernichten – er funktioniert kein zweites Mal.", "ok");
  torNeuZeigen(); try { wegZeigen(1); } catch (x) {   }
  for (const k of kontakte.filter((x) => x.pub && !x.getrennt && !x.einseitig)) { await huelleZustandSenden(k); await new Promise((ok) => setTimeout(ok, 200)); }
}
window.briefGescannt = briefGescannt;
setTimeout(async () => { try { await briefScheinHolen(); } catch (x) {   } briefHuellenAlle(); }, 12000); setInterval(() => { briefScheinHolen().catch(() => {}); briefHuellenAlle(); }, 600000);


var pfGefragt = new Map();
let pqStand = null;
function pqBereit() {
  if (pqStand) return pqStand;
  if (window.tresor && window.tresor.zu()) return Promise.resolve(false);
  pqStand = (async () => {
    if (!window.codecPQ || !window.mlkem) return false;
    window.codecPQ.init({ lesen: async () => lies("pq_eigen", null), schreiben: async (st) => schreib("pq_eigen", st), signieren: null,
      heute: () => heuteTag(), vertraut: true, ohneKennt: true, lesenTage: 10 });
    if (!(await window.codecPQ.selbsttest())) return false;
    await window.codecPQ.eigen();
    await pqPflegen();
    return true;
  })().catch(() => false);
  return pqStand;
}
async function pqPflegen() { try { if (await window.codecPQ.pflegen(kontakte)) schreib("kontakte", kontakte); } catch (x) {   } }
setInterval(async () => { if (pqStand && await pqStand) await pqPflegen(); }, 3600000);
const pqKontaktVon = (k) => kontakte.find((x) => x.adresse === k.adresse && x.pub === k.pub && !x.getrennt) || null;
async function paketBauen(k, art, inhalt, gruppe, mid) {
  if (!k.pub) return null;
  if (!window.NotizenApp && art !== "h" && Date.now() - torGeprueft > 15000) { try { await Promise.race([torStandHolen(true), new Promise((ok) => setTimeout(ok, 2500))]); } catch (x) {   } }
  const gegen = await pubEinlesen(k.pub);
  const eph = await crypto.subtle.generateKey(KURVE, true, ["deriveBits"]);
  const rid = meinOeffentlich && rotNutzbar(k) ? k.rot.i : "";
  const a = await crypto.subtle.deriveBits({ name: "ECDH", public: rid ? await pubEinlesen(k.rot.p) : gegen }, eph.privateKey, 256);
  const b = await window.kammer.rechnen(meinPaar.privateKey, gegen);
  const ephRoh = await crypto.subtle.exportKey("raw", eph.publicKey);
  const p2 = !rid && !!(k.k2 && meinOeffentlich);
  const pqK = pqKontaktVon(k), pqTag = heuteTag();
  let pqP = null, gsMit = 0;
  if (pqK && (rid || p2) && await pqBereit()) { try { pqP = await window.codecPQ.pFuer(pqK, pqTag * 24); if (pqP) { const e = gsAktiv(pqK); if (e) { pqP = await gsMischen(e.s, pqP); gsMit = 1; } } } catch (x) { pqP = null; } }
  const schluessel = rid ? await schluesselAusRoh3(a, b, ephRoh, rid, meinOeffentlich, k.pub, pqP) : p2 ? await schluesselAusRoh2(a, b, ephRoh, meinOeffentlich, k.pub, pqP) : await schluesselAusRoh(a, b);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const n = hex(crypto.getRandomValues(new Uint8Array(12)));
  inhalt = medienMarkeFuer(inhalt, k);
  const daten = { v: meineAdresse, a: art, x: inhalt, n, z: Date.now(), k2: 1 };
  if (meinOeffentlich) { const r = await rotAktuell(); if (r) daten.r = r; }
  if (pqK && (art !== "h" || (Array.isArray(pqK.gs) && pqK.gs.length)) && await pqBereit()) {
    try { const t = await window.codecPQ.teilFuer(pqK, pqTag * 24); if (t) { daten.pq = b64(t); schreib("kontakte", kontakte); } } catch (x) {   }
  }
  if (pqK && Array.isArray(pqK.gs) && pqK.gs.length && meinOeffentlich) { try { daten.gs = await gsNachweise(pqK); } catch (x) {   } }
  if (gruppe) { daten.g = { i: gruppe.id, n: gruppe.name, m: [meineAdresse].concat(gruppe.m) }; if (gruppe.gr) daten.g.gr = gruppe.gr; }
  if (gruppe) {
    daten.g.p = {}; if (meinOeffentlich) daten.g.p[meineAdresse] = meinOeffentlich;
    for (const a of gruppe.m) { const c = kontakte.find((x) => x.adresse === a && x.pub); if (c) daten.g.p[a] = c.pub; }
  }
  if (mid) daten.i = mid;
  if (istOfflineKurier()) daten.og = 1;
  if (art !== "y" && k && k.adresse && window.profilbildHat && !window.profilbildHat(k.adresse)) {
    const t = pfGefragt.get(k.adresse) || 0;
    if (Date.now() - t > 6 * 3600000) { daten.pf = 1; pfGefragt.set(k.adresse, Date.now()); }
  }
  if (meinTor !== null) daten.tr = meinTor ? 1 : 0;
  if (window.NotizenApp) daten.ap = 1;
  if (pfHoltAb() && k.adresse && meineAdresse) { try { daten.pfp = await pfProbe(k.adresse, k.pub); } catch (x) {   } }
  try { daten.kl = (await meineKlingel()).k; } catch (x) {   }
  const hb = huelleBasis(k.adresse);
  if (hb) daten.hb = hb;
  const ht = heuteTag(), hf = hb ? await huelleFp(k.adresse, ht) : "";
  if (hf) { daten.hf = hf; daten.ht = ht; }
  daten.h4 = 1;
  const hq = pqK && pqK.pq2 && pqK.pq2.ein ? pqK.pq2.ein.id : ""; if (hq) daten.hq = hq;
  { const mb = briefMein(); if (mb) { daten.sb = { i: mb.i, p: mb.p, s: mb.s }; if (mb.b2 || mb.b) daten.sb.b = mb.b2 || mb.b; } }
  if (art !== "h") { const dw = meineWegListe(); if (dw.length) daten.dw = dw.map((x) => [x.i, x.w]); }
  let nutz = daten, huellePq = 0;
  if (art !== "h" && huelleKannSenden(k.adresse)) {
    let hk = await huelleKey(k.adresse, heuteTag()), hp = 0;
    if (hk && pqK && pqK.h4 && await pq2Bereit()) {
      try { const t = await pq2.teilFuer(pq2Von(pqK), pqTag * 24); if (t) daten.pq2 = b64(t); const p = await pq2.pFuer(pq2Von(pqK), pqTag * 24);
        if (p && pqTag === heuteTag()) { hk = await huelleMischen(await huelleRoh(k.adresse, pqTag), p); hp = 1; } if (t || p) schreib("kontakte", kontakte); } catch (x) { hp = 0; hk = await huelleKey(k.adresse, heuteTag()); }
    }
    if (hk) {
      const iv2 = crypto.getRandomValues(new Uint8Array(12));
      const ct2 = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv2 }, hk, new TextEncoder().encode(JSON.stringify(daten))));
      const r = new Uint8Array(12 + ct2.length); r.set(iv2); r.set(ct2, 12);
      nutz = { v: meineAdresse, h2: b64(r), t: heuteTag(), hb, hf, ht, h4: 1 };
      if (hq) nutz.hq = hq; if (hp) { nutz.hp = 1; huellePq = 1; }
    }
  }
  const klartext = briefAuffuellen(nutz);
  const zu = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, schluessel, klartext);
  const qt = ("000" + (pqTag & 0xffff).toString(16)).slice(-4);
  const erg = PRAEFIX_PAKET + (rid ? (pqP ? "q3" + rid + qt : "p3" + rid) : p2 ? (pqP ? "q2" + qt : "p2") : "") + hex(ephRoh) + "." + hex(iv) + "." + b64(zu);
  if (mid) sdVormerken(erg, { mid, v: rid ? 3 : p2 ? 2 : 1, q: pqP ? 1 : 0, gs: pqP ? gsMit : 0, h2: nutz !== daten ? 1 : 0, hq: huellePq, tr: meinTor === null ? undefined : meinTor ? 1 : 0, g: erg.length });
  if (pfArt.size > 300) pfArt.clear();
  pfArt.set(erg, art);
  return erg;
}
const paketSd = new Map(), sdFertig = new Map(); let sdUhr = null;
function sdVormerken(paket, sd) { if (paketSd.size > 300) paketSd.clear(); paketSd.set(paket, sd); }
function sdAngenommen(paket, pf) {
  const sd = paketSd.get(paket); if (!sd) return; paketSd.delete(paket);
  const alt = sdFertig.get(sd.mid);
  const neu = alt ? { v: Math.min(alt.v, sd.v), q: alt.q && sd.q ? 1 : 0, gs: alt.gs && sd.gs ? 1 : 0, h2: alt.h2 && sd.h2 ? 1 : 0, hq: alt.hq && sd.hq ? 1 : 0, tr: sd.tr, sa: alt.sa, g: Math.max(alt.g || 0, sd.g || 0), n: (alt.n || 1) + 1, pf: (alt.pf || 0) + (pf ? 1 : 0) }
    : { v: sd.v, q: sd.q, gs: sd.gs, h2: sd.h2, hq: sd.hq, tr: sd.tr, sa: Date.now(), g: sd.g, n: 1, pf: pf ? 1 : 0 };
  if (sdFertig.size > 300) sdFertig.clear();
  sdFertig.set(sd.mid, neu);
  let da = false;
  for (const e of nachrichten) if (e && e.r === "aus" && e.mid === sd.mid) { e.sd = neu; da = true; }
  if (da) { clearTimeout(sdUhr); sdUhr = setTimeout(() => { try { speichern(); } catch (x) {   } }, 500); }
}
function schluesselSauber(p, m) {
  if (!p || typeof p !== "object") return null;
  const r = {};
  for (const a of Object.keys(p).slice(0, 60)) if (m.includes(a) && typeof p[a] === "string" && /^04[0-9a-f]{128}$/.test(p[a])) r[a] = p[a];
  return r;
}
const ecdhMerk = new Map(); let ecdhPaar = null;
async function festesGeheimnis(pub) {
  if (ecdhPaar !== meinPaar) { ecdhMerk.clear(); ecdhPaar = meinPaar; }
  let b = ecdhMerk.get(pub);
  if (!b) { b = await window.kammer.rechnen(meinPaar.privateKey, await pubEinlesen(pub)); ecdhMerk.set(pub, b); }
  return b;
}
const PF_TAG_MS = 86400000, PF_NACH_TAGE = 8, PF_OK_MS = 8 * 86400000, PF_STAPEL = [64, 128, 256];
let pfVersatz = (() => { const v = Number(lies("pf_versatz", 0)); return Number.isFinite(v) && Math.abs(v) < 30 * 86400000 ? v : 0; })(), pfZahl = 0, pfLaeuft = false, pfVersatzT = 0;
const pfPaarMerk = new Map(), pfArt = new Map(); let pfPaarFuer = null, pfAttKey = null;
const pfTe = (t) => new TextEncoder().encode(t);
async function pfPaarKey(adr, pub) {
  if (pfPaarFuer !== meinPaar) { pfPaarMerk.clear(); pfPaarFuer = meinPaar; pfAttKey = null; }
  const m = adr + "|" + pub;
  let k = pfPaarMerk.get(m);
  if (!k) {
    const z = await festesGeheimnis(pub), a = String(meineAdresse), b = String(adr);
    const ikm = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveBits"]);
    const roh = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: pfTe("OFFK3Y PF1"), info: pfTe("paar|" + (a < b ? a + "|" + b : b + "|" + a)) }, ikm, 256);
    k = await crypto.subtle.importKey("raw", roh, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    if (pfPaarMerk.size > 500) pfPaarMerk.clear();
    pfPaarMerk.set(m, k);
  }
  return k;
}
async function pfHmac(key, text) { return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, pfTe(text)))); }
async function pfProbe(adr, pub) { return (await pfHmac(await pfPaarKey(adr, pub), "probe")).slice(0, 16); }
async function pfGeheimnis(adr, pub, von, an, e) { return pfHmac(await pfPaarKey(adr, pub), "PF1|" + von + "|" + an + "|" + e); }
async function pfNummer(s) { return hex(await crypto.subtle.digest("SHA-256", vonHex(s))).slice(0, 32); }
function pfTag() { return Math.floor((Date.now() + (pfVersatz || 0)) / PF_TAG_MS); }
function pfServerZeit(j, t0) {
  if (!j || typeof j.jetzt !== "number") return;
  const t1 = Date.now(); if (t1 - t0 > 20000) return;
  pfVersatz = j.jetzt - (t0 + t1) / 2;
  if (Date.now() - pfVersatzT > 600000) { pfVersatzT = Date.now(); schreib("pf_versatz", Math.round(pfVersatz)); }
}
function pfHoltAb() { return true; }
function pfSchreibt() { return true; }
function pfOkLesen() { const o = lies("pf_ok", {}); return o && typeof o === "object" ? o : {}; }
async function pfOkPruefen(k, pfp) {
  if (!k || !k.pub || !k.adresse || typeof pfp !== "string" || !/^[0-9a-f]{16}$/.test(pfp)) return;
  if (pfp !== await pfProbe(k.adresse, k.pub)) return;
  const o = pfOkLesen(), alt = o[k.adresse];
  if (alt && alt.p === pfp && Date.now() - (alt.t || 0) < 3600000) return;
  o[k.adresse] = { p: pfp, t: Date.now() }; schreib("pf_ok", o);
}
function pfPubVon(adr) {
  const k = kontakte.find((c) => c.adresse === adr && c.pub && !c.getrennt);
  if (k) return k.pub;
  for (const g of gruppen) if (g.pk && g.pk[adr] && g.m.includes(adr)) return g.pk[adr];
  return "";
}
async function pfZiel(adr, code) {
  if (!pfSchreibt() || !meinPaar || typeof code !== "string" || !code.startsWith(PRAEFIX_PAKET) || istKlopf(code) || pfArt.get(code) === "c") return "";
  const ok = pfOkLesen()[adr];
  if (!ok) return "";
  const pub = pfPubVon(adr);
  if (!pub || ok.p !== await pfProbe(adr, pub)) return "";
  return pfNummer(await pfGeheimnis(adr, pub, meineAdresse, adr, pfTag()));
}
function pfPartner() {
  const aus = new Map();
  for (const k of kontakte) if (k.pub && /^[0-9a-f]{32}$/.test(k.adresse) && k.adresse !== meineAdresse) aus.set(k.adresse + "|" + k.pub, { adr: k.adresse, pub: k.pub });
  for (const g of gruppen) if (g.pk) for (const a of g.m) if (g.pk[a] && a !== meineAdresse) aus.set(a + "|" + g.pk[a], { adr: a, pub: g.pk[a] });
  return [...aus.values()];
}
async function pfAttrappe(i, e) {
  if (!pfAttKey) pfAttKey = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", pfTe("OFFK3Y-PF-ATT|" + geheim)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return pfHmac(pfAttKey, "att|" + e + "|" + i);
}
let klOffen = new Set(), klNochmal = false, klPauseEnde = null, letztGesperrt = null;
const klZuletzt = new Map();
async function pfHolenGezielt(ids) {
  if (!meinPaar || !meineAdresse || !geheim || pfLaeuft) return null;
  pfLaeuft = true;
  try {
    const heute = pfTag(), such = new Set(ids), teil = [];
    for (const p of pfPartner()) for (let e = heute - 1; e <= heute + 1; e++) { const g = await pfGeheimnis(p.adr, p.pub, p.adr, meineAdresse, e); if (such.has(await pfNummer(g))) teil.push(g); }
    if (!teil.length) return [];
    const r = crypto.getRandomValues(new Uint8Array(40)), dazu = 4 + r[0] % 7;
    for (let j = 0; j < dazu; j++) teil.push(await pfAttrappe(j, heute));
    for (let j = teil.length - 1; j > 0; j--) { const x = r[1 + j % 39] % (j + 1); [teil[j], teil[x]] = [teil[x], teil[j]]; }
    const post = [];
    for (let runde = 0; runde < 5; runde++) {
      const ab = window.AbortController ? new AbortController() : null, uhr = ab ? setTimeout(() => ab.abort(), 60000) : null, t0 = Date.now();
      let antw = null;
      try {
        const a = await fetch(serverBasis() + "/api/postfach/holen", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: teil, q: 1 }), signal: ab ? ab.signal : undefined });
        antw = a.ok ? await a.json() : null;
      } catch (x) { antw = null; } finally { clearTimeout(uhr); }
      if (!antw || !antw.ok) return post.length ? post : null;
      pfServerZeit(antw, t0);
      const neu = await quittNeu(antw.f || {}, teil);
      post.push(...neu); eingangDazu(neu); await quittSenden();
      if (!antw.mehr) break;
    }
    return post.sort((x, y) => (x.t || 0) - (y.t || 0));
  } finally { pfLaeuft = false; }
}
async function pfHolen() {
  if (!meinPaar || !meineAdresse || !geheim || pfLaeuft) return [];
  pfLaeuft = true;
  try {
    const heute = pfTag(), letzt = Number(lies("pf_letzt", 0)) || 0;
    let von = letzt ? Math.max(heute - PF_NACH_TAGE, Math.min(letzt, heute)) : heute - 1;
    if ((Date.now() + pfVersatz) % PF_TAG_MS < 2 * 3600000) von = Math.min(von, heute - 1);
    const s = [];
    for (const p of pfPartner()) for (let e = von; e <= heute + 1; e++) s.push(await pfGeheimnis(p.adr, p.pub, p.adr, meineAdresse, e));
    pfZahl = s.length;
    if (!s.length) { schreib("pf_letzt", heute); pfGanz = true; return []; }
    const post = []; let mehr = false;
    const zufall = (n) => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] % n; };
    const mischen = (l) => { for (let j = l.length - 1; j > 0; j--) { const r = zufall(j + 1); const x = l[j]; l[j] = l[r]; l[r] = x; } return l; };
    mischen(s);
    const teile = [];
    for (let i = 0; i < s.length;) { const g = 4 + zufall(9); teile.push(s.slice(i, i + g)); i += g; }
    let att = 0;
    for (let ti = 0; ti < teile.length; ti++) {
      if (ti) {
        await new Promise((ok) => { klPauseEnde = ok; setTimeout(ok, 400 + zufall(2600)); });
        klPauseEnde = null;
        if (klOffen.size) { mehr = true; break; }
      }
      if (window.tresor && window.tresor.zu()) return post;
      const teil = teile[ti], dazu = 2 + zufall(7);
      for (let j = 0; j < dazu; j++) teil.push(await pfAttrappe(att++, heute));
      mischen(teil);
      const ab = window.AbortController ? new AbortController() : null, uhr = ab ? setTimeout(() => ab.abort(), 60000) : null, t0 = Date.now();
      let antw = null;
      try {
        const a = await fetch(serverBasis() + "/api/postfach/holen", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: teil, q: 1 }), signal: ab ? ab.signal : undefined });
        antw = a.ok ? await a.json() : null;
      } finally { clearTimeout(uhr); }
      if (!antw || !antw.ok) return post;
      pfServerZeit(antw, t0);
      if (antw.mehr) mehr = true;
      const neu = await quittNeu(antw.f || {}, teil);
      post.push(...neu); eingangDazu(neu);
      await quittSenden();
    }
    if (!mehr) { schreib("pf_letzt", heute); pfGanz = true; } else letzteRegung = Date.now();
    return post.sort((x, y) => (x.t || 0) - (y.t || 0));
  } finally { pfLaeuft = false; }
}
let klWacheSchl = "";
async function klWacheGeben() {
  const app = window.NotizenApp;
  if (!app || typeof app.wacheKlingel !== "function") return;
  const kl = await meineKlingel(), alt = lies("klingel_alt", null);
  const j = JSON.stringify({ g: kl.g, alt: klGueltig(alt) && kl.m - alt.m === 1 && new Date(Date.now() + (pfVersatz || 0)).getUTCDate() <= 10 ? alt.g : "" });
  if (j === klWacheSchl) return;
  try { app.wacheKlingel(j); klWacheSchl = j; } catch (x) {   }
}
const PF_WACHE_TAG = [21, 42, 85];
let pfWacheT = 0, pfWacheSchl = "";
async function pfWacheGeben() {
  const app = window.NotizenApp;
  if (!app || typeof app.wacheFaecher !== "function" || !meinPaar || !meineAdresse || !geheim) return;
  const heute = pfTag(), partner = pfPartner();
  const schl = heute + "|" + partner.map((p) => p.adr + p.pub.slice(-8)).join(",");
  if (schl === pfWacheSchl && Date.now() - pfWacheT < 6 * 3600000) return;
  const tage = {};
  for (let e = heute - 1; e <= heute + PF_NACH_TAGE; e++) {
    const ids = [];
    for (const p of partner) ids.push(await pfNummer(await pfGeheimnis(p.adr, p.pub, p.adr, meineAdresse, e)));
    const n = PF_WACHE_TAG.find((x) => x >= ids.length) || ids.length;
    for (let j = 0; ids.length < n; j++) ids.push(await pfNummer(await pfAttrappe(500 + j, e)));
    tage[e] = ids;
  }
  try { app.wacheFaecher(JSON.stringify({ v: Math.round(pfVersatz), t: tage })); pfWacheSchl = schl; pfWacheT = Date.now(); } catch (x) {   }
}
let klMerk = null, klWarte = null;
function klMonat() { const d = new Date(Date.now() + (pfVersatz || 0)); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }
function klGueltig(x) { return !!(x && typeof x === "object" && /^[0-9a-f]{64}$/.test(x.g || "") && /^[0-9a-f]{32}$/.test(x.k || "") && typeof x.m === "number"); }
function meineKlingel() {
  const m = klMonat();
  if (klMerk && klMerk.m === m) return Promise.resolve(klMerk);
  if (klWarte) return klWarte;
  klWarte = (async () => {
    let kl = lies("klingel", null);
    if (!klGueltig(kl) || kl.m !== m) {
      if (klGueltig(kl)) schreib("klingel_alt", kl);
      const g = hex(crypto.getRandomValues(new Uint8Array(32)));
      kl = { g, k: await pfNummer(g), m };
      schreib("klingel", kl);
    }
    klMerk = kl;
    return kl;
  })().finally(() => { klWarte = null; });
  return klWarte;
}
function klMerken(k, kl, fremd) {
  if (!k || !/^[0-9a-f]{32}$/.test(k.adresse || "") || !/^[0-9a-f]{32}$/.test(kl || "")) return;
  if (!fremd && kontakte.includes(k)) { if (k.kl !== kl) { k.kl = kl; schreib("kontakte", kontakte); } return; }
  const m = lies("kl_fremd", {}), o = m && typeof m === "object" ? m : {};
  if (o[k.adresse] === kl) return;
  o[k.adresse] = kl;
  const schl = Object.keys(o); if (schl.length > 500) delete o[schl[0]];
  schreib("kl_fremd", o);
}
function klingelFuer(adr) {
  const k = kontakte.find((c) => c.adresse === adr && /^[0-9a-f]{32}$/.test(c.kl || ""));
  if (k) return k.kl;
  const m = lies("kl_fremd", {}), v = m && typeof m === "object" ? m[adr] : "";
  return typeof v === "string" && /^[0-9a-f]{32}$/.test(v) ? v : "";
}
async function klingelAnmelden(abo, aus) {
  try {
    const kl = await meineKlingel(), alt = lies("klingel_alt", null), liste = [kl];
    if (klGueltig(alt) && kl.m - alt.m === 1 && new Date(Date.now() + (pfVersatz || 0)).getUTCDate() <= 10) liste.push(alt);
    for (const x of liste) await ruf(aus ? "/api/klingel/aus" : "/api/klingel/an", aus ? { s: x.g } : { s: x.g, abo });
    return true;
  } catch (x) { return false; }
}
async function paketOeffnen(text, extra) {
  const teile = text.slice(PRAEFIX_PAKET.length).split(".");
  let qTag = null;
  if (teile.length === 3 && /^q3[0-9a-f]{20}/.test(teile[0])) { qTag = parseInt(teile[0].slice(18, 22), 16); teile[0] = "p3" + teile[0].slice(2, 18) + teile[0].slice(22); }
  else if (teile.length === 3 && /^q2[0-9a-f]{4}/.test(teile[0])) { qTag = parseInt(teile[0].slice(2, 6), 16); teile[0] = "p2" + teile[0].slice(6); }
  if (qTag !== null && !(await pqBereit())) return null;
  const p3 = teile.length === 3 && /^p3[0-9a-f]{16}/.test(teile[0]);
  const rid = p3 ? teile[0].slice(2, 18) : "";
  if (p3) teile[0] = teile[0].slice(18);
  const p2 = !p3 && teile.length === 3 && teile[0].startsWith("p2");
  if (p2) teile[0] = teile[0].slice(2);
  if (teile.length !== 3 || !/^04[0-9a-f]{128}$/.test(teile[0]) || !/^[0-9a-f]{24}$/.test(teile[1])) return null;
  let ephPub, iv, zu;
  if ((p2 || p3) && !meinOeffentlich) return null;
  try {
    ephPub = await pubEinlesen(teile[0]);
    iv = vonHex(teile[1]);
    zu = vonB64(teile[2]);
  } catch (x) { return null; }
  let a;
  if (p3) {
    const r = (await rotLaden()).find((x) => x.i === rid);
    if (!r) { protokollKurz("Brief an alten Briefkasten-Schlüssel " + rid + " – nicht mehr da"); return null; }
    a = await window.kammer.rechnen(r.privat, ephPub);
  } else a = await window.kammer.rechnen(meinPaar.privateKey, ephPub);
  for (const k of (extra || kontakte)) {
    if (!k.pub) continue;
    try {
      const b = await festesGeheimnis(k.pub);
      let offen = null, gsMit = 0;
      if (qTag !== null) {
        const qk = kontakte.includes(k) ? await window.codecPQ.kandidaten([k], qTag * 24) : [];
        if (qk.length && Array.isArray(k.gs)) {
          const mit = []; for (const e of k.gs) for (const c of qk) mit.push({ k, p: await gsMischen(e.s, c.p), gs: 1 }); qk.unshift(...mit);
        }
        for (const c of qk) {
          gsMit = c.gs ? 1 : 0;
          try { offen = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, p3 ? await schluesselAusRoh3(a, b, vonHex(teile[0]), rid, k.pub, meinOeffentlich, c.p)
            : await schluesselAusRoh2(a, b, vonHex(teile[0]), k.pub, meinOeffentlich, c.p), zu); break; } catch (y) { offen = null; }
        }
        if (!offen) continue;
      } else offen = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, p3 ? await schluesselAusRoh3(a, b, vonHex(teile[0]), rid, k.pub, meinOeffentlich)
        : p2 ? await schluesselAusRoh2(a, b, vonHex(teile[0]), k.pub, meinOeffentlich) : await schluesselAusRoh(a, b), zu);
      let d = JSON.parse(new TextDecoder().decode(offen));
      if (d.v !== k.adresse) continue;
      const hbA = d.hb, hfA = d.hf, htA = d.ht;
      if (!extra) {
        let hb = d.hb;
        if (hb && typeof d.hf === "string") { const mein = await huelleFp(k.adresse, Number(d.ht) || heuteTag()); if (!mein || mein !== d.hf) hb = 0; }
        huelleOkMerken(k.adresse, hb);
        if (kontakte.includes(k)) { if (d.h4 === 1 && !k.h4) { k.h4 = 1; schreib("kontakte", kontakte); } pq2Melden(k, typeof d.hq === "string" ? d.hq : ""); }
      }
      const mitHq = d.hp === 1, mitH2 = typeof d.h2 === "string";
      if (typeof d.h2 === "string") {
        let innen = null;
        try {
          const b = vonB64(d.h2), hr = await huelleRoh(k.adresse, Number(d.t) || 0), hks = [];
          if (hr && mitHq) { if (await pq2Bereit()) for (const c of await pq2.kandidaten([pq2Von(k)], Number(d.t) * 24)) hks.push(await huelleMischen(hr, c.p)); }
          else if (hr) hks.push(await huelleKey(k.adresse, Number(d.t) || 0));
          for (const hk of hks) { try { innen = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, hk, b.slice(12)))); break; } catch (y) {   } }
        } catch (y) { innen = null; }
        if (!innen || innen.v !== k.adresse) {
          huelleZustandSenden(k);
          return { k, art: "text", inhalt: "🔒 Diese Nachricht konnte nicht geöffnet werden: „" + k.name + "“ hat noch mit einem alten Zusatzschlüssel verschlüsselt, z. B. nach einem Gerätewechsel. Bitte „" + k.name + "“, die Nachricht einfach nochmal zu senden – dann kommt sie lesbar an.",
            kennung: "h2-" + d.h2.slice(0, 20), zeit: 0 };
        }
        d = innen;
        if (!extra && typeof d.pq2 === "string" && d.pq2.length < 12000 && kontakte.includes(k) && await pq2Bereit()) {
          try { if (await pq2.verarbeiten(pq2Von(k), vonB64(d.pq2))) schreib("kontakte", kontakte); } catch (y) {   }
        }
      }
      if (typeof d.pfp === "string") { try { await pfOkPruefen(k, d.pfp); } catch (y) {   } }
      if (typeof d.kl === "string") klMerken(k, d.kl, !!extra);
      if (!extra && typeof d.pq === "string" && d.pq.length < 12000 && kontakte.includes(k) && await pqBereit()) {
        try { if (await window.codecPQ.verarbeiten(k, vonB64(d.pq))) schreib("kontakte", kontakte); } catch (y) {   }
      }
      if (!extra && d.sb && await briefVomKontakt(k, d.sb) && hbA && typeof hfA === "string"
          && await huelleFp(k.adresse, Number(htA) || heuteTag()) === hfA) huelleOkMerken(k.adresse, hbA);
      if (!extra && kontakte.includes(k) && (d.gs || k.gs)) { try { await gsVerarbeiten(k, d.gs, d.z); } catch (y) {   } }
      if (d.k2 === 1 && !extra && !k.k2) { k.k2 = true; schreib("kontakte", kontakte); }
      if (d.r && !extra) rotMerken(k, d.r);
      if (d.pf === 1 && !extra && k.pbv !== undefined) { delete k.pbv; delete k.pbn; schreib("kontakte", kontakte); }
      if ((d.tr === 1 || d.tr === 0) && !extra && k.tor !== (d.tr === 1)) { k.tor = d.tr === 1; schreib("kontakte", kontakte); torNeuZeigen(); }
      if ((d.tr === 1 || d.tr === 0) && !extra && !!k.app !== (d.ap === 1)) { if (d.ap === 1) k.app = true; else delete k.app; schreib("kontakte", kontakte); }
      if ((d.tr === 1 || d.tr === 0) && !extra) standGekommen(k);
      if (d.a === "h" && !extra && d.x && d.x.sf === 1) standAntworten(k);
      if ((d.tr === 1 || d.tr === 0) && extra && k.fremd) torFremdMerken(k.adresse, d.tr === 1, d.og === 1 ? "g" : await briefFremdOk(k.adresse, d.sb) ? "b" : "");
      if (d.dw && !extra) wegNachholen(k, d.dw);
      if (d.a === "u") return { k, art: "huelle", kennung: "", zeit: 0 };
      if (d.a === "h") return { k, art: "huelle", kennung: typeof d.n === "string" ? d.n : "", zeit: Number(d.z) || 0 };
      if (d.a === "i") return { k, art: "codecinfo", kennung: typeof d.n === "string" ? d.n : "", zeit: Number(d.z) || 0 };
      if (k.einseitig && !extra && d.a !== "c" && !d.g) { delete k.einseitig; schreib("kontakte", kontakte); }
      if (d.og === 1 && !extra && (!k.offline || k.ohneG)) { k.offline = true; delete k.ohneG; schreib("kontakte", kontakte); torNeuZeigen(); }
      else if (d.og !== 1 && !extra && !k.ohneG && (k.offline || (lies("geraet_codes", {})[k.adresse] || {}).c)) geraetVomKontaktWeg(k);
      const kennung = typeof d.n === "string" ? d.n : "", zeit = Number(d.z) || 0;
      const sd = { v: p3 ? 3 : p2 ? 2 : 1, q: qTag !== null ? 1 : 0, gs: gsMit, h2: mitH2 ? 1 : 0, hq: mitH2 && mitHq ? 1 : 0, tr: d.tr === 1 ? 1 : d.tr === 0 ? 0 : undefined };
      const g = d.g && typeof d.g.i === "string" && /^[0-9a-f]{16}$/.test(d.g.i) && Array.isArray(d.g.m)
        ? { id: d.g.i, name: nameSauber(d.g.n).slice(0, 48) || "Gruppe", m: d.g.m.filter((a) => typeof a === "string" && /^[0-9a-f]{32}$/.test(a)).slice(0, 50),
            gr: typeof d.g.gr === "string" && /^[0-9a-f]{32}$/.test(d.g.gr) ? d.g.gr : "" } : null;
      if (g) g.p = schluesselSauber(d.g.p, g.m);
      const mid = typeof d.i === "string" && /^[0-9a-f]{16}$/.test(d.i) ? d.i : "";
      if (d.a === "s") return { k, art: "sprache", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, g, mid, sd };
      if (d.a === "b") return { k, art: "bild", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, g, mid, sd };
      if (d.a === "vn") return { k, art: "video", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, g, mid, sd };
      if (d.a === "pv") return { k, art: "oeffvideo", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, mid };
      if (d.a === "p") return { k, art: "oeffbild", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, mid };
      if (d.a === "o") return { k, art: "oeffentlich", inhalt: String(d.x || ""), kennung, zeit, mid };
      if (d.a === "q") return { k, art: "offcode", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit };
      if (d.a === "f") return { k, art: "vorstellen", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit };
      if (d.a === "c") return { k, art: "codeanfrage", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit, st: standVonPaket(d), sb: d.sb && typeof d.sb === "object" ? d.sb : null };
      if (d.a === "x") return { k, art: "gruppeRaus", kennung, zeit, g };
      if (d.a === "n") return { k, art: "gruppeNeu", kennung, zeit, g };
      if (d.a === "gi") return { k, art: "gruppeInfo", kennung, zeit, g };
      if (d.a === "gv") return { k, art: "gruppeVerlauf", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, g };
      if (d.a === "y") return { k, art: "profilbild", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit };
      if (d.a === "w") return { k, art: "gruppenbild", inhalt: d.x && typeof d.x === "object" ? d.x : null, kennung, zeit, g };
      if (d.a === "k") return { k, art: "knobeln", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit };
      if (d.a === "r" || d.a === "z") return { k, art: d.a === "r" ? "reaktion" : "zaehler", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit, g };
      if (d.a === "d") return { k, art: "loeschen", inhalt: d.x && typeof d.x === "object" ? d.x : {}, kennung, zeit, g };
      if (d.x !== null && typeof d.x === "object") return { k, art: "unbekannt", kennung, zeit };
      return { k, art: d.a === "g" ? "geheim" : "text", verdeckt: d.a === "v", inhalt: String(d.x || ""), kennung, zeit, g: d.a === "g" ? null : g, mid, sd };
    } catch (x) {   }
  }
  if (qTag !== null && !extra) protokollKurz("Brief mit Quanten-Schutz – kein passender Kontakt-Schlüssel");
  return null;
}

function serverBasis() {
  const codeHaus = ["offk3y.github.io"];
  return codeHaus.includes(location.hostname) ? "https://offk3y.de" : location.origin;
}
let torFehlSeit = 0;
function torSelbstheilung() {
  if (!window.NotizenApp || typeof window.NotizenApp.torNeu !== "function" || document.hidden) return;
  if (!torFehlSeit || !window.torNeuDarf(Date.now() - torFehlSeit)) return;
  torFehlSeit = 0; window.torNeuMerken();
  try { if (window.NotizenApp.torNeu()) melde("Tor hängt – Notizen startet neu …"); } catch (x) {   }
}
const UHR_GRENZE_MS = 5 * 60000;
let uhrGewarnt = false;
function uhrPruefen(j, t0) {
  if (uhrGewarnt || !j || typeof j.jetzt !== "number") return;
  const t1 = Date.now();
  if (t1 - t0 > 20000) return;
  const vor = (t0 + t1) / 2 - j.jetzt;
  if (Math.abs(vor) < UHR_GRENZE_MS) return;
  uhrGewarnt = true;
  const min = Math.round(Math.abs(vor) / 60000), std = Math.round(min / 60);
  const wie = (std >= 48 ? Math.round(std / 24) + " Tage" : min >= 120 ? std + " Stunden" : min + " Minuten") + (vor > 0 ? " vor" : " nach");
  hinweisFenster("Handy-Uhr geht falsch", istOfflineKurier()
    ? "Die Uhr dieses Handys geht " + wie + ". Handy und OFFK3Y-Gerät brauchen die gleiche Uhrzeit – sonst kommen Nachrichten am Gerät nicht an. Bitte in den Handy-Einstellungen „Datum & Uhrzeit“ auf automatisch stellen."
    : "Die Uhr dieses Handys geht " + wie + ". Bitte in den Handy-Einstellungen „Datum & Uhrzeit“ auf automatisch stellen – sonst stimmen die Zeiten deiner Nachrichten nicht.");
}
function ntVorne() {
  try {
    if (document.documentElement.classList.contains("nt-an")) return true;
    const a = window.NotizenApp; return !!(a && typeof a.tuerOffen === "function" && !a.tuerOffen());
  } catch (x) { return false; }
}
const ANONYM = new Set(["/api/senden", "/api/medien/ablegen", "/api/medien/holen"]);
const leitung = (weg) => ANONYM.has(weg) ? "omit" : "include";
async function ruf(weg, daten, melden) {
  let letzter = "";
  if (weg === "/api/senden" && daten && !daten.n) daten = Object.assign({}, daten, { n: hex(crypto.getRandomValues(new Uint8Array(8))) });
  let zielAdr = weg === "/api/senden" && daten && typeof daten.an === "string" ? daten.an : "";
  if (weg === "/api/senden" && daten && typeof daten.an === "string" && typeof daten.code === "string" && !daten.k) {
    let f = ""; try { f = await pfZiel(daten.an, daten.code); } catch (x) { f = ""; }
    if (f) daten = Object.assign({}, daten, { an: f, k: klingelFuer(daten.an) || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("") });
  } else if (daten && /^[0-9a-f]{32}$/.test(daten.k || "")) zielAdr = daten.k;
  for (let versuch = 0; versuch < 8; versuch++) {
    if (versuch === 1 && melden) melden("Server wacht auf, einen Moment …");
    const ab = window.AbortController ? new AbortController() : null;
    const uhr = ab ? setTimeout(() => ab.abort(), weg === "/api/medien/ablegen" || weg === "/api/medien/holen" ? 120000 : 90000) : null;
    const t0 = Date.now();
    try {
      const antwort = await fetch(serverBasis() + weg, {
        method: "POST", credentials: leitung(weg), headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten), signal: ab ? ab.signal : undefined
      });
      torFehlSeit = 0;
      if (antwort.ok) {
        const j = await antwort.json();
        uhrPruefen(j, t0);
        pfServerZeit(j, t0);
        if (weg === "/api/senden" && j && j.ok && daten && typeof daten.code === "string") sdAngenommen(daten.code, !!daten.k);
        if (weg === "/api/senden" && j && !j.ok && /gesperrt/.test(j.fehler || "") && /^[0-9a-f]{32}$/.test(zielAdr)) { try { umzugZuletzt = 0; setTimeout(() => { try { umzuegePruefen(); } catch (x) {   } }, 300); } catch (x) {   } }
        return j;
      }
      if (antwort.status !== 404 && antwort.status < 500) throw new Error("Server meldet Fehler " + antwort.status);
      letzter = "Server antwortet nicht (" + antwort.status + ")";
    } catch (x) {
      if (x && /Fehler \d/.test(x.message || "")) throw x;
      letzter = "Keine Verbindung zum Server";
      if (!torFehlSeit) torFehlSeit = Date.now(); else torSelbstheilung();
    } finally { clearTimeout(uhr); }
    await new Promise((w) => setTimeout(w, 4000));
  }
  throw new Error(letzter + " – bitte gleich nochmal versuchen");
}

function melde(text) { if (text) infoZeigen(text); }
function zeige(welche) {
  for (const id of ["#s-haupt", "#s-menue"]) $(id).classList.toggle("weg", id !== welche);
  window.scrollTo(0, 0);
}
const BEREICHE = { chats: "#t-chats", chat: "#t-chat", kon: "#t-kon", oeff: "#t-oeff" };
let bereich = "chats";
const oeffNeuSicht = new Set();
window.oeffNeuSicht = oeffNeuSicht;
function oeffIstNeu(e) { return !!(e && (e.neu || oeffNeuSicht.has(e.id))); }
window.oeffIstNeu = oeffIstNeu;
function oeffAktiv(e, art, n) {
  if (!e) return;
  e.akt = Date.now(); e.nw = e.nw || {};
  e.nw[art] = (e.nw[art] || 0) + (n || 1);
  e.neu = true;
}
function oeffEtikett(e) {
  if (!oeffIstNeu(e)) return "";
  const n = e.nw || {}, t = [];
  if (n.b || (!n.rx && !n.km)) t.push("Beitrag");
  if (n.rx) t.push((n.em || "❤") + " " + n.rx);
  if (n.km) t.push(n.km === 1 ? "Kommentar" : n.km + " Kommentare");
  return "NEU · " + t.join(" · ");
}
function oeffGesehen(e) {
  if (!e) return;
  oeffNeuSicht.delete(e.id);
  if (e.nw || e.neu) { delete e.nw; e.neu = false; schreib("oeffentlich", oeffentlich); zahlZeigen(); }
}
window.oeffEtikett = oeffEtikett; window.oeffGesehen = oeffGesehen;
function zeigeBereich(name) {
  { const a = document.activeElement; if (a && a !== document.body && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.blur) a.blur(); }
  if (name !== "oeff" && oeffNeuSicht.size) {
    let anders = false;
    for (const e of oeffentlich) if (oeffNeuSicht.has(e.id) && e.nw) { delete e.nw; anders = true; }
    if (anders) schreib("oeffentlich", oeffentlich);
    oeffNeuSicht.clear();
  }
  if (name !== "chats" && chatAuswahl) { chatAuswahl = null; chatAuswahlZeigen(); }
  if (name !== "kon" && konAuswahl) { konAuswahl = null; $("#kontaktliste").classList.remove("auswahl-an"); $("#kon-auswahl-leiste").classList.add("weg"); }
  if (name !== "scan") nurKontakt = false;
  if (name !== "scan") scanHerkunft = null;
  bereich = name;
  for (const id of Object.values(BEREICHE)) $(id).classList.add("weg");
  const scannt = name === "scan";
  $("#kamera-box").classList.toggle("weg", !scannt);
  if (!scannt) $(BEREICHE[name] || "#t-chats").classList.remove("weg");
  const dock = { chats: "#d-chats", chat: "#d-chats", kon: "#d-kon", scan: "#d-chats", oeff: "#d-oeff" }[name];
  for (const id of ["#d-chats", "#d-oeff", "#d-kon"]) $(id).classList.toggle("an", id === dock);
  zeige("#s-haupt");
  $("#s-haupt").classList.toggle("im-chat", name === "chat");
  document.body.classList.toggle("chat-fest", CHAT_FEST && name === "chat");
  if (CHAT_FEST && name === "chat") { blasenUnten = true; chatLage(); } else chatLage();
  $("#scan-extra").classList.toggle("weg", !(scannt && nurKontakt));
  if (scannt) kameraStart(); else kameraStop();
  { const mit = name === "chat" && istOfflineKurier(); $("#t-chat").classList.toggle("mit-scan", mit);
    const cs = document.getElementById("b-chat-scan"); if (cs) { cs.classList.toggle("weg", !mit); if (mit && cs.ausrichten) requestAnimationFrame(cs.ausrichten); } }
  window.scrollTo(0, 0);
}
$("#d-chats").onclick = () => { chatListeZeigen(); zeigeBereich("chats"); };
$("#d-kon").onclick = () => {
  konBoxenZu(); kontakteZeigen(); zeigeBereich("kon");
};
var scanHerkunft = null;
$("#b-kamera-stop").onclick = () => {
  const her = scanHerkunft; scanHerkunft = null;
  if (her === "menue") { menueOeffnen(); const f = $("#m-aufladen-form"); if (f) f.classList.remove("weg"); return; }
  if (her === "btc" && window.btcBereich) { window.btcBereich.scanZurueck(); return; }
  if (her === "pgp" && window.pgpBereich) { window.pgpBereich.scanZurueck(); return; }
  if (her === "chats") { chatListeZeigen(); zeigeBereich("chats"); return; }
  if (her === "oeff") { oeffListeZeigen(); zeigeBereich("oeff"); return; }
  if (her && her.chat) { chatOeffnen(her.chat); return; }
  if (nurKontakt) { konBoxenZu(); kontakteZeigen(); zeigeBereich("kon"); return; }
  chatListeZeigen(); zeigeBereich("chats");
};
$("#b-kamera-logo").onclick = () => $("#b-kamera-stop").onclick();
function scanUntenMessen() {
  const p = $("#scan-unten");
  if (p && p.offsetHeight) $("#kamera-box").style.setProperty("--unten", p.offsetHeight + "px");
}
if (window.ResizeObserver) new ResizeObserver(scanUntenMessen).observe($("#scan-unten"));
window.addEventListener("resize", scanUntenMessen);

let strom = null, scanAktiv = false, letzterCode = { text: "", zeit: 0 }, zweckZeit = null, sendeLaeuft = false;
let zuletztGesendet = { text: "", zeit: 0 };
let letzterGanz = { text: "", zeit: 0 };
const SCAN_HINWEIS = "Code einfach vorhalten";
let nurKontakt = false;
const scanHinweisJetzt = () => (nurKontakt ? "Kontakt-Code vorhalten" : SCAN_HINWEIS);
function scanText(text, art) {
  const h = $("#kamera-zweck");
  h.textContent = text;
  h.className = "hinweis" + (art ? " " + art : "");
  clearTimeout(zweckZeit);
  if (art) zweckZeit = setTimeout(() => { if (scanAktiv) scanText(scanHinweisJetzt()); }, 3500);
}
let schwerUhr = null;
function schwerStart() {
  clearTimeout(schwerUhr);
  schwerUhr = setTimeout(() => {
    if (!scanAktiv) return;
    clearTimeout(zweckZeit);
    const h = $("#kamera-zweck"); h.className = "hinweis schwer"; h.textContent = "Code schwer scannbar – bitte Tag-/Nacht-Modus testen";
  }, 5000);
}
async function hauptRueckKamera() {
  try {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return "";
    const alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.label);
    const fm = (d) => { try { return (d.getCapabilities && d.getCapabilities().facingMode) || []; } catch (x) { return []; } };
    const hinten = alle.filter((d) => fm(d).includes("environment") || (!fm(d).includes("user") && /back|rück|rueck|hinten|environment|rear/i.test(d.label)));
    if (hinten.length < 2) return "";
    const null0 = hinten.find((d) => /camera2 0\b/.test(d.label));
    if (null0) { schreib("hauptkamera2", null0.deviceId); return null0.deviceId; }
    const merk = lies("hauptkamera2", "");
    if (merk && hinten.some((d) => d.deviceId === merk)) return merk;
    const pix = (c) => ((c && c.width && c.width.max) || 0) * ((c && c.height && c.height.max) || 0);
    const px = {};
    for (const d of hinten) { try { px[d.deviceId] = pix(d.getCapabilities ? d.getCapabilities() : null); } catch (x) { px[d.deviceId] = 0; } }
    if (new Set(hinten.map((d) => px[d.deviceId])).size < 2) {
      for (const d of hinten) {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: d.deviceId } }, audio: false });
          const t = s.getVideoTracks()[0]; px[d.deviceId] = pix(t && t.getCapabilities ? t.getCapabilities() : null);
          s.getTracks().forEach((x) => x.stop());
        } catch (x) {   }
      }
    }
    const nr = (d) => { const m = d.label.match(/camera2 (\d+)/) || d.label.match(/(\d+)/); return m ? +m[1] : 99; };
    hinten.sort((x, y) => (px[y.deviceId] - px[x.deviceId]) || (nr(x) - nr(y)));
    schreib("hauptkamera2", hinten[0].deviceId);
    return hinten[0].deviceId;
  } catch (x) { return ""; }
}
async function rueckKameraStrom(groesse) {
  const id = await hauptRueckKamera();
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ video: Object.assign(id ? { deviceId: { exact: id } } : { facingMode: { ideal: "environment" } }, groesse), audio: false }); }
  catch (x) {
    if (!id || (x && x.name === "NotAllowedError")) throw x;
    schreib("hauptkamera2", "");
    s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { ideal: "environment" } }, groesse), audio: false });
  }
  if (!id) {
    const id2 = await hauptRueckKamera(), t = s.getVideoTracks()[0], jetzt = t && t.getSettings ? t.getSettings().deviceId : "";
    if (id2 && id2 !== jetzt) {
      s.getTracks().forEach((x) => x.stop());
      try { s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ deviceId: { exact: id2 } }, groesse), audio: false }); }
      catch (x) { s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { ideal: "environment" } }, groesse), audio: false }); }
    }
  }
  return s;
}
async function kameraStart() {
  jsqrLaden();
  scanText(scanHinweisJetzt());
  schwerStart();
  setTimeout(scanUntenMessen, 0);
  if (strom) { scanAktiv = true; return; }
  try {
    strom = await rueckKameraStrom({ width: { ideal: 1920 }, height: { ideal: 1080 } });
  } catch (x) {
    const n = x && x.name;
    scanText(n === "NotReadableError" || n === "AbortError" ? "Kamera ist gerade belegt – andere Kamera-App schließen und nochmal tippen"
      : n === "NotFoundError" || n === "OverconstrainedError" ? "Keine passende Kamera gefunden"
      : "Kamera nicht erlaubt – in den Einstellungen freigeben", "fehler");
    return;
  }
  const v = $("#video");
  v.srcObject = strom;
  try { await v.play(); } catch (x) {   }
  await kameraErkunden();
  lichtModus = "tag";
  await nachtProgramm();
  scanAktiv = true;
  zxingLaden();
  scanSchritt();
}
let kameraKann = null, kameraBild = null, zoomKann = null, zoomJetzt = 1;
let fokusBereich = null, fokusTakt = null, fokusWert = null;
let belichtungSpur = null, belichtungFeld = null, belichtungBereich = null, belichtungWert = null, belichtungKann = null, belichtungModus = null;
let hellMessung = 0, hellRunde = 0;
async function belichtungVorbereiten(spur, kann) {
  belichtungSpur = spur; belichtungFeld = null; belichtungBereich = null;
  const moden = kann.exposureMode || [];
  const zeit = kann.exposureTime, empf = kann.iso, komp = kann.exposureCompensation;
  if (moden.indexOf("manual") >= 0 && zeit && zeit.max > zeit.min) { belichtungFeld = "exposureTime"; belichtungBereich = zeit; belichtungModus = "manual"; }
  else if (moden.indexOf("manual") >= 0 && empf && empf.max > empf.min) { belichtungFeld = "iso"; belichtungBereich = empf; belichtungModus = "manual"; }
  else if (komp && komp.max > komp.min) { belichtungFeld = "exposureCompensation"; belichtungBereich = komp; belichtungModus = moden.indexOf("continuous") >= 0 ? "continuous" : null; }
  if (!belichtungFeld) { belichtungKann = moden.length ? moden.join(", ") + " – kein Stellrad" : "nicht einstellbar"; return; }
  belichtungKann = belichtungFeld + " " + belichtungBereich.min + "–" + belichtungBereich.max;
  const jetzt = spur.getSettings ? spur.getSettings() : {};
  belichtungWert = typeof jetzt[belichtungFeld] === "number" ? jetzt[belichtungFeld] : (belichtungBereich.min + belichtungBereich.max) / 2;
  if (belichtungModus) { try { await spur.applyConstraints({ advanced: [{ exposureMode: belichtungModus }] }); } catch (x) {   } }
  if (belichtungFeld !== "exposureCompensation") {
    const start = belichtungBereich.min + (belichtungBereich.max - belichtungBereich.min) * BEL_START;
    belichtungWert = start;
    const wunsch = { exposureMode: belichtungModus || "manual" };
    wunsch[belichtungFeld] = start;
    try { await spur.applyConstraints({ advanced: [wunsch] }); } catch (x) {   }
  }
}
const BEL_DUNKLER = 0.08;
const BEL_HELLER = 0.01;
const BEL_START = 0.03;
async function belichtungRegeln(anteilHell) {
  if (!belichtungSpur || !belichtungFeld) return;
  let neu;
  if (belichtungFeld === "exposureCompensation") {
    const schritt = Math.max(belichtungBereich.step || 0, (belichtungBereich.max - belichtungBereich.min) / 8);
    if (anteilHell > BEL_DUNKLER) neu = belichtungWert - schritt;
    else if (anteilHell < BEL_HELLER) neu = belichtungWert + schritt;
    else return;
  } else {
    if (anteilHell > 0.35) neu = belichtungWert * 0.4;
    else if (anteilHell > 0.18) neu = belichtungWert * 0.65;
    else if (anteilHell > BEL_DUNKLER) neu = belichtungWert * 0.85;
    else if (anteilHell < BEL_HELLER) neu = belichtungWert * 1.5;
    else return;
  }
  neu = Math.min(belichtungBereich.max, Math.max(belichtungBereich.min, neu));
  if (Math.abs(neu - belichtungWert) < (belichtungBereich.step || 0.0001)) return;
  belichtungWert = neu;
  const wunsch = { exposureMode: "manual" };
  wunsch[belichtungFeld] = neu;
  try { await belichtungSpur.applyConstraints({ advanced: [wunsch] }); } catch (x) {   }
}
function hellAnteilMitte(bild) {
  const d = bild.data, w = bild.width, h = bild.height;
  const x0 = Math.floor(w * 0.25), x1 = Math.floor(w * 0.75), y0 = Math.floor(h * 0.25), y1 = Math.floor(h * 0.75);
  let n = 0, hell = 0;
  for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { n++; const v = d[(y * w + x) * 4]; if (qrTag ? v > 248 : v < 7) hell++; }
  return n ? hell / n : 0;
}
let fokusGut = lies("fokus", null);
function fokusStoppen() { clearInterval(fokusTakt); fokusTakt = null; }
async function fokusSetzen(spur, wert) {
  try { await spur.applyConstraints({ advanced: [{ focusMode: "manual", focusDistance: wert }] }); fokusWert = wert; }
  catch (x) {   }
}
function fokusSuchen(spur) {
  fokusStoppen();
  if (!fokusBereich) return;
  const stufen = 9;
  const weite = (fokusBereich.max - fokusBereich.min) / stufen;
  let i = 0;
  if (fokusGut !== null) fokusSetzen(spur, fokusGut);
  fokusTakt = setInterval(() => {
    if (!scanAktiv || !strom) return;
    const wert = fokusBereich.min + weite * (i++ % (stufen + 1));
    fokusSetzen(spur, wert);
  }, 650);
}
function zoomZeigen() {
  $("#zoom-wert").textContent = (Math.round(zoomJetzt * 10) / 10).toFixed(1).replace(".", ",") + "×";
}
async function zoomSetzen(schritt) {
  const spur = strom && strom.getVideoTracks ? strom.getVideoTracks()[0] : null;
  if (!spur || !zoomKann) return;
  const weite = (zoomKann.max - zoomKann.min) / 8 || 0.25;
  zoomJetzt = Math.min(zoomKann.max, Math.max(zoomKann.min, zoomJetzt + schritt * weite));
  try { await spur.applyConstraints({ advanced: [{ zoom: zoomJetzt }] }); } catch (x) {   }
  zoomZeigen();
}
$("#b-zoom-ran").onclick = () => zoomSetzen(1);
$("#b-zoom-weg").onclick = () => zoomSetzen(-1);
let lichtModus = "aus", kannCache = null;
async function kameraErkunden() {
  kannCache = null;
  try {
    const spur = strom && strom.getVideoTracks ? strom.getVideoTracks()[0] : null;
    if (!spur || !spur.getCapabilities) { kameraKann = "meldet nichts"; return; }
    const kann = spur.getCapabilities() || {};
    kannCache = kann;
    zoomKann = kann.zoom && kann.zoom.max > kann.zoom.min ? kann.zoom : null;
    const jetzt = spur.getSettings ? spur.getSettings() : {};
    kameraBild = (jetzt.width || "?") + " × " + (jetzt.height || "?");
    if (zoomKann) { zoomJetzt = jetzt.zoom || zoomKann.min || 1; zoomZeigen(); }
    $("#zoom-leiste").classList.toggle("weg", !zoomKann);
    fokusBereich = kann.focusDistance && kann.focusDistance.max > kann.focusDistance.min ? kann.focusDistance : null;
    const moden = kann.focusMode || [];
    kameraKann = moden.length ? moden.join(", ") : "nicht einstellbar";
  } catch (x) { kameraKann = "abgelehnt"; }
}
async function nachtProgramm() {
  if (lichtModus === "nacht") return;
  lichtModus = "nacht";
  await dauerScharf();
}
async function dauerScharf() {
  try {
    const spur = strom && strom.getVideoTracks ? strom.getVideoTracks()[0] : null;
    if (!spur || !spur.getCapabilities) { kameraKann = "meldet nichts"; return; }
    const kann = kannCache || spur.getCapabilities() || {};
    const moden = kann.focusMode || [];
    fokusBereich = kann.focusDistance && kann.focusDistance.max > kann.focusDistance.min ? kann.focusDistance : null;
    await belichtungVorbereiten(spur, kann);
    if (moden.indexOf("continuous") >= 0) {
      kameraKann = "automatisch";
      await spur.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
    } else if (moden.indexOf("manual") >= 0 && fokusBereich) {
      kameraKann = "von Hand · App sucht selbst (" + fokusBereich.min + "–" + fokusBereich.max + ")";
      fokusSuchen(spur);
    } else {
      kameraKann = moden.length ? moden.join(", ") + " – nicht nutzbar" : "nicht einstellbar";
    }
    zoomKann = kann.zoom && kann.zoom.max > kann.zoom.min ? kann.zoom : null;
    const jetzt = spur.getSettings ? spur.getSettings() : {};
    kameraBild = (jetzt.width || "?") + " × " + (jetzt.height || "?");
    if (zoomKann) {
      const wunsch = Math.min(zoomKann.max, Math.max(zoomKann.min, ZOOM_START));
      zoomJetzt = wunsch;
      try { await spur.applyConstraints({ advanced: [{ zoom: wunsch }] }); } catch (x) { zoomJetzt = jetzt.zoom || zoomKann.min || 1; }
      zoomZeigen();
    }
    $("#zoom-leiste").classList.toggle("weg", !zoomKann);
  } catch (x) { kameraKann = "Scharfstellen abgelehnt"; }
}
$("#video").onclick = async () => {
  if (!strom) return;
  try {
    const spur = strom.getVideoTracks()[0];
    const moden = (spur.getCapabilities && spur.getCapabilities().focusMode) || [];
    if (moden.indexOf("single-shot") >= 0) {
      await spur.applyConstraints({ advanced: [{ focusMode: "single-shot" }] });
      scanText("Stelle scharf …");
    } else if (fokusBereich) {
      fokusGut = null;
      fokusSuchen(spur);
      scanText("Suche die Schärfe …");
    } else if (moden.indexOf("continuous") >= 0) {
      await spur.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
      scanText("Stelle scharf …");
    } else {
      scanText("Dieses Handy lässt das Scharfstellen nicht einstellen – Abstand ändern", "fehler");
    }
  } catch (x) {   }
};

function kameraStop() {
  teilSammlung = null; teilFertig = {};
  clearTimeout(schwerUhr);
  scanAktiv = false;
  fokusStoppen();
  lichtModus = "aus";
  $("#zoom-leiste").classList.add("weg");
  if (strom) { strom.getTracks().forEach((t) => t.stop()); strom = null; }
  const v = $("#video");
  try { v.pause(); } catch (x) {   }
  v.srcObject = null;
}
let jsqrVersprechen = null;
function jsqrLaden() {
  if (typeof jsQR === "function") return Promise.resolve();
  if (!jsqrVersprechen) jsqrVersprechen = new Promise((ok) => {
    const s = document.createElement("script"); s.src = "lib/jsQR.js"; s.onload = ok;
    s.onerror = () => { jsqrVersprechen = null; ok(); }; document.head.appendChild(s);
  });
  return jsqrVersprechen;
}
window.jsqrLaden = jsqrLaden;
let btcVersprechen = null;
function bitcoinLaden() {
  if (window.btcBereich) return Promise.resolve(window.btcBereich);
  if (!btcVersprechen) btcVersprechen = new Promise((ok, nein) => {
    const s = document.createElement("script"); s.src = "bitcoin.js";
    s.onload = () => (window.btcBereich ? ok(window.btcBereich) : nein(new Error("bitcoin.js")));
    s.onerror = () => { btcVersprechen = null; nein(new Error("bitcoin.js")); }; document.head.appendChild(s);
  });
  return btcVersprechen;
}
let pgpVersprechen = null;
function pgpLaden() {
  if (window.pgpBereich) return Promise.resolve(window.pgpBereich);
  if (!pgpVersprechen) pgpVersprechen = new Promise((ok, nein) => {
    const s = document.createElement("script"); s.src = "pgp.js";
    s.onload = () => (window.pgpBereich ? ok(window.pgpBereich) : nein(new Error("pgp.js")));
    s.onerror = () => { pgpVersprechen = null; nein(new Error("pgp.js")); }; document.head.appendChild(s);
  });
  return pgpVersprechen;
}
function btcSichtbar() {
  const b = document.getElementById("m-btc-knopf"); if (!b) return;
  let an = false; try { an = istOfflineKurier(); } catch (x) { an = false; }
  const karte = b.closest(".karte"), titel = karte && karte.previousElementSibling;
  for (const x of [karte, titel]) if (x) x.classList.toggle("weg", !an);
  const pk = document.getElementById("m-pgp-knopf"), pkarte = pk && pk.closest(".karte"), ptitel = pkarte && pkarte.previousElementSibling;
  for (const x of [pkarte, ptitel]) if (x) x.classList.toggle("weg", !an);
}
setTimeout(btcSichtbar, 0);
{ const m = document.getElementById("s-menue"); if (m && window.MutationObserver) new MutationObserver(btcSichtbar).observe(m, { attributes: true, attributeFilter: ["class"] }); }
{ const b = document.getElementById("m-btc-knopf");
  if (b) b.onclick = () => bitcoinLaden().then((x) => x.oeffnen()).catch(() => infoZeigen("Bitcoin ließ sich nicht laden – bitte Verbindung prüfen.")); }
{ const b = document.getElementById("m-pgp-knopf");
  if (b) b.onclick = () => pgpLaden().then((x) => x.oeffnen()).catch(() => infoZeigen("PGP ließ sich nicht laden – bitte Verbindung prüfen.")); }
let zxingZustand = "aus", zxingVersprechen = null;
function zxingLaden() {
  if (zxingVersprechen) return zxingVersprechen;
  zxingZustand = "laedt";
  const skript = (src) => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src)); document.head.appendChild(s); });
  zxingVersprechen = (async () => {
    try {
      await skript("lib/zxing-reader.js");
      await skript("lib/zxing-wasm-daten.js");
      const bin = atob(self.ZXING_WASM_B64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      self.ZXING_WASM_B64 = null;
      ZXingWASM.prepareZXingModule({
        overrides: { instantiateWasm(imports, fertig) { WebAssembly.instantiate(bytes, imports).then(({ instance }) => fertig(instance)); return {}; } }
      });
      await ZXingWASM.readBarcodes(new ImageData(16, 16), { formats: ["QRCode"] });
      zxingZustand = "bereit";
    } catch (x) { zxingZustand = "kaputt"; }
  })();
  return zxingVersprechen;
}
function bildHolen(maxSeite, mitte) {
  const v = $("#video");
  if (!v.videoWidth) return null;
  let sx = 0, sy = 0, sw = v.videoWidth, sh = v.videoHeight;
  if (mitte) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
  const f = Math.min(1, maxSeite / Math.max(sw, sh));
  const w = Math.round(sw * f), h = Math.round(sh * f);
  const c = $("#leinwand");
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(v, sx, sy, sw, sh, 0, 0, w, h);
  if (!qrTag) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
  return g.getImageData(0, 0, w, h);
}
let scanRunde = 0;
async function scanSchritt() {
  if (!scanAktiv) return;
  try {
    const runde = scanRunde++;
    const gruendlich = runde % 3 === 2;
    const mitte = !gruendlich || (runde % 6) === 2;
    const bild = sendeLaeuft ? null : bildHolen(gruendlich ? (mitte ? 1100 : 900) : 1024, mitte);
    if (bild) {
      let text = null;
      if (zxingZustand === "bereit") {
        const r = await ZXingWASM.readBarcodes(bild, { formats: ["QRCode"], tryHarder: gruendlich, maxNumberOfSymbols: 1 });
        if (r && r.length && r[0].isValid !== false) text = r[0].text;
      } else if (typeof jsQR === "function") {
        const r = jsQR(bild.data, bild.width, bild.height, { inversionAttempts: gruendlich ? "attemptBoth" : "dontInvert" });
        if (r) text = r.data;
      }
      if (text && scanAktiv) codeGefunden(text);
      if (!text && mitte && lichtModus === "nacht") {
        hellMessung = hellAnteilMitte(bild);
        const jetzt = Date.now();
        if (jetzt - hellRunde > 120) { hellRunde = jetzt; belichtungRegeln(hellMessung); }
      }
    }
  } catch (x) {   }
  if (scanAktiv) setTimeout(scanSchritt, 25);
}
function codeGefunden(text) {
  if (sendeLaeuft) return;
  text = qrPack.auspacken(text);
  if (fokusTakt) {
    fokusStoppen();
    if (fokusWert !== null) { fokusGut = fokusWert; schreib("fokus", fokusGut); }
  }
  if (text === letzterCode.text && Date.now() - letzterCode.zeit < 3000) return;
  letzterCode = { text, zeit: Date.now() };
  clearTimeout(schwerUhr);
  if (text.startsWith(TEIL_PRAEFIX)) {
    const t = teilAufnehmen(text);
    if (!t) return;
    if (!t.fertig) { scanText(t.info); schwerStart(); return; }
    text = t.fertig;
    if (text === letzterGanz.text && Date.now() - letzterGanz.zeit < 3000) return;
    letzterGanz = { text, zeit: Date.now() };
  }
  if (text.startsWith("QRSB1.")) { try { kameraStop(); } catch (x) {   } zeigeBereich("chats"); briefGescannt(text); return; }
  if ((text.startsWith("OKSP1.") || text.startsWith("OKSHS1.")) && window.shopPostfach) { try { kameraStop(); } catch (x) {   } zeigeBereich("chats"); window.shopPostfach.sperrCode(text); return; }
  if (text.startsWith("OKSN1.") && window.shopPostfach) { try { kameraStop(); } catch (x) {   } zeigeBereich("chats"); window.shopPostfach.nachrichtSenden(text); return; }
  if (text.startsWith("OKSR1.") && window.shopPostfach) { try { kameraStop(); } catch (x) {   } zeigeBereich("chats"); window.shopPostfach.antwortSenden(text); return; }
  if (text.startsWith("OKSHK1.") && window.shopPostfach) { try { kameraStop(); } catch (x) {   } zeigeBereich("chats"); window.shopPostfach.codecSchluessel(text); return; }
  if (text.startsWith("OFFK3Y-BTC-") && !istOfflineKurier()) { scanText("Bitcoin gibt es nur mit verbundenem OFFK3Y-Gerät", "fehler"); return; }
  if (text.startsWith("OFFK3Y-BTC-")) { bitcoinLaden().then((b) => b.gescannt(text)).catch(() => scanText("Bitcoin ließ sich nicht laden – Verbindung prüfen", "fehler")); return; }
  if (scanHerkunft === "btc" && window.btcBereich && window.btcBereich.andererCode(text)) return;
  if (text.startsWith("OFFK3Y-PGP1:")) { pgpLaden().then((p) => p.gescannt(text)).catch(() => scanText("PGP ließ sich nicht laden – Verbindung prüfen", "fehler")); return; }
  if (scanHerkunft === "pgp") { scanText("Das ist kein PGP-Film vom OFFK3Y-Gerät", "fehler"); return; }
  if (text.startsWith("OFFK3Y-Technik")) {
    try { kameraStop(); } catch (x) {   }
    zeigeBereich("chats");
    $("#frage-problem").value = text.length > 2990 ? text.slice(0, 1200) + "\n…\n" + text.slice(-1785) : text;
    $("#m-problem-knopf").click();
    return;
  }
  if (nurKontakt && !text.startsWith(PRAEFIX_BEIDE) && !text.startsWith(PRAEFIX_ADRESSE) && !text.startsWith(PRAEFIX_EINLADUNG) && !text.startsWith("QRTB.")) {
    scanText("Das ist kein Kontakt-Code", "fehler");
    return;
  }
  const aufladeCode = /^\s*([O0]K[36C]|ADM)([-\s]?[0-9A-Z]{4}){3,5}\s*$/i.test(text);
  const kontaktCode = text.startsWith(PRAEFIX_BEIDE) || text.startsWith(PRAEFIX_ADRESSE) || text.startsWith(PRAEFIX_EINLADUNG);
  if (!nurKontakt && !istOfflineKurier() && !text.startsWith("QRTB.") && !kontaktCode && !(aufladeCode && darfAufladen())) {
    if (aufladeCode) { scanText("Aufladecodes gelten für ein OFFK3Y-Gerät – erst dein Gerät mit OFFK3Y verbinden, dann aufladen", "fehler"); return; }
    scanText("Code nicht bekannt", "fehler");
    return;
  }
  if (text.startsWith("QRTB.")) { tagBinden(text); return; }
  if (text.startsWith("QRF.")) { filmTeil(text); return; }
  if (text.startsWith("QRKX.")) { kurierVerlorenEinreichen(text); return; }
  if (text.startsWith(PRAEFIX_OEFF)) { oeffVerteilen(text.split("|")[0], false, text); return; }
  if (text.startsWith(PRAEFIX_VERTEILER)) { verteilerWeiterleiten(text); return; }
  if (/^\s*([O0]K[36C]|ADM)([-\s]?[0-9A-Z]{4}){3,5}\s*$/i.test(text)) { kameraStop(); aufladenOeffnen(text.trim()); return; }
  if (text.startsWith(PRAEFIX_NACHRICHT)) { codeWeiterleiten(text); return; }
  if (text.startsWith("QRKW1.")) { weitergabeAuftrag(text); return; }
  if (text.startsWith(PRAEFIX_BEIDE) && eigenerCode(text)) { koppeln(text); return; }
  if (text.startsWith(PRAEFIX_BEIDE)) { beideAufnehmen(text); return; }
  if (text.startsWith(PRAEFIX_ADRESSE)) { adresseAufnehmen(text); return; }
  if (text.startsWith(PRAEFIX_EINLADUNG)) { kontaktFern = true; einladungAufnehmen(text); kontaktFern = false; return; }
  if (text.startsWith(PRAEFIX_KONTAKT)) { scanText("Dieser Code passt hier nicht", "fehler"); return; }
  if (text.startsWith("QRK1.")) { scanText("Dieser Code ist veraltet – bitte neu erstellen lassen.", "fehler"); return; }
  scanText("Das ist kein OFFK3Y-Code", "fehler");
}

function fuerGeraetEintrag(e) {
  const n = { i: String(e.mid || e.id || e.t).slice(0, 16), t: e.t, r: e.r === "aus" ? "a" : "e", x: e.text };
  if (e.art === "geheim") { delete n.x; n.h = (e.code || "").slice(-16) || e.ch || ""; }
  if (e.art === "sprache") n.x = "Sprachnachricht" + (e.d ? " · " + dauerText(e.d) : "");
  else if (e.art === "bild") n.x = (e.tarn ? "Getarntes Foto" : "Foto") + (e.text ? " · " + e.text : "");
  else if (e.art === "video") n.x = "Video · " + dauerText(e.d) + (e.text ? " · " + e.text : "");
  return n;
}
function fuerGeraetPasst(e) {
  return (e.art === "text" && typeof e.text === "string" && e.text) || e.art === "sprache" || e.art === "bild" || e.art === "video" ||
    (e.art === "geheim" && ((typeof e.code === "string" && e.code.length > 16) || !!e.ch));
}
function fuerGeraetId(e) { return String(e.mid || e.id || e.t).slice(0, 16); }
function geraetWegMerken(liste) {
  const w = lies("geraet_weg", {}), jetzt = Date.now();
  for (const e of liste) if (e && fuerGeraetPasst(e)) w[fuerGeraetId(e)] = jetzt;
  for (const i of Object.keys(w)) if (w[i] < jetzt - 7 * 86400000) delete w[i];
  schreib("geraet_weg", w);
}
function geraetWeg() { return lies("geraet_weg", {}); }
function fuerGeraetKurz(e) {
  const x = fuerGeraetEintrag(e);
  if (typeof x.x === "string" && x.x.length > 600) x.x = x.x.slice(0, 600) + " …";
  return x;
}
function chatSchnappschuss(wer, mindestens, budget) {
  const grenze = Date.now() - QRYPTO_MS;
  const weg = geraetWeg(), alle = nachrichten.filter((e) => e.wer === wer && fuerGeraetPasst(e) && !weg[fuerGeraetId(e)]).sort((a, b) => b.t - a.t);
  const n = []; let laenge = 0, v = 0;
  for (const e of alle) {
    const x = fuerGeraetKurz(e), l = JSON.stringify(x).length;
    if ((e.t < grenze && n.length >= mindestens) || laenge + l > budget) { v = e.t + 1; break; }
    n.push(x); laenge += l;
  }
  return { n: n.reverse(), v };
}
let geraetKey = null, geraetKeyFuer = "";
async function geraetSchluessel() {
  const c = meinOffline(); if (!c || !meinPaar) return null;
  if (geraetKey && geraetKeyFuer === c) return geraetKey;
  try {
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)); if (b[0] !== 2) return null;
    const n = b[1], enc = b.slice(2 + n, 2 + n + 65);
    const pub = await crypto.subtle.importKey("raw", enc, KURVE, true, []);
    const z = await window.kammer.rechnen(meinPaar.privateKey, pub);
    const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveKey"]);
    geraetKey = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("OFFK3Y KG1"), info: new TextEncoder().encode("kurier->geraet") },
      basis, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    geraetKeyFuer = c;
    return geraetKey;
  } catch (x) { return null; }
}
async function fuerGeraetRoh(bytes) {
  const k = await geraetSchluessel(); if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, bytes));
  const roh = new Uint8Array(12 + ct.length); roh.set(iv); roh.set(ct, 12);
  return roh;
}
async function fuerGeraet(obj) {
  const roh = await fuerGeraetRoh(new TextEncoder().encode(JSON.stringify(obj)));
  return roh ? "|E" + b64uKurz(roh) : "";
}
async function deflateRoh(bytes) {
  if (typeof CompressionStream !== "function") return null;
  try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); } catch (x) { return null; }
}
const TAGESCODE_TEILE = 6;
const DELTA_TEILE = 3, JOURNAL_MERKER = 400, STAND_JE_CHAT = 6, STAND_CHAT_MAX = 30000, STAND_MAX = 150000;
const BEITRAG_GROSS = 3000;
function beitragPlatzhalter(e) { return [kurzHash(e.code.split("|")[0]), e.von === "ich" ? "" : String(nameVon(e.von) || "").slice(0, 40), e.t]; }
function kurzHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function geraetChats() {
  const gk = lies("geraet_kuerzel", {}), aus = [];
  for (const k of kontakte) if (!k.ohneG && typeof gk[k.adresse] === "string" && /^[0-9a-f]{8}$/.test(gk[k.adresse])) aus.push({ wer: k.adresse, d: gk[k.adresse] });
  return aus;
}
function geraetKontakte() {
  const gc = lies("geraet_codes", {}), gaus = lies("geraet_ausweise", {}), aus = [];
  for (const k of kontakte) {
    if (k.getrennt || k.einseitig || istGesperrt(k.adresse)) continue;
    const c = String((gc[k.adresse] && gc[k.adresse].c) || "");
    const t = c && offcodeTeile(c);
    if (t && t.adr === k.adresse) aus.push(Object.assign({ a: k.adresse, c, n: k.name }, k.alt && k.alt.length ? { w: k.alt.slice(-5) } : {},
      gaus[k.adresse] ? { ga: gaus[k.adresse] } : {}, typeof k.tb === "string" ? { tb: k.tb } : {}));
  }
  return aus;
}
function journalKennung(j) { return meineAdresse.slice(0, 8) + j.e; }
function journalErfassen() {
  let j = lies("geraet_journal", null);
  if (!j || typeof j.e !== "string") j = { e: Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => (b % 36).toString(36)).join(""), s: 0, b: 0, c: {}, x: [], k: {} };
  delete j.g; delete j.gx;
  const vorher = JSON.stringify(j), grenze = Date.now() - QRYPTO_MS, chats = geraetChats(), proChat = new Map();
  for (const c of chats) proChat.set(c.wer, new Map());
  const weg = geraetWeg();
  for (const e of nachrichten) { const m = proChat.get(e.wer); if (m && fuerGeraetPasst(e) && !weg[fuerGeraetId(e)]) m.set(fuerGeraetId(e), e); }
  for (const c of chats) {
    const jc = j.c[c.wer] || (j.c[c.wer] = {}), m = proChat.get(c.wer);
    for (const [i, e] of m) {
      if (e.t < grenze) continue;
      const h = kurzHash(JSON.stringify(fuerGeraetKurz(e)));
      if (!jc[i] || jc[i][0] !== h) jc[i] = [h, ++j.s];
    }
    for (const i of Object.keys(jc)) {
      const e = m.get(i);
      if (!e) { j.x.push([c.wer, i, ++j.s]); delete jc[i]; }
      else if (e.t < grenze) delete jc[i];
    }
  }
  for (const w of Object.keys(j.c)) if (!proChat.has(w)) delete j.c[w];
  const kA = new Set();
  for (const k of geraetKontakte()) { kA.add(k.a); const h = kurzHash(k.c + "|" + k.n + "|" + (k.w || []).join(",") + "|" + (k.ga || "") + "|" + (k.tb || "")); if (!j.k[k.a] || j.k[k.a][0] !== h) j.k[k.a] = [h, ++j.s]; }
  for (const a of Object.keys(j.k)) if (!kA.has(a)) delete j.k[a];
  { const h = kurzHash(JSON.stringify(zuBeleg())); if (!j.z || j.z[0] !== h) j.z = [h, ++j.s]; }
  { const h = kurzHash(JSON.stringify(briefKontakte())); if (!j.sb || j.sb[0] !== h) j.sb = [h, ++j.s]; }
  { const h = kurzHash(JSON.stringify(ohneGeraetListe())); if (!j.og || j.og[0] !== h) j.og = [h, ++j.s]; }
  j.p = j.p || {}; j.px = j.px || [];
  { const pAkt = new Map();
    for (const e of oeffentlich) if (typeof e.code === "string" && e.code.startsWith(PRAEFIX_OEFF)) pAkt.set(kurzHash(e.code.split("|")[0]), e);
    for (const [h, e] of pAkt) { const w = h + (e.von === "ich" ? "m" : ""); if (!j.p[h] || j.p[h][0] !== w) j.p[h] = [w, ++j.s]; }
    for (const h of Object.keys(j.p)) if (!pAkt.has(h)) { j.px.push([h, ++j.s]); delete j.p[h]; } }
  while (j.x.length > JOURNAL_MERKER) { const alt = j.x.shift(); j.b = Math.max(j.b, alt[alt.length - 1]); }
  while (j.px.length > JOURNAL_MERKER) { const alt = j.px.shift(); j.b = Math.max(j.b, alt[1]); }
  if (JSON.stringify(j) !== vorher) schreib("geraet_journal", j);
  return j;
}
function deltaPlatz(laenge, basis, teile) {
  return Math.floor(((teile || DELTA_TEILE) * TEIL_MAX - laenge - 4) * 3 / 4) - 28 - JSON.stringify(basis || {}).length - 8;
}
function deltaBauen(platz) {
  if (!meinOffline()) return null;
  const j = journalErfassen(), st = lies("geraet_stand", { a: -1, o: 0 }), posten = [];
  for (const w of Object.keys(j.c)) for (const i of Object.keys(j.c[w])) posten.push({ s: j.c[w][i][1], w, i });
  for (const [w, i, s] of j.x) posten.push({ s, w, i, weg: 1 });
  if (j.z) posten.push({ s: j.z[1], z: 1 });
  if (j.sb) posten.push({ s: j.sb[1], sb: 1 });
  if (j.og) posten.push({ s: j.og[1], og: 1 });
  for (const a of Object.keys(j.k)) posten.push({ s: j.k[a][1], k: a });
  for (const h of Object.keys(j.p || {})) posten.push({ s: j.p[h][1], p: h });
  for (const [h, s] of j.px || []) posten.push({ s, px: h });
  posten.sort((p, q) => p.s - q.s);
  const beitr = new Map();
  for (const e of oeffentlich) if (typeof e.code === "string" && e.code.startsWith(PRAEFIX_OEFF)) beitr.set(kurzHash(e.code.split("|")[0]), e);
  const chats = new Map(geraetChats().map((c) => [c.wer, c])), texte = new Map(), kont = new Map(geraetKontakte().map((k) => [k.a, k]));
  const weg = geraetWeg();
  for (const e of nachrichten) if (chats.has(e.wer) && fuerGeraetPasst(e) && !weg[fuerGeraetId(e)]) texte.set(e.wer + " " + fuerGeraetId(e), e);
  const bauen = (von) => {
    const d = { q: journalKennung(j), v: von, b: von }, je = new Map();
    let laenge = 70, alles = true, luecke = false;
    for (const p of posten) {
      if (p.s <= von) continue;
      let teil = null;
      if (p.z) teil = ["zs", zuBeleg()];
      else if (p.sb) teil = ["sb", briefKontakte()];
      else if (p.og) teil = ["og", ohneGeraetListe()];
      else if (p.k) { const k = kont.get(p.k); if (k) teil = ["k", Object.assign({ c: k.c, n: k.n }, k.w ? { w: k.w } : {}, k.ga ? { ga: k.ga } : {}, k.tb ? { tb: k.tb } : {})]; }
      else if (p.p) { const e = beitr.get(p.p), b = e ? e.code.split("|")[0] : ""; if (e && e.von !== "ich") teil = b.length > BEITRAG_GROSS ? ["op", beitragPlatzhalter(e)] : ["o", b]; }
      else if (p.px) teil = ["ox", p.px];
      else if (chats.has(p.w)) { if (p.weg) teil = ["x", p.i]; else { const e = texte.get(p.w + " " + p.i); if (e) teil = ["n", fuerGeraetKurz(e)]; } }
      if (teil) {
        const imChat = teil[0] === "n" || teil[0] === "x", l = JSON.stringify(teil[1]).length + 1 + (imChat && !je.has(p.w) ? 36 : 0);
        if (laenge + l > platz) { alles = false; luecke = true; continue; }
        laenge += l;
        if (imChat) {
          if (!je.has(p.w)) je.set(p.w, { d: chats.get(p.w).d });
          const z = je.get(p.w); (z[teil[0]] || (z[teil[0]] = [])).push(teil[1]);
        } else (d[teil[0]] || (d[teil[0]] = [])).push(teil[1]);
      }
      if (!luecke) d.b = p.s;
    }
    if (alles) d.b = j.s; else d.f = 1;
    if (je.size) d.c = [...je.values()];
    return d;
  };
  const a = Math.max(st.a, j.b, 0);
  let d = bauen(a);
  if (d.f && st.o > a) d = bauen(Math.max(st.o, j.b));
  return d;
}
function deltaGezeigt(d) {
  if (!d) return;
  const st = lies("geraet_stand", { a: -1, o: 0 });
  if (d.b > st.o) { st.o = d.b; schreib("geraet_stand", st); }
}
function standQuittung(o) {
  if (!o || typeof o.q !== "string" || typeof o.a !== "number") return;
  const j = lies("geraet_journal", null); if (!j) return;
  if (o.q !== journalKennung(j)) { schreib("geraet_stand", { a: -1, o: 0 }); return; }
  const a = Math.max(0, Math.min(o.a, j.s));
  schreib("geraet_stand", { a, o: a, t: Date.now() });
}
function anhangLesen(text) {
  const iK = text.indexOf(ANHANG), iD = text.indexOf("|D");
  if (iK < 0 && iD < 0) return { code: text.split("|")[0], ziele: [], unbekannt: 0, dNr: [], kAnzahl: 0 };
  const i = iK >= 0 ? iK : iD;
  const code = text.slice(0, i), rest = iK >= 0 ? text.slice(iK + ANHANG.length).toLowerCase() : "";
  const ziele = [], kListe = [];
  let unbekannt = 0, kAnzahl = 0;
  for (let p = 0; p + KUERZEL <= rest.length; p += KUERZEL) {
    const kuerzel = rest.substr(p, KUERZEL);
    if (!/^[0-9a-f]{8}$/.test(kuerzel)) break;
    kAnzahl++; kListe.push(kuerzel);
    const k = kontakte.find((x) => x.adresse.slice(0, KUERZEL) === kuerzel) || kontakte.find((x) => (x.alt || []).some((a) => a.slice(0, KUERZEL) === kuerzel));
    if (!k) unbekannt++;
    else if (ziele.indexOf(k) < 0) ziele.push(k);
  }
  const dT = /\|D((?:[0-9a-f]{8})+)/i.exec(text.slice(i));
  const dNr = dT ? [...new Set(dT[1].toLowerCase().match(/.{8}/g))] : [];
  if (dT) {
    const gk = lies("geraet_kuerzel", {}), nr = dT[1].toLowerCase().match(/.{8}/g);
    for (const kz of nr) {
      const adrs = Object.keys(gk).filter((a) => gk[a] === kz); if (!adrs.length) continue;
      const kand = kontakte.filter((x) => adrs.includes(x.adresse));
      if (kand.some((x) => ziele.includes(x))) continue;
      const k = kand.length === 1 ? kand[0] : !kand.length ? kontakte.find((x) => (x.alt || []).some((a) => adrs.includes(a))) : null;
      if (k && ziele.indexOf(k) < 0) ziele.push(k);
    }
    unbekannt = Math.max(0, nr.length - ziele.length);
  }
  return { code, ziele, unbekannt, dNr, kAnzahl, kListe };
}
function besitzerGewechselt(kuerzel, k) {
  if (!kuerzel || !k) return null;
  const passt = (c) => c.adresse.slice(0, KUERZEL) === kuerzel || (c.alt || []).some((x) => x.slice(0, KUERZEL) === kuerzel);
  if (passt(k)) return null;
  const vorher = kontakte.find(passt);
  return vorher && vorher !== k ? vorher : null;
}
function gewechseltText(w, teil) {
  return w.map((x) => "Das OFFK3Y-Gerät von „" + x.alt.name + "“ ist jetzt mit „" + x.neu.name + "“ verbunden").join(". ") + (teil ? " – dorthin ging nichts." : " – nichts verschickt.");
}
async function geraeteZuordnen(dNr) {
  if (!dNr || !dNr.length || !(meinOffline() || tagGebunden) || !meineAdresse) return null;
  let a = null;
  try { a = await empfAbfragen("dp", topfVon(dNr), dNr); } catch (x) { a = null; }
  if (!a || !a.ok || !Array.isArray(a.geraete)) return null;
  const dAdr = {}, zahl = {};
  for (const z of a.geraete) if (Array.isArray(z) && typeof z[0] === "string") { zahl[z[0]] = (zahl[z[0]] || 0) + 1; dAdr[z[0]] = z[1]; }
  const m = new Map();
  const nachH = new Map();
  for (const c of kontakte) for (const x of [c.adresse].concat(c.alt || [])) if (/^[0-9a-f]{32}$/.test(String(x))) { const h = await empfHash(x); if (!nachH.has(h)) nachH.set(h, c); }
  for (const d of dNr) {
    const adr = zahl[d] === 1 ? String(dAdr[d] || "").toLowerCase() : "";
    const k = /^[0-9a-f]{24}$/.test(adr) ? nachH.get(adr) || null : null;
    m.set(d, k || (adr ? "fehlt" : "ohne"));
  }
  return m;
}
async function geraeteZiele(a) {
  if (!a.dNr || !a.dNr.length || a.dNr.length < a.kAnzahl) return null;
  const m = await geraeteZuordnen(a.dNr);
  if (!m) return null;
  const ziele = [], gewechselt = []; let fehlt = 0, ohne = 0;
  const paar = a.kListe && a.kListe.length === a.dNr.length;
  a.dNr.forEach((d, i) => {
    const v = m.get(d);
    if (v && typeof v === "object") {
      const vorher = paar ? besitzerGewechselt(a.kListe[i], v) : null;
      if (vorher) { gewechselt.push({ alt: vorher, neu: v }); return; }
      if (!ziele.includes(v)) ziele.push(v);
    } else if (v === "fehlt") fehlt++; else ohne++;
  });
  return { ziele, fehlt, ohne, gewechselt };
}
async function kurierVerlorenEinreichen(text) {
  kameraStop();
  let a = null;
  try { a = await tagApi("/api/tag/kurier_verloren", { b64: text.slice(5).split("|")[0] }); } catch (x) { a = null; }
  zeigeBereich("chats");
  if (a && a.ok) hinweisFenster("Kurier verloren gemeldet ✓", "Der verlorene OFFK3Y-Kurier bekommt keine Nachrichten mehr und löscht sich komplett, sobald er wieder online ist.", "ok");
  else hinweisFenster("Nicht gemeldet", (a && a.fehler) || "Der Server ist gerade nicht erreichbar – bitte nochmal scannen.", "fehler");
}
async function kurierLoeschBefehl(b64) {
  try {
    const c = meinOffline(); if (!c) return;
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], sigPub = b.slice(2 + n + 65, 2 + n + 130);
    const roh = vonB64u(b64); if (roh.length !== 96) return;
    if (hex(roh.slice(8, 24)) !== meineAdresse) return;
    const key = await crypto.subtle.importKey("raw", sigPub, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const daten = new Uint8Array(3 + 32); daten.set(new TextEncoder().encode("KV1")); daten.set(roh.slice(0, 32), 3);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, roh.slice(32), daten))) return;
  } catch (x) { return; }
  try { Object.keys(localStorage).filter((k) => k.startsWith("bvk_")).forEach((k) => localStorage.removeItem(k)); } catch (x) {   }
  window.kammer.loeschen(); window.kammer.sitzungLeeren();
  setTimeout(() => location.reload(), 300);
}
let weiterleitenLaeuft = false;
async function codeWeiterleiten(text) {
  if (weiterleitenLaeuft) return;
  weiterleitenLaeuft = true;
  try { await codeWeiterleitenInnen(text); } finally { weiterleitenLaeuft = false; }
}
async function codeWeiterleitenInnen(text) {
  huelleAusGeraet(text);
  if (text === zuletztGesendet.text && Date.now() - zuletztGesendet.zeit < 60000) {
    scanText("Diesen Code hast du gerade schon gesendet", "ok");
    return;
  }
  const a = anhangLesen(text);
  if (a.code.length > CODE_MAX) { scanText("Dieser Code ist zu lang", "fehler"); return; }
  const mitZiel = false;
  let ziele = a.ziele, dOhne = 0, gewechselt = [];
  { const z = await geraeteZiele(a); if (z) { ziele = z.ziele; a.unbekannt = z.fehlt; dOhne = z.ohne; gewechselt = z.gewechselt; } }
  if (gewechselt.length && !ziele.length) { scanText(gewechseltText(gewechselt), "fehler"); return; }
  {
    const ohne = ziele.filter((k) => !(typeof istGesperrt === "function" && istGesperrt(k.adresse)));
    if (ohne.length !== ziele.length && !ohne.length) { scanText("„" + ziele.map((k) => k.name).join("“, „") + "“ ist blockiert – erst die Blockierung aufheben", "fehler"); return; }
    ziele = ohne;
  }
  {
    const og = ziele.filter((k) => k.ohneG);
    if (og.length) {
      ziele = ziele.filter((k) => !k.ohneG);
      if (!ziele.length) { scanText(namenListe(og.map((k) => "„" + k.name + "“")) + (og.length === 1 ? " hat" : " haben") + " kein OFFK3Y-Gerät mehr – eine Codec-Nachricht könnte dort niemand lesen. Nichts verschickt", "fehler"); return; }
    }
  }
  if (!ziele.length && a.unbekannt) {
    scanText(a.unbekannt === 1 ? "Der Empfänger fehlt in deinen OFFK3Y-Kontakten – erst seinen Kontakt-Code mit OFFK3Y scannen"
      : "Die Empfänger fehlen in deinen OFFK3Y-Kontakten – erst ihre Kontakt-Codes mit OFFK3Y scannen", "fehler");
    return;
  }
  if (!ziele.length && dOhne) {
    scanText(dOhne === 1 ? "Das OFFK3Y-Gerät des Empfängers ist mit keinem OFFK3Y verbunden – nichts verschickt" : "Die OFFK3Y-Geräte der Empfänger sind mit keinem OFFK3Y verbunden – nichts verschickt", "fehler");
    return;
  }
  if (!ziele.length) {
    scanText("Dieser Code hat keine OFFK3Y-Empfänger – verschicken kann OFFK3Y nur Codes, die du selbst geschrieben hast", "fehler");
    return;
  }
  const verlAdr = await verloreneEmpfaenger(ziele.map((k) => k.adresse));
  if (verlAdr.eigenAbgelaufen) { zeigeBereich("chats"); eigenGesperrtFenster(verlAdr.eigenBis); return; }
  const verlNamen = ziele.filter((k) => verlAdr.has(k.adresse)).map((k) => k.name), verlGesamt = ziele.length;
  const ohneAdr = verlAdr.ohne || new Set(), ohneNamen = ziele.filter((k) => ohneAdr.has(k.adresse)).map((k) => k.name);
  ziele = ziele.filter((k) => !verlAdr.has(k.adresse) && !ohneAdr.has(k.adresse));
  if (!ziele.length && ohneNamen.length && !verlNamen.length) { scanText(namenListe(ohneNamen.map((n) => "„" + n + "“")) + (ohneNamen.length === 1 ? " hat" : " haben") + " kein OFFK3Y-Gerät (mehr) und kann Codec-Nachrichten nicht lesen – nichts verschickt", "fehler"); return; }
  if (!ziele.length) { kameraStop(); zeigeBereich("chats"); verlorenFenster(verlNamen, verlGesamt); return; }
  {
    const vorher = nachrichten.filter((e) => e.r === "aus" && e.art === "geheim" && e.code === a.code && !e.f);
    if (vorher.length) {
      {
        kameraStop();
        zeigeBereich("chats");
        if (!await bestaetigen("Erneut senden?", "Diesen Code hast du schon an " + namenListe(ziele.map((k) => k.name)) +
            " geschickt. Nochmal an die gleichen schicken?", "Senden", sendeSymbol())) { melde("Nicht erneut gesendet", "ok"); return; }
        const erg = await codeSenden(a.code, ziele, null);
        if (erg.schief.length) { if (ziele.length === 1) chatOeffnen(ziele[0].adresse); else { chatListeZeigen(); zeigeBereich("chats"); } return; }
        if (erg.gutAdr.length === 1) chatOeffnen(erg.gutAdr[0]); else { chatListeZeigen(); zeigeBereich("chats"); }
        if (verlNamen.length) verlorenFenster(verlNamen, verlGesamt);
        else infoZeigen("Nachricht erneut an " + namenListe(erg.gut) + " verschickt");
        return;
      }
    }
  }
  sendeLaeuft = true;
  const ergebnis = await codeSenden(a.code, ziele, (m) => scanText(m));
  sendeLaeuft = false;
  letzterCode = { text, zeit: Date.now() };
  if (ergebnis.gut.length) zuletztGesendet = { text, zeit: Date.now() };
  if (ergebnis.schief.length) {
    const warten = ziele.filter((k) => typeof wartetAufAnnahme === "function" && wartetAufAnnahme(k) && ergebnis.schief.indexOf(k.name) >= 0).map((k) => k.name);
    if (scanAktiv && warten.length === ergebnis.schief.length) {
      scanText("Noch nicht verbunden – " + namenListe(warten.map((n) => "„" + n + "“")) + (warten.length === 1 ? " muss" : " müssen") + " deine Anfrage erst annehmen", "fehler");
      return;
    }
    if (scanAktiv) scanText("Nicht angekommen bei " + ergebnis.schief.join(", ") + " – nochmal scannen", "fehler");
    else if (ergebnis.gutAdr.length === 1) chatOeffnen(ergebnis.gutAdr[0]); else { chatListeZeigen(); zeigeBereich("chats"); }
    return;
  }
  if (ergebnis.gutAdr.length === 1) chatOeffnen(ergebnis.gutAdr[0]);
  else { chatListeZeigen(); zeigeBereich("chats"); }
  if (verlNamen.length) verlorenFenster(verlNamen, verlGesamt);
  else infoZeigen("Nachricht an " + namenListe(ergebnis.gut) + " verschickt");
  if (!mitZiel && a.unbekannt) melde(a.unbekannt === 1 ? "1 Empfänger fehlt in deinen OFFK3Y-Kontakten und bekommt die Nachricht nicht"
    : a.unbekannt + " Empfänger fehlen in deinen OFFK3Y-Kontakten und bekommen die Nachricht nicht", "fehler");
  if (dOhne) melde(dOhne === 1 ? "1 Empfänger hat kein verbundenes OFFK3Y-Gerät und bekommt die Nachricht nicht" : dOhne + " Empfänger haben kein verbundenes OFFK3Y-Gerät und bekommen die Nachricht nicht", "fehler");
  if (ohneNamen.length) melde(namenListe(ohneNamen.map((n) => "„" + n + "“")) + (ohneNamen.length === 1 ? " bekommt" : " bekommen") + " die Codec-Nachricht nicht (kein OFFK3Y-Gerät oder nicht in den Kontakten deines Geräts)", "fehler");
}
const VKOPF = 68, VPLATZ = 116;
function b64uKurz(u) { return b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function verteilerWeiterleiten(text) {
  const i = text.indexOf(ANHANG);
  let b;
  try { b = vonB64u(text.slice(PRAEFIX_VERTEILER.length, i < 0 ? undefined : i)); } catch (x) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  const dT = /\|D((?:[0-9a-f]{8}|-{8})+)/i.exec(text);
  verteilerSenden(b, i < 0 ? "" : text.slice(i + ANHANG.length).split("|")[0].toLowerCase(), dT ? dT[1].toLowerCase().match(/.{8}/g) : null);
}
function verteilerZerlegen(b, an) {
  if (b.length < VKOPF + 2 || b[0] !== 4) return null;
  const n = (b[VKOPF] << 8) | b[VKOPF + 1], start = VKOPF + 2, rest = b.subarray(start + n * VPLATZ);
  if (n < 1 || n > 100 || rest.length < 12 + 16 + 8 || an.length < n * KUERZEL) return null;
  const kopf = b.subarray(0, VKOPF), aus = [];
  for (let k = 0; k < n; k++) {
    const platz = b.subarray(start + k * VPLATZ, start + (k + 1) * VPLATZ), einzel = new Uint8Array(VKOPF + VPLATZ + rest.length);
    einzel.set(kopf, 0); einzel.set(platz, VKOPF); einzel.set(rest, VKOPF + VPLATZ);
    aus.push({ kuerzel: an.substr(k * KUERZEL, KUERZEL), code: PRAEFIX_NACHRICHT + b64uKurz(einzel) });
  }
  return aus;
}
let verteilerLaeuft = false;
async function verteilerSenden(b, an, dListe) {
  if (verteilerLaeuft || sendeLaeuft) return;
  verteilerLaeuft = true;
  try { await verteilerSendenInnen(b, an, dListe); } finally { verteilerLaeuft = false; }
}
async function verteilerSendenInnen(b, an, dListe) {
  const liste = verteilerZerlegen(b, an);
  if (!liste) { scanText("Diese Nachricht an mehrere ist beschädigt", "fehler"); return; }
  const kennung = hex(await crypto.subtle.digest("SHA-256", b)).slice(0, 16);
  const schon = lies("verteiler_gesendet", {});
  const fertigAdr = new Set(schon[kennung] ? schon[kennung].a : []);
  let ziele = [];
  const fehlen = [];
  let dOhne = 0;
  const gewechselt = [];
  const gk = lies("geraet_kuerzel", {});
  const dGanz = dListe && dListe.length >= liste.length && liste.every((x, i) => /^[0-9a-f]{8}$/.test(dListe[i] || ""));
  const dMap = dGanz ? await geraeteZuordnen([...new Set(dListe.slice(0, liste.length))]) : null;
  liste.forEach((x, i) => {
    let k = null;
    if (dMap) { const v = dMap.get(dListe[i]); if (v === "ohne") { dOhne++; return; } k = v && typeof v === "object" ? v : null;
      const vorher = besitzerGewechselt(x.kuerzel, k); if (vorher) { gewechselt.push({ alt: vorher, neu: k }); return; } }
    else {
      k = kontakte.find((c) => c.adresse.slice(0, KUERZEL) === x.kuerzel || (c.alt || []).some((a) => a.slice(0, KUERZEL) === x.kuerzel));
      if (!k && dListe && /^[0-9a-f]{8}$/.test(dListe[i] || "")) { const adr = Object.keys(gk).find((a) => gk[a] === dListe[i]); if (adr) k = kontakte.find((c) => c.adresse === adr || (c.alt || []).includes(adr)); }
    }
    if (!k) { fehlen.push(x); return; }
    if (typeof istGesperrt === "function" && istGesperrt(k.adresse)) return;
    if (!fertigAdr.has(k.adresse) && !ziele.some((z) => z.k === k)) ziele.push({ k, code: x.code });
  });
  if (!ziele.length && !fehlen.length) { scanText("Diese Nachricht hast du schon an alle verschickt", "ok"); return; }
  if (!ziele.length && gewechselt.length) { scanText(gewechseltText(gewechselt), "fehler"); return; }
  if (!ziele.length && !fehlen.length && dOhne) { scanText("Die OFFK3Y-Geräte der Empfänger sind mit keinem OFFK3Y verbunden – nichts verschickt", "fehler"); return; }
  if (!ziele.length) { scanText(fehlen.length + " Empfänger fehlen in deinen OFFK3Y-Kontakten – erst ihre Kontakt-Codes mit OFFK3Y scannen", "fehler"); return; }
  const verlAdr = await verloreneEmpfaenger(ziele.map((z) => z.k.adresse));
  if (verlAdr.eigenAbgelaufen) { zeigeBereich("chats"); eigenGesperrtFenster(verlAdr.eigenBis); return; }
  const verlNamen = ziele.filter((z) => verlAdr.has(z.k.adresse)).map((z) => z.k.name), verlGesamt = ziele.length;
  const ohneAdr = verlAdr.ohne || new Set(), ohneNamen = ziele.filter((z) => ohneAdr.has(z.k.adresse)).map((z) => z.k.name);
  ziele = ziele.filter((z) => !verlAdr.has(z.k.adresse) && !ohneAdr.has(z.k.adresse));
  if (!ziele.length) { kameraStop(); zeigeBereich("chats"); if (verlNamen.length) verlorenFenster(verlNamen, verlGesamt); else melde("Niemand hier kann die Codec-Nachricht lesen – nichts verschickt", "fehler"); return; }
  const mid = neueMid();
  sendeLaeuft = true;
  kameraStop();
  const gut = [], schief = [];
  let fertig = 0;
  fortschrittZeigen(0, ziele.length, "Wird verschickt");
  const eins = async (z) => {
    try {
      const paket = (await paketBauen(z.k, "g", z.code, null, mid)) || z.code;
      const antwort = await ruf("/api/senden", { an: z.k.adresse, code: paket, kurz: true });
      if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
      gut.push(z.k); fertigAdr.add(z.k.adresse);
      codecRotWeg(z.k.adresse, z.code);
      merken({ wer: z.k.adresse, r: "aus", art: "geheim", t: Date.now(), code: z.code.length > 20000 ? "" : z.code, mid, sd: sdFertig.get(mid) });
    } catch (x) { schief.push(z.k.name); codecRotMerken(z.k.adresse, z.code, mid); }
    fortschrittZeigen(++fertig, ziele.length, "Wird verschickt");
  };
  const warte = ziele.slice();
  try {
    await Promise.all(Array.from({ length: Math.min(4, warte.length) }, async () => { while (warte.length) await eins(warte.shift()); }));
  } finally {
    fortschrittZeigen(null);
    sendeLaeuft = false;
  }
  schon[kennung] = { a: [...fertigAdr], t: Date.now() };
  for (const k of Object.keys(schon)) if (Date.now() - (schon[k].t || 0) > 2 * 86400000) delete schon[k];
  schreib("verteiler_gesendet", schon);
  if (gut.length || schief.length) speichern();
  chatListeZeigen(); zeigeBereich("chats");
  if (schief.length) {   }
  else if (gut.length && !verlNamen.length) infoZeigen("Nachricht an " + (gut.length === 1 ? gut[0].name : gut.length + " Empfänger") + " verschickt – jeder bekommt sie einzeln");
  if (fehlen.length) melde(fehlen.length + (fehlen.length === 1 ? " Empfänger fehlt" : " Empfänger fehlen") + " in deinen OFFK3Y-Kontakten und " + (fehlen.length === 1 ? "bekommt" : "bekommen") + " die Nachricht nicht", "fehler");
  if (dOhne) melde(dOhne === 1 ? "1 Empfänger hat kein verbundenes OFFK3Y-Gerät und bekommt die Nachricht nicht" : dOhne + " Empfänger haben kein verbundenes OFFK3Y-Gerät und bekommen die Nachricht nicht", "fehler");
  if (gewechselt.length) melde(gewechseltText(gewechselt, true), "fehler");
  if (verlNamen.length) verlorenFenster(verlNamen, verlGesamt);
  if (ohneNamen.length) melde(namenListe(ohneNamen.map((n) => "„" + n + "“")) + (ohneNamen.length === 1 ? " bekommt" : " bekommen") + " die Codec-Nachricht nicht (kein OFFK3Y-Gerät oder nicht in den Kontakten deines Geräts)", "fehler");
}

const topfVon = (liste) => [...new Set(liste.map((x) => String(x).slice(0, 2).toLowerCase()).filter((x) => /^[0-9a-f]{2}$/.test(x)))];
async function empfHash(adr) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OFFK3Y-E1|" + String(adr || "").toLowerCase()));
  return hex(h).slice(0, 24);
}
let empfListe = null;
async function geraetHash(g8) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OFFK3Y-G1|" + String(g8 || "").toLowerCase()))).slice(0, 24); }
async function empfGanz(roh) {
  const tag = heuteTag(), merk = empfListe && empfListe.tag === tag ? empfListe : null;
  const a = await tagApi("/api/tag/empfaenger", Object.assign({ adr: meineAdresse, geheim, alle: 1 }, merk ? { e: merk.e } : {}));
  if (!a || !a.ok) return a || { ok: false };
  if (a.alle !== 1) return { ok: false, fehler: "Antwort ohne ganze Liste" };
  let l = merk;
  if (!(a.gleich && merk)) {
    l = { tag, e: String(a.e || ""), stand: a.stand && typeof a.stand === "object" ? a.stand : {}, geraete: Array.isArray(a.geraete) ? a.geraete : [] };
    if (l.e) empfListe = l;
  }
  const geraete = [];
  for (const d of roh || []) { const h = await geraetHash(d); for (const z of l.geraete) if (Array.isArray(z) && z[0] === h) geraete.push([String(d).toLowerCase(), z[1]]); }
  return { ok: true, stand: l.stand, geraete, eigen_abgelaufen: a.eigen_abgelaufen === true, eigen_bis: typeof a.eigen_bis === "string" ? a.eigen_bis : null };
}
async function empfAbfragen(feld, toepfe, roh) {
  try { return await empfGanz(feld === "dp" ? roh : []); } catch (x) { return { ok: false }; }
}
async function verloreneEmpfaenger(adressen) {
  const leer = Object.assign(new Set(), { eigenAbgelaufen: false, eigenBis: null });
  if (!adressen.length || !(meinOffline() || tagGebunden) || !meineAdresse) return leer;
  try {
    const a = await empfAbfragen("p", topfVon(adressen));
    const roh = a && a.ok && a.stand && typeof a.stand === "object" ? a.stand : null;
    let st = null;
    if (roh) { st = {}; for (const x of adressen) { const w = roh[await empfHash(x)]; if (w) st[x] = w; } }
    const s = new Set();
    letzteAbgelaufen = new Set();
    for (const x of letzteAbgelaufen) s.add(x);
    try {
      const bek = lies("verloren_bekannt", {});
      for (const adr of adressen) {
        if (s.has(adr)) bek[adr] = st && st[adr] === "a" ? "abgelaufen" : "verloren";
        else delete bek[adr];
      }
      schreib("verloren_bekannt", bek);
    } catch (y) {   }
    s.ohne = new Set(st ? adressen.filter((x) => !st[x]) : []);
    s.eigenAbgelaufen = false;
    s.eigenBis = null;
    return s;
  } catch (x) { return leer; }
}
async function eigenGesperrtFenster(bis) {
  kameraStop();
  const text = bis ? "Die Laufzeit deines OFFK3Y-Geräts ist am " + bis + " abgelaufen – Codec-Nachrichten werden nicht mehr verschickt. Normale Nachrichten in OFFK3Y gehen weiter."
    : "Dein OFFK3Y-Gerät ist gesperrt – Codec-Nachrichten werden nicht verschickt. Normale Nachrichten in OFFK3Y gehen weiter.";
  $("#frage-box").classList.add("rot");
  if (!bis) $("#frage-box").classList.add("nur-schliessen");
  let ja = false;
  try {
    const warten = bestaetigen("Nicht verschickt", text, "Laufzeit aufladen", warnSymbol());
    $("#frage-nein").textContent = "Schließen";
    ja = await warten;
  } finally { $("#frage-box").classList.remove("rot", "nur-schliessen"); $("#frage-nein").textContent = "Abbrechen"; }
  if (ja && bis) { try { aufladenOeffnen(""); } catch (x) {   } }
}
var letzteAbgelaufen = new Set();
async function verlorenFenster(namen, gesamt, oeff) {
  const abNamen = namen.filter((n) => kontakte.some((k) => k.name === n && letzteAbgelaufen.has(k.adresse)));
  if (abNamen.length) {
    const sonst = namen.filter((n) => abNamen.indexOf(n) < 0), rest0 = gesamt - namen.length;
    await hinweisFenster("Nicht verschickt", (abNamen.length === 1 ? "„" + abNamen[0] + "“ hat seine Laufzeit nicht verlängert" : namenListe(abNamen) + " haben ihre Laufzeit nicht verlängert")
      + " – " + (oeff ? "dein öffentlicher Beitrag" : "die Codec-Nachricht") + " ging nicht an " + (abNamen.length === 1 ? "diesen Kontakt." : "sie.")
      + (rest0 > 0 ? (rest0 === 1 ? " Der andere hat " + (oeff ? "ihn" : "sie") + " bekommen ✓" : " Die anderen " + rest0 + " haben " + (oeff ? "ihn" : "sie") + " bekommen ✓") : ""), "info");
    if (!sonst.length) return;
    namen = sonst; gesamt -= abNamen.length;
  }
  const n = namen.length, rest = gesamt - n, en = window.SPRACHE === "en";
  const text = oeff ? (en ? (n === 1 ? namen[0] + " lost their phone or was blocked – your public post did not go to this contact."
      : namen.join(", ") + " lost their phones or were blocked – your public post did not go to them.")
    + (rest > 0 ? (rest === 1 ? " The other contact got it ✓" : " The other " + rest + " got it ✓") : "")
    + "\n\nPlease scan the current day code with your offline device so it is up to date."
    : (n === 1 ? namen[0] + " hat sein Handy verloren oder wurde gesperrt – dein öffentlicher Beitrag ging nicht an diesen Kontakt."
      : namenListe(namen) + " haben ihr Handy verloren oder wurden gesperrt – dein öffentlicher Beitrag ging nicht an sie.")
    + (rest > 0 ? (rest === 1 ? " Der andere Kontakt hat ihn bekommen ✓" : " Die anderen " + rest + " haben ihn bekommen ✓") : "")
    + "\n\nBitte scanne den aktuellen Tagescode mit deinem OFFK3Y-Gerät, damit es auf dem neuesten Stand ist.")
    : en ? (n === 1 ? namen[0] + " lost their phone or was blocked – nothing was sent to this contact."
      : namen.join(", ") + " lost their phones or were blocked – nothing was sent to them.")
    + (rest > 0 ? (rest === 1 ? " The other recipient got the message ✓" : " The other " + rest + " got the message ✓") : "")
    + "\n\nPlease scan the current day code with your offline device so it is up to date."
    : (n === 1 ? namen[0] + " hat sein Handy verloren oder wurde gesperrt – an diesen Kontakt wurde nichts verschickt."
    : namenListe(namen) + " haben ihr Handy verloren oder wurden gesperrt – an sie wurde nichts verschickt.")
    + (rest > 0 ? (rest === 1 ? " Der andere Empfänger hat die Nachricht bekommen ✓" : " Die anderen " + rest + " haben die Nachricht bekommen ✓") : "")
    + "\n\nBitte scanne den aktuellen Tagescode mit deinem OFFK3Y-Gerät, damit es auf dem neuesten Stand ist.";
  $("#frage-box").classList.add("rot");
  let ja = false;
  try {
    const warten = bestaetigen(en ? (rest > 0 ? n + " of " + gesamt + " not sent" : "Not sent") : (rest > 0 ? n + " von " + gesamt + " nicht verschickt" : "Nicht verschickt"),
      text, en ? "Show day code" : "Tagescode zeigen", warnSymbol());
    $("#frage-nein").textContent = en ? "Close" : "Schließen";
    ja = await warten;
  } finally { $("#frage-box").classList.remove("rot"); $("#frage-nein").textContent = "Abbrechen"; }
  if (ja) { try { $("#m-freischalten").onclick(); } catch (x) {   } }
}

async function codeSenden(code, ziele, melden) {
  const gut = [], gutAdr = [], schief = [], mid = neueMid();
  for (const k of ziele) {
    if (melden) melden("Sende an " + k.name + " …");
    try {
      const paket = (await paketBauen(k, "g", code, null, mid)) || code;
      const antwort = await ruf("/api/senden", { an: k.adresse, code: paket, kurz: true }, melden);
      if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
      gut.push(k.name); gutAdr.push(k.adresse);
      codecRotWeg(k.adresse, code);
      merken({ wer: k.adresse, r: "aus", art: "geheim", t: Date.now(), code, mid, sd: sdFertig.get(mid) });
    } catch (x) { schief.push(k.name); codecRotMerken(k.adresse, code, mid); }
  }
  if (gut.length || schief.length) { speichern(); chatListeZeigen(); }
  return { gut, gutAdr, schief };
}

function nachNamen(a, b) { return a.name.localeCompare(b.name, "de"); }
function anfangsZeichen(name) {
  const t = String(name || "").trim();
  const m = t.match(/[\p{L}\p{N}]/u);
  if (m) return m[0].toUpperCase();
  try { if (window.Intl && Intl.Segmenter) { const s = [...new Intl.Segmenter().segment(t)][0]; if (s) return s.segment; } } catch (x) {   }
  return Array.from(t)[0] || "?";
}
function konBuchstabe(name) {
  const b = name.normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(b) ? b : "#";
}
function konMarkiert(el, name, q) {
  const i = q ? name.toLowerCase().indexOf(q) : -1;
  if (i < 0) { el.textContent = name; return; }
  el.appendChild(document.createTextNode(name.slice(0, i)));
  const m = document.createElement("mark"); m.textContent = name.slice(i, i + q.length); el.appendChild(m);
  el.appendChild(document.createTextNode(name.slice(i + q.length)));
}
function symbolSvg(pfade, groesse) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", groesse); svg.setAttribute("height", groesse);
  svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
  for (const d of pfade) { const p = document.createElementNS(SVG_NS, "path"); p.setAttribute("d", d); svg.appendChild(p); }
  return svg;
}
function schlossSymbol(groesse) {
  return symbolSvg(["M7 11h10a1.8 1.8 0 0 1 1.8 1.8v5.4A1.8 1.8 0 0 1 17 20H7a1.8 1.8 0 0 1-1.8-1.8v-5.4A1.8 1.8 0 0 1 7 11z",
                    "M8.4 11V8a3.6 3.6 0 0 1 7.2 0v3", "M12 14.6v2"], groesse || "15");
}
function mikroSymbol(groesse) {
  return symbolSvg(["M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z", "M6.5 11.5a5.5 5.5 0 0 0 11 0", "M12 17v3.5"], groesse || "15");
}
function spielSymbol(laeuft) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("d", laeuft ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5.2v13.6L19 12z");
  svg.appendChild(p);
  return svg;
}
function pfeilSymbol(raus) {
  return symbolSvg(raus ? ["M7 17L17 7", "M9 7h8v8"] : ["M17 7L7 17", "M15 17H7V9"], "14");
}
let infoZeit = null;
function infoZeigen(text, zusatz) {
  const box = $("#info-mitte");
  $("#info-symbol").textContent = "";
  $("#info-symbol").appendChild(schlossSymbol("30"));
  $("#info-text").textContent = text;
  const z = document.getElementById("info-zusatz");
  if (z) { z.textContent = zusatz || ""; z.classList.toggle("weg", !zusatz); }
  box.classList.remove("weg", "geht");
  void box.offsetWidth;
  clearTimeout(infoZeit);
  infoZeit = setTimeout(() => {
    box.classList.add("geht");
    infoZeit = setTimeout(() => box.classList.add("weg"), 320);
  }, zusatz ? 4200 : 2400);
}
$("#info-mitte").onclick = () => { if (infoGesperrt) return; clearTimeout(infoZeit); $("#info-mitte").classList.add("weg"); };
let startFertig = false, infoGesperrt = false;
function wichtigeInfo(text) {
  if (!startFertig) { setTimeout(() => wichtigeInfo(text), 400); return; }
  infoZeigen(text);
  const box = $("#info-mitte");
  clearTimeout(infoZeit);
  infoGesperrt = true;
  let k = document.querySelector("#info-zu");
  if (!k) { k = document.createElement("button"); k.id = "info-zu"; k.type = "button"; k.textContent = "Schließen"; box.appendChild(k); }
  k.classList.add("weg");
  k.onclick = (e) => { e.stopPropagation(); infoGesperrt = false; clearTimeout(infoZeit); box.classList.add("weg"); k.classList.add("weg"); };
  setTimeout(() => { infoGesperrt = false; k.classList.remove("weg"); }, 5000);
  infoZeit = setTimeout(() => { box.classList.add("geht"); infoZeit = setTimeout(() => { box.classList.add("weg"); k.classList.add("weg"); }, 320); }, 10000);
}
function namenListe(namen) {
  return namen.length < 2 ? (namen[0] || "") : namen.slice(0, -1).join(", ") + " und " + namen[namen.length - 1];
}
function stiftSymbol() { return symbolSvg(["M16.8 3.6a2.1 2.1 0 0 1 3 3L8.2 18.2 4 19.5l1.3-4.2L16.8 3.6z", "M14.8 5.6l3 3"], "20"); }
function sendeSymbol() { return symbolSvg(["M4 12l15.5-7.5L15 20l-3-6.5z", "M12 13.5l7.5-9"], "22"); }
function muellSymbol() {
  return symbolSvg(["M4 7h16", "M9.5 7V4.8h5V7", "M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7", "M10 11v6", "M14 11v6"], "22");
}

function vonB64u(s) {
  const roh = s.replace(/-/g, "+").replace(/_/g, "/");
  return vonB64(roh + "=".repeat((4 - roh.length % 4) % 4));
}
function beideAufnehmen(text) {
  let b;
  try { b = vonB64u(String(text).split("|")[0].slice(PRAEFIX_BEIDE.length)); } catch (x) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  if (b.length < 2 || b[0] !== 2) { scanText("Dieser Code stammt aus einer anderen Version – bitte beide Apps aktualisieren.", "fehler"); return; }
  const n = b[1], ohne = 2 + n + 130, mit = ohne + 81;
  if (b.length === ohne) { scanText("Dieser Code gehört noch zu keinem OFFK3Y-Kurier. Der andere muss zuerst sein OFFK3Y-Gerät mit seinem OFFK3Y verbinden.", "fehler"); return; }
  if (b.length !== mit) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  let name;
  try { name = new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(2, 2 + n)); } catch (x) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  const adr = hex(b.slice(ohne, ohne + 16));
  const pub = hex(b.slice(ohne + 16, mit));
  if (!/^04[0-9a-f]{128}$/.test(pub)) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  kontaktOffline = true;
  geraetKuerzelMerken(text);
  kontaktGk = kontaktFern ? "" : gkAusCode(text);
  try { adresseUebernehmen(adr, name.trim().slice(0, 48) || "Ohne Namen", pub); } finally { kontaktGk = ""; }
  kontaktOffline = false;
}


function geraetEinBesitzer(kz, adr) {
  const m = lies("geraet_kuerzel", {}), gc = lies("geraet_codes", {});
  let mw = false, gw = false;
  for (const x of Object.keys(m)) if (x !== adr && m[x] === kz) { delete m[x]; mw = true; if (gc[x]) { delete gc[x]; gw = true; } }
  if (mw) schreib("geraet_kuerzel", m);
  if (gw) schreib("geraet_codes", gc);
}
async function geraetKuerzelMerken(qrkk2, von) {
  try {
    const b = vonB64u(String(qrkk2).split("|")[0].slice(PRAEFIX_BEIDE.length));
    if (b.length < 2 || b[0] !== 2) return;
    const n = b[1], ohne = 2 + n + 130;
    if (b.length !== ohne + 81) return;
    const adr = hex(b.slice(ohne, ohne + 16));
    if (von && adr !== von) return;
    const roh = new Uint8Array(4 + 130); roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(b.slice(2 + n, ohne), 4);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", roh));
    const kz = hex(h.slice(0, 4));
    const m = lies("geraet_kuerzel", {});
    if (m[adr] && m[adr] !== kz) huelleVergessen(adr, true);
    if (m[adr] !== kz) { m[adr] = kz; schreib("geraet_kuerzel", m); }
    geraetEinBesitzer(kz, adr);
    const gc = lies("geraet_codes", {}), basis = String(qrkk2).split("|")[0];
    if (!gc[adr] || gc[adr].c !== basis) { gc[adr] = { c: basis, t: Date.now() }; schreib("geraet_codes", gc); }
    if (briefMein()) { const k = kontakte.find((x) => x.adresse === adr); if (k && await briefHuelle(k)) { huelleZustandSenden(k); torNeuZeigen(); } }
  } catch (x) {   }
}
function verlorenListeMerken(code) {
  const a = /\|A([0-9a-f]*)/.exec(String(code || ""));
  if (a) schreib("abgelaufen_a", { l: a[1].match(/.{8}/g) || [], t: Date.now() });
  const v = /\|V([0-9a-f]*)/.exec(String(code || ""));
  if (!v) return;
  schreib("verloren_v", { l: v[1].match(/.{8}/g) || [], t: Date.now() });
  try { if (bereich === "kon") kontakteZeigen(); } catch (x) {   }
}
function kontaktGeraetAbgelaufen(adr) {
  const kz = lies("geraet_kuerzel", {})[adr], a = lies("abgelaufen_a", null);
  return !!(kz && a && Array.isArray(a.l) && a.l.includes(kz));
}
function kontaktGeraetVerloren(adr) {
  const kz = lies("geraet_kuerzel", {})[adr], v = lies("verloren_v", null);
  return !!(kz && v && Array.isArray(v.l) && v.l.includes(kz));
}
setTimeout(() => {
  try {
    { const gk0 = lies("geraet_kuerzel", {}); for (const e of nachrichten) if (e && e.art === "offcode" && e.code && e.r === "ein" && !gk0[e.wer]) geraetCodeUebernehmen(e.code, e.wer).catch(() => {}); }
    const s = lies("offcode_still", {}); for (const a of Object.keys(s)) if (s[a] && s[a].c) geraetKuerzelMerken(s[a].c, a);
  } catch (x) {   }
}, 4000);

let neuerKontakt = null;
function adresseAufnehmen(text) {
  const teile = text.slice(PRAEFIX_ADRESSE.length).split(".");
  const adr = (teile[0] || "").toLowerCase();
  const letzt = teile[teile.length - 1] || "";
  const pub = /^04[0-9a-f]{128}$/.test(letzt) ? letzt : "";
  const roh = pub ? teile.slice(1, -1) : teile.slice(1);
  kontaktGs = null;
  if (pub && roh.length && /^GS1[A-Za-z0-9_-]{59}$/.test(roh[roh.length - 1])) { const g = gsLesen(roh.pop()); if (!kontaktFern) kontaktGs = g; }
  const name = decodeURIComponent(roh.join(".") || "").trim().slice(0, 48) || "Ohne Namen";
  if (!/^[0-9a-f]{32}$/.test(adr)) { scanText("Dieser Code ist beschädigt", "fehler"); return; }
  try { adresseUebernehmen(adr, name, pub); } finally { kontaktGs = null; }
}
const PRAEFIX_EINLADUNG = "BVK2.", EINL_DAUER = 2 * 86400000;
let kontaktEinl = "", kontaktGk = "";
function einladungNeu() {
  const id = hex(crypto.getRandomValues(new Uint8Array(8))), j = Date.now(), e = lies("einladungen", {});
  for (const x of Object.keys(e)) { const alt = j - (Number(e[x] && e[x].t) || 0); if (!e[x] || (!e[x].u && alt > 7 * 86400000) || alt > 60 * 86400000) delete e[x]; }
  const ks = Object.keys(e);
  if (ks.length > 40) { ks.sort((a, b) => e[a].t - e[b].t); for (const x of ks.slice(0, ks.length - 40)) delete e[x]; }
  e[id] = { t: j, b: j + EINL_DAUER, u: "" };
  schreib("einladungen", e);
  return PRAEFIX_EINLADUNG + meineAdresse + "." + encodeURIComponent(meinName || "") + "." + meinOeffentlich + "." + id;
}
function einladungAufnehmen(text) {
  const teile = text.slice(PRAEFIX_EINLADUNG.length).split(".");
  const id = String(teile.pop() || "").toLowerCase();
  if (!/^[0-9a-f]{16}$/.test(id) || teile.length < 2) { scanText("Diese Einladung ist beschädigt", "fehler"); melde("Diese Einladung ist beschädigt", "fehler"); return; }
  kontaktEinl = id;
  try { adresseAufnehmen(PRAEFIX_ADRESSE + teile.join(".")); } finally { kontaktEinl = ""; }
}
function einladungPruefen(id, adr) {
  const e = lies("einladungen", {}), x = e[id];
  if (!x) return false;
  if (x.u) return x.u === adr;
  if (Date.now() > (Number(x.b) || 0)) return false;
  x.u = adr; schreib("einladungen", e);
  return true;
}
async function einladungAbgelaufen(d) {
  const ab = lies("einl_abgewiesen", {});
  warteVerwerfen(d.adr);
  const e = ab[d.adr] && Date.now() - ab[d.adr].t < 86400000 ? ab[d.adr] : { n: 0 };
  if (e.v === d.kv || e.n >= 5) return;
  ab[d.adr] = { t: Date.now(), v: d.kv, n: e.n + 1 };
  const ks = Object.keys(ab); if (ks.length > 60) { ks.sort((a, b) => (ab[a].t || 0) - (ab[b].t || 0)); for (const x of ks.slice(0, ks.length - 60)) delete ab[x]; }
  schreib("einl_abgewiesen", ab);
  protokollKurz("Anklopfen ohne gültigen Code abgewiesen");
  try { await ruf("/api/senden", { an: d.adr, code: await paketBauen({ adresse: d.adr, pub: d.pub, name: d.name }, "c", { t: "einl_weg", v: d.kv }) }); } catch (x) {   }
}
function adresseUebernehmen(adr, name, pub) {
  const fern = kontaktFern; kontaktFern = false;
  const offline = kontaktOffline;
  if (adr === meineAdresse) { scanText("Das ist dein eigener Code", "fehler"); if (fern) melde("Das ist dein eigener Code", "fehler"); return; }
  const da = kontakte.find((k) => k.adresse === adr);
  if (da && da.pub === pub && offline && !da.offline) { da.offline = true; schreib("kontakte", kontakte); }
  const gsWar = da && da.pub === pub && kontaktGs && gsDazu(da, kontaktGs);
  if (gsWar) { gsGefragt.delete(da.adresse); if (da.einseitig) { delete da.kv; delete da.klopfT; } schreib("kontakte", kontakte); if (!da.getrennt && !da.einseitig) huelleZustandSenden(da); }
  if (da && da.pub === pub && da.getrennt) {
    delete da.getrennt; da.einseitig = true; delete da.klopfT; delete da.kv; delete da.einl; if (kontaktEinl) da.einl = kontaktEinl; if (kontaktGk) da.gk = kontaktGk; schreib("kontakte", kontakte);
    kontakteZeigen(); verbindenSenden(da); return;
  }
  if (da && da.pub === pub && da.einseitig) {
    delete da.klopfT; delete da.kv; if (kontaktEinl) da.einl = kontaktEinl; if (kontaktGk) da.gk = kontaktGk; schreib("kontakte", kontakte);
    kontakteZeigen(); verbindenSenden(da); return;
  }
  if (gsWar) { const gt = "„" + da.name + "“ " + (gsStand(da) === "ja" ? "persönlich gescannt ✓" : "gescannt ✓ – warten auf Gegenseite"); scanText(gt, "ok"); melde(gt, "ok"); return; }
  if (da && da.pub === pub) { scanText("„" + da.name + "“ hast du schon", "fehler"); if (fern) melde("„" + da.name + "“ hast du schon", "fehler"); return; }
  if (da && da.pub && fern) {
    hinweisFenster("Neuer Schlüssel für „" + da.name + "“", "Dieser Code hat einen anderen Schlüssel als dein Kontakt „" + da.name + "“. Einen neuen Schlüssel übernimmst du nur, wenn ihr euch gegenübersteht und du den Code direkt mit der Kamera scannst.", "fehler");
    return;
  }
  neuerKontakt = { adresse: adr, name, pub, ersetzt: !!da, fern, offline: offline || !!(da && da.offline), einl: kontaktEinl, gs: kontaktGs, gk: kontaktGk };
  const gleichName = !da && kontakte.find((c) => c.adresse !== adr && c.name.trim().toLowerCase() === name.trim().toLowerCase());
  neuerKontakt.altAdr = gleichName ? gleichName.adresse : "";
  let ers = document.querySelector("#neu-ersetzen");
  if (!ers) { ers = document.createElement("label"); ers.id = "neu-ersetzen"; ers.className = "verl-schalter m4-schalter nk-ersetzen";
    ers.innerHTML = '<span></span><input type="checkbox" checked><i class="regler"></i>'; $("#neu-nummer").parentNode.after(ers); }
  ers.classList.toggle("weg", !gleichName);
  if (gleichName) { ers.querySelector("span").textContent = "Neues Handy von „" + gleichName.name + "“ – bisherigen Kontakt ersetzen (Chats und Gruppen ziehen mit)"; ers.querySelector("input").checked = true; }

  kameraStop();
  $("#neu-name").value = name;
  nkRing();
  $("#neu-nummer").textContent = "…";
  sicherheitsnummer(adr, pub).then((n) => { $("#neu-nummer").textContent = nummerMitPruef(n); });
  let warn = document.querySelector("#neu-warn");
  if (!warn) { warn = document.createElement("p"); warn.id = "neu-warn"; warn.className = "nk-warn"; $("#neu-nummer").parentNode.after(warn); }
  warn.classList.toggle("weg", !(da && da.pub));
  if (da && da.pub) {
    warn.textContent = "Achtung: „" + da.name + "“ hatte bisher einen anderen Schlüssel. Nur übernehmen, wenn ihr euch gerade gegenübersteht. Bisherige Nummer: …";
    sicherheitsnummer(adr, da.pub).then((n) => { warn.textContent = warn.textContent.replace(/…$/, nummerMitPruef(n)); });
  }
  $("#f-kon").textContent = "";
  zeigeBereich("kon");
  $("#neu-kontakt-box").classList.remove("weg");
  setTimeout(konKnoepfeZeigen, 0);
}
$("#b-kon-ok").onclick = () => {
  if (!neuerKontakt) return;
  const ersetzt = neuerKontakt.altAdr && document.querySelector("#neu-ersetzen input") && document.querySelector("#neu-ersetzen input").checked ? kontakte.find((k) => k.adresse === neuerKontakt.altAdr) : null;
  const name = ersetzt ? ersetzt.name : freierName($("#neu-name").value.trim().slice(0, 48) || "Ohne Namen", neuerKontakt.adresse);
  kontakte = kontakte.filter((k) => k.adresse !== neuerKontakt.adresse && k !== ersetzt);
  const neu = { adresse: neuerKontakt.adresse, name, pub: neuerKontakt.pub };
  if (ersetzt) kontaktErsetzen(ersetzt, neu);
  if (neuerKontakt.offline) neu.offline = true;
  if (neu.pub) neu.einseitig = true;
  if (neuerKontakt.gs && neu.pub) gsDazu(neu, neuerKontakt.gs);
  if (neuerKontakt.gk) neu.gk = neuerKontakt.gk;
  if (neuerKontakt.einl) neu.einl = neuerKontakt.einl;
  kontakte.push(neu);
  kontakte.sort(nachNamen);
  schreib("kontakte", kontakte);
  klopferWeg(neu.adresse);
  if (neuerKontakt.ersetzt) melde("„" + name + "“ aufgefrischt ✓", "ok");
  else nachScanFragen(neu.adresse);
  neuerKontakt = null;
  konBoxenZu();
  kontakteZeigen();
  warteNochmal = true; postHolen(true);
};
$("#b-kon-abbruch").onclick = () => { neuerKontakt = null; konBoxenZu(); };
function konBoxenZu() {
  $("#neu-kontakt-box").classList.add("weg");
  konKnoepfeZeigen();
}
function nkRing() { $("#nk-ring").textContent = anfangsZeichen($("#neu-name").value); }
$("#neu-name").addEventListener("input", nkRing);
$("#neu-kontakt-box").addEventListener("click", (ev) => { if (ev.target === $("#neu-kontakt-box")) $("#b-kon-abbruch").click(); });
$("#m-code").onclick = meinCodeZeigen;
function meinCodeZeigen() {
  $("#mein-voll").classList.remove("fremd"); document.querySelector("#mein-voll .mein-kopf h2").textContent = "Mein Code";
  qrTagSetzen(qrStandard());
  qrMalen(meinCodeText(), "#kon-leinwand");
  $("#mein-name").textContent = meinName || "(noch ohne Namen)";
  $("#mein-nummer").textContent = "…";
  sicherheitsnummer(meineAdresse, meinOeffentlich).then((n) => { $("#mein-nummer").textContent = nummerMitPruef(n); });
  $("#mein-voll").classList.remove("weg");
  clearInterval(gsUhr);
  gsUhr = setInterval(() => { const v = $("#mein-voll"); if (v.classList.contains("weg") || v.classList.contains("fremd")) { clearInterval(gsUhr); return; } if (!document.hidden) qrMalen(meinCodeText(), "#kon-leinwand"); }, GS_WECHSEL);
}
var gsUhr = 0;
$("#b-mein-zu").onclick = () => { teileStopp("#kon-leinwand"); $("#mein-voll").classList.add("weg"); };

function kontakteZeigen() {
  if (typeof konKnoepfeZeigen === "function") setTimeout(konKnoepfeZeigen, 0);
  { const b = document.getElementById("b-kon-an-geraet"); if (b) b.classList.toggle("weg", !meinOffline() || !geraetKontakte().length); }
  const box = $("#kontaktliste");
  box.textContent = "";
  $("#kon-suche-feld").classList.toggle("weg", !kontakte.length);
  if (!kontakte.length) {
    const p = document.createElement("p");
    p.className = "hinweis";
    p.textContent = "Noch keine Kontakte. Zeigt euch gegenseitig eure Codes und scannt sie über das Plus unten rechts.";
    box.appendChild(p);
    return;
  }
  const q = $("#kon-suche").value.trim().toLowerCase();
  const liste = kontakte.filter((k) => k.name.toLowerCase().includes(q)).sort(nachNamen);
  if (!liste.length) {
    const p = document.createElement("p");
    p.className = "hinweis kon-nichts";
    p.textContent = "Kein Kontakt mit „" + $("#kon-suche").value.trim() + "“";
    box.appendChild(p);
    return;
  }
  let letzter = "", nr = 0;
  {
    const z = document.createElement("div"); z.className = "kon-anzahl";
    z.textContent = q ? liste.length + " von " + kontakte.length : kontakte.length + (kontakte.length === 1 ? " Kontakt" : " Kontakte");
    box.appendChild(z);
  }
  for (const k of liste) {
    const bu = konBuchstabe(k.name);
    if (bu !== letzter) {
      const u = document.createElement("div"); u.className = "kon-buchstabe"; u.textContent = bu;
      box.appendChild(u); letzter = bu;
    }
    const zeile = document.createElement("button");
    zeile.type = "button"; zeile.className = "kon-zeile"; zeile.setAttribute("aria-expanded", "false");
    const streifen = nr++ % 2 === 1;
    zeile.classList.toggle("streifen", streifen);
    const n = document.createElement("span"); n.className = "kon-name"; konMarkiert(n, k.name, q);
    if (k.offline && istOfflineKurier()) {
      const o = document.createElement("i"); o.className = "kon-offline"; o.title = "Kontakt mit OFFK3Y-Gerät"; o.setAttribute("aria-label", "Kontakt mit OFFK3Y-Gerät");
      o.appendChild(qrSymbol()); n.insertBefore(o, n.firstChild);
    }
    if (!k.pub) { const z = document.createElement("i"); z.className = "kon-ohne"; z.title = "Nur über das OFFK3Y-Gerät erreichbar"; z.textContent = "○"; n.appendChild(z); }
    const pf = document.createElement("i"); pf.className = "kon-pfeil"; pf.setAttribute("aria-hidden", "true");
    zeile.appendChild(n);
    if (k.ueber) { const m = document.createElement("i"); m.className = "kon-ungeprueft"; m.textContent = "über " + k.ueber; zeile.appendChild(m); }
    zeile.appendChild(pf);

    langDruck(zeile, (x, y) => konAuswahl ? null : druckMenue(x, y, [
      { text: "Chat öffnen", symbol: symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), tun: () => chatOeffnen(k.adresse) },
      { text: "Kontakt weitergeben", symbol: weiterSymbol(), tun: () => vorstellenStarten(k) },
      { text: "Umbenennen", symbol: stiftSymbol(), tun: () => window.kontaktUmbenennenFenster(k) },
      beitraegePunkt(k.adresse),
      sperrMenuePunkt(k.adresse),
      { text: "Kontakt löschen", symbol: muellSymbol(), rot: true, tun: () => konAuswahlAn(k.adresse) }
    ]));
    if (konAuswahl) zeile.classList.toggle("gewaehlt", konAuswahl.has(k.adresse));
    zeile.onclick = () => (konAuswahl ? konAuswahlTippen(k.adresse, zeile) : kontaktZu(k.adresse) ? zuHinweis(k.adresse) : window.kontaktFenster(k.adresse));
    if (kontaktZu(k.adresse)) { zeile.classList.add("zu"); const zz = document.createElement("i"); zz.className = "zu-text"; zz.textContent = "gesperrt"; n.appendChild(zz); }
    box.appendChild(zeile);
  }
}
$("#kon-suche").oninput = () => kontakteZeigen();
var konAuswahl = null;
function konAuswahlZeigen() {
  const n = konAuswahl ? konAuswahl.size : 0;
  $("#kon-auswahl-zahl").innerHTML = "<b>" + n + "</b><span>ausgewählt</span>";
  $("#b-kon-auswahl-weg").disabled = n === 0;
  $("#b-kon-auswahl-weg").textContent = "Löschen";
  $("#b-kon-auswahl-alle").textContent = n && n === kontakte.length ? "Keine" : "Alle";
  $("#kontaktliste").classList.toggle("auswahl-an", !!konAuswahl);
  konKnoepfeZeigen();
}
function konAuswahlAn(adr) {
  konAuswahl = new Set(typeof adr === "string" ? [adr] : []);
  if (bereich !== "kon") $("#d-kon").click();
  kontakteZeigen(); konAuswahlZeigen();
}
$("#b-kon-auswahl-alle").onclick = () => {
  if (!konAuswahl) return;
  konAuswahl = konAuswahl.size === kontakte.length ? new Set() : new Set(kontakte.map((k) => k.adresse));
  kontakteZeigen(); konAuswahlZeigen();
};
function konAuswahlAus() { if (!konAuswahl) return; konAuswahl = null; kontakteZeigen(); konAuswahlZeigen(); }
function konAuswahlTippen(schl, zeile) {
  if (konAuswahl.has(schl)) konAuswahl.delete(schl); else konAuswahl.add(schl);
  zeile.classList.toggle("gewaehlt", konAuswahl.has(schl));
  konAuswahlZeigen();
}
$("#b-kon-auswahl-nein").onclick = konAuswahlAus;
$("#b-kon-auswahl-weg").onclick = async () => {
  const n = konAuswahl ? konAuswahl.size : 0;
  if (!n) return;
  if (!await bestaetigen(n === 1 ? "1 Kontakt löschen?" : n + " Kontakte löschen?", "Ihre Chats werden mit gelöscht.")) return;
  const weg = konAuswahl;
  const melden = kontakte.filter((k) => weg.has(k.adresse) && k.pub && !k.einseitig && !k.getrennt && !istGesperrt(k.adresse));
  kontakte = kontakte.filter((k) => !weg.has(k.adresse));
  kontaktWegMelden(melden);
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((x) => !weg.has(x.wer)); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); }
  schreib("kontakte", kontakte);
  speichern();
  tonAufraeumen();
  chatListeZeigen();
  konAuswahl = null;
  kontakteZeigen();
  konAuswahlZeigen();
};
async function kontaktWegMelden(liste) {
  for (const k of liste) {
    try { await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "c", { t: "geloescht" }), still: true }); } catch (x) {   }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
}
function konKnoepfeZeigen() {
  $("#b-kon-plus").classList.toggle("weg", !!konAuswahl || !$("#neu-kontakt-box").classList.contains("weg"));
  $("#kon-auswahl-leiste").classList.toggle("weg", !konAuswahl);
}
$("#chat-suche").oninput = () => chatListeZeigen();
$("#chat-suche").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
$("#chat-suche").addEventListener("focus", () => chatListeZeigen());
$("#chat-suche").addEventListener("blur", () => setTimeout(() => {
  if (bereich === "chats" && document.activeElement !== $("#chat-suche") && !$("#chat-suche").value.trim()) chatListeZeigen();
}, 350));

function merken(e) {
  if (!e.id) { const belegt = new Set(nachrichten.map((x) => x && x.id)); let id; do { id = "n" + Date.now() + Math.floor(Math.random() * 1000); } while (belegt.has(id)); e.id = id; }
  nachrichten.push(e);
  if (nachrichten.length > NACHRICHTEN_MAX) {
    let zuviel = nachrichten.length - NACHRICHTEN_MAX;
    const behalten = nachrichten.filter((x) => systemChat(x.wer) || zuviel-- <= 0);
    const bleibt = new Set(behalten);
    chatZuletztMerken(nachrichten.filter((x) => !bleibt.has(x))); nachrichten = behalten;
    tonAufraeumen();
  }
  return e;
}
function speicherAn() { return lies("chats_speichern", true) !== false; }
let chatsSpeichern = speicherAn();
function speichern() { nachrichtenSchreiben(speicherAn() ? nachrichten : nachrichten.filter((e) => systemChat(e.wer))); zahlZeigen(); }
function speicherHinweis() {
  const h = $("#m-speichern-hinweis"); if (!h) return;
  h.textContent = chatsSpeichern ? "Gespeicherte Nachrichten löschen sich nach 10 Tagen."
    : "Nachrichten werden nicht gespeichert – sobald OFFK3Y geschlossen ist, sind sie weg.";
  $("#m-qrypto-hinweis").classList.toggle("weg", !meinOffline());
}
function chatZuletztMerken(weg) {
  if (!weg.length) return;
  const z = lies("chat_zuletzt", {});
  for (const e of weg) {
    if (!e || systemChat(e.wer) || e.wer === CHAT_MEHRERE) continue;
    if (!z[e.wer] || z[e.wer].t < e.t) z[e.wer] = { t: e.t, a: e.art === "geheim" ? "geheim" : "text" };
  }
  schreib("chat_zuletzt", z);
}
function chatZuletztWeg(adressen) {
  const z = lies("chat_zuletzt", {}); let anders = false;
  for (const a of adressen) if (z[a]) { delete z[a]; anders = true; }
  if (anders) schreib("chat_zuletzt", z);
}
function abgelaufeneWeg() {
  const grenze = Date.now() - QRYPTO_MS, grenzeNormal = Date.now() - NORMAL_MS;
  const vorher = nachrichten.length;
  const bleibt = (e) => systemChat(e.wer) || (e.art === "offcode" ? e.t >= Date.now() - 86400000
    : e.art === "geheim" ? e.t >= grenze : e.t >= grenzeNormal);
  chatZuletztMerken(nachrichten.filter((e) => !bleibt(e)));
  nachrichten = nachrichten.filter(bleibt);
  if (nachrichten.length === vorher) return;
  speichern();
  tonAufraeumen();
  if (vollEintrag && !nachrichten.includes(vollEintrag)) vollSchliessen();
  chatListeZeigen();
  if (offenerChat && !$("#t-chat").classList.contains("weg")) blasenZeigen();
}
function nameVon(adr, gadr) {
  if (adr === CHAT_SERVER) return "SERVER";
  if (adr === CHAT_KAUF) return "BESTELLUNGEN";
  if (adr === CHAT_SUPPORT) return "SUPPORT";
  if (adr === CHAT_PROBLEM) return "PROBLEME";
  if (adr === CHAT_BV) return "OFFK3Y";
  if (adr === CHAT_MEHRERE) return "An " + mehrereAn.length + " Kontakte";
  if (istGruppe(adr)) { const g = gruppeVon(adr); return g ? g.name : "Gruppe"; }
  const k = kontakte.find((x) => x.adresse === adr);
  if (k) return k.name;
  const g = gruppeVon(gadr);
  return g ? unbekanntName(g, adr) : "Unbekannt";
}
function unbekanntName(g, adr) {
  g.unb = g.unb || {};
  if (!g.unb[adr]) { g.unb[adr] = Object.keys(g.unb).reduce((m, a) => Math.max(m, g.unb[a] || 0), 0) + 1; schreib("gruppen", gruppen); }
  return "Unbekannt " + g.unb[adr];
}
function zeitText(ms) {
  const d = new Date(ms), z = (n) => String(n).padStart(2, "0");
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const tag = new Date(d); tag.setHours(0, 0, 0, 0);
  const uhr = window.uhrzeitHM(d);
  if (tag.getTime() === heute.getTime()) return uhr;
  return z(d.getDate()) + "." + z(d.getMonth() + 1) + ". " + uhr;
}
function vorschauText(e) {
  if (e.art === "geheim") return "Codec-Nachricht";
  if (e.art === "hinweis") return e.text ? e.text + (e.tx ? " – " + e.tx : "") : (e.r === "aus" ? "Du: " : "") + (e.tx || "");
  if (e.art === "spiel") return e.text || "";
  if (e.art === "sprache") return (e.r === "aus" ? "Du: " : e.von ? nameVon(e.von, e.wer) + ": " : "") + "Sprachnachricht " + dauerText(e.d);
  if (e.art === "offcode") return e.r === "aus" ? "Du: Kontakt fürs OFFK3Y-Gerät gesendet" : "Kontakt fürs OFFK3Y-Gerät";
  if (e.art === "video") return (e.r === "aus" ? "Du: " : e.von ? nameVon(e.von, e.wer) + ": " : "") + "🎥 Video " + dauerText(e.d) + (e.text ? " – " + e.text : "");
  if (e.art === "bild") return (e.r === "aus" ? "Du: " : e.von ? nameVon(e.von, e.wer) + ": " : "") + (e.tarn && window.tarnFotoText ? window.tarnFotoText(e) : "📷 Foto" + (e.text ? " – " + e.text : ""));
  if (e.verdeckt) return (e.r === "aus" ? "Du: " : e.von ? nameVon(e.von, e.wer) + ": " : "") + (window.tarnVorschau ? window.tarnVorschau(e.text || "", e.mid || "") : "🔒 Verdeckte Nachricht");
  return (e.r === "aus" ? "Du: " : e.von ? nameVon(e.von, e.wer) + ": " : "") + (e.text || "");
}
function uhrText(ms) { return window.uhrzeitHM(new Date(ms)); }
function tagText(ms) {
  const d = new Date(ms), h = new Date(); h.setHours(0, 0, 0, 0);
  const t = new Date(d); t.setHours(0, 0, 0, 0);
  const diff = Math.round((h - t) / 86400000);
  const wt = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][d.getDay()];
  if (diff <= 0) return "Heute";
  if (diff === 1) return "Gestern";
  if (diff < 7) return wt;
  return wt + ", " + String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ".";
}
function chatListeZeigen() {
  const box = $("#chat-liste");
  box.textContent = "";
  const nach = new Map();
  for (const e of nachrichten) {
    const d = nach.get(e.wer) || { letzte: null, neu: 0 };
    if (!d.letzte || e.t >= d.letzte.t) d.letzte = e;
    if (e.neu) d.neu++;
    nach.set(e.wer, d);
  }
  {
    const z = lies("chat_zuletzt", {});
    for (const a of Object.keys(z)) {
      if (nach.has(a) || !z[a]) continue;
      if (istGruppe(a) ? !gruppeVon(a) : !kontakte.some((k) => k.adresse === a)) continue;
      nach.set(a, { letzte: { wer: a, t: z[a].t, r: "", art: "leer", leerArt: z[a].a }, neu: 0 });
    }
  }
  for (const g of gruppen) {
    const a = "g:" + g.id;
    if (!nach.has(a)) nach.set(a, { letzte: { wer: a, t: g.t || 0, r: "", art: "leer", leerArt: "gruppe" }, neu: 0 });
  }
  const reihen = [...nach.entries()].sort((a, b) => b[1].letzte.t - a[1].letzte.t);
  $("#chats-leer").textContent = reihen.length ? ""
    : kontakte.length ? "Noch keine Nachrichten. Tipp unten auf das Plus und such dir jemanden aus."
    : "Noch niemand da. Tipp unten auf das Plus und nimm deinen ersten Kontakt auf.";
  const ohneChat = kontakte.filter((k) => k.pub && !k.getrennt && !nach.has(k.adresse) && !kontaktZu(k.adresse))
    .sort((a, b) => nameVon(a.adresse).localeCompare(nameVon(b.adresse), "de"));
  $("#chat-suche-feld").classList.toggle("weg", reihen.length === 0 && ohneChat.length === 0);
  const q = $("#chat-suche").value.trim().toLowerCase();
  const sucht = !chatAuswahl && (!!q || document.activeElement === $("#chat-suche"));
  const treffer = q ? reihen.filter(([adr]) => nameVon(adr).toLowerCase().includes(q)) : reihen;
  const kTreffer = !sucht ? [] : q ? ohneChat.filter((k) => nameVon(k.adresse).toLowerCase().includes(q)) : ohneChat;
  $("#chats-leer").classList.toggle("weg", reihen.length > 0 || kTreffer.length > 0);
  if (q && !treffer.length && !kTreffer.length) {
    const p = document.createElement("p");
    p.className = "hinweis kon-nichts";
    p.textContent = "Kein Chat mit „" + $("#chat-suche").value.trim() + "“";
    box.appendChild(p);
  }
  let nr = 0, tagVorher = "";
  for (const [adr, d] of treffer) {
    const tag = tagText(d.letzte.t);
    if (tag !== tagVorher) { const u = document.createElement("div"); u.className = "verl-tag"; u.textContent = tag; box.appendChild(u); tagVorher = tag; }
    const z = document.createElement("button");
    z.type = "button"; z.className = "kon-zeile chat-zeile" + (nr++ % 2 === 1 ? " streifen" : "") + (d.neu ? " neu" : "");
    z.dataset.adr = adr;
    z.dataset.t = String(d.letzte.t || 0);
    { const tz = torZeichen(adr); if (tz) z.dataset.tor = tz; }
    if (z.dataset.tor && d.neu) {
      const gross = torGross || (torGross = new Set());
      if (!gross.has(adr) && !$("#t-chats").classList.contains("weg")) { gross.add(adr); z.classList.add("tor-waechst"); }
    } else if (torGross) torGross.delete(adr);
    const raus = d.letzte.r === "aus";
    const p = document.createElement("span"); p.className = "chat-pfeil " + (raus ? "aus" : "ein") + (d.letzte.art === "leer" ? " leer" : "");
    p.appendChild(pfeilSymbol(raus));
    const m = document.createElement("span"); m.className = "chat-text";
    const n = document.createElement("b");
    if (q) konMarkiert(n, nameVon(adr), q); else n.textContent = nameVon(adr);
    const v = document.createElement("span"); v.className = "chat-unter";
    if (d.letzte.art === "leer") {
      v.classList.add("chat-leer");
      v.appendChild(document.createTextNode(d.letzte.leerArt === "geheim" ? "leer – Codec-Nachrichten nach 48 Std. gelöscht" : d.letzte.leerArt === "gruppe" ? "Noch keine Nachrichten" : "leer – Nachrichten nach 10 Tagen gelöscht"));
    } else {
    if (d.letzte.art === "geheim") v.appendChild(schlossSymbol("13"));
    if (d.letzte.art === "sprache") {
      if (d.letzte.r === "aus") v.appendChild(document.createTextNode("Du: "));
      const m = mikroSymbol("13"); m.classList.add("mikro-klein"); v.appendChild(m);
      v.appendChild(document.createTextNode("Sprachnachricht " + dauerText(d.letzte.d)));
    } else
    v.appendChild(document.createTextNode(vorschauText(d.letzte)));
    }
    m.appendChild(n); m.appendChild(v);
    const r = document.createElement("span"); r.className = "chat-rechts";
    const t = document.createElement("span"); t.className = "chat-zeit"; t.textContent = uhrText(d.letzte.t);
    r.appendChild(t);
    if (d.neu) { const c = document.createElement("i"); c.className = "chat-zahl"; c.textContent = String(d.neu); r.appendChild(c); }
    z.appendChild(p); z.appendChild(m); z.appendChild(r);
    if (adminChat(adr)) z.classList.add("chat-server"); else if (adr === CHAT_BV) z.classList.add("chat-bv");
    if (chatAuswahl) { z.classList.toggle("gewaehlt", chatAuswahl.has(adr)); z.classList.toggle("nicht-waehlbar", systemChat(adr)); }
    z.onclick = () => (chatAuswahl ? chatAuswahlTippen(adr, z) : chatTippen(adr));
    if (!istGruppe(adr) && kontaktZu(adr)) { z.classList.add("zu"); const zz = document.createElement("i"); zz.className = "zu-text"; zz.textContent = "gesperrt"; n.appendChild(zz); }
    langDruck(z, (x, y) => (chatAuswahl ? null : chatMenue(adr, x, y)));
    box.appendChild(z);
  }
  if (kTreffer.length) {
    { const t = document.createElement("div"); t.className = "chat-kon-titel"; t.textContent = "Kontakte"; box.appendChild(t); }
    if (treffer.length) { const s = document.createElement("div"); s.className = "chat-kon-strich"; box.appendChild(s); }
    for (const k of kTreffer) {
      const z = document.createElement("button");
      z.type = "button"; z.className = "kon-zeile chat-zeile chat-ohne" + (nr++ % 2 === 1 ? " streifen" : "");
      z.dataset.adr = k.adresse;
      const m = document.createElement("span"); m.className = "chat-text";
      const n = document.createElement("b");
      if (q) konMarkiert(n, nameVon(k.adresse), q); else n.textContent = nameVon(k.adresse);
      const v = document.createElement("span"); v.className = "chat-unter chat-leer"; v.textContent = "Noch kein Chat";
      m.appendChild(n); m.appendChild(v); z.appendChild(m);
      z.onclick = () => chatTippen(k.adresse);
      box.appendChild(z);
    }
  }
  box.classList.toggle("auswahl-an", !!chatAuswahl);
  zahlZeigen();
}
function zahlZeigen() {
  const z = $("#dock-zahl"), n = nachrichten.filter((e) => e.neu).length;
  z.textContent = String(n);
  z.classList.toggle("leer", n === 0);
  const o = $("#oeff-zahl"), m = oeffentlich.reduce((s, e) => s + (!e.neu ? 0 : Math.max(1, e.nw ? (e.nw.rx || 0) + (e.nw.km || 0) : 0)), 0);
  if (o) { o.textContent = String(m); o.classList.toggle("leer", m === 0); }
}
function beitraegeAus(adr) { const k = kontakte.find((x) => x.adresse === adr); return !!(k && k.ba); }
function beitraegeSymbol(aus) {
  const auge = ["M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6"];
  return symbolSvg(aus ? auge : auge.concat(["M4 4l16 16"]), "20");
}
function beitraegeUmschalten(adr) {
  const k = kontakte.find((x) => x.adresse === adr); if (!k) return;
  if (k.ba) delete k.ba; else k.ba = true;
  schreib("kontakte", kontakte);
  try { oeffListeZeigen(); zahlZeigen(); } catch (x) {   }
  melde(k.ba ? "Beiträge von „" + k.name + "“ ausgeschaltet" : "Beiträge von „" + k.name + "“ wieder eingeschaltet", "ok");
}
function beitraegePunkt(adr) {
  const aus = beitraegeAus(adr);
  return { text: aus ? "Beiträge einschalten" : "Beiträge ausschalten", symbol: beitraegeSymbol(aus), tun: () => beitraegeUmschalten(adr) };
}
window.beitraegeAus = beitraegeAus; window.beitraegeSymbol = beitraegeSymbol; window.beitraegeUmschalten = beitraegeUmschalten; window.beitraegePunkt = beitraegePunkt;
function oeffAufraeumen() {
  const grenze = Date.now() - OEFF_MS, vorher = oeffentlich.length;
  let weg = null; try { weg = loeschMerkliste(); } catch (x) {   }
  oeffentlich = oeffentlich.filter((e) => e.t >= grenze && (e.von === "ich" || (kontakte.some((k) => k.adresse === e.von) && !beitraegeAus(e.von) && !(weg && e.mid && weg[e.mid] && weg[e.mid].a === e.von))));
  if (oeffentlich.length !== vorher) schreib("oeffentlich", oeffentlich);
}
window.addEventListener("storage", (ev) => {
  if (ev.key !== "bvk_oeffentlich" || ev.newValue === null || (window.tresor && window.tresor.betrifft("oeffentlich"))) return;
  try { const neu = JSON.parse(ev.newValue); if (Array.isArray(neu)) { oeffentlich = neu; oeffListeZeigen(); zahlZeigen(); } } catch (x) {   }
});
function restStunden(t) { return Math.max(0, Math.ceil((t + OEFF_MS - Date.now()) / 3600000)); }
function oeffListeZeigen() {
  oeffAufraeumen();
  naBereinigen();
  const box = $("#oeff-liste"); box.textContent = "";
  const liste = oeffentlich.slice().sort((a, b) => (b.akt || b.t) - (a.akt || a.t));
  $("#oeff-leer").textContent = liste.length ? "" : "Noch keine öffentlichen Beiträge. Was deine Kontakte öffentlich machen, steht 24 Stunden hier.";
  for (const e of liste) {
    const c = document.createElement("div"); c.className = "oeff-post" + (oeffIstNeu(e) ? " neu" : "");
    const name = e.von === "ich" ? "Du" : nameVon(e.von);
    c.appendChild(lebensuhr(name, e.von === "ich" ? meineAdresse : e.von, e.t));
    const r = document.createElement("div"); r.className = "oeff-rechts";
    const k = document.createElement("div"); k.className = "oeff-kopf";
    const n = document.createElement("b"); n.textContent = name; if (e.von !== "ich") n.style.color = kontaktFarbe(e.von);
    const z = document.createElement("small"); z.textContent = vorText(e.t) + " · noch " + restStunden(e.t) + " Std.";
    k.appendChild(n); k.appendChild(z);
    if (oeffIstNeu(e)) { const p = document.createElement("span"); p.className = "oeff-neu"; p.textContent = "NEU"; k.appendChild(p); }
    r.appendChild(k);
    if (e.bild) {
      c.classList.add("mit-foto");
      const reihe = document.createElement("div"); reihe.className = "oeff-foto-reihe"; r.appendChild(reihe);
      if (window.fotoOeff) window.fotoOeff(reihe, e);
      const tx = document.createElement("p"); tx.className = "oeff-t" + (e.text ? "" : " nur-klein"); tx.textContent = e.text || (e.video ? "Video" : "Foto"); reihe.appendChild(tx);
      tx.addEventListener("click", (ev) => { const f = reihe.querySelector(".oeff-foto"); if (c.classList.contains("gross") && f) { ev.stopPropagation(); f.click(); } });
    } else if (e.text != null) {
      const tx = document.createElement("p"); tx.className = "oeff-t"; tx.textContent = e.text; r.appendChild(tx);
    } else {
      const q = document.createElement("button"); q.type = "button"; q.className = "oeff-qr";
      const bild = document.createElement("span"); bild.className = "oeff-qr-bild"; q.appendChild(bild);
      q.appendChild(document.createTextNode("QR-Code – antippen"));
      q.onclick = () => oeffZeigen(e);
      r.appendChild(q);
    }
    if (e.mid) {
      const rz = reaktChips(oeffZahlen(e), meineReakt(e.rx), (em) => reagieren(e, em, "oeff"));
      if (rz) r.appendChild(rz);
    }
    if (e.von === "ich" && e.na && e.na.length) r.appendChild(oeffNicht(e));
    c.appendChild(r);
    box.appendChild(c);
  }
  if (bereich === "oeff" && oeffentlich.some((e) => e.neu && e.text != null)) {
    oeffentlich.forEach((e) => { if (e.text != null && e.neu) { oeffNeuSicht.add(e.id); e.neu = false; } }); schreib("oeffentlich", oeffentlich);
  }
  zahlZeigen();
}
const REAKTIONEN = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
const KONTAKT_FARBEN = ["#ff6b8a", "#4fc3ff", "#ffd23f", "#5ee38a", "#ff9640", "#c6ff5c", "#ff5ce1", "#3ee0d0"];
function neueMid() { return hex(crypto.getRandomValues(new Uint8Array(8))); }
function vorText(t) { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "gerade eben" : m < 60 ? "vor " + m + " Min." : "vor " + Math.round(m / 60) + " Std."; }
function kontaktFarbe(adr) { let h = 0; for (const c of String(adr || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return KONTAKT_FARBEN[h % KONTAKT_FARBEN.length]; }
function lebensuhr(name, adr, t) {
  const a = document.createElement("span"); a.className = "oeff-ava";
  const farbe = adr === meineAdresse ? "#3cc4f5" : kontaktFarbe(adr);
  a.style.background = "radial-gradient(circle at 35% 30%, rgba(255,255,255,.35), transparent 55%), " + farbe;
  a.style.color = "#0a1720";
  a.textContent = (name || "?").trim().charAt(0).toUpperCase() || "?";
  const u = 2 * Math.PI * 23, anteil = Math.max(0, Math.min(1, (t + OEFF_MS - Date.now()) / OEFF_MS));
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 50 50"); s.setAttribute("class", "oeff-ring"); s.setAttribute("aria-hidden", "true");
  const k1 = document.createElementNS(ns, "circle"); k1.setAttribute("cx", "25"); k1.setAttribute("cy", "25"); k1.setAttribute("r", "23"); k1.setAttribute("class", "ring-grund");
  const k2 = document.createElementNS(ns, "circle"); k2.setAttribute("cx", "25"); k2.setAttribute("cy", "25"); k2.setAttribute("r", "23"); k2.setAttribute("class", "ring-rest");
  k2.setAttribute("stroke-dasharray", (u * anteil).toFixed(1) + " " + u.toFixed(1)); k2.setAttribute("transform", "rotate(-90 25 25)");
  k2.style.stroke = farbe; k2.style.webkitFilter = k2.style.filter = "drop-shadow(0 0 3px " + farbe + ")";
  s.appendChild(k1); s.appendChild(k2); a.appendChild(s);
  return a;
}
function meineReakt(rx) { return rx && rx[meineAdresse] ? rx[meineAdresse] : ""; }
function reaktZahlen(rx) { const z = {}; if (rx) for (const k of Object.keys(rx)) if (rx[k]) z[rx[k]] = (z[rx[k]] || 0) + 1; return z; }
function oeffZahlen(e) {
  if (e.von === "ich") return reaktZahlen(e.rx);
  const z = Object.assign({}, e.zahl || {}), m = meineReakt(e.rx);
  if (m && !(z[m] > 0)) z[m] = 1;
  return z;
}
function reaktChips(zahlen, mein, tun, plus, wer) {
  const arten = REAKTIONEN.filter((em) => zahlen[em] > 0);
  if (!arten.length && !plus) return null;
  const l = document.createElement("div"); l.className = "reakt-chips";
  for (const em of wer ? [] : arten) {
    const c = document.createElement("button"); c.type = "button"; c.className = "reakt-chip" + (mein === em ? " mein" : "");
    c.textContent = em + (zahlen[em] > 1 ? " " + zahlen[em] : "");
    c.onclick = (ev) => { ev.stopPropagation(); tun(em); };
    l.appendChild(c);
  }
  if (wer && arten.length) l.appendChild(reaktWerKnopf(zahlen, wer, "reakt-chip reakt-wer-knopf"));
  if (plus) {
    const p = document.createElement("button"); p.type = "button"; p.className = "reakt-chip plus"; p.setAttribute("aria-label", "Reagieren"); p.textContent = "+";
    p.onclick = (ev) => { ev.stopPropagation(); const r = p.getBoundingClientRect(); druckMenue(r.left + r.width / 2, r.bottom, [], { mein, tun }); };
    l.appendChild(p);
  }
  return l;
}
function reaktName(adr) {
  if (adr === meineAdresse) return "Du";
  const k = kontakte.find((x) => x.adresse === adr);
  return k && k.name ? k.name : "Unbekannt";
}
function reaktWerChat(e) {
  const rx = e.rx || {}, gr = istGruppe(e.wer) ? e.wer : null;
  return Object.keys(rx).filter((a) => REAKTIONEN.indexOf(rx[a]) >= 0).map((a) => ({ em: rx[a], name: gr && a !== meineAdresse ? nameVon(a, gr) : reaktName(a) }));
}
function reaktWerOeff(e) {
  if (e.von === "ich") return reaktWerChat(e);
  if (e.rxw) {
    const w = Object.assign({}, e.rxw), mein = meineReakt(e.rx);
    if (mein) w[meineAdresse] = mein; else delete w[meineAdresse];
    return Object.keys(w).map((a) => ({ em: w[a], name: reaktName(a) }));
  }
  const z = oeffZahlen(e), mein = meineReakt(e.rx), l = [];
  for (const em of REAKTIONEN) {
    let n = z[em] || 0;
    if (mein === em && n > 0) { l.push({ em, name: "Du" }); n--; }
    for (let i = 0; i < n; i++) l.push({ em, name: "Unbekannt" });
  }
  return l;
}
function kommentarSymbol() { return symbolSvg(["M20 14.5a2 2 0 0 1-2 2H9.5L5 20v-3.5H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"], "20"); }
function reaktWerKnopf(zahlen, wer, klasse, komm) {
  const k = document.createElement("button"); k.type = "button"; k.className = klasse + " rw-stapel";
  k.setAttribute("aria-label", "Wer hat reagiert");
  const oben = REAKTIONEN.filter((em) => zahlen[em] > 0).sort((a, b) => zahlen[b] - zahlen[a] || REAKTIONEN.indexOf(a) - REAKTIONEN.indexOf(b)).slice(0, 3);
  const st = document.createElement("span"); st.className = "rw-kreise";
  for (const em of oben) { const i = document.createElement("i"); i.textContent = em; st.appendChild(i); }
  const n = document.createElement("span"); n.className = "rw-zahl"; n.textContent = String(REAKTIONEN.reduce((s, em) => s + (zahlen[em] || 0), 0));
  if (oben.length) k.append(st, n);
  const kl = komm ? komm() : [];
  if (kl.length) { const b = document.createElement("span"); b.className = "rw-komm"; b.appendChild(kommentarSymbol()); b.appendChild(document.createTextNode(String(kl.length))); k.appendChild(b); }
  k.onclick = (ev) => { ev.stopPropagation(); reaktWerZeigen(wer(), komm ? komm() : []); };
  return k;
}
function reaktWerZeigen(liste, komm) {
  const alt = document.getElementById("reakt-wer"); if (alt) alt.remove();
  const o = document.createElement("div"); o.id = "reakt-wer"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Wer hat reagiert");
  const b = document.createElement("div"); b.className = "rw-box";
  const h = document.createElement("h3"); h.textContent = liste.length === 1 ? "1 Reaktion" : liste.length + " Reaktionen"; if (liste.length || !(komm && komm.length)) b.appendChild(h);
  const rang = (x) => (x.name === "Du" ? 0 : x.name === "Unbekannt" ? 2 : 1);
  liste.slice().sort((a, c) => REAKTIONEN.indexOf(a.em) - REAKTIONEN.indexOf(c.em) || rang(a) - rang(c) || a.name.localeCompare(c.name, "de")).forEach((x) => {
    const z = document.createElement("div"); z.className = "rw-zeile" + (x.name === "Unbekannt" ? " unbekannt" : "");
    const e = document.createElement("span"); e.className = "rw-em"; e.textContent = x.em;
    const n = document.createElement("span"); n.className = "rw-name"; n.textContent = x.name;
    z.append(e, n); b.appendChild(z);
  });
  if (komm && komm.length) {
    const hk = document.createElement("h3"); hk.className = "rw-komm-titel"; hk.textContent = komm.length === 1 ? "1 Kommentar" : komm.length + " Kommentare"; b.appendChild(hk);
    for (const c of komm.slice().sort((x, y) => (x.t || 0) - (y.t || 0))) {
      const z = document.createElement("div"); const nm = reaktName(c.a); z.className = "rw-kommentar" + (nm === "Unbekannt" ? " unbekannt" : "");
      const n = document.createElement("span"); n.className = "rw-name"; n.textContent = nm;
      const t = document.createElement("span"); t.className = "rw-text"; t.textContent = c.x;
      z.append(n, t);
      if (c.f && c.a === meineAdresse) {
        const nb = document.createElement("button"); nb.type = "button"; nb.className = "bl-nicht"; nb.textContent = "Nicht angekommen · nochmal senden";
        nb.onclick = (ev) => { ev.stopPropagation(); o.remove(); kommentarNochmal(c); };
        z.appendChild(nb);
      }
      b.appendChild(z);
    }
  }
  o.appendChild(b);
  o.onclick = () => o.remove();
  document.body.appendChild(o);
}
window.reaktWerZeigen = reaktWerZeigen; window.reaktWerOeff = reaktWerOeff; window.reaktWerKnopf = reaktWerKnopf;
function oeffKomm(e) { return ((e && (e.von === "ich" ? e.km : e.kmw)) || []).filter((c) => c && typeof c.x === "string" && c.x); }
window.oeffKomm = oeffKomm; window.kommentarSymbol = kommentarSymbol;
window.kommentarPlusSymbol = () => symbolSvg(["M20 14.5a2 2 0 0 1-2 2H9.5L5 20v-3.5H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z", "M12 7.5v5", "M9.5 10h5"], "20");
const kommEntwurf = {};
async function kommentieren(e) {
  if (!e || !e.mid) return;
  if (window.gespraechAuf) { window.gespraechAuf(e); return; }
  if (e.von !== "ich") {
    const k0 = kontakte.find((x) => x.adresse === e.von && x.pub);
    if (!k0 || k0.getrennt) { hinweisFenster("Kommentar nicht möglich", "„" + nameVon(e.von) + "“ ist nicht (mehr) in deinen Kontakten.", "info"); return; }
    if (wartetAufAnnahme(k0)) { hinweisFenster("Kommentar noch nicht möglich", "„" + k0.name + "“ hat deine Kontakt-Anfrage noch nicht angenommen.", "info"); return; }
  }
  const f = $("#frage-feld");
  document.documentElement.classList.add("kommentar-offen");
  const p = bestaetigen("Kommentar", e.von === "ich" ? "Alle, die deinen Beitrag haben, sehen den Kommentar." : "„" + nameVon(e.von) + "“ bekommt eine Mitteilung – alle, die den Beitrag haben, sehen den Kommentar.", "Senden", kommentarSymbol());
  f.value = kommEntwurf[e.mid] || ""; f.placeholder = "Dein Kommentar"; f.maxLength = 500; f.setAttribute("autocapitalize", "sentences"); f.classList.remove("weg");
  let ok = false;
  try { ok = await p; } finally { f.blur(); f.classList.add("weg"); f.maxLength = 48; f.setAttribute("autocapitalize", "words"); document.documentElement.classList.remove("kommentar-offen"); }
  const text = f.value.trim().slice(0, 500);
  if (!ok || !text) return;
  delete kommEntwurf[e.mid];
  const km = { a: meineAdresse, i: neueMid(), x: text, t: Date.now() };
  if (e.von === "ich") { e.km = (e.km || []).concat([km]).slice(-50); schreib("oeffentlich", oeffentlich); oeffListeZeigen(); try { await oeffZaehlerVerteilen(e); } catch (x) {   } return; }
  e.kmw = (e.kmw || []).concat([km]).slice(-50); schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  const k = kontakte.find((x) => x.adresse === e.von && x.pub);
  try {
    if (!k) throw new Error("kein Kontakt");
    const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", { i: e.mid, e: meineReakt(e.rx) || "", k: { i: km.i, x: km.x } }), leise: true });
    if (!a || !a.ok) throw new Error("abgelehnt");
  } catch (x) {
    km.f = true; schreib("oeffentlich", oeffentlich); oeffListeZeigen();
    melde("Kommentar nicht angekommen – im Beitrag nochmal senden", "fehler");
  }
}
window.kommentieren = kommentieren;
async function kommentarSenden(e, text, re) {
  text = String(text || "").trim().slice(0, 500);
  if (!e || !e.mid || !text) return false;
  if (e.von !== "ich") {
    const k0 = kontakte.find((x) => x.adresse === e.von && x.pub);
    if (!k0 || k0.getrennt) { hinweisFenster("Kommentar nicht möglich", "„" + nameVon(e.von) + "“ ist nicht (mehr) in deinen Kontakten.", "info"); return false; }
    if (wartetAufAnnahme(k0)) { hinweisFenster("Kommentar noch nicht möglich", "„" + k0.name + "“ hat deine Kontakt-Anfrage noch nicht angenommen.", "info"); return false; }
  }
  const km = { a: meineAdresse, i: neueMid(), x: text, t: Date.now() };
  if (typeof re === "string" && /^[0-9a-f]{16}$/.test(re)) km.re = re;
  if (e.von === "ich") { e.km = (e.km || []).concat([km]).slice(-50); schreib("oeffentlich", oeffentlich); oeffListeZeigen(); try { await oeffZaehlerVerteilen(e); } catch (x) {   } return true; }
  e.kmw = (e.kmw || []).concat([km]).slice(-50); schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  const k = kontakte.find((x) => x.adresse === e.von && x.pub);
  try {
    if (!k) throw new Error("kein Kontakt");
    const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", { i: e.mid, e: meineReakt(e.rx) || "", k: Object.assign({ i: km.i, x: km.x }, km.re ? { re: km.re } : {}) }), leise: true });
    if (!a || !a.ok) throw new Error("abgelehnt");
  } catch (x) {
    km.f = true; schreib("oeffentlich", oeffentlich); oeffListeZeigen();
    melde("Kommentar nicht angekommen – im Gespräch nochmal senden", "fehler");
  }
  return true;
}
window.kommentarSenden = kommentarSenden;
async function kommentarReagieren(e, c0, em) {
  if (!e || !e.mid || !c0) return;
  const c = ((e.von === "ich" ? e.km : e.kmw) || []).find((y) => y.i === c0.i); if (!c) return;
  c.r = c.r || {};
  const neu = c.r[meineAdresse] === em ? "" : (REAKTIONEN.indexOf(em) >= 0 ? em : "");
  if (neu) c.r[meineAdresse] = neu; else delete c.r[meineAdresse];
  if (e.von !== "ich") { e.krMein = e.krMein || {}; e.krMein[c.i] = { e: neu, t: Date.now() }; }
  schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  try {
    if (e.von === "ich") { await oeffZaehlerVerteilen(e); return; }
    const k = kontakte.find((x) => x.adresse === e.von && x.pub); if (!k) return;
    await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", { i: e.mid, e: meineReakt(e.rx) || "", kr: { i: c.i, e: neu } }), still: true });
  } catch (x) { melde("Reaktion nicht angekommen – bitte nochmal", "fehler"); }
}
window.kommentarReagieren = kommentarReagieren;
window.kommentarNochmal = (c) => kommentarNochmal(c);
async function kommentarNochmal(c0) {
  const e = oeffentlich.find((o) => o.von !== "ich" && (o.kmw || []).some((y) => y.i === c0.i));
  const c = e && e.kmw.find((y) => y.i === c0.i);
  if (!e || !c || nochmalLaeuft) return;
  const k = kontakte.find((x) => x.adresse === e.von && x.pub && !x.getrennt);
  if (!k) { melde("Nicht mehr in deinen Kontakten – nochmal senden geht nicht", "fehler"); return; }
  nochmalLaeuft = true; melde("Sende nochmal …", "ok");
  let ok = false;
  try {
    const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", { i: e.mid, e: meineReakt(e.rx) || "", k: Object.assign({ i: c.i, x: c.x }, c.re ? { re: c.re } : {}) }), leise: true });
    ok = !!(a && a.ok);
  } catch (x) { ok = false; } finally { nochmalLaeuft = false; }
  if (ok) delete c.f;
  schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  if (ok) melde("Jetzt angekommen ✓", "ok"); else melde("Wieder nicht angekommen – später nochmal versuchen", "fehler");
}
async function reagieren(e, em, ort) {
  const neu = meineReakt(e.rx) === em ? "" : em;
  e.rx = e.rx || {};
  if (neu) e.rx[meineAdresse] = neu; else delete e.rx[meineAdresse];
  if (ort === "oeff") { e.rxT = e.rxT || {}; if (neu) e.rxT[meineAdresse] = Date.now(); else delete e.rxT[meineAdresse]; }
  if (ort === "oeff") { schreib("oeffentlich", oeffentlich); oeffListeZeigen(); } else { nachrichtenSchreiben(nachrichten); blasenZeigen(true); }
  const inhalt = { i: e.mid, e: neu };
  try {
    if (ort === "oeff") {
      if (e.von === "ich") { await oeffZaehlerVerteilen(e); return; }
      const k = kontakte.find((x) => x.adresse === e.von && x.pub);
      if (k) await ruf("/api/senden", Object.assign({ an: k.adresse, code: await paketBauen(k, "r", inhalt) }, neu ? { leise: true } : { still: true }));
      return;
    }
    const grp = gruppeVon(e.wer);
    if (grp) { reaktPushAn = neu && e.von ? e.von : ""; try { await anGruppe(grp, "r", inhalt, null, true); } finally { reaktPushAn = ""; } return; }
    const k = kontakte.find((x) => x.adresse === e.wer && x.pub);
    if (k) await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", inhalt), still: !neu });
  } catch (x) { melde("Reaktion nicht angekommen – bitte nochmal", "fehler"); }
}
const zaehlerWarten = new Map();
async function oeffZaehlerVerteilen(e, nachholen) {
  if (!e || !e.mid) return;
  if (!nachholen) { e.zOffen = Date.now(); e.zVersuch = 0; schreib("oeffentlich", oeffentlich); }
  if (zaehlerWarten.has(e.mid)) return;
  zaehlerWarten.set(e.mid, setTimeout(async () => {
    try { const jetzt = oeffentlich.find((o) => o.mid === e.mid && o.von === "ich"); if (jetzt) await oeffZaehlerSenden(jetzt); }
    finally { zaehlerWarten.delete(e.mid); }
  }, 20000));
}
async function oeffZaehlerSenden(e) {
  const z = reaktZahlen(e.rx), w = {};
  for (const a of Object.keys(e.rx || {})) if (REAKTIONEN.indexOf(e.rx[a]) >= 0) w[a === "ich" ? meineAdresse : a] = e.rx[a];
  const km = (e.km || []).slice(-50).map((c) => Object.assign({ a: c.a === "ich" ? meineAdresse : c.a, i: c.i, x: c.x, t: c.t },
    c.re ? { re: c.re } : {}, c.r && Object.keys(c.r).length ? { r: c.r } : {}));
  const wt = {}; for (const a of Object.keys(w)) { const t = (e.rxT || {})[a]; if (t) wt[a] = t; }
  const inhalt = Object.assign({ i: e.mid, z, w }, km.length || (e.kmWeg && e.kmWeg.length) || e.kmGes ? { km } : {}, Object.keys(wt).length ? { wt } : {});
  const gesendet = new Set(e.kmGes || []), neueK = km.filter((c) => !gesendet.has(c.i)), dabei = new Set(km.map((c) => c.a));
  const stand = e.zOffen;
  let fehler = 0;
  const emp = Array.isArray(e.emp) ? new Set(e.emp) : null;
  for (const k of kontakte.filter((x) => x.pub && !x.einseitig && !x.getrennt && !istGesperrt(x.adresse) && (!emp || emp.has(x.adresse)))) {
    const leise = dabei.has(k.adresse) && neueK.some((c) => c.a !== k.adresse);
    try { const a = await ruf("/api/senden", Object.assign({ an: k.adresse, code: await paketBauen(k, "z", inhalt) }, leise ? { leise: true } : { still: true })); if (!a || !a.ok) fehler++; } catch (x) { fehler++; }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  const j = oeffentlich.find((o) => o.mid === e.mid && o.von === "ich");
  if (j && j.zOffen && j.zOffen === stand) {
    j.zVersuch = (j.zVersuch || 0) + 1;
    if (!fehler || j.zVersuch >= 5) { delete j.zOffen; delete j.zVersuch; j.kmGes = km.map((c) => c.i); }
    schreib("oeffentlich", oeffentlich);
  }
}
function zaehlerNachholen() {
  if (!meineAdresse) return;
  for (const e of oeffentlich) if (e.von === "ich" && e.zOffen && !zaehlerWarten.has(e.mid)) oeffZaehlerVerteilen(e, true);
}
setTimeout(() => {
  if (!lies("z_nachgeholt_1", false)) {
    for (const e of oeffentlich) if (e.von === "ich" && e.mid && (Object.keys(e.rx || {}).length || (e.km || []).length)) { e.zOffen = Date.now(); e.zVersuch = 0; }
    schreib("oeffentlich", oeffentlich); schreib("z_nachgeholt_1", true);
  }
  zaehlerNachholen(); setInterval(zaehlerNachholen, 60000);
}, 8000);
function reaktionEmpfangen(auf) {
  const x = auf.inhalt || {}, mid = typeof x.i === "string" && /^[0-9a-f]{16}$/.test(x.i) ? x.i : "";
  if (!mid) return false;
  const von = auf.k.adresse;
  if (auf.art === "zaehler") {
    const e = oeffentlich.find((o) => o.mid === mid && o.von === von);
    if (!e || !x.z || typeof x.z !== "object") return false;
    const z = {};
    for (const em of REAKTIONEN) { const n = Math.floor(Number(x.z[em]) || 0); if (n > 0) z[em] = Math.min(n, 9999); }
    e.zahl = z;
    const altW = e.rxw || {}, altK = new Set((e.kmw || []).map((c) => c.i));
    if (x.w && typeof x.w === "object") {
      const w = {};
      for (const a of Object.keys(x.w).slice(0, 1000)) if (/^[0-9a-f]{32}$/.test(a) && REAKTIONEN.indexOf(x.w[a]) >= 0) w[a] = x.w[a];
      e.rxw = w;
    }
    if (x.wt && typeof x.wt === "object") {
      const wt = {}; for (const a of Object.keys(x.wt).slice(0, 1000)) if (/^[0-9a-f]{32}$/.test(a) && Number(x.wt[a]) > 0) wt[a] = Number(x.wt[a]);
      e.rxwt = wt;
    }
    if (Array.isArray(x.km)) {
      const l = x.km.slice(-50).filter((c) => c && /^[0-9a-f]{32}$/.test(c.a) && /^[0-9a-f]{16}$/.test(c.i) && typeof c.x === "string" && c.x.trim() && !(e.kmWeg || []).includes(c.i))
        .map((c) => {
          const o = { a: c.a, i: c.i, x: c.x.trim().slice(0, 500), t: Number(c.t) || 0 };
          if (typeof c.re === "string" && /^[0-9a-f]{16}$/.test(c.re)) o.re = c.re;
          if (c.r && typeof c.r === "object") { const r = {}; for (const a of Object.keys(c.r).slice(0, 500)) if (/^[0-9a-f]{32}$/.test(a) && REAKTIONEN.indexOf(c.r[a]) >= 0) r[a] = c.r[a]; if (Object.keys(r).length) o.r = r; }
          return o;
        });
      if (e.krMein) for (const ki of Object.keys(e.krMein)) {
        const m = e.krMein[ki], c = l.find((y) => y.i === ki);
        if (!c || Date.now() - (m.t || 0) > 600000 || ((c.r || {})[meineAdresse] || "") === m.e) { delete e.krMein[ki]; continue; }
        c.r = c.r || {}; if (m.e) c.r[meineAdresse] = m.e; else delete c.r[meineAdresse];
      }
      const eigen = (e.kmw || []).filter((c) => c.a === meineAdresse && (c.f || Date.now() - (c.t || 0) < 600000) && !l.some((y) => y.i === c.i));
      e.kmw = l.concat(eigen).slice(-50);
    }
    { const rxN = Object.keys(e.rxw || {}).filter((a) => a !== meineAdresse && altW[a] !== e.rxw[a]).length;
      const kmN = (e.kmw || []).filter((c) => c.a !== meineAdresse && !altK.has(c.i)).length;
      void rxN; void kmN; }
    return true;
  }
  const em = REAKTIONEN.indexOf(x.e) >= 0 ? x.e : "";
  const ziel = nachrichten.find((n) => n.mid === mid && (n.wer === von || (auf.g && n.wer === "g:" + auf.g.id)))
    || oeffentlich.find((o) => o.mid === mid && o.von === "ich");
  if (!ziel) return false;
  ziel.rx = ziel.rx || {};
  const eigenerB = ziel.von === "ich" && oeffentlich.indexOf(ziel) >= 0;
  if (eigenerB && em && ziel.rx[von] !== em && !(x.k && typeof x.k === "object")) {
    oeffAktiv(ziel, "rx");
    ziel.nw.rxw = Object.assign({}, ziel.nw.rxw || {}, { [von]: em }); ziel.nw.rx = Object.keys(ziel.nw.rxw).length; ziel.nw.em = em;
    schreib("oeffentlich", oeffentlich); try { zahlZeigen(); } catch (y) {   }
  }
  if (eigenerB && em && ziel.rx[von] !== em) { ziel.rxT = ziel.rxT || {}; ziel.rxT[von] = Date.now(); }
  if (eigenerB && !em && ziel.rxT) delete ziel.rxT[von];
  if (em) ziel.rx[von] = em; else delete ziel.rx[von];
  if (eigenerB && x.kr && typeof x.kr === "object" && typeof x.kr.i === "string") {
    const c = (ziel.km || []).find((y) => y.i === x.kr.i), ke = REAKTIONEN.indexOf(x.kr.e) >= 0 ? x.kr.e : "";
    if (c) { c.r = c.r || {}; if (ke) c.r[von] = ke; else delete c.r[von]; schreib("oeffentlich", oeffentlich); }
  }
  if (eigenerB && typeof x.kd === "string" && /^[0-9a-f]{16}$/.test(x.kd)) {
    const vor = (ziel.km || []).length; ziel.km = (ziel.km || []).filter((c) => !(c.i === x.kd && c.a === von));
    if (ziel.km.length !== vor) schreib("oeffentlich", oeffentlich);
  }
  if (x.k && typeof x.k === "object" && ziel.von === "ich" && oeffentlich.indexOf(ziel) >= 0) {
    const t = typeof x.k.x === "string" ? x.k.x.trim().slice(0, 500) : "", ki = typeof x.k.i === "string" && /^[0-9a-f]{16}$/.test(x.k.i) ? x.k.i : "";
    const kre = typeof x.k.re === "string" && /^[0-9a-f]{16}$/.test(x.k.re) ? { re: x.k.re } : {};
    if (t && ki && !(ziel.km || []).some((c) => c.i === ki)) { ziel.km = (ziel.km || []).concat([Object.assign({ a: von, i: ki, x: t, t: Date.now() }, kre)]).slice(-50); oeffAktiv(ziel, "km"); schreib("oeffentlich", oeffentlich); try { zahlZeigen(); } catch (y) {   } }
  }
  if (ziel.von === "ich" && oeffentlich.indexOf(ziel) >= 0) oeffZaehlerVerteilen(ziel);
  return true;
}
function oeffZeigen(e) {
  if (!codeZeigen(e.code, "#voll-qr", "#voll-teile", qrMalen, e.code.length > 3000 ? "lang" : 9)) { melde("Diese Nachricht ist zu lang zum Anzeigen.", "fehler"); return; }
  vollEintrag = null;
  $("#voll-von").textContent = e.von === "ich" ? "Dein öffentlicher Beitrag" : "Public von " + nameVon(e.von);
  $("#voll-info").textContent = zeitText(e.t);
  $("#b-voll-weg").classList.add("weg"); document.querySelector("#voll .voll-knoepfe").classList.add("einzeln");
  if (e.neu) { e.neu = false; schreib("oeffentlich", oeffentlich); zahlZeigen(); }
  $("#voll").classList.remove("weg");
  kameraStop();
}
function fortschrittZeigen(n, von, titel) {
  let f = document.getElementById("sende-fortschritt");
  if (!f) {
    f = document.createElement("div"); f.id = "sende-fortschritt"; f.className = "weg";
    f.innerHTML = '<div class="sf-karte"><div class="sf-ring"><span></span></div><b>Wird veröffentlicht</b><p></p></div>';
    document.body.appendChild(f);
  }
  if (n === null) { f.classList.add("weg"); return; }
  f.querySelector("b").textContent = titel || "Wird veröffentlicht";
  const anteil = von ? n / von : 0;
  f.querySelector(".sf-ring").style.setProperty("--anteil", String(anteil));
  f.querySelector(".sf-ring span").textContent = Math.round(anteil * 100) + " %";
  f.querySelector("p").textContent = "an " + n + " von " + von + (von === 1 ? " Kontakt" : " Kontakten");
  f.classList.remove("weg");
}
async function oeffVerteilen(code, alsText, roh) {
  haptik();
  const meld = alsText ? (t, a) => melde(t, a) : scanText;
  if (!alsText && oeffentlich.some((x) => x.von === "ich" && x.code === code)) { scanText("Diesen Beitrag hast du schon verteilt", "ok"); return false; }
  let an = kontakte.filter((k) => k.pub);
  if (alsText && window.oeffBlatt && window.oeffBlatt.nurAn) {
    const nur = window.oeffBlatt.nurAn();
    if (nur) { an = an.filter((k) => nur.has(k.adresse)); if (!an.length) { meld("Bitte mindestens einen Empfänger wählen", "fehler"); return false; } }
  }
  if (!alsText) {
    an = roh && roh.indexOf(ANHANG) >= 0 ? anhangLesen(roh).ziele.filter((k) => k.pub) : an.filter((k) => k.offline);
    if (!an.length) { meld("Keiner der Kontakte deines OFFK3Y-Geräts ist hier – erst ihre Kontakt-Codes scannen", "fehler"); return false; }
  }
  if (!an.length) { meld("Du hast noch keine Kontakte – erst jemanden aufnehmen", "fehler"); return false; }
  an = an.filter((k) => !k.einseitig);
  if (!an.length) { meld("Keiner dieser Kontakte hat deine Anfrage schon angenommen – noch bekommt keiner den Beitrag", "fehler"); return false; }
  const blockiert = an.filter((k) => istGesperrt(k.adresse)), getrennt = an.filter((k) => k.getrennt && !istGesperrt(k.adresse));
  an = an.filter((k) => !istGesperrt(k.adresse) && !k.getrennt);
  if (!an.length) { meld("Alle diese Kontakte sind blockiert oder nicht verbunden – keiner bekommt den Beitrag", "fehler"); return false; }
  const verlAdr = alsText ? new Set() : await verloreneEmpfaenger(an.map((k) => k.adresse));
  if (!alsText && verlAdr.eigenAbgelaufen) { zeigeBereich("oeff"); eigenGesperrtFenster(verlAdr.eigenBis); return false; }
  const verlNamen = an.filter((k) => verlAdr.has(k.adresse)).map((k) => k.name), verlGesamt = an.length;
  const an0Abgelaufen = an.filter((k) => verlAdr.has(k.adresse) && letzteAbgelaufen.has(k.adresse)).length;
  an = an.filter((k) => !verlAdr.has(k.adresse));
  if (!an.length) { kameraStop(); zeigeBereich("oeff"); verlorenFenster(verlNamen, verlGesamt, true); return false; }
  sendeLaeuft = true;
  if (!alsText) scanText("Verteile an " + an.length + (an.length === 1 ? " Kontakt …" : " Kontakte …"), "ok");
  let gut = 0, fertig = 0;
  const mid = neueMid();
  const nichtAn = [];
  fortschrittZeigen(0, an.length);
  const eins = async (k) => {
    try {
      const paket = await paketBauen(k, "o", code, null, mid);
      const antwort = await ruf("/api/senden", { an: k.adresse, code: paket, leise: true });
      if (antwort.ok) gut++; else nichtAn.push(k.adresse);
    } catch (x) { nichtAn.push(k.adresse); }
    fortschrittZeigen(++fertig, an.length);
  };
  const warte = an.slice();
  await Promise.all(Array.from({ length: Math.min(4, warte.length) }, async () => { while (warte.length) await eins(warte.shift()); }));
  fortschrittZeigen(null);
  sendeLaeuft = false;
  if (!gut) { meld(alsText ? "Nicht angekommen – bitte nochmal" : "Nicht angekommen – nochmal scannen", "fehler"); return false; }
  oeffentlich.push(Object.assign(alsText ? { id: "o" + Date.now(), von: "ich", text: code, t: Date.now(), neu: false, mid, emp: an.map((k) => k.adresse) } : { id: "o" + Date.now(), von: "ich", code, t: Date.now(), neu: false, mid, emp: an.map((k) => k.adresse) },
    nichtAn.length ? { na: nichtAn } : {}));
  schreib("oeffentlich", oeffentlich);
  zeigeBereich("oeff"); oeffListeZeigen();
  const nicht = [];
  if (blockiert.length) nicht.push(blockiert.length + " blockiert");
  {
    const nAb = an0Abgelaufen, nVerl = verlNamen.length - nAb;
    if (nVerl > 0) nicht.push(nVerl + (nVerl === 1 ? " Handy" : " Handys") + " verloren gemeldet");
    if (nAb > 0) nicht.push(nAb + " Laufzeit abgelaufen");
  }
  if (getrennt.length) nicht.push(getrennt.length + " nicht verbunden");
  if (an.length - gut > 0) nicht.push((an.length - gut) + " nicht erreicht");
  infoZeigen("Public an " + gut + (gut === 1 ? " Kontakt" : " Kontakte") + " verteilt", nicht.length ? "Nicht an: " + nicht.join(" · ") : "");
  return true;
}
$("#oeff-feld").addEventListener("input", () => { $("#b-oeff-senden").disabled = !$("#oeff-feld").value.trim(); });
$("#b-oeff-senden").onclick = async () => {
  const f = $("#oeff-feld"), text = f.value.trim();
  if (!text || sendeLaeuft) return;
  f.blur(); document.body.classList.remove("tippt"); tastaturAbstand();
  $("#b-oeff-senden").disabled = true;
  if (await oeffVerteilen(text, true)) f.value = "";
  $("#b-oeff-senden").disabled = !f.value.trim();
};
$("#d-oeff").onclick = () => { zeigeBereich("oeff"); oeffListeZeigen(); };

$("#b-neu").onclick = () => {
  if (kontakte.length) { if (window.chatBlatt) window.chatBlatt.auf(false); return; }
  nurKontakt = true;
  zeigeBereich("scan"); scanHerkunft = "chats";
  scanText("Code des anderen zeigen – dann ist er dein erster Kontakt");
};
langDruck($("#b-neu"), () => { nurKontakt = false; zeigeBereich("scan"); });
langDruck($("#b-oeff-plus"), () => { if (!istOfflineKurier()) return; nurKontakt = false; zeigeBereich("scan"); scanHerkunft = "oeff"; });
function chatScannen() {
  if (!istOfflineKurier() || !offenerChat) return;
  const c = offenerChat; nurKontakt = false; zeigeBereich("scan"); scanHerkunft = { chat: c };
}
{
  const ein = $("#t-chat .eingabe"), k = document.createElement("button");
  k.id = "b-chat-scan"; k.type = "button"; k.className = "weg"; k.setAttribute("aria-label", "Scannen");
  k.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>';
  ein.appendChild(k);
  k.onclick = chatScannen;
  const ausrichten = () => {
    const p = k.parentElement, r = p.getBoundingClientRect(); let m = null;
    for (const b of p.querySelectorAll(".rund")) { if (b === k || b.offsetParent === null) continue; const q = b.getBoundingClientRect(); if (!m || q.right > m.right) m = q; }
    if (!m || !r.width) return;
    k.style.right = Math.round(r.right - m.right + (m.width - 40) / 2) + "px";
    k.style.bottom = Math.round(r.bottom - m.top + 7) + "px";
  };
  if (window.ResizeObserver) new ResizeObserver(ausrichten).observe(ein);
  window.addEventListener("resize", ausrichten);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", ausrichten);
  k.ausrichten = ausrichten;
}
$("#b-kon-plus").onclick = () => { nurKontakt = true; zeigeBereich("scan"); };
let mehrereAn = [];
const CHAT_MEHRERE = "m:mehrere";

let offenerChat = null;
function chatTippen(adr) {
  chatOeffnen(adr);
  const f = $("#chat-feld");
  { const d = lies("duelle", {})[adr]; if (d && (d.phase === "waehlen" || d.phase === "fordern")) return; }
  { const kk = kontakte.find((x) => x.adresse === adr); if (kk && (wartetAufAnnahme(kk) || kk.getrennt)) return; }
  if (f && !f.disabled) { try { f.focus({ preventScroll: true }); } catch (x) { f.focus(); } }
}
function chatOeffnen(adr) {
  if (!istGruppe(adr) && kontaktZu(adr)) {
    if (offenerChat === adr && !$("#t-chat").classList.contains("weg")) { try { $("#b-chat-zu").onclick(); } catch (x) {   } }
    zuHinweis(adr); return;
  }
  const wechsel = offenerChat !== adr;
  offenerChat = adr;
  if (wechsel) {
    const ent = lies("entwuerfe", {});
    const f = $("#chat-feld"); f.value = ent[adr] || ""; feldWachsen(); eingabeKnoepfe();
  }
  const k = kontakte.find((x) => x.adresse === adr);
  $("#chat-name").textContent = nameVon(adr);
  setTimeout(torKopf, 80); setTimeout(torKopf, 600);
  {
    const knopf = $("#b-chat-leeren"), gr = istGruppe(adr);
    if (knopf.dataset.art !== "z") { knopf.textContent = ""; knopf.appendChild(zahnradSymbol()); knopf.dataset.art = "z"; }
    knopf.setAttribute("aria-label", gr ? "Gruppen-Einstellungen" : "Chat-Einstellungen");
    knopf.classList.add("zahnrad");
    verdecktSetzen(false);
  }
  let neues = false;
  const neuIds = new Set();
  for (const e of nachrichten) if (e.wer === adr && e.neu) { e.neu = false; neues = true; neuIds.add(e.id); }
  if (neues) speichern();
  if (neuIds.size) neuMarke = { adr, ids: neuIds }; else if (wechsel) neuMarke = null;
  neuSprung = neuIds.size > 0;
  const g = gruppeVon(adr);
  const schreibbar = adr === CHAT_MEHRERE ? mehrereAn.length > 0 : g ? true : !!(k && k.pub);
  $("#chat-feld").disabled = !schreibbar;
  $("#b-send").disabled = !schreibbar;
  $("#b-mikro").disabled = !schreibbar;
  eingabeKnoepfe();
  $("#chat-feld").placeholder = schreibbar ? "Nachricht …" : g ? "Kein Mitglied in deinen Kontakten" : "Erst den Code des anderen scannen";
  $("#t-chat").classList.toggle("chat-sonder", adminChat(adr) || adr === CHAT_BV);
  $("#t-chat").classList.toggle("chat-server", adminChat(adr));
  $("#t-chat").classList.toggle("chat-bv", adr === CHAT_BV);
  $("#t-chat").classList.toggle("chat-mehrere", adr === CHAT_MEHRERE);
  bvEingabe();
  blasenZeigen();
  zeigeBereich("chat");
}
function kopfHinterlegen() {
  const k = document.querySelector("#t-chat .menue-kopf"), erst = $("#blasen").firstElementChild;
  if (!k) return;
  const unter = !$("#t-chat").classList.contains("weg") && !!erst && erst.getBoundingClientRect().top < k.getBoundingClientRect().bottom - 2;
  k.classList.toggle("hinterlegt", unter);
}
window.addEventListener("scroll", kopfHinterlegen, { passive: true });
window.addEventListener("resize", kopfHinterlegen);
var neuMarke = null;
var neuSprung = false;
function neuVorhangSetzen(box) {
  const tr = box.querySelector(".neu-trenner");
  if (!tr || !neuMarke || neuMarke.adr !== offenerChat || neuMarke.gelesen) return;
  let alt = 0;
  for (let e = tr.previousElementSibling; e; e = e.previousElementSibling) { e.classList.add("vor-neu"); alt++; }
  if (!alt) return;
  const pf = document.createElement("div"); pf.className = "neu-pfeile"; pf.setAttribute("aria-hidden", "true");
  pf.innerHTML = "<i></i><i></i><i></i>";
  box.insertBefore(pf, tr);
  setTimeout(neuGelesenPruefen, 900);
}
function neuGelesenPruefen() {
  if (!neuMarke || neuMarke.gelesen || neuMarke.adr !== offenerChat) return;
  const t = $("#t-chat"); if (!t || t.classList.contains("weg")) return;
  let unten;
  if (chatFest()) { const b = $("#blasen"); unten = b.scrollTop + b.clientHeight >= b.scrollHeight - 4; }
  else unten = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
  if (!unten) return;
  if (neuAnker && Date.now() < neuAnker.bis) return;
  neuMarke.gelesen = true;
  for (const e of document.querySelectorAll("#blasen .vor-neu")) e.classList.remove("vor-neu");
  for (const p of document.querySelectorAll("#blasen .neu-pfeile")) p.remove();
}
window.addEventListener("scroll", () => { if (!chatFest()) neuGelesenPruefen(); }, { passive: true });
var neuAnker = null;
function neuAnkerHalten() {
  const a = neuAnker;
  if (!a || Date.now() > a.bis || !a.tr.isConnected) { neuAnker = null; return false; }
  const ausrichten = () => {
    if (!a.tr.isConnected) return;
    if (chatFest()) {
      const box = $("#blasen");
      box.scrollTop = Math.max(0, box.scrollTop + a.tr.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 6);
    } else {
      const ein = document.querySelector("#t-chat .eingabe"), unten = ein ? ein.getBoundingClientRect().top : window.innerHeight;
      window.scrollTo(0, Math.max(0, window.scrollY + a.tr.getBoundingClientRect().bottom - unten + 6));
    }
  };
  ausrichten(); requestAnimationFrame(ausrichten); setTimeout(ausrichten, 120); setTimeout(ausrichten, 350);
  return true;
}
function blasenZeigen(halten) {
  const stelle = window.scrollY;
  const box = $("#blasen");
  const stelleB = box.scrollTop;
  box.textContent = "";
  const eigene = nachrichten.filter((e) => e.wer === offenerChat).sort((a, b) => a.t - b.t);
  const wer = kontakte.find((x) => x.adresse === offenerChat), grp = gruppeVon(offenerChat);
  if (offenerChat === CHAT_MEHRERE) {
    const p = document.createElement("p"); p.className = "hinweis chat-leer";
    p.textContent = "An " + namenListe(mehrereAn.map(nameVon)) + " – jeder bekommt die Nachricht einzeln in seinen Chat.";
    box.appendChild(p);
  }
  if (!eigene.length && ((wer && wer.pub) || grp)) {
    const p = document.createElement("p"); p.className = "hinweis chat-leer";
    p.textContent = grp ? (grp.m.length ? "Neue Gruppe mit " + namenListe(grp.m.map((a) => nameVon(a, offenerChat))) + " – schreib unten los."
      : "Einladungen verschickt – wer beitritt, erscheint hier.")
      : "Noch keine Nachrichten mit " + wer.name + " – schreib unten los.";
    box.appendChild(p);
  }
  let letzterTag = "";
  for (const e of eigene) {
    const tag = new Date(e.t).toDateString();
    if (tag !== letzterTag) {
      letzterTag = tag;
      const d = document.createElement("div");
      d.className = "bl-tag";
      d.textContent = tagText(e.t);
      box.appendChild(d);
    }
    if (e.art === "spiel") {
      const z = document.createElement("div"); z.className = "bl-tag bl-spiel"; z.textContent = e.text;
      if (e.anfrage && anfrageOffen(e.anfrage)) { z.classList.add("bl-anfrage"); z.onclick = () => anfrageZeigen(e.anfrage); }
      box.appendChild(z); continue;
    }
    if (e.art === "hinweis") {
      const h = document.createElement("div"); h.className = "bl " + (e.r === "aus" ? "aus" : "ein") + " hinweis s-" + (e.s || "info");
      const ti = document.createElement("b"); ti.className = "hw-titel"; ti.textContent = e.text; h.appendChild(ti);
      let tx = e.tx || "";
      const p = document.createElement("span"); p.className = "hw-text"; p.textContent = tx; h.appendChild(p);
      const u = document.createElement("small"); u.className = "hw-zeit"; u.textContent = uhrText(e.t); h.appendChild(u);
      if (e.sc && window.shopPostfach) {
        const k = document.createElement("button"); k.type = "button"; k.className = "hw-knopf"; k.textContent = "Mit dem Center lesen";
        k.onclick = () => window.shopPostfach.zeigen(e); h.appendChild(k);
      }
      if (offenerChat === CHAT_BV && /^(Noch \d|Abgelaufen|Kurier wird)/.test(e.text || "") && darfAufladen()) {
        const k = document.createElement("button"); k.type = "button"; k.className = "hw-knopf"; k.textContent = "Laufzeit aufladen";
        k.onclick = () => aufladenOeffnen(""); h.appendChild(k);
      }
      if (offenerChat === CHAT_BV && e.text === "Update verfügbar" && istOfflineKurier()) {
        const k = document.createElement("button"); k.type = "button"; k.className = "hw-knopf hw-update"; k.textContent = "Update OFFK3Y-Codec App installieren";
        k.onclick = () => { menueOeffnen(); updateFilmZeigen(); }; h.appendChild(k);
      }
      if (offenerChat === CHAT_BV && e.text === "Neuer Tagescode") {
        const k = document.createElement("button"); k.type = "button"; k.className = "hw-knopf hw-tagescode"; k.textContent = "Tagescode zeigen";
        k.onclick = () => { try { $("#m-freischalten").onclick(); } catch (x) {   } }; h.appendChild(k);
      }
      box.appendChild(h); continue;
    }
    if (neuMarke && neuMarke.adr === offenerChat && neuMarke.ids.has(e.id) && !box.querySelector(".neu-trenner")) {
      const tr = document.createElement("div"); tr.className = "neu-trenner"; tr.textContent = "Neu seit " + zeitText(e.t); box.appendChild(tr);
    }
    const b = document.createElement("div");
    b.className = "bl " + (e.r === "aus" ? "aus" : "ein") + (e.art === "geheim" ? " geheim" : "");
    if (e.r !== "aus" && window.profilFarbe && window.profilFarbe(e.von || e.wer) === "gold") b.classList.add("gold");
    if (e.art === "geheim") {
      const k = document.createElement("span"); k.className = "bl-kopf";
      { const q = document.createElementNS(SVG_NS, "svg"); q.setAttribute("viewBox", "0 0 24 24"); q.setAttribute("aria-hidden", "true"); q.setAttribute("class", "bl-qr");
        q.innerHTML = '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/>';
        k.appendChild(q); }
      { const t = document.createElement("span"); t.className = "bl-kopf-text"; t.textContent = "Codec-Nachricht"; k.appendChild(t); }
      b.appendChild(k);
      if (e.r === "ein" && (e.code || e.cg)) b.onclick = () => vollZeigen(e);
    } else if (e.art === "offcode") {
      offcodeBlase(b, e);
    } else if (e.art === "bild") {
      if (window.fotoBlase) window.fotoBlase(b, e);
    } else if (e.art === "video") {
      if (window.videoBlase) window.videoBlase(b, e);
    } else if (e.art === "sprache") {
      b.classList.add("sprache");
      tonBlase(b, e);
      if (e.fx === "roboter") {
        b.classList.add("inkognito");
      }
    } else if (e.verdeckt) {
      b.classList.add("verdeckt"); b.appendChild(window.tarnFeld(e.text || "", e.mid || ""));
    } else {
      b.appendChild(textMitLinks(e.text || ""));
    }
    wasserzeichen(b);
    const fremd = e.von && e.r === "ein" && kannHinzufuegen(e.von, e.wer);
    if (e.von && e.r === "ein") {
      const w = document.createElement("span"); w.className = "bl-von"; w.textContent = nameVon(e.von, e.wer);
      if (fremd) w.onclick = (ev) => { ev.stopPropagation(); unbekanntHinzufuegen(e.von, e.wer); };
      b.insertBefore(w, b.firstChild);
    }
    if (fremd && e.art === "text" && !e.verdeckt) b.onclick = () => unbekanntHinzufuegen(e.von, e.wer);
    const u = document.createElement("span"); u.className = "bl-zeit";
    u.textContent = zeitText(e.t);
    b.appendChild(u);
    if (e.f && e.r === "aus") { b.classList.add("nicht-an"); b.appendChild(nichtAngekommen(e)); }
    if (e.mid) { const rz = reaktChips(reaktZahlen(e.rx), meineReakt(e.rx), (em) => reagieren(e, em, "chat"), false, () => reaktWerChat(e)); if (rz) b.appendChild(rz); }
    if (systemChat(e.wer)) {
      if (e.text) langDruck(b, (x, y) => druckMenue(x, y, [{ text: "Kopieren", symbol: kopierSymbol(), tun: () => textKopieren(e.text + (e.tx ? "\n" + e.tx : "")) }]));
    } else langDruck(b, (x, y) => druckMenue(x, y, [
      ...(e.art === "text" && e.text && !e.verdeckt ? [{ text: "Kopieren", symbol: kopierSymbol(), tun: () => textKopieren(e.text) },
        { text: "Weiterleiten", symbol: weiterSymbol(), tun: () => weiterleiten(e.text) }] : []),
      ...(e.art === "sprache" && !e.kaputt ? [{ text: "Weiterleiten", symbol: weiterSymbol(), tun: () => tonWeiterleiten(e) }] : []),
      ...(fremd ? [{ text: "Kontakt hinzufügen", symbol: personSymbol(), tun: () => unbekanntHinzufuegen(e.von, e.wer) }] : []),
      ...(e.r === "aus" || fremd ? [] : [{ text: "Kontakt anzeigen", symbol: symbolSvg(["M12 12.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z", "M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"], "20"), tun: () => { const z = e.von || offenerChat; if (z && !istGruppe(z)) kontaktOeffnen(z); else if (z) gruppeZeigen(z); } }]),
      ...(["text", "sprache", "bild", "video", "geheim"].includes(e.art) && window.nachrichtDetails ? [{ text: "Nachrichten-Details", symbol: window.nachrichtDetails.symbol(), tun: () => kurierDetails(e) }] : []),
      ...(systemChat(e.wer) ? [] : [{ text: "Nachricht löschen", symbol: muellSymbol(), rot: true, tun: () => nachrichtLoeschen(e) }])
    ], !e.f ? { mein: meineReakt(e.rx), tun: (em) => e.mid ? reagieren(e, em, "chat") : melde("Auf diese ältere Nachricht kannst du nicht reagieren.", "fehler") } : null));
    { const vor = box.lastElementChild, seite = e.r === "aus" ? "aus" : "ein";
      if (vor && vor.classList.contains("bl") && !vor.classList.contains("hinweis") && vor.classList.contains(seite) && vor.dataset.von === (e.von || "")) { b.classList.add("folge"); vor.classList.add("vor-folge"); }
      b.dataset.von = e.von || ""; if (e.mid) b.dataset.mid = e.mid; }
    box.appendChild(b);
  }
  neuVorhangSetzen(box);
  setTimeout(() => {
    const tr = neuSprung && !halten ? box.querySelector(".neu-trenner") : null;
    neuSprung = false;
    if (tr) neuAnker = { tr, bis: Date.now() + 4000 };
    if (tr) {
      if (chatFest()) {
        box.scrollTop = box.scrollHeight;
        box.scrollTop = Math.max(0, box.scrollTop + tr.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 6);
        blasenUnten = box.scrollTop + box.clientHeight >= box.scrollHeight - 60; kopfHinterlegen(); return;
      }
      blasenPlatz(); window.scrollTo(0, document.documentElement.scrollHeight);
      const ein = document.querySelector("#t-chat .eingabe"), unten = ein ? ein.getBoundingClientRect().top : window.innerHeight;
      window.scrollTo(0, Math.max(0, window.scrollY + tr.getBoundingClientRect().bottom - unten + 6)); kopfHinterlegen(); return;
    }
    if (chatFest()) { box.scrollTop = halten ? stelleB : box.scrollHeight; if (!halten) blasenUnten = true; kopfHinterlegen(); return; }
    blasenPlatz(); window.scrollTo(0, halten ? stelle : document.documentElement.scrollHeight); kopfHinterlegen();
  }, 0);
}
let druckGeschluckt = false, druckHaelt = false;
document.addEventListener("pointerup", () => {
  if (!druckHaelt) return;
  druckHaelt = false;
  setTimeout(() => { druckGeschluckt = false; }, 450);
}, true);
document.addEventListener("pointercancel", () => { if (druckHaelt) { druckHaelt = false; setTimeout(() => { druckGeschluckt = false; }, 450); } }, true);
document.addEventListener("click", (ev) => {
  if (!druckGeschluckt) return;
  druckGeschluckt = false;
  ev.stopImmediatePropagation(); ev.preventDefault();
}, true);
let sperreAn = false;
function druckSperre() {
  let s = document.getElementById("druck-sperre");
  if (!s) { s = document.createElement("div"); s.id = "druck-sperre"; s.className = "weg"; document.body.appendChild(s); }
  if (sperreAn) return;
  sperreAn = true;
  s.classList.remove("weg");
  const ab = Date.now() + 500;
  const ereignisse = ["pointerup", "pointercancel", "touchend", "touchcancel"];
  let fertig = false;
  const auf = () => {
    if (fertig) return; fertig = true;
    for (const t of ereignisse) document.removeEventListener(t, auf, true);
    setTimeout(() => {
      s.classList.add("weg"); sperreAn = false;
      try { const w = window.getSelection(); if (w) w.removeAllRanges(); } catch (x) {   }
    }, Math.max(0, ab - Date.now()) + 150);
  };
  for (const t of ereignisse) document.addEventListener(t, auf, true);
  setTimeout(auf, 3000);
}
function langDruck(el, wenn) {
  let uhr = null, x0 = 0, y0 = 0;
  const weg = () => { clearTimeout(uhr); uhr = null; el.classList.remove("gedrueckt"); };
  el.addEventListener("pointerdown", (ev) => {
    x0 = ev.clientX; y0 = ev.clientY;
    el.classList.add("gedrueckt");
    uhr = setTimeout(() => {
      uhr = null; el.classList.remove("gedrueckt");
      druckGeschluckt = true; druckHaelt = true;
      try { if (navigator.vibrate) navigator.vibrate(25); } catch (x) {   }
      druckSperre();
      wenn(x0, y0);
    }, 480);
  });
  el.addEventListener("pointermove", (ev) => { if (uhr && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) weg(); });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(t, weg);
  el.addEventListener("contextmenu", (ev) => ev.preventDefault());
}
function druckMenue(x, y, punkte, reakt) {
  const m = $("#druck-menue");
  m.textContent = "";
  if (reakt) {
    const l = document.createElement("div"); l.className = "reakt-leiste";
    for (const em of REAKTIONEN) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = em; if (reakt.mein === em) b.className = "an";
      b.onclick = () => { druckMenueZu(); reakt.tun(em); };
      l.appendChild(b);
    }
    m.appendChild(l);
  }
  for (const p of punkte) {
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
    if (p.rot) b.className = "rot";
    if (p.symbol) b.appendChild(p.symbol);
    b.appendChild(document.createTextNode(p.text));
    b.onclick = () => { druckMenueZu(); p.tun(); };
    m.appendChild(b);
  }
  $("#druck-schleier").classList.remove("weg");
  m.classList.remove("weg");
  const r = { width: m.offsetWidth, height: m.offsetHeight };
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const vv = window.visualViewport, oben = vv ? vv.offsetTop : 0, hoch = vv ? vv.height : window.innerHeight;
  const links = vv ? vv.offsetLeft : 0, breit = vv ? vv.width : window.innerWidth;
  let top = y + 12;
  if (top + r.height > oben + hoch - 16) top = y - r.height - 12;
  m.style.left = Math.max(links + 16, Math.min(links + breit - r.width - 16, x - r.width / 2)) + "px";
  m.style.top = Math.max(oben + 16, Math.min(oben + hoch - r.height - 16, top)) + "px";
}
function druckMenueZu() { $("#druck-menue").classList.add("weg"); $("#druck-schleier").classList.add("weg"); }
$("#druck-schleier").onclick = druckMenueZu;
function personSymbol() { return symbolSvg(["M12 12.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z", "M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"], "20"); }
function kontaktOeffnen(adr) { window.kontaktFenster(adr); }
let frageAntwort = null;
function bestaetigen(titel, text, ja, symbol, art, stand) {
  if (frageAntwort) frageAntwort(false);
  standKasten(stand || null);
  if (!symbol && art !== "ok") symbol = warnSymbol();
  const box = $("#frage-box"), farbe = (symbol && symbol.dataset && symbol.dataset.warn) ? "rot" : "";
  if (farbe) box.classList.add(farbe);
  $("#frage-feld").classList.add("weg");
  $("#frage-symbol").textContent = "";
  $("#frage-symbol").appendChild(symbol || muellSymbol());
  $("#frage-titel").textContent = titel;
  $("#frage-text").textContent = text || "";
  $("#frage-ja").textContent = ja || "Löschen";
  $("#frage-schleier").classList.remove("weg");
  return new Promise((ok) => { frageAntwort = ok; }).then((a) => { if (farbe) box.classList.remove(farbe); return a; });
}
function hakenSymbol() {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.innerHTML = '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 12.5l2.8 2.8L16.5 9.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>';
  return s;
}
const LINK_MUSTER = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
function textMitLinks(text) {
  const s = String(text == null ? "" : text), f = document.createDocumentFragment();
  let i = 0;
  for (const m of s.matchAll(LINK_MUSTER)) {
    const roh = m[0].replace(/[.,;:!?)\]}»"'“”’]+$/, "");
    let url = null;
    try { url = new URL(/^www\./i.test(roh) ? "https://" + roh : roh); } catch (x) { url = null; }
    if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) continue;
    if (m.index > i) f.appendChild(document.createTextNode(s.slice(i, m.index)));
    const a = document.createElement("span"); a.className = "nachricht-link"; a.setAttribute("role", "link"); a.textContent = roh;
    a.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); linkOeffnen(url); });
    f.appendChild(a); i = m.index + roh.length;
  }
  if (i < s.length) f.appendChild(document.createTextNode(s.slice(i)));
  return f;
}
async function linkOeffnen(url) {
  let kopiert = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url.href); kopiert = true; } } catch (x) { kopiert = false; }
  if (!kopiert) {
    const t = document.createElement("textarea"); t.value = url.href; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, url.href.length);
    try { kopiert = document.execCommand("copy"); } catch (x) { kopiert = false; }
    t.remove();
  }
  const html = document.documentElement; html.classList.add("frage-ueber");
  try {
    await hinweisFenster(kopiert ? "Link kopiert" : "Link",
      kopiert ? "„" + url.hostname.replace(/^www\./, "") + "“ – zum Öffnen im Browser oben einfügen. Die Seite sieht dabei deine IP-Adresse."
        : "Kopieren ging nicht. Der Link lautet: " + url.href, "info");
  } finally { html.classList.remove("frage-ueber"); }
}
async function nameFragen(titel, wert) {
  const p = bestaetigen(titel, "", "Speichern", stiftSymbol());
  $("#frage-symbol").textContent = "";
  $("#frage-symbol").appendChild(stiftSymbol());
  $("#frage-symbol svg").classList.add("stift-gross");
  const f = $("#frage-feld");
  f.value = wert || ""; f.placeholder = "Name";
  f.classList.remove("weg");
  const ok = await p;
  f.blur(); f.classList.add("weg");
  const neu = f.value.trim().slice(0, 48);
  return ok && neu ? neu : null;
}
$("#frage-feld").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); frageZu(true); } };
function frageZu(antwort) {
  $("#frage-schleier").classList.add("weg");
  const ok = frageAntwort; frageAntwort = null;
  if (ok) ok(antwort);
}
$("#frage-ja").onclick = () => frageZu(true);
$("#frage-nein").onclick = () => frageZu(false);
$("#frage-schleier").onclick = (e) => { if (e.target === $("#frage-schleier") && !anfrageFest) frageZu(false); };
var chatAuswahl = null;
function chatAuswahlListe() { return [...new Set(nachrichten.map((e) => e.wer))].filter((a) => !systemChat(a)); }
function chatAuswahlZeigen() {
  const n = chatAuswahl ? chatAuswahl.size : 0, alle = chatAuswahlListe();
  $("#chat-auswahl-zahl").innerHTML = "<b>" + n + "</b><span>ausgewählt</span>";
  $("#b-chat-auswahl-weg").disabled = n === 0;
  $("#b-chat-auswahl-weg").textContent = "Löschen";
  $("#b-chat-auswahl-alle").textContent = n && n === alle.length ? "Keine" : "Alle";
  $("#chat-auswahl-leiste").classList.toggle("weg", !chatAuswahl);
  $("#t-chats").classList.toggle("chat-auswahl", !!chatAuswahl);
  $("#chat-liste").classList.toggle("auswahl-an", !!chatAuswahl);
}
function chatAuswahlAn(adr) {
  chatAuswahl = new Set(adr && !systemChat(adr) ? [adr] : []);
  if (bereich !== "chats") $("#d-chats").click();
  chatListeZeigen(); chatAuswahlZeigen();
}
function chatAuswahlAus() { if (!chatAuswahl) return; chatAuswahl = null; chatListeZeigen(); chatAuswahlZeigen(); }
function chatAuswahlTippen(adr, zeile) {
  if (systemChat(adr)) return;
  if (chatAuswahl.has(adr)) chatAuswahl.delete(adr); else chatAuswahl.add(adr);
  zeile.classList.toggle("gewaehlt", chatAuswahl.has(adr));
  chatAuswahlZeigen();
}
$("#b-chat-auswahl-nein").onclick = chatAuswahlAus;
$("#b-chat-auswahl-alle").onclick = () => {
  if (!chatAuswahl) return;
  const alle = chatAuswahlListe();
  chatAuswahl = chatAuswahl.size === alle.length ? new Set() : new Set(alle);
  chatListeZeigen(); chatAuswahlZeigen();
};
$("#b-chat-auswahl-weg").onclick = async () => {
  const n = chatAuswahl ? chatAuswahl.size : 0;
  if (!n) return;
  if (!await bestaetigen(n === 1 ? "Chat löschen?" : n + " Chats löschen?", "Alle Nachrichten " + (n === 1 ? "dieses Chats" : "dieser Chats") + " werden gelöscht. Die Kontakte bleiben.")) return;
  const weg = chatAuswahl;
  chatZuletztWeg([...weg]);
  geraetWegMerken(nachrichten.filter((e) => weg.has(e.wer) && !systemChat(e.wer)));
  nachrichten = nachrichten.filter((e) => !weg.has(e.wer) || systemChat(e.wer));
  speichern(); tonAufraeumen();
  if (offenerChat && weg.has(offenerChat)) blasenZeigen();
  chatAuswahl = null;
  chatListeZeigen(); chatAuswahlZeigen();
  melde(n === 1 ? "Chat gelöscht ✓" : n + " Chats gelöscht ✓", "ok");
};

async function chatVerlaufLoeschen(adr) {
  if (systemChat(adr)) return;
  if (!await bestaetigen("Chat leeren?", "Alle Nachrichten mit " + nameVon(adr) + " werden gelöscht. Der Kontakt bleibt.", "Leeren")) return;
  chatZuletztWeg([adr]);
  geraetWegMerken(nachrichten.filter((e) => e.wer === adr));
  nachrichten = nachrichten.filter((e) => e.wer !== adr);
  speichern();
  tonAufraeumen();
  if (offenerChat === adr) blasenZeigen();
  chatListeZeigen();
  melde("Chat geleert ✓", "ok");
}
async function nachrichtLoeschen(e) {
  if (systemChat(e.wer)) return;
  if (e.r === "aus" && e.mid && e.art !== "geheim" && e.art !== "offcode") {
    const w = await loeschWahl("Nachricht löschen?", "Wähle unten: nur bei dir oder bei allen, die sie bekommen haben. Das lässt sich nicht rückgängig machen.");
    if (!w) return;
    if (w === "alle" && !await nachrichtFuerAlle(e)) { hinweisFenster("Nicht bei allen gelöscht", "Der Löschauftrag kam nicht überall an – die Nachricht bleibt, damit du es nochmal versuchen kannst.", "info"); return; }
  } else if (!await bestaetigen("Nachricht löschen?", "Die Nachricht verschwindet nur auf diesem Handy.", "Löschen")) return;
  geraetWegMerken(nachrichten.filter((x) => x === e || (fuerGeraetPasst(x) && fuerGeraetId(x) === fuerGeraetId(e))));
  nachrichten = nachrichten.filter((x) => x !== e);
  speichern();
  if (e.art === "sprache") { if (tonSpielt && tonSpielt.e === e) tonHalt(); delete tonStelle[e.id]; tonAufraeumen(); }
  if (e.art === "video") tonAufraeumen();
  blasenZeigen(true);
  chatListeZeigen();
}
const LOESCH_TAGE = 10;
function loeschMerkliste() {
  const l = lies("weg_auftraege", {}), grenze = Date.now() - LOESCH_TAGE * 86400000, r = {};
  for (const k of Object.keys(l)) if (l[k] && l[k].t > grenze) r[k] = l[k];
  return r;
}
function loeschGemerkt(mid, von) { const l = loeschMerkliste(); return !!(mid && l[mid] && l[mid].a === von); }
function loeschMerken(mid, von) { const l = loeschMerkliste(); l[mid] = { a: von, t: Date.now() }; schreib("weg_auftraege", l); }
const WEG_MEINE_MAX = 12;
function meineWegListe() {
  const grenze = Date.now() - LOESCH_TAGE * 86400000;
  return lies("weg_meine", []).filter((x) => x && typeof x.i === "string" && /^[0-9a-f]{16}$/.test(x.i) && (x.w === "o" || x.w === "n") && x.t > grenze).slice(-WEG_MEINE_MAX);
}
function meineWegMerken(mid, w) {
  if (!mid) return;
  schreib("weg_meine", meineWegListe().filter((x) => x.i !== mid).concat([{ i: mid, w, t: Date.now() }]).slice(-WEG_MEINE_MAX));
}
function wegNachholen(k, dw) {
  if (!Array.isArray(dw) || !k) return;
  for (const x of dw.slice(0, WEG_MEINE_MAX)) {
    if (!Array.isArray(x) || typeof x[0] !== "string" || !/^[0-9a-f]{16}$/.test(x[0]) || (x[1] !== "o" && x[1] !== "n")) continue;
    if (loeschGemerkt(x[0], k.adresse)) continue;
    try { loeschAuftragEmpfangen({ k, inhalt: { i: x[0], w: x[1] } }); } catch (y) {   }
  }
}
async function loeschWahl(titel, text) {
  const nein = $("#frage-nein"); let nurMich = false;
  const merk = () => { nurMich = true; };
  nein.addEventListener("click", merk, { capture: true });
  const p = bestaetigen(titel, text, "Für alle löschen");
  nein.textContent = "Nur für mich";
  let alle = false;
  try { alle = await p; } finally { nein.removeEventListener("click", merk, { capture: true }); nein.textContent = "Abbrechen"; }
  return alle ? "alle" : nurMich ? "mich" : "";
}
window.loeschWahl = loeschWahl;
async function loeschAuftragAn(k, inhalt) {
  try { const code = await paketBauen(k, "d", inhalt); if (!code) return false; const a = await ruf("/api/senden", { an: k.adresse, code, still: true }); return !!(a && a.ok); }
  catch (x) { return false; }
}
async function nachrichtFuerAlle(e) {
  const inhalt = { i: e.mid, w: "n" }, grp = gruppeVon(e.wer);
  meineWegMerken(e.mid, "n");
  if (grp) return (await anGruppe(grp, "d", inhalt, null, true)) === 0;
  const k = kontakte.find((x) => x.adresse === e.wer && x.pub);
  return k ? loeschAuftragAn(k, inhalt) : false;
}
async function beitragFuerAlle(e) {
  const inhalt = { i: e.mid, w: "o" };
  meineWegMerken(e.mid, "o");
  const an = kontakte.filter((k) => k.pub && !k.einseitig && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse)));
  let schief = 0;
  for (const k of an) { if (!await loeschAuftragAn(k, inhalt)) schief++; await new Promise((ok) => setTimeout(ok, 250)); }
  return schief;
}
window.beitragFuerAlle = beitragFuerAlle;
function loeschAuftragEmpfangen(auf) {
  const x = auf.inhalt || {}, mid = typeof x.i === "string" && /^[0-9a-f]{16}$/.test(x.i) ? x.i : "";
  if (!mid) return false;
  const von = auf.k.adresse;
  loeschMerken(mid, von);
  if (x.w === "o") {
    const vor = oeffentlich.length;
    oeffentlich = oeffentlich.filter((o) => !(o.mid === mid && o.von === von));
    if (oeffentlich.length === vor) return false;
    schreib("oeffentlich", oeffentlich); oeffListeZeigen(); zahlZeigen(); tonAufraeumen();
    return true;
  }
  const weg = nachrichten.filter((n) => n.mid === mid && n.r === "ein" && (n.von ? n.von === von : n.wer === von));
  if (!weg.length) return false;
  if (tonSpielt && weg.includes(tonSpielt.e)) tonHalt();
  nachrichten = nachrichten.filter((n) => !weg.includes(n));
  speichern(); tonAufraeumen(); blasenZeigen(true); chatListeZeigen();
  return true;
}
async function kommentarLoeschen(e, c) {
  if (!e || !c || c.a !== meineAdresse) return;
  if (!await bestaetigen("Kommentar löschen?", "Er verschwindet bei allen. Das lässt sich nicht rückgängig machen.", "Löschen")) return;
  e.kmWeg = (e.kmWeg || []).concat([c.i]).slice(-100);
  e.km = (e.km || []).filter((y) => y.i !== c.i); e.kmw = (e.kmw || []).filter((y) => y.i !== c.i);
  schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  try { window.gespraechNeu && window.gespraechNeu(); } catch (x) {   }
  if (e.von === "ich") { try { await oeffZaehlerVerteilen(e); } catch (x) {   } return; }
  const k = kontakte.find((x) => x.adresse === e.von && x.pub);
  try {
    if (!k) throw new Error("kein Kontakt");
    const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "r", { i: e.mid, e: meineReakt(e.rx) || "", kd: c.i }), still: true });
    if (!a || !a.ok) throw new Error("abgelehnt");
  } catch (x) { melde("Löschen nicht angekommen – bitte später nochmal", "fehler"); }
}
window.kommentarLoeschen = kommentarLoeschen;
function kontaktSuchenStarten() {
  const s = $("#chat-suche"); if (!s) return;
  s.value = ""; $("#chat-suche-feld").classList.remove("weg");
  window.scrollTo(0, 0);
  try { s.focus({ preventScroll: true }); } catch (x) { s.focus(); }
  chatListeZeigen();
}
function wappenSymbol() { return symbolSvg(["M12 2.8l7.5 3.2v5.4c0 4.6-3.1 8.5-7.5 9.8-4.4-1.3-7.5-5.2-7.5-9.8V6z", "M8.6 12.1l2.4 2.4 4.4-4.6"], "20"); }
function kontaktSuchenPunkt() { return { text: "Kontakt suchen", symbol: symbolSvg(["M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z", "M16 16l4.5 4.5"], "20"), tun: kontaktSuchenStarten }; }
function chatMenue(adr, x, y) {
  const ungelesen = nachrichten.some((e) => e.wer === adr && e.neu);
  if (systemChat(adr)) {
    const p = [{ text: "Chat öffnen", symbol: symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), tun: () => chatOeffnen(adr) }];
    if (ungelesen) p.push({ text: "Als gelesen markieren", symbol: symbolSvg(["M4.5 12.5l4.5 4.5L19.5 6.5"], "20"), tun: () => { for (const e of nachrichten) if (e.wer === adr) e.neu = false; speichern(); chatListeZeigen(); } });
    p.push(kontaktSuchenPunkt());
    druckMenue(x, y, p);
    return;
  }
  const punkte = [
    { text: "Chat öffnen", symbol: symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), tun: () => chatOeffnen(adr) },
    istGruppe(adr) ? { text: "Mitglieder", symbol: personSymbol(), tun: () => gruppeMitglieder(adr) }
      : { text: "Kontakt anzeigen", symbol: personSymbol(), tun: () => kontaktOeffnen(adr) },
    ...(istGruppe(adr) || !kontakte.some((c) => c.adresse === adr) ? [] : [{ text: "Schutz anzeigen", symbol: wappenSymbol(), tun: () => window.kontaktFenster(adr, { schutz: true }) }]),
    kontaktSuchenPunkt()
  ];
  if (ungelesen) punkte.push({ text: "Als gelesen markieren", symbol: symbolSvg(["M4.5 12.5l4.5 4.5L19.5 6.5"], "20"), tun: () => {
    for (const e of nachrichten) if (e.wer === adr) e.neu = false;
    speichern(); chatListeZeigen();
  } });
  if (!istGruppe(adr)) {
    const k = kontakte.find((c) => c.adresse === adr);
    if (k && k.pub) punkte.push({ text: "Kontakt weitergeben", symbol: weiterSymbol(), tun: () => vorstellenStarten(k) });
    if (k) punkte.push(sperrMenuePunkt(adr));
  }
  if (istGruppe(adr)) punkte.push({ text: "Aus Gruppe austreten", symbol: austretenSymbol(), rot: true, tun: () => gruppeAustreten(adr) });
  else punkte.push({ text: "Chat löschen", symbol: muellSymbol(), rot: true, tun: () => chatAuswahlAn(adr) });
  druckMenue(x, y, punkte);
}

$("#chat-name").onclick = () => { if (!offenerChat || adminChat(offenerChat) || offenerChat === CHAT_BV) return; if (istGruppe(offenerChat)) gruppeZeigen(offenerChat); else kontaktOeffnen(offenerChat); };
function zahnradSymbol() { return symbolSvg(["M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z", "M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1.1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1.1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h0a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v0a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"], "21"); }
function austretenSymbol() { return symbolSvg(["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "M16 17l5-5-5-5", "M21 12H9"], "20"); }
function gruppeMitglieder(adr) { window.gruppeFenster(adr); }
async function gruppeUmbenennen(adr) {
  const g = gruppeVon(adr); if (!g) return;
  const neu = await nameFragen("Gruppe umbenennen", g.name);
  if (!neu || neu === g.name) return;
  g.name = (nameSauber(neu) || g.name).slice(0, 48); schreib("gruppen", gruppen);
  if (offenerChat === adr) $("#chat-name").textContent = g.name;
  chatListeZeigen();
}
function gruppeRausEmpfangen(auf) {
  if (!auf.g) return;
  const g = gruppen.find((x) => x.id === auf.g.id); if (!g) return;
  const vorher = g.m.length; g.m = g.m.filter((a) => a !== auf.k.adresse);
  const warWeg = (g.weg || []).includes(auf.k.adresse);
  if (!warWeg) g.weg = (g.weg || []).concat([auf.k.adresse]).slice(-100);
  if (g.m.length === vorher) { if (!warWeg) schreib("gruppen", gruppen); return; }
  schreib("gruppen", gruppen);
  vorstellZeile("g:" + g.id, "„" + nameVon(auf.k.adresse, "g:" + g.id) + "“ ist aus der Gruppe ausgetreten", true);
  try { chatListeZeigen(); } catch (x) {   }
  torNeuZeigen();
}
async function gruppeAustreten(adr) {
  const g = gruppeVon(adr); if (!g) return;
  if (!await bestaetigen("Aus der Gruppe austreten?", "„" + g.name + "“ und alle Nachrichten darin verschwinden von diesem Handy.", "Austreten", rotSymbol(austretenSymbol()))) return;
  { const r = lies("gruppen_raus", {}); r[g.id] = Date.now(); schreib("gruppen_raus", r); }
  try { await anGruppe(g, "x", {}, null, true); } catch (x) {   }
  gruppen = gruppen.filter((x) => x.id !== g.id); schreib("gruppen", gruppen);
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => e.wer !== adr); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); } speichern(); tonAufraeumen();
  offenerChat = null; chatListeZeigen(); zeigeBereich("chats");
  melde("Aus „" + g.name + "“ ausgetreten ✓", "ok");
}
function gruppeMenue(adr) {
  const gg = gruppeVon(adr); if (!gg) return;
  window.chatEinstellungen(gg.name, (gg.m.length + 1) + " Mitglieder", [
    { text: "Immer als verdeckte Nachricht senden", an: !!gg.rubbel, symbol: schlossSymbol("20"), tun: () => {
      const g = gruppeVon(adr); if (!g) return; g.rubbel = !g.rubbel; schreib("gruppen", gruppen); verdecktSetzen(false);
      melde(g.rubbel ? "🔒 In „" + g.name + "“ geht ab jetzt alles als verdeckte Nachricht" : "Verdeckte Nachricht in „" + g.name + "“ wieder aus", "ok"); } },
    { text: "Immer Tarnstimme", an: !!gg.inkognito, symbol: inkognitoSymbol(), tun: () => {
      const g = gruppeVon(adr); if (!g) return; g.inkognito = !g.inkognito; schreib("gruppen", gruppen);
      melde(g.inkognito ? "In „" + g.name + "“ geht jede Sprachnachricht mit Tarnstimme" : "Tarnstimme in „" + g.name + "“ wieder nur auf Wunsch", "ok"); } },
    { text: "Mitglieder", symbol: personSymbol(), tun: () => gruppeMitglieder(adr) },
    { text: "Mitglied hinzufügen", symbol: weiterSymbol(), tun: () => window.gruppeFenster(adr, true) },
    { text: "Gruppe umbenennen", symbol: stiftSymbol(), tun: () => gruppeUmbenennen(adr) },
    ...(window.gruppenbildAendern ? [{ text: "Gruppenbild", symbol: symbolSvg(["M4 5.5h16v13H4z", "M4 15.5l4.5-4.5 4 4 3-3 4.5 4.5", "M15.5 9.2a1.2 1.2 0 1 0 0-.1"], "20"), tun: () => window.gruppenbildAendern(adr) }] : []),
    { text: "Chat leeren", symbol: muellSymbol(), rot: true, tun: () => chatVerlaufLoeschen(adr) },
    { text: "Aus Gruppe austreten", symbol: austretenSymbol(), rot: true, tun: () => gruppeAustreten(adr) }
  ]);
}
function gruppeZeigen(adr) { gruppeMenue(adr); }
$("#b-chat-leeren").appendChild(muellSymbol());
$("#b-chat-leeren").onclick = () => {
  if (!offenerChat) return;
  if (istGruppe(offenerChat)) { gruppeZeigen(offenerChat); return; }
  const adr = offenerChat, k = kontakte.find((x) => x.adresse === adr);
  if (systemChat(adr)) return;
  window.chatEinstellungen(k ? k.name : nameVon(adr), "Chat-Einstellungen", [
    { text: "Immer als verdeckte Nachricht senden", an: !!(k && k.rubbel), symbol: schlossSymbol("20"), tun: () => {
      if (!k) return; k.rubbel = !k.rubbel; schreib("kontakte", kontakte); verdecktSetzen(false);
      melde(k.rubbel ? "🔒 An " + k.name + " geht ab jetzt alles als verdeckte Nachricht" : "Verdeckte Nachricht bei " + k.name + " wieder aus", "ok"); } },
    { text: "Immer Tarnstimme", an: !!(k && k.inkognito), symbol: inkognitoSymbol(), tun: () => {
      if (!k) return; k.inkognito = !k.inkognito; schreib("kontakte", kontakte);
      melde(k.inkognito ? "An " + k.name + " geht jede Sprachnachricht mit Tarnstimme" : "Tarnstimme bei " + k.name + " wieder nur auf Wunsch", "ok"); } },
    ...(k && k.pub && !k.getrennt ? [{ text: "Kontakt weitergeben", symbol: weiterSymbol(), tun: () => vorstellenStarten(k, true) }] : []),
    ...(istOfflineKurier() && k && k.pub && !k.getrennt ? [{ text: "Kontakt fürs OFFK3Y-Gerät senden", symbol: qrSymbol(), tun: () => kontaktFuersGeraet(k) }] : []),
    { text: "Kontakt anzeigen", symbol: personSymbol(), tun: () => kontaktOeffnen(adr) },
    ...(k ? [sperrMenuePunkt(adr)] : []),
    { text: "Chat leeren", symbol: muellSymbol(), rot: true, tun: () => chatVerlaufLoeschen(adr) }
  ]);
};
function offcodeSendenFragen(name) {
  return bestaetigen("Offline-Kontakt senden?", "Achtung – du sendest deinen Offline-Kontakt-Code an „" + name + "“. Damit kann „" + name + "“ dich auf seinem OFFK3Y-Gerät hinzufügen. Die Nachricht bleibt nur 24 Stunden im Chat.", "Senden", qrSymbol());
}
async function kontaktFuersGeraet(k) {
  if (!k.offline && !await bestaetigen("Trotzdem senden?", "„" + k.name + "“ hat soweit dein OFFK3Y weiß kein OFFK3Y-Gerät. „" + k.name + "“ sieht davon nichts, erst wenn „" + k.name + "“ ein OFFK3Y-Gerät verbindet.", "Trotzdem senden", qrSymbol())) return;
  if (!await offcodeSendenFragen(k.name)) return;
  offcodeSenden(k.adresse, false);
}
$("#b-chat-zu").onclick = () => { try { $("#chat-feld").blur(); } catch (x) {   } aufnahmeVerwerfen(); tonPause(); offenerChat = null; chatListeZeigen(); zeigeBereich("chats"); };

const tonSpieler = new Audio();
tonSpieler.preload = "auto";
try { tonSpieler.setAttribute("playsinline", ""); } catch (x) {   }
let tonNr = 0;
let tonSpielt = null;
const tonStelle = {};
const tonWavSpeicher = {};
function tonAnzeige(fort, dauer, e, sek) { fort.style.width = Math.min(100, sek * 1000 / (e.d || 1) * 100) + "%"; dauer.textContent = dauerText(sek ? sek * 1000 : e.d); }
function tonHalt() {
  if (!tonSpielt) return;
  try { tonSpieler.pause(); } catch (x) {   }
  const s = tonSpielt; tonSpielt = null;
  s.knopf.textContent = ""; s.knopf.appendChild(spielSymbol(false));
  tonAnzeige(s.fort, s.dauer, s.e, tonStelle[s.e.id] || 0);
  if (s.url) { try { URL.revokeObjectURL(s.url); } catch (x) {   } }
}
function tonPause() {
  if (!tonSpielt || tonSpielt.pause) return;
  try { tonSpieler.pause(); } catch (x) {   }
  tonSpielt.pause = true; tonStelle[tonSpielt.e.id] = tonSpieler.currentTime || 0;
  tonSpielt.knopf.textContent = ""; tonSpielt.knopf.appendChild(spielSymbol(false));
}
document.addEventListener("visibilitychange", () => { if (document.hidden) tonPause(); });
function tonNaechste(knopf) {
  const bl = knopf.closest(".bl");
  let n = bl && bl.isConnected ? bl.nextElementSibling : null;
  while (n && !n.matches(".bl, .bl-spiel")) n = n.nextElementSibling;
  return n && n.classList.contains("sprache") ? n.querySelector(".ton-knopf") : null;
}
const tonIstStille = () => !!tonStille && tonSpieler.src === tonStille;
tonSpieler.ontimeupdate = () => {
  if (tonIstStille() || !tonSpielt || tonSpielt.pause || tonSpielt.zieht) return;
  if (!tonSpielt.knopf.isConnected || !tonSpielt.knopf.getClientRects().length) { tonPause(); return; }
  const ms = tonSpieler.currentTime * 1000, d = tonSpielt.e.d || 1;
  tonSpielt.fort.style.width = Math.min(100, ms / d * 100) + "%";
  tonSpielt.dauer.textContent = dauerText(ms);
};
tonSpieler.onended = () => {
  if (tonIstStille()) return;
  const s = tonSpielt; if (!s) return;
  delete tonStelle[s.e.id]; tonHalt();
  const n = tonNaechste(s.knopf); if (n) n.click();
};
function tonSpringen(sek) { try { tonSpieler.currentTime = Math.max(0, sek); } catch (x) {   } }
function tonWav(puffer) {
  const n = puffer.length, kanaele = puffer.numberOfChannels, rate = puffer.sampleRate;
  const b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const txt = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  txt(36, "data"); v.setUint32(40, n * 2, true);
  const spuren = []; for (let c = 0; c < kanaele; c++) spuren.push(puffer.getChannelData(c));
  for (let i = 0; i < n; i++) {
    let s = 0; for (let c = 0; c < kanaele; c++) s += spuren[c][i];
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s / kanaele)) * 32000, true);
  }
  return new Blob([b], { type: "audio/wav" });
}
async function tonAlsWav(blob) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Ctx) return null;
  const roh = await blob.arrayBuffer();
  const ctx = new Ctx(1, 1, 44100);
  const puffer = await new Promise((ok, fehler) => {
    try { const p = ctx.decodeAudioData(roh, ok, fehler); if (p && typeof p.then === "function") p.then(ok, fehler); } catch (x) { fehler(x); }
  });
  return puffer ? tonWav(puffer) : null;
}
let tonStille = null;
function tonFreigeben() {
  try {
    if (!tonStille) { const b = new ArrayBuffer(44 + 320), v = new DataView(b), t = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      t(0, "RIFF"); v.setUint32(4, 36 + 320, true); t(8, "WAVE"); t(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, "data"); v.setUint32(40, 320, true);
      tonStille = URL.createObjectURL(new Blob([b], { type: "audio/wav" })); }
    tonSpieler.src = tonStille;
    const p = tonSpieler.play(); if (p && p.catch) p.catch(() => {});
  } catch (x) {   }
}
function tonStarten(url, ab) {
  tonSpieler.src = url;
  if (ab) tonSpieler.addEventListener("loadedmetadata", () => { if (tonSpieler.src === url) tonSpringen(ab); }, { once: true });
  return tonSpieler.play();
}
function tonZiehen(reihe, spur, fort, dauer, e) {
  let aktiv = false, sek = 0, id = null;
  const stelle = (x) => { const r = spur.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / (r.width || 1))) * (e.d || 0) / 1000; };
  const zeig = () => { fort.style.width = Math.min(100, sek * 1000 / (e.d || 1) * 100) + "%"; dauer.textContent = dauerText(sek * 1000); };
  const ende = (gilt) => {
    if (!aktiv) return; aktiv = false; reihe.classList.remove("zieht");
    try { reihe.releasePointerCapture(id); } catch (x) {   }
    const s = tonSpielt && tonSpielt.e.id === e.id ? tonSpielt : null;
    if (s) s.zieht = false;
    if (!gilt) { if (s && !s.pause) return; tonAnzeige(fort, dauer, e, tonStelle[e.id] || 0); return; }
    if (sek * 1000 >= (e.d || 0) - 300) sek = 0;
    tonStelle[e.id] = sek;
    if (s) tonSpringen(sek);
    zeig();
  };
  reihe.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest(".ton-knopf") || (ev.button && ev.button !== 0)) return;
    ev.stopPropagation();
    aktiv = true; id = ev.pointerId; sek = stelle(ev.clientX);
    try { reihe.setPointerCapture(id); } catch (x) {   }
  });
  reihe.addEventListener("pointermove", (ev) => {
    if (!aktiv) return;
    reihe.classList.add("zieht");
    const s = tonSpielt && tonSpielt.e.id === e.id ? tonSpielt : null; if (s) s.zieht = true;
    sek = stelle(ev.clientX); zeig();
  });
  reihe.addEventListener("pointerup", () => ende(true));
  reihe.addEventListener("pointercancel", () => ende(false));
  reihe.addEventListener("click", (ev) => { if (!ev.target.closest(".ton-knopf")) ev.stopPropagation(); });
}
function tonBlase(b, e) {
  const reihe = document.createElement("div"); reihe.className = "ton";
  const knopf = document.createElement("button"); knopf.type = "button"; knopf.className = "ton-knopf";
  knopf.setAttribute("aria-label", "Sprachnachricht abspielen");
  knopf.appendChild(spielSymbol(false));
  const spur = document.createElement("span"); spur.className = "ton-spur";
  const fort = document.createElement("i"); fort.className = "ton-fort"; spur.appendChild(fort);
  const dauer = document.createElement("span"); dauer.className = "ton-dauer"; dauer.textContent = dauerText(e.d);
  reihe.appendChild(knopf); reihe.appendChild(spur); reihe.appendChild(dauer);
  b.appendChild(reihe);
  tonZiehen(reihe, spur, fort, dauer, e);
  if (tonSpielt && tonSpielt.e.id === e.id) {
    tonSpielt.knopf = knopf; tonSpielt.fort = fort; tonSpielt.dauer = dauer;
    knopf.textContent = ""; knopf.appendChild(spielSymbol(!tonSpielt.pause));
    if (tonSpielt.pause) tonAnzeige(fort, dauer, e, tonStelle[e.id] || 0);
  } else if (tonStelle[e.id]) tonAnzeige(fort, dauer, e, tonStelle[e.id]);
  knopf.onclick = async () => {
    const nr = ++tonNr;
    if (tonSpielt && tonSpielt.e.id === e.id) {
      if (!tonSpielt.pause) { tonPause(); return; }
      tonSpielt.pause = false; tonSpielt.nr = nr; tonSpielt.knopf.textContent = ""; tonSpielt.knopf.appendChild(spielSymbol(true));
      try { await tonSpieler.play(); } catch (x) { tonHalt(); }
      return;
    }
    tonHalt();
    tonFreigeben();
    let blob = null;
    try { blob = await tonHolen(e.id); } catch (x) { blob = null; }
    if (nr !== tonNr) return;
    if (!blob) { melde("Diese Sprachnachricht ist auf dem Handy nicht mehr da.", "fehler"); return; }
    tonSpielt = { e, knopf, fort, dauer, nr, pause: false, url: null };
    knopf.innerHTML = '<svg class="dreh" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round"/></svg>';
    const ab = tonStelle[e.id] || 0;
    const versuch = async (b) => {
      const url = URL.createObjectURL(b);
      if (!tonSpielt || tonSpielt.nr !== nr) { URL.revokeObjectURL(url); return false; }
      if (tonSpielt.url) { try { URL.revokeObjectURL(tonSpielt.url); } catch (x) {   } }
      tonSpielt.url = url;
      await tonStarten(url, ab);
      return true;
    };
    let ok = false, verweigert = false, grund = "";
    const fertigWav = tonWavSpeicher[e.id];
    if (fertigWav) { try { ok = await versuch(fertigWav); } catch (x) { verweigert = x && x.name === "NotAllowedError"; } }
    else if (window.okTon && (window.okTon.ist(blob.type) || await window.okTon.erkennt(blob))) {
      let w = null; try { w = await window.okTon.alsWav(blob); } catch (x) { w = null; grund = (x && (x.message || x.type || x.name)) || "Entpacker"; }
      if (w && tonSpielt && tonSpielt.nr === nr) { tonWavSpeicher[e.id] = w; try { ok = await versuch(w); } catch (x) { verweigert = x && x.name === "NotAllowedError"; } }
    }
    else {
      const typ = String(blob.type || "").split(";")[0];
      if (!typ || tonSpieler.canPlayType(typ) !== "") { try { ok = await versuch(blob); } catch (x) { verweigert = x && x.name === "NotAllowedError"; } }
      if (!ok && !verweigert && tonSpielt && tonSpielt.nr === nr) {
        let w = null; try { w = await tonAlsWav(blob); } catch (x) { w = null; }
        if (w) { tonWavSpeicher[e.id] = w; try { ok = await versuch(w); } catch (x) { verweigert = x && x.name === "NotAllowedError"; } }
      }
    }
    if (!tonSpielt || tonSpielt.nr !== nr) return;
    if (!ok) {
      tonHalt();
      melde(verweigert ? "Bitte nochmal auf ▶ tippen." : "Diese Sprachnachricht kann dieses Handy leider nicht abspielen." + (grund ? " (" + grund + ")" : ""), verweigert ? "ok" : "fehler");
      return;
    }
    tonSpielt.knopf.textContent = ""; tonSpielt.knopf.appendChild(spielSymbol(true));
  };
}

let aufnahme = null;
function eingabeKnoepfe() {
  { const f = $("#chat-feld"), z = $("#feld-zaehler");
    if (z) { const max = f.maxLength > 0 ? f.maxLength : TEXT_MAX, n = f.value.length; z.textContent = n > max * 0.8 ? n + " / " + max : ""; z.classList.toggle("knapp", n > max * 0.95); z.classList.toggle("voll", n >= max - 5); } }
  const leer = !$("#chat-feld").value.trim();
  const nimmt = !!aufnahme;
  $("#b-send").classList.toggle("weg", leer && !nimmt);
  $("#b-verdeckt").classList.toggle("weg", leer || nimmt);
  const kk = kontakte.find((x) => x.adresse === offenerChat);
  $("#b-knobeln").classList.toggle("weg", !leer || nimmt || !kk || !kk.pub);
  if (window.fotoKnopfZeigen) window.fotoKnopfZeigen(leer && !nimmt && ((kk && kk.pub && !kk.getrennt) || !!gruppeVon(offenerChat)));
  const ink = nimmt && !!aufnahme.ink;
  $("#aufnahme").classList.toggle("roboter", ink);
  $("#b-mikro").classList.toggle("weg", !leer || nimmt);
  $("#chat-feld").classList.toggle("weg", nimmt);
  $("#aufnahme").classList.toggle("weg", !nimmt);
  $("#b-ton-weg").classList.toggle("weg", !nimmt);
}
function tonNeuAn() {
  return !!window.okTon;
}
function tonFormat() {
  for (const m of ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"]) {
    try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; } catch (x) {   }
  }
  return "";
}
const istBtMikro = (d) => /bluetooth|headset|hands.?free|\bbt\b|airpods|buds|\bsco\b/i.test((d && d.label) || "");
async function handyMikro() {
  try {
    const alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.label);
    if (!alle.some(istBtMikro)) return null;
    const frei = alle.filter((d) => !istBtMikro(d) && d.deviceId !== "default" && d.deviceId !== "communications");
    const d = frei.find((x) => /speaker|built|intern|eingebaut|bottom|handset|phone|mikro|micro/i.test(x.label)) || frei[0];
    return d ? d.deviceId : null;
  } catch (x) { return null; }
}
async function mikroOeffnen() {
  const basis = { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
  const id = await handyMikro();
  let s;
  const versuche = [id ? Object.assign({ deviceId: { exact: id } }, basis) : basis, basis, true];
  for (let i = 0; i < versuche.length; i++) {
    if (i > 0 && versuche[i] === versuche[i - 1]) continue;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: versuche[i] }); break; }
    catch (x) { if (i === versuche.length - 1 || (x && (x.name === "NotAllowedError" || x.name === "SecurityError"))) throw x; }
  }
  if (!id && istBtMikro(s.getAudioTracks()[0])) {
    const id2 = await handyMikro();
    if (id2) { try { const s2 = await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ deviceId: { exact: id2 } }, basis) }); s.getTracks().forEach((t) => t.stop()); s = s2; } catch (x) {   } }
  }
  return s;
}
$("#b-mikro").onclick = () => aufnahmeStarten(null);
async function aufnahmeStarten(ziele) {
  const k = ziele ? null : kontakte.find((x) => x.adresse === offenerChat), grp = ziele ? null : gruppeVon(offenerChat);
  if (aufnahme || (!ziele && !grp && (!k || !k.pub)) || (ziele && !ziele.length)) return;
  if (!window.MediaRecorder || !navigator.mediaDevices) { melde("Dieses Handy kann hier nicht aufnehmen.", "fehler"); return; }
  fxKontextWecken();
  let strom;
  $("#b-mikro").classList.add("startet");
  window.mikroFreigabe = true;
  try {
    strom = await mikroOeffnen();
  } catch (x) {
    $("#b-mikro").classList.remove("startet");
    const n = (x && x.name) || "";
    melde(n === "NotAllowedError" || n === "SecurityError" || !n ? "Mikrofon nicht erlaubt – in den Einstellungen freigeben." : "Mikrofon ließ sich nicht öffnen (" + n + ")", "fehler"); return;
  }
  finally { window.mikroFreigabe = false; document.documentElement.classList.remove("kc-vorhang"); }
  $("#b-mikro").classList.remove("startet");
  const format = tonFormat();
  const opt = format ? { mimeType: format, audioBitsPerSecond: TON_BITS } : { audioBitsPerSecond: TON_BITS };
  const fx = fxAnschliessen(strom);
  if (fx) { fxBauen(fx, "roboter"); try { if (fxKtx.state !== "running") await fxKtx.resume(); } catch (x) {   } }
  let rec, recFx = null;
  try { rec = new MediaRecorder(strom, opt); }
  catch (x) { strom.getTracks().forEach((t) => t.stop()); if (fx) fxTrennen(fx); melde("Aufnehmen geht hier nicht.", "fehler"); return; }
  if (fx) { try { recFx = new MediaRecorder(fx.ziel.stream, opt); } catch (x) { recFx = null; } }
  const an = ziele ? ziele[0] : grp ? offenerChat : k.adresse;
  const pflicht = ziele ? ziele.some((z) => inkognitoImmer(z)) : inkognitoImmer(an);
  if (pflicht && !recFx) { strom.getTracks().forEach((t) => t.stop()); if (fx) fxTrennen(fx); melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); return; }
  const a = { rec, recFx, strom, teile: [], teileFx: [], start: Date.now(), uhr: null, verwerfen: false, an, ziele: ziele || null, fx, ink: pflicht,
    pausiert: false, pauseSeit: 0, pausenMs: 0, voll: false };
  aufnahme = a;
  if (tonNeuAn() && fxKtx) {
    try { if (fxKtx.state !== "running") await fxKtx.resume(); } catch (x) {   }
    a.pcm = window.okTon.anschliessen(fxKtx, strom, () => a.pausiert);
  }
  rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) a.teile.push(ev.data); };
  if (recFx) recFx.ondataavailable = (ev) => { if (ev.data && ev.data.size) a.teileFx.push(ev.data); };
  const fxFertig = recFx ? new Promise((ok) => { recFx.onstop = ok; }) : Promise.resolve();
  rec.onstop = async () => {
    const ende = Date.now();
    if (recFx && recFx.state !== "inactive") setTimeout(() => { try { recFx.stop(); } catch (x) {   } }, a.ink ? 700 : 0);
    await Promise.race([fxFertig, new Promise((ok) => setTimeout(ok, 2500))]);
    a.strom.getTracks().forEach((t) => t.stop());
    if (a.pcm) { try { a.pcm.ab(); } catch (x) {   } }
    if (a.fx) fxTrennen(a.fx);
    clearInterval(a.uhr);
    const dauer = Math.min(TON_MAX_MS, aufnahmeMs(a, ende));
    if (aufnahme === a) aufnahme = null;
    eingabeKnoepfe();
    const fertig = (n, gut) => { if (a.ziele) document.dispatchEvent(new CustomEvent("blatt-ton-fertig", { detail: { n, gut: gut == null ? n : gut } })); };
    if (a.verwerfen || dauer < 700) { fertig(0); return; }
    const ink = !!a.ink;
    const teile = ink ? a.teileFx : a.teile;
    if (!teile.length && !(ink && a.pcm)) { if (ink) melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); fertig(0); return; }
    let blob = !teile.length ? null : new Blob(teile, { type: (ink ? recFx.mimeType : rec.mimeType) || format || "audio/webm" });
    if (a.pcm) {
      try { blob = await window.okTon.fertig(a.pcm, dauer / 1000, !!a.ink); } catch (x) {   }
    }
    if (!blob) { melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); fertig(0); return; }
    if (a.ziele) { let gut = 0; for (const z of a.ziele) if (await tonSenden(z, blob, dauer, ink ? "roboter" : "")) gut++; fertig(a.ziele.length, gut); }
    else tonSenden(a.an, blob, dauer, ink ? "roboter" : "");
  };
  rec.onstart = () => { a.start = Date.now(); a.los = true; $("#ton-zeit").textContent = "0:00"; };
  rec.start(1000);
  if (recFx) { try { recFx.start(1000); } catch (x) { a.recFx = null; a.ink = false; if (pflicht) { a.verwerfen = true; melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); try { rec.stop(); } catch (y) {   } } } }
  try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {   }
  $("#ton-zeit").textContent = "…";
  a.uhr = setInterval(() => {
    if (!a.los) return;
    const ms = Math.min(TON_MAX_MS, aufnahmeMs(a));
    $("#ton-zeit").textContent = dauerText(ms);
    if (ms >= TON_MAX_MS && !a.pausiert && a.rec.state === "recording") aufnahmePause(true);
  }, 250);
  eingabeKnoepfe();
};
function inkognitoImmer(adr) {
  const a = adr || offenerChat, g = gruppeVon(a);
  if (g) return !!g.inkognito;
  const k = kontakte.find((x) => x.adresse === a); return !!(k && k.inkognito);
}
const WZ_ZEICHEN = {
  verdeckt: '<path d="M8.2 10.2V7.6a3.8 3.8 0 0 1 7.6 0v2.6"/><path d="M12 9.4l6 3.3v6.1l-6 3.3-6-3.3v-6.1z"/><circle cx="12" cy="15" r="1.3"/><path d="M12 16.3v2.2"/>',
  tarnfoto: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.4"/>',
  inkognito: '<path d="M2 12h2.5l2-5 3 10 3-12 3 14 2.5-9 1.5 4H22"/>',
  geheim: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/>'
};
function wasserzeichen(b) {
  const art = Object.keys(WZ_ZEICHEN).find((k) => b.classList.contains(k)); if (!art) return;
  const r = document.createElement("span"); r.className = "bl-wz"; r.setAttribute("aria-hidden", "true");
  const s = document.createElementNS(SVG_NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.innerHTML = WZ_ZEICHEN[art];
  r.appendChild(s); b.classList.add("mit-wz"); b.insertBefore(r, b.firstChild);
}
function inkognitoSymbol(gr) { return symbolSvg(["M2 12h2.5l2-5 3 10 3-12 3 14 2.5-9 1.5 4H22"], gr || "20"); }
function aufnahmeMs(a, jetzt) { const j = jetzt || Date.now(); return j - a.start - a.pausenMs - (a.pausiert ? j - a.pauseSeit : 0); }
function aufnahmePause(voll) {
  const a = aufnahme; if (!a || !a.los) return;
  if (a.pausiert) {
    if (a.voll) return;
    const spur = a.strom && a.strom.getAudioTracks()[0];
    if (spur && spur.readyState === "ended") { melde("Das Handy hat das Mikrofon beim Minimieren beendet – jetzt senden oder mit ✕ verwerfen.", "fehler"); return; }
    try { a.rec.resume(); if (a.recFx && a.recFx.state === "paused") a.recFx.resume(); } catch (x) { return; }
    a.pausenMs += Date.now() - a.pauseSeit; a.pausiert = false;
  } else {
    try { a.rec.pause(); if (a.recFx && a.recFx.state === "recording") a.recFx.pause(); } catch (x) { melde("Pause geht auf diesem Handy nicht.", "fehler"); return; }
    a.pausiert = true; a.pauseSeit = Date.now(); if (voll) a.voll = true;
    try { if (voll && navigator.vibrate) navigator.vibrate([30, 60, 30]); } catch (x) {   }
  }
}
document.addEventListener("visibilitychange", () => { if (document.hidden && aufnahme && aufnahme.los && !aufnahme.pausiert) aufnahmePause(false); });
function aufnahmeVerwerfen() {
  if (!aufnahme) return;
  aufnahme.verwerfen = true;
  if (aufnahme.rec.state !== "inactive") aufnahme.rec.stop();
}
$("#b-ton-weg").onclick = aufnahmeVerwerfen;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    tonPause();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
});
let letzteBeruehrung = 0, tastaturZuBis = 0;
document.addEventListener("pointerdown", () => { letzteBeruehrung = Date.now(); }, true);
document.addEventListener("focusout", (e) => {
  const t = e.target;
  if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
  if (Date.now() - letzteBeruehrung > 400) tastaturZuBis = Date.now() + 500;
}, true);
document.addEventListener("click", (e) => {
  if (Date.now() < tastaturZuBis) { e.preventDefault(); e.stopPropagation(); tastaturZuBis = 0; }
}, true);
async function tonInhalt(blob, dauer, fxName, n) {
  const i = { d: dauer, m: blob.type || "audio/webm", fx: fxName || "" };
  if (blob.size <= INLINE_MAX) { i.b = await blobZuB64(blob); return i; }
  const a = await medienAblegenGross(blob, n, 192); i.r = a.r; i.s = a.s; return i;
}
async function tonSenden(adr, blob, dauer, fxName) {
  const grp = gruppeVon(adr);
  if (grp) {
    const e = unterwegsAn(merken({ wer: adr, r: "aus", art: "sprache", d: dauer, t: Date.now(), mid: neueMid(), fx: fxName || undefined }));
    try { await tonLegen(e.id, blob); } catch (x) { e.kaputt = true; }
    speichern();
    if (offenerChat === adr) blasenZeigen();
    let nicht = null;
    try { nicht = (await anGruppeWer(grp, "s", await tonInhalt(blob, dauer, fxName, grp.m.length), e.mid)).nicht; } catch (x) {   }
    if (!nicht || nicht.length) { e.f = true; e.na = nicht || grp.m.slice(); speichern(); if (offenerChat === adr) blasenZeigen(); }
    unterwegsAus(e);
    chatListeZeigen();
    return !e.f;
  }
  const k = kontakte.find((x) => x.adresse === adr);
  if (!k || !k.pub) return;
  const e = unterwegsAn(merken({ wer: k.adresse, r: "aus", art: "sprache", d: dauer, t: Date.now(), mid: neueMid(), fx: fxName || undefined }));
  try { await tonLegen(e.id, blob); } catch (x) { e.kaputt = true; }
  speichern();
  if (offenerChat === k.adresse) blasenZeigen();
  try {
    const paket = await paketBauen(k, "s", await tonInhalt(blob, dauer, fxName, 1), null, e.mid);
    if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
    const antwort = await ruf("/api/senden", { an: k.adresse, code: paket });
    if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
  } catch (x) {
    e.f = true;
    speichern();
    if (offenerChat === k.adresse) blasenZeigen();
  }
  unterwegsAus(e);
  chatListeZeigen();
  return !e.f;
}

const STILLE_ARTEN = ["r", "z", "w", "y", "h", "i"];
let reaktPushAn = "";
async function anGruppe(g, art, inhalt, mid, still) { return (await anGruppeWer(g, art, inhalt, mid, still)).schief.length; }
async function anGruppeWer(g, art, inhalt, mid, still, nur) {
  const schief = [];
  const wen = (a) => kontakte.find((x) => x.adresse === a && x.pub) || (g.pk && g.pk[a] ? { adresse: a, pub: g.pk[a], name: "" } : null);
  const ziel = nur ? g.m.filter((a) => nur.includes(a)) : g.m;
  const fehlen = ziel.filter((a) => !wen(a));
  for (const a of ziel) {
    const k = wen(a);
    if (!k) continue;
    if (typeof istGesperrt === "function" && istGesperrt(a)) continue;
    if (kontaktZu(a)) continue;
    const offen = wartetAufAnnahme(k);
    try {
      const paket = await paketBauen(k, art, inhalt, g, mid);
      if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
      if (offen) anfrageLaeuft = true;
      let antwort;
      const still = STILLE_ARTEN.indexOf(art) >= 0 && !(art === "r" && reaktPushAn && k.adresse === reaktPushAn);
      try { antwort = await ruf("/api/senden", still ? { an: k.adresse, code: paket, still: true } : { an: k.adresse, code: paket }); } finally { if (offen) anfrageLaeuft = false; }
      if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
    } catch (x) { schief.push(a); }
  }
  if (fehlen.length && !still) melde(namenListe(fehlen.map((a) => nameVon(a, "g:" + g.id))) + (fehlen.length === 1 ? " ist" : " sind") + " nicht in deinen Kontakten und " + (fehlen.length === 1 ? "bekommt" : "bekommen") + " die Nachricht nicht", "fehler");
  return { schief, fehlen, nicht: schief.concat(fehlen) };
}
window.anGruppeWer = anGruppeWer;
function codecRotWeg(adr, code) { nachrichten = nachrichten.filter((e) => !(e.f && e.wer === adr && e.art === "geheim" && e.code === code)); }
function codecRotMerken(adr, code, mid) { codecRotWeg(adr, code); merken({ wer: adr, r: "aus", art: "geheim", t: Date.now(), code, mid, f: true }); }
async function ausweisZeilen() {
  try {
    const b = lies("au_mein_b", ""), r = b ? await auPruefen(b, meineAdresse, meinOeffentlich) : "";
    if (r === "ok") return [["OFFK3Y-Ausweis", "bestätigt", true], ["bestätigt am", new Date(auLesen(b).tag * 86400000).toLocaleDateString("de-DE")]];
    const t = Number(lies("au_anm_t", 0)) || 0;
    return t ? [["OFFK3Y-Ausweis", "beantragt – wartet auf Bestätigung", false], ["beantragt am", window.nachrichtDetails.datum(t)]]
      : [["OFFK3Y-Ausweis", "noch nicht beantragt", false]];
  } catch (x) { return []; }
}
async function kurierDetails(e) {
  const nd = window.nachrichtDetails; if (!nd || !e) return;
  const aus = e.r === "aus", g = gruppeVon(e.wer), sd = e.sd || (aus && e.mid ? sdFertig.get(e.mid) : null) || null;
  const chatName = nameVon(e.wer), wer = !aus && g && e.von ? nameVon(e.von, e.wer) : chatName, geheim = e.art === "geheim";
  const art = { text: "Nachricht", sprache: "Sprachnachricht", bild: "Foto", video: "Video", geheim: "Codec-Nachricht" }[e.art] || "Nachricht";
  const ende = (e.t || Date.now()) + (geheim ? QRYPTO_MS : NORMAL_MS);
  const d = { titel: (aus ? "Gesendet · " : "Empfangen · ") + art, unter: (aus ? "an " : "von ") + wer + " · " + nd.datum(e.t) };
  if (!sd) {
    d.hinweis = aus && e.f ? "Diese Nachricht ist nicht beim Server angekommen – darum gibt es keine Schutz-Details." :
      "Für diese Nachricht wurden noch keine Details erfasst – sie ist älter als die Nachrichten-Details (ab V 1.29.26.K).";
    d.zeiten = [[aus ? "geschrieben" : "angekommen", nd.datum(e.t)], ["löscht sich", nd.datum(ende) + " (" + nd.rest(ende) + ")"]];
    d.ausweis = await ausweisZeilen();
    nd.zeigen(d); return;
  }
  const tor = sd.tr === 1, torUnb = sd.tr !== 0 && sd.tr !== 1, alle = sd.n > 1 ? " · alle " + sd.n : "";
  d.schichten = [
    ["Ende-zu-Ende", "ECDH P-256 · AES-256-GCM", true],
    ["Quantenschutz", sd.q ? "ML-KEM-768 (hybrid)" + alle : "nicht aktiv", !!sd.q],
    ...(sd.gs === undefined ? [] : [["Persönlich gescannt", sd.gs ? "Geheimnis vom Scannen" + alle : "nicht aktiv", !!sd.gs]]),
    ["Briefkasten-Schlüssel", sd.v === 3 ? "wechselnd" : "fest", sd.v === 3],
    ["Doppelte Hülle", sd.h2 ? "Tagesschlüssel" + (sd.hq ? " + ML-KEM-768" : "") + " · AES-256-GCM" + alle : "nicht aktiv", !!sd.h2],
    [aus ? "Über Tor gesendet" : "Absender über Tor", tor ? "abgeschirmt" : torUnb ? "unbekannt" : "nein – IP sichtbar", tor],
    ["Briefgröße verschleiert", "einheitlich aufgefüllt", true]];
  if (geheim) d.schichten.unshift(["Innere Hülle", "OFFK3Y-Gerät · hier unlesbar", true]);
  if (!aus) d.extra = [["Absender bestätigt", "Schlüssel passt zum Kontakt", true]];
  const netz = [tor ? "Tor-Netz" : torUnb ? "Netz" : "Internet (ohne Tor)", tor ? "abgeschirmt" : torUnb ? "unbekannt" : "Verbindung sichtbar", tor ? 1 : torUnb ? 2 : 0];
  d.weg = aus ? [...(geheim ? [["dein OFFK3Y-Gerät", "QR-Film", 1]] : []), ["dein Kurier", nd.uhr(e.t), 1], netz,
      ["OFFK3Y-Server", e.f ? "nicht angenommen" : nd.uhr(sd.sa) + " angenommen", e.f ? 0 : 1], [g ? "Kuriere der Gruppe" : "Kurier " + chatName, "holt ab, wenn online", 2]]
    : [["Kurier " + wer, "", 1], netz, ["OFFK3Y-Server", nd.uhr(sd.sa) + " angenommen", 1], ["dein Kurier", nd.uhr(sd.an), 1], ...(geheim ? [["dein OFFK3Y-Gerät", "zum Lesen scannen", 2]] : [])];
  d.zeiten = aus ? [["geschrieben", nd.datum(e.t)], ["vom Server angenommen", e.f ? "nein" : nd.datum(sd.sa)]] : [["vom Server angenommen", nd.datum(sd.sa)], ["bei dir angekommen", nd.datum(sd.an)]];
  d.zeiten.push(["löscht sich", nd.datum(ende) + " (" + nd.rest(ende) + ")"]);
  const pfAlle = typeof sd.pf === "number" && sd.pf > 0 && sd.pf >= (sd.n || 1);
  d.server = [["Briefkasten", pfAlle ? "täglich wechselnd" : aus ? (g && sd.n > 1 ? sd.n + " Briefkästen" : adrKurz(g ? "" : e.wer)) : adrKurz(meineAdresse)], ["Größe", (sd.g || 0).toLocaleString("de-DE") + " Zeichen"],
    ["Uhrzeit", nd.uhr(sd.sa)], [aus ? "deine IP-Adresse" : "IP des Absenders", tor ? "verborgen (Tor)" : torUnb ? "unbekannt" : "sichtbar (ohne Tor)", !tor && !torUnb]];
  if (typeof sd.pf === "number") d.server.push(["Weg", pfAlle ? "Postfach" : sd.pf > 0 ? "Postfach (" + sd.pf + " von " + (sd.n || 1) + ")" : "Adresse", !pfAlle]);
  d.server.push(["Postfächer abgefragt", String(pfZahl)]);
  d.nicht = "Inhalt · Namen · Absender";
  d.ausweis = await ausweisZeilen();
  d.verfahren = "ECDH P-256 + AES-256-GCM" + (sd.q ? " + ML-KEM-768" : "") + (sd.gs ? " + Scan-Geheimnis (HMAC-SHA-256)" : "") + (sd.h2 ? (sd.hq ? " + Tagesschlüssel (ML-KEM-768 + AES-256-GCM)" : " + Tagesschlüssel (AES-256-GCM)") : "") + (geheim ? " · innen: OFFK3Y-Gerät" : "");
  nd.zeigen(d);
}
function adrKurz(a) { return /^[0-9a-f]{32}$/.test(a || "") ? a.slice(0, 4) + "…" : "–"; }
function nichtAngekommen(e) {
  const s = document.createElement("button"); s.type = "button"; s.className = "bl-nicht";
  const wer = gruppeVon(e.wer) && e.na && e.na.length ? " bei " + namenListe(e.na.map((a) => nameVon(a, e.wer))) : "";
  s.textContent = "Nicht angekommen" + wer + " · nochmal senden";
  s.onclick = (ev) => { ev.stopPropagation(); nochmalSenden(e); };
  return s;
}
let nochmalLaeuft = false;
const NOCHMAL_PAUSEN = [30, 60, 120, 300, 600, 1200, 1800, 3600], NOCHMAL_MAX_MS = 24 * 3600000;
async function nochmalVonSelbst() {
  if (nochmalLaeuft || sendeLaeuft || !eingerichtet() || (window.tresor && window.tresor.zu())) return;
  const jetzt = Date.now(), halt = new Set();
  const liste = nachrichten.filter((e) => e && e.r === "aus" && e.f && !e.u && jetzt - (e.t || 0) < NOCHMAL_MAX_MS).sort((x, y) => (x.t || 0) - (y.t || 0));
  for (const e of liste) {
    if (halt.has(e.wer)) continue;
    if (!e.nz) { e.nv = 0; e.nz = jetzt + NOCHMAL_PAUSEN[0] * 1000; halt.add(e.wer); continue; }
    if (e.nz > jetzt) { halt.add(e.wer); continue; }
    if (nochmalLaeuft || sendeLaeuft || (window.tresor && window.tresor.zu())) return;
    await nochmalSenden(e, true);
    if (e.f) { e.nv = (e.nv || 0) + 1; e.nz = Date.now() + NOCHMAL_PAUSEN[Math.min(e.nv, NOCHMAL_PAUSEN.length - 1)] * 1000; halt.add(e.wer); } else { delete e.nv; delete e.nz; }
    speichern();
  }
}
setInterval(() => { nochmalVonSelbst().catch(() => {}); }, 15000);
async function nochmalSenden(e, still) {
  if (nochmalLaeuft || !e || !e.f) return;
  const melde = still ? () => {} : (text, art) => window.melde(text, art);
  const g = gruppeVon(e.wer), k = g ? null : kontakte.find((x) => x.adresse === e.wer && x.pub);
  if (!g && !k) { melde("Nicht mehr in deinen Kontakten – nochmal senden geht nicht", "fehler"); return; }
  if (k && k.getrennt) { if (!still) getrenntMelden(k); return; }
  const nur = g && e.na && e.na.length ? e.na : null;
  let art, inhalt;
  if (e.art === "text") { art = e.verdeckt ? "v" : "t"; inhalt = e.text || ""; }
  else if (e.art === "sprache") {
    let blob = null; try { blob = e.kaputt ? null : await tonHolen(e.id); } catch (x) { blob = null; }
    if (!blob) { melde("Die Aufnahme ist nicht mehr da – bitte neu aufnehmen", "fehler"); return; }
    art = "s"; inhalt = { b: await blobZuB64(blob), d: e.d || 0, m: blob.type || "audio/webm", fx: e.fx || "" };
  } else if (e.art === "bild" || e.art === "video") {
    let m = null; try { m = window.medienNochmal ? await window.medienNochmal(e, g ? (nur || g.m).length : 1) : null; } catch (x) { m = null; }
    if (!m) { melde(e.art === "video" ? "Das Video ist nicht mehr da – bitte neu aufnehmen" : "Das Foto ist nicht mehr da – bitte neu senden", "fehler"); return; }
    art = m.art; inhalt = m.inhalt;
  } else if (e.art === "geheim" && (e.code || (e.cg && await codeNachladen(e)))) { art = "g"; inhalt = e.code; }
  else return;
  nochmalLaeuft = true; melde("Sende nochmal …", "ok");
  try {
    if (g) {
      const nicht = (await anGruppeWer(g, art, inhalt, e.mid, false, nur)).nicht;
      if (nicht.length) e.na = nicht; else { delete e.f; delete e.na; }
    } else {
      let ok = false;
      try {
        const paket = art === "g" ? ((await paketBauen(k, "g", inhalt, null, e.mid)) || inhalt) : await paketBauen(k, art, inhalt, null, e.mid);
        if (paket && paket.length <= PAKET_GROSS_MAX) { const r = await ruf("/api/senden", art === "g" ? { an: k.adresse, code: paket, kurz: true } : { an: k.adresse, code: paket }); ok = !!(r && r.ok); }
      } catch (x) { ok = false; }
      if (ok) delete e.f;
    }
  } finally { nochmalLaeuft = false; }
  speichern(); chatListeZeigen(); if (offenerChat === e.wer) blasenZeigen();
  if (!e.f) melde("Jetzt angekommen ✓", "ok");
}
function beitragEcht(k) { return !!(k && k.pub && !k.einseitig && !k.getrennt && !istGesperrt(k.adresse)); }
function naBereinigen() {
  let geaendert = false;
  for (const e of oeffentlich) {
    if (e.von !== "ich" || !e.na) continue;
    const rest = e.na.filter((a) => beitragEcht(kontakte.find((k) => k.adresse === a)));
    if (rest.length !== e.na.length) { geaendert = true; if (rest.length) e.na = rest; else delete e.na; }
  }
  if (geaendert) schreib("oeffentlich", oeffentlich);
}
function oeffNicht(e) {
  const s = document.createElement("button"); s.type = "button"; s.className = "oeff-nicht";
  s.textContent = "Nicht angekommen bei " + namenListe(e.na.map((a) => nameVon(a))) + " · nochmal senden";
  s.onclick = (ev) => { ev.stopPropagation(); oeffNochmal(e); };
  return s;
}
async function oeffNochmal(e) {
  if (nochmalLaeuft || sendeLaeuft || !e || !e.na || !e.na.length) return;
  let art = "o", inhalt = e.text != null ? e.text : e.code;
  if (e.bild || e.video) {
    let m = null; try { m = window.medienNochmal ? await window.medienNochmal(e, e.na.length, true) : null; } catch (x) { m = null; }
    if (!m) { melde(e.video ? "Das Video ist nicht mehr da – nochmal senden geht nicht" : "Das Foto ist nicht mehr da – nochmal senden geht nicht", "fehler"); return; }
    art = m.art; inhalt = m.inhalt;
  }
  nochmalLaeuft = true; melde("Sende nochmal …", "ok");
  const rest = [];
  try {
    for (const a of e.na) {
      const k = kontakte.find((x) => x.adresse === a);
      if (!beitragEcht(k)) continue;
      try {
        const paket = await paketBauen(k, art, inhalt, null, e.mid);
        if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
        const r = await ruf("/api/senden", { an: k.adresse, code: paket, leise: true });
        if (!r || !r.ok) rest.push(a);
      } catch (x) { rest.push(a); }
    }
  } finally { nochmalLaeuft = false; }
  if (rest.length) e.na = rest; else delete e.na;
  schreib("oeffentlich", oeffentlich); oeffListeZeigen();
  if (!rest.length) melde("Jetzt angekommen ✓", "ok");
}
window.oeffNicht = oeffNicht;
const bvSchreibbar = () => lies("problem_offen", false) === true;
function bvEingabe() {
  const an = offenerChat === CHAT_BV && bvSchreibbar();
  $("#t-chat").classList.toggle("bv-schreibt", an);
  if (offenerChat !== CHAT_BV) return;
  const f = $("#chat-feld");
  f.disabled = !an; $("#b-send").disabled = !an; $("#b-mikro").disabled = true;
  f.placeholder = an ? "Nachricht an OFFK3Y …" : "";
  if (!an && document.activeElement === f) f.blur();
  try { eingabeKnoepfe(); blasenPlatz(); } catch (x) {   }
}
function bvGeschlossen() {
  const war = bvSchreibbar();
  schreib("problem_offen", false); bvEingabe();
  if (!war) return;
  merken({ wer: CHAT_BV, r: "ein", art: "hinweis", text: "Chat geschlossen", s: "info", t: Date.now(), neu: offenerChat !== CHAT_BV, ku: 1,
           tx: "Dein Problem ist erledigt. Der Chat ist wieder geschlossen, bis du das nächste Problem meldest – dazu oben auf „OFFK3Y“ tippen → „Problem melden“." });
  speichern(); try { chatListeZeigen(); } catch (x) {   }
  if (offenerChat === CHAT_BV) { try { blasenZeigen(); } catch (x) {   } }
}
let nachtragLaeuft = false;
async function nachtragSenden() {
  const feld = $("#chat-feld"), text = feld.value.trim().slice(0, 1000);
  if (!text || nachtragLaeuft) return;
  nachtragLaeuft = true; $("#b-send").disabled = true;
  try {
    const w = await tagApi("/api/tag/werkstatt", {}, infoZeigen);
    if (!w || !w.ok || !w.wk_pub) throw (w && w.fehler) || "Server nicht erreichbar";
    const b64 = await problemVerschluesseln(text, w.wk_pub);
    const b64_admin = null;
    let b64_shop = null;
    try { b64_shop = await adminCodecKopie("Nachricht zum Problem", text); } catch (x) { b64_shop = null; }
    const a = await tagApi("/api/tag/nachtrag", { adr: meineAdresse, geheim, b64, b64_admin, b64_shop }, infoZeigen);
    if (!a || !a.ok) {
      if (a && a.zu) { bvGeschlossen(); }
      throw (a && a.fehler) || "Das hat nicht geklappt";
    }
    feld.value = ""; try { feldWachsen(); eingabeKnoepfe(); entwurfMerken(); } catch (x) {   }
    merken({ wer: CHAT_BV, r: "aus", art: "hinweis", text: "", tx: text, s: "info", t: Date.now(), ku: 1 });
    speichern(); chatListeZeigen();
    if (offenerChat === CHAT_BV) blasenZeigen();
  } catch (x) { infoZeigen("Nicht gesendet: " + String(x && x.message || x)); }
  finally { nachtragLaeuft = false; bvEingabe(); }
}
function haptik() {
  try { if (navigator.vibrate && navigator.vibrate(18)) return; } catch (x) {   }
  try {
    let l = document.getElementById("haptik-schalter");
    if (!l) {
      l = document.createElement("label"); l.id = "haptik-schalter"; l.setAttribute("aria-hidden", "true");
      l.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
      const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1; l.appendChild(i); document.body.appendChild(l);
    }
    l.click();
  } catch (x) {   }
}
async function textSenden() {
  if (offenerChat === CHAT_BV) { nachtragSenden(); return; }
  const feld = $("#chat-feld");
  const text = feld.value.trim().slice(0, TEXT_MAX);
  const grp = gruppeVon(offenerChat);
  const verdeckt = (verdecktAn || rubbelImmer()) && !!text, art = verdeckt ? "v" : "t";
  if (text) verdecktSetzen(false);
  if (offenerChat === CHAT_MEHRERE && text) {
    const ziele = mehrereAn.map((a) => kontakte.find((x) => x.adresse === a)).filter((k) => k && k.pub);
    feld.value = ""; feldWachsen(); eingabeKnoepfe(); entwurfMerken();
    let gut = 0;
    for (const k of ziele) {
      const e = unterwegsAn(merken({ wer: k.adresse, r: "aus", art: "text", text, t: Date.now(), mid: neueMid(), verdeckt: verdeckt || undefined }));
      try {
        const paket = await paketBauen(k, art, text, null, e.mid);
        const antwort = await ruf("/api/senden", { an: k.adresse, code: paket });
        if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
        gut++;
      } catch (x) { e.f = true; }
      delete e.u;
    }
    speichern(); mehrereAn = []; chatListeZeigen(); zeigeBereich("chats");
    if (gut === ziele.length) infoZeigen("An " + gut + " Kontakte verschickt");
    else melde(gut + " von " + ziele.length + " verschickt – Rest im Chat nochmal senden", "fehler");
    return;
  }
  if (grp && text) {
    feld.value = ""; feldWachsen(); eingabeKnoepfe(); entwurfMerken();
    const e = unterwegsAn(merken({ wer: offenerChat, r: "aus", art: "text", text, t: Date.now(), mid: neueMid(), verdeckt: verdeckt || undefined }));
    speichern(); blasenZeigen();
    const nicht = (await anGruppeWer(grp, art, text, e.mid)).nicht;
    if (nicht.length) { e.f = true; e.na = nicht; speichern(); if (offenerChat === "g:" + grp.id) blasenZeigen(); }
    unterwegsAus(e);
    chatListeZeigen();
    return;
  }
  const k = kontakte.find((x) => x.adresse === offenerChat);
  if (!text || !k || !k.pub) return;
  if (k.getrennt) { getrenntMelden(k); return; }
  feld.value = "";
  feldWachsen();
  eingabeKnoepfe();
  entwurfMerken();
  const e = unterwegsAn(merken({ wer: k.adresse, r: "aus", art: "text", text, t: Date.now(), mid: neueMid(), verdeckt: verdeckt || undefined }));
  speichern();
  blasenZeigen();
  try {
    const paket = await paketBauen(k, art, text, null, e.mid);
    const antwort = await ruf("/api/senden", { an: k.adresse, code: paket });
    if (!antwort.ok) throw new Error(antwort.fehler || "abgelehnt");
  } catch (x) {
    e.f = true;
    speichern();
    if (offenerChat === k.adresse) blasenZeigen();
  }
  unterwegsAus(e);
  chatListeZeigen();
  return !e.f;
}
$("#b-send").onclick = () => {
  haptik();
  if (aufnahme) { if (aufnahme.rec.state !== "inactive") aufnahme.rec.stop(); return; }
  textSenden();
};
$("#b-send").addEventListener("pointerdown", (ev) => { if (document.activeElement === $("#chat-feld")) ev.preventDefault(); });
function feldWachsen() {
  const f = $("#chat-feld");
  f.style.height = "40px";
  f.style.height = Math.min(120, Math.max(40, f.scrollHeight + 2)) + "px";
  blasenPlatz();
}
function blasenPlatz() {
  const e = document.querySelector("#t-chat .eingabe");
  if (!e || $("#t-chat").classList.contains("weg")) return;
  const b = $("#blasen");
  if (chatFest()) { b.style.paddingBottom = ""; b.style.minHeight = ""; return; }
  const platz = window.innerHeight - e.getBoundingClientRect().top + 14;
  const unter = document.documentElement.scrollHeight - (b.getBoundingClientRect().bottom + window.scrollY);
  b.style.paddingBottom = Math.max(16, Math.round(platz - unter)) + "px";
  b.style.minHeight = "";
  const kopfOben = $("#t-chat").getBoundingClientRect().top + window.scrollY;
  for (let runde = 0; runde < 4; runde++) {
    const fehlt = window.innerHeight + kopfOben - document.documentElement.scrollHeight;
    if (fehlt <= 0) break;
    b.style.minHeight = Math.ceil(b.getBoundingClientRect().height + fehlt) + "px";
  }
  const luecke = (e.getBoundingClientRect().top - 14) - (b.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(b).paddingBottom) || 0));
  if (luecke > 1) b.style.minHeight = Math.ceil(b.getBoundingClientRect().height + luecke) + "px";
}
window.addEventListener("resize", blasenPlatz);
document.querySelector("#t-chat .eingabe").addEventListener("transitionend", blasenPlatz);
$("#chat-feld").oninput = () => { feldWachsen(); eingabeKnoepfe(); entwurfMerken(); };
function istFeld(el) {
  return !!el && (el.tagName === "TEXTAREA" ||
    (el.tagName === "INPUT" && !/^(button|checkbox|radio|range|file|submit|reset|color)$/i.test(el.type || "")));
}
document.addEventListener("focusin", (ev) => {
  if (!istFeld(ev.target)) return;
  document.body.classList.add("tippt");
  setTimeout(tastaturAbstand, 350);
  setTimeout(tastaturAbstand, 800);
});
let chatFinger = false;
for (const ev of ["touchstart", "wheel"]) document.addEventListener(ev, (e) => {
  if (e.target && e.target.closest && e.target.closest("#blasen")) { untenHaltenBis = 0; chatFinger = ev === "touchstart"; }
}, { passive: true, capture: true });
for (const ev of ["touchend", "touchcancel"]) document.addEventListener(ev, () => { chatFinger = false; }, { passive: true, capture: true });
function chatUntenHalten() {
  if (!$("#t-chat") || $("#t-chat").classList.contains("weg")) return;
  if (chatFinger) return;
  if (chatFest()) { chatLage(); const b = $("#blasen"); if (b.scrollHeight - b.clientHeight - b.scrollTop > 1) b.scrollTop = b.scrollHeight; blasenUnten = true; return; }
  blasenPlatz();
  const ziel = document.documentElement.scrollHeight - window.innerHeight;
  if (Math.abs(window.scrollY - ziel) > 1) window.scrollTo(0, document.documentElement.scrollHeight);
}
let untenHaltenBis = 0;
function chatUntenFesthalten(ms) {
  const lief = untenHaltenBis > performance.now();
  untenHaltenBis = Math.max(untenHaltenBis, performance.now() + ms);
  if (lief) return;
  const schritt = () => {
    chatUntenHalten();
    if (performance.now() < untenHaltenBis) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}
document.addEventListener("focusout", () => {
  const el = document.documentElement;
  const warUnten = chatFest() ? blasenUnten : window.scrollY + window.innerHeight >= el.scrollHeight - 150;
  setTimeout(() => {
    if (istFeld(document.activeElement)) return;
    document.body.classList.remove("tippt");
    tastaturAbstand();
    if (warUnten) chatUntenFesthalten(800);
  }, 60);
});
function tastaturAbstand(ev) {
  const vv = window.visualViewport;
  if (chatFest()) {
    document.documentElement.style.setProperty("--tastatur", "0px");
    chatLage(); if (neuAnkerHalten()) return;
    if (blasenUnten && ev && ev.type === "resize") chatUntenFesthalten(800);
    return;
  }
  const tippt = document.body.classList.contains("tippt");
  const unten = vv && tippt ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
  document.documentElement.style.setProperty("--tastatur", unten + "px");
  if (tippt && $("#t-chat") && !$("#t-chat").classList.contains("weg")) {
    blasenPlatz();
    if (neuAnkerHalten()) return;
    window.scrollTo(0, document.documentElement.scrollHeight);
  } else if (tippt) {
    const f = document.activeElement;
    const sichtbar = vv ? vv.height : window.innerHeight;
    if (istFeld(f)) {
      const r = f.getBoundingClientRect();
      if (r.top < 70 || r.bottom > sichtbar - 20) {
        const ziel = f.closest(".kon-suche") || f;
        try { ziel.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (x) { ziel.scrollIntoView(true); }
      }
    }
  }
}
if (window.visualViewport) window.visualViewport.addEventListener("resize", tastaturAbstand);
$("#chat-feld").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); textSenden(); }
};



function pushKann() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
async function pushAnmelden(fragen) {
  if (!pushKann() || !geheim) return false;
  try {
    if (Notification.permission === "denied") return false;
    if (Notification.permission !== "granted") {
      if (!fragen) return false;
      if (await Notification.requestPermission() !== "granted") return false;
    }
    const reg = await navigator.serviceWorker.ready;
    let abo = await reg.pushManager.getSubscription();
    const s = await (await fetch(serverBasis() + "/api/push-schluessel", { cache: "no-store" })).json().catch(() => ({}));
    if (abo && s.ok && s.schluessel && abo.options && abo.options.applicationServerKey) {
      if (hex(new Uint8Array(abo.options.applicationServerKey)) !== hex(vonB64u(s.schluessel))) { try { await abo.unsubscribe(); } catch (x) {   } abo = null; }
    }
    if (!abo) {
      if (!s.ok || !s.schluessel) return false;
      abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vonB64u(s.schluessel) });
    }
    let istAdmin = false;
    try { istAdmin = adminEcht(false); } catch (x) {   }
    const a = istAdmin ? await ruf("/api/push-an", { geheim, abo: abo.toJSON() }) : { ok: false };
    const k = await klingelAnmelden(abo.toJSON());
    return !!a.ok || k;
  } catch (x) { return false; }
}
let pushGeprueft = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || Date.now() - pushGeprueft < 300000 || !pushKann() || Notification.permission !== "granted") return;
  if (!geheim || !meinPaar || !eingerichtet() || (window.tresor && window.tresor.zu()) || lies("push_aus", false)) return;
  pushGeprueft = Date.now();
  pushAnmelden(false).catch(() => {});
});
async function pushAbmelden() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const abo = await reg.pushManager.getSubscription();
    if (!abo) return;
    try { await ruf("/api/push-aus", { geheim, endpoint: abo.endpoint }); } catch (x) {   }
    await klingelAnmelden(null, true);
    await abo.unsubscribe();
  } catch (x) {   }
}
async function hinweiseWeg() {
  try {
    const regs = navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? await navigator.serviceWorker.getRegistrations()
      : [navigator.serviceWorker && await navigator.serviceWorker.getRegistration()].filter(Boolean);
    for (const reg of regs) { try { if (reg.getNotifications) (await reg.getNotifications()).forEach((n) => n.close()); } catch (x) {   } }
    if (navigator.clearAppBadge) navigator.clearAppBadge();
  } catch (x) {   }
}
async function altePushWeg() {
  try {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return;
    const meine = await navigator.serviceWorker.getRegistration();
    for (const reg of await navigator.serviceWorker.getRegistrations()) {
      if (meine && reg.scope === meine.scope) continue;
      try { (await reg.getNotifications()).forEach((n) => n.close()); } catch (x) {   }
      try {
        const abo = reg.pushManager && await reg.pushManager.getSubscription();
        if (abo) { try { await ruf("/api/push-aus", { geheim, endpoint: abo.endpoint }); } catch (x) {   } await abo.unsubscribe(); }
      } catch (x) {   }
    }
  } catch (x) {   }
}
function glockeSymbol() { return symbolSvg(["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z", "M10 20.5a2 2 0 0 0 4 0"], "20"); }
function pushFragen() {
  if (!meinName) { setTimeout(pushFragen, 3000); return; }
  if (!pushKann() || Notification.permission !== "default" || lies("push_aus", false)) return;
  const einschalten = async () => {
    const ok = await pushAnmelden(true);
    melde(ok ? "Benachrichtigungen an ✓" : "Benachrichtigungen nicht erlaubt – geht später im Menü (auf „OFFK3Y“ tippen)", ok ? "ok" : "fehler");
  };
  einschalten.imTipp = true;
  hinweisFenster("Benachrichtigungen einschalten?",
    "Dann meldet sich OFFK3Y, sobald eine Nachricht ankommt – auch wenn die App zu ist.",
    "glocke", "Einschalten", einschalten);
}
const appMitteilungen = () => !!(window.NotizenApp && typeof window.NotizenApp.mitteilungenAn === "function");
try { if (window.NotizenApp && typeof window.NotizenApp.immerVerbunden === "function" && !window.NotizenApp.immerVerbundenAn()) window.NotizenApp.immerVerbunden(true); } catch (x) {   }
$("#m-push").onchange = async () => {
  const k = $("#m-push");
  if (window.NotizenApp) {
    k.checked = appMitteilungen() ? !!window.NotizenApp.mitteilungenAn() : true;
    if (appMitteilungen() && typeof window.NotizenApp.mitteilungenEinstellungen === "function") window.NotizenApp.mitteilungenEinstellungen();
    else hinweisFenster("Benachrichtigungen", "Die App meldet neue Nachrichten selbst – auch wenn sie zu ist. Ein- und ausschalten: Android-Einstellungen → Apps → Notizen → Benachrichtigungen.", "info");
    return;
  }
  if (k.checked) {
    const ok = await pushAnmelden(true);
    k.checked = ok;
    if (ok) schreib("push_aus", false);
    if (!ok) hinweisFenster(Notification.permission === "denied" ? "Benachrichtigungen gesperrt" : "Benachrichtigungen gehen nicht",
      Notification.permission === "denied"
        ? "Benachrichtigungen sind im Handy gesperrt. iPhone: Einstellungen → Mitteilungen → OFFK3Y. Android: Einstellungen → Apps → Chrome bzw. OFFK3Y → Benachrichtigungen."
        : "Benachrichtigungen gehen gerade nicht. Bitte später nochmal einschalten.");
  } else {
    schreib("push_aus", true);
    await pushAbmelden();
  }
};
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", (ev) => {
  if (ev.data && ev.data.art === "post") postHolen(true);
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) hinweiseWeg(); });

const GESEHEN_MS = 9 * 24 * 60 * 60 * 1000;
let gesehenMem = null, gesehenUhr = null;
function gesehenLaden() {
  if (!gesehenMem) { gesehenMem = lies("gesehen", {}); const grenze = Date.now() - GESEHEN_MS; for (const n of Object.keys(gesehenMem)) if (gesehenMem[n] < grenze) delete gesehenMem[n]; }
  return gesehenMem;
}
let gesehenHalten = false;
function gesehenSpeichern() { if (gesehenHalten) return; if (!gesehenUhr) gesehenUhr = setTimeout(() => { gesehenUhr = null; schreib("gesehen", gesehenMem || {}); }, 300); }
const EINGANG_VERSUCHE = 10;
function eingangLesen() { const l = lies("eingang", []); return Array.isArray(l) ? l.filter((w) => w && typeof w.code === "string") : []; }
function eingangDazu(liste) {
  const l = eingangLesen(), da = new Set(l.map((w) => w.code)), dazu = [];
  for (const e of liste || []) if (e && typeof e.code === "string" && !da.has(e.code)) { da.add(e.code); dazu.push({ code: e.code, t: e.t, pf: e.pf }); }
  if (dazu.length) schreib("eingang", l.concat(dazu));
}
const quittOffen = [];
let quittMem = null;
const quittMarke = (code) => String(code).slice(-24);
function quittListe() {
  if (!quittMem) { quittMem = lies("quitt", {}) || {}; const grenze = Date.now() - GESEHEN_MS; for (const n of Object.keys(quittMem)) if (!(quittMem[n] > grenze)) delete quittMem[n]; }
  return quittMem;
}
function quittFach(g, post) {
  const da = quittListe(), neu = [];
  for (const p of post || []) {
    if (!p || typeof p.code !== "string") continue;
    if (Number.isSafeInteger(p.id) && p.id > 0) quittOffen.push({ g, id: p.id, code: p.code });
    if (!da[quittMarke(p.code)]) neu.push(p);
  }
  return neu;
}
async function quittNeu(faecher, geheimnisse) {
  const post = [], namen = Object.keys(faecher);
  if (!namen.length) return post;
  const zu = {};
  for (const g of geheimnisse) zu[await pfNummer(g)] = g;
  for (const f of namen) if (zu[f] && Array.isArray(faecher[f])) for (const p of quittFach(zu[f], faecher[f])) post.push({ code: p.code, t: p.t, pf: 1 });
  return post;
}
async function quittSenden(verarbeitet) {
  if (!quittOffen.length) return;
  const l = quittOffen.splice(0);
  let sicher = l;
  if (!verarbeitet) {
    const lager = new Set(eingangLesen().map((w) => w.code)), da = quittListe();
    const fest = await speicherFest("eingang");
    sicher = l.filter((w) => da[quittMarke(w.code)] || (fest && lager.has(w.code)));
    for (const w of l) if (!sicher.includes(w)) quittOffen.push(w);
  }
  if (!sicher.length) return;
  const merk = quittListe(), jetzt = Date.now();
  for (const w of sicher) merk[quittMarke(w.code)] = jetzt;
  schreib("quitt", merk);
  const je = new Map();
  for (const w of sicher) { if (!je.has(w.g)) je.set(w.g, []); je.get(w.g).push(w.id); }
  const eigen = [], paar = [];
  for (const [g, ids] of je) for (let i = 0; i < ids.length; i += 20) (g === geheim ? eigen : paar).push([g, ids.slice(i, i + 20)]);
  for (const teil of [eigen, paar]) {
    if (!teil.length) continue;
    const ab = window.AbortController ? new AbortController() : null, uhr = ab ? setTimeout(() => ab.abort(), 20000) : null;
    fetch(serverBasis() + "/api/quittung", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ g: teil }), signal: ab ? ab.signal : undefined })
      .catch(() => {   }).then(() => clearTimeout(uhr));
  }
}
async function speicherFest(name) {
  if (window.tresor && window.tresor.betrifft(name)) return window.tresor.offen() ? window.tresor.fest(name) : false;
  try { return localStorage.getItem("bvk_" + name) === JSON.stringify(lies(name, null)); } catch (x) { return false; }
}
function schonGesehen(auf) {
  if (!auf || !auf.kennung) return false;
  if (auf.zeit && Date.now() - auf.zeit > GESEHEN_MS) return true;
  const g = gesehenLaden();
  if (g[auf.kennung]) return true;
  g[auf.kennung] = Date.now();
  gesehenSpeichern();
  return false;
}
const GRUPPE_MAX = 50;
function gruppeMerken(g, von) {
  if (lies("gruppen_raus", {})[g.id]) return null;
  let da = gruppen.find((x) => x.id === g.id);
  if (von && da && da.entfernt && da.entfernt.includes(von)) return null;
  const mitglied = von && !da && Array.isArray(g.m) && g.m.includes(meineAdresse) && kontakte.some((c) => c.adresse === von && c.pub && !c.getrennt);
  if (von && !da && !mitglied) return null;
  if (von && !da && gruppen.length >= 300) return null;
  const andere = g.m.filter((a) => a !== meineAdresse && !(da && da.entfernt && da.entfernt.includes(a)) && !(da && da.weg && da.weg.includes(a)));
  if (!da) { da = { id: g.id, name: g.name, m: andere.slice(0, GRUPPE_MAX), t: Date.now() }; if (g.gr) da.gr = g.gr; gruppen.push(da); }
  else if (!von || da.m.includes(von) || da.gr === von) {
    da.name = g.name; for (const a of andere) if (da.m.indexOf(a) < 0 && da.m.length < GRUPPE_MAX) da.m.push(a); if (!da.gr && g.gr) da.gr = g.gr;
  } else if (da.weg && da.weg.includes(von)) {   }
  else if (da.m.length < GRUPPE_MAX) da.m.push(von);
  else return null;
  if (von && g.p && kontakte.some((c) => c.adresse === von && c.pub)) gruppeSchluesselLernen(da, g.p);
  schreib("gruppen", gruppen);
  return "g:" + g.id;
}
function gruppeSchluesselLernen(da, p) {
  let neu = false;
  for (const a of Object.keys(p)) {
    if (a === meineAdresse || !da.m.includes(a) || kontakte.some((c) => c.adresse === a && c.pub)) continue;
    da.pk = da.pk || {};
    if (da.pk[a]) continue;
    da.pk[a] = p[a]; neu = true;
  }
  if (neu) warteNochmal = true;
  return neu;
}
const UNBEKANNT_ARTEN = ["text", "sprache", "bild", "video", "reaktion", "gruppeRaus"];
async function unbekanntOeffnen(code) {
  try {
    const kand = [];
    for (const g of gruppen) if (g.pk) for (const a of Object.keys(g.pk)) {
      if (!g.m.includes(a) || kontakte.some((c) => c.adresse === a && c.pub) || kand.some((x) => x.adresse === a && x.pub === g.pk[a])) continue;
      kand.push({ adresse: a, pub: g.pk[a], name: "", fremd: true });
    }
    if (!kand.length) return null;
    const u = await paketOeffnen(code, kand);
    if (!u || !u.g || UNBEKANNT_ARTEN.indexOf(u.art) < 0) return null;
    const da = gruppen.find((x) => x.id === u.g.id);
    if (!da || !da.m.includes(u.k.adresse) || !da.pk || da.pk[u.k.adresse] !== u.k.pub) return null;
    return u;
  } catch (x) { return null; }
}
function kannHinzufuegen(adr, gadr) {
  const g = gruppeVon(gadr);
  return !!(g && g.pk && g.pk[adr] && g.m.includes(adr) && !kontakte.some((c) => c.adresse === adr && c.pub));
}
async function unbekanntHinzufuegen(adr, gadr) {
  if (!kannHinzufuegen(adr, gadr)) return;
  const vorher = kontakte.find((c) => c.adresse === adr);
  const name = await nameFragen("„" + nameVon(adr, gadr) + "“ als Kontakt hinzufügen", vorher ? vorher.name : "");
  if (!name || !kannHinzufuegen(adr, gadr)) return;
  const pub = gruppeVon(gadr).pk[adr];
  let k = kontakte.find((c) => c.adresse === adr);
  if (k) { k.pub = pub; k.name = freierName(name, adr); k.einseitig = true; delete k.getrennt; }
  else { k = { adresse: adr, name: freierName(name, adr), pub, einseitig: true }; kontakte.push(k); }
  kontakte.sort(nachNamen); schreib("kontakte", kontakte);
  klopferWeg(adr);
  try { if (bereich === "kon") kontakteZeigen(); } catch (x) {   }
  await verbindenSenden(k);
  if (offenerChat === gadr) blasenZeigen(true);
  chatListeZeigen();
}
window.unbekanntHinzufuegen = unbekanntHinzufuegen;
const DOPPELT_ARTEN = new Set(["text", "geheim", "sprache", "bild", "video"]);
let holenLaeuft = false;
function warteKappen(liste) {
  const WARTE_MAX = 300, WARTE_ZEICHEN = 1500000, aus = []; let n = 0;
  for (let i = liste.length - 1; i >= 0 && aus.length < WARTE_MAX; i--) {
    const w = liste[i], g = w && typeof w.code === "string" ? w.code.length : 0;
    if (n + g > WARTE_ZEICHEN) break;
    n += g; aus.unshift(w);
  }
  return aus;
}
let warteNochmal = true;
function unbekanntMelden() {
  if (Date.now() - lies("unbekannt_zuletzt", 0) < 600000) return;
  schreib("unbekannt_zuletzt", Date.now());
  hinweisFenster("Jemand möchte dir schreiben", "Eine Nachricht kam von jemandem, der noch nicht in deinen Kontakten ist. Tauscht eure Kontakt-Codes: Kontakte → „Mein Code“ und den Code des anderen mit dem Plus unten rechts scannen. Danach erscheint die Nachricht hier.",
    "info", "Zu den Kontakten", () => {
      nameFeld(false); zeige("#s-haupt");
      if (offenerChat) $("#b-chat-zu").onclick();
      $("#d-kon").onclick();
    });
}
let medienHolt = false;
let oeffFotoHolt = false;
async function oeffFotosNachholen() {
  if (oeffFotoHolt) return;
  const offen = oeffentlich.filter((e) => e && e.br && Date.now() >= (e.bn || 0)).slice(0, 5);
  if (!offen.length) return;
  oeffFotoHolt = true;
  let anders = false;
  try {
    for (const e of offen) {
      try { await tonLegen(e.bild, await medienHolen(e.br, e.bs, "image/jpeg")); delete e.br; delete e.bs; delete e.bn; anders = true; }
      catch (x) { if (x && x.endgueltig) { delete e.br; delete e.bs; delete e.bn; e.bweg = 1; anders = true; } else e.bn = Date.now() + 60000; }
    }
    schreib("oeffentlich", oeffentlich);
    if (anders) { try { oeffListeZeigen(); } catch (y) {   } }
  } finally { oeffFotoHolt = false; }
}
async function medienNachholen() {
  oeffFotosNachholen();
  if (medienHolt) return;
  const aufgeben = (e) => { delete e.mr; delete e.ms; delete e.mt; delete e.nt; };
  let alt = false;
  for (const e of nachrichten) if (e && e.mr && Date.now() - (e.mt || 0) >= 86400000) { aufgeben(e); alt = true; }
  if (alt) { speichern(); if (offenerChat) blasenZeigen(true); }
  const offen = nachrichten.filter((e) => e && e.kaputt && e.mr && Date.now() >= (e.nt || 0)).slice(0, 5);
  if (!offen.length) return;
  medienHolt = true;
  let anders = false;
  try {
    for (const e of offen) {
      try { await tonLegen(e.id, await medienHolen(e.mr, e.ms, "image/jpeg")); delete e.kaputt; aufgeben(e); anders = true; }
      catch (x) { if (x && x.endgueltig) { aufgeben(e); anders = true; } else e.nt = Date.now() + 60000; }
    }
    speichern();
    if (anders) { chatListeZeigen(); if (offenerChat && offen.some((e) => e.wer === offenerChat)) blasenZeigen(true); }
  } finally { medienHolt = false; }
}
let neuGemeldet = false;
function eingerichtet() { return !!meinName && (String(lies("support_wort", "") || "").trim().length >= 3 || (+lies("anm_runde", 0) || 0) >= ANM_RUNDE); }
function klingelDa(ids) {
  if (!geheim || !meinPaar || !eingerichtet() || (window.tresor && window.tresor.zu())) return "zu";
  const nun = Date.now(), l = (Array.isArray(ids) ? ids : []).filter((x) => /^[0-9a-f]{32}$/.test(x)).slice(0, 50);
  for (const [f, t] of klZuletzt) if (nun - t > 600000) klZuletzt.delete(f);
  if (l.length) for (const f of l) { klZuletzt.set(f, nun); klOffen.add(f); }
  else { for (const f of klZuletzt.keys()) klOffen.add(f); klNochmal = true; }
  letzteRegung = nun;
  if (klPauseEnde) klPauseEnde();
  if (!holenLaeuft) klingelHolen();
  return "ok";
}
window.klingelDa = klingelDa;
let postGut = false, hauptDa = false, uhrSeit = 0, uhrTakt = null, startBildFertig = null;
const startBildEnde = new Promise((ok) => { startBildFertig = ok; });
function startBildWarten() { return startBildEnde; }
function postUhr() {
  uhrSeit = Date.now();
  if (uhrTakt) return;
  const zeigen = () => {
    if (Date.now() - uhrSeit > 45000) { postUhrWeg(); return; }
    if (window.mlUhr) window.mlUhr(hauptDa && !ntVorne() && !(window.kurzCode && window.kurzCode.offen()) ? "Nachrichten werden abgeholt …" : "");
  };
  uhrTakt = setInterval(zeigen, 200); zeigen();
}
function postUhrWeg() {
  if (uhrTakt) { clearInterval(uhrTakt); uhrTakt = null; }
  if (window.mlUhr) window.mlUhr("");
}
function postFrueh() {
  if (!eingerichtet() || !window.kurzCode || (window.tresor && window.tresor.zu())) return;
  let geradeAuf = false; try { geradeAuf = sessionStorage.getItem("ks_ende") === "1"; } catch (x) {   }
  if (window.kurzCode.an() && !geradeAuf) return;
  postUhr(); postRunde();
}
async function postRunde() { if (eingangLesen().length) await postHolen(true, []); await postHolen(true); }
async function klingelHolen() {
  if (holenLaeuft) return;
  if (klOffen.size && letztGesperrt === false) { const l = [...klOffen]; klOffen.clear(); await postHolen(true, l); }
  else if (klOffen.size || klNochmal) { klOffen.clear(); klNochmal = false; await postHolen(true); }
}
async function postHolen(stumm, nur) {
  if (holenLaeuft || !geheim || !meinPaar || !eingerichtet()) return;
  if (window.tresor && window.tresor.zu()) return;
  holenLaeuft = true;
  quittOffen.length = 0;
  let klWeiter = 50;
  try {
    let gezielt = null;
    if (nur) {
      gezielt = await pfHolenGezielt(nur);
      if (!gezielt) { klNochmal = true; klWeiter = 1500; return; }
    }
    const a = nur ? { ok: true, post: [] } : await ruf("/api/abholen", { geheim, q: 1 });
    if (!nur && a && a.ok) letztGesperrt = !!a.gesperrt;
    if (!nur && a && a.ok && Array.isArray(a.post) && a.post.length) {
      a.post = quittFach(geheim, a.post);
      eingangDazu(a.post);
      await quittSenden();
    }
    if (a && a.loeschen) { await kurierLoeschBefehl(a.loeschen); return; }
    if (a && a.ok && !nur) sperrSchirm(!!a.gesperrt && await eigeneSperreBelegt(a));
    if (a && a.gesperrt) return;
    if (a && a.ok && a.neu_melden === true && !neuGemeldet && meinName && lies("anm_gemeldet", "")) {
      neuGemeldet = true;
      schreib("anm_gemeldet", "");
      anmeldungMelden().catch(() => {});
    }
    let warte = lies("warte_post", []).filter((w) => w && typeof w.code === "string" && Date.now() - (w.t || 0) < GESEHEN_MS);
    let pfPost = [];
    if (nur) pfPost = gezielt;
    else if (a && a.ok) { pfGanz = false; try { pfPost = await pfHolen(); } catch (x) { pfPost = []; } }
    if (a && a.ok) klWacheGeben().catch(() => {});
    if (a && a.ok) pfWacheGeben().catch(() => {});
    if (!nur && a && a.ok) { postGut = true; postUhrWeg(); }
    await startBildWarten();
    if (window.tresor && window.tresor.zu()) return;
    const ueberAdr = (a.ok && a.post) || [];
    const lager = eingangLesen(), imLager = new Set(lager.map((w) => w.code));
    const frisch = ueberAdr.concat(pfPost).filter((p) => p && !imLager.has(p.code));
    if (lager.length) schreib("eingang", lager.map((w) => Object.assign({}, w, { n: (w.n || 0) + 1 })).filter((w) => w.n <= EINGANG_VERSUCHE));
    const wieder = lager.some((w) => w.n);
    gesehenHalten = true;
    const post = lager.concat(frisch).sort((x, y) => (x.t || 0) - (y.t || 0)).concat(warteNochmal ? warte.map((w) => ({ code: w.code, t: w.t, alt: true })) : []);
    if (warteNochmal) warte = [];
    warteNochmal = false;
    if (!nur && a && a.ok) { if (!post.length && pfGanz) huelleAltNachLeer(); else huelleAltSpaetestens(); }
    if (!post.length) { klopfFensterPruefen(); medienNachholen(); geraetTeilAustauschen(); return; }
    letzteRegung = Date.now();
    post.sort((x, y) => (istKlopf(y.code) ? 1 : 0) - (istKlopf(x.code) ? 1 : 0));
    let neue = 0, neuBeitr = 0, anders = false, unbekannt = 0, imChat = 0, reaktNeu = false;
    for (const p of post) {
      const t = p.t || Date.now();
      if (istKlopf(p.code)) { await klopfEmpfangen(p.code); continue; }
      let auf = null;
      if (typeof p.code === "string" && p.code.startsWith(PRAEFIX_PAKET)) {
        try { auf = await paketOeffnen(p.code); } catch (x) { auf = null; }
        if (!auf) auf = await unbekanntOeffnen(p.code);
        if (schonGesehen(auf)) continue;
        if (auf && auf.mid && auf.k && (p.n || DOPPELT_ARTEN.has(auf.art)) && nachrichten.some((e) => e.r === "ein" && e.mid === auf.mid && (p.n || e.art === auf.art) && (e.von || e.wer) === auf.k.adresse)) continue;
      }
      if (auf && auf.k && istGesperrt(auf.k.adresse)) { gesperrtVerwerfen(auf); continue; }
      if (auf && auf.k && window.profilbildNachziehen) window.profilbildNachziehen(auf.k);
      if (auf && auf.art === "profilbild") { if (window.profilbildEmpfangen) window.profilbildEmpfangen(auf); continue; }
      if (auf && auf.art === "huelle") continue;
      if (auf && auf.art === "unbekannt") continue;
      if (auf && auf.art === "gruppenbild") { if (window.gruppenbildEmpfangen) window.gruppenbildEmpfangen(auf); continue; }
      if (auf && (auf.art === "reaktion" || auf.art === "zaehler")) {
        if (reaktionEmpfangen(auf)) { anders = true; const ri = auf.inhalt && auf.inhalt.i;
          if (auf.art === "reaktion" && auf.inhalt.e && nachrichten.some((n) => n.mid === ri && n.r === "aus")) reaktNeu = true; }
        continue;
      }
      if (auf && auf.art === "loeschen") { if (loeschAuftragEmpfangen(auf)) anders = true; continue; }
      if (auf && auf.mid && auf.k && loeschGemerkt(auf.mid, auf.k.adresse)) continue;
      if (auf && auf.art === "knobeln") { knobelnEmpfangen(auf, t); continue; }
      if (auf && auf.art === "vorstellen") { vorstellenEmpfangen(auf); continue; }
      if (auf && auf.art === "codeanfrage") { codeAnfrageEmpfangen(auf); continue; }
      if (auf && (auf.art === "oeffvideo" || auf.art === "oeffbild" || auf.art === "oeffentlich") && beitraegeAus(auf.k.adresse)) continue;
      if (auf && auf.art === "oeffvideo") {
        if (auf.inhalt && (typeof auf.inhalt.b === "string" || typeof auf.inhalt.r === "string") && !(auf.mid && oeffentlich.some((x) => x.mid === auf.mid && x.von === auf.k.adresse))) {
          const nr = Date.now() + "" + Math.floor(Math.random() * 1000), vid = "v" + nr, pid = "p" + nr, mitBild = typeof auf.inhalt.p === "string";
          const abgelegt = typeof auf.inhalt.b !== "string";
          try {
            if (!abgelegt) await tonLegen(vid, new Blob([vonB64(auf.inhalt.b)], { type: videoTyp(auf.inhalt.m) }));
            if (mitBild) await tonLegen(pid, new Blob([vonB64(auf.inhalt.p)], { type: "image/jpeg" }));
          } catch (x) { continue; }
          oeffentlich.push({ id: "o" + nr, von: auf.k.adresse, text: String(auf.inhalt.x || "").slice(0, 65000), bild: mitBild ? pid : undefined, video: vid,
            d: Math.min(3600000, Number(auf.inhalt.d) || 0), w: Number(auf.inhalt.w) || 0, h: Number(auf.inhalt.h) || 0, t, neu: true, mid: auf.mid,
            vr: abgelegt ? String(auf.inhalt.r) : undefined, vs: abgelegt ? String(auf.inhalt.s || "") : undefined, vm: abgelegt ? String(auf.inhalt.m || "") : undefined });
          schreib("oeffentlich", oeffentlich); neue++; neuBeitr++;
        }
        continue;
      }
      if (auf && auf.art === "oeffbild") {
        if (auf.inhalt && (typeof auf.inhalt.b === "string" || typeof auf.inhalt.r === "string") && !(auf.mid && oeffentlich.some((x) => x.mid === auf.mid && x.von === auf.k.adresse))) {
          const id = "p" + Date.now() + Math.floor(Math.random() * 1000);
          const amServer = typeof auf.inhalt.b !== "string";
          if (!amServer) { try { await tonLegen(id, new Blob([vonB64(auf.inhalt.b)], { type: "image/jpeg" })); } catch (x) { continue; } }
          oeffentlich.push(Object.assign({ id: "o" + Date.now() + Math.floor(Math.random() * 1000), von: auf.k.adresse, text: String(auf.inhalt.x || "").slice(0, 1000), bild: id,
            w: Number(auf.inhalt.w) || 0, h: Number(auf.inhalt.h) || 0, t, neu: true, mid: auf.mid }, amServer ? { br: String(auf.inhalt.r), bs: String(auf.inhalt.s || "") } : {}));
          schreib("oeffentlich", oeffentlich); neue++; neuBeitr++;
        }
        continue;
      }
      if (auf && auf.art === "oeffentlich") {
        if (auf.inhalt.startsWith(PRAEFIX_OEFF) && !istOfflineKurier()) continue;
        if (auf.inhalt.startsWith(PRAEFIX_OEFF) && !oeffentlich.some((x) => x.code === auf.inhalt)) {
          oeffentlich.push({ id: "o" + Date.now() + Math.floor(Math.random() * 1000), von: auf.k.adresse, code: auf.inhalt, t, neu: true, mid: auf.mid });
          schreib("oeffentlich", oeffentlich); neue++; neuBeitr++;
        } else if (!auf.inhalt.startsWith(PRAEFIX_OEFF) && auf.inhalt.trim()) {
          oeffentlich.push({ id: "o" + Date.now() + Math.floor(Math.random() * 1000), von: auf.k.adresse, text: auf.inhalt.slice(0, 65000), t, neu: true, mid: auf.mid });
          schreib("oeffentlich", oeffentlich); neue++; neuBeitr++;
        }
        continue;
      }
      if (auf && auf.art === "offcode") { if (offcodeEmpfangen(auf, t)) neue++; continue; }
      if (auf && auf.art === "geheim" && !istOfflineKurier()) continue;
      if (!auf && typeof p.code === "string" && p.code.startsWith(PRAEFIX_PAKET)) {
        let von = "";
        const kand = klopferKandidaten().concat(gesperrtKandidaten());
        if (kand.length) {
          let f = null;
          try { f = await paketOeffnen(p.code, kand); } catch (x) { f = null; }
          if (f && istGesperrt(f.k.adresse)) { if (!schonGesehen(f)) gesperrtVerwerfen(f); continue; }
          if (f && f.art === "codeanfrage") { if (!schonGesehen(f)) codeAnfrageEmpfangen(f); continue; }
          if (f) {
            von = f.k.adresse;
            const st = (lies("klopfer", {})[von] || {}).s;
            if (st === "nein" || st === "abgelehnt") continue;
          }
        }
        if (!warte.some((w) => w.code === p.code)) warte.push(von ? { code: p.code, t, von } : { code: p.code, t });
        if (!p.alt && !von) unbekannt++;
        continue;
      }
      if (!auf && !istOfflineKurier()) continue;
      if (!auf && String(p.code || "").includes("|")) continue;
      if (auf && auf.art === "gruppeRaus") { gruppeRausEmpfangen(auf); continue; }
      if (auf && auf.art === "gruppeInfo") { if (auf.g) gruppeMerken(auf.g, auf.k.adresse); continue; }
      if (auf && auf.art === "gruppeVerlauf") { gruppeVerlaufEmpfangen(auf); continue; }
      if (auf && auf.art === "gruppeNeu") {
        const wo = auf.g ? gruppeMerken(auf.g, auf.k.adresse) : null;
        if (wo) { vorstellZeile(wo, "„" + nameVon(auf.k.adresse) + "“ hat die Gruppe erstellt", true); neue++; if (wo === offenerChat) imChat++; }
        continue;
      }
      const wohin = auf && auf.g ? (auf.k.fremd ? "g:" + auf.g.id : gruppeMerken(auf.g, auf.k.adresse)) : (auf ? auf.k.adresse : "?");
      if (!wohin) continue;
      const von = auf && auf.g ? auf.k.adresse : undefined;
      if (auf && auf.art === "codecinfo") continue;
      const sdE = auf && auf.sd ? Object.assign({ sa: p.t || undefined, an: Date.now(), g: String(p.code || "").length, pf: p.alt ? undefined : p.pf ? 1 : 0 }, auf.sd) : undefined;
      if (auf && auf.art === "sprache") {
        if (!auf.inhalt || (typeof auf.inhalt.b !== "string" && typeof auf.inhalt.r !== "string")) continue;
        const e = merken({ wer: wohin, von, r: "ein", art: "sprache", d: Number(auf.inhalt.d) || 0, t, neu: true, mid: auf.mid, fx: FX_NAMEN[auf.inhalt.fx] ? auf.inhalt.fx : undefined, sd: sdE });
        try { await tonLegen(e.id, typeof auf.inhalt.b === "string" ? new Blob([vonB64(auf.inhalt.b)], { type: String(auf.inhalt.m || "audio/webm") }) : await medienHolen(String(auf.inhalt.r), String(auf.inhalt.s || ""), String(auf.inhalt.m || "audio/webm"))); }
        catch (x) { e.kaputt = true; }
      } else if (auf && auf.art === "bild") {
        if (!auf.inhalt || (typeof auf.inhalt.b !== "string" && typeof auf.inhalt.r !== "string")) continue;
        const e = merken({ wer: wohin, von, r: "ein", art: "bild", text: String(auf.inhalt.x || "").slice(0, 1000), w: Number(auf.inhalt.w) || 0, h: Number(auf.inhalt.h) || 0, t, neu: true, mid: auf.mid, tarn: auf.inhalt.t === 1 || undefined, sd: sdE });
        try { await tonLegen(e.id, typeof auf.inhalt.b === "string" ? new Blob([vonB64(auf.inhalt.b)], { type: "image/jpeg" }) : await medienHolen(auf.inhalt.r, auf.inhalt.s, "image/jpeg")); }
        catch (x) { e.kaputt = true; if (typeof auf.inhalt.r === "string" && !(x && x.endgueltig)) { e.mr = String(auf.inhalt.r); e.ms = String(auf.inhalt.s || ""); e.mt = Date.now(); e.nt = Date.now() + 60000; } }
      } else if (auf && auf.art === "video") {
        if (!auf.inhalt || (typeof auf.inhalt.b !== "string" && typeof auf.inhalt.r !== "string")) continue;
        const abgelegt = typeof auf.inhalt.b !== "string";
        const e = merken({ wer: wohin, von, r: "ein", art: "video", text: String(auf.inhalt.x || "").slice(0, 1000), w: Number(auf.inhalt.w) || 0, h: Number(auf.inhalt.h) || 0,
          d: Math.min(3600000, Number(auf.inhalt.d) || 0), t, neu: true, mid: auf.mid, sd: sdE,
          vr: abgelegt ? String(auf.inhalt.r) : undefined, vs: abgelegt ? String(auf.inhalt.s || "") : undefined, vm: abgelegt ? String(auf.inhalt.m || "") : undefined });
        try {
          if (!abgelegt) await tonLegen(e.id, new Blob([vonB64(auf.inhalt.b)], { type: videoTyp(auf.inhalt.m) }));
          if (typeof auf.inhalt.p === "string") await tonLegen(e.id + "_p", new Blob([vonB64(auf.inhalt.p)], { type: "image/jpeg" }));
        } catch (x) { e.kaputt = true; }
      } else if (auf) merken({ wer: wohin, von, r: "ein", art: auf.art, text: auf.art === "text" ? auf.inhalt : "", code: auf.art === "geheim" ? auf.inhalt : "", t, neu: true, mid: auf.mid, verdeckt: auf.verdeckt || undefined, sd: sdE });
      else merken({ wer: "?", r: "ein", art: "geheim", code: String(p.code || ""), t, neu: true });
      neue++;
      if (wohin === offenerChat) imChat++;
    }
    schreib("warte_post", warteKappen(warte));
    medienNachholen();
    geraetTeilAustauschen();
    klopfFensterPruefen();
    if (unbekannt) unbekanntMelden();
    if (anders) {
      nachrichtenSchreiben(nachrichten); schreib("oeffentlich", oeffentlich);
      if (offenerChat && !$("#t-chat").classList.contains("weg")) blasenZeigen(true);
      if (bereich === "oeff") oeffListeZeigen();
    }
    if (neue || wieder) speichern();
    gesehenHalten = false; schreib("gesehen", gesehenLaden());
    if (lager.length) schreib("eingang", []);
    quittSenden(true).catch(() => {});
    if (reaktNeu && !neue && !ntVorne()) { try { if (navigator.vibrate) navigator.vibrate(60); } catch (x) {   } }
    if (!neue) return;
    chatListeZeigen();
    if (offenerChat && !$("#t-chat").classList.contains("weg")) chatOeffnen(offenerChat);
    if (neue > neuBeitr && !ntVorne()) { try { if (navigator.vibrate) navigator.vibrate(60); } catch (x) {   } }
    if (neue > neuBeitr && window.NotizenApp && typeof window.NotizenApp.neu === "function") {
      try { window.NotizenApp.neu(neue - neuBeitr); } catch (x) {   }
    }
    const sichtbar = offenerChat && !$("#t-chat").classList.contains("weg") && !document.hidden;
    const andere = neue - neuBeitr - (sichtbar ? imChat : 0);
    if (!andere) return;
    if (scanAktiv) scanText(andere === 1 ? "1 neue Nachricht" : andere + " neue Nachrichten", "ok");
    else melde(andere === 1 ? "1 neue Nachricht" : andere + " neue Nachrichten", "ok");
  } catch (x) {
    if (!stumm) melde("Der Server ist gerade nicht erreichbar.", "fehler");
  } finally {
    holenLaeuft = false;
    if (gesehenHalten) { gesehenHalten = false; gesehenMem = null; }
    if (klOffen.size || klNochmal) setTimeout(klingelHolen, klWeiter);
  }
}
let klLeitungAn = false;
async function klingelLeitung() {
  const app = window.NotizenApp;
  if (klLeitungAn || (app && typeof app.wacheKlingel === "function")) return;
  klLeitungAn = true;
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let q = null, nummer = "", fehler = 0;
  for (;;) {
    if (!geheim || !meinPaar || !eingerichtet() || (window.tresor && window.tresor.zu())) { q = null; await warte(1000); continue; }
    if (document.hidden && !app) {
      await new Promise((ok) => document.addEventListener("visibilitychange", ok, { once: true })); continue;
    }
    const ab = window.AbortController ? new AbortController() : null, uhr = ab ? setTimeout(() => ab.abort(), 58000) : null;
    try {
      const kl = await meineKlingel();
      if (kl.k !== nummer) { nummer = kl.k; q = null; }
      const r = await fetch(serverBasis() + "/api/klingel/warten", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q === null ? { s: kl.g } : { s: kl.g, q }), signal: ab ? ab.signal : undefined });
      const j = r.ok ? await r.json() : null;
      if (!j || !j.ok) throw new Error("Klingel " + r.status);
      fehler = 0; q = typeof j.q === "number" ? j.q : null;
      if (j.n > 0) klingelDa(j.f);
      if (j.ersetzt) await warte(20000);
    } catch (x) { fehler++; await warte(Math.min(30000, 1000 * 2 ** Math.min(fehler, 5))); }
    finally { clearTimeout(uhr); }
  }
}

function sonneOben(jetzt) {
  jetzt = jetzt || new Date();
  const B = 51.2 * Math.PI / 180, L = 10.4;
  const tag = Math.floor((jetzt - Date.UTC(jetzt.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (tag - 1);
  const dekl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const zgl = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const cosH = (Math.cos(90.833 * Math.PI / 180) - Math.sin(B) * Math.sin(dekl)) / (Math.cos(B) * Math.cos(dekl));
  const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
  const mittag = 720 - 4 * L - zgl, nun = jetzt.getUTCHours() * 60 + jetzt.getUTCMinutes();
  return nun >= mittag - 4 * H && nun <= mittag + 4 * H;
}
const qrLichtAn = () => lies("qr_licht", true) !== false;
function qrStandard() {
  try { const s = sessionStorage.getItem("bvk_qr_tag"); if (s === "1" || s === "0") return s === "1"; } catch (x) {   }
  return qrLichtAn() ? sonneOben() : true;
}
let qrTag = qrStandard();
function qrTagSetzen(an, vonHand) {
  qrTag = !!an;
  if (vonHand) { try { sessionStorage.setItem("bvk_qr_tag", qrTag ? "1" : "0"); } catch (x) {   } }
  document.body.classList.toggle("qr-tag", qrTag);
  for (const b of document.querySelectorAll(".tag-nacht button")) b.classList.toggle("an", (b.dataset.tag === "1") === qrTag);
  for (const z of Object.keys(qrLetzte)) { const c = $(z); if (c && c.width) qrMalen(qrLetzte[z], z, qrLetzteFest[z]); }
}
const QR_NACHT = "#5aa9c6";
const qrLetzte = {};
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest(".tag-nacht button");
  if (b) { e.preventDefault(); qrTagSetzen(b.dataset.tag === "1", true); }
});
setTimeout(() => qrTagSetzen(qrStandard()), 0);
let qrSonneZuletzt = sonneOben();
function qrLichtPruefen() {
  const s = sonneOben();
  if (s === qrSonneZuletzt) return;
  qrSonneZuletzt = s;
  if (!qrLichtAn()) return;
  try { const w = sessionStorage.getItem("bvk_qr_tag"); if (w === "1" || w === "0") return; } catch (x) {   }
  qrTagSetzen(s);
}
setInterval(qrLichtPruefen, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) qrLichtPruefen(); });
var qrLetzteFest = {};
const PACK_AB_BUILD = 242;
function packErlaubt() { return (+lies("geraet_build", 0) || 0) >= PACK_AB_BUILD; }
function qrInhalt(text) { return packErlaubt() ? qrPack.verpacken(text) : { text, modus: "Byte" }; }
function filmFest(teile) {
  for (const stufe of ["L"]) {
    try { let v = 1; for (const t of teile) { const p = qrInhalt(t), q = qrcode(0, stufe); q.addData(p.text, p.modus); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); } return { stufe, typ: v }; }
    catch (x) {   }
  }
  return null;
}
function qrMalen(text, ziel, fest) {
  const c = $(ziel);
  let qr = null;
  const pk = qrInhalt(text);
  if (fest) { try { const q = qrcode(fest.typ, fest.stufe); q.addData(pk.text, pk.modus); q.make(); qr = q; } catch (x) { qr = null; } }
  for (const stufe of qr ? [] : ["M", "L"]) {
    try { const q = qrcode(0, stufe); q.addData(pk.text, pk.modus); q.make(); qr = q; break; } catch (x) { qr = null; }
  }
  if (!qr) return false;
  const n = qr.getModuleCount(), rand = 4;
  const px = Math.max(3, Math.floor(1100 / (n + 2 * rand)));
  c.width = c.height = (n + 2 * rand) * px;
  const g = c.getContext("2d");
  qrLetzte[ziel] = text; qrLetzteFest[ziel] = fest || null;
  g.fillStyle = qrTag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = qrTag ? "#000" : QR_NACHT;
  for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (qr.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
  return true;
}

var TEIL_PRAEFIX = "QRT.";
var TEIL_MAX = 600;
var TEIL_HOECHST = 3;
var TEIL_TAKT = 1000 / 7;
var TEIL_LANG = 1000;
var TEIL_TAKT_LANG = 1000 / 7;
function codeTeilen(text, hoechst) {
  if (text.length <= TEIL_MAX) return [text];
  if (hoechst === "lang") return codeTeilenLang(text);
  const k = Math.min(hoechst || TEIL_HOECHST, Math.ceil(text.length / TEIL_MAX));
  const z = "abcdefghijklmnopqrstuvwxyz0123456789", r = crypto.getRandomValues(new Uint8Array(4));
  const id = Array.from(r, (b) => z[b % z.length]).join("");
  const l = Math.ceil(text.length / k), teile = [];
  for (let i = 0; i < k; i++) teile.push(TEIL_PRAEFIX + id + "." + (i + 1) + k + "." + text.slice(i * l, (i + 1) * l));
  return teile;
}
function codeTeilenLang(text) {
  const k = Math.min(260, Math.ceil(text.length / TEIL_LANG));
  const z = "abcdefghijklmnopqrstuvwxyz0123456789", r = crypto.getRandomValues(new Uint8Array(4));
  const id = Array.from(r, (b) => z[b % z.length]).join("");
  const l = Math.ceil(text.length / k), teile = [];
  for (let i = 0; i < k; i++) teile.push(TEIL_PRAEFIX + id + "." + (i + 1) + "-" + k + "." + text.slice(i * l, (i + 1) * l));
  return teile;
}
var teilUhren = {};
function teileStopp(ziel) { clearInterval(teilUhren[ziel]); delete teilUhren[ziel]; }
function teilePunkte(punkte, i, k) {
  const p = punkte && $(punkte);
  if (!p) return;
  p.classList.toggle("weg", k < 2);
  if (k < 2) { p.textContent = ""; delete p.dataset.k; return; }
  let licht = p.querySelector(".tp-licht");
  if (!licht || p.dataset.k !== String(k)) {
    p.textContent = ""; p.dataset.k = String(k); p.dataset.t = "0";
    const spur = document.createElement("u"); spur.className = "tp-spur";
    licht = document.createElement("u"); licht.className = "tp-licht"; spur.appendChild(licht); p.appendChild(spur);
  }
  if (k <= 3) { const t = +p.dataset.t || 0; p.dataset.t = String(t + 1); if (t % 4) return; i = (t / 4) % k; }
  const w = Math.max(100 / k, 6);
  licht.classList.toggle("sprung", i === 0);
  licht.style.width = w + "%";
  licht.style.left = (i * (100 - w) / (k - 1)) + "%";
}
function codeZeigen(text, ziel, punkte, malen, hoechst) {
  qrTagSetzen(qrStandard());
  teileStopp(ziel);
  const teile = codeTeilen(text, hoechst);
  const fest = teile.length > 1 ? filmFest(teile) : null;
  let i = 0;
  const schritt = () => {
    if (malen(teile[i], ziel, fest) === false) return false;
    teilePunkte(punkte, i, teile.length);
    i = (i + 1) % teile.length;
    return true;
  };
  if (schritt() === false) return false;
  if (teile.length > 1) teilUhren[ziel] = setInterval(schritt, teile.length > 9 ? TEIL_TAKT_LANG : TEIL_TAKT);
  return true;
}
var teilSammlung = null;
var teilFertig = {};
function teilAufnehmen(text) {
  const m = /^QRT\.([a-z0-9]{4})\.(?:([1-9])([1-9])|(\d{1,3})-(\d{1,3}))\.([\s\S]*)$/.exec(text);
  if (!m) return null;
  const id = m[1], i = +(m[2] || m[4]), k = +(m[3] || m[5]);
  if (!i || !k) return null;
  m[4] = m[6];
  if (i > k) return null;
  if (teilFertig[id]) return { fertig: teilFertig[id] };
  if (!teilSammlung || teilSammlung.id !== id || teilSammlung.k !== k) teilSammlung = { id, k, stuecke: new Array(k) };
  teilSammlung.stuecke[i - 1] = m[4];
  const da = teilSammlung.stuecke.filter((s) => s !== undefined).length;
  if (da < k) return { info: "Teil " + da + " von " + k + " erkannt …" };
  const fertig = teilSammlung.stuecke.join("");
  teilSammlung = null;
  teilFertig[id] = fertig;
  return { fertig };
}
let vollEintrag = null;
async function vollZeigen(e) {
  if (!e.code && e.cg) await codeNachladen(e);
  if (!e.code) { if (e.cg) melde("Diese Nachricht ist auf diesem Handy nicht mehr vollständig da – bitte nochmal schicken lassen.", "fehler"); return; }
  vollEintrag = e;
  const grp = gruppeVon(e.wer);
  const nach = e.code.startsWith(PRAEFIX_NACHRICHT);
  const basis = nach ? { t: Math.round(e.t || Date.now()), d: lies("geraet_kuerzel", {})[grp && e.von ? e.von : e.wer] || "" } : null;
  const dl = nach ? deltaBauen(deltaPlatz(e.code.length, basis)) : null;
  const anh = nach ? await fuerGeraet(dl ? Object.assign(basis, { j: dl }) : basis) : "";
  if (!codeZeigen(e.code + anh, "#voll-qr", "#voll-teile", qrMalen, e.code.length > 3000 ? "lang" : 9)) { melde("Diese Nachricht ist zu lang zum Anzeigen.", "fehler"); return; }
  if (anh) deltaGezeigt(dl);
  $("#voll-von").textContent = "Von " + (grp && e.von ? nameVon(e.von) + " · " + grp.name : nameVon(e.wer));
  $("#voll-info").textContent = zeitText(e.t) + (dl && dl.f && anh ? " · OFFK3Y-Gerät aktualisieren empfohlen" : "");
  if (e.neu) { e.neu = false; speichern(); }
  $("#voll").classList.toggle("gold", e.r !== "aus" && !!window.profilFarbe && window.profilFarbe(e.von || e.wer) === "gold");
  $("#voll").classList.remove("weg");
  kameraStop();
}
$("#b-voll-weg").onclick = async () => {
  const e = vollEintrag;
  if (!e || systemChat(e.wer) || !await bestaetigen("Code löschen?", "Diese Codec-Nachricht ist danach weg.")) return;
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((x) => x !== e); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); }
  speichern();
  vollSchliessen();
};
function vollSchliessen() {
  vollEintrag = null;
  $("#voll").classList.add("weg");
  $("#b-voll-weg").classList.remove("weg");
  document.querySelector("#voll .voll-knoepfe").classList.remove("einzeln");
  if (bereich === "oeff") oeffListeZeigen();
  teileStopp("#voll-qr");
  const c = $("#voll-qr"); c.width = c.height = 0;
  chatListeZeigen();
  if (offenerChat) blasenZeigen();
}
$("#b-voll-zu").onclick = vollSchliessen;

function menueFuellen() {
  $("#m-name").textContent = meinName || "(noch ohne Namen)";
  $("#m-kontakte").textContent = String(kontakte.length);
  { const w = $("#m-kontakte").nextSibling; if (w && w.nodeType === 3) w.nodeValue = kontakte.length === 1 ? " Kontakt" : " Kontakte"; }
  $("#m-entkoppeln").classList.toggle("weg", !(meinOffline() || tagGebunden));
  tagKnoepfeZeigen();
  $("#m-nummer").textContent = "…";
  sicherheitsnummer(meineAdresse, meinOeffentlich).then((n) => { $("#m-nummer").textContent = nummerMitPruef(n); });
  const chatZahl = new Set(nachrichten.map((e) => e.wer)).size;
  $("#m-chat-zahl").textContent = String(chatZahl);
  $("#m-chats-muell").classList.toggle("weg", !nachrichten.some((e) => !systemChat(e.wer)));
  $("#m-speichern").checked = chatsSpeichern; speicherHinweis();
  $("#m-push").checked = pushKann() && Notification.permission === "granted" && !lies("push_aus", false);
  $("#m-push").disabled = !pushKann();
  if (window.NotizenApp) {
    $("#m-push").disabled = false;
    $("#m-push").checked = appMitteilungen() ? !!window.NotizenApp.mitteilungenAn() : true;
    $("#m-push-hinweis").textContent = "Die App meldet neue Nachrichten selbst – auch wenn sie zu ist. Antippen öffnet die Android-Einstellungen.";
  }
  $("#m-version").textContent = FASSUNG;
  $("#m-version-kurz").textContent = "Version " + FASSUNG;
  (async () => {
    try {
      const lauf = (await aktivMerker()) || laufendeVersion || (await standAusSw()) || 0, fertig = await fertigeVersionen(), neu = fertig.length ? versionVon(fertig[0]) : 0;
      if (!lauf) return;
      const zusatz = neu > lauf ? " (neue Version bereit – unten auf Update tippen)" : "";
      $("#m-version-kurz").textContent = "Version " + FASSUNG + zusatz;
      $("#m-version").textContent = FASSUNG + zusatz;
    } catch (x) {   }
  })();
  $("#m-server").textContent = serverBasis().replace(/^https?:\/\//, "");
  wegZeigen(0);
  const ruhig = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  $("#m-ruhig").checked = ruhigAn;
  $("#m-qr-licht").checked = qrLichtAn();
  $("#m-bewegung").textContent = ruhig ? "an (zählt nicht – nur „Ruhige Darstellung“)" : "aus";
  $("#m-schema").textContent = getComputedStyle(document.documentElement).colorScheme || "(nicht gesetzt)";
  $("#m-schirm").textContent = window.innerWidth + " × " + window.innerHeight + " · " + (window.devicePixelRatio || 1) + "x";
  $("#m-kamera-kann").textContent = kameraKann || "noch nicht benutzt";
  $("#m-licht").textContent = "Nachtprogramm (immer an)";
  $("#m-kamera-bild").textContent = kameraBild || "noch nicht benutzt";
  $("#m-kamera-zoom").textContent = zoomKann ? (zoomKann.min + " bis " + zoomKann.max) : "nicht einstellbar";
  $("#m-belichtung").textContent = (belichtungKann || "noch nicht benutzt") + (belichtungModus ? " · " + belichtungModus : "") +
    (belichtungWert !== null ? " · jetzt " + (Math.round(belichtungWert * 100) / 100) : "") +
    " · überstrahlt " + Math.round(hellMessung * 100) + " %";
  $("#o-einst").textContent = "";
}
function menueOeffnen() { kameraStop(); menueFuellen(); $("#m-technik").classList.add("weg"); zeige("#s-menue"); }
$("#b-menue-zu").onclick = () => {
  nameFeld(false);
  zeige("#s-haupt"); zeigeBereich(bereich === "scan" ? "chats" : bereich);
};
function nameFeld(an) {
  $("#m-name-form").classList.toggle("weg", !an);
  $("#m-name").classList.toggle("weg", an);
  $("#m-name-knopf").setAttribute("aria-expanded", an ? "true" : "false");
  $("#m-name-knopf").textContent = an ? "✕ Abbrechen" : "Name ändern";
}
$("#m-name-knopf").onclick = () => {
  const auf = $("#m-name-form").classList.contains("weg");
  nameFeld(auf);
  if (auf) { $("#m-name-neu").value = meinName; $("#m-name-neu").focus(); }
};
$("#m-name-speichern").onclick = () => {
  meinName = $("#m-name-neu").value.trim().slice(0, 48);
  schreib("name", meinName);
  nameFeld(false);
  menueFuellen();
  melde("Name gespeichert ✓ – zeig deinen Code nochmal, damit andere den neuen Namen bekommen.", "ok");
};
$("#m-qr-licht").onchange = () => {
  schreib("qr_licht", $("#m-qr-licht").checked);
  try { sessionStorage.removeItem("bvk_qr_tag"); } catch (x) {   }
  melde($("#m-qr-licht").checked ? "QR-Codes passen sich jetzt dem Tageslicht an." : "QR-Codes starten jetzt immer weiß.", "ok");
};
$("#m-ruhig").onchange = () => {
  ruhigAn = $("#m-ruhig").checked;
  schreib("ruhig", ruhigAn);
  document.documentElement.classList.toggle("ruhig", ruhigAn);
  menueFuellen();
  melde(ruhigAn ? "Ruhige Darstellung an – keine Animationen mehr" : "Ruhige Darstellung aus – Animationen laufen wieder", "ok");
};
$("#m-chats-muell").appendChild(muellSymbol());
$("#m-chats-muell").onclick = () => alleChatsLeeren();
async function alleChatsLeeren() {
  $("#frage-box").classList.add("rot");
  let ja = false;
  try { ja = await bestaetigen("Alle Chats löschen?", "Alle Nachrichten in allen Chats werden gelöscht. Deine Kontakte bleiben.\n\nEinzelne Chats löschst du, indem du sie in der Liste gedrückt hältst.", "Alle löschen", warnSymbol()); }
  finally { $("#frage-box").classList.remove("rot"); }
  if (!ja) return;
  schreib("chat_zuletzt", {});
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => systemChat(e.wer)); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); }
  speichern();
  tonAufraeumen();
  chatListeZeigen();
  menueFuellen();
  melde("Alle Chats gelöscht ✓", "ok");
}
let technikTipps = 0, technikZeit = 0;
$("#m-info").onclick = () => {
  const jetzt = Date.now();
  technikTipps = jetzt - technikZeit < 1000 ? technikTipps + 1 : 1;
  technikZeit = jetzt;
  if (technikTipps >= 7) {
    technikTipps = 0; $("#m-technik").classList.toggle("weg");
    if (!$("#m-technik").classList.contains("weg")) { diagFuellen(); setTimeout(() => { try { $("#m-technik").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (x) { $("#m-technik").scrollIntoView(); } }, 60); }
  }
};
$("#m-echt-knopf").onclick = () => { const e = $("#m-echt"), auf = e.classList.toggle("weg") === false; $("#m-echt-knopf").setAttribute("aria-expanded", auf ? "true" : "false"); if (auf) echtPruefen(!!(echtStand && echtStand.art === "netz")); };
let echtStand = null, echtZeit = 0, echtLaeuft = false;
async function siegelListe() {
  const ab = window.AbortController ? new AbortController() : null, uhr = ab ? setTimeout(() => ab.abort(), 25000) : null;
  let txt = null;
  try { const r = await fetch(serverBasis() + "/api/siegel", { cache: "no-store", signal: ab ? ab.signal : undefined }); const j = await r.json(); if (j && j.ok && typeof j.s === "string") txt = j.s; }
  catch (x) { txt = null; } finally { if (uhr) clearTimeout(uhr); }
  if (!txt) return { art: "netz" };
  const roh = new TextEncoder().encode(txt), n1 = roh.indexOf(10), n2 = n1 < 0 ? -1 : roh.indexOf(10, n1 + 1);
  if (n2 < 0) return { art: "falsch" };
  const dek = new TextDecoder(), sigZ = dek.decode(roh.subarray(n1 + 1, n2)), inhalt = roh.subarray(n2 + 1);
  if (dek.decode(roh.subarray(0, n1)) !== "OFFK3Y-SIEGEL 2" || sigZ.slice(0, 4) !== "sig ") return { art: "falsch" };
  const zeilen = dek.decode(inhalt).split("\n"), m = /^v (v\d{6,18})$/.exec(zeilen[0]);
  if (!m) return { art: "falsch" };
  const d = hex(await crypto.subtle.digest("SHA-256", inhalt)), text = d + "|" + m[1];
  let sigOk = false; try { sigOk = await wsPruefen("OKKS2|", new TextEncoder().encode(text), vonB64u(sigZ.slice(4))); } catch (x) { sigOk = false; }
  if (!sigOk) return { art: "falsch" };
  const nr = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OKKS2|" + text))).slice(0, 16).toUpperCase();
  const liste = new Map();
  for (const z of zeilen.slice(1)) { const t = /^([0-9a-f]{64}) (.+)$/.exec(z); if (t) liste.set(t[2], t[1]); }
  return { art: "", zahl: Number(m[1].slice(1)), nr, liste };
}
const MF_TAGE = 3, APP_MIN = 42;
async function mindestUebernehmen(b64) {
  try {
    const b = vonB64u(String(b64 || "")); if (b.length !== 97) return;
    const zahl = (i, n) => { let w = 0; for (let j = 0; j < n; j++) w = w * 256 + b[i + j]; return w; }, z = zahl(0, 8), alt = lies("mf", null);
    if ((alt && z <= alt.z) || !await wsPruefen("OKMF1", b.subarray(0, 33), b.subarray(33))) return;
    const v = /^v(\d{6,18})$/.exec(new TextDecoder().decode(b.subarray(13, 13 + b[12])));
    if (v) schreib("mf", { z, tag: zahl(8, 4), v: Number(v[1]) });
  } catch (x) {   }
}
function mindestFehlt(zahl) { const m = lies("mf", null); return !!m && zahl < m.v && heuteTag() >= m.tag + MF_TAGE; }
let mindestZuletzt = 0;
async function mindestPruefen() {
  if (Date.now() - mindestZuletzt < 6 * 3600000 || !lies("mf", null)) return;
  mindestZuletzt = Date.now();
  const s = await siegelListe(); if (s.art) { if (s.art === "netz") mindestZuletzt = Date.now() - 5 * 3600000; return; }
  let hinten = mindestFehlt(s.zahl);
  if (!hinten && mindestFehlt(0) && !document.getElementById("neu-version")) {
    const r = await fetch("kurier.js"); if (!r.ok) return;
    hinten = hex(await crypto.subtle.digest("SHA-256", await r.arrayBuffer())) !== s.liste.get("kurier.js");
  }
  if (!hinten) { if (lies("mf_alt", null)) schreib("mf_alt", null); return; }
  const m = lies("mf", null), a = lies("mf_alt", null);
  if (!a || a.v !== m.v) { schreib("mf_alt", { v: m.v, t: Date.now() }); return; }
  if (a.g || Date.now() - a.t < 86400000) return;
  schreib("mf_alt", Object.assign({}, a, { g: 1 }));
  updateFehltFenster();
}
function updateFehltFenster() {
  return hinweisFenster("Ein Update kommt nicht an", "Der OFFK3Y-Offline-Server hat eine neuere Fassung unterschrieben, aber der Server liefert sie dir nicht. Deine Chats bleiben verschlüsselt.\n\nSchließe OFFK3Y bitte ganz und öffne es neu. Fehlt das Update danach immer noch, gib uns Bescheid: Menü → Problem melden.", "info");
}
async function echtRechnen() {
  const s = await siegelListe(); if (s.art) return { art: s.art };
  const nr = s.nr, liste = s.liste;
  const basis = location.pathname.replace(/[^/]*$/, ""), namen = new Set(["index.html"]);
  try {
    for (const e of performance.getEntriesByType("resource")) {
      const u = new URL(e.name, location.href);
      if (u.origin !== location.origin || !u.pathname.startsWith(basis)) continue;
      const rel = decodeURIComponent(u.pathname.slice(basis.length)) || "index.html";
      if (liste.has(rel)) namen.add(rel);
    }
  } catch (x) {   }
  let n = 0;
  for (const name of namen) {
    let b = null;
    try { const r = await fetch(name); if (r.ok) b = await r.arrayBuffer(); } catch (x) { b = null; }
    if (!b) return { art: "netz" };
    if (hex(await crypto.subtle.digest("SHA-256", b)) !== liste.get(name)) return { art: "anders", datei: name, nr };
    n++;
  }
  return { art: mindestFehlt(s.zahl) ? "alt" : "ok", nr, n };
}
function echtZeigen() {
  const note = $("#m-echt-note"), feld = $("#m-echt-sn"), s = echtStand;
  if (!note || !feld) return;
  const art = echtLaeuft && !s ? "laeuft" : s ? s.art : "";
  const T = {
    laeuft: ["prüft …", "", "", ""],
    ok: ["✓ echt", "ok", "✓ Geprüft: genau die unterschriebene Fassung", "Jede Datei, die dieser Kurier geladen hat, passt zur Unterschrift des OFFK3Y-Offline-Servers."],
    netz: ["nicht prüfbar", "warn", "Gerade nicht prüfbar", "Keine Verbindung zum Server. Beim nächsten Antippen versucht der Kurier es erneut."],
    falsch: ["⚠ Unterschrift falsch", "rot", "⚠ Unterschrift stimmt nicht", "Die Liste trägt keine gültige Unterschrift des OFFK3Y-Offline-Servers. Bitte über „Problem melden“ Bescheid geben."],
    alt: ["⚠ Update fehlt", "rot", "⚠ Ein Update kommt nicht an", "Diese Fassung ist echt, aber der OFFK3Y-Offline-Server hat schon eine neuere unterschrieben und der Server liefert sie nicht. Bitte über „Problem melden“ Bescheid geben."],
    anders: ["⚠ Abweichung", "rot", "⚠ Abweichung gefunden", "Diese Datei passt nicht zur Unterschrift. Bitte über „Problem melden“ Bescheid geben:"],
  }[art];
  note.textContent = T ? T[0] : ""; note.className = "m-echt-note" + (T && T[1] ? " " + T[1] : "");
  feld.textContent = "";
  if (!T || !T[2]) return;
  const box = document.createElement("div"); box.className = "sn" + (T[1] && T[1] !== "ok" ? " " + T[1] : "");
  const b = document.createElement("b"); b.textContent = T[2]; box.appendChild(b);
  const p = document.createElement("span"); p.textContent = T[3]; box.appendChild(p);
  if (art === "anders" && s.datei) { const c = document.createElement("code"); c.textContent = s.datei; box.appendChild(c); }
  if (s && s.nr) {
    const z = document.createElement("span"), l = document.createElement("span"), w = document.createElement("span");
    l.textContent = "Prüfnummer"; l.style.display = "inline"; w.className = "zahl"; w.textContent = " " + s.nr.match(/.{4}/g).join(" ");
    z.append(l, w); box.appendChild(z);
    if (art === "ok") { const q = document.createElement("span"); q.textContent = "Dieselbe Nummer steht im offenen Quellcode – jeder kann sie nachrechnen."; box.appendChild(q); }
  }
  const mf = lies("mf", null);
  if (mf && (art === "ok" || art === "alt")) {
    const z = document.createElement("span"), l = document.createElement("span"), w = document.createElement("span"), en = document.documentElement.lang === "en";
    l.textContent = "Zuletzt vom Offline-Server bestätigt:"; l.style.display = "inline"; w.className = "zahl";
    w.textContent = " " + new Date(mf.z).toLocaleString(en ? "en-GB" : "de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    z.append(l, w); box.appendChild(z);
  }
  feld.appendChild(box);
}
async function echtPruefen(frisch) {
  if (echtLaeuft || (!frisch && echtStand && echtStand.art !== "netz" && Date.now() - echtZeit < 600000)) { echtZeigen(); return; }
  echtLaeuft = true; if (frisch) echtStand = null; echtZeigen();
  try { echtStand = await echtRechnen(); } catch (x) { echtStand = { art: "netz" }; }
  echtZeit = Date.now(); echtLaeuft = false; echtZeigen();
}
{ const m = document.getElementById("s-menue");
  if (m && window.MutationObserver) new MutationObserver(() => { if (!m.classList.contains("weg")) echtPruefen(false); }).observe(m, { attributes: true, attributeFilter: ["class"] }); }

function diagGeraet() {
  const u = navigator.userAgent || "";
  const a = /Android ([\d.]+);\s*([^;)]+)/.exec(u), i = /(iPhone|iPad)[^)]*OS ([\d_]+)/.exec(u);
  const os = a ? "Android " + a[1] + " · " + a[2].replace(/ Build.*$/, "").trim() : i ? i[1] + " iOS " + i[2].replace(/_/g, ".") : /Windows/.test(u) ? "Windows" : /Mac OS/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "?";
  const br = /SamsungBrowser\/([\d]+)/.exec(u) ? "Samsung " + /SamsungBrowser\/([\d]+)/.exec(u)[1] : /Firefox\/([\d]+)/.exec(u) ? "Firefox " + /Firefox\/([\d]+)/.exec(u)[1]
    : /CriOS\/([\d]+)/.exec(u) ? "Chrome " + /CriOS\/([\d]+)/.exec(u)[1] : /Chrome\/([\d]+)/.exec(u) ? "Chrome " + /Chrome\/([\d]+)/.exec(u)[1] : /Version\/([\d.]+).*Safari/.exec(u) ? "Safari " + /Version\/([\d.]+).*Safari/.exec(u)[1] : "?";
  return os + " · " + br;
}
async function diagWerte() {
  const z = [], dazu = (k, v) => z.push([k, String(v)]);
  const zwei = (n) => (n < 10 ? "0" : "") + n;
  let lauf = 0; try { lauf = (await aktivMerker()) || laufendeVersion || (await standAusSw()) || 0; } catch (x) { lauf = 0; }
  dazu("Version", FASSUNG + (lauf ? " · v" + lauf : ""));
  let app = "Browser";
  try { if (window.NotizenApp) app = "Android-App" + (typeof window.NotizenApp.fassung === "function" ? " A" + window.NotizenApp.fassung() : ""); else if ((window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone) app = "Startbildschirm"; } catch (x) {   }
  dazu("App", app);
  dazu("Weg", torEcht() ? (window.NotizenApp ? "Tor (App)" : "Tor (.onion)") : meinTor === true ? "Tor laut Server" : meinTor === false ? "ohne Tor" : "?");
  try { dazu("Server", new URL(serverBasis() || location.href).host); } catch (x) { dazu("Server", "?"); }
  dazu("Internet", navigator.onLine === false ? "offline" : "online");
  dazu("Service-Worker", navigator.serviceWorker && navigator.serviceWorker.controller ? "aktiv" : "keiner");
  dazu("OFFK3Y-Gerät", istOfflineKurier() ? "verbunden" : "nicht verbunden");
  dazu("Goldbrief", briefMein() ? "ja" : "nein");
  dazu("Kontakte", kontakte.length);
  dazu("Gruppen", gruppen.length);
  dazu("Chats", new Set(nachrichten.map((e) => e.wer)).size);
  dazu("Nachrichten", nachrichten.length);
  dazu("Chats speichern", chatsSpeichern ? "an" : "aus");
  let mit = "?"; try { mit = window.NotizenApp ? (appMitteilungen() ? (window.NotizenApp.mitteilungenAn() ? "an" : "aus") : "App") : !("Notification" in window) ? "nicht möglich" : Notification.permission === "granted" ? (lies("push_aus", false) ? "aus" : "an") : Notification.permission === "denied" ? "abgelehnt" : "nicht gefragt"; } catch (x) { mit = "?"; }
  dazu("Mitteilungen", mit);
  try { const s = await navigator.storage.estimate(), fest = navigator.storage.persisted ? await navigator.storage.persisted() : false; dazu("Speicherplatz", (s.usage / 1048576).toFixed(1) + " MB von " + Math.round(s.quota / 1048576) + " MB" + (fest ? " · dauerhaft" : "")); } catch (x) { dazu("Speicherplatz", "?"); }
  dazu("Gerät", diagGeraet());
  dazu("Bildschirm", (screen.width || 0) + "×" + (screen.height || 0) + " · " + (window.devicePixelRatio || 1) + "x");
  dazu("Sprache", (document.documentElement.lang || "?") + " · " + (navigator.language || "?"));
  try { dazu("Zeitzone", Intl.DateTimeFormat().resolvedOptions().timeZone || "?"); } catch (x) { dazu("Zeitzone", "?"); }
  { const d = new Date(); dazu("Uhr", zwei(d.getDate()) + "." + zwei(d.getMonth() + 1) + "." + d.getFullYear() + " " + zwei(d.getHours()) + ":" + zwei(d.getMinutes())); }
  return z;
}
function diagProt() { try { return JSON.parse(localStorage.getItem("ok_kprot") || "[]"); } catch (x) { return []; } }
async function diagFuellen() {
  const box = $("#m-diag-zeilen"); box.textContent = "";
  for (const [k, v] of await diagWerte()) {
    const p = document.createElement("p"); p.className = "zeile";
    const s = document.createElement("span"); s.textContent = k; const b = document.createElement("b"); b.textContent = v;
    p.append(s, b); box.appendChild(p);
  }
  const l = diagProt(); $("#m-diag-prot").textContent = l.length ? l.slice().reverse().join("\n") : "(leer)";
}
$("#m-diag-leeren").onclick = () => { try { localStorage.removeItem("ok_kprot"); } catch (x) {   } diagFuellen(); };
$("#m-diag-senden").onclick = async () => {
  const z = await diagWerte();
  let t = "Technik-Bericht\n" + z.map(([k, v]) => k + ": " + v).join("\n") + "\nProtokoll:\n";
  const l = diagProt().slice().reverse(); for (const zeile of l) { if (t.length + zeile.length + 1 > 2900) break; t += zeile + "\n"; }
  const feld = $("#frage-problem"); feld.value = t.trimEnd();
  $("#m-problem-knopf").click();
};
$("#b-pruefen").onclick = async () => {
  const p = $("#pruef-ergebnis"), b = $("#b-pruefen"), zeilen = [];
  b.disabled = true; p.textContent = "Prüfe …";
  const schritt = async (name, weg, art, daten) => {
    const t0 = Date.now();
    try {
      const a = await fetch(serverBasis() + weg, art === "POST"
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten) }
        : {});
      const text = (await a.text()).slice(0, 90);
      zeilen.push(name + ": " + a.status + " (" + (Date.now() - t0) + " ms)\n   " + text);
    } catch (x) {
      zeilen.push(name + ": FEHLER (" + (Date.now() - t0) + " ms)\n   " + ((x && x.message) || x));
    }
    p.textContent = zeilen.join("\n");
  };
  zeilen.push("Adresse: " + serverBasis());
  zeilen.push("Fassung: " + FASSUNG);
  p.textContent = zeilen.join("\n");
  await schritt("1 Lebenszeichen", "/api/hallo", "GET");
  await schritt("2 kleines Senden", "/api/senden", "POST", { an: meineAdresse, code: "QRK2.PRUEF" });
  await schritt("3 grosses Senden", "/api/senden", "POST", { an: meineAdresse, code: "QRK2." + "T".repeat(2200) });
  await schritt("4 Abholen", "/api/abholen", "POST", { geheim });
  b.disabled = false;
};

let hintenSeit = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hintenSeit = Date.now(); kameraStop(); return; }
  if (!$("#kamera-box").classList.contains("weg")) kameraStart();
  letzteRegung = Date.now();
  if (hintenSeit && Date.now() - hintenSeit > 20000 && geheim && meinPaar && eingerichtet()) postUhr();
  postHolen(true);
});
window.addEventListener("pagehide", kameraStop);


const versionVon = (n) => Number((/^offkey-v(\d+)$/.exec(n) || [])[1] || 0);
async function fertigeVersionen() {
  const r = [];
  try { for (const n of await caches.keys()) if (versionVon(n) && await (await caches.open(n)).match("__stand.json")) r.push(n); } catch (x) {   }
  return r.sort((a, b) => versionVon(b) - versionVon(a));
}
async function standAusSw() {
  try { const t = await (await fetch("sw.js", { cache: "no-store" })).text(); const m = /offkey-v(\d+)/.exec(t); return m ? +m[1] : 0; } catch (x) { return 0; }
}
async function hoechsteVersion() { try { return Math.max(0, ...(await caches.keys()).map(versionVon)); } catch (x) { return 0; } }
async function aktivMerker() {
  try { const r = await (await caches.open("offkey-aktiv")).match("/__aktiv"); return r ? versionVon(await r.text()) : 0; } catch (x) { return 0; }
}
let laufendeVersion = -1;
const laufendGemessen = hoechsteVersion().then((v) => { laufendeVersion = v; });
const istAppHuelle = () => !!(window.NotizenApp && typeof window.NotizenApp.fassung === "function");
async function neueVersionPruefen() {
  await laufendGemessen;
  const merker = await aktivMerker();
  if (merker) laufendeVersion = merker;
  const fertig = await fertigeVersionen(), h = fertig.length ? versionVon(fertig[0]) : 0;
  if (laufendeVersion <= 0) { laufendeVersion = h; return; }
  if (h <= laufendeVersion) return;
  let pflicht = 0;
  try { const r = await (await caches.open(fertig[0])).match("__info.json"); if (r) pflicht = Number((await r.json()).pflicht) || 0; } catch (x) { pflicht = 0; }
  if (pflicht > laufendeVersion) pflichtFenster(); else neueVersionKnopf();
}
function fassungUmschalten() {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw) return Promise.resolve();
  return new Promise((ok) => {
    const h = (e) => { if (e.data && e.data.art === "umgeschaltet") { navigator.serviceWorker.removeEventListener("message", h); ok(); } };
    navigator.serviceWorker.addEventListener("message", h);
    sw.postMessage({ art: "umschalten" });
    setTimeout(ok, 4000);
  });
}
function neueVersionKnopf() {
  if (document.getElementById("neu-version")) return;
  const app = istAppHuelle();
  const b = document.createElement("button"); b.type = "button"; b.id = "neu-version";
  b.innerHTML = '<i class="nv-punkt" aria-hidden="true"></i><b>' + (app ? "Update" : "Neue Version") + "</b><span>" + (app ? "Installieren" : "Aktualisieren") + "</span>";
  b.onclick = async (ev) => { ev.stopPropagation(); if (b.classList.contains("laedt")) return; b.classList.add("laedt"); b.querySelector("span").textContent = app ? "Installiert …" : "Lädt …"; await fassungUmschalten(); try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   } location.reload(); };
  document.body.appendChild(b);
}
let pflichtOffen = false;
async function pflichtFenster() {
  if (pflichtOffen) return; pflichtOffen = true;
  neueVersionKnopf();
  await hinweisFenster(istAppHuelle() ? "Wichtiges Update" : "Wichtige neue Version",
    "Diese Fassung schließt eine Sicherheitslücke. OFFK3Y geht erst danach weiter – deine Chats und Kontakte bleiben erhalten.", "",
    istAppHuelle() ? "Update installieren" : "Jetzt aktualisieren");
  await fassungUmschalten(); try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   } location.reload();
}
async function appUpdatePruefen() {
  const A = window.NotizenApp;
  if (!A || typeof A.fassung !== "function" || typeof A.aktualisieren !== "function") return;
  try {
    const r = await fetch("/homepage/app/stand.json?x=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const s = await r.json();
    if (s && Number(s.code) > Number(A.fassung()) && /^\/homepage\/app\/[A-Za-z0-9._-]+\.apk$/.test(s.datei || "") && /^[0-9a-f]{64}$/.test(s.sha256 || "")) appUpdateKnopf(s);
    else if (Number(A.fassung()) < APP_MIN && lies("app_min_g", 0) !== APP_MIN) { schreib("app_min_g", APP_MIN); updateFehltFenster(); }
  } catch (x) {   }
}
function appUpdateKnopf(s) {
  if (document.getElementById("neu-app")) return;
  const b = document.createElement("button"); b.type = "button"; b.id = "neu-app";
  b.innerHTML = '<i class="nv-punkt" aria-hidden="true"></i><b>App-Update</b><span>Installieren</span>';
  b.onclick = (ev) => {
    ev.stopPropagation();
    if (b.classList.contains("laedt")) return;
    b.classList.add("laedt");
    hinweisFenster("Gleich meldet sich Google",
      "Google Play Protect kennt OFFK3Y nicht, weil die App bewusst nicht aus dem Play Store kommt. Steht dort „Schädliche App blockiert“: NICHT auf „OK“ tippen – das bricht das Update ab. Stattdessen auf das unscheinbare „Weitere Details“ tippen und danach auf „Trotzdem installieren“.",
      "info").then(() => {
      b.querySelector("span").textContent = "Lädt …";
      try { window.NotizenApp.aktualisieren(s.datei, s.sha256); } catch (x) { b.classList.remove("laedt"); b.querySelector("span").textContent = "Installieren"; }
    });
  };
  document.body.appendChild(b);
}
window.appUpdateStand = (text, fertig) => {
  const b = document.getElementById("neu-app");
  if (!b) return;
  b.querySelector("span").textContent = String(text || "");
  if (fertig) b.classList.remove("laedt");
};
if (window.NotizenApp && typeof window.NotizenApp.akkuNoetig === "function" && typeof window.NotizenApp.akkuFragen === "function") {
  setTimeout(() => {
    try { if (!window.NotizenApp.akkuNoetig()) return; } catch (x) { return; }
    hinweisFenster("Nachrichten auch bei gesperrtem Handy",
      "Damit neue Nachrichten auch ankommen, wenn das Handy gesperrt oder Notizen minimiert ist, fragt Android gleich, ob Notizen im Hintergrund laufen darf. Bitte dort „Zulassen“ tippen.",
      "info").then(() => { try { window.NotizenApp.akkuFragen(); } catch (x) {   } });
  }, 3000);
}
if (window.NotizenApp) {
  setTimeout(appUpdatePruefen, 8000);
  setInterval(() => { if (!document.hidden) appUpdatePruefen(); }, 30 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) appUpdatePruefen(); });
}
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const hatteHelfer = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hatteHelfer) neueVersionPruefen(); });
    navigator.serviceWorker.register("sw.js").then((reg) => {
      if (navigator.onLine !== false) reg.update();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) return;
        if (navigator.onLine !== false) reg.update().catch(() => {});
        neueVersionPruefen(); setTimeout(neueVersionPruefen, 8000);
      });
      setInterval(() => { if (!document.hidden && navigator.onLine !== false) reg.update().catch(() => {}); }, 10 * 60 * 1000);
      setInterval(() => { if (!document.hidden) neueVersionPruefen(); }, 60 * 1000);
    }).catch(() => {   });
  });
}

(async () => {
  let introFertig = null;
  if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
  if (!meinName && window.willkommen) {
    if (window.startbild && window.startbild.vorWeg) window.startbild.vorWeg();
    introFertig = new Promise((r) => window.willkommen(r));
  }
  await ausweisFallsNoetig();
  generationPruefen();
  setInterval(generationPruefen, 3 * 3600000);
  speichern();
  chatListeZeigen();
  kontakteZeigen();
  if (introFertig) startBildFertig(); else postFrueh();
  (function selbstVersuch(n) {
    setTimeout(async () => {
      try {
        if (!window.tresor) return;
        if (window.tresor.an()) { setTimeout(() => { try { window.tresor.raeumenBitten(); } catch (x) {   } }, 25000); return; }
        if ((sendeLaeuft || document.querySelector("#kc-ebene")) && n < 20) { selbstVersuch(n + 1); return; }
        if (await window.tresor.selbstAn()) { protokollKurz("Chats verschlüsselt abgelegt"); setTimeout(() => { try { window.tresor.raeumenBitten(); } catch (x) {   } }, 25000); } else if (!window.tresor.an()) protokollKurz("Chats verschlüsseln: gerade nicht möglich");
      } catch (x) { protokollKurz("Chats verschlüsseln: " + ((x && x.message) || x)); }
    }, 15000);
  })(0);

  const hauptOeffnen = () => {
    zeigeBereich("chats");
    hauptDa = true;
    const h = $("#s-haupt");
    h.classList.remove("aufbau", "aufgebaut");
    void h.offsetWidth;
    h.classList.add("aufbau");
    setTimeout(() => {
      h.classList.add("aufgebaut");
      h.classList.remove("aufbau");
    }, 3450);
  };
  let postGestartet = false;
  const postStarten = () => {
    if (postGestartet) return;
    postGestartet = true;
    startBildFertig();
    if (!postGut) { postUhr(); postRunde(); }
    klingelLeitung().catch(() => { klLeitungAn = false; });
    const takt = () => setTimeout(() => {
      if (!document.hidden ? !window.appHinten : (window.NotizenApp && window.appHinten === undefined)) postHolen(true);
      takt();
    }, Date.now() - letzteRegung < RUHE_AB_MS ? HOLEN_MS : HOLEN_RUHIG_MS);
    takt();
    setTimeout(tonAufraeumen, 3000);
    abgelaufeneWeg();
    setInterval(abgelaufeneWeg, 60000);
    hinweiseWeg();
    altePushWeg();
    if (!lies("push_aus", false)) pushAnmelden(false);
    setTimeout(pushFragen, 4000);
  };
  const nachDemStart = () => {
    setTimeout(() => { startFertig = true; }, 400);
    postStarten();
  };
  const warm = (() => {
    const z = sitzungLesen();
    if (z && Date.now() - z.start < SITZUNG_MS) return z;
    sitzungSchreiben({ start: Date.now() });
    return null;
  })();
  window.__ksStartEntschieden = true;
  if (introFertig) {
    introFertig.then(() => {
      if (window.startbild && window.startbild.mitAnimation) {
        zeige(null);
        Promise.resolve().then(() => window.startbild.spielen(hauptOeffnen)).then(nachDemStart)
          .catch(() => { if (window.startbild.vorWeg) window.startbild.vorWeg(); hauptOeffnen(); nachDemStart(); });
      } else { hauptOeffnen(); setTimeout(nachDemStart, 300); }
    });
  } else if (warm) {
    const zurueck = () => {
      nachDemStart();
      if (warm.c && kontakte.some((x) => x.adresse === warm.c)) chatOeffnen(warm.c);
      else if (warm.b === "kon") { kontakteZeigen(); zeigeBereich("kon"); }
    };
    let nachTresor = false; try { nachTresor = sessionStorage.getItem("ks_ende") === "1"; } catch (x) {   }
    if (nachTresor) { try { if (window.tresor && window.tresor.frischEntsperrt) window.tresor.frischEntsperrt(); } catch (x) {   } }
    if (nachTresor && window.startbild && window.startbild.ende && window.startbild.mitAnimation) {
      Promise.resolve().then(() => window.startbild.ende(hauptOeffnen)).then(zurueck)
        .catch(() => { if (window.startbild.vorWeg) window.startbild.vorWeg(); hauptOeffnen(); zurueck(); });
    } else {
      try { sessionStorage.removeItem("ks_ende"); document.documentElement.classList.remove("ks-ende"); } catch (x) {   }
      if (window.kurzCode) window.kurzCode.sperren();
      if (window.startbild && window.startbild.vorWeg) window.startbild.vorWeg();
      hauptOeffnen();
      setTimeout(zurueck, 300);
    }
  } else if (window.startbild && window.startbild.mitAnimation) {
    zeige(null);
    setTimeout(postStarten, 9000);
    window.__ksSequenz = true;
    Promise.resolve().then(() => window.startbild.spielen(hauptOeffnen))
      .then(nachDemStart)
      .catch(() => { if (window.startbild.vorWeg) window.startbild.vorWeg(); hauptOeffnen(); nachDemStart(); });
  } else {
    if (window.kurzCode) window.kurzCode.sperren();
    if (window.startbild && window.startbild.vorWeg) window.startbild.vorWeg();
    hauptOeffnen();
    setTimeout(nachDemStart, 300);
  }
  fetch(serverBasis() + "/api/hallo").catch(() => {   });
})();

function zuletztMerken() {
  const z = sitzungLesen() || { start: Date.now() };
  z.b = bereich; z.c = bereich === "chat" ? offenerChat : null;
  sitzungSchreiben(z);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { zuletztMerken(); return; }
  const z = sitzungLesen();
  if (z && Date.now() - z.start >= SITZUNG_MS) {
    try { sessionStorage.removeItem("bvk_sitzung"); } catch (x) {   }
    location.reload();
  }
});
window.addEventListener("pagehide", zuletztMerken);
window.addEventListener("pageshow", (ev) => { if (ev.persisted) location.reload(); });

function nameSauber(s) {
  return String(s || "").normalize("NFKC")
    .replace(/(?:[\u{1F468}\u{1F469}\u{1F9D1}\u{1F466}\u{1F467}\u{1F476}\u{1F9D2}][\u{1F3FB}-\u{1F3FF}]?\u200D)+[\u{1F468}\u{1F469}\u{1F9D1}\u{1F466}\u{1F467}\u{1F476}\u{1F9D2}][\u{1F3FB}-\u{1F3FF}]?/gu, "\u{1F46A}")
    .replace(/(\p{Extended_Pictographic}\uFE0F?[\u{1F3FB}-\u{1F3FF}]?)\u200D(?=\p{Extended_Pictographic})/gu, "$1\uE000")
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0e\ufeff\uffa0]/g, "")
    .replace(/\uE000/g, "\u200D").replace(/\s+/g, " ").trim();
}
function freierName(name, adr) {
  const basis = nameSauber(name).slice(0, 45) || "Ohne Namen";
  const gleich = (a, b) => a.toLocaleLowerCase("de") === b.toLocaleLowerCase("de");
  const belegt = (n) => kontakte.some((c) => c.adresse !== adr && gleich(c.name, n));
  if (!belegt(basis)) return basis;
  for (let i = 2; i < 100; i++) if (!belegt(basis + " " + i)) return basis + " " + i;
  return basis;
}
function sichtbar(sel) { const e = document.querySelector(sel); return !!e && !e.classList.contains("weg"); }
function ebeneDarueber() { return sichtbar("#frage-schleier") || sichtbar("#druck-menue"); }
function einenSchrittZurueck() {
  { const rw = document.getElementById("reakt-wer"); if (rw) { rw.remove(); return true; } }
  if (sichtbar("#frage-schleier")) { frageZu(false); return true; }
  if (sichtbar("#druck-menue")) { druckMenueZu(); return true; }
  if (sichtbar("#voll")) { $("#b-voll-zu").click(); return true; }
  if (sichtbar("#update-voll")) { updateFilmZu(); return true; }
  if (sichtbar("#mein-voll")) { $("#b-mein-zu").click(); return true; }
  if (sichtbar("#s-menue")) { $("#b-menue-zu").click(); return true; }
  if (bereich === "scan") { $("#b-kamera-stop").click(); return true; }
  if (bereich === "chats" && chatAuswahl) { chatAuswahlAus(); return true; }
  if (bereich === "kon" && konAuswahl) { konAuswahlAus(); return true; }
  if (bereich === "kon" && sichtbar("#neu-kontakt-box")) { konBoxenZu(); return true; }
  if (bereich === "chat") { if (!seiteZurueck()) $("#b-chat-zu").click(); return true; }
  if (bereich === "kon" || bereich === "oeff") { if (!seiteZurueck()) $("#d-chats").click(); return true; }
  if (bereich === "chats" && seiteZurueck()) return true;
  return false;
}
const seitenVerlauf = [];
let seiteZurueckLaeuft = false, aktChat = null;
zeigeBereich = ((alt) => function (name) {
  const vorher = bereich, vorChat = aktChat;
  const w = alt.apply(this, arguments);
  if (name === "chat") aktChat = offenerChat;
  if (!seiteZurueckLaeuft && vorher && vorher !== name) {
    if ((vorher === "chat" && name === "chats") || vorher === "scan") {
      const t = seitenVerlauf[seitenVerlauf.length - 1]; if (t && t.b === name && name !== "chat") seitenVerlauf.pop();
    } else if (vorher !== "scan") {
      seitenVerlauf.push({ b: vorher, adr: vorher === "chat" ? vorChat : null });
      if (seitenVerlauf.length > 40) seitenVerlauf.shift();
    }
  }
  return w;
})(zeigeBereich);
function seiteZurueck() {
  while (seitenVerlauf.length) {
    const s = seitenVerlauf.pop();
    if (s.b === "scan") continue;
    if (s.b === bereich && (s.b !== "chat" || s.adr === offenerChat)) continue;
    if (s.b === "chat" && (typeof s.adr !== "string" || !s.adr)) continue;
    seiteZurueckLaeuft = true;
    try {
      if (bereich === "chat") $("#b-chat-zu").onclick();
      if (s.b === "chat") chatOeffnen(s.adr);
      else if (s.b === "kon") $("#d-kon").onclick();
      else if (s.b === "oeff") $("#d-oeff").onclick();
      else $("#d-chats").onclick();
      return true;
    } catch (x) { continue; } finally { seiteZurueckLaeuft = false; }
  }
  return false;
}
const IST_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const VORRAT = 10;
function zurueckVorrat() {
  if (IST_IOS) return;
  try {
    let d = (history.state && history.state.bvk) || 0;
    while (d < VORRAT) { d++; history.pushState({ bvk: d }, ""); }
  } catch (x) {   }
}
let verlaufAufraeumen = false;
window.addEventListener("popstate", () => {
  if (verlaufAufraeumen) { verlaufAufraeumen = false; return; }
  {
    let nt = false; try { nt = typeof window.ntZurueck === "function" ? window.ntZurueck() : false; } catch (x) { nt = false; }
    if (nt === true) return;
    if (nt === "liste") { const rest = (history.state && history.state.bvk) || 0; if (rest > 0) { verlaufAufraeumen = true; history.go(-rest); } return; }
  }
  if (window.kurzCode && window.kurzCode.offen()) { window.kurzCode.zurueck(); return; }
  if (einenSchrittZurueck()) return;
  melde("Zum Schließen nochmal zurück", "ok");
  const rest = (history.state && history.state.bvk) || 0;
  if (rest > 0) { verlaufAufraeumen = true; history.go(-rest); }
});
document.addEventListener("click", (ev) => { if (ev.isTrusted) zurueckVorrat(); }, true);
zurueckVorrat();
if (IST_IOS) {
  try {
    if (history.state && history.state.bvk && history.length > 1 && !sessionStorage.getItem("bvk_verlauf_leer")) {
      sessionStorage.setItem("bvk_verlauf_leer", "1");
      verlaufAufraeumen = true; history.go(-(history.length - 1));
    }
  } catch (x) {   }
}

function tippFeld(el) {
  return !!el && (el.tagName === "TEXTAREA" ||
    (el.tagName === "INPUT" && !/^(button|checkbox|radio|range|file|submit|reset|color)$/i.test(el.type || "")));
}
function tippFeldZu(f) {
  if (document.activeElement === f) f.blur();
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.isComposing || !e.target || e.target.tagName !== "INPUT" || !tippFeld(e.target)) return;
  const f = e.target;
  setTimeout(() => tippFeldZu(f), 0);
});
let tastaturVoll = 0, tastaturAuf = false;
if (window.visualViewport) window.visualViewport.addEventListener("resize", () => {
  const h = window.visualViewport.height;
  if (h > tastaturVoll) tastaturVoll = h;
  if (h < tastaturVoll - 150) { tastaturAuf = true; return; }
  if (!tastaturAuf) return;
  tastaturAuf = false;
  const a = document.activeElement;
  if (tippFeld(a)) tippFeldZu(a);
});


let verdecktAn = false;
function rubbelImmer(adr) {
  const a = adr || offenerChat, g = gruppeVon(a);
  if (g) return !!g.rubbel;
  const k = kontakte.find((x) => x.adresse === a); return !!(k && k.rubbel);
}
function verdecktSetzen(an) {
  verdecktAn = an;
  const immer = rubbelImmer();
  $("#b-verdeckt").classList.toggle("an", an || immer);
  $("#b-verdeckt").classList.toggle("immer", immer);
  const e = document.querySelector("#t-chat .eingabe");
  if (e) { e.classList.toggle("rubbel-an", an || immer); e.dataset.schild = window.SPRACHE === "en" ? (immer ? "Always hidden" : "Hidden") : (immer ? "Immer verdeckt" : "Verdeckt"); }
}
$("#b-verdeckt").addEventListener("pointerdown", (ev) => ev.preventDefault());
$("#b-verdeckt").onclick = () => {
  if (rubbelImmer()) { melde("Hier ist „Immer als verdeckte Nachricht“ an – ausschalten über das Zahnrad oben rechts im Chat", "ok"); return; }
  verdecktSetzen(!verdecktAn);
};
const FX_NAMEN = { roboter: "Tarnstimme" };
let fxKtx = null;
function fxKontextWecken() {
  try {
    if (!fxKtx) fxKtx = new (window.AudioContext || window.webkitAudioContext)();
    if (fxKtx.state === "suspended") fxKtx.resume();
  } catch (x) { fxKtx = null; }
}
function fxTonhoehe(ctx, faktor) {
  const p = ctx.createScriptProcessor(1024, 1, 1), N = 8192, W = 1600, puf = new Float32Array(N);
  let w = 0, ph = 0;
  const lese = (d) => { let pos = w - d; while (pos < 0) pos += N; const a = Math.floor(pos), f = pos - a; return puf[a] * (1 - f) + puf[(a + 1) % N] * f; };
  p.onaudioprocess = (ev) => {
    const ein = ev.inputBuffer.getChannelData(0), aus = ev.outputBuffer.getChannelData(0);
    for (let n = 0; n < ein.length; n++) {
      puf[w] = ein[n];
      const ph2 = (ph + .5) % 1;
      aus[n] = lese(ph * W) * (1 - Math.abs(2 * ph - 1)) + lese(ph2 * W) * (1 - Math.abs(2 * ph2 - 1));
      ph += (1 - faktor) / W; if (ph >= 1) ph -= 1; if (ph < 0) ph += 1;
      w = (w + 1) % N;
    }
  };
  return p;
}
function fxAnschliessen(strom) {
  if (!fxKtx || !fxKtx.createMediaStreamDestination) return null;
  try {
    const fx = { name: "original", quelle: fxKtx.createMediaStreamSource(strom), ziel: fxKtx.createMediaStreamDestination(), knoten: [], extra: [] };
    fx.stumm = fxKtx.createGain(); fx.stumm.gain.value = 0; fx.stumm.connect(fxKtx.destination);
    fxBauen(fx, "original");
    return fx;
  } catch (x) { return null; }
}
function fxBauen(fx, name) {
  const ctx = fxKtx;
  try { fx.quelle.disconnect(); } catch (x) {   }
  for (const k of fx.knoten) { try { k.disconnect(); } catch (x) {   } }
  for (const s of fx.extra) { try { s.stop(); } catch (x) {   } }
  fx.knoten = []; fx.extra = []; fx.name = name;
  let kette = fx.quelle;
  const an = (k) => { kette.connect(k); kette = k; fx.knoten.push(k); };
  if (name === "roboter") {
    an(fxTonhoehe(ctx, .76));
    const p = ctx.createBiquadFilter(); p.type = "peaking"; p.frequency.value = 2500; p.Q.value = .9; p.gain.value = 5; an(p);
    const t = ctx.createBiquadFilter(); t.type = "highpass"; t.frequency.value = 90; an(t);
  }
  kette.connect(fx.ziel); kette.connect(fx.stumm);
}
function fxTrennen(fx) {
  try { fx.quelle.disconnect(); } catch (x) {   }
  for (const k of fx.knoten) { try { k.disconnect(); } catch (x) {   } }
  for (const s of fx.extra) { try { s.stop(); } catch (x) {   } }
  try { fx.stumm.disconnect(); } catch (x) {   }
}

const HAENDE = [["✊", "Stein"], ["✋", "Papier"], ["✌️", "Schere"]];
const DUELL_FOLGE_MS = 20 * 60 * 1000;
function duelle() { return lies("duelle", {}); }
function duellSetzen(adr, d) { const x = duelle(); if (d) x[adr] = d; else delete x[adr]; schreib("duelle", x); }
function duellZaehler(adr) { const z = lies("duell_zaehler", {})[adr]; return z && Date.now() - z.t < DUELL_FOLGE_MS ? z.r : 0; }
function duellZaehlerSetzen(adr, r) { const z = lies("duell_zaehler", {}); if (r) z[adr] = { r, t: Date.now() }; else delete z[adr]; schreib("duell_zaehler", z); }
async function sha(t) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))); }
function sspSieg(a, b) { return a === b ? 0 : ((a === 0 && b === 2) || (a === 2 && b === 1) || (a === 1 && b === 0)) ? 1 : -1; }
async function duellSenden(adr, inhalt) {
  const k = kontakte.find((x) => x.adresse === adr && x.pub);
  if (!k) return false;
  try { const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "k", inhalt) }); return !!a.ok; }
  catch (x) { return false; }
}
function duellZeile(adr, text, neu, zid, t) {
  let e = zid ? nachrichten.find((n) => n.id === zid) : null;
  if (neu && offenerChat === adr && !$("#t-chat").classList.contains("weg")) neu = false;
  if (e) { e.text = text; e.neu = !!neu || (e.neu && offenerChat !== adr); } else e = merken({ wer: adr, r: "ein", art: "spiel", t: t || Date.now(), text, neu: !!neu });
  speichern(); chatListeZeigen();
  if (offenerChat === adr && !$("#t-chat").classList.contains("weg")) blasenZeigen(true);
  return e.id;
}
$("#b-knobeln").onclick = () => {
  const k = kontakte.find((x) => x.adresse === offenerChat && x.pub);
  if (!k) return;
  if (!duelle()[k.adresse]) {
    const vor = duellZaehler(k.adresse);
    duellSetzen(k.adresse, { s: neueMid(), r: vor >= 3 || !vor ? 1 : vor + 1, rolle: "A", phase: "waehlen", t: Date.now() });
  }
  duellZeigen(k.adresse);
};
function duellZu() {   }
function duellPruefen() {
  const d = offenerChat ? duelle()[offenerChat] : null;
  if (d && (d.phase === "waehlen" || d.phase === "fordern") && !$("#t-chat").classList.contains("weg")) duellZeigen(offenerChat); else duellZu();
}
function duellZeigen() {   }
async function duellHand(adr, h) {
  const d = duelle()[adr];
  if (!d || (d.phase !== "waehlen" && d.phase !== "fordern")) return;
  d.h = h;
  if (d.rolle === "A") {
    d.salz = neueMid() + neueMid(); d.phase = "wartet"; duellSetzen(adr, d); duellZu();
    if (!await duellSenden(adr, { s: d.s, r: d.r, t: "c", c: await sha(d.s + "|" + d.r + "|" + h + "|" + d.salz) })) {
      duellSetzen(adr, null); melde("Duell nicht angekommen – nochmal versuchen", "fehler"); return;
    }
    d.zid = duellZeile(adr, "✊ Runde " + d.r + " – warte auf " + nameVon(adr) + " …", false); duellSetzen(adr, d);
  } else {
    d.phase = "wartet"; duellSetzen(adr, d); duellZu();
    if (!await duellSenden(adr, { s: d.s, r: d.r, t: "w", h })) { d.phase = "fordern"; duellSetzen(adr, d); melde("Nicht angekommen – nochmal versuchen", "fehler"); return; }
    duellZeile(adr, "✊ Runde " + d.r + " – du hast gewählt, " + nameVon(adr) + " deckt auf …", false, d.zid);
  }
}
function duellErgebnis(adr, d, meine, seine) {
  const r = sspSieg(meine, seine), name = nameVon(adr);
  duellSetzen(adr, null); duellZaehlerSetzen(adr, d.r); duellZu();
  try { if (navigator.vibrate) navigator.vibrate(r > 0 ? [40, 60, 40] : 60); } catch (x) {   }
  duellZeile(adr, "✊ Duell Runde " + d.r + ": " + HAENDE[meine][0] + " gegen " + HAENDE[seine][0] + " – " + (r > 0 ? "Du gewinnst! 🏆" : r < 0 ? name + " gewinnt" : "Unentschieden"), true, d.zid);
}
async function knobelnEmpfangen(auf, t) {
  const x = auf.inhalt || {}, von = auf.k.adresse;
  const s = typeof x.s === "string" && /^[0-9a-f]{16}$/.test(x.s) ? x.s : "", r = Math.floor(Number(x.r) || 0);
  if (!s || r < 1 || r > 3) return;
  const d = duelle()[von];
  if (x.t === "x") {
    if (d && d.s === s) { duellSetzen(von, null); duellZu(); duellZeile(von, "✊ " + nameVon(von) + (d.rolle === "A" ? " hat abgelehnt" : " hat das Duell zurückgezogen"), true, d.zid); }
    return;
  }
  if (x.t === "c" && typeof x.c === "string" && /^[0-9a-f]{64}$/.test(x.c)) {
    if (d && d.s !== s && d.rolle === "A" && d.phase === "wartet") return;
    const nd = { s, r, rolle: "B", phase: "fordern", c: x.c, t: Date.now() };
    try { if (navigator.vibrate) navigator.vibrate([30, 40, 30]); } catch (y) {   }
    nd.zid = duellZeile(von, "✊ " + nameVon(von) + " fordert dich zum Duell – Runde " + r, true, null, t);
    duellSetzen(von, nd);
    if (offenerChat === von && !$("#t-chat").classList.contains("weg")) duellZeigen(von);
    return;
  }
  if (!d || d.s !== s || d.r !== r) return;
  const h = Math.floor(Number(x.h)); if (!(h >= 0 && h <= 2)) return;
  if (x.t === "w" && d.rolle === "A" && d.phase === "wartet" && d.h != null) {
    await duellSenden(von, { s, r, t: "a", h: d.h, z: d.salz });
    duellErgebnis(von, d, d.h, h);
  } else if (x.t === "a" && d.rolle === "B" && d.h != null && d.c) {
    if (await sha(s + "|" + r + "|" + h + "|" + String(x.z || "")) !== d.c) {
      duellSetzen(von, null); duellZeile(von, "✊ Schummelverdacht – Duell abgebrochen", true, d.zid); return;
    }
    duellErgebnis(von, d, d.h, h);
  }
}
chatOeffnen = ((alt) => function (adr) { const w = alt.apply(this, arguments); setTimeout(duellPruefen, 60); return w; })(chatOeffnen);
zeigeBereich = ((alt) => function (name) { const w = alt.apply(this, arguments); if (name !== "chat") duellZu(); return w; })(zeigeBereich);

function chatFest() { return document.body.classList.contains("chat-fest"); }
function chatLage() {
  const vv = window.visualViewport, st = document.documentElement.style;
  const h = Math.round(vv ? vv.height : window.innerHeight) + "px", o = Math.round(vv ? vv.offsetTop : 0) + "px";
  if (st.getPropertyValue("--vv-h") !== h) st.setProperty("--vv-h", h);
  if (st.getPropertyValue("--vv-top") !== o) st.setProperty("--vv-top", o);
}
$("#blasen").addEventListener("scroll", () => {
  if (!chatFest()) return;
  const b = $("#blasen"); blasenUnten = b.scrollTop + b.clientHeight >= b.scrollHeight - 60;
  neuGelesenPruefen();
  kopfHinterlegen();
}, { passive: true });
if (window.visualViewport) window.visualViewport.addEventListener("scroll", chatLage);
if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { if (!chatFest()) chatLage(); });
{ let wx = 0, wy = 0;
  document.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { wx = e.touches[0].clientX; wy = e.touches[0].clientY; } }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!chatFest() || e.touches.length !== 1 || $("#t-chat").classList.contains("weg")) return;
    const t = e.target; if (!t || !t.closest || !t.closest("#t-chat")) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY, dy = y - wy, dx = x - wx; wx = x; wy = y;
    if (Math.abs(dx) > Math.abs(dy)) return;
    const scroller = t.closest("#blasen, textarea");
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
      const oben = scroller.scrollTop <= 0, unten = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
      if (!((dy > 0 && oben) || (dy < 0 && unten))) return;
    }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
}




function kopierSymbol() { return symbolSvg(["M9 9h10v11H9z", "M5 15V4h10"], "20"); }
async function textKopieren(text) {
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch (x) { ok = false; }
  if (!ok) {
    const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
    try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
    t.remove();
  }
  melde(ok ? "Kopiert – im Chat ins Feld tippen und „Einsetzen“" : "Kopieren ging hier nicht", ok ? "ok" : "fehler");
}


(function () {
  const RAND = 28;
  let start = null;
  const listeDarunter = { darunter: () => { chatListeZeigen(); $("#t-chats").classList.remove("weg"); $("#s-haupt").classList.remove("im-chat"); },
                          weg: () => { $("#t-chats").classList.add("weg"); if (bereich === "chat") $("#s-haupt").classList.add("im-chat"); } };
  function ziel() {
    if (window.kurzCode && window.kurzCode.offen()) return null;
    if (sichtbar("#druck-menue") || sichtbar("#frage-schleier")) return null;
    if (["#chat-blatt", "#gruppe-blatt", "#oeff-blatt", "#kf-schleier", "#neu-kontakt-box"].some(sichtbar)) return { sofort: true };
    if (sichtbar("#voll")) return { el: $("#voll") };
    if (sichtbar("#update-voll")) return { el: $("#update-voll") };
    if (sichtbar("#mein-voll")) return { el: $("#mein-voll") };
    if (sichtbar("#s-menue")) return { el: $("#s-menue"), fest: true, darunter: () => $("#s-haupt").classList.remove("weg"), weg: () => $("#s-haupt").classList.add("weg") };
    if (bereich === "chats" && chatAuswahl) return { sofort: true };
    if (bereich === "kon" && (konAuswahl || sichtbar("#neu-kontakt-box"))) return { sofort: true };
    if (bereich === "chat") return Object.assign({ el: $("#t-chat") }, listeDarunter);
    if (bereich === "kon" || bereich === "oeff") return Object.assign({ el: $(BEREICHE[bereich]), fest: true }, listeDarunter);
    return null;
  }
  function festMachen(s) {
    const el = s.z.el, r = el.getBoundingClientRect();
    s.merk = { y: window.pageYOffset, css: el.getAttribute("style") || "" };
    el.style.position = "fixed"; el.style.zIndex = "40"; el.style.margin = "0";
    el.style.top = r.top + "px"; el.style.left = r.left + "px"; el.style.width = r.width + "px";
    el.style.minHeight = Math.max(0, window.innerHeight - r.top) + "px";
    el.style.background = "linear-gradient(180deg, #0b0c0e, #050506)";
  }
  function aufraeumen(s) {
    const el = s.z.el;
    if (s.merk) el.setAttribute("style", s.merk.css);
    else { el.style.transition = ""; el.style.transform = ""; el.style.boxShadow = ""; }
    document.body.classList.remove("wischt");
  }
  document.addEventListener("touchstart", (ev) => {
    start = null;
    if (ev.touches.length !== 1 || $("#s-haupt").classList.contains("weg") && !sichtbar("#s-menue")) return;
    const t = ev.touches[0];
    if (t.clientX > RAND) return;
    start = { x: t.clientX, y: t.clientY, t: Date.now(), an: false, z: null, merk: null };
  }, { passive: true });
  document.addEventListener("touchmove", (ev) => {
    if (!start) return;
    const t = ev.touches[0], dx = t.clientX - start.x, dy = t.clientY - start.y;
    if (!start.an) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { start = null; return; }
      if (dx < 10) return;
      start.z = ziel();
      if (!start.z) { start = null; return; }
      start.an = true;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (start.z.sofort) return;
      if (start.z.fest) festMachen(start);
      if (start.z.darunter) start.z.darunter();
      if (start.merk) window.scrollTo(0, 0);
      document.body.classList.add("wischt");
    }
    ev.preventDefault();
    if (start.z.sofort) return;
    const el = start.z.el, x = Math.max(0, dx);
    el.style.transition = "none";
    el.style.transform = "translateX(" + x + "px)";
    el.style.boxShadow = "-18px 0 40px -10px rgba(0, 0, 0, .9)";
  }, { passive: false });
  function ende(ev) {
    if (!start) return;
    const s = start; start = null;
    if (!s.an) return;
    const t = (ev.changedTouches && ev.changedTouches[0]) || { clientX: s.x };
    const dx = Math.max(0, t.clientX - s.x), tempo = dx / Math.max(1, Date.now() - s.t), breit = window.innerWidth;
    const weit = dx > breit * .33 || (tempo > .5 && dx > 40);
    if (s.z.sofort) { if (weit) einenSchrittZurueck(); return; }
    const el = s.z.el;
    if (weit) {
      el.style.transition = "transform .2s ease-out";
      el.style.transform = "translateX(" + breit + "px)";
      setTimeout(() => { einenSchrittZurueck(); aufraeumen(s); }, 190);
    } else {
      el.style.transition = "transform .18s ease-out";
      el.style.transform = "translateX(0)";
      setTimeout(() => {
        if (s.z.weg) s.z.weg();
        aufraeumen(s);
        if (s.merk) window.scrollTo(0, s.merk.y);
      }, 190);
    }
  }
  document.addEventListener("touchend", ende, { passive: true });
  document.addEventListener("touchcancel", ende, { passive: true });
})();


function entwurfMerken() {
  if (!offenerChat) return;
  const ent = lies("entwuerfe", {}), v = $("#chat-feld").value;
  if (v.trim()) ent[offenerChat] = v; else delete ent[offenerChat];
  schreib("entwuerfe", ent);
}
function weiterSymbol() { return symbolSvg(["M14 5l7 7-7 7", "M21 12H9a6 6 0 0 0-6 6v1"], "20"); }
function tonWeiterleiten(e) {
  if (!kontakte.length) { melde("Noch keine Kontakte zum Weiterleiten", "fehler"); return; }
  window.chatBlatt.weiter({ art: "ton", ton: { id: e.id, d: e.d, fx: e.fx || "" } });
}
function weiterleiten(text) {
  if (!kontakte.length) { melde("Noch keine Kontakte zum Weiterleiten", "fehler"); return; }
  window.chatBlatt.weiter({ art: "text", text });
}
zeigeBereich = ((alt) => function (name) { if (name !== "scan") koppelnAn = false; return alt.apply(this, arguments); })(zeigeBereich);
function videosAnhalten() {
  document.querySelectorAll("video").forEach((v) => { try { if (!v.paused && !v.closest("#foto-kamera, #foto-pruefen, #vn-schnitt")) v.pause(); } catch (x) {   } });
}
zeigeBereich = ((alt) => function (name) { if (name !== bereich) videosAnhalten(); return alt.apply(this, arguments); })(zeigeBereich);
let videoChatZuletzt = null;
blasenZeigen = ((alt) => function () { if (offenerChat !== videoChatZuletzt) { videoChatZuletzt = offenerChat; videosAnhalten(); } return alt.apply(this, arguments); })(blasenZeigen);
document.addEventListener("visibilitychange", () => { if (document.hidden) videosAnhalten(); });


var kontaktFern = false, kontaktOffline = false;
function codeBild(text, name) {
  let qr = null;
  for (const stufe of ["M", "L"]) { try { const q = qrcode(0, stufe); q.addData(text, "Byte"); q.make(); qr = q; break; } catch (x) { qr = null; } }
  if (!qr) return null;
  const n = qr.getModuleCount(), rand = 4, px = Math.max(4, Math.floor(900 / (n + 2 * rand))), seite = (n + 2 * rand) * px, unten = 120;
  const c = document.createElement("canvas"); c.width = seite; c.height = seite + unten;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (qr.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
  g.textAlign = "center"; g.fillStyle = "#111";
  g.font = "700 44px -apple-system, system-ui, sans-serif"; g.fillText(name || "OFFK3Y-Kontakt", seite / 2, seite + 40);
  g.fillStyle = "#1580c4"; g.font = "600 28px -apple-system, system-ui, sans-serif";
  g.fillText("OFFK3Y · Kontakte → + → Aus Fotos", seite / 2, seite + 88);
  return c;
}
async function meinCodeSenden() {
  const text = einladungNeu(), name = meinName || "";
  const nachricht = "Meine OFFK3Y-Einladung – gilt 2 Tage und nur für dich. In OFFK3Y unter Kontakte → + → „Aus Fotos“ das Bild wählen.";
  const c = codeBild(text, name);
  let datei = null;
  if (c) {
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    if (blob) { try { datei = new File([blob], "OFFK3Y-Code" + (name ? "-" + name.replace(/[^\wäöüÄÖÜß-]+/g, "") : "") + ".png", { type: "image/png" }); } catch (x) { datei = null; } }
  }
  if (c && window.NotizenApp && typeof window.NotizenApp.teilenBild === "function") {
    try { if (window.NotizenApp.teilenBild(c.toDataURL("image/png").split(",")[1], nachricht)) return; } catch (x) {   }
  }
  try {
    if (datei && navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], text: nachricht }); return; }
  } catch (x) { if (x && x.name === "AbortError") return; }
  if (window.NotizenApp) {
    try { appUpdatePruefen(); } catch (x) {   }
    hinweisFenster("App-Update nötig", "Zum Verschicken deines Codes als Bild braucht die App ein Update. Tippe unten auf den Knopf „App-Update“.", "info");
    return;
  }
  melde("Dieses Handy kann keine Bilder teilen – zeig deinen Code persönlich", "fehler");
}
$("#b-mein-senden").onclick = meinCodeSenden;

function kontaktAusText(text) {
  if (text.startsWith(PRAEFIX_ADRESSE)) { kontaktFern = true; adresseAufnehmen(text); kontaktFern = false; return true; }
  if (text.startsWith(PRAEFIX_EINLADUNG)) { kontaktFern = true; einladungAufnehmen(text); kontaktFern = false; return true; }
  if (text.startsWith(PRAEFIX_BEIDE)) { kontaktFern = true; beideAufnehmen(text); kontaktFern = false; return true; }
  return false;
}
$("#b-scan-foto").onclick = () => { const f = $("#scan-datei"); f.value = ""; f.click(); };
$("#scan-datei").onchange = async () => {
  const datei = $("#scan-datei").files && $("#scan-datei").files[0];
  if (!datei) return;
  await jsqrLaden();
  scanText("Bild wird gelesen …");
  const url = URL.createObjectURL(datei);
  try {
    const bild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = url; });
    let text = "";
    for (const groesse of [1600, 900, 2400]) {
      const f = Math.min(1, groesse / Math.max(bild.naturalWidth, bild.naturalHeight));
      const c = document.createElement("canvas"); c.width = Math.round(bild.naturalWidth * f); c.height = Math.round(bild.naturalHeight * f);
      const g = c.getContext("2d"); g.drawImage(bild, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height);
      const r = jsQR(d.data, d.width, d.height, { inversionAttempts: "attemptBoth" });
      if (r && r.data) { text = r.data; break; }
    }
    if (!text) { scanText("In diesem Bild ist kein Code zu erkennen", "fehler"); melde("In diesem Bild ist kein Code zu erkennen", "fehler"); return; }
    text = qrPack.auspacken(text);
    if (!kontaktAusText(text)) { scanText("Das ist kein Kontakt-Code", "fehler"); melde("Das ist kein Kontakt-Code", "fehler"); }
  } catch (x) {
    scanText("Bild ließ sich nicht öffnen", "fehler"); melde("Bild ließ sich nicht öffnen", "fehler");
  } finally { URL.revokeObjectURL(url); }
};


var anfrageFest = false;
function vorstellenStarten(k, an) {
  if (!k.pub) { melde("„" + k.name + "“ ist nur über das OFFK3Y-Gerät erreichbar – weitergeben geht nicht", "fehler"); return; }
  if (kontakte.filter((x) => x.pub).length < 2) { melde("Du brauchst noch einen zweiten Kontakt", "fehler"); return; }
  window.chatBlatt.weiter({ art: "kontakt", k, an: !!an });
}
async function vorstellSenden(k, x) {
  try { const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "f", x) }); return !!a.ok; }
  catch (e) { return false; }
}
function vorstellZeile(adr, text, neu, zid) { return duellZeile(adr, text, neu, zid); }
async function vorstellen(m, b, folge) {
  if (!b.pub) { melde("„" + b.name + "“ ist nur über das OFFK3Y-Gerät erreichbar", "fehler"); return; }
  if (!m.pub) { melde("„" + m.name + "“ ist nur über das OFFK3Y-Gerät erreichbar", "fehler"); return; }
  if (folge) {
    const id = neueMid();
    melde("Frage geht zuerst an " + m.name + " …", "ok");
    if (!await vorstellSenden(m, { t: "frage", id, mit: b.name, w: "g", s: standVonKontakt(b) })) { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
    const v = lies("vorstellungen", {});
    v[id] = { a: m.adresse, b: b.adresse, an: {}, t: Date.now(), folge: true,
      za: vorstellZeile(m.adresse, "Du möchtest den Kontakt von " + m.name + " an " + b.name + " weitergeben – wartet auf " + m.name, false),
      zb: vorstellZeile(b.adresse, "Du möchtest " + b.name + " den Kontakt von " + m.name + " geben – " + m.name + " wird zuerst gefragt", false) };
    schreib("vorstellungen", v);
    chatListeZeigen(); zeigeBereich("chats");
    melde("Gefragt: " + m.name + " – danach " + b.name, "ok");
    return;
  }
  const id = neueMid();
  melde("Frage geht an " + m.name + " und " + b.name + " …", "ok");
  const ok1 = await vorstellSenden(m, { t: "frage", id, mit: b.name, s: standVonKontakt(b) });
  const ok2 = await vorstellSenden(b, { t: "frage", id, mit: m.name, s: standVonKontakt(m) });
  if (!ok1 || !ok2) {
    if (ok1) vorstellSenden(m, { t: "abgesagt", id });
    if (ok2) vorstellSenden(b, { t: "abgesagt", id });
    melde("Nicht angekommen – bitte nochmal", "fehler"); return;
  }
  const v = lies("vorstellungen", {});
  v[id] = { a: m.adresse, b: b.adresse, an: {}, t: Date.now(),
    za: vorstellZeile(m.adresse, "Du möchtest " + m.name + " mit " + b.name + " verbinden – wartet auf beide", false),
    zb: vorstellZeile(b.adresse, "Du möchtest " + b.name + " mit " + m.name + " verbinden – wartet auf beide", false) };
  schreib("vorstellungen", v);
  chatListeZeigen(); zeigeBereich("chats");
  melde("Gefragt: " + m.name + " und " + b.name + " – beide müssen zustimmen", "ok");
}
function anfrageOffen(id) { const r = lies("anfragen", {})[id]; return !!r && r.ja === null; }
async function anfrageZeigen(id) {
  const an = lies("anfragen", {}), r = an[id];
  if (!r || r.ja !== null) return;
  const k = kontakte.find((x) => x.adresse === r.von && x.pub);
  if (!k) return;
  if (r.w === "einl" || r.w === "gn") return gruppeAnfrageZeigen(id, k);
  if (anfrageFest) return;
  anfrageFest = true; festNein = false;
  const sa = standAnzeige(r.s, r.mit);
  const p = r.w === "g" ? bestaetigen("Kontakt weitergeben?", k.name + " möchte deinen Kontakt an „" + r.mit + "“ weitergeben. Erlauben? Dann seid ihr beide verbunden.", "Erlauben", personSymbol(), undefined, sa)
    : r.w === "b" ? bestaetigen("Kontakt aufnehmen?", k.name + " möchte dir den Kontakt „" + r.mit + "“ geben. „" + r.mit + "“ hat schon zugestimmt. Aufnehmen? Dann seid ihr beide verbunden.", "Aufnehmen", personSymbol(), undefined, sa)
    : bestaetigen("Kontakt weitergeben?", k.name + " möchte dich mit „" + r.mit + "“ verbinden. Erlaubst du, dass ihr euch gegenseitig als Kontakt bekommt?", "Erlauben", personSymbol(), undefined, sa);
  $("#frage-nein").textContent = "Ablehnen";
  const ok = await p;
  $("#frage-nein").textContent = "Abbrechen"; anfrageFest = false;
  if (!ok && !festNein) return;
  const jetzt = lies("anfragen", {}); if (!jetzt[id] || jetzt[id].ja !== null) return;
  jetzt[id].ja = ok; schreib("anfragen", jetzt);
  const raus = await vorstellSenden(k, ok && meinOffline() && k.offline ? { t: "antwort", id, ja: ok, o: meinOffline() } : { t: "antwort", id, ja: ok });
  if (!raus) { jetzt[id].ja = null; schreib("anfragen", jetzt); melde("Antwort nicht angekommen – Zeile im Chat nochmal antippen", "fehler"); return; }
  const zeile = r.w === "g" ? (ok ? "Du hast erlaubt: " + k.name + " gibt deinen Kontakt an „" + r.mit + "“ weiter – warte auf „" + r.mit + "“"
                                  : "Du hast abgelehnt: dein Kontakt geht nicht an „" + r.mit + "“")
    : r.w === "b" ? (ok ? "Du nimmst den Kontakt „" + r.mit + "“ von " + k.name + " an – gleich seid ihr verbunden"
                        : "Du hast abgelehnt: kein Kontakt mit „" + r.mit + "“")
    : (ok ? "Du hast zugestimmt: " + k.name + " verbindet dich mit „" + r.mit + "“ – warte auf „" + r.mit + "“"
          : "Du hast abgelehnt: keine Verbindung mit „" + r.mit + "“");
  vorstellZeile(k.adresse, zeile, false, r.zid);
  if (!ok) { const n = lies("anfragen", {}); delete n[id]; schreib("anfragen", n); }
  naechsteAnfrageZeigen(id);
}
function naechsteAnfrageZeigen(fertig) {
  const an = lies("anfragen", {});
  const id = Object.keys(an).filter((i) => i !== fertig && an[i] && an[i].ja === null && an[i].w !== "einl" && an[i].w !== "gn")
    .sort((a, b) => (an[a].t || 0) - (an[b].t || 0))[0];
  if (id && !document.hidden) setTimeout(() => { if (!sichtbar("#frage-schleier")) anfrageZeigen(id); }, 450);
}
function codeTeilGut(c) {
  return c && typeof c.a === "string" && /^[0-9a-f]{32}$/.test(c.a) && typeof c.p === "string" && /^04[0-9a-f]{128}$/.test(c.p);
}
async function weitergabeAuftrag(text) {
  kameraStop();
  const c = meinOffline();
  if (!c) { hinweisFenster("Nicht dein OFFK3Y-Gerät", "Diesen Code kann nur der OFFK3Y-Kurier lesen, der mit dem OFFK3Y-Gerät verbunden ist.", "fehler"); return; }
  let auftrag = null;
  try {
    const t = text.split("|")[0].split(".");
    const nutz = vonB64u(t[1]), sig = vonB64u(t[2]);
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], sigPub = b.slice(2 + n + 65, 2 + n + 130);
    const key = await crypto.subtle.importKey("raw", sigPub, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const daten = new Uint8Array(3 + nutz.length); daten.set(new TextEncoder().encode("KW1")); daten.set(nutz, 3);
    if (sig.length === 64 && await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, daten)) auftrag = JSON.parse(new TextDecoder().decode(nutz));
  } catch (x) { auftrag = null; }
  const gut = (l) => Array.isArray(l) && l.length && l.length <= 100 && l.every((a) => /^[0-9a-f]{32}$/.test(a));
  if (!auftrag || !gut(auftrag.x) || !gut(auftrag.b) || !(Math.abs(Date.now() - Number(auftrag.t)) < 86400000)) {
    hinweisFenster("Code nicht gültig", "Dieser Weitergabe-Code stammt nicht von deinem OFFK3Y-Gerät oder ist älter als ein Tag.", "fehler"); return;
  }
  {
    const kenn = String(text.split("|")[0].split(".")[2] || "").slice(0, 40), benutzt = lies("weitergabe_benutzt", {});
    for (const z of Object.keys(benutzt)) if (Date.now() - benutzt[z] > 2 * 86400000) delete benutzt[z];
    if (benutzt[kenn]) { hinweisFenster("Schon weitergegeben", "Diesen Weitergabe-Code hast du schon benutzt. Für eine neue Weitergabe am OFFK3Y-Gerät einen neuen Code erstellen.", "info"); return; }
    if (auftrag.x.length * auftrag.b.length > 100) { hinweisFenster("Zu viele auf einmal", "Höchstens 100 Weitergaben je Code (Kontakte × Empfänger). Bitte am OFFK3Y-Gerät aufteilen.", "info"); return; }
    benutzt[kenn] = Date.now(); schreib("weitergabe_benutzt", benutzt);
  }
  const nutzbar = (k) => !!k && !!k.pub && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse));
  const teile = (adr, d, n) => adr.map((a, i) => ({ a, d: /^[0-9a-f]{8}$/.test(String((d || [])[i])) ? d[i] : "", n: String((n || [])[i] || "").trim().slice(0, 48) }));
  const xe = teile(auftrag.x, auftrag.xd, auftrag.xn), be = teile(auftrag.b, auftrag.bd, auftrag.bn);
  const alle = xe.concat(be);
  for (const e of alle) e.k = kontakte.find((k) => k.adresse === e.a && nutzbar(k)) || kontakte.find((k) => (k.alt || []).includes(e.a) && nutzbar(k)) || null;
  const offen = [...new Set(alle.filter((e) => !e.k && e.d).map((e) => e.d))];
  if (offen.length) {
    const m = await geraeteZuordnen(offen);
    if (m) for (const e of alle) if (!e.k && e.d && m.get(e.d) && typeof m.get(e.d) === "object" && nutzbar(m.get(e.d))) e.k = m.get(e.d);
  }
  for (const e of alle) if (e.k && wartetAufAnnahme(e.k)) { e.wartet = e.k.name; e.k = null; }
  const nur = (l) => l.map((e) => e.k).filter((k, i, a) => k && a.indexOf(k) === i);
  const X = nur(xe), B = nur(be);
  const fehlen = [...new Set(alle.filter((e) => !e.k && !e.wartet).map((e) => "„" + (e.n || "Ohne Namen") + "“"))];
  const warten = [...new Set(alle.filter((e) => e.wartet).map((e) => "„" + e.wartet + "“"))];
  const grund = (fehlen.length ? "Nicht in deinem OFFK3Y-Kurier verbunden: " + fehlen.join(", ") + ". " : "") +
    (warten.length ? "Hat deine Kontakt-Anfrage im Kurier noch nicht angenommen: " + warten.join(", ") + ". " : "");
  if (!X.length || !B.length) {
    hinweisFenster("Weitergeben nicht möglich", grund + "Erst im Kurier verbinden (beide müssen angenommen haben), dann nochmal am Gerät weitergeben.", "fehler"); return;
  }
  zeigeBereich("chats");
  for (const b of B) for (const x of X) if (x.adresse !== b.adresse) await vorstellen(x, b);
  if (fehlen.length || warten.length) melde("Übersprungen (im Kurier nicht verbunden): " + fehlen.concat(warten).join(", "), "fehler");
}
async function offcodeEcht(o, adr) {
  try {
    if (!(meinOffline() || tagGebunden) || !meineAdresse) return null;
    const b = vonB64u(String(o).split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1];
    const roh = new Uint8Array(4 + 130); roh.set(new TextEncoder().encode("QRKG")); roh.set(b.slice(2 + n, 2 + n + 130), 4);
    const d = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 4));
    const a = await empfAbfragen("dp", topfVon([d]), [d]);
    if (!a || !a.ok || !Array.isArray(a.geraete)) return null;
    const treffer = a.geraete.filter((z) => Array.isArray(z) && z[0] === d);
    return treffer.length === 1 && String(treffer[0][1] || "").toLowerCase() === await empfHash(adr);
  } catch (x) { return null; }
}
window.offcodeEcht = offcodeEcht;
async function vorstellenEmpfangen(auf) {
  const x = auf.inhalt || {}, k = auf.k;
  if (typeof x.id !== "string" || !/^[0-9a-f]{16}$/.test(x.id)) return;
  if (x.t === "einladung" || x.t === "vorab" || x.t === "kennt" || x.t === "gruppe_neu") { gruppeEinlEmpfangen(auf, x); return; }
  if (x.t === "entfernt") { gruppeEntferntEmpfangen(auf, x); return; }
  if (x.t === "frage") {
    const an = lies("anfragen", {});
    if (an[x.id]) return;
    const mit = String(x.mit || "jemandem").trim().slice(0, 48) || "jemandem";
    const w = x.w === "g" || x.w === "b" ? x.w : "";
    const zid = vorstellZeile(k.adresse, w === "g" ? k.name + " möchte deinen Kontakt an „" + mit + "“ weitergeben – hier antippen"
      : w === "b" ? k.name + " möchte dir den Kontakt „" + mit + "“ geben – hier antippen"
      : k.name + " möchte dich mit „" + mit + "“ verbinden – hier antippen", true);
    const e = nachrichten.find((n) => n.id === zid); if (e) { e.anfrage = x.id; speichern(); }
    an[x.id] = { von: k.adresse, mit, ja: null, zid, t: Date.now(), w };
    { const st = standGut(x.s); if (st) an[x.id].s = st; }
    schreib("anfragen", an);
    if (offenerChat === k.adresse) blasenZeigen(true);
    if (!document.hidden && !sichtbar("#frage-schleier")) setTimeout(() => anfrageZeigen(x.id), 400);
    return;
  }
  if (x.t === "antwort") {
    if (gruppeAntwortEmpfangen(auf, x)) return;
    const v = lies("vorstellungen", {}), s = v[x.id];
    if (!s || (k.adresse !== s.a && k.adresse !== s.b)) return;
    s.an[k.adresse] = !!x.ja;
    if (x.ja && offcodeGut(x.o)) { s.o = s.o || {}; s.o[k.adresse] = x.o; }
    const istA = k.adresse === s.a, anderAdr = istA ? s.b : s.a;
    const ander = kontakte.find((c) => c.adresse === anderAdr);
    const zEig = istA ? s.za : s.zb, zAnd = istA ? s.zb : s.za;
    if (!x.ja) {
      vorstellZeile(k.adresse, k.name + " hat abgelehnt – keine Verbindung", true, zEig);
      if (ander) { vorstellZeile(anderAdr, "Verbindung abgesagt (" + k.name + " wollte nicht)", false, zAnd); vorstellSenden(ander, { t: "abgesagt", id: x.id }); }
      delete v[x.id]; schreib("vorstellungen", v);
      melde(k.name + " hat abgelehnt", "fehler");
      return;
    }
    if (s.folge && istA) {
      const A = kontakte.find((c) => c.adresse === s.a);
      const ok = ander && A ? await vorstellSenden(ander, { t: "frage", id: x.id, mit: A.name, w: "b", s: standVonKontakt(A) }) : false;
      if (!ok) {
        vorstellZeile(k.adresse, "Weitergeben an " + (ander ? ander.name : "den anderen") + " nicht angekommen", true, zEig);
        vorstellSenden(k, { t: "abgesagt", id: x.id });
        delete v[x.id]; schreib("vorstellungen", v);
        melde("Nicht angekommen – bitte nochmal", "fehler");
        return;
      }
      s.folge = false;
      vorstellZeile(k.adresse, k.name + " erlaubt, dass du den Kontakt an " + ander.name + " weitergibst – jetzt wird " + ander.name + " gefragt", false, zEig);
      vorstellZeile(anderAdr, "Frage an " + ander.name + ": Kontakt von " + k.name + " aufnehmen? – wartet auf " + ander.name, false, zAnd);
      schreib("vorstellungen", v);
      return;
    }
    if (s.an[s.a] === true && s.an[s.b] === true) {
      const A = kontakte.find((c) => c.adresse === s.a), B = kontakte.find((c) => c.adresse === s.b);
      if (!A || !B || !A.pub || !B.pub) { delete v[x.id]; schreib("vorstellungen", v); return; }
      const oc = s.o || {};
      const ok1 = await vorstellSenden(A, { t: "verbinden", id: x.id, c: Object.assign({ a: B.adresse, n: B.name, p: B.pub }, oc[B.adresse] && A.offline ? { o: oc[B.adresse] } : {}) });
      const ok2 = await vorstellSenden(B, { t: "verbinden", id: x.id, c: Object.assign({ a: A.adresse, n: A.name, p: A.pub }, oc[A.adresse] && B.offline ? { o: oc[A.adresse] } : {}) });
      vorstellZeile(A.adresse, ok1 ? A.name + " und " + B.name + " sind jetzt verbunden ✓" : "Verbinden mit " + B.name + " nicht angekommen", true, s.za);
      vorstellZeile(B.adresse, ok2 ? B.name + " und " + A.name + " sind jetzt verbunden ✓" : "Verbinden mit " + A.name + " nicht angekommen", true, s.zb);
      delete v[x.id]; schreib("vorstellungen", v);
      if (ok1 && ok2) melde(A.name + " und " + B.name + " sind jetzt verbunden ✓", "ok");
      return;
    }
    vorstellZeile(k.adresse, k.name + " ist einverstanden, mit " + (ander ? ander.name : "dem anderen") + " verbunden zu werden – wartet noch auf " + (ander ? ander.name : "den anderen"), false, zEig);
    schreib("vorstellungen", v);
    return;
  }
  if (x.t === "abgesagt") {
    const an = lies("anfragen", {}), r = an[x.id];
    if (!r || r.von !== k.adresse) return;
    vorstellZeile(k.adresse, r.w === "gv" ? "„" + r.mit + "“ und du seht euch in der Gruppe nicht" : "Keine Verbindung mit „" + r.mit + "“ – abgesagt", false, r.zid);
    delete an[x.id]; schreib("anfragen", an);
    if (sichtbar("#frage-schleier") && anfrageFest) frageZu(false);
    return;
  }
  if (x.t === "verbinden") {
    const an = lies("anfragen", {}), r = an[x.id];
    if (!r || r.von !== k.adresse || r.ja !== true || !codeTeilGut(x.c) || x.c.a === meineAdresse) return;
    if (r.w === "gv" && x.c.a !== r.a) return;
    const name = String(x.c.n || r.mit || "Ohne Namen").trim().slice(0, 48) || "Ohne Namen";
    const da = kontakte.find((c) => c.adresse === x.c.a);
    let offOk = offcodeGut(x.c.o) && istOfflineKurier();
    let unecht = false;
    if (offOk && await offcodeEcht(x.c.o, x.c.a) === false) { offOk = false; unecht = true; }
    if (offcodeGut(x.c.o) && !offOk && !unecht) offcodeStill(x.c.a, x.c.o, Date.now(), true);
    if (!da) {
      kontakte.push(Object.assign({ adresse: x.c.a, name: freierName(name, x.c.a), pub: x.c.p, ueber: k.name }, offOk ? { offline: true } : {}));
      kontakte.sort(nachNamen); schreib("kontakte", kontakte);
      warteNochmal = true;
    } else if (da.getrennt && da.pub === x.c.p) { delete da.getrennt; schreib("kontakte", kontakte); }
    klopferWeg(x.c.a);
    if (offOk) {
      merken({ wer: x.c.a, r: "ein", art: "offcode", code: x.c.o, t: Date.now(), neu: true, ohneZurueck: true });
      geraetCodeUebernehmen(x.c.o, x.c.a).catch(() => {});
      const kk = kontakte.find((c) => c.adresse === x.c.a); if (kk && !kk.offline) { kk.offline = true; schreib("kontakte", kontakte); }
      speichern();
    }
    vorstellZeile(k.adresse, "Du bist jetzt mit „" + (da ? da.name : name) + "“ verbunden ✓", true, r.zid);
    if (unecht) vorstellZeile(x.c.a, "⚠ Der Geräte-Kontakt von „" + (da ? da.name : name) + "“ ließ sich nicht bestätigen – er wurde NICHT übernommen", true);
    delete an[x.id]; schreib("anfragen", an);
    if (bereich === "kon") kontakteZeigen();
    melde("„" + (da ? da.name : name) + "“ ist jetzt in deinen Kontakten – weitergegeben von " + k.name, "ok");
  }
}



async function gruppeEinladen(gadr, k, still) {
  const g = gruppeVon(gadr);
  if (!g || !k || !k.pub || k.getrennt) return;
  if (g.m.includes(k.adresse)) { melde("„" + k.name + "“ ist schon in der Gruppe", "fehler"); return; }
  const id = neueMid();
  const schl = (a) => { const c = kontakte.find((x) => x.adresse === a && x.pub); return c ? c.pub : (g.pk && g.pk[a]) || ""; };
  const mit = [{ a: meineAdresse, n: meinName || "", p: meinOeffentlich || "" }].concat(g.m.map((a) => ({ a, n: (g.namen && g.namen[a]) || nameVon(a), p: schl(a) })));
  if (!await vorstellSenden(k, { t: "einladung", id, g: { i: g.id, n: g.name, gr: g.gr || "" }, mit })) { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
  const e = lies("gruppe_einl", {});
  e[id] = { gid: g.id, a: k.adresse, t: Date.now(), z: vorstellZeile(gadr, "Du hast „" + k.name + "“ in die Gruppe eingeladen – wartet auf Antwort", false) };
  schreib("gruppe_einl", e);
  if (!still) melde("Einladung an „" + k.name + "“ gesendet", "ok");
  return true;
}
async function gruppeVermitteln(g, neu) {
  for (const a of g.m.slice()) {
    if (a === neu.adresse) continue;
    const m = kontakte.find((c) => c.adresse === a && c.pub);
    if (!m || m.getrennt || (typeof istGesperrt === "function" && istGesperrt(a))) continue;
    await vorstellSenden(m, { t: "gruppe_neu", id: neueMid(), g: { i: g.id, n: g.name }, wer: { a: neu.adresse, n: neu.name, p: neu.pub || "" } });
  }
}
function gruppeEinlEmpfangen(auf, x) {
  const k = auf.k;
  if (x.t === "einladung") {
    if (!x.g || typeof x.g.i !== "string" || !/^[0-9a-f]{16}$/.test(x.g.i) || !Array.isArray(x.mit)) return;
    const an = lies("anfragen", {}); if (an[x.id]) return;
    if (gruppen.some((g) => g.id === x.g.i)) return;
    const gn = String(x.g.n || "Gruppe").slice(0, 48);
    const mit = x.mit.filter((m) => m && typeof m.a === "string" && /^[0-9a-f]{32}$/.test(m.a) && m.a !== meineAdresse).slice(0, 50)
      .map((m) => ({ a: m.a, n: String(m.n || "").slice(0, 48), p: typeof m.p === "string" && /^04[0-9a-f]{128}$/.test(m.p) ? m.p : "" }));
    const zid = vorstellZeile(k.adresse, k.name + " lädt dich in die Gruppe „" + gn + "“ ein – hier antippen", true);
    const e = nachrichten.find((n) => n.id === zid); if (e) { e.anfrage = x.id; speichern(); }
    an[x.id] = { von: k.adresse, mit: gn, ja: null, zid, t: Date.now(), w: "einl", gid: x.g.i, gn, mitglieder: mit,
      gr: typeof x.g.gr === "string" && /^[0-9a-f]{32}$/.test(x.g.gr) ? x.g.gr : "" };
    schreib("anfragen", an);
    if (offenerChat === k.adresse) blasenZeigen(true);
    if (!document.hidden && !sichtbar("#frage-schleier")) setTimeout(() => anfrageZeigen(x.id), 400);
    return;
  }
  if (x.t === "vorab") {
    const g = gruppen.find((y) => y.id === x.gid); if (!g || typeof x.mit !== "string") return;
    if (!(g.m.includes(k.adresse) || g.gr === k.adresse) || Date.now() - (g.t || 0) > 2 * 86400000) return;
    if (typeof x.a !== "string" || !/^[0-9a-f]{32}$/.test(x.a)) return;
    const an = lies("anfragen", {}); if (an[x.id]) return;
    if (typeof x.a === "string" && kontakte.some((c) => c.adresse === x.a && c.pub)) return;
    const mit = x.mit.slice(0, 48);
    an[x.id] = { von: k.adresse, mit, a: x.a, ja: true, t: Date.now(), w: "gv", zid: vorstellZeile("g:" + g.id, "„" + mit + "“ wird gefragt, ob ihr euch als Kontakte bekommt", false) };
    schreib("anfragen", an);
    return;
  }
  if (x.t === "kennt") {
    const v = lies("gruppe_verm", {}), s = v[x.id];
    if (s && s.b === k.adresse) {
      delete v[x.id]; schreib("gruppe_verm", v);
      const neu = kontakte.find((c) => c.adresse === s.a && c.pub);
      if (neu) vorstellSenden(neu, { t: "kennt", id: x.id });
      return;
    }
    const an = lies("anfragen", {}), r = an[x.id];
    if (!r || r.von !== k.adresse) return;
    vorstellZeile(k.adresse, "Mit „" + r.mit + "“ bist du schon verbunden ✓", false, r.zid);
    delete an[x.id]; schreib("anfragen", an);
    return;
  }
  if (x.t === "gruppe_neu") {
    const g = gruppen.find((y) => y.id === (x.g && x.g.i));
    if (!g || !x.wer || typeof x.wer.a !== "string" || !/^[0-9a-f]{32}$/.test(x.wer.a) || x.wer.a === meineAdresse) return;
    if (!g.m.includes(k.adresse) && g.gr !== k.adresse) return;
    if (g.entfernt && g.entfernt.includes(x.wer.a) && g.gr !== k.adresse) return;
    if (!g.m.includes(x.wer.a) && g.m.length >= GRUPPE_MAX) return;
    const neuName = String(x.wer.n || "Neues Mitglied").slice(0, 48);
    if (!g.m.includes(x.wer.a)) g.m.push(x.wer.a);
    if (g.entfernt) g.entfernt = g.entfernt.filter((a) => a !== x.wer.a);
    if (g.weg) g.weg = g.weg.filter((a) => a !== x.wer.a);
    g.namen = g.namen || {}; g.namen[x.wer.a] = neuName;
    if (typeof x.wer.p === "string" && /^04[0-9a-f]{128}$/.test(x.wer.p)) gruppeSchluesselLernen(g, { [x.wer.a]: x.wer.p });
    schreib("gruppen", gruppen);
    vorstellZeile("g:" + g.id, "„" + nameVon(x.wer.a, "g:" + g.id) + "“ ist der Gruppe beigetreten (eingeladen von " + k.name + ")", true);
  }
}
const GRUPPE_VERLAUF_MAX = 200;
async function gruppeVerlaufSenden(g, k) {
  const gadr = "g:" + g.id;
  const l = nachrichten.filter((n) => n.wer === gadr && n.art === "text" && n.mid && n.text && !n.f).sort((a, b) => a.t - b.t).slice(-GRUPPE_VERLAUF_MAX)
    .map((n) => ({ v: n.r === "aus" ? meineAdresse : n.von, n: n.r === "aus" ? (meinName || "") : nameVon(n.von, gadr), t: n.t, x: n.text, i: n.mid, d: n.verdeckt ? 1 : 0 }))
    .filter((x) => typeof x.v === "string" && x.v);
  const schl = (a) => { const c = kontakte.find((x) => x.adresse === a && x.pub); return c ? c.pub : (g.pk && g.pk[a]) || ""; };
  const m = g.m.filter((a) => a !== k.adresse).map((a) => ({ a, n: (g.namen && g.namen[a]) || nameVon(a, gadr), p: schl(a) }));
  if (!l.length && !m.length) return;
  try {
    const paket = await paketBauen(k, "gv", { l, m }, g);
    if (paket && paket.length <= PAKET_GROSS_MAX) await ruf("/api/senden", { an: k.adresse, code: paket, still: true });
  } catch (x) {   }
}
function gruppeVerlaufEmpfangen(auf) {
  const g = auf.g && gruppen.find((x) => x.id === auf.g.id), l = auf.inhalt && Array.isArray(auf.inhalt.l) ? auf.inhalt.l : [];
  if (!g || !(g.m.includes(auf.k.adresse) || g.gr === auf.k.adresse)) return false;
  const gadr = "g:" + g.id, da = new Set(nachrichten.filter((n) => n.wer === gadr && n.mid).map((n) => n.mid));
  let neu = 0, mit = false;
  const ms = auf.inhalt && Array.isArray(auf.inhalt.m) ? auf.inhalt.m : [], p = {};
  for (const x of ms.slice(0, GRUPPE_MAX)) {
    if (!x || typeof x.a !== "string" || !/^[0-9a-f]{32}$/.test(x.a) || x.a === meineAdresse || (g.entfernt && g.entfernt.includes(x.a))) continue;
    if (g.weg && g.weg.includes(x.a)) { g.weg = g.weg.filter((a) => a !== x.a); mit = true; }
    if (!g.m.includes(x.a) && g.m.length < GRUPPE_MAX) { g.m.push(x.a); mit = true; }
    if (x.n && !(g.namen && g.namen[x.a])) { g.namen = g.namen || {}; g.namen[x.a] = String(x.n).slice(0, 48); mit = true; }
    if (typeof x.p === "string" && /^04[0-9a-f]{128}$/.test(x.p)) p[x.a] = x.p;
  }
  if (Object.keys(p).length) { gruppeSchluesselLernen(g, p); mit = true; }
  for (const x of l.slice(-GRUPPE_VERLAUF_MAX)) {
    if (!x || typeof x.x !== "string" || typeof x.i !== "string" || !/^[0-9a-f]{8,64}$/.test(x.i) || da.has(x.i)) continue;
    const von = typeof x.v === "string" && /^[0-9a-f]{32}$/.test(x.v) ? x.v : null; if (!von) continue;
    const t = Math.min(Number(x.t) || Date.now(), Date.now());
    if (von !== meineAdresse && x.n && !(g.namen && g.namen[von])) { g.namen = g.namen || {}; g.namen[von] = String(x.n).slice(0, 48); }
    merken(von === meineAdresse ? { wer: gadr, r: "aus", art: "text", text: x.x.slice(0, 4000), t, mid: x.i, verdeckt: x.d ? true : undefined }
      : { wer: gadr, von, r: "ein", art: "text", text: x.x.slice(0, 4000), t, neu: false, mid: x.i, verdeckt: x.d ? true : undefined });
    da.add(x.i); neu++;
  }
  if (!neu && !mit) return false;
  schreib("gruppen", gruppen); if (neu) speichern();
  chatListeZeigen(); if (offenerChat === gadr && !$("#t-chat").classList.contains("weg")) blasenZeigen(true);
  return true;
}
function gruppeAntwortEmpfangen(auf, x) {
  const k = auf.k;
  const e = lies("gruppe_einl", {}), ei = e[x.id];
  if (ei && ei.a === k.adresse) {
    delete e[x.id]; schreib("gruppe_einl", e);
    const g = gruppen.find((y) => y.id === ei.gid);
    if (!g) return true;
    if (!x.ja) { vorstellZeile("g:" + g.id, "„" + k.name + "“ möchte nicht in die Gruppe", false, ei.z); return true; }
    if (!g.m.includes(k.adresse)) g.m.push(k.adresse);
    if (g.entfernt) g.entfernt = g.entfernt.filter((a) => a !== k.adresse);
    if (g.weg) g.weg = g.weg.filter((a) => a !== k.adresse);
    schreib("gruppen", gruppen);
    vorstellZeile("g:" + g.id, "„" + k.name + "“ ist der Gruppe beigetreten", true, ei.z);
    gruppeVermitteln(g, k);
    gruppeVerlaufSenden(g, k);
    return true;
  }
  const v = lies("gruppe_verm", {}), s = v[x.id];
  if (s && s.b === k.adresse) {
    delete v[x.id]; schreib("gruppe_verm", v);
    const neu = kontakte.find((c) => c.adresse === s.a && c.pub);
    if (!neu) return true;
    if (!x.ja) {
      vorstellSenden(neu, { t: "abgesagt", id: x.id });
      vorstellZeile("g:" + s.gid, "„" + k.name + "“ und „" + neu.name + "“ sehen sich in der Gruppe nicht", false);
      return true;
    }
    (async () => {
      const ok1 = await vorstellSenden(neu, { t: "verbinden", id: x.id, c: { a: k.adresse, n: k.name, p: k.pub } });
      const ok2 = await vorstellSenden(k, { t: "verbinden", id: x.id, c: { a: neu.adresse, n: neu.name, p: neu.pub } });
      vorstellZeile("g:" + s.gid, ok1 && ok2 ? "„" + k.name + "“ und „" + neu.name + "“ sind jetzt verbunden ✓" : "Verbinden von „" + k.name + "“ und „" + neu.name + "“ nicht angekommen", false);
    })();
    return true;
  }
  return false;
}
async function gruppeAnfrageZeigen(id, k) {
  if (anfrageFest) return;
  const r = lies("anfragen", {})[id]; if (!r || r.ja !== null) return;
  anfrageFest = true; festNein = false;
  const namen = (r.mitglieder || []).map((m) => m.n).filter(Boolean);
  const p = r.w === "einl"
    ? bestaetigen("Gruppe beitreten?", k.name + " lädt dich in die Gruppe „" + r.gn + "“ ein" + (namen.length ? " (dabei: " + namen.slice(0, 6).join(", ") + (namen.length > 6 ? " und " + (namen.length - 6) + " weitere" : "") + ")" : "") +
        ". Wer dich noch nicht kennt, sieht dich in der Gruppe als „Unbekannt“ – verbinden kann sich jeder selbst, wenn er möchte.", "Beitreten", personSymbol())
    : bestaetigen("Neues Gruppenmitglied", k.name + " möchte „" + r.mit + "“ in die Gruppe „" + r.gn + "“ holen. Einverstanden, dass ihr euch als Kontakte bekommt? Sonst seht ihr euch in der Gruppe gegenseitig nicht.", "Einverstanden", personSymbol());
  $("#frage-nein").textContent = "Ablehnen";
  const ok = await p;
  $("#frage-nein").textContent = "Abbrechen"; anfrageFest = false;
  if (!ok && !festNein) return;
  const jetzt = lies("anfragen", {}); if (!jetzt[id] || jetzt[id].ja !== null) return;
  jetzt[id].ja = ok; schreib("anfragen", jetzt);
  if (!await vorstellSenden(k, { t: "antwort", id, ja: ok })) { jetzt[id].ja = null; schreib("anfragen", jetzt); melde("Antwort nicht angekommen – Zeile im Chat nochmal antippen", "fehler"); return; }
  if (r.w === "einl") {
    if (ok) {
      const raus = lies("gruppen_raus", {}); if (raus[r.gid]) { delete raus[r.gid]; schreib("gruppen_raus", raus); }
      const gadr = gruppeMerken({ id: r.gid, name: r.gn, m: (r.mitglieder || []).map((m) => m.a), gr: r.gr || "" });
      const g = gruppen.find((y) => y.id === r.gid);
      if (g) {
        g.namen = g.namen || {}; for (const m of r.mitglieder || []) if (m.n) g.namen[m.a] = m.n;
        const p = {}; for (const m of r.mitglieder || []) if (m.p) p[m.a] = m.p;
        gruppeSchluesselLernen(g, p);
        schreib("gruppen", gruppen);
      }
      vorstellZeile(k.adresse, "Du bist der Gruppe „" + r.gn + "“ beigetreten", false, r.zid);
      if (gadr) vorstellZeile(gadr, "Du bist der Gruppe beigetreten (eingeladen von " + k.name + ")", true);
      chatListeZeigen();
    } else vorstellZeile(k.adresse, "Du hast die Einladung in die Gruppe „" + r.gn + "“ abgelehnt", false, r.zid);
    const n = lies("anfragen", {}); delete n[id]; schreib("anfragen", n);
    return;
  }
  vorstellZeile(k.adresse, ok ? "Du hast zugestimmt: „" + r.mit + "“ kommt in die Gruppe – gleich seid ihr verbunden" : "Du hast abgelehnt: du und „" + r.mit + "“ seht euch in der Gruppe nicht", false, r.zid);
  if (!ok) { const n = lies("anfragen", {}); delete n[id]; schreib("anfragen", n); }
}
window.gruppeEinladen = gruppeEinladen;
async function gruppeEntfernen(gadr, wer) {
  const g = gruppeVon(gadr);
  if (!g || g.gr !== meineAdresse || !g.m.includes(wer)) return;
  const name = (kontakte.find((c) => c.adresse === wer) || {}).name || (g.namen && g.namen[wer]) || "Mitglied";
  if (!await bestaetigen("„" + name + "“ entfernen?", "„" + name + "“ ist danach nicht mehr in „" + g.name + "“ und bekommt nichts mehr aus der Gruppe.", "Entfernen", rotSymbol(austretenSymbol()))) return;
  for (const a of g.m) {
    const m = kontakte.find((c) => c.adresse === a && c.pub);
    if (m) await vorstellSenden(m, { t: "entfernt", id: neueMid(), gid: g.id, wer });
  }
  g.m = g.m.filter((a) => a !== wer); g.entfernt = (g.entfernt || []).concat([wer]).slice(-100);
  schreib("gruppen", gruppen);
  vorstellZeile(gadr, "„" + name + "“ wurde aus der Gruppe entfernt", false);
  melde("„" + name + "“ entfernt ✓", "ok");
}
function gruppeEntferntEmpfangen(auf, x) {
  const g = gruppen.find((y) => y.id === x.gid);
  if (!g || !g.gr || auf.k.adresse !== g.gr || typeof x.wer !== "string") return;
  if (x.wer === meineAdresse) {
    { const r = lies("gruppen_raus", {}); r[g.id] = Date.now(); schreib("gruppen_raus", r); }
    gruppen = gruppen.filter((y) => y.id !== g.id); schreib("gruppen", gruppen);
    nachrichten = nachrichten.filter((e) => e.wer !== "g:" + g.id); speichern();
    if (offenerChat === "g:" + g.id) { offenerChat = null; zeigeBereich("chats"); }
    chatListeZeigen();
    hinweisFenster("Aus der Gruppe entfernt", "Der Gründer hat dich aus „" + g.name + "“ entfernt. Die Gruppe ist von diesem Handy verschwunden.", "info");
    return;
  }
  const name = (kontakte.find((c) => c.adresse === x.wer) || {}).name || (g.namen && g.namen[x.wer]) || "Ein Mitglied";
  g.m = g.m.filter((a) => a !== x.wer); g.entfernt = (g.entfernt || []).concat([x.wer]).slice(-100);
  schreib("gruppen", gruppen);
  vorstellZeile("g:" + g.id, "„" + name + "“ wurde vom Gründer entfernt", true);
}
window.gruppeEntfernen = gruppeEntfernen;

const KLOPF_PAUSE = 6 * 60 * 60 * 1000;
const CODEFRAGE_PAUSE = 10 * 60000;
function istKlopf(code) {
  return typeof code === "string" && code.startsWith(PRAEFIX_PAKET) && code.endsWith(".a") && code.slice(PRAEFIX_PAKET.length).split(".").length === 4;
}
async function klopfBauen(k) {
  const eph = await crypto.subtle.generateKey(KURVE, true, ["deriveBits"]);
  const a = await crypto.subtle.deriveBits({ name: "ECDH", public: await pubEinlesen(k.pub) }, eph.privateKey, 256);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const daten = { v: meineAdresse, p: meinOeffentlich, m: String(meinName || "").slice(0, 48), z: Date.now() };
  if (lies("au_mein_b", "")) daten.au = lies("au_mein_b", "");
  if (k.einl) daten.e = k.einl;
  if (k.adresse) {
    if (!k.kv) { k.kv = hex(crypto.getRandomValues(new Uint8Array(8))); schreib("kontakte", kontakte); }
    daten.kv = k.kv;
    const gs = await gsNachweise(k); if (gs.length) daten.gs = gs;
    if (k.gk) daten.gk = await gsProbe(k.gk, meineAdresse, meinOeffentlich, k.adresse, k.pub);
  }
  const klar = new TextEncoder().encode(JSON.stringify(daten)), voll = new Uint8Array(Math.ceil(klar.length / 1024) * 1024).fill(32); voll.set(klar);
  const zu = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await schluesselAusRoh(a, new Uint8Array(32)), voll);
  return PRAEFIX_PAKET + hex(await crypto.subtle.exportKey("raw", eph.publicKey)) + "." + hex(iv) + "." + b64(zu) + ".a";
}
async function klopfOeffnen(code) {
  const t = code.slice(PRAEFIX_PAKET.length).split(".");
  if (t.length !== 4 || t[3] !== "a" || !/^04[0-9a-f]{128}$/.test(t[0]) || !/^[0-9a-f]{24}$/.test(t[1])) return null;
  try {
    const a = await window.kammer.rechnen(meinPaar.privateKey, await pubEinlesen(t[0]));
    const offen = await crypto.subtle.decrypt({ name: "AES-GCM", iv: vonHex(t[1]) }, await schluesselAusRoh(a, new Uint8Array(32)), vonB64(t[2]));
    const d = JSON.parse(new TextDecoder().decode(offen));
    if (typeof d.v !== "string" || !/^[0-9a-f]{32}$/.test(d.v) || typeof d.p !== "string" || !/^04[0-9a-f]{128}$/.test(d.p) || d.v === meineAdresse) return null;
    return { adr: d.v, pub: d.p, name: String(d.m || "").trim().slice(0, 48), e: typeof d.e === "string" && /^[0-9a-f]{16}$/.test(d.e) ? d.e : "",
      au: typeof d.au === "string" ? d.au.slice(0, 400) : "", gs: Array.isArray(d.gs) ? d.gs : [], gk: typeof d.gk === "string" ? d.gk : "", kv: typeof d.kv === "string" && /^[0-9a-f]{16}$/.test(d.kv) ? d.kv : "" };
  } catch (x) { return null; }
}
async function klopfNachweis(d) {
  for (const x of d.gs.slice(0, 4)) {
    if (!Array.isArray(x) || !/^[0-9a-f]{16}$/.test(x[0] || "") || !/^[0-9a-f]{32}$/.test(x[1] || "")) continue;
    const o = lies("gs_offen", {})[x[0]];
    if (!o || (o.u && o.u !== d.adr) || Date.now() - o.t >= GS_OFFEN) continue;
    if (await gsProbe(o.s, d.adr, d.pub, meineAdresse, meinOeffentlich) !== x[1]) continue;
    const oo = lies("gs_offen", {}); if (!oo[x[0]] || (oo[x[0]].u && oo[x[0]].u !== d.adr)) continue;
    oo[x[0]].u = d.adr; schreib("gs_offen", oo); return true;
  }
  if (/^[0-9a-f]{32}$/.test(d.gk)) { const g = gkAusCode(meinOffline()); if (g && await gsProbe(g, d.adr, d.pub, meineAdresse, meinOeffentlich) === d.gk) return true; }
  return gruppen.some((g) => Array.isArray(g.m) && g.m.includes(d.adr) && !(g.pk && g.pk[d.adr] && g.pk[d.adr] !== d.pub));
}
function gkAusCode(c) {
  try { const b = vonB64u(String(c || "").split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1]; return b[0] === 2 && b.length === 2 + n + 211 ? b64(b.slice(2 + n)) : ""; } catch (x) { return ""; }
}
async function klopfEmpfangen(code) {
  const d = await klopfOeffnen(code);
  if (!d || kontakte.some((c) => c.adresse === d.adr)) return;
  if (istGesperrt(d.adr)) return;
  {
    const r = d.au ? await auPruefen(d.au, d.adr, d.pub) : "";
    if (r === "falsch") return;
    if (r === "ok") { const st = lies("au_status", {}); st[d.adr] = { pub: d.pub, t: Date.now() }; schreib("au_status", st); auJeMerken(d.adr, d.pub, auLesen(d.au).tag); }
    else if (!auOhneErlaubt(d.adr, d.e)) return;
  }
  const bekannt = lies("klopfer", {})[d.adr];
  if (!(bekannt && bekannt.p === d.pub) && !(await klopfNachweis(d))) {
    if (!d.e || !einladungPruefen(d.e, d.adr)) { einladungAbgelaufen(d); return; }
  }
  const kl = lies("klopfer", {}), alt = kl[d.adr];
  if (alt && alt.s) return;
  kl[d.adr] = { p: d.pub, m: d.name || (alt && alt.m) || "", t: Date.now() };
  if (d.e) kl[d.adr].ein = 1;
  if (!d.au || !(lies("au_status", {})[d.adr])) kl[d.adr].oa = 1;
  const ks = Object.keys(kl);
  if (ks.length > 60) { ks.sort((x, y) => (kl[x].t || 0) - (kl[y].t || 0)); for (const x of ks.slice(0, ks.length - 60)) delete kl[x]; }
  schreib("klopfer", kl);
  if (!alt || alt.p !== d.pub) warteNochmal = true;
}
function klopferKandidaten() {
  const kl = lies("klopfer", {});
  return Object.keys(kl).filter((a) => kl[a] && kl[a].p && !kontakte.some((c) => c.adresse === a))
    .map((a) => ({ adresse: a, pub: kl[a].p, name: kl[a].m || "Unbekannt", klopfer: true }));
}
function klopfOffen(x) { return !x.s || (x.s !== "nein" && Date.now() - (x.at || 0) >= CODEFRAGE_PAUSE); }
function klopferWeg(adr) { const kl = lies("klopfer", {}); if (kl[adr]) { delete kl[adr]; schreib("klopfer", kl); } }
function klopferName(x) { return (x && x.m) || "Unbekannt"; }
function warteVerwerfen(adr) { schreib("warte_post", lies("warte_post", []).filter((w) => w && w.von !== adr)); warteNochmal = true; }
let getrenntZeit = 0;
function getrenntGrund(k) {
  return k.getrennt === "ich" ? "Du hast „" + k.name + "“ abgelehnt" : k.getrennt === "weg" ? "„" + k.name + "“ hat die Verbindung beendet" : "„" + k.name + "“ hat abgelehnt";
}
function getrenntMelden(k) {
  if (Date.now() - getrenntZeit < 20000) { melde("Nicht verbunden mit „" + k.name + "“ – Senden gesperrt", "fehler"); return; }
  getrenntZeit = Date.now();
  hinweisFenster("Nicht verbunden", getrenntGrund(k) +
    " – ihr seid nicht verbunden. Nachrichten an „" + k.name + "“ gehen nicht. Wieder verbinden: eure Kontakt-Codes persönlich scannen.", "info");
}
ruf = ((alt) => async function (weg, daten, melden) {
  const k = weg === "/api/senden" && daten && typeof daten.an === "string" && typeof daten.code === "string" ? kontakte.find((c) => c.adresse === daten.an) : null;
  if (k && k.getrennt) { getrenntMelden(k); return { ok: false, fehler: "Nicht verbunden" }; }
  if (k && !sperrAntwortLaeuft && istGesperrt(k.adresse)) { melde("„" + k.name + "“ ist blockiert – erst die Blockierung aufheben", "fehler"); return { ok: false, fehler: "Blockiert" }; }
  if (k && k.einseitig && k.pub && daten.code.startsWith(PRAEFIX_PAKET) && !istKlopf(daten.code) && Date.now() - (k.klopfT || 0) > KLOPF_PAUSE) {
    k.klopfT = Date.now(); schreib("kontakte", kontakte);
    if (!lies("au_mein_b", "") && !k.auHinweis) {
      k.auHinweis = 1; schreib("kontakte", kontakte);
      hinweisFenster("Ausweis noch unterwegs", "Dein OFFK3Y-Ausweis ist noch nicht da. Bis dahin kann „" + k.name + "“ deine Anfrage nicht annehmen. Lass dich solange über deinen Kontakt-Code hinzufügen – persönlich scannen oder deine Einladung schicken.", "info");
    }
    try { const r = await alt("/api/senden", { an: k.adresse, code: await klopfBauen(k) }); if (!r || !r.ok) throw new Error("nein"); }
    catch (x) { k.klopfT = 0; schreib("kontakte", kontakte); }
  }
  return alt.apply(this, arguments);
})(ruf);
let festNein = false;
const festNeinAlt = $("#frage-nein").onclick;
$("#frage-nein").onclick = () => { festNein = true; festNeinAlt(); };
function festFenster(titel, text, jaText, neinText, stand) {
  const p = fensterKette.then(async () => {
    while (!startFertig || frageAntwort) await new Promise((r) => setTimeout(r, 400));
    anfrageFest = true; festNein = false;
    const q = bestaetigen(titel, text, jaText, personSymbol(), undefined, typeof stand === "function" ? stand() : stand);
    $("#frage-nein").textContent = neinText;
    let a = false;
    try { a = await q; } finally { anfrageFest = false; $("#frage-nein").textContent = "Abbrechen"; }
    return a ? "ja" : festNein ? "nein" : "";
  });
  fensterKette = p.catch(() => {});
  return p;
}
const ANM_RUNDE = 2;
let anmFrageLaeuft = false;
function neuAnmeldungPruefen() {
  if (anmFrageLaeuft || (+lies("anm_runde", 0) || 0) >= ANM_RUNDE || !meineAdresse || !geheim) return;
  if (meinName && lies("support_wort", "")) { schreib("anm_runde", ANM_RUNDE); return; }
  anmFrageLaeuft = true;
  fensterKette = fensterKette.then(async () => {
    while (!startFertig || frageAntwort) await new Promise((r) => setTimeout(r, 400));
    const f = $("#frage-feld");
    for (;;) {
      anfrageFest = true;
      const nurWort = !!meinName;
      const p = nurWort ? bestaetigen("Support-Wort festlegen", "Aus Sicherheitsgründen nötig: Geht dein Handy verloren oder wird es geklaut, nennst du uns dieses Wort – so finden wir deinen Zugang und können ihn sperren. Merk es dir gut oder schreib es dir auf. Vergisst du dein Support-Wort, können wir deine Daten bei einem Diebstahl oder Verlust nicht schützen.", "Speichern", personSymbol())
        : bestaetigen("Bitte erneut anmelden", "Aufgrund von Sicherheitsänderungen im Code melde dich bitte einmal erneut mit deinem Namen an. Danach läuft alles wie bisher.", "Anmelden", personSymbol());
      $("#frage-nein").classList.add("weg");
      f.value = ""; f.placeholder = nurWort ? "Dein Support-Wort" : "Dein Name"; f.maxLength = nurWort ? 60 : 48; f.classList.remove("weg");
      let ok = false;
      try { ok = await p; } finally { anfrageFest = false; f.blur(); f.classList.add("weg"); f.maxLength = 48; $("#frage-nein").classList.remove("weg"); }
      const n = f.value.trim().replace(/\s+/g, " ").slice(0, nurWort ? 60 : 48);
      if (!ok || !n || (nurWort && n.length < 3)) { await new Promise((r) => setTimeout(r, 300)); continue; }
      if (nurWort) schreib("support_wort", n); else { meinName = n; schreib("name", n); }
      schreib("anm_runde", ANM_RUNDE); schreib("anm_gemeldet", "");
      try { menueFuellen(); } catch (x) {   }
      anmeldungMelden();
      melde(nurWort ? "Support-Wort gespeichert ✓" : "Angemeldet ✓", "ok");
      if (!nurWort) continue;
      return;
    }
  }).catch(() => {}).finally(() => { anmFrageLaeuft = false; });
}
const festOffen = new Set();
function klopfFensterPruefen() {
  const kl = lies("klopfer", {}), vo = lies("verbinden_offen", {});
  for (const w of lies("warte_post", [])) {
    const a = w && w.von;
    if (!a || festOffen.has("k" + a) || festOffen.has("v" + a) || vo[a]) continue;
    const x = kl[a];
    if (!x || !klopfOffen(x) || kontakte.some((c) => c.adresse === a)) continue;
    festOffen.add("k" + a);
    klopfFragen(a).catch(() => {}).finally(() => festOffen.delete("k" + a));
  }
  const cf = lies("code_fragen", {});
  for (const a of Object.keys(cf)) {
    if (!cf[a] || cf[a].a !== null || festOffen.has("c" + a)) continue;
    festOffen.add("c" + a);
    codeFrageZeigen(a).catch(() => {}).finally(() => festOffen.delete("c" + a));
  }
}
async function klopfFragen(adr) {
  const x0 = lies("klopfer", {})[adr];
  if (!x0 || !klopfOffen(x0)) return;
  const name = klopferName(x0);
  const a = await festFenster("Jemand möchte dir schreiben", (x0.oa ? "⚠ Noch ohne Ausweis – nur annehmen, wenn du die Person kennst. " : "") + (x0.ein ? "„" + name + "“ hat deine Einladung genutzt. " : "") + "„" + name + "“ hat dir geschrieben, ist aber noch nicht in deinen Kontakten. Mit „Code anfordern“ fragst du nach dem Kontakt – sagt „" + name + "“ ja, seid ihr verbunden und die Nachrichten erscheinen.", "Code anfordern", "Nein");
  const x = lies("klopfer", {})[adr];
  if (!a || !x || !klopfOffen(x) || kontakte.some((c) => c.adresse === adr)) return;
  const kand = { adresse: adr, pub: x.p, name };
  if (a === "ja") {
    let ok = false;
    try { const r = await ruf("/api/senden", { an: adr, code: await paketBauen(kand, "c", { t: "frage" }) }); ok = !!(r && r.ok); } catch (y) { ok = false; }
    if (!ok) { melde("Anfrage nicht angekommen – bitte nochmal", "fehler"); return; }
    const kl = lies("klopfer", {}); if (kl[adr]) { kl[adr].s = "angefragt"; kl[adr].at = Date.now(); schreib("klopfer", kl); }
    hinweisFenster("Anfrage gesendet ✓", "Sobald „" + name + "“ zustimmt, ist der Kontakt da und die Nachrichten erscheinen.", "ok");
    return;
  }
  if (await neinSenden(adr, kand)) return;
  const kl = lies("klopfer", {}); if (kl[adr]) { kl[adr].s = "nein"; kl[adr].at = Date.now(); schreib("klopfer", kl); }
  warteVerwerfen(adr);
  melde("Abgelehnt – keine Verbindung mit „" + name + "“", "ok");
}
async function codeFrageZeigen(adr) {
  const k0 = kontakte.find((c) => c.adresse === adr);
  if (!k0) { const cf = lies("code_fragen", {}); delete cf[adr]; schreib("code_fragen", cf); return; }
  const a = await festFenster("„" + k0.name + "“ möchte deinen Kontakt – senden?", "„" + k0.name + "“ hat deine Nachricht bekommen, hat dich aber noch nicht in den Kontakten. Sendest du deinen Kontakt, seid ihr verbunden.", "Ja, Kontakt senden", "Nein");
  const cf = lies("code_fragen", {}), e = cf[adr], k = kontakte.find((c) => c.adresse === adr);
  if (!a || !e || e.a !== null || !k) return;
  if (a === "ja") delete k.getrennt;
  const x = a === "ja" ? { t: "ja", n: String(meinName || "").slice(0, 48), c: { a: meineAdresse, p: meinOeffentlich } } : { t: "nein" };
  let ok = false;
  try { const r = await ruf("/api/senden", { an: adr, code: await paketBauen(k, "c", x) }); ok = !!(r && r.ok); } catch (y) { ok = false; }
  if (!ok && a === "ja") { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
  e.a = a; e.t = Date.now(); schreib("code_fragen", cf);
  delete k.einseitig;
  if (a === "ja") {
    schreib("kontakte", kontakte);
    vorstellZeile(adr, "Du hast „" + k.name + "“ deinen Kontakt gesendet – ihr seid jetzt verbunden ✓", true);
    melde("Kontakt an „" + k.name + "“ gesendet ✓", "ok");
  } else {
    k.getrennt = "ich"; schreib("kontakte", kontakte);
    vorstellZeile(adr, "Du hast abgelehnt – ihr seid nicht verbunden", false);
  }
}
function codeAnfrageEmpfangen(auf) {
  const x = auf.inhalt || {}, k = auf.k;
  if (x.t === "gesperrt" && !k.klopfer) { if (k.einseitig || k.verbindenT) anfrageGesperrtEmpfangen(k); return; }
  if (x.t === "verbinden") { verbindenEmpfangen(k, x, auf.st, auf.sb); return; }
  if (x.t === "einl_weg" && (!k.kv || x.v !== k.kv)) return;
  if (x.t === "einl_weg" && !k.klopfer && k.einseitig) {
    if (nachrichten.some((e) => e.wer === k.adresse && e.r === "ein" && e.art !== "spiel")) {
      const kk = kontakte.find((c) => c.adresse === k.adresse); if (kk) { kk.getrennt = "weg"; delete kk.einseitig; schreib("kontakte", kontakte); }
      hinweisFenster("Code gilt nicht mehr", "Der Code von „" + k.name + "“ gilt nicht mehr. Scannt eure Codes persönlich oder lass dir eine neue Einladung schicken.", "info");
      return;
    }
    kontakte = kontakte.filter((c) => c.adresse !== k.adresse); schreib("kontakte", kontakte);
    { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => e.wer !== k.adresse); geraetWegMerken(vorWeg.filter((y) => !nachrichten.includes(y))); } speichern();
    try { chatListeZeigen(); kontakteZeigen(); } catch (y) {   }
    if (offenerChat === k.adresse && bereich === "chat") zeigeBereich("chats");
    if (!k.einl) { hinweisFenster("Code gilt nicht mehr", "Der Code von „" + k.name + "“ gilt nicht mehr. Scannt eure Codes persönlich oder lass dir eine neue Einladung schicken.", "info"); return; }
    hinweisFenster("Einladung abgelaufen", "Die Einladung von „" + k.name + "“ gilt nicht mehr – sie gilt 2 Tage und nur für eine Person. Bitte „" + k.name + "“ um eine neue.", "info");
    return;
  }
  if (x.t === "zurueck") {
    const vo = lies("verbinden_offen", {}); if (vo[k.adresse]) { delete vo[k.adresse]; schreib("verbinden_offen", vo); }
    if (k.klopfer) { klopferWeg(k.adresse); warteVerwerfen(k.adresse); }
    return;
  }
  if (x.t === "verbunden" && !k.klopfer) { verbundenEmpfangen(k, x); return; }
  if (x.t === "geloescht" && !k.klopfer) {
    const kk = kontakte.find((c) => c.adresse === k.adresse);
    if (kk && kk.getrennt !== "ich") { kk.getrennt = "weg"; delete kk.einseitig; schreib("kontakte", kontakte); try { chatListeZeigen(); if (bereich === "kon") kontakteZeigen(); } catch (y) {   } }
    return;
  }
  if (k.klopfer) {
    const kl = lies("klopfer", {}), e = kl[k.adresse];
    if (!e || (e.s !== "angefragt" && e.s !== "abgelehnt")) return;
    if (x.t === "ja") {
      if (!kontakte.some((c) => c.adresse === k.adresse)) {
        const name = String(x.n || e.m || "Ohne Namen").trim().slice(0, 48) || "Ohne Namen";
        kontakte.push({ adresse: k.adresse, name: freierName(name, k.adresse), pub: e.p });
        kontakte.sort(nachNamen); schreib("kontakte", kontakte);
        vorstellZeile(k.adresse, "„" + name + "“ hat den Kontakt gesendet – ihr seid jetzt verbunden ✓", true);
        if (bereich === "kon") kontakteZeigen();
        hinweisFenster("„" + name + "“ ist jetzt dein Kontakt ✓", "Ihr seid verbunden – die Nachrichten erscheinen im Chat.", "ok");
      }
      klopferWeg(k.adresse);
      warteNochmal = true; setTimeout(() => postHolen(true), 800);
    } else if (x.t === "nein") {
      e.s = "abgelehnt"; e.at = Date.now(); schreib("klopfer", kl);
      warteVerwerfen(k.adresse);
      hinweisFenster("Keine Verbindung", "„" + klopferName(e) + "“ möchte den Kontakt nicht senden – ihr seid nicht verbunden.", "info");
    }
    return;
  }
  if (x.t === "frage") {
    const cf = lies("code_fragen", {}), alt = cf[k.adresse];
    if (alt && (alt.a === null || Date.now() - alt.t < CODEFRAGE_PAUSE)) return;
    cf[k.adresse] = { t: Date.now(), a: null }; schreib("code_fragen", cf);
    klopfFensterPruefen();
    return;
  }
  if (x.t === "ablehnen" && (k.einseitig || k.verbindenT)) {
    kontakte = kontakte.filter((c) => c.adresse !== k.adresse); schreib("kontakte", kontakte);
    { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => e.wer !== k.adresse); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); } speichern();
    try { chatListeZeigen(); kontakteZeigen(); } catch (y) {   }
    if (offenerChat === k.adresse && bereich === "chat") zeigeBereich("chats");
    hinweisFenster("„" + k.name + "“ hat abgelehnt", "Der Kontakt wurde gelöscht. Zum Verbinden müsst ihr euch neu scannen.", "info");
  }
}


var koppelnAn = false;
function meinOffline() { const c = lies("mein_offline", ""); return typeof c === "string" && c.startsWith(PRAEFIX_BEIDE) ? c : ""; }
function offcodeTeile(text) {
  try {
    const b = vonB64u(String(text).split("|")[0].slice(PRAEFIX_BEIDE.length));
    if (b.length < 2 || b[0] !== 2) return null;
    const n = b[1], ohne = 2 + n + 130, mit = ohne + 81;
    if (b.length !== mit && b.length !== ohne) return null;
    const name = new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(2, 2 + n));
    return { name, adr: b.length === mit ? hex(b.slice(ohne, ohne + 16)) : "", pub: b.length === mit ? hex(b.slice(ohne + 16, mit)) : "" };
  } catch (x) { return null; }
}
function offcodeGut(c) { return typeof c === "string" && c.length < 2000 && c.startsWith(PRAEFIX_BEIDE) && !!offcodeTeile(c); }
function eigenerCode(text) { const t = offcodeTeile(text); return !!t && t.adr === meineAdresse && t.pub === meinOeffentlich; }
function qrSymbol() { return symbolSvg(["M3.5 3.5h6.5v6.5H3.5z", "M14 3.5h6.5v6.5H14z", "M3.5 14h6.5v6.5H3.5z", "M14 14h2.5v2.5H14zM18 18h2.5v2.5H18z"], "20"); }
async function geraetCodePasst(text) {
  let passt = false;
  try {
    const b = vonB64u(String(text).split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1];
    const enc = b.slice(2 + n, 2 + n + 65), sig = b.slice(2 + n + 65, 2 + n + 130);
    const roh = new Uint8Array(4 + 130); roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(enc, 4); roh.set(sig, 69);
    const gid = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 8));
    const a = await tagApi("/api/tag/geraet_pruefen", { adr: meineAdresse, geheim, gid }, (m) => scanText(m));
    passt = !!(a && a.ok && a.passt);
  } catch (x) { passt = false; }
  return passt;
}
async function geraetPaarPruefen() {
  const c = meinOffline(); if (!c) return "kein";
  if (!eigenerCode(c)) return "fremd";
  let gid = "";
  try {
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], roh = new Uint8Array(4 + 130);
    roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(b.slice(2 + n, 2 + n + 130), 4);
    gid = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 8));
  } catch (x) { return ""; }
  const a = await tagApi("/api/tag/geraet_pruefen", { adr: meineAdresse, geheim, gid });
  if (a && a.ok && a.passt === false) return "anders";
  return "";
}
function geraetPaarHinweis(f) {
  if (f === "fremd") { hinweisFenster("OFFK3Y-Gerät neu verbinden", "Dein OFFK3Y-Gerät ist gerade mit einem anderen OFFK3Y verbunden. Am OFFK3Y-Gerät auf „OFFK3Y“ → Ich → „OFFK3Y-Kurier neu verbinden“ tippen und dieses OFFK3Y verbinden. Danach nochmal versuchen.", "info"); return; }
  hinweisFenster("Erst den Code deines OFFK3Y-Geräts scannen", (f === "anders" ? "Dein OFFK3Y kannte noch dein früheres OFFK3Y-Gerät. " : "") + "Einmalig: am OFFK3Y-Gerät unter Kontakte „Mein Code“ öffnen und hier mit „Jetzt scannen“ abscannen. Danach nochmal versuchen.",
    "info", "Jetzt scannen", () => { nurKontakt = true; zeigeBereich("scan"); });
}
setTimeout(() => { if (tagGebunden && meinOffline()) geraetPaarPruefen().then((f) => { if (f === "anders") geraetServerHinweis("anders"); }).catch(() => {}); }, 6000);
async function koppeln(text) {
  if (!await geraetCodePasst(text)) {
    kameraStop(); chatListeZeigen(); zeigeBereich("chats");
    hinweisFenster("Nicht verbunden", "Dieser Code gehört nicht zu dem OFFK3Y-Gerät, das mit deinem OFFK3Y verbunden ist. Dein eigenes OFFK3Y-Gerät verbindest du über seinen Scanner: hier Kontakte → „Mein Code“ scannen, dann den Verbindungs-Code des Geräts hier unter Chats scannen (unten das Plus gedrückt halten).");
    return;
  }
  meinOfflineSetzen(text);
  kameraStop(); chatListeZeigen(); zeigeBereich("chats");
  infoZeigen("Gespeichert ✓");
}
function meinOfflineSetzen(c) {
  const alt = meinOffline();
  schreib("mein_offline", c);
  const basis = (x) => String(x || "").split("|")[0];
  if (basis(c) !== basis(alt)) huelleGeraetWeg();
  if (c && c !== alt) geraetKontaktVerteilen();
}
async function geraetCodeUebernehmen(code, adr) {
  if (typeof code !== "string" || !/^[0-9a-f]{32}$/.test(adr || "")) return false;
  if (!istOfflineKurier()) { geraetKuerzelMerken(code, adr); return true; }
  const ok = await offcodeEcht(code, adr);
  const w = lies("geraet_pruef_warte", {});
  if (ok === true) {
    geraetKuerzelMerken(code, adr);
    const k = kontakte.find((c) => c.adresse === adr); if (k && !k.offline) { k.offline = true; schreib("kontakte", kontakte); }
    if (w[adr]) { delete w[adr]; schreib("geraet_pruef_warte", w); }
    return true;
  }
  if (ok === null) { w[adr] = { c: code.split("|")[0], t: (w[adr] && w[adr].t) || Date.now() }; schreib("geraet_pruef_warte", w); }
  else if (w[adr]) { delete w[adr]; schreib("geraet_pruef_warte", w); }
  return false;
}
async function geraetPruefNachholen() {
  const w = lies("geraet_pruef_warte", {});
  for (const adr of Object.keys(w).slice(0, 3)) {
    if (Date.now() - (w[adr].t || 0) > 7 * 86400000) { const w2 = lies("geraet_pruef_warte", {}); delete w2[adr]; schreib("geraet_pruef_warte", w2); continue; }
    try { await geraetCodeUebernehmen(w[adr].c, adr); } catch (x) {   }
  }
}
let geraetTauschLaeuft = false;
async function geraetTeilAustauschen() {
  geraetPruefNachholen();
  const c = meinOffline();
  if (!c || geraetTauschLaeuft || !offcodeGut(c)) return;
  const h = kurzHash(c.split("|")[0] + "|" + meinGa()), gs = lies("geraet_teil_an", {}), fehl = lies("geraet_teil_fehl", {});
  const offen = kontakte.filter((k) => k.pub && !k.einseitig && !k.getrennt && !istGesperrt(k.adresse) && !zuListe.has("a:" + k.adresse) && gs[k.adresse] !== h
    && Date.now() - (fehl[k.adresse] || 0) > 3600000).slice(0, 5);
  if (!offen.length) return;
  geraetTauschLaeuft = true;
  try {
    for (const k of offen) {
      try {
        const p = await paketBauen(k, "q", Object.assign({ c, s: 1 }, meinGa() ? { ga: meinGa() } : {}));
        const a = p ? await ruf("/api/senden", { an: k.adresse, code: p, still: true }) : null;
        if (a && a.ok) { const g2 = lies("geraet_teil_an", {}); g2[k.adresse] = h; schreib("geraet_teil_an", g2); }
        else { const f2 = lies("geraet_teil_fehl", {}); f2[k.adresse] = Date.now(); schreib("geraet_teil_fehl", f2); }
      } catch (x) { const f2 = lies("geraet_teil_fehl", {}); f2[k.adresse] = Date.now(); schreib("geraet_teil_fehl", f2); }
      await new Promise((ok) => setTimeout(ok, 1100));
    }
  } finally { geraetTauschLaeuft = false; }
}
let verteilenLaeuft = false;
async function geraetKontaktVerteilen() {
  if (verteilenLaeuft) return;
  verteilenLaeuft = true;
  try {
    const c = meinOffline(); if (!c) return;
    for (const k of kontakte.slice()) {
      if (!k.pub || k.getrennt || k.einseitig || istGesperrt(k.adresse)) continue;
      try { const p = await paketBauen(k, "q", Object.assign({ c, s: 1 }, meinGa() ? { ga: meinGa() } : {})); const a = p ? await ruf("/api/senden", { an: k.adresse, code: p, still: true }) : null; if (a && a.ok) geraetTeilGesendet(k.adresse, c); } catch (x) {   }
      await new Promise((ok) => setTimeout(ok, 1100));
    }
  } finally { verteilenLaeuft = false; }
}
async function offcodeSenden(adr, zurueck) {
  const k = kontakte.find((c) => c.adresse === adr && c.pub);
  { const f = meinOffline() ? await geraetPaarPruefen() : ""; if (f === "anders" || f === "fremd") { geraetPaarHinweis(f); return false; } }
  const c = meinOffline();
  if (!c) {
    hinweisFenster("Erst den Code deines OFFK3Y-Geräts scannen", "Dein OFFK3Y kennt den Kontakt deines OFFK3Y-Geräts noch nicht. Einmalig: am OFFK3Y-Gerät unter Kontakte „Mein Code“ öffnen und mit „Jetzt scannen“ abscannen. Danach geht das Senden mit einem Tipp.", "info", "Jetzt scannen",
      () => { nurKontakt = true; zeigeBereich("scan"); });
    return false;
  }
  if (!k) { melde("Senden geht gerade nicht – bitte später nochmal versuchen", "fehler"); return false; }
  try {
    const a = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "q", Object.assign({ c, z: !!zurueck }, meinGa() ? { ga: meinGa() } : {})) });
    if (!a.ok) throw new Error("nein");
  } catch (x) { melde("Nicht angekommen – bitte nochmal", "fehler"); return false; }
  merken({ wer: adr, r: "aus", art: "offcode", t: Date.now() });
  speichern(); chatListeZeigen();
  if (offenerChat === adr) blasenZeigen(true);
  melde("Kontakt fürs OFFK3Y-Gerät an " + k.name + " gesendet ✓", "ok");
  return true;
}
function offcodeEmpfangen(auf, t) {
  const x = auf.inhalt || {};
  if (typeof x.ga === "string" && /^[A-Za-z0-9_-]{80,90}$/.test(x.ga)) {
    const ga = lies("geraet_ausweise", {}); if (ga[auf.k.adresse] !== x.ga) { ga[auf.k.adresse] = x.ga; schreib("geraet_ausweise", ga); }
  }
  if (x.s) {
    if (!offcodeGut(x.c)) return false;
    geraetCodeUebernehmen(x.c, auf.k.adresse).catch(() => {});
    return false;
  }
  try { const c0 = auf && auf.inhalt && auf.inhalt.c; if (typeof c0 === "string") geraetCodeUebernehmen(c0, auf.k.adresse).catch(() => {}); } catch (y) {   }
  if (!offcodeGut(x.c)) return false;
  if (!istOfflineKurier()) { offcodeStill(auf.k.adresse, x.c, t || Date.now(), !!x.z); return false; }
  merken({ wer: auf.k.adresse, r: "ein", art: "offcode", code: x.c, t: t || Date.now(), neu: true, ohneZurueck: !!x.z });
  if (!auf.k.offline) { auf.k.offline = true; schreib("kontakte", kontakte); }
  return true;
}
function offcodeStill(adr, code, t, z) {
  geraetCodeUebernehmen(code, adr).catch(() => {});
  const s = lies("offcode_still", {});
  s[adr] = { c: code, t: t || Date.now(), z: !!z };
  schreib("offcode_still", s);
}
function offcodeAbgleich() {
  const s = lies("offcode_still", {});
  if (istOfflineKurier()) {
    const adressen = Object.keys(s);
    if (!adressen.length) return;
    let neu = 0;
    for (const adr of adressen) {
      const k = kontakte.find((c) => c.adresse === adr), x = s[adr] || {};
      if (!k || !offcodeGut(x.c)) continue;
      merken({ wer: adr, r: "ein", art: "offcode", code: x.c, t: x.t || Date.now(), neu: true, ohneZurueck: !!x.z });
      k.offline = true; neu++;
    }
    schreib("offcode_still", {});
    if (neu) { schreib("kontakte", kontakte); speichern(); chatListeZeigen(); }
    return;
  }
  const alt = nachrichten.filter((e) => e.art === "offcode");
  const unb = holenLaeuft ? [] : nachrichten.filter((e) => e.wer === "?" && e.art === "geheim" && typeof e.code === "string" && e.code.startsWith(PRAEFIX_PAKET));
  if (!alt.length && !unb.length) return;
  for (const e of alt) if (e.r === "ein" && offcodeGut(e.code)) s[e.wer] = { c: e.code, t: e.t || Date.now(), z: !!e.ohneZurueck };
  if (alt.length) schreib("offcode_still", s);
  if (unb.length) {
    const w = lies("warte_post", []);
    for (const e of unb) if (!w.some((x) => x && x.code === e.code)) w.push({ code: e.code, t: e.t || Date.now() });
    schreib("warte_post", warteKappen(w));
  }
  nachrichten = nachrichten.filter((e) => e.art !== "offcode" && !unb.includes(e));
  speichern(); chatListeZeigen();
  if (offenerChat && !$("#t-chat").classList.contains("weg")) blasenZeigen(true);
}
function offcodeBlase(b, e) {
  b.classList.add("offcode");
  const kopf = document.createElement("span"); kopf.className = "bl-kopf";
  kopf.appendChild(qrSymbol()); kopf.appendChild(document.createTextNode("Kontakt fürs OFFK3Y-Gerät"));
  b.appendChild(kopf);
  const tx = document.createElement("span"); tx.className = "off-text";
  if (e.r === "aus") { tx.textContent = "Dein Kontakt fürs OFFK3Y-Gerät wurde gesendet ✓"; b.appendChild(tx); return; }
  tx.textContent = "von " + nameVon(e.wer) + " – antippen zum Abscannen";
  b.appendChild(tx);
  b.onclick = () => offcodeZeigen(e);
  if (!e.ohneZurueck && !e.zurueck && istOfflineKurier()) {
    const z = document.createElement("button"); z.type = "button"; z.className = "off-knopf"; z.textContent = "Meinen zurückschicken";
    z.onclick = async (ev) => { ev.stopPropagation(); if (!await offcodeSendenFragen(nameVon(e.wer))) return; if (await offcodeSenden(e.wer, true)) { e.zurueck = true; speichern(); if (offenerChat === e.wer) blasenZeigen(true); } };
    b.appendChild(z);
  }
}
const KONTAKT_UMSCHLAG = "QRKE1";
async function offcodeZeigen(e) {
  { const f = await geraetPaarPruefen(); if (f) { geraetPaarHinweis(f); return; } }
  const env = await fuerGeraet({ k: [{ c: String(e.code || "").split("|")[0], n: nameVon(e.wer) }] });
  if (!env) { hinweisFenster("Erst dein OFFK3Y-Gerät verbinden", "Dieser Kontakt lässt sich nur mit deinem eigenen OFFK3Y-Gerät abscannen. Verbinde es zuerst: Kontakte → +.", "info"); return; }
  qrTagSetzen(qrStandard());
  codeZeigen(KONTAKT_UMSCHLAG + env, "#kon-leinwand", null, qrMalen);
  $("#mein-voll").classList.add("fremd");
  document.querySelector("#mein-voll .mein-kopf h2").textContent = "Kontakt fürs OFFK3Y-Gerät";
  $("#mein-name").textContent = nameVon(e.wer);
  $("#mein-nummer").textContent = "Nur dein OFFK3Y-Gerät kann ihn lesen";
  $("#mein-voll").classList.remove("weg");
}

$("#m-speichern").onchange = (e) => {
  chatsSpeichern = e.target.checked; schreib("chats_speichern", chatsSpeichern);
  speichern(); speicherHinweis();
};
$("#m-entkoppeln").onclick = async () => {
  if (!await bestaetigen("OFFK3Y-Gerät wirklich trennen?", "Das OFFK3Y-Gerät wird von deinem OFFK3Y getrennt. Verbinden geht jederzeit wieder über Kontakte → +.", "Trennen")) return;
  schreib("mein_offline", "");
  huelleGeraetWeg();
  $("#m-entkoppeln").classList.add("weg");
  tagGebunden = false; schreib("tag_gebunden", false); tagKnoepfeZeigen();
  schreib("tag_laufzeit", null);
  infoZeigen("Getrennt ✓");
  setTimeout(() => { try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   } location.reload(); }, 1500);
};


let tagGebunden = lies("tag_gebunden", false);
function istOfflineKurier() { return !!(meinOffline() || tagGebunden); }
function darfAufladen() { return istOfflineKurier(); }
let tagStandNr = 0;
(function laufzeitStart(n) {
  if ((typeof meineAdresse === "string" && meineAdresse) || n > 12) { try { tagKnoepfeZeigen(); } catch (x) {   } return; }
  setTimeout(() => laufzeitStart(n + 1), 1000);
})(0);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { try { tagKnoepfeZeigen(); } catch (x) {   } } });
const KURIER_NACHLAUF_TAGE = 14;
function onlineZurueck() {
  schreib("mein_offline", "");
  huelleGeraetWeg();
  setTimeout(systemChatsWeg, 0);
  tagGebunden = false; schreib("tag_gebunden", false);
  schreib("tag_laufzeit", null);
  tagKnoepfeZeigen();
  try { speicherHinweis(); } catch (x) {   }
}
const GERAET_SERVER_HINWEIS = {
  anders: ["Server meldet: anderes OFFK3Y-Gerät", "Laut Server hängt dein OFFK3Y-Gerät nicht mehr an diesem OFFK3Y. Dein OFFK3Y löst die Verbindung deshalb nicht von selbst. Hast du dein OFFK3Y-Gerät gewechselt oder woanders verbunden, tippe auf „Trennen“."],
  gesperrt: ["Server meldet: Gerät gesperrt", "Laut Server ist dein OFFK3Y-Gerät gesperrt oder als verloren gemeldet. Dein OFFK3Y trennt es nicht von selbst. Ist es wirklich verloren, tippe auf „Trennen“."],
  woanders: ["Server meldet: Gerät woanders verbunden", "Laut Server ist dein OFFK3Y-Gerät jetzt mit einem anderen OFFK3Y verbunden. Dein OFFK3Y trennt es nicht von selbst. Hast du es selbst umgezogen, tippe auf „Trennen“ – deine Chats bleiben."],
  laufzeit: ["Laufzeit seit 14 Tagen abgelaufen", "Die Laufzeit deines OFFK3Y-Geräts ist seit 14 Tagen abgelaufen. Lade sie auf – oder tippe auf „Trennen“, dann ist dein OFFK3Y wieder ein OFFK3Y ohne Gerät. Normale Nachrichten gehen weiter."]
};
function geraetServerHinweis(art) {
  const t = GERAET_SERVER_HINWEIS[art]; if (!t) return;
  try { if (sessionStorage.getItem("s2_hinweis_" + art)) return; sessionStorage.setItem("s2_hinweis_" + art, "1"); } catch (x) {   }
  hinweisFenster(t[0], t[1], "info", "Trennen", () => { setTimeout(() => { try { $("#m-entkoppeln").onclick(); } catch (x) {   } }, 300); });
}
function tagKnoepfeZeigen() {
  const an = !!(meinOffline() || tagGebunden);
  document.querySelector(".kopf-titel").classList.toggle("tagescode-tipp", an);
  $("#m-tag-block").classList.toggle("weg", !an);
  $("#m-entkoppeln").classList.toggle("weg", !an);
  updateKnopf();
  $("#m-freischalten").classList.toggle("weg", !an);
  $("#m-aufladen-knopf").classList.toggle("weg", !an);
  if (!an) $("#m-aufladen-form").classList.add("weg");
  $("#m-verloren").classList.toggle("weg", !an);
  if (!an) { laufzeitZeigen(null); return; }
  laufzeitZeigen(lies("tag_laufzeit", null));
  if (!meineAdresse) return;
  const standNr = tagStandNr;
  fetch(serverBasis() + "/api/tag/stand", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adr: meineAdresse, geheim }) })
    .then((r) => r.json()).then((s) => {
    const h = s && s.mein_handy;
    if (!h || standNr !== tagStandNr) return;
    if (h.gesperrt) $("#m-verloren").classList.add("weg");
    if (h.gesperrt && (meinOffline() || tagGebunden)) { geraetServerHinweis("gesperrt"); return; }
    if (!h.gebunden && (meinOffline() || tagGebunden)) { geraetServerHinweis("woanders"); return; }
    if (h.bis_text && typeof h.rest_tage === "number" && h.rest_tage <= -KURIER_NACHLAUF_TAGE && lies("k220_bis", null) !== h.bis_text) {
      schreib("k220_bis", h.bis_text);
      geraetServerHinweis("laufzeit");
    }
    const lz = h.bis_text ? { bis: h.bis_text, rest: h.rest_tage } : null;
    schreib("tag_laufzeit", lz); laufzeitZeigen(lz);
  }).catch(() => {});
}
function laufzeitZeigen(lz) {
  const kopf = $(".kopf-rest"), zeile = $("#m-laufzeit"), auf = $("#m-aufladen");
  for (const e of [kopf, zeile]) if (e) e.classList.remove("knapp", "rot", "kritisch", "null");
  if (!lz || lz.rest === null || lz.rest === undefined) {
    if (kopf) kopf.classList.add("weg"); zeile.classList.add("weg"); auf.classList.add("weg");
    return;
  }
  const farbe = lz.rest <= 3 ? "rot" : lz.rest <= 14 ? "knapp" : "";
  if (kopf) {
    kopf.textContent = String(Math.max(0, lz.rest));
    if (farbe) kopf.classList.add(farbe);
    kopf.classList.toggle("kritisch", lz.rest <= 3);
    kopf.classList.toggle("null", lz.rest <= 0);
    kopf.classList.remove("weg");
  }
  if (lz.rest < 0) {
    zeile.classList.add("weg"); auf.classList.remove("weg");
    return;
  }
  auf.classList.add("weg");
  zeile.textContent = "Codes bis " + lz.bis;
  zeile.appendChild(document.createElement("br"));
  const rest = document.createElement("span"); rest.className = "lz-rest-zeile";
  rest.textContent = "noch " + lz.rest + (lz.rest === 1 ? " Tag" : " Tage"); zeile.appendChild(rest);
  if (farbe) zeile.classList.add(farbe);
  zeile.classList.remove("weg");
}
const UPDATE_TEIL = 300, UPDATE_FPS = 7;
let updateUhr = null;
function updateTeileBauen(u) {
  const stuecke = [];
  for (let q = 0; q < u.b64.length; q += UPDATE_TEIL) stuecke.push(u.b64.slice(q, q + UPDATE_TEIL));
  const n = stuecke.length + 1, id = String(u.sha).slice(0, 4);
  const teile = ["QRF." + id + ".0/" + n + "." + JSON.stringify({ art: "update", v: u.v, b: u.b || 0, sha: u.sha, bytes: u.bytes, ws: u.ws })];
  stuecke.forEach((s, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + n + "." + s));
  return teile;
}
function updateCodesZahl(bytes) { return Math.ceil(Math.ceil(bytes * 4 / 3) / UPDATE_TEIL) + 1; }
async function updateKnopf() {
  $("#m-geraet-stand").classList.toggle("weg", !meinOffline());
  { const k = $("#m-geraet-stand"), t = document.querySelector("#s-menue .m4 .m4-reihe .m4-text");
    if (t && k.parentNode !== t) t.appendChild(k);
    if (window.SPRACHE !== "en" && k.textContent.replace(/\s+/g, " ").trim() === "OFFK3Y-Gerät aktualisieren") k.innerHTML = "OFFK3Y<br>-Gerät<br>aktualisieren"; }
  { const code = $("#m-code"), reihe = document.querySelector("#s-menue .m4 .m4-reihe.m4-ich"), karte = document.querySelector("#s-menue .m4"), h = karte && karte.previousElementSibling;
    if (code && reihe && h && h.tagName === "H2") {
      if (!code.querySelector(".m4-qr-text")) { const t = document.createElement("span"); t.className = "m4-qr-text"; t.textContent = "Mein Code"; code.appendChild(t); }
      const frei = !meinOffline();
      if (frei && code.parentNode !== reihe) reihe.appendChild(code); else if (!frei && code.parentNode !== h) h.appendChild(code);
      code.classList.toggle("m4-qr-ich", frei);
    } }
  const k = $("#m-update"); if (!k) return;
  const an = !!(meinOffline() || tagGebunden);
  if (!an) { k.classList.add("weg"); return; }
  try {
    const u = await (await fetch(serverBasis() + "/api/tag/update", { cache: "no-store" })).json();
    if (u && u.v) {
      let s = lies("update_seit", null);
      if (!s || +s.v !== +u.v) { s = { v: +u.v, t: Date.now() }; schreib("update_seit", s); }
      k.textContent = "Update OFFK3Y-Codec App installieren (Version " + u.v + ")";
      k.classList.toggle("weg", Date.now() - s.t > 7 * 86400000);
      updateMelden(u.v);
    }
    else k.classList.add("weg");
  } catch (x) { k.classList.add("weg"); }
}
function updateMelden(v) {
  if (!istOfflineKurier() || !v || +lies("update_gemeldet", 0) >= +v) return;
  schreib("update_gemeldet", +v);
  merken({ wer: CHAT_BV, r: "ein", art: "hinweis", text: "Update verfügbar", s: "info", t: Date.now(), neu: true,
           tx: "Version " + v + " für dein OFFK3Y-Gerät. Tippe auf „Update OFFK3Y-Codec App installieren“ und scanne den Code mit dem OFFK3Y-Gerät (dort auf „OFFK3Y“ tippen → Info → „Update einspielen“)." });
  speichern(); try { chatListeZeigen(); } catch (x) {   }
  if (offenerChat === CHAT_BV) { try { blasenZeigen(); } catch (x) {   } }
}
function filmMass(teile, stufen) {
  if (filmMass.fuer === teile && filmMass.n === teile.length && filmMass.st === stufen.join()) return filmMass.m;
  let m = null;
  for (const st of stufen) {
    try { let v = 1; for (const t of teile) { const q = qrcode(0, st); q.addData(t, "Byte"); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); } m = { st, v }; break; }
    catch (x) { m = null; }
  }
  filmMass.fuer = teile; filmMass.n = teile.length; filmMass.st = stufen.join(); filmMass.m = m;
  return m;
}
async function updateFilmZeigen(basis) {
  let u;
  const wahl = basis === undefined || basis === null ? "" : "&b=" + (+basis || 0);
  try { u = await (await fetch(serverBasis() + "/api/tag/update?daten=1" + wahl, { cache: "no-store" })).json(); } catch (x) { u = null; }
  if (!u || !u.v || !u.b64) { infoZeigen("Kein Update verfügbar"); return; }
  const teile = updateTeileBauen(u), n = teile.length;
  $("#uv-titel").textContent = "Neue Version " + u.v + (u.b ? " (ab Version " + u.b + ")" : " · komplett") + " · Film mit " + n + " Bildern";
  const w = $("#uv-wahl"); w.textContent = "";
  const varianten = Array.isArray(u.varianten) ? u.varianten : [];
  if (varianten.length > 1) {
    for (const v of varianten) {
      const k = document.createElement("button"); k.type = "button";
      k.textContent = (v.b ? "Ab Version " + v.b : "Komplett") + " · " + updateCodesZahl(v.bytes) + " Bilder";
      if ((+v.b || 0) === (+u.b || 0)) k.className = "an";
      k.onclick = () => updateFilmZeigen(+v.b || 0);
      w.appendChild(k);
    }
  }
  w.classList.toggle("weg", varianten.length <= 1);
  document.querySelector("#update-voll .uv-text").textContent = "OFFK3Y-Gerät: auf „OFFK3Y“ tippen → Info → „Update einspielen“ und die Kamera auf diesen Film halten, bis „Update installiert“ kommt.";
  $("#update-voll").classList.remove("weg");
  filmAbspielen(teile);
}
function filmAbspielen(teile) {
  let i = 0;
  let tick = 0;
  const c = $("#uv-leinwand");
  const malen = () => {
    let qr = null;
    { const fm = filmMass(teile, ["L", "M"]); if (fm) { try { const q = qrcode(fm.v, fm.st); q.addData(teile[i], "Byte"); q.make(); qr = q; } catch (x) { qr = null; } } }
    if (qr) {
      const m = qr.getModuleCount(), rand = 2, g = m + 2 * rand;
      c.width = c.height = g;
      const x = c.getContext("2d"); x.fillStyle = qrTag ? "#fff" : "#000"; x.fillRect(0, 0, g, g); x.fillStyle = qrTag ? "#000" : QR_NACHT;
      for (let r = 0; r < m; r++) for (let s = 0; s < m; s++) if (qr.isDark(r, s)) x.fillRect(s + rand, r + rand, 1, 1);
    }
    if (teile.length > 3 || tick % 4 === 0) $("#uv-balken").style.width = (((teile.length > 3 ? i : (tick / 4) % teile.length) + 1) / teile.length * 100) + "%";
    tick++;
    i = (i + 1) % teile.length;
  };
  clearInterval(updateUhr); malen(); updateUhr = setInterval(malen, 1000 / UPDATE_FPS);
  window.updateTeile = teile;
}
function journalWeiter() {
  const j = journalErfassen();
  j.s = (Number(j.s) || 0) + 1;
  schreib("geraet_journal", j);
  return j;
}
async function geraetStandFilm(alles) {
  if (!meinOffline()) { hinweisFenster("Kein OFFK3Y-Gerät", "Dieses OFFK3Y kennt dein OFFK3Y-Gerät noch nicht. Erst verbinden: Kontakte → +.", "info"); return; }
  const j = journalWeiter(), st = lies("geraet_stand", { a: -1, o: 0 });
  const nurNeu = !alles && st.a >= 0 && st.a >= j.b && typeof st.t === "number" && Date.now() - st.t < QRYPTO_MS;
  if (nurNeu) { const d = deltaBauen(STAND_MAX); if (d) { await standFilmZeigen({ j: d }, true); deltaGezeigt(d); return; } }
  const o = { q: journalKennung(j), s: j.s, k: geraetKontakte().map((k) => Object.assign({ c: k.c, n: k.n }, k.w ? { w: k.w } : {}, k.ga ? { ga: k.ga } : {}, k.tb ? { tb: k.tb } : {})), c: [] };
  o.zs = zuBeleg();
  { const sb = briefKontakte(); if (sb.length) o.sb = sb; }
  o.og = ohneGeraetListe();
  { const pb = { c: [], p: [], m: [] }, da = new Set();
    for (const e of oeffentlich) {
      if (typeof e.code !== "string" || !e.code.startsWith(PRAEFIX_OEFF)) continue;
      const b = e.code.split("|")[0], h = kurzHash(b);
      if (da.has(h)) continue;
      da.add(h);
      if (e.von === "ich") pb.m.push(h);
      if (b.length > BEITRAG_GROSS) pb.p.push(beitragPlatzhalter(e)); else pb.c.push(b);
    }
    o.pb = pb; }
  let laenge = JSON.stringify(o).length;
  for (const c of geraetChats()) {
    const ss = chatSchnappschuss(c.wer, STAND_JE_CHAT, Math.max(0, Math.min(STAND_CHAT_MAX, STAND_MAX - laenge)));
    const z = { d: c.d, n: ss.n, v: ss.v };
    o.c.push(z); laenge += JSON.stringify(z).length;
  }
  await standFilmZeigen(o, false);
  deltaGezeigt({ b: j.s });
}
async function standFilmZeigen(o, nurNeu, titel) {
  const klar = new TextEncoder().encode(JSON.stringify(o)), gepackt = await deflateRoh(klar);
  const roh = await fuerGeraetRoh(gepackt || klar);
  if (!roh) { hinweisFenster("Kein OFFK3Y-Gerät", "Dieses OFFK3Y kennt dein OFFK3Y-Gerät noch nicht. Erst verbinden: Kontakte → +.", "info"); return; }
  const b64 = b64uKurz(roh), sha = hex(await crypto.subtle.digest("SHA-256", roh));
  const stuecke = [];
  for (let q = 0; q < b64.length; q += UPDATE_TEIL) stuecke.push(b64.slice(q, q + UPDATE_TEIL));
  const n = stuecke.length + 1, id = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => (b % 36).toString(36)).join("");
  const teile = ["QRF." + id + ".0/" + n + "." + JSON.stringify({ art: "stand", sha, bytes: roh.length, z: gepackt ? klar.length : 0 })];
  stuecke.forEach((st, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + n + "." + st));
  $("#uv-titel").textContent = titel ? titel + " · Film mit " + n + " Bildern" : "OFFK3Y-Gerät aktualisieren · " + (nurNeu ? "nur Neues · " : "") + "Film mit " + n + " Bildern";
  { const w = $("#uv-wahl"); w.textContent = "";
    if (nurNeu && !titel) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Stattdessen alles übertragen"; b.onclick = () => geraetStandFilm(true); w.appendChild(b); }
    w.classList.toggle("weg", !nurNeu || !!titel); }
  document.querySelector("#update-voll .uv-text").textContent = "Im OFFK3Y-Gerät die Kamera (runder Scan-Knopf) auf diesen Film halten, bis „OFFK3Y-Gerät auf dem Stand“ kommt.";
  { const uv = $("#update-voll"); if (uv.parentNode !== document.body) document.body.appendChild(uv); }
  $("#update-voll").classList.remove("weg");
  filmAbspielen(teile);
}
function updateFilmZu() { clearInterval(updateUhr); updateUhr = null; $("#update-voll").classList.add("weg"); }
$("#b-kon-an-geraet").onclick = async () => {
  if (!meinOffline()) { hinweisFenster("Kein OFFK3Y-Gerät", "Dieses OFFK3Y kennt dein OFFK3Y-Gerät noch nicht. Erst verbinden: Kontakte → +.", "info"); return; }
  const k = geraetKontakte().slice(0, 60).map((x) => Object.assign({ c: x.c, n: x.n }, x.w ? { w: x.w } : {}, x.ga ? { ga: x.ga } : {}, x.tb ? { tb: x.tb } : {}));
  if (!k.length) { hinweisFenster("Keine Kontakte mit OFFK3Y-Gerät", "Keiner deiner verbundenen Kontakte hat dir seinen OFFK3Y-Gerät-Code gegeben.", "info"); return; }
  await standFilmZeigen({ j: { k, u: 1 } }, true, "Kontakte an OFFK3Y-Gerät übergeben · " + k.length + (k.length === 1 ? " Kontakt" : " Kontakte"));
};
$("#m-update").onclick = () => updateFilmZeigen();
{ const tb = $("#m-tag-block"), lz = () => { const weg = tb.classList.contains("weg"); $("#m-lz-titel").classList.toggle("weg", weg); $("#m-lz-karte").classList.toggle("weg", weg); };
  new MutationObserver(lz).observe(tb, { attributes: true, attributeFilter: ["class"] }); lz(); }
$("#m-geraet-stand").onclick = () => geraetStandFilm();
$("#uv-zu").onclick = updateFilmZu;

let hinweiseLaeuft = false;
function systemChatsWeg() {
  const vorher = nachrichten.length;
  nachrichten = nachrichten.filter((e) => !(adminChat(e.wer) || (e.wer === CHAT_BV && !e.ku)));
  if (nachrichten.length === vorher) return;
  speichern(); try { chatListeZeigen(); } catch (x) {   }
  if (offenerChat === CHAT_BV || adminChat(offenerChat)) { try { zeigeBereich("chats"); } catch (x) {   } }
}
let fensterKette = Promise.resolve();
function hinweisFenster(titel, text, art, jaText, aktion, stand) {
  const p = fensterKette.then(() => hinweisFensterJetzt(titel, text, art, jaText, aktion, stand));
  fensterKette = p.catch(() => {});
  return p;
}
async function hinweisFensterJetzt(titel, text, art, jaText, aktion, stand) {
  while (!startFertig || frageAntwort) await new Promise((r) => setTimeout(r, 400));
  const ok = art === "ok";
  const symbol = ok ? hakenSymbol() : art === "info" ? infoSymbol() : art === "glocke" ? glockeSymbol() : warnSymbol();
  const p = bestaetigen(titel, text, jaText || "Gelesen", symbol, ok ? "ok" : undefined, typeof stand === "function" ? stand() : stand);
  if (!aktion) $("#frage-nein").style.display = "none";
  else $("#frage-nein").textContent = "Später";
  let getan = false;
  const imTipp = aktion && aktion.imTipp ? () => { getan = true; try { aktion(); } catch (x) {   } } : null;
  if (imTipp) $("#frage-ja").addEventListener("click", imTipp, { capture: true, once: true });
  let ja = false;
  try { ja = await p; } finally {
    if (imTipp) $("#frage-ja").removeEventListener("click", imTipp, { capture: true });
    $("#frage-nein").style.display = ""; $("#frage-nein").textContent = "Abbrechen";
  }
  if (ja && aktion && !getan) { try { aktion(); } catch (x) {   } }
  return ja;
}
let kundenWarte = [], kundenOffen = false;
const FENSTER_SELBST = ["Aufgeladen ✓"];
const HINWEIS_DATUM = /^\d{2}\.\d{2}\.\d{4}$/;
const WIEDER_FREI_TEXT = "Dein OFFK3Y-Gerät ist wieder freigegeben. So verbindest du es neu: in OFFK3Y Kontakte → „Mein Code“ und diesen Code " +
  "mit dem Scanner des OFFK3Y-Geräts scannen → den Verbindungs-Code, den das OFFK3Y-Gerät dann zeigt, in OFFK3Y unter Chats scannen " +
  "(unten das Plus gedrückt halten) → danach oben auf „OFFK3Y“ tippen → „Tagescode zeigen“ und den Tagescode mit dem OFFK3Y-Gerät scannen.";
function hinweisSelbst(h) {
  const d = typeof h.d === "string" && HINWEIS_DATUM.test(h.d) ? h.d : null;
  const zahl = (x, max) => { const z = Number(x); return Number.isInteger(z) && z >= 0 && z <= max ? z : null; };
  switch (h.k) {
    case "tagneu": return { s: "rot", ti: "Neuer Tagescode", tx: "Aus Sicherheitsgründen gibt es heute einen neuen Tagescode. Tippe hier unten auf „Tagescode zeigen“ und scanne ihn mit dem OFFK3Y-Gerät." };
    case "auf": { const m = zahl(h.m, 120); if (m === null || !d) return null;
      return { s: "ok", ti: "Aufgeladen ✓", tx: "+" + m + " Monate – Tagescodes bis " + d + "." }; }
    case "erinn": { const r = zahl(h.r, 14); if (!r || !d) return null;
      const ti = "Noch " + r + " " + (r === 1 ? "Tag" : "Tage");
      if (h.st === 14) return { s: "info", ti, tx: "Dein OFFK3Y-Gerät bekommt Tagescodes bis " + d + ". Zum Verlängern: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." };
      if (h.st === 3) return { s: "rot", ti, tx: "Ab " + d + " keine Tagescodes mehr. Jetzt aufladen, damit nichts unterbricht." };
      if (h.st === 1) return { s: "rot", ti, tx: "Morgen (" + d + ") ist der letzte Tag mit Tagescode. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." };
      return null; }
    case "ab": if (!d) return null;
      return { s: "rot", ti: "Abgelaufen", tx: "Dein OFFK3Y-Gerät bekommt keine Tagescodes mehr. Zum Weiterbenutzen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich). " +
        "Ohne Aufladen wird dein OFFK3Y-Kurier am " + d + " zu einem OFFK3Y ohne Gerät – danach zuerst das OFFK3Y-Gerät neu verbinden, dann aufladen." };
    case "reset": if (!d) return null;
      if (h.r === 3) return { s: "rot", ti: "OFFK3Y-Kurier wird in 3 Tagen zurückgesetzt", tx: "Am " + d + " wird dein OFFK3Y-Kurier zu einem OFFK3Y ohne Gerät. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." };
      if (h.r === 1) return { s: "rot", ti: "OFFK3Y-Kurier wird morgen zurückgesetzt", tx: "Morgen (" + d + ") wird dein OFFK3Y-Kurier zu einem OFFK3Y ohne Gerät. Jetzt aufladen: „Laufzeit aufladen“ (auf „OFFK3Y“ tippen → Ich)." };
      return null;
    case "frei": return { s: "ok", ti: "Gerät wieder freigegeben", tx: WIEDER_FREI_TEXT };
  }
  return null;
}
async function meineGeraetGid() {
  const c = meinOffline(); if (!c) return "";
  try {
    const b = vonB64u(c.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], roh = new Uint8Array(4 + 130);
    roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(b.slice(2 + n, 2 + n + 130), 4);
    return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 8));
  } catch (x) { return ""; }
}
async function werkstattNachrichtLesen(h) {
  try {
    const b = vonB64u(String(h.b || ""));
    if (b.length < 27 + 65 + 2 + 16 + 64 || !meinPaar) return null;
    const daten = b.subarray(0, b.length - 64), sig = b.subarray(b.length - 64);
    if (daten[25] !== 255 || daten[26] !== 255) return null;
    const art = daten[0], ziel = hex(daten.subarray(1, 17));
    const kopf = daten.subarray(0, 27), eph = daten.subarray(27, 92), n = daten[92] << 8 | daten[93];
    if (daten.length !== 94 + n + 16 || !(await wsPruefen("OKWN2", daten, sig))) return null;
    const ich = art === 1 ? ziel === meineAdresse : art === 3 ? ziel.slice(0, 8) === String(meineAdresse).slice(0, 8)
      : art === 2 ? (await meineGeraetGid()) === ziel.slice(0, 16) && ziel.slice(0, 16) !== "" : false;
    if (!ich) return null;
    const c = daten.subarray(94, 94 + n), mac = daten.subarray(94 + n, 110 + n);
    const z = await window.kammer.rechnen(meinPaar.privateKey, await pubEinlesen(hex(eph)));
    const ikm = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveBits"]);
    const info = new Uint8Array(92); info.set(kopf, 0); info.set(eph, 27);
    const k = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new TextEncoder().encode("OKWN2"), info }, ikm, 512));
    const hm = (roh) => crypto.subtle.importKey("raw", roh, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const ke = await hm(k.slice(0, 32)), km = await hm(k.slice(32, 64)), te = new TextEncoder();
    const pm = new Uint8Array(5 + 92 + 2 + n); pm.set(te.encode("WN2 m"), 0); pm.set(daten.subarray(0, 94 + n), 5);
    const soll = new Uint8Array(await crypto.subtle.sign("HMAC", km, pm)).subarray(0, 16);
    let diff = 0; for (let i = 0; i < 16; i++) diff |= soll[i] ^ mac[i];
    if (diff) return null;
    const mt = hex(daten.subarray(17, 25)), gesehen = lies("wn_gesehen", {}) || {}, hid = String(h.id);
    if (Object.prototype.hasOwnProperty.call(gesehen, mt) && gesehen[mt] !== hid) return null;
    if (!Object.prototype.hasOwnProperty.call(gesehen, mt)) {
      gesehen[mt] = hid;
      const k = Object.keys(gesehen); for (let i = 0; i < k.length - 500; i++) delete gesehen[k[i]];
      schreib("wn_gesehen", gesehen);
    }
    const aus = new Uint8Array(n);
    for (let i = 0, blk = 0; i < n; i += 32, blk++) {
      const e = new Uint8Array(9); e.set(te.encode("WN2 s"), 0); e[5] = blk >>> 24; e[6] = (blk >>> 16) & 255; e[7] = (blk >>> 8) & 255; e[8] = blk & 255;
      const st = new Uint8Array(await crypto.subtle.sign("HMAC", ke, e));
      for (let j = 0; j < 32 && i + j < n; j++) aus[i + j] = c[i + j] ^ st[j];
    }
    return new TextDecoder().decode(aus);
  } catch (x) { return null; }
}
const HINWEIS_OK = Symbol("hinweisOk");
async function eigeneGeraetGids() {
  const L = (lies("geraet_gids", []) || []).filter((x) => /^[0-9a-f]{16}$/.test(String(x)));
  const g = await meineGeraetGid();
  if (g && !L.includes(g)) { L.push(g); schreib("geraet_gids", L.slice(-5)); }
  return L;
}
async function hinweisBelegt(h) {
  try {
    if (h.k === "tagneu") {
      const b = vonB64u(String(h.b || ""));
      if (b.length !== 4 + 64 || !(await wsPruefen("OKTN1", b.subarray(0, 4), b.subarray(4)))) return false;
      return Math.abs(heuteTag() - (b[0] * 16777216 + b[1] * 65536 + b[2] * 256 + b[3])) <= 1;
    }
    if (h.k === "frei") {
      const b = vonB64u(String(h.b || ""));
      if (b.length !== 16 + 64 || !(await wsPruefen("OKFR1", b.subarray(0, 16), b.subarray(16)))) return false;
      return (await eigeneGeraetGids()).includes(hex(b.subarray(0, 8)));
    }
    if (h.k === "auf") return Date.now() - Number(lies("auf_selbst_t", 0) || 0) < 15 * 60000;
    return true;
  } catch (x) { return false; }
}
async function hinweiseSelbstSetzen(liste) {
  for (const h of liste) {
    if (h.a === "wn") {
      const tx = await werkstattNachrichtLesen(h);
      if (tx === null) { h.a = "weg"; continue; }
      h.a = "kunde"; h.ti = "Nachricht von OFFK3Y"; h.tx = tx; h.s = "rot"; h[HINWEIS_OK] = true;
      continue;
    }
    if (h.a === "kunde" && !h.k) { h.a = "weg"; continue; }
    if (h.a !== "bv" && !(h.a === "kunde" && h.k)) continue;
    if (!(await hinweisBelegt(h))) { h.a = "weg"; continue; }
    const x = hinweisSelbst(h);
    if (!x) { h.a = "weg"; continue; }
    h.ti = x.ti; h.tx = x.tx; h.s = x.s; h[HINWEIS_OK] = true;
  }
}
function fensterArt(h) { return h.a === "kunde" ? "k|" + (h.ti || "") + "|" + (h.tx || "") : "b|" + String(h.ti || "").replace(/\d+/g, "#"); }
async function kundenNachrichten(liste) {
  for (const h of liste) {
    if (h.a !== "kunde" && FENSTER_SELBST.includes(String(h.ti || ""))) continue;
    const art = fensterArt(h);
    kundenWarte = kundenWarte.filter((x) => fensterArt(x) !== art);
    kundenWarte.push(h);
  }
  if (kundenOffen) return;
  kundenOffen = true;
  try {
    while (kundenWarte.length) {
      if (!startFertig) { await new Promise((r) => setTimeout(r, 400)); continue; }
      const h = kundenWarte.shift();
      if (h.a !== "kunde" && h.ti === "Neuer Tagescode") {
        await hinweisFenster("Neuer Tagescode", String(h.tx || ""), "info", "Tagescode zeigen", () => { try { $("#m-freischalten").onclick(); } catch (x) {   } });
        continue;
      }
      if (h.a !== "kunde" && /^(Noch \d|Abgelaufen|Kurier wird)/.test(String(h.ti || "")) && darfAufladen()) {
        await hinweisFenster(String(h.ti), String(h.tx || ""), h.s === "ok" ? "ok" : undefined, "Laufzeit aufladen", () => aufladenOeffnen(""));
        continue;
      }
      await hinweisFenster(String(h.ti || "Nachricht von OFFK3Y"), String(h.tx || ""), h.s === "ok" ? "ok" : undefined);
    }
  } finally { kundenOffen = false; }
}
let umzugZuletzt = 0;
function huelleVergessen(adr, ganz) {
  for (const n of ganz ? ["huelle", "huelle_ok"] : ["huelle_ok"]) { const m = lies(n, {}); if (m[adr] !== undefined) { delete m[adr]; schreib(n, m); } }
}
function adresseUmziehen(alt, neu, npub) {
  const umbenennen = (name) => { const m = lies(name, {}); if (m && Object.prototype.hasOwnProperty.call(m, alt)) { if (!(neu in m)) m[neu] = m[alt]; delete m[alt]; schreib(name, m); } };
  for (const n of ["geraet_kuerzel", "huelle", "offcode_still", "verloren_bekannt", "chat_zuletzt"]) umbenennen(n);
  huelleVergessen(alt, false); huelleVergessen(neu, false);
  try {
    const gc = lies("geraet_codes", {});
    if (gc[neu] || gc[alt]) {
      const e = gc[neu] || gc[alt], b = vonB64u(String(e.c).split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], ohne = 2 + n + 130;
      if (npub && /^04[0-9a-f]{128}$/.test(npub) && b.length >= ohne) {
        const r = new Uint8Array(ohne + 81); r.set(b.slice(0, ohne)); r.set(vonHex(neu), ohne); r.set(vonHex(npub), ohne + 16);
        gc[neu] = { c: PRAEFIX_BEIDE + b64uKurz(r), t: Date.now() };
      } else gc[neu] = e;
      delete gc[alt]; schreib("geraet_codes", gc);
    }
  } catch (x) {   }
  let g2 = false;
  for (const g of gruppen) {
    if (g.m.includes(alt)) { g.m = [...new Set(g.m.map((a) => (a === alt ? neu : a)))]; g2 = true; }
    if (g.pk && g.pk[alt]) { g.pk[neu] = npub || g.pk[alt]; delete g.pk[alt]; g2 = true; }
    if (g.gr === alt) { g.gr = neu; g2 = true; }
  }
  if (g2) schreib("gruppen", gruppen);
}
function kontaktZu(adr) { adr = String(adr || ""); return zuListe.size > 0 && (zuListe.has("a:" + adr) || zuListe.has("k:" + adr.slice(0, 8))); }
function zuBeleg() { const z = lies("zu_beleg", null); return z && typeof z.b === "string" ? { b: z.b, a: z.a || [] } : { b: "", a: [] }; }
function zuSetzen(liste) {
  const neu = new Set(liste);
  if (neu.size === zuListe.size && [...neu].every((x) => zuListe.has(x))) return;
  zuListe = neu; schreib("zu_kontakte", [...neu]);
  try { kontakteZeigen(); chatListeZeigen(); } catch (x) {   }
}
let zuHinweisZeit = 0;
function zuHinweis(adr) {
  if (Date.now() - zuHinweisZeit < 2500) return;
  zuHinweisZeit = Date.now();
  hinweisFenster("Kontakt gesperrt", "„" + nameVon(adr) + "“ ist zur Zeit gesperrt und erhält keine Nachrichten.", "rot");
}
async function umzugSha(text) { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); }
async function umzugOeffnen(alt, b64) {
  try {
    const roh = vonB64u(b64), k = await crypto.subtle.importKey("raw", await umzugSha("OFFK3Y-U1k|" + alt), "AES-GCM", false, ["decrypt"]);
    const klar = await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12), additionalData: new TextEncoder().encode("OFFK3Y-U1") }, k, roh.slice(12));
    const w = JSON.parse(new TextDecoder().decode(klar));
    return w && typeof w === "object" ? w : null;
  } catch (x) { return null; }
}
async function zuAusBloecken(a) {
  let zeit = 0, h = null;
  try {
    const b = vonB64u(String(a.zu_b || ""));
    if (b.length >= 10 + 64) {
      const d = b.subarray(0, b.length - 64), n = d[8] * 256 + d[9];
      if (d.length === 10 + 12 * n && await wsPruefen("OKZU1", d, b.subarray(b.length - 64))) {
        zeit = (d[0] * 16777216 + d[1] * 65536 + d[2] * 256 + d[3]) * 4294967296 + (d[4] * 16777216 + d[5] * 65536 + d[6] * 256 + d[7]);
        h = [];
        for (let i = 0; i < n; i++) h.push(hex(d.subarray(10 + 12 * i, 22 + 12 * i)));
      }
    }
  } catch (x) { h = null; }
  if (h === null || zeit < Number(lies("zu_stand", 0) || 0)) return null;
  schreib("zu_stand", zeit); const belege = [];
  for (const x of Array.isArray(a.zu_a) ? a.zu_a.slice(-100) : []) {
    try {
      const b = String((x && x.b) || ""), s = String((x && x.s) || "");
      if (!(await ecdsaOk(ADMIN_CODEC_SIG_FEST, s, "OKSP1|" + b))) continue;
      const d = JSON.parse(b), z = String(d.ziel || "").toLowerCase();
      if (d.art !== "kurier" || !/^k:[0-9a-f]{32}$/.test(z) || !(Number(d.t) > zeit)) continue;
      h.push(hex(await umzugSha("OFFK3Y-Z1|a:" + z.slice(2))).slice(0, 24)); belege.push({ b, s });
    } catch (x) {   }
  }
  schreib("zu_beleg", { b: String(a.zu_b), a: belege });
  return h;
}
async function eigeneSperreBelegt(a) {
  try {
    const ich = String(meineAdresse || "");
    if (!/^[0-9a-f]{32}$/.test(ich) || !a) return false;
    const soll = [hex(await umzugSha("OFFK3Y-Z1|a:" + ich)).slice(0, 24), hex(await umzugSha("OFFK3Y-Z1|k:" + ich.slice(0, 8))).slice(0, 24)];
    let zeit = 0, drin = false;
    const b = vonB64u(String(a.zu_b || ""));
    if (b.length >= 10 + 64) {
      const d = b.subarray(0, b.length - 64), n = d[8] * 256 + d[9];
      if (d.length === 10 + 12 * n && await wsPruefen("OKZU1", d, b.subarray(b.length - 64))) {
        const z = (d[0] * 16777216 + d[1] * 65536 + d[2] * 256 + d[3]) * 4294967296 + (d[4] * 16777216 + d[5] * 65536 + d[6] * 256 + d[7]);
        if (z >= Number(lies("zu_stand", 0) || 0)) {
          zeit = z;
          for (let i = 0; i < n; i++) if (soll.indexOf(hex(d.subarray(10 + 12 * i, 22 + 12 * i))) >= 0) drin = true;
        }
      }
    }
    for (const x of Array.isArray(a.zu_a) ? a.zu_a.slice(-100) : []) {
      if (drin) break;
      try {
        const bb = String((x && x.b) || ""), sg = String((x && x.s) || "");
        if (!(await ecdsaOk(ADMIN_CODEC_SIG_FEST, sg, "OKSP1|" + bb))) continue;
        const d = JSON.parse(bb);
        if (d.art === "kurier" && String(d.ziel || "").toLowerCase() === "k:" + ich && Number(d.t) > zeit) drin = true;
      } catch (y) {   }
    }
    return drin;
  } catch (x) { return false; }
}
async function umzugZuListe(hashes) {
  const h = new Set(hashes.filter((x) => typeof x === "string" && /^[0-9a-f]{24}$/.test(x))), aus = [];
  if (!h.size) return aus;
  for (const c of kontakte) for (const a of [c.adresse].concat(c.alt || [])) {
    if (!/^[0-9a-f]{32}$/.test(String(a))) continue;
    for (const e of ["a:" + a, "k:" + a.slice(0, 8)]) if (h.has(hex(await umzugSha("OFFK3Y-Z1|" + e)).slice(0, 24))) aus.push(e);
  }
  return [...new Set(aus)];
}
async function umzugBewiesen(alt, w) {
  try {
    const gc = lies("geraet_codes", {})[alt];
    if (!gc || typeof gc.c !== "string" || !gc.c.startsWith(PRAEFIX_BEIDE)) return false;
    const g = vonB64u(gc.c.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = g[1], es = g.slice(2 + n, 2 + n + 130);
    const roh = vonB64u(String(w.b || ""));
    if (es.length !== 130 || roh.length !== 161) return false;
    const q = new Uint8Array(4 + 130); q.set(new TextEncoder().encode("QRKG"), 0); q.set(es, 4);
    const gid = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", q)).slice(0, 8));
    if (hex(roh.slice(0, 8)) !== gid || hex(roh.slice(8, 24)) !== String(w.a) || hex(roh.slice(32, 97)) !== String(w.p)) return false;
    const spub = await crypto.subtle.importKey("raw", es.slice(65, 130), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const d = new Uint8Array(3 + 97); d.set(new TextEncoder().encode("TB2"), 0); d.set(roh.slice(0, 97), 3);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, spub, roh.slice(97, 161), d);
  } catch (x) { return false; }
}
function umzugUnbewiesen(k, neu) {
  const m = lies("umzug_unbewiesen", {});
  if (m[k.adresse] === neu) return;
  m[k.adresse] = neu; schreib("umzug_unbewiesen", m);
  hinweisFenster(k.name + " hat OFFK3Y neu eingerichtet", "Das neue OFFK3Y von „" + k.name + "“ ließ sich nicht über das OFFK3Y-Gerät bestätigen – zur Sicherheit stellt dein OFFK3Y deshalb nicht selbst um. Tauscht beim nächsten Treffen eure Kontakt-Codes neu aus.", "rot");
}
async function umzugUebernehmen(k, alt, neu, npub) {
  const gescannt = Array.isArray(k.gs) && k.gs.length > 0;
  if (k.pub && (gescannt || k.geprueft === k.pub)) {
    const uf = lies("umzug_frage", {});
    if (uf[alt] === neu) return null;
    const ja = await bestaetigen("Neues Handy von „" + k.name + "“?", "„" + k.name + "“ hat OFFK3Y neu eingerichtet. " + (gescannt ? "Ihr habt euch persönlich gescannt" : "Du hast diesen Kontakt als persönlich geprüft markiert") + " – darum stellt OFFK3Y erst um, wenn du es bestätigst. " +
      "Hat dir „" + k.name + "“ selbst gesagt, dass es ein neues Handy gibt?", "Ja, umstellen", warnSymbol());
    if (!ja) {
      uf[alt] = neu; schreib("umzug_frage", uf);
      hinweisFenster("Nicht umgestellt", "Deine Nachrichten gehen weiter an das bisherige OFFK3Y von „" + k.name + "“. Tauscht beim nächsten Treffen eure Kontakt-Codes neu aus.", "rot");
      return null;
    }
    delete k.geprueft;
  }
  const doppelt = kontakte.find((c) => c.adresse === neu);
  if (doppelt) {
    doppelt.alt = [...new Set((doppelt.alt || []).concat(k.alt || [], [alt]))].slice(-5);
    doppelt.name = k.name;
    for (const e of nachrichten) if (e.wer === alt) e.wer = neu;
    adresseUmziehen(alt, neu, doppelt.pub);
    kontakte = kontakte.filter((c) => c !== k);
    setTimeout(() => { gruppenNachschicken(neu); }, 1500);
    return doppelt.name;
  }
  k.alt = (k.alt || []).concat([alt]).slice(-5);
  k.adresse = neu;
  delete k.rot;
  delete k.pq; delete k.pq2; delete k.h4;
  delete k.gs;
  const vorher = k.pub;
  if (vorher) k.pubs = [...new Set([vorher].concat(k.pubs || []))].slice(0, 4);
  if (/^04[0-9a-f]{128}$/.test(npub)) k.pub = npub; else delete k.pub;
  for (const e of nachrichten) if (e.wer === alt) e.wer = neu;
  adresseUmziehen(alt, neu, k.pub);
  setTimeout(() => { gruppenNachschicken(neu); }, 1500);
  if (k.pub && k.pub !== vorher && !(k.pubs || []).includes(k.pub)) { k.neuSchluessel = Date.now(); merken({ wer: neu, r: "ein", art: "spiel", t: Date.now(), text: "🔑 " + k.name + " hat OFFK3Y neu eingerichtet – neue Sicherheitsnummer. Vergleicht sie beim nächsten Treffen (Kontakt antippen)." }); }
  return k.name;
}
async function umzuegePruefen() {
  if (!meineAdresse || !geheim || !kontakte.length || Date.now() - umzugZuletzt < 300000) return;
  umzugZuletzt = Date.now();
  let a = null;
  try { a = await tagApi("/api/tag/umzug", { adr: meineAdresse, geheim }); } catch (x) { a = null; }
  if (!a || !a.ok || !a.weiter) return;
  await mindestUebernehmen(a.mf_b); mindestPruefen().catch(() => {});
  { const zh = await zuAusBloecken(a); if (zh) zuSetzen(await umzugZuListe(zh)); }
  const namen = [], offen = [];
  for (const c of kontakte.slice()) {
    if (!/^[0-9a-f]{32}$/.test(String(c.adresse))) continue;
    const b64 = a.weiter[hex(await umzugSha("OFFK3Y-U1i|" + c.adresse)).slice(0, 24)];
    const w = typeof b64 === "string" ? await umzugOeffnen(c.adresse, b64) : null;
    if (w) offen.push([c.adresse, w]);
  }
  for (const [alt, w] of offen) {
    const neu = String((w && w.a) || ""), npub = String((w && w.p) || "");
    const k = kontakte.find((c) => c.adresse === alt);
    if (!k || !/^[0-9a-f]{32}$/.test(neu) || neu === meineAdresse) continue;
    if (!(await umzugBewiesen(alt, w))) { umzugUnbewiesen(k, neu); continue; }
    const name = await umzugUebernehmen(k, alt, neu, npub);
    if (name) {
      namen.push(name);
      const nk = kontakte.find((c) => c.adresse === neu);
      if (nk && typeof w.b === "string" && w.b.length < 400) nk.tb = w.b;
    }
  }
  if (!namen.length) return;
  warteNochmal = true;
  schreib("kontakte", kontakte); speichern();
  try { kontakteZeigen(); chatListeZeigen(); } catch (x) {   }
  for (const n of namen) hinweisFenster(n + " hat OFFK3Y neu eingerichtet", "Deine Nachrichten an " + n + " gehen ab jetzt automatisch an das neu eingerichtete OFFK3Y. Dabei hat sich die Sicherheitsnummer geändert – wenn du sicher sein willst, vergleicht sie beim nächsten Treffen.", "ok");
}
function handyTyp() {
  const u = navigator.userAgent || "";
  let m = u.match(/iPhone OS (\d+)[._](\d+)/);
  const os = m ? "iPhone · iOS " + m[1] + "." + m[2] : (m = u.match(/iPad.*?OS (\d+)[._](\d+)/)) ? "iPad · iOS " + m[1] + "." + m[2]
    : (m = u.match(/Android (\d+(?:\.\d+)?);\s*([^;)]*)/)) ? "Android " + m[1] + (m[2] && m[2].trim() !== "K" ? " · " + m[2].replace(/ Build\/.*/, "").trim() : "")
    : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "unbekannt";
  const br = /SamsungBrowser/.test(u) ? "Samsung Internet" : /HuaweiBrowser/.test(u) ? "Huawei-Browser" : /EdgA?\//.test(u) ? "Edge" : /Firefox|FxiOS/.test(u) ? "Firefox"
    : /CriOS|Chrome/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
  return os + (br ? " · " + br : "");
}
const SHOP_DH_FEST = "BNLMvwxwgGZQPDypx3_Yw3YtaVSVU0hiWh5mQBrUZhYStKRmp2pZ_OQqXT_3or-cDa7O2eWrh-XgMrhKEPQfsAA";
function adminEcht(serverSagt) {
  if (!SHOP_DH_FEST) return !!serverSagt;
  const s = lies("shop_schluessel", null);
  return !!(s && s.dhPub === SHOP_DH_FEST);
}
let anmLaeuft = false;
async function anmeldungMelden() {
  if (anmLaeuft || !meineAdresse || !geheim || !meinOeffentlich || !eingerichtet()) return;
  const wort = lies("support_wort", ""), kennung = kurzHash(meinName + (wort ? "\u0001" + wort : "") + "\u0002" + WK_FEST);
  if (lies("anm_gemeldet", "") === kennung || (!wort && lies("anm_gemeldet", ""))) return;
  anmLaeuft = true;
  try {
    let ver = FASSUNG;
    try { const v = (await caches.keys()).filter((x) => /^offkey-v\d+$/.test(x)).sort((p, q) => versionVon(p) - versionVon(q)).pop(); if (v) ver = v.replace("offkey-", ""); } catch (x) {   } if (ver === FASSUNG) { const s0 = await standAusSw(); if (s0) ver = "v" + s0; }
    const d = { n: meinName, z: Date.now(), h: handyTyp(), nr: nummerMitPruef(await sicherheitsnummer(meineAdresse, meinOeffentlich)),
      sw: wort || undefined, v: ver, sp: navigator.language || "", bs: Math.round(screen.width) + "×" + Math.round(screen.height),
      app: !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches) || !!navigator.standalone, neu: !lies("anm_gemeldet", "") };
    const b64 = await problemVerschluesseln("ANM1" + JSON.stringify(d), WK_FEST);
    const a = await tagApi("/api/tag/anmeldung", { adr: meineAdresse, geheim, b64 });
    if (a && a.ok) schreib("anm_gemeldet", kennung);
  } catch (x) {   } finally { anmLaeuft = false; }
}
async function hinweiseHolen() {
  umzuegePruefen();
  anmeldungMelden();
  neuAnmeldungPruefen();
  if (hinweiseLaeuft || !meineAdresse || !geheim || !eingerichtet()) return;
  hinweiseLaeuft = true;
  try {
    if (window.tresor && window.tresor.zu()) return;
    eigeneGeraetGids().catch(() => {});
    const a = await tagApi("/api/tag/hinweise", { adr: meineAdresse, geheim, seit: lies("hinweis_seit", 0), pub: meinOeffentlich });
    if (!a || !a.ok) return;
    if (!!a.problem_offen !== bvSchreibbar()) { if (a.problem_offen) { schreib("problem_offen", true); bvEingabe(); } else bvGeschlossen(); }
    ausweiseVerarbeiten(a).catch(() => {});
    await hinweiseSelbstSetzen(a.hinweise || []);
    try { await antwortenOeffnen(a.hinweise || []); } catch (x) {   }
    for (const h of a.hinweise || []) if (h && typeof h === "object" && !h[HINWEIS_OK] && !(h.a === "server" && adminEcht(a.admin))) h.a = "weg";
    schreib("ow_zugang", !!a.online);
    if (a.weg_b) { try { await kurierWegAnwenden(await kwegLesen(a.weg_b)); } catch (x) {   } }
    kundenNachrichten((a.hinweise || []).filter((h) => (h.a === "kunde" || (h.a === "bv" && istOfflineKurier())) && h.id > lies("hinweis_seit", 0)));
    if (!istOfflineKurier()) {
      let s = lies("hinweis_seit", 0), kneu = 0;
      for (const h of a.hinweise || []) {
        if (h.id <= s) continue;
        s = h.id;
        if (h.a === "kunde") { merken({ wer: CHAT_BV, r: "ein", art: "hinweis", text: String(h.ti || ""), tx: String(h.tx || ""), s: ["rot", "ok", "info"].includes(h.s) ? h.s : "info", t: h.t || Date.now(), neu: true, ku: 1 }); kneu++; }
      }
      schreib("hinweis_seit", s); schreib("ist_admin", false); systemChatsWeg();
      if (kneu) { speichern(); chatListeZeigen(); if (offenerChat === CHAT_BV) blasenZeigen(); }
      return;
    }
    schreib("ist_admin", adminEcht(a.admin));
    let seit = lies("hinweis_seit", 0), neu = 0;
    for (const h of a.hinweise || []) {
      if (h.id <= seit) continue;
      seit = h.id;
      if (h.a === "weg") continue;
      merken({ wer: h.a === "server" ? CHAT_SERVER : CHAT_BV, r: "ein", art: "hinweis", text: String(h.ti || ""), tx: String(h.tx || ""),
               s: ["rot", "ok", "info"].includes(h.s) ? h.s : "info", t: h.t || Date.now(), neu: true });
      neu++;
    }
    schreib("hinweis_seit", seit);
    if (!neu) return;
    speichern(); chatListeZeigen();
    if (offenerChat === CHAT_SERVER || offenerChat === CHAT_BV) blasenZeigen();
  } finally { hinweiseLaeuft = false; }
}
let wegZuletzt = "";
async function wsPruefen(marke, daten, sig) {
  try {
    const ws = await crypto.subtle.importKey("raw", vonB64u(WS_FEST), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const m = new TextEncoder().encode(marke), pruef = new Uint8Array(m.length + daten.length);
    pruef.set(m, 0); pruef.set(daten, m.length);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, ws, sig, pruef);
  } catch (x) { return false; }
}
function auLesen(b64) {
  try {
    const b = vonB64u(String(b64 || ""));
    if (b.length !== 16 + 65 + 4 + 64) return null;
    return { adr: hex(b.subarray(0, 16)), pub: hex(b.subarray(16, 81)), tag: (b[81] << 24 | b[82] << 16 | b[83] << 8 | b[84]) >>> 0,
      daten: b.subarray(0, 85), sig: b.subarray(85) };
  } catch (x) { return null; }
}
async function auPruefen(b64, adr, pub) {
  const a = auLesen(b64);
  if (!a || !(await wsPruefen("OKKA1", a.daten, a.sig))) return "";
  if (a.adr !== adr) return "";
  return a.pub === String(pub || "").toLowerCase() ? "ok" : "falsch";
}
function auJe() { const j = lies("au_je", {}); return j && typeof j === "object" ? j : {}; }
function auJeMerken(adr, pub, tag) {
  const j = auJe(), e = j[adr];
  if (e && e.p === pub) return;
  j[adr] = { p: pub, t: tag || 0 }; schreib("au_je", j);
}
function einladungGilt(id, adr) {
  const x = lies("einladungen", {})[id];
  return !!x && (x.u ? x.u === adr : Date.now() <= (Number(x.b) || 0));
}
function auOhneErlaubt(adr, einl) {
  if (auJe()[adr]) return false;
  return !!(einl && einladungGilt(einl, adr));
}
let lbZuletzt = 0, lbLetzterKopf = "";
const LB_ALT_MS = 7 * 86400000;
async function lbSha(teile) {
  const n = teile.reduce((s, x) => s + x.length, 0), b = new Uint8Array(n);
  let i = 0; for (const x of teile) { b.set(x, i); i += x.length; }
  return new Uint8Array(await crypto.subtle.digest("SHA-256", b));
}
function lbAltPruefen() {
  const ok = lies("lb_ok_t", 0), tg = new Date().toISOString().slice(0, 10);
  if (ok && Date.now() - ok > LB_ALT_MS && lies("lb_alt_gesagt", "") !== tg) {
    schreib("lb_alt_gesagt", tg);
    hinweisFenster("Schlüssel-Logbuch", "Das Schlüssel-Logbuch von OFFK3Y konnte seit mehreren Tagen nicht geprüft werden. Wenn das so bleibt, bitte über „Problem melden“ Bescheid geben.", "info");
  }
}
function lbMelden(art, kennung) {
  if (lies("lb_gemeldet", "") === kennung) return;
  schreib("lb_gemeldet", kennung);
  if (art === "fremd") hinweisFenster("Achtung: fremder Schlüssel", "Im Schlüssel-Logbuch von OFFK3Y steht für deine Adresse ein Schlüssel, der nicht zu diesem Handy gehört. Wenn du kein neues Handy eingerichtet hast: bitte sofort über „Problem melden“ Bescheid geben und deine Sicherheitsnummer mit deinen Kontakten vergleichen.", "rot");
  else hinweisFenster("Schlüssel-Logbuch", "Dein Schlüssel fehlt im Schlüssel-Logbuch von OFFK3Y. Bitte über „Problem melden“ Bescheid geben.", "rot");
}
async function logbuchPruefen(lb) {
  if (!meineAdresse || !meinOeffentlich) return;
  if (!lb || typeof lb !== "object") { lbAltPruefen(); return; }
  const kb = String(lb.k || "");
  if (kb === lbLetzterKopf && Date.now() - lbZuletzt < 6 * 3600000) return;
  let k; try { k = vonB64u(kb); } catch (x) { k = new Uint8Array(0); }
  if (k.length !== 44 + 64 || !(await wsPruefen("OKLB1", k.subarray(0, 44), k.subarray(44)))) { lbAltPruefen(); return; }
  const tag = (k[0] << 24 | k[1] << 16 | k[2] << 8 | k[3]) >>> 0;
  if (tag + 7 < Math.floor(Date.now() / 86400000)) { lbAltPruefen(); return; }
  const au = auLesen(lies("au_mein_b", "")), b = String(lb.b || "");
  if (!b) {
    lbZuletzt = Date.now(); lbLetzterKopf = kb; schreib("lb_ok_t", Date.now());
    if (au && au.pub === String(meinOeffentlich).toLowerCase() && tag > au.tag + 2) lbMelden("fehlt", "fehlt-" + au.tag);
    return;
  }
  if (!/^[0-9a-f]{32}\|[0-9a-f]{32}:[0-9]{1,7}(,[0-9a-f]{32}:[0-9]{1,7})*$/.test(b) || b.slice(0, 32) !== meineAdresse) { lbAltPruefen(); return; }
  let h = await lbSha([new Uint8Array([0]), new TextEncoder().encode(b)]);
  for (const s of (Array.isArray(lb.p) ? lb.p : []).slice(0, 64)) {
    if (!Array.isArray(s) || (s[0] !== 0 && s[0] !== 1) || !/^[0-9a-f]{64}$/.test(String(s[1]))) { lbAltPruefen(); return; }
    h = await lbSha(s[0] === 0 ? [new Uint8Array([1]), vonHex(s[1]), h] : [new Uint8Array([1]), h, vonHex(s[1])]);
  }
  if (hex(h) !== hex(k.subarray(8, 40))) { lbAltPruefen(); return; }
  lbZuletzt = Date.now(); lbLetzterKopf = kb; schreib("lb_ok_t", Date.now());
  const mein = hex(await lbSha([vonHex(String(meinOeffentlich).toLowerCase())])).slice(0, 32);
  const eintr = b.slice(33).split(",").map((x) => x.split(":"));
  const ich = eintr.findIndex((e) => e[0] === mein);
  if (ich < 0) { if (au && au.pub === String(meinOeffentlich).toLowerCase() && tag > au.tag + 2) lbMelden("fehlt", "fehlt-" + au.tag); return; }
  const fremd = eintr.slice(ich + 1).filter((e) => e[0] !== mein);
  if (fremd.length) lbMelden("fremd", "fremd-" + fremd.map((e) => e.join(":")).join(","));
}
let auAnmLaeuft = false, auZuletzt = 0;
async function ausweiseVerarbeiten(a) {
  if (auAnmLaeuft || !meineAdresse || !geheim || !meinOeffentlich || !meinPaar) return;
  auAnmLaeuft = true;
  try {
    if (a && a.au_mein) {
      const r = await auPruefen(a.au_mein, meineAdresse, meinOeffentlich);
      if (r === "ok" && lies("au_mein_b", "") !== a.au_mein) schreib("au_mein_b", a.au_mein);
      if (r === "falsch" && !sessionStorage.getItem("au_falsch_gesagt")) {
        sessionStorage.setItem("au_falsch_gesagt", "1");
        hinweisFenster("Ausweis passt nicht", "Der Ausweis von OFFK3Y für deine Adresse gehört nicht zu diesem Handy. Bitte über „Problem melden“ Bescheid geben.", "rot");
      }
    }
    try { await logbuchPruefen(a && a.lb); } catch (x) {   }
    const auGesp = lies("au_mein_b", "");
    if (auGesp && (await auPruefen(auGesp, meineAdresse, meinOeffentlich)) !== "ok") { schreib("au_mein_b", ""); schreib("au_anm_t", 0); }
    if (lies("au_anm_wk", "") !== WK_FEST) { schreib("au_anm_t", 0); schreib("au_anm_wk", WK_FEST); }
    if (eingerichtet() && !lies("au_mein_b", "") && Date.now() - lies("au_anm_t", 0) > 20 * 3600000) {
      const wk = await crypto.subtle.importKey("raw", vonB64u(WK_FEST), { name: "ECDH", namedCurve: "P-256" }, true, []);
      const z = new Uint8Array(await window.kammer.rechnen(meinPaar.privateKey, wk));
      const te = new TextEncoder(), kk = new Uint8Array(7 + z.length); kk.set(te.encode("OKKR1 k"), 0); kk.set(z, 7);
      const hk = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kk), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const m = hex(new Uint8Array(await crypto.subtle.sign("HMAC", hk, te.encode("OKKR1|" + meineAdresse + "|" + meinOeffentlich)))).slice(0, 32);
      const b64 = await problemVerschluesseln("AUS1" + JSON.stringify({ a: meineAdresse, p: meinOeffentlich, m }), WK_FEST);
      const r = await tagApi("/api/tag/kausweis/anmelden", { adr: meineAdresse, geheim, b64 });
      if (r && r.ok) schreib("au_anm_t", Date.now());
    }
    if (lies("au_status_ws", "") !== WS_FEST) { schreib("au_status", {}); schreib("au_status_ws", WS_FEST); auZuletzt = 0; }
    if (Date.now() - auZuletzt < 6 * 3600000) return;
    auZuletzt = Date.now();
    if (meinOffline()) {
      const g = await tagApi("/api/tag/ausweis", { adr: meineAdresse, geheim });
      const gid = await meineGeraetGid();
      if (g && g.ok && g.ga && g.gid === gid && (lies("mein_ga", {}) || {}).ga !== g.ga) schreib("mein_ga", { gid, ga: g.ga });
    }
    const st = lies("au_status", {}), offen = kontakte.filter((k) => k.pub && !(st[k.adresse] && st[k.adresse].pub === k.pub));
    if (offen.length) {
      const r = await kausweiseHolen(offen);
      const je = auJe();
      for (const k of offen) {
        const b = r && r.ok && r.au ? r.au[k.adresse] : "";
        let e = b ? await auPruefen(b, k.adresse, k.pub) : "";
        if (e === "ok") { st[k.adresse] = { pub: k.pub, t: Date.now() }; auJeMerken(k.adresse, k.pub, auLesen(b).tag); }
        if (e === "" && je[k.adresse] && je[k.adresse].p !== k.pub) e = "falsch";
        if (e === "falsch" && !(st[k.adresse] && st[k.adresse].falsch === k.pub)) {
          st[k.adresse] = { falsch: k.pub, t: Date.now() };
          hinweisFenster("Achtung bei „" + k.name + "“", "Der Schlüssel dieses Kontakts passt nicht zu seinem Ausweis von OFFK3Y. Schreib ihm erst wieder, wenn ihr eure Sicherheitsnummern verglichen habt.", "rot");
        }
      }
      schreib("au_status", st);
    }
  } catch (x) {   } finally { auAnmLaeuft = false; }
}
async function kaPruefwert(a) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OFFK3Y-KA1|" + a))).slice(0, 24); }
async function kaOeffnen(a, h) {
  const roh = vonHex(h); if (roh.length < 13) return "";
  const schl = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OFFK3Y-KA2|" + a))), z = roh.slice(0, 12), ct = roh.slice(12), aus = new Uint8Array(ct.length);
  for (let i = 0; i * 32 < ct.length; i++) {
    const e = new Uint8Array(48); e.set(schl, 0); e.set(z, 32); e[44] = (i >>> 24) & 255; e[45] = (i >>> 16) & 255; e[46] = (i >>> 8) & 255; e[47] = i & 255;
    const st = new Uint8Array(await crypto.subtle.digest("SHA-256", e));
    for (let j = 0; j < 32 && i * 32 + j < ct.length; j++) aus[i * 32 + j] = ct[i * 32 + j] ^ st[j];
  }
  return new TextDecoder().decode(aus);
}
let auListeMerk = null;
async function kausweiseHolen(offen) {
  const wer = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(offen.map((k) => k.adresse + ":" + k.pub).sort().join()))).slice(0, 16), merk = auListeMerk;
  const mitE = !!(merk && merk.w === wer && merk.e);
  const r = await tagApi("/api/tag/kausweise", Object.assign({ adr: meineAdresse, geheim, alle: 1 }, mitE ? { e: merk.e } : {}));
  if (!r || !r.ok || r.alle !== 1) return { ok: false };
  if (r.gleich) return mitE ? { ok: true, au: Object.assign({}, merk.au) } : { ok: false };
  const au = {};
  for (const k of offen) { const c = r.av && r.av[await kaPruefwert(k.adresse)]; if (typeof c === "string" && /^[0-9a-f]+$/.test(c)) { try { au[k.adresse] = await kaOeffnen(k.adresse, c); } catch (x) {   } } }
  auListeMerk = r.e ? { e: String(r.e), w: wer, au } : null;
  return { ok: true, au };
}
function meinGa() { const g = lies("mein_ga", {}); return g && typeof g.ga === "string" ? g.ga : ""; }
async function kwegLesen(b64) {
  const b = vonB64u(String(b64 || ""));
  if (b.length < 70) return [];
  const daten = b.subarray(0, b.length - 64), sig = b.subarray(b.length - 64);
  const tag = (daten[0] << 24 | daten[1] << 16 | daten[2] << 8 | daten[3]) >>> 0, n = daten[4] << 8 | daten[5];
  if (daten.length !== 6 + 4 * n || !(await wsPruefen("OKKW1", daten, sig))) return [];
  if (tag < lies("weg_tag", 0)) return [];
  if (tag !== lies("weg_tag", 0)) schreib("weg_tag", tag);
  const aus = [];
  for (let i = 0; i < n; i++) aus.push(hex(daten.subarray(6 + 4 * i, 10 + 4 * i)));
  return aus;
}
async function kurierWegAnwenden(liste) {
  const set = new Set(liste.filter((x) => typeof x === "string" && /^[0-9a-f]{8}$/.test(x)).slice(0, 2000));
  const sig = [...set].sort().join() + "|" + kontakte.map((k) => k.adresse).join();
  if (!set.size || sig === wegZuletzt) return;
  wegZuletzt = sig;
  const raus = new Set();
  for (const n8 of set) {
    const treffer = kontakte.filter((k) => String(k.adresse || "").slice(0, 8) === n8);
    if (treffer.length === 1 && treffer[0].adresse !== meineAdresse) raus.add(treffer[0].adresse);
  }
  if (!raus.size) return;
  kontakte = kontakte.filter((k) => !raus.has(k.adresse)); schreib("kontakte", kontakte);
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => !raus.has(e.wer)); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); }
  { const gk = lies("geraet_kuerzel", {}), gc = lies("geraet_codes", {}); let gw = false;
    for (const a of raus) { if (a in gk) { delete gk[a]; gw = true; } if (a in gc) { delete gc[a]; gw = true; } }
    if (gw) { schreib("geraet_kuerzel", gk); schreib("geraet_codes", gc); } }
  for (const a of raus) { try { klopferWeg(a); warteVerwerfen(a); } catch (x) {   } }
  speichern();
  try { chatListeZeigen(); if (bereich === "kon") kontakteZeigen(); if (raus.has(offenerChat) && bereich === "chat") zeigeBereich("chats"); } catch (x) {   }
  wegZuletzt = [...set].sort().join() + "|" + kontakte.map((k) => k.adresse).join();
}
let updateGefragt = 0;
let hinweiseZuletzt = 0;
{ const alt = postHolen; postHolen = async function (stumm, nur) { try { await alt(stumm, nur); } finally {
  if (Date.now() - hinweiseZuletzt >= (document.hidden || window.appHinten ? 55000 : 20000)) {
    hinweiseZuletzt = Date.now(); hinweiseHolen(); }
  try { offcodeAbgleich(); } catch (x) {   }
  if (istOfflineKurier() && !document.hidden && !window.appHinten && Date.now() - updateGefragt > 1800000) { updateGefragt = Date.now(); updateKnopf().catch(() => {}); }
} }; }
function aufladenOeffnen(code) {
  if (!darfAufladen()) return;
  if ($("#s-menue").classList.contains("weg")) menueOeffnen();
  $("#m-tag-block").classList.remove("weg");
  $("#m-aufladen-form").classList.remove("weg");
  $("#m-aufladen-text").textContent = ""; $("#m-aufladen-text").className = "";
  if (code) aufladenEintragen(code);
  setTimeout(() => aufladenSanftZeigen(), 60);
}
function aufladenSanftZeigen() {
  const f = $("#m-aufladen-form"); if (!f || f.classList.contains("weg")) return;
  const r = f.getBoundingClientRect(), h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  if (r.top >= 70 && r.bottom <= h - 16) return;
  try { f.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (x) { f.scrollIntoView(false); }
}
async function aufladenEinloesen() {
  const code = $("#m-aufladen-code").value.trim(), txt = $("#m-aufladen-text");
  const lzVorher = lies("tag_laufzeit", null), warAbgelaufen = !lzVorher || lzVorher.rest < 0;
  $("#m-aufladen-ok").classList.remove("bereit");
  if (!code) return;
  $("#m-aufladen-ok").disabled = true;
  txt.className = ""; txt.textContent = "Wird geprüft …";
  schreib("auf_selbst_t", Date.now());
  const a = await tagApi("/api/tag/aufladen", { adr: meineAdresse, geheim, code }, (m) => { txt.textContent = m; });
  $("#m-aufladen-ok").disabled = false;
  if (!a.ok) { txt.className = a.schon_meins ? "ok" : "fehler"; txt.textContent = a.fehler || "Das hat nicht geklappt"; return; }
  $("#m-aufladen-code").value = "";
  txt.className = "ok";
  if (a.art === "code" && !tagGebunden) { tagStandNr++; tagGebunden = true; schreib("tag_gebunden", true); }
  txt.textContent = a.art === "admin" ? "SERVER-Meldungen aktiv ✓" : "Aufgeladen ✓ – +" + a.monate + " Monate, Codes bis " + a.bis_text;
  infoZeigen(a.art === "admin" ? "Dieses OFFK3Y bekommt jetzt die SERVER-Meldungen" : "Aufgeladen ✓ – bis " + a.bis_text);
  if (a.art !== "admin" && warAbgelaufen) hinweisFenster("Aufgeladen ✓", "Deine Laufzeit gilt jetzt bis " + a.bis_text + ". Jetzt noch: auf „Tagescode zeigen“ tippen und den Code mit dem OFFK3Y-Gerät scannen. Dann ist es wieder frei.", "ok",
    "Tagescode zeigen", () => $("#m-freischalten").onclick());
  hinweiseHolen(); tagKnoepfeZeigen();
  $("#m-tag-block").classList.remove("weg");
}
$("#m-aufladen-knopf").onclick = () => { const f = $("#m-aufladen-form"); if (f.classList.contains("weg")) aufladenOeffnen(""); else f.classList.add("weg"); };
$("#m-aufladen-ok").onclick = aufladenEinloesen;
$("#m-aufladen-datei").onchange = async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = "";
  if (!f) return;
  await jsqrLaden();
  const txt = $("#m-aufladen-text");
  try {
    const bild = await createImageBitmap(f);
    const b = Math.min(1, 1600 / Math.max(bild.width, bild.height)), c = document.createElement("canvas");
    c.width = Math.round(bild.width * b); c.height = Math.round(bild.height * b);
    const g = c.getContext("2d"); g.drawImage(bild, 0, 0, c.width, c.height);
    const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!q || !q.data) { txt.className = "fehler"; txt.textContent = "Kein QR-Code im Bild gefunden"; return; }
    aufladenEintragen(q.data.trim());
  } catch (x) { txt.className = "fehler"; txt.textContent = "Bild konnte nicht gelesen werden"; }
};
$("#m-aufladen-code").onkeydown = (e) => { if (e.key === "Enter" && !$("#m-aufladen-ok").disabled) aufladenEinloesen(); };
function aufladenEintragen(code) {
  $("#m-aufladen-code").value = String(code || "").trim();
  const txt = $("#m-aufladen-text"); txt.className = "ok";
  txt.textContent = window.SPRACHE === "en" ? "Code entered – now tap “Redeem”." : "Code eingetragen – jetzt auf „Einlösen“ tippen.";
  $("#m-aufladen-ok").classList.add("bereit");
  setTimeout(() => aufladenSanftZeigen(), 80);
}
$("#m-aufladen-code").addEventListener("input", () => $("#m-aufladen-ok").classList.remove("bereit"));
$("#m-aufladen-scan").onclick = () => { nurKontakt = false; zeigeBereich("scan"); scanHerkunft = "menue"; };

async function tagApi(weg, daten, melden) {
  const start = Date.now();
  let grund = "";
  for (let versuch = 0; ; versuch++) {
    const ab = window.AbortController ? new AbortController() : null;
    const uhr = ab ? setTimeout(() => ab.abort(), 25000) : null;
    try {
      const a = await fetch(serverBasis() + weg, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten), signal: ab ? ab.signal : undefined });
      try { return await a.json(); } catch (x) { grund = "Antwort " + a.status; }
    } catch (x) { grund = String((x && (x.name + ": " + x.message)) || x).slice(0, 80); } finally { clearTimeout(uhr); }
    if (!melden || Date.now() - start > 55000) return { ok: false, netz: true, fehler: melden ? "Server nicht erreichbar – bitte in einer Minute nochmal versuchen." + (grund ? " (" + grund + ")" : "") : "Server nicht erreichbar" };
    if (versuch === 0) { try { melden("Server wacht auf, einen Moment …"); } catch (x) {   } }
    await new Promise((w) => setTimeout(w, 4000));
  }
}
const WK_FEST = "BKaz9MBUWMvKz6RTyvGgvHpZCYo0j-02ZmznmLQJi6mNdttYtWTI8KcgCwwn8rKjRY6obg7BhG_zB49HcSQi0fY";
const WS_FEST = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY";
async function problemVerschluesseln(text, wkB64, marke) {
  marke = marke || "BVP1";
  if (marke === "BVP1" && wkB64 !== WK_FEST) throw "Sicherheitsprüfung: Der Werkstatt-Schlüssel vom Server stimmt nicht – nichts gesendet.";
  const wk = vonB64u(wkB64), te = new TextEncoder();
  const paar = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const eph = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
  const gegen = await crypto.subtle.importKey("raw", wk, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: gegen }, paar.privateKey, 256));
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const kEnc = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode(marke + " k"), z)));
  const kMac = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode(marke + " m"), z)));
  const hk = await crypto.subtle.importKey("raw", kEnc, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hm = await crypto.subtle.importKey("raw", kMac, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const nonce = crypto.getRandomValues(new Uint8Array(16)), pt = te.encode(text), ct = new Uint8Array(pt.length);
  for (let i = 0, p = 0; p < pt.length; i++) {
    const blk = new Uint8Array(await crypto.subtle.sign("HMAC", hk, kette(te.encode(marke + " strom"), nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
    for (let j = 0; j < 32 && p < pt.length; j++, p++) ct[p] = pt[p] ^ blk[j];
  }
  const kopf = kette(te.encode(marke), eph, nonce);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", hm, kette(kopf, ct))).slice(0, 16);
  return b64uKurz(kette(kopf, ct, mac));
}
function bildVerkleinern(datei) {
  return new Promise((ok, nein) => {
    const url = URL.createObjectURL(datei), img = new Image();
    img.onload = () => {
      try {
        const mach = (max, q) => { const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q); };
        let d = mach(1400, .72); if (d.length > 420000) d = mach(1100, .6); if (d.length > 420000) d = mach(900, .5);
        URL.revokeObjectURL(url); ok(d);
      } catch (x) { URL.revokeObjectURL(url); nein(x); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); nein(new Error("Bild nicht lesbar")); };
    img.src = url;
  });
}
async function adminCodecKopie(titel, text) {
  const k = crypto.getRandomValues(new Uint8Array(32)), i = hex(crypto.getRandomValues(new Uint8Array(8)));
  const L = lies("problem_antwort", {}); L[i] = b64uKurz(k);
  schreib("problem_antwort", Object.fromEntries(Object.entries(L).slice(-20)));
  const x = titel + "\nVon: " + (meinName || "–") + " · Kurier " + String(meineAdresse || "").slice(0, 8).toUpperCase() + "\n\n" + text;
  let au = String(lies("au_mein_b", "") || ""), m = "";
  try {
    const te = new TextEncoder(), ac = await crypto.subtle.importKey("raw", vonB64u(ADMIN_CODEC_FEST), { name: "ECDH", namedCurve: "P-256" }, true, []);
    const z = new Uint8Array(await window.kammer.rechnen(meinPaar.privateKey, ac));
    const kk = new Uint8Array(7 + z.length); kk.set(te.encode("OKPM1 k"), 0); kk.set(z, 7);
    const hk = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kk), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hx = hex(await crypto.subtle.digest("SHA-256", te.encode(x)));
    m = hex(new Uint8Array(await crypto.subtle.sign("HMAC", hk, te.encode("OKPM1|" + meineAdresse + "|" + i + "|" + b64uKurz(k) + "|" + hx)))).slice(0, 32);
  } catch (e) { au = ""; m = ""; }
  return problemVerschluesseln(JSON.stringify({ t: "problem", x, k: b64uKurz(k), i, adr: meineAdresse, n: meinName || "", au, m }), ADMIN_CODEC_FEST, "BVP4");
}
async function antwortenOeffnen(liste) {
  for (const h of liste) {
    if (h.a === "kn") {
      h.a = "weg"; h.ti = "Nachricht von OFFK3Y"; h.tx = "";
      try {
        const kopfText = String(h.k || "");
        if (!kopfText || !(await ecdsaOk(ADMIN_CODEC_SIG_FEST, h.s2, "OKSN2|" + kopfText))) continue;
        const kopf = JSON.parse(kopfText);
        const hc = b64uKurz(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(h.c || "")))));
        if (kopf.hc !== hc || String(kopf.e || "").toLowerCase() !== String(h.e || "").toLowerCase()) continue;
        const z = await window.kammer.rechnen(meinPaar.privateKey, await pubEinlesen(String(h.e || "")));
        const roh = vonB64u(String(h.c || "")), te = new TextEncoder(), k = new Uint8Array(5 + 32);
        k.set(te.encode("OKKN1"), 0); k.set(new Uint8Array(z), 5);
        let key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", k), "AES-GCM", false, ["decrypt"]);
        if (h.w) {
          const w = vonB64u(String(h.w));
          const ik = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: w.subarray(0, 12) }, key, w.subarray(12)));
          key = await crypto.subtle.importKey("raw", ik, "AES-GCM", false, ["decrypt"]);
        }
        h.tx = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.subarray(0, 12) }, key, roh.subarray(12)));
        h.a = "kunde"; h[HINWEIS_OK] = true;
      } catch (x) {   }
      continue;
    }
    if (h.a !== "antwort") continue;
    h.a = "weg"; h.ti = "Antwort von OFFK3Y"; h.tx = "";
    try {
      const k = (lies("problem_antwort", {}) || {})[String(h.i || "")];
      if (!k) continue;
      const roh = vonB64u(String(h.c || ""));
      const key = await crypto.subtle.importKey("raw", vonB64u(k), "AES-GCM", false, ["decrypt"]);
      h.tx = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.subarray(0, 12) }, key, roh.subarray(12)));
      h.a = "kunde"; h[HINWEIS_OK] = true;
    } catch (x) {   }
  }
}
let problemLaeuft = false;
$("#m-problem-knopf").onclick = async () => {
  if (problemLaeuft) { infoZeigen("Wird gesendet …"); return; }
  const feld = $("#frage-problem");
  let fehler = "", bild = null;
  const vorschau = $("#frage-bild-vorschau"), datei = $("#frage-bild-datei");
  const bildZeigen = () => {
    vorschau.textContent = "";
    if (!bild) { $("#frage-bild-knopf").classList.remove("weg"); return; }
    const i = document.createElement("img"); i.src = bild; i.alt = "Screenshot";
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Screenshot entfernen");
    x.onclick = () => { bild = null; bildZeigen(); };
    vorschau.append(i, x); $("#frage-bild-knopf").classList.add("weg");
  };
  $("#frage-bild-knopf").onclick = () => { datei.value = ""; datei.click(); };
  datei.onchange = async () => { const f = datei.files && datei.files[0]; if (!f) return;
    try { bild = await bildVerkleinern(f); } catch (x) { bild = null; infoZeigen("Dieses Bild ließ sich nicht öffnen."); } bildZeigen(); };
  bildZeigen();
  for (;;) {
    const off = tagGebunden || meinOffline();
    const p = bestaetigen("Problem melden", (fehler ? fehler + "\n\n" : "") + "Bitte keine Passwörter oder geheimen Inhalte hineinschreiben. Wir antworten dir hier in OFFK3Y." +
      (off ? "\n\nHier kannst du auch Probleme mit dem OFFK3Y-Gerät melden." : ""), "Senden", symbolSvg(["M12 3.5l9 16H3z", "M12 10v4", "M12 17.2v.1"], "24"));
    $("#frage-nein").textContent = "Schließen";
    anfrageFest = true;
    feld.classList.remove("weg");
    $("#frage-bild").classList.add("weg");
    let ja = false;
    try { ja = await p; } finally { anfrageFest = false; feld.blur(); feld.classList.add("weg"); $("#frage-bild").classList.add("weg"); $("#frage-nein").textContent = "Abbrechen"; }
    if (!ja) return;
    const text = feld.value.trim();
    if (!text) { fehler = "Bitte kurz beschreiben, was nicht klappt."; continue; }
    infoZeigen("Wird gesendet …");
    problemLaeuft = true;
    try {
      const w = await tagApi("/api/tag/werkstatt", {}, infoZeigen);
      if (!w || !w.ok || !w.wk_pub) throw (w && w.fehler) || "Server nicht erreichbar";
      let ver = FASSUNG;
      try { const v = (await caches.keys()).filter((x) => /^offkey-v\d+$/.test(x)).sort((p, q) => versionVon(p) - versionVon(q)).pop(); if (v) ver = v.replace("offkey-", ""); } catch (x) {   } if (ver === FASSUNG) { const s0 = await standAusSw(); if (s0) ver = "v" + s0; }
      let b64_bild = null;
      const appNr = (() => { try { return window.NotizenApp && typeof window.NotizenApp.fassung === "function" ? " · App A" + window.NotizenApp.fassung() : ""; } catch (x) { return ""; } })();
      const voll = text + (b64_bild ? "\n\n(Screenshot angehängt – in der Online-Werkstatt zu sehen)" : "") + "\n\n– OFFK3Y " + ver + appNr + (off ? " (OFFK3Y-Kurier)" : "");
      const b64 = await problemVerschluesseln(voll, w.wk_pub);
      const b64_admin = null;
      let b64_shop = null;
      try { b64_shop = await adminCodecKopie("Problem gemeldet", voll); } catch (x) { b64_shop = null; }
      const a = await tagApi("/api/tag/problem", { adr: meineAdresse, geheim, b64, b64_admin, b64_bild, b64_shop }, infoZeigen);
      if (!a.ok) throw a.fehler || "Das hat nicht geklappt";
      feld.value = "";
      merken({ wer: CHAT_BV, r: "aus", art: "hinweis", text: "Problem gemeldet", tx: text + (b64_bild ? "\n(mit Screenshot)" : ""), s: "info", t: Date.now(), ku: 1 });
      bild = null; bildZeigen();
      schreib("problem_offen", true);
      speichern(); chatListeZeigen();
      if (offenerChat === CHAT_BV) { bvEingabe(); blasenZeigen(); }
      hinweisFenster("Gemeldet ✓", "Danke! Wir schauen uns das an und antworten dir hier in OFFK3Y. Bis das Problem erledigt ist, kannst du uns im OffKey-Chat schreiben.", "ok");
      return;
    } catch (x) { fehler = "Nicht gesendet: " + String(x && x.message || x); }
    finally { problemLaeuft = false; }
  }
};
let bindetGerade = false;
async function tagBinden(text) {
  let fremd = false;
  try { const b = vonB64u(text.split("|")[0].slice(5)); fremd = (b.length === 96 || b.length === 161) && hex(b.subarray(8, 24)) !== meineAdresse; } catch (x) { fremd = false; }
  if (fremd) {
    kameraStop(); chatListeZeigen(); zeigeBereich("chats");
    await bestaetigen("Nicht verbunden", "Dieser Verbindungs-Code gehört zu einem anderen OFFK3Y. Das OFFK3Y-Gerät muss zuerst den Code DIESES OFFK3Y scannen: hier Kontakte → „Mein Code“. Dein OFFK3Y bleibt wie bisher.", "OK", warnSymbol());
    kontakteZeigen(); zeigeBereich("kon");
    return;
  }
  if (bindetGerade) return;
  {
    const jetzt = meinOffline();
    let anderes = false;
    try {
      if (jetzt) {
        const b = vonB64u(jetzt.split("|")[0].slice(PRAEFIX_BEIDE.length)), n = b[1], roh = new Uint8Array(4 + 130);
        roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(b.slice(2 + n, 2 + n + 130), 4);
        const gidJetzt = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 8));
        anderes = gidJetzt !== hex(vonB64u(text.split("|")[0].slice(5)).subarray(0, 8));
      }
    } catch (x) { anderes = false; }
    if (anderes) {
      kameraStop(); chatListeZeigen(); zeigeBereich("chats");
      if (!await bestaetigen("Anderes OFFK3Y-Gerät verbinden?", "Mit diesem OFFK3Y ist schon ein OFFK3Y-Gerät verbunden. Wenn du weitermachst, gehört ab jetzt das NEUE Gerät zu diesem OFFK3Y – das bisherige bekommt hier keinen Tagescode mehr.", "Ersetzen", warnSymbol())) return;
    }
  }
  bindetGerade = true; scanText("Wird verbunden …");
  let a;
  try { a = await tagApi("/api/tag/binden", { code: text.split("|")[0], adr: meineAdresse, geheim, pub: meinOeffentlich }, (m) => scanText(m)); } finally { bindetGerade = false; }
  if (!a.ok) {
    kameraStop(); chatListeZeigen(); zeigeBereich("chats");
    if (a.gemeldet) await bestaetigen("Gemeldet", a.fehler, "Gelesen", hakenSymbol(), "ok");
    else await bestaetigen("Nicht verbunden", String(a.fehler || "Das hat nicht geklappt").replace(/[.!?…]?\s*$/, ".") + " Dein OFFK3Y bleibt wie bisher.", "OK", warnSymbol());
    return;
  }
  tagStandNr++; tagGebunden = true; schreib("tag_gebunden", true); schreib("geraet_stand", { a: -1, o: 0 }); tagKnoepfeZeigen();
  try {
    const tb = text.split("|")[0], r = vonB64u(tb.replace(/^QRTB\./, ""));
    if (r.length === 161) { schreib("mein_tb", tb); const L = lies("geraet_gids", []) || [], g = hex(r.subarray(0, 8)); if (!L.includes(g)) schreib("geraet_gids", L.concat([g]).slice(-5)); }
  } catch (x) {   }
  { const gc = text.split("|")[1] || "";
    if (gc.startsWith(PRAEFIX_BEIDE) && eigenerCode(gc)) { try { if (await geraetCodePasst(gc)) meinOfflineSetzen(gc); } catch (x) {   } } }
  kameraStop(); chatListeZeigen(); zeigeBereich("chats");
  infoZeigen(a.umzug ? "Neu verbunden ✓" : "Verbunden ✓");
}
async function tagcodeZeigen(code) {
  let dl = deltaBauen(deltaPlatz(code.length, {}));
  if (dl && dl.f) { const d6 = deltaBauen(deltaPlatz(code.length, {}, TAGESCODE_TEILE)); if (d6) dl = d6; }
  const e = dl ? await fuerGeraet({ j: dl }) : "";
  codeZeigen(code + e, "#kon-leinwand", null, qrMalen, 9);
  if (e) deltaGezeigt(dl);
  $("#mein-voll").classList.add("fremd");
  document.querySelector("#mein-voll .mein-kopf h2").textContent = "Tagescode";
  const d = new Date(), z = (n) => String(n).padStart(2, "0");
  document.querySelector("#mein-voll .mein-kopf h2").textContent = z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear();
  $("#mein-name").textContent = window.uebersetzen ? window.uebersetzen("Tagescode") : "Tagescode";
  $("#mein-nummer").textContent = "Mit dem OFFK3Y-Gerät scannen" + (dl && dl.f && e ? " · OFFK3Y-Gerät aktualisieren empfohlen" : "");
  $("#mein-voll").classList.remove("weg");
}
function rotSymbol(s) { s.dataset.warn = "1"; return s; }
function warnSymbol() {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.dataset.warn = "1";
  s.innerHTML = '<path d="M12 3 2.5 20h19L12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.1" fill="currentColor"/>';
  return s;
}
let tagHoltGerade = false;
$("#m-freischalten").onclick = async () => {
  if (tagHoltGerade) return;
  tagHoltGerade = true;
  let a;
  try { a = await tagApi("/api/tag/holen", { adr: meineAdresse, geheim }, infoZeigen); } finally { tagHoltGerade = false; }
  if (!a.ok && a.abgelaufen) {
    aufladenOeffnen("");
    const t = $("#m-aufladen-text"); t.className = "fehler"; t.textContent = a.fehler || "";
    return;
  }
  if (!a.ok) { hinweisFenster("Kein Tagescode", a.fehler || "Das hat nicht geklappt – bitte gleich nochmal versuchen."); return; }
  verlorenListeMerken(a.code);
  tagcodeZeigen(a.code);
};
document.querySelector(".kopf-titel").addEventListener("click", () => {
  if (!(meinOffline() || tagGebunden)) return;
  if (!$("#s-haupt") || $("#s-haupt").classList.contains("weg")) return;
  $("#m-freischalten").onclick();
});
let filmSammlung = null;
const filmErledigt = new Set();
function filmTeil(text) {
  const m = text.match(/^QRF\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/);
  if (!m) return;
  const id = m[1], nr = +m[2], anzahl = +m[3];
  if (filmErledigt.has(id)) { scanText(filmUebertraegt === id ? "Wird übertragen …" : "Dieser Film ist schon angekommen ✓", "ok"); return; }
  if (!filmSammlung || filmSammlung.id !== id) filmSammlung = { id, anzahl, teile: new Map() };
  filmSammlung.teile.set(nr, m[4]);
  let art = "";
  try { art = filmSammlung.teile.has(0) ? JSON.parse(filmSammlung.teile.get(0)).art || "" : ""; } catch (x) { art = ""; }
  scanText((art === "update" ? "Update" : art === "verteiler" ? "Nachricht" : art === "kontakte" ? "Kontakte" : "Tagescodes") + ": " + filmSammlung.teile.size + " von " + anzahl + " Teilen – Kamera ruhig auf den Film halten");
  if (filmSammlung.teile.size === anzahl) filmFertig();
}
let filmUebertraegt = null;
async function filmFertig() {
  const s = filmSammlung; filmSammlung = null; filmErledigt.add(s.id);
  filmUebertraegt = s.id;
  try { await filmFertigInnen(s); } finally { filmUebertraegt = null; }
}
async function filmFertigInnen(s) {
  let kopf = null;
  try { kopf = JSON.parse(s.teile.get(0)); } catch (x) { kopf = null; }
  let text = "";
  for (let k = 1; k < s.anzahl; k++) text += s.teile.get(k);
  let ok = false;
  try {
    const b = vonB64u(text);
    ok = !!kopf && b.length === kopf.bytes && hex(await crypto.subtle.digest("SHA-256", b)) === kopf.sha;
  } catch (x) { ok = false; }
  if (ok && kopf.art === "kontakte") {
    let liste = [];
    try { liste = JSON.parse(new TextDecoder().decode(vonB64u(text))); } catch (x) { liste = []; }
    let neu = 0, da = 0; const offen = [];
    for (const c of Array.isArray(liste) ? liste.slice(0, 500) : []) {
      const adr = String(c.a || "").toLowerCase(), pub = String(c.p || "").toLowerCase();
      if (!/^[0-9a-f]{32}$/.test(adr) || !/^04[0-9a-f]{128}$/.test(pub) || adr === meineAdresse) continue;
      const vorh = kontakte.find((k) => k.adresse === adr);
      if (typeof c.g === "string" && c.g.startsWith(PRAEFIX_BEIDE)) await geraetKuerzelMerken(c.g, adr);
      if (vorh && wartetAufAnnahme(vorh)) { offen.push(vorh); continue; }
      if (vorh) { da++; continue; }
      kontakte.push({ adresse: adr, name: freierName(String(c.n || "Ohne Namen").slice(0, 48), adr), pub, offline: true });
      neu++;
    }
    for (const k of offen) {
      anfrageLaeuft = true;
      try { await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "c", { t: "zurueck" }), still: true }); } catch (y) {   } finally { anfrageLaeuft = false; }
      delete k.einseitig; delete k.verbindenT; delete k.klopfT; k.offline = true;
      vorstellZeile(k.adresse, "Vom OFFK3Y-Gerät übernommen – ihr könnt schreiben", false);
    }
    kontakte.sort(nachNamen); schreib("kontakte", kontakte);
    if (neu || offen.length) warteNochmal = true;
    filmErledigt.delete(s.id);
    kameraStop(); kontakteZeigen(); zeigeBereich("kon"); anfrageLeisteZeigen();
    hinweisFenster("Kontakte übernommen ✓", neu + (neu === 1 ? " Kontakt neu" : " Kontakte neu") + (offen.length ? ", " + offen.length + " " + (offen.length === 1 ? "Anfrage" : "Anfragen") + " erledigt" : "") + (da ? ", " + da + " " + (da === 1 ? "war" : "waren") + " schon da" : "") + ". Du kannst ihnen jetzt wieder schreiben.", "ok");
    return;
  }
  if (ok && kopf.art === "verteiler") {
    filmErledigt.delete(s.id);
    verteilerSenden(vonB64u(text), String(kopf.an || ""), typeof kopf.d === "string" ? kopf.d.toLowerCase().match(/.{8}/g) : null);
    return;
  }
  if (!ok || !kopf.ws) { filmErledigt.delete(s.id); scanText("Film beschädigt – einfach weiterlaufen lassen", "fehler"); return; }
  if (kopf.art === "update") {
    scanText("Update vollständig – wird übertragen …");
    const u = await tagApi("/api/tag/update", { b64: text });
    if (!u.ok) { filmErledigt.delete(s.id); scanText(u.fehler ? "Hat nicht geklappt: " + u.fehler : "Hat nicht geklappt – bitte den Film nochmal scannen", "fehler"); return; }
    kameraStop(); chatListeZeigen(); zeigeBereich("chats");
    infoZeigen("Neue Version " + u.v + " für OFFK3Y-Geräte angekommen ✓");
    updateKnopf();
    return;
  }
  scanText("Tagescodes vollständig – werden übertragen …");
  const a = await tagApi("/api/tag/paket", { b64: text, siegel: kopf.ws });
  if (!a.ok) { filmErledigt.delete(s.id); scanText(a.fehler ? "Hat nicht geklappt: " + a.fehler : "Hat nicht geklappt – bitte den Film nochmal scannen", "fehler"); return; }
  kameraStop(); chatListeZeigen(); zeigeBereich("chats");
  infoZeigen("Tagescodes angekommen ✓ · " + a.umschlaege + (a.umschlaege === 1 ? " Gerät" : " Geräte"));
  tagKnoepfeZeigen();
}
let verlorenLaeuft = false;
async function verlorenNachweis() {
  try { await eigeneGeraetGids(); } catch (x) {   }
  const tb = String(lies("mein_tb", "") || "").replace(/^QRTB\./, "");
  if (!tb || !meinPaar || !meineAdresse) return "";
  const roh = vonB64u(tb);
  if (roh.length !== 161 || hex(roh.subarray(8, 24)) !== meineAdresse) return "";
  const gid = hex(roh.subarray(0, 8)), t = Date.now(), te = new TextEncoder();
  const wk = await crypto.subtle.importKey("raw", vonB64u(WK_FEST), { name: "ECDH", namedCurve: "P-256" }, true, []);
  const z = new Uint8Array(await window.kammer.rechnen(meinPaar.privateKey, wk));
  const kk = new Uint8Array(7 + z.length); kk.set(te.encode("OKVL1 k"), 0); kk.set(z, 7);
  const hk = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kk), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const m = hex(new Uint8Array(await crypto.subtle.sign("HMAC", hk, te.encode("OKVL1|" + meineAdresse + "|" + gid + "|" + t)))).slice(0, 32);
  return problemVerschluesseln("VL1" + JSON.stringify({ a: meineAdresse, g: gid, t, tb, m }), WK_FEST);
}
$("#m-verloren").onclick = async () => {
  $("#frage-box").classList.add("rot");
  let ja = false;
  try {
    ja = await bestaetigen("OFFK3Y-Gerät als verloren melden?", "Das OFFK3Y-Gerät bekommt ab sofort keinen Tagescode mehr. Wieder freischalten kann es nur der OFFK3Y-Service.", "Melden", warnSymbol());
  } finally { $("#frage-box").classList.remove("rot"); }
  if (!ja || verlorenLaeuft) return;
  verlorenLaeuft = true;
  let a;
  let nachweis = "";
  try { nachweis = await verlorenNachweis(); } catch (x) { nachweis = ""; }
  try { a = await tagApi("/api/tag/verloren", { adr: meineAdresse, geheim, nachweis }, infoZeigen); } finally { verlorenLaeuft = false; }
  const nichtsMehr = !a.ok && /kein Handy verbunden/i.test(a.fehler || "");
  if (a.ok || nichtsMehr) {
    onlineZurueck();
    infoZeigen(a.ok ? "Gemeldet ✓ – dein OFFK3Y-Kurier ist jetzt wieder ein OFFK3Y ohne Gerät" : "Kein OFFK3Y-Gerät mehr verbunden – dein OFFK3Y-Kurier ist jetzt wieder ein OFFK3Y ohne Gerät");
    setTimeout(() => { try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   } location.reload(); }, 1800);
    return;
  }
  melde(a.fehler || "Melden ging nicht – bitte nochmal versuchen", "fehler");
};


const NEIN_GRENZE = 5;
const SPERR_ANTWORT_PAUSE = 60 * 60000;
var sperrAntwortLaeuft = false;
function gesperrtListe() { const g = lies("gesperrt", {}); return g && typeof g === "object" ? g : {}; }
function istGesperrt(adr) { return !!(adr && gesperrtListe()[adr]); }
function sperrSymbol() { return symbolSvg(["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", "M6 6l12 12"], "20"); }
function gesperrtKandidaten() {
  const g = gesperrtListe();
  return Object.keys(g).filter((a) => g[a] && g[a].p && !kontakte.some((c) => c.adresse === a))
    .map((a) => ({ adresse: a, pub: g[a].p, name: g[a].m || "Unbekannt", klopfer: true }));
}
function sperrEintragen(adr, pub, name, grund) {
  const g = gesperrtListe();
  g[adr] = { p: pub || (g[adr] && g[adr].p) || "", m: String(name || "").slice(0, 48), t: Date.now(), grund };
  schreib("gesperrt", g);
  klopferWeg(adr); warteVerwerfen(adr);
  const vo = lies("verbinden_offen", {}); if (vo[adr]) { delete vo[adr]; schreib("verbinden_offen", vo); }
}
function sperrAustragen(adr) {
  const g = gesperrtListe(); delete g[adr]; schreib("gesperrt", g);
  const z = lies("nein_zaehler", {}); delete z[adr]; schreib("nein_zaehler", z);
}
function sperrAnzeigeAuffrischen() {
  try { chatListeZeigen(); } catch (x) {   }
  try { if (bereich === "kon") kontakteZeigen(); } catch (x) {   }
  try { anfrageLeisteZeigen(); } catch (x) {   }
}
async function kontaktBlockieren(adr) {
  const k = kontakte.find((c) => c.adresse === adr); if (!k) return;
  if (!await bestaetigen("„" + k.name + "“ blockieren?", "Nachrichten und Anfragen von „" + k.name + "“ kommen dann nicht mehr bei dir an. „" + k.name + "“ erfährt davon nichts. Aufheben kannst du das jederzeit wieder (Kontakt, Chat-Liste oder Rad im Chat).", "Blockieren", sperrSymbol())) return;
  sperrEintragen(adr, k.pub, k.name, "hand");
  sperrAnzeigeAuffrischen();
  melde("„" + k.name + "“ blockiert", "ok");
}
async function kontaktEntblockieren(adr) {
  const e = gesperrtListe()[adr]; if (!e) return;
  const name = (kontakte.find((c) => c.adresse === adr) || {}).name || e.m || "Unbekannt";
  if (!await bestaetigen("Blockierung von „" + name + "“ aufheben?", "Nachrichten und Anfragen von „" + name + "“ kommen dann wieder bei dir an. Was in der Zwischenzeit geschickt wurde, bleibt weg.", "Aufheben", rotSymbol(sperrSymbol()))) return;
  sperrAustragen(adr);
  sperrAnzeigeAuffrischen();
  melde("Blockierung von „" + name + "“ aufgehoben", "ok");
}
function sperrMenuePunkt(adr) {
  return istGesperrt(adr) ? { text: "Blockierung aufheben", symbol: sperrSymbol(), tun: () => kontaktEntblockieren(adr) }
    : { text: "Kontakt blockieren", symbol: sperrSymbol(), rot: true, tun: () => kontaktBlockieren(adr) };
}
async function sperrAntwortSenden(kand) {
  sperrAntwortLaeuft = true;
  try { await ruf("/api/senden", { an: kand.adresse, code: await paketBauen(kand, "c", { t: "gesperrt" }) }); } catch (y) {   }
  finally { sperrAntwortLaeuft = false; }
}
function gesperrtVerwerfen(auf) {
  const e = gesperrtListe()[auf.k.adresse];
  if (!e || e.grund !== "nein" || auf.art !== "codeanfrage" || !auf.inhalt || auf.inhalt.t !== "verbinden") return;
  if (Date.now() - (e.at || 0) < SPERR_ANTWORT_PAUSE) return;
  const g = gesperrtListe(); if (g[auf.k.adresse]) { g[auf.k.adresse].at = Date.now(); schreib("gesperrt", g); }
  sperrAntwortSenden({ adresse: auf.k.adresse, pub: auf.k.pub || e.p, name: e.m || "Unbekannt" });
}
async function neinSenden(adr, kand) {
  const z = lies("nein_zaehler", {}); z[adr] = (z[adr] || 0) + 1; schreib("nein_zaehler", z);
  if (z[adr] < NEIN_GRENZE) {
    try { await ruf("/api/senden", { an: adr, code: await paketBauen(kand, "c", { t: "ablehnen" }) }); } catch (y) {   }
    return false;
  }
  await sperrAntwortSenden(kand);
  sperrEintragen(adr, kand.pub, kand.name, "nein");
  const g = gesperrtListe(); if (g[adr]) { g[adr].at = Date.now(); schreib("gesperrt", g); }
  hinweisFenster("Anfragen von „" + kand.name + "“ blockiert", "Du hast „" + kand.name + "“ " + NEIN_GRENZE + "-mal abgelehnt. Weitere Anfragen kommen nicht mehr an. Aufheben: Kontakte → ganz unten „Blockiert“.", "info");
  sperrAnzeigeAuffrischen();
  return true;
}
function anfrageGesperrtEmpfangen(k) {
  kontakte = kontakte.filter((c) => c.adresse !== k.adresse); schreib("kontakte", kontakte);
  { const vorWeg = nachrichten; nachrichten = nachrichten.filter((e) => e.wer !== k.adresse); geraetWegMerken(vorWeg.filter((x) => !nachrichten.includes(x))); } speichern();
  try { chatListeZeigen(); kontakteZeigen(); } catch (y) {   }
  if (offenerChat === k.adresse && bereich === "chat") zeigeBereich("chats");
  hinweisFenster("Kontaktanfrage blockiert", "Kontaktanfrage blockiert, da Gegenseite mehrfach die Einladung abgelehnt hat.", "info");
}

async function nachScanFragen(adr) {
  const k0 = kontakte.find((c) => c.adresse === adr); if (!k0) return;
  const a = await festFenster("„" + k0.name + "“ hinzugefügt ✓", "Schick „" + k0.name + "“ deinen Code – „" + k0.name + "“ wird gefragt, ob ihr euch verbindet. Sagt „" + k0.name + "“ ja, seid ihr verbunden.", "Meinen Code senden", "Schließen");
  const k = kontakte.find((c) => c.adresse === adr); if (!k) return;
  if (a === "ja") { verbindenSenden(k); return; }
  if (a !== "nein") return;
  kontakte = kontakte.filter((c) => c.adresse !== adr); schreib("kontakte", kontakte);
  kontakteZeigen(); try { chatListeZeigen(); } catch (x) {   }
}
async function verbindenSenden(k) {
  let ok = false;
  for (const p of [k.pq, k.pq2]) if (p) { delete p.aus; delete p.ausNeu; }
  for (const e of Array.isArray(k.gs) ? k.gs : []) e.o = 0;
  schreib("kontakte", kontakte);
  anfrageLaeuft = true;
  try { const r = await ruf("/api/senden", { an: k.adresse, code: await paketBauen(k, "c", { t: "verbinden", n: String(meinName || "").slice(0, 48) }) }); ok = !!(r && r.ok); } catch (y) { ok = false; } finally { anfrageLaeuft = false; }
  if (!ok) { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
  k.verbindenT = Date.now(); schreib("kontakte", kontakte);
  vorstellZeile(k.adresse, "Anfrage gesendet – sobald „" + k.name + "“ annimmt, seid ihr verbunden und könnt euch schreiben", false);
  melde("Anfrage an „" + k.name + "“ gesendet ✓", "ok");
  anfrageLeisteZeigen();
}
function kontaktErsetzen(alt, neu) {
  neu.name = alt.name;
  neu.alt = [...new Set((alt.alt || []).concat([alt.adresse]))].slice(-5);
  if (alt.pub && alt.pub !== neu.pub) neu.pubs = [...new Set([alt.pub].concat(alt.pubs || []))].slice(0, 4);
  for (const x of ["offline", "farbe"]) if (alt[x] !== undefined && neu[x] === undefined) neu[x] = alt[x];
  for (const e of nachrichten) if (e.wer === alt.adresse) e.wer = neu.adresse;
  adresseUmziehen(alt.adresse, neu.adresse, neu.pub);
  kontakte = kontakte.filter((c) => c !== alt && c.adresse !== alt.adresse);
  if (!kontakte.includes(neu)) kontakte.push(neu);
  kontakte.sort(nachNamen); schreib("kontakte", kontakte); speichern();
  setTimeout(() => { gruppenNachschicken(neu.adresse); }, 1500);
  setTimeout(() => { geraetCodeAn(neu.adresse); }, 3000);
}
async function gruppenNachschicken(adr) {
  const k = kontakte.find((c) => c.adresse === adr && c.pub); if (!k) return;
  for (const g of gruppen.filter((x) => x.m.includes(adr))) {
    try { const p = await paketBauen(k, "gi", null, g); if (p) await ruf("/api/senden", { an: adr, code: p, still: true }); } catch (x) {   }
    await new Promise((ok) => setTimeout(ok, 1100));
  }
}
const gleicherName = (adr, name) => kontakte.find((c) => c.adresse !== adr && c.name.trim().toLowerCase() === String(name || "").trim().toLowerCase());
const VERBINDEN_NEIN_PAUSE = 10 * 60000;
function neinFrisch(adr) { const t = lies("verbinden_nein", {})[adr]; return !!t && Date.now() - t < VERBINDEN_NEIN_PAUSE; }
function neinMerken(adr) {
  const n = lies("verbinden_nein", {}), jetzt = Date.now();
  for (const a of Object.keys(n)) if (jetzt - n[a] > VERBINDEN_NEIN_PAUSE) delete n[a];
  n[adr] = jetzt; schreib("verbinden_nein", n);
}
async function verbindenEmpfangen(k, x, st, sb) {
  const name = String(x.n || k.name || "Unbekannt").trim().slice(0, 48) || "Unbekannt";
  const schon = kontakte.find((c) => c.adresse === k.adresse);
  st = standGut(st); if (!(sb && typeof sb === "object")) sb = null;
  if (st && st.gb) {
    let echt = false;
    try { echt = !!sb && typeof sb.i === "string" && /^[0-9a-f]{16}$/.test(sb.i) && await briefSiegelOk(sb.i, vonB64u(sb.p), vonB64u(sb.s)); } catch (y) { echt = false; }
    if (!echt) { st.gb = 0; sb = null; }
  }
  try { torStandHolen(true); } catch (y) {   }
  const stand = (n) => () => standAnzeige(st, n);
  if (schon && schon.getrennt) {
    if (neinFrisch(k.adresse) || festOffen.has("v" + k.adresse)) return;
    festOffen.add("v" + k.adresse);
    try {
      const a = await festFenster("„" + schon.name + "“ möchte sich mit dir verbinden", (schon.getrennt === "ich" ? "Du hast „" + schon.name + "“ abgelehnt. Sagst du jetzt ja, seid ihr wieder verbunden und könnt euch schreiben." : "Sagst du ja, seid ihr verbunden und könnt euch schreiben."), "Ja, verbinden", "Nein", stand(schon.name));
      const da = kontakte.find((c) => c.adresse === k.adresse && c.getrennt);
      if (!a || !da) return;
      if (a !== "ja") { neinMerken(da.adresse); melde("Abgelehnt – keine Verbindung mit „" + da.name + "“", "ok"); return; }
      delete da.getrennt; delete da.einseitig; delete da.verbindenT; schreib("kontakte", kontakte);
      anfrageLaeuft = true;
      try { await ruf("/api/senden", { an: da.adresse, code: await paketBauen(da, "c", { t: "verbunden", n: String(meinName || "").slice(0, 48) }) }); } catch (y) {   } finally { anfrageLaeuft = false; }
      vorstellZeile(da.adresse, "Du hast angenommen – ihr seid wieder verbunden ✓", true);
      hinweisFenster("„" + da.name + "“ ist jetzt verbunden ✓", "Ihr seid verbunden – ihr könnt euch jetzt schreiben.", "ok", undefined, undefined, stand(da.name));
    } finally { festOffen.delete("v" + k.adresse); }
    return;
  }
  if (schon) {
    if (schon.einseitig) { delete schon.einseitig; delete schon.verbindenT; schreib("kontakte", kontakte); }
    anfrageLaeuft = true;
    try { await ruf("/api/senden", { an: schon.adresse, code: await paketBauen(schon, "c", { t: "verbunden", n: String(meinName || "").slice(0, 48) }) }); } catch (y) {   } finally { anfrageLaeuft = false; }
    vorstellZeile(schon.adresse, "„" + schon.name + "“ hat dir seinen Code gesendet – ihr seid jetzt verbunden ✓", true);
    hinweisFenster("„" + schon.name + "“ ist jetzt verbunden ✓", "Ihr habt euch gegenseitig – ihr könnt euch jetzt schreiben.", "ok", undefined, undefined, stand(schon.name));
    return;
  }
  if (neinFrisch(k.adresse)) return;
  { const kl = lies("klopfer", {}); if (kl[k.adresse] && kl[k.adresse].s === "nein") { delete kl[k.adresse].s; schreib("klopfer", kl); } }
  { const vo = lies("verbinden_offen", {}), alt = vo[k.adresse] || {};
    if (!st) st = standGut(alt.st); if (!sb && alt.sb && typeof alt.sb === "object") sb = alt.sb;
    vo[k.adresse] = { n: name, p: k.pub, t: alt.t || Date.now() }; if (st) vo[k.adresse].st = st; if (sb) vo[k.adresse].sb = sb;
    schreib("verbinden_offen", vo); }
  if (festOffen.has("v" + k.adresse)) return;
  festOffen.add("v" + k.adresse);
  try {
    const oa = !!((lies("klopfer", {})[k.adresse] || {}).oa);
    const a = await festFenster("„" + name + "“ möchte sich mit dir verbinden", (oa ? "⚠ Noch ohne Ausweis – nur annehmen, wenn du die Person kennst. " : "") + "Sagst du ja, seid ihr verbunden und könnt euch schreiben. Sagst du nein, kann „" + name + "“ dich nicht kontaktieren.", "Ja, verbinden", "Nein", stand(name));
    if (!a || kontakte.some((c) => c.adresse === k.adresse)) return;
    if (!lies("verbinden_offen", {})[k.adresse]) { melde("„" + name + "“ hat die Anfrage zurückgezogen", "fehler"); return; }
    { const vo = lies("verbinden_offen", {}); delete vo[k.adresse]; schreib("verbinden_offen", vo); }
    const kand = { adresse: k.adresse, pub: k.pub, name };
    if (a === "ja") {
      const alt = gleicherName(k.adresse, name);
      const ersetzen = alt && await bestaetigen("Neues Handy von „" + alt.name + "“?", "„" + alt.name + "“ ist schon dein Kontakt. Ist das sein neues Handy? Dann zieht „" + alt.name + "“ mit allen Chats und Gruppen dorthin um.", "Ja, umziehen", personSymbol());
      const neu = { adresse: k.adresse, name: ersetzen ? alt.name : freierName(name, k.adresse), pub: k.pub };
      if (st) { if (st.tr !== null) neu.tor = st.tr === 1; if (st.ap) neu.app = true; if (st.og) neu.offline = true; neu.standT = Date.now(); }
      if (ersetzen) kontaktErsetzen(alt, neu); else { kontakte.push(neu); kontakte.sort(nachNamen); schreib("kontakte", kontakte); }
      klopferWeg(k.adresse);
      try { await ruf("/api/senden", { an: neu.adresse, code: await paketBauen(neu, "c", { t: "verbunden", n: String(meinName || "").slice(0, 48) }) }); } catch (y) {   }
      if (bereich === "kon") kontakteZeigen();
      try { chatListeZeigen(); } catch (y) {   }
      setTimeout(() => { geraetCodeAn(neu.adresse); }, 1200);
      if (sb) { try { await briefVomKontakt(neu, sb); } catch (y) {   } }
      hinweisFenster("„" + name + "“ ist jetzt dein Kontakt ✓", "Ihr seid verbunden – ihr könnt euch jetzt schreiben.", "ok");
      warteNochmal = true; setTimeout(() => postHolen(true), 800);
    } else {
      neinMerken(k.adresse);
      if (await neinSenden(k.adresse, kand)) return;
      const kl = lies("klopfer", {}); if (kl[k.adresse]) { kl[k.adresse].s = "nein"; kl[k.adresse].at = Date.now(); schreib("klopfer", kl); }
      warteVerwerfen(k.adresse);
      melde("Abgelehnt – keine Verbindung mit „" + name + "“", "ok");
    }
  } finally { festOffen.delete("v" + k.adresse); }
}
async function geraetCodeAn(adr) {
  const c = meinOffline(), k = kontakte.find((x) => x.adresse === adr && x.pub && !x.getrennt); if (!c || !k) return;
  try { const p = await paketBauen(k, "q", { c, s: 1 }); const a = p ? await ruf("/api/senden", { an: adr, code: p, still: true }) : null; if (a && a.ok) geraetTeilGesendet(adr, c); } catch (x) {   }
}
function geraetTeilGesendet(adr, c) { const g = lies("geraet_teil_an", {}); g[adr] = kurzHash(String(c).split("|")[0]); schreib("geraet_teil_an", g); }
function verbundenEmpfangen(k, x) {
  if (k.getrennt && !k.verbindenT) return;
  const war = !!k.verbindenT || !!k.einseitig || !!k.getrennt;
  delete k.einseitig; delete k.getrennt; delete k.verbindenT; schreib("kontakte", kontakte);
  setTimeout(() => { geraetCodeAn(k.adresse); }, 1200);
  if (!war) return;
  setTimeout(() => { huelleZustandSenden(k); }, 1500);
  vorstellZeile(k.adresse, "„" + k.name + "“ hat angenommen – ihr seid jetzt verbunden ✓", true);
  try { torStandHolen(true); } catch (y) {   }
  hinweisFenster("„" + k.name + "“ hat angenommen ✓", "Ihr seid verbunden – ihr könnt euch jetzt schreiben.", "ok", undefined, undefined, () => standAnzeige(standVonKontakt(k), k.name));
}

function infoSymbol() {
  const w = document.createElement("span"); w.className = "info-marke";
  w.appendChild(symbolSvg(["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", "M12 11v5.5", "M12 7.6v.1"], "22"));
  const t = document.createElement("b"); t.textContent = "Info"; w.appendChild(t);
  return w;
}

var anfrageLaeuft = false;
function wartetAufAnnahme(k) { return !!(k && k.einseitig && !k.getrennt && k.pub); }
ruf = ((alt) => async function (weg, daten) {
  const k = weg === "/api/senden" && daten && typeof daten.an === "string" ? kontakte.find((c) => c.adresse === daten.an) : null;
  if (wartetAufAnnahme(k) && !anfrageLaeuft && !istKlopf(String(daten.code || ""))) {
    if (!daten.still && !daten.leise) melde("Noch nicht verbunden – „" + k.name + "“ muss deine Anfrage erst annehmen", "fehler");
    return { ok: false, fehler: "Noch nicht verbunden" };
  }
  return alt.apply(this, arguments);
})(ruf);
function anfrageLeisteZeigen() {
  const f = $("#chat-feld"), ein = f && f.closest(".eingabe"); if (!ein) return;
  let l = document.getElementById("anfrage-leiste");
  if (!l) { l = document.createElement("div"); l.id = "anfrage-leiste"; l.className = "weg"; ein.parentNode.insertBefore(l, ein); }
  const k = kontakte.find((c) => c.adresse === offenerChat);
  const gesp = !!(k && istGesperrt(k.adresse));
  const grp = gruppeVon(offenerChat);
  const zu = !offenerChat || offenerChat === CHAT_MEHRERE || adminChat(offenerChat) || offenerChat === CHAT_BV ? ""
    : grp ? (!grp.m.length || grp.m.some((a) => kontakte.some((x) => x.adresse === a && x.pub) || (grp.pk && grp.pk[a])) ? "" : "m")
    : istGruppe(offenerChat) ? "" : !k ? "u" : !k.pub ? "c" : k.getrennt ? "t" : "";
  const an = gesp || wartetAufAnnahme(k) || !!zu;
  l.classList.toggle("weg", !an); ein.classList.toggle("anfrage-zu", an);
  if (an && document.activeElement === f) f.blur();
  if (!an) { l.dataset.s = ""; return; }
  const s = gesp ? "b" : zu || (k.verbindenT ? "w" : "n");
  l.classList.toggle("leer", s === "w");
  const schl = s + offenerChat + (k && k.getrennt || "") + (s === "c" && istOfflineKurier() ? "o" : "");
  if (l.dataset.s === schl) return;
  l.dataset.s = schl; l.textContent = "";
  if (s === "w") return;
  if (zu) {
    const p = document.createElement("p"); p.className = "zu-grund";
    p.textContent = s === "m" ? "Niemand aus dieser Gruppe steht in deinen Kontakten – schreiben geht nicht."
      : s === "u" ? "Diese Nachricht kam von jemandem, der nicht in deinen Kontakten steht."
      : s === "c" ? "Für Nachrichten an " + k.name + " fehlt noch sein Kontakt-Code. Lass ihn dir zeigen und scanne ihn: Kontakte → Plus unten rechts." +
        (istOfflineKurier() ? " Geheime Codes weiterleiten geht schon jetzt." : "")
      : getrenntGrund(k) +
        " – ihr seid nicht verbunden. Nachrichten an „" + k.name + "“ gehen nicht. Wieder verbinden: eure Kontakt-Codes persönlich scannen.";
    l.appendChild(p);
    return;
  }
  if (s === "b") {
    const p = document.createElement("p"); p.textContent = "Du hast „" + k.name + "“ blockiert."; l.appendChild(p);
    const b = document.createElement("button"); b.type = "button"; b.className = "senden"; b.textContent = "Blockierung aufheben";
    b.onclick = () => kontaktEntblockieren(k.adresse); l.appendChild(b);
    return;
  }
  const t = document.createElement("p");
  t.textContent = s === "w" ? "Anfrage gesendet – du kannst schreiben, sobald „" + k.name + "“ annimmt."
    : "„" + k.name + "“ hat dich noch nicht. Schick deinen Code – erst wenn „" + k.name + "“ annimmt, könnt ihr schreiben.";
  l.appendChild(t);
  if (s !== "w") {
    const b = document.createElement("button"); b.type = "button"; b.className = "senden"; b.textContent = "Meinen Code senden";
    b.onclick = () => verbindenSenden(k); l.appendChild(b);
  }
}
setInterval(() => { if (!document.hidden) anfrageLeisteZeigen(); }, 500);
chatOeffnen = ((alt) => function () { const w = alt.apply(this, arguments); try { anfrageLeisteZeigen(); } catch (x) {   } return w; })(chatOeffnen);
function verbindenOffeneZeigen() {
  const vo = lies("verbinden_offen", {});
  for (const a of Object.keys(vo)) {
    if (kontakte.some((c) => c.adresse === a)) { delete vo[a]; schreib("verbinden_offen", vo); continue; }
    if (festOffen.has("v" + a)) continue;
    verbindenEmpfangen({ adresse: a, pub: vo[a].p, name: vo[a].n, klopfer: true }, { t: "verbinden", n: vo[a].n }, vo[a].st, vo[a].sb);
  }
}
klopfFensterPruefen = ((alt) => function () { const w = alt.apply(this, arguments); try { verbindenOffeneZeigen(); } catch (x) {   } return w; })(klopfFensterPruefen);
function torEcht() { return !!window.NotizenApp || /\.onion$/i.test(String(location.hostname || "")); }
var torServer = null;
var meinTor = torEcht();
var torGeprueft = 0, torLaeuft = null;
function torStandHolen(sofort) {
  if (torEcht()) { const alt = meinTor; meinTor = true; if (alt !== meinTor) torWechselMelden(); return Promise.resolve(); }
  if (!sofort && torGeprueft && Date.now() - torGeprueft < 15000) return Promise.resolve();
  torGeprueft = Date.now();
  return fetch(serverBasis() + "/api/weg", { cache: "no-store" }).then((a) => a.json()).then((a) => {
    torServer = a && typeof a.tor === "boolean" ? a.tor : null;
    const alt = meinTor; meinTor = torServer === true;
    if (alt !== meinTor) { torWechselMelden(); torNeuZeigen(); }
  }).catch(() => {   });
}
var torMeldetGerade = false;
async function torWechselMelden() {
  if (torMeldetGerade) return; torMeldetGerade = true;
  try {
    for (const k of kontakte.filter((x) => x.pub && !x.einseitig && x.adresse !== meineAdresse)) {
      await huelleZustandSenden(k);
      await new Promise((ok) => setTimeout(ok, 1100));
    }
  } finally { torMeldetGerade = false; }
}
setTimeout(torStandHolen, 3000);
setInterval(() => { if (!document.hidden) { torStandHolen(); try { torKopf(); } catch (x) {   } } }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) torStandHolen(true); });
let torZeigenUhr = 0;
var torGross;
function torFremdMerken(a, an, gold) {
  let neu = false;
  for (const g of gruppen) if (Array.isArray(g.m) && g.m.includes(a)) {
    g.tor = g.tor || {}; if (g.tor[a] !== an) { g.tor[a] = an; neu = true; }
    g.gold = g.gold || {}; if ((g.gold[a] || "") !== (gold || "")) { g.gold[a] = gold || ""; neu = true; }
  }
  if (neu) { schreib("gruppen", gruppen); torNeuZeigen(); }
}
function torStandVon(adr) {
  if (adr === CHAT_BV) return window.NotizenApp ? true : (typeof meinTor === "boolean" ? meinTor : null);
  if (!istGruppe(adr)) { const k = kontakte.find((x) => x.adresse === adr); return k && typeof k.tor === "boolean" ? k.tor : null; }
  const g = gruppeVon(adr); if (!g || !Array.isArray(g.m)) return null;
  if (meinTor === false) return false;
  let alle = true;
  for (const a of g.m) {
    if (a === meineAdresse) continue;
    const k = kontakte.find((x) => x.adresse === a);
    const t = k && typeof k.tor === "boolean" ? k.tor : g.tor ? g.tor[a] : undefined;
    if (t === false) return false;
    if (t !== true) alle = false;
  }
  return alle ? true : null;
}
function torZeichen(adr) {
  const st = torStandVon(adr); if (st === null) return null;
  if (istGruppe(adr)) return st ? "1" + gruppeGold(adr) : "0";
  let g = "";
  if (!istGruppe(adr)) { const k = kontakte.find((x) => x.adresse === adr); g = k && k.offline ? "g" : k && k.sb ? "b" : ""; }
  return (st ? "1" : "0") + g;
}
function meinGold() { return istOfflineKurier() ? "g" : briefMein() ? "b" : ""; }
window.meinGold = meinGold;
function gruppeGold(adr) {
  const g = gruppeVon(adr); if (!g || !Array.isArray(g.m)) return "";
  const alle = [meinGold()];
  for (const a of g.m) {
    if (a === meineAdresse) continue;
    const k = kontakte.find((x) => x.adresse === a);
    alle.push(k ? (k.offline ? "g" : k.sb ? "b" : "") : (g.gold && g.gold[a]) || "");
  }
  return alle.includes("") ? "" : alle.includes("b") ? "m" : "g";
}
window.torZeichen = torZeichen;
function standVonPaket(d) {
  return { tr: d.tr === 1 ? 1 : d.tr === 0 ? 0 : null, ap: d.ap === 1 ? 1 : 0, og: d.og === 1 ? 1 : 0, gb: d.sb && typeof d.sb === "object" && typeof d.sb.b === "string" && d.sb.b ? 1 : 0 };
}
function standVonKontakt(k) {
  return { tr: k && typeof k.tor === "boolean" ? (k.tor ? 1 : 0) : null, ap: k && k.app ? 1 : 0, og: k && k.offline ? 1 : 0, gb: k && k.sb ? 1 : 0 };
}
function standGut(s) {
  if (!s || typeof s !== "object") return null;
  const r = { tr: s.tr === 1 ? 1 : s.tr === 0 ? 0 : null, ap: s.ap === 1 ? 1 : 0, og: s.og === 1 ? 1 : 0, gb: s.gb === 1 ? 1 : 0 };
  return r.tr === null && !r.og && !r.gb ? null : r;
}
function standAnzeige(s, name) {
  s = standGut(s); if (!s) return null;
  const n = "„" + name + "“", ich = window.NotizenApp ? true : (typeof meinTor === "boolean" ? meinTor : null);
  const gold = !!(s.og || s.gb), meinGeraet = istOfflineKurier(), meinGold = meinGeraet || !!briefMein();
  let tor = "";
  if (s.tr === 1) tor = s.ap ? (ich === false ? n + " hat die OFFK3Y-App und schreibt über Tor. Du selbst bist gerade ohne Tor – der Server sieht deine IP-Adresse."
                                              : n + " hat die OFFK3Y-App – ihr könnt sicher und anonym über Tor schreiben.")
    : n + " schreibt über Tor – der Server sieht seine IP-Adresse nicht." + (ich === false ? " Du selbst bist gerade ohne Tor – der Server sieht deine IP-Adresse." : "");
  else if (s.tr === 0) tor = ich === false ? "Achtung – " + n + " nutzt kein Tor, du auch nicht. Damit ließe sich nachvollziehen, von welchem Anschluss zu welchem geschrieben wird."
    : "Achtung – " + n + " nutzt kein Tor. Der Server sieht seine IP-Adresse." + (ich === true ? " Du selbst bist über Tor geschützt." : "");
  let g = "";
  if (gold) {
    const was = s.og && s.gb ? "ein OFFK3Y-Gerät und einen Goldbrief" : s.og ? "ein OFFK3Y-Gerät" : "einen Goldbrief";
    g = n + " hat " + was + (s.og && meinGeraet ? " – ihr könnt sogar komplett offline über eure Geräte schreiben."
      : meinGold ? " – eure Nachrichten liegen in zwei Umschlägen."
      : s.og ? ". Mit Goldbrief oder eigenem Gerät lägen eure Nachrichten in zwei Umschlägen." : ". Mit einem eigenen Goldbrief lägen eure Nachrichten in zwei Umschlägen.");
  }
  return { w: !gold ? (s.tr === null ? "" : s.tr ? "1" : "0") : (s.tr === 0 ? "0" : "1") + (s.og ? "g" : "b"), art: s.tr === 0 ? "rot" : s.og ? "gold" : "blau", tor, gold: g };
}
function standFuellen(k, a) {
  k.textContent = ""; k.className = "schutz-kasten fs-" + a.art;
  const kopf = document.createElement("div"); kopf.className = "fs-kopf";
  const w = document.createElement("i"); w.className = "fs-w"; w.setAttribute("aria-hidden", "true"); if (a.w) w.dataset.tor = a.w; kopf.appendChild(w);
  const t = document.createElement("p"); t.className = "fs-tor"; t.textContent = a.tor || a.gold; kopf.appendChild(t);
  k.appendChild(kopf);
  if (a.tor && a.gold) { const g = document.createElement("p"); g.className = "fs-gold"; g.textContent = a.gold; k.appendChild(g); }
  return k;
}
window.standFuellen = standFuellen; window.standAnzeige = standAnzeige; window.standVonKontakt = standVonKontakt;
function standKasten(a) {
  let k = document.getElementById("frage-stand");
  if (!a) { if (k) k.classList.add("weg"); return; }
  if (!k) { k = document.createElement("div"); k.id = "frage-stand"; $("#frage-text").insertAdjacentElement("afterend", k); }
  standFuellen(k, a);
}
const standFrisch = new Map(), standGefragt = new Map(), standGeantwortet = new Map();
function standZeit(adr) {
  const k = kontakte.find((x) => x.adresse === adr);
  return Math.max(standFrisch.get(adr) || 0, (k && k.standT) || 0);
}
window.standZeit = standZeit;
function standGekommen(k) {
  const jetzt = Date.now(); standFrisch.set(k.adresse, jetzt);
  if (!k.standT || jetzt - k.standT > 60000) { k.standT = jetzt; schreib("kontakte", kontakte); }
  try { if (window.kontaktSchutzNeu) window.kontaktSchutzNeu(k.adresse); } catch (x) {   }
}
async function standFragen(adr) {
  const k = kontakte.find((x) => x.adresse === adr && x.pub && !x.getrennt && !x.einseitig);
  if (!k || (typeof istGesperrt === "function" && istGesperrt(adr))) return false;
  if (Date.now() - (standGefragt.get(adr) || 0) < 60000) return true;
  standGefragt.set(adr, Date.now());
  try { const p = await paketBauen(k, "h", { sf: 1 }); if (!p) return false; const a = await ruf("/api/senden", { an: adr, code: p, still: true }); return !!(a && a.ok); } catch (x) { return false; }
}
window.standFragen = standFragen;
const GS_NACHFRAGE = [15, 45, 120, 300, 900, 3600].map((s) => s * 1000), gsGefragt = new Map();
async function gsNachfragen() {
  for (const k of kontakte.filter((x) => x.pub && !x.einseitig && gsStand(x) === "warten")) {
    if (typeof istGesperrt === "function" && istGesperrt(k.adresse)) continue;
    const g = gsGefragt.get(k.adresse) || { n: 0, t: Date.now() }; gsGefragt.set(k.adresse, g);
    if (Date.now() - g.t < GS_NACHFRAGE[g.n]) continue;
    g.t = Date.now();
    try { const p = await paketBauen(k, "h", { sf: 1 }), a = p && await ruf("/api/senden", { an: k.adresse, code: p, still: true }); if (a && a.ok) g.n = Math.min(g.n + 1, GS_NACHFRAGE.length - 1); } catch (x) {   }
  }
}
setInterval(() => { if (meineAdresse && geheim && startFertig) gsNachfragen().catch(() => {}); }, 15000);
function standAntworten(k) {
  if (Date.now() - (standGeantwortet.get(k.adresse) || 0) < 30000) return;
  standGeantwortet.set(k.adresse, Date.now());
  setTimeout(() => { huelleZustandSenden(k); }, 400);
}
function torNeuZeigen() {
  clearTimeout(torZeigenUhr);
  torZeigenUhr = setTimeout(() => { try { if (!$("#t-chats").classList.contains("weg")) chatListeZeigen(); } catch (x) {   }
    try { if (typeof bereich !== "undefined" && bereich === "kon") kontakteZeigen(); } catch (x) {   }
    torKopf(); }, 400);
}
function torKopf() {
  const h = document.getElementById("chat-name"); if (!h || !h.parentElement) return;
  let s = document.getElementById("tor-kopf");
  if (!s) { s = document.createElement("span"); s.id = "tor-kopf"; s.setAttribute("aria-hidden", "true"); h.parentElement.appendChild(s); }
  const st = offenerChat ? torStandVon(offenerChat) : null;
  const bild = document.getElementById("pb-kopf");
  if (st === null || !bild || bild.classList.contains("weg") || bild.parentElement !== s.parentElement) { s.removeAttribute("data-tor"); return; }
  s.dataset.tor = torZeichen(offenerChat) || (st ? "1" : "0");
  s.style.left = (bild.offsetLeft + 6) + "px";
  s.style.top = (bild.offsetTop + bild.offsetHeight - 22) + "px";
}
(function () {
  let tipp = 0, offen = 0, uhr = 0, an = false, seit = 0, zuletzt = 0, el = null, grund = "";
  const merk = () => { tipp = Date.now(); };
  const GRUENDE = [
    [/\/api\/senden/, "Nachricht wird verschlüsselt gesendet"], [/\/api\/medien\/ablegen/, "Foto/Video wird hochgeladen"],
    [/\/api\/medien\/holen/, "Foto/Video wird geholt"], [/\/api\/tag\/(holen|paket|stand|nachtrag)/, "Tagescode wird geladen"],
    [/\/api\/tag\/update/, "Update für das OFFK3Y-Gerät"], [/\/api\/tag\/aufladen/, "Laufzeit wird aufgeladen"],
    [/\/api\/tag\/tresor\/anlegen/, "Tresor wird angelegt"], [/\/api\/tag\/tresor/, "Tresor wird geöffnet"],
    [/\/api\/tag\/admin/, "Online-Werkstatt wird verbunden"], [/\/api\/tag\/werkstatt/, "Werkstatt wird verbunden"],
    [/\/api\/tag\/empfaenger/, "Empfänger wird geprüft"], [/\/api\/tag\/(geraet_pruefen|binden)/, "OFFK3Y-Gerät wird verbunden"],
    [/\/api\/tag\/umzug/, "Umzug wird übertragen"], [/\/api\/tag\/problem/, "Meldung wird gesendet"],
    [/\/api\/tag\/(verloren|kurier_verloren)/, "Verlust-Meldung wird gesendet"], [/\/api\/tag\/anmeldung/, "Anmeldung läuft"],
    [/\/api\/tag\/hinweise/, "Hinweise werden geladen"]
  ];
  const grundVon = (url) => { for (const [m, t] of GRUENDE) if (m.test(url)) return t; return "Verbindung zum Server"; };
  const grundSetzen = () => { const g = el && el.querySelector(".ls-grund"); if (g && g.textContent !== grund) g.textContent = grund; };
  let fest = "";
  window.ladeFortschritt = (t) => {
    fest = t ? String(t) : "";
    if (fest) { grund = fest; if (!an) zeigen(true); grundSetzen(); }
    else if (!offen) zeigen(false);
  };
  addEventListener("pointerdown", merk, true); addEventListener("keydown", merk, true);
  function zeigen(j) {
    if (!el) {
      el = document.createElement("div"); el.id = "lade-sicher"; el.setAttribute("aria-hidden", "true");
      el.innerHTML = '<div class="ls-linie"></div><div class="ls-kapsel"><span class="ls-ring"></span><span class="ls-text">Sichere Verbindung wird hergestellt</span><span class="ls-grund"></span></div>';
      document.body.appendChild(el);
    }
    if (j) grundSetzen();
    an = j; el.classList.toggle("an", j);
    if (j) seit = Date.now(); else zuletzt = Date.now();
  }
  const roh = window.fetch.bind(window);
  window.fetch = function (eingabe, opt) {
    const url = typeof eingabe === "string" ? eingabe : (eingabe && eingabe.url) || "";
    const p = roh(eingabe, opt);
    if (/\/api\//.test(url)) {
      const weg = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
      p.then((r) => { if (r && !r.ok) kProt("API " + weg + " → " + r.status); }, () => kProt("API " + weg + " → Netzfehler"));
    }
    const jetzt = Date.now();
    const nebenbei = /\/api\/tag\/update/.test(url) && !/daten=1/.test(url);
    if (nebenbei || !/\/api\//.test(url) || /\/api\/(abholen|weg|hallo|push|tag\/(stand|hinweise|empfaenger|geraet_pruefen|nachtrag|werkstatt)|postfach\/|klingel\/|tag\/(kausweise|kausweis\/anmelden|ausweis))/.test(url) || (jetzt - tipp > 2500 && !an && jetzt - zuletzt > 5000)) return p;
    offen++;
    grund = fest || grundVon(url); if (an) grundSetzen();
    if (!uhr && !an) uhr = setTimeout(() => { uhr = 0; if (offen > 0) zeigen(true); }, 600);
    const fertig = () => {
      offen = Math.max(0, offen - 1);
      if (offen) return;
      if (fest) { grund = fest; grundSetzen(); return; }
      clearTimeout(uhr); uhr = 0;
      if (an) setTimeout(() => { if (!offen) zeigen(false); }, Math.max(0, 500 - (Date.now() - seit)));
    };
    p.then(fertig, fertig);
    return p;
  };
})();
function wegZeigen(n) {
  const z = document.getElementById("m-weg"); if (!z) return;
  const w = document.getElementById("m-stufe-w"), t = document.getElementById("m-stufe-text");
  const zeige = (tor) => {
    const brief = !!briefMein(), geraet = istOfflineKurier(), gold = brief || geraet;
    const was = geraet && brief ? "OFFK3Y-Gerät + Goldbrief" : geraet ? "OFFK3Y-Gerät" : "Goldbrief";
    if (w) w.dataset.tor = (tor ? "1" : "0") + (geraet ? "g" : brief ? "b" : "");
    z.textContent = (tor ? "Mit Tor" : "Ohne Tor") + (gold ? " + " + was : "");
    if (t) t.textContent = tor
      ? (geraet ? "Doppelt verschlüsselt mit anderen Wappen-Kontakten · keine IP beim Server · Schlüssel offline"
        : brief ? "Doppelt verschlüsselt mit anderen Wappen-Kontakten · keine IP beim Server · noch stärker: OFFK3Y-Gerät"
              : "Verschlüsselt · keine IP beim Server · stärker: Goldbrief oder OFFK3Y-Gerät")
      : (gold ? "Doppelt verschlüsselt mit anderen Wappen-Kontakten · Server sieht deine IP · mit Tor: Wappen " + (geraet ? "gold" : "blau")
              : "Verschlüsselt · Server sieht deine IP · stärker: OFFK3Y-App mit Tor + Goldbrief");
  };
  const fertig = () => {
    zeige(meinTor === true);
    if (torEcht() || meinTor !== true || !t) return;
    const z2 = document.createElement("span"); z2.className = "m-stufe-server";
    z2.textContent = " · Tor laut Server (im Browser nicht prüfbar)";
    t.appendChild(z2);
  };
  fertig();
  if (!torEcht() && !n) torStandHolen(true).then(fertig);
}


const WAPPEN_ERKL = [
  ["1g", "OFFK3Y-Gerät mit Tor", "Bester Schutz: Schlüssel offline, doppelt verschlüsselt, keine IP beim Server."],
  ["0g", "OFFK3Y-Gerät ohne Tor", "Schlüssel offline, doppelt verschlüsselt – aber der Server sieht die IP."],
  ["1b", "Goldbrief mit Tor", "Doppelt verschlüsselt, keine IP beim Server – Schlüssel liegen auf dem Handy."],
  ["0b", "Goldbrief ohne Tor", "Doppelt verschlüsselt – aber der Server sieht die IP."],
  ["1", "Nur Tor", "Verschlüsselt, keine IP beim Server."],
  ["0", "Ohne Tor", "Verschlüsselt – aber der Server sieht die IP. Am wenigsten geschützt."],
];
function stufeMehrFuellen() {
  const m = $("#m-stufe-mehr"); if (!m || m.childElementCount) return;
  const kopf = document.createElement("p"); kopf.className = "msm-kopf";
  kopf.textContent = "Doppelt verschlüsselt wird zwischen zwei Kontakten, die beide ein Schloss oder einen Umschlag im Wappen haben.";
  m.appendChild(kopf);
  for (const [w, titel, text] of WAPPEN_ERKL) {
    const z = document.createElement("div"); z.className = "msm-zeile";
    const i = document.createElement("i"); i.className = "m-stufe-w"; i.dataset.tor = w; i.setAttribute("aria-hidden", "true");
    const d = document.createElement("div"); const b = document.createElement("b"); b.textContent = titel; const s = document.createElement("span"); s.textContent = text;
    d.append(b, s); z.append(i, d); m.appendChild(z);
  }
}
function stufeKlappen() {
  stufeMehrFuellen();
  const auf = $("#m-stufe-mehr").classList.toggle("weg") === false;
  $("#m-stufe-text").classList.toggle("auf", auf);
}
{ const z = document.querySelector("#s-menue .m-stufe"); if (z) z.onclick = stufeKlappen; const t = $("#m-stufe-text"); if (t) t.onclick = stufeKlappen; }


(function () {
  "use strict";
  function chatBegruessen() {
    if (lies("ok_chat_hallo", 0)) return;
    schreib("ok_chat_hallo", 1);
    merken({ wer: CHAT_BV, r: "ein", art: "hinweis", text: "Willkommen bei OFFK3Y", s: "info", t: Date.now(), neu: true, ku: 1,
             tx: "Das hier ist der echte OFFK3Y-Chat – rot und mit dem Namen OFFK3Y. Nur hier schreibt dir OFFK3Y, zum Beispiel wenn du ein Problem gemeldet hast. " +
                 "Wir fragen dich nie nach Kurz-Code, Muster oder Sicherheitswort. Meldet sich jemand anderes als „OFFK3Y“, „Support“ oder Ähnliches: nicht darauf eingehen und unter Menü → Info → „Problem melden“ Bescheid geben." });
    speichern(); try { chatListeZeigen(); } catch (x) {   }
  }
  function warten() {
    const bereit = typeof meinName !== "undefined" && meinName && !document.querySelector("#wk:not(.weg)") && !document.getElementById("kc-ebene") && !document.getElementById("ks-start") && !document.getElementById("ks-fx") &&
      ($("#frage-schleier") ? $("#frage-schleier").classList.contains("weg") : true);
    if (!bereit) { setTimeout(warten, 2500); return; }
    try { chatBegruessen(); } catch (x) {   }
  }
  setTimeout(warten, 4000);
})();
