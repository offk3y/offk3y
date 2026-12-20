(function () {
  "use strict";
  const liste = document.getElementById("verl-liste");
  if (!liste) return;
  const $ = (id) => document.getElementById(id);
  const ruhig = () => document.documentElement.classList.contains("ruhig") || !Element.prototype.animate;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function zeitKurz(t) {
    const d = new Date(t), h = new Date(); h.setHours(0, 0, 0, 0);
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    const diff = Math.round((h - x) / 86400000);
    if (diff <= 0) return uhrzeitText(t);
    if (diff === 1) return "Gestern";
    if (diff < 7) return ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."][d.getDay()];
    return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ".";
  }

  function umstellen() {
    liste.classList.add("ansicht-streifen");
    for (const z of liste.querySelectorAll(":scope > button[data-enc]")) {
      if (z.querySelector(".ca-txt")) continue;
      const enc = z.dataset.enc, links = true;
      const name = z.querySelector(".verl-name"), kreis = z.querySelector(".verl-kreis"), rechts = z.querySelector(".verl-rechts");
      if (!name) continue;
      const vorschau = name.querySelector(".verl-vorschau"); if (vorschau) vorschau.remove();
      z.classList.remove("verl-zeile", "verl-v3", "streifen");
      z.classList.add("kon-zeile", "chat-zeile", links ? "ca-links" : "ca-rechts");
      const bild = el("span", "ca-bild"); bild.setAttribute("aria-hidden", "true");
      const img = el("img", "ca-streifen"); img.alt = ""; img.draggable = false; bild.appendChild(img);
      if (window.caStreifenFuellen) window.caStreifenFuellen(img, enc, links);
      const txt = el("span", "ca-txt"), kopf = el("span", "ca-kopf"), rest = el("span", "ca-zeitteil");
      if (z.dataset.t) rest.appendChild(el("span", "chat-zeit", zeitKurz(+z.dataset.t)));
      const zustand = rechts && rechts.querySelector(".verl-zustand"); if (zustand) rest.appendChild(zustand);
      kopf.append(name, rest);
      const unter = el("span", "chat-unter");
      if (kreis) { const p = el("i", "chat-pfeil " + (kreis.classList.contains("aus") ? "aus" : kreis.classList.contains("leer") ? "leer" : "ein")); p.setAttribute("aria-label", kreis.getAttribute("aria-label") || "");
        const s = kreis.querySelector("svg"); if (s) p.appendChild(s); unter.appendChild(p); }
      let text = vorschau ? vorschau.textContent : "";
      if (!text && rechts) text = Array.prototype.filter.call(rechts.childNodes, (n) => n.nodeType === 3).map((n) => n.textContent).join(" ").trim();
      { const ut = el("span", "pb-utext");
        if (vorschau && vorschau.firstElementChild) ut.append(...vorschau.childNodes); else ut.textContent = text;
        unter.appendChild(ut); }
      txt.append(kopf, unter);
      z.addEventListener("click", () => { getippt = enc; setTimeout(() => { getippt = ""; }, 0); }, true);
      z.textContent = "";
      z.append(bild, txt);
    }
  }
  verlaufZeigen = ((alt) => function () { const r = alt.apply(this, arguments); try { umstellen(); } catch (x) {   } try { kopfSetzen(); } catch (x) {   } return r; })(verlaufZeigen);

  const detail = $("verl-detail"), kopfZeile = detail && detail.querySelector(".verl-kopf");
  const kopfBild = el("span", "pb-av eckig weg"); kopfBild.id = "pb-kopf"; kopfBild.setAttribute("aria-hidden", "true");
  const kopfImg = el("img"); kopfImg.alt = ""; kopfImg.draggable = false; kopfBild.appendChild(kopfImg);
  const nebel = el("span"); nebel.id = "pb-nebel"; nebel.setAttribute("aria-hidden", "true"); nebel.innerHTML = "<i class='n1'></i><i class='n2'></i>";
  if (kopfZeile) { kopfZeile.appendChild(kopfBild); kopfZeile.appendChild(nebel); }
  function kopfSetzen() {
    const enc = typeof verlaufKontakt !== "undefined" ? verlaufKontakt : null;
    const zeigen = !!enc && !!detail && !detail.classList.contains("weg");
    kopfBild.classList.toggle("weg", !zeigen);
    if (detail) detail.classList.toggle("pb-mit-bild", zeigen);
    if (!zeigen) return;
    if (window.caStreifenFuellen) window.caStreifenFuellen(kopfImg, enc, true, false);
    nebelMessen();
  }
  function nebelMessen() {
    const b = $("verl-blasen");
    if (!detail || !kopfZeile || !b || !detail.classList.contains("pb-mit-bild")) return;
    const kh = kopfZeile.offsetHeight + "px", bt = Math.floor(b.getBoundingClientRect().top - kopfZeile.getBoundingClientRect().top) + "px";
    if (detail.style.getPropertyValue("--pb-kh") !== kh) detail.style.setProperty("--pb-kh", kh);
    if (detail.style.getPropertyValue("--pb-bt") !== bt) detail.style.setProperty("--pb-bt", bt);
  }
  setInterval(nebelMessen, 400);
  window.addEventListener("resize", nebelMessen);

  const FLUG = 560, EASE = "cubic-bezier(.55,0,.2,1)";
  let fliegt = false, getippt = "", vonListe = "", listeY = 0;
  const weich = (p) => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const KOPF_NAME = "verl-name";
  const sxW = (e) => { const v = e ? parseFloat(getComputedStyle(e).getPropertyValue("--sx-w")) : NaN; return isFinite(v) && v > 0 ? v : 0; };
  function strichSetzen(nk, w) {
    if (!nk || !(w > 0)) return; nk.__w = w;
    for (const sv of nk.querySelectorAll(".sx-bild svg")) {
      const r = sv.getBoundingClientRect(), vb = sv.viewBox && sv.viewBox.baseVal;
      if (!vb || !vb.width || !vb.height || !r.width || !r.height) continue;
      const s = Math.sqrt((r.width / vb.width) * (r.height / vb.height)) || 1;
      sv.style.setProperty("--sx-w", (w / s).toFixed(4) + "px");
    }
  }
  function strichLauf(nk, von, zu) {
    if (!nk || !(von > 0)) return; zu = zu > 0 ? zu : von; const t0 = performance.now();
    const lauf = (jetzt) => { if (!nk.isConnected) return; const q = Math.min(1, (jetzt - t0) / FLUG); strichSetzen(nk, von + (zu - von) * weich(q)); if (q < 1) requestAnimationFrame(lauf); };
    strichSetzen(nk, von); requestAnimationFrame(lauf);
  }
  const rechteck = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
  function flieger() {
    const f = el("div", "ca-flieger"); f.setAttribute("aria-hidden", "true"); document.body.appendChild(f);
    const vv = window.visualViewport;
    if (vv) { const o0 = vv.offsetTop; const mit = () => { if (!f.isConnected) return; const d = vv.offsetTop - o0; f.style.transform = d ? "translateY(" + d.toFixed(1) + "px)" : ""; requestAnimationFrame(mit); }; requestAnimationFrame(mit); }
    return f;
  }
  function flugBild(f, src, r, deck) {
    const i = el("img"); i.alt = ""; i.src = src || "";
    i.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;opacity:" + deck;
    f.appendChild(i); return i;
  }
  function fliegen(a, b, von, nach, aDeck, bDeck, fertig) {
    const t0 = performance.now();
    const setz = (e, r) => { e.style.left = r.left + "px"; e.style.top = r.top + "px"; e.style.width = r.width + "px"; e.style.height = r.height + "px"; };
    const bild = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / FLUG)), w = weich(p), s = von, zz = nach() || s;
      const r = { left: s.left + (zz.left - s.left) * w, top: s.top + (zz.top - s.top) * w, width: s.width + (zz.width - s.width) * w, height: s.height + (zz.height - s.height) * w };
      setz(a, r); setz(b, r);
      const x = Math.max(0, Math.min(1, (p - .3) / .7));
      a.style.opacity = String(aDeck * (1 - x)); b.style.opacity = String(bDeck * x);
      if (p < 1) requestAnimationFrame(bild); else fertig();
    };
    requestAnimationFrame(bild);
  }
  const PFEIL_W = 40;
  let kopfOben = 0;
  const KOPF_MERK = "kopf_oben";
  function obenMessen() {
    let m = NaN; try { m = parseFloat(localStorage.getItem(KOPF_MERK)); } catch (x) {   }
    const s = (window.visualViewport ? window.visualViewport.offsetTop : 0) + kameraRand();
    kopfOben = isFinite(m) ? m + (window.visualViewport ? window.visualViewport.offsetTop : 0) : s;
  }
  function kameraRand() { const p = document.createElement("div"); p.style.cssText = "position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden"; document.body.appendChild(p); const h = p.offsetHeight; p.remove(); return h; }
  function kopfMerken(top) { try { localStorage.setItem(KOPF_MERK, String(Math.round(top - (window.visualViewport ? window.visualViewport.offsetTop : 0)))); } catch (x) {   } }
  const teileVon = (el) => (el ? [...el.querySelectorAll(".sx-bild svg.sx-lauf, .sx-bild .sx-ersatz")].filter((x) => !x.parentElement.closest(".sx-ersatz")) : []);
  function nachfuehren(f, bilder, nk, kb, kn, fertig) {
    const ki = kb && kb.querySelector("img"), r = ki && ki.getBoundingClientRect();
    if (!r || !r.width) { if (kb) kb.style.visibility = ""; if (kn) kn.style.visibility = ""; fertig(); return; }
    kopfMerken(r.top);
    kb.style.visibility = "hidden"; if (kn) kn.style.visibility = "hidden";
    const D = 260, anis = [];
    for (const e of bilder) { const q = e.getBoundingClientRect(), dx = r.left - q.left, dy = r.top - q.top, sx = r.width / (q.width || r.width), sy = r.height / (q.height || r.height);
      if (Math.abs(dx) + Math.abs(dy) > .3 || Math.abs(sx - 1) > .005 || Math.abs(sy - 1) > .005) { e.style.transformOrigin = "0 0";
        anis.push(e.animate([{ transform: "none" }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")" }], { duration: D, easing: "ease-out", fill: "forwards" })); } }
    const ks = teileVon(nk), ns = teileVon(kn);
    if (nk && kn && ks.length && ks.length === ns.length) {
      ks.forEach((k, i) => {
        const q = k.getBoundingClientRect(), z = ns[i].getBoundingClientRect();
        if (!q.width || !q.height) return;
        const sp = q.height / (parseFloat(getComputedStyle(k).height) || q.height) || 1;
        const dx = (z.left - q.left) / sp, dy = (z.top - q.top) / sp, kx = z.width / q.width, ky = z.height / q.height;
        k.style.transformOrigin = "0 0";
        anis.push(k.animate([{ transform: "none" }, { transform: "translate(" + dx.toFixed(2) + "px," + dy.toFixed(2) + "px) scale(" + kx.toFixed(4) + "," + ky.toFixed(4) + ")" }], { duration: D, easing: "ease-out", fill: "forwards" }));
      });
    } else if (nk && kn) { const q = nk.getBoundingClientRect(), z = kn.getBoundingClientRect(), dx = z.right - q.right, dy = z.top - q.top, alt = getComputedStyle(nk).transform;
      const von = alt && alt !== "none" ? alt : "none";
      if (Math.abs(dx) + Math.abs(dy) > .5) anis.push(nk.animate([{ transform: von }, { transform: "translate(" + dx + "px," + dy + "px)" + (von === "none" ? "" : " " + von) }], { duration: D, easing: "ease-out", fill: "forwards" })); }
    const strich = (wurzel) => { const p = wurzel && wurzel.querySelector(".sx-bild path"); return p ? parseFloat(getComputedStyle(p).strokeWidth) || 0 : 0; };
    const vonW = nk ? (nk.__w || strich(nk)) : 0, zuW = kn ? strich(kn) : 0, t0 = performance.now();
    const los = () => {
      kb.style.visibility = ""; if (kn) kn.style.visibility = "";
      f.style.visibility = "hidden";
      fertig();
    };
    const schritt = (jetzt) => {
      const p = Math.min(1, (jetzt - t0) / D);
      if (nk && vonW > 0 && zuW > 0) strichSetzen(nk, vonW + (zuW - vonW) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(schritt); else requestAnimationFrame(los);
    };
    requestAnimationFrame(schritt);
  }
  function kopfZiel(s) { return { left: PFEIL_W, top: kopfOben, width: s.width, height: s.height }; }
  function stilMit(von, nach) {
    const a = von.querySelectorAll(".emo, .sx-ersatz"), b = nach.querySelectorAll(".emo, .sx-ersatz");
    for (let i = 0; i < a.length && i < b.length; i++) { const f = getComputedStyle(a[i]).filter; if (f && f !== "none") { b[i].style.filter = f; b[i].style.webkitFilter = f; } }
  }
  const KOPF_SX = 11;
  const buchH = (n) => { let h = 0; if (n) for (const v of n.querySelectorAll(".sx-bild svg")) h = Math.max(h, v.getBoundingClientRect().height); return h; };
  const sxVon = (n) => { const h = buchH(n); return h > 2 ? h / 1.35 : KOPF_SX; };
  function nameFlieger(f, n, r) {
    const c = n.cloneNode(true); c.removeAttribute("id"); c.className = n.className + " ca-flug-name";
    const fc = n.isConnected ? getComputedStyle(n).color : n.__farbe; if (fc) c.style.color = fc;
    if (n.isConnected) stilMit(n, c);
    for (const p of c.querySelectorAll(".sx-bild path")) { p.removeAttribute("vector-effect"); p.style.vectorEffect = "none"; }
    c.style.left = r.left + "px"; c.style.top = r.top + "px"; c.style.width = r.width + "px"; c.style.height = r.height + "px";
    f.appendChild(c); return c;
  }
  function pfeilFlieger(f) {
    const p = el("span", "ca-flug-pfeil");
    p.innerHTML = '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 1.5L2 10l8 8.5"/></svg>';
    p.style.cssText = "left:" + (PFEIL_W / 2 - 6) + "px;top:" + (kopfOben + 28) + "px";
    f.appendChild(p); return p;
  }
  function aufbauen() {
    const zu = $("b-verl-chat-zu"), name = $("verl-name"), blasen = $("verl-blasen"), ein = $("chat-leiste");
    if (blasen) { const b = [...blasen.children].slice(-8).reverse(); b.forEach((e, n) => e.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 200 + n * 70, easing: EASE, fill: "backwards" })); }
    if (ein) ein.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: 480, easing: EASE, fill: "backwards" });
  }
  let ausblend = [];
  function ausblendHalten(zeile, wert) { ausblend = ausblend.concat(...zeile.map((e) => e ? e.getAnimations() : [])); }
  function ausblendLoesen() { if (ausblend.length) { ausblend.forEach((a) => { try { a.cancel(); } catch (x) {   } }); ausblend = []; } }
  { const c = document.getElementById("verl-detail"); if (c && window.MutationObserver) new MutationObserver(() => { if (c.classList.contains("weg")) ausblendLoesen(); }).observe(c, { attributes: true, attributeFilter: ["class"] }); }
  const zeileVon = (enc) => [...liste.querySelectorAll(":scope > .chat-zeile")].find((x) => x.dataset.enc === enc);
  const koepfe = () => [document.getElementById("ks2-kopf"), ...document.querySelectorAll("#s-haupt .kopf-zeile")].filter(Boolean);
  function rueckFlug(finde, src, start, nstart, nquelle, fertig) {
    let t = finde();
    if (!t || !t.img) return false;
    const ziel = rechteck(t.img);
    if (ziel.top + ziel.height < 0 || ziel.top > window.innerHeight) return false;
    fliegt = true;
    const f = flieger(), a = flugBild(f, src, start, 1), nk = nquelle && nstart ? nameFlieger(f, nquelle, nstart) : null;
    const verstecken = (x, an) => { if (x && x.img) x.img.style.visibility = an ? "hidden" : ""; if (x && x.nb) x.nb.style.visibility = an ? "hidden" : ""; };
    const setz = (e, r) => { e.style.left = r.left + "px"; e.style.top = r.top + "px"; e.style.width = r.width + "px"; e.style.height = r.height + "px"; };
    const misch = (s, z, w) => ({ left: s.left + (z.left - s.left) * w, top: s.top + (z.top - s.top) * w, width: s.width + (z.width - s.width) * w, height: s.height + (z.height - s.height) * w });
    let nziel = t.nb ? Object.assign(rechteck(t.nb), { sx: sxVon(t.nb) }) : null, iziel = ziel;
    const rW0 = sxW(nquelle) || 1;
    let wStart = teileVon(nquelle).map((k) => k.getBoundingClientRect());
    if (!wStart.length || wStart.some((r) => !r.width)) wStart = teileVon(nk).map((k) => k.getBoundingClientRect());
    const t0 = performance.now();
    const bild = (jetzt) => {
      const n = finde();
      if (n && n.img && n.img !== t.img) { verstecken(t, false); t = n; }
      verstecken(t, true);
      if (t.img && t.img.isConnected) iziel = rechteck(t.img);
      if (t.nb && t.nb.isConnected) { nziel = rechteck(t.nb); nziel.sx = sxVon(t.nb); }
      const p = Math.min(1, Math.max(0, (jetzt - t0) / FLUG)), w = weich(p);
      setz(a, misch(start, iziel, w));
      if (nk && nziel) {
        setz(nk, misch(nstart, nziel, w));
        const ks = teileVon(nk), zs = t.nb && t.nb.isConnected ? teileVon(t.nb) : [];
        if (ks.length && ks.length === zs.length && ks.length === wStart.length) {
          ks.forEach((k, i) => {
            const s0 = wStart[i], z = zs[i].getBoundingClientRect();
            k.style.transform = "none"; const roh = k.getBoundingClientRect();
            if (!roh.width || !roh.height) return;
            const L = s0.left + (z.left - s0.left) * w, T = s0.top + (z.top - s0.top) * w, W = s0.width + (z.width - s0.width) * w, H = s0.height + (z.height - s0.height) * w;
            k.style.transformOrigin = "0 0";
            k.style.transform = "translate(" + (L - roh.left).toFixed(2) + "px," + (T - roh.top).toFixed(2) + "px) scale(" + (W / roh.width).toFixed(4) + "," + (H / roh.height).toFixed(4) + ")";
          });
        } else {
          const bi = nk.querySelector(".sx-bild"), sc = 1 + (nziel.sx / KOPF_SX - 1) * w;
          if (bi) { if (!bi.style.width) { bi.style.width = bi.getBoundingClientRect().width + "px"; bi.style.flex = "none"; } bi.style.transformOrigin = "right center"; bi.style.transform = "scale(" + sc.toFixed(3) + ")"; }
          for (const e of nk.querySelectorAll(".sx-ersatz")) e.style.setProperty("--sx-h", (KOPF_SX / sc).toFixed(2) + "px");
        }
        { const zw = (t.nb && sxW(t.nb)) || rW0; strichSetzen(nk, rW0 + (zw - rW0) * w); }
      }
      if (p < 1) requestAnimationFrame(bild); else { verstecken(t, false); f.remove(); fliegt = false; if (fertig) fertig(); }
    };
    requestAnimationFrame(bild);
    return true;
  }
  verlaufKontaktZeigen = ((alt) => function (enc) {
    const z = zeileVon(enc), img = z && z.querySelector("img.ca-streifen"), tv = $("t-verl");
    const vonZeile = getippt === enc; getippt = ""; vonListe = "";
    const ohne = () => { const r = alt.apply(this, arguments); try { kopfSetzen(); setTimeout(kopfSetzen, 120); } catch (x) {   } return r; };
    if (!vonZeile || fliegt || ruhig() || !z || !img || !img.src || liste.classList.contains("weg") || !tv || tv.classList.contains("weg")) return ohne();
    fliegt = true; vonListe = enc; listeY = window.scrollY; obenMessen();
    const tasta = null;
    const start = rechteck(img), f = flieger(), zr = rechteck(z), nb = z.querySelector(".ca-kopf > .verl-name");
    const a = flugBild(f, img.src, start, 1), b = flugBild(f, img.src, start, 0);
    const nr = nb ? rechteck(nb) : null, nk = nb ? nameFlieger(f, nb, nr) : null, ny = nr ? kopfOben + (nr.top - zr.top) - nr.top : 0;
    const pf = pfeilFlieger(f);
    if (nk) { nb.style.visibility = "hidden";
      const bi = nk.querySelector(".sx-bild"), bh = buchH(nk), sk = bh > 2 ? KOPF_SX * 1.35 / bh : 1, innen = bi ? bi.getBoundingClientRect().width * sk : 0;
      if (bi) { bi.style.width = bi.getBoundingClientRect().width + "px"; bi.style.flex = "none"; }
      for (const e of nk.querySelectorAll(".sx-ersatz")) e.style.setProperty("--sx-h", (KOPF_SX / sk).toFixed(2) + "px");
      const breitMax = window.innerWidth - PFEIL_W - 22, zielB = Math.min(breitMax, Math.max(nr.width, innen + 30)), rechts = nr.left + nr.width;
      nk.animate([{ transform: "none", left: nr.left + "px", width: nr.width + "px" }, { transform: "translateY(" + ny + "px)", left: (rechts - zielB) + "px", width: zielB + "px" }], { duration: FLUG, easing: EASE, fill: "forwards" });
      if (bi && Math.abs(sk - 1) > .02) { bi.style.transformOrigin = "right center";
        const tx = innen > zielB - 30 ? innen - (zielB - 30) : 0;
        bi.animate([{ transform: "none" }, { transform: "translateX(" + tx.toFixed(1) + "px) scale(" + sk.toFixed(3) + ")" }], { duration: FLUG, easing: EASE, fill: "forwards" }); }
      strichLauf(nk, sxW(nb), sxW(document.getElementById(KOPF_NAME))); }
    pf.animate([{ opacity: 0, transform: "translateX(-18px)" }, { opacity: 0, transform: "translateX(-18px)", offset: .35 }, { opacity: 1, transform: "none" }], { duration: FLUG, easing: EASE, fill: "forwards" });
    img.style.visibility = "hidden";
    tv.animate([{ opacity: 1, transform: "none", filter: "none" }, { opacity: 0, transform: "scale(.95)", filter: "blur(3px)" }], { duration: FLUG, easing: EASE, fill: "forwards" });
    koepfe().forEach((k) => k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLUG, easing: EASE, fill: "forwards" }));
    const args = arguments, self = this;
    fliegen(a, b, start, () => kopfZiel(start), 1, 1, () => {
      try { alt.apply(self, args); kopfSetzen(); } finally {
        if (tasta) setTimeout(() => tasta.remove(), 0);
        { const kn0 = $("verl-name"); if (kn0) kn0.style.visibility = "hidden"; kopfBild.style.visibility = "hidden"; }
        tv.getAnimations().forEach((x) => x.cancel()); ausblendLoesen(); ausblendHalten(koepfe()); img.style.visibility = "";
        try { aufbauen(); } catch (x) {   }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          nachfuehren(f, [a, b], nk, kopfBild, $("verl-name"), () => {
            requestAnimationFrame(() => { f.remove(); fliegt = false; });
            setTimeout(() => { f.remove(); fliegt = false; }, 400);
          });
        }));
      }
    });
  })(verlaufKontaktZeigen);
  {
    const zu = $("b-verl-chat-zu");
    if (zu && zu.onclick) {
      const alt = zu.onclick;
      zu.onclick = function () {
        const enc = typeof verlaufKontakt !== "undefined" ? verlaufKontakt : null;
        const mit = vonListe === enc && !fliegt && !ruhig() && enc && kopfImg.src && !kopfBild.classList.contains("weg");
        const start = mit ? rechteck(kopfImg) : null, src = mit ? kopfImg.src : "", y = listeY, kn = $("verl-name"), nstart = mit && kn ? rechteck(kn) : null;
        vonListe = "";
        const nq = mit && kn ? kn.cloneNode(true) : null;
        if (nq) { nq.__farbe = getComputedStyle(kn).color; stilMit(kn, nq); }
        const w = alt.apply(this, arguments);
        try { kopfSetzen(); } catch (x) {   }
        if (!mit) return w;
        window.scrollTo(0, y);
        const finde = () => { const z = zeileVon(enc); return z ? { img: z.querySelector("img.ca-streifen"), nb: z.querySelector(".ca-kopf > .verl-name") } : null; };
        if (rueckFlug(finde, src, start, nstart, nq)) { $("t-verl").animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLUG * .8, easing: "ease-out" }); koepfe().forEach((k) => k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLUG * .8, easing: "ease-out" })); }
        return w;
      };
    }
  }
  setInterval(() => { try { if (detail && detail.classList.contains("pb-mit-bild") && (detail.classList.contains("weg") || !verlaufKontakt)) kopfSetzen(); } catch (x) {   } }, 500);
  try { if (!liste.classList.contains("weg")) umstellen(); } catch (x) {   }

  const PASSEN = [["#verl-detail .verl-kopf #verl-name", .82, true], ["#m-name", 1, true, true], ["#kf-box .kf-name", .72, false]];
  function einpassen() {
    for (const [sel, min, eineZeile, skalieren] of PASSEN) {
      const n = document.querySelector(sel);
      if (!n || n.offsetParent === null || !n.classList.contains("sx-an")) continue;
      const bild = n.querySelector(".sx-bild"); if (!bild) continue;
      const merk = n.textContent + "|" + n.clientWidth;
      if (n.dataset.passt === merk) continue;
      n.style.removeProperty("--sx-h");
      if (skalieren) {
        const b = bild.style; b.transform = ""; b.margin = ""; b.width = ""; b.flexShrink = "0"; b.flexWrap = "nowrap"; b.transformOrigin = "center"; b.justifyContent = "center";
        const pl2 = parseFloat(getComputedStyle(n).paddingLeft) || 0, frei = n.clientWidth - pl2 - 4;
        let f = frei / bild.scrollWidth;
        if (f < .5) {
          b.flexShrink = "1"; b.flexWrap = "wrap";
          const zeilen = new Map(); for (const w of bild.children) { const t = w.offsetTop; zeilen.set(t, (zeilen.get(t) || 0) + w.offsetWidth + (parseFloat(getComputedStyle(w).marginRight) || 0)); }
          const breit = Math.max(...zeilen.values()); b.width = Math.ceil(breit) + "px"; b.flexShrink = "0";
          f = frei / breit;
        }
        if (f < 1) { b.transform = "scale(" + f.toFixed(3) + ")"; const hh = bild.offsetHeight; b.marginTop = b.marginBottom = (-(hh * (1 - f)) / 2).toFixed(1) + "px"; }
        n.dataset.passt = merk; continue;
      }
      const basis = parseFloat(getComputedStyle(n).getPropertyValue("--sx-h")) || 16;
      const pl = parseFloat(getComputedStyle(n).paddingLeft) || 0, platz = () => n.clientWidth - pl - 2;
      bild.style.flexWrap = "nowrap";
      let h = basis;
      while (bild.scrollWidth > platz() && h > basis * min) { h -= .5; n.style.setProperty("--sx-h", h + "px"); }
      if (!eineZeile) bild.style.flexWrap = bild.scrollWidth > platz() ? "" : "nowrap";
      n.dataset.passt = merk;
    }
  }
  setInterval(einpassen, 500);
  window.namenEinpassen = einpassen;
  window.addEventListener("resize", einpassen);
})();

(function () {
  "use strict";
  function pruefen() {
    if (document.hidden) return;
    for (const n of document.querySelectorAll("#verl-liste.ansicht-streifen .ca-kopf > b")) {
      const b = n.querySelector(".sx-bild"); if (!b || n.offsetParent === null) continue;
      const zuviel = Math.ceil(b.scrollWidth - n.clientWidth + 14), an = zuviel > 16;
      n.classList.toggle("laeuft", an);
      if (an) { n.style.setProperty("--lauf", -zuviel + "px"); n.style.setProperty("--lauf-zeit", (5 + zuviel / 28).toFixed(1) + "s"); }
    }
  }
  setInterval(pruefen, 1000);
  window.addEventListener("resize", pruefen);
})();
