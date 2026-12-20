(function () {
  "use strict";
  const q = (s) => document.querySelector(s);
  const GROESSE = 320, MAX_LAENGE = 90000;

  const fremde = () => lies("profilbilder", {});
  const gruppenB = () => lies("gruppenbilder", {});
  const meins = () => lies("profilbild_ich", null);
  const gueltig = (b) => typeof b === "string" && b.length < MAX_LAENGE && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b);
  const STREIFEN = { d: 50, x: 50, y: 0, z: 100 };
  function streifenWerte(s) {
    const w = Object.assign({}, STREIFEN), zahl = (v, a, b) => (typeof v === "number" && isFinite(v) ? Math.round(Math.min(b, Math.max(a, v))) : null);
    if (s && typeof s === "object") { const d = zahl(s.d, 0, 100), x = zahl(s.x, 0, 100), y = zahl(s.y, 0, 100), z = zahl(s.z, 100, 220);
      if (d !== null) w.d = d; if (x !== null) w.x = x; if (y !== null) w.y = y; if (z !== null) w.z = z; }
    return w;
  }
  function eintragVon(adr) {
    if (!adr) return null;
    if (adr === meineAdresse) return meins();
    if (istGruppe(adr)) return gruppenB()[adr.slice(2)] || null;
    return fremde()[adr] || null;
  }
  const tarnAn = () => lies("tarnmodus", false) === true;
  const zeigBild = (adr) => (tarnAn() ? "" : bildVon(adr));
  window.tarnmodusAn = tarnAn;
  window.profilBildInfo = (adr) => { const e = eintragVon(adr) || {}; return { b: zeigBild(adr), v: Number(e.v) || 0, s: streifenWerte(e.s) }; };
  const LOOK = { ton: .67, hell: -2, kontrast: 1.25, vign: .55, korn: .35, rgb: 2, code: .2 };
  const NACHT = [[0, 2, 6], [6, 24, 38], [30, 111, 153], [159, 230, 255]];
  const ROT = [[6, 0, 0], [38, 6, 5], [160, 38, 30], [255, 178, 168]];
  const GOLD = [[2, 1, 0], [34, 22, 4], [150, 100, 18], [255, 228, 154]];
  const GOLD_NUMMERN = ["8904 3423 8481 0097 2885"];
  const goldWert = new Map();
  function istGold(adr) {
    if (!GOLD_NUMMERN.length || !adr || istGruppe(adr)) return false;
    if (goldWert.has(adr)) return goldWert.get(adr);
    goldWert.set(adr, false);
    const pub = adr === meineAdresse ? meinOeffentlich : (kontakte.find((k) => k.adresse === adr) || {}).pub;
    if (pub) sicherheitsnummer(adr, pub).then((n) => {
      if (GOLD_NUMMERN.indexOf(n) < 0) return;
      goldWert.set(adr, true);
      try { allesAuffrischen(adr); } catch (x) {   }
      try { if (offenerChat && !q("#t-chat").classList.contains("weg")) blasenZeigen(true); } catch (x) {   }
      try { if (!q("#t-oeff").classList.contains("weg")) oeffListeZeigen(); } catch (x) {   }
    }).catch(() => {   });
    return false;
  }
  const farbeVon = (adr) => systemChat(adr) || (istGold(adr) ? "gold" : false);
  window.profilFarbe = farbeVon;
  function verlauf(l, pal) {
    const P = pal || NACHT, p = Math.min(.9999, Math.max(0, l)) * (P.length - 1), i = Math.floor(p), f = p - i, a = P[i], b = P[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function zufall(seed) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  const SAUM_BLAU = { a: [.55, .28, .85], b: [.3, .58, .9] };
  const SAUM_GOLD = { a: [.8, .4, .14], b: [.82, .66, .36] }, SAUM_ROT = { a: [.85, .25, .3], b: [.95, .6, .45] };
  function lookAnwenden(g, W, H, cx, seed, auslauf, rot, ohneCode, ton, saum) {
    if (saum === undefined) saum = rot === "gold" ? SAUM_GOLD : rot ? SAUM_ROT : SAUM_BLAU;
    const d = g.getImageData(0, 0, W, H), p = d.data, quelle = new Uint8ClampedArray(p);
    const TON = ton == null ? LOOK.ton : ton, rnd = zufall(seed), cy = H * .45, rmax = Math.hypot(Math.max(cx, W - cx), H * .6), ver = Math.round(LOOK.rgb * W / 242), korn = LOOK.korn * 60;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r, gg, b;
      if (saum) { r = p[i]; gg = p[i + 1]; b = p[i + 2]; } else { r = quelle[(y * W + Math.min(W - 1, x + ver)) * 4]; gg = p[i + 1]; b = quelle[(y * W + Math.max(0, x - ver)) * 4 + 2]; }
      r += LOOK.hell; gg += LOOK.hell; b += LOOK.hell;
      r = (r - 128) * LOOK.kontrast + 128; gg = (gg - 128) * LOOK.kontrast + 128; b = (b - 128) * LOOK.kontrast + 128;
      const t = verlauf((.299 * r + .587 * gg + .114 * b) / 255, rot === "gold" ? GOLD : rot ? ROT : NACHT);
      r += (t[0] - r) * TON; gg += (t[1] - gg) * TON; b += (t[2] - b) * TON;
      if (saum) {
        const hl = (j) => quelle[j] * .299 + quelle[j + 1] * .587 + quelle[j + 2] * .114, l0 = hl(i);
        const da = Math.max(0, hl((y * W + Math.min(W - 1, x + ver)) * 4) - l0) * .5, db = Math.max(0, hl((y * W + Math.max(0, x - ver)) * 4) - l0) * .5;
        r += da * saum.a[0] + db * saum.b[0]; gg += da * saum.a[1] + db * saum.b[1]; b += da * saum.a[2] + db * saum.b[2];
      }
      const v = Math.min(1, Math.hypot(x - cx, (y - cy) * 1.6) / rmax), f = 1 - LOOK.vign * v * v * 1.3, n = (rnd() - .5) * korn;
      p[i] = r * f + n; p[i + 1] = gg * f + n; p[i + 2] = b * f + n;
      if (auslauf) { const u = auslauf === "l" ? x / W : 1 - x / W; p[i + 3] = u <= .26 ? 255 : Math.round(255 * Math.max(0, 1 - (u - .26) / .74)); }
    }
    g.putImageData(d, 0, 0);
    if (ohneCode) return;
    const z = zufall(seed * 7 + 3), HEX = "0123456789ABCDEF", fs = Math.max(9, Math.round(W / 31)), sx = Math.round(fs * 1.07), sy = Math.round(fs * 1.33);
    g.font = "600 " + fs + "px ui-monospace, Menlo, Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    for (let y = Math.round(sy / 2); y < H; y += sy) for (let x = Math.round(sx / 2); x < W; x += sx) {
      const i = (y * W + x) * 4, l = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255, a = (1 - l) * LOOK.code * .55 * (z() < .8 ? 1 : 0) * (p[i + 3] / 255);
      if (a < .04) continue;
      g.fillStyle = (rot === "gold" ? "rgba(242,181,58," : rot ? "rgba(255,93,93," : "rgba(60,196,245,") + a.toFixed(3) + ")"; g.fillText(HEX[(z() * 16) | 0], x, y);
    }
  }
  const SW0 = 372, SH = 232;
  function streifenBild(img, s, links, seed, kopf, rot) {
    const SW = SW0;
    const c = document.createElement("canvas"); c.width = SW; c.height = SH;
    const g = c.getContext("2d"), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return c;
    const At = SW / SH, Ai = iw / ih, Ac = At * (1 - s.d / 100) + Ai * (s.d / 100);
    let cw, ch; if (Ac >= Ai) { cw = iw; ch = iw / Ac; } else { ch = ih; cw = ih * Ac; }
    cw /= s.z / 100; ch /= s.z / 100;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(img, (iw - cw) * s.x / 100, (ih - ch) * s.y / 100, cw, ch, 0, 0, SW, SH);
    lookAnwenden(g, SW, SH, links ? SW * .35 : SW * .65, seed, kopf ? "" : links ? "l" : "r", rot);
    if (kopf) kopfAuslauf(g, SW, SH);
    return c;
  }
  function kopfAuslauf(g, SW, SH) {
    g.globalCompositeOperation = "destination-in";
    const h = g.createLinearGradient(0, 0, SW, 0); h.addColorStop(0, "#000"); h.addColorStop(.8, "#000"); h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h; g.fillRect(0, 0, SW, SH);
    const v = g.createLinearGradient(0, 0, 0, SH); v.addColorStop(0, "#000"); v.addColorStop(.78, "#000"); v.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = v; g.fillRect(0, 0, SW, SH);
    g.globalCompositeOperation = "source-over";
  }
  window.streifenBild = streifenBild;
  window.nachtFoto = (img, seed) => {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, f = Math.min(1, 720 / Math.max(iw, ih, 1));
    const w = Math.max(1, Math.round(iw * f)), h = Math.max(1, Math.round(ih * f)), c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h); lookAnwenden(g, w, h, w / 2, seed, "", false, false, .42);
    return c.toDataURL("image/jpeg", .86);
  };
  const LAGE = { q: [.5, .5, .8, .62], l: [.46, .5, .54, .6], r: [.54, .5, .54, .6], k: [.37, .48, .6, .48] };
  const nameFertig = new Map();
  const nameFuer = (adr) => String((adr === meineAdresse ? meinName : nameVon(adr)) || "?").replace(/\s+/g, " ").trim() || "?";
  function namensBild(adr, art) {
    const rot = farbeVon(adr);
    const name = nameFuer(adr), W = art === "q" ? GROESSE : SW0, H = art === "q" ? GROESSE : SH, key = name + "|" + art + (rot ? "|" + rot : "");
    if (nameFertig.has(key)) return nameFertig.get(key);
    const Z = (window.strichschrift && window.strichschrift.zeichen) || {}, [mx, my, mb, mh] = LAGE[art] || LAGE.q;
    const LUECKE = 3.24, WORT = 9.5, ERSATZ = 10;
    let teiler = null; try { teiler = new Intl.Segmenter("de", { granularity: "grapheme" }); } catch (x) { teiler = null; }
    const woerter = name.toLocaleUpperCase("de-DE").split(" ").filter(Boolean).map((w) => {
      const z = teiler ? Array.from(teiler.segment(w), (x) => x.segment) : Array.from(w);
      return { z, b: z.reduce((s, c, i) => s + (Z[c] ? Z[c].b : ERSATZ) + (i ? LUECKE : 0), 0) };
    });
    const zeilenBei = (h) => {
      const k = h / 10, max = W * mb, zeilen = [];
      for (const w of woerter) {
        if (w.b * k > max) return null;
        const z = zeilen[zeilen.length - 1];
        if (z && (z.b + WORT + w.b) * k <= max) { z.w.push(w); z.b += WORT + w.b; } else zeilen.push({ w: [w], b: w.b });
      }
      return zeilen.length * h + (zeilen.length - 1) * h * .9 <= H * mh ? zeilen : null;
    };
    const hMin = H * (art === "q" ? .09 : .1);
    const einZeile = (hh) => { const b = woerter.reduce((s, w, i) => s + w.b + (i ? WORT : 0), 0); return b * hh / 10 <= W * mb ? [{ w: woerter.slice(), b }] : null; };
    const hStd = H * (art === "q" ? .12 : .13);
    let h = hStd, zeilen = null, anschnitt = false;
    while (h >= hMin && !(zeilen = einZeile(h))) h -= 1;
    if (!zeilen) { h = hStd; while (h >= hMin && !(zeilen = zeilenBei(h))) h -= 1; }
    if (!zeilen) {
      anschnitt = true; h = hMin * 1.15;
      const n = Math.max(1, Math.floor((H * mh + h * .9) / (h * 1.9)));
      zeilen = woerter.slice(0, n).map((w) => ({ w: [w], b: w.b }));
      for (const w of woerter.slice(n)) { const z = zeilen[zeilen.length - 1]; z.w.push(w); z.b += WORT + w.b; }
    }
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), k = h / 10, aussen = Math.max(2.2, h * .225), innen = Math.max(.9, h * .09);
    const grund = g.createRadialGradient(W * mx, H * my, 0, W * mx, H * my, Math.max(W, H) * (art === "l" || art === "r" ? 1.15 : .7));
    grund.addColorStop(0, rot === "gold" ? "#2a1d06" : rot ? "#2e0c0a" : "#0d2430"); grund.addColorStop(1, "#000");
    g.fillStyle = grund; g.fillRect(0, 0, W, H);
    const hoehe = zeilen.length * h + (zeilen.length - 1) * h * .9;
    const malen = (strich, breite, schein) => {
      g.save(); g.strokeStyle = strich; g.fillStyle = strich; g.lineCap = "round"; g.lineJoin = "round";
      if (schein) { g.shadowColor = rot === "gold" ? "rgba(200,140,40,.7)" : rot ?"rgba(205,60,50,.7)" : "rgba(40,150,205,.7)"; g.shadowBlur = h * .5; }
      zeilen.forEach((zl, n) => {
        let x = anschnitt ? W * (mx - mb / 2) : W * mx - zl.b * k / 2;
        const y = H * my - hoehe / 2 + n * h * 1.9;
        zl.w.forEach((w, wi) => {
          if (wi) x += WORT * k;
          w.z.forEach((ch, ci) => {
            if (ci) x += LUECKE * k;
            const gl = Z[ch];
            if (gl) {
              g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = breite / k; g.stroke(new Path2D(gl.d)); g.restore(); x += gl.b * k;
            } else {
              if (strich !== "#000") {
                const fs = Math.round(h * 1.24), font = "200 " + fs + "px -apple-system, 'Segoe UI', Roboto, sans-serif";
                if (rot === "gold") {
                  const t = document.createElement("canvas"), tw = Math.ceil(fs * 1.6), th = Math.ceil(fs * 1.5); t.width = tw; t.height = th;
                  const tg = t.getContext("2d"); tg.font = font; tg.textAlign = "center"; tg.textBaseline = "alphabetic";
                  tg.fillText(ch, tw / 2, th * .78);
                  tg.globalCompositeOperation = "color"; tg.fillStyle = "#e2a93a"; tg.fillRect(0, 0, tw, th);
                  tg.globalCompositeOperation = "destination-in"; tg.fillText(ch, tw / 2, th * .78);
                  g.save(); g.shadowColor = "transparent"; g.drawImage(t, x + ERSATZ * k / 2 - tw / 2, y + h - th * .78); g.restore();
                } else { g.font = font; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(ch, x + ERSATZ * k / 2, y + h); }
              }
              x += ERSATZ * k;
            }
          });
        });
      });
      g.restore();
    };
    try { malen(rot === "gold" ? "#e2b86c" : rot ? "#e6a49c" : "#8ccbe6", aussen, true); malen("#000", innen, false); } catch (x) {   }
    if (anschnitt) {
      const x1 = Math.min(W, W * (mx + mb / 2 + .08)), x0 = x1 - W * mb * .32, v = g.createLinearGradient(x0, 0, x1, 0);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "#000");
      g.fillStyle = v; g.fillRect(x0, 0, x1 - x0, H); g.fillStyle = "#000"; g.fillRect(x1, 0, W - x1, H);
    }
    const u = c.toDataURL("image/png");
    if (nameFertig.size > 200) nameFertig.clear();
    nameFertig.set(key, u); return u;
  }
  window.profilNamensBild = (adr, art) => ({ u: namensBild(adr, art), n: nameFuer(adr) });
  const schildFertig = new Map(), leuchtFertig = new Map();
  window.kopfLeuchtBild = (text, ohne) => { const schl = text + (ohne ? "|ohne" : ""); if (!leuchtFertig.has(schl) && window.kopfSchildBild) window.kopfSchildBild(text, ohne); return leuchtFertig.get(schl) || ""; };
  window.kopfSchildBild = (text, ohne) => {
    const schl = text + (ohne ? "|ohne" : "");
    if (schildFertig.has(schl)) return schildFertig.get(schl);
    const W = 780, H = 300, Z = (window.strichschrift && window.strichschrift.zeichen) || {}, LUECKE = 3.24, ERSATZ = 10;
    const anzeige = window.SPRACHE === "en" && window.uebersetzen ? window.uebersetzen(text) : text;
    const gross = String(anzeige).toLocaleUpperCase("de-DE"), zeichen = Array.from(gross);
    const breite = zeichen.reduce((s, z, i) => s + (Z[z] ? Z[z].b : ERSATZ) + (i ? LUECKE : 0), 0);
    const k = Math.min(H * .2 / 10, W * .7 / Math.max(1, breite)), x0 = W * .045, y0 = H * .12;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const SYMBOLE = {
      Chats: ["M15.5 9.5V6A1.5 1.5 0 0 0 14 4.5H4.5A1.5 1.5 0 0 0 3 6v6a1.5 1.5 0 0 0 1.5 1.5H6v3l3-3M10 11a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 21 11v5a1.5 1.5 0 0 1-1.5 1.5H18V20l-3-2.5h-3.5A1.5 1.5 0 0 1 10 16z", 3, 4.5, 20, 16, 1.5],
      Public: ["M12 10v10.5M9 20.5l3-10.5 3 10.5M10 16.5h4M12 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.6 4.6a5 5 0 0 0 0 6.8M15.4 4.6a5 5 0 0 1 0 6.8", 7.1, 4, 20.5, 17, 1],
      Kontakte: ["M9 11.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3 19c.7-3 3-4.6 6-4.6 1.3 0 2.5.3 3.4.9M17.5 15.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM17.5 15.5v5M17.5 18.3h1.9M17.5 20.3h1.4", 3, 4.8, 20.5, 10, 0]
    };
    const sym = ohne ? null : SYMBOLE[text], symS = sym ? sym[4] / (sym[3] - sym[2]) : 0, symX = x0 + (breite + LUECKE * 2.4) * k;
    const symMalen = (gg, lw) => {
      if (!sym) return;
      gg.save(); gg.translate(symX - sym[1] * symS * k, y0 + sym[5] * k - sym[2] * symS * k); gg.scale(k * symS, k * symS); gg.lineWidth = lw / (k * symS);
      try { gg.stroke(new Path2D(sym[0])); } catch (e) {   }
      gg.restore();
    };
    const grund = g.createRadialGradient(W * .3, H * .55, 0, W * .3, H * .55, W * .7); grund.addColorStop(0, "#0d2430"); grund.addColorStop(1, "#000");
    g.fillStyle = grund; g.fillRect(0, 0, W, H);
    const malen = (f, lw, schein) => {
      g.save(); g.strokeStyle = f; g.lineCap = g.lineJoin = "round"; if (schein) { g.shadowColor = "rgba(40,150,205,.7)"; g.shadowBlur = H * .1; }
      let x = x0;
      zeichen.forEach((z, i) => { if (i) x += LUECKE * k; const gl = Z[z]; if (!gl) { x += ERSATZ * k; return; }
        g.save(); g.translate(x, y0); g.scale(k, k); g.lineWidth = lw / k; g.stroke(new Path2D(gl.d)); g.restore(); x += gl.b * k; });
      symMalen(g, lw);
      g.restore();
    };
    try { malen("#8ccbe6", H * .045, true); malen("#000", H * .018, false); } catch (x) {   }
    lookAnwenden(g, W, H, W * .35, 77, "", false, true, null, SAUM_BLAU);
    const u = c.toDataURL("image/jpeg", .9); schildFertig.set(schl, u);
    window.kopfSchildMass = window.kopfSchildMass || {}; window.kopfSchildMass[text] = { x0, y0, k, breite };
    {
      const c2 = document.createElement("canvas"); c2.width = W; c2.height = H; const g2 = c2.getContext("2d");
      g2.strokeStyle = "#78c4e2"; g2.lineCap = g2.lineJoin = "round"; g2.shadowColor = "rgba(40,150,205,.85)"; g2.shadowBlur = H * .07;
      let x = x0;
      zeichen.forEach((z, i) => { if (i) x += LUECKE * k; const gl = Z[z]; if (!gl) { x += ERSATZ * k; return; }
        g2.save(); g2.translate(x, y0); g2.scale(k, k); g2.lineWidth = (H * .05) / k; try { g2.stroke(new Path2D(gl.d)); } catch (e) {   } g2.restore(); x += gl.b * k; });
      symMalen(g2, H * .05);
      leuchtFertig.set(schl, c2.toDataURL("image/png"));
    }
    return u;
  };
  function seedVon(adr) { let s = 7; for (let i = 0; i < (adr || "").length; i++) s = (s * 31 + adr.charCodeAt(i)) | 0; return s; }
  const nachtFertig = new Map();
  function nachtSetzen(i, adr, b, v) {
    const key = adr + "|" + v + "|" + b.length + "|" + farbeVon(adr);
    if (nachtFertig.has(key)) { i.src = nachtFertig.get(key); i.style.visibility = ""; return; }
    i.style.visibility = "hidden"; i.src = b;
    const q = new Image();
    q.onload = () => {
      try {
        const n = Math.min(320, q.naturalWidth || 320), c = document.createElement("canvas"); c.width = c.height = n;
        const g = c.getContext("2d"); g.drawImage(q, 0, 0, n, n); lookAnwenden(g, n, n, n / 2, seedVon(adr), "", farbeVon(adr));
        const u = c.toDataURL("image/jpeg", .88); if (nachtFertig.size > 300) nachtFertig.clear(); nachtFertig.set(key, u);
        if (i.dataset.nachtKey === key) i.src = u;
      } catch (x) {   }
      i.style.visibility = "";
    };
    i.dataset.nachtKey = key; q.src = b;
  }
  window.profilbildHat = (adr) => { const e = fremde()[adr]; return !!(e && e.b); };
  function bildVon(adr) {
    if (!adr) return "";
    if (adr === meineAdresse) { const m = meins(); return m && m.b || ""; }
    if (istGruppe(adr)) { const g = gruppenB()[adr.slice(2)]; return g && g.b || ""; }
    const p = fremde()[adr]; return p && p.b || "";
  }

  const st = document.createElement("style");
  st.textContent =
    ".pb-av{position:relative;display:inline-block;-webkit-flex:none;flex:none;border-radius:50%;overflow:hidden;background:#000;border:1px solid var(--ok-linie);box-sizing:border-box}" +
    ".pb-av img,.pb-in img{display:block;width:100%;height:100%;object-fit:cover;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;pointer-events:none}" +
    ".pb-av.eckig{border-radius:0;border:1px solid rgba(60,196,245,.2)}" +
    ".pb-av.eckig::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:1;box-shadow:inset 0 0 var(--pbw,6px) calc(var(--pbw,6px) / 2) rgba(0,0,0,.9)}" +
    ".pb-liste{width:48px;height:48px;margin:0;--pbw:6px}" +
    ".pb-platz{display:block;width:48px;height:48px}" +
    "#chat-liste .pb-av.pb-liste{border:0;background:transparent;" +
    "-webkit-mask-image:linear-gradient(to right,transparent,#000 22%,#000 78%,transparent),linear-gradient(to bottom,transparent,#000 22%,#000 78%,transparent);" +
    "-webkit-mask-composite:source-in;mask-image:linear-gradient(to right,transparent,#000 22%,#000 78%,transparent),linear-gradient(to bottom,transparent,#000 22%,#000 78%,transparent);mask-composite:intersect}" +
    "#chat-liste .pb-av.pb-liste::after{display:none}" +
    "#pb-kopf{background:#000!important}" +
    "#chat-liste .chat-zeile .chat-text{min-width:0;-webkit-flex:1 1 auto;flex:1 1 auto}" +
    "#chat-liste .chat-zeile .chat-unter.pb-zeile{display:-webkit-flex;display:flex;-webkit-align-items:baseline;align-items:baseline;gap:8px;min-width:0}" +
    "#chat-liste .chat-unter .pb-utext{-webkit-flex:1 1 auto;flex:1 1 auto;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}" +
    "#chat-liste .chat-unter .chat-zeit{-webkit-flex:none;flex:none;display:inline!important;margin:0}" +
    "#chat-liste .chat-rechts{position:relative}" +
    "#chat-liste .chat-rechts .chat-zahl{position:absolute;top:-6px;left:-6px;right:auto;z-index:2;margin:0}" +
    "#chat-liste .chat-rechts{display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-align-items:center;align-items:center}" +
    "#chat-liste .kon-zeile.chat-zeile{padding-top:9px!important;padding-bottom:8px!important}" +
    "#chat-liste .kon-zeile.chat-zeile{margin-left:-17px!important;margin-right:-17px!important;width:calc(100% + 34px)!important;padding-left:2px!important;padding-right:2px!important}" +
    "#chat-liste .chat-zeile .chat-pfeil{margin-right:4px}" +
    "#chat-liste .chat-zeile .chat-rechts{margin-right:2.5px}" +
    ".kk-ring,.kf-ring{position:relative}" +
    ".pb-in{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:#000;z-index:0}" +
    ".kk-ring .kk-marke{position:relative;z-index:1}" +
    "#t-chat.pb-mit-bild .menue-kopf{height:auto;min-height:0;-webkit-align-items:flex-start;align-items:flex-start;padding-top:12px!important;padding-bottom:8px!important;box-sizing:border-box;border-bottom:0!important;overflow:visible!important}" +
    "#t-chat.pb-mit-bild{--pb-w:min(216px, 54vw);--pb-h:135px}" +
    "#pb-kopf{position:absolute;z-index:4;top:0;left:0;right:auto;height:var(--pb-h);width:var(--pb-w);border:0!important;border-radius:0;background:transparent!important;box-shadow:none;cursor:pointer;-webkit-tap-highlight-color:transparent;overflow:hidden}" +
    "#pb-kopf::after,#pb-kopf::before{display:none!important}" +
    "#pb-kopf img{object-fit:cover}" +
    "#pb-kopf.weg{display:none}" +
    "#pb-nebel{display:none}" +
    "#t-chat.pb-mit-bild #pb-nebel{display:block;position:absolute;z-index:3;pointer-events:none;top:0;left:0;right:0;height:0;overflow:visible}" +
    "#pb-nebel i{position:absolute;display:block;background:#000;-webkit-filter:blur(9px);filter:blur(9px)}" +
    "#pb-nebel .n1{left:-40px;top:-40px;width:calc(var(--pb-w) + 40px + 6px);height:calc(var(--pb-h) + 40px + 4px)}" +
    "#t-chat.pb-mit-bild #blasen{margin-top:10px!important}" +
    "#pb-nebel .n2{left:-40px;right:-40px;top:calc(var(--pb-bt, 66px) - 2px);height:26px;background:linear-gradient(180deg,#000 0,#000 4px,rgba(0,0,0,.95) 5px,rgba(0,0,0,0))!important;-webkit-filter:none;filter:none}" +
    "#t-chat.pb-mit-bild .menue-kopf #b-chat-zu{z-index:6;left:auto!important;right:6px!important;top:100%!important;margin-top:0!important;background:none!important;-webkit-filter:none!important;filter:none!important}" +
    "#t-chat.pb-mit-bild .menue-kopf #b-chat-zu svg.lichtlauf{-webkit-transform:none;transform:none}" +
    "#t-chat.pb-mit-bild .menue-kopf #b-chat-zu:active svg.lichtlauf{-webkit-transform:translateX(-3px);transform:translateX(-3px)}" +
    "#t-chat.pb-mit-bild .menue-kopf #b-chat-leeren{visibility:hidden!important;pointer-events:none}" +
    "#t-chat.pb-mit-bild .menue-kopf #chat-name.sx-an,#t-chat.pb-mit-bild .menue-kopf #chat-name{position:relative;z-index:6;margin-left:calc(var(--pb-w) * .42 - 30px)!important;margin-top:0!important;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30px);mask-image:linear-gradient(90deg,transparent 0,#000 30px);padding-left:30px!important;padding-right:0!important;margin-right:2px!important;text-align:right!important;-webkit-justify-content:flex-end!important;justify-content:flex-end!important;overflow:hidden!important}" +
    "#t-chat.pb-mit-bild .menue-kopf #chat-name.sx-an.laeuft{-webkit-justify-content:flex-start!important;justify-content:flex-start!important;text-align:left!important;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30px,#000 calc(100% - 16px),transparent);mask-image:linear-gradient(90deg,transparent 0,#000 30px,#000 calc(100% - 16px),transparent)}" +
    "#t-chat.pb-mit-bild .menue-kopf #chat-name.sx-an{--sx-h:17px;--sx-w:1.3px}" +
    "#pb-gross{position:fixed;inset:0;z-index:9200;background:rgba(0,0,0,.88);display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center;gap:16px}" +
    "#pb-gross .pb-av{width:min(72vw,320px);height:min(72vw,320px);border-color:rgba(60,196,245,.35);--pbw:22px}" +
    "#pb-gross b{font:200 26px var(--ok-duenn);color:var(--ok-weiss)}" +
    "#m-pb{width:124px;height:124px;margin-right:16px;cursor:pointer;-webkit-touch-callout:none;--pbw:12px;-webkit-flex:none;flex:none}" +
    "#s-menue .m4 .m4-reihe{-webkit-align-items:flex-start;align-items:flex-start}" +
    "#s-menue .m4 .m4-reihe .m4-text{padding-top:14px}" +
    "#s-menue > h2 > #m-code.m4-qr-kopf{position:absolute;right:30px;bottom:10px;margin:0;z-index:2}" +
    "#m-name{cursor:pointer}" +
    "#m-name-knopf{display:none!important}" +
    "#pb-edit{position:fixed;inset:0;z-index:9300;background:#000;display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-align-items:center;align-items:center;" +
    "padding:calc(18px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));box-sizing:border-box;gap:14px;overflow-y:auto}" +
    "#pb-edit h3{margin:0;font:500 11px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--ok-eis);-webkit-align-self:flex-start;align-self:flex-start}" +
    "#pb-edit p{margin:0;font:300 13.5px/1.5 var(--sans);color:var(--ok-leise);max-width:420px;-webkit-align-self:flex-start;align-self:flex-start}" +
    "#pb-buehne{position:relative;width:min(82vw,340px);height:min(82vw,340px);background:#050608;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;cursor:grab}" +
    "#pb-buehne canvas{position:absolute;inset:0;width:100%;height:100%}" +
    "#pb-buehne .pb-rahmen{position:absolute;inset:0;border:1.5px solid var(--ok-eis);pointer-events:none;box-shadow:inset 0 0 18px -6px var(--ok-eis)}" +
    "#pb-zoom{width:min(82vw,340px);accent-color:var(--ok-eis)}" +
    "#pb-edit .pb-reihe{display:-webkit-flex;display:flex;-webkit-flex-wrap:wrap;flex-wrap:wrap;gap:10px;-webkit-justify-content:center;justify-content:center;width:min(82vw,340px)}" +
    "#pb-edit .pb-reihe button{-webkit-flex:1 1 140px;flex:1 1 140px;min-height:46px;margin:0;border-radius:0;box-shadow:none;background:none;border:1px solid var(--ok-linie);color:var(--ok-eis-hell);font:500 11.5px var(--mono);letter-spacing:.14em;text-transform:uppercase;cursor:pointer}" +
    "#pb-edit .pb-reihe button.ja{background:rgba(60,196,245,.14);border-color:var(--ok-eis);color:var(--ok-weiss)}" +
    "#pb-edit .pb-reihe button.rot{border-color:rgba(255,93,93,.5);color:var(--ok-rot)}" +
    "#pb-edit .pb-reihe button:disabled{opacity:.35}" +
    "#pb-fenster{position:fixed;inset:0;z-index:9250;background:rgba(0,0,0,.94);display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center;gap:16px;" +
    "padding:calc(18px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));box-sizing:border-box}" +
    "#pb-fenster h3{margin:0;font:500 11px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--ok-eis)}" +
    "#pb-fenster .pb-av{width:min(64vw,260px);height:min(64vw,260px);cursor:pointer;--pbw:20px}" +
    "#pb-fenster p{margin:0;font:300 13.5px/1.5 var(--sans);color:var(--ok-leise);text-align:center;max-width:300px}" +
    "#pb-fenster .pb-reihe{display:-webkit-flex;display:flex;-webkit-flex-wrap:wrap;flex-wrap:wrap;gap:10px;-webkit-justify-content:center;justify-content:center;width:min(82vw,340px)}" +
    "#pb-fenster .pb-reihe button{-webkit-flex:1 1 140px;flex:1 1 140px;min-height:46px;margin:0;border-radius:0;box-shadow:none;background:none;border:1px solid var(--ok-linie);color:var(--ok-eis-hell);font:500 11.5px var(--mono);letter-spacing:.14em;text-transform:uppercase;cursor:pointer}" +
    "#pb-fenster .pb-reihe button.ja{background:rgba(60,196,245,.14);border-color:var(--ok-eis);color:var(--ok-weiss)}" +
    "#pb-fenster .pb-reihe button.rot{border-color:rgba(255,93,93,.5);color:var(--ok-rot)}" +
    "#pb-fenster.pb-str-fenster{gap:12px;overflow-y:auto}" +
    "#pb-fenster .pb-sv{position:relative;width:min(100%,420px);height:116px;background:#000;overflow:hidden;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08)}" +
    "#pb-fenster .pb-sv img{position:absolute;top:0;left:0;width:46%;height:100%;object-fit:cover;display:block}" +
    "#pb-fenster .pb-sv span{position:absolute;top:0;right:0;bottom:0;width:62%;display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;-webkit-justify-content:center;justify-content:center;-webkit-align-items:flex-end;align-items:flex-end;gap:6px;padding:0 16px;box-sizing:border-box}" +
    "#pb-fenster .pb-sv b{font:300 21px/1.15 var(--ok-duenn);color:var(--ok-weiss);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}" +
    "#pb-fenster .pb-sv small{font:300 13px var(--sans);color:rgba(159,230,255,.72)}" +
    "#pb-fenster .pb-rg{display:grid;grid-template-columns:128px minmax(0,1fr);gap:10px;-webkit-align-items:center;align-items:center;width:min(100%,420px);font:300 13px var(--sans);color:var(--ok-eis-hell)}" +
    "#pb-fenster .pb-rg input{width:100%;accent-color:var(--ok-eis);margin:0}";
  document.head.appendChild(st);

  function avatar(adr, cls, original) {
    const s = document.createElement("span"); s.className = "pb-av" + (cls ? " " + cls : "");
    fuellen(s, adr, original); return s;
  }
  function fuellen(s, adr, original) {
    const b = zeigBild(adr);
    let i = s.querySelector("img"); if (!i) { i = document.createElement("img"); i.alt = ""; i.draggable = false; s.appendChild(i); }
    if (!b) {
      const nb = namensBild(adr, "q");
      if (original) { delete i.dataset.nachtKey; i.style.visibility = ""; i.src = nb; } else nachtSetzen(i, adr, nb, "n:" + nameFuer(adr));
      return;
    }
    if (original) { delete i.dataset.nachtKey; i.style.visibility = ""; i.src = b; return; }
    const e = eintragVon(adr); nachtSetzen(i, adr, b, e ? Number(e.v) || 0 : 0);
  }
  function inRing(ring, adr) {
    if (!ring) return;
    let s = ring.querySelector(":scope > .pb-in");
    if (!s) { s = document.createElement("span"); s.className = "pb-in"; s.setAttribute("aria-hidden", "true"); ring.insertBefore(s, ring.firstChild); }
    fuellen(s, adr);
  }
  window.profilAvatar = avatar;
  window.profilInRing = inRing;

  function gross(adr, name) {
    const o = document.createElement("div"); o.id = "pb-gross"; o.setAttribute("role", "dialog");
    o.appendChild(avatar(adr, "eckig", true)); const b = document.createElement("b"); b.textContent = name || ""; o.appendChild(b);
    o.onclick = () => o.remove();
    document.body.appendChild(o);
  }

  window.profilGross = gross;
  einenSchrittZurueck = ((alt) => function () {
    const e = q("#pb-edit"); if (e) { const ab = e.querySelector(".pb-ab"); if (ab) ab.click(); else e.remove(); return true; }
    const f = q("#pb-fenster"); if (f) { f.remove(); return true; }
    const g = q("#pb-gross"); if (g) { g.remove(); return true; }
    return alt.apply(this, arguments);
  })(einenSchrittZurueck);
  const kopfBild = document.createElement("span"); kopfBild.id = "pb-kopf"; kopfBild.className = "pb-av eckig weg";
  kopfBild.setAttribute("role", "button"); kopfBild.setAttribute("aria-label", "Chat-Einstellungen");
  { const k = q("#t-chat .menue-kopf"); if (k) { if (getComputedStyle(k).position === "static") k.style.position = "relative"; k.appendChild(kopfBild);
    const n = document.createElement("span"); n.id = "pb-nebel"; n.setAttribute("aria-hidden", "true"); n.innerHTML = "<i class='n1'></i><i class='n2'></i>"; k.appendChild(n); } }
  function kopfSetzen() {
    const adr = typeof offenerChat !== "undefined" ? offenerChat : null;
    const zeigen = !!adr && adr !== CHAT_MEHRERE && !q("#t-chat").classList.contains("weg");
    kopfBild.classList.toggle("weg", !zeigen);
    q("#t-chat").classList.toggle("pb-mit-bild", zeigen);
    if (!zeigen) return;
    let i = kopfBild.querySelector("img"); if (!i) { i = document.createElement("img"); i.alt = ""; i.draggable = false; kopfBild.appendChild(i); }
    q("#t-chat").classList.toggle("gold-chat", farbeVon(adr) === "gold");
    if (window.caStreifenFuellen) window.caStreifenFuellen(i, adr, true, false); else fuellen(kopfBild, adr);
    nebelMessen();
  }
  function nebelMessen() {
    const t = q("#t-chat"), k = kopfBild.parentElement, b = q("#blasen");
    if (!t || !k || !b || !t.classList.contains("pb-mit-bild")) return;
    const kh = k.offsetHeight + "px", bt = Math.floor(b.getBoundingClientRect().top - k.getBoundingClientRect().top) + "px";
    if (t.style.getPropertyValue("--pb-kh") !== kh) t.style.setProperty("--pb-kh", kh);
    if (t.style.getPropertyValue("--pb-bt") !== bt) t.style.setProperty("--pb-bt", bt);
  }
  setInterval(() => { if (!document.hidden) nebelMessen(); }, 400);
  window.addEventListener("resize", nebelMessen);
  kopfBild.addEventListener("click", (e) => { e.stopPropagation(); const adr = typeof offenerChat !== "undefined" ? offenerChat : null; if (adr && !systemChat(adr)) gross(adr, nameVon(adr)); });
  { const n = q("#chat-name"), alt = n && n.onclick;
    if (n) n.onclick = function (e) {
      if (q("#t-chat").classList.contains("pb-mit-bild")) { const r = q("#b-chat-leeren"); if (r && r.onclick) r.onclick(e); return; }
      return alt ? alt.apply(this, arguments) : undefined;
    }; }
  window.addEventListener("resize", kopfSetzen);
  chatOeffnen = ((alt) => function () { const w = alt.apply(this, arguments); try { kopfSetzen(); setTimeout(kopfSetzen, 120); } catch (x) {   } return w; })(chatOeffnen);

  function listeFuellen() {
    for (const z of document.querySelectorAll("#chat-liste .chat-zeile[data-adr]")) {
      const r = z.querySelector(".chat-rechts"), u = z.querySelector(".chat-unter"), zeit = r && r.querySelector(".chat-zeit");
      if (u && zeit && !u.classList.contains("pb-zeile")) {
        const t = document.createElement("span"); t.className = "pb-utext";
        while (u.firstChild) t.appendChild(u.firstChild);
        u.appendChild(t); u.appendChild(zeit); u.classList.add("pb-zeile");
      }
      if (!r || r.querySelector(".pb-av, .pb-platz")) continue;
      if (systemChat(z.dataset.adr)) {
        const p = document.createElement("span"); p.className = "pb-platz"; p.setAttribute("aria-hidden", "true");
        r.insertBefore(p, r.firstChild); continue;
      }
      r.insertBefore(avatar(z.dataset.adr, "pb-liste eckig"), r.firstChild);
    }
  }
  chatListeZeigen = ((alt) => function () { const w = alt.apply(this, arguments); try { listeFuellen(); } catch (x) {   } return w; })(chatListeZeigen);
  kontakteZeigen = ((alt) => function () {
    const w = alt.apply(this, arguments);
    try { for (const z of document.querySelectorAll("#kontaktliste .kon-zeile[data-adr]")) { inRing(z.querySelector(".kk-ring"), z.dataset.adr); z.classList.toggle("kk-gold", farbeVon(z.dataset.adr) === "gold"); } } catch (x) {   }
    return w;
  })(kontakteZeigen);
  if (window.kontaktFenster) {
    const alt = window.kontaktFenster;
    window.kontaktFenster = function (adr) { const w = alt.apply(this, arguments); try { q("#kf-box").classList.toggle("kf-gold", farbeVon(adr) === "gold"); } catch (x) {   } try { const r = q("#kf-box .kf-ring"); inRing(r, adr); if (r) r.onclick = () => gross(adr, nameVon(adr)); } catch (x) {   } return w; };
  }
  if (window.chatEinstellungen) {
    const alt = window.chatEinstellungen;
    window.chatEinstellungen = function () {
      const w = alt.apply(this, arguments);
      try {
        const adr = typeof offenerChat !== "undefined" ? offenerChat : null, r = q("#kf-box .kf-ring");
        if (adr && r && !systemChat(adr) && !q("#t-chat").classList.contains("weg")) { inRing(r, adr); r.style.cursor = "pointer"; r.onclick = () => gross(adr, nameVon(adr)); }
      } catch (x) {   }
      return w;
    };
  }
  if (window.gruppeFenster) {
    const alt = window.gruppeFenster;
    window.gruppeFenster = function (adr) { const w = alt.apply(this, arguments); try { const r = q("#kf-box .kf-ring"); inRing(r, adr); if (r) r.onclick = () => gross(adr, nameVon(adr)); } catch (x) {   } return w; };
  }
  function allesAuffrischen(adr) {
    try { if (!q("#t-chats").classList.contains("weg")) chatListeZeigen(); } catch (x) {   }
    try { if (!q("#t-kon").classList.contains("weg")) kontakteZeigen(); } catch (x) {   }
    try { if (!adr || offenerChat === adr) kopfSetzen(); } catch (x) {   }
    try { const m = q("#m-pb"); if (m) fuellen(m, meineAdresse); } catch (x) {   }
  }

  const empfaengerOk = (k) => k && k.pub && !k.getrennt && !wartetAufAnnahme(k) && !(typeof istGesperrt === "function" && istGesperrt(k.adresse));
  function eigenesPaket() { const m = meins(); return { b: (m && m.b) || "", v: (m && Number(m.v)) || 0, s: streifenWerte(m && m.s), n: String(meinName || "").slice(0, 48) }; }
  async function anKontakt(k, x) {
    const paket = await paketBauen(k, "y", x);
    if (!paket || paket.length > PAKET_GROSS_MAX) return false;
    const a = await ruf("/api/senden", { an: k.adresse, code: paket, still: true });
    return !!(a && a.ok);
  }
  let laeuft = false;
  async function verteilen() {
    if (laeuft) return; laeuft = true;
    try {
      const x = eigenesPaket(); if (!x) return;
      for (const k of kontakte.filter(empfaengerOk)) {
        if (k.pbv === x.v && k.pbn === x.n) continue;
        try { if (await anKontakt(k, x)) { k.pbv = x.v; k.pbn = x.n; schreib("kontakte", kontakte); } } catch (e) {   }
      }
    } finally { laeuft = false; }
  }
  let nachUhr = 0;
  window.profilbildNachziehen = function (k) {
    const x = eigenesPaket(); if (!x || !k || k.fremd || (k.pbv === x.v && k.pbn === x.n) || !empfaengerOk(k)) return;
    clearTimeout(nachUhr); nachUhr = setTimeout(verteilen, 4000);
  };

  window.profilbildEmpfangen = function (auf) {
    if (!auf || !auf.k || auf.k.fremd || !auf.inhalt) return false;
    {
      const k = auf.k, n = typeof auf.inhalt.n === "string" ? (typeof nameSauber === "function" ? nameSauber(auf.inhalt.n) : auf.inhalt.n).trim().slice(0, 48) : "";
      if (n && n !== k.name && k.pub && GOLD_NUMMERN.length) sicherheitsnummer(k.adresse, k.pub).then((nr) => {
        if (GOLD_NUMMERN.indexOf(nr) < 0) return;
        k.name = n; schreib("kontakte", kontakte);
        try { allesAuffrischen(k.adresse); } catch (x) {   }
        try { if (offenerChat === k.adresse && !q("#t-chat").classList.contains("weg")) { q("#chat-name").textContent = n; blasenZeigen(true); } } catch (x) {   }
      }).catch(() => {   });
    }
    const b = auf.inhalt.b === "" ? "" : auf.inhalt.b, v = Number(auf.inhalt.v) || 0;
    if (b !== "" && !gueltig(b)) return false;
    const alle = fremde(), alt = alle[auf.k.adresse];
    if (alt && Number(alt.v) >= v) return false;
    if (b) alle[auf.k.adresse] = { b, v, s: streifenWerte(auf.inhalt.s) }; else delete alle[auf.k.adresse];
    schreib("profilbilder", alle);
    allesAuffrischen(auf.k.adresse);
    return true;
  };
  window.gruppenbildEmpfangen = function (auf) {
    if (!auf || !auf.k || auf.k.fremd || !auf.g || !auf.inhalt) return false;
    const g = gruppen.find((x) => x.id === auf.g.id);
    if (!g || g.m.indexOf(auf.k.adresse) < 0) return false;
    const b = auf.inhalt.b === "" ? "" : auf.inhalt.b, v = Number(auf.inhalt.v) || 0;
    if (b !== "" && !gueltig(b)) return false;
    const alle = gruppenB(), alt = alle[g.id];
    if (alt && Number(alt.v) >= v) return false;
    if (b) alle[g.id] = { b, v, s: streifenWerte(auf.inhalt.s) }; else delete alle[g.id];
    schreib("gruppenbilder", alle);
    allesAuffrischen("g:" + g.id);
    return true;
  };

  function maske(quelle, titel, knopf, fertig, merken) {
    const o = document.createElement("div"); o.id = "pb-edit"; o.setAttribute("role", "dialog");
    o.innerHTML = "<h3></h3><div id='pb-buehne'><canvas></canvas><div class='pb-rahmen'></div></div>" +
      "<input id='pb-zoom' type='range' min='1' max='4' step='0.01' value='1' aria-label='Größe'>" +
      "<p>Mit einem Finger verschieben, mit zwei Fingern größer oder kleiner.</p>" +
      "<div class='pb-reihe'><button type='button' class='pb-drehen'>Um 90° drehen</button></div>" +
      "<div class='pb-reihe'><button type='button' class='pb-ab'>Abbrechen</button><button type='button' class='pb-ok ja'></button></div>";
    o.querySelector("h3").textContent = titel; o.querySelector(".pb-ok").textContent = knopf;
    document.body.appendChild(o);
    const buehne = o.querySelector("#pb-buehne"), cv = buehne.querySelector("canvas"), ctx = cv.getContext("2d");
    const zoom = o.querySelector("#pb-zoom"), ok = o.querySelector(".pb-ok");
    let iw = quelle.naturalWidth || quelle.width, ih = quelle.naturalHeight || quelle.height;
    let grund = 1 / Math.min(iw, ih), gedreht = false;
    let s = 1, x = 0, y = 0;
    const W = () => buehne.clientWidth;
    function zeichnen() {
      const w = W(), dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, w);
      const f = grund * s * w, bw = iw * f, bh = ih * f;
      ctx.drawImage(quelle, w / 2 + x - bw / 2, w / 2 + y - bh / 2, bw, bh);
    }
    function begrenzen() {
      const w = W(), f = grund * s * w, bw = iw * f, bh = ih * f;
      const mx = Math.max(0, (bw - w) / 2), my = Math.max(0, (bh - w) / 2);
      x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
    }
    zoom.oninput = () => { s = Number(zoom.value) || 1; begrenzen(); zeichnen(); };
    o.querySelector(".pb-drehen").onclick = () => {
      if (!window.leinwandDrehen) return;
      quelle = window.leinwandDrehen(quelle, 90); gedreht = true;
      iw = quelle.width; ih = quelle.height; grund = 1 / Math.min(iw, ih); s = 1; x = 0; y = 0; zoom.value = "1"; zeichnen();
    };
    const finger = new Map(); let abstand0 = 0, s0 = 1;
    buehne.addEventListener("pointerdown", (e) => { try { buehne.setPointerCapture(e.pointerId); } catch (x2) {   } finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) { const [a, b] = [...finger.values()]; abstand0 = Math.hypot(a.x - b.x, a.y - b.y); s0 = s; } });
    buehne.addEventListener("pointermove", (e) => {
      if (!finger.has(e.pointerId)) return;
      const alt = finger.get(e.pointerId), neu = { x: e.clientX, y: e.clientY }; finger.set(e.pointerId, neu);
      if (finger.size === 1) { x += neu.x - alt.x; y += neu.y - alt.y; }
      else if (finger.size === 2 && abstand0) { const [a, b] = [...finger.values()]; s = Math.min(4, Math.max(1, s0 * Math.hypot(a.x - b.x, a.y - b.y) / abstand0)); zoom.value = String(s); }
      begrenzen(); zeichnen();
    });
    const los = (e) => { finger.delete(e.pointerId); if (finger.size < 2) abstand0 = 0; };
    buehne.addEventListener("pointerup", los); buehne.addEventListener("pointercancel", los);
    const zu = () => o.remove();
    o.querySelector(".pb-ab").onclick = zu;
    ok.onclick = () => {
      const w = W(), aus = document.createElement("canvas"); aus.width = GROESSE; aus.height = GROESSE;
      const c = aus.getContext("2d"), k = GROESSE / w, f = grund * s * w * k, bw = iw * f, bh = ih * f;
      c.fillStyle = "#000"; c.fillRect(0, 0, GROESSE, GROESSE);
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
      c.drawImage(quelle, GROESSE / 2 + x * k - bw / 2, GROESSE / 2 + y * k - bh / 2, bw, bh);
      let b = aus.toDataURL("image/jpeg", .85);
      for (const g of [.75, .62, .5]) if (b.length >= MAX_LAENGE) b = aus.toDataURL("image/jpeg", g);
      if (gedreht && merken) quelleMerken(quelle);
      zu(); fertig(b);
    };
    requestAnimationFrame(zeichnen);
  }
  function kamera(titel, knopf, fertig, merken) {
    if (window.fotoKameraProfil) window.fotoKameraProfil((c) => { if (merken) quelleMerken(c); maske(c, titel, knopf, fertig, merken); });
  }
  const QUELLE = "pb_quelle";
  function quelleMerken(c) {
    try {
      const m = 1280 / Math.max(c.width, c.height), k = m < 1 ? document.createElement("canvas") : c;
      if (m < 1) { k.width = Math.round(c.width * m); k.height = Math.round(c.height * m); const x = k.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, k.width, k.height); }
      k.toBlob((b) => { if (b) tonLegen(QUELLE, b).catch(() => {   }); }, "image/jpeg", .88);
    } catch (x) {   }
  }
  async function quelleLaden() {
    let blob = null;
    try { blob = await tonHolen(QUELLE); } catch (x) { blob = null; }
    const src = blob ? URL.createObjectURL(blob) : bildVon(meineAdresse);
    if (!src) return null;
    return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  }
  function eigenesSetzen(b) {
    schreib("profilbild_ich", { b, v: Date.now(), s: Object.assign({}, STREIFEN) });
    allesAuffrischen();
    melde(b ? "Profilbild geändert ✓ – geht verschlüsselt an deine Kontakte" : "Profilbild entfernt ✓", "ok");
    verteilen();
  }
  function neues() { kamera("Profilbild", "Profilbild ändern", (b) => { eigenesSetzen(b); if (b) streifenFenster(); }, true); }
  function aendern(adr) {
    const grp = adr && istGruppe(adr) ? gruppeVon(adr) : null, wer = grp ? "g:" + grp.id : meineAdresse;
    const hat = !!bildVon(wer), titel = grp ? "Gruppenbild" : "Profilbild";
    const o = document.createElement("div"); o.id = "pb-fenster"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", titel);
    o.innerHTML = "<h3></h3><div class='pb-platz-gross'></div><p></p>" +
      "<div class='pb-reihe'><button type='button' class='pb-neu ja'></button>" + (hat ? "<button type='button' class='pb-weg rot'>Entfernen</button>" : "") + "</div>" +
      (hat ? "<div class='pb-reihe'><button type='button' class='pb-str'>Foto-Streifen einstellen</button></div>" : "") +
      "<div class='pb-reihe'><button type='button' class='pb-zu'>Schließen</button></div>";
    o.querySelector("h3").textContent = grp ? titel + " · " + grp.name : titel;
    o.querySelector(".pb-neu").textContent = grp ? "Neues Gruppenbild" : "Neues Profilbild";
    const bild = avatar(wer, "eckig"); bild.setAttribute("role", "button"); bild.setAttribute("aria-label", "Bild neu ausrichten");
    o.querySelector(".pb-platz-gross").replaceWith(bild);
    o.querySelector("p").textContent = hat ? "Bild antippen, um es zu vergrößern oder einen anderen Ausschnitt zu wählen."
      : grp ? "Noch kein Gruppenbild – geht verschlüsselt nur an die Mitglieder." : "Noch kein Profilbild – freiwillig, geht verschlüsselt nur an deine Kontakte.";
    const zu = () => o.remove();
    const neu = () => (grp ? gruppeNeu(wer) : neues());
    bild.onclick = async () => {
      if (!hat) { zu(); neu(); return; }
      if (grp) {
        const i = new Image(); i.onload = () => { zu(); maske(i, titel, "Gruppenbild ändern", (b) => { const e = gruppenB()[grp.id]; gruppeSetzen(wer, b, e && e.s); }); }; i.src = bildVon(wer); return;
      }
      const q2 = await quelleLaden(); if (!q2) { zu(); neues(); return; }
      zu(); maske(q2, "Profilbild", "Profilbild ändern", eigenesSetzen, true);
    };
    o.querySelector(".pb-neu").onclick = () => { zu(); neu(); };
    const w = o.querySelector(".pb-weg"); if (w) w.onclick = () => { zu(); if (grp) window.gruppenbildEntfernen(wer); else entfernen(); };
    const sb = o.querySelector(".pb-str"); if (sb) sb.onclick = () => { zu(); streifenFenster(grp ? wer : undefined); };
    o.querySelector(".pb-zu").onclick = zu;
    o.addEventListener("click", (e) => { if (e.target === o) zu(); });
    document.body.appendChild(o);
  }
  function streifenFenster(adr) {
    const grp = adr && istGruppe(adr) ? gruppeVon(adr) : null;
    const m = grp ? gruppenB()[grp.id] : meins(); if (!m || !m.b) return;
    const w = streifenWerte(m.s);
    const o = document.createElement("div"); o.id = "pb-fenster"; o.className = "pb-str-fenster"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Foto-Streifen");
    o.innerHTML = "<h3>Foto-Streifen</h3><p>So sehen deine Kontakte dein Bild im Reiter Chats.</p>" +
      "<div class='pb-sv'><img alt=''><span><b></b><small>↙ Nachricht</small></span></div>" +
      "<label class='pb-rg'><span>Verzerren</span><input type='range' data-k='d' min='0' max='100'></label>" +
      "<label class='pb-rg'><span>Fokus oben/unten</span><input type='range' data-k='y' min='0' max='100'></label>" +
      "<label class='pb-rg'><span>Fokus links/rechts</span><input type='range' data-k='x' min='0' max='100'></label>" +
      "<label class='pb-rg'><span>Zoom</span><input type='range' data-k='z' min='100' max='220'></label>" +
      "<div class='pb-reihe'><button type='button' class='pb-ab'>Abbrechen</button><button type='button' class='pb-ok ja'>Speichern</button></div>";
    o.querySelector(".pb-sv b").textContent = grp ? grp.name : (meinName || "Du");
    if (grp) o.querySelector("p").textContent = "So sehen alle Mitglieder das Gruppenbild im Reiter Chats.";
    const ziel = o.querySelector(".pb-sv img"), img = new Image();
    let uhr = 0;
    const zeichnen = () => { if (!img.naturalWidth) return; try { ziel.src = streifenBild(img, w, true, 7).toDataURL("image/png"); } catch (x) {   } };
    img.onload = zeichnen; img.src = m.b;
    o.querySelectorAll("input[data-k]").forEach((e) => {
      e.value = String(w[e.dataset.k]);
      e.addEventListener("input", () => { w[e.dataset.k] = Number(e.value); cancelAnimationFrame(uhr); uhr = requestAnimationFrame(zeichnen); });
    });
    const zu = () => o.remove();
    o.querySelector(".pb-ab").onclick = zu;
    o.querySelector(".pb-ok").onclick = () => {
      zu();
      if (grp) { gruppeSetzen("g:" + grp.id, m.b, streifenWerte(w), true); return; }
      schreib("profilbild_ich", { b: m.b, v: Date.now(), s: streifenWerte(w) });
      allesAuffrischen();
      melde("Foto-Streifen gespeichert ✓ – geht verschlüsselt an deine Kontakte", "ok");
      verteilen();
    };
    document.body.appendChild(o);
  }
  async function entfernen() {
    const m = meins(); if (!m || !m.b) return;
    if (await bestaetigen("Profilbild entfernen?", "Deine Kontakte sehen dann wieder deinen Namen in OFFK3Y-Schrift.", "Entfernen")) {
      eigenesSetzen("");
      try { await tonTat("readwrite", (st) => st.delete(QUELLE)); } catch (x) {   }
    }
  }
  window.profilbildAendern = () => aendern();
  async function gruppeSetzen(adr, b, s, nurStreifen) {
    const g = gruppeVon(adr); if (!g) return;
    const v = Date.now(), alle = gruppenB(), sw = streifenWerte(s);
    if (b) alle[g.id] = { b, v, s: sw }; else delete alle[g.id];
    schreib("gruppenbilder", alle);
    allesAuffrischen(adr);
    melde(nurStreifen ? "Foto-Streifen gespeichert ✓" : b ? "Gruppenbild geändert ✓" : "Gruppenbild entfernt ✓", "ok");
    try { await anGruppe(g, "w", { b, v, s: sw }, null, true); } catch (x) {   }
  }
  function gruppeNeu(adr) { const g = gruppeVon(adr); if (g) kamera("Gruppenbild · " + g.name, "Gruppenbild ändern", (b) => { gruppeSetzen(adr, b); if (b) streifenFenster(adr); }); }
  window.gruppenbildAendern = (adr) => { if (gruppeVon(adr)) aendern(adr); };
  window.gruppenbildEntfernen = async (adr) => {
    if (await bestaetigen("Gruppenbild entfernen?", "Alle Mitglieder sehen dann wieder den Gruppennamen in OFFK3Y-Schrift.", "Entfernen")) gruppeSetzen(adr, "");
  };

  { const reihe = q("#s-menue .m4 .m4-reihe");
    if (reihe) {
      const m = avatar(meineAdresse, "eckig"); m.id = "m-pb"; m.setAttribute("role", "button"); m.setAttribute("aria-label", "Profilbild ändern");
      m.onclick = () => aendern();
      try { langDruck(m, () => entfernen()); } catch (x) {   }
      reihe.insertBefore(m, reihe.firstChild);
      reihe.classList.add("m4-ich");
      const code = q("#m-code"), karte = q("#s-menue .m4"), h = karte && karte.previousElementSibling;
      if (code && h && h.tagName === "H2") { code.classList.add("m4-qr-kopf", "sx-frei"); h.appendChild(code); }
    }
    const n = q("#m-name"), t = n && n.parentNode;
    if (t && !t.querySelector(".m4-namebox")) {
      const box = document.createElement("div"); box.className = "m4-namebox"; box.setAttribute("role", "button"); box.setAttribute("aria-label", "Name ändern");
      t.insertBefore(box, n); box.appendChild(n);
      const u = t.querySelector(":scope > .m4-unter"); if (u) box.appendChild(u);
      box.onclick = () => meinNameAendern();
    }
    const ich = q("#s-menue .m4 .m4-reihe.m4-ich"), nr = q("#m-nummer");
    if (ich && nr && !nr.closest(".m4-nr-feld")) {
      const alt = nr.closest(".m8-zeile") || nr.closest(".m4-reihe"), u = nr.parentNode.querySelector(":scope > .m4-unter");
      const feld = document.createElement("div"); feld.className = "m4-nr-feld";
      feld.appendChild(nr);
      if (u) { u.textContent = "Sicherheitsnummer"; feld.appendChild(u); }
      ich.appendChild(feld);
      if (alt && alt !== ich && !alt.contains(ich)) alt.remove();
    } }
  async function meinNameAendern() {
    const neu = await nameFragen("Name ändern", meinName);
    if (!neu || neu === meinName) return;
    meinName = (typeof nameSauber === "function" ? nameSauber(neu) : neu).slice(0, 48) || neu.slice(0, 48);
    schreib("name", meinName);
    menueFuellen();
    melde("Name gespeichert ✓ – zeig deinen Code nochmal, damit andere den neuen Namen bekommen.", "ok");
    try { verteilen(); } catch (x) {   }
  }
  window.meinNameAendern = meinNameAendern;
  menueFuellen = ((alt) => function () { const w = alt.apply(this, arguments); try { const m = q("#m-pb"); if (m) fuellen(m, meineAdresse); } catch (x) {   } return w; })(menueFuellen);
  {
    const t = q("#m-tarn");
    if (t) {
      t.checked = tarnAn();
      t.onchange = () => {
        schreib("tarnmodus", t.checked);
        try { chatListeZeigen(); } catch (x) {   }
        try { kontakteZeigen(); } catch (x) {   }
        try { oeffListeZeigen(); } catch (x) {   }
        allesAuffrischen();
        melde(t.checked ? "Tarnmodus an – keine Profilfotos mehr, nur Namen" : "Tarnmodus aus – Profilfotos werden wieder gezeigt", "ok");
      };
      menueFuellen = ((alt) => function () { const w = alt.apply(this, arguments); try { t.checked = tarnAn(); } catch (x) {   } return w; })(menueFuellen);
    }
  }
  setTimeout(verteilen, 8000);
  setTimeout(() => { try { for (const k of kontakte) istGold(k.adresse); } catch (x) {   } }, 400);
})();
