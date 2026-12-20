(function () {
  "use strict";
  const box = document.getElementById("kamera-box"), unten = document.getElementById("scan-unten");
  const stop = document.getElementById("b-kamera-stop");
  if (!box || !unten || !stop) return;
  box.classList.add("ka");
  if (!stop.querySelector("svg")) {
    stop.setAttribute("aria-label", "Scanner schließen");
    stop.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>');
  }
  const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  const FOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg>';
  const logo = document.getElementById("b-kamera-logo"), extra = document.getElementById("scan-extra"), foto = document.getElementById("b-scan-foto");
  const reihe = document.createElement("div"); reihe.id = "ka-reihe"; unten.appendChild(reihe);
  if (extra) reihe.appendChild(extra);
  if (logo) { logo.innerHTML = KREUZ; logo.setAttribute("aria-label", "Scanner schließen"); reihe.appendChild(logo); }
  if (foto && !foto.querySelector("svg")) { foto.setAttribute("aria-label", "Aus Fotos"); foto.insertAdjacentHTML("afterbegin", FOTO); }
  const zweck = document.getElementById("kamera-zweck");
  if (zweck && window.MutationObserver) {
    const farbe = () => {
      box.classList.toggle("ka-ok", zweck.classList.contains("ok"));
      box.classList.toggle("ka-fehler", zweck.classList.contains("fehler") || zweck.classList.contains("warnung"));
    };
    new MutationObserver(farbe).observe(zweck, { attributes: true, attributeFilter: ["class"] }); farbe();
  }
})();
