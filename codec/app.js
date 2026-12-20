"use strict";

const APP_VERSION = "OFFK3Y-Codec · Build 457";
const BUILD_NR = +(/Build (\d+)/.exec(APP_VERSION) || [0, 0])[1];
const CODEC_FASSUNG = "V 1.57.26.C";
const PROTOKOLL_MAX = 40;
const PROTOKOLL_AN = true;
let appGeloescht = false;
function protokoll(ereignis) {
  if (!PROTOKOLL_AN || appGeloescht) return;
  try {
    const liste = JSON.parse(localStorage.getItem("qrk_protokoll") || "[]");
    const d = new Date(), zwei = (n) => (n < 10 ? "0" : "") + n;
    liste.push(zwei(d.getDate()) + "." + zwei(d.getMonth() + 1) + ". " + zwei(d.getHours()) + ":" + zwei(d.getMinutes()) + ":" + zwei(d.getSeconds()) + "  " + ereignis);
    while (liste.length > PROTOKOLL_MAX) liste.shift();
    localStorage.setItem("qrk_protokoll", JSON.stringify(liste));
  } catch (x) {   }
}
window.addEventListener("error", (e) => protokoll("FEHLER " + (e.message || "?") + " (Zeile " + (e.lineno || "?") + ")"));
window.addEventListener("unhandledrejection", (e) => protokoll("FEHLER " + String((e.reason && (e.reason.message || e.reason)) || "?")));
window.addEventListener("pagehide", (e) => { protokoll("pagehide" + (e.persisted ? " (bleibt im Speicher)" : "")); if (typeof kameraStop === "function" && strom) kameraStop(); });
window.addEventListener("pageshow", (e) => { if (e.persisted) protokoll("pageshow (aus dem Speicher zurueck)"); });
(function () {
  const lebtAn = !!(document.body && document.body.classList.contains("testmodus"));
  let alt = 0;
  if (lebtAn) { try { alt = Number(localStorage.getItem("qrk_lebt")) || 0; } catch (x) { alt = 0; } }
  else { try { localStorage.removeItem("qrk_lebt"); } catch (x) {   } }
  protokoll("App gestartet · " + APP_VERSION.replace(/^OFFK3Y-Codec · /, "") +
    (alt ? " · letztes Lebenszeichen vor " + Math.round((Date.now() - alt) / 1000) + " s" : ""));
  let meldeteVersteckt = false;
  setInterval(() => {
    if (appGeloescht) return;
    if (lebtAn) { try { localStorage.setItem("qrk_lebt", String(Date.now())); } catch (x) {   } }
    if (document.hidden !== meldeteVersteckt) { meldeteVersteckt = document.hidden; protokoll("Lebenszeichen: iOS meldet " + (document.hidden ? "versteckt" : "sichtbar")); }
    if (!document.hidden) fakeScharfMachen();
  }, 5000);
  window.addEventListener("focus", () => protokoll("focus"));
  window.addEventListener("blur", () => {
    protokoll("blur");
    if (typeof scanAktiv !== "undefined" && scanAktiv && Date.now() - kameraStartZeit > 4000) { protokoll("Kamera: App verlassen -> beendet"); kameraStop(); zurueckNachKamera(); }
  });
})();

const SERVER = { muster: false };
const MUSTER_MIN = 20;
const MUSTER_MIN_NOTFALL = 20;
const NOTFALL_IN_SPERRE = 5;
const MUSTER_ENTSPERREN_MIN = 10;
const MUSTER_RUNDE_1 = 5;
const MUSTER_RUNDE_2 = 3;
const musterGrenze = (z) => (z.runde ? MUSTER_RUNDE_2 : MUSTER_RUNDE_1);

const LEBEN_STUNDEN = 48;
const OEFF_STUNDEN = 24;
const VORLAUF_STUNDEN = 2;
const STUNDE_MS = 3600000;
const PRAEFIX = "QRK2.";
const KONTAKT_PRAEFIX2 = "QRKK2.";
const OEFF_PRAEFIX = "QRKO.";
const OEFF_FORMAT = 1;
const KURIER_PRAEFIX = "BVK1.";
const RUNDEN = 600000;
const SPERRZEIT_MS = 2 * 60 * 60 * 1000;
const MAX_ROH = 1700;
const TEXT_ROH = 7000;
const FOTO_ROH = 32000;
const sendePQ = new Map();
const FOTO_CHAT_ROH = 184000;
const SPRACHE_ROH = 72000;
const VERTEILER_SPRACHE_MAX = 40;
const MAX_EMPFAENGER = 2;
const VERTEILER_PRAEFIX = "QRKV1.";
const FORMAT_V = 4;
const FORMAT_K = 5;
const KONTAKT_RESERVE = 2 + 2 + 48 + 130 + 81;
const VERTEILER_MAX = 100;
const VERTEILER_TEXT_MAX = 3500;
const KOPF4_LAENGE = 68;
const VPLATZ_LAENGE = 4 + 32 + 64 + 16;
const VERTEILER_EIN_CODE = 2400;
const VFILM_STUECK = 500;
const VFILM_TAKT = 1000 / 7;
const NAME_MAX = 48;
const IV_LAENGE = 12;
const KOPF_LAENGE = 69;
const MARKE_LAENGE = 4;
const KURIER_TRENNER = "|K";
const KURIER_KUERZEL = 8;
const PLATZ_LAENGE = MARKE_LAENGE + 48;
const FP_LAENGE = 8;
const SIG_LAENGE = 64;
const TAG_LAENGE = 16;

const $ = (s) => document.querySelector(s);

function fehlerBand(text) {
  let b = document.getElementById("fehlerband");
  if (!b) {
    b = document.createElement("div");
    b.id = "fehlerband";
    b.onclick = () => b.remove();
    document.body.prepend(b);
  }
  b.textContent = "Etwas ist schiefgelaufen. Bitte App neu öffnen.";
}
window.addEventListener("error", (e) => fehlerBand((e.message || "unbekannt") + (e.lineno ? " [Zeile " + e.lineno + "]" : "")));
window.addEventListener("unhandledrejection", (e) => fehlerBand(String((e.reason && (e.reason.message || e.reason)) || "unbekannt")));
const kodierer = new TextEncoder();
const dekodierer = new TextDecoder();
const text2b = (t) => kodierer.encode(t);

function ablaufMs(h) { return (tresor.startStunde + h + LEBEN_STUNDEN + 1) * STUNDE_MS; }
function ablaufText(h) { return zeitText(ablaufMs(h)); }
function uhrzeitText(ms) {
  const d = new Date(ms);
  return window.uhrzeitHM(d);
}

function zufall(n) { return crypto.getRandomValues(new Uint8Array(n)); }
function b64u(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function vonB64u(text) {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function verbinden(...teile) {
  const n = teile.reduce((a, t) => a + t.length, 0);
  const aus = new Uint8Array(n);
  let o = 0;
  for (const t of teile) { aus.set(t, o); o += t.length; }
  return aus;
}
function gleich(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
function mischen(liste) {
  for (let i = liste.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [liste[i], liste[j]] = [liste[j], liste[i]];
  }
  return liste;
}

let dbVerbindung = null;
function db() {
  if (dbVerbindung) return Promise.resolve(dbVerbindung);
  return new Promise((ok, fehler) => {
    const r = indexedDB.open("qrkrypto", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => {
      const d = r.result;
      d.onclose = () => { if (dbVerbindung === d) dbVerbindung = null; };
      d.onversionchange = () => { d.close(); if (dbVerbindung === d) dbVerbindung = null; };
      dbVerbindung = d; ok(d);
    };
    r.onerror = () => fehler(r.error);
  });
}
const DB_FRIST_MS = 6000;
function dbVerwerfen() { if (dbVerbindung) { try { dbVerbindung.close(); } catch (x) {   } } dbVerbindung = null; }
async function dbVorgang(vorgang) {
  try { return await mitZeitlimit(db().then(vorgang), DB_FRIST_MS); }
  catch (x) {
    protokoll("Speicher neu verbunden (" + ((x && (x.name || x.message)) || "?") + ")");
    dbVerwerfen();
    return await mitZeitlimit(db().then(vorgang), DB_FRIST_MS);
  }
}
function lesen(schluessel) {
  return dbVorgang((d) => new Promise((ok, fehler) => {
    const r = d.transaction("kv").objectStore("kv").get(schluessel);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  }));
}
function schreiben(schluessel, wert) {
  return dbVorgang((d) => new Promise((ok, fehler) => {
    const t = d.transaction("kv", "readwrite");
    t.objectStore("kv").put(wert, schluessel);
    t.oncomplete = () => ok();
    t.onerror = () => fehler(t.error);
    t.onabort = () => fehler(t.error || new Error("abgebrochen"));
  }));
}

function schreibenMehrere(eintraege) {
  return dbVorgang((d) => new Promise((ok, fehler) => {
    const t = d.transaction("kv", "readwrite");
    try {
      for (const k of Object.keys(eintraege)) t.objectStore("kv").put(eintraege[k], k);
    } catch (x) { try { t.abort(); } catch (y) {   } fehler(x); return; }
    t.oncomplete = () => ok();
    t.onerror = () => fehler(t.error);
    t.onabort = () => fehler(t.error || new Error("abgebrochen"));
  }));
}

let geraetKey = null;
let geraetStatus = "–";
async function vorhandenerGeraetSchluessel() {
  if (geraetKey) return geraetKey;
  const k = await lesen("geraet");
  if (k && k.type === "secret" && k.algorithm && k.algorithm.name === "AES-GCM") geraetKey = k;
  return geraetKey;
}
function onlineUpdateErlaubt() { try { return localStorage.getItem("qrk_eingerichtet") !== "1"; } catch (x) { return false; } }
function eingerichtetMerken() { try { if (localStorage.getItem("qrk_eingerichtet") !== "1") localStorage.setItem("qrk_eingerichtet", "1"); } catch (x) {   } }
async function tresorSchreiben(inhalt) {
  if (inhalt && inhalt.notfall) delete inhalt.notfall;
  if (inhalt && inhalt.ich && !inhalt.unfertig) eingerichtetMerken();
  let k = await vorhandenerGeraetSchluessel();
  let neu = null;
  if (!k) {
    try { neu = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
    catch (x) { neu = null; }
    k = neu;
  }
  if (k) {
    const verpackt = { geraet: await einpackenJson(k, inhalt) };
    try {
      if (neu) {
        await schreibenMehrere({ geraet: neu, tresor: verpackt });
        const zurueck = await lesen("geraet");
        await auspackenJson(zurueck, verpackt.geraet);
        geraetKey = zurueck;
      } else {
        await schreiben("tresor", verpackt);
      }
      geraetStatus = "aktiv ✓";
      return;
    } catch (x) {
      if (!neu) throw x;
      geraetKey = null;
    }
  }
  await schreibenMehrere({ tresor: inhalt, geraet: null });
  geraetStatus = "auf diesem Gerät nicht möglich";
}
async function vorratSchreiben(paket) {
  const inhalt = { start_stunde: paket.start_stunde, b: paket.b, saat: paket.saat, ende: paket.ende };
  const k = await geraetSchluesselSichern();
  await schreiben("vorrat", k ? { geraet: await einpackenJson(k, inhalt) } : inhalt);
}
async function geraetSchluesselSichern() {
  let k = await vorhandenerGeraetSchluessel();
  if (!k) {
    try {
      const neu = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      await schreiben("geraet", neu);
      k = await lesen("geraet");
      await auspackenJson(k, await einpackenJson(k, { probe: 1 }));
      geraetKey = k;
    } catch (x) { k = null; geraetKey = null; }
  }
  return k;
}
async function vorratLesen() {
  const roh = await lesen("vorrat");
  if (!roh) return null;
  if (!roh.geraet) return roh;
  const k = await vorhandenerGeraetSchluessel();
  return k ? auspackenJson(k, roh.geraet) : null;
}
async function tresorLesen() {
  const roh = await lesen("tresor");
  if (!roh || !roh.geraet) return roh;
  const k = await vorhandenerGeraetSchluessel();
  if (!k) throw new Error("Dieses Gerät ist nicht fertig eingerichtet – bitte am Laptop neu einrichten");
  geraetStatus = "aktiv ✓";
  return auspackenJson(k, roh.geraet);
}

const ECDH = { name: "ECDH", namedCurve: "P-256" };
const ECDSA = { name: "ECDSA", namedCurve: "P-256" };

async function pwSchluessel(pw, salz) {
  const basis = await crypto.subtle.importKey("raw", text2b(pw), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: RUNDEN },
    basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function einpacken(schluessel, bytes) {
  const iv = zufall(IV_LAENGE);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, schluessel, bytes));
  return { iv: b64u(iv), ct: b64u(ct) };
}
async function auspacken(schluessel, paket) {
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: vonB64u(paket.iv) }, schluessel, vonB64u(paket.ct)));
}
async function einpackenJson(k, obj) { return einpacken(k, text2b(JSON.stringify(obj))); }
async function auspackenJson(k, paket) { return JSON.parse(dekodierer.decode(await auspacken(k, paket))); }

async function sha256(bytes) { return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)); }
async function hmac(schluessel, daten) {
  const k = await crypto.subtle.importKey("raw", schluessel, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, daten));
}
function rohAusJwk(x, y) { return verbinden(new Uint8Array([4]), vonB64u(x), vonB64u(y)); }
function jwkAusRoh(roh) {
  return { kty: "EC", crv: "P-256", x: b64u(roh.subarray(1, 33)), y: b64u(roh.subarray(33, 65)), ext: true };
}
async function kekAbleiten(z, s, kopf, empfRoh, p) {
  const basis = await crypto.subtle.importKey("raw", p ? verbinden(z, s, p) : verbinden(z, s), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: kopf, info: verbinden(text2b(p ? "QRK2 kek pq" : "QRK2 kek"), empfRoh) },
    basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function marke(s, empfRoh, einmalRoh) {
  return (await hmac(s, verbinden(text2b("QRK2 tag"), empfRoh, einmalRoh))).subarray(0, MARKE_LAENGE);
}
async function fingerabdruck(sigRoh) { return (await sha256(sigRoh)).subarray(0, FP_LAENGE); }
async function oeffSchluessel(s, nutzung) {
  return crypto.subtle.importKey("raw", await hmac(s, text2b("QRKO schluessel")), "AES-GCM", false, [nutzung]);
}
function oeffMaxBytes() { return MAX_ROH - (3 + IV_LAENGE + TAG_LAENGE + FP_LAENGE + SIG_LAENGE); }
async function oeffVerschluesseln(text) {
  await aufraeumen();
  if (aktuelleStunde() < hoechsteStunde() - 1) throw "Die Uhr dieses Handys wurde zurückgestellt. Bitte die Uhrzeit prüfen (automatisch stellen).";
  const w = hoechsteStunde();
  const s = await stundenGeheimnis(w);
  if (!s) throw keinSchluesselJetzt();
  const foto = window.codecFoto ? window.codecFoto.zerlegen(text) : null;
  const textBytes = foto ? verbinden(text2b(foto.text), new Uint8Array([0, 0x46, foto.kenn]), foto.bytes) : text2b(text);
  if (!foto && textBytes.length > oeffMaxBytes()) throw "Beitrag zu lang (höchstens " + oeffMaxBytes() + " Zeichen).";
  if (foto && textBytes.length > FOTO_ROH) throw "Foto zu groß für einen Beitrag.";
  const kopf = new Uint8Array([OEFF_FORMAT, w >> 8, w & 255]);
  const sigRoh = vonB64u(ich.sig);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(sigRoh), d }, ECDSA, false, ["sign"]);
  const unterschrift = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv, verbinden(text2b("QRKO sig"), kopf, textBytes)));
  const iv = zufall(IV_LAENGE);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: kopf }, await oeffSchluessel(s, "encrypt"),
    verbinden(await fingerabdruck(sigRoh), unterschrift, textBytes)));
  let an = kontakte.filter((k) => !(typeof window.kontaktVerloren === "function" && window.kontaktVerloren(k)));
  if (window.oeffBlatt && window.oeffBlatt.nurAn) {
    const nur = window.oeffBlatt.nurAn();
    if (nur) { an = an.filter((k) => nur.has(k.enc)); if (!an.length) throw "Bitte mindestens einen Empfänger wählen."; }
  }
  return { code: OEFF_PRAEFIX + b64u(verbinden(kopf, iv, ct)) + kurierAnhang(an), stunde: w };
}
async function oeffEntschluesseln(code) {
  let b;
  try { b = vonB64u(code.split("|")[0].slice(OEFF_PRAEFIX.length)); } catch (x) { throw "Code ist beschädigt."; }
  if (b.length < 3 + IV_LAENGE + TAG_LAENGE + FP_LAENGE + SIG_LAENGE || b[0] !== OEFF_FORMAT) throw "Code ist beschädigt oder aus einer anderen Version.";
  const kopf = b.subarray(0, 3), w = (b[1] << 8) | b[2];
  const s = await stundenGeheimnis(w);
  if (!s) throw keinSchluesselText(w);
  let innen;
  try { innen = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(3, 3 + IV_LAENGE), additionalData: kopf }, await oeffSchluessel(s, "decrypt"), b.subarray(3 + IV_LAENGE))); }
  catch (x) { throw "Code ist beschädigt oder wurde verändert."; }
  const fp = innen.subarray(0, FP_LAENGE), unterschrift = innen.subarray(FP_LAENGE, FP_LAENGE + SIG_LAENGE), textBytes = innen.subarray(FP_LAENGE + SIG_LAENGE);
  let text;
  { let fi = -1; for (let i = 0; i + 2 < textBytes.length; i++) if (textBytes[i] === 0 && textBytes[i + 1] === 0x46) { fi = i; break; }
    text = fi >= 0 && window.codecFoto ? window.codecFoto.zusammen(dekodierer.decode(textBytes.subarray(0, fi)), textBytes[fi + 2], textBytes.subarray(fi + 3)) : dekodierer.decode(textBytes); }
  let absender = null;
  for (const k of [{ name: ich.name + " (du selbst)", sig: ich.sig }, ...kontakte]) {
    if (gleich(await fingerabdruck(vonB64u(k.sig)), fp)) { absender = k; break; }
  }
  if (!absender) return { text, absender: null, geprueft: false };
  const pub = await crypto.subtle.importKey("raw", vonB64u(absender.sig), ECDSA, false, ["verify"]);
  if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unterschrift, verbinden(text2b("QRKO sig"), kopf, textBytes)))
    throw "ACHTUNG: Die Unterschrift ist ungültig – der Beitrag ist gefälscht oder verändert. Nicht angezeigt.";
  return { text, absender: absender.name, geprueft: true, selbst: absender.sig === ich.sig };
}

async function sicherheitsnummer(encRoh, sigRoh) {
  const h = await sha256(verbinden(text2b("QRKK"), encRoh, sigRoh));
  const bloecke = [];
  for (let i = 0; i < 5; i++) bloecke.push(String(((h[2 * i] << 8) | h[2 * i + 1]) % 10000).padStart(4, "0"));
  return bloecke.join(" ");
}

function tresorKey(roh) { return crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt", "decrypt"]); }
const BRETT_GOLD = "gold2";
const istGoldBrett = (b) => b === "gold1" || b === "gold2";
function musterText(punkte, brett) { return "QRK-Muster " + brett + " " + punkte.join("-"); }
async function musterEinschliessen(K, punkte, brett) {
  const salz = zufall(16), b = brett || (punkte && punkte.brett) || BRETT_GOLD;
  return { salz: b64u(salz), brett: b, k: await einpacken(await pwSchluessel(musterText(punkte, b), salz), K) };
}
async function notMusterOeffnen(punkte) {
  const n = tresor && tresor.notMuster;
  if (!n || !istGoldBrett(n.brett)) return null;
  try { return await auspacken(await pwSchluessel(musterText(punkte, n.brett), vonB64u(n.salz)), n.k); } catch (x) { return null; }
}
async function musterOeffnen(punkte) {
  return auspacken(await pwSchluessel(musterText(punkte, tresor.muster.brett), vonB64u(tresor.muster.salz)), tresor.muster.k);
}

let tresor = null;
let kZugang = null;
let ich = null;
let kontakte = [];
let kontakteWeg = [];
let versteckSeit = Date.now();
let neueVersionWartet = false;
let updatePflicht = false, updateGewaehlt = false, pflichtGefragt = false;

function zeige(id) {
  if ((id === "#s-haupt" || id === "#s-menue") && !kZugang && tresor && !tresor.unfertig) { protokoll("zeige " + id + " ohne Schluessel -> gesperrt"); sperren(); return; }
  if (id === "#s-haupt") $("#s-haupt").classList.remove("aufgebaut");
  if (id !== "#s-sperre") document.documentElement.classList.remove("fake-kulisse");
  document.documentElement.classList.toggle("sperr-zu", id === "#s-sperre");
  document.querySelectorAll("main > section").forEach((s) => s.classList.add("weg"));
  $(id).classList.remove("weg");
}
function fehlerText(x) {
  if (typeof x === "string") return x;
  protokoll("FEHLER " + ((x && x.message) || x));
  return "Etwas ist schiefgelaufen. Bitte App neu öffnen.";
}
function aktuelleStunde() { return Math.floor(Date.now() / STUNDE_MS) - tresor.startStunde; }
function hoechsteStunde() { return Math.max(aktuelleStunde(), tresor.gesehenBis || 0); }
async function ketteWeiter(k) { return hmac(k, text2b("QRK kette")); }
async function ketteEinpacken(k, paket) {
  const jetzt = Math.floor(Date.now() / STUNDE_MS) - paket.start_stunde;
  if (jetzt > paket.ende) throw "Der Schlüsselvorrat ist abgelaufen – bitte an den Laptop.";
  const ziel = Math.max(paket.b, jetzt - LEBEN_STUNDEN);
  let saat = vonB64u(paket.saat);
  for (let i = paket.b; i < ziel; i++) saat = await ketteWeiter(saat);
  const kette = { b: ziel, oeff: await einpackenJson(k, { k: b64u(saat) }) };
  saat.fill(0);
  return kette;
}
async function aufraeumen() {
  if (!tresor || !tresor.kette || !kZugang) return;
  const h = hoechsteStunde();
  let geaendert = false;
  if (h > (tresor.gesehenBis || 0)) { tresor.gesehenBis = h; geaendert = true; }
  const ziel = Math.min(h - LEBEN_STUNDEN, tresor.ende + 1);
  if (tresor.kette.b < ziel) {
    let k = vonB64u((await auspackenJson(kZugang, tresor.kette.oeff)).k);
    for (let i = tresor.kette.b; i < ziel; i++) k = await ketteWeiter(k);
    tresor.kette = { b: ziel, oeff: await einpackenJson(kZugang, { k: b64u(k) }) };
    k.fill(0);
    geaendert = true;
  }
  if (geaendert) await tresorSchreiben(tresor);
}
function istAbgelaufen(h) { return h < tresor.kette.b || h < hoechsteStunde() - LEBEN_STUNDEN; }
function ausDerZukunft(h) { return h > aktuelleStunde() + VORLAUF_STUNDEN; }
async function stundenGeheimnis(h) {
  if (!tresor.kette || istAbgelaufen(h) || ausDerZukunft(h) || h > tresor.ende) return null;
  let k = vonB64u((await auspackenJson(kZugang, tresor.kette.oeff)).k);
  for (let i = tresor.kette.b; i < h; i++) k = await ketteWeiter(k);
  const s = await hmac(k, text2b("QRK s"));
  k.fill(0);
  return s;
}
function keinSchluesselText(h) {
  if (istAbgelaufen(h)) return "Diese Nachricht ist abgelaufen (älter als 48 Stunden). Der Tagescode dafür ist gelöscht.";
  if (ausDerZukunft(h)) return "Diese Nachricht ist aus der Zukunft – die Uhr eines der beiden Handys geht falsch.";
  return "Für diese Nachricht fehlt auf diesem Gerät der passende Tagescode.";
}
function ketteVorbei() { return !!tresor && !!tresor.kette && hoechsteStunde() > tresor.ende; }
function endeText() {
  const d = new Date((tresor.startStunde + tresor.ende + 1) * STUNDE_MS), z = (n) => String(n).padStart(2, "0");
  return z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear();
}

const TESTMODUS = document.body.classList.contains("testmodus");
setTimeout(() => qrTagSetzen(qrStandard()), 0);
const MUSTER_SPERRZEIT_MS = TESTMODUS ? 60 * 1000 : SPERRZEIT_MS;
async function musterZustand() {
  const z = (await lesen("fehler_muster")) || { n: 0, bis: 0, runde: 0, aus: false };
  if (TESTMODUS && z.bis - Date.now() > MUSTER_SPERRZEIT_MS) z.bis = Date.now();
  return z;
}
async function musterFehlversuch() {
  const z = await musterZustand();
  z.n += 1;
  if (z.n >= musterGrenze(z)) {
    if (!z.runde) { z.runde = 1; z.n = 0; z.bis = Date.now() + MUSTER_SPERRZEIT_MS; }
    else z.aus = true;
  }
  await schreiben("fehler_muster", z);
  return z;
}
async function musterErfolg() { await schreiben("fehler_muster", { n: 0, bis: 0, runde: 0, aus: false }); }
function musterFehlerText(z) {
  if (z.bis > Date.now()) return MUSTER_RUNDE_1 + "-mal falsch – gesperrt bis " + uhrzeitText(z.bis) + " Uhr. Danach noch " + MUSTER_RUNDE_2 + " Versuche, dann wird alles auf diesem Gerät gelöscht.";
  const rest = musterGrenze(z) - z.n;
  return "Nicht erkannt. Noch " + rest + (rest === 1 ? " Versuch" : " Versuche") +
    (z.runde ? " – danach wird alles auf diesem Gerät gelöscht." : TESTMODUS ? " bis zur Sperre (Test: 1 Minute)." : " bis zur 2-Stunden-Sperre.");
}

async function pqSignieren(bytes) {
  const sigRoh = vonB64u(ich.sig);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(sigRoh), d }, ECDSA, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv, bytes));
}
function pqStarten() {
  if (!window.codecPQ || !window.mlkem) return;
  try {
    window.codecPQ.init({
      lesen: async () => (tresor.pq ? auspackenJson(kZugang, tresor.pq) : null),
      schreiben: async (st) => { tresor.pq = await einpackenJson(kZugang, st); await tresorSchreiben(tresor); },
      signieren: pqSignieren,
      heute: () => Math.floor(hoechsteStunde() / 24)
    });
    setTimeout(async () => { try { if (!(await window.codecPQ.selbsttest())) return; await window.codecPQ.eigen(); if (await window.codecPQ.pflegen(kontakte)) await kontakteSpeichern(); } catch (x) {   } }, 1500);
  } catch (x) {   }
}
const pqKontakt = (enc) => kontakte.find((k) => k.enc === enc) || null;
async function appsLesen() { return tresor && kZugang && tresor.apps ? auspackenJson(kZugang, tresor.apps) : null; }
async function appsSchreiben(obj) {
  if (!tresor || !kZugang) throw "Gesperrt.";
  const t = JSON.parse(JSON.stringify(tresor));
  t.apps = await einpackenJson(kZugang, obj);
  await tresorSchreiben(t);
  tresor = t;
}
async function ichLaden() {
  ich = await auspackenJson(kZugang, tresor.ich.oeff);
  kontakte = tresor.kontakte ? await auspackenJson(kZugang, tresor.kontakte) : [];
  try { kontakteWeg = tresor.kontakteWeg ? await auspackenJson(kZugang, tresor.kontakteWeg) : []; } catch (x) { kontakteWeg = []; }
  if (tresor.gruppen) {
    const t = JSON.parse(JSON.stringify(tresor)); delete t.gruppen; await tresorSchreiben(t); tresor = t;
  }
  await verlaufLaden();
  await schnellLaden();
  pqStarten();
  if (verlauf && Object.keys(verlauf).some((k) => /^pm/.test(k))) { for (const k of Object.keys(verlauf)) if (/^pm/.test(k)) delete verlauf[k]; try { await verlaufSpeichern(); } catch (x) {   } }
}

