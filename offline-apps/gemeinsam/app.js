(function () {
  "use strict";
  const OK = {};
  window.OK = OK;
  const $ = OK.$ = (s, w) => (w || document).querySelector(s);
  OK.$$ = (s, w) => Array.prototype.slice.call((w || document).querySelectorAll(s));
  OK.esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[z]));
  OK.id = () => { const u = crypto.getRandomValues(new Uint8Array(9)); let s = ""; for (const b of u) s += ("0" + b.toString(16)).slice(-2); return s; };
  OK.warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const enc = new TextEncoder(), dec = new TextDecoder();
  OK.enc = enc; OK.dec = dec;
  const NAME = (document.documentElement.getAttribute("data-app") || "app").replace(/[^a-z0-9-]/g, "");
  OK.app = NAME;

  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((ok, nein) => {
      const r = indexedDB.open("offk3y-" + NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nein(r.error);
    });
    return dbP;
  }
  OK.lies = async (k) => { const d = await db(); return new Promise((ok, nein) => { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); };
  OK.schreib = async (k, v) => { const d = await db(); return new Promise((ok, nein) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); }); };
  OK.alleSchluessel = async () => { const d = await db(); return new Promise((ok, nein) => { const r = d.transaction("kv").objectStore("kv").getAllKeys(); r.onsuccess = () => ok(r.result || []); r.onerror = () => nein(r.error); }); };
  OK.loesche = async (k) => { const d = await db(); return new Promise((ok, nein) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = () => ok(); t.onerror = () => nein(t.error); }); };

  let gkP = null;
  function geraet() {
    if (!gkP) gkP = (async () => {
      try {
        let k = await OK.lies("_geraet");
        if (k) return k;
        k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        await OK.schreib("_geraet", k);
        return (await OK.lies("_geraet")) ? k : null;
      } catch (x) { return null; }
    })().then((k) => { if (!k) gkP = null; return k; });
    return gkP;
  }
  let K = null;
  async function zu(u8) {
    let innen = false;
    if (K) { const iv2 = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv2 }, K, u8)); u8 = new Uint8Array(12 + c.length); u8.set(iv2); u8.set(c, 12); innen = true; }
    const o = await zuGeraet(u8); if (innen) o.k = 1; return o;
  }
  async function zuGeraet(u8) {
    const k = await geraet();
    if (!k) throw new Error("Der sichere Speicher dieses Geräts antwortet nicht");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, u8)) };
  }
  async function auf(o) {
    if (!o) return null;
    let u8 = o.roh;
    if (!u8) { const k = await geraet(); if (!k) throw new Error("Geraeteschluessel fehlt"); u8 = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: o.iv }, k, o.ct)); }
    if (o.k) { if (!K) throw new Error("gesperrt"); u8 = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u8.subarray(0, 12) }, K, u8.subarray(12))); }
    return u8;
  }
  OK.geheimLesen = async (k, ersatz) => { const o = await OK.lies(k); if (!o) return ersatz === undefined ? null : ersatz; return JSON.parse(dec.decode(await auf(o))); };
  OK.geheimSchreiben = async (k, v) => OK.schreib(k, await zu(enc.encode(JSON.stringify(v))));
  OK.blobSchreiben = async (k, blob) => { const u8 = new Uint8Array(await blob.arrayBuffer()); const o = await zu(u8); o.typ = blob.type || "application/octet-stream"; return OK.schreib(k, o); };
  OK.blobLesen = async (k) => { const o = await OK.lies(k); if (!o) return null; return new Blob([await auf(o)], { type: o.typ || "application/octet-stream" }); };

  OK.zeige = (id) => {
    for (const s of OK.$$(".seite")) s.classList.toggle("weg", s.id !== id);
    try { if (window.ok2Hintergrund) window.ok2Hintergrund.wecken(); } catch (x) {   }
    OK.sx();
  };
  OK.sx = () => { try { if (window.strichschrift) window.strichschrift.neu(); } catch (x) {   } };
  OK.datum = (ts, mitZeit) => {
    const d = new Date(ts), z = (n) => ("0" + n).slice(-2);
    return z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear() + (mitZeit ? " · " + z(d.getHours()) + ":" + z(d.getMinutes()) : "");
  };
  OK.groesse = (b) => b < 1024 ? b + " B" : b < 1048576 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(1).replace(".", window.SPRACHE === "en" ? "." : ",") + " MB";

  let blattZuFn = null;
  OK.blatt = (html, beimZu) => {
    const b = $("#blatt"), s = $("#schleier");
    b.innerHTML = html; b.classList.remove("weg"); s.classList.remove("weg"); b.scrollTop = 0;
    blattZuFn = beimZu || null;
    for (const z of OK.$$("[data-zu]", b)) z.addEventListener("click", OK.blattZu);
    OK.sx();
    return b;
  };
  OK.blattZu = () => {
    const b = $("#blatt"); if (!b || b.classList.contains("weg")) return;
    b.classList.add("weg"); $("#schleier").classList.add("weg"); b.innerHTML = "";
    const f = blattZuFn; blattZuFn = null; if (f) try { f(); } catch (x) {   }
  };
  OK.frage = (titel, text, jaText, rot) => new Promise((ok) => {
    let antwort = false;
    OK.blatt('<h2 class="sx-name">' + OK.esc(titel) + '</h2><p class="text">' + text + '</p>' +
      '<button class="knopf ' + (rot ? "rot" : "voll") + '" id="f-ja">' + OK.esc(jaText || "Ja") + '</button><button class="knopf" data-zu>Abbrechen</button>', () => ok(antwort));
    $("#f-ja").addEventListener("click", () => { antwort = true; OK.blattZu(); });
  });
  OK.meldung = (text, gross) => {
    try { if (/^(Fehler|Ging nicht|Kopieren ging nicht|Kamera nicht|Der sichere Speicher|Verbindung ließ)/.test(text)) window.OKLader.merke("Fehler", text); } catch (x) {   }
    let m = $("#meldung");
    if (!m) { m = document.createElement("div"); m.id = "meldung"; document.body.appendChild(m); }
    m.textContent = text; m.classList.toggle("gross", !!gross); m.classList.add("an");
    clearTimeout(OK.meldung.uhr); OK.meldung.uhr = setTimeout(() => m.classList.remove("an"), gross ? 4500 : 2600);
  };

  let strom = null;
  OK.kameraAn = async (video, breit) => {
    OK.kameraAus();
    strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: breit || 1920 }, height: { ideal: Math.round((breit || 1920) * 9 / 16) } }, audio: false });
    video.setAttribute("playsinline", ""); video.muted = true; video.srcObject = strom;
    try { await video.play(); } catch (x) {   }
    return strom;
  };
  OK.kameraAus = () => {
    if (strom) { for (const t of strom.getTracks()) t.stop(); strom = null; }
    for (const v of OK.$$("video")) if (v.srcObject && !v.dataset.eigen) v.srcObject = null;
  };
  OK.kameraFehlerText = "Kamera nicht erlaubt. Einstellungen → Apps → Safari → Kamera → „Erlauben“.";
  OK.standbild = (video, max) => {
    const w0 = video.videoWidth, h0 = video.videoHeight, f = Math.min(1, (max || 4096) / Math.max(w0, h0));
    const c = document.createElement("canvas"); c.width = Math.round(w0 * f); c.height = Math.round(h0 * f);
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    return c;
  };
  OK.alsBlob = (canvas, typ, q) => new Promise((ok) => canvas.toBlob((b) => ok(b), typ || "image/jpeg", q || .92));
  OK.bildLaden = (blob) => new Promise((ok, nein) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = u; });
  OK.qrLesen = (video, leinwand) => {
    if (!video.videoWidth || !window.jsQR) return null;
    const w = Math.min(960, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth);
    leinwand.width = w; leinwand.height = h;
    const g = leinwand.getContext("2d"); g.drawImage(video, 0, 0, w, h);
    try { const r = window.jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" }); return r && r.data ? r.data : null; } catch (x) { return null; }
  };
  OK.qrSvg = (text, ecc) => {
    const bytes = Array.prototype.map.call(enc.encode(String(text)), (x) => String.fromCharCode(x)).join("");
    const q = window.qrcode(0, ecc || "M"); q.addData(bytes, "Byte"); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z";
    return '<svg class="qr" viewBox="0 0 ' + (n + 8) + " " + (n + 8) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  };

  const UEB_PRAEFIX = "OFFK3Y-UEBERGABE2:", UEB_AAD = "OFFK3Y-UEBERGABE2|", V_SCHLUESSEL = "offk3y-verbindung2";
  const BILD_Q = [0.92, 0.88, 0.84, 0.8, 0.74], BILD_MAX = 900000;
  const TON_MAX = 8000000;
  const BILD_PLAN = { foto: { seiten: [1536, 1280, 1024], ziel: 700000 }, dokument: { seiten: [1536, 1280, 1024], ziel: 700000 } };
  let verbindung = null;
  const MIT_SCHLUESSEL = 10;
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const hex = (u8) => Array.from(u8, (b) => ("0" + b.toString(16)).slice(-2)).join("");
  OK.uebergabeVerpacken = async (v, inhalt, mitSchluessel) => {
    const k = await crypto.subtle.importKey("raw", unb64(v.k), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(UEB_AAD + v.a) }, k, enc.encode(JSON.stringify(inhalt))));
    const alles = new Uint8Array(12 + ct.length); alles.set(iv); alles.set(ct, 12);
    const kopf = { a: v.a, n: String(document.title || NAME).slice(0, 40) };
    if (mitSchluessel) kopf.k = v.k;
    return UEB_PRAEFIX + b64(enc.encode(JSON.stringify(kopf))) + "." + b64(alles);
  };
  function verbindungNeu() { return { a: hex(crypto.getRandomValues(new Uint8Array(8))), k: b64(crypto.getRandomValues(new Uint8Array(32))), g: 0 }; }
  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function verkleinern(q, zw, zh) {
    let w = q.naturalWidth || q.width, h = q.naturalHeight || q.height, akt = q, alt = null;
    while (w > zw * 2 && h > zh * 2) {
      const c = leinwand(w / 2, h / 2), g = c.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(akt, 0, 0, c.width, c.height);
      if (alt) { alt.width = 0; alt.height = 0; }
      alt = c; akt = c; w = c.width; h = c.height;
    }
    const z = leinwand(zw, zh), g = z.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.fillStyle = "#fff"; g.fillRect(0, 0, z.width, z.height); g.drawImage(akt, 0, 0, z.width, z.height);
    if (alt) { alt.width = 0; alt.height = 0; }
    return z;
  }
  async function bildKlein(quelle, plan) {
    let bild = quelle, url = null;
    if (quelle && typeof quelle.arrayBuffer === "function") { bild = await OK.bildLaden(quelle); url = bild.src; }
    try {
      const w0 = bild.naturalWidth || bild.width, h0 = bild.naturalHeight || bild.height;
      if (!w0 || !h0) throw new Error("Bild ließ sich nicht lesen");
      let bester = null;
      for (const seite of plan.seiten) {
        const f = Math.min(1, seite / Math.max(w0, h0)), c = verkleinern(bild, w0 * f, h0 * f);
        try {
          for (const q of BILD_Q) {
            const b = await OK.alsBlob(c, "image/jpeg", q);
            if (!b || b.type !== "image/jpeg") continue;
            if (!bester || b.size < bester.size) bester = b;
            if (b.size <= plan.ziel) return "image/jpeg," + b64(new Uint8Array(await b.arrayBuffer()));
          }
        } finally { c.width = 0; c.height = 0; }
      }
      if (bester && bester.size <= BILD_MAX) return "image/jpeg," + b64(new Uint8Array(await bester.arrayBuffer()));
      throw new Error("Bild zu groß");
    } finally { if (url) URL.revokeObjectURL(url); }
  }
  function execKopie(t) {
    const f = document.createElement("textarea"); f.value = t; f.setAttribute("readonly", ""); f.style.position = "fixed"; f.style.top = "-1000px"; f.style.opacity = "0";
    document.body.appendChild(f); f.select(); f.setSelectionRange(0, t.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
    document.body.removeChild(f);
    return ok;
  }
  function textJetztKopieren(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => execKopie(t)); } catch (x) {   }
    return Promise.resolve(execKopie(t));
  }
  function kopierKnopf(t) {
    return new Promise((ok) => {
      let erg = false;
      OK.blatt('<h2 class="sx-name">Fast fertig</h2><p class="text">Tippe auf „Kopieren“. Danach in OFFK3Y den Chat öffnen und unten in die <b>Eingabeleiste</b> lange drücken → <b>Einsetzen</b>.</p>' +
        '<button class="knopf voll" id="ueb-kopieren">Kopieren</button><button class="knopf" data-zu>Abbrechen</button>', () => ok(erg));
      $("#ueb-kopieren").addEventListener("click", () => { textJetztKopieren(t).then((x) => { erg = !!x; OK.blattZu(); }); });
    });
  }
  let ablageAb = 0, ablageNachVerlassen = false;
  OK.ablageLeeren = () => {
    ablageAb = 0; ablageNachVerlassen = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(" ").catch(() => {}); return; } } catch (x) {   }
    try { execKopie(" "); } catch (x) {   }
  };
  OK.ablageSpaeterLeeren = (ms) => {
    ablageAb = Date.now() + (ms || 0);
    setTimeout(() => {
      if (!ablageAb || Date.now() < ablageAb) return;
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(" ").then(() => { ablageAb = 0; }, () => {   }); } catch (x) {   }
    }, (ms || 0) + 100);
  };
  OK.ablageNachVerlassenLeeren = () => {   };
  function sperreSichtbar() {
    const w = document.documentElement, f = document.getElementById("fake");
    return w.classList.contains("sp-an") || w.classList.contains("fake-kulisse") || !!(f && !f.classList.contains("weg"));
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { ablageAb = 0; ablageNachVerlassen = false; } });
  document.addEventListener("click", (e) => {
    if (!ablageAb || Date.now() < ablageAb || sperreSichtbar()) return;
    const t = e.target && e.target.closest ? e.target : null;
    if (t && (t.closest("#aus-offk3y-unten") || t.closest("input, textarea, [contenteditable], [data-kopie], .kopie-knopf"))) return;
    OK.ablageLeeren();
  }, true);
  function zwischenablage(textP) {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      let item = null;
      try { item = new window.ClipboardItem({ "text/plain": textP.then((t) => new Blob([t], { type: "text/plain" })) }); } catch (x) { item = null; }
      if (item) return navigator.clipboard.write([item]).then(() => true, () => textP.then((t) => textJetztKopieren(t).then((ok) => ok || kopierKnopf(t))));
    }
    return textP.then((t) => textJetztKopieren(t).then((ok) => ok || kopierKnopf(t)));
  }
  OK.perOffkeySenden = (o) => new Promise((fertig) => {
    o = o || {};
    const v = verbindung || verbindungNeu(), n = Number(v.g) || 0, mitSchluessel = n < MIT_SCHLUESSEL;
    const textP = (async () => {
      const inhalt = Object.assign({}, o.daten || {}, { v: 1, art: String(o.art || "text"), quelle: String(document.title || NAME), titel: String(o.titel || "").slice(0, 200), zeit: Date.now() });
      if (o.bild) inhalt.bild = await bildKlein(await o.bild, BILD_PLAN[o.art] || BILD_PLAN.foto);
      if (o.ton) {
        const b = await o.ton;
        if (!b || !b.size) throw new Error("Aufnahme nicht gefunden");
        if (b.size > TON_MAX) throw new Error("Aufnahme zu groß (höchstens " + Math.round(TON_MAX / 1e6) + " MB)");
        inhalt.ton = (String(b.type || "audio/mp4").split(";")[0] || "audio/mp4") + "," + b64(new Uint8Array(await b.arrayBuffer()));
      }
      return OK.uebergabeVerpacken(v, inhalt, mitSchluessel);
    })();
    zwischenablage(textP).then((ok) => {
      if (ok && (mitSchluessel || verbindung !== v)) {
        verbindung = { a: v.a, k: v.k, g: mitSchluessel ? n + 1 : n };
        OK.geheimSchreiben(V_SCHLUESSEL, { a: v.a, k: v.k, g: verbindung.g, zeit: Date.now() }).catch(() => OK.meldung("Verbindung ließ sich nicht speichern."));
      }
      if (ok) OK.meldung("Kopiert ✓\nJetzt in OFFK3Y den Chat öffnen und unten in die Eingabeleiste lange drücken → Einsetzen.", true); else OK.meldung("Nicht kopiert.");
      fertig(!!ok);
    }, (x) => { OK.meldung("Kopieren ging nicht: " + (x && x.message || x)); fertig(false); });
  });
  function verbindungZeigen() {
    OK.blatt('<h2 class="sx-name">OFFK3Y-Verbindung</h2><p class="text">' + (verbindung ? "Diese App ist mit OFFK3Y verbunden. „Für OFFK3Y kopieren“ legt Inhalte verschlüsselt in die Zwischenablage – nur OFFK3Y kann sie lesen."
      : "Diese App verbindet sich beim ersten „Für OFFK3Y kopieren“ von selbst.") +
      ' Kennt OFFK3Y diese App nicht: hier „Neu verbinden“ und dann nochmal kopieren.</p>' +
      '<p class="text"><b>Verbinden:</b> unten „Mit OFFK3Y verbinden“ tippen, dann im OFFK3Y-Codec: Menü → Apps → „App verbinden“ → „Aus Zwischenablage einfügen“.</p>' +
      '<button class="knopf voll" id="v-verbinden">Mit OFFK3Y verbinden</button>' +
      (verbindung ? '<button class="knopf" id="v-neu">Neu verbinden</button>' : "") + '<button class="knopf" data-zu>Schließen</button>');
    $("#v-verbinden").addEventListener("click", () => { OK.blattZu(); verbindenKopieren(); });
    if (verbindung) $("#v-neu").addEventListener("click", async () => {
      verbindung = null; await OK.loesche(V_SCHLUESSEL); OK.blattZu();
      OK.meldung("Beim nächsten „Für OFFK3Y kopieren“ verbindet sich die App neu.");
    });
  }

  const DRUCK_MS = 500, DRUCK_WEG = 10;
  let druckSchluckBis = 0, druckNeu = false;
  document.addEventListener("pointerdown", () => { druckNeu = true; }, true);
  document.addEventListener("click", (e) => { if (Date.now() < druckSchluckBis && !druckNeu) { druckSchluckBis = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  OK.gedrueckt = (box, auswahl, fn) => {
    if (!box) return;
    let d = null;
    const ende = () => { if (d) { clearTimeout(d.uhr); d = null; } };
    box.addEventListener("pointerdown", (e) => {
      if (e.isPrimary === false || (e.pointerType === "mouse" && e.button !== 0)) return;
      const el = e.target.closest ? e.target.closest(auswahl) : null; if (!el || !box.contains(el)) return;
      ende();
      d = { el, x: e.clientX, y: e.clientY, uhr: setTimeout(() => {
        if (!d) return;
        const z = d.el; d = null;
        druckSchluckBis = Date.now() + 1200; druckNeu = false;
        z.classList.add("gedrueckt"); setTimeout(() => z.classList.remove("gedrueckt"), 450);
        try { fn(z); } catch (x) { OK.meldung("Fehler: " + (x && x.message || x)); }
      }, DRUCK_MS) };
    });
    box.addEventListener("pointermove", (e) => { if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRUCK_WEG) ende(); });
    box.addEventListener("pointerup", ende); box.addEventListener("pointercancel", ende);
    box.addEventListener("scroll", ende, { passive: true });
    box.addEventListener("contextmenu", (e) => { if (e.target.closest && e.target.closest(auswahl)) e.preventDefault(); });
  };
  OK.druckMenue = (titel, punkte) => {
    const normal = punkte.filter((p) => p && p[2] !== "rot"), rot = punkte.filter((p) => p && p[2] === "rot");
    OK.blatt('<h2 class="sx-name i18n-nein">' + OK.esc(titel) + "</h2>" +
      normal.map((p, i) => '<button class="m-zeile" data-dm="' + i + '"><span>' + OK.esc(p[0]) + '</span><span class="leise">›</span></button>').join("") +
      rot.map((p, i) => '<button class="knopf rot" data-dr="' + i + '">' + OK.esc(p[0]) + "</button>").join("") + '<button class="knopf" data-zu>Schließen</button>');
    for (const b of OK.$$("[data-dm]", $("#blatt"))) b.addEventListener("click", () => { const p = normal[+b.getAttribute("data-dm")]; OK.blattZu(); p[1](); });
    for (const b of OK.$$("[data-dr]", $("#blatt"))) b.addEventListener("click", () => { const p = rot[+b.getAttribute("data-dr")]; OK.blattZu(); p[1](); });
  };

  const IMP_PRAEFIX = "OFFK3Y-IMPORT1:", IMP_AAD = "OFFK3Y-IMPORT1|", IMP_MAX = 4000000;
  let importArt = null;
  OK.ausOffkey = (o) => { importArt = o || null; };
  OK.importText = (x, max) => String(x == null ? "" : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f؜‎‏‪-‮⁦-⁩]/g, "").slice(0, max || 2000);
  const BILD_PX_MAX = 8000;
  OK.jpegMasse = (u8) => {
    if (!u8 || u8.length < 4 || u8[0] !== 0xff || u8[1] !== 0xd8) return null;
    let i = 2;
    while (i + 3 < u8.length) {
      if (u8[i] !== 0xff) return null;
      while (i < u8.length && u8[i] === 0xff) i++;
      if (i + 2 >= u8.length) return null;
      const m = u8[i];
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i++; continue; }
      if (m === 0xd9 || m === 0xda) return null;
      const len = (u8[i + 1] << 8) | u8[i + 2];
      if (len < 2) return null;
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
        if (i + 7 >= u8.length || len < 8) return null;
        const h = (u8[i + 4] << 8) | u8[i + 5], w = (u8[i + 6] << 8) | u8[i + 7];
        return w && h ? { w, h } : null;
      }
      i += 1 + len;
    }
    return null;
  };
  OK.importBild = (o) => {
    if (!o || typeof o.bild !== "string" || o.bild.length >= IMP_MAX || !/^image\/jpeg,[A-Za-z0-9+/]+={0,2}$/.test(o.bild)) return "";
    let m = null;
    try { m = OK.jpegMasse(unb64(o.bild.slice(11))); } catch (x) { m = null; }
    return m && m.w <= BILD_PX_MAX && m.h <= BILD_PX_MAX ? o.bild : "";
  };
  OK.importBlob = (bild) => { const k = bild.indexOf(","), roh = unb64(bild.slice(k + 1)); return new Blob([roh], { type: bild.slice(0, k) }); };
  function verbindenKopieren() {
    const v = verbindung || verbindungNeu();
    const textP = OK.uebergabeVerpacken(v, { v: 1, art: "verbinden", quelle: String(document.title || NAME), titel: "", zeit: Date.now() }, true);
    zwischenablage(textP).then((ok) => {
      if (!ok) { OK.meldung("Nicht kopiert."); return; }
      ablageNachVerlassen = true;
      verbindung = { a: v.a, k: v.k, g: Number(v.g) || 0 };
      OK.geheimSchreiben(V_SCHLUESSEL, { a: v.a, k: v.k, g: verbindung.g, zeit: Date.now() }).catch(() => OK.meldung("Verbindung ließ sich nicht speichern."));
      OK.meldung("Kopiert ✓\nJetzt im OFFK3Y-Codec: Menü → Apps → „App verbinden“ → „Aus Zwischenablage einfügen“.", true);
    }, (x) => OK.meldung("Kopieren ging nicht: " + (x && x.message || x)));
  }
  async function importEntpacken(text) {
    const t = String(text || "").replace(/\s+/g, "");
    if (t.indexOf(IMP_PRAEFIX) !== 0) throw new Error("Das ist kein Eintrag aus OFFK3Y. In OFFK3Y im Chat bei der Karte auf „In " + (document.title || NAME) + " übernehmen“ tippen, dann hier einsetzen.");
    const teile = t.slice(IMP_PRAEFIX.length).split(".");
    if (teile.length !== 2 || !/^[0-9a-f]{16}$/.test(teile[0]) || t.length > IMP_MAX * 1.5) throw new Error("Der Eintrag ist beschädigt – in OFFK3Y nochmal „übernehmen“ tippen.");
    if (!verbindung) throw new Error("Diese App ist noch nicht mit OFFK3Y verbunden: Schriftzug oben gedrückt halten → „OFFK3Y-Verbindung“ → „Mit OFFK3Y verbinden“.");
    if (teile[0] !== verbindung.a) throw new Error("Dieser Eintrag ist für eine andere App oder eine alte Verbindung. Hier „Mit OFFK3Y verbinden“ (Schriftzug gedrückt halten → „OFFK3Y-Verbindung“), dann in OFFK3Y nochmal „übernehmen“.");
    const roh = unb64(teile[1]);
    if (roh.length < 12 + 16) throw new Error("Der Eintrag ist beschädigt – in OFFK3Y nochmal „übernehmen“ tippen.");
    let o;
    try {
      const k = await crypto.subtle.importKey("raw", unb64(verbindung.k), "AES-GCM", false, ["decrypt"]);
      const klar = await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.subarray(0, 12), additionalData: OK.enc.encode(IMP_AAD + teile[0]) }, k, roh.subarray(12));
      o = JSON.parse(OK.dec.decode(new Uint8Array(klar)));
    } catch (x) { throw new Error("Der Eintrag lässt sich nicht öffnen – in OFFK3Y nochmal „übernehmen“ tippen."); }
    if (!o || typeof o !== "object" || o.v !== 1 || typeof o.art !== "string") throw new Error("Unbekanntes Format.");
    if (!importArt || importArt.arten.indexOf(o.art) < 0) throw new Error("Das gehört nicht in diese App.");
    return o;
  }
  const IMP_GEMERKT = "offk3y-importe", IMP_MERKEN = 50;
  async function importPruefwert(t) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(t))).subarray(0, 16)); }
  async function importListe() { let l = []; try { l = await OK.geheimLesen(IMP_GEMERKT, []); } catch (x) { l = []; } return Array.isArray(l) ? l : []; }
  async function importMerken(p) { const l = (await importListe()).filter((x) => x !== p); l.push(p); await OK.geheimSchreiben(IMP_GEMERKT, l.slice(-IMP_MERKEN)); }
  function importZeigen(o, p) {
    let html = "";
    try { html = importArt.vorschau(o) || ""; } catch (x) { html = ""; }
    OK.blatt('<h2 class="sx-name">Aus OFFK3Y übernehmen</h2>' + html +
      '<button class="knopf voll" id="imp-ok">Übernehmen</button><button class="knopf" data-zu id="imp-nein">Abbrechen</button>');
    $("#imp-nein").addEventListener("click", OK.ablageLeeren);
    $("#imp-ok").addEventListener("click", async () => {
      const b = $("#imp-ok"); if (b.disabled) return; b.disabled = true;
      OK.ablageLeeren();
      OK.blattZu();
      try {
        const r = await importArt.uebernehmen(o);
        if (r !== false) { OK.meldung("Übernommen ✓", true); if (p) importMerken(p).catch(() => {   }); }
      } catch (x) { OK.meldung("Ging nicht: " + (x && x.message || x)); }
    });
  }
  async function importVersuch(text) {
    try {
      const o = await importEntpacken(text);
      const p = await importPruefwert(String(text || "").replace(/\s+/g, ""));
      if ((await importListe()).indexOf(p) >= 0) throw new Error("Diesen Eintrag hast du schon übernommen – er wird nicht doppelt angelegt.");
      importZeigen(o, p); return true;
    } catch (x) { OK.meldung(x && x.message || String(x)); return false; }
  }
  OK.ausOffkeyEinsetzen = () => {
    if (!importArt) return;
    ablageAb = 0;
    const feld = () => {
      OK.blatt('<h2 class="sx-name">Aus OFFK3Y einsetzen</h2><p class="text">In OFFK3Y bei der Karte im Chat „In ' + OK.esc(document.title || NAME) + ' übernehmen“ tippen. Dann hier lange ins Feld drücken → <b>Einsetzen</b>.</p>' +
        '<textarea id="imp-feld" rows="3" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Hier einsetzen"></textarea>' +
        '<button class="knopf voll" id="imp-weiter">Weiter</button><button class="knopf" data-zu>Abbrechen</button>');
      $("#imp-weiter").addEventListener("click", () => { const t = $("#imp-feld").value; OK.ablageLeeren(); OK.blattZu(); importVersuch(t); });
    };
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then((t) => (t && String(t).trim().indexOf(IMP_PRAEFIX) === 0 ? importVersuch(t) : feld()), feld);
        return;
      }
    } catch (x) {   }
    feld();
  };
  const SYMBOL_EINSETZEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10.5l4 4 4-4"/><path d="M5 15.5v3.5h14v-3.5"/></svg>';
  OK.ausOffkeySymbol = (ort) => {
    if (!importArt || !ort || $("#aus-offk3y-unten")) return;
    const neben = ort.classList.contains("plus");
    const b = document.createElement("button"); b.id = "aus-offk3y-unten"; b.type = "button";
    b.className = neben ? "plus plus-zwei" : "plus"; b.setAttribute("aria-label", "Aus OFFK3Y einsetzen"); b.innerHTML = SYMBOL_EINSETZEN;
    b.addEventListener("click", OK.ausOffkeyEinsetzen);
    if (neben) ort.parentNode.insertBefore(b, ort); else ort.appendChild(b);
  };

  const FELD_OHNE = { autocorrect: "off", autocomplete: "off", spellcheck: "false" };
  const KEIN_TEXTFELD = { checkbox: 1, radio: 1, range: 1, file: 1, button: 1, submit: 1, reset: 1, color: 1, hidden: 1, image: 1 };
  function feldHaerten(el) {
    if (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA") return;
    if (el.tagName === "INPUT" && KEIN_TEXTFELD[String(el.getAttribute("type") || "text").toLowerCase()]) return;
    for (const a of Object.keys(FELD_OHNE)) if (el.getAttribute(a) !== FELD_OHNE[a]) el.setAttribute(a, FELD_OHNE[a]);
    if (!el.hasAttribute("autocapitalize")) el.setAttribute("autocapitalize", "off");
  }
  function felderHaerten(w) {
    if (!w || w.nodeType !== 1) return;
    feldHaerten(w);
    for (const el of w.querySelectorAll("input, textarea")) feldHaerten(el);
  }
  felderHaerten(document.documentElement);
  try { new MutationObserver((liste) => { for (const m of liste) for (const n of m.addedNodes) felderHaerten(n); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (x) {   }

  const EIGEN = { _geraet: 1, _sperre: 1, _fehler: 1, _fehler_notfall: 1 };
  const OHNE_ERLAUBT = { notizen: 1, rechner: 1, diktat: 1, kalender: 1, kamera: 1 };
  async function alleNeuVerschluesseln() {
    for (const k of await OK.alleSchluessel()) {
      if (EIGEN[k]) continue;
      const o = await OK.lies(k); if (!o || o.k) continue;
      const roh = await auf(o), neu = await zu(roh); if (o.typ) neu.typ = o.typ;
      await OK.schreib(k, neu);
    }
  }
  async function dbZu() {
    const p = dbP; dbP = null; gkP = null;
    if (p) { try { (await p).close(); } catch (x) {   } }
  }
  OK.start = (fn) => {
    try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (x) {   }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (x) {   }
    $("#schleier").addEventListener("click", OK.blattZu);
    document.addEventListener("visibilitychange", () => { if (document.hidden) OK.kameraAus(); });
    zugangAnTitel();
    const titel = document.title || NAME;
    Promise.resolve().then(async () => {
      if (window.Sperre) {
        const r = await window.Sperre.start({ db: "offk3y-" + NAME, geraet: "_geraet", name: titel, ohneErlaubt: !!OHNE_ERLAUBT[NAME], dbZu,
          meldung: (t) => OK.meldung(t), kameraAus: OK.kameraAus,
          frage: (t, x, ja) => { const p = OK.frage(t, x, ja, true), b = $("#blatt [data-zu]"); if (b && window.spT) b.textContent = window.spT(b.textContent); return p; } });
        K = await crypto.subtle.importKey("raw", r.K, "AES-GCM", false, ["encrypt", "decrypt"]);
        if (r.neu) await alleNeuVerschluesseln();
      }
      try { verbindung = await OK.geheimLesen(V_SCHLUESSEL); if (!verbindung || typeof verbindung.k !== "string" || !/^[0-9a-f]{16}$/.test(verbindung.a || "")) verbindung = null; } catch (x) { verbindung = null; }
      await fn();
    }).then(() => OK.sx()).catch((x) => { OK.meldung("Fehler: " + (x && x.message || x)); });
  };
  OK.zugang = () => {
    const S = window.Sperre; if (!S) return;
    OK.blatt('<div class="sp-i18n"><h2 class="sx-name">Zugang</h2>' + S.zugangHtml() +
      '<button class="m-zeile" id="z-offk3y"><span>OFFK3Y-Verbindung<br><span class="leise klein">' + (verbindung ? "verbunden – „Für OFFK3Y kopieren“" : "nicht verbunden") + '</span></span><span class="leise">›</span></button>' +
      (window.OKLader ? window.OKLader.zeileHtml() : "") +
      (window.spracheZeileHtml ? window.spracheZeileHtml() : "") +
      (S.ohne() ? "" : '<p class="leise klein" style="margin:16px 0 0">Verlässt du die App, ist sie sofort wieder zu.</p>') + '<button class="knopf" data-zu>Schließen</button></div>');
    S.zugangVerbinden($("#blatt"), OK.blattZu);
    $("#z-offk3y").addEventListener("click", verbindungZeigen);
    if (window.OKLader) window.OKLader.verbinden($("#blatt"), OK.blattZu);
  };
  function zugangAnTitel() {
    let uhr = 0, start = null;
    document.addEventListener("pointerdown", (e) => {
      const t = e.target.closest && e.target.closest("#s-haupt .titel, #s-haupt .kopf h1");
      if (!t) return;
      start = { x: e.clientX, y: e.clientY };
      uhr = setTimeout(() => { start = null; geschluckt = Date.now(); OK.zugang(); }, 800);
    }, true);
    let geschluckt = 0;
    document.addEventListener("click", (e) => { if (Date.now() - geschluckt < 1500 && e.target.closest && e.target.closest("#s-haupt .kopf")) { geschluckt = 0; e.stopPropagation(); e.preventDefault(); } }, true);
    const weg = (e) => { if (!start) return; if (e.type === "pointermove" && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) return; clearTimeout(uhr); start = null; };
    document.addEventListener("pointermove", weg, true); document.addEventListener("pointerup", weg, true); document.addEventListener("pointercancel", weg, true);
  }
})();
