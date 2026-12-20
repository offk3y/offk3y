(function () {
  "use strict";
  const liste = document.getElementById("oeff-liste");
  if (!liste) return;
  const HALTEN = 280;
  for (const id of ["druck-schleier", "druck-menue"]) { const d = document.getElementById(id); if (d && d.parentNode !== document.body) document.body.appendChild(d); }
  const AUF = 620, ZU = 260;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const mitLinks = (e, t) => { e.appendChild(window.textMitLinks ? window.textMitLinks(t) : document.createTextNode(t)); return e; };
  const ruhig = () => document.documentElement.classList.contains("ruhig") || !Element.prototype.animate;
  const EASE = "cubic-bezier(.2,.8,.2,1)";

  const nachtFertig = new Map();
  function seedVon(s) { let x = 7; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; }
  function farbe(f, an) { if (!f) return; f.classList.remove("laeuft"); void f.offsetWidth; f.classList.toggle("echt", an); if (an) f.classList.add("laeuft"); }
  function fotoBauen(e, frei) {
    const f = el("div", "om-foto");
    const v = e.w && e.h ? e.w / e.h : 4 / 3;
    f.style.aspectRatio = (frei ? Math.max(.56, Math.min(1.25, v)) : Math.max(.68, Math.min(1.5, v))).toFixed(3) + " / 1";
    const n = el("img", "nacht"), w = el("img", "echt"); n.alt = w.alt = ""; n.draggable = w.draggable = false;
    f.append(n, w, el("i", "om-strahl"));
    if (e.video && window.videoPlayZeichen) {
      const pl = el(frei ? "button" : "span", "om-play" + (frei ? "" : " klein")); pl.innerHTML = window.videoPlayZeichen();
      if (frei) { pl.type = "button"; pl.setAttribute("aria-label", "Video abspielen / anhalten"); pl.onclick = (x) => { x.stopPropagation(); vnUmschalten(f, e); }; }
      f.appendChild(pl);
    }
    if (e.br || e.bweg) { f.classList.add("fehlt"); f.textContent = e.br ? "Foto lädt …" : "Foto nicht mehr da"; return f; }
    const fertig = nachtFertig.get(e.bild);
    if (fertig) { n.src = fertig.nacht; w.src = fertig.echt; }
    else if (window.fotoUrlHolen) window.fotoUrlHolen(e.bild).then((u) => {
      if (!u) { f.classList.add("fehlt"); f.textContent = "Foto nicht mehr da"; return; }
      const i = new Image();
      i.onload = () => {
        let nacht = u;
        try { if (window.nachtFoto) nacht = window.nachtFoto(i, seedVon(String(e.bild))); } catch (x) {   }
        nachtFertig.set(e.bild, { nacht, echt: u }); n.src = nacht; w.src = u;
      };
      i.src = u;
    }).catch(() => f.classList.add("fehlt"));
    return f;
  }
  async function vnStarten(f, e, ton, gilt) {
    if (!e.video || !f || f.querySelector("video.om-video") || !window.fotoUrlHolen) return;
    let u = await window.fotoUrlHolen(e.video);
    if (!u && e.vr && window.medienVideoSichern) {
      try { await window.medienVideoSichern(e.video, e.vr, e.vs, e.vm); u = await window.fotoUrlHolen(e.video); } catch (x) { u = null; }
    }
    if (!u || !f.isConnected || (gilt && !gilt())) return;
    const v = el("video", "om-video"); v.setAttribute("playsinline", ""); v.loop = true; v.disablePictureInPicture = true; v.muted = !ton; if (!ton) v.setAttribute("muted", ""); v.src = u;
    const pl = f.querySelector(".om-play");
    const zeigen = () => {
      if (!pl || !window.videoPlayZeichen) return;
      const laeuft = !v.paused && !v.muted;
      pl.innerHTML = laeuft && window.videoPauseZeichen ? window.videoPauseZeichen() : window.videoPlayZeichen();
      pl.classList.toggle("leise", !v.paused);
      pl.classList.toggle("laeuft", laeuft);
    };
    v.addEventListener("play", zeigen); v.addEventListener("pause", zeigen); v.addEventListener("volumechange", zeigen);
    f.insertBefore(v, pl || null);
    v.play().then(zeigen).catch(() => { v.muted = true; v.play().then(zeigen).catch(zeigen); });
  }
  function vnUmschalten(f, e) {
    const v = f.querySelector("video.om-video");
    if (!v) { vnStarten(f, e, true); return; }
    if (v.paused || v.muted) { v.muted = false; v.play().catch(() => {   }); } else v.pause();
  }
  const restVon = (e) => Math.max(0, Math.min(1, (e.t + OEFF_MS - Date.now()) / OEFF_MS));
  const schluessel = (e) => e.von + "|" + e.t;

  let fenster = null;
  let offenSchl = "";
  function zielRechteck(box) {
    let W = Math.min(window.innerWidth - 24, 460);
    const f = box.querySelector(".om-buehne .om-foto");
    if (f) {
      box.style.width = W + "px";
      const fw = f.getBoundingClientRect().width;
      if (fw > 0 && fw + 2 < W) { W = fw + 2; box.style.width = W + "px"; }
    }
    const H = Math.min(box.scrollHeight, window.innerHeight * .88);
    return { left: (window.innerWidth - W) / 2, top: Math.max(12, (window.innerHeight - H) / 2), width: W, height: H };
  }
  function nameLauf(box) {
    const n = box && box.isConnected && box.querySelector(".om-wer .om-name"), b = n && n.querySelector(".sx-bild");
    if (!b) return;
    const zuviel = Math.ceil(b.scrollWidth - n.clientWidth + 14), an = zuviel > 16;
    n.classList.toggle("laeuft", an);
    if (an) { n.style.setProperty("--lauf", -zuviel + "px"); n.style.setProperty("--lauf-zeit", (5 + zuviel / 28).toFixed(1) + "s"); }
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
  function oeffnen(p, art, still, behalten) {
    const t = p.__om; if (!t) return;
    schliessen(true, behalten);
    const e = t.e, tipp = art === "tipp";
    if (tipp && window.oeffGesehen) { window.oeffGesehen(e); p.classList.remove("om-etikett-an"); const et = p.querySelector(".om-etikett"); if (et) et.remove(); }
    const schleier = el("div", "om-schleier"); schleier.id = "om-schleier";
    const box = el("div", "om-fenster" + (tipp ? " tipp" : " halten") + (e.von === "ich" ? " om-ich" : "") + (p.classList.contains("om-gold") ? " om-gold" : "")); box.id = "om-fenster";
    box.setAttribute("role", "dialog");
    const inhalt = el("div", "om-inhalt");
    let foto = null;
    const kopfZeile = () => {
      const wer = el("div", "om-wer"), oben = el("div", "om-wer-oben");
      oben.appendChild(el("b", "om-name", e.von === "ich" ? "Du" : nameVon(e.von)));
      wer.appendChild(oben);
      const meta = el("span", "om-meta", vorText(e.t) + " · noch " + restStunden(e.t) + " Std."); if (window.oeffIstNeu ? window.oeffIstNeu(e) : e.neu) meta.appendChild(el("span", "om-neu", "NEU"));
      wer.appendChild(meta); return wer;
    };
    if (tipp && e.bild) {
      const b = el("div", "om-buehne");
      foto = fotoBauen(e, true); b.appendChild(foto);
      const o = el("div", "om-oben"); o.appendChild(kopfZeile()); b.appendChild(o);
      if (e.text) { const u = el("div", "om-auf"); u.appendChild(mitLinks(el("p", "oeff-t"), e.text)); b.appendChild(u); }
      inhalt.appendChild(b);
    } else {
      if (tipp) { const z = el("div", "om-zeile"); z.appendChild(kopfZeile()); inhalt.appendChild(z); }
      if (e.bild) { foto = fotoBauen(e, true); inhalt.appendChild(foto); }
      if (t.qr && tipp) { const q = el("button", "om-qr-knopf", "QR-Code anzeigen"); q.type = "button"; q.onclick = () => { schliessen(true); oeffZeigen(e); }; inhalt.appendChild(q); }
      if (e.text) inhalt.appendChild(tipp ? mitLinks(el("p", "oeff-t"), e.text) : el("p", "oeff-t", e.text));
    }
    if (tipp) {
      const kn = el("div", "om-knoepfe");
      if (e.text) { const k = el("button", "om-sym"); k.type = "button"; k.setAttribute("aria-label", "Kopieren"); k.appendChild(kopierSymbol()); k.onclick = () => textKopieren(e.text); kn.appendChild(k); }
      const w = el("button", "om-sym rot"); w.type = "button"; w.setAttribute("aria-label", "Beitrag entfernen"); w.appendChild(muellSymbol());
      w.onclick = async () => {
        document.documentElement.classList.add("frage-ueber");
        let ja = false, alle = false;
        try {
          if (e.von === "ich" && e.mid && window.loeschWahl) {
            const w = await window.loeschWahl("Beitrag löschen?", "Wähle unten: nur bei dir oder bei allen, die ihn bekommen haben – mit Reaktionen und Kommentaren. Das lässt sich nicht rückgängig machen.");
            ja = !!w; alle = w === "alle";
          } else ja = await bestaetigen("Beitrag entfernen?", "Der Beitrag verschwindet nur bei dir – für alle anderen bleibt er sichtbar, bis er abläuft.", "Entfernen");
        } finally { document.documentElement.classList.remove("frage-ueber"); }
        if (!ja) return;
        if (alle) {
          const schief = await window.beitragFuerAlle(e);
          if (schief) { hinweisFenster("Nicht bei allen gelöscht", "Bei " + schief + (schief === 1 ? " Kontakt" : " Kontakten") + " kam der Löschauftrag nicht an – der Beitrag bleibt, damit du es nochmal versuchen kannst.", "info"); return; }
        }
        schliessen(true);
        oeffentlich = oeffentlich.filter((y) => y !== e); schreib("oeffentlich", oeffentlich); oeffListeZeigen(); zahlZeigen();
      };
      kn.appendChild(w);
      const buehne = inhalt.querySelector(".om-buehne"), auf = buehne && buehne.querySelector(".om-auf");
      if (e.mid) {
        const zl = plusZeile(e); zl.onclick = (x) => { x.stopPropagation(); gspAuf(e); };
        const leiste = el("div", "og-leiste"); leiste.append(zl, kn);
        const tx = Array.prototype.find.call((auf || inhalt).children, (c) => c.classList.contains("oeff-t"));
        if (auf) auf.insertBefore(leiste, tx ? tx.nextSibling : null);
        else if (buehne) { leiste.classList.add("ueber-bild"); buehne.appendChild(leiste); }
        else inhalt.insertBefore(leiste, tx ? tx.nextSibling : null);
      } else if (auf) auf.insertBefore(kn, auf.firstChild);
      else if (buehne) { kn.classList.add("ueber-bild"); buehne.appendChild(kn); }
      else inhalt.appendChild(kn);
      if (e.von === "ich" && e.na && e.na.length && window.oeffNicht) inhalt.appendChild(window.oeffNicht(e));
    }
    box.appendChild(inhalt);
    if (tipp && e.mid) {
      langDruck(inhalt, (x, y) => druckMenue(x, y, [{ text: "Kommentieren", symbol: window.kommentarSymbol(), tun: () => window.kommentieren(e) }]
        .concat(e.von !== "ich" && window.beitraegePunkt ? [window.beitraegePunkt(e.von)] : []),
        { mein: meineReakt(e.rx), tun: (em) => reagieren(e, em, "oeff") }));
      box.classList.add("reagierbar");
    }
    document.documentElement.classList.add("om-offen");
    document.body.append(schleier, box);
    const von = (p.querySelector(".om-innen") || p).getBoundingClientRect();
    const ziel = zielRechteck(box); setz(box, ziel);
    setTimeout(() => nameLauf(box), 60); setTimeout(() => nameLauf(box), 500);
    {
      const auf = box.querySelector(".om-auf"), tx = auf && auf.querySelector(".oeff-t");
      if (tx) {
        const m = el("span", "om-mehr"); m.appendChild(el("span", "om-mehr-p", "…"));
        m.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>');
        auf.appendChild(m);
        const pruef = () => {
          const an = tx.scrollTop + tx.clientHeight < tx.scrollHeight - 2;
          auf.classList.toggle("mehr", an); if (!an) return;
          const zh = parseFloat(getComputedStyle(tx).lineHeight) || 21;
          m.style.top = (tx.offsetTop + tx.clientHeight - zh) + "px"; m.style.height = zh + "px";
          m.style.right = Math.max(0, auf.clientWidth - tx.offsetLeft - tx.clientWidth) + "px";
        };
        tx.addEventListener("scroll", pruef, { passive: true }); requestAnimationFrame(pruef); setTimeout(pruef, 450);
        const buehne = auf.closest(".om-buehne");
        if (buehne) {
          auf.classList.add("klapp");
          auf.__klapp = () => {
            if (!auf.classList.contains("ganz") && tx.scrollHeight <= tx.clientHeight + 2) return false;
            const ganz = auf.classList.toggle("ganz");
            tx.style.maxHeight = ganz ? Math.round(buehne.clientHeight * .7) + "px" : "";
            if (!ganz) tx.scrollTop = 0;
            setTimeout(pruef, 380);
            return true;
          };
        }
      }
    }
    if (tipp && ((e.video && foto) || (e.text && inhalt.querySelector(".nachricht-link")))) {
      const zu = el("button", "om-zu"); zu.type = "button"; zu.setAttribute("aria-label", "Schließen");
      zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      zu.onclick = (x) => { x.stopPropagation(); schliessen(); };
      box.classList.add("mit-zu"); box.appendChild(zu);
    }
    fenster = { p, e, art, box, schleier, inhalt, foto, von: { left: von.left, top: von.top, width: von.width, height: von.height } };
    if (tipp) offenSchl = schluessel(e);
    if (tipp && e.mid) { try { window.dispatchEvent(new CustomEvent("oeff-beitrag-offen", { detail: e.mid })); } catch (x) {   } }
    if (still || ruhig()) { box.classList.add("da"); schleier.classList.add("da"); if (foto) foto.classList.add("echt"); if (foto && e.video) vnStarten(foto, e, tipp); return; }
    requestAnimationFrame(() => schleier.classList.add("da"));
    const an = bewegen(box, fenster.von, ziel, AUF);
    const fertig = () => { if (fenster && fenster.box === box) { box.classList.add("da"); if (foto) setTimeout(() => farbe(foto, true), 60);
      if (foto && e.video) setTimeout(() => { if (fenster && fenster.box === box) vnStarten(foto, e, tipp); }, 820); } };
    if (an) an.onfinish = fertig; else fertig();
  }
  window.oeffBeitragOeffnen = (mid, mitGespraech) => {
    const finde = () => [...liste.querySelectorAll(".oeff-post")].find((x) => x.__om && x.__om.e && x.__om.e.mid === mid);
    let p = finde();
    if (!p) { const alle = (typeof oeffentlich !== "undefined" ? oeffentlich : []).slice().sort((a, b) => (b.akt || b.t) - (a.akt || a.t)), i = alle.findIndex((e) => e.mid === mid);
      if (i >= 0) { seite = Math.floor(i / PRO); try { oeffListeZeigen(); } catch (x) {   } p = finde(); } }
    if (p) { oeffnen(p, "tipp"); if (mitGespraech && p.__om) { const e = p.__om.e; setTimeout(() => gspAuf(e), 650); } }
  };
  function schliessen(sofort, behalten) {
    const f = fenster; if (!f) return;
    if (!behalten) gspZu(true);
    fenster = null; offenSchl = "";
    if (f.foto) { const v = f.foto.querySelector("video.om-video"); if (v) { v.pause(); v.muted = true; } }
    document.documentElement.classList.remove("om-offen");
    const { box, schleier, p } = f;
    if (sofort || ruhig() || !p.isConnected) { box.remove(); schleier.remove(); return; }
    box.classList.remove("da"); schleier.classList.remove("da");
    setTimeout(() => {
      const r = (p.querySelector(".om-innen") || p).getBoundingClientRect(), jetzt = box.getBoundingClientRect();
      const dx = r.left - jetzt.left, dy = r.top - jetzt.top, sx = r.width / (jetzt.width || 1), sy = r.height / (jetzt.height || 1);
      const a = box.animate([{ transform: "none", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")", opacity: .4 }], { duration: ZU, easing: EASE, fill: "forwards" });
      a.onfinish = () => { box.remove(); schleier.remove(); };
    }, 140);
    setTimeout(() => { box.remove(); schleier.remove(); }, 900);
  }
  document.addEventListener("click", (x) => {
    if (!fenster || fenster.art !== "tipp") return;
    if (x.target.closest && x.target.closest("#om-fenster button, #reakt-wer, #druck-menue, #druck-schleier, #frage-schleier, #oe-gespraech")) return;
    if (typeof druckGeschluckt !== "undefined" && druckGeschluckt) return;
    if (x.target.closest && x.target.closest("#om-fenster .nachricht-link")) return;
    { const auf = x.target.closest && !x.target.closest(".og-leiste") && x.target.closest("#om-fenster .om-auf.klapp");
      if (auf && auf.__klapp && auf.__klapp()) { x.stopPropagation(); x.preventDefault(); return; } }
    if (fenster.e && fenster.e.video && fenster.foto && x.target.closest && x.target.closest("#om-fenster .om-buehne, #om-fenster .om-foto")) {
      x.stopPropagation(); x.preventDefault(); vnUmschalten(fenster.foto, fenster.e); return;
    }
    x.stopPropagation(); x.preventDefault(); schliessen();
  }, true);

  let gsp = null;
  const gspKomm = (e) => ((e.von === "ich" ? e.km : e.kmw) || []).filter((c) => c && typeof c.x === "string" && c.x);
  const gspUhr = (t) => { if (!t) return ""; return window.uhrzeitHM(new Date(t)); };
  let unbSpeichern = null;
  function gspName(e, a) {
    if (!a) return "Unbekannt";
    if (a === meineAdresse || a === "ich") return "Du";
    const k = kontakte.find((x) => x.adresse === a); if (k && k.name) return k.name;
    if (e.von !== "ich" && a === e.von) return nameVon(a);
    e.unb = e.unb || {};
    if (!e.unb[a]) { e.unb[a] = Object.keys(e.unb).length + 1; clearTimeout(unbSpeichern); unbSpeichern = setTimeout(() => schreib("oeffentlich", oeffentlich), 400); }
    return "Unbekannt " + e.unb[a];
  }
  window.gespraechName = (mid, a) => { const e = oeffentlich.find((o) => o.mid === mid); return e ? gspName(e, a) : nameVon(a); };
  function gspReakt(e) {
    if (e.von === "ich") return Object.keys(e.rx || {}).filter((a) => REAKTIONEN.indexOf(e.rx[a]) >= 0).map((a) => ({ a: a === "ich" ? meineAdresse : a, em: e.rx[a], t: (e.rxT || {})[a] || 0 }));
    const w = Object.assign({}, e.rxw || {}), mein = meineReakt(e.rx);
    if (mein) w[meineAdresse] = mein; else delete w[meineAdresse];
    return Object.keys(w).map((a) => ({ a, em: w[a], t: a === meineAdresse ? ((e.rxT || {})[a] || 0) : ((e.rxwt || {})[a] || 0) }));
  }
  function plusZeile(e) {
    const b = el("button", "og-zeile"); b.type = "button"; b.setAttribute("aria-label", "Reaktionen und Kommentare");
    b.appendChild(el("i", "og-kreuz"));
    const z = oeffZahlen(e), oben = REAKTIONEN.filter((em) => z[em] > 0).sort((x, y) => z[y] - z[x]).slice(0, 3);
    const nr = REAKTIONEN.reduce((s, em) => s + (z[em] || 0), 0), nk = gspKomm(e).length;
    if (oben.length) { const st = el("span", "og-stapel"); for (const em of oben) st.appendChild(el("span", "", em)); b.appendChild(st); b.appendChild(el("b", "og-rn", String(nr))); }
    const k = el("span", "og-kanz"); if (window.kommentarSymbol) k.appendChild(window.kommentarSymbol());
    if (nk) k.appendChild(document.createTextNode(String(nk)));
    b.appendChild(k);
    return b;
  }
  function gspFensterHoch(an) {
    if (!an) { document.querySelectorAll(".og-hoch").forEach((b) => { b.style.transform = ""; setTimeout(() => { if (!gsp) b.classList.remove("og-hoch"); }, 520); }); return; }
    const box = document.getElementById("om-fenster"); if (!box) return;
    const r = box.getBoundingClientRect(), top = parseFloat(box.style.top) || r.top;
    box.classList.add("og-hoch"); box.style.transformOrigin = "50% 0"; box.style.transform = "translateY(" + Math.round(10 + (window.visualViewport ? visualViewport.offsetTop : 0) - top) + "px) scale(.8)";
  }
  function gspPlatz() {
    if (!gsp) return;
    const vv = window.visualViewport, h = vv ? vv.height : window.innerHeight, unten = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    gsp.blatt.style.bottom = unten + "px"; gsp.blatt.style.height = Math.round(Math.min(h * .74, h - 70)) + "px";
  }
  function gspAuf(e) {
    if (!e || !e.mid) return;
    if (gsp && gsp.e === e) return;
    gspZu(true);
    const blatt = el("div", "og-blatt"); blatt.id = "oe-gespraech"; blatt.setAttribute("role", "dialog"); blatt.setAttribute("aria-label", "Reaktionen und Kommentare");
    blatt.appendChild(el("i", "og-griff"));
    const kopf = el("div", "og-kopf"), titel = el("p", "og-titel"); kopf.appendChild(titel);
    const zu = el("button", "og-zu"); zu.type = "button"; zu.setAttribute("aria-label", "Schließen");
    zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; zu.onclick = () => gspZu(); kopf.appendChild(zu);
    const reakt = el("div", "og-reakt"), verlauf = el("div", "og-verlauf");
    const antwort = el("div", "og-antwort"), antwortText = el("p", ""), antwortWeg = el("button", "", "✕"); antwortWeg.type = "button"; antwortWeg.setAttribute("aria-label", "Antwort abbrechen");
    antwort.append(antwortText, antwortWeg);
    const ein = el("div", "og-eingabe"), feld = el("textarea", "og-feld"); feld.rows = 1; feld.maxLength = 500; feld.placeholder = "Kommentar schreiben …"; feld.setAttribute("autocapitalize", "sentences");
    const senden = el("button", "og-senden"); senden.type = "button"; senden.setAttribute("aria-label", "Senden");
    senden.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M13 6l6 6-6 6"/></svg>';
    ein.append(feld, senden);
    blatt.append(kopf, reakt, verlauf, antwort, ein);
    document.body.appendChild(blatt);
    gsp = { e, blatt, verlauf, feld, titel, reakt, antwort, antwortText, re: "" };
    document.documentElement.classList.add("og-offen");
    feld.addEventListener("input", () => { feld.style.height = ""; feld.style.height = Math.min(110, feld.scrollHeight) + "px"; });
    antwortWeg.onclick = () => { gsp.re = ""; antwort.classList.remove("an"); };
    senden.onclick = async () => {
      const text = feld.value.trim(); if (!text || !gsp) return;
      const re = gsp.re; feld.value = ""; feld.style.height = ""; gsp.re = ""; antwort.classList.remove("an");
      const ok = await window.kommentarSenden(e, text, re);
      if (!ok && gsp && !feld.value) feld.value = text;
      gspMalen(true);
    };
    { let y0 = null;
      blatt.addEventListener("pointerdown", (x) => { if (x.target.closest(".og-griff, .og-kopf")) y0 = x.clientY; });
      blatt.addEventListener("pointerup", (x) => { if (y0 != null && x.clientY - y0 > 60) gspZu(); y0 = null; }); }
    if (window.visualViewport) { visualViewport.addEventListener("resize", gspPlatz); visualViewport.addEventListener("scroll", gspPlatz); }
    gspPlatz(); gspMalen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!gsp || gsp.blatt !== blatt) return; blatt.classList.add("da"); gspFensterHoch(true); }));
    try { window.dispatchEvent(new CustomEvent("oeff-beitrag-offen", { detail: e.mid })); } catch (x) {   }
  }
  function gspZu(sofort) {
    if (!gsp) return;
    const b = gsp.blatt; gsp = null;
    document.documentElement.classList.remove("og-offen");
    if (window.visualViewport) { visualViewport.removeEventListener("resize", gspPlatz); visualViewport.removeEventListener("scroll", gspPlatz); }
    try { druckMenueZu(); } catch (x) {   }
    gspFensterHoch(false);
    if (sofort || ruhig()) { b.remove(); return; }
    b.classList.remove("da"); setTimeout(() => b.remove(), 520);
  }
  function gspMalen(runter) {
    if (!gsp) return;
    const e = gsp.e;
    if (oeffentlich.indexOf(e) < 0) { gspZu(); return; }
    const komm = gspKomm(e), rk = gspReakt(e);
    gsp.titel.textContent = (komm.length === 1 ? "1 Kommentar" : komm.length + " Kommentare") + " · " + (rk.length === 1 ? "1 Reaktion" : rk.length + " Reaktionen");
    const z = oeffZahlen(e), mein = meineReakt(e.rx);
    gsp.reakt.textContent = "";
    for (const em of REAKTIONEN) {
      const b = el("button", "og-chip" + (mein === em ? " mein" : "")); b.type = "button";
      b.appendChild(el("span", "", em)); if (z[em]) b.appendChild(el("b", "", String(z[em])));
      b.onclick = (x) => { x.stopPropagation(); reagieren(e, em, "oeff"); };
      gsp.reakt.appendChild(b);
    }
    const v = gsp.verlauf, unten = v.scrollTop + v.clientHeight >= v.scrollHeight - 40;
    const alt = v.scrollTop;
    v.textContent = "";
    const punkte = komm.map((c) => ({ art: "k", t: c.t || 0, c })).sort((a, b) => a.t - b.t);
    if (!punkte.length && !rk.length) v.appendChild(el("p", "og-leer", "Noch keine Reaktionen oder Kommentare. Alle, die den Beitrag haben, sehen, was du hier schreibst."));
    if (rk.length) {
      const zr = el("p", "og-reaktionen");
      rk.slice().sort((a, b) => (a.t || 0) - (b.t || 0)).forEach((r, i) => {
        if (i) zr.appendChild(el("span", "og-trenn", "|"));
        const w2 = el("span", "og-rw"); w2.appendChild(document.createTextNode(gspName(e, r.a) + " ")); w2.appendChild(el("span", "og-em", r.em)); zr.appendChild(w2);
      });
      v.appendChild(zr);
    }
    for (const p of punkte) {
      const c = p.c, ich = c.a === meineAdresse || c.a === "ich";
      const k = el("div", "og-km" + (ich ? " ich" : ""));
      const kz = el("span", "og-z"); if (ich) kz.textContent = "Du · " + gspUhr(c.t); else { kz.appendChild(el("b", "", gspName(e, c.a))); kz.appendChild(document.createTextNode(" · " + gspUhr(c.t))); }
      k.appendChild(kz);
      if (c.re) { const q = komm.find((y) => y.i === c.re); if (q) k.appendChild(el("span", "og-zitat", "↳ " + gspName(e, q.a) + ": " + (q.x.length > 70 ? q.x.slice(0, 70) + "…" : q.x))); }
      k.appendChild(mitLinks(el("span", "og-x"), c.x));
      const r = c.r || {}, rz = {}; for (const a of Object.keys(r)) rz[r[a]] = (rz[r[a]] || 0) + 1;
      const ems = REAKTIONEN.filter((em) => rz[em]);
      if (ems.length) { const kr = el("span", "og-kr"); for (const em of ems) { const s = el("span", r[meineAdresse] === em ? "mein" : "", em); if (rz[em] > 1) s.appendChild(el("b", "", String(rz[em]))); kr.appendChild(s); } k.appendChild(kr); }
      if (c.f && ich && window.kommentarNochmal) {
        const nb = el("button", "bl-nicht og-nicht", "Nicht angekommen · nochmal senden"); nb.type = "button";
        nb.onclick = (x) => { x.stopPropagation(); window.kommentarNochmal(c); }; k.appendChild(nb);
      }
      langDruck(k, (x, y) => druckMenue(x, y, [
        { text: "Antworten", symbol: window.kommentarSymbol ? window.kommentarSymbol() : null, tun: () => {
          if (!gsp) return; gsp.re = c.i; gsp.antwortText.textContent = "↳ " + gspName(e, c.a) + ": " + c.x; gsp.antwort.classList.add("an"); gsp.feld.focus(); } },
        { text: "Kopieren", symbol: kopierSymbol(), tun: () => textKopieren(c.x) }
      ].concat(c.a === meineAdresse && window.kommentarLoeschen ? [{ text: "Löschen", symbol: muellSymbol(), rot: true, tun: () => window.kommentarLoeschen(e, c) }] : []),
      { mein: r[meineAdresse] || "", tun: (em) => window.kommentarReagieren(e, c, em) }));
      v.appendChild(k);
    }
    requestAnimationFrame(() => { v.scrollTop = runter || unten ? v.scrollHeight : alt; });
  }
  window.gespraechAuf = gspAuf;
  einenSchrittZurueck = ((alt) => function () {
    if (gsp && document.getElementById("druck-menue") && !document.getElementById("druck-menue").classList.contains("weg")) { druckMenueZu(); return true; }
    if (gsp) { gspZu(); return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  einenSchrittZurueck = ((alt) => function () {
    const frage = document.getElementById("frage-schleier");
    if (fenster && !document.getElementById("reakt-wer") && !(frage && !frage.classList.contains("weg"))) { schliessen(); return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  {
    const seite = document.getElementById("t-oeff");
    if (seite) new MutationObserver(() => { if (seite.classList.contains("weg")) schliessen(true); }).observe(seite, { attributes: true, attributeFilter: ["class"] });
  }

  let haeltGerade = false;
  document.addEventListener("touchmove", (x) => { if (haeltGerade && x.cancelable) x.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener("selectstart", (x) => { if (haeltGerade) x.preventDefault(); }, true);
  document.addEventListener("contextmenu", (x) => { if (haeltGerade) x.preventDefault(); }, true);
  const FAHRT = 300;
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
    const t = p.__om;
    const halten = () => {
      gehalten = true; haeltGerade = true;
      document.documentElement.classList.add("om-haelt");
      document.addEventListener("pointerup", loslassen, true); document.addEventListener("pointercancel", loslassen, true);
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {   }
      if (t.e.bild) {
        const kf = innen.querySelector(".om-kachel-foto"); farbe(kf, true);
        if (t.e.video && kf) { clearTimeout(kf.__vnUhr); kf.__vnUhr = setTimeout(() => { if (gehalten) vnStarten(kf, t.e, false, () => gehalten); }, 760); }
        return;
      }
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
        const kf = innen.querySelector(".om-kachel-foto");
        if (kf) { clearTimeout(kf.__vnUhr); const v = kf.querySelector("video.om-video"); if (v) { v.pause(); v.remove(); } const pl = kf.querySelector(".om-play"); if (pl) { pl.classList.remove("leise", "laeuft"); if (window.videoPlayZeichen) pl.innerHTML = window.videoPlayZeichen(); } }
        farbe(kf, false);
      }
    };
    innen.addEventListener("pointerdown", (x) => {
      x.stopPropagation();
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
      oeffnen(p, "tipp");
    });
  }

  function hoeheSchaetzen(e, qr, breite) {
    if (e.bild) { const v = e.w && e.h ? e.w / e.h : 4 / 3; return breite / Math.max(.68, Math.min(1.5, v)); }
    if (qr) return 150;
    const zeilen = Math.min(7, Math.max(1, Math.ceil(((e.text || "").length * 9.5) / Math.max(60, breite - 24))));
    return 26 + 20 + zeilen * 24.3 + 20 + 20;
  }
  const PRO = 12;
  let seite = 0;
  const seiten = document.createElement("div"); seiten.id = "oeff-seiten"; seiten.className = "weg";
  const pfeil = (d, label) => { const b = document.createElement("button"); b.type = "button"; b.className = "os-pfeil"; b.setAttribute("aria-label", label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; return b; };
  const zurueck = pfeil("M14.5 6l-6 6 6 6", "Vorige Seite"), vor = pfeil("M9.5 6l6 6-6 6", "Nächste Seite"), seitenText = document.createElement("span"); seitenText.className = "os-text";
  seiten.append(zurueck, seitenText, vor);
  liste.parentNode.insertBefore(seiten, liste.nextSibling);
  function blaettern(d) {
    seite += d; schliessen(true);
    try { oeffListeZeigen(); } catch (x) {   }
    try { const t = document.getElementById("t-oeff"); for (let n = t; n; n = n.parentElement) if (n.scrollTop) n.scrollTop = 0; (document.scrollingElement || document.documentElement).scrollTop = 0; } catch (x) {   }
  }
  zurueck.onclick = () => blaettern(-1); vor.onclick = () => blaettern(1);
  function seiteWaehlen(paare) {
    const zahl = Math.max(1, Math.ceil(paare.length / PRO));
    seite = Math.max(0, Math.min(zahl - 1, seite));
    seiten.classList.toggle("weg", zahl < 2);
    seitenText.textContent = "Seite " + (seite + 1) + " von " + zahl;
    zurueck.disabled = seite === 0; vor.disabled = seite >= zahl - 1;
    const hier = paare.slice(seite * PRO, seite * PRO + PRO);
    for (const [p] of paare) if (!hier.some(([q]) => q === p)) p.remove();
    return hier;
  }
  function mosaik(alle) {
    liste.classList.add("ansicht-mosaik");
    const paare = seiteWaehlen(alle);
    const sp = [el("div", "om-spalte"), el("div", "om-spalte")], hoch = [0, 0];
    const breite = Math.max(120, ((liste.clientWidth || (window.innerWidth - 28)) - 8) / 2);
    liste.append(sp[0], sp[1]);
    for (const [p, e] of paare) {
      const qr = p.querySelector(".oeff-qr");
      const kopf = p.querySelector(".oeff-kopf");
      const meta = el("span", "om-meta");
      meta.append(el("span", "", vorText(e.t) + " ·"), el("span", "", "noch " + restStunden(e.t) + " Std."));
      const etikett = window.oeffEtikett ? window.oeffEtikett(e) : "";
      if (!etikett && (window.oeffIstNeu ? window.oeffIstNeu(e) : e.neu)) meta.appendChild(el("span", "om-neu", "NEU"));
      p.textContent = "";
      p.classList.toggle("om-etikett-an", !!etikett);
      p.classList.add("om"); p.classList.toggle("om-ich", e.von === "ich");
      p.classList.toggle("om-gold", e.von !== "ich" && !!window.profilFarbe && window.profilFarbe(e.von) === "gold");
      const innen = el("div", "om-innen");
      if (e.bild) {
        p.classList.add("om-bild"); const f = fotoBauen(e, false); f.classList.add("om-kachel-foto"); innen.appendChild(f);
        if (window.tarnmodusAn && window.tarnmodusAn() && window.profilAvatar) {
          try { const s = window.profilAvatar(e.von === "ich" ? meineAdresse : e.von, "om-tarn"); s.setAttribute("aria-hidden", "true"); f.insertBefore(s, f.querySelector("img.echt")); } catch (x) {   }
        }
        const u = el("div", "om-unten"); if (kopf) u.appendChild(kopf); u.appendChild(meta); innen.appendChild(u);
      } else {
        p.classList.add(qr ? "om-qr" : "om-text");
        const z = el("div", "om-zeile"); if (kopf) z.appendChild(kopf); innen.appendChild(z);
        innen.appendChild(qr || el("p", "oeff-t", e.text || ""));
        innen.appendChild(meta);
      }
      if (etikett) innen.appendChild(el("span", "om-etikett", etikett));
      if (e.von === "ich" && e.na && e.na.length) innen.appendChild(el("span", "om-nicht", "Nicht angekommen"));
      if (e.mid && window.reaktWerKnopf) {
        const zahl = oeffZahlen(e), summe = REAKTIONEN.reduce((sm, em) => sm + (zahl[em] || 0), 0);
        if (summe || window.oeffKomm(e).length) {
          const rk = window.reaktWerKnopf(zahl, () => window.reaktWerOeff(e), "om-kachel-reakt", () => window.oeffKomm(e));
          rk.onclick = (x) => { x.stopPropagation(); oeffnen(p, "tipp"); setTimeout(() => gspAuf(e), 650); };
          innen.appendChild(rk);
        }
      }
      p.appendChild(innen);
      const zeit = el("i", "om-zeit"), rest = el("b"); rest.style.width = (restVon(e) * 100).toFixed(1) + "%"; zeit.appendChild(rest); p.appendChild(zeit);
      p.__om = { e, qr };
      bedienung(p, innen);
      const i = hoch[0] <= hoch[1] ? 0 : 1;
      hoch[i] += hoeheSchaetzen(e, qr, breite) + 8;
      sp[i].appendChild(p);
    }
    if (offenSchl) { const s = offenSchl, hit = paare.find(([, e]) => schluessel(e) === s); schliessen(true, true); if (hit) { oeffnen(hit[0], "tipp", true, true); if (gsp) gspFensterHoch(true); } }
  }
  function umbauen() {
    const posts = Array.prototype.filter.call(liste.children, (x) => x.classList.contains("oeff-post"));
    if (!posts.length) { liste.classList.remove("ansicht-mosaik"); schliessen(true); seiten.classList.add("weg"); return; }
    const daten = (typeof oeffentlich !== "undefined" ? oeffentlich : []).slice().sort((a, b) => (b.akt || b.t) - (a.akt || a.t));
    if (daten.length !== posts.length) return;
    mosaik(posts.map((p, i) => [p, daten[i]]));
  }
  const zeile = document.createElement("div"); zeile.id = "oeff-zeile";
  const anzahl = document.createElement("span"); anzahl.className = "kon-anzahl oeff-anzahl"; zeile.appendChild(anzahl);
  liste.parentNode.insertBefore(zeile, liste);
  function anzahlSetzen() { const n = (typeof oeffentlich !== "undefined" ? oeffentlich : []).length; anzahl.textContent = n + (n === 1 ? " Beitrag" : " Beiträge"); }
  function namenPruefen() {
    for (const b of liste.querySelectorAll(".oeff-kopf > b")) b.classList.toggle("zulang", b.scrollWidth > b.clientWidth + 1);
  }
  function namenSpaeter() { requestAnimationFrame(namenPruefen); setTimeout(namenPruefen, 150); setTimeout(namenPruefen, 700); }
  window.addEventListener("resize", namenSpaeter);
  oeffListeZeigen = ((alt) => function () { const w = alt.apply(this, arguments); try { umbauen(); } catch (x) {   } try { namenSpaeter(); } catch (x) {   } try { if (gsp) gspMalen(false); } catch (x) {   } try { anzahlSetzen(); } catch (x) {   } return w; })(oeffListeZeigen);
  try { anzahlSetzen(); } catch (x) {   }
  try { umbauen(); } catch (x) {   }
})();
