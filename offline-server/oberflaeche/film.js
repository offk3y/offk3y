"use strict";
const $ = (s) => document.querySelector(s);
let uhr = null, teile = [], i = 0, runde = 0, start = 0, ende = 0, gezeigterTag = null, kennung = null, autoUhr = null;
let wachSperre = null, letzterLauf = 0, baut = false;
const PRUEF_TAKT_MS = 20000;
const FEHLER_PAUSE_MS = 60000;

function merk(k, v) { try { localStorage.setItem("film_" + k, JSON.stringify(v)); } catch (x) {   } }
function lies(k, d) { try { const v = localStorage.getItem("film_" + k); return v === null ? d : JSON.parse(v); } catch (x) { return d; } }
function dauerAn() { return $("#dauerbetrieb").checked; }
function zeiten() { return ["#z1", "#z2", "#z3"].map((z) => $(z).value).filter(Boolean).sort(); }
function hhmm(d) { return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
function datumText(d) { return d.toLocaleDateString("de-DE"); }

let filmArt = "paket";
async function holen() {
  if (filmArt === "app") {
    const [app, basis] = String(($("#app-wahl") || {}).value || "").split("|");
    if (!app) throw new Error("Keine App gewählt");
    const r = await fetch("/w/api/appupdate?app=" + encodeURIComponent(app) + "&basis=" + (+basis || 0), { cache: "no-store" });
    const j = await r.json();
    if (!r.ok || j.fehler) throw new Error(j.fehler || "App-Update konnte nicht gebaut werden");
    return j;
  }
  if (filmArt !== "update") return (await fetch("/w/api/tag/paket", { cache: "no-store" })).json();
  const basis = +(($("#update-basis") || {}).value || 0);
  const r = await fetch("/w/api/update?basis=" + basis, { cache: "no-store" });
  const j = await r.json();
  if (!r.ok || j.fehler) throw new Error(j.fehler || "Update konnte nicht gebaut werden");
  return j;
}
let codecOffen = false;
async function basenLaden() {
  const s = $("#update-basis"); if (!s) return;
  try {
    const b = await (await fetch("/w/api/update/basen", { cache: "no-store" })).json();
    const alt = s.value;
    s.textContent = "";
    codecOffen = !!b.offen;
    if (codecOffen) {
      if (b.kurz) { const k = document.createElement("option"); k.value = String(b.kurz); k.textContent = "OFFK3Y-Codec: " + b.kurz + " → " + b.aktuell + " (kurz)"; s.appendChild(k); }
      const v = document.createElement("option"); v.value = "0"; v.textContent = "OFFK3Y-Codec: " + b.aktuell + " (lang, ganze App)"; s.appendChild(v);
      if ([...s.options].some((o) => o.value === alt)) s.value = alt;
      $("#update-basis-text").textContent = "Meldet ein Handy „bitte das Voll-Update nehmen“: den langen Film zeigen.";
    } else {
      const o = document.createElement("option"); o.value = "0"; o.textContent = "Keine neue Codec-Version (alle haben Build " + b.erledigt + ")"; o.disabled = true; s.appendChild(o); s.value = "0";
      $("#update-basis-text").textContent = "";
    }
    sichtbar();
  } catch (x) {   }
}
function sichtbar() {
  const w = $("#spezial") ? $("#spezial").value : "";
  if ($("#update-erledigt-zeile")) $("#update-erledigt-zeile").classList.toggle("weg", w !== "update" || !codecOffen);
}
if ($("#update-erledigt")) $("#update-erledigt").onclick = async () => {
  if (!confirm("Der neue OFFK3Y-Codec ist auf ALLEN Handys eingespielt? Dann verschwindet der Film bis zur nächsten Version.")) return;
  try { await fetch("/w/api/update/erledigt", { cache: "no-store" }); } catch (x) {   }
  basenLaden();
};
if ($("#update-basis")) { $("#update-basis").onchange = () => { $("#update-basis")._gewaehlt = true; }; basenLaden(); }
async function appsLaden() {
  const s = $("#app-wahl"); if (!s) return;
  try {
    const l = await (await fetch("/w/api/appupdate/liste", { cache: "no-store" })).json(), alt = s.value;
    s.textContent = "";
    for (const a of l.apps || []) {
      if (a.fehler) continue;
      if (a.basis) { const k = document.createElement("option"); k.value = a.app + "|" + a.basis; k.textContent = a.name + ": " + a.von + " → " + a.v + " (kurz)"; s.appendChild(k); }
      const o = document.createElement("option"); o.value = a.app + "|0"; o.textContent = a.name + ": " + a.v + " (lang, ganze App)"; s.appendChild(o);
    }
    const leer = !s.options.length;
    if (leer) { const o = document.createElement("option"); o.value = ""; o.textContent = "Keine neuen App-Updates"; o.disabled = true; s.appendChild(o); s.value = ""; }
    else if ([...s.options].some((o) => o.value === alt)) s.value = alt;
    if ($("#app-erledigt-zeile")) $("#app-erledigt-zeile").classList.toggle("weg", leer || $("#spezial").value !== "app");
  } catch (x) {   }
}
if ($("#app-erledigt")) $("#app-erledigt").onclick = async () => {
  const app = String(($("#app-wahl") || {}).value || "").split("|")[0];
  if (!app) return;
  const name = (($("#app-wahl").selectedOptions || [])[0] || {}).textContent || app;
  if (!confirm("„" + name + "“ ist auf ALLEN Handys eingespielt? Dann verschwindet es aus der Liste bis zur nächsten Änderung.")) return;
  try { await fetch("/w/api/appupdate/erledigt?app=" + encodeURIComponent(app), { cache: "no-store" }); } catch (x) {   }
  appsLaden();
};
if ($("#spezial")) {
  const zeile = () => {
    const app = $("#spezial").value === "app";
    if ($("#app-zeile")) $("#app-zeile").classList.toggle("weg", !app);
    if ($("#app-erledigt-zeile")) $("#app-erledigt-zeile").classList.toggle("weg", !app);
    if ($("#update-basis-zeile")) $("#update-basis-zeile").classList.toggle("weg", app);
    if ($("#update-basis-text")) $("#update-basis-text").classList.toggle("weg", app);
    sichtbar();
    if (app) appsLaden(); else basenLaden();
  };
  $("#spezial").addEventListener("change", zeile); zeile();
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
function malen(text) {
  let qr = null;
  { const fm = filmMass(teile, ["M", "L"]); if (fm) { try { const q = qrcode(fm.v, fm.st); q.addData(text, "Byte"); q.make(); qr = q; } catch (x) { qr = null; } } }
  if (!qr) return 0;
  const n = qr.getModuleCount(), c = $("#leinwand"), rand = 2, g = n + 2 * rand;
  c.width = c.height = g;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, g, g); x.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (qr.isDark(r, s)) x.fillRect(s + rand, r + rand, 1, 1);
  return n;
}
function schritt() {
  if (!dauerAn() && Date.now() > ende) { halt(); $("#stand").innerHTML = "Film beendet (Dauer um). Tag <b>" + gezeigterTag + "</b> wurde " + runde + "× gezeigt."; return; }
  const n = malen(teile[i]);
  $("#fortschritt").style.width = ((i + 1) / teile.length * 100) + "%";
  $("#info").innerHTML = "Teil <b>" + i + " / " + (teile.length - 1) + "</b> · " + n + " × " + n + " Kästchen · Durchlauf " + (runde + 1) +
    (dauerAn() ? " · Dauerbetrieb" : " · noch " + Math.max(0, Math.round((ende - Date.now()) / 1000)) + " s");
  if (++i >= teile.length) { i = 0; runde++; }
}
async function zeigen() {
  if (baut) return;
  baut = true;
  const tempo = +$("#tempo").value || 2, laenge = +$("#laenge").value || 300, minuten = +$("#dauer").value || 30;
  const alt = $("#stand").innerHTML;
  $("#stand").innerHTML = "Tagespaket wird gebaut …";
  let p;
  try { p = await holen(); } catch (x) {
    baut = false;
    $("#stand").innerHTML = (filmArt === "update" || filmArt === "app") && x && x.message ? "<b>" + x.message.replace(/[<>&]/g, "") + "</b>"
      : "<b>Werkstatt-Server nicht erreichbar</b> – " + (uhr ? "der bisherige Film läuft weiter, " : "") + "neuer Versuch in einer Minute.";
    $("#stand").className = "stand fehler";
    return false;
  }
  baut = false;
  $("#stand").className = "stand";
  letzterLauf = Date.now();
  const id = String(p.sha).slice(0, 4);
  const gleich = uhr && id === kennung;
  if (!gleich) {
    halt();
    const stuecke = [];
    for (let q = 0; q < p.b64.length; q += laenge) stuecke.push(p.b64.slice(q, q + laenge));
    const anzahl = stuecke.length + 1;
    const kopf = filmArt === "app" ? { art: "app", app: p.app, v: p.v, b: p.b || 0, sha: p.sha, bytes: p.bytes }
      : filmArt === "update" ? { art: "update", v: p.v, b: p.b || 0, sha: p.sha, bytes: p.bytes, ws: p.ws_pub } : { sha: p.sha, bytes: p.bytes, tag: p.tag, n: p.n, ws: p.ws_pub };
    teile = ["QRF." + id + ".0/" + anzahl + "." + JSON.stringify(kopf)];
    stuecke.forEach((s, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + anzahl + "." + s));
    i = 0; runde = 0; start = Date.now(); ende = start + minuten * 60000; kennung = id;
  }
  gezeigterTag = p.tag;
  merk("lauf", { tag: p.tag, wann: Date.now() });
  const anzahl = teile.length;
  $("#stand").innerHTML = (filmArt === "app" ? "<b>APP-UPDATE " + String(p.name || p.app).replace(/[<>&]/g, "") + " Build " + p.v + (p.b ? " von Build " + p.b : " (voll)") + "</b> – in der App: Schriftzug gedrückt halten → „Update einspielen“ · " : filmArt === "update" ? "<b>UPDATE Build " + p.v + (p.b ? " von Build " + p.b : " (voll)") + "</b> für OFFK3Y-Geräte · " : "Tag <b>" + p.tag + "</b> · " + p.n + " Handys · ") + (p.bytes / 1024).toFixed(1) + " KB → <b>" + anzahl + " Codes</b> · Kennung " + id +
    " · ein Durchlauf ≈ " + (anzahl / tempo).toFixed(0) + " s · gebaut " + hhmm(new Date()) + (gleich ? " (unverändert)" : "") + naechsterText();
  $("#stopp").disabled = false;
  if (!uhr) { schritt(); uhr = setInterval(schritt, Math.round(1000 / tempo)); }
  return true;
}
function halt() { clearInterval(uhr); uhr = null; $("#stopp").disabled = true; }

function faellig(jetzt) {
  const lauf = lies("lauf", null);
  if (!lauf || !uhr) return "Start";
  const vorher = new Date(lauf.wann);
  if (datumText(vorher) !== datumText(jetzt)) return "neuer Tag";
  for (const z of zeiten()) if (z > hhmm(vorher) && z <= hhmm(jetzt)) return z + " Uhr";
  return null;
}
function naechsterText() {
  if (!dauerAn()) return "";
  const jetzt = hhmm(new Date()), z = zeiten(), n = z.find((t) => t > jetzt) || z[0];
  return n ? " · nächstes Paket " + n + " Uhr" : "";
}
async function dauerPruefen() {
  if (!dauerAn() || baut) return;
  if ($("#staendig") && $("#staendig").checked && filmArt === "paket") {
    try {
      const info = await (await fetch("/w/api/tag/info", { cache: "no-store" })).json();
      const takt = Math.max(2, +$("#takt").value || 10) * 60000;
      if (info.aenderung > info.paket_aenderung || info.tag !== gezeigterTag || Date.now() - letzterLauf >= takt) {
        letzterLauf = Date.now();
        await zeigen();
      }
    } catch (x) {   }
    return;
  }
  const grund = faellig(new Date());
  if (!grund) {
    try {
      const info = await (await fetch("/w/api/tag/info", { cache: "no-store" })).json();
      if (gezeigterTag !== null && info.tag !== gezeigterTag) await zeigen();
    } catch (x) {   }
    return;
  }
  if (Date.now() - letzterLauf < FEHLER_PAUSE_MS && grund === "Start" && letzterLauf) return;
  letzterLauf = Date.now();
  await zeigen();
}
async function wachHalten() {
  if (!dauerAn()) { if (wachSperre) { try { await wachSperre.release(); } catch (x) {   } wachSperre = null; } $("#wach").textContent = ""; return; }
  if (wachSperre || document.visibilityState !== "visible") return;
  try {
    wachSperre = await navigator.wakeLock.request("screen");
    wachSperre.addEventListener("release", () => { wachSperre = null; wachZeigen(); });
  } catch (x) { wachSperre = null; }
  wachZeigen();
}
function wachZeigen() {
  if (!dauerAn()) return;
  $("#wach").innerHTML = wachSperre ? "Bildschirm bleibt an ✓ – diese Seite muss vorne bleiben (nicht minimieren)."
    : "<b>Bildschirm-Wachhalten nicht möglich</b> – in Windows Bildschirm und Energiesparen auf „Nie“ stellen.";
  $("#wach").className = "stand " + (wachSperre ? "ok" : "fehler");
}
function dauerSchalten() {
  const an = dauerAn();
  merk("dauer", an);
  $("#dauer-feld").classList.toggle("weg", an);
  clearInterval(autoUhr); autoUhr = null;
  if (an) { autoUhr = setInterval(dauerPruefen, PRUEF_TAKT_MS); dauerPruefen(); }
  wachHalten();
}

$("#jetzt").onclick = () => { filmArt = "paket"; kennung = null; letzterLauf = Date.now(); zeigen(); };
function spezialFilm(app) {
  $("#dauerbetrieb").checked = false; dauerSchalten();
  filmArt = app ? "app" : "update"; kennung = null; halt(); zeigen().then(app ? appsLaden : basenLaden);
}
$("#spezial-start").onclick = () => {
  if ($("#spezial").value === "update" && !codecOffen) { $("#stand").textContent = "Keine neue Codec-Version – alle Handys haben den aktuellen Stand."; return; }
  if ($("#spezial").value === "app" && !String(($("#app-wahl") || {}).value || "")) { $("#stand").textContent = "Keine neuen App-Updates."; return; }
  spezialFilm($("#spezial").value === "app");
};
$("#stopp").onclick = () => { $("#dauerbetrieb").checked = false; dauerSchalten(); halt(); $("#stand").textContent = "Film angehalten."; };
$("#vollbild").onclick = () => {
  if (window.werkstattSperren) window.werkstattSperren();
  const e = document.documentElement; (e.requestFullscreen ? e.requestFullscreen() : Promise.reject()).catch(() => {});
};
$("#dauerbetrieb").onchange = dauerSchalten;
if ($("#staendig")) {
  $("#staendig").checked = lies("staendig", true); $("#takt").value = lies("takt", 10);
  $("#staendig").onchange = () => merk("staendig", $("#staendig").checked);
  $("#takt").onchange = () => merk("takt", +$("#takt").value || 10);
}
for (const z of ["#z1", "#z2", "#z3"]) {
  $(z).value = lies(z.slice(1), $(z).value);
  $(z).onchange = () => { merk(z.slice(1), $(z).value); if (uhr) $("#stand").innerHTML = $("#stand").innerHTML.replace(/ · nächstes Paket.*$/, "") + naechsterText(); };
}
document.addEventListener("visibilitychange", wachHalten);
merk("lauf", null);
if (/[?&]dauer=1/.test(location.search) || lies("dauer", false)) { $("#dauerbetrieb").checked = true; dauerSchalten(); }

function nurFilm(an) {
  document.body.classList.toggle("nur-film", an); merk("nurfilm", an);
  if (window.werkstattSperreLage) window.werkstattSperreLage();
  if (!an) return;
  if (window.werkstattSperren) window.werkstattSperren();
  if (!$("#dauerbetrieb").checked) { $("#dauerbetrieb").checked = true; dauerSchalten(); }
  let rkAn = "0"; try { rkAn = localStorage.getItem("rk_an") || "0"; } catch (x) {   }
  const rk = document.getElementById("rk-start"); if (rk && rkAn !== "1") rk.click();
}
$("#nurfilm").onclick = () => nurFilm(true);
$("#leinwand").addEventListener("click", () => { if (document.body.classList.contains("nur-film")) nurFilm(false); });
document.addEventListener("DOMContentLoaded", () => { if (/[?&]nurfilm=1/.test(location.search) || lies("nurfilm", false)) nurFilm(true); });
