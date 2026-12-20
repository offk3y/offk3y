(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const MAX_SEITE = 4096, JPEG_Q = 0.92, MINI_KURZ = 320, MINI_Q = 0.8, ZOOM_MAX = 5, VORSCHAU_SEITE = 2048, VERLAUF_MAX = 50;
  const SCHRIFT = '-apple-system, "SF Pro Text", "Helvetica Neue", "Segoe UI", Arial, sans-serif';
  const FARBEN = { w: "#ffffff", g: "#f2b53a", s: "#0a0a0a" };
  const SPITZEN = ["l", "u", "r"], SPITZE_TEXT = { l: "Spitze links", u: "Spitze unten", r: "Spitze rechts" }, SPITZE_KURZ = { l: "Spitze ←", u: "Spitze ↓", r: "Spitze →" };
  const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

  let fotos = [];
  const minis = {}, miniLaeuft = {};

  async function laden() { fotos = await OK.geheimLesen("fotos", []); sortieren(); }
  const sortieren = () => fotos.sort((a, b) => b.t - a.t);
  const metaSpeichern = () => OK.geheimSchreiben("fotos", fotos);
  function fotoNr(id) { for (let i = 0; i < fotos.length; i++) if (fotos[i].id === id) return i; return -1; }
  function miniUrl(id) {
    if (minis[id]) return Promise.resolve(minis[id]);
    if (!miniLaeuft[id]) {
      miniLaeuft[id] = OK.blobLesen("m:" + id).then((b) => {
        delete miniLaeuft[id];
        if (!b || fotoNr(id) < 0) return null;
        if (!minis[id]) minis[id] = URL.createObjectURL(b);
        return minis[id];
      }).catch(() => { delete miniLaeuft[id]; return null; });
    }
    return miniLaeuft[id];
  }
  function miniWeg(id) { if (minis[id]) { URL.revokeObjectURL(minis[id]); delete minis[id]; } }

  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function freigeben(c) { if (c && c.getContext) { c.width = 0; c.height = 0; } }
  function glatt(g) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; return g; }
  function skalieren(q, zw, zh) {
    let w = q.naturalWidth || q.width, h = q.naturalHeight || q.height, akt = q, alt = null;
    while (w > zw * 2 && h > zh * 2) {
      const c = leinwand(w / 2, h / 2);
      glatt(c.getContext("2d")).drawImage(akt, 0, 0, c.width, c.height);
      if (alt) freigeben(alt);
      alt = c; akt = c; w = c.width; h = c.height;
    }
    const z = leinwand(zw, zh);
    glatt(z.getContext("2d")).drawImage(akt, 0, 0, z.width, z.height);
    if (alt) freigeben(alt);
    return z;
  }
  function vorschauBild(c) { const f = Math.min(1, MINI_KURZ / Math.min(c.width, c.height)); return skalieren(c, c.width * f, c.height * f); }
  async function bildAblegen(c, id) {
    const gross = await OK.alsBlob(c, "image/jpeg", JPEG_Q);
    if (!gross) throw new Error("Bild ließ sich nicht umwandeln");
    const m = vorschauBild(c), klein = await OK.alsBlob(m, "image/jpeg", MINI_Q);
    freigeben(m);
    await OK.blobSchreiben("f:" + id, gross);
    await OK.blobSchreiben("m:" + id, klein);
    return { w: c.width, h: c.height, b: gross.size };
  }
  async function neuesFoto(c, t, extra) {
    const id = OK.id(), m = await bildAblegen(c, id);
    const f = Object.assign({ id: id, t: t }, m, extra || {});
    fotos.push(f); sortieren(); await metaSpeichern();
    return f;
  }
  async function fotosLoeschen(ids) {
    const weg = {};
    for (const id of ids) { weg[id] = 1; await OK.loesche("f:" + id); await OK.loesche("m:" + id); miniWeg(id); }
    fotos = fotos.filter((f) => !weg[f.id]);
    await metaSpeichern();
  }

  let wahlModus = false, wahl = {}, beob = null;
  function tagName(ts) {
    const d = new Date(ts), h = new Date(); h.setHours(0, 0, 0, 0);
    const diff = Math.round((h.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Gestern";
    return TAGE[d.getDay()] + " · " + OK.datum(ts);
  }
  const uhrzeit = (ts) => { const d = new Date(ts); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
  function galerieBauen() {
    const g = $("#galerie");
    $("#anzahl").textContent = !fotos.length ? "" : fotos.length === 1 ? "1 Foto" : fotos.length + " Fotos";
    $("#waehlen").classList.toggle("weg", !fotos.length && !wahlModus);
    if (beob) beob.disconnect();
    if (!fotos.length) {
      g.innerHTML = '<p class="leer">Noch keine Fotos. Tippe unten rechts auf die Kamera.<br><br>Jedes Foto bleibt auf diesem Gerät – verschlüsselt, ohne Ort, nie online.</p>';
      return;
    }
    let html = "", tagAlt = "";
    for (const f of fotos) {
      const tag = tagName(f.t);
      if (tag !== tagAlt) { if (tagAlt) html += "</div>"; html += '<div class="gruppe">' + esc(tag) + '</div><div class="raster">'; tagAlt = tag; }
      html += '<button class="kachel' + (wahl[f.id] ? " an" : "") + '" data-id="' + f.id + '" aria-label="Foto ' + OK.datum(f.t, true) + '"><img alt=""' +
        (minis[f.id] ? ' src="' + minis[f.id] + '"' : "") + "></button>";
    }
    g.innerHTML = html + "</div>";
    const offen = OK.$$(".kachel", g).filter((k) => !k.firstChild.getAttribute("src"));
    if (!window.IntersectionObserver) { offen.forEach(miniFuellen); return; }
    beob = new IntersectionObserver((eintraege) => {
      for (const e of eintraege) if (e.isIntersecting) { beob.unobserve(e.target); miniFuellen(e.target); }
    }, { root: g, rootMargin: "400px 0px" });
    offen.forEach((k) => beob.observe(k));
  }
  function miniFuellen(k) { miniUrl(k.getAttribute("data-id")).then((u) => { if (u) k.firstChild.src = u; }); }
  function wahlAn(an) {
    wahlModus = an; wahl = {};
    $("#s-haupt").classList.toggle("wahl", an);
    $("#waehlen").textContent = an ? "Fertig" : "Auswählen";
    $("#wahl-leiste").classList.toggle("weg", !an);
    $("#neu").classList.toggle("weg", an);
    for (const k of OK.$$("#galerie .kachel.an")) k.classList.remove("an");
    wahlZaehlen();
    galerieBauen();
  }
  function wahlZaehlen() {
    const n = Object.keys(wahl).length;
    $("#wahl-zahl").textContent = n ? (n === 1 ? "1 Foto gewählt" : n + " Fotos gewählt") : "Fotos antippen";
    $("#wahl-weg").disabled = !n;
  }
  async function wahlLoeschen() {
    const ids = Object.keys(wahl); if (!ids.length) return;
    const t = ids.length === 1 ? "1 Foto" : ids.length + " Fotos";
    if (!(await OK.frage(t + " löschen?", t + " werden endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
    await fotosLoeschen(ids);
    OK.meldung(t + " gelöscht.");
    wahlAn(false);
  }

  const kam = $("#kamera"), kamBild = $("#k-bild"), ausl = $("#k-ausl");
  let video = null, vorne = false, eigenStrom = null, lauf = 0, startet = false, zoomF = 1, kette = Promise.resolve(), zuletzt = null, wartend = 0;
  const kamOffen = () => !kam.classList.contains("weg");
  function stromAus() {
    OK.kameraAus();
    if (eigenStrom) { eigenStrom.getTracks().forEach((t) => t.stop()); eigenStrom = null; }
    if (video) { video.srcObject = null; if (video.parentNode) video.parentNode.removeChild(video); video = null; }
  }
  async function stromAn() {
    stromAus();
    const meinLauf = ++lauf;
    const v = document.createElement("video");
    v.setAttribute("playsinline", ""); v.setAttribute("autoplay", ""); v.setAttribute("muted", ""); v.muted = true; v.autoplay = true;
    kamBild.appendChild(v); video = v;
    $("#k-fehler").classList.add("weg"); zoomSetzen(1);
    startet = true; $("#k-wechsel").disabled = true;
    try {
      if (vorne) {
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "user" }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
        if (meinLauf !== lauf) { st.getTracks().forEach((t) => t.stop()); return; }
        eigenStrom = st; v.srcObject = st;
        try { await v.play(); } catch (x) {   }
      } else {
        await OK.kameraAn(v, 3840);
        if (meinLauf !== lauf) { OK.kameraAus(); return; }
      }
    } catch (x) {
      if (meinLauf !== lauf) return;
      const f = $("#k-fehler");
      f.textContent = x && x.name === "NotAllowedError" ? OK.kameraFehlerText : "Die Kamera startet gerade nicht. Schließen und noch einmal öffnen.";
      f.classList.remove("weg");
    } finally {
      if (meinLauf === lauf) { startet = false; $("#k-wechsel").disabled = false; }
    }
  }
  function zoomSetzen(f) {
    zoomF = Math.min(ZOOM_MAX, Math.max(1, f));
    if (video) video.style.transform = (vorne ? "scaleX(-1) " : "") + (zoomF > 1.001 ? "scale(" + zoomF + ")" : "");
    const z = $("#k-zoom");
    z.textContent = zoomF.toFixed(1).replace(".", window.SPRACHE === "en" ? "." : ",") + "×";
    z.classList.toggle("an", zoomF > 1.04);
  }
  function kameraAuf() {
    if (startet) return;
    kam.classList.remove("weg");
    zuletzt = fotos.length ? fotos[0].id : null; letztesZeigen(false);
    stromAn();
  }
  function kameraZu() {
    lauf++; startet = false; $("#k-wechsel").disabled = false;
    stromAus(); kam.classList.add("weg");
    galerieBauen();
  }
  function letztesZeigen(neu) {
    const k = $("#k-letztes"), img = k.firstChild;
    if (!zuletzt) { img.removeAttribute("src"); return; }
    miniUrl(zuletzt).then((u) => {
      if (!u) return;
      img.src = u;
      if (neu) { k.classList.remove("neu"); void k.offsetWidth; k.classList.add("neu"); }
    });
  }
  function ausschnitt(c, z) {
    const w = c.width / z, h = c.height / z, n = leinwand(w, h);
    glatt(n.getContext("2d")).drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, n.width, n.height);
    freigeben(c); return n;
  }
  function gespiegelt(c) {
    const n = leinwand(c.width, c.height), g = n.getContext("2d");
    g.translate(n.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
    freigeben(c); return n;
  }
  function ausloesen() {
    if (!video || !video.videoWidth || ausl.disabled) return;
    ausl.disabled = true;
    const b = $("#k-blitz"); b.classList.remove("an"); void b.offsetWidth; b.classList.add("an");
    let c = OK.standbild(video, MAX_SEITE);
    if (zoomF > 1.01) c = ausschnitt(c, zoomF);
    if (vorne) c = gespiegelt(c);
    const t = Date.now();
    wartend++;
    setTimeout(() => { ausl.disabled = wartend >= 3; }, 250);
    kette = kette.then(() => neuesFoto(c, t)).then((f) => {
      zuletzt = f.id; letztesZeigen(true);
      if (!kamOffen()) galerieBauen();
    }).catch(() => { OK.meldung("Foto konnte nicht gespeichert werden."); }).then(() => {
      freigeben(c); wartend--;
      if (wartend < 3) ausl.disabled = false;
    });
  }
  (function () {
    const p = new Map(); let d0 = 0, z0 = 1;
    const abstand = () => { const a = Array.from(p.values()); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    kamBild.addEventListener("pointerdown", (e) => {
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { kamBild.setPointerCapture(e.pointerId); } catch (x) {   }
      if (p.size === 2) { d0 = abstand(); z0 = zoomF; }
    });
    kamBild.addEventListener("pointermove", (e) => {
      if (!p.has(e.pointerId)) return;
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (p.size === 2 && d0 > 0) zoomSetzen(z0 * abstand() / d0);
    });
    const los = (e) => { p.delete(e.pointerId); if (p.size < 2) d0 = 0; };
    kamBild.addEventListener("pointerup", los); kamBild.addEventListener("pointercancel", los);
    kamBild.addEventListener("dblclick", () => zoomSetzen(zoomF > 1.04 ? 1 : 2));
  })();

  function betrachter(fl, cfg) {
    fl.innerHTML = '<div class="bt-spur">' + '<div class="bt-dia"><img alt=""></div>'.repeat(3) + "</div>";
    const spur = fl.firstChild;
    let dias = OK.$$(".bt-dia", spur), idx = 0, z = { s: 1, x: 0, y: 0 }, grossUrl = null, lauf = 0, grossDa = false, sperre = false;
    const bild = (k) => dias[k].firstChild;
    function lagen() { dias[0].style.left = "-100%"; dias[1].style.left = "0"; dias[2].style.left = "100%"; }
    function spurSetzen(dx, weich) { spur.style.transition = weich ? "transform .22s ease-out" : "none"; spur.style.transform = dx ? "translateX(" + dx + "px)" : ""; }
    function anwenden(weich) { const i = bild(1); i.classList.toggle("weich", !!weich); i.style.transform = z.s > 1.001 ? "translate(" + z.x + "px," + z.y + "px) scale(" + z.s + ")" : ""; }
    function zoomNull(weich) { z = { s: 1, x: 0, y: 0 }; for (const d of dias) { d.firstChild.style.transform = ""; d.firstChild.classList.remove("weich"); } if (weich) anwenden(true); }
    function grenzen() {
      const i = bild(1), W = fl.clientWidth, H = fl.clientHeight, nw = i.naturalWidth || W, nh = i.naturalHeight || H, k = Math.min(W / nw, H / nh);
      const mx = Math.max(0, (nw * k * z.s - W) / 2), my = Math.max(0, (nh * k * z.s - H) / 2);
      z.x = Math.min(mx, Math.max(-mx, z.x)); z.y = Math.min(my, Math.max(-my, z.y));
    }
    function klein(k, j, my) {
      const i = bild(k);
      if (j < 0 || j >= cfg.anzahl()) { i.removeAttribute("src"); i.style.visibility = "hidden"; return; }
      i.style.visibility = "";
      Promise.resolve(cfg.klein(j)).then((u) => { if (my === lauf && u && !(k === 1 && grossDa)) i.src = u; });
    }
    function grossLaden(my) {
      Promise.resolve(cfg.gross(idx)).then((blob) => {
        if (my !== lauf || !blob) return;
        const u = URL.createObjectURL(blob), alt = grossUrl;
        grossUrl = u; grossDa = true; bild(1).src = u;
        if (alt) URL.revokeObjectURL(alt);
      }).catch(() => {   });
    }
    function zeigen(i) {
      const n = cfg.anzahl(); if (!n) return;
      idx = Math.max(0, Math.min(n - 1, i));
      const my = ++lauf; grossDa = false; zoomNull(); spurSetzen(0); lagen(); sperre = false;
      for (let k = 0; k < 3; k++) klein(k, idx + k - 1, my);
      grossLaden(my); cfg.beiWechsel(idx);
    }
    function rollen(r) {
      const my = ++lauf; grossDa = false; zoomNull();
      idx += r;
      if (r > 0) dias.push(dias.shift()); else dias.unshift(dias.pop());
      spurSetzen(0); lagen();
      klein(r > 0 ? 2 : 0, idx + r, my);
      klein(r > 0 ? 0 : 2, idx - r, my);
      grossLaden(my); cfg.beiWechsel(idx); sperre = false;
    }
    function wischEnde(w) {
      const W = fl.clientWidth, n = cfg.anzahl();
      let r = 0;
      if (w < -W * 0.16 && idx < n - 1) r = 1; else if (w > W * 0.16 && idx > 0) r = -1;
      if (!r) { spurSetzen(0, true); return; }
      sperre = true; spurSetzen(-r * W, true);
      setTimeout(() => rollen(r), 230);
    }
    let letzterTipp = null, tippUhr = 0;
    function tipp(x, y) {
      const jetzt = Date.now();
      if (letzterTipp && jetzt - letzterTipp.t < 320 && Math.abs(x - letzterTipp.x) < 40 && Math.abs(y - letzterTipp.y) < 40) {
        clearTimeout(tippUhr); letzterTipp = null;
        if (z.s > 1.01) { zoomNull(true); return; }
        const r = fl.getBoundingClientRect(), mx = x - r.left - r.width / 2, my = y - r.top - r.height / 2, s2 = 2.5;
        z = { s: s2, x: mx - s2 * mx, y: my - s2 * my }; grenzen(); anwenden(true);
        return;
      }
      letzterTipp = { t: jetzt, x: x, y: y };
      clearTimeout(tippUhr);
      tippUhr = setTimeout(() => { letzterTipp = null; if (cfg.beiTipp) cfg.beiTipp(); }, 330);
    }
    const p = new Map(); let st = null, zwei = null, wisch = 0;
    function mitte() { const a = Array.from(p.values()); return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; }
    fl.addEventListener("pointerdown", (e) => {
      if (sperre) return;
      try { fl.setPointerCapture(e.pointerId); } catch (x) {   }
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      bild(1).classList.remove("weich");
      if (p.size === 1) st = { x: e.clientX, y: e.clientY, t: Date.now(), zx: z.x, zy: z.y, bewegt: false };
      else if (p.size === 2) { zwei = mitte(); if (st) st.bewegt = true; if (wisch) { wisch = 0; spurSetzen(0, true); } }
    });
    fl.addEventListener("pointermove", (e) => {
      if (!p.has(e.pointerId) || sperre) return;
      p.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (p.size >= 2 && zwei) {
        const m = mitte(), r = fl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const s2 = Math.max(1, Math.min(6, z.s * m.d / (zwei.d || 1)));
        z.x = (m.x - cx) - (s2 / z.s) * (zwei.x - cx - z.x);
        z.y = (m.y - cy) - (s2 / z.s) * (zwei.y - cy - z.y);
        z.s = s2; zwei = m; grenzen(); anwenden();
        return;
      }
      if (!st) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.bewegt && Math.abs(dx) + Math.abs(dy) > 8) st.bewegt = true;
      if (!st.bewegt) return;
      if (z.s > 1.01) { z.x = st.zx + dx; z.y = st.zy + dy; grenzen(); anwenden(); return; }
      let w = dx;
      if ((idx === 0 && w > 0) || (idx === cfg.anzahl() - 1 && w < 0)) w /= 3;
      wisch = w; spurSetzen(w);
    });
    const los = (e) => {
      if (!p.has(e.pointerId)) return;
      p.delete(e.pointerId);
      if (p.size === 1) { const a = Array.from(p.values())[0]; st = { x: a.x, y: a.y, t: 0, zx: z.x, zy: z.y, bewegt: true }; zwei = null; return; }
      if (p.size) return;
      zwei = null;
      if (z.s < 1.04 && z.s !== 1) zoomNull(true);
      if (st && !st.bewegt && e.type === "pointerup" && Date.now() - st.t < 350) tipp(e.clientX, e.clientY);
      else if (wisch) { const w = wisch; wisch = 0; wischEnde(w); }
      st = null;
    };
    fl.addEventListener("pointerup", los); fl.addEventListener("pointercancel", los);
    lagen();
    return {
      zeigen: zeigen,
      index: () => idx,
      zu: () => { lauf++; clearTimeout(tippUhr); for (const d of dias) d.firstChild.removeAttribute("src"); if (grossUrl) { URL.revokeObjectURL(grossUrl); grossUrl = null; } }
    };
  }

  let ansicht = null;
  function ansichtAuf(i) {
    if (i < 0 || !fotos.length) return;
    OK.zeige("s-ansicht"); $("#s-ansicht").classList.remove("ruhe");
    ansicht.zeigen(i);
  }
  function ansichtZu() { ansicht.zu(); OK.zeige("s-haupt"); galerieBauen(); }
  function ansichtStand(i) {
    const f = fotos[i]; if (!f) return;
    $("#a-datum").textContent = tagName(f.t) + " · " + uhrzeit(f.t);
    $("#a-nr").textContent = (i + 1) + " / " + fotos.length;
  }
  const izeile = (a, b) => '<div class="i-zeile"><span>' + esc(a) + "</span><span>" + esc(b) + "</span></div>";
  function infoZeigen() {
    const f = fotos[ansicht.index()]; if (!f) return;
    const mp = (f.w * f.h / 1e6).toFixed(1).replace(".", window.SPRACHE === "en" ? "." : ",");
    OK.blatt('<h2 class="sx-name">Info</h2>' + izeile("Aufgenommen", OK.datum(f.t, true)) + izeile("Größe", f.w + " × " + f.h + " Pixel · " + mp + " MP") +
      izeile("Datei", OK.groesse(f.b) + " · JPEG") + (f.bearb ? izeile("Bearbeitet", OK.datum(f.bearb, true)) : "") +
      '<p class="leise klein hinweis">Verschlüsselt auf diesem Gerät gespeichert – ohne Ort und ohne Geräte-Angaben.</p><button class="knopf" data-zu>Schließen</button>');
  }
  async function fotoLoeschen() {
    const i = ansicht.index(), f = fotos[i]; if (!f) return;
    if (!(await OK.frage("Foto löschen?", "Das Foto wird endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
    await fotosLoeschen([f.id]);
    OK.meldung("Foto gelöscht.");
    if (!fotos.length) { ansichtZu(); return; }
    ansicht.zeigen(Math.min(i, fotos.length - 1));
  }

  const buehne = $("#b-buehne"), bc = $("#b-bild"), rahmen = $("#b-rahmen"), messG = document.createElement("canvas").getContext("2d");
  let B = null;
  const schrift = (s) => "500 " + s + "px " + SCHRIFT;
  function dimsR() { return B.z.rot % 2 ? { W: B.H0, H: B.W0 } : { W: B.W0, H: B.H0 }; }
  let oeffnet = false;
  async function bearbeitenAuf() {
    const f = fotos[ansicht.index()]; if (!f || oeffnet) return;
    oeffnet = true;
    try {
      const blob = await OK.blobLesen("f:" + f.id);
      if (!blob) { OK.meldung("Foto nicht gefunden."); return; }
      const img = await OK.bildLaden(blob), W0 = img.naturalWidth, H0 = img.naturalHeight, fv = Math.min(1, VORSCHAU_SEITE / Math.max(W0, H0));
      B = { foto: f, bild: img, url: img.src, W0: W0, H0: H0, vq: fv < 1 ? skalieren(img, W0 * fv, H0 * fv) : img,
        z: { rot: 0, crop: { x: 0, y: 0, w: W0, h: H0 }, ebenen: [] }, verlauf: [], wahl: -1, schnitt: null, laeuft: false };
      OK.zeige("s-bearbeiten"); leisteZeigen(); requestAnimationFrame(malen);
    } catch (x) { OK.meldung("Foto lässt sich nicht öffnen."); } finally { oeffnet = false; }
  }
  function bearbeitenZu() {
    if (!B) return;
    if (B.url) URL.revokeObjectURL(B.url);
    if (B.vq !== B.bild) freigeben(B.vq);
    B = null; rahmen.classList.add("weg"); freigeben(bc);
  }
  function merken() { B.verlauf.push(JSON.stringify(B.z)); if (B.verlauf.length > VERLAUF_MAX) B.verlauf.shift(); }
  function rueckgaengig() {
    if (!B || !B.verlauf.length) return;
    B.z = JSON.parse(B.verlauf.pop()); B.wahl = -1;
    if (B.schnitt) { B.schnitt = null; rahmen.classList.add("weg"); }
    leisteZeigen(); malen();
  }
  function sicht() {
    const BW = buehne.clientWidth, BH = buehne.clientHeight, d = dimsR();
    const v = B.schnitt ? { x: 0, y: 0, w: d.W, h: d.H } : B.z.crop, pad = B.schnitt ? 26 : 10;
    const k = Math.max(1e-6, Math.min((BW - 2 * pad) / v.w, (BH - 2 * pad) / v.h));
    return { BW: BW, BH: BH, k: k, v: v, ox: (BW - v.w * k) / 2 - v.x * k, oy: (BH - v.h * k) / 2 - v.y * k };
  }
  function bildZeichnen(g, q) {
    const r = B.z.rot, W0 = B.W0, H0 = B.H0;
    g.save();
    if (r === 1) { g.translate(H0, 0); g.rotate(Math.PI / 2); }
    else if (r === 2) { g.translate(W0, H0); g.rotate(Math.PI); }
    else if (r === 3) { g.translate(0, W0); g.rotate(-Math.PI / 2); }
    g.drawImage(q, 0, 0, W0, H0);
    g.restore();
  }
  function ebeneMass(e) {
    const s = e.s, zeilen = String(e.text).split("\n"), lh = s * 1.22;
    messG.font = schrift(s);
    let tw = 0; for (const t of zeilen) tw = Math.max(tw, messG.measureText(t).width);
    const th = zeilen.length * lh;
    if (e.art !== "blase") { const r = s * 0.2; return { zeilen: zeilen, lh: lh, th: th, x0: -tw / 2 - r, y0: -th / 2 - r, x1: tw / 2 + r, y1: th / 2 + r }; }
    const px = s * 0.8, py = s * 0.55, tb = s * 0.8, lang = s * 1.1, h = th + 2 * py, rad = Math.min(s * 0.9, h / 2);
    const w = Math.max(tw + 2 * px, 2 * rad + tb + s * 0.4), L = -w / 2, T = -h / 2, R = L + w, U = T + h;
    let xa, xb, sx;
    if (e.spitze === "r") { xb = R - rad; xa = xb - tb; sx = R + lang * 0.35; }
    else if (e.spitze === "u") { xa = -tb / 2; xb = tb / 2; sx = -tb * 0.2; }
    else { xa = L + rad; xb = xa + tb; sx = L - lang * 0.35; }
    return { zeilen: zeilen, lh: lh, th: th, L: L, T: T, R: R, U: U, rad: rad, xa: xa, xb: xb, sx: sx, sy: U + lang,
      x0: Math.min(L, sx), y0: T, x1: Math.max(R, sx), y1: U + lang };
  }
  function ebeneBox(e) {
    const m = ebeneMass(e);
    let pt = [[m.x0, m.y0], [m.x1, m.y0], [m.x1, m.y1], [m.x0, m.y1]];
    for (let i = 0; i < (e.d || 0); i++) pt = pt.map((p) => [-p[1], p[0]]);
    const xs = pt.map((p) => p[0]), ys = pt.map((p) => p[1]);
    return { x0: e.x + Math.min.apply(null, xs), y0: e.y + Math.min.apply(null, ys), x1: e.x + Math.max.apply(null, xs), y1: e.y + Math.max.apply(null, ys) };
  }
  function ebeneZeichnen(g, e) {
    const m = ebeneMass(e), s = e.s, dunkel = e.farbe === "s";
    g.save();
    g.translate(e.x, e.y); if (e.d) g.rotate(e.d * Math.PI / 2);
    g.font = schrift(s); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    if (e.art === "blase") {
      g.beginPath();
      g.moveTo(m.L + m.rad, m.T);
      g.lineTo(m.R - m.rad, m.T); g.arcTo(m.R, m.T, m.R, m.T + m.rad, m.rad);
      g.lineTo(m.R, m.U - m.rad); g.arcTo(m.R, m.U, m.R - m.rad, m.U, m.rad);
      g.lineTo(m.xb, m.U); g.lineTo(m.sx, m.sy); g.lineTo(m.xa, m.U);
      g.lineTo(m.L + m.rad, m.U); g.arcTo(m.L, m.U, m.L, m.U - m.rad, m.rad);
      g.lineTo(m.L, m.T + m.rad); g.arcTo(m.L, m.T, m.L + m.rad, m.T, m.rad);
      g.closePath();
      g.fillStyle = FARBEN[e.farbe] || FARBEN.w; g.fill();
      g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = dunkel ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.35)"; g.stroke();
      g.fillStyle = dunkel ? "#ffffff" : "#0a0a0a";
      zeilenMalen(g, m, e, false);
    } else {
      g.lineWidth = s * 0.14; g.strokeStyle = dunkel ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.5)";
      g.fillStyle = FARBEN[e.farbe] || FARBEN.w;
      zeilenMalen(g, m, e, true);
    }
    g.restore();
  }
  function zeilenMalen(g, m, e, kontur) {
    for (let i = 0; i < m.zeilen.length; i++) {
      const y = -m.th / 2 + m.lh * (i + 0.5);
      if (kontur) g.strokeText(m.zeilen[i], 0, y);
      g.fillText(m.zeilen[i], 0, y);
    }
  }
  function malen() {
    if (!B || $("#s-bearbeiten").classList.contains("weg")) return;
    const S = sicht(), dpr = window.devicePixelRatio || 1, cw = Math.round(S.BW * dpr), ch = Math.round(S.BH * dpr);
    if (bc.width !== cw || bc.height !== ch) { bc.width = cw; bc.height = ch; }
    const g = glatt(bc.getContext("2d"));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    g.setTransform(dpr * S.k, 0, 0, dpr * S.k, dpr * S.ox, dpr * S.oy);
    g.save(); g.beginPath(); g.rect(S.v.x, S.v.y, S.v.w, S.v.h); g.clip();
    bildZeichnen(g, B.vq);
    for (const e of B.z.ebenen) ebeneZeichnen(g, e);
    g.restore();
    if (B.wahl >= 0 && !B.schnitt && B.z.ebenen[B.wahl]) {
      const m = ebeneBox(B.z.ebenen[B.wahl]), pad = 6;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.strokeStyle = "rgba(255,228,154,.95)"; g.lineWidth = 1; g.setLineDash([5, 4]);
      g.strokeRect(S.ox + m.x0 * S.k - pad, S.oy + m.y0 * S.k - pad, (m.x1 - m.x0) * S.k + 2 * pad, (m.y1 - m.y0) * S.k + 2 * pad);
      g.setLineDash([]);
    }
    if (B.schnitt) { const r = B.schnitt.r; rahmen.style.left = r.x + "px"; rahmen.style.top = r.y + "px"; rahmen.style.width = r.w + "px"; rahmen.style.height = r.h + "px"; }
    $("#b-zurueck").disabled = !B.verlauf.length;
  }
  function leisteZeigen() {
    const ebene = B && !B.schnitt && B.wahl >= 0 ? B.z.ebenen[B.wahl] : null;
    $("#b-werkzeuge").classList.toggle("weg", !!(B && B.schnitt) || !!ebene);
    $("#b-schnitt").classList.toggle("weg", !(B && B.schnitt));
    $("#b-ebene").classList.toggle("weg", !ebene);
    if (ebene) {
      for (const f of OK.$$("#b-ebene .farbe")) f.classList.toggle("an", f.getAttribute("data-f") === ebene.farbe);
      const sp = $("#e-spitze"); sp.classList.toggle("weg", ebene.art !== "blase"); const sk = SPITZE_TEXT[ebene.spitze] ? ebene.spitze : "l";
      sp.textContent = SPITZE_KURZ[sk]; sp.setAttribute("aria-label", SPITZE_TEXT[sk]); sp.setAttribute("data-s", sk);
    }
    if (B && B.schnitt) for (const q of OK.$$("#b-schnitt .quote")) q.classList.toggle("an", Number(q.getAttribute("data-q")) === B.schnitt.q);
    $("#b-zurueck").disabled = !(B && B.verlauf.length);
  }
  function textFenster(titel, wert) {
    return new Promise((ok) => {
      let erg = null;
      OK.blatt('<h2 class="sx-name">' + esc(titel) + '</h2><textarea id="t-ein" rows="3" maxlength="300" placeholder="Text eingeben">' + esc(wert) + "</textarea>" +
        '<button class="knopf voll" id="t-ok">Übernehmen</button><button class="knopf" data-zu>Abbrechen</button>', () => ok(erg));
      $("#t-ok").addEventListener("click", () => { erg = $("#t-ein").value.replace(/\s+$/, ""); OK.blattZu(); });
      setTimeout(() => { const t = $("#t-ein"); if (t) t.focus(); }, 80);
    });
  }
  async function neueEbene(art) {
    if (!B) return;
    const t = await textFenster(art === "blase" ? "Sprechblase" : "Text", "");
    if (!B || !t || !t.trim()) return;
    const c = B.z.crop, kurz = Math.min(c.w, c.h);
    merken();
    B.z.ebenen.push({ art: art, text: t, x: c.x + c.w / 2, y: c.y + c.h * (art === "blase" ? 0.36 : 0.5), s: Math.max(12, kurz * (art === "blase" ? 0.055 : 0.07)),
      farbe: "w", spitze: "l" });
    B.wahl = B.z.ebenen.length - 1; leisteZeigen(); malen();
  }
  async function textAendern() {
    if (!B || B.wahl < 0) return;
    const i = B.wahl, e = B.z.ebenen[i];
    const t = await textFenster(e.art === "blase" ? "Sprechblase" : "Text", e.text);
    if (!B || t === null || t === e.text) return;
    merken();
    if (!t.trim()) { B.z.ebenen.splice(i, 1); B.wahl = -1; } else e.text = t;
    leisteZeigen(); malen();
  }
  function ebeneAendern(fn) { if (!B || B.wahl < 0) return; merken(); fn(B.z.ebenen[B.wahl]); leisteZeigen(); malen(); }
  function groesse(f) {
    const c = B.z.crop, kurz = Math.min(c.w, c.h);
    ebeneAendern((e) => { e.s = Math.max(Math.max(10, kurz * 0.02), Math.min(kurz * 0.3, e.s * f)); });
  }
  function drehen() {
    if (!B) return;
    merken();
    const d = dimsR(), c = B.z.crop;
    B.z.crop = { x: d.H - (c.y + c.h), y: c.x, w: c.h, h: c.w };
    for (const e of B.z.ebenen) { const x = e.x; e.x = d.H - e.y; e.y = x; e.d = ((e.d || 0) + 1) % 4; }
    B.z.rot = (B.z.rot + 1) % 4;
    malen();
  }
  {
    let zug = null;
    buehne.addEventListener("pointerdown", (e) => {
      if (!B || B.schnitt || e.target !== bc) return;
      const S = sicht(), r = buehne.getBoundingClientRect(), ax = (e.clientX - r.left - S.ox) / S.k, ay = (e.clientY - r.top - S.oy) / S.k, tol = 12 / S.k;
      let treffer = -1;
      for (let i = B.z.ebenen.length - 1; i >= 0; i--) {
        const m = ebeneBox(B.z.ebenen[i]);
        if (ax >= m.x0 - tol && ax <= m.x1 + tol && ay >= m.y0 - tol && ay <= m.y1 + tol) { treffer = i; break; }
      }
      const war = B.wahl; B.wahl = treffer; leisteZeigen(); malen();
      if (treffer < 0) return;
      try { buehne.setPointerCapture(e.pointerId); } catch (x) {   }
      const el = B.z.ebenen[treffer];
      zug = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ex: el.x, ey: el.y, k: S.k, bewegt: false, schon: war === treffer };
    });
    buehne.addEventListener("pointermove", (e) => {
      if (!zug || e.pointerId !== zug.id || !B) return;
      const dx = e.clientX - zug.sx, dy = e.clientY - zug.sy;
      if (!zug.bewegt && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!zug.bewegt) { zug.bewegt = true; merken(); }
      const el = B.z.ebenen[B.wahl], c = B.z.crop; if (!el) return;
      el.x = Math.min(c.x + c.w, Math.max(c.x, zug.ex + dx / zug.k));
      el.y = Math.min(c.y + c.h, Math.max(c.y, zug.ey + dy / zug.k));
      malen();
    });
    const ende = (e) => {
      if (!zug || e.pointerId !== zug.id) return;
      const z = zug; zug = null;
      if (!z.bewegt && z.schon && e.type === "pointerup") textAendern();
    };
    buehne.addEventListener("pointerup", ende); buehne.addEventListener("pointercancel", ende);
  }
  function schnittAn() {
    if (!B) return;
    B.wahl = -1; B.schnitt = { q: 0, rq: 0, r: null };
    const S = sicht(), c = B.z.crop;
    B.schnitt.r = { x: S.ox + c.x * S.k, y: S.oy + c.y * S.k, w: c.w * S.k, h: c.h * S.k };
    rahmen.classList.remove("weg", "fest"); leisteZeigen(); malen();
  }
  function schnittAus() { if (B) B.schnitt = null; rahmen.classList.add("weg"); leisteZeigen(); malen(); }
  function quoteSetzen(q) {
    if (!B || !B.schnitt) return;
    const S = sicht(), d = dimsR(), r = B.schnitt.r;
    B.schnitt.q = q;
    rahmen.classList.toggle("fest", !!q);
    if (q) {
      const rq = r.w >= r.h ? q : 1 / q, bw = d.W * S.k, bh = d.H * S.k;
      let w = bw, h = w / rq; if (h > bh) { h = bh; w = h * rq; }
      B.schnitt.rq = rq;
      B.schnitt.r = { x: S.ox + (bw - w) / 2, y: S.oy + (bh - h) / 2, w: w, h: h };
    }
    leisteZeigen(); malen();
  }
  function schnittOk() {
    if (!B || !B.schnitt) return;
    const S = sicht(), d = dimsR(), r = B.schnitt.r;
    let x = Math.max(0, Math.round((r.x - S.ox) / S.k)), y = Math.max(0, Math.round((r.y - S.oy) / S.k));
    const w = Math.max(8, Math.min(d.W - x, Math.round(r.w / S.k))), h = Math.max(8, Math.min(d.H - y, Math.round(r.h / S.k)));
    x = Math.min(x, d.W - w); y = Math.min(y, d.H - h);
    const a = B.z.crop;
    if (a.x !== x || a.y !== y || a.w !== w || a.h !== h) { merken(); B.z.crop = { x: x, y: y, w: w, h: h }; }
    schnittAus();
  }
  {
    let start = null;
    rahmen.addEventListener("pointerdown", (e) => {
      if (!B || !B.schnitt) return;
      e.stopPropagation(); e.preventDefault();
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, r: Object.assign({}, B.schnitt.r), e: e.target.getAttribute("data-e") || "" };
      try { rahmen.setPointerCapture(e.pointerId); } catch (x) {   }
    });
    rahmen.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id || !B || !B.schnitt) return;
      e.stopPropagation();
      const S = sicht(), d = dimsR(), minX = S.ox, minY = S.oy, maxX = S.ox + d.W * S.k, maxY = S.oy + d.H * S.k, MIN = 40;
      const dx = e.clientX - start.x, dy = e.clientY - start.y, a = start.r, k = start.e, rq = B.schnitt.q ? B.schnitt.rq : 0;
      const L = k.indexOf("l") >= 0, Rr = k.indexOf("r") >= 0, O = k.indexOf("o") >= 0, U = k.indexOf("u") >= 0;
      let x0 = a.x, y0 = a.y, x1 = a.x + a.w, y1 = a.y + a.h;
      if (!k) {
        x0 = Math.min(maxX - a.w, Math.max(minX, a.x + dx)); y0 = Math.min(maxY - a.h, Math.max(minY, a.y + dy)); x1 = x0 + a.w; y1 = y0 + a.h;
      } else if (!rq) {
        if (L) x0 = Math.min(x1 - MIN, Math.max(minX, a.x + dx)); else if (Rr) x1 = Math.max(x0 + MIN, Math.min(maxX, a.x + a.w + dx));
        if (O) y0 = Math.min(y1 - MIN, Math.max(minY, a.y + dy)); else if (U) y1 = Math.max(y0 + MIN, Math.min(maxY, a.y + a.h + dy));
      } else if ((L || Rr) && (O || U)) {
        const ax = L ? x1 : x0, ay = O ? y1 : y0, px = (L ? a.x : a.x + a.w) + dx, py = (O ? a.y : a.y + a.h) + dy;
        let w = Math.abs(px - ax), h = Math.abs(py - ay);
        if (w / Math.max(1, h) > rq) h = w / rq; else w = h * rq;
        const maxW = L ? ax - minX : maxX - ax, maxH = O ? ay - minY : maxY - ay;
        if (w > maxW) { w = maxW; h = w / rq; }
        if (h > maxH) { h = maxH; w = h * rq; }
        if (w < MIN || h < MIN) { const f = MIN / Math.min(w, h); w *= f; h *= f; }
        x0 = L ? ax - w : ax; x1 = x0 + w; y0 = O ? ay - h : ay; y1 = y0 + h;
      }
      B.schnitt.r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      malen();
    });
    const ende = (e) => { if (start && e.pointerId === start.id) start = null; };
    rahmen.addEventListener("pointerup", ende); rahmen.addEventListener("pointercancel", ende);
  }
  let studioLaeuft = false;
  async function studioAuf() {
    const f = fotos[ansicht.index()]; if (!f || studioLaeuft || !window.FotoStudio) return;
    studioLaeuft = true;
    let img = null;
    try {
      const blob = await OK.blobLesen("f:" + f.id);
      if (!blob) { OK.meldung("Foto nicht gefunden."); return; }
      img = await OK.bildLaden(blob);
      const c = await window.FotoStudio.oeffnen(img, { maxSeite: MAX_SEITE, fertigWort: "Speichern", gold: true });
      if (img.src) URL.revokeObjectURL(img.src);
      if (!c) return;
      OK.blatt('<h2 class="sx-name">Speichern</h2><p class="text">Das bearbeitete Foto wird in voller Auflösung gespeichert.</p>' +
        '<button class="knopf voll" id="sp-kopie">Als Kopie speichern</button><button class="knopf" id="sp-ersetzen">Original ersetzen</button>' +
        '<button class="knopf" data-zu>Nicht speichern</button>', () => { if (!c.__fertig) freigeben(c); });
      const ablegen = async (kopie) => {
        c.__fertig = true; OK.blattZu(); OK.meldung("Wird gespeichert …");
        try {
          let n;
          if (kopie) n = await neuesFoto(c, f.t + 1, { bearb: Date.now() });
          else { const m = await bildAblegen(c, f.id); Object.assign(f, m, { bearb: Date.now() }); miniWeg(f.id); await metaSpeichern(); n = f; }
          OK.meldung(kopie ? "Als Kopie gespeichert." : "Original ersetzt.");
          galerieBauen(); ansichtAuf(fotoNr(n.id));
        } catch (x) { OK.meldung("Speichern ging nicht: " + (x && x.message || x)); } finally { freigeben(c); }
      };
      $("#sp-kopie").addEventListener("click", () => ablegen(true));
      $("#sp-ersetzen").addEventListener("click", () => ablegen(false));
    } catch (x) { OK.meldung("Foto lässt sich nicht öffnen."); }
    finally { studioLaeuft = false; }
  }
  function vollBild() {
    const c = B.z.crop, lw = leinwand(c.w, c.h), g = glatt(lw.getContext("2d"));
    g.fillStyle = "#000"; g.fillRect(0, 0, lw.width, lw.height);
    g.translate(-c.x, -c.y);
    bildZeichnen(g, B.bild);
    for (const e of B.z.ebenen) ebeneZeichnen(g, e);
    return lw;
  }
  function speichernFrage() {
    if (!B) return;
    if (B.schnitt) schnittOk();
    if (!B.verlauf.length) { OK.meldung("Noch nichts geändert."); return; }
    OK.blatt('<h2 class="sx-name">Speichern</h2><p class="text">Das Foto wird in voller Auflösung neu gespeichert.</p>' +
      '<button class="knopf voll" id="sp-kopie">Als Kopie speichern</button><button class="knopf" id="sp-ersetzen">Original ersetzen</button>' +
      '<button class="knopf" data-zu>Abbrechen</button>');
    $("#sp-kopie").addEventListener("click", () => { OK.blattZu(); speichern(true); });
    $("#sp-ersetzen").addEventListener("click", () => { OK.blattZu(); speichern(false); });
  }
  async function speichern(kopie) {
    if (!B || B.laeuft) return;
    B.laeuft = true; OK.meldung("Wird gespeichert …");
    let c = null;
    try {
      c = vollBild();
      let f;
      if (kopie) f = await neuesFoto(c, B.foto.t + 1, { bearb: Date.now() });
      else {
        const m = await bildAblegen(c, B.foto.id);
        Object.assign(B.foto, m, { bearb: Date.now() }); miniWeg(B.foto.id); await metaSpeichern(); f = B.foto;
      }
      OK.meldung(kopie ? "Als Kopie gespeichert." : "Original ersetzt.");
      bearbeitenZu(); galerieBauen(); ansichtAuf(fotoNr(f.id));
    } catch (x) {
      if (B) B.laeuft = false;
      OK.meldung("Speichern ging nicht: " + (x && x.message || x));
    } finally { freigeben(c); }
  }
  async function abbrechen() {
    if (!B) return;
    if (B.verlauf.length && !(await OK.frage("Änderungen verwerfen?", "Deine Änderungen an diesem Foto gehen verloren.", "Verwerfen", true))) return;
    bearbeitenZu(); OK.zeige("s-ansicht");
  }

  function druckMenue(k) {
    if (wahlModus) return;
    const id = k.getAttribute("data-id"), i = fotoNr(id), f = fotos[i]; if (!f) return;
    OK.druckMenue(window.spT("Foto vom " + OK.datum(f.t, true)), [
      ["Ansehen", () => ansichtAuf(fotoNr(f.id))],
      ["Bearbeiten", () => { ansichtAuf(fotoNr(f.id)); studioAuf(); }],
      ["Für OFFK3Y kopieren", () => OK.perOffkeySenden({ art: "foto", titel: "Foto vom " + OK.datum(f.t, true), bild: OK.blobLesen("f:" + f.id) })],
      ["Auswählen (mehrere)", () => {
        wahlAn(true); wahl[f.id] = 1;
        const kk = $("#galerie").querySelector('.kachel[data-id="' + f.id + '"]'); if (kk) kk.classList.add("an");
        wahlZaehlen();
      }],
      ["Foto löschen", async () => {
        if (!(await OK.frage("Foto löschen?", "Das Foto wird endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
        await fotosLoeschen([f.id]); galerieBauen(); OK.meldung("Foto gelöscht.");
      }, "rot"],
    ]);
  }

  OK.ausOffkey({
    arten: ["foto"],
    vorschau: (o) => {
      const b = OK.importBild(o);
      if (!b) return '<p class="text">Das Foto fehlt oder ist beschädigt.</p>';
      const k = b.indexOf(",");
      return '<img alt="" style="display:block;width:100%;max-height:52vh;object-fit:contain;border-radius:10px;margin:4px 0 14px" src="data:' + b.slice(0, k) + ";base64," + b.slice(k + 1) + '">' +
        '<p class="text leise">Kommt verschlüsselt in dein Kamera-Album.</p>';
    },
    uebernehmen: async (o) => {
      const b = OK.importBild(o); if (!b) throw new Error("Das Foto fehlt oder ist beschädigt.");
      const bild = await OK.bildLaden(OK.importBlob(b));
      const w = bild.naturalWidth, h = bild.naturalHeight;
      if (!w || !h || w > 8000 || h > 8000) throw new Error("Das Foto ist beschädigt.");
      const c = leinwand(w, h); c.getContext("2d").drawImage(bild, 0, 0);
      try { URL.revokeObjectURL(bild.src); } catch (x) {   }
      await neuesFoto(c, Date.now());
      freigeben(c); galerieBauen();
    },
  });

  OK.start(async () => {
    await laden();
    $("#aus-offk3y-unten").addEventListener("click", OK.ausOffkeyEinsetzen);
    ansicht = betrachter($("#a-flaeche"), {
      anzahl: () => fotos.length,
      klein: (i) => fotos[i] ? miniUrl(fotos[i].id) : null,
      gross: (i) => fotos[i] ? OK.blobLesen("f:" + fotos[i].id) : null,
      beiWechsel: ansichtStand,
      beiTipp: () => $("#s-ansicht").classList.toggle("ruhe")
    });
    galerieBauen();
    $("#galerie").addEventListener("click", (e) => {
      const k = e.target.closest(".kachel"); if (!k) return;
      const id = k.getAttribute("data-id");
      if (wahlModus) { if (wahl[id]) delete wahl[id]; else wahl[id] = 1; k.classList.toggle("an", !!wahl[id]); wahlZaehlen(); return; }
      ansichtAuf(fotoNr(id));
    });
    OK.gedrueckt($("#galerie"), ".kachel[data-id]", druckMenue);
    $("#waehlen").addEventListener("click", () => wahlAn(!wahlModus));
    $("#wahl-weg").addEventListener("click", wahlLoeschen);
    $("#neu").addEventListener("click", kameraAuf);
    $("#k-zu").addEventListener("click", kameraZu);
    ausl.addEventListener("click", ausloesen);
    $("#k-wechsel").addEventListener("click", () => { if (startet) return; vorne = !vorne; stromAn(); });
    $("#k-letztes").addEventListener("click", () => {
      if (!zuletzt) return;
      const id = zuletzt;
      kette.then(() => { kameraZu(); ansichtAuf(fotoNr(id)); });
    });
    $("#a-zurueck").addEventListener("click", ansichtZu);
    $("#a-info").addEventListener("click", infoZeigen);
    $("#a-senden").addEventListener("click", () => {
      const f = fotos[ansicht.index()]; if (!f) return;
      OK.perOffkeySenden({ art: "foto", titel: "Foto vom " + OK.datum(f.t, true), bild: OK.blobLesen("f:" + f.id) });
    });
    $("#a-loeschen").addEventListener("click", fotoLoeschen);
    $("#a-bearbeiten").addEventListener("click", studioAuf);
    $("#b-abbrechen").addEventListener("click", abbrechen);
    $("#b-zurueck").addEventListener("click", rueckgaengig);
    $("#b-speichern").addEventListener("click", speichernFrage);
    $("#w-schnitt").addEventListener("click", schnittAn);
    $("#w-drehen").addEventListener("click", drehen);
    $("#w-text").addEventListener("click", () => neueEbene("text"));
    $("#w-blase").addEventListener("click", () => neueEbene("blase"));
    for (const q of OK.$$("#b-schnitt .quote")) q.addEventListener("click", () => quoteSetzen(Number(q.getAttribute("data-q"))));
    $("#s-ab").addEventListener("click", schnittAus);
    $("#s-ok").addEventListener("click", schnittOk);
    for (const f of OK.$$("#b-ebene .farbe")) f.addEventListener("click", () => { const k = f.getAttribute("data-f"); ebeneAendern((e) => { e.farbe = k; }); });
    $("#e-kleiner").addEventListener("click", () => groesse(1 / 1.2));
    $("#e-groesser").addEventListener("click", () => groesse(1.2));
    $("#e-aendern").addEventListener("click", textAendern);
    $("#e-spitze").addEventListener("click", () => ebeneAendern((e) => { e.spitze = SPITZEN[(SPITZEN.indexOf(e.spitze) + 1) % SPITZEN.length]; }));
    $("#e-weg").addEventListener("click", () => { if (!B || B.wahl < 0) return; merken(); B.z.ebenen.splice(B.wahl, 1); B.wahl = -1; leisteZeigen(); malen(); });
    $("#e-fertig").addEventListener("click", () => { if (!B) return; B.wahl = -1; leisteZeigen(); malen(); });
    window.addEventListener("resize", () => { if (B) { if (B.schnitt) schnittAus(); malen(); } });
    document.addEventListener("visibilitychange", () => {
      if (!kamOffen()) return;
      if (document.hidden) { lauf++; startet = false; stromAus(); } else stromAn();
    });
  });
})();
