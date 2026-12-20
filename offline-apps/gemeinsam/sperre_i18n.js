"use strict";
(function () {
  const SCHLUESSEL = "bv_sprache";
  let sprache = null;
  try { sprache = localStorage.getItem(SCHLUESSEL); } catch (x) { sprache = null; }
  if (sprache !== "de" && sprache !== "en") sprache = String(navigator.language || "de").toLowerCase().indexOf("de") === 0 ? "de" : "en";
  window.SPRACHE = sprache;
  try { document.documentElement.lang = sprache; } catch (x) {   }
  window.spracheSetzen = function (s) {
    if (s !== "de" && s !== "en") return;
    try { localStorage.setItem(SCHLUESSEL, s); } catch (x) {   }
    try { location.replace(new URL("./", location.href).href); } catch (x) { location.reload(); }
  };
  window.spracheZeileHtml = function () {
    const k = (s) => '<button type="button" data-sprache="' + s + '"' + (sprache === s ? ' class="an"' : "") + ">" + (s === "de" ? "Deutsch" : "English") + "</button>";
    return '<div class="m-zeile sprache-zeile i18n-nein"><span>Sprache / Language</span><span class="sprache-wahl">' + k("de") + k("en") + "</span></div>";
  };
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest && e.target.closest("[data-sprache]");
    if (!b) return;
    e.preventDefault();
    if (b.getAttribute("data-sprache") !== sprache) window.spracheSetzen(b.getAttribute("data-sprache"));
  });
  window.spT = (t) => t;
  const D = window.SPERRE_EN;
  if (sprache !== "en" || !D) return;

  const APP = document.documentElement.getAttribute("data-app") || "codes";
  const eng = (t) => String(t).replace(/\s+/g, " ");
  const exakt = new Map(Object.entries(D.exakt || {}));
  for (const [k, v] of Object.entries((D.app || {})[APP] || {})) exakt.set(k, v);
  for (const [k, v] of Array.from(exakt)) if (!exakt.has(eng(k))) exakt.set(eng(k), v);
  const muster = [];
  for (const m of D.muster || []) { try { muster.push([new RegExp(m.de), m.en]); } catch (x) {   } }
  const BUCHSTABE = /[A-Za-zÄÖÜäöüß]/;
  const cache = new Map();

  function tr(s, tiefe) {
    tiefe = tiefe || 0;
    if (!s || !BUCHSTABE.test(s)) return s;
    if (tiefe === 0 && cache.has(s)) return cache.get(s);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const roh = m[2], kerne = eng(roh) === roh ? [roh] : [roh, eng(roh)];
    let aus = null;
    for (const kern of kerne) {
      const e = exakt.get(kern);
      if (e !== undefined) { aus = e; break; }
      if (kern !== roh) break;
      for (const [re, en] of muster) {
        const r = re.exec(kern);
        if (!r) continue;
        aus = en.replace(/\$(\d)|\{(\d)\}/g, (_, i, w) => { if (w) return r[+w] || ""; const g = r[+i] || ""; return tiefe < 2 ? tr(g, tiefe + 1) : g; });
        break;
      }
      if (aus !== null) break;
    }
    if (aus === null && tiefe < 2 && /\n/.test(roh)) {
      const teile = roh.split(/(\n+)/);
      const neu = teile.map((t) => (/^\n+$/.test(t) ? t : tr(t, tiefe + 1)));
      if (neu.some((t, i) => t !== teile[i])) aus = neu.join("");
    }
    const erg = aus === null ? s : m[1] + aus + m[3];
    if (tiefe === 0) { if (cache.size > 3000) cache.clear(); cache.set(s, erg); }
    return erg;
  }
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const uhrEn = (h, mi) => ((+h % 12) || 12) + ":" + mi + (+h < 12 ? " AM" : " PM");
  function datumEn(s) {
    if (!s || s.indexOf(".") < 0) return s;
    return s.replace(/(^|[^\d.])(\d{2})\.(\d{2})\.(\d{4})(?: · (\d{2}):(\d{2})(?!:?\d))?(?![\d.])/g, (a, v, d, mo, y, h, mi) => {
      if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return a;
      return v + MON[+mo - 1] + " " + (+d) + ", " + y + (h ? " · " + uhrEn(h, mi) : "");
    }).replace(/(^|[^\d.])(\d{2})\.(\d{2})\.(?=\s|$)/g, (a, v, d, mo) => (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) ? a : v + MON[+mo - 1] + " " + (+d));
  }
  window.spT = (t) => (typeof t === "string" ? datumEn(tr(t)) : t);

  const NUTZER = {
    tresor: "#liste .z-name, #e-inhalt .e-kopf h2, #e-inhalt .d-wert, #g-pw",
    kamera: "",
    dokumente: "#liste .z-name, #d-name, #a-name, #d-info .d-notiz",
    notizen: "#liste .z-name, #liste .z-unter",
    diktat: "#liste .z-name, #d-titel",
    adressen: "#liste .z-name, #k-inhalt .k-kopf h2, #k-inhalt .k-firma, #k-inhalt .d-wert.mono, #k-inhalt .d-wert.d-text, #k-inhalt .d-mail",
    kalender: "#k-unten .z-name",
    krypto: "#liste .z-name, #b-liste .z-name, #liste .z-unter, #b-liste .z-unter, #w-inhalt h2.k-name, #w-inhalt .k-wert, .k-w, [data-wort], .k-adresse, .k-name-gut b, #blatt .k-sats + .k-hinweis",
    rechner: "#liste .z-name, #liste .z-unter",
    center: "#e-text, #liste .z-unter",
    pgp: "#l-text, #v-liste .z-unter, #liste .z-name.sx-name, #v-titel, #w-an .z-name, #w-an .z-unter, #f-fp, #blatt .p-fp",
    codes: "#liste .z-name, #liste .z-konto, #blatt .m-zeile[data-kid]",
  };
  const AUSSER = "script, style, textarea, input, select.i18n-nein, .sx-bild, .sprache-wahl, .i18n-nein" + (NUTZER[APP] ? ", " + NUTZER[APP] : "");
  window.spAusser = AUSSER;
  const gesperrt = (el) => !el || !el.closest || !!el.closest(AUSSER);
  const ATTR = ["placeholder", "title", "aria-label"];
  function attribute(el) {
    const feld = el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT");
    if (feld ? (NUTZER[APP] && el.matches(NUTZER[APP])) || el.matches(".i18n-nein") || gesperrt(el.parentElement) : gesperrt(el)) return;
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (v) { const u = datumEn(tr(v)); if (u !== v) el.setAttribute(a, u); }
    }
  }
  function text(n) {
    if (gesperrt(n.parentElement)) return;
    const v = n.nodeValue, u = datumEn(tr(v));
    if (u !== v) n.nodeValue = u;
  }
  function durch(wurzel) {
    if (!wurzel) return;
    if (wurzel.nodeType === 3) { text(wurzel); return; }
    if (wurzel.nodeType !== 1) return;
    attribute(wurzel);
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) text(n); else attribute(n); }
  }
  function start() {
    durch(document.body);
    new MutationObserver((liste) => {
      for (const m of liste) {
        if (m.type === "characterData") text(m.target);
        else if (m.type === "attributes") attribute(m.target);
        else for (const n of m.addedNodes) durch(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
