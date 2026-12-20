(function () {
  "use strict";
  const MARKE = "\u0000FOTO1:";
  const SEITE = 256, ZIEL = 24000, QUELLE_MAX = 4096;
  const CHAT_SEITE = 512;
  const Q_ALLE = [0.92, 0.86, 0.8, 0.74, 0.68, 0.62];
  const CHAT_STUFEN = {
    s: { plan: [[256, Q_ALLE], [224, Q_ALLE], [192, Q_ALLE]], ziel: 24000 },
    m: { plan: [[CHAT_SEITE, Q_ALLE], [448, Q_ALLE], [384, Q_ALLE]], ziel: 80000 },
    x: { plan: [[1536, [0.9, 0.85, 0.8]], [1280, [0.9, 0.85, 0.8]], [1024, [0.92, 0.86, 0.8, 0.74]], [768, Q_ALLE]], ziel: 176000 }
  };
  const Q_SCHLUESSEL = "qrk_foto_q";
  function fotoQualitaet() { try { const v = localStorage.getItem(Q_SCHLUESSEL); return CHAT_STUFEN[v] ? v : "m"; } catch (x) { return "m"; } }
  const Q_WAHL = [["s", "Klein", "kurzer Code · etwa 20–30 Codes"], ["m", "Gut", "mittlerer Code · etwa 50–80 Codes"], ["x", "Sehr scharf", "langer Code · bis 250 Codes, etwa 35 s"]];
  const TYPEN = { w: "image/webp", j: "image/jpeg" };
  const $ = (s) => document.querySelector(s);
  const SYM = {
    kamera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.4"/></svg>',
    einsetzen: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="5" width="13" height="15.5" rx="1"/><path d="M9 5V3.5h6V5"/><path d="M9 10.5h6M9 14h6M9 17.5h3.5"/></svg>',
    zu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    neu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4.5V8h3.5"/></svg>',
    senden: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l15.5-7.5L15 20l-3-6.5z"/><path d="M12 13.5l7.5-9"/></svg>',
    schnitt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v14h14"/><path d="M3 7h14v14"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    blitz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5.5 13.5H11L10 21l7.5-10.5H12z"/></svg>',
    wechsel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><path d="M9.2 12.6a2.9 2.9 0 0 1 5-1.4l.6.7M14.8 14.4a2.9 2.9 0 0 1-5 1.4l-.6-.7"/><path d="M14.9 9.9v1.9H13M9.1 17.1v-1.9H11"/></svg>',
    drehen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/></svg>'
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const knopfMit = (cls, sym, label) => { const b = el("button", cls, sym); b.type = "button"; b.setAttribute("aria-label", label); return b; };
  const meldeFehler = (t) => { try { if (typeof fehlerZeigen === "function") fehlerZeigen(t); } catch (x) {   } };

  function bildArt(b) {
    if (!b || b.length < 12) return null;
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "image/jpeg";
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
    return null;
  }
  const ABGELEHNT = "[Bild abgelehnt – kein JPEG/WebP]";
  function teilen(text) {
    const s = String(text || ""), i = s.indexOf(MARKE);
    if (i < 0) return { text: s, bild: null };
    const rest = s.slice(i + MARKE.length), k = rest.indexOf(",");
    if (k <= 0) return { text: s.slice(0, i), bild: null };
    const daten = rest.slice(k + 1).replace(/[^A-Za-z0-9+/=]/g, "");
    let kopf = null;
    try { kopf = vonB64(daten.slice(0, 24)); } catch (x) { kopf = null; }
    const art = bildArt(kopf);
    return { text: s.slice(0, i), bild: art ? "data:" + art + ";base64," + daten : null };
  }
  function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); }
  function vonB64(t) { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function zerlegen(text) {
    const s = String(text || ""), i = s.indexOf(MARKE);
    if (i < 0) return null;
    const rest = s.slice(i + MARKE.length), k = rest.indexOf(","), typ = rest.slice(0, k);
    const kenn = Object.keys(TYPEN).find((x) => TYPEN[x] === typ) || "j";
    return { text: s.slice(0, i), kenn: kenn.charCodeAt(0), bytes: vonB64(rest.slice(k + 1)) };
  }
  function zusammen(text, kennCode, bytes) {
    const art = bildArt(bytes);
    if (!art) return String(text || "").indexOf("\u0000KARTE1:") === 0 ? String(text || "") : String(text || "") + (text ? "\n" : "") + ABGELEHNT;
    return text + MARKE + art + "," + b64(bytes);
  }

  function bildLaden(datei) {
    return new Promise((ok, schief) => {
      const i = new Image(), url = URL.createObjectURL(datei);
      i.onload = () => { URL.revokeObjectURL(url); ok(i); };
      i.onerror = () => { URL.revokeObjectURL(url); schief(new Error("kein Bild")); };
      i.src = url;
    });
  }
  function alsLeinwand(quelle, sx, sy, sw, sh, max) {
    const f = Math.min(1, max / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw * f)); c.height = Math.max(1, Math.round(sh * f));
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(quelle, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  function drehen(q, grad) {
    const g90 = ((grad % 360) + 360) % 360; if (!g90) return q;
    const w = q.naturalWidth || q.width, h = q.naturalHeight || q.height, c = document.createElement("canvas"), quer = g90 % 180 !== 0;
    c.width = quer ? h : w; c.height = quer ? w : h;
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    g.translate(c.width / 2, c.height / 2); g.rotate(g90 * Math.PI / 180); g.drawImage(q, -w / 2, -h / 2);
    return c;
  }
  function blobAus(c, typ, q) { return new Promise((ok) => { try { c.toBlob((b) => ok(b), typ, q); } catch (x) { ok(null); } }); }
  async function packen(quelle, art, stufe) {
    const chat = art === "chat", st = chat ? CHAT_STUFEN[stufe && CHAT_STUFEN[stufe] ? stufe : fotoQualitaet()] : null;
    const w = quelle.width, h = quelle.height,
      plan = chat ? st.plan : [[CHAT_SEITE, Q_ALLE], [384, Q_ALLE], [SEITE, Q_ALLE]],
      ziel = chat ? st.ziel : ZIEL;
    for (const [seite, qs] of plan) {
      const c = alsLeinwand(quelle, 0, 0, w, h, seite);
      for (const typ of ["image/webp", "image/jpeg"]) {
        let letzte = null;
        for (const q of qs) {
          const b = await blobAus(c, typ, q);
          if (!b || b.type !== typ) { letzte = null; break; }
          letzte = b;
          if (b.size <= ziel) return b;
        }
        if (letzte && seite === plan[plan.length - 1][0]) return letzte;
      }
    }
    return null;
  }

  function finger(flaeche, zoom, schieb, aktiv) {
    const p = new Map(); let abstand = 0, mitte = null;
    const mess = () => { const [a, b] = [...p.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; };
    flaeche.addEventListener("pointerdown", (e) => { if (aktiv && !aktiv()) return; p.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { flaeche.setPointerCapture(e.pointerId); } catch (x) {   }
      if (p.size === 2) { const m = mess(); abstand = m.d; mitte = m.m; } });
    flaeche.addEventListener("pointermove", (e) => {
      const alt = p.get(e.pointerId); if (!alt) return;
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (p.size === 2) { const m = mess(); if (abstand > 0) zoom(m.d / abstand); if (schieb && mitte) schieb(m.m.x - mitte.x, m.m.y - mitte.y); abstand = m.d; mitte = m.m; }
      else if (p.size === 1 && schieb) schieb(e.clientX - alt.x, e.clientY - alt.y);
    });
    const los = (e) => { p.delete(e.pointerId); abstand = 0; mitte = null; if (p.size === 2) { const m = mess(); abstand = m.d; mitte = m.m; } };
    flaeche.addEventListener("pointerup", los); flaeche.addEventListener("pointercancel", los);
    flaeche.addEventListener("wheel", (e) => { if (aktiv && !aktiv()) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  }

  const fk = el("div", "weg"); fk.id = "cf-foto-kamera"; fk.setAttribute("role", "dialog"); fk.setAttribute("aria-label", "Kamera");
  const video = el("video"); video.setAttribute("playsinline", ""); video.muted = true; video.autoplay = true; fk.appendChild(video);
  const zoomAnz = el("div", "fk-zoom"); fk.appendChild(zoomAnz);
  const bWechsel = el("button", "fk-wechsel", SYM.wechsel); bWechsel.type = "button"; bWechsel.setAttribute("aria-label", "Kamera wechseln"); fk.appendChild(bWechsel);
  const bBlitz = el("button", "fk-blitz weg", SYM.blitz + "<span>Blitz aus</span>"); bBlitz.type = "button"; bBlitz.setAttribute("aria-pressed", "false"); fk.appendChild(bBlitz);
  const fkHinweis = el("p", "fk-hinweis weg"); fk.appendChild(fkHinweis);
  const fkUnten = el("div", "fk-unten");
  const bEinsetzen = knopfMit("fk-rund", SYM.einsetzen, "Foto aus der Kamera einsetzen"), bAusl = knopfMit("fk-ausloeser", "<i></i>", "Foto aufnehmen"), bZu = knopfMit("fk-rund", SYM.zu, "Kamera schließen");
  fkUnten.append(bEinsetzen, bAusl, bZu); fk.appendChild(fkUnten);
  document.body.appendChild(fk);
  let strom = null, ziel = null, zoomF = 1, hwZoom = null, fang = null, torch = false, blitzFoto = false, licht = false, fotoGr = null, lauf = 0, vorne = false;
  function zoomZeigen() { zoomAnz.textContent = zoomF.toFixed(1).replace(".", ",") + "×"; zoomAnz.classList.toggle("an", zoomF > 1.05); }
  function zoomSetzen(f) {
    const max = hwZoom ? hwZoom.max : 5, min = hwZoom ? Math.max(1, hwZoom.min) : 1;
    zoomF = Math.min(max, Math.max(min, f));
    const t = strom && strom.getVideoTracks()[0];
    const spiegel = vorne ? "scaleX(-1) " : "";
    if (hwZoom && t) { t.applyConstraints({ advanced: [{ zoom: zoomF }] }).catch(() => {   }); video.style.transform = spiegel; }
    else video.style.transform = spiegel + "scale(" + zoomF + ")";
    zoomZeigen();
  }
  finger(fk, (f) => zoomSetzen(zoomF * f), null);
  function blitzZeigen() {
    bBlitz.classList.toggle("weg", !(torch || blitzFoto));
    bBlitz.classList.toggle("an", licht); bBlitz.setAttribute("aria-pressed", String(licht));
    bBlitz.querySelector("span").textContent = licht ? "Blitz an" : "Blitz aus";
  }
  bBlitz.onclick = (e) => {
    e.stopPropagation(); licht = !licht; blitzZeigen();
    const t = strom && strom.getVideoTracks()[0];
    if (torch && t) t.applyConstraints({ advanced: [{ torch: licht }] }).catch(() => {   });
  };
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  let schwere = null;
  function lageMessen(ev) { const a = ev.accelerationIncludingGravity; if (a && a.x != null && a.y != null) schwere = { x: IOS ? -a.x : a.x, y: IOS ? -a.y : a.y }; }
  function lageAn() {
    schwere = null;
    if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function") return;
    window.addEventListener("devicemotion", lageMessen);
  }
  function lageAus() { window.removeEventListener("devicemotion", lageMessen); schwere = null; }
  function lageDrehung() {
    if (!schwere) return 0;
    const { x, y } = schwere;
    if (Math.abs(x) < 4.5 && Math.abs(y) < 4.5) return 0;
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? 270 : 90;
    return y < 0 ? 180 : 0;
  }
  function hinweis(t) { fkHinweis.textContent = t || ""; fkHinweis.classList.toggle("weg", !t); }
  async function hauptKameraId() { try { return (typeof hauptRueckKamera === "function" && (await hauptRueckKamera())) || ""; } catch (x) { return ""; } }
  async function kameraAuf(z, vorneWunsch) {
    ziel = z;
    lageAn(); hinweis("");
    vorne = !!vorneWunsch;
    try { if (typeof kameraStop === "function") kameraStop(); } catch (x) {   }
    fk.classList.remove("weg"); zoomF = 1; hwZoom = null; fang = null; torch = false; blitzFoto = false; licht = false; fotoGr = null; video.style.transform = vorne ? "scaleX(-1)" : ""; zoomZeigen(); blitzZeigen();
    const meinLauf = ++lauf;
    try {
      const haupt = vorne ? "" : await hauptKameraId();
      const wahl = haupt ? { deviceId: { exact: haupt } } : { facingMode: { ideal: vorne ? "user" : "environment" } };
      const groesse = { width: { ideal: vorne ? 1920 : 3840 }, height: { ideal: vorne ? 1080 : 2160 } };
      let st;
      try { st = await navigator.mediaDevices.getUserMedia({ video: Object.assign(wahl, groesse), audio: false }); }
      catch (x) { if (!haupt || (x && x.name === "NotAllowedError")) throw x; st = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { ideal: "environment" } }, groesse), audio: false }); }
      if (meinLauf !== lauf || fk.classList.contains("weg")) { st.getTracks().forEach((t) => t.stop()); return; }
      strom = st;
    } catch (x) {
      if (meinLauf !== lauf) return;
      hinweis(x && x.name === "NotAllowedError" ? "Kamera nicht erlaubt – in den Einstellungen freigeben. „Einsetzen“ geht trotzdem." : "Kamera startet gerade nicht. „Einsetzen“ geht trotzdem.");
      return;
    }
    video.srcObject = strom;
    try { await video.play(); } catch (x) {   }
    const t = strom.getVideoTracks()[0];
    if (window.ImageCapture) { try { fang = new ImageCapture(t); } catch (x) { fang = null; } }
    await faehigkeiten(t);
    for (const ms of [600, 1800]) setTimeout(() => { if (meinLauf === lauf && strom) faehigkeiten(strom.getVideoTracks()[0]); }, ms);
    if (!vorne) setTimeout(() => { if (meinLauf === lauf && strom) hauptKamera(meinLauf); }, 900);
  }
  async function hauptKamera(meinLauf) {
    if (torch || blitzFoto || !navigator.mediaDevices.enumerateDevices) return;
    const akt = strom && strom.getVideoTracks()[0]; let aktId = ""; try { aktId = akt.getSettings().deviceId || ""; } catch (x) {   }
    let alle = []; try { alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); } catch (x) { return; }
    const hinten = alle.filter((d) => /back|rück|rueck|environment|hinten/i.test(d.label));
    const hid = await hauptKameraId(), haupt = hinten.find((d) => d.deviceId === hid) || hinten.find((d) => /camera2 0\b/.test(d.label)) || hinten[0];
    if (!haupt || haupt.deviceId === aktId || meinLauf !== lauf) return;
    let s2;
    try {
      strom.getTracks().forEach((x) => x.stop());
      s2 = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: haupt.deviceId }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
    } catch (x) {
      try { s2 = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: aktId } }, audio: false }); } catch (y) { return; }
    }
    if (meinLauf !== lauf) { s2.getTracks().forEach((x) => x.stop()); return; }
    strom = s2; video.srcObject = s2; try { await video.play(); } catch (x) {   }
    const t2 = s2.getVideoTracks()[0]; hwZoom = null; zoomSetzen(1);
    if (window.ImageCapture) { try { fang = new ImageCapture(t2); } catch (x) { fang = null; } }
    await faehigkeiten(t2);
    setTimeout(() => { if (meinLauf === lauf && strom) faehigkeiten(strom.getVideoTracks()[0]); }, 700);
  }
  async function faehigkeiten(t) {
    try {
      const cap = t.getCapabilities ? t.getCapabilities() : null;
      if (cap && cap.zoom && cap.zoom.max > 1 && !hwZoom) hwZoom = { min: cap.zoom.min || 1, max: Math.min(cap.zoom.max, 10) };
      if (cap && cap.torch) torch = true;
    } catch (x) {   }
    if (fang) {
      try {
        const pc = await fang.getPhotoCapabilities();
        if (pc && pc.fillLightMode && pc.fillLightMode.indexOf("flash") >= 0) blitzFoto = true;
        if (pc && pc.imageWidth && pc.imageWidth.max > 0 && pc.imageHeight && pc.imageHeight.max > 0) fotoGr = { w: pc.imageWidth.max, h: pc.imageHeight.max };
      } catch (x) {   }
    }
    blitzZeigen();
  }
  function kameraZu() {
    lauf++;
    lageAus();
    if (strom) { strom.getTracks().forEach((t) => t.stop()); strom = null; }
    video.srcObject = null; fk.classList.add("weg"); fang = null;
  }
  bZu.onclick = () => { kameraZu(); ziel = null; };
  bWechsel.onclick = (e) => { e.stopPropagation(); const z = ziel, v = !vorne; kameraZu(); kameraAuf(z, v); };
  function gespiegelt(c) {
    if (!vorne || !c) return c;
    const s = document.createElement("canvas"); s.width = c.width; s.height = c.height;
    const x = s.getContext("2d"); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return s;
  }
  bAusl.onclick = async () => {
    if (!strom || !video.videoWidth || bAusl.disabled) return;
    bAusl.disabled = true; bAusl.classList.add("blitz");
    const dreh = lageDrehung();
    const z = hwZoom ? 1 : zoomF;
    let c = null;
    if (fang) {
      try {
        const wahl = {};
        if (fotoGr) { wahl.imageWidth = fotoGr.w; wahl.imageHeight = fotoGr.h; }
        if (blitzFoto && licht && !torch) wahl.fillLightMode = "flash";
        const blob = await fang.takePhoto(Object.keys(wahl).length ? wahl : undefined);
        const b = await bildLaden(blob), w = b.naturalWidth, h = b.naturalHeight;
        c = alsLeinwand(b, (w - w / z) / 2, (h - h / z) / 2, w / z, h / z, QUELLE_MAX);
      } catch (x) { c = null; }
    }
    if (!c) {
      const vw = video.videoWidth, vh = video.videoHeight;
      c = alsLeinwand(video, (vw - vw / z) / 2, (vh - vh / z) / 2, vw / z, vh / z, QUELLE_MAX);
    }
    bAusl.disabled = false; bAusl.classList.remove("blitz");
    c = gespiegelt(c);
    if (dreh) c = drehen(c, vorne && dreh % 180 ? 360 - dreh : dreh);
    kameraZu();
    pruefenAuf(c, "kamera");
  };
  async function bildEinsetzen(z, roh) {
    const k = roh.indexOf(",");
    let b;
    try { b = await bildLaden(new Blob([vonB64(roh.slice(k + 1))], { type: roh.slice(0, k) })); } catch (x) { meldeFehler("Dieses Foto lässt sich nicht öffnen."); return; }
    kameraZu(); ziel = z;
    pruefenAuf(alsLeinwand(b, 0, 0, b.naturalWidth, b.naturalHeight, QUELLE_MAX), "einsetzen");
  }
  bEinsetzen.onclick = () => {
    const z = ziel;
    if (!z) return;
    const lesen = navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject(new Error("kein Lesen"));
    lesen.then((t) => {
      if (!window.uebergabe || !window.uebergabe.bildHolen) { meldeFehler("Einsetzen geht mit dieser Fassung nicht."); return; }
      window.uebergabe.bildHolen(t, (roh) => bildEinsetzen(z, roh));
    }, () => meldeFehler("Einsetzen ging nicht – in der Kamera nochmal „Für OFFK3Y kopieren“ tippen."));
  };

  const fp = el("div", "weg"); fp.id = "cf-foto-pruefen"; fp.setAttribute("role", "dialog"); fp.setAttribute("aria-label", "Foto prüfen");
  const fpFlaeche = el("div", "fp-flaeche"), fpBild = el("canvas"); fpFlaeche.appendChild(fpBild); fp.appendChild(fpFlaeche);
  const rahmen = el("div", "fp-rahmen weg");
  for (const e of ["o", "u", "l", "r"]) { const h = el("i", "fp-kante " + e); h.dataset.ecke = e; rahmen.appendChild(h); }
  for (const e of ["lo", "ro", "lu", "ru"]) { const h = el("i", "fp-ecke " + e); h.dataset.ecke = e; rahmen.appendChild(h); }
  fpFlaeche.appendChild(rahmen);
  const fpOben = el("div", "fp-oben"), bSchnitt = el("button", "fp-schnitt", SYM.schnitt + "<span>Zuschneiden</span>"); bSchnitt.type = "button";
  const bDrehen = el("button", "fp-schnitt fp-drehen", SYM.drehen); bDrehen.type = "button"; bDrehen.setAttribute("aria-label", "Foto um 90 Grad drehen");
  const bStudio = el("button", "fp-schnitt fp-studio", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/></svg><span>Bearbeiten</span>'); bStudio.type = "button";
  bStudio.setAttribute("aria-label", "Foto bearbeiten (Filter, Text, Effekte)");
  fpOben.append(el("span", "fp-platz"), bStudio, bDrehen, bSchnitt); fp.appendChild(fpOben);
  const fpUnten = el("div", "fp-unten");
  const fpText = el("textarea", "fp-text"); fpText.rows = 1; fpText.maxLength = 1000; fpText.placeholder = "Text zum Foto (optional)";
  const fpReihe = el("div", "fp-reihe"), schnittReihe = el("div", "fp-reihe weg");
  const bWeg = knopfMit("fk-rund", SYM.zu, "Schließen"), bNeu = knopfMit("fk-rund", SYM.kamera, "Neu aufnehmen"), bLos = knopfMit("fk-rund fp-los", SYM.senden, "Senden");
  const bSchnittWeg = knopfMit("fk-rund", SYM.zu, "Abbrechen"), bSchnittOk = knopfMit("fk-rund fp-los", SYM.ok, "Übernehmen");
  const lab = (b, t) => { const w = el("div", "fp-knopf"); const s = el("small"); s.textContent = t; w.append(b, s); return w; };
  const wNeu = lab(bNeu, "Neu aufnehmen"), wLos = lab(bLos, "Senden");
  const textHoehe = () => { fpText.style.height = "auto"; fpText.style.height = Math.min(fpText.scrollHeight + 2, Math.round(innerHeight * .25)) + "px"; };
  fpText.addEventListener("input", textHoehe);
  fpReihe.append(lab(bWeg, "Schließen"), wNeu, wLos);
  schnittReihe.append(lab(bSchnittWeg, "Abbrechen"), lab(bSchnittOk, "Übernehmen"));
  const qualiReihe = el("div", "fp-quali weg");
  qualiReihe.appendChild(el("p", "fp-q-titel", "In welcher Qualität senden?"));
  for (const q of Q_WAHL) {
    const b = el("button", "fp-q"); b.type = "button"; b.dataset.q = q[0];
    b.appendChild(el("b")).textContent = q[1]; b.appendChild(el("span")).textContent = q[2];
    qualiReihe.appendChild(b);
  }
  const bQualiZu = el("button", "fp-q-zu"); bQualiZu.type = "button"; bQualiZu.textContent = "Abbrechen"; qualiReihe.appendChild(bQualiZu);
  fpUnten.append(fpText, fpReihe, schnittReihe, qualiReihe); fp.appendChild(fpUnten);
  function qualiAus() { qualiReihe.classList.add("weg"); fpReihe.classList.remove("weg"); fp.classList.remove("q-offen"); }
  bQualiZu.onclick = qualiAus;
  document.body.appendChild(fp);
  let bild = null, original = null, herkunft = "", ans = { s: 1, x: 0, y: 0 }, schneiden = false, r = null;
  function lage() {
    const W = fpFlaeche.clientWidth, H = fpFlaeche.clientHeight, k = Math.min(W / bild.width, H / bild.height) * ans.s;
    return { W, H, k, ox: W / 2 - bild.width * k / 2 + ans.x, oy: H / 2 - bild.height * k / 2 + ans.y };
  }
  function malen() {
    if (!bild) return;
    const W = fpFlaeche.clientWidth, H = fpFlaeche.clientHeight, d = window.devicePixelRatio || 1;
    if (fpBild.width !== Math.round(W * d) || fpBild.height !== Math.round(H * d)) { fpBild.width = Math.round(W * d); fpBild.height = Math.round(H * d); }
    const k0 = Math.min(W / bild.width, H / bild.height) * ans.s, mx = Math.max(0, (bild.width * k0 - W) / 2), my = Math.max(0, (bild.height * k0 - H) / 2);
    ans.x = Math.min(mx, Math.max(-mx, ans.x)); ans.y = Math.min(my, Math.max(-my, ans.y));
    const L = lage(), g = fpBild.getContext("2d");
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = "high";
    g.drawImage(bild, L.ox, L.oy, bild.width * L.k, bild.height * L.k);
    bSchnitt.querySelector("span").textContent = bild !== original ? "Original" : "Zuschneiden";
    if (schneiden && r) { rahmen.style.left = r.x + "px"; rahmen.style.top = r.y + "px"; rahmen.style.width = r.w + "px"; rahmen.style.height = r.h + "px"; }
  }
  finger(fpFlaeche, (f) => { ans.s = Math.min(8, Math.max(1, ans.s * f)); malen(); }, (dx, dy) => { ans.x += dx; ans.y += dy; malen(); }, () => !schneiden);
  fpFlaeche.addEventListener("dblclick", () => { if (schneiden) return; ans = ans.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }; malen(); });
  window.addEventListener("resize", () => { if (!fp.classList.contains("weg")) malen(); });
  function pruefenAuf(leinwand, woher) {
    bild = original = leinwand; herkunft = woher; ans = { s: 1, x: 0, y: 0 }; schneidenAus();
    const oeff = ziel && ziel.art === "oeff";
    const wort = oeff ? "Veröffentlichen" : "Senden";
    bLos.innerHTML = SYM.senden; bLos.setAttribute("aria-label", wort); wLos.querySelector("small").textContent = wort;
    fpText.classList.remove("weg");
    fpText.value = (ziel && ziel.text) || "";
    requestAnimationFrame(textHoehe);
    fp.classList.remove("weg");
    requestAnimationFrame(malen);
  }
  function pruefenZu() { fp.classList.add("weg"); qualiAus(); schneidenAus(); bild = original = null; fpText.value = ""; }
  function schneidenAn() {
    const L0 = lage();
    const x0 = Math.max(0, -L0.ox / L0.k), y0 = Math.max(0, -L0.oy / L0.k), x1 = Math.min(bild.width, (L0.W - L0.ox) / L0.k), y1 = Math.min(bild.height, (L0.H - L0.oy) / L0.k);
    ans = { s: 1, x: 0, y: 0 };
    const L = lage();
    r = { x: L.ox + x0 * L.k, y: L.oy + y0 * L.k, w: (x1 - x0) * L.k, h: (y1 - y0) * L.k };
    schneiden = true; rahmen.classList.remove("weg"); fpReihe.classList.add("weg"); schnittReihe.classList.remove("weg"); fpText.classList.add("weg"); bSchnitt.classList.add("weg"); bDrehen.classList.add("weg"); bStudio.classList.add("weg");
    malen();
  }
  function schneidenAus() { schneiden = false; r = null; rahmen.classList.add("weg"); fpReihe.classList.remove("weg"); schnittReihe.classList.add("weg"); fpText.classList.remove("weg"); bSchnitt.classList.remove("weg"); bDrehen.classList.remove("weg"); bStudio.classList.remove("weg"); }
  {
    let start = null;
    rahmen.addEventListener("pointerdown", (e) => {
      if (!schneiden) return;
      e.stopPropagation(); e.preventDefault();
      start = { x: e.clientX, y: e.clientY, r: Object.assign({}, r), ecke: e.target.dataset ? e.target.dataset.ecke : "" };
      try { rahmen.setPointerCapture(e.pointerId); } catch (x) {   }
    });
    rahmen.addEventListener("pointermove", (e) => {
      if (!start) return;
      e.stopPropagation();
      const L = lage(), minX = L.ox, minY = L.oy, maxX = L.ox + bild.width * L.k, maxY = L.oy + bild.height * L.k, MIN = 36;
      const dx = e.clientX - start.x, dy = e.clientY - start.y, a = start.r;
      let x0 = a.x, y0 = a.y, x1 = a.x + a.w, y1 = a.y + a.h;
      if (!start.ecke) { const w = a.w, h = a.h; x0 = Math.min(maxX - w, Math.max(minX, a.x + dx)); y0 = Math.min(maxY - h, Math.max(minY, a.y + dy)); x1 = x0 + w; y1 = y0 + h; }
      else {
        const k = start.ecke;
        if (k.indexOf("l") >= 0) x0 = Math.min(x1 - MIN, Math.max(minX, a.x + dx)); else if (k.indexOf("r") >= 0) x1 = Math.max(x0 + MIN, Math.min(maxX, a.x + a.w + dx));
        if (k.indexOf("o") >= 0) y0 = Math.min(y1 - MIN, Math.max(minY, a.y + dy)); else if (k.indexOf("u") >= 0) y1 = Math.max(y0 + MIN, Math.min(maxY, a.y + a.h + dy));
      }
      r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; malen();
    });
    const ende = () => { start = null; };
    rahmen.addEventListener("pointerup", ende); rahmen.addEventListener("pointercancel", ende);
  }
  bSchnitt.onclick = () => {
    if (!bild) return;
    if (bild !== original) { bild = original; ans = { s: 1, x: 0, y: 0 }; malen(); return; }
    schneidenAn();
  };
  bDrehen.onclick = () => {
    if (!bild) return;
    const war = bild === original;
    original = drehen(original, 90); bild = war ? original : drehen(bild, 90);
    ans = { s: 1, x: 0, y: 0 }; malen();
  };
  bSchnittWeg.onclick = () => { schneidenAus(); malen(); };
  bSchnittOk.onclick = () => {
    if (!r) return;
    const L = lage(), x0 = Math.max(0, (r.x - L.ox) / L.k), y0 = Math.max(0, (r.y - L.oy) / L.k);
    const w = Math.min(bild.width - x0, r.w / L.k), h = Math.min(bild.height - y0, r.h / L.k);
    if (w >= 8 && h >= 8) bild = alsLeinwand(bild, x0, y0, w, h, QUELLE_MAX);
    schneidenAus(); ans = { s: 1, x: 0, y: 0 }; malen();
  };
  bStudio.onclick = () => {
    if (!bild || schneiden || !window.FotoStudio) return;
    window.FotoStudio.oeffnen(bild, { maxSeite: 2048, gold: true, ohneOffk3y: !!(ziel && ziel.art === "oeff") }).then((c) => {
      if (!c || !bild) return;
      bild = original = c; ans = { s: 1, x: 0, y: 0 }; malen();
    });
  };
  bWeg.onclick = () => { pruefenZu(); ziel = null; };
  bNeu.onclick = () => { const z = ziel; if (z) z.text = fpText.value; pruefenZu(); ziel = z; kameraAuf(z); };
  bLos.onclick = () => {
    if (!bild || !ziel || bLos.disabled) return;
    if (ziel.art !== "chat") { los(null); return; }
    if (herkunft === "kamera") { los(fotoQualitaet()); return; }
    const v = fotoQualitaet();
    for (const b of qualiReihe.querySelectorAll(".fp-q")) b.classList.toggle("an", b.dataset.q === v);
    fpReihe.classList.add("weg"); qualiReihe.classList.remove("weg"); fp.classList.add("q-offen");
  };
  qualiReihe.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".fp-q"); if (b) { qualiAus(); los(b.dataset.q); } });
  async function los(stufe) {
    if (!bild || !ziel || bLos.disabled) return;
    const z = ziel, text = fpText.value.trim().slice(0, 1000), quelle = bild;
    bLos.disabled = true;
    try {
      const b = await packen(quelle, z.art, stufe);
      if (!b) { meldeFehler("Das Foto ließ sich nicht verkleinern."); return; }
      const a = MARKE + b.type + "," + b64(new Uint8Array(await b.arrayBuffer()));
      pruefenZu(); ziel = null;
      if (z.fertig) await z.fertig(a, text);
    } finally { bLos.disabled = false; }
  }
  async function umpacken(roh, stufe) {
    const k = roh.indexOf(","), typ = roh.slice(0, k);
    const img = await bildLaden(new Blob([vonB64(roh.slice(k + 1))], { type: typ }));
    const c = alsLeinwand(img, 0, 0, img.naturalWidth, img.naturalHeight, QUELLE_MAX);
    try {
      const b = await packen(c, "chat", stufe);
      if (!b) throw "Das Foto ließ sich nicht verkleinern.";
      return b.type + "," + b64(new Uint8Array(await b.arrayBuffer()));
    } finally { c.width = 0; c.height = 0; }
  }

  let anhang = "";
  function leeren() { anhang = ""; }
  function waehlen(fertig, vorgaben) { kameraAuf(Object.assign({ fertig }, vorgaben || {})); }
  function knoepfeBauen() {
    const platz = $("#oeff-blatt-senden-platz");
    if (platz && !$("#b-cf-foto")) {
      const b = knopfMit("blatt-kamera", SYM.kamera, "Foto veröffentlichen"); b.id = "b-cf-foto";
      platz.parentNode.insertBefore(b, platz);
      b.onclick = () => kameraAuf(beitragZiel());
    }
    const m = $("#b-chat-mikro");
    if (m && !$("#b-chat-foto")) {
      const b = knopfMit("rund foto", SYM.kamera, "Foto senden"); b.id = "b-chat-foto";
      m.parentNode.insertBefore(b, m);
      b.onclick = () => {
        const feld = $("#chat-text");
        waehlen((a, text) => { if (typeof window.fotoSenden === "function") return window.fotoSenden(a, text); }, { art: "chat", text: feld ? feld.value.trim() : "" });
      };
    }
  }
  function beitragZiel() {
    const feld = $("#oeffr-text");
    return {
      art: "oeff", text: feld ? feld.value.trim() : "",
      fertig: async (a, text) => {
          anhang = a;
          try {
            const ok = typeof oeffErstellen === "function" && await oeffErstellen(text, $("#f-oeffr"), $("#b-oeffr-qr"), true);
            if (ok) { if (feld) feld.value = ""; try { if (typeof oeffrKnopf === "function") oeffrKnopf(); } catch (x) {   } try { if (window.oeffBlatt) window.oeffBlatt.zu(); } catch (x) {   } }
            else if (feld && text) feld.value = text;
          } finally { anhang = ""; }
      }
    };
  }

  const gross = document.createElement("div"); gross.id = "cf-gross"; gross.className = "weg";
  gross.innerHTML = '<img id="cf-gross-bild" alt="Foto">';
  gross.onclick = () => gross.classList.add("weg");
  document.body.appendChild(gross);
  function grossZeigen(src) { $("#cf-gross-bild").src = src; gross.classList.remove("weg"); }

  document.addEventListener("visibilitychange", () => { if (document.hidden && strom) kameraZu(); });
  setInterval(() => {
    const h = document.documentElement;
    if (strom && (h.classList.contains("fake-aktiv") || h.classList.contains("kipp-kurz"))) kameraZu();
  }, 300);

  knoepfeBauen(); setTimeout(knoepfeBauen, 0); document.addEventListener("DOMContentLoaded", knoepfeBauen);

  const Q_TEXT = {
    s: "Kleines Foto (256 px), kurzer Film mit etwa 20–30 Codes – schnell gescannt.",
    m: "Gutes Foto (512 px), Film mit etwa 50–80 Codes.",
    x: "Sehr scharfes Foto (bis 1536 px), langer Film mit bis zu 250 Codes – ein Durchlauf etwa 35 Sekunden."
  };
  function qualiZeigen() {
    const v = fotoQualitaet(), t = $("#m-foto-q-text");
    for (const b of document.querySelectorAll("[data-foto-q]")) { const an = b.dataset.fotoQ === v; b.classList.toggle("an", an); b.setAttribute("aria-pressed", an ? "true" : "false"); }
    if (t) t.textContent = Q_TEXT[v];
  }
  function qualiBauen() {
    const w = $("#m-foto-q");
    if (!w || w.dataset.fertig) return;
    w.dataset.fertig = "1";
    w.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-foto-q]");
      if (!b) return;
      try { localStorage.setItem(Q_SCHLUESSEL, b.dataset.fotoQ); } catch (x) {   }
      qualiZeigen();
    });
    qualiZeigen();
  }
  qualiBauen(); document.addEventListener("DOMContentLoaded", qualiBauen);
  window.codecFoto = { MARKE, waehlen, beitragEinsetzen: (roh) => bildEinsetzen(beitragZiel(), roh), teilen, zerlegen, zusammen, anhang: () => anhang, leeren, grossZeigen, Q_WAHL, qualitaet: fotoQualitaet, umpacken,
    offen: () => !fk.classList.contains("weg") || !fp.classList.contains("weg") || !gross.classList.contains("weg") };
})();
