(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  let notizen = [], offen = null, speicherUhr = 0;

  async function laden() { notizen = await OK.geheimLesen("notizen", []); }
  async function speichern() { await OK.geheimSchreiben("notizen", notizen); }
  const vorschau = (n) => (n.text || "").replace(/\s+/g, " ").trim().slice(0, 90);

  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = notizen.filter((n) => !q || (n.titel + " " + n.text).toLowerCase().indexOf(q) >= 0)
      .sort((a, b) => (b.oben ? 1 : 0) - (a.oben ? 1 : 0) || b.geaendert - a.geaendert);
    $("#anzahl").textContent = notizen.length === 1 ? "1 Notiz" : notizen.length + " Notizen";
    $("#liste").innerHTML = treffer.length ? treffer.map((n) => '<button class="zeile" data-id="' + n.id + '"><span class="z-links"><span class="z-name sx-name">' +
      esc(n.titel || window.spT("Ohne Titel")) + '</span><span class="z-unter">' + esc(vorschau(n) || window.spT("Leer")) + '</span></span><span class="z-datum">' +
      (n.oben ? '<span class="angeheftet">◆ </span>' : "") + OK.datum(n.geaendert) + '</span></button>').join("")
      : '<p class="leer">' + (q ? "Nichts gefunden." : "Noch keine Notiz. Tippe unten rechts auf + .<br><br>Alles bleibt auf diesem Gerät – verschlüsselt, nie online.") + "</p>";
    OK.sx();
  }
  function oeffnen(id) {
    offen = notizen.find((n) => n.id === id); if (!offen) return;
    $("#n-titel").value = offen.titel || ""; $("#n-text").value = offen.text || "";
    $("#n-stand").textContent = "Geändert " + OK.datum(offen.geaendert, true);
    OK.zeige("s-notiz");
  }
  async function neu() {
    const n = { id: OK.id(), titel: "", text: "", neu: Date.now(), geaendert: Date.now(), oben: false };
    notizen.push(n); await speichern();
    oeffnen(n.id); setTimeout(() => $("#n-titel").focus(), 60);
  }
  function geaendert() {
    if (!offen) return;
    offen.titel = $("#n-titel").value; offen.text = $("#n-text").value; offen.geaendert = Date.now();
    $("#n-stand").textContent = "Wird gespeichert …";
    clearTimeout(speicherUhr);
    speicherUhr = setTimeout(async () => { await speichern(); if (offen) $("#n-stand").textContent = "Gespeichert " + OK.datum(offen.geaendert, true); }, 500);
  }
  async function schliessen() {
    clearTimeout(speicherUhr);
    if (offen) {
      if (!offen.titel.trim() && !offen.text.trim()) notizen = notizen.filter((n) => n !== offen);
      await speichern();
    }
    offen = null; $("#n-text").blur(); OK.zeige("s-haupt"); listeBauen();
  }
  function mehr() {
    if (!offen) return;
    OK.blatt('<h2 class="sx-name">Notiz</h2>' +
      '<button class="m-zeile" id="m-oben"><span>' + (offen.oben ? "Nicht mehr oben anheften" : "Oben anheften") + '</span><span class="leise">◆</span></button>' +
      '<button class="m-zeile" id="m-senden"><span>Für OFFK3Y kopieren</span><span class="leise">›</span></button>' +
      '<p class="leise klein" style="margin:14px 0 0">Angelegt ' + OK.datum(offen.neu, true) + " · " + (offen.text || "").length + ' Zeichen</p>' +
      '<button class="knopf rot" id="m-weg">Notiz löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-oben").addEventListener("click", async () => { offen.oben = !offen.oben; await speichern(); OK.blattZu(); });
    $("#m-senden").addEventListener("click", () => {
      const n = offen, text = String(n.text || ""), MAX = 4000;
      OK.perOffkeySenden({ art: "notiz", titel: n.titel || "", daten: { text: text.length > MAX ? text.slice(0, MAX) : text, gekuerzt: text.length > MAX ? 1 : 0 } }).then((ok) => { if (ok) OK.blattZu(); });
    });
    $("#m-weg").addEventListener("click", async () => {
      const n = offen;
      if (!(await OK.frage("Notiz löschen?", "„" + esc(n.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
      notizen = notizen.filter((x) => x !== n); offen = null; await speichern(); OK.zeige("s-haupt"); listeBauen();
    });
  }

  function druckMenue(z) {
    const n = notizen.find((x) => x.id === z.getAttribute("data-id")); if (!n) return;
    OK.druckMenue(n.titel || "Ohne Titel", [
      ["Öffnen", () => oeffnen(n.id)],
      [n.oben ? "Nicht mehr oben anheften" : "Oben anheften", async () => { n.oben = !n.oben; await speichern(); listeBauen(); }],
      ["Für OFFK3Y kopieren", () => {
        const text = String(n.text || ""), MAX = 4000;
        OK.perOffkeySenden({ art: "notiz", titel: n.titel || "", daten: { text: text.length > MAX ? text.slice(0, MAX) : text, gekuerzt: text.length > MAX ? 1 : 0 } });
      }],
      ["Notiz löschen", async () => {
        if (!(await OK.frage("Notiz löschen?", "„" + esc(n.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
        notizen = notizen.filter((x) => x !== n); await speichern(); listeBauen();
      }, "rot"],
    ]);
  }

  OK.ausOffkey({
    arten: ["notiz"],
    vorschau: (o) => '<p class="text"><b class="i18n-nein">' + esc(OK.importText(o.titel, 120) || window.spT("Ohne Titel")) + '</b></p><p class="text leise" style="white-space:pre-wrap">' +
      esc(OK.importText(o.text, 600)) + (String(o.text || "").length > 600 ? " …" : "") + "</p>" + (o.gekuerzt ? '<p class="leise klein">(beim Senden gekürzt)</p>' : ""),
    uebernehmen: async (o) => {
      const jetzt = Date.now();
      const n = { id: OK.id(), titel: OK.importText(o.titel, 120), text: OK.importText(o.text, 20000), neu: jetzt, geaendert: jetzt, oben: false };
      notizen.push(n); await speichern(); listeBauen(); oeffnen(n.id);
    },
  });

  OK.start(async () => {
    await laden(); listeBauen();
    OK.ausOffkeySymbol($("#neu"));
    $("#suche").addEventListener("input", listeBauen);
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) oeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
    $("#neu").addEventListener("click", neu);
    $("#zurueck").addEventListener("click", schliessen);
    $("#n-mehr").addEventListener("click", mehr);
    $("#n-titel").addEventListener("input", geaendert);
    $("#n-text").addEventListener("input", geaendert);
    document.addEventListener("visibilitychange", () => { if (document.hidden && offen) speichern(); });
  });
})();
