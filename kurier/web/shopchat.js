(function () {
  "use strict";
  if (typeof lies !== "function" || typeof schreib !== "function" || typeof tagApi !== "function") return;
  const SPEICHER = "shop_schluessel", ECDH = { name: "ECDH", namedCurve: "P-256" }, ECDSA = { name: "ECDSA", namedCurve: "P-256" };
  const te = new TextEncoder(), td = new TextDecoder();
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const b64u = (b) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const vonB64u = (s) => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
  let dh = null, sig = null, laeuft = false, letztT = 0;

  const stil = document.createElement("style");
  stil.textContent = "html body #t-chat #blasen .bl.hinweis .hw-text{white-space:pre-line}";
  document.head.appendChild(stil);

  async function schluessel() {
    if (dh && sig) return true;
    let s = lies(SPEICHER, null);
    if (!s || !s.d || !s.s || !s.dhPub || !s.sigPub) {
      const a = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]), b = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
      s = { d: await crypto.subtle.exportKey("jwk", a.privateKey), s: await crypto.subtle.exportKey("jwk", b.privateKey),
            dhPub: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", a.publicKey))), sigPub: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", b.publicKey))) };
      schreib(SPEICHER, s);
      if (!lies(SPEICHER, null)) return false;
    }
    dh = await crypto.subtle.importKey("jwk", s.d, ECDH, false, ["deriveBits"]);
    sig = await crypto.subtle.importKey("jwk", s.s, ECDSA, false, ["sign"]);
    return true;
  }
  async function pruefzahl() {
    const s = lies(SPEICHER, null);
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("OKSHP|" + s.dhPub + "|" + s.sigPub)));
    const x = [...h.subarray(0, 4)].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
    return x.slice(0, 4) + "-" + x.slice(4);
  }
  async function rufen(was, ids, d) {
    const t = Math.max(Date.now(), letztT + 1); letztT = t;
    const text = "OKSH1|" + was + "|" + t + "|" + (ids || []).join(",") + (d ? "|" + d : "");
    const s = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, sig, te.encode(text)));
    return tagApi("/api/tag/shop/rufen", d ? { was, t, ids: ids || [], d, sig: b64u(s) } : { was, t, ids: ids || [], sig: b64u(s) });
  }
  async function antwortSenden(text) {
    if (!lies("ist_admin", false)) { melde("Das ist ein Admin-Code – nur im Admin-OFFK3Y."); return; }
    let a = null;
    try { a = JSON.parse(td.decode(vonB64u(String(text).slice(6)))); } catch (x) { a = null; }
    if (!a || !/^[0-9a-f]{32}$/.test(String(a.adr)) || !/^[0-9a-f]{8,32}$/.test(String(a.i)) || typeof a.c !== "string") { melde("Dieser Antwort-Code ist beschädigt."); return; }
    if (!(await schluessel())) { melde("Shop-Postfach fehlt auf diesem Handy."); return; }
    const d = JSON.stringify({ adr: a.adr, i: a.i, c: a.c });
    const r = await rufen("antwort", [], d);
    if (!r || !r.ok) { melde((r && r.fehler) || "Antwort nicht gesendet – bitte nochmal scannen."); return; }
    merken({ wer: CHAT_PROBLEM, r: "aus", art: "hinweis", text: "Antwort gesendet", tx: "An Kurier " + a.adr.slice(0, 8).toUpperCase() + " – verschlüsselt, lesbar nur auf seinem Handy.", s: "ok", t: Date.now(), neu: false });
    speichern(); chatListeZeigen(); if (adminChat(offenerChat)) blasenZeigen();
    melde("Antwort gesendet ✓");
  }
  const marke = (c) => { try { return td.decode(vonB64u(c).subarray(0, 4)); } catch (x) { return ""; } };
  async function oeffnen(c) {
    try {
      const roh = vonB64u(c);
      if (td.decode(roh.subarray(0, 4)) !== "BVP3" || roh.length < 101) return null;
      const eph = await crypto.subtle.importKey("raw", roh.subarray(4, 69), ECDH, false, []);
      const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: eph }, dh, 256));
      const kEnc = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP3 k"), z)));
      const kMac = new Uint8Array(await crypto.subtle.digest("SHA-256", kette(te.encode("BVP3 m"), z)));
      const hk = await crypto.subtle.importKey("raw", kEnc, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const hm = await crypto.subtle.importKey("raw", kMac, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const nonce = roh.subarray(69, 85), ct = roh.subarray(85, roh.length - 16), mac = roh.subarray(roh.length - 16);
      const soll = new Uint8Array(await crypto.subtle.sign("HMAC", hm, roh.subarray(0, roh.length - 16))).subarray(0, 16);
      if (soll.some((x, i) => x !== mac[i])) return null;
      const pt = new Uint8Array(ct.length);
      for (let i = 0, p = 0; p < ct.length; i++) {
        const blk = new Uint8Array(await crypto.subtle.sign("HMAC", hk, kette(te.encode("BVP3 strom"), nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
        for (let j = 0; j < 32 && p < ct.length; j++, p++) pt[p] = ct[p] ^ blk[j];
      }
      return td.decode(pt);
    } catch (x) { return null; }
  }
  function zeigen(titel, text, t) {
    merken({ wer: CHAT_SERVER, r: "ein", art: "hinweis", text: titel, tx: text, s: "info", t: t || Date.now(), neu: true });
  }
  async function lauf() {
    if (laeuft || !lies("ist_admin", false) || document.visibilityState === "hidden") return;
    laeuft = true;
    try {
      if (!(await schluessel())) return;
      const a = await rufen("abrufen");
      if (!a || !a.ok) {
        if (a && a.fehler === "nicht eingerichtet") {
          const s = lies(SPEICHER, null);
          if (Date.now() - (lies("shop_vorschlag_t", 0) || 0) > 6 * 3600000) {
            const v = await tagApi("/api/tag/shop/vorschlag", { dh: s.dhPub, sig: s.sigPub });
            if (v && v.ok) {
              schreib("shop_vorschlag_t", Date.now());
              if (!lies("shop_pruefzahl_gezeigt", false)) {
                zeigen("Shop-Postfach angelegt", "Prüfzahl: " + (await pruefzahl()) + "\nNotiere diese Prüfzahl. Sobald das Postfach fest eingebaut ist, kommen Bestell-Anfragen und Support von der Homepage hier im Chat an.");
                schreib("shop_pruefzahl_gezeigt", true); speichern(); chatListeZeigen(); if (offenerChat === CHAT_SERVER) blasenZeigen();
              }
            }
          }
        }
        return;
      }
      const seit = lies("shop_seit", 0) || 0, fertig = [];
      let neu = 0, max = seit;
      for (const e of (a.liste || []).sort((x, y) => x.id - y.id)) {
        if (e.id <= seit) { fertig.push(e.id); continue; }
        if (marke(e.c) === "BVP4") {
          const ziel = e.a === "kauf" ? CHAT_KAUF : e.a === "problem" ? CHAT_PROBLEM : CHAT_SUPPORT;
          const titel = e.a === "kauf" ? "Bestell-Anfrage (Homepage)" : e.a === "problem" ? "Problem (Kurier)" : "Support-Anfrage (Homepage)";
          merken({ wer: ziel, r: "ein", art: "hinweis", text: titel, tx: "Nur mit dem Center deines Admin-OFFK3Y-Geräts lesbar.", s: "info", t: e.t || Date.now(), neu: true,
                   sc: "OKSA1." + (e.a === "kauf" ? "k" : e.a === "problem" ? "p" : "s") + "." + e.c });
          fertig.push(e.id); max = Math.max(max, e.id); neu++;
          continue;
        }
        const klar = await oeffnen(e.c);
        if (klar === null) continue;
        zeigen(e.a === "kauf" ? "Bestell-Anfrage (Homepage)" : "Support-Anfrage (Homepage)", klar.replace(/^(Bestellung|Support) \(Homepage\)\n/, ""), e.t);
        fertig.push(e.id); max = Math.max(max, e.id); neu++;
      }
      if (neu) { schreib("shop_seit", max); speichern(); chatListeZeigen(); if (adminChat(offenerChat)) blasenZeigen(); }
      if (fertig.length) await rufen("erledigt", fertig);
    } catch (x) {   } finally { laeuft = false; }
  }
  setTimeout(lauf, 5000);
  setInterval(lauf, 60000);
  const VORAB = /^Die (Anfrage|Nachricht|Meldung) erscheint gleich hier im Chat\.$/;
  let vorabLaeuft = false;
  setInterval(async () => {
    if (vorabLaeuft || laeuft || typeof nachrichten === "undefined" || !lies("ist_admin", false)) return;
    if (!nachrichten.some((e) => e.wer === CHAT_SERVER && e.art === "hinweis" && VORAB.test(e.tx || ""))) return;
    vorabLaeuft = true;
    try {
      await lauf();
      for (let i = nachrichten.length - 1; i >= 0; i--) {
        const e = nachrichten[i];
        if (e.wer === CHAT_SERVER && e.art === "hinweis" && VORAB.test(e.tx || "")) nachrichten.splice(i, 1);
      }
      speichern(); chatListeZeigen(); if (offenerChat === CHAT_SERVER) blasenZeigen();
    } catch (x) {   } finally { vorabLaeuft = false; }
  }, 2000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(lauf, 1500); });
  function zeigen(e) {
    if (!e || !e.sc || typeof codeZeigen !== "function") return;
    if (!codeZeigen(e.sc, "#voll-qr", "#voll-teile", qrMalen, e.sc.length > 3000 ? "lang" : 9)) { melde("Diese Anfrage ist zu lang zum Anzeigen.", "fehler"); return; }
    vollEintrag = null;
    $("#voll-von").textContent = e.text || "Anfrage (Homepage)";
    $("#voll-info").textContent = zeitText(e.t) + " · mit dem Center deines Admin-OFFK3Y-Geräts scannen";
    $("#b-voll-weg").classList.add("weg"); document.querySelector("#voll .voll-knoepfe").classList.add("einzeln");
    $("#voll").classList.remove("gold"); $("#voll").classList.remove("weg");
    kameraStop();
  }
  async function codecSchluessel(text) {
    if (!lies("ist_admin", false)) { melde("Das ist ein Admin-Code – nur im Admin-OFFK3Y.", "fehler"); return; }
    const pub = String(text).slice(7);
    if (!/^[A-Za-z0-9_-]{86,88}$/.test(pub)) { melde("Dieser Schlüssel-Code ist beschädigt.", "fehler"); return; }
    const v = await tagApi("/api/tag/shop/vorschlag", { codec: pub }, melde);
    if (!v || !v.ok) { melde((v && v.fehler) || "Server nicht erreichbar – bitte nochmal scannen.", "fehler"); return; }
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("OKSHK|" + pub)));
    const x = [...h.subarray(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    zeigen0("Schlüssel deines OFFK3Y-Geräts angekommen", "Prüfzahl: " + x.slice(0, 4) + "-" + x.slice(4) + "\nSie muss mit der Prüfzahl auf deinem OFFK3Y-Gerät übereinstimmen. Sobald sie fest eingebaut ist, werden alle Anfragen von der Homepage nur noch für dein Gerät verschlossen.");
    speichern(); chatListeZeigen(); if (offenerChat === CHAT_SERVER) blasenZeigen();
    melde("Schlüssel angekommen – Prüfzahl steht im SERVER-Chat.", "ok");
  }
  function zeigen0(titel, text) { merken({ wer: CHAT_SERVER, r: "ein", art: "hinweis", text: titel, tx: text, s: "ok", t: Date.now(), neu: true }); }
  async function sperrCode(text) {
    if (!lies("ist_admin", false)) { melde("Das ist ein Admin-Code – nur im Admin-OFFK3Y."); return; }
    if (text.startsWith("OKSHS1.")) {
      const pub = String(text).slice(7);
      if (!/^[A-Za-z0-9_-]{86,88}$/.test(pub)) { melde("Dieser Schlüssel-Code ist beschädigt."); return; }
      const v = await tagApi("/api/tag/shop/vorschlag", { codec_sig: pub }, melde);
      if (!v || !v.ok) { melde((v && v.fehler) || "Server nicht erreichbar – bitte nochmal scannen."); return; }
      const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("OKSHS|" + pub)));
      const x = [...h.subarray(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      merken({ wer: CHAT_SERVER, r: "ein", art: "hinweis", text: "Sperr-Schlüssel deines OFFK3Y-Geräts angekommen", tx: "Prüfzahl: " + x.slice(0, 4) + "-" + x.slice(4) + "\nSobald sie fest eingebaut ist, kannst du Geräte vom OFFK3Y-Gerät aus sperren.", s: "ok", t: Date.now(), neu: true });
      speichern(); chatListeZeigen(); if (adminChat(offenerChat)) blasenZeigen();
      melde("Sperr-Schlüssel angekommen – Prüfzahl steht im SERVER-Chat.");
      return;
    }
    const m = /^OKSP1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(text));
    if (!m) { melde("Dieser Sperr-Code ist beschädigt."); return; }
    const r = await tagApi("/api/tag/shop/sperren", { b: td.decode(vonB64u(m[1])), s: m[2] }, melde);
    const ok = !!(r && r.ok), kur = ok && r.kurier;
    merken({ wer: CHAT_SERVER, r: "ein", art: "hinweis", text: ok ? (kur ? "Kurier gesperrt" : "Gerät gesperrt") : "Sperren ging nicht",
             tx: ok ? (kur ? "Gesperrt: Kurier " + r.kurier + " – kann nichts mehr abholen und bekommt keine Post. Seine Kontakte sehen ihn als gesperrt. Entsperren nur in der Offline-Werkstatt."
               : "Gesperrt: Gerät " + (r.gesperrt || []).join(", ") + " – ab sofort kein Tagescode mehr. Entsperren nur in der Offline-Werkstatt.") : String((r && r.fehler) || "Server nicht erreichbar"),
             s: ok ? "ok" : "rot", t: Date.now(), neu: true });
    speichern(); chatListeZeigen(); if (adminChat(offenerChat)) blasenZeigen();
    melde(ok ? (kur ? "Kurier gesperrt ✓" : "Gerät gesperrt ✓") : String((r && r.fehler) || "Sperren ging nicht"));
  }
  async function nachrichtSenden(text) {
    if (!lies("ist_admin", false)) { melde("Das ist ein Admin-Code – nur im Admin-OFFK3Y."); return; }
    const m = /^OKSN1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)(?:\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+))?$/.exec(String(text));
    if (!m) { melde("Dieser Nachrichten-Code ist beschädigt."); return; }
    if (!m[3]) { melde("Bitte das Admin-OFFK3Y-Gerät aktualisieren – Nachrichten brauchen jetzt den unterschriebenen Kopf."); return; }
    melde("Wird verschickt …");
    const r = await tagApi("/api/tag/shop/nachricht", { b: td.decode(vonB64u(m[1])), s: m[2], k: td.decode(vonB64u(m[3])), s2: m[4] }, melde);
    const ok = !!(r && r.ok);
    merken({ wer: CHAT_SERVER, r: "ein", art: "hinweis", text: ok ? "Nachricht verschickt" : "Nachricht ging nicht",
             tx: ok ? "An " + r.n + (r.n === 1 ? " Kurier" : " Kuriere") + " – Ende-zu-Ende verschlüsselt, kommt dort als „Nachricht von OFFK3Y“ an." : String((r && r.fehler) || "Server nicht erreichbar"),
             s: ok ? "ok" : "rot", t: Date.now(), neu: true });
    speichern(); chatListeZeigen(); if (adminChat(offenerChat)) blasenZeigen();
    melde(ok ? "Nachricht verschickt ✓" : String((r && r.fehler) || "Nachricht ging nicht"));
  }
  async function statusZeigen() {
    if (!lies("ist_admin", false)) return;
    if (!(await schluessel())) { melde("Shop-Postfach fehlt auf diesem Handy."); return; }
    melde("Status wird geholt …");
    const a = await rufen("status");
    if (!a || !a.ok || !a.status) { melde((a && a.fehler) || "Status nicht geladen – bitte nochmal."); return; }
    const namen = {};
    try { for (const k of (typeof kontakte !== "undefined" ? kontakte : [])) if (k && k.adresse && k.name) namen[String(k.adresse).toLowerCase()] = String(k.name).slice(0, 40); } catch (x) {   }
    for (const k of a.status.k || []) if (namen[k.a]) k.n = namen[k.a];
    const code = "OKST2." + await problemVerschluesseln(JSON.stringify(a.status), ADMIN_CODEC_FEST, "BVP4");
    if (!codeZeigen(code, "#voll-qr", "#voll-teile", qrMalen, code.length > 3000 ? "lang" : 9)) { melde("Status zu lang zum Anzeigen."); return; }
    vollEintrag = null;
    $("#voll-von").textContent = "Status · " + (a.status.g || []).length + " Geräte · " + (a.status.k || []).length + " Kuriere";
    $("#voll-info").textContent = "Mit dem Center deines Admin-OFFK3Y-Geräts scannen – dort kannst du sperren und Nachrichten schreiben";
    $("#b-voll-weg").classList.add("weg"); document.querySelector("#voll .voll-knoepfe").classList.add("einzeln");
    $("#voll").classList.remove("gold"); $("#voll").classList.remove("weg");
    kameraStop();
  }
  { const k = document.createElement("button"); k.id = "m-admin-status"; k.type = "button"; k.className = "weg"; k.textContent = "Status für OFFK3Y-Gerät";
    const p = document.getElementById("m-problem-knopf"); if (p) p.insertAdjacentElement("afterend", k);
    k.onclick = () => { try { zeigeBereich("chats"); } catch (x) {   } statusZeigen().catch(() => melde("Status ging nicht.")); };
    const zeigenOb = () => k.classList.toggle("weg", !lies("ist_admin", false));
    const m = document.getElementById("s-menue"); if (m && window.MutationObserver) new MutationObserver(zeigenOb).observe(m, { attributes: true, attributeFilter: ["class"] });
    setTimeout(zeigenOb, 0);
    const st = document.createElement("style");
    st.textContent = "#m-admin-status{display:block;width:100%;margin:10px 0 4px;padding:13px 14px;min-height:0;border:1px solid var(--ok-gold,#e8b830);border-radius:0;background:rgba(232,184,48,.05);" +
      "color:var(--ok-gold,#e8b830);font:500 12px var(--mono);letter-spacing:.16em;text-transform:uppercase;text-align:center}#m-admin-status.weg{display:none}";
    document.head.appendChild(st); }
  window.shopPostfach = { lauf, pruefzahl, zeigen, codecSchluessel, antwortSenden, sperrCode, statusZeigen, nachrichtSenden };
})();
