(function () {
  "use strict";
  const PRUEF_MS = 120;
  const LOGO_DUNKEL_FARBEN = ["#4a3913", "#382a0d", "#221805"];
  const PULS_ERSTER_MS = 1200;
  const PULS_ABSTAND_MS = 6000;
  const PULS_DAUER_MS = 1400;
  const NAME_MS = 1300;
  const TITEL_NACH_MS = 150;
  const LOGO_EIN_MS = 1000;
  const PULS_NACH_GOLD_MS = 1600;
  const TITEL_ABSTAND = 10;

  const wurzel = document.documentElement;
  let phase = "aus";
  let goldUhr = 0, pulsUhr = 0;

  const logo = document.createElement("div");
  logo.id = "kipp-logo"; logo.className = "kipp-eigen"; logo.setAttribute("aria-hidden", "true");
  const FORMEN = (f) => '<rect x="16" y="16" width="34" height="34" rx="6" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<rect x="26" y="26" width="14" height="14" rx="2" fill="url(#' + f + ')"/><rect x="58" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="72" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/><rect x="18" y="58" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="18" y="72" width="9" height="9" rx="2" fill="url(#' + f + ')"/><circle cx="62" cy="62" r="11" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<path d="M70 70l14 14M78 78l-5 5M84 84l-4 4" stroke="url(#' + f + ')" stroke-width="6" stroke-linecap="round" fill="none"/>';
  logo.innerHTML = '<svg viewBox="10 10 80 80"><defs>' +
    '<linearGradient id="kipp-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1bf"/><stop offset=".45" stop-color="#e8b830"/><stop offset="1" stop-color="#8a5a06"/></linearGradient>' +
    '<linearGradient id="kipp-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + LOGO_DUNKEL_FARBEN[0] + '"/><stop offset=".45" stop-color="' + LOGO_DUNKEL_FARBEN[1] + '"/><stop offset="1" stop-color="' + LOGO_DUNKEL_FARBEN[2] + '"/></linearGradient>' +
    '</defs><g class="logo-hell">' + FORMEN("kipp-f") + '</g><g class="logo-dunkel" style="opacity:0">' + FORMEN("kipp-d") + '</g></svg>';
  let logoDunkel = logo.querySelector(".logo-dunkel");
  const logoBild = () => logo.querySelector("svg, .sp-z");
  document.body.appendChild(logo);
  { const zb = new Image();
    zb.onload = () => {
      const deck = logoDunkel ? logoDunkel.style.opacity : "0";
      logo.innerHTML = '<div class="sp-z"><div class="sp-z-gold"></div><div class="logo-dunkel" style="opacity:' + (deck || "0") + '"></div></div>';
      logoDunkel = logo.querySelector(".logo-dunkel");
    };
    zb.src = "zeichen.png"; }

  function sperreSichtbar() {
    const s = document.getElementById("s-sperre");
    if (!s || s.classList.contains("weg")) return false;
    if (wurzel.classList.contains("buehne-an")) return false;
    const f = document.getElementById("fake");
    return !(f && !f.classList.contains("weg"));
  }
  function musterSperreAktiv() {
    if (!sperreSichtbar()) return false;
    if (phase === "gold") return true;
    return typeof netzModus !== "undefined" && !!netzModus && !netzModus.sichtbar;
  }
  function kurzSichtbar() {
    const f = document.getElementById("fake"), s = document.getElementById("s-sperre");
    return !!(f && !f.classList.contains("weg") && wurzel.classList.contains("fake-kulisse") && s && !s.classList.contains("weg"));
  }
  function kurzRaster() { try { return typeof window.goldRaster === "function" ? window.goldRaster() : null; } catch (x) { return null; } }

  function hintergrund(goldAn, raster) { try { if (window.ok2Hintergrund && window.ok2Hintergrund.gold) window.ok2Hintergrund.gold(goldAn, raster); } catch (x) {   } }

  function phaseSetzen(neu) {
    phase = neu;
    clearTimeout(goldUhr);
    wurzel.classList.toggle("kipp-tor", neu === "tor");
    wurzel.classList.toggle("kipp-gold", neu === "gold");
    wurzel.classList.toggle("kipp-an", neu === "tor" || neu === "gold");
    wurzel.classList.toggle("kipp-kurz", neu === "kurz");
    logoZurueck();
    if (neu === "tor") { titelZeigen(true, TITEL_NACH_MS); logoEinblenden(); goldUhr = setTimeout(torAuf, NAME_MS); }
    else if (neu !== "gold") titelZeigen(false);
    if (neu !== "gold") wurzel.classList.remove("kipp-titel-dimm");
    if (neu === "kurz") kurzAn();
    else {
      const h = document.getElementById("fake-hinweis");
      if (h) h.style.top = "";
      if (neu !== "gold") hintergrund(false);
    }
  }

  function kurzAn() {
    hintergrund(true, kurzRaster());
    kurzLogoSetzen();
    clearTimeout(pulsUhr);
    pulsUhr = setTimeout(function weiter() { herzschlag(); pulsUhr = setTimeout(weiter, PULS_ABSTAND_MS); }, PULS_ERSTER_MS);
  }
  function kurzLogoSetzen() {
    let r = null;
    try { r = typeof window.goldLogoLage === "function" ? window.goldLogoLage() : null; } catch (x) { r = null; }
    const breite = logo.offsetWidth;
    if (!r || !breite) return false;
    const dx = r.x + r.w / 2 - window.innerWidth / 2, dy = r.y + r.h / 2 - window.innerHeight / 2;
    logo.style.transform = "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px)) scale(" + (r.w / breite).toFixed(3) + ")";
    logo.style.opacity = "1"; logo.style.filter = "none"; if (logoDunkel) logoDunkel.style.opacity = "1";
    const h = document.getElementById("fake-hinweis");
    if (h) h.style.top = Math.round(r.y + r.h + 14) + "px";
    return true;
  }

  function torAuf() {
    if (phase !== "tor") return;
    phase = "gold";
    wurzel.classList.remove("kipp-tor");
    wurzel.classList.add("kipp-gold");
    titelZeigen(true);
    wurzel.classList.add("kipp-titel-dimm");
    hintergrund(true);
    clearTimeout(pulsUhr);
    pulsUhr = setTimeout(function weiter() { herzschlag(); pulsUhr = setTimeout(weiter, PULS_ABSTAND_MS); }, PULS_NACH_GOLD_MS);
  }
  function logoEinblenden() {
    if (!kurzLogoSetzen()) { logo.style.opacity = "1"; if (logoDunkel) logoDunkel.style.opacity = "1"; }
    if (logo.animate) logo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LOGO_EIN_MS, easing: "ease-in", fill: "forwards" });
  }
  const titel = document.createElement("div");
  titel.id = "kipp-titel"; titel.className = "kipp-eigen"; titel.setAttribute("aria-hidden", "true"); titel.textContent = document.title || "";
  document.body.appendChild(titel);
  try { if (window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   }
  let titelUhr = 0;
  function titelZeigen(an, spaeter) {
    clearTimeout(titelUhr);
    if (!an) { wurzel.classList.remove("kipp-titel-an"); return; }
    const setzen = () => {
      try { const r = window.goldLogoLage ? window.goldLogoLage() : null; if (r) titel.style.top = Math.round(r.y + r.h + TITEL_ABSTAND) + "px"; } catch (x) {   }
      wurzel.classList.add("kipp-titel-an");
    };
    if (spaeter) titelUhr = setTimeout(setzen, spaeter); else setzen();
  }

  function herzschlag() {
    if ((phase !== "gold" && phase !== "kurz") || document.hidden) return;
    const bild = logoBild();
    if (!bild || !bild.animate) return;
    const zeit = { duration: PULS_DAUER_MS, easing: "ease-in-out" };
    bild.animate([{ transform: "scale(1)", offset: 0 }, { transform: "scale(1.14)", offset: .3 }, { transform: "scale(.97)", offset: .55 },
                  { transform: "scale(1.04)", offset: .75 }, { transform: "scale(1)", offset: 1 }], zeit);
    bild.animate([{ filter: "drop-shadow(0 0 0 rgba(255, 210, 110, 0))", offset: 0 }, { filter: "drop-shadow(0 0 16px rgba(255, 210, 110, .55))", offset: .3 },
                  { filter: "drop-shadow(0 0 6px rgba(255, 210, 110, .25))", offset: .7 }, { filter: "drop-shadow(0 0 0 rgba(255, 210, 110, 0))", offset: 1 }], zeit);
    if (logoDunkel && logoDunkel.animate) logoDunkel.animate([{ opacity: 1, offset: 0 }, { opacity: 0, offset: .25 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: 1 }], zeit);
  }
  function logoZurueck() {
    try { if (logo.getAnimations) logo.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    try { if (logoDunkel && logoDunkel.getAnimations) logoDunkel.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    clearTimeout(pulsUhr);
    try { const bild = logoBild(); if (bild && bild.getAnimations) bild.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    logo.style.transform = ""; logo.style.opacity = ""; logo.style.filter = ""; if (logoDunkel) logoDunkel.style.opacity = "0";
  }

  for (const art of ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend",
                     "click", "contextmenu", "dblclick", "gesturestart", "gesturechange"]) {
    const fn = (e) => {
      if (!wurzel.classList.contains("kipp-tor")) return;
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
    };
    if ((art === "touchstart" || art === "touchmove") && typeof touchWaechter === "function") touchWaechter(window, art, fn, true);
    else window.addEventListener(art, fn, { capture: true, passive: false });
  }

  function pruefen() {
    try {
      if (kurzSichtbar()) {
        if (phase !== "kurz") phaseSetzen("kurz");
        else {
          hintergrund(true, kurzRaster());
          if (!logo.style.transform) kurzLogoSetzen();
        }
        return;
      }
      if (phase === "kurz") { phaseSetzen("aus"); kurzNachlauf(); }
      const aktiv = musterSperreAktiv();
      if (!aktiv && phase !== "aus") phaseSetzen("aus");
      else if (aktiv && phase === "aus") phaseSetzen("tor");
    } catch (x) { if (phase !== "frei") phaseSetzen("frei"); }
  }
  const NACHLAUF_MS = 700;
  let nachlaufUhr = 0;
  function kurzNachlauf() {
    wurzel.classList.add("kipp-kurz-nach");
    clearTimeout(nachlaufUhr);
    nachlaufUhr = setTimeout(() => wurzel.classList.remove("kipp-kurz-nach"), NACHLAUF_MS);
  }
  setInterval(pruefen, PRUEF_MS);
  if (window.MutationObserver) {
    const m = document.querySelector("main");
    if (m) new MutationObserver(pruefen).observe(m, { subtree: true, attributes: true, attributeFilter: ["class"] });
    new MutationObserver(() => { if (phase === "kurz" || kurzSichtbar()) pruefen(); })
      .observe(wurzel, { attributes: true, attributeFilter: ["class"] });
  }
  window.addEventListener("resize", () => {
    if (phase === "kurz") { hintergrund(true, kurzRaster()); kurzLogoSetzen(); }
    else if (phase === "tor" || phase === "gold") { kurzLogoSetzen(); titelZeigen(true); }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (phase === "gold" || phase === "tor") && typeof netzModus !== "undefined" && netzModus) phaseSetzen("aus");
  });

})();
