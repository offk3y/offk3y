(function () {
  "use strict";
  const ZIELE = [
    "#s-haupt .kopf-zeile .kopf-titel h1",
    ".kopf-zeile .kopf-rest",
    "#verl-kopf-block > h2.seiten-titel",
    "#t-oeff > h2.seiten-titel",
    "#kon-titel > span:first-child",
    "#s-menue .menue-kopf h1",
    "#s-menue > h2",
    ".mein-kopf h2",
    "#verl-detail .verl-kopf #verl-name",
    "#verl-liste .chat-zeile .chat-text > b",
    "#verl-liste .verl-kon-titel",
    "#oeff-blatt-titel",
    "#chat-blatt-titel",
    "#gruppe-blatt-titel",
    "#oeffr-liste .oeff-kopf > b",
    "#kontaktliste.kacheln .kon-zeile .kon-name",
    "#kf-box .kf-name",
    "#s-menue #m-name",
    "#mein-voll #mein-voll-name", "#setup-s0 > h2", "#setup-s1 > h2", "#kipp-titel", "#setup-vorrat > h2", "#setup-muster > h2", "#setup-kurz > h2", "#setup-zu > h2", "#s-ende > h1", "#s-geloescht > h1", "#s-install > h1", "#verl-liste .verl-name > .vn-text", "#oeffr-liste .oeffr-kopf > b", "#om-fenster .om-name",
  ];
  const SEL = ZIELE.join(", ");
  const DOPPEL = "#pm-bereich .pb-titel, #verl-kopf-block > h2.seiten-titel, #t-oeff > h2.seiten-titel, #kon-titel > span:first-child, #s-menue .menue-kopf h1, #s-menue.m8 > h2, #s-menue.m8 #m-technik > h2, #setup-s0 > h2, #setup-s1 > h2, #kipp-titel, #setup-vorrat > h2, #setup-muster > h2, #setup-kurz > h2, #setup-zu > h2, #s-ende > h1, #s-geloescht > h1, #s-install > h1";
  const SVGNS = "http://www.w3.org/2000/svg";
  let teiler = null;
  function zeichenVon(t) {
    try { if (!teiler && window.Intl && Intl.Segmenter) teiler = new Intl.Segmenter("de", { granularity: "grapheme" }); } catch (x) { teiler = null; }
    return teiler ? Array.from(teiler.segment(t), (x) => x.segment) : Array.from(t);
  }

  const P = (b, d) => ({ b, d });
  const PKT = (x, y) => "M" + (x - 0.2) + " " + y + "h0.4";
  const ZEICHEN = {
    A: P(9, "M0 10L4.5 0L9 10"),
    B: P(9.5, "M0 0H6.5A2.5 2.5 0 0 1 6.5 5M1.2 5H7A2.5 2.5 0 0 1 7 10H0"),
    C: P(10, "M10 0H5A5 5 0 0 0 5 10H10"),
    D: P(10, "M0 0H5A5 5 0 0 1 5 10H0"),
    E: P(9, "M0 0H9M0 5H8M0 10H9"),
    F: P(9, "M0 0H9M9 4.7H0V10"),
    G: P(10, "M6.71 0.3A5 5 0 1 0 10 5H5.2"),
    H: P(8, "M0 0V10M8 0V10M0 5H8"),
    I: P(0.4, "M0.2 0V10M0 -2.2h0.4"),
    J: P(5, "M5 0V7.5A2.5 2.5 0 0 1 0 7.5V5.5"),
    K: P(9.6, "M0 0V10M8.6 0L4.8 4.9L9.6 10"),
    L: P(9, "M0 0V10H9"),
    M: P(10, "M0 10V0L5 5.5L10 0V10"),
    N: P(9, "M0 10V0L9 10V0"),
    O: P(10, "M0 5A5 5 0 1 0 10 5A5 5 0 1 0 0 5"),
    P: P(9.5, "M0 0H7A2.5 2.5 0 0 1 7 5H0V10"),
    Q: P(10, "M5 0A5 5 0 1 0 10 5M5.5 4L9.8 9.6"),
    R: P(9.5, "M0 0H7A2.5 2.5 0 0 1 7 5H0M4.4 5L8.2 10"),
    S: P(9.5, "M9.5 0H2.5A2.5 2.5 0 0 0 2.5 5H7A2.5 2.5 0 0 1 7 10H0"),
    T: P(9.5, "M0 0H9.5M4.75 4.6V10"),
    U: P(10, "M0 0V5A5 5 0 0 0 10 5V0"),
    V: P(10, "M0 0L5 10L10 0"),
    W: P(10, "M0 0V10L5 4.5L10 10V0"),
    X: P(9.5, "M0 0L9.5 10M9.5 0L0 10"),
    Y: P(9.5, "M0 0L4.75 5L9.5 0M4.75 5V10"),
    Z: P(9.5, "M0 0H9.5L4.75 5M0 10H9.5"),
    "0": P(8, "M4 0A4 5 0 1 1 4 10A4 5 0 1 1 4 0"),
    "1": P(3, "M0 2L3 0V10"),
    "2": P(9, "M0 0H6.5A2.5 2.5 0 0 1 6.5 5H2.5A2.5 2.5 0 0 0 0 7.5V10H9"),
    "3": P(8.5, "M0 0H8.5M0 10H8.5M3.4 5H8.2M8.2 2.7V7.6"),
    "4": P(9, "M0 0V6.5H9M7 3V10"),
    "5": P(9, "M9 0H0V4.5H6.25A2.75 2.75 0 0 1 6.25 10H0"),
    "6": P(9, "M8.5 0H4.5A4.5 4.5 0 0 0 0 4.5V7.5A2.5 2.5 0 0 0 2.5 10H6.5A2.5 2.5 0 0 0 6.5 5H0"),
    "7": P(9, "M0 0H9L4 10"),
    "8": P(9, "M2.5 0H6.5A2.5 2.5 0 0 1 6.5 5H2.5A2.5 2.5 0 0 1 2.5 0M2.5 5H6.5A2.5 2.5 0 0 1 6.5 10H2.5A2.5 2.5 0 0 1 2.5 5"),
    "9": P(9, "M0.5 10H4.5A4.5 4.5 0 0 0 9 5.5V2.5A2.5 2.5 0 0 0 6.5 0H2.5A2.5 2.5 0 0 0 2.5 5H9"),
    "-": P(4, "M0 5H4"),
    ".": P(0.2, PKT(0.1, 10)),
    "·": P(0.2, PKT(0.1, 5)),
    "/": P(5, "M0 10L5 0")
  };
  ZEICHEN["Ä"] = P(9, ZEICHEN.A.d + PKT(3, -2.2) + PKT(6, -2.2));
  ZEICHEN["Ö"] = P(10, ZEICHEN.O.d + PKT(3.5, -2.2) + PKT(6.5, -2.2));
  ZEICHEN["Ü"] = P(10, ZEICHEN.U.d + PKT(3.5, -2.2) + PKT(6.5, -2.2));

  const istBild = (n) => n.nodeType === 1 && n.classList.contains("sx-bild");
  const frei = (n) => n.nodeType === 1 && n.classList.contains("sx-frei");
  function textVon(el) {
    let t = "";
    for (const n of el.childNodes) if (!istBild(n) && !frei(n)) t += n.textContent;
    return t;
  }
  const norm = (t) => { let s = String(t).replace(/\s+/g, " ").trim(); try { s = s.normalize("NFC"); } catch (x) {   } return s; };

  function lauf(zeichen, luecke, doppel) {
    const svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "sx-lauf");
    svg.setAttribute("preserveAspectRatio", "none");
    let x = 0;
    zeichen.forEach((z, i) => {
      const g = ZEICHEN[z];
      if (i) x += luecke;
      const p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", g.d);
      if (x) p.setAttribute("transform", "translate(" + x.toFixed(3) + " 0)");
      p.setAttribute("vector-effect", "non-scaling-stroke");
      svg.appendChild(p);
      x += g.b;
    });
    if (doppel) {
      const dicke = Array.prototype.slice.call(svg.children);
      for (const p of dicke) {
        p.setAttribute("class", "sx-aussen");
        const q = p.cloneNode(false); q.setAttribute("class", "sx-innen"); q.setAttribute("aria-hidden", "true");
        p.__innen = q; svg.appendChild(q);
      }
    }
    const b = Math.max(x, 0.2);
    svg.setAttribute("viewBox", "0 -3.5 " + b.toFixed(3) + " 13.5");
    svg.style.width = "calc(var(--sx-h, 20px) * " + (b / 10).toFixed(4) + ")";
    return svg;
  }

  function zeichnen(el) {
    const roh = textVon(el), t = norm(roh);
    const alt = Array.prototype.find.call(el.childNodes, istBild);
    const kinder = Array.prototype.filter.call(el.childNodes, (n) => !frei(n)), erstes = kinder[0];
    const sauber = alt && kinder.length === 2 && erstes && erstes.nodeType === 1 && erstes.classList.contains("sx-text") && alt.dataset.t === t
      && el.classList.contains("sx-doppel") === el.matches(DOPPEL);
    if (sauber) return;
    let huelle = erstes && erstes.nodeType === 1 && erstes.classList.contains("sx-text") ? erstes : null;
    for (const n of Array.prototype.slice.call(el.childNodes)) {
      if (n === huelle || istBild(n) || frei(n)) continue;
      if (!huelle) { huelle = document.createElement("span"); huelle.className = "sx-text"; el.insertBefore(huelle, el.firstChild); }
      huelle.appendChild(n);
    }
    if (!huelle) { huelle = document.createElement("span"); huelle.className = "sx-text"; el.insertBefore(huelle, el.firstChild); }
    const bild = alt || document.createElement("span");
    bild.className = "sx-bild"; bild.setAttribute("aria-hidden", "true");
    while (bild.firstChild) bild.removeChild(bild.firstChild);
    bild.dataset.t = t;
    const doppel = el.matches(DOPPEL);
    el.classList.toggle("sx-doppel", doppel);
    const gross = t.toLocaleUpperCase("de-DE");
    const a = parseFloat(getComputedStyle(el).getPropertyValue("--sx-a"));
    const luecke = 7.2 * (isFinite(a) ? a : 0.45);
    gross.split(" ").forEach((wort, wi, alle) => {
      if (!wort) return;
      const w = document.createElement("span"); w.className = "sx-wort";
      let folge = [];
      const teile = [];
      const weg = () => { if (folge.length) { teile.push(lauf(folge, luecke, doppel)); folge = []; } };
      for (const z of zeichenVon(wort)) {
        if (ZEICHEN[z]) { folge.push(z); continue; }
        weg();
        const zz = /\p{Extended_Pictographic}/u.test(z) && !z.includes("\uFE0F") && Array.from(z).length === 1 ? z + "\uFE0F" : z;
        const e = document.createElement("span"); e.className = "sx-ersatz"; e.dataset.z = zz;
        teile.push(e);
      }
      weg();
      teile.forEach((teil, i) => { if (i < teile.length - 1) teil.classList.add("sx-abstand"); w.appendChild(teil); });
      if (wi < alle.length - 1) w.classList.add("sx-wortende");
      bild.appendChild(w);
    });
    if (!alt) el.appendChild(bild);
    el.classList.add("sx-an");
  }

  const offen = new Set();
  let uhr = 0;
  function vormerken(el) { if (el) offen.add(el); if (!uhr) uhr = setTimeout(abarbeiten, 16); }
  function abarbeiten() {
    uhr = 0;
    const liste = Array.from(offen); offen.clear();
    for (const el of liste) { try { if (el.isConnected) zeichnen(el); } catch (x) {   } }
  }
  function alle() { for (const el of document.querySelectorAll(SEL)) vormerken(el); }
  function zielVon(n) {
    const el = n && (n.nodeType === 1 ? n : n.parentElement);
    if (!el || !el.closest) return null;
    if (el.closest(".sx-bild")) return null;
    return el.closest(SEL);
  }
  function start() {
    alle();
    if (!window.MutationObserver) return;
    new MutationObserver((liste) => {
      for (const m of liste) {
        const z = zielVon(m.target);
        if (z) vormerken(z);
        else if (m.type === "childList") for (const n of m.addedNodes) if (n.nodeType === 1 && n.querySelectorAll) {
          if (n.matches && n.matches(SEL)) vormerken(n);
          for (const e of n.querySelectorAll(SEL)) vormerken(e);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function jetzt(wurzel) {
    if (!wurzel) return;
    const liste = wurzel.matches && wurzel.matches(SEL) ? [wurzel] : [];
    for (const el of wurzel.querySelectorAll(SEL)) liste.push(el);
    for (const el of liste) { try { zeichnen(el); offen.delete(el); } catch (x) {   } }
  }
  window.strichschrift = { neu: alle, zeichen: ZEICHEN, jetzt };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
