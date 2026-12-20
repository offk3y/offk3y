(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const TEL_ARTEN = ["Mobil", "Privat", "Arbeit"];
  const TEL_VCARD = { Mobil: "CELL", Privat: "HOME", Arbeit: "WORK" };
  const OHNE_JAHR = 1604;
  const TAG_MS = 86400000, GEB_TAGE = 30, GEB_ANZAHL = 3, SCAN_MS = 150;
  let kontakte = [], offen = null, form = null, scanUhr = 0, hinweisUhr = 0;
  let ich = null;

  async function laden() { kontakte = await OK.geheimLesen("kontakte", []); ich = await OK.geheimLesen("ich", null); if (ich && "code" in ich) { delete ich.code; await ichSpeichern(); } }
  async function ichSpeichern() { if (ich) await OK.geheimSchreiben("ich", ich); else await OK.loesche("ich"); }
  async function speichern() { await OK.geheimSchreiben("kontakte", kontakte); }
  const zwei = (n) => ("0" + n).slice(-2);
  const leer = () => ({ vorname: "", nachname: "", firma: "", tel: [], mail: [], adresse: { strasse: "", plz: "", ort: "", land: "" }, geburtstag: "", notiz: "" });
  const anzeigename = (k) => [k.vorname, k.nachname].filter((x) => x).join(" ") || k.firma || window.spT("Ohne Namen");
  const sortName = (k) => (k.nachname || k.vorname || k.firma || "").trim();
  function buchstabe(k) {
    const z = sortName(k).normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();
    return /[A-Z]/.test(z) ? z : "#";
  }
  function vergleich(a, b) {
    const ba = buchstabe(a), bb = buchstabe(b);
    if (ba !== bb) return ba === "#" ? 1 : bb === "#" ? -1 : ba < bb ? -1 : 1;
    return sortName(a).localeCompare(sortName(b), "de", { sensitivity: "base" }) || (a.vorname || "").localeCompare(b.vorname || "", "de");
  }
  function heuhaufen(k) {
    const a = k.adresse || {};
    return [k.vorname, k.nachname, k.firma, k.notiz, a.strasse, a.plz, a.ort, a.land, gebText(k.geburtstag)]
      .concat((k.tel || []).map((t) => t.nr + " " + t.nr.replace(/[^0-9+]/g, "")), k.mail || []).join(" ").toLowerCase();
  }

  function gebTeile(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    return m ? { j: +m[1], m: +m[2], t: +m[3] } : null;
  }
  const schaltjahr = (j) => (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0;
  function heute() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function naechsterGeburtstag(s) {
    const g = gebTeile(s); if (!g) return null;
    const h = heute();
    const am = (j) => new Date(j, g.m - 1, g.m === 2 && g.t === 29 && !schaltjahr(j) ? 28 : g.t);
    let d = am(h.getFullYear());
    if (d < h) d = am(h.getFullYear() + 1);
    return { tage: Math.round((d - h) / TAG_MS), alter: g.j !== OHNE_JAHR && g.j < d.getFullYear() ? d.getFullYear() - g.j : 0, datum: d };
  }
  const tageText = (n) => n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen";
  function gebText(s) { const g = gebTeile(s); return g ? zwei(g.t) + "." + zwei(g.m) + "." + (g.j === OHNE_JAHR ? "" : g.j) : ""; }

  const zeile = (k, unter, rechts) => '<button class="zeile" data-id="' + k.id + '"><span class="z-links"><span class="z-name sx-name">' + esc(anzeigename(k)) +
    "</span>" + (unter ? '<span class="z-unter">' + esc(unter) + "</span>" : "") + "</span>" + (rechts ? '<span class="z-rechts">' + esc(rechts) + "</span>" : "") + "</button>";
  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = kontakte.filter((k) => !q || heuhaufen(k).indexOf(q) >= 0).sort(vergleich);
    $("#anzahl").textContent = kontakte.length === 1 ? "1 Kontakt" : kontakte.length + " Kontakte";
    let h = "";
    if (!q) h += ich ? '<button class="zeile ich-zeile" data-id="ich"><span class="z-links"><span class="z-name sx-name">' + esc(anzeigename(ich)) +
      '</span><span class="z-unter">Meine Karte' + (ich.weitergabe ? "" : " · Weitergabe aus") + '</span></span><span class="z-rechts">ICH</span></button>'
      : '<button class="zeile ich-zeile" data-id="ich-neu"><span class="z-links"><span class="z-name">' + window.spT("Meine Karte anlegen") + '</span>' +
      '<span class="z-unter">Name, Nummern und Adresse zum Weitergeben</span></span><span class="z-rechts">ICH</span></button>';
    if (!q) {
      const bald = kontakte.map((k) => ({ k: k, n: naechsterGeburtstag(k.geburtstag) })).filter((x) => x.n && x.n.tage <= GEB_TAGE)
        .sort((a, b) => a.n.tage - b.n.tage || vergleich(a.k, b.k)).slice(0, GEB_ANZAHL);
      if (bald.length) h += '<div class="gruppe">Nächste Geburtstage</div>' + bald.map((x) => zeile(x.k, zwei(x.n.datum.getDate()) + "." + zwei(x.n.datum.getMonth() + 1) + "." +
        (x.n.alter ? " · wird " + x.n.alter : ""), tageText(x.n.tage))).join("");
    }
    let letzter = "";
    for (const k of treffer) {
      const b = buchstabe(k);
      if (b !== letzter) { h += '<div class="gruppe">' + b + "</div>"; letzter = b; }
      h += zeile(k, k.firma && (k.vorname || k.nachname) ? k.firma : ((k.tel || [])[0] || {}).nr || (k.mail || [])[0] || "", "");
    }
    if (!treffer.length) h += '<p class="leer">' + (q ? "Nichts gefunden." :
      "Noch kein Kontakt. Tippe unten rechts auf + .<br><br>Dein Adressbuch bleibt auf diesem Gerät – verschlüsselt, nie hochgeladen.") + "</p>";
    $("#liste").innerHTML = h;
    OK.sx();
  }

  const feld = (titel, wert, extra) => wert ? '<div class="d-feld"><span class="etk">' + esc(titel) + '</span><span class="d-wert' + (extra || "") + '">' + esc(wert) + "</span></div>" : "";
  function ansichtBauen() {
    const k = offen, a = k.adresse || {};
    let h = '<div class="k-kopf">' + (k.ich ? '<span class="etk ich-marke">Meine Karte</span>' : "") + '<h2 class="titel sx-name">' + esc(anzeigename(k)) + "</h2>" + (k.firma && (k.vorname || k.nachname) ? '<p class="k-firma">' + esc(k.firma) + "</p>" : "") + "</div>";
    for (const t of k.tel || []) h += feld(t.art || "Telefon", t.nr, " mono");
    for (const m of k.mail || []) h += feld("E-Mail", m, " d-mail");
    h += feld("Adresse", [a.strasse, [a.plz, a.ort].filter((x) => x).join(" "), a.land].filter((x) => x).join("\n"), " d-text");
    if (k.geburtstag) {
      const n = naechsterGeburtstag(k.geburtstag);
      h += '<div class="d-feld"><span class="etk">Geburtstag</span><span class="d-wert">' + esc(gebText(k.geburtstag)) +
        (n ? ' <span class="leise">· ' + (n.alter ? "wird " + n.alter + " " : "") + tageText(n.tage) + "</span>" : "") + "</span></div>";
    }
    h += feld("Notiz", k.notiz, " d-text");
    if (k.ich && !k.weitergabe) h += '<p class="leise klein ich-aus">Weitergabe ist aus – deine Karte lässt sich nicht als QR-Code zeigen oder kopieren. ' +
      'Einschalten: oben rechts • • • → Weitergabe erlauben.</p>';
    else h += '<div class="k-knopf"><button class="knopf voll" id="k-qr">Als QR-Code zeigen</button><button class="knopf" id="k-senden">Für OFFK3Y kopieren</button></div>';
    $("#k-inhalt").innerHTML = h;
    $("#k-stand").textContent = "Geändert " + OK.datum(k.geaendert);
    if ($("#k-qr")) $("#k-qr").addEventListener("click", qrZeigen);
    if ($("#k-senden")) $("#k-senden").addEventListener("click", senden);
    OK.sx();
  }
  function senden() {
    if (!offen || (offen.ich && !offen.weitergabe)) return;
    const k = offen;
    const a = k.adresse || {};
    OK.perOffkeySenden({ art: "kontakt", titel: anzeigename(k), daten: {
      vorname: k.vorname || "", nachname: k.nachname || "", firma: k.firma || "", tel: (k.tel || []).map((t) => ({ art: t.art || "Telefon", nr: t.nr })), mail: (k.mail || []).slice(),
      adresse: { strasse: a.strasse || "", plz: a.plz || "", ort: a.ort || "", land: a.land || "" }, geburtstag: gebText(k.geburtstag), notiz: k.notiz || "" } });
  }
  function oeffnen(id) {
    offen = id === "ich" ? ich : kontakte.find((k) => k.id === id); if (!offen) return;
    ansichtBauen(); OK.zeige("s-kontakt"); $("#k-inhalt").scrollTop = 0;
  }
  function ansichtZu() { offen = null; $("#k-inhalt").innerHTML = ""; OK.zeige("s-haupt"); listeBauen(); }
  function mehr() {
    if (!offen) return;
    if (offen.ich) { ichMehr(); return; }
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(anzeigename(offen)) + "</h2>" +
      '<button class="m-zeile" id="m-qr"><span>Als QR-Code zeigen</span><span class="leise">›</span></button>' +
      '<p class="leise klein" style="margin:14px 0 0">Angelegt ' + OK.datum(offen.neu, true) + " · Geändert " + OK.datum(offen.geaendert, true) + "</p>" +
      '<button class="knopf voll" id="m-bearbeiten">Kontakt bearbeiten</button><button class="knopf rot" id="m-weg">Kontakt löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-bearbeiten").addEventListener("click", () => { OK.blattZu(); formOeffnen(offen, false); });
    $("#m-qr").addEventListener("click", qrZeigen);
    $("#m-weg").addEventListener("click", async () => {
      const k = offen;
      if (!(await OK.frage("Kontakt löschen?", "„" + esc(anzeigename(k)) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
      kontakte = kontakte.filter((x) => x !== k); await speichern(); ansichtZu(); OK.meldung("Gelöscht.");
    });
  }

  function ichMehr() {
    OK.blatt('<h2 class="sx-name">Meine Karte</h2>' +
      '<button class="m-zeile" id="m-weiter" type="button"><span>Weitergabe erlauben<br><span class="leise klein">QR-Code zeigen und für OFFK3Y kopieren</span></span>' +
      '<span class="schalter' + (ich.weitergabe ? " an" : "") + '"></span></button>' +
      '<button class="knopf voll" id="m-bearbeiten">Karte bearbeiten</button><button class="knopf rot" id="m-leeren">Karte leeren</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-weiter").addEventListener("click", async () => {
      ich.weitergabe = !ich.weitergabe; ich.geaendert = Date.now(); await ichSpeichern();
      $("#m-weiter .schalter").classList.toggle("an", !!ich.weitergabe); ansichtBauen();
      OK.meldung(ich.weitergabe ? "Weitergabe erlaubt." : "Weitergabe aus.");
    });
    $("#m-bearbeiten").addEventListener("click", () => { OK.blattZu(); formOeffnen(ich, false, true); });
    $("#m-leeren").addEventListener("click", async () => {
      if (!(await OK.frage("Karte leeren?", "Alle Angaben auf deiner Karte werden gelöscht. Die Karte selbst bleibt und lässt sich neu ausfüllen.", "Leeren", true))) return;
      ich = null; await ichSpeichern(); ansichtZu(); OK.meldung("Geleert.");
    });
  }

  const vcEsc = (s) => String(s || "").replace(/\r/g, "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  function vcard(k, mitNotiz) {
    const a = k.adresse || {}, z = ["BEGIN:VCARD", "VERSION:3.0"];
    z.push("N:" + [k.nachname, k.vorname, "", "", ""].map(vcEsc).join(";"));
    z.push("FN:" + vcEsc(anzeigename(k)));
    if (k.firma) z.push("ORG:" + vcEsc(k.firma));
    for (const t of k.tel || []) z.push("TEL;TYPE=" + (TEL_VCARD[t.art] || "VOICE") + ":" + vcEsc(t.nr));
    for (const m of k.mail || []) z.push("EMAIL;TYPE=INTERNET:" + vcEsc(m));
    if (a.strasse || a.plz || a.ort || a.land) z.push("ADR;TYPE=HOME:;;" + [a.strasse, a.ort, "", a.plz, a.land].map(vcEsc).join(";"));
    const g = gebTeile(k.geburtstag);
    if (g) z.push(g.j === OHNE_JAHR ? "BDAY;X-APPLE-OMIT-YEAR=" + OHNE_JAHR + ":" + k.geburtstag : "BDAY:" + k.geburtstag);
    if (mitNotiz && k.notiz) z.push("NOTE:" + vcEsc(k.notiz));
    z.push("END:VCARD");
    return z.join("\r\n");
  }
  const utf8Bytes = (s) => s;
  function qrZeigen() {
    if (!offen) return;
    if (offen.ich && !offen.weitergabe) { OK.meldung("Weitergabe ist aus."); return; }
    const qk = offen;
    let text = utf8Bytes(vcard(qk, true)), ohneNotiz = false;
    if (!OK.qrPasst(text, "M")) { text = utf8Bytes(vcard(qk, false)); ohneNotiz = true; }
    if (!OK.qrPasst(text, "M")) { OK.meldung("Zu viele Angaben für einen QR-Code."); return; }
    OK.blatt('<h2 class="sx-name">Als QR-Code</h2><div class="qr-rahmen" id="qr-kontakt"></div><p class="leise klein qr-unter"><span class="i18n-nein">' + esc(anzeigename(offen)) + "</span>" +
      (ohneNotiz ? "<span> · ohne Notiz (zu lang)</span>" : "") + '</p><p class="text">Am anderen Gerät: Adressen → Titel „Adressen“ antippen → „Kontakt per QR einlesen“.</p>' +
      '<button class="knopf" data-zu>Schließen</button>');
    OK.qrFeld($("#qr-kontakt"), text, { stufe: "M" });
  }

  function teilen(s, trenner) {
    const teile = []; let akt = "";
    for (let i = 0; i < s.length; i++) {
      const z = s.charAt(i);
      if (z === "\\" && i + 1 < s.length) { akt += z + s.charAt(i + 1); i++; continue; }
      if (z === trenner) { teile.push(akt); akt = ""; continue; }
      akt += z;
    }
    teile.push(akt);
    return teile;
  }
  const entEsc = (s) => String(s || "").replace(/\\([nN]|[\s\S])/g, (m, z) => (z === "n" || z === "N") ? "\n" : z);
  function qpDecode(s) {
    const b = [];
    for (let i = 0; i < s.length; i++) {
      const hex = s.substr(i + 1, 2);
      if (s.charAt(i) === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) { b.push(parseInt(hex, 16)); i += 2; }
      else for (const x of OK.enc.encode(s.charAt(i))) b.push(x);
    }
    return OK.dec.decode(new Uint8Array(b));
  }
  function datumAusText(s) {
    s = String(s || "").trim();
    let m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(s), j, mo, t;
    if (m) { j = m[1]; mo = m[2]; t = m[3]; }
    else { m = /^--(\d{2})-?(\d{2})/.exec(s); if (!m) return ""; j = String(OHNE_JAHR); mo = m[1]; t = m[2]; }
    return +mo >= 1 && +mo <= 12 && +t >= 1 && +t <= 31 ? j + "-" + mo + "-" + t : "";
  }
  function nameTeilen(k, voll) {
    voll = String(voll || "").trim(); if (!voll || voll === k.firma) return;
    const p = voll.lastIndexOf(" ");
    if (p < 0) k.vorname = voll; else { k.vorname = voll.slice(0, p).trim(); k.nachname = voll.slice(p + 1).trim(); }
  }
  function telArt(typen) {
    if (typen.some((x) => x === "CELL" || x === "MOBILE" || x === "IPHONE")) return "Mobil";
    if (typen.indexOf("WORK") >= 0) return "Arbeit";
    if (typen.indexOf("HOME") >= 0) return "Privat";
    return "Mobil";
  }
  function vcardLesen(t) {
    const zeilen = t.replace(/\r\n|\r/g, "\n").replace(/\n[ \t]/g, "").split("\n");
    const k = leer(); let fn = "", adrDa = false;
    for (let i = 0; i < zeilen.length; i++) {
      const p = zeilen[i].indexOf(":"); if (p < 0) continue;
      const teile = zeilen[i].slice(0, p).split(";");
      let wert = zeilen[i].slice(p + 1), name = teile[0].toUpperCase();
      const punkt = name.lastIndexOf("."); if (punkt >= 0) name = name.slice(punkt + 1);
      const typen = [], params = {};
      for (const pa of teile.slice(1)) {
        const g = pa.indexOf("=");
        if (g < 0) { typen.push(pa.toUpperCase()); continue; }
        const pk = pa.slice(0, g).toUpperCase(), pw = pa.slice(g + 1).replace(/"/g, "").toUpperCase();
        params[pk] = pw;
        if (pk === "TYPE") for (const x of pw.split(",")) typen.push(x);
      }
      if (params.ENCODING === "QUOTED-PRINTABLE" || typen.indexOf("QUOTED-PRINTABLE") >= 0) {
        while (/=$/.test(wert) && i + 1 < zeilen.length) wert = wert.slice(0, -1) + zeilen[++i];
        wert = qpDecode(wert);
      }
      if (name === "N") {
        const c = teilen(wert, ";").map(entEsc);
        k.nachname = (c[0] || "").trim(); k.vorname = [c[1], c[2]].filter((x) => x && x.trim()).join(" ").trim();
      } else if (name === "FN") fn = entEsc(wert).trim();
      else if (name === "ORG") k.firma = entEsc(teilen(wert, ";")[0]).trim();
      else if (name === "TEL") { const nr = entEsc(wert).replace(/^tel:/i, "").trim(); if (nr) k.tel.push({ art: telArt(typen), nr: nr }); }
      else if (name === "EMAIL") { const m = entEsc(wert).replace(/^mailto:/i, "").trim(); if (m) k.mail.push(m); }
      else if (name === "ADR" && !adrDa) {
        const c = teilen(wert, ";").map((x) => entEsc(x).trim());
        k.adresse = { strasse: [c[2], c[1], c[0]].filter((x) => x).join(", "), plz: c[5] || "", ort: c[3] || c[4] || "", land: c[6] || "" };
        adrDa = true;
      } else if (name === "BDAY") k.geburtstag = datumAusText(wert);
      else if (name === "NOTE") k.notiz = entEsc(wert);
    }
    if (!k.vorname && !k.nachname) nameTeilen(k, fn);
    return k;
  }
  function mecardLesen(t) {
    const k = leer();
    for (const f of teilen(t.replace(/^MECARD:/i, ""), ";")) {
      const p = f.indexOf(":"); if (p < 0) continue;
      const key = f.slice(0, p).trim().toUpperCase(), wert = f.slice(p + 1);
      if (key === "N") {
        const c = teilen(wert, ",").map((x) => entEsc(x).trim());
        if (c.length > 1) { k.nachname = c[0]; k.vorname = c[1]; } else nameTeilen(k, c[0]);
      } else if (key === "TEL") { const nr = entEsc(wert).trim(); if (nr) k.tel.push({ art: "Mobil", nr: nr }); }
      else if (key === "EMAIL") { const m = entEsc(wert).trim(); if (m) k.mail.push(m); }
      else if (key === "ADR") {
        const c = teilen(wert, ",").map((x) => entEsc(x).trim());
        k.adresse = c.length >= 7 ? { strasse: [c[2], c[1], c[0]].filter((x) => x).join(", "), plz: c[5], ort: c[3] || c[4], land: c[6] } :
          { strasse: entEsc(wert).trim(), plz: "", ort: "", land: "" };
      } else if (key === "BDAY") k.geburtstag = datumAusText(wert);
      else if (key === "NOTE") k.notiz = entEsc(wert);
      else if (key === "ORG") k.firma = entEsc(wert).trim();
    }
    return k;
  }
  function kontaktAusText(t) {
    t = String(t || "").replace(/^\uFEFF/, "").trim();
    const k = /^BEGIN:VCARD/i.test(t) ? vcardLesen(t) : /^MECARD:/i.test(t) ? mecardLesen(t) : null;
    return k && (k.vorname || k.nachname || k.firma || k.tel.length || k.mail.length) ? k : null;
  }

  function kameraHinweis(text, dauer) {
    const f = $("#k-fehler"); f.textContent = text; f.classList.remove("weg");
    clearTimeout(hinweisUhr); if (dauer) hinweisUhr = setTimeout(() => f.classList.add("weg"), dauer);
  }
  async function scannen() {
    OK.blattZu();
    const kam = $("#kamera"), v = $("#k-video");
    $("#k-fehler").classList.add("weg"); kam.classList.remove("weg");
    try { await OK.kameraAn(v, 1280); } catch (x) { kameraHinweis(OK.kameraFehlerText, 0); return; }
    if (kam.classList.contains("weg")) { OK.kameraAus(); return; }
    clearInterval(scanUhr);
    scanUhr = setInterval(() => {
      const text = OK.qrLesen(v, $("#k-leinwand")); if (!text) return;
      const k = kontaktAusText(text);
      if (!k) { kameraHinweis("Das ist kein Kontakt-QR. Erwartet wird eine vCard oder MECARD.", 2200); return; }
      scanZu(); formOeffnen(k, true);
    }, SCAN_MS);
  }
  function scanZu() {
    clearInterval(scanUhr); scanUhr = 0; clearTimeout(hinweisUhr);
    OK.kameraAus(); $("#kamera").classList.add("weg"); $("#k-fehler").classList.add("weg");
  }

  const OHNE = ' autocomplete="off" autocorrect="off" spellcheck="false"';
  const eingabe = (id, titel, wert, extra) => (titel ? '<label for="' + id + '">' + esc(titel) + "</label>" : "") + '<input id="' + id + '" value="' + esc(wert || "") + '"' + OHNE + (extra || "") + ">";
  const telZeile = (t) => '<div class="f-mehrfach f-tel"><select aria-label="Art">' + TEL_ARTEN.map((a) => '<option value="' + a + '"' + (a === t.art ? " selected" : "") + ">" + a + "</option>").join("") +
    '</select><input type="tel" value="' + esc(t.nr || "") + '" placeholder="Nummer"' + OHNE + '><button class="f-weg" aria-label="Entfernen">×</button></div>';
  const mailZeile = (m) => '<div class="f-mehrfach f-mail"><input type="email" value="' + esc(m || "") + '" placeholder="name@beispiel.de"' + OHNE +
    ' autocapitalize="none"><button class="f-weg" aria-label="Entfernen">×</button></div>';
  function formOeffnen(k, eingelesen, istIch) {
    const d = k ? JSON.parse(JSON.stringify(k)) : leer(), a = d.adresse || {};
    form = { id: k && !eingelesen ? k.id : null, eingelesen: !!eingelesen, ich: !!istIch, weitergabe: !!(istIch && k && k.weitergabe) };
    $("#f-art").textContent = istIch ? "Meine Karte" : eingelesen ? "Eingelesen · bitte prüfen" : k ? "Bearbeiten" : "Neuer Kontakt";
    $("#f-inhalt").innerHTML = (eingelesen ? '<p class="leise klein f-hinweis">Per QR-Code eingelesen. Prüfe die Angaben und tippe auf Sichern.</p>' : "") +
      eingabe("f-vorname", "Vorname", d.vorname, ' autocapitalize="words"') + eingabe("f-nachname", "Nachname", d.nachname, ' autocapitalize="words"') +
      eingabe("f-firma", "Firma", d.firma, ' autocapitalize="words"') +
      '<label>Telefon</label><div id="f-tels">' + (d.tel.length ? d.tel : [{ art: "Mobil", nr: "" }]).map(telZeile).join("") + '</div><button class="etk f-dazu" id="f-tel-dazu">+ Telefonnummer</button>' +
      '<label>E-Mail</label><div id="f-mails">' + (d.mail.length ? d.mail : [""]).map(mailZeile).join("") + '</div><button class="etk f-dazu" id="f-mail-dazu">+ E-Mail</button>' +
      eingabe("f-strasse", "Straße", a.strasse, ' autocapitalize="words"') +
      '<div class="f-plz-ort"><div>' + eingabe("f-plz", "PLZ", a.plz, ' inputmode="numeric"') + "</div><div>" + eingabe("f-ort", "Ort", a.ort, ' autocapitalize="words"') + "</div></div>" +
      eingabe("f-land", "Land", a.land, ' autocapitalize="words"') +
      '<label for="f-geb">Geburtstag</label><input id="f-geb" type="date" value="' + esc(d.geburtstag || "") + '">' +
      (gebTeile(d.geburtstag) && gebTeile(d.geburtstag).j === OHNE_JAHR ? '<p class="leise klein f-hinweis">Jahr unbekannt (als 1604 gespeichert, wird nicht angezeigt).</p>' : "") +
      '<label for="f-notiz">Notiz</label><textarea id="f-notiz" rows="3"' + OHNE + ">" + esc(d.notiz || "") + "</textarea>" +
      (istIch ? '<button class="m-zeile f-weiter" id="f-weiter" type="button"><span>Weitergabe erlauben<br><span class="leise klein">QR-Code zeigen und für OFFK3Y kopieren</span></span>' +
        '<span class="schalter' + (form.weitergabe ? " an" : "") + '"></span></button>' : "") +
      '<button class="knopf voll f-knopf" id="f-sichern2">Sichern</button>';
    if (istIch) $("#f-weiter").addEventListener("click", () => { form.weitergabe = !form.weitergabe; $("#f-weiter .schalter").classList.toggle("an", form.weitergabe); });
    $("#f-tel-dazu").addEventListener("click", () => { $("#f-tels").insertAdjacentHTML("beforeend", telZeile({ art: "Mobil", nr: "" })); $("#f-tels .f-tel:last-child input").focus(); });
    $("#f-mail-dazu").addEventListener("click", () => { $("#f-mails").insertAdjacentHTML("beforeend", mailZeile("")); $("#f-mails .f-mail:last-child input").focus(); });
    $("#f-sichern2").addEventListener("click", sichern);
    form.anfang = eingelesen ? "" : JSON.stringify(formLesen());
    OK.zeige("s-form"); $("#f-inhalt").scrollTop = 0;
    if (!k) setTimeout(() => $("#f-vorname").focus(), 60);
  }
  const wert = (id) => ($("#" + id).value || "").trim();
  function formLesen() {
    return {
      vorname: wert("f-vorname"), nachname: wert("f-nachname"), firma: wert("f-firma"),
      tel: OK.$$("#f-tels .f-tel").map((z) => ({ art: z.querySelector("select").value, nr: z.querySelector("input").value.trim() })).filter((t) => t.nr),
      mail: OK.$$("#f-mails .f-mail input").map((i) => i.value.trim()).filter((m) => m),
      adresse: { strasse: wert("f-strasse"), plz: wert("f-plz"), ort: wert("f-ort"), land: wert("f-land") },
      geburtstag: /^\d{4}-\d{2}-\d{2}$/.test(wert("f-geb")) ? wert("f-geb") : "",
      notiz: $("#f-notiz").value,
      weitergabe: form && form.ich ? !!form.weitergabe : undefined,
    };
  }
  async function sichern() {
    const d = formLesen();
    if (form.ich) {
      if (!d.vorname && !d.nachname && !d.firma) { OK.meldung("Bitte einen Namen oder eine Firma eingeben."); $("#f-vorname").focus(); return; }
      const jetzt0 = Date.now();
      ich = Object.assign(ich || { neu: jetzt0 }, d, { id: "ich", ich: true, geaendert: jetzt0 });
      await ichSpeichern();
      form = null; $("#f-inhalt").innerHTML = ""; $("#suche").value = ""; listeBauen(); oeffnen("ich");
      OK.meldung("Gesichert."); return;
    }
    delete d.weitergabe;
    if (!d.vorname && !d.nachname && !d.firma) { OK.meldung("Bitte einen Namen oder eine Firma eingeben."); $("#f-vorname").focus(); return; }
    const jetzt = Date.now();
    let k = form.id ? kontakte.find((x) => x.id === form.id) : null;
    if (k) { Object.keys(d).forEach((x) => { k[x] = d[x]; }); k.geaendert = jetzt; }
    else { k = d; k.id = OK.id(); k.neu = jetzt; k.geaendert = jetzt; kontakte.push(k); }
    await speichern();
    form = null; $("#f-inhalt").innerHTML = ""; $("#suche").value = ""; listeBauen(); oeffnen(k.id);
    OK.meldung("Gesichert.");
  }
  async function formZu() {
    if (!form) return;
    if (JSON.stringify(formLesen()) !== form.anfang &&
      !(await OK.frage(form.eingelesen ? "Eingelesenen Kontakt verwerfen?" : "Änderungen verwerfen?", "Was hier steht, wird nicht gesichert.", "Verwerfen", true))) return;
    const zurueckZu = form.id; form = null; $("#f-inhalt").innerHTML = "";
    if (zurueckZu === "ich" && ich) oeffnen("ich"); else if (zurueckZu && kontakte.find((x) => x.id === zurueckZu)) oeffnen(zurueckZu); else { OK.zeige("s-haupt"); listeBauen(); }
  }

  function neuWaehlen() {
    OK.blatt('<h2 class="sx-name">Neuer Kontakt</h2>' +
      '<button class="m-zeile" id="m-hand"><span>Von Hand eingeben</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-scan"><span>Per QR-Code einlesen</span><span class="leise">›</span></button>' +
      '<button class="knopf" data-zu>Abbrechen</button>');
    $("#m-hand").addEventListener("click", () => { OK.blattZu(); formOeffnen(null, false); });
    $("#m-scan").addEventListener("click", scannen);
  }
  function menue() {
    OK.blatt('<h2 class="sx-name">Adressen</h2>' +
      '<button class="m-zeile" id="m-scan"><span>Kontakt per QR einlesen</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-hand"><span>Neuer Kontakt</span><span class="leise">›</span></button>' +
      '<p class="leise klein" style="margin:14px 0 0;line-height:1.5">' + kontakte.length + (kontakte.length === 1 ? " Kontakt" : " Kontakte") +
      " · nur auf diesem Gerät, verschlüsselt, nie hochgeladen. Weitergeben nur per QR-Code von Hand.</p>" +
      '<button class="knopf" data-zu>Schließen</button>');
    $("#m-hand").addEventListener("click", () => { OK.blattZu(); formOeffnen(null, false); });
    $("#m-scan").addEventListener("click", scannen);
  }

  function druckMenue(z) {
    const id = z.getAttribute("data-id");
    const k = id === "ich" ? ich : kontakte.find((x) => x.id === id); if (!k) return;
    const darf = !k.ich || !!k.weitergabe;
    OK.druckMenue(k.ich ? window.spT("Meine Karte") : anzeigename(k), [
      ["Öffnen", () => oeffnen(id)],
      k.ich ? null : ["Kontakt bearbeiten", () => formOeffnen(k, false)],
      darf ? ["Als QR-Code zeigen", () => { oeffnen(id); qrZeigen(); }] : null,
      darf ? ["Für OFFK3Y kopieren", () => { const alt = offen; offen = k; senden(); offen = alt; }] : null,
      k.ich ? null : ["Kontakt löschen", async () => {
        if (!(await OK.frage("Kontakt löschen?", "„" + esc(anzeigename(k)) + "“ wird endgültig gelöscht.", "Löschen", true))) return;
        kontakte = kontakte.filter((x) => x !== k); if (offen === k) offen = null;
        await speichern(); listeBauen(); OK.meldung("Gelöscht.");
      }, "rot"],
    ]);
  }

  function ausKarte(o) {
    const T = OK.importText, d = leer(), a = o.adresse && typeof o.adresse === "object" ? o.adresse : {};
    d.vorname = T(o.vorname, 80); d.nachname = T(o.nachname, 80); d.firma = T(o.firma, 120);
    d.tel = (Array.isArray(o.tel) ? o.tel : []).slice(0, 10).filter((t) => t && t.nr).map((t) => ({ art: TEL_ARTEN.indexOf(t.art) >= 0 ? t.art : "Mobil", nr: T(t.nr, 40) }));
    d.mail = (Array.isArray(o.mail) ? o.mail : []).slice(0, 10).map((m) => T(m, 120)).filter((m) => m);
    d.adresse = { strasse: T(a.strasse, 120), plz: T(a.plz, 12), ort: T(a.ort, 80), land: T(a.land, 60) };
    const g = /^(\d{2})\.(\d{2})\.(\d{4})?$/.exec(String(o.geburtstag || "").trim());
    d.geburtstag = g && +g[2] >= 1 && +g[2] <= 12 && +g[1] >= 1 && +g[1] <= 31 ? (g[3] || String(OHNE_JAHR)) + "-" + g[2] + "-" + g[1] : "";
    d.notiz = T(o.notiz, 4000);
    if (!d.vorname && !d.nachname && !d.firma) d.vorname = T(o.titel, 80) || window.spT("Ohne Namen");
    return d;
  }
  OK.ausOffkey({
    arten: ["kontakt"],
    vorschau: (o) => {
      const d = ausKarte(o), a = d.adresse;
      const z = [].concat(d.firma && (d.vorname || d.nachname) ? [d.firma] : [], d.tel.map((t) => t.art + ": " + t.nr), d.mail,
        [a.strasse, [a.plz, a.ort].filter((x) => x).join(" "), a.land].filter((x) => x), d.geburtstag ? ["Geburtstag: " + gebText(d.geburtstag)] : []);
      return '<p class="text"><b class="i18n-nein">' + esc(anzeigename(d)) + "</b>" + z.map((x) => "<br>" + esc(x)).join("") + "</p>" + (d.notiz ? '<p class="text leise">' + esc(d.notiz).slice(0, 600) + "</p>" : "");
    },
    uebernehmen: async (o) => {
      const k = ausKarte(o), jetzt = Date.now();
      k.id = OK.id(); k.neu = jetzt; k.geaendert = jetzt; kontakte.push(k);
      await speichern(); listeBauen(); oeffnen(k.id);
    },
  });

  OK.start(async () => {
    await laden(); listeBauen();
    $("#suche").addEventListener("input", listeBauen);
    $("#liste").addEventListener("click", (e) => {
      const z = e.target.closest(".zeile"); if (!z) return;
      const id = z.getAttribute("data-id");
      if (id === "ich-neu") formOeffnen(null, false, true); else oeffnen(id);
    });
    OK.gedrueckt($("#liste"), ".zeile[data-id]:not([data-id='ich-neu'])", druckMenue);
    $("#neu").addEventListener("click", neuWaehlen);
    OK.ausOffkeySymbol($("#neu"));
    $("#titel-knopf").addEventListener("click", menue);
    $("#k-zurueck").addEventListener("click", ansichtZu);
    $("#k-mehr").addEventListener("click", mehr);
    $("#f-zurueck").addEventListener("click", formZu);
    $("#f-sichern").addEventListener("click", sichern);
    $("#f-inhalt").addEventListener("click", (e) => { const w = e.target.closest(".f-weg"); if (w) w.parentNode.parentNode.removeChild(w.parentNode); });
    $("#k-zu").addEventListener("click", scanZu);
    document.addEventListener("visibilitychange", () => { if (document.hidden) scanZu(); });
  });
})();
