"use strict";
(function () {
  let startFehler = false, startEntschieden = false, startAbgemeldet = false, sperreDa = false;
  window.addEventListener("error", (e) => {
    if (startEntschieden) return;
    const z = e && e.target;
    if (z && z !== window) { if (z.tagName === "SCRIPT") startFehler = true; return; }
    if (!sperreDa) startFehler = true;
  }, true);
  const NAME = (document.documentElement.getAttribute("data-app") || "codes").replace(/[^a-z0-9-]/g, "");
  const T = (t) => (window.spT ? window.spT(t) : t);
  const DB = "offk3y-lader";
  const DB_HOCH = "offk3y-lader-hoch";
  function idb(n) {
    return new Promise((ok, nein) => {
      const r = indexedDB.open(n || DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
    });
  }
  async function lies(k, n) { const d = await idb(n); try { return await new Promise((ok) => { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); } finally { d.close(); } }
  async function schreib(k, v, n) { const d = await idb(n); try { await new Promise((ok, nein) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); }); } finally { d.close(); } }

  let stand = null;
  async function standHolen() {
    if (stand) return stand;
    try { const r = await fetch("__version", { cache: "no-store" }); if (r.ok) stand = await r.json(); } catch (x) { stand = null; }
    if (!stand || typeof stand.eingebaut !== "number") stand = { eingebaut: 0, update: 0, laeuft: 0 };
    try {
      const h = +(await lies("hoechste", DB_HOCH)) || 0; if (h > (+stand.hoechste || 0)) stand.hoechste = h;
      if (typeof stand.geloescht !== "boolean") stand.geloescht = !!(await lies("geloescht", DB_HOCH));
    } catch (x) {   }
    stand.hoechste = Math.max(+stand.hoechste || 0, laufend(stand));
    return stand;
  }
  const laufend = (s) => Math.max(s.eingebaut || 0, s.laeuft || 0);
  const zuAltPruefen = (v, s) => (v <= laufend(s) || v < (+s.hoechste || 0));
  const zuAlt = (v, s) => (v <= laufend(s) ? T("Diese Version ist schon installiert.")
    : T("Diese Version ist älter als die schon installierte – NICHT übernommen. Bitte am Medion ein neueres Update bauen."));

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

  const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  const hex = (u) => Array.from(u, (x) => (x < 16 ? "0" : "") + x.toString(16)).join("");
  function vonB64u(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u;
  }
  const passtNicht = () => T("Dieses Update passt nicht zu deiner Version – bitte am Medion das Voll-Update für diese App nehmen.");
  async function eigeneDatei(p, s) {
    try { const u = await lies("update"); if (u && u.v === s.laeuft && u.dateien && u.dateien[p]) return new Uint8Array(u.dateien[p]); } catch (x) {   }
    try { const r = await caches.match(p, { ignoreSearch: true }); if (r) return new Uint8Array(await r.arrayBuffer()); } catch (x) {   }
    return null;
  }
  async function paketPruefen(roh) {
    if (!window.OFFK3Y_SIEGEL) throw T("Diese App kann noch keine Updates annehmen – sie muss einmal neu vom Medion geladen werden.");
    const marke = roh.length >= 8 ? String.fromCharCode(roh[0], roh[1], roh[2], roh[3]) : "";
    if (marke !== "BVA1" || roh.length < 8 + 2 + 64) throw T("Das ist kein App-Update.");
    const koerper = roh.subarray(0, roh.length - 64), sig = roh.subarray(roh.length - 64);
    const pub = await crypto.subtle.importKey("raw", vonB64u(window.OFFK3Y_SIEGEL), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, koerper)) throw T("Dieses Update ist nicht echt – es wurde NICHT übernommen.");
    const jl = ((roh[4] << 24) | (roh[5] << 16) | (roh[6] << 8) | roh[7]) >>> 0;
    if (8 + jl > koerper.length) throw T("Das ist kein App-Update.");
    let k;
    try { k = JSON.parse(new TextDecoder().decode(roh.subarray(8, 8 + jl))); } catch (x) { throw T("Das ist kein App-Update."); }
    if (!k || k.app !== NAME || !Array.isArray(k.d) || !(+k.v > 0)) throw T("Dieser Film ist für eine andere App.");
    const s = await standHolen();
    if (zuAltPruefen(+k.v, s)) throw zuAlt(+k.v, s);
    let p = 8 + jl; const dateien = {};
    for (const e of k.d) {
      if (!e || typeof e.p !== "string" || !/^[a-z0-9_./-]+$/i.test(e.p) || e.p.indexOf("..") >= 0 || e.p === "sw.js") throw T("Das ist kein App-Update.");
      let d;
      if (+e.g > 0) {
        if (p + e.g > koerper.length) throw T("Update unvollständig – bitte den Film nochmal scannen.");
        d = inflieren(koerper.subarray(p, p + e.g), +e.s); p += +e.g;
      } else {
        d = await eigeneDatei(e.p, s);
        if (!d) throw passtNicht();
      }
      if (d.length !== +e.s || hex(await sha256(d)) !== e.h) throw (+e.g > 0 ? T("Update unvollständig – bitte den Film nochmal scannen.") : passtNicht());
      dateien[e.p] = d.buffer.byteLength === d.length ? d.buffer : d.slice().buffer;
    }
    if (p !== koerper.length) throw T("Update unvollständig – bitte den Film nochmal scannen.");
    return { v: +k.v, dateien };
  }

  let sammlung = null, fertig = false;
  async function teil(text, melden) {
    const m = /^QRF\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/.exec(String(text || "").trim());
    if (!m || fertig) return;
    const id = m[1], nr = +m[2], anzahl = +m[3];
    if (!sammlung || sammlung.id !== id) sammlung = { id, anzahl, teile: new Map() };
    sammlung.teile.set(nr, m[4]);
    let kopf = null;
    try { kopf = sammlung.teile.has(0) ? JSON.parse(sammlung.teile.get(0)) : null; } catch (x) { kopf = null; }
    if (kopf && kopf.art !== "app") { melden(T("Das ist kein App-Update-Film."), true); return; }
    if (kopf && kopf.app !== NAME) { melden(T("Dieser Film ist für eine andere App."), true); return; }
    if (kopf) { const s0 = await standHolen(); if (zuAltPruefen(+kopf.v, s0)) { melden(zuAlt(+kopf.v, s0), true); return; } }
    melden(T("Update:") + " " + sammlung.teile.size + " / " + anzahl);
    if (sammlung.teile.size < anzahl || !kopf) return;
    fertig = true;
    const s = sammlung; sammlung = null;
    try {
      let t64 = ""; for (let i = 1; i < s.anzahl; i++) t64 += s.teile.get(i);
      const roh = vonB64u(t64);
      if (roh.length !== kopf.bytes || hex(await sha256(roh)) !== kopf.sha) throw T("Update unvollständig – bitte den Film nochmal scannen.");
      melden(T("Update vollständig – wird geprüft …"));
      const u = await paketPruefen(roh);
      await schreib("update", { v: u.v, dateien: u.dateien, zeit: Date.now() });
      await schreib("status", { v: u.v, ok: false, versuche: 0 });
      await schreib("hoechste", Math.max(u.v, +(await lies("hoechste", DB_HOCH)) || 0), DB_HOCH);
      await schreib("geloescht", false, DB_HOCH);
      melden(T("Neue Version installiert ✓ – die App startet neu"));
      setTimeout(() => location.reload(), 2000);
      return true;
    } catch (x) {
      fertig = false;
      melden(typeof x === "string" ? x : T("Update unvollständig – bitte den Film nochmal scannen."), true);
    }
  }

  function jsqrLaden() {
    if (window.jsQR) return Promise.resolve();
    return new Promise((ok) => { const s = document.createElement("script"); s.src = "lib/jsQR.js"; s.onload = () => ok(); s.onerror = () => ok(); document.head.appendChild(s); });
  }
  let strom = null, lauf = 0;
  function zu() {
    lauf++;
    try { if (strom) strom.getTracks().forEach((t) => t.stop()); } catch (x) {   }
    strom = null;
    const e = document.getElementById("ld-scan"); if (e) e.remove();
  }
  async function scannen() {
    zu(); fertig = false; sammlung = null;
    const w = document.createElement("div"); w.id = "ld-scan";
    w.innerHTML = '<video playsinline muted></video><p class="ld-text"></p><button type="button" class="ld-zu"></button>';
    w.querySelector(".ld-zu").textContent = T("Abbrechen");
    document.body.appendChild(w);
    const v = w.querySelector("video"), txt = w.querySelector(".ld-text");
    const melden = (t, rot) => { txt.textContent = t; txt.className = "ld-text" + (rot ? " rot" : ""); };
    w.querySelector(".ld-zu").onclick = zu;
    melden(T("Kamera auf den App-Update-Film am Medion halten."));
    await jsqrLaden();
    try { strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false }); }
    catch (x) { melden(T("Kamera nicht erlaubt. Einstellungen → Apps → Safari → Kamera → „Erlauben“."), true); return; }
    v.srcObject = strom; try { await v.play(); } catch (x) {   }
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), meins = ++lauf;
    const schritt = async () => {
      if (meins !== lauf) return;
      if (v.videoWidth && window.jsQR) {
        const f = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * f); c.height = Math.round(v.videoHeight * f);
        g.drawImage(v, 0, 0, c.width, c.height);
        let r = null; try { r = window.jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" }); } catch (x) { r = null; }
        if (r && r.data && await teil(r.data, melden) === true) { try { strom.getTracks().forEach((t) => t.stop()); } catch (x) {   } return; }
      }
      setTimeout(schritt, 40);
    };
    schritt();
  }

  window.OKLader = {
    zeileHtml: () => '<button class="m-zeile" id="ld-zeile" type="button"><span>' + T("Update einspielen") + '<br><span class="leise klein" id="ld-version">' + T("Version") + ' …</span></span><span class="leise">›</span></button>',
    verbinden: (blatt, schliessen) => {
      const z = blatt && blatt.querySelector("#ld-zeile"); if (!z) return;
      standHolen().then((s) => {
        const e = blatt.querySelector("#ld-version"); if (!e) return;
        e.textContent = T("Version") + " " + (laufend(s) || "–") + (s.laeuft > s.eingebaut ? " · " + T("per Film") : "");
        if (rueckfallText(s)) { e.textContent += " · " + T("ÄLTERE Version läuft") + " (" + T("höchste") + " " + s.hoechste + ")"; e.style.color = "#ff8a80"; }
      });
      z.addEventListener("click", () => { if (schliessen) schliessen(); scannen(); });
    },
    stand: standHolen,
  };

  window.OKLader.startOk = () => {
    sperreDa = true;
    if (startAbgemeldet) return;
    startAbgemeldet = true;
    let erledigt = false;
    const pruefen = async () => {
      if (erledigt) return;
      erledigt = true; startEntschieden = true;
      if (startFehler) return;
      try {
        const s = await standHolen();
        if (s.laeuft && s.laeuft > s.eingebaut) {
          const st = (await lies("status")) || {};
          if (st.v !== s.laeuft || !st.ok) await schreib("status", { v: s.laeuft, ok: true, versuche: 0 });
        }
      } catch (x) {   }
    };
    if (document.readyState === "complete") pruefen();
    else { window.addEventListener("load", pruefen); setTimeout(pruefen, 5000); }
  };
  window.OKLader.startFehler = () => {
    startFehler = true;
    if (!startEntschieden) return;
    standHolen().then(async (s) => {
      if (!s.laeuft || s.laeuft <= s.eingebaut) return;
      const st = (await lies("status")) || {};
      if (st.v === s.laeuft && st.ok) await schreib("status", { v: s.laeuft, ok: false, versuche: 1 });
    }).catch(() => {   });
  };
  function startAbgebrochen() {
    if (startAbgemeldet || startEntschieden || startFehler) return;
    let lauf = 0; try { lauf = performance.now(); } catch (x) { lauf = 0; }
    if (!(lauf > 0 && lauf < 3000)) return;
    startEntschieden = true;
    standHolen().then(async (s) => {
      if (!s.laeuft || s.laeuft <= s.eingebaut) return;
      const st = (await lies("status")) || {};
      if (st.v === s.laeuft && !st.ok && (st.versuche || 0) > 0) await schreib("status", { v: st.v, ok: false, versuche: st.versuche - 1 });
    }).catch(() => {   });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) startAbgebrochen(); });
  window.addEventListener("pagehide", startAbgebrochen);

  function rueckfallText(s) {
    if (!s || !(+s.hoechste > laufend(s)) || (s.geloescht && !(+s.rueckfall))) return "";
    return T("Achtung: Diese App läuft wieder in einer ÄLTEREN Version.") + " " + T("Version") + " " + laufend(s) + " · " + T("höchste") + " " + s.hoechste +
      (+s.rueckfall ? " · " + T("Update") + " " + s.rueckfall + " " + T("ist nicht sauber gestartet.") : "") + "\n" +
      T("Bitte am Medion ein NEUERES Update für diese App bauen und einspielen. Ältere Updates nimmt die App nicht mehr an.");
  }
  let hinweisGezeigt = false;
  window.OKLader.hinweis = () => {
    if (hinweisGezeigt) return;
    hinweisGezeigt = true;
    standHolen().then((s) => {
      const t = rueckfallText(s); if (!t || document.getElementById("ld-rueckfall")) return;
      const w = document.createElement("div"); w.id = "ld-rueckfall";
      w.innerHTML = '<p class="ld-text rot"></p><button type="button" class="ld-zu"></button>';
      w.querySelector(".ld-text").textContent = t;
      w.querySelector(".ld-zu").textContent = T("Verstanden");
      w.querySelector(".ld-zu").onclick = () => w.remove();
      w.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
      document.body.appendChild(w);
    }, () => {   });
  };

  const stil = document.createElement("style");
  stil.textContent = "#ld-scan{position:fixed;inset:0;z-index:99999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px}" +
    "#ld-scan video{width:min(88vw,420px);aspect-ratio:1;object-fit:cover;border:1px solid #f2b53a;border-radius:14px}" +
    "#ld-scan .ld-text{margin:0;max-width:420px;color:#ffe49a;font:600 15px/1.4 system-ui,sans-serif;text-align:center}#ld-scan .ld-text.rot{color:#ffb4aa}" +
    "#ld-scan .ld-zu{padding:12px 28px;border:1px solid #f2b53a;border-radius:999px;background:transparent;color:#ffe49a;font:600 14px system-ui,sans-serif}" +
    "#ld-rueckfall{position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px}" +
    "#ld-rueckfall .ld-text{margin:0;max-width:420px;color:#ffb4aa;font:600 15px/1.45 system-ui,sans-serif;text-align:center;white-space:pre-line}" +
    "#ld-rueckfall .ld-zu{padding:12px 28px;border:1px solid #f2b53a;border-radius:999px;background:transparent;color:#ffe49a;font:600 14px system-ui,sans-serif}";
  document.head.appendChild(stil);
})();
