(function () {
  "use strict";
  const SONNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>';
  const MOND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  function ruhig(id, zuId, rund) {
    const voll = document.getElementById(id); if (!voll || voll.classList.contains("mc-ruhig2")) return;
    voll.classList.add("mc-ruhig2");
    const kopf = voll.querySelector(".mein-kopf"), tn = voll.querySelector(".tag-nacht");
    if (kopf && tn) {
      const k = document.createElement("button"); k.type = "button"; k.className = "mc-tn"; kopf.appendChild(k);
      const zeigen = () => { const tag = document.body.classList.contains("qr-tag"); k.innerHTML = tag ? SONNE : MOND; k.setAttribute("aria-label", tag ? "Tag – antippen für Nacht" : "Nacht – antippen für Tag"); };
      k.onclick = () => { const tag = document.body.classList.contains("qr-tag"); const z = tn.querySelector('button[data-tag="' + (tag ? "0" : "1") + '"]'); if (z) z.click(); setTimeout(zeigen, 30); };
      zeigen(); setInterval(zeigen, 800);
    }
    const zu = document.getElementById(zuId);
    if (rund && zu && !zu.closest(".mein-knoepfe")) {
      const reihe = document.createElement("div"); reihe.className = "mein-knoepfe";
      zu.parentNode.insertBefore(reihe, zu); reihe.appendChild(zu);
      zu.setAttribute("aria-label", "Schließen"); zu.innerHTML = KREUZ;
    }
  }
  ruhig("qr-voll", "b-qr-voll-zu", true);
  ruhig("verl-gross", "b-verl-zu", false);
  const MUELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l1 12.2h9L17.5 7M10.3 10.5v5.6M13.7 10.5v5.6"/></svg>';
  const AUGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  for (const [id, sym, name] of [["b-verl-weg", MUELL, "Löschen"], ["b-verl-zu", KREUZ, "Schließen"], ["b-verl-lesen", AUGE, "Nachricht lesen"]]) {
    const b = document.getElementById(id);
    if (b && !b.querySelector("svg")) { b.setAttribute("aria-label", name); b.insertAdjacentHTML("afterbegin", sym); }
  }
})();
(function () {
  "use strict";
  function leisteNeu() {
    try {
      const m = document.querySelector('meta[name="theme-color"]'), h = document.documentElement, y = window.pageYOffset;
      if (m) m.setAttribute("content", "#010101");
      h.style.backgroundColor = "#010101";
      window.scrollTo(0, y + 1);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (m) m.setAttribute("content", "#000000");
        h.style.backgroundColor = "";
        window.scrollTo(0, y);
      }));
    } catch (x) {   }
  }
  window.leisteNeu = leisteNeu;
  for (const id of ["qr-voll", "verl-gross", "mein-voll"]) {
    const el = document.getElementById(id); if (!el || !window.MutationObserver) continue;
    let war = el.classList.contains("weg");
    new MutationObserver(() => { const jetzt = el.classList.contains("weg"); if (jetzt && !war) { leisteNeu(); setTimeout(leisteNeu, 350); } war = jetzt; })
      .observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(leisteNeu, 120); });
  window.addEventListener("pageshow", () => setTimeout(leisteNeu, 120));
})();
