(function () {
  "use strict";
  const PRUEF_MS = 120;
  const TIPP_WEG_PX = 24;
  const LOGO_DUNKEL_FARBEN = ["#4a3913", "#382a0d", "#221805"];
  const PULS_ERSTER_MS = 1200;
  const PULS_ABSTAND_MS = 6000;
  const PULS_DAUER_MS = 1400;
  const LADEN_ENDE = 75;
  const LADEN_DAUER_MS = 34000;
  const DATEI_WECHSEL_MS = [70, 170];
  const TITEL_NACH_MS = 1000;
  const TITEL_ABSTAND = 10;
  const LOGO_EIN_MS = 2400;
  const TOR_SPERRE_MS = 600;
  const LADEN_LANGSAM_AB = 40, LADEN_HAENGER = [62, 67], HAENGER_MS = [7000, 10000], DATEI_ARBEIT_MS = [2000, 3000];

  const wurzel = document.documentElement;
  let phase = "aus";
  let goldUhr = 0, tippStart = null, pulsUhr = 0, ladenUhr = 0, dateiUhr = 0, ladenWert = 0;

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
  const logoDunkel = logo.querySelector(".logo-dunkel");
  document.body.appendChild(logo);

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
    tippStart = null;
    wurzel.classList.toggle("kipp-tor", neu === "tor");
    wurzel.classList.toggle("kipp-gold", neu === "gold");
    wurzel.classList.toggle("kipp-an", neu === "tor" || neu === "gold");
    wurzel.classList.toggle("kipp-kurz", neu === "kurz");
    logoZurueck();
    ladenWeg();
    if (neu === "tor") titelZeigen(true, TITEL_NACH_MS); else if (neu !== "gold") titelZeigen(false);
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
    logo.style.opacity = "1"; logo.style.filter = "none"; logoDunkel.style.opacity = "1";
    const h = document.getElementById("fake-hinweis");
    if (h) h.style.top = Math.round(r.y + r.h + 14) + "px";
    return true;
  }

  function torAuf() {
    phaseSetzen("gold");
    titelZeigen(true);
    wurzel.classList.add("kipp-titel-dimm");
    wurzel.classList.add("kipp-tor");
    hintergrund(true);
    logoEinblenden();
    ladenZeigen();
    goldUhr = setTimeout(() => { if (phase === "gold") wurzel.classList.remove("kipp-tor"); }, TOR_SPERRE_MS);
  }
  function logoEinblenden() {
    if (!kurzLogoSetzen()) { logo.style.opacity = "1"; logoDunkel.style.opacity = "1"; }
    if (logo.animate) logo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LOGO_EIN_MS, easing: "ease-in", fill: "forwards" });
    clearTimeout(pulsUhr);
    pulsUhr = setTimeout(function weiter() { herzschlag(); pulsUhr = setTimeout(weiter, PULS_ABSTAND_MS); }, LOGO_EIN_MS + PULS_ERSTER_MS);
  }
  const titel = document.createElement("div");
  titel.id = "kipp-titel"; titel.className = "kipp-eigen"; titel.setAttribute("aria-hidden", "true"); titel.textContent = "OFFK3Y";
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
    const bild = logo.querySelector("svg");
    if (!bild || !bild.animate) return;
    const zeit = { duration: PULS_DAUER_MS, easing: "ease-in-out" };
    bild.animate([{ transform: "scale(1)", offset: 0 }, { transform: "scale(1.14)", offset: .3 }, { transform: "scale(.97)", offset: .55 },
                  { transform: "scale(1.04)", offset: .75 }, { transform: "scale(1)", offset: 1 }], zeit);
    bild.animate([{ filter: "drop-shadow(0 0 0 rgba(255, 210, 110, 0))", offset: 0 }, { filter: "drop-shadow(0 0 16px rgba(255, 210, 110, .55))", offset: .3 },
                  { filter: "drop-shadow(0 0 6px rgba(255, 210, 110, .25))", offset: .7 }, { filter: "drop-shadow(0 0 0 rgba(255, 210, 110, 0))", offset: 1 }], zeit);
    logoDunkel.animate([{ opacity: 1, offset: 0 }, { opacity: 0, offset: .25 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: 1 }], zeit);
  }
  function logoZurueck() {
    try { if (logo.getAnimations) logo.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    try { if (logoDunkel.getAnimations) logoDunkel.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    clearTimeout(pulsUhr);
    try { const bild = logo.querySelector("svg"); if (bild && bild.getAnimations) bild.getAnimations().forEach((a) => a.cancel()); } catch (x) {   }
    logo.style.transform = ""; logo.style.opacity = ""; logo.style.filter = ""; logoDunkel.style.opacity = "0";
  }

  const laden = document.createElement("div");
  laden.id = "kipp-laden"; laden.className = "kipp-eigen"; laden.setAttribute("aria-hidden", "true");
  laden.innerHTML = '<div class="kl-zeile"><span class="kl-datei"></span><span class="kl-prozent">0 %</span></div>' +
    '<div class="kl-spur"><div class="kl-fuell"></div></div>';
  document.body.appendChild(laden);
  const ladenDatei = laden.querySelector(".kl-datei"), ladenProzent = laden.querySelector(".kl-prozent"), ladenFuell = laden.querySelector(".kl-fuell");
  const ORDNER = ["kern", "codec", "krypto", "lib", "res", "daten", "cache", "ui", "tresor", "netz", "glyph", "sys"];
  const NAMEN = ["schluessel_ring", "tagescode_puffer", "aes_gcm_tabellen", "ecdh_p256", "kontakte_idx", "verlauf", "wand_textur",
    "strichschrift", "chiffre_block", "zxing_wasm", "qr_dekoder", "stunden_kette", "siegel_pruef", "monolith", "klartext_map",
    "oeffentlich_idx", "sprachpaket_de", "puffer_seg", "hash_tab", "geraet_id", "rauschen", "entropie_pool", "pbkdf2_runden"];
  const ENDUNGEN = [".bin", ".dat", ".idx", ".blob", ".chunk", ".wasm", ".tex", ".map", ".pak", ".seg"];
  const wuerfel = (n) => Math.floor(Math.random() * n);
  function dateiName() {
    const n = NAMEN[wuerfel(NAMEN.length)], nr = Math.random() < .5 ? "_" + String(wuerfel(64)).padStart(2, "0") : "";
    return ORDNER[wuerfel(ORDNER.length)] + "/" + n + nr + ENDUNGEN[wuerfel(ENDUNGEN.length)];
  }
  function ladenZeigen() {
    ladenWert = 0;
    ladenFuell.style.width = "0%"; ladenProzent.textContent = "0 %"; ladenDatei.textContent = dateiName();
    laden.classList.add("an");
    clearTimeout(ladenUhr); clearTimeout(dateiUhr);
    let haengt = false;
    const haenger = LADEN_HAENGER.slice();
    (function datei() {
      if (!haengt) ladenDatei.textContent = dateiName();
      if (ladenWert < LADEN_ENDE) dateiUhr = setTimeout(datei, DATEI_WECHSEL_MS[0] + wuerfel(DATEI_WECHSEL_MS[1] - DATEI_WECHSEL_MS[0]));
    })();
    const zwischen = (a) => a[0] + wuerfel(a[1] - a[0]);
    (function schritt() {
      haengt = false;
      if (ladenWert >= LADEN_ENDE) return;
      const mittel = LADEN_ENDE / (LADEN_DAUER_MS / 400);
      const langsam = ladenWert >= LADEN_LANGSAM_AB;
      const pause = Math.random() < (langsam ? .18 : .12), arbeit = langsam && Math.random() < .12;
      let neu = Math.min(LADEN_ENDE, ladenWert + (pause || arbeit ? 0 : mittel * (langsam ? .5 : 1) * (.3 + Math.random() * 1.4)));
      let warten = arbeit ? zwischen(DATEI_ARBEIT_MS) : pause ? 700 + wuerfel(1600) : (langsam ? 220 : 140) + wuerfel(240);
      if (haenger.length && neu >= haenger[0]) {
        neu = haenger.shift(); warten = zwischen(HAENGER_MS); haengt = true;
      } else if (arbeit) haengt = true;
      ladenWert = neu;
      ladenFuell.style.width = ladenWert.toFixed(2) + "%";
      ladenProzent.textContent = Math.floor(ladenWert) + " %";
      if (ladenWert < LADEN_ENDE) ladenUhr = setTimeout(schritt, warten);
    })();
  }
  function ladenWeg() {
    clearTimeout(ladenUhr); clearTimeout(dateiUhr);
    laden.classList.remove("an");
  }

  function eckFeld() {
    try { if (typeof window.goldEckKaestchen === "function") { const r = window.goldEckKaestchen(); if (r) return r; } } catch (x) {   }
    const g = 70;
    return { x: window.innerWidth - g, y: window.innerHeight - g, w: g, h: g };
  }
  const imFeld = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  for (const art of ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend",
                     "click", "contextmenu", "dblclick", "gesturestart", "gesturechange"]) {
    const fn = (e) => {
      if (!wurzel.classList.contains("kipp-tor")) return;
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
      if (phase !== "tor") return;
      if (art === "pointerdown") tippStart = e.isPrimary === false ? null : { x: e.clientX, y: e.clientY };
      else if (art === "pointercancel") tippStart = null;
      else if (art === "pointerup" && tippStart) {
        const r = eckFeld(), a = tippStart;
        tippStart = null;
        if (Math.hypot(e.clientX - a.x, e.clientY - a.y) <= TIPP_WEG_PX && imFeld(r, a.x, a.y) && imFeld(r, e.clientX, e.clientY)) torAuf();
      }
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
  window.addEventListener("resize", () => { if (phase === "kurz") { hintergrund(true, kurzRaster()); kurzLogoSetzen(); } });


  document.addEventListener("visibilitychange", () => {
    if (document.hidden && phase === "gold" && typeof netzModus !== "undefined" && netzModus) phaseSetzen("aus");
  });

})();
