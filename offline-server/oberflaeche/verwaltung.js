"use strict";
const $ = (s) => document.querySelector(s);
const api = async (p, d) => (await fetch(p, d ? { method: "POST", headers: { "Content-Type": "application/json", "X-Werkstatt": "1" }, body: JSON.stringify(d) } : { cache: "no-store" })).json();
const tagText = (t) => new Date(t * 86400000).toISOString().slice(0, 10);
const wann = (ms) => new Date(ms).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const uhrzeit = (ms) => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const sauber = (t) => String(t).replace(/[<>&"]/g, "");
function brueckeAbgedeckt(was) {
  const eigen = was && typeof was === "object" ? was : null;
  return new Promise((fertig) => {
    const hg = document.createElement("div"); hg.id = "abdeck-fenster";
    const box = document.createElement("div"); box.className = "abdeck-box";
    const h = document.createElement("h3"); h.textContent = (eigen && eigen.titel) || "Erst die Brücken-Kamera abdecken";
    const p = document.createElement("p");
    p.textContent = (eigen && eigen.text) || "Gleich erscheint " + was + " auf diesem Bildschirm. Die Kamera der Brücke darf das nicht sehen: jetzt abdecken (Deckel, Zettel, Laptop wegdrehen) und erst dann tippen.";
    const ja = document.createElement("button"); ja.type = "button"; ja.className = "klein"; ja.textContent = (eigen && eigen.knopf) || "Brücken-Kamera ist abgedeckt";
    const nein = document.createElement("button"); nein.type = "button"; nein.className = "zweit klein"; nein.textContent = "Abbrechen";
    const taste = (e) => { if (e.key === "Escape") { e.stopPropagation(); zu(false); } };
    const zu = (ok) => { document.removeEventListener("keydown", taste, true); hg.remove(); fertig(ok); };
    ja.onclick = () => zu(true); nein.onclick = () => zu(false);
    document.addEventListener("keydown", taste, true);
    const reihe = document.createElement("div"); reihe.className = "reihe"; reihe.append(ja, nein);
    box.append(h, p, reihe); hg.appendChild(box); document.body.appendChild(hg);
    nein.focus();
  });
}
let info = null;
const auswahl = new Set();
const offen = new Set(), offenSonder = new Set();
let letzteListe = "", letzteAufmerksam = "", letzteCodes = "";
const nachrEingabe = {};
const nachrKurier = {};
document.addEventListener("change", (e) => { const s = e.target.closest && e.target.closest("select[data-nachr-k]"); if (s) nachrKurier[s.dataset.nachrK] = s.value; });
const NACHR_STATUS = (s) => s === "gelesen" ? '<span class="chip ok">✓ beim Kunden angezeigt</span>' : s === "zugestellt" ? '<span class="chip">beim Server, Kunde hat noch nicht geöffnet</span>'
  : s === "kein_kurier" ? '<span class="chip falsch">⚠ nicht zustellbar – Gerät mit keinem OFFK3Y verbunden</span>'
  : s === "ohne_ausweis" ? '<span class="chip falsch">⚠ nicht zustellbar – dieser Kurier hat noch keinen Ausweis (verschlüsseln unmöglich)</span>'
  : s === "ohne_kurier" ? '<span class="chip falsch">⚠ ohne bestätigten Kurier – nicht zustellbar</span>' : '<span class="chip">wartet auf Tagespaket/Rückfilm</span>';
const stufenVon = () => (info && info.laufzeit_stufen) || [3, 6, 12];
var restEingabe = {}, resEingabe = {};
const resIstNr = (a) => /\s/.test(String(a || ""));
const resKurz = (a) => resIstNr(a) ? "nur OFFK3Y mit Nr. " + String(a).slice(0, 9) + " …" : "nur OFFK3Y " + String(a).slice(0, 8) + "…";
const RES_HINWEIS = "Sicherheitsnummer mit Prüfziffer (20 + 1 Ziffern) aus dem OFFK3Y des Käufers (Kontakte → Mein Code) oder Code-Foto";
function luhnZiffer(z) {
  let s = 0;
  for (let i = 0; i < z.length; i++) { let d = +z[z.length - 1 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } s += d; }
  return (10 - s % 10) % 10;
}
const resMitP = (a) => sauber(resIstNr(a) ? a + " – " + luhnZiffer(String(a).replace(/\D/g, "")) : a);
const NUMMER_FALSCH = "Nummer stimmt nicht – bitte nochmal prüfen (Tippfehler oder Zahlendreher)";
const NUMMER_OHNE_PRUEF = "Bitte die ganze Nummer mit der letzten Ziffer (Prüfziffer) eingeben";
function resEingabePruefen(text) {
  const t = String(text || "").trim();
  if (!/^[\d\s\-–—]+$/.test(t)) return { code: t };
  const z = t.replace(/\D/g, "");
  if (z.length === 20) return { fehler: NUMMER_OHNE_PRUEF };
  if (z.length !== 21) return { code: t };
  if (luhnZiffer(z.slice(0, 20)) !== +z[20]) return { fehler: NUMMER_FALSCH };
  return { code: info && info.pruefziffer ? z : z.slice(0, 20) };
}
const geraetName = (g) => sauber(g.kunde || g.name);

function reiter(r, filter, oeffne) {
  if (!document.getElementById("r-" + r)) r = "start";
  document.querySelectorAll("#reiter button").forEach((b) => b.setAttribute("aria-selected", b.dataset.r === r ? "true" : "false"));
  document.querySelectorAll("main > section").forEach((s) => { s.hidden = s.id !== "r-" + r; });
  try { history.replaceState(null, "", "#" + r); } catch (x) {   }
  if (filter) { $("#filter").value = filter; $("#suche").value = ""; }
  if (oeffne) { offen.add(oeffne); if (!filter) { $("#filter").value = "alle"; $("#suche").value = ""; } }
  if (r === "geraete") geraeteZeigen(true);
  if (r === "gold") goldLaden();
  if (r !== "codes") codesVerdecken();
  window.scrollTo(0, 0);
  if (oeffne) { const d = document.querySelector('details.geraet[data-g="' + oeffne + '"]'); if (d) d.scrollIntoView({ block: "center" }); }
}
$("#reiter").addEventListener("click", (e) => { const b = e.target.closest("button[data-r]"); if (b) reiter(b.dataset.r); });
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-geh]"); if (g) { e.preventDefault(); reiter(g.dataset.geh, g.dataset.filter, g.dataset.oeffne); }
});

function zustand(g) {
  if (g.gesperrt) return { k: "problem", art: "rot", text: "gesperrt" };
  if (g.ende_rest !== null && g.ende_rest !== undefined) {
    if (g.ende_rest < 0) return { k: "problem", art: "rot", text: "abgelaufen" };
    if (g.ende_rest <= 30) return { k: "bald", art: "warn", text: "läuft bald ab" };
    return { k: "aktiv", art: "ok", text: "aktiv" };
  }
  if (g.aktiviert_text) return { k: "aktiv", art: "ok", text: "aktiv" };
  if (g.fest) {
    if (g.rest_tage !== null && g.rest_tage < 0) return { k: "problem", art: "rot", text: "beendet" };
    return { k: g.rest_tage !== null && g.rest_tage <= 30 ? "bald" : "aktiv", art: g.rest_tage !== null && g.rest_tage <= 30 ? "warn" : "ok", text: "von Hand" };
  }
  return { k: "neu", art: "neu", text: "neu · nicht aktiviert" };
}
function istNeu(g) { return !g.gesperrt && !g.aktiviert_text && !g.fest; }
function adminGid() { return info && info.uebersicht && info.uebersicht.admin_geraet ? info.uebersicht.admin_geraet.gid : ""; }

function vorratZeigen(i) {
  if (!$("#vorrat-kurz")) return;
  const w = i.vorrat_wirksam || 1;
  $("#vorrat-kurz").textContent = w > 1 ? "kleines System · " + w + " Tage" + (i.vorrat_bis_text ? " · bis " + i.vorrat_bis_text : "") : "groß · 1 Tag";
  if (document.activeElement !== $("#vorrat-tage")) $("#vorrat-tage").value = i.vorrat_tage || 1;
}
async function vorratSetzen(t) {
  const r = await api("/w/api/tag/vorrat", { tage: t });
  melden(r.ok ? (r.tage === 1 ? "Vorrat: 1 Tag – großer Betrieb, ab dem nächsten Tagespaket täglich." : "Vorrat: " + r.wirksam + " Tage im Voraus" + (r.wirksam < r.tage ? " (mehr passt bei so vielen Geräten nicht in ein Paket)" : "") + " – gilt ab dem nächsten Tagespaket.") : (r.fehler || "Nicht möglich"), r.ok);
  laden();
}
if ($("#vorrat-setzen")) {
  $("#vorrat-setzen").onclick = () => vorratSetzen(parseInt($("#vorrat-tage").value, 10));
  $("#vorrat-gross").onclick = () => vorratSetzen(1);
}
async function laden() {
  try { info = await api("/w/api/tag/info"); if (info && info.gesperrt) return; } catch (x) {
    $("#kopf").textContent = "Server nicht erreichbar";
    $("#puls").className = "puls fehler"; $("#puls-text").textContent = "Werkstatt-Server nicht erreichbar";
    return;
  }
  const i = info;
  $("#kopf").innerHTML = "Heute: <b>" + tagText(i.tag) + "</b> (Tag " + i.tag + (i.test && i.offset_tage ? ", Testzeit +" + i.offset_tage + " Tage" : "") + ") · Handys: <b>" + i.gesamt + "</b>";
  $("#siegel").textContent = i.ws_pub;
  vorratZeigen(i);
  if ($("#ca-fp")) $("#ca-fp").textContent = i.ca_fp || "noch kein Zertifikat – Werkstatt mit WLAN (nur Medion + iPhone im Netz) neu starten";
  if (i.kurier_url && $("#kurierUrl") && !$("#kurierUrl").dataset.gesetzt) { $("#kurierUrl").value = i.kurier_url; $("#kurierUrl").dataset.gesetzt = "1"; }
  $("#erstellt").textContent = i.erstellt ? "Schlüssel angelegt: " + i.erstellt : "";
  $("#testblock").classList.toggle("weg", !i.test);
  $("#reset-zeile").classList.toggle("weg", !i.test);
  if (i.test) { $("#band").textContent = "TESTMODUS · Offline-Laptop"; $("#band").className = "test"; $("#zeit-text").textContent = "Testzeit: +" + i.offset_tage + " Tage"; }
  $("#geraete-zahl").textContent = i.geraete.length + (i.anzahl_test ? " + " + i.anzahl_test : "");
  $("#log").textContent = (i.ereignisse || []).slice().reverse().join("\n");
  for (const g of [...auswahl]) if (!i.geraete.some((x) => x.gid === g)) auswahl.delete(g);
  geraeteZeigen();
  auswahlZeigen();
  uebersichtZeigen(i.uebersicht);
  aufmerksamZeigen();
  fahrtZeigen();
  problemeZeigen();
  vorbereitungZeigen();
  codesLaden();
  if ($("#neuanfang")) {
    const na = i.neuanfang || {}, bereit = !!na.aktiv_zeit && !na.aktiv_zuviel;
    $("#neuanfang").disabled = !bereit;
    if ($("#neuanfang-warum")) $("#neuanfang-warum").textContent = bereit
      ? "Aktiv-Liste vom Server: " + wann(na.aktiv_zeit) + " (" + Number(na.aktiv_n) + " Kuriere)" + (na.neu1_unterwegs ? " · der letzte Neuanfang reist noch im Tagespaket mit (bis der Server quittiert)" : "")
      : na.aktiv_zuviel ? "Gesperrt: der Server meldet " + Number(na.aktiv_zuviel) + " aktive Kuriere – mehr als in einen Neuanfang passen."
      : "Gesperrt: noch keine Liste der aktiven Kuriere vom Server. Erst einen Rückfilm lesen, der sie enthält (der Server schickt sie, sobald sie sich ändert).";
  }
}

