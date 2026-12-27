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
  const MODI = { start: { leer: .2, f: 1, anteil: .025, takt: 160 }, app: { leer: .55, f: .55, anteil: .008, takt: 450 } };
  let cols = 0, rows = 0, wand = [], st = [], basis = null, bc = null, modus = "app", takt = 0;
  const modusJetzt = () => { const w = document.documentElement.classList; return w.contains("ks-laeuft") || w.contains("kc-zu") ? "start" : "app"; };
  const staerke = () => (Math.random() < MODI[modus].leer ? 0 : .3 + Math.random() * 1.5);
  function zelleMalen(i) {
    const x = (i % cols) * CW, y = Math.floor(i / cols) * CHH, al = Math.min(.3, .11 * st[i] * MODI[modus].f);
    bc.fillStyle = "#000"; bc.fillRect(x, y, CW, CHH);
    if (al >= .012) { bc.fillStyle = "rgba(60,196,245," + al.toFixed(3) + ")"; bc.fillText(wand[i], x, y); }
  }
  function wandBauen() {
    cols = Math.ceil(W / CW) + 1; rows = Math.ceil(H / CHH) + 1; modus = modusJetzt(); wand = []; st = [];
    for (let i = 0; i < cols * rows; i++) { wand.push(HEX[Math.random() * 16 | 0]); st.push(staerke()); }
    basis = document.createElement("canvas"); basis.width = Math.round(W * DPR); basis.height = Math.round(H * DPR);
    bc = basis.getContext("2d"); bc.setTransform(DPR, 0, 0, DPR, 0, 0);
    bc.fillStyle = "#000"; bc.fillRect(0, 0, W, H);
    bc.font = "10px " + SCHRIFT; bc.textAlign = "left"; bc.textBaseline = "top";
    for (let i = 0; i < wand.length; i++) zelleMalen(i);
  }
  function wandWeiter(dt) {
    if (!bc) return;
    const m = modusJetzt();
    if (m !== modus) { modus = m; for (let i = 0; i < wand.length; i++) { st[i] = staerke(); zelleMalen(i); } return true; }
    if (RM.matches) return false;
    takt += dt * 1000; if (takt < MODI[modus].takt) return false; takt = 0;
    const n = Math.max(1, Math.round(wand.length * MODI[modus].anteil));
    for (let j = 0; j < n; j++) { const i = Math.random() * wand.length | 0; wand[i] = HEX[Math.random() * 16 | 0]; st[i] = staerke(); zelleMalen(i); }
    return true;
  }
  function wandMalen() {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over";
    if (basis) c.drawImage(basis, 0, 0); else { c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height); }
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    const v = c.createLinearGradient(0, 0, 0, H);
    const imChat = !!document.querySelector("#s-haupt.im-chat");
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
  function verdeckt() { return sichtbar("#mein-voll") || sichtbar("#voll") || sichtbar("#update-voll"); }
  function bild(t) {
    raf = 0; clearTimeout(naechstes); naechstes = 0;
    if (document.hidden || RM.matches) return;
    if (kameraLaeuft() || verdeckt()) { pause(); return; }
    const dt = Math.min(.5, Math.max(0, t - last) / 1000); last = t; now = t;
    const neu = wandWeiter(dt), chat = !!document.querySelector("#s-haupt.im-chat");
    if (neu || chat !== bild.chat || !bild.gemalt) { bild.chat = chat; bild.gemalt = true; wandMalen(); }
    naechstes = setTimeout(() => { naechstes = 0; raf = requestAnimationFrame(bild); }, Math.max(16, MODI[modus].takt - takt - 8));
  }
  let pauseUhr = 0, naechstes = 0;
  function pause() {
    clearTimeout(pauseUhr);
    pauseUhr = setTimeout(() => { if (!kameraLaeuft() && !verdeckt()) wecken(); else pause(); }, 700);
  }
  function wecken() {
    if (raf || document.hidden || RM.matches) return;
    if (kameraLaeuft() || verdeckt()) { pause(); return; }
    if (naechstes) { clearTimeout(naechstes); naechstes = 0; } else last = performance.now();
    raf = requestAnimationFrame(bild);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wecken(); });
  let groesseUhr = 0;
  window.addEventListener("resize", () => { clearTimeout(groesseUhr); groesseUhr = setTimeout(groesse, 120); });
  { let war = RM.matches; new MutationObserver(() => { if (RM.matches !== war) { war = RM.matches; wandMalen(); wecken(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); }
  if (window.MutationObserver) new MutationObserver(() => wecken()).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("click", wecken, true);
  { const h = document.getElementById("s-haupt"); if (h && window.MutationObserver) new MutationObserver(() => wecken()).observe(h, { attributes: true, attributeFilter: ["class"] }); }
  window.ok2Hintergrund = { wecken, neigen() { wecken(); } };
  groesse(); wecken();
  setInterval(() => { if (document.hidden || RM.matches) return; const h = document.documentElement.classList; h.add("neon-zuckt"); setTimeout(() => h.remove("neon-zuckt"), 500); }, 11000);
})();

(function () {
  "use strict";
  const REIHE = ["chats", "oeff", "kon"];
  const DOCK = { chats: "#d-chats", oeff: "#d-oeff", kon: "#d-kon" };
  const RAND = 30;
  const $ = (s) => document.querySelector(s);
  const sichtbar = (s) => { const e = $(s); return !!e && !e.classList.contains("weg"); };
  function jetzt() {
    let b;
    try { b = bereich; } catch (x) { return null; }
    if (REIHE.indexOf(b) < 0) return null;
    if (!sichtbar("#s-haupt") || sichtbar("#s-menue")) return null;
    if (sichtbar("#kamera-box") || sichtbar("#frage-schleier") || sichtbar("#druck-menue") || sichtbar("#druck-schleier") ||
        sichtbar("#mein-voll") || sichtbar("#voll") || sichtbar("#update-voll")) return null;
    if (b === "kon" && (sichtbar("#neu-kontakt-box") || sichtbar("#kon-auswahl-leiste"))) return null;
    try { if (typeof konAuswahl !== "undefined" && konAuswahl) return null; } catch (x) {   }
    try { if (typeof chatAuswahl !== "undefined" && chatAuswahl) return null; } catch (x) {   }
    if (sichtbar("#oeff-blatt") || sichtbar("#chat-blatt") || sichtbar("#gruppe-blatt") || sichtbar("#kf-schleier") || sichtbar("#neu-kontakt-box")) return null;
    return b;
  }
  const NICHT = "input, textarea, select, [contenteditable], .neu-knopf, .gruppe-knopf, .alle-weg-knopf, #dock, canvas";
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
  const $ = (s) => document.querySelector(s);
  const sichtbar = (s) => { const e = $(s); return !!e && !e.classList.contains("weg"); };
  const offen = () => sichtbar("#s-menue") && !sichtbar("#frage-schleier") && !sichtbar("#update-voll") && !sichtbar("#mein-voll") && !sichtbar("#voll") && !sichtbar("#kamera-box");
  let s = null;
  document.addEventListener("touchstart", (e) => {
    s = null;
    if (e.touches.length !== 1 || !offen()) return;
    if (e.target && e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    const t = e.touches[0]; s = { x: t.clientX, y: t.clientY, t: Date.now(), aus: false };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!s || s.aus) return; const t = e.touches[0]; if (!t) return;
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if ((Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) || e.touches.length > 1) s.aus = true;
  }, { passive: true });
  document.addEventListener("touchcancel", () => { s = null; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    const a = s; s = null; if (!a || a.aus || !offen()) return;
    if (true) return;
    const t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    const dx = t.clientX - a.x, dy = t.clientY - a.y, breit = window.innerWidth || 390;
    if (Date.now() - a.t > 900 || dx > -Math.max(70, breit * .2) || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const zu = $("#b-menue-zu"); if (!zu) return;
    if (window.ok2Hintergrund) window.ok2Hintergrund.neigen(-.3);
    zu.click();
  }, { passive: true });
})();

(function () {
  "use strict";
  const KOEPFE = ["#t-chats > h2.seiten-titel", "#t-oeff > h2.seiten-titel", "#kon-titel"];
  let basisPb = null;
  function setzen() {
    const sh = document.getElementById("s-haupt");
    if (document.hidden || !sh || sh.classList.contains("weg") || sh.classList.contains("im-chat")) return;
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
    for (const e of els) { const p = pb + "px", m = mr + "px"; if (e.style.paddingBottom !== p) e.style.paddingBottom = p; if (e.style.marginRight !== m) e.style.marginRight = m; }
  }
  setInterval(() => { if (!document.hidden) setzen(); }, 300);
  window.addEventListener("resize", setzen);
  document.addEventListener("click", () => setTimeout(setzen, 30), true);
})();

(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const KOEPFE = "#t-chats > h2.seiten-titel, #t-oeff > h2.seiten-titel, #kon-titel";
  const offline = () => { const t = $("#s-haupt .kopf-titel"); return !!(t && t.classList.contains("tagescode-tipp")); };
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (t.closest("#s-haupt .kopf-titel")) {
      e.stopPropagation(); e.preventDefault();
      menueOeffnen();
      return;
    }
    if (t.closest(KOEPFE) && offline()) {
      const f = $("#m-freischalten"); if (f && f.onclick) f.onclick();
    }
  }, true);
  setInterval(() => { const an = offline(); for (const k of document.querySelectorAll(KOEPFE)) k.classList.toggle("tagescode-kopf", an); }, 500);
})();

