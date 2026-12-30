(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const schleier = document.createElement("div"); schleier.id = "kf-schleier"; schleier.className = "weg";
  const box = document.createElement("div"); box.id = "kf-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  schleier.appendChild(box); document.body.appendChild(schleier);
  schleier.addEventListener("click", (ev) => { if (ev.target === schleier) zu(); });

  function zu() { schleier.classList.add("weg"); box.textContent = ""; box.classList.remove("kf-einst", "kf-nur-schutz"); aktuell = null; schutzAuf = false; }
  function offen() { return !schleier.classList.contains("weg"); }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function knopf(text, symbol, tun, rot) {
    const b = el("button", "kf-zeile" + (rot ? " rot" : "")); b.type = "button";
    if (symbol) b.appendChild(symbol);
    b.appendChild(el("span", "", text));
    b.onclick = () => { zu(); tun(); };
    return b;
  }

  async function umbenennen(k) {
    const name = await nameFragen("Kontakt umbenennen", k.name);
    if (!name || name === k.name) return;
    if (kontakte.some((x) => x !== k && x.name === name)) { melde("„" + name + "“ gibt es schon in deinen Kontakten.", "fehler"); return; }
    k.name = name;
    kontakte.sort(nachNamen);
    schreib("kontakte", kontakte);
    kontakteZeigen();
    if (typeof chatListeZeigen === "function") chatListeZeigen();
    if (offenerChat === k.adresse) $("#chat-name").textContent = k.name;
  }
  async function loeschen(k) {
    if (!await bestaetigen("Kontakt löschen?", "„" + k.name + "“ wird gelöscht – der Chat mit diesem Kontakt auch.")) return;
    kontakte = kontakte.filter((x) => x.adresse !== k.adresse);
    nachrichten = nachrichten.filter((x) => x.wer !== k.adresse);
    schreib("kontakte", kontakte);
    speichern();
    tonAufraeumen();
    kontakteZeigen();
    if (typeof chatListeZeigen === "function") chatListeZeigen();
    if (bereich === "chat" && offenerChat === k.adresse) zeigeBereich("chats");
  }

  let aktuell = null, wartenBis = 0, wartenUhr = 0, schutzAuf = false;
  function pruefSymbol() { return symbolSvg(["M12 3l7 3v5.5c0 4.2-3 7.6-7 9-4-1.4-7-4.8-7-9V6z", "M8.5 12l2.5 2.5 4.5-5"], "20"); }
  async function pruefenUmschalten(k) {
    const html = document.documentElement; html.classList.add("frage-ueber");
    try { await pruefenFragen(k); } finally { html.classList.remove("frage-ueber"); }
  }
  async function pruefenFragen(k) {
    if (k.geprueft === k.pub) {
      if (!await bestaetigen("Markierung entfernen?", "„" + k.name + "“ gilt dann nicht mehr als persönlich geprüft. Bei einem neuen Handy stellt OFFK3Y wieder ohne Rückfrage um.", "Entfernen")) return;
      delete k.geprueft;
    } else {
      let nr = ""; try { nr = nummerMitPruef(await sicherheitsnummer(k.adresse, k.pub)); } catch (x) { nr = ""; }
      if (!await bestaetigen("Persönlich geprüft?", "Vergleicht diese Sicherheitsnummer zusammen – persönlich oder am Telefon mit Stimme: " + nr + ". " +
        "„" + k.name + "“ sieht sie bei sich unter „OFFK3Y“ → Ich. Stimmt sie überein? Wechselt „" + k.name + "“ später das Handy, fragt OFFK3Y dich vor dem Umstellen.", "Stimmt überein")) return;
      k.geprueft = k.pub;
    }
    schreib("kontakte", kontakte);
    try { kontakteZeigen(); } catch (x) {   }
    zeigen(k.adresse);
  }
  function wann(t) {
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return "Stand: gerade eben";
    if (m < 60) return "Stand: vor " + m + " Min.";
    if (m < 24 * 60) return "Stand: vor " + Math.floor(m / 60) + " Std.";
    const d = new Date(t); return "Stand: am " + String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ".";
  }
  function schutzKnopfZeichnen(b, k) {
    b.textContent = "";
    const a = k.pub && window.standAnzeige ? window.standAnzeige(window.standVonKontakt(k), k.name) : null;
    b.dataset.art = a ? a.art : "";
    const w = el("i", "fs-w"); w.setAttribute("aria-hidden", "true"); if (a && a.w) w.dataset.tor = a.w; b.appendChild(w);
    b.appendChild(el("span", "", "Schutz"));
    b.appendChild(el("span", "kf-schutz-pfeil", schutzAuf ? "▴" : "▾"));
    b.setAttribute("aria-expanded", schutzAuf ? "true" : "false");
  }
  function schutzZeichnen(sch, k) {
    sch.textContent = "";
    sch.classList.toggle("weg", !schutzAuf);
    if (!schutzAuf) return;
    if (!k.pub) sch.appendChild(el("p", "kf-schutz-leer", "Nur über das OFFK3Y-Gerät erreichbar."));
    else {
      const a = window.standAnzeige ? window.standAnzeige(window.standVonKontakt(k), k.name) : null;
      if (a) sch.appendChild(window.standFuellen(el("div"), a));
      else sch.appendChild(el("p", "kf-schutz-leer", "Noch kein Stand bekannt."));
      const z = el("p", "kf-schutz-zeit"), t = window.standZeit ? window.standZeit(k.adresse) : 0;
      if (t) z.appendChild(el("span", "", wann(t)));
      if (Date.now() < wartenBis) z.appendChild(el("span", "kf-schutz-ruf", "wird abgerufen …"));
      if (z.childNodes.length) sch.appendChild(z);
    }
  }
  function schutzNeu(adr) {
    if (!offen() || aktuell !== adr) return;
    const k = kontakte.find((x) => x.adresse === adr), sch = box.querySelector(".kf-schutz"); if (!k || !sch) return;
    if (window.standZeit && window.standZeit(adr) > wartenBis - 25000) wartenBis = 0;
    schutzZeichnen(sch, k);
    const kn = box.querySelector(".kf-schutz-knopf"); if (kn) schutzKnopfZeichnen(kn, k);
    const ring = box.querySelector(".kf-ring");
    try { if (ring && window.torZeichen) { const z = window.torZeichen(adr); if (z) ring.dataset.tor = z; } } catch (x) {   }
  }
  window.kontaktSchutzNeu = schutzNeu;
  window.kontaktMarkenNeu = (adr) => {
    if (!offen() || aktuell !== adr) return;
    const k = kontakte.find((x) => x.adresse === adr), m = box.querySelector(".kf-marken"); if (!k || !m) return;
    markenZeichnen(m, k);
    const pk = box.querySelector(".kf-pruef-knopf"); if (pk && gsStand(k) === "ja") pk.remove();
  };
  async function schutzAbrufen(k) {
    if (!k.pub || k.getrennt || !window.standFragen) return;
    if (window.standZeit && Date.now() - window.standZeit(k.adresse) < 60000) return;
    wartenBis = Date.now() + 25000; schutzNeu(k.adresse);
    const ok = await window.standFragen(k.adresse);
    if (!ok) { wartenBis = 0; schutzNeu(k.adresse); return; }
    const adr = k.adresse;
    for (const ms of [4000, 10000, 18000]) setTimeout(() => { if (offen() && aktuell === adr && wartenBis && typeof postHolen === "function") { try { postHolen(true); } catch (x) {   } } }, ms);
    clearTimeout(wartenUhr); wartenUhr = setTimeout(() => { wartenBis = 0; schutzNeu(adr); }, 25500);
  }

  function markenZeichnen(marken, k) {
    const adr = k.adresse; marken.textContent = "";
    if (k.ueber) marken.appendChild(el("span", "kf-mk", "über " + k.ueber));
    if (k.getrennt) marken.appendChild(el("span", "kf-mk rot", "Nicht verbunden"));
    if (typeof kontaktGeraetVerloren === "function" && kontaktGeraetVerloren(adr)) marken.appendChild(el("span", "kf-mk rot", "Handy verloren gemeldet"));
    else if (typeof kontaktGeraetAbgelaufen === "function" && kontaktGeraetAbgelaufen(adr)) marken.appendChild(el("span", "kf-mk rot", "OFFK3Y-Gerät abgelaufen"));
    if (typeof istGesperrt === "function" && istGesperrt(adr)) marken.appendChild(el("span", "kf-mk rot", "Blockiert"));
    if (window.codecPQ && window.codecPQ.geschuetzt(k)) marken.appendChild(el("span", "kf-mk gut", "Quantensicher"));
    const gs = gsStand(k);
    if (gs === "ja") marken.appendChild(el("span", "kf-mk gut", "Persönlich gescannt"));
    else if (gs) marken.appendChild(el("span", "kf-mk kf-warten", "Gescannt – warten auf Gegenseite"));
    if (k.pub && k.geprueft === k.pub && gs !== "ja") {
      const pm = el("button", "kf-mk gut kf-mk-knopf", "✓ Persönlich geprüft"); pm.type = "button"; pm.onclick = () => pruefenUmschalten(k); marken.appendChild(pm);
    }
    marken.classList.toggle("weg", !marken.childNodes.length);
  }

  function zeigen(adr, opt) {
    const k = kontakte.find((x) => x.adresse === adr);
    if (!k) { melde("Nicht in deinen Kontakten.", "fehler"); return; }
    box.textContent = "";
    const x = el("button", "kf-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.appendChild(symbolSvg(["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], "20")); x.onclick = zu; box.appendChild(x);
    const kopf = el("div", "kf-kopf");
    const ring = el("div", "kf-ring" + (k.pub ? " an" : ""), anfangsZeichen(k.name));
    try { const st = typeof torStandVon === "function" ? torStandVon(adr) : null; if (st !== null) ring.dataset.tor = window.torZeichen ? window.torZeichen(adr) || (st ? "1" : "0") : st ? "1" : "0"; } catch (x) {   }
    const name = el("div", "kf-name", k.name);
    const marken = el("div", "kf-marken"); markenZeichnen(marken, k);
    kopf.classList.add("kf-quer");
    const rechts = el("div", "kf-rechts");
    kopf.appendChild(ring); kopf.appendChild(rechts); rechts.appendChild(name);
    rechts.appendChild(marken);
    aktuell = adr; wartenBis = 0; clearTimeout(wartenUhr);
    const nurSchutz = !!(opt && opt.schutz); schutzAuf = nurSchutz;
    const kn = el("button", "kf-schutz-knopf"); kn.type = "button"; schutzKnopfZeichnen(kn, k); rechts.appendChild(kn);
    const sch = el("div", "kf-schutz"); kopf.appendChild(sch); schutzZeichnen(sch, k);
    kn.onclick = () => { schutzAuf = !schutzAuf; schutzKnopfZeichnen(kn, k); schutzZeichnen(sch, k); if (schutzAuf) schutzAbrufen(k); };
    box.appendChild(kopf);
    box.classList.toggle("kf-nur-schutz", nurSchutz);
    if (nurSchutz) {
      try { if (window.strichschrift && window.strichschrift.jetzt) window.strichschrift.jetzt(box); } catch (y) {   }
      schleier.classList.remove("weg"); try { if (window.namenEinpassen) window.namenEinpassen(); } catch (y) {   }
      box.scrollTop = 0; schutzAbrufen(k); return;
    }
    const imChat = bereich === "chat" && offenerChat === adr;
    if (!imChat) box.appendChild(knopf("Chat öffnen", symbolSvg(["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3", "M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z"], "20"), () => chatTippen(adr)));
    if (k.pub) box.appendChild(knopf("Kontakt weitergeben", weiterSymbol(), () => vorstellenStarten(k)));
    if (k.pub && !k.getrennt && typeof istOfflineKurier === "function" && istOfflineKurier())
      box.appendChild(knopf("Kontakt fürs OFFK3Y-Gerät senden", qrSymbol(), () => kontaktFuersGeraet(k)));
    if (k.pub && !k.getrennt && k.geprueft !== k.pub && gsStand(k) !== "ja") { const pk = knopf("Als persönlich geprüft markieren", pruefSymbol(), () => pruefenUmschalten(k)); pk.classList.add("kf-pruef-knopf"); box.appendChild(pk); }
    box.appendChild(knopf("Umbenennen", stiftSymbol(), () => umbenennen(k)));
    if (typeof beitraegeAus === "function") {
      const aus = beitraegeAus(adr);
      box.appendChild(knopf(aus ? "Beiträge einschalten" : "Beiträge ausschalten", beitraegeSymbol(aus), () => beitraegeUmschalten(adr)));
    }
    if (typeof istGesperrt === "function") {
      const gesp = istGesperrt(adr);
      box.appendChild(knopf(gesp ? "Blockierung aufheben" : "Kontakt blockieren", sperrSymbol(), () => (gesp ? kontaktEntblockieren(adr) : kontaktBlockieren(adr)), !gesp));
    }
    box.appendChild(knopf("Kontakt löschen", muellSymbol(), () => loeschen(k), true));
    try { if (window.strichschrift && window.strichschrift.jetzt) window.strichschrift.jetzt(box); } catch (x) {   }
    schleier.classList.remove("weg"); try { if (window.namenEinpassen) window.namenEinpassen(); } catch (x) {   }
    box.scrollTop = 0;
  }

  function gruppe(adr, einladen) {
    const g = typeof gruppeVon === "function" ? gruppeVon(adr) : null;
    if (!g) return;
    box.textContent = ""; box.classList.remove("kf-gold", "kf-nur-schutz");
    const x = el("button", "kf-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.appendChild(symbolSvg(["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], "20")); x.onclick = zu; box.appendChild(x);
    const kopf = el("div", "kf-kopf");
    const gring = el("div", "kf-ring an", anfangsZeichen(g.name)); kopf.appendChild(gring);
    try { const st = typeof torStandVon === "function" ? torStandVon(adr) : null; if (st !== null) gring.dataset.tor = (window.torZeichen && window.torZeichen(adr)) || (st ? "1" : "0"); } catch (x) {   }
    kopf.appendChild(el("div", "kf-name", g.name));
    const marken = el("div", "kf-marken"); marken.appendChild(el("span", "kf-mk gut", (g.m.length + 1) + " Mitglieder"));
    kopf.appendChild(marken); box.appendChild(kopf);
    const liste = el("div", "kf-mitglieder");
    let einladenAn = false;
    const zeile = (name, status, rot, tun, adr) => {
      const z = el(tun ? "button" : "div", "kf-mitglied" + (rot ? " rot" : "") + (!rot && adr && window.profilFarbe && window.profilFarbe(adr) === "gold" ? " gold" : ""));
      if (tun) { z.type = "button"; z.onclick = () => tun(); }
      z.appendChild(el("span", "kf-mring", anfangsZeichen(name)));
      try {
        let st = null;
        if (!adr) st = window.NotizenApp ? true : (typeof meinTor === "boolean" ? meinTor : null);
        else { st = typeof torStandVon === "function" ? torStandVon(adr) : null; if (st === null && g.tor && typeof g.tor[adr] === "boolean") st = g.tor[adr]; }
        const gold = !adr ? (window.meinGold ? window.meinGold() : "") : kontakte.some((c) => c.adresse === adr) ? "" : (g.gold && g.gold[adr]) || "";
        if (st !== null && !einladenAn) z.dataset.tor = (adr && !gold && window.torZeichen && window.torZeichen(adr)) || (st ? "1" : "0") + gold;
      } catch (x) {   }
      const t = el("span", "kf-mtext"); t.appendChild(el("span", "kf-mname", name));
      if (status) t.appendChild(el("span", "kf-mstatus", status));
      z.appendChild(t);
      if (z.classList.contains("gold")) for (const n of z.querySelectorAll(".kf-mring, .kf-mname")) n.innerHTML = n.textContent.replace(/[&<>]/g, (c) => "&#" + c.charCodeAt(0) + ";")
        .replace(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu, (m) => '<span class="emo">' + m + "</span>");
      liste.appendChild(z);
    };
    zeile("Du", "", false, null);
    for (const a of g.m) {
      const k = kontakte.find((c) => c.adresse === a && c.pub);
      if (!k) {
        const pk = !!(g.pk && g.pk[a]);
        zeile(nameVon(a, adr), pk ? "Nicht in deinen Kontakten – antippen: Kontakt hinzufügen" : "Nicht verbunden – ihr seht euch in der Gruppe nicht", false,
          pk ? () => { zu(); window.unbekanntHinzufuegen(a, adr); } : null, a);
        continue;
      }
      const gesp = typeof istGesperrt === "function" && istGesperrt(a);
      zeile(k.name, gesp ? "Blockiert – ihr seht nichts voneinander" : "", gesp, () => zeigen(a), a);
    }
    box.appendChild(liste);
    const kandidaten = kontakte.filter((c) => c.pub && !c.getrennt && !g.m.includes(c.adresse) && !(typeof istGesperrt === "function" && istGesperrt(c.adresse)));
    const auswahl = () => {
      einladenAn = true;
      liste.textContent = "";
      marken.textContent = ""; marken.appendChild(el("span", "kf-mk gut", "Wen einladen?"));
      if (!kandidaten.length) { liste.appendChild(el("p", "kf-leer", "Keine weiteren Kontakte zum Einladen")); return; }
      for (const c of kandidaten) zeile(c.name, "", false, async () => {
        document.documentElement.classList.add("frage-ueber");
        let ja = false;
        try { ja = await bestaetigen("„" + c.name + "“ einladen?", "„" + c.name + "“ wird gefragt, ob er/sie beitreten möchte. Wer „" + c.name + "“ noch nicht kennt, sieht ihn/sie in der Gruppe als „Unbekannt“ und kann sich selbst verbinden.", "Einladen", personSymbol()); } finally { document.documentElement.classList.remove("frage-ueber"); }
        if (!ja) return;
        zu();
        window.gruppeEinladen(adr, c);
      }, c.adresse);
    };
    const entfernenAuswahl = () => {
      liste.textContent = "";
      marken.textContent = ""; marken.appendChild(el("span", "kf-mk", "Wen entfernen?"));
      for (const a of g.m) { const c = kontakte.find((x) => x.adresse === a); zeile((c && c.name) || nameVon(a, adr), "", true, () => { zu(); window.gruppeEntfernen(adr, a); }); }
    };
    if (einladen === "entfernen") entfernenAuswahl();
    else if (einladen) auswahl();
    else {
      box.appendChild(knopf("Mitglied hinzufügen", personSymbol(), () => { gruppe(adr, true); }));
      if (g.gr && g.gr === meineAdresse && g.m.length) box.appendChild(knopf("Mitglied entfernen", austretenSymbol(), () => { gruppe(adr, "entfernen"); }, true));
      if (g.gr) marken.appendChild(el("span", "kf-mk", g.gr === meineAdresse ? "Du hast sie gegründet" : "Gegründet von " + ((kontakte.find((c) => c.adresse === g.gr) || {}).name || (g.namen && g.namen[g.gr]) || "jemand anderem")));
    }
    try { if (window.strichschrift && window.strichschrift.jetzt) window.strichschrift.jetzt(box); } catch (x) {   }
    schleier.classList.remove("weg"); try { if (window.namenEinpassen) window.namenEinpassen(); } catch (x) {   }
  }

  function einstellungen(titel, marke, punkte) {
    box.textContent = ""; box.classList.add("kf-einst"); box.classList.remove("kf-nur-schutz");
    const x = el("button", "kf-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.appendChild(symbolSvg(["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], "20")); x.onclick = zu; box.appendChild(x);
    const kopf = el("div", "kf-kopf");
    const ering = el("div", "kf-ring an", anfangsZeichen(titel)); kopf.appendChild(ering);
    try {
      const adr = typeof offenerChat !== "undefined" ? offenerChat : null;
      if (adr) {
        const st = typeof torStandVon === "function" ? torStandVon(adr) : null; if (st !== null) ering.dataset.tor = window.torZeichen ? window.torZeichen(adr) || (st ? "1" : "0") : st ? "1" : "0";
      }
    } catch (x) {   }
    kopf.appendChild(el("div", "kf-name", titel));
    const marken = el("div", "kf-marken"); marken.appendChild(el("span", "kf-mk gut", marke));
    kopf.appendChild(marken); box.appendChild(kopf);
    for (const p of punkte) {
      const b = knopf(p.text, p.symbol, p.tun, p.rot);
      if (typeof p.an === "boolean") b.appendChild(el("span", "kf-mk kf-schalter" + (p.an ? " gut" : ""), p.an ? "an" : "aus"));
      box.appendChild(b);
    }
    try { if (window.strichschrift && window.strichschrift.jetzt) window.strichschrift.jetzt(box); } catch (x) {   }
    schleier.classList.remove("weg"); try { if (window.namenEinpassen) window.namenEinpassen(); } catch (x) {   } box.scrollTop = 0;
  }

  window.kontaktFenster = zeigen;
  window.chatEinstellungen = einstellungen;
  window.gruppeFenster = gruppe;
  window.kontaktUmbenennenFenster = umbenennen;
  einenSchrittZurueck = ((alt) => function () { if (offen() && !ebeneDarueber()) { zu(); return true; } return alt.apply(this, arguments); })(einenSchrittZurueck);
  zeigeBereich = ((alt) => function () { zu(); return alt.apply(this, arguments); })(zeigeBereich);
})();
