(function () {
  "use strict";
  const P = "bvk_", DB = "bvk_kammer", NAMEN = new Set(["geheim", "pq_eigen", "pq2_eigen", "brief", "shop_schluessel", "huelle"]);
  const app = window.NotizenApp && typeof window.NotizenApp.kammerZu === "function" ? window.NotizenApp : null;
  const art = app ? "app" : window.NotizenApp || !(window.crypto && crypto.subtle && window.indexedDB) ? "aus" : "web";
  const te = new TextEncoder(), td = new TextDecoder();
  const lsL = (k) => { try { return localStorage.getItem(k); } catch (x) { return null; } };
  const lsS = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (x) { return false; } };
  const b64 = (b) => { let s = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const vonB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  const hexVon = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const merk = new Map();
  let kaputt = "", schluessel = null, fertig = art !== "web", bereitP = null;

  const dbAuf = () => (typeof idbOeffnen === "function" ? idbOeffnen(DB, (db) => db.createObjectStore("s")) : new Promise((ok, nein) => {
    const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }));
  async function tat(modus, fn) {
    const db = await dbAuf();
    return new Promise((ok, nein) => { const t = db.transaction("s", modus), r = fn(t.objectStore("s")); t.oncomplete = () => { db.close(); ok(r ? r.result : undefined); }; t.onerror = t.onabort = () => { db.close(); nein(t.error); }; });
  }
  async function schluesselHolen() {
    for (let i = 0; ; i++) {
      try {
        let k = await tat("readonly", (s) => s.get("k"));
        if (k) return k;
        if (lsL(P + "kammer")) throw new Error("Kammer-Schluessel fehlt");
        k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        await tat("readwrite", (s) => s.add(k, "k"));
        k = await tat("readonly", (s) => s.get("k"));
        const iv = crypto.getRandomValues(new Uint8Array(12)), p = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, te.encode("probe"));
        if (td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, p)) !== "probe" || !lsS(P + "kammer", "1")) throw new Error("Kammer-Schluessel nicht zurueckgelesen");
        return k;
      } catch (x) { if (i >= 3) throw x; await warte(1200); }
    }
  }
  async function webZu(text) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, schluessel, te.encode(text)));
    const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12); return "KA2:" + b64(r);
  }
  async function webAuf(v) { const b = vonB64(v.slice(4)); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, schluessel, b.slice(12))); }

  const verpackt = (v) => typeof v === "string" && (v.startsWith("KA1:") || v.startsWith("KA2:"));
  function lesen(name) {
    const roh = lsL(P + name); if (!verpackt(roh)) { if (!roh) merk.delete(name); return roh; }
    const m = merk.get(name); if (m && (m.roh === roh || m.offen)) return m.klar;
    if (roh.startsWith("KA1:") && app) { const t = app.kammerAuf(roh.slice(4)); if (typeof t === "string") { merk.set(name, { roh, klar: t }); return t; } }
    if (fertig) kaputt = name;
    return null;
  }
  let reihe = Promise.resolve();
  function schreiben(name, text) {
    if (art === "aus") return lsS(P + name, text);
    if (app) {
      for (let i = 0; i < 3; i++) { const z = app.kammerZu(text); if (typeof z === "string" && z) { const roh = "KA1:" + z; if (!lsS(P + name, roh)) return false; merk.set(name, { roh, klar: text }); return true; } }
      return false;
    }
    if (!fertig || !schluessel) return false;
    const m = { roh: "", klar: text, offen: true }; merk.set(name, m);
    if (!verpackt(lsL(P + name))) lsS(P + name, "KA2:");
    reihe = reihe.then(async () => { const roh = await webZu(m.klar); if (merk.get(name) !== m) return; if (lsS(P + name, roh)) { m.roh = roh; m.offen = false; } }).catch(() => {});
    return true;
  }
  function weg(name) { merk.delete(name); try { localStorage.removeItem(P + name); } catch (x) {   } }

  function bereit() {
    if (!bereitP) bereitP = (async () => {
      if (art === "aus") return;
      if (art === "web") {
        schluessel = await schluesselHolen();
        for (const n of NAMEN) { const v = lsL(P + n); if (v && v.startsWith("KA2:")) { if (v === "KA2:") { weg(n); continue; } try { merk.set(n, { roh: v, klar: await webAuf(v) }); } catch (x) { kaputt = n; } } }
        fertig = true;
      }
      for (const n of NAMEN) { const v = lsL(P + n); if (v !== null && !verpackt(v) && !/^TR[12]:/.test(v)) schreiben(n, v); else lesen(n); }
      await reihe;
      if (kaputt) throw new Error("Kammer: " + kaputt + " nicht lesbar");
    })().catch((x) => { bereitP = null; throw x; });
    return bereitP;
  }
  async function zu(text) {
    if (art === "aus") return "";
    if (app) { const z = app.kammerZu(text); return typeof z === "string" && z && app.kammerAuf(z) === text ? "KA1:" + z : ""; }
    await bereit(); return webZu(text);
  }
  async function auf(v) {
    if (!verpackt(v)) return v;
    if (v.startsWith("KA1:")) { const t = app ? app.kammerAuf(v.slice(4)) : null; if (typeof t !== "string") throw new Error("Schluesselspeicher antwortet nicht"); return t; }
    await bereit(); return webAuf(v);
  }

  async function rechnen(privat, gegen) {
    if (!privat || !privat.chip) return crypto.subtle.deriveBits({ name: "ECDH", public: gegen }, privat, 256);
    const g = hexVon(await crypto.subtle.exportKey("raw", gegen));
    for (let i = 0; i < 25; i++) {
      const r = app ? String(app.kammerRechnen(privat.chip, g)) : "-";
      if (/^[0-9a-f]{64}$/.test(r)) return Uint8Array.from(r.match(/../g), (h) => parseInt(h, 16)).buffer;
      if (r !== "?") throw new Error("Schluesselkammer: " + r);
      await warte(400);
    }
    throw new Error("Schluesselkammer antwortet nicht");
  }
  const neu = () => { const p = app ? String(app.kammerNeu()) : ""; return /^04[0-9a-f]{128}$/.test(p) ? p : ""; };
  const da = (pub) => (app ? Number(app.kammerDa(pub)) : 0);
  const schwach = (pub) => !!(app && pub && typeof app.kammerSchwach === "function" && app.kammerSchwach(pub));
  const chipWeg = (pub) => { if (app && pub) app.kammerWeg(pub); };
  async function umziehen(privat, pub, hinschreiben) {
    if (!app || !privat || privat.chip) return false;
    try {
      if (da(pub) <= 0) { await hinschreiben({ privat, pub }); let ok = 0; for (let i = 0; i < 4 && ok !== 1; i++) { ok = Number(app.kammerUmziehen(pub)); if (ok !== 1) await warte(150); } if (ok !== 1) return false; }
      const t = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
      if (hexVon(await rechnen({ chip: pub }, t.publicKey)) === hexVon(await rechnen(privat, t.publicKey))) return true;
      chipWeg(pub);
    } catch (x) {   }
    return false;
  }
  const umgezogen = () => { if (app) app.kammerUmgezogen(); };

  const sm = new Map();
  const sitzung = app ? {
    get: (k) => { if (!sm.has(k)) { const v = app.sitzungHolen(k); sm.set(k, typeof v === "string" ? v : null); } return sm.get(k); },
    set: (k, v) => { sm.set(k, String(v)); app.sitzungSetzen(k, String(v)); return true; }, weg: (k) => { sm.set(k, null); app.sitzungSetzen(k, null); }
  } : { get: (k) => { if (nurRam) return sm.has(k) ? sm.get(k) : null; try { return sessionStorage.getItem(k); } catch (x) { return null; } },
    set: (k, v) => { if (nurRam) { sm.set(k, String(v)); return true; } try { sessionStorage.setItem(k, v); return true; } catch (x) { return false;   } },
    weg: (k) => { if (nurRam) sm.delete(k); else try { sessionStorage.removeItem(k); } catch (x) {   } } };
  let nurRam = false;
  function sitzungVerstecken(namen) {
    if (app || nurRam) return;
    sm.clear();
    for (const k of namen) { try { const v = sessionStorage.getItem(k); if (v !== null) { sm.set(k, v); sessionStorage.removeItem(k); } } catch (x) {   } }
    nurRam = true;
  }
  function sitzungZurueck() {
    if (!nurRam) return;
    try { for (const [k, v] of sm) sessionStorage.setItem(k, v); } catch (x) { for (const k of sm.keys()) { try { sessionStorage.removeItem(k); } catch (y) {   } } return; }
    nurRam = false; sm.clear();
  }
  function sitzungLeeren() { try { sessionStorage.clear(); } catch (x) {   } sm.clear(); if (app) app.sitzungLeeren(); }

  function loeschen() {
    merk.clear(); if (app) app.kammerLeeren();
    for (const d of ["bvk_ton", "bvk_schluessel", DB]) { try { indexedDB.deleteDatabase(d); } catch (x) {   } }
  }
  window.kammer = { NAMEN, art, betrifft: (n) => art !== "aus" && NAMEN.has(n), lesen, schreiben, weg, bereit, fest: () => reihe, zu, auf, rechnen, neu, da, schwach, chipWeg, umziehen, umgezogen, sitzung, sitzungVerstecken, sitzungZurueck, sitzungLeeren, loeschen,
    kaputt: () => kaputt };
})();
