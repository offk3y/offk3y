"use strict";
(function () {
  const REGELN = {
    "de": {
      "gold": ["OFFK3Y Goldbriefe", "OFFK3Y Goldbrief", "Goldbriefe", "Goldbrief", "OFFK3Y-Geräten", "OFFK3Y-Geräte", "OFFK3Y-Geräts", "OFFK3Y-Gerät", "OFFK3Y-Codec", "Offline-Apps", "Offline-Geräten", "Offline-Geräte", "Offline-Gerät",
               "Codec", "Geräten", "Geräte", "Geräts", "Gerät"],
      "eis": ["OFFK3Y Kurier", "Kurier-App", "Kurier-Web", "OFFK3Y-Kuriere", "OFFK3Y-Kurier", "Online-Kurier", "Offline-Kurier", "Kurieren", "Kuriere", "Kuriers", "Kurier",
              "OFFK3Y-App", "Android-App", "Notizen-App", "Web-App", "App"],
      "nicht": ["App Orbot", "App OpenKeychain", "wie eine App", "App scannen", "Schädliche App", "App Store", "App-Store",
                "dein Gerät nicht", "Geräte zuordnen", "entsperrtes Gerät", "jede Web-App"]
    },
    "en": {
      "gold": ["OFFK3Y Gold Letters", "OFFK3Y Gold Letter", "Gold Letters", "Gold Letter", "OFFK3Y devices", "OFFK3Y device", "offline devices", "offline device", "offline apps", "Offline apps", "Codec", "the device", "The device"],
      "eis": ["OFFK3Y Courier", "courier app", "Courier app", "courier web", "Courier web", "OFFK3Y couriers", "OFFK3Y courier", "couriers", "Couriers", "courier", "Courier", "OFFK3Y app", "Android app", "web app",
              "the app", "The app"],
      "nicht": ["the app Orbot", "app Orbot", "OpenKeychain", "App Store"]
    }
  };
  const BUCHST = "A-Za-z0-9ÄÖÜäöüß";
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function muster(r) {
    const alle = r.gold.map((w) => [w, "g"]).concat(r.eis.map((w) => [w, "e"])).sort((a, b) => b[0].length - a[0].length);
    const art = new Map(alle);
    return { re: new RegExp("(^|[^" + BUCHST + "-])(" + alle.map((a) => esc(a[0])).join("|") + ")(?![" + BUCHST + "])", "g"), art, nicht: r.nicht };
  }
  const SPRACHE = () => (window.SPRACHE === "en" ? "en" : "de");
  const M = { de: muster(REGELN.de), en: muster(REGELN.en) };
  const AUS = "script, style, noscript, textarea, input, select, option, button, svg, canvas, nav, .knopf, .sx, .fw-g, .fw-e, .sz, .recht, [data-kein-farbwort]";

  function treffer(text, m) {
    const aus = [];
    for (const n of m.nicht) { let i = -1; while ((i = text.indexOf(n, i + 1)) >= 0) aus.push([i, i + n.length]); }
    const r = []; let x; m.re.lastIndex = 0;
    while ((x = m.re.exec(text))) {
      const a = x.index + x[1].length, e = a + x[2].length;
      if (!aus.some((b) => a < b[1] && e > b[0])) r.push({ a, e, art: m.art.get(x[2]) });
      if (m.re.lastIndex === x.index) m.re.lastIndex++;
    }
    return r;
  }
  function knoten(n) {
    if (!n.parentNode || !n.nodeValue || !/\S/.test(n.nodeValue)) return;
    const el = n.parentElement; if (!el || el.closest(AUS)) return;
    const t = treffer(n.nodeValue, M[SPRACHE()]); if (!t.length) return;
    const f = document.createDocumentFragment(), s = n.nodeValue; let pos = 0;
    for (const x of t) {
      if (x.a > pos) f.appendChild(document.createTextNode(s.slice(pos, x.a)));
      const sp = document.createElement("span"); sp.className = x.art === "g" ? "fw-g" : "fw-e"; sp.textContent = s.slice(x.a, x.e);
      f.appendChild(sp); pos = x.e;
    }
    if (pos < s.length) f.appendChild(document.createTextNode(s.slice(pos)));
    n.parentNode.replaceChild(f, n);
  }
  function durch(w) {
    if (!w) return;
    if (w.nodeType === 3) { knoten(w); return; }
    if (w.nodeType !== 1 || (w.closest && w.closest(AUS))) return;
    const it = document.createTreeWalker(w, NodeFilter.SHOW_TEXT), liste = [];
    let n; while ((n = it.nextNode())) liste.push(n);
    liste.forEach(knoten);
  }
  window.farbwortAuspacken = function (w) {
    const eltern = new Set();
    (w || document.body).querySelectorAll("span.fw-g, span.fw-e").forEach((sp) => {
      const p = sp.parentNode; if (!p) return;
      p.replaceChild(document.createTextNode(sp.textContent), sp); eltern.add(p);
    });
    eltern.forEach((p) => p.normalize());
  };
  let offen = new Set(), uhr = 0;
  function spaeter(n) { offen.add(n); if (!uhr) uhr = setTimeout(() => { uhr = 0; const l = offen; offen = new Set(); l.forEach(durch); }, 60); }
  function start() {
    setTimeout(() => {
      durch(document.body);
      new MutationObserver((liste) => {
        for (const m of liste) {
          if (m.type === "characterData") spaeter(m.target);
          else for (const n of m.addedNodes) spaeter(n);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }, 0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
