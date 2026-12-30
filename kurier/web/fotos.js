(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const STUFE_CHAT = { seite: 4096, q: 0.92 }, STUFE_OEFF = { seite: 4096, q: 0.92 };
  const B64_MAX = 40000000;
  const QUELLE_MAX = 4096;
  const SYM = {
    kamera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.4"/></svg>',
    fotos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
    zu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    neu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4.5V8h3.5"/></svg>',
    senden: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l15.5-7.5L15 20l-3-6.5z"/><path d="M12 13.5l7.5-9"/></svg>',
    schnitt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v14h14"/><path d="M3 7h14v14"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    blitz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5.5 13.5H11L10 21l7.5-10.5H12z"/></svg>',
    wechsel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><path d="M9.2 12.6a2.9 2.9 0 0 1 5-1.4l.6.7M14.8 14.4a2.9 2.9 0 0 1-5 1.4l-.6-.7"/><path d="M14.9 9.9v1.9H13M9.1 17.1v-1.9H11"/></svg>'
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const knopfMit = (cls, sym, label) => { const b = el("button", cls, sym); b.type = "button"; b.setAttribute("aria-label", label); return b; };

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
  window.leinwandDrehen = drehen;
  async function alsJpeg(leinwand, stufe) {
    let seite = stufe.seite, q = stufe.q, r;
    for (;;) {
      const c = alsLeinwand(leinwand, 0, 0, leinwand.width, leinwand.height, seite);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", q));
      r = { blob, w: c.width, h: c.height };
      if (!blob || blob.size * 4 / 3 <= B64_MAX || (q <= 0.6 && seite <= 1000)) break;
      if (q > 0.6) q -= 0.08; else seite = Math.round(seite * 0.85);
    }
    if (!r.blob) throw new Error("Foto konnte nicht vorbereitet werden");
    return r;
  }

  const urls = new Map();
  async function fotoUrl(id) {
    if (urls.has(id)) return urls.get(id);
    const b = await tonHolen(id);
    if (!b) return null;
    const u = URL.createObjectURL(b); urls.set(id, u); return u;
  }
  function flaecheFuellen(e, id) {
    fotoUrl(id).then((u) => { if (u) e.style.backgroundImage = 'url("' + u + '")'; else e.classList.add("fehlt"); }).catch(() => e.classList.add("fehlt"));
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

  const fk = el("div", "weg"); fk.id = "foto-kamera"; fk.setAttribute("role", "dialog"); fk.setAttribute("aria-label", "Kamera");
  const video = el("video"); video.setAttribute("playsinline", ""); video.muted = true; video.autoplay = true; fk.appendChild(video);
  const zoomAnz = el("div", "fk-zoom"); fk.appendChild(zoomAnz);
  const bWechsel = el("button", "fk-wechsel", SYM.wechsel); bWechsel.type = "button"; bWechsel.setAttribute("aria-label", "Kamera wechseln"); fk.appendChild(bWechsel);
  const bBlitz = el("button", "fk-blitz weg", SYM.blitz + "<span>Blitz aus</span>"); bBlitz.type = "button"; bBlitz.setAttribute("aria-pressed", "false"); fk.appendChild(bBlitz);
  const fkUnten = el("div", "fk-unten");
  const bFotos = knopfMit("fk-rund", SYM.fotos, "Aus Fotos"), bAusl = knopfMit("fk-ausloeser", "<i></i>", "Foto aufnehmen"), bZu = knopfMit("fk-rund", SYM.zu, "Kamera schließen");
  fkUnten.append(bFotos, bAusl, bZu); fk.appendChild(fkUnten);
  const VN_MAX_S = 600, VN_MAX_BYTES = 524288000, VN_SEITE = 480, VN_BITS = 5000000, VN_TON = 128000, VID_LANG = 1920;
  const fkModus = el("div", "fk-modus"), bmFoto = el("button", "an", "Foto"), bmVideo = el("button", "", "Video");
  bmFoto.type = bmVideo.type = "button"; fkModus.append(bmFoto, bmVideo); fk.appendChild(fkModus);
  const fkZeit = el("div", "fk-zeit weg"); fk.appendChild(fkZeit);
  const lw = el("canvas", "fk-loch weg"); lw.width = lw.height = VN_SEITE; fk.insertBefore(lw, zoomAnz);
  const lwG = lw.getContext("2d");
  document.body.appendChild(fk);
  let strom = null, ziel = null, zoomF = 1, hwZoom = null, fang = null, torch = false, blitzFoto = false, licht = false, fotoGr = null, lauf = 0, vorne = false;
  let weitAn = false, weitIds = null, weitNr = 0, linseLaeuft = false;
  const bWeit = el("button", "fk-weit weg", "0,5×"); bWeit.type = "button"; bWeit.setAttribute("aria-label", "Weitwinkel"); fk.appendChild(bWeit);
  function zoomZeigen() { zoomAnz.textContent = zoomF.toFixed(1).replace(".", ",") + "×"; zoomAnz.classList.toggle("an", zoomF > 1.05); }
  function zoomSetzen(f) {
    if (!linseLaeuft && !vorne && strom) {
      if (!weitAn && f < 0.85 && weitIds && weitIds.length) { linseSetzen(true); return; }
      if (weitAn && f > 1.5) { linseSetzen(false); return; }
    }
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
    try { if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function") DeviceMotionEvent.requestPermission().catch(() => {   }); } catch (x) {   }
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
  async function kameraAuf(z, vorneWunsch, nochmal) {
    ziel = z;
    lageAn();
    vorne = vorneWunsch === undefined ? (z && z.video ? false : !!(z && z.profil)) : !!vorneWunsch;
    try { if (typeof kameraStop === "function") kameraStop(); } catch (x) {   }
    fk.classList.remove("weg"); zoomF = 1; hwZoom = null; fang = null; torch = false; blitzFoto = false; licht = false; fotoGr = null; video.style.transform = vorne ? "scaleX(-1)" : ""; zoomZeigen(); blitzZeigen();
    const vid = !!(z && z.video && videoMoeglich(z));
    modusZeigen(z);
    weitAn = false; weitNr = 0; fokusPunkt = false; fokusRing.classList.add("weg"); bWeit.classList.add("weg");
    const meinLauf = ++lauf;
    let s = null;
    try {
      const haupt = vorne ? "" : await hauptKameraId();
      if (meinLauf !== lauf) return;
      const wahl = haupt ? { deviceId: { exact: haupt } } : { facingMode: { ideal: vorne ? "user" : "environment" } };
      if (vid) {
        window.mikroFreigabe = true;
        try {
          const basis = { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
          const id = typeof handyMikro === "function" ? await handyMikro() : null;
          s = await navigator.mediaDevices.getUserMedia({ video: Object.assign(wahl, VN_KAMERA), audio: id ? Object.assign({ deviceId: { exact: id } }, basis) : basis });
          const ton = s.getAudioTracks()[0];
          if (!id && ton && typeof istBtMikro === "function" && istBtMikro(ton)) {
            const id2 = await handyMikro();
            if (id2) { try { const s2 = await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ deviceId: { exact: id2 } }, basis) }); s.removeTrack(ton); ton.stop(); s.addTrack(s2.getAudioTracks()[0]); } catch (x) {   } }
          }
        }
        finally { window.mikroFreigabe = false; document.documentElement.classList.remove("kc-vorhang"); }
      } else s = await navigator.mediaDevices.getUserMedia({ video: Object.assign(wahl, { width: { ideal: vorne ? 1920 : 3840 }, height: { ideal: vorne ? 1080 : 2160 } }), audio: false });
    } catch (x) {
      if (meinLauf !== lauf) return;
      const name = (x && x.name) || "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        melde(vid ? "Kamera oder Mikrofon nicht erlaubt – in den Einstellungen freigeben." : "Kamera nicht erlaubt – in den Einstellungen freigeben. „Aus Fotos“ geht trotzdem.", "fehler");
      } else if (!nochmal) {
        setTimeout(() => { if (meinLauf === lauf && ziel === z) kameraAuf(z, vorne, true); }, 500);
      } else melde("Kamera konnte gerade nicht starten – bitte nochmal versuchen. „Aus Fotos“ geht trotzdem.", "fehler");
      return;
    }
    if (meinLauf !== lauf) { try { s.getTracks().forEach((x) => x.stop()); } catch (x) {   } return; }
    strom = s;
    video.srcObject = strom;
    try { await video.play(); } catch (x) {   }
    if (vid) leinwandAn();
    const t = strom.getVideoTracks()[0];
    if (!vid && window.ImageCapture) { try { fang = new ImageCapture(t); } catch (x) { fang = null; } }
    await faehigkeiten(t);
    for (const ms of [600, 1800]) setTimeout(() => { if (meinLauf === lauf && strom) faehigkeiten(strom.getVideoTracks()[0]); }, ms);
    if (!vorne && !vid) setTimeout(() => { if (meinLauf === lauf && strom) hauptKamera(meinLauf); }, 900);
    if (!vorne) weitwinkelSuchen().then(() => { if (meinLauf === lauf && strom) weitZeigen(); });
  }
  const VN_KAMERA = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } };
  let maler = 0;
  function leinwandMalen() {
    maler = requestAnimationFrame(leinwandMalen);
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) return;
    const W = lw.width, H = lw.height, z = hwZoom ? 1 : zoomF;
    let sw = vw / z, sh = vh / z;
    if (sw / sh > W / H) sw = sh * W / H; else sh = sw * H / W;
    lwG.save(); lwG.imageSmoothingQuality = "high";
    if (vorne) { lwG.translate(W, 0); lwG.scale(-1, 1); }
    try { lwG.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H); } catch (x) {   }
    lwG.restore();
  }
  function leinwandGroesse() {
    const vw = video.videoWidth || 1080, vh = video.videoHeight || 1920, f = Math.min(1, VID_LANG / Math.max(vw, vh));
    const w = Math.max(2, Math.round(vw * f / 2) * 2), h = Math.max(2, Math.round(vh * f / 2) * 2);
    if (lw.width !== w || lw.height !== h) { lw.width = w; lw.height = h; }
  }
  function leinwandAn() { cancelAnimationFrame(maler); leinwandGroesse(); lw.classList.add("voll"); lwG.fillStyle = "#000"; lwG.fillRect(0, 0, lw.width, lw.height); lw.classList.remove("weg"); fk.classList.add("vn"); leinwandMalen(); }
  function leinwandAus() { cancelAnimationFrame(maler); maler = 0; lw.classList.add("weg"); fk.classList.remove("vn"); }
  async function vnKameraTauschen() {
    if (lw.dataset.tauscht) return;
    lw.dataset.tauscht = "1";
    const neu = !vorne;
    try {
      const haupt = neu ? "" : await hauptKameraId();
      const s2 = await navigator.mediaDevices.getUserMedia({ video: Object.assign(haupt ? { deviceId: { exact: haupt } } : { facingMode: { ideal: neu ? "user" : "environment" } }, VN_KAMERA), audio: false });
      if (!strom) { s2.getTracks().forEach((x) => x.stop()); return; }
      const ton = strom.getAudioTracks();
      strom.getVideoTracks().forEach((x) => x.stop());
      vorne = neu; weitAn = false; weitNr = 0; fokusPunkt = false; fokusRing.classList.add("weg"); strom = new MediaStream(s2.getVideoTracks().concat(ton));
      video.srcObject = strom; hwZoom = null; zoomF = 1; torch = false; licht = false; zoomSetzen(1); blitzZeigen(); if (vorne) weitZeigen(); else weitwinkelSuchen().then(() => weitZeigen());
      try { await video.play(); } catch (x) {   }
      faehigkeiten(strom.getVideoTracks()[0]);
    } catch (x) { melde("Kamera ließ sich nicht wechseln.", "fehler"); }
    finally { delete lw.dataset.tauscht; }
  }
  function videoMoeglich(z) { return !!(z && !z.profil && window.MediaRecorder && (z.ziel === "chat" || z.ziel === "oeff")); }
  function modusZeigen(z) {
    const vid = !!(z && z.video);
    fkModus.classList.toggle("weg", !videoMoeglich(z));
    bmFoto.classList.toggle("an", !vid); bmVideo.classList.toggle("an", vid);
    bAusl.classList.toggle("video", vid); bAusl.setAttribute("aria-label", vid ? "Video aufnehmen" : "Foto aufnehmen");
    bFotos.setAttribute("aria-label", vid ? "Video aus der Galerie" : "Aus Fotos");
    fkZeit.textContent = "0:00 / " + zeitText(VN_MAX_S); fkZeit.classList.toggle("weg", !vid);
  }
  function modusWechseln(vid) {
    if (!ziel || rec || !!ziel.video === vid) return;
    const z = ziel, v = vid ? false : vorne; z.video = vid; kameraZu(); kameraAuf(z, v);
  }
  bmFoto.onclick = (e) => { e.stopPropagation(); modusWechseln(false); };
  bmVideo.onclick = (e) => { e.stopPropagation(); modusWechseln(true); };
  let rec = null, recTeile = [], recStart = 0, recUhr = 0, recWeg = false, recGr = 0;
  const zeitText = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function vnFormat() {
    for (const f of ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]) {
      try { if (MediaRecorder.isTypeSupported(f)) return f; } catch (x) {   }
    }
    return "";
  }
  function aufnahmeZeigen(an) {
    bAusl.classList.toggle("nimmt", an); fk.classList.toggle("vn-nimmt", an);
    fkModus.classList.toggle("unsichtbar", an);
  }
  function videoAusloeser() {
    if (rec) { if (rec.state === "recording") rec.stop(); return; }
    if (!strom || !lw.captureStream) { if (strom) melde("Dieses Handy kann hier kein Video aufnehmen.", "fehler"); return; }
    const format = vnFormat();
    let bild = null;
    try {
      bild = lw.captureStream(25);
      const spur = new MediaStream(bild.getVideoTracks().concat(strom.getAudioTracks()));
      rec = new MediaRecorder(spur, Object.assign(format ? { mimeType: format } : {}, { videoBitsPerSecond: VN_BITS, audioBitsPerSecond: VN_TON }));
    } catch (x) { rec = null; if (bild) bild.getTracks().forEach((t) => t.stop()); melde("Dieses Handy kann hier kein Video aufnehmen.", "fehler"); return; }
    recTeile = []; recGr = 0; recWeg = false;
    const r0 = rec;
    r0.ondataavailable = (ev) => {
      if (!ev.data || !ev.data.size) return;
      recTeile.push(ev.data); recGr += ev.data.size;
      if (recGr > VN_MAX_BYTES * 0.9 && r0.state === "recording") r0.stop();
    };
    r0.onstop = () => {
      const teile = recTeile, weg = recWeg, d = Math.min(VN_MAX_S, (Date.now() - recStart) / 1000), typ = String(r0.mimeType || format || "video/webm").split(";")[0];
      clearInterval(recUhr); rec = null; recTeile = []; aufnahmeZeigen(false);
      bild.getTracks().forEach((t) => t.stop());
      if (weg || !teile.length) return;
      const blob = new Blob(teile, { type: typ });
      if (d < 0.6) { melde("Zu kurz – Knopf antippen, aufnehmen, nochmal antippen.", "fehler"); return; }
      kameraZu();
      videoPruefenAuf(blob, Math.round(d * 1000), standBlob);
    };
    r0.start(); recStart = Date.now(); aufnahmeZeigen(true);
    let standBlob = null;
    setTimeout(() => { if (rec === r0) lw.toBlob((b) => { standBlob = b; }, "image/jpeg", 0.8); }, 700);
    try { if (navigator.vibrate) navigator.vibrate(20); } catch (x) {   }
    recUhr = setInterval(() => {
      const s = (Date.now() - recStart) / 1000;
      fkZeit.textContent = zeitText(Math.min(s, VN_MAX_S)) + " / " + zeitText(VN_MAX_S);
      if (s >= VN_MAX_S && r0.state === "recording") r0.stop();
    }, 200);
  }
  async function hauptKameraId() { return (await hauptRueckKamera()) || ""; }
  async function hauptKamera(meinLauf) {
    if (torch || blitzFoto || weitAn || linseLaeuft || !navigator.mediaDevices.enumerateDevices) return;
    const akt = strom && strom.getVideoTracks()[0]; let aktId = ""; try { aktId = akt.getSettings().deviceId || ""; } catch (x) {   }
    let alle = []; try { alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); } catch (x) { return; }
    const hinten = alle.filter((d) => /back|rück|rueck|environment|hinten/i.test(d.label));
    const hid = await hauptRueckKamera(), haupt = hinten.find((d) => d.deviceId === hid) || hinten.find((d) => /camera2 0\b/.test(d.label)) || hinten[0];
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
  async function weitwinkelSuchen() {
    if (weitIds) return weitIds;
    try {
      const haupt = await hauptKameraId();
      const fm = (c) => (c && c.facingMode) || [];
      const alle = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.label && d.deviceId !== haupt);
      const hinten = [];
      for (const d of alle) {
        let c = null; try { c = d.getCapabilities ? d.getCapabilities() : null; } catch (x) { c = null; }
        if (fm(c).includes("user") || (!fm(c).includes("environment") && !/back|rück|rueck|hinten|environment|rear/i.test(d.label))) continue;
        const fest = !!(c && c.focusMode && c.focusMode.length && c.focusMode.indexOf("continuous") < 0);
        const lampe = !!(c && c.torch);
        hinten.push({ id: d.deviceId, wert: (fest ? 2 : 0) + (lampe ? 0 : 1), nr: +((d.label.match(/(\d+)/) || [0, 99])[1]) });
      }
      hinten.sort((a, b) => (b.wert - a.wert) || (a.nr - b.nr));
      const gemerkt = lies("weitwinkel1", "");
      weitIds = hinten.map((h) => h.id).sort((a, b) => (b === gemerkt) - (a === gemerkt));
    } catch (x) { weitIds = []; }
    return weitIds;
  }
  function weitZeigen() {
    const da = !vorne && weitIds && weitIds.length > 0;
    bWeit.classList.toggle("weg", !da); bWeit.classList.toggle("an", weitAn);
    bWeit.textContent = weitAn ? "1×" : "0,5×"; bWeit.setAttribute("aria-label", weitAn ? "Normale Kamera" : "Weitwinkel");
  }
  async function linseSetzen(weit, naechste) {
    if (linseLaeuft || vorne || !strom) return;
    const ids = await weitwinkelSuchen(); if (weit && !ids.length) return;
    linseLaeuft = true;
    const meinLauf = lauf, vid = !!(ziel && ziel.video);
    if (weit && naechste && weitAn) weitNr = (weitNr + 1) % ids.length;
    const id = weit ? ids[weitNr % ids.length] : await hauptKameraId();
    const alt = strom.getVideoTracks()[0]; let altId = ""; try { altId = alt.getSettings().deviceId || ""; } catch (x) {   }
    const groesse = vid ? VN_KAMERA : { width: { ideal: 3840 }, height: { ideal: 2160 } };
    let s2 = null;
    try {
      if (licht && torch && alt) { try { await alt.applyConstraints({ advanced: [{ torch: false }] }); } catch (x) {   } }
      strom.getVideoTracks().forEach((x) => x.stop());
      s2 = await navigator.mediaDevices.getUserMedia({ video: Object.assign(id ? { deviceId: { exact: id } } : { facingMode: { ideal: "environment" } }, groesse), audio: false });
    } catch (x) {
      try { s2 = await navigator.mediaDevices.getUserMedia({ video: Object.assign(altId ? { deviceId: { exact: altId } } : { facingMode: { ideal: "environment" } }, groesse), audio: false }); weit = weitAn; } catch (y) { s2 = null; }
    }
    if (!s2 || meinLauf !== lauf || !strom) { if (s2) s2.getTracks().forEach((x) => x.stop()); linseLaeuft = false; return; }
    strom = new MediaStream(s2.getVideoTracks().concat(strom.getAudioTracks()));
    video.srcObject = strom; try { await video.play(); } catch (x) {   }
    weitAn = !!weit; if (weitAn && id) schreib("weitwinkel1", id);
    hwZoom = null; zoomF = 1; torch = false; blitzFoto = false; fotoGr = null;
    const t = strom.getVideoTracks()[0];
    if (!vid && window.ImageCapture) { try { fang = new ImageCapture(t); } catch (x) { fang = null; } }
    zoomSetzen(1); fokusZurueck();
    await faehigkeiten(t);
    if (licht && torch) { try { await t.applyConstraints({ advanced: [{ torch: true }] }); } catch (x) {   } }
    else if (!torch) licht = false;
    blitzZeigen(); weitZeigen();
    setTimeout(() => { if (meinLauf === lauf && strom) faehigkeiten(strom.getVideoTracks()[0]); }, 700);
    linseLaeuft = false;
  }
  bWeit.onclick = (e) => { e.stopPropagation(); linseSetzen(!weitAn); };
  bWeit.addEventListener("contextmenu", (e) => { e.preventDefault(); if (weitAn) linseSetzen(true, true); });

  const fokusRing = el("i", "fk-fokus weg"); fk.appendChild(fokusRing);
  let fokusSeit = 0, fokusPunkt = false, ruhe = null;
  function fokusZurueck() {
    if (!fokusPunkt) return; fokusPunkt = false; fokusRing.classList.add("weg");
    const t = strom && strom.getVideoTracks()[0]; if (!t || !t.getCapabilities) return;
    let c = {}; try { c = t.getCapabilities() || {}; } catch (x) { c = {}; }
    const z = {};
    if ("pointsOfInterest" in c) z.pointsOfInterest = [{ x: 0.5, y: 0.5 }];
    if (c.focusMode && c.focusMode.indexOf("continuous") >= 0) z.focusMode = "continuous";
    if (c.exposureMode && c.exposureMode.indexOf("continuous") >= 0) z.exposureMode = "continuous";
    if (Object.keys(z).length) t.applyConstraints({ advanced: [z] }).catch(() => {   });
  }
  function fokusTippen(ev) {
    const t = strom && strom.getVideoTracks()[0]; if (!t || !t.getCapabilities) return;
    let c = {}; try { c = t.getCapabilities() || {}; } catch (x) { c = {}; }
    const fl = ziel && ziel.video && !lw.classList.contains("weg") ? lw : video, r = fl.getBoundingClientRect();
    const bw = fl === lw ? lw.width : video.videoWidth, bh = fl === lw ? lw.height : video.videoHeight; if (!bw || !bh || !r.width) return;
    const fuell = fl === lw ? Math.min(r.width / bw, r.height / bh) : Math.max(r.width / bw, r.height / bh);
    let x = (ev.clientX - r.left - (r.width - bw * fuell) / 2) / (bw * fuell), y = (ev.clientY - r.top - (r.height - bh * fuell) / 2) / (bh * fuell);
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    if (vorne) x = 1 - x;
    const z = {};
    if ("pointsOfInterest" in c) z.pointsOfInterest = [{ x, y }];
    if (c.focusMode && c.focusMode.indexOf("single-shot") >= 0) z.focusMode = "single-shot";
    else if (c.focusMode && c.focusMode.indexOf("continuous") >= 0) z.focusMode = "continuous";
    if ("pointsOfInterest" in c && c.exposureMode && c.exposureMode.indexOf("continuous") >= 0) z.exposureMode = "continuous";
    if (!Object.keys(z).length) return;
    t.applyConstraints({ advanced: [z] }).catch(() => {   });
    fokusPunkt = true; fokusSeit = Date.now(); ruhe = null;
    fokusRing.style.left = ev.clientX + "px"; fokusRing.style.top = ev.clientY + "px";
    fokusRing.classList.remove("weg"); fokusRing.classList.remove("blink"); void fokusRing.offsetWidth; fokusRing.classList.add("blink");
  }
  let tipp = null;
  fk.addEventListener("pointerdown", (e) => { tipp = e.isPrimary && (e.target === video || e.target === lw || e.target === fk) ? { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId } : null; });
  fk.addEventListener("pointermove", (e) => { if (tipp && (e.pointerId !== tipp.id || Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) > 12)) tipp = null; });
  fk.addEventListener("pointerup", (e) => { if (tipp && e.pointerId === tipp.id && Date.now() - tipp.t < 450) fokusTippen(e); tipp = null; });
  window.addEventListener("devicemotion", (ev) => {
    if (!fokusPunkt || fk.classList.contains("weg") || Date.now() - fokusSeit < 900) return;
    const r = ev.rotationRate, a = ev.acceleration;
    const dreh = r ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0, ruck = a ? Math.hypot(a.x || 0, a.y || 0, a.z || 0) : 0;
    if (dreh > 35 || ruck > 1.6) fokusZurueck();
  });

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
    if (rec) { recWeg = true; try { rec.stop(); } catch (x) {   } }
    leinwandAus();
    lageAus();
    if (strom) { strom.getTracks().forEach((t) => t.stop()); strom = null; }
    lauf++;
    video.srcObject = null; fk.classList.add("weg"); fang = null;
  }
  bZu.onclick = () => { kameraZu(); ziel = null; };
  bWechsel.onclick = (e) => { e.stopPropagation(); if (ziel && ziel.video) { vnKameraTauschen(); return; } const z = ziel, v = !vorne; kameraZu(); kameraAuf(z, v); };
  function gespiegelt(c) {
    if (!vorne || !c) return c;
    const s = document.createElement("canvas"); s.width = c.width; s.height = c.height;
    const x = s.getContext("2d"); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return s;
  }
  function weitergeben(c, woher) {
    if (ziel && ziel.profil) { const f = ziel.profil; ziel = null; f(c); return; }
    pruefenAuf(c, woher);
  }
  window.fotoKameraProfil = (fertig) => kameraAuf({ profil: fertig });
  bAusl.onclick = async () => {
    if (ziel && ziel.video) { videoAusloeser(); return; }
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
    weitergeben(c, "kamera");
  };

  const vs = el("div", "weg"); vs.id = "vn-schnitt"; vs.setAttribute("role", "dialog"); vs.setAttribute("aria-label", "Video zuschneiden");
  const vsOben = el("div", "vs-oben"), vsZu = el("button", "vs-zu", SYM.zu), vsTitel = el("span", "vs-titel", "Zuschneiden");
  vsZu.type = "button"; vsZu.setAttribute("aria-label", "Abbrechen");
  const vsDrehen = el("button", "vs-drehen", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/></svg>');
  vsDrehen.type = "button"; vsDrehen.setAttribute("aria-label", "Video um 90 Grad drehen");
  vsOben.append(vsZu, vsTitel, vsDrehen);
  const vsBild = el("canvas", "vs-bild"); vsBild.width = vsBild.height = VN_SEITE; const vsG = vsBild.getContext("2d");
  const vsZeit = el("div", "vs-zeit"), vsHinweis = el("div", "vs-hinweis", "Rahmen schieben · Klammern kürzen · Bild verschieben");
  const vsStreifen = el("div", "vs-streifen"), vsFenster = el("div", "vs-fenster"), vsBahn = el("div", "vs-bahn"), vsBilder = el("div", "vs-bilder"),
    vsDunkelL = el("i", "vs-dunkel links"), vsDunkelR = el("i", "vs-dunkel rechts"),
    vsRahmen = el("div", "vs-rahmen"), vsKl = el("i", "vs-klammer links"), vsKr = el("i", "vs-klammer rechts"), vsKopf = el("i", "vs-kopf");
  vsRahmen.append(vsKl, vsKr); vsBahn.append(vsBilder, vsDunkelL, vsDunkelR); vsFenster.appendChild(vsBahn); vsStreifen.append(vsFenster, vsRahmen, vsKopf);
  const vsZeile = el("div", "vs-zeile"), vsWeiter = el("button", "vs-zoom", "−"), vsNaeher = el("button", "vs-zoom", "+");
  vsWeiter.type = vsNaeher.type = "button"; vsWeiter.setAttribute("aria-label", "Weniger zoomen"); vsNaeher.setAttribute("aria-label", "Näher zoomen");
  vsZeile.append(vsWeiter, vsZeit, vsNaeher);
  const vsLos = el("button", "vs-los", "Fertig"); vsLos.type = "button";
  const vsWarte = el("div", "vs-warte weg");
  vs.append(vsOben, vsBild, vsZeile, vsStreifen, vsHinweis, vsLos, vsWarte); document.body.appendChild(vs);
  const vsVideo = el("video"); vsVideo.setAttribute("playsinline", ""); vsVideo.preload = "auto";
  let vsDatei = null, vsUrl = null, vsDauer = 0, vsA = 0, vsB = 0, vsAus = { s: 1, x: 0, y: 0 }, vsMaler = 0, vsTon = null, vsQuelle = null, vsZieht = false, vsWandelt = false, vsAbbruch = null;
  let vsZoom = 1, vsZoomMax = 1, vsSicht = 0, vsZoomUhr = 0, vsDreh = 0;
  function vsGroesse() {
    const vw = vsVideo.videoWidth, vh = vsVideo.videoHeight; if (!vw || !vh) return;
    const quer = vsDreh % 180 !== 0, bw = quer ? vh : vw, bh = quer ? vw : vh, f = Math.min(1, VID_LANG / Math.max(bw, bh));
    const w = Math.max(2, Math.round(bw * f / 2) * 2), h = Math.max(2, Math.round(bh * f / 2) * 2);
    if (vsBild.width !== w || vsBild.height !== h) { vsBild.width = w; vsBild.height = h; }
  }
  function vsMalen() {
    vsMaler = requestAnimationFrame(vsMalen);
    const vw = vsVideo.videoWidth, vh = vsVideo.videoHeight; if (!vw || !vh) return;
    vsGroesse();
    const W = vsBild.width, H = vsBild.height, quer = vsDreh % 180 !== 0, dw = quer ? H : W, dh = quer ? W : H;
    const sw = vw / vsAus.s, sh = vh / vsAus.s, mx = (vw - sw) / 2, my = (vh - sh) / 2;
    vsAus.x = Math.max(-mx, Math.min(mx, vsAus.x)); vsAus.y = Math.max(-my, Math.min(my, vsAus.y));
    vsG.imageSmoothingQuality = "high";
    vsG.save(); vsG.translate(W / 2, H / 2); vsG.rotate(vsDreh * Math.PI / 180);
    try { vsG.drawImage(vsVideo, mx + vsAus.x, my + vsAus.y, sw, sh, -dw / 2, -dh / 2, dw, dh); } catch (x) {   }
    vsG.restore();
    if (!vsZieht && !vsWandelt && !vsVideo.paused && vsVideo.currentTime >= vsB - 0.03) vsVideo.currentTime = vsA;
    vsKopf.style.left = vsAuf(Math.max(vsA, Math.min(vsB, vsVideo.currentTime))) + "%";
  }
  finger(vsBild, (f) => { vsAus.s = Math.min(4, Math.max(1, vsAus.s * f)); }, (dx, dy) => {
    const r = vsBild.getBoundingClientRect(), q = Math.min(vsVideo.videoWidth, vsVideo.videoHeight) / vsAus.s, k = q / (r.width || 1);
    const w = vsDreh * Math.PI / 180, co = Math.round(Math.cos(w)), si = Math.round(Math.sin(w));
    vsAus.x -= (co * dx + si * dy) * k; vsAus.y -= (co * dy - si * dx) * k;
  }, () => !vsWandelt);
  vsDrehen.onclick = () => { if (!vsWandelt) vsDreh = (vsDreh + 90) % 360; };
  const vsProzent = (t) => (vsDauer ? t / vsDauer : 0) * 100;
  const vsAuf = (t) => (vsDauer ? (t - vsSicht) / (vsDauer / vsZoom) : 0) * 100;
  const vsSek = (s) => (Math.round(s * 10) / 10).toFixed(1).replace(".", ",");
  function vsRahmenSetzen() {
    vsBahn.style.width = vsZoom * 100 + "%"; vsBahn.style.left = -vsProzent(vsSicht) * vsZoom + "%";
    vsDunkelL.style.width = vsProzent(vsA) + "%"; vsDunkelR.style.left = vsProzent(vsB) + "%";
    vsRahmen.style.left = vsAuf(vsA) + "%"; vsRahmen.style.width = (vsAuf(vsB) - vsAuf(vsA)) + "%";
    vsZeit.textContent = zeitText(vsA) + " – " + zeitText(vsB) + " · " + vsSek(vsB - vsA) + " s";
    vsWeiter.disabled = vsZoom <= 1; vsNaeher.disabled = vsZoom >= vsZoomMax - 0.01;
  }
  function vsZoomen(f) {
    if (vsWandelt || !vsDauer) return;
    vsZoom = Math.max(1, Math.min(vsZoomMax, vsZoom * f)); if (vsZoom < 1.01) vsZoom = 1;
    const sp = vsDauer / vsZoom;
    vsSicht = Math.max(0, Math.min(vsDauer - sp, (vsA + vsB) / 2 - sp / 2));
    vs.classList.add("zoomt"); clearTimeout(vsZoomUhr); vsZoomUhr = setTimeout(() => vs.classList.remove("zoomt"), 300);
    vsRahmenSetzen();
  }
  vsWeiter.onclick = () => vsZoomen(0.5); vsNaeher.onclick = () => vsZoomen(2);
  let vsSuchtNach = null;
  function vsSuchen(t) { if (vsVideo.seeking) { vsSuchtNach = t; return; } try { vsVideo.currentTime = t; } catch (x) {   } }
  vsVideo.addEventListener("seeked", () => { if (vsSuchtNach != null) { const t = vsSuchtNach; vsSuchtNach = null; vsSuchen(t); } });
  function vsZiehen(teil, art) {
    let x0 = 0, a0 = 0, b0 = 0, s0 = 0, id = null;
    teil.addEventListener("pointerdown", (ev) => {
      if (vsWandelt || !vsDauer) return;
      ev.stopPropagation(); ev.preventDefault();
      id = ev.pointerId; x0 = ev.clientX; a0 = vsA; b0 = vsB; s0 = vsSicht; vsZieht = true; vsVideo.pause(); vs.classList.add("zieht");
      try { teil.setPointerCapture(id); } catch (x) {   }
    });
    teil.addEventListener("pointermove", (ev) => {
      if (!vsZieht || ev.pointerId !== id) return;
      const sp = vsDauer / vsZoom, dt = (ev.clientX - x0) / (vsStreifen.clientWidth || 1) * sp, MIN = Math.min(1, vsDauer), len = b0 - a0;
      if (art === "film" && vsZoom > 1) { vsSicht = Math.max(0, Math.min(vsDauer - sp, s0 - dt)); vsA = a0 + (vsSicht - s0); vsB = vsA + len; vsSuchen(vsA); }
      else if (art === "mitte" || art === "film") { vsA = Math.max(vsSicht, Math.min(vsSicht + sp - len, a0 + dt)); vsB = vsA + len; vsSuchen(vsA); }
      else if (art === "links") { vsA = Math.max(vsSicht, b0 - VN_MAX_S, Math.min(b0 - MIN, a0 + dt)); vsSuchen(vsA); }
      else { vsB = Math.min(vsSicht + sp, a0 + VN_MAX_S, Math.max(a0 + MIN, b0 + dt)); vsSuchen(vsB); }
      vsRahmenSetzen();
    });
    const los = (ev) => {
      if (!vsZieht || (ev && ev.pointerId !== id)) return;
      vsZieht = false; id = null; vs.classList.remove("zieht");
      vsSuchen(vsA); vsVideo.play().catch(() => {   });
    };
    teil.addEventListener("pointerup", los); teil.addEventListener("pointercancel", los);
  }
  vsZiehen(vsRahmen, "mitte"); vsZiehen(vsKl, "links"); vsZiehen(vsKr, "rechts"); vsZiehen(vsFenster, "film");
  async function vsBilderMachen(url) {
    vsBilder.textContent = "";
    const n = Math.min(48, Math.max(8, Math.round(8 * vsZoomMax))), kacheln = [];
    const KW = 50, KH = 70;
    for (let i = 0; i < n; i++) { const c = el("canvas"); c.width = KW; c.height = KH; vsBilder.appendChild(c); kacheln.push(c); }
    const v2 = el("video"); v2.muted = true; v2.setAttribute("playsinline", ""); v2.preload = "auto"; v2.src = url;
    await new Promise((ok) => { v2.onloadeddata = ok; v2.onerror = ok; setTimeout(ok, 5000); });
    try { await v2.play(); v2.pause(); } catch (x) {   }
    for (let i = 0; i < n; i++) {
      if (vsUrl !== url) break;
      const t = Math.max(0, Math.min(vsDauer - 0.05, (i + 0.5) * vsDauer / n));
      await new Promise((ok) => { const f = () => { v2.removeEventListener("seeked", f); ok(); }; v2.addEventListener("seeked", f); try { v2.currentTime = t; } catch (x) { ok(); } setTimeout(ok, 1500); });
      const vw = v2.videoWidth, vh = v2.videoHeight, sh = Math.min(vh, vw * KH / KW), sw = sh * KW / KH;
      if (sw) try { kacheln[i].getContext("2d").drawImage(v2, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, KW, KH); } catch (x) {   }
    }
    v2.removeAttribute("src"); try { v2.load(); } catch (x) {   }
  }
  function vsSchliessen() {
    if (vsAbbruch) { const a = vsAbbruch; vsAbbruch = null; a(); }
    cancelAnimationFrame(vsMaler); vsMaler = 0; vsWandelt = false; vsZieht = false; vs.classList.remove("zieht");
    try { vsVideo.pause(); } catch (x) {   }
    vsVideo.removeAttribute("src"); try { vsVideo.load(); } catch (x) {   }
    if (vsUrl) { URL.revokeObjectURL(vsUrl); vsUrl = null; }
    vsDauer = 0; vsDatei = null; vs.classList.add("weg");
  }
  vsZu.onclick = () => vsSchliessen();
  async function vnAusGalerie(f) {
    vsSchliessen();
    vsDatei = f;
    const url = URL.createObjectURL(f); vsUrl = url;
    vsVideo.muted = false; vsVideo.src = url;
    let ok = await new Promise((fertig) => { vsVideo.onloadedmetadata = () => fertig(true); vsVideo.onerror = () => fertig(false); setTimeout(() => fertig(vsVideo.readyState > 0), 8000); });
    if (ok && !isFinite(vsVideo.duration)) {
      await new Promise((fertig) => { vsVideo.addEventListener("durationchange", fertig, { once: true }); try { vsVideo.currentTime = 1e9; } catch (x) { fertig(); } setTimeout(fertig, 3000); });
      try { vsVideo.currentTime = 0; } catch (x) {   }
    }
    if (vsUrl !== url) return;
    if (!ok || !isFinite(vsVideo.duration) || vsVideo.duration < 0.6) { vsSchliessen(); melde("Dieses Video lässt sich auf diesem Handy nicht öffnen.", "fehler"); return; }
    vsDauer = vsVideo.duration; vsA = 0; vsB = Math.min(VN_MAX_S, vsDauer); vsAus = { s: 1, x: 0, y: 0 };
    vsZoom = 1; vsSicht = 0; vsDreh = 0; vsZoomMax = vsDauer > VN_MAX_S * 2 ? vsDauer / (VN_MAX_S * 1.5) : 1;
    vsZeile.classList.toggle("lang", vsZoomMax > 1);
    vsHinweis.textContent = vsZoomMax > 1 ? "+ / − zoomen · Film oder Rahmen schieben · Klammern kürzen" : "Rahmen schieben · Klammern kürzen · Bild verschieben";
    vsGroesse(); vsG.fillStyle = "#000"; vsG.fillRect(0, 0, vsBild.width, vsBild.height);
    vs.classList.remove("weg"); vsWarte.classList.add("weg"); vsLos.disabled = false; vsRahmenSetzen();
    cancelAnimationFrame(vsMaler); vsMalen();
    vsVideo.play().catch(() => { vsVideo.muted = true; vsVideo.play().catch(() => {   }); });
    vsBilderMachen(url);
  }
  vsBild.addEventListener("click", () => { if (!vsWandelt && vsVideo.paused) vsVideo.play().catch(() => {   }); });
  function vsTonAn() {
    if (vsTon) return true;
    try {
      vsTon = new (window.AudioContext || window.webkitAudioContext)();
      vsQuelle = vsTon.createMediaElementSource(vsVideo); vsQuelle.connect(vsTon.destination);
      return true;
    } catch (x) { vsTon = null; vsQuelle = null; return false; }
  }
  vsLos.onclick = async () => {
    if (vsWandelt || !vsDauer) return;
    const roh = vsDatei, unveraendert = roh && vsA < 0.05 && vsB > vsDauer - 0.05 && vsAus.s === 1 && !vsAus.x && !vsAus.y && !(vsDreh % 360);
    if (unveraendert && vsDauer <= VN_MAX_S + 0.5 && roh.size <= VN_MAX_BYTES) {
      vsWandelt = true; vsLos.disabled = true;
      let stand = null; try { stand = await new Promise((ok) => vsBild.toBlob(ok, "image/jpeg", 0.8)); } catch (x) { stand = null; }
      const sauber = await videoSaeubern(roh), ms = Math.round(vsDauer * 1000);
      vsWandelt = false; vsLos.disabled = false;
      if (sauber) { vsSchliessen(); videoPruefenAuf(sauber, ms, stand); return; }
    }
    if (!vsBild.captureStream || !window.MediaRecorder) { melde("Dieses Handy kann hier kein Video aufnehmen.", "fehler"); return; }
    const mitTon = vsTonAn();
    if (vsTon && vsTon.state === "suspended") vsTon.resume().catch(() => {   });
    vsWandelt = true; vsLos.disabled = true; vsVideo.muted = false;
    const dauer = vsB - vsA, format = vnFormat(), url = vsUrl;
    vsWarte.textContent = "Wird vorbereitet …"; vsWarte.classList.remove("weg");
    let bild = null, tonZiel = null, r0 = null;
    try {
      bild = vsBild.captureStream(25);
      const spuren = bild.getVideoTracks();
      if (mitTon) { tonZiel = vsTon.createMediaStreamDestination(); vsQuelle.connect(tonZiel); spuren.push(...tonZiel.stream.getAudioTracks()); }
      r0 = new MediaRecorder(new MediaStream(spuren), Object.assign(format ? { mimeType: format } : {}, { videoBitsPerSecond: VN_BITS, audioBitsPerSecond: VN_TON }));
    } catch (x) {
      if (bild) bild.getTracks().forEach((t) => t.stop());
      vsWandelt = false; vsLos.disabled = false; vsWarte.classList.add("weg");
      melde("Dieses Handy kann hier kein Video aufnehmen.", "fehler"); return;
    }
    if (mitTon) try { vsQuelle.disconnect(vsTon.destination); } catch (x) {   }
    const teile = []; let gr = 0, stand = null, abgebrochen = false, kaputt = false, uhr = 0;
    r0.ondataavailable = (ev) => { if (ev.data && ev.data.size) { teile.push(ev.data); gr += ev.data.size; if (gr > VN_MAX_BYTES * 0.9 && r0.state === "recording") r0.stop(); } };
    const gestoppt = new Promise((ok) => { r0.onstop = ok; });
    const stopp = () => { clearInterval(uhr); if (r0.state === "recording") r0.stop(); };
    vsAbbruch = () => { abgebrochen = true; stopp(); };
    vsVideo.pause();
    await new Promise((ok) => { vsVideo.addEventListener("seeked", ok, { once: true }); try { vsVideo.currentTime = vsA; } catch (x) { ok(); } setTimeout(ok, 2000); });
    let t0 = 0;
    try { await vsVideo.play(); } catch (x) { kaputt = true; }
    if (!kaputt && !abgebrochen) {
      r0.start(); t0 = performance.now();
      setTimeout(() => { if (r0.state === "recording") vsBild.toBlob((b) => { stand = b; }, "image/jpeg", 0.8); }, 350);
      uhr = setInterval(() => {
        const t = vsVideo.currentTime;
        vsWarte.textContent = "Wird vorbereitet … " + zeitText(Math.max(0, t - vsA)) + " / " + zeitText(dauer);
        if (t >= vsB - 0.02 || vsVideo.ended || performance.now() - t0 > (dauer + 4) * 1000) stopp();
      }, 120);
      await gestoppt;
    }
    vsAbbruch = null;
    if (bild) bild.getTracks().forEach((t) => t.stop());
    if (tonZiel) try { vsQuelle.disconnect(tonZiel); } catch (x) {   }
    if (mitTon) try { vsQuelle.connect(vsTon.destination); } catch (x) {   }
    if (abgebrochen || vsUrl !== url) return;
    if (kaputt) { vsSchliessen(); melde("Das Video ließ sich nicht abspielen.", "fehler"); return; }
    const ms = Math.round(Math.min(dauer, (performance.now() - t0) / 1000) * 1000);
    const blob = new Blob(teile, { type: String(r0.mimeType || format || "video/webm").split(";")[0] });
    vsSchliessen();
    if (!blob.size || ms < 600) { melde("Das Zuschneiden hat nicht geklappt – bitte nochmal.", "fehler"); return; }
    videoPruefenAuf(blob, Math.min(VN_MAX_S * 1000, ms), stand);
  };
  const datei = el("input"); datei.type = "file"; datei.accept = "image/*"; datei.hidden = true; datei.className = "weg"; document.body.appendChild(datei);
  const mehrereMoeglich = () => !!(ziel && ziel.ziel === "chat" && !ziel.profil);
  bFotos.onclick = () => {
    datei.value = ""; datei.multiple = mehrereMoeglich();
    datei.accept = datei.multiple ? "image/*,video/*" : ziel && ziel.video ? "video/*" : "image/*";
    datei.click();
  };
  datei.onchange = async () => {
    const alle = datei.files ? Array.from(datei.files) : [];
    if (alle.length > 1 && ziel && mehrereMoeglich()) { mehrereSenden(alle, ziel); return; }
    const f = alle[0]; if (!f || !ziel) return;
    if (ziel.video || /^video\//.test(f.type || "")) { if (!videoMoeglich(ziel)) return; ziel.video = true; kameraZu(); vnAusGalerie(f); return; }
    let bild;
    try { bild = await bildLaden(f); } catch (x) { melde("Dieses Foto lässt sich nicht öffnen.", "fehler"); return; }
    kameraZu();
    weitergeben(alsLeinwand(bild, 0, 0, bild.naturalWidth, bild.naturalHeight, QUELLE_MAX), "fotos");
  };

  const fp = el("div", "weg"); fp.id = "foto-pruefen"; fp.setAttribute("role", "dialog"); fp.setAttribute("aria-label", "Foto prüfen");
  const fpFlaeche = el("div", "fp-flaeche"), fpBild = el("canvas"); fpFlaeche.appendChild(fpBild); fp.appendChild(fpFlaeche);
  const fpVideo = el("video", "fp-video-bild"); fpVideo.setAttribute("playsinline", ""); fpVideo.loop = true; fpVideo.disablePictureInPicture = true; fpFlaeche.appendChild(fpVideo);
  fpVideo.onclick = (e) => { e.stopPropagation(); if (fpVideo.paused) fpVideo.play().catch(() => {   }); else fpVideo.pause(); };
  let vDaten = null;
  const rahmen = el("div", "fp-rahmen weg");
  for (const e of ["o", "u", "l", "r"]) { const h = el("i", "fp-kante " + e); h.dataset.ecke = e; rahmen.appendChild(h); }
  for (const e of ["lo", "ro", "lu", "ru"]) { const h = el("i", "fp-ecke " + e); h.dataset.ecke = e; rahmen.appendChild(h); }
  fpFlaeche.appendChild(rahmen);
  const fpOben = el("div", "fp-oben"), bSchnitt = el("button", "fp-schnitt", SYM.schnitt + "<span>Zuschneiden</span>"); bSchnitt.type = "button"; bSchnitt.setAttribute("aria-label", "Zuschneiden");
  const bTarn = el("button", "fp-schnitt fp-tarn", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 10.2V7.6a3.8 3.8 0 0 1 7.6 0v2.6"/><path d="M12 9.4l6 3.3v6.1l-6 3.3-6-3.3v-6.1z"/><circle cx="12" cy="15" r="1.3"/><path d="M12 16.3v2.2"/></svg><span>Getarnt</span>'); bTarn.type = "button"; bTarn.setAttribute("aria-pressed", "false");
  bTarn.setAttribute("aria-label", "Getarnt");
  bTarn.onclick = () => { const an = !bTarn.classList.contains("an"); bTarn.classList.toggle("an", an); bTarn.setAttribute("aria-pressed", String(an)); };
  const bDrehen = el("button", "fp-schnitt fp-drehen", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/></svg>'); bDrehen.type = "button";
  bDrehen.setAttribute("aria-label", "Foto um 90 Grad drehen");
  const bVnSchnitt = el("button", "fp-schnitt fp-vn-schnitt", SYM.schnitt + "<span>Zuschneiden</span>"); bVnSchnitt.type = "button"; bVnSchnitt.setAttribute("aria-label", "Zuschneiden");
  bVnSchnitt.setAttribute("aria-label", "Video zuschneiden oder drehen");
  const bEmpf = el("button", "fp-schnitt fp-empf weg", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"/><path d="M3.5 19c.7-3 2.9-4.6 5.5-4.6s4.8 1.6 5.5 4.6"/><path d="M15.5 6a3 3 0 0 1 0 5.6M17.5 14.6c1.6.6 2.6 2 3 4.4"/></svg><span class="fp-empf-text">Empfänger<b class="fp-empf-zahl"></b></span>');
  bEmpf.type = "button";
  const empfMalen = () => { const z = bEmpf.querySelector(".fp-empf-zahl"); z.textContent = window.oeffBlatt && window.oeffBlatt.kurzText ? window.oeffBlatt.kurzText() : ""; };
  bEmpf.onclick = () => { if (window.oeffBlatt && window.oeffBlatt.vollbild) window.oeffBlatt.vollbild(empfMalen); };
  const bStudio = el("button", "fp-schnitt fp-studio", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/></svg><span>Bearbeiten</span>'); bStudio.type = "button";
  bStudio.setAttribute("aria-label", "Foto bearbeiten (Filter, Text, Effekte)");
  fpOben.append(bTarn, bEmpf, bStudio, bDrehen, bSchnitt, bVnSchnitt); fp.appendChild(fpOben);
  bVnSchnitt.onclick = (e) => { e.stopPropagation(); if (!vDaten) return; fpVideo.pause(); vnAusGalerie(new File([vDaten.blob], "videonotiz", { type: vDaten.blob.type || "video/webm" })); };
  const fpUnten = el("div", "fp-unten");
  const fpText = el("textarea", "fp-text"); fpText.rows = 1; fpText.maxLength = 1000; fpText.placeholder = "Text zum Foto (optional)";
  const fpReihe = el("div", "fp-reihe"), schnittReihe = el("div", "fp-reihe weg");
  const bWeg = knopfMit("fk-rund", SYM.zu, "Schließen"), bNeu = knopfMit("fk-rund", SYM.kamera, "Neu aufnehmen"), bLos = knopfMit("fk-rund fp-los", SYM.senden, "Senden");
  const bSchnittWeg = knopfMit("fk-rund", SYM.zu, "Abbrechen"), bSchnittOk = knopfMit("fk-rund fp-los", SYM.ok, "Übernehmen");
  const lab = (b, t) => { const w = el("div", "fp-knopf"); const s = el("small"); s.textContent = t; w.append(b, s); return w; };
  const wNeu = lab(bNeu, "Neu aufnehmen"), wLos = lab(bLos, "Senden");
  const fpAn = el("button", "fp-an weg", "<small>An</small><b></b><i aria-hidden=\"true\">›</i>"); fpAn.type = "button"; fpUnten.appendChild(fpAn);
  const empfW = el("div", "empf-seite empf-vollbild fp-empf-seite");
  empfW.innerHTML = '<div class="empf-kopf"><button type="button" class="empf-zurueck">‹ Zurück</button><b>Empfänger</b><button type="button" class="empf-fertig">Fertig</button></div>' +
    '<div class="blatt-alle"><span></span><button type="button"></button></div>' +
    '<input type="search" class="empf-suche" placeholder="Kontakt oder Gruppe suchen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<p class="empf-fehler"></p><div class="empf-liste" role="listbox" aria-multiselectable="true"></div>';
  document.body.appendChild(empfW);
  let empfWahl = [];
  const istG = (id) => String(id).startsWith("g:");
  function empfMoegliche() {
    let ks = [], gs = [];
    try { ks = kontakte.filter((k) => k.pub && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse)) && !(typeof kontaktZu === "function" && kontaktZu(k.adresse))).map((k) => ({ id: k.adresse, name: k.name })); } catch (x) { ks = []; }
    try { gs = gruppen.map((g) => ({ id: "g:" + g.id, name: g.name, gruppe: true })); } catch (x) { gs = []; }
    return gs.concat(ks).sort((a, b) => a.name.localeCompare(b.name, "de"));
  }
  function empfListe() {
    const alle = empfMoegliche(), q = empfW.querySelector(".empf-suche").value.trim().toLowerCase();
    const kIds = alle.filter((e) => !e.gruppe).map((e) => e.id), zahl = kIds.filter((id) => empfWahl.includes(id)).length, voll = kIds.length && zahl === kIds.length;
    empfW.querySelector(".blatt-alle span").textContent = empfWahl.length + " gewählt";
    const ab = empfW.querySelector(".blatt-alle button"); ab.textContent = voll ? "Alle abwählen" : "Alle auswählen";
    ab.onclick = () => { empfWahl = voll ? [] : kIds.slice(); empfListe(); };
    const l = empfW.querySelector(".empf-liste"); l.textContent = "";
    for (const e of alle.filter((x) => !q || x.name.toLowerCase().includes(q))) {
      const z = el("button", "blatt-zeile" + (empfWahl.includes(e.id) ? " gewaehlt" : "")); z.type = "button";
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", String(empfWahl.includes(e.id)));
      const n = el("span", "blatt-name"); n.textContent = e.name; z.appendChild(n);
      if (e.gruppe) { const s = el("small"); s.textContent = "Gruppe"; z.appendChild(s); }
      z.onclick = () => {
        const i = empfWahl.indexOf(e.id);
        if (i >= 0) empfWahl.splice(i, 1); else if (istG(e.id) || empfWahl.some(istG)) empfWahl = [e.id]; else empfWahl.push(e.id);
        empfW.querySelector(".empf-fehler").textContent = ""; empfListe();
      };
      l.appendChild(z);
    }
  }
  function anMalen() {
    const anListe = !ziel || ziel.ziel === "oeff" ? [] : (ziel.ziele && ziel.ziele.length ? ziel.ziele : ziel.adr ? [ziel.adr] : []);
    fpAn.querySelector("b").textContent = anListe.length > 1 ? anListe.length + " Empfänger" : anListe.length && typeof nameVon === "function" ? nameVon(anListe[0]) : "";
    fpAn.classList.toggle("weg", !anListe.length); fp.classList.toggle("fp-mit-an", !!anListe.length);
  }
  fpAn.onclick = () => {
    const jetzt = ziel.ziele && ziel.ziele.length ? ziel.ziele : ziel.adr === (typeof CHAT_MEHRERE !== "undefined" ? CHAT_MEHRERE : null) ? (typeof mehrereAn !== "undefined" ? mehrereAn : []) : ziel.adr ? [ziel.adr] : [];
    empfWahl = jetzt.slice(); empfW.querySelector(".empf-suche").value = ""; empfW.querySelector(".empf-fehler").textContent = ""; fpText.blur();
    empfListe(); empfW.classList.add("offen");
  };
  empfW.querySelector(".empf-suche").addEventListener("input", empfListe);
  empfW.querySelector(".empf-zurueck").onclick = () => empfW.classList.remove("offen");
  empfW.querySelector(".empf-fertig").onclick = () => {
    if (!empfWahl.length) { empfW.querySelector(".empf-fehler").textContent = "Bitte mindestens einen Empfänger wählen."; return; }
    if (empfWahl.length === 1) { ziel.adr = empfWahl[0]; delete ziel.ziele; } else { ziel.ziele = empfWahl.slice(); }
    empfW.classList.remove("offen"); anMalen();
  };
  const textHoehe = () => { fpText.style.height = "auto"; fpText.style.height = Math.min(fpText.scrollHeight + 2, Math.round(innerHeight * .25)) + "px"; };
  fpText.addEventListener("input", textHoehe);
  fpReihe.append(lab(bWeg, "Schließen"), wNeu, wLos);
  schnittReihe.append(lab(bSchnittWeg, "Abbrechen"), lab(bSchnittOk, "Übernehmen"));
  fpUnten.append(fpText, fpReihe, schnittReihe); fp.appendChild(fpUnten);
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
  function videoPruefenAuf(blob, d, p) {
    const text = vDaten && !fp.classList.contains("weg") ? fpText.value : null;
    if (vDaten) { try { URL.revokeObjectURL(vDaten.url); } catch (x) {   } }
    vDaten = { blob, d, p, url: URL.createObjectURL(blob) };
    fp.classList.add("fp-video");
    pruefenAuf(null, "kamera");
    if (text !== null) fpText.value = text;
    fpText.placeholder = "Text zum Video (optional)";
    fpVideo.src = vDaten.url; fpVideo.muted = false;
    fpVideo.play().catch(() => { fpVideo.muted = true; fpVideo.play().catch(() => {   }); });
  }
  function pruefenAuf(leinwand, woher) {
    if (leinwand) fp.classList.remove("fp-video");
    if (!fp.classList.contains("fp-video")) fpText.placeholder = "Text zum Foto (optional)";
    bild = original = leinwand; herkunft = woher; ans = { s: 1, x: 0, y: 0 }; schneidenAus();
    wNeu.querySelector("small").textContent = woher === "kamera" ? "Neu aufnehmen" : "Anderes Foto";
    bNeu.innerHTML = woher === "kamera" ? SYM.kamera : SYM.fotos; bNeu.setAttribute("aria-label", woher === "kamera" ? "Neu aufnehmen" : "Anderes Foto");
    const oeff = ziel && ziel.ziel === "oeff";
    bLos.setAttribute("aria-label", oeff ? "Veröffentlichen" : "Senden"); wLos.querySelector("small").textContent = oeff ? "Veröffentlichen" : "Senden";
    fpText.value = (ziel && ziel.text) || "";
    bTarn.classList.toggle("unsichtbar", oeff);
    bTarn.classList.toggle("weg", oeff);
    bEmpf.classList.toggle("weg", !oeff); if (oeff) empfMalen();
    anMalen(); empfW.classList.remove("offen"); requestAnimationFrame(textHoehe);
    const tarnAn = !oeff && ((typeof verdecktAn !== "undefined" && verdecktAn) || (ziel && ziel.adr && typeof rubbelImmer === "function" && rubbelImmer(ziel.adr)));
    bTarn.classList.toggle("an", !!tarnAn); bTarn.setAttribute("aria-pressed", String(!!tarnAn));
    fp.classList.remove("weg");
    requestAnimationFrame(malen);
  }
  function pruefenZu() {
    fp.classList.add("weg"); schneidenAus(); bild = original = null; fpText.value = "";
    if (vDaten) { fpVideo.pause(); fpVideo.removeAttribute("src"); try { fpVideo.load(); } catch (x) {   } URL.revokeObjectURL(vDaten.url); vDaten = null; }
    fp.classList.remove("fp-video");
  }

  function schneidenAn() {
    const L0 = lage();
    const x0 = Math.max(0, -L0.ox / L0.k), y0 = Math.max(0, -L0.oy / L0.k), x1 = Math.min(bild.width, (L0.W - L0.ox) / L0.k), y1 = Math.min(bild.height, (L0.H - L0.oy) / L0.k);
    ans = { s: 1, x: 0, y: 0 };
    const L = lage();
    r = { x: L.ox + x0 * L.k, y: L.oy + y0 * L.k, w: (x1 - x0) * L.k, h: (y1 - y0) * L.k };
    schneiden = true; rahmen.classList.remove("weg"); fpReihe.classList.add("weg"); schnittReihe.classList.remove("weg"); fpText.classList.add("weg"); bSchnitt.classList.add("weg"); bDrehen.classList.add("weg"); bStudio.classList.add("weg");
    malen();
  }
  function schneidenAus() { schneiden = false; r = null; rahmen.classList.add("weg"); fpReihe.classList.remove("weg"); schnittReihe.classList.add("weg"); fpText.classList.remove("weg"); bSchnitt.classList.remove("weg"); bTarn.classList.toggle("weg", !!(ziel && ziel.ziel === "oeff")); bDrehen.classList.remove("weg"); bStudio.classList.remove("weg"); }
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
        const e = start.ecke;
        if (e.indexOf("l") >= 0) x0 = Math.min(x1 - MIN, Math.max(minX, a.x + dx)); else if (e.indexOf("r") >= 0) x1 = Math.max(x0 + MIN, Math.min(maxX, a.x + a.w + dx));
        if (e.indexOf("o") >= 0) y0 = Math.min(y1 - MIN, Math.max(minY, a.y + dy)); else if (e.indexOf("u") >= 0) y1 = Math.max(y0 + MIN, Math.min(maxY, a.y + a.h + dy));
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
    window.FotoStudio.oeffnen(bild, { maxSeite: 2048, ohneOffk3y: !!(ziel && ziel.ziel === "oeff") }).then((c) => {
      if (!c || !bild) return;
      bild = original = c; ans = { s: 1, x: 0, y: 0 }; malen();
    });
  };
  bWeg.onclick = () => { pruefenZu(); ziel = null; };
  bNeu.onclick = () => { const z = ziel; if (z) z.text = fpText.value; pruefenZu(); if (herkunft === "kamera") kameraAuf(z); else { ziel = z; datei.value = ""; datei.click(); } };
  bLos.onclick = async () => {
    if (vDaten && ziel) { videoLos(); return; }
    if (!bild || !ziel) return;
    const z = ziel, text = fpText.value.trim().slice(0, 1000), quelle = bild, tarn = z.ziel !== "oeff" && bTarn.classList.contains("an");
    pruefenZu(); ziel = null;
    if (tarn && typeof verdecktSetzen === "function" && typeof verdecktAn !== "undefined" && verdecktAn) verdecktSetzen(false);
    let fertig;
    try { fertig = await alsJpeg(quelle, z.ziel === "oeff" ? STUFE_OEFF : STUFE_CHAT); } catch (x) { melde("Foto konnte nicht vorbereitet werden.", "fehler"); return; }
    if (z.ziel === "oeff") { await oeffFotoVerteilen(fertig, text); return; }
    if (z.blatt) { try { window.chatBlatt.fotoFertig(); } catch (x) {   } }
    let gut = 0; const alle = z.ziele || [z.adr];
    for (const adr of alle) if (await fotoSenden(adr, fertig, text, z.ziele && z.ziele.length > 1, tarn)) gut++;
    if (z.ziele && z.ziele.length > 1) { chatListeZeigen(); zeigeBereich("chats"); if (gut) infoZeigen("Foto an " + (gut === alle.length ? gut : gut + " von " + alle.length) + " Kontakte verschickt – jeder bekommt es einzeln"); }
    else if (z.blatt) { chatListeZeigen(); zeigeBereich("chats"); if (gut) melde("Gesendet ✓", "ok"); }
  };

  const voll = el("div", "weg"); voll.id = "foto-voll"; voll.setAttribute("role", "dialog"); voll.setAttribute("aria-label", "Foto");
  const vollBild = el("div", "foto-voll-bild"); voll.appendChild(vollBild);
  const vollText = el("p", "foto-voll-text"); vollBild.appendChild(vollText);
  document.body.appendChild(voll);
  const ZOOM_MAX = 5, zf = new Map();
  let zs = 1, zx = 0, zy = 0, zStart = null, zBewegt = false, zLetzterTipp = 0;
  const zKlemmen = () => {
    zs = Math.min(ZOOM_MAX, Math.max(1, zs));
    const mx = vollBild.clientWidth * (zs - 1) / 2, my = vollBild.clientHeight * (zs - 1) / 2;
    zx = Math.min(mx, Math.max(-mx, zx)); zy = Math.min(my, Math.max(-my, zy));
  };
  const zMalen = () => {
    zKlemmen();
    vollBild.style.transform = zs > 1.001 ? "translate(" + zx.toFixed(1) + "px," + zy.toFixed(1) + "px) scale(" + zs.toFixed(3) + ")" : "";
    voll.classList.toggle("gezoomt", zs > 1.001);
  };
  const zZurueck = () => { zf.clear(); zs = 1; zx = 0; zy = 0; zStart = null; zMalen(); };
  const zAbstand = () => { const [a, b] = [...zf.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const zMitte = () => { const [a, b] = [...zf.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  voll.addEventListener("pointerdown", (e) => {
    zf.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zf.size === 1) { zBewegt = false; zStart = { x: e.clientX, y: e.clientY, zx, zy }; }
    if (zf.size === 2) { const m = zMitte(); zStart = { d: zAbstand(), s: zs, mx: m.x, my: m.y, zx, zy }; zBewegt = true; }
  });
  voll.addEventListener("pointermove", (e) => {
    if (!zf.has(e.pointerId) || !zStart) return;
    zf.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zf.size >= 2 && zStart.d) {
      const m = zMitte(), r = vollBild.getBoundingClientRect(), s0 = zStart.s, s1 = Math.min(ZOOM_MAX, Math.max(1, s0 * zAbstand() / zStart.d));
      const cx = r.left + r.width / 2 - zx, cy = r.top + r.height / 2 - zy;
      zx = zStart.zx + (m.x - zStart.mx) + (zStart.mx - cx - zStart.zx) * (1 - s1 / s0);
      zy = zStart.zy + (m.y - zStart.my) + (zStart.my - cy - zStart.zy) * (1 - s1 / s0);
      zs = s1; zMalen();
    } else if (zf.size === 1 && !zStart.d) {
      const dx = e.clientX - zStart.x, dy = e.clientY - zStart.y;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) zBewegt = true;
      if (zs > 1.001) { zx = zStart.zx + dx; zy = zStart.zy + dy; zMalen(); }
    }
  });
  const zLos = (e) => {
    zf.delete(e.pointerId);
    if (zf.size === 1) { const p = [...zf.values()][0]; zStart = { x: p.x, y: p.y, zx, zy }; }
    else if (!zf.size) { zStart = null; if (zs < 1.03) zZurueck(); }
  };
  voll.addEventListener("pointerup", zLos); voll.addEventListener("pointercancel", zLos);
  const vollZu = () => { voll.classList.add("weg"); vollBild.style.backgroundImage = ""; vollText.classList.remove("offen", "lang"); zZurueck(); };
  voll.onclick = (e) => {
    if (zBewegt) { zBewegt = false; return; }
    const jetzt = Date.now();
    if (jetzt - zLetzterTipp < 320) {
      clearTimeout(voll._zu); zLetzterTipp = 0;
      if (zs > 1.001) zZurueck();
      else { const r = vollBild.getBoundingClientRect(); zs = 2.5; zx = (r.left + r.width / 2 - e.clientX) * 1.5; zy = (r.top + r.height / 2 - e.clientY) * 1.5; zMalen(); }
      return;
    }
    zLetzterTipp = jetzt;
    if (zs > 1.001) return;
    voll._zu = setTimeout(() => { if (zLetzterTipp === jetzt && zs <= 1.001) vollZu(); }, 330);
  };
  vollText.addEventListener("click", (x) => {
    if (!vollText.classList.contains("lang")) return;
    x.stopPropagation();
    vollText.classList.toggle("offen");
    vollText.scrollTop = 0;
  });
  function textKuerzen() {
    vollText.classList.remove("offen");
    const zh = parseFloat(getComputedStyle(vollText).lineHeight) || 21.6;
    vollText.style.setProperty("--zeilen", String(Math.max(2, Math.floor(vollBild.clientHeight * 0.3 / zh))));
    vollText.classList.remove("lang");
    requestAnimationFrame(() => vollText.classList.toggle("lang", vollText.scrollHeight > vollText.clientHeight + 2));
  }
  window.addEventListener("resize", () => { if (!voll.classList.contains("weg")) textKuerzen(); });
  voll.addEventListener("contextmenu", (e) => e.preventDefault());
  async function grossZeigen(id, text) {
    const u = await fotoUrl(id); if (!u) { melde("Dieses Foto ist auf diesem Handy nicht mehr da.", "fehler"); return; }
    vollBild.style.backgroundImage = 'url("' + u + '")';
    vollText.textContent = text || ""; vollText.classList.toggle("weg", !text);
    voll.classList.remove("weg");
    const i = new Image();
    i.onload = () => { vollBild.style.setProperty("--r", String(i.naturalWidth / i.naturalHeight)); requestAnimationFrame(textKuerzen); };
    i.src = u; textKuerzen();
  }

  const tfVoll = el("div", "weg"); tfVoll.id = "tf-voll"; tfVoll.setAttribute("aria-hidden", "true");
  const tfBild = el("div", "tf-bild"), tfUnter = el("p", "tf-unter"); tfVoll.append(tfBild, tfUnter); document.body.appendChild(tfVoll);
  window.tarnFotoText = (e) => {
    const m = e.mid || e.id || "x";
    return window.tarnVorschau ? window.tarnVorschau("x".repeat(22 + (m.charCodeAt(m.length - 1) % 18)), m) : "…";
  };
  function tarnFotoBlase(b, e) {
    b.classList.add("tarnfoto");
    const f = el("span", "tf-feld"), t = el("span", "tf-text");
    t.textContent = window.tarnFotoText(e);
    f.setAttribute("role", "button"); f.setAttribute("aria-label", "Getarntes Foto – Finger draufhalten zum Ansehen");
    f.append(t); b.appendChild(f);
    let uhr = 0, start = null, offen = false;
    const zu = () => {
      clearTimeout(uhr); uhr = 0; start = null;
      if (offen) { offen = false; tfVoll.classList.add("weg"); tfBild.style.backgroundImage = ""; tfUnter.textContent = ""; }
    };
    f.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      if (e.kaputt) { melde("Dieses Foto ist auf diesem Handy nicht mehr da.", "fehler"); return; }
      start = { x: ev.clientX, y: ev.clientY };
      uhr = setTimeout(async () => {
        uhr = 0; const u = await fotoUrl(e.id); if (!start || !u) return;
        tfBild.style.backgroundImage = 'url("' + u + '")'; tfUnter.textContent = e.text || ""; tfUnter.classList.toggle("weg", !e.text);
        tfVoll.classList.remove("weg"); offen = true;
        try { if (navigator.vibrate) navigator.vibrate(20); } catch (x) {   }
      }, 130);
    });
    f.addEventListener("pointermove", (ev) => { if (start && !offen && (Math.abs(ev.clientX - start.x) > 10 || Math.abs(ev.clientY - start.y) > 10)) zu(); });
    let ty = null, rolle = null;
    f.addEventListener("touchstart", (ev) => {
      if (ev.cancelable) ev.preventDefault();
      ty = ev.touches[0] ? ev.touches[0].clientY : null;
      rolle = null; for (let p = f.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) { rolle = p; break; } }
    }, { passive: false });
    f.addEventListener("touchmove", (ev) => {
      if (ev.cancelable) ev.preventDefault();
      const y = ev.touches[0] ? ev.touches[0].clientY : null;
      if (!offen && rolle && ty !== null && y !== null) rolle.scrollTop -= y - ty;
      ty = y;
    }, { passive: false });
    for (const n of ["pointerup", "pointercancel", "pointerleave"]) f.addEventListener(n, (ev) => { if (n !== "pointerleave" || ev.pointerType === "mouse") zu(); });
    window.addEventListener("blur", zu);
    f.addEventListener("contextmenu", (x) => x.preventDefault());
    f.addEventListener("selectstart", (x) => x.preventDefault());
    f.addEventListener("click", (x) => x.stopPropagation());
  }
  window.fotoBlase = function (b, e) {
    if (e.tarn) { tarnFotoBlase(b, e); return; }
    b.classList.add("foto");
    const f = el("div", "bl-foto");
    if (e.w && e.h) f.style.aspectRatio = e.w + " / " + e.h;
    f.setAttribute("role", "img"); f.setAttribute("aria-label", "Foto");
    if (e.kaputt) { f.classList.add("fehlt"); f.textContent = e.mr ? "Foto lädt …" : "Foto nicht mehr da"; } else flaecheFuellen(f, e.id);
    f.addEventListener("contextmenu", (x) => x.preventDefault());
    f.onclick = (x) => { x.stopPropagation(); if (!e.kaputt) grossZeigen(e.id, e.text); };
    b.appendChild(f);
    if (e.text) { const t = el("span", "bl-foto-text"); t.appendChild(window.textMitLinks ? window.textMitLinks(e.text) : document.createTextNode(e.text)); b.appendChild(t); }
  };
  window.fotoOeff = function (r2, e) {
    const f = el("div", "oeff-foto");
    if (e.w && e.h) f.style.aspectRatio = e.w + " / " + e.h;
    const fehlt = !e.video && (e.br || e.bweg);
    if (fehlt) { f.classList.add("fehlt"); f.textContent = e.br ? "Foto lädt …" : "Foto nicht mehr da"; } else flaecheFuellen(f, e.bild);
    f.addEventListener("contextmenu", (x) => x.preventDefault());
    if (e.video) f.appendChild(el("span", "bl-play", PLAY));
    f.onclick = (x) => { x.stopPropagation(); if (fehlt) return; if (e.video) videoVoll(e.video, e.text, e.d); else grossZeigen(e.bild, e.text); };
    r2.appendChild(f);
  };
  window.fotoUrlHolen = fotoUrl;

  const AUFHEBEN_STUNDEN = 8 * 24, BEITRAG_STUNDEN = 30;
  async function ablegen(inhalt, blob, ablage) {
    const gross = blob.size > (window.INLINE_MAX || 600000);
    let ab = null;
    if ((ablage || gross) && window.medienAblegenGross) { try { ab = await window.medienAblegenGross(blob, ablage ? ablage.n : 1, ablage ? ablage.stunden : AUFHEBEN_STUNDEN); } catch (x) { ab = null; } }
    if (ab) { inhalt.r = ab.r; inhalt.s = ab.s; return true; }
    if (gross) return false;
    inhalt.b = await blobZuB64(blob); return true;
  }
  async function fotoInhalt(f, text, ablage) {
    const inhalt = { w: f.w, h: f.h, x: text };
    return (await ablegen(inhalt, f.blob, ablage)) ? inhalt : null;
  }
  async function fotoSenden(adr, f, text, still, tarn) {
    if (!still && typeof haptik === "function") haptik();
    const grp = gruppeVon(adr);
    const k = grp ? null : kontakte.find((x) => x.adresse === adr && x.pub);
    if (!grp && !k) return;
    const e = (typeof unterwegsAn === "function" ? unterwegsAn : (x) => x)(merken({ wer: adr, r: "aus", art: "bild", text, w: f.w, h: f.h, t: Date.now(), mid: neueMid(), tarn: tarn || undefined }));
    try { await tonLegen(e.id, f.blob); } catch (x) { e.kaputt = true; }
    speichern();
    if (offenerChat === adr) blasenZeigen();
    const inhalt = await fotoInhalt(f, text, grp ? { n: grp.m.length, stunden: AUFHEBEN_STUNDEN } : null);
    if (tarn && inhalt) inhalt.t = 1;
    let schief = 0;
    try {
      if (!inhalt) throw new Error("Ablage");
      if (grp) { const w = await anGruppeWer(grp, "b", inhalt, e.mid); schief = w.nicht.length; if (schief) e.na = w.nicht; }
      else {
        const paket = await paketBauen(k, "b", inhalt, null, e.mid);
        if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
        const a = await ruf("/api/senden", { an: k.adresse, code: paket });
        if (!a.ok) throw new Error(a.fehler || "abgelehnt");
      }
    } catch (x) { schief = 1; }
    if (schief) { e.f = true; speichern(); if (offenerChat === adr) blasenZeigen(); }
    if (typeof unterwegsAus === "function") unterwegsAus(e);
    if (!still) chatListeZeigen();
    return !schief;
  }

  const KISTEN = { moov: ["mvhd", "trak", "mvex", "iods"], mvex: ["mehd", "trex"], trak: ["tkhd", "edts", "mdia"], edts: ["elst"], mdia: ["mdhd", "hdlr", "minf"],
    minf: ["vmhd", "smhd", "hdlr", "dinf", "stbl"], dinf: ["dref"], stbl: ["stsd", "stts", "ctts", "cslg", "stsc", "stsz", "stz2", "stco", "co64", "stss", "stps", "sdtp", "sgpd", "sbgp"],
    moof: ["mfhd", "traf"], traf: ["tfhd", "tfdt", "trun", "sdtp", "sgpd", "sbgp"] };
  const kistenTyp = (b, p) => String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
  function kistenListe(b, von, bis) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), aus = [];
    let p = von;
    while (p < bis) {
      if (p + 8 > bis) { b.fill(0, p, bis); break; }
      let g = dv.getUint32(p), k = 8;
      if (g === 1) { if (p + 16 > bis) return null; g = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); k = 16; } else if (g === 0) g = bis - p;
      if (g < k || p + g > bis) return null;
      aus.push({ t: kistenTyp(b, p), p, k, g }); p += g;
    }
    return aus;
  }
  const kisteLeeren = (b, x) => { b.set([102, 114, 101, 101], x.p + 4); b.fill(0, x.p + x.k, x.p + x.g); };
  function kisteFinden(b, x, weg) {
    for (const t of weg) { const l = x && kistenListe(b, x.p + x.k, x.p + x.g); x = l && l.find((y) => y.t === t); }
    return x || null;
  }
  function spurStellen(b, trak) {
    const s = kisteFinden(b, trak, ["mdia", "minf", "stbl"]); if (!s) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), l = kistenListe(b, s.p + s.k, s.p + s.g); if (!l) return null;
    const f = (t) => l.find((x) => x.t === t), z = f("stsz"), c = f("stsc"), o = f("stco") || f("co64"); if (!z || !c || !o) return null;
    const an = (x, i) => { if (x.p + x.k + i + 4 > x.p + x.g) throw new Error("kurz"); return dv.getUint32(x.p + x.k + i); };
    const fest = an(z, 4), zahl = an(z, 8), stuecke = an(o, 4), regeln = an(c, 4), aus = []; let probe = 0, r = 0;
    if (zahl > 2000000 || stuecke > 2000000) return null;
    for (let i = 0; i < stuecke; i++) {
      while (r + 1 < regeln && an(c, 8 + (r + 1) * 12) <= i + 1) r++;
      const ab = o.t === "stco" ? an(o, 8 + i * 4) : an(o, 8 + i * 8) * 4294967296 + an(o, 12 + i * 8), je = regeln ? an(c, 12 + r * 12) : 0; let lang = 0;
      for (let j = 0; j < je && probe < zahl; j++, probe++) lang += fest || an(z, 12 + probe * 4);
      if (lang) aus.push([ab, lang]);
    }
    return aus;
  }
  function kisteSaeubern(b, x, stellen) {
    const l = kistenListe(b, x.p + x.k, x.p + x.g); if (!l) return false;
    for (const y of l) {
      if (!KISTEN[x.t].includes(y.t)) { kisteLeeren(b, y); continue; }
      if (y.t === "trak") {
        const h = kisteFinden(b, y, ["mdia", "hdlr"]), art = h ? kistenTyp(b, h.p + h.k + 4) : "";
        if (art !== "vide" && art !== "soun") { const w = spurStellen(b, y); if (!w) return false; stellen.fremd = true; for (const s of w) stellen.push(s); kisteLeeren(b, y); continue; }
      }
      if (y.t === "mvhd" || y.t === "tkhd" || y.t === "mdhd") { if (y.g < y.k + 20) return false; b.fill(0, y.p + y.k + 4, y.p + y.k + 4 + (b[y.p + y.k] === 1 ? 16 : 8)); }
      else if (y.t === "hdlr") { if (y.g > y.k + 24) b.fill(0, y.p + y.k + 24, y.p + y.g); }
      else if (KISTEN[y.t] && !kisteSaeubern(b, y, stellen)) return false;
    }
    return true;
  }
  async function videoSaeubern(blob) {
    try {
      const k0 = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      if (String.fromCharCode(k0[4], k0[5], k0[6], k0[7]) !== "ftyp") return /webm|matroska/i.test(blob.type || "") || (k0[0] === 0x1a && k0[1] === 0x45) ? blob : null;
      const kisten = [], stellen = []; let pos = 0, m = null;
      while (pos < blob.size) {
        if (kisten.length > 20000) return null;
        const kopf = new Uint8Array(await blob.slice(pos, pos + 16).arrayBuffer()), dv = new DataView(kopf.buffer);
        if (kopf.length < 8) { kisten.push({ t: "rest", p: pos, k: 0, g: blob.size - pos }); break; }
        let g = dv.getUint32(0), k = 8;
        const t = kistenTyp(kopf, 0);
        if (g === 1) { if (kopf.length < 16) return null; g = dv.getUint32(8) * 4294967296 + dv.getUint32(12); k = 16; } else if (g === 0) g = blob.size - pos;
        if (g < k || pos + g > blob.size) {
          if (!m || !kisten.some((x) => x.t === "mdat")) return null;
          kisten.push({ t: "rest", p: pos, k: 0, g: blob.size - pos }); break;
        }
        let neu = null;
        if (t === "moof") {
          if (!m || stellen.fremd || g > 20000000) return null;
          neu = new Uint8Array(await blob.slice(pos, pos + g).arrayBuffer());
          if (!kisteSaeubern(neu, { t, p: 0, k, g }, stellen)) return null;
        }
        if (t === "moov") {
          if (g > 200000000 || m) return null;
          m = new Uint8Array(await blob.slice(pos, pos + g).arrayBuffer());
          if (!kisteSaeubern(m, { t, p: 0, k, g }, stellen)) return null;
        }
        kisten.push({ t, p: pos, k, g, kopf: kopf.slice(0, k), neu }); pos += g;
      }
      if (!m) return null;
      stellen.sort((x, y) => x[0] - y[0]);
      const teile = [], nullen = (n) => { const s = new Uint8Array(Math.min(n, 1048576)); for (let r = n; r > 0; r -= s.length) teile.push(r >= s.length ? s : s.subarray(0, r)); };
      for (const x of kisten) {
        const ende = x.p + x.g;
        if (x.t === "moov") teile.push(m);
        else if (x.neu) teile.push(x.neu);
        else if (x.t === "ftyp" || x.t === "styp" || x.t === "sidx") teile.push(blob.slice(x.p, ende));
        else if (x.t === "mdat") {
          let ab = x.p;
          for (const [s, l] of stellen) { const von = Math.max(s, ab, x.p + x.k), bis = Math.min(s + l, ende); if (bis > von) { teile.push(blob.slice(ab, von)); nullen(bis - von); ab = bis; } }
          teile.push(blob.slice(ab, ende));
        } else { if (x.kopf) { x.kopf.set([102, 114, 101, 101], 4); teile.push(x.kopf); } nullen(x.g - x.k); }
      }
      const typ = /^video\/(mp4|quicktime)$/.test(blob.type || "") ? blob.type : "video/mp4", aus = new Blob(teile, { type: typ });
      return aus.size === blob.size ? aus : null;
    } catch (x) { return null; }
  }
  async function videoLesen(f) {
    const url = URL.createObjectURL(f), v = el("video");
    v.muted = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.src = url;
    const ok = await new Promise((fertig) => { v.onloadeddata = () => fertig(true); v.onerror = () => fertig(false); setTimeout(() => fertig(v.readyState >= 2), 8000); });
    let p = null;
    if (ok) {
      try { await new Promise((fertig) => { v.onseeked = fertig; setTimeout(fertig, 1500); v.currentTime = Math.min(0.5, (v.duration || 1) / 2); }); p = await standbild(v); } catch (x) { p = null; }
    }
    const d = isFinite(v.duration) ? v.duration : 0, w = v.videoWidth, h = v.videoHeight;
    v.removeAttribute("src"); try { v.load(); } catch (x) {   }
    URL.revokeObjectURL(url);
    if (!ok || !d) return { fehler: "lesen" };
    if (d > VN_MAX_S + 0.5) return { fehler: "lang" };
    const blob = await videoSaeubern(f);
    if (!blob) return { fehler: "lesen" };
    return { blob, m: blob.type || "video/mp4", d: Math.round(d * 1000), w, h, p };
  }
  async function mehrereSenden(liste, z) {
    const summe = liste.reduce((a, f) => a + (f.size || 0), 0);
    if (summe > VN_MAX_BYTES) { melde("Zusammen " + Math.round(summe / 1048576) + " MB – höchstens 500 MB je Sendung. Bitte weniger auswählen.", "fehler"); return; }
    kameraZu(); ziel = null;
    infoZeigen(liste.length + " werden vorbereitet …");
    const fertig = []; let lang = 0, kaputt = 0;
    for (const f of liste) {
      if (/^video\//.test(f.type || "")) {
        const v = await videoLesen(f);
        if (v.fehler === "lang") lang++; else if (v.fehler) kaputt++; else fertig.push(v);
      } else {
        try {
          const bild = await bildLaden(f);
          const j = await alsJpeg(alsLeinwand(bild, 0, 0, bild.naturalWidth, bild.naturalHeight, QUELLE_MAX), STUFE_CHAT);
          fertig.push({ foto: true, blob: j.blob, w: j.w, h: j.h });
        } catch (x) { kaputt++; }
      }
    }
    if (lang) melde(lang === 1 ? "1 Video ist länger als 10 Minuten – bitte einzeln auswählen und kürzen." : lang + " Videos sind länger als 10 Minuten – bitte einzeln auswählen und kürzen.", "fehler");
    else if (kaputt) melde(kaputt === 1 ? "1 Datei ließ sich nicht öffnen." : kaputt + " Dateien ließen sich nicht öffnen.", "fehler");
    if (!fertig.length) return;
    if (z.blatt) { try { window.chatBlatt.fotoFertig(); } catch (x) {   } }
    const alleZiele = z.ziele || [z.adr], viele = alleZiele.length > 1;
    let gut = 0;
    for (const adr of alleZiele) {
      let ok = true;
      for (const m of fertig) ok = (m.foto ? await fotoSenden(adr, m, "", true) : await videoSenden(adr, m, "", true)) && ok;
      if (ok) gut++;
    }
    if (viele || z.blatt) { chatListeZeigen(); zeigeBereich("chats"); }
    if (gut) melde("Gesendet ✓", "ok");
  }

  function standbild(v) {
    const w = v.videoWidth || 480, h = v.videoHeight || 640, f = Math.min(1, 480 / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * f)); c.height = Math.max(1, Math.round(h * f));
    const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    try { if (v.videoWidth) g.drawImage(v, 0, 0, c.width, c.height); } catch (x) {   }
    return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.72));
  }
  async function videoLos() {
    const z = ziel, text = fpText.value.trim().slice(0, 1000), blob = vDaten.blob, d = vDaten.d;
    if (blob.size > VN_MAX_BYTES) { melde("Dieses Video ist zu groß (" + (blob.size / 1048576).toFixed(1).replace(".", ",") + " MB) – höchstens 500 MB je Sendung. Dein Text bleibt – tippe auf „Neu aufnehmen“ und nimm es kürzer auf.", "fehler"); return; }
    const w = fpVideo.videoWidth || VN_SEITE, h = fpVideo.videoHeight || VN_SEITE;
    let p = vDaten.p || null; if (!p) { try { p = await standbild(fpVideo); } catch (x) { p = null; } }
    pruefenZu(); ziel = null;
    const f = { blob, m: blob.type || "video/webm", d, w, h, p };
    if (z.ziel === "oeff") { await oeffVideoVerteilen(f, text); return; }
    if (z.blatt) { try { window.chatBlatt.fotoFertig(); } catch (x) {   } }
    let gut = 0; const alle = z.ziele || [z.adr];
    for (const adr of alle) if (await videoSenden(adr, f, text, z.ziele && z.ziele.length > 1)) gut++;
    if (z.ziele && z.ziele.length > 1) { chatListeZeigen(); zeigeBereich("chats"); if (gut) infoZeigen("Video an " + (gut === alle.length ? gut : gut + " von " + alle.length) + " Kontakte verschickt – jeder bekommt es einzeln"); }
    else if (z.blatt) { chatListeZeigen(); zeigeBereich("chats"); if (gut) melde("Gesendet ✓", "ok"); }
  }
  async function videoInhalt(f, text, ablage) {
    const inhalt = { m: f.m, d: f.d, w: f.w, h: f.h, x: text };
    if (!(await ablegen(inhalt, f.blob, ablage))) return null;
    if (f.p) inhalt.p = await blobZuB64(f.p);
    return inhalt;
  }
  async function videoSenden(adr, f, text, still) {
    if (!still && typeof haptik === "function") haptik();
    const grp = gruppeVon(adr);
    const k = grp ? null : kontakte.find((x) => x.adresse === adr && x.pub);
    if (!grp && !k) return;
    const e = (typeof unterwegsAn === "function" ? unterwegsAn : (x) => x)(merken({ wer: adr, r: "aus", art: "video", text, w: f.w, h: f.h, d: f.d, t: Date.now(), mid: neueMid() }));
    try { await tonLegen(e.id, f.blob); if (f.p) await tonLegen(e.id + "_p", f.p); } catch (x) { e.kaputt = true; }
    speichern();
    if (offenerChat === adr) blasenZeigen();
    const inhalt = await videoInhalt(f, text, grp ? { n: grp.m.length, stunden: AUFHEBEN_STUNDEN } : null);
    let schief = 0;
    try {
      if (!inhalt) throw new Error("Ablage");
      if (grp) { const w = await anGruppeWer(grp, "vn", inhalt, e.mid); schief = w.nicht.length; if (schief) e.na = w.nicht; }
      else {
        const paket = await paketBauen(k, "vn", inhalt, null, e.mid);
        if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
        const a = await ruf("/api/senden", { an: k.adresse, code: paket });
        if (!a.ok) throw new Error(a.fehler || "abgelehnt");
      }
    } catch (x) { schief = 1; }
    if (schief) { e.f = true; speichern(); if (offenerChat === adr) blasenZeigen(); }
    if (typeof unterwegsAus === "function") unterwegsAus(e);
    if (!still) chatListeZeigen();
    return !schief;
  }
  window.medienNochmal = async function (e, n, oeff) {
    if (oeff) {
      if (e.video) {
        const blob = await tonHolen(e.video); if (!blob) return null;
        let p = null; if (e.bild) { try { p = await tonHolen(e.bild); } catch (x) { p = null; } }
        const iv = await videoInhalt({ blob, m: blob.type || "video/webm", d: e.d, w: e.w, h: e.h, p }, e.text || "", { n, stunden: BEITRAG_STUNDEN });
        return iv ? { art: "pv", inhalt: iv } : null;
      }
      const blob = e.bild ? await tonHolen(e.bild) : null; if (!blob) return null;
      const ifo = await fotoInhalt({ blob, w: e.w, h: e.h }, e.text || "", { n, stunden: BEITRAG_STUNDEN });
      return ifo ? { art: "p", inhalt: ifo } : null;
    }
    if (e.kaputt) return null;
    const blob = await tonHolen(e.id); if (!blob) return null;
    const ablage = n > 1 ? { n, stunden: AUFHEBEN_STUNDEN } : null;
    if (e.art === "video") {
      let p = null; try { p = await tonHolen(e.id + "_p"); } catch (x) { p = null; }
      const iv = await videoInhalt({ blob, m: blob.type || "video/webm", d: e.d, w: e.w, h: e.h, p }, e.text || "", ablage);
      return iv ? { art: "vn", inhalt: iv } : null;
    }
    const inhalt = await fotoInhalt({ blob, w: e.w, h: e.h }, e.text || "", ablage);
    if (!inhalt) return null;
    if (e.tarn) inhalt.t = 1;
    return { art: "b", inhalt };
  };
  async function oeffVideoVerteilen(f, text) {
    if (sendeLaeuft) return;
    let an = kontakte.filter((k) => k.pub && !k.einseitig && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse)));
    const nur = window.oeffBlatt && window.oeffBlatt.auswahl ? window.oeffBlatt.auswahl() : null;
    if (nur) { an = an.filter((k) => nur.has(k.adresse)); if (!an.length) { melde("Bitte mindestens einen Empfänger wählen", "fehler"); return; } }
    if (!an.length) { melde("Du hast noch keine Kontakte – erst jemanden aufnehmen", "fehler"); return; }
    sendeLaeuft = true;
    const mid = neueMid(), jetzt = Date.now(), vid = "v" + jetzt + Math.floor(Math.random() * 1000), pid = "p" + jetzt + Math.floor(Math.random() * 1000);
    const inhalt = await videoInhalt(f, text, { n: an.length, stunden: BEITRAG_STUNDEN });
    if (!inhalt) { sendeLaeuft = false; melde("Hochladen hat nicht geklappt – bitte nochmal", "fehler"); return; }
    let gut = 0, fertig = 0;
    const nichtAn = [];
    fortschrittZeigen(0, an.length);
    const eins = async (k) => {
      try {
        const paket = await paketBauen(k, "pv", inhalt, null, mid);
        if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
        const a = await ruf("/api/senden", { an: k.adresse, code: paket, leise: true });
        if (a.ok) gut++; else nichtAn.push(k.adresse);
      } catch (x) { nichtAn.push(k.adresse); }
      fortschrittZeigen(++fertig, an.length);
    };
    const warte = an.slice();
    await Promise.all(Array.from({ length: Math.min(4, warte.length) }, async () => { while (warte.length) await eins(warte.shift()); }));
    fortschrittZeigen(null);
    sendeLaeuft = false;
    if (!gut) { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
    try { await tonLegen(vid, f.blob); if (f.p) await tonLegen(pid, f.p); } catch (x) {   }
    oeffentlich.push(Object.assign({ id: "o" + Date.now(), von: "ich", text, bild: f.p ? pid : undefined, video: vid, d: f.d, w: f.w, h: f.h, t: Date.now(), neu: false, mid, emp: an.map((k) => k.adresse) }, nichtAn.length ? { na: nichtAn } : {}));
    schreib("oeffentlich", oeffentlich);
    const of = $("#oeff-feld"); if (of) { of.value = ""; of.dispatchEvent(new Event("input", { bubbles: true })); }
    try { window.oeffBlatt && window.oeffBlatt.zu(); } catch (x) {   }
    zeigeBereich("oeff"); oeffListeZeigen();
    infoZeigen("Video öffentlich an " + gut + (gut === 1 ? " Kontakt" : " Kontakte") + " verteilt");
  }

  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4L18.5 12z"/></svg>';
  const vv = el("div", "weg"); vv.id = "video-voll"; vv.setAttribute("role", "dialog"); vv.setAttribute("aria-label", "Video");
  const vvVideo = el("video"); vvVideo.setAttribute("playsinline", ""); vvVideo.disablePictureInPicture = true; vvVideo.setAttribute("controlslist", "nodownload");
  const vvPlay = el("span", "vv-play", PLAY), vvText = el("p", "vv-text"), vvLinie = el("i", "vv-linie"), vvZu = knopfMit("vv-zu", SYM.zu, "Schließen");
  vv.append(vvVideo, vvPlay, vvText, vvLinie, vvZu); document.body.appendChild(vv);
  let vvDauer = 0;
  const vvMalen = () => {
    const ges = isFinite(vvVideo.duration) && vvVideo.duration > 0 ? vvVideo.duration : vvDauer / 1000;
    vvLinie.style.width = (ges ? Math.min(100, vvVideo.currentTime / ges * 100) : 0).toFixed(1) + "%";
    vvPlay.classList.toggle("weg", !vvVideo.paused);
  };
  vvVideo.addEventListener("timeupdate", vvMalen); vvVideo.addEventListener("play", vvMalen); vvVideo.addEventListener("pause", vvMalen);
  vvVideo.addEventListener("ended", () => { vvVideo.currentTime = 0; vvMalen(); });
  const vvSchliessen = () => { vvVideo.pause(); vvVideo.removeAttribute("src"); try { vvVideo.load(); } catch (x) {   } vv.classList.add("weg"); };
  vvZu.onclick = (e) => { e.stopPropagation(); vvSchliessen(); };
  vv.onclick = () => { if (vvVideo.paused) { vvVideo.muted = false; vvVideo.play().catch(() => {   }); } else vvVideo.pause(); };
  vv.addEventListener("contextmenu", (e) => e.preventDefault());
  async function videoVoll(id, text, d) {
    const u = await fotoUrl(id); if (!u) { melde("Dieses Video ist auf diesem Handy nicht mehr da.", "fehler"); return; }
    vvDauer = d || 0; vvText.textContent = text || ""; vvText.classList.toggle("weg", !text); vvLinie.style.width = "0%";
    vvVideo.src = u; vv.classList.remove("weg"); vvVideo.muted = false;
    vvVideo.play().catch(() => { vvMalen(); });
  }
  window.videoVoll = videoVoll;
  let vnSpielt = null;
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5h2.6v13H8zM13.4 5.5H16v13h-2.6z"/></svg>';
  window.videoBlase = function (b, e) {
    b.classList.add("video"); if (e.text) b.classList.add("vn-mit-text");
    const huelle = el("div", "bl-vn-huelle"), f = el("div", "bl-vn");
    if (e.w && e.h && e.w !== e.h) { f.classList.add("voll"); huelle.classList.add("voll"); f.style.aspectRatio = e.w + " / " + e.h; }
    f.setAttribute("role", "button"); f.setAttribute("aria-label", "Video abspielen");
    huelle.appendChild(f);
    if (e.text) { const t = el("span", "bl-vn-text"); t.appendChild(window.textMitLinks ? window.textMitLinks(e.text) : document.createTextNode(e.text)); huelle.appendChild(t); }
    b.appendChild(huelle);
    if (e.kaputt) { f.classList.add("fehlt"); f.textContent = "Video nicht mehr da"; return; }
    fotoUrl(e.id + "_p").then((u) => { if (u) f.style.backgroundImage = 'url("' + u + '")'; }).catch(() => {   });
    const v = el("video"); v.setAttribute("playsinline", ""); v.disablePictureInPicture = true; v.preload = "none";
    const linie = el("i", "bl-vn-linie"), knopf = el("span", "bl-play", PLAY), dz = el("span", "bl-dauer");
    dz.textContent = typeof dauerText === "function" ? dauerText(e.d) : "";
    f.append(v, linie, knopf, dz);
    const malen = () => {
      const ges = isFinite(v.duration) && v.duration > 0 ? v.duration : (e.d || 0) / 1000;
      linie.style.width = (ges ? Math.min(84, v.currentTime / ges * 84) : 0).toFixed(1) + "%";
      knopf.innerHTML = v.paused ? PLAY : PAUSE; f.classList.toggle("spielt", !v.paused);
      if (!v.paused) f.classList.add("lief");
      if (!v.paused && typeof dauerText === "function") dz.textContent = dauerText(v.currentTime * 1000);
    };
    v.addEventListener("timeupdate", malen); v.addEventListener("play", malen); v.addEventListener("pause", malen);
    v.addEventListener("ended", () => { v.currentTime = 0; dz.textContent = dauerText(e.d); malen(); linie.style.width = "0%"; });
    f.addEventListener("contextmenu", (x) => x.preventDefault());
    f.onclick = async (x) => {
      x.stopPropagation();
      if (!v.paused) { v.pause(); return; }
      if (!v.src) {
        let u = await fotoUrl(e.id);
        if (!u && e.vr && window.medienVideoSichern) {
          f.classList.add("laedt");
          const vorher = dz.textContent;
          try { await window.medienVideoSichern(e.id, e.vr, e.vs, e.vm, (q) => { dz.textContent = Math.round(q * 100) + " %"; }); u = await fotoUrl(e.id); } catch (x) { u = null; }
          f.classList.remove("laedt"); dz.textContent = vorher;
          if (!u) { melde("Dieses Video ist nicht mehr verfügbar.", "fehler"); return; }
        }
        if (!u) { melde("Dieses Video ist auf diesem Handy nicht mehr da.", "fehler"); return; }
        v.src = u;
      }
      if (vnSpielt && vnSpielt !== v) vnSpielt.pause();
      vnSpielt = v; v.muted = false;
      v.play().catch(() => {   });
    };
  };
  window.videoPlayZeichen = () => PLAY;
  window.videoPauseZeichen = () => PAUSE;

  async function oeffFotoVerteilen(f, text) {
    if (sendeLaeuft) return;
    let an = kontakte.filter((k) => k.pub && !k.einseitig && !k.getrennt && !(typeof istGesperrt === "function" && istGesperrt(k.adresse)));
    const nur = window.oeffBlatt && window.oeffBlatt.auswahl ? window.oeffBlatt.auswahl() : null;
    if (nur) { an = an.filter((k) => nur.has(k.adresse)); if (!an.length) { melde("Bitte mindestens einen Empfänger wählen", "fehler"); return; } }
    if (!an.length) { melde("Du hast noch keine Kontakte – erst jemanden aufnehmen", "fehler"); return; }
    sendeLaeuft = true;
    const mid = neueMid(), id = "p" + Date.now() + Math.floor(Math.random() * 1000);
    const inhalt = await fotoInhalt(f, text, { n: an.length, stunden: BEITRAG_STUNDEN });
    if (!inhalt) { sendeLaeuft = false; melde("Hochladen hat nicht geklappt – bitte nochmal", "fehler"); return; }
    let gut = 0, fertig = 0;
    const nichtAn = [];
    fortschrittZeigen(0, an.length);
    const eins = async (k) => {
      try {
        const paket = await paketBauen(k, "p", inhalt, null, mid);
        if (!paket || paket.length > PAKET_GROSS_MAX) throw new Error("zu groß");
        const a = await ruf("/api/senden", { an: k.adresse, code: paket, leise: true });
        if (a.ok) gut++; else nichtAn.push(k.adresse);
      } catch (x) { nichtAn.push(k.adresse); }
      fortschrittZeigen(++fertig, an.length);
    };
    const warte = an.slice();
    await Promise.all(Array.from({ length: Math.min(4, warte.length) }, async () => { while (warte.length) await eins(warte.shift()); }));
    fortschrittZeigen(null);
    sendeLaeuft = false;
    if (!gut) { melde("Nicht angekommen – bitte nochmal", "fehler"); return; }
    try { await tonLegen(id, f.blob); } catch (x) {   }
    oeffentlich.push(Object.assign({ id: "o" + Date.now(), von: "ich", text, bild: id, w: f.w, h: f.h, t: Date.now(), neu: false, mid, emp: an.map((k) => k.adresse) }, nichtAn.length ? { na: nichtAn } : {}));
    schreib("oeffentlich", oeffentlich);
    const of = $("#oeff-feld"); if (of) { of.value = ""; of.dispatchEvent(new Event("input", { bubbles: true })); }
    try { window.oeffBlatt && window.oeffBlatt.zu(); } catch (x) {   }
    zeigeBereich("oeff"); oeffListeZeigen();
    infoZeigen("Foto öffentlich an " + gut + (gut === 1 ? " Kontakt" : " Kontakte") + " verteilt");
  }

  const knopf = knopfMit("rund foto weg", SYM.kamera, "Foto senden"); knopf.id = "b-foto";
  const feld = $("#chat-feld"); if (feld && feld.parentNode) feld.parentNode.insertBefore(knopf, feld);
  knopf.onclick = () => { if (offenerChat) kameraAuf({ ziel: "chat", adr: offenerChat }); };
  window.fotoKnopfZeigen = function (an) { knopf.classList.toggle("weg", !an); };
  const platzOeff = $("#oeff-blatt-senden-platz");
  if (platzOeff) {
    const b = knopfMit("blatt-kamera", SYM.kamera, "Foto veröffentlichen"); b.id = "b-oeff-foto";
    b.onclick = () => { const of = $("#oeff-feld"); kameraAuf({ ziel: "oeff", text: of ? of.value.trim() : "" }); };
    platzOeff.parentNode.insertBefore(b, platzOeff);
  }
  const sendenChat = $("#b-chat-blatt-senden");
  if (sendenChat) {
    const b = knopfMit("blatt-kamera", SYM.kamera, "Foto senden"); b.id = "b-chat-blatt-foto";
    b.onclick = () => {
      const z = window.chatBlatt && window.chatBlatt.fotoZiel ? window.chatBlatt.fotoZiel() : { ziele: [] };
      if (!z.ziele.length) { melde("Erst oben auswählen, an wen das Foto gehen soll", "fehler"); return; }
      kameraAuf({ ziel: "chat", ziele: z.ziele, text: z.text, blatt: true });
    };
    sendenChat.parentNode.insertBefore(b, sendenChat);
  }

  einenSchrittZurueck = ((alt) => function () {
    if (!vv.classList.contains("weg")) { vvSchliessen(); return true; }
    if (!voll.classList.contains("weg")) { vollZu(); return true; }
    if (!fp.classList.contains("weg") && schneiden) { schneidenAus(); malen(); return true; }
    if (!fp.classList.contains("weg")) { pruefenZu(); ziel = null; return true; }
    if (!fk.classList.contains("weg")) { kameraZu(); ziel = null; return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && strom) kameraZu();
    if (document.hidden) { vvVideo.pause(); fpVideo.pause(); if (vnSpielt) vnSpielt.pause(); }
  });
  setInterval(() => { try { tonAufraeumen(); } catch (x) {   } }, 10 * 60 * 1000);
})();
