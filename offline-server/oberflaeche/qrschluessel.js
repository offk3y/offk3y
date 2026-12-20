"use strict";
(function () {
  const ZEICHEN = 300, TEMPO = 2;
  const L = (k, v) => { try { const x = localStorage.getItem(k); return x === null ? v : x; } catch (e) { return v; } };
  const S = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {   } };
  const knopf = document.getElementById("qs-start");
  if (!knopf) return;
  let f = null, strom = null, laeuft = false, uhr = null, sammlung = null, stufe = 0, arbeitet = false, antwort = null;
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  const q = (s) => f.querySelector(s);

  const stil = document.createElement("style");
  stil.textContent = "#qs-fenster{position:fixed;inset:0;z-index:40;background:#fff;color:#111;overflow:auto;padding:18px 22px;font-size:16px}" +
    "#qs-fenster .qs-raster{display:flex;gap:28px;align-items:flex-start;justify-content:center;flex-wrap:wrap}" +
    "#qs-fenster #qs-film{width:min(72vh,58vw);height:min(72vh,58vw);image-rendering:pixelated;image-rendering:crisp-edges;background:#fff}" +
    "#qs-fenster .qs-seite{max-width:430px;flex:1 1 320px}#qs-fenster h2{margin:0 0 6px;color:#111;font-weight:600}" +
    "#qs-fenster ol{padding-left:22px;margin:10px 0}#qs-fenster li{margin:8px 0;color:#888}#qs-fenster li.an{color:#111;font-weight:600}#qs-fenster li.ok{color:#1a7f3c}" +
    "#qs-fenster .qs-abdecken{background:#fff4d6;border:1px solid #e0b040;border-radius:8px;padding:8px 10px;font-size:14px;color:#5a4200}" +
    "#qs-fenster .qs-stand{min-height:22px;margin:8px 0;font-weight:600}#qs-fenster .qs-stand.ok{color:#1a7f3c}#qs-fenster .qs-stand.fehler{color:#c0261c}" +
    "#qs-fenster video{width:100%;max-width:300px;border-radius:10px;background:#000;display:block;margin:8px 0}" +
    "#qs-fenster .weg{display:none}" +
    "#qs-fenster .qs-info{color:#777;font-size:12px}#qs-fenster button{margin:4px 6px 4px 0}#qs-fenster select{max-width:260px}";
  document.head.appendChild(stil);

  function filmMass(teile, stufen) {
    for (const st of stufen) {
      try { let v = 1; for (const t of teile) { const x = qrcode(0, st); x.addData(t, "Byte"); x.make(); v = Math.max(v, (x.getModuleCount() - 17) / 4); } return { st, v }; }
      catch (x) {   }
    }
    return null;
  }
  function malen(text, fm) {
    const qr = qrcode(fm.v, fm.st); qr.addData(text, "Byte"); qr.make();
    const n = qr.getModuleCount(), rand = 2, gr = n + 2 * rand, k = q("#qs-film");
    k.width = k.height = gr;
    const x = k.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, gr, gr); x.fillStyle = "#000";
    for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (qr.isDark(r, s)) x.fillRect(s + rand, r + rand, 1, 1);
    return n;
  }
  function filmTeile(p, art) {
    const id = String(p.sha).slice(0, 4), stuecke = [];
    for (let i = 0; i < p.b64.length; i += ZEICHEN) stuecke.push(p.b64.slice(i, i + ZEICHEN));
    const n = stuecke.length + 1;
    return ["QRS." + id + ".0/" + n + "." + JSON.stringify({ art, sha: p.sha, bytes: p.bytes })].concat(stuecke.map((s, k) => "QRS." + id + "." + (k + 1) + "/" + n + "." + s));
  }
  function filmZeigen(p, art) {
    clearInterval(uhr);
    const teile = filmTeile(p, art), fm = filmMass(teile, ["M", "L"]);
    let i = 0;
    const schritt = () => { const n = malen(teile[i], fm); q("#qs-film-info").textContent = "Teil " + i + " / " + (teile.length - 1) + " · " + n + " × " + n + " Kästchen · " + teile.length + " Codes, " + TEMPO + " je Sekunde"; i = (i + 1) % teile.length; };
    schritt(); uhr = setInterval(schritt, Math.round(1000 / TEMPO));
    window.qsWerkstattTeile = teile;
  }

  function stand(t, art) { const e = q("#qs-stand"); e.textContent = t; e.className = "qs-stand " + (art || ""); }
  function schritte(n) {
    [...f.querySelectorAll("#qs-schritte li")].forEach((li, k) => { li.className = k + 1 < n ? "ok" : k + 1 === n ? "an" : ""; });
  }
  async function beginnen() {
    stufe = 1; sammlung = null; arbeitet = false; antwort = null;
    schritte(1); q("#qs-naechstes").classList.add("weg");
    stand("Schlüssel-Film wird gebaut …");
    let p;
    try { p = await api("/w/api/tag/qr_paket", {}); } catch (x) { p = { ok: false, fehler: "Werkstatt nicht erreichbar" }; }
    if (!p.ok) { stand(p.fehler || "Nicht möglich", "fehler"); return; }
    filmZeigen(p, "schluessel");
    stand("Warte auf das iPhone …");
    if (!laeuft) an();
  }
  async function oeffnen() {
    const HINWEIS = { titel: "Erst die Brücke abdecken", knopf: "Brücke ist abgedeckt",
      text: "Gleich liest die Kamera dieses Laptops den Anmelde-Code des iPhones, danach erscheint der Antwort-Code mit dem Quanten-Geheimnis. Tuch über die Brücke (Kamera UND Bildschirm) oder wegdrehen – bis das Gerät fertig ist." };
    const ok = typeof brueckeAbgedeckt === "function" ? await brueckeAbgedeckt(HINWEIS) : confirm(HINWEIS.titel + "\n\n" + HINWEIS.text);
    if (!ok) return;
    if (f) f.remove();
    f = document.createElement("div"); f.id = "qs-fenster";
    f.innerHTML = '<div class="qs-raster"><div><canvas id="qs-film" width="10" height="10" aria-label="Schlüssel-Film"></canvas><div class="qs-info" id="qs-film-info"></div></div>' +
      '<div class="qs-seite"><h2>Neuer Schlüssel per QR</h2>' +
      '<p class="qs-abdecken">Die Brücke bleibt abgedeckt (Kamera UND Bildschirm), bis das Gerät fertig ist – der Antwort-Code enthält das Quanten-Geheimnis des Geräts.</p>' +
      '<ol id="qs-schritte">' +
      "<li>Am iPhone im OFFK3Y-Codec auf „Schlüssel holen“ tippen und die iPhone-Kamera auf diesen Film halten.</li>" +
      "<li>Das iPhone zeigt danach seinen Anmelde-Code. Halte das iPhone vor die Kamera dieses Laptops.</li>" +
      "<li>Gerät angemeldet ✓ – am iPhone auf „Antwort scannen“ tippen und die iPhone-Kamera auf diesen Code halten. Fertig, wenn das iPhone die Sprachwahl zeigt.</li></ol>" +
      '<div class="qs-stand" id="qs-stand"></div>' +
      '<div><label>Kamera dieses Laptops <select id="qs-kameras"></select></label></div>' +
      '<video id="qs-video" autoplay playsinline muted></video>' +
      '<div><button class="klein" id="qs-naechstes" type="button">Nächstes iPhone</button><button class="zweit klein" id="qs-zu" type="button">Schließen</button></div>' +
      "</div></div>";
    document.body.appendChild(f);
    q("#qs-zu").onclick = schliessen;
    q("#qs-naechstes").onclick = beginnen;
    q("#qs-kameras").onchange = () => { S("rk_kamera", q("#qs-kameras").value); if (laeuft) an(); };
    kameras();
    beginnen();
  }
  function schliessen() { aus(); clearInterval(uhr); uhr = null; stufe = 0; antwort = null; if (f) f.remove(); f = null; if (typeof laden === "function") laden(); }

  async function kameras() {
    try {
      const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      const sel = q("#qs-kameras"); sel.textContent = "";
      l.forEach((d, k) => { const o = document.createElement("option"); o.value = d.deviceId; o.textContent = d.label || "Kamera " + (k + 1); sel.appendChild(o); });
      if (L("rk_kamera", "")) sel.value = L("rk_kamera", "");
    } catch (x) {   }
  }
  async function an() {
    aus();
    const id = q("#qs-kameras").value;
    try {
      strom = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: { ideal: 1920 } } : { width: { ideal: 1920 } }, audio: false });
    } catch (x) { stand("Keine Kamera: " + (x.message || x.name), "fehler"); return; }
    if (!f) { aus(); return; }
    q("#qs-video").srcObject = strom;
    laeuft = true; lesen(); kameras();
  }
  function aus() { laeuft = false; if (strom) strom.getTracks().forEach((t) => t.stop()); strom = null; }
  function lesen() {
    if (!laeuft || !f) return;
    const v = q("#qs-video");
    if (v.readyState >= 2 && v.videoWidth && stufe === 1 && !arbeitet) {
      const b = Math.min(1, 800 / v.videoWidth);
      c.width = Math.round(v.videoWidth * b); c.height = Math.round(v.videoHeight * b);
      g.drawImage(v, 0, 0, c.width, c.height);
      try { const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "attemptBoth" }); if (r && r.data) teil(r.data); } catch (x) {   }
    }
    setTimeout(lesen, 90);
  }

  async function teil(text) {
    const m = /^QRS\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/.exec(String(text || ""));
    if (!m || stufe !== 1 || arbeitet || !f) return;
    const id = m[1], nr = +m[2], n = +m[3];
    if (!sammlung || sammlung.id !== id) sammlung = { id, n, t: new Map() };
    sammlung.t.set(nr, m[4]);
    let kopf = null;
    try { kopf = sammlung.t.has(0) ? JSON.parse(sammlung.t.get(0)) : null; } catch (x) { kopf = null; }
    if (kopf && kopf.art !== "anmeldung") { sammlung = null; return; }
    schritte(2); stand("Anmelde-Code: " + sammlung.t.size + " von " + n + " Teilen …");
    if (sammlung.t.size < n || !kopf) return;
    const s = sammlung; sammlung = null;
    let b64 = ""; for (let k = 1; k < s.n; k++) b64 += s.t.get(k);
    const r = b64.replace(/-/g, "+").replace(/_/g, "/"), bin = atob(r + "=".repeat((4 - r.length % 4) % 4)), u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", u))].map((z) => z.toString(16).padStart(2, "0")).join("");
    if (sha !== kopf.sha || u.length !== kopf.bytes) { stand("Anmelde-Code unvollständig – iPhone ruhig vor die Kamera halten …", "fehler"); return; }
    arbeitet = true;
    let a;
    try { a = await api("/w/api/tag/qr_geraet", { b64 }); } catch (x) { a = { ok: false, fehler: "Werkstatt nicht erreichbar" }; }
    if (!f) return;
    if (!a.ok) { arbeitet = false; stufe = 1; stand(a.fehler || "Anmeldung nicht möglich", "fehler"); return; }
    stufe = 2; arbeitet = false;
    aus();
    antwort = a;
    schritte(3); q("#qs-naechstes").classList.remove("weg");
    filmZeigen(antwort, "antwort");
    stand(a.bekannt ? "Schon angemeldet – " + String(a.name || "").replace(/[<>&"]/g, "") + " (Nr. " + String(a.gid).slice(0, 8) + " …). Antwort OHNE Geheimnisse; ein echtes Neu-Einrichten hat immer neue Schlüssel. Am iPhone „Antwort scannen“."
      : "Gerät angemeldet ✓ – " + String(a.name || "").replace(/[<>&"]/g, "") + " (Nr. " + String(a.gid).slice(0, 8) + " …). Antwort-Code läuft – am iPhone „Antwort scannen“.", a.bekannt ? "fehler" : "ok");
    if (typeof melden === "function") melden(a.bekannt ? "Gerät war schon angemeldet (Nr. " + String(a.gid).slice(0, 8) + " …) – nichts neu angelegt." : "Neues Gerät per QR angemeldet ✓ (Nr. " + String(a.gid).slice(0, 8) + " …)", !a.bekannt);
  }
  window.qsWerkstattTeil = teil;
  knopf.onclick = oeffnen;
})();