function gefiltert() {
  if (!info) return [];
  const q = $("#suche").value.trim().toLowerCase(), f = $("#filter").value;
  return info.geraete.filter((g) => (!q || String(g.name).toLowerCase().includes(q) || String(g.kunde || "").toLowerCase().includes(q) || g.gid.includes(q)) && (f === "alle" || zustand(g).k === f));
}
const offenKopplung = new Set(["verb", "offk", "online"]), offenKurier = new Set(), kEingabe = {};
let letzteKopplung = "";
function kurierAnsicht() {
  const namen = info.kurier_namen || {}, frueher = info.offline_kuriere || {}, kurAlle = info.kuriere || [], vor = {};
  for (const x of kurAlle) vor[x.k] = x.vor;
  const verb = info.geraete.filter((g) => g.kurier_an === true), ohne = info.geraete.filter((g) => g.kurier_an !== true);
  const gebunden = {}; for (const g of verb) if (g.kurier_k) gebunden[g.kurier_k] = g;
  const probleme = {}; for (const p of info.probleme || []) { const k = String(p.adr || "").slice(0, 8); if (k) (probleme[k] = probleme[k] || []).push(p); }
  const nachr = {}; for (const x of info.kurier_nachrichten || []) (nachr[x.k] = nachr[x.k] || []).push(x);
  const zahl = {}, nameVon = (kk) => String(namen[kk] || ((info.anmeldungen || {})[kk] || {}).name || "").trim().toLowerCase();
  for (const kk of new Set(kurAlle.map((x) => x.k).concat(Object.keys(info.anmeldungen || {})))) { const n = nameVon(kk); if (n) zahl[n] = (zahl[n] || 0) + 1; }
  const doppelt = (kk) => { const n = nameVon(kk); return n && zahl[n] > 1 ? zahl[n] : 0; };
  const weg = info.kurier_ueberall_weg || {};
  const echt = (kk) => !weg[kk] && !!(namen[kk] || (info.anmeldungen || {})[kk]);
  return { namen, frueher, vor, verb, ohne, gebunden, probleme, nachr, alle: kurAlle, doppelt, weg, echt };
}
function kurierTitel(A, kk) { if (kk === "aaaaaaaa") return "Support (Homepage)"; if (kk === "bbbbbbbb") return "Bestellung (Homepage)"; return A.namen[kk] ? sauber(A.namen[kk]) : (info.anmeldungen || {})[kk] ? "„" + sauber(info.anmeldungen[kk].name) + "“ (noch nicht benannt)" : "OFFK3Y " + kk; }
function anmText(kk, trenner) {
  const a = (info.anmeldungen || {})[kk]; if (!a) return "";
  const z = [];
  z.push("Eingegebener Name <b>" + sauber(a.name) + "</b>" + ((a.namen || []).length ? " <small>(vorher: " + a.namen.map(sauber).join(", ") + ")</small>" : ""));
  z.push(a.wort ? "Support-Wort <b class=\"sw\">" + sauber(a.wort) + "</b>" : "Support-Wort <small>noch keins</small>");
  if (a.zeit) z.push("Angemeldet am " + new Date(a.zeit).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " Uhr");
  if (a.handy) z.push("Handy " + sauber(a.handy) + (a.bild ? " · Bildschirm " + sauber(a.bild) : "") + (a.app ? " · als App installiert" : " · im Browser"));
  if (a.nr) z.push("Sicherheitsnummer <code>" + sauber(a.nr) + "</code>");
  z.push("OFFK3Y " + sauber(a.ver || "") + (a.sprache ? " · Sprache " + sauber(a.sprache) : "") + " · Nummer <code>" + kk + "</code>");
  return z.join(trenner || "<br>");
}
function verlauf(p, zeile) {
  const v = (p.antworten || []).map((x, i) => ({ z: x.zeit, h: "<small>Antwort " + wann(x.zeit) + " · " + NACHR_STATUS((p.status || [])[i]) + ":</small> " + sauber(x.text) }))
    .concat((p.nachtraege || []).map((x) => ({ z: x.zeit, h: "<small>Kunde " + wann(x.zeit) + ":</small> " + sauber(x.text).replace(/\n/g, "<br>") })));
  return v.sort((a, b) => a.z - b.z).map((x) => zeile(x.h)).join("");
}
function erstmals(kk) {
  const s = info.kurier_seit || {};
  if (!Object.keys(s).length) return "";
  if (s[kk] === undefined) return " · <b>alt</b> (schon vor dem 13.12.2026 da)";
  return " · erstmals am " + new Date(s[kk] * 86400000).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function kurierKarte(A, kk, art) {
  const offenP = (A.probleme[kk] || []).filter((p) => !p.erledigt), rot = offenP.length > 0;
  const vorT = (n) => n === null || n === undefined ? "" : n <= 0 ? "heute aktiv" : n === 1 ? "gestern aktiv" : "vor " + n + " Tagen aktiv";
  const chip = art === "verb" ? '<span class="chip ok">gekoppelt</span>' : art === "offk" ? '<span class="chip">OFFK3Y-Kurier ohne Gerät</span>' : '<span class="chip">OFFK3Y ohne Gerät</span>';
  const g = A.gebunden[kk] || (A.frueher[kk] && info.geraete.find((x) => x.gid === A.frueher[kk].gid));
  const gText = A.gebunden[kk] ? "Gekoppelt mit " : A.frueher[kk] ? (g && g.ende_rest !== null && g.ende_rest !== undefined && g.ende_rest < 0 ? "OFFK3Y-Gerät nicht wieder aktiviert: " : "OFFK3Y-Gerät getrennt: ") : "";
  const geraet = g ? gText + '<a href="#" data-geh="geraete" data-oeffne="' + g.gid + '">' + geraetName(g) + "</a> <code>" + g.gid.slice(0, 8) + "</code>"
    : A.frueher[kk] ? gText + "Gerät aus der Werkstatt gelöscht" : "Noch nie mit einem OFFK3Y-Gerät verbunden.";
  const probleme = (A.probleme[kk] || []).slice().reverse().map((p) => '<div class="problem' + (p.erledigt ? " erledigt" : "") + '"><b>' + wann(p.zeit) + "</b>" + (p.erledigt ? " · erledigt" : "") + "<br>" +
    sauber(p.text).replace(/\n/g, "<br>") + verlauf(p, (h) => "<br>" + h) +
    (p.erledigt ? "" : '<textarea class="nachricht-text" data-k-problem="' + p.id + '" maxlength="400" placeholder="Antwort (erscheint in seinem OFFK3Y als Fenster)">' + sauber(kEingabe["p" + p.id] || "") + "</textarea>" +
      '<div class="reihe"><button class="klein" data-k-problem-antwort="' + p.id + '">Antworten</button><button class="zweit klein" data-k-problem-erledigt="' + p.id + '">Erledigt</button></div>') + "</div>").join("");
  const alt = (A.nachr[kk] || []).filter((x) => !x.antwort).slice(-3).map((x) => "<small>" + wann(x.zeit) + " · " + NACHR_STATUS(x.status) + ":</small> " + sauber(x.text)).join("<br>");
  return '<details class="kurier' + (rot ? " rot" : "") + '" data-k="' + kk + '"' + (offenKurier.has(kk) ? " open" : "") + "><summary>" +
    '<span class="k-name">' + kurierTitel(A, kk) + "</span> <code>" + kk + "</code> " + chip + (rot ? ' <span class="chip falsch">⚠ Problem gemeldet</span>' : "") +
    ((info.kurier_ueberall_weg || {})[kk] ? ' <span class="chip falsch">überall gelöscht</span>' : (info.kurier_sperre || {})[kk] ? ' <span class="chip falsch">gesperrt</span>' : "") +
    (A.doppelt(kk) ? ' <span class="chip falsch">Name ' + A.doppelt(kk) + '× vorhanden</span>' : "") +
    (A.vor[kk] !== undefined ? " <small>" + vorT(A.vor[kk]) + "</small>" : "") + '<span class="pfeil">›</span></summary><div class="innen2">' +
    ((info.anmeldungen || {})[kk] ? '<div class="feld"><h3>Anmeldung</h3><p>' + anmText(kk) + "</p></div>" : "") +
    '<div class="feld"><h3>OFFK3Y</h3><p>Nummer <code>' + kk + "</code>" + (A.vor[kk] !== undefined ? " · " + vorT(A.vor[kk]) : " · zur Zeit nicht aktiv") + erstmals(kk) + "<br>" + geraet + "</p>" +
      '<div class="reihe"><button class="zweit klein" data-kname="' + kk + '" data-name="' + sauber(A.namen[kk] || ((info.anmeldungen || {})[kk] || {}).name || "") + '">' + (A.namen[kk] ? "Umbenennen …" : "Benennen …") + "</button>" +
      ((info.kurier_sperre || {})[kk] ? '<button class="klein" data-ksperre="' + kk + '" data-an="0" data-name="' + kurierTitel(A, kk) + '">Entsperren …</button>'
        : '<button class="rot klein" data-ksperre="' + kk + '" data-an="1" data-name="' + kurierTitel(A, kk) + '">Sperren …</button>') +
      ((info.kurier_ueberall_weg || {})[kk] ? "" : '<button class="rot klein" data-kueberall="' + kk + '" data-name="' + kurierTitel(A, kk) + '">Überall löschen …</button>') +
      '<button class="rot klein" data-kweg="' + kk + '" data-name="' + kurierTitel(A, kk) + '">Aus der Liste löschen …</button></div>' +
      ((info.kurier_ueberall_weg || {})[kk] ? '<p class="leise">Überall gelöscht am ' + wann(info.kurier_ueberall_weg[kk]) + " – gesperrt; jedes andere OFFK3Y entfernt ihn still aus seinen Kontakten (samt Chats).</p>" : "") +
      ((info.kurier_sperre || {})[kk] ? '<p class="leise">Gesperrt seit ' + wann(info.kurier_sperre[kk].seit) + " – kein Senden an ihn, kein Abholen; seine App zeigt „Zugang gesperrt – auf offk3y.de unter Support melden“.</p>" : "") + "</div>" +
    (probleme ? '<div class="feld"><h3>Gemeldete Probleme</h3>' + probleme + "</div>" : "") +
    '<div class="feld"><h3>Nachricht an dieses OFFK3Y</h3><p>Erscheint in seinem OFFK3Y als rotes Fenster – kommt mit dem nächsten Tagespaket.' + (alt ? "<br>" + alt : "") + "</p>" +
      '<textarea class="nachricht-text" data-k-text="' + kk + '" maxlength="400" placeholder="Text (höchstens 400 Zeichen)">' + sauber(kEingabe["k" + kk] || "") + "</textarea>" +
      '<div class="reihe"><button class="klein" data-k-senden="' + kk + '">Nachricht senden</button></div></div>' +
    "</div></details>";
}
function kopplungZeigen() {
  const box = $("#kopplung"); if (!box || !info) return;
  const a = document.activeElement; if (box.contains(a) && a.tagName === "TEXTAREA") return;
  const A = kurierAnsicht();
  const hatP = (kk) => (A.probleme[kk] || []).some((p) => !p.erledigt) ? 1 : 0;
  const oben = (x, y) => hatP(y) - hatP(x) || ((A.vor[x] ?? 999) - (A.vor[y] ?? 999));
  const verbK = A.verb.map((g) => g.kurier_k).filter(Boolean).sort(oben);
  const offAlle = Object.keys(A.frueher).filter((kk) => !A.gebunden[kk]).sort(oben);
  const onAlle = [...new Set(A.alle.map((x) => x.k).concat(Object.keys(info.anmeldungen || {})))].filter((kk) => !A.gebunden[kk] && !A.frueher[kk]).sort(oben);
  const offK = offAlle.filter((kk) => !A.weg[kk]), onK = onAlle.filter((kk) => A.echt(kk));
  const ausK = offAlle.filter((kk) => A.weg[kk]).concat(onAlle.filter((kk) => !A.echt(kk)));
  const gName = (g) => '<a href="#" data-geh="geraete" data-oeffne="' + g.gid + '">' + geraetName(g) + "</a> <code>" + g.gid.slice(0, 8) + "</code>";
  const block = (id, titel, n, inhalt, leer) => '<details class="klapp" data-kopplung="' + id + '"' + (offenKopplung.has(id) ? " open" : "") + "><summary>" + titel +
    ' <span class="chip">' + n + '</span></summary><div class="innen">' + (inhalt || "<p>" + leer + "</p>") + "</div></details>";
  const ohneKurierK = A.verb.filter((g) => !g.kurier_k);
  const html = block("verb", "Gekoppelt – OFFK3Y und OFFK3Y-Gerät", A.verb.length, verbK.map((kk) => kurierKarte(A, kk, "verb")).join("") +
      ohneKurierK.map((g) => '<div class="kz">' + gName(g) + ' <small>OFFK3Y-Nummer kommt mit dem nächsten Rückfilm</small></div>').join(""), "Noch kein Gerät gekoppelt.") +
    block("offk", "OFFK3Y-Kuriere ohne Gerät", offK.length, offK.map((kk) => kurierKarte(A, kk, "offk")).join(""), "Keiner – jeder OFFK3Y-Kurier ist gekoppelt.") +
    block("ohne", "OFFK3Y-Geräte ohne Verbindung", A.ohne.length,
      A.ohne.map((g) => '<div class="kz">' + gName(g) + (g.kurier_an === false ? " <small>OFFK3Y getrennt</small>" : " <small>noch nie verbunden</small>") + "</div>").join(""), "Keins.") +
    block("online", "OFFK3Y ohne Gerät (nie gekoppelt)", onK.length, onK.map((kk) => kurierKarte(A, kk, "online")).join(""), A.alle.length ? "Keiner." : "Kommt mit dem nächsten Rückfilm.") +
    block("aus", "Ausgeblendet – alte App oder nie fertig angemeldet", ausK.length,
      (ausK.length ? '<p style="color:var(--leise);margin:0 0 10px">Keine Mitglieder: „überall gelöscht“ = alte App, gesperrt (keine Post, kein Senden). Ohne Namen = Einrichtung nie fertig, kein Name eingegeben. Wer die neue App installiert und sich anmeldet, erscheint mit neuer Nummer oben.</p>' : "") +
      ausK.map((kk) => kurierKarte(A, kk, A.frueher[kk] ? "offk" : "online")).join(""), "Keiner.");
  rundZahlen(verbK.concat(offK), onK);
  if (html !== letzteKopplung) { letzteKopplung = html; box.innerHTML = html; }
  kSucheAnwenden();
}
function kSucheAnwenden() {
  const f = $("#k-suche"), box = $("#kopplung"); if (!f || !box) return;
  const q = f.value.trim().toLowerCase(), qz = q.replace(/\s/g, "");
  for (const d of box.querySelectorAll("details.kurier")) {
    const kk = d.dataset.k, a = (info.anmeldungen || {})[kk] || {};
    const text = [kk, (info.kurier_namen || {})[kk], a.name, a.wort, a.nr].concat(a.namen || []).join(" ").toLowerCase();
    const passt = !q || text.includes(q) || (qz.length >= 4 && text.replace(/\s/g, "").includes(qz));
    d.classList.toggle("such-weg", !passt);
    if (q && passt && !d.open) { d.open = true; const k = d.closest("details.klapp"); if (k) k.open = true; }
  }
}
$("#k-suche").addEventListener("input", kSucheAnwenden);
function kurierOeffnen(kk) {
  offenKurier.add(kk);
  const A = kurierAnsicht();
  offenKopplung.add(A.gebunden[kk] ? "verb" : A.frueher[kk] ? "offk" : "online");
  letzteKopplung = ""; reiter("geraete");
  setTimeout(() => { const d = document.querySelector('#kopplung details.kurier[data-k="' + kk + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: "center" }); } }, 50);
}
$("#kopplung").addEventListener("toggle", (e) => {
  const d = e.target; if (!d || !d.dataset) return;
  if (d.dataset.kopplung) { if (d.open) offenKopplung.add(d.dataset.kopplung); else offenKopplung.delete(d.dataset.kopplung); }
  if (d.dataset.k) { if (d.open) offenKurier.add(d.dataset.k); else offenKurier.delete(d.dataset.k); }
}, true);
$("#kopplung").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.kText) kEingabe["k" + t.dataset.kText] = t.value;
  if (t.dataset.kProblem) kEingabe["p" + t.dataset.kProblem] = t.value;
});
$("#kopplung").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.kname) {
    const n = prompt("Name für OFFK3Y " + b.dataset.kname + " (nur hier in der Werkstatt):", b.dataset.name || "");
    if (n === null) return;
    const r = await api("/w/api/tag/kname", { k: b.dataset.kname, name: n.trim() });
    melden(r.ok ? "OFFK3Y benannt ✓" : "Benennen nicht möglich", r.ok);
  } else if (b.dataset.ksperre) {
    const an = b.dataset.an === "1";
    if (!confirm(an ? "„" + b.dataset.name + "“ (" + b.dataset.ksperre + ") SPERREN?\n\nAb dem nächsten Tagespaket bekommt er keine Nachrichten mehr, niemand kann ihm schreiben, und seine App zeigt: „Zugang gesperrt – bitte auf offk3y.de unter Support melden“."
      : "„" + b.dataset.name + "“ (" + b.dataset.ksperre + ") wieder freigeben?\n\nAb dem nächsten Tagespaket läuft sein OFFK3Y wieder normal.")) return;
    const r = await api("/w/api/tag/ksperre", { k: b.dataset.ksperre, an });
    melden(r.ok ? (an ? "Gesperrt – gilt ab dem nächsten Tagespaket." : "Freigegeben – gilt ab dem nächsten Tagespaket.") : (r.fehler || "Nicht möglich"), r.ok);
  } else if (b.dataset.kueberall) {
    const n = prompt("„" + b.dataset.name + "“ (" + b.dataset.kueberall + ") ÜBERALL LÖSCHEN?\n\nAb dem nächsten Tagespaket ist er gesperrt, und jedes andere OFFK3Y entfernt ihn still aus seinen Kontakten – samt Chats. Das lässt sich nicht rückgängig machen (Kontakte müssten neu gescannt werden).\n\nZur Bestätigung den Namen (oder die OFFK3Y-Nummer) eintippen:", "");
    if (n === null) return;
    const r = await api("/w/api/tag/kueberall", { k: b.dataset.kueberall, name: n });
    melden(r.ok ? "Überall gelöscht – gilt ab dem nächsten Tagespaket." : (r.fehler || "Nicht möglich"), r.ok);
  } else if (b.dataset.kweg) {
    if (!confirm("„" + b.dataset.name + "“ (" + b.dataset.kweg + ") aus der Werkstatt-Liste löschen?\n\nBenutzt dieses OFFK3Y die App später wieder, steht es wieder in der Liste (ohne Namen).")) return;
    const r = await api("/w/api/tag/kweg", { k: b.dataset.kweg });
    melden(r.ok ? "Aus der Liste gelöscht ✓" : "Löschen nicht möglich", r.ok);
    offenKurier.delete(b.dataset.kweg);
  } else if (b.dataset.kSenden) {
    const kk = b.dataset.kSenden, text = (kEingabe["k" + kk] || "").trim();
    if (!text) { melden("Bitte erst eine Nachricht schreiben.", false); return; }
    const r = await api("/w/api/tag/knachricht", { k: kk, text });
    melden(r.ok ? "Nachricht gespeichert – kommt mit dem nächsten Tagespaket beim OFFK3Y an." : (r.fehler || "Nicht möglich"), r.ok);
    if (r.ok) delete kEingabe["k" + kk];
  } else if (b.dataset.kProblemAntwort) {
    const id = b.dataset.kProblemAntwort, text = (kEingabe["p" + id] || "").trim();
    if (!text) { melden("Bitte erst eine Antwort schreiben.", false); return; }
    const r = await api("/w/api/tag/problem", { id: +id, text });
    melden(r.ok ? "Antwort gespeichert – kommt mit dem nächsten Tagespaket beim Kunden an." : (r.fehler || "Nicht möglich"), r.ok);
    if (r.ok) delete kEingabe["p" + id];
  } else if (b.dataset.kProblemErledigt) {
    const r = await api("/w/api/tag/problem", { id: +b.dataset.kProblemErledigt, erledigt: true });
    melden(r.ok ? "Als erledigt markiert ✓" : "Nicht möglich", r.ok);
  } else return;
  letzteKopplung = ""; letzteProbleme = ""; laden();
});
function geraeteZeigen(erzwingen) {
  if (!info) return;
  kopplungZeigen();
  const t = $("#tabelle"), a = document.activeElement;
  if (!erzwingen && t.contains(a) && (a.tagName === "SELECT" || (a.tagName === "INPUT" && a.type !== "checkbox") || a.tagName === "TEXTAREA")) return;
  const i = info, stufen = stufenVon(), admin = adminGid();
  const laufzeitText = (g) => {
    const rest = g.rest_tage;
    if (g.ende_text) return (g.ende_rest < 0 ? "Abgelaufen seit " + g.ende_text : "Tagescodes bis " + g.ende_text + " · noch " + g.ende_rest + " Tage") + (g.aktiviert_text ? " · aktiviert " + g.aktiviert_text : "");
    if (g.fest) return rest < 0 ? "GESPERRT – Ende " + g.bis_text : "Von Hand gesetzt: bis " + g.bis_text + " · noch " + rest + " Tage";
    return (g.aktiviert_text ? "Aktiviert " + g.aktiviert_text + " · " : "Noch nicht aktiviert · ") + "gekauft " + g.gekauft + " Mon. ab Aktivierung · aktivierbar bis " + (g.frist_text || "–") + " · spätestens bis " + g.bis_text;
  };
  const kurz = (g) => g.ende_text ? (g.ende_rest < 0 ? "seit " + g.ende_text : "bis " + g.ende_text) : g.fest ? "von Hand bis " + g.bis_text : "aktivierbar bis " + (g.frist_text || "–");
  const zeile = (g) => {
    const z = zustand(g), name = geraetName(g);
    const laufzeit = '<div class="feld"><h3>Laufzeit</h3><p>' + laufzeitText(g) + "</p>" +
      '<div class="reihe"><span class="titel">Nachkauf</span><select data-lz-sel="' + g.gid + '" aria-label="Nachkauf" title="vor Ablauf: ans Ende angehängt · nach Ablauf: startet, sobald der Kunde sich innerhalb von 2 Monaten wieder verbindet">' +
        stufen.map((m) => '<option value="' + m + '" data-lz="' + g.gid + '" data-m="' + m + '">+' + m + " Monate</option>").join("") +
        '</select><button class="klein" data-lz-buchen="' + g.gid + '">Buchen</button></div>' +
      '<div class="reihe"><span class="titel">Tarif</span><select data-tarif-sel="' + g.gid + '" aria-label="Tarif" title="Tarif des Käufers – Laufzeit startet bei der ersten OFFK3Y-Verbindung">' +
        stufen.map((m) => '<option value="' + m + '" data-tarif="' + g.gid + '" data-m="' + m + '"' + (g.tarif === m ? " selected" : "") + ">Tarif " + m + " Mon.</option>").join("") +
        "</select></div>" +
      '<details class="klapp" data-sonder="' + g.gid + '"' + (offenSonder.has(g.gid) ? " open" : "") + '><summary>Sonderfall <span>Tage setzen · Aktivierung</span></summary><div class="innen">' +
        '<div class="reihe"><input class="lz-rest" type="number" value="' + (restEingabe[g.gid] !== undefined ? restEingabe[g.gid] : 30) + '" data-gid="' + g.gid + '" min="-30" max="800" aria-label="Tage">' +
        '<button class="zweit klein" data-lzrest="' + g.gid + '" title="Sonderfall: Ende = heute + diese Tage (-1 = sofort abgelaufen)">Tage setzen</button></div>' +
        (g.fest ? "" : '<div class="reihe"><button class="zweit klein" data-frist="' + g.gid + '" title="Kunde hat die 2-Monats-Frist verstreichen lassen und meldet sich: neue 2 Monate zum Aktivieren bzw. für den Nachkauf">Aktivierung freigeben</button></div>') +
      "</div></details></div>";
    const freigabe = (g.freigabe ? '<p><span class="chip ok">Freigabe im Paket seit ' + wann(g.freigabe) + "</span></p>" : "") +
      (g.gesperrt ? (g.notaus_server && g.notaus_server.st === 1 ? '<p><span class="chip ok">✓ Sperre beim Server angekommen</span></p>'
        : g.notaus_server && g.notaus_server.st === 2 ? '<p><span class="chip ok">✓ Sperre beim Server – Gerät war nie verbunden</span></p>'
        : '<p><span class="chip">Sperre wartet auf Tagespaket/Rückfilm</span></p>') : "");
    const sperre = '<div class="feld"><h3>Sperre</h3>' + (g.gesperrt
      ? "<p>Gesperrt – Werkstatt-Not-Aus oder vom Kunden als verloren gemeldet. <b>Freigeben</b> hebt beides auf; danach verbindet sich das Handy neu mit einem OFFK3Y.</p>" + freigabe +
        '<div class="reihe"><button class="klein" data-frei="' + g.gid + '">Freigeben</button><button class="zweit klein" data-gid="' + g.gid + '" data-an="0">Nur Not-Aus aufheben</button></div>'
      : "<p>Not-Aus nimmt das Gerät aus allen künftigen Tagespaketen (kein Tagescode mehr, auch nicht über ein anderes OFFK3Y).</p>" + freigabe +
        '<div class="reihe"><button class="zweit klein" data-gid="' + g.gid + '" data-an="1">Not-Aus</button><button class="zweit klein" data-frei="' + g.gid + '" title="hebt eine „Gerät verloren“-Sperre beim OFFK3Y-Server auf">Freigeben</button></div>') + "</div>";
    const kurier = '<div class="feld"><h3>OFFK3Y des Käufers</h3><p>' + (g.res
        ? (resIstNr(g.res) ? "Nur das OFFK3Y mit dieser Sicherheitsnummer kann verbinden: <code>" : "Nur dieses OFFK3Y kann verbinden: <code>") + resMitP(g.res) + "</code>"
        : "Nicht reserviert – jedes OFFK3Y kann verbinden.") + "</p>" +
      '<div class="reihe"><input type="text" class="res-code" data-res-gid="' + g.gid + '" value="' + sauber(resEingabe[g.gid] || "") + '" placeholder="' + RES_HINWEIS + '" aria-label="Sicherheitsnummer oder OFFK3Y-Code des Käufers" autocomplete="off"></div>' +
      '<div class="reihe"><button class="klein" data-res-setzen="' + g.gid + '">' + (g.res ? "Ändern" : "Reservieren") + '</button><button class="zweit klein" data-res-foto="' + g.gid + '">Aus Foto</button>' +
      (g.res ? '<button class="zweit klein" data-res-weg="' + g.gid + '">Entfernen</button>' : "") + "</div>" +
      "<p>Gerät zurückbekommen (z. B. nach einer Vorführung)? <b>Zurücknehmen</b> löst die Verbindung zum bisherigen OFFK3Y still – keine Umleitung, " +
      "dessen Kontakte merken nichts, sein OFFK3Y läuft ohne Gerät weiter. Danach lässt sich das Gerät wie neu verbinden.</p>" +
      (g.zurueck ? '<p><span class="chip ok">Zurücknahme im Paket seit ' + wann(g.zurueck) + "</span></p>" : "") +
      '<div class="reihe"><button class="zweit klein" data-zurueck="' + g.gid + '">Gerät zurücknehmen</button></div>' +
      (g.falsch ? '<div class="falsch-meldung"><p><b>⚠ Falsches OFFK3Y gemeldet</b> (' + wann(g.falsch.zeit) + ')<br>Reserviert: <code>' + resMitP(g.res) + "</code><br>Gescannt: <code>" +
        (g.falsch.nr ? resMitP(g.falsch.nr) : "OFFK3Y " + sauber(g.falsch.adr.slice(0, 8)) + "…") + "</code><br>Nur ein Zahlendreher? Dann freigeben. Ganz andere Nummer? Erst mit dem Kunden sprechen.</p>" +
        (g.falsch.nr ? '<div class="reihe"><button class="klein" data-falsch-frei="' + g.gid + '">Dieses OFFK3Y freigeben</button></div>' : "") +
        '<textarea class="nachricht-text" data-nachr-gid="' + g.gid + '" data-nachr-ziel="gemeldet" maxlength="400" placeholder="Nachricht an dieses OFFK3Y (erscheint als rotes Fenster)">' + sauber(nachrEingabe[g.gid + "gemeldet"] || "") + '</textarea>' +
        '<div class="reihe"><button class="zweit klein" data-nachr-senden="' + g.gid + '" data-ziel="gemeldet">Nachricht an dieses OFFK3Y</button></div></div>' : "") + "</div>";
    const verbText = g.kurier_an === true ? '<span class="chip ok">mit OFFK3Y verbunden</span>' : g.kurier_an === false ? '<span class="chip falsch">mit keinem OFFK3Y verbunden</span>' : '<span class="chip">Verbindung: noch keine Rückmeldung</span>';
    const abgText = g.abgeholt_text ? "Letzter Tagescode abgeholt: <b>" + (g.abgeholt_vor === 0 ? "heute" : g.abgeholt_vor === 1 ? "gestern" : g.abgeholt_text + " (vor " + g.abgeholt_vor + " Tagen)") + "</b>" : "Letzter Tagescode abgeholt: –";
    const geraet = '<div class="feld"><h3>Gerät</h3><p>' + verbText + "<br>" + abgText + "</p><p>" + (g.kunde ? "Kunde <b>" + sauber(g.kunde) + "</b> · " + sauber(g.name) + "<br>" : "") + "Nummer <code>" + g.gid + "</code><br>Registriert " + wann(g.reg) + (g.handy ? "<br>Handy " + sauber(g.handy) : "") +
      (g.gid === admin ? "<br>Admin seit " + info.uebersicht.admin_geraet.seit : "") + "</p>" +
      '<div class="reihe"><button class="zweit klein" data-umbenennen="' + g.gid + '" data-name="' + name + '" title="Namen nur hier in der Werkstatt">Umbenennen …</button>' +
      '<button class="rot klein" data-weg="' + g.gid + '" data-name="' + name + '" title="Handy aus der Werkstatt löschen">Löschen …</button></div></div>' +

      '<div class="feld"><h3>Nachricht an den Kunden</h3><p>' + (g.kurier_gebunden ? "Geht an das OFFK3Y <code>" + sauber(g.kurier_gebunden) + "</code>, das das Gerät selbst bestätigt hat (vom Gerät unterschrieben)"
        : "<b>Ohne bestätigten Kurier – nicht zustellbar.</b> Wähle das OFFK3Y des Kunden (nur mit bestätigtem Ausweis)") + " – erscheint dort als rotes Fenster. Kommt mit dem nächsten Tagespaket.</p>" +
      '<div class="reihe"><select data-nachr-k="' + g.gid + '" aria-label="OFFK3Y für die Nachricht"><option value="">' + (g.kurier_gebunden ? "vom Gerät bestätigtes OFFK3Y" : ausweisKuriere ? "OFFK3Y wählen …" : "Liste wird geladen …") + "</option>" +
        (ausweisKuriere || []).map((k) => '<option value="' + sauber(k.k) + '"' + (nachrKurier[g.gid] === k.k ? " selected" : "") + ">" + sauber(k.k) + (k.name ? " · " + sauber(k.name) : "") + "</option>").join("") + "</select></div>" +
      (g.nachrichten && g.nachrichten.length ? "<p>" + g.nachrichten.map((x) => "<small>" + wann(x.zeit) + (x.wie === "gemeldet" || (!x.wie && x.art === 1) ? " · an gemeldetes OFFK3Y" : x.wie === "gewaehlt" ? " · an gewähltes OFFK3Y " + sauber(x.k || "") : x.wie === "gebunden" ? " · an bestätigtes OFFK3Y " + sauber(x.k || "") : "") + " · " + NACHR_STATUS(x.status) + ":</small> " + sauber(x.text)).join("<br>") + "</p>" : "") +
      '<textarea class="nachricht-text" data-nachr-gid="' + g.gid + '" data-nachr-ziel="geraet" maxlength="400" placeholder="Text (höchstens 400 Zeichen)">' + sauber(nachrEingabe[g.gid + "geraet"] || "") + '</textarea>' +
      '<div class="reihe"><button class="klein" data-nachr-senden="' + g.gid + '" data-ziel="geraet">Nachricht senden</button></div></div>';
    const quanten = '<div class="feld"><h3>Quantenschutz</h3><p>' + (g.quanten === "ok"
        ? '<span class="chip ok">✓ quantensicher</span> Die Tagescodes für dieses Gerät sind quantensicher.'
        : "Noch nicht eingerichtet. „Quanten-QR zeigen“ → am OFFK3Y-Gerät mit der Kamera scannen → die 6-stellige Prüfzahl vom Gerät hier eingeben.") + "</p>" +
      (g.quanten === "ok" || g.gesperrt ? "" : '<div class="reihe"><button class="klein" data-quanten="' + g.gid + '" data-name="' + name + '">Quanten-QR zeigen</button></div>') + "</div>" +
      '<div class="feld"><h3>Admin-Code</h3><p>' + (g.gesperrt ? "Gesperrt – kein Admin-Code."
        : "Öffnet am OFFK3Y-Gerät einmal das Admin-Fenster (Shop-Postfach, Geräte sperren, Center verbinden). Gilt 7 Tage, nur für dieses Gerät.") + "</p>" +
      (g.gesperrt ? "" : '<div class="reihe"><button class="zweit klein" data-admincode="' + g.gid + '" data-name="' + name + '">Admin-Code zeigen</button></div>') + "</div>";
    return '<details class="geraet" data-g="' + g.gid + '"' + (offen.has(g.gid) ? " open" : "") + "><summary>" +
      '<input type="checkbox" class="wahl" aria-label="auswählen" data-wahl="' + g.gid + '"' + (auswahl.has(g.gid) ? " checked" : "") + ">" +
      '<span class="name">' + name + (g.gid === admin ? ' <span class="chip admin">ADMIN</span>' : "") + (g.res ? ' <span class="chip res" title="Vorab-Kopplung: nur dieses OFFK3Y kann verbinden">' + resKurz(g.res) + "</span>" : "") +
      (g.falsch ? ' <span class="chip falsch" title="Ein anderes OFFK3Y wollte verbinden – Gerät aufklappen">⚠ Falsches OFFK3Y</span>' : "") +
      "<small>" + (g.kunde ? sauber(g.name) + " · " : "") + g.gid.slice(0, 8) + " · " + kurz(g) + "</small></span>" +
      '<span class="nr chip">Tarif ' + g.tarif + ' Mon.</span><span class="chip ' + z.art + '">' + z.text + '</span><span class="pfeil">›</span></summary>' +
      '<div class="details">' + laufzeit + sperre + kurier + quanten + geraet + "</div></details>";
  };
  const L = gefiltert();
  const html = (i.anzahl_test ? '<div class="eintrag"><span class="chip">+ ' + i.anzahl_test + " erfundene Test-Handys (nicht aufgelistet)</span></div>" : "") +
    (i.quanten_offen ? '<div class="eintrag"><span class="chip">Quantenschutz: noch ' + i.quanten_offen + (i.quanten_offen === 1 ? " Gerät" : " Geräte") + " offen – Gerät aufklappen → „Quanten-QR zeigen“</span></div>"
      : i.geraete.length ? '<div class="eintrag"><span class="chip ok">✓ Alle Geräte quantensicher</span></div>' : "") +
    (L.map(zeile).join("") || '<div class="eintrag"><div class="was">' + (i.geraete.length ? "Kein Gerät passt." : "Noch keine Geräte – ein Handy trägt sich bei der Einrichtung von selbst ein.") + "</div></div>");
  if (html === letzteListe && !erzwingen) return;
  letzteListe = html;
  t.innerHTML = html;
  auswahlZeigen();
}
let ausweisKuriere = null, ausweisZeit = 0, ausweisLaedt = false, ausweisJson = "";
async function ausweisKuriereHolen() {
  if (ausweisLaedt || (ausweisKuriere && Date.now() - ausweisZeit < 60000)) return;
  ausweisLaedt = true;
  try {
    const r = await api("/w/api/tag/ausweis_kuriere", {});
    if (r && r.ok) {
      const j = JSON.stringify(r.kuriere || []), anders = j !== ausweisJson || !ausweisKuriere;
      ausweisKuriere = r.kuriere || []; ausweisJson = j; ausweisZeit = Date.now();
      if (anders) geraeteZeigen(true);
    }
  } catch (x) {   }
  ausweisLaedt = false;
}
$("#tabelle").addEventListener("toggle", (e) => {
  const d = e.target; if (!d || d.tagName !== "DETAILS") return;
  if (d.dataset.g) { if (d.open) { offen.add(d.dataset.g); ausweisKuriereHolen(); } else offen.delete(d.dataset.g); }
  if (d.dataset.sonder) { if (d.open) offenSonder.add(d.dataset.sonder); else offenSonder.delete(d.dataset.sonder); }
}, true);
$("#suche").addEventListener("input", () => geraeteZeigen(true));
$("#filter").addEventListener("change", () => geraeteZeigen(true));

