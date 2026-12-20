"use strict";
(function () {
  const TAKT = 1000 / 2, STUECK = 300, NEU_HOLEN_MS = 30000;
  const karte = document.createElement("div");
  karte.className = "rueck-karte";
  karte.innerHTML = '<h2>Rückfilm für den Offline-Laptop</h2><div class="rueck-stand" id="rueck-stand">…</div><canvas id="rueck-leinwand" width="10" height="10"></canvas>';
  const platz = document.getElementById("rueck-platz");
  if (platz) platz.appendChild(karte); else document.body.appendChild(karte);
  const kurz = (t) => { const k = document.getElementById("rueck-kurz"); if (k) k.textContent = t; };
  const aufklappen = () => { const d = karte.closest("details"); if (d) d.open = true; };
  const stil = document.createElement("style");
  stil.textContent = ".rueck-karte{margin:16px 0;padding:12px;border:1px solid #2d485c;border-radius:16px;background:#0b1116;text-align:center}" +
    ".rueck-karte h2{margin:0 0 6px;font-size:16px;color:#b4ecff}.rueck-stand{font-size:13.5px;color:#b9bec7;margin-bottom:8px}" +
    "#rueck-leinwand{width:min(46vw,60vh);height:min(46vw,60vh);background:#fff;border-radius:10px;image-rendering:pixelated}#rueck-leinwand.leer{display:none}";
  document.head.appendChild(stil);
  let teile = [], i = 0, uhr = null, nr = -1;
  const c = document.getElementById("rueck-leinwand");
function filmMass(teile, stufen) {
  if (filmMass.fuer === teile && filmMass.n === teile.length && filmMass.st === stufen.join()) return filmMass.m;
  let m = null;
  for (const st of stufen) {
    try { let v = 1; for (const t of teile) { const q = qrcode(0, st); q.addData(t, "Byte"); q.make(); v = Math.max(v, (q.getModuleCount() - 17) / 4); } m = { st, v }; break; }
    catch (x) { m = null; }
  }
  filmMass.fuer = teile; filmMass.n = teile.length; filmMass.st = stufen.join(); filmMass.m = m;
  return m;
}
  function malen() {
    if (!teile.length) return;
    let qr = null;
    { const fm = filmMass(teile, ["L", "M"]); if (fm) { try { const q = qrcode(fm.v, fm.st); q.addData(teile[i], "Byte"); q.make(); qr = q; } catch (x) { qr = null; } } }
    if (qr) {
      const m = qr.getModuleCount(), rand = 3, g = m + 2 * rand;
      c.width = c.height = g;
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, g, g); x.fillStyle = "#000";
      for (let r = 0; r < m; r++) for (let s = 0; s < m; s++) if (qr.isDark(r, s)) x.fillRect(s + rand, r + rand, 1, 1);
    }
    i = (i + 1) % teile.length;
  }
  async function hex(b) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((z) => z.toString(16).padStart(2, "0")).join(""); }
  function vonB64u(s) { const r = s.replace(/-/g, "+").replace(/_/g, "/"); const b = atob(r + "=".repeat((4 - r.length % 4) % 4)); const u = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k); return u; }
  async function fpAusFilm(roh) {
    try {
      if (!roh || roh.length < 77 || String.fromCharCode(roh[0], roh[1], roh[2], roh[3]) !== "BVR1") return "";
      const h = (await hex(roh.slice(12, 77))).slice(0, 16).toUpperCase();
      return h.slice(0, 4) + " " + h.slice(4, 8) + " " + h.slice(8, 12) + " " + h.slice(12, 16);
    } catch (x) { return ""; }
  }
  async function holen() {
    let r;
    try { r = await (await fetch("/api/tag/rueck", { cache: "no-store" })).json(); } catch (x) { document.getElementById("rueck-stand").textContent = "Server nicht erreichbar – nächster Versuch in 30 s"; return; }
    if (!r || !r.ok) { document.getElementById("rueck-stand").textContent = (r && r.fehler) || "Noch kein Rückfilm"; c.classList.add("leer"); teile = []; return; }
    if (!r.anzahl) { document.getElementById("rueck-stand").textContent = "Nichts Neues für die Werkstatt ✓ (alles quittiert)" + (r.fp ? " · Server-Schlüssel " + String(r.fp) : ""); c.classList.add("leer"); teile = []; nr = r.nr; kurz("nichts Neues ✓"); return; }
    if (r.nr === nr && teile.length) return;
    nr = r.nr;
    const roh = vonB64u(r.b64), sha = await hex(roh), id = sha.slice(0, 4), st = [];
    for (let q = 0; q < r.b64.length; q += STUECK) st.push(r.b64.slice(q, q + STUECK));
    const n = st.length + 1;
    teile = ["QRF." + id + ".0/" + n + "." + JSON.stringify({ art: "rueck", nr: r.nr, sha, bytes: roh.length })];
    st.forEach((s, k) => teile.push("QRF." + id + "." + (k + 1) + "/" + n + "." + s));
    window.rueckTeile = teile;
    i = 0; c.classList.remove("leer"); aufklappen(); kurz("läuft · Nr. " + r.nr + " · " + r.anzahl + " Einträge");
    document.getElementById("rueck-stand").textContent = "Nr. " + r.nr + " · " + r.anzahl + " Einträge · " + n + " Codes – der Offline-Laptop filmt das ab" +
      " · Server-Schlüssel " + (await fpAusFilm(roh) || String(r.fp || "?"));
    clearInterval(uhr); malen(); uhr = setInterval(malen, TAKT);
  }
  holen(); setInterval(holen, NEU_HOLEN_MS);
  window.rueckHolen = holen;
})();