(function () {
  "use strict";
  function pruefen() {
    const n = document.querySelector("#t-chat .menue-kopf #chat-name");
    if (!n || n.offsetParent === null) return;
    const b = n.querySelector(".sx-bild"); if (!b) return;
    const zuviel = Math.ceil(b.scrollWidth - (n.clientWidth - (parseFloat(getComputedStyle(n).paddingLeft) || 0)) + 22);
    const an = zuviel > 24;
    n.classList.toggle("laeuft", an);
    if (an) { n.style.setProperty("--lauf", -zuviel + "px"); n.style.setProperty("--lauf-zeit", (5 + zuviel / 28).toFixed(1) + "s"); }
  }
  setInterval(() => { if (!document.hidden) pruefen(); }, 600);
  window.addEventListener("resize", pruefen);
})();

(function () {
  "use strict";
  const d = "M10 1.5L2 10l8 8.5";
  for (const id of ["b-chat-zu", "b-menue-zu"]) {
    const b = document.getElementById(id);
    if (!b || b.querySelector("svg.lichtlauf")) continue;
    b.insertAdjacentHTML("beforeend", '<svg class="lichtlauf" viewBox="0 0 12 20" aria-hidden="true"><defs><radialGradient id="hof-' + id + '"><stop offset="0" stop-color="#000" stop-opacity=".96"/><stop offset=".55" stop-color="#000" stop-opacity=".88"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle class="hof" cx="' + (id === "b-chat-zu" ? 9 : 6) + '" cy="10" r="' + (id === "b-chat-zu" ? 31 : 27) + '" fill="url(#hof-' + id + ')"/><path class="grund" d="' + d + '"/><path class="licht" d="' + d + '"/></svg>');
  }
})();

