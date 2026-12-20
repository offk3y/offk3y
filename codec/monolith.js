(function () {
  "use strict";
  const cv = document.getElementById("ok2-grund");
  if (!cv || !cv.getContext) return;
  const c = cv.getContext("2d");
  const RM = { get matches() { return document.documentElement.classList.contains("ruhig"); } };
  const HEX = "0123456789ABCDEF";
  const SCHRIFT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  let W = 0, H = 0, DPR = 1, raf = 0, last = 0, now = 0;

  document.addEventListener("touchmove", () => wecken(), { passive: true });

  const CW = 11, CHH = 14;
  const MODI = { start: { leer: .2, f: 1, anteil: .025, takt: 160 }, app: { leer: .42, f: .8, anteil: .01, takt: 400 } };
  let cols = 0, rows = 0, wand = [], st = [], basis = null, bc = null, takt = 0, modus = "app";
  const modusJetzt = () => { const h = document.getElementById("s-haupt"); return !h || h.classList.contains("weg") || document.getElementById("ent-ebene") ? "start" : "app"; };
  const staerke = () => (Math.random() < MODI[modus].leer ? 0 : .3 + Math.random() * 1.5);
  const alpha = (i) => Math.min(.34 + .32 * (hellF - 1), .12 * (st[i] || 0) * MODI[modus].f * hellF);
  let gold = false, glanz = [], raster = null;
  const NETZ_EIN = 1400, HELL_EIN = 1000;
  let goldSeit = 0, hellF = 1, netzA = 0;
  const weich = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  function goldStufe() {
    let nf = 1;
    if (gold) { const t = RM.matches ? 1e9 : performance.now() - goldSeit, p2 = weich((t - NETZ_EIN) / HELL_EIN); netzA = .12 * weich(t / NETZ_EIN) + .10 * p2; nf = 1 + .6 * p2; }
    else netzA = 0;
    if (Math.abs(nf - hellF) < .004) return false;
    hellF = nf; return true;
  }
  const GLANZ_MS = 650, LINIE_BREITE = 1;
  function linienMalen(g) {
    if (!gold || !raster) return;
    g.save();
    g.lineWidth = LINIE_BREITE; g.strokeStyle = "rgba(242, 181, 58," + netzA.toFixed(3) + ")"; g.lineCap = "butt";
    g.beginPath();
    for (let x = raster.x - Math.ceil(raster.x / raster.b) * raster.b; x <= W; x += raster.b) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = raster.y - Math.ceil(raster.y / raster.h) * raster.h; y <= H; y += raster.h) { g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke(); g.restore();
  }
  function zeichenMalen(i, x, y) {
    const al = alpha(i); if (al < .012) return;
    bc.fillStyle = "rgba(242, 181, 58," + al.toFixed(3) + ")"; bc.fillText(wand[i], x, y);
  }
  function wandBauen() {
    cols = Math.ceil(W / CW) + 1; rows = Math.ceil(H / CHH) + 1; modus = modusJetzt(); wand = []; st = [];
    for (let i = 0; i < cols * rows; i++) { wand.push(HEX[Math.random() * 16 | 0]); st.push(staerke()); }
    basis = document.createElement("canvas"); basis.width = Math.round(W * DPR); basis.height = Math.round(H * DPR);
    bc = basis.getContext("2d"); bc.setTransform(DPR, 0, 0, DPR, 0, 0);
    basisMalen();
  }
  function basisMalen() {
    bc.fillStyle = "#000"; bc.fillRect(0, 0, W, H);
    bc.font = "10px " + SCHRIFT; bc.textAlign = "left"; bc.textBaseline = "top";
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) zeichenMalen(y * cols + x, x * CW, y * CHH);
  }
  function zelleNeu(i) {
    const x = (i % cols) * CW, y = Math.floor(i / cols) * CHH;
    bc.save(); bc.beginPath(); bc.rect(x, y, CW, CHH); bc.clip();
    bc.fillStyle = "#000"; bc.fillRect(x, y, CW, CHH);
    zeichenMalen(i, x, y);
    bc.restore();
  }
  function wandWeiter(dt) {
    if (!bc) return;
    const m = modusJetzt();
    if (m !== modus) { modus = m; for (let i = 0; i < wand.length; i++) st[i] = staerke(); basisMalen(); return true; }
    if (RM.matches) return false;
    takt += dt * 1000; if (takt < MODI[modus].takt) return false; takt = 0;
    const n = Math.max(1, Math.round(wand.length * MODI[modus].anteil));
    for (let j = 0; j < n; j++) { const i = Math.random() * wand.length | 0; wand[i] = HEX[Math.random() * 16 | 0]; st[i] = staerke(); zelleNeu(i); }
    return true;
  }
  function wandMalen() {
    if (goldStufe() && bc) basisMalen();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    if (basis) c.drawImage(basis, 0, 0); else { c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height); }
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (gold && raster && netzA > .002) linienMalen(c);
    if (gold) {
      const t = performance.now();
      glanz = glanz.filter((g) => t - g.t < GLANZ_MS);
      for (const g of glanz) {
        const f = 1 - (t - g.t) / GLANZ_MS, x = (g.i % cols) * CW, y = Math.floor(g.i / cols) * CHH;
        c.fillStyle = "rgba(255, 210, 110," + (.5 * f).toFixed(3) + ")"; c.fillRect(x, y, CW, CHH);
        c.lineWidth = 1; c.strokeStyle = "rgba(255, 238, 180," + f.toFixed(3) + ")"; c.strokeRect(x + .5, y + .5, CW - 1, CHH - 1);
      }
    }
    const v = c.createLinearGradient(0, 0, 0, H);
    const imChat = document.body.classList.contains("chat-modus");
    const ob = imChat ? .2 : .8, un = imChat ? .25 : .85;
    v.addColorStop(0, "rgba(0,0,0," + ob + ")"); v.addColorStop(.15, "rgba(0,0,0,.25)"); v.addColorStop(.85, "rgba(0,0,0,.3)"); v.addColorStop(1, "rgba(0,0,0," + un + ")");
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  }
  function groesse() {
    W = Math.ceil(Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0, (window.visualViewport && window.visualViewport.width) || 0) || 390) + 2;
    H = Math.max(window.innerHeight || 844, document.documentElement.clientHeight || 0);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    wandBauen(); wandMalen(); bild.gemalt = false;
  }

  function sichtbar(sel) { const e = document.querySelector(sel); return !!e && !e.classList.contains("weg"); }
  function kameraLaeuft() {
    if (sichtbar("#kamera-box")) return true;
    const v = document.getElementById("video");
    return !!(v && v.srcObject && !v.paused);
  }
  function zuSehen(sel) { if (!sichtbar(sel)) return false; const e = document.querySelector(sel), st = getComputedStyle(e); return st.display !== "none" && st.visibility !== "hidden"; }
  function verdeckt() { return zuSehen("#mein-voll") || zuSehen("#qr-voll") || zuSehen("#verl-gross") || zuSehen("#oeff-fenster") || zuSehen("#update-voll"); }
  function bild(t) {
    raf = 0;
    if (document.hidden || RM.matches) return;
    if (kameraLaeuft() || verdeckt()) { pause(); return; }
    raf = requestAnimationFrame(bild);
    if (t - last < 32) return;
    const dt = Math.min(.1, (t - last) / 1000); last = t; now = t;
    const neu = wandWeiter(dt), chat = document.body.classList.contains("chat-modus");
    if (neu || gold || chat !== bild.chat || !bild.gemalt) { bild.chat = chat; bild.gemalt = true; wandMalen(); }
  }
  let pauseUhr = 0;
  function pause() {
    clearTimeout(pauseUhr);
    pauseUhr = setTimeout(() => { if (!kameraLaeuft() && !verdeckt()) wecken(); else pause(); }, 700);
  }
  function wecken() {
    if (raf || document.hidden || RM.matches) return;
    if (kameraLaeuft() || verdeckt()) { pause(); return; }
    last = performance.now(); raf = requestAnimationFrame(bild);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wecken(); });
  let groesseUhr = 0;
  window.addEventListener("resize", () => { clearTimeout(groesseUhr); groesseUhr = setTimeout(groesse, 120); });
  { let war = RM.matches; new MutationObserver(() => { if (RM.matches !== war) { war = RM.matches; wandMalen(); wecken(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); }
  if (window.MutationObserver) new MutationObserver(() => wecken()).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("click", wecken, true);
  function glanzSetzen(e) {
    if (!gold || !cols) return;
    if (typeof netzModus === "undefined" || !netzModus || !netzModus.sichtbar) return;
    if (e.type === "pointermove" && e.pointerType === "mouse" && !e.buttons) return;
    const x = Math.floor(e.clientX / CW), y = Math.floor(e.clientY / CHH);
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    const i = y * cols + x, z = glanz[glanz.length - 1];
    if (!z || z.i !== i) glanz.push({ i, t: performance.now() });
  }
  document.addEventListener("pointerdown", glanzSetzen, true);
  document.addEventListener("pointermove", glanzSetzen, true);
  function goldSchalten(an, r) {
    an = !!an; r = an && r ? { x: r.x, y: r.y, b: r.b, h: r.h } : null;
    if (an === gold && JSON.stringify(r) === JSON.stringify(raster)) return;
    if (an && !gold) goldSeit = performance.now();
    gold = an; raster = r; glanz = [];
    goldStufe();
    if (bc) basisMalen();
    wandMalen(); wecken();
  }
  window.ok2Hintergrund = { wecken, neigen() { wecken(); }, gold: goldSchalten };
  groesse(); wecken();
})();

(function () {
  "use strict";
  const REIHE = ["verl", "oeff", "kon"];
  const DOCK = { verl: "#d-verl", oeff: "#d-oeff", kon: "#d-kon" };
  const RAND = 30;
  const $ = (s) => document.querySelector(s);
  const sichtbar = (s) => { const e = $(s); return !!e && !e.classList.contains("weg"); };
  function jetzt() {
    let b;
    try { b = offenerReiter(); } catch (x) { return null; }
    if (b === "verl" && sichtbar("#verl-detail")) return null;
    if (REIHE.indexOf(b) < 0) return null;
    if (!sichtbar("#s-haupt") || sichtbar("#s-menue") || sichtbar("#s-sperre")) return null;
    if (sichtbar("#kamera-box") || sichtbar("#frage-schleier") || sichtbar("#druck-menue") || sichtbar("#druck-schleier") ||
        sichtbar("#mein-voll") || sichtbar("#qr-voll") || sichtbar("#verl-gross") || sichtbar("#oeff-fenster") || sichtbar("#update-voll")) return null;
    if (b === "kon" && (sichtbar("#neu-kontakt-box") || sichtbar("#kon-auswahl-leiste"))) return null;
    if (["#chat-blatt", "#gruppe-blatt", "#oeff-blatt", "#kf-schleier", "#tag-panel"].some((id) => { const e = document.querySelector(id); return !!e && !e.classList.contains("weg") && getComputedStyle(e).display !== "none"; })) return null;
    try { if (typeof konAuswahl !== "undefined" && konAuswahl) return null; } catch (x) {   }
    try { if (typeof verlAuswahl !== "undefined" && verlAuswahl) return null; } catch (x) {   }
    return b;
  }
  const NICHT = "input, textarea, select, [contenteditable], .neu-knopf, .gruppe-knopf, #dock, canvas";
  let s = null;
  document.addEventListener("touchstart", (e) => {
    s = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX <= RAND) return;
    if (e.target && e.target.closest && e.target.closest(NICHT)) return;
    if (!jetzt()) return;
    s = { x: t.clientX, y: t.clientY, t: Date.now(), aus: false };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!s || s.aus) return;
    const t = e.touches[0]; if (!t) return;
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) s.aus = true;
    if (e.touches.length > 1) s.aus = true;
  }, { passive: true });
  document.addEventListener("touchcancel", () => { s = null; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    const a = s; s = null;
    if (!a || a.aus) return;
    const t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    const dx = t.clientX - a.x, dy = t.clientY - a.y, dauer = Date.now() - a.t, breit = window.innerWidth || 390;
    if (dauer > 900 || Math.abs(dx) < Math.max(70, breit * .2) || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    try { if (typeof druckGeschluckt !== "undefined" && druckGeschluckt) return; } catch (x) {   }
    const b = jetzt(); if (!b) return;
    const i = REIHE.indexOf(b) + (dx < 0 ? 1 : -1);
    if (i < 0) return;
    if (i >= REIHE.length) return;
    const knopf = $(DOCK[REIHE[i]]);
    if (!knopf || knopf.classList.contains("weg")) return;
    if (window.ok2Hintergrund) window.ok2Hintergrund.neigen(dx < 0 ? -.3 : .3);
    knopf.click();
  }, { passive: true });
})();

