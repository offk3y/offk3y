(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const feld = $("#aufnahme"), weg = $("#b-ton-weg"), eingabe = feld && feld.parentNode;
  if (!feld || !weg || !eingabe) return;
  const SVG = (pfade) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + pfade.map((d) => '<path d="' + d + '"/>').join("") + "</svg>";
  const MIKRO = SVG(["M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z", "M6.5 11.5a5.5 5.5 0 0 0 11 0", "M12 17v3.5"]);
  const ZICKZACK = SVG(["M2 12h2.5l2-5 3 10 3-12 3 14 2.5-9 1.5 4H22"]);
  const KREUZ = SVG(["M6 6l12 12M18 6L6 18"]);
  const PAUSE = SVG(["M9 6.5v11", "M15 6.5v11"]);
  const WEITER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/></svg>';

  weg.innerHTML = KREUZ; weg.setAttribute("aria-label", "Aufnahme verwerfen");
  const welle = document.createElement("span"); welle.className = "az-welle"; welle.setAttribute("aria-hidden", "true");
  const N = 44; const balken = [];
  for (let i = 0; i < N; i++) { const b = document.createElement("i"); welle.appendChild(b); balken.push(b); }
  feld.appendChild(welle);
  const pause = document.createElement("button"); pause.type = "button"; pause.id = "b-ton-pause";
  pause.innerHTML = PAUSE; pause.setAttribute("aria-label", "Aufnahme pausieren");
  pause.addEventListener("pointerdown", (ev) => ev.preventDefault());
  pause.onclick = (ev) => { ev.stopPropagation(); if (typeof aufnahmePause === "function") aufnahmePause(false); zeigen(); };
  feld.appendChild(weg);
  const oben = document.createElement("div"); oben.id = "aufnahme-oben"; oben.className = "weg";
  { const z = document.getElementById("ton-zeit"); oben.appendChild(pause); if (z) oben.appendChild(z); }
  eingabe.appendChild(oben);
  const obenStelle = () => {
    if (oben.classList.contains("weg")) return;
    const r = eingabe.getBoundingClientRect(); let m = null;
    for (const b of eingabe.querySelectorAll(".rund")) { if (b.offsetParent === null || b.id === "b-chat-scan") continue; const q = b.getBoundingClientRect(); if (!m || q.right > m.right) m = q; }
    if (!m || !r.width) return;
    oben.style.right = Math.round(r.right - m.right) + "px"; oben.style.bottom = Math.round(r.bottom - m.top + 7) + "px";
  };

  const stimme = document.createElement("button"); stimme.type = "button"; stimme.id = "b-stimme"; stimme.className = "weg";
  stimme.innerHTML = MIKRO; stimme.setAttribute("aria-label", "Stimme: Normal – antippen für Tarnstimme");
  eingabe.insertBefore(stimme, eingabe.firstChild);
  stimme.addEventListener("pointerdown", (ev) => ev.preventDefault());
  stimme.onclick = () => {
    if (typeof aufnahme === "undefined" || !aufnahme) return;
    if (!aufnahme.recFx) { try { melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); } catch (x) {   } return; }
    aufnahme.ink = !aufnahme.ink;
    try { eingabeKnoepfe(); } catch (x) {   }
    zeigen();
  };

  let analyser = null, fuer = null, daten = null;
  const verlauf = new Array(N).fill(0);
  function pegel() {
    const a = typeof aufnahme !== "undefined" ? aufnahme : null;
    if (!a) { analyser = null; fuer = null; return 0; }
    if (a.pausiert) return 0;
    if (fuer !== a) {
      fuer = a; analyser = null;
      try {
        if (a.fx && a.fx.quelle && typeof fxKtx !== "undefined" && fxKtx) {
          analyser = fxKtx.createAnalyser(); analyser.fftSize = 256; daten = new Uint8Array(analyser.fftSize);
          a.fx.quelle.connect(analyser);
        }
      } catch (x) { analyser = null; }
    }
    if (!analyser) return .15 + Math.random() * .25;
    analyser.getByteTimeDomainData(daten);
    let s = 0; for (let i = 0; i < daten.length; i++) { const v = (daten[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / daten.length) * 4);
  }
  window.aufnahmePegel = pegel;
  if (window.funkenGewebe) funkenGewebe.anbringen(welle, { pegel, still: () => typeof aufnahme !== "undefined" && !!aufnahme && !!aufnahme.pausiert,
    rot: () => feld.classList.contains("az-pause") || feld.classList.contains("az-voll"), verzerrt: () => typeof aufnahme !== "undefined" && !!aufnahme && !!aufnahme.ink, farbe: ["120,210,255", "205,244,255"] });
  function zeigen() {
    const a = typeof aufnahme !== "undefined" ? aufnahme : null;
    stimme.classList.toggle("weg", !a);
    oben.classList.toggle("weg", !a); if (a) obenStelle();
    if (!a) { feld.classList.remove("az-pause", "az-voll"); oben.classList.remove("pausiert"); return; }
    const ink = !!a.ink;
    if (stimme.dataset.ink !== String(ink)) {
      stimme.dataset.ink = String(ink); stimme.innerHTML = ink ? ZICKZACK : MIKRO;
      stimme.setAttribute("aria-label", ink ? "Stimme: Tarnstimme – antippen für Normal" : "Stimme: Normal – antippen für Tarnstimme");
    }
    feld.classList.toggle("az-ink", ink);
    const p = !!a.pausiert;
    pause.classList.toggle("weg", !!a.voll);
    if (pause.dataset.p !== String(p)) {
      pause.dataset.p = String(p); pause.innerHTML = PAUSE;
      pause.setAttribute("aria-label", p ? "Aufnahme fortsetzen" : "Aufnahme pausieren");
    }
    feld.classList.toggle("az-pause", p && !a.voll); oben.classList.toggle("pausiert", p && !a.voll);
    feld.classList.toggle("az-voll", !!a.voll);
  }
  setInterval(() => {
    zeigen();
    if (feld.classList.contains("weg")) return;
    if (typeof aufnahme !== "undefined" && aufnahme && aufnahme.pausiert) return;
    verlauf.shift(); verlauf.push(pegel());
    for (let i = 0; i < N; i++) balken[i].style.height = Math.max(2, Math.round(2 + verlauf[i] * 18)) + "px";
  }, 80);
})();
