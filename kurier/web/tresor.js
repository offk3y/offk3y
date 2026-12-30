(function () {
  "use strict";
  const NAMEN = new Set(["codes_draussen", "nachrichten", "kontakte", "gruppen", "oeffentlich", "mitteilungen", "mt_gesehen", "entwuerfe", "chat_zuletzt", "anfragen",
    "klopfer", "code_fragen", "duelle", "duell_zaehler", "geraet_codes", "geraet_kuerzel", "gesehen", "gesperrt", "gruppe_einl", "gruppe_verm",
    "gruppen_raus", "gruppenbilder", "profilbilder", "problem_antwort", "unbekannt_zuletzt", "verbinden_offen", "verloren_bekannt",
    "verteiler_gesendet", "vorstellungen", "warte_post", "eingang", "ow_zugang", "huelle", "huelle_ok", "brief",
    "geraet_pruef_warte", "geraet_teil_an", "geraet_teil_fehl", "medien_warte", "weitergabe_benutzt", "support_wort", "weg_meine", "shop_schluessel",
    "btc_konto", "pq_eigen", "pq2_eigen", "gs_offen", "scheine",
    "geraet_journal", "einladungen", "geraet_ausweise", "zu_kontakte", "umzug_unbewiesen", "profilbild_ich",
    "quitt", "pf_ok", "kl_fremd", "mein_tb", "geraet_gids"]);
  const P = "bvk_", SITZUNG = "bvk_tr", FREI = "bvk_tr_frei", RUNDEN = 200000;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (x) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (x) { return false;   } },
    weg: (k) => { try { localStorage.removeItem(k); } catch (x) {   } } };
  const ss = window.kammer.sitzung;
  const roh = (name) => (window.kammer.betrifft(name) ? window.kammer.lesen(name) : ls.get(P + name));
  const klarAblegen = (name, v) => (window.kammer.betrifft(name) ? window.kammer.schreiben(name, v) : ls.set(P + name, v));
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
  const mitCode = () => { const m = meta(), k = kurz(); return !!(m && !m.auto && k && k.tr); };
  const selbst = () => { const m = meta(); return !!(m && m.auto && m.ka); };
  const aktiv = () => mitCode() || selbst();
  const verschluesselt = (v) => typeof v === "string" && /^TR[12]:/.test(v);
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
  const aesAus = (kB64) => crypto.subtle.importKey("raw", vonB64(kB64), "AES-GCM", false, ["encrypt", "decrypt"]);
  async function aesKey() {
    const s = sitzung(); if (!s || !s.k) return null;
    if (schluessel && schluesselFuer === s.k) return schluessel;
    schluessel = await aesAus(s.k); schluesselFuer = s.k;
    return schluessel;
  }
  function dicht(b) {
    const n = Math.ceil(b.length * 8 / 15), z = new Uint16Array(n); let acc = 0, bits = 0, j = 0;
    for (let i = 0; i < b.length; i++) { acc = (acc << 8) | b[i]; bits += 8; if (bits >= 15) { bits -= 15; z[j++] = 32 + ((acc >>> bits) & 32767); acc &= (1 << bits) - 1; } }
    if (bits) z[j++] = 32 + ((acc << (15 - bits)) & 32767);
    let s = String.fromCharCode(65 + b.length % 15); for (let i = 0; i < n; i += 8192) s += String.fromCharCode.apply(null, z.subarray(i, i + 8192));
    return s;
  }
  function vonDicht(s) {
    const n = s.length - 1, rest = s.charCodeAt(0) - 65; let len = Math.floor(n * 15 / 8); while (len % 15 !== rest) len--;
    const b = new Uint8Array(len); let acc = 0, bits = 0, j = 0;
    for (let i = 1; i <= n && j < len; i++) { acc = (acc << 15) | (s.charCodeAt(i) - 32); bits += 15; while (bits >= 8 && j < len) { bits -= 8; b[j++] = (acc >>> bits) & 255; } acc &= (1 << bits) - 1; }
    return b;
  }
  async function verschl(text) {
    const k = await aesKey(), iv = zufall(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, te.encode(text)));
    const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12);
    return "TR2:" + dicht(r);
  }
  async function aufMit(b) {
    const iv = b.slice(0, 12), ct = b.slice(12);
    try { return { klar: await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await aesKey(), ct), alt: false }; }
    catch (x) { const s = sitzung(); if (!s || !s.a) throw x; return { klar: await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await aesAus(s.a), ct), alt: true }; }
  }
  async function entschl(wert) { const e = await aufMit(wert.startsWith("TR2:") ? vonDicht(wert.slice(4)) : vonB64(wert.slice(4))); return { text: td.decode(e.klar), alt: e.alt }; }

  const warteschlange = new Map(), nichtFest = new Set(), pruefen = new Set();
  let laeuft = false, stopp = false;
  async function abarbeiten() {
    if (laeuft) return; laeuft = true;
    try {
      while (warteschlange.size) {
        const [name, text] = warteschlange.entries().next().value; warteschlange.delete(name);
        if (!offen() || stopp) continue;
        if (text === null) { ls.weg(P + name); continue; }
        try { const v = await verschl(text); if (offen() && !stopp && !warteschlange.has(name) && (!pruefen.has(name) || (await entschl(v)).text === text) && !stopp && ls.set(P + name, v)) { nichtFest.delete(name); pruefen.delete(name); } } catch (x) {   }
      }
    } finally { laeuft = false; }
  }
  async function fest(name) {
    for (let i = 0; i < 500 && (laeuft || warteschlange.size); i++) { abarbeiten(); await new Promise((ok) => setTimeout(ok, 20)); }
    return offen() && !nichtFest.has(name) && !warteschlange.has(name);
  }
  async function anhalten() { stopp = true; warteschlange.clear(); while (laeuft) await new Promise((ok) => setTimeout(ok, 20)); }
  function lies(name, ersatz) { return offen() ? json(ss.get(P + name), ersatz) : ersatz; }
  function schreib(name, wert) {
    if (!offen()) return;
    const t = wert === null || wert === undefined ? null : JSON.stringify(wert);
    nrWeiter();
    if (t !== null) nichtFest.add(name);
    if (t === null) ss.weg(P + name); else if (ss.set(P + name, t) === false) return;
    warteschlange.delete(name); warteschlange.set(name, t); abarbeiten();
  }

  const api = (weg, d) => (typeof tagApi === "function" ? tagApi(weg, d) : Promise.reject(new Error("noch nicht bereit")));
  const wer = () => ({ adr: json(ls.get(P + "adresse"), ""), geheim: json(roh("geheim"), "") });

  async function binden(m) {
    const o = Object.assign({}, m);
    for (const f of ["kc", "kw"]) if (o[f] && !/^KA[12]:/.test(o[f])) { const z = await window.kammer.zu(o[f]); if (!z || (await window.kammer.auf(z)) !== o[f]) return m; o[f] = z; }
    return o;
  }
  async function nachbinden() {
    const vor = ls.get(P + "tresor"), m = json(vor, null); if (!m || !(m.v >= 2)) return;
    const o = await binden(m); if (o !== m && ls.get(P + "tresor") === vor) ls.set(P + "tresor", JSON.stringify(o));
  }
  setTimeout(() => { nachbinden().catch(() => {   }); }, 1500);

  async function sitzungSetzen(dk, sB64, folge) {
    ss.set(SITZUNG, JSON.stringify({ k: b64(dk), s: sB64, p: folge ? await pruefVon(dk, folge) : "" }));
    schluessel = null;
  }
  async function anlegen(folge, wort) {
    const alt = offen() ? sitzung() : null, altM = meta();
    const behalten = !!(alt && altM && altM.v === 2);
    const m = { v: 2, salz: behalten ? altM.salz : hexVon(zufall(16)), ks: hexVon(zufall(16)), ws: hexVon(zufall(16)) };
    const sB64 = behalten ? alt.s : b64(zufall(32)).replace(/=+$/, "");
    const dk = behalten ? vonB64(alt.k) : zufall(32);
    const c = await ableiten(codeText(folge), m.ks), w = wort ? await ableiten("w:" + wortNorm(wort), m.ws) : null;
    m.kc = await einpacken(dk, sB64, c.k, m.salz); m.kw = w ? await einpacken(dk, sB64, w.k, m.salz) : "";
    const r = await api("/api/tag/tresor/anlegen", Object.assign(wer(), { a: c.a, w: w ? w.a : "", s: sB64 }));
    if (!r || !r.ok) throw new Error((r && r.fehler) || "Server hat den Tresor nicht angenommen");
    const kc = JSON.stringify({ n: folge.length, tr: 1 }), mm = await binden(m);
    ls.weg(P + KF);
    if (behalten) { ls.set(P + "tresor", JSON.stringify(mm)); await sitzungSetzen(dk, sB64, folge); ls.set(P + "kurz_code", kc); return true; }
    if (!await wechseln(dk, mm, { s: sB64, p: await pruefVon(dk, folge) }, kc)) throw new Error("Speicher voll");
    await haelfteWeg(altM);
    return true;
  }
  async function wechseln(dk, m, sNeu, kurzWert) {
    const war = offen() ? sitzung() : null, kB64 = b64(dk);
    if (war) {
      const k = await aesAus(kB64), iv = zufall(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, vonB64(war.k)));
      const r = new Uint8Array(12 + ct.length); r.set(iv); r.set(ct, 12); m.alt = b64(r);
      await anhalten();
    }
    const vorher = war ? [...NAMEN].map((name) => [name, ss.get(P + name)]).filter((x) => x[1] !== null) : NAMEN_PLAIN();
    if (!war) for (const [name, text] of vorher) if (ss.set(P + name, text) === false || ss.get(P + name) !== text) { for (const n of NAMEN) ss.weg(P + n); return false; }
    if (!ls.set(P + "tresor", JSON.stringify(m))) { if (!war) for (const n of NAMEN) ss.weg(P + n); stopp = false; return false; }
    ls.set(P + "kurz_code", kurzWert);
    ss.set(SITZUNG, JSON.stringify(Object.assign({ k: kB64, s: "", p: "" }, war ? { a: war.k } : {}, sNeu))); ss.set(NR, String(nrVon(ls)));
    stopp = false;
    for (const [name, text] of vorher) { pruefen.add(name); nichtFest.add(name); warteschlange.set(name, text); }
    await umstellungFertig();
    return true;
  }
  async function umstellungFertig() {
    await abarbeiten();
    const gut = await medienUmstellen(true), m = meta(), s = sitzung();
    if (!m || !m.alt || !s || !gut) return;
    for (const name of NAMEN) { await fest(name); const v = roh(name); if (v !== null && (!verschluesselt(v) || (await entschl(v)).alt)) return; }
    if (JSON.stringify(meta()) !== JSON.stringify(m)) return;
    delete m.alt; ls.set(P + "tresor", JSON.stringify(m)); const s2 = sitzung(); if (s2) { delete s2.a; ss.set(SITZUNG, JSON.stringify(s2)); }
  }
  async function altHolen(m, dk) {
    if (!m.alt) return "";
    try { const b = vonB64(m.alt); return b64(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await aesAus(b64(dk)), b.slice(12))); } catch (x) { return ""; }
  }
  async function selbstMeta(dk) {
    if (window.kammer.art === "aus") return null;
    try { await window.kammer.bereit(); const k = b64(dk), ka = await window.kammer.zu(k); return ka && (await window.kammer.auf(ka)) === k ? { v: 3, auto: 1, ka } : null; } catch (x) { return null; }
  }
  async function selbstAn() {
    if (aktiv() || !json(roh("geheim"), "")) return false;
    const dk = zufall(32), m = await selbstMeta(dk);
    if (!m || aktiv()) return false;
    return wechseln(dk, m, {}, ls.get(P + "kurz_code") || "null");
  }
  async function selbstOeffnen() {
    if (!selbst() || offen()) return false;
    const m = meta(), ka = vonB64(await window.kammer.auf(m.ka)), dk = m.h ? await auspacken(await window.kammer.auf(m.kc), await haelfteHolen(), ka, m.salz) : ka;
    await sitzungFuellen(dk, { s: "", p: "" });
    return true;
  }
  const HAUS = location.hostname === "offk3y.github.io" && window.kammer.art === "web";
  const HAUS_WS = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY";
  const HAUS_ZU = "Wir prüfen gerade das Programm von OFFK3Y. Deine Chats bleiben so lange verschlossen. Bitte nichts löschen.";
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function schirm(text) {
    let d = document.getElementById("haus-schirm");
    if (!text) { if (d) d.remove(); return; }
    if (!d) {
      d = document.createElement("div"); d.id = "haus-schirm"; d.setAttribute("role", "status");
      d.style.cssText = "position:fixed;inset:0;z-index:99997;display:flex;align-items:center;justify-content:center;padding:32px;background:#0b1220;color:#e8f1ff;font:17px/1.5 system-ui,sans-serif;text-align:center";
      document.body.appendChild(d);
    }
    if (d.dataset.t !== text) { d.dataset.t = text; d.textContent = text; }
  }
  async function haelfteHolen() {
    const t0 = Date.now(), uhr = setTimeout(() => schirm("Verbindung wird aufgebaut …"), 1500);
    try {
      for (;;) {
        const r = await api("/api/tag/anteil/holen", wer());
        if (r && r.ok && typeof r.s === "string") { schirm(""); return r.s; }
        clearTimeout(uhr);
        if (r && r.zu) schirm(HAUS_ZU);
        else if (r && r.weg) schirm("Der Server hat den zweiten Teil deines Schlüssels nicht mehr. Bitte melde dich auf offk3y.de unter „Support“.");
        else if (Date.now() - t0 > 12000) schirm("Keine Verbindung – deine Chats öffnen sich nur mit Internet. OFFK3Y versucht es weiter.");
        else schirm("Verbindung wird aufgebaut …");
        await pause(r && (r.zu || r.weg) ? 30000 : 2000);
      }
    } finally { clearTimeout(uhr); }
  }
  let teiltGerade = false;
  async function teilen() {
    const vor = ls.get(P + "tresor"), m = json(vor, null);
    if (!HAUS || teiltGerade || !selbst() || !offen() || m.h || m.alt) return false;
    teiltGerade = true;
    try {
      const k = b64(zufall(32)), s = b64(zufall(32)).replace(/=+$/, ""), salz = hexVon(zufall(16)), dk = sitzung().k;
      const kc = await window.kammer.zu(await einpacken(vonB64(dk), s, vonB64(k), salz)), ka = await window.kammer.zu(k);
      if (!kc || !ka) return false;
      let r = await api("/api/tag/anteil/anlegen", Object.assign(wer(), { s })); if (!r || !r.ok) return false;
      r = await api("/api/tag/anteil/holen", wer()); if (!r || !r.ok || typeof r.s !== "string") return false;
      if (b64(await auspacken(await window.kammer.auf(kc), r.s, vonB64(await window.kammer.auf(ka)), salz)) !== dk) return false;
      if (ls.get(P + "tresor") !== vor || !sitzung() || sitzung().k !== dk) return false;
      return ls.set(P + "tresor", JSON.stringify({ v: 3, auto: 1, h: 1, ka, kc, salz }));
    } catch (x) { return false; } finally { teiltGerade = false; }
  }
  if (HAUS) setTimeout(function versuch() { teilen().catch(() => false).then(() => { const m = meta(); setTimeout(versuch, m && m.auto && !m.h ? 20000 : 300000); }); }, 18000);
  const haelfteWeg = async (m) => { if (m && m.h) { try { await api("/api/tag/anteil/weg", wer()); } catch (x) {   } } };

  async function hausEcht(swP) {
    const a = await swP; if (!a || !a.ok) return null;
    const h = hexVon(await crypto.subtle.digest("SHA-256", await a.arrayBuffer()));
    try {
      const roh = new Uint8Array(await (await fetch("siegel.txt", { cache: "no-store" })).arrayBuffer()), n1 = roh.indexOf(10), n2 = roh.indexOf(10, n1 + 1), inhalt = roh.subarray(n2 + 1);
      const text = td.decode(inhalt), v = /^v (v\d{6,18})\n/.exec(text), sig = td.decode(roh.subarray(n1 + 1, n2)), u = (t) => vonB64(t.replace(/-/g, "+").replace(/_/g, "/"));
      if (n1 < 0 || n2 < 0 || !v || !sig.startsWith("sig ")) return { echt: false, h };
      const ws = await crypto.subtle.importKey("raw", u(HAUS_WS), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      const gut = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, ws, u(sig.slice(4).trim()), te.encode("OKKS2|" + hexVon(await crypto.subtle.digest("SHA-256", inhalt)) + "|" + v[1]));
      return { echt: gut && ("\n" + text + "\n").includes("\n" + h + " sw.js\n"), h };
    } catch (x) { return { echt: false, h }; }
  }
  let hausNr = 0;
  async function hausPruefen() {
    window.kammer.sitzungVerstecken([SITZUNG, FREI, NR, "bvk_tr_alt_gesagt", ...[...NAMEN].map((n) => P + n)]);
    const nr = ++hausNr, swP = fetch("sw.js", { cache: "no-store" }).catch(() => null);
    const e = await hausEcht(swP); if (!e) return;
    let echt = e.echt;
    while (!echt) {
      const r = await api("/api/tag/anteil/alarm", Object.assign(wer(), { h: e.h })).catch(() => null);
      if (r && r.ok) { if (r.echt) { echt = true; break; } await zuMachen(); return; }
      await pause(3000);
    }
    if (nr === hausNr) window.kammer.sitzungZurueck();
  }
  async function zuMachen() {
    hausNr++;
    if (typeof kProt === "function") kProt("Fremdes Programm im Code-Haus - Tresor geschlossen");
    await Promise.race([fertigSchreiben(), pause(4000)]);
    stopp = true; warteschlange.clear(); for (const k of [SITZUNG, FREI, NR, ...[...NAMEN].map((n) => P + n)]) ss.weg(k); schluessel = null;
    schirm(HAUS_ZU);
  }
  const fertigSchreiben = async () => { while (laeuft || warteschlange.size) { abarbeiten(); await pause(20); } };
  if (HAUS && navigator.serviceWorker) {
    const an = (r) => { if (r && !r.okHaus) { r.okHaus = 1; r.addEventListener("updatefound", () => { hausPruefen().catch(() => {   }); }); if (r.installing && navigator.serviceWorker.controller) hausPruefen().catch(() => {   }); } };
    navigator.serviceWorker.getRegistration().then(an).catch(() => {   }); navigator.serviceWorker.ready.then(an).catch(() => {   });
  }
  function NAMEN_PLAIN() {
    const aus = [];
    for (const name of NAMEN) { const v = roh(name); if (v !== null && !verschluesselt(v)) aus.push([name, v]); }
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
    let r, abl, oeffner = "";
    try { await window.kammer.bereit(); if (m.v >= 2) oeffner = await window.kammer.auf(folge ? m.kc : m.kw); }
    catch (x) { return { fehler: "Der sichere Speicher deines Handys antwortet gerade nicht." }; }
    try {
      abl = folge ? await ableiten(codeText(folge), m.ks) : await ableiten("w:" + wortNorm(wort), m.ws);
      r = await api("/api/tag/tresor/oeffnen", Object.assign(wer(), folge ? { a: abl.a } : { w: abl.a }));
    } catch (x) { return { netz: true }; }
    if (r && r.zu) { schirm(HAUS_ZU); return { zu: true }; }
    if (!r || r.netz || r.haus) return { netz: true };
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
      try { dk = await auspacken(oeffner, r.s, abl.k, m.salz); } catch (x) { return { fehler: "Der Tresor lässt sich nicht öffnen." }; }
    } else dk = await dkAlt(r.s, m.salz);
    await sitzungFuellen(dk, { s: r.s, p: folge ? await pruefVon(dk, folge) : "" });
    if (warZu) ss.set(FREI, String(Date.now()));
    return { ok: true };
  }
  async function sitzungFuellen(dk, s) {
    const m = meta() || {}, a = await altHolen(m, dk), werte = [];
    ss.set(SITZUNG, JSON.stringify(Object.assign({ k: b64(dk) }, a ? { a } : {}, s))); schluessel = null; stopp = false;
    for (const name of NAMEN) {
      const v = roh(name); if (v === null) continue;
      if (verschluesselt(v)) { try { const e = await entschl(v); ss.set(P + name, e.text); if (e.alt) werte.push([name, e.text]); } catch (x) {   } }
      else { ss.set(P + name, v); werte.push([name, v]); }
    }
    for (const [name, v] of werte) { pruefen.add(name); nichtFest.add(name); warteschlange.set(name, v); }
    await abarbeiten();
    ss.set(NR, String(nrVon(ls)));
  }
  async function pruefeSitzung(folge) {
    const s = sitzung(); if (!s || !s.p) return false;
    return (await pruefVon(vonB64(s.k), folge)) === s.p;
  }
  async function aufloesen() {
    if (offen()) {
      const dk = zufall(32), m = await selbstMeta(dk);
      if (m && await wechseln(dk, m, {}, "null")) {
        try { await api("/api/tag/tresor/weg", wer()); } catch (x) {   }
        ls.weg(P + "kurz_nf"); ls.weg(P + KF); await teilen(); return;
      }
    }
    await anhalten();
    if (offen()) await medienUmstellen(false);
    if (offen()) { for (const name of NAMEN) { const v = ss.get(P + name); if (v !== null) klarAblegen(name, v); else ls.weg(P + name); } }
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
    if (!selbst()) { try { await api("/api/tag/tresor/weg", wer()); } catch (x) {   } } else await haelfteWeg(meta());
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
    try { return new Blob([(await aufMit(new Uint8Array(v.tr1))).klar], { type: v.typ || "" }); } catch (x) { return null; }
  }
  async function medienUmstellen(zu) {
    if (typeof tonTat !== "function") return false;
    let gut = true; const wechsel = zu && !!(sitzung() || {}).a;
    try {
      const schl = await tonTat("readonly", (st) => st.getAllKeys());
      for (const id of schl || []) {
        const v = await tonTat("readonly", (st) => st.get(id));
        let neu = null;
        if (zu && v instanceof Blob) neu = await blobZu(v);
        else if (zu && wechsel && v && v.tr1) {
          let e = null; try { e = await aufMit(new Uint8Array(v.tr1)); } catch (x) { continue; }
          if (e.alt) neu = await blobZu(new Blob([e.klar], { type: v.typ || "" }));
        } else if (!zu && v && v.tr1) neu = await blobAuf(v);
        if (neu && neu.tr1 && !(await blobAuf(neu))) { gut = false; continue; }
        if (neu) await tonTat("readwrite", (st) => st.put(neu, id));
      }
    } catch (x) { gut = false;   }
    return gut;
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
      const v = roh(name);
      if (v !== null && !verschluesselt(v)) { ss.set(P + name, v); warteschlange.set(name, v); }
    }
    if (warteschlange.size) abarbeiten();
  }
  let ueberholt = false;
  window.addEventListener("storage", (ev) => { if (ev.key === NR && ev.newValue && selbst() && offen() && Number(ev.newValue) > nrVon(ss)) { ueberholt = true; warteschlange.clear(); ss.weg(SITZUNG); schluessel = null; } });
  const frisch = () => { if (ueberholt && !document.hidden) { ueberholt = false; location.reload(); } };
  for (const e of ["focus", "pointerdown"]) window.addEventListener(e, frisch, true);
  document.addEventListener("visibilitychange", frisch);
  setTimeout(() => { if (offen() && (meta() || {}).alt) umstellungFertig().catch(() => {   }); }, 9000);

  function raeumenBitten() {
    const A = window.NotizenApp; if (!A || typeof A.umraeumStand !== "function" || window.kammer.art !== "app" || ls.get("bvk_umgeraeumt") || ls.get("bvk_raeumen")) return false;
    if (!offen() || (meta() || {}).alt || nichtFest.size || NAMEN_PLAIN().length) return false;
    for (const n of window.kammer.NAMEN) { const v = ls.get(P + n); if (v !== null && !/^(KA1|TR[12]):/.test(v)) return false; }
    ls.set("bvk_raeumen", "1"); return true;
  }
  window.tresor = { NAMEN, aktiv: mitCode, an: aktiv, raeumenBitten, selbstAn, selbstOeffnen, offen, zu, betrifft, lies, schreib, anlegen, entsperren, pruefeSitzung, aufloesen, vernichten, frischEntsperrt, blobZu, blobAuf,
    veraltet, leeren: () => abarbeiten(), fest, notfallSetzen, notfallWarm, notfallAus, nfMitBeweis };
})();
