(function () {
  "use strict";
  if (!window.OK || OK.qrFeld) return;
  const enc = new TextEncoder();
  const stil = document.createElement("style"); stil.textContent = `/* Kai 15.12.2026: QR einheitlich (OK.qrFeld) - wie Codec/PGP/Center: Tag = schwarz auf weiss + ganzes Fenster weiss, Nacht = gold auf schwarz */
.qr-feld { display: grid; justify-items: center; margin: 6px 0 0; }
.qr-feld .qr-bild { display: block; width: 100%; max-width: 300px; height: auto; image-rendering: pixelated; }
.qr-feld .teil-punkte { display: flex; justify-content: center; flex-wrap: wrap; gap: 7px; margin: 10px 0 0; max-width: 320px; }
.qr-feld .teil-punkte i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255, 255, 255, .25); }
.qr-feld .teil-punkte i.an { background: var(--ok-eis); box-shadow: 0 0 6px rgba(242, 181, 58, .8); }
.qr-feld .tag-nacht { display: inline-flex; justify-self: center; margin-top: 8px; padding: 3px; gap: 3px; border-radius: 18px; border: 1px solid rgba(242, 181, 58, .35); background: rgba(0, 0, 0, .25); }
.qr-feld .tag-nacht button { display: inline-flex; align-items: center; gap: 6px; min-height: 0; height: 30px; margin: 0; padding: 0 14px; border: 0; border-radius: 15px; background: none; box-shadow: none;
  color: var(--ok-leise); font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.qr-feld .tag-nacht svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.qr-feld .tag-nacht button.an { background: rgba(242, 181, 58, .18); color: var(--ok-eis-hell); text-shadow: 0 0 8px rgba(242, 181, 58, .6); }
.qr-tag-an { background: #fff !important; color: #15161a !important; }
.qr-tag-an .etk, .qr-tag-an .zurueck, .qr-tag-an h2, .qr-tag-an .titel { color: #7a5f1c !important; }
.qr-tag-an .text, .qr-tag-an p, .qr-tag-an .leise, .qr-tag-an label, .qr-tag-an span:not(.schalter) { color: #15161a !important; }
.qr-tag-an .knopf { color: #15161a !important; border-color: #c9b27a !important; background: none !important; }
.qr-tag-an .tag-nacht { background: #f1f1f3; border-color: #c9b27a; }
.qr-tag-an .tag-nacht button { color: #50545b !important; }
.qr-tag-an .tag-nacht button.an { background: #15161a; color: #fff !important; text-shadow: none; }
.qr-tag-an .teil-punkte i { background: #d0d0d4; }
.qr-tag-an .teil-punkte i.an { background: #b08a2e; box-shadow: none; }`; document.head.appendChild(stil);
  const QR_NACHT = "#b88d45", QR_TAKT = 1000 / 7;
  function sonneOben(jetzt) {
    jetzt = jetzt || new Date();
    const B = 51.2 * Math.PI / 180, L = 10.4;
    const tag = Math.floor((jetzt - Date.UTC(jetzt.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (tag - 1);
    const dekl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const zgl = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const cosH = (Math.cos(90.833 * Math.PI / 180) - Math.sin(B) * Math.sin(dekl)) / (Math.cos(B) * Math.cos(dekl));
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
    const mittag = 720 - 4 * L - zgl, nun = jetzt.getUTCHours() * 60 + jetzt.getUTCMinutes();
    return nun >= mittag - 4 * H && nun <= mittag + 4 * H;
  }
  function qrStandard() {
    try { const s = sessionStorage.getItem("qrk_qr_tag"); if (s === "1" || s === "0") return s === "1"; } catch (x) {   }
    return sonneOben();
  }
  let qrTag = qrStandard();
  const QR_TAG_NACHT = '<div class="tag-nacht" role="group" aria-label="Tag oder Nacht"><button type="button" data-tag="1"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>Tag</button><button type="button" data-tag="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>Nacht</button></div>';
  const utf8 = (t) => Array.prototype.map.call(enc.encode(String(t)), (x) => String.fromCharCode(x)).join("");
  function qrMachen(text, typ, stufe) { const q = window.qrcode(typ || 0, stufe || "M"); q.addData(utf8(text), "Byte"); q.make(); return q; }
  OK.qrPasst = (text, stufe) => { try { qrMachen(text, 0, stufe); return true; } catch (x) { return false; } };
  function qrMalen(f) {
    const qr = qrMachen(f.teile[f.zeigt], f.typ, f.stufe), n = qr.getModuleCount(), rand = 4, px = Math.max(4, Math.floor(1100 / (n + 2 * rand)));
    f.c.width = f.c.height = (n + 2 * rand) * px;
    f.tag = qrTag;
    const g = f.c.getContext("2d");
    g.fillStyle = qrTag ? "#fff" : "#000"; g.fillRect(0, 0, f.c.width, f.c.height);
    g.fillStyle = qrTag ? "#000" : QR_NACHT;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + rand) * px, (y + rand) * px, px, px);
  }
  function qrTagAnwenden() {
    const soll = new Set();
    for (const box of OK.$$(".qr-feld")) {
      const c = box.closest("#blatt, .seite");
      if (qrTag && c && !c.classList.contains("weg")) soll.add(c);
      for (const b of OK.$$(".tag-nacht button", box)) { const an = (b.getAttribute("data-tag") === "1") === qrTag; if (b.classList.contains("an") !== an) b.classList.toggle("an", an); }
      if (box.__qr && box.__qr.tag !== qrTag) qrMalen(box.__qr);
    }
    for (const el of OK.$$(".qr-tag-an")) if (!soll.has(el)) el.classList.toggle("qr-tag-an", false);
    for (const c of soll) if (!c.classList.contains("qr-tag-an")) c.classList.add("qr-tag-an");
  }
  OK.qrFeld = (box, texte, o) => {
    if (!box) return;
    if (box.__qr) clearInterval(box.__qr.uhr);
    texte = (Array.isArray(texte) ? texte : [texte]).map(String);
    const stufe = (o && o.stufe) || "M";
    let typ = 0;
    if (texte.length > 1) for (const t of texte) typ = Math.max(typ, (qrMachen(t, 0, stufe).getModuleCount() - 17) / 4);
    box.classList.add("qr-feld");
    box.innerHTML = '<canvas class="qr-bild" aria-label="QR-Code"></canvas>' + (texte.length > 1 ? '<span class="teil-punkte">' + (texte.length <= 30 ? texte.map(() => "<i></i>").join("") : "") + "</span>" : "") + QR_TAG_NACHT;
    const f = { c: box.querySelector(".qr-bild"), teile: texte, typ, stufe, zeigt: 0, uhr: 0 };
    box.__qr = f;
    const punkte = () => { OK.$$(".teil-punkte i", box).forEach((x, j) => x.classList.toggle("an", j === f.zeigt)); };
    qrMalen(f); punkte(); qrTagAnwenden();
    if (texte.length > 1) f.uhr = setInterval(() => { if (!box.isConnected) { clearInterval(f.uhr); return; } f.zeigt = (f.zeigt + 1) % texte.length; qrMalen(f); punkte(); }, QR_TAKT);
  };
  function qrFelderFuellen() {
    for (const el of OK.$$("[data-qr]")) { const t = el.getAttribute("data-qr"), st = el.getAttribute("data-qr-stufe") || "M"; el.removeAttribute("data-qr"); OK.qrFeld(el, t, { stufe: st }); }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".qr-feld .tag-nacht button");
    if (!b) return;
    e.preventDefault(); qrTag = b.getAttribute("data-tag") === "1";
    try { sessionStorage.setItem("qrk_qr_tag", qrTag ? "1" : "0"); } catch (x) {   }
    qrTagAnwenden();
  });
  if (window.MutationObserver) new MutationObserver((ms) => {
    let neu = false, anders = false;
    for (const m of ms) {
      if (m.type === "attributes") { if (m.target.id === "blatt" || m.target.classList.contains("seite")) anders = true; continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1 && (n.hasAttribute("data-qr") || n.querySelector("[data-qr]"))) neu = true;
      if (m.removedNodes.length) anders = true;
    }
    if (neu) qrFelderFuellen();
    else if (anders && (OK.$$(".qr-tag-an").length || OK.$$(".qr-feld").length)) qrTagAnwenden();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

})();
