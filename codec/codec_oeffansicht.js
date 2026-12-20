(function () {
  "use strict";
  const liste = document.getElementById("oeffr-liste");
  if (!liste) return;
  const HALTEN = 280, AUF = 620, ZU = 260, FAHRT = 300, PRO = 12;
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const teile = (e) => (window.codecFoto ? window.codecFoto.teilen(e.text) : { text: e.text || "", bild: null });
  const fotoEl = (src) => { const i = document.createElement("img"); i.className = "oeffr-foto"; i.alt = "Foto"; i.src = src;
    i.addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); window.codecFoto.grossZeigen(src); }); return i; };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const ruhig = () => document.documentElement.classList.contains("ruhig") || !Element.prototype.animate;
  const daten = () => (verlauf && verlauf.oeff ? verlauf.oeff : []).concat((verlauf && verlauf.oeffPh ? verlauf.oeffPh : [])
    .map((p) => ({ ph: p.h, ich: !!p.ich, von: p.n || null, t: p.t }))).sort((a, b) => b.t - a.t);
  const PLATZ_TEXT = "Foto-Beitrag – noch nicht gescannt. Im Kurier antippen und hier scannen.";
  const restVon = (e) => Math.max(0, Math.min(1, (e.t + OEFF_STUNDEN * STUNDE_MS - Date.now()) / (OEFF_STUNDEN * STUNDE_MS)));
  const restStd = (e) => Math.max(0, Math.ceil(restVon(e) * OEFF_STUNDEN));
  const nameVonE = (e) => (e.ich ? "Du" : e.von || "Unbekannt");
  const schluessel = (e) => (e.ich ? "ich" : e.von || "") + "|" + e.t;
  let neuSet = new Set();
  const istNeu = (e) => e.neu || neuSet.has(schluessel(e));

  let fenster = null, offenSchl = "";
  function zielRechteck(box) {
    let W = Math.min(window.innerWidth - 24, 460);
    if (box.__fotoForm) W = Math.max(Math.min(W, 220), Math.min(W, Math.floor(window.innerHeight * .64 * box.__fotoForm)));
    box.style.width = W + "px";
    const H = Math.min(box.scrollHeight, window.innerHeight * .88);
    return { left: (window.innerWidth - W) / 2, top: Math.max(12, (window.innerHeight - H) / 2), width: W, height: H };
  }
  function setz(box, r) { box.style.left = r.left + "px"; box.style.top = r.top + "px"; box.style.width = r.width + "px"; box.style.height = r.height + "px"; }
  function bewegen(box, von, nach, dauer) {
    if (ruhig()) return null;
    box.classList.add("waechst");
    const s = Math.max(.05, von.width / (nach.width || 1)), dx = von.left - nach.left, dy = von.top - nach.top;
    const unten = Math.max(0, nach.height - Math.min(nach.height, von.height / s));
    box.style.transformOrigin = "0 0";
    const a = box.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(" + s + ")", clipPath: "inset(0 0 " + unten.toFixed(1) + "px 0)", opacity: .85 },
      { transform: "none", clipPath: "inset(0 0 0 0)", opacity: 1 }], { duration: dauer, easing: EASE });
    a.addEventListener("finish", () => box.classList.remove("waechst"));
    return a;
  }
  function oeffnen(p, still) {
    const e = p.__om; if (!e) return;
    schliessen(true);
    const schleier = el("div", "om-schleier"); schleier.id = "om-schleier";
    const box = el("div", "om-fenster tipp" + (e.ich ? " om-ich" : "")); box.id = "om-fenster"; box.setAttribute("role", "dialog");
    const inhalt = el("div", "om-inhalt");
    const tf = teile(e);
    let fotoKasten = null;
    if (tf.bild) {
      box.classList.add("mitfoto");
      const f = el("div", "om-foto om-fenster-foto"), img = document.createElement("img"); fotoKasten = f;
      const form = (v) => { f.style.aspectRatio = v.toFixed(4) + " / 1"; box.__fotoForm = v; };
      img.alt = ""; img.draggable = false; form(formVon(tf.bild));
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const v = img.naturalWidth / img.naturalHeight; fotoForm.set(tf.bild, v); form(v);
        if (fenster && fenster.box === box) setz(box, zielRechteck(box));
      };
      img.src = tf.bild; f.appendChild(img); inhalt.appendChild(f);
    }
    const z = el("div", "om-zeile"), wer = el("div", "om-wer");
    wer.appendChild(el("b", "om-name", nameVonE(e)));
    const meta = el("span", "om-meta", oeffVorText(e.t) + " · noch " + restStd(e) + " Std."); if (istNeu(e)) meta.appendChild(el("span", "om-neu", "NEU"));
    wer.appendChild(meta); z.appendChild(wer); inhalt.appendChild(z);
    if (e.ich && e.code) { const q = el("button", "om-qr-knopf", "QR-Code anzeigen"); q.type = "button"; q.onclick = () => { schliessen(true); oeffQrZeigen(e.code, e.w, true); }; inhalt.appendChild(q); }
    if (tf.text) inhalt.appendChild(el("p", "oeff-t", tf.text));
    const leiste = el("div", "om-leiste"), a = el("div", "om-aktion");
    if (tf.text) { const k = el("button", "om-sym"); k.type = "button"; k.setAttribute("aria-label", "Kopieren"); k.appendChild(kopierSymbol()); k.onclick = () => textKopieren(tf.text); a.appendChild(k); }
    const w = el("button", "om-sym rot"); w.type = "button"; w.setAttribute("aria-label", "Beitrag entfernen"); w.appendChild(muellSymbol());
    w.onclick = async () => {
      document.documentElement.classList.add("frage-ueber");
      let ja = false;
      try { ja = await bestaetigen("Beitrag entfernen?", "Der Beitrag verschwindet nur auf diesem Gerät – für alle anderen bleibt er sichtbar, bis er abläuft.", "Entfernen"); }
      finally { document.documentElement.classList.remove("frage-ueber"); }
      if (!ja) return;
      schliessen(true);
      verlauf.oeff = (verlauf.oeff || []).filter((y) => y !== e);
      try { await verlaufSpeichern(); } catch (x) {   }
      oeffListeZeigen();
    };
    if (fotoKasten) { w.classList.add("om-foto-weg"); fotoKasten.appendChild(w); } else a.appendChild(w);
    if (a.children.length) { leiste.appendChild(a); inhalt.appendChild(leiste); }
    box.appendChild(inhalt);
    document.body.append(schleier, box);
    const von = (p.querySelector(".om-innen") || p).getBoundingClientRect();
    const ziel = zielRechteck(box); setz(box, ziel);
    fenster = { p, e, box, schleier };
    offenSchl = schluessel(e);
    if (still || ruhig()) { box.classList.add("da"); schleier.classList.add("da"); return; }
    requestAnimationFrame(() => schleier.classList.add("da"));
    const an = bewegen(box, von, ziel, AUF);
    const fertig = () => { if (fenster && fenster.box === box) box.classList.add("da"); };
    if (an) an.onfinish = fertig; else fertig();
  }
  function schliessen(sofort) {
    const f = fenster; if (!f) return;
    fenster = null; offenSchl = "";
    const { box, schleier, p } = f;
    if (sofort || ruhig() || !p.isConnected) { box.remove(); schleier.remove(); return; }
    box.classList.remove("da"); schleier.classList.remove("da");
    setTimeout(() => {
      const r = (p.querySelector(".om-innen") || p).getBoundingClientRect(), jetzt = box.getBoundingClientRect();
      const dx = r.left - jetzt.left, dy = r.top - jetzt.top, sx = r.width / (jetzt.width || 1), sy = r.height / (jetzt.height || 1);
      const an = box.animate([{ transform: "none", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + ")", opacity: .4 }], { duration: ZU, easing: EASE, fill: "forwards" });
      an.onfinish = () => { box.remove(); schleier.remove(); };
    }, 140);
    setTimeout(() => { box.remove(); schleier.remove(); }, 900);
  }
  document.addEventListener("click", (x) => {
    if (!fenster) return;
    if (x.target.closest && x.target.closest("#om-fenster button, #frage-schleier")) return;
    x.stopPropagation(); x.preventDefault(); schliessen();
  }, true);
  einenSchrittZurueck = ((alt) => function () {
    const frage = document.getElementById("frage-schleier");
    if (fenster && !(frage && !frage.classList.contains("weg"))) { schliessen(); return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  {
    const seite = document.getElementById("t-oeff");
    if (seite) new MutationObserver(() => { if (seite.classList.contains("weg")) { schliessen(true); neuSet = new Set(); } }).observe(seite, { attributes: true, attributeFilter: ["class"] });
  }

  let haeltGerade = false;
  touchWaechter(document, "touchmove", (x) => { if (haeltGerade && x.cancelable) x.preventDefault(); }, true);
  document.addEventListener("selectstart", (x) => { if (haeltGerade) x.preventDefault(); }, true);
  document.addEventListener("contextmenu", (x) => { if (haeltGerade) x.preventDefault(); }, true);
  function ausfahren(p, innen, tx) {
    const h0 = p.offsetHeight, r = p.getBoundingClientRect(), links = r.left + r.width / 2 < window.innerWidth / 2;
    const seite = links ? "right" : "left", breiter = Math.round(window.innerWidth * .25);
    p.style.height = h0 + "px"; p.classList.add("om-gross"); tx.classList.add("ganz");
    innen.style.transition = "none"; innen.style[seite] = -(1 + breiter) + "px"; innen.style.height = "auto";
    const voll = innen.scrollHeight, platz = window.innerHeight - r.top - 84;
    innen.style[seite] = "-1px"; innen.style.height = h0 + "px"; void innen.offsetHeight;
    innen.style.transition = "";
    p.__aus = { h0, seite };
    innen.style[seite] = -(1 + breiter) + "px";
    innen.style.height = Math.max(h0, Math.min(voll, platz)) + "px";
  }
  function einfahren(p, innen) {
    const a = p.__aus || { h0: p.offsetHeight, seite: "right" };
    innen.style.height = a.h0 + "px"; innen.style[a.seite] = "-1px";
    setTimeout(() => {
      p.classList.remove("om-gross"); p.style.height = ""; innen.style.height = ""; innen.style.left = ""; innen.style.right = "";
      const tx = innen.querySelector(".oeff-t"); if (tx) tx.classList.remove("ganz");
    }, ruhig() ? 0 : FAHRT);
  }
  function bedienung(p, innen) {
    let uhr = null, x0 = 0, y0 = 0, gehalten = false, schluck = false;
    const halten = () => {
      gehalten = true; haeltGerade = true;
      document.documentElement.classList.add("om-haelt");
      document.addEventListener("pointerup", loslassen, true); document.addEventListener("pointercancel", loslassen, true);
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {   }
      const tx = innen.querySelector(".oeff-t");
      if (!tx || tx.scrollHeight <= tx.clientHeight + 1) return;
      ausfahren(p, innen, tx);
    };
    const loslassen = () => {
      document.removeEventListener("pointerup", loslassen, true); document.removeEventListener("pointercancel", loslassen, true);
      clearTimeout(uhr); uhr = null;
      if (gehalten) {
        gehalten = false; schluck = true; setTimeout(() => { schluck = false; }, 450);
        setTimeout(() => { haeltGerade = false; document.documentElement.classList.remove("om-haelt"); }, 300);
        if (p.classList.contains("om-gross")) einfahren(p, innen);
      }
    };
    innen.addEventListener("pointerdown", (x) => {
      if (x.target.closest && x.target.closest("button")) return;
      x0 = x.clientX; y0 = x.clientY; gehalten = false;
      uhr = setTimeout(() => { uhr = null; halten(); }, HALTEN);
    });
    innen.addEventListener("pointermove", (x) => { if (uhr && Math.hypot(x.clientX - x0, x.clientY - y0) > 10) { clearTimeout(uhr); uhr = null; } });
    for (const n of ["pointerup", "pointercancel"]) innen.addEventListener(n, () => { if (!gehalten) { clearTimeout(uhr); uhr = null; } });
    innen.addEventListener("contextmenu", (x) => x.preventDefault());
    innen.addEventListener("click", (x) => {
      x.stopPropagation();
      if (schluck) { schluck = false; return; }
      if (x.target.closest && x.target.closest("button")) return;
      oeffnen(p);
    });
  }

  let seite = 0;
  const seiten = el("div"); seiten.id = "oeff-seiten"; seiten.className = "weg";
  const pfeil = (d, label) => { const b = el("button", "os-pfeil"); b.type = "button"; b.setAttribute("aria-label", label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; return b; };
  const zurueck = pfeil("M14.5 6l-6 6 6 6", "Vorige Seite"), vor = pfeil("M9.5 6l6 6-6 6", "Nächste Seite"), seitenText = el("span", "os-text");
  seiten.append(zurueck, seitenText, vor);
  liste.parentNode.insertBefore(seiten, liste.nextSibling);
  function blaettern(d) {
    seite += d; schliessen(true);
    try { oeffListeZeigen(); } catch (x) {   }
    try { window.scrollTo(0, 0); } catch (x) {   }
  }
  zurueck.onclick = () => blaettern(-1); vor.onclick = () => blaettern(1);

  const fotoForm = new Map();
  const formVon = (src) => fotoForm.get(src) || 4 / 3;
  function hoeheSchaetzen(e, breite) {
    if (e.ph) return 26 + 20 + Math.min(7, Math.ceil((PLATZ_TEXT.length * 9.5) / Math.max(60, breite - 24))) * 24.3 + 20 + 20;
    { const tf0 = teile(e); if (tf0.bild) return breite / formVon(tf0.bild); }
    const tf = teile(e), zeilen = Math.min(7, Math.max(1, Math.ceil(((tf.text || "").length * 9.5) / Math.max(60, breite - 24))));
    return 26 + 20 + zeilen * 24.3 + 20 + 20 + (tf.bild ? 138 : 0);
  }
  function kachel(e) {
    if (e.ph) {
      const p = el("div", "oeff-post om om-text om-platz" + (e.ich ? " om-ich" : ""));
      const innen = el("div", "om-innen");
      const zl = el("div", "om-zeile"), kopf = el("div", "oeff-kopf"); kopf.appendChild(el("b", "", nameVonE(e))); zl.appendChild(kopf); innen.appendChild(zl);
      innen.appendChild(el("p", "oeff-t", PLATZ_TEXT));
      const meta = el("span", "om-meta");
      meta.append(el("span", "", oeffVorText(e.t) + " ·"), el("span", "", "noch " + restStd(e) + " Std."));
      innen.appendChild(meta);
      p.appendChild(innen);
      const zeit = el("i", "om-zeit"), rest = el("b"); rest.style.width = (restVon(e) * 100).toFixed(1) + "%"; zeit.appendChild(rest); p.appendChild(zeit);
      return p;
    }
    const tfb = teile(e);
    if (tfb.bild) {
      const p = el("div", "oeff-post om om-bild" + (e.ich ? " om-ich" : "") + (istNeu(e) ? " neu" : ""));
      const innen = el("div", "om-innen"), f = el("div", "om-foto om-kachel-foto"), img = document.createElement("img");
      img.alt = ""; img.draggable = false;
      const form = (v) => { f.style.aspectRatio = Math.max(.68, Math.min(1.5, v)).toFixed(3) + " / 1"; };
      form(formVon(tfb.bild));
      img.onload = () => { if (img.naturalWidth && img.naturalHeight) { const v = img.naturalWidth / img.naturalHeight; fotoForm.set(tfb.bild, v); form(v); } };
      img.src = tfb.bild; f.appendChild(img); innen.appendChild(f);
      const u = el("div", "om-unten"), zl = el("div", "om-zeile"), kopf = el("div", "oeff-kopf");
      kopf.appendChild(el("b", "", nameVonE(e))); zl.appendChild(kopf); u.appendChild(zl);
      const meta = el("span", "om-meta");
      meta.append(el("span", "", oeffVorText(e.t) + " ·"), el("span", "", "noch " + restStd(e) + " Std."));
      if (istNeu(e)) meta.appendChild(el("span", "om-neu", "NEU"));
      u.appendChild(meta); innen.appendChild(u);
      p.appendChild(innen);
      const zeit = el("i", "om-zeit"), rest = el("b"); rest.style.width = (restVon(e) * 100).toFixed(1) + "%"; zeit.appendChild(rest); p.appendChild(zeit);
      p.__om = e;
      bedienung(p, innen);
      return p;
    }
    const p = el("div", "oeff-post om om-text" + (e.ich ? " om-ich" : "") + (istNeu(e) ? " neu" : ""));
    const innen = el("div", "om-innen");
    const zl = el("div", "om-zeile"), kopf = el("div", "oeff-kopf"); kopf.appendChild(el("b", "", nameVonE(e))); zl.appendChild(kopf); innen.appendChild(zl);
    { const tf = teile(e); if (tf.bild) innen.appendChild(fotoEl(tf.bild)); if (tf.text || !tf.bild) innen.appendChild(el("p", "oeff-t", tf.text || "")); }
    const meta = el("span", "om-meta");
    meta.append(el("span", "", oeffVorText(e.t) + " ·"), el("span", "", "noch " + restStd(e) + " Std."));
    if (istNeu(e)) meta.appendChild(el("span", "om-neu", "NEU"));
    innen.appendChild(meta);
    p.appendChild(innen);
    const zeit = el("i", "om-zeit"), rest = el("b"); rest.style.width = (restVon(e) * 100).toFixed(1) + "%"; zeit.appendChild(rest); p.appendChild(zeit);
    p.__om = e;
    bedienung(p, innen);
    return p;
  }
  function mosaik() {
    const alle = daten();
    liste.textContent = "";
    if (!alle.length) { liste.classList.remove("ansicht-mosaik"); seiten.classList.add("weg"); schliessen(true); return; }
    liste.classList.add("ansicht-mosaik");
    const zahl = Math.max(1, Math.ceil(alle.length / PRO));
    seite = Math.max(0, Math.min(zahl - 1, seite));
    seiten.classList.toggle("weg", zahl < 2);
    seitenText.textContent = "Seite " + (seite + 1) + " von " + zahl;
    zurueck.disabled = seite === 0; vor.disabled = seite >= zahl - 1;
    const hier = alle.slice(seite * PRO, seite * PRO + PRO);
    const sp = [el("div", "om-spalte"), el("div", "om-spalte")], hoch = [0, 0];
    const breite = Math.max(120, ((liste.clientWidth || (window.innerWidth - 28)) - 8) / 2);
    liste.append(sp[0], sp[1]);
    let wieder = null;
    for (const e of hier) {
      const p = kachel(e);
      const i = hoch[0] <= hoch[1] ? 0 : 1;
      hoch[i] += hoeheSchaetzen(e, breite) + 8;
      sp[i].appendChild(p);
      if (offenSchl && schluessel(e) === offenSchl) wieder = p;
    }
    if (offenSchl) { schliessen(true); if (wieder) oeffnen(wieder, true); }
  }
  const zeile = el("div"); zeile.id = "oeff-zeile";
  const anzahl = el("span", "kon-anzahl oeff-anzahl"); zeile.appendChild(anzahl);
  liste.parentNode.insertBefore(zeile, liste);
  function anzahlSetzen() { const n = daten().length; anzahl.textContent = n + (n === 1 ? " Beitrag" : " Beiträge"); }
  function namenPruefen() {
    for (const b of liste.querySelectorAll(".oeff-kopf > b")) b.classList.toggle("zulang", b.scrollWidth > b.clientWidth + 1);
  }
  function namenSpaeter() { requestAnimationFrame(namenPruefen); setTimeout(namenPruefen, 150); setTimeout(namenPruefen, 700); }
  window.addEventListener("resize", namenSpaeter);
  oeffListeZeigen = ((alt) => function () {
    try { const n = daten().filter((e) => e.neu).map(schluessel); if (n.length) neuSet = new Set(n); } catch (x) {   }
    const r = alt.apply(this, arguments);
    try { mosaik(); } catch (x) {   }
    try { namenSpaeter(); } catch (x) {   }
    try { anzahlSetzen(); } catch (x) {   }
    return r;
  })(oeffListeZeigen);
  try { anzahlSetzen(); } catch (x) {   }
})();
