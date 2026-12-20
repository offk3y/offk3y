"use strict";
const $ = (s) => document.querySelector(s);
let strom = null, aktiv = false, zx = "aus";
let sammlung = null;
let lesungen = 0, lesungenStart = 0;
const erledigt = new Set();
let schleife = false, letztesBild = 0, wachSperre = null, offen = null, nachholUhr = null;
let letzteNeu = 0;
const SEITE_START = Date.now(), NEU_LADEN_MS = 2 * 3600000, RUHE_MS = 60000;
const WAECHTER_MS = 10000, BILD_STILL_MS = 20000, NACHHOL_MS = 30000;
function merk(k, v) { try { localStorage.setItem("bruecke_" + k, JSON.stringify(v)); } catch (x) {   } }
function lies(k, d) { try { const v = localStorage.getItem("bruecke_" + k); return v === null ? d : JSON.parse(v); } catch (x) { return d; } }
function dauerAn() { return $("#dauerbetrieb").checked; }

async function zxingLaden() {
  const skript = (src) => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src)); document.head.appendChild(s); });
  try {
    zx = "laedt";
    await skript("../lib/zxing-reader.js");
    await skript("../lib/zxing-wasm-daten.js");
    const bin = atob(self.ZXING_WASM_B64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    self.ZXING_WASM_B64 = null;
    ZXingWASM.prepareZXingModule({ overrides: { instantiateWasm(imports, fertig) { WebAssembly.instantiate(bytes, imports).then(({ instance }) => fertig(instance)); return {}; } } });
    await ZXingWASM.readBarcodes(new ImageData(16, 16), { formats: ["QRCode"] });
    zx = "bereit";
  } catch (x) { zx = "kaputt"; }
}
async function kamerasListen() {
  try {
    const alle = await navigator.mediaDevices.enumerateDevices();
    const sel = $("#kameras"), gewaehlt = sel.value || lies("kamera", ""); sel.innerHTML = "";
    alle.filter((d) => d.kind === "videoinput").forEach((d, k) => { const o = document.createElement("option"); o.value = d.deviceId; o.textContent = d.label || ("Kamera " + (k + 1)); sel.appendChild(o); });
    if (gewaehlt && [...sel.options].some((o) => o.value === gewaehlt)) sel.value = gewaehlt;
  } catch (x) {   }
}
async function kameraStart() {
  if (strom) { strom.getTracks().forEach((t) => t.stop()); strom = null; }
  const id = $("#kameras").value;
  try {
    strom = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ width: { ideal: 1920 }, height: { ideal: 1080 } }, id ? { deviceId: { exact: id } } : {}), audio: false });
  } catch (x) { aktiv = false; stand("<b>Kamera nicht erlaubt oder nicht gefunden</b>" + (dauerAn() ? " – neuer Versuch in 10 s" : ""), "fehler"); return; }
  $("#video").srcObject = strom;
  await kamerasListen();
  aktiv = true; lesungen = 0; lesungenStart = Date.now(); letztesBild = Date.now();
  if ($("#kameras").value) merk("kamera", $("#kameras").value);
  $("#neu").disabled = false;
  stand("Kamera läuft – warte auf Codes …");
  if (zx === "aus") zxingLaden();
  if (!schleife) { schleife = true; schritt(); }
}
function bild() {
  const v = $("#video"); if (!v.videoWidth || v.readyState < 2) return null;
  letztesBild = Date.now();
  const c = $("#leinwand"), f = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
  const w = Math.round(v.videoWidth * f), h = Math.round(v.videoHeight * f);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(v, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}
async function schritt() {
  if (!aktiv) { schleife = false; return; }
  const t0 = performance.now();
  try {
    const b = bild();
    if (b) {
      let text = null;
      if (zx === "bereit") { const r = await ZXingWASM.readBarcodes(b, { formats: ["QRCode"], tryHarder: false, maxNumberOfSymbols: 1 }); if (r && r.length && r[0].isValid !== false) text = r[0].text; }
      else if (typeof jsQR === "function") { const r = jsQR(b.data, b.width, b.height, { inversionAttempts: "dontInvert" }); if (r) text = r.data; }
      if (text) gelesen(text);
    }
  } catch (x) {   }
  const dauer = performance.now() - t0;
  if (Date.now() - lesungenStart > 1000) { $("#mess").textContent = "Leser: " + (zx === "bereit" ? "ZXing" : "jsQR") + " · " + lesungen + " Lesungen/s · " + dauer.toFixed(0) + " ms je Bild"; lesungen = 0; lesungenStart = Date.now(); }
  setTimeout(schritt, Date.now() - letzteNeu < 15000 ? 5 : 60);
}
function gelesen(text) {
  lesungen++;
  const m = text.match(/^QRF\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/);
  if (!m) return;
  const [, id, nr, anzahl, daten] = m;
  if (+anzahl < 1 || +anzahl > 20000 || +nr >= +anzahl) return;
  if (erledigt.has(id)) return;
  if (!sammlung || sammlung.id !== id || sammlung.fertig) {
    sammlung = { id, anzahl: +anzahl, teile: new Map(), start: Date.now(), lesungen: 0, fertig: false, doppelt: 0 };
    rasterBauen(+anzahl);
  }
  sammlung.lesungen++;
  if (sammlung.teile.has(+nr)) { sammlung.doppelt++; return; }
  sammlung.teile.set(+nr, daten); letzteNeu = Date.now();
  $("#raster").children[+nr].classList.add("da");
  $("#balken").style.width = (sammlung.teile.size / sammlung.anzahl * 100) + "%";
  stand("Kennung <b>" + id + "</b> · " + sammlung.teile.size + " von " + sammlung.anzahl + " Teilen · " + ((Date.now() - sammlung.start) / 1000).toFixed(0) + " s");
  if (sammlung.teile.size === sammlung.anzahl) fertig();
}
function rasterBauen(n) { const r = $("#raster"); r.innerHTML = ""; for (let k = 0; k < n; k++) r.appendChild(document.createElement("i")); $("#balken").style.width = "0"; }
function vonB64u(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const bin = atob(s), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
async function fertig() {
  sammlung.fertig = true; erledigt.add(sammlung.id);
  const dauer = (Date.now() - sammlung.start) / 1000;
  let kopf = null;
  try { kopf = JSON.parse(sammlung.teile.get(0)); } catch (x) { kopf = null; }
  let text = "";
  for (let k = 1; k < sammlung.anzahl; k++) text += sammlung.teile.get(k);
  let sha = "", ok = false, bytes = 0;
  try { const b = vonB64u(text); bytes = b.length; sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), (x) => x.toString(16).padStart(2, "0")).join(""); ok = !!kopf && sha === kopf.sha && bytes === kopf.bytes; } catch (x) { ok = false; }
  stand(ok ? "<b>Paket vollständig und Prüfsumme stimmt ✓</b> · " + sammlung.anzahl + " Codes in " + dauer.toFixed(1) + " s" : "<b>Prüfsumme FALSCH</b> – Paket kaputt", ok ? "ok" : "fehler");
  if (ok && kopf && kopf.art === "update") {
    stand("Codec-Update-Film erkannt – wird nicht zum Server gesendet ✓", "ok");
  } else if (ok && kopf && kopf.ws && lies("gesendet_sha", "") === sha) {
    stand("<b>Tagespaket ist schon beim Kurier-Server ✓</b> (gleiches Paket, nicht nochmal gesendet)", "ok");
  } else if (ok && kopf && kopf.ws) {
    offen = { b64: text, siegel: kopf.ws, id: sammlung.id, sha, versuche: 0 };
    await uebertragen();
  }
  const zeile = { zeit: new Date().toLocaleTimeString("de-DE"), id: sammlung.id, geraete: kopf ? kopf.geraete : "?", codes: sammlung.anzahl, dauer: +dauer.toFixed(1), lesungen_s: +(sammlung.lesungen / Math.max(dauer, .1)).toFixed(1), doppelt: sammlung.doppelt, laenge: kopf ? kopf.laenge : "?", tempo: kopf ? kopf.tempo : "?", ok, sha: sha.slice(0, 12), leser: zx === "bereit" ? "zxing" : "jsqr" };
  const tr = document.createElement("tr");
  for (const z of [zeile.zeit, zeile.id, zeile.geraete, zeile.codes + " (" + zeile.laenge + " Z., " + zeile.tempo + "/s)", zeile.dauer + " s", zeile.lesungen_s, (ok ? "✓ " : "✗ ") + zeile.sha]) {
    const td = document.createElement("td"); td.textContent = String(z); tr.appendChild(td);
  }
  $("#tabelle").appendChild(tr);
  while ($("#tabelle").rows.length > 41) $("#tabelle").deleteRow(1);
}
async function uebertragen() {
  if (!offen) return;
  clearTimeout(nachholUhr); nachholUhr = null;
  offen.versuche++;
  stand("Paket vollständig ✓ – wird zum Kurier-Server übertragen …" + (offen.versuche > 1 ? " (Versuch " + offen.versuche + ")" : ""));
  let a = null;
  try {
    const r = await fetch("/api/tag/paket", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ b64: offen.b64, siegel: offen.siegel }) });
    a = await r.json();
  } catch (x) { a = null; }
  if (!a || (!a.ok && /zu viele/i.test(String(a.fehler || "")))) {
    stand(a ? "<b>Kurier-Server bremst gerade</b> – Paket ist gesammelt, neuer Versuch in 30 s" : "<b>Kurier-Server nicht erreichbar</b> – Paket ist gesammelt, neuer Versuch in 30 s", "fehler");
    nachholUhr = setTimeout(uebertragen, NACHHOL_MS);
    return;
  }
  if (a.ok) {
    merk("letztes", { wann: Date.now(), tag: a.tag, umschlaege: a.umschlaege, neu: a.neue_register, freigaben: a.freigaben || 0, id: offen.id });
    if (offen.sha) merk("gesendet_sha", offen.sha);
    letztesZeigen();
    stand("<b>Tagespaket beim Kurier-Server ✓</b> · Tag " + esc(a.tag) + " · " + esc(a.umschlaege) + " Umschläge · " + esc(a.neue_register) + " neue Handys" + (a.freigaben ? " · " + esc(a.freigaben) + " Freigaben" : ""), "ok");
  } else stand("<b>Kurier-Server lehnt ab:</b> " + esc(a.fehler || "?"), "fehler");
  offen = null;
}
function letztesZeigen() {
  const l = lies("letztes", null);
  $("#letztes").innerHTML = l ? "Zuletzt übertragen: <b>" + new Date(l.wann).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " Uhr</b> · Tag " + esc(l.tag) + " · " + esc(l.umschlaege) + " Umschläge" : "Noch kein Tagespaket übertragen.";
}
function waechter() {
  if (!dauerAn()) return;
  const spur = strom && strom.getVideoTracks()[0];
  const tot = !aktiv || !spur || spur.readyState === "ended" || Date.now() - letztesBild > BILD_STILL_MS;
  if (tot && document.visibilityState === "visible") kameraStart();
  wachHalten();
}
async function wachHalten() {
  if (!dauerAn()) { if (wachSperre) { try { await wachSperre.release(); } catch (x) {   } wachSperre = null; } $("#wach").textContent = ""; return; }
  if (!wachSperre && document.visibilityState === "visible") {
    try { wachSperre = await navigator.wakeLock.request("screen"); wachSperre.addEventListener("release", () => { wachSperre = null; }); } catch (x) { wachSperre = null; }
  }
  $("#wach").innerHTML = wachSperre ? "Dauerbetrieb · Bildschirm bleibt an ✓ – diese Seite muss vorne bleiben."
    : "<b>Bildschirm-Wachhalten nicht möglich</b> – in Windows Bildschirm und Energiesparen auf „Nie“ stellen.";
  $("#wach").className = "stand " + (wachSperre ? "ok" : "fehler");
}
function dauerSchalten() { merk("dauer", dauerAn()); if (dauerAn() && !aktiv) kameraStart(); wachHalten(); }
function esc(t) { return String(t).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"); }
function stand(html, art) { const s = $("#stand"); s.innerHTML = html; s.className = "stand " + (art || ""); }
$("#start").onclick = kameraStart;
$("#neu").onclick = () => { sammlung = null; erledigt.clear(); $("#raster").innerHTML = ""; $("#balken").style.width = "0"; stand("Warte auf Codes …"); };
$("#kameras").onchange = () => { merk("kamera", $("#kameras").value); if (aktiv) kameraStart(); };
$("#dauerbetrieb").onchange = dauerSchalten;
$("#vollbild").onclick = () => { const e = document.documentElement; (e.requestFullscreen ? e.requestFullscreen() : Promise.reject()).catch(() => {}); };
document.addEventListener("visibilitychange", wachHalten);
setInterval(waechter, WAECHTER_MS);
setInterval(() => {
  if (!dauerAn() || Date.now() - SEITE_START < NEU_LADEN_MS || offen || Date.now() - letzteNeu < RUHE_MS) return;
  if (sammlung && !sammlung.fertig && Date.now() - letzteNeu < 600000) return;
  location.reload();
}, 60000);
letztesZeigen();
function nurFilm(an) {
  document.body.classList.toggle("nur-film", an); merk("nurfilm", an);
  if (an) {
    const d = document.getElementById("rueck-klapp"); if (d) d.open = true;
    if (!dauerAn()) { $("#dauerbetrieb").checked = true; dauerSchalten(); }
    try { if (window.rueckHolen) window.rueckHolen(); } catch (x) {   }
  }
}
$("#nurfilm").onclick = () => nurFilm(true);
document.getElementById("rueck-klapp").addEventListener("click", (e) => {
  if (!document.body.classList.contains("nur-film")) return;
  e.preventDefault(); nurFilm(false);
});
kamerasListen().then(() => {
  if (/[?&]dauer=1/.test(location.search) || lies("dauer", false)) { $("#dauerbetrieb").checked = true; dauerSchalten(); }
  if (/[?&]nurfilm=1/.test(location.search) || lies("nurfilm", false)) nurFilm(true);
});