let verlauf = null;
function verlaufLeer() { return { einst: { empfangen: true }, eintraege: [], oeff: [], oeffPh: [] }; }
async function verlaufLaden() {
  verlauf = tresor.verlauf ? await auspackenJson(kZugang, tresor.verlauf) : verlaufLeer();
  if (verlauf.einst.modus === "aus") verlauf.einst.empfangen = false;
  verlauf.einst = { empfangen: verlauf.einst.empfangen !== false };
  if (!Array.isArray(verlauf.oeff)) verlauf.oeff = [];
  if (!Array.isArray(verlauf.oeffPh)) verlauf.oeffPh = [];
  if (verlaufBereinigen()) await verlaufSpeichern();
  verlaufReiterZeigen();
}
async function verlaufSpeichern() {
  const t = JSON.parse(JSON.stringify(tresor));
  t.verlauf = await einpackenJson(kZugang, verlauf);
  await tresorSchreiben(t);
  tresor = t;
}
function verlaufAn(enc) { return kontakte.some((k) => k.enc === enc); }
function imChat(x, s) { return x.k.indexOf(s) >= 0; }
function istVerlorenK(k) { return typeof window.kontaktVerloren === "function" && window.kontaktVerloren(k); }
function istAbgelaufenK(k) { return typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(k); }
function istOhneGK(k) { const l = verlauf && verlauf.ohneG; return !!(l && l.length && k && k.kurAdr && l.includes(k.kurAdr)); }
function sperrGrund(k) { return istVerlorenK(k) ? "Handy verloren gemeldet" : istAbgelaufenK(k) ? "Laufzeit abgelaufen" : istZuK(k) ? "Zugang gesperrt" : istOhneGK(k) ? "kein OFFK3Y-Gerät mehr" : ""; }
function istZuK(k) { const z = verlauf && verlauf.zu; if (!z || !z.length || !k || !k.kurAdr) return false; return z.includes("a:" + k.kurAdr) || z.includes("k:" + String(k.kurAdr).slice(0, 8)); }
function ohneGUebernehmen(liste) {
  if (!Array.isArray(liste) || !verlauf) return false;
  const neu = liste.filter((x) => typeof x === "string" && /^[0-9a-f]{32}$/.test(x)).slice(0, 500);
  if (JSON.stringify(neu) === JSON.stringify(verlauf.ohneG || [])) return false;
  verlauf.ohneG = neu; return true;
}
function zuUebernehmen(liste) {
  if (!Array.isArray(liste) || !verlauf) return false;
  const neu = liste.filter((x) => typeof x === "string" && /^(a:[0-9a-f]{32}|k:[0-9a-f]{8})$/.test(x)).slice(0, 2000);
  if (JSON.stringify(neu) === JSON.stringify(verlauf.zu || [])) return false;
  verlauf.zu = neu; return true;
}
const KONTAKT_UMSCHLAG = "QRKE1";
function nameSauber(s) {
  return String(s || "").normalize("NFKC")
    .replace(/(?:[\u{1F468}\u{1F469}\u{1F9D1}\u{1F466}\u{1F467}\u{1F476}\u{1F9D2}][\u{1F3FB}-\u{1F3FF}]?\u200D)+[\u{1F468}\u{1F469}\u{1F9D1}\u{1F466}\u{1F467}\u{1F476}\u{1F9D2}][\u{1F3FB}-\u{1F3FF}]?/gu, "\u{1F46A}")
    .replace(/(\p{Extended_Pictographic}\uFE0F?[\u{1F3FB}-\u{1F3FF}]?)\u200D(?=\p{Extended_Pictographic})/gu, "$1\uE000")
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0e\ufeff\uffa0]/g, "")
    .replace(/\uE000/g, "\u200D").replace(/\s+/g, " ").trim();
}
function kurierTextSauber(s) { return String(s || "").replace(/\t/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ""); }
function kurierTexteAus(d) {
  if (!Array.isArray(d)) return [];
  return d.filter((n) => n && typeof n.i === "string" && n.i && typeof n.t === "number" && (n.r === "e" || n.r === "a") &&
      ((typeof n.x === "string" && n.x) || (typeof n.h === "string" && n.h.length === 16)))
    .slice(0, 200).map((n) => ({ i: n.i.slice(0, 16), t: n.t, r: n.r, x: typeof n.x === "string" ? kurierTextSauber(n.x.slice(0, 2000)) : "", h: typeof n.h === "string" ? n.h : "",
      v: typeof n.v === "string" ? n.v.replace(/[\u0000-\u001f]/g, " ").slice(0, 48) : "" }))
    .filter((n) => n.x || n.h.length === 16);
}
let kurierKey = null;
const kurierKeyFrueher = new Map();
async function kurierSchluesselFuer(pubHex) {
  if (kurierKeyFrueher.has(pubHex)) return kurierKeyFrueher.get(pubHex);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.encPriv));
  const privat = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.enc)), d }, ECDH, false, ["deriveBits"]);
  const z = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", hex2b(pubHex), ECDH, false, []) }, privat, 256);
  const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: text2b("OFFK3Y KG1"), info: text2b("kurier->geraet") }, basis, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  kurierKeyFrueher.set(pubHex, k);
  return k;
}
async function kurierSchluessel() {
  if (kurierKey) return kurierKey;
  if (!ich || !ich.kurPub || !kZugang || !tresor || !tresor.ich) return null;
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.encPriv));
  const privat = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.enc)), d }, ECDH, false, ["deriveBits"]);
  const pub = await crypto.subtle.importKey("raw", hex2b(ich.kurPub), ECDH, false, []);
  const z = await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, privat, 256);
  const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveKey"]);
  kurierKey = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: text2b("OFFK3Y KG1"), info: text2b("kurier->geraet") },
    basis, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return kurierKey;
}
async function vomKurierRoh(b) {
  const k = await kurierSchluessel(); if (!k) return null;
  for (const pk of [null].concat((ich.kurFrueher || []).map((x) => x.pub))) {
    try { return { daten: new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, pk ? await kurierSchluesselFuer(pk) : k, b.slice(12))), alt: !!pk }; } catch (y) {   }
  }
  return null;
}
async function vomKurier(roh) {
  const m = typeof roh === "string" ? /\|E([A-Za-z0-9_-]{20,})/.exec(roh) : null; if (!m) return null;
  try {
    const r = await vomKurierRoh(vonB64u(m[1]));
    if (!r) throw new Error("kein passender Kurier");
    const o = JSON.parse(dekodierer.decode(r.daten));
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    if (r.alt) o.__alt = 1;
    return o;
  } catch (x) { umschlagHinweis(); return null; }
}
let umschlagHinweisZeit = 0;
function umschlagHinweis() {
  if (Date.now() - umschlagHinweisZeit < 600000) return;
  umschlagHinweisZeit = Date.now();
  setTimeout(() => hinweisFenster("OFFK3Y-Kurier neu verbinden", "Dein OFFK3Y-Gerät kann den Zusatz deines OFFK3Y-Kuriers (Zeit, Kurier-Texte, Kontakte) nicht öffnen – " +
    "es kennt dessen Schlüssel noch nicht. Tippe auf „OFFK3Y“ → Ich → „OFFK3Y-Kurier neu verbinden“ und verbinde es neu mit deinem OFFK3Y-Kurier. " +
    "Kam der Code von einem fremden OFFK3Y-Kurier, ist alles in Ordnung."), 600);
}
let frueherKurierZeit = 0;
function frueherKurierHinweis() {
  if (Date.now() - frueherKurierZeit < 600000) return;
  frueherKurierZeit = Date.now();
  setTimeout(() => hinweisFenster("Code von einem früheren OFFK3Y-Kurier", "Dieser Code kam über einen OFFK3Y-Kurier, mit dem dein OFFK3Y-Gerät früher verbunden war. " +
    "Die Nachricht selbst wird angezeigt – Kontakte, Kurier-Texte und Listen daraus übernimmt dein OFFK3Y-Gerät zur Sicherheit nicht. " +
    "Zeig Codes bitte nur noch aus deinem aktuellen OFFK3Y-Kurier.", "info"), 1500);
}
async function geraetAusweisOk(k, ga) {
  try {
    if (!SERVER.siegel || typeof ga !== "string" || !/^[A-Za-z0-9_-]{80,90}$/.test(ga)) return false;
    const enc = vonB64u(k.enc), sig = vonB64u(k.sig);
    const roh = new Uint8Array(4 + enc.length + sig.length); roh.set(new TextEncoder().encode("QRKG"), 0); roh.set(enc, 4); roh.set(sig, 4 + enc.length);
    const gid = new Uint8Array(await crypto.subtle.digest("SHA-256", roh)).slice(0, 8);
    const m = new Uint8Array(5 + 8 + enc.length + sig.length);
    m.set(new TextEncoder().encode("OKGA1"), 0); m.set(gid, 5); m.set(enc, 13); m.set(sig, 13 + enc.length);
    const pub = await crypto.subtle.importKey("raw", vonB64u(SERVER.siegel), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, vonB64u(ga), m);
  } catch (x) { return false; }
}
let ohneAusweisGemeldet = 0;
function ohneAusweisMelden(n) {
  if (!n || Date.now() - ohneAusweisGemeldet < 600000) return;
  ohneAusweisGemeldet = Date.now();
  setTimeout(() => hinweisFenster("Kontakt nicht übernommen", (n === 1 ? "Ein Kontakt kam" : n + " Kontakte kamen") +
    " ohne gültigen Geräte-Ausweis der Werkstatt. Zur Sicherheit nicht übernommen – direkt am OFFK3Y-Gerät scannen geht immer.", "warn"), 1500);
}
async function abgleichKontakte(liste, max, bewusst) {
  if (!Array.isArray(liste)) return 0;
  let neu = 0, geaendert = false, ohneAusweis = 0;
  const wechselOhneBeweis = [];
  for (const x of liste.slice(0, max || 60)) {
    try {
      if (!x || typeof x.c !== "string" || !x.c.startsWith(KONTAKT_PRAEFIX2)) continue;
      const k = await kontaktZerlegen(x.c);
      if (bewusst && kontakteWeg.indexOf(k.enc) >= 0) { kontakteWeg = kontakteWeg.filter((e) => e !== k.enc); geaendert = true; }
      if (k.enc === ich.enc || !k.kurAdr || kontakteWeg.indexOf(k.enc) >= 0) continue;
      const da = kontakte.find((c) => c.enc === k.enc);
      { const w = Array.isArray(x.w) ? x.w.filter((a) => typeof a === "string" && /^[0-9a-f]{32}$/.test(a)) : [];
        const altC = w.length ? kontakte.find((c) => c.kurAdr && w.includes(c.kurAdr) && c.enc !== k.enc) : null;
        if (altC) {
          if (!da && !(await geraetAusweisOk(k, x.ga))) { ohneAusweis++; continue; }
          if (!(verlauf && (verlauf.neuNein || []).includes(k.enc)) && !neuGeraetFragen.some((v) => v.k.enc === k.enc)) neuGeraetFragen.push({ alt: altC.enc, k, zusammen: !!da }); continue; } }
      if (da) {
        if (!da.kurAdr) { da.kurAdr = k.kurAdr; da.kurPub = k.kurPub; if (!da.kur) da.kur = k.kur; geaendert = true; }
        else if (da.sig === k.sig && da.kurAdr !== k.kurAdr) {
          const nr = await kurierWechselBewiesen(k, x.tb);
          if (nr && kurierWechselErlaubt(da, k.kurAdr, nr)) { kurAltMerken(da, da.kurAdr); da.tbNr = nr; da.kurAdr = k.kurAdr; da.kurPub = k.kurPub; da.kur = k.kur; geaendert = true; }
          else if (kurierWechselMerken(da, k.kurAdr)) wechselOhneBeweis.push(da.name);
        }
        else if (da.sig === k.sig && da.kurAdr === k.kurAdr && typeof x.tb === "string" && x.tb.slice(-24) !== da.tbS) {
          const nr = await kurierWechselBewiesen(k, x.tb);
          if (nr && !(da.tbNr >= nr)) { da.tbNr = nr; geaendert = true; }
          da.tbS = x.tb.slice(-24); geaendert = true;
        }
        continue;
      }
      { const alt = kontakte.find((c) => c.kurAdr && c.kurAdr === k.kurAdr);
        if (alt) {
          if (!(await geraetAusweisOk(k, x.ga))) { ohneAusweis++; continue; }
          if (!(verlauf && (verlauf.neuNein || []).includes(k.enc)) && !neuGeraetFragen.some((v) => v.k.enc === k.enc)) neuGeraetFragen.push({ alt: alt.enc, k }); continue; } }
      if (!(await geraetAusweisOk(k, x.ga))) { ohneAusweis++; continue; }
      let name = nameSauber(x.n).slice(0, NAME_MAX) || k.name;
      if (kontakte.some((c) => c.name === name)) { let i = 2; while (kontakte.some((c) => c.name === name + " (" + i + ")")) i++; name = name + " (" + i + ")"; }
      kontakte.push({ name, enc: k.enc, sig: k.sig, kur: k.kur, kurAdr: k.kurAdr, kurPub: k.kurPub });
      neu++; geaendert = true;
    } catch (y) {   }
  }
  if (geaendert) { kontakte.sort((a, b) => a.name.localeCompare(b.name, "de")); await kontakteSpeichern(); try { kontakteZeigen(); } catch (y) {   } }
  if (neuGeraetFragen.length) setTimeout(neuGeraetFragenZeigen, 1800);
  ohneAusweisMelden(ohneAusweis);
  if (wechselOhneBeweis.length) {
    try { await verlaufSpeichern(); } catch (y) {   }
    const namen = wechselOhneBeweis.slice(0, 5).map((n) => "„" + n + "“").join(", ") + (wechselOhneBeweis.length > 5 ? " und weitere" : "");
    setTimeout(() => hinweisFenster("Neuer OFFK3Y-Kurier nicht übernommen", "Dein OFFK3Y-Kurier meldet für " + namen + " einen neuen OFFK3Y-Kurier – ohne Bestätigung durch das OFFK3Y-Gerät " +
      (wechselOhneBeweis.length === 1 ? "dieses Kontakts" : "dieser Kontakte") + ". Zur Sicherheit stellt dein OFFK3Y-Gerät nicht selbst um. Zum Umstellen den Kontakt-Code direkt am OFFK3Y-Gerät des anderen scannen (Kontakte → Plus).", "warn"), 2000);
  }
  return neu;
}
async function kurierWechselBewiesen(k, tb) {
  try {
    if (typeof tb !== "string" || !/^[A-Za-z0-9_-]{200,230}$/.test(tb)) return 0;
    const roh = vonB64u(tb);
    if (roh.length !== 161) return 0;
    const enc = vonB64u(k.enc), sig = vonB64u(k.sig);
    const g = new Uint8Array(4 + enc.length + sig.length); g.set(text2b("QRKG"), 0); g.set(enc, 4); g.set(sig, 4 + enc.length);
    const gid = new Uint8Array(await crypto.subtle.digest("SHA-256", g)).slice(0, 8);
    if (b2hex(roh.slice(0, 8)) !== b2hex(gid) || b2hex(roh.slice(8, 24)) !== k.kurAdr || b2hex(roh.slice(32, 97)) !== k.kurPub) return 0;
    const pub = await crypto.subtle.importKey("raw", sig, ECDSA, false, ["verify"]);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, roh.slice(97, 161), verbinden(text2b("TB2"), roh.slice(0, 97))))) return 0;
    const hoch = ((roh[24] << 24) | (roh[25] << 16) | (roh[26] << 8) | roh[27]) >>> 0, tief = ((roh[28] << 24) | (roh[29] << 16) | (roh[30] << 8) | roh[31]) >>> 0;
    const nr = hoch * 4294967296 + tief;
    return nr > 0 && Number.isSafeInteger(nr) ? nr : 0;
  } catch (x) { return 0; }
}
function kurierWechselErlaubt(c, adr, nr) {
  if (!nr || (typeof c.tbNr === "number" && !(nr > c.tbNr))) return false;
  if (Array.isArray(c.kurAlt) && c.kurAlt.indexOf(adr) >= 0) return false;
  if (verlauf && Array.isArray(verlauf.zu) && verlauf.zu.indexOf("a:" + adr) >= 0) return false;
  if (istVerlorenK(c)) return false;
  return true;
}
function kurAltMerken(c, adr) {
  if (typeof adr !== "string" || !/^[0-9a-f]{32}$/.test(adr)) return;
  const l = Array.isArray(c.kurAlt) ? c.kurAlt.filter((a) => a !== adr) : [];
  c.kurAlt = l.concat(adr).slice(-20);
}
function kurierWechselMerken(c, adr) {
  if (!verlauf) return false;
  const merk = c.enc + "|" + adr, l = Array.isArray(verlauf.kurOhneBeweis) ? verlauf.kurOhneBeweis : [];
  if (l.indexOf(merk) >= 0) return false;
  verlauf.kurOhneBeweis = l.concat(merk).slice(-50);
  return true;
}
const neuGeraetFragen = [];
let neuGeraetLaeuft = false;
async function neuGeraetFragenZeigen() {
  if (neuGeraetLaeuft) return;
  neuGeraetLaeuft = true;
  try {
    while (neuGeraetFragen.length) {
      const v = neuGeraetFragen.shift(), c = kontakte.find((x) => x.enc === v.alt);
      const doppelt = v.zusammen ? kontakte.find((x) => x.enc === v.k.enc && x !== c) : null;
      if (!c || (!doppelt && kontakte.some((x) => x.enc === v.k.enc))) continue;
      const nr = await sicherheitsnummer(vonB64u(v.k.enc), vonB64u(v.k.sig));
      const ja = bestaetigen("„" + c.name + "“ hat ein neues OFFK3Y-Gerät",
        "Übernehmen, wenn du weißt, dass " + c.name + " das OFFK3Y-Gerät gewechselt hat (z. B. verloren). Neue Sicherheitsnummer zum Vergleichen: " + nr +
        ". Danach gehen Codec-Nachrichten an das neue Gerät – Name und Chats bleiben.", "Übernehmen");
      if (!(await ja)) { verlauf.neuNein = (verlauf.neuNein || []).concat(v.k.enc).slice(-50); await verlaufSpeichern(); continue; }
      const alt = c.enc;
      if (c.kurAdr && c.kurAdr !== v.k.kurAdr) kurAltMerken(c, c.kurAdr);
      if (doppelt) kontakte = kontakte.filter((x) => x !== doppelt);
      Object.assign(c, { enc: v.k.enc, sig: v.k.sig, kur: v.k.kur, kurAdr: v.k.kurAdr, kurPub: v.k.kurPub });
      delete c.kenntMich;
      delete c.pq;
      geraetNrCache.delete(alt);
      for (const x of verlauf.eintraege) if (x.k) x.k = x.k.map((e) => (e === alt ? c.enc : e));
      if (verlauf.zuletzt && verlauf.zuletzt[alt]) { verlauf.zuletzt[c.enc] = verlauf.zuletzt[alt]; delete verlauf.zuletzt[alt]; }
      await kontakteSpeichern(); await verlaufSpeichern();
      try { kontakteZeigen(); } catch (y) {   }
      try { if (!$("#verl-liste").classList.contains("weg")) verlaufZeigen(); } catch (y) {   }
      $("#o-name").textContent = "Neues OFFK3Y-Gerät von " + c.name + " übernommen ✓";
    }
  } finally { neuGeraetLaeuft = false; }
}
async function kurierChatsAnwenden(liste, stand) {
  await geraetNrFuellen();
  const nrZuEnc = {};
  for (const [enc, nr] of geraetNrCache) nrZuEnc[nr] = enc;
  let n = 0;
  for (const c of (Array.isArray(liste) ? liste : []).slice(0, 300)) {
    try {
      let enc = null;
      if (c && typeof c.d === "string" && nrZuEnc[c.d]) enc = nrZuEnc[c.d];
      else continue;
      const chat = enc;
      let geaendert = 0;
      if (Array.isArray(c.x) && c.x.length) {
        const weg = new Set(c.x.filter((i) => typeof i === "string")), vorher = verlauf.eintraege.length;
        verlauf.eintraege = verlauf.eintraege.filter((y) => !(y.ki && weg.has(y.ki) && (y.n || y.ph) && imChat(y, chat)));
        if (verlauf.eintraege.length !== vorher) { geaendert++; await verlaufSpeichern(); }
      }
      if (stand) geaendert += (await kurierTexteMerken(Array.isArray(c.n) ? c.n : [], enc, true, typeof c.v === "number" ? c.v : 0)) || 0;
      else if (Array.isArray(c.n) && c.n.length) geaendert += (await kurierTexteMerken(c.n, enc, false)) || 0;
      if (geaendert) n++;
    } catch (x) {   }
  }
  return n;
}
function kurzHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function oeffKennung(code) { return kurzHash(oeffBasis(code)); }
function platzhalterLesen(liste) {
  const aus = [], jetzt = Date.now();
  for (const p of (Array.isArray(liste) ? liste : []).slice(0, 1000)) {
    if (!Array.isArray(p) || typeof p[0] !== "string" || !/^[0-9a-z]{1,8}$/.test(p[0])) continue;
    const t = typeof p[2] === "number" && isFinite(p[2]) ? Math.min(p[2], jetzt) : jetzt;
    if (t < jetzt - OEFF_STUNDEN * STUNDE_MS) continue;
    aus.push({ h: p[0], n: typeof p[1] === "string" ? p[1].slice(0, 40) : "", t });
  }
  return aus;
}
function platzhalterDazu(liste, eigene) {
  if (!Array.isArray(verlauf.oeffPh)) verlauf.oeffPh = [];
  const hat = new Set((verlauf.oeff || []).map((x) => oeffKennung(x.code)).concat(verlauf.oeffPh.map((p) => p.h)));
  let n = 0;
  for (const p of platzhalterLesen(liste)) {
    if (hat.has(p.h)) continue;
    hat.add(p.h);
    if (eigene && eigene.has(p.h)) p.ich = true;
    verlauf.oeffPh.push(p); n++;
  }
  return n;
}
function platzhalterWeg(weg) {
  if (!verlauf || !Array.isArray(verlauf.oeffPh) || !verlauf.oeffPh.length) return false;
  const vorher = verlauf.oeffPh.length;
  verlauf.oeffPh = verlauf.oeffPh.filter((p) => !weg(p));
  return verlauf.oeffPh.length !== vorher;
}
async function kurierBeitraegeAnwenden(j) {
  let beitraege = 0;
  const ox = new Set((Array.isArray(j.ox) ? j.ox : []).filter((x) => typeof x === "string"));
  if (ox.size) {
    let du = platzhalterWeg((p) => ox.has(p.h));
    if (Array.isArray(verlauf.oeff)) {
      const vorher = verlauf.oeff.length;
      verlauf.oeff = verlauf.oeff.filter((x) => !(ox.has(oeffKennung(x.code)) && (x.ik || !x.ich)));
      if (verlauf.oeff.length !== vorher) du = true;
    }
    if (du) await verlaufSpeichern();
  }
  for (const code of (Array.isArray(j.o) ? j.o : []).slice(0, 1000)) {
    if (typeof code !== "string" || !code.startsWith(OEFF_PRAEFIX)) continue;
    if (Array.isArray(verlauf.oeff) && verlauf.oeff.some((x) => oeffBasis(x.code) === oeffBasis(code))) { const x = verlauf.oeff.find((y) => oeffBasis(y.code) === oeffBasis(code)); if (x && !x.ik) { x.ik = 1; await verlaufSpeichern(); } continue; }
    try { const r = await oeffEntschluesseln(code); const ich = !!r.selbst; await oeffMerken({ ich, von: r.geprueft && !ich ? r.absender : null, text: r.text, code, w: oeffStunde(code), ik: 1 }); beitraege++; } catch (y) {   }
  }
  { const n = platzhalterDazu(j.op, null); if (n) { beitraege += n; await verlaufSpeichern(); } }
  return beitraege;
}
function abgKennungWechsel(q) {
  if (!verlauf || !verlauf.abg || typeof verlauf.abg.q !== "string" || verlauf.abg.q === q) return;
  const l = Array.isArray(verlauf.abgAlt) ? verlauf.abgAlt : [];
  if (l.indexOf(verlauf.abg.q) < 0) verlauf.abgAlt = l.concat(verlauf.abg.q).slice(-50);
}
async function kurierDatenAnwenden(o) {
  const j = o && o.j;
  if (!j || typeof j !== "object" || Array.isArray(j) || !verlauf) return { kontakte: 0, chats: 0, beitraege: 0 };
  if (o.__alt) { frueherKurierHinweis(); return { kontakte: 0, chats: 0, beitraege: 0 }; }
  const neuK = await abgleichKontakte(j.k, 60, j.u === 1);
  if (Array.isArray(j.z) && j.z.length && zuUebernehmen(j.z[j.z.length - 1])) await verlaufSpeichern();
  if (Array.isArray(j.sb) && j.sb.length && await sbUebernehmen(j.sb[j.sb.length - 1])) await verlaufSpeichern();
  if (Array.isArray(j.og) && j.og.length && ohneGUebernehmen(j.og[j.og.length - 1])) await verlaufSpeichern();
  const n = await kurierChatsAnwenden(j.c, false);
  const beitraege = await kurierBeitraegeAnwenden(j);
  if (!o.__alt && typeof j.q === "string" && typeof j.b === "number") {
    const s = verlauf.abg && verlauf.abg.q === j.q ? verlauf.abg : { q: j.q, a: 0 };
    if ((+j.v || 0) <= s.a) s.a = Math.max(s.a, j.b);
    if (!(Array.isArray(verlauf.abgAlt) && verlauf.abgAlt.indexOf(j.q) >= 0)) { abgKennungWechsel(j.q); verlauf.abg = s; await verlaufSpeichern(); }
  }
  try { if (!$("#verl-liste").classList.contains("weg")) verlaufZeigen(); } catch (x) {   }
  return { kontakte: neuK, chats: n, beitraege };
}
async function standAnwenden(o) {
  if (!o || typeof o.q !== "string" || typeof o.s !== "number" || !verlauf) throw "Dieser Film ist nicht von deinem OFFK3Y-Kurier.";
  if (o.__alt) throw "Dieser Film kommt von einem früheren OFFK3Y-Kurier – zur Sicherheit wird nichts übernommen. Bitte den Film im aktuellen OFFK3Y-Kurier zeigen.";
  if (!isFinite(o.s) || (verlauf.abg && verlauf.abg.q === o.q && !(o.s > verlauf.abg.a)) || (Array.isArray(verlauf.abgAlt) && verlauf.abgAlt.indexOf(o.q) >= 0))
    throw "Dieser Film ist nicht neuer als der Stand deines OFFK3Y-Geräts – nichts übernommen. Im OFFK3Y-Kurier einen frischen Film „OFFK3Y-Gerät aktualisieren“ zeigen.";
  const neuK = await abgleichKontakte(o.k, 500);
  if (zuUebernehmen(o.z)) await verlaufSpeichern();
  if (!o.__alt && await sbUebernehmen(Array.isArray(o.sb) ? o.sb : [])) await verlaufSpeichern();
  if (!o.__alt && Array.isArray(o.og) && ohneGUebernehmen(o.og)) await verlaufSpeichern();
  let n = await kurierChatsAnwenden(o.c, true);
  if (!o.__alt) {
    await geraetNrFuellen();
    const nrZuEnc = {}; for (const [enc, nr] of geraetNrCache) nrZuEnc[nr] = enc;
    const drin = new Set((Array.isArray(o.c) ? o.c : []).map((c) => c && typeof c.d === "string" ? nrZuEnc[c.d] : null).filter(Boolean));
    const raus = verlauf.eintraege.filter((x) => x.n && !x.k.some((e) => drin.has(e)));
    if (raus.length) {
      verlauf.eintraege = verlauf.eintraege.filter((x) => !raus.includes(x));
      n += new Set(raus.map((x) => x.k[0])).size;
      await verlaufSpeichern();
    }
  }
  let beitraege = 0;
  const pb = o.pb && typeof o.pb === "object" && !Array.isArray(o.pb) ? o.pb : null;
  if (pb) {
    const codes = (Array.isArray(pb.c) ? pb.c : []).filter((c) => typeof c === "string" && c.startsWith(OEFF_PRAEFIX)).slice(0, 1000);
    const eigene = new Set((Array.isArray(pb.m) ? pb.m : []).filter((h) => typeof h === "string"));
    let du = false;
    for (const x of verlauf.oeff || []) if (!x.ich && eigene.has(oeffKennung(x.code))) { x.ich = true; x.von = null; x.neu = false; du = true; }
    if (!o.__alt) {
      const imKurier = new Set(codes.map(oeffKennung).concat(platzhalterLesen(pb.p).map((p) => p.h)));
      for (const x of verlauf.oeff || []) if (imKurier.has(oeffKennung(x.code))) x.ik = 1;
      verlauf.oeff = (verlauf.oeff || []).filter((x) => imKurier.has(oeffKennung(x.code)) || (x.ich && !x.ik));
      verlauf.oeffPh = [];
      du = true;
    }
    if (du) await verlaufSpeichern();
    for (const code of codes) {
      if (Array.isArray(verlauf.oeff) && verlauf.oeff.some((x) => oeffBasis(x.code) === oeffBasis(code))) continue;
      try { const r = await oeffEntschluesseln(code); const ich = !!r.selbst || eigene.has(oeffKennung(code)); await oeffMerken({ ich, von: r.geprueft && !ich ? r.absender : null, text: r.text, code, w: oeffStunde(code), ik: 1 }); beitraege++; } catch (y) {   }
    }
    if (!o.__alt) { beitraege += platzhalterDazu(pb.p, eigene); await verlaufSpeichern(); }
  }
  if (!o.__alt) { abgKennungWechsel(o.q); verlauf.abg = { q: o.q, a: o.s }; await verlaufSpeichern(); }
  try { if (!$("#verl-liste").classList.contains("weg")) verlaufZeigen(); } catch (x) {   }
  return { kontakte: neuK, chats: n, beitraege };
}
const STAND_MAX_BYTES = 5 * 1024 * 1024;
window.standFilmFertig = async (roh, z) => {
  if (typeof z !== "number" || !isFinite(z) || z < 0 || Math.floor(z) !== z || z > STAND_MAX_BYTES) throw "Dieser Film ist zu groß oder beschädigt – nichts übernommen.";
  const r = await vomKurierRoh(roh);
  if (!r) throw "Dieser Film ist nicht von deinem OFFK3Y-Kurier.";
  if (r.alt) throw "Dieser Film kommt von einem früheren OFFK3Y-Kurier – zur Sicherheit wird nichts übernommen. Bitte den Film im aktuellen OFFK3Y-Kurier zeigen.";
  const o = JSON.parse(dekodierer.decode(z ? window.updateInflieren(r.daten, z) : r.daten));
  if (r.alt) o.__alt = 1;
  if (o.j) return kurierDatenAnwenden(o);
  return standAnwenden(o);
};
function zeitVomKurier(o) {
  const t = o && typeof o.t === "number" ? o.t : 0, jetzt = Date.now();
  return t > jetzt - (LEBEN_STUNDEN + 1) * STUNDE_MS && t < jetzt + 10 * 60000 ? t : 0;
}
async function kurierTexteMerken(daten, enc, abgleich, von) {
  if (!verlauf || !klartextAn()) return;
  const liste = kurierTexteAus(daten), schnapp = typeof von === "number" && von >= 0;
  if (!liste.length && !schnapp) return;
  const k = [enc].filter(verlaufAn); if (!k.length) return;
  const chat = enc, grenze = Date.now() - LEBEN_STUNDEN * STUNDE_MS;
  let neu = 0;
  const bis = Date.now() + LEBEN_STUNDEN * STUNDE_MS;
  if (schnapp) {
    const im = new Set(liste.map((n) => n.i)), vorher = verlauf.eintraege.length;
    verlauf.eintraege = verlauf.eintraege.filter((x) => !(x.n && imChat(x, chat) && x.t >= von && !im.has(x.ki)));
    neu += vorher - verlauf.eintraege.length;
  }
  for (const n of liste) {
    if ((!abgleich && n.t < grenze) || n.t > Date.now() + 10 * 60000) continue;
    if (verlauf.weg && verlauf.weg[n.i]) continue;
    if (n.h) {
      const x = verlauf.eintraege.find((y) => y.code && y.code.slice(-16) === n.h && imChat(y, chat));
      const platz = verlauf.eintraege.find((y) => y.ph && y.ki === n.i && imChat(y, chat));
      if (x) {
        if (x.t !== n.t) { x.t = n.t; neu++; }
        if (platz) { verlauf.eintraege.splice(verlauf.eintraege.indexOf(platz), 1); neu++; }
      } else if (n.r === "e" && verlauf.einst.empfangen && !platz) {
        const p = { id: b64u(zufall(6)), t: n.t, r: "ein", k: k.slice(), ki: n.i, n: 1, ph: n.h, x: "Codec-Nachricht – hier noch nicht gescannt" };
        if (n.t < grenze) p.sb = bis;
        verlauf.eintraege.push(p); neu++;
      }
      continue;
    }
    if (n.r === "e" && !verlauf.einst.empfangen) continue;
    const da = verlauf.eintraege.find((x) => x.ki === n.i && imChat(x, chat));
    if (da) {
      const r = n.r === "a" ? "aus" : "ein";
      if (da.x !== n.x || da.t !== n.t || da.r !== r) { da.x = n.x; da.t = n.t; da.r = r; neu++; }
      if (abgleich && n.t < grenze && !(da.sb >= bis - 60000)) { da.sb = bis; neu++; }
      continue;
    }
    const e = { id: b64u(zufall(6)), t: n.t, r: n.r === "a" ? "aus" : "ein", k: k.slice(), ki: n.i, n: 1, x: n.x };
    if (n.t < grenze) e.sb = bis;
    verlauf.eintraege.push(e); neu++;
  }
  if (neu) await verlaufSpeichern();
  return neu;
}
function kurierWegMerken(liste) {
  verlauf.weg = verlauf.weg || {};
  for (const x of liste) if (x && x.n && typeof x.ki === "string" && x.ki) verlauf.weg[x.ki] = Date.now();
}
function verlaufBereinigen() {
  const vorher = JSON.stringify(verlauf.eintraege);
  const vorherZ = JSON.stringify(verlauf.zuletzt || {});
  verlauf.zuletzt = verlauf.zuletzt || {};
  verlauf.eintraege = verlauf.eintraege.filter((x) => !x.g);
  for (const ki of Object.keys(verlauf.weg || {})) if (verlauf.weg[ki] < Date.now() - 7 * 86400000) delete verlauf.weg[ki];
  for (const x of verlauf.eintraege) for (const enc of x.k) if (!(verlauf.zuletzt[enc] >= x.t)) verlauf.zuletzt[enc] = x.t;
  for (const s of Object.keys(verlauf.zuletzt)) if (s.indexOf("g:") === 0) delete verlauf.zuletzt[s];
  const grenze = Math.max(Date.now(), (tresor.startStunde + (tresor.gesehenBis || 0)) * STUNDE_MS) - LEBEN_STUNDEN * STUNDE_MS;
  verlauf.eintraege = verlauf.eintraege
    .filter((x) => !x.f && (x.t >= grenze || x.sb > Date.now()) && !istAbgelaufen(x.w) && !(x.r === "ein" && !verlauf.einst.empfangen))
    .map((x) => { x.k = x.k.filter(verlaufAn); return x; })
    .filter((x) => x.k.length);
  const vorherO = JSON.stringify(verlauf.oeff || []);
  verlauf.oeff = (verlauf.oeff || []).filter((x) => x.t >= Math.max(grenze, Date.now() - OEFF_STUNDEN * STUNDE_MS) && !istAbgelaufen(x.w));
  const vorherP = (verlauf.oeffPh || []).length;
  verlauf.oeffPh = (verlauf.oeffPh || []).filter((p) => p.t >= Math.max(grenze, Date.now() - OEFF_STUNDEN * STUNDE_MS));
  return JSON.stringify(verlauf.eintraege) !== vorher || JSON.stringify(verlauf.oeff) !== vorherO || JSON.stringify(verlauf.zuletzt) !== vorherZ || verlauf.oeffPh.length !== vorherP;
}
function verlaufReiterZeigen() {
  $("#d-verl").classList.remove("weg");
}
function klartextAn() { return !verlauf || verlauf.einst.klartext !== false; }
var textVersucht = new Set(), textNachtragLaeuft = false;
async function texteNachtragen(danach) {
  if (!verlauf || !klartextAn() || textNachtragLaeuft || !kZugang) return;
  const offen = verlauf.eintraege.filter((x) => !x.x && !textVersucht.has(x.code));
  if (!offen.length) return;
  textNachtragLaeuft = true;
  let neu = 0;
  try {
    for (const x of offen) {
      textVersucht.add(x.code);
      try { const r = await entschluesseln(zerlegen(x.code)); if (r && r.text) { x.x = r.text; neu++; } } catch (f) {   }
    }
    if (neu) { await verlaufSpeichern(); if (danach) danach(); }
  } finally { textNachtragLaeuft = false; }
}
function codeOhneAnhang(roh) { return String(roh).split("|")[0]; }
async function verlaufMerken(richtung, code, stunde, encs, selbst, text, zeit) {
  if (!verlauf) return;
  const da = verlauf.eintraege.find((x) => x.code === code);
  if (da) { if (text && !da.x && klartextAn()) { da.x = text; await verlaufSpeichern(); } return; }
  if (richtung === "ein" && !verlauf.einst.empfangen) return;
  const k = encs.filter(verlaufAn);
  if (!k.length) return;
  const e = { id: b64u(zufall(6)), w: stunde, t: zeit || Date.now(), r: richtung, k, code, s: !!selbst };
  if (text && klartextAn()) e.x = text;
  { const q = sendePQ.get(code); if (q) { e.q = q; sendePQ.delete(code); } }
  verlauf.eintraege.push(e);
  await verlaufSpeichern();
}
function zeitText(ms) {
  const d = new Date(ms), z = (n) => String(n).padStart(2, "0");
  return (window.SPRACHE === "en" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"])[d.getDay()] + " " + z(d.getDate()) + "." + z(d.getMonth() + 1) + ". " + uhrzeitText(ms);
}
function qrKlein(text, leinwand) {
  const qr = qrcode(0, QR_STUFE);
  qr.addData(text, "Byte");
  qr.make();
  const n = qr.getModuleCount(), rand = 2, px = 2;
  leinwand.width = leinwand.height = (n + 2 * rand) * px;
  const g = leinwand.getContext("2d");
  g.fillStyle = qrTag ? QR_HELL : "#000"; g.fillRect(0, 0, leinwand.width, leinwand.height);
  g.fillStyle = qrTag ? "#000" : QR_NACHT;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + rand) * px, (r + rand) * px, px, px);
}
let verlaufKontakt = null, verlaufOffen = null;
let entwurfFuer = null;
function verlaufZeigen() {
  if (verlauf && verlaufBereinigen()) verlaufSpeichern();
  verlaufKontakt = null;
  verlaufOben(null);
  $("#verl-detail").classList.add("weg"); $("#verl-gross").classList.add("weg");
  const box = $("#verl-liste");
  box.textContent = ""; box.classList.remove("weg");
  $("#verl-kopf-block").classList.remove("weg");
  const letzte = {};
  for (const x of verlauf ? verlauf.eintraege : []) for (const enc of x.k) if (!letzte[enc] || letzte[enc].t < x.t) letzte[enc] = x;
  for (const [enc, zt] of Object.entries((verlauf && verlauf.zuletzt) || {})) if (!letzte[enc]) letzte[enc] = { t: zt, k: [enc], r: "", leer: true };
  const reihen = Object.keys(letzte).map((enc) => ({ k: kontakte.find((c) => c.enc === enc), x: letzte[enc] }))
    .filter((r) => r.k).sort((a, b) => b.x.t - a.x.t);
  verlLeerenZeigen();
  const ohneChat = kontakte.filter((c) => !letzte[c.enc] && !sperrGrund(c)).sort((a, b) => a.name.localeCompare(b.name, "de"));
  const sucht = !verlAuswahl && (!!$("#verl-suche").value.trim() || document.activeElement === $("#verl-suche"));
  texteNachtragen(() => { if (!$("#t-verl").classList.contains("weg") && !$("#verl-liste").classList.contains("weg")) verlaufZeigen(); });
  if (!reihen.length && !(sucht && ohneChat.length)) {
    if (verlAuswahl) { verlAuswahl = null; verlAuswahlZeigen(); }
    $("#verl-suche-feld").classList.toggle("weg", !ohneChat.length);
    const p = document.createElement("p");
    p.className = "hinweis";
    p.textContent = "Noch keine Chats. Codes, die du schickst (und, wenn eingeschaltet, liest), bleiben hier 48 Stunden.";
    box.appendChild(p);
    return;
  }
  $("#verl-suche-feld").classList.remove("weg");
  const q = $("#verl-suche").value.trim().toLowerCase();
  const treffer = reihen.filter((r) => r.k.name.toLowerCase().includes(q));
  const kTreffer = sucht ? ohneChat.filter((c) => c.name.toLowerCase().includes(q)) : [];
  if (!treffer.length && !kTreffer.length) {
    const p = document.createElement("p");
    p.className = "hinweis kon-nichts";
    p.textContent = "Kein Chat mit „" + $("#verl-suche").value.trim() + "“";
    box.appendChild(p);
    return;
  }
  let tagVorher = "", nr = 0;
  for (const r of treffer) {
    const tag = verlTagText(r.x.t);
    if (tag !== tagVorher) {
      const u = document.createElement("div"); u.className = "verl-tag"; u.textContent = tag;
      box.appendChild(u); tagVorher = tag;
    }
    const anzahl = verlauf.eintraege.filter((x) => imChat(x, r.k.enc)).length;
    const b = document.createElement("button");
    b.type = "button"; b.className = "verl-zeile verl-v3" + (nr++ % 2 === 1 ? " streifen" : "");
    b.dataset.enc = r.k.enc; b.dataset.t = String(r.x.t);
    const kreis = document.createElement("span");
    kreis.className = "verl-kreis " + (r.x.leer ? "leer" : r.x.r === "aus" ? "aus" : "ein");
    if (!r.x.leer) kreis.appendChild(symbolSvg(r.x.r === "aus" ? ["M7 17L17 7", "M9 7h8v8"] : ["M17 7L7 17", "M15 17H7V9"], "15"));
    else kreis.appendChild(symbolSvg(["M8 12h8"], "15"));
    kreis.setAttribute("aria-label", r.x.leer ? "Chat leer" : r.x.r === "aus" ? "zuletzt gesendet" : "zuletzt empfangen");
    const n = document.createElement("b"); n.className = "verl-name";
    if (q) konMarkiert(n, r.k.name, q); else n.textContent = r.k.name;
    if (r.x.leer) {
      const v = document.createElement("span"); v.className = "verl-vorschau";
      v.textContent = "leer – Codes nach 48 Stunden gelöscht";
      n.appendChild(v);
    } else if (r.x.x && klartextAn()) {
      const v = document.createElement("span"); v.className = "verl-vorschau";
      const vor = r.x.r === "aus" ? "Du: " : "";
      if (r.x.n) v.textContent = vor + kurierTextSauber(r.x.x).replace(/\s+/g, " ");
      else if (window.sprache && sprache.istSprache(r.x.x)) {
        v.appendChild(document.createTextNode(vor));
        const m = symbolSvg(["M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z", "M6.5 11.5a5.5 5.5 0 0 0 11 0", "M12 17v3.5"], "13"); m.classList.add("mikro-klein");
        m.style.cssText = "vertical-align:-2px;margin-right:3px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round"; v.appendChild(m);
        v.appendChild(document.createTextNode(sprache.kurz(r.x.x)));
      } else { const tf = window.codecFoto ? window.codecFoto.teilen(r.x.x) : { text: r.x.x, bild: null };
        v.textContent = vor + (window.codecKarte && codecKarte.ist(tf.text) ? codecKarte.kurz(tf.text) : (tf.bild ? "Foto" + (tf.text ? " · " : "") : "") + tf.text.replace(/\s+/g, " ")); }
      n.appendChild(v);
    }
    const re = document.createElement("span"); re.className = "verl-rechts";
    const uhr = document.createElement("b"); uhr.textContent = uhrzeitText(r.x.t);
    re.appendChild(uhr); re.appendChild(document.createElement("br"));
    if (!r.x.leer && !(r.x.x && klartextAn())) re.appendChild(document.createTextNode(anzahl + (anzahl === 1 ? " Code" : " Codes")));
    const pf = document.createElement("i"); pf.className = "kon-pfeil"; pf.setAttribute("aria-hidden", "true");
    const grund = sperrGrund(r.k);
    if (grund) {
      b.classList.add("verl-verloren");
      const v = document.createElement("small"); v.className = "verl-zustand"; v.textContent = grund === "Handy verloren gemeldet" ? "verloren" : "abgelaufen";
      re.appendChild(v);
    }
    b.appendChild(kreis); b.appendChild(n); b.appendChild(re); b.appendChild(pf);
    if (verlAuswahl) b.classList.toggle("gewaehlt", verlAuswahl.has(r.k.enc));
    b.onclick = () => (verlAuswahl ? verlAuswahlTippen(r.k.enc, b) : verlaufKontaktZeigen(r.k.enc, true));
    langDruck(b, (x, y) => (verlAuswahl ? null : verlaufMenue(r.k.enc, x, y)));
    box.appendChild(b);
  }
  if (kTreffer.length) {
    { const t = document.createElement("div"); t.className = "verl-kon-titel"; t.textContent = "Kontakte"; box.appendChild(t); }
    if (treffer.length) { const s = document.createElement("div"); s.className = "verl-kon-strich"; box.appendChild(s); }
    for (const c of kTreffer) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "verl-zeile verl-v3 verl-ohne" + (nr++ % 2 === 1 ? " streifen" : "");
      b.dataset.enc = c.enc;
      const n = document.createElement("b"); n.className = "verl-name";
      if (q) konMarkiert(n, c.name, q); else n.textContent = c.name;
      const v = document.createElement("span"); v.className = "verl-vorschau"; v.textContent = "Noch kein Chat"; n.appendChild(v);
      b.appendChild(n);
      b.onclick = () => verlaufKontaktZeigen(c.enc, true);
      box.appendChild(b);
    }
  }
  box.classList.toggle("auswahl-an", !!verlAuswahl);
}
function verlLeerenZeigen() {
  const uebersicht = !$("#t-verl").classList.contains("weg") && !$("#verl-liste").classList.contains("weg");
  const imChat = !$("#t-verl").classList.contains("weg") && !$("#verl-detail").classList.contains("weg");
  $("#b-verl-plus").classList.toggle("weg", !uebersicht || !!verlAuswahl);
  $("#verl-auswahl-leiste").classList.toggle("weg", !uebersicht || !verlAuswahl);
  document.body.classList.toggle("chat-modus", imChat);
  if (imChat) chatLage();
  $("#b-verl-scan").classList.toggle("weg", !uebersicht || !!verlAuswahl);
  const konSicht = !$("#t-kon").classList.contains("weg") && $("#neu-kontakt-box").classList.contains("weg");
  $("#b-kon-plus").classList.toggle("weg", !konSicht || !!konAuswahl);
  $("#kon-auswahl-leiste").classList.toggle("weg", !konSicht || !konAuswahl);
}
function chatLage() {
  const vv = window.visualViewport, st = document.documentElement.style;
  const h = Math.round(vv ? vv.height : window.innerHeight) + "px", o = Math.round(vv ? vv.offsetTop : 0) + "px";
  if (st.getPropertyValue("--vv-h") !== h) st.setProperty("--vv-h", h);
  if (st.getPropertyValue("--vv-top") !== o) st.setProperty("--vv-top", o);
}
function chatUnten() { const b = $("#verl-blasen"); if (b) b.scrollTop = b.scrollHeight; }
var blasenUnten = true;
document.addEventListener("scroll", (e) => {
  const b = e.target;
  if (b && b.id === "verl-blasen") blasenUnten = b.scrollTop + b.clientHeight >= b.scrollHeight - 60;
}, true);
function touchWaechter(ziel, art, fn, capture) {
  const e = { ziel, art, fn, capture: !!capture, passiv: null };
  (touchWaechter.liste || (touchWaechter.liste = [])).push(e); touchWaechterSetzen(e);
  if (!touchWaechter.obs) {
    touchWaechter.obs = new MutationObserver(() => touchWaechter.liste.forEach(touchWaechterSetzen));
    touchWaechter.obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }
}
function touchWaechterSetzen(e) {
  const passiv = false;
  if (e.passiv === passiv) return;
  if (e.passiv !== null) e.ziel.removeEventListener(e.art, e.fn, { capture: e.capture });
  e.ziel.addEventListener(e.art, e.fn, { passive: passiv, capture: e.capture }); e.passiv = passiv;
}
{ let wx = 0, wy = 0;
  document.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { wx = e.touches[0].clientX; wy = e.touches[0].clientY; } }, { passive: true });
  touchWaechter(document, "touchmove", (e) => {
    if (!document.body.classList.contains("chat-modus") || e.touches.length !== 1) return;
    const t = e.target; if (!t || !t.closest || !t.closest("#verl-detail")) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY, dy = y - wy, dx = x - wx; wx = x; wy = y;
    if (Math.abs(dx) > Math.abs(dy)) return;
    const scroller = t.closest("#verl-blasen, textarea");
    if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
      const oben = scroller.scrollTop <= 0, unten = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
      if (!((dy > 0 && oben) || (dy < 0 && unten))) return;
    }
    if (e.cancelable) e.preventDefault();
  });
}
var untenHaltenBis = 0;
var chatFinger = false;
for (const ev of ["touchstart", "wheel"]) document.addEventListener(ev, (e) => {
  if (e.target && e.target.closest && e.target.closest("#verl-blasen")) { untenHaltenBis = 0; chatFinger = ev === "touchstart"; }
}, { passive: true, capture: true });
for (const ev of ["touchend", "touchcancel"]) document.addEventListener(ev, () => { chatFinger = false; }, { passive: true, capture: true });
function chatUntenNachziehen(ms) {
  if (!document.body.classList.contains("chat-modus") || !blasenUnten) return;
  const lief = untenHaltenBis > performance.now();
  untenHaltenBis = Math.max(untenHaltenBis, performance.now() + (ms || 800));
  if (lief) return;
  const schritt = () => {
    if (!document.body.classList.contains("chat-modus")) { untenHaltenBis = 0; return; }
    chatLage();
    const b = $("#verl-blasen");
    if (chatFinger) { untenHaltenBis = 0; return; }
    if (b && b.scrollHeight - b.clientHeight - b.scrollTop > 1) b.scrollTop = b.scrollHeight;
    blasenUnten = true;
    if (performance.now() < untenHaltenBis) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}
if (window.visualViewport) for (const ev of ["resize", "scroll"]) window.visualViewport.addEventListener(ev, () => {
  if (!document.body.classList.contains("chat-modus")) return;
  chatLage();
  if (ev === "resize") chatUntenNachziehen();
});
document.addEventListener("focusout", (e) => { if (e.target && e.target.id === "chat-text") chatUntenNachziehen(); });
document.addEventListener("load", (e) => {
  const t = e.target;
  if (!t || t.tagName !== "IMG" || !t.closest || !t.closest("#verl-blasen")) return;
  if (document.body.classList.contains("chat-modus") && blasenUnten && !chatFinger) chatUnten();
}, true);
function verlBlasenPlatz() {
  if (document.body.classList.contains("chat-modus")) { $("#verl-blasen").style.minHeight = ""; chatUnten(); return; }
  const e = $("#chat-leiste"), b = $("#verl-blasen");
  if (!e || !b || $("#verl-detail").classList.contains("weg")) return;
  b.style.minHeight = "";
  const kopfOben = $("#verl-detail").getBoundingClientRect().top + window.scrollY;
  for (let runde = 0; runde < 4; runde++) {
    const fehlt = window.innerHeight + kopfOben - document.documentElement.scrollHeight;
    if (fehlt <= 0) break;
    b.style.minHeight = Math.ceil(b.getBoundingClientRect().height + fehlt) + "px";
  }
}
window.addEventListener("resize", () => setTimeout(verlBlasenPlatz, 60));
function verlTagText(ms) {
  const d = new Date(ms), h = new Date(); h.setHours(0, 0, 0, 0);
  const t = new Date(d); t.setHours(0, 0, 0, 0);
  const diff = Math.round((h - t) / 86400000);
  const wt = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][d.getDay()];
  if (diff <= 0) return "Heute";
  if (diff === 1) return "Gestern";
  if (diff < 7) return wt;
  return wt + ", " + String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ".";
}
$("#verl-suche").oninput = () => verlaufZeigen();
$("#verl-suche").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
$("#verl-suche").addEventListener("focus", () => verlaufZeigen());
$("#verl-suche").addEventListener("blur", () => setTimeout(() => {
  if (!$("#t-verl").classList.contains("weg") && !$("#verl-liste").classList.contains("weg") && document.activeElement !== $("#verl-suche") && !$("#verl-suche").value.trim()) verlaufZeigen();
}, 350));
function verlaufKontaktZeigen(enc, tippen) {
  const k = kontakte.find((c) => c.enc === enc);
  if (!k) { verlaufZeigen(); return; }
  if (entwurfFuer !== enc) { const ct = document.getElementById("chat-text"); if (ct) ct.value = ""; entwurfFuer = enc; }
  verlaufKontakt = enc;
  verlaufOben(null);
  $("#verl-liste").classList.add("weg"); $("#verl-gross").classList.add("weg");
  $("#verl-kopf-block").classList.add("weg");
  $("#verl-detail").classList.remove("weg");
  verlLeerenZeigen();
  $("#verl-name").textContent = k.name;
  $("#verl-name").setAttribute("aria-label", "Kontakt anzeigen");
  const istVerloren = istVerlorenK(k);
  const istAbgel = !istVerloren && typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(k);
  $("#verl-name").classList.toggle("verloren", istVerloren);
  {
    const zu = istVerloren || istAbgel, feld = $("#chat-text");
    feld.disabled = zu; $("#b-chat-qr").disabled = zu; $("#chat-leiste").classList.toggle("gesperrt", zu);
    feld.placeholder = zu ? "Keine Nachricht möglich" : "Nachricht …";
    if (zu) feld.value = "";
  }
  const kopf = document.querySelector("#verl-detail .verl-kopf");
  if (kopf) { kopf.classList.remove("fest"); $("#verl-detail").style.paddingTop = ""; }
  const box = $("#verl-blasen");
  box.textContent = "";
  const liste = verlauf.eintraege.filter((x) => imChat(x, enc)).sort((a, b) => a.t - b.t);
  if (!liste.length) {
    const p = document.createElement("p"); p.className = "hinweis chat-leer";
    p.textContent = "Noch keine Codes mit " + k.name + ((istVerloren || istAbgel) ? "." : " – schreib unten los.");
    box.appendChild(p);
  }
  let tagVorher = "";
  for (const x of liste) {
    const tag = verlTagText(x.t);
    if (tag !== tagVorher) { const d = document.createElement("div"); d.className = "bl-tag"; d.textContent = tag; box.appendChild(d); tagVorher = tag; }
    const b = document.createElement("button");
    b.type = "button"; b.className = "blase " + x.r + (x.n ? " vom-kurier" : "");
    if (x.x && klartextAn()) {
      b.classList.add("text");
      { const t = document.createElement("span"); t.className = "bl-txt"; const tf = window.codecFoto ? window.codecFoto.teilen(x.x) : { text: x.x, bild: null };
        if (x.n) t.appendChild(document.createTextNode(kurierTextSauber(x.x)));
        else if (window.sprache && sprache.istSprache(x.x)) sprache.knopf(t, x.x);
        else { if (tf.bild) { const fb = document.createElement("img"); fb.className = "oeffr-foto bl-foto"; fb.alt = "Foto"; fb.src = tf.bild; fb.onclick = (ev) => { ev.stopPropagation(); window.codecFoto.grossZeigen(tf.bild); }; t.appendChild(fb); }
          if (tf.text) t.appendChild(window.codecKarte ? codecKarte.inhalt(tf.text, tf.bild, x.r === "ein" && !x.n) : document.createTextNode(tf.text)); }
        b.appendChild(t); }
      const z = document.createElement("span"); z.className = "bl-fuss";
      const q = document.createElement("i"); q.className = "bl-code";
      if (x.n) q.classList.add("bl-kurier");
      else q.appendChild(symbolSvg(["M3.5 3.5h6.5v6.5H3.5z", "M14 3.5h6.5v6.5H14z", "M3.5 14h6.5v6.5H3.5z", "M14 14h2.5v2.5H14zM18 18h2.5v2.5H18z"], "11"));
      q.appendChild(document.createTextNode(x.n ? (window.SPRACHE === "en" ? "OFFK3Y Courier" : "OFFK3Y-Kurier") : "Code"));
      z.appendChild(q); z.appendChild(document.createTextNode(uhrzeitText(x.t)));
      b.appendChild(z);
    } else {
      const c = document.createElement("canvas"); qrKlein(x.code, c);
      const z = document.createElement("span");
      z.textContent = (x.r === "aus" ? "↗ " : "↙ ") + uhrzeitText(x.t);
      b.appendChild(c); b.appendChild(z);
    }
    if (b.classList.contains("text") && !x.n) {
      const r = document.createElement("span"); r.className = "bl-wz"; r.setAttribute("aria-hidden", "true");
      const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24");
      s.innerHTML = '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/>';
      r.appendChild(s); b.insertBefore(r, b.firstChild);
      const vor = box.lastElementChild;
      if (vor && vor.classList.contains("text") && !vor.classList.contains("vom-kurier") && vor.classList.contains(x.r)) { b.classList.add("folge"); vor.classList.add("vor-folge"); }
    }
    b.onclick = () => { if (!x.n) verlaufGross(x); };
    const nurText0 = x.n ? kurierTextSauber(x.x) : window.codecFoto && x.x ? window.codecFoto.teilen(x.x).text : x.x;
    const nurText = window.codecKarte && nurText0 && !x.n ? codecKarte.lesbar(nurText0) : nurText0;
    const mitText = !!(nurText && klartextAn());
    langDruck(b, (px, py) => druckMenue(px, py, [
      ...(mitText ? [{ text: "Kopieren", symbol: kopierSymbol(), tun: () => textKopieren(nurText) }] : []),
      ...(mitText && window.chatBlatt ? [{ text: "Weiterleiten", symbol: weiterSymbol(), tun: () => window.chatBlatt.auf(null, nurText) }] : []),
      ...(x.r === "ein" ? [{ text: "Kontakt anzeigen", symbol: personSymbol(), tun: () => kontaktOeffnen(enc) }] : []),
      ...(!x.n && x.code && window.nachrichtDetails ? [{ text: "Nachrichten-Details", symbol: window.nachrichtDetails.symbol(), tun: () => codecDetails(x, enc) }] : []),
      { text: x.n ? "Nachricht löschen" : "Code löschen", symbol: muellSymbol(), rot: true, tun: () => verlaufCodeLoeschen(x, enc) }
    ]));
    box.appendChild(b);
  }
  {
    const leiste = $("#chat-leiste");
    let h = leiste.querySelector(".leiste-gesperrt");
    if (!h) { h = document.createElement("p"); h.className = "leiste-gesperrt"; h.setAttribute("role", "status"); leiste.appendChild(h); }
    h.textContent = istAbgel ? "„" + k.name + "“ kann nicht kontaktiert werden. Das Guthaben von „" + k.name + "“ ist abgelaufen."
      : istVerloren ? "„" + k.name + "“ hat das Handy als verloren gemeldet – an diesen Kontakt kann gerade nichts gesendet werden." : "";
  }
  $("#f-chat").textContent = ""; $("#chat-zaehler").textContent = "";
  if (tippen) { try { $("#chat-text").focus({ preventScroll: true }); } catch (x) { $("#chat-text").focus(); } }
  verlBlasenPlatz();
  window.scrollTo(0, document.body.scrollHeight);
  blasenUnten = true; chatUntenNachziehen(1500);
  setTimeout(verlKopfHinterlegen, 0);
  texteNachtragen(() => { if (verlaufKontakt === enc && !$("#verl-detail").classList.contains("weg")) verlaufKontaktZeigen(enc); });
}
async function verlaufGross(x) {
  verlaufOffen = x;
  if (verlaufKontakt) verlaufOben({ enc: verlaufKontakt });
  $("#verl-detail").classList.add("weg");
  $("#verl-gross").classList.remove("weg");
  verlLeerenZeigen();
  const kopie = x.r === "aus" && verteilerKopie(x.code);
  const anhang = x.r === "aus" && !kopie ? kurierAnhang(x.k.map((enc) => kontakte.find((c) => c.enc === enc)).filter(Boolean)) : "";
  codeZeigen(x.code + anhang + (anhang ? await huelleAnhang(x.k.map((enc) => kontakte.find((c) => c.enc === enc)).filter(Boolean)) : ""), "#verl-leinwand", "#verl-teile", qrZeichnen);
  const namen = x.k.map((enc) => (kontakte.find((c) => c.enc === enc) || {}).name).filter(Boolean);
  $("#verl-von").textContent = (x.r === "aus" ? "An " : "Von ") + namenListe(namen);
  $("#verl-info").textContent = zeitText(x.t) + " · lesbar bis " + ablaufText(x.w);
  if (x.r === "ein") $("#verl-info").textContent += " · empfangen – nicht zum Weiterschicken";
  else if (kopie) $("#verl-info").textContent += " · deine Kopie – zum erneuten Senden neu schreiben";
  else if (!anhang) $("#verl-info").textContent += " · nur offline erreichbar – Kontakt-Code des Empfängers einmal neu scannen";
  $("#b-verl-lesen").classList.add("weg");
  window.scrollTo(0, 0);
}
function verlaufGrossZu() {
  verlaufOffen = null;
  qrLoeschen("#verl-leinwand");
  $("#verl-gross").classList.add("weg");
}
let verlaufObenZiel = null;
function verlaufOben(ziel) {
  verlaufObenZiel = ziel;
  $("#b-verl-oben").classList.toggle("weg", !ziel);
  $("#s-haupt").classList.toggle("pfeil-an", !!ziel);
}
$("#b-verl-oben").onclick = () => {
  const z = verlaufObenZiel;
  if (!z) return;
  if (z === "liste") { verlaufZeigen(); window.scrollTo(0, 0); return; }
  reiter("verl");
  verlaufKontaktZeigen(z.enc);
};
$("#b-verl-zu").onclick = () => { verlaufGrossZu(); if (verlaufKontakt) verlaufKontaktZeigen(verlaufKontakt); else verlaufZeigen(); };
let lesenAusVerlauf = null;
$("#b-verl-lesen").onclick = () => {
  const x = verlaufOffen, enc = verlaufKontakt;
  if (!x) return;
  reiter("ent");
  lesenAusVerlauf = { x, enc };
  if (enc) verlaufOben({ enc });
  codeGefunden(x.code);
};
async function verlaufCodeLoeschen(x, enc) {
  if (!x || !enc || !await bestaetigen("Code löschen?", "Dieser Code verschwindet aus dem Chat mit " + kontaktName(enc) + ".")) return;
  kurierWegMerken([x]);
  x.k = x.k.filter((e) => e !== enc);
  verlauf.eintraege = verlauf.eintraege.filter((y) => y.k.length);
  await verlaufSpeichern();
  verlaufGrossZu();
  verlaufReiterZeigen();
  if (verlauf.eintraege.some((y) => imChat(y, enc))) verlaufKontaktZeigen(enc); else verlaufZeigen();
}
$("#b-verl-weg").onclick = () => verlaufCodeLoeschen(verlaufOffen, verlaufKontakt);
async function verlaufKontaktLoeschen(enc) {
  if (!enc || !await bestaetigen("Chat leeren?", "Alle Codes mit " + kontaktName(enc) + " werden gelöscht, der Chat verschwindet aus der Liste. Der Kontakt bleibt.", "Leeren")) return;
  if (verlauf.zuletzt) delete verlauf.zuletzt[enc];
  kurierWegMerken(verlauf.eintraege.filter((x) => imChat(x, enc)));
  for (const x of verlauf.eintraege) if (imChat(x, enc)) x.k = x.k.filter((e) => e !== enc);
  verlauf.eintraege = verlauf.eintraege.filter((y) => y.k.length);
  await verlaufSpeichern();
  verlaufReiterZeigen();
  verlaufZeigen(); window.scrollTo(0, 0);
  erledigtZeigen("Chat geleert ✓");
}
function kontaktName(enc) { return (kontakte.find((c) => c.enc === enc) || {}).name || "diesem Kontakt"; }
$("#b-verl-chat-zu").onclick = () => { verlaufZeigen(); window.scrollTo(0, 0); };
$("#verl-name").onclick = () => {
  const adr = verlaufKontakt; if (!adr) return;
  const k = kontakte.find((c) => c.enc === adr); if (!k) return;
  let qs = false; try { qs = !!(window.codecPQ && window.codecPQ.geschuetzt(k)); } catch (x) { qs = false; }
  window.chatEinstellungen(k.name, qs ? "Verschlüsselt · quantensicher" : "Verschlüsselt", [
    { text: "Kontakt anzeigen", symbol: personSymbol(), tun: () => kontaktOeffnen(adr) },
    { text: "Chat leeren", symbol: muellSymbol(), rot: true, tun: () => verlaufKontaktLoeschen(adr) }
  ]);
};
function personSymbol() { return symbolSvg(["M12 12.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z", "M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"], "20"); }
function kontakteSymbol() { return symbolSvg(["M9 11.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z", "M3 19c.7-3 3-4.6 6-4.6 1.3 0 2.5.3 3.4.9", "M17.5 15.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z", "M17.5 15.5v5M17.5 18.3h1.9M17.5 20.3h1.4"], "20"); }
function warnSymbol() { const s = symbolSvg(["M12 3.5l9.5 16.5h-19z", "M12 10v4.5", "M12 17.2v.1"], "24"); s.setAttribute("data-warn", "1"); return s; }
function hakenSymbol() { return symbolSvg(["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M8 12.5l2.8 2.8L16.5 9.5"], "24"); }
function infoSymbol() { return symbolSvg(["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", "M12 11v5.5", "M12 7.6v.1"], "24"); }
function verteilerKopie(code) {
  try { return typeof code === "string" && code.indexOf(PRAEFIX) === 0 && vonB64u(code.slice(PRAEFIX.length, PRAEFIX.length + 4))[0] === FORMAT_V; } catch (x) { return false; }
}
async function nameFragen(titel, wert) {
  const p = bestaetigen(titel, "", "Speichern", stiftSymbol());
  const f = $("#frage-feld");
  f.value = wert || ""; f.placeholder = "Name"; f.classList.remove("weg");
  const ok = await p;
  f.blur(); f.classList.add("weg");
  const neu = f.value.trim().slice(0, 48);
  return ok && neu ? neu : null;
}
$("#frage-feld").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); frageZu(true); } };
$("#b-kon-plus").onclick = () => { if (kameraStartet || scanAktiv) return; kameraVorher(); dockMarkieren("scan"); kameraStart("kontakt"); };
let plusSchreiben = false;
function oeffFensterZeigen(r) {
  $("#oeff-von").textContent = r.geprueft ? "Von: " + r.absender + " ✓" : "Absender unbekannt – nicht in deinen Kontakten";
  $("#oeff-von").classList.toggle("warnung", !r.geprueft);
  const tf = window.codecFoto ? window.codecFoto.teilen(r.text) : { text: r.text, bild: null }, inh = $("#oeff-inhalt");
  inh.textContent = "";
  if (tf.bild) { const fb = document.createElement("img"); fb.className = "oeffr-foto"; fb.alt = "Foto"; fb.src = tf.bild; fb.onclick = () => window.codecFoto.grossZeigen(tf.bild); inh.appendChild(fb); }
  if (tf.text) inh.appendChild(document.createTextNode(tf.text));
  $("#oeff-fenster").classList.remove("weg");
}
function oeffFensterZu() { $("#oeff-fenster").classList.add("weg"); $("#oeff-inhalt").textContent = ""; $("#oeff-von").textContent = ""; }
$("#b-oeff-schliessen").onclick = () => { oeffFensterZu(); reiter("oeff"); window.scrollTo(0, 0); };
$("#b-verl-scan").onclick = () => { if (kameraStartet || scanAktiv) return; kameraVorher(); dockMarkieren("verl"); kameraStart("alles"); };
var scanAusChat = null;
let gelesenChat = null;
function chatScannen() {
  if (kameraStartet || scanAktiv || !verlaufKontakt) return;
  kameraVorher(); if (kameraZurueck) kameraZurueck.chat = verlaufKontakt;
  scanAusChat = { chat: verlaufKontakt, t: Date.now() };
  kameraStart("alles");
}
{
  const k = document.createElement("button");
  k.id = "b-chat-scan"; k.type = "button"; k.setAttribute("aria-label", "Nachricht scannen");
  k.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/></svg>';
  $("#chat-leiste").appendChild(k);
  k.onclick = chatScannen;
  const ausrichten = () => {
    const p = k.parentElement, r = p.getBoundingClientRect(); let m = null;
    for (const b of p.querySelectorAll(".rund")) { if (b === k || b.offsetParent === null) continue; const q = b.getBoundingClientRect(); if (!m || q.right > m.right) m = q; }
    if (!m || !r.width) return;
    k.style.right = Math.round(r.right - m.right + (m.width - 40) / 2) + "px";
    k.style.bottom = Math.round(r.bottom - m.top + 7) + "px";
  };
  if (window.ResizeObserver) new ResizeObserver(ausrichten).observe($("#chat-leiste"));
  window.addEventListener("resize", ausrichten);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", ausrichten);
  k.ausrichten = ausrichten;
}
$("#b-chat-qr").onclick = async () => {
  if (window.sprache && sprache.laeuft()) { sprache.stoppen(); return; }
  const f = $("#f-chat"), knopf = $("#b-chat-qr"), feld = $("#chat-text"), text = feld.value;
  const k = kontakte.find((c) => c.enc === verlaufKontakt);
  f.textContent = "";
  if (!k) return;
  if (!text.trim()) { f.textContent = "Erst die Nachricht tippen."; feld.focus(); return; }
  const empf = [k], max = maxTextBytes(empf.length + 1, TEXT_ROH, empf);
  if (text2b(text).length > max) { f.textContent = "Nachricht zu lang (höchstens " + max + " Zeichen)."; return; }
  knopf.disabled = true;
  try {
    const { code, stunde } = await verschluesseln(text, empf, true);
    qrVollDaten = { empf, code, stunde };
    codeZeigen(code + kurierAnhang(empf) + await huelleAnhang(empf), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
    $("#qr-voll-an").textContent = "Für " + namenListe(empf.map((e) => e.name));
    $("#qr-voll-info").textContent = "Lesbar bis " + ablaufText(stunde);
    qrVollAuf();
    feld.value = ""; chatVorher = ""; chatFeldHoehe(); $("#chat-zaehler").textContent = "";
    plusSchreiben = { enc: k.enc };
    try { await verlaufMerken("aus", code, stunde, [k.enc], true, text); } catch (x) {   }
  } catch (x) {
    f.textContent = fehlerText(x);
  } finally {
    knopf.disabled = false;
  }
};
window.fotoSenden = async function (anhang, textVorgabe) {
  const f = $("#f-chat"), feld = $("#chat-text"), k = kontakte.find((c) => c.enc === verlaufKontakt);
  if (!k || !anhang) { f.textContent = "Erst einen Chat öffnen."; return; }
  const text = (typeof textVorgabe === "string" ? textVorgabe.trim() : (feld ? feld.value.trim() : "")) + anhang;
  try {
    const { code, stunde } = await verschluesseln(text, [k], true);
    qrVollDaten = { empf: [k], code, stunde };
    codeZeigen(code + kurierAnhang([k]) + await huelleAnhang([k]), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
    $("#qr-voll-an").textContent = "Für " + k.name + " · Foto";
    $("#qr-voll-info").textContent = "Lesbar bis " + ablaufText(stunde);
    qrVollAuf();
    plusSchreiben = { enc: k.enc };
    if (feld) { feld.value = ""; feld.dispatchEvent(new Event("input")); }
    try { await verlaufMerken("aus", code, stunde, [k.enc], true, text); } catch (x) {   }
  } catch (x) { f.textContent = fehlerText(x); }
};
async function sprachSenden(bytes, kAus) {
  const f = $("#f-chat"), k = kAus || kontakte.find((c) => c.enc === verlaufKontakt);
  if (!k || !bytes || bytes.length < 8) { f.textContent = "Keine Aufnahme."; return; }
  const text = sprache.alsText(bytes);
  try {
    const { code, stunde } = await verschluesseln(text, [k], true);
    qrVollDaten = { empf: [k], code, stunde };
    codeZeigen(code + kurierAnhang([k]) + await huelleAnhang([k]), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
    $("#qr-voll-an").textContent = "Für " + k.name + " · Sprachnachricht " + Math.round(sprache.dauer(bytes)) + " s";
    $("#qr-voll-info").textContent = "Lesbar bis " + ablaufText(stunde);
    qrVollAuf();
    plusSchreiben = { enc: k.enc };
    try { await verlaufMerken("aus", code, stunde, [k.enc], true, text); } catch (x) {   }
  } catch (x) { f.textContent = fehlerText(x); }
}
{ const m = $("#b-chat-mikro"), feld = $("#chat-text");
  if (m && window.sprache) {
    const zeit = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
    const SVG = (pfade) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + pfade.map((d) => '<path d="' + d + '"/>').join("") + "</svg>";
    const MIKRO = SVG(["M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z", "M6.5 11.5a5.5 5.5 0 0 0 11 0", "M12 17v3.5"]);
    const ZICKZACK = SVG(["M2 12h2.5l2-5 3 10 3-12 3 14 2.5-9 1.5 4H22"]), PAUSE = SVG(["M9 6.5v11", "M15 6.5v11"]);
    const WEITER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/></svg>';
    const bar = $("#c-aufnahme"), zeitEl = bar.querySelector(".ton-zeit"), welle = bar.querySelector(".az-welle");
    const pz = $("#b-chat-pause"), x = $("#b-chat-weg"), st = $("#b-chat-stimme");
    const oben = document.createElement("div"); oben.id = "c-aufnahme-oben"; oben.className = "weg"; oben.append(pz, zeitEl); $("#chat-leiste").appendChild(oben);
    const obenStelle = () => {
      const l = $("#chat-leiste"), q = $("#b-chat-qr"); if (!l || !q || oben.classList.contains("weg")) return;
      const r = l.getBoundingClientRect(), m = q.getBoundingClientRect(); if (!r.width || !m.width) return;
      oben.style.right = Math.round(r.right - m.right) + "px"; oben.style.bottom = Math.round(r.bottom - m.top + 7) + "px";
    };
    const N = 44, balken = [], pegel = new Array(N).fill(0);
    for (let i = 0; i < N; i++) { const b = document.createElement("i"); welle.appendChild(b); balken.push(b); }
    if (window.funkenGewebe) funkenGewebe.anbringen(welle, { pegel: () => Math.min(1, Math.pow(sprache.pegel() * 5, .8)),     still: () => sprache.pausiert(), rot: () => bar.classList.contains("az-pause"), verzerrt: () => !!sprache.tarn(), farbe: ["222,176,70", "255,226,150"] });
    const setze = (el, html, label) => { if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; } el.setAttribute("aria-label", label); };
    const stand = (s) => {
      const p = sprache.pausiert(), t = sprache.tarn();
      zeitEl.textContent = typeof s === "number" ? zeit(s) : "…";
      bar.classList.toggle("az-pause", p); bar.classList.toggle("az-ink", t);
      setze(pz, PAUSE, p ? "Aufnahme fortsetzen" : "Aufnahme pausieren");
      oben.classList.toggle("pausiert", p);
      setze(st, t ? ZICKZACK : MIKRO, t ? "Stimme: Tarnstimme – antippen für Normal" : "Stimme: Normal – antippen für Tarnstimme");
      st.classList.toggle("an", t);
    };
    const leiste = (an) => {
      bar.classList.toggle("weg", !an); st.classList.toggle("weg", !an); oben.classList.toggle("weg", !an); if (an) requestAnimationFrame(obenStelle);
      m.classList.toggle("weg", an); feld.classList.toggle("weg", an);
      if (!an) { pegel.fill(0); for (const b of balken) b.style.height = "2px"; }
    };
    const aus = () => { leiste(false); m.classList.remove("an", "startet"); feld.placeholder = "Nachricht …"; feld.readOnly = false; };
    setInterval(() => {
      if (!bar.classList.contains("weg")) obenStelle();
      if (bar.classList.contains("weg") || sprache.pausiert()) return;
      pegel.shift(); pegel.push(sprache.pegel());
      for (let i = 0; i < N; i++) balken[i].style.height = wellenHoehe(pegel[i], 28) + "px";
    }, 80);
    for (const k of [pz, x, st]) k.addEventListener("pointerdown", (ev) => ev.preventDefault());
    pz.onclick = async () => {
      if (!sprache.laeuft()) return;
      if (sprache.pausiert()) {
        pz.classList.add("startet");
        try { await sprache.weiter(); } catch (y) { $("#f-chat").textContent = "Mikrofon geht nicht: " + (y && y.name === "NotAllowedError" ? "bitte in den Einstellungen erlauben." : fehlerText(y)); }
        pz.classList.remove("startet");
      } else sprache.pause();
      stand(sprache.sekunden());
    };
    x.onclick = () => { if (!sprache.laeuft()) return; sprache.abbrechen(); aus(); };
    st.onclick = () => { if (!sprache.laeuft()) return; sprache.tarn(!sprache.tarn()); stand(sprache.sekunden()); };
    m.addEventListener("pointerdown", () => { try { if (!sprache.laeuft()) sprache.vorwaermen(); } catch (y) {   } });
    m.onclick = async () => {
      $("#f-chat").textContent = "";
      if (sprache.laeuft()) return;
      try {
        feld.value = ""; feld.readOnly = true; m.classList.add("an", "startet");
        await sprache.aufnehmen(stand,
          (bytes) => { aus(); if (bytes) sprachSenden(bytes); },
          () => stand(0),
          () => { leiste(false); m.classList.add("weg"); feld.placeholder = "Wird verpackt …"; });
        m.classList.remove("startet"); stand(null); leiste(true);
      } catch (y) { aus(); $("#f-chat").textContent = "Mikrofon geht nicht: " + (y && y.name === "NotAllowedError" ? "bitte in den Einstellungen erlauben." : fehlerText(y)); }
    };
  } }
function chatFeldHoehe() {
  const f = $("#chat-text"); f.style.height = "40px"; f.style.height = Math.min(120, Math.max(40, f.scrollHeight)) + "px";
}
let chatVorher = "";
const chatMax = () => {
  return maxTextBytes(2, TEXT_ROH, [kontakte.find((c) => c.enc === verlaufKontakt)].filter(Boolean));
};
function chatLaengeZeigen(voll) {
  const n = text2b($("#chat-text").value).length, max = chatMax();
  $("#chat-zaehler").textContent = n > max * 0.8 ? n + " / " + max : "";
  $("#f-chat").textContent = voll || n >= max ? "Nachricht ist voll (" + max + " Zeichen) – mehr passt nicht in einen Code." : "";
}
$("#chat-text").addEventListener("input", () => {
  const feld = $("#chat-text"), max = chatMax();
  let voll = false;
  if (text2b(feld.value).length > max) {
    voll = true;
    const zuviel = feld.value.length - chatVorher.length;
    if (zuviel <= 2 && text2b(chatVorher).length <= max) {
      const pos = Math.max(0, (feld.selectionStart || 0) - zuviel);
      feld.value = chatVorher;
      try { feld.setSelectionRange(pos, pos); } catch (x) {   }
    } else {
      const z = Array.from(feld.value);
      while (z.length && text2b(z.join("")).length > max) z.pop();
      feld.value = z.join("");
    }
    try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {   }
  }
  chatVorher = feld.value;
  chatFeldHoehe();
  chatLaengeZeigen(voll);
});
$("#chat-text").addEventListener("focus", () => { chatVorher = $("#chat-text").value; });
function chatTastatur() {
  const vv = window.visualViewport, tippt = document.body.classList.contains("tippt");
  const unten = vv && tippt ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
  document.documentElement.style.setProperty("--tastatur", unten + "px");
}
if (window.visualViewport) { window.visualViewport.addEventListener("resize", chatTastatur); window.visualViewport.addEventListener("scroll", chatTastatur); }
document.addEventListener("focusin", () => setTimeout(chatTastatur, 60));
document.addEventListener("focusout", () => setTimeout(chatTastatur, 60));
async function alleChatsLoeschen() {
  if (!verlauf || (!verlauf.eintraege.length && !Object.keys(verlauf.zuletzt || {}).length)) return;
  if (!await bestaetigen("Alle Chats löschen?", "Alle gespeicherten Codes mit allen Kontakten werden gelöscht, die Chat-Liste ist danach leer. Deine Kontakte bleiben.\n\nEinzelne Chats löschst du, indem du sie in der Liste gedrückt hältst.", "Alle löschen")) return;
  kurierWegMerken(verlauf.eintraege);
  verlauf.eintraege = []; verlauf.zuletzt = {};
  await verlaufSpeichern();
  verlaufReiterZeigen();
  verlaufZeigen();
  menueFuellen();
  erledigtZeigen("Alle Chats gelöscht ✓");
}
function verlKontaktSuchen() {
  const s = $("#verl-suche"); if (!s) return;
  s.value = ""; $("#verl-suche-feld").classList.remove("weg");
  window.scrollTo(0, 0);
  try { s.focus({ preventScroll: true }); } catch (x) { s.focus(); }
  verlaufZeigen();
}
function verlaufMenue(enc, x, y) {
  druckMenue(x, y, [
    { text: "Chat öffnen", symbol: symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), tun: () => verlaufKontaktZeigen(enc, true) },
    { text: "Kontakt anzeigen", symbol: symbolSvg(["M12 12.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z", "M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2"], "20"), tun: () => kontaktOeffnen(enc) },
    { text: "Kontakt suchen", symbol: symbolSvg(["M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z", "M16 16l4.5 4.5"], "20"), tun: verlKontaktSuchen },
    { text: "Chat löschen", symbol: muellSymbol(), rot: true, tun: () => verlAuswahlAn(enc) }
  ]);
}
var verlAuswahl = null;
function verlAuswahlListe() {
  const s = new Set();
  for (const x of verlauf ? verlauf.eintraege : []) for (const enc of x.k) s.add(enc);
  for (const enc of Object.keys((verlauf && verlauf.zuletzt) || {})) s.add(enc);
  return Array.from(s).filter((enc) => kontakte.some((c) => c.enc === enc));
}
function verlAuswahlZeigen() {
  const n = verlAuswahl ? verlAuswahl.size : 0, alle = verlAuswahlListe();
  $("#verl-auswahl-zahl").innerHTML = "<b>" + n + "</b><span>ausgewählt</span>";
  $("#b-verl-auswahl-weg").disabled = n === 0;
  $("#b-verl-auswahl-alle").textContent = n && n === alle.length ? "Keine" : "Alle";
  $("#verl-liste").classList.toggle("auswahl-an", !!verlAuswahl);
  verlLeerenZeigen();
}
function verlAuswahlAn(enc) {
  verlAuswahl = new Set(enc ? [enc] : []);
  verlaufZeigen(); verlAuswahlZeigen();
}
function verlAuswahlAus() { if (!verlAuswahl) return; verlAuswahl = null; verlaufZeigen(); verlAuswahlZeigen(); }
function verlAuswahlTippen(enc, zeile) {
  if (verlAuswahl.has(enc)) verlAuswahl.delete(enc); else verlAuswahl.add(enc);
  zeile.classList.toggle("gewaehlt", verlAuswahl.has(enc));
  verlAuswahlZeigen();
}
$("#b-verl-auswahl-nein").onclick = verlAuswahlAus;
$("#b-verl-auswahl-alle").onclick = () => {
  if (!verlAuswahl) return;
  const alle = verlAuswahlListe();
  verlAuswahl = verlAuswahl.size === alle.length ? new Set() : new Set(alle);
  verlaufZeigen(); verlAuswahlZeigen();
};
$("#b-verl-auswahl-weg").onclick = async () => {
  const n = verlAuswahl ? verlAuswahl.size : 0;
  if (!n) return;
  if (!await bestaetigen(n === 1 ? "Chat löschen?" : n + " Chats löschen?", "Alle Codes " + (n === 1 ? "dieses Chats" : "dieser Chats") + " werden gelöscht. Die Kontakte bleiben.")) return;
  const weg = verlAuswahl;
  for (const enc of weg) {
    if (verlauf.zuletzt) delete verlauf.zuletzt[enc];
    kurierWegMerken(verlauf.eintraege.filter((x) => imChat(x, enc)));
    for (const x of verlauf.eintraege) if (imChat(x, enc)) x.k = x.k.filter((e) => e !== enc);
  }
  verlauf.eintraege = verlauf.eintraege.filter((y) => y.k.length);
  await verlaufSpeichern();
  verlAuswahl = null;
  verlaufReiterZeigen();
  verlaufZeigen(); verlAuswahlZeigen();
  erledigtZeigen(n === 1 ? "Chat gelöscht ✓" : n + " Chats gelöscht ✓");
};
function verlKopfHinterlegen() {
  const k = document.querySelector("#verl-detail .verl-kopf"), erst = $("#verl-blasen").firstElementChild;
  if (!k) return;
  const d = $("#verl-detail"), sichtbar = !d.classList.contains("weg") && !$("#t-verl").classList.contains("weg");
  if (!k.classList.contains("fest")) k.dataset.ruhe = String(k.getBoundingClientRect().top + window.pageYOffset);
  const fest = sichtbar && window.pageYOffset > (+k.dataset.ruhe || 0);
  if (fest !== k.classList.contains("fest")) {
    k.classList.toggle("fest", fest);
    d.style.paddingTop = fest ? (k.offsetHeight + 12) + "px" : "";
  }
  const unter = !$("#verl-detail").classList.contains("weg") && !$("#t-verl").classList.contains("weg") && !!erst &&
    erst.getBoundingClientRect().top < k.getBoundingClientRect().bottom - 2;
  k.classList.toggle("hinterlegt", unter);
}
window.addEventListener("scroll", verlKopfHinterlegen, { passive: true });
window.addEventListener("resize", verlKopfHinterlegen);
function kontaktOeffnen(enc) { kontaktFenster(enc); }
function verlaufEinstZeigen() {
  if (!verlauf) return;
  $("#verl-empfangen").checked = verlauf.einst.empfangen;
  $("#verl-klartext").checked = klartextAn();
  $("#verl-klartext-text").textContent = "Nachrichten im Chat lesbar anzeigen";
  $("#verl-empfangen-text").textContent = verlauf.einst.empfangen ? "Gelesene Nachrichten bleiben im Chat" : "Gelesene Nachrichten werden aus dem Chat gelöscht";
}
async function verlaufEinstAendern(aenderung, loeschtVielleicht, beiAbbruch) {
  const vorher = JSON.stringify(verlauf);
  aenderung();
  const probe = JSON.parse(JSON.stringify(verlauf));
  const alt = verlauf; verlauf = probe;
  const weg = verlaufBereinigen() ? alt.eintraege.length - probe.eintraege.length : 0;
  verlauf = alt;
  if (loeschtVielleicht && weg > 0 && !await bestaetigen("Codes löschen?", "Dabei werden gespeicherte Codes aus den Chats gelöscht.", "Weiter")) {
    verlauf = JSON.parse(vorher); if (beiAbbruch) beiAbbruch(); verlaufEinstZeigen(); return;
  }
  verlaufBereinigen();
  await verlaufSpeichern();
  verlaufEinstZeigen();
  verlaufReiterZeigen();
  $("#o-verl").textContent = "";
}
$("#verl-klartext").onchange = () => verlaufEinstAendern(() => {
  verlauf.einst.klartext = $("#verl-klartext").checked;
  if (!verlauf.einst.klartext) for (const x of verlauf.eintraege) delete x.x;
});
$("#verl-empfangen").onchange = () => verlaufEinstAendern(() => { verlauf.einst.empfangen = $("#verl-empfangen").checked; }, !$("#verl-empfangen").checked);
async function kontakteSpeichern() {
  tresor.kontakte = await einpackenJson(kZugang, kontakte);
  tresor.kontakteWeg = await einpackenJson(kZugang, kontakteWeg.slice(-300));
  await tresorSchreiben(tresor);
}

function namePruefen(name) {
  name = name.trim().replace(/\s+/g, " ");
  if (!name) throw "Bitte einen Namen eingeben.";
  if (text2b(name).length > NAME_MAX) throw "Name zu lang (max. " + NAME_MAX + " Zeichen, Emojis zählen mehrfach).";
  return name;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function musterStaerke(n, min) { return n >= (min || MUSTER_MIN) ? "stark ✓" : "zu kurz"; }

function istIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function istHomeApp() {
  return window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
}
function mitZeitlimit(versprechen, ms) {
  return Promise.race([versprechen, new Promise((_, nein) => setTimeout(() => nein(new Error("keine Antwort")), ms))]);
}

const TEST_NEUSTART = "b67";
async function testAllesLoeschen() {
  if (!TESTMODUS) return;
  const d = await db();
  await new Promise((ok, fehler) => {
    const t = d.transaction("kv", "readwrite");
    t.objectStore("kv").clear();
    t.oncomplete = () => ok();
    t.onerror = () => fehler(t.error);
  });
  tresor = null; geraetKey = null; geraetStatus = "–";
}

async function start() {
  if ("serviceWorker" in navigator) {
    const hatteVersion = !!navigator.serviceWorker.controller;
    if (navigator.onLine !== false && onlineUpdateErlaubt()) navigator.serviceWorker.register("sw.js").then((reg) => reg.update()).catch(() => {   });
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hatteVersion) codecUpdatePruefen(); });
    setTimeout(codecUpdatePruefen, 1500);
  }
  if (!window.isSecureContext || !crypto.subtle) {
    $("#s-laden p").textContent = "Keine sichere Verbindung – die App bitte über den Einrichtungs-Link öffnen.";
    return;
  }
  try {
    tresor = await mitZeitlimit(tresorLesen(), 10000);
  } catch (x) {
    $("#s-laden p").textContent = "Der Speicher des Geräts ist nicht erreichbar (" + (x.message || x) +
      "). App schließen und neu öffnen. Ist der Gerätespeicher voll?";
    return;
  }
  if (TESTMODUS) {
    try {
      if (localStorage.getItem("qrk-test-neustart") !== TEST_NEUSTART) {
        localStorage.setItem("qrk-test-neustart", TEST_NEUSTART);
        if (tresor) await testAllesLoeschen();
      }
    } catch (x) {   }
  }
  if (tresor && tresor.unfertig) { await einrichtungVerwerfen(false); }
  if (tresor && geraetStatus === "–") {
    try { await tresorSchreiben(tresor); } catch (x) { geraetStatus = "noch nicht aktiv"; }
  }
  if (!tresor) {
    await setupVorbereiten();
    if (istIOS() && !istHomeApp()) zeige("#s-install");
    else zeige("#s-setup");
    return;
  }
  await aufraeumen();
  sperren();
}



