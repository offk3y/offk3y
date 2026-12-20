(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const MAX_ZIFFERN = 15;
  let verlauf = [];
  let zeilen = [];
  let eingabe = "0";
  let opJetzt = null;
  let fertig = null;
  let frisch = true;
  let offenId = null;
  const istZw = (z) => !!z && z.op === "=";
  const letzte = () => zeilen[zeilen.length - 1];
  const kopie = (L) => L.map((z) => ({ op: z.op, wert: z.wert, text: z.text }));

  const rund = (x) => (isFinite(x) ? Number(x.toPrecision(12)) : x);
  const zahl = (t) => parseFloat(String(t).replace(/\./g, "").replace(",", "."));
  function schoen(x) {
    if (typeof x !== "number" || !isFinite(x)) return "Fehler";
    const a = Math.abs(x);
    if (a !== 0 && (a >= 1e15 || a < 1e-9)) return x.toExponential(6).replace(".", ",");
    return x.toLocaleString("de-DE", { maximumFractionDigits: 10 });
  }
  function eingabeSchoen(t) {
    const neg = t.charAt(0) === "-", roh = neg ? t.slice(1) : t, teile = roh.split(",");
    const ganz = teile[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? "−" : "") + ganz + (teile.length > 1 ? "," + teile[1] : "");
  }
  function ausrechnen(liste) {
    let summen = [];
    for (const z of liste) {
      if (z.op === "=") { summen = [summen.reduce((a, b) => a + b, 0)]; continue; }
      if (!summen.length || z.op === "+" || z.op === "−" || z.op === null) summen.push(z.op === "−" ? -z.wert : z.wert);
      else if (z.op === "×") summen[summen.length - 1] = summen[summen.length - 1] * z.wert;
      else if (z.op === "÷") summen[summen.length - 1] = z.wert === 0 ? NaN : summen[summen.length - 1] / z.wert;
    }
    return rund(summen.reduce((a, b) => a + b, 0));
  }

  function streifenHtml(liste, ergebnis, offen) {
    let h = '<div class="s-platz"></div>';
    liste.forEach((z) => { h += istZw(z) ? '<div class="s-strich zw"></div><div class="s-zeile zwischen"><span class="s-wert">' + esc(z.text) + '</span><span class="s-op">=</span></div>'
      : '<div class="s-zeile"><span class="s-wert">' + esc(z.text) + '</span><span class="s-op">' + (z.op || "") + "</span></div>"; });
    if (offen) h += '<div class="s-zeile offen"><span class="s-wert">' + esc(offen.text) + '</span><span class="s-op">' + (offen.op || "") + "</span></div>";
    if (ergebnis !== undefined) h += '<div class="s-strich"></div><div class="s-zeile ergebnis"><span class="s-wert">' + esc(schoen(ergebnis)) + '</span><span class="s-op">=</span></div>';
    return h;
  }
  function malen() {
    const s = $("#streifen");
    if (fertig) s.innerHTML = streifenHtml(fertig.zeilen, fertig.ergebnis);
    else s.innerHTML = streifenHtml(zeilen);
    s.scrollTop = s.scrollHeight;
    const zw = !fertig && frisch && !opJetzt && istZw(letzte());
    const a = $("#anzeige"), text = fertig ? schoen(fertig.ergebnis) : zw ? schoen(letzte().wert) : eingabeSchoen(eingabe);
    a.textContent = text; a.classList.toggle("lang", text.length > 11); a.classList.toggle("ergebnis", !!fertig || zw);
    $("#kopieren").classList.toggle("weg", !fertig);
    $("#fertig").classList.toggle("weg", !!fertig || !(zeilen.length || !frisch));
    for (const b of OK.$$(".t-op")) b.classList.toggle("an", !fertig && frisch && zeilen.length > 0 && b.getAttribute("data-t") === opJetzt);
    $("[data-t='C']").textContent = !fertig && !frisch ? "CE" : "C";
  }

  function neuAnfangen() { zeilen = []; eingabe = "0"; opJetzt = null; fertig = null; frisch = true; offenId = null; }
  function weiterMit(r) {
    neuAnfangen(); prozentOffen = false;
    zeilen = kopie(r.zeilen);
    if (!istZw(letzte())) zeilen.push({ op: "=", wert: r.ergebnis, text: schoen(r.ergebnis) });
    offenId = r.id;
  }
  function ziffer(t) {
    if (fertig) neuAnfangen();
    if (frisch && !opJetzt && istZw(letzte())) opJetzt = "+";
    if (frisch) { eingabe = t === "," ? "0," : t; frisch = false; return; }
    if (t === "," && eingabe.indexOf(",") >= 0) return;
    if (eingabe.replace(/[^0-9]/g, "").length >= MAX_ZIFFERN) return;
    eingabe = eingabe === "0" && t !== "," ? t : eingabe + t;
  }
  function zeileAbschliessen() {
    const wert = zahl(eingabe);
    zeilen.push({ op: zeilen.length ? opJetzt : null, wert, text: eingabeSchoen(eingabe) });
  }
  function rechenzeichen(op) {
    if (fertig) { const r = fertig; if (isFinite(r.ergebnis) && verlauf.indexOf(r) >= 0) weiterMit(r); else { const e = r.ergebnis; neuAnfangen(); zeilen.push({ op: null, wert: e, text: schoen(e) }); } opJetzt = op; return; }
    if (frisch && zeilen.length) { opJetzt = op; return; }
    zeileAbschliessen(); opJetzt = op; eingabe = "0"; frisch = true;
  }
  function gleich() {
    if (fertig || !zeilen.length) return;
    if (!frisch) zeileAbschliessen();
    else if (!opJetzt && istZw(letzte())) return;
    const e = ausrechnen(zeilen);
    zeilen.push({ op: "=", wert: e, text: schoen(e) });
    eingabe = "0"; frisch = true; opJetzt = null;
  }
  async function rechnungFertig() {
    if (fertig) return;
    if (prozentOffen) { prozentOffen = false; frisch = true; opJetzt = null; }
    if (!frisch) zeileAbschliessen();
    while (istZw(letzte())) zeilen.pop();
    if (!zeilen.length) { neuAnfangen(); malen(); return; }
    const ergebnis = ausrechnen(zeilen), z = kopie(zeilen);
    let r = offenId ? verlauf.find((x) => x.id === offenId) : null;
    if (!isFinite(ergebnis)) r = { id: OK.id(), zeit: Date.now(), titel: "", zeilen: z, ergebnis };
    else if (r) { r.zeilen = z; r.ergebnis = ergebnis; r.geaendert = Date.now(); verlauf = [r].concat(verlauf.filter((x) => x !== r)); }
    else { r = { id: OK.id(), zeit: Date.now(), titel: "", zeilen: z, ergebnis }; verlauf.unshift(r); }
    zeilen = []; eingabe = "0"; opJetzt = null; frisch = true; offenId = null; fertig = r;
    if (isFinite(ergebnis)) await OK.geheimSchreiben("verlauf", verlauf);
    entwurfMerken(true); malen();
    OK.meldung(isFinite(ergebnis) ? "Im Verlauf ✓" : "Fehler – nicht gespeichert");
  }
  let entwurfUhr = 0;
  function entwurfMerken(sofort) {
    clearTimeout(entwurfUhr);
    const tun = () => OK.geheimSchreiben("entwurf", fertig || (!zeilen.length && frisch) ? null : { zeilen, eingabe, opJetzt, frisch, offenId, prozentOffen }).catch(() => {});
    if (sofort) tun(); else entwurfUhr = setTimeout(tun, 250);
  }
  function prozent() {
    if (fertig) return;
    const p = zahl(eingabe);
    let wert = p / 100;
    if (zeilen.length && (opJetzt === "+" || opJetzt === "−")) wert = ausrechnen(zeilen) * p / 100;
    zeilen.push({ op: zeilen.length ? opJetzt : null, wert: rund(wert), text: eingabeSchoen(eingabe) + " %" });
    eingabe = "0"; frisch = true; opJetzt = null; prozentOffen = true;
  }
  let prozentOffen = false;
  function taste(t) {
    if (/^[0-9]$/.test(t) || t === ",") { if (prozentOffen) return; ziffer(t); }
    else if (t === "+" || t === "−" || t === "×" || t === "÷") { if (prozentOffen) { prozentOffen = false; opJetzt = t; frisch = true; } else rechenzeichen(t); }
    else if (t === "=") { if (prozentOffen) { prozentOffen = false; frisch = true; opJetzt = null; } gleich(); }
    else if (t === "%") { if (!prozentOffen) prozent(); }
    else if (t === "±") { if (fertig || prozentOffen) return; if (eingabe !== "0") eingabe = eingabe.charAt(0) === "-" ? eingabe.slice(1) : "-" + eingabe; frisch = false; }
    else if (t === "⌫") { if (fertig || prozentOffen || frisch) return; eingabe = eingabe.length > 1 && !(eingabe.length === 2 && eingabe.charAt(0) === "-") ? eingabe.slice(0, -1) : "0"; if (eingabe === "0") frisch = true; }
    else if (t === "C") { if (!fertig && !frisch) { eingabe = "0"; frisch = true; } else { neuAnfangen(); prozentOffen = false; } }
    malen(); entwurfMerken();
  }



  function senden(r) {
    return OK.perOffkeySenden({ art: "rechnung", titel: r.titel || "", daten: { zeilen: r.zeilen.map((z) => [z.op || "", String(z.text)]), ergebnis: schoen(r.ergebnis) } });
  }

  function verlaufBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = verlauf.filter((r) => !q || (r.titel + " " + r.zeilen.map((z) => z.text).join(" ") + " " + schoen(r.ergebnis)).toLowerCase().indexOf(q) >= 0);
    $("#anzahl").textContent = verlauf.length === 1 ? "1 Rechnung" : verlauf.length + " Rechnungen";
    $("#liste").innerHTML = treffer.length ? treffer.map((r) => '<button class="zeile" data-id="' + r.id + '"><span class="z-links"><span class="z-name sx-name">' +
      esc(r.titel || window.spT(OK.datum(r.zeit, true))) + '</span><span class="z-unter">' + esc(r.zeilen.map((z, i) => (i ? z.op + " " : "") + z.text).join(" ")) + '</span></span><span class="z-ergebnis">= ' +
      esc(schoen(r.ergebnis)) + "</span></button>").join("")
      : '<p class="leer">' + (q ? "Nichts gefunden." : "Noch keine Rechnung. Jede Rechnung mit „=“ landet hier – verschlüsselt, nie online.") + "</p>";
    OK.sx();
  }
  function rechnungZeigen(id) {
    const r = verlauf.find((x) => x.id === id); if (!r) return;
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(r.titel || window.spT("Rechnung")) + '</h2><p class="leise klein" style="margin:-8px 0 12px">' + OK.datum(r.zeit, true) + "</p>" +
      '<div class="b-streifen">' + streifenHtml(r.zeilen, r.ergebnis) + "</div>" +
      '<label for="r-titel">Name</label><input id="r-titel" maxlength="60" autocomplete="off" spellcheck="false" placeholder="z. B. Einkauf Baumarkt" value="' + esc(r.titel) + '">' +
      '<button class="knopf voll" id="r-senden">Für OFFK3Y kopieren</button><button class="knopf" id="r-weiter">Weiterrechnen</button>' +
      '<button class="knopf rot" id="r-weg">Löschen</button>' +
      '<button class="knopf" data-zu>Schließen</button>', async () => {
      const t = ($("#r-titel") ? $("#r-titel").value : r.titel).trim().slice(0, 60);
      if (t !== r.titel) { r.titel = t; await OK.geheimSchreiben("verlauf", verlauf); verlaufBauen(); }
    });
    const titelMerken = () => { r.titel = ($("#r-titel").value || "").trim().slice(0, 60); };
    $("#r-titel").addEventListener("input", titelMerken);
    $("#r-senden").addEventListener("click", () => { titelMerken(); senden(r); OK.geheimSchreiben("verlauf", verlauf); });
    $("#r-weiter").addEventListener("click", async () => {
      titelMerken(); await OK.geheimSchreiben("verlauf", verlauf);
      weiterMit(r);
      OK.blattZu(); OK.zeige("s-haupt"); malen(); entwurfMerken(true);
    });
    $("#r-weg").addEventListener("click", async () => {
      OK.blattZu();
      if (!(await OK.frage("Rechnung löschen?", "Die Rechnung „" + esc(r.titel || OK.datum(r.zeit, true)) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
      verlauf = verlauf.filter((x) => x !== r); if (fertig === r) neuAnfangen();
      await OK.geheimSchreiben("verlauf", verlauf); verlaufBauen(); malen();
    });
  }

  function druckMenue(z) {
    const r = verlauf.find((x) => x.id === z.getAttribute("data-id")); if (!r) return;
    OK.druckMenue(r.titel || window.spT(OK.datum(r.zeit, true)), [
      ["Ansehen", () => rechnungZeigen(r.id)],
      ["Für OFFK3Y kopieren", () => senden(r)],
      ["Löschen", async () => {
        if (!(await OK.frage("Rechnung löschen?", "Die Rechnung „" + esc(r.titel || OK.datum(r.zeit, true)) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
        verlauf = verlauf.filter((x) => x !== r); if (fertig === r) neuAnfangen();
        await OK.geheimSchreiben("verlauf", verlauf); verlaufBauen(); malen();
      }, "rot"],
    ]);
  }

  const OPS = { "+": 1, "−": 1, "×": 1, "÷": 1, "=": 1 };
  function ausKarte(o) {
    const zs = (Array.isArray(o.zeilen) ? o.zeilen : []).slice(0, 200).map((z, i) => {
      const op = Array.isArray(z) && OPS[z[0]] && i > 0 ? z[0] : null, text = OK.importText(Array.isArray(z) ? z[1] : "", 40);
      return { op, wert: zahl(text.replace(/−/g, "-")), text };
    }).filter((z) => istZw(z) || isFinite(z.wert));
    zs.forEach((z, i) => { if (istZw(z)) { z.wert = ausrechnen(zs.slice(0, i)); z.text = schoen(z.wert); } });
    while (istZw(zs[zs.length - 1])) zs.pop();
    if (!zs.length) throw new Error("Die Rechnung ist leer oder beschädigt.");
    return { id: OK.id(), zeit: Date.now(), titel: OK.importText(o.titel, 80), zeilen: zs, ergebnis: ausrechnen(zs) };
  }
  OK.ausOffkey({
    arten: ["rechnung"],
    vorschau: (o) => {
      let r; try { r = ausKarte(o); } catch (x) { return '<p class="text">' + esc(x.message) + "</p>"; }
      return (r.titel ? '<p class="text"><b class="i18n-nein">' + esc(r.titel) + "</b></p>" : "") + '<div class="streifen" style="max-height:44vh;overflow:auto">' + streifenHtml(r.zeilen, r.ergebnis) + "</div>";
    },
    uebernehmen: async (o) => {
      const r = ausKarte(o);
      verlauf.unshift(r); await OK.geheimSchreiben("verlauf", verlauf);
      $("#suche").value = ""; verlaufBauen(); OK.zeige("s-verlauf"); rechnungZeigen(r.id);
    },
  });

  OK.start(async () => {
    verlauf = await OK.geheimLesen("verlauf", []);
    OK.ausOffkeySymbol($("#s-verlauf"));
    neuAnfangen();
    const ent = await OK.geheimLesen("entwurf", null);
    if (ent && Array.isArray(ent.zeilen)) { zeilen = kopie(ent.zeilen); eingabe = String(ent.eingabe || "0"); opJetzt = ent.opJetzt || null; frisch = ent.frisch !== false; offenId = ent.offenId || null; prozentOffen = !!ent.prozentOffen; }
    malen();
    $("#fertig").addEventListener("click", () => { rechnungFertig(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) entwurfMerken(true); });
    $("#tasten").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (b) taste(b.getAttribute("data-t")); });
    $("#kopieren").addEventListener("click", () => { if (fertig) senden(fertig); });
    $("#zum-verlauf").addEventListener("click", () => { $("#suche").value = ""; verlaufBauen(); OK.zeige("s-verlauf"); });
    $("#verlauf-zu").addEventListener("click", () => { OK.zeige("s-haupt"); malen(); });
    $("#suche").addEventListener("input", verlaufBauen);
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) rechnungZeigen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
  });
})();
