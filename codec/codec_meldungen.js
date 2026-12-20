(function () {
  "use strict";
  const FELDER = ["f-chat", "f-ent", "f-oeffr", "f-kon", "o-kon", "o-kurier", "f-kurier", "f-name", "o-name", "o-verl"];
  const leiste = document.createElement("div"); leiste.id = "ml-leiste"; leiste.className = "weg";
  leiste.setAttribute("role", "status"); leiste.setAttribute("aria-live", "polite");
  const sym = document.createElement("span"); sym.className = "ml-sym"; sym.setAttribute("aria-hidden", "true");
  const txt = document.createElement("span"); txt.className = "ml-text";
  leiste.appendChild(sym); leiste.appendChild(txt);
  document.body.appendChild(leiste);
  const HAKEN = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const DREIECK = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><path d="M12 17.4v.1"/></svg>';
  const UNTEN = "#dock, .neu-knopf, .gruppe-knopf, .eingabe, .chat-eingabe, #kon-auswahl-leiste, #verl-auswahl-leiste";
  function platz() {
    let oben = window.innerHeight;
    for (const el of document.querySelectorAll(UNTEN)) {
      const r = el.getBoundingClientRect();
      if (!r.height || !r.width || r.top < window.innerHeight * 0.45 || getComputedStyle(el).visibility === "hidden") continue;
      oben = Math.min(oben, r.top);
    }
    leiste.style.bottom = Math.round(window.innerHeight - oben + 14) + "px";
  }
  let zeit = 0;
  const letzte = { s: "", t: 0 };
  function zeigen(text, art) {
    text = String(text || "").trim();
    if (!text) return;
    const fehler = art === "fehler";
    if (typeof scanAktiv !== "undefined" && scanAktiv && typeof kameraWarnung === "function" && fehler) { kameraWarnung(text); return; }
    clearTimeout(zeit);
    if (fehler && typeof hinweisFenster === "function") {
      const jetzt = Date.now();
      if (text === letzte.s && jetzt - letzte.t < 4000) return;
      letzte.s = text; letzte.t = jetzt;
      leiste.classList.add("weg");
      hinweisFenster("Hinweis", text);
      return;
    }
    leiste.classList.toggle("fehler", fehler);
    sym.innerHTML = fehler ? DREIECK : HAKEN;
    txt.textContent = fehler ? text : text.replace(/\s*✓\s*$/, "");
    leiste.classList.remove("weg", "an"); platz(); void leiste.offsetWidth; leiste.classList.add("an");
    zeit = setTimeout(() => leiste.classList.add("weg"), fehler ? 5000 : 3000);
  }
  leiste.onclick = () => { clearTimeout(zeit); leiste.classList.add("weg"); };
  window.erledigtZeigen = (t) => zeigen(t, "ok");
  window.fehlerZeigen = (t) => zeigen(t, "fehler");

  if (window.MutationObserver) {
    for (const id of FELDER) {
      const f = document.getElementById(id); if (!f) continue;
      f.classList.add("ml-quelle");
      let letzt = "";
      new MutationObserver(() => {
        const t = f.textContent.trim();
        if (t && t !== letzt) zeigen(t, f.classList.contains("fehler") || id.startsWith("f-") ? "fehler" : "ok");
        letzt = t;
      }).observe(f, { childList: true, characterData: true, subtree: true });
    }
    const warte = setInterval(() => {
      const t = document.getElementById("tag-toast"); if (!t) return;
      clearInterval(warte);
      new MutationObserver(() => {
        if (t.style.display !== "none" && t.textContent.trim()) { zeigen(t.textContent, "ok"); t.style.display = "none"; }
      }).observe(t, { attributes: true, attributeFilter: ["style"], childList: true });
    }, 300);
  }
})();