let setupMuster = null;
let setupVorrat = null;
async function setupVorbereiten() {
  setupVorrat = null;
  try { setupVorrat = await vorratLesen(); } catch (x) { setupVorrat = null; }
  let vorab = null;
  if (setupVorrat && setupVorrat.tagmodus) { try { vorab = await vorIdentLesen(); } catch (x) { vorab = null; } }
  const schritt1 = !setupVorrat || !setupVorrat.tagmodus || !vorab || !vorab.ga;
  $("#setup-vorrat").classList.toggle("weg", !schritt1);
  $("#setup-rest").classList.toggle("weg", schritt1);
  $("#setup-zu").classList.add("weg");
  $("#o-vorrat-da").textContent = setupVorrat && !schritt1
    ? "Willkommen! Lege jetzt deinen Namen, dein Muster und deinen Kurz-Code fest – erst danach ist die App eingerichtet." : "";
  { const fuer = $("#setup-fuer");
    const t = !schritt1 && vorab && vorab.tarif ? "Tarif: " + vorab.tarif + " Monate" : "";
    if (fuer) { fuer.textContent = t; fuer.classList.toggle("weg", !t); } }
  if (!schritt1) setupStufe(spracheGeradeGewaehlt() ? 1 : 0);
}
function spracheGeradeGewaehlt() {
  let t = 0;
  try { t = Number(sessionStorage.getItem("bv_sprache_setup")) || 0; sessionStorage.removeItem("bv_sprache_setup"); } catch (x) { t = 0; }
  return t > 0 && Date.now() - t < 120000;
}
for (const b of document.querySelectorAll("[data-setup-sprache]")) {
  b.onclick = () => {
    const s = b.dataset.setupSprache;
    if (s !== window.SPRACHE && window.spracheSetzen) {
      try { sessionStorage.setItem("bv_sprache_setup", String(Date.now())); } catch (x) {   }
      window.spracheSetzen(s); return;
    }
    setupStufe(1);
  };
}
let setupStufeJetzt = 0;
function setupStufe(n) {
  setupStufeJetzt = n;
  $("#setup-s0").classList.toggle("weg", n !== 0);
  $("#setup-s1").classList.toggle("weg", n !== 1);
  $("#setup-muster").classList.toggle("weg", n !== 2);
  $("#setup-kurz").classList.toggle("weg", n !== 3);
  { const f = $("#setup-fuer"); if (f && n !== 1) f.classList.add("weg"); else if (f && f.textContent) f.classList.remove("weg"); }
  $("#o-vorrat-da").classList.toggle("weg", n !== 1);
  $("#s-setup").classList.add("besitzer");
  $("#b-name-weiter").classList.toggle("weg", n !== 1);
  $("#b-setup-zu").classList.remove("weg");
  $("#setup-rest").classList.remove("weg");
  $("#setup-zu").classList.add("weg");
  for (const id of ["#f-setup", "#o-setup", "#f-setup-kurz", "#o-setup-muster", "#f-setup-muster"]) $(id).textContent = "";
  window.scrollTo(0, 0);
}
$("#b-name-weiter").onclick = () => {
  try { namePruefen($("#name").value); } catch (x) { $("#f-setup").textContent = x; return; }
  setupStufe(2);
};
$("#name").addEventListener("keydown", (e) => { if (e.key === "Enter" && setupStufeJetzt === 1) { e.preventDefault(); $("#b-name-weiter").click(); } });
$("#b-setup-zu").onclick = async () => { await einrichtungVerwerfen(true); };
$("#b-setup-neu").onclick = async () => { await setupVorbereiten(); zeige("#s-setup"); };
async function einrichtungVerwerfen(anzeigen) {
  if (fakeFestlegen) fakeFestlegen(null);
  kurzCodeEinrichtung = false;
  if (tresor && tresor.unfertig) {
    try { await schreiben("tresor", null); } catch (x) {   }
    tresor = null; kZugang = null; ich = null; kontakte = []; kontakteWeg = []; verlauf = null; schnellTrick = null;
  }
  setupMuster = null; $("#name").value = "";
  if (!anzeigen) return;
  $("#setup-rest").classList.add("weg"); $("#setup-vorrat").classList.add("weg");
  $("#setup-zu").classList.remove("weg");
  zeige("#s-setup"); window.scrollTo(0, 0);
}
$("#b-setup-kurz").onclick = async () => {
  const f = $("#f-setup-kurz"); f.textContent = "";
  if (!tresor || !tresor.unfertig || !kZugang) { await einrichtungVerwerfen(true); return; }
  kurzCodeEinrichtung = true;
  try { await $("#m-schnell-knopf").onclick(); }
  finally { fakeEbene().classList.remove("pflicht"); }
  if (!schnellTrick) { kurzCodeEinrichtung = false; zeige("#s-setup"); setupStufe(3); f.textContent = "Abgebrochen – tippe auf „Kurz-Code festlegen“, um es nochmal zu versuchen."; return; }
  try {
    const t = JSON.parse(JSON.stringify(tresor));
    delete t.unfertig;
    await tresorSchreiben(t);
    tresor = t;
    await schreiben("vorrat", null);
    await schreiben("vorident", null);
    setupVorrat = null; $("#name").value = "";
    await aufraeumen(); await musterErfolg();
  } catch (x) { kurzCodeEinrichtung = false; f.textContent = fehlerText(x); return; }
  kurzCodeEinrichtung = false;
  setupStufeJetzt = 0;
  oeffneHaupt();
};

