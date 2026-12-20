(function () {
  "use strict";
  const T = (s) => { try { return window.uebersetzen ? window.uebersetzen(s) : s; } catch (x) { return s; } };
  const SYM = {
    konto: '<svg viewBox="0 0 48 48"><circle cx="24" cy="16" r="7"/><path d="M11 39c1.6-8 6.6-12 13-12s11.4 4 13 12"/><path d="M8 8l32 32"/></svg>',
    schloss: '<svg viewBox="0 0 48 48"><path d="M15 21v-6a9 9 0 0 1 18 0v6"/><rect x="11" y="21" width="26" height="20" rx="1"/><path d="M24 29v5"/></svg>',
    tarn: '<svg viewBox="0 0 48 48"><path d="M5 24c5-8 12-12 19-12s14 4 19 12c-5 8-12 12-19 12S10 32 5 24z"/><circle cx="24" cy="24" r="5"/><path d="M9 40L39 8"/></svg>',
    schild: '<svg viewBox="0 0 48 48"><path d="M24 5l15 6v11c0 10-6.5 17-15 21C15.5 39 9 32 9 22V11z"/><path d="M17 24l5 5 9-10"/></svg>'
  };
  const FOLIEN = [
    { s: "konto", t: "OFFK3Y verrät nichts", p: window.NotizenApp
      ? "Keine Telefonnummer, keine E-Mail, kein Konto. Nicht, was du schreibst. Nicht, wer mit wem schreibt. Nicht, von wo nach wo. Der Server sieht nur verschlüsselte Briefe an anonyme Postfächer und löscht sie, sobald sie abgeholt sind."
      : "Keine Telefonnummer, keine E-Mail, kein Konto. Nicht, was du schreibst. Nicht, wer mit wem schreibt – und mit Orbot nicht einmal, von wo nach wo. Der Server sieht nur verschlüsselte Briefe an anonyme Postfächer und löscht sie, sobald sie abgeholt sind." },
    { s: "tarn", t: "Alles getarnt", p: "Getarnte Text-, Sprach- und Bildnachrichten. Dazu geheime App-Zugänge (Kurz-Code und Notiz-Tarnung), mit denen nur du die App öffnest." },
    { s: "schild", t: "Volle Kontrolle über deinen Kontakt", p: "Niemand kann ihn ohne deine Zustimmung weitergeben, niemand kann dir ohne deine Zustimmung schreiben. Du entscheidest, wer dich erreicht." },
    { s: "schloss", t: "Niemand kann mitlesen", p: "Alles ist Ende-zu-Ende verschlüsselt. Fotos verlieren vor dem Senden Aufnahmeort und alle Fotodaten und lassen sich nicht herunterladen.", nach: "Und vieles mehr …" },
  ];
  const SALAT = "ABCDEF0123456789#$%&*+=?@KXZ";
  const zufall = () => SALAT[(Math.random() * SALAT.length) | 0];

  const wk = document.createElement("div"); wk.id = "wk"; wk.className = "weg"; wk.setAttribute("role", "dialog"); wk.setAttribute("aria-modal", "true");
  wk.innerHTML =
    '<h2 class="wk-titel">Willkommen</h2>' +
    '<div class="wk-flaeche"><canvas aria-hidden="true"></canvas><div class="wk-sym" aria-hidden="true"></div><p class="wk-vorlesen" aria-live="polite"></p>' +
      '<div class="wk-name weg">' +
        '<label class="wk-frage" for="wk-name">Wie sollen dich deine Kontakte sehen?</label>' +
        '<input id="wk-name" type="text" maxlength="48" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Dein Name">' +
        '<p class="wk-klein">Du kannst ihn später jederzeit ändern.</p>' +
        '<label class="wk-frage" for="wk-wort">Dein Support-Wort</label>' +
        '<p class="wk-klein wk-warn">Aus Sicherheitsgründen nötig: Geht dein Handy verloren oder wird es geklaut, nennst du uns dieses Wort – so finden wir deinen Zugang und können ihn sperren. Merk es dir gut oder schreib es dir auf. Vergisst du dein Support-Wort, können wir deine Daten bei einem Diebstahl oder Verlust nicht schützen.</p>' +
        '<input id="wk-wort" type="text" maxlength="60" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="z. B. Blauer Fischkutter">' +
        '<button id="wk-los" type="button" disabled>Los geht’s</button>' +
      "</div></div>" +
    '<button class="wk-spring" type="button">Überspringen</button>' +
    '<div class="wk-unten"><div class="wk-punkte">' + FOLIEN.map(() => "<i></i>").join("") + '<i></i></div><p class="wk-tipp">Antippen oder wischen</p></div>';
  document.body.appendChild(wk);
  const fl = wk.querySelector(".wk-flaeche"), cv = fl.querySelector("canvas"), symEl = fl.querySelector(".wk-sym"), vorlesen = fl.querySelector(".wk-vorlesen");
  const wortFeld = wk.querySelector("#wk-wort");
  const nameBox = fl.querySelector(".wk-name"), feld = wk.querySelector("#wk-name"), los = wk.querySelector("#wk-los"), tipp = wk.querySelector(".wk-tipp"), spring = wk.querySelector(".wk-spring");
  nameBox.addEventListener("focusin", (e) => {
    wk.classList.add("tippt");
    const f = e.target; setTimeout(() => { try { f.scrollIntoView({ block: "center" }); } catch (x) {   } }, 300);
  });
  nameBox.addEventListener("focusout", () => { setTimeout(() => { if (!nameBox.contains(document.activeElement)) wk.classList.remove("tippt"); }, 150); });
  let schritt = 0, sperre = false, laeuft = false;
  const st = { wand: [], ziele: [], weg: [], symAb: 0 };

  function messen() {
    const W = fl.clientWidth, H = fl.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = "center"; g.textBaseline = "middle";
    const cw = Math.max(8.6, Math.min(10.5, W / 40)), ch = Math.round(cw * 1.6), cols = Math.floor(W / cw), rows = Math.floor(H / ch);
    Object.assign(st, { g, W, H, cw, ch, cols, rows, ox: (W - cols * cw) / 2, oy: (H - rows * ch) / 2, fs: cw * 1.33 });
    st.mono = getComputedStyle(document.documentElement).getPropertyValue("--mono").trim() || "ui-monospace, Menlo, Consolas, monospace";
    st.wand = []; for (let i = 0; i < cols * rows; i++) st.wand.push({ z: zufall(), a: .07 + Math.random() * .07 });
  }
  function zeichnen(t) {
    if (!laeuft) return;
    const { g, W, H, cw, ch, cols, ox, oy, fs, mono } = st;
    st.hell = Math.min(1, Math.max(0, (t - (st.ab || t)) / 700));
    g.clearRect(0, 0, W, H);
    const besetzt = new Set();
    for (const z of st.ziele) for (const k of z.zellen) besetzt.add(k);
    for (const z of st.weg) for (const k of z.zellen) besetzt.add(k);
    g.font = "400 " + fs.toFixed(1) + "px " + mono; g.shadowBlur = 0;
    for (let i = 0; i < st.wand.length; i++) {
      const w = st.wand[i]; if (Math.random() < .018) w.z = zufall();
      if (besetzt.has(i)) continue;
      g.fillStyle = "rgba(60,196,245," + (w.a * st.hell).toFixed(3) + ")";
      g.fillText(w.z, ox + (i % cols) * cw + cw / 2, oy + Math.floor(i / cols) * ch + ch / 2);
    }
    const eins = (z, p) => {
      const e = p * p * (3 - 2 * p), fertig = t >= z.fest;
      const b = fertig ? z.z : (Math.random() < .35 ? (z.salat = zufall()) : (z.salat || "#"));
      const f = fertig ? e : e * .55;
      g.font = (z.gross > 1 ? "500 " : "400 ") + (fs * (1 + (z.gross - 1) * e)).toFixed(2) + "px " + mono;
      const ziel = z.gold ? [232, 198, 106] : z.rot ? [255, 69, 58] : [226, 248, 255];
      g.shadowColor = (z.gold ? "rgba(232,180,70," : z.rot ? "rgba(255,59,48," : "rgba(60,196,245,") + (.9 * e).toFixed(3) + ")"; g.shadowBlur = 10 * e;
      g.fillStyle = "rgba(" + Math.round(60 + (ziel[0] - 60) * f) + "," + Math.round(196 + (ziel[1] - 196) * f) + "," + Math.round(245 + (ziel[2] - 245) * f) + "," + (z.a0 + (1 - z.a0) * e).toFixed(3) + ")";
      g.fillText(b, z.x, z.y);
    };
    for (const z of st.ziele) eins(z, Math.max(0, Math.min(1, (t - z.start) / z.dauer)));
    for (const z of st.weg) eins(z, Math.max(0, 1 - (t - z.ab) / 300));
    st.weg = st.weg.filter((z) => t - z.ab < 300);
    symEl.style.opacity = st.ziele.length ? String(Math.max(0, Math.min(1, (t - st.symAb) / 600))) : "0";
    requestAnimationFrame(zeichnen);
  }
  function legen(f, sofort) {
    const { cols, rows, cw, ch, ox, oy } = st;
    const umbruch = (text, breite) => { const z = []; let akt = ""; for (const w of text.split(" ")) { if ((akt + " " + w).trim().length > breite && akt) { z.push(akt); akt = w; } else akt = (akt + " " + w).trim(); } if (akt) z.push(akt); return z; };
    const titel = T(f.t), text = T(f.p);
    const gAb = f.gold ? titel.indexOf(T(f.gold)) : -1, gBis = gAb >= 0 ? gAb + T(f.gold).length : -1;
    const tZ = umbruch(titel, Math.floor((cols - 2) / 2)), pZ = umbruch(text, cols - 4);
    let tPos = 0;
    const nZ = f.nach ? umbruch(T(f.nach), Math.floor((cols - 2) / 2)) : [];
    const hoehe = tZ.length * 2 + 1 + pZ.length + (nZ.length ? 1 + nZ.length * 2 : 0), start = Math.max(6, Math.floor((rows - hoehe) / 2) + 2);
    const jetzt = performance.now(), ziele = [];
    tZ.forEach((zeile, zi) => {
      const r = start + zi * 2, c0 = Math.floor((cols - zeile.length * 2) / 2);
      tPos = titel.indexOf(zeile, tPos);
      [...zeile].forEach((b, i) => { if (b === " ") return; const c = c0 + i * 2, gold = tPos + i >= gAb && tPos + i < gBis;
        ziele.push({ z: b, gross: 2, gold, a0: .14, x: ox + (c + 1) * cw, y: oy + (r + 1) * ch, zellen: [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1] }); });
      tPos += zeile.length;
    });
    const rAb = f.rot ? text.indexOf(T(f.rot)) : -1, rBis = rAb >= 0 ? rAb + T(f.rot).length : -1;
    let pPos = 0;
    pZ.forEach((zeile, zi) => {
      const r = start + tZ.length * 2 + 1 + zi, c0 = Math.floor((cols - zeile.length) / 2);
      pPos = text.indexOf(zeile, pPos);
      [...zeile].forEach((b, i) => { if (b === " ") return; const c = c0 + i, rot = pPos + i >= rAb && pPos + i < rBis;
        ziele.push({ z: b, gross: 1, rot, a0: .12, x: ox + c * cw + cw / 2, y: oy + r * ch + ch / 2, zellen: [r * cols + c] }); });
      pPos += zeile.length;
    });
    nZ.forEach((zeile, zi) => {
      const r = start + tZ.length * 2 + 1 + pZ.length + 1 + zi * 2, c0 = Math.floor((cols - zeile.length * 2) / 2);
      [...zeile].forEach((b, i) => { if (b === " ") return; const c = c0 + i * 2;
        ziele.push({ z: b, gross: 2, gold: !!f.nachGold, a0: .14, x: ox + (c + 1) * cw, y: oy + (r + 1) * ch, zellen: [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1] }); });
    });
    for (const z of ziele) { z.start = jetzt + 60 + Math.random() * 420; z.dauer = 600 + Math.random() * 300; z.fest = z.start + z.dauer * (.45 + Math.random() * .3); }
    if (sofort) for (const z of ziele) { z.start = jetzt - 2000; z.fest = jetzt - 1000; }
    symEl.innerHTML = SYM[f.s]; symEl.classList.toggle("gold", !!f.gold); symEl.style.top = Math.max(0, oy + (start - 5) * ch) + "px"; st.symAb = sofort ? jetzt - 1000 : jetzt + 800;
    vorlesen.textContent = titel + ". " + text + (f.nach ? " " + T(f.nach) : "");
    return ziele;
  }
  const warte = (ms) => new Promise((r) => setTimeout(r, ms));
  function punkte() { [...wk.querySelectorAll(".wk-punkte i")].forEach((p, i) => p.classList.toggle("an", i === schritt)); }
  async function zeigen(i) {
    const jetzt = performance.now();
    st.weg = st.ziele.map((z) => Object.assign(z, { ab: jetzt })); st.ziele = [];
    if (st.weg.length) await warte(250);
    wk.classList.toggle("ohne-titel", !!FOLIEN[i].ohneTitel);
    st.ziele = legen(FOLIEN[i]);
  }
  async function weiter(zurueck) {
    if (sperre || !nameBox.classList.contains("weg")) return;
    const ziel = schritt + (zurueck ? -1 : 1);
    if (ziel < 0) return;
    sperre = true;
    if (ziel >= FOLIEN.length) {
      const jetzt = performance.now(); st.weg = st.ziele.map((z) => Object.assign(z, { ab: jetzt })); st.ziele = [];
      schritt = FOLIEN.length; punkte(); await warte(420);
      nameBox.classList.remove("weg"); tipp.textContent = T("Fast geschafft"); wk.classList.add("ohne-titel"); spring.classList.add("weg");
      sperre = false; return;
    }
    schritt = ziel; punkte(); await zeigen(schritt); await warte(250); sperre = false;
  }
  spring.onclick = async () => {
    if (!nameBox.classList.contains("weg")) return;
    while (sperre) await warte(60);
    schritt = FOLIEN.length - 1; weiter(false);
  };
  let x0 = null, y0 = null;
  fl.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; });
  fl.addEventListener("pointerup", (e) => {
    if (x0 === null || e.target.closest(".wk-name")) { x0 = null; return; }
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) return;
    weiter(dx > 40);
  });
  window.addEventListener("resize", () => {
    if (!laeuft || (Math.abs(fl.clientWidth - st.W) < 2 && Math.abs(fl.clientHeight - st.H) < 2)) return;
    messen(); if (schritt < FOLIEN.length && st.ziele.length) st.ziele = legen(FOLIEN[schritt], true);
  });

  const pruefen = () => { los.disabled = !feld.value.trim() || wortFeld.value.trim().length < 3; };
  feld.addEventListener("input", pruefen); wortFeld.addEventListener("input", pruefen);
  feld.addEventListener("keydown", (e) => { if (e.key === "Enter") { if (!los.disabled) los.click(); else wortFeld.focus(); } });
  wortFeld.addEventListener("keydown", (e) => { if (e.key === "Enter" && !los.disabled) los.click(); });
  los.onclick = () => {
    const n = feld.value.trim().slice(0, 48), sw = wortFeld.value.trim().replace(/\s+/g, " ").slice(0, 60); if (!n || sw.length < 3) return;
    meinName = n; schreib("name", meinName); schreib("support_wort", sw);
    try { schreib("anm_runde", ANM_RUNDE); } catch (x) {   }
    try { menueFuellen(); } catch (x) {   }
    feld.blur(); wortFeld.blur(); laeuft = false; wk.classList.add("weg");
    if (danach) danach(); else { zeige("#s-haupt"); zeigeBereich("chats"); }
  };
  let danach = null;
  window.willkommen = function (weiter) {
    danach = typeof weiter === "function" ? weiter : null;
    wk.classList.remove("weg", "ohne-titel"); spring.classList.remove("weg"); laeuft = true; schritt = 0; punkte();
    try { if (window.strichschrift && window.strichschrift.neu) window.strichschrift.neu(); } catch (x) {   }
    wk.classList.add("aufleuchten");
    requestAnimationFrame(() => {
      messen(); st.ab = performance.now(); requestAnimationFrame(zeichnen);
      requestAnimationFrame(() => wk.classList.remove("aufleuchten"));
      setTimeout(() => zeigen(0), 650);
    });
  };
})();
