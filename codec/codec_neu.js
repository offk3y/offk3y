(function () {
  "use strict";
  function zahlSetzen(id) {
    const e = document.getElementById(id); if (!e) return;
    const m = /^(\d+)\s+(.*)$/.exec(e.textContent.trim()); if (!m) return;
    e.textContent = "";
    const b = document.createElement("b"); b.textContent = m[1];
    const s = document.createElement("span"); s.textContent = m[2];
    e.appendChild(b); e.appendChild(s);
  }
  konAuswahlZeigen = ((alt) => function () { const r = alt.apply(this, arguments); zahlSetzen("kon-auswahl-zahl"); return r; })(konAuswahlZeigen);
  zahlSetzen("kon-auswahl-zahl");
})();
