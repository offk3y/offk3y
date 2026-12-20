(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const box = $("#oeffr-box"), feld = $("#oeffr-text"), senden = $("#b-oeffr-qr"), tOeff = $("#t-oeff");
  if (!box || !feld || !senden || !tOeff) return;
  const blatt = document.createElement("div");
  blatt.id = "oeff-blatt"; blatt.className = "weg ok-blatt"; blatt.setAttribute("role", "dialog"); blatt.setAttribute("aria-modal", "true");
  blatt.innerHTML =
    '<div class="blatt-schleier" id="oeff-blatt-schleier"></div>' +
    '<div class="blatt"><div class="blatt-griff" aria-hidden="true"></div>' +
    '<div class="blatt-kopf"><h2 id="oeff-blatt-titel">Neuer Beitrag</h2>' +
    '<button id="b-oeff-blatt-zu" type="button" aria-label="Schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div id="oeff-blatt-feld"></div>' +
    '<p class="blatt-hinweis-24">Lesbar für deine Kontakte – 24 Stunden lang. Der OFFK3Y-Kurier verteilt ihn an sie.</p>' +
    '<div class="blatt-fuss"><span id="oeff-blatt-senden-platz"></span></div></div>';
  document.body.appendChild(blatt);
  $("#oeff-blatt-feld").appendChild(box);
  $("#oeff-blatt-senden-platz").appendChild(senden);
  const altZeile = box.querySelector(".oeffr-zeile"); if (altZeile) altZeile.classList.add("weg");
  const fehler = $("#f-oeffr"); if (fehler) box.appendChild(fehler);
  feld.setAttribute("placeholder", "Öffentlich schreiben …");

  const plus = document.createElement("button"); plus.type = "button"; plus.id = "b-oeff-plus"; plus.className = "neu-knopf";
  plus.setAttribute("aria-label", "Neuer Beitrag");
  plus.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const scanVorbild = $("#b-verl-scan");
  const scan = document.createElement("button"); scan.type = "button"; scan.id = "b-oeff-scan"; scan.className = "neu-knopf";
  scan.setAttribute("aria-label", "Beitrag oder Nachricht scannen");
  scan.innerHTML = scanVorbild ? scanVorbild.innerHTML : "";
  plus.classList.add("plus-klein");
  tOeff.after(scan, plus);
  scan.onclick = () => { if (kameraStartet || scanAktiv) return; kameraVorher(); dockMarkieren("oeff"); kameraStart("alles"); };
  const knoepfeZeigen = () => { const weg = tOeff.classList.contains("weg"); scan.classList.toggle("weg", weg); plus.classList.toggle("weg", weg); };
  knoepfeZeigen();
  if (window.MutationObserver) new MutationObserver(knoepfeZeigen).observe(tOeff, { attributes: true, attributeFilter: ["class"] });

  let nurAn = null;
  const moegliche = () => { try { return kontakte.filter((k) => !(typeof sperrGrund === "function" && sperrGrund(k))).sort((a, b) => a.name.localeCompare(b.name, "de")); } catch (x) { return []; } };
  const gewaehlte = () => { const m = moegliche(); return nurAn ? m.filter((k) => nurAn.has(k.enc)) : m; };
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
    if (hinweis24) hinweis24.textContent = g.length === m.length ? hinweisText : hinweisText.replace("für deine Kontakte", "für die gewählten Kontakte");
  }
  function listeMalen() {
    const m = moegliche(), g = new Set(gewaehlte().map((k) => k.enc)), q = seite.querySelector(".empf-suche").value.trim().toLowerCase();
    seite.querySelector(".blatt-alle span").textContent = g.size + " von " + m.length;
    seite.querySelector(".blatt-alle button").textContent = g.size === m.length ? "Alle abwählen" : "Alle auswählen";
    const l = seite.querySelector(".empf-liste"); l.textContent = "";
    for (const k of m.filter((x) => !q || x.name.toLowerCase().includes(q))) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (g.has(k.enc) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", String(g.has(k.enc)));
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = k.name; z.appendChild(n);
      z.onclick = () => {
        if (!nurAn) nurAn = new Set(m.map((x) => x.enc));
        if (nurAn.has(k.enc)) nurAn.delete(k.enc); else nurAn.add(k.enc);
        if (nurAn.size === m.length) nurAn = null;
        listeMalen(); anMalen();
      };
      l.appendChild(z);
    }
  }
  seite.querySelector(".blatt-alle button").onclick = () => { nurAn = gewaehlte().length === moegliche().length ? new Set() : null; listeMalen(); anMalen(); };
  seite.querySelector(".empf-suche").addEventListener("input", listeMalen);
  const seiteZu = () => { seite.classList.remove("offen"); blatt.querySelector(".blatt").classList.remove("empf-an"); anMalen(); };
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
  plus.onclick = auf;
  $("#b-oeff-blatt-zu").onclick = zu;
  $("#oeff-blatt-schleier").onclick = zu;
  senden.addEventListener("pointerdown", (e) => e.preventDefault());
  senden.addEventListener("click", () => {
    if (!feld.value.trim()) return;
    const t0 = Date.now();
    const pruefen = () => { if (!offen) return; if (!feld.value) { zu(); return; } if (Date.now() - t0 < 20000) setTimeout(pruefen, 200); };
    setTimeout(pruefen, 200);
  });
  if (window.MutationObserver) new MutationObserver(() => { if (offen && tOeff.classList.contains("weg")) zu(); }).observe(tOeff, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("keydown", (e) => { if (offen && e.key === "Escape") zu(); });
  window.oeffBlatt = { auf, zu, nurAn: () => (offen && nurAn ? new Set(nurAn) : null) };
  einenSchrittZurueck = ((alt) => function () {
    if (offen && seite.classList.contains("offen")) { seiteZu(); return true; }
    if (offen && !rueckfrageOffen()) { zu(); return true; } return alt.apply(this, arguments);
  })(einenSchrittZurueck);
})();
