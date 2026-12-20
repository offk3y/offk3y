(function () {
  "use strict";
  const CSS = `
#nd-ebene{position:fixed;inset:0;z-index:99990;background:#000;display:flex;flex-direction:column;color:var(--ok-weiss,#e6f9ff);
 font-family:var(--ok-duenn,-apple-system,"Segoe UI",Roboto,sans-serif);font-weight:300;animation:nd-hoch .22s ease-out;
 padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}
#nd-ebene.weg{display:none}
@keyframes nd-hoch{from{opacity:0;transform:translateY(24px)}}
@media (prefers-reduced-motion:reduce){#nd-ebene{animation:none}}
html.ruhig #nd-ebene{animation:none}
#nd-ebene .nd-kopf{padding:18px 18px 12px;border-bottom:1px solid var(--ok-linie2,rgba(60,196,245,.14));display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
#nd-ebene .nd-kopf b{display:block;font-weight:300;font-size:20px;letter-spacing:.04em}
#nd-ebene .nd-kopf small{display:block;font:11px/1.4 var(--mono,ui-monospace,Menlo,Consolas,monospace);color:var(--ok-leise,rgba(230,249,255,.46));letter-spacing:.03em;margin-top:3px}
#nd-ebene .nd-zu{flex:none;width:44px;height:44px;border:1px solid var(--ok-linie,rgba(60,196,245,.32));background:none;color:inherit;font-size:20px;border-radius:0;padding:0;margin:0;cursor:pointer}
#nd-ebene .nd-innen{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px 40px;font:12.5px/1.6 var(--mono,ui-monospace,Menlo,Consolas,monospace)}
#nd-ebene .nd-ampel{border:1px solid var(--ok-linie,rgba(60,196,245,.32));padding:12px 12px 10px;margin-bottom:14px;background:linear-gradient(180deg,rgba(255,255,255,.03),transparent)}
#nd-ebene .nd-zahl{font:200 32px/1 var(--ok-duenn,sans-serif);color:var(--ok-eis-hell,#9fe6ff)}
#nd-ebene .nd-zahl span{font:11px var(--mono,monospace);color:var(--ok-leise,rgba(230,249,255,.46));margin-left:8px;letter-spacing:.08em}
#nd-ebene .nd-ampel.rot .nd-zahl{color:var(--ok-rot,#ff5d5d)}
#nd-ebene .nd-balken{display:flex;gap:4px;margin-top:10px}
#nd-ebene .nd-balken i{flex:1;height:5px;background:rgba(255,93,93,.55)}
#nd-ebene .nd-balken i.an{background:var(--ok-eis,#3cc4f5);box-shadow:0 0 8px var(--ok-eis,#3cc4f5)}
#nd-ebene .nd-ab{margin:18px 0 6px;color:var(--ok-eis,#3cc4f5);font-size:11px;letter-spacing:.08em}
#nd-ebene .nd-ab::before{content:"// "}
#nd-ebene .nd-z{display:flex;gap:6px;align-items:baseline}
#nd-ebene .nd-k{flex:0 0 auto;max-width:46%;color:var(--ok-leise,rgba(230,249,255,.46))}
#nd-ebene .nd-p{flex:1 1 8px;min-width:8px;border-bottom:1px dotted var(--ok-schwach,rgba(230,249,255,.24));transform:translateY(-4px)}
#nd-ebene .nd-w{flex:0 1 auto;text-align:right;overflow-wrap:anywhere}
#nd-ebene .nd-ok{color:var(--ok-eis-hell,#9fe6ff)}
#nd-ebene .nd-ok::before{content:"\\2713  "}
#nd-ebene .nd-nein,#nd-ebene .nd-z.rot .nd-k{color:var(--ok-rot,#ff5d5d)}
#nd-ebene .nd-nein::before{content:"\\2717  "}
#nd-ebene .nd-weg{margin:4px 0}
#nd-ebene .nd-st{display:flex;gap:10px;align-items:center}
#nd-ebene .nd-st i{width:9px;height:9px;border:1px solid var(--ok-eis,#3cc4f5);flex:none}
#nd-ebene .nd-st.ok i{background:var(--ok-eis,#3cc4f5);box-shadow:0 0 6px var(--ok-eis,#3cc4f5)}
#nd-ebene .nd-st.rot i{border-color:var(--ok-rot,#ff5d5d)}
#nd-ebene .nd-st.rot span,#nd-ebene .nd-st.rot small{color:var(--ok-rot,#ff5d5d)}
#nd-ebene .nd-st small{color:var(--ok-leise,rgba(230,249,255,.46));margin-left:auto;text-align:right}
#nd-ebene .nd-strich{width:1px;height:12px;background:var(--ok-linie,rgba(60,196,245,.32));margin-left:4px}
#nd-ebene .nd-server{border:1px dashed var(--ok-linie,rgba(60,196,245,.32));padding:8px 10px;margin-top:4px}
#nd-ebene .nd-leise{color:var(--ok-leise,rgba(230,249,255,.46))}
#nd-ebene .nd-hinweis{border-left:1px solid var(--ok-eis,#3cc4f5);padding:6px 10px;color:var(--ok-leise,rgba(230,249,255,.46));margin-bottom:12px}`;
  let ebene = null, innen = null;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = String(x); return e; };
  function bauen() {
    if (ebene) return;
    const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
    ebene = el("div", "weg"); ebene.id = "nd-ebene"; ebene.setAttribute("role", "dialog"); ebene.setAttribute("aria-modal", "true"); ebene.setAttribute("aria-label", "Nachrichten-Details");
    document.body.appendChild(ebene);
    let y0 = 0;
    document.addEventListener("touchstart", (e) => { if (e.touches.length === 1) y0 = e.touches[0].clientY; }, { passive: true, capture: true });
    document.addEventListener("touchmove", (e) => {
      if (ebene.classList.contains("weg") || !e.cancelable) return;
      const y = e.touches[0] ? e.touches[0].clientY : y0, dy = y - y0; y0 = y;
      const k = e.target.closest && e.target.closest(".nd-innen");
      if (!k || k.scrollHeight <= k.clientHeight + 1 || (dy > 0 && k.scrollTop <= 0) || (dy < 0 && k.scrollTop + k.clientHeight >= k.scrollHeight - 1)) e.preventDefault();
    }, { passive: false, capture: true });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ebene.classList.contains("weg")) zu(); });
  }
  function zeile(k, w, art) {
    const z = el("div", "nd-z" + (art === 0 ? " rot" : "")), wert = el("span", "nd-w" + (art === 1 ? " nd-ok" : art === 0 ? " nd-nein" : ""), w);
    z.append(el("span", "nd-k", k), el("span", "nd-p"), wert); return z;
  }
  function abschnitt(t) { innen.appendChild(el("div", "nd-ab", t)); }
  function zu() {
    if (!ebene) return;
    ebene.classList.add("weg"); document.documentElement.classList.remove("nd-offen");
    document.body.style.overflow = ebene.dataset.ov || ""; delete ebene.dataset.ov;
  }
  function zeigen(d) {
    bauen();
    ebene.textContent = "";
    const kopf = el("div", "nd-kopf"), l = el("div");
    l.append(el("b", "", "Nachrichten-Details"), el("small", "", d.titel || ""), d.unter ? el("small", "", d.unter) : "");
    const x = el("button", "nd-zu", "✕"); x.type = "button"; x.setAttribute("aria-label", "Schließen"); x.onclick = zu;
    kopf.append(l, x); ebene.appendChild(kopf);
    innen = el("div", "nd-innen"); ebene.appendChild(innen);
    if (d.hinweis) innen.appendChild(el("div", "nd-hinweis", d.hinweis));
    const sch = d.schichten || [];
    if (sch.length) {
      const an = sch.filter((s) => s[2]).length, a = el("div", "nd-ampel" + (an < sch.length ? " rot" : "")), zahl = el("div", "nd-zahl", an + "/" + sch.length);
      zahl.appendChild(el("span", "", "SCHUTZSCHICHTEN AKTIV"));
      const b = el("div", "nd-balken"); for (const s of sch) b.appendChild(el("i", s[2] ? "an" : ""));
      a.append(zahl, b); innen.appendChild(a);
      abschnitt("schutzschichten");
      for (const s of sch) innen.appendChild(zeile(s[0], s[1], s[2] ? 1 : 0));
    }
    for (const s of d.extra || []) innen.appendChild(zeile(s[0], s[1], s[2] === undefined ? null : s[2] ? 1 : 0));
    if ((d.weg || []).length) {
      abschnitt("weg der nachricht");
      const w = el("div", "nd-weg");
      d.weg.forEach((s, i) => {
        if (i) w.appendChild(el("div", "nd-strich"));
        const st = el("div", "nd-st" + (s[2] === 1 ? " ok" : s[2] === 0 ? " rot" : "")); st.append(el("i"), el("span", "", s[0]), el("small", "", s[1] || "")); w.appendChild(st);
      });
      innen.appendChild(w);
    }
    if ((d.zeiten || []).length) { abschnitt("zeitleiste"); for (const z of d.zeiten) innen.appendChild(zeile(z[0], z[1])); }
    if ((d.server || []).length) {
      abschnitt("was der server gesehen hat");
      const s = el("div", "nd-server");
      for (const z of d.server) s.appendChild(zeile(z[0], z[1], z[2] ? 0 : null));
      if (d.nicht) s.appendChild(el("div", "nd-leise", "nicht gesehen: " + d.nicht));
      innen.appendChild(s);
    }
    if (d.verfahren) { abschnitt("verfahren"); innen.appendChild(el("div", "", d.verfahren)); }
    if ((d.ausweis || []).length) { abschnitt("dein ausweis"); for (const z of d.ausweis) innen.appendChild(zeile(z[0], z[1], z[2] === undefined ? null : z[2] ? 1 : 0)); }
    if (!ebene.dataset.ov) ebene.dataset.ov = document.body.style.overflow || " ";
    document.body.style.overflow = "hidden"; document.documentElement.classList.add("nd-offen");
    ebene.classList.remove("weg"); innen.scrollTop = 0;
    try { x.focus({ preventScroll: true }); } catch (y) {   }
  }
  function uhr(ms) { if (!ms) return "–"; return window.uhrzeitHM(new Date(ms), true); }
  function datum(ms) { if (!ms) return "–"; const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return z(d.getDate()) + "." + z(d.getMonth() + 1) + "." + d.getFullYear() + " " + window.uhrzeitHM(d); }
  function rest(ms) {
    const r = ms - Date.now(); if (r <= 0) return "abgelaufen";
    const h = Math.round(r / 3600000); return h < 48 ? "noch " + Math.max(1, h) + " Std." : "noch " + Math.round(h / 24) + " Tage";
  }
  function symbol() {
    const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "22"); s.setAttribute("height", "22"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    for (const p of ["M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z", "M9 12l2 2 4-4"]) { const e = document.createElementNS(ns, "path"); e.setAttribute("d", p); s.appendChild(e); }
    return s;
  }
  window.nachrichtDetails = { zeigen, zu, uhr, datum, rest, symbol };
})();
