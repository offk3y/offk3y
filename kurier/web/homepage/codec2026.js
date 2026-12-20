(function () {
  "use strict";
  const daten = JSON.parse(document.getElementById("codec-daten").textContent);
  const MERK = "okc26_" + daten.salz.slice(0, 8);
  const en = (() => { try { const s = localStorage.getItem("bv_sprache"); if (s) return s === "en"; } catch (x) {   } return !String(navigator.language || "de").toLowerCase().startsWith("de"); })();
  const T = en ? { code: "Access code", oeffnen: "Open", falsch: "Wrong code", pruefe: "Checking …", hinweis: "This page opens only with your access code." }
    : { code: "Zugangscode", oeffnen: "Öffnen", falsch: "Falscher Code", pruefe: "Wird geprüft …", hinweis: "Diese Seite öffnet sich nur mit deinem Zugangscode." };
  const te = new TextEncoder();
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const zuB64 = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
  const kette = (...t) => { const l = t.reduce((s, x) => s + x.length, 0), o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
  const MARKE = te.encode("OKC1");

  async function schluesselAus(code) {
    const roh = await crypto.subtle.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b64(daten.salz), iterations: daten.iter }, roh, 512));
  }
  async function entschluesseln(k) {
    const hm = (r) => crypto.subtle.importKey("raw", r, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const kE = await hm(k.slice(0, 32)), kM = await hm(k.slice(32, 64));
    const salz = b64(daten.salz), nonce = b64(daten.nonce), ct = b64(daten.ct), tag = b64(daten.tag);
    const soll = new Uint8Array(await crypto.subtle.sign("HMAC", kM, kette(MARKE, salz, nonce, ct)));
    let diff = soll.length === tag.length ? 0 : 1; for (let i = 0; i < tag.length; i++) diff |= soll[i] ^ tag[i];
    if (diff) return null;
    const pt = new Uint8Array(ct.length), n = Math.ceil(ct.length / 32), BUND = 256;
    for (let a = 0; a < n; a += BUND) {
      const bl = await Promise.all(Array.from({ length: Math.min(BUND, n - a) }, (_, j) => {
        const i = a + j; return crypto.subtle.sign("HMAC", kE, kette(MARKE, nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255])));
      }));
      bl.forEach((b, j) => { const s = new Uint8Array(b), o = (a + j) * 32; for (let x = 0; x < 32 && o + x < ct.length; x++) pt[o + x] = ct[o + x] ^ s[x]; });
    }
    return new TextDecoder().decode(pt);
  }
  function laden(src) { return new Promise((ok) => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = () => ok(); document.body.appendChild(s); }); }
  async function aufmachen(html) {
    document.body.classList.remove("okc-sperre");
    document.body.innerHTML = html;
    for (const src of daten.skripte) {
      await laden(src);
      if (/i18n\.js$/.test(src)) window.spracheSetzen = (s) => { try { localStorage.setItem("bv_sprache", s); } catch (x) {   } location.reload(); };
    }
  }

  const form = document.getElementById("okc-form"), feld = document.getElementById("okc-code"), knopf = document.getElementById("okc-los"), meld = document.getElementById("okc-meldung");
  feld.placeholder = T.code; feld.setAttribute("aria-label", T.code); knopf.textContent = T.oeffnen; document.getElementById("okc-hinweis").textContent = T.hinweis;
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const code = feld.value; if (!code) return;
    knopf.disabled = true; meld.textContent = T.pruefe;
    try {
      const k = await schluesselAus(code), html = await entschluesseln(k);
      if (html === null) {
        meld.textContent = T.falsch; feld.value = ""; knopf.disabled = false;
        const box = document.getElementById("okc-box"); box.classList.remove("wackelt"); void box.offsetWidth; box.classList.add("wackelt");
        try { if (navigator.vibrate) navigator.vibrate([40, 40, 40]); } catch (x) {   }
        return;
      }
      try { sessionStorage.setItem(MERK, zuB64(k)); } catch (x) {   }
      feld.blur(); await aufmachen(html);
    } catch (x) { meld.textContent = String((x && x.message) || x); knopf.disabled = false; }
  };
  (async () => {
    let k = null; try { const m = sessionStorage.getItem(MERK); if (m) k = b64(m); } catch (x) { k = null; }
    if (!k) { setTimeout(() => feld.focus(), 300); return; }
    const html = await entschluesseln(k).catch(() => null);
    if (html) aufmachen(html); else { try { sessionStorage.removeItem(MERK); } catch (x) {   } }
  })();

  const c = document.getElementById("okc-regen"), g = c.getContext("2d"), HEX = "0123456789ABCDEF", ZW = 11, ZH = 14;
  let z = [], st = [], cols = 0;
  function bauen() {
    const d = Math.min(2, window.devicePixelRatio || 1), w = innerWidth + 2, h = innerHeight + 2;
    c.width = w * d; c.height = h * d; c.style.width = w + "px"; c.style.height = h + "px"; g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.font = "10px ui-monospace, Menlo, Consolas, monospace"; g.textBaseline = "top";
    cols = Math.ceil(w / ZW) + 1; const n = cols * (Math.ceil(h / ZH) + 1); z = []; st = [];
    for (let i = 0; i < n; i++) { z.push(HEX[Math.random() * 16 | 0]); st.push(Math.random() < .07 ? 0 : .3 + Math.random() * 1.5); zelle(i); }
  }
  function zelle(i) {
    const x = (i % cols) * ZW, y = Math.floor(i / cols) * ZH, a = Math.min(.42, .15 * st[i]);
    g.fillStyle = "#000"; g.fillRect(x, y, ZW, ZH); if (a >= .012) { g.fillStyle = "rgba(60,196,245," + a.toFixed(3) + ")"; g.fillText(z[i], x, y); }
  }
  let takt = 0;
  function weiter(ms) {
    if (!document.getElementById("okc-regen")) return;
    requestAnimationFrame(weiter); if (document.hidden || ms - takt < 160) return; takt = ms;
    for (let j = 0; j < Math.max(1, z.length * .025); j++) { const i = Math.random() * z.length | 0; z[i] = HEX[Math.random() * 16 | 0]; st[i] = Math.random() < .07 ? 0 : .3 + Math.random() * 1.5; zelle(i); }
  }
  bauen(); addEventListener("resize", () => { if (document.getElementById("okc-regen")) bauen(); }); requestAnimationFrame(weiter);
})();
