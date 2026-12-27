"use strict";
const BRETT_GOLD = "gold2";
let tresor = null;
let netzModus = null;
let netzGesperrt = false;
let buehneWarte = null;
let touchWaechter = null;
(function () {
  const MUSTER_MIN = 20;
  const MUSTER_MIN_NOTFALL = 14;
  const NOTFALL_IN_SPERRE = 5;
  const MUSTER_ENTSPERREN_MIN = 10;
  const MUSTER_RUNDE_1 = 5;
  const MUSTER_RUNDE_2 = 3;
  const musterGrenze = (z) => (z.runde ? MUSTER_RUNDE_2 : MUSTER_RUNDE_1);
  const RUNDEN = 600000;
  const IV_LAENGE = 12;
  const MUSTER_SPERRZEIT_MS = 2 * 60 * 60 * 1000;
  const VOLL_MS = 15 * 60 * 60 * 1000;
  const FAKE_WISCH_PX = 28;
  const FAKE_SCHARF_MS = 700;
  const KAMERA_FRAGE_MS = 10000;
  const ALT_KURZ_WARTE = 1500;
  const wurzel = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const kodierer = new TextEncoder(), dekodierer = new TextDecoder();
  const text2b = (t) => kodierer.encode(t);
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));

  function zufall(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function b64u(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function vonB64u(text) {
    const s = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  let opt = null, dbP = null, geraetP = null;
  function db() {
    if (!dbP) dbP = new Promise((ok, nein) => { const r = indexedDB.open(opt.db, 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
    return dbP;
  }
  async function lesen(k) { const d = await db(); return new Promise((ok, nein) => { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); }
  async function schreiben(k, v) {
    const d = await db();
    return new Promise((ok, nein) => { const t = d.transaction("kv", "readwrite"); if (v === null) t.objectStore("kv").delete(k); else t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); });
  }
  function geraetSchluessel() {
    if (!geraetP) geraetP = (async () => {
      try {
        let k = await lesen(opt.geraet);
        if (k) return k;
        k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        await schreiben(opt.geraet, k);
        return (await lesen(opt.geraet)) ? k : null;
      } catch (x) { return null; }
    })();
    return geraetP;
  }
  async function dbVerwerfen() {
    const p = dbP; dbP = null; geraetP = null;
    if (p) { try { (await p).close(); } catch (x) {   } }
  }
  async function dbLoeschen() {
    try { if (opt.dbZu) await opt.dbZu(); } catch (x) {   }
    try { if (window.OKLader && window.OKLader.diagWeg) await Promise.race([window.OKLader.diagWeg(), warte(1500)]); } catch (x) {   }
    await dbVerwerfen();
    try { await Promise.race([new Promise((ok) => { const r = indexedDB.deleteDatabase("offk3y-lader"); r.onsuccess = () => ok(); r.onerror = () => ok(); }), warte(3000)]); } catch (x) {   }
    try {
      await Promise.race([new Promise((ok) => {
        const r = indexedDB.open("offk3y-lader-hoch", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onerror = () => ok();
        r.onsuccess = () => {
          const d = r.result;
          try { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(true, "geloescht"); t.oncomplete = () => { d.close(); ok(); }; t.onerror = () => { d.close(); ok(); }; }
          catch (x) { try { d.close(); } catch (y) {   } ok(); }
        };
      }), warte(3000)]);
    } catch (x) {   }
    await new Promise((ok, nein) => { const r = indexedDB.deleteDatabase(opt.db); r.onsuccess = () => ok(); r.onerror = () => nein(r.error); });
  }
  async function tresorLesen() {
    const roh = await lesen("_sperre");
    if (!roh) return null;
    if (!roh.h) return roh;
    const k = await geraetSchluessel();
    if (!k) throw new Error("Geraeteschluessel fehlt");
    return auspackenJson(k, roh.h);
  }
  async function datenMitK() {
    const d = await db();
    return new Promise((ok, nein) => {
      const r = d.transaction("kv").objectStore("kv").openCursor();
      r.onsuccess = () => {
        const c = r.result; if (!c) { ok(false); return; }
        const v = c.value;
        if ((v && v.k === 1) || (c.key === "tresor" && opt.db === "offk3y-codes")) { ok(true); return; }
        c.continue();
      };
      r.onerror = () => nein(r.error);
    });
  }
  function lesefehler() {
    setupModus = null; setupK = null; tresor = null; tresorVorher = null;
    $("#setup-rest").classList.add("weg"); $("#setup-zu").classList.add("weg"); $("#setup-lesefehler").classList.remove("weg");
    $("#setup-verwerfen").classList.add("weg");
    $("#b-setup-lesen").onclick = () => location.reload();
    $("#b-setup-verwerfen").onclick = () => { $("#setup-lesefehler").classList.add("weg"); $("#setup-verwerfen").classList.remove("weg"); $("#sp-rolle").scrollTop = 0; };
    $("#b-verwerfen-nein").onclick = () => { $("#setup-verwerfen").classList.add("weg"); $("#setup-lesefehler").classList.remove("weg"); $("#sp-rolle").scrollTop = 0; };
    $("#b-verwerfen-ja").onclick = () => { $("#b-verwerfen-ja").disabled = true; $("#b-verwerfen-nein").disabled = true; datenVerwerfen(); };
    try { if (window.OKLader && window.OKLader.startFehler) window.OKLader.startFehler(); } catch (x) {   }
    zeige("#s-setup", true); $("#sp-rolle").scrollTop = 0;
  }
  async function datenVerwerfen() {
    try { await dbLoeschen(); } catch (x) {   }
    location.reload();
  }
  async function tresorSchreiben(inhalt) {
    const k = await geraetSchluessel();
    if (!k) { geraetP = null; throw new Error("Der sichere Speicher dieses Geräts antwortet nicht"); }
    await schreiben("_sperre", { h: await einpackenJson(k, inhalt) });
  }

  async function pwSchluessel(pw, salz) {
    const basis = await crypto.subtle.importKey("raw", text2b(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: RUNDEN }, basis, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function einpacken(schluessel, bytes) {
    const iv = zufall(IV_LAENGE);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, schluessel, bytes));
    return { iv: b64u(iv), ct: b64u(ct) };
  }
  async function auspacken(schluessel, paket) {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: vonB64u(paket.iv) }, schluessel, vonB64u(paket.ct)));
  }
  async function einpackenJson(k, obj) { return einpacken(k, text2b(JSON.stringify(obj))); }
  async function auspackenJson(k, paket) { return JSON.parse(dekodierer.decode(await auspacken(k, paket))); }
  function tresorKey(roh) { return crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt", "decrypt"]); }
  function musterText(punkte, brett) { return "QRK-App-Muster " + brett + " " + punkte.join("-"); }
  async function musterEinschliessen(K, punkte, brett) {
    const salz = zufall(16), b = brett || (punkte && punkte.brett) || BRETT_GOLD;
    return { salz: b64u(salz), brett: b, k: await einpacken(await pwSchluessel(musterText(punkte, b), salz), K) };
  }
  async function notMusterPruef(punkte, brett, salz) {
    const basis = await crypto.subtle.importKey("raw", text2b(musterText(punkte, brett)), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: salz, iterations: RUNDEN, hash: "SHA-256" }, basis, 256));
    const h = Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256", bits)), (x) => ("0" + x.toString(16)).slice(-2)).join("");
    bits.fill(0);
    return h;
  }
  async function notMusterEinschliessen(punkte, brett) {
    const salz = zufall(16), b = brett || BRETT_GOLD;
    return { salz: b64u(salz), brett: b, pruef: await notMusterPruef(punkte, b, salz) };
  }
  async function notMusterOeffnen(punkte) {
    const n = tresor && tresor.notMuster;
    if (!n || !n.pruef || !n.salz) return false;
    try { return (await notMusterPruef(punkte, n.brett, vonB64u(n.salz))) === n.pruef; } catch (x) { return false; }
  }
  async function musterOeffnen(punkte) {
    return auspacken(await pwSchluessel(musterText(punkte, tresor.muster.brett), vonB64u(tresor.muster.salz)), tresor.muster.k);
  }

  let kZugang = null;
  let kRoh = null;
  let startOk = null;
  let setupModus = null;
  let setupK = null, tresorVorher = null, altSchloss = null;

  function uhrzeitText(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function fehlerText(x) { return typeof x === "string" ? x : "Etwas ist schiefgelaufen. Bitte App neu öffnen."; }
  function melden(text, fehler) {
    try { if (opt && opt.meldung) { opt.meldung(sprache(text), !!fehler); return; } if (window.OK && window.OK.meldung) window.OK.meldung(sprache(text)); } catch (x) {   }
  }
  const sprache = (t) => (typeof window.spT === "function" ? window.spT(t) : t);
  function frage(titel, text, ja) {
    if (opt && opt.frage) return opt.frage(sprache(titel), sprache(text), sprache(ja));
    return Promise.resolve(window.confirm(sprache(titel) + "\n\n" + sprache(text)));
  }

  function bauen() {
    if ($("#s-setup")) return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[z]));
    const name = esc(opt.name || document.title || "");
    const main = $("main") || document.body;
    const rolle = document.createElement("div");
    rolle.id = "sp-rolle"; rolle.className = "weg";
    rolle.innerHTML =
      '<section id="s-setup" class="weg">' +
      '<h1>' + name + '</h1>' +
      '<div id="setup-rest">' +
      '<div id="setup-muster" class="weg">' +
        '<p class="setup-stufe">Schritt 1 von 3</p>' +
        '<h2>Dein Entsperr-Muster</h2>' +
        '<p class="hinweis" id="setup-muster-text">Du wischst dein Muster über die goldene Wand des Sperrbildschirms – jedes Kästchen zählt, gern über den ganzen Bildschirm. Mindestens 20 Kästchen, am besten mit vielen Richtungswechseln (6 oder mehr Striche). Die schwarzen Stellen in der Wand helfen dir, es wiederzufinden; hinter dem Logo zählt nichts. Merk dir dein Muster gut.</p>' +
        '<button id="b-setup-muster" class="haupt" type="button">Muster festlegen</button>' +
        '<button id="b-setup-ohne" class="zweit weg" type="button">Ohne Schutz nutzen</button>' +
        '<p class="ok" id="o-setup-muster"></p>' +
        '<p class="fehler" id="f-setup-muster"></p>' +
      '</div>' +
      '<div id="setup-kurz" class="weg">' +
        '<p class="setup-stufe">Schritt 2 von 3</p>' +
        '<h2>Dein Kurz-Code</h2>' +
        '<p class="hinweis">Zum schnellen Wiederöffnen: Du tippst zwei geheime Kästchen auf der goldenen Wand – zweimal zur Bestätigung. Danach ist die App eingerichtet.' +
          (opt.ohneErlaubt ? ' Im Zugang-Fenster (Schriftzug oben gedrückt halten) kannst du den Kurz-Code später ausschalten.' : '') + '</p>' +
        '<p class="hinweis" id="setup-kurz-tarn"><b>Wichtig:</b> Beim Öffnen liegt immer ein Fenster „Sitzung abgelaufen“ über der goldenen Wand. Das ist nur Tarnung – tippe deine zwei Kästchen einfach trotzdem.</p>' +
        '<button id="b-setup-kurz" class="haupt" type="button">Kurz-Code festlegen</button>' +
        '<p class="fehler" id="f-setup-kurz"></p>' +
      '</div>' +
      '<div id="setup-notfall" class="weg">' +
        '<p class="setup-stufe">Schritt 3 von 3</p>' +
        '<h2 class="sx-name">Dein Notfall-Muster</h2>' +
        '<p class="hinweis" id="setup-notfall-text">Ein zweites Muster für den Notfall. Zwingt dich jemand, die App zu öffnen, wischst du es statt deines Musters – dann löscht die App still alle Einträge und öffnet sich leer.</p>' +
        '<button id="b-setup-notfall" class="haupt" type="button">Notfall-Muster festlegen</button>' +
        '<button id="b-setup-weiter" class="zweit" type="button">Überspringen</button>' +
        '<p class="ok" id="o-setup-notfall"></p>' +
        '<p class="fehler" id="f-setup-notfall"></p>' +
      '</div>' +
      '<p class="fehler" id="f-setup"></p>' +
      '<p class="ok" id="o-setup"></p>' +
      '<button id="b-setup-zu" class="zweit weg" type="button">Schließen</button>' +
      '</div>' +
      '<div id="setup-zu" class="weg">' +
        '<h2>Nichts gespeichert</h2>' +
        '<p class="hinweis">Die Einrichtung ist abgebrochen. Du kannst die App jetzt schließen. Beim nächsten Öffnen beginnt sie wieder mit deinem Muster.</p>' +
        '<button id="b-setup-neu" class="haupt" type="button">Neu beginnen</button>' +
      '</div>' +
      '<div id="setup-lesefehler" class="weg">' +
        '<h2>Speicher nicht lesbar – nichts ändern</h2>' +
        '<p class="hinweis">Die gespeicherten Daten dieser App lassen sich gerade nicht lesen. Es wurde nichts gelöscht und nichts überschrieben. Schließ die App ganz und öffne sie neu. Bleibt diese Meldung, richte die App nicht neu ein – deine Daten sind noch da.</p>' +
        '<button id="b-setup-lesen" class="haupt" type="button">Nochmal versuchen</button>' +
        '<button id="b-setup-verwerfen" class="zweit" type="button">Daten verwerfen und neu einrichten</button>' +
      '</div>' +
      '<div id="setup-verwerfen" class="weg">' +
        '<h2>Wirklich alle Daten verwerfen?</h2>' +
        '<p class="hinweis">Alle Daten dieser App auf diesem Gerät werden endgültig gelöscht – auch ein per Film eingespieltes Update. Das lässt sich nicht rückgängig machen. Danach richtest du die App neu ein.</p>' +
        '<button id="b-verwerfen-ja" class="haupt" type="button">Endgültig verwerfen</button>' +
        '<button id="b-verwerfen-nein" class="zweit" type="button">Abbrechen</button>' +
      '</div>' +
      '</section>';
    main.appendChild(rolle);
    const sp = document.createElement("section");
    sp.id = "s-sperre"; sp.className = "weg qr-brett";
    sp.innerHTML = '<h1>' + name + '</h1><p class="fehler" id="f-sperre"></p>' +
      '<div id="buehne-leiste" class="weg"><button id="b-buehne-abbruch" class="klein" type="button">Abbrechen</button></div>';
    main.appendChild(sp);
    const deckel = document.createElement("div"); deckel.id = "sp-deckel"; document.body.appendChild(deckel);
    knoepfeVerbinden();
    strichschriftNeu();
  }
  function strichschriftNeu() { try { if (window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   } }

  function zeige(id, ohneStartOk) {
    if (!ohneStartOk) { try { if (window.OKLader && window.OKLader.startOk) window.OKLader.startOk(); } catch (x) {   } }
    if (!id && !kRoh && !setupModus) { sperren(); return; }
    if (!id) { try { if (window.OKLader && window.OKLader.hinweis) window.OKLader.hinweis(); } catch (x) {   } }
    if (id !== "#s-sperre") wurzel.classList.remove("fake-kulisse");
    $("#sp-rolle").classList.toggle("weg", id !== "#s-setup");
    $("#s-setup").classList.toggle("weg", id !== "#s-setup");
    $("#s-sperre").classList.toggle("weg", id !== "#s-sperre");
    wurzel.classList.toggle("sp-an", !!id);
    if (!id) { try { if (window.ok2Hintergrund) window.ok2Hintergrund.wecken(); } catch (x) {   } }
    strichschriftNeu();
  }

  async function musterZustand() { return (await lesen("_fehler")) || { n: 0, bis: 0, runde: 0, aus: false }; }
  async function musterFehlversuch() {
    const z = await musterZustand();
    z.n = (z.n || 0) + 1;
    if (z.n >= musterGrenze(z)) {
      if (!z.runde) { z.runde = 1; z.n = 0; z.bis = Date.now() + MUSTER_SPERRZEIT_MS; }
      else z.aus = true;
    }
    await schreiben("_fehler", z);
    return z;
  }
  async function musterErfolg() { await schreiben("_fehler", { n: 0, bis: 0, runde: 0, aus: false }); }
  function musterFehlerText(z) {
    if (z.bis > Date.now()) return MUSTER_RUNDE_1 + "-mal falsch – gesperrt bis " + uhrzeitText(z.bis) + " Uhr. Danach noch " + MUSTER_RUNDE_2 + " Versuche, dann wird alles in der App gelöscht.";
    const rest = musterGrenze(z) - z.n;
    return "Nicht erkannt. Noch " + rest + (rest === 1 ? " Versuch" : " Versuche") + (z.runde ? " – danach wird alles in der App gelöscht." : " bis zur 2-Stunden-Sperre.");
  }
  function musterStaerke(n, min) { return n >= (min || MUSTER_MIN) ? "stark ✓" : "zu kurz"; }
  async function allesLoeschen() {
    try { await dbLoeschen(); } catch (x) {   }
    location.reload();
  }

  let setupStufeJetzt = 0;
  function setupVorbereiten() { setupStufe(1); zeige("#s-setup"); }
  function setupStufe(n) {
    setupStufeJetzt = n;
    $("#setup-muster").classList.toggle("weg", n !== 1);
    $("#setup-kurz").classList.toggle("weg", n !== 2);
    $("#setup-notfall").classList.toggle("weg", n !== 3);
    $("#s-setup").classList.add("besitzer");
    $("#b-setup-ohne").classList.toggle("weg", !(n === 1 && opt.ohneErlaubt && setupModus !== "zugang"));
    $("#b-setup-zu").classList.toggle("weg", n === 3);
    $("#setup-rest").classList.remove("weg");
    $("#setup-zu").classList.add("weg");
    $("#setup-lesefehler").classList.add("weg");
    $("#setup-verwerfen").classList.add("weg");
    for (const id of ["#f-setup", "#o-setup", "#f-setup-kurz", "#o-setup-muster", "#f-setup-muster", "#o-setup-notfall", "#f-setup-notfall"]) $(id).textContent = "";
    $("#sp-rolle").scrollTop = 0;
  }
  async function einrichtungVerwerfen(anzeigen) {
    if (fakeFestlegen) fakeFestlegen(null);
    kurzCodeEinrichtung = false;
    if (setupModus === "zugang") {
      tresor = tresorVorher; tresorVorher = null; kZugang = null; schnellTrick = null; setupModus = null; setupK = null;
      zeige(null); return;
    }
    if (tresor && tresor.unfertig) {
      if (setupModus !== "alt") { try { await schreiben("_sperre", null); } catch (x) {   } }
      tresor = null; kZugang = null; schnellTrick = null;
      if (kRoh && setupModus !== "alt") { kRoh.fill(0); }
      kRoh = null;
    }
    if (!anzeigen) return;
    $("#setup-rest").classList.add("weg");
    $("#setup-zu").classList.remove("weg");
    zeige("#s-setup"); $("#sp-rolle").scrollTop = 0;
  }
  async function einrichtenMitMuster(p) {
    const f = $("#f-setup"), knopf = $("#b-setup-muster");
    knopf.disabled = true;
    try {
      const K = setupK ? setupK.slice() : zufall(32);
      const neu = { v: 2, muster: await musterEinschliessen(K, p) };
      neu.unfertig = true;
      if (setupModus === "neu") await tresorSchreiben(neu);
      tresor = neu;
      kZugang = await tresorKey(K); kRoh = K;
      zeige("#s-setup"); setupStufe(2);
    } catch (x) {
      f.textContent = fehlerText(x);
    } finally { knopf.disabled = false; }
  }
  async function einrichtungFertig() {
    const modus = setupModus;
    setupModus = null; setupK = null; tresorVorher = null; setupStufeJetzt = 0;
    oeffneHaupt(modus === "neu");
  }
  const OHNE_GEHT_NICHT = "Dieses Gerät kann keinen Geräteschlüssel ablegen – ohne Schutz geht es hier nicht. Bitte ein Muster festlegen.";
  async function ohneSchutz() {
    if (!opt.ohneErlaubt) return;
    const f = $("#f-setup");
    try {
      const g = await geraetSchluessel();
      if (!g) { f.textContent = OHNE_GEHT_NICHT; return; }
      const K = setupK ? setupK.slice() : zufall(32);
      const t = { v: 2, ohne: true, kOffen: await einpacken(g, K) };
      await tresorSchreiben(t);
      const modus = setupModus;
      tresor = t; kRoh = K; kZugang = null; schnellTrick = null;
      setupModus = null; setupK = null; tresorVorher = null;
      zeige(null);
      if (startOk) { const ok = startOk; startOk = null; ok({ K: K.slice(), neu: modus === "neu" }); }
    } catch (x) { f.textContent = fehlerText(x); }
  }
  async function ohneK(t) {
    try {
      if (t.kRoh) return vonB64u(t.kRoh);
      const g = await geraetSchluessel();
      return g ? await auspacken(g, t.kOffen) : null;
    } catch (x) { return null; }
  }
  function knoepfeVerbinden() {
    $("#b-setup-zu").onclick = async () => { await einrichtungVerwerfen(true); };
    $("#b-setup-neu").onclick = () => { setupVorbereiten(); };
    $("#b-setup-ohne").onclick = ohneSchutz;
    $("#b-setup-muster").onclick = async () => {
      const p = await musterNeuFestlegen();
      zeige("#s-setup");
      if (p) { $("#o-setup-muster").textContent = "Muster festgelegt ✓ (" + p.length + " Kästchen – " + musterStaerke(p.length) + ")"; $("#f-setup-muster").textContent = ""; }
      if (p && setupStufeJetzt === 1) await einrichtenMitMuster(p);
    };
    $("#b-setup-kurz").onclick = async () => {
      const f = $("#f-setup-kurz"); f.textContent = "";
      if (!tresor || !tresor.unfertig || !kZugang) { await einrichtungVerwerfen(true); return; }
      kurzCodeEinrichtung = true;
      let trick = null;
      try { trick = await schnellFestlegen(); }
      finally { fakeEbene().classList.remove("pflicht"); }
      if (!trick && !(tresor && tresor.unfertig)) { kurzCodeEinrichtung = false; return; }
      if (!trick) { kurzCodeEinrichtung = false; zeige("#s-setup"); setupStufe(2); f.textContent = "Abgebrochen – tippe auf „Kurz-Code festlegen“, um es nochmal zu versuchen."; return; }
      try {
        await kurzSpeichern(trick, true);
        await musterErfolg();
      } catch (x) { kurzCodeEinrichtung = false; f.textContent = fehlerText(x); return; }
      kurzCodeEinrichtung = false;
      zeige("#s-setup"); setupStufe(3);
    };
    $("#b-setup-notfall").onclick = async () => {
      const f = $("#f-setup-notfall"), o = $("#o-setup-notfall");
      f.textContent = ""; o.textContent = "";
      if (!kRoh || !tresor) { einrichtungFertig(); return; }
      const neu = await musterNeuFestlegen("notfall", async (p) => {
        try { const k = await musterOeffnen(p); k.fill(0); return "Das ist dein normales Muster – das Notfall-Muster muss anders sein. Bitte ein anderes wischen."; }
        catch (x) { return ""; }
      });
      zeige("#s-setup");
      if (!neu) return;
      try {
        const t = JSON.parse(JSON.stringify(tresor));
        t.notMuster = await notMusterEinschliessen(neu, BRETT_GOLD);
        delete t.notfallNeu;
        await tresorSchreiben(t);
        tresor = t;
      } catch (x) { f.textContent = fehlerText(x); return; }
      einrichtungFertig();
    };
    $("#b-setup-weiter").onclick = () => { einrichtungFertig(); };
    $("#b-buehne-abbruch").onclick = () => {
      buehneAbgebrochen = true;
      if (buehneStopp) buehneStopp();
      if (buehneAbbruch) buehneAbbruch();
    };
  }

  function sperren() {
    kZugang = null; schnellTrick = null; vollEntsperrtSeit = 0;
    if (kRoh) { kRoh.fill(0); kRoh = null; }
    fakeWeg(false);
    $("#f-sperre").textContent = "";
    buehneAus();
    netzModus = { sichtbar: false, fertig: altSchloss ? altKurzTipp : entsperrenMitMuster };
    musterZustand().then((z) => {
      if (z.aus) { allesLoeschen(); return; }
      zeige("#s-sperre");
    }, () => zeige("#s-sperre"));
  }
  let zuGemacht = false;
  function vollsperre() {
    kZugang = null; schnellTrick = null; vollEntsperrtSeit = 0;
    if (kRoh) { kRoh.fill(0); kRoh = null; }
    wurzel.classList.add("sp-deckel");
    if (document.hidden) { zuGemacht = true; return; }
    location.reload();
  }
  function wiederDa() { if (zuGemacht) { zuGemacht = false; location.reload(); return true; } return false; }
  touchWaechter = function (ziel, art, fn, capture) {
    const e = { ziel, art, fn, capture: !!capture, passiv: null };
    (touchWaechter.liste || (touchWaechter.liste = [])).push(e); touchWaechterSetzen(e);
    if (!touchWaechter.obs) {
      touchWaechter.obs = new MutationObserver(() => touchWaechter.liste.forEach(touchWaechterSetzen));
      touchWaechter.obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    }
  };
  function touchWaechterSetzen(e) {
    const h = document.documentElement.classList;
    const passiv = h.contains("pm-an") && !h.contains("pm-zu") && !h.contains("kipp-an") && !h.contains("kipp-tor") && !h.contains("gold-muster");
    if (e.passiv === passiv) return;
    if (e.passiv !== null) e.ziel.removeEventListener(e.art, e.fn, { capture: e.capture });
    e.ziel.addEventListener(e.art, e.fn, { passive: passiv, capture: e.capture }); e.passiv = passiv;
  }
  touchWaechter(document, "touchmove", (e) => { const s = document.getElementById("s-sperre"); if (s && !s.classList.contains("weg")) e.preventDefault(); });

  let buehneAbbruch = null, buehneStopp = null, buehneAbgebrochen = false;
  function buehneAn() {
    $("#f-sperre").textContent = "";
    $("#buehne-leiste").classList.remove("weg"); $("#s-sperre").classList.add("buehne");
    buehneAbgebrochen = false;
    netzGesperrt = true;
    wurzel.classList.add("buehne-an");
    window.scrollTo(0, 0);
    zeige("#s-sperre");
  }
  function buehneAus() {
    netzModus = null; buehneAbbruch = null; netzGesperrt = false; buehneStopp = null;
    $("#buehne-leiste").classList.add("weg"); $("#f-sperre").textContent = ""; $("#s-sperre").classList.remove("buehne");
    ansageWeg(); fingerWeg();
    wurzel.classList.remove("buehne-an");
  }
  buehneWarte = function (ms) {
    if (buehneAbgebrochen) return Promise.resolve(false);
    return new Promise((ok) => {
      const t = setTimeout(() => { buehneStopp = null; ok(true); }, ms);
      buehneStopp = () => { clearTimeout(t); buehneStopp = null; ok(false); };
    });
  };
  function ansageZeigen(text, fehler) {
    let a = document.getElementById("ansage");
    if (!a) { a = document.createElement("div"); a.id = "ansage"; document.body.appendChild(a); }
    a.textContent = text;
    a.classList.toggle("fehler-ton", !!fehler);
    void a.offsetWidth; a.classList.add("an");
  }
  function ansageWeg() { const a = document.getElementById("ansage"); if (a) a.classList.remove("an"); }
  async function ansage(text, ms, fehler) {
    netzGesperrt = true;
    ansageZeigen(text, fehler);
    const weiter = await buehneWarte(ms);
    ansageWeg();
    return weiter && buehneWarte(380);
  }
  function fingerWeg() { const f = document.getElementById("demo-finger"); if (f) f.classList.remove("an"); }
  function netzZeichnen(verdeckt) {
    if (buehneAbgebrochen) return Promise.resolve(null);
    return new Promise((ok) => {
      netzModus = { sichtbar: !verdeckt, fertig: (p) => { netzGesperrt = true; ok(p); } };
      buehneAbbruch = () => ok(null);
      netzGesperrt = false;
    });
  }
  async function musterNeuFestlegen(art, pruefen) {
    buehneAn();
    const mitBrett = (p) => { if (p) p.brett = BRETT_GOLD; return p; };
    const min = art === "notfall" ? MUSTER_MIN_NOTFALL : MUSTER_MIN;
    try {
      if (window.goldVorfuehren && !(await window.goldVorfuehren())) return null;
      if (!(await ansage(art === "notfall"
        ? "Wische dein Notfall-Muster über die goldene Wand – mindestens " + min + " Kästchen und anders als dein normales Muster."
        : "Wische dein neues Muster über die goldene Wand – mindestens " + MUSTER_MIN +
        " Kästchen, gern über den ganzen Bildschirm. Die schwarzen Stellen helfen dir, es wiederzufinden.", 4600))) return null;
      for (;;) {
        const p1 = await netzZeichnen();
        if (!p1) return null;
        if (p1.length < min) {
          if (!(await ansage("Mindestens " + min + " Kästchen verbinden – du hattest " + p1.length + ". Nochmal!", 2600, true))) return null;
          continue;
        }
        if (pruefen) {
          ansageZeigen("Prüfe …");
          const fehler = await pruefen(mitBrett(p1.slice()));
          if (fehler) { if (!(await ansage(fehler, 3400, true))) return null; continue; }
        }
        if (!(await ansage(p1.length + " Kästchen – " + musterStaerke(p1.length, min) + "\nZur Kontrolle dasselbe Muster nochmal wischen.", 3800))) return null;
        const p2 = await netzZeichnen();
        if (!p2) return null;
        if (p1.join("|") === p2.join("|")) { await ansage(art === "notfall" ? "Notfall-Muster festgelegt ✓" : "Muster festgelegt ✓", 1300); return mitBrett(p1); }
        if (!(await ansage("Die beiden Muster waren verschieden – bitte nochmal von vorn.", 2800, true))) return null;
      }
    } finally { buehneAus(); }
  }

  async function notfallAusfuehren(punkte) {
    const alt = tresor, K2 = zufall(32);
    const t = { v: 2, muster: await musterEinschliessen(K2, punkte, (alt.notMuster && alt.notMuster.brett) || BRETT_GOLD) };
    if (alt.schnellAus || alt.schnell) t.schnellAus = true;
    await dbLoeschen();
    await tresorSchreiben(t);
    tresor = t;
    return K2;
  }
  async function entsperrenMitMuster(p) {
    const f = $("#f-sperre");
    f.textContent = "";
    if (p.length < MUSTER_ENTSPERREN_MIN || netzGesperrt) return;
    netzGesperrt = true;
    let K;
    try {
      const z = await musterZustand();
      if (z.aus || z.bis > Date.now()) {
        const nf = (await lesen("_fehler_notfall")) || { n: 0, bis: 0, aus: false };
        if (nf.bis !== z.bis || nf.aus !== !!z.aus) { nf.n = 0; nf.bis = z.bis; nf.aus = !!z.aus; }
        if (nf.n >= NOTFALL_IN_SPERRE) { if (z.aus) allesLoeschen(); return; }
        nf.n += 1; await schreiben("_fehler_notfall", nf);
        if (!(await notMusterOeffnen(p))) { if (z.aus) allesLoeschen(); return; }
        K = await notfallAusfuehren(p);
      } else {
        const n = await musterFehlversuch();
        try {
          K = await musterOeffnen(p);
        } catch (x) {
          if (!(await notMusterOeffnen(p))) {
            if (n.aus) { f.textContent = ""; setTimeout(allesLoeschen, 600); return; }
            return;
          }
          K = await notfallAusfuehren(p);
        }
      }
    } catch (x) { return; }
    finally { netzGesperrt = false; }
    f.textContent = "";
    await musterErfolg();
    netzModus = null;
    wurzel.classList.remove("fake-kulisse");
    kZugang = await tresorKey(K); kRoh = K;
    await schnellLaden();
    entriegeln(() => oeffneHaupt(false));
  }
  function oeffneHaupt(neu) {
    vollEntsperrtSeit = Date.now();
    vollPerfSeit = perfJetzt(); vollUhrMax = vollEntsperrtSeit;
    if (schnellPflichtNoetig()) { kurzCodeEinrichtung = true; setTimeout(() => schnellPflicht(true), 600); }
    zeige(null);
    if (startOk) { const ok = startOk; startOk = null; ok({ K: kRoh.slice(), neu: !!neu }); }
    if (tresor && tresor.notfallNeu) setTimeout(notfallNeuFragen, 1500);
  }
  function notfallNeuFragen() {
    if (!tresor || !tresor.notfallNeu || !kRoh) return;
    const sp = $("#s-sperre");
    if (kurzCodeEinrichtung || fakeFestlegen || fakeAn() || (sp && !sp.classList.contains("weg")) || document.hidden) { setTimeout(notfallNeuFragen, 2000); return; }
    const t = JSON.parse(JSON.stringify(tresor)); delete t.notfallNeu;
    tresorSchreiben(t).then(() => { tresor = t; }, () => {   });
    frage("Notfall-Muster neu festlegen", "Dein Notfall-Muster wurde ausgeschaltet – es wird jetzt sicherer gespeichert. Bitte lege es neu fest. Bis dahin hat diese App kein Notfall-Muster.", "Jetzt festlegen")
      .then((ja) => { if (ja && kRoh && tresor && !tresor.notMuster) notfallSchalter(); }, () => {   });
  }
  function entriegeln(beiOffen) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
    beiOffen();
  }

  async function altUebernehmen(t) {
    if (!t || t.v === 2) return t;
    if (t.ohne) return { v: 2, ohne: true, kOffen: t.kOffen, kRoh: t.kRoh };
    if (t.art === "kurz") { altSchloss = t; return { v: 2, altKurz: true }; }
    if (t.wrap && t.salz) {
      const brett = t.brett || BRETT_GOLD;
      const neu = { v: 2, muster: { salz: t.salz, brett, k: t.wrap } };
      if (t.notfall) neu.notMuster = { salz: t.salz, brett, pruef: t.notfall };
      await tresorSchreiben(neu);
      return neu;
    }
    return null;
  }
  let altTipps = [], altUhr = 0;
  function altKurzTipp(p) {
    if (netzGesperrt || !altSchloss) return;
    if (p.length !== 1) { altTipps = []; return; }
    altTipps.push(p[0]); clearTimeout(altUhr);
    if (altSchloss.n && altTipps.length >= altSchloss.n) altKurzPruefen();
    else if (!altSchloss.n) altUhr = setTimeout(altKurzPruefen, ALT_KURZ_WARTE);
  }
  async function altKurzPruefen() {
    const p = altTipps.slice(0, 9); altTipps = [];
    if (p.length < 2 || netzGesperrt) return;
    netzGesperrt = true;
    let K = null;
    try {
      const z = await musterZustand();
      if (z.aus) { allesLoeschen(); return; }
      if (z.bis > Date.now()) return;
      const n = await musterFehlversuch();
      try { K = await auspacken(await pwSchluessel("QRK-App-Kurz " + BRETT_GOLD + " " + p.join("-"), vonB64u(altSchloss.salz)), altSchloss.wrap); }
      catch (x) { K = null; }
      if (!K) { if (n.aus) setTimeout(allesLoeschen, 600); return; }
      await musterErfolg();
    } catch (x) { return; } finally { netzGesperrt = false; }
    netzModus = null; tresor = null; altSchloss = null;
    setupModus = "alt"; setupK = K;
    setupVorbereiten();
  }

  let vollEntsperrtSeit = 0;
  const UHR_RUECK_MS = 2 * 60 * 1000;
  let vollPerfSeit = 0, vollUhrMax = 0;
  function perfJetzt() { try { return performance.now(); } catch (x) { return 0; } }
  const vollAbgelaufen = () => {
    if (!kZugang || vollEntsperrtSeit <= 0) return false;
    const jetzt = Date.now(), wand = jetzt - vollEntsperrtSeit, lauf = perfJetzt() - vollPerfSeit;
    if (wand > VOLL_MS || lauf > VOLL_MS) return true;
    if (jetzt < vollUhrMax - UHR_RUECK_MS || wand < lauf - UHR_RUECK_MS) return true;
    if (jetzt > vollUhrMax) vollUhrMax = jetzt;
    return false;
  };
  let schnellTrick = null;
  let fakeTipps = [], fakeStart = null, fakeFestlegen = null;
  let kurzCodeEinrichtung = false;
  function fakeEbene() {
    let f = document.getElementById("fake");
    if (f) return f;
    f = document.createElement("div");
    f.id = "fake"; f.className = "weg";
    f.innerHTML = '<div id="fake-marken"></div><p id="fake-hinweis"></p>' +
      '<div class="fake-karte"><div class="fake-symbol">!</div><p class="fake-titel">Sitzung abgelaufen</p>' +
      '<p class="fake-text">Aus Sicherheitsgr&uuml;nden wurde die Sitzung beendet. Bitte starte die App neu.</p>' +
      '<button id="fake-neu" type="button">Neu starten</button></div>' +
      '<button id="fake-abbrechen" type="button">Abbrechen</button>';
    document.body.appendChild(f);
    f.addEventListener("pointerdown", fakeDruck);
    f.addEventListener("pointermove", fakeBewegung);
    f.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    f.querySelector("#fake-neu").addEventListener("click", (e) => { e.stopPropagation(); if (!fakeFestlegen && Date.now() >= fakeScharfAb) fakeVollsperre("Neu starten"); });
    f.querySelector("#fake-abbrechen").addEventListener("click", (e) => { e.stopPropagation(); if (fakeFestlegen) fakeFestlegen(null); });
    return f;
  }
  let kulisseVorher = null;
  function fakeKulisseAn() {
    if (!tresor || tresor.ohne || !$("#s-sperre").classList.contains("weg")) return false;
    kulisseVorher = { seite: $("#s-setup").classList.contains("weg") ? null : "#s-setup", y: $("#sp-rolle").scrollTop };
    wurzel.classList.add("fake-kulisse");
    $("#f-sperre").textContent = "";
    zeige("#s-sperre");
    window.scrollTo(0, 0);
    return true;
  }
  function fakeKulisseAus() {
    const v = kulisseVorher;
    kulisseVorher = null;
    if (!v) return;
    zeige(v.seite);
    if (v.seite) $("#sp-rolle").scrollTop = v.y;
  }
  function fakeZeigen() {
    const f = fakeEbene();
    if (!fakeAn() && !fakeKulisseAn()) return;
    fakeTipps = []; fakeStart = null;
    fakeScharfAb = Infinity;
    f.classList.remove("festlegen");
    f.classList.add("mit-kulisse");
    f.classList.remove("weg");
    wurzel.classList.add("fake-aktiv");
  }
  function fakeWeg(zurueck) {
    const f = document.getElementById("fake");
    if (f) { f.classList.add("weg"); f.classList.remove("festlegen"); f.classList.remove("mit-kulisse"); }
    wurzel.classList.remove("fake-aktiv");
    fakeMarken([]);
    fakeTipps = []; fakeStart = null;
    if (zurueck) fakeKulisseAus(); else kulisseVorher = null;
  }
  function fakeAn() { const f = document.getElementById("fake"); return !!(f && !f.classList.contains("weg")); }
  let klickSperreBis = 0;
  document.addEventListener("focusin", (e) => {
    if (Date.now() < klickSperreBis && e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) e.target.blur();
  }, true);
  let fakeScharfAb = Infinity;
  function fakeScharfMachen() { if (fakeScharfAb === Infinity) fakeScharfAb = Date.now() + FAKE_SCHARF_MS; }
  window.addEventListener("focus", fakeScharfMachen);
  window.addEventListener("pageshow", fakeScharfMachen);
  document.addEventListener("click", (e) => {
    if (Date.now() < klickSperreBis) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function fakeVollsperre() { klickSperreBis = Date.now() + 700; fakeWeg(false); vollsperre(); }
  function kurzBereit() {
    return wurzel.classList.contains("fake-kulisse") && !$("#s-sperre").classList.contains("weg") && typeof window.goldZelle === "function";
  }
  function fakeZelle(e) { return kurzBereit() ? window.goldZelle(e.clientX, e.clientY) : null; }
  function fakeMarken(liste) {
    const box = document.getElementById("fake-marken");
    if (!box) return;
    box.textContent = "";
    if (!kurzBereit()) return;
    for (const k of liste) {
      const r = window.goldZellenRechteck(k);
      if (!r) continue;
      const i = document.createElement("i");
      i.style.left = r.x.toFixed(1) + "px"; i.style.top = r.y.toFixed(1) + "px";
      i.style.width = r.w.toFixed(1) + "px"; i.style.height = r.h.toFixed(1) + "px";
      box.appendChild(i);
    }
  }
  function fakeUnterKarte(e, zelle) {
    const k = document.querySelector("#fake .fake-karte");
    if (!k || !kurzBereit()) return false;
    const r = k.getBoundingClientRect(), drin = (x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const q = window.goldZellenRechteck(zelle);
    return drin(e.clientX, e.clientY) || (!!q && drin(q.x + q.w / 2, q.y + q.h / 2));
  }
  function fakeDruck(e) {
    if (e.target.closest && e.target.closest("button")) return;
    if (!fakeFestlegen && Date.now() < fakeScharfAb) { fakeStart = null; return; }
    klickSperreBis = Date.now() + 700;
    fakeStart = { x: e.clientX, y: e.clientY };
    const zelle = fakeZelle(e);
    if (zelle === null) return;
    if (fakeUnterKarte(e, zelle)) {
      if (fakeFestlegen) { fakeFestlegen("karte"); return; }
      fakeTipps = []; fakeVollsperre("Fenster angetippt"); return;
    }
    if (fakeFestlegen) { fakeFestlegen(zelle); return; }
    fakeTipps.push(zelle);
    if (fakeTipps.length < 2) return;
    const r1 = !!schnellTrick && fakeTipps[0] === schnellTrick[0], r2 = !!schnellTrick && fakeTipps[1] === schnellTrick[1];
    fakeTipps = [];
    if (r1 && r2) {
      klickSperreBis = Date.now() + 700;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      fakeWeg(true);
    }
    else fakeVollsperre();
  }
  function fakeBewegung(e) {
    if (!fakeStart || fakeFestlegen || (e.pointerType === "mouse" && !e.buttons)) return;
    const weg = Math.hypot(e.clientX - fakeStart.x, e.clientY - fakeStart.y);
    if (weg > FAKE_WISCH_PX) { fakeStart = null; fakeVollsperre(); }
  }
  async function schnellLaden() {
    let t = null;
    try { t = tresor.schnell ? await auspackenJson(kZugang, tresor.schnell) : null; } catch (x) { t = null; }
    const ok = (z) => typeof z === "string" && /^gold\d:-?\d+,-?\d+$/.test(z);
    schnellTrick = t && ok(t[0]) && ok(t[1]) ? t : null;
  }
  function schnellFestlegen() {
    const f = fakeEbene(), hinweis = f.querySelector("#fake-hinweis");
    return new Promise((fertig) => {
      let erst = [], zweit = [];
      const text = () => {
        hinweis.textContent = !erst.length ? (kurzCodeEinrichtung ? "Kurz-Code festlegen (zum schnellen Wiederöffnen): tippe dein 1. geheimes Kästchen" : "Tippe dein 1. geheimes Kästchen") : erst.length === 1 ? "Tippe dein 2. geheimes Kästchen" :
          !zweit.length ? "Zur Bestätigung: 1. Kästchen nochmal" : "… und das 2. Kästchen";
      };
      let pause = false;
      fakeFestlegen = (zelle) => {
        if (zelle === null) { ende(null); return; }
        if (pause) return;
        if (zelle === "karte") {
          hinweis.textContent = "Kästchen unter dem Fenster zählen nicht – nimm ein freies";
          pause = true; setTimeout(() => { pause = false; text(); }, 1400);
          return;
        }
        if (erst.length < 2) {
          if (erst.length === 1 && zelle === erst[0]) return;
          erst.push(zelle); fakeMarken(erst);
          if (erst.length === 2) {
            pause = true;
            setTimeout(() => { pause = false; fakeMarken([]); text(); }, 600);
            return;
          }
        } else {
          zweit.push(zelle); fakeMarken(zweit);
          if (zweit.length === 2) {
            pause = true;
            if (zweit[0] === erst[0] && zweit[1] === erst[1]) {
              hinweis.textContent = "Gespeichert ✓";
              setTimeout(() => ende(erst), 1200);
              return;
            }
            erst = []; zweit = [];
            hinweis.textContent = "Stimmt nicht überein – nochmal von vorn";
            setTimeout(() => { pause = false; fakeMarken([]); text(); }, 1400);
            return;
          }
        }
        text();
      };
      const ende = (wert) => { fakeFestlegen = null; fakeWeg(true); fertig(wert); };
      fakeTipps = []; fakeStart = null;
      if (!fakeKulisseAn()) { fakeFestlegen = null; fertig(null); return; }
      fakeMarken([]); text();
      f.classList.add("festlegen"); f.classList.add("mit-kulisse"); f.classList.remove("weg");
    });
  }
  async function kurzSpeichern(trick, fertigMachen) {
    const t = JSON.parse(JSON.stringify(tresor));
    t.schnell = await einpackenJson(kZugang, trick);
    delete t.schnellAus;
    if (fertigMachen) delete t.unfertig;
    await tresorSchreiben(t);
    tresor = t; schnellTrick = trick;
  }
  async function schnellKnopf(mitMeldung) {
    const trick = await schnellFestlegen();
    if (!trick) return false;
    try { await kurzSpeichern(trick, false); if (mitMeldung) melden("Kurz-Code festgelegt ✓"); return true; }
    catch (x) { melden(fehlerText(x), true); return false; }
  }
  async function schnellAusschalten() {
    try {
      const t = JSON.parse(JSON.stringify(tresor));
      delete t.schnell;
      t.schnellAus = true;
      await tresorSchreiben(t);
      tresor = t; schnellTrick = null;
      melden("Kurz-Code aus – nach dem Schließen gilt sofort wieder das Muster");
    } catch (x) { melden(fehlerText(x), true); }
  }
  function schnellPflichtNoetig() { return !!kZugang && !!tresor && !tresor.ohne && !schnellTrick && !tresor.schnellAus && !fakeFestlegen; }
  async function schnellPflicht(vorgemerkt) {
    if (!schnellPflichtNoetig() || (kurzCodeEinrichtung && !vorgemerkt)) { if (vorgemerkt) kurzCodeEinrichtung = false; return; }
    kurzCodeEinrichtung = true;
    try { if (opt.kameraAus) opt.kameraAus(); } catch (x) {   }
    fakeEbene().classList.add("pflicht");
    try { await schnellKnopf(false); }
    finally { kurzCodeEinrichtung = false; fakeEbene().classList.remove("pflicht"); }
  }
  setInterval(() => {
    if (!vollAbgelaufen() || fakeFestlegen) return;
    if (fakeAn()) fakeVollsperre(); else vollsperre();
  }, 30 * 1000);

  async function aktuellesMusterPruefen() {
    const z = await musterZustand();
    if (z.bis > Date.now()) { melden(musterFehlerText(z), true); return null; }
    buehneAn();
    const bereit = await ansage("Wische zuerst dein AKTUELLES Muster.", 2400);
    const alt = bereit ? await netzZeichnen(true) : null;
    if (!alt) { buehneAus(); zeige(null); return null; }
    let K;
    netzGesperrt = true;
    ansageZeigen("Prüfe …");
    const n = await musterFehlversuch();
    try {
      K = await musterOeffnen(alt);
    } catch (x) {
      buehneAus();
      if (n.aus) { allesLoeschen(); return null; }
      zeige(null);
      melden(musterFehlerText(n), true);
      return null;
    } finally { netzGesperrt = false; }
    await musterErfolg();
    buehneAus();
    return K;
  }
  async function musterAendern() {
    const K = await aktuellesMusterPruefen();
    if (!K) return;
    const neu = await musterNeuFestlegen(null, async (p) => {
      if (!(await notMusterOeffnen(p))) return "";
      return "Das ist dein Notfall-Muster – dein Muster muss anders sein. Bitte ein anderes wischen.";
    });
    zeige(null);
    if (!neu) { K.fill(0); return; }
    try {
      const t = JSON.parse(JSON.stringify(tresor));
      t.muster = await musterEinschliessen(K, neu, BRETT_GOLD);
      await tresorSchreiben(t);
      tresor = t;
      melden("Muster geändert ✓");
    } catch (x) { melden(fehlerText(x), true); } finally { K.fill(0); }
  }
  async function notfallSchalter() {
    if (tresor.notMuster) {
      if (await frage("Notfall-Muster ausschalten?", "Dann hast du nicht mehr die Möglichkeit, im Notfall die Inhalte unbemerkt zu löschen.", "Ausschalten")) {
        try { const t = JSON.parse(JSON.stringify(tresor)); delete t.notMuster; await tresorSchreiben(t); tresor = t; melden("Notfall-Muster aus"); }
        catch (x) { melden(fehlerText(x), true); }
      }
      return;
    }
    const K = await aktuellesMusterPruefen();
    if (!K) return;
    const neu = await musterNeuFestlegen("notfall", async (p) => {
      try { const k = await musterOeffnen(p); k.fill(0); return "Das ist dein normales Muster – das Notfall-Muster muss anders sein. Bitte ein anderes wischen."; }
      catch (x) { return ""; }
    });
    zeige(null);
    if (!neu) { K.fill(0); return; }
    try {
      const t = JSON.parse(JSON.stringify(tresor));
      t.notMuster = await notMusterEinschliessen(neu, BRETT_GOLD);
      delete t.notfallNeu;
      await tresorSchreiben(t);
      tresor = t;
      melden("Notfall-Muster festgelegt ✓");
    } catch (x) { melden(fehlerText(x), true); } finally { K.fill(0); }
  }
  async function kurzSchalter() {
    if (!opt.ohneErlaubt || !schnellTrick) { await schnellKnopf(true); return; }
    if (await frage("Kurz-Code ausschalten?", "Dann musst du nach dem Sperren wieder das ganze Muster wischen.", "Ausschalten")) await schnellAusschalten();
  }
  async function schutzAus() {
    if (!opt.ohneErlaubt || !kRoh) return;
    if (!(await frage("Schutz ausschalten?", "Dann öffnet diese App <b>ohne Code</b> – wer das entsperrte iPhone hat, kann alles darin sehen.", "Ausschalten"))) return;
    try {
      const g = await geraetSchluessel();
      if (!g) { melden(OHNE_GEHT_NICHT, true); return; }
      const t = { v: 2, ohne: true, kOffen: await einpacken(g, kRoh) };
      await tresorSchreiben(t);
      tresor = t; kZugang = null; schnellTrick = null; vollEntsperrtSeit = 0;
      melden("Schutz ist aus. Einschalten: Schriftzug gedrückt halten.");
    } catch (x) { melden(fehlerText(x), true); }
  }
  function schutzAn() {
    if (!kRoh || !tresor || !tresor.ohne) return;
    setupModus = "zugang"; tresorVorher = tresor; setupK = kRoh.slice();
    setupVorbereiten();
  }
  const ZEILE = (id, titel, unter, rechts) => '<button class="m-zeile" id="' + id + '" type="button"><span>' + titel + (unter ? '<br><span class="leise klein">' + unter + '</span>' : "") +
    '</span>' + rechts + '</button>';
  const PFEIL = '<span class="leise">›</span>', SCHALTER = (an) => '<span class="schalter' + (an ? " an" : "") + '"></span>';
  function zugangHtml() {
    if (!tresor || tresor.ohne) {
      return '<p class="text">Diese App hat <b>keinen Schutz</b>. Geschützt ist sie nur durch den Gerätecode – wer das entsperrte iPhone hat, sieht alles darin.</p>' +
        '<button class="knopf voll" id="z-schutz-an" type="button">Schutz einschalten</button>';
    }
    return ZEILE("z-muster", "Muster ändern", "", PFEIL) +
      (opt.ohneErlaubt ? ZEILE("z-kurz", "Kurz-Code", "Nach dem Verlassen kommst du mit deinem geheimen Kurz-Code wieder hinein, ohne das ganze Muster.", SCHALTER(!!schnellTrick))
        : ZEILE("z-kurz", "Kurz-Code ändern", "", PFEIL)) +
      ZEILE("z-notfall", "Notfall-Muster", "Ein zweites Muster für den Notfall. Zwingt dich jemand, die App zu öffnen, wischst du es statt deines Musters – dann löscht die App still alle Einträge und öffnet sich leer.", SCHALTER(!!tresor.notMuster)) +
      (opt.ohneErlaubt ? ZEILE("z-ohne", "Schutz ausschalten", "", PFEIL) : "");
  }
  function zugangVerbinden(box, zu) {
    const an = (id, fn) => { const b = box.querySelector("#" + id); if (b) b.addEventListener("click", () => { if (zu) zu(); fn(); }); };
    an("z-muster", musterAendern);
    an("z-kurz", kurzSchalter);
    an("z-notfall", notfallSchalter);
    an("z-ohne", schutzAus);
    an("z-schutz-an", schutzAn);
  }

  let blurEgalBis = 0, kameraFrageVersteckt = false, kameraFrageSeit = 0;
  try {
    const md = navigator.mediaDevices;
    if (md && md.getUserMedia) {
      const orig = md.getUserMedia.bind(md);
      md.getUserMedia = function (c) { blurEgalBis = Date.now() + 20000; return orig(c).then((s) => { blurEgalBis = Date.now() + 1500; return s; }, (x) => { blurEgalBis = Date.now() + 1500; throw x; }); };
    }
  } catch (x) {   }
  const kameraFragt = () => Date.now() < blurEgalBis;
  function verlassenSperren() {
    if (!kZugang || !tresor || tresor.unfertig || tresor.ohne) return;
    if (schnellTrick && !fakeFestlegen) fakeZeigen();
    else { fakeWeg(false); vollsperre(); }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && kameraFragt()) { kameraFrageVersteckt = true; kameraFrageSeit = Date.now(); return; }
    if (!document.hidden && kameraFrageVersteckt) {
      kameraFrageVersteckt = false;
      if (Date.now() - kameraFrageSeit < KAMERA_FRAGE_MS) return;
      verlassenSperren();
    }
    kameraFrageVersteckt = false;
    if (!document.hidden) { if (wiederDa()) return; fakeScharfMachen(); }
    if (document.hidden) {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      const sp = $("#s-sperre");
      const heikel = !!fakeFestlegen || (!!sp && !sp.classList.contains("weg") && !fakeAn());
      if (kZugang && tresor && !tresor.unfertig && !tresor.ohne && (!schnellTrick || heikel)) {
        if (fakeFestlegen) { const ff = fakeFestlegen; try { ff(null); } catch (x) {   } }
        fakeWeg(false); vollsperre(); return;
      }
      const mitAttrappe = kZugang && tresor && !tresor.ohne && schnellTrick && !fakeFestlegen;
      if (mitAttrappe) fakeZeigen();
      return;
    }
    if (!tresor) return;
    zurueckBearbeiten();
  });
  window.addEventListener("blur", () => {
    if (kZugang && tresor && !tresor.unfertig && !tresor.ohne && !fakeFestlegen && !kameraFragt()) {
      wurzel.classList.add("vorhang");
      verlassenSperren();
    }
  });
  window.addEventListener("focus", () => { if (wiederDa()) return; setTimeout(() => { if (!document.hidden && document.hasFocus()) wurzel.classList.remove("vorhang"); }, 250); });
  window.addEventListener("pageshow", () => { wiederDa(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wurzel.classList.remove("vorhang"); });
  async function zurueckBearbeiten() {
    if (fakeFestlegen) fakeFestlegen(null);
    if (tresor && tresor.unfertig) {
      const modus = setupModus;
      await einrichtungVerwerfen(false);
      if (modus === "zugang") return;
      if (modus === "alt") { setupModus = "alt"; }
      setupVorbereiten(); return;
    }
    const zuLange = vollAbgelaufen() || (!schnellTrick && !!kZugang);
    if (zuLange) { fakeWeg(false); vollsperre(); }
  }
  window.addEventListener("resize", () => {   });

  window.Sperre = {
    start(o) {
      opt = o || {};
      wurzel.classList.add("ok3", "sp-an");
      bauen();
      return new Promise(async (ok) => {
        startOk = ok;
        let t = null;
        try { t = await altUebernehmen(await tresorLesen()); } catch (x) { lesefehler(); return; }
        if (t && t.unfertig) { tresor = t; setupModus = "neu"; await einrichtungVerwerfen(false); t = null; }
        if (!t) {
          let verwaist = true;
          try { verwaist = await datenMitK(); } catch (x) { verwaist = true; }
          if (verwaist) { lesefehler(); return; }
          setupModus = "neu"; setupK = null; setupVorbereiten(); return;
        }
        if (t.ohne) {
          const K = await ohneK(t);
          if (!K) { lesefehler(); return; }
          if (t.kRoh) {
            try { const g = await geraetSchluessel(); if (g) { t = { v: 2, ohne: true, kOffen: await einpacken(g, K) }; await tresorSchreiben(t); } } catch (x) {   }
          }
          if (opt.ohneErlaubt) { tresor = t; kRoh = K; startOk = null; zeige(null); ok({ K: K.slice(), neu: false }); return; }
          setupModus = "alt"; setupK = K; tresorVorher = t; tresor = null;
          setupVorbereiten(); return;
        }
        if (t.notMuster && (t.notMuster.k || !t.notMuster.pruef)) {
          const t2 = JSON.parse(JSON.stringify(t)); delete t2.notMuster; t2.notfallNeu = true;
          try { await tresorSchreiben(t2); } catch (x) {   }
          t = t2;
        }
        tresor = t;
        sperren();
      });
    },
    zugangHtml,
    zugangVerbinden,
    datenVerwerfen,
    ohne: () => !tresor || !!tresor.ohne,
  };
})();