async function vorIdentLesen() {
  const roh = await lesen("vorident");
  if (!roh) return null;
  if (!roh.geraet) { await schreiben("vorident", null); return null; }
  const k = await vorhandenerGeraetSchluessel();
  return k ? auspackenJson(k, roh.geraet) : null;
}
function handyTyp() {
  const u = navigator.userAgent || "";
  let m = u.match(/iPhone OS (\d+)[._](\d+)/);
  const os = m ? "iPhone · iOS " + m[1] + "." + m[2] : (m = u.match(/iPad.*?OS (\d+)[._](\d+)/)) ? "iPad · iOS " + m[1] + "." + m[2]
    : (m = u.match(/Android (\d+(?:\.\d+)?);\s*([^;)]*)/)) ? "Android " + m[1] + (m[2] && m[2].trim() !== "K" ? " · " + m[2].replace(/ Build\/.*/, "").trim() : "")
    : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "unbekannt";
  const br = /SamsungBrowser/.test(u) ? "Samsung Internet" : /HuaweiBrowser/.test(u) ? "Huawei-Browser" : /EdgA?\//.test(u) ? "Edge" : /Firefox|FxiOS/.test(u) ? "Firefox"
    : /CriOS|Chrome/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "";
  return os + (br ? " · " + br : "") + " · Bildschirm " + Math.round(screen.width) + "×" + Math.round(screen.height);
}
async function geraetSchluesselNeu() {
  const enc = await crypto.subtle.exportKey("jwk", (await crypto.subtle.generateKey(ECDH, true, ["deriveBits"])).privateKey);
  const sig = await crypto.subtle.exportKey("jwk", (await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"])).privateKey);
  return { enc: b64u(rohAusJwk(enc.x, enc.y)), sig: b64u(rohAusJwk(sig.x, sig.y)), encD: enc.d, sigD: sig.d };
}
function werkstattName() {
  const d = new Date(), zwei = (n) => (n < 10 ? "0" : "") + n;
  return "Neues Gerät " + zwei(d.getDate()) + "." + zwei(d.getMonth() + 1) + ". " + zwei(d.getHours()) + ":" + zwei(d.getMinutes());
}
async function vorIdentAblegen(s, j) {
  const inhalt = { enc: s.enc, sig: s.sig, encD: s.encD, sigD: s.sigD, gid: j.gid };
  if (!(typeof j.ga === "string" && /^[A-Za-z0-9_-]{80,90}$/.test(j.ga) && await geraetAusweisOk({ enc: s.enc, sig: s.sig }, j.ga)))
    throw "Der Antwort-Code trägt keinen gültigen Geräte-Ausweis der Werkstatt – nichts übernommen. Am Laptop „Nächstes iPhone“ und nochmal „Schlüssel holen“.";
  inhalt.ga = j.ga;
  if (/^([0-9a-f]{32}|\d{4}( \d{4}){4})$/.test(String(j.res || ""))) inhalt.res = j.res;
  if (/^[A-Za-z0-9_-]{43}$/.test(String(j.qw || ""))) inhalt.qw = j.qw;
  { const kunde = String(j.kunde || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (kunde) inhalt.kunde = kunde;
    if ([3, 6, 12].includes(+j.tarif)) inhalt.tarif = +j.tarif; }
  const k = await geraetSchluesselSichern();
  if (!k) throw "Dieses Handy kann den Geräte-Schlüssel nicht speichern – Anmeldung abgebrochen. App schließen, neu öffnen und nochmal versuchen.";
  await schreiben("vorident", { geraet: await einpackenJson(k, inhalt) });
  return inhalt;
}
async function identitaetAusVorab(name, kA, v) {
  return {
    oeff: await einpackenJson(kA, { name, enc: v.enc, sig: v.sig, ga: v.ga }),
    sigPriv: await einpacken(kA, text2b(v.sigD)),
    encPriv: await einpacken(kA, text2b(v.encD))
  };
}
$("#b-setup-muster").onclick = async () => {
  const name = $("#name").value;
  const p = await musterNeuFestlegen();
  zeige("#s-setup");
  $("#name").value = name;
  if (p) { setupMuster = p; $("#o-setup-muster").textContent = "Muster festgelegt ✓ (" + p.length + " Kästchen – " + musterStaerke(p.length) + ")"; $("#f-setup-muster").textContent = ""; }
  if (p && setupStufeJetzt === 2) {
    let n; try { n = namePruefen(name); } catch (x) { setupStufe(1); $("#f-setup").textContent = x; return; }
    await einrichtenMitMuster(n);
  }
};
async function einrichtenMitMuster(name) {
  const f = $("#f-setup"), o = $("#o-setup"), knopf = $("#b-setup-muster");
  if (!setupMuster) { f.textContent = "Bitte zuerst dein Muster festlegen (zweimal gleich zeichnen)."; return; }
  knopf.disabled = true;
  try {
    let paket = setupVorrat;
    if (!paket || !paket.tagmodus) throw "Erst in der Werkstatt „Schlüssel holen“ – ohne Schlüssel-Film der Werkstatt geht das Einrichten nicht.";
    if (!paket.saat) throw "Die Schlüssel auf diesem Handy sind aus der alten Version – bitte nochmal an den Laptop.";
    const vorab = await vorIdentLesen();
    if (!vorab || !vorab.gid || !vorab.ga) throw "Dieses Gerät ist noch nicht in der Werkstatt angemeldet – dort nochmal „Schlüssel holen“ (Film, Anmelde-Code, Antwort).";
    o.textContent = "Erzeuge deinen persönlichen Schlüssel …";
    const K = zufall(32);
    const kT = await tresorKey(K);
    const kette = await ketteEinpacken(kT, paket);
    if (vorab && kette && kette.tag) kette.gid = vorab.gid;
    if (vorab && vorab.res && kette && kette.tag) kette.res = vorab.res;
    if (vorab && /^[A-Za-z0-9_-]{43}$/.test(String(vorab.qw || "")) && kette && kette.tag) kette.qw = [await einpackenJson(kT, { w: vorab.qw })];
    const neu = {
      version: 4,
      startStunde: paket.start_stunde, ende: paket.ende, gesehenBis: 0,
      muster: await musterEinschliessen(K, setupMuster),
      kette,
      ich: await identitaetAusVorab(name, kT, vorab),
      kontakte: await einpackenJson(kT, [])
    };
    neu.unfertig = true;
    K.fill(0);
    paket = null;
    await tresorSchreiben(neu);
    tresor = neu;
    kZugang = kT;
    await ichLaden();
    setupMuster = null;
    o.textContent = "";
    zeige("#s-setup"); setupStufe(3);
  } catch (x) {
    f.textContent = fehlerText(x);
    o.textContent = "";
  } finally {
    knopf.disabled = false;
  }
}

async function offlineBereit() {
  if (!("serviceWorker" in navigator) || !window.caches) return false;
  try {
    await Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(n, 8000))]);
    const namen = await caches.keys();
    for (const n of namen) {
      const c = await caches.open(n);
      if (await c.match("app.js") && await c.match("lib/jsQR.js")) return true;
    }
  } catch (x) {   }
  return false;
}

function fensterAlleZu() {
  druckMenueZu(); frageZu(false);
  for (const b of [window.chatBlatt, window.oeffBlatt, window.uebergabe, window.nachrichtDetails]) { try { if (b) b.zu(); } catch (x) {   } }
  document.querySelectorAll(".ok-blatt textarea, .ok-blatt input:not([type=checkbox]):not([type=radio])").forEach((e) => { e.value = ""; });
  const kf = document.getElementById("kf-schleier"); if (kf) { kf.classList.add("weg"); const kb = document.getElementById("kf-box"); if (kb) kb.textContent = ""; }
}
function sperren() {
  kurierKey = null;
  try { kurierKeyFrueher.clear(); } catch (x) {   }
  try { for (const l of Object.keys(qrLetzte)) delete qrLetzte[l]; qrLetzteTyp = {}; qrLetzteRoh = {}; } catch (x) {   }
  try { geraetNrCache.clear(); } catch (x) {   }
  try { codecAblageLeeren(); } catch (x) {   }
  meinCodeZu();
  fensterAlleZu();
  kameraStop();
  protokoll("gesperrt");
  kZugang = null; ich = null; kontakte = []; kontakteWeg = []; verlauf = null; schnellTrick = null;
  { const ct = document.getElementById("chat-text"); if (ct) ct.value = ""; entwurfFuer = null; }
  vollEntsperrtSeit = 0;
  document.body.classList.remove("chat-modus");
  oeffFensterZu();
  fakeWeg(false);
  document.body.classList.remove("tippt");
  { const nv = document.getElementById("neu-version"); if (nv) nv.remove(); }
  if (updateGewaehlt) { updateGewaehlt = false; location.reload(); return; }
  kameraStop();
  leeren();
  $("#kontaktliste").textContent = "";
  $("#f-sperre").textContent = "";
  if (ketteVorbei()) { zeige("#s-ende"); return; }
  buehneAus();
  netzModus = { sichtbar: false, fertig: entsperrenMitMuster };
  musterZustand().then((z) => {
    if (z.aus) { ausgesperrtLoeschen().catch(() => zeige("#s-sperre")); return; }
    zeige("#s-sperre");
  });
}

touchWaechter(document, "touchmove", (e) => { if (!$("#s-sperre").classList.contains("weg")) e.preventDefault(); });

let netzModus = null;
let netzGesperrt = false;

let buehneAbbruch = null, buehneStopp = null, buehneAbgebrochen = false;
function buehneAn() {
  $("#f-sperre").textContent = "";
  $("#buehne-leiste").classList.remove("weg"); $("#s-sperre").classList.add("buehne");
  buehneAbgebrochen = false;
  netzGesperrt = true;
  document.documentElement.classList.add("buehne-an");
  window.scrollTo(0, 0);
  zeige("#s-sperre");
}
function buehneAus() {
  netzModus = null; buehneAbbruch = null; netzGesperrt = false; buehneStopp = null;
  $("#buehne-leiste").classList.add("weg"); $("#f-sperre").textContent = ""; $("#s-sperre").classList.remove("buehne");
  ansageWeg(); fingerWeg();
  document.documentElement.classList.remove("buehne-an");
}
function buehneWarte(ms) {
  if (buehneAbgebrochen) return Promise.resolve(false);
  return new Promise((ok) => {
    const t = setTimeout(() => { buehneStopp = null; ok(true); }, ms);
    buehneStopp = () => { clearTimeout(t); buehneStopp = null; ok(false); };
  });
}
function ansageZeigen(text, fehler) {
  let a = document.getElementById("ansage");
  if (!a) { a = document.createElement("div"); a.id = "ansage"; document.body.appendChild(a); }
  a.textContent = text;
  a.classList.toggle("fehler-ton", !!fehler);
  void a.offsetWidth; a.classList.add("an");
}
function ansageWeg() { const a = document.getElementById("ansage"); if (a) a.classList.remove("an"); }
async function ansage(text, ms, fehler) {
  netzGesperrt = true;
  ansageZeigen(text, fehler);
  const weiter = await buehneWarte(ms);
  ansageWeg();
  return weiter && buehneWarte(380);
}
function fingerWeg() { const f = document.getElementById("demo-finger"); if (f) f.classList.remove("an"); }
function netzZeichnen(verdeckt) {
  if (buehneAbgebrochen) return Promise.resolve(null);
  return new Promise((ok) => {
    netzModus = { sichtbar: !verdeckt, fertig: (p) => { netzGesperrt = true; ok(p); } };
    buehneAbbruch = () => ok(null);
    netzGesperrt = false;
  });
}
$("#b-buehne-abbruch").onclick = () => {
  buehneAbgebrochen = true;
  if (buehneStopp) buehneStopp();
  if (buehneAbbruch) buehneAbbruch();
};
async function musterNeuFestlegen(art, pruefen) {
  buehneAn();
  const mitBrett = (p) => { if (p) p.brett = BRETT_GOLD; return p; };
  const min = art === "notfall" ? MUSTER_MIN_NOTFALL : MUSTER_MIN;
  try {
    if (window.goldVorfuehren && !(await window.goldVorfuehren())) return null;
    if (!(await ansage(art === "notfall"
      ? "Wische dein Notfall-Muster über die goldene Wand – mindestens " + min + " Kästchen und anders als dein normales Muster."
      : "Wische dein neues Muster über die goldene Wand – mindestens " + MUSTER_MIN +
      " Kästchen, gern über den ganzen Bildschirm. Die schwarzen Stellen helfen dir, es wiederzufinden.", 4600))) return null;
    for (;;) {
      const p1 = await netzZeichnen();
      if (!p1) return null;
      if (p1.length < min) {
        if (!(await ansage("Mindestens " + min + " Kästchen verbinden – du hattest " + p1.length + ". Nochmal!", 2600, true))) return null;
        continue;
      }
      if (pruefen) {
        ansageZeigen("Prüfe …");
        const fehler = await pruefen(mitBrett(p1.slice()));
        if (fehler) { if (!(await ansage(fehler, 3400, true))) return null; continue; }
      }
      if (!(await ansage(p1.length + " Kästchen – " + musterStaerke(p1.length, min) + "\nZur Kontrolle dasselbe Muster nochmal wischen.", 3800))) return null;
      const p2 = await netzZeichnen();
      if (!p2) return null;
      if (p1.join("|") === p2.join("|")) { await ansage(art === "notfall" ? "Notfall-Muster festgelegt ✓" : "Muster festgelegt ✓", 1300); return mitBrett(p1); }
      if (!(await ansage("Die beiden Muster waren verschieden – bitte nochmal von vorn.", 2800, true))) return null;
    }
  } finally { buehneAus(); }
}

const istPaket = (x) => !!x && typeof x === "object" && typeof x.iv === "string" && typeof x.ct === "string";
async function umpacken(kA, kN, obj) {
  if (!obj) return obj;
  const o = Object.assign({}, obj);
  for (const k of Object.keys(o)) if (istPaket(o[k])) o[k] = await einpacken(kN, await auspacken(kA, o[k]));
  return o;
}
function alleSchluessel() {
  return dbVorgang((d) => new Promise((ok, fehler) => {
    const r = d.transaction("kv").objectStore("kv").getAllKeys();
    r.onsuccess = () => ok(r.result || []);
    r.onerror = () => fehler(r.error);
  }));
}
async function notfallAusfuehren(Kalt, punkte) {
  const alt = tresor, kA = await tresorKey(Kalt), K2 = zufall(32), kN = await tresorKey(K2);
  const t = JSON.parse(JSON.stringify(alt));
  t.ich = await umpacken(kA, kN, alt.ich);
  { const o = await auspackenJson(kA, alt.ich.oeff);
    delete o.kurAdr; delete o.kurPub; delete o.kurFrueher; t.ich.oeff = await einpackenJson(kN, o); }
  t.notfallVerbraucht = true;
  try { localStorage.removeItem("qrk_protokoll"); } catch (x) {   }
  if (alt.kette) t.kette = await umpacken(kA, kN, alt.kette);
  if (istPaket(alt.schnell)) t.schnell = await einpacken(kN, await auspacken(kA, alt.schnell));
  let einst = null;
  try { einst = alt.verlauf ? (await auspackenJson(kA, alt.verlauf)).einst : null; } catch (x) { einst = null; }
  const v = verlaufLeer(); if (einst) v.einst = einst;
  t.verlauf = await einpackenJson(kN, v);
  t.kontakte = await einpackenJson(kN, []);
  delete t.kontakteWeg; delete t.gruppen; delete t.notMuster;
  delete t.apps;
  t.muster = await musterEinschliessen(K2, punkte, alt.notMuster.brett);
  const behalten = {};
  for (const k of await alleSchluessel()) {
    if (["tresor", "geraet", "vorrat", "vorident", "fehler_muster", "fehler_notfall", "update", "update_status"].includes(k)) continue;
    try { const w = await lesen(k); if (w != null) behalten[k] = w; } catch (x) {   }
  }
  dbVerwerfen(); geraetKey = null;
  await new Promise((ok, fehler) => { const r = indexedDB.deleteDatabase("qrkrypto"); r.onsuccess = () => ok(); r.onerror = () => fehler(r.error); });
  if (Object.keys(behalten).length) await schreibenMehrere(behalten);
  await tresorSchreiben(t);
  tresor = t;
  try { localStorage.removeItem("qrk_protokoll"); } catch (x) {   }
  Kalt.fill(0);
  return K2;
}
async function ausgesperrtLoeschen() {
  kZugang = null; ich = null; kontakte = []; kontakteWeg = []; verlauf = null; schnellTrick = null;
  dbVerwerfen(); geraetKey = null;
  await new Promise((ok, fehler) => { const r = indexedDB.deleteDatabase("qrkrypto"); r.onsuccess = () => ok(); r.onerror = () => fehler(r.error); });
  tresor = null;
  try { localStorage.removeItem("qrk_protokoll"); } catch (x) {   }
  location.reload();
}
async function entsperrenMitMuster(p) {
  const f = $("#f-sperre");
  f.textContent = "";
  if (p.length < MUSTER_ENTSPERREN_MIN || netzGesperrt) return;
  netzGesperrt = true;
  let K;
  try {
    const z = await musterZustand();
    if (z.aus) { await ausgesperrtLoeschen(); return; }
    if (z.aus || z.bis > Date.now()) {
      const nf = (await lesen("fehler_notfall")) || { n: 0, bis: 0, aus: false };
      if (nf.bis !== z.bis || nf.aus !== !!z.aus) { nf.n = 0; nf.bis = z.bis; nf.aus = !!z.aus; }
      if (nf.n >= NOTFALL_IN_SPERRE) return;
      nf.n += 1; await schreiben("fehler_notfall", nf);
      const Kn = await notMusterOeffnen(p);
      if (!Kn) return;
      K = await notfallAusfuehren(Kn, p);
    } else {
    await aufraeumen();
    if (ketteVorbei()) { zeige("#s-ende"); return; }
    const n = await musterFehlversuch();
    try {
      K = await musterOeffnen(p);
    } catch (x) {
      const Kn = await notMusterOeffnen(p);
      if (!Kn) {
        if (n.aus) { await ausgesperrtLoeschen(); return; }
        return;
      }
      K = await notfallAusfuehren(Kn, p);
    }
    }
  } catch (x) { try { console.warn(x); } catch (y) {   } return; }
  finally { netzGesperrt = false; }
  f.textContent = "";
  await musterErfolg();
  netzModus = null;
  document.documentElement.classList.remove("fake-kulisse");
  kZugang = await tresorKey(K);
  K.fill(0);
  await ichLaden();
  await entriegeln(() => oeffneHaupt(true));
}


function oeffneHaupt(mitAufbau) {
  vollEntsperrtSeit = Date.now();
  vollPerfSeit = perfJetzt(); vollUhrMax = vollEntsperrtSeit;
  if (schnellPflichtNoetig()) { kurzCodeEinrichtung = true; setTimeout(() => schnellPflicht(true), 600); }
  statusZeigen();
  reiter("verl");
  zeige("#s-haupt");
  if (mitAufbau && !ruhigAn()) {
    const h = $("#s-haupt");
    h.classList.remove("aufbau", "aufgebaut"); void h.offsetWidth; h.classList.add("aufbau");
    setTimeout(() => { h.classList.add("aufgebaut"); h.classList.remove("aufbau"); }, 3450);
  }
}

function ruhigAn() { return document.documentElement.classList.contains("ruhig"); }

const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
function entriegeln(beiOffen) {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  window.scrollTo(0, 0);
  beiOffen();
}

function statusZeigen() {
  const s = $("#status");
  s.textContent = ""; s.classList.remove("update", "pflicht");
  let k = document.getElementById("neu-version");
  if (!neueVersionWartet || !kZugang) { if (k) k.remove(); }
  else {
    if (!k) {
      k = document.createElement("button"); k.type = "button"; k.id = "neu-version";
      k.innerHTML = '<i class="nv-punkt" aria-hidden="true"></i><b></b><span>Installieren</span>';
      k.onclick = (ev) => { ev.stopPropagation(); if (k.classList.contains("laedt")) return; k.classList.add("laedt"); k.querySelector("span").textContent = "Installiert \u2026"; updateInstallieren(); };
      document.body.appendChild(k);
    }
    k.querySelector("b").textContent = updatePflicht ? "Wichtiges Update" : "Update";
    k.classList.toggle("pflicht", updatePflicht);
  }
  if (neueVersionWartet && updatePflicht && kZugang && !pflichtGefragt) {
    pflichtGefragt = true;
    hinweisFenster("Wichtiges Update", "Diese Fassung schließt eine Sicherheitslücke. Das OFFK3Y-Gerät geht erst danach weiter \u2013 deine Chats und Kontakte bleiben erhalten.", "", "Update installieren")
      .then(() => updateInstallieren());
  }
}
$("#status").onclick = () => { if (neueVersionWartet && kZugang) updateInstallieren(); };
async function updateInstallieren() {
  if (updateGewaehlt) return;
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (sw) await new Promise((ok) => {
    const h = (e) => { if (e.data && e.data.art === "umgeschaltet") { navigator.serviceWorker.removeEventListener("message", h); ok(); } };
    navigator.serviceWorker.addEventListener("message", h);
    sw.postMessage({ art: "umschalten" });
    setTimeout(ok, 4000);
  });
  updateGewaehlt = true; protokoll("Update gewaehlt");
  if (kZugang) sperren(); else location.reload();
}
async function codecUpdatePruefen() {
  try {
    const nr = (n) => Number((/^offkey-codec-v(\d+)$/.exec(n) || [])[1] || 0);
    const m = await (await caches.open("offkey-codec-aktiv")).match("/__aktiv");
    const laeuft = m ? nr(await m.text()) : (parseInt(String(APP_VERSION).replace(/\D+/g, ""), 10) || 0);
    let neu = 0, pflicht = 0;
    for (const n of await caches.keys()) {
      if (nr(n) <= neu) continue;
      const r = await (await caches.open(n)).match("__info.json"); if (!r) continue;
      neu = nr(n); pflicht = Number((await r.json()).pflicht) || 0;
    }
    if (!laeuft || neu <= laeuft) return;
    neueVersionWartet = true; updatePflicht = pflicht > laeuft;
    protokoll("Update bereit: Build " + neu + (updatePflicht ? " (Pflicht)" : ""));
    if (kZugang) statusZeigen();
  } catch (x) {   }
}

