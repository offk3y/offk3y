(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const plus = $("#b-verl-plus");
  if (!plus || typeof verlaufKontaktZeigen !== "function") return;
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const blatt = document.createElement("div");
  blatt.id = "chat-blatt"; blatt.className = "weg ok-blatt"; blatt.setAttribute("role", "dialog"); blatt.setAttribute("aria-modal", "true");
  blatt.setAttribute("aria-labelledby", "chat-blatt-titel");
  blatt.innerHTML =
    '<div class="blatt-schleier" id="chat-blatt-schleier"></div>' +
    '<div class="blatt"><div class="blatt-griff" aria-hidden="true"></div>' +
    '<div class="blatt-kopf"><h2 id="chat-blatt-titel">Neue Nachricht</h2>' +
    '<button id="b-chat-blatt-zu" class="blatt-zu" type="button" aria-label="Schließen">' + X + '</button></div>' +
    '<div class="blatt-an"><span class="blatt-an-label">An</span><div id="chat-blatt-chips" class="blatt-chips"></div>' +
    '<input id="chat-blatt-suche" type="search" placeholder="Kontakt suchen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>' +
    '<div id="chat-blatt-liste" class="blatt-liste" role="listbox" aria-multiselectable="true" aria-label="Empfänger"></div>' +
    '<textarea id="chat-blatt-feld" rows="4" placeholder="Nachricht …" autocomplete="off" autocapitalize="sentences"></textarea>' +
    '<p class="fehler" id="f-chat-blatt"></p>' +
    '<div class="blatt-fuss"><button id="b-chat-blatt-senden" class="blatt-senden" type="button" disabled>Code erstellen</button></div></div>';
  document.body.appendChild(blatt);
  const feld = $("#chat-blatt-feld"), liste = $("#chat-blatt-liste"), suche = $("#chat-blatt-suche"), senden = $("#b-chat-blatt-senden");
  const fehler = $("#f-chat-blatt");
  let gewaehlt = [];
  let cbNimmt = null;
  const kameraKnopf = document.createElement("button"); kameraKnopf.type = "button"; kameraKnopf.id = "b-chat-blatt-foto"; kameraKnopf.className = "blatt-kamera";
  kameraKnopf.setAttribute("aria-label", "Foto senden");
  kameraKnopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.4"/></svg>';
  senden.parentNode.insertBefore(kameraKnopf, senden);
  kameraKnopf.onclick = () => {
    if (modus || cbNimmt || !window.codecFoto) return;
    if (!gewaehlt.length) { fehler.textContent = "Erst oben auswählen, an wen das Foto gehen soll."; return; }
    if (gewaehlt.length > VERTEILER_SPRACHE_MAX) { fehler.textContent = "Fotos gehen an höchstens " + VERTEILER_SPRACHE_MAX + " Kontakte."; return; }
    const ks = gewaehlt.map((enc) => kontakte.find((x) => x.enc === enc)).filter(Boolean); if (!ks.length) return;
    fehler.textContent = "";
    window.codecFoto.waehlen(async (a, text) => {
      if (ks.length === 1) {
        zu();
        verlaufKontaktZeigen(ks[0].enc, false);
        if (typeof window.fotoSenden === "function") await window.fotoSenden(a, text);
        feld.value = ""; gewaehlt = []; knoepfe();
        return;
      }
      try { await mehrereSenden((typeof text === "string" ? text.trim() : "") + a, ks, zu); feld.value = ""; gewaehlt = []; knoepfe(); }
      catch (x) { fehler.textContent = typeof fehlerText === "function" ? fehlerText(x) : String(x); }
    }, { art: "chat", text: feld.value.trim() });
  };
  let modus = null;
  const mitKurier = (k) => /^[0-9a-f]{32}$/.test((k && k.kurAdr) || "");
  const vorschau = document.createElement("div"); vorschau.id = "chat-blatt-weiter"; vorschau.className = "blatt-weiter weg";
  const bwReihe = document.createElement("div"); bwReihe.className = "bw-reihe";
  const bwPlus = document.createElement("button"); bwPlus.type = "button"; bwPlus.className = "bw-plus weg"; bwPlus.textContent = "+"; bwPlus.setAttribute("aria-label", "Weitere Kontakte dazu");
  bwReihe.append(vorschau, bwPlus);
  feld.parentNode.insertBefore(bwReihe, feld);
  const kSeite = document.createElement("div"); kSeite.className = "empf-seite";
  kSeite.innerHTML = '<div class="empf-kopf"><button type="button" class="empf-zurueck">‹ Zurück</button><b>Kontakte weitergeben</b><button type="button" class="empf-fertig">Fertig</button></div>' +
    '<div class="blatt-alle"><span></span><button type="button"></button></div>' +
    '<input type="search" class="empf-suche" placeholder="Kontakt suchen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<p class="empf-fehler"></p><div class="empf-liste" role="listbox" aria-multiselectable="true"></div>';
  blatt.querySelector(".blatt").appendChild(kSeite);
  let kWahl = [];
  const kMoegliche = () => { try { return kontakte.filter((x) => mitKurier(x) && !sperrGrund(x)).sort((a, b) => a.name.localeCompare(b.name, "de")); } catch (x) { return []; } };
  function kListe() {
    const m = kMoegliche(), q = kSeite.querySelector(".empf-suche").value.trim().toLowerCase(), voll = m.length && m.every((x) => kWahl.includes(x.enc));
    kSeite.querySelector(".blatt-alle span").textContent = kWahl.length + " gewählt";
    const ab = kSeite.querySelector(".blatt-alle button"); ab.textContent = voll ? "Alle abwählen" : "Alle auswählen";
    ab.onclick = () => { kWahl = voll ? [] : m.map((x) => x.enc); kListe(); };
    const l = kSeite.querySelector(".empf-liste"); l.textContent = "";
    for (const x of m.filter((y) => !q || y.name.toLowerCase().includes(q))) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (kWahl.includes(x.enc) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", String(kWahl.includes(x.enc)));
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = x.name; z.appendChild(n);
      z.onclick = () => { const i = kWahl.indexOf(x.enc); if (i >= 0) kWahl.splice(i, 1); else kWahl.push(x.enc); kSeite.querySelector(".empf-fehler").textContent = ""; kListe(); };
      l.appendChild(z);
    }
  }
  const kSeiteZu = () => { kSeite.classList.remove("offen"); blatt.querySelector(".blatt").classList.remove("empf-an"); };
  bwPlus.onclick = () => {
    if (!modus) return;
    kWahl = (modus.ks || [modus.k]).map((x) => x.enc); kSeite.querySelector(".empf-suche").value = ""; kSeite.querySelector(".empf-fehler").textContent = "";
    kListe(); blatt.querySelector(".blatt").classList.add("empf-an"); kSeite.classList.add("offen");
  };
  kSeite.querySelector(".empf-suche").addEventListener("input", kListe);
  kSeite.querySelector(".empf-zurueck").onclick = kSeiteZu;
  kSeite.querySelector(".empf-fertig").onclick = () => {
    const ks = kontakte.filter((x) => kWahl.includes(x.enc));
    if (!ks.length) { kSeite.querySelector(".empf-fehler").textContent = "Bitte mindestens einen Kontakt wählen."; return; }
    modus.ks = ks; modus.k = ks[0];
    kSeiteZu(); modusZeigen(); zeigen();
  };

  function eintraege(ohneSuche) {
    let ks = [];
    try { ks = kontakte.slice(); } catch (x) { ks = []; }
    if (modus) { const fest = modus.ks && modus.ks.length > 1 ? [] : [modus.k.enc]; ks = ks.filter((k) => !fest.includes(k.enc)); }
    const alle = ks.map((k) => ({ id: k.enc, name: k.name, grund: sperrGrund(k) || (modus && !mitKurier(k) ? "ohne OFFK3Y-Kurier" : "") })).sort((a, b) => a.name.localeCompare(b.name, "de"));
    const q = ohneSuche ? "" : suche.value.trim().toLowerCase();
    return alle.filter((e) => !q || e.name.toLowerCase().includes(q));
  }
  function waehlen(id) {
    const i = gewaehlt.indexOf(id);
    if (i >= 0) gewaehlt.splice(i, 1);
    else if (gewaehlt.length < VERTEILER_MAX) gewaehlt.push(id);
    else fehler.textContent = "Höchstens " + VERTEILER_MAX + " Empfänger.";
    zeigen();
  }
  function zeigen() {
    liste.textContent = "";
    if (gewaehlt.length < VERTEILER_MAX) fehler.textContent = "";
    const alle = eintraege();
    if (!alle.length) {
      const p = document.createElement("p"); p.className = "blatt-leer";
      p.textContent = suche.value.trim() ? "Kein Kontakt mit „" + suche.value.trim() + "“" : "Noch keine Kontakte – erst unter Kontakte mit dem Plus unten rechts einen Kontakt-Code scannen.";
      liste.appendChild(p);
    }
    const kIds = alle.filter((e) => !e.grund).map((e) => e.id).slice(0, VERTEILER_MAX);
    if (kIds.length >= 2) {
      const zahl = kIds.filter((id) => gewaehlt.includes(id)).length, voll = zahl === kIds.length;
      const r = document.createElement("div"); r.className = "blatt-alle";
      const s = document.createElement("span"); s.textContent = zahl + " von " + kIds.length; r.appendChild(s);
      const b = document.createElement("button"); b.type = "button"; b.textContent = voll ? "Alle abwählen" : "Alle auswählen";
      b.addEventListener("pointerdown", (ev) => ev.preventDefault());
      b.onclick = () => { gewaehlt = voll ? gewaehlt.filter((id) => !kIds.includes(id)) : [...new Set(gewaehlt.concat(kIds))].slice(0, VERTEILER_MAX); zeigen(); };
      r.appendChild(b); liste.appendChild(r);
    }
    for (const e of alle) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (gewaehlt.includes(e.id) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", gewaehlt.includes(e.id) ? "true" : "false");
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = e.name; z.appendChild(n);
      if (e.grund) {
        z.classList.add("blatt-gesperrt");
        const s = document.createElement("small"); s.textContent = e.grund; z.appendChild(s);
        z.onclick = () => { fehler.textContent = "„" + e.name + "“ kann nicht kontaktiert werden – " + (e.grund === "Laufzeit abgelaufen" ? "das Guthaben ist abgelaufen." : e.grund === "ohne OFFK3Y-Kurier" ? "nur offline erreichbar (ohne OFFK3Y-Kurier)." : "das Handy ist als verloren gemeldet."); };
        liste.appendChild(z); continue;
      }
      z.onclick = () => waehlen(e.id);
      liste.appendChild(z);
    }
    const chips = $("#chat-blatt-chips"); chips.textContent = "";
    const bekannt = eintraegeAlle();
    for (const id of gewaehlt) {
      const e = bekannt.find((x) => x.id === id); if (!e) continue;
      const c = document.createElement("button"); c.type = "button"; c.className = "blatt-chip"; c.textContent = e.name + " ×";
      c.setAttribute("aria-label", e.name + " entfernen"); c.onclick = () => waehlen(id); chips.appendChild(c);
    }
    knoepfe();
  }
  function eintraegeAlle() { return eintraege(true); }
  let weiter = false;
  function knoepfe() {
    kameraKnopf.classList.toggle("weg", !!modus || !!cbNimmt);
    if (cbNimmt) { senden.disabled = false; senden.textContent = "Code erstellen"; return; }
    if (modus) { senden.disabled = !gewaehlt.length; senden.textContent = gewaehlt.length > 1 ? "An " + gewaehlt.length + " weitergeben" : "Weitergeben"; return; }
    senden.disabled = !feld.value.trim() || !gewaehlt.length;
    senden.textContent = weiter ? (gewaehlt.length > 1 ? "An " + gewaehlt.length + " weiterleiten" : "Weiterleiten")
      : gewaehlt.length > 1 ? "Code für " + gewaehlt.length + " erstellen" : "Code erstellen";
  }
  feld.addEventListener("input", knoepfe);
  suche.addEventListener("input", zeigen);

  const SV = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p.map((d) => '<path d="' + d + '"/>').join("") + "</svg>";
  const MIKRO = SV(["M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z", "M6.5 11.5a5.5 5.5 0 0 0 11 0", "M12 17v3.5"]);
  const ZICKZACK = SV(["M2 12h2.5l2-5 3 10 3-12 3 14 2.5-9 1.5 4H22"]);
  const PAUSE = SV(["M9 6.5v11", "M15 6.5v11"]), WEITER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/></svg>';
  const cbFeld = document.createElement("div"); cbFeld.className = "cb-feld";
  feld.parentNode.insertBefore(cbFeld, feld); cbFeld.appendChild(feld);
  const cbMikro = document.createElement("button"); cbMikro.type = "button"; cbMikro.className = "cb-mikro"; cbMikro.innerHTML = MIKRO; cbMikro.setAttribute("aria-label", "Sprachnachricht aufnehmen");
  const cbLeiste = document.createElement("div"); cbLeiste.className = "cb-aufn weg"; cbLeiste.setAttribute("aria-live", "polite");
  cbLeiste.innerHTML = '<button type="button" class="cb-stimme" aria-label="Stimme: Normal – antippen für Tarnstimme">' + MIKRO + '</button><i class="cb-punkt" aria-hidden="true"></i><b class="cb-zeit">…</b>' +
    '<span class="cb-welle" aria-hidden="true"></span><button type="button" class="cb-pause" aria-label="Aufnahme pausieren">' + PAUSE + '</button>' +
    '<button type="button" class="cb-weg" aria-label="Aufnahme verwerfen">' + SV(["M6 6l12 12M18 6L6 18"]) + '</button>';
  cbFeld.append(cbMikro, cbLeiste);
  const cbBalken = []; for (let i = 0; i < 40; i++) { const b = document.createElement("i"); cbLeiste.querySelector(".cb-welle").appendChild(b); cbBalken.push(b); }
  if (window.funkenGewebe) funkenGewebe.anbringen(cbLeiste.querySelector(".cb-welle"), { pegel: () => (typeof sprache.pegel === "function" ? Math.min(1, Math.pow(sprache.pegel() * 5, .8)) : .3),     still: () => !!sprache.pausiert(), rot: () => cbLeiste.classList.contains("cb-pausiert"), verzerrt: () => !!sprache.tarn(), farbe: ["222,176,70", "255,226,150"] });
  const cbVerlauf = new Array(40).fill(0);
  const cbZeit = (s) => (s == null ? "…" : Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"));
  cbLeiste.querySelectorAll("button").forEach((b) => b.addEventListener("pointerdown", (ev) => ev.preventDefault()));
  function cbAus() { cbNimmt = null; blatt.classList.remove("cb-nimmt"); cbLeiste.classList.add("weg"); cbLeiste.classList.remove("cb-pausiert", "cb-packt"); cbZeigen(); knoepfe(); }
  cbMikro.addEventListener("pointerdown", () => { try { if (window.sprache && !sprache.laeuft()) sprache.vorwaermen(); } catch (y) {   } });
  cbMikro.onclick = async () => {
    fehler.textContent = "";
    if (!window.sprache) return;
    if (!gewaehlt.length) { fehler.textContent = "Erst oben auswählen, an wen die Sprachnachricht gehen soll."; return; }
    if (gewaehlt.length > VERTEILER_SPRACHE_MAX) { fehler.textContent = "Sprachnachrichten gehen an höchstens " + VERTEILER_SPRACHE_MAX + " Kontakte."; return; }
    const ks = gewaehlt.map((enc) => kontakte.find((x) => x.enc === enc)).filter(Boolean); if (!ks.length || sprache.laeuft()) return;
    const k = ks.length === 1 ? ks[0] : ks;
    feld.blur(); cbMikro.classList.add("startet");
    try {
      await sprache.aufnehmen((s) => { cbLeiste.querySelector(".cb-zeit").textContent = cbZeit(s); },
        async (bytes) => {
          const ziel = cbNimmt; cbAus(); if (!bytes || !ziel) return;
          if (!Array.isArray(ziel)) { zu(); sprachSenden(bytes, ziel); return; }
          if (bytes.length < 8) { fehler.textContent = "Keine Aufnahme."; return; }
          try { await mehrereSenden(sprache.alsText(bytes), ziel, zu); gewaehlt = []; }
          catch (x) { fehler.textContent = typeof fehlerText === "function" ? fehlerText(x) : String(x); }
        },
        () => { cbLeiste.querySelector(".cb-zeit").textContent = cbZeit(0); },
        () => { cbLeiste.classList.add("cb-packt"); cbLeiste.querySelector(".cb-zeit").textContent = "Wird verpackt …"; });
      cbNimmt = k; blatt.classList.add("cb-nimmt"); cbLeiste.classList.remove("weg"); cbLeiste.querySelector(".cb-zeit").textContent = "…";
    } catch (y) { cbAus(); fehler.textContent = "Mikrofon geht nicht: " + (y && y.name === "NotAllowedError" ? "bitte in den Einstellungen erlauben." : (typeof fehlerText === "function" ? fehlerText(y) : "")); }
    finally { cbMikro.classList.remove("startet"); cbZeigen(); knoepfe(); }
  };
  cbLeiste.querySelector(".cb-stimme").onclick = () => { if (cbNimmt && sprache.laeuft()) { sprache.tarn(!sprache.tarn()); cbZeigen(); } };
  cbLeiste.querySelector(".cb-pause").onclick = async () => { if (!cbNimmt) return; if (sprache.pausiert()) await sprache.weiter(); else sprache.pause(); cbZeigen(); };
  cbLeiste.querySelector(".cb-weg").onclick = () => { if (!cbNimmt) return; sprache.abbrechen(); cbAus(); };
  function cbZeigen() {
    cbMikro.classList.toggle("weg", !!cbNimmt || weiter || !!modus || !!feld.value.trim());
    if (!cbNimmt) return;
    const st = cbLeiste.querySelector(".cb-stimme"), ink = !!sprache.tarn();
    if (st.dataset.ink !== String(ink)) { st.dataset.ink = String(ink); st.innerHTML = ink ? ZICKZACK : MIKRO; st.setAttribute("aria-label", ink ? "Stimme: Tarnstimme – antippen für Normal" : "Stimme: Normal – antippen für Tarnstimme"); }
    st.classList.toggle("an", ink);
    const p = !!sprache.pausiert(), pz = cbLeiste.querySelector(".cb-pause");
    if (pz.dataset.p !== String(p)) { pz.dataset.p = String(p); pz.innerHTML = p ? WEITER : PAUSE; }
    cbLeiste.classList.toggle("cb-pausiert", p);
  }
  setInterval(() => {
    if (!offen) return;
    cbZeigen();
    if (!cbNimmt || sprache.pausiert()) return;
    cbVerlauf.shift(); cbVerlauf.push(typeof sprache.pegel === "function" ? sprache.pegel() : .3);
    for (let i = 0; i < 40; i++) cbBalken[i].style.height = (typeof wellenHoehe === "function" ? wellenHoehe(cbVerlauf[i], 30) : Math.max(2, Math.round(2 + cbVerlauf[i] * 20))) + "px";
  }, 80);

  let laeuft = false;
  senden.onclick = async () => {
    if (cbNimmt) { sprache.stoppen(); return; }
    if (modus) {
      if (!gewaehlt.length || laeuft) return;
      laeuft = true; senden.disabled = true; fehler.textContent = "";
      try {
        const bs = gewaehlt.map((enc) => kontakte.find((k) => k.enc === enc)).filter(Boolean), xs = modus.ks || [modus.k];
        zu();
        await window.weitergabeCodeZeigen(xs, bs);
      } catch (x) { fehler.textContent = typeof fehlerText === "function" ? fehlerText(x) : "Nicht erstellt – bitte nochmal"; }
      finally { laeuft = false; knoepfe(); }
      return;
    }
    const text = feld.value.trim();
    if (!text || !gewaehlt.length || laeuft) return;
    laeuft = true; senden.disabled = true; fehler.textContent = "";
    const ziel = gewaehlt.slice();
    try {
      if (ziel.length > 1) {
        const empf = ziel.map((enc) => kontakte.find((k) => k.enc === enc)).filter(Boolean);
        await mehrereSenden(text, empf, zu);
      } else {
        zu();
        verlaufKontaktZeigen(ziel[0], false);
        const cf = $("#chat-text");
        cf.value = text; cf.dispatchEvent(new Event("input"));
        await $("#b-chat-qr").onclick();
      }
      feld.value = ""; gewaehlt = [];
    } catch (x) {
      fehler.textContent = typeof fehlerText === "function" ? fehlerText(x) : "Nicht erstellt – bitte nochmal";
    } finally { laeuft = false; knoepfe(); }
  };

  let offen = false;
  function modusZeigen() {
    const t = $("#chat-blatt-titel"), m = modus, viele = !!(m && m.ks && m.ks.length > 1);
    t.textContent = !m ? "Neue Nachricht" : viele ? m.ks.length + " Kontakte weitergeben" : "Kontakt weitergeben";
    cbFeld.classList.toggle("weg", !!m);
    vorschau.classList.toggle("weg", !m); bwPlus.classList.toggle("weg", !m);
    vorschau.textContent = "";
    if (!m) return;
    vorschau.appendChild(personSymbol());
    const b = document.createElement("b"); b.textContent = viele ? m.ks.map((x) => x.name).join(", ") : "Kontakt „" + m.k.name + "“"; vorschau.appendChild(b);
    const s2 = document.createElement("span"); s2.textContent = viele ? "Wer soll diese Kontakte bekommen?" : "Wer soll diesen Kontakt bekommen?"; vorschau.appendChild(s2);
  }
  function weitergeben(k) {
    if (!mitKurier(k)) return;
    const war = offen;
    if (war) zu();
    setTimeout(() => { modus = { art: "kontakt", k }; auf([]); }, war ? 320 : 0);
  }
  function auf(vorwahl, text) {
    if (offen) return;
    offen = true; suche.value = ""; fehler.textContent = "";
    modusZeigen();
    if (Array.isArray(vorwahl)) gewaehlt = vorwahl.slice();
    weiter = typeof text === "string" && !!text;
    if (weiter) { feld.value = text; gewaehlt = []; }
    zeigen();
    blatt.classList.remove("weg");
    document.body.classList.add("blatt-offen");
    setTimeout(() => blatt.classList.add("an"), 20);
  }
  function zu() {
    if (!offen) return;
    if (cbNimmt) { sprache.abbrechen(); cbAus(); }
    offen = false; feld.blur(); suche.blur();
    if (weiter) { weiter = false; feld.value = ""; }
    if (modus) { modus = null; gewaehlt = []; kSeiteZu(); setTimeout(() => { if (!offen) modusZeigen(); }, 320); }
    blatt.classList.remove("an");
    document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!offen) blatt.classList.add("weg"); }, 300);
  }
  $("#b-chat-blatt-zu").onclick = zu;
  senden.addEventListener("pointerdown", (e) => e.preventDefault());
  $("#chat-blatt-schleier").onclick = zu;
  document.addEventListener("keydown", (e) => { if (offen && e.key === "Escape") zu(); });
  plus.onclick = () => { modus = null; auf(); };
  window.chatBlatt = { auf, zu, weitergeben };
  einenSchrittZurueck = ((alt) => function () {
    if (offen && kSeite.classList.contains("offen")) { kSeiteZu(); return true; }
    if (offen && !rueckfrageOffen()) { zu(); return true; } return alt.apply(this, arguments);
  })(einenSchrittZurueck);
})();

