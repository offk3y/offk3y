(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  let daten = { zaehler: 0, liste: [] };
  let strom = null, rec = null, teile = [], typ = "", summe = 0, seit = 0, uhr = 0, pausiert = false, verwerfen = false, sichern = null;
  let offen = null, url = "", ziehen = false;

  async function laden() { daten = await OK.geheimLesen("diktat", { zaehler: 0, liste: [] }); if (!daten.liste) daten.liste = []; }
  async function speichern() { await OK.geheimSchreiben("diktat", daten); }

  function zeit(ms) {
    const s = Math.max(0, Math.floor((ms || 0) / 1000)), z = (n) => ("0" + n).slice(-2);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return (h ? h + ":" + z(m) : z(m)) + ":" + z(s % 60);
  }

  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const alle = daten.liste.slice().sort((a, b) => b.ts - a.ts);
    const treffer = alle.filter((a) => !q || (a.titel + " " + OK.datum(a.ts, true)).toLowerCase().indexOf(q) >= 0);
    $("#anzahl").textContent = alle.length === 1 ? "1 Aufnahme" : alle.length + " Aufnahmen";
    $("#liste").innerHTML = treffer.length ? treffer.map((a) => '<button class="zeile" data-id="' + a.id + '"><span class="z-links"><span class="z-name sx-name">' +
      esc(a.titel || window.spT("Ohne Titel")) + '</span><span class="z-unter">' + OK.datum(a.ts, true) + '</span></span><span class="z-rechts">' + zeit(a.dauer) + "</span></button>").join("")
      : '<p class="leer">' + (q ? "Nichts gefunden." : "Noch keine Aufnahme. Tippe unten auf den runden Knopf.<br><br>Alles bleibt auf diesem Gerät – verschlüsselt, nie online.") + "</p>";
    OK.sx();
  }

  function typWaehlen() {
    const wahl = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
    if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== "function") return "";
    for (const t of wahl) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (x) {   } }
    return "";
  }
  const kannPause = () => !!(window.MediaRecorder && typeof MediaRecorder.prototype.pause === "function");
  const laufzeit = () => summe + (pausiert || !seit ? 0 : Date.now() - seit);
  function anzeigen() {
    $("#a-zeit").textContent = zeit(laufzeit());
    $("#a-stand").textContent = pausiert ? "Pausiert" : "Aufnahme läuft";
    $("#a-pause").textContent = pausiert ? "Weiter" : "Pause";
    $("#a-ring").classList.toggle("pause", pausiert);
  }
  function stromAus() { if (strom) { for (const t of strom.getTracks()) t.stop(); strom = null; } }

  async function starten() {
    if (rec) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      OK.meldung("Aufnehmen geht auf diesem Gerät nicht."); return;
    }
    try { strom = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); }
    catch (x) { stromAus(); OK.meldung("Mikrofon nicht erlaubt. Einstellungen → Safari → Mikrofon → „Erlauben“."); return; }
    typ = typWaehlen();
    try { rec = typ ? new MediaRecorder(strom, { mimeType: typ }) : new MediaRecorder(strom); }
    catch (x) { try { typ = ""; rec = new MediaRecorder(strom); } catch (y) { stromAus(); rec = null; OK.meldung("Aufnehmen geht auf diesem Gerät nicht."); return; } }
    teile = []; summe = 0; pausiert = false; verwerfen = false;
    rec.ondataavailable = (e) => { if (e.data && e.data.size) teile.push(e.data); };
    rec.onstop = fertig;
    rec.onerror = () => { if (rec && rec.state !== "inactive") try { rec.stop(); } catch (x) {   } };
    for (const t of strom.getTracks()) t.addEventListener("ended", () => stoppen());
    rec.start();
    seit = Date.now();
    $("#a-pause").classList.toggle("weg", !kannPause());
    OK.zeige("s-aufnahme"); anzeigen();
    clearInterval(uhr); uhr = setInterval(anzeigen, 250);
  }
  function pause() {
    if (!rec || !kannPause()) return;
    if (!pausiert && rec.state === "recording") { rec.pause(); summe += Date.now() - seit; seit = 0; pausiert = true; }
    else if (pausiert && rec.state === "paused") { rec.resume(); seit = Date.now(); pausiert = false; }
    anzeigen();
  }
  function stoppen() {
    if (!rec || rec.state === "inactive") return sichern || Promise.resolve();
    if (!pausiert && seit) summe += Date.now() - seit;
    seit = 0; pausiert = true; clearInterval(uhr);
    sichern = new Promise((ok) => { rec.addEventListener("stop", () => setTimeout(ok, 0)); });
    try { rec.stop(); } catch (x) { fertig(); }
    return sichern;
  }
  async function fertig() {
    const r = rec, dauer = summe, weg = verwerfen;
    rec = null; clearInterval(uhr); stromAus();
    if (!r) return;
    const art = r.mimeType || typ || (teile[0] && teile[0].type) || "audio/mp4";
    const blob = new Blob(teile, { type: art }); teile = [];
    if (weg) { OK.zeige("s-haupt"); listeBauen(); OK.meldung("Aufnahme verworfen."); return; }
    if (!blob.size) { OK.zeige("s-haupt"); listeBauen(); OK.meldung("Die Aufnahme ist leer und wurde nicht gespeichert."); return; }
    const nr = (daten.zaehler || 0) + 1;
    const a = { id: OK.id(), titel: window.spT("Aufnahme") + " " + nr, ts: Date.now() - dauer, dauer: dauer, typ: art, groesse: blob.size };
    try {
      await OK.blobSchreiben("ton-" + a.id, blob);
      daten.zaehler = nr; daten.liste.push(a); await speichern();
      OK.meldung("Gespeichert: " + a.titel + " · " + zeit(dauer));
    } catch (x) { OK.meldung("Speichern fehlgeschlagen: " + (x && x.message || x)); }
    sichern = null;
    OK.zeige("s-haupt"); $("#suche").value = ""; listeBauen();
  }
  async function verwerfenFragen() {
    if (!rec) return;
    const warPause = pausiert; if (!warPause) pause();
    if (await OK.frage("Aufnahme verwerfen?", "Die laufende Aufnahme wird nicht gespeichert.", "Verwerfen", true)) { verwerfen = true; stoppen(); }
    else if (!warPause) pause();
  }

  function spielKnopf() { const l = !$("#d-ton").paused; $("#d-spiel").classList.toggle("laeuft", l); $("#d-spiel").setAttribute("aria-label", l ? "Pause" : "Abspielen"); }
  function spurZeigen(sek) {
    const l = $("#d-lauf"), max = parseFloat(l.max) || 1, s = Math.min(max, Math.max(0, sek));
    if (!ziehen) l.value = String(s);
    l.style.setProperty("--anteil", (100 * (ziehen ? parseFloat(l.value) : s) / max).toFixed(2) + "%");
    $("#d-jetzt").textContent = zeit((ziehen ? parseFloat(l.value) : s) * 1000);
  }
  function tonFrei() {
    const t = $("#d-ton");
    try { t.pause(); } catch (x) {   }
    t.removeAttribute("src"); try { t.load(); } catch (x) {   }
    if (url) { URL.revokeObjectURL(url); url = ""; }
  }
  function kopfZeigen() {
    $("#d-titel").textContent = offen.titel || "Ohne Titel";
    $("#d-stand").textContent = OK.datum(offen.ts, true);
    $("#d-dauer").textContent = zeit(offen.dauer);
  }
  async function oeffnen(id) {
    offen = daten.liste.find((a) => a.id === id); if (!offen) return;
    tonFrei();
    kopfZeigen();
    const l = $("#d-lauf"); l.max = String(Math.max(0.1, (offen.dauer || 0) / 1000)); ziehen = false; spurZeigen(0);
    OK.zeige("s-detail"); spielKnopf();
    try {
      const blob = await OK.blobLesen("ton-" + offen.id);
      if (!blob) { OK.meldung("Ton nicht gefunden."); return; }
      url = URL.createObjectURL(blob); $("#d-ton").src = url;
    } catch (x) { OK.meldung("Ton kann nicht geöffnet werden."); }
  }
  async function spielen() {
    const t = $("#d-ton"); if (!url) return;
    if (t.paused) {
      const max = parseFloat($("#d-lauf").max) || 0;
      if (t.ended || (max && t.currentTime >= max - 0.05)) try { t.currentTime = 0; } catch (x) {   }
      try { await t.play(); } catch (x) { OK.meldung("Abspielen geht nicht: " + (x && x.message || x)); }
    } else t.pause();
    spielKnopf();
  }
  function schliessen() { tonFrei(); offen = null; OK.zeige("s-haupt"); listeBauen(); }

  function umbenennen() {
    if (!offen) return;
    const a = offen;
    OK.blatt('<h2 class="sx-name">Umbenennen</h2><label for="u-name">Titel</label><input id="u-name" maxlength="80" autocomplete="off" spellcheck="false" value="' + esc(a.titel) + '">' +
      '<button class="knopf voll" id="u-ok">Speichern</button><button class="knopf" data-zu>Abbrechen</button>');
    const f = $("#u-name");
    const ok = async () => { const n = f.value.trim(); if (!n) { f.focus(); return; } a.titel = n; await speichern(); OK.blattZu(); if (offen === a) kopfZeigen(); listeBauen(); };
    $("#u-ok").addEventListener("click", ok);
    f.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
    setTimeout(() => { f.focus(); try { f.select(); } catch (x) {   } }, 60);
  }
  async function loeschen() {
    if (!offen) return;
    const a = offen;
    if (!(await OK.frage("Aufnahme löschen?", "„" + esc(a.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
    tonFrei();
    daten.liste = daten.liste.filter((x) => x !== a); await speichern();
    await OK.loesche("ton-" + a.id);
    offen = null; OK.zeige("s-haupt"); listeBauen(); OK.meldung("Gelöscht.");
  }
  function mehr() {
    if (!offen) return;
    OK.blatt('<h2 class="sx-name">Aufnahme</h2>' +
      '<button class="m-zeile" id="m-name"><span>Umbenennen</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-offk3y"><span>Für OFFK3Y kopieren<br><span class="leise klein">wird dort zu Sprachnachrichten (je bis 60 s)</span></span><span class="leise">›</span></button>' +
      '<p class="leise klein" style="margin:14px 0 0">Aufgenommen ' + OK.datum(offen.ts, true) + " · " + zeit(offen.dauer) + " · " + OK.groesse(offen.groesse || 0) + '</p>' +
      '<button class="knopf rot" id="m-weg">Aufnahme löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-name").addEventListener("click", () => { OK.blattZu(); umbenennen(); });
    $("#m-offk3y").addEventListener("click", () => {
      const a = offen;
      if ((a.dauer || 0) > 10 * 60000) { OK.meldung("Höchstens 10 Minuten – diese Aufnahme ist zu lang."); return; }
      OK.perOffkeySenden({ art: "diktat", titel: a.titel || "Aufnahme", daten: { dauer: Math.round(a.dauer || 0) }, ton: OK.blobLesen("ton-" + a.id) }).then((ok) => { if (ok) OK.blattZu(); });
    });
    $("#m-weg").addEventListener("click", () => { OK.blattZu(); loeschen(); });
  }

  function druckMenue(z) {
    const a = daten.liste.find((x) => x.id === z.getAttribute("data-id")); if (!a) return;
    OK.druckMenue(a.titel || window.spT("Aufnahme"), [
      ["Öffnen", () => oeffnen(a.id)],
      ["Umbenennen", () => { offen = a; umbenennen(); }],
      ["Für OFFK3Y kopieren", () => {
        if ((a.dauer || 0) > 10 * 60000) { OK.meldung("Höchstens 10 Minuten – diese Aufnahme ist zu lang."); return; }
        OK.perOffkeySenden({ art: "diktat", titel: a.titel || "Aufnahme", daten: { dauer: Math.round(a.dauer || 0) }, ton: OK.blobLesen("ton-" + a.id) });
      }],
      ["Aufnahme löschen", async () => {
        if (!(await OK.frage("Aufnahme löschen?", "„" + esc(a.titel || window.spT("Ohne Titel")) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
        if (offen === a) { tonFrei(); offen = null; }
        daten.liste = daten.liste.filter((x) => x !== a); await speichern();
        await OK.loesche("ton-" + a.id); listeBauen(); OK.meldung("Gelöscht.");
      }, "rot"],
    ]);
  }

  OK.start(async () => {
    await laden(); listeBauen();
    $("#suche").addEventListener("input", listeBauen);
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) oeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
    $("#aufnehmen").addEventListener("click", starten);
    $("#a-pause").addEventListener("click", pause);
    $("#a-stopp").addEventListener("click", stoppen);
    $("#a-verwerfen").addEventListener("click", verwerfenFragen);
    $("#zurueck").addEventListener("click", schliessen);
    $("#d-mehr").addEventListener("click", mehr);
    $("#d-titel").addEventListener("click", umbenennen);
    $("#d-spiel").addEventListener("click", spielen);
    const t = $("#d-ton"), l = $("#d-lauf");
    t.addEventListener("timeupdate", () => spurZeigen(t.currentTime));
    t.addEventListener("play", spielKnopf);
    t.addEventListener("pause", spielKnopf);
    t.addEventListener("ended", () => { spielKnopf(); spurZeigen(parseFloat(l.max) || 0); });
    l.addEventListener("input", () => { ziehen = true; spurZeigen(parseFloat(l.value)); });
    l.addEventListener("change", () => { const v = parseFloat(l.value) || 0; ziehen = false; try { t.currentTime = v; } catch (x) {   } spurZeigen(v); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { if (rec) stoppen(); try { t.pause(); } catch (x) {   } } });
  });
})();