function uebersichtZeigen(u) {
  if (!u || !info) return;
  const offenC = u.codes_offen || {};
  const z = info.geraete.map(zustand);
  const zahl = (k) => z.filter((x) => x.k === k).length;
  const aktiv = zahl("aktiv") + zahl("bald"), bald = zahl("bald"), problem = zahl("problem");
  const k = (wert, text, art, geh, filter) => '<button class="kachel ' + (art || "") + '" data-geh="' + geh + '"' + (filter ? ' data-filter="' + filter + '"' : "") + "><b>" + wert + "</b><span>" + text + "</span></button>";
  $("#uebersicht").innerHTML = k(aktiv, "aktive Geräte", "ok", "geraete", "aktiv") + k(bald, "laufen in 30 Tagen ab", bald ? "warn" : "", "geraete", "bald") +
    k(problem, "abgelaufen oder gesperrt", problem ? "rot" : "", "geraete", "problem") +
    k((offenC["3"] || 0) + " · " + (offenC["6"] || 0) + " · " + (offenC["12"] || 0), "offene Codes 3 · 6 · 12 Mon." + (u.codes_monat ? " · " + u.codes_monat + " eingelöst (Monat)" : ""), "", "codes");
  $("#rueck-stand").textContent = u.rueck_zuletzt ? "Rückfilm zuletzt gelesen: " + wann(u.rueck_zuletzt) : "Rückfilm: noch nie gelesen (Kamera am Offline-Laptop, Film-Seite offen lassen).";
  const q = u.quittung;
  const st = (id, art, text) => { const e = $(id); e.className = "status " + art; e.querySelector("b").textContent = text; };
  st("#st-paket", q && q.heute ? "ok" : "warn", q ? (q.heute ? "✓ beim Server · " + uhrzeit(q.zeit) : "zuletzt " + q.tag + " – heute noch nicht") : "noch keine Quittung");
  st("#st-rueck", u.rueck_zuletzt && Date.now() - u.rueck_zuletzt < 3 * 3600000 ? "ok" : "warn", u.rueck_zuletzt ? vorText(u.rueck_zuletzt) : "noch nie gelesen");
  $("#puls").className = "puls " + (q && q.heute ? "ok" : "");
  $("#puls-text").textContent = q && q.heute ? "Server · Paket heute quittiert " + uhrzeit(q.zeit) : "Server · Paket heute noch nicht quittiert";
  const ag = u.admin_geraet;
  $("#admin-stand").textContent = ag ? "Admin: " + ag.name + " (" + ag.gid.slice(0, 8) + ") seit " + ag.seit
    : u.admin ? "Admin-Code gesetzt – noch von keinem OFFK3Y eingelöst (oder Rückweg noch nicht gelesen)." : "Noch kein Admin-Code.";
  const adminKurz = ag ? ag.name + " · " + ag.gid.slice(0, 8) : u.admin ? "Code gesetzt, noch nicht eingelöst" : "noch keiner";
  st("#st-admin", ag ? "" : "warn", adminKurz);
  $("#admin-kurz").textContent = ag ? adminKurz + " · seit " + ag.seit : adminKurz;
}
function vorText(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return "vor " + min + (min === 1 ? " Minute" : " Minuten");
  if (min < 24 * 60) return "vor " + Math.round(min / 60) + " Std.";
  return wann(ms);
}
const problemEingabe = {};
let letzteProbleme = "";
function problemeZeigen() {
  const L = (info && info.probleme) || [];
  $("#probleme-titel").hidden = !L.length; $("#probleme").hidden = !L.length;
  const box = $("#probleme"), a = document.activeElement;
  if (box.contains(a) && a.tagName === "TEXTAREA") return;
  const A = kurierAnsicht();
  const meldung = (t) => { const m = /\n\n(– Kurier [^\n]*)$/.exec(t || ""); const kern = m ? t.slice(0, m.index) : t;
    return sauber(kern).replace(/\n/g, "<br>") + (m ? '<br><small class="leise">' + sauber(m[1]) + " (automatisch angehängt)</small>" : ""); };
  const html = L.slice().reverse().map((p) => { const kk = p.adr.slice(0, 8); return '<div class="eintrag"><div class="was"><b>' + wann(p.zeit) + "</b> · " + kurierTitel(A, kk) +
    (A.namen[kk] ? " <code>" + sauber(kk) + "</code>" : "") + ((p.antworten || []).length ? ' <span class="chip ok">beantwortet – mit „Erledigt“ schließen</span>' : "") +
    ' <button class="zweit klein" data-k-oeffnen="' + sauber(kk) + '">OFFK3Y ansehen</button><br>' +
    meldung(p.text) + "</div>" +
    verlauf(p, (h) => '<div class="was">' + h + "</div>") +
    '<textarea class="nachricht-text" data-problem="' + p.id + '" maxlength="400" placeholder="Antwort an den Kunden (erscheint in seinem OFFK3Y als Fenster)">' + sauber(problemEingabe[p.id] || "") + "</textarea>" +
    '<div class="reihe"><button class="klein" data-problem-antwort="' + p.id + '">Antworten</button><button class="zweit klein" data-problem-erledigt="' + p.id + '">Erledigt</button></div></div>'; }).join("");
  if (html === letzteProbleme) return;
  letzteProbleme = html; box.innerHTML = html;
}
$("#probleme").addEventListener("input", (e) => { if (e.target.dataset.problem) problemEingabe[e.target.dataset.problem] = e.target.value; });
$("#probleme").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.problemAntwort) {
    const id = b.dataset.problemAntwort, text = (problemEingabe[id] || "").trim();
    if (!text) { melden("Bitte erst eine Antwort schreiben.", false); return; }
    const r = await api("/w/api/tag/problem", { id: +id, text });
    melden(r.ok ? "Antwort gespeichert – kommt mit dem nächsten Tagespaket beim Kunden an." : (r.fehler || "Nicht möglich"), r.ok);
    if (r.ok) { delete problemEingabe[id]; letzteProbleme = ""; laden(); }
  } else if (b.dataset.problemErledigt) {
    const r = await api("/w/api/tag/problem", { id: +b.dataset.problemErledigt, erledigt: true });
    if (r.ok) { letzteProbleme = ""; laden(); }
  }
});
let letzteFahrt = "";
function fahrtZeigen() {
  if (!info || !$("#fahrt")) return;
  const u = info.uebersicht || {}, f = u.fahrt, lb = u.logbuch || {}, z = [];
  const eintrag = (art, chip, titel, klein) => '<div class="eintrag"><span class="chip ' + art + '">' + chip + '</span><div class="was">' + titel + "<small>" + klein + "</small></div></div>";
  if (!f) z.push(eintrag("warn", "–", "Noch kein Bericht vom Server", "Der Server schickt einmal am Tag einen Bericht mit dem Rückfilm (Fassung, Selbstprüfung, Abwehr)."));
  else {
    const ok = !(f.alarm || []).length;
    z.push(eintrag(ok ? "ok" : "rot", ok ? "✓" : "!", "Letzter Bericht " + wann(f.ein) + " · " + Number(u.fahrt_n || 0) + " aufbewahrt",
      "Kurier-Fassung " + sauber(f.v || "–") + " · Selbstprüfung: " + sauber(f.konf || "–") + (ok ? "" : "<br><b>" + (f.alarm || []).map(sauber).join("<br>") + "</b>")));
    const abw = (f.abw || []).slice(0, 8).map((a) => Number(a[1]) + "× " + sauber(a[0])).join(" · ");
    z.push(eintrag("ok", "Abwehr", "Abgewiesen in 24 Std.: " + Number(f.abw_n || 0), abw || "nichts"));
  }
  z.push(eintrag(lb.fehl && !(lb.quitt && lb.quitt.zeit > lb.fehl.zeit) ? "warn" : "ok", "Logbuch", "Schlüssel-Logbuch: " + Number(lb.n || 0) + " OFFK3Y",
    (lb.quitt ? "Server-Stand bestätigt " + wann(lb.quitt.zeit) : "noch keine Bestätigung vom Server") + (lb.offen ? " · " + Number(lb.offen) + " Blätter unterwegs" : "") +
    " · Jedes OFFK3Y prüft darin seinen eigenen Eintrag."));
  const html = z.join("");
  if (html === letzteFahrt) return;
  letzteFahrt = html; $("#fahrt").innerHTML = html;
}
function aufmerksamZeigen() {
  if (!info) return;
  const box = $("#aufmerksam"), a = document.activeElement;
  if (box.contains(a) && a.tagName === "SELECT") return;
  const u = info.uebersicht || {}, stufen = stufenVon(), z = [];
  const eintrag = (art, chip, titel, klein, rechts) => '<div class="eintrag"><span class="chip ' + art + '">' + chip + '</span><div class="was">' + titel + "<small>" + klein + "</small></div>" + (rechts || "") + "</div>";
  const ansehen = (g) => '<button class="zweit klein" data-geh="geraete" data-oeffne="' + g.gid + '">Ansehen</button>';
  for (const g of info.geraete.filter(istNeu)) {
    z.push(eintrag("neu", "neu", "<b>Neues Gerät – Tarif wählen</b>", (g.kunde ? sauber(g.kunde) + " · " : "") + sauber(g.name) + " · " + g.gid.slice(0, 8) + " · registriert " + wann(g.reg) + (g.handy ? " · " + sauber(g.handy) : "") + " · aktivierbar bis " + (g.frist_text || "–") + (g.res ? " · " + resKurz(g.res) : ""),
      '<select data-neu-tarif="' + g.gid + '" aria-label="Tarif für ' + geraetName(g) + '">' + stufen.map((m) => '<option value="' + m + '"' + (g.tarif === m ? " selected" : "") + ">Tarif " + m + " Mon.</option>").join("") + "</select>" + ansehen(g)));
  }
  for (const g of info.geraete.filter((x) => x.verloren_v && !x.gesperrt)) z.push(eintrag("rot", "prüfen", geraetName(g),
    (g.verloren_v.art === "csperre" ? "Server meldet: vom Admin-OFFK3Y gesperrt (" +
      ({ ziel: "Unterschrift echt, aber das Gerät folgt nur aus der Kurier-Zuordnung des Servers – stimmt das Gerät?", bremse: "Unterschrift echt, aber mehr als 2 Sperren in einem Rückfilm",
         unterschrift: "ohne gültige Admin-Unterschrift" }[g.verloren_v.grund] || "Unterschrift fehlt oder mehr als 2 Sperren in einem Rückfilm") + ")" : "Server meldet: als verloren gemeldet") +
    " – nicht bestätigt · " + wann(g.verloren_v.zeit),
    '<button class="zweit klein" data-vorschlag="' + g.gid + '" data-ja="1">Not-Aus</button><button class="zweit klein" data-vorschlag="' + g.gid + '" data-ja="0">Verwerfen</button>'));
  for (const c of (u.code_vorschlaege || [])) z.push(eintrag("warn", "prüfen", "Aufladecode " + Number(c.m) + " Mon. (…" + sauber(c.ende) + ") für " + sauber(c.name),
    "Server meldet: am " + sauber(c.tag_text) + " eingelöst – zählt erst nach deiner Bestätigung. Nur bestätigen, wenn dieser Code wirklich an diesen Kunden ging." +
    (c.abw ? " Achtung: derselbe Code wurde auch für „" + sauber(c.abw) + "“ gemeldet." : "") + (c.zeit ? " · " + wann(c.zeit) : ""),
    '<button class="zweit klein" data-codev="' + sauber(c.h) + '" data-ja="1">Bestätigen</button><button class="zweit klein" data-codev="' + sauber(c.h) + '" data-ja="0">Verwerfen</button>'));
  for (const [adr, e] of Object.entries(u.ausweis_pruefen || {})) z.push(eintrag(e.konflikt || e.abw ? "rot" : "warn", "Ausweis",
    (e.konflikt ? "<b>Achtung: anderer Schlüssel</b> für OFFK3Y " : e.abw ? "<b>Achtung: abweichende Meldung</b> für OFFK3Y " : "Ausweis für OFFK3Y ") + sauber(adr.slice(0, 8).toUpperCase()) + (e.name ? " (" + sauber(e.name) + ")" : ""),
    "Sicherheitsnummer " + sauber(e.nr) + (e.konflikt ? " – passt NICHT zum bisherigen Ausweis. Nur bestätigen, wenn der Kunde wirklich ein neues Handy hat." :
      e.abw ? " – weicht von der ersten Anmeldung ab" + (e.zweit_nr ? " (zweiter Schlüssel gemeldet: " + sauber(e.zweit_nr) + ")" : "") + ". Das kann eine Fälschung über den Server sein. Nur bestätigen, wenn diese Nummer im Kurier des Kunden steht." :
      e.neu ? " – neue Adresse ohne Vorgeschichte. Bestätigen nach Vergleich mit der Nummer im Kurier des Kunden; sonst kommt der Ausweis automatisch, wenn sich der Kurier morgen wieder meldet und nichts abweicht." :
      " – im Zweifel mit der Nummer im Kurier des Kunden vergleichen."),
    '<button class="klein" data-kausweis="' + sauber(adr) + '" data-ja="1">Bestätigen</button><button class="zweit klein" data-kausweis="' + sauber(adr) + '" data-ja="0">Verwerfen</button>'));
  for (const [kk, e] of Object.entries(u.anm_abweichung || {})) z.push(eintrag("rot", "Anmeldung",
    "<b>Abweichende Anmeldung</b> für OFFK3Y " + sauber(kk.toUpperCase()) + (e.name ? " (" + sauber(e.name) + ")" : ""),
    "Erste Sicherheitsnummer " + sauber(e.nr) + " gilt weiter. Neu gemeldet: " + sauber((e.abw && e.abw.nr) || "–") + (e.abw && e.abw.name ? " (" + sauber(e.abw.name) + ")" : "") +
      ". Das kann eine Fälschung über den Server sein – ein Ausweis kommt für diese Adresse nur noch nach deinem Tipp." + (e.abw && e.abw.zeit ? " · " + wann(e.abw.zeit) : ""),
    '<button class="zweit klein" data-anm-abw="' + sauber(kk) + '">Gesehen</button>'));
  if (u.ks_anfrage) {
    const ka = u.ks_anfrage, li = ka.liste || { pruef: "fehlt" }, fpB = "<b style=\"font-family:monospace;font-size:1.25em;letter-spacing:.06em\">" + sauber(ka.fp || "") + "</b>";
    const reihe = (titel, l) => (l && l.length ? "<br><b>" + titel + " (" + l.length + "):</b> " + l.map(sauber).join(", ") : "");
    if (li.pruef === "ok" || li.pruef === "erst") {
      const liste = li.pruef === "ok"
        ? "<br><b>Vom Medion nachgerechnet</b> – Änderungen seit deiner letzten Unterschrift (" + sauber(li.seit || "") + "):" +
          (li.geaendert.length + li.neu.length + li.weg.length ? reihe("geändert", li.geaendert) + reihe("neu", li.neu) + reihe("entfernt", li.weg) : "<br>keine Datei geändert")
        : "<br><b>Erste Prüfliste:</b> Der Medion kennt noch keine frühere Unterschrift – ab dem nächsten Update zeigt er hier jede geänderte Datei selbst. " +
          "Laut Arbeits-Laptop geändert: " + (ka.neu ? sauber(ka.neu).split(";").join(", ") : "–");
      z.push(eintrag("warn", "Siegel", "<b>Kurier-Update unterschreiben?</b>",
        "Fingerabdruck " + fpB + " – muss Zeichen für Zeichen gleich sein wie auf dem Arbeits-Laptop, sonst Ablehnen · " +
        "Fassung " + sauber(ka.v) + " · " + Number(ka.n) + " Dateien" + liste +
        "<br>Nur unterschreiben, wenn du dieses Update gerade selbst angestoßen hast und die Liste zu dem passt, was Claude dir gesagt hat.",
        '<button class="klein" data-ksiegel="1" data-fp="' + sauber(ka.fp || "") + '">Unterschreiben</button><button class="zweit klein" data-ksiegel="0" data-fp="' + sauber(ka.fp || "") + '">Ablehnen</button>'));
    } else {
      z.push(eintrag("rot", "Siegel", "<b>Kurier-Update: Dateiliste " + (li.pruef === "falsch" ? "passt NICHT" : "fehlt") + " – Ablehnen</b>",
        "Fingerabdruck " + fpB + " · Fassung " + sauber(ka.v) + ". " + (li.pruef === "falsch"
          ? "Die mitgeschickte Dateiliste ergibt nicht diesen Fingerabdruck – sie wurde unterwegs verändert. Nicht unterschreiben, Claude Bescheid sagen."
          : "Die Bitte kam ohne Dateiliste (alter Arbeits-Laptop-Stand?). Ablehnen und Claude neu anfragen lassen."),
        '<button class="zweit klein" data-ksiegel="0" data-fp="' + sauber(ka.fp || "") + '">Ablehnen</button>'));
    }
  }
  if (u.as_anfrage) z.push(eintrag("warn", "App", "<b>App-Update unterschreiben?</b>",
    "Fingerabdruck <b style=\"font-family:monospace;font-size:1.25em;letter-spacing:.06em\">" + sauber(u.as_anfrage.fp || "") + "</b> – muss Zeichen für Zeichen gleich sein wie auf dem Arbeits-Laptop, sonst Ablehnen · " +
    "Teil " + sauber(u.as_anfrage.v) + " · Nur unterschreiben, wenn du dieses App-Update gerade selbst angestoßen hast." +
    (u.app_pub ? " · App-Schlüssel (öffentlich): <span style=\"font-family:monospace;font-size:.85em;word-break:break-all\">" + sauber(u.app_pub) + "</span>" : ""),
    '<button class="klein" data-asiegel="1" data-fp="' + sauber(u.as_anfrage.fp || "") + '">Unterschreiben</button><button class="zweit klein" data-asiegel="0" data-fp="' + sauber(u.as_anfrage.fp || "") + '">Ablehnen</button>'));
  if (u.admin_vorschlag) z.push(eintrag("warn", "prüfen", "Admin-Gerät: " + sauber(u.admin_vorschlag.name),
    "Server meldet: dieses Gerät ist jetzt Admin – gilt erst nach deiner Bestätigung · " + (u.admin_vorschlag.zeit ? wann(u.admin_vorschlag.zeit) : ""),
    '<button class="zweit klein" data-vorschlag="admin" data-ja="1">Bestätigen</button><button class="zweit klein" data-vorschlag="admin" data-ja="0">Verwerfen</button>'));
  for (const g of info.geraete.filter((x) => x.gesperrt)) z.push(eintrag("rot", "gesperrt", geraetName(g), "Not-Aus oder vom Kunden als verloren gemeldet" + (g.freigabe ? " · Freigabe im Paket seit " + wann(g.freigabe) : ""), ansehen(g)));
  for (const g of info.geraete.filter((x) => !x.gesperrt && x.ende_rest !== null && x.ende_rest !== undefined && x.ende_rest < 0)) z.push(eintrag("rot", "abgelaufen", geraetName(g), "seit " + g.ende_text + " · Nachkauf oder Aufladecode verlängert wieder", ansehen(g)));
  for (const g of info.geraete.filter((x) => !x.gesperrt && x.ende_rest !== null && x.ende_rest !== undefined && x.ende_rest >= 0 && x.ende_rest <= 14)) z.push(eintrag("warn", "läuft bald ab", geraetName(g), "bis " + g.ende_text + " · noch " + g.ende_rest + " Tage", ansehen(g)));
  {
    const A = kurierAnsicht();
    for (const p of (info.probleme || []).filter((x) => !x.erledigt).slice().reverse()) {
      const kk = String(p.adr || "").slice(0, 8);
      z.unshift(eintrag("rot", "⚠ Problem", "<b>" + kurierTitel(A, kk) + "</b> <code>" + kk + "</code> hat ein Problem gemeldet",
        wann(p.zeit) + " · " + sauber(String(p.text).slice(0, 80)) + ((p.antworten || []).length ? " · beantwortet, noch nicht erledigt" : " · noch nicht beantwortet"),
        '<button class="klein" data-k-oeffnen="' + kk + '">OFFK3Y ansehen</button>'));
    }
  }
  {
    const am = info.anmeldungen || {};
    for (const kk of Object.keys(am).filter((x) => am[x].offen && !(info.kurier_namen || {})[x] && !(info.kurier_ueberall_weg || {})[x]).sort((x, y) => (am[x].zeit || 0) - (am[y].zeit || 0))) {
      z.unshift(eintrag("neu", "neu", "<b>Neue Anmeldung – bitte benennen</b>", anmText(kk, " · "),
        '<button class="klein" data-anm-benennen="' + kk + '" data-name="' + sauber(am[kk].name) + '">Benennen …</button><button class="zweit klein" data-k-oeffnen="' + kk + '">Ansehen</button>'));
    }
  }
  if (info.rueck_srv && !info.rueck_srv.ok) z.unshift(eintrag("rot", "Rückweg", "<b>Server-Schlüssel bestätigen?</b> Fingerabdruck <b style=\"font-family:monospace;font-size:1.25em;letter-spacing:.06em\">" + sauber(info.rueck_srv.fp) + "</b>",
    "Der erste Rückfilm kam mit diesem Server-Schlüssel. Nur bestätigen, wenn der OFFK3Y-Server GENAU diesen Fingerabdruck zeigt – sonst Verwerfen. Erst danach liest die Werkstatt Rückfilme (einmalig).",
    '<button class="klein" data-srvfp="' + sauber(info.rueck_srv.fp) + '" data-ja="1">Stimmt</button><button class="zweit klein" data-srvfp="' + sauber(info.rueck_srv.fp) + '" data-ja="0">Verwerfen</button>'));
  if (info.rueck_srv && info.rueck_srv.ok && info.rueck_srv.wechsel) z.unshift(eintrag("rot", "Rückweg", "<b>Server-Schlüssel wechseln?</b> Bisher <b style=\"font-family:monospace;font-size:1.1em;letter-spacing:.06em\">" + sauber(info.rueck_srv.fp) + "</b> → neu <b style=\"font-family:monospace;font-size:1.25em;letter-spacing:.06em\">" + sauber(info.rueck_srv.wechsel) + "</b>",
    "Ein Rückfilm kam mit einem ANDEREN Server-Schlüssel – nichts davon wurde gelesen. Nur wechseln, wenn du den OFFK3Y-Server gerade neu aufgesetzt hast (Punkt Null) und er GENAU den neuen Fingerabdruck zeigt. Sonst Verwerfen – dann versucht gerade jemand, sich als Server auszugeben.",
    '<button class="klein" data-srvfp="' + sauber(info.rueck_srv.wechsel) + '" data-alt="' + sauber(info.rueck_srv.fp) + '" data-ja="1">Server-Schlüssel wechseln</button><button class="zweit klein" data-srvfp="' + sauber(info.rueck_srv.wechsel) + '" data-alt="' + sauber(info.rueck_srv.fp) + '" data-ja="0">Verwerfen</button>'));
  if (u.rueck_weg && u.rueck_weg.n) {
    const A = { aus: "Ausweis-Anträge", anm: "Anmeldungen", bind: "Verbindungs-Meldungen", tb2: "Geräte-Bestätigungen (TB2)", zuviel: "Einträge über der Höchstzahl je Film" };
    z.push(eintrag("warn", "Rückfilm", "<b>" + Number(u.rueck_weg.n) + " Einträge übersprungen</b> (Rückfilm Nr. " + Number(u.rueck_weg.nr) + ")",
      Object.entries(u.rueck_weg.arten || {}).map(([k, n]) => Number(n) + " " + (A[k] || sauber(k))).join(", ") +
      " – zu viele auf einmal. Wichtiges (Sperren, Verloren, Probleme, Aufträge) wird immer ganz gelesen; diese Meldungen schickt der Server später erneut. Verschwindet, sobald ein Rückfilm ohne Überlauf kommt." + (u.rueck_weg.zeit ? " · " + wann(u.rueck_weg.zeit) : ""), ""));
  }
  if (window.notfallZeilen) z.push(...window.notfallZeilen(u, eintrag));
  if (u.rueck_fremd && u.rueck_fremd.n) z.unshift(eintrag("rot", "Schleuse", "<b>Eingangsschleuse: " + Number(u.rueck_fremd.n) + " Einträge verworfen</b> (Rückfilm Nr. " + Number(u.rueck_fremd.nr) + ")",
    "Unbekannte Art oder falsches Format – davon wurde nichts gelesen. Das kommt nie vor, solange Server und Medion zusammenpassen: Claude Bescheid geben (kann ein Angriff über den Server sein)." + (u.rueck_fremd.zeit ? " · " + wann(u.rueck_fremd.zeit) : ""),
    '<button class="zweit klein" data-fahrt-gesehen="fremd">Gesehen</button>'));
  for (const a of (u.fahrt_alarm || []).slice().reverse()) z.unshift(eintrag("rot", "Fahrtenschreiber", "<b>Server-Bericht weicht ab</b>",
    sauber(a.text) + " · " + wann(a.zeit) + ". Der Bericht bleibt hier aufbewahrt – Claude Bescheid geben.", '<button class="zweit klein" data-fahrt-gesehen="fahrt">Gesehen</button>'));
  if (u.fahrt_fehlt) z.push(eintrag("warn", "Fahrtenschreiber", "<b>Seit " + Number(u.fahrt_fehlt) + " Tagen kein Server-Bericht</b>", "Rückfilme kommen an, aber ohne Tagesbericht. Der Server schickt ihn einmal am Tag – fehlt er länger, Claude Bescheid geben.", ""));
  if (u.logbuch && u.logbuch.fehl && !(u.logbuch.quitt && u.logbuch.quitt.zeit > u.logbuch.fehl.zeit)) z.push(eintrag("warn", "Logbuch",
    "<b>Schlüssel-Logbuch: Server hat einen anderen Stand</b>", "Seine Wurzel passt nicht zur unterschriebenen – alle Blätter werden mit den nächsten Tagespaketen neu geschickt. Bleibt es länger als 2 Tage, Claude Bescheid geben. · " + wann(u.logbuch.fehl.zeit), ""));
  if (u.aktiv_zuviel) z.push(eintrag("warn", "Aktiv-Liste", "<b>Server meldet " + Number(u.aktiv_zuviel) + " aktive Kuriere</b>", "In einen Neuanfang passen höchstens 65 533 – ein Neuanfang ist so nicht möglich (die Liste wurde nicht still gekürzt).", ""));
  const oc = u.codes_offen || {};
  for (const m of stufen) if ((oc[String(m)] || 0) < 3) z.push(eintrag("warn", "wenig Codes", "Nur noch " + (oc[String(m)] || 0) + " Codes für " + m + " Monate", "neue erzeugen, bevor sie ausgehen", '<button class="zweit klein" data-geh="codes" data-monate="' + m + '">Codes</button>'));
  if (info.geraete.length && !(u.quittung && u.quittung.heute)) z.push(eintrag("warn", "Tagespaket", "Heute noch keine Quittung vom Server", "Film laufen lassen – die Brücke schickt das Paket weiter, die Quittung kommt über den Rückweg", '<a class="knopf zweit klein" href="film.html">Film</a>'));
  const html = z.join("") || '<div class="eintrag"><span class="chip ok">✓</span><div class="was">Alles in Ordnung<small>nichts zu tun</small></div></div>';
  if (html === letzteAufmerksam) return;
  letzteAufmerksam = html; box.innerHTML = html;
}
$("#aufmerksam").addEventListener("change", (e) => {
  const s = e.target.closest("[data-neu-tarif]"); if (!s) return;
  s.blur(); tarifSetzen(s.dataset.neuTarif, +s.value);
});
$("#aufmerksam").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-monate]"); if (b) $("#codes-monate").value = b.dataset.monate;
  const fg = e.target.closest("[data-fahrt-gesehen]");
  if (fg) {
    const r = await api("/w/api/tag/fahrt_gesehen", { was: fg.dataset.fahrtGesehen });
    melden(r.ok ? "Gesehen ✓" : "Nicht möglich", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const ka = e.target.closest("[data-kausweis]");
  if (ka) {
    const kja = ka.dataset.ja === "1";
    const r = await api("/w/api/tag/kausweis", { adr: ka.dataset.kausweis, ja: kja });
    melden(r.ok ? (ka.dataset.ja === "1" ? "Ausweis bestätigt ✓ – geht mit dem nächsten Tagespaket raus." : "Verworfen") : "Nicht möglich", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const aw = e.target.closest("[data-anm-abw]");
  if (aw) {
    const r = await api("/w/api/tag/anm_abw", { kk: aw.dataset.anmAbw });
    melden(r.ok ? "Gesehen – die erste Sicherheitsnummer gilt weiter." : "Nicht möglich", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const sf = e.target.closest("[data-srvfp]");
  if (sf) {
    const ja = sf.dataset.ja === "1", wechsel = !!sf.dataset.alt;
    if (ja && !confirm(wechsel ? "Server-Schlüssel WECHSELN?\n\nBisher: " + sf.dataset.alt + "\nNeu:    " + sf.dataset.srvfp +
        "\n\nNur, wenn du den OFFK3Y-Server gerade neu aufgesetzt hast (Punkt Null) und er GENAU den neuen Wert zeigt. Danach gilt nur noch der neue Schlüssel."
      : "Server-Schlüssel bestätigen?\n\nFingerabdruck: " + sf.dataset.srvfp + "\n\nNur, wenn der OFFK3Y-Server genau diesen Wert zeigt. Das gilt danach für immer.")) return;
    const r = await api("/w/api/rueck/srv", { fp: sf.dataset.srvfp, ja });
    melden(r.ok ? (ja ? (wechsel ? "Server-Schlüssel gewechselt ✓ – den Rückfilm jetzt nochmal lesen lassen." : "Server-Schlüssel bestätigt ✓ – den Rückfilm jetzt nochmal lesen lassen.") : "Verworfen") : "Nicht möglich – bitte neu ansehen", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const ks = e.target.closest("[data-ksiegel]");
  if (ks) {
    const ja = ks.dataset.ksiegel === "1";
    if (ja && !confirm("Diese Kurier-Fassung unterschreiben?\n\nFingerabdruck: " + (ks.dataset.fp || "?") + "\n\nNur, wenn er Zeichen für Zeichen gleich ist wie auf dem Arbeits-Laptop und du gerade ein Update erwartest. Danach dürfen die Handys genau diese Dateien laden.")) return;
    const r = await api("/w/api/tag/ksiegel", { ja, fp: ks.dataset.fp || "" });
    melden(r.ok ? (ja ? "Unterschrieben ✓ – geht mit dem nächsten Tagespaket raus." : "Abgelehnt") : "Nicht möglich – die Anfrage hat sich geändert, bitte neu ansehen", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const asg = e.target.closest("[data-asiegel]");
  if (asg) {
    const ja = asg.dataset.asiegel === "1";
    if (ja && !confirm("Dieses App-Update unterschreiben?\n\nFingerabdruck: " + (asg.dataset.fp || "?") + "\n\nNur, wenn er Zeichen für Zeichen gleich ist wie auf dem Arbeits-Laptop und du gerade ein App-Update erwartest.")) return;
    const r = await api("/w/api/tag/asiegel", { ja, fp: asg.dataset.fp || "" });
    melden(r.ok ? (ja ? "Unterschrieben ✓ – geht mit dem nächsten Tagespaket raus." : "Abgelehnt") : "Nicht möglich – die Anfrage hat sich geändert, bitte neu ansehen", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const cv = e.target.closest("[data-codev]");
  if (cv) {
    const ja = cv.dataset.ja === "1";
    if (ja && !confirm("Diesen Aufladecode als eingelöst buchen?\n\nDie Laufzeit-Obergrenze des Geräts wächst damit. Nur, wenn der Code wirklich an diesen Kunden ging.")) return;
    const r = await api("/w/api/tag/vorschlag", { art: "code", h: cv.dataset.codev, ja });
    melden(r.ok ? (ja ? "Aufladecode gebucht ✓ – gilt ab dem nächsten Tagespaket." : "Verworfen – der Code bleibt offen.") : "Nicht möglich", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const v = e.target.closest("[data-vorschlag]");
  if (v) {
    const ja = v.dataset.ja === "1", admin = v.dataset.vorschlag === "admin";
    if (ja && !confirm(admin ? "Dieses Gerät als Admin bestätigen?" : "Not-Aus für dieses Gerät?\n\nAb dem nächsten Tagespaket kein Tagescode mehr, und alle bekommen einen neuen Tagescode.")) return;
    const r = await api("/w/api/tag/vorschlag", admin ? { art: "admin", ja } : { gid: v.dataset.vorschlag, art: "verloren", ja });
    melden(r.ok ? (ja ? (admin ? "Admin-Gerät bestätigt ✓" : "Not-Aus gesetzt ✓") : "Verworfen") : "Nicht möglich", r.ok);
    letzteAufmerksam = ""; laden(); return;
  }
  const n = e.target.closest("[data-anm-benennen]");
  if (n) {
    const kk = n.dataset.anmBenennen, a = (info.anmeldungen || {})[kk] || {};
    const name = prompt("Name für dieses OFFK3Y (nur hier in der Werkstatt)\n\nEingegeben: " + (a.name || "–") + "\nHandy: " + (a.handy || "–") +
      "\nAngemeldet: " + (a.zeit ? new Date(a.zeit).toLocaleString("de-DE") : "–") + "\nSicherheitsnummer: " + (a.nr || "–"), a.name || "");
    if (name === null || !name.trim()) return;
    const r = await api("/w/api/tag/kname", { k: kk, name: name.trim() });
    melden(r.ok ? "OFFK3Y benannt ✓" : "Benennen nicht möglich", r.ok);
    letzteAufmerksam = ""; letzteKopplung = ""; laden();
  }
});

function auswahlZeigen() {
  $("#mehrere").classList.toggle("weg", auswahl.size === 0);
  $("#mehrere-zahl").textContent = auswahl.size + (auswahl.size === 1 ? " Handy ausgewählt" : " Handys ausgewählt");
  const a = $("#alle-haken"), L = gefiltert(); if (a && info) a.checked = L.length > 0 && L.every((g) => auswahl.has(g.gid));
}
$("#alle-haken").addEventListener("change", (e) => {
  if (e.target.checked) gefiltert().forEach((g) => auswahl.add(g.gid)); else auswahl.clear();
  geraeteZeigen(true); auswahlZeigen();
});
$("#tabelle").addEventListener("change", (e) => {
  if (e.target.dataset.wahl) { if (e.target.checked) auswahl.add(e.target.dataset.wahl); else auswahl.delete(e.target.dataset.wahl); auswahlZeigen(); return; }
  if (e.target.dataset.tarifSel) { const s = e.target; s.blur(); tarifSetzen(s.dataset.tarifSel, +s.value); }
});
async function mehrereTun(aktion, monate) {
  const n = auswahl.size; if (!n) return;
  const was = aktion === "laufzeit" ? "+" + monate + " Monate" : aktion === "tarif" ? "Tarif " + monate + " Monate" : "Aktivierung freigeben";
  if (!confirm(was + " für " + n + (n === 1 ? " Handy?" : " Handys?"))) return;
  const r = await api("/w/api/tag/mehrere", { gids: [...auswahl], aktion, monate });
  melden(r.ok ? was + " für " + r.anzahl + " Handys – kommt mit dem nächsten Tagespaket (Dauerbetrieb macht das allein)." : "Nicht möglich", r.ok);
  laden();
}
function mehrereAus(o) {
  if (!o) return false;
  if (o.dataset.alleLz) { mehrereTun("laufzeit", +o.dataset.alleLz); return true; }
  if (o.dataset.alleTarif) { mehrereTun("tarif", +o.dataset.alleTarif); return true; }
  if (o.dataset.alleFrist) { mehrereTun("frist", 0); return true; }
  return false;
}
$("#mehrere-los").onclick = () => { if (!mehrereAus($("#mehrere-aktion").selectedOptions[0])) melden("Erst eine Aktion wählen.", false); };
$("#mehrere-aktion").addEventListener("click", (e) => { if (!e.isTrusted && e.target.tagName === "OPTION") mehrereAus(e.target); });
$("#auswahl-weg").onclick = () => { auswahl.clear(); geraeteZeigen(true); auswahlZeigen(); };

let codesListe = [];
let codesOffen = false, codesVoll = [];
const codesSichtbar = () => codesOffen;
function codesAufdecken(liste) {
  codesVoll = liste || []; codesOffen = true;
  letzteCodes = ""; codesZeigen();
}
function codesVerdecken() {
  if (!codesOffen) return;
  codesVoll = []; codesOffen = false; letzteCodes = ""; codesZeigen();
}
async function codesHinweis() {
  return codesSichtbar() || await brueckeAbgedeckt("die Liste der Aufladecodes");
}
async function codesAufKlick() {
  if (codesSichtbar()) return true;
  if (!(await codesHinweis())) return false;
  const r = await api("/w/api/codes", {});
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return false; }
  codesAufdecken(r.codes);
  return true;
}
function codeQrBild(c, px) {
  const q = qrcode(0, "M"); q.addData(c.code, "Byte"); q.make();
  const n = q.getModuleCount(), m = px || 10, r = 4, s = (n + 2 * r) * m, unten = 175;
  const k = document.createElement("canvas"); k.width = s; k.height = s + unten;
  const g = k.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, k.width, k.height); g.fillStyle = "#000";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + r) * m, (y + r) * m, m, m);
  g.textAlign = "center"; g.font = "700 " + Math.round(s / 13) + "px ui-monospace, Menlo, monospace"; g.fillText(c.code, s / 2, s + 46);
  const passend = (text, gewicht, groesse, y) => {
    let f = groesse; g.font = gewicht + " " + f + "px system-ui, sans-serif";
    while (g.measureText(text).width > s - 2 * m && f > 8) { f--; g.font = gewicht + " " + f + "px system-ui, sans-serif"; }
    g.fillText(text, s / 2, y);
  };
  passend(c.m + " Monate Laufzeit", "700", Math.round(s / 15), s + 98);
  passend("OFFK3Y → Ich → „Laufzeit aufladen“", "400", Math.round(s / 22), s + 140);
  return k;
}
async function codesLaden() {
  try { codesListe = (await api("/w/api/codes")).codes || []; } catch (x) { return; }
  if (codesSichtbar()) { try { const r = await api("/w/api/codes", {}); if (r.ok && codesSichtbar()) codesVoll = r.codes || []; } catch (x) {   } }
  codesZeigen();
}
function codesZeigen() {
  const f = $("#codes-filter").value, offenSicht = codesSichtbar();
  const quelle = offenSicht ? codesVoll : codesListe;
  const L = quelle.filter((c) => f === "alle" || (f === "offen" ? !c.eingeloest : !!c.eingeloest));
  const zeilen = L.slice(0, 200).map((c) => "<tr><td><code>" + (c.code ? sauber(c.code) : "•••• … " + sauber(c.ende || "")) + '</code></td><td class="leise">' + c.m + " Monate</td><td>" +
    (c.eingeloest ? '<span class="chip ok">eingelöst ' + c.eingeloest.tag + " · " + sauber(c.eingeloest.name) + "</span>"
      : '<span class="chip">offen</span>' + (c.code ? ' <button class="zweit klein" data-bild="' + sauber(c.code) + '" title="Als Bild speichern (zum digitalen Verschicken)">Bild</button>' : "")) + "</td></tr>").join("");
  const html = (offenSicht ? "" : '<tr><td colspan="3"><button class="klein" data-codes-zeigen="1" type="button">Codes zeigen</button> <span class="leise">verdeckt – erst die Brücken-Kamera abdecken, dann bleiben sie sichtbar, bis du den Reiter wechselst</span></td></tr>') +
    (zeilen || '<tr><td colspan="3">' + (quelle.length ? "Keine Codes in dieser Auswahl." : "Noch keine Codes.") + "</td></tr>");
  const nOffen = quelle.filter((c) => !c.eingeloest).length;
  $("#codes-zahl").textContent = nOffen + " offen · " + (quelle.length - nOffen) + " eingelöst" + (L.length > 200 ? " · die ersten 200 angezeigt" : "") + (offenSicht ? " · aufgedeckt" : "");
  if (html === letzteCodes) return;
  letzteCodes = html; $("#codes-tabelle").innerHTML = html;
}
$("#codes-filter").addEventListener("change", codesZeigen);
async function codesErzeugen(monate) {
  if (!(await codesHinweis())) return;
  const r = await api("/w/api/codes/neu", { monate, anzahl: +$("#codes-anzahl").value || 10 });
  melden(r.ok ? r.codes.length + " Codes für " + monate + " Monate erzeugt – gültig ab dem nächsten Tagespaket." : "Nicht möglich", r.ok);
  if (r.ok) codesAufdecken(r.alle);
  codesLaden(); laden();
}
$("#codes-neu").onclick = () => codesErzeugen(+$("#codes-monate").value);
$("#codes-monate").addEventListener("click", (e) => { if (!e.isTrusted && e.target.dataset.codes) codesErzeugen(+e.target.dataset.codes); });
$("#codes-tabelle").addEventListener("click", (e) => {
  if (e.target.closest("[data-codes-zeigen]")) { codesAufKlick(); return; }
  const b = e.target.closest("[data-bild]"); if (!b) return;
  const c = codesVoll.find((x) => x.code === b.dataset.bild); if (!c || !codesSichtbar()) return;
  const a = document.createElement("a"); a.href = codeQrBild(c, 10).toDataURL("image/png"); a.download = "Aufladecode-" + c.m + "M-" + c.code + ".png";
  document.body.appendChild(a); a.click(); a.remove();
});
$("#codes-druck").onclick = async () => {
  if (!(await codesAufKlick())) return;
  const offenL = codesVoll.filter((c) => !c.eingeloest);
  if (!offenL.length) { melden("Keine offenen Codes zum Drucken.", false); return; }
  const w = window.open("", "_blank");
  w.document.write('<!doctype html><meta charset="utf-8"><title>Aufladecodes</title><style>body{font:14px system-ui,sans-serif;margin:16px}' +
    '.k{display:inline-block;width:46%;margin:1%;padding:14px;border:1.5px dashed #555;border-radius:10px;box-sizing:border-box;page-break-inside:avoid}' +
    '.k b{display:block;font:700 20px ui-monospace,Menlo,monospace;letter-spacing:.06em;margin:6px 0}.k small{color:#555}</style>' +
    offenL.map((c) => '<div class="k"><small>OFFK3Y-Codec · Aufladecode</small><img src="' + codeQrBild(c, 6).toDataURL("image/png") + '" style="width:100%;max-width:260px;display:block;margin:6px auto"></div>').join("") +
    "<script>print()<\/script>");
  w.document.close();
};
async function goldLaden() {
  try {
    const r = await api("/w/api/goldbriefe");
    $("#gold-zahl").textContent = r.ok ? r.anzahl + (r.anzahl === 1 ? " Goldbrief" : " Goldbriefe") + " ausgegeben" : "Brief-Siegel fehlt auf diesem Rechner – Goldbriefe gehen hier nicht";
    $("#gold-neu").disabled = !r.ok; if ($("#gold-zeigen")) $("#gold-zeigen").disabled = !r.ok;
    if (r.ok !== undefined && r.liste) $("#gold-zahl").textContent = r.anzahl + (r.anzahl === 1 ? " Goldbrief" : " Goldbriefe") + " ausgegeben · " + r.aktiv + " aktiviert" + (r.gesperrt ? " · " + r.gesperrt + " gesperrt" : "");
    const datum = (t) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || "")); return m ? m[3] + "." + m[2] + "." + m[1] : sauber(t); };
    const zeile = (x) => "<tr" + (x.aktiv ? ' class="gold-aktiv"' : x.gesperrt ? ' class="gold-gesperrt"' : "") + "><td><code>" + sauber(x.i.slice(0, 4) + " " + x.i.slice(4, 8)) + "</code></td><td>" + datum(x.t) + "</td><td>" +
      (x.aktiv ? '<span class="chip ok">aktiviert</span> am ' + sauber(x.aktiv) + ' von <a href="#" data-gold-kurier="' + sauber(x.kk) + '">' + (x.name ? "„" + sauber(x.name) + "“" : "OFFK3Y") + "</a> <code>" + sauber(x.kk) + "</code>"
        : x.gesperrt ? '<span class="chip falsch">gesperrt</span>' : '<span class="leise">noch nicht aktiviert</span>') + "</td><td>" +
      (x.aktiv ? "" : x.gesperrt ? '<button class="zweit klein" data-gold-sperren="' + sauber(x.i) + '" data-an="0">Freigeben …</button>'
        : '<button class="rot klein" data-gold-sperren="' + sauber(x.i) + '" data-an="1">Sperren …</button>') + "</td></tr>";
    const kopfZ = '<tr><th>Nr.</th><th>erstellt</th><th>Stand</th><th></th></tr>';
    const L = r.liste || [], gesp = L.filter((x) => x.gesperrt && !x.aktiv), rest = L.filter((x) => !(x.gesperrt && !x.aktiv));
    $("#gold-tabelle").innerHTML = rest.length ? kopfZ + rest.map(zeile).join("") : '<tr><td class="leise">Keine aktiven oder offenen Goldbriefe.</td></tr>';
    const k = $("#gold-gesperrt"); k.hidden = !gesp.length;
    $("#gold-gesperrt-zahl").textContent = gesp.length;
    $("#gold-gesperrt-tabelle").innerHTML = gesp.length ? kopfZ + gesp.map(zeile).join("") : "";
  } catch (x) { $("#gold-zahl").textContent = "Werkstatt nicht erreichbar"; }
}
const goldKlick = async (ev) => {
  const k = ev.target.closest("[data-gold-kurier]");
  if (k) { ev.preventDefault(); kurierOeffnen(k.dataset.goldKurier); return; }
  const b = ev.target.closest("[data-gold-sperren]"); if (!b) return;
  const an = b.dataset.an === "1", nr = b.dataset.goldSperren.slice(0, 4) + " " + b.dataset.goldSperren.slice(4, 8);
  if (!confirm(an ? "Goldbrief Nr. " + nr + " sperren?\n\nDann lässt er sich nicht mehr aktivieren (z. B. Karte verloren oder kaputt). Gilt ab dem nächsten Tagespaket. Für den Kunden einfach einen neuen Goldbrief erstellen."
    : "Goldbrief Nr. " + nr + " wieder freigeben?\n\nDann lässt er sich wieder aktivieren (ab dem nächsten Tagespaket).")) return;
  const r = await api("/w/api/goldbriefe/sperren", { i: b.dataset.goldSperren, an });
  melden(r.ok ? (an ? "Goldbrief " + nr + " gesperrt – gilt ab dem nächsten Tagespaket" : "Goldbrief " + nr + " freigegeben – gilt ab dem nächsten Tagespaket") : (r.fehler || "Nicht möglich"), !!r.ok);
  goldLaden();
};
$("#gold-tabelle").addEventListener("click", goldKlick);
$("#gold-gesperrt-tabelle").addEventListener("click", goldKlick);
function goldBildschirm(r) {
  const q = qrcode(0, "M"); q.addData(r.qr, "Byte"); q.make();
  const n = q.getModuleCount(), rand = 4, m = Math.max(4, Math.floor(Math.min(innerWidth, innerHeight - 170) / (n + 2 * rand)));
  const k = document.createElement("canvas"); k.width = k.height = (n + 2 * rand) * m;
  const g = k.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, k.width, k.height); g.fillStyle = "#000";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + rand) * m, (y + rand) * m, m, m);
  const hg = document.createElement("div");
  Object.assign(hg.style, { position: "fixed", inset: "0", zIndex: "9999", background: "#000", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px" });
  const t = document.createElement("div"); Object.assign(t.style, { color: "#ecc983", font: "600 18px system-ui, sans-serif", textAlign: "center" });
  t.textContent = "OFFK3Y Goldbrief Nr. " + r.i.slice(0, 4) + " " + r.i.slice(4, 8) + " – im Kurier: Kontakte → + → scannen. Nicht fotografieren.";
  const z = document.createElement("button"); z.textContent = "Gescannt – schließen"; z.className = "zweit";
  const weg = () => { g.fillStyle = "#fff"; g.fillRect(0, 0, k.width, k.height); hg.remove(); document.removeEventListener("keydown", taste); goldLaden(); };
  const taste = (e) => { if (e.key === "Escape") weg(); };
  z.onclick = weg; document.addEventListener("keydown", taste);
  hg.append(t, k, z); document.body.appendChild(hg);
}
if ($("#gold-zeigen")) $("#gold-zeigen").onclick = async () => {
  if (!confirm("Einen Goldbrief groß am Bildschirm zeigen?\n\nNur zeigen, wenn die Person mit ihrem Handy direkt hier vor diesem Laptop steht. Wer ihn zuerst scannt, bekommt ihn.")) return;
  if (!(await brueckeAbgedeckt("ein Goldbrief"))) return;
  const r = await api("/w/api/goldbriefe/zeigen", {});
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  goldBildschirm(r);
};
$("#gold-neu").onclick = async () => {
  const n = Math.round(+$("#gold-anzahl").value || 0);
  if (n < 1 || n > 100) { melden("Anzahl 1 bis 100", false); return; }
  if (!(await brueckeAbgedeckt("das Goldbrief-PDF"))) return;
  const fenster = window.open("about:blank", "_blank");
  const b = $("#gold-neu"); b.disabled = true; $("#gold-meldung").textContent = n + (n === 1 ? " Goldbrief wird" : " Goldbriefe werden") + " erstellt …";
  try {
    const r = await api("/w/api/goldbriefe/neu", { anzahl: n });
    if (!r.ok) { if (fenster) fenster.close(); $("#gold-meldung").textContent = ""; melden(r.fehler || "Nicht möglich", false); return; }
    if (fenster) fenster.location.href = r.url; else location.href = r.url;
    $("#gold-meldung").textContent = r.anzahl + (r.anzahl === 1 ? " Goldbrief" : " Goldbriefe") + " erstellt – das PDF ist im neuen Fenster. Beidseitig drucken (Spiegeln an der langen Kante), dann schließen (nicht speichern).";
    melden(r.anzahl + " Goldbriefe erstellt", true);
  } catch (x) { if (fenster) fenster.close(); $("#gold-meldung").textContent = ""; melden("Werkstatt nicht erreichbar", false); }
  finally { b.disabled = false; goldLaden(); }
};
$("#admin-neu").onclick = async () => {
  if (!confirm("Neuen Admin-Code erzeugen? Ein alter Code (und das OFFK3Y, das ihn benutzt hat) verliert damit die Rechte.")) return;
  if (!(await brueckeAbgedeckt("der Admin-Code"))) return;
  const r = await api("/w/api/admin/neu", {});
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  $("#admin-code").textContent = r.code; $("#admin-code").classList.remove("weg");
  try {
    const q = qrcode(0, "M"); q.addData(r.code, "Byte"); q.make();
    const n = q.getModuleCount(), k = $("#admin-qr"), g = k.getContext("2d"); k.width = k.height = n + 8;
    g.fillStyle = "#fff"; g.fillRect(0, 0, n + 8, n + 8); g.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x + 4, y + 4, 1, 1);
    k.classList.remove("weg");
  } catch (x) {   }
  $("#admin-klapp").open = true;
  melden("Admin-Code erzeugt – im eigenen OFFK3Y eintippen (auf „OFFK3Y“ tippen → Ich → „Laufzeit aufladen“) oder den QR scannen. Gilt ab dem nächsten Tagespaket.", true);
  laden();
};

async function quantenFenster(gid, name) {
  if (!(await brueckeAbgedeckt("der Quanten-QR (Geheimnis des Geräts)"))) return;
  const r = await api("/w/api/tag/quanten_qr", { gid });
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  const alt = document.getElementById("q-fenster"); if (alt) alt.remove();
  const f = document.createElement("div"); f.id = "q-fenster";
  f.innerHTML = '<div class="q-box"><h3>Quantenschutz für „' + sauber(name) + '“</h3>' +
    "<p>1. Am OFFK3Y-Gerät die Kamera öffnen (wie zum Tagescode-Scannen) und diesen Code scannen.<br>2. Das Gerät zeigt eine 6-stellige Prüfzahl – hier eingeben.</p>" +
    '<canvas id="q-qr"></canvas>' +
    '<div class="reihe"><input type="text" id="q-zahl" inputmode="numeric" maxlength="7" placeholder="Prüfzahl" autocomplete="off" aria-label="Prüfzahl vom Gerät">' +
    '<button class="klein" id="q-ok">Bestätigen</button><button class="zweit klein" id="q-zu">Schließen</button></div><p class="leise" id="q-meldung"></p></div>';
  document.body.appendChild(f);
  try {
    const q = qrcode(0, "M"); q.addData(r.qr, "Byte"); q.make();
    const n = q.getModuleCount(), k = f.querySelector("#q-qr"), g = k.getContext("2d"); k.width = k.height = n + 8;
    g.fillStyle = "#fff"; g.fillRect(0, 0, n + 8, n + 8); g.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x + 4, y + 4, 1, 1);
  } catch (x) { f.querySelector("#q-meldung").textContent = "QR ließ sich nicht zeichnen."; }
  const zu = () => { f.remove(); laden(); };
  f.querySelector("#q-zu").onclick = zu;
  f.addEventListener("click", (e) => { if (e.target === f) zu(); });
  const feld = f.querySelector("#q-zahl"); feld.focus();
  const ok = async () => {
    const e = await api("/w/api/tag/quanten_ok", { gid, zahl: feld.value });
    if (!e.ok) { f.querySelector("#q-meldung").textContent = e.fehler || "Nicht möglich"; return; }
    f.remove();
    melden(e.neu ? "Alle Geräte quantensicher ✓ – die Tagesschlüssel der Zukunft sind neu. Bitte das Tagespaket HEUTE noch zum Server bringen."
      : "„" + name + "“ ist quantensicher ✓ – gilt ab dem nächsten Tagespaket.", true);
    laden();
  };
  f.querySelector("#q-ok").onclick = ok;
  feld.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
}

async function adminCodeFenster(gid, name) {
  if (!(await brueckeAbgedeckt("der Admin-Code für dieses Gerät"))) return;
  const r = await api("/w/api/tag/admin_code", { gid });
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  const alt = document.getElementById("q-fenster"); if (alt) alt.remove();
  const f = document.createElement("div"); f.id = "q-fenster"; f.dataset.art = "admin";
  f.innerHTML = '<div class="q-box"><h3>Admin-Code für „' + sauber(name) + '“</h3>' +
    "<p>Am OFFK3Y-Gerät Chats → runder Scan-Knopf und diesen Code scannen. Das Gerät öffnet einmal das Admin-Fenster (Shop-Postfach, Geräte sperren, Center verbinden).<br>Gilt 7 Tage und nur für dieses Gerät.</p>" +
    '<canvas id="adm-qr"></canvas>' +
    '<div class="reihe"><button class="zweit klein" id="q-zu">Schließen</button></div><p class="leise" id="q-meldung"></p></div>';
  document.body.appendChild(f);
  try {
    const q = qrcode(0, "M"); q.addData(r.qr, "Byte"); q.make();
    const n = q.getModuleCount(), k = f.querySelector("#adm-qr"), g = k.getContext("2d"); k.width = k.height = n + 8;
    g.fillStyle = "#fff"; g.fillRect(0, 0, n + 8, n + 8); g.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x + 4, y + 4, 1, 1);
  } catch (x) { f.querySelector("#q-meldung").textContent = "QR ließ sich nicht zeichnen."; }
  const zu = () => { f.remove(); };
  f.querySelector("#q-zu").onclick = zu;
  f.addEventListener("click", (e) => { if (e.target === f) zu(); });
}

async function tarifSetzen(gid, m) {
  const r = await api("/w/api/tag/tarif", { gid, monate: m });
  melden(r.ok ? "Tarif " + m + " Monate – gilt ab der Aktivierung (erste OFFK3Y-Verbindung)." : "Tarif nicht möglich", r.ok);
  laden();
}
async function nachkauf(gid, m) {
  const r = await api("/w/api/tag/laufzeit", { gid, monate: m });
  melden(r.ok ? "+" + m + " Monate gebucht – kommt mit dem nächsten Tagespaket zum OFFK3Y (Dauerbetrieb macht das allein)." : "Nicht möglich", r.ok);
  laden();
}
$("#tabelle").onclick = async (e) => {
  const b = e.target.closest("button, option"); if (!b) return;
  if (b.tagName === "OPTION") {
    if (e.isTrusted) return;
    if (b.dataset.tarif) { b.selected = true; tarifSetzen(b.dataset.tarif, +b.dataset.m); }
    else if (b.dataset.lz) nachkauf(b.dataset.lz, +b.dataset.m);
    return;
  }
  if (b.dataset.lzBuchen) { const s = b.parentElement.querySelector("select"); nachkauf(b.dataset.lzBuchen, +s.value); return; }
  if (b.dataset.lzrest) {
    const n = +b.parentElement.querySelector(".lz-rest").value;
    const r = await api("/w/api/tag/laufzeit", { gid: b.dataset.lzrest, rest_tage: n });
    melden(r.ok ? (n < 0 ? "Laufzeit beendet – ab dem nächsten Tagespaket kein Tagescode mehr (ein Aufladecode des Kunden startet sie wieder; endgültig sperren = Not-Aus)." : "Laufzeit von Hand: bis " + r.bis_text + " (noch " + n + " Tage).") + " Gilt ab dem nächsten Tagespaket (Dauerbetrieb macht das allein)." : "Nicht möglich (−30 bis 800 Tage)", r.ok);
    laden(); return;
  }
  if (b.dataset.frist) {
    const r = await api("/w/api/tag/frist", { gid: b.dataset.frist });
    melden(r.ok ? "Aktivierung freigegeben – aktivierbar bis " + r.frist_text + ". Kommt mit dem nächsten Tagespaket zum Server." : "Nicht möglich", r.ok);
    laden(); return;
  }
  if (b.dataset.quanten) { quantenFenster(b.dataset.quanten, b.dataset.name); return; }
  if (b.dataset.admincode) { adminCodeFenster(b.dataset.admincode, b.dataset.name); return; }
  if (b.dataset.umbenennen) {
    const n = prompt("Neuer Name für „" + b.dataset.name + "“ (" + b.dataset.umbenennen.slice(0, 8) + "):", b.dataset.name.startsWith("Neues Gerät") ? "" : b.dataset.name);
    if (n === null || !n.trim()) return;
    const r = await api("/w/api/tag/name", { gid: b.dataset.umbenennen, name: n.trim() });
    melden(r.ok ? "Umbenannt ✓" : "Umbenennen nicht möglich", r.ok);
    laden(); return;
  }
  if (b.dataset.weg) {
    if (!confirm("Handy „" + b.dataset.name + "“ (" + b.dataset.weg.slice(0, 8) + "…) wirklich aus der Werkstatt löschen?\n\nEs bekommt ab dem nächsten Tagespaket keinen Tagescode mehr.")) return;
    const r = await api("/w/api/tag/loeschen", { gid: b.dataset.weg });
    melden(r.ok ? "Gelöscht. Tagespaket neu erzeugen und zum OFFK3Y bringen." : "Löschen nicht möglich", r.ok);
    laden(); return;
  }
  if (b.dataset.frei) { const r = await api("/w/api/tag/freigeben", { gid: b.dataset.frei }); melden(r.ok ? "Freigabe vorgemerkt – steht ab dem nächsten Tagespaket drin (Film neu starten)." : "Freigabe nicht möglich", r.ok); laden(); return; }
  if (b.dataset.zurueck) {
    if (!confirm("Gerät zurücknehmen? Die Verbindung zum bisherigen OFFK3Y wird mit dem nächsten Tagespaket still gelöst. Danach das Gerät neu mit einem OFFK3Y verbinden.")) return;
    const r = await api("/w/api/tag/zuruecknehmen", { gid: b.dataset.zurueck });
    melden(r.ok ? "Zurücknahme vorgemerkt – Tagespaket zum OFFK3Y bringen. Danach das Gerät neu verbinden." : (r.fehler || "Nicht möglich"), r.ok);
    laden(); return;
  }
  if (b.dataset.gid && b.dataset.an !== undefined) {
    await api("/w/api/tag/sperren", { gid: b.dataset.gid, an: b.dataset.an === "1" });
    melden(b.dataset.an === "1" ? "Not-Aus gesetzt – ab dem nächsten Tagespaket kein Tagescode mehr." : "Not-Aus aufgehoben.", true);
    laden();
  }
};
$("#tabelle").addEventListener("input", (e) => {
  if (e.target.classList.contains("lz-rest")) restEingabe[e.target.dataset.gid] = e.target.value;
  if (e.target.classList.contains("res-code")) resEingabe[e.target.dataset.resGid] = e.target.value;
  if (e.target.classList.contains("nachricht-text")) nachrEingabe[e.target.dataset.nachrGid + e.target.dataset.nachrZiel] = e.target.value;
});

function vorbereitungZeigen() {
  if (!info) return;
  const L = info.warteliste || (info.vorbereitung ? [info.vorbereitung] : []), v = L[0];
  const was = (e) => (e.kunde ? sauber(e.kunde) + " · " : "") + "Tarif " + e.tarif + " Mon. · " + (e.adr ? resKurz(e.adr) : "jedes OFFK3Y");
  $("#vb-chip").className = "chip " + (v ? (v.adr ? "res" : "ok") : "");
  $("#vb-chip").textContent = v ? L.length + " bereit" : "keine";
  $("#vb-text").innerHTML = v
    ? "<b>Als nächstes: " + was(v) + "</b><small>" + (L.length === 1 ? "1 Gerät" : L.length + " Geräte") + " in der Warteliste – das nächste „Schlüssel holen“ am Laptop nimmt Nr. 1" +
      (v.adr ? (resIstNr(v.adr) ? " · Sicherheitsnummer <code>" : " · OFFK3Y <code>") + resMitP(v.adr) + "</code>" : "") + "</small>"
    : "Warteliste leer<small>das nächste Gerät bekommt Tarif 3 Monate, und jedes OFFK3Y kann verbinden</small>";
  $("#vb-weg").classList.toggle("weg", L.length < 2);
  const html = L.map((e, i) => '<div class="eintrag vb-eintrag" data-vb="' + sauber(e.id || "") + '"><span class="chip vb-nr' + (i === 0 ? " ok" : "") + '">' + (i + 1) + '.</span>' +
    '<div class="was"><b>' + (e.kunde ? sauber(e.kunde) : "ohne Namen") + "</b> · Tarif " + e.tarif + " Mon." + (e.adr ? ' <span class="chip res">' + resKurz(e.adr) + "</span>" : "") +
    "<small>vorbereitet " + wann(e.zeit) + (e.adr ? (resIstNr(e.adr) ? " · Sicherheitsnummer <code>" : " · OFFK3Y <code>") + resMitP(e.adr) + "</code>" : " · jedes OFFK3Y") + "</small></div>" +
    (e.id ? '<button class="zweit klein" type="button" data-vb-loeschen="' + sauber(e.id) + '" data-vb-nr="' + (i + 1) + '">Löschen</button>' : '<button class="zweit klein" type="button" data-vb-alle="1">Verwerfen</button>') + "</div>").join("");
  if ($("#vb-liste").dataset.html !== html) { $("#vb-liste").innerHTML = html; $("#vb-liste").dataset.html = html; }
}
$("#vb-liste").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.vbAlle) { await api("/w/api/tag/vorbereiten", { weg: true }); melden("Vorbereitung verworfen.", true); laden(); return; }
  if (!b.dataset.vbLoeschen) return;
  const zeile = b.closest(".vb-eintrag"), name = zeile ? zeile.querySelector("b").textContent : "";
  if (!confirm("Eintrag " + b.dataset.vbNr + ". (" + name + ") aus der Warteliste löschen?")) return;
  const r = await api("/w/api/tag/vorbereiten", { loeschen: b.dataset.vbLoeschen });
  melden(r.ok ? "Eintrag gelöscht – die anderen rücken nach." : (r.fehler || "Eintrag nicht gefunden (schon von einem Gerät übernommen?)."), !!r.ok);
  laden();
});
async function qrAusBild(datei) {
  if (typeof jsQR !== "function") throw new Error("QR-Leser fehlt");
  let bild;
  try { bild = await createImageBitmap(datei); }
  catch (x) {
    bild = await new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fehler(new Error("Bild nicht lesbar")); i.src = URL.createObjectURL(datei); });
  }
  const bw = bild.width || bild.naturalWidth, bh = bild.height || bild.naturalHeight;
  for (const max of [1200, 1800, 800, 2600]) {
    const f = Math.min(1, max / Math.max(bw, bh)), w = Math.max(1, Math.round(bw * f)), h = Math.max(1, Math.round(bh * f));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bild, 0, 0, w, h);
    const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" });
    if (r && r.data) return r.data;
  }
  return null;
}
let fotoZiel = null;
function fotoWaehlen(ziel) { fotoZiel = ziel; const d = $("#qr-datei"); d.value = ""; d.click(); }
$("#qr-datei").addEventListener("change", async () => {
  const datei = $("#qr-datei").files[0], ziel = fotoZiel; if (!datei || !ziel) return;
  let text = null;
  try { text = await qrAusBild(datei); } catch (x) { text = null; }
  if (!text) { melden("Kein QR-Code im Bild gefunden – Foto schärfer/näher oder den Code als Text einfügen.", false); return; }
  if (ziel === "vb") { $("#vb-code").value = text; melden("OFFK3Y-Code gelesen – jetzt „Vorbereiten“.", true); return; }
  resEingabe[ziel] = text; reservieren(ziel, text);
});
$("#vb-foto").onclick = () => fotoWaehlen("vb");
$("#vb-los").onclick = async () => {
  const ein = resEingabePruefen($("#vb-code").value);
  if (ein.fehler) { melden(ein.fehler, false); return; }
  const r = await api("/w/api/tag/vorbereiten", { tarif: +$("#vb-tarif").value, code: ein.code, kunde: $("#vb-name").value.trim() });
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  $("#vb-code").value = ""; $("#vb-name").value = "";
  const v = r.vorbereitung;
  melden("In der Warteliste: " + (v.kunde ? v.kunde + ", " : "") + "Tarif " + v.tarif + " Monate" + (v.adr ? ", " + resKurz(v.adr) : ", jedes OFFK3Y") + " – jedes „Schlüssel holen“ am Laptop nimmt den obersten Eintrag.", true);
  laden();
};
$("#vb-weg").onclick = async () => {
  const n = ((info && info.warteliste) || []).length;
  if (n > 1 && !confirm("Alle " + n + " Einträge der Warteliste verwerfen?")) return;
  await api("/w/api/tag/vorbereiten", { weg: true }); melden("Warteliste verworfen.", true); laden();
};
async function reservieren(gid, code) {
  const ein = resEingabePruefen(code);
  if (ein.fehler) { melden(ein.fehler, false); return; }
  const r = await api("/w/api/tag/reserviert", { gid, code: ein.code });
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  delete resEingabe[gid];
  melden(r.res ? "Reserviert: " + resKurz(r.res) + " kann verbinden – gilt ab dem nächsten Tagespaket." : "Reservierung entfernt – jedes OFFK3Y kann verbinden (ab dem nächsten Tagespaket).", true);
  laden();
}
$("#tabelle").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.resSetzen) {
    const code = (b.closest(".feld").querySelector(".res-code").value || "").trim();
    if (!code) { melden("Erst die Sicherheitsnummer (oder den OFFK3Y-Code) des Käufers eintragen – oder „Aus Foto“.", false); return; }
    reservieren(b.dataset.resSetzen, code);
  } else if (b.dataset.resFoto) fotoWaehlen(b.dataset.resFoto);
  else if (b.dataset.nachrSenden) {
    const feld = document.querySelector('textarea[data-nachr-gid="' + b.dataset.nachrSenden + '"][data-nachr-ziel="' + b.dataset.ziel + '"]');
    const text = feld ? feld.value.trim() : "";
    if (!text) { melden("Bitte erst einen Text eingeben.", false); return; }
    api("/w/api/tag/nachricht", { gid: b.dataset.nachrSenden, ziel: b.dataset.ziel, text, k: b.dataset.ziel === "geraet" ? (nachrKurier[b.dataset.nachrSenden] || "") : "" }).then((r) => {
      melden(r.ok ? "Nachricht gespeichert – kommt mit dem nächsten Tagespaket zum Kunden (Dauerbetrieb macht das allein)." : (r.fehler || "Nicht möglich"), r.ok);
      if (r.ok) { delete nachrEingabe[b.dataset.nachrSenden + b.dataset.ziel]; laden(); }
    });
  }
  else if (b.dataset.falschFrei) {
    const g = (info.geraete || []).find((x) => x.gid === b.dataset.falschFrei);
    if (g && g.falsch && g.falsch.nr && confirm("OFFK3Y " + resMitP(g.falsch.nr) + " für dieses Gerät freigeben?\n\nDer Kunde scannt danach (ab dem nächsten Tagespaket) seinen Verbindungs-Code nochmal.")) reservieren(g.gid, resMitP(g.falsch.nr));
  }
  else if (b.dataset.resWeg) { if (confirm("Reservierung entfernen? Danach kann sich das Gerät mit jedem OFFK3Y verbinden.")) reservieren(b.dataset.resWeg, ""); }
});

