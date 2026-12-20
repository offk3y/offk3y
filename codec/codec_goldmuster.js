(function () {
  "use strict";
  const CW = 11, CHH = 14;
  const ZELLEN = { gold1: [8, 6], gold2: [6, 5] };
  const FELD_N = 4;
  const FELD_ABSTAND = 18;
  const RAND = 6;
  const TREFFER = .382;
  const LOGO_ANTEIL = .62;
  const PRUEF_MS = 120;
  const SPUR_NACH_MS = 500;

  const wurzel = document.documentElement;
  let aktiv = false, brett = null, geo = null, pfad = [], zug = false, finger = null, spurUhr = 0;

  const spur = document.createElement("canvas");
  spur.id = "gold-spur"; spur.setAttribute("aria-hidden", "true");
  const sp = spur.getContext("2d");
  const logo = document.createElement("div");
  logo.id = "gold-logo"; logo.setAttribute("aria-hidden", "true");
  logo.innerHTML = '<svg viewBox="10 10 80 80"><defs><linearGradient id="gold-lf" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#4a3913"/><stop offset=".45" stop-color="#382a0d"/><stop offset="1" stop-color="#221805"/></linearGradient></defs>' +
    '<rect x="16" y="16" width="34" height="34" rx="6" fill="none" stroke="url(#gold-lf)" stroke-width="6"/>' +
    '<rect x="26" y="26" width="14" height="14" rx="2" fill="url(#gold-lf)"/><rect x="58" y="18" width="9" height="9" rx="2" fill="url(#gold-lf)"/>' +
    '<rect x="72" y="18" width="9" height="9" rx="2" fill="url(#gold-lf)"/><rect x="18" y="58" width="9" height="9" rx="2" fill="url(#gold-lf)"/>' +
    '<rect x="18" y="72" width="9" height="9" rx="2" fill="url(#gold-lf)"/><circle cx="62" cy="62" r="11" fill="none" stroke="url(#gold-lf)" stroke-width="6"/>' +
    '<path d="M70 70l14 14M78 78l-5 5M84 84l-4 4" stroke="url(#gold-lf)" stroke-width="6" stroke-linecap="round" fill="none"/></svg>';
  document.body.appendChild(spur);
  document.body.appendChild(logo);

  function goldDran() {
    if (typeof netzModus === "undefined") return null;
    const s = document.getElementById("s-sperre");
    if (!s || s.classList.contains("weg") || wurzel.classList.contains("kipp-tor")) return null;
    const f = document.getElementById("fake");
    if (f && !f.classList.contains("weg")) return null;
    const gespeichert = tresor && tresor.muster && ZELLEN[tresor.muster.brett] ? tresor.muster.brett : null;
    if (wurzel.classList.contains("buehne-an"))
      return netzModus && !netzModus.sichtbar && gespeichert ? gespeichert : BRETT_GOLD;
    if (!tresor) return null;
    if (netzModus && !netzModus.sichtbar) return gespeichert || BRETT_GOLD;
    return aktiv && wurzel.classList.contains("kipp-gold") ? brett : null;
  }

  function lage(B, H) {
    const kasten = Math.min(B * (H <= 700 ? .54 : .66), 460), g = kasten * LOGO_ANTEIL;
    const lx = B / 2, ly = 17 + kasten / 2;
    return { x: lx - g / 2, y: ly - g / 2, w: g, h: g };
  }
  window.goldLogoLage = () => lage(window.innerWidth, window.innerHeight);
  window.goldEckKaestchen = function () {
    const b = typeof tresor !== "undefined" && tresor && tresor.muster && ZELLEN[tresor.muster.brett] ? tresor.muster.brett : BRETT_GOLD;
    const g = geometrie(b);
    const sp = Math.floor((g.B - 1 - g.fx) / g.PW), ze = Math.floor((g.H - 1 - g.fy) / g.PH);
    let x0 = g.fx + sp * g.PW, y0 = g.fy + ze * g.PH;
    if (g.B - x0 < g.PW / 2) x0 -= g.PW;
    if (g.H - y0 < g.PH / 2) y0 -= g.PH;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0);
    return { x: x0, y: y0, w: g.B - x0, h: g.H - y0 };
  };
  function geometrie(b) {
    const B = window.innerWidth, H = window.innerHeight, lr = lage(B, H);
    const PW = ZELLEN[b][0] * CW, PH = ZELLEN[b][1] * CHH;
    const fx = Math.round((B - FELD_N * PW) / 2 / CW) * CW;
    const fy = Math.ceil((lr.y + lr.h + FELD_ABSTAND) / CHH) * CHH;
    const karte = {};
    for (let ze = Math.floor(-fy / PH) - 1; ze <= Math.ceil((H - fy) / PH); ze++) {
      for (let s = Math.floor(-fx / PW) - 1; s <= Math.ceil((B - fx) / PW); s++) {
        const x = fx + (s + .5) * PW, y = fy + (ze + .5) * PH;
        if (x < RAND || x > B - RAND || y < RAND || y > H - RAND) continue;
        if (x > lr.x && x < lr.x + lr.w && y > lr.y && y < lr.y + lr.h) continue;
        karte[s + "," + ze] = { s, ze, x, y };
      }
    }
    return { B, H, fx, fy, lr, karte, PW, PH };
  }

  window.goldZelle = function (x, y) {
    const g = geometrie(BRETT_GOLD), k = Math.floor((x - g.fx) / g.PW) + "," + Math.floor((y - g.fy) / g.PH);
    return g.karte[k] ? BRETT_GOLD + ":" + k : null;
  };
  window.goldZellenRechteck = function (zelle) {
    const m = /^(gold\d):(-?\d+,-?\d+)$/.exec(zelle || "");
    if (!m || !ZELLEN[m[1]]) return null;
    const g = geometrie(m[1]), Q = g.karte[m[2]];
    return Q ? { x: Q.x - g.PW / 2, y: Q.y - g.PH / 2, w: g.PW, h: g.PH } : null;
  };
  window.goldRaster = function () {
    const g = geometrie(BRETT_GOLD);
    return { x: g.fx, y: g.fy, b: g.PW, h: g.PH };
  };

  function hintergrund(an) {
    try {
      const h = window.ok2Hintergrund;
      if (!h || !h.gold) return;
      if (an) h.gold(true, { x: geo.fx, y: geo.fy, b: geo.PW, h: geo.PH });
      else h.gold(wurzel.classList.contains("kipp-gold"));
    } catch (x) {   }
  }
  function an(b) {
    aktiv = true; brett = b;
    geo = geometrie(b);
    wurzel.classList.add("gold-muster");
    hintergrund(true);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    spur.width = Math.round(geo.B * dpr); spur.height = Math.round(geo.H * dpr);
    spur.style.width = geo.B + "px"; spur.style.height = geo.H + "px";
    sp.setTransform(dpr, 0, 0, dpr, 0, 0);
    logo.style.left = geo.lr.x + "px"; logo.style.top = geo.lr.y + "px";
    logo.style.width = logo.style.height = geo.lr.w + "px";
    spurMalen();
  }
  function aus() {
    aktiv = false; brett = null; zug = false; pfad = []; finger = null;
    wurzel.classList.remove("gold-muster");
    hintergrund(false);
    spurMalen();
  }

  function spurMalen() {
    sp.clearRect(0, 0, spur.width, spur.height);
    if (!aktiv || !pfad.length || !netzModus || !netzModus.sichtbar) return;
    sp.lineWidth = 4; sp.lineCap = "round"; sp.lineJoin = "round"; sp.strokeStyle = "rgba(255, 217, 119,.88)";
    sp.shadowColor = "rgba(255, 190, 60,.6)"; sp.shadowBlur = 6;
    sp.beginPath();
    pfad.forEach((k, i) => { const p = geo.karte[k]; if (i) sp.lineTo(p.x, p.y); else sp.moveTo(p.x, p.y); });
    if (zug && finger) sp.lineTo(finger.x, finger.y);
    sp.stroke();
    sp.shadowBlur = 0; sp.lineWidth = 1.5; sp.strokeStyle = "rgba(255, 238, 180,.95)";
    for (const k of pfad) { const p = geo.karte[k]; sp.strokeRect(p.x - geo.PW / 2, p.y - geo.PH / 2, geo.PW, geo.PH); }
  }

  function dazwischen(a, b) {
    const K = geo.karte, A = K[a], Z = K[b], dx = Z.s - A.s, dy = Z.ze - A.ze, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
    const lage = (Q) => (Q.s - A.s) * dx + (Q.ze - A.ze) * dy;
    return Object.keys(K).filter((k) => {
      if (k === a || k === b) return false;
      const Q = K[k], t = lage(Q);
      return t > 0 && t < L2 && Math.abs((Q.s - A.s) * dy - (Q.ze - A.ze) * dx) / L < TREFFER;
    }).sort((i, j) => lage(K[i]) - lage(K[j]));
  }
  function nehmen(k) {
    if (pfad.indexOf(k) >= 0) return;
    if (pfad.length) for (const m of dazwischen(pfad[pfad.length - 1], k)) if (pfad.indexOf(m) < 0) nehmen(m);
    pfad.push(k);
  }
  function treffen(x, y) {
    finger = { x, y };
    const s = Math.floor((x - geo.fx) / geo.PW), ze = Math.floor((y - geo.fy) / geo.PH), k = s + "," + ze, Q = geo.karte[k];
    if (Q && Math.hypot((x - Q.x) / geo.PW, (y - Q.y) / geo.PH) < TREFFER) nehmen(k);
    spurMalen();
  }
  const istKnopf = (e) => e.target && e.target.closest && e.target.closest("button, input, a");
  window.addEventListener("pointerdown", (e) => {
    if (!aktiv) return;
    if (istKnopf(e) || (typeof netzGesperrt !== "undefined" && netzGesperrt)) return;
    clearTimeout(spurUhr);
    zug = true; pfad = [];
    treffen(e.clientX, e.clientY);
  }, true);
  window.addEventListener("pointermove", (e) => { if (aktiv && zug) treffen(e.clientX, e.clientY); }, true);
  const ende = () => {
    if (!zug) return;
    zug = false; finger = null;
    const p = pfad.slice();
    spurMalen();
    spurUhr = setTimeout(() => { pfad = []; spurMalen(); }, netzModus && netzModus.sichtbar ? SPUR_NACH_MS : 0);
    if (!p.length || !aktiv || !netzModus || (typeof netzGesperrt !== "undefined" && netzGesperrt)) return;
    netzModus.fertig(p);
  };
  window.addEventListener("pointerup", ende, true);
  window.addEventListener("pointercancel", ende, true);

  window.goldVorfuehren = async function () {
    const warte = (ms) => (typeof buehneWarte === "function" ? buehneWarte(ms) : new Promise((ok) => setTimeout(() => ok(true), ms)));
    for (let i = 0; i < 20 && !aktiv; i++) { if (!(await warte(60))) return false; }
    if (!aktiv) return true;
    netzGesperrt = true;
    if (!(await warte(1200))) return false;
    const K = Object.values(geo.karte); if (!K.length) return true;
    const start = K.reduce((a, b) => (b.y - b.x < a.y - a.x ? b : a));
    const zx = geo.lr.x + geo.lr.w / 2, zy = geo.lr.y + geo.lr.h + geo.PH * 0.6;
    const ziel = K.reduce((a, b) => (Math.hypot(b.x - zx, b.y - zy) < Math.hypot(a.x - zx, a.y - zy) ? b : a));
    const punkte = [[start.s, start.ze], [ziel.s, start.ze], [ziel.s, ziel.ze], [ziel.s - 2, ziel.ze], [ziel.s - 2, ziel.ze + 2]];
    const weg = [];
    for (let i = 0; i < punkte.length - 1; i++) {
      let [x, y] = punkte[i]; const [x1, y1] = punkte[i + 1];
      if (i === 0) weg.push(x + "," + y);
      while (x !== x1 || y !== y1) { x += Math.sign(x1 - x); y += Math.sign(y1 - y); weg.push(x + "," + y); }
    }
    const wegOk = weg.filter((k, i) => geo.karte[k] && weg.indexOf(k) === i);
    if (wegOk.length < 2) return true;
    let f = document.getElementById("demo-finger");
    if (!f) { f = document.createElement("div"); f.id = "demo-finger"; document.body.appendChild(f); }
    f.classList.add("gold-demo");
    const vorher = netzModus;
    netzModus = { sichtbar: true, fertig: () => {} };
    pfad = []; zug = true;
    const setze = (x, y) => { f.style.left = (x - 23) + "px"; f.style.top = (y - 23) + "px"; finger = { x, y }; spurMalen(); };
    const fertig = (ok) => { zug = false; finger = null; pfad = []; spurMalen(); f.classList.remove("an", "gold-demo"); netzModus = vorher; return ok; };
    const P0 = geo.karte[wegOk[0]];
    setze(P0.x, P0.y); f.classList.add("an");
    if (!(await warte(350))) return fertig(false);
    nehmen(wegOk[0]); spurMalen();
    for (let i = 1; i < wegOk.length; i++) {
      const P = geo.karte[wegOk[i - 1]], Q = geo.karte[wegOk[i]];
      const schritte = Math.max(8, Math.round(Math.hypot(Q.x - P.x, Q.y - P.y) / (Math.min(geo.PW, geo.PH) / 8)));
      for (let t = 1; t <= schritte; t++) {
        setze(P.x + (Q.x - P.x) * t / schritte, P.y + (Q.y - P.y) * t / schritte);
        if (!(await warte(40))) return fertig(false);
      }
      nehmen(wegOk[i]); spurMalen();
    }
    zug = false; finger = null; spurMalen();
    const weiter = await warte(900);
    return fertig(weiter);
  };

  function pruefen() {
    let soll = null;
    try { soll = goldDran(); } catch (x) { soll = null; }
    if (soll && (!aktiv || soll !== brett)) an(soll);
    else if (!soll && aktiv) aus();
    else if (soll) hintergrund(true);
  }
  setInterval(pruefen, PRUEF_MS);
  if (window.MutationObserver) {
    const m = document.querySelector("main");
    if (m) new MutationObserver(pruefen).observe(m, { subtree: true, attributes: true, attributeFilter: ["class"] });
    new MutationObserver(pruefen).observe(wurzel, { attributes: true, attributeFilter: ["class"] });
  }
  window.addEventListener("resize", () => { if (aktiv) an(brett); });

})();
