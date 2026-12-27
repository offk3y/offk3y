"use strict";
(() => {
  const q = (s) => document.querySelector(s);
  const voll = (ms) => new Date(ms).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const lwName = (x) => (x.stick || x.name || "Stick") + " (" + String(x.laufwerk || x.pfad).slice(0, 2) + ")";
  const mehr = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);

  function fuellen(sel, zeilen, leer) {
    const alt = sel.value;
    sel.replaceChildren(...(zeilen.length ? zeilen : [{ wert: "", text: leer, aus: true }]).map((z) => {
      const o = document.createElement("option");
      o.value = z.wert; o.textContent = z.text; o.disabled = !!z.aus;
      return o;
    }));
    if (zeilen.some((z) => z.wert === alt && !z.aus)) sel.value = alt;
    else { const erst = zeilen.find((z) => !z.aus); sel.value = erst ? erst.wert : ""; }
    return !!sel.value;
  }

  function standText(s) {
    if (!s.zeit) return "Noch keine Kopie gemacht.";
    const neu = [s.geraete ? mehr(s.geraete, "neues Gerät", "neue Geräte") : "", s.ausweise ? mehr(s.ausweise, "neuer Ausweis", "neue Ausweise") : ""].filter(Boolean);
    return "Letzte Kopie: " + voll(s.zeit) + (s.stick ? " auf „" + s.stick + "“" : "") + ". " + (neu.length ? "Seitdem: " + neu.join(", ") + "." : "Seitdem kein neues Gerät und kein neuer Ausweis.");
  }

  async function notfallLaden() {
    let r;
    try { r = await api("/w/api/notfall"); } catch (x) { q("#notfall-stand").textContent = "Werkstatt nicht erreichbar"; return; }
    if (!r.ok) return;
    q("#notfall-kurz").textContent = r.stand.zeit ? "zuletzt " + voll(r.stand.zeit) : "noch keine";
    q("#notfall-stand").textContent = standText(r.stand);
    q("#notfall-machen").disabled = !fuellen(q("#notfall-ziel"), r.laufwerke.map((x) => ({ wert: x.pfad, aus: x.online,
      text: lwName(x) + (x.online ? " – Programm-Stick, geht nicht" : " · " + (x.frei / 1e9).toFixed(1).replace(".", ",") + " GB frei") })), "kein Stick eingesteckt");
    q("#notfall-zurueck").disabled = !fuellen(q("#notfall-quelle"), r.kopien.map((x) => ({ wert: x.pfad, aus: !x.stand,
      text: (x.stand ? "Kopie vom " + voll(x.stand) : "beschädigt: " + x.datei) + " · " + lwName(x) })), "keine Kopie gefunden");
  }

  q("#notfall-klapp").addEventListener("toggle", () => { if (q("#notfall-klapp").open) notfallLaden(); });
  q("#notfall-suchen").onclick = notfallLaden;
  q("#notfall-machen").onclick = async () => {
    const b = q("#notfall-machen"); b.disabled = true; b.textContent = "schreibt und prüft …";
    try {
      const r = await api("/w/api/notfall/kopie", { laufwerk: q("#notfall-ziel").value });
      if (!r.ok) alert(r.fehler || "Nicht möglich");
      else {
        alert("Notfall-Kopie geschrieben und geprüft ✓\n\n" + (r.schluessel ? "Tresor und " + mehr(r.schluessel, "Schlüsseldatei", "Schlüsseldateien") + " sind drauf."
          : "Achtung: Nur der Tresor ist drauf. Der Ordner mit den Schlüsseln für App und Onion-Adresse wurde auf diesem Laptop nicht gefunden – bitte Claude Bescheid sagen.") +
          (r.zu_gross.length ? "\n\nZu groß und NICHT dabei: " + r.zu_gross.join(", ") : "") + "\n\nStick jetzt abziehen: unten rechts „Hardware sicher entfernen“.");
        laden();
      }
    } catch (x) { alert("Werkstatt nicht erreichbar – es ist unklar, ob die Kopie fertig ist. Bitte nochmal."); }
    b.textContent = "Kopie schreiben";
    notfallLaden();
  };

  async function zurueck(passwort) {
    const r = await api("/w/api/notfall/zurueck", { pfad: q("#notfall-quelle").value, passwort });
    if (r.ok) {
      document.body.innerHTML = '<main class="wrap"><section class="karte"><h2>Wiederhergestellt ✓</h2><p>Stand vom ' + voll(r.stand) +
        '. Die Werkstatt hat sich beendet.</p><p>1. Stick abziehen und wieder wegschließen.<br>2. Das schwarze Fenster und diese Seite schließen.<br>3. <b>1 – GROSS STARTEN</b> öffnen, Admin-Passwort eingeben.<br>' +
        "4. Tagespaket zum Server bringen, dann den Rückfilm lesen: Er bringt zurück, was seit der Kopie dazukam.</p></section></main>";
    }
    return r;
  }
  const frageZu = () => { q("#notfall-frage").classList.add("weg"); q("#notfall-pw").value = ""; };
  q("#notfall-zurueck").onclick = async () => {
    const o = q("#notfall-quelle").selectedOptions[0];
    if (!o || !confirm("Werkstatt auf diesen Stand zurücksetzen?\n\n" + o.textContent + "\n\nWas du seitdem hier geändert hast, ist dann nicht mehr drin. Der jetzige Tresor bleibt als Datei liegen.")) return;
    const r = await zurueck("");
    if (!r.ok && r.passwort) { q("#notfall-frage").classList.remove("weg"); q("#notfall-pw").focus(); }
  };
  q("#notfall-nein").onclick = frageZu;
  q("#notfall-ja").onclick = async () => {
    const pw = q("#notfall-pw").value; if (!pw) return;
    const r = await zurueck(pw);
    if (!r.ok) { q("#notfall-pw").value = ""; melden(r.fehler || "Nicht möglich", false); }
  };

  window.notfallZeilen = (u, eintrag) => {
    const z = [], n = u.notfall, w = u.wher;
    if (n && (!n.zeit || n.alt || n.geraete)) {
      z.push(eintrag("warn", "Kopie", n.zeit ? "Notfall-Kopie erneuern" : "Noch keine Notfall-Kopie", sauber(standText(n)) + " Stick einstecken, dann Einstellungen → Notfall-Kopie.",
        '<button class="zweit klein" data-geh="einst" data-notfall-auf="1">Öffnen</button>'));
    }
    if (w && w.offen) z.unshift(eintrag("warn", "Kopie", "<b>Wiederhergestellt – Stand vom " + voll(w.stand) + "</b>",
      "Noch nicht fertig: Tagespaket zum Server bringen, dann den Rückfilm lesen. Er bringt zurück, was seit der Kopie dazukam."));
    else if (w) {
      const r = w.zurueck || {}, da = [r.KAUS ? mehr(r.KAUS, "Ausweis", "Ausweise") : "", r.KSIG ? mehr(r.KSIG, "Kurier-Fassung", "Kurier-Fassungen") : "",
        (r.KWEG || 0) + (r.KZU1 || 0) + (r.TDVA || 0) ? mehr((r.KWEG || 0) + (r.KZU1 || 0) + (r.TDVA || 0), "Sperre", "Sperren") : "", r.codes ? mehr(r.codes, "Aufladecode", "Aufladecodes") : ""].filter(Boolean);
      z.unshift(eintrag((w.fehlt || []).length ? "rot" : "ok", "Kopie", "<b>Wiederherstellung fertig</b> – Stand vom " + voll(w.stand),
        "Zurückgeholt: " + (da.join(", ") || "nichts nötig") + "." + ((r.laufzeit || []).length ? "<br>Laufzeit laut Server: " + r.laufzeit.map(sauber).join(", ") + "." : "") +
        ((w.fehlt || []).length ? "<br><b>Diese OFFK3Y-Geräte kennt die Kopie nicht – neu einrichten:</b> " + w.fehlt.map((g) => sauber(g.slice(0, 8))).join(", ") + "." : "") +
        "<br>Bitte prüfen, was du seit der Kopie von Hand geändert hast: Namen, Reservierungen, aufgehobene Sperren, Online-Zugang.",
        '<button class="zweit klein" data-notfall-gesehen="1">Gesehen</button>'));
    }
    return z;
  };
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-notfall-auf]")) { q("#notfall-klapp").open = true; q("#notfall-klapp").scrollIntoView({ block: "center" }); }
    if (e.target.closest("[data-notfall-gesehen]")) { await api("/w/api/notfall/gesehen", {}); laden(); }
  });
  notfallLaden();
})();
