(function () {
  "use strict";
  const MARKE = "\u0000KARTE1:";
  const UEB_PRAEFIX = "OFFK3Y-UEBERGABE2:", UEB_AAD = "OFFK3Y-UEBERGABE2|";
  const ARTEN = { foto: "Foto", rechnung: "Rechnung", kontakt: "Kontakt", termin: "Termin", notiz: "Notiz", dokument: "Dokument", krypto: "Zahlungsanforderung", diktat: "Diktat" };
  const MIT_BILD = { foto: 1, dokument: 1 };
  const MIT_TON = { diktat: 1 };
  const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const s = (x, max) => String(x == null ? "" : x).slice(0, max || 2000);
  const b64 = (u8) => { let t = ""; for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(t); };
  const unb64 = (t) => { const r = atob(t), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };

  function zerlegen(text) {
    const t = String(text || "").trim();
    if (t.indexOf(UEB_PRAEFIX) !== 0) throw new Error("keine Übergabe");
    const teile = t.slice(UEB_PRAEFIX.length).replace(/\s+/g, "").split(".");
    if (teile.length !== 2) throw new Error("kaputt");
    const kopf = JSON.parse(dec.decode(unb64(teile[0])));
    if (!kopf || typeof kopf.a !== "string" || !/^[0-9a-f]{16}$/.test(kopf.a)) throw new Error("kaputt");
    const roh = unb64(teile[1]);
    if (roh.length < 12 + 16) throw new Error("zu kurz");
    let k = null;
    if (typeof kopf.k === "string") { k = unb64(kopf.k); if (k.length !== 32) throw new Error("kaputt"); }
    return { a: kopf.a, n: s(kopf.n, 40).replace(/[\u0000-\u001f\u007f-\u009f­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g, "").replace(/\s+/g, " ").trim() || "App", k, roh };
  }
  async function entpacken(roh32, z) {
    const k = await crypto.subtle.importKey("raw", roh32, "AES-GCM", false, ["decrypt"]);
    const klar = await crypto.subtle.decrypt({ name: "AES-GCM", iv: z.roh.subarray(0, 12), additionalData: enc.encode(UEB_AAD + z.a) }, k, z.roh.subarray(12));
    const o = JSON.parse(dec.decode(new Uint8Array(klar)));
    if (!o || typeof o !== "object" || o.v !== 1 || typeof o.art !== "string") throw new Error("unbekanntes Format");
    return o;
  }

  function karteAus(text) {
    const t = String(text || "");
    if (t.indexOf(MARKE) !== 0) return null;
    try { const k = JSON.parse(t.slice(MARKE.length)); return k && typeof k === "object" && typeof k.art === "string" ? k : null; } catch (x) { return null; }
  }
  const ist = (text) => !!karteAus(text);
  const artName = (k) => ARTEN[k.art] || "Übergabe";
  function datumLang(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return s(iso, 40);
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return TAGE[d.getUTCDay()] + ", " + (+m[3]) + ". " + (MONATE[+m[2] - 1] || "") + " " + m[1];
  }
  const bisOk = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k.bis || "")) && String(k.bis) > String(k.datum || "");
  function datumKurz(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "")); return m ? m[3] + "." + m[2] + "." + m[1] : s(iso, 20); }
  const vierer = (a) => s(a, 200).replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
  const zeitText = (k) => k.ganz ? "Ganztägig" : s(k.beginn, 5) + (k.ende ? " – " + s(k.ende, 5) : "");
  const laenge = (ms) => { const s = Math.max(0, Math.round((+ms || 0) / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const kontaktName = (k) => [s(k.vorname, 80), s(k.nachname, 80)].filter(Boolean).join(" ") || s(k.firma, 120) || s(k.titel, 120) || "Ohne Namen";
  function adresseText(a) {
    if (!a || typeof a !== "object") return "";
    return [s(a.strasse, 200), [s(a.plz, 20), s(a.ort, 120)].filter(Boolean).join(" "), s(a.land, 80)].filter(Boolean).join("\n");
  }
  function zeilenVon(k) { return Array.isArray(k.zeilen) ? k.zeilen.filter((z) => Array.isArray(z)).map((z) => [s(z[0], 2), s(z[1], 40)]) : []; }

  function kurz(text) {
    const k = karteAus(text); if (!k) return String(text || "");
    const ti = s(k.titel, 80);
    if (k.art === "rechnung") return "Rechnung" + (ti ? ": " + ti : "") + " = " + s(k.ergebnis, 30);
    if (k.art === "kontakt") return "Kontakt: " + kontaktName(k);
    if (k.art === "termin") return "Termin: " + (ti || "Ohne Titel") + " · " + datumKurz(k.datum) + (bisOk(k) ? " – " + datumKurz(k.bis) : "");
    if (k.art === "krypto") return "Zahlungsanforderung: " + s(k.betrag, 40);
    if (k.art === "dokument") return "Dokument: " + (ti || "Ohne Namen");
    if (k.art === "diktat") return "Diktat: " + (ti || "Aufnahme");
    return artName(k) + (ti ? ": " + ti : "");
  }
  function lesbar(text) {
    const k = karteAus(text); if (!k) return text;
    const z = [], ti = s(k.titel, 200);
    if (k.art === "rechnung") {
      z.push("Rechnung" + (ti ? ": " + ti : ""));
      for (const r of zeilenVon(k)) z.push((r[0] ? r[0] + " " : "  ") + r[1]);
      z.push("= " + s(k.ergebnis, 40));
    } else if (k.art === "kontakt") {
      z.push("Kontakt: " + kontaktName(k)); if (k.firma && (k.vorname || k.nachname)) z.push(s(k.firma, 120));
      for (const t of Array.isArray(k.tel) ? k.tel : []) if (t && t.nr) z.push(s(t.art, 20) + ": " + s(t.nr, 60));
      for (const m of Array.isArray(k.mail) ? k.mail : []) z.push("E-Mail: " + s(m, 120));
      const a = adresseText(k.adresse); if (a) z.push(a);
      if (k.geburtstag) z.push("Geburtstag: " + s(k.geburtstag, 20));
      if (k.notiz) z.push(s(k.notiz));
    } else if (k.art === "termin") {
      z.push("Termin: " + (ti || "Ohne Titel")); z.push(datumLang(k.datum) + (bisOk(k) ? " – " + datumLang(k.bis) : "") + " · " + zeitText(k));
      if (k.ort) z.push("Ort: " + s(k.ort, 200)); if (k.wdh) z.push("Wiederholung: " + s(k.wdh, 30)); if (k.notiz) z.push(s(k.notiz));
    } else if (k.art === "notiz") {
      z.push("Notiz" + (ti ? ": " + ti : "")); if (k.text) z.push(s(k.text, 5000));
    } else if (k.art === "krypto") {
      z.push("Zahlungsanforderung: " + s(k.betrag, 60) + " an " + vierer(k.adresse)); if (k.netz) z.push("Netz: " + s(k.netz, 40)); if (k.notiz) z.push(s(k.notiz));
    } else if (k.art === "diktat") {
      z.push("Diktat: " + (ti || "Aufnahme") + " · " + laenge(k.dauer));
    } else if (k.art === "dokument") {
      z.push("Dokument: " + (ti || "Ohne Namen") + (k.seite ? " · Seite " + (+k.seite || 1) + " von " + (+k.seiten || 1) : ""));
      if (k.ablauf) z.push("Gültig bis: " + datumLang(k.ablauf));
      if (k.notiz) z.push("Notiz: " + s(k.notiz));
    } else z.push(artName(k) + (ti ? ": " + ti : ""));
    if (k.gekuerzt) z.push("(gekürzt)");
    return z.join("\n");
  }

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function reihe(box, name, wert, extra) {
    if (!wert) return;
    const r = el("div", "okk-reihe" + (extra ? " " + extra : ""));
    r.appendChild(el("div", "okk-name", name)); r.appendChild(el("div", "okk-wert", wert)); box.appendChild(r);
  }
  function element(text) {
    const k = karteAus(text);
    if (!k) return document.createTextNode(String(text || ""));
    const box = el("div", "okk okk-" + (ARTEN[k.art] ? k.art : "sonst"));
    const kopf = el("div", "okk-kopf");
    kopf.appendChild(el("div", "okk-art", artName(k)));
    if (k.quelle) kopf.appendChild(el("div", "okk-quelle", "aus " + s(k.quelle, 40)));
    box.appendChild(kopf);
    const ti = s(k.titel, 200);
    if (k.art === "rechnung") {
      if (ti) box.appendChild(el("div", "okk-titel", ti));
      const st = el("div", "okk-streifen");
      for (const r of zeilenVon(k)) { const z = el("div", "okk-rz"); z.appendChild(el("div", "okk-rw", r[1])); z.appendChild(el("div", "okk-ro", r[0])); st.appendChild(z); }
      st.appendChild(el("div", "okk-strich"));
      const e = el("div", "okk-rz okk-erg"); e.appendChild(el("div", "okk-rw", s(k.ergebnis, 40))); e.appendChild(el("div", "okk-ro", "=")); st.appendChild(e);
      box.appendChild(st);
    } else if (k.art === "kontakt") {
      box.appendChild(el("div", "okk-titel", kontaktName(k)));
      if (k.firma && (k.vorname || k.nachname)) box.appendChild(el("div", "okk-unter", s(k.firma, 120)));
      for (const t of Array.isArray(k.tel) ? k.tel.slice(0, 10) : []) if (t && t.nr) reihe(box, s(t.art, 20) || "Telefon", s(t.nr, 60), "okk-mono");
      for (const m of Array.isArray(k.mail) ? k.mail.slice(0, 10) : []) reihe(box, "E-Mail", s(m, 120));
      reihe(box, "Adresse", adresseText(k.adresse));
      reihe(box, "Geburtstag", s(k.geburtstag, 20));
      reihe(box, "Notiz", s(k.notiz));
    } else if (k.art === "termin") {
      box.appendChild(el("div", "okk-titel", ti || "Ohne Titel"));
      reihe(box, bisOk(k) ? "Von" : "Datum", datumLang(k.datum));
      if (bisOk(k)) reihe(box, "Bis", datumLang(k.bis));
      reihe(box, "Zeit", zeitText(k));
      reihe(box, "Ort", s(k.ort, 200));
      reihe(box, "Wiederholung", s(k.wdh, 30));
      reihe(box, "Notiz", s(k.notiz));
    } else if (k.art === "notiz") {
      if (ti) box.appendChild(el("div", "okk-titel", ti));
      if (k.text) box.appendChild(el("div", "okk-text", s(k.text, 5000)));
    } else if (k.art === "krypto") {
      box.appendChild(el("div", "okk-betrag", s(k.betrag, 60)));
      box.appendChild(el("div", "okk-an", "an"));
      box.appendChild(el("div", "okk-adresse", vierer(k.adresse)));
      reihe(box, "Netz", s(k.netz, 40));
      reihe(box, "Notiz", s(k.notiz));
      if (ti) reihe(box, "Titel", ti);
    } else if (k.art === "diktat") {
      box.appendChild(el("div", "okk-titel", ti || "Aufnahme"));
      reihe(box, "Länge", laenge(k.dauer));
      const n = Math.max(1, Math.ceil((+k.dauer || 0) / 60000));
      reihe(box, "Geht raus als", n === 1 ? "1 Sprachnachricht" : n + " Sprachnachrichten nacheinander (je bis 60 s)");
    } else if (k.art === "dokument") {
      box.appendChild(el("div", "okk-titel", ti || "Ohne Namen"));
      reihe(box, "Art", s(k.kat, 60));
      if (k.seite) reihe(box, "Seite", (+k.seite || 1) + " von " + (+k.seiten || 1));
      reihe(box, "Gültig bis", k.ablauf ? datumLang(k.ablauf) : "");
      reihe(box, "Notiz", s(k.notiz));
    } else if (ti) box.appendChild(el("div", "okk-titel", ti));
    if (k.gekuerzt) box.appendChild(el("div", "okk-fuss", "gekürzt – war zu lang für die Codes"));
    return box;
  }
  const ZIEL = { termin: "Kalender", kontakt: "Adressen", notiz: "Notizen", foto: "Kamera", dokument: "Dokumente", rechnung: "Rechner", krypto: "Wallet" };
  function inhalt(text, bild, empfangen) {
    const e = element(text);
    const k = empfangen ? karteAus(text) : null;
    if (!k || !ZIEL[k.art] || e.nodeType !== 1 || !window.codecKarte || typeof window.codecKarte.uebernehmen !== "function") return e;
    const w = el("span", "okk-ueb", "In " + ZIEL[k.art] + " übernehmen");
    w.setAttribute("role", "button"); w.tabIndex = 0;
    w.addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); window.codecKarte.uebernehmen(k, bild || null); });
    e.appendChild(w);
    return e;
  }

  function passend(karte, maxBytes, bytes) {
    const k = JSON.parse(JSON.stringify(karte));
    const laenge = () => bytes(MARKE + JSON.stringify(k));
    for (let runde = 0; runde < 600 && laenge() > maxBytes; runde++) {
      let best = null;
      (function lauf(o) {
        for (const key of Object.keys(o)) {
          if (o === k && (key === "v" || key === "art" || key === "quelle")) continue;
          const w = o[key];
          if (typeof w === "string" && w.length > 1) { const g = bytes(w); if (!best || g > best.g) best = { o, key, g }; }
          else if (Array.isArray(w)) { const g = bytes(JSON.stringify(w)); if (w.length > 1 && (!best || g > best.g)) best = { arr: w, g }; lauf(w); }
          else if (w && typeof w === "object") lauf(w);
        }
      })(k);
      if (!best) break;
      k.gekuerzt = 1;
      const zuviel = laenge() - maxBytes;
      if (best.arr) best.arr.pop();
      else {
        const z = Array.from(best.o[best.key]), ziel = best.g - zuviel - 8;
        let n = 0, b = 0;
        while (n < z.length - 1 && b + bytes(z[n]) <= ziel) { b += bytes(z[n]); n++; }
        best.o[best.key] = z.slice(0, n).join("").replace(/\s+$/, "") + "…";
      }
    }
    if (laenge() > maxBytes) throw "Inhalt zu groß für einen Code.";
    return MARKE + JSON.stringify(k);
  }

  window.codecKarte = { MARKE, UEB_PRAEFIX, ist, kurz, lesbar, element, inhalt, zerlegen, entpacken, passend, karteAus };

  if (typeof mehrereSenden !== "function" || !document.getElementById("s-haupt")) return;
  const $ = (q) => document.querySelector(q);
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  let offen = null;
  let fest = null;
  let laeuft = false;
  let gewaehlt = [];
  let stufe = "m";
  const fehler = (t) => { try { if (window.fehlerZeigen) window.fehlerZeigen(t); } catch (x) {   } };
  const MAX_VIELE = () => (typeof VERTEILER_MAX === "number" ? VERTEILER_MAX : 100);
  const MAX_BILD = () => (typeof VERTEILER_SPRACHE_MAX === "number" ? VERTEILER_SPRACHE_MAX : 40);
  async function appsHolen() {
    if (typeof appsLesen !== "function") return null;
    let a = null;
    try { a = await appsLesen(); } catch (x) { a = null; }
    return a && a.v === 2 && a.a && typeof a.a === "object" ? a : { v: 2, a: {} };
  }
  function zwischenablageLeeren() {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(" ").catch(() => {}); return; } } catch (x) {   }
    try {
      const t = document.createElement("textarea"); t.value = " "; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, 1); document.execCommand("copy"); t.remove();
    } catch (x) {   }
  }
  async function verbindungMerken(z, k) {
    const a2 = await appsHolen();
    if (!a2) throw new Error("Gesperrt.");
    const weg = Object.keys(a2.a).filter((id) => id !== z.a && a2.a[id] && a2.a[id].n === z.n);
    for (const id of weg) delete a2.a[id];
    a2.a[z.a] = { k: b64(k), n: z.n, t: Date.now(), b: 1 };
    const ziel = a2.ziel && typeof a2.ziel === "object" && !Array.isArray(a2.ziel) ? a2.ziel : {};
    for (const n of Object.keys(ziel)) if (weg.indexOf(ziel[n]) >= 0) delete ziel[n];
    ziel[z.n] = z.a;
    a2.ziel = ziel;
    await appsSchreiben(a2);
  }

  document.addEventListener("paste", (e) => {
    let t = "";
    try { t = e.clipboardData ? e.clipboardData.getData("text/plain") || e.clipboardData.getData("text") : ""; } catch (x) { t = ""; }
    t = String(t || "").trim();
    if (t.indexOf(UEB_PRAEFIX) !== 0) return;
    e.preventDefault(); e.stopPropagation();
    zwischenablageLeeren();
    if (!kZugang) return;
    const ziel = e.target, imChat = !!(ziel && ziel.id === "chat-text");
    if (ziel && ziel.id === "oeffr-text" && window.codecFoto && window.codecFoto.beitragEinsetzen) {
      try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (x) {   }
      verarbeiten(t, null, { bild: (roh) => window.codecFoto.beitragEinsetzen(roh) });
      return;
    }
    let k = null;
    try { if (imChat && typeof verlaufKontakt === "string") k = kontakte.find((x) => x.enc === verlaufKontakt) || null; } catch (x) { k = null; }
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (x) {   }
    if (!imChat && window.chatBlatt) { try { window.chatBlatt.zu(); } catch (x) {   } }
    verarbeiten(t, k).then(() => { if (nachVerbinden) nachVerbinden(); });
  }, true);

  async function verarbeiten(text, k, abgabe) {
    if (!kZugang) return;
    let z;
    try { z = zerlegen(text); } catch (x) { fehler("Das lässt sich nicht einsetzen – in der App nochmal „Für OFFK3Y kopieren“ tippen."); return; }
    const apps = await appsHolen();
    if (!apps) { fehler("Gesperrt."); return; }
    const bekannt = apps.a[z.a] || null;
    let o = null;
    if (z.k) {
      try { o = await entpacken(z.k, z); } catch (x) { fehler("Das lässt sich nicht einsetzen – in der App nochmal „Für OFFK3Y kopieren“ tippen."); return; }
      let gemerkt = !!bekannt && bekannt.k === b64(z.k) && bekannt.b === 1;
      if (!gemerkt) {
        try { await verbindungMerken(z, z.k); gemerkt = true; } catch (x) {   }
      }
      if (o.art === "verbinden") {
        if (gemerkt && vFensterVerbunden(z.n)) return;
        if (gemerkt && window.erledigtZeigen) window.erledigtZeigen("„" + z.n + "“ ist mit OFFK3Y verbunden.");
        else fehler("Verbinden ging nicht – in „" + z.n + "“ nochmal „Mit OFFK3Y verbinden“ tippen.");
        return;
      }
    } else {
      if (!bekannt) { fehler("OFFK3Y kennt „" + z.n + "“ noch nicht. In „" + z.n + "“ den Namen oben gedrückt halten → „OFFK3Y-Verbindung“ → „Neu verbinden“, dann nochmal kopieren."); return; }
      try { o = await entpacken(unb64(bekannt.k), z); } catch (x) { fehler("Das lässt sich nicht einsetzen – in „" + bekannt.n + "“ nochmal „Für OFFK3Y kopieren“ tippen."); return; }
      if (bekannt.b !== 1) { try { await verbindungMerken(z, unb64(bekannt.k)); } catch (x) {   } }
      if (o.art === "verbinden") { if (!vFensterVerbunden(z.n) && window.erledigtZeigen) window.erledigtZeigen("„" + z.n + "“ ist mit OFFK3Y verbunden."); return; }
    }
    if (!ARTEN[o.art]) { fehler("Das lässt sich nicht einsetzen – in der App nochmal „Für OFFK3Y kopieren“ tippen."); return; }
    let bild = "";
    if (typeof o.bild === "string" && MIT_BILD[o.art]) {
      if (!/^image\/jpeg,[A-Za-z0-9+/]+={0,2}$/.test(o.bild)) { fehler("Das Bild ist beschädigt – in der App nochmal kopieren."); return; }
      bild = o.bild;
    }
    if (abgabe && bild) { abgabe.bild(bild); return; }
    if (abgabe && abgabe.nurBild) { fehler("In der Zwischenablage liegt kein Foto – in der Kamera „Für OFFK3Y kopieren“ tippen."); return; }
    let ton = "";
    if (typeof o.ton === "string" && MIT_TON[o.art]) {
      if (!/^audio\/[a-z0-9.+-]{2,30},[A-Za-z0-9+/]+={0,2}$/.test(o.ton)) { fehler("Die Aufnahme ist beschädigt – im Diktat nochmal kopieren."); return; }
      if (!window.sprache || !window.sprache.kodieren) { fehler("Sprachnachrichten gehen mit dieser Fassung nicht."); return; }
      ton = o.ton;
    }
    const karte = {};
    for (const key of Object.keys(o)) if (key !== "bild" && key !== "ton" && key !== "zeit") karte[key] = o[key];
    karte.quelle = s(karte.quelle, 40); karte.titel = s(karte.titel, 200);
    offen = { karte, bild, ton }; fest = k || null;
    blattAuf();
  }

  const blatt = el("div", "weg ok-blatt"); blatt.id = "ueb-blatt";
  blatt.setAttribute("role", "dialog"); blatt.setAttribute("aria-modal", "true"); blatt.setAttribute("aria-labelledby", "ueb-titel");
  blatt.innerHTML = '<div class="blatt-schleier" id="ueb-schleier"></div><div class="blatt"><div class="blatt-griff" aria-hidden="true"></div>' +
    '<div class="blatt-kopf"><h2 id="ueb-titel"></h2><button id="b-ueb-zu" class="blatt-zu" type="button" aria-label="Schließen">' + X + '</button></div>' +
    '<div id="ueb-vorschau" class="ueb-vorschau"></div>' +
    '<div id="ueb-quali" class="ueb-quali weg"><p class="ueb-q-titel">In welcher Qualität senden?</p><div id="ueb-q-reihe" class="ueb-q-reihe"></div><p id="ueb-q-hinweis" class="ueb-q-hinweis"></p></div>' +
    '<div id="ueb-wahl"><input id="ueb-suche" class="weg" type="search" placeholder="Kontakt suchen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<div id="ueb-liste" class="blatt-liste ueb-liste" role="listbox" aria-multiselectable="true" aria-label="Empfänger"></div></div><p class="fehler" id="f-ueb"></p>' +
    '<div class="blatt-fuss"><button id="b-ueb-senden" class="blatt-senden" type="button" disabled>Senden</button></div></div>';
  document.body.appendChild(blatt);
  const liste = $("#ueb-liste"), suche = $("#ueb-suche"), fUeb = $("#f-ueb"), bSenden = $("#b-ueb-senden");
  function vorschauBauen() {
    const v = $("#ueb-vorschau"); v.textContent = "";
    if (!offen) return;
    const nurFoto = !!(offen.bild && offen.karte && offen.karte.art === "foto");
    v.classList.toggle("nur-foto", nurFoto); v.classList.toggle("mit-wahl", nurFoto && !fest);
    if (offen.bild) {
      const i = document.createElement("img"); i.className = "oeffr-foto ueb-foto"; i.alt = artName(offen.karte);
      const k = offen.bild.indexOf(","); i.src = "data:" + offen.bild.slice(0, k) + ";base64," + offen.bild.slice(k + 1);
      v.appendChild(i);
    }
    if (!nurFoto) v.appendChild(element(MARKE + JSON.stringify(offen.karte)));
  }
  function qualiBauen() {
    const q = $("#ueb-quali"), r = $("#ueb-q-reihe"); r.textContent = "";
    const mitBild = !!(offen && offen.bild && !offen.ton && window.codecFoto && window.codecFoto.umpacken);
    q.classList.toggle("weg", !mitBild);
    if (!mitBild) return;
    for (const w of window.codecFoto.Q_WAHL) {
      const b = el("button", "ueb-q" + (w[0] === stufe ? " an" : "")); b.type = "button"; b.dataset.q = w[0];
      b.setAttribute("aria-pressed", w[0] === stufe ? "true" : "false");
      b.appendChild(el("b", null, w[1])); b.appendChild(el("span", null, w[2]));
      b.onclick = () => { stufe = w[0]; qualiBauen(); };
      r.appendChild(b);
    }
    $("#ueb-q-hinweis").textContent = offen.karte.art === "dokument" ? (stufe === "x" ? "Für Verträge empfohlen – die Schrift bleibt lesbar." : "Bei Verträgen „Sehr scharf“ wählen – sonst ist die Schrift oft nicht lesbar.") : "";
  }
  function knopfText() {
    const n = gewaehlt.length;
    bSenden.disabled = !n || laeuft;
    bSenden.textContent = !n ? "Senden" : n === 1 ? "Senden an " + ((kontakte.find((k) => k.enc === gewaehlt[0]) || {}).name || "1 Kontakt") : "Senden an " + n + " Kontakte";
  }
  function listeBauen() {
    liste.textContent = "";
    if (fest) { knopfText(); return; }
    let ks = [];
    try { ks = kontakte.slice().sort((a, b) => a.name.localeCompare(b.name, "de")); } catch (x) { ks = []; }
    suche.classList.toggle("weg", ks.length < 8);
    const q = suche.value.trim().toLowerCase();
    const zeigen = ks.filter((k) => !q || k.name.toLowerCase().indexOf(q) >= 0);
    if (!zeigen.length) {
      liste.appendChild(el("p", "blatt-leer", q ? "Kein Kontakt mit „" + suche.value.trim() + "“" : "Noch keine Kontakte – erst unter Kontakte mit dem Plus unten rechts einen Kontakt-Code scannen."));
      knopfText(); return;
    }
    const frei = zeigen.filter((k) => !(typeof sperrGrund === "function" && sperrGrund(k))).map((k) => k.enc).slice(0, MAX_VIELE());
    if (frei.length >= 2) {
      const zahl = frei.filter((e) => gewaehlt.indexOf(e) >= 0).length, voll = zahl === frei.length;
      const r = el("div", "blatt-alle"); r.appendChild(el("span", null, zahl + " von " + frei.length));
      const b = el("button", null, voll ? "Alle abwählen" : "Alle auswählen"); b.type = "button";
      b.onclick = () => { gewaehlt = voll ? gewaehlt.filter((e) => frei.indexOf(e) < 0) : gewaehlt.concat(frei.filter((e) => gewaehlt.indexOf(e) < 0)).slice(0, MAX_VIELE()); fUeb.textContent = ""; listeBauen(); };
      r.appendChild(b); liste.appendChild(r);
    }
    for (const k of zeigen) {
      const grund = typeof sperrGrund === "function" ? sperrGrund(k) : "";
      const an = gewaehlt.indexOf(k.enc) >= 0;
      const z = el("button", "blatt-zeile" + (grund ? " zu" : "") + (an ? " gewaehlt" : "")); z.type = "button"; z.setAttribute("role", "option");
      z.setAttribute("aria-selected", an ? "true" : "false");
      z.appendChild(el("span", "blatt-name", k.name));
      if (grund) z.appendChild(el("small", null, grund));
      z.onclick = () => {
        if (grund) { fUeb.textContent = "„" + k.name + "“: " + grund + " – keine Nachricht möglich."; return; }
        const i = gewaehlt.indexOf(k.enc);
        if (i >= 0) gewaehlt.splice(i, 1); else if (gewaehlt.length < MAX_VIELE()) gewaehlt.push(k.enc);
        fUeb.textContent = ""; listeBauen();
      };
      liste.appendChild(z);
    }
    knopfText();
  }
  function blattAuf() {
    if (!offen) return;
    const art = artName(offen.karte);
    $("#ueb-titel").textContent = fest ? art + " an " + fest.name + " senden" : art + " senden – an wen?";
    $("#ueb-wahl").classList.toggle("weg", !!fest);
    suche.value = ""; fUeb.textContent = ""; gewaehlt = fest ? [fest.enc] : [];
    stufe = offen.karte.art === "dokument" ? "x" : (window.codecFoto && window.codecFoto.qualitaet ? window.codecFoto.qualitaet() : "m");
    if (fest && typeof sperrGrund === "function" && sperrGrund(fest)) fUeb.textContent = "„" + fest.name + "“: " + sperrGrund(fest) + " – keine Nachricht möglich.";
    vorschauBauen(); qualiBauen(); listeBauen();
    blatt.classList.remove("weg"); document.body.classList.add("blatt-offen");
    setTimeout(() => blatt.classList.add("an"), 20);
  }
  function blattZu() {
    if (blatt.classList.contains("weg")) return;
    offen = null; fest = null; gewaehlt = []; suche.blur();
    blatt.classList.remove("an"); document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!offen) { blatt.classList.add("weg"); $("#ueb-vorschau").textContent = ""; liste.textContent = ""; } }, 300);
  }
  $("#b-ueb-zu").onclick = blattZu;
  $("#ueb-schleier").onclick = blattZu;
  suche.addEventListener("input", listeBauen);
  async function nachricht(ks) {
    const karte = offen.karte;
    if (offen.bild && karte.art === "foto") return window.codecFoto.MARKE + await window.codecFoto.umpacken(offen.bild, stufe);
    if (offen.bild) return MARKE + JSON.stringify(karte) + window.codecFoto.MARKE + await window.codecFoto.umpacken(offen.bild, stufe);
    const max = ks.length >= 2 ? VERTEILER_TEXT_MAX : maxTextBytes(2, typeof TEXT_ROH === "number" ? TEXT_ROH : MAX_ROH, ks);
    return passend(karte, max, (t) => text2b(t).length);
  }
  let tonLauf = null;
  async function tonTeile(roh) {
    const k = roh.indexOf(","), bytes = unb64(roh.slice(k + 1));
    const C = window.AudioContext || window.webkitAudioContext;
    const c = new C();
    let buf;
    try { buf = await new Promise((ok, f) => { const p = c.decodeAudioData(bytes.buffer.slice(0), ok, f); if (p && p.then) p.then(ok, f); }); }
    finally { try { c.close(); } catch (x) {   } }
    const rate = buf.sampleRate, n = buf.length, kanaele = buf.numberOfChannels || 1;
    const x = new Float32Array(n);
    for (let j = 0; j < kanaele; j++) { const d = buf.getChannelData(j); for (let i = 0; i < n; i++) x[i] += d[i] / kanaele; }
    const L = window.sprache.MAX_S * rate, teile = [];
    for (let a = 0; a < n; a += L) {
      const tl = x.slice(a, Math.min(n, a + L));
      if (tl.length < rate * 0.5) continue;
      let spitze = 1e-6; for (let i = 0; i < tl.length; i++) spitze = Math.max(spitze, Math.abs(tl[i]));
      if (spitze < 0.5) { const g = Math.min(8, 0.5 / spitze); for (let i = 0; i < tl.length; i++) tl[i] *= g; }
      teile.push(window.sprache.alsText(await window.sprache.kodieren(tl, rate)));
    }
    if (!teile.length) throw "Die Aufnahme ist leer.";
    return teile;
  }
  async function tonTeilSenden() {
    const l = tonLauf; if (!l || !kZugang) return;
    await mehrereSenden(l.teile[l.nr], l.ks, () => {
      blattZu();
      try { zeige("#s-haupt"); reiterNur("verl"); if (l.ks.length === 1) verlaufKontaktZeigen(l.ks[0].enc, false); } catch (x) {   }
    });
    if (l.teile.length > 1) { const a = document.getElementById("qr-voll-an"); if (a) a.textContent += " · Teil " + (l.nr + 1) + " von " + l.teile.length; }
    if (l.ks.length === 1) plusSchreiben = { enc: l.ks[0].enc };
  }
  if (typeof qrVollZu === "function") {
    qrVollZu = ((alt) => function () {
      const r = alt.apply(this, arguments);
      const l = tonLauf;
      if (l && kZugang && l.nr < l.teile.length - 1) {
        setTimeout(async () => {
          if (tonLauf !== l || !kZugang) return;
          const ja = typeof bestaetigen === "function" ? await bestaetigen("Teil " + (l.nr + 2) + " von " + l.teile.length + " senden?",
            "Erst wenn dein OFFK3Y-Kurier den letzten Code gelesen hat.", "Weiter", null, "ok") : true;
          if (!ja || tonLauf !== l) { tonLauf = null; return; }
          l.nr++;
          try { await tonTeilSenden(); } catch (x) { tonLauf = null; fehler(typeof fehlerText === "function" ? fehlerText(x) : String(x)); }
        }, 350);
      } else if (l && l.nr >= l.teile.length - 1) tonLauf = null;
      return r;
    })(qrVollZu);
  }
  bSenden.onclick = async () => {
    if (laeuft || !offen || !gewaehlt.length) return;
    const ks = gewaehlt.map((e) => kontakte.find((k) => k.enc === e)).filter(Boolean);
    if (!ks.length) return;
    if (offen.ton) {
      if (typeof VERTEILER_SPRACHE_MAX === "number" && ks.length > VERTEILER_SPRACHE_MAX) { fUeb.textContent = "Sprachnachrichten gehen an höchstens " + VERTEILER_SPRACHE_MAX + " Kontakte."; return; }
      laeuft = true; fUeb.textContent = ""; knopfText(); bSenden.textContent = "Aufnahme wird umgewandelt …";
      zwischenablageLeeren();
      try {
        const teile = await tonTeile(offen.ton);
        tonLauf = { teile, nr: 0, ks };
        await tonTeilSenden();
      } catch (x) {
        tonLauf = null;
        fUeb.textContent = typeof x === "string" ? x : "Die Aufnahme ließ sich nicht umwandeln.";
      } finally { laeuft = false; if (offen) knopfText(); }
      return;
    }
    if (offen.bild && !window.codecFoto) { fUeb.textContent = "Fotos gehen mit dieser Fassung nicht."; return; }
    if (offen.bild && ks.length > MAX_BILD()) { fUeb.textContent = "Fotos gehen an höchstens " + MAX_BILD() + " Kontakte."; return; }
    laeuft = true; fUeb.textContent = ""; knopfText();
    zwischenablageLeeren();
    if (offen.bild) bSenden.textContent = "Foto wird vorbereitet …";
    try {
      const text = await nachricht(ks);
      await mehrereSenden(text, ks, () => {
        blattZu();
        try { zeige("#s-haupt"); reiterNur("verl"); if (ks.length === 1) verlaufKontaktZeigen(ks[0].enc, false); } catch (x) {   }
      });
      if (ks.length === 1) plusSchreiben = { enc: ks[0].enc };
    } catch (x) {
      fUeb.textContent = typeof fehlerText === "function" ? fehlerText(x) : String(x);
    } finally { laeuft = false; if (offen) knopfText(); }
  };

  const aBlatt = el("div", "weg ok-blatt"); aBlatt.id = "apps-blatt";
  aBlatt.setAttribute("role", "dialog"); aBlatt.setAttribute("aria-modal", "true"); aBlatt.setAttribute("aria-labelledby", "apps-titel");
  aBlatt.innerHTML = '<div class="blatt-schleier" id="apps-schleier"></div><div class="blatt"><div class="blatt-griff" aria-hidden="true"></div>' +
    '<div class="blatt-kopf"><h2 id="apps-titel">Verbundene Apps</h2><button id="b-apps-zu" class="blatt-zu" type="button" aria-label="Schließen">' + X + '</button></div>' +
    '<p class="apps-text">In einer App „Für OFFK3Y kopieren“ tippen, dann hier im Chat ins Textfeld „Einsetzen“. Jede App verbindet sich dabei von selbst; was in der Zwischenablage liegt, kann nur OFFK3Y lesen.</p>' +
    '<div id="apps-liste" class="blatt-liste"></div><p class="fehler" id="f-apps"></p></div>';
  document.body.appendChild(aBlatt);
  let aOffen = false, nachVerbinden = null;
  const vTeil = el("div", "weg apps-verbinden");
  vTeil.innerHTML = '<ol class="apps-schritte"><li>In der App den Namen oben gedrückt halten → „OFFK3Y-Verbindung“ → „Mit OFFK3Y verbinden“.</li>' +
    "<li>Hier „Aus Zwischenablage einfügen“ tippen.</li></ol>" +
    '<button type="button" class="apps-einfuegen" id="b-apps-einfuegen">Aus Zwischenablage einfügen</button>' +
    '<textarea class="apps-feld" id="apps-feld" rows="1" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="oder hier lange drücken → Einsetzen"></textarea>';
  aBlatt.querySelector(".blatt").insertBefore(vTeil, $("#apps-liste"));
  function ansicht(verbinden) {
    $("#apps-titel").textContent = verbinden ? "App verbinden" : "Verbundene Apps";
    aBlatt.querySelector(".apps-text").classList.toggle("weg", verbinden);
    vTeil.classList.toggle("weg", !verbinden);
    $("#apps-liste").classList.toggle("weg", verbinden);
    nachVerbinden = verbinden ? () => { nachVerbinden = null; $("#apps-feld").value = ""; ansicht(false); appsListe(); } : null;
  }
  $("#b-apps-einfuegen").onclick = () => {
    $("#f-apps").textContent = "";
    const lesen = navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject(new Error("kein Lesen"));
    lesen.then((t) => {
      t = String(t || "").trim();
      if (t.indexOf(UEB_PRAEFIX) !== 0) { $("#f-apps").textContent = "In der Zwischenablage liegt keine App-Verbindung – erst in der App „Mit OFFK3Y verbinden“ tippen."; return; }
      zwischenablageLeeren();
      verarbeiten(t, null).then(() => { if (nachVerbinden) nachVerbinden(); });
    }, () => { $("#f-apps").textContent = "Einfügen ging nicht – unten ins Feld lange drücken → „Einsetzen“."; });
  };
  async function appsListe() {
    const l = $("#apps-liste"); l.textContent = "";
    const a = await appsHolen();
    const ids = a ? Object.keys(a.a).sort((x, y) => String(a.a[x].n).localeCompare(String(a.a[y].n), "de")) : [];
    if (!ids.length) { l.appendChild(el("p", "blatt-leer", "Noch keine App verbunden.")); return; }
    for (const id of ids) {
      const z = el("div", "blatt-zeile apps-zeile");
      z.appendChild(el("span", "blatt-name", s(a.a[id].n, 40)));
      const b = el("button", "apps-trennen", "Trennen"); b.type = "button";
      b.onclick = async () => {
        const ja = typeof warnen === "function" ? await warnen("„" + s(a.a[id].n, 40) + "“ trennen?", "Danach lässt sich aus dieser App erst wieder etwas einsetzen, wenn sie sich neu verbindet.", "Trennen") : true;
        if (!ja || !kZugang) return;
        try {
          const a2 = await appsHolen(); delete a2.a[id];
          if (a2.ziel && typeof a2.ziel === "object") for (const n of Object.keys(a2.ziel)) if (a2.ziel[n] === id) delete a2.ziel[n];
          await appsSchreiben(a2);
        } catch (x) { $("#f-apps").textContent = typeof fehlerText === "function" ? fehlerText(x) : String(x); }
        appsListe();
      };
      z.appendChild(b); l.appendChild(z);
    }
  }
  async function appsAuf(verbinden) {
    if (!kZugang) return;
    $("#f-apps").textContent = "";
    ansicht(verbinden === true);
    if (verbinden !== true) await appsListe();
    aOffen = true; aBlatt.classList.remove("weg"); document.body.classList.add("blatt-offen");
    setTimeout(() => aBlatt.classList.add("an"), 20);
  }
  function appsZu() {
    if (!aOffen) return;
    aOffen = false; nachVerbinden = null; aBlatt.classList.remove("an"); document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!aOffen) { aBlatt.classList.add("weg"); $("#apps-liste").textContent = ""; } }, 300);
  }
  $("#b-apps-zu").onclick = appsZu;
  $("#apps-schleier").onclick = appsZu;
  { const m = document.getElementById("m-apps"); if (m) m.onclick = () => appsAuf(false); }
  { const m = document.getElementById("m-app-verbinden"); if (m) m.onclick = () => appsAuf(true); }

  if (typeof einenSchrittZurueck === "function") {
    einenSchrittZurueck = ((alt) => function () {
      if (vFenster) { vFensterZu(); return true; }
      if (aOffen) { appsZu(); return true; }
      if (!blatt.classList.contains("weg") && offen) { blattZu(); return true; }
      return alt.apply(this, arguments);
    })(einenSchrittZurueck);
  }
  const IMP_PRAEFIX = "OFFK3Y-IMPORT1:", IMP_AAD = "OFFK3Y-IMPORT1|";
  const JPEG_SEITE_MAX = 2048;
  function alsJpeg(dataUrl) {
    return new Promise((ok, schief) => {
      const i = new Image();
      i.onload = () => {
        const w0 = i.naturalWidth || i.width, h0 = i.naturalHeight || i.height;
        if (!w0 || !h0) { schief(new Error("Bild ließ sich nicht lesen")); return; }
        const f = Math.min(1, JPEG_SEITE_MAX / Math.max(w0, h0)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w0 * f)); c.height = Math.max(1, Math.round(h0 * f));
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
        try {
          c.toBlob((b) => {
            c.width = 0; c.height = 0;
            if (!b || b.type !== "image/jpeg") { schief(new Error("Bild ließ sich nicht umwandeln")); return; }
            b.arrayBuffer().then((ab) => ok("image/jpeg," + b64(new Uint8Array(ab))), schief);
          }, "image/jpeg", 0.92);
        } catch (x) { schief(x); }
      };
      i.onerror = () => schief(new Error("Bild ließ sich nicht lesen"));
      i.src = dataUrl;
    });
  }
  async function importText(k, bild) {
    const ziel = ZIEL[k.art];
    const apps = await appsHolen();
    if (!apps) throw new Error("Gesperrt.");
    let id = null;
    const zk = apps.ziel && typeof apps.ziel === "object" ? apps.ziel[ziel] : null;
    if (typeof zk === "string" && /^[0-9a-f]{16}$/.test(zk)) {
      const x = apps.a[zk];
      if (x && x.b === 1 && x.n === ziel && typeof x.k === "string") id = zk;
    }
    if (!id) { const f = new Error("nicht verbunden"); f.nichtVerbunden = true; throw f; }
    const inh = {};
    for (const key of Object.keys(k)) if (key !== "bild" && key !== "ton") inh[key] = k[key];
    inh.v = 1; inh.zeit = Date.now();
    if (bild && MIT_BILD[k.art]) {
      const m = /^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(bild));
      if (m && m[1] === "image/jpeg") inh.bild = m[1] + "," + m[2];
      else if (m) inh.bild = await alsJpeg(String(bild));
    }
    const key = await crypto.subtle.importKey("raw", unb64(apps.a[id].k), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(IMP_AAD + id) }, key, enc.encode(JSON.stringify(inh))));
    const alles = new Uint8Array(12 + ct.length); alles.set(iv); alles.set(ct, 12);
    return IMP_PRAEFIX + id + "." + b64(alles);
  }
  function inZwischenablage(textP) {
    const einfach = (t) => (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(() => true, () => false) : Promise.resolve(false));
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      let item = null;
      try { item = new window.ClipboardItem({ "text/plain": textP.then((t) => new Blob([t], { type: "text/plain" })) }); } catch (x) { item = null; }
      if (item) return navigator.clipboard.write([item]).then(() => true, () => textP.then(einfach));
    }
    return textP.then(einfach);
  }
  let vFenster = null;
  function vFensterZu() { if (vFenster) { vFenster.el.remove(); vFenster = null; } }
  function verbindenFenster(ziel, k, bild) {
    vFensterZu();
    const f = el("div", null); f.id = "app-verbinden";
    const kopf = el("div", "av-kopf"); kopf.appendChild(el("b", null, ziel + " verbinden"));
    const zu = el("button", "av-zu", "×"); zu.type = "button"; zu.setAttribute("aria-label", "Schließen"); zu.onclick = vFensterZu; kopf.appendChild(zu);
    const inh = el("div", "av-inhalt");
    inh.appendChild(el("p", "av-text", "Einmalig: Damit „" + ziel + "“ Einträge aus OFFK3Y übernehmen kann, braucht OFFK3Y den Schlüssel dieser App."));
    const ol = el("ol", "av-schritte");
    ol.appendChild(el("li", null, "In „" + ziel + "“: Schriftzug oben gedrückt halten → „OFFK3Y-Verbindung“ → „Mit OFFK3Y verbinden“."));
    ol.appendChild(el("li", null, "Zurück zu OFFK3Y: unten in die Eingabeleiste lange drücken → „Einsetzen“."));
    inh.appendChild(ol);
    const meld = el("p", "av-meldung"); inh.appendChild(meld);
    const weiter = el("button", "av-knopf weg", "In " + ziel + " übernehmen"); weiter.type = "button"; inh.appendChild(weiter);
    weiter.onclick = () => { const v = vFenster; vFensterZu(); if (v) window.codecKarte.uebernehmen(v.k, v.bild); };
    const leiste = el("div", "av-leiste");
    const feld = document.createElement("textarea"); feld.rows = 1; feld.spellcheck = false;
    feld.setAttribute("autocapitalize", "off"); feld.setAttribute("autocorrect", "off"); feld.placeholder = "Hier lange drücken → Einsetzen";
    leiste.appendChild(feld);
    f.appendChild(kopf); f.appendChild(inh); f.appendChild(leiste);
    document.body.appendChild(f);
    vFenster = { el: f, ziel, k, bild, ol, meld, weiter, feld };
  }
  function vFensterVerbunden(name) {
    if (!vFenster) return false;
    const v = vFenster;
    if (name !== v.ziel) { v.meld.textContent = "Das war „" + name + "“ – die ist jetzt verbunden. Für „" + v.ziel + "“ bitte dort „Mit OFFK3Y verbinden“ tippen."; return true; }
    v.ol.classList.add("weg"); v.feld.parentNode.classList.add("weg");
    v.meld.className = "av-meldung av-ok"; v.meld.textContent = "„" + name + "“ ist verbunden ✓";
    v.weiter.classList.remove("weg");
    return true;
  }
  window.codecKarte.uebernehmen = (k, bild) => {
    if (!kZugang || !k || !ZIEL[k.art]) return;
    const ziel = ZIEL[k.art];
    const textP = importText(k, bild);
    textP.catch((x) => {
      if (x && x.nichtVerbunden) verbindenFenster(ziel, k, bild);
      else fehler("Übernehmen ging nicht: " + (x && x.message || x));
    });
    inZwischenablage(textP).then((ok) => {
      if (ok && window.erledigtZeigen) window.erledigtZeigen("Kopiert – jetzt in „" + ziel + "“ auf „Aus OFFK3Y einsetzen“ tippen.");
      else if (!ok) fehler("Kopieren ging nicht – bitte nochmal tippen.");
    }, () => {   });
  };

  function allesZu() { laeuft = false; appsZu(); blattZu(); vFensterZu(); offen = null; fest = null; tonLauf = null; }
  function bildHolen(text, abgabe) {
    text = String(text || "").trim();
    if (text.indexOf(UEB_PRAEFIX) !== 0) { fehler("In der Zwischenablage liegt kein Foto – in der Kamera „Für OFFK3Y kopieren“ tippen."); return; }
    zwischenablageLeeren();
    return verarbeiten(text, null, { bild: abgabe, nurBild: true });
  }
  window.uebergabe = { zu: allesZu, verarbeiten, bildHolen };
})();