(function () {
  "use strict";
  const KOEPFE = ["#verl-kopf-block > h2.seiten-titel", "#t-oeff > h2.seiten-titel", "#kon-titel"];
  let basisPb = null;
  function setzen() {
    const ok = document.querySelector("#s-haupt .kopf-titel");
    if (!ok) return;
    const r = ok.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const els = KOEPFE.map((s) => document.querySelector(s)).filter(Boolean);
    const h = els.find((e) => e.offsetParent !== null && e.getBoundingClientRect().height > 0);
    if (!h) return;
    if (basisPb === null) basisPb = parseFloat(getComputedStyle(h).paddingBottom) || 18;
    const hr = h.getBoundingClientRect(), pr = h.parentElement.getBoundingClientRect();
    const pbJetzt = parseFloat(getComputedStyle(h).paddingBottom) || 0;
    const LUECKE = 8;
    const linieY = r.bottom + LUECKE;
    const mr = Math.max(0, Math.round(pr.right - r.left + LUECKE));
    const bild = h.querySelector(".sx-bild");
    const sx = bild ? (bild.closest(".sx-an") || h) : null;
    if (sx) {
      const hpx = parseFloat(getComputedStyle(sx).getPropertyValue("--sx-h")) || 25;
      const oben = hr.top + (parseFloat(getComputedStyle(h).paddingTop) || 0);
      const y = Math.max(1, Math.min(1.9, (linieY - 12 - oben) / (hpx * 1.35)));
      for (const e of els) { const z = e.matches(".sx-an") ? e : e.querySelector(".sx-an") || e; z.style.setProperty("--sx-y", y.toFixed(3)); }
    }
    const hr2 = h.getBoundingClientRect(), pb2 = parseFloat(getComputedStyle(h).paddingBottom) || 0;
    const pb = Math.max(8, Math.round(linieY - (hr2.bottom - pb2) - 1));
    for (const e of els) { e.style.paddingBottom = pb + "px"; e.style.marginRight = mr + "px"; }
  }
  setInterval(setzen, 300);
  window.addEventListener("resize", setzen);
  document.addEventListener("click", () => setTimeout(setzen, 30), true);
})();

