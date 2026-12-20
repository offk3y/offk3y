(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const blatt = $("#gruppe-blatt"), name = $("#gruppe-blatt-name"), liste = $("#gruppe-blatt-liste"), suche = $("#gruppe-blatt-suche");
  const feld = $("#gruppe-blatt-feld"), ok = $("#b-gruppe-blatt-ok");
  if (!blatt) return;
  let gewaehlt = [];

  function kontakteMitSchluessel() { try { return kontakte.filter((k) => k.pub && !k.getrennt).slice().sort(nachNamen); } catch (x) { return []; } }
  function zeigen() {
    const q = suche.value.trim().toLowerCase(), alle = kontakteMitSchluessel();
    liste.textContent = "";
    const treffer = alle.filter((k) => !q || k.name.toLowerCase().includes(q));
    if (!treffer.length) { const p = document.createElement("p"); p.className = "blatt-leer"; p.textContent = q ? "Kein Kontakt mit „" + suche.value.trim() + "“" : "Noch keine Kontakte"; liste.appendChild(p); }
    if (treffer.length >= 2) {
      const ids = treffer.map((k) => k.adresse), zahl = ids.filter((a) => gewaehlt.includes(a)).length, voll = zahl === ids.length;
      const r = document.createElement("div"); r.className = "blatt-alle";
      const s = document.createElement("span"); s.textContent = zahl + " von " + ids.length; r.appendChild(s);
      const b = document.createElement("button"); b.type = "button"; b.textContent = voll ? "Alle abwählen" : "Alle auswählen";
      b.addEventListener("pointerdown", (ev) => ev.preventDefault());
      b.onclick = () => { gewaehlt = voll ? gewaehlt.filter((a) => !ids.includes(a)) : [...new Set(gewaehlt.concat(ids))]; zeigen(); };
      r.appendChild(b); liste.appendChild(r);
    }
    for (const k of treffer) {
      const z = document.createElement("button"); z.type = "button"; z.className = "blatt-zeile" + (gewaehlt.includes(k.adresse) ? " gewaehlt" : "");
      z.setAttribute("role", "option"); z.setAttribute("aria-selected", gewaehlt.includes(k.adresse) ? "true" : "false");
      const n = document.createElement("span"); n.className = "blatt-name"; n.textContent = k.name; z.appendChild(n);
      z.onclick = () => { const i = gewaehlt.indexOf(k.adresse); if (i >= 0) gewaehlt.splice(i, 1); else gewaehlt.push(k.adresse); zeigen(); };
      liste.appendChild(z);
    }
    const chips = $("#gruppe-blatt-chips"); chips.textContent = "";
    for (const a of gewaehlt) {
      const k = alle.find((x) => x.adresse === a); if (!k) continue;
      const c = document.createElement("button"); c.type = "button"; c.className = "blatt-chip"; c.textContent = k.name + " ×";
      c.setAttribute("aria-label", k.name + " entfernen"); c.onclick = () => { gewaehlt = gewaehlt.filter((x) => x !== a); zeigen(); };
      chips.appendChild(c);
    }
    $("#gruppe-zahl-info").textContent = gewaehlt.length + " gewählt";
    $("#gruppe-blatt-info").classList.remove("fehler");
    $("#gruppe-blatt-info").textContent = alle.length < 2
      ? "Für eine Gruppe brauchst du mindestens zwei Kontakte."
      : "Mindestens zwei Kontakte wählen. Jeder bekommt eine Einladung – in der Gruppe ist nur, wer beitritt. Jede Nachricht geht verschlüsselt an jedes Mitglied einzeln.";
    knoepfe();
  }
  function fehlt() { return !name.value.trim() ? "Bitte einen Namen für die Gruppe eingeben" : gewaehlt.length < 2 ? "Bitte mindestens zwei Mitglieder wählen" : ""; }
  function knoepfe() { ok.disabled = false; ok.classList.toggle("unfertig", !!fehlt()); ok.textContent = feld.value.trim() ? "Erstellen + senden" : "Gruppe erstellen"; }
  name.addEventListener("input", knoepfe); feld.addEventListener("input", knoepfe); suche.addEventListener("input", zeigen);

  let laeuft = false;
  ok.onclick = async () => {
    if (laeuft) return;
    const f = fehlt(); if (f) { const i = $("#gruppe-blatt-info"); i.textContent = f; i.classList.add("fehler"); return; }
    laeuft = true; ok.disabled = true;
    try {
      const g = { id: hex(crypto.getRandomValues(new Uint8Array(8))), name: (nameSauber(name.value) || name.value.trim()).slice(0, 48),     m: [], gr: meineAdresse, t: Date.now() };
      gruppen.push(g); schreib("gruppen", gruppen);
      const eingeladen = gewaehlt.map((a) => kontakte.find((k) => k.adresse === a && k.pub)).filter(Boolean);
      (async () => {
        let gut = 0;
        for (const k of eingeladen) { try { if (await gruppeEinladen("g:" + g.id, k, true)) gut++; } catch (x) {   } }
        if (gut === eingeladen.length) melde(gut === 1 ? "Einladung gesendet" : gut + " Einladungen gesendet", "ok");
        else melde(gut + " von " + eingeladen.length + " Einladungen gesendet – Rest über „Mitglied hinzufügen“", "fehler");
      })();
      const text = feld.value.trim();
      if (text) {
        chatOeffnen("g:" + g.id);
        $("#chat-feld").value = text; await textSenden();
        const zurueck = $("#b-chat-zu"); if (zurueck) zurueck.click();
        chatListeZeigen();
        melde("Gruppe „" + g.name + "“ erstellt ✓", "ok");
        zu();
      } else {
        zu();
        setTimeout(() => { chatOeffnen("g:" + g.id); infoZeigen("Gruppe „" + g.name + "“ erstellt"); }, 320);
      }
      name.value = ""; feld.value = ""; gewaehlt = [];
    } catch (x) {
      melde("Gruppe nicht erstellt – bitte nochmal", "fehler");
    } finally { laeuft = false; knoepfe(); }
  };

  let offen = false;
  function auf() {
    if (offen) return;
    offen = true; suche.value = ""; zeigen();
    blatt.classList.remove("weg"); document.body.classList.add("blatt-offen");
    setTimeout(() => blatt.classList.add("an"), 20);
  }
  function zu() {
    if (!offen) return;
    offen = false; name.blur(); feld.blur(); suche.blur();
    blatt.classList.remove("an"); document.body.classList.remove("blatt-offen");
    setTimeout(() => { if (!offen) blatt.classList.add("weg"); }, 300);
  }
  $("#b-gruppe-blatt-zu").onclick = zu;
  ok.addEventListener("pointerdown", (e) => e.preventDefault());
  $("#gruppe-blatt-schleier").onclick = zu;
  document.addEventListener("keydown", (e) => { if (offen && e.key === "Escape") zu(); });
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target.closest("#b-gruppe-neu") : null;
    if (!t) return;
    e.stopPropagation(); e.preventDefault();
    auf();
  }, true);
  const tc = $("#t-chats");
  if (tc && window.MutationObserver) new MutationObserver(() => { if (offen && !laeuft && tc.classList.contains("weg")) zu(); }).observe(tc, { attributes: true, attributeFilter: ["class"] });
  einenSchrittZurueck = ((alt) => function () { if (offen && !ebeneDarueber()) { zu(); return true; } return alt.apply(this, arguments); })(einenSchrittZurueck);
  window.gruppeBlatt = { auf, zu };
})();
