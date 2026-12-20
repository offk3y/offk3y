(function () {
  "use strict";
  const h = () => document.querySelector("#s-haupt .kopf-zeile .kopf-titel h1");
  const ZEICHEN = "0123456789ABCDEF#%&$";
  const OFFKEY_ZEIT = 9000, MENUE_ZEIT = 4000,
        SCHRITT = 55, SCHRITTE = 12;
  let grund = "", hoehe = 0;
  function setzen(el, text) {
    const sx = el.querySelector(".sx-text");
    if (sx) sx.textContent = text; else el.textContent = text;
  }
  function sichtbar() { const el = h(); return !!el && el.offsetParent !== null && !document.hidden; }
  function salat(el, ziel, fertig) {
    let n = 0;
    const t = setInterval(() => {
      n++;
      const fest = Math.floor(n / SCHRITTE * ziel.length);
      let s = "";
      for (let i = 0; i < ziel.length; i++) s += i < fest ? ziel[i] : ZEICHEN[(Math.random() * ZEICHEN.length) | 0];
      setzen(el, n >= SCHRITTE ? ziel : s);
      if (n >= SCHRITTE) { clearInterval(t); fertig(); }
    }, SCHRITT);
  }
  function lauf() {
    const el = h();
    if (!el || !sichtbar()) { setTimeout(lauf, 1500); return; }
    if (!grund) grund = (el.querySelector(".sx-text") || el).textContent.trim() || "OFFK3Y";
    {
      const k = el.closest(".kopf-titel");
      if (k) {
        k.style.removeProperty("min-width"); k.style.removeProperty("width");
        hoehe = k.offsetWidth;
        if (hoehe) { k.style.setProperty("min-width", hoehe + "px", "important"); k.style.setProperty("justify-content", "flex-end", "important"); }
      }
    }
    el.classList.add("mw-salat");
    salat(el, window.SPRACHE === "en" ? "MENU" : "MENÜ", () => {
      el.classList.remove("mw-salat"); el.classList.add("mw-menue");
      setTimeout(() => {
        el.classList.remove("mw-menue"); el.classList.add("mw-salat");
        salat(el, grund, () => {
          el.classList.remove("mw-salat");
          const k = el.closest(".kopf-titel"); if (k) k.style.removeProperty("min-width");
          setTimeout(lauf, OFFKEY_ZEIT);
        });
      }, MENUE_ZEIT);
    });
  }
  setTimeout(lauf, OFFKEY_ZEIT + 2000);
})();

(function () {
  "use strict";
  const dock = document.getElementById("dock"); if (!dock) return;
  const HALTEN = 550;
  let zeit = 0, start = null, schlucken = false;
  function aus() { clearTimeout(zeit); start = null; }
  dock.addEventListener("pointerdown", (e) => {
    aus(); start = { x: e.clientX, y: e.clientY };
    zeit = setTimeout(() => {
      start = null; schlucken = true;
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {   }
      menueOeffnen();
      setTimeout(() => { schlucken = false; }, 700);
    }, HALTEN);
  });
  dock.addEventListener("pointermove", (e) => { if (start && (Math.abs(e.clientX - start.x) > 12 || Math.abs(e.clientY - start.y) > 12)) aus(); });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) dock.addEventListener(t, aus);
  dock.addEventListener("click", (e) => { if (schlucken) { e.stopPropagation(); e.preventDefault(); schlucken = false; } }, true);
  dock.addEventListener("contextmenu", (e) => e.preventDefault());
})();
