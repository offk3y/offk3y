(function () {
  "use strict";
  const SEL = ".neu-knopf svg, .gruppe-knopf svg";
  function roehre(svg) {
    if (!svg || svg.dataset.neon) return;
    svg.dataset.neon = "1";
    const teile = Array.from(svg.querySelectorAll("path, circle, rect, line"));
    for (const t of teile) { t.classList.add("neon-aus"); t.setAttribute("vector-effect", "non-scaling-stroke"); }
    for (const t of teile) { const k = t.cloneNode(false); k.setAttribute("class", "neon-inn"); k.setAttribute("aria-hidden", "true"); svg.appendChild(k); }
  }
  function gluehen(svg) {
    if (!svg || svg.dataset.glueht) return;
    svg.dataset.glueht = "1"; svg.classList.add("gluehend");
    const teile = Array.from(svg.querySelectorAll("path, circle, rect, line"));
    for (const t of teile) { t.classList.add("gl-aus"); t.setAttribute("vector-effect", "non-scaling-stroke"); }
    for (const t of teile) { const k = t.cloneNode(false); k.setAttribute("class", "gl-inn"); k.setAttribute("aria-hidden", "true"); svg.appendChild(k); }
  }
  function alle() { document.querySelectorAll(SEL).forEach(roehre); document.querySelectorAll("#b-mikro > svg").forEach(gluehen); }
  alle();
  if (window.MutationObserver) new MutationObserver(alle).observe(document.body, { childList: true, subtree: true });
})();