function menueFuellen() {
  $("#o-verl").textContent = ""; verlaufEinstZeigen();
  $("#m-technik").classList.add("weg");
  { const n = verlauf ? new Set([].concat(...verlauf.eintraege.map((x) => x.k))).size : 0;
    if (!$("#m-chats-muell").firstChild) $("#m-chats-muell").appendChild(muellSymbol());
    $("#m-chat-zahl").textContent = String(n); $("#m-chats-muell").classList.toggle("weg", !n); }
  $("#f-name").textContent = ""; $("#o-name").textContent = "";
  $("#o-kurier").textContent = ""; $("#f-kurier").textContent = "";
  kurierStandZeigen();
  $("#m-ruhig").checked = ruhigAn();
  $("#m-name").textContent = ich ? ich.name : "–";
  { const lz = typeof window.tagLaufzeit === "function" ? window.tagLaufzeit() : null;
    $("#m-laufzeit").classList.toggle("weg", !lz);
    if (lz) { const b = $("#m-laufzeit-bis");
              b.textContent = lz.rest < 0 ? "gesperrt seit " + lz.bis : lz.bis;
              if (lz.rest >= 0) { const s = document.createElement("small"); s.textContent = "noch " + lz.rest + (lz.rest === 1 ? " Tag" : " Tage");
                                  b.appendChild(document.createElement("br")); b.appendChild(s); }
              $("#m-laufzeit").classList.toggle("knapp", lz.rest <= 14 && lz.rest > 7);
              $("#m-laufzeit").classList.toggle("rot", lz.rest <= 7); } }
  $("#m-kontakte").textContent = String(kontakte.length);
  { const w = $("#m-kontakte").nextSibling; if (w && w.nodeType === 3) w.nodeValue = kontakte.length === 1 ? " Kontakt" : " Kontakte"; }
  if (typeof window.tagBlockZeigen === "function") window.tagBlockZeigen();
  { const tagBetrieb = !!(tresor && tresor.kette && tresor.kette.tag);
    const lz = tagBetrieb && typeof window.tagLaufzeit === "function" ? window.tagLaufzeit() : null;
    const ende = !tagBetrieb ? endeText() : lz ? (lz.rest < 0 ? "abgelaufen (" + lz.bis + ")" : lz.bis) : "nach dem nächsten Tagescode";
    $("#m-rest").textContent = ende; }
  $("#m-version").textContent = SERVER.version || CODEC_FASSUNG;
  protokollZeigen();
  $("#m-nummer").textContent = "…";
  sicherheitsnummer(vonB64u(ich.enc), vonB64u(ich.sig)).then((n) => { $("#m-nummer").textContent = n; });
  $("#m-offline").textContent = "…";
  offlineBereit().then((ok) => { $("#m-offline").textContent = ok ? "ja ✓" : "nein – App einmal im WLAN öffnen"; });
  $("#m-geraet").textContent = geraetStatus;
  schnellMenueText();
  $("#m-test-neu").classList.toggle("weg", !TESTMODUS);
}
let technikTipps = 0, technikZeit = 0;
$("#m-info").onclick = () => {
  const jetzt = Date.now();
  technikTipps = jetzt - technikZeit < 700 ? technikTipps + 1 : 1;
  technikZeit = jetzt;
  if (technikTipps >= 7) { technikTipps = 0; $("#m-technik").classList.toggle("weg");
    if (!$("#m-technik").classList.contains("weg")) technikFuellen().catch((x) => protokoll("Technik: " + ((x && x.message) || x))); }
};
$("#m-chats-muell").onclick = () => alleChatsLoeschen();
$("#m-test-neu").onclick = async () => {
  if (!TESTMODUS) return;
  if (!await bestaetigen("TEST-App zurücksetzen?", "Name, Kontakte und Muster auf diesem Handy werden gelöscht.", "Zurücksetzen")) return;
  await testAllesLoeschen();
  location.reload();
};
function technikSetzen(id, teile) {
  const b = document.getElementById(id); if (!b) return;
  b.textContent = "";
  teile.filter((t) => t !== null && t !== undefined && t !== "").forEach((t, i) => {
    if (i) b.appendChild(document.createTextNode(" · "));
    const s = document.createElement("span"); s.textContent = String(t); b.appendChild(s);
  });
  if (!b.firstChild) b.textContent = "–";
}
function technikDatum(ms) { const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear(); }
function technikUhrText(ms) { const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return technikDatum(ms) + " " + z(d.getHours()) + ":" + z(d.getMinutes()); }
async function technikFuellen() {
  const T = technikSetzen, kt = tresor && tresor.kette && tresor.kette.tag ? tresor.kette : null;
  T("t-version", [CODEC_FASSUNG, "Build " + BUILD_NR]);
  const nr = (n) => Number((/^offkey-codec-v(\d+)$/.exec(n) || [])[1] || 0);
  let eingebaut = 0, namen = [];
  try {
    namen = (await caches.keys()).filter((n) => nr(n));
    const m = (await caches.has("offkey-codec-aktiv")) ? await (await caches.open("offkey-codec-aktiv")).match("/__aktiv") : null;
    eingebaut = m ? nr(await m.text()) : Math.max(0, ...namen.map(nr));
  } catch (x) {   }
  T("t-eingebaut", [eingebaut ? "Build " + eingebaut : "unbekannt"]);
  let u = null, st = null;
  try { u = await lesen("update"); st = await lesen("update_status"); } catch (x) { u = null; }
  if (!u || !u.v) T("t-update", ["keins"]);
  else if (u.v <= eingebaut) T("t-update", ["älter als das eingebaute Programm", "Build " + u.v]);
  else T("t-update", [u.v === BUILD_NR ? "läuft" : "gespeichert, läuft nicht", "Build " + u.v, u.zeit ? technikDatum(u.zeit) : "",
                      st && st.v === u.v && !st.ok ? "Fehlstarts: " + (st.versuche || 0) : ""]);
  let sw = "nicht vorhanden";
  try {
    if ("serviceWorker" in navigator) {
      const r = await Promise.race([navigator.serviceWorker.getRegistration(), new Promise((ok) => setTimeout(() => ok(undefined), 3000))]);
      sw = navigator.serviceWorker.controller ? "aktiv" : r ? "registriert, steuert noch nicht" : "nicht registriert";
    }
  } catch (x) { sw = "nicht abfragbar"; }
  T("t-sw", [sw].concat(namen));
  const sp = [];
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate(), mb = (b) => (Math.round((b || 0) / 104857.6) / 10).toFixed(1);
      sp.push(mb(e.usage) + " MB von " + mb(e.quota) + " MB");
    }
    if (navigator.storage && navigator.storage.persisted) sp.push((await navigator.storage.persisted()) ? "dauerhaft: ja" : "dauerhaft: nein");
  } catch (x) {   }
  T("t-speicher", sp.length ? sp : ["nicht abfragbar"]);
  T("t-geraet", handyTyp().split(" · "));
  T("t-fenster", [window.innerWidth + "×" + window.innerHeight, "@" + (window.devicePixelRatio || 1) + "x"]);
  T("t-sprache", [navigator.language || "?", "App " + (window.SPRACHE || "de")]);
  let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (x) { zone = ""; }
  const off = -new Date().getTimezoneOffset(), offA = Math.abs(off);
  T("t-zone", [zone, "UTC" + (off >= 0 ? "+" : "-") + Math.floor(offA / 60) + (offA % 60 ? ":" + String(offA % 60).padStart(2, "0") : "")]);
  const uhr = [technikUhrText(Date.now())];
  if (tresor && tresor.startStunde !== undefined) { const hinter = (tresor.gesehenBis || 0) - aktuelleStunde(); uhr.push(hinter > 0 ? hinter + " Std. hinter der höchsten gesehenen Zeit – Uhr zurückgestellt?" : "in Ordnung"); }
  T("t-uhr", uhr);
  if (!kt) {
    T("t-gid", ["kein Tagescode-Betrieb"]);
    for (const id of ["t-verbunden", "t-tagescode", "t-laufzeit", "t-tagq", "t-slots"]) T(id, []);
  } else {
    T("t-gid", [kt.gid ? String(kt.gid).slice(0, 8) : "noch keine"]);
    T("t-verbunden", [kt.verbunden ? "ja" : "nein"]);
    const tage = Object.keys(kt.slots || {}).map(Number).filter((x) => x > 0), letzter = tage.length ? Math.max(...tage) : 0;
    T("t-tagescode", [letzter ? new Date(letzter * 86400000 + (kt.versatz || 0)).toISOString().slice(0, 10).split("-").reverse().join(".") : "–"]);
    const lz = typeof window.tagLaufzeit === "function" ? window.tagLaufzeit() : null;
    T("t-laufzeit", [lz ? lz.bis : "–"]);
    T("t-tagq", [kt.tagQ === true ? "letzter Tagescode quantensicher" : kt.tagQ === false ? "letzter Tagescode ohne Quantenschutz" : "",
                 Array.isArray(kt.qw) && kt.qw.length ? "Quanten-Geheimnis vorhanden" : "kein Quanten-Geheimnis"]);
    T("t-slots", [String(tage.length)]);
  }
  const q = window.codecPQ && window.codecPQ.geschuetzt ? kontakte.filter((k) => window.codecPQ.geschuetzt(k)).length : 0;
  T("t-kontakte", [String(kontakte.length), "quantensicher: " + q]);
  const ein = verlauf && Array.isArray(verlauf.eintraege) ? verlauf.eintraege : [];
  T("t-verlauf", ["Chats: " + new Set([].concat(...ein.map((x) => x.k))).size, "Einträge: " + ein.length]);
  const spr = window.sprache, ton = spr && spr.zuletztTon ? spr.zuletztTon() : 0, mf = spr && spr.mikroFehler ? spr.mikroFehler() : "";
  T("t-mikro", [ton ? "Ton vor " + Math.max(0, Math.round((Date.now() - ton) / 60000)) + " Min." : "noch nicht benutzt", mf ? "Fehler: " + mf : ""]);
  T("t-kurz", [tresor && tresor.schnell ? "eingeschaltet" : "ausgeschaltet"]);
  T("t-notfall", [tresor && tresor.notMuster ? "eingeschaltet" : "ausgeschaltet", tresor && tresor.notfallVerbraucht ? "verbraucht" : ""]);
  let fm = null, fn = null;
  try { fm = await musterZustand(); fn = await lesen("fehler_notfall"); } catch (x) {   }
  T("t-fehl", ["Muster: " + ((fm && fm.n) || 0), fm && fm.runde ? "zweite Runde" : "", "Notfall: " + ((fn && fn.n) || 0)]);
  protokollZeigen();
}
$("#m-technik-qr").onclick = () => {
  const zeilen = ["OFFK3Y-Technik " + technikUhrText(Date.now())];
  for (const z of document.querySelectorAll("#m-auf-app p.zeile")) {
    const a = z.children[0], b = z.children[1];
    if (a && b) zeilen.push(a.textContent.trim() + ": " + b.textContent.replace(/\s+/g, " ").trim());
  }
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem("qrk_protokoll") || "[]"); } catch (x) { liste = []; }
  zeilen.push("Protokoll (" + liste.length + "):");
  for (const l of liste.slice(-40)) zeilen.push(String(l).slice(0, 160));
  menueSchliessenFallsOffen();
  qrVollDaten = null; plusSchreiben = false;
  codeZeigen(zeilen.join("\n"), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
  $("#qr-voll .mein-kopf h2").textContent = "Technik";
  $("#qr-voll-an").textContent = "Technik · " + CODEC_FASSUNG;
  $("#qr-voll-info").textContent = "Mit dem OFFK3Y-Kurier abfotografieren – enthält keine Schlüssel, Inhalte oder Namen.";
  qrVollAuf();
};

async function aktuellesMusterPruefen() {
  const f = $("#f-name");
  const z = await musterZustand();
  if (z.bis > Date.now()) { f.textContent = musterFehlerText(z); return null; }
  buehneAn();
  const bereit = await ansage("Wische zuerst dein AKTUELLES Muster.", 2400);
  const alt = bereit ? await netzZeichnen(true) : null;
  if (!alt) { buehneAus(); zeige("#s-menue"); return null; }
  let K;
  netzGesperrt = true;
  ansageZeigen("Prüfe …");
  const n = await musterFehlversuch();
  try {
    K = await musterOeffnen(alt);
  } catch (x) {
    buehneAus();
    if (n.aus) { sperren(); return null; }
    zeige("#s-menue");
    f.textContent = musterFehlerText(n);
    return null;
  } finally { netzGesperrt = false; }
  await musterErfolg();
  buehneAus();
  return K;
}
$("#m-muster-knopf").onclick = async () => {
  const f = $("#f-name");
  f.textContent = ""; $("#o-name").textContent = "";
  const K = await aktuellesMusterPruefen();
  if (!K) return;
  const neu = await musterNeuFestlegen(null, async (p) => {
    const k = await notMusterOeffnen(p); if (!k) return "";
    k.fill(0); return "Das ist dein Notfall-Muster – dein Muster muss anders sein. Bitte ein anderes wischen.";
  });
  zeige("#s-menue");
  if (!neu) { K.fill(0); return; }
  try {
    const t = JSON.parse(JSON.stringify(tresor));
    t.muster = await musterEinschliessen(K, neu, BRETT_GOLD);
    await tresorSchreiben(t);
    tresor = t;
    $("#o-name").textContent = "Muster geändert ✓";
  } catch (x) {
    f.textContent = fehlerText(x);
  } finally { K.fill(0); }
};
function menueOeffnen() { kameraStop(); leeren(); menueFuellen(); zeige("#s-menue"); window.scrollTo(0, 0); }
$("#b-menue-zu").onclick = () => { zeige("#s-haupt"); window.scrollTo(0, 0); };
$("#m-code").onclick = () => meinCodeVoll();
$("#m-name").setAttribute("role", "button"); $("#m-name").setAttribute("aria-label", "Name ändern");
$("#m-name").onclick = async () => {
  const f = $("#f-name"), o = $("#o-name");
  f.textContent = ""; o.textContent = "";
  if (!ich) return;
  const roh = await nameFragen("Name ändern", ich.name);
  if (!roh) return;
  let name;
  try { name = namePruefen(roh); } catch (x) { f.textContent = x; return; }
  if (name === ich.name) return;
  try {
    const neu = Object.assign({}, ich, { name: name });
    const t = JSON.parse(JSON.stringify(tresor));
    t.ich.oeff = await einpackenJson(kZugang, neu);
    await tresorSchreiben(t);
    tresor = t; ich = neu;
    $("#m-name").textContent = name;
    o.textContent = "Name geändert ✓ – gilt für neue Kontakte. Wer dich schon gespeichert hat, behält den Namen, den er dir gegeben hat.";
  } catch (x) { f.textContent = fehlerText(x); }
};

function kurierStandZeigen() {
  const s = $("#m-kurier-stand"), weg = $("#m-kurier-weg");
  if (ich && ich.kurAdr) {
    s.textContent = "Verbunden ✓";
    weg.classList.remove("weg");
  } else {
    s.textContent = "Nicht verbunden";
    weg.classList.add("weg");
  }
}
$("#m-kurier-scan").onclick = () => {
  $("#o-kurier").textContent = ""; $("#f-kurier").textContent = "";
  zeige("#s-haupt");
  window.scrollTo(0, 0);
  kameraVorher();
  kameraStart("kurier");
};
async function kurierMerken(adr, pub) {
  kurierKey = null;
  const neu = { name: ich.name, enc: ich.enc, sig: ich.sig };
  if (ich.ga) neu.ga = ich.ga;
  if (adr) { neu.kurAdr = adr; neu.kurPub = pub; }
  const frueher = (ich.kurFrueher || []).filter((x) => x && x.pub && x.pub !== pub);
  if (ich.kurPub && ich.kurPub !== pub) frueher.unshift({ adr: ich.kurAdr || "", pub: ich.kurPub });
  if (frueher.length) neu.kurFrueher = frueher.slice(0, 2);
  const t = JSON.parse(JSON.stringify(tresor));
  t.ich.oeff = await einpackenJson(kZugang, neu);
  if (adr) delete t.notfallVerbraucht;
  await tresorSchreiben(t);
  tresor = t; ich = neu;
}
function kontaktCodeVon(k) {
  try {
    const name = text2b(String(k.name || "").slice(0, NAME_MAX)), teile = [new Uint8Array([2, name.length]), name, vonB64u(k.enc), vonB64u(k.sig)];
    if (/^[0-9a-f]{32}$/.test(k.kurAdr || "") && /^04[0-9a-f]{128}$/.test(k.kurPub || "")) teile.push(hex2b(k.kurAdr), hex2b(k.kurPub));
    return KONTAKT_PRAEFIX2 + b64u(verbinden(...teile));
  } catch (x) { return ""; }
}
async function kurierCodeGefunden(text) {
  const f = $("#f-kurier"), o = $("#o-kurier");
  if (!text.startsWith(KURIER_PRAEFIX)) { kameraWarnung("Das ist kein OFFK3Y-Kurier-Code."); return; }
  const teile = text.slice(KURIER_PRAEFIX.length).split(".");
  const adr = (teile[0] || "").toLowerCase();
  const letzt = teile[teile.length - 1] || "";
  const pub = /^04[0-9a-f]{128}$/.test(letzt) ? letzt : "";
  if (!/^[0-9a-f]{32}$/.test(adr) || !pub) { kameraWarnung("Dieser OFFK3Y-Kurier-Code ist beschädigt."); return; }
  kameraStop();
  zeige("#s-menue");
  try {
    await kurierMerken(adr, pub);
    kurierStandZeigen();
    o.textContent = "Verbunden ✓ – zeig deinen Kontakt-Code ab jetzt neu.";
    f.textContent = "";
  } catch (x) { f.textContent = fehlerText(x); }
}
$("#m-kurier-weg").onclick = async () => {
  if (!await bestaetigen("OFFK3Y-Kurier trennen?", "Deine Kontakte erreichen dich dann nur noch übers OFFK3Y-Gerät.", "Trennen")) return;
  try {
    await kurierMerken(null, null);
    kurierStandZeigen();
    $("#o-kurier").textContent = "OFFK3Y-Kurier getrennt ✓";
  } catch (x) { $("#f-kurier").textContent = fehlerText(x); }
};

const VOLL_MS = 15 * 60 * 60 * 1000;
let vollEntsperrtSeit = 0;
const UHR_RUECK_MS = 2 * 60 * 1000;
let vollPerfSeit = 0, vollUhrMax = 0;
function perfJetzt() { try { return performance.now(); } catch (x) { return 0; } }
const vollAbgelaufen = () => {
  if (!kZugang || vollEntsperrtSeit <= 0) return false;
  const jetzt = Date.now(), wand = jetzt - vollEntsperrtSeit, lauf = perfJetzt() - vollPerfSeit;
  if (wand > VOLL_MS || lauf > VOLL_MS) return true;
  if (jetzt < vollUhrMax - UHR_RUECK_MS || wand < lauf - UHR_RUECK_MS) { protokoll("Uhr rückwärts gestellt -> Vollsperre"); return true; }
  if (jetzt > vollUhrMax) vollUhrMax = jetzt;
  return false;
};
const FAKE_WISCH_PX = 28;
let schnellTrick = null;
let fakeTipps = [], fakeStart = null, fakeFestlegen = null;
let kurzCodeEinrichtung = false;
function fakeEbene() {
  let f = document.getElementById("fake");
  if (f) return f;
  f = document.createElement("div");
  f.id = "fake"; f.className = "weg";
  f.innerHTML = '<div id="fake-marken"></div><p id="fake-hinweis"></p>' +
    '<div class="fake-karte"><div class="fake-symbol">!</div><p class="fake-titel">Sitzung abgelaufen</p>' +
    '<p class="fake-text">Aus Sicherheitsgr&uuml;nden wurde die Sitzung beendet. Bitte starte die App neu.</p>' +
    '<button id="fake-neu" type="button">Neu starten</button></div>' +
    '<button id="fake-abbrechen" type="button">Abbrechen</button>';
  document.body.appendChild(f);
  f.addEventListener("pointerdown", fakeDruck);
  f.addEventListener("pointermove", fakeBewegung);
  f.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  f.querySelector("#fake-neu").addEventListener("click", (e) => { e.stopPropagation(); if (!fakeFestlegen && Date.now() >= fakeScharfAb) fakeVollsperre("Neu starten"); });
  f.querySelector("#fake-abbrechen").addEventListener("click", (e) => { e.stopPropagation(); if (fakeFestlegen) fakeFestlegen(null); });
  return f;
}
let kulisseVorher = null;
function fakeKulisseAn() {
  if (!tresor || ketteVorbei() || !$("#s-sperre").classList.contains("weg")) return false;
  const seiten = document.querySelectorAll("main > section");
  let vorher = null;
  for (let i = 0; i < seiten.length; i++) if (!seiten[i].classList.contains("weg")) vorher = "#" + seiten[i].id;
  kulisseVorher = { seite: vorher, y: window.pageYOffset };
  document.documentElement.classList.add("fake-kulisse");
  $("#f-sperre").textContent = "";
  zeige("#s-sperre");
  window.scrollTo(0, 0);
  return true;
}
function fakeKulisseAus() {
  const v = kulisseVorher;
  kulisseVorher = null;
  if (!v || !v.seite) return;
  zeige(v.seite);
  window.scrollTo(0, v.y);
}
function fakeZeigen() {
  const f = fakeEbene();
  if (!fakeAn() && !fakeKulisseAn()) return;
  fakeTipps = []; fakeStart = null;
  fakeScharfAb = Infinity;
  fensterAlleZu();
  f.classList.remove("festlegen");
  f.classList.add("mit-kulisse");
  f.classList.remove("weg");
  document.documentElement.classList.add("fake-aktiv");
}
function fakeWeg(zurueck) {
  const f = document.getElementById("fake");
  if (f) { f.classList.add("weg"); f.classList.remove("festlegen"); f.classList.remove("mit-kulisse"); }
  document.documentElement.classList.remove("fake-aktiv");
  fakeMarken([]);
  fakeTipps = []; fakeStart = null;
  if (zurueck) fakeKulisseAus(); else kulisseVorher = null;
}
function fakeAn() { const f = document.getElementById("fake"); return !!(f && !f.classList.contains("weg")); }
let klickSperreBis = 0;
document.addEventListener("focusin", (e) => {
  if (Date.now() < klickSperreBis && e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) e.target.blur();
}, true);
const FAKE_SCHARF_MS = 700;
let fakeScharfAb = Infinity;
function fakeScharfMachen() { if (fakeScharfAb === Infinity) { fakeScharfAb = Date.now() + FAKE_SCHARF_MS; if (fakeAn()) protokoll("Fake: wird scharf"); } }
window.addEventListener("focus", fakeScharfMachen);
window.addEventListener("pageshow", fakeScharfMachen);
document.addEventListener("click", (e) => {
  if (Date.now() < klickSperreBis) { e.preventDefault(); e.stopPropagation(); }
}, true);
let letzteBeruehrung = 0, tastaturZuBis = 0;
document.addEventListener("pointerdown", () => { letzteBeruehrung = Date.now(); }, true);
document.addEventListener("focusout", (e) => {
  const t = e.target;
  if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
  if (Date.now() - letzteBeruehrung > 400) tastaturZuBis = Date.now() + 700;
}, true);
document.addEventListener("click", (e) => {
  if (Date.now() < tastaturZuBis) { e.preventDefault(); e.stopPropagation(); tastaturZuBis = 0; protokoll("Klick nach Tastatur-Fertig verschluckt"); }
}, true);
function fakeVollsperre(grund) { klickSperreBis = Date.now() + 700; protokoll("Fake: Vollsperre (" + (grund || "?") + ")"); fakeWeg(false); sperren(); }
function kurzBereit() {
  return document.documentElement.classList.contains("fake-kulisse") && !$("#s-sperre").classList.contains("weg") &&
    typeof window.goldZelle === "function";
}
function fakeZelle(e) { return kurzBereit() ? window.goldZelle(e.clientX, e.clientY) : null; }
function fakeMarken(liste) {
  const box = document.getElementById("fake-marken");
  if (!box) return;
  box.textContent = "";
  if (!kurzBereit()) return;
  for (const k of liste) {
    const r = window.goldZellenRechteck(k);
    if (!r) continue;
    const i = document.createElement("i");
    i.style.left = r.x.toFixed(1) + "px"; i.style.top = r.y.toFixed(1) + "px";
    i.style.width = r.w.toFixed(1) + "px"; i.style.height = r.h.toFixed(1) + "px";
    box.appendChild(i);
  }
}
function fakeUnterKarte(e, zelle) {
  const k = document.querySelector("#fake .fake-karte");
  if (!k || !kurzBereit()) return false;
  const r = k.getBoundingClientRect(), drin = (x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  const q = window.goldZellenRechteck(zelle);
  return drin(e.clientX, e.clientY) || (!!q && drin(q.x + q.w / 2, q.y + q.h / 2));
}
function fakeDruck(e) {
  if (e.target.closest && e.target.closest("button")) return;
  const seitScharf = fakeScharfAb === Infinity ? "noch nicht scharf" : ((Date.now() - fakeScharfAb) / 1000).toFixed(1) + " s nach scharf";
  if (!fakeFestlegen && Date.now() < fakeScharfAb) { fakeStart = null; protokoll("Fake: Beruehrung ignoriert (" + seitScharf + ")"); return; }
  klickSperreBis = Date.now() + 700;
  fakeStart = { x: e.clientX, y: e.clientY };
  const zelle = fakeZelle(e);
  if (zelle === null) return;
  if (fakeUnterKarte(e, zelle)) {
    if (fakeFestlegen) { fakeFestlegen("karte"); return; }
    fakeTipps = []; fakeVollsperre("Fenster angetippt"); return;
  }
  if (fakeFestlegen) { fakeFestlegen(zelle); return; }
  fakeTipps.push(zelle);
  protokoll("Fake: Tipp " + fakeTipps.length + " (" + seitScharf + ")");
  if (fakeTipps.length < 2) return;
  const r1 = !!schnellTrick && fakeTipps[0] === schnellTrick[0], r2 = !!schnellTrick && fakeTipps[1] === schnellTrick[1];
  fakeTipps = [];
  if (r1 && r2) {
    protokoll("Fake: Trick richtig"); klickSperreBis = Date.now() + 700;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    fakeWeg(true); statusZeigen();
  }
  else fakeVollsperre("Kurz-Code falsch");
}
function fakeBewegung(e) {
  if (!fakeStart || fakeFestlegen || (e.pointerType === "mouse" && !e.buttons)) return;
  const weg = Math.hypot(e.clientX - fakeStart.x, e.clientY - fakeStart.y);
  if (weg > FAKE_WISCH_PX) { fakeStart = null; fakeVollsperre("Wischen " + Math.round(weg) + " px"); }
}
async function schnellLaden() {
  const t = tresor.schnell ? await auspackenJson(kZugang, tresor.schnell) : null;
  const ok = (z) => typeof z === "string" && /^gold\d:-?\d+,-?\d+$/.test(z);
  schnellTrick = t && ok(t[0]) && ok(t[1]) ? t : null;
}
function schnellFestlegen() {
  const f = fakeEbene(), hinweis = f.querySelector("#fake-hinweis");
  return new Promise((fertig) => {
    let erst = [], zweit = [];
    const text = () => {
      hinweis.textContent = !erst.length ? (kurzCodeEinrichtung ? "Kurz-Code festlegen (zum schnellen Wiederöffnen): tippe dein 1. geheimes Kästchen" : "Tippe dein 1. geheimes Kästchen") : erst.length === 1 ? "Tippe dein 2. geheimes Kästchen" :
        !zweit.length ? "Zur Bestätigung: 1. Kästchen nochmal" : "… und das 2. Kästchen";
    };
    let pause = false;
    fakeFestlegen = (zelle) => {
      if (zelle === null) { ende(null); return; }
      if (pause) return;
      if (zelle === "karte") {
        hinweis.textContent = "Kästchen unter dem Fenster zählen nicht – nimm ein freies";
        pause = true; setTimeout(() => { pause = false; text(); }, 1400);
        return;
      }
      if (erst.length < 2) {
        if (erst.length === 1 && zelle === erst[0]) return;
        erst.push(zelle); fakeMarken(erst);
        if (erst.length === 2) {
          pause = true;
          setTimeout(() => { pause = false; fakeMarken([]); text(); }, 600);
          return;
        }
      } else {
        zweit.push(zelle); fakeMarken(zweit);
        if (zweit.length === 2) {
          pause = true;
          if (zweit[0] === erst[0] && zweit[1] === erst[1]) {
            hinweis.textContent = "Gespeichert ✓";
            setTimeout(() => ende(erst), 1200);
            return;
          }
          erst = []; zweit = [];
          hinweis.textContent = "Stimmt nicht überein – nochmal von vorn";
          setTimeout(() => { pause = false; fakeMarken([]); text(); }, 1400);
          return;
        }
      }
      text();
    };
    const ende = (wert) => { fakeFestlegen = null; fakeWeg(true); fertig(wert); };
    fakeTipps = []; fakeStart = null;
    if (!fakeKulisseAn()) { fakeFestlegen = null; fertig(null); return; }
    fakeMarken([]); text();
    f.classList.add("festlegen"); f.classList.add("mit-kulisse"); f.classList.remove("weg");
  });
}
function schnellPflichtNoetig() { return !!kZugang && !!tresor && !schnellTrick && !tresor.schnellAus && !fakeFestlegen; }
async function schnellPflicht(vorgemerkt) {
  if (!schnellPflichtNoetig() || (kurzCodeEinrichtung && !vorgemerkt)) { if (vorgemerkt) kurzCodeEinrichtung = false; return; }
  kurzCodeEinrichtung = true;
  try { if (typeof kameraStop === "function" && (scanAktiv || kameraStartet)) kameraStop(); } catch (x) {   }
  fakeEbene().classList.add("pflicht");
  try { await $("#m-schnell-knopf").onclick(); }
  finally { kurzCodeEinrichtung = false; fakeEbene().classList.remove("pflicht"); }
}
function schnellMenueText() {
  $("#m-schnell-knopf").textContent = schnellTrick ? "Kurz-Code ändern" : "Kurz-Code festlegen";
  $("#m-schnell-an").checked = !!schnellTrick;
  $("#m-notmuster-an").checked = !!(tresor && tresor.notMuster);
  for (const id of ["#m-notmuster-zeile", "#m-notmuster-text"]) $(id).classList.toggle("weg", !!(tresor && tresor.notfallVerbraucht));
  $("#m-qr-licht").checked = qrLichtAn();
}
$("#m-qr-licht").onchange = () => {
  try { localStorage.setItem("qrk_qr_licht", $("#m-qr-licht").checked ? "1" : "0"); } catch (x) {   }
  try { sessionStorage.removeItem("qrk_qr_tag"); } catch (x) {   }
};
$("#m-ruhig").onchange = () => {
  const an = $("#m-ruhig").checked;
  try { localStorage.setItem("qrk_ruhig", an ? "1" : "0"); } catch (x) {   }
  document.documentElement.classList.toggle("ruhig", an);
  erledigtZeigen(an ? "Ruhige Darstellung an – keine Animationen mehr" : "Ruhige Darstellung aus – Animationen laufen wieder");
};
$("#m-schnell-an").onchange = async () => {
  if ($("#m-schnell-an").checked) await $("#m-schnell-knopf").onclick();
  else if (await bestaetigen("Kurz-Code ausschalten?", "Dann musst du nach dem Sperren wieder das ganze Muster wischen.", "Ausschalten")) await $("#m-schnell-aus").onclick();
  $("#o-name").textContent = "";
  schnellMenueText();
};
$("#m-notmuster-an").onchange = async () => {
  const f = $("#f-name"), o = $("#o-name");
  f.textContent = ""; o.textContent = "";
  if (!$("#m-notmuster-an").checked) {
    if (await bestaetigen("Notfall-Muster ausschalten?", "Dann hast du nicht mehr die Möglichkeit, im Notfall die Inhalte unbemerkt zu löschen.", "Ausschalten")) {
      try { const t = JSON.parse(JSON.stringify(tresor)); delete t.notMuster; await tresorSchreiben(t); tresor = t; o.textContent = "Notfall-Muster aus"; }
      catch (x) { f.textContent = fehlerText(x); }
    }
    schnellMenueText(); return;
  }
  const K = await aktuellesMusterPruefen();
  if (!K) { schnellMenueText(); return; }
  const neu = await musterNeuFestlegen("notfall", async (p) => {
    try { const k = await musterOeffnen(p); k.fill(0); return "Das ist dein normales Muster – das Notfall-Muster muss anders sein. Bitte ein anderes wischen."; }
    catch (x) { return ""; }
  });
  zeige("#s-menue");
  if (!neu) { K.fill(0); schnellMenueText(); return; }
  try {
    const t = JSON.parse(JSON.stringify(tresor));
    t.notMuster = await musterEinschliessen(K, neu, BRETT_GOLD);
    await tresorSchreiben(t);
    tresor = t;
    o.textContent = "Notfall-Muster festgelegt ✓";
  } catch (x) { f.textContent = fehlerText(x); } finally { K.fill(0); }
  schnellMenueText();
};
$("#m-schnell-knopf").onclick = async () => {
  const f = $("#f-name"), o = $("#o-name");
  f.textContent = ""; o.textContent = "";
  const trick = await schnellFestlegen();
  if (!trick) return;
  try {
    const t = JSON.parse(JSON.stringify(tresor));
    t.schnell = await einpackenJson(kZugang, trick);
    delete t.schnellAus;
    await tresorSchreiben(t);
    tresor = t; schnellTrick = trick;
    o.textContent = "Kurz-Code festgelegt ✓";
  } catch (x) { f.textContent = fehlerText(x); }
  schnellMenueText();
};
$("#m-schnell-aus").onclick = async () => {
  const f = $("#f-name"), o = $("#o-name");
  f.textContent = ""; o.textContent = "";
  try {
    const t = JSON.parse(JSON.stringify(tresor));
    delete t.schnell;
    t.schnellAus = true;
    await tresorSchreiben(t);
    tresor = t; schnellTrick = null;
    o.textContent = "Kurz-Code aus – nach dem Schließen gilt sofort wieder das Muster";
  } catch (x) { f.textContent = fehlerText(x); }
  schnellMenueText();
};
setInterval(() => {
  if (!vollAbgelaufen() || fakeFestlegen) return;
  protokoll("15-h-Grenze -> Vollsperre");
  if (fakeAn()) fakeVollsperre("Zeit abgelaufen"); else sperren();
}, 30 * 1000);

function protokollZeigen() {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem("qrk_protokoll") || "[]"); } catch (x) { liste = []; }
  $("#m-protokoll").textContent = liste.length ? liste.slice().reverse().join("\n") : "(leer)";
}
$("#m-protokoll-leeren").onclick = () => { try { localStorage.removeItem("qrk_protokoll"); } catch (x) {} protokollZeigen(); };

let kameraFrageVersteckt = false, kameraFrageSeit = 0;
const KAMERA_FRAGE_MS = 10000;
function wellenHoehe(p, hmax) { return Math.max(3, Math.round(3 + Math.pow(Math.min(1, (p || 0) * 2.4), .7) * (hmax - 3))); }
function haptik() {
  try { if (navigator.vibrate && navigator.vibrate([45, 35, 45, 35, 45])) return; } catch (x) {   }
  haptikEinmal(); setTimeout(haptikEinmal, 70); setTimeout(haptikEinmal, 140);
}
function haptikEinmal() {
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
document.addEventListener("click", (e) => {
  if (e.target && e.target.closest && e.target.closest("#b-chat-qr, #b-oeffr-qr, #pm-los")) haptik();
}, true);
function verlassenSperren(grund) {
  if (!kZugang || !tresor || tresor.unfertig) return;
  kameraStop();
  if (schnellTrick && !fakeFestlegen) { protokoll(grund + " -> Attrappe"); fakeZeigen(); }
  else { protokoll(grund + " -> gesperrt"); fakeWeg(false); sperren(); }
}
document.addEventListener("visibilitychange", async () => {
  if (document.hidden && typeof kameraStartet !== "undefined" && kameraStartet && Date.now() - kameraStartZeit < 15000) {
    kameraFrageVersteckt = true; kameraFrageSeit = Date.now(); protokoll("versteckt waehrend Kamera-Erlaubnis - Sperre wartet"); return;
  }
  if (!document.hidden && kameraFrageVersteckt) {
    kameraFrageVersteckt = false;
    if (Date.now() - kameraFrageSeit < KAMERA_FRAGE_MS) { protokoll("zurueck von der Kamera-Erlaubnis"); return; }
    verlassenSperren("waehrend Kamera-Erlaubnis zu lange weg");
  }
  kameraFrageVersteckt = false;
  if (!document.hidden) {
    protokoll("sichtbar-Ereignis"); fakeScharfMachen();
  }
  if (document.hidden) {
    versteckSeit = Date.now();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    protokoll("verlassen" + (kZugang ? " (entsperrt" + (schnellTrick ? ", Fake an)" : ")") : " (gesperrt)"));
    kameraStop();
    const heikel = !!fakeFestlegen || (!$("#s-sperre").classList.contains("weg") && !fakeAn());
    if (kZugang && tresor && !tresor.unfertig && (!schnellTrick || heikel)) {
      if (fakeFestlegen) { const ff = fakeFestlegen; try { ff(null); } catch (x) {   } }
      protokoll(heikel ? "verlassen in heiklem Zustand -> sofort gesperrt" : "verlassen ohne Kurz-Code -> sofort gesperrt");
      fakeWeg(false); sperren(); return;
    }
    const mitAttrappe = kZugang && schnellTrick && !fakeFestlegen;
    if (mitAttrappe) fakeZeigen();
    leeren(mitAttrappe && fakeAn());
    return;
  }
  if (!tresor) return;
  if (zurueckLaeuft) return;
  zurueckLaeuft = true;
  const zurueckT0 = Date.now();
  requestAnimationFrame(() => protokoll("erstes Bild nach " + (Date.now() - zurueckT0) + " ms"));
  ersterTippSeit = zurueckT0;
  try { await zurueckBearbeiten(); } finally { zurueckLaeuft = false; }
});
let zurueckLaeuft = false, ersterTippSeit = 0;
window.addEventListener("blur", () => {
  if (kZugang && tresor && !tresor.unfertig && !fakeFestlegen && !(typeof kameraStartet !== "undefined" && kameraStartet)
      && !(window.sprache && sprache.freigabe())) {
    document.documentElement.classList.add("vorhang");
    verlassenSperren("Fokus weg (App-Übersicht)");
  }
});
window.addEventListener("focus", () => setTimeout(() => { if (!document.hidden && document.hasFocus()) document.documentElement.classList.remove("vorhang"); }, 250));
document.addEventListener("visibilitychange", () => { if (!document.hidden) document.documentElement.classList.remove("vorhang"); });
document.addEventListener("pointerdown", () => {
  if (ersterTippSeit) { protokoll("erster Tipp nach " + ((Date.now() - ersterTippSeit) / 1000).toFixed(1) + " s"); ersterTippSeit = 0; }
}, true);
async function zurueckBearbeiten() {
  if ("serviceWorker" in navigator && navigator.onLine !== false && onlineUpdateErlaubt()) {
    navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update()).catch(() => {});
  }
  await aufraeumen();
  protokoll("zurueck nach " + Math.round((Date.now() - versteckSeit) / 1000) + " s, Schluessel " + (kZugang ? "da" : "weg"));
  if (fakeFestlegen) fakeFestlegen(null);
  if (tresor && tresor.unfertig) { await einrichtungVerwerfen(false); await setupVorbereiten(); zeige("#s-setup"); return; }
  const zuLange = vollAbgelaufen() || (!schnellTrick && kZugang);
  if (zuLange) { protokoll("Zeit abgelaufen -> gesperrt"); fakeWeg(false); sperren(); }
  else if (kZugang && !fakeAn()) statusZeigen();
}

