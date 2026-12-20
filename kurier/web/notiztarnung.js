(function () {
  "use strict";
  const K_TUER = "nt_tuer", K_NOTIZEN = "nt_notizen", K_SITZUNG = "nt_offen", K_ZULETZT = "nt_zuletzt", MAX = 200, RUHE_MS = 15 * 3600000;
  const K_JEDES = "nt_jedes";
  const jedes = () => { if (NATIV) return false; try { return localStorage.getItem(K_JEDES) === "1"; } catch (x) { return false; } };
  const html = document.documentElement;
  const NATIV = window.NotizHalter || null;
  const APP = !NATIV && window.NotizenApp && typeof window.NotizenApp.tarnungSetzen === "function" ? window.NotizenApp : null;
  const APPN = APP && typeof APP.notizenLesen === "function" && typeof APP.notizenSpeichern === "function" ? APP : null;
  const appSperrt = () => { try { return !!(APP && APP.tarnungAktiv()); } catch (x) { return false; } };
  const tuer = () => { if (NATIV) return { s: "app", h: "app" }; try { const t = JSON.parse(localStorage.getItem(K_TUER) || "null"); return t && t.s && t.h ? t : null; } catch (x) { return null; } };
  const sitzungOffen = () => { try { return sessionStorage.getItem(K_SITZUNG) === "1"; } catch (x) { return false; } };
  const sperrtApp = appSperrt();
  if (tuer() && !sitzungOffen() && !sperrtApp) html.classList.add("nt-an");

  const en = () => { let sp = null; try { sp = NATIV ? NATIV.sprache() : localStorage.getItem("bv_sprache"); } catch (x) { sp = null; }
    if (sp !== "de" && sp !== "en") sp = String(navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en"; return sp === "en"; };
  const T = (de, eng) => (en() ? eng : de);
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const pruefwert = async (salz, text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("OKNT|" + salz + "|" + String(text).trim())));
  const zufall = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const mischen = (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = zufall(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const EINKAUF = () => T(["Milch", "Eier", "Brot", "Butter", "Käse", "Tomaten", "Gurke", "Bananen", "Äpfel", "Kaffee", "Nudeln", "Reis", "Joghurt", "Spülmittel", "Klopapier", "Zwiebeln", "Paprika", "Mineralwasser", "Haferflocken", "Hackfleisch"],
                          ["Milk", "Eggs", "Bread", "Butter", "Cheese", "Tomatoes", "Cucumber", "Bananas", "Apples", "Coffee", "Pasta", "Rice", "Yoghurt", "Washing-up liquid", "Toilet paper", "Onions", "Peppers", "Mineral water", "Oats", "Minced meat"]);
  const SONST = () => T(["Zahnarzt Donnerstag 15:30", "Paket beim Nachbarn abholen", "Termin für Reifenwechsel machen", "Mama zurückrufen", "Stromabschlag prüfen", "Geschenk für Toms Geburtstag", "Fahrradlicht reparieren", "Dienstag Müll rausstellen", "Fitnessstudio kündigen", "Pfandflaschen wegbringen", "Bücher bis Freitag zurückgeben", "Heizungsableser Mittwoch"],
                        ["Dentist Thursday 3:30 pm", "Pick up parcel from neighbour", "Book tyre change", "Call mum back", "Check electricity bill", "Present for Tom's birthday", "Fix bike light", "Put the bin out on Tuesday", "Cancel gym membership", "Return bottles", "Return library books by Friday", "Heating meter reading Wednesday"]);
  function startNotizen() {
    const jetzt = Date.now();
    return [
      { id: "a" + jetzt, t: jetzt - 3600000 * (2 + zufall(20)), name: T("Einkaufsliste", "Shopping list"), text: mischen(EINKAUF()).slice(0, 7 + zufall(3)).map((x) => "☐ " + x).join("\n") },
      { id: "b" + jetzt, t: jetzt - 86400000 * (1 + zufall(5)), name: T("Sonstiges", "Other"), text: mischen(SONST()).slice(0, 5 + zufall(2)).join("\n") },
    ];
  }
  const notizen = () => { try { const l = JSON.parse((NATIV ? NATIV.lesen() : APPN ? APPN.notizenLesen() : localStorage.getItem(K_NOTIZEN)) || "null"); return Array.isArray(l) ? l : null; } catch (x) { return null; } };
  const notizenSpeichern = (l) => { try { const j = JSON.stringify(l.slice(0, MAX)); if (NATIV) NATIV.speichern(j); else if (APPN) APPN.notizenSpeichern(j); else localStorage.setItem(K_NOTIZEN, j); } catch (x) {   } };
  (function zusammenlegen() {
    if (!APPN) return;
    let lokal = null, app = null;
    try { lokal = JSON.parse(localStorage.getItem(K_NOTIZEN) || "null"); } catch (x) { lokal = null; }
    if (!Array.isArray(lokal)) return;
    try { app = JSON.parse(APPN.notizenLesen() || "null"); } catch (x) { app = null; }
    if (!Array.isArray(app) || !app.length) app = lokal;
    else {
      const ids = new Set(app.map((n) => n && n.id));
      for (const n of lokal) if (n && n.id && String(n.id).charAt(0) === "n" && !ids.has(n.id) && app.length < MAX) app.push(n);
    }
    try { APPN.notizenSpeichern(JSON.stringify(app.slice(0, MAX))); localStorage.removeItem(K_NOTIZEN); } catch (x) {   }
  })();
  const NAME_MAX = 120, TEXT_MAX = 20000;
  function altUmstellen() {
    const l = notizen(); if (!l || !l.some((n) => n && n.name == null)) return;
    for (const n of l) if (n && n.name == null) { const z = String(n.text || "").split("\n"); n.name = (z[0] || "").trim().slice(0, NAME_MAX); n.text = z.slice(1).join("\n"); }
    notizenSpeichern(l);
  }
  const datum = (t) => { const d = new Date(t), h = new Date(); return d.toDateString() === h.toDateString() ? d.toLocaleTimeString(en() ? "en-GB" : "de-DE", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString(en() ? "en-GB" : "de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" }); };

  let wurzel = null, aktuelle = null, suche = "";
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function bauen() {
    if (wurzel) return wurzel;
    wurzel = el("div"); wurzel.id = "nt-wurzel"; wurzel.setAttribute("translate", "no");
    document.documentElement.appendChild(wurzel);
    return wurzel;
  }
  function liste() {
    const w = bauen(); w.textContent = ""; aktuelle = null;
    const kopf = el("div", "nt-kopf"); kopf.appendChild(el("h1", "nt-titel", T("Notizen", "Notes"))); w.appendChild(kopf);
    altUmstellen();
    const l = notizen() || []; l.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.t - a.t);
    w.appendChild(el("p", "nt-zahl", l.length + " " + (l.length === 1 ? T("Notiz", "note") : T("Notizen", "notes"))));
    const such = el("input", "nt-suche"); such.type = "search"; such.name = "nt-such-liste"; such.value = suche; such.placeholder = T("Suchen", "Search");
    for (const [a, b] of [["autocomplete", "off"], ["autocorrect", "off"], ["autocapitalize", "off"], ["enterkeyhint", "search"]]) such.setAttribute(a, b);
    such.spellcheck = false; w.appendChild(such);
    const ul = el("div", "nt-liste");
    const filtern = () => {
      const q = such.value.trim().toLowerCase(); suche = such.value;
      for (const b of ul.children) b.style.display = !q || b.dataset.s.includes(q) ? "" : "none";
    };
    such.addEventListener("input", filtern);
    such.addEventListener("keydown", (e) => { if (e.key === "Enter") such.blur(); });
    for (const n of l) {
      const b = el("button", "nt-eintrag"); b.type = "button"; b.dataset.s = (String(n.name || "") + "\n" + String(n.text || "")).toLowerCase();
      const nb = el("b", "", n.name || T("Ohne Namen", "Untitled")); if (!n.name) nb.classList.add("nt-ohne"); if (n.pin) nb.classList.add("nt-pin"); b.appendChild(nb);
      const u = el("span", "", datum(n.t) + "  " + String(n.text || "").split("\n").join(" ").slice(0, 60)); b.appendChild(u);
      halten(b, n.id);
      ul.appendChild(b);
    }
    w.appendChild(ul); filtern();
    const plus = el("button", "nt-plus", "+"); plus.type = "button"; plus.setAttribute("aria-label", T("Neue Notiz", "New note"));
    plus.onclick = () => { if ((notizen() || []).length >= MAX) { kurz(T("Höchstens " + MAX + " Notizen – lösche erst eine.", "At most " + MAX + " notes – delete one first.")); return; } bearbeiten(null); };
    w.appendChild(plus);
  }
  function halten(b, id) {
    let t = null, gehalten = false, x0 = 0, y0 = 0;
    const weg = () => { clearTimeout(t); t = null; };
    b.addEventListener("pointerdown", (e) => { gehalten = false; x0 = e.clientX; y0 = e.clientY; weg(); t = setTimeout(() => { gehalten = true; haltMenue(b, id); }, 500); });
    b.addEventListener("pointermove", (e) => { if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) weg(); });
    for (const a of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(a, weg);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.onclick = () => { if (gehalten) { gehalten = false; return; } bearbeiten(id); };
  }
  function haltMenueZu() {
    if (!wurzel) return;
    for (const x of wurzel.querySelectorAll(".nt-hmenue-huelle")) x.remove();
    for (const x of wurzel.querySelectorAll(".nt-gehalten")) x.classList.remove("nt-gehalten");
  }
  function haltMenue(b, id) {
    const w = bauen(); haltMenueZu();
    const h = el("div", "nt-hmenue-huelle"), m = el("div", "nt-hmenue");
    const bea = el("button", "", T("Bearbeiten", "Edit")), loe = el("button", "nt-rot", T("Löschen", "Delete")); bea.type = loe.type = "button";
    const jetzt = (notizen() || []).find((x) => x.id === id) || {};
    const pin = el("button", "", jetzt.pin ? T("Lösen", "Unpin") : T("Anheften", "Pin")), kop = el("button", "", T("Text kopieren", "Copy text")); pin.type = kop.type = "button";
    bea.onclick = () => { haltMenueZu(); bearbeiten(id); };
    loe.onclick = () => { haltMenueZu(); loeschenFragen(id); };
    pin.onclick = () => {
      haltMenueZu(); const l2 = notizen() || [], x = l2.find((y) => y.id === id); if (!x) return;
      if (x.pin) delete x.pin; else x.pin = 1; notizenSpeichern(l2); liste();
    };
    kop.onclick = () => { haltMenueZu(); kopieren(String(jetzt.text || "")); };
    let frisch = true;
    const frei = () => { document.removeEventListener("pointerup", frei, true); document.removeEventListener("pointercancel", frei, true); setTimeout(() => { ohneAuswahl(); frisch = false; m.classList.remove("nt-frisch"); }, 450); };
    document.addEventListener("pointerup", frei, true); document.addEventListener("pointercancel", frei, true);
    m.classList.add("nt-frisch");
    const ohneAuswahl = () => { try { const sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (x) {   } };
    ohneAuswahl();
    for (const a of ["selectstart", "contextmenu"]) h.addEventListener(a, (e) => e.preventDefault());
    for (const k of [bea, pin, kop, loe]) { const f = k.onclick; k.onclick = (e) => { if (frisch) { if (e) { e.preventDefault(); e.stopPropagation(); } return; } f(e); }; }
    m.append(bea, pin, kop, loe); h.appendChild(m);
    h.addEventListener("pointerdown", (e) => { if (e.target === h) { e.preventDefault(); haltMenueZu(); } });
    b.classList.add("nt-gehalten"); w.appendChild(h);
    const r = b.getBoundingClientRect(), wr = w.getBoundingClientRect();
    let oben = r.bottom - wr.top - 8;
    if (oben + m.offsetHeight + 16 > wr.height) oben = r.top - wr.top - m.offsetHeight + 8;
    m.style.top = Math.max(8, oben) + "px";
  }
  function loeschenFragen(id) {
    const w = bauen(), f = el("div", "nt-frage"), box = el("div", "nt-frage-box");
    box.appendChild(el("p", "", T("Notiz löschen?", "Delete note?")));
    const nein = el("button", "", T("Abbrechen", "Cancel")), ja = el("button", "nt-rot", T("Löschen", "Delete")); nein.type = ja.type = "button";
    nein.onclick = () => f.remove();
    ja.onclick = () => { notizenSpeichern((notizen() || []).filter((x) => x.id !== id)); f.remove(); liste(); };
    box.append(nein, ja); f.appendChild(box); w.appendChild(f);
  }
  function kopieren(text) {
    const alt = () => {
      const t = el("textarea", "nt-kopie"); t.value = text; t.setAttribute("readonly", ""); bauen().appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (x) { ok = false; }
      t.remove(); return ok;
    };
    const fertig = (ok) => kurz(ok ? T("Kopiert", "Copied") : T("Kopieren ging nicht", "Could not copy"));
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => fertig(true), () => fertig(alt())); return; } } catch (x) {   }
    fertig(alt());
  }
  function kurz(text) {
    const w = bauen(), m = el("div", "nt-meldung", text); w.appendChild(m); setTimeout(() => m.remove(), 2600);
  }
  function abhaken(feld) {
    const BOX = /^[☐☑] /;
    const zeilenAnfang = (v, p) => v.lastIndexOf("\n", p - 1) + 1;
    feld.addEventListener("input", (e) => {
      const v = feld.value, p = feld.selectionStart;
      if (p !== feld.selectionEnd) return;
      const a = zeilenAnfang(v, p);
      if (v.slice(a, p) === "- ") { feld.setRangeText("☐ ", a, p, "end"); return; }
      const art = String(e.inputType || "");
      if (art.indexOf("insert") === 0 && p > 0 && v.charAt(p - 1) === "\n") {
        const va = zeilenAnfang(v, p - 1), vor = v.slice(va, p - 1);
        if (!BOX.test(vor)) return;
        if (vor.length <= 2) feld.setRangeText("", va, p, "end");
        else feld.setRangeText("☐ ", p, p, "end");
      }
    });
    feld.addEventListener("click", () => {
      const v = feld.value, p = feld.selectionStart;
      if (p !== feld.selectionEnd) return;
      const a = zeilenAnfang(v, p);
      if (p - a > 1 || !BOX.test(v.slice(a, a + 2))) return;
      let ende = v.indexOf("\n", a); if (ende < 0) ende = v.length;
      feld.setRangeText(v.charAt(a) === "☐" ? "☑" : "☐", a, a + 1, "preserve");
      feld.setSelectionRange(ende, ende);
    });
  }
  function bearbeiten(id) {
    const w = bauen(); w.textContent = "";
    const l = notizen() || [], n = id ? l.find((x) => x.id === id) : null;
    let autoName = "";
    if (!n) {
      const wort = T("Notiz", "Note"), re = new RegExp("^" + wort + " (\\d+)$");
      let hoch = 0; for (const x of l) { const m = re.exec(String((x && x.name) || "")); if (m) hoch = Math.max(hoch, Number(m[1])); }
      autoName = wort + " " + (hoch + 1);
    }
    aktuelle = { id: n ? n.id : null, name: n ? String(n.name || "") : "" };
    const leiste = el("div", "nt-leiste");
    const zur = el("button", "nt-zurueck", "‹ " + T("Notizen", "Notes")); zur.type = "button";
    const loe = el("button", "nt-loeschen", T("Löschen", "Delete")); loe.type = "button";
    const spe = el("button", "nt-speichern", T("Speichern", "Save")); spe.type = "button";
    leiste.append(zur, loe, spe); w.appendChild(leiste);
    const namekopf = el("div", "nt-namekopf"); w.appendChild(namekopf);
    const nameAnzeigen = () => {
      namekopf.textContent = "";
      if (!aktuelle.name) { nameLeiste(false); return; }
      const h = el("h2", "nt-name", aktuelle.name); h.setAttribute("role", "button"); h.tabIndex = 0;
      h.onclick = () => nameLeiste(true);
      namekopf.appendChild(h);
    };
    const nameLeiste = (fokus) => {
      namekopf.textContent = "";
      const f = el("form", "nt-nameleiste"), ein = el("input", "nt-nameein"), ok = el("button", "nt-nameok");
      ein.type = "search"; ein.name = "nt-such-name"; ein.value = aktuelle.name; ein.maxLength = NAME_MAX; ein.placeholder = autoName || T("Name der Notiz", "Note name");
      ein.setAttribute("autocomplete", "off"); ein.setAttribute("autocorrect", "off"); ein.setAttribute("autocapitalize", "sentences"); ein.setAttribute("enterkeyhint", "done"); ein.spellcheck = false;
      ok.type = "submit"; ok.setAttribute("aria-label", T("Name speichern", "Save name"));
      f.onsubmit = async (e) => {
        e.preventDefault();
        const v = ein.value.trim().slice(0, NAME_MAX);
        if (v && await tuerPruefen(v)) return;
        aktuelle.name = v || autoName; nameAnzeigen(); if (aktuelle.name) feld.focus();
      };
      f.append(ein, ok); namekopf.appendChild(f);
      if (fokus) { ein.focus(); try { ein.setSelectionRange(ein.value.length, ein.value.length); } catch (x) {   } }
    };
    const feld = el("textarea", "nt-feld"); feld.value = n ? n.text : ""; feld.placeholder = T("Notiz schreiben …", "Write a note …");
    feld.setAttribute("autocomplete", "off"); feld.setAttribute("autocorrect", "off"); feld.setAttribute("autocapitalize", "sentences"); feld.spellcheck = false;
    w.appendChild(feld);
    abhaken(feld);
    nameAnzeigen();
    if (!n) { loe.classList.add("weg"); const e = namekopf.querySelector("input"); if (e) e.focus(); }
    const fertig = async (speichernJa) => {
      const text = feld.value;
      const offen = namekopf.querySelector("input");
      if (offen) aktuelle.name = offen.value.trim().slice(0, NAME_MAX);
      if (NATIV && typeof NATIV.pruefenPaar === "function") { if (await tuerPaarPruefen(aktuelle.name || "", text)) return; }
      else {
        if (aktuelle.name && await tuerPruefen(aktuelle.name)) return;
        if (await tuerPruefen(text)) return;
      }
      if (!aktuelle.name && text.trim()) aktuelle.name = autoName;
      const name = aktuelle.name;
      const neuLeer = !aktuelle.id && !text.trim() && (!name || name === autoName);
      if (speichernJa && !neuLeer && (text.trim() || name)) {
        const liste2 = notizen() || [];
        if (aktuelle.id) { const x = liste2.find((y) => y.id === aktuelle.id); if (x) { x.name = name; x.text = text.slice(0, TEXT_MAX); x.t = Date.now(); } }
        else { if (liste2.length >= MAX) { kurz(T("Höchstens " + MAX + " Notizen.", "At most " + MAX + " notes.")); return; } liste2.push({ id: "n" + Date.now() + zufall(1000), t: Date.now(), name, text: text.slice(0, TEXT_MAX) }); }
        notizenSpeichern(liste2);
      }
      feld.blur(); liste();
    };
    spe.onclick = () => fertig(true);
    zur.onclick = () => { feld.blur(); const e = namekopf.querySelector("input"); if (e) e.blur(); liste(); };
    loe.onclick = () => { if (aktuelle.id) loeschenFragen(aktuelle.id); };
  }
  async function tuerPaarPruefen(name, text) {
    if (!String(name).trim() && !String(text).trim()) return false;
    let ok = false; try { ok = !!NATIV.pruefenPaar(String(name).trim(), String(text).trim()); } catch (x) { ok = false; }
    return ok;
  }
  async function tuerPruefen(text) {
    const t = tuer(); if (!t || !String(text).trim()) return false;
    if (NATIV) { let ok = false; try { ok = !!NATIV.pruefen(String(text).trim()); } catch (x) { ok = false; } return ok; }
    let ok = false; try { ok = (await pruefwert(t.s, text)) === t.h; } catch (x) { ok = false; }
    if (!ok) return false;
    try { sessionStorage.setItem(K_SITZUNG, "1"); localStorage.setItem(K_ZULETZT, String(Date.now())); } catch (x) {   }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (wurzel) { wurzel.remove(); wurzel = null; }
    html.classList.remove("nt-an");
    return true;
  }
  window.ntZurueck = () => {
    if (!wurzel || !html.classList.contains("nt-an")) return false;
    const f = wurzel.querySelector(".nt-frage"); if (f) { f.remove(); return true; }
    if (wurzel.querySelector(".nt-hmenue-huelle")) { haltMenueZu(); return true; }
    const z = wurzel.querySelector(".nt-zurueck"); if (aktuelle && z) { z.click(); return true; }
    return "liste";
  };
  function zeigen() { if (!tuer()) return; if (!notizen()) notizenSpeichern(startNotizen()); html.classList.add("nt-an"); liste(); }

  const zuletzt = () => { try { return Number(localStorage.getItem(K_ZULETZT)) || 0; } catch (x) { return 0; } };
  let zuletztGemerkt = 0;
  const merken = () => { const j = Date.now(); if (j - zuletztGemerkt < 60000) return; zuletztGemerkt = j; try { localStorage.setItem(K_ZULETZT, String(j)); } catch (x) {   } };
  const zuLange = () => { const z = zuletzt(); return z > 0 && Date.now() - z > RUHE_MS; };
  ["pointerdown", "keydown"].forEach((a) => document.addEventListener(a, () => { if (!html.classList.contains("nt-an")) merken(); }, true));
  document.addEventListener("visibilitychange", () => {
    if (!tuer() || NATIV) return;
    if (jedes()) {
      if (document.hidden && !html.classList.contains("nt-an")) { try { sessionStorage.removeItem(K_SITZUNG); } catch (x) {   } zeigen(); }
      return;
    }
    if (sperrtApp || appSperrt()) return;
    if (document.hidden) { if (!html.classList.contains("nt-an")) { zuletztGemerkt = 0; merken(); } return; }
    if (zuLange()) { try { sessionStorage.removeItem(K_SITZUNG); } catch (x) {   } zeigen(); }
  });
  function ntStandMelden() {
    if (NATIV) return;
    try { html.classList.toggle("nt-jedes", !!tuer() && jedes()); } catch (x) {   }
    try { if (window.caches) caches.open("nt-stand").then((c) => c.put("/__nt", new Response(JSON.stringify({ t: tuer() ? 1 : 0 }), { headers: { "Content-Type": "application/json" } }))).catch(() => {}); } catch (x) {   }
  }
  function appAbgleich() {
    ntStandMelden();
    if (!APP) return;
    const t = tuer(); if (!t) return;
    try { APP.tarnungSetzen(t.s, t.h, JSON.stringify(notizen() || []), en() ? "en" : "de"); } catch (x) {   }
  }
  function tarnungAusApp() {
    ntStandMelden();
    if (!APP) return;
    try {
      if (typeof APP.tarnungAus === "function") APP.tarnungAus();
    } catch (x) {   }
  }
  const tarnungAn = () => !!tuer() || appSperrt();
  window.ntAppOffen = () => {
    try { sessionStorage.setItem(K_SITZUNG, "1"); localStorage.setItem(K_ZULETZT, String(Date.now())); } catch (x) {   }
    if (wurzel) { wurzel.remove(); wurzel = null; }
    html.classList.remove("nt-an");
  };
  const start = () => {
    if (NATIV) { zeigen(); try { if (wurzel && document.getElementById("nt-wurzel") && typeof NATIV.bereit === "function") NATIV.bereit(); } catch (x) {   } return; }
    appAbgleich();
    if (sperrtApp) { html.classList.remove("nt-an"); menue(); return; }
    if (tuer() && (!sitzungOffen() || zuLange())) zeigen();
    menue();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  function unterZeigen() {
    const j = document.getElementById("m-notiz-jedes"); if (!j) return;
    const an = !!tuer(), l = j.closest("label"), h = l && l.nextElementSibling;
    j.checked = an && jedes();
    if (l) l.classList.toggle("weg", !an);
    if (h && h.classList.contains("hinweis")) h.classList.toggle("weg", !an);
  }
  function menue() {
    const s = document.getElementById("m-notiz"); if (!s || s.dataset.nt) return; s.dataset.nt = "1";
    s.checked = tarnungAn();
    const j = document.getElementById("m-notiz-jedes");
    if (j) j.onchange = () => {
      try { if (j.checked) localStorage.setItem(K_JEDES, "1"); else localStorage.removeItem(K_JEDES); } catch (x) {   }
      ntStandMelden();
      melde(j.checked ? "Die Notizen kommen jetzt bei jedem Öffnen ✓" : "Die Notizen kommen nur noch beim Start");
    };
    unterZeigen();
    eingangMenue();
    s.onchange = async () => {
      if (s.checked) {
        s.checked = false;
        const ok = await bestaetigen("Notiz-Tarnung", "OFFK3Y öffnet sich dann immer zuerst als schlichte Notiz-App. Hinein kommst du nur, wenn du deinen geheimen Tür-Code als Text in eine Notiz schreibst und auf „Speichern“ tippst. Vergisst du den Tür-Code, kommst du nicht mehr in OFFK3Y – dann hilft nur Neu-Installieren, und alles auf diesem Handy ist weg.", "Verstanden", warnSymbol());
        if (!ok) return;
        const c1 = await codeFragen("Tür-Code festlegen", "Mindestens 4 Zeichen, z. B. eine Zahl oder ein Wort");
        if (!c1) return;
        if (c1.length < 4) { melde("Der Tür-Code braucht mindestens 4 Zeichen"); return; }
        const c2 = await codeFragen("Tür-Code wiederholen", "Zur Sicherheit noch einmal");
        if (c2 !== c1) { if (c2 !== null) melde("Die beiden Codes sind nicht gleich – bitte noch einmal"); return; }
        const salz = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
        try { localStorage.setItem(K_TUER, JSON.stringify({ s: salz, h: await pruefwert(salz, c1) })); } catch (x) { melde("Speichern ging nicht"); return; }
        if (!notizen()) notizenSpeichern(startNotizen());
        try { sessionStorage.setItem(K_SITZUNG, "1"); } catch (x) {   }
        appAbgleich();
        s.checked = true; unterZeigen(); melde("Notiz-Tarnung ist an ✓ – ab jetzt öffnet sich OFFK3Y als Notizen");
      } else {
        s.checked = true;
        if (await bestaetigen("Notiz-Tarnung ausschalten?", "Dann öffnet sich OFFK3Y wieder direkt. Deine Notizen bleiben gespeichert.", "Ausschalten")) {
          try { localStorage.removeItem(K_TUER); localStorage.removeItem(K_JEDES); sessionStorage.removeItem(K_SITZUNG); } catch (x) {   }
          tarnungAusApp();
          s.checked = false; unterZeigen(); melde("Notiz-Tarnung ist aus");
        }
      }
    };
  }
  function eingangMenue() {
    const e = document.getElementById("m-eingang"); if (!e || e.dataset.nt) return; e.dataset.nt = "1";
    const app = window.NotizenApp;
    if (!app || typeof app.eingangSetzen !== "function") return;
    const l = e.closest("label"), h = l && l.nextElementSibling;
    if (l) l.classList.remove("weg"); if (h && h.classList.contains("hinweis")) h.classList.remove("weg");
    try { e.checked = app.eingang() === "notizen"; } catch (x) { e.checked = false; }
    e.onchange = async () => {
      const ziel = e.checked; e.checked = !ziel;
      const ok = await bestaetigen(ziel ? "Als Notizen tarnen?" : "Wieder OFFK3Y zeigen?",
        (ziel ? "Auf dem Startbildschirm heißt die App dann „Notizen“ und hat ein Notizen-Symbol." : "Auf dem Startbildschirm heißt die App dann wieder „OFFK3Y“ mit Logo.") +
        " Das dauert ein paar Sekunden. Bei manchen Handys verschwindet das Symbol dabei vom Startbildschirm – dann einmal aus der App-Liste neu hinziehen.",
        ziel ? "Tarnen" : "Umschalten", warnSymbol());
      if (!ok) return;
      try { app.eingangSetzen(ziel ? "notizen" : "offk3y"); e.checked = ziel; } catch (x) { melde("Umschalten ging nicht"); return; }
      melde(ziel ? "Die App heißt jetzt „Notizen“ ✓" : "Die App heißt jetzt „OFFK3Y“ ✓");
    };
  }
  async function codeFragen(titel, hinweis) {
    const f = document.getElementById("frage-feld");
    const p = bestaetigen(titel, hinweis, "Weiter", stiftSymbol());
    f.value = ""; f.placeholder = "Tür-Code"; f.setAttribute("autocomplete", "off"); f.classList.remove("weg");
    const alt = { ac: f.getAttribute("autocapitalize"), ak: f.getAttribute("autocorrect"), sp: f.spellcheck };
    f.setAttribute("autocapitalize", "sentences"); f.setAttribute("autocorrect", "off"); f.spellcheck = false;
    const ok = await p;
    f.blur(); f.classList.add("weg"); const v = f.value.trim(); f.value = "";
    if (alt.ac === null) f.removeAttribute("autocapitalize"); else f.setAttribute("autocapitalize", alt.ac);
    if (alt.ak === null) f.removeAttribute("autocorrect"); else f.setAttribute("autocorrect", alt.ak);
    f.spellcheck = alt.sp;
    return ok ? v : null;
  }
})();
