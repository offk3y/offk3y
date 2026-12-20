"use strict";
(function () {
  const ZEICHEN = 300, TEMPO = 2;
  const MARKE = "OKQS1";
  let stufe = 0;
  let paket = null, wartend = null, sammlung = null, filmUhr = null, kameraUns = false;
  const fertigIds = new Map();

  const text = (id, t) => { const e = $(id); if (e) e.textContent = t || ""; };
  const sichtbar = (id, ja) => { const e = $(id); if (e) e.classList.toggle("weg", !ja); };

  function filmMass(teile, stufen) {
    for (const st of stufen) {
      try { let v = 1; for (const t of teile) { const q = qrcode(0, st); q.addData(t, "Byte"); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); } return { st, v }; }
      catch (x) {   }
    }
    return null;
  }
  function filmTeile(b64, art, sha, bytes) {
    const id = sha.slice(0, 4), stuecke = [];
    for (let q = 0; q < b64.length; q += ZEICHEN) stuecke.push(b64.slice(q, q + ZEICHEN));
    const n = stuecke.length + 1;
    return ["QRS." + id + ".0/" + n + "." + JSON.stringify({ art, sha, bytes })].concat(stuecke.map((s, k) => "QRS." + id + "." + (k + 1) + "/" + n + "." + s));
  }
  function malen(t, fm) {
    const qr = qrcode(fm.v, fm.st); qr.addData(t, "Byte"); qr.make();
    const n = qr.getModuleCount(), rand = 4, px = Math.max(4, Math.floor(1100 / (n + 2 * rand))), c = $("#qs-leinwand");
    c.width = c.height = (n + 2 * rand) * px;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#000";
    for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (qr.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
  }
  function filmStart(teile) {
    filmStopp();
    const fm = filmMass(teile, ["M", "L"]);
    if (!fm) throw "Der Anmelde-Code ließ sich nicht zeichnen.";
    let i = 0;
    const weiter = () => { malen(teile[i], fm); i = (i + 1) % teile.length; };
    weiter(); filmUhr = setInterval(weiter, Math.round(1000 / TEMPO));
    window.qsFilmTeile = teile;
  }
  function filmStopp() { clearInterval(filmUhr); filmUhr = null; }

  const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  async function gidVon(s) { return b2hex((await sha256(verbinden(text2b("QRKG"), vonB64u(s.enc), vonB64u(s.sig)))).subarray(0, 8)); }
  async function filmOeffnen(b64, kopf) {
    const roh = vonB64u(b64);
    if (roh.length !== kopf.bytes || b2hex(await sha256(roh)) !== kopf.sha) throw "Film unvollständig – Kamera weiter ruhig auf den Laptop halten.";
    if (roh.length < MARKE.length + 64 || dekodierer.decode(roh.subarray(0, MARKE.length)) !== MARKE) throw "Das ist kein Schlüssel-Film der Werkstatt.";
    const koerper = roh.subarray(0, roh.length - 64), sig = roh.subarray(roh.length - 64);
    const pub = await crypto.subtle.importKey("raw", vonB64u(SERVER.siegel), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, koerper)) throw "Dieser Film ist nicht von deiner Werkstatt – nichts übernommen.";
    return JSON.parse(dekodierer.decode(koerper.subarray(MARKE.length)));
  }

  function kameraAuf() {
    kameraUns = true;
    if (typeof kameraVorher === "function") kameraVorher();
    kameraStart("schluessel");
  }
  function kameraZu() { kameraUns = false; if (scanAktiv || kameraStartet) kameraStop(); }
  setInterval(() => { document.body.classList.toggle("qs-scan", kameraUns && !!(scanAktiv || kameraStartet)); if (kameraUns && !scanAktiv && !kameraStartet && !scanPruefung) kameraUns = false; }, 200);
  const stil = document.createElement("style");
  stil.textContent = "body.qs-scan #s-haupt.weg{display:block !important}body.qs-scan #s-haupt{z-index:100 !important}" +
    "body.qs-scan #s-haupt > *:not(#kamera-box){visibility:hidden !important}body.qs-scan #s-setup{visibility:hidden !important}" +
    "#qs-zeigen{text-align:center}#qs-leinwand{display:block;width:min(86vw,330px);height:min(86vw,330px);margin:12px auto;background:#fff;border-radius:10px}" +
    "#setup-vorrat .qs-wlan{display:block;margin:18px auto 0;width:auto;min-height:0;padding:6px 14px;font-size:13px;opacity:.75}";
  document.head.appendChild(stil);

  const vorherHinweis = scanHinweis;
  scanHinweis = function (z) {
    if (z !== "schluessel") return vorherHinweis(z);
    return stufe === 3 ? "Antwort-Code am Laptop vorhalten" : "Schlüssel-Film am Laptop vorhalten";
  };
  const vorherScan = scanTextVerarbeiten;
  scanTextVerarbeiten = function (t) {
    const roh = String(t || "").trim();
    if (scanZweck !== "schluessel" || !kameraUns) return vorherScan(t);
    if (roh.startsWith("QRS.")) { teil(roh); return; }
    kameraWarnung("Das ist nicht der Film der Werkstatt – am Laptop „Neuer Schlüssel“ anklicken.");
  };
  function fortschritt(t) {
    const z = $("#kamera-zweck"); if (!z) return;
    clearTimeout(kameraWarnZeit); z.classList.remove("warnung"); if (z.textContent !== t) z.textContent = t;
  }
  async function teil(t) {
    const m = /^QRS\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/.exec(t);
    if (!m) return;
    if (fertigIds.has(m[1])) {
      if (stufe === 3 && fertigIds.get(m[1]) === "schluessel") kameraWarnung("Der Laptop zeigt noch den Schlüssel-Film – erst den Anmelde-Code vor die Kamera des Laptops halten.");
      return;
    }
    const id = m[1], nr = +m[2], n = +m[3];
    if (!sammlung || sammlung.id !== id) sammlung = { id, n, t: new Map() };
    sammlung.t.set(nr, m[4]);
    let kopf = null;
    try { kopf = sammlung.t.has(0) ? JSON.parse(sammlung.t.get(0)) : null; } catch (x) { kopf = null; }
    const soll = stufe === 3 ? "antwort" : "schluessel";
    if (kopf && kopf.art !== soll) {
      sammlung = null;
      kameraWarnung(kopf.art === "schluessel" ? "Der Laptop zeigt noch den Schlüssel-Film – erst den Anmelde-Code vor die Kamera des Laptops halten."
        : kopf.art === "antwort" ? "Das ist die Antwort für ein anderes Gerät – am Laptop „Nächstes iPhone“ anklicken." : "Das ist nicht der Film der Werkstatt.");
      return;
    }
    fortschritt((soll === "antwort" ? "Antwort: " : "Schlüssel-Film: ") + sammlung.t.size + " von " + n + " Teilen – Kamera ruhig halten");
    if (sammlung.t.size < n || !kopf) return;
    const s = sammlung; sammlung = null;
    let b64 = ""; for (let k = 1; k < s.n; k++) b64 += s.t.get(k);
    scanPruefung = true;
    try {
      const inhalt = await filmOeffnen(b64, kopf);
      fertigIds.set(id, kopf.art);
      if (stufe === 1) await paketGelesen(inhalt);
      else if (stufe === 3) await antwortGelesen(inhalt);
    } catch (x) {
      if (typeof x !== "string") protokoll("QR-Schlüssel: " + ((x && x.message) || x));
      if (scanAktiv) kameraWarnung(typeof x === "string" ? x : "Film unvollständig – Kamera weiter ruhig auf den Laptop halten.");
      else text("#f-vorrat", fehlerText(x));
    } finally { scanPruefung = false; }
  }

  async function wartendeSchluessel() {
    const k = await geraetSchluesselSichern();
    if (!k) throw "Dieses Handy kann den Geräte-Schlüssel nicht speichern – App schließen, neu öffnen und nochmal „Schlüssel holen“ tippen.";
    try {
      const roh = await lesen("vorident_qr");
      const s = roh && roh.geraet ? await auspackenJson(k, roh.geraet) : null;
      if (s && s.enc && s.sig && s.encD && s.sigD) return s;
    } catch (x) {   }
    const s = await geraetSchluesselNeu();
    await schreiben("vorident_qr", { geraet: await einpackenJson(k, s) });
    return s;
  }
  async function paketGelesen(inhalt) {
    const p = inhalt && inhalt.p;
    if (inhalt.art !== "schluessel" || !p || !p.tagmodus || !p.werkstatt || !p.saat) throw "Das ist kein Schlüssel-Film der Werkstatt.";
    paket = p;
    kameraZu();
    wartend = await wartendeSchluessel();
    const anm = text2b(JSON.stringify({ art: "anmeldung", enc: wartend.enc, sig: wartend.sig, name: werkstattName(), handy: handyTyp() }));
    const b64 = b64u(anm);
    filmStart(filmTeile(b64, "anmeldung", b2hex(await sha256(anm)), anm.length));
    stufe = 2;
    ansicht();
  }
  async function antwortGelesen(a) {
    if (a.art !== "antwort" || !/^[0-9a-f]{16}$/.test(String(a.gid || ""))) throw "Das ist kein Antwort-Code der Werkstatt.";
    if (!wartend || !paket) throw "Bitte nochmal von vorn: „Schlüssel holen“.";
    if (a.gid !== await gidVon(wartend)) throw "Das ist die Antwort für ein anderes Gerät – am Laptop „Nächstes iPhone“ anklicken.";
    kameraZu();
    text("#o-vorrat", "Prüfe Offline-Betrieb …");
    try {
      await vorratSchreiben(paket);
      if (!(await offlineBereit())) throw "Schlüssel sind da, aber der Offline-Speicher ist noch nicht bestätigt – App schließen, im WLAN neu öffnen und nochmal „Schlüssel holen“ tippen.";
      await vorIdentAblegen(wartend, a);
      await schreiben("vorident_qr", null);
    } catch (x) { text("#o-vorrat", ""); stufe = 0; ansicht(); text("#f-vorrat", fehlerText(x)); return; }
    text("#o-vorrat", "");
    stufe = 0; paket = null; wartend = null; ansicht();
    await setupVorbereiten();
  }
  function ansicht() {
    const zwei = stufe === 2;
    sichtbar("#qs-zeigen", zwei);
    sichtbar("#b-vorrat", !zwei);
    sichtbar("#qs-hinweis", !zwei);
    if (!zwei) filmStopp();
    text("#qs-zeigen-text", zwei ? "Schlüssel-Film gelesen ✓ Halte jetzt diesen Bildschirm vor die Kamera des Laptops. Zeigt der Laptop „Gerät angemeldet ✓“, tippe auf „Antwort scannen“." : "");
  }
  $("#b-vorrat").onclick = () => {
    text("#f-vorrat", ""); text("#o-vorrat", "");
    if (!SERVER.siegel) { text("#f-vorrat", "Dieser Fassung fehlt der Werkstatt-Schlüssel – so lässt sich das Gerät nicht einrichten."); return; }
    stufe = 1; sammlung = null; fertigIds.clear(); ansicht();
    kameraAuf();
  };
  $("#b-qs-antwort").onclick = () => { text("#f-vorrat", ""); filmStopp(); stufe = 3; sammlung = null; kameraAuf(); };
  $("#b-qs-zurueck").onclick = () => { stufe = 0; paket = null; text("#f-vorrat", ""); ansicht(); };
  const stopKnopf = $("#b-kamera-stop"), vorherStopp = stopKnopf.onclick;
  stopKnopf.onclick = () => {
    if (!kameraUns) return vorherStopp();
    kameraZu();
    if (stufe === 3) { stufe = 2; filmStart(window.qsFilmTeile); }
    else stufe = 0;
    ansicht();
  };
  window.qsTeil = (t) => teil(String(t || "").trim());
  window.qsStufe = () => stufe;
})();
