(function () {
  "use strict";
  if (typeof kontakteZeigen !== "function" || typeof gesperrtListe !== "function") return;
  kontakteZeigen = ((alt) => function () {
    const w = alt.apply(this, arguments);
    try {
      const box = document.getElementById("kontaktliste"); if (!box) return w;
      const g = gesperrtListe();
      const fremde = Object.keys(g).filter((a) => !kontakte.some((c) => c.adresse === a));
      if (!fremde.length) return w;
      const kopf = document.createElement("div"); kopf.className = "sperr-kopf"; kopf.textContent = "Blockiert";
      box.appendChild(kopf);
      for (const a of fremde) {
        const z = document.createElement("button"); z.type = "button"; z.className = "sperr-zeile";
        const n = document.createElement("span"); n.className = "kon-name"; n.textContent = g[a].m || "Unbekannt";
        const h = document.createElement("small"); h.className = "sperr-hinweis"; h.textContent = "Blockierung aufheben";
        z.appendChild(sperrSymbol()); z.appendChild(n); z.appendChild(h);
        z.onclick = () => kontaktEntblockieren(a);
        box.appendChild(z);
      }
    } catch (x) {   }
    return w;
  })(kontakteZeigen);
})();
