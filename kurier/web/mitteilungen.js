(function () {
  "use strict";
  const MAX = 10;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  let liste = lies("mitteilungen", []);
  if (!Array.isArray(liste)) liste = [];
  liste = liste.filter((z) => z && z.key);
  function kuerzen() {
    liste.sort((a, b) => b.t - a.t);
    for (let j = liste.length - 1; j >= 0 && liste.length > MAX; j--) if (!liste[j].neu) liste.splice(j, 1);
  }
  const speichern = () => { kuerzen(); schreib("mitteilungen", liste); };
  kuerzen();

  function zeile(key, grund) {
    let z = liste.find((x) => x.key === key);
    if (!z) { z = Object.assign({ key, neu: false }, grund); liste.push(z); }
    if (!z.neu) { z.n = 0; z.arten = {}; z.von = {}; z.km = {}; z.leute = []; z.ids = []; z.neu = true; }
    return z;
  }
  function fertig(z, t) {
    z.t = Math.max(t || Date.now(), z.t || 0);
    speichern(); anzeigen();
  }
  function gelesen(test) {
    let anders = false;
    for (const z of liste) if (z.neu && test(z)) { z.neu = false; anders = true; }
    if (anders) { speichern(); anzeigen(); }
  }
  const chatOffen = (adr) => typeof offenerChat !== "undefined" && offenerChat === adr && !document.hidden &&
    !!document.getElementById("t-chat") && !document.getElementById("t-chat").classList.contains("weg");
  function artVon(e) {
    if (e.art === "sprache") return "sprache";
    if (e.art === "bild") return "bild";
    if (e.art === "video") return "video";
    if (e.art === "geheim") return "codec";
    if (e.art === "offcode") return "offcode";
    if (e.verdeckt) return "getarnt";
    return "text";
  }

  const gesehen = new Set(lies("mt_gesehen", []));
  let erstlauf = !lies("mt_bereit", false);
  const vorschau = (t) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > 56 ? s.slice(0, 54) + " …" : s; };
  function pruefen() {
    let anders = false;
    try {
      for (const e of (typeof nachrichten !== "undefined" ? nachrichten : [])) {
        if (!e || !e.id || e.r !== "ein" || gesehen.has(e.id)) continue;
        gesehen.add(e.id); anders = true;
        if (erstlauf || !e.neu || e.art === "hinweis" || e.art === "spiel" || chatOffen(e.wer)) continue;
        const z = zeile("chat:" + e.wer, { art: "chat", adr: e.wer });
        z.n++; const a = artVon(e); z.arten[a] = (z.arten[a] || 0) + 1; (z.ids = z.ids || []).push(e.id);
        if (e.von && z.leute.indexOf(e.von) < 0) z.leute.push(e.von);
        z.vorschau = a === "text" && e.text ? vorschau(e.text) : "";
        fertig(z, e.t);
      }
      for (const o of (typeof oeffentlich !== "undefined" ? oeffentlich : [])) {
        const id = "o:" + (o.id || o.mid || o.t);
        if (!o || o.von === "ich" || gesehen.has(id)) continue;
        gesehen.add(id); anders = true;
        if (erstlauf || !o.neu) continue;
        const z = zeile("oeff:" + o.von, { art: "oeff", adr: o.von });
        z.n++; (z.ids = z.ids || []).push(id); fertig(z, o.t);
      }
      aufraeumen();
    } catch (x) {   }
    if (erstlauf) { erstlauf = false; schreib("mt_bereit", true); anders = true; }
    if (anders) schreib("mt_gesehen", Array.from(gesehen).slice(-500));
  }
  function aufraeumen() {
    const da = (adr) => (typeof systemChat === "function" && systemChat(adr)) || (typeof istGruppe === "function" && istGruppe(adr) ? !!gruppeVon(adr) : kontakte.some((k) => k.adresse === adr));
    const nr = new Map(); for (const e of nachrichten) if (e && e.id) nr.set(e.id, e);
    const om = new Map(); for (const o of oeffentlich) if (o) om.set("o:" + (o.id || o.mid || o.t), o);
    const vorher = JSON.stringify(liste);
    liste = liste.filter((z) => {
      if (z.art !== "roeff" && !da(z.adr)) return false;
      if (z.art === "koeff") {
        const o = oeffentlich.find((m) => m.mid === z.mid && m.von === z.adr);
        for (const k of Object.keys(z.km || {})) if (!o || !(o.kmw || []).some((c) => c.i === k.split("|")[1])) delete z.km[k];
        z.n = Object.keys(z.km || {}).length; return z.n > 0;
      }
      if (z.art === "chat") {
        const es = (z.ids || []).map((id) => nr.get(id)).filter((e) => e && e.wer === z.adr);
        if (!es.length) return false;
        z.ids = es.map((e) => e.id); z.n = es.length; z.arten = {}; z.leute = [];
        for (const e of es) { const a = artVon(e); z.arten[a] = (z.arten[a] || 0) + 1; if (e.von && z.leute.indexOf(e.von) < 0) z.leute.push(e.von); }
        const letzte = es.reduce((a, b) => (b.t >= a.t ? b : a));
        z.vorschau = artVon(letzte) === "text" && letzte.text ? vorschau(letzte.text) : "";
        return true;
      }
      if (z.art === "oeff") { z.ids = (z.ids || []).filter((id) => om.has(id) && om.get(id).von === z.adr); z.n = z.ids.length; return z.n > 0; }
      const ziel = (mid) => z.art === "rchat" ? nachrichten.find((m) => m.mid === mid && m.r === "aus" && m.wer === z.adr)
        : oeffentlich.find((o) => o.mid === mid && o.von === "ich");
      for (const k of Object.keys(z.von || {})) { const p = k.split("|"), m = ziel(p[1]); if (!m || !m.rx || m.rx[p[0]] !== z.von[k]) delete z.von[k]; }
      if (z.art === "roeff") { const o = ziel(z.mid); for (const k of Object.keys(z.km || {})) if (!o || !(o.km || []).some((c) => c.i === k.split("|")[1])) delete z.km[k]; }
      const rest = Object.keys(z.von || {}); z.n = rest.length + Object.keys(z.km || {}).length;
      if (z.art === "rchat" && !rest.some((k) => k.split("|")[1] === z.ziel)) z.ziel = rest.length ? rest[rest.length - 1].split("|")[1] : "";
      return z.n > 0;
    });
    if (JSON.stringify(liste) !== vorher) {
      speichern(); anzeigen();
      if (!schleier.classList.contains("weg")) oeffnen();
    }
  }
  setInterval(() => { if (!document.hidden) pruefen(); }, 1500);
  setTimeout(pruefen, 300);

  if (typeof reaktionEmpfangen === "function") {
    reaktionEmpfangen = ((alt) => function (auf) {
      let vorher = null;
      try {
        const x0 = auf && auf.inhalt || {};
        if (auf && auf.art === "zaehler" && typeof x0.i === "string" && auf.k) {
          const o = oeffentlich.find((m) => m.mid === x0.i && m.von === auf.k.adresse);
          if (o) vorher = { o, ids: new Set((o.kmw || []).map((c) => c.i)), dabei: (o.kmw || []).some((c) => c.a === meineAdresse && !c.f) };
        }
      } catch (y) { vorher = null; }
      const r = alt.apply(this, arguments);
      try {
        if (r && vorher && vorher.dabei) {
          const neu = (vorher.o.kmw || []).filter((c) => c.a !== meineAdresse && !vorher.ids.has(c.i));
          if (neu.length) {
            const z = zeile("koeff:" + vorher.o.mid, { art: "koeff", mid: vorher.o.mid, adr: vorher.o.von, titel: vorschau(vorher.o.text || "") });
            z.km = z.km || {}; for (const c of neu) z.km[c.a + "|" + c.i] = 1; z.n = Object.keys(z.km).length; fertig(z);
          }
        }
      } catch (y) {   }
      try {
        const x = auf && auf.inhalt || {}, wer = auf && auf.k && auf.k.adresse;
        if (r && auf.art === "reaktion" && typeof x.i === "string" && wer && !(x.kr && typeof x.kr === "object")) {
          const n = nachrichten.find((m) => m.mid === x.i && m.r === "aus");
          const o = !n && oeffentlich.find((m) => m.mid === x.i && m.von === "ich");
          const key = n ? "rchat:" + n.wer : o ? "roeff:" + o.mid : "";
          const komm = o && x.k && typeof x.k === "object" && typeof x.k.i === "string" ? x.k : null;
          const zahl = (z) => Object.keys(z.von || {}).length + Object.keys(z.km || {}).length;
          if (key && komm) {
            const z = zeile(key, { art: "roeff", mid: o.mid, titel: vorschau(o.text || "") });
            z.km = z.km || {}; z.km[wer + "|" + komm.i] = 1; z.n = zahl(z); fertig(z);
          } else if (key) {
            if (x.e) {
              if (!(n && chatOffen(n.wer))) {
                const z = zeile(key, n ? { art: "rchat", adr: n.wer } : { art: "roeff", mid: o.mid, titel: vorschau(o.text || "") });
                z.von[wer + "|" + x.i] = x.e; z.n = zahl(z); if (n) z.ziel = x.i; fertig(z);
              }
            } else {
              const z = liste.find((y) => y.key === key && y.neu);
              if (z) { delete z.von[wer + "|" + x.i]; z.n = zahl(z); if (!z.n) z.neu = false;
                if (z.ziel === x.i) { const rest = Object.keys(z.von); z.ziel = rest.length ? rest[rest.length - 1].split("|")[1] : ""; }
                speichern(); anzeigen(); }
            }
          }
        }
      } catch (y) {   }
      return r;
    })(reaktionEmpfangen);
  }

  if (typeof chatOeffnen === "function") chatOeffnen = ((alt) => function (adr) {
    const w = alt.apply(this, arguments);
    try { gelesen((z) => (z.art === "chat" || z.art === "rchat") && z.adr === adr); } catch (x) {   }
    return w;
  })(chatOeffnen);
  if (typeof zeigeBereich === "function") zeigeBereich = ((alt) => function (name) {
    const w = alt.apply(this, arguments);
    try { if (name === "oeff") gelesen((z) => z.art === "oeff"); setzen(); setTimeout(setzen, 60); } catch (x) {   }
    return w;
  })(zeigeBereich);
  window.addEventListener("oeff-beitrag-offen", (ev) => { try { const mid = ev.detail; gelesen((z) => (z.art === "roeff" || z.art === "koeff") && z.mid === mid); } catch (x) {   } });

  const knopf = el("button", "mt-knopf"); knopf.type = "button"; knopf.setAttribute("aria-label", "Mitteilungen");
  const punkt = el("i", "mt-punkt"); punkt.setAttribute("aria-hidden", "true");
  const zahl = el("span", "mt-zahl"); knopf.append(punkt, zahl);
  knopf.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); oeffnen(); });
  function setzen() {
    const q = Array.prototype.find.call(document.querySelectorAll(".off-hq"), (x) => x.offsetParent && x.style.visibility !== "hidden" && !x.closest("#s-menue"));
    if (!q) { knopf.classList.add("weg"); return; }
    knopf.classList.remove("weg");
    if (q.classList.contains("im-kopf") && getComputedStyle(q).position !== "absolute") {
      if (knopf.nextSibling !== q) q.parentNode.insertBefore(knopf, q);
      knopf.classList.add("im-kopf"); knopf.style.right = knopf.style.top = ""; return;
    }
    if (knopf.parentNode !== q.parentNode) q.parentNode.appendChild(knopf);
    knopf.classList.remove("im-kopf");
    const cs = getComputedStyle(q), r = (parseFloat(cs.right) || 0) + q.offsetWidth + 10;
    knopf.style.setProperty("right", Math.round(r) + "px", "important");
    knopf.style.setProperty("top", cs.top, "important");
  }
  setInterval(() => { if (!document.hidden) setzen(); }, 400);

  const schleier = el("div", "mt-schleier weg"); schleier.id = "mt-schleier";
  const box = el("div", "mt-box"); box.id = "mt-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Mitteilungen");
  schleier.appendChild(box); document.body.appendChild(schleier);
  schleier.addEventListener("click", (e) => { if (e.target === schleier) zu(); });
  let wischY = 0;
  schleier.addEventListener("touchstart", (e) => { wischY = e.touches[0].clientY; }, { passive: true });
  schleier.addEventListener("touchmove", (e) => {
    if (!box.contains(e.target)) { e.preventDefault(); return; }
    const dy = e.touches[0].clientY - wischY, oben = box.scrollTop <= 0, unten = box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    if ((dy > 0 && oben) || (dy < 0 && unten)) e.preventDefault();
  }, { passive: false });
  schleier.addEventListener("wheel", (e) => { if (!box.contains(e.target)) e.preventDefault(); }, { passive: false });
  const name = (a) => (typeof nameVon === "function" ? nameVon(a) : a);
  const mehrzahl = (n, eins, viele) => (n === 1 ? "1 " + eins : n + " " + viele);
  const istGold = (a) => !!a && !!window.profilFarbe && window.profilFarbe(a) === "gold";
  const GA = String.fromCharCode(1), GE = String.fromCharCode(2);
  const namenListe = (adrs) => {
    const n = []; for (const x of adrs.map((a) => istGold(a) ? GA + name(a) + GE : name(a))) if (n.indexOf(x) < 0) n.push(x);
    if (n.length <= 2) return n.join(" und ");
    const rest = adrs.length - 2; return n.slice(0, 2).join(", ") + " und " + rest + (rest === 1 ? " weiterer" : " weiteren");
  };
  function zeitText(t) {
    const d = new Date(t), h = new Date(); h.setHours(0, 0, 0, 0);
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    const tage = Math.round((h - x) / 86400000), uhr = window.uhrzeitHM(d);
    return tage <= 0 ? uhr : tage === 1 ? "Gestern " + uhr : String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + ". " + uhr;
  }
  const ARTEN = [["sprache", "Sprachnachricht", "Sprachnachrichten"], ["bild", "Foto", "Fotos"], ["video", "Video", "Videos"], ["codec", "Codec-Nachricht", "Codec-Nachrichten"],
    ["getarnt", "getarnte Nachricht", "getarnte Nachrichten"], ["offcode", "Kontakt fürs OFFK3Y-Gerät", "Kontakte fürs OFFK3Y-Gerät"]];
  function inhalt(z) {
    const gold = istGold;
    const zeichen = (von) => { const z2 = []; for (const k in von) if (z2.indexOf(von[k]) < 0) z2.push(von[k]); return z2.slice(0, 3).join(""); };
    const leute = (von) => { const a = []; for (const k in von) { const p = k.split("|")[0]; if (a.indexOf(p) < 0) a.push(p); } return a; };
    if (z.art === "chat") {
      const g = typeof istGruppe === "function" && istGruppe(z.adr) ? gruppeVon(z.adr) : null;
      const teile = ARTEN.filter(([a]) => z.arten && z.arten[a]).map(([a, e, v]) => mehrzahl(z.arten[a], e, v));
      let was = mehrzahl(z.n || 0, "neue Nachricht", "neue Nachrichten");
      if (!z.neu) was = z.n ? mehrzahl(z.n, "Nachricht", "Nachrichten") : "Nachrichten";
      if (teile.length) was += " (" + teile.join(", ") + ")";
      if (g && z.leute && z.leute.length) was += " von " + namenListe(z.leute);
      if (z.vorschau) was += ": „" + z.vorschau + "“";
      return { sym: g ? "👥" : "💬", wer: g ? "„" + g.name + "“" : name(z.adr), was: "· " + was, gold: gold(z.adr) };
    }
    if (z.art === "rchat") {
      const n = z.n || 0;
      return { sym: zeichen(z.von || {}) || "❤️", wer: name(z.adr), was: "· " + mehrzahl(n, "Reaktion", "Reaktionen") + " auf deine Nachrichten" + (istGruppe(z.adr) ? " von " + namenListe(leute(z.von || {})) : ""), gold: gold(z.adr) };
    }
    if (z.art === "koeff") {
      const p = leute(z.km || {}), nk = Object.keys(z.km || {}).length;
      const nm = (a) => (window.gespraechName ? window.gespraechName(z.mid, a) : name(a));
      return { sym: "💬", wer: mehrzahl(nk, "neuer Kommentar", "neue Kommentare"), was: "im Beitrag von " + name(z.adr) + (z.titel ? " „" + z.titel + "“" : "") + (p.length ? " · von " + p.map(nm).filter((x, i, l) => l.indexOf(x) === i).slice(0, 3).join(", ") : ""), gold: istGold(z.adr) };
    }
    if (z.art === "oeff") return { sym: "📣", wer: name(z.adr), was: "· " + (z.n === 1 ? "hat einen neuen Beitrag geteilt" : "hat " + (z.n || 0) + " neue Beiträge geteilt"), gold: gold(z.adr) };
    const p = leute(Object.assign({}, z.von || {}, z.km || {}));
    const nr = Object.keys(z.von || {}).length, nk = Object.keys(z.km || {}).length;
    const wer = [nr ? mehrzahl(nr, "Reaktion", "Reaktionen") : "", nk ? mehrzahl(nk, "Kommentar", "Kommentare") : ""].filter(Boolean).join(" · ") || mehrzahl(z.n || 0, "Reaktion", "Reaktionen");
    return { sym: nr ? zeichen(z.von || {}) || "❤️" : "💬", wer, was: "auf deinen Beitrag" + (z.titel ? " „" + z.titel + "“" : "") + (p.length ? " · von " + namenListe(p) : ""), gold: p.some(gold) };
  }
  function emojisFassen(wurzel) {
    const re = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT), knoten = [];
    let n; while ((n = w.nextNode())) knoten.push(n);
    for (const t of knoten) {
      const s = t.nodeValue; re.lastIndex = 0; if (!re.test(s)) continue;
      re.lastIndex = 0; const f = document.createDocumentFragment(); let i = 0, m;
      while ((m = re.exec(s))) { if (m.index > i) f.appendChild(document.createTextNode(s.slice(i, m.index))); f.appendChild(el("span", "emo", m[0])); i = m.index + m[0].length; }
      if (i < s.length) f.appendChild(document.createTextNode(s.slice(i)));
      t.parentNode.replaceChild(f, t);
    }
  }
  function oeffnen() {
    aufraeumen();
    box.textContent = "";
    const kopf = el("div", "mt-kopf"); kopf.appendChild(el("b", "", "Mitteilungen"));
    const x = el("button", "mt-zu"); x.type = "button"; x.setAttribute("aria-label", "Schließen");
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>'; x.onclick = zu; kopf.appendChild(x);
    box.appendChild(kopf);
    if (!liste.length) box.appendChild(el("p", "mt-leer", "Noch keine Mitteilungen. Hier steht, wer dir geschrieben, etwas geteilt oder auf dich reagiert hat."));
    const ul = el("ul", "mt-liste");
    for (const z of liste.slice().sort((a, b) => b.t - a.t)) {
      const i = inhalt(z);
      const li = el("li", "mt-eintrag" + (z.neu ? " neu" : "") + (i.gold ? " gold" : ""));
      const links = el("span", "mt-links"), n = Math.max(1, z.n || 0);
      links.appendChild(el("span", "mt-anz", n > 99 ? "99+" : String(n))); links.appendChild(el("span", "mt-sym", i.sym)); li.appendChild(links);
      const t = el("span", "mt-text"); t.appendChild(el("strong", "", i.wer)); li.appendChild(t);
      const teile = (" " + i.was).split(GA);
      t.appendChild(document.createTextNode(teile[0]));
      for (const s of teile.slice(1)) { const p = s.split(GE), g = el("span", "mt-gn", p[0]); emojisFassen(g); t.appendChild(g); t.appendChild(document.createTextNode(p.slice(1).join(""))); }
      if (i.gold && z.art !== "roeff") emojisFassen(t.firstChild);
      li.appendChild(el("span", "mt-zeit", zeitText(z.t)));
      li.onclick = () => {
        aufraeumen(); if (liste.indexOf(z) < 0) return;
        z.neu = false; speichern(); anzeigen(); zu(); springen(z); };
      ul.appendChild(li);
    }
    if (liste.length) box.appendChild(ul);
    schleier.classList.remove("weg");
    document.documentElement.classList.add("mt-offen");
  }
  function zu() {
    if (schleier.classList.contains("weg")) return;
    schleier.classList.add("weg"); document.documentElement.classList.remove("mt-offen");
  }
  function springen(z) {
    try {
      if ((z.art === "chat" || z.art === "rchat") && z.adr) { if (typeof zeigeBereich === "function") zeigeBereich("chats"); if (typeof chatOeffnen === "function") chatOeffnen(z.adr);
        if (z.art === "rchat" && z.ziel) setTimeout(() => zurBlase(z.ziel), 320);
        return; }
      if (typeof zeigeBereich === "function") zeigeBereich("oeff");
      if (typeof oeffListeZeigen === "function") oeffListeZeigen();
      if ((z.art === "roeff" || z.art === "koeff") && window.oeffBeitragOeffnen) setTimeout(() => window.oeffBeitragOeffnen(z.mid, (z.km && Object.keys(z.km).length) || z.art === "koeff"), 120);
    } catch (x) {   }
  }
  function zurBlase(mid) {
    const b = Array.prototype.find.call(document.querySelectorAll("#blasen .bl"), (x) => x.dataset.mid === mid);
    if (!b) return;
    try { b.scrollIntoView({ block: "center" }); } catch (x) { b.scrollIntoView(false); }
    b.classList.remove("mt-ziel"); void b.offsetWidth; b.classList.add("mt-ziel");
    setTimeout(() => b.classList.remove("mt-ziel"), 1900);
  }
  einenSchrittZurueck = ((alt) => function () {
    if (!schleier.classList.contains("weg")) { zu(); return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);

  function anzeigen() {
    const n = liste.reduce((s, z) => s + (z.neu ? Math.max(1, z.n || 0) : 0), 0);
    knopf.classList.toggle("post", n > 0);
    zahl.textContent = n ? (n > 99 ? "99+" : String(n)) : "";
    knopf.setAttribute("aria-label", n ? n + " ungelesene Mitteilungen" : "Mitteilungen");
  }
  anzeigen();
  window.mitteilungenOeffnen = oeffnen;
})();
