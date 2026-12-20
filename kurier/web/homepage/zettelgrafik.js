"use strict";
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const GOLD = "#cf9d44", GOLDH = "#ecc983", EIS = "#3cc4f5", EISH = "#9fe6ff", ROT = "#e0353b", ROTH = "#ff8a8e", GRUEN = "#3ccf7a", GRAU = "#8a96a3", WEISS = "#dfe5ea";
  const ANGREIFER = ["Angreifer", 'Ein Angreifer kopiert die Wolke aus dem Internet. Er hat alle 78 Zeichen – <span class="r">aber in falscher Reihenfolge</span>. Alle Möglichkeiten durchzuprobieren dauert Billionen von Jahren.'];
  const SZENEN = [
    { titel: "Handy an Handy", unter: "Nachrichten · Fotos · Sprache · Beiträge",
      zahl: "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      quelle: "A", ziel: "E", fq: GOLD, fz: GOLD, weg: [["cA", "kA"], ["kA", "srv"], ["srv", "kE"], ["kE", "cE"]], satzBei: [2, 3, null, 4],
      saetze: [
        ["Offline", 'Auf dem <span class="g">OFFK3Y-Gerät</span> – ohne Internet – liegt deine Nachricht. Hier: ein Blatt mit 78 Zeichen.'],
        ["Zerfallen", 'Das <span class="g">Gerät</span> zerlegt das Blatt in 78 einzelne Zeichen und wirbelt sie durcheinander. Die Reihenfolge kennen nur die Geräte von dir und deinem Kontakt.'],
        ["Ins Netz", 'Dein <span class="e">Kurier</span> nimmt die Wolke per Kamera auf. Erst jetzt geht etwas ins Internet – die Ordnung bleibt offline.'],
        ["Unterwegs", 'Die Wolke reist durchs Internet. Auch der Server sieht <span class="r">nur Zeichensalat</span>.'],
        ["Ankommen", 'Der <span class="e">Kurier</span> deines Kontakts empfängt die Wolke und gibt sie an sein <span class="g">Gerät</span> weiter.'],
        ["Lesbar", 'Offline kennt das <span class="g">Gerät</span> die Reihenfolge – Zeichen für Zeichen springt an seinen Platz.'], ANGREIFER] },
    { titel: "Server an Handys", unter: "Tagescodes · Sperren · verlorene Geräte · Updates",
      zahl: "314159265358979323846264338327950288419716939937510582097494459230781640628620",
      quelle: "O", ziel: "E", fq: GRAU, fz: GOLD, weg: [["offsrv", "srv"], ["srv", "kE"], ["kE", "cE"]], satzBei: [2, 3, 4],
      saetze: [
        ["Offline-Server", 'Unser <span class="w">OFFK3Y-Server</span> ist nie im Internet. Hier entsteht zum Beispiel dein Tagescode oder eine Sperre – 78 Zeichen.'],
        ["Zerfallen", 'Er verschlüsselt sie für genau dein <span class="g">Gerät</span>: Die Zeichen zerfallen in eine Wolke.'],
        ["Ins Netz", 'Über Licht- und Mustersignale – ohne Leitung – gelangt die Wolke zum Server im Internet.'],
        ["Unterwegs", 'Der Server reicht sie an deinen <span class="e">Kurier</span> weiter. Lesen kann sie unterwegs <span class="r">niemand</span>.'],
        ["Ankommen", 'Dein <span class="e">Kurier</span> zeigt die Wolke deinem <span class="g">Gerät</span>.'],
        ["Lesbar", 'Nur dein <span class="g">Gerät</span> setzt die Zeichen richtig zusammen. Sperren und Updates prüft dazu die Unterschrift – fälschen kann sie niemand.'], ANGREIFER] },
    { titel: "Handy an Server", unter: "Probleme · verlorene Geräte · Sperren",
      zahl: "271828182845904523536028747135266249775724709369995957496696762772407663035354",
      quelle: "A", ziel: "O", fq: GOLD, fz: GRAU, weg: [["cA", "kA"], ["kA", "srv"], ["srv", "offsrv"]], satzBei: [2, 3, 4],
      saetze: [
        ["Offline", 'Dein <span class="g">OFFK3Y-Gerät</span> meldet uns etwas – zum Beispiel „Kurier verloren“. Hier: 78 Zeichen.'],
        ["Zerfallen", 'Das <span class="g">Gerät</span> verschlüsselt und unterschreibt die Meldung: Die Zeichen zerfallen in eine Wolke.'],
        ["Ins Netz", 'Dein <span class="e">Kurier</span> nimmt sie per Kamera auf und schickt sie zum Server.'],
        ["Unterwegs", 'Der Server sieht <span class="r">nur Zeichensalat</span> und gibt die Wolke weiter.'],
        ["Ankommen", 'Über Licht- und Mustersignale erreicht sie unseren <span class="w">OFFK3Y-Server</span> – ohne Leitung.'],
        ["Lesbar", 'Nur er setzt die Zeichen richtig zusammen und prüft die Unterschrift deines <span class="g">Geräts</span>.'], ANGREIFER] }
  ];

  const EN_TEXT = {
    "OFFK3Y-Server": "OFFK3Y server", "OFFLINE": "OFFLINE", "Server": "Server", "STELLT NUR ZU": "ONLY DELIVERS", "Kurier": "Courier", "APP": "APP",
    "OFFK3Y-Gerät": "OFFK3Y device", "SIEHT MIT": "WATCHING", "ANGREIFER": "ATTACKER", "INTERNET · AUCH MIT TOR DRINNEN": "INTERNET · INSIDE EVEN WITH TOR",
    "Vorige Grafik": "Previous graphic", "Nächste Grafik": "Next graphic" };
  const EN = window.SPRACHE === "en";
  const T = (x) => (EN && EN_TEXT[x]) || x;
  if (EN) {
    const ANG = ["Attacker", 'An attacker copies the cloud from the internet. He has all 78 characters – <span class="r">but in the wrong order</span>. Trying every possibility would take trillions of years.'];
    const E = [
      { titel: "Phone to phone", unter: "Messages · Photos · Voice · Posts", saetze: [
        ["Offline", 'On the <span class="g">OFFK3Y device</span> – without internet – lies your message. Here: a sheet with 78 characters.'],
        ["Falling apart", 'The <span class="g">device</span> breaks the sheet into 78 single characters and whirls them around. Only your device and your contact\'s know the order.'],
        ["Into the net", 'Your <span class="e">courier</span> picks up the cloud with its camera. Only now does anything go online – the order stays offline.'],
        ["On the way", 'The cloud travels through the internet. Even the server sees <span class="r">only scrambled characters</span>.'],
        ["Arriving", 'Your contact\'s <span class="e">courier</span> receives the cloud and passes it to their <span class="g">device</span>.'],
        ["Readable", 'Offline, the <span class="g">device</span> knows the order – character by character jumps back into place.'], ANG] },
      { titel: "Server to phones", unter: "Day codes · Blocks · Lost devices · Updates", saetze: [
        ["Offline server", 'Our <span class="w">OFFK3Y server</span> is never online. Here your day code or a block is created, for example – 78 characters.'],
        ["Falling apart", 'It encrypts them for exactly your <span class="g">device</span>: the characters fall apart into a cloud.'],
        ["Into the net", 'Via light and pattern signals – without a cable – the cloud reaches the server on the internet.'],
        ["On the way", 'The server passes it on to your <span class="e">courier</span>. <span class="r">Nobody</span> can read it on the way.'],
        ["Arriving", 'Your <span class="e">courier</span> shows the cloud to your <span class="g">device</span>.'],
        ["Readable", 'Only your <span class="g">device</span> puts the characters back in order. Blocks and updates are also checked by their signature – nobody can fake them.'], ANG] },
      { titel: "Phone to server", unter: "Problems · Lost devices · Blocks", saetze: [
        ["Offline", 'Your <span class="g">OFFK3Y device</span> reports something to us – for example "courier lost". Here: 78 characters.'],
        ["Falling apart", 'The <span class="g">device</span> encrypts and signs the report: the characters fall apart into a cloud.'],
        ["Into the net", 'Your <span class="e">courier</span> picks it up with its camera and sends it to the server.'],
        ["On the way", 'The server sees <span class="r">only scrambled characters</span> and passes the cloud on.'],
        ["Arriving", 'Via light and pattern signals it reaches our <span class="w">OFFK3Y server</span> – without a cable.'],
        ["Readable", 'Only it puts the characters back in order and checks your <span class="g">device</span>\'s signature.'], ANG] }];
    E.forEach((x, k) => Object.assign(SZENEN[k], x));
  }
  const LAGEN = {
    quer: { w: 1600, h: 980, netz: { x: 800, y: 560, r: 372 }, offsrv: { x: 800, y: 70 }, srv: { x: 800, y: 300 },
            kA: { x: 1010, y: 735 }, kE: { x: 590, y: 735 }, cA: { x: 1335, y: 790 }, cE: { x: 265, y: 790 },
            blattA: { x: 1372, y: 395 }, blattE: { x: 228, y: 395 }, blattO: { x: 300, y: 158 }, blattH: { x: 1372, y: 395 }, auge: { x: 1250, y: 142 },
            zelle: 25, schrift: 21, tel: [92, 170], fs: 1 },
    hoch: { w: 900, h: 1040, netz: { x: 450, y: 520, r: 280 }, offsrv: { x: 450, y: 46 }, offS: .5, offUnten: true, srv: { x: 450, y: 350 }, srvS: .6,
            srvLab: { dx: 150, dy: 58 }, kA: { x: 620, y: 592 }, kE: { x: 280, y: 592 }, cA: { x: 720, y: 905 }, cE: { x: 180, y: 905 },
            blattA: { x: 720, y: 900 }, blattE: { x: 180, y: 900 }, blattO: { x: 200, y: 132 }, blattH: { x: 695, y: 132 }, auge: { x: 840, y: 262 },
            augeSrv: { x: 300, y: 362 }, ring: "30%", telLab: 22, zelle: 20, schrift: 18, tel: [64, 118], fs: 1.55 }
  };
  const mk = (tag, a, el) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (el) el.appendChild(e); return e; };
  const weich = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  let FSK = 1;

  function telefon(g, x, y, w, h, farbe, art) {
    const t = mk("g", { transform: "translate(" + (x - w / 2) + " " + (y - h / 2) + ")" }, g);
    mk("rect", { x: 0, y: 0, width: w, height: h, rx: w * .16, fill: "#05080b", stroke: farbe, "stroke-opacity": .75, "stroke-width": 1.6, filter: "url(#zg-schein)" }, t);
    mk("rect", { x: 0, y: 0, width: w, height: h, rx: w * .16, fill: "#05080b", stroke: farbe, "stroke-opacity": .9, "stroke-width": 1.3 }, t);
    const i = w * .07, sw = w - 2 * i, sh = h - 2 * i * 2.6;
    mk("rect", { x: i, y: i * 2.6, width: sw, height: sh, rx: w * .07, fill: "url(#zg-glas-" + art + ")", stroke: farbe, "stroke-opacity": .18 }, t);
    if (art === "k") {
      mk("rect", { x: w / 2 - w * .12, y: i * 1.05, width: w * .24, height: i * .55, rx: i * .27, fill: farbe, opacity: .45 }, t);
      mk("rect", { x: i * 2, y: i * 4, width: sw * .55, height: 2, fill: farbe, opacity: .55 }, t);
      [[.14, .52, 0], [.28, .62, 1], [.42, .44, 0], [.56, .58, 1]].forEach(([yy, ww, r]) =>
        mk("rect", { x: r ? i + sw - sw * ww - i : i * 2, y: i * 2.6 + sh * yy, width: sw * ww, height: sh * .085, rx: sh * .04, fill: farbe, opacity: r ? .32 : .16 }, t));
    } else {
      for (let a = 1; a < 4; a++) { mk("line", { x1: i + sw * a / 4, y1: i * 2.6, x2: i + sw * a / 4, y2: i * 2.6 + sh, stroke: farbe, "stroke-opacity": .16 }, t);
        mk("line", { x1: i, y1: i * 2.6 + sh * a / 4, x2: i + sw, y2: i * 2.6 + sh * a / 4, stroke: farbe, "stroke-opacity": .16 }, t); }
      mk("circle", { cx: w / 2, cy: h - i * 1.35, r: i * .8, fill: "none", stroke: farbe, "stroke-opacity": .5 }, t);
    }
  }
  function server(g, x, y, s, farbe, aus) {
    const t = mk("g", { transform: "translate(" + x + " " + y + ") scale(" + s + ")" }, g);
    for (let k = 0; k < 3; k++) {
      const yy = -54 + k * 38;
      mk("rect", { x: -78, y: yy, width: 156, height: 30, rx: 6, fill: "#05090a", stroke: farbe, "stroke-opacity": .8, "stroke-width": 1.4 }, t);
      for (let v = 0; v < 6; v++) mk("line", { x1: -10 + v * 9, y1: yy + 9, x2: -10 + v * 9, y2: yy + 21, stroke: farbe, "stroke-opacity": .3, "stroke-width": 2 }, t);
      mk("circle", { cx: -62, cy: yy + 15, r: 3.4, fill: farbe, class: aus ? "" : "led", style: "animation-delay:" + (k * .5) + "s", opacity: aus ? .55 : 1 }, t);
      mk("circle", { cx: -50, cy: yy + 15, r: 3.4, fill: farbe, opacity: .35 }, t);
    }
  }
  function beschrift(g, x, y, oben, unten, farbe, gross) {
    gross = (gross || 21) * FSK;
    mk("text", { x, y, "text-anchor": "middle", "font-size": gross, "font-weight": 500, "letter-spacing": 1.5, fill: farbe }, g).textContent = oben;
    if (unten) mk("text", { x, y: y + gross * 1.15, "text-anchor": "middle", "font-size": 12.5 * FSK, "letter-spacing": 3.2, fill: farbe, opacity: .62,
      "font-family": "ui-monospace, Consolas, monospace" }, g).textContent = unten;
  }
  function bogen(a, b, k) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    return { d: "M" + a.x + " " + a.y + " Q" + (mx - dy * k) + " " + (my + dx * k) + " " + b.x + " " + b.y, c: { x: mx - dy * k, y: my + dx * k } };
  }
  function bahn(g, a, b, k, farbe, art) {
    const p = bogen(a, b, k);
    mk("path", { d: p.d, fill: "none", stroke: farbe, "stroke-opacity": .18, "stroke-width": 6, filter: "url(#zg-schein)" }, g);
    mk("path", { d: p.d, fill: "none", stroke: farbe, "stroke-opacity": .42, "stroke-width": 1.3 }, g);
    mk("path", { d: p.d, fill: "none", stroke: farbe, "stroke-width": art === "licht" ? 2.4 : 2, "stroke-linecap": "round", class: art || "fluss", opacity: .95 }, g);
    return p.c;
  }
  const aufBogen = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });

  let generation = 0, szene = 0;
  function bauen(box) {
    const gen = ++generation;
    const breit = box.clientWidth || 800, L = LAGEN[breit < 640 ? "hoch" : "quer"];
    FSK = L.fs;
    box.textContent = "";
    const kopf = document.createElement("div"); kopf.className = "zg-kopf"; box.appendChild(kopf);
    const links = document.createElement("button"); links.type = "button"; links.className = "zg-pfeil"; links.setAttribute("aria-label", T("Vorige Grafik")); links.textContent = "‹";
    const titel = document.createElement("div"); titel.className = "zg-titel";
    const rechts = document.createElement("button"); rechts.type = "button"; rechts.className = "zg-pfeil zg-weiter"; rechts.setAttribute("aria-label", T("Nächste Grafik")); rechts.textContent = "›";
    kopf.append(links, titel, rechts);
    const reiter = document.createElement("div"); reiter.className = "zg-reiter"; box.appendChild(reiter);
    SZENEN.forEach((sz, k) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", sz.titel); b.onclick = () => wechsel(k); reiter.appendChild(b); });

    const svg = mk("svg", { viewBox: "0 0 " + L.w + " " + L.h, role: "img", "aria-label": "78 Zeichen zerfallen offline in eine Wolke, reisen unlesbar durchs Internet und ordnen sich beim Empfänger offline wieder. Ein Angreifer bekommt nur Salat." }, box);
    svg.style.fontFamily = "system-ui, -apple-system, 'Segoe UI', sans-serif";
    const defs = mk("defs", {}, svg);
    const f = mk("filter", { id: "zg-schein", x: "-60%", y: "-60%", width: "220%", height: "220%" }, defs); mk("feGaussianBlur", { stdDeviation: 6 }, f);
    const rg = mk("radialGradient", { id: "zg-netz" }, defs);
    mk("stop", { offset: "0", "stop-color": ROT, "stop-opacity": ".09" }, rg); mk("stop", { offset: ".86", "stop-color": ROT, "stop-opacity": ".05" }, rg); mk("stop", { offset: "1", "stop-color": ROT, "stop-opacity": ".13" }, rg);
    for (const [id, c] of [["k", EIS], ["c", GOLD]]) { const lg = mk("linearGradient", { id: "zg-glas-" + id, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      mk("stop", { offset: "0", "stop-color": c, "stop-opacity": ".10" }, lg); mk("stop", { offset: ".6", "stop-color": c, "stop-opacity": ".02" }, lg); }
    const N = L.netz;
    mk("circle", { cx: N.x, cy: N.y, r: N.r, fill: "url(#zg-netz)" }, svg);
    mk("circle", { cx: N.x, cy: N.y, r: N.r, fill: "none", stroke: ROT, "stroke-opacity": .28, "stroke-width": 8, filter: "url(#zg-schein)" }, svg);
    mk("circle", { cx: N.x, cy: N.y, r: N.r, fill: "none", stroke: ROT, "stroke-opacity": .7, "stroke-width": 1.2 }, svg);
    mk("path", { id: "zg-ring", d: "M" + (N.x - N.r - 14) + " " + N.y + " A" + (N.r + 14) + " " + (N.r + 14) + " 0 0 1 " + (N.x + N.r + 14) + " " + N.y, fill: "none" }, svg);
    const tp = mk("text", { "font-size": 13 * FSK, "letter-spacing": 9, fill: ROT, opacity: .85, "font-family": "ui-monospace, Consolas, monospace" }, svg);
    mk("textPath", { href: "#zg-ring", startOffset: L.ring || "16%" }, tp).textContent = T("INTERNET · AUCH MIT TOR DRINNEN");
    const C = {};
    const merke = (a, b, c) => { C[a + "|" + b] = c; C[b + "|" + a] = c; };
    const SH = 53 * (L.srvS || .78), OH = 53 * (L.offS || .62), TL = L.telLab || 30;
    merke("srv", "kA", bahn(svg, { x: L.srv.x + 40, y: L.srv.y + SH - 2 }, { x: L.kA.x, y: L.kA.y - L.tel[1] / 2 }, -.12, EIS));
    merke("srv", "kE", bahn(svg, { x: L.srv.x - 40, y: L.srv.y + SH - 2 }, { x: L.kE.x, y: L.kE.y - L.tel[1] / 2 }, .12, EIS));
    merke("cA", "kA", bahn(svg, { x: L.cA.x - L.tel[0] * .4, y: L.cA.y - L.tel[1] * .25 }, { x: L.kA.x + L.tel[0] * .45, y: L.kA.y + L.tel[1] * .1 }, .15, GOLD, "licht"));
    merke("kE", "cE", bahn(svg, { x: L.kE.x - L.tel[0] * .45, y: L.kE.y + L.tel[1] * .1 }, { x: L.cE.x + L.tel[0] * .4, y: L.cE.y - L.tel[1] * .25 }, .15, GOLD, "licht"));
    merke("offsrv", "srv", bahn(svg, { x: L.offsrv.x, y: L.offsrv.y + (L.offUnten ? OH + 74 : 60) }, { x: L.srv.x, y: L.srv.y - SH - 8 }, 0, GRAU, "licht"));
    server(svg, L.offsrv.x, L.offsrv.y + 4, L.offS || .62, GRAU, true);
    if (L.offUnten) beschrift(svg, L.offsrv.x, L.offsrv.y + OH + 34, T("OFFK3Y-Server"), "OFFLINE", "#cfd6dd", 16);
    else beschrift(svg, L.offsrv.x + 150 * FSK, L.offsrv.y - 2, T("OFFK3Y-Server"), "OFFLINE", "#cfd6dd", 18);
    server(svg, L.srv.x, L.srv.y, L.srvS || .78, GRUEN);
    beschrift(svg, L.srv.x + (L.srvLab ? L.srvLab.dx : 118 * FSK), L.srv.y + (L.srvLab ? L.srvLab.dy : 82), T("Server"), T("STELLT NUR ZU"), "#9ff0c1", 18);
    telefon(svg, L.kA.x, L.kA.y, L.tel[0], L.tel[1], EIS, "k"); beschrift(svg, L.kA.x, L.kA.y + L.tel[1] / 2 + TL, T("Kurier"), "APP", EISH, 19);
    telefon(svg, L.kE.x, L.kE.y, L.tel[0], L.tel[1], EIS, "k"); beschrift(svg, L.kE.x, L.kE.y + L.tel[1] / 2 + TL, T("Kurier"), "APP", EISH, 19);
    telefon(svg, L.cA.x, L.cA.y, L.tel[0] * .92, L.tel[1] * .92, GOLD, "c"); beschrift(svg, L.cA.x, L.cA.y + L.tel[1] / 2 + 26, T("OFFK3Y-Gerät"), "OFFLINE", GOLDH, 18);
    telefon(svg, L.cE.x, L.cE.y, L.tel[0] * .92, L.tel[1] * .92, GOLD, "c"); beschrift(svg, L.cE.x, L.cE.y + L.tel[1] / 2 + 26, T("OFFK3Y-Gerät"), "OFFLINE", GOLDH, 18);
    const auge = (x, y, gross, text) => {
      const g = mk("g", { opacity: 0, transform: "translate(" + x + " " + y + ") scale(" + gross + ")" }, svg);
      mk("path", { d: "M-26 0 q26 -20 52 0 q-26 20 -52 0z", fill: "rgba(224,53,59,.08)", stroke: ROT, "stroke-width": 1.6, filter: "url(#zg-schein)" }, g);
      mk("path", { d: "M-26 0 q26 -20 52 0 q-26 20 -52 0z", fill: "none", stroke: ROT, "stroke-width": 1.6 }, g);
      mk("circle", { cx: 0, cy: 0, r: 6.5, fill: ROT }, g);
      mk("text", { x: 0, y: 34, "text-anchor": "middle", "font-size": 13 * FSK / gross, "letter-spacing": 2, fill: ROTH, "font-family": "ui-monospace, Consolas, monospace" }, g).textContent = text;
      return g;
    };
    const augeSrv = L.augeSrv ? auge(L.augeSrv.x, L.augeSrv.y, 1, T("SIEHT MIT")) : auge(L.srv.x - 150 * FSK, L.srv.y - 30, 1, T("SIEHT MIT"));
    const angreifer = auge(L.auge.x, L.auge.y, 1.5, T("ANGREIFER"));
    const Z = L.zelle, SP = 13, ZE = 6, PW = SP * Z + 30, PH = ZE * Z * 1.32 + 30;
    function karte(farbe) {
      const g = mk("g", { opacity: 0 }, svg);
      const a = mk("rect", { x: -PW / 2, y: -PH / 2, width: PW, height: PH, rx: 4, fill: "none", "stroke-opacity": .55, filter: "url(#zg-schein)" }, g);
      const b = mk("rect", { x: -PW / 2, y: -PH / 2, width: PW, height: PH, rx: 4, fill: "#070605", "stroke-opacity": .75, "stroke-width": 1.1 }, g);
      g.farbe = (c) => { a.setAttribute("stroke", c); b.setAttribute("stroke", c); };
      g.farbe(farbe); return g;
    }
    const kQ = karte(GOLD), kZ = karte(GOLD), kH = karte(ROT);
    const platz = (i, m) => ({ x: m.x - PW / 2 + 15 + (i % SP) * Z + Z / 2, y: m.y - PH / 2 + 15 + Math.floor(i / SP) * Z * 1.32 + Z * .98 });
    const perm = Array.from({ length: 78 }, (_, i) => i); { let s = 26011; for (let i = 77; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; } }
    const wolke = mk("g", {}, svg), kopie = mk("g", {}, svg);
    const machZeichen = (g, k) => Array.from({ length: 78 }, (_, i) => {
      const t = mk("text", { "text-anchor": "middle", "font-size": L.schrift, "font-family": "ui-monospace, Consolas, monospace", "font-weight": 600, opacity: 0 }, g);
      return { t, r: 34 + ((i * 37 + k) % 86), w: (i * 2.399 + k) % (Math.PI * 2), sp: .9 + ((i * 13) % 10) / 10 * 1.4, op: .5 + ((i * 7) % 6) * .1, dz: (i % 2 ? 1 : -1) };
    });
    const zeichen = machZeichen(wolke, 0), kopien = machZeichen(kopie, 5);
    const setz = (z, p, farbe, op) => { z.t.setAttribute("x", p.x.toFixed(1)); z.t.setAttribute("y", p.y.toFixed(1)); if (farbe) z.t.setAttribute("fill", farbe); if (op !== undefined) z.t.setAttribute("opacity", op); };
    const wolkenPunkt = (z, m, zeit, d) => { const w = z.w + z.dz * zeit * .0011 * z.sp; return { x: m.x + Math.cos(w) * z.r * d, y: m.y + Math.sin(w * 1.3) * z.r * .62 * d }; };
    const text = document.createElement("div"); text.className = "zg-text"; box.appendChild(text);
    text.innerHTML = '<div class="zg-nr"></div><p class="zg-satz"></p>';
    const P = { cA: L.cA, kA: L.kA, srv: L.srv, kE: L.kE, cE: L.cE, offsrv: L.offsrv };
    const KARTE = { A: L.blattA, E: L.blattE, O: L.blattO };
    const FARBE_HELL = { [GOLD]: GOLDH, [GRAU]: WEISS };
    let lauf = 0;
    const jetzt = () => performance.now();
    function bild(fn, ms, id) {
      return new Promise((ok) => {
        const t0 = jetzt();
        const f = () => { if (id !== lauf || gen !== generation) return ok(false); const t = Math.min(1, (jetzt() - t0) / ms); fn(t); if (t < 1) requestAnimationFrame(f); else ok(true); };
        requestAnimationFrame(f);
      });
    }
    function satz(sz, n) {
      text.querySelector(".zg-nr").innerHTML = sz.saetze.map((_, k) => '<i class="' + (k <= n ? (k === 6 ? "rot" : "an") : "") + '"></i>').join("") +
        "<span>" + String(n + 1).padStart(2, "0") + " · " + sz.saetze[n][0] + "</span>";
      const p = text.querySelector(".zg-satz"); p.classList.add("weg");
      setTimeout(() => { p.innerHTML = sz.saetze[n][1]; p.classList.remove("weg"); }, 260);
    }
    async function abspielen(k) {
      const id = ++lauf, sz = SZENEN[k];
      titel.innerHTML = "<b>" + sz.titel + "</b><small>" + sz.unter + "</small>";
      reiter.querySelectorAll("button").forEach((b, i) => b.classList.toggle("an", i === k));
      rechts.classList.remove("an");
      const Q = KARTE[sz.quelle], ZI = KARTE[sz.ziel], hq = FARBE_HELL[sz.fq], hz = FARBE_HELL[sz.fz];
      const startP = P[sz.weg[0][0]], endeP = P[sz.weg[sz.weg.length - 1][1]];
      [kQ, kZ, kH].forEach((g) => g.setAttribute("opacity", 0)); augeSrv.setAttribute("opacity", 0); angreifer.setAttribute("opacity", 0);
      kQ.farbe(sz.fq); kZ.farbe(sz.fz);
      kQ.setAttribute("transform", "translate(" + Q.x + " " + Q.y + ")"); kZ.setAttribute("transform", "translate(" + ZI.x + " " + ZI.y + ")");
      kH.setAttribute("transform", "translate(" + L.blattH.x + " " + L.blattH.y + ")");
      zeichen.forEach((z, i) => { z.t.textContent = sz.zahl[i]; setz(z, platz(i, Q), hq, 0); });
      kopien.forEach((z, i) => { z.t.textContent = sz.zahl[i]; setz(z, platz(i, L.blattH), ROTH, 0); });
      satz(sz, 0);
      if (!await bild((t) => { kQ.setAttribute("opacity", t); zeichen.forEach((z) => z.t.setAttribute("opacity", t)); }, 900, id)) return;
      if (!await bild(() => {}, 2400, id)) return;
      satz(sz, 1);
      const start = zeichen.map((z, i) => platz(i, Q)), t0 = jetzt();
      if (!await bild((t) => {
        kQ.setAttribute("opacity", 1 - Math.min(1, t * 1.6));
        zeichen.forEach((z, i) => {
          const v = Math.min(1, Math.max(0, (t * 2.4 - (i % 13) * .07 - Math.floor(i / 13) * .05))), e = weich(v), ziel = wolkenPunkt(z, startP, jetzt() - t0, 1.35);
          setz(z, { x: lerp(start[i].x, ziel.x, e), y: lerp(start[i].y, ziel.y, e) - Math.sin(e * Math.PI) * 30 }, v > .5 ? EISH : hq, lerp(1, z.op, e));
        });
      }, 2600, id)) return;
      if (!await bild(() => zeichen.forEach((z) => setz(z, wolkenPunkt(z, startP, jetzt() - t0, 1.35))), 1000, id)) return;
      for (let s = 0; s < sz.weg.length; s++) {
        const [a, b] = sz.weg[s], c = C[a + "|" + b], A0 = P[a], B0 = P[b], erst = s === 0, letzt = s === sz.weg.length - 1;
        if (sz.satzBei[s] !== null) satz(sz, sz.satzBei[s]);
        const durchSrv = b === "srv";
        if (!await bild((t) => {
          const e = weich(t), m = aufBogen(A0, c, B0, e), d = erst ? lerp(1.35, .85, e) : letzt ? lerp(.85, 1.35, e) : .85 + Math.sin(e * Math.PI) * .25;
          zeichen.forEach((z) => setz(z, wolkenPunkt(z, m, jetzt() - t0, d)));
          if (durchSrv) augeSrv.setAttribute("opacity", Math.max(0, (e - .55) * 2.2));
          if (a === "srv") augeSrv.setAttribute("opacity", Math.max(0, 1 - e * 2.2));
        }, a === "offsrv" || b === "offsrv" ? 1900 : s === 0 || letzt ? 1500 : 2100, id)) return;
        if (durchSrv && !await bild(() => zeichen.forEach((z) => setz(z, wolkenPunkt(z, L.srv, jetzt() - t0, 1.1))), 1600, id)) return;
      }
      if (!await bild(() => zeichen.forEach((z) => setz(z, wolkenPunkt(z, endeP, jetzt() - t0, 1.35))), 700, id)) return;
      satz(sz, 5);
      const von = zeichen.map(() => null);
      if (!await bild((t) => {
        kZ.setAttribute("opacity", Math.min(1, t * 3));
        zeichen.forEach((z, i) => {
          const v = Math.min(1, Math.max(0, t * 1.9 - i * .0115)), e = weich(v), ziel = platz(i, ZI), frei = wolkenPunkt(z, endeP, jetzt() - t0, 1.35);
          if (!v || !von[i]) von[i] = frei;
          setz(z, { x: lerp(von[i].x, ziel.x, e), y: lerp(von[i].y, ziel.y, e) }, v > .6 ? hz : EISH, lerp(z.op, 1, e));
        });
      }, 3400, id)) return;
      if (!await bild(() => {}, 2000, id)) return;
      satz(sz, 6);
      const t2 = jetzt();
      if (!await bild((t) => {
        angreifer.setAttribute("opacity", Math.min(1, t * 2));
        kopien.forEach((z) => setz(z, wolkenPunkt(z, L.srv, jetzt() - t2, lerp(.2, 1.1, t)), ROTH, Math.min(1, t * 1.5) * z.op));
      }, 1200, id)) return;
      if (!await bild((t) => {
        const e = weich(t), m = { x: lerp(L.srv.x, L.auge.x, e), y: lerp(L.srv.y, L.auge.y, e) - Math.sin(e * Math.PI) * 60 };
        kopien.forEach((z) => setz(z, wolkenPunkt(z, m, jetzt() - t2, lerp(1.1, .8, e))));
      }, 1800, id)) return;
      const ab = kopien.map((z) => wolkenPunkt(z, L.auge, jetzt() - t2, .8));
      if (!await bild((t) => {
        kH.setAttribute("opacity", Math.min(1, t * 3));
        kopien.forEach((z, i) => { const e = weich(Math.min(1, Math.max(0, t * 1.6 - (i % 13) * .02))), ziel = platz(perm[i], L.blattH);
          setz(z, { x: lerp(ab[i].x, ziel.x, e), y: lerp(ab[i].y, ziel.y, e) }, ROTH, lerp(z.op, 1, e)); });
      }, 2600, id)) return;
      rechts.classList.add("an");
      if (!await bild(() => {}, 5200, id)) return;
      if (!await bild((t) => { [kQ, kZ, kH, angreifer].forEach((g) => g.setAttribute("opacity", Math.min(+g.getAttribute("opacity"), 1 - t)));
        zeichen.concat(kopien).forEach((z) => z.t.setAttribute("opacity", Math.min(+z.t.getAttribute("opacity"), 1 - t))); }, 700, id)) return;
      abspielen(k);
    }
    function wechsel(k) { szene = (k + SZENEN.length) % SZENEN.length; abspielen(szene); }
    links.onclick = () => wechsel(szene - 1);
    rechts.onclick = () => wechsel(szene + 1);
    abspielen(szene);
  }
  function start(box) {
    let lage = null;
    const neu = () => {
      if (!box.offsetParent || !box.clientWidth) { if (lage) { generation++; lage = null; box.textContent = ""; } return; }
      const l = box.clientWidth < 640 ? "hoch" : "quer"; if (l !== lage) { lage = l; bauen(box); }
    };
    neu();
    const sec = box.closest(".seite") || document.body;
    new MutationObserver(neu).observe(sec, { attributes: true, attributeFilter: ["class", "hidden"] });
    let uhr = 0; window.addEventListener("resize", () => { clearTimeout(uhr); uhr = setTimeout(neu, 200); });
  }
  const los = () => document.querySelectorAll(".zg[data-zettelgrafik]").forEach(start);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", los); else los();
})();