let meldUhr = null;
function melden(text, ok) {
  const m = $("#meldung"); m.textContent = text; m.className = "melde an " + (ok ? "ok" : "fehler");
  clearTimeout(meldUhr); meldUhr = setTimeout(() => m.classList.remove("an"), ok ? 4500 : 7000);
}
if ($("#altlasten")) $("#altlasten").onclick = async () => {
  const w = prompt("ALLE Aufladecodes löschen und ALLE Goldbriefe beim Server sperren und aus der Liste nehmen?\n\nNicht rückgängig. Zum Bestätigen WEG eintippen:", "");
  if (w === null) return;
  const r = await api("/w/api/tag/altlasten", { wort: w.trim() });
  if (!r.ok) { melden(r.fehler || "Nicht möglich", false); return; }
  alert("Erledigt: " + r.codes + " Aufladecodes gelöscht, " + r.goldbriefe + " Goldbriefe aus der Liste (" + r.gesperrt + " beim Server gesperrt).\n\nJetzt das Tagespaket zum Server bringen.");
  laden();
};
$("#paket").onclick = async () => { const p = await api("/w/api/tag/paket"); melden("Tagespaket Tag " + p.tag + ": " + p.n + " Umschläge, " + (p.bytes / 1024).toFixed(1) + " KB – jetzt den Film zeigen.", true); laden(); };
$("#siegel-kopie").onclick = async () => { try { await navigator.clipboard.writeText($("#siegel").textContent); $("#siegel-kopie").textContent = "kopiert ✓"; } catch (x) { $("#siegel-kopie").textContent = "markieren und kopieren"; } };
$("#plus").onclick = async () => { await api("/w/api/tag/zeit", { offset_tage: (info ? info.offset_tage : 0) + 1 }); laden(); };
$("#null").onclick = async () => { await api("/w/api/tag/zeit", { offset_tage: 0 }); laden(); };
$("#testHandys").onclick = async () => {
  const n = +$("#nTest").value || 10;
  melden("Erfinde " + n + " Test-Handys … (bei 5.000 etwa 30 s)", true);
  const r = await api("/w/api/tag/testgeraete", { n });
  melden("Jetzt " + r.geraete + " Handys in der Werkstatt.", true); laden();
};
$("#direkt").onclick = async () => {
  const p = await api("/w/api/tag/paket");
  const url = $("#kurierUrl").value.trim().replace(/\/+$/, "");
  melden("Schicke Tagespaket (" + (p.bytes / 1024).toFixed(1) + " KB) an " + url + " …", true);
  try {
    const r = await (await fetch(url + "/api/tag/paket", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ b64: p.b64, siegel: p.ws_pub }) })).json();
    melden(r.ok ? "OFFK3Y-Server hat das Paket: " + r.umschlaege + " Umschläge, " + r.neue_register + " neue im Register, " + (r.freigaben || 0) + " Freigaben, Siegel: " + r.siegel : "OFFK3Y-Server lehnt ab: " + r.fehler, r.ok);
  } catch (x) { melden("OFFK3Y-Server nicht erreichbar (" + (x.message || x) + ")", false); }
  laden();
};
let reset1 = false;
$("#reset").onclick = async () => {
  if (!reset1) { reset1 = true; $("#reset").textContent = "Wirklich alles zurücksetzen? Nochmal klicken"; setTimeout(() => { reset1 = false; $("#reset").textContent = "Alles zurücksetzen (Handys, Tagesschlüssel)"; }, 4000); return; }
  await api("/w/api/tag/reset", {}); reset1 = false; $("#reset").textContent = "Alles zurücksetzen (Handys, Tagesschlüssel)"; laden();
};
$("#alle-weg").onclick = () => { $("#alle-frage").classList.remove("weg"); $("#alle-wort").value = ""; $("#alle-wort").focus(); };
$("#alle-nein").onclick = () => { $("#alle-frage").classList.add("weg"); };
$("#alle-ja").onclick = async () => {
  const r = await api("/w/api/tag/loeschen", { alle: true, bestaetigung: $("#alle-wort").value });
  if (!r.ok && r.fehler) { melden(r.fehler, false); return; }
  $("#alle-frage").classList.add("weg");
  melden(r.geloescht + " Geräte gelöscht, OFFK3Y-Liste geleert. Werkstatt-Schlüssel und Siegel bleiben. Neue Handys: einrichten, dann Tagespaket erzeugen und zum OFFK3Y bringen.", true);
  laden();
};
reiter((location.hash || "#start").slice(1));
window.addEventListener("hashchange", () => { const r = location.hash.slice(1); if (document.getElementById("r-" + r) && document.getElementById("r-" + r).hidden) reiter(r); });
laden(); setInterval(laden, 4000);
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-k-oeffnen]"); if (b) { e.preventDefault(); kurierOeffnen(b.dataset.kOeffnen); } });

