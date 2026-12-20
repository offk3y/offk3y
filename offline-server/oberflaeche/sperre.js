(function () {
  const istFilm = /film\.html$/.test(location.pathname);
  const post = (p, d) => fetch(p, { method: "POST", headers: { "Content-Type": "application/json", "X-Werkstatt": "1" }, body: JSON.stringify(d || {}) }).then((r) => r.json());
  let zu = false, fenster = null;

  const filmModus = () => !!document.fullscreenElement || document.body.classList.contains("nur-film");

  function fensterZeigen() {
    fenster = document.createElement("div"); fenster.id = "sperr-fenster";
    const box = document.createElement("div"); box.className = "sperr-box";
    const h = document.createElement("h3"); h.textContent = "Werkstatt gesperrt";
    const p = document.createElement("p");
    p.textContent = istFilm ? "Das Vollbild wurde verlassen. Zum Bedienen die Werkstatt-PIN eingeben." : "Der Film läuft im Vollbild – die Werkstatt ist gesperrt. Zum Bedienen die Werkstatt-PIN eingeben.";
    const feld = document.createElement("input"); feld.type = "password"; feld.autocomplete = "off"; feld.setAttribute("aria-label", "Werkstatt-PIN");
    const knopf = document.createElement("button"); knopf.type = "button"; knopf.className = "klein"; knopf.textContent = "Entsperren";
    const meldung = document.createElement("p"); meldung.className = "leise";
    const auf = async () => {
      const pin = feld.value; feld.value = "";
      let r; try { r = await post("/w/api/sperre/auf", { pin }); } catch (x) { meldung.textContent = "Werkstatt nicht erreichbar"; return; }
      if (!r.ok) { meldung.textContent = r.fehler || "PIN falsch."; feld.focus(); return; }
      zu = false; lage();
      if (typeof window.laden === "function") try { window.laden(); } catch (x) {   }
    };
    knopf.onclick = auf;
    feld.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); auf(); } });
    const reihe = document.createElement("div"); reihe.className = "reihe"; reihe.append(feld, knopf);
    box.append(h, p, reihe, meldung); fenster.appendChild(box); document.body.appendChild(fenster);
    feld.focus();
  }

  function lage() {
    const soll = zu && !(istFilm && filmModus());
    if (soll && !fenster) fensterZeigen();
    if (!soll && fenster) { fenster.remove(); fenster = null; }
  }

  async function pruefen() {
    try { zu = !!(await (await fetch("/w/api/sperre", { cache: "no-store" })).json()).zu; } catch (x) { return; }
    lage();
  }

  window.werkstattSperren = async function () {
    zu = true;
    try { await post("/w/api/sperre/zu", {}); } catch (x) {   }
    lage();
  };
  window.werkstattSperreLage = lage;
  window.werkstattGesperrt = () => zu;
  document.addEventListener("fullscreenchange", lage);
  setInterval(pruefen, 2000);
  pruefen();
})();
