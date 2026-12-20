(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const ARTEN = {
    passwort: { name: "Passwort", gruppe: "Passwörter", neu: "Neues Passwort", unter: "Benutzername, Passwort, Webseite" },
    pin: { name: "PIN / Geheimzahl", gruppe: "PINs und Geheimzahlen", neu: "Neue PIN", unter: "Bankkarte, Handy, Tür, Safe" },
    woerter: { name: "Krypto-Wörter", gruppe: "Krypto-Wörter", neu: "Neue Krypto-Wörter", unter: "12 oder 24 Wiederherstellungs-Wörter" },
  };
  const REIHE = ["passwort", "pin", "woerter"];
  const ZEIGEN_MS = 15000;
  const VERDECKT = "••••••";
  const ZEICHEN = { buchst: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", ziffern: "0123456789", sonder: "!#$%&*+-=?@^_~.:,;/" };
  const LAENGE_MIN = 12, LAENGE_MAX = 40, LAENGE_START = 20;

  let eintraege = [], offen = null, form = null;
  const gen = { laenge: LAENGE_START, buchst: true, ziffern: true, sonder: true };

  async function laden() { eintraege = (await OK.geheimLesen("eintraege", [])).filter((e) => e && ARTEN[e.typ]); }
  async function speichern() { await OK.geheimSchreiben("eintraege", eintraege); }
  const zweistellig = (n) => ("0" + n).slice(-2);

  function zufallIndex(n) {
    const grenze = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= grenze);
    return b[0] % n;
  }
  function erzeugen() {
    const klassen = ["buchst", "ziffern", "sonder"].filter((k) => gen[k]).map((k) => ZEICHEN[k]);
    const vorrat = klassen.join("");
    let pw = "";
    for (let versuch = 0; versuch < 200; versuch++) {
      pw = "";
      for (let i = 0; i < gen.laenge; i++) pw += vorrat[zufallIndex(vorrat.length)];
      if (klassen.every((k) => { for (const z of pw) if (k.indexOf(z) >= 0) return true; return false; })) break;
    }
    return pw;
  }
  const genBits = () => gen.laenge * Math.log2(["buchst", "ziffern", "sonder"].filter((k) => gen[k]).reduce((s, k) => s + ZEICHEN[k].length, 0));
  function geschaetzteBits(pw) {
    if (!pw) return 0;
    let v = 0;
    if (/[a-z]/.test(pw)) v += 26;
    if (/[A-Z]/.test(pw)) v += 26;
    if (/[0-9]/.test(pw)) v += 10;
    if (/[^a-zA-Z0-9]/.test(pw)) v += 33;
    return Array.from(pw).length * Math.log2(v);
  }
  function staerke(bits) {
    if (bits < 40) return "schwach";
    if (bits < 60) return "mittel";
    if (bits < 80) return "gut";
    if (bits < 100) return "stark";
    return "sehr stark";
  }
  const staerkeText = (bits, geschaetzt) => "Stärke: " + staerke(bits) + " · " + (geschaetzt ? "ca. " : "") + Math.round(bits) + " Bit";

  const unterzeile = (e) => e.typ === "passwort" ? (e.benutzer || e.webseite || "Passwort") : e.typ === "pin" ? "PIN" :
    (e.woerter || []).length + " Wörter";
  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = eintraege.filter((e) => !q || ((e.titel || "") + " " + (e.benutzer || "")).toLowerCase().indexOf(q) >= 0);
    $("#anzahl").textContent = eintraege.length === 1 ? "1 Eintrag" : eintraege.length + " Einträge";
    let html = "";
    for (const typ of REIHE) {
      const teil = treffer.filter((e) => e.typ === typ).sort((a, b) => (a.titel || "").localeCompare(b.titel || "", "de"));
      if (!teil.length) continue;
      html += '<div class="gruppe">' + esc(ARTEN[typ].gruppe) + "</div>" + teil.map((e) => '<button class="zeile" data-id="' + e.id + '"><span class="z-links">' +
        '<span class="z-name sx-name">' + esc(e.titel || window.spT("Ohne Titel")) + '</span><span class="z-unter">' + esc(unterzeile(e)) + "</span></span>" +
        '<span class="z-rechts">' + OK.datum(e.geaendert) + "</span></button>").join("");
    }
    $("#liste").innerHTML = html || '<p class="leer">' + (q ? "Nichts gefunden." :
      "Noch nichts im Tresor. Tippe unten rechts auf + .<br><br>Alles bleibt auf diesem Gerät – verschlüsselt, nie online, nie in der Zwischenablage.") + "</p>";
    OK.sx();
  }

  const sichtbar = {};
  let uhr = 0;
  function geheimWert(k) {
    if (!offen) return "";
    if (k.charAt(0) === "w") return (offen.woerter || [])[+k.slice(1)] || "";
    return offen[k] || "";
  }
  function zeigen(k) {
    const el = document.querySelector('[data-g="' + k + '"] .d-wert'); if (!el) return;
    el.textContent = geheimWert(k) || window.spT("(leer)"); el.parentNode.classList.add("offen");
    sichtbar[k] = Date.now() + ZEIGEN_MS;
    if (!uhr) uhr = setInterval(ticken, 250);
    ticken();
  }
  function verbergen(k) {
    delete sichtbar[k];
    const el = document.querySelector('[data-g="' + k + '"] .d-wert');
    if (el) { el.textContent = VERDECKT; el.parentNode.classList.remove("offen"); }
  }
  function alleVerbergen() {
    for (const k of Object.keys(sichtbar)) verbergen(k);
    clearInterval(uhr); uhr = 0;
    for (const u of OK.$$(".d-uhr")) u.textContent = "";
  }
  function ticken() {
    const jetzt = Date.now();
    for (const k of Object.keys(sichtbar)) if (sichtbar[k] <= jetzt) verbergen(k);
    for (const u of OK.$$(".d-uhr")) {
      const vorne = u.getAttribute("data-fuer");
      let rest = 0;
      for (const k of Object.keys(sichtbar)) if (k.indexOf(vorne) === 0) rest = Math.max(rest, sichtbar[k] - jetzt);
      u.textContent = rest > 0 ? "noch " + Math.ceil(rest / 1000) + " s" : "";
    }
    if (!Object.keys(sichtbar).length) { clearInterval(uhr); uhr = 0; }
  }
  const feldOffen = (titel, wert, mehrzeilig) => wert ? '<div class="d-feld"><span class="etk">' + esc(titel) + '</span><span class="d-wert' +
    (mehrzeilig ? " d-text" : "") + '">' + esc(wert) + "</span></div>" : "";
  const feldGeheim = (titel, k, art) => '<button class="d-feld d-geheim" data-g="' + k + '"><span class="d-oben"><span class="etk">' + esc(titel) +
    '</span><span class="etk d-uhr" data-fuer="' + k + '"></span></span><span class="d-wert ' + (art || "mono") + '">' + VERDECKT + "</span></button>";

  function ansichtBauen() {
    const e = offen;
    $("#e-art").textContent = ARTEN[e.typ].name;
    let h = '<div class="e-kopf"><h2 class="titel sx-name">' + esc(e.titel || window.spT("Ohne Titel")) + '</h2><p class="etk leise">Geändert ' + OK.datum(e.geaendert, true) + "</p></div>";
    if (e.typ === "passwort") {
      h += feldOffen("Benutzername", e.benutzer) + feldGeheim("Passwort", "passwort") + feldOffen("Webseite", e.webseite) + feldOffen("Notiz", e.notiz, true);
    } else if (e.typ === "pin") {
      h += feldGeheim("PIN / Geheimzahl", "pin", "mono gross") + feldOffen("Notiz", e.notiz, true);
    } else if (e.typ === "woerter") {
      const w = e.woerter || [];
      h += '<div class="d-feld d-ohne"><span class="d-oben"><span class="etk">' + w.length + ' Wörter</span><span class="etk d-uhr" data-fuer="w"></span></span>' +
        '<div class="w-raster">' + w.map((x, i) => '<button class="w-zelle" data-g="w' + i + '"><span class="w-nr">' + zweistellig(i + 1) +
        '</span><span class="d-wert">' + VERDECKT + "</span></button>").join("") + "</div>" +
        '<button class="knopf klein w-alle" id="w-alle">Alle 15 Sekunden zeigen</button></div>' + feldOffen("Notiz", e.notiz, true);
    }
    h += '<p class="leise klein e-hinweis">Tippe auf einen verdeckten Wert, um ihn 15 Sekunden zu sehen. Nochmal tippen verdeckt ihn sofort.</p>';
    $("#e-inhalt").innerHTML = h;
    const alle = $("#w-alle");
    if (alle) alle.addEventListener("click", () => { for (let i = 0; i < (offen.woerter || []).length; i++) zeigen("w" + i); });
    OK.sx();
  }
  function oeffnen(id) {
    offen = eintraege.find((e) => e.id === id); if (!offen) return;
    alleVerbergen(); ansichtBauen(); OK.zeige("s-eintrag"); $("#e-inhalt").scrollTop = 0;
  }
  function ansichtZu() { alleVerbergen(); offen = null; $("#e-inhalt").innerHTML = ""; OK.zeige("s-haupt"); listeBauen(); }
  function mehr() {
    if (!offen) return;
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(offen.titel || window.spT("Ohne Titel")) + "</h2>" +
      '<p class="leise klein" style="margin:0 0 4px">Angelegt ' + OK.datum(offen.neu, true) + " · Geändert " + OK.datum(offen.geaendert, true) + "</p>" +
      '<button class="knopf voll" id="m-bearbeiten">Eintrag bearbeiten</button><button class="knopf rot" id="m-weg">Eintrag löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-bearbeiten").addEventListener("click", () => { OK.blattZu(); formOeffnen(offen.typ, offen); });
    $("#m-weg").addEventListener("click", async () => {
      const e = offen;
      if (!(await OK.frage("Eintrag löschen?", "„" + esc(e.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
      eintraege = eintraege.filter((x) => x !== e); await speichern(); ansichtZu(); OK.meldung("Gelöscht.");
    });
  }

  function artWaehlen() {
    OK.blatt('<h2 class="sx-name">Neuer Eintrag</h2>' + REIHE.map((t) => '<button class="m-zeile" data-typ="' + t + '"><span><span class="m-titel">' +
      esc(ARTEN[t].name) + '</span><span class="m-unter leise">' + esc(ARTEN[t].unter) + '</span></span><span class="leise">›</span></button>').join("") +
      '<button class="knopf" data-zu>Abbrechen</button>');
    for (const b of OK.$$("#blatt [data-typ]")) b.addEventListener("click", () => { const t = b.getAttribute("data-typ"); OK.blattZu(); formOeffnen(t, null); });
  }

  const OHNE = ' autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false"';
  const eingabe = (id, titel, wert, extra) => '<label for="' + id + '">' + esc(titel) + '</label><input id="' + id + '" value="' + esc(wert || "") + '"' + (extra || OHNE) + ">";
  const textfeld = (id, titel, wert, zeilen) => '<label for="' + id + '">' + esc(titel) + '</label><textarea id="' + id + '" rows="' + zeilen + '"' + OHNE + ">" + esc(wert || "") + "</textarea>";
  const geheimEingabe = (id, titel, wert, extra) => '<label for="' + id + '">' + esc(titel) + '</label><div class="f-geheim"><input id="' + id +
    '" type="password" class="mono" data-geheim="1" value="' + esc(wert || "") + '"' + OHNE + (extra || "") + '><button class="etk f-zeigen" data-fuer="' + id + '">Zeigen</button></div>';
  let woerterOffen = false;

  function formOeffnen(typ, e) {
    woerterOffen = false;
    const d = e ? JSON.parse(JSON.stringify(e)) : { typ: typ, titel: "", woerter: [] };
    form = { typ: typ, id: e ? e.id : null, anzahl: e && e.typ === "woerter" ? Math.max(12, (e.woerter || []).length) : 12, woerter: (d.woerter || []).slice() };
    while (form.woerter.length < 24) form.woerter.push("");
    $("#f-art").textContent = e ? "Bearbeiten" : ARTEN[typ].neu;
    let h = eingabe("f-titel", "Titel", d.titel, ' maxlength="120" autocomplete="off" autocorrect="off" spellcheck="false"');
    if (typ === "passwort") {
      h += eingabe("f-benutzer", "Benutzername", d.benutzer) + geheimEingabe("f-passwort", "Passwort", d.passwort) +
        '<div class="f-unter"><span id="f-staerke" class="etk leise"></span><button class="etk" id="f-erzeugen">Erzeugen</button></div>' +
        eingabe("f-webseite", "Webseite", d.webseite) + textfeld("f-notiz", "Notiz", d.notiz, 3);
    } else if (typ === "pin") {
      h += geheimEingabe("f-pin", "PIN / Geheimzahl", d.pin, ' inputmode="numeric"') + textfeld("f-notiz", "Notiz", d.notiz, 3);
    } else if (typ === "woerter") {
      h += '<label>Anzahl Wörter</label><div class="reihe"><button class="knopf klein" data-anzahl="12">12 Wörter</button><button class="knopf klein" data-anzahl="24">24 Wörter</button></div>' +
        '<div id="f-woerter" class="w-raster w-eingabe"></div><div class="f-unter"><span class="etk leise"></span><button class="etk" id="f-w-zeigen">Wörter zeigen</button></div>' +
        textfeld("f-notiz", "Notiz", d.notiz, 3);
    }
    h += '<button class="knopf voll f-knopf" id="f-sichern2">Sichern</button>';
    $("#f-inhalt").innerHTML = h;
    if (typ === "woerter") woerterBauen();
    for (const b of OK.$$("#f-inhalt .f-zeigen")) b.addEventListener("click", () => {
      const i = $("#" + b.getAttribute("data-fuer")), zu = i.type === "text";
      i.type = zu ? "password" : "text"; b.textContent = zu ? "Zeigen" : "Verbergen";
    });
    const wz = $("#f-w-zeigen");
    if (wz) wz.addEventListener("click", () => { woerterOffen = !woerterOffen; woerterTyp(); });
    for (const b of OK.$$("#f-inhalt [data-anzahl]")) b.addEventListener("click", () => anzahlWechseln(+b.getAttribute("data-anzahl")));
    const pw = $("#f-passwort");
    if (pw) { pw.addEventListener("input", staerkeZeigen); staerkeZeigen(); $("#f-erzeugen").addEventListener("click", generator); }
    $("#f-sichern2").addEventListener("click", sichern);
    form.anfang = JSON.stringify(formLesen());
    OK.zeige("s-form"); $("#f-inhalt").scrollTop = 0;
    if (!e) setTimeout(() => $("#f-titel").focus(), 60);
  }
  function woerterBauen() {
    $("#f-woerter").innerHTML = form.woerter.slice(0, form.anzahl).map((w, i) => '<div class="w-feld"><span class="w-nr">' + zweistellig(i + 1) +
      '</span><input data-w="' + i + '" data-geheim="1" type="' + (woerterOffen ? "text" : "password") + '" value="' + esc(w) + '"' + OHNE + ' aria-label="Wort ' + (i + 1) + '"></div>').join("");
    for (const b of OK.$$("#f-inhalt [data-anzahl]")) b.classList.toggle("voll", +b.getAttribute("data-anzahl") === form.anzahl);
  }
  function woerterTyp() {
    for (const i of OK.$$("#f-woerter input")) i.type = woerterOffen ? "text" : "password";
    const wz = $("#f-w-zeigen"); if (wz) wz.textContent = woerterOffen ? "Wörter verbergen" : "Wörter zeigen";
  }
  function sofortVerbergen() {
    try {
      alleVerbergen(); OK.blattZu();
      for (const i of OK.$$("#f-inhalt [data-geheim]")) if (i.type !== "password") i.type = "password";
      for (const b of OK.$$("#f-inhalt .f-zeigen")) b.textContent = "Zeigen";
      woerterOffen = false; woerterTyp();
    } catch (x) {   }
  }
  function woerterMerken() { for (const i of OK.$$("#f-woerter input")) form.woerter[+i.getAttribute("data-w")] = i.value; }
  async function anzahlWechseln(n) {
    woerterMerken();
    if (n === form.anzahl) return;
    if (n < form.anzahl && form.woerter.slice(n, form.anzahl).some((w) => w.trim())) {
      if (!(await OK.frage("Wörter 13 bis 24 entfernen?", "Die Wörter ab Nummer 13 werden beim Sichern nicht behalten.", "Entfernen", true))) return;
      for (let i = n; i < 24; i++) form.woerter[i] = "";
    }
    form.anzahl = n; woerterBauen();
  }
  const wert = (id) => { const i = $("#" + id); return i ? i.value : ""; };
  function formLesen() {
    const d = { typ: form.typ, titel: wert("f-titel").trim() };
    if (form.typ === "passwort") { d.benutzer = wert("f-benutzer").trim(); d.passwort = wert("f-passwort"); d.webseite = wert("f-webseite").trim(); d.notiz = wert("f-notiz"); }
    else if (form.typ === "pin") { d.pin = wert("f-pin").trim(); d.notiz = wert("f-notiz"); }
    else if (form.typ === "woerter") { woerterMerken(); d.woerter = form.woerter.slice(0, form.anzahl).map((w) => w.trim().toLowerCase()); d.notiz = wert("f-notiz"); }
    return d;
  }
  function staerkeZeigen() {
    const p = wert("f-passwort");
    $("#f-staerke").textContent = p ? staerkeText(geschaetzteBits(p), true) : "";
  }
  async function sichern() {
    const d = formLesen();
    if (!d.titel) { OK.meldung("Bitte einen Titel eingeben."); $("#f-titel").focus(); return; }
    if (d.typ === "woerter") {
      const leer = d.woerter.filter((w) => !w).length;
      if (leer && !(await OK.frage("Wörter unvollständig", leer + " von " + d.woerter.length + " Feldern sind leer. Trotzdem sichern?", "Sichern"))) return;
    }
    const jetzt = Date.now();
    let e = form.id ? eintraege.find((x) => x.id === form.id) : null;
    if (e) { Object.keys(d).forEach((k) => { e[k] = d[k]; }); e.geaendert = jetzt; }
    else { e = d; e.id = OK.id(); e.neu = jetzt; e.geaendert = jetzt; eintraege.push(e); }
    await speichern();
    form = null; $("#f-inhalt").innerHTML = ""; $("#suche").value = ""; listeBauen(); oeffnen(e.id);
    OK.meldung("Gesichert.");
  }
  async function formZu() {
    if (!form) return;
    if (JSON.stringify(formLesen()) !== form.anfang &&
      !(await OK.frage("Änderungen verwerfen?", "Was du eingegeben hast, wird nicht gesichert.", "Verwerfen", true))) return;
    const zurueckZu = form.id; form = null; $("#f-inhalt").innerHTML = "";
    if (zurueckZu && eintraege.find((x) => x.id === zurueckZu)) oeffnen(zurueckZu); else { OK.zeige("s-haupt"); listeBauen(); }
  }

  function generator() {
    let pw = erzeugen();
    const schalter = (k, titel, unter) => '<button class="m-zeile" data-art="' + k + '"><span>' + titel + ' <span class="leise klein">' + unter +
      '</span></span><span class="schalter' + (gen[k] ? " an" : "") + '"></span></button>';
    OK.blatt('<h2 class="sx-name">Passwort erzeugen</h2><div id="g-pw" class="g-pw mono"></div><p id="g-staerke" class="etk g-staerke"></p>' +
      '<div class="g-laenge"><span class="etk">Länge</span><span id="g-n" class="mono">' + gen.laenge + '</span></div>' +
      '<input id="g-regler" class="g-regler" type="range" min="' + LAENGE_MIN + '" max="' + LAENGE_MAX + '" step="1" value="' + gen.laenge + '" aria-label="Länge">' +
      schalter("buchst", "Buchstaben", "a–z A–Z") + schalter("ziffern", "Ziffern", "0–9") + schalter("sonder", "Sonderzeichen", "! # $ % …") +
      '<div class="reihe"><button class="knopf" id="g-neu">Neu würfeln</button><button class="knopf voll" id="g-ok">Übernehmen</button></div>' +
      '<button class="knopf" data-zu>Abbrechen</button>');
    const gZeigen = () => { $("#g-pw").textContent = pw; $("#g-staerke").textContent = staerkeText(genBits(), false); $("#g-n").textContent = gen.laenge; };
    gZeigen();
    $("#g-regler").addEventListener("input", (ev) => { gen.laenge = +ev.target.value; pw = erzeugen(); gZeigen(); });
    for (const b of OK.$$("#blatt [data-art]")) b.addEventListener("click", () => {
      const k = b.getAttribute("data-art");
      if (gen[k] && ["buchst", "ziffern", "sonder"].filter((x) => gen[x]).length === 1) { OK.meldung("Mindestens eine Zeichenart muss an sein."); return; }
      gen[k] = !gen[k]; b.querySelector(".schalter").classList.toggle("an", gen[k]); pw = erzeugen(); gZeigen();
    });
    $("#g-neu").addEventListener("click", () => { pw = erzeugen(); gZeigen(); });
    $("#g-ok").addEventListener("click", () => { const i = $("#f-passwort"); if (i) { i.value = pw; staerkeZeigen(); } OK.blattZu(); });
  }

  function druckMenue(z) {
    const e = eintraege.find((x) => x.id === z.getAttribute("data-id")); if (!e) return;
    OK.druckMenue(e.titel || "Ohne Titel", [
      ["Öffnen", () => oeffnen(e.id)],
      ["Eintrag bearbeiten", () => formOeffnen(e.typ, e)],
      ["Eintrag löschen", async () => {
        if (!(await OK.frage("Eintrag löschen?", "„" + esc(e.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
        eintraege = eintraege.filter((x) => x !== e); await speichern(); listeBauen(); OK.meldung("Gelöscht.");
      }, "rot"],
    ]);
  }

  OK.start(async () => {
    await laden(); listeBauen();
    $("#suche").addEventListener("input", listeBauen);
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) oeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
    $("#neu").addEventListener("click", artWaehlen);
    $("#e-zurueck").addEventListener("click", ansichtZu);
    $("#e-mehr").addEventListener("click", mehr);
    $("#e-inhalt").addEventListener("click", (e) => {
      const g = e.target.closest("[data-g]"); if (!g) return;
      const k = g.getAttribute("data-g");
      if (sichtbar[k]) { verbergen(k); ticken(); } else zeigen(k);
    });
    $("#f-zurueck").addEventListener("click", formZu);
    $("#f-sichern").addEventListener("click", sichern);
    document.addEventListener("visibilitychange", () => { if (document.hidden) sofortVerbergen(); });
    window.addEventListener("blur", sofortVerbergen);
    window.addEventListener("pagehide", sofortVerbergen);
  });
})();
