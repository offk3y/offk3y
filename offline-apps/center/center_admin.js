(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc, te = OK.enc, td = OK.dec;
  const ECDH = { name: "ECDH", namedCurve: "P-256" }, ECDSA = { name: "ECDSA", namedCurve: "P-256" };
  const CA = "OFFK3Y-CENTER-ADMIN1:", CAAD = "OFFK3Y-CENTER-ADMIN1|";
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const b64u = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const vonB64u = (t) => { t = String(t); const s = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const hexVon = (u8) => Array.from(u8, (b) => ("0" + b.toString(16)).slice(-2)).join("");
  let hook = { neu: null, oeffnen: null, liste: null, speichern: null };

  const shopS = () => OK.geheimLesen("admin_shop", null);
  const sperrS = () => OK.geheimLesen("admin_sperr", null);
  async function pz(marke, pub) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(marke + "|" + pub)));
    const x = hexVon(h.subarray(0, 4)).toUpperCase();
    return x.slice(0, 4) + "-" + x.slice(4);
  }
  async function paarNeu(art) {
    const p = await crypto.subtle.generateKey(art === "sperr" ? ECDSA : ECDH, true, art === "sperr" ? ["sign", "verify"] : ["deriveBits"]);
    return { pub: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", p.publicKey))), d: await crypto.subtle.exportKey("jwk", p.privateKey) };
  }
  const gueltig = (s) => !!s && typeof s.pub === "string" && s.pub.length > 80 && s.d && typeof s.d === "object" && s.d.d;

  async function uebernehmen(roh, cs) {
    const punkt = roh.indexOf(".", CA.length), a = roh.slice(CA.length, punkt);
    if (punkt < 0 || !cs || a !== cs.a) { OK.meldung("Diese Schlüssel sind für ein anderes Center verschlüsselt – im Codec neu verbinden."); return false; }
    let p = null;
    try {
      const alles = unb64(roh.slice(punkt + 1)), k = await crypto.subtle.importKey("raw", unb64(cs.k), "AES-GCM", false, ["decrypt"]);
      p = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: alles.subarray(0, 12), additionalData: te.encode(CAAD + a) }, k, alles.subarray(12))));
    } catch (x) { p = null; }
    if (!p || (!gueltig(p.shop) && !gueltig(p.sperr))) { OK.meldung("Admin-Schlüssel ließen sich nicht öffnen (beschädigt?)."); return false; }
    const [s0, p0] = [await shopS(), await sperrS()];
    const anders = (gueltig(p.shop) && s0 && s0.pub !== p.shop.pub) || (gueltig(p.sperr) && p0 && p0.pub !== p.sperr.pub);
    if (anders && !(await OK.frage("Andere Admin-Schlüssel ersetzen?", "Im Center liegen schon andere Admin-Schlüssel. Ersetzen geht nur, wenn die neuen Prüfzahlen die sind, die der Server kennt – sonst liest das Center keine Anfragen mehr.", "Ersetzen", true))) return false;
    if (gueltig(p.shop)) await OK.geheimSchreiben("admin_shop", { pub: p.shop.pub, d: p.shop.d });
    if (gueltig(p.sperr)) await OK.geheimSchreiben("admin_sperr", { pub: p.sperr.pub, d: p.sperr.d });
    const s = await shopS(), sp = await sperrS();
    OK.blatt('<h2 class="sx-name">Übernommen ✓</h2><p class="text">Die Admin-Schlüssel liegen jetzt im Center:<br><br>' +
      "<b>Lese-Schlüssel</b> (Anfragen und Probleme lesen) · Prüfzahl " + esc(s ? await pz("OKSHK", s.pub) : "–") + "<br><b>Sperr-Schlüssel</b> (Geräte und Kuriere sperren) · Prüfzahl " + esc(sp ? await pz("OKSHS", sp.pub) : "–") + "<br><br>" +
      "Jetzt im OFFK3Y-Codec im Admin-Fenster „Admin-Schlüssel im Codec löschen“ tippen. Ab dann liest nur noch das Center Anfragen und Status.</p>" +
      '<button class="knopf" data-zu>Verstanden</button>');
    return true;
  }
  async function schluesselMenue() {
    const s = await shopS(), sp = await sperrS();
    OK.blatt('<h2 class="sx-name">Admin-Schlüssel</h2>' +
      '<button class="m-zeile" id="a-shop"><span>Shop-Postfach<br><span class="leise klein">' + (s ? "Prüfzahl " + esc(await pz("OKSHK", s.pub)) + " · als QR zeigen" : "noch nicht eingerichtet") + '</span></span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="a-sperr"><span>Sperren<br><span class="leise klein">' + (sp ? "Prüfzahl " + esc(await pz("OKSHS", sp.pub)) + " · als QR zeigen" : "noch nicht eingerichtet") + '</span></span><span class="leise">›</span></button>' +
      '<p class="text leise klein" style="margin:12px 0 0">Kommen die Schlüssel aus dem OFFK3Y-Codec: dort Admin-Code der Werkstatt scannen → „Admin-Schlüssel ans Center übergeben“ → hier • • • → „Aus Zwischenablage einsetzen“.</p>' +
      '<button class="knopf" data-zu>Schließen</button>');
    $("#a-shop").addEventListener("click", () => einrichten("shop"));
    $("#a-sperr").addEventListener("click", () => einrichten("sperr"));
  }
  async function einrichten(art) {
    const name = art === "sperr" ? "admin_sperr" : "admin_shop", marke = art === "sperr" ? "OKSHS" : "OKSHK";
    let s = await OK.geheimLesen(name, null);
    if (!s) {
      if (!(await OK.frage(art === "sperr" ? "Sperren einrichten?" : "Shop-Postfach einrichten?",
        "Nur für ein NEUES Admin-Gerät. Hier entsteht ein neuer Schlüssel – der Admin-Kurier muss ihn scannen, und die Prüfzahl muss am Server und in der Werkstatt eingetragen werden. Hast du die Schlüssel schon im Codec: lieber von dort übergeben.", "Neu anlegen"))) return;
      s = await paarNeu(art); await OK.geheimSchreiben(name, s);
    }
    filmZeigen((art === "sperr" ? "OKSHS1." : "OKSHK1.") + s.pub, (art === "sperr" ? "Sperr-Schlüssel" : "Shop-Postfach") + " · Prüfzahl " + (await pz(marke, s.pub)),
      "Mit deinem Admin-OFFK3Y-Kurier scannen – dort muss dieselbe Prüfzahl erscheinen.");
  }
  async function ohneSchluessel(was) {
    OK.blatt('<h2 class="sx-name">Noch kein ' + esc(was) + '</h2><p class="text">Im Center liegen noch keine Admin-Schlüssel.<br><br>' +
      "1. In der Werkstatt beim Gerät „Admin-Code zeigen“ und mit dem OFFK3Y-Codec scannen<br>2. Im Admin-Fenster „Admin-Schlüssel ans Center übergeben“<br>3. Hier • • • → „Aus Zwischenablage einsetzen“</p>" +
      '<button class="knopf" data-zu>Verstanden</button>');
  }

  async function bvp4(roh, d) {
    if (td.decode(roh.subarray(0, 4)) !== "BVP4" || roh.length < 101) return null;
    const priv = await crypto.subtle.importKey("jwk", d, ECDH, false, ["deriveBits"]);
    const eph = await crypto.subtle.importKey("raw", roh.subarray(4, 69), ECDH, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: eph }, priv, 256));
    const kEnc = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP4 k"), z)));
    const kMac = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP4 m"), z)));
    const hk = await crypto.subtle.importKey("raw", kEnc, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hm = await crypto.subtle.importKey("raw", kMac, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const nonce = roh.subarray(69, 85), ct = roh.subarray(85, roh.length - 16), mac = roh.subarray(roh.length - 16);
    const soll = new Uint8Array(await crypto.subtle.sign("HMAC", hm, roh.subarray(0, roh.length - 16))).subarray(0, 16);
    if (soll.some((x, i) => x !== mac[i])) return null;
    const pt = new Uint8Array(ct.length);
    for (let i = 0, p = 0; p < ct.length; i++) {
      const blk = new Uint8Array(await crypto.subtle.sign("HMAC", hk, kette(te.encode("BVP4 strom"), nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
      for (let j = 0; j < 32 && p < ct.length; j++, p++) pt[p] = ct[p] ^ blk[j];
    }
    return td.decode(pt);
  }
  async function siegelOk(daten, sig) {
    try {
      if (!window.OFFK3Y_SIEGEL) return false;
      const pub = await crypto.subtle.importKey("raw", vonB64u(window.OFFK3Y_SIEGEL), ECDSA, false, ["verify"]);
      return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, daten);
    } catch (x) { return false; }
  }
  async function ausweisPub(au, adr) {
    try {
      const b = vonB64u(String(au || ""));
      if (b.length !== 16 + 65 + 4 + 64 || hexVon(b.subarray(0, 16)) !== String(adr)) return null;
      return (await siegelOk(kette(te.encode("OKKA1"), b.subarray(0, 85)), b.subarray(85))) ? b.slice(16, 81) : null;
    } catch (x) { return null; }
  }
  async function absenderBestaetigt(j, d) {
    try {
      const pub = await ausweisPub(j.au, j.adr);
      if (!pub || !/^[0-9a-f]{32}$/.test(String(j.m || ""))) return false;
      const priv = await crypto.subtle.importKey("jwk", d, ECDH, false, ["deriveBits"]);
      const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", pub, ECDH, false, []) }, priv, 256));
      const hk = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kette(te.encode("OKPM1 k"), z)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const hx = hexVon(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(String(j.x)))));
      const m = hexVon(new Uint8Array(await crypto.subtle.sign("HMAC", hk, te.encode("OKPM1|" + j.adr + "|" + j.i + "|" + j.k + "|" + hx)))).slice(0, 32);
      return m === String(j.m);
    } catch (x) { return false; }
  }

  async function anfrageGescannt(text) {
    const m = /^OKSA1\.([ksp])\.([A-Za-z0-9_-]+)$/.exec(String(text));
    const s = await shopS();
    if (!s) { ohneSchluessel("Shop-Postfach"); return; }
    let klar = null;
    try { klar = m ? await bvp4(vonB64u(m[2]), s.d) : null; } catch (x) { klar = null; }
    if (klar === null) { OK.blatt('<h2 class="sx-name">Nicht lesbar</h2><p class="text">Diese Anfrage ist nicht für dieses Center verschlossen oder beschädigt.</p><button class="knopf" data-zu>Schließen</button>'); return; }
    const art = m[1] === "k" ? "kauf" : m[1] === "p" ? "problem" : "support";
    const titel = art === "kauf" ? "Bestell-Anfrage (Homepage)" : art === "problem" ? "Problem (Kurier)" : "Support-Anfrage (Homepage)";
    const id = hexVon(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(m[2]))).subarray(0, 8));
    let info = null, inhalt = klar;
    if (klar.charAt(0) === "{") { try { const j = JSON.parse(klar); if (typeof j.x === "string") { inhalt = j.x; if (/^[0-9a-f]{32}$/.test(String(j.adr)) && j.k && j.i) info = j; } } catch (x) { info = null; } }
    let absender = "";
    if (art === "problem") { absender = info && await absenderBestaetigt(info, s.d) ? "ok" : "nein"; if (absender !== "ok") info = null; }
    const e = { id, art, titel, text: inhalt.replace(/^(Bestellung|Support) \(Homepage\)\n/, "").slice(0, 20000), t: Date.now(), uebernommen: Date.now(), erledigt: false, notiz: "", absender,
                info: info ? { adr: String(info.adr), k: String(info.k), i: info.i, n: typeof info.n === "string" ? info.n.slice(0, 40) : "" } : null };
    if (hook.neu) await hook.neu(e);
  }

  function aktionen(e, box) {
    box.innerHTML = "";
    if (!e || e.art !== "problem") return;
    if (e.absender === "nein") { box.innerHTML = '<p class="text leise klein">Absender nicht bestätigt – Antworten und Sperren nur über die Offline-Werkstatt.</p>'; return; }
    if (!e.info) return;
    const bisher = (e.antworten || []).map((x) => '<div class="karte" style="margin:0 0 10px;padding:10px 12px"><p class="text leise klein" style="margin:0 0 4px">Deine Antwort · ' +
      esc(OK.datum(x.t, true)) + '</p><p class="text" style="margin:0;white-space:pre-wrap">' + esc(x.text) + "</p></div>").join("");
    box.innerHTML = bisher + '<p class="text leise klein">Absender bestätigt ✓</p>' +
      '<button class="knopf e-knopf" data-a="antworten">Antworten</button>' +
      '<button class="knopf e-knopf" data-a="sperren">Gerät dieses Kunden sperren</button>' +
      '<button class="knopf e-knopf" data-a="ksperren">Kurier dieses Kunden sperren</button>';
    const wer = e.info.n || "Kurier " + String(e.info.adr).slice(0, 8).toUpperCase();
    box.querySelector('[data-a="antworten"]').addEventListener("click", () => antworten(e.info, wer, e));
    box.querySelector('[data-a="sperren"]').addEventListener("click", () => sperrBefehl("k:" + e.info.adr, wer));
    box.querySelector('[data-a="ksperren"]').addEventListener("click", () => sperrBefehl("k:" + e.info.adr, wer, "kurier"));
  }
  function antworten(info, wer, eintrag) {
    OK.blatt('<h2 class="sx-name">Antwort an ' + esc(wer) + '</h2><p class="text leise klein">Kommt beim Kunden als „Antwort von OFFK3Y“ an – lesbar nur auf seinem Handy.</p>' +
      '<div class="feld"><textarea id="a-text" rows="7" maxlength="2000" placeholder="Deine Antwort …"></textarea></div><p class="text c-fehler" id="a-meldung"></p>' +
      '<button class="knopf voll" id="a-los">Als QR für den Kurier zeigen</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#a-los").addEventListener("click", async () => {
      const text = $("#a-text").value.trim();
      if (!text) { $("#a-meldung").textContent = "Bitte eine Antwort schreiben."; return; }
      const key = await crypto.subtle.importKey("raw", vonB64u(String(info.k)), "AES-GCM", false, ["encrypt"]);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const c = kette(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(text))));
      OK.blattZu();
      if (eintrag) { eintrag.antworten = (eintrag.antworten || []).concat([{ t: Date.now(), text }]); try { if (hook.speichern) await hook.speichern(); } catch (x) {   } try { aktionen(eintrag, $("#e-aktionen")); } catch (x) {   } }
      filmZeigen("OKSR1." + b64u(te.encode(JSON.stringify({ adr: info.adr, i: info.i, c: b64u(c) }))), "Antwort an " + wer, "Mit deinem Admin-OFFK3Y-Kurier scannen – er schickt sie ab.");
    });
  }
  async function sperrBefehl(ziel, wen, art) {
    const s = await sperrS();
    if (!s) { ohneSchluessel("Sperr-Schlüssel"); return; }
    const ja = art === "kurier"
      ? await OK.frage("Kurier sperren?", esc(wen || "Dieser Kurier") + " kann ab sofort nichts mehr abholen und bekommt keine Post. Seine Kontakte sehen ihn als gesperrt. Entsperren geht nur in der Offline-Werkstatt.", "Sperren", true)
      : await OK.frage("Gerät sperren?", esc(wen || "Dieses Gerät") + " bekommt ab sofort keinen Tagescode mehr. Entsperren geht nur in der Offline-Werkstatt.", "Sperren", true);
    if (!ja) return;
    const b = JSON.stringify({ v: 1, art: art === "kurier" ? "kurier" : "sperren", ziel, t: Date.now(), id: hexVon(crypto.getRandomValues(new Uint8Array(8))) });
    const priv = await crypto.subtle.importKey("jwk", s.d, ECDSA, false, ["sign"]);
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, te.encode("OKSP1|" + b)));
    filmZeigen("OKSP1." + b64u(te.encode(b)) + "." + b64u(sig), (art === "kurier" ? "Kurier sperren: " : "Sperren: ") + (wen || ziel.slice(2, 10).toUpperCase()),
      "Mit deinem Admin-OFFK3Y-Kurier scannen – er gibt den Befehl weiter (48 Std. gültig).");
  }
  function sperrenNummer() {
    OK.blatt('<h2 class="sx-name">Gerät sperren</h2><p class="text leise klein">Gerätenummer oder Kurier-Nummer (mindestens 8 Zeichen, z. B. aus der Werkstatt oder aus einer Problem-Meldung „Kurier XXXXXXXX“).</p>' +
      '<div class="feld"><input id="sn-feld" maxlength="16" autocapitalize="characters" spellcheck="false" placeholder="z. B. 3F2A91C0"></div><p class="text c-fehler" id="sn-meldung"></p>' +
      '<button class="knopf voll" id="sn-los">Sperrbefehl erstellen</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#sn-los").addEventListener("click", () => {
      const n = $("#sn-feld").value.replace(/[^0-9a-fA-F]/g, "").toLowerCase();
      if (n.length < 8) { $("#sn-meldung").textContent = "Bitte mindestens 8 Zeichen (0–9, A–F)."; return; }
      OK.blattZu(); sperrBefehl("n:" + n.slice(0, 16), "Nummer " + n.slice(0, 8).toUpperCase());
    });
  }

  const kurierName = (k) => k.n || "Kurier " + String(k.a).slice(0, 8).toUpperCase();
  const teile = (L) => L.filter(Boolean).map((x) => "<span>" + x + "</span>").join(" · ");
  const tageText = (d) => (d <= 0 ? "heute aktiv" : d === 1 ? "gestern aktiv" : "vor " + d + " Tagen aktiv");
  async function statusGescannt(text) {
    const s0 = await shopS();
    if (!s0) { ohneSchluessel("Shop-Postfach"); return; }
    let s = null;
    try { s = JSON.parse(await bvp4(vonB64u(String(text).slice(6)), s0.d)); } catch (x) { s = null; }
    if (!s || !Array.isArray(s.g)) { OK.blatt('<h2 class="sx-name">Nicht lesbar</h2><p class="text">Dieser Status-Code ist nicht für dieses Center verschlossen oder beschädigt.</p><button class="knopf" data-zu>Schließen</button>'); return; }
    if (!Array.isArray(s.k)) s.k = [];
    for (const k of s.k) { delete k.n; const p = await ausweisPub(k.au, k.a); k.p = p ? b64u(p) : ""; delete k.au; }
    if (s.wn) {
      let wn = null;
      try {
        const o = JSON.parse(await bvp4(vonB64u(String(s.wn)), s0.d));
        if (o && typeof o.b === "string" && await siegelOk(te.encode("OKWN2|" + o.b), vonB64u(String(o.s || "")))) wn = JSON.parse(o.b).k;
      } catch (x) { wn = null; }
      if (wn && typeof wn === "object") for (const k of s.k) {
        const e = wn[String(k.a).slice(0, 8)];
        if (e && typeof e === "object" && e.n && (!e.a || e.a === k.a)) k.n = String(e.n).slice(0, 40);
      }
      delete s.wn;
    }
    s.gescannt = Date.now();
    await OK.geheimSchreiben("admin_status", s);
    statusZeigen(s, "");
  }
  async function letzterStatus() {
    const s = await OK.geheimLesen("admin_status", null);
    if (!s) { OK.meldung("Noch kein Status – im Admin-Kurier Menü → „Status für OFFK3Y-Gerät“ und hier scannen."); return; }
    statusZeigen(s, "");
  }
  function statusZeigen(s, suche) {
    const zeit = OK.datum(Number(s.t) || Date.now(), true);
    const q = String(suche || "").trim().toLowerCase();
    const passt = (k) => !q || kurierName(k).toLowerCase().indexOf(q) >= 0 || String(k.a).indexOf(q) === 0 || (k.g && String(k.g).indexOf(q) === 0);
    const erreichbar = s.k.filter((k) => k.p && !k.s);
    const zuGeraet = (g) => s.k.find((k) => g.k && String(k.a).indexOf(String(g.k).toLowerCase()) === 0) || null;
    const K = s.k.filter(passt).slice(0, 300);
    $("#st-titel").textContent = "Status · " + zeit;
    const box = $("#st-inhalt");
    box.innerHTML =
      '<p class="text leise"><span>Tagespaket heute:</span> <b>' + (s.p ? "da ✓" : "fehlt") + "</b>" + (s.v ? " · <span>Vorrat bis " + esc(s.v) + "</span>" : "") + "</p>" +
      '<button class="knopf voll e-knopf" data-a="alle">Nachricht an alle Kuriere (' + erreichbar.length + ")</button>" +
      '<h3 class="st-h">Geräte (' + s.g.length + ")</h3>" +
      s.g.map((g, i) => { const k = zuGeraet(g); return '<div class="st-zeile"><b>Gerät ' + esc(String(g.g || "").slice(0, 8).toUpperCase()) + "</b> " +
        (g.s ? '<span class="st-rot">gesperrt</span>' : g.k ? '<span class="st-ok">verbunden</span>' : '<span class="leise">nicht verbunden</span>') +
        (k && k.n ? ' <span class="leise">· </span><span class="leise st-name i18n-nein" data-gi="' + i + '"></span>' : "") +
        '<br><span class="leise klein">' + teile([g.b ? "Laufzeit bis " + esc(g.b) + (g.r != null ? " (" + (g.r < 0 ? "abgelaufen" : "noch " + esc(g.r) + " Tage") + ")" : "") : "Laufzeit unbekannt",
          g.a ? "aktiviert" : "nicht aktiviert", g.h ? "heute Tagescode ✓" : ""]) + "</span><br>" +
        (g.s ? "" : '<button class="knopf st-klein" data-sperr="' + i + '">Gerät sperren</button> ') +
        (k && k.p && !k.s ? '<button class="knopf st-klein" data-gnach="' + i + '">Nachricht</button>' : "") + "</div>"; }).join("") +
      '<h3 class="st-h">Kuriere (' + s.k.length + ")</h3>" +
      '<div class="feld"><input id="st-suche" type="search" autocomplete="off" spellcheck="false" placeholder="Suchen: Name oder Nummer"></div>' +
      K.map((k) => '<div class="st-zeile"><b class="st-name i18n-nein" data-ka="' + esc(k.a) + '"></b> ' + (k.s ? '<span class="st-rot">gesperrt</span>' : "") +
        '<br><span class="leise klein">' + teile([k.n ? "Kurier " + esc(String(k.a).slice(0, 8).toUpperCase()) : "", tageText(Number(k.d) || 0),
          k.g ? "Gerät " + esc(String(k.g).toUpperCase()) : "", k.p ? "" : "noch ohne Ausweis der Werkstatt"]) + "</span><br>" +
        (k.p && !k.s ? '<button class="knopf st-klein" data-knach="' + esc(k.a) + '">Nachricht</button> ' : "") +
        (k.s ? "" : '<button class="knopf st-klein" data-ksperr="' + esc(k.a) + '">Kurier sperren</button>') + "</div>").join("") +
      (s.k.filter(passt).length > K.length ? '<p class="text leise klein">… und ' + (s.k.filter(passt).length - K.length) + " weitere – bitte genauer suchen (oder in der Offline-Werkstatt).</p>" : "") +
      '<p class="text leise klein">Entsperren, Laufzeit und neue Geräte nur in der Offline-Werkstatt.</p>';
    for (const el of box.querySelectorAll("b.st-name[data-ka]")) { const k = s.k.find((x) => x.a === el.getAttribute("data-ka")); el.textContent = k ? kurierName(k) : ""; }
    for (const el of box.querySelectorAll("span.st-name[data-gi]")) { const k = zuGeraet(s.g[+el.getAttribute("data-gi")]); el.textContent = k && k.n ? k.n : ""; }
    const feld = $("#st-suche"); feld.value = suche || "";
    feld.addEventListener("change", () => { statusZeigen(s, feld.value); const n = $("#st-suche"); if (n) n.scrollIntoView(); });
    box.querySelector('[data-a="alle"]').addEventListener("click", () => nachrichtSchreiben(erreichbar, "Nachricht an alle Kuriere"));
    for (const b of box.querySelectorAll("[data-sperr]")) { const g = s.g[+b.getAttribute("data-sperr")]; b.addEventListener("click", () => { if (/^[0-9a-f]{16}$/.test(String(g.g))) sperrBefehl("n:" + g.g, "Gerät " + String(g.g).slice(0, 8).toUpperCase()); }); }
    for (const b of box.querySelectorAll("[data-gnach]")) { const k = zuGeraet(s.g[+b.getAttribute("data-gnach")]); b.addEventListener("click", () => { if (k) nachrichtSchreiben([k], "Nachricht an " + kurierName(k)); }); }
    for (const b of box.querySelectorAll("[data-knach]")) { const k = s.k.find((x) => x.a === b.getAttribute("data-knach")); b.addEventListener("click", () => { if (k) nachrichtSchreiben([k], "Nachricht an " + kurierName(k)); }); }
    for (const b of box.querySelectorAll("[data-ksperr]")) { const k = s.k.find((x) => x.a === b.getAttribute("data-ksperr")); b.addEventListener("click", () => { if (k && /^[0-9a-f]{32}$/.test(String(k.a))) sperrBefehl("k:" + k.a, kurierName(k), "kurier"); }); }
    OK.zeige("s-status");
  }
  function nachrichtSchreiben(empf, titel) {
    empf = (empf || []).filter((k) => k && /^[0-9a-f]{32}$/.test(String(k.a)) && k.p);
    if (!empf.length) { OK.meldung("Von diesen Kurieren fehlt noch der Schlüssel – sie müssen einmal mit der neuen Version online gewesen sein."); return; }
    OK.blatt('<h2 class="sx-name">' + esc(titel) + '</h2><p class="text leise klein">Kommt als „Nachricht von OFFK3Y“ an – Ende-zu-Ende verschlüsselt, lesbar nur auf dem Handy ' +
      (empf.length === 1 ? "dieses Kuriers" : "jedes Empfängers (" + empf.length + " Kuriere)") + ". Server und dein Admin-Kurier sehen nur Salat.</p>" +
      '<div class="feld"><textarea id="n-text" rows="7" maxlength="2000" placeholder="Deine Nachricht …"></textarea></div><p class="text c-fehler" id="n-meldung"></p>' +
      '<button class="knopf voll" id="n-los">Als QR für den Kurier zeigen</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#n-los").addEventListener("click", async () => {
      const text = $("#n-text").value.trim(), m = $("#n-meldung"), ja = $("#n-los");
      if (!text) { m.textContent = "Bitte eine Nachricht schreiben."; return; }
      const sk = await sperrS();
      if (!sk) { m.textContent = "Erst den Sperr-Schlüssel ins Center holen – mit ihm wird die Nachricht unterschrieben."; return; }
      ja.disabled = true; m.textContent = "Wird verschlüsselt …";
      try {
        const ik = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
        const ikKey = await crypto.subtle.importKey("raw", ik, "AES-GCM", false, ["encrypt"]);
        const c = kette(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, ikKey, te.encode(text))));
        const paar = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]);
        const eph = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
        const r = [];
        for (const k of empf) {
          let pub = null;
          try { pub = await crypto.subtle.importKey("raw", vonB64u(k.p), ECDH, false, []); } catch (x) { pub = null; }
          if (!pub) continue;
          const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, paar.privateKey, 256));
          const kw = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", kette(te.encode("OKKN1"), z)), "AES-GCM", false, ["encrypt"]);
          const iv2 = crypto.getRandomValues(new Uint8Array(12));
          r.push([k.a, b64u(kette(iv2, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv2 }, kw, ik))))]);
        }
        if (!r.length) { m.textContent = "Kein gültiger Empfänger-Schlüssel."; ja.disabled = false; return; }
        const bj = { v: 1, art: "nachricht", t: Date.now(), id: hexVon(crypto.getRandomValues(new Uint8Array(8))), e: hexVon(eph), c: b64u(c), r };
        const b = JSON.stringify(bj);
        const priv = await crypto.subtle.importKey("jwk", sk.d, ECDSA, false, ["sign"]);
        const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, te.encode("OKSN1|" + b)));
        const kopf = JSON.stringify({ v: 2, t: bj.t, id: bj.id, e: bj.e, hc: b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(bj.c)))) });
        const sig2 = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, te.encode("OKSN2|" + kopf)));
        OK.blattZu();
        filmZeigen("OKSN1." + b64u(te.encode(b)) + "." + b64u(sig) + "." + b64u(te.encode(kopf)) + "." + b64u(sig2), titel + (r.length > 1 ? " (" + r.length + ")" : ""),
          "Mit deinem Admin-OFFK3Y-Kurier scannen – er schickt sie ab (48 Std. gültig).");
      } catch (x) { m.textContent = "Ging nicht: " + String((x && x.message) || x); ja.disabled = false; }
    });
  }

  const TEIL_PRAEFIX = "QRT.", TEIL_MAX = 600, TEIL_HOECHST = 3, TEIL_LANG = 1000, TEIL_TAKT = 1000 / 7, QR_STUFE = "L", QR_NACHT = "#b88d45";
  function kennung() { const z = "abcdefghijklmnopqrstuvwxyz0123456789", r = crypto.getRandomValues(new Uint8Array(4)); return Array.from(r, (b) => z[b % z.length]).join(""); }
  function codeTeilen(text) {
    if (text.length <= TEIL_MAX) return [text];
    const id = kennung(), teile = [];
    if (text.length > TEIL_LANG * 3) {
      const k = Math.min(260, Math.ceil(text.length / TEIL_LANG)), l = Math.ceil(text.length / k);
      for (let i = 0; i < k; i++) teile.push(TEIL_PRAEFIX + id + "." + (i + 1) + "-" + k + "." + text.slice(i * l, (i + 1) * l));
      return teile;
    }
    const k = Math.min(TEIL_HOECHST, Math.ceil(text.length / TEIL_MAX)), l = Math.ceil(text.length / k);
    for (let i = 0; i < k; i++) teile.push(TEIL_PRAEFIX + id + "." + (i + 1) + k + "." + text.slice(i * l, (i + 1) * l));
    return teile;
  }
  function sonneOben(jetzt) {
    jetzt = jetzt || new Date();
    const B = 51.2 * Math.PI / 180, L = 10.4;
    const tag = Math.floor((jetzt - Date.UTC(jetzt.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (tag - 1);
    const dekl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const zgl = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const cosH = (Math.cos(90.833 * Math.PI / 180) - Math.sin(B) * Math.sin(dekl)) / (Math.cos(B) * Math.cos(dekl));
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
    const mittag = 720 - 4 * L - zgl, nun = jetzt.getUTCHours() * 60 + jetzt.getUTCMinutes();
    return nun >= mittag - 4 * H && nun <= mittag + 4 * H;
  }
  function qrStandard() {
    try { const s = sessionStorage.getItem("qrk_qr_tag"); if (s === "1" || s === "0") return s === "1"; } catch (x) {   }
    return sonneOben();
  }
  let qrTag = qrStandard(), film = null, filmUhr = 0;
  const TAG_NACHT = '<div class="tag-nacht" role="group" aria-label="Tag oder Nacht"><button type="button" data-tag="1"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>Tag</button><button type="button" data-tag="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>Nacht</button></div>';
  const packen = (t) => (window.qrPack ? window.qrPack.verpacken(t) : { text: t, modus: "Byte" });
  function qrZeichnen(c, text, typ) {
    const pk = packen(text), qr = window.qrcode(typ || 0, QR_STUFE); qr.addData(pk.text, pk.modus); qr.make();
    const n = qr.getModuleCount(), rand = 4, px = Math.max(4, Math.floor(1100 / (n + 2 * rand)));
    c.width = c.height = (n + 2 * rand) * px;
    const g = c.getContext("2d");
    g.fillStyle = qrTag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = qrTag ? "#000" : QR_NACHT;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + rand) * px, (y + rand) * px, px, px);
  }
  function qrTagSetzen(an, vonHand) {
    qrTag = !!an;
    if (vonHand) { try { sessionStorage.setItem("qrk_qr_tag", qrTag ? "1" : "0"); } catch (x) {   } }
    document.body.classList.toggle("qr-tag", qrTag && !!film);
    for (const b of OK.$$(".tag-nacht button")) b.classList.toggle("an", (b.getAttribute("data-tag") === "1") === qrTag);
    if (film) qrZeichnen(film.c, film.teile[film.zeigt], film.typ);
  }
  function filmStopp() { clearInterval(filmUhr); filmUhr = 0; film = null; document.body.classList.remove("qr-tag"); }
  let filmVorher = "";
  function filmZeigen(code, titel, info) {
    filmStopp();
    const sicht = Array.from(document.querySelectorAll(".seite")).find((x) => !x.classList.contains("weg"));
    if (sicht && sicht.id !== "s-film") filmVorher = sicht.id;
    const texte = codeTeilen(code);
    let typ = 0;
    if (texte.length > 1) for (const t of texte) { const pk = packen(t), q = window.qrcode(0, QR_STUFE); q.addData(pk.text, pk.modus); q.make(); typ = Math.max(typ, (q.getModuleCount() - 17) / 4); }
    $("#f-titel").textContent = titel; $("#f-info").textContent = info || "";
    const box = $("#f-film");
    box.innerHTML = '<canvas class="p-qr" aria-label="QR-Code"></canvas><span class="teil-punkte' + (texte.length > 1 ? "" : " weg") + '">' +
      (texte.length <= 30 ? texte.map(() => "<i></i>").join("") : "") + "</span>" + TAG_NACHT;
    film = { c: box.querySelector(".p-qr"), teile: texte, typ, i: 0, zeigt: 0 };
    OK.zeige("s-film");
    qrTagSetzen(qrTag);
    const schritt = () => {
      if (!film) return;
      film.zeigt = film.i;
      qrZeichnen(film.c, film.teile[film.i], film.typ);
      OK.$$(".teil-punkte i", box).forEach((x, j) => x.classList.toggle("an", j === film.i));
      film.i = (film.i + 1) % film.teile.length;
    };
    schritt();
    if (texte.length > 1) filmUhr = setInterval(() => { if ($("#s-film").classList.contains("weg")) { filmStopp(); return; } schritt(); }, TEIL_TAKT);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".tag-nacht button");
    if (b) { e.preventDefault(); qrTagSetzen(b.getAttribute("data-tag") === "1", true); }
  });

  let scanAn = false, scanLaeuft = false, scanRunde = 0, scanStart = 0, treffer = 0, kamStrom = null, sammlung = null, fertigeSerien = {};
  function teilAufnehmen(text) {
    const m = /^QRT\.([a-z0-9]{4})\.(?:([1-9])([1-9])|(\d{1,3})-(\d{1,3}))\.([\s\S]*)$/.exec(text);
    if (!m) return null;
    const id = m[1], i = +(m[2] || m[4]), k = +(m[3] || m[5]);
    if (!i || !k || i > k) return null;
    if (fertigeSerien[id]) return { fertig: fertigeSerien[id] };
    if (!sammlung || sammlung.id !== id || sammlung.k !== k) sammlung = { id, k, stuecke: new Array(k) };
    sammlung.stuecke[i - 1] = m[6];
    const da = sammlung.stuecke.filter((s) => s !== undefined).length;
    if (da < k) return { info: "Teil " + da + " von " + k + " erkannt …", da, k };
    const fertig = sammlung.stuecke.join(""); sammlung = null; fertigeSerien[id] = fertig;
    return { fertig };
  }
  function ausschnitt(video, mitte, maxSeite, umgedreht) {
    const vw = video.videoWidth, vh = video.videoHeight;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (mitte) { const s = Math.min(vw, vh); sx = (vw - s) / 2; sy = (vh - s) / 2; sw = sh = s; }
    const f = Math.min(1, maxSeite / Math.max(sw, sh)), w = Math.round(sw * f), h = Math.round(sh * f);
    const c = $("#k-leinwand"); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    if (umgedreht) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    return g.getImageData(0, 0, w, h);
  }
  function leiste(da, k) {
    const l = $("#k-teile"); if (!k) { l.innerHTML = ""; return; }
    let h = ""; for (let i = 0; i < Math.min(k, 60); i++) h += i < da ? '<i class="an"></i>' : "<i></i>";
    l.innerHTML = h;
  }
  function blitz() { const z = $("#k-ziel"); z.classList.add("blitz"); setTimeout(() => z.classList.remove("blitz"), 180); }
  async function kameraStarten() {
    const alt = $("#video"), v = document.createElement("video");
    v.id = "video"; v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("autoplay", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    if (alt) { try { alt.pause(); alt.srcObject = null; } catch (x) {   } alt.replaceWith(v); }
    kamStrom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    v.srcObject = kamStrom;
    try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (x) {   }
  }
  let zxZustand = "aus", zxP = null;
  function zxLaden() {
    if (zxP) return zxP;
    zxZustand = "laedt";
    const skript = (src) => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src)); document.head.appendChild(s); });
    zxP = (async () => {
      try {
        await skript("lib/zxing-reader.js"); await skript("lib/zxing-wasm-daten.js");
        const bin = atob(self.ZXING_WASM_B64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        self.ZXING_WASM_B64 = null;
        ZXingWASM.prepareZXingModule({ overrides: { instantiateWasm(imports, fertig) { WebAssembly.instantiate(bytes, imports).then((r) => fertig(r.instance)); return {}; } } });
        await ZXingWASM.readBarcodes(new ImageData(16, 16), { formats: ["QRCode"] });
        zxZustand = "bereit";
      } catch (x) { zxZustand = "kaputt"; }
    })();
    return zxP;
  }
  async function lesen(video, mitte, gruendlich, umgedreht) {
    const bild = ausschnitt(video, mitte, gruendlich ? 1280 : 1024, umgedreht);
    if (zxZustand === "bereit") {
      const r = await ZXingWASM.readBarcodes(bild, { formats: ["QRCode"], tryHarder: gruendlich, maxNumberOfSymbols: 1 });
      return r && r.length && r[0].isValid !== false ? r[0].text : null;
    }
    if (!window.jsQR) return null;
    const r = window.jsQR(bild.data, bild.width, bild.height, { inversionAttempts: "attemptBoth" });
    return r && r.data ? r.data : null;
  }
  async function scannen() {
    zxLaden();
    scanAn = true; scanRunde = 0; scanStart = Date.now(); treffer = 0; sammlung = null; fertigeSerien = {};
    $("#k-stand").textContent = "Kamera auf den Code im Admin-Kurier richten";
    leiste(0, 0);
    $("#kamera-box").classList.remove("weg"); $("#k-fehler").classList.add("weg");
    try { await kameraStarten(); }
    catch (x) { const f = $("#k-fehler"); f.textContent = OK.kameraFehlerText; f.classList.remove("weg"); return; }
    if (scanAn) requestAnimationFrame(scanSchritt);
  }
  function scanZu() {
    scanAn = false;
    if (kamStrom) { for (const s of kamStrom.getTracks()) s.stop(); kamStrom = null; }
    const v = $("#video"); if (v) { try { v.srcObject = null; } catch (x) {   } }
    $("#kamera-box").classList.add("weg");
  }
  async function scanSchritt() {
    if (!scanAn) return;
    const v = $("#video");
    if (!scanLaeuft && v && v.readyState >= 2 && v.videoWidth && window.jsQR) {
      scanLaeuft = true;
      const r = scanRunde++, gruendlich = r % 3 === 2, mitte = !gruendlich || (r % 6) === 2;
      let t = null;
      try { t = await lesen(v, mitte, gruendlich, (r % 4) >= 2); } catch (x) { t = null; }
      scanLaeuft = false;
      if (t && scanAn) {
        treffer = Date.now();
        if (window.qrPack) t = window.qrPack.auspacken(t);
        const teil = teilAufnehmen(t);
        if (teil && teil.fertig === undefined) { $("#k-stand").textContent = teil.info; leiste(teil.da, teil.k); blitz(); }
        else {
          const ganz = teil ? teil.fertig : t;
          if (/^OKS[AT][12]\./.test(ganz)) { blitz(); scanZu(); verarbeiten(ganz); return; }
          $("#k-stand").textContent = "Das ist kein Code für das Center – im Admin-Kurier eine Anfrage antippen → „Mit dem Center lesen“.";
        }
      } else if (!treffer && Date.now() - scanStart > 6000) {
        $("#k-stand").textContent = "Noch kein Code erkannt – Abstand ändern (20–40 cm), Kurier-Bildschirm heller stellen, Spiegelungen vermeiden.";
      }
    }
    if (scanAn) requestAnimationFrame(scanSchritt);
  }
  function verarbeiten(text) {
    const f = (x) => OK.meldung("Fehler: " + String((x && x.message) || x));
    if (text.startsWith("OKSA1.")) anfrageGescannt(text).catch(f);
    else if (text.startsWith("OKST2.")) statusGescannt(text).catch(f);
  }

  function init(h) {
    hook = Object.assign(hook, h || {});
    $("#k-zu").addEventListener("click", scanZu);
    $("#k-logo").addEventListener("click", scanZu);
    const filmZu = () => { filmStopp(); if (filmVorher === "s-status" || filmVorher === "s-eintrag") OK.zeige(filmVorher); else if (hook.zurueck) hook.zurueck(); };
    $("#f-zurueck").addEventListener("click", filmZu);
    $("#f-fertig").addEventListener("click", filmZu);
    $("#st-zurueck").addEventListener("click", () => { if (hook.zurueck) hook.zurueck(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { scanZu(); filmStopp(); } });
  }
  window.CenterAdmin = { init, scannen, aktionen, uebernehmen, schluesselMenue, sperrenNummer, letzterStatus, PRAEFIX: CA };
})();
