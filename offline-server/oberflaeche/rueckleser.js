"use strict";
(function () {
  const L = (k, v) => { try { const x = localStorage.getItem(k); return x === null ? v : x; } catch (e) { return v; } };
  const S = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {   } };
  const karte = document.createElement("div");
  karte.className = "karte rueck-leser";
  karte.innerHTML = '<h2>Rückfilm lesen (Kamera dieses Laptops)</h2>' +
    '<div class="zeile"><label>Kamera <select id="rk-kameras"></select></label><button class="zweit" id="rk-start">Kamera an</button><button class="zweit" id="rk-stopp">Kamera aus</button></div>' +
    '<div class="rk-bild"><video id="rk-video" autoplay playsinline muted></video></div><div class="stand" id="rk-stand">Kamera aus.</div>';
  const platz = document.getElementById("rueck-platz");
  if (platz) platz.appendChild(karte); else (document.querySelector(".leinwand-rahmen") || document.body).insertAdjacentElement("beforebegin", karte);
  const stil = document.createElement("style");
  stil.textContent = ".rueck-leser .rk-bild{max-width:320px}.rueck-leser video{width:100%;border-radius:10px;background:#000}";
  document.head.appendChild(stil);
  const v = document.getElementById("rk-video"), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  let strom = null, sammlung = null, fertig = new Set(), laeuft = false, ic = null;
  const stand = (t, art) => {
    const e = document.getElementById("rk-stand"); e.textContent = t; e.className = "stand " + (art || "");
    const k = document.getElementById("rueck-kurz"); if (k) k.textContent = t.length > 48 ? t.slice(0, 46) + " …" : t;
  };

  async function teil(text) {
    const m = /^QRF\.([a-z0-9]{4})\.(\d+)\/(\d+)\.([\s\S]*)$/.exec(text);
    if (!m) return;
    const id = m[1], nr = +m[2], n = +m[3];
    if (fertig.has(id)) return;
    if (!sammlung || sammlung.id !== id) sammlung = { id, n, t: new Map() };
    sammlung.t.set(nr, m[4]);
    if (sammlung.t.has(0)) { try { if (JSON.parse(sammlung.t.get(0)).art !== "rueck") { sammlung = null; return; } } catch (x) { sammlung = null; return; } }
    stand("Rückfilm: " + sammlung.t.size + " von " + n + " Teilen …");
    if (sammlung.t.size < n) return;
    const s = sammlung; sammlung = null;
    let kopf, b64 = "";
    try { kopf = JSON.parse(s.t.get(0)); } catch (x) { return; }
    for (let k = 1; k < s.n; k++) b64 += s.t.get(k);
    const r = b64.replace(/-/g, "+").replace(/_/g, "/"), bin = atob(r + "=".repeat((4 - r.length % 4) % 4)), u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", u))].map((z) => z.toString(16).padStart(2, "0")).join("");
    if (sha !== kopf.sha || u.length !== kopf.bytes) { stand("Rückfilm beschädigt – liest weiter …", "fehler"); return; }
    let a;
    try { a = await (await fetch("/w/api/rueck", { method: "POST", headers: { "Content-Type": "application/json", "X-Werkstatt": "1" }, body: JSON.stringify({ b64 }) })).json(); } catch (x) { a = { ok: false, fehler: "Werkstatt nicht erreichbar" }; }
    if (!a.ok) { stand("Rückfilm abgelehnt: " + (a.fehler || "?"), "fehler"); return; }
    fertig.add(id);
    window.rueckErgebnis = a;
    stand(a.schon ? "Rückfilm Nr. " + a.nr + " war schon gelesen ✓" : "Rückfilm Nr. " + a.nr + " gelesen ✓ – " + a.neu + " Einträge übernommen (" + new Date().toLocaleTimeString("de-DE") + ")", "ok");
  }
  window.rueckTeil = teil;

  function malen(quelle, w, h) {
    const b = Math.min(1, 800 / w);
    c.width = Math.round(w * b); c.height = Math.round(h * b);
    g.drawImage(quelle, 0, 0, c.width, c.height);
    return true;
  }
  async function bildHolen() {
    if (v.srcObject && v.paused) v.play().catch(() => {});
    if (ic) {
      try { const bm = await ic.grabFrame(); try { return malen(bm, bm.width, bm.height); } finally { bm.close(); } }
      catch (x) {   }
    }
    return v.readyState >= 2 && v.videoWidth ? malen(v, v.videoWidth, v.videoHeight) : false;
  }
  async function schritt() {
    if (!laeuft) return;
    try {
      if (await bildHolen()) { const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" }); if (q && q.data) teil(q.data); }
    } catch (x) {   }
    setTimeout(schritt, 90);
  }
  async function kameras() {
    try {
      const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      const sel = document.getElementById("rk-kameras"); sel.textContent = "";
      l.forEach((d, k) => { const o = document.createElement("option"); o.value = d.deviceId; o.textContent = d.label || "Kamera " + (k + 1); sel.appendChild(o); });
      if (L("rk_kamera", "")) sel.value = L("rk_kamera", "");
    } catch (x) {   }
  }
  async function an() {
    aus();
    const id = document.getElementById("rk-kameras").value;
    try {
      strom = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: { ideal: 1920 } } : { width: { ideal: 1920 } }, audio: false });
    } catch (x) { stand("Keine Kamera: " + (x.message || x.name), "fehler"); return; }
    v.srcObject = strom; S("rk_an", "1"); if (id) S("rk_kamera", id);
    try { ic = typeof ImageCapture === "function" ? new ImageCapture(strom.getVideoTracks()[0]) : null; } catch (x) { ic = null; }
    laeuft = true; stand("Kamera an – auf den Rückfilm des Online-Laptops richten."); schritt(); kameras();
    const klapp = karte.closest("details"); if (klapp) klapp.open = true;
  }
  function aus() { laeuft = false; ic = null; if (strom) strom.getTracks().forEach((t) => t.stop()); strom = null; }
  document.getElementById("rk-start").onclick = an;
  document.getElementById("rk-stopp").onclick = () => { aus(); S("rk_an", "0"); stand("Kamera aus."); };
  kameras().then(() => { const d = document.getElementById("dauerbetrieb"); if (L("rk_an", "0") === "1" || (d && d.checked)) an(); });
  setInterval(() => { if (L("rk_an", "0") === "1" && (!strom || !strom.active)) an(); }, 60000);
})();
