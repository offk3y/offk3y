"use strict";
(function () {
  const ST = { 1: "ausgeführt ✓", 2: "abgelehnt", 3: "ungültig", 4: "wartet auf deinen Tipp", 5: "abgelaufen", 6: "läuft …" };
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const zeit = (ms) => ms ? new Date(ms).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

  const titel = document.createElement("h2"); titel.className = "rot-titel"; titel.hidden = true; titel.textContent = "⚑ Aufträge vom Admin-OFFK3Y";
  const liste = document.createElement("div"); liste.className = "liste"; liste.hidden = true; liste.id = "ow-auftraege";
  { const vor = document.getElementById("probleme-titel"); if (vor) { vor.parentNode.insertBefore(titel, vor); vor.parentNode.insertBefore(liste, vor); } }

  const karte = document.createElement("details");
  karte.className = "klapp karte"; karte.id = "ow-klapp";
  karte.innerHTML = '<summary>Online-Werkstatt (Admin-OFFK3Y) <span id="ow-kurz">…</span></summary><div class="innen">' +
    '<div id="ow-stand" class="stand"></div>' +
    '<div class="zeile"><button class="klein" id="ow-einrichten" type="button">Einrichten (Kamera)</button><button class="zweit klein" id="ow-foto" type="button">Aus Foto lesen</button>' +
    '<button class="rot klein" id="ow-widerruf" type="button">Zugang widerrufen</button></div>' +
    '<div class="zeile weg" id="ow-kamera-zeile"><video id="ow-video" autoplay playsinline muted style="width:320px;max-width:100%;border-radius:10px;background:#000"></video>' +
    '<button class="zweit klein" id="ow-kamera-aus" type="button">Kamera aus</button></div>' +
    '<div class="zeile"><input type="text" id="ow-text" placeholder="oder Code-Text einfügen (OKAD1… / OKAE1…)" autocomplete="off" style="flex:1;min-width:240px"><button class="zweit klein" id="ow-text-los" type="button">Übernehmen</button></div>' +
    '<div class="zeile weg" id="ow-widerruf-frage">Online-Zugang wirklich widerrufen? Danach geht vom Admin-OFFK3Y aus nichts mehr, bis neu eingerichtet ist. ' +
    '<button class="rot klein" id="ow-widerruf-ja" type="button">Widerrufen</button> <button class="zweit klein" id="ow-widerruf-nein" type="button">Abbrechen</button></div>' +
    '<p>So geht es: Im Admin-OFFK3Y auf „OFFK3Y“ tippen → <b>Online-Werkstatt</b> → Passwort festlegen → es zeigt einen QR (OKAD1). Hier „Einrichten“ tippen und ihn vor die Kamera halten. ' +
    'Danach den <b>OFFK3Y-Schlüssel</b> öffnen, 3 Sekunden auf seinen QR drücken (OKAE1) und den ebenso zeigen. Reihenfolge egal. Ab dem nächsten Tagespaket gilt der Zugang. ' +
    'Hier liegen nur die öffentlichen Schlüssel. Online gibt es nur Nummern – Namen bleiben hier. Jeder Befehl braucht einen frischen Code des OFFK3Y-Schlüssels. Geprüfte Aufträge führt die Werkstatt nach dem Rückfilm automatisch aus – nur <b>Entsperren</b> wartet auf deinen Tipp auf „Ausführen“ (Startseite).</p>' +
    '<input type="file" id="ow-datei" accept="image/*" hidden></div>';
  { const nach = document.getElementById("admin-klapp"); if (nach) nach.insertAdjacentElement("afterend", karte); else (document.getElementById("r-einst") || document.body).appendChild(karte); }
  const $w = (s) => document.getElementById(s);


  async function code(text) {
    const t = String(text || "").trim();
    if (!t) return;
    const r = await api("/w/api/online/einrichten", { code: t });
    if (!r.ok) { melden(r.fehler || "Code nicht angenommen", false); return false; }
    if (r.schritt === "bestaetigen") return bestaetigen(r);
    melden(r.schritt === "fertig" ? "Online-Werkstatt eingerichtet ✓ – gilt ab dem nächsten Tagespaket." : r.schritt === "auth" ? "Admin-OFFK3Y gelesen ✓ – jetzt den Einrichtungs-Code des OFFK3Y-Schlüssels (OKAE1) zeigen."
      : "OFFK3Y-Schlüssel gelesen ✓ – jetzt den QR des Admin-OFFK3Y (OKAD1) zeigen.", true);
    laden();
    return r.schritt;
  }
  async function bestaetigen(r) {
    kameraAus();
    const nr = String(r.admin_k || "").toUpperCase(), zeige = nr.slice(0, 4) + " " + nr.slice(4, 8);
    const ok = await new Promise((fertig) => {
      const hg = document.createElement("div"); hg.id = "abdeck-fenster";
      const box = document.createElement("div"); box.className = "abdeck-box";
      const h = document.createElement("h3"); h.textContent = "Admin-OFFK3Y prüfen";
      const p = document.createElement("p"); p.textContent = "Diese OFFK3Y-Nummer muss GENAU die Nummer deines Admin-OFFK3Y (S25) sein. Sonst „Stimmt nicht“ – dann hat jemand einen fremden Code gezeigt.";
      const z = document.createElement("div"); z.textContent = zeige; Object.assign(z.style, { font: "700 40px/1.3 monospace", letterSpacing: ".1em", color: "#ecc983", margin: "8px 0" });
      const k = document.createElement("p"); k.className = "leise"; k.textContent = "OFFK3Y-Schlüssel: " + (r.schluessel_k || "?");
      const ja = document.createElement("button"); ja.type = "button"; ja.className = "klein"; ja.textContent = "Nummer stimmt";
      const nein = document.createElement("button"); nein.type = "button"; nein.className = "zweit klein"; nein.textContent = "Stimmt nicht";
      const zu = (w) => { hg.remove(); fertig(w); };
      ja.onclick = () => zu(true); nein.onclick = () => zu(false);
      const reihe = document.createElement("div"); reihe.className = "reihe"; reihe.append(ja, nein);
      box.append(h, p, z, k, reihe); hg.appendChild(box); document.body.appendChild(hg); nein.focus();
    });
    const e = await api("/w/api/online/bestaetigen", { ja: ok, admin_k: r.admin_k || "" });
    melden(e.ok ? (ok ? "Online-Werkstatt eingerichtet ✓ – gilt ab dem nächsten Tagespaket." : "Verworfen – nichts eingerichtet.") : (e.fehler || "Nicht möglich"), e.ok && ok);
    laden();
    return "fertig";
  }
  let strom = null, uhr = null, zuletzt = "";
  function kameraAus() { clearTimeout(uhr); if (strom) { for (const t of strom.getTracks()) t.stop(); strom = null; } $w("ow-kamera-zeile").classList.add("weg"); }
  $w("ow-kamera-aus").onclick = kameraAus;
  $w("ow-einrichten").onclick = async () => {
    try { strom = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
    catch (x) { melden("Kamera nicht verfügbar – „Aus Foto lesen“ oder Code-Text einfügen.", false); return; }
    const v = $w("ow-video"); v.srcObject = strom; $w("ow-kamera-zeile").classList.remove("weg");
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    (async function schritt() {
      if (!strom) return;
      try {
        if (v.videoWidth) {
          c.width = v.videoWidth; c.height = v.videoHeight; g.drawImage(v, 0, 0);
          const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "attemptBoth" });
          const t = q && q.data ? q.data.trim() : "";
          if (/^OKA[DE]1\./.test(t) && t !== zuletzt) { zuletzt = t; if ((await code(t)) === "fertig") { kameraAus(); return; } }
        }
      } catch (x) {   }
      uhr = setTimeout(schritt, 150);
    })();
  };
  $w("ow-foto").onclick = () => { const d = $w("ow-datei"); d.value = ""; d.click(); };
  $w("ow-datei").onchange = async () => {
    const f = $w("ow-datei").files[0]; if (!f) return;
    try { const t = await qrAusBild(f); if (t) code(t); else melden("Kein QR-Code im Bild gefunden", false); } catch (x) { melden("Bild nicht lesbar", false); }
  };
  $w("ow-text-los").onclick = () => { code($w("ow-text").value); $w("ow-text").value = ""; };
  $w("ow-widerruf").onclick = () => $w("ow-widerruf-frage").classList.remove("weg");
  $w("ow-widerruf-nein").onclick = () => $w("ow-widerruf-frage").classList.add("weg");
  $w("ow-widerruf-ja").onclick = async () => {
    $w("ow-widerruf-frage").classList.add("weg");
    const r = await api("/w/api/online/widerrufen", {});
    melden(r.ok ? "Online-Zugang widerrufen – ab dem nächsten Tagespaket auch beim Server." : "Widerrufen ging nicht", r.ok); laden();
  };

  liste.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-auftrag]"); if (!b) return;
    b.disabled = true;
    const ja = b.dataset.ja === "1";
    const r = await api("/w/api/online/auftrag", { id: b.dataset.auftrag, ja });
    melden(r.ok ? (ja ? "Auftrag ausgeführt ✓ – gilt ab dem nächsten Tagespaket." : "Auftrag abgelehnt.") : (r.fehler || "Ging nicht"), r.ok);
    laden();
  });

  function was(a, arten) {
    const g = a.gid ? " – Gerät " + esc(String(a.gid).slice(0, 8)) + (a.name ? " (" + esc(a.name) + ")" : "") : "";
    if (a.art === "laufzeit") return "Laufzeit +" + a.m + " Monate" + g;
    if (a.art === "codes") return a.n + " Aufladecodes je " + a.m + " Monate (erscheinen danach unter „Aufladecodes“)";
    return esc((arten || {})[a.art] || a.art) + g;
  }
  let letzt = "";
  function zeigen() {
    const o = (typeof info !== "undefined" && info && info.online) || null;
    if (!o) { $w("ow-kurz").textContent = "Werkstatt neu starten"; return; }
    const sig = JSON.stringify(o);
    if (sig === letzt) return;
    letzt = sig;
    $w("ow-kurz").textContent = o.eingerichtet ? "eingerichtet · Nr. " + o.nr : o.schwebend ? "halb eingerichtet" : "nicht eingerichtet";
    $w("ow-stand").innerHTML = o.eingerichtet
      ? "Eingerichtet seit <b>" + zeit(o.seit) + "</b> · Zugang Nr. <b>" + o.nr + "</b> · Admin-OFFK3Y <b>" + esc(o.admin_k) + "</b> · OFFK3Y-Schlüssel <b>" + esc(o.schluessel) + "</b>"
      : o.schwebend && o.schwebend.bereit ? "Beide Codes gelesen – wartet auf deine Bestätigung der Admin-Nummer " + esc(String(o.schwebend.admin_k || "").toUpperCase()) + " (nochmal einen Code einlesen zeigt die Frage wieder)"
      : o.schwebend ? "Gelesen: " + (o.schwebend.admin ? "Admin-OFFK3Y ✓" : "Admin-OFFK3Y fehlt") + " · " + (o.schwebend.schluessel ? "OFFK3Y-Schlüssel ✓" : "OFFK3Y-Schlüssel fehlt")
      : "Nicht eingerichtet" + (o.nr ? " (Zugang Nr. " + o.nr + " widerrufen)" : "");
    $w("ow-widerruf").classList.toggle("weg", !o.eingerichtet);
    const jetzt = Date.now(), A = (o.auftraege || []).slice().reverse();
    const offen = A.filter((a) => a.status === 4), neuUng = A.filter((a) => a.status === 3 && jetzt - (a.ein || 0) < 3 * 86400000);
    const zuletzt = A.filter((a) => a.status !== 4 && !(a.status === 3 && jetzt - (a.ein || 0) < 3 * 86400000)).slice(0, 5);
    titel.hidden = liste.hidden = !(offen.length || neuUng.length || zuletzt.length);
    titel.textContent = offen.length ? "⚑ Aufträge vom Admin-OFFK3Y (" + offen.length + " warten)" : "Aufträge vom Admin-OFFK3Y";
    titel.className = offen.length || neuUng.length ? "rot-titel" : "";
    liste.innerHTML = offen.map((a) => '<div class="eintrag"><span class="chip warn">wartet</span><div class="was"><b>Auftrag vom Admin-OFFK3Y: ' + was(a, o.arten) + " – ausführen?</b>" +
        "<small>erstellt " + zeit(a.t) + " · angekommen " + zeit(a.ein) + " · Unterschrift und OFFK3Y-Schlüssel geprüft ✓</small></div>" +
        '<button class="klein" data-auftrag="' + esc(a.id) + '" data-ja="1" type="button">Ausführen</button><button class="zweit klein" data-auftrag="' + esc(a.id) + '" data-ja="0" type="button">Ablehnen</button></div>').join("") +
      neuUng.map((a) => '<div class="eintrag"><span class="chip falsch">⚠ ungültig</span><div class="was">' + was(a, o.arten) + "<small>" + zeit(a.ein) + " · nicht ausgeführt: " + esc(a.grund) +
        " – kam das nicht von dir, ist jemand am Server: dann den Online-Zugang widerrufen.</small></div></div>").join("") +
      zuletzt.map((a) => '<div class="eintrag"><span class="chip' + (a.status === 1 ? " ok" : "") + '">' + esc(ST[a.status] || "") + '</span><div class="was">' + was(a, o.arten) +
        "<small>" + zeit(a.aus || a.ein) + (a.grund ? " · " + esc(a.grund) : "") + "</small></div></div>").join("");
  }
  setInterval(zeigen, 1500);
})();