(function () {
  "use strict";
  const k = document.getElementById("b-chat-leeren");
  if (!k) return;
  function licht() {
    const svg = k.querySelector("svg"); if (!svg || svg.dataset.licht) return;
    svg.dataset.licht = "1"; svg.classList.add("lichtlauf-rad");
    for (const p of Array.from(svg.querySelectorAll("path, circle"))) {
      p.classList.add("grund");
      const q = p.cloneNode(false); q.setAttribute("class", "licht"); q.setAttribute("pathLength", "40"); q.setAttribute("aria-hidden", "true");
      svg.appendChild(q);
    }
  }
  licht();
  if (window.MutationObserver) new MutationObserver(licht).observe(k, { childList: true });
})();

(function () {
  "use strict";
  if (!document.getAnimations) return;
  const NAMEN = /^(tor-puls|name-puls$|name-gross$)/, SCHRITT = 83, SUCHEN = 1000;
  let liste = [], gesucht = 0;
  function lauf() {
    setTimeout(lauf, SCHRITT);
    if (document.hidden) return;
    const t = performance.now();
    try {
      if (t - gesucht > SUCHEN) {
        gesucht = t;
        const alt = new Map(liste.map((x) => [x.a, x])); liste = [];
        for (const a of document.getAnimations()) {
          if (!NAMEN.test(a.animationName || "")) continue;
          const da = alt.get(a); if (da) { liste.push(da); continue; }
          const start = a.currentTime || 0; a.pause(); liste.push({ a, ab: t - start });
        }
      }
      liste = liste.filter((x) => x.a.playState === "paused");
      for (const x of liste) x.a.currentTime = t - x.ab;
    } catch (e) {   }
  }
  lauf();
})();
