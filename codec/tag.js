"use strict";
(function () {
  const TAG_MS = 86400000;
  const TESTMODUS_TAG = document.body.classList.contains("testmodus");
  const tagVerbunden = () => { const kt = tagK(); return !!(kt && kt.verbunden); };
  let tagSchritt = 1;
  const tagStartSchritt = () => (!tagVerbunden() ? (tagK() && tagK().schritt2 ? 3 : 1) : 3);
  function tagMerkerWeg() { const kt = tagK(); if (kt && kt.schritt2) { delete kt.schritt2; tresorSchreiben(tresor).catch(() => {   }); } }
  let tagNeuVerbinden = false;
  const tagAlltag = () => tagVerbunden() && !tagNeuVerbinden;
  const tagNeuVerbindenWeg = () => tagAlltag() ? "Tippe auf „Schließen“ und dann auf „OFFK3Y“ → „OFFK3Y-Kurier neu verbinden“"
    : "Tippe auf „" + (tagVerbunden() || !bindText ? "OFFK3Y-Kurier neu verbinden" : "‹ Schritt zurück") + "“";
  let tagAltAdr = null;
  let VERSATZ_SETUP = 0;

  const lies = (k, v) => { try { const x = localStorage.getItem(k); return x === null ? v : x; } catch (x) { return v; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (x) {   } };
  const versatzTage = () => (TESTMODUS_TAG ? parseInt(lies("tag_testtage", "0"), 10) || 0 : 0);
  if (TESTMODUS_TAG) { const echtJetzt = Date.now.bind(Date); Date.now = () => echtJetzt() + versatzTage() * TAG_MS; }

  const tagK = () => (tresor && tresor.kette && tresor.kette.tag ? tresor.kette : null);
  window.tagLaufzeit = () => {
    const kt = tagK(); if (!kt || !kt.bis) return null;
    return { bis: new Date(kt.bis * TAG_MS).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }),
             rest: kt.bis - tagHeute() };
  };
  const versatz = () => (tagK() ? tagK().versatz || 0 : VERSATZ_SETUP);
  const tagHeute = () => Math.floor((Date.now() - versatz()) / TAG_MS);
  const tagVonStunde = (h) => Math.floor(((tresor.startStunde + h) * 3600000 - versatz()) / TAG_MS);
  const tagDatum = (t) => new Date(t * TAG_MS + versatz()).toISOString().slice(0, 10);
  const tagDatumDE = (t) => tagDatum(t).split("-").reverse().join(".");
  const tag4 = (t) => new Uint8Array([(t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255, t & 255]);
  const hexBytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
  let letzteKette = null;

  const alt = { aufraeumen, istAbgelaufen, stundenGeheimnis, ketteEinpacken, vorratSchreiben };

  ketteEinpacken = async function (k, paket) {
    if (!paket.tagmodus) return alt.ketteEinpacken(k, paket);
    VERSATZ_SETUP = paket.tag_versatz_ms || 0;
    letzteKette = { tag: 1, werk: paket.werkstatt, versatz: VERSATZ_SETUP, gid: null, slots: {} };
    return letzteKette;
  };
  vorratSchreiben = async function (paket) {
    if (!paket.tagmodus) return alt.vorratSchreiben(paket);
    await alt.vorratSchreiben(paket);
    const roh = await lesen("vorrat");
    const extra = { tagmodus: true, werkstatt: paket.werkstatt, tag_versatz_ms: paket.tag_versatz_ms || 0 };
    if (roh && roh.geraet) {
      const k = await vorhandenerGeraetSchluessel();
      if (k) { const inhalt = await auspackenJson(k, roh.geraet); await schreiben("vorrat", { geraet: await einpackenJson(k, { ...inhalt, ...extra }) }); return; }
    }
    await schreiben("vorrat", { ...(roh || {}), ...extra });
  };
  aufraeumen = async function () {
    const kt = tagK();
    if (!kt) return alt.aufraeumen();
    if (!tresor) return;
    let geaendert = false;
    const h = hoechsteStunde();
    if (h > (tresor.gesehenBis || 0)) { tresor.gesehenBis = h; geaendert = true; }
    const heute = tagHeute();
    for (const d of Object.keys(kt.slots)) if (+d < heute - 2) { delete kt.slots[d]; geaendert = true; }
    if (geaendert) await tresorSchreiben(tresor);
  };
  istAbgelaufen = function (h) {
    if (!tagK()) return alt.istAbgelaufen(h);
    return h < hoechsteStunde() - LEBEN_STUNDEN;
  };
  stundenGeheimnis = async function (h) {
    const kt = tagK();
    if (!kt) return alt.stundenGeheimnis(h);
    if (istAbgelaufen(h) || ausDerZukunft(h) || h > tresor.ende) return null;
    const slot = kt.slots[tagVonStunde(h)];
    if (!slot) { if (kZugang && tagGesperrt()) setTimeout(tagKarteAnfordern, 0); return null; }
    const T = vonB64u((await auspackenJson(kZugang, slot)).k);
    const s = await hmac(T, text2b("TD1 s"));
    T.fill(0);
    return s;
  };


  function tagMeldung(t, fehler) {
    if (scanAktiv && fehler) kameraWarnung(t);
    else if (scanAktiv) { const z = $("#kamera-zweck"); clearTimeout(kameraWarnZeit); z.classList.remove("warnung"); const n = t || scanHinweis(scanZweck); if (z.textContent !== n) z.textContent = n; }
    const s = $("#tag-stand"); if (s) { s.textContent = t; s.className = fehler ? "fehler" : "ok"; }
  }
  async function umschlagOeffnen(kt, tag, u) {
    const gid = u.subarray(0, 8), ct = u.subarray(8, 72), mac = u.subarray(72, 88);
    const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.encPriv));
    const privat = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.enc)), d }, ECDH, false, ["deriveBits"]);
    const wk = await crypto.subtle.importKey("raw", vonB64u(kt.werk), ECDH, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: wk }, privat, 256));
    const eintraege = await quantenEintraege(kt);
    const versuche = eintraege.map((e) => ({ ikm: verbinden(z, e.w), v: "TD3", e }));
    versuche.push({ ikm: z, v: "TD2" });
    try {
      for (const t of versuche) {
        const hk = await crypto.subtle.importKey("raw", t.ikm, "HKDF", false, ["deriveBits"]);
        const K = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: verbinden(text2b(t.v), tag4(tag)), info: verbinden(text2b(t.v + " key"), gid) }, hk, 256));
        if (t.ikm !== z) t.ikm.fill(0);
        const ks = verbinden(await hmac(K, verbinden(text2b("TD2 ks"), mac, new Uint8Array([1]))), await hmac(K, verbinden(text2b("TD2 ks"), mac, new Uint8Array([2]))));
        const klar = ct.map((b, i) => b ^ ks[i]);
        const soll = (await hmac(K, verbinden(text2b("TD2 mac"), tag4(tag), gid, klar))).subarray(0, 16);
        K.fill(0);
        if (gleich(soll, mac)) {
          kt.tagQ = t.v === "TD3";
          if (t.e && t.e.u) { try { await quantenBestaetigen(kt, eintraege, t.e); } catch (x) {   } }
          return klar;
        }
        klar.fill(0);
      }
      return null;
    } finally { z.fill(0); }
  }
  async function quantenEintraege(kt) {
    const aus = [];
    for (const e of (kt && Array.isArray(kt.qw) ? kt.qw : [])) {
      try { const j = await auspackenJson(kZugang, e), w = vonB64u(j.w); if (w.length === 32) aus.push({ w, u: j.u === 1 ? 1 : 0, roh: e }); } catch (x) {   }
    }
    return aus;
  }
  async function quantenBestaetigen(kt, eintraege, e) {
    const andere = eintraege.filter((x) => x !== e && !x.u).slice(0, 1).map((x) => x.roh);
    kt.qw = [await einpackenJson(kZugang, { w: b64u(e.w) })].concat(andere);
  }
  async function quantenPruefzahl(w) {
    const h = await hmac(w, text2b("TQ1 pruef"));
    return String((((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0) % 1000000).padStart(6, "0");
  }
  async function quantenEinrichten(text) {
    const kt = tagK();
    let b = null;
    try { b = vonB64u(text.slice(5)); } catch (x) { b = null; }
    if (!b || b.length !== 40) { await tagFehlerFenster("Quanten-Code beschädigt", "Bitte den Code in der Werkstatt nochmal scannen."); return; }
    if (!kt || !kt.gid || !gleich(b.subarray(0, 8), hexBytes(kt.gid))) {
      await tagFehlerFenster("Falsches Gerät", "Dieser Quanten-Code gehört zu einem anderen OFFK3Y-Gerät. In der Werkstatt beim richtigen Gerät „Quanten-QR zeigen“ antippen.");
      return;
    }
    const w = b.slice(8);
    const eintraege = await quantenEintraege(kt);
    if (!eintraege.some((x) => gleich(x.w, w))) {
      const bestaetigt = eintraege.filter((x) => !x.u).slice(0, 2).map((x) => x.roh);
      kt.qw = [await einpackenJson(kZugang, { w: b64u(w), u: 1 })].concat(bestaetigt);
      await tresorSchreiben(tresor);
    }
    const z = await quantenPruefzahl(w);
    w.fill(0);
    await hinweisFenster("Quanten-Schutz eingerichtet", "Prüfzahl: " + z.slice(0, 3) + " " + z.slice(3) + " – in der Werkstatt beim Gerät eingeben und „Bestätigen“ antippen.", "ok");
  }
  async function tagFehlerFenster(titel, text) {
    tagMeldung(text, true);
    if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
    await hinweisFenster(titel, text);
  }
  async function tagCode(text) {
    const kt = tagK();
    let b;
    try { b = vonB64u(text.slice(5)); } catch (x) { tagMeldung("Der Tagescode ist beschädigt.", true); return false; }
    if (b.length !== 92) { tagMeldung("Der Tagescode ist beschädigt.", true); return false; }
    const tag = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0, u = b.subarray(4);
    if (!gleich(u.subarray(0, 8), hexBytes(kt.gid))) {
      tagFehlerFenster("Falscher Tagescode", "Dieser Tagescode gehört zu einem anderen OFFK3Y-Gerät – dein OFFK3Y-Kurier ist noch mit einem anderen Gerät verbunden. " +
        tagNeuVerbindenWeg() + " und verbinde neu. Neues Gerät? Dann muss es erst bei uns freigeschaltet werden – schreib uns im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → Info → „Problem melden“.");
      return false;
    }
    if (tag !== tagHeute()) { tagFehlerFenster("Tagescode vom " + tagDatumDE(tag), "Dieser Tagescode gilt für den " + tagDatumDE(tag) + ", heute ist der " + tagDatumDE(tagHeute()) + ". Im OFFK3Y-Kurier auf „OFFK3Y“ tippen → „Tagescode zeigen“ öffnen – der Code von heute erscheint – und ihn hier nochmal scannen. Stimmt das Datum dann immer noch nicht: die Uhrzeit dieses Handys prüfen."); return false; }
    let klar;
    try { klar = await umschlagOeffnen(kt, tag, u); } catch (x) { tagMeldung("Der Tagescode lässt sich nicht öffnen.", true); return false; }
    if (!klar) { tagFehlerFenster("Tagescode ungültig", "Dieser Tagescode ist nicht von uns und wurde nicht benutzt. Bitte nur den Code aus deinem eigenen OFFK3Y-Kurier scannen: dort auf „OFFK3Y“ tippen → „Tagescode zeigen“."); return false; }
    const gestern = klar.subarray(32).some((x) => x !== 0);
    kt.slots = kt.slots || {};
    for (const d of Object.keys(kt.slots)) if (+d < tag - 2) delete kt.slots[d];
    if (kt._bisNeu) { kt.bis = kt._bisNeu; delete kt._bisNeu; }
    if (kt._verlorenNeu) { kt.verloren = kt._verlorenNeu; delete kt._verlorenNeu; }
    if (kt._abgelaufenNeu) { kt.abgelaufen = kt._abgelaufenNeu; delete kt._abgelaufenNeu; }
    kt.slots[tag] = await einpackenJson(kZugang, { k: b64u(klar.subarray(0, 32)) });
    kt.verbunden = true;
    delete kt.schritt2;
    if (gestern) kt.slots[tag - 1] = await einpackenJson(kZugang, { k: b64u(klar.subarray(32)) });
    klar.fill(0);
    await tresorSchreiben(tresor);
    return true;
  }

  async function tagSicherheitsnummer(adresse, pub) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("BVK1" + adresse + (pub || ""))));
    const bloecke = [];
    for (let i = 0; i < 5; i++) bloecke.push(String(((h[2 * i] << 8) | h[2 * i + 1]) % 10000).padStart(4, "0"));
    return bloecke.join(" ");
  }
  async function tagResPasst(res, adr, pub) {
    if (/\s/.test(res)) return (await tagSicherheitsnummer(adr, pub)) === res;
    return adr === res;
  }
  async function tagKurier(text) {
    const kt = tagK();
    const teile = text.slice(5).split("."), adr = (teile[0] || "").toLowerCase(), letzt = teile[teile.length - 1] || "";
    if (!/^[0-9a-f]{32}$/.test(adr) || !/^04[0-9a-f]{128}$/.test(letzt)) { tagMeldung("Dieser OFFK3Y-Kurier-Code ist beschädigt.", true); return; }
    const passt = !kt.res || kt.verbunden || await tagResPasst(kt.res, adr, letzt);
    if (!passt) {
      if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
      tagMeldung("", false);
      await hinweisFenster("Nicht der richtige OFFK3Y-Kurier",
        "Dieses Gerät ist für einen anderen OFFK3Y-Kurier vorgesehen. Gleich erscheint ein Code: scanne ihn mit deinem OFFK3Y-Kurier – dann bekommen wir eine Meldung, prüfen das und melden uns bei dir. Fragen? Schreib uns im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → Info → „Problem melden“.");
      tagMeldeModus = 1;
    } else tagMeldeModus = 0;
    if (kt.verbunden && ich.kurAdr) {
      const bewusst = tagSchritt === 1 && $("#tag-panel").style.display === "block";
      if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
      if (!bewusst) {
        const eigen = adr === ich.kurAdr;
        await hinweisFenster(eigen ? "Das ist dein OFFK3Y-Kurier-Code" : "Das ist ein OFFK3Y-Kurier-Code",
          eigen ? "Dein OFFK3Y-Gerät ist schon mit diesem OFFK3Y-Kurier verbunden. Zum Freischalten brauchst du den Tagescode: im OFFK3Y-Kurier auf „OFFK3Y“ tippen → „Tagescode zeigen“ öffnen und den Code hier scannen."
                : "Dieser Code gehört zum OFFK3Y-Kurier eines anderen. Als Kontakt im OFFK3Y-Gerät brauchst du den Code aus dessen OFFK3Y-Gerät: dort Kontakte → „Mein Code“, hier unter Kontakte scannen.");
        return;
      }
      if (adr !== ich.kurAdr) {
      const p = bestaetigen("Neuen OFFK3Y-Kurier verbinden?", "Dein OFFK3Y-Gerät ist mit einem anderen OFFK3Y-Kurier verbunden. Nur weiter, wenn dies dein NEUER OFFK3Y-Kurier ist (z. B. neues Handy). Für einen Kontakt brauchst du stattdessen den Code aus dem OFFK3Y-Gerät des anderen.", "Ja, neuer OFFK3Y-Kurier");
      if (!(await p)) return;
      }
    }
    if (tagAltAdr === null) tagAltAdr = (ich && ich.kurAdr) || "";
    await kurierMerken(adr, letzt);
    const nr = Date.now(), nr8 = new Uint8Array(8);
    nr8.set(tag4(Math.floor(nr / 4294967296)), 0); nr8.set(tag4(nr >>> 0), 4);
    const daten = verbinden(hexBytes(kt.gid), hexBytes(adr), nr8, hexBytes(letzt));
    const d = dekodierer.decode(await auspacken(kZugang, tresor.ich.sigPriv));
    const sigPriv = await crypto.subtle.importKey("jwk", { ...jwkAusRoh(vonB64u(ich.sig)), d }, ECDSA, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sigPriv, verbinden(text2b("TB2"), daten)));
    tagBindungZeigen("QRTB." + b64u(verbinden(daten, sig)) + "|" + await meinKontaktCode());
    { const k2 = tagK();
      if (tagMeldeModus) tagMerkerWeg();
      else if (k2 && !k2.schritt2) { k2.schritt2 = 1; try { await tresorSchreiben(tresor); } catch (x) {   } } }
  }

  const alteHinweis = scanHinweis, alterScan = scanTextVerarbeiten;
  scanHinweis = function (z) {
    if (z !== "tag") return alteHinweis(z);
    return tagSchritt === 1 ? "OFFK3Y-Kurier-Code vorhalten (OFFK3Y-Kurier: Kontakte → „Mein Code“)" : "Tagescode vorhalten (OFFK3Y-Kurier: auf „OFFK3Y“ tippen → „Tagescode zeigen“)";
  };
  scanTextVerarbeiten = function (text) {
    let roh = String(text || "").trim();
    if (roh.startsWith(TEIL_PRAEFIX)) {
      const t = teilAufnehmen(roh);
      if (t && t.fertig && t.fertig.startsWith("QRTD.")) { text = roh = t.fertig; }
      else if (t && t.info && scanZweck === "tag") { $("#kamera-zweck").classList.remove("warnung"); $("#kamera-zweck").textContent = t.info; return; }
      else return alterScan(text);
    }
    if (scanZweck === "kontakt" && roh.startsWith("BVK1.")) {
      kameraWarnung("Das ist ein OFFK3Y-Kurier-Code. Für einen Kontakt brauchst du den Code aus dem OFFK3Y-Gerät des anderen (dort Kontakte → „Mein Code“).");
      return;
    }
    if (scanZweck !== "tag" && (roh.startsWith("QRTD.") || roh.startsWith("BVK1.") || roh.startsWith("QRTQ."))) {
      if (roh === scanLetzter.text && Date.now() - scanLetzter.zeit < 2500) return;
      scanLetzter = { text: roh, zeit: Date.now() };
      tagEingabe(roh);
      return;
    }
    if (scanZweck !== "tag") return alterScan(text);
    if (tagSchritt === 2) return;
    if (text === scanLetzter.text && Date.now() - scanLetzter.zeit < 2500) return;
    scanLetzter = { text, zeit: Date.now() };
    tagEingabe(text);
  };
  async function tdvaLesen(voll, text) {
    const leer = { v: [], a: [] };
    try {
      const m = /\|W([A-Za-z0-9_-]{96,3300})/.exec(voll);
      if (!m || !SERVER.siegel) return leer;
      const b = vonB64u(m[1]), kopf = vonB64u(text.slice(5)).subarray(0, 4);
      const tagB = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0, tagC = ((kopf[0] << 24) | (kopf[1] << 16) | (kopf[2] << 8) | kopf[3]) >>> 0;
      if (tagB !== tagC && tagB + 1 !== tagC) return leer;
      const nV = (b[4] << 8) | b[5], pA = 6 + 4 * nV;
      if (nV > 300 || b.length < pA + 2 + 64) return leer;
      const nA = (b[pA] << 8) | b[pA + 1], ende = pA + 2 + 4 * nA;
      if (nA > 300 || b.length !== ende + 64) return leer;
      const pub = await crypto.subtle.importKey("raw", vonB64u(SERVER.siegel), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, b.subarray(ende), verbinden(text2b("OKVA1"), b.subarray(0, ende)))) return leer;
      const kz = (von, n) => { const r = []; for (let i = 0; i < n; i++) r.push(b2hex(b.subarray(von + 4 * i, von + 4 * i + 4))); return r; };
      return { v: kz(6, nV), a: kz(pA + 2, nA) };
    } catch (x) { return leer; }
  }
  async function tagEingabe(text) {
    const voll = String(text || "").trim();
    const bisTeil = /\|B(\d{4,6})/.exec(voll);
    text = voll.split("|")[0];
    if (!tagK()) return;
    if (text.startsWith("QRTQ.")) {
      if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
      try { await quantenEinrichten(text); } catch (x) { tagMeldung("Der Quanten-Code ließ sich nicht übernehmen.", true); }
      return;
    }
    if (text.startsWith("QRTD.")) { const kt0 = tagK(); delete kt0._bisNeu; delete kt0._verlorenNeu; delete kt0._abgelaufenNeu; }
    if (bisTeil && text.startsWith("QRTD.")) tagK()._bisNeu = +bisTeil[1];
    if (text.startsWith("QRTD.")) { const l = await tdvaLesen(voll, text); tagK()._verlorenNeu = l.v; tagK()._abgelaufenNeu = l.a; }
    try {
      if (text.startsWith("QRTD.")) {
        if (!tagVerbunden() && tagGezeigt && tagSchritt < 3) {
          if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
          tagMeldung("Erst Schritt " + tagSchritt + ": " + (tagSchritt === 1 ? "den OFFK3Y-Kurier-Code scannen." : "den Verbindungs-Code vom OFFK3Y-Kurier scannen lassen."), true);
          return;
        }
        if (await tagCode(text)) {
          if (scanAktiv) { kameraStop(); zurueckNachKamera(); } tagBindungZu(); tagToast("Freigeschaltet ✓"); tagGezeigt = false; tagTick(); tagNeuerKurierHinweis();
          try {
            const r = await kurierDatenAnwenden(await vomKurier(voll)), t = [];
            if (r.kontakte) t.push(r.kontakte + (r.kontakte === 1 ? " Kontakt neu" : " Kontakte neu"));
            if (r.chats) t.push(r.chats + (r.chats === 1 ? " Chat" : " Chats") + " abgeglichen");
            if (t.length) tagToast("Freigeschaltet ✓ · " + t.join(" · "));
          } catch (x) {   }
        }
      } else if (text.startsWith("BVK1.")) {
        await tagKurier(text);
      } else tagMeldung("Das ist kein Tagescode (und kein OFFK3Y-Kurier-Code).", true);
    } catch (x) { tagMeldung(fehlerText(x), true); }
  }

  const stil = document.createElement("style");
  stil.textContent = `
  #tag-sperre{position:fixed;top:0;left:0;right:0;bottom:0;z-index:79;display:none;background-color:#050506;
    background-image:linear-gradient(rgba(242, 181, 58,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(242, 181, 58,.07) 1px,transparent 1px);background-size:22px 22px}
  #tag-panel{position:fixed;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);z-index:120;display:none;
    width:min(92vw,380px);max-height:90vh;overflow:auto;padding:20px 18px 18px;border-radius:22px;text-align:center;color:#e9ebee;font-size:15px;line-height:1.45;
    background:rgba(10,10,12,.9);border:1px solid rgba(242, 181, 58,.35);box-shadow:0 0 34px -10px rgba(242, 181, 58,.6),0 24px 48px -20px #000;
    -webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
  #tag-panel .tag-punkte{display:flex;justify-content:center;gap:7px;margin:0 0 12px}
  #tag-panel .tag-punkte i{width:8px;height:8px;border-radius:4px;background:#2a2d34;transition:width .25s,background .25s}
  #tag-panel .tag-punkte i.an{width:24px;background:#f2b53a;box-shadow:0 0 8px rgba(242, 181, 58,.6)}
  #tag-panel .tag-punkte i.ok{background:#8ff0b8}
  #tag-panel .tag-schritt{font-size:11px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#f2b53a;margin:0 0 4px}
  #tag-panel h2{margin:0 0 6px;font-size:19px;color:#f2f3f5}
  #tag-panel p{margin:6px 0;color:#b9bec7;font-size:14px}
  #tag-erklaer{white-space:pre-line}
  #tag-panel button{display:block;width:100%;margin:10px 0 0;padding:12px 14px;border-radius:14px;border:0;font:700 15px -apple-system,system-ui,sans-serif;
    color:#1c1609;background:radial-gradient(circle at 50% 20%,#fff7e3,#f2b53a 50%,#957934 120%);box-shadow:0 0 16px -4px rgba(242, 181, 58,.7)}
  #tag-panel button.zweit{color:#e9ebee;background:rgba(255,255,255,.06);border:1px solid #2a2d34;box-shadow:none;font-weight:600}
  #tag-panel button.leise{color:#868b95;background:none;box-shadow:none;font-weight:600;font-size:13px;padding:6px;margin-top:6px}
  #tag-panel textarea{width:100%;min-height:54px;margin-top:12px;font:12px ui-monospace,Menlo,monospace;background:#050506;color:#e9ebee;border:1px solid #2a2d33;border-radius:10px;padding:8px}
  #tag-bind{display:none}
  #tag-bind canvas{width:min(62vw,230px);height:min(62vw,230px);background:#d6d6d6;border-radius:12px;padding:9px;image-rendering:pixelated;margin:10px auto 2px;display:block}
  #tag-bind code{display:block;font:10px ui-monospace,Menlo,monospace;color:#f2b53a;word-break:break-all;user-select:text;-webkit-user-select:text;margin:6px auto}
  #tag-stand{min-height:20px;font-size:14px;margin-top:8px}#tag-stand.ok{color:#6fdc9a}#tag-stand.fehler{color:#ff8a8a}
  #frage-schleier{z-index:125 !important}   /* Build 315: Rueckfragen liegen UEBER der Freischalten-Karte */
  #tag-panel .tag-test{margin-top:14px;padding-top:10px;border-top:1px dashed #2a2d34}
  #tag-toast{position:fixed;top:calc(14px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:150;display:none;padding:10px 18px;border-radius:99px;background:#16301f;border:1px solid #6fdc9a;color:#9bf0bd;font-size:14px;font-weight:700;white-space:normal;max-width:calc(100vw - 32px);width:max-content;text-align:center;line-height:1.35;border-radius:16px}
  #tag-zeit{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:140;padding:4px 9px;border-radius:99px;background:rgba(58,16,16,.9);border:1px solid #ff9d92;color:#ffb4aa;font:700 11px ui-monospace,Menlo,monospace;letter-spacing:.04em}
  /* Kamera-Vollbild liegt in #s-haupt (eigene Ebene) und damit HINTER der Sperrschicht: waehrend des Scannens Hauptseite anheben, Karte weg */
  body.tag-scan #s-haupt{z-index:100 !important}
  body.tag-scan #s-haupt > *:not(#kamera-box){visibility:hidden !important}
  body.tag-scan #tag-panel{display:none !important}
  `;
  document.head.appendChild(stil);
  setInterval(() => { document.body.classList.toggle("tag-scan", !!(scanAktiv || kameraStartet) && $("#tag-panel").style.display === "block"); }, 200);
  const box = (id, html) => { const d = document.createElement("div"); d.id = id; d.innerHTML = html || ""; document.body.appendChild(d); return d; };
  box("tag-sperre");
  box("tag-panel",
    '<div class="tag-punkte"><i></i><i></i><i></i></div>' +
    '<p class="tag-schritt" id="tag-nr"></p>' +
    '<h2 id="tag-titel"></h2>' +
    '<p id="tag-erklaer"></p>' +
    '<div id="tag-bind"><canvas id="tag-qr"></canvas><code id="tag-bind-text"' + (TESTMODUS_TAG ? '' : ' style="display:none"') + '></code></div>' +
    '<button id="tag-kamera" type="button"></button>' +
    '<button id="tag-bind-fertig" type="button">OFFK3Y-Kurier hat gescannt – weiter</button>' +
    '<button id="tag-nochmal" type="button" style="display:none">Nochmal versuchen</button>' +
    '<button id="tag-gemeldet-weiter" class="zweit" type="button" style="display:none">Verbunden – weiter zum Tagescode</button>' +
    '<button id="tag-zu" class="zweit" type="button">Schließen</button>' +
    '<button id="tag-zurueck" class="leise" type="button">‹ Schritt zurück</button>' +
    '<p id="tag-erst" style="display:none"></p>' +
    '<div id="tag-stand"></div>' +
    (TESTMODUS_TAG
      ? '<div class="tag-test"><textarea id="tag-text" autocomplete="off" placeholder="Code einfügen (nur Test): QRTD.… oder BVK1.…"></textarea>' +
        '<button id="tag-pruefen" class="zweit" type="button">Eingefügten Code prüfen</button><button id="tag-bind-kopie" class="zweit" type="button">Verbindungs-Code kopieren</button></div>'
      : '') );
  const TAG_SCHRITTE = {
    1: { titel: "OFFK3Y-Kurier-Code scannen", text: "Öffne deinen OFFK3Y-Kurier: Kontakte → „Mein Code“. Halte den Code vor die Kamera.", knopf: "📷 OFFK3Y-Kurier-Code scannen" },
    2: { titel: "Verbindungs-Code zeigen", text: "Nimm jetzt dein OFFK3Y-Kurier-Handy und tippe bei Kontakte auf das Plus. Scanne diesen Code. Wenn dein OFFK3Y-Kurier „Verbunden ✓“ zeigt, hier auf „weiter“ tippen." },
    3: { titel: "Tagescode scannen", text: "Im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → „Tagescode zeigen“ – der Tagescode erscheint. Halte ihn vor die Kamera.", knopf: "📷 Tagescode scannen" }
  };
  let tagMeldeModus = 0;
  const TAG_MELDE_SCHRITT = { titel: "Meldung an uns – mit deinem OFFK3Y-Kurier scannen",
    text: "1. Halte in deinem OFFK3Y-Kurier unten das Plus gedrückt und scanne diesen Code. Zeigt er „Gemeldet“, tippe hier auf „weiter“.\n" +
      "2. Wir prüfen das – meist innerhalb einer Stunde.\n" +
      "3. Dann zurück zu „OFFK3Y-Kurier-Code scannen“, deinen OFFK3Y-Kurier scannen, das rote Fenster mit „Gelesen“ wegtippen und diesen Code nochmal mit dem OFFK3Y-Kurier scannen. Zeigt er „Verbunden ✓“, bist du freigegeben. Sonst alle 10–15 Minuten nochmal probieren." };
  function tagSchrittZeigen(n) {
    tagSchritt = n;
    if (n === 1) tagMeldeModus = 0;
    const S = n === 2 && tagMeldeModus ? TAG_MELDE_SCHRITT : TAG_SCHRITTE[n];
    $("#tag-nr").textContent = "Freischalten · Schritt " + n + " von 3";
    $("#tag-titel").textContent = S.titel;
    $("#tag-erklaer").textContent = S.text;
    {
      let ab = document.getElementById("tag-abgelaufen");
      if (!ab) { ab = document.createElement("p"); ab.id = "tag-abgelaufen"; $("#tag-erklaer").insertAdjacentElement("afterend", ab); }
      const lz = window.tagLaufzeit();
      const abgelaufen = n === 3 && !!lz && lz.rest < 0;
      ab.style.display = abgelaufen ? "block" : "none";
      if (abgelaufen) ab.textContent = "Deine Laufzeit ist am " + lz.bis + " abgelaufen – darum gibt es keinen Tagescode. Aufladen: im OFFK3Y-Kurier auf „OFFK3Y“ tippen → Ich → „Laufzeit aufladen“. " +
        "Fehlt das dort (14 Tage nach Ablauf wird der OFFK3Y-Kurier zurückgesetzt): " + tagNeuVerbindenWeg() + ", danach im OFFK3Y-Kurier aufladen.";
    }
    $("#tag-panel").querySelectorAll(".tag-punkte i").forEach((p, i) => { p.className = i + 1 < n ? "ok" : i + 1 === n ? "an" : ""; });
    $("#tag-bind").style.display = n === 2 ? "block" : "none";
    $("#tag-kamera").style.display = n === 2 ? "none" : "block";
    if (S.knopf) $("#tag-kamera").textContent = S.knopf;
    $("#tag-bind-fertig").style.display = n === 2 ? "block" : "none";
    $("#tag-nochmal").style.display = "none"; $("#tag-gemeldet-weiter").style.display = "none";
    const verb = tagVerbunden() || tagNeuVerbinden;
    $("#tag-zurueck").style.display = n > 1 && !(n === 3 && tagAlltag()) ? "block" : "none";
    $("#tag-zurueck").textContent = (verb || !bindText) && n === 3 ? "OFFK3Y-Kurier neu verbinden" : "‹ Schritt zurück";
    $("#tag-zu").style.display = verb ? "block" : "none";
    if ($("#tag-bind-kopie")) $("#tag-bind-kopie").style.display = n === 2 ? "block" : "none";
    $("#tag-stand").textContent = ""; $("#tag-stand").className = "";
  }
  window.tagSchrittZeigen = tagSchrittZeigen;
  window.tagGesperrtJetzt = () => { try { return !!(tagK() && tagK().gid && tagGesperrt()); } catch (x) { return false; } };
  box("tag-toast");
  if (TESTMODUS_TAG) {
    const zeitBadge = box("tag-zeit");
    const zeitZeigen = () => { zeitBadge.textContent = "TEST ⏱ +" + versatzTage() + " T · tippen = +1 Tag"; };
    zeitZeigen();
    zeitBadge.onclick = () => { schreib("tag_testtage", String(versatzTage() + 1)); zeitZeigen(); tagToast("Testzeit dieses Handys: +" + versatzTage() + " Tage (" + tagDatum(tagHeute()) + ")"); setTimeout(tagTick, 200); };
  }
  const show = (id, an) => { $("#" + id).style.display = an ? "block" : "none"; };
  let toastUhr = null;
  function tagToast(t) { const e = $("#tag-toast"); e.textContent = t; e.style.display = "block"; clearTimeout(toastUhr); toastUhr = setTimeout(() => { e.style.display = "none"; }, 3200); }
  let bindText = "";
  function tagBindungZeigen(code) {
    bindText = code; $("#tag-bind-text").textContent = code;
    if (scanAktiv) { kameraStop(); zurueckNachKamera(); }
    if ($("#tag-panel").style.display !== "block") {
      tagNeuVerbinden = true; show("tag-panel", true);
      if (document.querySelector("#s-menue") && !$("#s-menue").classList.contains("weg")) zeige("#s-haupt");
    }
    tagSchrittZeigen(2); qrZeichnen(code, "#tag-qr");
  }
  function tagBindungZu() {   }
  $("#tag-zurueck").onclick = () => {
    const ziel = (tagVerbunden() || !bindText) && tagSchritt === 3 ? 1 : Math.max(1, tagSchritt - 1);
    if (ziel === 1) tagMerkerWeg();
    tagSchrittZeigen(ziel);
  };
  $("#tag-bind-fertig").onclick = async () => {
    const p = tagMeldeModus ? bestaetigen("Hat dein OFFK3Y-Kurier „Gemeldet“ gezeigt?",
      "Erst scannen: OFFK3Y-Kurier-Handy nehmen, bei Kontakte auf das Plus tippen und den Code hier abfilmen. Sonst kommt deine Meldung nicht bei uns an.",
      "Ja, weiter", hakenSymbol()) : bestaetigen("Hat dein OFFK3Y-Kurier „Verbunden ✓“ gezeigt?",
      "Erst scannen: OFFK3Y-Kurier-Handy nehmen, bei Kontakte auf das Plus tippen und den Code hier abfilmen. Ohne das bekommst du keinen passenden Tagescode.",
      "Ja, weiter", hakenSymbol());
    if (!await p) return;
    if (tagMeldeModus) { tagGemeldetZeigen(); return; }
    tagNachVerbunden();
  };
  function tagNachVerbunden() {
    if (tagNeuVerbinden && !tagGesperrt()) {
      tagNeuVerbinden = false; show("tag-panel", false);
      tagToast("Verbunden ✓");
      tagNeuerKurierHinweis();
      return;
    }
    tagSchrittZeigen(3);
  }
  function tagGemeldetZeigen() {
    tagSchrittZeigen(2);
    $("#tag-titel").textContent = "Gemeldet ✓ – wir prüfen das";
    $("#tag-erklaer").textContent = "Meist innerhalb einer Stunde. Danach hier „Nochmal versuchen“ tippen, deinen OFFK3Y-Kurier-Code scannen, das rote Fenster mit „Gelesen“ wegtippen und den neuen Code mit deinem OFFK3Y-Kurier scannen. Probier es alle 10–15 Minuten. Zeigt dein OFFK3Y-Kurier dabei „Verbunden ✓“, tippe auf „Verbunden – weiter zum Tagescode“.";
    $("#tag-bind").style.display = "none";
    $("#tag-bind-fertig").style.display = "none";
    if ($("#tag-bind-kopie")) $("#tag-bind-kopie").style.display = "none";
    $("#tag-zurueck").style.display = "none";
    $("#tag-nochmal").style.display = "block";
    $("#tag-gemeldet-weiter").style.display = "block";
  }
  $("#tag-nochmal").onclick = () => { tagMerkerWeg(); tagSchrittZeigen(1); };
  $("#tag-gemeldet-weiter").onclick = () => tagNachVerbunden();
  function tagNeuerKurierHinweis() {
    const alt = tagAltAdr; tagAltAdr = null;
    if (!alt || !ich || !ich.kurAdr || ich.kurAdr === alt) return;
    if (!kontakte.some((k) => k.kurAdr && k.kurPub)) return;
    hinweisFenster("Neuer OFFK3Y-Kurier verbunden", "Dein neuer OFFK3Y-Kurier kennt deine Kontakte noch nicht. Übergib sie jetzt – dann bekommen deine Kontakte automatisch Bescheid.",
      "kontakte", "Jetzt übergeben", () => $("#b-kon-uebergeben").click());
  }
  $("#tag-zu").onclick = () => { tagNeuVerbinden = false; if (scanAktiv) { kameraStop(); zurueckNachKamera(); } show("tag-sperre", false); show("tag-panel", false); };
  const tagZurueckEinhaengen = () => {
    einenSchrittZurueck = ((alt) => function () {
      if ($("#tag-panel").style.display === "block" && !document.body.classList.contains("tag-scan") && !rueckfrageOffen()) {
        if ($("#tag-zu").style.display === "none") return false;
        $("#tag-zu").click(); return true;
      }
      return alt.apply(this, arguments);
    })(einenSchrittZurueck);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagZurueckEinhaengen); else tagZurueckEinhaengen();
  function tagKarteAnfordern() {
    if (!kZugang || !tagGesperrt() || $("#tag-panel").style.display === "block") return;
    if (scanAktiv || kameraStartet) { try { kameraStop(); zurueckNachKamera(); } catch (x) {   } }
    tagGezeigt = true; tagBeimOeffnen = false;
    tagSchrittZeigen(tagStartSchritt());
    show("tag-sperre", true); show("tag-panel", true);
  }
  window.tagKarteAnfordern = tagKarteAnfordern;
  function tagBlockZeigen() {
    const blk = document.querySelector("#m-tag-block"); if (!blk) return;
    const an = !!(kZugang && tagK() && tagK().gid);
    blk.classList.toggle("weg", !an);
    if (!an) return;
    const z = document.querySelector("#m-tag-laufzeit"), lz = window.tagLaufzeit();
    z.classList.remove("knapp", "rot");
    if (!lz) { z.textContent = "Wie lange es Codes gibt, steht nach dem ersten Tagescode hier."; z.classList.remove("weg"); return; }
    z.classList.remove("weg");
    if (lz.rest < 0) { z.textContent = "Keine Tagescodes mehr – abgelaufen am " + lz.bis + ". Verlängern im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → Ich → „Laufzeit aufladen“."; z.classList.add("rot"); return; }
    z.textContent = "Codes bis " + lz.bis;
    z.appendChild(document.createElement("br"));
    const r = document.createElement("span"); r.className = "lz-rest-zeile";
    r.textContent = "noch " + lz.rest + (lz.rest === 1 ? " Tag" : " Tage"); z.appendChild(r);
    if (lz.rest <= 7) z.classList.add("rot"); else if (lz.rest <= 14) z.classList.add("knapp");
  }
  window.tagBlockZeigen = tagBlockZeigen;
  { const k = document.querySelector("#m-tag-scan");
    if (k) k.onclick = () => {
      if (!kZugang || !tagK()) return;
      zeige("#s-haupt"); window.scrollTo(0, 0);
      if (tagGesperrt()) { tagKarteAnfordern(); return; }
      if (scanAktiv || kameraStartet) return;
      kameraVorher(); kameraStart("alles");
      setTimeout(() => { const h = document.querySelector("#kamera-zweck"); if (h && scanAktiv) h.textContent = "Tagescode vorhalten (OFFK3Y-Kurier: auf „OFFK3Y“ tippen → „Tagescode zeigen“)"; }, 50);
    };
  }
  (function () {
    const alt = document.querySelector("#m-kurier-form");
    if (alt) {
      const nv = document.createElement("button");
      nv.id = "m-kurier-neu"; nv.type = "button"; nv.textContent = "OFFK3Y-Kurier neu verbinden";
      alt.parentNode.insertBefore(nv, alt);
      nv.onclick = () => {
        if (!kZugang || !tagK()) return;
        zeige("#s-haupt"); window.scrollTo(0, 0);
        tagNeuVerbinden = true;
        show("tag-panel", true);
        tagMerkerWeg();
        tagSchrittZeigen(1);
      };
    }
  })();
  if ($("#tag-bind-kopie")) $("#tag-bind-kopie").onclick = async () => { try { await navigator.clipboard.writeText(bindText); $("#tag-bind-kopie").textContent = "kopiert ✓"; } catch (x) { $("#tag-bind-kopie").textContent = "Text markieren und kopieren"; } };
  if ($("#tag-pruefen")) $("#tag-pruefen").onclick = () => { const t = $("#tag-text").value; $("#tag-text").value = ""; tagEingabe(t); };
  $("#tag-kamera").onclick = () => tagKameraStart();

  async function tagKameraStart() {
    if (scanAktiv || kameraStartet) return;
    const schrittVorher = tagSchritt; let lief = false;
    const beob = setInterval(() => { if (scanAktiv) lief = true; }, 100);
    kameraVorher(); await kameraStart("tag");
    if (scanAktiv) lief = true;
    setTimeout(() => { clearInterval(beob); if (!lief && !scanAktiv && tagSchritt === schrittVorher && tagGesperrt()) { const s = $("#tag-stand"); if (!s.textContent) { s.textContent = "Keine Kamera verfügbar – Kamerazugriff in den Einstellungen erlauben."; s.className = "fehler"; } } }, 2500);
  }

  function tagGesperrt() { const kt = tagK(); return !!kt && !!kt.gid && !kt.slots[tagHeute()]; }
  let tagGezeigt = false, tagBeimOeffnen = false, tagFrei = false;
  function kopfRest() {
    const e = document.querySelector(".kopf-rest"); if (!e) return;
    const lz = kZugang ? window.tagLaufzeit() : null;
    if (!lz) { e.classList.remove("knapp", "rot", "kritisch"); e.classList.add("weg"); return; }
    const txt = String(Math.max(0, lz.rest));
    if (e.textContent !== txt) e.textContent = txt;
    e.classList.toggle("rot", lz.rest <= 7);
    e.classList.toggle("knapp", lz.rest > 7 && lz.rest <= 14);
    e.classList.toggle("kritisch", lz.rest <= 3);
    e.classList.remove("weg");
  }
  let verlorenStand = "";
  window.verlorenSet = new Set();
  window.kontaktVerloren = (k) => !!k && window.verlorenSet.has(k.enc);
  window.abgelaufenSet = new Set();
  window.kontaktAbgelaufen = (k) => !!k && window.abgelaufenSet.has(k.enc) && !window.verlorenSet.has(k.enc);
  async function verlorenRechnen() {
    const kt = tagK(), liste = (kt && kt.verloren) || [], aliste = (kt && kt.abgelaufen) || [];
    const stand = liste.join("") + "|" + aliste.join("") + "|" + kontakte.length;
    if (stand === verlorenStand) return;
    verlorenStand = stand;
    const neu = new Set(), neuA = new Set();
    if (liste.length || aliste.length) {
      for (const k of kontakte) {
        try {
          const h = new Uint8Array(await crypto.subtle.digest("SHA-256", verbinden(text2b("QRKG"), vonB64u(k.enc), vonB64u(k.sig))));
          const kz = b2hex(h.subarray(0, 4));
          if (liste.includes(kz)) neu.add(k.enc); else if (aliste.includes(kz)) neuA.add(k.enc);
        } catch (x) {   }
      }
    }
    const gleich = (a, b) => a.size === b.size && [...a].every((e) => b.has(e));
    const anders = !gleich(neu, window.verlorenSet) || !gleich(neuA, window.abgelaufenSet);
    window.verlorenSet = neu; window.abgelaufenSet = neuA;
    if (anders) {
      try { kontakteZeigen(); } catch (x) {   }
      try { if (typeof verlaufKontakt !== "undefined" && verlaufKontakt && $("#verl-liste").classList.contains("weg")) verlaufKontaktZeigen(verlaufKontakt); else verlaufZeigen(); } catch (x) {   }
    }
  }
  window.verlorenRechnen = verlorenRechnen;
  function tagTick() {
    kopfRest();
    if (kZugang) verlorenRechnen();
    tagBlockZeigen();
    { const tb = !!(tagK() && tagK().gid);
      { const e = document.querySelector("#m-kurier-form"); if (e && tb) e.style.display = "none"; }
      const nv = document.querySelector("#m-kurier-neu"); if (nv) nv.style.display = tb ? "" : "none"; }
    const kt = tagK();
    if (!kZugang || !kt || !kt.gid) { tagGezeigt = false; tagBeimOeffnen = false; tagFrei = false; show("tag-sperre", false); show("tag-panel", false); tagBindungZu(); return; }
    if (!tagGesperrt()) { tagFrei = true; tagGezeigt = false; tagBeimOeffnen = false; show("tag-sperre", false); if (!tagNeuVerbinden) show("tag-panel", false); tagBindungZu(); return; }
    if (typeof kurzCodeEinrichtung !== "undefined" && kurzCodeEinrichtung) return;
    if (!tagGezeigt) {
      if (!tagBeimOeffnen) { if (tagFrei) sperren(); return; }
      tagGezeigt = true; tagBeimOeffnen = false; tagFrei = false;
      tagSchrittZeigen(tagStartSchritt());
      show("tag-sperre", true); show("tag-panel", true);
    }
  }
  const alteOeffne = oeffneHaupt;
  oeffneHaupt = function (aufbau) { const r = alteOeffne(aufbau); tagBeimOeffnen = true; setTimeout(tagTick, 50); return r; };
  const alteSperren = sperren;
  sperren = function () { tagGezeigt = false; tagBeimOeffnen = false; tagFrei = false; show("tag-sperre", false); show("tag-panel", false); tagBindungZu(); return alteSperren(); };
  setInterval(tagTick, 1500);
  document.addEventListener("visibilitychange", () => setTimeout(tagTick, 100));
})();
