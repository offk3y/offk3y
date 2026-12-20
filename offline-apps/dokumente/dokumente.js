(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const KATEGORIEN = [["ausweis", "Ausweis & Pass"], ["fuehrer", "Führerschein"], ["vertrag", "Verträge"], ["gesund", "Gesundheit"], ["finanz", "Finanzen"], ["sonst", "Sonstiges"]];
  const KAT = {}; KATEGORIEN.forEach((k) => { KAT[k[0]] = k[1]; });
  const WARN_TAGE = 60, AUS_SEITE = 2200, JPEG_Q = 0.9, MINI_KURZ = 320, MINI_Q = 0.8, ROH_MAX = 4096;

  let doks = [], offen = null;
  const minis = {}, miniLaeuft = {};

  async function laden() { doks = await OK.geheimLesen("doks", []); }
  const speichern = () => OK.geheimSchreiben("doks", doks);
  function dokVon(id) { for (const d of doks) if (d.id === id) return d; return null; }
  function seiteDa(id) { for (const d of doks) for (const s of d.seiten) if (s.id === id) return true; return false; }
  function miniUrl(id) {
    if (minis[id]) return Promise.resolve(minis[id]);
    if (!miniLaeuft[id]) {
      miniLaeuft[id] = OK.blobLesen("m:" + id).then((b) => {
        delete miniLaeuft[id];
        if (!b || !seiteDa(id)) return null;
        if (!minis[id]) minis[id] = URL.createObjectURL(b);
        return minis[id];
      }).catch(() => { delete miniLaeuft[id]; return null; });
    }
    return miniLaeuft[id];
  }
  function miniWeg(id) { if (minis[id]) { URL.revokeObjectURL(minis[id]); delete minis[id]; } }
  async function seiteWeg(sid) { await OK.loesche("s:" + sid); await OK.loesche("m:" + sid); miniWeg(sid); }

  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function freigeben(c) { if (c && c.getContext) { c.width = 0; c.height = 0; } }
  function glatt(g) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; return g; }
  function skalieren(q, zw, zh) {
    let w = q.width, h = q.height, akt = q, alt = null;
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
  function drehen90(c) {
    const n = leinwand(c.height, c.width), g = n.getContext("2d");
    g.translate(n.width, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0);
    return n;
  }

  function tageBis(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return null;
    const h = new Date(); h.setHours(0, 0, 0, 0);
    return Math.round((new Date(+m[1], +m[2] - 1, +m[3]).getTime() - h.getTime()) / 86400000);
  }
  const isoDatum = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? m[3] + "." + m[2] + "." + m[1] : ""; };
  function ablauf(d) {
    const t = tageBis(d.ablauf); if (t === null) return null;
    if (t < 0) return { text: "abgelaufen", warn: true };
    if (t === 0) return { text: "läuft heute ab", warn: true };
    if (t === 1) return { text: "läuft morgen ab", warn: true };
    if (t <= WARN_TAGE) return { text: "läuft in " + t + " Tagen ab", warn: true };
    return { text: "gültig bis " + isoDatum(d.ablauf), warn: false };
  }
  const seitenText = (n) => n === 1 ? "1 Seite" : n + " Seiten";

  function zeileHtml(d) {
    const a = ablauf(d), s0 = d.seiten[0];
    return '<button class="zeile d-zeile" data-id="' + d.id + '"><span class="d-mini">' + (s0 ? '<img alt="" data-m="' + s0.id + '"' + (minis[s0.id] ? ' src="' + minis[s0.id] + '"' : "") + ">" : "") +
      '</span><span class="z-links"><span class="z-name sx-name">' + esc(d.name || window.spT("Ohne Namen")) + '</span><span class="z-unter">' + seitenText(d.seiten.length) +
      (a ? ' · <span class="ablauf' + (a.warn ? " rot" : "") + '">' + esc(a.text) + "</span>" : "") + "</span></span></button>";
  }
  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = doks.filter((d) => !q || (d.name + " " + (d.notiz || "") + " " + (KAT[d.kat] || "") + " " + window.spT(KAT[d.kat] || "")).toLowerCase().indexOf(q) >= 0)
      .sort((a, b) => (a.name || "").localeCompare(b.name || "", "de"));
    $("#anzahl").textContent = !doks.length ? "" : doks.length === 1 ? "1 Dokument" : doks.length + " Dokumente";
    if (!treffer.length) {
      $("#liste").innerHTML = '<p class="leer">' + (q ? "Nichts gefunden." : "Noch kein Dokument. Tippe unten rechts auf + .<br><br>Ausweis, Pass, Verträge, Befunde: mit der Kamera dieses Geräts abfotografiert, " +
        "verschlüsselt gespeichert – nie in einer Cloud.") + "</p>";
      return;
    }
    const bald = treffer.filter((d) => { const t = tageBis(d.ablauf); return t !== null && t <= WARN_TAGE; })
      .sort((a, b) => tageBis(a.ablauf) - tageBis(b.ablauf));
    let html = bald.length ? '<div class="gruppe warn">Läuft bald ab</div>' + bald.map(zeileHtml).join("") : "";
    for (const k of KATEGORIEN) {
      const teil = treffer.filter((d) => (KAT[d.kat] ? d.kat : "sonst") === k[0] && bald.indexOf(d) < 0);
      if (teil.length) html += '<div class="gruppe">' + esc(k[1]) + "</div>" + teil.map(zeileHtml).join("");
    }
    $("#liste").innerHTML = html;
    for (const img of OK.$$("#liste img[data-m]")) if (!img.getAttribute("src")) miniUrl(img.getAttribute("data-m")).then((u) => { if (u) img.src = u; });
    OK.sx();
  }

  function formular(d) {
    return new Promise((ok) => {
      let erg = null;
      const neu = !d;
      d = d || { name: "", kat: "ausweis", ablauf: "", notiz: "" };
      OK.blatt('<h2 class="sx-name">' + (neu ? "Neues Dokument" : "Bearbeiten") + "</h2>" +
        '<label for="f-name">Name</label><input id="f-name" maxlength="80" autocomplete="off" spellcheck="false" placeholder="z. B. Personalausweis" value="' + esc(d.name) + '">' +
        '<label for="f-kat">Kategorie</label><select id="f-kat">' + KATEGORIEN.map((k) => '<option value="' + k[0] + '"' + (k[0] === d.kat ? " selected" : "") + ">" + esc(k[1]) + "</option>").join("") + "</select>" +
        '<label for="f-ablauf">Ablaufdatum (optional)</label><input id="f-ablauf" type="date" value="' + esc(d.ablauf || "") + '">' +
        '<label for="f-notiz">Notiz (optional)</label><textarea id="f-notiz" rows="2" maxlength="1000" spellcheck="false" placeholder="z. B. Ausweisnummer, Ansprechpartner">' + esc(d.notiz || "") + "</textarea>" +
        '<p id="f-fehler" class="f-fehler weg">Bitte einen Namen eingeben.</p>' +
        '<button class="knopf voll" id="f-ok">' + (neu ? "Weiter: Seiten fotografieren" : "Speichern") + "</button>" +
        (neu ? "" : '<button class="knopf rot" id="f-weg">Dokument löschen</button>') + '<button class="knopf" data-zu>Abbrechen</button>', () => ok(erg));
      $("#f-ok").addEventListener("click", () => {
        const name = $("#f-name").value.trim();
        if (!name) { $("#f-fehler").classList.remove("weg"); $("#f-name").focus(); return; }
        erg = { name: name, kat: $("#f-kat").value, ablauf: /^\d{4}-\d{2}-\d{2}$/.test($("#f-ablauf").value) ? $("#f-ablauf").value : "", notiz: $("#f-notiz").value.replace(/\s+$/, "") };
        OK.blattZu();
      });
      if (!neu) $("#f-weg").addEventListener("click", () => { erg = { loeschen: true }; OK.blattZu(); });
      if (neu) setTimeout(() => { const n = $("#f-name"); if (n) n.focus(); }, 80);
    });
  }
  async function neuesDokument() {
    const f = await formular(null); if (!f) return;
    const d = { id: OK.id(), name: f.name, kat: f.kat, ablauf: f.ablauf, notiz: f.notiz, neu: Date.now(), geaendert: Date.now(), seiten: [] };
    doks.push(d); await speichern();
    dokOeffnen(d.id); listeBauen();
    kameraAuf();
  }
  async function dokBearbeiten() {
    if (!offen) return;
    const d = offen, f = await formular(d); if (!f) return;
    if (f.loeschen) {
      if (!(await OK.frage("Dokument löschen?", "„" + esc(d.name) + "“ mit " + seitenText(d.seiten.length) + " wird endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
      for (const s of d.seiten) await seiteWeg(s.id);
      doks = doks.filter((x) => x !== d); await speichern();
      offen = null; OK.zeige("s-haupt"); listeBauen(); OK.meldung("Dokument gelöscht.");
      return;
    }
    Object.assign(d, f, { geaendert: Date.now() }); await speichern();
    dokZeigen(); OK.meldung("Gespeichert.");
  }

  function dokOeffnen(id) { offen = dokVon(id); if (!offen) return; dokZeigen(); OK.zeige("s-dok"); }
  function dokZeigen() {
    const d = offen; if (!d) return;
    $("#d-kat").textContent = KAT[d.kat] || KAT.sonst;
    $("#d-name").textContent = d.name;
    const a = ablauf(d);
    $("#d-info").innerHTML =
      (d.ablauf ? '<div class="i-zeile"><span>Ablaufdatum</span><span>' + isoDatum(d.ablauf) + (a && a.warn ? '<br><span class="ablauf rot">' + esc(a.text) + "</span>" : "") + "</span></div>" : "") +
      '<div class="i-zeile"><span>Seiten</span><span>' + seitenText(d.seiten.length) + "</span></div>" +
      (d.notiz ? '<p class="d-notiz">' + esc(d.notiz) + "</p>" : "");
    $("#d-seiten").innerHTML = d.seiten.length ? d.seiten.map((s, i) => '<button class="d-seite" data-i="' + i + '"><img alt="Seite ' + (i + 1) + '" data-m="' + s.id + '"' +
      (minis[s.id] ? ' src="' + minis[s.id] + '"' : "") + "><span>" + (i + 1) + "</span></button>").join("")
      : '<p class="leer">Noch keine Seite. Tippe unten auf „Seite hinzufügen“.</p>';
    for (const img of OK.$$("#d-seiten img[data-m]")) if (!img.getAttribute("src")) miniUrl(img.getAttribute("data-m")).then((u) => { if (u) img.src = u; });
    OK.sx();
  }

  const kam = $("#kamera"), kamBild = $("#k-bild"), ausl = $("#k-ausl");
  let video = null, lauf = 0;
  const kamOffen = () => !kam.classList.contains("weg");
  function stromAus() {
    OK.kameraAus();
    if (video) { video.srcObject = null; if (video.parentNode) video.parentNode.removeChild(video); video = null; }
  }
  async function stromAn() {
    stromAus();
    const meinLauf = ++lauf, v = document.createElement("video");
    v.setAttribute("playsinline", ""); v.setAttribute("autoplay", ""); v.setAttribute("muted", ""); v.muted = true; v.autoplay = true;
    kamBild.appendChild(v); video = v;
    $("#k-fehler").classList.add("weg");
    try {
      await OK.kameraAn(v, 3840);
      if (meinLauf !== lauf) OK.kameraAus();
    } catch (x) {
      if (meinLauf !== lauf) return;
      const f = $("#k-fehler");
      f.textContent = x && x.name === "NotAllowedError" ? OK.kameraFehlerText : "Die Kamera startet gerade nicht. Schließen und noch einmal öffnen.";
      f.classList.remove("weg");
    }
  }
  function kameraAuf() {
    if (!offen) return;
    $("#k-titel").textContent = "Seite " + (offen.seiten.length + 1);
    kam.classList.remove("weg"); ausl.disabled = false;
    stromAn();
  }
  function kameraZu() { lauf++; stromAus(); kam.classList.add("weg"); }
  function ausloesen() {
    if (!video || !video.videoWidth || ausl.disabled) return;
    ausl.disabled = true;
    const b = $("#k-blitz"); b.classList.remove("an"); void b.offsetWidth; b.classList.add("an");
    const c = OK.standbild(video, ROH_MAX);
    setTimeout(() => { kameraZu(); scanAuf(c); }, 180);
  }

  const scB = $("#sc-buehne"), scBild = $("#sc-bild"), lupe = $("#sc-lupe"), griffe = OK.$$("#sc-buehne .griff");
  let sc = null;
  function scanAuf(roh) {
    const f = Math.min(1, 1400 / Math.max(roh.width, roh.height)), w = roh.width, h = roh.height;
    const ix = w * 0.1, iy = h * 0.1;
    sc = { roh: roh, vor: f < 1 ? skalieren(roh, w * f, h * f) : roh, ecken: [[ix, iy], [w - ix, iy], [w - ix, h - iy], [ix, h - iy]], warp: null, sw: null, modus: "o" };
    $("#sc-titel").textContent = "Seite " + (offen.seiten.length + 1);
    OK.zeige("s-scan");
    requestAnimationFrame(scanMalen);
  }
  function scanZu() {
    if (!sc) return;
    if (sc.vor !== sc.roh) freigeben(sc.vor);
    freigeben(sc.roh); freigeben(sc.warp); freigeben(sc.sw);
    sc = null; $("#er-buehne").innerHTML = "";
  }
  function scanSicht() {
    const BW = scB.clientWidth, BH = scB.clientHeight, pad = 26, w = sc.roh.width, h = sc.roh.height;
    const k = Math.max(1e-6, Math.min((BW - 2 * pad) / w, (BH - 2 * pad) / h));
    return { BW: BW, BH: BH, k: k, ox: (BW - w * k) / 2, oy: (BH - h * k) / 2 };
  }
  function scanMalen() {
    if (!sc || $("#s-scan").classList.contains("weg")) return;
    const S = scanSicht(), dpr = window.devicePixelRatio || 1, cw = Math.round(S.BW * dpr), ch = Math.round(S.BH * dpr);
    if (scBild.width !== cw || scBild.height !== ch) { scBild.width = cw; scBild.height = ch; }
    const g = glatt(scBild.getContext("2d"));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    g.drawImage(sc.vor, S.ox * dpr, S.oy * dpr, sc.roh.width * S.k * dpr, sc.roh.height * S.k * dpr);
    const pt = sc.ecken.map((p) => [S.ox + p[0] * S.k, S.oy + p[1] * S.k]);
    const svg = $("#sc-linie");
    svg.setAttribute("viewBox", "0 0 " + S.BW + " " + S.BH);
    const vier = pt.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    $("#sc-viereck").setAttribute("points", vier);
    $("#sc-maske").setAttribute("d", "M0 0H" + S.BW + "V" + S.BH + "H0Z M" + vier.split(" ").join(" L") + "Z");
    griffe.forEach((gr, i) => { gr.style.left = pt[i][0] + "px"; gr.style.top = pt[i][1] + "px"; });
  }
  function lupeZeigen(i, fx, fy) {
    const S = scanSicht(), p = sc.ecken[i], R = 60 / (S.k * 2.5), g = lupe.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, 240, 240);
    g.drawImage(sc.roh, p[0] - R, p[1] - R, 2 * R, 2 * R, 0, 0, 240, 240);
    g.strokeStyle = "rgba(255,228,154,.95)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(120, 96); g.lineTo(120, 144); g.moveTo(96, 120); g.lineTo(144, 120); g.stroke();
    const oben = fy - 150 > 0;
    lupe.style.left = Math.max(4, Math.min(S.BW - 124, fx - 60)) + "px";
    lupe.style.top = (oben ? fy - 150 : fy + 40) + "px";
    lupe.classList.remove("weg");
  }
  griffe.forEach((gr, i) => {
    let st = null;
    gr.addEventListener("pointerdown", (e) => {
      if (!sc) return;
      e.preventDefault();
      try { gr.setPointerCapture(e.pointerId); } catch (x) {   }
      st = { id: e.pointerId, x: e.clientX, y: e.clientY, p: sc.ecken[i].slice(), k: scanSicht().k };
      gr.classList.add("an");
      const r = scB.getBoundingClientRect(); lupeZeigen(i, e.clientX - r.left, e.clientY - r.top);
    });
    gr.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id || !sc) return;
      const w = sc.roh.width, h = sc.roh.height;
      sc.ecken[i] = [Math.max(0, Math.min(w, st.p[0] + (e.clientX - st.x) / st.k)), Math.max(0, Math.min(h, st.p[1] + (e.clientY - st.y) / st.k))];
      scanMalen();
      const r = scB.getBoundingClientRect(); lupeZeigen(i, e.clientX - r.left, e.clientY - r.top);
    });
    const ende = (e) => { if (!st || e.pointerId !== st.id) return; st = null; gr.classList.remove("an"); lupe.classList.add("weg"); };
    gr.addEventListener("pointerup", ende); gr.addEventListener("pointercancel", ende);
  });
  function konvex(p) {
    let vz = 0;
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
      const k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(k) < 1e-6) return false;
      const s = k > 0 ? 1 : -1;
      if (vz && s !== vz) return false;
      vz = s;
    }
    return true;
  }
  function loesen(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) A[i].push(b[i]);
    for (let c = 0; c < n; c++) {
      let max = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[max][c])) max = r;
      const t = A[c]; A[c] = A[max]; A[max] = t;
      const p = A[c][c]; if (Math.abs(p) < 1e-12) throw new Error("Ecken ungültig");
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = A[r][c] / p; if (!f) continue;
        for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
      }
    }
    return A.map((z, i) => z[n] / z[i]);
  }
  function homographie(von, nach) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const x = von[i][0], y = von[i][1], X = nach[i][0], Y = nach[i][1];
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
    }
    const h = loesen(A, b); h.push(1); return h;
  }
  const abst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function entzerren(roh, e) {
    const bw = Math.max(abst(e[0], e[1]), abst(e[3], e[2])), bh = Math.max(abst(e[0], e[3]), abst(e[1], e[2]));
    const f = Math.min(1, AUS_SEITE / Math.max(bw, bh)), W = Math.max(8, Math.round(bw * f)), H = Math.max(8, Math.round(bh * f));
    const sw = roh.width, sh = roh.height, q = roh.getContext("2d").getImageData(0, 0, sw, sh).data;
    const aus = leinwand(W, H), g = aus.getContext("2d"), bild = g.createImageData(W, H), d = bild.data;
    const h = homographie([[0, 0], [W, 0], [W, H], [0, H]], e);
    let o = 0;
    for (let y = 0; y < H; y++) {
      const yy = y + 0.5;
      let nx = h[0] * 0.5 + h[1] * yy + h[2], ny = h[3] * 0.5 + h[4] * yy + h[5], nz = h[6] * 0.5 + h[7] * yy + 1;
      for (let x = 0; x < W; x++, o += 4, nx += h[0], ny += h[3], nz += h[6]) {
        let sx = nx / nz - 0.5, sy = ny / nz - 0.5;
        if (sx < 0) sx = 0; else if (sx > sw - 1.001) sx = sw - 1.001;
        if (sy < 0) sy = 0; else if (sy > sh - 1.001) sy = sh - 1.001;
        const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
        const a = (1 - fx) * (1 - fy), b2 = fx * (1 - fy), c = (1 - fx) * fy, dd = fx * fy;
        d[o] = q[i00] * a + q[i10] * b2 + q[i01] * c + q[i11] * dd;
        d[o + 1] = q[i00 + 1] * a + q[i10 + 1] * b2 + q[i01 + 1] * c + q[i11 + 1] * dd;
        d[o + 2] = q[i00 + 2] * a + q[i10 + 2] * b2 + q[i01 + 2] * c + q[i11 + 2] * dd;
        d[o + 3] = 255;
      }
    }
    g.putImageData(bild, 0, 0);
    return aus;
  }
  function schwarzWeiss(src) {
    const W = src.width, H = src.height, bild = src.getContext("2d").getImageData(0, 0, W, H), d = bild.data;
    const grau = new Uint8ClampedArray(W * H), S = new Uint32Array((W + 1) * (H + 1));
    for (let i = 0, j = 0; i < grau.length; i++, j += 4) grau[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    for (let y = 0; y < H; y++) {
      let zeile = 0;
      for (let x = 0; x < W; x++) { zeile += grau[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + zeile; }
    }
    const r = Math.max(8, Math.round(Math.max(W, H) / 40)), LO = 0.72, HI = 0.9;
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), n = (x1 - x0) * (y1 - y0);
        const summe = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
        const v = grau[y * W + x] / Math.max(1, summe / n);
        const t = v <= LO ? 0 : v >= HI ? 255 : Math.round((v - LO) / (HI - LO) * 255), o = (y * W + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = t; d[o + 3] = 255;
      }
    }
    const aus = leinwand(W, H); aus.getContext("2d").putImageData(bild, 0, 0);
    return aus;
  }
  function scanWeiter() {
    if (!sc) return;
    if (!konvex(sc.ecken)) { OK.meldung("Die vier Ecken bilden kein sauberes Viereck."); return; }
    const knopf = $("#sc-weiter"); knopf.disabled = true; knopf.classList.add("rechnet");
    setTimeout(() => {
      try {
        freigeben(sc.warp); freigeben(sc.sw);
        sc.warp = entzerren(sc.roh, sc.ecken); sc.sw = null;
        $("#er-titel").textContent = "Seite " + (offen.seiten.length + 1);
        OK.zeige("s-ergebnis"); modusSetzen(sc.modus);
      } catch (x) { OK.meldung("Entzerren ging nicht: " + (x && x.message || x)); }
      finally { knopf.disabled = false; knopf.classList.remove("rechnet"); }
    }, 30);
  }
  function ergebnisZeigen() {
    const c = sc.modus === "sw" ? sc.sw : sc.warp, b = $("#er-buehne");
    if (b.firstChild !== c) { b.innerHTML = ""; b.appendChild(c); }
    for (const m of OK.$$(".er-modus .modus")) m.classList.toggle("an", m.getAttribute("data-m") === sc.modus);
  }
  function modusSetzen(m) {
    if (!sc || !sc.warp) return;
    sc.modus = m;
    if (m === "sw" && !sc.sw) sc.sw = schwarzWeiss(sc.warp);
    ergebnisZeigen();
  }
  function ergebnisDrehen() {
    if (!sc || !sc.warp) return;
    const alt = sc.warp; sc.warp = drehen90(alt); freigeben(alt);
    if (sc.sw) { const s = sc.sw; sc.sw = drehen90(s); freigeben(s); }
    $("#er-buehne").innerHTML = ""; ergebnisZeigen();
  }
  let speichert = false;
  async function seiteSpeichern() {
    if (!sc || !sc.warp || !offen || speichert) return;
    speichert = true;
    const d = offen, c = sc.modus === "sw" ? sc.sw : sc.warp, sid = OK.id();
    try {
      const gross = await OK.alsBlob(c, "image/jpeg", JPEG_Q);
      const f = Math.min(1, MINI_KURZ / Math.min(c.width, c.height)), m = skalieren(c, c.width * f, c.height * f), klein = await OK.alsBlob(m, "image/jpeg", MINI_Q);
      freigeben(m);
      await OK.blobSchreiben("s:" + sid, gross);
      await OK.blobSchreiben("m:" + sid, klein);
      d.seiten.push({ id: sid, w: c.width, h: c.height, b: gross.size, sw: sc.modus === "sw" });
      d.geaendert = Date.now(); await speichern();
    } catch (x) { OK.meldung("Speichern ging nicht: " + (x && x.message || x)); return; }
    finally { speichert = false; }
    scanZu(); dokZeigen(); OK.zeige("s-dok"); listeBauen();
    OK.blatt('<h2 class="sx-name">Seite ' + d.seiten.length + ' gespeichert</h2><p class="text">Hat das Dokument noch eine Seite – zum Beispiel die Rückseite?</p>' +
      '<button class="knopf voll" id="n-weiter">Nächste Seite fotografieren</button><button class="knopf" data-zu>Fertig</button>');
    $("#n-weiter").addEventListener("click", () => { OK.blattZu(); kameraAuf(); });
  }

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
    if (!offen || !offen.seiten[i]) return;
    $("#a-name").textContent = offen.name;
    OK.zeige("s-ansicht"); $("#s-ansicht").classList.remove("ruhe");
    ansicht.zeigen(i);
  }
  function ansichtZu() { ansicht.zu(); dokZeigen(); OK.zeige("s-dok"); }
  async function seiteLoeschen() {
    if (!offen) return;
    const d = offen, i = ansicht.index(), s = d.seiten[i]; if (!s) return;
    if (!(await OK.frage("Seite " + (i + 1) + " löschen?", "Die Seite wird endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
    d.seiten.splice(i, 1); d.geaendert = Date.now(); await speichern();
    await seiteWeg(s.id);
    listeBauen(); OK.meldung("Seite gelöscht.");
    if (!d.seiten.length) { ansichtZu(); return; }
    ansicht.zeigen(Math.min(i, d.seiten.length - 1));
  }

  function seiteSenden(d, i) {
    const s = d.seiten[i]; if (!s) return;
    OK.perOffkeySenden({ art: "dokument", titel: d.name, daten: { kat: KAT[d.kat] || "", seite: i + 1, seiten: d.seiten.length, ablauf: d.ablauf || "", notiz: d.notiz || "" }, bild: OK.blobLesen("s:" + s.id) });
  }
  function druckMenue(z) {
    const d = dokVon(z.getAttribute("data-id")); if (!d) return;
    OK.druckMenue(d.name || window.spT("Dokument"), [
      ["Öffnen", () => dokOeffnen(d.id)],
      ["Bearbeiten", () => { dokOeffnen(d.id); dokBearbeiten(); }],
      ["Für OFFK3Y kopieren", () => {
        if (!d.seiten.length) { OK.meldung("Dieses Dokument hat noch keine Seite."); return; }
        if (d.seiten.length === 1) { seiteSenden(d, 0); return; }
        OK.blatt('<h2 class="sx-name">Welche Seite?</h2><p class="text">Es geht immer eine Seite pro Nachricht.</p>' +
          d.seiten.map((s, i) => '<button class="m-zeile" data-seite="' + i + '"><span>Seite ' + (i + 1) + '</span><span class="leise">›</span></button>').join("") +
          '<button class="knopf" data-zu>Abbrechen</button>');
        for (const b of OK.$$("[data-seite]", $("#blatt"))) b.addEventListener("click", () => { OK.blattZu(); seiteSenden(d, +b.getAttribute("data-seite")); });
      }],
      ["Dokument löschen", async () => {
        if (!(await OK.frage("Dokument löschen?", "„" + esc(d.name) + "“ mit " + seitenText(d.seiten.length) + " wird endgültig von diesem Gerät gelöscht.", "Löschen", true))) return;
        for (const s of d.seiten) await seiteWeg(s.id);
        doks = doks.filter((x) => x !== d); if (offen === d) offen = null;
        await speichern(); listeBauen(); OK.meldung("Dokument gelöscht.");
      }, "rot"],
    ]);
  }

  function ausKarte(o) {
    const nr = +o.seite || 0, n = +o.seiten || 0, name = OK.importText(o.titel, 80) || window.spT("Dokument aus OFFK3Y");
    const kat = KATEGORIEN.find((k) => k[1] === o.kat);
    const ab = /^\d{4}-\d{2}-\d{2}$/.test(String(o.ablauf || "")) ? o.ablauf : "";
    return { name: n > 1 && nr >= 1 && nr <= n ? (name + " · Seite " + nr + "/" + n).slice(0, 120) : name, kat: kat ? kat[0] : "sonst", ablauf: ab, notiz: OK.importText(o.notiz, 2000) };
  }
  OK.ausOffkey({
    arten: ["dokument"],
    vorschau: (o) => {
      const d = ausKarte(o), b = OK.importBild(o);
      const k = b ? b.indexOf(",") : -1;
      return '<p class="text"><b class="i18n-nein">' + esc(d.name) + "</b><br>" + esc(KAT[d.kat]) + (d.ablauf ? "<br>Gültig bis " + esc(d.ablauf.split("-").reverse().join(".")) : "") + "</p>" +
        (d.notiz ? '<p class="text leise">' + esc(d.notiz).slice(0, 400) + "</p>" : "") +
        (b ? '<img alt="" style="display:block;width:100%;max-height:46vh;object-fit:contain;border-radius:10px;margin:4px 0 14px;background:#fff" src="data:' + b.slice(0, k) + ";base64," + b.slice(k + 1) + '">'
          : '<p class="text">Die Seite fehlt oder ist beschädigt.</p>');
    },
    uebernehmen: async (o) => {
      const b = OK.importBild(o); if (!b) throw new Error("Die Seite fehlt oder ist beschädigt.");
      const bild = await OK.bildLaden(OK.importBlob(b));
      const w = bild.naturalWidth, h = bild.naturalHeight;
      if (!w || !h || w > 8000 || h > 8000) throw new Error("Die Seite ist beschädigt.");
      const c = leinwand(w, h); c.getContext("2d").drawImage(bild, 0, 0);
      try { URL.revokeObjectURL(bild.src); } catch (x) {   }
      const sid = OK.id(), gross = await OK.alsBlob(c, "image/jpeg", JPEG_Q);
      const f = Math.min(1, MINI_KURZ / Math.min(w, h)), m = skalieren(c, w * f, h * f), klein = await OK.alsBlob(m, "image/jpeg", MINI_Q);
      freigeben(m); freigeben(c);
      if (!gross || !klein) throw new Error("Bild ließ sich nicht umwandeln");
      await OK.blobSchreiben("s:" + sid, gross); await OK.blobSchreiben("m:" + sid, klein);
      const x = ausKarte(o), jetzt = Date.now();
      const d = { id: OK.id(), name: x.name, kat: x.kat, ablauf: x.ablauf, notiz: x.notiz, neu: jetzt, geaendert: jetzt, seiten: [{ id: sid, w, h, b: gross.size, sw: false }] };
      doks.push(d); await speichern(); listeBauen(); dokOeffnen(d.id);
    },
  });

  OK.start(async () => {
    await laden(); listeBauen();
    $("#aus-offk3y-unten").addEventListener("click", OK.ausOffkeyEinsetzen);
    ansicht = betrachter($("#a-flaeche"), {
      anzahl: () => offen ? offen.seiten.length : 0,
      klein: (i) => offen && offen.seiten[i] ? miniUrl(offen.seiten[i].id) : null,
      gross: (i) => offen && offen.seiten[i] ? OK.blobLesen("s:" + offen.seiten[i].id) : null,
      beiWechsel: (i) => { $("#a-nr").textContent = "Seite " + (i + 1) + " / " + (offen ? offen.seiten.length : 0); },
      beiTipp: () => $("#s-ansicht").classList.toggle("ruhe")
    });
    $("#suche").addEventListener("input", listeBauen);
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) dokOeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
    $("#neu").addEventListener("click", neuesDokument);
    $("#d-zurueck").addEventListener("click", () => { offen = null; OK.zeige("s-haupt"); listeBauen(); });
    $("#d-bearbeiten").addEventListener("click", dokBearbeiten);
    $("#d-seite").addEventListener("click", kameraAuf);
    $("#d-seiten").addEventListener("click", (e) => { const b = e.target.closest(".d-seite"); if (b) ansichtAuf(Number(b.getAttribute("data-i"))); });
    $("#a-zurueck").addEventListener("click", ansichtZu);
    $("#a-loeschen").addEventListener("click", seiteLoeschen);
    $("#a-senden").addEventListener("click", () => {
      const d = offen, i = ansicht.index(), s = d && d.seiten[i]; if (!s) return;
      OK.perOffkeySenden({ art: "dokument", titel: d.name, daten: { kat: KAT[d.kat] || "", seite: i + 1, seiten: d.seiten.length, ablauf: d.ablauf || "", notiz: d.notiz || "" }, bild: OK.blobLesen("s:" + s.id) });
    });
    $("#k-zu").addEventListener("click", kameraZu);
    ausl.addEventListener("click", ausloesen);
    $("#sc-zurueck").addEventListener("click", () => { scanZu(); OK.zeige("s-dok"); });
    $("#sc-neu").addEventListener("click", () => { scanZu(); OK.zeige("s-dok"); kameraAuf(); });
    $("#sc-weiter").addEventListener("click", scanWeiter);
    $("#er-zurueck").addEventListener("click", () => { OK.zeige("s-scan"); requestAnimationFrame(scanMalen); });
    $("#er-drehen").addEventListener("click", ergebnisDrehen);
    $("#er-ok").addEventListener("click", seiteSpeichern);
    for (const m of OK.$$(".er-modus .modus")) m.addEventListener("click", () => modusSetzen(m.getAttribute("data-m")));
    window.addEventListener("resize", () => { if (sc) scanMalen(); });
    document.addEventListener("visibilitychange", () => {
      if (!kamOffen()) return;
      if (document.hidden) { lauf++; stromAus(); } else stromAn();
    });
  });
})();
