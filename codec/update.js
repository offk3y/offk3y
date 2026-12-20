"use strict";
(function () {
  const $ = (s) => document.querySelector(s);
  const eingebaut = () => { const m = /Build (\d+)/.exec(APP_VERSION); return m ? +m[1] : 0; };

  const HOCH_DB = "offk3y-codec-hoch";
  const zuAltText = () => "Eine neuere Version war auf diesem Gerät schon installiert – ältere Updates werden nicht übernommen.";
  let hoechsteBekannt = 0;
  function hochDb() {
    return new Promise((ok, nein) => {
      const r = indexedDB.open(HOCH_DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
    });
  }
  async function hoechsteLesen() {
    let d = null;
    try {
      d = await hochDb();
      const db = d;
      const v = await new Promise((ok) => { try { const r = db.transaction("kv").objectStore("kv").get("hoechste"); r.onsuccess = () => ok(+r.result || 0); r.onerror = () => ok(0); } catch (x) { ok(0); } });
      if (v > hoechsteBekannt) hoechsteBekannt = v;
    } catch (x) {   }
    finally { try { if (d) d.close(); } catch (y) {   } }
    return Math.max(hoechsteBekannt, eingebaut());
  }
  async function hoechsteMerken(v) {
    v = +v || 0;
    if (v > hoechsteBekannt) hoechsteBekannt = v;
    let d = null;
    try {
      d = await hochDb();
      const db = d;
      const alt = await new Promise((ok) => { try { const r = db.transaction("kv").objectStore("kv").get("hoechste"); r.onsuccess = () => ok(+r.result || 0); r.onerror = () => ok(0); } catch (x) { ok(0); } });
      if (alt > hoechsteBekannt) hoechsteBekannt = alt;
      if (v > alt) await new Promise((ok) => { try { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, "hoechste"); t.oncomplete = () => ok(); t.onerror = () => ok(); } catch (x) { ok(); } });
    } catch (x) {   }
    finally { try { if (d) d.close(); } catch (y) {   } }
  }
  hoechsteMerken(eingebaut());

  const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const REIHE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function inflieren(src, groesse) {
    const out = new Uint8Array(groesse);
    let pos = 0, buf = 0, cnt = 0, o = 0;
    const bits = (n) => {
      while (cnt < n) { if (pos >= src.length) throw new Error("Daten zu kurz"); buf |= src[pos++] << cnt; cnt += 8; }
      const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v;
    };
    const bauen = (laengen, n) => {
      const count = new Uint16Array(16), offs = new Uint16Array(16), sym = new Uint16Array(n);
      for (let i = 0; i < n; i++) count[laengen[i]]++;
      count[0] = 0;
      for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
      for (let i = 0; i < n; i++) if (laengen[i]) sym[offs[laengen[i]]++] = i;
      return { count, sym };
    };
    const lesen = (h) => {
      let code = 0, first = 0, index = 0;
      for (let len = 1; len < 16; len++) {
        code |= bits(1);
        const c = h.count[len];
        if (code - c < first) return h.sym[index + (code - first)];
        index += c; first += c; first <<= 1; code <<= 1;
      }
      throw new Error("ungueltiger Code");
    };
    let fest = null;
    const festeTabellen = () => {
      if (fest) return fest;
      const l = new Uint8Array(288);
      for (let i = 0; i < 144; i++) l[i] = 8; for (let i = 144; i < 256; i++) l[i] = 9;
      for (let i = 256; i < 280; i++) l[i] = 7; for (let i = 280; i < 288; i++) l[i] = 8;
      const d = new Uint8Array(30).fill(5);
      fest = { lit: bauen(l, 288), dist: bauen(d, 30) };
      return fest;
    };
    let letzter = 0;
    do {
      letzter = bits(1);
      const art = bits(2);
      if (art === 0) {
        buf = 0; cnt = 0;
        if (pos + 4 > src.length) throw new Error("Daten zu kurz");
        const len = src[pos] | (src[pos + 1] << 8); pos += 4;
        if (pos + len > src.length || o + len > groesse) throw new Error("Laenge stimmt nicht");
        out.set(src.subarray(pos, pos + len), o); pos += len; o += len;
        continue;
      }
      let lit, dist;
      if (art === 1) { ({ lit, dist } = festeTabellen()); }
      else if (art === 2) {
        const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
        const cl = new Uint8Array(19);
        for (let i = 0; i < ncode; i++) cl[REIHE[i]] = bits(3);
        const clh = bauen(cl, 19);
        const l = new Uint8Array(nlen + ndist);
        for (let i = 0; i < nlen + ndist;) {
          const s = lesen(clh);
          if (s < 16) { l[i++] = s; continue; }
          let wert = 0, wdh;
          if (s === 16) { if (!i) throw new Error("Wiederholung ohne Vorgaenger"); wert = l[i - 1]; wdh = 3 + bits(2); }
          else if (s === 17) wdh = 3 + bits(3);
          else wdh = 11 + bits(7);
          if (i + wdh > nlen + ndist) throw new Error("zu viele Laengen");
          while (wdh--) l[i++] = wert;
        }
        lit = bauen(l.subarray(0, nlen), nlen); dist = bauen(l.subarray(nlen), ndist);
      } else throw new Error("unbekannter Block");
      for (;;) {
        let s = lesen(lit);
        if (s < 256) { if (o >= groesse) throw new Error("zu lang"); out[o++] = s; continue; }
        if (s === 256) break;
        s -= 257; if (s >= 29) throw new Error("ungueltige Laenge");
        const len = LBASE[s] + bits(LEXT[s]);
        const ds = lesen(dist); if (ds >= 30) throw new Error("ungueltiger Abstand");
        const d = DBASE[ds] + bits(DEXT[ds]);
        if (d > o || o + len > groesse) throw new Error("Abstand/Laenge stimmt nicht");
        for (let k = 0; k < len; k++) { out[o] = out[o - d]; o++; }
      }
    } while (!letzter);
    if (o !== groesse) throw new Error("Groesse stimmt nicht");
    return out;
  }
  window.updateInflieren = inflieren;

  const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  function patchAnwenden(alt, patch, groesse) {
    const out = new Uint8Array(groesse);
    let p = 0, q = 0, o = 0;
    while (p < patch.length) {
      const art = patch[p], nl = patch.indexOf(10, p);
      if (nl < p + 2) throw new Error("Patch kaputt");
      let n = 0;
      for (let k = p + 1; k < nl; k++) { const c = patch[k] - 48; if (c < 0 || c > 9) throw new Error("Patch kaputt"); n = n * 10 + c; }
      p = nl + 1;
      if (art === 99) {
        if (q + n > alt.length || o + n > groesse) throw new Error("Patch passt nicht");
        out.set(alt.subarray(q, q + n), o); q += n; o += n;
      } else if (art === 115) {
        if (q + n > alt.length) throw new Error("Patch passt nicht");
        q += n;
      } else if (art === 105) {
        if (p + n > patch.length || o + n > groesse) throw new Error("Patch kaputt");
        out.set(patch.subarray(p, p + n), o); p += n; o += n;
      } else throw new Error("Patch kaputt");
    }
    if (q !== alt.length || o !== groesse) throw new Error("Patch passt nicht");
    return out;
  }
  window.updatePatchAnwenden = patchAnwenden;
  const passtNicht = () => "Dieses Update passt nicht zu deiner Version – bitte das Voll-Update nehmen.";
  async function basisQuelle() {
    let alt = null;
    try { alt = await lesen("update"); } catch (x) { alt = null; }
    const ausUpdate = !!(alt && alt.v === eingebaut() && alt.dateien);
    return async (name) => {
      if (ausUpdate && alt.dateien[name]) return new Uint8Array(alt.dateien[name]);
      try {
        const r = window.caches ? await caches.match(name, { ignoreSearch: true }) : null;
        return r ? new Uint8Array(await r.arrayBuffer()) : null;
      } catch (x) { return null; }
    };
  }
  async function bvu2Pruefen(roh, koerper) {
    const zahl = (q) => ((roh[q] << 24) | (roh[q + 1] << 16) | (roh[q + 2] << 8) | roh[q + 3]) >>> 0;
    if (koerper.length < 45) throw "Das ist kein Update.";
    const build = zahl(4), basis = zahl(8), bsha = roh.subarray(12, 44), n = roh[44];
    const probeLaeuft = /Probe/.test(APP_VERSION);
    if (build < eingebaut() || (build === eingebaut() && !probeLaeuft)) throw "Diese Version ist schon installiert.";
    if (basis !== eingebaut()) throw passtNicht();
    let p = 45; const eintraege = [];
    for (let i = 0; i < n; i++) {
      if (p + 2 > koerper.length) throw "Update unvollständig – bitte den Film nochmal scannen.";
      const nl = roh[p++]; const name = new TextDecoder().decode(roh.subarray(p, p + nl)); p += nl;
      const art = roh[p++];
      if (art === 2) { eintraege.push({ name, art }); continue; }
      if (art !== 0 && art !== 1) throw "Das ist kein Update.";
      eintraege.push({ name, art, groesse: zahl(p), roh: zahl(p + 4), gepackt: zahl(p + 8), sha: roh.subarray(p + 12, p + 44) }); p += 44;
    }
    const quelle = await basisQuelle(), basisDaten = {}, hashes = [];
    for (const e of eintraege) {
      if (e.art === 0) continue;
      const d = await quelle(e.name);
      if (!d) throw passtNicht();
      basisDaten[e.name] = d;
      hashes.push(await sha256(d));
    }
    const kette = new Uint8Array(hashes.length * 32); hashes.forEach((h, i) => kette.set(h, i * 32));
    if (!gleich(await sha256(kette), bsha)) throw passtNicht();
    const dateien = {};
    for (const e of eintraege) {
      if (e.art === 2) { dateien[e.name] = basisDaten[e.name].slice().buffer; continue; }
      if (p + e.gepackt > koerper.length) throw "Update unvollständig – bitte den Film nochmal scannen.";
      const daten = inflieren(koerper.subarray(p, p + e.gepackt), e.roh); p += e.gepackt;
      let ergebnis;
      try { ergebnis = e.art === 1 ? patchAnwenden(basisDaten[e.name], daten, e.groesse) : daten; } catch (x) { throw passtNicht(); }
      if (ergebnis.length !== e.groesse || !gleich(await sha256(ergebnis), e.sha)) throw "Update unvollständig – bitte den Film nochmal scannen.";
      dateien[e.name] = ergebnis.buffer.byteLength === ergebnis.length ? ergebnis.buffer : ergebnis.slice().buffer;
    }
    if (p !== koerper.length) throw "Update unvollständig – bitte den Film nochmal scannen.";
    return { build, basis, dateien };
  }

  async function updatePruefen(roh) {
    if (!SERVER.siegel) throw "Dieses Gerät kann noch keine Updates annehmen. Schreib uns im OFFK3Y-Kurier: auf „OFFK3Y“ tippen → Info → „Problem melden“.";
    const marke = roh.length >= 4 ? String.fromCharCode(roh[0], roh[1], roh[2], roh[3]) : "";
    if (roh.length < 73 || (marke !== "BVU1" && marke !== "BVU2")) throw "Das ist kein Update.";
    const koerper = roh.subarray(0, roh.length - 64), sig = roh.subarray(roh.length - 64);
    const pub = await crypto.subtle.importKey("raw", vonB64u(SERVER.siegel), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, koerper)) throw "Dieses Update ist nicht echt – es wurde NICHT übernommen.";
    if (marke === "BVU2") return bvu2Pruefen(roh, koerper);
    const build = ((roh[4] << 24) | (roh[5] << 16) | (roh[6] << 8) | roh[7]) >>> 0, n = roh[8];
    let p = 9; const eintraege = [];
    for (let i = 0; i < n; i++) {
      const nl = roh[p++]; const name = new TextDecoder().decode(roh.subarray(p, p + nl)); p += nl;
      const zahl = (q) => ((roh[q] << 24) | (roh[q + 1] << 16) | (roh[q + 2] << 8) | roh[q + 3]) >>> 0;
      const groesse = zahl(p), gepackt = zahl(p + 4), sha = roh.subarray(p + 8, p + 40); p += 40;
      eintraege.push({ name, groesse, gepackt, sha });
    }
    const dateien = {};
    for (const e of eintraege) {
      const daten = inflieren(koerper.subarray(p, p + e.gepackt), e.groesse); p += e.gepackt;
      if (!gleich(await sha256(daten), e.sha)) throw "Update unvollständig – bitte den Film nochmal scannen.";
      dateien[e.name] = daten.buffer;
    }
    if (p !== koerper.length) throw "Update unvollständig – bitte den Film nochmal scannen.";
    return { build, dateien };
  }
  window.updatePruefen = updatePruefen;

  let sammlung = null, fertigIds = new Set();
  function melden(t, fehler) {
    const laeuft = typeof scanAktiv !== "undefined" && scanAktiv;
    if (laeuft && fehler && typeof kameraWarnung === "function") kameraWarnung(t);
    else if (laeuft) {
      const z = $("#kamera-zweck");
      if (z) { clearTimeout(kameraWarnZeit); z.classList.remove("warnung"); if (z.textContent !== t) z.textContent = t; }
    }
    const s = $("#tag-stand"); if (s && $("#tag-panel") && $("#tag-panel").style.display === "block") { s.textContent = t; s.className = fehler ? "fehler" : "ok"; }
  }
  async function updateTeil(text) {
    const m = /^QRF\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/.exec(text);
    if (!m) return;
    const id = m[1], nr = +m[2], anzahl = +m[3];
    if (fertigIds.has(id)) return;
    if (!sammlung || sammlung.id !== id) sammlung = { id, anzahl, teile: new Map() };
    sammlung.teile.set(nr, m[4]);
    let kopf = null;
    try { kopf = sammlung.teile.has(0) ? JSON.parse(sammlung.teile.get(0)) : null; } catch (x) { kopf = null; }
    if (kopf && kopf.art !== "update" && kopf.art !== "stand") { melden("Dieser Film ist für den OFFK3Y-Kurier, nicht für dieses Gerät.", true); return; }
    const stand = !!(kopf && kopf.art === "stand");
    if (kopf && !/Probe/.test(APP_VERSION) && +kopf.v > 0 && +kopf.v <= eingebaut()) {
      sammlung = null; fertigIds.add(id); const t = "Diese Version ist schon installiert."; melden(t, true); updateHinweis(t, true); return;
    }
    if (kopf && !stand && +kopf.v > 0 && +kopf.v < hoechsteBekannt) {
      sammlung = null; fertigIds.add(id); const t = zuAltText(); melden(t, true); updateHinweis(t, true); return;
    }
    if (kopf && +kopf.b > 0 && +kopf.b !== eingebaut()) {
      sammlung = null; fertigIds.add(id); const t = passtNicht(); melden(t, true); updateHinweis(t, true); return;
    }
    melden((stand ? "OFFK3Y-Gerät aktualisieren: " : "Update: ") + sammlung.teile.size + " von " + anzahl + " Teilen – Kamera ruhig halten");
    if (sammlung.teile.size < anzahl) return;
    const s = sammlung; sammlung = null; fertigIds.add(id);
    let text64 = ""; for (let k = 1; k < s.anzahl; k++) text64 += s.teile.get(k);
    try {
      const roh = vonB64u(text64);
      if (!kopf || roh.length !== kopf.bytes || b2hex(await sha256(roh)) !== kopf.sha) throw "Update unvollständig – bitte den Film nochmal scannen.";
      if (stand) {
        if (typeof kameraStop === "function" && scanAktiv) kameraStop();
        const r = await window.standFilmFertig(roh, +kopf.z || 0);
        const teile = [];
        if (r.chats) teile.push(r.chats + (r.chats === 1 ? " Chat aktualisiert" : " Chats aktualisiert"));
        if (r.beitraege) teile.push(r.beitraege + (r.beitraege === 1 ? " neuer Beitrag" : " neue Beiträge"));
        const t = "OFFK3Y-Gerät auf dem Stand ✓" + (teile.length ? " (" + teile.join(", ") + ")" : "");
        melden(t); updateHinweis(t);
        return;
      }
      melden("Update vollständig – wird geprüft …");
      const u = await updatePruefen(roh);
      const probeLaeuft = /Probe/.test(APP_VERSION);
      if (u.build < eingebaut() || (u.build === eingebaut() && !probeLaeuft)) throw "Diese Version ist schon installiert.";
      if (u.build < await hoechsteLesen()) throw zuAltText();
      await schreiben("update", { v: u.build, dateien: u.dateien, zeit: Date.now(), basis: u.basis || 0 });
      await hoechsteMerken(u.build);
      await schreiben("update_status", { v: u.build, ok: false, versuche: 0 });
      if (typeof kameraStop === "function" && scanAktiv) kameraStop();
      melden("Neue Version installiert ✓ – die App startet neu");
      updateHinweis("Neue Version installiert ✓ – die App startet neu");
      setTimeout(() => location.reload(), 2500);
    } catch (x) {
      fertigIds.delete(id);
      if (typeof x !== "string" && typeof protokoll === "function") protokoll("Update: " + ((x && x.message) || x));
      const t = typeof x === "string" ? x : "Update unvollständig – bitte den Film nochmal scannen.";
      melden(t, true); updateHinweis(t, true);
    }
  }
  window.updateTeil = updateTeil;
  function updateHinweis(t, fehler) {
    let e = $("#update-hinweis");
    if (!e) { e = document.createElement("div"); e.id = "update-hinweis"; document.body.appendChild(e); }
    if (fehler && typeof hinweisFenster === "function") { e.style.display = "none"; hinweisFenster("Update", t); return; }
    e.textContent = t; e.className = fehler ? "fehler" : "";
    e.style.display = "block"; clearTimeout(e._uhr); e._uhr = setTimeout(() => { e.style.display = "none"; }, 6000);
  }

  const vorher = scanTextVerarbeiten;
  scanTextVerarbeiten = function (text) {
    const roh = String(text || "").trim();
    if (roh.startsWith("QRF.")) { updateTeil(roh); return; }
    return vorher(text);
  };
  const vorherHinweis = scanHinweis;
  scanHinweis = function (z) { return z === "update" ? "Update-Film vom OFFK3Y-Kurier vorhalten (OFFK3Y-Kurier: „Update OFFK3Y-Codec App installieren“)" : vorherHinweis(z); };

  (function () {
    const info = document.querySelector("#m-info");
    const karte = info && info.parentNode;
    if (!karte) return;
    const k = document.createElement("button");
    k.id = "m-update-ein"; k.type = "button"; k.textContent = "Update einspielen";
    const h = document.createElement("p"); h.className = "hinweis"; h.id = "m-update-hinweis";
    h.textContent = "Nur nötig, wenn dein OFFK3Y-Kurier „Update OFFK3Y-Codec App installieren“ anbietet.";
    karte.appendChild(k); karte.appendChild(h);
    k.onclick = () => {
      if (!kZugang) return;
      zeige("#s-haupt"); window.scrollTo(0, 0);
      if (typeof kameraVorher === "function") kameraVorher();
      kameraStart("update");
    };
  })();

  (async () => {
    try {
      const u = await lesen("update");
      if (u && u.v === eingebaut()) {
        const st = (await lesen("update_status")) || {};
        if (!st.ok || st.v !== u.v) await schreiben("update_status", { v: u.v, ok: true, versuche: 0 });
      }
    } catch (x) {   }
  })();

  const stil = document.createElement("style");
  stil.textContent = "#update-hinweis{position:fixed;top:calc(14px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:160;display:none;" +
    "max-width:calc(100vw - 32px);width:max-content;padding:10px 18px;border-radius:16px;background:#1f1604;border:1px solid #f2b53a;color:#ffe49a;" +
    "font-size:14px;font-weight:700;text-align:center;line-height:1.35}#update-hinweis.fehler{background:#3a1010;border-color:#ff8a80;color:#ffb4aa}";
  document.head.appendChild(stil);
})();
