(function () {
  "use strict";
  const QR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 3.5h6.5v6.5H3.5z"/><path d="M14 3.5h6.5v6.5H14z"/><path d="M3.5 14h6.5v6.5H3.5z"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/></svg>';
  function anfangsZeichen(name) {
    const t = String(name || "").trim();
    const m = t.match(/[\p{L}\p{N}]/u);
    if (m) return m[0].toUpperCase();
    try { if (window.Intl && Intl.Segmenter) { const s = [...new Intl.Segmenter().segment(t)][0]; if (s) return s.segment; } } catch (x) {   }
    return Array.from(t)[0] || "?";
  }
  const meinCode = () => meinCodeVoll();
  function codeKachel() {
    const b = document.createElement("button"); b.type = "button"; b.className = "kk-code";
    b.innerHTML = QR + "<span>Mein Code</span>";
    b.setAttribute("aria-label", "Mein Code anzeigen");
    b.onclick = meinCode;
    return b;
  }

  kontakteZeigen = ((alt) => function () {
    const w = alt.apply(this, arguments);
    const box = document.getElementById("kontaktliste"); if (!box) return w;
    box.classList.add("kacheln");
    document.getElementById("t-kon").classList.add("kacheln");
    const q = (document.getElementById("kon-suche").value || "").trim().toLowerCase();
    const liste = kontakte.filter((k) => k.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name, "de"));
    box.querySelectorAll(".kon-zeile").forEach((z, i) => {
      const k = liste[i]; if (!k) return;
      const ring = document.createElement("span"); ring.className = "kk-ring an"; ring.setAttribute("aria-hidden", "true");
      ring.textContent = anfangsZeichen(k.name);
      z.insertBefore(ring, z.firstChild);
      const nm = z.querySelector(".kon-name"); if (nm) nm.textContent = k.name;
      z.setAttribute("aria-label", k.name);
      const verl = typeof window.kontaktVerloren === "function" && window.kontaktVerloren(k);
      const abg = !verl && typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(k);
      if (verl || abg) {
        const text = verl ? "Handy verloren gemeldet" : "Laufzeit abgelaufen";
        z.classList.add("kk-status", "kk-verloren");
        const m = document.createElement("span"); m.className = "kk-marke"; m.setAttribute("aria-hidden", "true");
        m.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>';
        ring.appendChild(m);
        const u = document.createElement("small"); u.className = "kk-status-text"; u.textContent = text; z.appendChild(u);
        z.setAttribute("aria-label", k.name + " – " + text);
      }
    });
    if (!q) {
      const erste = box.querySelector(".kon-buchstabe, .kon-zeile, .hinweis");
      box.insertBefore(codeKachel(), erste || null);
    }
    return w;
  })(kontakteZeigen);
  document.getElementById("kon-suche").oninput = () => kontakteZeigen();
  const unten = document.createElement("button"); unten.type = "button"; unten.id = "b-kon-code"; unten.className = "gruppe-knopf";
  unten.setAttribute("aria-label", "Mein Code anzeigen"); unten.innerHTML = QR; unten.onclick = meinCode;
  document.getElementById("t-kon").appendChild(unten);
  setInterval(() => {
    const plus = document.getElementById("b-kon-plus");
    unten.classList.toggle("weg", !plus || plus.classList.contains("weg") || !!konAuswahl);
  }, 300);

  const schleier = document.createElement("div"); schleier.id = "kf-schleier"; schleier.className = "weg";
  const box = document.createElement("div"); box.id = "kf-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  schleier.appendChild(box); document.body.appendChild(schleier);
  schleier.addEventListener("click", (ev) => { if (ev.target === schleier) zu(); });
  function zu() { schleier.classList.add("weg"); box.textContent = ""; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function knopf(text, symbol, tun, rot) {
    const b = el("button", "kf-zeile" + (rot ? " rot" : "")); b.type = "button";
    if (symbol) b.appendChild(symbol);
    b.appendChild(el("span", "", text));
    b.onclick = () => { zu(); tun(); };
    return b;
  }
  async function umbenennen(k) {
    const neu = await nameFragen("Kontakt umbenennen", k.name);
    if (!neu) return;
    let name;
    try { name = namePruefen(neu); } catch (x) { fehlerMelden(x); return; }
    if (name === k.name) return;
    if (kontakte.some((x) => x !== k && x.name === name)) { fehlerMelden("„" + name + "“ gibt es schon in deinen Kontakten."); return; }
    k.name = name;
    await kontakteSpeichern();
    kontakteZeigen();
    try { verlaufReiterZeigen(); } catch (x) {   }
    try { if (typeof verlaufKontakt !== "undefined" && verlaufKontakt === k.enc) verlaufKontaktZeigen(k.enc); } catch (x) {   }
  }
  async function loeschen(k) {
    if (!await bestaetigen("Kontakt löschen?", "„" + k.name + "“ wird gelöscht – der Chat mit diesem Kontakt auch.")) return;
    if (kontakteWeg.indexOf(k.enc) < 0) kontakteWeg.push(k.enc);
    kontakte = kontakte.filter((x) => x.enc !== k.enc);
    await kontakteSpeichern();
    if (verlauf && verlaufBereinigen()) await verlaufSpeichern();
    verlaufReiterZeigen();
    kontakteZeigen();
    try { if (typeof verlaufKontakt !== "undefined" && verlaufKontakt === k.enc) reiter("verl"); } catch (x) {   }
    if (window.erledigtZeigen) window.erledigtZeigen("„" + k.name + "“ gelöscht ✓");
  }
  function fehlerMelden(t) { if (window.fehlerZeigen) window.fehlerZeigen(String(t)); else { const f = document.getElementById("f-kon"); if (f) f.textContent = t; } }
  function fenster(enc) {
    const k = kontakte.find((x) => x.enc === enc); if (!k) return;
    box.textContent = "";
    const x = el("button", "kf-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.appendChild(symbolSvg(["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], "20")); x.onclick = zu; box.appendChild(x);
    const kopf = el("div", "kf-kopf");
    kopf.appendChild(el("div", "kf-ring an", anfangsZeichen(k.name)));
    kopf.appendChild(el("div", "kf-name", k.name));
    const marken = el("div", "kf-marken");
    marken.appendChild(el("span", "kf-mk gut", "Verschlüsselt"));
    try { if (window.codecPQ && window.codecPQ.geschuetzt(k)) marken.appendChild(el("span", "kf-mk gut", "Quantensicher")); } catch (y) {   }
    if (!k.kur) marken.appendChild(el("span", "kf-mk", "Nur offline erreichbar"));
    if (typeof window.kontaktVerloren === "function" && window.kontaktVerloren(k)) marken.appendChild(el("span", "kf-mk rot", "Als verloren gemeldet"));
    else if (typeof window.kontaktAbgelaufen === "function" && window.kontaktAbgelaufen(k)) marken.appendChild(el("span", "kf-mk rot", "Laufzeit abgelaufen"));
    kopf.appendChild(marken);
    box.appendChild(kopf);
    const imChat = (() => { try { return !document.getElementById("verl-detail").classList.contains("weg") && verlaufKontakt === enc; } catch (y) { return false; } })();
    if (!imChat) box.appendChild(knopf("Chat öffnen", symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), () => kontaktSchreiben(k)));
    if (/^[0-9a-f]{32}$/.test(k.kurAdr || "") && window.chatBlatt && window.chatBlatt.weitergeben)
      box.appendChild(knopf("Kontakt weitergeben", weiterSymbol(), () => window.chatBlatt.weitergeben(k)));
    box.appendChild(knopf("Umbenennen", stiftSymbol(), () => umbenennen(k)));
    box.appendChild(knopf("Kontakt löschen", muellSymbol(), () => loeschen(k), true));
    auf();
  }
  function auf() {
    try { if (window.strichschrift && window.strichschrift.jetzt) window.strichschrift.jetzt(box); } catch (x) {   }
    schleier.classList.remove("weg");
    try { if (window.namenEinpassen) window.namenEinpassen(); } catch (x) {   }
  }
  function einstellungen(titel, marke, punkte) {
    box.textContent = "";
    const x = el("button", "kf-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.appendChild(symbolSvg(["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], "20")); x.onclick = zu; box.appendChild(x);
    const kopf = el("div", "kf-kopf");
    kopf.appendChild(el("div", "kf-ring an", anfangsZeichen(titel)));
    kopf.appendChild(el("div", "kf-name", titel));
    const marken = el("div", "kf-marken"); marken.appendChild(el("span", "kf-mk gut", marke));
    kopf.appendChild(marken); box.appendChild(kopf);
    for (const p of punkte) box.appendChild(knopf(p.text, p.symbol, p.tun, p.rot));
    auf();
  }
  window.chatEinstellungen = einstellungen;
  window.kontaktFenster = fenster;
  window.kontaktNameAendern = umbenennen;
  window.kontaktLoeschen = loeschen;
  { const nk = $("#neu-kontakt-box"), nm = $("#neu-name"), ring = $("#nk-ring");
    if (nk && nm && ring) {
      const ringSetzen = () => { ring.textContent = anfangsZeichen(nm.value); };
      nm.addEventListener("input", ringSetzen);
      if (window.MutationObserver) new MutationObserver(() => { if (!nk.classList.contains("weg")) ringSetzen(); }).observe(nk, { attributes: true, attributeFilter: ["class"] });
      nk.addEventListener("click", (ev) => { if (ev.target === nk) $("#b-kon-abbruch").click(); });
    } }
  const zurueckEinhaengen = () => {
    einenSchrittZurueck = ((alt) => function () { if (!schleier.classList.contains("weg") && !rueckfrageOffen()) { zu(); return true; } return alt.apply(this, arguments); })(einenSchrittZurueck);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", zurueckEinhaengen); else zurueckEinhaengen();
  reiter = ((alt) => function () { zu(); return alt.apply(this, arguments); })(reiter);
})();
