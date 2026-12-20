(function () {
  "use strict";
  const menue = document.getElementById("s-menue"); if (!menue) return;
  menue.classList.add("m8");
  try { if (window.strichschrift) window.strichschrift.neu(); } catch (x) {   }
  function gruppieren() {
    for (const karte of menue.querySelectorAll(":scope > .karte, #m-technik > .karte")) {
      if (!karte.dataset.m8) {
        karte.dataset.m8 = "1";
        let gruppe = null;
        for (const el of Array.from(karte.children)) {
          const istHinweis = el.matches("p.hinweis, p.ok, pre, #m-aufladen-form, #m-name-form, #m-stufe-text, #m-stufe-mehr, .m-unterpunkt");
          if (!gruppe || !istHinweis) { gruppe = document.createElement("div"); gruppe.className = "m8-zeile"; karte.insertBefore(gruppe, el); }
          gruppe.appendChild(el);
        }
      }
      let n = 0;
      for (const z of karte.querySelectorAll(":scope > .m8-zeile")) {
        const sichtbar = Array.from(z.children).some((c) => !c.classList.contains("weg") && getComputedStyle(c).display !== "none");
        z.classList.toggle("leer", !sichtbar);
        if (sichtbar) z.classList.toggle("streifen", n++ % 2 === 1);
      }
    }
  }
  gruppieren(); setInterval(() => { if (!menue.classList.contains("weg") && !document.hidden) gruppieren(); }, 1000);
  if (typeof menueOeffnen === "function") { const alt = menueOeffnen; menueOeffnen = function () { const r = alt.apply(this, arguments); try { gruppieren(); } catch (x) {   } return r; }; }
})();