let rundZiel = "online", rundListen = { online: [], offkey: [] };
function rundZahlen(offkey, online) {
  rundListen = { online: online.slice(), offkey: offkey.slice() };
  const a = document.getElementById("rund-n-online"), b = document.getElementById("rund-n-offkey");
  if (a) a.textContent = String(online.length);
  if (b) b.textContent = String(offkey.length);
}
document.querySelectorAll("[data-rund-ziel]").forEach((k) => k.addEventListener("click", () => {
  rundZiel = k.dataset.rundZiel;
  document.querySelectorAll("[data-rund-ziel]").forEach((x) => { const an = x === k; x.setAttribute("aria-selected", String(an)); x.classList.toggle("zweit", !an); });
  $("#rund-erkl").textContent = rundZiel === "online"
    ? "Geht an jeden OFFK3Y ohne Gerät (nie gekoppelt) – erscheint dort als rotes Fenster „Nachricht von OFFK3Y“."
    : "Geht an jeden OFFK3Y-Kurier – gekoppelt mit OFFK3Y-Gerät und früher gekoppelt – erscheint dort als rotes Fenster „Nachricht von OFFK3Y“.";
}));
$("#rund-text").addEventListener("input", () => { $("#rund-zaehler").textContent = $("#rund-text").value.length + " / 400"; });
$("#rund-senden").addEventListener("click", async () => {
  const text = $("#rund-text").value.trim(), an = rundListen[rundZiel] || [];
  if (!text) { melden("Bitte erst eine Nachricht schreiben.", false); return; }
  if (!an.length) { melden("In dieser Gruppe ist gerade niemand.", false); return; }
  const wer = rundZiel === "online" ? "Online-Kuriere" : "OFFK3Y-Kuriere";
  if (!confirm("Nachricht an alle " + an.length + " " + wer + " senden?\n\n" + text)) return;
  const knopf = $("#rund-senden"); knopf.disabled = true;
  let gut = 0;
  for (const kk of an) {
    try { const r = await api("/w/api/tag/knachricht", { k: kk, text }); if (r && r.ok) gut++; } catch (x) {   }
  }
  knopf.disabled = false;
  melden(gut === an.length ? "Nachricht an " + gut + " " + wer + " gespeichert ✓ – kommt mit dem nächsten Tagespaket an."
    : gut + " von " + an.length + " gespeichert – bitte nochmal versuchen.", gut === an.length);
  if (gut === an.length) { $("#rund-text").value = ""; $("#rund-zaehler").textContent = "0 / 400"; }
});



