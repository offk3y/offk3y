(function () {
  "use strict";
  if (window.FotoStudio) return;
  const FILTER = [
    ["orig", "Original", {}], ["offk3y", "OFFK3Y", { look: 1 }],
    ["gold", "Gold", { s: 1.25, sep: .35, c: 1.05, b: 1.05, tint: [242, 181, 58, .22, "soft-light"] }], ["noir", "Noir", { gray: 1, c: 1.35, b: .95 }],
    ["vintage", "Vintage", { sep: .5, c: .9, s: .8, b: 1.05, tint: [255, 200, 150, .22, "multiply"] }], ["kuehl", "Kühl", { hue: -10, s: 1.05, tint: [80, 140, 255, .28, "soft-light"] }],
    ["warm", "Warm", { s: 1.1, tint: [255, 140, 60, .3, "soft-light"] }], ["film", "Film", { c: 1.1, s: .85, sep: .15, tint: [0, 70, 80, .16, "screen"] }],
    ["pop", "Pop", { s: 1.7, c: 1.15 }], ["matt", "Matt", { c: .82, b: 1.08, s: .9, tint: [45, 45, 60, .18, "screen"] }],
    ["nacht", "Nacht", { b: .85, c: 1.2, s: .9, tint: [20, 40, 120, .35, "multiply"] }], ["drama", "Drama", { c: 1.5, s: .7, b: .9 }],
    ["retro", "Retro", { sep: .3, hue: -15, s: 1.4, c: 1.1 }], ["silber", "Silber", { gray: .9, c: 1.12, b: 1.1 }],
    ["kino", "Kino", { c: 1.15, s: 1.1, tint: [0, 110, 130, .22, "soft-light"] }], ["polar", "Polar", { b: 1.12, s: .7, hue: 8, tint: [190, 225, 255, .25, "soft-light"] }],
    ["sepia", "Sepia", { sep: 1, c: 1.05 }], ["neon", "Neon", { s: 2, c: 1.2, hue: 20 }],
    ["herbst", "Herbst", { hue: -18, s: 1.2, tint: [200, 110, 30, .25, "soft-light"] }], ["fruehling", "Frühling", { b: 1.08, s: 1.25, tint: [140, 220, 120, .2, "soft-light"] }],
    ["lomo", "Lomo", { c: 1.35, s: 1.35, tint: [255, 230, 120, .15, "overlay"] }], ["mond", "Mondlicht", { b: .9, s: .5, c: 1.1, tint: [70, 90, 200, .3, "soft-light"] }],
    ["rose", "Rosé", { b: 1.05, s: 1.05, tint: [255, 140, 170, .22, "soft-light"] }]
  ].map(([id, name, p]) => ({ id, name, p }));
  const REGLER = [["hell", "Helligkeit", -100], ["kontrast", "Kontrast", -100], ["saett", "Sättigung", -100], ["waerme", "Wärme", -100], ["farbton", "Farbton", -100], ["fade", "Verblassen", 0]];
  const EFFEKTE = [["vignette", "Vignette"], ["korn", "Körnung"], ["licht", "Lichteinfall"], ["glow", "Glühen"], ["rgb", "RGB-Versatz"], ["weich", "Weichzeichner"]];
  const SCHRIFTEN = [
    ["klar", "Klar", '500 {s}px -apple-system, "SF Pro Text", "Segoe UI", Roboto, sans-serif'],
    ["fett", "Fett", '800 {s}px "Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", Impact, sans-serif'],
    ["elegant", "Elegant", 'italic 500 {s}px Didot, "Bodoni 72", "Times New Roman", Georgia, serif'],
    ["hand", "Hand", '400 {s}px Noteworthy, "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'],
    ["mono", "Mono", '500 {s}px ui-monospace, Menlo, Consolas, monospace']
  ];
  const FARBEN = [["Weiß", "#ffffff"], ["Gold", "#f2b53a"], ["Schwarz", "#111111"], ["Rot", "#ff5d5d"], ["Blau", "#5aa8ff"], ["Grün", "#4ed39a"]];
  const HINTER = [["ohne", "Ohne"], ["band", "Band"], ["blase", "Blase"]];
  const FORMATE = [["orig", "Original", 0], ["11", "1:1", 1], ["45", "4:5", .8], ["43", "4:3", 4 / 3], ["169", "16:9", 16 / 9], ["916", "9:16", 9 / 16]];
  const RAHMEN = [["ohne", "Ohne", [0, 0, 0, 0]], ["weiss", "Weiß", [10, 10, 10, 10], "#ffffff"], ["polaroid", "Polaroid", [12, 12, 56, 12], "#f6f3ec"],
    ["gold", "Gold-Linie", [0, 0, 0, 0]], ["schwarz", "Schwarz", [14, 14, 14, 14], "#000000", "rgba(242,181,58,.5)"], ["rund", "Abgerundet", [0, 0, 0, 0], "", "", 24]];
  const TABS = [
    ["filter", "Filter", '<circle cx="9" cy="9.5" r="4.5"/><circle cx="15" cy="9.5" r="4.5"/><circle cx="12" cy="14.5" r="4.5"/>'],
    ["anpassen", "Anpassen", '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/>'],
    ["effekte", "Effekte", '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>'],
    ["text", "Text", '<path d="M6 6.5h12M12 6.5V19M9.5 19h5"/>'],
    ["drehen", "Drehen", '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>'],
    ["schnitt", "Zuschneiden", '<path d="M7 3v14h14"/><path d="M3 7h14v14"/>'],
    ["rahmen", "Rahmen", '<rect x="4" y="4" width="16" height="16"/><rect x="8" y="8" width="8" height="8"/>']
  ];
  const leer = () => ({ filter: "orig", staerke: 100, adj: { hell: 0, kontrast: 0, saett: 0, waerme: 0, farbton: 0, fade: 0 },
    eff: { vignette: 0, korn: 0, licht: 0, glow: 0, rgb: 0, weich: 0 }, texte: [], wahl: null, rot: 0, fx: 1, fy: 1, gerade: 0, format: "orig", zoom: 100, px: 0, py: 0, rahmen: "ohne" });

  const EINS = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  function mal(a, m) {
    const o = new Array(12);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * m[c] + a[r * 4 + 1] * m[4 + c] + a[r * 4 + 2] * m[8 + c];
      o[r * 4 + 3] = a[r * 4] * m[3] + a[r * 4 + 1] * m[7] + a[r * 4 + 2] * m[11] + a[r * 4 + 3];
    }
    return o;
  }
  const lin = (q) => [q[0], q[1], q[2], 0, q[3], q[4], q[5], 0, q[6], q[7], q[8], 0];
  const mischI = (s, a) => lin(s.map((v, i) => (i % 4 === 0 ? 1 : 0) * (1 - a) + v * a));
  function matrix(p, k, A) {
    const mx = (w, n) => n + ((w === undefined ? n : w) - n) * k;
    let b = mx(p.b, 1), c = mx(p.c, 1), s = mx(p.s, 1), sep = mx(p.sep, 0), hue = mx(p.hue, 0), gray = mx(p.gray, 0);
    if (A) { b *= 1 + A.hell / 200; c *= 1 + A.kontrast / 200; s = Math.max(0, s * (1 + A.saett / 100)); hue += A.farbton * .6; }
    let M = [b, 0, 0, 0, 0, b, 0, 0, 0, 0, b, 0];
    M = mal([c, 0, 0, (.5 - .5 * c) * 255, 0, c, 0, (.5 - .5 * c) * 255, 0, 0, c, (.5 - .5 * c) * 255], M);
    M = mal(lin([.213 + .787 * s, .715 - .715 * s, .072 - .072 * s, .213 - .213 * s, .715 + .285 * s, .072 - .072 * s, .213 - .213 * s, .715 - .715 * s, .072 + .928 * s]), M);
    if (sep) M = mal(mischI([.393, .769, .189, .349, .686, .168, .272, .534, .131], Math.min(1, sep)), M);
    if (gray) M = mal(mischI([.2126, .7152, .0722, .2126, .7152, .0722, .2126, .7152, .0722], Math.min(1, gray)), M);
    if (hue) {
      const t = hue * Math.PI / 180, co = Math.cos(t), si = Math.sin(t);
      M = mal(lin([.213 + co * .787 - si * .213, .715 - co * .715 - si * .715, .072 - co * .072 + si * .928,
        .213 - co * .213 + si * .143, .715 + co * .285 + si * .140, .072 - co * .072 - si * .283,
        .213 - co * .213 - si * .787, .715 - co * .715 + si * .715, .072 + co * .928 + si * .072]), M);
    }
    return M;
  }
  const MISCH = {
    "multiply": (b, c) => b * c, "screen": (b, c) => 1 - (1 - b) * (1 - c),
    "overlay": (b, c) => (b < .5 ? 2 * b * c : 1 - 2 * (1 - b) * (1 - c)),
    "soft-light": (b, c) => (c <= .5 ? b - (1 - 2 * c) * b * (1 - b) : b + (2 * c - 1) * ((b <= .25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b))
  };
  function zufall(seed) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  function boxBlur(d, W, H, r) {
    r = Math.max(1, Math.round(r)); const tmp = new Uint8ClampedArray(d.length);
    const pass = (src, dst, w, h, horiz) => {
      const n = horiz ? w : h, m = horiz ? h : w, sx = horiz ? 4 : w * 4, sy = horiz ? w * 4 : 4, inv = 1 / (2 * r + 1);
      for (let j = 0; j < m; j++) {
        const base = j * sy;
        for (let ch = 0; ch < 4; ch++) {
          let acc = 0;
          for (let i = -r; i <= r; i++) acc += src[base + Math.min(n - 1, Math.max(0, i)) * sx + ch];
          for (let i = 0; i < n; i++) {
            dst[base + i * sx + ch] = acc * inv;
            acc += src[base + Math.min(n - 1, i + r + 1) * sx + ch] - src[base + Math.max(0, i - r) * sx + ch];
          }
        }
      }
    };
    for (let k = 0; k < 3; k++) { pass(d, tmp, W, H, true); pass(tmp, d, W, H, false); }
  }
  const LOOK = { hell: -2, kontrast: 1.25, vign: .55, korn: .35, rgb: 2, code: .2 };
  const NACHT = [[0, 2, 6], [6, 24, 38], [30, 111, 153], [159, 230, 255]], SAUM = { a: [.55, .28, .85], b: [.3, .58, .9] };
  const NACHT_GOLD = [[6, 3, 0], [38, 24, 6], [153, 102, 28], [255, 228, 154]], SAUM_GOLD = { a: [.9, .6, .18], b: [.85, .7, .3] };
  const golden = () => !!(S && S.opt && S.opt.gold);
  function verlaufP(l, P) { const p = Math.min(.9999, Math.max(0, l)) * (P.length - 1), i = Math.floor(p), f = p - i, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  function lookAnwenden(g, W, H) {
    const TON = .42, seed = 4711, d = g.getImageData(0, 0, W, H), p = d.data, q = new Uint8ClampedArray(p), rnd = zufall(seed), cx = W / 2, cy = H * .45;
    const rmax = Math.hypot(Math.max(cx, W - cx), H * .6), ver = Math.round(LOOK.rgb * W / 242), korn = LOOK.korn * 60;
    const hl = (j) => q[j] * .299 + q[j + 1] * .587 + q[j + 2] * .114, gold = golden(), PAL = gold ? NACHT_GOLD : NACHT, SM = gold ? SAUM_GOLD : SAUM;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = (p[i] + LOOK.hell - 128) * LOOK.kontrast + 128, gg = (p[i + 1] + LOOK.hell - 128) * LOOK.kontrast + 128, b = (p[i + 2] + LOOK.hell - 128) * LOOK.kontrast + 128;
      const t = verlaufP((.299 * r + .587 * gg + .114 * b) / 255, PAL);
      r += (t[0] - r) * TON; gg += (t[1] - gg) * TON; b += (t[2] - b) * TON;
      const l0 = hl(i), da = Math.max(0, hl((y * W + Math.min(W - 1, x + ver)) * 4) - l0) * .5, db = Math.max(0, hl((y * W + Math.max(0, x - ver)) * 4) - l0) * .5;
      r += da * SM.a[0] + db * SM.b[0]; gg += da * SM.a[1] + db * SM.b[1]; b += da * SM.a[2] + db * SM.b[2];
      const v = Math.min(1, Math.hypot(x - cx, (y - cy) * 1.6) / rmax), f = 1 - LOOK.vign * v * v * 1.3, n = (rnd() - .5) * korn;
      p[i] = r * f + n; p[i + 1] = gg * f + n; p[i + 2] = b * f + n;
    }
    g.putImageData(d, 0, 0);
    const z = zufall(seed * 7 + 3), HEX = "0123456789ABCDEF", fs = Math.max(9, Math.round(W / 31)), sx = Math.round(fs * 1.07), sy = Math.round(fs * 1.33);
    g.font = "600 " + fs + "px ui-monospace, Menlo, Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    for (let y = Math.round(sy / 2); y < H; y += sy) for (let x = Math.round(sx / 2); x < W; x += sx) {
      const i = (y * W + x) * 4, l = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255, a = (1 - l) * LOOK.code * .55 * (z() < .8 ? 1 : 0);
      if (a < .04) continue;
      g.fillStyle = (gold ? "rgba(242,181,58," : "rgba(60,196,245,") + a.toFixed(3) + ")"; g.fillText(HEX[(z() * 16) | 0], x, y);
    }
  }
  function leinwand(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function verkleinert(q, seite) {
    let c = q, w = q.naturalWidth || q.width, h = q.naturalHeight || q.height;
    const f = Math.min(1, seite / Math.max(w, h)), zw = Math.max(1, Math.round(w * f)), zh = Math.max(1, Math.round(h * f));
    while (w / 2 > zw) { const n = leinwand(w / 2, h / 2); n.getContext("2d").drawImage(c, 0, 0, n.width, n.height); c = n; w = n.width; h = n.height; }
    const e = leinwand(zw, zh), g = e.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, zw, zh); return e;
  }
  function masse(sw, sh, Z, fw) {
    const odd = Z.rot % 2 !== 0, aw = odd ? sh : sw, ah = odd ? sw : sh, q = FORMATE.find((f) => f[0] === Z.format)[2] || aw / ah;
    return { q, fw, fh: fw / q };
  }
  function rendern(quelle, Z, fw, opt) {
    const sw = quelle.width, sh = quelle.height, m = masse(sw, sh, Z, fw), fh = Math.round(m.fh); fw = Math.round(fw);
    const u = fw / 360, ra = RAHMEN.find((r) => r[0] === Z.rahmen) || RAHMEN[0], pad = ra[2].map((x) => Math.round(x * u));
    const c = leinwand(fw + pad[1] + pad[3], fh + pad[0] + pad[2]), g = c.getContext("2d");
    g.fillStyle = ra[3] || "#000"; g.fillRect(0, 0, c.width, c.height);
    if (ra[4]) { g.strokeStyle = ra[4]; g.lineWidth = Math.max(1, u); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, c.width - g.lineWidth, c.height - g.lineWidth); }
    const f = leinwand(fw, fh), fg = f.getContext("2d"), odd = Z.rot % 2 !== 0;
    const a = Math.abs(Z.gerade) * Math.PI / 180, bw = fw * Math.cos(a) + fh * Math.sin(a), bh = fw * Math.sin(a) + fh * Math.cos(a);
    const sk = (odd ? Math.max(bw / sh, bh / sw) : Math.max(bw / sw, bh / sh)) * Z.zoom / 100;
    const ew = (odd ? sh : sw) * sk, eh = (odd ? sw : sh) * sk, spx = Math.max(0, (ew - bw) / 2), spy = Math.max(0, (eh - bh) / 2);
    fg.fillStyle = "#000"; fg.fillRect(0, 0, fw, fh); fg.imageSmoothingQuality = "high";
    fg.translate(fw / 2 + Z.px * spx, fh / 2 + Z.py * spy); fg.rotate((Z.rot * 90 + Z.gerade) * Math.PI / 180); fg.scale(Z.fx * sk, Z.fy * sk);
    fg.drawImage(quelle, -sw / 2, -sh / 2); fg.setTransform(1, 0, 0, 1, 0, 0);
    if (!opt.roh) effekte(fg, fw, fh, Z, u);
    g.save();
    if (ra[5]) { g.beginPath(); rundRect(g, pad[3], pad[0], fw, fh, ra[5] * u); g.clip(); }
    g.drawImage(f, pad[3], pad[0]); g.restore(); f.width = f.height = 0;
    if (Z.rahmen === "gold" && !opt.roh) { g.strokeStyle = "#f2b53a"; g.lineWidth = 1.5 * u; g.strokeRect(pad[3] + 9 * u, pad[0] + 9 * u, fw - 18 * u, fh - 18 * u); }
    const rects = [];
    for (const t of Z.texte) rects.push(textMalen(g, t, pad[3], pad[0], fw, fh, u));
    if (Z.filter === "offk3y" && !opt.roh) marke(g, pad[3], pad[0], fw, fh, u);
    return { c, rects, pad, fw, fh, u };
  }
  function rundRect(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function effekte(g, W, H, Z, u) {
    const p0 = (FILTER.find((x) => x.id === Z.filter) || FILTER[0]).p, k = Z.staerke / 100, A = Z.adj, E = Z.eff;
    const d = g.getImageData(0, 0, W, H), p = d.data;
    if (E.rgb) {
      const dx = Math.round(E.rgb / 12 * u), q = new Uint8ClampedArray(p);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; p[i] = q[(y * W + Math.min(W - 1, Math.max(0, x - dx))) * 4]; const j = (y * W + Math.min(W - 1, Math.max(0, x + dx))) * 4; p[i + 1] = q[j + 1]; p[i + 2] = q[j + 2]; }
    }
    if (E.weich) boxBlur(p, W, H, E.weich / 25 * u);
    const M = matrix(p0, k, A);
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], gg = p[i + 1], b = p[i + 2];
      p[i] = M[0] * r + M[1] * gg + M[2] * b + M[3]; p[i + 1] = M[4] * r + M[5] * gg + M[6] * b + M[7]; p[i + 2] = M[8] * r + M[9] * gg + M[10] * b + M[11];
    }
    if (E.glow) {
      const q = new Uint8ClampedArray(p); boxBlur(q, W, H, 10 * u); const o = E.glow / 100;
      for (let i = 0; i < p.length; i += 4) for (let ch = 0; ch < 3; ch++) { const b = p[i + ch] / 255, cc = Math.min(1, q[i + ch] * 1.3 / 255); p[i + ch] = 255 * (b + (MISCH.screen(b, cc) - b) * o); }
    }
    const flach = [];
    if (p0.tint) flach.push([p0.tint[0], p0.tint[1], p0.tint[2], p0.tint[3] * k, p0.tint[4]]);
    if (A.waerme) flach.push(A.waerme > 0 ? [255, 150, 40, A.waerme / 160, "soft-light"] : [40, 120, 255, -A.waerme / 160, "soft-light"]);
    if (A.fade) flach.push([70, 68, 80, A.fade / 110, "screen"]);
    for (const [r0, g0, b0, o, mo] of flach) {
      const fn = MISCH[mo], c = [r0 / 255, g0 / 255, b0 / 255];
      for (let i = 0; i < p.length; i += 4) for (let ch = 0; ch < 3; ch++) { const b = p[i + ch] / 255; p[i + ch] = 255 * (b + (fn(b, c[ch]) - b) * o); }
    }
    if (E.licht || E.vignette || E.korn) {
      const op = E.licht / 100, va = E.vignette / 100 * .85, ko = E.korn / 100 * .7, rnd = zufall(99);
      const t0 = 115 * Math.PI / 180, dx = Math.sin(t0), dy = -Math.cos(t0), len = Math.abs(W * dx) + Math.abs(H * dy), rx = W / 2 * Math.SQRT2, ry = H / 2 * Math.SQRT2;
      const ST = [[.35, 255, 120, 40, 0], [.68, 255, 110, 40, .75], [1, 255, 225, 140, .95]];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (op) {
          const t = ((x - W / 2) * dx + (y - H / 2) * dy) / len + .5;
          if (t > ST[0][0]) {
            const s = t < ST[1][0] ? 0 : 1, A0 = ST[s], A1 = ST[s + 1], f = Math.min(1, (t - A0[0]) / (A1[0] - A0[0]));
            const al = (A0[4] + (A1[4] - A0[4]) * f) * op;
            for (let ch = 0; ch < 3; ch++) { const b = p[i + ch] / 255, cc = (A0[1 + ch] + (A1[1 + ch] - A0[1 + ch]) * f) / 255; p[i + ch] = 255 * (b + (MISCH.screen(b, cc) - b) * al); }
          }
        }
        if (va) { const dd = Math.sqrt(((x - W / 2) / rx) ** 2 + ((y - H / 2) / ry) ** 2), t = Math.min(1, Math.max(0, (dd - .45) / .55)), m = 1 - va * t; p[i] *= m; p[i + 1] *= m; p[i + 2] *= m; }
        if (ko) { const n = rnd(); for (let ch = 0; ch < 3; ch++) { const b = p[i + ch] / 255; p[i + ch] = 255 * (b + (MISCH.overlay(b, n) - b) * ko); } }
      }
    }
    g.putImageData(d, 0, 0);
  }
  function textMalen(g, t, ox, oy, fw, fh, u) {
    const s = SCHRIFTEN.find((x) => x[0] === t.schrift) || SCHRIFTEN[0], gr = t.groesse * u, blase = t.hinter === "blase";
    g.font = s[2].replace("{s}", gr.toFixed(1)); g.textBaseline = "middle"; g.textAlign = "center";
    const tw = g.measureText(t.text || " ").width, px = (t.hinter === "ohne" ? 4 : 14) * u, py = (t.hinter === "ohne" ? 2 : 8) * u;
    const w = tw + 2 * px, h = gr * 1.15 + 2 * py, cx = ox + fw * t.x / 100, cy = oy + fh * t.y / 100;
    if (t.hinter !== "ohne") {
      g.fillStyle = blase ? "#ffffff" : "rgba(0,0,0,.55)"; g.beginPath(); rundRect(g, cx - w / 2, cy - h / 2, w, h, blase ? Math.min(18 * u, h / 2) : 0.01); g.fill();
      if (blase) { g.save(); g.translate(cx - w / 2 + 29 * u, cy + h / 2); g.rotate(Math.PI / 4); g.fillRect(-7 * u, -7 * u, 14 * u, 14 * u); g.restore(); }
    } else { g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 6 * u; g.shadowOffsetY = u; }
    g.fillStyle = blase ? "#111111" : t.farbe; g.fillText(t.text, cx, cy);
    g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
    return { id: t.id, x: cx - w / 2, y: cy - h / 2, w, h };
  }
  function marke(g, ox, oy, fw, fh, u) {
    const gr = Math.max(10 * u, fw * .045), sp = gr * .24, txt = "OFFK3Y";
    g.font = "600 " + gr.toFixed(1) + "px ui-monospace, Menlo, Consolas, monospace"; g.textBaseline = "alphabetic"; g.textAlign = "left";
    const breite = Array.from(txt).reduce((s, ch) => s + g.measureText(ch).width + sp, 0) - sp;
    let x = ox + fw - fw * .04 - breite; const y = oy + fh - fh * .03 - gr * .12;
    const gold = golden();
    g.shadowColor = gold ? "rgba(242,181,58,.9)" : "rgba(60,196,245,.9)"; g.shadowBlur = 8 * u; g.fillStyle = gold ? "#ffe49a" : "#bfefff";
    for (const ch of txt) { g.fillText(ch, x, y); x += g.measureText(ch).width + sp; }
    g.shadowColor = "transparent"; g.shadowBlur = 0;
  }

  const CSS = `#fst{position:fixed;inset:0;z-index:2147483000;background:#000;color:var(--ok-weiss,#fbf3e2);display:flex;flex-direction:column;font:15px/1.4 -apple-system,"Segoe UI",Roboto,sans-serif;
  padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#fst.weg{display:none}#fst *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
#fst button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;margin:0;min-height:0;box-shadow:none;border-radius:0;width:auto}
#fst .fst-etk{font:500 10px ui-monospace,"SF Mono",Menlo,Consolas,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--ok-eis,#f2b53a)}
#fst .fst-oben{height:48px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 12px}
#fst .fst-t{padding:14px 6px;min-width:88px;text-align:left}#fst .fst-t.gold{color:var(--ok-eis-hell,#ffe49a);text-align:right}
#fst .fst-sym{display:flex;flex-direction:column;align-items:center;gap:5px;min-width:60px;padding:6px 2px;color:var(--ok-weiss,#fbf3e2)}
#fst .fst-sym svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
#fst .fst-sym small{font:500 9px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--ok-eis,#f2b53a);white-space:nowrap}
#fst .fst-sym.an,#fst .fst-sym.an small{color:var(--ok-eis-hell,#ffe49a)}#fst .fst-sym:disabled{opacity:.3}
#fst .fst-buehne{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none}
#fst .fst-bild{display:block;touch-action:none}
#fst .fst-wahl{position:absolute;border:1px dashed var(--ok-eis,#f2b53a);pointer-events:none;display:none}
#fst .fst-mark{position:absolute;top:10px;left:50%;transform:translateX(-50%);padding:6px 10px;background:rgba(0,0,0,.75);display:none}
#fst .fst-hinweis{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);width:min(320px,90%);text-align:center;padding:10px 12px;background:rgba(0,0,0,.88);border:1px solid rgba(242,181,58,.32);font-size:14px;opacity:0;transition:opacity .2s;pointer-events:none}
#fst .fst-hinweis.an{opacity:1}
#fst .fst-tafel{height:184px;flex:none;padding:10px 14px 0;border-top:1px solid rgba(242,181,58,.16);display:flex;flex-direction:column;gap:10px;overflow-y:auto}
#fst .fst-reihe{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;align-items:center}#fst .fst-reihe::-webkit-scrollbar{display:none}
#fst .fst-chip{flex:none;padding:8px 10px;border:1px solid rgba(242,181,58,.16);font:500 10px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:rgba(251,243,226,.62)}
#fst .fst-chip.an{border-color:var(--ok-eis,#f2b53a);color:var(--ok-eis-hell,#ffe49a)}#fst .fst-chip.rot{color:#ff5d5d;border-color:rgba(255,93,93,.4)}
#fst .fst-regler{display:flex;align-items:center;gap:12px}#fst .fst-regler .fst-etk{width:88px;flex:none}
#fst .fst-regler output{font:500 12px ui-monospace,Menlo,monospace;width:44px;text-align:right;flex:none}
#fst input[type=range]{flex:1;min-width:0;accent-color:var(--ok-eis,#f2b53a);height:32px;margin:0;padding:0;background:none;border:0}
#fst .fst-thumb{flex:none;width:60px;display:flex;flex-direction:column;align-items:center;gap:6px}
#fst button{touch-action:manipulation}
#fst .fst-thumb canvas{width:56px;height:56px;display:block;border:1px solid rgba(242,181,58,.16)}
#fst .fst-thumb.an canvas{border:2px solid var(--ok-eis,#f2b53a)}
#fst .fst-thumb small{font:500 9px ui-monospace,Menlo,monospace;letter-spacing:.1em;text-transform:uppercase;color:rgba(251,243,226,.62)}#fst .fst-thumb.an small{color:var(--ok-eis-hell,#ffe49a)}
#fst .fst-feld{flex:1;min-width:0;background:transparent;border:0;border-bottom:1px solid rgba(242,181,58,.32);color:var(--ok-weiss,#fbf3e2);font:300 16px -apple-system,"Segoe UI",sans-serif;padding:8px 0;outline:none;border-radius:0;-webkit-user-select:text;user-select:text}
#fst .fst-punkt{width:28px;height:28px;border-radius:50%;flex:none;border:1px solid rgba(251,243,226,.3)}#fst .fst-punkt.an{border:2px solid var(--ok-eis-hell,#ffe49a);box-shadow:inset 0 0 0 2px #000}
#fst .fst-gross{padding:16px;border:1px solid var(--ok-eis,#f2b53a);color:var(--ok-eis-hell,#ffe49a);font:500 11px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase}
#fst .fst-klein{font-size:13px;color:rgba(251,243,226,.62);text-align:center}
#fst .fst-knoepfe{display:flex;justify-content:space-around}
#fst .fst-tabs{height:66px;flex:none;display:flex;align-items:center;overflow-x:auto;scrollbar-width:none;padding:0 4px;border-top:1px solid rgba(242,181,58,.16)}#fst .fst-tabs::-webkit-scrollbar{display:none}`;
  let D = null;
  function aufbauen() {
    if (D) return;
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    const w = document.createElement("div"); w.id = "fst"; w.className = "weg"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "Fotostudio");
    w.innerHTML = '<div class="fst-oben"><button type="button" class="fst-t fst-etk" data-a="abbrechen">Abbrechen</button><div style="display:flex;gap:4px">' +
      '<button type="button" class="fst-sym" data-a="zurueck" aria-label="Rückgängig" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7.5l-4 4 4 4"/><path d="M5.5 11.5H14a4.5 4.5 0 0 1 0 9h-2.5"/></svg><small>Rückgängig</small></button>' +
      '<button type="button" class="fst-sym" data-a="vorher" aria-label="Vorher gedrückt halten"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 5v14"/></svg><small>Vorher</small></button></div>' +
      '<button type="button" class="fst-t fst-etk gold" data-a="fertig">Fertig</button></div>' +
      '<div class="fst-buehne"><canvas class="fst-bild"></canvas><div class="fst-wahl"></div><span class="fst-mark fst-etk" style="color:var(--ok-eis-hell,#ffe49a)">Vorher</span><div class="fst-hinweis"></div></div>' +
      '<div class="fst-tafel"></div><div class="fst-tabs"></div>';
    document.body.appendChild(w);
    D = { w, bild: w.querySelector(".fst-bild"), buehne: w.querySelector(".fst-buehne"), wahl: w.querySelector(".fst-wahl"), mark: w.querySelector(".fst-mark"),
      hinweis: w.querySelector(".fst-hinweis"), tafel: w.querySelector(".fst-tafel"), tabs: w.querySelector(".fst-tabs"), zurueck: w.querySelector('[data-a="zurueck"]'),
      fertig: w.querySelector('[data-a="fertig"]') };
    bedienung();
    if (window.ResizeObserver) new ResizeObserver(() => { if (S) zeichnen(); }).observe(D.buehne);
  }
  let S = null;
  const esc = (t) => String(t).replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);
  function melden(t) { D.hinweis.textContent = t; D.hinweis.classList.add("an"); clearTimeout(melden.u); melden.u = setTimeout(() => D.hinweis.classList.remove("an"), 2400); }
  function merken(ruhig) { const j = Date.now(); if (!(ruhig && j - S.letztes < 700)) { S.verlauf.push(JSON.stringify(S.Z)); if (S.verlauf.length > 40) S.verlauf.shift(); } S.letztes = j; D.zurueck.disabled = !S.verlauf.length; }
  function aendern(p, ruhig) { merken(ruhig); Object.assign(S.Z, p); zeichnen(); }
  function quelleFuer(prev, Z) {
    if (Z.filter !== "offk3y") return prev;
    let lk = (S.look || (S.look = new Map())).get(prev);
    if (!lk) { lk = leinwand(prev.width, prev.height); const g = lk.getContext("2d"); g.drawImage(prev, 0, 0); lookAnwenden(g, lk.width, lk.height); S.look.set(prev, lk); }
    if (Z.staerke >= 100) return lk;
    const m = leinwand(prev.width, prev.height), g = m.getContext("2d"); g.drawImage(prev, 0, 0); g.globalAlpha = Z.staerke / 100; g.drawImage(lk, 0, 0); return m;
  }
  let malUhr = 0;
  function zeichnen() { if (malUhr) return; malUhr = requestAnimationFrame(() => { malUhr = 0; malenJetzt(); }); }
  function flaecheCss() {
    const Z = S.Z, ra = RAHMEN.find((r) => r[0] === Z.rahmen) || RAHMEN[0], W = D.buehne.clientWidth - 24, H = D.buehne.clientHeight - 24;
    const q = masse(S.prev.width, S.prev.height, Z, 100).q;
    const pw = (ra[2][1] + ra[2][3]) / 360, ph = (ra[2][0] + ra[2][2]) / 360;
    return Math.max(60, Math.min(W / (1 + pw), H / (1 / q + ph)));
  }
  function malenJetzt() {
    if (!S || !D.buehne.clientWidth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), fwCss = flaecheCss(), Z = S.vorher ? Object.assign({}, S.Z, { filter: "orig", adj: leer().adj, eff: leer().eff }) : S.Z;
    const r = rendern(quelleFuer(S.prev, Z), Z, fwCss * dpr, {});
    D.bild.width = r.c.width; D.bild.height = r.c.height; D.bild.getContext("2d").drawImage(r.c, 0, 0); r.c.width = r.c.height = 0;
    D.bild.style.width = (D.bild.width / dpr) + "px"; D.bild.style.height = (D.bild.height / dpr) + "px";
    S.rects = r.rects.map((q) => ({ id: q.id, x: q.x / dpr, y: q.y / dpr, w: q.w / dpr, h: q.h / dpr }));
    S.flaeche = { x: r.pad[3] / dpr, y: r.pad[0] / dpr, w: r.fw / dpr, h: r.fh / dpr };
    const sel = S.tab === "text" && S.rects.find((q) => q.id === S.Z.wahl);
    if (sel) { const b = D.bild.getBoundingClientRect(), o = D.buehne.getBoundingClientRect(); Object.assign(D.wahl.style, { display: "block", left: (b.left - o.left + sel.x - 4) + "px", top: (b.top - o.top + sel.y - 4) + "px", width: (sel.w + 8) + "px", height: (sel.h + 8) + "px" }); }
    else D.wahl.style.display = "none";
    D.mark.style.display = S.vorher ? "block" : "none";
  }
  const reglerHtml = (name, min, max, wert, schritt, anzeige, r) => '<div class="fst-regler"><span class="fst-etk">' + name + '</span><input type="range" data-r="' + r + '" min="' + min + '" max="' + max + '" step="' + (schritt || 1) + '" value="' + wert + '" aria-label="' + name + '"><output>' + (anzeige === undefined ? wert : anzeige) + "</output></div>";
  function tafel() {
    const gleich = S.tafelTab === S.tab, merkL = Array.from(D.tafel.querySelectorAll(".fst-reihe")).map((r) => r.scrollLeft), merkT = D.tafel.scrollTop, merkW = D.tabs.scrollLeft;
    S.tafelTab = S.tab;
    const Z = S.Z, wahl = Z.texte.find((t) => t.id === Z.wahl);
    let h = "";
    if (S.tab === "filter") {
      h = '<div class="fst-reihe" style="gap:10px">' + S.filter.map((x) => '<button type="button" class="fst-thumb' + (Z.filter === x.id ? " an" : "") + '" data-filter="' + x.id + '"><canvas width="112" height="112" data-vf="' + x.id + '"></canvas><small>' + x.name + "</small></button>").join("") + "</div>";
      if (Z.filter !== "orig") h += reglerHtml("Stärke", 0, 100, Z.staerke, 1, undefined, "staerke");
    } else if (S.tab === "anpassen" || S.tab === "effekte") {
      const eff = S.tab === "effekte", liste = eff ? EFFEKTE.map((e) => [e[0], e[1], 0]) : REGLER, id = eff ? S.effekt : S.regler, werte = eff ? Z.eff : Z.adj, r = liste.find((x) => x[0] === id);
      h = '<div class="fst-reihe">' + liste.map((x) => '<button type="button" class="fst-chip' + (x[0] === id ? " an" : "") + '" data-regler="' + x[0] + '">' + x[1] + (werte[x[0]] ? " •" : "") + "</button>").join("") + "</div>" +
        reglerHtml(r[1], r[2], 100, werte[id], 1, undefined, "wert") + '<button type="button" class="fst-chip" data-a="zuruecksetzen" style="align-self:flex-start">Alle zurücksetzen</button>';
    } else if (S.tab === "text") {
      if (!wahl) h = '<button type="button" class="fst-gross" data-a="textneu" style="margin-top:20px">+ Text hinzufügen</button><span class="fst-klein">Danach den Text im Bild mit dem Finger verschieben.</span>';
      else h = '<div class="fst-reihe"><input class="fst-feld" data-r="text" value="' + esc(wahl.text) + '" aria-label="Text" autocomplete="off" spellcheck="false"><button type="button" class="fst-chip" data-a="textneu">+ Neu</button><button type="button" class="fst-chip rot" data-a="textweg">Löschen</button></div>' +
        '<div class="fst-reihe">' + SCHRIFTEN.map((s) => '<button type="button" class="fst-chip' + (wahl.schrift === s[0] ? " an" : "") + '" data-schrift="' + s[0] + '" style="font:' + s[2].replace("{s}", "14").replace(/"/g, "'") + ';letter-spacing:0;text-transform:none">' + s[1] + "</button>").join("") + "</div>" +
        '<div class="fst-reihe" style="justify-content:space-between">' + FARBEN.map((c) => '<button type="button" class="fst-punkt' + (wahl.farbe === c[1] ? " an" : "") + '" data-farbe="' + c[1] + '" aria-label="' + c[0] + '" style="background:' + c[1] + '"></button>').join("") + "</div>" +
        '<div class="fst-reihe">' + HINTER.map((x) => '<button type="button" class="fst-chip' + (wahl.hinter === x[0] ? " an" : "") + '" data-hinter="' + x[0] + '">' + x[1] + "</button>").join("") +
        '<input type="range" min="14" max="80" value="' + wahl.groesse + '" data-r="groesse" aria-label="Größe"></div>';
    } else if (S.tab === "drehen") {
      const k = (a, t, p) => '<button type="button" class="fst-sym" data-a="' + a + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg><small>" + t + "</small></button>";
      h = '<div class="fst-knoepfe">' + k("links", "90° links", '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>') + k("rechts", "90° rechts", '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>') +
        k("spiegelnH", "Spiegeln", '<path d="M12 3v18"/><path d="M9 7l-5 5 5 5z"/><path d="M15 7l5 5-5 5z"/>') + k("spiegelnV", "Kopfüber", '<path d="M3 12h18"/><path d="M7 9l5-5 5 5z"/><path d="M7 15l5 5 5-5z"/>') + "</div>" +
        reglerHtml("Begradigen", -15, 15, Z.gerade, .5, (Z.gerade > 0 ? "+" : "") + Z.gerade + "°", "gerade");
    } else if (S.tab === "schnitt") {
      h = '<div class="fst-reihe">' + FORMATE.map((f) => '<button type="button" class="fst-chip' + (Z.format === f[0] ? " an" : "") + '" data-format="' + f[0] + '">' + f[1] + "</button>").join("") + "</div>" +
        reglerHtml("Zoom", 100, 300, Z.zoom, 1, Z.zoom + "%", "zoom") + '<span class="fst-klein">Foto mit dem Finger verschieben = Ausschnitt wählen.</span>';
    } else if (S.tab === "rahmen") {
      h = '<div class="fst-reihe" style="flex-wrap:wrap">' + RAHMEN.map((r) => '<button type="button" class="fst-chip' + (Z.rahmen === r[0] ? " an" : "") + '" data-rahmen="' + r[0] + '">' + r[1] + "</button>").join("") + "</div>";
    }
    D.tafel.innerHTML = h;
    if (D.tabs.childElementCount === TABS.length) { D.tabs.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("an", b.dataset.tab === S.tab)); } else
    D.tabs.innerHTML = TABS.map((t) => '<button type="button" class="fst-sym' + (S.tab === t[0] ? " an" : "") + '" data-tab="' + t[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + "</svg><small>" + t[1] + "</small></button>").join("");
    D.tabs.scrollLeft = merkW;
    if (gleich) { D.tafel.querySelectorAll(".fst-reihe").forEach((r, i) => { if (merkL[i]) r.scrollLeft = merkL[i]; }); D.tafel.scrollTop = merkT; }
    if (S.tab === "filter") vorschauFilter();
  }
  function vorschauFilter() {
    const klein = S.klein || (S.klein = verkleinert(S.prev, 160));
    const ziele = Array.from(D.tafel.querySelectorAll("canvas[data-vf]"));
    let i = 0;
    const naechstes = () => {
      if (!S || S.tab !== "filter" || i >= ziele.length) return;
      const c = ziele[i++]; if (!c.isConnected) return;
      const fertigBild = (S.vfCache || (S.vfCache = {}))[c.dataset.vf];
      if (fertigBild) { c.getContext("2d").drawImage(fertigBild, 0, 0, 112, 112); naechstes(); return; }
      const Z = Object.assign(leer(), { filter: c.dataset.vf, format: "11" }), q = quelleFuer(klein, Z), r = rendern(q, Z, 112, {});
      c.getContext("2d").drawImage(r.c, 0, 0, 112, 112); r.c.width = r.c.height = 0;
      const kopie = document.createElement("canvas"); kopie.width = kopie.height = 112; kopie.getContext("2d").drawImage(c, 0, 0); S.vfCache[c.dataset.vf] = kopie;
      setTimeout(naechstes, 0);
    };
    naechstes();
  }
  function textAend(p) { aendern({ texte: S.Z.texte.map((t) => (t.id === S.Z.wahl ? Object.assign({}, t, p) : t)) }, true); }
  function bedienung() {
    D.w.addEventListener("click", (e) => {
      const z = e.target.closest && e.target.closest("button"); if (!z || !S) return;
      const d = z.dataset, Z = S.Z;
      if (d.tab) { S.tab = d.tab; tafel(); zeichnen(); }
      else if (d.filter) { aendern({ filter: d.filter, staerke: 100 }); tafel(); }
      else if (d.regler) { if (S.tab === "effekte") S.effekt = d.regler; else S.regler = d.regler; tafel(); }
      else if (d.schrift || d.farbe || d.hinter) { textAend(d.schrift ? { schrift: d.schrift } : d.farbe ? { farbe: d.farbe } : { hinter: d.hinter }); tafel(); }
      else if (d.format) { aendern({ format: d.format, px: 0, py: 0 }); tafel(); }
      else if (d.rahmen) { aendern({ rahmen: d.rahmen }); tafel(); }
      else if (d.a === "zuruecksetzen") { aendern(S.tab === "effekte" ? { eff: leer().eff } : { adj: leer().adj }); tafel(); }
      else if (d.a === "textneu") { const id = "t" + Date.now(); aendern({ texte: Z.texte.concat([{ id, text: "Dein Text", x: 50, y: 30 + (Z.texte.length % 4) * 14, groesse: 34, schrift: "fett", farbe: "#ffffff", hinter: "ohne" }]), wahl: id }); tafel(); }
      else if (d.a === "textweg") { const rest = Z.texte.filter((x) => x.id !== Z.wahl); aendern({ texte: rest, wahl: rest.length ? rest[rest.length - 1].id : null }); tafel(); }
      else if (d.a === "links") aendern({ rot: (Z.rot + 3) % 4, px: 0, py: 0 }); else if (d.a === "rechts") aendern({ rot: (Z.rot + 1) % 4, px: 0, py: 0 });
      else if (d.a === "spiegelnH") aendern({ fx: -Z.fx }); else if (d.a === "spiegelnV") aendern({ fy: -Z.fy });
      else if (d.a === "zurueck") { if (!S.verlauf.length) return; S.Z = JSON.parse(S.verlauf.pop()); S.letztes = 0; D.zurueck.disabled = !S.verlauf.length; tafel(); zeichnen(); }
      else if (d.a === "abbrechen") abbrechen();
      else if (d.a === "fertig") fertig();
    });
    D.w.addEventListener("input", (e) => {
      const r = e.target.dataset && e.target.dataset.r; if (!r || !S) return;
      if (r === "text") { textAend({ text: e.target.value.slice(0, 120) }); return; }
      const v = +e.target.value, out = e.target.parentElement.querySelector("output");
      if (r === "staerke") aendern({ staerke: v }, true);
      else if (r === "wert") { if (S.tab === "effekte") aendern({ eff: Object.assign({}, S.Z.eff, { [S.effekt]: v }) }, true); else aendern({ adj: Object.assign({}, S.Z.adj, { [S.regler]: v }) }, true); }
      else if (r === "groesse") textAend({ groesse: v });
      else if (r === "gerade") aendern({ gerade: v }, true);
      else if (r === "zoom") aendern({ zoom: v }, true);
      if (out) out.textContent = r === "gerade" ? (v > 0 ? "+" : "") + v + "°" : r === "zoom" ? v + "%" : v;
    });
    D.w.addEventListener("change", (e) => { if (S && e.target.dataset && e.target.dataset.r === "wert") tafel(); });
    const vorher = (an) => { if (S && S.vorher !== an) { S.vorher = an; zeichnen(); } };
    const vk = D.w.querySelector('[data-a="vorher"]');
    vk.addEventListener("pointerdown", () => vorher(true));
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) vk.addEventListener(ev, () => vorher(false));
    D.bild.addEventListener("pointerdown", (e) => {
      if (!S) return;
      const b = D.bild.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      const hit = (S.rects || []).slice().reverse().find((q) => x >= q.x - 6 && x <= q.x + q.w + 6 && y >= q.y - 6 && y <= q.y + q.h + 6);
      if (hit) { e.preventDefault(); merken(); S.Z.wahl = hit.id; if (S.tab !== "text") { S.tab = "text"; tafel(); } else tafel(); S.zieht = { art: "text", id: hit.id }; }
      else if (S.tab === "schnitt") { e.preventDefault(); merken(); S.zieht = { art: "foto", x: e.clientX, y: e.clientY, px: S.Z.px, py: S.Z.py }; }
      else return;
      try { D.bild.setPointerCapture(e.pointerId); } catch (x) {   }
      zeichnen();
    });
    D.bild.addEventListener("pointermove", (e) => {
      if (!S || !S.zieht) return;
      const b = D.bild.getBoundingClientRect(), F = S.flaeche;
      if (S.zieht.art === "text") {
        const x = Math.max(2, Math.min(98, (e.clientX - b.left - F.x) / F.w * 100)), y = Math.max(2, Math.min(98, (e.clientY - b.top - F.y) / F.h * 100));
        const t = S.Z.texte.find((q) => q.id === S.zieht.id); if (t) { t.x = x; t.y = y; zeichnen(); }
      } else {
        const z = S.zieht, k = 2 / Math.max(40, Math.min(F.w, F.h));
        S.Z.px = Math.max(-1, Math.min(1, z.px + (e.clientX - z.x) * k)); S.Z.py = Math.max(-1, Math.min(1, z.py + (e.clientY - z.y) * k)); zeichnen();
      }
    });
    for (const ev of ["pointerup", "pointercancel"]) D.bild.addEventListener(ev, () => { if (S) S.zieht = null; });
  }
  function abbrechen() { if (S && !S.laeuft) schliessen(null); }
  function schliessen(erg) {
    const f = S && S.fertig; D.w.classList.add("weg"); D.tafel.innerHTML = "";
    if (S && S.look) for (const c of S.look.values()) { c.width = c.height = 0; }
    if (S && S.klein) { S.klein.width = S.klein.height = 0; }
    S = null; D.bild.width = D.bild.height = 0;
    document.documentElement.classList.remove("fst-offen");
    if (f) f(erg);
  }
  function fertig() {
    if (!S || S.laeuft) return;
    S.laeuft = true; melden(S.opt.fertigText || "Wird fertig gerechnet …");
    setTimeout(() => {
      try {
        const Z = S.Z, q0 = S.quelle, ps = S.prev.width / (q0.width || q0.naturalWidth);
        const fwCss = flaecheCss(), m = masse(S.prev.width, S.prev.height, Z, fwCss), sw = S.prev.width, sh = S.prev.height, odd = Z.rot % 2 !== 0;
        const a = Math.abs(Z.gerade) * Math.PI / 180, bw = fwCss * Math.cos(a) + m.fh * Math.sin(a), bh = fwCss * Math.sin(a) + m.fh * Math.cos(a);
        const sk = (odd ? Math.max(bw / sh, bh / sw) : Math.max(bw / sw, bh / sh)) * Z.zoom / 100;
        let fw = fwCss / (ps * sk);
        const lang = Math.max(fw, fw / m.q), max = S.opt.maxSeite || 4096;
        if (lang > max) fw *= max / lang;
        const grossQ = verkleinert(q0, Math.max(q0.width || q0.naturalWidth, q0.height || q0.naturalHeight));
        const r = rendern(quelleFuer(grossQ, Z), Z, fw, {});
        grossQ.width = grossQ.height = 0;
        schliessen(r.c);
      } catch (x) { S.laeuft = false; melden("Ging nicht: " + ((x && x.message) || x)); }
    }, 60);
  }
  window.FotoStudio = {
    oeffnen(quelle, opt) {
      aufbauen();
      return new Promise((ok) => {
        if (S) schliessen(null);
        const w = quelle.naturalWidth || quelle.width, h = quelle.naturalHeight || quelle.height;
        if (!w || !h) { ok(null); return; }
        opt = opt || {};
        S = { quelle, prev: verkleinert(quelle, 1000), opt, Z: leer(), tab: "filter", regler: "hell", effekt: "vignette", verlauf: [], letztes: 0, vorher: false, fertig: ok,
          filter: opt.ohneOffk3y ? FILTER.filter((f) => f.id !== "offk3y") : FILTER };
        D.fertig.textContent = opt.fertigWort || "Fertig";
        D.zurueck.disabled = true; D.w.classList.remove("weg"); document.documentElement.classList.add("fst-offen");
        tafel(); zeichnen();
      });
    },
    offen: () => !!S
  };
})();
