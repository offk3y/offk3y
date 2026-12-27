(function () {
  "use strict";
  const BUILD = 19;
  const ZEIGEN_MS = 10000, LANG_MS = 650;
  const $ = (s) => document.querySelector(s);
  const enc = new TextEncoder(), dec = new TextDecoder();

  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const unb64 = (s) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
  const zufall = (n) => crypto.getRandomValues(new Uint8Array(n));
  const hex = (buf) => Array.prototype.map.call(new Uint8Array(buf), (x) => ("0" + x.toString(16)).slice(-2)).join("");
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[z]));
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function zeige(id) {
    for (const s of document.querySelectorAll(".seite")) s.classList.toggle("weg", s.id !== id);
    try { if (window.ok2Hintergrund) window.ok2Hintergrund.wecken(); } catch (x) {   }
  }

  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((ok, nein) => {
      const r = indexedDB.open("offk3y-codes", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nein(r.error);
    });
    return dbP;
  }
  async function lies(k) {
    const d = await db();
    return new Promise((ok, nein) => { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
  }
  async function dbZu() {
    const p = dbP; dbP = null;
    if (p) { try { (await p).close(); } catch (x) {   } }
  }
  async function schreib(k, v) {
    const d = await db();
    return new Promise((ok, nein) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); });
  }

  async function geraetSchluessel() {
    try {
      let k = await lies("geraet");
      if (k) return k;
      k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      await schreib("geraet", k);
      return (await lies("geraet")) ? k : null;
    } catch (x) { return null; }
  }
  async function aesRoh(roh) { return crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt", "decrypt"]); }
  async function zu(key, u8) { const iv = zufall(12); return { iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, u8))) }; }
  async function auf(key, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv) }, key, unb64(o.ct))); }

  let tresor = null, kSchluessel = null, kRoh = null, D = null;
  async function tresorLaden() {
    const roh = await lies("tresor");
    if (!roh) return null;
    if (roh.h) { const g = await geraetSchluessel(); if (!g) throw new Error("Geraeteschluessel fehlt"); return JSON.parse(dec.decode(await auf(g, roh.h))); }
    return roh;
  }
  async function tresorSpeichern() {
    const g = await geraetSchluessel();
    await schreib("tresor", g ? { h: await zu(g, enc.encode(JSON.stringify(tresor))) } : tresor);
  }
  async function datenSpeichern() {
    tresor.daten = await zu(kSchluessel, enc.encode(JSON.stringify(D)));
    await tresorSpeichern();
  }

  const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  function base32(s) {
    s = String(s || "").toUpperCase().replace(/[\s=-]/g, "");
    if (!s || /[^A-Z2-7]/.test(s)) return null;
    const out = []; let bits = 0, wert = 0;
    for (const z of s) { wert = (wert << 5) | B32.indexOf(z); bits += 5; if (bits >= 8) { out.push((wert >>> (bits - 8)) & 255); bits -= 8; } }
    return out.length ? new Uint8Array(out) : null;
  }
  const HASH = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };
  const hmacCache = new Map();
  async function hmacKey(k) {
    const id = k.id + "|" + k.algo;
    if (!hmacCache.has(id)) hmacCache.set(id, crypto.subtle.importKey("raw", base32(k.secret), { name: "HMAC", hash: HASH[k.algo] || "SHA-1" }, false, ["sign"]));
    return hmacCache.get(id);
  }
  async function totp(k, sek) {
    const z = Math.floor(sek / (k.period || 30)), b = new Uint8Array(8);
    let n = z; for (let i = 7; i >= 0; i--) { b[i] = n & 255; n = Math.floor(n / 256); }
    const h = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(k), b)), o = h[h.length - 1] & 15;
    const v = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
    const st = k.digits === 8 ? 8 : 6;
    return String(v % Math.pow(10, st)).padStart(st, "0");
  }
  window.codesTotpPruefen = totp;

  function otpauthLesen(t) {
    const m = /^otpauth:\/\/([a-z]+)\/([^?]*)(?:\?(.*))?$/i.exec(String(t || "").trim());
    if (!m) {
      if (/^otpauth-migration:/i.test(t)) return { fehler: "Das ist ein Export aus Google Authenticator. Bitte jedes Konto einzeln einrichten (QR-Code direkt von der Webseite des Kontos)." };
      return { fehler: "Das ist kein Anmelde-Code-QR. Gesucht ist der QR-Code, den die Webseite bei „Authentifizierungs-App“ zeigt." };
    }
    if (m[1].toLowerCase() !== "totp") return { fehler: "Dieser Code-Typ (" + m[1] + ") wird nicht unterstützt – nur zeitbasierte Codes (TOTP)." };
    const p = {};
    for (const teil of (m[3] || "").split("&")) { const i = teil.indexOf("="); if (i > 0) { try { p[teil.slice(0, i).toLowerCase()] = decodeURIComponent(teil.slice(i + 1)); } catch (x) {   } } }
    let label = ""; try { label = decodeURIComponent(m[2]); } catch (x) { label = m[2]; }
    let name = p.issuer || "", konto = label;
    const dp = label.indexOf(":");
    if (dp >= 0) { if (!name) name = label.slice(0, dp); konto = label.slice(dp + 1); }
    if (!base32(p.secret)) return { fehler: "Im QR-Code fehlt der Schlüssel (secret)." };
    const algo = String(p.algorithm || "SHA1").toUpperCase().replace("-", "");
    if (!HASH[algo]) return { fehler: "Unbekanntes Verfahren: " + algo };
    const digits = parseInt(p.digits || "6", 10), period = parseInt(p.period || "30", 10);
    if ([6, 8].indexOf(digits) < 0 || !(period >= 10 && period <= 300)) return { fehler: "Ungewöhnliche Code-Länge oder Zeit – nicht unterstützt." };
    return { name: (name || konto || (window.spT ? window.spT("Konto") : "Konto")).trim().slice(0, 40), konto: konto.trim().slice(0, 80), secret: p.secret.toUpperCase().replace(/[\s=]/g, ""), algo, digits, period };
  }

  function oeffnen() { zeige("s-haupt"); listeBauen(); tick(); }

  const offenBis = new Map();
  let letzterSchritt = -1, codes = {};
  const jetztSek = () => (Date.now() + ((D && D.einst && D.einst.versatz) || 0) * 1000) / 1000;
  function listeBauen() {
    if (!D) return;
    const l = $("#liste");
    l.innerHTML = D.konten.map((k) => '<button class="zeile" data-id="' + esc(k.id) + '"><span class="z-links"><span class="z-name sx-name">' + esc(k.name) +
      '</span><span class="z-konto">' + esc(k.konto || "") + '</span></span><span class="z-code" data-code></span></button>').join("");
    $("#leer").classList.toggle("weg", D.konten.length > 0);
    $("#anzahl").textContent = D.konten.length === 1 ? "1 Konto" : D.konten.length + " Konten";
    $("#uhr-text").classList.toggle("weg", !D.konten.length || D.konten.some((k) => (k.period || 30) !== 30));
    letzterSchritt = -1;
    try { if (window.strichschrift) window.strichschrift.neu(); } catch (x) {   }
  }
  async function tick() {
    if (!D) return;
    const t = jetztSek(), rest = 30 - (t % 30), u = 2 * Math.PI * 58;
    $("#sek-zahl").textContent = String(Math.ceil(rest));
    $("#ring-voll").setAttribute("stroke-dasharray", (u * rest / 30).toFixed(1) + " " + u.toFixed(1));
    const schritt = Math.floor(t);
    if (schritt !== letzterSchritt) {
      letzterSchritt = schritt;
      for (const k of D.konten) { try { codes[k.id] = await totp(k, t); } catch (x) { codes[k.id] = null; } }
    }
    const verdecken = D.einst.verdecken !== false, jetzt = Date.now();
    for (const z of document.querySelectorAll("#liste .zeile")) {
      const id = z.getAttribute("data-id"), k = D.konten.find((x) => x.id === id), el = z.querySelector("[data-code]");
      if (!k || !el) continue;
      const zeigen = !verdecken || (offenBis.get(id) || 0) > jetzt, c = codes[id];
      const kRest = (k.period || 30) - (t % (k.period || 30));
      const text = !zeigen ? (k.digits === 8 ? "•••• ••••" : "••• •••") : c ? (c.length === 8 ? c.slice(0, 4) + " " + c.slice(4) : c.slice(0, 3) + " " + c.slice(3)) : (window.spT ? window.spT("Fehler") : "Fehler");
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle("zu", !zeigen);
      el.classList.toggle("knapp", zeigen && kRest <= 5);
    }
  }
  setInterval(tick, 250);

  let druck = null;
  $("#liste").addEventListener("pointerdown", (e) => {
    const z = e.target.closest(".zeile"); if (!z) return;
    druck = { id: z.getAttribute("data-id"), x: e.clientX, y: e.clientY, lang: false };
    druck.uhr = setTimeout(() => { if (druck) { druck.lang = true; kontoBearbeiten(druck.id); } }, LANG_MS);
  });
  $("#liste").addEventListener("pointermove", (e) => { if (druck && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 10) { clearTimeout(druck.uhr); druck = null; } });
  const druckEnde = (e) => {
    if (!druck) return;
    clearTimeout(druck.uhr);
    const d = druck; druck = null;
    if (d.lang || e.type === "pointercancel") return;
    offenBis.set(d.id, Date.now() + ZEIGEN_MS); tick();
  };
  $("#liste").addEventListener("pointerup", druckEnde);
  $("#liste").addEventListener("pointercancel", druckEnde);
  $("#liste").addEventListener("contextmenu", (e) => e.preventDefault());

  const blatt = $("#blatt"), schleier = $("#schleier");
  function blattAuf(html) {
    blatt.innerHTML = html;
    blatt.classList.remove("weg"); schleier.classList.remove("weg");
    for (const b of blatt.querySelectorAll("[data-zu]")) b.addEventListener("click", blattZu);
    try { if (window.strichschrift) window.strichschrift.neu(); } catch (x) {   }
  }
  let lesefehlerAn = false;
  function blattZu() { if (lesefehlerAn) return; blatt.classList.add("weg"); schleier.classList.add("weg"); blatt.innerHTML = ""; }
  schleier.addEventListener("click", blattZu);
  function nichtLesbar() {
    blattAuf('<div class="sp-i18n"><h2 class="sx-name">Speicher nicht lesbar – nichts ändern</h2><p class="text">Die gespeicherten Daten dieser App lassen sich gerade nicht lesen. ' +
      "Es wurde nichts gelöscht und nichts überschrieben. Schließ die App ganz und öffne sie neu. Bleibt diese Meldung, richte die App nicht neu ein – deine Daten sind noch da.</p>" +
      '<button class="knopf voll" id="nl-nochmal">Nochmal versuchen</button>' +
      '<button class="knopf" id="nl-verwerfen">Daten verwerfen und neu einrichten</button></div>');
    lesefehlerAn = true;
    $("#nl-nochmal").addEventListener("click", () => location.reload());
    $("#nl-verwerfen").addEventListener("click", verwerfenFragen);
    try { if (window.OKLader && window.OKLader.startFehler) window.OKLader.startFehler(); } catch (x) {   }
  }
  function verwerfenFragen() {
    blattAuf('<div class="sp-i18n"><h2 class="sx-name">Wirklich alle Daten verwerfen?</h2><p class="text">Alle Daten dieser App auf diesem Gerät werden endgültig gelöscht – auch ein per Film eingespieltes Update. Das lässt sich nicht rückgängig machen. Danach richtest du die App neu ein.</p>' +
      '<button class="knopf rot" id="nl-ja">Endgültig verwerfen</button>' +
      '<button class="knopf voll" id="nl-nein">Abbrechen</button></div>');
    $("#nl-nein").addEventListener("click", () => { lesefehlerAn = false; nichtLesbar(); });
    $("#nl-ja").addEventListener("click", async () => {
      $("#nl-ja").disabled = true; $("#nl-nein").disabled = true;
      try { if (Sperre.datenVerwerfen) { await Sperre.datenVerwerfen(); return; } } catch (x) {   }
      location.reload();
    });
  }

  $("#menue-auf").addEventListener("click", menue);
  function menue() {
    const v = D.einst.verdecken !== false;
    blattAuf('<h2 class="sx-name">Menü</h2>' +
      '<button class="m-zeile" id="m-verdecken"><span>Codes verdecken<br><span class="leise klein">Code erst nach Antippen zeigen (10 s)</span></span><span class="schalter' + (v ? " an" : "") + '"></span></button>' +
      '<button class="m-zeile" id="m-konten"><span>Konten bearbeiten<br><span class="leise klein">Name ändern oder Konto löschen</span></span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-uhr"><span>Uhrzeit prüfen</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-tippen"><span>Konto per Schlüssel hinzufügen</span><span class="leise">›</span></button>' +
      '<div class="sp-i18n">' + Sperre.zugangHtml() + (window.OKLader ? window.OKLader.zeileHtml() : "") + '</div>' +
      (window.spracheZeileHtml ? window.spracheZeileHtml() : "") +
      '<p class="leise klein" style="margin:18px 0 0">2FA-App · Build ' + BUILD + ' · nie online</p>');
    $("#m-verdecken").addEventListener("click", async () => {
      D.einst.verdecken = !(D.einst.verdecken !== false);
      $("#m-verdecken .schalter").classList.toggle("an", D.einst.verdecken);
      offenBis.clear(); await datenSpeichern(); tick();
    });
    $("#m-konten").addEventListener("click", kontenListe);
    $("#m-uhr").addEventListener("click", uhrPruefen);
    $("#m-tippen").addEventListener("click", () => kontoEintippen());
    Sperre.zugangVerbinden(blatt, blattZu);
    if (window.OKLader) window.OKLader.verbinden(blatt, blattZu);
  }
  function frage(titel, text, ja) {
    return new Promise((ok) => {
      let antwort = false;
      blattAuf('<h2 class="sx-name">' + esc(titel) + '</h2><p class="text">' + text + '</p>' +
        '<button class="knopf rot" id="f-ja">' + esc(ja) + '</button><button class="knopf" id="f-nein">' + esc(window.spT ? window.spT("Abbrechen") : "Abbrechen") + '</button>');
      const fertig = () => { blattZu(); ok(antwort); };
      $("#f-ja").addEventListener("click", () => { antwort = true; fertig(); });
      $("#f-nein").addEventListener("click", fertig);
      schleier.addEventListener("click", function weg() { schleier.removeEventListener("click", weg); ok(antwort); });
    });
  }
  function meldung(text) {
    blattAuf('<p class="text">' + esc(text) + '</p><button class="knopf" data-zu>OK</button>');
  }
  function kontenListe() {
    blattAuf('<h2 class="sx-name">Konten bearbeiten</h2>' + (D.konten.length ? D.konten.map((k) => '<button class="m-zeile" data-kid="' + esc(k.id) + '"><span>' + esc(k.name) +
      '<br><span class="leise klein">' + esc(k.konto || "") + '</span></span><span class="leise">›</span></button>').join("") : '<p class="text leise">Noch keine Konten.</p>') +
      '<p class="leise klein" style="margin:14px 0 0">Tipp: Ein Konto in der Liste gedrückt halten geht auch.</p><button class="knopf" data-zu>Schließen</button>');
    for (const z of blatt.querySelectorAll("[data-kid]")) z.addEventListener("click", () => kontoBearbeiten(z.getAttribute("data-kid")));
  }
  function uhrPruefen() {
    blattAuf('<h2 class="sx-name">Uhrzeit prüfen</h2><p class="text">Die Codes stimmen nur, wenn die Uhr genau geht. Vergleiche die <b>Sekunden</b> mit deinem Alltagshandy und stelle hier nach.</p>' +
      '<div class="gross-uhr" id="u-zeit">--:--:--</div><p class="text leise" style="text-align:center" id="u-versatz"></p>' +
      '<div class="reihe"><button class="knopf" data-d="-10">−10 s</button><button class="knopf" data-d="-1">−1 s</button><button class="knopf" data-d="1">+1 s</button><button class="knopf" data-d="10">+10 s</button></div>' +
      '<button class="knopf" id="u-null">Korrektur auf 0</button><button class="knopf voll" data-zu>Fertig</button>');
    const malen = () => {
      if (!D || blatt.classList.contains("weg") || !$("#u-zeit")) return false;
      const d = new Date(jetztSek() * 1000), z = (n) => ("0" + n).slice(-2);
      $("#u-zeit").textContent = z(d.getHours()) + ":" + z(d.getMinutes()) + ":" + z(d.getSeconds());
      const v = D.einst.versatz || 0;
      $("#u-versatz").textContent = v ? "Korrektur: " + (v > 0 ? "+" : "−") + Math.abs(v) + " s" : "Keine Korrektur";
      return true;
    };
    const uhr = setInterval(() => { if (!malen()) clearInterval(uhr); }, 200);
    malen();
    for (const b of blatt.querySelectorAll("[data-d]")) b.addEventListener("click", async () => {
      D.einst.versatz = Math.max(-3600, Math.min(3600, (D.einst.versatz || 0) + parseInt(b.getAttribute("data-d"), 10)));
      letzterSchritt = -1; malen(); await datenSpeichern();
    });
    $("#u-null").addEventListener("click", async () => { D.einst.versatz = 0; letzterSchritt = -1; malen(); await datenSpeichern(); });
  }

  function kontoBestaetigen(k) {
    blattAuf('<h2 class="sx-name">Konto speichern</h2>' +
      '<label for="k-name">Name</label><input id="k-name" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" value="' + esc(k.name) + '">' +
      '<label for="k-konto">Konto</label><input id="k-konto" maxlength="80" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="' + esc(k.konto) + '">' +
      '<p class="text leise" style="margin-top:14px">Danach fragt die Webseite meist nach einem Code zur Probe – lies ihn in „2FA-App“ ab.</p>' +
      '<button class="knopf voll" id="k-ok">Speichern</button><button class="knopf" data-zu>Verwerfen</button>');
    $("#k-ok").addEventListener("click", async () => {
      k.name = ($("#k-name").value || "").trim().slice(0, 40) || (window.spT ? window.spT("Konto") : "Konto");
      k.konto = ($("#k-konto").value || "").trim().slice(0, 80);
      k.id = b64(zufall(9)).replace(/[+/=]/g, "x");
      D.konten.push(k);
      await datenSpeichern();
      offenBis.set(k.id, Date.now() + ZEIGEN_MS);
      blattZu(); listeBauen(); tick();
    });
  }
  function kontoEintippen() {
    kameraAus(); zeige("s-haupt");
    blattAuf('<h2 class="sx-name">Schlüssel eintippen</h2><p class="text leise">Nur wenn der QR-Code nicht geht: die Webseite zeigt dann darunter meist einen Text-Schlüssel („Setup-Schlüssel“).</p>' +
      '<label for="t-name">Name</label><input id="t-name" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" placeholder="Instagram">' +
      '<label for="t-konto">Konto</label><input id="t-konto" maxlength="80" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="lisa.sommer">' +
      '<label for="t-schl">Schlüssel</label><input id="t-schl" type="password" maxlength="200" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="JBSW Y3DP EHPK 3PXP">' +
      '<button class="knopf" id="t-zeigen" type="button">Schlüssel zeigen</button>' +
      '<p class="fehler weg" id="t-fehler"></p><button class="knopf voll" id="t-ok">Speichern</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#t-zeigen").addEventListener("click", () => { const i = $("#t-schl"), zu = i.type === "text"; i.type = zu ? "password" : "text"; $("#t-zeigen").textContent = zu ? "Schlüssel zeigen" : "Schlüssel verbergen"; });
    $("#t-ok").addEventListener("click", async () => {
      const s = ($("#t-schl").value || "").toUpperCase().replace(/[\s=-]/g, "");
      if (!base32(s) || s.length < 16) { const f = $("#t-fehler"); f.textContent = "Der Schlüssel sieht nicht richtig aus (nur Buchstaben A–Z und Zahlen 2–7, mindestens 16 Zeichen)."; f.classList.remove("weg"); return; }
      const k = { name: ($("#t-name").value || "").trim().slice(0, 40) || (window.spT ? window.spT("Konto") : "Konto"), konto: ($("#t-konto").value || "").trim().slice(0, 80), secret: s, algo: "SHA1", digits: 6, period: 30 };
      k.id = b64(zufall(9)).replace(/[+/=]/g, "x");
      D.konten.push(k); await datenSpeichern();
      offenBis.set(k.id, Date.now() + ZEIGEN_MS);
      blattZu(); listeBauen(); tick();
    });
  }
  function kontoBearbeiten(id) {
    const k = D.konten.find((x) => x.id === id); if (!k) return;
    blattAuf('<h2 class="sx-name i18n-nein">' + esc(k.name) + '</h2>' +
      '<label for="b-name">Name</label><input id="b-name" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" value="' + esc(k.name) + '">' +
      '<label for="b-konto">Konto</label><input id="b-konto" maxlength="80" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="' + esc(k.konto || "") + '">' +
      '<button class="knopf voll" id="b-ok">Speichern</button><button class="knopf rot" id="b-weg">Konto löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#b-ok").addEventListener("click", async () => {
      k.name = ($("#b-name").value || "").trim().slice(0, 40) || k.name; k.konto = ($("#b-konto").value || "").trim().slice(0, 80);
      await datenSpeichern(); blattZu(); listeBauen(); tick();
    });
    $("#b-weg").addEventListener("click", () => {
      blattAuf('<h2 class="sx-name">Wirklich löschen?</h2><p class="text">Danach erzeugt „2FA-App“ keine Codes mehr für <b class="i18n-nein">' + esc(k.name) + '</b>. Anmelden geht dann nur noch mit den Wiederherstellungs-Codes des Kontos.</p>' +
        '<p class="text leise">Tipp: Erst beim Konto selbst die Zwei-Faktor-Anmeldung umstellen, dann hier löschen.</p>' +
        '<button class="knopf rot" id="w-ja">Endgültig löschen</button><button class="knopf" data-zu>Abbrechen</button>');
      $("#w-ja").addEventListener("click", async () => {
        D.konten = D.konten.filter((x) => x.id !== id); hmacCache.clear(); delete codes[id];
        await datenSpeichern(); blattZu(); listeBauen(); tick();
      });
    });
  }

  let strom = null, scanUhr = 0, leinwand = null;
  $("#scan-auf").addEventListener("click", kameraAn);
  $("#kamera-zu").addEventListener("click", () => { kameraAus(); zeige("s-haupt"); });
  $("#kamera-tippen").addEventListener("click", () => kontoEintippen());
  async function kameraAn() {
    zeige("kamera-box");
    const f = $("#kamera-fehler"); f.classList.add("weg");
    try {
      strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      const v = $("#video"); v.srcObject = strom;
      try { await v.play(); } catch (x) {   }
      scanSchritt();
    } catch (x) {
      f.textContent = "Kamera nicht erlaubt. Einstellungen → Safari → Kamera → „Erlauben“. Oder „Schlüssel eintippen“.";
      f.classList.remove("weg");
    }
  }
  function kameraAus() {
    clearTimeout(scanUhr);
    if (strom) { for (const t of strom.getTracks()) t.stop(); strom = null; }
    const v = $("#video"); if (v) v.srcObject = null;
  }
  function scanSchritt() {
    if (!strom) return;
    const v = $("#video");
    if (v.videoWidth && window.jsQR) {
      const w = Math.min(960, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth);
      if (!leinwand) leinwand = document.createElement("canvas");
      leinwand.width = w; leinwand.height = h;
      const g = leinwand.getContext("2d");
      g.drawImage(v, 0, 0, w, h);
      let r = null;
      try { r = window.jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" }); } catch (x) { r = null; }
      if (r && r.data) {
        const k = otpauthLesen(r.data);
        if (k.fehler) { const f = $("#kamera-fehler"); f.textContent = k.fehler; f.classList.remove("weg"); }
        else { kameraAus(); zeige("s-haupt"); kontoBestaetigen(k); return; }
      }
    }
    scanUhr = setTimeout(scanSchritt, 140);
  }

  async function start() {
    try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (x) {   }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (x) {   }
    const r = await Sperre.start({ db: "offk3y-codes", geraet: "geraet", name: "2FA-App", ohneErlaubt: false, dbZu, meldung, frage, kameraAus });
    kRoh = r.K; kSchluessel = await aesRoh(r.K);
    let kaputt = false;
    try { tresor = await tresorLaden(); } catch (x) { tresor = null; kaputt = true; }
    D = null;
    if (tresor && tresor.v === 2 && tresor.daten) { try { D = JSON.parse(dec.decode(await auf(kSchluessel, tresor.daten))); } catch (x) { D = null; kaputt = true; } }
    else if (tresor) kaputt = true;
    if (kaputt || (D && !Array.isArray(D.konten))) { D = null; nichtLesbar(); return; }
    if (!D) { tresor = { v: 2 }; D = { konten: [], einst: { verdecken: true, versatz: 0 } }; await datenSpeichern(); }
    D.einst = D.einst || { verdecken: true, versatz: 0 };
    oeffnen();
  }
  start();
})();
