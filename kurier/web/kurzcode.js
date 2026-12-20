window.torNeuDarf = window.torNeuDarf || function (seitFehlerMs) {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  if (l.length >= 2 || seitFehlerMs < 90000) return false;
  return !l.length || Date.now() - l[l.length - 1] >= 180000;
};
window.torNeuMerken = window.torNeuMerken || function () {
  let l = []; try { l = JSON.parse(localStorage.getItem("bvk_tor_neu") || "[]").filter((t) => Date.now() - t < 600000); } catch (x) { l = []; }
  l.push(Date.now()); try { localStorage.setItem("bvk_tor_neu", JSON.stringify(l)); } catch (x) {   }
};
(function () {
  "use strict";
  const SPALTEN = 4, ZEILEN = 6, MAX = 8, FEHL_RUNDEN = 5, PAUSE_MS = 30000, VERGESSEN_AB = 7;
  const minK = () => 4;
  let notfallGleich = false;
  const tr = () => !!(window.tresor && window.tresor.aktiv());
  const NS = "http://www.w3.org/2000/svg";
  const wurzel = document.documentElement;
  const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function klickSchlucken() {
    const bis = Date.now() + 600;
    const f = (ev) => { if (Date.now() < bis) { ev.stopPropagation(); ev.preventDefault(); } };
    document.addEventListener("click", f, true);
    setTimeout(() => document.removeEventListener("click", f, true), 700);
  }
  const gespeichert = () => { try { return lies("kurz_code", null); } catch (x) { return null; } };
  const notfall = () => { try { const n = lies("kurz_notfall", null); return n && n.n && (n.h || n.tr) ? n : null; } catch (x) { return null; } };
  const NOTFALL_WEG = ["codes_draussen", "nachrichten", "kontakte", "gruppen", "oeffentlich", "mitteilungen", "mt_gesehen", "entwuerfe", "chat_zuletzt", "anfragen", "klopfer",
    "code_fragen", "duelle", "duell_zaehler", "geraet_codes", "geraet_kuerzel", "gesehen", "gesperrt", "gruppe_einl", "gruppe_verm", "gruppen_raus", "gruppenbilder",
    "profilbilder", "problem_antwort", "unbekannt_zuletzt", "verbinden_offen", "verloren_bekannt", "verteiler_gesendet", "vorstellungen", "warte_post", "ow_zugang", "huelle", "huelle_ok", "brief", "kurz_notfall",
    "geraet_pruef_warte", "geraet_teil_an", "geraet_teil_fehl", "medien_warte", "weitergabe_benutzt", "support_wort",
    "weg_meine", "weg_auftraege",
    "geraet_journal", "geraet_stand", "einladungen", "einl_abgewiesen", "offcode_still", "verbinden_nein", "nein_zaehler", "problem_offen", "ok_chat_hallo",
    "btc_konto", "pq_eigen", "au_je"];
  async function notfallAusfuehren() {
    if (tr()) { await window.tresor.vernichten(); try { localStorage.removeItem("bvk_kurz_code"); } catch (x) {   } }
    for (const n of NOTFALL_WEG) { try { localStorage.removeItem("bvk_" + n); } catch (x) {   } }
    try { nachrichten = []; kontakte = []; gruppen = []; oeffentlich = []; } catch (x) {   }
    try { if (window.btcBereich) window.btcBereich.vergessen(); } catch (x) {   }
    try { indexedDB.deleteDatabase("bvk_ton"); } catch (x) {   }
    try { if (typeof schluesselTat === "function") await schluesselTat("readwrite", (st) => st.delete("rot")); if (typeof rotListe !== "undefined") rotListe = null; } catch (x) {   }
    try { sessionStorage.clear(); } catch (x) {   }
    try { if (typeof offenerChat !== "undefined") offenerChat = null; zeigeBereich("chats"); chatListeZeigen(); } catch (x) {   }
    try { if (typeof kontakteZeigen === "function") kontakteZeigen(); if (typeof oeffListeZeigen === "function") oeffListeZeigen(); } catch (x) {   }
    try { if (typeof zahlZeigen === "function") zahlZeigen(); } catch (x) {   }
    menueZeigen();
  }
  const an = () => { const g = gespeichert(); return !!(g && g.n && (g.h || g.tr)); };
  const hexVon = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const WORT_MIN = 3, WORT_FEHL = 5, WORT_PAUSE_MS = 10 * 60000;
  const wortNorm = (w) => String(w || "").trim().toLowerCase().replace(/\s+/g, " ");
  async function wortwert(wort, salz) {
    return hexVon(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OKKW|" + salz + "|" + wortNorm(wort))));
  }
  async function pruefwert(folge, salz) {
    return hexVon(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OKKC|" + salz + "|" + folge.join(","))));
  }
  const FORMEN = (f) => '<rect x="16" y="16" width="34" height="34" rx="6" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<rect x="26" y="26" width="14" height="14" rx="2" fill="url(#' + f + ')"/><rect x="58" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="72" y="18" width="9" height="9" rx="2" fill="url(#' + f + ')"/><rect x="18" y="58" width="9" height="9" rx="2" fill="url(#' + f + ')"/>' +
    '<rect x="18" y="72" width="9" height="9" rx="2" fill="url(#' + f + ')"/>';
  const SCHL = (f) => '<circle cx="62" cy="62" r="11" fill="none" stroke="url(#' + f + ')" stroke-width="6"/>' +
    '<path d="M70 70l14 14M78 78l-5 5M84 84l-4 4" stroke="url(#' + f + ')" stroke-width="6" stroke-linecap="round" fill="none"/>';
  const LOGO = '<svg viewBox="10 10 80 80" aria-hidden="true"><defs>' +
    '<linearGradient id="kc-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f9ff"/><stop offset=".45" stop-color="#3cc4f5"/><stop offset="1" stop-color="#0a5f9e"/></linearGradient>' +
    '<linearGradient id="kc-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16465a"/><stop offset=".45" stop-color="#0e3344"/><stop offset="1" stop-color="#071c26"/></linearGradient>' +
    '</defs><g>' + FORMEN("kc-h") + '</g><g>' + FORMEN("kc-d") + '</g>' +
    '<g class="kc-schluessel"><g>' + SCHL("kc-h") + '</g><g>' + SCHL("kc-d") + '</g></g></svg>';

  let offen = null;
  let perWort = false;

  function ebeneBauen(mitBild) {
    const e = document.createElement("div"); e.id = "kc-ebene"; e.setAttribute("aria-hidden", "false");
    e.innerHTML = '<div class="kc-raster" role="group" aria-label="Kurz-Code"></div><div class="kc-text"></div><div class="kc-leiste"></div>';
    const raster = e.querySelector(".kc-raster");
    for (let i = 0; i < SPALTEN * ZEILEN; i++) {
      const k = document.createElement("button"); k.type = "button"; k.className = "kc-kachel"; k.dataset.i = String(i);
      k.setAttribute("aria-label", "Kachel"); k.innerHTML = '<span class="kc-marke"></span>';
      raster.appendChild(k);
    }
    if (mitBild) {
      const bild = document.createElement("div"); bild.className = "kc-bild";
      bild.innerHTML = '<div class="kc-logo">' + LOGO + '</div><div id="ks-titel" class="kc-titel">OFFK3Y</div>';
      const lg = bild.querySelector(".kc-logo"), t = bild.querySelector(".kc-titel");
      const lage = () => {
        const W = window.innerWidth, H = window.innerHeight;
        const g = Math.min(W * (H <= 700 ? .54 : .66), 460) * .62;
        lg.style.width = lg.style.height = g + "px"; lg.style.left = (W - g) / 2 + "px"; lg.style.top = Math.round(H * .30 - g / 2) + "px";
        t.style.top = Math.round(H * .30 + g / 2 + 12) + "px";
      };
      lage();
      e.insertBefore(bild, raster);
      const neu = () => {
        if (!document.body.contains(e)) { window.removeEventListener("resize", neu); if (window.visualViewport) window.visualViewport.removeEventListener("resize", neu); return; }
        try { window.scrollTo(0, 0); if (document.scrollingElement) document.scrollingElement.scrollTop = 0; } catch (x) {   }
        lage();
      };
      window.addEventListener("resize", neu);
      if (window.visualViewport) window.visualViewport.addEventListener("resize", neu);
      setTimeout(neu, 350); setTimeout(neu, 900);
    }
    document.body.appendChild(e);
    try { if (mitBild && window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   }
    return e;
  }
  function tippPunkt(e, x, y) {
    const p = document.createElement("span"); p.className = "kc-tipp"; p.style.left = x + "px"; p.style.top = y + "px";
    e.appendChild(p); setTimeout(() => p.remove(), 520);
  }
  const LETZTER = "offk3y_kc_l";
  const letzterSetzen = (an) => { try { if (an) localStorage.setItem(LETZTER, "1"); else localStorage.removeItem(LETZTER); } catch (x) {   } };
  const letzterIst = () => { try { return localStorage.getItem(LETZTER) === "1"; } catch (x) { return false; } };
  const REST = "offk3y_kc_r";
  const restSetzen = (n) => { try { if (typeof n === "number") localStorage.setItem(REST, String(n)); else localStorage.removeItem(REST); } catch (x) {   } };
  const restLesen = () => { try { const v = localStorage.getItem(REST); return v === null ? null : +v; } catch (x) { return null; } };
  const vergessenErlaubt = () => { const r = restLesen(); return r === 3 || r === 2; };
  function schiebenZeigen(e) {
    if (e.querySelector(".kc-schieben")) return;
    const s = document.createElement("div"); s.className = "kc-schieben";
    s.innerHTML = '<div class="kc-bahn"><span class="kc-bahn-text">Zum Öffnen schieben</span><span class="kc-knauf" aria-label="Zum Öffnen schieben"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></span></div>';
    e.appendChild(s);
    const bahn = s.querySelector(".kc-bahn"), knauf = s.querySelector(".kc-knauf");
    let start = null, max = 0, x = 0;
    knauf.addEventListener("pointerdown", (ev) => { ev.preventDefault(); ev.stopPropagation(); try { knauf.setPointerCapture(ev.pointerId); } catch (y) {   } start = ev.clientX; max = bahn.clientWidth - knauf.offsetWidth - 8; x = 0; knauf.style.transition = "none"; });
    knauf.addEventListener("pointermove", (ev) => { if (start === null) return; x = Math.max(0, Math.min(max, ev.clientX - start)); knauf.style.transform = "translateX(" + x + "px)"; bahn.style.setProperty("--kc-weg", (x / Math.max(1, max)).toFixed(3)); });
    const los = () => { if (start === null) return; start = null; knauf.style.transition = ""; if (x >= max * .92) s.remove(); else { knauf.style.transform = ""; bahn.style.setProperty("--kc-weg", "0"); } };
    knauf.addEventListener("pointerup", los); knauf.addEventListener("pointercancel", los);
    s.addEventListener("pointerdown", (ev) => { if (!ev.target.closest(".kc-knauf")) { ev.preventDefault(); ev.stopPropagation(); } });
  }
  function warteZeigen(e, sek, setze) {
    const bis = Date.now() + sek * 1000; setze(bis);
    const t = e.querySelector(".kc-text"); if (!t) return;
    const tick = () => {
      const r = Math.ceil((bis - Date.now()) / 1000);
      if (r <= 0 || !t.isConnected) { t.classList.remove("an", "warn"); t.textContent = ""; return; }
      t.textContent = "Zu viele Versuche – bitte warten (" + Math.floor(r / 60) + ":" + String(r % 60).padStart(2, "0") + ")";
      t.classList.add("an", "warn"); setTimeout(tick, 1000);
    };
    tick();
  }
  function wackeln(e) {
    const z = e.querySelector(".kc-titel") || document.getElementById("ks-titel") || e.querySelector(".kc-raster");
    if (z && z.animate) z.animate([{ transform: "translateX(0)" }, { transform: "translateX(-9px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "translateX(0)" }], { duration: 380 });
    try { if (navigator.vibrate) navigator.vibrate([40, 40, 40]); } catch (x) {   }
  }

  function codeAbwarten(e) {
    return new Promise((fertig) => {
      const g = gespeichert(); let folge = [], fehler = 0, pause = 0, falschGesamt = 0;
      const leiste = e.querySelector(".kc-leiste");
      leiste.innerHTML = "";
      if (tr() && letzterIst()) schiebenZeigen(e);
      const vergessenZeigen = () => {
        if (leiste.querySelector(".kc-vergessen")) return;
        leiste.innerHTML = '<button type="button" class="kc-vergessen">Code vergessen?</button>';
        leiste.querySelector(".kc-vergessen").onclick = () => vergessen(e, () => { perWort = true; fertig(); });
      };
      const vergessenPruefen = () => {
        if (tr() ? vergessenErlaubt() : falschGesamt >= VERGESSEN_AB) vergessenZeigen();
        else { const b = leiste.querySelector(".kc-vergessen"); if (b) b.remove(); }
      };
      if (tr()) vergessenPruefen();
      e.querySelector(".kc-raster").addEventListener("pointerdown", async (ev) => {
        const k = ev.target.closest(".kc-kachel"); if (!k) return;
        ev.preventDefault();
        tippPunkt(e, ev.clientX, ev.clientY);
        if (Date.now() < pause) return;
        folge.push(Number(k.dataset.i));
        if (folge.length < g.n) return;
        const f = folge.slice(); folge = [];
        const nf = notfall();
        let not = false;
        if (nf && nf.n === f.length) {
          if (nf.h) not = (await pruefwert(f, nf.s)) === nf.h;
          else if (tr() && window.tresor.offen()) not = await window.tresor.notfallWarm(f);
        }
        if (not) { await notfallAusfuehren(); fertig(); return; }
        let ok = false;
        if (!tr()) ok = (await pruefwert(f, g.s)) === g.h;
        else if (window.tresor.offen()) ok = await window.tresor.pruefeSitzung(f);
        else {
          const t = e.querySelector(".kc-text");
          const hinweisUhr = setTimeout(() => { t.textContent = "Tresor wird geöffnet …"; t.classList.add("an"); t.classList.remove("warn"); }, 1000);
          let r = await window.tresor.entsperren(f);
          const t0 = Date.now(), bisNetz = t0 + 330000;
          let torNeuGefragt = false;
          while (r.netz && Date.now() < bisNetz) {
            if (!torNeuGefragt && window.torNeuDarf(Date.now() - t0) && window.NotizenApp && typeof window.NotizenApp.torNeu === "function") {
              torNeuGefragt = true; window.torNeuMerken();
              try { if (window.NotizenApp.torNeu()) { t.textContent = "Tor hängt – Notizen startet neu …"; t.classList.add("an"); t.classList.remove("warn"); return; } } catch (x) {   }
            }
            clearTimeout(hinweisUhr); pause = Date.now() + 65000;
            t.textContent = Date.now() - t0 > 20000 ? "OFFK3Y wird gerade aktualisiert – gleich geht es weiter …"
              : window.NotizenApp ? "Verbindung über Tor wird aufgebaut …" : "Verbindung wird aufgebaut …";
            t.classList.add("an"); t.classList.remove("warn");
            await warte(2000);
            r = await window.tresor.entsperren(f);
          }
          pause = 0;
          clearTimeout(hinweisUhr);
          t.classList.remove("an"); t.textContent = "";
          if (r.notfall) { letzterSetzen(false); restSetzen(null); await notfallAusfuehren(); fertig(); return; }
          if (r.ok) { letzterSetzen(false); restSetzen(null); neuLaden = true; fertig(); return; }
          if (r.netz) { wackeln(e); t.textContent = "Keine Verbindung – der Tresor öffnet sich nur mit Internet. Bitte nochmal versuchen."; t.classList.add("an", "warn"); return; }
          if (r.weg) { letzterSetzen(false); restSetzen(null); await zerstoert(e); return; }
          if (r.ungeprueft) { nurZuruecksetzen(e, () => { perWort = true; fertig(); }, UNGEPRUEFT_TEXT); return; }
          if (typeof r.rest === "number") restSetzen(r.rest);
          wackeln(e);
          if (r.warte > 0) warteZeigen(e, r.warte, (bis) => { pause = bis; });
          if (r.rest === 1) { letzterSetzen(true); schiebenZeigen(e); }
          ++falschGesamt; vergessenPruefen();
          return;
        }
        if (ok) { try { sessionStorage.removeItem("kc_warm_fehl"); } catch (x) {   } fertig(); return; }
        wackeln(e);
        if (tr()) {
          let n = 0; try { n = (+sessionStorage.getItem("kc_warm_fehl") || 0) + 1; sessionStorage.setItem("kc_warm_fehl", String(n)); } catch (x) { n = 99; }
          if (n >= FEHL_RUNDEN) {
            const t = e.querySelector(".kc-text"); t.textContent = "Zu viele Versuche – OFFK3Y wird gesperrt."; t.classList.add("an", "warn");
            e.querySelector(".kc-raster").style.pointerEvents = "none";
            setTimeout(() => { try { sessionStorage.clear(); } catch (x) {   } location.reload(); }, 900);
            return;
          }
        }
        ++falschGesamt; vergessenPruefen();
        if (++fehler >= FEHL_RUNDEN) {
          fehler = 0; pause = Date.now() + PAUSE_MS;
          const t = e.querySelector(".kc-text"); t.textContent = "Zu viele Versuche – bitte 30 Sekunden warten."; t.classList.add("an", "warn");
          setTimeout(() => { t.classList.remove("an", "warn"); t.textContent = ""; }, PAUSE_MS);
        }
      });
    });
  }
  const UNGEPRUEFT_TEXT = "<b>Server-Meldung nicht bestätigt</b>Der Server meldet, dein Tresor sei gelöscht – das ließ sich auf diesem Handy nicht bestätigen. " +
    "Darum wurde hier nichts gelöscht. Bitte später nochmal versuchen.";
  setTimeout(async () => {
    try {
      if (!tr() || !window.tresor.offen() || !notfall() || window.tresor.nfMitBeweis()) return;
      await window.tresor.notfallAus(); schreib("kurz_notfall", null); menueZeigen();
      if (typeof hinweisFenster === "function") hinweisFenster("Notfall-Code neu festlegen", "Dein Notfall-Code wurde für eine Sicherheitsverbesserung ausgeschaltet. Bitte lege ihn neu fest: auf „OFFK3Y“ tippen → Sicherheit → Notfall-Code.", "info");
    } catch (x) {   }
  }, 5000);
  let neuLaden = false, nachWortNeuLaden = false;
  async function zerstoert(e) {
    const t = e.querySelector(".kc-text"), l = e.querySelector(".kc-leiste");
    e.querySelector(".kc-raster").style.pointerEvents = "none";
    t.innerHTML = "<b>Tresor gelöscht</b>Nach 10 falschen Versuchen ist der Schlüssel vernichtet. Chats und Kontakte auf diesem Handy sind nicht mehr lesbar. OFFK3Y startet neu.";
    t.classList.add("an", "fenster"); l.innerHTML = "";
    await window.tresor.vernichten(); schreib("kurz_code", null); schreib("kurz_notfall", null);
    await warte(4000); location.reload();
  }
  async function eingabe() {
    if (!an()) return;
    if (window.tresor && window.tresor.frischEntsperrt()) return;
    const e = ebeneBauen(true); e.classList.add("ueber-start", "kc-weich");
    offen = e;
    try { await codeAbwarten(e); } finally { if (!neuLaden) { e.remove(); offen = null; klickSchlucken(); } }
    if (neuLaden) { try { sessionStorage.setItem("ks_ende", "1"); } catch (x) {   } location.reload(); return; }
    nachWort();
  }
  function nachWort() {
    if (!perWort) return;
    perWort = false;
    schreib("kurz_notfall", null);
    if (!tr()) schreib("kurz_code", null);
    setTimeout(async () => {
      const ok = await einrichtenGanz("neu");
      if (!ok && tr()) { await window.tresor.aufloesen(); schreib("kurz_code", null); }
      if (nachWortNeuLaden) { nachWortNeuLaden = false; try { sessionStorage.setItem("bvk_tr_frei", String(Date.now())); } catch (x) {   } location.reload(); return; }
      try { melde(ok ? "Neuer Kurz-Code gespeichert ✓" : "Kurz-Code ist aus – wieder einschalten: auf „OFFK3Y“ tippen → Sicherheit", ok ? "ok" : "fehler"); } catch (x) {   }
    }, 1800);
  }
  async function sperren() {
    if (!an() || offen) return;
    if (window.tresor && window.tresor.frischEntsperrt()) return;
    const e = ebeneBauen(true);
    offen = e;
    wurzel.classList.add("kc-zu"); wurzel.classList.remove("kc-vorhang");
    await codeAbwarten(e);
    if (neuLaden) { try { sessionStorage.setItem("ks_ende", "1"); } catch (x) {   } location.reload(); return; }
    await oeffnen(e);
    nachWort();
  }
  async function oeffnen(e) {
    const schl = e.querySelector(".kc-schluessel"), svg = e.querySelector(".kc-logo svg");
    if (schl && schl.animate) schl.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-100deg)", offset: .75 }, { transform: "rotate(-90deg)" }], { duration: 380, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    await warte(380);
    const r = svg ? svg.getBoundingClientRect() : { left: innerWidth / 2 - 50, top: innerHeight * .3 - 50, width: 100, height: 100 };
    const x = r.left + (62 - 10) / 80 * r.width, y = r.top + (62 - 10) / 80 * r.height;
    const grund = document.getElementById("ok2-grund");
    if (grund && grund.width) {
      const c = document.createElement("canvas"); c.className = "kc-deckel"; c.width = grund.width; c.height = grund.height;
      try { c.getContext("2d").drawImage(grund, 0, 0); } catch (z) {   }
      e.insertBefore(c, e.firstChild);
    }
    e.querySelector(".kc-raster").style.pointerEvents = "none";
    wurzel.classList.remove("kc-zu");
    const welle = document.createElement("div"); welle.className = "kc-welle"; welle.style.left = x + "px"; welle.style.top = y + "px"; e.appendChild(welle);
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40, t0 = performance.now(), DAUER = 650;
    await new Promise((ok) => {
      (function schritt() {
        const p = Math.min(1, (performance.now() - t0) / DAUER), q = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, rad = q * R;
        const m = "radial-gradient(circle at " + x + "px " + y + "px, transparent " + rad + "px, #000 " + (rad + 1.5) + "px)";
        e.style.webkitMaskImage = m; e.style.maskImage = m;
        welle.style.width = welle.style.height = rad * 2 + "px"; welle.style.marginLeft = welle.style.marginTop = -rad + "px"; welle.style.opacity = String(1 - p * .85);
        if (p < 1) requestAnimationFrame(schritt); else ok();
      })();
      setTimeout(ok, DAUER + 400);
    });
    e.remove(); offen = null; klickSchlucken();
  }

  function vergessen(e, entsperrt) {
    const g = gespeichert() || {};
    if ((g.wh && g.ws) || g.tr) { wortFragen(e, entsperrt); return; }
    nurZuruecksetzen(e, entsperrt, "<b>Code vergessen?</b>Für diesen Kurz-Code ist kein Sicherheitswort festgelegt. Ohne Kurz-Code kommt niemand in dieses OFFK3Y – auch du nicht. " +
      "Du kannst ihn nur komplett zurücksetzen: alle Kontakte, Chats und Einstellungen auf diesem Handy sind dann weg und du fängst neu an.");
  }
  function zurueckZurEingabe(e, entsperrt) {
    const t = e.querySelector(".kc-text"), l = e.querySelector(".kc-leiste"), w = e.querySelector(".kc-wort");
    if (w) w.remove();
    t.classList.remove("an", "fenster", "warn"); t.textContent = "";
    e.querySelector(".kc-raster").style.pointerEvents = "";
    if (!tr() || vergessenErlaubt()) { l.innerHTML = '<button type="button" class="kc-vergessen">Code vergessen?</button>'; l.querySelector(".kc-vergessen").onclick = () => vergessen(e, entsperrt); }
    else { l.innerHTML = ""; if (letzterIst()) schiebenZeigen(e); }
  }
  function wortFragen(e, entsperrt) {
    const g = gespeichert(), t = e.querySelector(".kc-text"), l = e.querySelector(".kc-leiste");
    t.classList.remove("an", "fenster", "warn"); t.textContent = "";
    e.querySelector(".kc-raster").style.pointerEvents = "none";
    const w = document.createElement("div"); w.className = "kc-wort";
    w.innerHTML = '<b>Sicherheitswort</b><span>Gib das Wort ein, das du beim Festlegen deines Kurz-Codes gewählt hast. Danach legst du einen neuen Kurz-Code fest.</span>' +
      '<input type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Sicherheitswort" aria-label="Sicherheitswort">' +
      '<p class="kc-wort-fehler"></p>';
    e.appendChild(w);
    const feld = w.querySelector("input"), fehler = w.querySelector(".kc-wort-fehler");
    l.innerHTML = '<button type="button" class="kc-zurueck">Abbrechen</button><button type="button" class="kc-haupt">Entsperren</button>';
    l.querySelector(".kc-zurueck").onclick = () => zurueckZurEingabe(e, entsperrt);
    const auchVergessen = document.createElement("button"); auchVergessen.type = "button"; auchVergessen.className = "kc-klein"; auchVergessen.textContent = "Wort auch vergessen?";
    auchVergessen.onclick = () => { w.remove(); nurZuruecksetzen(e, entsperrt, "<b>Wort auch vergessen?</b>Dann kommt niemand mehr in dieses OFFK3Y – auch du nicht. " +
      "Du kannst ihn nur komplett zurücksetzen: alle Kontakte, Chats und Einstellungen auf diesem Handy sind dann weg und du fängst neu an."); };
    w.appendChild(auchVergessen);
    const pruefen = async () => {
      const p = lies("kurz_wort_pause", 0);
      if (Date.now() < p) { fehler.textContent = "Zu viele falsche Versuche – bitte in " + Math.ceil((p - Date.now()) / 60000) + " Min. nochmal."; return; }
      if (!wortNorm(feld.value)) { fehler.textContent = "Bitte dein Sicherheitswort eingeben."; return; }
      if (tr()) {
        fehler.textContent = "Prüfe …";
        const kalt = !window.tresor.offen(), r = await window.tresor.entsperren(null, feld.value);
        if (r.ok) { letzterSetzen(false); restSetzen(null); fehler.textContent = ""; feld.blur(); w.remove(); perWort = true; neuLaden = false; nachWortNeuLaden = kalt; entsperrt(); return; }
        if (r.netz) { fehler.textContent = "Keine Verbindung – bitte nochmal versuchen."; return; }
        if (r.weg) { letzterSetzen(false); restSetzen(null); w.remove(); await zerstoert(e); return; }
        if (r.ungeprueft) { w.remove(); nurZuruecksetzen(e, entsperrt, UNGEPRUEFT_TEXT); return; }
        if (typeof r.rest === "number") restSetzen(r.rest);
        if (r.rest === 1) letzterSetzen(true);
        fehler.textContent = r.warte > 0 ? "Zu viele Versuche – bitte in " + Math.ceil(r.warte / 60) + " Min. nochmal." : "Das Wort stimmt nicht.";
        wackeln(e); feld.select();
        if (r.rest === 1) { feld.disabled = true; setTimeout(() => zurueckZurEingabe(e, entsperrt), 1600); }
        return;
      }
      if ((await wortwert(feld.value, g.ws)) === g.wh) { schreib("kurz_wort_fehl", 0); feld.blur(); w.remove(); entsperrt(); return; }
      const n = (lies("kurz_wort_fehl", 0) || 0) + 1;
      if (n >= WORT_FEHL) { schreib("kurz_wort_fehl", 0); schreib("kurz_wort_pause", Date.now() + WORT_PAUSE_MS); fehler.textContent = "Falsch – zu viele Versuche. Bitte in 10 Min. nochmal."; }
      else { schreib("kurz_wort_fehl", n); fehler.textContent = "Das Wort stimmt nicht (noch " + (WORT_FEHL - n) + " Versuche)."; }
      wackeln(e); feld.select();
    };
    l.querySelector(".kc-haupt").onclick = pruefen;
    leisteUnterWort(e, w);
    feld.addEventListener("keydown", (ev) => { if (ev.key === "Enter") pruefen(); });
  }
  function nurZuruecksetzen(e, entsperrt, html) {
    const t = e.querySelector(".kc-text"), l = e.querySelector(".kc-leiste");
    e.querySelector(".kc-raster").style.pointerEvents = "none";
    t.innerHTML = html;
    t.classList.add("an", "fenster");
    l.innerHTML = '<button type="button" class="kc-zurueck">Abbrechen</button><button type="button" class="kc-rot">OFFK3Y zurücksetzen</button>';
    l.querySelector(".kc-zurueck").onclick = () => zurueckZurEingabe(e, entsperrt);
    const rot = l.querySelector(".kc-rot");
    let einmal = false;
    rot.onclick = async () => {
      if (!einmal) { einmal = true; rot.textContent = "Wirklich alles löschen"; setTimeout(() => { einmal = false; rot.textContent = "OFFK3Y zurücksetzen"; }, 5000); return; }
      try { Object.keys(localStorage).filter((k) => k.startsWith("bvk_")).forEach((k) => localStorage.removeItem(k)); } catch (x) {   }
      for (const db of ["bvk_ton", "bvk_schluessel"]) { try { indexedDB.deleteDatabase(db); } catch (x) {   } }
      try { sessionStorage.clear(); } catch (x) {   }
      await warte(300);
      location.reload();
    };
  }

  function marken(e, folge) {
    const k = e.querySelectorAll(".kc-kachel");
    k.forEach((b, i) => {
      const stellen = folge.map((x, j) => (x === i ? j + 1 : 0)).filter(Boolean);
      b.classList.toggle("gewaehlt", stellen.length > 0);
      b.querySelector(".kc-marke").textContent = stellen.join(" · ");
    });
  }
  async function beispiel(e, stopp) {
    const raster = e.querySelector(".kc-raster");
    const punkt = document.createElement("span"); punkt.className = "kc-finger"; e.appendChild(punkt);
    const mitte = (i) => { const r = raster.children[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const FOLGE = [0, SPALTEN * ZEILEN - 1, SPALTEN * ZEILEN - 1, SPALTEN * ZEILEN - 1];
    while (!stopp.jetzt) {
      marken(e, []);
      const gezeigt = [];
      for (const i of FOLGE) {
        if (stopp.jetzt) break;
        const [x, y] = mitte(i);
        punkt.style.left = x + "px"; punkt.style.top = y + "px"; punkt.classList.add("da");
        await warte(520); if (stopp.jetzt) break;
        punkt.classList.add("tippt"); tippPunkt(e, x, y); gezeigt.push(i); marken(e, gezeigt);
        await warte(260); punkt.classList.remove("tippt");
        await warte(380);
      }
      await warte(1300);
    }
    punkt.remove();
  }
  let abbrechenJetzt = null;
  function einrichten(anlass) {
    return new Promise((fertig) => {
      if (offen) { fertig(false); return; }
      const e = ebeneBauen(true); offen = e; e.classList.add("einrichten");
      wurzel.classList.add("kc-zu");
      const t = e.querySelector(".kc-text"), l = e.querySelector(".kc-leiste"), raster = e.querySelector(".kc-raster");
      const NF = anlass === "notfall", g0 = gespeichert(), LANG = NF ? g0.n : MAX;
      let stufe = "info", folge = [], erste = null;
      const stopp = { jetzt: false };
      const zu = (ok) => { stopp.jetzt = true; e.remove(); offen = null; abbrechenJetzt = null; wurzel.classList.remove("kc-zu"); klickSchlucken(); fertig(ok); };
      abbrechenJetzt = () => zu(false);
      const text = (html) => { t.innerHTML = html; t.classList.add("an"); };
      function leiste(knoepfe) {
        l.innerHTML = "";
        for (const [txt, fn, art] of knoepfe) { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; if (art) b.className = art; b.onclick = fn; l.appendChild(b); }
      }
      function zeigeInfo() {
        stufe = "info"; folge = [];
        if (NF) text("<b>Notfall-Code festlegen</b>Tippe genau " + LANG + (LANG === 1 ? " Kachel" : " Kacheln") + " – so viele wie dein Kurz-Code, aber in anderer Folge. " +
          "<em>Tippst du ihn beim Öffnen, löscht OFFK3Y still alles</em> und öffnet sich leer.");
        else text("<b>Kurz-Code festlegen</b>Tippe " + minK() + " bis 8 Kacheln nacheinander – das ist dein geheimer Code. Er sperrt nicht nur den Bildschirm: " +
          "<em>Chats und Kontakte liegen dann verschlüsselt auf dem Handy</em> – nach 10 falschen Versuchen sind sie gelöscht. Dieselbe Kachel darf mehrmals vorkommen.");
        leiste([["Abbrechen", () => zu(false), "kc-zurueck"], ["Los geht’s", zeigeWaehlen, "kc-haupt"]]);
        stopp.jetzt = false; beispiel(e, stopp);
      }
      function zeigeWaehlen() {
        stopp.jetzt = true; stufe = "waehlen"; folge = []; marken(e, folge); e.classList.remove("bestaetigen");
        text(NF ? "<b>Notfall-Folge tippen</b>Genau " + LANG + (LANG === 1 ? " Kachel" : " Kacheln") + ", anders als dein Kurz-Code. Zahlen und Raster siehst du nur jetzt beim Festlegen – beim Öffnen ist der Bildschirm leer."
          : "<b>Deine Folge tippen</b>" + minK() + " bis 8 Kacheln. Die Zahlen zeigen die Reihenfolge. Zahlen und Raster siehst du nur jetzt beim Festlegen – beim Öffnen ist der Bildschirm leer. Merk dir die Stellen auf dem Bild.");
        leisteWaehlen();
      }
      function leisteWaehlen() {
        leiste([["Abbrechen", () => zu(false), "kc-zurueck"], ["Neu", () => { folge = []; marken(e, folge); leisteWaehlen(); }, "kc-zurueck"],
          ["Weiter (" + folge.length + "/" + LANG + ")", (NF ? folge.length === LANG : folge.length >= minK()) ? zeigeBestaetigen : () => {}, (NF ? folge.length === LANG : folge.length >= minK()) ? "kc-haupt" : "kc-haupt aus"]]);
      }
      function zeigeBestaetigen() {
        stufe = "bestaetigen"; erste = folge.slice(); folge = []; marken(e, []); e.classList.add("bestaetigen");
        text("<b>Zur Bestätigung nochmal</b>Tippe dieselbe Folge noch einmal – ohne Zahlen und ohne Raster, genau so wie später beim Öffnen.");
        leisteBestaetigen();
      }
      function leisteBestaetigen() {
        leiste([["Zurück", () => { folge = erste.slice(); stufe = "waehlen"; marken(e, folge); e.classList.remove("bestaetigen"); text("<b>Deine Folge tippen</b>" + minK() + " bis 8 Kacheln. Die Zahlen zeigen die Reihenfolge. Zahlen und Raster siehst du nur jetzt beim Festlegen – beim Öffnen ist der Bildschirm leer. Merk dir die Stellen auf dem Bild."); leisteWaehlen(); }, "kc-zurueck"],
          [folge.length + " / " + erste.length, () => {}, "kc-zaehler"]]);
      }
      raster.addEventListener("pointerdown", async (ev) => {
        const k = ev.target.closest(".kc-kachel"); if (!k) return;
        ev.preventDefault(); tippPunkt(e, ev.clientX, ev.clientY);
        const i = Number(k.dataset.i);
        if (stufe === "info") { zeigeWaehlen(); }
        if (stufe === "waehlen") {
          if (folge.length >= LANG) { text(NF ? "<b>Genau " + LANG + " Tipps</b>Tippe auf „Weiter“ oder fang mit „Neu“ von vorn an." : "<b>Höchstens 8 Tipps</b>Tippe auf „Weiter“ oder fang mit „Neu“ von vorn an."); return; }
          folge.push(i); marken(e, folge); leisteWaehlen();
        } else if (stufe === "bestaetigen") {
          folge.push(i); leisteBestaetigen();
          if (folge.length < erste.length) return;
          if (folge.join(",") === erste.join(",")) {
            if (!NF) { zeigeWort(); return; }
            if (tr() ? await window.tresor.pruefeSitzung(erste) : (await pruefwert(erste, g0.s)) === g0.h) {
              wackeln(e); folge = []; stufe = "waehlen"; marken(e, []); e.classList.remove("bestaetigen");
              text("<b>Das ist dein Kurz-Code</b>Der Notfall-Code muss eine andere Folge sein. Bitte neu tippen.");
              leisteWaehlen(); return;
            }
            if (tr()) {
              try { await window.tresor.notfallSetzen(erste); }
              catch (x) { wackeln(e); folge = []; text("<b>Keine Verbindung</b>Der Notfall-Code wird beim Server hinterlegt. Bitte mit Internet nochmal tippen."); leisteBestaetigen(); return; }
              schreib("kurz_notfall", { n: erste.length, tr: 1 });
            } else {
              const salz = hexVon(crypto.getRandomValues(new Uint8Array(16)));
              schreib("kurz_notfall", { s: salz, h: await pruefwert(erste, salz), n: erste.length });
            }
            zu(true);
          }
          else {
            wackeln(e); folge = [];
            text("<b>Stimmt nicht überein</b>Nochmal dieselbe Folge tippen – oder mit „Zurück“ Zahlen und Raster wieder ansehen.");
            leisteBestaetigen();
          }
        }
      });
      function zeigeWort() {
        stufe = "wort"; raster.style.pointerEvents = "none"; t.classList.remove("an");
        const w = document.createElement("div"); w.className = "kc-wort";
        w.innerHTML = '<b>Sicherheitswort festlegen</b><span>Falls du deinen Kurz-Code einmal vergisst, kommst du mit diesem Wort wieder hinein. ' +
          'Nimm etwas, das du dir leicht merkst – z. B. ein Datum, ein Wort oder einen Namen. Aber nichts, was Leute aus deiner Nähe sofort erraten.</span>' +
          '<input type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Sicherheitswort" aria-label="Sicherheitswort">' +
          '<p class="kc-wort-fehler"></p>';
        e.appendChild(w);
        const feld = w.querySelector("input"), fehler = w.querySelector(".kc-wort-fehler");
        const speichern = async () => {
          if (wortNorm(feld.value).length < WORT_MIN) { fehler.textContent = "Bitte mindestens " + WORT_MIN + " Zeichen."; return; }
          fehler.textContent = "Tresor wird angelegt …";
          try { await window.tresor.anlegen(erste, feld.value); }
          catch (x) { fehler.textContent = "Hat nicht geklappt (" + (x && x.message ? x.message : "keine Verbindung") + ") – bitte nochmal „Speichern“."; return; }
          schreib("kurz_wort_fehl", 0); schreib("kurz_wort_pause", 0);
          feld.blur(); w.remove(); notfallFrage();
        };
        feld.addEventListener("keydown", (ev) => { if (ev.key === "Enter") speichern(); });
        leiste([["Abbrechen", () => zu(false), "kc-zurueck"], ["Speichern", speichern, "kc-haupt"]]);
        leisteUnterWort(e, w);
      }
      function notfallFrage() {
        stufe = "frage"; raster.style.pointerEvents = "none"; marken(e, []);
        text("<b>Kurz-Code ist angelegt ✓</b>Willst du auch einen <em>Notfall-Code</em> einstellen? Das ist ein zweiter Kurz-Code für den Notfall: " +
          "Zwingt dich jemand, OFFK3Y zu öffnen, tippst du ihn – dann löscht OFFK3Y still alle Kontakte, Chats, Gruppen und Beiträge und öffnet sich leer. " +
          "Du kannst ihn auch später im Menü unter Sicherheit einschalten.");
        leiste([["Nein", () => zu(true), "kc-zurueck"], ["Ja, einstellen", () => { notfallGleich = true; zu(true); }, "kc-haupt"]]);
      }
      zeigeInfo();
      if (anlass === "neu") text("<b>Neuen Kurz-Code festlegen</b>Du bist mit deinem Sicherheitswort hineingekommen – der alte Kurz-Code ist gelöscht. " +
        "Tippe " + minK() + " bis 8 Kacheln nacheinander. <em>Dieselbe Kachel darf mehrmals vorkommen</em>, z. B. 3× unten rechts.");
    });
  }

  async function einrichtenGanz(anlass) {
    notfallGleich = false;
    const ok = await einrichten(anlass);
    if (ok && notfallGleich) { notfallGleich = false; await new Promise((x) => setTimeout(x, 250)); await einrichten("notfall"); }
    return ok;
  }
  function menueZeigen() {
    const s = document.getElementById("m-kurzcode");
    if (s) s.checked = an();
    const n = document.getElementById("m-notfall");
    if (n) n.checked = an() && !!notfall();
    if (n) { const l = n.closest("label"), h = l && l.nextElementSibling; if (l) l.classList.toggle("weg", !an()); if (h && h.classList.contains("hinweis")) h.classList.toggle("weg", !an()); }
    const m = document.getElementById("m-kurz-min"); if (m) m.textContent = String(minK());
  }
  const schalter = document.getElementById("m-kurzcode");
  if (schalter) {
    schalter.onchange = async () => {
      if (schalter.checked) {
        schalter.checked = false;
        {
          document.getElementById("frage-box").classList.add("rot");
          let ok = false;
          try { ok = await bestaetigen("Achtung", "Mit Kurz-Code öffnet sich die App nur noch mit ihm. Vergisst du deinen Kurz-Code und dein Sicherheitswort, sind alle deine Daten und Kontakte verloren – du kommst nicht mehr in die App.", "Verstanden", warnSymbol()); }
          finally { document.getElementById("frage-box").classList.remove("rot"); }
          if (!ok) return;
        }
        if (await einrichtenGanz()) { menueZeigen(); melde("Kurz-Code ist an ✓ – ab jetzt bei jedem Öffnen" + (notfall() ? " (mit Notfall-Code)" : ""), "ok"); }
      } else {
        schalter.checked = true;
        if (await bestaetigen("Kurz-Code ausschalten?", "Dann öffnet sich OFFK3Y wieder ohne Code – jeder, der dein Handy in der Hand hat, kommt hinein.", "Ausschalten")) {
          if (tr()) await window.tresor.aufloesen();
          schreib("kurz_code", null); schreib("kurz_notfall", null); menueZeigen(); melde("Kurz-Code ist aus", "ok");
        }
      }
    };
  }
  const nfSchalter = document.getElementById("m-notfall");
  if (nfSchalter) {
    nfSchalter.onchange = async () => {
      if (nfSchalter.checked) {
        nfSchalter.checked = false;
        if (!an()) { melde("Erst den Kurz-Code einschalten – der Notfall-Code ist ein zweiter Kurz-Code", "fehler"); return; }
        document.getElementById("frage-box").classList.add("rot");
        let ok = false;
        try { ok = await bestaetigen("Notfall-Code", "Für den Fall, dass dich jemand zwingt, OFFK3Y zu öffnen: Tippst du statt deines Kurz-Codes den Notfall-Code, löscht OFFK3Y still alle Kontakte, Chats, Gruppen und Beiträge auf diesem Handy und öffnet sich leer – als wäre es neu eingerichtet. Das lässt sich nicht rückgängig machen.", "Verstanden", warnSymbol()); }
        finally { document.getElementById("frage-box").classList.remove("rot"); }
        if (!ok) return;
        if (await einrichten("notfall")) { menueZeigen(); melde("Notfall-Code ist an ✓", "ok"); }
      } else {
        nfSchalter.checked = true;
        if (await bestaetigen("Notfall-Code ausschalten?", "Dann gibt es nur noch deinen normalen Kurz-Code.", "Ausschalten")) { if (tr()) await window.tresor.notfallAus(); schreib("kurz_notfall", null); menueZeigen(); melde("Notfall-Code ist aus", "ok"); }
      }
    };
  }
  {
    const g = gespeichert();
    if (g && g.h && !g.tr) {
      schreib("kurz_code", null); schreib("kurz_notfall", null);
      setTimeout(() => { try { hinweisFenster("Kurz-Code neu festlegen", "Der Kurz-Code schützt jetzt zusätzlich deine Chats: Sie liegen dann verschlüsselt auf dem Handy. Bitte lege ihn neu fest: auf „OFFK3Y“ tippen → Sicherheit → Kurz-Code.", "ok"); } catch (x) {   } }, 6000);
    }
  }
  {
    const nf = notfall();
    if (nf && nf.h && tr()) setTimeout(function nfHinweis() {
      if (!window.tresor.offen()) { setTimeout(nfHinweis, 5000); return; }
      try { if (sessionStorage.getItem("kc_nf_gesagt")) return; sessionStorage.setItem("kc_nf_gesagt", "1"); } catch (x) {   }
      try { hinweisFenster("Notfall-Code neu festlegen", "Sicherheits-Update: Bitte schalte den Notfall-Code einmal aus und gleich wieder ein (auf „OFFK3Y“ tippen → Sicherheit). Danach lässt er sich auf diesem Handy nicht mehr ausrechnen.", "info"); } catch (x) {   }
    }, 6000);
  }
  menueZeigen();

  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (!offen) wurzel.classList.add("kc-vorhang"); sperren(); } else if (!offen) wurzel.classList.remove("kc-vorhang"); });
  window.addEventListener("pagehide", () => sperren());
  window.addEventListener("blur", () => { if (!offen && !window.mikroFreigabe) wurzel.classList.add("kc-vorhang"); });
  window.addEventListener("focus", () => setTimeout(() => { if (!document.hidden && document.hasFocus()) wurzel.classList.remove("kc-vorhang"); }, 250));
  document.addEventListener("pointerdown", () => { if (!offen) wurzel.classList.remove("kc-vorhang"); }, true);
  if (window.__ksStartEntschieden && !window.__ksSequenz) sperren();

  function leisteUnterWort(e, w) {
    const setzen = () => { if (w.isConnected) e.style.setProperty("--kc-wort-unten", Math.round(w.getBoundingClientRect().bottom + 10) + "px"); };
    e.classList.add("kc-wort-an"); setzen(); requestAnimationFrame(setzen);
    const ro = window.ResizeObserver ? new ResizeObserver(setzen) : null; if (ro) ro.observe(w);
    window.addEventListener("resize", setzen);
    const mo = new MutationObserver(() => {
      if (w.isConnected) return;
      e.classList.remove("kc-wort-an"); window.removeEventListener("resize", setzen); if (ro) ro.disconnect(); mo.disconnect();
    });
    mo.observe(e, { childList: true });
  }

  if (typeof menueFuellen === "function") menueFuellen = ((alt) => function () { const w = alt.apply(this, arguments); try { menueZeigen(); } catch (x) {   } return w; })(menueFuellen);
  window.kurzCode = { an, eingabe, sperren, einrichten, offen: () => !!offen, zurueck: () => { if (abbrechenJetzt) abbrechenJetzt(); } };
})();
