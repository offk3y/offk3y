(function () {
  "use strict";
  function namenFassen() {
    for (const n of document.querySelectorAll("#verl-liste .verl-name")) {
      if (n.querySelector(".vn-text") || n.querySelector("mark")) continue;
      const t = document.createElement("span"); t.className = "vn-text";
      while (n.firstChild && n.firstChild.nodeType === 3) t.appendChild(n.firstChild);
      if (!t.textContent.trim()) continue;
      n.insertBefore(t, n.firstChild);
    }
  }
  verlaufZeigen = ((alt) => function () { const r = alt.apply(this, arguments); try { namenFassen(); } catch (x) {   } return r; })(verlaufZeigen);
  namenFassen();
})();
