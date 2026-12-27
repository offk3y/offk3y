(function () {
  "use strict";
  const leiste = document.createElement("div"); leiste.id = "ml-leiste"; leiste.className = "weg";
  leiste.setAttribute("role", "status"); leiste.setAttribute("aria-live", "polite");
  const sym = document.createElement("span"); sym.className = "ml-sym"; sym.setAttribute("aria-hidden", "true");
  const txt = document.createElement("span"); txt.className = "ml-text";
  leiste.appendChild(sym); leiste.appendChild(txt);
  document.body.appendChild(leiste);
  const HAKEN = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const DREIECK = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><path d="M12 17.4v.1"/></svg>';
  const UHR = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path class="ml-zeiger" d="M12 12V6.8"/></svg>';
  let zeit = 0;
  const uhrSetzen = (an) => { leiste.classList.toggle("uhr", an); document.documentElement.classList.toggle("uhr-an", an); };
  const UNTEN = "#dock, .neu-knopf, .alle-weg-knopf, .eingabe, #kon-auswahl-leiste, #chat-auswahl-leiste";
  function platz() {
    let oben = window.innerHeight;
    for (const el of document.querySelectorAll(UNTEN)) {
      const r = el.getBoundingClientRect();
      if (!r.height || !r.width || r.top < window.innerHeight * 0.45 || getComputedStyle(el).visibility === "hidden") continue;
      oben = Math.min(oben, r.top);
    }
    leiste.style.bottom = Math.round(window.innerHeight - oben + 14) + "px";
  }
  const letzteMeldung = { s: "", t: 0 };
  function zeigen(text, art, zusatz) {
    if (text && typeof scanAktiv !== "undefined" && scanAktiv && typeof scanText === "function") {
      scanText(String(text).replace(/\s*✓\s*$/, ""), art === "fehler" ? "fehler" : "ok"); return;
    }
    clearTimeout(zeit); uhrSetzen(false);
    if (!text) { leiste.classList.add("weg"); return; }
    const fehler = art === "fehler";
    if ((fehler || zusatz) && typeof hinweisFenster === "function") {
      const schl = text + "|" + (zusatz || ""), jetzt = Date.now();
      if (schl === letzteMeldung.s && jetzt - letzteMeldung.t < 4000) return;
      letzteMeldung.s = schl; letzteMeldung.t = jetzt;
      leiste.classList.add("weg");
      if (fehler) hinweisFenster("Hinweis", String(text) + (zusatz ? "\n\n" + zusatz : ""));
      else hinweisFenster(String(text).replace(/\s*✓\s*$/, ""), zusatz, "info");
      return;
    }
    leiste.classList.toggle("fehler", fehler);
    sym.innerHTML = fehler ? DREIECK : HAKEN;
    txt.textContent = fehler ? text : String(text).replace(/\s*✓\s*$/, "");
    if (zusatz) { const z = document.createElement("span"); z.className = "ml-zusatz"; z.textContent = zusatz; txt.appendChild(z); }
    leiste.classList.remove("weg", "an"); platz(); void leiste.offsetWidth; leiste.classList.add("an");
    zeit = setTimeout(() => leiste.classList.add("weg"), fehler || zusatz ? 5000 : 3000);
  }
  window.mlUhr = function (text) {
    const an = leiste.classList.contains("uhr");
    if (!text) { if (an) leiste.classList.add("weg"); uhrSetzen(false); return; }
    if (typeof scanAktiv !== "undefined" && scanAktiv) return;
    if (!an) {
      if (!leiste.classList.contains("weg")) return;
      leiste.classList.remove("fehler", "weg", "an"); uhrSetzen(true); sym.innerHTML = UHR; txt.textContent = text;
      void leiste.offsetWidth; leiste.classList.add("an");
    }
    platz();
  };
  leiste.onclick = () => { clearTimeout(zeit); if (leiste.classList.contains("uhr")) return; leiste.classList.add("weg"); };

  melde = function (text, art) { zeigen(text, art === "fehler" ? "fehler" : "ok"); };
  const infoFenster = infoZeigen;
  infoZeigen = function (text, zusatz) { zeigen(text, "ok", zusatz); };
  wichtigeInfo = function (text) { if (text && typeof hinweisFenster === "function") hinweisFenster("Info", String(text), "info"); else if (text) infoFenster(text); };
})();
