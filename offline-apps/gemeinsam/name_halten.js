(function () {
  "use strict";
  const titelVon = (e) => (e.target && e.target.closest ? e.target.closest("#s-haupt .titel, #s-haupt .kopf h1") : null);
  let uhr = 0, start = null, geschluckt = 0;
  document.addEventListener("touchstart", (e) => {
    const t = titelVon(e);
    if (t && !t.closest("button") && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener("pointerdown", (e) => {
    const t = titelVon(e); if (!t) return;
    e.stopImmediatePropagation();
    clearTimeout(uhr); start = { x: e.clientX, y: e.clientY };
    uhr = setTimeout(() => {
      start = null; geschluckt = Date.now();
      t.classList.add("gedrueckt"); setTimeout(() => t.classList.remove("gedrueckt"), 450);
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {   }
      if (window.OK && OK.zugang) OK.zugang();
    }, 500);
  }, true);
  const weg = (e) => { if (!start) return; if (e.type === "pointermove" && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) return; clearTimeout(uhr); start = null; };
  document.addEventListener("pointermove", weg, true); document.addEventListener("pointerup", weg, true); document.addEventListener("pointercancel", weg, true);
  document.addEventListener("click", (e) => { if (Date.now() - geschluckt < 1500 && e.target.closest && e.target.closest("#s-haupt .kopf")) { geschluckt = 0; e.stopPropagation(); e.preventDefault(); } }, true);
})();