function reiter(welcher) {
  konAuswahl = null; $("#kontaktliste").classList.remove("auswahl-an");
  verlAuswahl = null; $("#verl-liste").classList.remove("auswahl-an");
  lesenAusVerlauf = null;
  plusSchreiben = false;
  verlaufOben(null);
  for (const r of ["verl", "ent", "kon", "oeff"]) $("#t-" + r).classList.toggle("weg", welcher !== r);
  $("#s-haupt").classList.toggle("kontaktansicht", welcher === "kon");
  verlLeerenZeigen();
  dockMarkieren(welcher);
  kameraStop();
  leeren();
  if (welcher === "kon") { $("#kon-suche").value = ""; kontakteZeigen(); }
  if (welcher === "verl") { $("#verl-suche").value = ""; verlaufZeigen(); }
  if (welcher === "oeff") oeffListeZeigen();
}
function dockMarkieren(welcher) {
  for (const k of ["verl", "oeff", "kon"]) {
    const b = $("#d-" + k);
    if (!b) continue;
    b.classList.toggle("an", k === welcher);
    if (k === welcher) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
}
for (const k of ["verl", "oeff", "kon"]) { const b = $("#d-" + k); if (b) b.onclick = () => { reiter(k); window.scrollTo(0, 0); }; }
let kameraZurueck = null;
function offenerReiter() {
  for (const r of ["ent", "verl", "oeff", "kon"]) if (!$("#t-" + r).classList.contains("weg")) return r;
  return "verl";
}
function kameraVorher() {
  if (kameraStartet || scanAktiv) return;
  const r = offenerReiter();
  kameraZurueck = { r: r === "ent" ? "verl" : r, y: window.pageYOffset };
}
function reiterNur(k) {
  for (const r of ["verl", "ent", "kon", "oeff"]) $("#t-" + r).classList.toggle("weg", k !== r);
  $("#s-haupt").classList.toggle("kontaktansicht", k === "kon");
  dockMarkieren(k);
  verlLeerenZeigen();
}
function zurueckNachKamera() {
  const z = kameraZurueck || { r: "verl", y: 0 };
  kameraZurueck = null;
  reiterNur(z.r);
  if (z.r === "verl") { if (z.chat && kontakte.some((c) => c.enc === z.chat)) verlaufKontaktZeigen(z.chat); else verlaufZeigen(); }
  if (z.r === "kon") kontakteZeigen();
  window.scrollTo(0, z.y);
}
function tippenPruefen() {
  const a = document.activeElement;
  const tippt = !!a && (a.isContentEditable || a.matches("textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])"));
  document.body.classList.toggle("tippt", tippt);
}
document.addEventListener("focusin", tippenPruefen);
document.addEventListener("focusout", () => setTimeout(tippenPruefen, 80));

function leeren(codeBehalten) {
  if (!codeBehalten) { qrVollZu(); verlaufGrossZu(); }
  $("#neu-kontakt-box").classList.add("weg");
  $("#kon-liste-block").classList.remove("weg");
  verlLeerenZeigen();
  $("#klar").textContent = "";
  $("#absender").textContent = "";
  $("#klar-box").classList.add("weg");
  $("#f-ent").textContent = "";
  $("#f-kon").textContent = "";
  $("#scan-start").classList.remove("weg");
  neuerKontakt = null;
}

const QR_HELL = "#6d6d6d";
const QR_NACHT = "#b88d45";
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
function qrLichtAn() { try { return localStorage.getItem("qrk_qr_licht") !== "0"; } catch (x) { return true; } }
function qrStandard() {
  try { const s = sessionStorage.getItem("qrk_qr_tag"); if (s === "1" || s === "0") return s === "1"; } catch (x) {   }
  return qrLichtAn() ? sonneOben() : true;
}
let qrTag = qrStandard();
const qrLetzte = {};
function qrTagSetzen(an, vonHand) {
  qrTag = !!an;
  if (vonHand) { try { sessionStorage.setItem("qrk_qr_tag", qrTag ? "1" : "0"); } catch (x) {   } }
  document.body.classList.toggle("qr-tag", qrTag);
  for (const b of document.querySelectorAll(".tag-nacht button")) b.classList.toggle("an", (b.dataset.tag === "1") === qrTag);
  for (const l of Object.keys(qrLetzte)) { const c = $(l); if (c && c.width) qrZeichnen(qrLetzte[l], l, qrLetzteTyp[l], qrLetzteRoh[l]); }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest(".tag-nacht button");
  if (b) { e.preventDefault(); qrTagSetzen(b.dataset.tag === "1", true); }
});
let qrSonneZuletzt = sonneOben();
function qrLichtPruefen() {
  const s = sonneOben();
  if (s === qrSonneZuletzt) return;
  qrSonneZuletzt = s;
  if (!qrLichtAn()) return;
  try { const w = sessionStorage.getItem("qrk_qr_tag"); if (w === "1" || w === "0") return; } catch (x) {   }
  qrTagSetzen(s);
}
setInterval(qrLichtPruefen, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) qrLichtPruefen(); });
const QR_STUFE = "L";
var qrLetzteTyp = {}, qrLetzteRoh = {};
function filmTyp(teile) {
  let v = 1;
  for (const t of teile) { const p = qrPack.verpacken(t), q = qrcode(0, QR_STUFE); q.addData(p.text, p.modus); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); }
  return v;
}
function qrZeichnen(text, leinwand, typ, roh) {
  const pk = roh ? { text, modus: "Byte" } : qrPack.verpacken(text);
  const qr = qrcode(typ || 0, QR_STUFE);
  qr.addData(pk.text, pk.modus);
  qr.make();
  const n = qr.getModuleCount(), rand = 4;
  const px = Math.max(4, Math.floor(1100 / (n + 2 * rand)));
  const c = $(leinwand);
  c.width = c.height = (n + 2 * rand) * px;
  const g = c.getContext("2d");
  qrLetzte[leinwand] = text; qrLetzteTyp[leinwand] = typ || 0; qrLetzteRoh[leinwand] = !!roh;
  g.fillStyle = qrTag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = qrTag ? "#000" : QR_NACHT;
  for (let r = 0; r < n; r++)
    for (let s = 0; s < n; s++)
      if (qr.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
  return c;
}
function qrLoeschen(leinwand) {
  teileStopp(leinwand);
  const c = $(leinwand);
  c.width = c.height = 0;
}


var TEIL_PRAEFIX = "QRT.";
var TEIL_MAX = 600;
var TEIL_HOECHST = 3;
var TEIL_TAKT = 1000 / 7;
var TEIL_LANG = 1000;
var TEIL_TAKT_LANG = 1000 / 7;
function codeTeilen(text) {
  if (text.length <= TEIL_MAX) return [text];
  if (text.length > TEIL_LANG * 3) return codeTeilenLang(text);
  const k = Math.min(TEIL_HOECHST, Math.ceil(text.length / TEIL_MAX));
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
function codeZeigen(text, ziel, punkte, malen) {
  qrTagSetzen(qrStandard());
  teileStopp(ziel);
  const teile = codeTeilen(text);
  const typ = teile.length > 1 ? filmTyp(teile) : 0;
  let i = 0;
  const schritt = () => {
    if (malen(teile[i], ziel, typ) === false) return false;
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

let neuerKontakt = null;

async function meinKontaktCode(mitAusweis) {
  const name = text2b(ich.name);
  const teile = [new Uint8Array([2, name.length]), name, vonB64u(ich.enc), vonB64u(ich.sig)];
  if (ich.kurAdr && ich.kurPub) teile.push(hex2b(ich.kurAdr), hex2b(ich.kurPub));
  const code = KONTAKT_PRAEFIX2 + b64u(verbinden.apply(null, teile));
  return mitAusweis && typeof ich.ga === "string" && /^[A-Za-z0-9_-]{80,90}$/.test(ich.ga) ? code + "|G" + ich.ga : code;
}
function hex2b(s) { const b = new Uint8Array(s.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(s.substr(i * 2, 2), 16); return b; }
function b2hex(b) { return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); }
async function kontaktZerlegen(text) {
  let b;
  if (!text.startsWith(KONTAKT_PRAEFIX2)) throw "Kontakt-Code aus einer anderen Version.";
  const teile = text.split("|");
  let ga = null;
  for (const t of teile.slice(1)) if (/^G[A-Za-z0-9_-]{80,90}$/.test(t)) ga = t.slice(1);
  text = teile[0];
  try { b = vonB64u(text.slice(KONTAKT_PRAEFIX2.length)); } catch (x) { throw "Kontakt-Code ist beschädigt."; }
  if (b.length < 2 || b[0] !== 2) throw "Kontakt-Code aus einer anderen Version.";
  const n = b[1];
  const ohne = 2 + n + 130, mit = ohne + 81;
  if (n < 1 || n > NAME_MAX || (b.length !== ohne && b.length !== mit)) throw "Kontakt-Code ist beschädigt.";
  let name;
  try { name = new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(2, 2 + n)); } catch (x) { throw "Kontakt-Code ist beschädigt."; }
  name = nameSauber(name) || "Ohne Namen";
  const encRoh = b.slice(2 + n, 2 + n + 65), sigRoh = b.slice(2 + n + 65, ohne);
  try {
    await crypto.subtle.importKey("raw", encRoh, ECDH, false, []);
    await crypto.subtle.importKey("raw", sigRoh, ECDSA, false, ["verify"]);
  } catch (x) { throw "Dieser Kontakt-Code ist ungültig – bitte nochmal scannen."; }
  const k = { name, enc: b64u(encRoh), sig: b64u(sigRoh) };
  if (ga) k.ga = ga;
  if (b.length === mit) {
    k.kur = b2hex(b.slice(ohne, ohne + 16)).slice(0, KURIER_KUERZEL);
    k.kurAdr = b2hex(b.slice(ohne, ohne + 16)); k.kurPub = b2hex(b.slice(ohne + 16, mit));
  }
  return k;
}

async function meinCodeVoll() {
  qrTagSetzen(qrStandard());
  qrZeichnen(await meinKontaktCode(true), "#mein-leinwand", 0, true);
  $("#mein-voll-name").textContent = ich.name;
  $("#mein-voll-nummer").textContent = await sicherheitsnummer(vonB64u(ich.enc), vonB64u(ich.sig));
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  $("#mein-voll").classList.remove("weg");
}
function meinCodeZu() { $("#mein-voll").classList.add("weg"); qrLoeschen("#mein-leinwand"); }
$("#b-mein-voll-zu").onclick = meinCodeZu;

async function kurierTeilFragen(k) {
  return bestaetigen("OFFK3Y-Kurier für „" + k.name + "“?", "Dieser Code bringt eine OFFK3Y-Kurier-Adresse für „" + k.name +
    "“ mit. Nur übernehmen, wenn du den Code gerade direkt von „" + k.name + "“ gescannt hast – über diese Adresse laufen eure Nachrichten.", "Übernehmen", personSymbol());
}
async function kontaktGefunden(text, kurierName) {
  try {
    const k = await kontaktZerlegen(text);
    if (k.enc === ich.enc) throw "Das ist dein eigener Kontakt-Code.";
    const vorhanden = kontakte.find((x) => x.enc === k.enc);
    if (vorhanden && ((k.kurAdr && !vorhanden.kurAdr && (!vorhanden.kur || vorhanden.kur === k.kur)) || (k.kur && !vorhanden.kur)) &&
        !await kurierTeilFragen(vorhanden)) { $("#f-kon").textContent = ""; return; }
    if (vorhanden && k.kurAdr && !vorhanden.kurAdr && (!vorhanden.kur || vorhanden.kur === k.kur)) {
      vorhanden.kurAdr = k.kurAdr; vorhanden.kurPub = k.kurPub; vorhanden.kur = k.kur;
      await kontakteSpeichern();
      $("#kon-liste-block").classList.remove("weg");
      kontakteZeigen();
      $("#f-kon").textContent = "";
      $("#o-kon").textContent = vorhanden.name + " ist jetzt auch über den OFFK3Y-Kurier erreichbar ✓";
      setTimeout(() => { $("#o-kon").textContent = ""; }, 5000);
      return;
    }
    if (vorhanden && k.kur && !vorhanden.kur) {
      vorhanden.kur = k.kur;
      await kontakteSpeichern();
      $("#kon-liste-block").classList.remove("weg");
      kontakteZeigen();
      $("#f-kon").textContent = "";
      $("#o-kon").textContent = vorhanden.name + " ist jetzt auch über den OFFK3Y-Kurier erreichbar ✓";
      setTimeout(() => { $("#o-kon").textContent = ""; }, 5000);
      return;
    }
    if (vorhanden && kurierName === undefined && k.kurAdr && vorhanden.kurAdr && k.kurAdr !== vorhanden.kurAdr && k.sig === vorhanden.sig) {
      const ja = await bestaetigen("Neuer OFFK3Y-Kurier für „" + vorhanden.name + "“?", "Dieser Code bringt eine neue OFFK3Y-Kurier-Adresse für „" + vorhanden.name +
        "“ mit. Nur übernehmen, wenn du den Code gerade direkt am OFFK3Y-Gerät von „" + vorhanden.name + "“ gescannt hast – über diese Adresse laufen eure Nachrichten.", "Übernehmen", personSymbol());
      $("#f-kon").textContent = "";
      if (!ja) { $("#kon-liste-block").classList.remove("weg"); return; }
      if (verlauf && Array.isArray(verlauf.zu) && verlauf.zu.indexOf("a:" + k.kurAdr) >= 0) throw "Dieser OFFK3Y-Kurier ist gesperrt – nicht übernommen.";
      kurAltMerken(vorhanden, vorhanden.kurAdr);
      if (Array.isArray(vorhanden.kurAlt)) vorhanden.kurAlt = vorhanden.kurAlt.filter((a) => a !== k.kurAdr);
      vorhanden.tbNr = Math.max(typeof vorhanden.tbNr === "number" ? vorhanden.tbNr : 0, Date.now() - 600000);
      vorhanden.kurAdr = k.kurAdr; vorhanden.kurPub = k.kurPub; vorhanden.kur = k.kur;
      await kontakteSpeichern();
      $("#kon-liste-block").classList.remove("weg");
      kontakteZeigen();
      $("#o-kon").textContent = vorhanden.name + " ist jetzt über den neuen OFFK3Y-Kurier erreichbar ✓";
      setTimeout(() => { $("#o-kon").textContent = ""; }, 5000);
      return;
    }
    if (vorhanden) throw "„" + vorhanden.name + "“ ist schon in deinen Kontakten (umbenennen kannst du ihn in der Liste).";
    neuerKontakt = k;
    $("#neu-name").value = kurierName || k.name;
    $("#neu-nummer").textContent = await sicherheitsnummer(vonB64u(k.enc), vonB64u(k.sig));
    
    $("#kon-liste-block").classList.remove("weg");
    $("#neu-kontakt-box").classList.remove("weg");
    verlLeerenZeigen();
  } catch (x) {
    $("#kon-liste-block").classList.remove("weg");
    $("#f-kon").textContent = fehlerText(x);
  }
}
$("#b-kon-ok").onclick = async () => {
  if (!neuerKontakt) return;
  if (kontakte.some((x) => x.enc === neuerKontakt.enc)) { leeren(); kontakteZeigen(); return; }
  let name;
  try { name = namePruefen($("#neu-name").value); } catch (x) { $("#f-kon").textContent = x; return; }
  if (name !== neuerKontakt.name && kontakte.some((x) => x.name === name)) {
    $("#f-kon").textContent = "„" + name + "“ gibt es schon in deinen Kontakten."; return;
  }
  if (kontakte.some((x) => x.name === name)) {
    let i = 2;
    while (kontakte.some((x) => x.name === name + " (" + i + ")")) i++;
    name = name + " (" + i + ")";
  }
  const alt = neuerKontakt.kurAdr ? kontakte.find((c) => c.kurAdr === neuerKontakt.kurAdr && c.enc !== neuerKontakt.enc) : null;
  let ersetzen = false;
  if (alt) {
    const mitAusweis = typeof neuerKontakt.ga === "string" && await geraetAusweisOk(neuerKontakt, neuerKontakt.ga);
    if (!mitAusweis) {
      const altName = alt.name;
      leeren(); kontakteZeigen();
      hinweisFenster("Nicht gespeichert", "Dieser Kontakt-Code gehört zum selben OFFK3Y-Kurier wie „" + altName + "“, aber zu einem anderen OFFK3Y-Gerät – und er trägt keinen Geräte-Ausweis der Werkstatt. " +
        "Zur Sicherheit wird „" + altName + "“ nicht ersetzt und nichts gespeichert. Ein neues OFFK3Y-Gerät von „" + altName + "“ kommt mit Ausweis über deinen OFFK3Y-Kurier.", "warn");
      return;
    }
    const nrNeu = await sicherheitsnummer(vonB64u(neuerKontakt.enc), vonB64u(neuerKontakt.sig));
    const frage = bestaetigen("„" + alt.name + "“ durch ein anderes Gerät ersetzen?", "ACHTUNG: Dieser Code gehört zum selben OFFK3Y-Kurier wie „" + alt.name +
      "“, aber zu einem ANDEREN OFFK3Y-Gerät. Neue Sicherheitsnummer: " + nrNeu + ". Nur ersetzen, wenn „" + alt.name + "“ dir genau diese Nummer auf dem eigenen OFFK3Y-Gerät zeigt (Kontakte → „Mein Code“). " +
      "Danach gehen Nachrichten nur noch an das neue Gerät, der Chat bleibt erhalten.", "Ersetzen");
    try { $("#frage-nein").focus(); } catch (x) {   }
    ersetzen = await frage;
    if (!ersetzen) { leeren(); kontakteZeigen(); return; }
    name = alt.name;
  }
  const frisch = { name, enc: neuerKontakt.enc, sig: neuerKontakt.sig };
  if (neuerKontakt.kur) frisch.kur = neuerKontakt.kur;
  if (neuerKontakt.kurAdr) { frisch.kurAdr = neuerKontakt.kurAdr; frisch.kurPub = neuerKontakt.kurPub; frisch.tbNr = Date.now() - 600000; }
  kontakteWeg = kontakteWeg.filter((e) => e !== frisch.enc);
  if (ersetzen) {
    kontakte = kontakte.filter((c) => c.enc !== alt.enc);
    if (kontakteWeg.indexOf(alt.enc) < 0) kontakteWeg.push(alt.enc);
    if (verlauf && Array.isArray(verlauf.eintraege)) {
      for (const x of verlauf.eintraege) if (Array.isArray(x.k)) x.k = x.k.map((e) => (e === alt.enc ? frisch.enc : e));
      await verlaufSpeichern();
    }
  }
  kontakte.push(frisch);
  kontakte.sort((a, b) => a.name.localeCompare(b.name, "de"));
  await kontakteSpeichern();
  leeren();
  kontakteZeigen();
  if (frisch.kurAdr && !ersetzen) {
    setTimeout(() => hinweisFenster("„" + name + "“ gespeichert ✓", "Zusatzschutz für eure OFFK3Y-Kuriere: Schickt euch beide je eine Codec-Nachricht. Dabei gibt dein OFFK3Y-Gerät deinem Kurier einen " +
      "Zusatzschlüssel – ab dann sind auch eure normalen Kurier-Nachrichten doppelt verschlüsselt. Der Schlüssel wechselt jeden Tag und reist nie durchs Internet.", "ok", "Verstanden"), 300);
  }
};
$("#b-kon-abbruch").onclick = leeren;

function symbolSvg(pfade, groesse) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", groesse); svg.setAttribute("height", groesse);
  svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
  for (const d of pfade) { const p = document.createElementNS(SVG_NS, "path"); p.setAttribute("d", d); svg.appendChild(p); }
  return svg;
}
function stiftSymbol() {
  return symbolSvg(["M16.8 3.6a2.1 2.1 0 0 1 3 3L8.2 18.2 4 19.5l1.3-4.2L16.8 3.6z", "M14.8 5.6l3 3"], "20");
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
      wenn(x0, y0);
    }, 480);
  });
  el.addEventListener("pointermove", (ev) => { if (uhr && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) weg(); });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(t, weg);
  el.addEventListener("contextmenu", (ev) => ev.preventDefault());
}
function druckMenue(x, y, punkte) {
  const m = $("#druck-menue");
  m.textContent = "";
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
  { let n = 0; const u = setInterval(() => { try { const s = window.getSelection && window.getSelection(); if (s) s.removeAllRanges(); } catch (x) {   } if (++n > 12) clearInterval(u); }, 80); }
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
let frageAntwort = null;
function bestaetigen(titel, text, ja, symbol, art) {
  if (frageAntwort) frageAntwort(false);
  if (!symbol && art !== "ok") symbol = warnSymbol();
  const box = $("#frage-box"), rot = !!(symbol && symbol.getAttribute && symbol.getAttribute("data-warn"));
  box.classList.toggle("rot", rot);
  $("#frage-feld").classList.add("weg");
  $("#frage-symbol").textContent = "";
  $("#frage-symbol").appendChild(symbol || hakenSymbol());
  $("#frage-titel").textContent = titel;
  $("#frage-text").textContent = text || "";
  $("#frage-ja").textContent = ja || "Löschen";
  $("#frage-schleier").classList.remove("weg");
  return new Promise((ok) => { frageAntwort = ok; }).then((a) => { if (rot && !frageAntwort) box.classList.remove("rot"); return a; });
}
let fensterKette = Promise.resolve();
function hinweisFenster(titel, text, art, jaText, aktion) {
  const p = fensterKette.then(() => hinweisFensterJetzt(titel, text, art, jaText, aktion));
  fensterKette = p.catch(() => {});
  return p;
}
async function hinweisFensterJetzt(titel, text, art, jaText, aktion) {
  while (frageAntwort) await warte(400);
  const symbol = art === "ok" ? hakenSymbol() : art === "info" ? infoSymbol() : art === "kontakte" ? kontakteSymbol() : warnSymbol();
  const p = bestaetigen(titel, text, jaText || "Gelesen", symbol, art);
  const nein = $("#frage-nein");
  if (!aktion) nein.style.display = "none";
  else nein.textContent = "Später";
  let ja = false;
  try { ja = await p; } finally { nein.style.display = ""; nein.textContent = "Abbrechen"; }
  if (ja && aktion) { try { aktion(); } catch (x) {   } }
  return ja;
}
function warnen(titel, text, ja) {
  const p = bestaetigen(titel, text, ja);
  $("#frage-box").classList.add("warn");
  $("#frage-symbol").textContent = "";
  $("#frage-symbol").innerHTML = $("#b-app-weg .app-weg-ic").innerHTML;
  return p.then((a) => { $("#frage-box").classList.remove("warn"); return a; });
}
function frageZu(antwort) {
  $("#frage-schleier").classList.add("weg");
  const ok = frageAntwort; frageAntwort = null;
  if (ok) ok(antwort);
}
$("#frage-ja").onclick = () => frageZu(true);
$("#b-kurier-weg").onclick = async () => {
  const gid = tresor && tresor.kette && tresor.kette.gid;
  if (!ich || !/^[0-9a-f]{32}$/.test(ich.kurAdr || "") || !/^[0-9a-f]{16}$/.test(gid || "")) {
    hinweisFenster("Kein OFFK3Y-Kurier verbunden", "Dieses OFFK3Y-Gerät ist mit keinem OFFK3Y-Kurier verbunden – es gibt nichts zu melden.", "info");
    return;
  }
  if (!await warnen("OFFK3Y-Kurier verloren melden?", "Dein OFFK3Y-Kurier (das Online-Handy) bekommt ab sofort keine Nachrichten mehr und löscht sich komplett, sobald er wieder online ist: " +
    "alle Kontakte, Chats, Fotos – alles. Danach richtest du OFFK3Y auf deinem neuen Handy ein und verbindest es mit diesem Gerät.", "Melden")) return;
  const t = Date.now(), z8 = new Uint8Array(8);
  for (let i = 7, v = t; i >= 0; i--) { z8[i] = v % 256; v = Math.floor(v / 256); }
  const daten = verbinden(hex2b(gid), hex2b(ich.kurAdr), z8);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.sig)), d }, ECDSA, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv, verbinden(text2b("KV1"), daten)));
  menueSchliessenFallsOffen();
  qrVollDaten = null; plusSchreiben = false;
  codeZeigen("QRKX." + b64u(verbinden(daten, sig)), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
  $("#qr-voll-an").textContent = "OFFK3Y-Kurier verloren melden";
  $("#qr-voll-info").textContent = "Mit einem anderen OFFK3Y-Kurier scannen – z. B. auf deinem neuen Handy";
  qrVollAuf();
};
async function weitergabeCodeZeigen(xs, bs) {
  if (!ich || !/^[0-9a-f]{32}$/.test(ich.kurAdr || "")) {
    hinweisFenster("Kein OFFK3Y-Kurier verbunden", "Kontakte gibt dein OFFK3Y-Kurier weiter – dieses OFFK3Y-Gerät ist mit keinem Kurier verbunden.", "info");
    return false;
  }
  const mitKurier = (k) => k && /^[0-9a-f]{32}$/.test(k.kurAdr || "");
  const nr = async (k) => { try { return b2hex(new Uint8Array(await crypto.subtle.digest("SHA-256", verbinden(text2b("QRKG"), vonB64u(k.enc), vonB64u(k.sig)))).slice(0, 4)); } catch (e) { return ""; } };
  const liste = async (ks) => { const o = { a: [], d: [], n: [] }; for (const k of ks.filter(mitKurier)) { if (o.a.includes(k.kurAdr)) continue; o.a.push(k.kurAdr); o.d.push(await nr(k)); o.n.push(String(k.name || "").slice(0, 48)); } return o; };
  const X = await liste(xs), B = await liste(bs);
  if (!X.a.length || !B.a.length) { hinweisFenster("Weitergeben nicht möglich", "Die gewählten Kontakte haben keinen OFFK3Y-Kurier – sie sind nur offline erreichbar.", "info"); return false; }
  const nutz = text2b(JSON.stringify({ x: X.a, b: B.a, xd: X.d, bd: B.d, xn: X.n, bn: B.n, t: Date.now() }));
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.sig)), d }, ECDSA, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv, verbinden(text2b("KW1"), nutz)));
  menueSchliessenFallsOffen();
  qrVollDaten = null; plusSchreiben = false;
  codeZeigen("QRKW1." + b64u(nutz) + "." + b64u(sig), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
  $("#qr-voll-an").textContent = xs.length > 1 ? xs.length + " Kontakte weitergeben" : "Kontakt „" + xs[0].name + "“ weitergeben";
  $("#qr-voll-info").textContent = "Mit deinem OFFK3Y-Kurier scannen – er fragt alle, ob sie einverstanden sind";
  qrVollAuf();
  return true;
}
window.weitergabeCodeZeigen = weitergabeCodeZeigen;
function menueSchliessenFallsOffen() { try { if (!$("#s-menue").classList.contains("weg")) zeige("#s-haupt"); } catch (x) {   } }
$("#b-app-weg").onclick = async () => {
  if (!await warnen("App wird gelöscht", "Alle Schlüssel, Kontakte und Chats auf diesem Gerät werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.", "App löschen")) return;
  await appLoeschen();
};
async function appLoeschen() {
  protokoll("App loeschen");
  kZugang = null; ich = null; kontakte = []; kontakteWeg = []; verlauf = null; schnellTrick = null;
  appGeloescht = true;
  try {
    const d = await db();
    await new Promise((ok, fehler) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").clear(); t.oncomplete = () => ok(); t.onerror = () => fehler(t.error); });
    d.close(); dbVerbindung = null;
  } catch (x) {   }
  try { indexedDB.deleteDatabase("qrkrypto"); } catch (x) {   }
  tresor = null; geraetKey = null;
  try { localStorage.clear(); } catch (x) {   }
  try { sessionStorage.clear(); } catch (x) {   }
  try { for (const n of await caches.keys()) await caches.delete(n); } catch (x) {   }
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (x) {   }
  zeige("#s-geloescht");
}
$("#frage-nein").onclick = () => frageZu(false);
$("#frage-schleier").onclick = (e) => { if (e.target === $("#frage-schleier")) frageZu(false); };
function muellSymbol() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "22"); svg.setAttribute("height", "22");
  svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
  for (const d of ["M4 7h16", "M9.5 7V4.8h5V7", "M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7", "M10 11v6", "M14 11v6"]) {
    const p = document.createElementNS(SVG_NS, "path"); p.setAttribute("d", d); svg.appendChild(p);
  }
  return svg;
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
function kontaktSchreiben(k) {
  reiter("verl");
  verlaufKontaktZeigen(k.enc, true);
}
function kontakteZeigen() {
  if (typeof konKnoepfeZeigen === "function") setTimeout(konKnoepfeZeigen, 0);
  const box = $("#kontaktliste");
  box.textContent = "";
  $("#kon-suche-feld").classList.toggle("weg", !kontakte.length);
  $("#b-kon-uebergeben").classList.toggle("weg", !kontakte.some((k) => k.kurAdr && k.kurPub));
  if (!kontakte.length) {
    const p = document.createElement("p");
    p.className = "hinweis";
    p.textContent = "Noch keine Kontakte. Zeigt euch gegenseitig eure Kontakt-Codes und scannt sie über das Plus unten rechts.";
    box.appendChild(p);
    return;
  }
  const q = $("#kon-suche").value.trim().toLowerCase();
  const liste = kontakte.filter((k) => k.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name, "de"));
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
    zeile.type = "button"; zeile.className = "kon-zeile";
    const streifen = nr++ % 2 === 1;
    zeile.classList.toggle("streifen", streifen);
    const n = document.createElement("span"); n.className = "kon-name"; konMarkiert(n, k.name, q);
    if (!k.kur) { const z = document.createElement("i"); z.className = "kon-ohne-kurier"; z.textContent = "Nur offline erreichbar"; n.appendChild(z); }
    const verloren = typeof window.kontaktVerloren === "function" && window.kontaktVerloren(k);
    if (verloren) { zeile.classList.add("kon-verloren"); const z = document.createElement("i"); z.className = "kon-verloren-text"; z.textContent = "Handy als verloren gemeldet"; n.appendChild(z); }
    else if (typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(k)) {
      zeile.classList.add("kon-verloren"); const z = document.createElement("i"); z.className = "kon-verloren-text"; z.textContent = "Laufzeit abgelaufen"; n.appendChild(z);
    }
    const pf = document.createElement("i"); pf.className = "kon-pfeil"; pf.setAttribute("aria-hidden", "true");
    zeile.appendChild(n); zeile.appendChild(pf);
    langDruck(zeile, (x, y) => {
      if (konAuswahl) return;
      const punkte = [{ text: "Chat öffnen", symbol: symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), tun: () => kontaktSchreiben(k) }];
      if (/^[0-9a-f]{32}$/.test(k.kurAdr || "") && window.chatBlatt && window.chatBlatt.weitergeben)
        punkte.push({ text: "Kontakt weitergeben", symbol: weiterSymbol(), tun: () => window.chatBlatt.weitergeben(k) });
      punkte.push({ text: "Umbenennen", symbol: stiftSymbol(), tun: () => kontaktNameAendern(k) });
      punkte.push({ text: "Kontakt löschen", symbol: muellSymbol(), rot: true, tun: () => konAuswahlAn(k.enc) });
      druckMenue(x, y, punkte);
    });
    if (konAuswahl) zeile.classList.toggle("gewaehlt", konAuswahl.has(k.enc));
    zeile.onclick = () => (konAuswahl ? konAuswahlTippen(k.enc, zeile) : kontaktOeffnen(k.enc));
    box.appendChild(zeile);
  }
}
$("#kon-suche").oninput = () => kontakteZeigen();
$("#kon-suche").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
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
function konAuswahlAn(enc) {
  konAuswahl = new Set(typeof enc === "string" ? [enc] : []);
  kontakteZeigen(); konAuswahlZeigen();
}
$("#b-kon-auswahl-alle").onclick = () => {
  if (!konAuswahl) return;
  konAuswahl = konAuswahl.size === kontakte.length ? new Set() : new Set(kontakte.map((k) => k.enc));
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
  for (const e of weg) if (kontakteWeg.indexOf(e) < 0) kontakteWeg.push(e);
  kontakte = kontakte.filter((k) => !weg.has(k.enc));
  await kontakteSpeichern();
  if (verlauf && verlaufBereinigen()) await verlaufSpeichern();
  verlaufReiterZeigen();
  konAuswahl = null;
  kontakteZeigen();
  konAuswahlZeigen();
  erledigtZeigen(n === 1 ? "1 Kontakt gelöscht ✓" : n + " Kontakte gelöscht ✓");
};
function konKnoepfeZeigen() { verlLeerenZeigen(); }

function maxTextBytes(n, roh = MAX_ROH, empf = null) {
  return roh - (KOPF_LAENGE + Math.max(1, n) * PLATZ_LAENGE + IV_LAENGE + TAG_LAENGE + FP_LAENGE + SIG_LAENGE + 2)
    - (empf && !kontaktNoetig(empf) ? 0 : KONTAKT_RESERVE);
}
function kontaktNoetig(empf) { return empf.some((k) => k && !k.kenntMich); }
async function eigenKontaktBytes() { return vonB64u((await meinKontaktCode()).slice(KONTAKT_PRAEFIX2.length)); }

function keinSchluesselJetzt() {
  return window.tagGesperrtJetzt && window.tagGesperrtJetzt() ? "Erst den Tagescode von heute scannen (im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → „Tagescode zeigen“)." : "Für diese Stunde fehlt der Tagescode. Stimmt die Uhrzeit des Handys?";
}
async function verschluesseln(text, empfaenger, selbst) {
  const rohMax = TEXT_ROH;
  await aufraeumen();
  if (!empfaenger.length) throw "Bitte mindestens einen Empfänger auswählen.";
  if (empfaenger.length > MAX_EMPFAENGER) throw "Höchstens " + MAX_EMPFAENGER + " Empfänger.";
  verlorenSperre(empfaenger);
  if (aktuelleStunde() < hoechsteStunde() - 1) throw "Die Uhr dieses Handys wurde zurückgestellt. Bitte die Uhrzeit prüfen (automatisch stellen).";
  const w = hoechsteStunde();
  const s = await stundenGeheimnis(w);
  if (!s) throw keinSchluesselJetzt();
  const spr = !!(window.sprache && window.sprache.istSprache(text));
  const foto = !spr && window.codecFoto ? window.codecFoto.zerlegen(text) : null;
  const textBytes = spr ? verbinden(new Uint8Array([0, 0x53]), window.sprache.ausText(text)) : foto ? verbinden(text2b(foto.text), new Uint8Array([0, 0x46, foto.kenn]), foto.bytes) : text2b(text);
  const plaetzeFuer = selbst ? empfaenger.concat([{ enc: ich.enc }]) : empfaenger;
  if (textBytes.length > maxTextBytes(plaetzeFuer.length, spr ? SPRACHE_ROH : foto ? FOTO_CHAT_ROH : rohMax, empfaenger)) throw "Nachricht zu lang für " + empfaenger.length + " Empfänger" + (selbst ? " (+ Verlauf)" : "") + ".";

  const einmal = await crypto.subtle.generateKey(ECDH, false, ["deriveBits"]);
  const einmalRoh = new Uint8Array(await crypto.subtle.exportKey("raw", einmal.publicKey));
  let pqTeil = null;
  if (empfaenger.length === 1 && !kontaktNoetig(empfaenger) && window.codecPQ && window.codecPQ.bereit()) {
    try { pqTeil = await window.codecPQ.teilFuer(pqKontakt(empfaenger[0].enc), w); } catch (x) { pqTeil = null; }
  }
  const kontaktBytes = kontaktNoetig(empfaenger) ? await eigenKontaktBytes() : (pqTeil || new Uint8Array(0));
  const kopf = verbinden(new Uint8Array([FORMAT_K, w >> 8, w & 255]), einmalRoh, new Uint8Array([plaetzeFuer.length]));
  const cek = zufall(32);

  const plaetze = [];
  let pqAn = 0;
  for (const e of mischen([...plaetzeFuer])) {
    const empfRoh = vonB64u(e.enc);
    const empfPub = await crypto.subtle.importKey("raw", empfRoh, ECDH, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: empfPub }, einmal.privateKey, 256));
    const pqP = e.enc !== ich.enc && window.codecPQ ? await window.codecPQ.pFuer(pqKontakt(e.enc), w).catch(() => null) : null;
    if (pqP) pqAn++;
    const kek = await kekAbleiten(z, s, kopf, empfRoh, pqP);
    const verpackt = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: new Uint8Array(IV_LAENGE) }, kek, cek));
    plaetze.push(verbinden(await marke(s, empfRoh, einmalRoh), verpackt));
  }
  const kopfPlaetze = verbinden(kopf, ...plaetze);

  const sigRoh = vonB64u(ich.sig);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(sigRoh), d }, ECDSA, false, ["sign"]);
  const unterschrift = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv,
    verbinden(text2b("QRK5 sig"), kopfPlaetze, kontaktBytes, textBytes)));
  const innen = verbinden(await fingerabdruck(sigRoh), unterschrift, new Uint8Array([kontaktBytes.length >> 8, kontaktBytes.length & 255]), kontaktBytes, textBytes);

  const cekSchluessel = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const iv = zufall(IV_LAENGE);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: kopfPlaetze }, cekSchluessel, innen));
  cek.fill(0);
  if (window.codecPQ && window.codecPQ.bereit()) { try { await kontakteSpeichern(); } catch (x) {   } }
  const code = PRAEFIX + b64u(verbinden(kopfPlaetze, iv, ct));
  if (sendePQ.size > 50) sendePQ.clear();
  sendePQ.set(code, [pqAn, empfaenger.length]);
  return { code, stunde: w };
}



