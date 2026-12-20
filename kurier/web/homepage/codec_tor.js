(function () {
  "use strict";
  const wahl = document.querySelector(".tor-wahl");
  if (!wahl) return;
  const knoepfe = Array.prototype.slice.call(wahl.querySelectorAll("button"));
  function zeigen(h) {
    knoepfe.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.handy === h)));
    document.querySelectorAll(".tor-teil").forEach((t) => { t.hidden = t.dataset.handy !== h; });
  }
  knoepfe.forEach((b) => b.addEventListener("click", () => zeigen(b.dataset.handy)));
  zeigen(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "iphone" : "android");
})();
