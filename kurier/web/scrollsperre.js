(function () {
  "use strict";
  let x0 = 0, y0 = 0;
  const istOverlay = (e) => {
    const st = getComputedStyle(e);
    if (st.position !== "fixed") return false;
    if ((parseInt(st.zIndex, 10) || 0) >= 900) return true;
    const r = e.getBoundingClientRect();
    return r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8;
  };
  let kette = null;
  const scrollbar = (e) => {
    if (e.tagName === "TEXTAREA" || e.tagName === "SELECT") return true;
    const o = getComputedStyle(e).overflowY;
    return o === "auto" || o === "scroll";
  };
  document.addEventListener("touchstart", (ev) => {
    if (ev.touches.length !== 1) { kette = null; return; }
    x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY;
    kette = null;
    const liste = [];
    for (let e = ev.target; e && e.nodeType === 1 && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      if (scrollbar(e)) liste.push(e);
      if (istOverlay(e)) { kette = liste; return; }
    }
  }, { passive: true, capture: true });
  const kannNoch = (e, dy) => {
    if (e.scrollHeight <= e.clientHeight + 1) return false;
    const oben = e.scrollTop <= 0, unten = e.scrollTop + e.clientHeight >= e.scrollHeight - 1;
    return !((dy > 0 && oben) || (dy < 0 && unten));
  };
  document.addEventListener("touchmove", (ev) => {
    if (!kette || ev.touches.length !== 1 || !ev.cancelable) return;
    const x = ev.touches[0].clientX, y = ev.touches[0].clientY, dx = x - x0, dy = y - y0;
    x0 = x; y0 = y;
    if (Math.abs(dx) > Math.abs(dy)) return;
    if (!kette.some((e) => kannNoch(e, dy))) ev.preventDefault();
  }, { passive: false, capture: true });
})();
