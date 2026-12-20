(function (wurzel) {
  "use strict";
  const B45 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const MARKE = "+Q", ENDE = ".", VERSION = 1;
  const B64I = {}; for (let i = 0; i < 64; i++) B64I[B64[i]] = i;
  const B45I = {}; for (let i = 0; i < 45; i++) B45I[B45[i]] = i;
  const te = new TextEncoder(), td = new TextDecoder("utf-8", { fatal: true });

  function base45(bytes) {
    let s = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      let n = bytes[i] * 256 + bytes[i + 1];
      const c = n % 45; n = (n - c) / 45; const d = n % 45; const e = (n - d) / 45;
      s += B45[c] + B45[d] + B45[e];
    }
    if (bytes.length % 2) { const n = bytes[bytes.length - 1]; s += B45[n % 45] + B45[Math.floor(n / 45)]; }
    return s;
  }
  function vonBase45(s) {
    const out = [];
    for (let i = 0; i < s.length; i += 3) {
      const t = s.slice(i, i + 3), w = [...t].map((ch) => B45I[ch]);
      if (w.some((x) => x === undefined)) throw new Error("kein Base45");
      if (t.length === 3) { const n = w[0] + w[1] * 45 + w[2] * 2025; if (n > 65535) throw new Error("kein Base45"); out.push(n >> 8, n & 255); }
      else if (t.length === 2) { const n = w[0] + w[1] * 45; if (n > 255) throw new Error("kein Base45"); out.push(n); }
      else throw new Error("kein Base45");
    }
    return new Uint8Array(out);
  }
  function abschnitte(text) {
    const teile = []; let cur = null;
    for (const ch of text) {
      const b = B64I[ch] !== undefined;
      if (!cur || cur.b64 !== b) { cur = { b64: b, s: "" }; teile.push(cur); }
      cur.s += ch;
    }
    for (let i = 0; i < teile.length; i++) {
      const t = teile[i];
      if (t.b64 && t.s.length < 8 && teile.length > 1) t.b64 = false;
    }
    const zus = [];
    for (const t of teile) { const l = zus[zus.length - 1]; if (l && l.b64 === t.b64) l.s += t.s; else zus.push({ b64: t.b64, s: t.s }); }
    return zus;
  }
  function packen(text) {
    const out = [VERSION];
    const kopf = (art, n) => { if (n < 127) out.push((art << 7) | n); else { out.push((art << 7) | 127, n >> 8, n & 255); } };
    for (const a of abschnitte(text)) {
      if (a.b64) {
        for (let p = 0; p < a.s.length; p += 65535) {
          const s = a.s.slice(p, p + 65535); kopf(0, s.length);
          for (let i = 0; i < s.length; i += 4) {
            const v = [0, 1, 2, 3].map((k) => (i + k < s.length ? B64I[s[i + k]] : 0));
            const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
            const r = Math.min(4, s.length - i);
            out.push((n >> 16) & 255); if (r >= 2) out.push((n >> 8) & 255); if (r >= 3) out.push(n & 255);
          }
        }
      } else {
        const b = te.encode(a.s);
        for (let p = 0; p < b.length; p += 65535) { const t = b.subarray(p, p + 65535); kopf(1, t.length); for (const x of t) out.push(x); }
      }
    }
    return new Uint8Array(out);
  }
  function entpacken(bytes) {
    if (!bytes.length || bytes[0] !== VERSION) throw new Error("falsche Version");
    let p = 1, s = "";
    while (p < bytes.length) {
      const k = bytes[p++], art = k >> 7; let n = k & 127;
      if (n === 127) { if (p + 2 > bytes.length) throw new Error("kaputt"); n = (bytes[p] << 8) | bytes[p + 1]; p += 2; }
      if (art === 0) {
        for (let i = 0; i < n; i += 4) {
          const r = Math.min(4, n - i), nb = r >= 3 ? 3 : r;
          if (p + nb > bytes.length) throw new Error("kaputt");
          const v = (bytes[p] << 16) | ((nb >= 2 ? bytes[p + 1] : 0) << 8) | (nb >= 3 ? bytes[p + 2] : 0); p += nb;
          for (let k2 = 0; k2 < r; k2++) s += B64[(v >> (18 - 6 * k2)) & 63];
        }
      } else {
        if (p + n > bytes.length) throw new Error("kaputt");
        s += td.decode(bytes.subarray(p, p + n)); p += n;
      }
    }
    return s;
  }
  function verpacken(text) {
    if (typeof text !== "string" || text.length < 24 || text.startsWith(MARKE)) return { text, modus: "Byte" };
    const v = MARKE + base45(packen(text)) + ENDE;
    return v.length * 5.5 < te.encode(text).length * 8 * 0.97 ? { text: v, modus: "Alphanumeric" } : { text, modus: "Byte" };
  }
  function auspacken(text) {
    if (typeof text !== "string" || !text.startsWith(MARKE) || !text.endsWith(ENDE) || text.length < 4) return text;
    try { return entpacken(vonBase45(text.slice(MARKE.length, -ENDE.length))); } catch (x) { return text; }
  }
  wurzel.qrPack = { verpacken, auspacken, packen, entpacken, base45, vonBase45, MARKE };
})(typeof window !== "undefined" ? window : globalThis);
