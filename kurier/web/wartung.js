(function () {
  "use strict";
  let an = false, uhr = 0, zusatz = "";
  const zeile = document.createElement("div"); zeile.id = "wartung-zeile"; zeile.className = "weg"; zeile.setAttribute("role", "status");
  document.body.appendChild(zeile);
  function zeigen() {
    zeile.textContent = "OFFK3Y wird gerade gewartet – gleich wieder da." + (zusatz ? " " + zusatz : "");
    zeile.classList.toggle("weg", !an);
    document.documentElement.classList.toggle("wartung", an);
  }
  function setzen(ja, text) {
    if (ja === an) { if (an) zeigen(); return; }
    an = ja; zeigen();
    clearInterval(uhr);
    if (an) uhr = setInterval(pruefen, 15000);
    else { try { if (typeof postHolen === "function") postHolen(true); } catch (x) {   } }
  }
  async function pruefen() {
    try {
      const a = await fetch(serverBasis() + "/api/hallo", { cache: "no-store" });
      if (a.ok) setzen(false);
    } catch (x) {   }
  }
  const altFetch = window.fetch.bind(window);
  window.fetch = async function (eingabe, opt) {
    const a = await altFetch(eingabe, opt);
    try {
      const url = String(eingabe && eingabe.url ? eingabe.url : eingabe);
      if (url.indexOf("/api/") >= 0 && url.indexOf(serverBasis()) === 0) {
        if (a.status === 503) { const d = await a.clone().json().catch(() => null); if (d && d.wartung) setzen(true, d.text || ""); }
        else if (a.ok && an) setzen(false);
      }
    } catch (x) {   }
    return a;
  };
  ruf = ((alt) => async function () {
    if (an) throw new Error("Wartung");
    return alt.apply(this, arguments);
  })(ruf);
  tagApi = ((alt) => async function () {
    if (an) return { ok: false, wartung: true, fehler: "OFFK3Y wird gerade gewartet – gleich wieder da." };
    return alt.apply(this, arguments);
  })(tagApi);
  melde = ((alt) => function (text, art) { if (an && art === "fehler") return; return alt.apply(this, arguments); })(melde);
  window.wartung = { an: () => an, setzen };
})();