(function () {
  "use strict";
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (t.closest("#s-haupt .kopf-titel")) {
      const geschluckt = e.defaultPrevented;
      e.stopPropagation(); e.preventDefault();
      if (!geschluckt && typeof menueOeffnen === "function") menueOeffnen();
    }
  }, true);
})();

(function () {
  "use strict";
  function pruefen() {
    const n = document.querySelector("#verl-detail .verl-kopf #verl-name");
    if (!n || n.offsetParent === null) return;
    const b = n.querySelector(".sx-bild"); if (!b) return;
    const zuviel = Math.ceil(b.scrollWidth - (n.clientWidth - (parseFloat(getComputedStyle(n).paddingLeft) || 0)) + 22);
    const an = zuviel > 24;
    n.classList.toggle("laeuft", an);
    if (an) { n.style.setProperty("--lauf", -zuviel + "px"); n.style.setProperty("--lauf-zeit", (5 + zuviel / 28).toFixed(1) + "s"); }
  }
  setInterval(pruefen, 600);
  window.addEventListener("resize", pruefen);
})();

(function () {
  "use strict";
  const d = "M10 1.5L2 10l8 8.5";
  for (const id of ["b-verl-chat-zu", "b-menue-zu"]) {
    const b = document.getElementById(id);
    if (!b || b.querySelector("svg.lichtlauf")) continue;
    b.insertAdjacentHTML("beforeend", '<svg class="lichtlauf" viewBox="0 0 12 20" aria-hidden="true"><defs><radialGradient id="hof-' + id + '"><stop offset="0" stop-color="#000" stop-opacity=".96"/><stop offset=".55" stop-color="#000" stop-opacity=".88"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle class="hof" cx="' + (id === "b-chat-zu" ? 9 : 6) + '" cy="10" r="' + (id === "b-chat-zu" ? 31 : 27) + '" fill="url(#hof-' + id + ')"/><path class="grund" d="' + d + '"/><path class="licht" d="' + d + '"/></svg>');
  }
})();

(function () {
  "use strict";
  function pruefen() {
    const n = document.querySelector("#verl-detail .verl-kopf #verl-name");
    if (!n || n.offsetParent === null) return;
    const b = n.querySelector(".sx-bild"); if (!b) return;
    const zuviel = Math.ceil(b.scrollWidth - (n.clientWidth - (parseFloat(getComputedStyle(n).paddingLeft) || 0)) + 22);
    const an = zuviel > 24;
    n.classList.toggle("laeuft", an);
    if (an) { n.style.setProperty("--lauf", -zuviel + "px"); n.style.setProperty("--lauf-zeit", (5 + zuviel / 28).toFixed(1) + "s"); }
  }
  setInterval(pruefen, 600);
  window.addEventListener("resize", pruefen);
})();
