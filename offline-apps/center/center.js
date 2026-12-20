(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc;
  const CV = "OFFK3Y-CENTER-VERBINDEN1:", CP = "OFFK3Y-CENTER1:", CAAD = "OFFK3Y-CENTER1|";
  const ARTEN = { kauf: "Bestellung", support: "Support", problem: "Problem" };
  let eintraege = [], offen = null, filter = "alle", speicherUhr = 0;
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const hex = (u8) => Array.from(u8, (b) => ("0" + b.toString(16)).slice(-2)).join("");

  async function laden() { eintraege = await OK.geheimLesen("eintraege", []); }
  async function speichern() { await OK.geheimSchreiben("eintraege", eintraege); }
  async function schluessel(neu) {
    let s = await OK.geheimLesen("center_schluessel", null);
    if (!s && neu) { s = { a: hex(crypto.getRandomValues(new Uint8Array(8))), k: b64(crypto.getRandomValues(new Uint8Array(32))), zeit: Date.now() }; await OK.geheimSchreiben("center_schluessel", s); }
    return s;
  }
  const vorschau = (e) => (e.text || "").replace(/\s+/g, " ").trim().slice(0, 90);

  function listeBauen() {
    const q = ($("#suche").value || "").trim().toLowerCase();
    const treffer = eintraege.filter((e) => (filter === "alle" || e.art === filter) && (!q || ((e.titel || "") + " " + e.text + " " + (e.notiz || "")).toLowerCase().indexOf(q) >= 0))
      .sort((a, b) => (a.erledigt ? 1 : 0) - (b.erledigt ? 1 : 0) || b.t - a.t);
    $("#liste").innerHTML = treffer.length ? treffer.map((e) => '<button class="zeile' + (e.erledigt ? " fertig" : "") + '" data-id="' + esc(e.id) + '"><span class="z-links"><span class="z-name sx-name">' +
      esc((ARTEN[e.art] || "Eintrag") + (e.notiz ? " · " + e.notiz.split("\n")[0].slice(0, 30) : "")) + '</span><span class="z-unter">' + esc(vorschau(e)) + '</span></span><span class="z-datum">' +
      OK.datum(e.t) + '<br><span class="' + (e.erledigt ? "z-fertig" : "z-offen") + '">' + (e.erledigt ? "erledigt" : "offen") + "</span></span></button>").join("")
      : '<p class="leer">' + (q ? "Nichts gefunden." : eintraege.length ? "In diesem Bereich ist nichts." :
        "Noch leer.<br><br>So kommt eine Anfrage hierher: im Admin-Kurier die Anfrage antippen → „Mit dem Center lesen“ → hier unten rechts auf + und den Code scannen.<br><br>Beim ersten Mal: oben rechts • • • → „Admin-Schlüssel“.") + "</p>";
    OK.sx();
  }
  function oeffnen(id) {
    offen = eintraege.find((e) => e.id === id); if (!offen) return;
    $("#e-titel").textContent = ARTEN[offen.art] || "Eintrag";
    $("#e-zeit").textContent = "Eingegangen " + OK.datum(offen.t, true) + (offen.uebernommen ? " · übernommen " + OK.datum(offen.uebernommen, true) : "");
    $("#e-text").textContent = offen.text || "";
    $("#e-notiz").value = offen.notiz || "";
    $("#e-stand").textContent = offen.erledigt ? "Erledigt" : "Offen";
    $("#e-erledigt").textContent = offen.erledigt ? "Wieder öffnen" : "Als erledigt markieren";
    CenterAdmin.aktionen(offen, $("#e-aktionen"));
    OK.zeige("s-eintrag");
  }
  async function schliessen() { clearTimeout(speicherUhr); if (offen) await speichern(); offen = null; $("#e-notiz").blur(); OK.zeige("s-haupt"); listeBauen(); }

  async function aufnehmen(roh) {
    roh = String(roh || "").replace(/\s+/g, "");
    if (roh.toUpperCase().startsWith(CV)) {
      OK.blatt('<h2 class="sx-name">Das ist der Schlüssel</h2><p class="text">Dieser Schlüssel gehört in den <b>OFFK3Y-Codec</b>, nicht hierher:<br><br>' +
        "1. In der Werkstatt beim Gerät „Admin-Code zeigen“ und den Code mit dem OFFK3Y-Codec scannen<br>2. Im Admin-Fenster: <b>Mit OFFK3Y Center verbinden</b><br>3. lange ins Feld drücken → <b>Einsetzen</b> → <b>Verbinden</b><br><br>" +
        "Danach im Admin-Fenster „Admin-Schlüssel ans Center übergeben“.</p><button class=\"knopf\" data-zu>Verstanden</button>");
      return false;
    }
    if (!roh.startsWith(CP) && !roh.startsWith(CenterAdmin.PRAEFIX)) { OK.meldung(roh.startsWith("OFFK3Y-UEBERGABE") ? "Das ist für OFFK3Y, nicht fürs Center." : "In der Zwischenablage liegt nichts aus OFFK3Y."); return false; }
    const s = await schluessel(false);
    if (!s) { OK.meldung("Erst verbinden: oben rechts • • • → „Mit OFFK3Y verbinden“."); return false; }
    if (roh.startsWith(CenterAdmin.PRAEFIX)) { const ok = await CenterAdmin.uebernehmen(roh, s); if (ok) merkSetzen(""); return ok; }
    const punkt = roh.indexOf(".", CP.length), a = roh.slice(CP.length, punkt);
    if (punkt < 0 || a !== s.a) { OK.meldung("Diese Anfrage ist für ein anderes Center verschlüsselt – bitte im Codec neu verbinden."); return false; }
    let e = null;
    try {
      const alles = unb64(roh.slice(punkt + 1)), k = await crypto.subtle.importKey("raw", unb64(s.k), "AES-GCM", false, ["decrypt"]);
      e = JSON.parse(OK.dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: alles.subarray(0, 12), additionalData: OK.enc.encode(CAAD + a) }, k, alles.subarray(12))));
    } catch (x) { e = null; }
    if (!e || typeof e.text !== "string") { OK.meldung("Anfrage ließ sich nicht öffnen (beschädigt?)."); return false; }
    const id = String(e.id || OK.id()).replace(/[^0-9a-f]/g, "").slice(0, 32) || OK.id();
    if (eintraege.some((x) => x.id === id)) { OK.meldung("Diese Anfrage ist schon im Center."); oeffnen(id); return true; }
    const n = { id, art: ARTEN[e.art] ? e.art : "support", titel: String(e.titel || "").slice(0, 120), text: e.text.slice(0, 20000), t: Number(e.t) || Date.now(), uebernommen: Date.now(), erledigt: false, notiz: "" };
    eintraege.push(n); await speichern();
    merkSetzen("");
    OK.meldung("Übernommen ✓", true); listeBauen(); oeffnen(id);
    return true;
  }
  function einsetzen() {
    const feld = () => {
      OK.blatt('<h2 class="sx-name">Aus Zwischenablage einsetzen</h2><p class="text">Lange ins Feld drücken → <b>Einsetzen</b>.</p>' +
        '<textarea id="c-feld" rows="4" spellcheck="false" autocapitalize="off" placeholder="Hier einsetzen"></textarea>' +
        '<button class="knopf voll" id="c-ok">Übernehmen</button><button class="knopf" data-zu>Abbrechen</button>');
      $("#c-ok").addEventListener("click", async () => { const t = $("#c-feld").value; OK.ablageLeeren(); if (await aufnehmen(t)) OK.blattZu(); });
    };
    try {
      if (navigator.clipboard && navigator.clipboard.readText) { navigator.clipboard.readText().then((t) => (t && (t.startsWith(CP) || t.startsWith(CenterAdmin.PRAEFIX)) ? aufnehmen(t).then((ok) => { if (ok) OK.ablageSpaeterLeeren(0); }) : feld()), feld); return; }
    } catch (x) {   }
    feld();
  }

  const ABLAGE_MERK = "offk3y-center-schluessel-ablage";
  const merkLesen = () => { try { return sessionStorage.getItem(ABLAGE_MERK) || ""; } catch (x) { return ""; } };
  const merkSetzen = (w) => { try { if (w) sessionStorage.setItem(ABLAGE_MERK, w); else sessionStorage.removeItem(ABLAGE_MERK); } catch (x) {   } };
  function sperreSichtbar() {
    const w = document.documentElement, f = document.getElementById("fake");
    return w.classList.contains("sp-an") || w.classList.contains("fake-kulisse") || !!(f && !f.classList.contains("weg"));
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && merkLesen()) merkSetzen("weg"); });
  document.addEventListener("click", (e) => {
    if (merkLesen() !== "weg" || sperreSichtbar()) return;
    const t = e.target && e.target.closest ? e.target : null;
    if (t && (t.closest("#neu") || t.closest("#blatt") || t.closest("#mehr"))) return;
    merkSetzen("");
    OK.ablageLeeren();
    OK.meldung("Center-Schlüssel aus der Zwischenablage entfernt.");
  }, true);

  async function menue() {
    const s0 = await schluessel(false), s = s0 || await schluessel(true);
    const text = CV + b64(OK.enc.encode(JSON.stringify({ a: s.a, k: s.k })));
    const st = await OK.geheimLesen("admin_status", null);
    OK.blatt('<h2 class="sx-name">Center</h2>' +
      (st ? '<button class="m-zeile" id="m-status"><span>Letzter Status<br><span class="leise klein">' + OK.datum(Number(st.t) || st.gescannt || Date.now(), true) + '</span></span><span class="leise">›</span></button>' : "") +
      '<button class="m-zeile" id="m-sperren"><span>Gerät sperren</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-schluessel"><span>Admin-Schlüssel</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-einsetzen"><span>Aus Zwischenablage einsetzen</span><span class="leise">›</span></button>' +
      '<button class="m-zeile" id="m-verbinden"><span>' + (s0 ? "Schlüssel nochmal kopieren" : "Mit OFFK3Y verbinden") + '</span><span class="leise">›</span></button>' +
      (s0 ? '<p class="text leise klein" style="margin:12px 0 0">Verbunden ✓</p>'
          : '<ol class="text leise klein" style="margin:12px 0 0;padding-left:20px">' +
            "<li>Oben auf „Mit OFFK3Y verbinden“ tippen – das kopiert den Schlüssel.</li>" +
            "<li>In der Werkstatt beim Gerät „Admin-Code zeigen“ und den Code mit dem OFFK3Y-Codec scannen.</li>" +
            "<li>Im Admin-Fenster „Mit OFFK3Y Center verbinden“ tippen.</li>" +
            "<li>Lange ins Feld drücken → „Einsetzen“ → „Verbinden“.</li></ol>") +
      '<p class="leise klein" style="margin:14px 0 0">' + eintraege.length + " Einträge · " + eintraege.filter((e) => !e.erledigt).length + " offen</p>" +
      '<button class="knopf" data-zu>Schließen</button>');
    if (st) $("#m-status").addEventListener("click", () => { OK.blattZu(); CenterAdmin.letzterStatus(); });
    $("#m-sperren").addEventListener("click", () => { OK.blattZu(); CenterAdmin.sperrenNummer(); });
    $("#m-schluessel").addEventListener("click", () => { OK.blattZu(); CenterAdmin.schluesselMenue(); });
    $("#m-einsetzen").addEventListener("click", () => { OK.blattZu(); einsetzen(); });
    $("#m-verbinden").addEventListener("click", () => {
      const fertig = (ok) => {
        OK.meldung(ok ? "Schlüssel kopiert ✓\nJetzt im OFFK3Y-Codec einsetzen." : "Kopieren ging nicht – bitte nochmal tippen.", true);
        if (ok) { OK.blattZu(); merkSetzen("da"); }
      };
      const ersatz = () => {
        let ok = false; const t = document.createElement("textarea");
        t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
        document.body.appendChild(t);
        try { t.select(); t.setSelectionRange(0, text.length); ok = document.execCommand("copy"); } catch (x) { ok = false; }
        t.remove(); return ok;
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => fertig(true), () => fertig(ersatz())); return; }
      } catch (x) {   }
      fertig(ersatz());
    });
  }
  function druckMenue(z) {
    const e = eintraege.find((x) => x.id === z.getAttribute("data-id")); if (!e) return;
    OK.druckMenue(window.spT(ARTEN[e.art] || "Eintrag"), [
      ["Öffnen", () => oeffnen(e.id)],
      ["Bereich ändern (jetzt: " + (ARTEN[e.art] || "") + ")", async () => {
        const liste = Object.keys(ARTEN), i = liste.indexOf(e.art);
        e.art = liste[(i + 1) % liste.length]; await speichern(); listeBauen(); OK.meldung("Bereich: " + ARTEN[e.art]);
      }],
      ["Eintrag löschen", async () => {
        if (!(await OK.frage("Eintrag löschen?", "Dieser Eintrag wird endgültig gelöscht.", "Löschen", true))) return;
        eintraege = eintraege.filter((x) => x !== e); if (offen === e) offen = null; await speichern(); listeBauen();
      }, "rot"],
    ]);
  }
  function eintragMenue() {
    if (!offen) return;
    OK.blatt('<h2 class="sx-name">' + esc(ARTEN[offen.art] || "Eintrag") + '</h2>' +
      '<button class="m-zeile" id="m-art"><span>Bereich ändern</span><span class="leise">' + esc(ARTEN[offen.art] || "") + ' ›</span></button>' +
      '<button class="knopf rot" id="m-weg">Eintrag löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#m-art").addEventListener("click", async () => {
      const liste = Object.keys(ARTEN), i = liste.indexOf(offen.art);
      offen.art = liste[(i + 1) % liste.length]; await speichern(); OK.blattZu(); oeffnen(offen.id);
    });
    $("#m-weg").addEventListener("click", async () => {
      const e = offen;
      if (!(await OK.frage("Eintrag löschen?", "Dieser Eintrag wird endgültig gelöscht.", "Löschen", true))) return;
      eintraege = eintraege.filter((x) => x !== e); offen = null; await speichern(); OK.zeige("s-haupt"); listeBauen();
    });
  }

  async function neuGescannt(e) {
    const alt = eintraege.find((x) => x.id === e.id);
    if (alt) {
      if (!alt.info && e.info) { alt.info = e.info; alt.absender = e.absender; await speichern(); }
      OK.meldung("Diese Anfrage ist schon im Center."); oeffnen(alt.id); return;
    }
    eintraege.push(e); await speichern();
    OK.meldung("Übernommen ✓", true); listeBauen(); oeffnen(e.id);
  }

  OK.start(async () => {
    await laden(); listeBauen();
    CenterAdmin.init({ neu: neuGescannt, speichern, zurueck: () => { if (offen) oeffnen(offen.id); else { OK.zeige("s-haupt"); listeBauen(); } } });
    $("#suche").addEventListener("input", listeBauen);
    $("#reiter").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-f]"); if (!b) return;
      filter = b.getAttribute("data-f");
      for (const x of $("#reiter").querySelectorAll("[data-f]")) x.classList.toggle("an", x === b);
      listeBauen();
    });
    $("#liste").addEventListener("click", (e) => { const z = e.target.closest(".zeile"); if (z) oeffnen(z.getAttribute("data-id")); });
    OK.gedrueckt($("#liste"), ".zeile[data-id]", druckMenue);
    $("#neu").addEventListener("click", () => CenterAdmin.scannen());
    $("#mehr").addEventListener("click", menue);
    $("#zurueck").addEventListener("click", schliessen);
    $("#e-mehr").addEventListener("click", eintragMenue);
    $("#e-erledigt").addEventListener("click", async () => { if (!offen) return; offen.erledigt = !offen.erledigt; await speichern(); oeffnen(offen.id); });
    $("#e-notiz").addEventListener("input", () => {
      if (!offen) return; offen.notiz = $("#e-notiz").value;
      clearTimeout(speicherUhr); speicherUhr = setTimeout(() => speichern(), 500);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden && offen) speichern(); });
  });
})();
