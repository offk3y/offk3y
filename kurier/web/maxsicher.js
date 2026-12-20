(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const sichtbar = (s) => { const l = s && s.closest("label"); return !!(l && !l.classList.contains("weg")); };
  const SCHRITTE = [
    { id: "m-kurzcode", ok: () => { try { const g = lies("kurz_code", null); return !!(g && g.n >= 4); } catch (x) { return false; } } },
    { id: "m-notfall" },
    { id: "m-notiz" },
    { id: "m-notiz-jedes" },
    { id: "m-eingang", nurWennDa: true },
  ];
  const dabei = (st) => { const s = $(st.id); return !!s && (!st.nurWennDa || sichtbar(s)); };
  const alleAn = () => SCHRITTE.every((st) => !dabei(st) ? !!st.nurWennDa : $(st.id).checked && (!st.ok || st.ok()));
  const pause = (ms) => new Promise((x) => setTimeout(x, ms));

  function malen() {
    const max = alleAn(), a = $("m-sicher-std"), b = $("m-sicher-max");
    if (a) { a.classList.toggle("an", !max); a.setAttribute("aria-pressed", String(!max)); }
    if (b) { b.classList.toggle("an", max); b.setAttribute("aria-pressed", String(max)); }
  }
  let laeuft = false;

  async function los() {
    const eingang = dabei(SCHRITTE[4]);
    const ok = await bestaetigen("Maximale Sicherheit",
      "OFFK3Y führt dich jetzt nacheinander durch alles, was dich im Alltag am besten schützt: Kurz-Code, Notfall-Code, Notiz-Tarnung bei jedem Start" +
      (eingang ? " und „Als Notizen tarnen“" : "") + ". Was schon an ist, wird übersprungen. Brichst du ab, bleibt das bisher Eingestellte an.",
      "Los", warnSymbol());
    if (!ok) return;
    laeuft = true;
    try {
      for (const st of SCHRITTE) {
        if (!dabei(st)) continue;
        const s = $(st.id);
        if (s.checked && (!st.ok || st.ok())) continue;
        if (s.checked) {
          await pause(300);
          const ja = await bestaetigen("Kurz-Code zu kurz", "Für maximale Sicherheit braucht der Kurz-Code mindestens 4 Kacheln – deiner ist kürzer. " +
            "Dafür schaltest du ihn gleich einmal aus und legst ihn danach neu fest.", "Neu festlegen", warnSymbol());
          if (!ja) { melde("Maximale Sicherheit: abgebrochen – das bisher Eingestellte bleibt an"); return; }
          s.checked = false;
          try { await s.onchange(); } catch (x) {   }
          if (s.checked) { melde("Maximale Sicherheit: abgebrochen – das bisher Eingestellte bleibt an"); return; }
        }
        await pause(300);
        s.checked = true;
        window.__kcMin4 = true;
        try { await s.onchange(); } catch (x) {   } finally { window.__kcMin4 = false; }
        if (!s.checked) { melde("Maximale Sicherheit: abgebrochen – das bisher Eingestellte bleibt an"); return; }
      }
    } finally { laeuft = false; malen(); }
    await pause(1800);
    if (alleAn()) melde("Maximale Sicherheit ist an ✓");
    malen();
  }

  const std = $("m-sicher-std"), max = $("m-sicher-max");
  if (!std || !max) return;
  max.onclick = () => {
    if (laeuft) return;
    if (alleAn()) { melde("Maximale Sicherheit ist an ✓"); return; }
    los();
  };
  std.onclick = () => {
    if (laeuft || !alleAn()) return;
    melde("Zurück zur Standard-Sicherheit: einzelne Punkte über die Schalter darunter ausschalten");
  };
  malen();
  setInterval(() => { const sm = $("s-menue"); if (sm && !sm.classList.contains("weg") && !document.hidden) malen(); }, 800);
})();
