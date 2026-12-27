(function () {
  "use strict";
  const NAMEN = new Set(["codes_draussen", "nachrichten", "kontakte", "gruppen", "oeffentlich", "mitteilungen", "mt_gesehen", "entwuerfe", "chat_zuletzt", "anfragen",
    "klopfer", "code_fragen", "duelle", "duell_zaehler", "geraet_codes", "geraet_kuerzel", "gesehen", "gesperrt", "gruppe_einl", "gruppe_verm",
    "gruppen_raus", "gruppenbilder", "profilbilder", "problem_antwort", "unbekannt_zuletzt", "verbinden_offen", "verloren_bekannt",
    "verteiler_gesendet", "vorstellungen", "warte_post", "eingang", "ow_zugang", "huelle", "huelle_ok", "brief",
    "geraet_pruef_warte", "geraet_teil_an", "geraet_teil_fehl", "medien_warte", "weitergabe_benutzt", "support_wort", "weg_meine", "shop_schluessel",
    "btc_konto", "pq_eigen",
    "geraet_journal", "einladungen", "geraet_ausweise", "zu_kontakte", "umzug_unbewiesen", "profilbild_ich",
    "pf_ok", "kl_fremd", "mein_tb", "geraet_gids"]);
  const P = "bvk_", SITZUNG = "bvk_tr", FREI = "bvk_tr_frei", RUNDEN = 200000;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (x) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (x) {   } },
    weg: (k) => { try { localStorage.removeItem(k); } catch (x) {   } } };
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch (x) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (x) {   } },
    weg: (k) => { try { sessionStorage.removeItem(k); } catch (x) {   } } };
  const json = (t, ersatz) => { try { return t === null ? ersatz : JSON.parse(t); } catch (x) { return ersatz; } };
  const te = new TextEncoder(), td = new TextDecoder();
  const hexVon = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const vonHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
  const b64 = (b) => { let s = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const vonB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  const zufall = (n) => crypto.getRandomValues(new Uint8Array(n));
  const wortNorm = (w) => String(w || "").trim().toLowerCase().replace(/\s+/g, " ");

  const meta = () => json(ls.get(P + "tresor"), null);
  const kurz = () => json(ls.get(P + "kurz_code"), null);
  const aktiv = () => { const m = meta(), k = kurz(); return !!(m && k && k.tr); };
  const sitzung = () => json(ss.get(SITZUNG), null);
  const offen = () => aktiv() && !!(sitzung() && sitzung().k);
  const zu = () => aktiv() && !offen();
  const betrifft = (name) => NAMEN.has(name) && aktiv();
  const NR = "bvk_tr_nr";
  const nrVon = (s) => Number(s.get(NR)) || 0;
  const nrWeiter = () => { const n = String(nrVon(ls) + 1); ls.set(NR, n); ss.set(NR, n); };
  if (offen() && nrVon(ss) < nrVon(ls)) { ss.weg(SITZUNG); ss.weg(FREI); ss.weg(NR); for (const name of NAMEN) ss.weg(P + name); }

  async function ableiten(text, salzHex) {
    const basis = await crypto.subtle.importKey("raw", te.encode(text), "PBKDF2", false, ["deriveBits"]);
    const p = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: vonHex(salzHex), iterations: RUNDEN }, basis, 256);
    const h = await crypto.subtle.importKey("raw", p, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return { a: hexVon(await crypto.subtle.sign("HMAC", h, te.encode("OFFK3Y Tresor auth"))),
      k: new Uint8Array(await crypto.subtle.sign("HMAC", h, te.encode("OFFK3Y Tresor kek"))) };
  }
  const codeText = (folge) => "k:" + folge.join(",");
  async function dkAlt(sB64, salzHex) {
    const basis = await crypto.subtle.importKey("raw", vonB64(sB64), "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: vonHex(salzHex), info: te.encode("OFFK3Y Tresor") }, basis, 256));
  }
  async function kek(sB64, kMat, salzHex) {
    const s = vonB64(sB64), ikm = new Uint8Array(s.length + kMat.length); ikm.set(s); ikm.set(kMat, s.length);
    const basis = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: vonHex(salzHex), info: te.encode("OFFK3Y Tresor KEK") }, basis,
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function einpacken(dk, sB64, kMat, salzHex) {
    const k = await kek(sB64, kMat, salzHex), iv = zufall(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, dk));
    const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12);
    return b64(r);
  }
  async function auspacken(huelle, sB64, kMat, salzHex) {
    const k = await kek(sB64, kMat, salzHex), b = vonB64(huelle);
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12)));
  }
  const veraltet = () => aktiv() && !((meta() || {}).v >= 2);
  async function pruefVon(dk, folge) {
    const h = await crypto.subtle.importKey("raw", dk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hexVon(await crypto.subtle.sign("HMAC", h, te.encode("pruef|" + codeText(folge))));
  }
  let schluessel = null, schluesselFuer = "";
  async function aesKey() {
    const s = sitzung(); if (!s || !s.k) return null;
    if (schluessel && schluesselFuer === s.k) return schluessel;
    schluessel = await crypto.subtle.importKey("raw", vonB64(s.k), "AES-GCM", false, ["encrypt", "decrypt"]); schluesselFuer = s.k;
    return schluessel;
  }
  async function verschl(text) {
    const k = await aesKey(), iv = zufall(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, te.encode(text)));
    const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12);
    return "TR1:" + b64(r);
  }
  async function entschl(wert) {
    const k = await aesKey(), b = vonB64(wert.slice(4));
    return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12)));
  }

  const warteschlange = new Map(); let laeuft = false, stopp = false;
  async function abarbeiten() {
    if (laeuft) return; laeuft = true;
    try {
      while (warteschlange.size) {
        const [name, text] = warteschlange.entries().next().value; warteschlange.delete(name);
        if (!offen() || stopp) continue;
        if (text === null) { ls.weg(P + name); continue; }
        try { const v = await verschl(text); if (offen() && !stopp) ls.set(P + name, v); } catch (x) {   }
      }
    } finally { laeuft = false; }
  }
  async function anhalten() { stopp = true; warteschlange.clear(); while (laeuft) await new Promise((ok) => setTimeout(ok, 20)); }
  function lies(name, ersatz) { return offen() ? json(ss.get(P + name), ersatz) : ersatz; }
  function schreib(name, wert) {
    if (!offen()) return;
    const t = wert === null || wert === undefined ? null : JSON.stringify(wert);
    nrWeiter();
    if (t === null) ss.weg(P + name); else ss.set(P + name, t);
    warteschlange.delete(name); warteschlange.set(name, t); abarbeiten();
  }

  const api = (weg, d) => (typeof tagApi === "function" ? tagApi(weg, d) : Promise.reject(new Error("noch nicht bereit")));
  const wer = () => ({ adr: json(ls.get(P + "adresse"), ""), geheim: json(ls.get(P + "geheim"), "") });

  async function sitzungSetzen(dk, sB64, folge) {
    ss.set(SITZUNG, JSON.stringify({ k: b64(dk), s: sB64, p: folge ? await pruefVon(dk, folge) : "" }));
    schluessel = null;
  }
  async function anlegen(folge, wort) {
    const alt = offen() ? sitzung() : null, altM = meta();
    const behalten = !!(alt && altM && altM.v >= 2);
    const m = { v: 2, salz: behalten ? altM.salz : hexVon(zufall(16)), ks: hexVon(zufall(16)), ws: hexVon(zufall(16)) };
    const sB64 = behalten ? alt.s : b64(zufall(32)).replace(/=+$/, "");
    const dk = behalten ? vonB64(alt.k) : zufall(32);
    const c = await ableiten(codeText(folge), m.ks), w = wort ? await ableiten("w:" + wortNorm(wort), m.ws) : null;
    m.kc = await einpacken(dk, sB64, c.k, m.salz); m.kw = w ? await einpacken(dk, sB64, w.k, m.salz) : "";
    const r = await api("/api/tag/tresor/anlegen", Object.assign(wer(), { a: c.a, w: w ? w.a : "", s: sB64 }));
    if (!r || !r.ok) throw new Error((r && r.fehler) || "Server hat den Tresor nicht angenommen");
    let vorher = null;
    if (!alt) vorher = NAMEN_PLAIN();
    else if (!behalten) {
      await anhalten();
      await medienUmstellen(false);
      vorher = NAMEN.map((name) => [name, ss.get(P + name)]).filter((x) => x[1] !== null);
    }
    ls.set(P + "tresor", JSON.stringify(m));
    ls.weg(P + KF);
    await sitzungSetzen(dk, sB64, folge);
    stopp = false;
    if (vorher) for (const [name, text] of vorher) ss.set(P + name, text);
    ls.set(P + "kurz_code", JSON.stringify({ n: folge.length, tr: 1 }));
    if (vorher) {
      for (const [name, text] of vorher) warteschlange.set(name, text);
      await abarbeiten();
      await medienUmstellen(true);
    }
    return true;
  }
  function NAMEN_PLAIN() {
    const aus = [];
    for (const name of NAMEN) { const v = ls.get(P + name); if (v !== null && !v.startsWith("TR1:")) aus.push([name, v]); }
    return aus;
  }
  const TRESOR_VERSUCHE = 10;
  const KF = "kurz_kf";
  const kette = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  async function nfStrom(kMat) { return new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("OKNF1 e|"), kMat))); }
  async function nfP(r) { return hexVon(await crypto.subtle.digest("SHA-256", kette(te.encode("OKNF1 p|"), r))); }
  async function nfBewiesen(kMat, p) {
    const nf = json(ls.get(P + "kurz_nf"), null);
    if (!nf || typeof nf.e !== "string" || typeof p !== "string" || !/^[0-9a-f]{64}$/.test(p)) return false;
    const e = vonB64(nf.e), st = await nfStrom(kMat); if (e.length !== 32) return false;
    return (await nfP(e.map((x, i) => x ^ st[i]))) === p;
  }
  async function fehlZaehlen(art, a) {
    const k = hexVon(await crypto.subtle.digest("SHA-256", te.encode(art + ":" + a))).slice(0, 20);
    const l = json(ls.get(P + KF), []), liste = Array.isArray(l) ? l.filter((x) => typeof x === "string") : [];
    if (liste.indexOf(k) < 0) { liste.push(k); ls.set(P + KF, JSON.stringify(liste.slice(-40))); }
    return liste.length;
  }
  const nfMitBeweis = () => { const nf = json(ls.get(P + "kurz_nf"), null); return !!(nf && typeof nf.e === "string"); };
  async function entsperren(folge, wort) {
    const m = meta(); if (!m) return { weg: true };
    const warZu = !offen();
    let r, abl;
    try {
      abl = folge ? await ableiten(codeText(folge), m.ks) : await ableiten("w:" + wortNorm(wort), m.ws);
      r = await api("/api/tag/tresor/oeffnen", Object.assign(wer(), folge ? { a: abl.a } : { w: abl.a }));
    } catch (x) { return { netz: true }; }
    if (!r || r.netz) return { netz: true };
    if (!r.ok && r.notfall) {
      if (folge && await nfBewiesen(abl.k, r.p)) { ls.weg(P + "kurz_nf"); ls.weg(P + KF); return { notfall: true }; }
      return { ungeprueft: true };
    }
    if (!r.ok && r.weg) {
      if ((await fehlZaehlen(folge ? "a" : "w", abl.a)) >= TRESOR_VERSUCHE) { ls.weg(P + KF); return { weg: true }; }
      return { ungeprueft: true };
    }
    if (!r.ok) {
      if (typeof r.rest === "number") await fehlZaehlen(folge ? "a" : "w", abl.a);
      return { rest: r.rest, fehler: r.fehler, warte: r.warte };
    }
    ls.weg(P + KF);
    let dk;
    if (m.v >= 2) {
      try { dk = await auspacken(folge ? m.kc : m.kw, r.s, abl.k, m.salz); } catch (x) { return { fehler: "Der Tresor lässt sich nicht öffnen." }; }
    } else dk = await dkAlt(r.s, m.salz);
    await sitzungSetzen(dk, r.s, folge);
    stopp = false;
    for (const name of NAMEN) {
      const v = ls.get(P + name); if (v === null) continue;
      if (v.startsWith("TR1:")) { try { ss.set(P + name, await entschl(v)); } catch (x) {   } }
      else { ss.set(P + name, v); warteschlange.set(name, v); }
    }
    await abarbeiten();
    ss.set(NR, String(nrVon(ls)));
    if (warZu) ss.set(FREI, String(Date.now()));
    return { ok: true };
  }
  async function pruefeSitzung(folge) {
    const s = sitzung(); if (!s || !s.p) return false;
    return (await pruefVon(vonB64(s.k), folge)) === s.p;
  }
  async function aufloesen() {
    await anhalten();
    if (offen()) await medienUmstellen(false);
    if (offen()) { for (const name of NAMEN) { const v = ss.get(P + name); if (v !== null) ls.set(P + name, v); else ls.weg(P + name); } }
    else for (const name of NAMEN) ls.weg(P + name);
    try { await api("/api/tag/tresor/weg", wer()); } catch (x) {   }
    ls.weg(P + "tresor"); ls.weg(P + "kurz_nf"); ls.weg(P + KF); ss.weg(SITZUNG); ss.weg(FREI);
    for (const name of NAMEN) ss.weg(P + name);
  }
  async function nfWert(dk, folge) {
    const h = await crypto.subtle.importKey("raw", dk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hexVon(await crypto.subtle.sign("HMAC", h, te.encode("notfall|" + codeText(folge))));
  }
  async function notfallSetzen(folge) {
    const m = meta(), s = sitzung(); if (!m || !s || !s.k) throw new Error("Tresor ist nicht offen");
    const c = await ableiten(codeText(folge), m.ks);
    const r0 = zufall(32), st = await nfStrom(c.k), e = r0.map((x, i) => x ^ st[i]);
    const r = await api("/api/tag/tresor/notfall", Object.assign(wer(), { n: c.a, p: await nfP(r0) }));
    if (!r || !r.ok) throw new Error((r && r.fehler) || "Server hat den Notfall-Code nicht angenommen");
    ls.set(P + "kurz_nf", JSON.stringify({ n: folge.length, h: await nfWert(vonB64(s.k), folge), e: b64(e) }));
  }
  async function notfallWarm(folge) {
    const s = sitzung(), nf = json(ls.get(P + "kurz_nf"), null);
    if (!s || !s.k || !nf || nf.n !== folge.length) return false;
    return (await nfWert(vonB64(s.k), folge)) === nf.h;
  }
  async function notfallAus() {
    try { await api("/api/tag/tresor/notfall", Object.assign(wer(), { n: "" })); } catch (x) {   }
    ls.weg(P + "kurz_nf");
  }
  async function vernichten() {
    await anhalten();
    try { await api("/api/tag/tresor/weg", wer()); } catch (x) {   }
    for (const name of NAMEN) { ls.weg(P + name); ss.weg(P + name); }
    ls.weg(P + "tresor"); ls.weg(P + "kurz_nf"); ls.weg(P + KF); ss.weg(SITZUNG); ss.weg(FREI);
    try { indexedDB.deleteDatabase("bvk_ton"); } catch (x) {   }
  }
  async function blobZu(blob) {
    if (!offen() || !blob || !(blob instanceof Blob)) return blob;
    const k = await aesKey(), iv = zufall(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, await blob.arrayBuffer()));
    const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12);
    return { tr1: r, typ: blob.type || "" };
  }
  async function blobAuf(v) {
    if (!v || !v.tr1) return v;
    if (!offen()) return null;
    try {
      const k = await aesKey(), b = new Uint8Array(v.tr1);
      return new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12))], { type: v.typ || "" });
    } catch (x) { return null; }
  }
  async function medienUmstellen(zu) {
    if (typeof tonTat !== "function") return;
    try {
      const schl = await tonTat("readonly", (st) => st.getAllKeys());
      for (const id of schl || []) {
        const v = await tonTat("readonly", (st) => st.get(id));
        const neu = zu ? (v instanceof Blob ? await blobZu(v) : null) : (v && v.tr1 ? await blobAuf(v) : null);
        if (neu) await tonTat("readwrite", (st) => st.put(neu, id));
      }
    } catch (x) {   }
  }

  function frischEntsperrt() { const v = ss.get(FREI); if (v && offen()) { ss.weg(FREI); const t = Number(v); return t > 1e12 && Date.now() - t < 60000; } return false; }

  setTimeout(function hinweis() {
    if (!offen() || !veraltet() || ss.get("bvk_tr_alt_gesagt")) return;
    if (typeof hinweisFenster !== "function") { setTimeout(hinweis, 2000); return; }
    ss.set("bvk_tr_alt_gesagt", "1");
    hinweisFenster("Sicherheits-Update", "Bitte schalte im Menü den Kurz-Code einmal aus und gleich wieder ein. Danach sind deine Daten auf diesem Handy " +
      "zusätzlich mit deinem Kurz-Code verschlüsselt – nicht nur mit dem Schlüssel vom Server.", "info");
  }, 4000);

  if (offen()) {
    for (const name of NAMEN) {
      if (ss.get(P + name) !== null) continue;
      const v = ls.get(P + name);
      if (v !== null && !v.startsWith("TR1:")) { ss.set(P + name, v); warteschlange.set(name, v); }
    }
    if (warteschlange.size) abarbeiten();
  }

  window.tresor = { NAMEN, aktiv, offen, zu, betrifft, lies, schreib, anlegen, entsperren, pruefeSitzung, aufloesen, vernichten, frischEntsperrt, blobZu, blobAuf,
    veraltet, leeren: () => abarbeiten(), notfallSetzen, notfallWarm, notfallAus, nfMitBeweis };
})();
