(function () {
  "use strict";
  const RUNDEN = 600000, PW_MIN = 12, FEHL_MAX = 5, FEHL_PAUSE_MS = 15 * 60000, SPEICHER = "ow_schluessel";
  const ECDSA = { name: "ECDSA", namedCurve: "P-256" }, ECDH = { name: "ECDH", namedCurve: "P-256" };
  const te = new TextEncoder(), td = new TextDecoder();
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const wann = (ms) => new Date(ms).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const nrGeraet = (g) => String(g || "").slice(0, 8).toUpperCase();
  const owNamen = () => { try { return JSON.parse(localStorage.getItem("ow_namen") || "{}") || {}; } catch (x) { return {}; } };
  const owName = (g) => owNamen()[String(g || "").slice(0, 8)] || "";
  const owAntworten = () => { try { return JSON.parse(localStorage.getItem("ow_antworten") || "{}") || {}; } catch (x) { return {}; } };
  const zufallHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
  const ARTEN = { sperren: "Gerät sperren", freigeben: "Gerät entsperren", laufzeit: "Laufzeit verlängern", frist: "Aktivierung wieder freigeben",
                  codes: "Aufladecodes erzeugen", anmeldung: "Neue Geräte zulassen (30 Min.)" };
  let sig = null, dh = null, pubSig = "", sitzung = "", sitzungBis = 0, letztT = 0, reihe = Promise.resolve();
  let stand = null, probleme = [], klar = {}, offenG = null, ansicht = "", eingaben = {}, bilder = {};

  const stil = document.createElement("style");
  stil.textContent = "#ow{position:fixed;top:0;right:0;bottom:0;left:0;z-index:92;background:#000;color:var(--ok-weiss,#e6f9ff);overflow-y:auto;-webkit-overflow-scrolling:touch;" +
    "padding:calc(env(safe-area-inset-top,0px) + 4px) 16px calc(env(safe-area-inset-bottom,0px) + 28px);font:300 15px var(--sans);box-sizing:border-box}" +
    "#ow.weg{display:none}#ow .ow-kopf{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--ok-linie);padding:8px 0;position:sticky;top:0;background:#000;z-index:2}" +
    "#ow .ow-kopf b{font:500 13px var(--mono);letter-spacing:.2em;color:var(--ok-eis-hell)}#ow-zu{background:none;border:0;color:var(--ok-eis-hell);font-size:30px;line-height:1;width:44px;height:44px;padding:0}" +
    "#ow h3{font:500 11px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--ok-leise);margin:24px 0 6px}#ow p{color:var(--text-2);line-height:1.45;margin:8px 0}" +
    "#ow .ow-knopf{display:block;width:100%;margin:10px 0;padding:13px 14px;border:1px solid var(--ok-eis);background:rgba(60,196,245,.06);color:var(--ok-eis-hell);font:500 12px var(--mono);letter-spacing:.16em;text-transform:uppercase;border-radius:0}" +
    "#ow .ow-knopf:active{background:rgba(60,196,245,.16)}#ow .ow-knopf.rot{border-color:var(--ok-rot);color:var(--ok-rot);background:rgba(255,93,93,.06)}" +
    "#ow .ow-knopf.klein{display:inline-block;width:auto;margin:8px 8px 0 0;padding:9px 12px;font-size:11px;letter-spacing:.12em}#ow .ow-knopf:disabled{opacity:.4}" +
    "#ow .ow-knopf.leise{border-color:var(--ok-linie);color:var(--ok-leise);background:none}" +
    "#ow input,#ow textarea{width:100%;box-sizing:border-box;margin:6px 0;padding:12px;background:#000;border:1px solid var(--ok-linie);color:var(--ok-weiss);font:300 16px var(--sans);border-radius:0}" +
    "#ow .ow-bild{display:block;max-width:100%;max-height:340px;margin:8px 0;border:1px solid var(--ok-linie)}#ow .ow-bild.gross{max-height:none}#ow textarea{min-height:84px;resize:vertical}#ow .ow-zeile{border-bottom:1px solid var(--ok-linie2);padding:12px 0}#ow .ow-zeile b{font-weight:500;color:var(--ok-weiss)}" +
    "#ow .ow-leise{color:var(--ok-leise);font-size:13px}#ow .ow-rot{color:var(--ok-rot)}#ow .ow-ok{color:var(--ok-eis)}#ow .ow-nr{font:500 14px var(--mono);letter-spacing:.08em}" +
    "#ow .ow-text{white-space:pre-wrap;word-break:break-word;margin:8px 0;color:var(--ok-weiss)}#ow .ow-meldung{min-height:1.3em;color:var(--ok-eis-hell);font-size:14px;margin:8px 0}" +
    "#ow .ow-meldung.fehler{color:var(--ok-rot)}#ow-qr{display:block;margin:14px auto;background:#fff;padding:10px;image-rendering:pixelated;max-width:100%;box-sizing:border-box}" +
    "#ow .ow-reihe{display:flex;flex-wrap:wrap;align-items:center;gap:0}#ow .ow-reihe input{width:90px;margin:8px 8px 0 0}" +
    "#ow .ow-geheim{-webkit-text-security:disc}#ow-kamera{position:fixed;top:0;right:0;bottom:0;left:0;z-index:3;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}" +
    "#ow-leiste{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);z-index:4;padding:12px 14px;background:#02141d;border:1px solid var(--ok-eis);" +
    "color:var(--ok-eis-hell);font:400 14px var(--sans);line-height:1.35}#ow-leiste.fehler{border-color:var(--ok-rot);color:#ffd6d2;background:#1d0606}#ow-leiste.weg{display:none}" +
    "#ow-kamera.weg{display:none}#ow-kamera video{width:100%;max-width:420px;border:1px solid var(--ok-linie);background:#000}#ow-kamera p{text-align:center;max-width:420px}" +
    "#m-onlinewerkstatt{display:block;width:100%;margin:10px 0 4px;padding:13px 14px;min-height:0;border:1px solid var(--ok-gold,#e8b830);border-radius:0;background:rgba(232,184,48,.05);" +
    "color:var(--ok-gold,#e8b830);font:500 12px var(--mono);letter-spacing:.16em;text-transform:uppercase;text-align:center}#m-onlinewerkstatt.weg{display:none}";
  document.head.appendChild(stil);
  const ow = document.createElement("div");
  ow.id = "ow"; ow.className = "weg"; ow.setAttribute("role", "dialog"); ow.setAttribute("aria-label", "Online-Werkstatt");
  ow.innerHTML = '<div class="ow-kopf"><b>ONLINE-WERKSTATT</b><button id="ow-zu" type="button" aria-label="Schließen">×</button></div><div id="ow-inhalt"></div>' +
    '<div id="ow-kamera" class="weg"><video id="ow-video" playsinline muted autoplay></video><p id="ow-kamera-text"></p><button class="ow-knopf leise" id="ow-kamera-zu" type="button">Abbrechen</button></div>' +
    '<div id="ow-leiste" class="weg" role="status"></div>';
  (document.querySelector("main") || document.body).appendChild(ow);
  const $o = (s) => ow.querySelector(s);
  const inhalt = (html) => { $o("#ow-inhalt").innerHTML = html; };
  let leisteUhr = null;
  function meldung(t, fehler) {
    const e = $o("#ow-meldung"); if (e) { e.textContent = t || ""; e.className = "ow-meldung" + (fehler ? " fehler" : ""); }
    const l = $o("#ow-leiste"); clearTimeout(leisteUhr);
    l.textContent = t || ""; l.className = t ? (fehler ? "fehler" : "") : "weg";
    if (t) leisteUhr = setTimeout(() => { l.className = "weg"; }, fehler ? 12000 : 6000);
  }

  const knopf = document.createElement("button");
  knopf.id = "m-onlinewerkstatt"; knopf.type = "button"; knopf.className = "weg"; knopf.textContent = "Online-Werkstatt";
  { const p = document.getElementById("m-problem-knopf"); if (p) p.insertAdjacentElement("afterend", knopf); }
  const knopfZeigen = () => knopf.classList.add("weg");
  { const m = document.getElementById("s-menue"); if (m && window.MutationObserver) new MutationObserver(knopfZeigen).observe(m, { attributes: true, attributeFilter: ["class"] }); }
  knopfZeigen();

  async function pwSchluessel(pw, salz) {
    const basis = await crypto.subtle.importKey("raw", te.encode("OKOW1 " + pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: RUNDEN }, basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function schluesselNeu(pw) {
    const s = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
    const d = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
    const jwk = { s: await crypto.subtle.exportKey("jwk", s.privateKey), d: await crypto.subtle.exportKey("jwk", d.privateKey) };
    const salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await pwSchluessel(pw, salz), te.encode(JSON.stringify(jwk)));
    const e = { v: 1, salz: b64uKurz(salz), iv: b64uKurz(iv), ct: b64uKurz(new Uint8Array(ct)), fehl: 0, bis: 0,
                sig: b64uKurz(new Uint8Array(await crypto.subtle.exportKey("raw", s.publicKey))), dh: b64uKurz(new Uint8Array(await crypto.subtle.exportKey("raw", d.publicKey))) };
    jwk.s.d = ""; jwk.d.d = "";
    schreib(SPEICHER, e);
    return e;
  }
  async function schluesselOeffnen(pw) {
    const e = lies(SPEICHER, null);
    const klarText = await crypto.subtle.decrypt({ name: "AES-GCM", iv: vonB64u(e.iv) }, await pwSchluessel(pw, vonB64u(e.salz)), vonB64u(e.ct));
    const jwk = JSON.parse(td.decode(klarText));
    sig = await crypto.subtle.importKey("jwk", jwk.s, ECDSA, false, ["sign"]);
    dh = await crypto.subtle.importKey("jwk", jwk.d, ECDH, false, ["deriveBits"]);
    pubSig = e.sig;
  }
  const unterschreiben = async (text, k) => b64uKurz(new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k || sig, te.encode(text))));
  async function einrichtungsCode() {
    const e = lies(SPEICHER, null);
    const roh = kette(vonB64u(e.sig), vonB64u(e.dh), new Uint8Array(meineAdresse.match(/../g).map((x) => parseInt(x, 16))));
    const s = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sig, kette(te.encode("OKAD1"), roh)));
    return "OKAD1." + b64uKurz(kette(roh, s));
  }

  function rufen(was, daten) {
    const k = sig, sitz = was === "anmelden" ? "" : sitzung;
    const lauf = reihe.then(async () => {
      const t = Math.max(Date.now(), letztT + 1); letztT = t;
      const d = JSON.stringify(daten || {});
      const s = await unterschreiben("OKAS1|" + was + "|" + t + "|" + sitz + "|" + d, k);
      const a = await tagApi(was === "anmelden" ? "/api/tag/admin/anmelden" : "/api/tag/admin/rufen",
        { adr: meineAdresse, geheim, was, t, sitzung: sitz, d, sig: s }, (m) => meldung(m));
      if (a && a.abgelaufen && was !== "abmelden" && !ow.classList.contains("weg")) { sitzung = ""; setTimeout(anmeldenZeigen, 0); }
      return a || { ok: false, fehler: "Server nicht erreichbar" };
    });
    reihe = lauf.catch(() => {});
    return lauf;
  }
  async function auftragBauen(art, gid, m, n, oka) {
    const a = { v: 1, id: zufallHex(8), art, gid: gid || "", m: m || 0, n: n || 0, t: Date.now() };
    if (oka) a.oka = oka;
    const s = JSON.stringify(a);
    return { auftrag: s, asig: await unterschreiben("OKAB1|" + s) };
  }

  let strom = null, scanUhr = null;
  function kameraZu() {
    clearTimeout(scanUhr);
    if (strom) { for (const t of strom.getTracks()) t.stop(); strom = null; }
    $o("#ow-kamera").classList.add("weg");
  }
  function schluesselScannen(text) {
    return scannenIntern(text).catch((x) => { kameraZu(); meldung("Kamera ging nicht: " + (x && x.message || x), true); return null; });
  }
  function scannenIntern(text) {
    return new Promise(async (fertig, fehler) => { try {
      try { kameraStop(); } catch (x) {   }
      $o("#ow-kamera-text").textContent = text || "OFFK3Y-Schlüssel öffnen (3× klopfen, Muster) und den QR-Code hierher halten.";
      $o("#ow-kamera").classList.remove("weg");
      $o("#ow-kamera-zu").onclick = () => { kameraZu(); fertig(null); };
      try {
        strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (x) { kameraZu(); fertig(null); meldung("Kamera nicht verfügbar: " + (x && x.message || x) + " – in den Handy-Einstellungen OFFK3Y die Kamera erlauben.", true); return; }
      const v = $o("#ow-video"); v.srcObject = strom; try { await v.play(); } catch (x) {   }
      const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
      if (window.jsqrLaden) await window.jsqrLaden();
      (function schritt() {
        if (!strom) return;
        try {
          if (v.videoWidth) {
            const b = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight));
            c.width = Math.round(v.videoWidth * b); c.height = Math.round(v.videoHeight * b);
            g.drawImage(v, 0, 0, c.width, c.height);
            const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" });
            if (q && /^OKA1\.[A-Za-z0-9_-]{100,110}$/.test(q.data.trim())) { kameraZu(); fertig(q.data.trim()); return; }
            if (q && q.data) $o("#ow-kamera-text").textContent = "Das ist nicht der Code des OFFK3Y-Schlüssels.";
          }
        } catch (x) {   }
        scanUhr = setTimeout(schritt, 120);
      })();
    } catch (x) { fehler(x); } });
  }

  async function oeffnen() {
    if (!meineAdresse || !geheim) return;
    if (!window.kurzCode || !window.kurzCode.an()) {
      hinweisFenster("Kurz-Code nötig", "Die Online-Werkstatt öffnet nur mit eingeschaltetem Kurz-Code. Auf „OFFK3Y“ tippen → Sicherheit → „Kurz-Code“ einschalten.");
      return;
    }
    await window.kurzCode.sperren();
    ow.classList.remove("weg");
    if (!lies(SPEICHER, null)) einrichtenZeigen(); else if (sig) zugangPruefen(); else passwortZeigen();
  }
  function schliessen() {
    kameraZu(); ow.classList.add("weg");
    if (sitzung) rufen("abmelden", {}).catch(() => {});
    sig = null; dh = null; sitzung = ""; stand = null; probleme = []; klar = {}; eingaben = {}; bilder = {};
  }
  $o("#ow-zu").onclick = schliessen;
  knopf.onclick = () => { oeffnen().catch((x) => infoZeigen("Etwas ist schiefgelaufen")); };
  document.addEventListener("visibilitychange", () => { if (document.hidden && !ow.classList.contains("weg")) schliessen(); });

  function einrichtenZeigen() {
    ansicht = "einrichten";
    inhalt('<h3>Einrichten</h3><p>Hier entsteht der Admin-Schlüssel dieses OFFK3Y. Er wird mit einem <b>langen Online-Werkstatt-Passwort</b> verschlossen ' +
      '(mindestens ' + PW_MIN + ' Zeichen, nur im Kopf, <b>nicht</b> das Tresor-Passwort der Werkstatt). Ohne das Passwort ist der Schlüssel wertlos – auch für dich: ' +
      'vergessen = in der Offline-Werkstatt widerrufen und neu einrichten.</p>' +
      '<input id="ow-pw1" type="text" class="ow-geheim" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Online-Werkstatt-Passwort">' +
      '<input id="ow-pw2" type="text" class="ow-geheim" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Nochmal zur Kontrolle">' +
      '<button class="ow-knopf" id="ow-neu" type="button">Schlüssel erzeugen</button><div id="ow-meldung" class="ow-meldung"></div>');
    $o("#ow-neu").onclick = async () => {
      const a = $o("#ow-pw1").value, b = $o("#ow-pw2").value;
      if (a.length < PW_MIN) return meldung("Mindestens " + PW_MIN + " Zeichen.", true);
      if (a !== b) return meldung("Die beiden Eingaben sind nicht gleich.", true);
      $o("#ow-neu").disabled = true; meldung("Schlüssel wird erzeugt …");
      try { await schluesselNeu(a); await schluesselOeffnen(a); knopfZeigen(); codeZeigen(true); }
      catch (x) { $o("#ow-neu").disabled = false; meldung("Das hat nicht geklappt: " + (x && x.message || x), true); }
    };
  }
  async function codeZeigen(neu) {
    ansicht = "code";
    const code = await einrichtungsCode();
    inhalt('<h3>' + (neu ? "Schritt 2 – in der Offline-Werkstatt" : "Noch nicht eingerichtet") + '</h3>' +
      (neu ? "" : '<p class="ow-rot">Die Offline-Werkstatt kennt diesen Admin-Schlüssel noch nicht (oder der Zugang wurde widerrufen).</p>') +
      '<p>Offline-Werkstatt → <b>Einstellungen</b> → <b>Online-Werkstatt</b> → „Einrichten“ → diesen QR-Code vor die Kamera des Laptops halten. ' +
      'Danach den <b>OFFK3Y-Schlüssel</b> öffnen, 3 Sekunden auf seinen QR drücken (Einrichtungs-Code) und den ebenso zeigen. Dann ein Tagespaket hochladen – ab da gilt der Zugang.</p>' +
      '<canvas id="ow-qr"></canvas><p class="ow-leise">Der QR enthält nur öffentliche Schlüssel und die Nummer dieses OFFK3Y – kein Geheimnis.</p>' +
      '<button class="ow-knopf" id="ow-weiter" type="button">Weiter (schon eingerichtet)</button>' +
      '<button class="ow-knopf leise" id="ow-wegwerfen" type="button">Admin-Schlüssel auf diesem Handy löschen</button><div id="ow-meldung" class="ow-meldung"></div>');
    const q = qrcode(0, "M"); q.addData(code, "Byte"); q.make();
    const n = q.getModuleCount(), px = Math.max(3, Math.floor(Math.min(innerWidth - 52, 420) / n)), cv = $o("#ow-qr"), g = cv.getContext("2d");
    cv.width = cv.height = n * px; g.fillStyle = "#fff"; g.fillRect(0, 0, n * px, n * px); g.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(x * px, y * px, px, px);
    $o("#ow-weiter").onclick = zugangPruefen;
    $o("#ow-wegwerfen").onclick = wegwerfen;
  }
  async function wegwerfen() {
    const ja = await bestaetigen("Admin-Schlüssel löschen", "Der Admin-Schlüssel wird auf diesem Handy gelöscht. Danach geht die Online-Werkstatt erst wieder nach dem Neu-Einrichten (neuer QR in der Offline-Werkstatt).", "Löschen");
    if (!ja) return;
    schreib(SPEICHER, null); sig = null; dh = null; knopfZeigen(); einrichtenZeigen();
  }
  function passwortZeigen() {
    ansicht = "passwort";
    const e = lies(SPEICHER, null) || {};
    const pause = Number(e.bis || 0) - Date.now();
    inhalt('<h3>Passwort</h3><input id="ow-pw" type="text" class="ow-geheim" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Online-Werkstatt-Passwort">' +
      '<button class="ow-knopf" id="ow-auf" type="button">Öffnen</button><div id="ow-meldung" class="ow-meldung"></div>' +
      '<button class="ow-knopf leise" id="ow-wegwerfen" type="button">Passwort vergessen – Schlüssel löschen</button>');
    if (pause > 0) { $o("#ow-auf").disabled = true; meldung("Zu viele Fehlversuche – wieder ab " + new Date(e.bis).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " Uhr.", true); }
    $o("#ow-wegwerfen").onclick = wegwerfen;
    const los = async () => {
      if ($o("#ow-auf").disabled) return;
      $o("#ow-auf").disabled = true; meldung("Wird geprüft …");
      try {
        await schluesselOeffnen($o("#ow-pw").value);
        const s = lies(SPEICHER, null); s.fehl = 0; s.bis = 0; schreib(SPEICHER, s);
        zugangPruefen();
      } catch (x) {
        const s = lies(SPEICHER, null); s.fehl = (s.fehl || 0) + 1;
        if (s.fehl >= FEHL_MAX) { s.fehl = 0; s.bis = Date.now() + FEHL_PAUSE_MS; }
        schreib(SPEICHER, s);
        passwortZeigen(); if (!s.bis || s.bis < Date.now()) meldung("Passwort falsch.", true);
      }
    };
    $o("#ow-auf").onclick = los;
    $o("#ow-pw").onkeydown = (ev) => { if (ev.key === "Enter") los(); };
  }
  async function zugangPruefen() {
    inhalt('<div id="ow-meldung" class="ow-meldung">Frage den Server …</div>');
    const a = await tagApi("/api/tag/admin/zugang", { adr: meineAdresse, geheim }, (m) => meldung(m));
    if (!a || !a.ok) { inhalt('<div id="ow-meldung" class="ow-meldung fehler"></div><button class="ow-knopf" id="ow-nochmal" type="button">Nochmal</button>'); meldung((a && a.fehler) || "Server nicht erreichbar", true); $o("#ow-nochmal").onclick = zugangPruefen; return; }
    schreib("ow_zugang", !!a.ich);
    if (!a.ich || a.sig !== pubSig) { codeZeigen(false); return; }
    if (sitzung && Date.now() < sitzungBis) startZeigen(); else anmeldenZeigen();
  }
  function anmeldenZeigen() {
    ansicht = "anmelden";
    inhalt('<h3>Anmelden</h3><p>Den <b>OFFK3Y-Schlüssel</b> öffnen (3× klopfen, Muster) und seinen QR-Code scannen.</p>' +
      '<button class="ow-knopf" id="ow-scan" type="button">QR des OFFK3Y-Schlüssels scannen</button><div id="ow-meldung" class="ow-meldung"></div>');
    $o("#ow-scan").onclick = async () => {
      const oka = await schluesselScannen();
      if (!oka) return;
      meldung("Wird geprüft …");
      const a = await rufen("anmelden", { oka });
      if (!a.ok) return meldung(a.fehler || "Anmelden ging nicht", true);
      sitzung = a.sitzung; sitzungBis = Date.now() + (a.sekunden || 1200) * 1000 - 30000;
      startZeigen();
    };
  }

  async function startZeigen() {
    ansicht = "start";
    { const l = $o("#ow-leiste"); if (!l.classList.contains("fehler")) l.className = "weg"; }
    inhalt('<div id="ow-meldung" class="ow-meldung">Lade …</div>');
    const [s, p] = [await rufen("status", {}), { ok: true, probleme: [] }];
    if (ansicht !== "start") return;
    if (!s.ok) { meldung(s.fehler || "Status nicht geladen", true); return; }
    stand = s; probleme = (p && p.ok && p.probleme) || [];
    for (const x of probleme) if (!klar[x.id]) klar[x.id] = await problemOeffnen(x.c);
    for (const x of probleme) for (const n of x.n || []) if (!klar[x.id + "-" + n.t]) klar[x.id + "-" + n.t] = await problemOeffnen(n.c);
    for (const x of probleme) if (x.bild && !x.erledigt && bilder[x.id] === undefined) {
      const b = await rufen("bild", { id: x.id }); bilder[x.id] = (b && b.ok && b.b) ? await bildOeffnen(b.b) : "";
    }
    zeichnen();
  }
  function zeichnen() {
    const s = stand || {}, G = s.geraete || [], offenP = probleme.filter((x) => !x.erledigt);
    const rueck = s.rueck_offen ? '<span class="ow-rot">' + esc(s.rueck_offen) + " Ereignisse warten auf den Rückfilm</span>" : '<span class="ow-ok">Rückfilm gelesen ✓</span>';
    let h = '<div id="ow-meldung" class="ow-meldung"></div>' +
      '<div class="ow-zeile"><b>Tagespaket heute</b> ' + (s.paket_heute ? '<span class="ow-ok">da ✓</span>' : '<span class="ow-rot">fehlt</span>') +
      (s.vorrat_bis ? ' <span class="ow-leise">· Vorrat bis ' + esc(s.vorrat_bis) + "</span>" : "") + "<br>" + rueck +
      (s.rueck_zuletzt ? ' <span class="ow-leise">· zuletzt quittiert ' + wann(s.rueck_zuletzt) + "</span>" : "") +
      (s.srv_fp ? '<br><span class="ow-leise">Server-Schlüssel (Rückfilm) ' + esc(s.srv_fp) + " – muss zur Werkstatt passen</span>" : "") + "</div>";
    h += '<p class="ow-leise">Bestellungen, Support und Probleme liest und beantwortest du jetzt nur noch im Center deines Admin-OFFK3Y-Geräts (Chats BESTELLUNGEN, SUPPORT, PROBLEME). ' +
      "Hier gibt es nur noch Status und Sperren – alles andere machst du in der Offline-Werkstatt.</p>";
    const kaeufe = [];
    if (kaeufe.length) {
    h += "<h3>Bestellungen (" + kaeufe.length + ")</h3>";
    if (!kaeufe.length) h += '<p class="ow-leise">Keine offenen Bestellungen.</p>';
    for (const x of kaeufe.slice().reverse()) {
      const t = String((klar[x.id] || {}).x || "(nicht lesbar – für einen früheren Admin-Schlüssel verschlüsselt)").replace(/^Bestellung \(Homepage\)\n/, "");
      const [kopf, ...rest] = t.split("\n");
      h += '<div class="ow-zeile"><span class="ow-nr">Bestellung</span> <span class="ow-leise">· ' + wann(x.t) + "</span>" +
        '<div class="ow-text"><b>' + esc(kopf) + "</b>" + rest.map((z) => "<br>" + esc(z)).join("") + "</div>" +
        '<button class="ow-knopf klein leise" data-tun="erledigt" data-id="' + esc(x.id) + '" type="button">Erledigt</button></div>';
    }
    }
    const offenM = [];
    if (offenM.length) {
    for (const x of offenM.slice().reverse()) {
      const k = klar[x.id] || {};
      h += '<div class="ow-zeile"><span class="ow-nr">' + (x.k === "support" ? "Support (Homepage)" : "OFFK3Y " + esc(x.k)) + '</span> <span class="ow-leise">· ' + wann(x.t) +
        (x.antw ? " · " + esc(x.antw) + "× beantwortet" : "") + "</span>" +
        '<div class="ow-text">' + esc(k.x || "(nicht lesbar – für einen früheren Admin-Schlüssel verschlüsselt)").replace(/\n/g, "<br>") + "</div>" +
        (bilder[x.id] ? '<img class="ow-bild" src="' + esc(bilder[x.id]) + '" alt="Screenshot des Kunden">' : x.bild ? '<p class="ow-leise">Screenshot ließ sich nicht öffnen.</p>' : "") +
        (owAntworten()[x.id] || []).map((a) => ({ t: a.t, h: '<div class="ow-text ow-ok">↳ Deine Antwort (' + wann(a.t) + "): " + esc(a.x) + "</div>" }))
          .concat((x.n || []).map((n) => ({ t: n.t, h: '<div class="ow-text">↳ Kunde (' + wann(n.t) + "): " + esc((klar[x.id + "-" + n.t] || {}).x || "(nicht lesbar)") + "</div>" })))
          .sort((a, b) => a.t - b.t).map((v) => v.h).join("") +
        (k.k ? '<textarea data-antwort="' + esc(x.id) + '" autocomplete="off" maxlength="1500" placeholder="Antwort an diesen Kunden">' + esc(eingaben[x.id] || "") + "</textarea>" +
          '<button class="ow-knopf klein" data-tun="antworten" data-id="' + esc(x.id) + '" type="button">Antworten</button>' : "") +
        '<button class="ow-knopf klein leise" data-tun="erledigt" data-id="' + esc(x.id) + '" type="button">Erledigt</button></div>';
    }
    }
    h += "<h3>Geräte (" + G.length + ")</h3>";
    for (const g of G) {
      const auf = offenG === g.g;
      h += '<div class="ow-zeile" data-geraet="' + esc(g.g) + '"><span class="ow-nr">Gerät ' + esc(nrGeraet(g.g)) + "</span> " +
        (owName(g.g) ? '<b>' + esc(owName(g.g)) + "</b> " : "") +
        (g.gesperrt ? '<span class="ow-rot">gesperrt</span>' : g.k ? '<span class="ow-ok">mit OFFK3Y ' + esc(g.k) + "</span>" : '<span class="ow-leise">nicht verbunden</span>') +
        '<br><span class="ow-leise">' + (g.bis ? "Laufzeit bis " + esc(g.bis) + (g.rest != null ? " (" + (g.rest < 0 ? "abgelaufen" : "noch " + esc(g.rest) + " Tage") + ")" : "") : "Laufzeit unbekannt") +
        (g.akt ? " · aktiviert " + esc(g.akt) : " · noch nicht aktiviert") + (g.heute ? " · heute Tagescode ✓" : "") + "</span>" +
        (auf ? '<div class="ow-reihe">' + (g.gesperrt ? "" : '<button class="ow-knopf klein rot" data-tun="sperren" data-g="' + esc(g.g) + '" type="button">Sperren</button>') +
          '<button class="ow-knopf klein leise" data-tun="umbenennen" data-g="' + esc(g.g) + '" type="button">Umbenennen</button></div>' +
          '<p class="ow-leise">Entsperren, Laufzeit und Aktivierung nur in der Offline-Werkstatt.</p>' : "") + "</div>";
    }
    h += "<h3>Aufträge an die Offline-Werkstatt</h3>";
    const A = (s.auftraege || []).slice().reverse();
    if (!A.length) h += '<p class="ow-leise">Noch keine.</p>';
    for (const a of A) h += '<div class="ow-zeile"><b>' + esc(auftragText(a)) + '</b><br><span class="ow-leise">' + wann(a.t) + " · </span>" +
      '<span class="' + (a.fertig ? (/✓/.test(a.stand) ? "ow-ok" : "ow-rot") : "ow-leise") + '">' + esc(a.stand) + "</span></div>";
    h += '<button class="ow-knopf leise" id="ow-neu-laden" type="button">Neu laden</button>';
    inhalt(h);
    $o("#ow-neu-laden").onclick = startZeigen;
  }
  function auftragText(a) {
    const g = a.gid ? " · Gerät " + nrGeraet(a.gid) : "";
    if (a.art === "laufzeit") return "Laufzeit +" + a.m + " Monate" + g;
    if (a.art === "codes") return a.n + " Aufladecodes je " + a.m + " Monate";
    return (ARTEN[a.art] || a.art) + g;
  }
  ow.addEventListener("input", (e) => {
    const d = (e.target && e.target.dataset) || {};
    if (d.antwort) eingaben[d.antwort] = e.target.value;
    if (d.nachricht) eingaben["n" + d.nachricht] = e.target.value;
  });
  ow.addEventListener("click", async (e) => {
    if (e.target.closest("textarea, input")) return;
    if (e.target.classList && e.target.classList.contains("ow-bild")) { e.target.classList.toggle("gross"); return; }
    const zeile = e.target.closest("[data-geraet]"), b = e.target.closest("[data-tun]");
    if (!b && zeile) { offenG = offenG === zeile.dataset.geraet ? null : zeile.dataset.geraet; zeichnen(); return; }
    if (!b || b.disabled) return;
    const tun = b.dataset.tun, g = b.dataset.g || "", m = Number(b.dataset.m || 0);
    try {
      if (tun === "antworten") return await antworten(Number(b.dataset.id));
      if (tun === "erledigt") { const a = await rufen("erledigt", { id: Number(b.dataset.id) }); if (a.ok) startZeigen(); else meldung(a.fehler, true); return; }
      if (tun === "sperren") return await sperren(g);
      if (tun === "umbenennen") {
        const neu = await nameFragen("Gerät " + nrGeraet(g) + " umbenennen (nur auf diesem Handy)", owName(g));
        if (neu === null || neu === undefined) return;
        const N = owNamen(), t = String(neu).trim().slice(0, 40);
        if (t) N[g.slice(0, 8)] = t; else delete N[g.slice(0, 8)];
        try { localStorage.setItem("ow_namen", JSON.stringify(N)); } catch (x) {   }
        return zeichnen();
      }
      if (tun === "nachricht") return await nachrichtSenden(g);
      const n = tun === "codes" ? Math.max(1, Math.min(100, Math.round(Number($o("#ow-anzahl").value) || 0))) : 0;
      await auftrag(tun, g, tun === "laufzeit" || tun === "codes" ? m : 0, n);
    } catch (x) { meldung("Etwas ist schiefgelaufen: " + (x && x.message || x), true); }
  });
  async function sperren(g) {
    const oka = await schluesselScannen("Gerät " + nrGeraet(g) + " SPERREN: OFFK3Y-Schlüssel öffnen und den QR-Code hierher halten.");
    if (!oka) return;
    meldung("Wird gesperrt …");
    const a = await rufen("sperren", await auftragBauen("sperren", g, 0, 0, oka));
    if (!a.ok) return meldung(a.fehler || "Sperren ging nicht", true);
    infoZeigen("Gesperrt ✓"); startZeigen();
  }
  async function auftrag(art, g, m, n) {
    const text = auftragText({ art, gid: g, m, n });
    const oka = await schluesselScannen(text + ": OFFK3Y-Schlüssel öffnen und den QR-Code hierher halten.");
    if (!oka) return;
    meldung("Wird gesendet …");
    const a = await rufen("auftrag", await auftragBauen(art, g, m, n, oka));
    if (!a.ok) return meldung(a.fehler || "Auftrag ging nicht", true);
    hinweisFenster("Auftrag unterwegs ✓", art === "freigeben"
      ? text + " – kommt mit dem nächsten Rückfilm in die Offline-Werkstatt. Entsperren braucht dort deinen Tipp auf „Ausführen“ (Startseite)."
      : text + " – die Offline-Werkstatt führt ihn automatisch aus, sobald der Rückfilm ankommt; er gilt ab dem nächsten Tagespaket.", "ok");
    startZeigen();
  }

  async function problemOeffnen(c) {
    try {
      const roh = vonB64u(c);
      if (td.decode(roh.subarray(0, 4)) !== "BVP2" || roh.length < 101) return {};
      const eph = await crypto.subtle.importKey("raw", roh.subarray(4, 69), ECDH, false, []);
      const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: eph }, dh, 256));
      const kEnc = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP2 k"), z)));
      const kMac = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP2 m"), z)));
      const hk = await crypto.subtle.importKey("raw", kEnc, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const hm = await crypto.subtle.importKey("raw", kMac, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const nonce = roh.subarray(69, 85), ct = roh.subarray(85, roh.length - 16), mac = roh.subarray(roh.length - 16);
      const soll = new Uint8Array(await crypto.subtle.sign("HMAC", hm, roh.subarray(0, roh.length - 16))).subarray(0, 16);
      if (soll.some((x, i) => x !== mac[i])) return {};
      const pt = new Uint8Array(ct.length);
      for (let i = 0, p = 0; p < ct.length; i++) {
        const blk = new Uint8Array(await crypto.subtle.sign("HMAC", hk, kette(te.encode("BVP2 strom"), nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
        for (let j = 0; j < 32 && p < ct.length; j++, p++) pt[p] = ct[p] ^ blk[j];
      }
      const j = JSON.parse(td.decode(pt));
      return { x: String(j.x || ""), k: String(j.k || ""), i: String(j.i || "") };
    } catch (x) { return {}; }
  }
  async function bildOeffnen(c) {
    try {
      const roh = vonB64u(c);
      if (td.decode(roh.subarray(0, 4)) !== "BVB2" || roh.length < 101) return "";
      const eph = await crypto.subtle.importKey("raw", roh.subarray(4, 69), ECDH, false, []);
      const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: eph }, dh, 256));
      const key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kette(te.encode("BVB2"), z)), "AES-GCM", false, ["decrypt"]);
      const d = td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.subarray(69, 81) }, key, roh.subarray(81)));
      return /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d) ? d : "";
    } catch (x) { return ""; }
  }
  async function nachrichtSenden(g) {
    const dev = ((stand && stand.geraete) || []).find((x) => x.g === g) || {}, text = String(eingaben["n" + g] || "").trim();
    if (!text) return meldung("Bitte eine Nachricht schreiben.", true);
    if (!/^04[0-9a-f]{128}$/.test(dev.p || "")) return meldung("Für diesen Kunden ist noch kein Schlüssel bekannt.", true);
    const kontakt = (typeof kontakte !== "undefined" ? kontakte : []).find((c) => c.adresse && c.adresse.startsWith(dev.k) && c.pub);
    if (kontakt && kontakt.pub !== dev.p) return meldung("Der Schlüssel vom Server passt nicht zu deinem Kontakt " + (kontakt.name || "") + " – NICHT gesendet.", true);
    const oka = await schluesselScannen("Nachricht an Gerät " + nrGeraet(g) + ": OFFK3Y-Schlüssel öffnen und den QR-Code hierher halten.");
    if (!oka) return;
    const eph = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", vonHex(dev.p), ECDH, false, []) }, eph.privateKey, 256));
    const key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kette(te.encode("OKKN1"), z)), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = b64uKurz(kette(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(text)))));
    const e = hex(new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey)));
    meldung("Wird gesendet …");
    const a = await rufen("nachricht", { gid: g, c, e, oka });
    if (!a.ok) return meldung(a.fehler || "Nachricht ging nicht", true);
    eingaben["n" + g] = ""; infoZeigen("Nachricht gesendet ✓"); startZeigen();
  }
  setInterval(() => {
    if (ansicht !== "start" || ow.classList.contains("weg") || !$o("#ow-kamera").classList.contains("weg")) return;
    const f = document.activeElement;
    if (f && ow.contains(f) && /^(TEXTAREA|INPUT)$/.test(f.tagName)) return;
    if (document.getElementById("frage-schleier") && !document.getElementById("frage-schleier").classList.contains("weg")) return;
    startZeigen();
  }, 45000);
  async function antworten(id) {
    const k = klar[id] || {}, text = String(eingaben[id] || "").trim();
    if (!text) return meldung("Bitte eine Antwort schreiben.", true);
    if (!k.k || !k.i) return meldung("Auf diese Meldung kann nicht verschlüsselt geantwortet werden.", true);
    const oka = await schluesselScannen("Antwort senden: OFFK3Y-Schlüssel öffnen und den QR-Code hierher halten.");
    if (!oka) return;
    const key = await crypto.subtle.importKey("raw", vonB64u(k.k), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = b64uKurz(kette(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(text)))));
    meldung("Wird gesendet …");
    const a = await rufen("antworten", { id, c, i: k.i, oka });
    if (!a.ok) return meldung(a.fehler || "Antwort ging nicht", true);
    { const A = owAntworten(); (A[id] = A[id] || []).push({ t: Date.now(), x: text });
      const ids = Object.keys(A); for (const alt of ids.slice(0, Math.max(0, ids.length - 100))) delete A[alt];
      try { localStorage.setItem("ow_antworten", JSON.stringify(A)); } catch (x) {   } }
    eingaben[id] = ""; infoZeigen("Antwort gesendet ✓"); startZeigen();
  }
})();