async function mehrereSenden(text, empf, vorDemZeigen) {
  if (!empf.length) throw "Bitte mindestens einen Empfänger auswählen.";
  if (!text.trim()) throw "Bitte eine Nachricht eingeben.";
  verlorenSperre(empf);
  const verteiler = empf.length >= 2;
  const spr = !!(window.sprache && window.sprache.istSprache(text));
  const foto = !spr && window.codecFoto ? window.codecFoto.zerlegen(text) : null;
  const max = verteiler ? VERTEILER_TEXT_MAX : maxTextBytes(empf.length + 1, TEXT_ROH, empf);
  if (!spr && !foto && text2b(text).length > max) throw "Nachricht zu lang (höchstens " + max + " Zeichen).";
  let code, stunde, v = null;
  if (verteiler) { v = await verteilerBauen(text, empf); code = v.selbstCode; stunde = v.stunde; }
  else ({ code, stunde } = await verschluesseln(text, empf, true));
  if (vorDemZeigen) vorDemZeigen();
  if (v) await verteilerZeigen(v);
  else codeZeigen(code + kurierAnhang(empf) + await huelleAnhang(empf), "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
  qrVollDaten = { empf, code, stunde };
  $("#qr-voll-an").textContent = "Für " + kurzeNamen(empf.map((e) => e.name)) + (spr ? " · Sprachnachricht " + Math.round(sprache.dauer(sprache.ausText(text))) + " s" : foto ? " · Foto" : "");
  $("#qr-voll-info").textContent = "Lesbar bis " + ablaufText(stunde);
  qrVollAuf();
  plusSchreiben = {};
  try { await verlaufMerken("aus", code, stunde, empf.map((e) => e.enc), true, text); } catch (x) {   }
}
function kurzeNamen(namen) {
  return namen.length <= 4 ? namenListe(namen) : namen.slice(0, 3).join(", ") + " und " + (namen.length - 3) + " weitere";
}
function verlorenSperre(empfaenger) {
  const v = empfaenger.filter((e) => typeof window.kontaktVerloren === "function" && window.kontaktVerloren(e));
  if (v.length) throw "„" + v.map((e) => e.name).join("“, „") + "“: Handy als verloren gemeldet – keine Nachricht möglich.";
  const a = empfaenger.filter((e) => typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(e));
  if (a.length) throw "„" + a.map((e) => e.name).join("“, „") + "“: Laufzeit abgelaufen – keine Nachricht möglich.";
}
async function verteilerBauen(text, empfaenger) {
  await aufraeumen();
  if (empfaenger.length < 2) throw "Dafür brauchst du mindestens 2 Empfänger.";
  verlorenSperre(empfaenger);
  const spr = !!(window.sprache && window.sprache.istSprache(text));
  if (spr && empfaenger.length > VERTEILER_SPRACHE_MAX) throw "Sprachnachrichten gehen an höchstens " + VERTEILER_SPRACHE_MAX + " Empfänger.";
  const foto = !spr && window.codecFoto ? window.codecFoto.zerlegen(text) : null;
  if (foto && empfaenger.length > VERTEILER_SPRACHE_MAX) throw "Fotos gehen an höchstens " + VERTEILER_SPRACHE_MAX + " Empfänger.";
  if (empfaenger.length > VERTEILER_MAX) throw "Höchstens " + VERTEILER_MAX + " Empfänger.";
  if (aktuelleStunde() < hoechsteStunde() - 1) throw "Die Uhr dieses Handys wurde zurückgestellt. Bitte die Uhrzeit prüfen (automatisch stellen).";
  const w = hoechsteStunde();
  const s = await stundenGeheimnis(w);
  if (!s) throw keinSchluesselJetzt();
  const textBytes = spr ? verbinden(new Uint8Array([0, 0x53]), window.sprache.ausText(text))
    : foto ? verbinden(text2b(foto.text), new Uint8Array([0, 0x46, foto.kenn]), foto.bytes) : text2b(text);
  if (spr && textBytes.length > SPRACHE_ROH) throw "Sprachnachricht zu lang.";
  if (foto && textBytes.length > FOTO_CHAT_ROH) throw "Foto zu groß.";
  if (!spr && !foto && textBytes.length > VERTEILER_TEXT_MAX) throw "Nachricht zu lang (höchstens " + VERTEILER_TEXT_MAX + " Zeichen).";
  const einmal = await crypto.subtle.generateKey(ECDH, false, ["deriveBits"]);
  const einmalRoh = new Uint8Array(await crypto.subtle.exportKey("raw", einmal.publicKey));
  const kopf = verbinden(new Uint8Array([FORMAT_V, w >> 8, w & 255]), einmalRoh);
  const cek = zufall(32), iv = zufall(IV_LAENGE);
  const sigRoh = vonB64u(ich.sig);
  const cekSchluessel = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const rest = verbinden(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: kopf }, cekSchluessel,
    verbinden(await fingerabdruck(sigRoh), textBytes))));
  const textHash = await sha256(textBytes);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
  const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(sigRoh), d }, ECDSA, false, ["sign"]);
  let pqAn = 0;
  const platz = async (enc) => {
    const empfRoh = vonB64u(enc);
    const empfPub = await crypto.subtle.importKey("raw", empfRoh, ECDH, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: empfPub }, einmal.privateKey, 256));
    const pqP = enc !== ich.enc && window.codecPQ ? await window.codecPQ.pFuer(pqKontakt(enc), w).catch(() => null) : null;
    if (pqP) pqAn++;
    const kek = await kekAbleiten(z, s, kopf, empfRoh, pqP);
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv,
      verbinden(text2b("QRK4 sig"), kopf, empfRoh, textHash)));
    const verpackt = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: new Uint8Array(IV_LAENGE) }, kek, verbinden(cek, sig)));
    return verbinden(await marke(s, empfRoh, einmalRoh), verpackt);
  };
  const plaetze = [];
  for (const e of empfaenger) plaetze.push(await platz(e.enc));
  const selbstCode = PRAEFIX + b64u(verbinden(kopf, await platz(ich.enc), rest));
  if (sendePQ.size > 50) sendePQ.clear();
  sendePQ.set(selbstCode, [pqAn, empfaenger.length]);
  cek.fill(0);
  const paket = verbinden(kopf, new Uint8Array([empfaenger.length >> 8, empfaenger.length & 255]), ...plaetze, rest);
  const an = empfaenger.map((e) => { const k = (e.kur || "").slice(0, KURIER_KUERZEL); return k.length === KURIER_KUERZEL ? k : "-".repeat(KURIER_KUERZEL); }).join("");
  await geraetNrFuellen();
  const dn = empfaenger.map((e) => geraetNrCache.get(e.enc) || "-".repeat(8)).join("");
  return { paket, an, d: dn, selbstCode, stunde: w, anzahl: empfaenger.length, spr, foto: !!foto };
}
async function verteilerTeile(v) {
  const b64 = b64u(v.paket), ganz = VERTEILER_PRAEFIX + b64 + KURIER_TRENNER + v.an + (v.d ? "|D" + v.d : "");
  if (ganz.length <= VERTEILER_EIN_CODE) return { film: false, ganz };
  const sha = b2hex(await sha256(v.paket)), stuecke = [];
  const st = v.spr || v.foto ? TEIL_LANG : VFILM_STUECK;
  for (let q = 0; q < b64.length; q += st) stuecke.push(b64.slice(q, q + st));
  const n = stuecke.length + 1, id = sha.slice(0, 4);
  const teile = ["QRF." + id + ".0/" + n + "." + JSON.stringify(Object.assign({ art: "verteiler", sha, bytes: v.paket.length, an: v.an }, v.d ? { d: v.d } : {}))];
  stuecke.forEach((st, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + n + "." + st));
  return { film: true, teile };
}
async function verteilerZeigen(v) {
  const z = await verteilerTeile(v);
  if (!z.film) { codeZeigen(z.ganz, "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen); return; }
  qrTagSetzen(qrStandard());
  teileStopp("#qr-voll-leinwand");
  teilePunkte("#qr-voll-teile", 0, 1);
  let i = 0;
  const typ = filmTyp(z.teile);
  const schritt = () => { qrZeichnen(z.teile[i], "#qr-voll-leinwand", typ); teilePunkte("#qr-voll-teile", i, z.teile.length); i = (i + 1) % z.teile.length; };
  schritt();
  teilUhren["#qr-voll-leinwand"] = setInterval(schritt, VFILM_TAKT);
  window.verteilerFilm = z.teile;
  setTimeout(() => { $("#qr-voll-info").textContent = "Film · " + z.teile.length + " Codes – OFFK3Y-Kurier ruhig draufhalten · " + $("#qr-voll-info").textContent; }, 0);
}

$("#b-kon-uebergeben").onclick = async () => {
  const liste = kontakte.filter((k) => k.kurAdr && k.kurPub).map((k) => ({ n: k.name, a: k.kurAdr, p: k.kurPub, g: kontaktCodeVon(k) }));
  if (!liste.length) return;
  const roh = text2b(JSON.stringify(liste)), b64 = b64u(roh), sha = b2hex(await sha256(roh)), stuecke = [];
  for (let q = 0; q < b64.length; q += VFILM_STUECK) stuecke.push(b64.slice(q, q + VFILM_STUECK));
  const n = stuecke.length + 1, id = sha.slice(0, 4);
  const teile = ["QRF." + id + ".0/" + n + "." + JSON.stringify({ art: "kontakte", sha, bytes: roh.length })];
  stuecke.forEach((st, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + n + "." + st));
  qrVollAuf();
  $("#qr-voll .mein-kopf h2").textContent = "Kontakte übergeben";
  qrTagSetzen(qrStandard());
  teileStopp("#qr-voll-leinwand");
  teilePunkte("#qr-voll-teile", 0, 1);
  let i = 0;
  const typ = filmTyp(teile);
  const schritt = () => { qrZeichnen(teile[i], "#qr-voll-leinwand", typ); teilePunkte("#qr-voll-teile", i, teile.length); i = (i + 1) % teile.length; };
  schritt();
  teilUhren["#qr-voll-leinwand"] = setInterval(schritt, VFILM_TAKT);
  const fehlen = kontakte.length - liste.length;
  $("#qr-voll-an").textContent = liste.length + (liste.length === 1 ? " Kontakt" : " Kontakte") + (fehlen > 0 ? " (" + fehlen + " nur offline erreichbar – deren Kontakt-Code einmal neu scannen)" : "");
  $("#qr-voll-info").textContent = "Im OFFK3Y-Kurier bei Chats das Plus gedrückt halten und diesen Film ruhig abfilmen. Geht nur, wenn dieses Gerät mit dem OFFK3Y-Kurier verbunden ist.";
};

function namenListe(namen) {
  return namen.length < 2 ? (namen[0] || "") : namen.slice(0, -1).join(", ") + " und " + namen[namen.length - 1];
}
let qrVollScroll = 0, qrVollDaten = null;
function qrVollAuf() {
  qrVollScroll = window.pageYOffset;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  $("#qr-voll").classList.remove("weg");
  document.body.classList.add("qr-voll-an");
}
function qrVollZu() {
  if ($("#qr-voll").classList.contains("weg")) return;
  $("#qr-voll .mein-kopf h2").textContent = "Codec-Nachricht";
  $("#qr-voll").classList.add("weg");
  $("#qr-voll").classList.remove("eigen");
  document.body.classList.remove("qr-voll-an");
  qrLoeschen("#qr-voll-leinwand");
  $("#qr-voll-info").textContent = ""; $("#qr-voll-an").textContent = "";
  if (qrVollDaten) qrVollDaten.text = "";
  qrVollDaten = null;
  window.scrollTo(0, qrVollScroll);
}
$("#b-qr-voll-zu").onclick = () => {
  qrVollZu();
  if (plusSchreiben && plusSchreiben.oeff) { plusSchreiben = false; reiter("oeff"); window.scrollTo(0, 0); return; }
  if (plusSchreiben) {
    const z = plusSchreiben; plusSchreiben = false; reiter("verl");
    if (z.enc && kontakte.some((c) => c.enc === z.enc)) verlaufKontaktZeigen(z.enc); else window.scrollTo(0, 0);
  }
};

let strom = null;
let scanAktiv = false;
let scanZweck = null;

let kameraStartet = false;
const KAMERA_MERK = "qrk_hauptkamera2";
let kameraInfo = "";
async function hauptRueckKamera() {
  kameraInfo = "";
  try {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return null;
    const alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.label);
    const fm = (d) => { try { return (d.getCapabilities && d.getCapabilities().facingMode) || []; } catch (x) { return []; } };
    const hinten = alle.filter((d) => fm(d).includes("environment") || (!fm(d).includes("user") && /back|rück|rueck|hinten|environment|rear/i.test(d.label)));
    if (hinten.length < 2) return null;
    const null0 = hinten.find((d) => /camera2 0\b/.test(d.label));
    if (null0) { try { localStorage.setItem(KAMERA_MERK, JSON.stringify(null0.deviceId)); } catch (x) {   } kameraInfo = hinten.length + " Rückkameras"; return null0.deviceId; }
    let merk = null; try { merk = JSON.parse(localStorage.getItem(KAMERA_MERK) || "null"); } catch (x) { merk = null; }
    if (merk && hinten.some((d) => d.deviceId === merk)) { kameraInfo = hinten.length + " Rückkameras"; return merk; }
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
    try { localStorage.setItem(KAMERA_MERK, JSON.stringify(hinten[0].deviceId)); } catch (x) {   }
    kameraInfo = hinten.length + " Rückkameras";
    protokoll("Kamera-Wahl: " + hinten.map((d) => d.label + " " + Math.round(px[d.deviceId] / 1e5) / 10 + " MP").join(" | "));
    return hinten[0].deviceId;
  } catch (x) { return null; }
}
async function kameraHolen(nr) {
  protokoll("Kamera " + nr + ": anfordern (Fokus " + document.hasFocus() + ")");
  const groesse = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const haupt = await hauptRueckKamera();
  let st;
  try { st = await navigator.mediaDevices.getUserMedia({ video: Object.assign(haupt ? { deviceId: { exact: haupt } } : { facingMode: "environment" }, groesse), audio: false }); }
  catch (x) {
    if (!haupt || (x && x.name === "NotAllowedError")) throw x;
    protokoll("Kamera " + nr + ": feste Kamera geht nicht (" + (x && x.name) + ") - normale Rückkamera");
    try { localStorage.removeItem(KAMERA_MERK); } catch (y) {   }
    st = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: "environment" }, groesse), audio: false });
  }
  if (!haupt) {
    const id = await hauptRueckKamera(), sp0 = st.getVideoTracks()[0], jetzt = sp0 && sp0.getSettings ? sp0.getSettings().deviceId : "";
    if (id && id !== jetzt) {
      st.getTracks().forEach((s) => s.stop());
      try { st = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ deviceId: { exact: id } }, groesse), audio: false }); }
      catch (x) { st = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: "environment" }, groesse), audio: false }); }
    }
  }
  { const lab = (st.getVideoTracks()[0] || {}).label || "?"; protokoll("Kamera " + nr + ": " + lab);
    const mk = document.getElementById("m-kamera"); if (mk) mk.textContent = lab + (kameraInfo ? " (" + kameraInfo + ")" : ""); }
  const spur = st.getVideoTracks()[0], t0 = Date.now();
  protokoll("Kamera " + nr + ": Strom da, Spur " + (spur ? spur.readyState + (spur.muted ? " STUMM" : " aktiv") : "keine") + " (Fokus " + document.hasFocus() + ")");
  if (spur) {
    spur.onmute = () => protokoll("Kamera " + nr + ": STUMM nach " + (Date.now() - t0) + " ms (Fokus " + document.hasFocus() + ")");
    spur.onunmute = () => protokoll("Kamera " + nr + ": frei nach " + (Date.now() - t0) + " ms");
    spur.onended = () => protokoll("Kamera " + nr + ": beendet nach " + (Date.now() - t0) + " ms");
  }
  return st;
}
let bildWach = null;
async function bildWachAn() {
  try {
    if (bildWach || !navigator.wakeLock || document.visibilityState !== "visible") return;
    bildWach = await navigator.wakeLock.request("screen");
    bildWach.addEventListener("release", () => { bildWach = null; });
  } catch (x) { bildWach = null; }
}
function bildWachAus() { try { if (bildWach) bildWach.release(); } catch (x) {   } bildWach = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && strom) bildWachAn(); });
let kameraStartNr = 0;
var kameraStartZeit = 0;
async function kameraStart(zweck) {
  if (kameraStartet || scanAktiv) { protokoll("Kamera: zweiter Start ignoriert (Geister-Tipp)"); return; }
  kameraStartet = true;
  kameraStartZeit = Date.now();
  const nr = ++kameraStartNr;
  if (strom) { strom.getTracks().forEach((s) => s.stop()); strom = null; }
  const fehlerFeld = zweck === "kontakt" ? "#f-kon" : "#f-ent";
  $(fehlerFeld).textContent = "";
  const abgebrochen = () => nr !== kameraStartNr || !kameraStartet;
  zxingLaden();
  scanZaehler = { n: 0, ms: 0 };
  try {
    const st = await kameraHolen(String(nr));
    if (abgebrochen()) { st.getTracks().forEach((s) => s.stop()); protokoll("Kamera " + nr + ": Start abgebrochen, beendet"); return; }
    strom = st;
    bildWachAn();
  } catch (x) {
    if (abgebrochen()) return;
    kameraStartet = false;
    const n = x && x.name;
    protokoll("Kamera " + nr + ": Fehler " + n + " " + ((x && x.message) || ""));
    zurueckNachKamera();
    if (n !== "NotAllowedError" && n !== "SecurityError") {
      hinweisFenster("Kamera", n === "NotReadableError" || n === "AbortError" ? "Kamera ist gerade belegt – andere Kamera-App schließen und nochmal tippen."
        : n === "NotFoundError" || n === "OverconstrainedError" ? "Keine passende Kamera gefunden." : "Die Kamera ließ sich nicht starten – bitte nochmal tippen.", "fehler");
    }
    return;
  }
  scanZweck = zweck;
  $("#kamera-zweck").textContent = scanHinweis(zweck);
  $("#kamera-zweck").classList.remove("warnung");
  schwerStopp(); schwerStart();
  setTimeout(scanUntenMessen, 0);
  const v = videoNeu(nr);
  v.srcObject = strom;
  $("#scan-start").classList.add("weg");
  
  $("#kamera-box").classList.remove("weg");
  scanAktiv = true;
  kameraStartet = false;
  zoomErkunden();
  v.play().catch(() => {});
  requestAnimationFrame(scanSchritt);
  stummWaechter(nr);
  setTimeout(() => kameraMessen(zweck), 1500);
  setTimeout(() => kameraMessen(zweck), 5000);
}
function stummWaechter(nr) {
  let versuche = 0, stummSeit = null, arbeitet = false;
  const aktuell = () => scanAktiv && nr === kameraStartNr;
  const takt = setInterval(async () => {
    if (!aktuell()) { clearInterval(takt); return; }
    if (arbeitet) return;
    const s = strom && strom.getVideoTracks()[0], v = $("#video");
    if (s && !s.muted && v.readyState >= 2 && v.videoWidth > 0) { clearInterval(takt); return; }
    if (!s || !s.muted) { stummSeit = null; return; }
    if (!stummSeit) stummSeit = Date.now();
    if (Date.now() - stummSeit < 2500) return;
    if (versuche >= 3) {
      clearInterval(takt);
      protokoll("Kamera " + nr + ": nach 3 Neuanforderungen weiter stumm - iOS blockiert");
      $("#kamera-zweck").textContent = "iOS blockiert die Kamera – bitte das iPhone einmal neu starten.";
      $("#kamera-zweck").classList.add("warnung");
      return;
    }
    versuche++; arbeitet = true;
    protokoll("Kamera " + nr + ": " + Math.round((Date.now() - stummSeit) / 100) / 10 + " s stumm -> neu anfordern (" + versuche + "/3)");
    try {
      if (strom) strom.getTracks().forEach((t2) => t2.stop());
      strom = null;
      await warte(300);
      const st = await kameraHolen(nr + "." + versuche);
      if (!aktuell()) { st.getTracks().forEach((t2) => t2.stop()); arbeitet = false; return; }
      strom = st;
      zoomErkunden();
      const v2 = videoNeu(nr + "." + versuche);
      v2.srcObject = strom;
      v2.play().catch(() => {});
    } catch (x) { protokoll("Kamera " + nr + ": Neuanforderung fehlgeschlagen (" + (x.name || x) + ")"); }
    stummSeit = null; arbeitet = false;
  }, 500);
}
function videoNeu(nr) {
  const alt = $("#video");
  const v = document.createElement("video");
  v.id = "video";
  v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true;
  v.setAttribute("muted", ""); v.setAttribute("autoplay", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
  const t0 = Date.now();
  for (const ev of ["loadedmetadata", "canplay", "playing", "suspend", "stalled", "waiting", "emptied", "error"]) {
    v.addEventListener(ev, () => protokoll("Video " + nr + ": " + ev + " nach " + (Date.now() - t0) + " ms (Zustand " + v.readyState + ", " + v.videoWidth + "x" + v.videoHeight + ")"));
  }
  if (alt) { try { alt.pause(); alt.srcObject = null; } catch (x) {   } alt.replaceWith(v); }
  return v;
}
function kameraMessen(zweck) {
  try {
    if (!scanAktiv || scanZweck !== zweck) return;
    const v = $("#video"), s = strom && strom.getVideoTracks()[0], e = s && s.getSettings ? s.getSettings() : {};
    let hell = "?";
    if (v.videoWidth) {
      const c = document.createElement("canvas"); c.width = 16; c.height = 16;
      const g = c.getContext("2d");
      if (g) { g.drawImage(v, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2]; hell = Math.round(sum / (16 * 16 * 3)); }
      c.width = c.height = 0;
    }
    const r = v.getBoundingClientRect(), cs = getComputedStyle(v);
    const kette = (el) => { const s = getComputedStyle(el); return s.display + "/" + s.visibility + "/" + s.opacity; };
    const kb = $("#kamera-box"), kr = kb.getBoundingClientRect();
    protokoll("KAMERA-ORT: Kasten " + kette(kb) + " bei " + Math.round(kr.top) + " (" + Math.round(kr.width) + "x" + Math.round(kr.height) + "), Seite " +
      kette($("#s-haupt")) + ", gescrollt " + Math.round(window.pageYOffset) + ", Fenster " + window.innerWidth + "x" + window.innerHeight +
      ", Video im DOM " + document.body.contains(v) + ", Lesen " + ($("#t-ent").classList.contains("weg") ? "zu" : "offen"));
    const oben = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const name = (el) => el ? el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "") : "nichts";
    protokoll("KAMERA-MESSUNG " + zweck + ": Spur " + (s ? s.readyState + (s.muted ? " stumm" : "") + (s.enabled ? "" : " aus") : "keine") +
      ", Kamera " + (e.width || "?") + "x" + (e.height || "?") + ", Video " + v.readyState + "/" + v.videoWidth + "x" + v.videoHeight +
      (v.paused ? " pausiert" : " läuft") + ", Helligkeit " + hell + ", Kasten " + Math.round(r.width) + "x" + Math.round(r.height) + " bei " + Math.round(r.top) +
      ", sichtbar " + cs.visibility + "/" + cs.opacity + ", oben liegt " + name(oben));
  } catch (x) { protokoll("KAMERA-MESSUNG Fehler " + (x.message || x)); }
}
var zoomKann = null, zoomJetzt = 1;
function zoomZeigen() { $("#zoom-wert").textContent = (Math.round(zoomJetzt * 10) / 10).toFixed(1).replace(".", ",") + "×"; }
function zoomErkunden() {
  zoomKann = null;
  try {
    const spur = strom && strom.getVideoTracks ? strom.getVideoTracks()[0] : null;
    const kann = spur && spur.getCapabilities ? spur.getCapabilities() || {} : {};
    zoomKann = kann.zoom && kann.zoom.max > kann.zoom.min ? kann.zoom : null;
    if (zoomKann) { const jetzt = spur.getSettings ? spur.getSettings() : {}; zoomJetzt = jetzt.zoom || zoomKann.min || 1; zoomZeigen(); }
  } catch (x) { zoomKann = null; }
  $("#zoom-leiste").classList.toggle("weg", !zoomKann);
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
function kameraStop() {
  teilSammlung = null; teilFertig = {};
  scanAktiv = false;
  zoomKann = null; $("#zoom-leiste").classList.add("weg");
  scanPruefung = false; scanLetzter = { text: "", zeit: 0 }; clearTimeout(kameraWarnZeit); clearTimeout(schwerUhr);
  kameraStartet = false;
  kameraStartNr++;
  if (strom) { strom.getTracks().forEach((t) => t.stop()); strom = null; }
  bildWachAus();
  try { $("#video").pause(); } catch (x) {   }
  $("#video").srcObject = null;
  $("#kamera-box").classList.add("weg");
  $("#scan-start").classList.remove("weg");
  $("#kon-liste-block").classList.remove("weg");
}
function codeAusBild(quelle, breite, hoehe, maxSeite, versuche, mitte) {
  let sx = 0, sy = 0, sw = breite, sh = hoehe;
  if (mitte) { const s = Math.min(breite, hoehe); sx = (breite - s) / 2; sy = (hoehe - s) / 2; sw = sh = s; }
  const f = Math.min(1, maxSeite / Math.max(sw, sh));
  const w = Math.round(sw * f), h = Math.round(sh * f);
  const c = $("#leinwand");
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(quelle, sx, sy, sw, sh, 0, 0, w, h);
  const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: qrTag ? versuche : "invertFirst" });
  return r ? r.data : null;
}
var scanRunde = 0;
var zxingZustand = "aus";
var zxingVersprechen = null;
function zxingLaden() {
  if (zxingVersprechen) return zxingVersprechen;
  zxingZustand = "laedt";
  const skript = (src) => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src)); document.head.appendChild(s); });
  zxingVersprechen = (async () => {
    try {
      const t0 = Date.now();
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
      protokoll("Scanner: ZXing bereit (" + (Date.now() - t0) + " ms)");
    } catch (x) {
      zxingZustand = "kaputt";
      protokoll("Scanner: ZXing geht nicht (" + (x && x.message || x) + ") -> jsQR");
    }
  })();
  return zxingVersprechen;
}
async function zxingLesen(quelle, breite, hoehe, maxSeite, mitte, gruendlich = true) {
  let sx = 0, sy = 0, sw = breite, sh = hoehe;
  if (mitte) { const s = Math.min(breite, hoehe); sx = (breite - s) / 2; sy = (hoehe - s) / 2; sw = sh = s; }
  const f = Math.min(1, maxSeite / Math.max(sw, sh));
  const w = Math.round(sw * f), h = Math.round(sh * f);
  const c = $("#leinwand");
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(quelle, sx, sy, sw, sh, 0, 0, w, h);
  if (!qrTag) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
  const r = await ZXingWASM.readBarcodes(g.getImageData(0, 0, w, h), { formats: ["QRCode"], tryHarder: gruendlich, maxNumberOfSymbols: 1 });
  return r && r.length && r[0].isValid !== false ? r[0].text : null;
}
var scanLaeuft = false, scanZaehler = { n: 0, ms: 0 };
async function scanSchritt() {
  if (!scanAktiv) return;
  if (scanLaeuft) { requestAnimationFrame(scanSchritt); return; }
  const v = $("#video");
  if (v.readyState >= 2 && v.videoWidth && !scanPruefung) {
    scanLaeuft = true;
    const runde = scanRunde++;
    const gruendlich = runde % 3 === 2;
    const mitte = !gruendlich || (runde % 6) === 2, t0 = performance.now();
    let text = null;
    try {
      if (zxingZustand === "bereit") text = await zxingLesen(v, v.videoWidth, v.videoHeight, gruendlich ? (mitte ? 1280 : 1100) : 1024, mitte, gruendlich);
      else text = mitte ? codeAusBild(v, v.videoWidth, v.videoHeight, gruendlich ? 1100 : 1024, "dontInvert", true) : codeAusBild(v, v.videoWidth, v.videoHeight, 900, "dontInvert");
    } catch (x) { text = null; }
    scanZaehler.n++; scanZaehler.ms += performance.now() - t0;
    scanLaeuft = false;
    if (text && scanAktiv) scanTextVerarbeiten(qrPack.auspacken(text));
  }
  if (scanAktiv) requestAnimationFrame(scanSchritt);
}

