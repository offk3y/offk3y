(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const QR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 3.5h6.5v6.5H3.5z"/><path d="M14 3.5h6.5v6.5H14z"/><path d="M3.5 14h6.5v6.5H3.5z"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 20.5h2M20.5 14v2"/></svg>';
  function codeKachel() {
    const b = document.createElement("button"); b.type = "button"; b.className = "kk-code";
    b.innerHTML = QR + "<span>Mein Code</span>";
    b.setAttribute("aria-label", "Mein Code anzeigen");
    b.onclick = () => meinCodeZeigen();
    return b;
  }
  const SYM = {
    blockiert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>',
    verloren: '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>',
    getrennt: '<svg viewBox="0 0 24 24"><path d="M9.5 14.5l-2 2a3 3 0 0 1-4.2-4.2l3-3a3 3 0 0 1 4.2 0"/><path d="M14.5 9.5l2-2a3 3 0 0 1 4.2 4.2l-3 3a3 3 0 0 1-4.2 0"/><path d="M4 4l16 16"/></svg>'
  };
  function kachelStatus(k) {
    try { if (typeof istGesperrt === "function" && istGesperrt(k.adresse)) return { art: "blockiert", text: "Blockiert", symbol: SYM.blockiert }; } catch (x) {   }
    let bek = {}; try { bek = (typeof lies === "function" && lies("verloren_bekannt", {})) || {}; } catch (x) { bek = {}; }
    try { if (typeof kontaktGeraetVerloren === "function" && kontaktGeraetVerloren(k.adresse)) return { art: "verloren", text: "OFFK3Y-Gerät verloren gemeldet", symbol: SYM.verloren }; } catch (x) {   }
    if (bek[k.adresse] === "verloren") return { art: "verloren", text: "OFFK3Y-Gerät verloren gemeldet", symbol: SYM.verloren };
    try { if (typeof kontaktGeraetAbgelaufen === "function" && kontaktGeraetAbgelaufen(k.adresse)) return { art: "verloren", text: "Laufzeit abgelaufen", symbol: SYM.verloren }; } catch (x) {   }
    if (bek[k.adresse] === "abgelaufen") return { art: "verloren", text: "Laufzeit abgelaufen", symbol: SYM.verloren };
    if (k.getrennt) return { art: "getrennt", text: "Nicht verbunden", symbol: SYM.getrennt };
    return null;
  }
  kontakteZeigen = ((alt) => function () {
    const w = alt.apply(this, arguments);
    const box = $("#kontaktliste"); if (!box) return w;
    box.classList.add("kacheln");
    $("#t-kon").classList.add("kacheln");
    const q = ($("#kon-suche").value || "").trim().toLowerCase();
    const liste = kontakte.filter((k) => k.name.toLowerCase().includes(q)).sort(nachNamen);
    const zeilen = box.querySelectorAll(".kon-zeile");
    zeilen.forEach((z, i) => {
      const k = liste[i]; if (!k) return;
      const ring = document.createElement("span"); ring.className = "kk-ring" + (k.pub ? " an" : ""); ring.setAttribute("aria-hidden", "true");
      ring.textContent = anfangsZeichen(k.name);
      z.insertBefore(ring, z.firstChild);
      const nm = z.querySelector(".kon-name"); if (nm) nm.textContent = k.name;
      if (!k.pub) z.classList.add("kk-ohne");
      z.setAttribute("aria-label", k.name);
      z.dataset.adr = k.adresse;
      try { const st = typeof torStandVon === "function" ? torStandVon(k.adresse) : null; if (st !== null) z.dataset.tor = (window.torZeichen && window.torZeichen(k.adresse)) || (st ? "1" : "0"); } catch (x) {   }
      const st = kachelStatus(k);
      if (st) {
        z.classList.add("kk-status", "kk-" + st.art);
        const m = document.createElement("span"); m.className = "kk-marke"; m.setAttribute("aria-hidden", "true"); m.innerHTML = st.symbol;
        ring.appendChild(m);
        const u = document.createElement("small"); u.className = "kk-status-text"; u.textContent = st.text; z.appendChild(u);
        z.setAttribute("aria-label", k.name + " – " + st.text);
      }
    });
    if (!q) {
      const erste = box.querySelector(".kon-buchstabe, .hinweis");
      box.insertBefore(codeKachel(), erste || null);
    }
    return w;
  })(kontakteZeigen);
  $("#kon-suche").oninput = kontakteZeigen;
  const meinCode = () => meinCodeZeigen();
  const unten = document.createElement("button"); unten.type = "button"; unten.id = "b-kon-code"; unten.className = "gruppe-knopf";
  unten.setAttribute("aria-label", "Mein Code anzeigen"); unten.innerHTML = QR; unten.onclick = meinCode;
  $("#t-kon").appendChild(unten);
  try { if (typeof bereich !== "undefined" && bereich === "kon") kontakteZeigen(); } catch (x) {   }
})();

(function () {
  "use strict";
  function andocken() {
    if (!["kon-auswahl-leiste", "chat-auswahl-leiste"].some((id) => { const l = document.getElementById(id); return l && !l.classList.contains("weg"); })) return;
    const dock = document.getElementById("dock"); if (!dock) return;
    const oben = dock.getBoundingClientRect().top; if (!oben) return;
    const unten = Math.max(0, Math.round(window.innerHeight - oben));
    for (const id of ["kon-auswahl-leiste", "chat-auswahl-leiste"]) {
      const l = document.getElementById(id);
      if (l && !l.classList.contains("weg")) l.style.setProperty("bottom", unten + "px", "important");
    }
  }
  setInterval(andocken, 250);
  window.addEventListener("resize", andocken);
})();
