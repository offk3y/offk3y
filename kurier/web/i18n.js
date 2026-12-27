"use strict";
(function () {
  const SCHLUESSEL = "bv_sprache";
  let sprache = null;
  try { sprache = localStorage.getItem(SCHLUESSEL); } catch (x) { sprache = null; }
  if (sprache !== "de" && sprache !== "en") sprache = String(navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en";
  window.SPRACHE = sprache;
  window.uhrzeitHM = function (d, sek) {
    const z = (n) => String(n).padStart(2, "0"), s = sek ? ":" + z(d.getSeconds()) : "", h = d.getHours();
    return sprache === "en" ? (h % 12 || 12) + ":" + z(d.getMinutes()) + s + (h < 12 ? " AM" : " PM") : z(h) + ":" + z(d.getMinutes()) + s;
  };
  window.stundeText = function (d) { const h = d.getHours(); return sprache === "en" ? (h % 12 || 12) + (h < 12 ? " AM" : " PM") : String(h).padStart(2, "0") + " Uhr"; };
  window.spracheSetzen = function (s) {
    try { localStorage.setItem(SCHLUESSEL, s); } catch (x) {   }
    try { if (window.ntNeuladen) window.ntNeuladen(); } catch (x) {   }
    try { location.replace(new URL("./", location.href).href); } catch (x) { location.reload(); }
  };
  document.documentElement.lang = sprache;
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-sprache]");
    if (b && b.dataset.sprache !== window.SPRACHE) window.spracheSetzen(b.dataset.sprache);
  });
  function wahlZeigen() {
    for (const b of document.querySelectorAll("[data-sprache]")) b.classList.toggle("an", b.dataset.sprache === window.SPRACHE);
  }
  const D = window.I18N_EN;
  if (sprache !== "en" || !D) { document.addEventListener("DOMContentLoaded", wahlZeigen); if (document.readyState !== "loading") wahlZeigen(); return; }

  const eng = (t) => String(t).replace(/\s+/g, " ");
  const exakt = new Map(Object.entries(D.exakt || {}));
  for (const [k, v] of Object.entries(D.exakt || {})) if (!exakt.has(eng(k))) exakt.set(eng(k), v);
  const muster = [];
  for (const m of D.muster || []) { try { muster.push([new RegExp(m.de), m.en]); } catch (x) {   } }
  const skip = window.I18N_SKIP || {};
  const SKIP_IN = (skip.innen || "") + (skip.innen ? ", " : "") + "script, style, textarea, code.block, .sprache-wahl";
  const SKIP_DIREKT = skip.direkt || "";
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
        aus = en.replace(/\$(\d)/g, (_, i) => { const g = r[+i] || ""; return tiefe < 2 ? tr(g, tiefe + 1) : g; });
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
    if (tiefe === 0) { if (cache.size > 5000) cache.clear(); cache.set(s, erg); }
    return erg;
  }
  window.uebersetzen = tr;

  function gesperrt(el) {
    if (!el) return true;
    if (SKIP_IN && el.closest(SKIP_IN)) return true;
    if (SKIP_DIREKT && el.matches(SKIP_DIREKT)) return true;
    return false;
  }
  const ATTR = ["placeholder", "title", "aria-label"];
  function attribute(el) {
    if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT") ? gesperrt(el.parentElement) : gesperrt(el)) return;
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (v) { const u = tr(v); if (u !== v) el.setAttribute(a, u); }
    }
  }
  function text(n) {
    const el = n.parentElement;
    if (gesperrt(el)) return;
    const v = n.nodeValue, u = tr(v);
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
    wahlZeigen();
    durch(document.body);
    if (document.title) document.title = tr(document.title);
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
