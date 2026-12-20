(function () {
  "use strict";
  if (!document.getElementById("nw")) return;
  const PW = 200, PH = 433;
  const KURIER = document.getElementById("nw").dataset.art === "kurier";
  const LAGEN = {
    breit: { w: 1000, h: 540, et: 15, etAbstand: .18, fs: 11.5, hub: 45, netzSchrift: 11, netz: "oben", eng: false,
      reihe: { s: .8, x: { lg: 150, lk: 385, nk: 615, ng: 850 }, y: { lg: 260, lk: 260, nk: 260, ng: 260 }, ry: { lg: 14, lk: 6, nk: -6, ng: -14 } },
      vorn: .9, hinten: { o: .55, s: .74 },
      L: { ziel: { x: 190, y: 262, s: .9 }, flieger: { x: 330, y: 272, s: .86, ry: -14 } },
      N: { ziel: { x: 810, y: 262, s: .9 }, flieger: { x: 670, y: 272, s: .86, ry: 14 } } },
    schmal: { w: 400, h: 715, et: 16, etAbstand: .1, fs: 15, hub: 30, netzSchrift: 9, netz: "rechts", eng: true,
      reihe: { s: .68, x: { lg: 100, lk: 285, nk: 285, ng: 100 }, y: { lg: 165, lk: 165, nk: 520, ng: 520 }, ry: { lg: 6, lk: -6, nk: -6, ng: 6 } },
      vorn: .74, hinten: { o: .5, s: .62 },
      L: { ziel: { x: 110, y: 168, s: .74 }, flieger: { x: 215, y: 182, s: .7, ry: -12 } },
      N: { ziel: { x: 275, y: 523, s: .74 }, flieger: { x: 170, y: 537, s: .7, ry: 12 } } }
  };
  if (KURIER) {
    LAGEN.breit = { w: 1000, h: 540, et: 15, etAbstand: .18, fs: 11.5, hub: 45, netzSchrift: 11, netz: "oben", eng: false,
      reihe: { s: .9, x: { lk: 360, nk: 640 }, y: { lk: 262, nk: 262 }, ry: { lk: 6, nk: -6 } }, vorn: .9, hinten: { o: .55, s: .74 } };
    LAGEN.schmal = { w: 400, h: 540, et: 20, etAbstand: .1, fs: 15, hub: 40, netzSchrift: 9, netz: "oben", eng: true,
      reihe: { s: .86, x: { lk: 104, nk: 296 }, y: { lk: 256, nk: 256 }, ry: { lk: 4, nk: -4 } }, vorn: .86, hinten: { o: .5, s: .62 } };
  }
  const HANDYS = [
    { id: "lg", wer: "Lizey", art: "gold", an: "Nici" },
    { id: "lk", wer: "Lizey", art: "eis", an: "Nici" },
    { id: "nk", wer: "Nici", art: "eis", an: "Lizey" },
    { id: "ng", wer: "Nici", art: "gold", an: "Lizey" }
  ];
  if (KURIER) HANDYS.splice(0, HANDYS.length, HANDYS[1], HANDYS[2]);
  const EN = window.SPRACHE === "en";
  const W = EN
    ? { geraet: "OFFK3Y device", kurier: "Courier", heute: "TODAY", nachricht: "Message", gesendet: "Sent · ", empfangen: "Received · ",
        entschluesselt: "Received · decrypted · ", codec: "Codec message", scannen: "Scan code", erkannt: "Code recognised ✓",
        anNici: "Codec message to Nici", mitKurier: "Scan with the courier", vonLizey: "Codec message from Lizey", mitGeraet: "Scan with the OFFK3Y device", srvPostfach: "MAILBOX · 1 LETTER", srvAbgeholt: "PICKED UP", srvGeloescht: "DELETED" }
    : { geraet: "OFFK3Y-Gerät", kurier: "Kurier", heute: "HEUTE", nachricht: "Nachricht", gesendet: "Gesendet · ", empfangen: "Empfangen · ",
        entschluesselt: "Empfangen · entschlüsselt · ", codec: "Codec-Nachricht", scannen: "Code scannen", erkannt: "Code erkannt ✓",
        anNici: "Codec-Nachricht an Nici", mitKurier: "Mit dem Kurier scannen", vonLizey: "Codec-Nachricht von Lizey", mitGeraet: "Mit dem OFFK3Y-Gerät scannen", srvPostfach: "POSTFACH · 1 BRIEF", srvAbgeholt: "ABGEHOLT", srvGeloescht: "GELÖSCHT" };
  const CHAT = EN ? [
    ["lk", "nk", "Hi 👋"],
    ["nk", "lk", "Hey babe 😘"]
  ] : [
    ["lk", "nk", "Hi 👋"],
    ["nk", "lk", "Na Babe 😘"]
  ];
  const GEHEIM = EN ? "Hey, here are the codes for the transfers: 1478, 8796 and 6598" : "Hey, hier die Codes für die Überweisungen: 1478, 8796 und 6598";
  const DANKE = EN ? "Thanks" : "Danke";
  const TEXTE = EN ? [
    "Lizey and Nici each have two phones: the <b>courier</b> – online – and the <b class=\"g\">OFFK3Y device</b> – always offline.",
    "In the <b>courier</b> they chat as usual.",
    "Something important? Lizey writes it on the <b class=\"g\">OFFK3Y device</b> – without any internet.",
    "The device encrypts the message and shows it as a code.",
    "Lizey’s <b>courier</b> scans the code with its camera …",
    "… and sends it as a <b>codec message</b>.",
    "On the way it is just gibberish – only Nici’s device can read it.",
    "Nici’s <b>courier</b> receives the codec message. It cannot read it.",
    "Nici’s <b class=\"g\">OFFK3Y device</b> scans the code from the courier …",
    "… and decrypts the message – offline.",
    "Nici says thanks – as usual in the <b>courier</b>.",
    "The codes were never readable on the internet. Your messages belong to you."
  ] : [
    "Lizey und Nici haben je zwei Handys: den <b>Kurier</b> – online – und das <b class=\"g\">OFFK3Y-Gerät</b> – immer offline.",
    "Im <b>Kurier</b> chatten die beiden ganz normal.",
    "Etwas Wichtiges schreibt Lizey im <b class=\"g\">OFFK3Y-Gerät</b> – ganz ohne Internet.",
    "Das Gerät verschlüsselt die Nachricht und zeigt sie als Code.",
    "Lizeys <b>Kurier</b> scannt den Code mit der Kamera …",
    "… und verschickt ihn als <b>Codec-Nachricht</b>.",
    "Unterwegs ist nur Zeichensalat – lesbar ist er nur für Nicis Gerät.",
    "Nicis <b>Kurier</b> empfängt die Codec-Nachricht. Lesen kann er sie nicht.",
    "Nicis <b class=\"g\">OFFK3Y-Gerät</b> scannt den Code vom Kurier …",
    "… und entschlüsselt die Nachricht – offline.",
    "Nici bedankt sich – ganz normal im <b>Kurier</b>.",
    "Die Codes waren nie lesbar im Internet. Deine Nachrichten gehören dir."
  ];
  const TARN = EN
    ? [["lk", "nk", "The key is under the doormat 🔑", "do you fancy pizza tonight"], ["nk", "lk", "Got it, I’ll get it at 8 😉", "ok sounds good"]]
    : [["lk", "nk", "Der Schlüssel liegt unter der Fußmatte 🔑", "hast du lust auf pizza heute abend"], ["nk", "lk", "Alles klar, ich hol ihn um 8 😉", "ok passt dann so"]];
  const TEXTE_K = EN ? [
    "Lizey and Nici chat with the <b>courier</b> – anonymous, without a phone number.",
    "Every message is encrypted on Lizey’s phone – with its own key.",
    "The server only keeps the sealed letter: gibberish, no sender, no content.",
    "Nici’s phone picks it up and decrypts it – the server deletes it at once.",
    "With the Android app even the route stays hidden – nobody sees your IP addresses.",
    "Now something secret: Lizey sends a <b>camouflaged message</b> …",
    "… Nici sees a completely harmless message.",
    "Only where Nici rubs with a finger does the real text appear.",
    "Finger off – and it is the harmless message again.",
    "Nici answers camouflaged – Lizey rubs and reads.",
    "Anyone looking at the phone only sees everyday chat. Your messages belong to you."
  ] : [
    "Lizey und Nici chatten mit dem <b>Kurier</b> – anonym, ohne Telefonnummer.",
    "Jede Nachricht wird schon auf Lizeys Handy verschlüsselt – mit einem eigenen Schlüssel.",
    "Der Server bewahrt nur den verschlossenen Brief auf: Zeichensalat, kein Absender, kein Inhalt.",
    "Nicis Handy holt ihn ab und entschlüsselt ihn – der Server löscht ihn sofort.",
    "Mit der Android-App bleibt sogar der Weg verborgen – niemand sieht eure IP-Adressen.",
    "Jetzt etwas Geheimes: Lizey schickt eine <b>Tarnnachricht</b> …",
    "… bei Nici steht eine ganz harmlose Nachricht.",
    "Nur wo Nici mit dem Finger reibt, erscheint der echte Text.",
    "Finger weg – und es ist wieder die harmlose Nachricht.",
    "Nici antwortet getarnt – Lizey reibt und liest.",
    "Wer aufs Handy schaut, sieht nur Alltag. Deine Nachrichten gehören dir."
  ];
  const HEX = "0123456789ABCDEF";
  const QR_ZEICHEN = '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/>';
  const SVG_SIGNAL = '<svg viewBox="0 0 17 11"><rect x="0" y="7" width="3" height="4" rx=".6"/><rect x="4.6" y="5" width="3" height="6" rx=".6"/><rect x="9.2" y="2.5" width="3" height="8.5" rx=".6"/><rect x="13.8" y="0" width="3" height="11" rx=".6"/></svg>';
  const SVG_WLAN = '<svg viewBox="0 0 15 11"><path d="M7.5 2.2c2.2 0 4.2.8 5.7 2.2l1.3-1.4C12.6 1.2 10.2.2 7.5.2S2.4 1.2.5 3l1.3 1.4c1.5-1.4 3.5-2.2 5.7-2.2zm0 3.4c1.3 0 2.5.5 3.4 1.3l1.3-1.4C11 4.4 9.3 3.7 7.5 3.7S4 4.4 2.8 5.5l1.3 1.4c.9-.8 2.1-1.3 3.4-1.3zm0 3.4c-.5 0-1 .2-1.3.5L7.5 11l1.3-1.5c-.3-.3-.8-.5-1.3-.5z"/></svg>';
  const SVG_FLUG = '<svg viewBox="0 0 12 12"><path d="M11.3 6.9V5.8L6.8 3.6V1.1C6.8.6 6.4.2 6 .2s-.8.4-.8.9v2.5L.7 5.8v1.1l4.5-1.3v2.6L3.8 9.2v.9L6 9.5l2.2.6v-.9L6.8 8.2V5.6z"/></svg>';
  const SVG_OHNE_NETZ = '<svg viewBox="0 0 16 16"><path d="M2 6.5a9 9 0 0 1 12 0M4.3 9a5.6 5.6 0 0 1 7.4 0M6.6 11.4a2.2 2.2 0 0 1 2.8 0M2.5 2.5l11 11"/></svg>';
  const SVG_SENDEN = '<svg viewBox="0 0 12 12"><path d="M1.5 6h8M6.5 2.5L10 6l-3.5 3.5"/></svg>';
  const SVG_QR_KNOPF = '<svg viewBox="0 0 24 24">' + QR_ZEICHEN + '</svg>';

  const feld = document.getElementById("nw-feld");
  const buehne = document.getElementById("nw-buehne");
  const netz = document.getElementById("nw-netz");
  const pakete = document.getElementById("nw-pakete");
  const schritt = document.getElementById("nw-schritt");
  const P = {};
  let L = LAGEN.breit, lageName = "", zustand = null, gen = 0, sichtbar = !window.IntersectionObserver, minute = 2;
  const STOP = {};

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function uhr() { return "14:" + String(minute).padStart(2, "0"); }
  function zufallHex(n) { let s = ""; for (let i = 0; i < n; i++) s += HEX[Math.random() * 16 | 0]; return s; }
  function regenText() { let s = ""; for (let i = 0; i < 900; i++) s += Math.random() < .3 ? " " : HEX[Math.random() * 16 | 0]; return s; }
  function markiert(t) { return t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/\b(\d{4})\b/g, '<span class="code">$1</span>'); }

  function qrSvg(saat, farbe) {
    const n = 29, rand = 2; let a = saat >>> 0;
    const zufall = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    const m = []; for (let y = 0; y < n; y++) { m.push([]); for (let x = 0; x < n; x++) m[y].push(zufall() < .48 ? 1 : 0); }
    const finder = (fx, fy) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const xx = fx + x, yy = fy + y; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
      const aussen = x === 0 || x === 6 || y === 0 || y === 6, innen = x >= 2 && x <= 4 && y >= 2 && y <= 4; m[yy][xx] = (x >= 0 && x <= 6 && y >= 0 && y <= 6 && (aussen || innen)) ? 1 : 0; } };
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    for (let i = 8; i < n - 8; i++) { m[6][i] = i % 2 === 0 ? 1 : 0; m[i][6] = i % 2 === 0 ? 1 : 0; }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) m[22 + y][22 + x] = (Math.max(Math.abs(x), Math.abs(y)) !== 1) ? 1 : 0;
    let d = ""; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += "M" + (x + rand) + " " + (y + rand) + "h1v1h-1z";
    const g = n + rand * 2;
    return '<svg viewBox="0 0 ' + g + " " + g + '" shape-rendering="crispEdges"><rect width="' + g + '" height="' + g + '" fill="#000"/><path fill="' + farbe + '" d="' + d + '"/></svg>';
  }

  function handyBauen(h) {
    const ph = el("div", "ph " + h.art); ph.id = "p-" + h.id;
    const rahmen = el("div", "rahmen");
    const schirm = el("div", "schirm"); schirm.dataset.a = "chat";
    schirm.append(el("div", "regen", regenText()));
    const statusRechts = h.art === "gold"
      ? '<span class="flug">' + SVG_FLUG + 'OFFLINE</span><span class="akku"></span>'
      : SVG_SIGNAL + SVG_WLAN + '<span class="akku"></span>';
    schirm.append(el("div", "status", '<span class="uhr">14:02</span><span class="r">' + statusRechts + "</span>"));
    const chat = el("div", "ansicht a-chat");
    const kopf = el("div", "c-kopf", '<span class="zur"></span>'); const name = el("span", "c-name sx"); name.textContent = h.an.toUpperCase(); kopf.append(name);
    const verlauf = el("div", "c-verlauf");
    const eingabe = el("div", "c-eingabe");
    const feldE = el("div", "c-feld"); const tipp = el("span"); feldE.append(tipp, el("i"));
    const senden = el("div", "c-senden" + (h.art === "gold" ? " qr-knopf" : ""), h.art === "gold" ? SVG_QR_KNOPF : SVG_SENDEN);
    eingabe.append(feldE, senden);
    chat.append(kopf, verlauf, eingabe);
    const qr = el("div", "ansicht a-qr", '<p class="qr-titel"></p><div class="qr-bild"></div><p class="qr-text"></p>');
    const kamera = el("div", "ansicht a-kamera", '<div class="k-objekt"></div><div class="k-ecken"><i></i><i></i><i></i><i></i><div class="k-linie"></div></div><span class="k-knopf"></span><p class="k-text"></p>');
    const blitz = el("div", "blitz");
    schirm.append(chat, qr, kamera, blitz);
    rahmen.append(schirm, el("i", "glas"));
    const netzZeile = h.art === "gold" ? "<em>" + SVG_OHNE_NETZ + "offline</em>" : "<em>online</em>";
    const etikett = el("div", "etikett", "<b>" + h.wer + "</b><span>" + (h.art === "gold" ? W.geraet : W.kurier) + "</span>" + netzZeile);
    ph.append(el("span", "boden"), rahmen, etikett);
    buehne.append(ph);
    P[h.id] = { el: ph, schirm, verlauf, tipp, senden, qr, kamera, blitz, art: h.art, wer: h.wer };
  }

  function grundzustand() {
    minute = 2;
    for (const h of HANDYS) {
      const p = P[h.id];
      p.verlauf.innerHTML = ""; p.verlauf.append(el("span", "c-tag", W.heute));
      p.tipp.innerHTML = '<span class="leer">' + W.nachricht + "</span>";
      p.schirm.dataset.a = "chat";
      p.el.classList.remove("tippt", "scannt", "erkannt", "wackelt");
      p.senden.classList.remove("drueck");
    }
    pakete.innerHTML = "";
  }

  function setze(id, z, dauer) {
    const e = P[id].el;
    e.style.transitionDuration = dauer === 0 ? "0s" : "";
    e.style.transform = "translate(" + (z.x - PW / 2) + "px," + (z.y - PH / 2) + "px) perspective(1200px) rotateY(" + (z.ry || 0) + "deg) scale(" + z.s + ")";
    e.style.opacity = z.o == null ? 1 : z.o;
    e.style.zIndex = z.z == null ? 2 : z.z;
    e.classList.toggle("dumpf", !!z.dumpf);
  }
  function reiheLage(id) { const r = L.reihe; return { x: r.x[id], y: r.y[id], s: r.s, ry: r.ry[id] }; }
  function hintenLage(id) { const r = L.reihe; return { x: r.x[id], y: r.y[id], s: L.hinten.s, o: L.hinten.o, z: 1, dumpf: true }; }
  function vornLage(id) { const r = L.reihe; return { x: r.x[id], y: r.y[id], s: L.vorn, z: 4 }; }
  function anker(z) { return L.netz === "oben" ? { x: z.x, y: z.y - PH * z.s / 2 } : { x: z.x + PW * z.s / 2, y: z.y }; }
  const ZUSTAENDE = {
    reihe() { for (const h of HANDYS) setze(h.id, reiheLage(h.id), this.d); netzZeigen(anker(reiheLage("lk")), anker(reiheLage("nk"))); return true; },
    paar() {
      setze("lk", vornLage("lk"), this.d); setze("nk", vornLage("nk"), this.d); setze("lg", hintenLage("lg"), this.d); setze("ng", hintenLage("ng"), this.d);
      netzZeigen(anker(vornLage("lk")), anker(vornLage("nk"))); return false;
    },
    L0() { setze("lg", Object.assign({ z: 4 }, L.L.ziel), this.d); setze("lk", Object.assign(reiheLage("lk"), { z: 3, o: .6, dumpf: true }), this.d); setze("nk", hintenLage("nk"), this.d); setze("ng", hintenLage("ng"), this.d); netzZeigen(); return false; },
    L1() { setze("lg", Object.assign({ z: 4 }, L.L.ziel), this.d); setze("lk", Object.assign({ z: 6 }, L.L.flieger), this.d); setze("nk", hintenLage("nk"), this.d); setze("ng", hintenLage("ng"), this.d); netzZeigen(); return false; },
    N0() { setze("nk", Object.assign({ z: 4 }, L.N.ziel), this.d); setze("ng", Object.assign(reiheLage("ng"), { z: 3, o: .6, dumpf: true }), this.d); setze("lk", hintenLage("lk"), this.d); setze("lg", hintenLage("lg"), this.d); netzZeigen(); return false; },
    N1() { setze("nk", Object.assign({ z: 4 }, L.N.ziel), this.d); setze("ng", Object.assign({ z: 6 }, L.N.flieger), this.d); setze("lk", hintenLage("lk"), this.d); setze("lg", hintenLage("lg"), this.d); netzZeigen(); return false; }
  };
  function stelle(name, dauer) {
    zustand = name;
    const etiketten = ZUSTAENDE[name].call({ d: dauer });
    buehne.classList.toggle("etiketten", etiketten);
  }
  function bogen(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    let nx = dy / l, ny = -dx / l;
    if (L.netz === "oben" ? ny > 0 : nx < 0) { nx = -nx; ny = -ny; }
    return { x: (a.x + b.x) / 2 + nx * L.hub, y: (a.y + b.y) / 2 + ny * L.hub };
  }
  function netzPunkte(a, b) {
    if (L.netz === "oben") { const v = (b.x - a.x) * .18; return [{ x: a.x + v, y: a.y - 8 }, { x: b.x - v, y: b.y - 8 }]; }
    return [{ x: a.x + 6, y: a.y }, { x: b.x + 6, y: b.y }];
  }
  function netzZeigen(a, b) {
    if (!a) { netz.classList.add("nw-aus"); return; }
    const [p, q] = netzPunkte(a, b), c = bogen(p, q), sx = (p.x + 2 * c.x + q.x) / 4, sy = (p.y + 2 * c.y + q.y) / 4;
    let schrift = L.netz === "oben"
      ? '<text x="' + sx + '" y="' + (sy - 12) + '" style="font-size:' + L.netzSchrift + 'px">INTERNET</text>'
      : '<text x="' + (sx + 12) + '" y="' + sy + '" transform="rotate(90 ' + (sx + 12) + " " + sy + ')" style="font-size:' + L.netzSchrift + 'px">INTERNET</text>';
    let srv = "";
    if (KURIER && L.netz === "oben") {
      const w = 30, h = 26, x = sx - w / 2, y = sy - h / 2;
      srv = '<g class="srv" id="nw-srv"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3"/>' +
        '<line x1="' + (x + 5) + '" y1="' + (y + h / 3) + '" x2="' + (x + w - 5) + '" y2="' + (y + h / 3) + '"/>' +
        '<line x1="' + (x + 5) + '" y1="' + (y + 2 * h / 3) + '" x2="' + (x + w - 5) + '" y2="' + (y + 2 * h / 3) + '"/>' +
        '<circle cx="' + (x + w - 7) + '" cy="' + (y + h / 6 + 1) + '" r="1.4"/><circle cx="' + (x + w - 7) + '" cy="' + (y + h / 2 + 1) + '" r="1.4"/></g>' +
        '<text class="srv-status" id="nw-srv-status" x="' + sx + '" y="' + (sy + h / 2 + 14) + '"></text>';
      schrift = '<text x="' + sx + '" y="' + (sy - h / 2 - 7) + '" style="font-size:' + L.netzSchrift + 'px">SERVER</text>';
    }
    netz.innerHTML = '<path d="M' + p.x + " " + p.y + "Q" + c.x + " " + c.y + " " + q.x + " " + q.y + '"/>' + srv + schrift;
    netz.classList.remove("nw-aus");
  }
  function aktuelleNetzPunkte() {
    const lage = zustand === "paar" ? vornLage : reiheLage;
    return netzPunkte(anker(lage("lk")), anker(lage("nk")));
  }

  function messen() {
    const name = feld.clientWidth < 640 ? "schmal" : "breit";
    L = LAGEN[name];
    const k = Math.min(feld.clientWidth / L.w, innerHeight * .8 / L.h);
    const links = (feld.clientWidth - L.w * k) / 2;
    buehne.style.width = L.w + "px"; buehne.style.height = L.h + "px"; buehne.style.transform = "translateX(" + links + "px) scale(" + k + ")";
    netz.setAttribute("width", L.w); netz.setAttribute("height", L.h); pakete.style.width = L.w + "px"; pakete.style.height = L.h + "px";
    buehne.style.setProperty("--et", L.et + "px"); buehne.style.setProperty("--et-abstand", L.etAbstand + "em"); buehne.style.setProperty("--fs", L.fs + "px"); buehne.classList.toggle("eng", L.eng);
    feld.style.height = (L.h * k) + "px";
    if (name !== lageName) { lageName = name; if (zustand) stelle(zustand, 0); }
    textHoehe();
  }
  function textHoehe() {
    const alt = schritt.innerHTML; let max = 0;
    schritt.style.minHeight = "0px";
    for (const t of (KURIER ? TEXTE_K : TEXTE)) { schritt.innerHTML = t; max = Math.max(max, schritt.offsetHeight); }
    schritt.innerHTML = alt; schritt.style.minHeight = max + "px";
  }

  function warte(ms, g) {
    return new Promise((ok, nein) => {
      let rest = ms, t0 = performance.now();
      function tick(t) {
        if (g !== gen) { nein(STOP); return; }
        if (sichtbar) rest -= t - t0;
        t0 = t;
        if (rest <= 0) ok(); else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  function text(i) {
    schritt.classList.add("nw-aus");
    setTimeout(() => { schritt.innerHTML = (KURIER ? TEXTE_K : TEXTE)[i]; schritt.classList.remove("nw-aus"); }, 380);
  }

  async function tippen(p, inhalt, ms, g) {
    p.tipp.textContent = ""; p.el.classList.add("tippt");
    for (const z of Array.from(inhalt)) { p.tipp.textContent += z; await warte(z === " " ? ms * 1.7 : ms, g); }
  }
  async function druecken(p, g) { p.senden.classList.add("drueck"); await warte(220, g); p.senden.classList.remove("drueck"); p.el.classList.remove("tippt"); }
  function eingabeLeeren(p) { p.tipp.innerHTML = '<span class="leer">' + W.nachricht + "</span>"; }
  function blase(p, richtung, inhalt, geheim, falsch) {
    const b = el("div", "bl " + richtung + (geheim ? " geheim" : "") + (falsch ? " tarn" : ""));
    const z = el("span", "z"); z.textContent = (richtung === "aus" ? W.gesendet : (geheim ? W.empfangen : W.entschluesselt)) + uhr(); b.append(z);
    if (geheim) b.append(el("span", "bl-kopf", '<svg viewBox="0 0 24 24">' + QR_ZEICHEN + "</svg><span>" + W.codec + "</span>"));
    else if (falsch) {
      const h = el("span", "tarn-huelle"), f = el("span", "t-falsch"), e = el("span", "t-echt");
      f.textContent = falsch; e.textContent = inhalt; h.append(f, e); b.append(h, el("i", "t-licht"));
    }
    else { const t = el("span", "t"); t.innerHTML = markiert(inhalt); b.append(t); }
    p.verlauf.append(b);
    while (p.verlauf.children.length > 9) p.verlauf.children[1].remove();
    return b;
  }
  function flug(a, b, art, dauer, g) {
    return new Promise((ok, nein) => {
      const d = el("div", "paket " + art);
      if (art === "code") d.innerHTML = '<svg viewBox="0 0 24 24">' + QR_ZEICHEN + '</svg><span></span>';
      d.style.transform = "translate(" + a.x + "px," + a.y + "px) translate(-50%,-50%)";
      pakete.append(d);
      const c = bogen(a, b), feld2 = d.querySelector("span");
      let t = 0, t0 = performance.now(), hexUhr = 0;
      function tick(jetzt) {
        if (g !== gen) { d.remove(); nein(STOP); return; }
        const dt = jetzt - t0; t0 = jetzt; if (sichtbar) { t += dt; hexUhr += dt; }
        const u = Math.min(1, t / dauer), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, ie = 1 - e;
        const x = ie * ie * a.x + 2 * ie * e * c.x + e * e * b.x, y = ie * ie * a.y + 2 * ie * e * c.y + e * e * b.y;
        const xx = art === "code" ? Math.min(x, L.w - d.offsetWidth / 2 - 4) : x;
        d.style.transform = "translate(" + xx + "px," + y + "px) translate(-50%,-50%)";
        if (feld2 && hexUhr > 70) { hexUhr = 0; feld2.textContent = L.eng ? zufallHex(4) + " " + zufallHex(4) : zufallHex(4) + " " + zufallHex(4) + " " + zufallHex(4); }
        if (u < 1) requestAnimationFrame(tick); else { d.remove(); ok(); }
      }
      requestAnimationFrame(tick);
    });
  }
  const SVG_SCHLOSS = '<svg viewBox="0 0 12 12"><rect x="2" y="5.2" width="8" height="5.8" rx="1"/><path d="M3.9 5.2V3.6a2.1 2.1 0 0 1 4.2 0v1.6"/></svg>';
  function srvZeigen(an, text) {
    const g = document.getElementById("nw-srv"), t = document.getElementById("nw-srv-status");
    if (g) g.classList.toggle("an", !!an);
    if (t) { if (text != null) t.textContent = text; t.classList.toggle("an", !!text); }
  }
  function briefFlug(a, b, g, beimServer, haltMs) {
    return new Promise((ok, nein) => {
      const d = el("div", "paket brief", SVG_SCHLOSS + "<span></span>");
      const feld2 = d.querySelector("span");
      d.style.transform = "translate(" + a.x + "px," + a.y + "px) translate(-50%,-50%)";
      pakete.append(d);
      const c = bogen(a, b);
      let t = 0, t0 = performance.now(), hexUhr = 0, phase = 0, halt = 0;
      const DAUER = 1500, HALT = haltMs || 1400;
      function lage(u) { const ie = 1 - u; return { x: ie * ie * a.x + 2 * ie * u * c.x + u * u * b.x, y: ie * ie * a.y + 2 * ie * u * c.y + u * u * b.y }; }
      function tick(jetzt) {
        if (g !== gen) { d.remove(); srvZeigen(false, ""); nein(STOP); return; }
        const dt = jetzt - t0; t0 = jetzt; if (!sichtbar) { requestAnimationFrame(tick); return; }
        hexUhr += dt;
        if (hexUhr > 80) { hexUhr = 0; feld2.textContent = zufallHex(4) + " " + zufallHex(4); }
        if (phase === 1) {
          halt += dt;
          if (halt >= HALT) { phase = 2; srvZeigen(true, W.srvAbgeholt); }
          requestAnimationFrame(tick); return;
        }
        t += dt;
        let u = Math.min(1, t / DAUER);
        if (phase === 0 && u >= .5) { u = .5; phase = 1; srvZeigen(true, W.srvPostfach); if (beimServer) beimServer(); }
        const pz = lage(u);
        d.style.transform = "translate(" + pz.x + "px," + pz.y + "px) translate(-50%,-50%)";
        if (u < 1) requestAnimationFrame(tick);
        else { d.remove(); setTimeout(() => srvZeigen(false, W.srvGeloescht), 150); setTimeout(() => srvZeigen(false, ""), 2600); ok(); }
      }
      requestAnimationFrame(tick);
    });
  }
  function codeZeigen(p, titel, hinweis, saat) {
    p.qr.querySelector(".qr-titel").textContent = titel;
    p.qr.querySelector(".qr-text").textContent = hinweis;
    p.qr.querySelector(".qr-bild").innerHTML = qrSvg(saat, p.art === "gold" ? "var(--qr-gold)" : "var(--qr-eis)");
    p.schirm.dataset.a = "qr";
  }
  function kameraAuf(p, ziel, saat) {
    const o = p.kamera.querySelector(".k-objekt");
    o.className = "k-objekt " + ziel.art;
    o.innerHTML = qrSvg(saat, ziel.art === "gold" ? "var(--qr-gold)" : "var(--qr-eis)");
    p.kamera.querySelector(".k-text").textContent = W.scannen;
    p.el.classList.remove("erkannt"); p.el.classList.add("wackelt");
    p.schirm.dataset.a = "kamera";
  }
  async function scannen(p, ziel, g) {
    p.el.classList.add("scannt"); await warte(2000, g);
    p.el.classList.remove("scannt", "wackelt"); p.el.classList.add("erkannt");
    p.kamera.querySelector(".k-text").textContent = W.erkannt;
    for (const x of [p, ziel]) { x.blitz.classList.remove("an"); void x.blitz.offsetWidth; x.blitz.classList.add("an"); }
    await warte(900, g);
  }
  async function reiben(b, g, dauer) {
    const h = b.querySelector(".tarn-huelle"), f = el("i", "finger"); b.append(f);
    const breit = h.offsetWidth, hoch = h.offsetHeight, lh = parseFloat(getComputedStyle(h).lineHeight) || hoch;
    const zeilen = Math.max(1, Math.round(hoch / lh));
    const setz = (x, y, r) => { b.style.setProperty("--fx", x + "px"); b.style.setProperty("--fy", y + "px"); if (r) b.style.setProperty("--fr", r); f.style.left = (h.offsetLeft + x) + "px"; f.style.top = (h.offsetTop + y) + "px"; };
    setz(0, hoch / zeilen / 2, "1.6em"); f.classList.add("an"); b.classList.add("reibt");
    const schritte = Math.max(10, Math.round(dauer / 30));
    for (let i = 0; i <= schritte; i++) {
      const u = i / schritte * zeilen, z = Math.min(zeilen - 1, Math.floor(u)), v = Math.min(1, u - z);
      setz((z % 2 ? 1 - v : v) * breit, (z + .5) * hoch / zeilen); await warte(30, g);
    }
    for (let i = 1; i <= 14; i++) { setz(breit / 2, hoch / 2, (1.6 + i * .5) + "em"); await warte(30, g); }
    await warte(1500, g);
    b.classList.remove("reibt"); f.classList.remove("an"); setTimeout(() => f.remove(), 400);
  }
  async function entschluesseln(span, klar, g) {
    const z = Array.from(klar), schritte = 32;
    for (let s = 0; s <= schritte; s++) {
      span.textContent = z.map((c, i) => (c === " " || i / z.length < s / schritte) ? c : HEX[Math.random() * 16 | 0]).join("");
      await warte(45, g);
    }
    span.innerHTML = markiert(klar);
  }

  async function film(g) {
    grundzustand(); stelle("reihe", 0); text(0);
    await warte(4200, g);
    stelle("paar"); text(1); await warte(1400, g);
    for (const [von, an, inhalt] of CHAT) {
      const p = P[von], q = P[an];
      await tippen(p, inhalt, 70, g); await warte(250, g); await druecken(p, g);
      eingabeLeeren(p); blase(p, "aus", inhalt);
      const [s, e] = aktuelleNetzPunkte(); await flug(von === "lk" ? s : e, von === "lk" ? e : s, "punkt", 750, g);
      blase(q, "ein", inhalt); await warte(900, g);
    }
    await warte(800, g);
    stelle("reihe"); await warte(1500, g);
    minute = 4; stelle("L0"); text(2); await warte(1400, g);
    await tippen(P.lg, GEHEIM, 42, g); await warte(350, g); await druecken(P.lg, g);
    codeZeigen(P.lg, W.anNici, W.mitKurier, 2611); text(3); await warte(2200, g);
    kameraAuf(P.lk, P.lg, 2611); stelle("L1"); text(4); await warte(1500, g);
    await scannen(P.lk, P.lg, g);
    eingabeLeeren(P.lg); P.lg.schirm.dataset.a = "chat"; blase(P.lg, "aus", GEHEIM);
    P.lk.schirm.dataset.a = "chat"; blase(P.lk, "aus", "", true); text(5); await warte(2600, g);
    stelle("reihe"); text(6); await warte(1500, g);
    const [s, e] = aktuelleNetzPunkte(); await flug(s, e, "code", 2600, g);
    const angekommen = blase(P.nk, "ein", "", true); text(7); await warte(2600, g);
    stelle("N0"); await warte(1500, g);
    angekommen.append(el("span", "tipp")); await warte(600, g);
    codeZeigen(P.nk, W.vonLizey, W.mitGeraet, 9137); await warte(1900, g);
    kameraAuf(P.ng, P.nk, 9137); stelle("N1"); text(8); await warte(1500, g);
    await scannen(P.ng, P.nk, g);
    P.ng.schirm.dataset.a = "chat"; P.nk.schirm.dataset.a = "chat";
    const b = blase(P.ng, "ein", GEHEIM); text(9);
    await entschluesseln(b.querySelector(".t"), GEHEIM, g); await warte(3200, g);
    stelle("reihe"); await warte(1600, g);
    minute = 6; text(10);
    await tippen(P.nk, DANKE, 90, g); await warte(250, g); await druecken(P.nk, g);
    eingabeLeeren(P.nk); blase(P.nk, "aus", DANKE);
    { const [s2, e2] = aktuelleNetzPunkte(); await flug(e2, s2, "punkt", 900, g); }
    blase(P.lk, "ein", DANKE); await warte(2200, g);
    text(11); await warte(6000, g);
  }
  async function filmKurier(g) {
    grundzustand(); stelle("reihe", 0); text(0);
    await warte(4500, g);
    const senden = async (von, an, inhalt, falsch, beimServer, haltMs, tempo) => {
      const p = P[von], q = P[an];
      await tippen(p, inhalt, tempo || (falsch ? 55 : 70), g); await warte(250, g); await druecken(p, g);
      eingabeLeeren(p); blase(p, "aus", inhalt, false, falsch);
      const [s, e] = aktuelleNetzPunkte(); await briefFlug(von === "lk" ? s : e, von === "lk" ? e : s, g, beimServer, haltMs);
      return blase(q, "ein", inhalt, false, falsch);
    };
    for (const [i, [von, an, inhalt]] of CHAT.entries()) {
      if (i === 0) { text(1); await warte(3200, g); await senden(von, an, inhalt, false, () => text(2), 6500); text(3); await warte(5500, g); continue; }
      if (i === 1) text(4);
      await senden(von, an, inhalt); await warte(900, g);
    }
    await warte(1600, g);
    minute = 4; text(5);
    const t1 = await senden(TARN[0][0], TARN[0][1], TARN[0][2], TARN[0][3]); text(6); await warte(3200, g);
    text(7); await reiben(t1, g, 2400); text(8); await warte(3000, g);
    minute = 5; text(9);
    const t2 = await senden(TARN[1][0], TARN[1][1], TARN[1][2], TARN[1][3], null, 600, 35); await warte(700, g);
    await reiben(t2, g, 1800); await warte(800, g);
    text(10); await warte(5500, g);
  }
  async function schleife() {
    const g = ++gen;
    buehne.classList.remove("ausblenden");
    try { for (;;) { await (KURIER ? filmKurier(g) : film(g)); buehne.classList.add("ausblenden"); await warte(700, g); buehne.classList.remove("ausblenden"); } } catch (x) { if (x !== STOP) throw x; }
  }

  HANDYS.forEach(handyBauen);
  messen();
  addEventListener("resize", messen);
  if (window.ResizeObserver) new ResizeObserver(messen).observe(feld);
  if (window.IntersectionObserver) new IntersectionObserver((es) => { sichtbar = es[0].isIntersecting; }, { threshold: .25 }).observe(feld);
  const neu = document.getElementById("nw-neu"); if (neu) neu.onclick = schleife;
  schleife();
})();
