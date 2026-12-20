(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const WDH = { keine: "Keine", woche: "Wöchentlich", monat: "Monatlich", jahr: "Jährlich" };
  const FARBEN = { gold: "Gold", weiss: "Weiß", rot: "Rot" };
  let termine = [], ansicht = "monat", jahr = 0, monat = 0, gewaehlt = "";

  async function laden() { termine = await OK.geheimLesen("termine", []); }
  async function speichern() { await OK.geheimSchreiben("termine", termine); }

  const z2 = (n) => ("0" + n).slice(-2);
  const schl = (y, m, d) => y + "-" + z2(m + 1) + "-" + z2(d);
  const teile = (s) => { const p = String(s).split("-"); return { y: +p[0], m: +p[1] - 1, d: +p[2] }; };
  const tagNr = (y, m, d) => Math.round(Date.UTC(y, m, d) / 864e5);
  const ausNr = (n) => { const x = new Date(n * 864e5); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate() }; };
  const monatsLaenge = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const wochentag = (y, m, d) => new Date(Date.UTC(y, m, d)).getUTCDay();
  function heute() { const j = new Date(); return { y: j.getFullYear(), m: j.getMonth(), d: j.getDate() }; }
  const heuteSchl = () => { const h = heute(); return schl(h.y, h.m, h.d); };
  const gueltig = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && teile(s).m >= 0 && teile(s).m < 12 && teile(s).d >= 1 && teile(s).d <= monatsLaenge(teile(s).y, teile(s).m);
  const tagText = (y, m, d) => TAGE[wochentag(y, m, d)] + ", " + d + ". " + MONATE[m];
  const kurzDatum = (s) => { const t = teile(s); return z2(t.d) + "." + z2(t.m + 1) + "." + t.y; };

  const dauer = (t) => { if (!t.bis || !gueltig(t.bis)) return 0; const a = teile(t.datum), b = teile(t.bis); return Math.max(0, Math.min(366, tagNr(b.y, b.m, b.d) - tagNr(a.y, a.m, a.d))); };
  function beginntAm(t, s, n0, y, m, d, n) {
    if (n < n0) return false;
    if (t.wdh === "woche") return (n - n0) % 7 === 0;
    if (t.wdh === "monat") return d === Math.min(s.d, monatsLaenge(y, m));
    if (t.wdh === "jahr") return m === s.m && d === Math.min(s.d, monatsLaenge(y, m));
    return n === n0;
  }
  function findetStatt(t, y, m, d) {
    const s = teile(t.datum), n = tagNr(y, m, d), n0 = tagNr(s.y, s.m, s.d);
    if (n < n0) return false;
    if (t.aus && t.aus.indexOf(schl(y, m, d)) >= 0) return false;
    const L = dauer(t);
    for (let k = 0; k <= L; k++) { const a = ausNr(n - k); if (beginntAm(t, s, n0, a.y, a.m, a.d, n - k)) return true; }
    return false;
  }
  const amTag = (y, m, d) => termine.filter((t) => findetStatt(t, y, m, d))
    .sort((a, b) => (b.ganz ? 1 : 0) - (a.ganz ? 1 : 0) || String(a.beginn || "").localeCompare(String(b.beginn || "")) || String(a.titel).localeCompare(String(b.titel)));

  function zeileBauen(t, s) {
    const unter = [];
    if (t.ort) unter.push(esc(t.ort));
    if (t.bis && dauer(t)) { const a = teile(t.datum), b = teile(t.bis); unter.push(z2(a.d) + "." + z2(a.m + 1) + ". – " + z2(b.d) + "." + z2(b.m + 1) + "."); }
    if (t.wdh && t.wdh !== "keine") unter.push(WDH[t.wdh]);
    if (t.notiz && !t.ort) unter.push(esc(t.notiz.replace(/\s+/g, " ").slice(0, 60)));
    const zeit = t.ganz ? '<span class="k-z-ganz">Ganztägig</span>' : esc(t.beginn || "") + (t.ende ? '<span class="k-z-ende">' + esc(t.ende) + "</span>" : "");
    return '<button class="zeile k-termin" data-id="' + t.id + '" data-d="' + s + '"><span class="k-farbe f-' + (FARBEN[t.farbe] ? t.farbe : "gold") + '"></span>' +
      '<span class="z-links"><span class="z-name sx-name">' + esc(t.titel || window.spT("Ohne Titel")) + "</span>" +
      (unter.length ? '<span class="z-unter">' + unter.join(" · ") + "</span>" : "") + '</span><span class="z-rechts k-zeit">' + zeit + "</span></button>";
  }
  function titel(text) { const h = $("#k-titel"); if (h.textContent !== text) h.textContent = text; }
  function monatBauen() {
    titel(MONATE[monat] + " " + jahr);
    const hs = heuteSchl(), erster = (wochentag(jahr, monat, 1) + 6) % 7;
    const start = tagNr(jahr, monat, 1) - erster, zeilen = Math.ceil((erster + monatsLaenge(jahr, monat)) / 7);
    let h = "";
    for (let i = 0; i < zeilen * 7; i++) {
      const t = ausNr(start + i), s = schl(t.y, t.m, t.d), hat = termine.some((x) => findetStatt(x, t.y, t.m, t.d));
      h += '<button class="k-zelle' + (t.m !== monat ? " aus" : "") + (s === hs ? " heute" : "") + (s === gewaehlt ? " gewaehlt" : "") + (hat ? " hat" : "") +
        '" data-d="' + s + '" aria-label="' + tagText(t.y, t.m, t.d) + '"><span class="k-zahl">' + t.d + '</span><i class="k-punkt"></i></button>';
    }
    $("#k-raster").innerHTML = h;
    const g = teile(gewaehlt), liste = amTag(g.y, g.m, g.d);
    $("#k-unten").innerHTML = '<div class="gruppe">' + (gewaehlt === hs ? "Heute · " : "") + tagText(g.y, g.m, g.d) + "</div>" +
      (liste.length ? liste.map((t) => zeileBauen(t, gewaehlt)).join("") : '<p class="leer k-leer">Keine Termine.' + (termine.length ? "" : "<br><br>Tippe unten rechts auf + .<br>Alles bleibt auf diesem Gerät – verschlüsselt, nie online.") + "</p>");
  }
  function listeBauen() {
    titel("Nächste Termine");
    const h0 = heute(), n0 = tagNr(h0.y, h0.m, h0.d);
    let h = "", zahl = 0;
    for (let i = 0; i < 30; i++) {
      const t = ausNr(n0 + i), liste = amTag(t.y, t.m, t.d);
      if (!liste.length) continue;
      const s = schl(t.y, t.m, t.d); zahl += liste.length;
      h += '<div class="gruppe">' + (i === 0 ? "Heute · " : i === 1 ? "Morgen · " : "") + tagText(t.y, t.m, t.d) + "</div>" + liste.map((x) => zeileBauen(x, s)).join("");
    }
    $("#k-unten").innerHTML = zahl ? h : '<p class="leer">In den nächsten 30 Tagen keine Termine.</p>';
  }
  const suchText = () => ($("#k-suche").value || "").trim().toLowerCase();
  function naechsterTag(t) {
    const h = heute(), n0 = tagNr(h.y, h.m, h.d);
    for (let i = 0; i < 800; i++) { const a = ausNr(n0 + i); if (findetStatt(t, a.y, a.m, a.d)) return schl(a.y, a.m, a.d); }
    return null;
  }
  function sucheBauen(q) {
    titel("Suche");
    const treffer = termine.filter((t) => ((t.titel || "") + " " + (t.ort || "") + " " + (t.notiz || "")).toLowerCase().indexOf(q) >= 0)
      .map((t) => { const n = naechsterTag(t); return { t, s: n || t.datum, kommt: !!n }; })
      .sort((a, b) => (a.kommt === b.kommt ? (a.kommt ? a.s.localeCompare(b.s) : b.s.localeCompare(a.s)) : a.kommt ? -1 : 1)).slice(0, 200);
    let h = "", gruppe = "";
    for (const x of treffer) {
      const d = teile(x.s), g = (x.kommt ? "" : "Vorbei · ") + tagText(d.y, d.m, d.d) + " " + d.y;
      if (g !== gruppe) { h += '<div class="gruppe">' + g + "</div>"; gruppe = g; }
      h += zeileBauen(x.t, x.s);
    }
    $("#k-unten").innerHTML = h || '<p class="leer">Nichts gefunden.</p>';
  }
  function bauen() {
    const q = suchText();
    if (q) {
      $("#k-monat").classList.add("weg"); $("#k-zurueck").classList.add("unsichtbar"); $("#k-vor").classList.add("unsichtbar");
      sucheBauen(q); $("#k-unten").scrollTop = 0; OK.sx(); return;
    }
    const liste = ansicht === "liste";
    $("#k-monat").classList.toggle("weg", liste);
    $("#k-zurueck").classList.toggle("unsichtbar", liste); $("#k-vor").classList.toggle("unsichtbar", liste);
    $("#k-ansicht").textContent = liste ? "Monat" : "Liste";
    if (liste) listeBauen(); else monatBauen();
    $("#k-unten").scrollTop = 0;
    OK.sx();
  }
  function gehe(y, m, tag) {
    const d = new Date(Date.UTC(y, m, 1)); jahr = d.getUTCFullYear(); monat = d.getUTCMonth();
    const h = heute();
    gewaehlt = tag || (h.y === jahr && h.m === monat ? schl(h.y, h.m, h.d) : schl(jahr, monat, 1));
    ansicht = "monat"; bauen();
  }

  function formular(t, amTagS) {
    const neu = !t;
    const w = t ? JSON.parse(JSON.stringify(t)) : { titel: "", datum: amTagS || gewaehlt || heuteSchl(), ganz: false, beginn: "09:00", ende: "10:00", ort: "", notiz: "", wdh: "keine", farbe: "gold" };
    OK.blatt('<h2 class="sx-name">' + (neu ? "Neuer Termin" : "Termin") + "</h2>" +
      '<label for="t-titel">Titel</label><input id="t-titel" maxlength="120" autocomplete="off" spellcheck="false" placeholder="Worum geht es?" value="' + esc(w.titel) + '">' +
      '<div class="reihe k-zeiten"><div><label for="t-datum">Von</label><input id="t-datum" type="date" value="' + esc(w.datum) + '"></div>' +
      '<div><label for="t-bis">Bis</label><input id="t-bis" type="date" value="' + esc(w.bis && gueltig(w.bis) ? w.bis : w.datum) + '"></div></div>' +
      '<button class="m-zeile" id="t-ganz" type="button"><span>Ganztägig</span><span class="schalter' + (w.ganz ? " an" : "") + '"></span></button>' +
      '<div class="reihe k-zeiten' + (w.ganz ? " weg" : "") + '" id="t-zeiten"><div><label for="t-beginn">Beginn</label><input id="t-beginn" type="time" value="' + esc(w.beginn || "09:00") + '"></div>' +
      '<div><label for="t-ende">Ende</label><input id="t-ende" type="time" value="' + esc(w.ende || "") + '"></div></div>' +
      '<label for="t-ort">Ort</label><input id="t-ort" maxlength="120" autocomplete="off" spellcheck="false" value="' + esc(w.ort) + '">' +
      '<label for="t-wdh">Wiederholung</label><select id="t-wdh">' + Object.keys(WDH).map((k) => '<option value="' + k + '"' + (w.wdh === k ? " selected" : "") + ">" + WDH[k] + "</option>").join("") + "</select>" +
      '<p class="leise klein k-wdh-info" id="t-wdh-info"></p>' +
      '<label>Farbe</label><div class="k-farben">' + Object.keys(FARBEN).map((k) => '<button type="button" class="k-wahl' + (w.farbe === k ? " an" : "") + '" data-farbe="' + k + '"><i class="k-farbe f-' + k + '"></i>' + FARBEN[k] + "</button>").join("") + "</div>" +
      '<label for="t-notiz">Notiz</label><textarea id="t-notiz" rows="3" spellcheck="false">' + esc(w.notiz) + "</textarea>" +
      '<p class="fehler weg" id="t-fehler"></p>' +
      '<button class="knopf voll" id="t-ok">Speichern</button>' + (neu ? "" : '<button class="knopf" id="t-senden">Für OFFK3Y kopieren</button><button class="knopf rot" id="t-weg">Termin löschen</button>') + '<button class="knopf" data-zu>Abbrechen</button>');
    const info = () => {
      const s = $("#t-datum").value, r = $("#t-wdh").value, d = gueltig(s) ? teile(s) : null;
      let x = "";
      if (!neu && t.wdh !== "keine") x = "Änderungen gelten für alle Wiederholungen. ";
      if (d && r === "jahr" && d.m === 1 && d.d === 29) x += "In Jahren ohne 29. Februar am 28. Februar.";
      else if (d && r === "monat" && d.d > 28) x += "In kürzeren Monaten am letzten Tag des Monats.";
      $("#t-wdh-info").textContent = x; $("#t-wdh-info").classList.toggle("weg", !x);
    };
    info();
    const bisNach = () => { const v = $("#t-datum").value, b = $("#t-bis"); if (gueltig(v) && (!gueltig(b.value) || b.value < v)) b.value = v; };
    $("#t-datum").addEventListener("change", () => { bisNach(); info(); }); $("#t-datum").addEventListener("input", info); $("#t-wdh").addEventListener("change", info);
    $("#t-ganz").addEventListener("click", () => { w.ganz = !w.ganz; $("#t-ganz .schalter").classList.toggle("an", w.ganz); $("#t-zeiten").classList.toggle("weg", w.ganz); });
    for (const b of OK.$$(".k-wahl", $("#blatt"))) b.addEventListener("click", () => { w.farbe = b.getAttribute("data-farbe"); for (const c of OK.$$(".k-wahl", $("#blatt"))) c.classList.toggle("an", c === b); });
    const fehler = (text) => { const f = $("#t-fehler"); f.textContent = text; f.classList.remove("weg"); };
    $("#t-ok").addEventListener("click", async () => {
      const n = {
        titel: $("#t-titel").value.trim(), datum: $("#t-datum").value, bis: $("#t-bis").value, ganz: w.ganz, beginn: w.ganz ? "" : $("#t-beginn").value, ende: w.ganz ? "" : $("#t-ende").value,
        ort: $("#t-ort").value.trim(), notiz: $("#t-notiz").value.trim(), wdh: WDH[$("#t-wdh").value] ? $("#t-wdh").value : "keine", farbe: FARBEN[w.farbe] ? w.farbe : "gold",
      };
      if (!n.titel) { fehler("Bitte einen Titel eingeben."); $("#t-titel").focus(); return; }
      if (!gueltig(n.datum)) { fehler("Bitte ein Datum wählen."); return; }
      if (n.bis && !gueltig(n.bis)) n.bis = "";
      if (n.bis && n.bis < n.datum) { fehler("„Bis“ liegt vor „Von“."); return; }
      if (n.bis === n.datum) n.bis = "";
      if (n.bis && dauer(n) >= 366) { fehler("Höchstens ein Jahr am Stück."); return; }
      if (!n.ganz && !n.beginn) { fehler("Bitte einen Beginn wählen – oder „Ganztägig“."); return; }
      if (!n.ganz && n.ende && n.ende < n.beginn) { fehler("Das Ende liegt vor dem Beginn."); return; }
      if (neu) { n.id = OK.id(); n.neu = Date.now(); n.geaendert = n.neu; n.aus = []; termine.push(n); }
      else {
        const alt = termine.find((x) => x.id === t.id); if (!alt) { OK.blattZu(); return; }
        if (alt.datum !== n.datum || (alt.bis || "") !== n.bis || alt.wdh !== n.wdh) n.aus = [];
        Object.assign(alt, n, { geaendert: Date.now() });
      }
      await speichern(); OK.blattZu();
      if (ansicht === "monat") { const d = teile(n.datum); if (neu || !t || t.datum !== n.datum) { jahr = d.y; monat = d.m; gewaehlt = n.datum; } }
      bauen(); OK.meldung(neu ? "Termin gespeichert." : "Änderung gespeichert.");
    });
    if (!neu) $("#t-weg").addEventListener("click", () => loeschen(t, amTagS));
    if (!neu) $("#t-senden").addEventListener("click", () => {
      const alt = termine.find((x) => x.id === t.id) || t;
      OK.perOffkeySenden({ art: "termin", titel: alt.titel || "", daten: { datum: !dauer(alt) && gueltig(amTagS) ? amTagS : alt.datum, bis: dauer(alt) ? alt.bis : "", ganz: !!alt.ganz, beginn: alt.ganz ? "" : alt.beginn || "",
        ende: alt.ganz ? "" : alt.ende || "", ort: alt.ort || "", notiz: alt.notiz || "", wdh: alt.wdh && alt.wdh !== "keine" ? WDH[alt.wdh] || "" : "" } });
    });
    if (neu) setTimeout(() => $("#t-titel").focus(), 80);
  }
  async function loeschen(t, amTagS) {
    const alt = termine.find((x) => x.id === t.id); if (!alt) return;
    const name = "„" + esc(alt.titel || window.spT("Ohne Titel")) + "“";
    if (alt.wdh && alt.wdh !== "keine") {
      const wahl = await new Promise((ok) => {
        let a = "";
        OK.blatt('<h2 class="sx-name">Termin löschen?</h2><p class="text">' + name + " wiederholt sich (" + WDH[alt.wdh].toLowerCase() + "). Was soll gelöscht werden?</p>" +
          (amTagS ? '<button class="knopf rot" id="l-tag">Nur am ' + kurzDatum(amTagS) + "</button>" : "") +
          '<button class="knopf rot" id="l-alle">Alle Wiederholungen</button><button class="knopf" data-zu>Abbrechen</button>', () => ok(a));
        if (amTagS) $("#l-tag").addEventListener("click", () => { a = "tag"; OK.blattZu(); });
        $("#l-alle").addEventListener("click", () => { a = "alle"; OK.blattZu(); });
      });
      if (!wahl) return;
      if (wahl === "tag") { alt.aus = (alt.aus || []).concat([amTagS]); alt.geaendert = Date.now(); }
      else termine = termine.filter((x) => x !== alt);
    } else {
      if (!(await OK.frage("Termin löschen?", name + " wird endgültig gelöscht.", "Löschen", true))) return;
      termine = termine.filter((x) => x !== alt);
    }
    await speichern(); bauen(); OK.meldung("Gelöscht.");
  }
  function mehr() {
    OK.blatt('<h2 class="sx-name">Kalender</h2>' +
      '<button class="m-zeile" id="m-ansicht"><span>' + (ansicht === "liste" ? "Monat zeigen" : "Nächste Termine (30 Tage)") + '</span><span class="leise">›</span></button>' +
      '<div class="k-hinweis"><div class="etk">Hinweis</div><p>Keine Erinnerungen: Dieser Kalender ist nie online und kann dich nicht an Termine erinnern, solange die App geschlossen ist. ' +
      "Schau bei Bedarf selbst hinein – am besten in „Nächste Termine“.</p></div>" +
      '<p class="leise klein" style="margin:14px 0 0">' + (termine.length === 1 ? "1 Termin" : termine.length + " Termine") + " · verschlüsselt auf diesem Gerät, nie abgeglichen</p>" +
      '<button class="knopf" data-zu>Schließen</button>');
    $("#m-ansicht").addEventListener("click", () => { OK.blattZu(); ansicht = ansicht === "liste" ? "monat" : "liste"; bauen(); });
  }

  function druckMenue(z) {
    const t = termine.find((x) => x.id === z.getAttribute("data-id")); if (!t) return;
    const amTagS = z.getAttribute("data-d") || "";
    OK.druckMenue(t.titel || window.spT("Ohne Titel"), [
      ["Bearbeiten", () => formular(t, amTagS)],
      ["Für OFFK3Y kopieren", () => {
        OK.perOffkeySenden({ art: "termin", titel: t.titel || "", daten: { datum: !dauer(t) && gueltig(amTagS) ? amTagS : t.datum, bis: dauer(t) ? t.bis : "", ganz: !!t.ganz, beginn: t.ganz ? "" : t.beginn || "",
          ende: t.ganz ? "" : t.ende || "", ort: t.ort || "", notiz: t.notiz || "", wdh: t.wdh && t.wdh !== "keine" ? WDH[t.wdh] || "" : "" } });
      }],
      ["Termin löschen", () => loeschen(t, amTagS), "rot"],
    ]);
  }

  const zeitOk = (x) => /^\d{2}:\d{2}$/.test(x || "");
  function ausKarte(o) {
    const wdh = Object.keys(WDH).find((k) => WDH[k] === o.wdh) || "keine";
    const ganz = !!o.ganz || !zeitOk(o.beginn);
    const datum = gueltig(o.datum) ? o.datum : heuteSchl(), bis = gueltig(o.bis) && o.bis > datum ? o.bis : "";
    return { titel: OK.importText(o.titel, 120) || window.spT("Ohne Titel"), datum, bis, ganz, beginn: ganz ? "" : o.beginn,
      ende: !ganz && zeitOk(o.ende) && o.ende >= o.beginn ? o.ende : "", ort: OK.importText(o.ort, 120), notiz: OK.importText(o.notiz, 4000), wdh, farbe: "gold" };
  }
  OK.ausOffkey({
    arten: ["termin"],
    vorschau: (o) => {
      const n = ausKarte(o), d = teile(n.datum);
      const b = n.bis ? teile(n.bis) : null;
      return '<p class="text"><b class="i18n-nein">' + esc(n.titel) + "</b><br>" + esc(tagText(d.y, d.m, d.d) + " " + d.y) + (b ? " – " + esc(tagText(b.y, b.m, b.d) + " " + b.y) : "") + "<br>" + esc(n.ganz ? "Ganztägig" : n.beginn + (n.ende ? " – " + n.ende : "") + " Uhr") +
        (n.ort ? "<br>" + esc(n.ort) : "") + (n.wdh !== "keine" ? "<br>" + esc(WDH[n.wdh]) : "") + "</p>" + (n.notiz ? '<p class="text leise">' + esc(n.notiz).slice(0, 600) + "</p>" : "");
    },
    uebernehmen: async (o) => {
      const n = ausKarte(o);
      n.id = OK.id(); n.neu = Date.now(); n.geaendert = n.neu; n.aus = [];
      termine.push(n); await speichern();
      const d = teile(n.datum); ansicht = "monat"; jahr = d.y; monat = d.m; gewaehlt = n.datum; bauen();
    },
  });

  OK.start(async () => {
    await laden();
    const h = heute(); gehe(h.y, h.m);
    $("#k-zurueck").addEventListener("click", () => gehe(jahr, monat - 1));
    $("#k-vor").addEventListener("click", () => gehe(jahr, monat + 1));
    $("#k-heute").addEventListener("click", () => { const j = heute(); gehe(j.y, j.m, heuteSchl()); });
    $("#k-ansicht").addEventListener("click", () => { ansicht = ansicht === "liste" ? "monat" : "liste"; bauen(); });
    $("#k-titel").addEventListener("click", () => { if (ansicht === "liste") { ansicht = "monat"; bauen(); } });
    $("#k-mehr").addEventListener("click", mehr);
    $("#k-suche").addEventListener("input", bauen);
    $("#k-heute").addEventListener("click", () => { if (suchText()) { $("#k-suche").value = ""; bauen(); } });
    $("#k-ansicht").addEventListener("click", () => { if (suchText()) { $("#k-suche").value = ""; bauen(); } });
    $("#neu").addEventListener("click", () => formular(null, ansicht === "monat" ? gewaehlt : heuteSchl()));
    OK.ausOffkeySymbol($("#neu"));
    $("#k-raster").addEventListener("click", (e) => {
      const z = e.target.closest(".k-zelle"); if (!z) return;
      const s = z.getAttribute("data-d"), d = teile(s);
      if (d.m !== monat) gehe(d.y, d.m, s); else { gewaehlt = s; bauen(); }
    });
    OK.gedrueckt($("#k-unten"), ".k-termin[data-id]", druckMenue);
    $("#k-unten").addEventListener("click", (e) => {
      const z = e.target.closest(".k-termin"); if (!z) return;
      const t = termine.find((x) => x.id === z.getAttribute("data-id")); if (t) formular(t, z.getAttribute("data-d"));
    });
    let x0 = null, y0 = 0;
    $("#k-monat").addEventListener("touchstart", (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
    $("#k-monat").addEventListener("touchend", (e) => {
      if (x0 === null || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) gehe(jahr, monat + (dx < 0 ? 1 : -1));
    }, { passive: true });
    let zuletzt = heuteSchl();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && heuteSchl() !== zuletzt) { zuletzt = heuteSchl(); bauen(); } });
  });
})();