if ($("#neuanfang")) $("#neuanfang").onclick = async () => {
  let l;
  try { l = await api("/w/api/tag/neuanfang/liste", {}); } catch (x) { melden("Werkstatt nicht erreichbar", false); return; }
  if (!l || !l.ok) { melden("Liste nicht lesbar", false); return; }
  const alt = document.getElementById("q-fenster"); if (alt) alt.remove();
  const f = document.createElement("div"); f.id = "q-fenster";
  if (!l.aktiv_zeit) { melden("Neuanfang noch nicht möglich: keine Liste der aktiven Kuriere vom Server – erst einen Rückfilm lesen, der sie enthält.", false); return; }
  if (l.aktiv_zuviel) { melden("Neuanfang nicht möglich: der Server meldet " + l.aktiv_zuviel + " aktive Kuriere, höchstens " + l.max + " passen.", false); return; }
  const zeilen = l.kuriere.map((k, i) => '<label style="display:flex;gap:8px;align-items:baseline;margin:3px 0">' +
    '<input type="checkbox" data-na="' + i + '"' + (k.adr && (k.aktiv || k.admin) ? " checked" : "") + (k.adr ? "" : " disabled") + (k.admin ? ' data-na-admin="1"' : "") + ">" +
    "<span><b>" + sauber(k.name || "ohne Namen") + "</b> <code>" + sauber(k.k.toUpperCase()) + (k.adr ? "…" + sauber(k.adr.slice(-4)) : "") + "</code> " +
    (k.admin ? '<span class="chip admin">Admin-OFFK3Y der Online-Werkstatt – muss bleiben</span> ' : "") +
    (k.aktiv ? '<span class="chip ok">aktiv lt. Server</span>' : '<span class="chip falsch">tot</span>') +
    (k.ausweis ? ' <span class="chip ok">Ausweis</span>' : k.adr ? ' <span class="chip">nur Anmeldung/Server – unbestätigt</span>' : ' <span class="chip">keine volle Adresse – fällt weg</span>') + "</span></label>").join("");
  f.innerHTML = '<div class="q-box" style="max-width:640px;max-height:90vh;overflow:auto"><h3>Neuanfang (nur aktive Kuriere)</h3>' +
    "<p>Löscht <b>alle " + Number(l.geraete) + " Geräte</b> und alles, was an ihnen hängt, und <b>jeden Kurier, den du nicht ankreuzt</b> (Ausweis, Anmeldung, Name, Sperren, Goldbrief-Aktivierungen). " +
    "Es gibt <b>keine Sicherung</b> – nicht rückgängig zu machen. <b>Werkstatt-Schlüssel bleiben, sonst wären Kurier-Siegel und Code-Haus ungültig.</b> Danach das Tagespaket heute noch zum Server bringen.</p>" +
    "<p class=\"leise\">Homepage-Support und -Bestellungen bleiben immer (keine Kuriere). Der Admin-OFFK3Y der Online-Werkstatt ist angekreuzt und muss bleiben.</p>" +
    '<p class="leise">„aktiv lt. Server“ = der Server hat ihn in den letzten 10 Tagen abholen sehen (' + (l.aktiv_zeit ? "Stand " + wann(l.aktiv_zeit) : "noch keine Meldung im Rückfilm") + ") – nur eine Hilfe, entscheide selbst.</p>" +
    '<div id="na-liste">' + (zeilen || "<p>Keine Kuriere bekannt.</p>") + "</div>" +
    '<div class="reihe" style="margin-top:10px">Zum Bestätigen <b>NEUANFANG</b> eintippen: <input type="text" id="na-wort" autocomplete="off" size="12"></div>' +
    '<div class="reihe"><button class="rot klein" id="na-ja" type="button">Neuanfang ausführen</button><button class="zweit klein" id="na-zu" type="button">Abbrechen</button></div>' +
    '<p class="leise" id="na-meldung"></p></div>';
  document.body.appendChild(f);
  f.querySelector("#na-zu").onclick = () => f.remove();
  f.querySelector("#na-ja").onclick = async () => {
    const behalten = [...f.querySelectorAll("input[data-na]:checked")].map((c) => l.kuriere[+c.dataset.na].adr).filter(Boolean);
    const adm = f.querySelector("input[data-na-admin]");
    if (adm && !adm.checked) { f.querySelector("#na-meldung").textContent = "Der Admin-OFFK3Y der Online-Werkstatt muss angekreuzt bleiben – sonst löscht der Server alles zu ihm und die Online-Werkstatt geht nicht mehr. Haken wieder setzen."; return; }
    if (behalten.length > (l.max || 65533)) { f.querySelector("#na-meldung").textContent = "Zu viele angekreuzt (" + behalten.length + ") – höchstens " + l.max + "."; return; }
    const wort = f.querySelector("#na-wort").value.trim();
    if (wort.toUpperCase() !== "NEUANFANG") { f.querySelector("#na-meldung").textContent = "Bitte das Wort NEUANFANG eintippen."; return; }
    if (!confirm("Wirklich ALLE " + l.geraete + " Geräte löschen und nur " + behalten.length + " Kuriere behalten?\n\nKeine Sicherung – nicht rückgängig.")) return;
    const r = await api("/w/api/tag/neuanfang", { behalten, wort });
    if (!r.ok) { f.querySelector("#na-meldung").textContent = r.fehler || "Nicht möglich"; return; }
    f.remove();
    melden("Neuanfang erledigt: " + r.geloescht_geraete + " Geräte gelöscht, " + r.behalten + " Kuriere behalten. Tagespaket heute zum Server bringen.", true);
    laden();
  };
};
