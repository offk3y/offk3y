(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const blatt = $("#oeff-blatt"), box = $("#oeff-neu-box"), feld = $("#oeff-feld"), senden = $("#b-oeff-senden");
  if (!blatt || !box || !feld || !senden) return;
  $("#oeff-blatt-feld").appendChild(box);
  $("#oeff-blatt-senden-platz").appendChild(senden);


  let nurAn = null;
  const moegliche = () => {
    try {
      return kontakte.filter((k) => k.pub && !k.einseitig && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse)) && !(typeof kontaktZu === "function" && kontaktZu(k.adresse)))
        .sort((a, b) => a.name.localeCompare(b.name, "de"));
    } catch (x) { return []; }
  };
  const gewaehlte = () => { const m = moegliche(); return nurAn ? m.filter((k) => nurAn.has(k.adresse)) : m; };
  const anZeile = document.createElement("button"); anZeile.type = "button"; anZeile.className = "blatt-an-zeile";
  anZeile.innerHTML = '<span class="blatt-an-label">An</span><span class="baz-text"></span><i aria-hidden="true">›</i>';
  $("#oeff-blatt-feld").parentNode.insertBefore(anZeile, $("#oeff-blatt-feld"));
  const seite = document.createElement("div"); seite.className = "empf-seite";
  seite.innerHTML = '<div class="empf-kopf"><button type="button" class="empf-zurueck">‹ Zurück</button><b>Empfänger</b><button type="button" class="empf-fertig">Fertig</button></div>' +
    '<div class="blatt-alle"><span></span><button type="button"></button></div>' +
    '<input type="search" class="empf-suche" placeholder="Kontakt suchen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<div class="empf-liste" role="listbox" aria-multiselectable="true"></div>';
  blatt.querySelector(".blatt").appendChild(seite);
  const hinweis24 = blatt.querySelector(".blatt-hinweis-24"), hinweisText = hinweis24 ? hinweis24.textContent : "";
  function anMalen() {
    const m = moegliche(), g = gewaehlte(), t = anZeile.querySelector(".baz-text");
    t.textContent = g.length === m.length ? "Alle Kontakte (" + m.length + ")" : !g.length ? "Niemand – antippen zum Auswählen"
      : g.length <= 2 ? g.map((k) => k.name).join(", ") : g.slice(0, 2).map((k) => k.name).join(", ") + " + " + (g.length - 2) + " weitere";
    anZeile.classList.toggle("leer", !g.length);
    if (hinweis24) hinweis24.textContent = g.length === m.length ? hinweisText : hinweisText.replace("für alle deine Kontakte", "für die gewählten Kontakte");
  }
  function listeMalen() {
    const m = moegliche(), g = new Set(gewaehlte().map((k) => k.adresse)), q = seite.querySelector(".empf-suche").value.trim().toLowerCase();
    seite.querySelector(".blatt-alle span").textContent = g.size + " von " + m.length;
    seite.querySelector(".blatt-alle button").textContent = g.size === m.length ? "Alle abwählen" : "Alle auswählen";
    const l = seite.querySelector(".empf-liste"); l.textContent = "";
    for (const k of m.filter((x) => !q || x.name.toLowerCase().includes(q))) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (g.has(k.adresse) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", String(g.has(k.adresse)));
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = k.name; z.appendChild(n);
      z.onclick = () => {
        if (!nurAn) nurAn = new Set(m.map((x) => x.adresse));
        if (nurAn.has(k.adresse)) nurAn.delete(k.adresse); else nurAn.add(k.adresse);
        if (nurAn.size === m.length) nurAn = null;
        listeMalen(); anMalen();
      };
      l.appendChild(z);
    }
  }
  seite.querySelector(".blatt-alle button").onclick = () => { nurAn = gewaehlte().length === moegliche().length ? new Set() : null; listeMalen(); anMalen(); };
  seite.querySelector(".empf-suche").addEventListener("input", listeMalen);
  let vollFertig = null;
  const seiteZu = () => {
    seite.classList.remove("offen"); blatt.querySelector(".blatt").classList.remove("empf-an"); anMalen();
    if (vollFertig) { seite.classList.remove("empf-vollbild"); blatt.querySelector(".blatt").appendChild(seite); const f = vollFertig; vollFertig = null; f(); }
  };
  seite.querySelector(".empf-zurueck").onclick = seiteZu; seite.querySelector(".empf-fertig").onclick = seiteZu;
  anZeile.onclick = () => { feld.blur(); seite.querySelector(".empf-suche").value = ""; listeMalen(); blatt.querySelector(".blatt").classList.add("empf-an"); seite.classList.add("offen"); };

  let offen = false;
  function auf() {
    if (offen) return;
    nurAn = null; seite.classList.remove("offen"); blatt.querySelector(".blatt").classList.remove("empf-an"); anMalen();
    offen = true;
    blatt.classList.remove("weg");
    document.body.classList.add("blatt-offen");
    setTimeout(() => blatt.classList.add("an"), 20);
  }
  function zu() {
    if (!offen) return;
    offen = false;
    feld.blur();
    blatt.classList.remove("an");
    document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!offen) blatt.classList.add("weg"); }, 300);
  }
  $("#b-oeff-plus").onclick = auf;
  $("#b-oeff-blatt-zu").onclick = zu;
  senden.addEventListener("pointerdown", (e) => e.preventDefault());
  $("#oeff-blatt-schleier").onclick = zu;
  document.addEventListener("keydown", (e) => { if (offen && e.key === "Escape") zu(); });
  senden.addEventListener("click", () => {
    if (!feld.value.trim()) return;
    const t0 = Date.now();
    const pruefen = () => {
      if (!offen) return;
      if (!feld.value) { zu(); return; }
      if (Date.now() - t0 < 20000) setTimeout(pruefen, 200);
    };
    setTimeout(pruefen, 200);
  });
  const oeff = $("#t-oeff");
  if (oeff && window.MutationObserver) new MutationObserver(() => { if (offen && oeff.classList.contains("weg")) zu(); }).observe(oeff, { attributes: true, attributeFilter: ["class"] });
  einenSchrittZurueck = ((alt) => function () {
    if (seite.classList.contains("offen") && (offen || vollFertig)) { seiteZu(); return true; }
    if (offen && !ebeneDarueber()) { zu(); return true; } return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  const kurzText = () => { const m = moegliche(), g = gewaehlte(); return g.length === m.length ? "Alle (" + m.length + ")" : g.length + " von " + m.length; };
  function vollbild(fertig) {
    vollFertig = fertig || (() => {});
    seite.querySelector(".empf-suche").value = ""; listeMalen();
    document.body.appendChild(seite); seite.classList.add("empf-vollbild", "offen");
  }
  window.oeffBlatt = { auf, zu, nurAn: () => (offen && nurAn ? new Set(nurAn) : null), auswahl: () => (nurAn ? new Set(nurAn) : null), kurzText, vollbild };
})();
