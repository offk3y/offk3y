(function () {
  "use strict";
  const P = { konto: "OFFK3Y-BTC-KONTO1:", psbt: "OFFK3Y-BTC-PSBT1:", tx: "OFFK3Y-BTC-TX1:" };
  const TEIL_MAX = 1400, FILM_TAKT = 1200, LUECKE = 20, GLEICHZEITIG = 5;
  const KLAR = "https://mempool.space";
  const SPEICHER = "btc_konto";
  const APP_ALT = "Für Bitcoin braucht die OFFK3Y-App ein Update (eingebautes Tor für mempool). Sobald das App-Update da ist, geht es hier weiter.";
  const CSS = `
#btc-ebene{position:fixed;inset:0;z-index:9000;background:#000;display:flex;flex-direction:column;color:var(--ok-weiss,#e6f9ff);
 font-family:var(--ok-duenn,-apple-system,"Segoe UI",Roboto,sans-serif);font-weight:300;animation:btc-hoch .22s ease-out;
 padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}
#btc-ebene.weg{display:none}
@keyframes btc-hoch{from{opacity:0;transform:translateY(24px)}}
@media (prefers-reduced-motion:reduce){#btc-ebene{animation:none}}
html.ruhig #btc-ebene{animation:none}
#btc-ebene .btc-kopf{padding:18px 18px 12px;border-bottom:1px solid var(--ok-linie2,rgba(60,196,245,.14));display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
#btc-ebene .btc-kopf b{display:block;font-weight:300;font-size:20px;letter-spacing:.04em}
#btc-ebene .btc-kopf small{display:block;font:11px/1.4 var(--mono,ui-monospace,Menlo,Consolas,monospace);color:var(--ok-leise,rgba(230,249,255,.46));letter-spacing:.03em;margin-top:3px}
#btc-ebene button{-webkit-appearance:none;appearance:none;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;min-height:0;transform:none}
#btc-ebene .btc-zu{flex:none;width:44px;height:44px;border:1px solid var(--ok-linie,rgba(60,196,245,.32));background:none;color:inherit;font-size:20px;border-radius:0;padding:0;margin:0;box-shadow:none}
#btc-ebene .btc-innen{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px 48px;font-size:14px;line-height:1.5}
#btc-ebene .btc-ab{margin:22px 0 8px;color:var(--ok-eis,#3cc4f5);font:11px/1.4 var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase}
#btc-ebene .btc-ab::before{content:"// "}
#btc-ebene .btc-kasten{border:1px solid var(--ok-linie,rgba(60,196,245,.32));padding:14px 14px 12px;background:linear-gradient(180deg,rgba(255,255,255,.03),transparent)}
#btc-ebene .btc-summe{font:200 30px/1.15 var(--ok-duenn,sans-serif);color:var(--ok-eis-hell,#9fe6ff);overflow-wrap:anywhere}
#btc-ebene .btc-summe span{font:11px var(--mono,monospace);color:var(--ok-leise,rgba(230,249,255,.46));margin-left:6px;letter-spacing:.08em}
#btc-ebene .btc-z{display:flex;gap:6px;align-items:baseline;font:12.5px/1.7 var(--mono,monospace)}
#btc-ebene .btc-k{flex:0 0 auto;max-width:48%;color:var(--ok-leise,rgba(230,249,255,.46))}
#btc-ebene .btc-p{flex:1 1 8px;min-width:8px;border-bottom:1px dotted var(--ok-schwach,rgba(230,249,255,.24));transform:translateY(-4px)}
#btc-ebene .btc-w{flex:0 1 auto;text-align:right;overflow-wrap:anywhere}
#btc-ebene .btc-lang{margin:2px 0 6px;font:12.5px/1.6 var(--mono,monospace)}
#btc-ebene .btc-lang .btc-k{display:block;max-width:none}
#btc-ebene .btc-ok{color:var(--ok-eis-hell,#9fe6ff)}
#btc-ebene .btc-rot,#btc-ebene .btc-z.rot .btc-k{color:var(--ok-rot,#ff5d5d)}
#btc-ebene .btc-leise{color:var(--ok-leise,rgba(230,249,255,.46));font-size:12.5px}
#btc-ebene .btc-mono{font:12.5px/1.6 var(--mono,monospace);overflow-wrap:anywhere;word-break:break-all}
#btc-ebene .btc-hinweis{border-left:1px solid var(--ok-eis,#3cc4f5);padding:6px 10px;color:var(--ok-leise,rgba(230,249,255,.46));margin:10px 0;font-size:13px}
#btc-ebene .btc-hinweis.rot{border-left-color:var(--ok-rot,#ff5d5d);color:#ffb3b3}
#btc-ebene .btc-info{margin:0;padding:0 0 0 2px;list-style:none;font-size:13px;color:var(--ok-leise,rgba(230,249,255,.46))}
#btc-ebene .btc-info li{position:relative;padding-left:14px;margin:6px 0}
#btc-ebene .btc-info li::before{content:"";position:absolute;left:0;top:.62em;width:5px;height:5px;background:var(--ok-eis,#3cc4f5)}
#btc-ebene .btc-info li.rot::before{background:var(--ok-rot,#ff5d5d)}
#btc-ebene .btc-info li.rot{color:#ffb3b3}
#btc-ebene .btc-knopf{display:block;width:100%;margin:12px 0 0;padding:14px 10px;border-radius:0;background:rgba(60,196,245,.06);border:1px solid var(--ok-eis,#3cc4f5);
 color:var(--ok-eis-hell,#9fe6ff);font:500 11.5px var(--mono,monospace);letter-spacing:.12em;text-transform:uppercase;box-shadow:0 0 18px -8px rgba(60,196,245,.55);text-align:center}
#btc-ebene .btc-knopf:active{background:rgba(60,196,245,.16)}
#btc-ebene .btc-knopf:disabled{opacity:.4}
#btc-ebene .btc-knopf.leise{background:none;border-color:var(--ok-linie,rgba(60,196,245,.32));color:var(--ok-weiss,#e6f9ff);box-shadow:none}
#btc-ebene .btc-knopf.rot{border-color:rgba(255,93,93,.75);color:#ffb3b3;background:rgba(255,93,93,.06);box-shadow:0 0 18px -8px rgba(255,93,93,.55)}
#btc-ebene .btc-reihe{display:flex;gap:8px}
#btc-ebene .btc-reihe > *{flex:1 1 0;min-width:0}
#btc-ebene .btc-klein{display:inline-block;width:auto;margin:8px 0 0;padding:8px 10px;border-radius:0;background:none;border:1px solid var(--ok-linie,rgba(60,196,245,.32));
 color:var(--ok-eis-hell,#9fe6ff);font:500 10.5px var(--mono,monospace);letter-spacing:.1em;text-transform:uppercase;box-shadow:none}
#btc-ebene .btc-wahl{padding:10px 4px;margin:8px 0 0;border-radius:0;background:none;border:1px solid var(--ok-linie,rgba(60,196,245,.32));color:var(--ok-weiss,#e6f9ff);
 font:500 11px/1.35 var(--mono,monospace);letter-spacing:.04em;box-shadow:none;text-align:center}
#btc-ebene .btc-wahl small{display:block;color:var(--ok-leise,rgba(230,249,255,.46));font-size:10px;letter-spacing:0;margin-top:2px}
#btc-ebene .btc-wahl.an{border-color:var(--ok-eis,#3cc4f5);background:rgba(60,196,245,.12);color:var(--ok-eis-hell,#9fe6ff);box-shadow:0 0 14px -6px rgba(60,196,245,.6)}
#btc-ebene label.btc-feld{display:block;margin:14px 0 0;font:11px var(--mono,monospace);letter-spacing:.06em;color:var(--ok-leise,rgba(230,249,255,.46));text-transform:uppercase}
#btc-ebene input.btc-ein{display:block;width:100%;box-sizing:border-box;margin:6px 0 0;padding:10px 2px;border:0;border-bottom:1px solid var(--ok-linie,rgba(60,196,245,.32));border-radius:0;
 background:none;color:var(--ok-weiss,#e6f9ff);font:15px/1.4 var(--mono,monospace);box-shadow:none;outline:none;min-height:0}
#btc-ebene input.btc-ein:focus{border-bottom-color:var(--ok-eis,#3cc4f5)}
#btc-ebene input.btc-ein:disabled{opacity:.5}
#btc-ebene .btc-qr{display:block;width:min(78vw,320px);height:auto;margin:14px auto 6px;image-rendering:pixelated;border:1px solid var(--ok-linie,rgba(60,196,245,.32))}
#btc-ebene .btc-film{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin:4px auto 2px;max-width:320px}
#btc-ebene .btc-film i{width:18px;height:3px;background:var(--ok-linie,rgba(60,196,245,.32))}
#btc-ebene .btc-film i.an{background:var(--ok-eis,#3cc4f5);box-shadow:0 0 6px var(--ok-eis,#3cc4f5)}
#btc-ebene .btc-mitte{text-align:center}
#btc-ebene .btc-meldung{min-height:1.2em;margin:10px 0 0;font-size:13px;color:var(--ok-leise,rgba(230,249,255,.46))}
#btc-ebene .btc-meldung.rot{color:var(--ok-rot,#ff5d5d)}
#btc-ebene .btc-verlauf .btc-z{border-bottom:1px solid rgba(60,196,245,.08);padding:3px 0}
#btc-ebene .tag-nacht{margin:6px auto 0;justify-content:center}`;

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); return e; };
  const knopf = (text, c, f) => { const b = el("button", "btc-knopf" + (c ? " " + c : ""), text); b.type = "button"; if (f) b.onclick = f; return b; };
  const zeile = (k, w, art) => {
    const z = el("div", "btc-z" + (art === 0 ? " rot" : "")); z.append(el("span", "btc-k", k), el("span", "btc-p"), el("span", "btc-w" + (art === 1 ? " btc-ok" : art === 0 ? " btc-rot" : ""), w));
    return z;
  };
  const zeileLang = (k, w) => { const z = el("div", "btc-lang"); z.append(el("span", "btc-k", k), el("span", "btc-mono", w)); return z; };
  const abschnitt = (t) => el("div", "btc-ab", t);
  function btc(sat) {
    const n = Math.abs(Math.round(Number(sat) || 0)), g = Math.floor(n / 1e8), r = String(n % 1e8).padStart(8, "0");
    return (sat < 0 ? "−" : "") + g.toLocaleString("de-DE") + "," + r;
  }
  const sats = (n) => Math.round(Number(n) || 0).toLocaleString("de-DE");
  function satAus(text, einheit) {
    const t = String(text || "").trim().replace(/\s/g, "");
    if (einheit === "sat") { const s = t.replace(/\./g, ""); return /^\d{1,16}$/.test(s) ? Number(s) : null; }
    const m = /^(\d{0,8})(?:[.,](\d{0,8}))?$/.exec(t);
    if (!m || (!m[1] && !m[2])) return null;
    return Number(m[1] || "0") * 1e8 + Number((m[2] || "").padEnd(8, "0"));
  }
  function bip21(text) {
    const t = String(text || "").trim();
    const m = /^bitcoin:([^?]*)(?:\?(.*))?$/i.exec(t);
    if (!m) return { adr: t, sat: null };
    let sat = null;
    for (const teil of (m[2] || "").split("&")) {
      const [k, v] = teil.split("=");
      if (k && k.toLowerCase() === "amount" && v) sat = satAus(decodeURIComponent(v), "btc");
    }
    return { adr: decodeURIComponent(m[1] || ""), sat };
  }
  async function kopieren(text) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch (x) { ok = false; }
    if (!ok) {
      const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
      try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
      t.remove();
    }
    return ok;
  }
  async function frage(titel, text, ja, warn) {
    const h = document.documentElement; h.classList.add("frage-ueber");
    try { return await bestaetigen(titel, text, ja, warn ? warnSymbol() : qrSymbol()); }
    finally { h.classList.remove("frage-ueber"); }
  }

  let kern = null, kernLaedt = null;
  let ebene = null, innen = null, unterzeile = null, meldungEl = null;
  let ansicht = "start", filmUhr = null, qrJetzt = null;
  let daten = null;
  let laedt = false, gebuehren = null, wegJetzt = null, ohneTorOk = false;
  let letzterAuftrag = null;
  let scanZweck = null;
  let sammlung = null;
  let entwurf = { an: "", betrag: "", einheit: "btc", alles: false, stufe: "normal" };

  const konto = () => { const k = lies(SPEICHER, null); return k && k.zpub && k.fp ? k : null; };
  function kernHolen() {
    if (kern) return Promise.resolve(kern);
    if (!kernLaedt) kernLaedt = import("./lib/btc/btc_kern.js").then((m) => { kern = m; return m; }, (x) => { kernLaedt = null; throw x; });
    return kernLaedt;
  }

  const appWarte = {};
  let appNr = 0;
  window.btcAntwort = function (nr, status, text) {
    const w = appWarte[nr]; if (!w) return;
    delete appWarte[nr]; clearTimeout(w.uhr); w.ok({ status: Number(status) || 0, text: String(text == null ? "" : text) });
  };
  function appAbruf(methode, pfad, koerper) {
    return new Promise((ok, nein) => {
      const nr = ++appNr;
      const uhr = setTimeout(() => { delete appWarte[nr]; nein(new Error("Keine Antwort über Tor (Zeit abgelaufen) – bitte nochmal versuchen.")); }, 120000);
      appWarte[nr] = { ok, uhr };
      let an = false;
      try { an = window.NotizenApp.btcAbruf(nr, methode, pfad, koerper || ""); } catch (x) { an = false; }
      if (!an) { clearTimeout(uhr); delete appWarte[nr]; nein(new Error("Die App hat die Anfrage abgelehnt.")); }
    });
  }
  async function browserAbruf(methode, pfad, koerper) {
    const ab = typeof AbortController === "function" ? new AbortController() : null;
    const uhr = ab ? setTimeout(() => ab.abort(), 45000) : 0;
    try {
      const o = { method: methode, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", mode: "cors" };
      if (ab) o.signal = ab.signal;
      if (koerper != null) { o.body = koerper; o.headers = { "Content-Type": "text/plain" }; }
      const r = await fetch(KLAR + pfad, o);
      return { status: r.status, text: await r.text() };
    } catch (x) {
      throw new Error("mempool.space nicht erreichbar – Verbindung prüfen.");
    } finally { clearTimeout(uhr); }
  }
  async function wegBestimmen() {
    if (window.NotizenApp) {
      wegJetzt = typeof window.NotizenApp.btcAbruf === "function" ? { art: "app", text: "über Tor · mempool-Onion" } : { art: "alt", text: "App-Update nötig" };
      return wegJetzt;
    }
    try { if (typeof torStandHolen === "function") await torStandHolen(true); } catch (x) {   }
    const tor = typeof torEcht === "function" && torEcht();
    wegJetzt = { art: "browser", tor, text: tor ? "über Tor · mempool.space" : "ohne Tor · mempool.space sieht deine IP-Adresse" };
    return wegJetzt;
  }
  async function netzFreigabe() {
    const w = await wegBestimmen();
    if (w.art === "alt") throw new Error(APP_ALT);
    if (w.art === "app" || w.tor || ohneTorOk) return true;
    const ja = await frage("Ohne Tor – deine IP-Adresse wird sichtbar",
      "Für Guthaben, Gebühren und das Absenden fragt OFFK3Y direkt bei mempool.space nach – nicht über den OFFK3Y-Server. " +
      "Ohne Tor sieht mempool.space dabei deine IP-Adresse zusammen mit deinen Bitcoin-Adressen. So lässt sich dein Guthaben dir zuordnen.\n\n" +
      "Besser: die OFFK3Y-App für Android (eingebautes Tor) oder Orbot.", "Trotzdem abfragen", true);
    if (ja) ohneTorOk = true;
    return !!ja;
  }
  async function abruf(methode, pfad, koerper) {
    const w = wegJetzt || await wegBestimmen();
    if (w.art === "alt") throw new Error(APP_ALT);
    const r = w.art === "app" ? await appAbruf(methode, pfad, koerper) : await browserAbruf(methode, pfad, koerper);
    if (r.status === 0) throw new Error("Über Tor nicht erreichbar" + (r.text ? " (" + r.text.slice(0, 120) + ")" : "") + " – bitte nochmal versuchen.");
    return r;
  }
  async function jsonHolen(pfad) {
    const r = await abruf("GET", pfad);
    if (r.status === 429) throw new Error("mempool bremst gerade (zu viele Anfragen) – in einer Minute nochmal versuchen.");
    if (r.status !== 200) throw new Error("mempool antwortet mit " + r.status + ".");
    try { return JSON.parse(r.text); } catch (x) { throw new Error("mempool hat unlesbar geantwortet."); }
  }
  async function nebeneinander(liste, f) {
    const aus = new Array(liste.length); let i = 0;
    const arbeiter = async () => { while (i < liste.length) { const j = i++; aus[j] = await f(liste[j], j); } };
    const a = []; for (let n = 0; n < Math.min(GLEICHZEITIG, liste.length); n++) a.push(arbeiter());
    await Promise.all(a);
    return aus;
  }

  async function kettePruefen(k, z, fortschritt, d) {
    const benutzt = []; let i = 0, leer = 0, hoechste = -1;
    while (leer < LUECKE && i < 2000) {
      const stapel = []; for (let n = 0; n < GLEICHZEITIG; n++) stapel.push(i + n);
      i += GLEICHZEITIG;
      const r = await nebeneinander(stapel, async (j) => {
        const adr = kern.adresse(z.zpub, k, j);
        const st = await jsonHolen("/api/address/" + adr);
        fortschritt();
        return { j, adr, st };
      });
      for (const x of r) {
        const c = (x.st && x.st.chain_stats) || {}, m = (x.st && x.st.mempool_stats) || {};
        d.eigene.set(x.adr, [k, x.j]);
        if ((c.tx_count || 0) + (m.tx_count || 0) > 0) {
          hoechste = x.j; leer = 0;
          benutzt.push({ k, i: x.j, adr: x.adr, bestaetigt: (c.funded_txo_sum || 0) - (c.spent_txo_sum || 0), offen: (m.funded_txo_sum || 0) - (m.spent_txo_sum || 0) });
        } else leer++;
      }
    }
    return { benutzt, naechste: hoechste + 1 };
  }
  async function aktualisieren() {
    const z = konto();
    if (!z || laedt) return;
    meldung("");
    let frei = false;
    try { frei = await netzFreigabe(); } catch (x) { meldung(x.message, true); zeichnen(); return; }
    if (!frei) { meldung("Nicht abgefragt – ohne deine Zustimmung geht nichts ins Netz.", true); return; }
    laedt = true; zeichnen();
    try {
      await kernHolen();
      const d = { eigene: new Map(), utxos: [], benutzt: [], guthaben: { bestaetigt: 0, offen: 0 }, naechsteE: 0, naechsteW: 0, zeit: 0, verlauf: null };
      let n = 0; const fs = () => { n++; meldung("Prüfe Adressen … " + n); };
      const e = await kettePruefen(0, z, fs, d), w = await kettePruefen(1, z, fs, d);
      d.benutzt = e.benutzt.concat(w.benutzt); d.naechsteE = e.naechste; d.naechsteW = w.naechste;
      for (const b of d.benutzt) { d.guthaben.bestaetigt += b.bestaetigt; d.guthaben.offen += b.offen; }
      const mitGeld = d.benutzt.filter((b) => b.bestaetigt + b.offen > 0 || b.offen !== 0);
      meldung("Lese Guthaben …");
      const listen = await nebeneinander(mitGeld, (b) => jsonHolen("/api/address/" + b.adr + "/utxo").then((l) => ({ b, l })));
      for (const x of listen) for (const u of Array.isArray(x.l) ? x.l : []) {
        if (!u || !/^[0-9a-f]{64}$/.test(u.txid) || !(u.value > 0)) continue;
        d.utxos.push({ txid: u.txid, vout: u.vout, wert: u.value, k: x.b.k, i: x.b.i, ok: !!(u.status && u.status.confirmed) });
      }
      d.zeit = Date.now();
      const jetzt = konto();
      if (!jetzt || jetzt.zpub !== z.zpub) return;
      daten = d;
      schreib(SPEICHER, Object.assign({}, jetzt, { stand: { e: d.naechsteE, w: d.naechsteW } }));
      meldung("");
    } catch (x) {
      meldung(String(x && x.message || x), true);
    } finally { laedt = false; if (ansicht === "start") zeichnen(); }
  }
  const ausgebbar = () => (daten ? daten.utxos.filter((u) => u.ok) : []);
  const summe = (l) => l.reduce((s, u) => s + u.wert, 0);

  async function verlaufLaden() {
    if (!daten || laedt) return;
    laedt = true; meldung("Lade Verlauf …");
    try {
      const txs = new Map();
      const l = await nebeneinander(daten.benutzt, (b) => jsonHolen("/api/address/" + b.adr + "/txs"));
      for (const liste of l) for (const t of Array.isArray(liste) ? liste : []) if (t && t.txid) txs.set(t.txid, t);
      const aus = [];
      for (const t of txs.values()) {
        let netto = 0;
        for (const v of t.vout || []) if (daten.eigene.has(v.scriptpubkey_address)) netto += v.value || 0;
        for (const v of t.vin || []) if (v.prevout && daten.eigene.has(v.prevout.scriptpubkey_address)) netto -= v.prevout.value || 0;
        aus.push({ txid: t.txid, netto, zeit: t.status && t.status.block_time ? t.status.block_time * 1000 : 0, ok: !!(t.status && t.status.confirmed) });
      }
      aus.sort((a, b) => (a.ok === b.ok ? b.zeit - a.zeit : a.ok ? 1 : -1));
      daten.verlauf = aus.slice(0, 30);
      meldung("");
    } catch (x) { meldung(String(x && x.message || x), true); }
    finally { laedt = false; zeichnen(); }
  }

  function qrMass(teile) {
    let v = 1;
    for (const t of teile) { const q = qrcode(0, "L"); q.addData(t, "Byte"); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); }
    return { typ: v, stufe: "L" };
  }
  function qrMalen(c, text, fest, immerTag) {
    let q = null;
    if (fest) { try { q = qrcode(fest.typ, fest.stufe); q.addData(text, "Byte"); q.make(); } catch (x) { q = null; } }
    for (const st of q ? [] : ["M", "L"]) { try { q = qrcode(0, st); q.addData(text, "Byte"); q.make(); break; } catch (x) { q = null; } }
    if (!q) return false;
    const n = q.getModuleCount(), rand = 4, px = Math.max(3, Math.floor(1100 / (n + 2 * rand)));
    c.width = c.height = (n + 2 * rand) * px;
    const g = c.getContext("2d"), tag = immerTag || typeof qrTag === "undefined" ? true : qrTag;
    g.fillStyle = tag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = tag ? "#000" : (typeof QR_NACHT === "string" ? QR_NACHT : "#5aa9c6");
    for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (q.isDark(r, s)) g.fillRect((s + rand) * px, (r + rand) * px, px, px);
    return true;
  }
  function teilen(praefix, inhalt) {
    if (inhalt.length <= TEIL_MAX) return [praefix + inhalt];
    const n = Math.ceil(inhalt.length / TEIL_MAX), l = Math.ceil(inhalt.length / n), aus = [];
    for (let i = 0; i < n; i++) aus.push(praefix + (i + 1) + "/" + n + ":" + inhalt.slice(i * l, (i + 1) * l));
    return aus;
  }
  function filmStopp() { clearInterval(filmUhr); filmUhr = null; qrJetzt = null; }
  function qrZeigen(box, teile, immerTag) {
    filmStopp();
    const c = el("canvas", "btc-qr"); c.setAttribute("aria-label", "QR-Code");
    const film = el("div", "btc-film" + (teile.length > 1 ? "" : " weg"));
    for (let i = 0; i < teile.length && teile.length > 1; i++) film.appendChild(el("i"));
    const fest = immerTag ? null : qrMass(teile);
    let i = 0;
    const schritt = () => {
      qrMalen(c, teile[i], fest, immerTag);
      film.querySelectorAll("i").forEach((x, j) => x.classList.toggle("an", j === i));
      qrJetzt.i = i; i = (i + 1) % teile.length;
    };
    qrJetzt = { c, teile, fest, i: 0, neu: () => qrMalen(c, teile[qrJetzt.i], fest, immerTag) };
    schritt();
    if (teile.length > 1) filmUhr = setInterval(schritt, FILM_TAKT);
    box.append(c, film);
    if (!immerTag) {
      const tn = el("div", "tag-nacht"); tn.setAttribute("role", "group"); tn.setAttribute("aria-label", "Tag oder Nacht");
      for (const [w, t] of [["1", "Tag"], ["0", "Nacht"]]) { const b = el("button", (w === "1") === (typeof qrTag === "undefined" || qrTag) ? "an" : "", t); b.type = "button"; b.dataset.tag = w; tn.appendChild(b); }
      box.appendChild(tn);
    }
    if (teile.length > 1) box.appendChild(el("p", "btc-leise btc-mitte", teile.length + " Teile – wechseln von selbst, einfach draufhalten"));
  }
  document.addEventListener("click", (e) => {
    if (qrJetzt && e.target.closest && e.target.closest("#btc-ebene .tag-nacht button")) setTimeout(() => { if (qrJetzt) qrJetzt.neu(); }, 0);
  });

  function scannen(zweck) {
    scanZweck = zweck; sammlung = null;
    filmStopp();
    ebene.classList.add("weg");
    try { nurKontakt = false; } catch (x) {   }
    zeigeBereich("scan");
    scanHerkunft = "btc";
    scanText(zweck === "konto" ? "Konto-Code vom OFFK3Y-Gerät vorhalten" : zweck === "tx" ? "Fertige Zahlung vom OFFK3Y-Gerät vorhalten" : "QR-Code der Empfänger-Adresse vorhalten");
  }
  function scanZurueck() {
    scanZweck = null; sammlung = null;
    try { zeigeBereich("chats"); } catch (x) {   }
    bauen(); ebene.classList.remove("weg"); zeichnen();
  }
  function teilSammeln(text, praefix, art) {
    const rest = text.slice(praefix.length);
    const m = /^(\d{1,3})\/(\d{1,3}):/.exec(rest);
    if (!m) return rest;
    const i = +m[1], n = +m[2];
    if (!(n >= 2 && n <= 200 && i >= 1 && i <= n)) return null;
    if (!sammlung || sammlung.art !== art || sammlung.n !== n) sammlung = { art, n, teile: {} };
    sammlung.teile[i] = rest.slice(m[0].length);
    const da = Object.keys(sammlung.teile).length;
    if (da < n) { try { scanText("Teil " + da + " von " + n + " gelesen – weiter draufhalten"); if (typeof schwerStart === "function") schwerStart(); } catch (x) {   } return null; }
    let ganz = ""; for (let j = 1; j <= n; j++) ganz += sammlung.teile[j];
    sammlung = null;
    return ganz;
  }
  async function gescannt(text) {
    let art = null, praefix = null;
    for (const a of ["konto", "psbt", "tx"]) if (text.indexOf(P[a]) === 0) { art = a; praefix = P[a]; }
    if (!art) { scanText("Unbekannter Bitcoin-Code – bitte OFFK3Y aktualisieren", "fehler"); return; }
    if (art === "psbt") { scanText("Das ist ein Zahlungsauftrag – den scannt das OFFK3Y-Gerät, nicht OFFK3Y", "fehler"); return; }
    if (scanZweck === "an") { scanText("Das ist keine Empfänger-Adresse", "fehler"); return; }
    const inhalt = teilSammeln(text, praefix, art);
    if (inhalt == null) return;
    const zweck = scanZweck;
    try { kameraStop(); } catch (x) {   }
    scanZweck = null;
    try { zeigeBereich("chats"); } catch (x) {   }
    bauen(); ebene.classList.remove("weg"); document.documentElement.classList.add("btc-offen");
    if (!zweck) { ansicht = "start"; zeichnen(); }
    if (art === "konto") await kontoVerbinden(praefix + inhalt);
    else await txPruefen(inhalt);
  }
  function andererCode(text) {
    if (!scanZweck) return false;
    if (scanZweck !== "an") { scanText(scanZweck === "konto" ? "Das ist kein Konto-Code" : "Das ist keine fertige Zahlung", "fehler"); return true; }
    const b = bip21(text);
    let adr = null;
    try { adr = kern ? kern.adressePruefen(b.adr) : null; } catch (x) { adr = null; }
    if (!adr) { scanText("Das ist keine gültige Bitcoin-Adresse", "fehler"); return true; }
    entwurf.an = adr;
    if (b.sat) { entwurf.betrag = entwurf.einheit === "sat" ? String(b.sat) : btc(b.sat); entwurf.alles = false; }
    try { kameraStop(); } catch (x) {   }
    scanZweck = null;
    try { zeigeBereich("chats"); } catch (x) {   }
    ebene.classList.remove("weg"); ansicht = "zahlung"; zeichnen();
    return true;
  }

  async function kontoVerbinden(text) {
    let k;
    try { await kernHolen(); k = kern.kontoLesen(text); }
    catch (x) { meldung(String(x && x.message || x), true); zeichnen(); return; }
    const alt = konto();
    if (alt && alt.zpub === k.zpub) { meldung("Diese Wallet ist schon verbunden."); zeichnen(); return; }
    const ja = await frage(alt ? "Andere Wallet verbinden?" : "Wallet verbinden?",
      "„" + k.name + "“ · Fingerabdruck " + k.fp + "\n\n" +
      "OFFK3Y bekommt nur den öffentlichen Konto-Schlüssel (zpub): Damit sieht es Guthaben und Adressen und kann Zahlungen vorbereiten – aber nie Geld bewegen. " +
      "Er bleibt nur auf diesem Handy, nie auf dem OFFK3Y-Server." + (alt ? "\n\nDie bisherige Wallet „" + alt.name + "“ wird hier getrennt (auf dem OFFK3Y-Gerät bleibt sie)." : ""),
      "Verbinden");
    if (!ja) { zeichnen(); return; }
    schreib(SPEICHER, { name: k.name, zpub: k.zpub, fp: k.fp, t: Date.now() });
    daten = null; letzterAuftrag = null; ansicht = "start";
    meldung("Wallet „" + k.name + "“ verbunden.");
    zeichnen();
    aktualisieren();
  }
  async function kontoTrennen() {
    const z = konto(); if (!z) return;
    const ja = await frage("Wallet trennen?", "„" + z.name + "“ wird von diesem Handy entfernt. Dein Geld und deine Wörter bleiben auf dem OFFK3Y-Gerät – du kannst die Wallet jederzeit wieder verbinden.", "Trennen", true);
    if (!ja) return;
    schreib(SPEICHER, null);
    try { localStorage.removeItem("bvk_" + SPEICHER); } catch (x) {   }
    daten = null; letzterAuftrag = null; ansicht = "start"; meldung("Wallet getrennt."); zeichnen();
  }

  async function gebuehrenHolen() {
    if (gebuehren && Date.now() - gebuehren.t < 120000) return gebuehren;
    const g = await jsonHolen("/api/v1/fees/recommended");
    const z = (x) => Math.max(1, Math.ceil(Number(x) || 1));
    gebuehren = { t: Date.now(), langsam: z(g.hourFee), normal: z(g.halfHourFee), schnell: z(g.fastestFee) };
    if (gebuehren.normal < gebuehren.langsam) gebuehren.normal = gebuehren.langsam;
    if (gebuehren.schnell < gebuehren.normal) gebuehren.schnell = gebuehren.normal;
    return gebuehren;
  }
  async function zahlungOeffnen() {
    if (!daten) { await aktualisieren(); if (!daten) return; }
    ansicht = "zahlung"; zeichnen();
    try { await gebuehrenHolen(); } catch (x) { meldung(String(x && x.message || x), true); }
    if (ansicht === "zahlung") zeichnen();
  }
  async function auftragBauen() {
    const z = konto(); if (!z || !daten) return;
    meldung("");
    let an;
    try { an = kern.adressePruefen(bip21(entwurf.an).adr); } catch (x) { meldung(x.message, true); return; }
    const betrag = entwurf.alles ? null : satAus(entwurf.betrag, entwurf.einheit);
    if (!entwurf.alles && !(betrag > 0)) { meldung("Bitte einen Betrag eingeben (z. B. 0,001 BTC oder 100000 sats).", true); return; }
    if (!gebuehren) { try { await gebuehrenHolen(); } catch (x) { meldung(String(x && x.message || x), true); return; } }
    const utxos = ausgebbar();
    if (!utxos.length) { meldung(daten.utxos.length ? "Dein Guthaben ist noch unbestätigt – ausgeben geht nach der ersten Bestätigung." : "Kein Guthaben vorhanden.", true); return; }
    let r;
    try {
      r = kern.zahlungBauen({ zpub: z.zpub, fp: z.fp, utxos, an, betrag, alles: entwurf.alles, satProVbyte: gebuehren[entwurf.stufe], wechselIndex: daten.naechsteW });
    } catch (x) { meldung(String(x && x.message || x), true); return; }
    if (teilen(P.psbt, r.psbt).length > 40) { meldung("Zu viele kleine Guthaben-Stücke für einen Auftrag – bitte einen kleineren Betrag senden.", true); return; }
    if (daten.eigene.has(an)) r.eigeneAdresse = true;
    letzterAuftrag = Object.assign(r, { t: Date.now(), stufe: entwurf.stufe });
    ansicht = "auftrag"; zeichnen();
  }

  let txJetzt = null;
  async function txPruefen(hex) {
    let t;
    try { await kernHolen(); t = kern.txLesen(hex); }
    catch (x) { meldung(String(x && x.message || x), true); ansicht = "start"; zeichnen(); return; }
    const eigen = (a) => !!a && ((daten && daten.eigene.has(a)) || (letzterAuftrag && a === letzterAuftrag.wechselAdresse));
    const fremd = t.aus.filter((a) => !eigen(a.adresse)), zurueck = t.aus.filter((a) => eigen(a.adresse));
    let rein = null;
    if (daten) {
      const m = new Map(daten.utxos.map((u) => [u.txid + ":" + u.vout, u.wert]));
      if (t.ein.every((e) => m.has(e))) rein = t.ein.reduce((s, e) => s + m.get(e), 0);
    }
    const raus = t.aus.reduce((s, a) => s + a.betrag, 0);
    const passt = !!letzterAuftrag && letzterAuftrag.eingaenge.length === t.ein.length && letzterAuftrag.eingaenge.every((e) => t.ein.indexOf(e) >= 0) &&
      fremd.length === 1 && fremd[0].adresse === letzterAuftrag.an && fremd[0].betrag === letzterAuftrag.gesendet;
    txJetzt = { t, fremd, zurueck, gebuehr: rein == null ? null : rein - raus, passt, gesendet: false };
    ansicht = "tx"; meldung(""); zeichnen();
  }
  async function absenden() {
    const x = txJetzt; if (!x || x.gesendet) return;
    const an = x.fremd.map((a) => (a.adresse || "unbekannt") + " · " + btc(a.betrag) + " BTC").join("\n");
    const ja = await frage("Zahlung endgültig absenden?",
      an + "\n\nBitcoin-Zahlungen lassen sich nicht zurückholen. Sobald sie im Netz ist, kann sie niemand mehr stoppen – auch OFFK3Y nicht.", "Absenden", true);
    if (!ja) return;
    let frei = false;
    try { frei = await netzFreigabe(); } catch (e) { meldung(e.message, true); return; }
    if (!frei) { meldung("Nicht gesendet – ohne deine Zustimmung geht nichts ins Netz.", true); return; }
    meldung("Wird gesendet …"); laedt = true; zeichnen();
    try {
      const r = await abruf("POST", "/api/tx", x.t.hex);
      const txt = String(r.text || "").trim();
      if (r.status !== 200) throw new Error("Nicht gesendet: " + (txt.slice(0, 220) || ("mempool antwortet mit " + r.status)));
      x.gesendet = true; x.txidNetz = /^[0-9a-f]{64}$/.test(txt) ? txt : x.t.txid;
      letzterAuftrag = null;
      ansicht = "fertig"; meldung("");
    } catch (e) { meldung(String(e && e.message || e), true); }
    finally { laedt = false; zeichnen(); }
  }

  function meldung(text, rot) {
    if (!meldungEl) meldungEl = el("p", "btc-meldung");
    meldungEl.textContent = text || ""; meldungEl.classList.toggle("rot", !!rot);
  }
  function infoListe() {
    const ul = el("ul", "btc-info");
    for (const [t, rot] of [
      ["Deine Seed-Wörter liegen nur auf dem OFFK3Y-Gerät (App „Krypto“). OFFK3Y hier auf dem Handy sieht sie nie.", 0],
      ["OFFK3Y kennt nur den öffentlichen Konto-Schlüssel: Es zeigt Guthaben und Adressen und bereitet Zahlungen vor.", 0],
      ["Unterschreiben kann nur das OFFK3Y-Gerät – ohne seine Unterschrift bewegt sich kein Satoshi.", 0],
      ["Guthaben und Absenden laufen direkt von diesem Handy zu mempool.space – nie über den OFFK3Y-Server.", 0],
      ["Bitcoin-Zahlungen lassen sich nicht zurückholen. Prüfe Adresse und Betrag immer auf dem OFFK3Y-Gerät, bevor du unterschreibst.", 1]]) {
      ul.appendChild(el("li", rot ? "rot" : "", t));
    }
    return ul;
  }
  function kopfSetzen() {
    const z = konto();
    unterzeile.textContent = z ? z.name + " · " + z.fp : "Keine Wallet verbunden";
  }
  function zeichnen() {
    if (!ebene) return;
    if (ansicht !== "auftrag") filmStopp();
    kopfSetzen();
    innen.textContent = "";
    const z = konto();
    if (!z && ansicht !== "fertig") ansicht = "start";
    if (ansicht === "start") startZeichnen(z);
    else if (ansicht === "zahlung") zahlungZeichnen(z);
    else if (ansicht === "auftrag") auftragZeichnen();
    else if (ansicht === "tx") txZeichnen();
    else if (ansicht === "fertig") fertigZeichnen();
  }
  function startZeichnen(z) {
    if (!z) {
      innen.appendChild(el("p", "", "Verbinde deine Bitcoin-Wallet vom OFFK3Y-Gerät. Dann siehst du hier Guthaben und Empfangs-Adresse und kannst Zahlungen vorbereiten."));
      innen.appendChild(el("div", "btc-hinweis", "Auf dem OFFK3Y-Gerät: App „Krypto“ öffnen, deine Wallet antippen, dann „Konto-Code für den Kurier“. Diesen Code scannst du hier."));
      innen.appendChild(knopf("Wallet vom OFFK3Y-Gerät verbinden", "", () => scannen("konto")));
      innen.appendChild(meldungEl);
      innen.appendChild(abschnitt("So funktioniert es"));
      innen.appendChild(infoListe());
      return;
    }
    const k = el("div", "btc-kasten");
    if (daten && daten.zeit) {
      const s = el("div", "btc-summe", btc(daten.guthaben.bestaetigt + daten.guthaben.offen)); s.appendChild(el("span", "", "BTC")); k.appendChild(s);
      k.appendChild(zeile("Bestätigt", btc(daten.guthaben.bestaetigt) + " BTC"));
      if (daten.guthaben.offen) k.appendChild(zeile("Unbestätigt", (daten.guthaben.offen > 0 ? "+" : "") + btc(daten.guthaben.offen) + " BTC"));
      k.appendChild(zeile("Stand", window.uhrzeitHM(new Date(daten.zeit)) + (window.SPRACHE === "en" ? "" : " Uhr")));
    } else {
      const s = el("div", "btc-summe", laedt ? "…" : "–"); s.appendChild(el("span", "", "BTC")); k.appendChild(s);
      k.appendChild(el("p", "btc-leise", laedt ? "Guthaben wird abgefragt …" : "Noch nicht abgefragt."));
    }
    if (wegJetzt) k.appendChild(zeile("Verbindung", wegJetzt.text, wegJetzt.art === "app" || wegJetzt.tor ? 1 : 0));
    innen.appendChild(k);
    const ak = knopf(laedt ? "Wird abgefragt …" : "Aktualisieren", "leise", aktualisieren); ak.disabled = laedt; innen.appendChild(ak);
    innen.appendChild(meldungEl);
    const r = el("div", "btc-reihe");
    const zb = knopf("Zahlung vorbereiten", "", zahlungOeffnen); zb.disabled = laedt;
    r.append(zb, knopf("Fertige Zahlung scannen", "", () => scannen("tx")));
    innen.appendChild(r);
    if (daten && daten.zeit) {
      innen.appendChild(abschnitt("Empfangen"));
      const adr = kern.adresse(z.zpub, 0, daten.naechsteE), box = el("div", "btc-mitte");
      qrZeigen(box, [adr], true);
      box.appendChild(el("p", "btc-mono", adr));
      const kp = el("button", "btc-klein", "Adresse kopieren"); kp.type = "button";
      kp.onclick = async () => { kp.textContent = (await kopieren(adr)) ? "Kopiert ✓" : "Kopieren ging nicht"; };
      box.appendChild(kp);
      box.appendChild(el("p", "btc-leise", "Adresse Nr. " + (daten.naechsteE + 1) + " – für jede Zahlung am besten eine neue. Nach dem ersten Eingang zeigt OFFK3Y die nächste."));
      innen.appendChild(box);
      innen.appendChild(abschnitt("Verlauf"));
      if (daten.verlauf) {
        const v = el("div", "btc-verlauf");
        if (!daten.verlauf.length) v.appendChild(el("p", "btc-leise", "Noch keine Zahlungen."));
        for (const t of daten.verlauf) {
          const d = t.ok && t.zeit ? new Date(t.zeit).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "unbestätigt";
          v.appendChild(zeile(d + " · " + t.txid.slice(0, 8) + "…", (t.netto > 0 ? "+" : "") + btc(t.netto) + " BTC", t.netto >= 0 ? 1 : null));
        }
        innen.appendChild(v);
      } else innen.appendChild(knopf("Verlauf laden", "leise", verlaufLaden));
    }
    innen.appendChild(abschnitt("Gut zu wissen"));
    innen.appendChild(infoListe());
    const tr = knopf("Wallet trennen", "leise", kontoTrennen); innen.appendChild(tr);
  }
  function zahlungZeichnen(z) {
    const frei = summe(ausgebbar());
    innen.appendChild(el("div", "btc-hinweis", "Ausgebbar: " + btc(frei) + " BTC" + (daten && daten.utxos.some((u) => !u.ok) ? " (Unbestätigtes erst nach der ersten Bestätigung)" : "")));
    const lan = el("label", "btc-feld", "Empfänger"); lan.htmlFor = "btc-an";
    const ian = el("input", "btc-ein"); ian.id = "btc-an"; ian.value = entwurf.an; ian.placeholder = "bc1q… oder bitcoin:…";
    ian.autocomplete = "off"; ian.setAttribute("autocapitalize", "off"); ian.setAttribute("autocorrect", "off"); ian.spellcheck = false;
    ian.oninput = () => {
      entwurf.an = ian.value;
      if (/^bitcoin:/i.test(ian.value.trim())) { const b = bip21(ian.value); entwurf.an = b.adr; ian.value = b.adr; if (b.sat) { entwurf.alles = false; entwurf.betrag = entwurf.einheit === "sat" ? String(b.sat) : btc(b.sat); ibt.value = entwurf.betrag; ibt.disabled = false; ab.classList.remove("an"); } }
    };
    const sc = el("button", "btc-klein", "QR scannen"); sc.type = "button"; sc.onclick = () => { entwurf.an = ian.value; entwurf.betrag = ibt.value; scannen("an"); };
    innen.append(lan, ian, sc);
    const lbt = el("label", "btc-feld", "Betrag"); lbt.htmlFor = "btc-betrag";
    const ibt = el("input", "btc-ein"); ibt.id = "btc-betrag"; ibt.inputMode = "decimal"; ibt.autocomplete = "off";
    ibt.placeholder = entwurf.einheit === "sat" ? "z. B. 100000" : "z. B. 0,001"; ibt.value = entwurf.alles ? "" : entwurf.betrag; ibt.disabled = entwurf.alles;
    ibt.oninput = () => { entwurf.betrag = ibt.value; };
    const r = el("div", "btc-reihe");
    const eb = el("button", "btc-wahl" + (entwurf.einheit === "btc" ? " an" : ""), "BTC"), es = el("button", "btc-wahl" + (entwurf.einheit === "sat" ? " an" : ""), "sats");
    const ab = el("button", "btc-wahl" + (entwurf.alles ? " an" : ""), "Alles senden");
    for (const b of [eb, es, ab]) b.type = "button";
    const einheit = (e) => {
      const s = satAus(ibt.value, entwurf.einheit);
      entwurf.einheit = e; if (s != null && !entwurf.alles) { entwurf.betrag = e === "sat" ? String(s) : btc(s); ibt.value = entwurf.betrag; }
      eb.classList.toggle("an", e === "btc"); es.classList.toggle("an", e === "sat"); ibt.placeholder = e === "sat" ? "z. B. 100000" : "z. B. 0,001";
    };
    eb.onclick = () => einheit("btc"); es.onclick = () => einheit("sat");
    ab.onclick = () => { entwurf.alles = !entwurf.alles; ab.classList.toggle("an", entwurf.alles); ibt.disabled = entwurf.alles; ibt.value = entwurf.alles ? "" : entwurf.betrag; };
    r.append(eb, es, ab);
    innen.append(lbt, ibt, r);
    innen.appendChild(el("label", "btc-feld", "Gebühr"));
    const g = el("div", "btc-reihe");
    for (const [st, name, zeit] of [["langsam", "Langsam", "~1 Std."], ["normal", "Normal", "~30 Min."], ["schnell", "Schnell", "~10 Min."]]) {
      const b = el("button", "btc-wahl" + (entwurf.stufe === st ? " an" : ""), name); b.type = "button";
      b.appendChild(el("small", "", gebuehren ? gebuehren[st] + " sat/vB · " + zeit : zeit));
      b.onclick = () => { entwurf.stufe = st; for (const x of g.children) x.classList.toggle("an", x === b); };
      g.appendChild(b);
    }
    innen.appendChild(g);
    if (!gebuehren) innen.appendChild(el("p", "btc-leise", "Gebühren werden abgefragt …"));
    innen.appendChild(meldungEl);
    innen.appendChild(knopf("Zahlungsauftrag erstellen", "", () => { entwurf.an = ian.value; if (!entwurf.alles) entwurf.betrag = ibt.value; auftragBauen(); }));
    innen.appendChild(knopf("Zurück", "leise", () => { ansicht = "start"; meldung(""); zeichnen(); }));
  }
  function auftragZeichnen() {
    const a = letzterAuftrag;
    if (!a) { ansicht = "start"; zeichnen(); return; }
    const k = el("div", "btc-kasten");
    k.appendChild(zeileLang("An", a.an));
    k.appendChild(zeile("Betrag", btc(a.gesendet) + " BTC"));
    k.appendChild(zeile("Gebühr", sats(a.gebuehr) + " sats (" + a.rate + " sat/vB)"));
    if (a.wechsel) k.appendChild(zeile("Wechselgeld zurück", btc(a.wechsel) + " BTC"));
    k.appendChild(zeile("Zusammen", btc(a.gesendet + a.gebuehr) + " BTC"));
    innen.appendChild(k);
    if (a.eigeneAdresse) innen.appendChild(el("div", "btc-hinweis", "Der Empfänger ist eine Adresse deiner eigenen Wallet."));
    innen.appendChild(abschnitt("Zahlungsauftrag"));
    innen.appendChild(el("p", "", "Jetzt mit dem OFFK3Y-Gerät scannen und dort unterschreiben."));
    innen.appendChild(el("p", "btc-leise", "Auf dem OFFK3Y-Gerät: App „Krypto“ → deine Wallet → „Zahlung unterschreiben“."));
    const box = el("div", "btc-mitte");
    qrZeigen(box, teilen(P.psbt, a.psbt));
    innen.appendChild(box);
    innen.appendChild(el("div", "btc-hinweis rot", "Prüfe auf dem OFFK3Y-Gerät Empfänger und Betrag, bevor du unterschreibst. Danach zeigt das Gerät die fertige Zahlung als Code."));
    innen.appendChild(meldungEl);
    innen.appendChild(knopf("Fertige Zahlung scannen", "", () => scannen("tx")));
    innen.appendChild(knopf("Zurück", "leise", () => { ansicht = "zahlung"; meldung(""); zeichnen(); }));
  }
  function txZeichnen() {
    const x = txJetzt;
    if (!x) { ansicht = "start"; zeichnen(); return; }
    innen.appendChild(el("p", "", "Fertige Zahlung vom OFFK3Y-Gerät – unterschrieben, noch NICHT gesendet."));
    const k = el("div", "btc-kasten");
    for (const a of x.fremd) { k.appendChild(zeileLang("Empfänger", a.adresse || "unbekannt")); k.appendChild(zeile("Betrag", btc(a.betrag) + " BTC")); }
    if (!x.fremd.length) k.appendChild(zeile("Empfänger", "nur eigene Adressen"));
    for (const a of x.zurueck) k.appendChild(zeile("Wechselgeld zurück", btc(a.betrag) + " BTC"));
    k.appendChild(zeile("Gebühr", x.gebuehr == null ? "unbekannt" : sats(x.gebuehr) + " sats"));
    k.appendChild(zeileLang("Zahlungs-ID", x.t.txid));
    innen.appendChild(k);
    innen.appendChild(el("div", "btc-hinweis" + (x.passt ? "" : " rot"), x.passt ? "✓ Passt genau zum vorbereiteten Zahlungsauftrag." :
      letzterAuftrag ? "Achtung: Diese Zahlung weicht vom zuletzt vorbereiteten Auftrag ab – Empfänger und Betrag genau prüfen!" :
        "Kein vorbereiteter Auftrag auf diesem Handy zum Vergleichen – Empfänger und Betrag genau prüfen."));
    innen.appendChild(meldungEl);
    const s = knopf(laedt ? "Wird gesendet …" : "Absenden", "rot", absenden); s.disabled = laedt; innen.appendChild(s);
    innen.appendChild(knopf("Abbrechen", "leise", () => { txJetzt = null; ansicht = "start"; meldung(""); zeichnen(); }));
  }
  function fertigZeichnen() {
    const x = txJetzt;
    const k = el("div", "btc-kasten btc-mitte");
    k.appendChild(el("div", "btc-summe", "Gesendet ✓"));
    k.appendChild(el("p", "btc-leise", "Die Zahlung ist im Bitcoin-Netz. Bestätigt wird sie, sobald ein Block sie aufnimmt."));
    if (x) {
      k.appendChild(el("p", "btc-mono", x.txidNetz || x.t.txid));
      const kp = el("button", "btc-klein", "Zahlungs-ID kopieren"); kp.type = "button";
      kp.onclick = async () => { kp.textContent = (await kopieren(x.txidNetz || x.t.txid)) ? "Kopiert ✓" : "Kopieren ging nicht"; };
      k.appendChild(kp);
    }
    innen.appendChild(k);
    innen.appendChild(knopf("Fertig", "", () => { txJetzt = null; ansicht = "start"; zeichnen(); aktualisieren(); }));
  }

  function bauen() {
    if (ebene) return;
    const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
    ebene = el("div", "weg"); ebene.id = "btc-ebene"; ebene.setAttribute("role", "dialog"); ebene.setAttribute("aria-modal", "true"); ebene.setAttribute("aria-label", "Bitcoin");
    const kopf = el("div", "btc-kopf"), l = el("div");
    unterzeile = el("small");
    l.append(el("b", "", "Bitcoin"), unterzeile);
    const x = el("button", "btc-zu", "✕"); x.type = "button"; x.setAttribute("aria-label", "Schließen"); x.onclick = zu;
    kopf.append(l, x);
    innen = el("div", "btc-innen");
    ebene.append(kopf, innen);
    document.body.appendChild(ebene);
    meldung("");
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ebene && !ebene.classList.contains("weg")) zu(); });
  }
  function oeffnen() {
    bauen();
    ansicht = "start"; meldung("");
    ebene.classList.remove("weg"); document.documentElement.classList.add("btc-offen");
    zeichnen();
    if (konto()) {
      kernHolen().then(() => { if (!daten && !laedt) aktualisieren(); else zeichnen(); }).catch(() => meldung("Bitcoin-Bausteine ließen sich nicht laden – Verbindung prüfen.", true));
    } else kernHolen().catch(() => {   });
  }
  function zu() {
    filmStopp(); scanZweck = null; sammlung = null;
    if (ebene) ebene.classList.add("weg");
    document.documentElement.classList.remove("btc-offen");
    try { menueOeffnen(); } catch (x) {   }
  }

  function vergessen() {
    filmStopp(); scanZweck = null; sammlung = null;
    daten = null; letzterAuftrag = null; txJetzt = null; gebuehren = null; ohneTorOk = false;
    entwurf = { an: "", betrag: "", einheit: "btc", alles: false, stufe: "normal" }; ansicht = "start";
    if (ebene) { ebene.classList.add("weg"); innen.textContent = ""; }
    document.documentElement.classList.remove("btc-offen");
  }

  window.btcBereich = { oeffnen, gescannt, andererCode, scanZurueck, vergessen, wartetAufAdresse: () => scanZweck === "an",
    _test: { satAus, btc, bip21, teilen, teilSammeln: (t, p, a) => teilSammeln(t, p, a), kernHolen, auftrag: () => letzterAuftrag, tx: () => txJetzt, ansicht: () => ansicht } };
})();
