(function () {
  "use strict";
  const ECDH = { name: "ECDH", namedCurve: "P-256" }, te = new TextEncoder(), td = new TextDecoder();
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  async function pruefzahl(pub) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("OKSHK|" + pub)));
    const x = [...h.subarray(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    return x.slice(0, 4) + "-" + x.slice(4);
  }
  async function schluessel() {
    if (!kZugang || !tresor || !tresor.shop) return null;
    return auspackenJson(kZugang, tresor.shop);
  }
  const esc = (x) => String(x == null ? "" : x).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
  const CV = "OFFK3Y-CENTER-VERBINDEN1:", CP = "OFFK3Y-CENTER1:", CAAD = "OFFK3Y-CENTER1|";
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const hexVon = (u8) => Array.from(u8, (b) => ("0" + b.toString(16)).slice(-2)).join("");
  async function center() { return kZugang && tresor && tresor.center ? auspackenJson(kZugang, tresor.center) : null; }
  function kopieren(textJetzt) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(textJetzt).then(() => true, () => altKopieren(textJetzt)); } catch (x) {   }
    return Promise.resolve(altKopieren(textJetzt));
  }
  function altKopieren(tx) {
    const f = document.createElement("textarea"); f.value = tx; f.setAttribute("readonly", ""); f.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(f); f.select(); f.setSelectionRange(0, tx.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
    document.body.removeChild(f); return ok;
  }
  let fenster = null;
  function fensterZu() { if (fenster) { fenster.remove(); fenster = null; } document.body.classList.remove("shop-lesen"); }
  function fensterAuf(titel, html) {
    fensterZu();
    fenster = document.createElement("div"); fenster.id = "shop-fenster";
    fenster.innerHTML = '<div class="sf-kopf"><b></b><button type="button" class="sf-zu" aria-label="Schließen">×</button></div><div class="sf-inhalt">' + html + "</div>";
    fenster.querySelector(".sf-kopf b").textContent = titel;
    fenster.querySelector(".sf-zu").onclick = fensterZu;
    document.body.appendChild(fenster); document.body.classList.add("shop-lesen");
    return fenster;
  }
  async function verbinden() {
    const f = fensterAuf("Mit dem Center verbinden", '<p class="sf-leise">Im <b>OFFK3Y Center</b>: Menü → „Mit OFFK3Y verbinden“ – das kopiert den Schlüssel. Hier lange ins Feld drücken → <b>Einsetzen</b>.</p>' +
      '<textarea class="sf-feld" rows="4" spellcheck="false" autocapitalize="off" placeholder="Hier einsetzen"></textarea><p class="sf-meldung"></p>' +
      '<button type="button" class="sf-knopf voll">Verbinden</button><button type="button" class="sf-knopf">Abbrechen</button>');
    const [ja, nein] = f.querySelectorAll(".sf-knopf");
    const leeren = () => { try { if (typeof systemAblageLeeren === "function") systemAblageLeeren(); } catch (x) {   } };
    f.querySelector(".sf-feld").addEventListener("paste", (e) => {
      let t = "";
      try { t = e.clipboardData ? e.clipboardData.getData("text/plain") || e.clipboardData.getData("text") : ""; } catch (x) { t = ""; }
      if (String(t || "").trim()) { e.preventDefault(); e.target.value = String(t).trim(); }
      leeren();
    });
    nein.onclick = () => { leeren(); fensterZu(); };
    ja.onclick = async () => {
      leeren();
      const roh = f.querySelector(".sf-feld").value.replace(/\s+/g, ""), m = f.querySelector(".sf-meldung");
      const kern = roh.toUpperCase().startsWith(CV) ? roh.slice(CV.length) : roh.indexOf(":") >= 0 ? roh.slice(roh.lastIndexOf(":") + 1) : roh;
      let v = null;
      try { v = JSON.parse(td.decode(unb64(kern))); } catch (x) { v = null; }
      let ok = false; try { ok = !!v && /^[0-9a-f]{16}$/.test(String(v.a)) && unb64(String(v.k || "")).length === 32; } catch (x) { ok = false; }
      if (!ok) { m.textContent = roh.toUpperCase().startsWith(CP) ? "Das ist eine Anfrage, kein Schlüssel – den Schlüssel kopiert das Center unter • • • → „Mit OFFK3Y verbinden“." : "Das ist kein Center-Schlüssel – im Center • • • → „Mit OFFK3Y verbinden“ tippen und hier nochmal einsetzen."; return; }
      tresor.center = await einpackenJson(kZugang, { a: v.a, k: v.k, zeit: Date.now() });
      await tresorSchreiben(tresor);
      fensterZu(); hinweisFenster("Center verbunden", "Ab jetzt kannst du die Admin-Schlüssel ans Center übergeben (Admin-Fenster).", "ok");
    };
  }
  const CA = "OFFK3Y-CENTER-ADMIN1:", CAAD2 = "OFFK3Y-CENTER-ADMIN1|";
  async function sperrSchluessel() { return kZugang && tresor && tresor.sperr ? auspackenJson(kZugang, tresor.sperr) : null; }
  async function sperrPruefzahl(pub) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("OKSHS|" + pub)));
    const x = [...h.subarray(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    return x.slice(0, 4) + "-" + x.slice(4);
  }
  async function uebergabePaket() {
    const c = await center(), shop = await schluessel(false), sperr = await sperrSchluessel();
    if (!c || (!shop && !sperr)) return null;
    const k = await crypto.subtle.importKey("raw", unb64(c.k), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(CAAD2 + c.a) }, k, te.encode(JSON.stringify({ v: 1, shop, sperr }))));
    const alles = new Uint8Array(12 + ct.length); alles.set(iv); alles.set(ct, 12);
    return { text: CA + c.a + "." + b64(alles), shop: shop ? await pruefzahl(shop.pub) : "", sperr: sperr ? await sperrPruefzahl(sperr.pub) : "" };
  }
  async function imCodecLoeschen(p) {
    if (!await warnen("Admin-Schlüssel im Codec löschen?", "Nur, wenn das Center gerade „Übernommen ✓“ gezeigt hat – mit denselben Prüfzahlen: Lese-Schlüssel " + (p.shop || "–") +
      ", Sperr-Schlüssel " + (p.sperr || "–") + ". Danach liest nur noch das Center Anfragen und Status.", "Löschen")) return;
    delete tresor.shop; delete tresor.sperr;
    await tresorSchreiben(tresor);
    protokoll("Admin-Schluessel im Codec geloescht (liegen im Center)");
    fensterZu(); hinweisFenster("Gelöscht", "Die Admin-Schlüssel liegen jetzt nur noch im OFFK3Y Center.", "ok");
  }
  function imCenter() {
    try { kameraStop(); } catch (x) {   }
    hinweisFenster("Das liest das Center", "Anfragen und Status liest jetzt dein OFFK3Y Center: Center öffnen → unten rechts + → diesen Code scannen.");
  }
  const stil = document.createElement("style");
  stil.textContent = "#m-shop-postfach,#m-center-verbinden,#m-sperren{display:block;margin:10px 0 6px}" +
    "#shop-fenster{position:fixed;top:0;right:0;bottom:0;left:0;z-index:200;background:#000;color:#f1ead8;display:flex;flex-direction:column;" +
    "padding:calc(env(safe-area-inset-top,0px) + 6px) 16px calc(env(safe-area-inset-bottom,0px) + 16px);box-sizing:border-box;font:300 15px/1.45 -apple-system,'Segoe UI',sans-serif}" +
    "#shop-fenster .sf-kopf{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(207,157,68,.35);padding:8px 0}" +
    "#shop-fenster .sf-kopf b{font:600 12px ui-monospace,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#ecc983}" +
    "#shop-fenster .sf-zu{background:none;border:0;color:#ecc983;font-size:30px;line-height:1;width:44px;height:44px}" +
    "#shop-fenster .sf-inhalt{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;padding-top:12px}" +
    "#shop-fenster .sf-text{white-space:pre-line;word-break:break-word;margin:0 0 18px;color:#fff}" +
    "#shop-fenster .sf-knopf{display:block;width:100%;margin:10px 0 0;padding:13px;border:1px solid rgba(207,157,68,.6);background:none;color:#ecc983;font:500 12px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase}" +
    "#shop-fenster .sf-knopf.voll{background:rgba(207,157,68,.14)}#shop-fenster .sf-leise{color:#9a937f;font-size:13px;margin:14px 0 0}" +
    "#shop-fenster .sf-feld{width:100%;box-sizing:border-box;background:#000;color:#fff;border:1px solid rgba(207,157,68,.45);padding:10px;font:14px ui-monospace,Menlo,monospace}" +
    "#shop-fenster .sf-meldung{color:#ff7b6e;min-height:1.2em;margin:6px 0 0}" +
    "#shop-fenster .sf-geraet{border-bottom:1px solid rgba(207,157,68,.2);padding:10px 0}#shop-fenster .sf-rot{color:#ff7b6e}#shop-fenster .sf-ok{color:#ecc983}" +
    "#shop-fenster .sf-knopf.sf-klein{display:inline-block;width:auto;padding:8px 12px;margin-top:8px}" +
    "#shop-fenster .sf-h{font:600 12px ui-monospace,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#ecc983;margin:22px 0 4px}" +
    "#shop-fenster .sf-knopf:disabled{opacity:.5}";
  document.head.appendChild(stil);
  const ADMIN_TAGE = 7;
  async function adminGescannt(text) {
    try { kameraStop(); } catch (x) {   }
    if (!kZugang || !tresor) return;
    const m = /^OKADM1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(text).trim());
    let d = null, sig = null;
    try { if (m) { d = vonB64u(m[1]); sig = vonB64u(m[2]); } } catch (x) { d = null; }
    if (!d || d.length !== 12 || !sig || sig.length !== 64) { hinweisFenster("Admin-Code beschädigt", "Bitte den Admin-Code in der Werkstatt nochmal zeigen lassen und neu scannen."); return; }
    let echt = false;
    try {
      const pub = await crypto.subtle.importKey("raw", vonB64u(SERVER.siegel), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      echt = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, kette(te.encode("OKADM1"), d));
    } catch (x) { echt = false; }
    if (!echt) { protokoll("Admin-Code abgelehnt (Unterschrift)"); hinweisFenster("Admin-Code ungültig", "Dieser Admin-Code ist nicht von deiner Werkstatt – nichts geöffnet."); return; }
    const kt = tresor.kette;
    if (!kt || !kt.gid || String(kt.gid).toLowerCase() !== hexVon(d.subarray(0, 8))) {
      protokoll("Admin-Code abgelehnt (anderes Geraet)");
      hinweisFenster("Falsches Gerät", "Dieser Admin-Code gehört zu einem anderen OFFK3Y-Gerät. In der Werkstatt beim richtigen Gerät „Admin-Code zeigen“ anklicken.");
      return;
    }
    const stunde = ((d[8] << 24) | (d[9] << 16) | (d[10] << 8) | d[11]) >>> 0;
    const jetzt = (tresor.startStunde || 0) + hoechsteStunde();
    if (stunde > jetzt + 2) { protokoll("Admin-Code abgelehnt (Zukunft)"); hinweisFenster("Admin-Code ungültig", "Dieser Admin-Code ist aus der Zukunft – die Uhr dieses Geräts oder der Werkstatt geht falsch. Nichts geöffnet."); return; }
    if (jetzt - stunde > ADMIN_TAGE * 24) { protokoll("Admin-Code abgelehnt (zu alt)"); hinweisFenster("Admin-Code abgelaufen", "Dieser Admin-Code ist älter als 7 Tage. In der Werkstatt einen neuen zeigen lassen."); return; }
    protokoll("Admin-Code angenommen");
    adminFenster();
  }
  async function adminFenster() {
    menueSchliessenFallsOffen();
    const p = await uebergabePaket();
    const hatSchluessel = !!(tresor && (tresor.shop || tresor.sperr)), verbunden = !!(tresor && tresor.center);
    const f = fensterAuf("Admin", '<p class="sf-leise">Admin-Code der Werkstatt angenommen. Dieses Fenster gilt nur jetzt – nach dem Schließen bleibt nichts im Menü.</p>' +
      '<button type="button" class="sf-knopf" data-a="center">Mit OFFK3Y Center verbinden</button>' +
      (p ? '<button type="button" class="sf-knopf voll" data-a="geben">Admin-Schlüssel ans Center übergeben</button>' +
           '<p class="sf-leise">Prüfzahlen zum Vergleichen – das Center muss nach dem Einsetzen dieselben zeigen:<br><b>Lese-Schlüssel</b> (Anfragen und Probleme lesen): <span>' + esc(p.shop || "–") +
           '</span><br><b>Sperr-Schlüssel</b> (Geräte und Kuriere sperren): <span>' + esc(p.sperr || "–") + "</span><br>Danach im Center • • • → „Aus Zwischenablage einsetzen“.</p>" +
           '<button type="button" class="sf-knopf" data-a="loeschen">Admin-Schlüssel im Codec löschen</button>'
         : hatSchluessel && !verbunden ? '<p class="sf-leise">Erst das Center verbinden – dann kannst du die Admin-Schlüssel übergeben.</p>'
         : '<p class="sf-leise">Lesen, Antworten, Sperren und Status macht jetzt das OFFK3Y Center.</p>') +
      '<button type="button" class="sf-knopf" data-a="zu">Schließen</button>');
    f.classList.add("sf-admin");
    const fehler = (x) => hinweisFenster("Ging nicht", String((x && x.message) || x), "warn");
    f.querySelector('[data-a="center"]').onclick = () => { if (!kZugang) return; fensterZu(); verbinden().catch(fehler); };
    const g = f.querySelector('[data-a="geben"]');
    if (g) g.onclick = () => { kopieren(p.text).then((ok) => { g.textContent = ok ? "Kopiert ✓ – im Center einsetzen" : "Kopieren ging nicht – nochmal tippen"; }); };
    const l = f.querySelector('[data-a="loeschen"]');
    if (l) l.onclick = () => imCodecLoeschen(p).catch(fehler);
    f.querySelector('[data-a="zu"]').onclick = fensterZu;
  }
  window.codecShop = { gescannt: imCenter, statusGescannt: imCenter, adminGescannt, verbinden };
})();
