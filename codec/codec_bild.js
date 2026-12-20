(function () {
  "use strict";
  const LOOK = { ton: .67, hell: -2, kontrast: 1.25, vign: .55, korn: .35, rgb: 2, code: .2 };
  const NACHT = [[2, 1, 0], [34, 22, 4], [150, 100, 18], [255, 228, 154]];
  const GOLD = "242,181,58";
  function verlauf(l) {
    const P = NACHT, p = Math.min(.9999, Math.max(0, l)) * (P.length - 1), i = Math.floor(p), f = p - i, a = P[i], b = P[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function zufall(seed) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  const SAUM_GOLD = { a: [.8, .4, .14], b: [.82, .66, .36] };
  function lookAnwenden(g, W, H, cx, seed, auslauf, ohneCode, saum) {
    if (saum === undefined) saum = SAUM_GOLD;
    const d = g.getImageData(0, 0, W, H), p = d.data, quelle = new Uint8ClampedArray(p);
    const rnd = zufall(seed), cy = H * .45, rmax = Math.hypot(Math.max(cx, W - cx), H * .6), ver = Math.round(LOOK.rgb * W / 242), korn = LOOK.korn * 60;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r, gg, b;
      if (saum) { r = p[i]; gg = p[i + 1]; b = p[i + 2]; } else { r = quelle[(y * W + Math.min(W - 1, x + ver)) * 4]; gg = p[i + 1]; b = quelle[(y * W + Math.max(0, x - ver)) * 4 + 2]; }
      r += LOOK.hell; gg += LOOK.hell; b += LOOK.hell;
      r = (r - 128) * LOOK.kontrast + 128; gg = (gg - 128) * LOOK.kontrast + 128; b = (b - 128) * LOOK.kontrast + 128;
      const t = verlauf((.299 * r + .587 * gg + .114 * b) / 255);
      r += (t[0] - r) * LOOK.ton; gg += (t[1] - gg) * LOOK.ton; b += (t[2] - b) * LOOK.ton;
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
      g.fillStyle = "rgba(" + GOLD + "," + a.toFixed(3) + ")"; g.fillText(HEX[(z() * 16) | 0], x, y);
    }
  }
  const SW = 372, SH = 232;
  function streifenBild(img, links, seed, kopf) {
    const c = document.createElement("canvas"); c.width = SW; c.height = SH;
    const g = c.getContext("2d"), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return c;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, iw, ih, 0, 0, SW, SH);
    lookAnwenden(g, SW, SH, links ? SW * .35 : SW * .65, seed, kopf ? "" : links ? "l" : "r");
    if (kopf) kopfAuslauf(g);
    return c;
  }
  function kopfAuslauf(g) {
    g.globalCompositeOperation = "destination-in";
    const h = g.createLinearGradient(0, 0, SW, 0); h.addColorStop(0, "#000"); h.addColorStop(.8, "#000"); h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h; g.fillRect(0, 0, SW, SH);
    const v = g.createLinearGradient(0, 0, 0, SH); v.addColorStop(0, "#000"); v.addColorStop(.78, "#000"); v.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = v; g.fillRect(0, 0, SW, SH);
    g.globalCompositeOperation = "source-over";
  }

  const LAGE = { l: [.34, .5, .54, .6], r: [.66, .5, .54, .6], k: [.37, .48, .6, .48] };
  const nameFertig = new Map();
  const nameFuer = (enc) => String((typeof kontaktName === "function" ? kontaktName(enc) : "") || "?").replace(/\s+/g, " ").trim() || "?";
  function namensBild(enc, art) {
    const name = nameFuer(enc), W = SW, H = SH, key = name + "|" + art;
    if (nameFertig.has(key)) return nameFertig.get(key);
    const Z = (window.strichschrift && window.strichschrift.zeichen) || {}, [mx, my, mb, mh] = LAGE[art] || LAGE.l;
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
    const hMin = H * .1;
    const einZeile = (hh) => { const b = woerter.reduce((s, w, i) => s + w.b + (i ? WORT : 0), 0); return b * hh / 10 <= W * mb ? [{ w: woerter.slice(), b }] : null; };
    const hStd = H * .13;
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
    const grund = g.createRadialGradient(W * mx, H * my, 0, W * mx, H * my, Math.max(W, H) * .7);
    grund.addColorStop(0, "#2a1d06"); grund.addColorStop(1, "#000");
    g.fillStyle = grund; g.fillRect(0, 0, W, H);
    const hoehe = zeilen.length * h + (zeilen.length - 1) * h * .9;
    const malen = (strich, breite, schein) => {
      g.save(); g.strokeStyle = strich; g.fillStyle = strich; g.lineCap = "round"; g.lineJoin = "round";
      if (schein) { g.shadowColor = "rgba(200,140,40,.7)"; g.shadowBlur = h * .5; }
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
              if (strich !== "#000") { g.font = "200 " + Math.round(h * 1.24) + "px -apple-system, 'Segoe UI', Roboto, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(ch, x + ERSATZ * k / 2, y + h); }
              x += ERSATZ * k;
            }
          });
        });
      });
      g.restore();
    };
    try { malen("#e2b86c", aussen, true); malen("#000", innen, false); } catch (x) {   }
    if (anschnitt) {
      const x1 = Math.min(W, W * (mx + mb / 2 + .08)), x0 = x1 - W * mb * .32, v = g.createLinearGradient(x0, 0, x1, 0);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "#000");
      g.fillStyle = v; g.fillRect(x0, 0, x1 - x0, H); g.fillStyle = "#000"; g.fillRect(x1, 0, W - x1, H);
    }
    const u = c.toDataURL("image/png");
    if (nameFertig.size > 200) nameFertig.clear();
    nameFertig.set(key, u); return u;
  }
  const fertig = new Map();
  function streifenFuellen(ziel, enc, links, kopf) {
    const art = kopf ? "k" : links ? "l" : "r", key = nameFuer(enc) + "|" + art;
    if (fertig.has(key)) { ziel.src = fertig.get(key); return; }
    const src = namensBild(enc, art), img = new Image();
    img.onload = () => {
      let seed = 7; for (let i = 0; i < enc.length; i++) seed = (seed * 31 + enc.charCodeAt(i)) | 0;
      try { const u = streifenBild(img, links, seed, kopf).toDataURL("image/png"); if (fertig.size > 200) fertig.clear(); fertig.set(key, u); ziel.src = u; } catch (x) { ziel.src = src; }
    };
    img.src = src;
  }
  window.caStreifenFuellen = streifenFuellen;

  const schildFertig = new Map(), leuchtFertig = new Map();
  window.kopfLeuchtBild = (text, ohne) => { const schl = text + (ohne ? "|ohne" : ""); if (!leuchtFertig.has(schl)) window.kopfSchildBild(text, ohne); return leuchtFertig.get(schl) || ""; };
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
    const grund = g.createRadialGradient(W * .3, H * .55, 0, W * .3, H * .55, W * .7); grund.addColorStop(0, "#2a1d06"); grund.addColorStop(1, "#000");
    g.fillStyle = grund; g.fillRect(0, 0, W, H);
    const malen = (f, lw, schein) => {
      g.save(); g.strokeStyle = f; g.lineCap = g.lineJoin = "round"; if (schein) { g.shadowColor = "rgba(200,140,40,.7)"; g.shadowBlur = H * .1; }
      let x = x0;
      zeichen.forEach((z, i) => { if (i) x += LUECKE * k; const gl = Z[z]; if (!gl) { x += ERSATZ * k; return; }
        g.save(); g.translate(x, y0); g.scale(k, k); g.lineWidth = lw / k; g.stroke(new Path2D(gl.d)); g.restore(); x += gl.b * k; });
      symMalen(g, lw);
      g.restore();
    };
    try { malen("#e2b86c", H * .045, true); malen("#000", H * .018, false); } catch (x) {   }
    lookAnwenden(g, W, H, W * .35, 77, "", true, SAUM_GOLD);
    const u = c.toDataURL("image/jpeg", .9); schildFertig.set(schl, u);
    window.kopfSchildMass = window.kopfSchildMass || {}; window.kopfSchildMass[text] = { x0, y0, k, breite };
    {
      const c2 = document.createElement("canvas"); c2.width = W; c2.height = H; const g2 = c2.getContext("2d");
      g2.strokeStyle = "#dcae5c"; g2.lineCap = g2.lineJoin = "round"; g2.shadowColor = "rgba(200,140,40,.85)"; g2.shadowBlur = H * .07;
      let x = x0;
      zeichen.forEach((z, i) => { if (i) x += LUECKE * k; const gl = Z[z]; if (!gl) { x += ERSATZ * k; return; }
        g2.save(); g2.translate(x, y0); g2.scale(k, k); g2.lineWidth = (H * .05) / k; try { g2.stroke(new Path2D(gl.d)); } catch (e) {   } g2.restore(); x += gl.b * k; });
      symMalen(g2, H * .05);
      leuchtFertig.set(schl, c2.toDataURL("image/png"));
    }
    return u;
  };
})();
