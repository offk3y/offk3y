(function () {
  "use strict";
  const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  document.querySelectorAll(".kon-suche").forEach((feld) => {
    const ein = feld.querySelector("input"); if (!ein) return;
    const x = document.createElement("button"); x.type = "button"; x.className = "such-x weg"; x.innerHTML = KREUZ;
    x.setAttribute("aria-label", "Suche leeren");
    ein.insertAdjacentElement("afterend", x);
    const pruefen = () => x.classList.toggle("weg", !ein.value);
    ein.addEventListener("input", pruefen);
    x.addEventListener("pointerdown", (ev) => ev.preventDefault());
    x.addEventListener("click", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      ein.value = ""; pruefen();
      ein.dispatchEvent(new Event("input", { bubbles: true }));
      ein.blur();
    });
    setInterval(pruefen, 500);
  });
  document.querySelectorAll('input:not([type]), input[type="text"], input[type="search"]').forEach((f, i) => {
    if (f.type !== "search") f.type = "search";
    if (!f.name) f.name = "such-" + (f.id || "feld" + i);
    f.setAttribute("autocomplete", "off"); f.setAttribute("autocorrect", "off"); f.setAttribute("spellcheck", "false");
  });
})();
