(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const NETZE = ["Bitcoin", "Ethereum", "Solana", "Sonstige"];
  const ANZAHLEN = [12, 18, 24];
  const ANZAHLEN_BIP39 = [12, 15, 18, 21, 24];
  const ZEIGE_SEKUNDEN = 15;

  let wallets = [], buch = [];
  const laden = async () => { wallets = await OK.geheimLesen("wallets", []); buch = await OK.geheimLesen("adressbuch", []); };
  const walletsSichern = () => OK.geheimSchreiben("wallets", wallets);
  const buchSichern = () => OK.geheimSchreiben("adressbuch", buch);
  const netzOptionen = (w) => NETZE.map((n) => '<option value="' + n + '"' + (n === w ? " selected" : "") + ">" + n + "</option>").join("");

  const SCHEMA = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana" };
  function adresseSauber(roh) {
    let a = String(roh || "").replace(/\s+/g, ""), netz = null;
    const m = /^([a-z]+):(\/\/)?/i.exec(a);
    if (m && SCHEMA[m[1].toLowerCase()]) { netz = SCHEMA[m[1].toLowerCase()]; a = a.slice(m[0].length); }
    a = a.split("?")[0];
    if (netz === "Ethereum") { a = a.replace(/^pay-/i, ""); a = a.split("@")[0].split("/")[0]; }
    return { adresse: a, netz: netz };
  }
  function formatHinweis(netz, a) {
    if (!a) return { gut: null, text: "" };
    if (netz === "Bitcoin") {
      const gut = /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a) || /^bc1[ac-hj-np-z02-9]{11,71}$/.test(a) || /^BC1[AC-HJ-NP-Z02-9]{11,71}$/.test(a);
      return gut ? { gut: true, text: "Format passt zu Bitcoin." } : { gut: false, text: "Ungewöhnlich für Bitcoin (beginnt mit 1, 3 oder bc1). Bitte genau prüfen." };
    }
    if (netz === "Ethereum") {
      return /^0x[0-9a-fA-F]{40}$/.test(a) ? { gut: true, text: "Format passt zu Ethereum." }
        : { gut: false, text: "Ungewöhnlich für Ethereum (0x und 40 Zeichen 0–9/a–f). Bitte genau prüfen." };
    }
    if (netz === "Solana") {
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a) ? { gut: true, text: "Format passt zu Solana." }
        : { gut: false, text: "Ungewöhnlich für Solana (32–44 Zeichen). Bitte genau prüfen." };
    }
    return { gut: null, text: "" };
  }
  function nameEinpassen(el, h, breite) {
    if (!el) return;
    const lang = Math.max.apply(null, String(el.textContent || "").split(/\s+/).map((x) => x.length));
    const passt = Math.floor(breite / (lang * 1.2));
    if (passt >= h) return;
    if (passt >= 10) el.style.setProperty("--sx-h", passt + "px");
    else { el.classList.remove("sx-name"); el.classList.add("k-name-text"); }
  }
  const hinweisHtml = (h) => h.text ? '<span class="' + (h.gut ? "k-gut" : "k-warn") + '">' + esc(h.text) + "</span>" : "";
  const gruppiert = (a) => { const g = []; for (let i = 0; i < a.length; i += 4) g.push(esc(a.slice(i, i + 4))); return g.join(" "); };
  const kurz = (a) => a.length > 16 ? a.slice(0, 8) + " … " + a.slice(-6) : a;

  let scanAn = false, scanUhr = 0, scanFertig = null, scanTeil = null;
  async function scannen(fertig, opt) {
    opt = opt || {};
    scanFertig = fertig; scanTeil = opt.teil || null; scanAn = true;
    $("#k-titel").textContent = opt.titel || "Adresse scannen";
    $("#k-stand").textContent = opt.text || "QR-Code der Adresse ins Bild halten";
    $("#kamera-box").classList.remove("weg"); $("#k-fehler").classList.add("weg");
    try { await OK.kameraAn($("#video"), 1280); }
    catch (x) { const f = $("#k-fehler"); f.textContent = OK.kameraFehlerText; f.classList.remove("weg"); return; }
    if (scanAn) scanRunde();
  }
  function scanRunde() {
    if (!scanAn) return;
    const t = OK.qrLesen($("#video"), $("#k-leinwand"));
    if (t && scanTeil) {
      const r = scanTeil(t);
      if (r.fertig !== undefined) { const f = scanFertig; scanZu(); if (f) f(r.fertig); return; }
      $("#k-stand").textContent = r.text;
    } else if (t) { const f = scanFertig; scanZu(); if (f) f(adresseSauber(t)); return; }
    scanUhr = setTimeout(scanRunde, 220);
  }
  function scanZu() { scanAn = false; scanFertig = null; scanTeil = null; clearTimeout(scanUhr); OK.kameraAus(); $("#kamera-box").classList.add("weg"); }

  function listeBauen() {
    const l = wallets.slice().sort((a, b) => a.name.localeCompare(b.name, "de"));
    $("#liste").innerHTML = l.length
      ? '<div class="gruppe">Wallets · ' + l.length + "</div>" + l.map((w) => '<button class="zeile" data-id="' + w.id + '"><span class="z-links"><span class="z-name sx-name">' +
        esc(w.name) + '</span><span class="z-unter">' + (istBtc(w) ? esc(kurz(w.btc.adr)) : w.adressen.length ? esc(kurz(w.adressen[0])) : window.spT("Keine Adresse")) + '</span></span><span class="z-rechts">' +
        esc(w.netz) + "</span></button>").join("")
      : '<p class="leer">Noch keine Wallet. Tippe unten rechts auf + .<br><br>Wörter und Adressen bleiben auf diesem Gerät – verschlüsselt, nie online.</p>';
    OK.$$("#liste .z-name").forEach((e) => nameEinpassen(e, 12, 250));
    OK.sx();
  }
  function info() {
    OK.blatt('<h2 class="sx-name">Wallet</h2>' +
      '<p class="text">Dieses Gerät speichert deine Wörter offline und verschlüsselt. Mit einer Bitcoin-Wallet kannst du hier auch empfangen und Zahlungen unterschreiben: ' +
      "Der Kurier bereitet sie vor und schickt sie ab – deine Wörter verlassen dieses Gerät nie.</p>" +
      '<p class="text">Bewahre zusätzlich eine Papier- oder Metall-Sicherung deiner Wörter auf – geht das Gerät verloren, ist sonst alles weg.</p>' +
      '<p class="text leise">Bitcoin-Wallets prüft die App mit der offiziellen Wortliste (Standard BIP39 – jede andere Bitcoin-Wallet kann sie wiederherstellen). ' +
      "Bei anderen Wallets werden die Wörter nicht abgeglichen und Adressen nur grob geprüft. Prüfe jedes Wort und jede Adresse selbst.</p>" +
      '<button class="knopf" data-zu>Schließen</button>');
  }
  function walletDruck(z) {
    const w = wallets.find((x) => x.id === z.getAttribute("data-id")); if (!w) return;
    OK.druckMenue(w.name, [
      ["Öffnen", () => walletOeffnen(w.id)],
      ["Wallet bearbeiten", () => { walletOeffnen(w.id); if (istBtc(w)) btcBearbeiten(w); else editOeffnen(w); }],
    ]);
  }
  function empfaengerDruck(z) {
    const e = buch.find((x) => x.id === z.getAttribute("data-id")); if (!e) return;
    OK.druckMenue(e.name, [
      ["Empfänger bearbeiten", () => eintragNeu(e)],
      ["Empfänger löschen", async () => {
        if (!(await OK.frage("Empfänger löschen?", "„" + esc(e.name) + "“ wird aus dem Adressbuch gelöscht.", "Löschen", true))) return;
        buch = buch.filter((x) => x !== e); await buchSichern(); buchBauen();
      }, "rot"],
    ]);
  }
  function ausKarte(o) {
    const r = adresseSauber(OK.importText(o.adresse, 200));
    if (!r.adresse || !/^[A-Za-z0-9]{20,120}$/.test(r.adresse)) throw new Error("Die Adresse fehlt oder ist beschädigt.");
    return { adresse: r.adresse, netz: o.netz === "Bitcoin" ? "Bitcoin" : (r.netz || "Bitcoin"), betrag: OK.importText(o.betrag, 40), notiz: OK.importText(o.notiz, 300) };
  }
  OK.ausOffkey({
    arten: ["krypto"],
    vorschau: (o) => {
      let x; try { x = ausKarte(o); } catch (e) { return '<p class="text">' + esc(e.message) + "</p>"; }
      return '<p class="text">Zahlungsanforderung' + (x.betrag ? ": <b>" + esc(x.betrag) + "</b>" : "") + " · " + esc(x.netz) + "</p>" +
        '<p class="text" style="word-break:break-all;font-family:ui-monospace,Menlo,monospace">' + esc(x.adresse) + "</p>" + (x.notiz ? '<p class="text leise">' + esc(x.notiz) + "</p>" : "") +
        '<p class="text leise">Wird nur als <b>Empfänger</b> ins Adressbuch übernommen – bezahlt wird dabei nichts. Gleiche die Adresse mit dem Absender ab.</p>';
    },
    uebernehmen: async (o) => {
      const x = ausKarte(o);
      eintragNeu(null);
      $("#bn-netz").value = x.netz; $("#bn-adr").value = x.adresse;
      $("#bn-adr").dispatchEvent(new Event("change"));
      if (x.notiz) { $("#bn-name").classList.add("i18n-nein"); $("#bn-name").placeholder = x.notiz.slice(0, 40); }
      return false;
    },
  });

  let offen = null, zeigeUhr = 0, zeigeRest = 0;
  function walletOeffnen(id) {
    offen = wallets.find((w) => w.id === id); if (!offen) return;
    walletBauen(); OK.zeige("s-wallet"); $("#w-inhalt").scrollTop = 0;
  }
  function walletBauen() {
    const w = offen; if (!w) return;
    woerterVerbergen(true);
    $("#w-netz").textContent = w.netz;
    const feld = (titel, wert) => wert ? '<div class="gruppe">' + titel + '</div><p class="text k-wert">' + esc(wert) + "</p>" : "";
    const anzahl = w.woerter.filter((x) => x).length;
    const btc = istBtc(w);
    const oben = btc
      ? '<div class="k-aktionen">' +
        aktion("w-empfangen", "Empfangen", "Adresse Nr. " + (w.btc.empf + 1) + " · " + kurz(w.btc.adr)) +
        aktion("w-zahlen", "Zahlung unterschreiben", "Zahlungsauftrag aus dem Kurier scannen") +
        aktion("w-bitte", "Bitte zahl mir", "Zahlungsanforderung mit Betrag") +
        aktion("w-konto", "Konto-Code für den Kurier", "Nur zum Ansehen – damit kann niemand Geld bewegen") + "</div>" +
        (w.adressen.length ? '<div class="gruppe">Früher eingetragen</div>' + w.adressen.map((a) => '<p class="k-adresse">' + gruppiert(a) + "</p>").join("") : "")
      : (w.adressen.length ? w.adressen.map((a, i) => '<div class="gruppe">Empfangsadresse' + (w.adressen.length > 1 ? " " + (i + 1) : "") + "</div>" +
        '<div class="k-qr" data-qr="' + esc(a) + '"></div><p class="k-adresse">' + gruppiert(a) + '</p><p class="k-hinweis k-mitte">' + hinweisHtml(formatHinweis(w.netz, a)) + "</p>").join("") +
        '<p class="k-hinweis k-feld">Zum Empfangen nur diesen Code zeigen – nie die Wörter.</p>'
        : '<div class="gruppe">Empfangsadresse</div><p class="text leise">Keine Adresse eingetragen.</p>') +
        (w.netz === "Bitcoin" && anzahl ? '<div class="k-aktionen">' + aktion("w-einrichten", "Für Bitcoin-Zahlungen einrichten", "Mit diesen Wörtern empfangen und bezahlen") + "</div>" : "");
    $("#w-inhalt").innerHTML = '<div class="k-feld"><h2 class="titel sx-name k-name">' + esc(w.name) + "</h2></div>" + oben +
      '<div class="gruppe">Seed-Wörter' + (anzahl ? " · " + w.woerter.length : "") + "</div>" +
      (anzahl ? '<div id="w-woerter-box"></div>' : '<p class="text leise">Keine Wörter gespeichert.</p>') +
      (btc && w.btc.mitPassphrase ? feld("Passphrase", window.spT("Diese Wallet hat eine Passphrase. Sie ist nirgends gespeichert – du gibst sie bei jeder Zahlung ein.")) : "") +
      feld("Passphrase-Hinweis", w.passHinweis) + feld("Hardware-Wallet", w.hardware) + feld("Notiz", w.notiz) +
      (btc ? '<p class="leise klein k-feld k-unterste">Bitcoin-Konto ' + esc(w.btc.pfad) + " · Fingerabdruck " + esc(w.btc.fp) + "</p>" : "") +
      '<p class="leise klein k-feld' + (btc ? "" : " k-unterste") + '">Angelegt ' + OK.datum(w.neu, true) + " · geändert " + OK.datum(w.geaendert, true) + "</p>";
    if (anzahl) woerterVerbergen(false);
    nameEinpassen($("#w-inhalt .k-name"), 20, 335);
    OK.sx();
  }
  function woerterVerbergen(nurUhr) {
    clearInterval(zeigeUhr); zeigeUhr = 0;
    if (nurUhr) return;
    const box = $("#w-woerter-box"); if (!box) return;
    box.innerHTML = '<button id="w-woerter" class="k-verdeckt"><span>Verborgen</span><span class="leise">Antippen zum Zeigen · ' + ZEIGE_SEKUNDEN + " s</span></button>";
    $("#w-woerter").addEventListener("click", woerterZeigen);
  }
  function woerterZeigen() {
    const w = offen, box = $("#w-woerter-box"); if (!w || !box) return;
    const n = w.woerter.length;
    box.innerHTML = '<div class="k-raster k-raster-' + n + '" id="w-raster">' + w.woerter.map((x, i) => '<div class="k-wort"><span class="k-nr">' + (i + 1) +
      '</span><span class="k-w">' + esc(x || "–") + "</span></div>").join("") + "</div>" +
      '<div class="k-zeige-leiste"><span class="etk" id="w-rest"></span><button id="w-verbergen" class="knopf klein">Verbergen</button></div>';
    $("#w-verbergen").addEventListener("click", () => woerterVerbergen(false));
    try { (box.previousElementSibling || box).scrollIntoView(true); } catch (x) {   }
    zeigeRest = ZEIGE_SEKUNDEN; restZeigen();
    clearInterval(zeigeUhr);
    zeigeUhr = setInterval(() => { zeigeRest--; if (zeigeRest <= 0) woerterVerbergen(false); else restZeigen(); }, 1000);
  }
  function restZeigen() { const r = $("#w-rest"); if (r) r.textContent = "Sichtbar · noch " + zeigeRest + " s"; }
  function sofortVerbergen() {
    try {
      if (offen) woerterVerbergen(false);
      eingabenVerdecken();
      const r = $("#n-raster");
      if (r && !r.classList.contains("k-abgedeckt")) {
        r.classList.add("k-abgedeckt");
        const b = document.createElement("button"); b.id = "n-aufdecken"; b.type = "button"; b.className = "knopf klein k-breit"; b.textContent = "Wörter wieder zeigen";
        r.parentNode.insertBefore(b, r);
      }
    } catch (x) {   }
  }
  function walletZu() { woerterVerbergen(true); offen = null; $("#w-inhalt").innerHTML = ""; OK.zeige("s-haupt"); listeBauen(); }
  function walletMehr() {
    const w = offen; if (!w) return;
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(w.name) + "</h2>" +
      '<button class="knopf voll" id="m-bearb">Wallet bearbeiten</button><button class="knopf rot" id="m-weg">Wallet löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-bearb").addEventListener("click", () => { OK.blattZu(); if (istBtc(w)) btcBearbeiten(w); else editOeffnen(w); });
    $("#m-weg").addEventListener("click", async () => {
      if (!(await OK.frage("Wallet löschen?", "„" + esc(w.name) + "“ mit Adressen und Wörtern wird von diesem Gerät gelöscht. " +
        "Ohne deine Papier- oder Metall-Sicherung kommst du danach nicht mehr an das Guthaben.", "Löschen", true))) return;
      wallets = wallets.filter((x) => x !== w); await walletsSichern(); walletZu();
    });
  }

  let bearb = null, geaendertFlag = false;
  function adrZeile(wert) {
    const d = document.createElement("div");
    d.className = "k-adr-block";
    d.innerHTML = '<div class="k-adr-zeile"><input class="k-adr" placeholder="Adresse eintippen oder scannen" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">' +
      '<button class="knopf klein k-scan">QR</button></div><p class="k-hinweis k-adr-hinweis"></p>';
    $(".k-adr", d).value = wert || "";
    $("#e-adressen").appendChild(d);
    return d;
  }
  function adrHinweise() {
    const netz = $("#e-netz").value;
    for (const d of OK.$$("#e-adressen .k-adr-block")) $(".k-adr-hinweis", d).innerHTML = hinweisHtml(formatHinweis(netz, adresseSauber($(".k-adr", d).value).adresse));
  }
  const ZEIGEN_TEXT = "Wörter zeigen", VERBERGEN_TEXT = "Wörter verbergen";
  const zeigKnopf = (fuer) => '<button class="knopf klein k-breit k-zeigen" type="button" data-fuer="' + fuer + '" data-offen="0">' + ZEIGEN_TEXT + "</button>";
  function wortTyp(fuer) { const b = document.querySelector('.k-zeigen[data-fuer="' + fuer + '"]'); return b && b.getAttribute("data-offen") === "1" ? "text" : "password"; }
  function zeigenUmschalten(b) {
    const offen = b.getAttribute("data-offen") !== "1", box = document.getElementById(b.getAttribute("data-fuer"));
    b.setAttribute("data-offen", offen ? "1" : "0"); b.textContent = offen ? VERBERGEN_TEXT : ZEIGEN_TEXT;
    if (box) for (const i of OK.$$(".k-w-ein", box)) i.type = offen ? "text" : "password";
  }
  function eingabenVerdecken() {
    for (const i of OK.$$(".k-w-ein, .k-geheim")) if (i.type !== "password") i.type = "password";
    for (const b of OK.$$(".k-zeigen")) { b.setAttribute("data-offen", "0"); b.textContent = ZEIGEN_TEXT; }
  }
  function woerterFelder(n, werte) {
    const box = $("#e-woerter");
    box.className = "k-raster k-raster-" + n;
    let h = "";
    for (let i = 0; i < n; i++) h += '<div class="k-wort"><span class="k-nr">' + (i + 1) + '</span><input class="k-w-ein" type="' + wortTyp("e-woerter") + '" data-i="' + i +
      '" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="Wort ' + (i + 1) + '"></div>';
    box.innerHTML = h;
    OK.$$(".k-w-ein", box).forEach((e, i) => { e.value = werte[i] || ""; });
  }
  const woerterJetzt = () => OK.$$("#e-woerter .k-w-ein").map((e) => e.value);
  function editOeffnen(w) {
    bearb = w || null; geaendertFlag = false;
    $("#e-stand").textContent = w ? "Bearbeiten" : "Neue Wallet";
    $("#e-name").value = w ? w.name : "";
    $("#e-netz").innerHTML = netzOptionen(w ? w.netz : "Bitcoin");
    $("#e-adressen").innerHTML = "";
    const adr = w && w.adressen.length ? w.adressen : [""];
    for (const a of adr) adrZeile(a);
    const n = w ? w.woerter.length : 12;
    $("#e-anzahl").value = String(ANZAHLEN.indexOf(n) >= 0 ? n : 12);
    woerterFelder(+$("#e-anzahl").value, w ? w.woerter : []);
    $("#e-pass").value = w ? w.passHinweis : ""; $("#e-hw").value = w ? w.hardware : ""; $("#e-notiz").value = w ? w.notiz : "";
    $("#e-fehler").classList.add("weg");
    adrHinweise();
    OK.zeige("s-edit"); $("#s-edit .rolle").scrollTop = 0;
  }
  function editLeeren() {
    eingabenVerdecken();
    $("#e-woerter").innerHTML = ""; $("#e-adressen").innerHTML = "";
    for (const id of ["e-name", "e-pass", "e-hw", "e-notiz"]) $("#" + id).value = "";
    bearb = null; geaendertFlag = false;
  }
  async function editZurueck() {
    if (geaendertFlag && !(await OK.frage("Änderungen verwerfen?", "Was du hier eingetragen hast, wird nicht gesichert.", "Verwerfen", true))) return;
    const w = bearb; editLeeren();
    if (w && wallets.indexOf(w) >= 0) { offen = w; walletBauen(); OK.zeige("s-wallet"); }
    else { OK.zeige("s-haupt"); listeBauen(); }
  }
  async function editSichern() {
    const name = $("#e-name").value.trim();
    if (!name) { const f = $("#e-fehler"); f.textContent = "Bitte einen Namen eintragen."; f.classList.remove("weg"); $("#e-name").focus(); return; }
    const adressen = OK.$$("#e-adressen .k-adr").map((e) => adresseSauber(e.value).adresse).filter((a) => a);
    const woerter = woerterJetzt().map((x) => x.trim().toLowerCase());
    const daten = { name, netz: $("#e-netz").value, adressen, woerter: woerter.some((x) => x) ? woerter : [],
      passHinweis: $("#e-pass").value.trim(), hardware: $("#e-hw").value.trim(), notiz: $("#e-notiz").value.trim(), geaendert: Date.now() };
    let w = bearb && wallets.indexOf(bearb) >= 0 ? bearb : null;
    if (w) Object.assign(w, daten);
    else { w = Object.assign({ id: OK.id(), neu: Date.now() }, daten); wallets.push(w); }
    await walletsSichern();
    editLeeren();
    offen = w; walletBauen(); OK.zeige("s-wallet"); $("#w-inhalt").scrollTop = 0;
    OK.meldung("Gesichert – verschlüsselt auf diesem Gerät.");
  }
  function wortEingabe(e) {
    const ein = e.target; if (!ein.classList || !ein.classList.contains("k-w-ein")) return;
    const teile = ein.value.trim().split(/\s+/).filter((x) => x);
    if (teile.length < 2) return;
    const ab = +ein.getAttribute("data-i"), alle = woerterJetzt();
    for (let i = 0; i < teile.length; i++) alle[ab + i] = teile[i].toLowerCase();
    let n = +$("#e-anzahl").value;
    if (alle.length > n) { n = ANZAHLEN.filter((z) => z >= alle.length)[0] || 24; $("#e-anzahl").value = String(n); }
    woerterFelder(n, alle.slice(0, n));
    const naechstes = OK.$$("#e-woerter .k-w-ein")[Math.min(n - 1, ab + teile.length)];
    if (naechstes) naechstes.focus();
  }

  function buchBauen() {
    const l = buch.slice().sort((a, b) => a.name.localeCompare(b.name, "de"));
    $("#b-liste").innerHTML = l.length ? l.map((e) => '<button class="zeile" data-id="' + e.id + '"><span class="z-links"><span class="z-name sx-name">' + esc(e.name) +
      '</span><span class="z-unter">' + esc(kurz(e.adresse)) + '</span></span><span class="z-rechts">' + esc(e.netz) + "</span></button>").join("")
      : '<p class="leer">Noch keine Empfänger.<br><br>Hier sammelst du Adressen anderer, zum Beispiel von Familie oder der eigenen Börse. Tippe auf + und scanne ihren QR-Code.</p>';
    OK.$$("#b-liste .z-name").forEach((e) => nameEinpassen(e, 12, 250));
    OK.sx();
  }
  function eintragZeigen(id) {
    const e = buch.find((x) => x.id === id); if (!e) return;
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(e.name) + '</h2><div class="etk k-mitte">' + esc(e.netz) + "</div>" +
      '<div class="k-qr k-qr-blatt" data-qr="' + esc(e.adresse) + '"></div><p class="k-adresse k-adresse-blatt">' + gruppiert(e.adresse) + "</p>" +
      '<p class="k-hinweis k-mitte">' + hinweisHtml(formatHinweis(e.netz, e.adresse)) + "</p>" +
      '<button class="knopf voll" id="b-bearb">Empfänger bearbeiten</button><button class="knopf rot" id="b-weg">Empfänger löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#b-bearb").addEventListener("click", () => { OK.blattZu(); eintragNeu(e); });
    $("#b-weg").addEventListener("click", async () => {
      if (!(await OK.frage("Empfänger löschen?", "„" + esc(e.name) + "“ wird aus dem Adressbuch gelöscht.", "Löschen", true))) return;
      buch = buch.filter((x) => x !== e); await buchSichern(); buchBauen();
    });
  }
  function eintragNeu(alt) {
    OK.blatt('<h2 class="sx-name">' + (alt ? "Empfänger bearbeiten" : "Neuer Empfänger") + '</h2>' +
      '<label for="bn-name">Name</label><input id="bn-name" maxlength="60" placeholder="z. B. Anna" autocomplete="off" spellcheck="false">' +
      '<label for="bn-netz">Netzwerk</label><select id="bn-netz">' + netzOptionen("Bitcoin") + "</select>" +
      '<label for="bn-adr">Adresse</label><div class="k-adr-zeile"><input id="bn-adr" placeholder="Eintippen oder scannen" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">' +
      '<button class="knopf klein k-scan" id="bn-scan">QR</button></div><p class="k-hinweis" id="bn-hinweis"></p>' +
      '<p class="fehler weg" id="bn-fehler"></p><button class="knopf voll" id="bn-sichern">Sichern</button><button class="knopf" data-zu>Abbrechen</button>');
    const hinweis = () => { $("#bn-hinweis").innerHTML = hinweisHtml(formatHinweis($("#bn-netz").value, adresseSauber($("#bn-adr").value).adresse)); };
    if (alt) { $("#bn-name").value = alt.name; $("#bn-netz").value = alt.netz; $("#bn-adr").value = alt.adresse; hinweis(); }
    $("#bn-adr").addEventListener("input", hinweis);
    $("#bn-adr").addEventListener("change", () => { const r = adresseSauber($("#bn-adr").value); $("#bn-adr").value = r.adresse; if (r.netz) $("#bn-netz").value = r.netz; hinweis(); });
    $("#bn-netz").addEventListener("change", hinweis);
    $("#bn-scan").addEventListener("click", () => scannen((r) => {
      if (!$("#bn-adr")) return;
      $("#bn-adr").value = r.adresse; if (r.netz) $("#bn-netz").value = r.netz; hinweis();
    }));
    $("#bn-sichern").addEventListener("click", async () => {
      const name = $("#bn-name").value.trim(), adresse = adresseSauber($("#bn-adr").value).adresse, f = $("#bn-fehler");
      if (!name || !adresse) { f.textContent = !name ? "Bitte einen Namen eintragen." : "Bitte eine Adresse eintragen oder scannen."; f.classList.remove("weg"); return; }
      if (alt) { alt.name = name; alt.netz = $("#bn-netz").value; alt.adresse = adresse; alt.geaendert = Date.now(); }
      else buch.push({ id: OK.id(), name, netz: $("#bn-netz").value, adresse, neu: Date.now() });
      await buchSichern(); OK.blattZu(); buchBauen();
    });
  }

  const KONTO_VOR = "OFFK3Y-BTC-KONTO1:", PSBT_VOR = "OFFK3Y-BTC-PSBT1:", TX_VOR = "OFFK3Y-BTC-TX1:";
  const TEIL_MAX = 1400, TEILE_HOECHSTENS = 40, FILM_MS = 1200, LUECKE = 20;
  const WECHSEL_MERKEN_MAX = 10000;
  function wechselGrenze(w, kette) {
    if (kette === 1) return (typeof w.btc.wechsel === "number" && w.btc.wechsel >= 0 ? w.btc.wechsel : -1) + LUECKE;
    return (Number(w.btc.empf) || 0) + LUECKE;
  }
  const SAT = BigInt(100000000), NULL = BigInt(0), HOECHSTENS_SATS = BigInt(21000000) * BigInt(100000000);
  function istBtc(w) { return !!(w && w.btc && w.btc.zpub); }
  const aktion = (id, titel, unter) => '<button class="m-zeile" id="' + id + '"><span>' + esc(titel) + '<span class="k-unterzeile">' + esc(unter) +
    '</span></span><span class="leise">›</span></button>';
  let btcP = null;
  function btcBereit() {
    if (window.BTC) return Promise.resolve(window.BTC);
    if (!btcP) btcP = new Promise((ok, nein) => {
      const uhr = setTimeout(() => { btcP = null; nein(new Error("Der Bitcoin-Teil konnte nicht laden.")); }, 15000);
      window.addEventListener("btc-bereit", () => { clearTimeout(uhr); ok(window.BTC); });
    });
    return btcP;
  }
  let wortSet = null;
  const istWort = (x) => { if (!wortSet) wortSet = new Set(window.BTC.wortliste); return wortSet.has(x); };
  const woerterText = (w) => w.woerter.map((x) => String(x || "").trim().toLowerCase()).join(" ");

  function satsZiffern(s) { return s.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function btcZahl(s, komma) {
    const neg = s < NULL; if (neg) s = -s;
    const r = ("00000000" + (s % SAT).toString()).slice(-8).replace(/0+$/, "");
    return (neg ? "-" : "") + (s / SAT).toString() + (r ? (komma ? "," : ".") + r : "");
  }
  const zahlSprache = (t) => window.SPRACHE === "en" ? String(t).replace(/[.,]/g, (z) => (z === "," ? "." : ",")) : t;
  const btcText = (s) => zahlSprache(btcZahl(s, true)) + " BTC";
  const satsText = (s) => zahlSprache(satsZiffern(s)) + " sats";
  function betragLesen(t) {
    t = String(t || "").trim().replace(/\s/g, "").replace(",", ".");
    if (!/^\d{1,8}(\.\d{0,8})?$/.test(t) || t === ".") return null;
    const teile = t.split("."), s = BigInt(teile[0]) * SAT + BigInt((teile[1] || "").padEnd(8, "0"));
    return s > NULL && s <= HOECHSTENS_SATS ? s : null;
  }

  function teilen(vor, inhalt) {
    if (inhalt.length <= TEIL_MAX) return [vor + inhalt];
    const n = Math.ceil(inhalt.length / TEIL_MAX), g = Math.ceil(inhalt.length / n), r = [];
    for (let i = 0; i < n; i++) r.push(vor + (i + 1) + "/" + n + ":" + inhalt.slice(i * g, (i + 1) * g));
    return r;
  }
  function filmStopp() { const f = $("#z-film"); if (f && f.__qr) clearInterval(f.__qr.uhr); }
  function filmZeigen(box, texte) {
    filmStopp();
    OK.qrFeld(box, texte, { stufe: texte[0].length > 600 ? "L" : "M" });
  }
  function auftragSammler() {
    let n = 0, teile = {};
    return function (roh) {
      const t = String(roh || "").trim();
      if (t.indexOf(PSBT_VOR) !== 0) {
        if (/^cHNidP/.test(t)) return { fertig: t };
        return { text: t.indexOf(TX_VOR) === 0 ? "Das ist eine fertige Zahlung, kein Zahlungsauftrag. Zeig im Kurier den Zahlungsauftrag."
          : "Das ist kein Zahlungsauftrag aus dem Kurier." };
      }
      const rest = t.slice(PSBT_VOR.length), m = /^(\d{1,3})\/(\d{1,3}):/.exec(rest);
      if (!m) return { fertig: rest };
      const i = +m[1], nn = +m[2];
      if (nn < 1 || nn > TEILE_HOECHSTENS || i < 1 || i > nn) return { text: "Dieser Teil passt nicht." };
      if (nn !== n) { n = nn; teile = {}; }
      teile[i] = rest.slice(m[0].length);
      const da = Object.keys(teile).length;
      if (da < n) return { text: da + " von " + n + " gelesen – Kamera weiter auf den Kurier halten" };
      let s = ""; for (let k = 1; k <= n; k++) s += teile[k];
      return { fertig: s };
    };
  }

  function ppHtml(p) {
    return '<button class="m-zeile" id="' + p + '-pp-an" type="button"><span>Passphrase verwenden<span class="k-unterzeile">Für Fortgeschrittene – meist nicht nötig</span></span>' +
      '<span class="schalter" id="' + p + '-pp-schalter"></span></button>' +
      '<div id="' + p + '-pp" class="weg"><div class="k-warnbox"><b>Die Passphrase wird nirgends gespeichert.</b> Du gibst sie bei jeder Zahlung neu ein. ' +
      "Vergisst du sie, ist das Geld für immer weg – auch mit allen Wörtern. Schreib sie auf und bewahre sie getrennt von den Wörtern auf.</div>" +
      '<label for="' + p + '-pp1">Passphrase</label><input id="' + p + '-pp1" class="k-geheim" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">' +
      '<label for="' + p + '-pp2">Passphrase wiederholen</label><input id="' + p + '-pp2" class="k-geheim" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false"></div>';
  }
  function ppUmschalten(p) { const an = !$("#" + p + "-pp").classList.toggle("weg"); $("#" + p + "-pp-schalter").classList.toggle("an", an); }
  function ppLesen(p) {
    if ($("#" + p + "-pp").classList.contains("weg")) return { wert: "" };
    const a = $("#" + p + "-pp1").value, b = $("#" + p + "-pp2").value;
    if (!a) return { fehler: "Bitte die Passphrase eintragen – oder „Passphrase verwenden“ ausschalten." };
    if (a !== b) return { fehler: "Die beiden Passphrasen sind nicht gleich." };
    return { wert: a };
  }
  function ppFragen(w) {
    return new Promise((fertig) => {
      let erg = null;
      OK.blatt('<h2 class="sx-name">Passphrase</h2><p class="text">Diese Wallet ist mit einer Passphrase geschützt. Gib sie ein, um die Zahlung zu prüfen und zu unterschreiben.</p>' +
        '<label for="pp-ein">Passphrase</label><input id="pp-ein" class="k-geheim" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false">' +
        '<p class="fehler weg" id="pp-fehler"></p><button class="knopf voll" id="pp-ok">Weiter</button><button class="knopf" data-zu>Abbrechen</button>', () => fertig(erg));
      $("#pp-ok").addEventListener("click", async () => {
        const pp = $("#pp-ein").value; let gut = false;
        try { await btcBereit(); gut = window.BTC.konto(woerterText(w), pp).zpub === w.btc.zpub; } catch (x) { gut = false; }
        if (!gut) { const f = $("#pp-fehler"); f.textContent = "Passphrase stimmt nicht. Achte auf Groß- und Kleinschreibung und Leerzeichen."; f.classList.remove("weg"); return; }
        erg = pp; OK.blattZu();
      });
    });
  }

  function vorschlagWeg(ausser) { for (const d of OK.$$("#n-inhalt .k-vorschlag")) if (d.parentNode !== ausser) d.parentNode.removeChild(d); }
  function vorschlagZeigen(ein) {
    const box = ein.closest(".k-wort"), wort = ein.value.trim().toLowerCase();
    vorschlagWeg(); box.classList.remove("k-falsch");
    if (!window.BTC || !wort || /\s/.test(wort)) return;
    const liste = window.BTC.wortliste, treffer = [];
    for (let i = 0; i < liste.length && treffer.length < 4; i++) if (liste[i].indexOf(wort) === 0) treffer.push(liste[i]);
    if (!treffer.length) { box.classList.add("k-falsch"); return; }
    if (treffer.length === 1 && treffer[0] === wort) return;
    const d = document.createElement("div"); d.className = "k-vorschlag";
    d.innerHTML = treffer.map((t) => '<button type="button" data-wort="' + t + '">' + t + "</button>").join("");
    box.appendChild(d);
  }
  function wortFertig(ein) {
    const box = ein.closest(".k-wort"); if (!box || !window.BTC) return;
    const wort = ein.value.trim().toLowerCase();
    if (wort && !istWort(wort) && wort.length >= 3) {
      const t = window.BTC.wortliste.filter((x) => x.indexOf(wort) === 0);
      if (t.length === 1) ein.value = t[0];
    }
    box.classList.toggle("k-falsch", !!ein.value.trim() && !istWort(ein.value.trim().toLowerCase()));
  }
  function naechstesFeld(ein) {
    const alle = OK.$$("#n-inhalt .k-w-ein"), i = alle.indexOf(ein);
    if (i >= 0 && i + 1 < alle.length) alle[i + 1].focus(); else ein.blur();
  }

  function neuAuswahl() {
    OK.blatt('<h2 class="sx-name">Neue Wallet</h2><div class="k-aktionen">' +
      aktion("n-neu-btc", "Neue Bitcoin-Wallet", "Wörter erzeugen – empfangen und bezahlen") +
      aktion("n-wieder", "Bitcoin-Wallet wiederherstellen", "Mit deinen 12 oder 24 Wörtern") +
      aktion("n-andere", "Andere Wallet aufbewahren", "Nur Wörter und Adressen sicher ablegen – jedes Netzwerk") +
      '</div><button class="knopf" data-zu>Abbrechen</button>');
    $("#n-neu-btc").addEventListener("click", () => { OK.blattZu(); nStart("neu"); });
    $("#n-wieder").addEventListener("click", () => { OK.blattZu(); nStart("wieder"); });
    $("#n-andere").addEventListener("click", () => { OK.blattZu(); editOeffnen(null); });
  }

  let nz = null;
  function nFehler(t) { const f = $("#n-fehler"); if (!f) return; f.textContent = t; f.classList.remove("weg"); }
  function nStart(modus) {
    const neu = modus === "neu";
    nz = { modus, schritt: 1, anzahl: 12, name: "", pp: "", woerter: "" };
    $("#n-stand").textContent = neu ? "Neue Bitcoin-Wallet" : "Wiederherstellen";
    $("#n-inhalt").innerHTML = '<div class="feld k-feld">' +
      '<label for="n-name">Name</label><input id="n-name" maxlength="60" placeholder="z. B. Spar-Wallet" autocomplete="off" spellcheck="false">' +
      (neu ? '<label>Wie viele Wörter?</label><div class="reihe k-wahl"><button class="knopf klein voll" data-n="12">12 Wörter</button><button class="knopf klein" data-n="24">24 Wörter</button></div>' +
        '<p class="k-hinweis">12 Wörter sind sicher. 24 sind noch sicherer, aber doppelt so viel zum Aufschreiben.</p>'
        : '<div class="k-woerter-kopf"><label for="n-anzahl">Deine Wörter</label><select id="n-anzahl">' +
        ANZAHLEN_BIP39.map((z) => '<option value="' + z + '">' + z + " Wörter</option>").join("") + "</select></div>" +
        '<p class="k-hinweis">In der richtigen Reihenfolge. Nach den ersten Buchstaben schlägt die App das Wort vor. Du kannst auch alle Wörter auf einmal ins erste Feld einfügen.</p>' +
        '<div id="n-woerter" class="k-raster"></div>' + zeigKnopf("n-woerter")) +
      ppHtml("n") + '<p class="fehler weg" id="n-fehler"></p>' +
      '<button class="knopf voll k-breit k-los" id="n-los">' + (neu ? "Wörter erzeugen" : "Wiederherstellen") + "</button></div>";
    $("#n-name").value = "Bitcoin";
    if (!neu) nFelder(12, []);
    OK.zeige("s-btc"); $("#n-inhalt").scrollTop = 0;
    btcBereit().catch((x) => nFehler(x.message));
  }
  function nFelder(n, werte) {
    const box = $("#n-woerter"); box.className = "k-raster k-raster-" + n;
    let h = "";
    for (let i = 0; i < n; i++) h += '<div class="k-wort"><span class="k-nr">' + (i + 1) + '</span><input class="k-w-ein" type="' + wortTyp("n-woerter") + '" data-i="' + i +
      '" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="Wort ' + (i + 1) + '"></div>';
    box.innerHTML = h;
    OK.$$(".k-w-ein", box).forEach((e, i) => { e.value = werte[i] || ""; if (e.value) wortFertig(e); });
  }
  function nEinfuegen(ein) {
    if (!ein.closest("#n-woerter")) return false;
    const teile = ein.value.trim().split(/\s+/).filter((x) => x);
    if (teile.length < 2) return false;
    const ab = +ein.getAttribute("data-i"), alle = OK.$$("#n-woerter .k-w-ein").map((e) => e.value);
    for (let i = 0; i < teile.length; i++) alle[ab + i] = teile[i].toLowerCase();
    let n = +$("#n-anzahl").value;
    if (alle.length > n) { n = ANZAHLEN_BIP39.filter((z) => z >= alle.length)[0] || 24; $("#n-anzahl").value = String(n); }
    nFelder(n, alle.slice(0, n));
    const naechstes = OK.$$("#n-woerter .k-w-ein")[Math.min(n - 1, ab + teile.length)];
    if (naechstes) naechstes.focus();
    return true;
  }
  async function nLos() {
    const name = $("#n-name").value.trim();
    if (!name) { nFehler("Bitte einen Namen eintragen."); return; }
    const pp = ppLesen("n"); if (pp.fehler) { nFehler(pp.fehler); return; }
    let B; try { B = await btcBereit(); } catch (x) { nFehler(x.message); return; }
    if (nz.modus === "neu") {
      nz.name = name; nz.pp = pp.wert; nz.woerter = B.neueWoerter(nz.anzahl);
      nWoerterZeigen(); return;
    }
    const roh = OK.$$("#n-woerter .k-w-ein").map((e) => e.value.trim().toLowerCase());
    const leer = roh.filter((x) => !x).length;
    if (leer) { nFehler("Es fehlen noch " + leer + " Wörter."); return; }
    const falsch = roh.map((x, i) => (istWort(x) ? 0 : i + 1)).filter((x) => x);
    if (falsch.length) { nFehler("Wort " + falsch.join(", ") + " gibt es in der Wortliste nicht. Prüfe die Schreibweise."); return; }
    if (!B.pruefen(roh.join(" "))) { nFehler("Die Wörter passen nicht zusammen (Prüfsumme). Meist ist ein Wort falsch abgeschrieben oder zwei sind vertauscht."); return; }
    await nAnlegen(roh, pp.wert, name);
  }
  function nWoerterZeigen() {
    const w = nz.woerter.split(" ");
    nz.schritt = 2;
    $("#n-inhalt").innerHTML = '<div class="k-feld"><div class="k-warnbox"><b>Schreib diese ' + w.length + " Wörter jetzt auf Papier</b> – genau in dieser Reihenfolge. " +
      "Sie sind dein Geld: Wer sie hat, kann alles nehmen. Nie fotografieren, nie abtippen, nie online speichern, niemandem zeigen.</div>" +
      '<div class="k-raster k-raster-' + w.length + '" id="n-raster">' + w.map((x, i) => '<div class="k-wort"><span class="k-nr">' + (i + 1) +
        '</span><span class="k-w">' + esc(x) + "</span></div>").join("") + "</div>" +
      '<p class="k-hinweis">Geht dieses Gerät verloren, holst du dein Geld nur mit diesem Zettel zurück – mit jeder Bitcoin-Wallet (Standard BIP39/BIP84).</p>' +
      (nz.pp ? '<p class="k-hinweis"><b>Schreib auch die Passphrase auf</b> – getrennt von den Wörtern.</p>' : "") +
      '<button class="knopf voll k-breit k-los" id="n-aufgeschrieben">Ich habe alle Wörter aufgeschrieben</button></div>';
    $("#n-inhalt").scrollTop = 0;
  }
  function nPruefung() {
    const n = nz.woerter.split(" ").length, idx = [];
    while (idx.length < 3) { const i = crypto.getRandomValues(new Uint32Array(1))[0] % n; if (idx.indexOf(i) < 0) idx.push(i); }
    idx.sort((a, b) => a - b);
    nz.schritt = 3;
    $("#n-inhalt").innerHTML = '<div class="feld k-feld"><p class="k-text">Prüfung: Trag diese drei Wörter <b>von deinem Zettel</b> ein. Erst dann ist die Wallet scharf.</p>' +
      '<div class="k-pruef" id="n-pruef">' + idx.map((i) => '<div class="k-wort"><span class="k-nr">Wort ' + (i + 1) + '</span><input class="k-w-ein" type="password" data-i="' + i +
        '" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="Wort ' + (i + 1) + '"></div>').join("") + "</div>" + zeigKnopf("n-pruef") +
      '<p class="fehler weg" id="n-fehler"></p><button class="knopf voll k-breit k-los" id="n-pruefen">Prüfen</button>' +
      '<button class="knopf k-breit" id="n-nochmal">Wörter nochmal zeigen</button></div>';
    $("#n-inhalt").scrollTop = 0;
  }
  async function nPruefen() {
    const w = nz.woerter.split(" ");
    const felder = OK.$$("#n-inhalt .k-w-ein");
    const falsch = felder.filter((e) => e.value.trim().toLowerCase() !== w[+e.getAttribute("data-i")]);
    felder.forEach((e) => e.closest(".k-wort").classList.toggle("k-falsch", falsch.indexOf(e) >= 0));
    if (falsch.length) {
      nFehler((falsch.length === 1 ? "Wort " : "Wörter ") + falsch.map((e) => +e.getAttribute("data-i") + 1).join(", ") +
        (falsch.length === 1 ? " stimmt" : " stimmen") + " nicht. Schau genau auf deinen Zettel – oder lass dir die Wörter nochmal zeigen.");
      return;
    }
    await nAnlegen(w, nz.pp, nz.name);
  }
  async function nAnlegen(woerter, pp, name) {
    const B = await btcBereit(), k = B.konto(woerter.join(" "), pp);
    const doppelt = wallets.filter((x) => istBtc(x) && x.btc.zpub === k.zpub)[0];
    if (doppelt) { nFehler("Diese Wallet ist schon da: „" + doppelt.name + "“."); return; }
    const modus = nz.modus;
    const w = { id: OK.id(), neu: Date.now(), name, netz: "Bitcoin", adressen: [], woerter: woerter.slice(), passHinweis: "", hardware: "", notiz: "", geaendert: Date.now(),
      btc: { zpub: k.zpub, fp: k.fingerabdruck, pfad: k.pfad, empf: 0, adr: B.adresse(k.zpub, 0, 0), mitPassphrase: !!pp } };
    wallets.push(w); await walletsSichern();
    nLeeren();
    offen = w; walletBauen(); OK.zeige("s-wallet"); $("#w-inhalt").scrollTop = 0;
    OK.meldung(modus === "neu" ? "Wallet ist scharf – verschlüsselt auf diesem Gerät." : "Wiederhergestellt. Prüf unter „Empfangen“, ob die Adresse zu deiner alten Wallet passt.");
  }
  function nLeeren() { nz = null; $("#n-inhalt").innerHTML = ""; }
  async function nZurueck() {
    if (nz && nz.modus === "neu" && nz.schritt > 1 &&
      !(await OK.frage("Abbrechen?", "Die erzeugten Wörter werden verworfen – die Wallet wird nicht angelegt.", "Verwerfen", true))) return;
    if (nz && nz.modus === "wieder" && OK.$$("#n-woerter .k-w-ein").some((e) => e.value.trim()) &&
      !(await OK.frage("Eingaben verwerfen?", "Die eingetragenen Wörter werden nicht gesichert.", "Verwerfen", true))) return;
    nLeeren(); OK.zeige("s-haupt"); listeBauen();
  }
  function nKlick(e) {
    const vk = e.target.closest("[data-wort]");
    if (vk) {
      const ein = $(".k-w-ein", vk.closest(".k-wort"));
      ein.value = vk.getAttribute("data-wort"); vorschlagWeg(); wortFertig(ein); naechstesFeld(ein); return;
    }
    const k = e.target.closest("button"); if (!k) return;
    if (k.hasAttribute("data-n")) {
      nz.anzahl = +k.getAttribute("data-n");
      OK.$$("#n-inhalt [data-n]").forEach((b) => b.classList.toggle("voll", b === k)); return;
    }
    if (k.id === "n-pp-an") ppUmschalten("n");
    else if (k.id === "n-los") nLos();
    else if (k.id === "n-aufgeschrieben") nPruefung();
    else if (k.id === "n-pruefen") nPruefen();
    else if (k.id === "n-nochmal") nWoerterZeigen();
    else if (k.id === "n-aufdecken") { const r = $("#n-raster"); if (r) r.classList.remove("k-abgedeckt"); k.parentNode.removeChild(k); }
  }

  function btcBearbeiten(w) {
    OK.blatt('<h2 class="sx-name">Wallet bearbeiten</h2><label for="bb-name">Name</label><input id="bb-name" maxlength="60" autocomplete="off" spellcheck="false">' +
      '<label for="bb-hw">Hardware-Wallet</label><textarea id="bb-hw" rows="2" maxlength="300" spellcheck="false"></textarea>' +
      '<label for="bb-notiz">Notiz</label><textarea id="bb-notiz" rows="3" maxlength="2000" spellcheck="false"></textarea>' +
      '<p class="k-hinweis">Wörter und Passphrase lassen sich bei einer Bitcoin-Wallet nicht ändern – sie sind das Konto. Für andere Wörter leg eine neue Wallet an.</p>' +
      '<p class="fehler weg" id="bb-fehler"></p><button class="knopf voll" id="bb-sichern">Sichern</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#bb-name").value = w.name; $("#bb-hw").value = w.hardware || ""; $("#bb-notiz").value = w.notiz || "";
    $("#bb-sichern").addEventListener("click", async () => {
      const name = $("#bb-name").value.trim();
      if (!name) { const f = $("#bb-fehler"); f.textContent = "Bitte einen Namen eintragen."; f.classList.remove("weg"); return; }
      w.name = name; w.hardware = $("#bb-hw").value.trim(); w.notiz = $("#bb-notiz").value.trim(); w.geaendert = Date.now();
      await walletsSichern(); OK.blattZu(); walletBauen(); OK.meldung("Gesichert – verschlüsselt auf diesem Gerät.");
    });
  }
  async function btcEinrichten() {
    const w = offen; if (!w) return;
    let B; try { B = await btcBereit(); } catch (x) { OK.meldung(x.message); return; }
    const woerter = w.woerter.map((x) => String(x || "").trim().toLowerCase());
    if (!B.pruefen(woerter.join(" "))) {
      OK.blatt('<h2 class="sx-name">Geht nicht</h2><p class="text">Diese Wörter ergeben keine gültige Bitcoin-Wallet (Standard BIP39): Ein Wort ist falsch geschrieben, fehlt, oder die Reihenfolge stimmt nicht.</p>' +
        '<p class="text leise">Vergleiche sie mit deinem Zettel unter „• • •“ → „Wallet bearbeiten“.</p><button class="knopf" data-zu>Schließen</button>');
      return;
    }
    OK.blatt('<h2 class="sx-name">Bitcoin einrichten</h2><p class="text">Die App berechnet aus deinen Wörtern das Bitcoin-Konto (Standard BIP84, Adressen „bc1q…“). ' +
      "Danach kannst du hier empfangen und Zahlungen unterschreiben.</p>" + ppHtml("ei") +
      '<p class="fehler weg" id="ei-fehler"></p><button class="knopf voll" id="ei-los">Einrichten</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#ei-pp-an").addEventListener("click", () => ppUmschalten("ei"));
    $("#ei-los").addEventListener("click", async () => {
      const pp = ppLesen("ei");
      if (pp.fehler) { const f = $("#ei-fehler"); f.textContent = pp.fehler; f.classList.remove("weg"); return; }
      const k = B.konto(woerter.join(" "), pp.wert), erste = [];
      for (let i = 0; i < LUECKE; i++) erste.push(B.adresse(k.zpub, i, 0));
      const passt = !w.adressen.length || w.adressen.some((a) => erste.indexOf(a.toLowerCase()) >= 0);
      OK.blattZu();
      if (!passt && !(await OK.frage("Adresse passt nicht", "Deine eingetragene Adresse gehört nicht zu den ersten " + LUECKE + " Adressen dieser Wörter" +
        (pp.wert ? " mit dieser Passphrase" : "") + ". Vielleicht nutzt deine alte Wallet einen anderen Adress-Typ oder eine Passphrase. Trotzdem einrichten?", "Trotzdem einrichten", true))) return;
      w.woerter = woerter; w.geaendert = Date.now();
      w.btc = { zpub: k.zpub, fp: k.fingerabdruck, pfad: k.pfad, empf: 0, adr: erste[0], mitPassphrase: !!pp.wert };
      await walletsSichern(); if (offen === w) walletBauen(); OK.meldung("Eingerichtet – du kannst jetzt empfangen und bezahlen.");
    });
  }

  async function empfangen() {
    const w = offen; if (!istBtc(w)) return;
    const B = await btcBereit(), b = w.btc, a = B.adresse(b.zpub, b.empf, 0);
    OK.blatt('<h2 class="sx-name">Empfangen</h2><div class="etk k-mitte" id="r-nr">Adresse Nr. ' + (b.empf + 1) + "</div>" +
      '<div class="k-qr k-qr-blatt" id="r-qr" data-qr="' + esc(a) + '"></div><p class="k-adresse k-adresse-blatt" id="r-adresse">' + gruppiert(a) + "</p>" +
      '<p class="k-hinweis k-mitte">Gib diese Adresse dem, der dir Bitcoin schickt. Am besten für jede Zahlung eine neue.</p>' +
      (b.empf >= LUECKE ? '<div class="k-warnbox"><b>Achtung:</b> Mehr als ' + LUECKE + " Adressen hintereinander ohne Zahlung findet manche andere Wallet beim Wiederherstellen nicht. " +
        "Nimm lieber eine frühere Adresse, die noch keine Zahlung bekommen hat.</div>" : "") +
      '<div class="reihe"><button class="knopf" id="r-vorige"' + (b.empf ? "" : " disabled") + '>Vorige</button><button class="knopf voll" id="r-naechste">Nächste Adresse</button></div>' +
      '<button class="knopf" data-zu>Schließen</button>');
    const wechseln = async (d) => { b.empf = Math.max(0, b.empf + d); b.adr = B.adresse(b.zpub, b.empf, 0); await walletsSichern(); empfangen(); };
    $("#r-vorige").addEventListener("click", () => wechseln(-1));
    $("#r-naechste").addEventListener("click", () => wechseln(1));
  }
  function kontoCodeText(w) { return KONTO_VOR + JSON.stringify({ v: 1, name: w.name, zpub: w.btc.zpub, fp: w.btc.fp, pfad: w.btc.pfad }); }
  function kontoCode() {
    const w = offen; if (!istBtc(w)) return;
    OK.blatt('<h2 class="sx-name">Konto-Code</h2><p class="text">Diesen Code scannst du mit deinem Kurier. Damit sieht dein Kurier Guthaben und kann Zahlungen vorbereiten – Geld bewegen kann er damit nicht.</p>' +
      '<div class="k-qr k-qr-blatt" id="kc-qr" data-qr="' + esc(kontoCodeText(w)) + '"></div>' +
      '<p class="k-hinweis">Er enthält nur den öffentlichen Konto-Schlüssel (zpub), keine Wörter. Aber wer ihn hat, sieht alle Zahlungen dieser Wallet – zeig ihn nur deinem eigenen Kurier.</p>' +
      '<p class="k-txid">Fingerabdruck ' + esc(w.btc.fp) + " · " + esc(w.btc.pfad) + "</p>" +
      '<button class="knopf" data-zu>Schließen</button>');
  }
  function bitteZahl() {
    const w = offen; if (!istBtc(w)) return;
    const b = w.btc, a = b.adr, offkey = typeof OK.perOffkeySenden === "function";
    OK.blatt('<h2 class="sx-name">Bitte zahl mir</h2>' +
      '<label for="bz-betrag">Betrag in BTC</label><input id="bz-betrag" inputmode="decimal" placeholder="z. B. 0,0015" autocomplete="off" spellcheck="false">' +
      '<p class="k-hinweis" id="bz-sats"></p>' +
      '<label for="bz-notiz">Wofür (freiwillig)</label><input id="bz-notiz" maxlength="80" placeholder="z. B. Abendessen" autocomplete="off" spellcheck="false">' +
      '<p class="k-hinweis">An deine Adresse Nr. ' + (b.empf + 1) + ": " + esc(kurz(a)) + "</p>" +
      '<p class="fehler weg" id="bz-fehler"></p>' +
      (offkey ? '<button class="knopf voll" id="bz-offkey">Für OFFK3Y kopieren</button>' : "") +
      '<button class="knopf' + (offkey ? "" : " voll") + '" id="bz-qr">Als QR-Code zeigen</button><button class="knopf" data-zu>Abbrechen</button>');
    const lesen = () => {
      const s = betragLesen($("#bz-betrag").value), f = $("#bz-fehler");
      if (s === null) { f.textContent = "Bitte einen Betrag in BTC eintragen, z. B. 0,0015 (höchstens 8 Stellen nach dem Komma)."; f.classList.remove("weg"); return null; }
      f.classList.add("weg"); return s;
    };
    $("#bz-betrag").addEventListener("input", () => { const s = betragLesen($("#bz-betrag").value); $("#bz-sats").textContent = s === null ? "" : "= " + satsText(s); });
    if (offkey) $("#bz-offkey").addEventListener("click", () => {
      const s = lesen(); if (s === null) return;
      const notiz = $("#bz-notiz").value.trim();
      OK.blattZu();
      try {
        const r = OK.perOffkeySenden({ art: "krypto", titel: "Zahlungsanforderung", daten: { adresse: a, betrag: btcZahl(s, false), netz: "Bitcoin", notiz } });
        if (r && r.catch) r.catch((x) => OK.meldung("Fehler: " + (x && x.message || x)));
      } catch (x) { OK.meldung("Fehler: " + (x && x.message || x)); }
    });
    $("#bz-qr").addEventListener("click", () => {
      const s = lesen(); if (s === null) return;
      const notiz = $("#bz-notiz").value.trim();
      const uri = "bitcoin:" + a + "?amount=" + btcZahl(s, false) + (notiz ? "&message=" + encodeURIComponent(notiz) : "");
      OK.blatt('<h2 class="sx-name">Bitte zahl mir</h2><div class="k-qr k-qr-blatt" id="bz-bild" data-qr="' + esc(uri) + '"></div>' +
        '<p class="k-betrag k-mitte">' + esc(btcText(s)) + '</p><p class="k-sats k-mitte">' + esc(satsText(s)) + "</p>" +
        (notiz ? '<p class="k-hinweis k-mitte">' + esc(notiz) + "</p>" : "") +
        '<p class="k-adresse k-adresse-blatt">' + gruppiert(a) + "</p>" +
        '<p class="k-hinweis k-mitte">Der andere scannt diesen Code mit seiner Bitcoin-Wallet – Betrag und Adresse sind dann schon eingetragen.</p>' +
        '<button class="knopf" data-zu>Schließen</button>');
    });
  }

  let zahlung = null;
  function zahlenStart() {
    const w = offen; if (!istBtc(w)) return;
    scannen((b64) => zahlungLesen(w, b64), { titel: "Zahlungsauftrag scannen", text: "QR-Code des Zahlungsauftrags aus dem Kurier ins Bild halten", teil: auftragSammler() });
  }
  function zahlungFehler(titel, text) {
    zahlung = null;
    $("#z-stand").textContent = "Zahlung";
    $("#z-inhalt").innerHTML = '<div class="k-feld"><div class="k-warnbox"><b>' + esc(titel) + "</b>" + (text ? "<br>" + esc(text) : "") + "</div>" +
      '<p class="k-hinweis">Es wurde nichts unterschrieben.</p><button class="knopf k-breit k-los" id="z-abbrechen">Zurück</button></div>';
  }
  function buchName(adr) {
    const a = /^bc1/i.test(adr) ? adr.toLowerCase() : adr;
    const e = buch.filter((x) => x.netz === "Bitcoin" && (/^bc1/i.test(x.adresse) ? x.adresse.toLowerCase() : x.adresse) === a)[0];
    return e ? e.name : "";
  }
  function eigeneNr(w, adr) { for (let i = 0; i <= w.btc.empf + LUECKE; i++) if (window.BTC.adresse(w.btc.zpub, i, 0) === adr) return i + 1; return 0; }
  async function zahlungLesen(w, b64) {
    let B; try { B = await btcBereit(); } catch (x) { OK.meldung(x.message); return; }
    let pp = "";
    if (w.btc.mitPassphrase) { pp = await ppFragen(w); if (pp === null) return; }
    filmStopp();
    $("#z-stand").textContent = "Zahlung prüfen"; $("#z-inhalt").innerHTML = '<p class="leer">Wird gelesen …</p>'; OK.zeige("s-zahlung");
    await OK.warte(40);
    let l;
    try { l = B.psbtLesen(b64, woerterText(w), pp); }
    catch (x) { zahlungFehler("Diesen Zahlungsauftrag kann ich nicht lesen.", x && x.message); return; }
    if (!l.eigeneEingaenge) { zahlungFehler("Dieser Zahlungsauftrag gehört nicht zu dieser Wallet.", "Prüfe im Kurier, ob die richtige Wallet gewählt ist."); return; }
    if (l.eigeneEingaenge < l.eingaenge) { zahlungFehler("Ein Teil des Geldes in diesem Auftrag gehört nicht zu dieser Wallet.", "So kann die Zahlung nicht unterschrieben werden."); return; }
    if (l.gebuehr < NULL) { zahlungFehler("Dieser Zahlungsauftrag ist fehlerhaft.", "Es soll mehr ausgezahlt werden, als hineinkommt."); return; }
    { const alt = w.btc.betraege || {};
      if ((l.stuecke || []).some((x) => alt[x.op] !== undefined && alt[x.op] !== x.betrag)) {
        zahlungFehler("Dieser Zahlungsauftrag nennt für ein Guthaben-Stück einen anderen Betrag als ein früherer Auftrag.", "Das ist ein Angriffsversuch über den Kurier – NICHT unterschreiben. Kurier neu laden und den Auftrag neu bauen."); return;
      } }
    let anAndere = NULL, fremd = 0, nr = 0, h = "", weit = 0;
    const zeilen = l.ausgaenge.map((o) => {
      if (o.wechselgeld) {
        const grenze = wechselGrenze(w, o.kette);
        if (!(o.nr >= 0 && o.nr <= grenze)) { weit++; return { o, art: "weit", grenze }; }
        return { o, art: "zurueck" };
      }
      const selbst = eigeneNr(w, o.adresse); if (selbst) return { o, art: "selbst", nr: selbst };
      const name = buchName(o.adresse); anAndere += o.betrag;
      if (!name) fremd++;
      return { o, art: name ? "buch" : "fremd", name };
    });
    const andere = zeilen.filter((x) => x.art === "buch" || x.art === "fremd");
    for (const z of andere) {
      nr++;
      h += '<div class="gruppe">Empfänger' + (andere.length > 1 ? " " + nr : "") + "</div>" +
        '<div class="k-aus' + (z.art === "fremd" ? " k-aus-warn" : "") + '"><p class="k-adresse">' + gruppiert(z.o.adresse) + "</p>" +
        '<p class="k-betrag">' + esc(btcText(z.o.betrag)) + '</p><p class="k-sats">' + esc(satsText(z.o.betrag)) + "</p>" +
        (z.art === "buch" ? '<p class="k-name-gut">Aus deinem Adressbuch: <b>' + esc(z.name) + "</b></p>"
          : '<div class="k-warnbox"><b>Unbekannte Adresse.</b> Sie steht nicht in deinem Adressbuch. Vergleiche sie Zeichen für Zeichen mit dem Empfänger – ' +
          "am besten am Telefon oder persönlich. Schadsoftware tauscht gern Adressen aus.</div>") + "</div>";
    }
    for (const z of zeilen.filter((x) => x.art === "weit")) {
      h += '<div class="gruppe">Wechselgeld an ungewöhnliche Stelle</div><div class="k-aus k-aus-warn"><p class="k-betrag">' + esc(btcText(z.o.betrag)) + '</p><p class="k-sats">' + esc(satsText(z.o.betrag)) + "</p>" +
        '<div class="k-warnbox"><b>Achtung: Das Wechselgeld soll an eine ungewöhnliche Stelle (' + esc(z.o.pfad) + ").</b> Es gehört zwar zu deinen Wörtern, " +
        "aber Wallets suchen beim Wiederherstellen nur bis Nummer " + z.grenze + ". Dieses Geld wäre dann kaum noch auffindbar. " +
        "Unterschreib nur, wenn du das ganz bewusst so willst – sonst im Kurier einen neuen Auftrag machen.</div></div>";
    }
    for (const z of zeilen.filter((x) => x.art === "zurueck" || x.art === "selbst")) {
      h += '<div class="gruppe">Zurück an dich</div><div class="k-aus"><p class="k-betrag">' + esc(btcText(z.o.betrag)) + '</p><p class="k-sats">' + esc(satsText(z.o.betrag)) + "</p>" +
        '<p class="k-hinweis">' + (z.art === "zurueck" ? "Wechselgeld an deine eigene Adresse (" + esc(z.o.pfad) + ")" : "An deine eigene Empfangsadresse Nr. " + z.nr) + "</p></div>";
    }
    const hoch = (l.gebuehr * BigInt(10) > anAndere && l.gebuehr > BigInt(20000)) || l.gebuehr > BigInt(500000);
    h += '<div class="gruppe">Gebühr ans Netzwerk</div><div class="k-aus' + (hoch ? " k-aus-warn" : "") + '"><p class="k-betrag">' + esc(btcText(l.gebuehr)) + "</p>" +
      '<p class="k-sats">' + esc(satsText(l.gebuehr)) + "</p>" +
      (hoch ? '<div class="k-warnbox"><b>Die Gebühr ist ungewöhnlich hoch.</b> Prüfe im Kurier, ob das so gewollt ist.</div>' : "") + "</div>";
    h += '<div class="k-summe"><span class="etk">Insgesamt verlässt deine Wallet</span><p class="k-betrag">' + esc(btcText(anAndere + l.gebuehr)) + "</p>" +
      '<p class="k-sats">' + esc(satsText(anAndere + l.gebuehr)) + "</p></div>" +
      '<p class="k-hinweis k-feld">Bezahlt aus ' + l.eingaenge + (l.eingaenge === 1 ? " Betrag" : " Beträgen") + " deiner Wallet „" + esc(w.name) + "“.</p>" +
      (fremd ? '<div class="k-feld"><div class="k-warnbox"><b>' + (fremd === 1 ? "Ein Empfänger steht" : fremd + " Empfänger stehen") +
        " nicht in deinem Adressbuch.</b> Unterschreib nur, wenn du die Adresse sicher geprüft hast.</div></div>" : "") +
      '<div class="k-feld"><button class="knopf voll k-breit k-los" id="z-unterschreiben">Unterschreiben</button><button class="knopf k-breit" id="z-abbrechen">Abbrechen</button></div>';
    zahlung = { w, b64, pp, l, anAndere, fremd, weit, zeilen };
    $("#z-inhalt").innerHTML = '<p class="k-text k-feld">Das steht im Zahlungsauftrag aus dem Kurier. Prüf jede Zeile – erst dann unterschreiben.</p>' + h;
    $("#z-inhalt").scrollTop = 0;
  }
  async function unterschreiben() {
    const z = zahlung; if (!z) return;
    if (z.weit && (!(await OK.frage("Wechselgeld an ungewöhnliche Stelle", "Ein Teil deines Geldes soll an eine Stelle gehen, die Wallets beim Wiederherstellen " +
      "normalerweise nicht absuchen. Das ist ungewöhnlich und kann ein Zeichen für einen manipulierten Zahlungsauftrag sein.<br><br>Wirklich so unterschreiben?",
      "Ja, bewusst so", true)) || zahlung !== z)) return;
    const ja = await OK.frage("Jetzt unterschreiben?", "Du zahlst <b>" + esc(btcText(z.anAndere)) + "</b> plus <b>" + esc(btcText(z.l.gebuehr)) + "</b> Gebühr. " +
      "Hat der Kurier die Zahlung abgeschickt, kann sie niemand zurückholen." +
      (z.fremd ? '<br><br><span class="k-warn">Achtung: ' + (z.fremd === 1 ? "Ein Empfänger steht" : z.fremd + " Empfänger stehen") + " nicht in deinem Adressbuch.</span>" : ""),
    "Ja, unterschreiben");
    if (!ja || zahlung !== z) return;
    $("#z-inhalt").innerHTML = '<p class="leer">Wird unterschrieben …</p>'; await OK.warte(40);
    let u;
    try { u = window.BTC.unterschreiben(z.b64, woerterText(z.w), z.pp); }
    catch (x) { zahlungFehler("Unterschreiben hat nicht geklappt.", x && x.message); return; }
    zahlung = null;
    { const b = z.w.btc.betraege || (z.w.btc.betraege = {});
      for (const x of (z.l && z.l.stuecke) || []) b[x.op] = x.betrag;
      const ks = Object.keys(b); if (ks.length > 800) for (const k of ks.slice(0, ks.length - 800)) delete b[k];
      }
    let hoechste = typeof z.w.btc.wechsel === "number" ? z.w.btc.wechsel : -1;
    for (const x of z.zeilen || []) if ((x.art === "zurueck" || x.art === "weit") && x.o.kette === 1 && x.o.nr >= 0 && x.o.nr < WECHSEL_MERKEN_MAX) hoechste = Math.max(hoechste, x.o.nr);
    z.w.btc.wechsel = hoechste;
    walletsSichern().catch(() => OK.meldung("Wechselgeld-Nummer und Beträge ließen sich nicht speichern."));
    $("#z-stand").textContent = "Unterschrieben";
    const texte = teilen(TX_VOR, u.hex);
    $("#z-inhalt").innerHTML = '<div class="k-feld"><h2 class="titel sx-name k-name">Unterschrieben</h2></div>' +
      '<p class="k-text k-feld">Jetzt mit dem Kurier scannen – er schickt die Zahlung ab.</p>' +
      '<div class="k-film" id="z-film"></div>' +
      (texte.length > 1 ? '<p class="k-hinweis k-feld">Die Zahlung ist zu groß für einen Code: ' + texte.length + " Teile wechseln von selbst. Halte den Kurier einfach drauf, bis er alle hat.</p>" : "") +
      '<p class="k-hinweis k-feld">Erst wenn der Kurier sie abschickt, geht das Geld los. Diese Seite wird nicht gespeichert – zum erneuten Zeigen den Auftrag einfach nochmal scannen.</p>' +
      '<div class="gruppe">Zahlungs-Nummer (txid)</div><p class="k-feld k-txid">' + esc(u.txid) + "</p>" +
      '<div class="k-feld"><button class="knopf voll k-breit k-los" id="z-fertig">Fertig</button></div>';
    filmZeigen($("#z-film"), texte);
    $("#z-inhalt").scrollTop = 0;
    OK.sx();
  }
  function zahlungZu() {
    filmStopp(); zahlung = null; $("#z-inhalt").innerHTML = "";
    if (offen && wallets.indexOf(offen) >= 0) { walletBauen(); OK.zeige("s-wallet"); } else { OK.zeige("s-haupt"); listeBauen(); }
  }
  function zKlick(e) {
    const k = e.target.closest("button"); if (!k) return;
    if (k.id === "z-unterschreiben") unterschreiben();
    else if (k.id === "z-abbrechen" || k.id === "z-fertig") zahlungZu();
  }
  function wKlick(e) {
    const k = e.target.closest("button"); if (!k) return;
    if (k.id === "w-empfangen") empfangen();
    else if (k.id === "w-zahlen") zahlenStart();
    else if (k.id === "w-bitte") bitteZahl();
    else if (k.id === "w-konto") kontoCode();
    else if (k.id === "w-einrichten") btcEinrichten();
  }

  OK.start(async () => {
    await laden(); listeBauen();
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) walletOeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", walletDruck);
    $("#menue").addEventListener("click", info);
    $("#neu").addEventListener("click", neuAuswahl);
    OK.ausOffkeySymbol($("#neu"));
    $("#w-inhalt").addEventListener("click", wKlick);
    $("#n-zurueck").addEventListener("click", nZurueck);
    $("#n-inhalt").addEventListener("click", nKlick);
    $("#n-inhalt").addEventListener("pointerdown", (e) => { if (e.target.closest("[data-wort]")) e.preventDefault(); });
    $("#n-inhalt").addEventListener("input", (e) => {
      const ein = e.target; if (!ein.classList.contains("k-w-ein")) return;
      if (!nEinfuegen(ein)) vorschlagZeigen(ein);
    });
    $("#n-inhalt").addEventListener("change", (e) => { if (e.target.id === "n-anzahl") nFelder(+e.target.value, OK.$$("#n-woerter .k-w-ein").map((x) => x.value)); });
    $("#n-inhalt").addEventListener("focusout", (e) => {
      const ein = e.target; if (!ein.classList || !ein.classList.contains("k-w-ein")) return;
      setTimeout(() => { if (document.activeElement === ein || !ein.isConnected) return; vorschlagWeg(); wortFertig(ein); }, 180);
    });
    $("#n-inhalt").addEventListener("keydown", (e) => {
      const ein = e.target; if (e.key !== "Enter" || !ein.classList.contains("k-w-ein")) return;
      e.preventDefault();
      const v = $(".k-vorschlag [data-wort]", ein.closest(".k-wort")); if (v) ein.value = v.getAttribute("data-wort");
      vorschlagWeg(); wortFertig(ein); naechstesFeld(ein);
    });
    $("#z-zurueck").addEventListener("click", zahlungZu);
    $("#z-inhalt").addEventListener("click", zKlick);
    $("#zum-buch").addEventListener("click", () => { buchBauen(); OK.zeige("s-buch"); });
    $("#w-zurueck").addEventListener("click", walletZu);
    $("#w-mehr").addEventListener("click", walletMehr);
    $("#e-zurueck").addEventListener("click", editZurueck);
    $("#e-sichern").addEventListener("click", editSichern);
    $("#e-sichern-oben").addEventListener("click", editSichern);
    $("#e-adr-plus").addEventListener("click", () => { const d = adrZeile(""); $(".k-adr", d).focus(); });
    $("#e-netz").addEventListener("change", () => { geaendertFlag = true; adrHinweise(); });
    $("#e-anzahl").addEventListener("change", () => { geaendertFlag = true; woerterFelder(+$("#e-anzahl").value, woerterJetzt()); });
    $("#e-adressen").addEventListener("change", (e) => { if (e.target.classList.contains("k-adr")) { e.target.value = adresseSauber(e.target.value).adresse; adrHinweise(); } });
    $("#s-edit").addEventListener("input", (e) => { geaendertFlag = true; if (e.target.classList.contains("k-adr")) adrHinweise(); wortEingabe(e); });
    $("#e-adressen").addEventListener("click", (e) => {
      const k = e.target.closest(".k-scan"); if (!k) return;
      const ein = $(".k-adr", k.closest(".k-adr-block"));
      scannen((r) => {
        ein.value = r.adresse; geaendertFlag = true;
        if (r.netz && OK.$$("#e-adressen .k-adr").indexOf(ein) === 0) $("#e-netz").value = r.netz;
        adrHinweise();
      });
    });
    $("#b-zurueck").addEventListener("click", () => OK.zeige("s-haupt"));
    $("#b-liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) eintragZeigen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#b-liste"), ".zeile[data-id]", empfaengerDruck);
    $("#b-neu").addEventListener("click", () => eintragNeu());
    $("#k-zu").addEventListener("click", scanZu);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { scanZu(); sofortVerbergen(); } });
    window.addEventListener("blur", sofortVerbergen);
    window.addEventListener("pagehide", sofortVerbergen);
    document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".k-zeigen"); if (b) { e.preventDefault(); zeigenUmschalten(b); } });
  });
})();
