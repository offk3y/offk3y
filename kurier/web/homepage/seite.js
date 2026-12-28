(function () {
  "use strict";
  const $ = (s, w) => (w || document).querySelector(s);
  const $$ = (s, w) => Array.from((w || document).querySelectorAll(s));
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HAT = (sel) => !!document.querySelector(sel);
  let bestellFn = () => {}, korbZu = () => {};
  const sx = () => { try { window.strichschrift.neu(); } catch (x) {} sxEinpassen(); setTimeout(sxEinpassen, 150); setTimeout(sxEinpassen, 700); };
  function sxEinpassen() {
    document.querySelectorAll("main .sx, footer .sx").forEach((el) => {
      el.style.removeProperty("--sx-h");
      const w = Math.max(0, ...[...el.querySelectorAll(".sx-wort")].map((x) => x.getBoundingClientRect().width));
      if (!w) return;
      const p = el.parentElement, cs = getComputedStyle(p), frei = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (frei > 60 && w > frei) {
        const orig = getComputedStyle(el).getPropertyValue("--sx-h").trim() || "20px";
        el.style.setProperty("--sx-h", "calc(" + orig + " * " + (frei / w * .97).toFixed(3) + ")");
      }
    });
  }
  addEventListener("resize", () => { clearTimeout(sxEinpassen.u); sxEinpassen.u = setTimeout(sxEinpassen, 150); }); addEventListener("load", () => setTimeout(sxEinpassen, 100));
  const lies = (k, s) => { try { const v = localStorage.getItem(k); return v === null ? s : JSON.parse(v); } catch (x) { return s; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) {} };
  function pille(t) { const p = $("#pille"); p.textContent = t; p.classList.add("an"); clearTimeout(pille.u); pille.u = setTimeout(() => p.classList.remove("an"), 3200); }
  const HEX = "0123456789ABCDEF", SALAT = "QRK2BRvtEHdiuW7zQZmHbgSyQ4uhMOJ65ajNdAfLYaFW9f21C8";
  function canvasGroesse(c) {
    const d = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { w, h, d };
  }
  function sichtbar(el) { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && el.offsetParent !== null; }

  let seite = "start";
  function seiteZeigen(id) {
    seite = id;
    $$(".seite").forEach((s) => s.classList.toggle("an", s.dataset.seite === id));
    $$("#menue a").forEach((a) => a.setAttribute("aria-current", a.dataset.seite === id ? "page" : "false"));
    menue(false); window.scrollTo({ top: 0 });
    if (id === "bestellen") bestellFn();
    sx(); setTimeout(beobachten, 60);
  }
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("a[data-seite]");
    if (a) { ev.preventDefault(); geheZu(a.dataset.seite, a); }
    else if (ev.target.closest("a[data-oben]")) { ev.preventDefault(); window.scrollTo({ top: 0 }); }
  });
  const stellen = [];
  const zPfeil = document.createElement("button");
  zPfeil.type = "button"; zPfeil.className = "zurueck-pfeil weg"; zPfeil.setAttribute("aria-label", "Zurück"); zPfeil.title = "Zurück";
  zPfeil.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg>';
  document.body.appendChild(zPfeil);
  const zPfeilZeigen = () => zPfeil.classList.toggle("weg", !stellen.length);
  const verlauf = (art, nr, ziel) => { try { history[art]({ okz: nr, seite: ziel }, "", "#" + ziel); } catch (x) {   } };
  function zurueck() { if (!stellen.length) return; try { history.back(); } catch (x) { stelleZeigen(stellen.pop()); } }
  function stelleZeigen(st) {
    seiteZeigen(st.seite); zPfeilZeigen();
    const hin = () => window.scrollTo(0, st.y);
    requestAnimationFrame(() => requestAnimationFrame(hin)); setTimeout(hin, 160);
  }
  function geheZu(ziel, a) {
    if (a && a.hasAttribute("data-zurueck") && stellen.length && stellen[stellen.length - 1].seite === ziel) { zurueck(); return; }
    if (ziel === seite) { seiteZeigen(ziel); return; }
    stellen.push({ seite, y: Math.round(scrollY) });
    seiteZeigen(ziel); verlauf("pushState", stellen.length, ziel); zPfeilZeigen();
  }
  zPfeil.onclick = zurueck;
  addEventListener("popstate", (ev) => {
    const st = ev.state;
    if (st && typeof st.okz === "number" && st.okz < stellen.length) { const z = stellen[st.okz]; stellen.length = st.okz; stelleZeigen(z); return; }
    const h = (location.hash || "").slice(1);
    if (/^[a-z]+$/.test(h) && HAT('.seite[data-seite="' + h + '"]') && h !== seite) seiteZeigen(h);
  });
  function menue(auf) {
    document.body.classList.toggle("menue-offen", auf);
    $("#menue-knopf").setAttribute("aria-expanded", String(auf));
    $("#menue-knopf").setAttribute("aria-label", auf ? "Menü schließen" : "Menü öffnen");
    $$("#menue a").forEach((a, i) => { a.style.transitionDelay = auf ? (60 + i * 45) + "ms" : "0ms"; });
    pfeilPruefen();
  }
  $("#menue-knopf").onclick = () => menue(!document.body.classList.contains("menue-offen"));
  const FENSTER = "#menue, #korb, #menge-fenster .mf-box, #produkt-fenster .pf-rahmen";
  const fensterOffen = () => document.body.classList.contains("menue-offen") || document.body.classList.contains("korb-offen") || document.body.classList.contains("fenster-offen");
  let fy = 0;
  document.addEventListener("touchstart", (ev) => { if (ev.touches.length === 1) fy = ev.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchmove", (ev) => {
    if (!fensterOffen() || !ev.cancelable) return;
    const y = ev.touches[0] ? ev.touches[0].clientY : fy, dy = y - fy; fy = y;
    let el = ev.target && ev.target.closest ? ev.target : null, darf = false;
    const huelle = el && el.closest(FENSTER);
    while (el && huelle && huelle.contains(el)) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        const oben = el.scrollTop <= 0, unten = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        darf = !((dy > 0 && oben) || (dy < 0 && unten)); break;
      }
      el = el.parentElement;
    }
    if (!darf) ev.preventDefault();
  }, { passive: false });
  document.addEventListener("pointerdown", (ev) => {
    if (document.body.classList.contains("menue-offen") && !ev.target.closest("#menue, #menue-knopf")) menue(false);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { menue(false); korbZu(); const mf = $("#menge-fenster"); if (mf) mf.classList.remove("an"); document.body.classList.remove("fenster-offen"); } });

  const rc = $("#regen"), rx = rc.getContext("2d"), ZW = 11, ZH = 14, LEER = .07, ZSCHRIFT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  const zw = { cols: 0, z: [], st: [], w: 0, h: 0 }; let zTakt = 0;
  const zStaerke = () => (Math.random() < LEER ? 0 : .3 + Math.random() * 1.5);
  function zZelle(i) {
    const x = (i % zw.cols) * ZW, y = Math.floor(i / zw.cols) * ZH, al = Math.min(.42, .15 * zw.st[i]);
    rx.fillStyle = "#000"; rx.fillRect(x, y, ZW, ZH);
    if (al >= .012) { rx.fillStyle = "rgba(60,196,245," + al.toFixed(3) + ")"; rx.fillText(zw.z[i], x, y); }
  }
  function zBauen() {
    const w = Math.ceil(document.documentElement.clientWidth || innerWidth) + 2, h = Math.max(innerHeight, (screen && screen.height) || 0);
    if (w === zw.w && h <= zw.h) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    zw.w = w; zw.h = h; rc.width = Math.round(w * d); rc.height = Math.round(h * d); rc.style.width = w + "px"; rc.style.height = h + "px";
    rx.setTransform(d, 0, 0, d, 0, 0); rx.fillStyle = "#000"; rx.fillRect(0, 0, w, h);
    rx.font = "10px " + ZSCHRIFT; rx.textAlign = "left"; rx.textBaseline = "top";
    zw.cols = Math.ceil(w / ZW) + 1; const n = zw.cols * (Math.ceil(h / ZH) + 1); zw.z = []; zw.st = [];
    for (let i = 0; i < n; i++) { zw.z.push(HEX[Math.random() * 16 | 0]); zw.st.push(zStaerke()); zZelle(i); }
  }
  function zWeiter(ms) {
    requestAnimationFrame(zWeiter);
    if (document.hidden || ruhig || ms - zTakt < 160) return;
    zTakt = ms;
    const n = Math.max(1, Math.round(zw.z.length * .025));
    for (let j = 0; j < n; j++) { const i = Math.random() * zw.z.length | 0; zw.z[i] = HEX[Math.random() * 16 | 0]; zw.st[i] = zStaerke(); zZelle(i); }
  }
  zBauen(); addEventListener("resize", () => { clearTimeout(zBauen.u); zBauen.u = setTimeout(zBauen, 150); });
  requestAnimationFrame(zWeiter);

  if (HAT("#sb-siegel")) {
  const sc = $("#strecke"), sx2 = sc.getContext("2d"), sf = $("#strecke-feld"), sw = $("#sb-welt"), sgc = $("#sb-siegel"), sg = sgc.getContext("2d");
  const glanz = $$(".sb-glanz", sf), schirme = $$(".sb-schirm", sf);
  let szeneAb = 0;
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const NM = 23, MOD = []; { let sd = 5; const z = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < NM; y++) for (let x = 0; x < NM; x++) { const dd = Math.hypot(x - (NM - 1) / 2, y - (NM - 1) / 2); if (dd < 3.4) continue; MOD.push({ x, y, an: z() < .5 }); } }
  let siegelBild = -1;
  function siegelMalen(frame) {
    if (frame === siegelBild) return; siegelBild = frame;
    const g = sg; g.setTransform(.4, 0, 0, .4, 0, 0); g.clearRect(0, 0, 1140, 1140);
    const m = 1140 / NM, hell = .74, farbe = "#e9b14c"; let sd = 9 + frame * 31; const z = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.shadowColor = farbe; g.shadowBlur = 22 * hell; g.fillStyle = farbe; g.globalAlpha = hell; const q = m * .82;
    for (const p of MOD) { if (!(frame ? z() < .5 : p.an)) continue; rr(g, p.x * m + (m - q) / 2, p.y * m + (m - q) / 2, q, q, q * .28); g.fill(); }
    g.shadowBlur = 30 * hell; g.strokeStyle = farbe; g.lineWidth = 16; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.arc(570, 570, 150, 0, 6.283); g.stroke();
    g.beginPath(); g.moveTo(520, 560); g.lineTo(520, 520); g.arc(570, 520, 50, Math.PI, 0); g.lineTo(620, 560); g.stroke();
    rr(g, 500, 560, 140, 100, 12); g.stroke();
    g.beginPath(); g.moveTo(570, 595); g.lineTo(570, 625); g.stroke(); g.globalAlpha = 1;
  }
  function strecke(ms) {
    requestAnimationFrame(strecke);
    if (document.hidden || seite !== "start" || sf.classList.contains("unscharf") || !sichtbar(sc)) return;
    if (!szeneAb) szeneAb = ms;
    const t = ruhig ? 2 : (ms - szeneAb) / 1000;
    const ry = 2 + 2.6 * Math.sin(t * .23), rxx = 3.5 + .6 * Math.sin(t * .17);
    sw.style.transform = "rotateX(" + rxx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
    glanz.forEach((e, k) => { const w = (ry + (k ? -12 : 12)) * 9 + Math.sin(t * .45 + k * 4.2) * 70 + (k ? 25 : -25); e.style.transform = "translateX(" + (w * .2392).toFixed(1) + "%)"; });
    siegelMalen(ruhig ? 0 : 1 + Math.floor(t * 7.5)); sgc.style.opacity = ruhig ? .9 : (.75 + .25 * Math.sin(t * 22)).toFixed(3);
    const { w, h, d } = canvasGroesse(sc); sx2.setTransform(1, 0, 0, 1, 0, 0); sx2.clearRect(0, 0, w, h);
    const C = sc.getBoundingClientRect(), A = schirme[0].getBoundingClientRect(), B = schirme[1].getBoundingClientRect();
    const ax = (A.left + A.width / 2 - C.left) * d, ay = (A.top + A.height * .48 - C.top) * d, bx = (B.left + B.width / 2 - C.left) * d, by = (B.top + B.height * .48 - C.top) * d;
    const ma = A.height * d / 205, a0 = Math.min(1, t / .8);
    for (let k = 0; k < 9; k++) {
      const s = (t * .9 + k / 9) % 1, rueck = k % 3 === 2, p = rueck ? 1 - s : s;
      const x = ax + (bx - ax) * p, y = ay + (by - ay) * p + Math.sin(k * 2.1 + t) * 22 * ma, g = 13 * ma * (1 - .4 * Math.abs(p - .5) * 2);
      sx2.save(); sx2.translate(x, y); sx2.globalAlpha = a0 * Math.sin(s * Math.PI); sx2.shadowBlur = 16 * ma; sx2.shadowColor = rueck ? "#3cc4f5" : "#f2b53a";
      sx2.strokeStyle = rueck ? "#9fe6ff" : "#ffd58a"; sx2.lineWidth = 1.1 * ma; sx2.strokeRect(-g, -g, 2 * g, 2 * g);
      let sd = 3 + k * 17 + Math.floor(t * 6); const z = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      sx2.fillStyle = rueck ? "#9fe6ff" : "#ffd58a"; const m = 2 * g / 6;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (z() < .45) sx2.fillRect(-g + i * m + m * .18, -g + j * m + m * .18, m * .64, m * .64);
      sx2.restore();
    }
  }
  requestAnimationFrame(strecke);
  }

  if (HAT("#kette-canvas")) {
  const kc = $("#kette-canvas"), kx = kc.getContext("2d");
  function kette(ms) {
    requestAnimationFrame(kette);
    if (document.hidden || seite !== "start" || kc.parentNode.classList.contains("unscharf") || !sichtbar(kc)) return;
    const { w, h, d } = canvasGroesse(kc); kx.clearRect(0, 0, w, h);
    const C = kc.getBoundingClientRect(), pkt = $$(".knoten .ring", $("#kette")).map((r) => { const b = r.getBoundingClientRect(); return { x: (b.left + b.width / 2 - C.left) * d, y: (b.top + b.height / 2 - C.top) * d }; });
    kx.strokeStyle = "rgba(60,196,245,.18)"; kx.lineWidth = d; kx.setLineDash([3 * d, 6 * d]);
    for (let i = 0; i < 3; i++) { kx.beginPath(); kx.moveTo(pkt[i].x, pkt[i].y); kx.lineTo(pkt[i + 1].x, pkt[i + 1].y); kx.stroke(); }
    kx.setLineDash([]);
    for (const [p, q] of [[pkt[0], pkt[1]], [pkt[3], pkt[2]]]) {
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, hh = 44 * d, bw = 9 * d, z = 6 * d;
      kx.save(); kx.fillStyle = "rgba(2,5,9,.96)"; kx.fillRect(mx - bw / 2, my - hh, bw, 2 * hh);
      kx.lineWidth = d; kx.strokeStyle = "rgba(230,249,255,.16)";
      for (let yy = my - hh + z, r = 0; yy < my + hh; yy += z, r++) {
        kx.beginPath(); kx.moveTo(mx - bw / 2, yy); kx.lineTo(mx + bw / 2, yy); kx.stroke();
        const jx = mx + (r % 2 ? -bw / 4 : bw / 4); kx.beginPath(); kx.moveTo(jx, yy - z); kx.lineTo(jx, yy); kx.stroke();
      }
      kx.shadowBlur = 8 * d; const lx = p.x < q.x ? mx - bw / 2 : mx + bw / 2, rx = p.x < q.x ? mx + bw / 2 : mx - bw / 2;
      kx.shadowColor = "#cf9d44"; kx.strokeStyle = "rgba(236,201,131,.7)"; kx.beginPath(); kx.moveTo(lx, my - hh); kx.lineTo(lx, my + hh); kx.stroke();
      kx.shadowColor = "#3cc4f5"; kx.strokeStyle = "rgba(159,230,255,.7)"; kx.beginPath(); kx.moveTo(rx, my - hh); kx.lineTo(rx, my + hh); kx.stroke();
      kx.shadowBlur = 6 * d; kx.font = "500 " + (7.5 * d) + "px ui-monospace, Menlo, Consolas, monospace"; kx.textAlign = "center"; kx.textBaseline = "middle";
      for (const [x0, wort, farbe, schatten] of [[lx + (lx < rx ? -7 : 7) * d, "O F F L I N E", "rgba(236,201,131,.85)", "#cf9d44"], [rx + (lx < rx ? 7 : -7) * d, "O N L I N E", "rgba(159,230,255,.85)", "#3cc4f5"]]) {
        kx.save(); kx.translate(x0, my); kx.rotate(-Math.PI / 2); kx.fillStyle = farbe; kx.shadowColor = schatten; kx.fillText(wort, 0, 0); kx.restore();
      }
      kx.restore();
    }
    const t = ruhig ? .5 : (ms / 3600) % 1, seg = Math.min(2, Math.floor(t * 3)), u = t * 3 - seg, a = pkt[seg], b = pkt[seg + 1];
    for (let k = 0; k < 6; k++) {
      const uu = Math.max(0, u - k * .04), x = a.x + (b.x - a.x) * uu, y = a.y + (b.y - a.y) * uu;
      kx.save(); kx.shadowBlur = 14 * d; kx.shadowColor = seg === 1 ? "#3cc4f5" : "#e8b830"; kx.fillStyle = seg === 1 ? "rgba(159,230,255," + (1 - k * .16) + ")" : "rgba(255,217,119," + (1 - k * .16) + ")";
      kx.fillRect(x - 3 * d, y - 3 * d, 6 * d, 6 * d); kx.restore();
    }
  }
  requestAnimationFrame(kette);
  }

  function textKnoten(el) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentNode.closest(".sx-bild, .sx-text") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }); const l = []; let n; while ((n = w.nextNode())) l.push(n); return l; }
  const SX_GLEICH = {};
  function entsalzen(el) {
    if (ruhig) return;
    const istSx = el.classList.contains("sx");
    if (istSx) {
      const ziel = el.dataset.ziel || (el.dataset.ziel = (el.querySelector(".sx-text") || el).textContent.trim());
      const dauer = 16 + ziel.length;
      const breit = window.SX_BREITE || (() => 0), KANDIDATEN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      const gleich = (c) => { const b = breit(c); if (!b) return c; const g = SX_GLEICH[b] || (SX_GLEICH[b] = [...KANDIDATEN].filter((x) => breit(x) === b)); return g.length ? g[Math.floor(Math.random() * g.length)] : c; };
      el.style.height = el.offsetHeight + "px";
      let t = 0, u = 0;
      const schritt = () => {
        t++;
        const fertig = Math.max(0, Math.floor((t - 6) * ziel.length / (dauer - 6)));
        let s = ""; for (let i = 0; i < ziel.length; i++) s += i < fertig || ziel[i] === " " ? ziel[i] : gleich(ziel[i]);
        const h = el.querySelector(".sx-text"); if (h) h.textContent = s; else el.textContent = s;
        if (t >= dauer) { clearInterval(u); if (h) h.textContent = ziel; else el.textContent = ziel; el.style.height = ""; }
      };
      schritt(); u = setInterval(schritt, 45);
      return;
    }
    const knoten = textKnoten(el).map((n) => ({ n, ziel: n.__ziel || (n.__ziel = n.textContent), w: document.createElement("span") }));
    knoten.forEach((k) => { if (k.n.parentNode) k.n.parentNode.replaceChild(k.w, k.n); });
    const esc = (z) => z === "&" ? "&amp;" : z === "<" ? "&lt;" : z === ">" ? "&gt;" : z;
    const gesamt = knoten.reduce((s, k) => s + k.ziel.length, 0), schritte = 26;
    let t = 0, u = 0;
    const schritt = () => {
      t++;
      let pos = 0; const fertig = Math.max(0, (t - 5) / (schritte - 5)) * gesamt;
      for (const k of knoten) {
        let s = "";
        for (let i = 0; i < k.ziel.length; i++, pos++) { const z = k.ziel[i]; s += pos < fertig || /\s/.test(z) ? esc(z) : '<span class="sz">' + esc(z) + "<i>" + SALAT[Math.floor(Math.random() * SALAT.length)] + "</i></span>"; }
        k.w.innerHTML = s;
      }
      if (t >= schritte) { clearInterval(u); for (const k of knoten) { k.n.textContent = k.ziel; if (k.w.parentNode) k.w.parentNode.replaceChild(k.n, k.w); } }
    };
    schritt(); u = setInterval(schritt, 40);
  }
  let io = null;
  const GRAFIK_PX = 190;
  const genug = (e) => e.intersectionRatio >= .88 || e.intersectionRect.height >= Math.min(e.boundingClientRect.height * .88, GRAFIK_PX);
  const texte = [];
  const zufall = () => SALAT[Math.floor(Math.random() * SALAT.length)];
  function textVorbereiten(el) {
    if (el.classList.contains("sx")) {
      const h = el.querySelector(".sx-text") || el, ziel = el.dataset.ziel || (el.dataset.ziel = h.textContent.trim());
      const t = { el, sx: true, ziel, offen: [...ziel].map((c) => c === " "), aktiv: new Set() };
      sxMalen(t); texte.push(t); return;
    }
    const zeichen = [];
    for (const n of textKnoten(el)) {
      const frag = document.createDocumentFragment();
      for (const c of n.textContent) {
        if (!c.trim()) { frag.appendChild(document.createTextNode(c)); continue; }
        const sp = document.createElement("span"); sp.className = "sz ruht"; sp.textContent = c;
        const i = document.createElement("i"); i.textContent = zufall(); sp.appendChild(i);
        frag.appendChild(sp); zeichen.push(sp);
      }
      n.parentNode.replaceChild(frag, n);
    }
    texte.push({ el, sx: false, zeichen });
  }
  function sxGleich(c) { const breit = window.SX_BREITE || (() => 0), b = breit(c); if (!b) return c;
    const g = SX_GLEICH[b] || (SX_GLEICH[b] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].filter((x) => breit(x) === b)); return g.length ? g[Math.floor(Math.random() * g.length)] : c; }
  function sxMalen(t) {
    const h = t.el.querySelector(".sx-text") || t.el, z = [...t.ziel];
    if (!t.ruhe) t.ruhe = z.map((c) => sxGleich(c));
    const neu = z.map((c, i) => (t.offen[i] ? c : t.aktiv.has(i) ? sxGleich(c) : t.ruhe[i])).join("");
    if (h.textContent !== neu) h.textContent = neu;
  }
  function zeilenVon(t) {
    const z = [];
    if (t.sx) {
      const woerter = [...t.el.querySelectorAll(".sx-wort")], zeichen = [...t.ziel];
      const start = []; let p = 0; zeichen.forEach((c, i) => { if (c !== " " && (i === 0 || zeichen[i - 1] === " ")) start.push(i); });
      if (!woerter.length || woerter.length !== start.length) { const r = t.el.getBoundingClientRect(); return [{ idx: zeichen.map((c, i) => i), unten: r.bottom, h: Math.min(r.height, 60) }]; }
      woerter.forEach((w, k) => {
        const r = w.getBoundingClientRect(), von = start[k], bis = k + 1 < start.length ? start[k + 1] : zeichen.length;
        let zl = z.find((x) => Math.abs(x.top - r.top) < r.height / 2);
        if (!zl) { zl = { top: r.top, unten: r.bottom, h: r.height, idx: [] }; z.push(zl); }
        zl.unten = Math.max(zl.unten, r.bottom);
        for (let i = von; i < bis; i++) zl.idx.push(i);
      });
      return z.sort((x, y) => x.top - y.top);
    }
    for (const sp of t.zeichen) {
      if (!sp.isConnected || !sp.classList.contains("ruht")) continue;
      const r = sp.getBoundingClientRect();
      let zl = z.find((x) => Math.abs(x.top - r.top) < r.height / 2);
      if (!zl) { zl = { top: r.top, unten: r.bottom, h: r.height, teile: [] }; z.push(zl); }
      zl.unten = Math.max(zl.unten, r.bottom); zl.teile.push(sp);
    }
    return z.sort((x, y) => x.top - y.top);
  }
  function zeileAuf(t, zl, verz) {
    const n = t.sx ? zl.idx.length : zl.teile.length, schritt = Math.max(28, Math.min(60, 1500 / Math.max(1, n)));
    if (t.sx) {
      zl.idx.forEach((i, k) => { if (t.offen[i]) return; t.aktiv.add(i); setTimeout(() => { t.offen[i] = true; t.aktiv.delete(i); sxMalen(t); }, verz + 380 + k * schritt); });
      return;
    }
    zl.teile.forEach((sp, k) => {
      sp.classList.remove("ruht"); sp.classList.add("aktiv");
      setTimeout(() => { sp.classList.remove("sz", "aktiv"); const i = sp.querySelector("i"); if (i) i.remove(); }, verz + 380 + k * schritt);
    });
  }
  let flackern = 0;
  function flackernLauf() {
    let noch = false;
    for (const t of texte) {
      if (t.sx) { if (t.aktiv.size && t.el.isConnected) { noch = true; sxMalen(t); } continue; }
      for (const sp of t.zeichen) if (sp.classList.contains("aktiv")) { noch = true; const i = sp.firstElementChild; if (i) i.textContent = zufall(); }
    }
    flackern = noch ? setTimeout(flackernLauf, 55) : 0;
  }
  let pruefPlan = 0;
  const ZEILEN_DARUNTER = 3.5;
  function zeilenPruefen() {
    pruefPlan = 0;
    if (ruhig) return;
    const grenze = innerHeight;
    let verz = 0;
    for (const t of texte) {
      if (t.fertig || !t.el.isConnected || !t.el.offsetParent) continue;
      const zeilen = zeilenVon(t);
      let offen = 0;
      for (const zl of zeilen) {
        const schon = t.sx ? zl.idx.every((i) => t.offen[i] || t.aktiv.has(i)) : !zl.teile.length;
        if (schon) continue;
        if (zl.unten <= grenze - zl.h * ZEILEN_DARUNTER) { zeileAuf(t, zl, verz); verz += 220; } else offen++;
      }
      if (!offen && (t.sx ? t.offen.every(Boolean) || t.aktiv.size : t.zeichen.every((sp) => !sp.classList.contains("ruht")))) t.fertig = true;
    }
    if (verz && !flackern) flackern = setTimeout(flackernLauf, 55);
  }
  const pruefen = () => { if (!pruefPlan) pruefPlan = requestAnimationFrame(zeilenPruefen); pfeilPruefen(); };
  addEventListener("scroll", pruefen, { passive: true }); addEventListener("resize", pruefen);
  document.addEventListener("toggle", pruefen, true);
  document.addEventListener("click", (e) => {
    const k = e.target.closest && e.target.closest(".zl-mehr"); if (!k) return;
    const sp = k.closest(".zl-kurz");
    if (!sp.classList.contains("offen")) sp.dataset.y = String(window.scrollY);
    const auf = sp.classList.toggle("offen");
    k.setAttribute("aria-expanded", auf ? "true" : "false");
    if (!auf && sp.dataset.y) window.scrollTo(0, +sp.dataset.y);
    pruefen();
  });
  let pfeilFertig = false;
  function pfeilPruefen() {
    const p = $("#weiter-pfeil"); if (!p) return;
    const unten = scrollY + innerHeight >= document.documentElement.scrollHeight - 40;
    if (unten) pfeilFertig = true;
    p.classList.toggle("weg", pfeilFertig || document.body.classList.contains("menue-offen") || document.body.classList.contains("korb-offen"));
  }
  function beobachten() {
    pfeilFertig = false; setTimeout(pfeilPruefen, 300);
    if (ruhig || !window.IntersectionObserver) return;
    if (!io) io = new IntersectionObserver((l) => l.forEach((e) => {
      if (!e.isIntersecting || !genug(e)) return;
      const el = e.target; io.unobserve(el);
      el.classList.add("schaerfer"); el.classList.remove("unscharf");
      setTimeout(() => el.classList.remove("schaerfer"), 2500);
    }), { threshold: [0, .2, .4, .6, .8, .85, .88, .9, .95, 1] });
    $$(".seite.an .scan, .seite.an [data-einblenden]").forEach((el) => {
      if (el.dataset.gesehen) return;
      el.dataset.gesehen = "1"; el.classList.add("unscharf");
      if (el.matches("#install-inhalt .android-maske, .tor-teil .android-maske")) {
        setTimeout(() => { el.classList.add("schaerfer"); el.classList.remove("unscharf"); setTimeout(() => el.classList.remove("schaerfer"), 2500); }, 120);
        return;
      }
      io.observe(el);
    });
    $$(".seite.an [data-salat]").forEach((el) => {
      if (el.classList.contains("slogan") || el.dataset.gesehen) return;
      el.dataset.gesehen = "1"; textVorbereiten(el);
    });
    setTimeout(zeilenPruefen, 80);
  }

  if (HAT("#weg")) {
    const weg = $("#weg"), brief = $("#w-brief"), S = JSON.parse($("#w-daten").textContent), punkte = $("#w-punkte");
    let i = 0, uhr = 0, selbst = false;
    S.forEach((_, k) => { const p = document.createElement("i"); p.onclick = () => { selbst = true; zeige(k); }; punkte.appendChild(p); });
    function zeige(n) {
      i = (n + S.length) % S.length; const s = S[i], ziel = weg.querySelector('.w-knoten[data-k="' + s.k + '"] .w-ring');
      const W = weg.getBoundingClientRect(), R = ziel.getBoundingClientRect();
      if (!W.width) { clearTimeout(uhr); uhr = setTimeout(() => zeige(i), 500); return; }
      brief.style.left = (R.left + R.width / 2 - W.left) + "px"; brief.style.top = (R.top - W.top - 6) + "px";
      brief.classList.toggle("u1", s.u === "1"); brief.classList.toggle("u2", s.u === "2");
      weg.querySelectorAll(".w-knoten").forEach((k) => k.classList.toggle("an", k.dataset.k === s.k));
      $("#w-nr").textContent = String(i + 1).padStart(2, "0"); $("#w-titel").textContent = window.uebersetzen && window.SPRACHE && window.SPRACHE !== "de" ? window.uebersetzen(s.t) : s.t;
      $("#w-text").textContent = window.uebersetzen && window.SPRACHE && window.SPRACHE !== "de" ? window.uebersetzen(s.x) : s.x;
      punkte.querySelectorAll("i").forEach((p, k) => p.classList.toggle("an", k === i));
      clearTimeout(uhr); if (!selbst && !ruhig) uhr = setTimeout(() => { if (seite === "sicher" && sichtbar(weg)) zeige(i + 1); else zeige(i); }, 4800);
    }
    $("#w-weiter").onclick = () => { selbst = true; zeige(i + 1); };
    $("#w-zurueck").onclick = () => { selbst = true; zeige(i - 1); };
    addEventListener("resize", () => zeige(i));
    document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[data-seite="sicher"]'); if (a) setTimeout(() => zeige(i), 120); });
    if (location.hash === "#sicher") setTimeout(() => zeige(0), 300); else setTimeout(() => zeige(0), 300);
  }

  {
    const FILM = "/film/v5/"    , gross = $("#spot-gross"), v = $("#sg-video");
    const laden = document.createElement("span"); laden.className = "sg-laden"; laden.setAttribute("aria-live", "polite"); laden.innerHTML = "<i></i><b>Film lädt …</b>";
    gross.querySelector(".sh-handy").appendChild(laden);
    const ladenAn = (an) => gross.classList.toggle("laedt", an);
    v.addEventListener("playing", () => ladenAn(false));
    v.addEventListener("waiting", () => { if (gross.classList.contains("an")) ladenAn(true); });
    v.addEventListener("error", () => ladenAn(false));
    const zu = () => { v.pause(); ladenAn(false); gross.classList.remove("an"); document.body.classList.remove("fenster-offen"); };
    $$(".spot-handy").forEach((b) => b.onclick = () => {
      const n = b.dataset.spot;
      v.innerHTML = '<source src="' + FILM + "spot" + n + '.webm" type=\'video/webm; codecs="av01.0.08M.08, opus"\'>' +
        '<source src="' + FILM + "spot" + n + '_hevc.mp4" type=\'video/mp4; codecs="hvc1.1.6.L120.90, mp4a.40.2"\'>' +
        '<source src="' + FILM + "spot" + n + '.mp4" type="video/mp4">';
      ladenAn(true); v.load(); gross.classList.toggle("gold", n === "2"); gross.classList.add("an");
      v.play().catch(() => ladenAn(false));
    });
    $("#sg-zu").onclick = zu;
    gross.addEventListener("click", (e) => { if (e.target === gross) zu(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && gross.classList.contains("an")) zu(); });
  }

  document.querySelectorAll(".s3-karte").forEach((k) => {
    const zeig = (t) => { k.querySelectorAll(".s3-tabs button").forEach((b) => b.classList.toggle("an", b.dataset.t === t)); k.querySelector(".s3-l").hidden = t !== "l"; k.querySelector(".s3-p").hidden = t !== "p"; };
    k.querySelectorAll(".s3-tabs button").forEach((b) => { b.onclick = () => zeig(b.dataset.t); });
    let offen = false; const m = k.querySelector(".s3-mehr");
    const setz = () => { k.classList.toggle("offen", offen); m.textContent = offen ? "Weniger ▴" : "Mehr zeigen ▾"; };
    m.onclick = () => { offen = !offen; setz(); }; setz();
  });

  (function linseBauen() {
    const svg = $("#optik-linse"); if (!svg) return;
    const ns = "http://www.w3.org/2000/svg", el = (n, a, p) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; };
    const defs = el("defs", {});
    const glas = el("radialGradient", { id: "linse-glas", cx: "42%", cy: "38%", r: "70%" }, defs);
    el("stop", { offset: "0", "stop-color": "#101c26" }, glas); el("stop", { offset: ".55", "stop-color": "#060b11" }, glas); el("stop", { offset: "1", "stop-color": "#020408" }, glas);
    const praeg = (r, breit) => {
      el("circle", { cx: 201.6, cy: 201.6, r, fill: "none", stroke: "rgba(0,0,0,.85)", "stroke-width": breit + 1.2 });
      el("circle", { cx: 199.2, cy: 199.2, r, fill: "none", stroke: "rgba(230,249,255,.07)", "stroke-width": breit });
    };
    el("circle", { cx: 200, cy: 200, r: 192, fill: "#05080c" });
    praeg(192, 1.2); praeg(176, 1);
    for (let k = 0; k < 96; k++) { const w = k / 96 * Math.PI * 2, c = Math.cos(w), sn = Math.sin(w);
      el("line", { x1: 200 + c * 178, y1: 200 + sn * 178, x2: 200 + c * 190, y2: 200 + sn * 190, stroke: k % 2 ? "rgba(0,0,0,.7)" : "rgba(230,249,255,.05)", "stroke-width": 1.4 }); }
    el("circle", { cx: 200, cy: 200, r: 158, fill: "#04070b" }); praeg(158, 1); praeg(136, 1.4);
    const bogen = el("path", { id: "linse-schrift", d: "M200 52a148 148 0 1 1-.1 0", fill: "none" }, defs);
    const tx = el("text", { "font-family": "ui-monospace, Menlo, Consolas, monospace", "font-size": 9, "letter-spacing": 3.2, fill: "rgba(207,157,68,.16)" });
    const tp = el("textPath", { href: "#linse-schrift" }, tx); tp.textContent = "OFFK3Y OPTIK · 1:1.8 · f = 26 mm · NIE IM NETZ · ";
    el("circle", { cx: 200, cy: 200, r: 118, fill: "url(#linse-glas)" }); praeg(118, 1.2); praeg(96, .8);
    for (let k = 0; k < 7; k++) { const w = k / 7 * Math.PI * 2, w2 = w + Math.PI * 2 / 7;
      el("line", { x1: 200 + Math.cos(w) * 46, y1: 200 + Math.sin(w) * 46, x2: 200 + Math.cos(w2 + .5) * 90, y2: 200 + Math.sin(w2 + .5) * 90, stroke: "rgba(230,249,255,.035)", "stroke-width": 1 }); }
    el("circle", { cx: 200, cy: 200, r: 34, fill: "#010205" }); praeg(34, .8);
    el("path", { d: "M138 150a78 78 0 0 1 70-46", fill: "none", stroke: "rgba(159,230,255,.07)", "stroke-width": 7, "stroke-linecap": "round" });
    el("circle", { cx: 236, cy: 236, r: 9, fill: "rgba(207,157,68,.05)" });
  })();

  const ONION_ADRESSE = "offk3sj2hhi7ptdfjopncmmatq25hz7oh7rao2xberbdydxerjt3bvqd.onion";
  const ua = navigator.userAgent || "", istAndroid = /Android/i.test(ua), istIphone = /iPhone|iPad|iPod/i.test(ua);
  function qrMalen(c) {
    if (typeof qrcode !== "function") return;
    const q = qrcode(0, "M"); q.addData("https://offk3y.github.io/app/");     q.make();
    const n = q.getModuleCount(), x = c.getContext("2d"); c.width = c.height = n;
    x.fillStyle = "#fff"; x.fillRect(0, 0, n, n); x.fillStyle = "#000";
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(j, i, 1, 1);
  }
  function installZeigen(sys) {
    $$(".reiter button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.sys === sys)));
    const teilen = '<svg viewBox="0 0 16 16"><path d="M8 2v8M5 5l3-3 3 3M4 7H3v7h10V7h-1"/></svg>';
    const fremd = '" target="_blank" rel="noopener noreferrer">';
    const KOPIE = (u) => '<button type="button" class="kopie-knopf" data-kopie="' + u + '" aria-label="Kopieren" title="Kopieren"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5"/></svg></button>';
    const onionZeile = (pfad, titel) => ONION_ADRESSE ? '<div class="fo-zeile"><a href="http://' + ONION_ADRESSE + pfad + '" rel="noopener" data-kopie="http://' + ONION_ADRESSE + pfad + '">' + (titel ? '<b>' + titel + '</b>' : '') + '<code>http://' + ONION_ADRESSE + pfad + '</code></a>' + KOPIE("http://" + ONION_ADRESSE + pfad) + '</div>' : '';
    const HS_SYMBOL = '<span class="hs-symbol" aria-hidden="true"><img src="/homepage/notizen-symbol.png" alt=""><small>Notizen</small></span>';
    const klapp = (titel, inhalt) => '<details class="klapp"><summary>' + titel + '<i aria-hidden="true"></i></summary><div class="klapp-inhalt">' + inhalt + '</div></details>';
    const imTor = /\.onion$/.test(location.hostname);
    const torBrowser = imTor ? "" : klapp("Tor Browser – für unsere Onion-Adressen", '<p>Onion-Adressen öffnen sich nur im Tor Browser.</p><span class="knoepfe-reihe">' +
      (sys === "iphone" ? '<a class="knopf" href="https://apps.apple.com/app/onion-browser/id519296448' + fremd + 'Onion Browser im App Store</a>'
        : '<a class="knopf" href="https://play.google.com/store/apps/details?id=org.torproject.torbrowser' + fremd + 'Tor Browser im Play Store</a>') +
      '<a class="knopf" href="https://www.torproject.org/download/' + fremd + 'torproject.org</a></span>');
    const qr = '<div class="qr-feld scan"><canvas id="qr-install" aria-label="QR-Code zur Installationsseite"></canvas><small>Am Laptop? Mit der Handy-Kamera<br>scannen und dort weitermachen.</small></div>';
    $("#install-inhalt").innerHTML = (sys === "iphone" ? '<div class="install-schritte">' +
      '<div class="android-maske scan"><span class="sx">Kurier-Web</span><div class="hs-zeile">' + HS_SYMBOL + '<span class="leise">Läuft direkt aus Safari – ohne App Store. Auf dem Home-Bildschirm heißt er getarnt „Notizen“. Ab iOS 16.4, am besten iOS 18 oder neuer.</span></div>' +
      '<ol class="kurz-schritte"><li><b>offk3y.github.io/app</b> in Safari öffnen</li><li><b>Teilen</b> ' + teilen + ' unten antippen</li><li><b>„Zum Home-Bildschirm“</b> → „Hinzufügen“</li><li><b>„Notizen“</b> öffnen, Namen eingeben – fertig</li></ol>' +
      '<a class="knopf voll" href="https://offk3y.github.io/app/" rel="noopener"><svg viewBox="0 0 16 16"><path d="M8 2v9M4 7l4 4 4-4M2 14h12"/></svg>offk3y.github.io/app öffnen</a></div>' +
      '<div class="orbot-hinweis scan"><span class="oh-titel">Orbot – deine IP-Adresse verbergen</span><span class="oh-text">Kostenlos. Damit läuft der Kurier über Tor – niemand sieht deine IP-Adresse.</span>' +
      '<span class="oh-links"><a class="knopf" href="https://apps.apple.com/app/orbot/id1609461599' + fremd + 'Orbot im App Store</a></span></div>' +
      klapp("So geht's mit Orbot", '<ol><li>Orbot laden und öffnen.</li><li>Auf <b>„Start“</b> tippen und die VPN-Frage erlauben.</li><li>Kurier öffnen – solange Orbot läuft, geht alles über Tor.</li></ol>') +
      klapp("Fragt dein iPhone bei jedem Foto nach Kamera oder Mikrofon?", '<ol><li><b>Einstellungen</b> öffnen → <b>Apps</b> → <b>Safari</b> (ältere iPhones: Safari direkt in der Liste).</li><li>Ganz unten <b>„Einstellungen für Websites“</b>.</li><li><b>Kamera</b> → <b>„Erlauben“</b>, dann <b>Mikrofon</b> → <b>„Erlauben“</b>.</li><li>OFFK3Y einmal ganz schließen und neu öffnen – danach fragt es nicht mehr.</li></ol>') +
      klapp("Kommt nicht „Zum Home-Bildschirm“?", '<ol><li>Am besten <b>Safari</b> nehmen – damit ist es getestet.</li><li>In der Teilen-Liste etwas nach unten scrollen.</li><li>Privates Surfen ausschalten, dann nochmal.</li></ol>') +
      torBrowser + '</div>'
      : '<div class="install-schritte"><div class="android-maske scan"><span class="sx">Kurier-App</span><div class="hs-zeile">' + HS_SYMBOL + '<span class="leise">Tor eingebaut – kein Store, kein Konto. Auf dem Handy heißt sie getarnt „Notizen“.</span></div>' +
      '<a class="knopf voll" href="/app.apk" download><svg viewBox="0 0 16 16"><path d="M8 2v9M4 7l4 4 4-4M2 14h12"/></svg>Kurier-App laden · ca. 11 MB</a></div>' +
      (ONION_ADRESSE && !imTor ? '<div class="android-maske scan tor-kasten"><span class="oh-titel">Die Kurier-App lieber anonym über Tor installieren?</span><span class="leise">Link kopieren und im Tor Browser öffnen:</span><div class="fuss-onion">' + onionZeile("/app.apk", "") + '</div><span class="tor-tipp" data-salat>Erster Aufruf nach dem Verbinden: Tor sucht die Seite erst im Netz – das dauert manchmal bis zu zwei Minuten oder endet mit „nicht gefunden“. Dann einfach neu laden.</span></div>' : '') +
      klapp("Installation blockiert? So geht's", '<ol><li><b>„Datei trotzdem herunterladen?“</b> – mit „Herunterladen“ bestätigen.</li>' +
        '<li><b>„Unbekannte Apps … nicht erlaubt“</b> – auf „Einstellungen“ tippen, „Zulassen“ einschalten, zurück.</li>' +
        '<li><b>Play Protect: „App scannen“?</b> – ruhig scannen lassen, danach „Installieren“. In der Kurier-App ist nichts Schädliches.</li>' +
        '<li><b>Play Protect: „Schädliche App blockiert“</b> – NICHT „OK“, sondern „Weitere Details“ → „Trotzdem installieren“. Das kommt nur, weil OFFK3Y bewusst nicht aus dem Play Store kommt.</li></ol>') +
      klapp("Erster Start", '<ol><li><b>„Notizen“</b> öffnen – die sichere Verbindung steht nach 1–2 Minuten.</li><li>Kamera und Mitteilungen erlauben, beim Akku auf <b>„Zulassen“</b>.</li><li>Namen und Support-Wort eingeben – fertig.</li></ol><p>Ab Android 10 (Handys etwa ab 2019). Updates kommen von selbst: unten „App-Update“ antippen.</p>') +
      torBrowser + '</div>') + qr;
    qrMalen($("#qr-install"));
    sx(); setTimeout(beobachten, 60);
  }
  $$(".reiter button").forEach((b) => b.onclick = () => installZeigen(b.dataset.sys));
  installZeigen(istAndroid ? "android" : "iphone");
  if (istAndroid || istIphone) $("#install-erkannt").textContent = "Wir haben dein " + (istAndroid ? "Android-Handy" : "iPhone") + " erkannt – die passende Anleitung ist schon offen.";

  const euro = (c) => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
  const esc = (t) => String(t).replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);
  if (HAT("#waren")) {
  const GERAET_CENT = { 3: 105160, 6: 114680, 12: 134580 }, PACK_STUECK = 10, PACK_RABATT = 0.12, MENGE_MAX = 999;
  const PACK_CENT = {}; for (const m of [3, 6, 12]) PACK_CENT[m] = Math.round(GERAET_CENT[m] * PACK_STUECK * (1 - PACK_RABATT));
  const AKTION_BIS = Date.UTC(2027, 1, 27, 23, 0, 0), AKTION_BIS_TEXT = "27.02.2027";
  const AKTION = Date.now() < AKTION_BIS ? { geraet: 35, pack10: 30, goldbrief: 35 } : {};
  const aktionCent = (id, c) => (AKTION[id] ? Math.round(c * (100 - AKTION[id]) / 100) : c);
  const WAREN = [
    { id: "geraet", lang: "Das OFFK3Y-Gerät ist ein zusätzliches Handy auf Basis eines iPhone, das nie ins Internet geht. Mobilfunk, WLAN, Bluetooth, AirDrop, USB-/Kabelanschluss, Siri, Apple-ID und App Store sind gesperrt – von außen kommt niemand hinein, einen Standort senden kann es nicht. Deine Schlüssel entstehen auf dem Gerät und verlassen es nie; Nachrichten reisen als QR-Code zwischen Gerät und Kurier. Es kommt fertig eingerichtet und geprüft zu dir.", name: "OFFK3Y-Gerät", text: ["!Speziell gehärtetes Handy auf Basis eines iPhone – komplett gegen alle Verbindungen abgeschottet", "Fertig eingerichtet und geprüft", "Laufzeit 3, 6 oder 12 Monate inklusive", "Mit deinem Kurier verbunden in 2 Minuten"], stufen: GERAET_CENT, gold: true, etikett: "Bestseller", bild: "handy", stueck: 1 },
    { id: "pack10", lang: "Zehn OFFK3Y-Geräte auf einmal – zum Beispiel für dein Team oder deine Familie. Jedes ist ein gehärtetes Handy auf Basis eines iPhone ohne Internetzugang, fertig eingerichtet und geprüft. Die Laufzeit wählst du für alle zehn gleich.", name: "10er-Pack", text: ["!Zehn speziell gehärtete Handys auf Basis eines iPhone – komplett gegen alle Verbindungen abgeschottet", "Je Gerät 3, 6 oder 12 Monate Laufzeit", "Alle Preise 12 % günstiger"], stufen: PACK_CENT, gold: true, etikett: "10 Stück", bild: "paar", stueck: PACK_STUECK },
    { id: "goldbrief", lang: "Kein OFFK3Y-Gerät, aber trotzdem einen zweiten Schlüssel, der nie durchs Internet geht? Dafür haben wir den Goldbrief gebaut. Im goldenen Umschlag steckt eine Karte mit einem verdeckten QR-Code – darin ein Schlüssel, der offline bei uns entsteht und nie über das Netz verschickt wird. Freirubbeln, einmal mit deinem Kurier scannen, fertig: Dein Wappen wird gold. Schreibst du mit jemandem, der auch einen Goldbrief oder ein OFFK3Y-Gerät hat, liegt ab dann jede Nachricht in zwei Umschlägen – den zweiten verschließt dieser Schlüssel. Jeder Goldbrief gilt nur einmal und gehört danach fest zu deinem Kurier. Den Code nie fotografieren oder weitergeben – nach dem Aktivieren vernichten.", name: "OFFK3Y Goldbrief", text: ["Zusätzliche Offline-Verschlüsselung für deinen Kurier", "Freirubbeln, einmal scannen – dein Wappen wird gold", "Doppelt geschützt bei Nachrichten mit Goldmembern – ein Schlüssel im Handy, einer aus dem Goldbrief"], cent: 23850, gold: true, bild: "brief", etikett: "Neu" },
    { id: "m3", lang: "Die Laufzeit gibt deinem OFFK3Y-Gerät Tagescodes für weitere 3 Monate. Du bekommst einen Aufladecode in deinen Kurier und lädst ihn dort im Menü unter „Laufzeit aufladen“ auf.", name: "Laufzeit 3 Monate", text: ["Tagescodes für dein Gerät", "Code kommt in den Kurier", "Aufladen im Menü"], cent: 14250, bild: "qr1" },
    { id: "m6", lang: "Die Laufzeit gibt deinem OFFK3Y-Gerät Tagescodes für weitere 6 Monate – einen Monat günstiger als zweimal 3 Monate. Du bekommst einen Aufladecode in deinen Kurier und lädst ihn dort im Menü unter „Laufzeit aufladen“ auf.", name: "Laufzeit 6 Monate", text: ["Tagescodes für dein Gerät", "Ein Monat günstiger", "Aufladen im Menü"], cent: 25270, bild: "qr2" },
    { id: "m12", lang: "Die Laufzeit gibt deinem OFFK3Y-Gerät Tagescodes für weitere 12 Monate – zwei Monate günstiger als viermal 3 Monate. Du bekommst einen Aufladecode in deinen Kurier und lädst ihn dort im Menü unter „Laufzeit aufladen“ auf.", name: "Laufzeit 12 Monate", text: ["Tagescodes für dein Gerät", "Zwei Monate günstiger", "Aufladen im Menü"], cent: 46300, bild: "qr4", etikett: "Am beliebtesten" }
  ];
  const wahl = { geraet: 3, pack10: 3 };
  const PARTNER_TOPF = 20000;
  const PARTNER = {};
  const codeNorm = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  let partnerCode = "";
  function rechnung() {
    const ids = korbIds(), zwischen = ids.reduce((s, k) => s + posten[k] * posten2(k).cent, 0);
    const geraete = ids.reduce((s, k) => s + posten[k] * (posten2(k).stueck || 0), 0), pa = PARTNER[partnerCode];
    const rabatt = pa ? Math.min(zwischen, geraete * pa.kunde) : 0;
    return { ids, zwischen, geraete, rabatt, summe: zwischen - rabatt, pa, provision: pa ? geraete * (PARTNER_TOPF - pa.kunde) : 0 };
  }
  function codeZeilen(r) {
    return r.pa && r.rabatt ? '<div class="summe klein"><span>Zwischensumme</span><span>' + euro(r.zwischen) + '</span></div><div class="summe klein partner"><span>Partner-Rabatt <b>' + esc(partnerCode) + "</b></span><span>−" + euro(r.rabatt) + "</span></div>" : "";
  }
  function posten2(schl) {
    const [id, m] = String(schl).split(":"), w = WAREN.find((x) => x.id === id);
    if (!w) return null;
    if (w.stufen) { if (!w.stufen[m]) return null; return { name: w.name + " · " + m + " Monate", cent: aktionCent(id, w.stufen[m]), alt: w.stufen[m], rabatt: AKTION[id] || 0, stueck: w.stueck, gold: w.gold }; }
    return m === undefined ? { name: w.name, cent: aktionCent(id, w.cent), alt: w.cent, rabatt: AKTION[id] || 0, stueck: 0, gold: w.gold } : null;
  }
  const shopHandy = () => '<div class="shop-handy"><img src="/homepage/shop_geraet.jpg" alt="" loading="lazy"><i></i></div>';
  function qrSymbol(seed) {
    const N = 21; let sd = seed * 7919 + 13, d = ""; const zf = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const ecke = (x, y) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!ecke(x, y) && zf() < .47) d += "M" + x + " " + y + "h1v1h-1z";
    for (const [fx, fy] of [[0, 0], [N - 7, 0], [0, N - 7]]) d += "M" + fx + " " + fy + "h7v7h-7zM" + (fx + 1) + " " + (fy + 1) + "v5h5v-5zM" + (fx + 2) + " " + (fy + 2) + "h3v3h-3z";
    return '<svg class="qr-symbol" viewBox="-2 -2 25 25" aria-hidden="true"><rect x="-2" y="-2" width="25" height="25" rx="1.6"/><path fill-rule="evenodd" d="' + d + '"/></svg>';
  }
  const goldUmschlag = () => '<div class="gold-brief"><div class="gb-karte">' + qrSymbol(77) + '<i class="gb-rubbel"></i></div>' +
    '<svg class="gb-umschlag" viewBox="0 0 160 104" aria-hidden="true"><defs><linearGradient id="gb-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1d595"/>' +
    '<stop offset=".55" stop-color="#cf9d44"/><stop offset="1" stop-color="#8a6524"/></linearGradient></defs><rect x="2" y="8" width="156" height="94" rx="5" fill="url(#gb-g)"/>' +
    '<path d="M2 14l78 50 78-50" fill="none" stroke="#7a5a1e" stroke-width="1.6" stroke-opacity=".7"/><path d="M4 100l58-40M156 100l-58-40" stroke="#f6e2b0" stroke-opacity=".35" stroke-width="1.2"/>' +
    '<circle cx="80" cy="64" r="9" fill="#8a2a2a" stroke="#5e1a1a"/><text x="80" y="68" text-anchor="middle" font-size="9" font-weight="700" fill="#f1d595">O</text></svg></div>';
  const qrStapel = (n) => '<div class="qr-stapel n' + n + '">' + Array.from({ length: n }, (_, i) => qrSymbol(n * 10 + i + 1)).join("") + "</div>";
  function preisBlock(w) {
    const alt = w.stufen ? w.stufen[wahl[w.id]] : w.cent, neu = aktionCent(w.id, alt), je = w.stueck > 1 ? "= " + euro(Math.round(neu / w.stueck)) + " je Gerät · " : "";
    if (neu === alt) return '<div class="preis"><b>' + euro(neu) + "</b><small>" + je + "§ 19 UStG</small></div>";
    return '<div class="preis aktion"><s>' + euro(alt) + "</s><b>" + euro(neu) + '</b><small class="aktion-spar">Du sparst ' + euro(alt - neu) + "</small><small>" + je + "§ 19 UStG</small>" +
      '<small class="aktion-bis">Eröffnungspreis – nur bis ' + AKTION_BIS_TEXT + "</small></div>";
  }
  const wareBild = (w) => w.bild === "handy" ? shopHandy() : w.bild === "brief" ? goldUmschlag() : w.bild === "paar" ? '<div class="shop-faecher">' + shopHandy() + shopHandy() + shopHandy() + "</div>" : qrStapel(+w.bild.slice(2));
  function preisKurz(w) {
    const alt = w.stufen ? Math.min(...Object.values(w.stufen)) : w.cent, neu = aktionCent(w.id, alt), ab = w.stufen ? "ab " : "";
    return '<div class="preis kurz">' + (neu !== alt ? "<s>" + euro(alt) + "</s>" : "") + "<b>" + ab + euro(neu) + "</b></div>";
  }
  function produktHtml(w) {
    return '<article class="ware pf-ware scan' + (w.gold ? " gold" : "") + (AKTION[w.id] ? " mit-aktion" : "") + '">' + (w.etikett ? '<span class="etikett-ware">' + w.etikett + "</span>" : "") +
      (AKTION[w.id] ? '<span class="aktion-schaerpe">Eröffnung −' + AKTION[w.id] + " %</span>" : "") +
      '<div class="ware-bild"><div class="pf-skala">' + wareBild(w) + "</div></div>" +
      '<div class="ware-text"><h3>' + w.name + "</h3>" + (w.lang ? '<p class="pf-lang">' + w.lang + "</p>" : "") +
      "<ul>" + w.text.map((t) => (t[0] === "!" ? '<li class="wichtig">' + t.slice(1) : "<li>" + t) + "</li>").join("") + "</ul>" +
      (w.stufen ? '<div class="stufen" role="group" aria-label="Laufzeit">' + [3, 6, 12].map((m) => '<button type="button" data-stufe="' + m + '" data-ware="' + w.id + '" aria-pressed="' + (wahl[w.id] === m) + '">' + m + " Monate</button>").join("") + "</div>" : "") +
      preisBlock(w) +
      '<button class="knopf' + (w.gold ? " gold" : "") + '" type="button" data-rein="' + w.id + '">In den Warenkorb</button></div></article>';
  }
  let pfNr = -1;
  function produktZeigen(nr) {
    let d = $("#produkt-fenster");
    if (!d) {
      d = document.createElement("div"); d.id = "produkt-fenster"; d.className = "produkt-fenster"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
      d.innerHTML = '<button class="pf-pfeil links" type="button" data-pf="-1" aria-label="Vorheriges Produkt"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button>' +
        '<div class="pf-rahmen"><button class="pf-zu" type="button" data-pf-zu aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="pf-inhalt"></div><p class="pf-zaehler"></p></div>' +
        '<button class="pf-pfeil rechts" type="button" data-pf="1" aria-label="Nächstes Produkt"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>';
      document.body.appendChild(d);
      d.addEventListener("click", (ev) => {
        const p = ev.target.closest("[data-pf]");
        if (p) { produktZeigen((pfNr + +p.dataset.pf + WAREN.length) % WAREN.length); return; }
        if (ev.target.closest("[data-pf-zu]") || ev.target === d) produktZu();
      });
      let sx0 = 0, sy0 = 0;
      d.addEventListener("touchstart", (ev) => { if (ev.touches.length === 1) { sx0 = ev.touches[0].clientX; sy0 = ev.touches[0].clientY; } }, { passive: true });
      d.addEventListener("touchend", (ev) => {
        const t = ev.changedTouches && ev.changedTouches[0]; if (!t || pfNr < 0) return;
        const dx = t.clientX - sx0, dy = t.clientY - sy0;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5 && !ev.target.closest(".stufen, .menge")) produktZeigen((pfNr + (dx < 0 ? 1 : -1) + WAREN.length) % WAREN.length);
      });
    }
    pfNr = nr;
    d.querySelector(".pf-inhalt").innerHTML = produktHtml(WAREN[nr]);
    d.querySelector(".pf-zaehler").textContent = (nr + 1) + " / " + WAREN.length;
    const r = d.querySelector(".pf-rahmen"); r.scrollTop = 0; r.classList.toggle("gold", !!WAREN[nr].gold);
    d.classList.add("an"); document.body.classList.add("fenster-offen");
    sx();
  }
  function produktZu() { const d = $("#produkt-fenster"); if (d) d.classList.remove("an"); pfNr = -1; if (!$("#menge-fenster.an")) document.body.classList.remove("fenster-offen"); }
  document.addEventListener("keydown", (ev) => {
    if (pfNr < 0 || $("#menge-fenster.an")) return;
    if (ev.key === "Escape") produktZu();
    else if (ev.key === "ArrowRight") produktZeigen((pfNr + 1) % WAREN.length);
    else if (ev.key === "ArrowLeft") produktZeigen((pfNr - 1 + WAREN.length) % WAREN.length);
  });
  function warenZeigen() {
    $("#waren").innerHTML = WAREN.map((w, nr) => '<article class="ware kachel scan' + (w.gold ? " gold" : "") + (AKTION[w.id] ? " mit-aktion" : "") + '" role="button" tabindex="0" data-produkt="' + nr + '" aria-label="' + w.name + ' – Produktseite öffnen">' +
      (w.etikett ? '<span class="etikett-ware">' + w.etikett + "</span>" : "") +
      (AKTION[w.id] ? '<span class="aktion-schaerpe">−' + AKTION[w.id] + " %</span>" : "") +
      '<div class="ware-bild"><div class="kb-skala">' + wareBild(w) + "</div></div>" +
      '<div class="ware-text"><h3>' + w.name + "</h3>" + w.text.filter((t) => t[0] === "!").map((t) => '<p class="kachel-satz">' + t.slice(1) + "</p>").join("") +
      preisKurz(w) + '<span class="kachel-mehr">Ansehen ›</span></div></article>').join("") +
      '<article class="ware kachel scan ware-frei" role="link" tabindex="0" aria-label="OFFK3Y Kurier kostenlos installieren"><span class="etikett-ware">Kostenlos</span>' +
      '<div class="ware-bild"><div class="kb-skala"><div class="frei-symbol"><img src="/homepage/notizen-symbol.png" alt=""><small>Notizen</small></div></div></div>' +
      '<div class="ware-text"><h3>OFFK3Y Kurier</h3><p class="kachel-satz">Kurier-App und Kurier-Web – kostenlos, ohne Konto</p>' +
      '<div class="preis kurz"><b>' + euro(0) + '</b></div><span class="kachel-mehr">Installieren ›</span></div></article>';
    sx();
  }
  warenZeigen();
  { const frei = (e) => { const k = e.target.closest && e.target.closest(".ware-frei"); if (!k || e.target.closest("a")) return; location.hash = "#install"; seiteZeigen("install"); };
    const oeffnen = (e) => { const k = e.target.closest && e.target.closest("[data-produkt]"); if (k) produktZeigen(+k.dataset.produkt); };
    $("#waren").addEventListener("click", (e) => { frei(e); oeffnen(e); });
    $("#waren").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); frei(e); oeffnen(e); } }); }
  let posten = lies("ok_hp_korb", {}); if (!posten || typeof posten !== "object") posten = {};
  partnerCode = codeNorm(lies("ok_hp_code", "")); if (!PARTNER[partnerCode]) partnerCode = "";
  for (const k of Object.keys(posten)) if (!posten2(k) || !(posten[k] > 0)) delete posten[k];
  const mengeGut = (n) => Math.max(0, Math.min(MENGE_MAX, Math.round(Number(n) || 0)));
  let korbSchritt = "liste";
  function korbIds() { return Object.keys(posten).filter((k) => posten[k] > 0 && posten2(k)); }
  function korbZeigen() {
    const ids = korbIds();
    const n = ids.reduce((s, k) => s + posten[k], 0), r = rechnung(), summe = r.summe;
    $("#korb-zahl").textContent = n > 99 ? "99+" : n; $("#korb-zahl").dataset.n = n;
    const liste = $("#korb-liste"), fuss = $("#korb-fuss");
    liste.innerHTML = ids.length ? ids.map((k) => { const p = posten2(k); return '<div class="korb-posten"><span>' + p.name + (p.stueck > 1 ? '<small class="block">= ' + (p.stueck * posten[k]) + " Geräte</small>" : "") + "</span><span>" + euro(p.cent * posten[k]) + "</span><small>" + euro(p.cent) + " je Stück</small>" +
      '<span class="menge"><button type="button" data-m="-1" data-id="' + k + '" aria-label="Weniger">−</button><input type="number" inputmode="numeric" min="0" max="' + MENGE_MAX + '" value="' + posten[k] + '" data-menge="' + k + '" aria-label="Menge"><button type="button" data-m="1" data-id="' + k + '" aria-label="Mehr">+</button></span></div>'; }).join("")
      : '<p class="leise" style="padding:20px 0">Noch leer. Im Shop findest du Geräte und Laufzeit.</p>';
    fuss.innerHTML = ids.length ? '<form class="partner-code" id="partner-form" autocomplete="off"><label for="partner-feld">Partner-Code</label><span class="pc-reihe"><input id="partner-feld" maxlength="30" autocapitalize="characters" spellcheck="false" value="' + esc(partnerCode) + '" placeholder="falls vorhanden"><button class="knopf" type="submit">' + (partnerCode ? "Entfernen" : "Einlösen") + '</button></span><small id="partner-meldung" class="leise">' + (r.pa ? (r.geraete ? "Code aktiv – gilt je Gerät." : "Code aktiv – gilt nur für Geräte.") : "") + "</small></form>" +
      codeZeilen(r) + '<div class="summe"><span>Summe</span><span>' + euro(summe) + '</span></div><button class="knopf voll" type="button" id="zur-bestellung" style="justify-content:center">Weiter zur Bestellung</button>' : "";
    const pf = $("#partner-form");
    if (pf) pf.onsubmit = (ev) => {
      ev.preventDefault();
      if (partnerCode) { partnerCode = ""; schreib("ok_hp_code", ""); korbZeigen(); return; }
      const c = codeNorm($("#partner-feld").value);
      if (!PARTNER[c]) { $("#partner-meldung").textContent = c ? "Diesen Code gibt es nicht." : "Bitte einen Code eingeben."; return; }
      partnerCode = c; schreib("ok_hp_code", c); korbZeigen();
    };
    const z = $("#zur-bestellung");
    if (z) z.onclick = () => { korb(false); seiteZeigen("bestellen"); try { history.replaceState(history.state, "", "#bestellen"); } catch (x) {   } };
    if (seite === "bestellen" && korbSchritt !== "danke") bestellSeite();
    sx();
  }
  const ZAHLUNG = ["Überweisung", "PayPal", "Kreditkarte", "Bitcoin", "Sonstiges (bitte unten beschreiben)"];
  let maske = lies("ok_hp_maske", {}); if (!maske || typeof maske !== "object") maske = {};
  function bestellSeite() {
    const box = $("#bestell-seite"); if (!box) return;
    if (korbSchritt === "danke") return;
    const r = rechnung(), ids = r.ids, summe = r.summe, v = (k) => esc(maske[k] || "");
    if (!ids.length) {
      box.innerHTML = '<p class="leise">Dein Warenkorb ist leer. Im Shop findest du Geräte und Laufzeit.</p><div class="bestell-knoepfe"><a class="knopf voll" href="#shop" data-seite="shop">Zum Shop</a></div>';
      sx(); return;
    }
    box.innerHTML = '<div class="bestell-liste">' + ids.map((k) => { const p = posten2(k); return '<div class="korb-posten"><span>' + posten[k] + "× " + p.name + (p.stueck > 1 ? '<small class="block">= ' + (p.stueck * posten[k]) + " Geräte</small>" : "") + "</span><span>" + euro(p.cent * posten[k]) + "</span><small>" + euro(p.cent) + " je Stück</small></div>"; }).join("") +
      codeZeilen(r) + '<div class="summe"><span>Summe</span><span>' + euro(summe) + "</span></div></div>" +
      '<p class="leise">Unverbindliche Anfrage: Wir melden uns bei dir und besprechen Zahlung und Lieferung. Auf dieser Seite wird nichts bezahlt.</p>' +
      (/\.onion$/.test(location.hostname) ? '' : '<p class="leise">Für maximale Anonymität: über unsere Onion-Adresse im Tor Browser anfragen.</p>') +
      '<form id="bestellen" class="bestell-form" autocomplete="on">' +
      '<label for="b-anrede">Anrede<select id="b-anrede"><option value="">–</option>' + ["Herr", "Frau", "Divers", "Firma"].map((x) => "<option" + (maske.anrede === x ? " selected" : "") + ">" + x + "</option>").join("") + "</select></label>" +
      '<label for="b-name">Vor- und Nachname *<input id="b-name" required maxlength="80" autocomplete="name" value="' + v("name") + '"></label>' +
      '<label for="b-firma">Firma (falls)<input id="b-firma" maxlength="80" autocomplete="organization" value="' + v("firma") + '"></label>' +
      '<label for="b-strasse">Straße und Hausnummer *<input id="b-strasse" required maxlength="100" autocomplete="street-address" value="' + v("strasse") + '"></label>' +
      '<div class="zwei"><label for="b-plz">PLZ *<input id="b-plz" required maxlength="10" autocomplete="postal-code" value="' + v("plz") + '"></label>' +
      '<label for="b-ort">Ort *<input id="b-ort" required maxlength="60" autocomplete="address-level2" value="' + v("ort") + '"></label></div>' +
      '<label for="b-land">Land<input id="b-land" maxlength="40" autocomplete="country-name" value="' + (v("land") || "Deutschland") + '"></label>' +
      '<label for="b-weg">Wie erreichen wir dich? *<input id="b-weg" required maxlength="120" placeholder="Telefon, E-Mail oder Sicherheitsnummer" value="' + v("weg") + '"></label>' +
      '<label for="b-zahlung">Wie möchtest du zahlen? *<select id="b-zahlung" required><option value="">bitte wählen</option>' + ZAHLUNG.map((x) => "<option" + (maske.zahlung === x ? " selected" : "") + ">" + x + "</option>").join("") + "</select></label>" +
      '<label for="b-notiz">Anmerkung<textarea id="b-notiz" rows="3" maxlength="600" placeholder="z. B. Lieferwunsch, Rechnungsadresse – bitte keine Passwörter">' + v("notiz") + "</textarea></label>" +
      '<p class="leise" id="b-meldung" role="status"></p>' +
      '<div class="bestell-knoepfe"><button class="knopf voll" type="submit" id="b-senden">Anfrage senden</button><button class="knopf" type="button" id="b-zurueck">Zurück zum Warenkorb</button></div></form>';
    $("#b-zurueck").onclick = () => { seiteZeigen("shop"); try { history.replaceState(history.state, "", "#shop"); } catch (x) {   } korb(true); };
    const f = $("#bestellen");
    f.addEventListener("input", () => { for (const k of ["anrede", "name", "firma", "strasse", "plz", "ort", "land", "weg", "zahlung", "notiz"]) maske[k] = $("#b-" + k).value; schreib("ok_hp_maske", maske); });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const m = $("#b-meldung"), knopf = $("#b-senden");
      if (knopf.disabled) return;
      const zuletzt = +lies("ok_hp_gesendet", 0) || 0;
      if (Date.now() - zuletzt < 120000) { m.textContent = "Deine Anfrage ist gerade erst unterwegs – bitte warte zwei Minuten, bevor du eine weitere schickst."; return; }
      const g = (k) => $("#b-" + k).value.replace(/\s+/g, " ").trim();
      const zeilen = ids.map((k) => { const p = posten2(k); return "– " + posten[k] + "× " + p.name + (p.stueck > 1 ? " (= " + p.stueck * posten[k] + " Geräte)" : "") + ": " + euro(p.cent * posten[k]) + (p.rabatt ? " (Eröffnungspreis −" + p.rabatt + " %, statt " + euro(p.alt * posten[k]) + ")" : ""); });
      const wer = (g("anrede") && g("anrede") !== "Divers" ? g("anrede") + " " : "") + g("name") + (g("firma") ? " (" + g("firma") + ")" : "");
      const kurz = ids.map((k) => posten[k] + "× " + posten2(k).name).join(", ");
      const rr = rechnung();
      const partner = rr.pa && rr.rabatt ? "\nZwischensumme: " + euro(rr.zwischen) + "\nPartner-Code: " + partnerCode + " (Händler: " + rr.pa.haendler + ") – Rabatt Kunde −" + euro(rr.rabatt) + ", Provision Händler " + euro(rr.provision) + " (" + rr.geraete + " Geräte)" : "";
      const text = wer + " aus " + g("ort") + " möchte bestellen: " + kurz + "\n\n" + zeilen.join("\n") + partner + "\nSumme: " + euro(rr.summe) + " (§ 19 UStG, ohne Umsatzsteuer)\n\n" +
        "Lieferadresse: " + g("strasse") + ", " + g("plz") + " " + g("ort") + (g("land") ? ", " + g("land") : "") + "\nErreichbar über: " + g("weg") + "\nZahlungswunsch: " + g("zahlung") +
        (g("notiz") ? "\nAnmerkung: " + g("notiz") : "");
      knopf.disabled = true; m.textContent = "Wird gesendet …";
      try {
        await anUns("Bestellung (Homepage)\n" + text, "/api/tag/bestellung");
        schreib("ok_hp_gesendet", Date.now());
        const weg = g("weg");
        posten = {}; schreib("ok_hp_korb", posten); korbSchritt = "danke"; korbZeigen();
        box.innerHTML = '<div class="danke"><span class="sx">Danke</span><p>Deine Anfrage ist bei uns. Wir melden uns über „' + esc(weg) + '“ und besprechen mit dir Zahlung und Lieferung.</p><p class="leise" style="font-size:13px">Es wurde nichts bezahlt.</p>' +
          '<a class="knopf" href="#start" data-seite="start">Zur Startseite</a></div>';
        window.scrollTo({ top: 0 }); sx();
        setTimeout(() => { korbSchritt = "liste"; }, 1000);
      } catch (x) { m.textContent = String((x && x.message) || x); knopf.disabled = false; }
    };
    sx();
  }
  function mengeFragen(schl) {
    const p = posten2(schl); if (!p) return;
    let d = $("#menge-fenster");
    if (!d) { d = document.createElement("div"); d.id = "menge-fenster"; d.className = "menge-fenster"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); document.body.appendChild(d); }
    d.innerHTML = '<div class="mf-box' + (p.gold ? " gold" : "") + '"><h3>' + p.name + '</h3><p class="leise">' + euro(p.cent) + ' je Stück</p>' +
      '<div class="menge gross"><button type="button" data-mf="-1" aria-label="Weniger">−</button><input id="mf-zahl" type="number" inputmode="numeric" min="1" max="' + MENGE_MAX + '" value="1" aria-label="Menge"><button type="button" data-mf="1" aria-label="Mehr">+</button></div>' +
      '<p class="mf-summe" id="mf-summe"></p><div class="mf-knoepfe"><button class="knopf voll" type="button" id="mf-ja" style="justify-content:center">In den Warenkorb</button><button class="knopf" type="button" id="mf-nein" style="justify-content:center">Abbrechen</button></div></div>';
    const zahl = $("#mf-zahl"), neu = () => { const n = Math.max(1, mengeGut(zahl.value)); $("#mf-summe").textContent = euro(p.cent * n); return n; };
    zahl.oninput = neu; neu();
    d.onclick = (ev) => {
      const b = ev.target.closest("[data-mf]"); if (b) { zahl.value = Math.max(1, Math.min(MENGE_MAX, mengeGut(zahl.value) + +b.dataset.mf)); neu(); }
      const zu = () => { d.classList.remove("an"); if (!$("#produkt-fenster.an")) document.body.classList.remove("fenster-offen"); };
      if (ev.target === d || ev.target.id === "mf-nein") zu();
      if (ev.target.id === "mf-ja") { const n = neu(); posten[schl] = Math.min(MENGE_MAX, (posten[schl] || 0) + n); schreib("ok_hp_korb", posten); zu(); korbZeigen(); pille(n + "× " + p.name + " im Warenkorb"); }
    };
    d.classList.add("an"); document.body.classList.add("fenster-offen");
  }
  document.addEventListener("click", (ev) => {
    const st = ev.target.closest("[data-stufe]");
    if (st) { wahl[st.dataset.ware] = +st.dataset.stufe; warenZeigen(); if (pfNr >= 0) produktZeigen(pfNr); return; }
    const r = ev.target.closest("[data-rein]");
    if (r) { const w = WAREN.find((x) => x.id === r.dataset.rein); mengeFragen(w.stufen ? w.id + ":" + wahl[w.id] : w.id); }
    const m = ev.target.closest("[data-m]");
    if (m) { posten[m.dataset.id] = mengeGut((posten[m.dataset.id] || 0) + +m.dataset.m); if (!posten[m.dataset.id]) delete posten[m.dataset.id]; schreib("ok_hp_korb", posten); korbZeigen(); }
  });
  document.addEventListener("change", (ev) => {
    const e = ev.target.closest("[data-menge]"); if (!e) return;
    posten[e.dataset.menge] = mengeGut(e.value); if (!posten[e.dataset.menge]) delete posten[e.dataset.menge]; schreib("ok_hp_korb", posten); korbZeigen();
  });
  function korb(auf) { document.body.classList.toggle("korb-offen", auf); if (auf) korbZeigen(); pfeilPruefen(); }
  $("#korb-knopf").onclick = () => korb(true); $("#korb-zu").onclick = () => korb(false); $("#korb-schleier").onclick = () => korb(false);
  korbZeigen();
  bestellFn = bestellSeite; korbZu = () => korb(false);
  }


  const FRAGEN = [
    ["Brauche ich zwei Handys?", "Für Codec-Nachrichten ja: deinen Kurier für jeden Tag und das OFFK3Y-Gerät, das nie online geht. Normale Chats, Gruppen, Fotos und Sprachnachrichten laufen auch nur mit dem Kurier."],
    ["Kann ich mein eigenes Handy als OFFK3Y-Gerät nehmen?", "Nein. Jedes OFFK3Y-Gerät richten wir selbst ein und prüfen es. So wissen wir, dass darauf nichts anderes läuft."],
    ["Sieht jemand, mit wem ich schreibe – oder wo ich bin?", "Nein. Deine Nachrichten sind Ende-zu-Ende verschlüsselt, der Online-Server sieht nur Zufallsnummern statt Namen. Mit der Kurier-App bleibt sogar verborgen, von wo nach wo deine Nachrichten gehen: Die Verbindung läuft verschlüsselt über drei zufällige Stationen, niemand sieht deine IP-Adresse – nicht einmal wir. Am iPhone geht das mit der kostenlosen App Orbot."],
    ["Was passiert, wenn ich mein Handy verliere?", "Melde dich mit deinem Support-Wort bei uns – wir sperren deinen Zugang sofort. Mit OFFK3Y-Gerät geht es auch selbst: dort auf „OFFK3Y-Kurier verloren melden“ tippen und den Code mit einem anderen Kurier scannen – z. B. auf deinem neuen Handy oder dem eines Freundes. Dein alter Kurier bekommt keine Nachrichten mehr und löscht sich komplett, sobald er wieder online geht. Ein verlorenes Gerät meldest du im Kurier, es bekommt dann keinen Tagescode mehr."],
    ["Wer kann meine Nachrichten lesen?", "Kurier-Nachrichten: nur du und dein Kontakt – sie sind Ende-zu-Ende verschlüsselt. Codec-Nachrichten: nur eure OFFK3Y-Geräte. Der Online-Server sieht nur ein unlesbares Paket in einem Postfach ohne Namen."],
    ["Warum gibt es OFFK3Y nicht im App-Store?", "Damit kein Store weiß, dass du OFFK3Y benutzt. Android: Die Kurier-App kommt direkt von uns – aus unserem Code-Haus (offk3y.github.io/app) oder über unsere Onion-Adresse. iPhone: Kurier-Web läuft im Browser von offk3y.github.io/app und liegt am iPhone wie eine App auf dem Home-Bildschirm."],
    ["Er scannt den Code nicht – was kann ich tun?", "Meist ist es eine Kleinigkeit: 1. Kamera-Linse säubern – schon ein Fingerabdruck reicht, damit nichts mehr erkannt wird. 2. Abstand langsam ändern: das scannende Handy ruhig etwas näher heran und wieder weiter weg führen, bis der ganze QR-Code gut im Bild ist. 3. Zwischen Tag- und Nachtmodus wechseln (Knopf oben rechts beim Code) – je nach Licht liest die Kamera die eine oder die andere Darstellung besser. 4. Den Bildschirm mit dem Code heller stellen und Spiegelungen vermeiden, z. B. nicht direkt unter eine Lampe halten. 5. Bei einem Film aus mehreren Codes ruhig dranbleiben, bis alle Teile gelesen sind – die Anzeige zählt mit."],
    ["Was ist die Laufzeit?", "Das OFFK3Y-Gerät braucht jeden Tag einen Tagescode, den dein Kurier abholt. Die Laufzeit legt fest, bis wann es Tagescodes bekommt. Aufladen kannst du im Menü."],
    ["Brauche ich eine Telefonnummer oder E-Mail?", "Nein. OFFK3Y kommt ohne Telefonnummer, ohne E-Mail und ohne Konto aus. Du wählst nur einen Namen."],
    ["Funktioniert OFFK3Y auch ohne Tor?", "Ja. Deine Nachrichten bleiben Ende-zu-Ende verschlüsselt. Ohne Tor sieht unser Online-Server aber deine IP-Adresse – wie bei jeder Webseite; gespeichert wird sie nicht. Mit der Kurier-App oder Orbot bleibt sie verborgen."],
    ["Was ist der Kurz-Code?", "Deine geheime Tür in den Kurier: eine kurze Folge, die nur du kennst. Ohne sie kommt niemand hinein, und alles auf dem Handy bleibt verschlüsselt. Nach zu vielen falschen Versuchen wird alles gelöscht. Dazu kannst du einen Notfall-Code festlegen: Zwingt dich jemand zum Öffnen, gibst du ihn ein – und alles ist weg."],
    ["Was ist das Support-Wort?", "Ein Wort, das du bei der Anmeldung wählst. Daran erkennen wir dich im Support – ohne Namen, Nummer oder E-Mail. So kannst du zum Beispiel deinen Zugang sperren lassen, wenn dein Handy weg ist."],
    ["Ich habe einen Link bekommen – warum öffnet er sich nicht?", "Zu deinem Schutz öffnet OFFK3Y keine Links. Antippen kopiert ihn nur. Du fügst ihn selbst im Browser ein – dort läuft er ohne Tor, und die Seite sieht deine IP-Adresse."],
    ["Bekomme ich Updates?", "Ja, von selbst. Android: Steht unten „App-Update“, einmal antippen und bestätigen. iPhone: Kurier-Web holt sich neue Fassungen beim Öffnen selbst. Jede Fassung ist vom Offline-Server unterschrieben – der Kurier prüft das bei jeder Datei."]
  ];
  const FRAGEN_KURIER = [
    ["Wer kann meine Nachrichten lesen?", "Nur du und die Person, der du schreibst. Jede Nachricht ist Ende-zu-Ende verschlüsselt – der Online-Server sieht nur ein unlesbares Paket in einem Postfach ohne Namen."],
    ["Sieht jemand, mit wem ich schreibe – oder wo ich bin?", "Nein. Deine Nachrichten sind Ende-zu-Ende verschlüsselt, der Online-Server sieht nur Zufallsnummern statt Namen. Mit der Kurier-App bleibt sogar verborgen, von wo nach wo deine Nachrichten gehen: Die Verbindung läuft verschlüsselt über drei zufällige Stationen, niemand sieht deine IP-Adresse – nicht einmal wir. Am iPhone geht das mit der kostenlosen App Orbot."],
    ["Brauche ich eine Telefonnummer oder E-Mail?", "Nein. OFFK3Y kommt ohne Telefonnummer, ohne E-Mail und ohne Konto aus. Du wählst nur einen Namen."],
    ["Was passiert, wenn ich mein Handy verliere?", "Melde dich mit deinem Support-Wort bei uns – wir sperren deinen Zugang sofort. Mit OFFK3Y-Gerät geht es auch selbst: dort „OFFK3Y-Kurier verloren melden“ und den Code mit einem anderen Kurier scannen – dein alter Kurier löscht sich komplett, sobald er wieder online geht. Mit Kurz-Code ist auf dem Handy außerdem alles verschlüsselt."],
    ["Warum gibt es OFFK3Y nicht im App-Store?", "Damit kein Store weiß, dass du OFFK3Y benutzt. Android: Die Kurier-App kommt direkt von uns – aus unserem Code-Haus (offk3y.github.io/app) oder über unsere Onion-Adresse. iPhone: Kurier-Web läuft im Browser von offk3y.github.io/app und liegt am iPhone wie eine App auf dem Home-Bildschirm."],
    ["Er scannt den Code nicht – was kann ich tun?", "Meist ist es eine Kleinigkeit: 1. Kamera-Linse säubern – schon ein Fingerabdruck reicht, damit nichts mehr erkannt wird. 2. Abstand langsam ändern: das scannende Handy ruhig etwas näher heran und wieder weiter weg führen, bis der ganze QR-Code gut im Bild ist. 3. Zwischen Tag- und Nachtmodus wechseln (Knopf oben rechts beim Code) – je nach Licht liest die Kamera die eine oder die andere Darstellung besser. 4. Den Bildschirm mit dem Code heller stellen und Spiegelungen vermeiden, z. B. nicht direkt unter eine Lampe halten."],
    ["Funktioniert OFFK3Y auch ohne Tor?", "Ja. Deine Nachrichten bleiben Ende-zu-Ende verschlüsselt. Ohne Tor sieht unser Online-Server aber deine IP-Adresse – wie bei jeder Webseite; gespeichert wird sie nicht. Mit der Kurier-App oder Orbot bleibt sie verborgen."],
    ["Was ist der Kurz-Code?", "Deine geheime Tür in den Kurier: eine kurze Folge, die nur du kennst. Ohne sie kommt niemand hinein, und alles auf dem Handy bleibt verschlüsselt. Nach zu vielen falschen Versuchen wird alles gelöscht. Dazu kannst du einen Notfall-Code festlegen: Zwingt dich jemand zum Öffnen, gibst du ihn ein – und alles ist weg."],
    ["Was ist das Support-Wort?", "Ein Wort, das du bei der Anmeldung wählst. Daran erkennen wir dich im Support – ohne Namen, Nummer oder E-Mail. So kannst du zum Beispiel deinen Zugang sperren lassen, wenn dein Handy weg ist."],
    ["Ich habe einen Link bekommen – warum öffnet er sich nicht?", "Zu deinem Schutz öffnet OFFK3Y keine Links. Antippen kopiert ihn nur. Du fügst ihn selbst im Browser ein – dort läuft er ohne Tor, und die Seite sieht deine IP-Adresse."],
    ["Bekomme ich Updates?", "Ja, von selbst. Android: Steht unten „App-Update“, einmal antippen und bestätigen. iPhone: Kurier-Web holt sich neue Fassungen beim Öffnen selbst. Jede Fassung ist vom Offline-Server unterschrieben – der Kurier prüft das bei jeder Datei."]
  ];
  $("#fragen-liste").innerHTML = (HAT("#waren") ? FRAGEN : FRAGEN_KURIER).map((f, i) => '<div class="frage"><button type="button" aria-expanded="false" aria-controls="fa' + i + '" id="fb' + i + '">' + f[0] + '<i aria-hidden="true"></i></button><div class="antwort" id="fa' + i + '" role="region" aria-labelledby="fb' + i + '"><div><p>' + f[1] + "</p></div></div></div>").join("");
  $$(".frage button").forEach((b) => b.onclick = () => { const f = b.parentNode, auf = !f.classList.contains("auf"); f.classList.toggle("auf", auf); b.setAttribute("aria-expanded", String(auf)); if (auf) entsalzen($("p", f)); });

  const spTe = new TextEncoder();
  const spVonB64u = (s) => { s = String(s); const r = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  const spB64u = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const spKette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  async function verschluesseln(text, schl, marke) {
    const paar = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const eph = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
    const gegen = await crypto.subtle.importKey("raw", spVonB64u(schl), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const z = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: gegen }, paar.privateKey, 256));
    const kEnc = new Uint8Array(await crypto.subtle.digest("SHA-256", spKette(spTe.encode(marke + " k"), z)));
    const kMac = new Uint8Array(await crypto.subtle.digest("SHA-256", spKette(spTe.encode(marke + " m"), z)));
    const hk = await crypto.subtle.importKey("raw", kEnc, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hm = await crypto.subtle.importKey("raw", kMac, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const nonce = crypto.getRandomValues(new Uint8Array(16)), pt = spTe.encode(text), ct = new Uint8Array(pt.length);
    for (let i = 0, p = 0; p < pt.length; i++) {
      const blk = new Uint8Array(await crypto.subtle.sign("HMAC", hk, spKette(spTe.encode(marke + " strom"), nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
      for (let j = 0; j < 32 && p < pt.length; j++, p++) ct[p] = pt[p] ^ blk[j];
    }
    const kopf = spKette(spTe.encode(marke), eph, nonce);
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", hm, spKette(kopf, ct))).slice(0, 16);
    return spB64u(spKette(kopf, ct, mac));
  }
  const HP_WK_FEST = "BKaz9MBUWMvKz6RTyvGgvHpZCYo0j-02ZmznmLQJi6mNdttYtWTI8KcgCwwn8rKjRY6obg7BhG_zB49HcSQi0fY";
  const HP_WS_FEST = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY";
  const HP_SHOP_FEST = "BNLMvwxwgGZQPDypx3_Yw3YtaVSVU0hiWh5mQBrUZhYStKRmp2pZ_OQqXT_3or-cDa7O2eWrh-XgMrhKEPQfsAA";
  const HP_CODEC_FEST = "BARkewCIcgoPurMTjUwZoFMZ0V2Uu-6Glu5hyL2W1HkaK9r4veeHZ2kEJaaoi92q2P2aLwJN-g-fmJHefrOCYU8";
  async function adminSchluessel(w) {
    if (!w || !w.zugang || !w.ws || w.ws !== HP_WS_FEST) return null;
    const block = spVonB64u(w.zugang), daten = block.subarray(0, 215);
    if (block.length !== 279 || !daten.subarray(4).some((x) => x)) return null;
    const ws = await crypto.subtle.importKey("raw", spVonB64u(w.ws), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const pruef = new Uint8Array(220); pruef.set(spTe.encode("OKAZ1"), 0); pruef.set(daten, 5);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, ws, block.subarray(215), pruef))) return null;
    return spB64u(daten.subarray(69, 134));
  }
  async function hpApi(weg, d) {
    for (let v = 0; v < 4; v++) {
      try { const r = await fetch(weg, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }); return await r.json(); }
      catch (x) { await new Promise((r) => setTimeout(r, 4000)); }
    }
    return { ok: false, fehler: "Server nicht erreichbar – bitte in einer Minute nochmal." };
  }
  async function anUns(voll, weg) {
    const w = await hpApi("/api/tag/werkstatt", {});
    if (!w || !w.ok || !w.wk_pub) throw (w && w.fehler) || "Server nicht erreichbar – bitte in einer Minute nochmal.";
    if (w.wk_pub !== HP_WK_FEST) throw "Sicherheitsprüfung fehlgeschlagen – es wurde nichts gesendet. Bitte schreib uns an offk3y@proton.me.";
    const b64 = await verschluesseln(voll, w.wk_pub, "BVP1");
    let b64_admin = null;
    try { const ak = await adminSchluessel(w); if (ak) b64_admin = await verschluesseln(JSON.stringify({ x: voll }), ak, "BVP2"); } catch (x) { b64_admin = null; }
    let b64_shop = null;
    try {
      if (HP_CODEC_FEST) { b64_shop = await verschluesseln(voll, HP_CODEC_FEST, "BVP4"); b64_admin = null; }
      else if (HP_SHOP_FEST) b64_shop = await verschluesseln(voll, HP_SHOP_FEST, "BVP3");
    } catch (x) { b64_shop = null; }
    const a = await hpApi(weg, { b64, b64_admin, b64_shop });
    if (!a || !a.ok) throw (a && a.fehler) || "Das hat nicht geklappt.";
    return a;
  }
  const spForm = $("#support-form");
  if (spForm) spForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const name = $("#s-name").value.trim(), erreich = $("#s-weg").value.trim(), text = $("#s-text").value.trim(), m = $("#s-meldung"), knopf = $("#s-senden");
    if (!text) { m.textContent = "Bitte kurz schreiben, worum es geht."; return; }
    if (erreich.length < 3) { m.textContent = "Bitte angeben, wie wir dich erreichen – sonst können wir dir nicht antworten."; $("#s-weg").focus(); return; }
    knopf.disabled = true; m.textContent = "Wird gesendet …";
    try {
      await anUns("Support (Homepage)\nName: " + (name || "–") + "\nErreichbar über: " + (erreich || "–") + "\n\n" + text, "/api/tag/support");
      spForm.innerHTML = '<div class="danke"><span class="sx">Danke</span><p>Deine Nachricht ist bei uns. Wir melden uns bei dir.</p></div>'; sx();
    } catch (x) { m.textContent = String((x && x.message) || x); knopf.disabled = false; }
  };

  const wiForm = $("#widerruf-form");
  if (wiForm) wiForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const g = (id) => $(id).value.trim(), name = g("#w-name"), vertrag = g("#w-vertrag"), weg = g("#w-weg"), m = $("#w-meldung"), knopf = $("#w-senden");
    if (knopf.disabled) return;
    if (!name || !vertrag || weg.length < 3) { m.textContent = "Bitte alle drei Felder ausfüllen."; return; }
    knopf.disabled = true; m.textContent = "Wird gesendet …";
    try {
      const a = await anUns("Support (Homepage)\nName: " + name + "\nErreichbar über: " + weg + "\n\nWIDERRUF\nHiermit widerrufe ich den folgenden Vertrag: " + vertrag, "/api/tag/widerruf");
      const zeit = new Date(+a.t || Date.now()).toLocaleString(window.SPRACHE === "en" ? "en-GB" : "de-DE", { timeZone: "Europe/Berlin", dateStyle: "long", timeStyle: "medium" });
      const zeile = (was, wert) => '<div><small class="leise">' + was + '</small><span class="w-wert">' + esc(wert) + "</span></div>";
      wiForm.innerHTML = '<div class="danke"><span class="sx">Widerruf eingegangen</span><p>Bitte speichere dir diese Bestätigung. Wir schicken sie dir zusätzlich an die angegebene Adresse.</p>' +
        '<div class="w-quittung" id="w-quittung">' + zeile("Eingegangen am (deutsche Zeit)", zeit) + zeile("Name", name) + zeile("Vertrag", vertrag) + zeile("Bestätigung an", weg) +
        '<div><small class="leise">Erklärung</small><span>Hiermit widerrufe ich den oben genannten Vertrag.</span></div></div>' +
        '<button class="knopf voll" type="button" id="w-speichern">Bestätigung speichern</button></div>';
      sx();
      $("#w-speichern").onclick = () => {
        const z = $$("#w-quittung > div").map((d) => d.children[0].textContent + ": " + d.children[1].textContent);
        const l = document.createElement("a");
        l.href = URL.createObjectURL(new Blob(["\uFEFFOFFK3Y - Kai Krickan\r\n" + (window.SPRACHE === "en" ? "Acknowledgement of receipt: withdrawal" : "Eingangsbestätigung Widerruf") + "\r\n\r\n" + z.join("\r\n") + "\r\n"], { type: "text/plain;charset=utf-8" }));
        l.download = "OFFK3Y_Widerruf.txt"; document.body.appendChild(l); l.click(); l.remove();
        setTimeout(() => URL.revokeObjectURL(l.href), 60000);
      };
    } catch (x) { m.innerHTML = "<span>" + esc(String((x && x.message) || x)) + "</span> <span>Du kannst auch per E-Mail an offk3y@proton.me widerrufen.</span>"; knopf.disabled = false; }
  };

  const aufOnion = /\.onion$/.test(location.hostname);
  if (aufOnion) document.documentElement.classList.add("im-tor");
  async function kopieren(text, knopf) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (x) {
      const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.body.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch (y) { ok = false; } t.remove();
    }
    pille(ok ? "Kopiert – jetzt im Tor Browser einfügen" : "Kopieren ging nicht – bitte lange drücken und kopieren");
    if (ok && knopf) { knopf.classList.add("ok"); setTimeout(() => knopf.classList.remove("ok"), 1500); }
  }
  document.addEventListener("click", (ev) => {
    const k = ev.target.closest(".kopie-knopf");
    if (k) { ev.preventDefault(); kopieren(k.dataset.kopie, k); return; }
    const a = ev.target.closest(".fuss-onion a[data-kopie], .oh-adresse[data-kopie]");
    if (!a || (aufOnion && a.tagName === "A")) return;
    ev.preventDefault();
    kopieren(a.dataset.kopie, a.parentElement.querySelector(".kopie-knopf"));
  });
  const s0 = (location.hash || "").slice(1);
  seiteZeigen(/^[a-z]+$/.test(s0) && s0 !== "start" && HAT('.seite[data-seite="' + s0 + '"]') ? s0 : "start");
  try { history.replaceState({ okz: 0, seite }, ""); } catch (x) {   }
  setTimeout(() => { if (!ruhig) entsalzen($(".slogan")); }, 900);
})();