(function () {
  "use strict";
  let zug = null;
  const zuKnopf = (b) => b.querySelector(".blatt-kopf .blatt-zu, .blatt-kopf button[id$='-zu']") || [...b.querySelectorAll(".blatt-kopf button")].pop();
  document.addEventListener("pointerdown", (e) => {
    const griff = e.target.closest && e.target.closest(".ok-blatt .blatt-griff, .ok-blatt .blatt-kopf");
    if (!griff || e.target.closest("button, input, textarea, select, a")) return;
    const b = griff.closest(".blatt"); if (!b) return;
    zug = { b, y0: e.clientY, t0: Date.now(), dy: 0, id: e.pointerId };
    b.style.transition = "none";
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.dy = e.clientY - zug.y0;
    const d = zug.dy > 0 ? zug.dy : zug.dy * .35;
    zug.b.style.transform = "translateY(" + Math.round(d) + "px)"; zug.b.style.webkitTransform = zug.b.style.transform;
  }, true);
  const ende = (e) => {
    if (!zug || (e && e.pointerId !== zug.id)) return;
    const { b, dy, t0 } = zug; zug = null;
    const schnell = Math.abs(dy) / Math.max(1, Date.now() - t0) > .6;
    b.style.transition = ""; b.style.transform = ""; b.style.webkitTransform = "";
    if (dy > 90 || (dy > 30 && schnell)) {
      if (b.classList.contains("blatt-voll")) b.classList.remove("blatt-voll");
      else { const z = zuKnopf(b); if (z) z.click(); }
    } else if (dy < -50 || (dy < -20 && schnell)) b.classList.add("blatt-voll");
  };
  document.addEventListener("pointerup", ende, true);
  document.addEventListener("pointercancel", ende, true);
  new MutationObserver((l) => { for (const m of l) { const t = m.target; if (t.classList && t.classList.contains("ok-blatt") && (t.classList.contains("weg") || !t.classList.contains("an"))) { const b = t.querySelector(".blatt"); if (b) b.classList.remove("blatt-voll"); } } })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
})();
