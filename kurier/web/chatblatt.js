(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const blatt = $("#chat-blatt"), feld = $("#chat-blatt-feld"), liste = $("#chat-blatt-liste"), suche = $("#chat-blatt-suche");
  const senden = $("#b-chat-blatt-senden");
  if (!blatt || !feld) return;
  const MAX = 2000;
  let gewaehlt = [];
  let modus = null;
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
  const kMoegliche = () => { try { return kontakte.filter((x) => x.pub && !x.getrennt && !(typeof istGesperrt === "function" && istGesperrt(x.adresse))).sort((a, b) => a.name.localeCompare(b.name, "de")); } catch (x) { return []; } };
  function kListe() {
    const m = kMoegliche(), q = kSeite.querySelector(".empf-suche").value.trim().toLowerCase(), voll = m.length && m.every((x) => kWahl.includes(x.adresse));
    kSeite.querySelector(".blatt-alle span").textContent = kWahl.length + " gewählt";
    const ab = kSeite.querySelector(".blatt-alle button"); ab.textContent = voll ? "Alle abwählen" : "Alle auswählen";
    ab.onclick = () => { kWahl = voll ? [] : m.map((x) => x.adresse); kListe(); };
    const l = kSeite.querySelector(".empf-liste"); l.textContent = "";
    for (const x of m.filter((y) => !q || y.name.toLowerCase().includes(q))) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (kWahl.includes(x.adresse) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", String(kWahl.includes(x.adresse)));
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = x.name; z.appendChild(n);
      z.onclick = () => { const i = kWahl.indexOf(x.adresse); if (i >= 0) kWahl.splice(i, 1); else kWahl.push(x.adresse); kSeite.querySelector(".empf-fehler").textContent = ""; kListe(); };
      l.appendChild(z);
    }
  }
  const kSeiteZu = () => { kSeite.classList.remove("offen"); blatt.querySelector(".blatt").classList.remove("empf-an"); };
  bwPlus.onclick = () => {
    if (!modus || modus.art !== "kontakt") return;
    kSeite.querySelector(".empf-kopf b").textContent = modus.an ? "Empfänger" : "Kontakte weitergeben";
    kWahl = (modus.an ? modus.empf || [modus.k] : modus.ks || [modus.k]).map((x) => x.adresse); kSeite.querySelector(".empf-suche").value = ""; kSeite.querySelector(".empf-fehler").textContent = "";
    kListe(); blatt.querySelector(".blatt").classList.add("empf-an"); kSeite.classList.add("offen");
  };
  kSeite.querySelector(".empf-suche").addEventListener("input", kListe);
  kSeite.querySelector(".empf-zurueck").onclick = kSeiteZu;
  kSeite.querySelector(".empf-fertig").onclick = () => {
    const ks = kontakte.filter((x) => kWahl.includes(x.adresse));
    if (!ks.length) { kSeite.querySelector(".empf-fehler").textContent = modus.an ? "Bitte mindestens einen Empfänger wählen." : "Bitte mindestens einen Kontakt wählen."; return; }
    if (modus.an) { modus.empf = ks; gewaehlt = gewaehlt.filter((a) => !ks.some((x) => x.adresse === a)); }
    else { modus.ks = ks; modus.k = ks[0]; }
    kSeiteZu(); modusZeigen(); zeigen();
  };


  let art = "einzeln";
  function zuletzt() {
    const z = {};
    try { for (const e of nachrichten) if (e.wer && (!z[e.wer] || e.t > z[e.wer])) z[e.wer] = e.t; } catch (x) {   }
    return z;
  }
  function eintraege() {
    let ks = [], gs = [];
    try { ks = kontakte.filter((k) => k.pub).slice(); } catch (x) { ks = []; }
    try { gs = gruppen.slice(); } catch (x) { gs = []; }
    const q = suche.value.trim().toLowerCase(), z = zuletzt();
    if (modus && modus.art !== "text") gs = [];
    if (modus && modus.art === "kontakt") {
      const fest = modus.an ? (modus.empf || [modus.k]).map((x) => x.adresse) : modus.ks && modus.ks.length > 1 ? [] : [modus.k.adresse];
      ks = ks.filter((k) => !fest.includes(k.adresse) && !k.getrennt);
    }
    try { ks = ks.filter((k) => !(typeof istGesperrt === "function" && istGesperrt(k.adresse))); } catch (x) {   }
    const gl = gs.map((g) => ({ id: "g:" + g.id, name: g.name, gruppe: true })), kl = ks.map((k) => ({ id: k.adresse, name: k.name, getrennt: !!k.getrennt, zu: typeof kontaktZu === "function" && kontaktZu(k.adresse) }));
    const alle = art === "gruppen" ? gl : gl.concat(kl);
    alle.sort((a, b) => (z[b.id] || 0) - (z[a.id] || 0) || a.name.localeCompare(b.name, "de"));
    return alle.filter((e) => !q || e.name.toLowerCase().includes(q));
  }
  document.querySelectorAll("#chat-blatt-art button").forEach((b) => {
    b.addEventListener("pointerdown", (ev) => ev.preventDefault());
    b.onclick = () => {
      art = b.dataset.art;
      document.querySelectorAll("#chat-blatt-art button").forEach((x) => { x.classList.toggle("an", x === b); x.setAttribute("aria-selected", String(x === b)); });
      zeigen();
    };
  });
  const istG = (id) => id.startsWith("g:");
  function waehlen(id) {
    const i = gewaehlt.indexOf(id);
    if (i >= 0) gewaehlt.splice(i, 1);
    else if (istG(id) || gewaehlt.some(istG)) gewaehlt = [id];
    else gewaehlt.push(id);
    zeigen();
  }
  function zeigen() {
    const box = liste; box.textContent = "";
    const alle = eintraege();
    if (art === "gruppen" && window.gruppeBlatt) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile blatt-neu-gruppe";
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = "+ Neue Gruppe"; z.appendChild(n);
      z.onclick = () => { zu(); setTimeout(() => { if (window.gruppeBlatt) window.gruppeBlatt.auf(); }, 320); };
      box.appendChild(z);
    }
    const kIds = art === "gruppen" ? [] : alle.filter((e) => !e.gruppe && !e.zu && !e.getrennt).map((e) => e.id);
    if (kIds.length >= 2) {
      const zahl = kIds.filter((id) => gewaehlt.includes(id)).length, voll = zahl === kIds.length;
      const r = document.createElement("div"); r.className = "blatt-alle";
      const s = document.createElement("span"); s.textContent = zahl + " von " + kIds.length; r.appendChild(s);
      const b = document.createElement("button"); b.type = "button"; b.textContent = voll ? "Alle abwählen" : "Alle auswählen";
      b.addEventListener("pointerdown", (ev) => ev.preventDefault());
      b.onclick = () => { gewaehlt = voll ? gewaehlt.filter((id) => !kIds.includes(id) && !istG(id)) : kIds.slice(); zeigen(); };
      r.appendChild(b); box.appendChild(r);
    }
    if (!alle.length && art !== "gruppen") { const p = document.createElement("p"); p.className = "blatt-leer"; p.textContent = suche.value.trim() ? "Kein Kontakt mit „" + suche.value.trim() + "“" : "Noch keine Kontakte"; box.appendChild(p); }
    for (const e of alle) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (gewaehlt.includes(e.id) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", gewaehlt.includes(e.id) ? "true" : "false");
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = e.name; z.appendChild(n);
      if (e.gruppe) { const s = document.createElement("small"); s.textContent = "Gruppe"; z.appendChild(s); }
      if (e.zu) { z.classList.add("zu"); const s = document.createElement("small"); s.textContent = "gesperrt"; z.appendChild(s); }
      z.onclick = () => (e.zu ? zuHinweis(e.id) : waehlen(e.id));
      box.appendChild(z);
    }
    const chips = $("#chat-blatt-chips"); chips.textContent = "";
    for (const id of gewaehlt) {
      const e = eintraegeAlle().find((x) => x.id === id); if (!e) continue;
      const c = document.createElement("button"); c.type = "button"; c.className = "blatt-chip"; c.textContent = e.name + " ×";
      c.setAttribute("aria-label", e.name + " entfernen"); c.onclick = () => waehlen(id); chips.appendChild(c);
    }
    knoepfe();
  }
  function eintraegeAlle() { const s = suche.value; suche.value = ""; const a = eintraege(); suche.value = s; return a; }
  function knoepfe() {
    if (typeof aufnahme !== "undefined" && aufnahme && aufnahme.ziele) { senden.disabled = false; senden.textContent = "Sprachnachricht senden"; return; }
    senden.disabled = (modus && modus.art !== "text" ? false : !feld.value.trim()) || !gewaehlt.length;
    const wort = modus && modus.art === "kontakt" ? "weitergeben" : modus ? "weiterleiten" : "senden";
    senden.textContent = gewaehlt.length > 1 ? "An " + gewaehlt.length + " " + wort : wort[0].toUpperCase() + wort.slice(1);
  }
  feld.addEventListener("input", knoepfe);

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
  if (window.funkenGewebe) funkenGewebe.anbringen(cbLeiste.querySelector(".cb-welle"), { pegel: () => (typeof window.aufnahmePegel === "function" ? window.aufnahmePegel() : .3),
    still: () => typeof aufnahme !== "undefined" && !!aufnahme && !!aufnahme.pausiert, rot: () => cbLeiste.classList.contains("cb-pausiert") || cbLeiste.classList.contains("cb-voll"), verzerrt: () => typeof aufnahme !== "undefined" && !!aufnahme && !!aufnahme.ink, farbe: ["120,210,255", "205,244,255"] });
  const cbBalken = []; for (let i = 0; i < 40; i++) { const b = document.createElement("i"); cbLeiste.querySelector(".cb-welle").appendChild(b); cbBalken.push(b); }
  const cbVerlauf = new Array(40).fill(0);
  const imFenster = () => (typeof aufnahme !== "undefined" && aufnahme && aufnahme.ziele ? aufnahme : null);
  cbLeiste.querySelectorAll("button").forEach((b) => b.addEventListener("pointerdown", (ev) => ev.preventDefault()));
  cbMikro.onclick = async () => {
    if (!gewaehlt.length) { melde("Erst oben auswählen, an wen die Sprachnachricht gehen soll", "fehler"); return; }
    if (typeof aufnahmeStarten !== "function") return;
    feld.blur(); cbMikro.classList.add("startet");
    try { await aufnahmeStarten(gewaehlt.slice()); } finally { cbMikro.classList.remove("startet"); }
    cbZeigen();
  };
  cbLeiste.querySelector(".cb-stimme").onclick = () => {
    const a = imFenster(); if (!a) return;
    if (!aufnahme.recFx) { melde("Tarnstimme geht auf diesem Handy nicht", "fehler"); return; }
    aufnahme.ink = !aufnahme.ink; cbZeigen();
  };
  cbLeiste.querySelector(".cb-pause").onclick = () => { if (imFenster() && typeof aufnahmePause === "function") aufnahmePause(false); cbZeigen(); };
  cbLeiste.querySelector(".cb-weg").onclick = () => { if (imFenster()) { const w = document.getElementById("b-ton-weg"); if (w) w.click(); } };
  function cbZeigen() {
    const a = imFenster();
    blatt.classList.toggle("cb-nimmt", !!a);
    cbLeiste.classList.toggle("weg", !a);
    cbMikro.classList.toggle("weg", !!a || !!modus || !!feld.value.trim());
    if (!a) return;
    const st = cbLeiste.querySelector(".cb-stimme"), ink = !!a.ink;
    if (st.dataset.ink !== String(ink)) { st.dataset.ink = String(ink); st.innerHTML = ink ? ZICKZACK : MIKRO; st.setAttribute("aria-label", ink ? "Stimme: Tarnstimme – antippen für Normal" : "Stimme: Normal – antippen für Tarnstimme"); }
    st.classList.toggle("an", ink);
    const z = document.getElementById("ton-zeit"); cbLeiste.querySelector(".cb-zeit").textContent = z ? z.textContent : "";
    const p = !!a.pausiert, pz = cbLeiste.querySelector(".cb-pause");
    pz.classList.toggle("weg", !!a.voll);
    if (pz.dataset.p !== String(p)) { pz.dataset.p = String(p); pz.innerHTML = p ? WEITER : PAUSE; }
    cbLeiste.classList.toggle("cb-pausiert", p && !a.voll); cbLeiste.classList.toggle("cb-voll", !!a.voll);
    knoepfe();
  }
  setInterval(() => {
    if (!offen) return;
    cbZeigen();
    const a = imFenster(); if (!a || a.pausiert) return;
    cbVerlauf.shift(); cbVerlauf.push(typeof window.aufnahmePegel === "function" ? window.aufnahmePegel() : .3);
    for (let i = 0; i < 40; i++) cbBalken[i].style.height = Math.max(2, Math.round(2 + cbVerlauf[i] * 20)) + "px";
  }, 80);
  document.addEventListener("blatt-ton-fertig", (ev) => {
    const n = ev.detail && ev.detail.n;
    cbZeigen();
    const gut = ev.detail && ev.detail.gut != null ? ev.detail.gut : n;
    if (n > 0) { gewaehlt = []; zu(); chatListeZeigen(); if (gut) melde(n > 1 ? "Sprachnachricht an " + (gut === n ? gut : gut + " von " + n) + " gesendet ✓" : "Sprachnachricht gesendet ✓", "ok"); }
  });
  suche.addEventListener("input", zeigen);

  let laeuft = false;
  senden.onclick = async () => {
    if (imFenster()) { if (aufnahme.rec.state !== "inactive") aufnahme.rec.stop(); return; }
    if (modus && modus.art !== "text") { await weiterSenden(); return; }
    const text = feld.value.trim();
    if (!text || !gewaehlt.length || laeuft) return;
    laeuft = true; senden.disabled = true;
    const cf = $("#chat-feld");
    try {
      if (gewaehlt.length > 1) {
        mehrereAn = gewaehlt.slice();
        chatOeffnen(CHAT_MEHRERE);
        cf.value = text; await textSenden();
      } else {
        const adr = gewaehlt[0];
        const ungelesen = nachrichten.filter((e) => e.wer === adr && e.neu).map((e) => e.id);
        chatOeffnen(adr);
        cf.value = text; const angekommen = await textSenden();
        const fehl = !!cf.value.trim();
        if (fehl) { cf.value = ""; try { entwurfMerken(); } catch (x) {   } }
        for (const e of nachrichten) if (ungelesen.includes(e.id)) e.neu = true;
        speichern();
        const zurueck = $("#b-chat-zu"); if (zurueck) zurueck.click();
        chatListeZeigen();
        if (fehl) { laeuft = false; knoepfe(); return; }
        if (angekommen !== false) melde("Gesendet ✓", "ok");
      }
      feld.value = ""; gewaehlt = []; zu();
    } catch (x) {
      melde("Nicht gesendet – bitte nochmal", "fehler");
    } finally { laeuft = false; knoepfe(); }
  };

  async function weiterSenden() {
    if (!gewaehlt.length || laeuft) return;
    laeuft = true; senden.disabled = true;
    const m = modus, ziele = gewaehlt.slice();
    try {
      if (m.art === "ton") {
        let blob = null;
        try { blob = await tonHolen(m.ton.id); } catch (x) { blob = null; }
        if (!blob) { melde("Die Sprachnachricht ist auf diesem Gerät nicht mehr da", "fehler"); return; }
        zu();
        let gut = 0; for (const adr of ziele) if (await tonSenden(adr, blob, m.ton.d, m.ton.fx)) gut++;
        chatListeZeigen();
        if (gut) melde(ziele.length > 1 ? "An " + (gut === ziele.length ? gut : gut + " von " + ziele.length) + " weitergeleitet ✓" : "Weitergeleitet ✓", "ok");
      } else if (m.art === "kontakt") {
        zu();
        for (const adr of ziele) {
          const b = kontakte.find((k) => k.adresse === adr); if (!b) continue;
          if (m.an) { for (const r of m.empf || [m.k]) if (r.adresse !== b.adresse) await vorstellen(b, r, true); continue; }
          for (const x of m.ks || [m.k]) if (x.adresse !== b.adresse) await vorstellen(x, b);
        }
      }
      gewaehlt = [];
    } catch (x) {
      melde("Nicht weitergeleitet – bitte nochmal", "fehler");
    } finally { laeuft = false; knoepfe(); }
  }
  function modusZeigen() {
    const t = $("#chat-blatt-titel"), m = modus;
    const viele = !!(m && m.ks && m.ks.length > 1);
    const empfN = m && m.an ? (m.empf || [m.k]) : [];
    t.textContent = !m ? "Neue Nachricht" : m.art === "kontakt" ? (m.an ? (empfN.length > 1 ? "Kontakte an " + empfN.length + " geben" : "Kontakt an „" + m.k.name + "“ geben") : viele ? m.ks.length + " Kontakte weitergeben" : "Kontakt weitergeben") : "Weiterleiten";
    const ohneFeld = !!m && m.art !== "text";
    { const fk = document.getElementById("b-chat-blatt-foto"); if (fk) fk.classList.toggle("weg", !!m); }
    feld.classList.toggle("weg", ohneFeld);
    $("#chat-blatt-art").classList.toggle("weg", ohneFeld);
    vorschau.classList.toggle("weg", !ohneFeld);
    vorschau.textContent = "";
    if (m && m.art === "ton") {
      vorschau.appendChild(mikroSymbol("18"));
      const b = document.createElement("b"); b.textContent = "Sprachnachricht " + dauerText(m.ton.d); vorschau.appendChild(b);
      const s2 = document.createElement("span"); s2.textContent = m.ton.fx ? "mit Tarnstimme" : "Originalaufnahme"; vorschau.appendChild(s2);
    }
    bwPlus.classList.toggle("weg", !(m && m.art === "kontakt"));
    if (m && m.art === "kontakt") {
      vorschau.appendChild(personSymbol());
      const b = document.createElement("b"); b.textContent = m.an ? "An " + empfN.map((x) => x.name).join(", ") : viele ? m.ks.map((x) => x.name).join(", ") : "Kontakt „" + m.k.name + "“"; vorschau.appendChild(b);
      const s2 = document.createElement("span"); s2.textContent = m.an ? (empfN.length > 1 ? "Welche deiner Kontakte sollen sie bekommen?" : "Welchen deiner Kontakte soll " + m.k.name + " bekommen?") : viele ? "Wer soll diese Kontakte bekommen?" : "Wer soll diesen Kontakt bekommen?"; vorschau.appendChild(s2);
    }
  }
  function weiter(m) {
    if (offen) zu();
    setTimeout(() => {
      modus = m; gewaehlt = [];
      feld.value = m.art === "text" ? String(m.text || "").slice(0, MAX) : "";
      auf(true);
    }, offen ? 320 : 0);
  }

  let offen = false;
  function auf(mitModus) {
    if (offen) return;
    if (!mitModus) modus = null;
    modusZeigen();
    offen = true; suche.value = ""; art = "einzeln";
    document.querySelectorAll("#chat-blatt-art button").forEach((x) => { const an = x.dataset.art === "einzeln"; x.classList.toggle("an", an); x.setAttribute("aria-selected", String(an)); });
    zeigen();
    blatt.classList.remove("weg");
    document.body.classList.add("blatt-offen");
    setTimeout(() => blatt.classList.add("an"), 20);
  }
  function zu() {
    if (!offen) return;
    if (imFenster()) { const w = document.getElementById("b-ton-weg"); if (w) w.click(); }
    blatt.classList.remove("cb-nimmt");
    offen = false; feld.blur(); suche.blur();
    if (modus) { modus = null; feld.value = ""; gewaehlt = []; setTimeout(() => { if (!offen) modusZeigen(); }, 320); }
    blatt.classList.remove("an");
    document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!offen) blatt.classList.add("weg"); }, 300);
  }
  $("#b-chat-blatt-zu").onclick = zu;
  senden.addEventListener("pointerdown", (e) => e.preventDefault());
  $("#chat-blatt-schleier").onclick = zu;
  document.addEventListener("keydown", (e) => { if (offen && e.key === "Escape") zu(); });
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target.closest("#b-neu") : null;
    if (!t) return;
    try { if (typeof druckGeschluckt !== "undefined" && druckGeschluckt) return; } catch (x) {   }
    let n = 0; try { n = kontakte.length; } catch (x) { n = 0; }
    if (!n) return;
    e.stopPropagation(); e.preventDefault();
    auf(false);
  }, true);
  const tc = $("#t-chats");
  if (tc && window.MutationObserver) new MutationObserver(() => { if (offen && tc.classList.contains("weg") && !sichtbarChat()) zu(); }).observe(tc, { attributes: true, attributeFilter: ["class"] });
  function sichtbarChat() { return laeuft; }
  einenSchrittZurueck = ((alt) => function () {
    if (offen && kSeite.classList.contains("offen")) { kSeiteZu(); return true; }
    if (offen && !ebeneDarueber()) { zu(); return true; } return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  function fotoZiel() { return { ziele: gewaehlt.slice(), text: feld.value.trim() }; }
  function fotoFertig() { feld.value = ""; gewaehlt = []; zu(); }
  window.chatBlatt = { auf, zu, weiter, fotoZiel, fotoFertig };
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