const HUELLE_START = 20750;
async function encPrivat() {
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.encPriv));
  return crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.enc)), d }, ECDH, false, ["deriveBits"]);
}
async function huelleWeiter(k) {
  const h = await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", h, text2b("OFFK3Y H2 weiter")));
}
async function huelleTag(c, tag, privat) {
  const z = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", vonB64u(c.enc), ECDH, false, []) }, privat, 256);
  const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveBits"]);
  let k = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: text2b("OFFK3Y H2"), info: text2b("start") }, basis, 256));
  for (let d = HUELLE_START; d < tag; d++) k = await huelleWeiter(k);
  return k;
}
const BRIEF_SIEGEL = "BK_lOud5XoFA4_lu-w4lHmCJd7diHeNYSf3zT0Fs8wj6S_72lK1XSiw668oQAbB5JMuUYYmE3vFibQ9xd1PFdbE", BRIEF_TAG0 = 20760;
async function sbUebernehmen(liste) {
  if (!Array.isArray(liste) || !verlauf) return false;
  let k = null;
  try { k = await crypto.subtle.importKey("raw", vonB64u(BRIEF_SIEGEL), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]); } catch (x) { return false; }
  const bekannt = new Set((verlauf.sb || []).map((x) => x.a + "|" + x.i + "|" + x.p)), neu = [];
  for (const e of liste.slice(0, 200)) {
    if (!Array.isArray(e) || !/^[0-9a-f]{32}$/.test(e[0] || "") || !/^[0-9a-f]{16}$/.test(e[1] || "") || typeof e[2] !== "string" || typeof e[3] !== "string") continue;
    let ok = bekannt.has(e[0] + "|" + e[1] + "|" + e[2]);
    if (!ok) { try { ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, vonB64u(e[3]), verbinden(text2b("SB1"), hex2b(e[1]), vonB64u(e[2]))); } catch (x) { ok = false; } }
    if (ok) neu.push({ a: e[0], i: e[1], p: e[2], h: e[4] === 1 ? 1 : 0 });
  }
  if (JSON.stringify(neu) === JSON.stringify(verlauf.sb || [])) return false;
  verlauf.sb = neu; return true;
}
async function briefTag(e, tag, privat) {
  const z = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", vonB64u(e.p), ECDH, false, []) }, privat, 256);
  const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveBits"]);
  let k = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: text2b("OFFK3Y SB1"), info: text2b("G|" + e.i) }, basis, 256));
  for (let d = BRIEF_TAG0; d < tag; d++) k = await huelleWeiter(k);
  return k;
}
async function huelleAnhang(empf) {
  try {
    if (!ich || !ich.kurPub || !kZugang || !tresor || !tresor.ich) return "";
    const tag = Math.floor(Date.now() / 86400000), privat = await encPrivat(), h = [];
    if (tag >= HUELLE_START) for (const c of empf || []) if (c && c.enc && /^[0-9a-f]{32}$/.test(c.kurAdr || "")) h.push([c.kurAdr, tag, b64u(await huelleTag(c, tag, privat))]);
    for (const e of ((verlauf && verlauf.sb) || []).filter((x) => !x.h).slice(0, 20)) {
      try { h.push([e.a, tag, b64u(await briefTag(e, tag, privat))]); } catch (x) {   }
    }
    const abg = verlauf && verlauf.abg && typeof verlauf.abg.q === "string" ? verlauf.abg : null;
    if (!h.length && !abg) return "";
    const z = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", hex2b(ich.kurPub), ECDH, false, []) }, privat, 256);
    const basis = await crypto.subtle.importKey("raw", z, "HKDF", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: text2b("OFFK3Y KG1"), info: text2b("geraet->kurier") }, basis, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const iv = zufall(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, text2b(JSON.stringify(Object.assign(abg ? { h, q: abg.q, a: abg.a } : { h }, { b: BUILD_NR })))));
    return "|R" + b64u(verbinden(iv, ct));
  } catch (x) { return ""; }
}
function kurierAnhang(empf) {
  const teile = empf.map((e) => (e.kur || "").slice(0, KURIER_KUERZEL)).filter((x) => x.length === KURIER_KUERZEL);
  const nr = empf.map((e) => geraetNrCache.get(e.enc)).filter(Boolean);
  return (teile.length ? KURIER_TRENNER + teile.join("") : "") + (nr.length ? GERAET_TRENNER + nr.join("") : "");
}
const GERAET_TRENNER = "|D";
const geraetNrCache = new Map();
async function geraetNrFuellen() {
  for (const c of kontakte || []) {
    if (!c || !c.enc || !c.sig || geraetNrCache.has(c.enc)) continue;
    try { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", verbinden(text2b("QRKG"), vonB64u(c.enc), vonB64u(c.sig)))); geraetNrCache.set(c.enc, b2hex(h.slice(0, 4))); }
    catch (x) {   }
  }
}
setInterval(() => { if (typeof kontakte !== "undefined" && kontakte && kontakte.length) geraetNrFuellen(); }, 2000);
var schwerUhr = null;
function schwerStart() {
  clearTimeout(schwerUhr);
  schwerUhr = setTimeout(() => {
    if (!scanAktiv) return;
    const h = $("#kamera-zweck");
    h.classList.remove("warnung"); h.classList.add("schwer");
    h.textContent = "Code schwer scannbar – bitte Tag-/Nacht-Modus testen";
  }, 5000);
}
function schwerStopp() { clearTimeout(schwerUhr); schwerUhr = null; $("#kamera-zweck").classList.remove("schwer"); }
function scanHinweis(zweck) {
  return zweck === "kurier" ? "Code deines OFFK3Y-Kurier-Handys vorhalten"
    : zweck === "kontakt" ? "Kontakt-Code vorhalten"
    : zweck === "alles" ? "Code einfach vorhalten" : "Nachricht vorhalten";
}
var scanLetzterGanz = { text: "", zeit: 0 };
function scanTextVerarbeiten(text) {
  if (text === scanLetzter.text && Date.now() - scanLetzter.zeit < 3000) return;
  scanLetzter = { text, zeit: Date.now() };
  schwerStopp();
  if (text.startsWith(TEIL_PRAEFIX)) {
    const t = teilAufnehmen(text);
    if (!t) return;
    if (!t.fertig) { const z = $("#kamera-zweck"); clearTimeout(kameraWarnZeit); z.classList.remove("warnung"); if (z.textContent !== t.info) z.textContent = t.info; schwerStart(); return; }
    text = t.fertig;
    if (text === scanLetzterGanz.text && Date.now() - scanLetzterGanz.zeit < 3000) return;
    scanLetzterGanz = { text, zeit: Date.now() };
  }
  const zweck = scanZweck;
  if (zweck === "kurier") { kurierCodeGefunden(text); return; }
  if (text.startsWith(OEFF_PRAEFIX)) {
    if (zweck === "kontakt") { kameraWarnung("Das ist ein öffentlicher Beitrag – den bei „Chats“ mit dem runden Scan-Knopf scannen."); return; }
    scanPruefung = true;
    oeffEntschluesseln(text).then((r) => {
      scanPruefung = false;
      if (!scanAktiv) return;
      kameraStop(); zurueckNachKamera();
      const eigen = verlauf && Array.isArray(verlauf.oeff) ? verlauf.oeff.find((x) => x.ich && oeffBasis(x.code) === oeffBasis(text)) : null;
      if (eigen) {
        oeffFensterZeigen(r);
        const tag = new Date(eigen.t).toDateString() === new Date().toDateString() ? "heute" : "gestern";
        $("#oeff-von").textContent = "Dein Beitrag von " + tag + " um " + uhrzeitText(eigen.t) + " Uhr";
        $("#oeff-von").classList.remove("warnung");
        return;
      }
      oeffFensterZeigen(r);
      oeffMerken({ ich: !!r.selbst, von: r.geprueft && !r.selbst ? r.absender : null, text: r.text, code: text, w: oeffStunde(text) });
    }).catch((x) => { scanPruefung = false; kameraWarnung(fehlerText(x)); });
    return;
  }
  if (text.startsWith(KONTAKT_UMSCHLAG + "|")) {
    if (zweck === "nachricht") { kameraWarnung("Das ist ein Kontakt – den unter „Kontakte“ mit dem Plus scannen."); return; }
    scanPruefung = true;
    let kurierName = "";
    vomKurier(text).then(async (o) => {
      const c = o && Array.isArray(o.k) && o.k[0] && typeof o.k[0].c === "string" ? o.k[0].c : "";
      if (!c.startsWith(KONTAKT_PRAEFIX2)) throw "Falsches OFFK3Y-Gerät: Diesen Code kann nur das OFFK3Y-Gerät lesen, das zu dem OFFK3Y-Kurier gehört, der ihn gerade zeigt. Ist es doch das richtige Gerät, sind Gerät und Kurier nicht mehr verbunden: „OFFK3Y“ → Ich → „OFFK3Y-Kurier neu verbinden“.";
      if (o.__alt) throw "Dieser Kontakt kommt von einem früheren OFFK3Y-Kurier – zur Sicherheit nicht übernommen. Den Kontakt-Code direkt am OFFK3Y-Gerät des anderen scannen oder im aktuellen OFFK3Y-Kurier zeigen.";
      kurierName = typeof o.k[0].n === "string" ? o.k[0].n.trim().slice(0, 40) : "";
      return (await kontaktVorpruefen(c, true)) ? c : "";
    }).then((c) => {
      scanPruefung = false;
      if (!c || !scanAktiv || scanZweck !== zweck) return;
      kameraStop();
      $("#kon-liste-block").classList.add("weg"); reiterNur("kon"); kontaktGefunden(c, kurierName);
    }).catch((x) => { scanPruefung = false; kameraWarnung(fehlerText(x)); });
    return;
  }
  if (text.startsWith("OKSA1.") && window.codecShop) { window.codecShop.gescannt(text); return; }
  if (text.startsWith("OKST2.") && window.codecShop) { window.codecShop.statusGescannt(text); return; }
  if (text.startsWith("OKADM1.") && window.codecShop) { window.codecShop.adminGescannt(text); return; }
  const art = text.startsWith(PRAEFIX) ? "nachricht"
    : text.startsWith(KONTAKT_PRAEFIX2) ? "kontakt" : null;
  if (art && (zweck === art || zweck === "alles")) {
    scanPruefung = true;
    (art === "nachricht" ? nachrichtVorpruefen(text) : kontaktVorpruefen(text)).then((ok) => {
      scanPruefung = false;
      if (!ok || !scanAktiv || scanZweck !== zweck) return;
      protokoll("Scanner: erkannt nach " + scanZaehler.n + " Bildern (" + (zxingZustand === "bereit" ? "ZXing" : "jsQR") + ", Ø " + Math.round(scanZaehler.ms / Math.max(1, scanZaehler.n)) + " ms)");
      kameraStop();
      if (art === "nachricht") { reiterNur("ent"); codeGefunden(text); }
      else { $("#kon-liste-block").classList.add("weg"); reiterNur("kon"); kontaktGefunden(text); }
    });
    return;
  }
  const warnung = kameraWarnung;
  if (zweck === "nachricht" && text.startsWith(KONTAKT_PRAEFIX2)) warnung("Das ist ein Kontakt-Code – den unter „Kontakte“ scannen.");
  else if (zweck === "kontakt" && text.startsWith(PRAEFIX)) warnung("Das ist eine Nachricht – die bei „Chats“ mit dem runden Scan-Knopf scannen.");
  else if (text.startsWith("QRK1.")) warnung("Alter Code aus der Gruppen-Version – bitte neu erstellen lassen.");
  else if (text.startsWith(KURIER_PRAEFIX)) warnung("Das ist ein OFFK3Y-Kurier-Code – für Kontakte den Code aus dem OFFK3Y-Gerät des anderen scannen.");
  else if (!text.startsWith(PRAEFIX) && !text.startsWith(KONTAKT_PRAEFIX2)) warnung("Das ist kein OFFK3Y-Code.");
}
$("#b-kamera").onclick = () => kameraStart("nachricht");
var scanPruefung = false, scanLetzter = { text: "", zeit: 0 }, kameraWarnZeit = null;
function kameraWarnung(t) {
  const z = $("#kamera-zweck");
  z.textContent = t;
  z.classList.remove("warnung"); void z.offsetWidth; z.classList.add("warnung");
  clearTimeout(kameraWarnZeit);
  kameraWarnZeit = setTimeout(() => {
    if (!scanAktiv) return;
    z.classList.remove("warnung");
    z.textContent = scanHinweis(scanZweck);
  }, 3500);
}
async function nachrichtVorpruefen(text) {
  try {
    await aufraeumen();
    const t = zerlegen(text);
    const s = await stundenGeheimnis(t.stunde);
    if (!s) throw keinSchluesselText(t.stunde);
    if (!(await meinePlaetze(t, s)).length) throw "Diese Nachricht ist nicht für dich bestimmt.";
    await entschluesseln(t);
    return true;
  } catch (x) { kameraWarnung(fehlerText(x)); return false; }
}
async function kontaktVorpruefen(text, ueberKurier) {
  try {
    const k = await kontaktZerlegen(text);
    if (k.enc === ich.enc) throw "Das ist dein eigener Kontakt-Code.";
    const vorhanden = kontakte.find((x) => x.enc === k.enc);
    const neueAdresse = !ueberKurier && !!vorhanden && !!k.kurAdr && !!vorhanden.kurAdr && k.kurAdr !== vorhanden.kurAdr;
    if (vorhanden && !neueAdresse && !(k.kur && !vorhanden.kur) && !(k.kurAdr && !vorhanden.kurAdr)) throw "„" + vorhanden.name + "“ ist schon in deinen Kontakten.";
    return true;
  } catch (x) { kameraWarnung(fehlerText(x)); return false; }
}
$("#b-kamera-stop").onclick = () => { kameraStop(); zurueckNachKamera(); };
$("#b-kamera-logo").onclick = () => $("#b-kamera-stop").onclick();
function scanUntenMessen() {
  const p = $("#scan-unten");
  if (p && p.offsetHeight) $("#kamera-box").style.setProperty("--unten", p.offsetHeight + "px");
}
if (window.ResizeObserver) new ResizeObserver(scanUntenMessen).observe($("#scan-unten"));
window.addEventListener("resize", scanUntenMessen);

function zerlegen(text) {
  text = text.split("|")[0];
  let b;
  try { b = vonB64u(text.slice(PRAEFIX.length)); } catch (x) { throw "Code ist beschädigt."; }
  if (b.length && b[0] === FORMAT_V) {
    if (b.length < KOPF4_LAENGE + VPLATZ_LAENGE + IV_LAENGE + TAG_LAENGE + FP_LAENGE) throw "Code ist beschädigt.";
    const p = b.subarray(KOPF4_LAENGE, KOPF4_LAENGE + VPLATZ_LAENGE), ende = KOPF4_LAENGE + VPLATZ_LAENGE;
    return {
      format: FORMAT_V, kopf: b.subarray(0, KOPF4_LAENGE), stunde: (b[1] << 8) | b[2], einmal: b.subarray(3, KOPF4_LAENGE),
      plaetze: [{ marke: p.subarray(0, MARKE_LAENGE), verpackt: p.subarray(MARKE_LAENGE) }],
      kopfPlaetze: b.subarray(0, KOPF4_LAENGE),
      iv: b.subarray(ende, ende + IV_LAENGE), ct: b.subarray(ende + IV_LAENGE)
    };
  }
  if (b.length < KOPF_LAENGE || b[0] !== FORMAT_K) throw "Code ist beschädigt oder aus einer anderen Version.";
  const n = b[KOPF_LAENGE - 1];
  const plaetzeEnde = KOPF_LAENGE + n * PLATZ_LAENGE;
  if (n < 1 || n > MAX_EMPFAENGER || b.length < plaetzeEnde + IV_LAENGE + TAG_LAENGE + FP_LAENGE + SIG_LAENGE)
    throw "Code ist beschädigt.";
  const plaetze = [];
  for (let i = 0; i < n; i++) {
    const p = b.subarray(KOPF_LAENGE + i * PLATZ_LAENGE, KOPF_LAENGE + (i + 1) * PLATZ_LAENGE);
    plaetze.push({ marke: p.subarray(0, MARKE_LAENGE), verpackt: p.subarray(MARKE_LAENGE) });
  }
  return {
    format: FORMAT_K,
    kopf: b.subarray(0, KOPF_LAENGE),
    stunde: (b[1] << 8) | b[2],
    einmal: b.subarray(3, 68),
    plaetze,
    kopfPlaetze: b.subarray(0, plaetzeEnde),
    iv: b.subarray(plaetzeEnde, plaetzeEnde + IV_LAENGE),
    ct: b.subarray(plaetzeEnde + IV_LAENGE)
  };
}
async function meinePlaetze(t, s) {
  const m = await marke(s, vonB64u(ich.enc), t.einmal);
  return t.plaetze.filter((p) => gleich(p.marke, m));
}

async function codeGefunden(text) {
  const f = $("#f-ent");
  try {
    await aufraeumen();
    const t = zerlegen(text);
    t.roh = text;
    const s = await stundenGeheimnis(t.stunde);
    if (!s) throw keinSchluesselText(t.stunde);
    if (!(await meinePlaetze(t, s)).length) throw "Diese Nachricht ist nicht für dich bestimmt.";
    $("#scan-start").classList.add("weg");
    await lesenAnzeigen(t);
  } catch (x) {
    f.textContent = fehlerText(x);
  }
}

async function entschluesseln(t) {
  const s = await stundenGeheimnis(t.stunde);
  if (!s) throw keinSchluesselText(t.stunde);
  const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.encPriv));
  const meinRoh = vonB64u(ich.enc);
  const privat = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(meinRoh), d }, ECDH, false, ["deriveBits"]);
  const einmalPub = await crypto.subtle.importKey("raw", t.einmal, ECDH, false, []);
  const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: einmalPub }, privat, 256));
  let pqKand = [];
  try { if (window.codecPQ && window.codecPQ.bereit()) pqKand = await window.codecPQ.kandidaten(kontakte, t.stunde); } catch (x) { pqKand = []; }
  const keks = [];
  for (const c of pqKand) keks.push({ k: c.k, kek: await kekAbleiten(z, s, t.kopf, meinRoh, c.p) });
  keks.push({ k: null, kek: await kekAbleiten(z, s, t.kopf, meinRoh) });
  const plaetzeMein = await meinePlaetze(t, s);
  let cek = null, pqVon = null;
  aussen: for (const v of keks) for (const p of plaetzeMein) {
    try {
      cek = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(IV_LAENGE) }, v.kek, p.verpackt));
      pqVon = v.k; break aussen;
    } catch (x) {   }
  }
  if (!cek) throw "Diese Nachricht ist nicht für dich bestimmt.";
  let sig4 = null;
  if (t.format === FORMAT_V) { if (cek.length !== 96) throw "Code ist beschädigt."; sig4 = cek.slice(32); const c = cek.slice(0, 32); cek.fill(0); cek = c; }

  let innen;
  try {
    const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
    innen = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: t.iv, additionalData: t.kopfPlaetze }, k, t.ct));
  } catch (x) {
    throw "Code ist beschädigt oder wurde verändert.";
  } finally {
    cek.fill(0);
  }
  const fp = innen.subarray(0, FP_LAENGE);
  const unterschrift = sig4 || innen.subarray(FP_LAENGE, FP_LAENGE + SIG_LAENGE);
  let textBytes = innen.subarray(FP_LAENGE), kontaktBytes = null;
  if (!sig4) {
    const o = FP_LAENGE + SIG_LAENGE, n = (innen[o] << 8) | innen[o + 1];
    if (innen.length < o + 2 + n) throw "Code ist beschädigt.";
    kontaktBytes = innen.subarray(o + 2, o + 2 + n); textBytes = innen.subarray(o + 2 + n);
  }
  let text = textBytes[0] === 0 && textBytes[1] === 0x53 && window.sprache ? sprache.alsText(textBytes.subarray(2)) : null;
  if (text === null) {
    let fi = -1; for (let i = 0; i + 2 < textBytes.length; i++) if (textBytes[i] === 0 && textBytes[i + 1] === 0x46) { fi = i; break; }
    text = fi >= 0 && window.codecFoto ? window.codecFoto.zusammen(dekodierer.decode(textBytes.subarray(0, fi)), textBytes[fi + 2], textBytes.subarray(fi + 3)) : dekodierer.decode(textBytes);
  }
  const signiert = () => verbinden(text2b("QRK5 sig"), t.kopfPlaetze, kontaktBytes, textBytes);

  let absender = null;
  for (const k of [{ name: ich.name + " (du selbst)", sig: ich.sig }, ...kontakte]) {
    if (gleich(await fingerabdruck(vonB64u(k.sig)), fp)) { absender = k; break; }
  }
  if (!absender) {
    if (kontaktBytes && kontaktBytes.length && !sig4) {
      let neu = null;
      try { neu = await kontaktZerlegen(KONTAKT_PRAEFIX2 + b64u(kontaktBytes)); } catch (x) { neu = null; }
      if (neu && gleich(await fingerabdruck(vonB64u(neu.sig)), fp)) {
        const pubN = await crypto.subtle.importKey("raw", vonB64u(neu.sig), ECDSA, false, ["verify"]);
        if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pubN, unterschrift, signiert())))
          throw "ACHTUNG: Die Unterschrift ist ungültig – die Nachricht ist gefälscht oder verändert. Nicht angezeigt.";
        return { text, absender: null, geprueft: false, neuKontakt: neu };
      }
    }
    return { text, absender: null, geprueft: false };
  }
  const pub = await crypto.subtle.importKey("raw", vonB64u(absender.sig), ECDSA, false, ["verify"]);
  const echt = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unterschrift,
    sig4 ? verbinden(text2b("QRK4 sig"), t.kopf, meinRoh, await sha256(textBytes))
      : signiert());
  if (!echt) throw "ACHTUNG: Die Unterschrift ist ungültig – die Nachricht ist gefälscht oder verändert. Nicht angezeigt.";
  const pqTeil = !sig4 && kontaktBytes && window.codecPQ && window.codecPQ.istTeil(kontaktBytes) ? kontaktBytes : null;
  return { text, absender: absender.name, geprueft: true, enc: absender.enc || null, kontakt: absender.enc ? absender : null,
    pqTeil, pq: !!(pqVon && absender.enc && pqVon.enc === absender.enc) };
}

async function codecDetails(x, enc) {
  const nd = window.nachrichtDetails; if (!nd || !x || !x.code) return;
  const aus = x.r === "aus", k = kontakte.find((c) => c.enc === enc), name = k ? k.name : "Kontakt";
  let t = null, r = null, fehler = "";
  try { await aufraeumen(); t = zerlegen(x.code); r = await entschluesseln(t); } catch (y) { fehler = fehlerText(y); }
  const foto = r && window.codecFoto && window.codecFoto.teilen(r.text).bild, spr = r && window.sprache && window.sprache.istSprache(r.text);
  const d = { titel: (aus ? "Gesendet · " : "Empfangen · ") + (spr ? "Sprachnachricht" : foto ? "Foto" : "Nachricht") + (t && t.format === FORMAT_V ? " an mehrere" : ""),
    unter: (aus ? "an " : "von ") + name + " · " + nd.datum(x.t) };
  if (!r) { d.hinweis = "Die Details lassen sich gerade nicht nachrechnen: " + fehler; nd.zeigen(d); return; }
  const z = (n) => String(n).padStart(2, "0"), sd = new Date((tresor.startStunde + t.stunde) * STUNDE_MS);
  const stunde = z(sd.getDate()) + "." + z(sd.getMonth() + 1) + ". " + window.stundeText(sd), ende = ablaufMs(t.stunde);
  const q = aus ? !!(x.q && x.q[1] && x.q[0] === x.q[1]) : !!r.pq;
  const qText = aus ? (!x.q ? "nicht erfasst" : x.q[0] === x.q[1] && x.q[1] ? "ML-KEM-768 (hybrid)" + (x.q[1] > 1 ? " · alle " + x.q[1] : "") : x.q[0] ? x.q[0] + " von " + x.q[1] + " Empfängern" : "nicht aktiv")
    : r.pq ? "ML-KEM-768 (hybrid)" : "nicht aktiv";
  d.schichten = [
    ["Schlüssel offline", "", true],
    ["Ende-zu-Ende", "ECDH P-256 · AES-256-GCM", true],
    ["Quantenschutz", qText, q],
    ["Unterschrift", r.geprueft ? "ECDSA P-256 · geprüft" : "nicht prüfbar", !!r.geprueft],
    ["Tagescode", (window.SPRACHE === "en" ? "Hour key " : "Stundenschlüssel ") + stunde, true],
    ["Quanten-Tagescode", tresor.kette && tresor.kette.tagQ ? "Geräte-Geheimnis aus der Werkstatt" : "nicht aktiv", !!(tresor.kette && tresor.kette.tagQ)]];
  if (k) { try { d.extra = [["Sicherheitsnummer", await sicherheitsnummer(vonB64u(k.enc), vonB64u(k.sig))]]; } catch (y) {   } }
  let codes = 0; try { codes = codeTeilen(x.code).length; } catch (y) { codes = 0; }
  const film = codes ? "≈ " + codes + (codes === 1 ? " Code" : " Codes") : "";
  d.weg = aus ? [["dieses Gerät", "verschlüsselt", 1], ["QR-Film", film, 1], ["dein Kurier → Server", "", 2], [t.format === FORMAT_V ? "Geräte der Empfänger" : "Gerät " + name, "liest mit Tagescode", 2]]
    : [["Gerät " + (r.absender || name), "verschlüsselt", 1], ["Kurier → Server → Kurier", "", 1], ["QR-Film", film, 1], ["dieses Gerät", "gescannt " + nd.uhr(x.t), 1]];
  d.zeiten = [["verschlüsselt", "Stunde " + stunde], [aus ? "im Verlauf seit" : "gescannt", nd.datum(x.t)], ["lesbar bis", nd.datum(ende) + " (" + nd.rest(ende) + ")"]];
  d.server = [["Größe", "≈ " + x.code.length.toLocaleString("de-DE") + " Zeichen"], ["Inhalt", "verschlüsselt"]];
  d.nicht = "Inhalt · Namen · Absender · Gerät";
  d.verfahren = "ECDH P-256 + AES-256-GCM" + (q ? " + ML-KEM-768" : "") + " + ECDSA P-256 + Stundenschlüssel (Tagescode)" + (t.format === FORMAT_V ? " · ein Platz je Empfänger" : "");
  nd.zeigen(d);
}
async function lesenAnzeigen(code) {
  const f = $("#f-ent");
  f.textContent = "";
  try {
    await aufraeumen();
    const r = await entschluesseln(code);
    const a = $("#absender");
    if (r.geprueft) {
      a.textContent = "Von: " + r.absender + " ✓ (Unterschrift geprüft" + (r.pq ? " · quantensicher" : "") + ")";
      a.className = "absender ok";
      if (r.pqTeil && r.kontakt && window.codecPQ) { try { if (await window.codecPQ.verarbeiten(r.kontakt, r.pqTeil)) await kontakteSpeichern(); } catch (x) {   } }
    } else if (r.neuKontakt) {
      const neuNr = await sicherheitsnummer(vonB64u(r.neuKontakt.enc), vonB64u(r.neuKontakt.sig));
      a.textContent = "„" + r.neuKontakt.name + "“ ist noch nicht in deinen Kontakten. Sicherheitsnummer: " + neuNr;
      a.className = "absender warnung";
      const knopf = document.createElement("button"); knopf.type = "button"; knopf.id = "b-absender-neu";
      knopf.textContent = "Zu meinen Kontakten hinzufügen";
      knopf.onclick = async () => {
        knopf.disabled = true;
        try {
          const k = r.neuKontakt;
          const ja = await bestaetigen("„" + k.name + "“ zu deinen Kontakten?", "Sicherheitsnummer: " + neuNr + ". Erst vergleichen: „" + k.name +
            "“ zeigt die Nummer auf dem eigenen OFFK3Y-Gerät unter Kontakte → „Mein Code“ (persönlich oder am Telefon). Den Namen hat der Absender selbst gewählt – nur hinzufügen, wenn die Nummer genau gleich ist.",
            "Hinzufügen", personSymbol());
          if (!ja) { knopf.disabled = false; return; }
          if (!kontakte.some((x) => x.enc === k.enc)) {
            let name = k.name;
            if (kontakte.some((x) => x.name === name)) { let i = 2; while (kontakte.some((x) => x.name === name + " (" + i + ")")) i++; name = name + " (" + i + ")"; }
            const frisch = { name, enc: k.enc, sig: k.sig };
            if (k.kur) frisch.kur = k.kur;
            if (k.kurAdr) { frisch.kurAdr = k.kurAdr; frisch.kurPub = k.kurPub; }
            kontakte.push(frisch); kontakte.sort((x, y) => x.name.localeCompare(y.name, "de"));
            await kontakteSpeichern();
            if (code.roh) {
              try {
                const o = await vomKurier(code.roh);
                await verlaufMerken("ein", codeOhneAnhang(code.roh), code.stunde, [k.enc], false, r.text, zeitVomKurier(o));
                if (o) await kurierDatenAnwenden(o);
              } catch (x) {   }
            }
            a.textContent = "Von: " + name + " ✓ (Unterschrift geprüft) – zu deinen Kontakten hinzugefügt";
          } else a.textContent = "Von: " + k.name + " ✓ (Unterschrift geprüft)";
          a.className = "absender ok";
          knopf.remove();
        } catch (x) { knopf.disabled = false; f.textContent = fehlerText(x); }
      };
      a.insertAdjacentElement("afterend", knopf);
    } else {
      a.textContent = "Absender unbekannt – nicht in deinen Kontakten, Herkunft NICHT überprüfbar.";
      a.className = "absender warnung";
    }
    { const alt = document.getElementById("b-absender-neu"); if (alt && !r.neuKontakt) alt.remove(); }
    if (window.sprache && sprache.istSprache(r.text)) sprache.knopf($("#klar"), r.text);
    else { const tf = window.codecFoto ? window.codecFoto.teilen(r.text) : { text: r.text, bild: null }; const kl = $("#klar"); kl.textContent = "";
      if (tf.bild) { const fb = document.createElement("img"); fb.className = "oeffr-foto"; fb.alt = "Foto"; fb.src = tf.bild; fb.onclick = () => window.codecFoto.grossZeigen(tf.bild); kl.appendChild(fb); }
      if (tf.text) kl.appendChild(window.codecKarte && r.geprueft ? codecKarte.inhalt(tf.text) : document.createTextNode(window.codecKarte ? codecKarte.lesbar(tf.text) : tf.text)); }
    gelesenChat = null;
    $("#klar-box").classList.remove("weg");
    if (r.geprueft && r.kontakt && !r.kontakt.kenntMich) {
      r.kontakt.kenntMich = true;
      try { await kontakteSpeichern(); } catch (x) {   }
    }
    if (r.geprueft && r.enc && code.roh) {
      const o = await vomKurier(code.roh);
      try { await verlaufMerken("ein", codeOhneAnhang(code.roh), code.stunde, [r.enc], false, r.text, zeitVomKurier(o)); } catch (x) {   }
      if (o) { try { await kurierDatenAnwenden(o); } catch (x) {   } }
      gelesenChat = r.enc;
      scanAusChat = null;
    }
  } catch (x) {
    f.textContent = fehlerText(x);
    $("#scan-start").classList.remove("weg");
  }
}
$("#b-schliessen").onclick = () => {
  const zurueck = lesenAusVerlauf, chat = gelesenChat; gelesenChat = null;
  leeren();
  if (!zurueck && chat) { reiter("verl"); verlaufKontaktZeigen(chat); return; }
  if (!zurueck || !verlauf || verlauf.eintraege.indexOf(zurueck.x) < 0) { zurueckNachKamera(); return; }
  reiter("verl");
  if (zurueck.enc) verlaufKontaktZeigen(zurueck.enc);
  verlaufGross(zurueck.x);
};

start();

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


function oeffStunde(code) { try { const b = vonB64u(code.split("|")[0].slice(OEFF_PRAEFIX.length)); return (b[1] << 8) | b[2]; } catch (x) { return 0; } }
function oeffVorText(t) { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "gerade eben" : m < 60 ? "vor " + m + " Min." : "vor " + Math.round(m / 60) + " Std."; }
function oeffBasis(code) { return String(code || "").split("|")[0]; }
async function oeffMerken(e) {
  if (!verlauf) return;
  if (!Array.isArray(verlauf.oeff)) verlauf.oeff = [];
  const ph = platzhalterWeg((p) => p.h === oeffKennung(e.code));
  const da = verlauf.oeff.find((x) => oeffBasis(x.code) === oeffBasis(e.code));
  if (da) { if (ph) { try { await verlaufSpeichern(); } catch (x) {   } if (!$("#t-oeff").classList.contains("weg")) oeffListeZeigen(); } return; }
  verlauf.oeff.push(Object.assign({ id: "o" + Date.now(), t: Date.now(), neu: !e.ich }, e));
  try { await verlaufSpeichern(); } catch (x) {   }
  if (!$("#t-oeff").classList.contains("weg")) oeffListeZeigen();
}
function oeffListeZeigen() {
  const box = $("#oeffr-liste"); box.textContent = "";
  if (verlauf && verlaufBereinigen()) verlaufSpeichern().catch(() => {});
  const n = verlauf ? (verlauf.oeff || []).length + (verlauf.oeffPh || []).length : 0;
  $("#oeffr-leer").textContent = n ? "" : "Noch nichts da. Was du öffentlich machst oder scannst, steht hier 24 Stunden.";
  if (verlauf && verlauf.oeff && verlauf.oeff.some((x) => x.neu)) { verlauf.oeff.forEach((x) => { x.neu = false; }); verlaufSpeichern().catch(() => {}); }
}
function oeffQrZeigen(code, stunde, ausReiter) {
  qrVollDaten = { code, stunde };
  codeZeigen(code, "#qr-voll-leinwand", "#qr-voll-teile", qrZeichnen);
  $("#qr-voll-an").textContent = "Für deine Kontakte · 24 Std.";
  $("#qr-voll-info").textContent = "Lesbar bis " + ablaufText(stunde) + " · mit dem OFFK3Y-Kurier scannen";
  qrVollAuf();
  plusSchreiben = ausReiter ? { oeff: true } : {};
}
async function oeffErstellen(text, fehler, knopf, ausReiter) {
  fehler.textContent = "";
  const foto = window.codecFoto ? window.codecFoto.anhang() : "";
  if (!text.trim() && !foto) { fehler.textContent = "Erst den Beitrag tippen."; return false; }
  knopf.disabled = true;
  try {
    const ganz = text.trim() + foto;
    const { code, stunde } = await oeffVerschluesseln(ganz);
    await oeffMerken({ ich: true, text: ganz, code, w: stunde });
    if (foto && window.codecFoto) window.codecFoto.leeren();
    oeffQrZeigen(code, stunde, ausReiter);
    return true;
  } catch (x) { fehler.textContent = fehlerText(x); return false; }
  finally { knopf.disabled = false; }
}
function oeffrKnopf() { $("#b-oeffr-qr").disabled = !$("#oeffr-text").value.trim(); }
$("#oeffr-text").addEventListener("input", oeffrKnopf);
$("#b-oeffr-qr").onclick = async () => {
  const f = $("#oeffr-text");
  if (await oeffErstellen(f.value, $("#f-oeffr"), $("#b-oeffr-qr"), true)) { f.value = ""; oeffrKnopf(); }
};


function kopierSymbol() { return symbolSvg(["M9 9h10v11H9z", "M5 15V4h10"], "20"); }
function weiterSymbol() { return symbolSvg(["M14 5l7 7-7 7", "M21 12H9a6 6 0 0 0-6 6v1"], "20"); }
var codecAblage = null;
var CODEC_ABLAGE_MS = 10 * 60000;
function systemAblageLeeren() {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(" ").catch(() => {}); return; } } catch (x) {   }
  try {
    const t = document.createElement("textarea"); t.value = " "; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, 1); document.execCommand("copy"); t.remove();
  } catch (x) {   }
}
function codecAblageLeeren() { codecAblage = null; }
async function textKopieren(text) {
  codecAblage = { text: String(text || ""), t: Date.now() };
  systemAblageLeeren();
  erledigtZeigen("Kopiert (nur in OFFK3Y) – ins Feld tippen und „Einsetzen“");
}
document.addEventListener("paste", (e) => {
  if (!codecAblage) return;
  if (!kZugang || Date.now() - codecAblage.t > CODEC_ABLAGE_MS) { codecAblage = null; return; }
  let t = "";
  try { t = e.clipboardData ? e.clipboardData.getData("text/plain") || e.clipboardData.getData("text") : ""; } catch (x) { t = ""; }
  if (String(t || "").trim() !== "") return;
  const z = e.target;
  if (!z || !/^(TEXTAREA|INPUT)$/.test(z.tagName) || z.readOnly || z.disabled) return;
  e.preventDefault(); e.stopPropagation();
  const neu = codecAblage.text;
  try {
    if (typeof z.setRangeText === "function" && typeof z.selectionStart === "number") z.setRangeText(neu, z.selectionStart, z.selectionEnd, "end");
    else z.value += neu;
  } catch (x) { z.value += neu; }
  try { z.dispatchEvent(new Event("input", { bubbles: true })); } catch (x) {   }
}, true);

function sichtbarEl(sel) { const e = document.querySelector(sel); return !!e && !e.classList.contains("weg"); }
function rueckfrageOffen() { return sichtbarEl("#frage-schleier") || sichtbarEl("#druck-menue"); }
function modulFensterOffen() {
  const tag = document.getElementById("tag-panel");
  return document.body.classList.contains("blatt-offen") || sichtbarEl("#kf-schleier") || (!!tag && tag.style.display === "block");
}
function einenSchrittZurueck() {
  const k = (id) => { $(id).click(); return true; };
  if (rueckfrageOffen()) return false;
  if (sichtbarEl("#oeff-fenster")) return k("#b-oeff-schliessen");
  if (sichtbarEl("#qr-voll")) return k("#b-qr-voll-zu");
  if (sichtbarEl("#verl-gross")) return k("#b-verl-zu");
  if (sichtbarEl("#mein-voll")) return k("#b-mein-voll-zu");
  if (sichtbarEl("#s-menue")) return k("#b-menue-zu");
  if (!sichtbarEl("#s-haupt") || sichtbarEl("#kamera-box")) return false;
  if (sichtbarEl("#t-verl")) {
    if (sichtbarEl("#verl-detail")) return k("#b-verl-chat-zu");
    if (verlAuswahl) { verlAuswahlAus(); return true; }
    return false;
  }
  if (sichtbarEl("#t-kon")) {
    if (konAuswahl) { konAuswahlAus(); return true; }
    if (sichtbarEl("#neu-kontakt-box")) return k("#b-kon-abbruch");
  }
  if (sichtbarEl("#t-ent") && sichtbarEl("#klar-box")) return k("#b-schliessen");
  reiter("verl"); window.scrollTo(0, 0); return true;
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
let zurueckAufraeumen = false;
window.addEventListener("popstate", () => {
  if (zurueckAufraeumen) { zurueckAufraeumen = false; return; }
  if (rueckfrageOffen()) return;
  if (einenSchrittZurueck()) return;
  erledigtZeigen("Zum Schließen nochmal zurück");
  const rest = (history.state && history.state.bvk) || 0;
  if (rest > 0) { zurueckAufraeumen = true; history.go(-rest); }
});
document.addEventListener("click", (ev) => { if (ev.isTrusted) zurueckVorrat(); }, true);
zurueckVorrat();
(function () {
  const RAND = 28;
  let start = null;
  const listeDarunter = { darunter: () => { $("#verl-liste").classList.remove("weg"); $("#verl-kopf-block").classList.remove("weg"); },
                          weg: () => { $("#verl-liste").classList.add("weg"); $("#verl-kopf-block").classList.add("weg"); } };
  function ziel() {
    if (rueckfrageOffen()) return null;
    if (modulFensterOffen()) return { sofort: true };
    for (const id of ["#oeff-fenster", "#qr-voll", "#verl-gross", "#mein-voll"]) if (sichtbarEl(id)) return { el: $(id) };
    if (sichtbarEl("#s-menue")) return { el: $("#s-menue"), fest: true, darunter: () => $("#s-haupt").classList.remove("weg"), weg: () => $("#s-haupt").classList.add("weg") };
    if (!sichtbarEl("#s-haupt") || sichtbarEl("#kamera-box")) return null;
    if (sichtbarEl("#t-verl")) {
      if (sichtbarEl("#verl-detail")) return Object.assign({ el: $("#verl-detail"), fest: !document.body.classList.contains("chat-modus") }, listeDarunter);
      if (verlAuswahl) return { sofort: true };
      return null;
    }
    if (sichtbarEl("#t-kon") && (konAuswahl || sichtbarEl("#neu-kontakt-box"))) return { sofort: true };
    for (const r of ["kon", "ent", "oeff"]) if (sichtbarEl("#t-" + r)) return { el: $("#t-" + r), fest: true };
    return null;
  }
  function festMachen(s) {
    const el = s.z.el, r = el.getBoundingClientRect();
    s.merk = { y: window.pageYOffset, css: el.getAttribute("style") || "" };
    el.style.position = "fixed"; el.style.zIndex = "60"; el.style.margin = "0";
    el.style.top = r.top + "px"; el.style.left = r.left + "px"; el.style.width = r.width + "px";
    el.style.minHeight = Math.max(0, window.innerHeight - r.top) + "px";
    el.style.background = "linear-gradient(180deg, #0b0c0e, #050506)";
  }
  function aufraeumen(s) {
    const el = s.z.el;
    if (s.merk) el.setAttribute("style", s.merk.css);
    else { el.style.transition = ""; el.style.transform = ""; el.style.boxShadow = ""; el.style.zIndex = ""; }
    document.body.classList.remove("wischt");
  }
  document.addEventListener("touchstart", (ev) => {
    start = null;
    if (ev.touches.length !== 1) return;
    const t = ev.touches[0];
    if (t.clientX > RAND) return;
    start = { x: t.clientX, y: t.clientY, t: Date.now(), an: false, z: null, merk: null };
  }, { passive: true });
  touchWaechter(document, "touchmove", (ev) => {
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
      else if (start.z.el.id === "verl-detail") start.z.el.style.zIndex = "60";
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
  });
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
      setTimeout(() => { if (s.z.weg) s.z.weg(); einenSchrittZurueck(); aufraeumen(s); }, 190);
    } else {
      el.style.transition = "transform .18s ease-out";
      el.style.transform = "translateX(0)";
      setTimeout(() => { if (s.z.weg) s.z.weg(); aufraeumen(s); if (s.merk) window.scrollTo(0, s.merk.y); }, 190);
    }
  }
  document.addEventListener("touchend", ende, { passive: true });
  document.addEventListener("touchcancel", ende, { passive: true });
})();
setInterval(() => {
  if (!document.documentElement.classList.contains("fake-aktiv")) return;
  const kb = document.getElementById("kamera-box");
  if (kb && !kb.classList.contains("weg") && typeof kameraStop === "function") { try { kameraStop(); } catch (x) {   } }
}, 300);
(function () {
  "use strict";
  const k = document.getElementById("b-chat-qr"), feld = document.getElementById("chat-text");
  if (!k || !feld) return;
  const qr = k.innerHTML;
  k.innerHTML = '<span class="qs-qr" aria-hidden="true">' + qr + '</span><span class="qs-pfeil" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12l15.5-7.5L15 20l-3-6.5z"/><path d="M12 13.5l7.5-9"/></svg></span>';
  let war = null;
  function pruefen() {
    const an = !!feld.value.trim() || !!(window.sprache && window.sprache.laeuft());
    if (an === war) return;
    war = an;
    k.classList.toggle("senden", an);
    k.setAttribute("aria-label", an ? "Senden" : "QR-Code erstellen");
  }
  feld.addEventListener("input", pruefen);
  const auf = document.getElementById("c-aufnahme");
  if (auf && window.MutationObserver) new MutationObserver(pruefen).observe(auf, { attributes: true, attributeFilter: ["class"] });
  setInterval(pruefen, 300);
  pruefen();
})();
