(function () {
  "use strict";
  const $ = OK.$, esc = OK.esc, P = window.openpgp;
  const VOR = "OFFK3Y-PGP1:", TEIL_MAX = 1000, TEILE_HOECHSTENS = 250, FILM_MS = 1000 / 7, BLOCK_MAX = 90000;
  let d = { meine: [], kontakte: [], post: [] };
  const POST_MAX = 1000, OHNE = "_ohne";
  let schreibArt = "ver", signieren = true, gewaehlt = {}, gelesen = null, offenerKontakt = null;

  async function laden() { d = await OK.geheimLesen("pgp", { meine: [], kontakte: [], post: [] }); if (!d.meine) d.meine = []; if (!d.kontakte) d.kontakte = []; if (!d.post) d.post = []; }
  async function pruefwert(t) { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", OK.enc.encode(t))); return Array.from(h.subarray(0, 12), (b) => ("0" + b.toString(16)).slice(-2)).join(""); }
  const kontaktVonId = (id) => d.kontakte.find((k) => (k.ids || []).indexOf(id) >= 0) || null;
  const postVon = (kid) => d.post.filter((p) => kid === OHNE ? !(p.ks || []).length : (p.ks || []).indexOf(kid) >= 0).sort((a, b) => b.t - a.t);
  async function ablegen(e) {
    const neu = Object.assign({ id: OK.id(), t: Date.now() }, e);
    d.post.push(neu);
    if (d.post.length > POST_MAX) d.post = d.post.slice().sort((a, b) => b.t - a.t).slice(0, POST_MAX);
    await speichern();
    return neu;
  }
  async function speichern() { await OK.geheimSchreiben("pgp", d); }
  const fpText = (fp) => String(fp || "").toUpperCase().replace(/(.{4})/g, "$1 ").trim();
  const fpKurz = (fp) => fpText(fp).slice(0, 19);
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  function uid(key) {
    let u = ""; try { u = key.getUserIDs()[0] || ""; } catch (x) { u = ""; }
    const m = /^(.*?)\s*<([^>]*)>\s*$/.exec(u);
    return m ? { name: m[1].trim() || m[2], mail: m[2] } : { name: u || window.spT("Ohne Namen"), mail: "" };
  }
  const keyIds = (key) => { try { return key.getKeyIDs().map((k) => k.toHex()); } catch (x) { return []; } };

  function listeBauen() {
    let h = '<div class="gruppe">Mein Schlüssel</div>';
    h += d.meine.length ? d.meine.map((k) => '<button class="zeile" data-mein="' + k.id + '"><span class="z-links"><span class="z-name sx-name">' + esc(k.name) +
      '</span><span class="z-unter">' + esc(k.mail ? k.mail + " · " : "") + fpKurz(k.fp) + '</span></span><span class="z-rechts">QR ›</span></button>').join("")
      : '<button class="zeile" id="l-erzeugen"><span class="z-links"><span class="z-name">Schlüssel erzeugen</span><span class="z-unter">Entsteht hier und verlässt das Gerät nie</span></span><span class="z-rechts">+</span></button>';
    h += '<div class="gruppe">Kontakte · ' + d.kontakte.length + "</div>";
    const unter = (kid, k) => { const L = postVon(kid); return L.length ? (L.length === 1 ? "1 Nachricht" : L.length + " Nachrichten") + " · " + OK.datum(L[0].t) : k ? esc(k.mail ? k.mail + " · " : "") + fpKurz(k.fp) : ""; };
    h += d.kontakte.length ? d.kontakte.slice().sort((a, b) => a.name.localeCompare(b.name, "de")).map((k) => '<button class="zeile" data-kontakt="' + k.id +
      '"><span class="z-links"><span class="z-name sx-name">' + esc(k.name) + '</span><span class="z-unter">' + unter(k.id, k) +
      '</span></span><span class="z-rechts">›</span></button>').join("")
      : '<p class="leer">Noch keine Kontakte. Öffentlichen Schlüssel eines Kontakts mit „Block lesen“ scannen – im Kurier unter Menü → PGP → „Block → Gerät“.</p>';
    if (postVon(OHNE).length) h += '<button class="zeile" data-kontakt="' + OHNE + '"><span class="z-links"><span class="z-name sx-name">' + window.spT("Ohne Kontakt") + '</span><span class="z-unter">' +
      unter(OHNE, null) + '</span></span><span class="z-rechts">›</span></button>';
    if (d.post.length) h += '<button class="zeile p-alle-weg" id="l-alle-weg"><span class="z-links"><span class="z-name">Alle Nachrichten löschen</span><span class="z-unter">' +
      d.post.length + " gespeichert · Schlüssel und Kontakte bleiben</span></span></button>";
    $("#liste").innerHTML = h;
    OK.sx();
  }

  function erzeugenFenster() {
    OK.blatt('<h2 class="sx-name">Schlüssel erzeugen</h2><p class="text">Dein privater Schlüssel entsteht auf diesem Gerät und verlässt es nie. ' +
      'Name und E-Mail sehen alle, die deinen öffentlichen Schlüssel bekommen – ein Fantasiename ist in Ordnung.</p>' +
      '<label for="e-name">Name</label><input id="e-name" maxlength="60" autocomplete="off" spellcheck="false" placeholder="z. B. OFFK3Y-Team">' +
      '<label for="e-mail">E-Mail (freiwillig)</label><input id="e-mail" maxlength="80" autocomplete="off" spellcheck="false" inputmode="email" placeholder="name@proton.me">' +
      '<button class="knopf voll" id="e-los">Erzeugen</button><button class="knopf" data-zu>Abbrechen</button>');
    $("#e-los").addEventListener("click", async () => {
      const name = $("#e-name").value.trim(), mail = $("#e-mail").value.trim();
      if (!name) { OK.meldung("Bitte einen Namen eingeben."); return; }
      if (mail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(mail)) { OK.meldung("Die E-Mail sieht nicht richtig aus."); return; }
      $("#e-los").textContent = "Wird erzeugt …"; $("#e-los").disabled = true;
      try {
        const opt = { type: "ecc", userIDs: [mail ? { name, email: mail } : { name }], format: "armored" };
        let r;
        try { r = await P.generateKey(Object.assign({ curve: "curve25519Legacy" }, opt)); } catch (x) { r = await P.generateKey(Object.assign({ curve: "curve25519" }, opt)); }
        const pub = await P.readKey({ armoredKey: r.publicKey });
        d.meine.push({ id: OK.id(), name, mail, fp: pub.getFingerprint(), pub: r.publicKey, priv: r.privateKey, ids: keyIds(pub), neu: Date.now() });
        await speichern(); OK.blattZu(); listeBauen(); OK.meldung("Schlüssel erzeugt ✓", true);
      } catch (x) { OK.meldung("Ging nicht: " + (x && x.message || x)); $("#e-los").textContent = "Erzeugen"; $("#e-los").disabled = false; }
    });
  }
  function meinZeigen(k) {
    filmSeite("Mein öffentlicher Schlüssel", teilen(k.pub), "Im Kurier: Menü → PGP → „Gerät → Block“ und scannen. Dann den Block an deine Kontakte schicken.", k.fp,
      '<button class="knopf rot" id="f-weg">Schlüssel löschen</button>');
    $("#f-weg").addEventListener("click", async () => {
      if (!(await OK.frage("Schlüssel löschen?", "Danach kannst du Nachrichten, die mit diesem Schlüssel verschlüsselt wurden, <b>nie mehr lesen</b>. Es gibt keine Kopie.", "Endgültig löschen", true))) return;
      d.meine = d.meine.filter((x) => x.id !== k.id); await speichern(); OK.zeige("s-haupt"); listeBauen();
    });
  }

  async function kontaktAufnehmen(text) {
    let key;
    try { key = await P.readKey({ armoredKey: text }); } catch (x) { OK.meldung("Dieser Schlüssel ist beschädigt."); return; }
    if (key.isPrivate()) { OK.meldung("Das ist ein PRIVATER Schlüssel – den nimmt die App nicht an."); return; }
    const fp = key.getFingerprint(), u = uid(key), alt = d.kontakte.find((k) => k.fp === fp);
    OK.blatt('<h2 class="sx-name">' + (alt ? "Schlüssel schon da" : "Kontakt aufnehmen?") + '</h2><p class="text"><b class="i18n-nein">' + esc(u.name) + "</b>" + (u.mail ? "<br>" + esc(u.mail) : "") + '</p>' +
      '<p class="p-fp" style="margin:0 0 12px">' + fpText(fp) + '</p><p class="text">Vergleiche diesen Fingerabdruck mit dem Absender über einen zweiten Weg (Telefon, persönlich). ' +
      "Nur dann weißt du, dass niemand einen fremden Schlüssel untergeschoben hat.</p>" +
      (alt ? "" : '<label for="k-name">Name in deiner Liste</label><input id="k-name" maxlength="60" autocomplete="off" spellcheck="false" value="' + esc(u.name) + '">' +
        '<button class="knopf voll" id="k-ja">Aufnehmen</button>') + '<button class="knopf" data-zu>' + (alt ? "Schließen" : "Abbrechen") + "</button>");
    if (alt) return;
    $("#k-ja").addEventListener("click", async () => {
      d.kontakte.push({ id: OK.id(), name: $("#k-name").value.trim() || u.name, mail: u.mail, fp, pub: key.armor(), ids: keyIds(key), neu: Date.now() });
      await speichern(); OK.blattZu(); listeBauen(); OK.meldung("Kontakt aufgenommen ✓");
    });
  }
  function verlaufOeffnen(kid) {
    offenerKontakt = kid;
    const k = kid === OHNE ? null : d.kontakte.find((x) => x.id === kid);
    if (kid !== OHNE && !k) { OK.zeige("s-haupt"); listeBauen(); return; }
    $("#v-titel").textContent = k ? k.name : window.spT("Ohne Kontakt");
    $("#v-schreiben").classList.toggle("weg", !k);
    const L = postVon(kid);
    $("#v-liste").innerHTML = L.length ? L.map((p) => '<button class="zeile" data-post="' + p.id + '"><span class="z-links"><span class="z-name">' +
      (p.r === "aus" ? "↗ Gesendet" : "↘ Empfangen") + (p.gut ? "" : p.r === "ein" ? " · ohne gültige Unterschrift" : "") + '</span><span class="z-unter">' +
      esc(String(p.text || "").replace(/\s+/g, " ").trim().slice(0, 90) || window.spT("Leer")) + '</span></span><span class="z-datum">' + OK.datum(p.t, true) + "</span></button>").join("")
      : '<p class="leer">Noch keine Nachrichten mit ' + esc(k ? k.name : "") + ".</p>";
    OK.zeige("s-kontakt");
  }
  function postOeffnen(id) {
    const p = d.post.find((x) => x.id === id); if (!p) return;
    lesenZeigen(p.titel || (p.r === "aus" ? "Gesendet" : "Empfangen"), p.text, { t: p.st, gut: p.gut, id: p.von || null }, p);
  }
  function kontaktFenster(k) {
    OK.blatt('<h2 class="sx-name i18n-nein">' + esc(k.name) + '</h2>' + (k.mail ? '<p class="text">' + esc(k.mail) + "</p>" : "") + '<p class="p-fp" style="margin:0 0 6px">' + fpText(k.fp) + "</p>" +
      '<button class="knopf" id="k-verlauf-weg">Verlauf löschen</button><button class="knopf rot" id="k-weg">Kontakt löschen</button><button class="knopf" data-zu>Schließen</button>');
    $("#k-verlauf-weg").addEventListener("click", async () => {
      OK.blattZu();
      if (!(await OK.frage("Verlauf löschen?", "Alle gespeicherten Nachrichten mit „" + esc(k.name) + "“ werden gelöscht. Der Kontakt bleibt.", "Löschen", true))) return;
      d.post = d.post.filter((p) => (p.ks || []).indexOf(k.id) < 0); await speichern(); verlaufOeffnen(k.id);
    });
    $("#k-weg").addEventListener("click", async () => {
      OK.blattZu();
      if (!(await OK.frage("Kontakt löschen?", "„" + esc(k.name) + "“, sein öffentlicher Schlüssel und alle Nachrichten mit ihm werden entfernt.", "Löschen", true))) return;
      d.kontakte = d.kontakte.filter((x) => x.id !== k.id); d.post = d.post.filter((p) => (p.ks || []).indexOf(k.id) < 0);
      await speichern(); OK.zeige("s-haupt"); listeBauen();
    });
  }
  function druckMenue(z) {
    const m = d.meine.find((k) => k.id === z.getAttribute("data-mein"));
    if (m) {
      OK.druckMenue(m.name || window.spT("Mein Schlüssel"), [
        ["Öffnen", () => meinZeigen(m)],
        ["Schlüssel löschen", async () => {
          if (!(await OK.frage("Schlüssel löschen?", "Danach kannst du Nachrichten, die mit diesem Schlüssel verschlüsselt wurden, <b>nie mehr lesen</b>. Es gibt keine Kopie.", "Endgültig löschen", true))) return;
          d.meine = d.meine.filter((x) => x.id !== m.id); await speichern(); listeBauen();
        }, "rot"],
      ]);
      return;
    }
    const k = d.kontakte.find((x) => x.id === z.getAttribute("data-kontakt")); if (!k) return;
    OK.druckMenue(k.name, [
      ["Öffnen", () => verlaufOeffnen(k.id)],
      ["Kontakt löschen", async () => {
        if (!(await OK.frage("Kontakt löschen?", "„" + esc(k.name) + "“, sein öffentlicher Schlüssel und alle Nachrichten mit ihm werden entfernt.", "Löschen", true))) return;
        d.kontakte = d.kontakte.filter((x) => x.id !== k.id); d.post = d.post.filter((p) => (p.ks || []).indexOf(k.id) < 0);
        await speichern(); listeBauen();
      }, "rot"],
    ]);
  }
  function wer(keyIdHex) {
    const m = d.meine.find((k) => (k.ids || []).indexOf(keyIdHex) >= 0); if (m) return "dir selbst (" + m.name + ")";
    const k = d.kontakte.find((x) => (x.ids || []).indexOf(keyIdHex) >= 0); return k ? k.name : null;
  }
  async function alleOeffentlichen() {
    const L = [];
    for (const k of d.kontakte.concat(d.meine)) { try { L.push(await P.readKey({ armoredKey: k.pub })); } catch (x) {   } }
    return L;
  }
  async function meinePrivaten() {
    const L = [];
    for (const k of d.meine) { try { L.push(await P.readPrivateKey({ armoredKey: k.priv })); } catch (x) {   } }
    return L;
  }

  async function unterschriftText(sigs) {
    if (!sigs || !sigs.length) return { t: "Nicht unterschrieben – Absender unbekannt", gut: false };
    for (const s of sigs) {
      const id = s.keyID ? s.keyID.toHex() : "";
      try { await s.verified; const w = wer(id); return w ? { t: "Unterschrift ✓ echt von " + w, gut: true, id } : { t: "Unterschrieben, aber Schlüssel unbekannt (" + id.toUpperCase() + ")", gut: false, id }; }
      catch (x) { if (wer(id)) return { t: "ACHTUNG: Unterschrift von " + wer(id) + " stimmt NICHT – Text wurde verändert", gut: false }; }
    }
    return { t: "Unterschrieben, aber Schlüssel unbekannt – Kontakt erst aufnehmen", gut: false };
  }
  async function blockVerarbeiten(roh) {
    const text = String(roh || "").replace(/\r\n/g, "\n").trim();
    if (text.length > BLOCK_MAX) { OK.meldung("Der Block ist zu groß."); return; }
    if (text.indexOf("-----BEGIN PGP PUBLIC KEY BLOCK-----") >= 0) { await kontaktAufnehmen(text); return; }
    if (text.indexOf("-----BEGIN PGP PRIVATE KEY BLOCK-----") >= 0) { OK.meldung("Private Schlüssel nimmt die App nicht an – erzeuge deinen Schlüssel hier."); return; }
    try {
      if (text.indexOf("-----BEGIN PGP SIGNED MESSAGE-----") >= 0) {
        const msg = await P.readCleartextMessage({ cleartextMessage: text });
        const v = await P.verify({ message: msg, verificationKeys: await alleOeffentlichen() });
        return gelesenAblegen(text, "Unterschriebener Text", String(v.data), await unterschriftText(v.signatures));
      }
      if (text.indexOf("-----BEGIN PGP MESSAGE-----") >= 0) {
        const priv = await meinePrivaten();
        if (!priv.length) { OK.meldung("Du hast noch keinen eigenen Schlüssel – ohne ihn lässt sich nichts öffnen."); return; }
        const msg = await P.readMessage({ armoredMessage: text });
        let r;
        try { r = await P.decrypt({ message: msg, decryptionKeys: priv, verificationKeys: await alleOeffentlichen(), config: { maxDecompressedMessageSize: 1000000 } }); }
        catch (x) { OK.meldung(/decompress|size|gross|limit/i.test(String(x && x.message)) ? "Diese Nachricht ist zu groß zum Öffnen – vermutlich ein Angriffsversuch." : "Diese Nachricht ist nicht für deinen Schlüssel verschlüsselt."); return; }
        return gelesenAblegen(text, "Entschlüsselt · offline", String(r.data).slice(0, 100000), await unterschriftText(r.signatures));
      }
    } catch (x) { OK.meldung("Block beschädigt: " + (x && x.message || x)); return; }
    OK.meldung("Kein PGP-Block erkannt.");
  }
  async function gelesenAblegen(block, titel, text, st) {
    const h = await pruefwert(block), alt = d.post.find((p) => p.h === h && p.r === "ein");
    const k = st.gut && st.id ? kontaktVonId(st.id) : null;
    const p = alt || await ablegen({ r: "ein", ks: k ? [k.id] : [], text, st: st.t, gut: !!st.gut, von: st.id || null, titel, h });
    lesenZeigen(titel, text, st, p);
  }
  function lesenZeigen(titel, text, st, p) {
    gelesen = { text, von: st.id || null, post: p ? p.id : null };
    $("#l-titel").textContent = titel;
    const s = $("#l-status"); s.textContent = st.t; s.className = "p-status " + (st.gut ? "gut" : "warn");
    $("#l-text").textContent = text;
    $("#l-wann").textContent = p ? (p.r === "aus" ? "Gesendet " : "Empfangen ") + OK.datum(p.t, true) + " · verschlüsselt auf diesem Gerät gespeichert" : "";
    $("#l-antworten").classList.toggle("weg", !(st.id && kontaktVonId(st.id)) && !(p && p.r === "aus" && (p.ks || []).length));
    $("#l-film").classList.toggle("weg", !(p && p.block));
    $("#l-weg").classList.toggle("weg", !p);
    OK.zeige("s-lesen");
  }
  function lesenZu() {
    gelesen = null; $("#l-text").textContent = "";
    if (offenerKontakt) verlaufOeffnen(offenerKontakt); else { OK.zeige("s-haupt"); listeBauen(); }
  }

  function schreibenOeffnen(anId) {
    gewaehlt = {}; if (anId) gewaehlt[anId] = true;
    $("#w-text").value = ""; schreibArtSetzen(d.kontakte.length ? "ver" : "sig");
    OK.zeige("s-schreiben");
  }
  function schreibArtSetzen(a) {
    schreibArt = a;
    OK.$$("#w-art .p-chip").forEach((b) => b.classList.toggle("an", b.getAttribute("data-art") === a));
    $("#w-an-box").classList.toggle("weg", a !== "ver");
    $("#w-sig").classList.toggle("weg", a !== "ver");
    $("#w-an").innerHTML = d.kontakte.length ? d.kontakte.slice().sort((x, y) => x.name.localeCompare(y.name, "de")).map((k) => '<button class="zeile' + (gewaehlt[k.id] ? " an" : "") +
      '" data-an="' + k.id + '"><span class="z-links"><span class="z-name">' + esc(k.name) + '</span><span class="z-unter">' + fpKurz(k.fp) + '</span></span><span class="p-haken">' +
      (gewaehlt[k.id] ? "✓" : "") + "</span></button>").join("") : '<p class="leer">Noch keine Kontakte – erst einen öffentlichen Schlüssel scannen.</p>';
    $("#w-sig .schalter").classList.toggle("an", signieren);
  }
  async function schreibenLos() {
    const text = $("#w-text").value;
    if (!text.trim()) { OK.meldung("Bitte einen Text schreiben."); return; }
    const priv = await meinePrivaten();
    try {
      let block, titel;
      if (schreibArt === "sig") {
        if (!priv.length) { OK.meldung("Zum Unterschreiben brauchst du einen eigenen Schlüssel."); return; }
        block = await P.sign({ message: await P.createCleartextMessage({ text }), signingKeys: priv[0] });
        titel = "Unterschriebener Text";
      } else {
        const an = d.kontakte.filter((k) => gewaehlt[k.id]);
        if (!an.length) { OK.meldung("Bitte mindestens einen Empfänger antippen."); return; }
        const schluessel = [];
        for (const k of an.concat(d.meine)) schluessel.push(await P.readKey({ armoredKey: k.pub }));
        const opt = { message: await P.createMessage({ text }), encryptionKeys: schluessel };
        if (signieren) { if (!priv.length) { OK.meldung("Zum Unterschreiben brauchst du einen eigenen Schlüssel."); return; } opt.signingKeys = priv[0]; }
        block = await P.encrypt(opt);
        titel = "Verschlüsselt für " + an.map((k) => k.name).join(", ");
      }
      const ks = schreibArt === "sig" ? [] : d.kontakte.filter((k) => gewaehlt[k.id]).map((k) => k.id);
      await ablegen({ r: "aus", ks, text, st: schreibArt === "sig" ? "Von dir unterschrieben – für alle lesbar" : titel + (signieren ? " · von dir unterschrieben" : ""),
        gut: true, titel, block });
      $("#w-text").value = "";
      filmSeite(titel, teilen(block), "Im Kurier: Menü → PGP → „Gerät → Block“ und scannen. Dort den Block kopieren und verschicken – per Mail, Chat, Forum …", "", "");
    } catch (x) { OK.meldung("Ging nicht: " + (x && x.message || x)); }
  }

  function teilen(block) {
    const inhalt = b64(OK.enc.encode(block));
    if (inhalt.length <= TEIL_MAX) return [VOR + inhalt];
    const n = Math.ceil(inhalt.length / TEIL_MAX), g = Math.ceil(inhalt.length / n), r = [];
    for (let i = 0; i < n; i++) r.push(VOR + (i + 1) + "/" + n + ":" + inhalt.slice(i * g, (i + 1) * g));
    return r;
  }
  const QR_NACHT = "#b88d45", QR_STUFE = "L";
  function sonneOben(jetzt) {
    jetzt = jetzt || new Date();
    const B = 51.2 * Math.PI / 180, L = 10.4;
    const tag = Math.floor((jetzt - Date.UTC(jetzt.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (tag - 1);
    const dekl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const zgl = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const cosH = (Math.cos(90.833 * Math.PI / 180) - Math.sin(B) * Math.sin(dekl)) / (Math.cos(B) * Math.cos(dekl));
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
    const mittag = 720 - 4 * L - zgl, nun = jetzt.getUTCHours() * 60 + jetzt.getUTCMinutes();
    return nun >= mittag - 4 * H && nun <= mittag + 4 * H;
  }
  function qrLichtAn() { try { return localStorage.getItem("qrk_qr_licht") !== "0"; } catch (x) { return true; } }
  function qrStandard() {
    try { const s = sessionStorage.getItem("qrk_qr_tag"); if (s === "1" || s === "0") return s === "1"; } catch (x) {   }
    return qrLichtAn() ? sonneOben() : true;
  }
  let qrTag = qrStandard(), film = null;
  const TAG_NACHT = '<div class="tag-nacht" role="group" aria-label="Tag oder Nacht"><button type="button" data-tag="1"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>Tag</button><button type="button" data-tag="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>Nacht</button></div>';
  function qrTagSetzen(an, vonHand) {
    qrTag = !!an;
    if (vonHand) { try { sessionStorage.setItem("qrk_qr_tag", qrTag ? "1" : "0"); } catch (x) {   } }
    document.body.classList.toggle("qr-tag", qrTag);
    for (const b of OK.$$(".tag-nacht button")) b.classList.toggle("an", (b.getAttribute("data-tag") === "1") === qrTag);
    if (film) qrZeichnen(film.c, film.teile[film.zeigt], film.typ);
  }
  function qrZeichnen(c, text, typ) {
    const qr = window.qrcode(typ || 0, QR_STUFE); qr.addData(String(text), "Byte"); qr.make();
    const n = qr.getModuleCount(), rand = 4, px = Math.max(4, Math.floor(1100 / (n + 2 * rand)));
    c.width = c.height = (n + 2 * rand) * px;
    const g = c.getContext("2d");
    g.fillStyle = qrTag ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = qrTag ? "#000" : QR_NACHT;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + rand) * px, (y + rand) * px, px, px);
  }
  let filmUhr = 0;
  function filmStopp() { clearInterval(filmUhr); filmUhr = 0; film = null; document.body.classList.remove("qr-tag"); }
  function filmSeite(titel, texte, info, fp, knoepfe) {
    filmStopp();
    $("#f-titel").textContent = titel; $("#f-info").textContent = info || ""; $("#f-fp").textContent = fp ? fpText(fp) : ""; $("#f-knoepfe").innerHTML = knoepfe || "";
    let typ = 1;
    for (const t of texte) { const q = window.qrcode(0, QR_STUFE); q.addData(String(t), "Byte"); q.make(); typ = Math.max(typ, (q.getModuleCount() - 17) / 4); }
    const box = $("#f-film");
    box.innerHTML = '<canvas class="p-qr" aria-label="QR-Code"></canvas><span class="teil-punkte' + (texte.length > 1 ? "" : " weg") + '">' +
      texte.map(() => "<i></i>").join("") + "</span>" + TAG_NACHT;
    film = { c: $(".p-qr", box), teile: texte, typ, i: 0, zeigt: 0 };
    OK.zeige("s-film");
    qrTagSetzen(qrStandard());
    const schritt = () => {
      if (!film) return;
      film.zeigt = film.i;
      qrZeichnen(film.c, film.teile[film.i], film.typ);
      OK.$$(".teil-punkte i", box).forEach((x, j) => x.classList.toggle("an", j === film.i));
      film.i = (film.i + 1) % film.teile.length;
    };
    schritt();
    if (texte.length > 1) filmUhr = setInterval(() => { if ($("#s-film").classList.contains("weg")) { filmStopp(); return; } schritt(); }, FILM_MS);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".tag-nacht button");
    if (b) { e.preventDefault(); qrTagSetzen(b.getAttribute("data-tag") === "1", true); }
  });
  function filmZu() { filmStopp(); $("#f-film").innerHTML = ""; if (offenerKontakt) verlaufOeffnen(offenerKontakt); else { OK.zeige("s-haupt"); listeBauen(); } }

  let scanAn = false, scanLaeuft = false, scanRundeNr = 0, n0 = 0, teile = {}, scanStart = 0, zuletztTreffer = 0;
  let zxZustand = "aus", zxP = null;
  function zxLaden() {
    if (zxP) return zxP;
    zxZustand = "laedt";
    const skript = (src) => new Promise((ok, nein) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => nein(new Error(src)); document.head.appendChild(s); });
    zxP = (async () => {
      try {
        await skript("lib/zxing-reader.js"); await skript("lib/zxing-wasm-daten.js");
        const bin = atob(self.ZXING_WASM_B64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        self.ZXING_WASM_B64 = null;
        ZXingWASM.prepareZXingModule({ overrides: { instantiateWasm(imports, fertig) { WebAssembly.instantiate(bytes, imports).then((r) => fertig(r.instance)); return {}; } } });
        await ZXingWASM.readBarcodes(new ImageData(16, 16), { formats: ["QRCode"] });
        zxZustand = "bereit";
      } catch (x) { zxZustand = "kaputt"; }
    })();
    return zxP;
  }
  function ausschnitt(video, mitte, maxSeite, umgedreht) {
    const vw = video.videoWidth, vh = video.videoHeight;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (mitte) { const s = Math.min(vw, vh); sx = (vw - s) / 2; sy = (vh - s) / 2; sw = sh = s; }
    const f = Math.min(1, maxSeite / Math.max(sw, sh)), w = Math.round(sw * f), h = Math.round(sh * f);
    const c = $("#k-leinwand"); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    if (umgedreht) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; }
    return g.getImageData(0, 0, w, h);
  }
  async function lesen(video, mitte, gruendlich, umgedreht) {
    const bild = ausschnitt(video, mitte, gruendlich ? 1280 : 1024, umgedreht);
    if (zxZustand === "bereit") {
      const r = await ZXingWASM.readBarcodes(bild, { formats: ["QRCode"], tryHarder: gruendlich, maxNumberOfSymbols: 1 });
      return r && r.length && r[0].isValid !== false ? r[0].text : null;
    }
    if (!window.jsQR) return null;
    const r = window.jsQR(bild.data, bild.width, bild.height, { inversionAttempts: "attemptBoth" });
    return r && r.data ? r.data : null;
  }
  function leisteZeigen() {
    const l = $("#k-teile"); if (!n0) { l.innerHTML = ""; return; }
    let h = ""; for (let i = 1; i <= n0; i++) h += teile[i] !== undefined ? '<i class="an"></i>' : "<i></i>";
    l.innerHTML = h;
  }
  function blitz() { const z = $("#k-ziel"); z.classList.add("blitz"); setTimeout(() => z.classList.remove("blitz"), 180); }
  let kamStrom = null;
  async function kameraStarten() {
    const alt = $("#video"), v = document.createElement("video");
    v.id = "video"; v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("autoplay", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    if (alt) { try { alt.pause(); alt.srcObject = null; } catch (x) {   } alt.replaceWith(v); }
    kamStrom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    v.srcObject = kamStrom;
    try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (x) {   }
  }
  async function scannen() {
    n0 = 0; teile = {}; scanAn = true; scanRundeNr = 0; scanStart = Date.now(); zuletztTreffer = 0;
    $("#k-stand").textContent = "Kamera auf den QR-Film im Kurier richten (Menü → PGP → „Block → Gerät“)";
    leisteZeigen();
    $("#kamera-box").classList.remove("weg"); $("#k-fehler").classList.add("weg");
    zxLaden();
    try { await kameraStarten(); }
    catch (x) { const f = $("#k-fehler"); f.textContent = OK.kameraFehlerText; f.classList.remove("weg"); return; }
    if (scanAn) requestAnimationFrame(scanSchritt);
  }
  function scanZu() {
    scanAn = false;
    if (kamStrom) { for (const s of kamStrom.getTracks()) s.stop(); kamStrom = null; }
    const v = $("#video"); if (v) { try { v.srcObject = null; } catch (x) {   } }
    $("#kamera-box").classList.add("weg");
  }
  function teil(t) {
    if (t.indexOf("-----BEGIN PGP") >= 0) return { fertig: t };
    if (t.indexOf(VOR) !== 0) return { text: "Das ist kein PGP-Code aus dem Kurier – im Kurier Menü → PGP → „Block → Gerät“." };
    const rest = t.slice(VOR.length), m = /^(\d{1,3})\/(\d{1,3}):/.exec(rest);
    let inhalt;
    if (!m) inhalt = rest;
    else {
      const i = +m[1], nn = +m[2];
      if (nn < 1 || nn > TEILE_HOECHSTENS || i < 1 || i > nn) return { text: "Dieser Teil passt nicht." };
      if (nn !== n0) { n0 = nn; teile = {}; }
      const neu = teile[i] === undefined;
      teile[i] = rest.slice(m[0].length);
      if (neu) blitz();
      leisteZeigen();
      const da = Object.keys(teile).length;
      if (da < n0) return { text: "Teil " + da + " von " + n0 + " gelesen – ruhig weiter draufhalten" };
      inhalt = ""; for (let k = 1; k <= n0; k++) inhalt += teile[k];
    }
    try { return { fertig: OK.dec.decode(unb64(inhalt)) }; } catch (x) { return { text: "Code beschädigt – nochmal scannen." }; }
  }
  async function scanSchritt() {
    if (!scanAn) return;
    const v = $("#video");
    if (!scanLaeuft && v.readyState >= 2 && v.videoWidth) {
      scanLaeuft = true;
      const r = scanRundeNr++, gruendlich = r % 3 === 2, mitte = !gruendlich || (r % 6) === 2;
      let t = null;
      try { t = await lesen(v, mitte, gruendlich, (r % 4) >= 2); } catch (x) { t = null; }
      scanLaeuft = false;
      if (t && scanAn) {
        zuletztTreffer = Date.now();
        const e = teil(t);
        if (e.fertig !== undefined) { blitz(); scanZu(); blockVerarbeiten(e.fertig); return; }
        $("#k-stand").textContent = e.text;
      } else if (!zuletztTreffer && Date.now() - scanStart > 6000) {
        $("#k-stand").textContent = "Noch kein Code erkannt – Abstand ändern (20–40 cm), Kurier-Bildschirm heller stellen, Spiegelungen vermeiden.";
      }
    }
    if (scanAn) requestAnimationFrame(scanSchritt);
  }

  async function allesLoeschen() {
    if (!(await OK.frage("Alle Nachrichten löschen?", "Alle " + d.post.length + " gespeicherten Nachrichten werden von diesem Gerät gelöscht. Deine Schlüssel und Kontakte bleiben.", "Alle löschen", true))) return;
    d.post = []; await speichern(); listeBauen(); OK.meldung("Alle Nachrichten gelöscht ✓");
  }

  OK.start(async () => {
    if (!P) { $("#liste").innerHTML = '<p class="leer">PGP-Bibliothek fehlt – App bitte in der Werkstatt aktualisieren.</p>'; return; }
    await laden(); listeBauen();
    $("#liste").addEventListener("click", (e) => {
      const z = e.target.closest(".zeile"); if (!z) return;
      if (z.id === "l-erzeugen") { erzeugenFenster(); return; }
      const m = d.meine.find((k) => k.id === z.getAttribute("data-mein")); if (m) { meinZeigen(m); return; }
      if (z.id === "l-alle-weg") { allesLoeschen(); return; }
      if (z.getAttribute("data-kontakt")) verlaufOeffnen(z.getAttribute("data-kontakt"));
    });
    OK.gedrueckt($("#liste"), ".zeile[data-mein], .zeile[data-kontakt]", druckMenue);
    $("#b-lesen").addEventListener("click", scannen);
    $("#b-schreiben").addEventListener("click", () => schreibenOeffnen(null));
    $("#k-zu").addEventListener("click", scanZu);
    $("#k-logo").addEventListener("click", scanZu);
    $("#l-zurueck").addEventListener("click", lesenZu);
    $("#l-antworten").addEventListener("click", () => {
      const p = gelesen && gelesen.post && d.post.find((x) => x.id === gelesen.post);
      const k = (gelesen && kontaktVonId(gelesen.von)) || (p && p.r === "aus" && d.kontakte.find((x) => x.id === (p.ks || [])[0])) || null;
      gelesen = null; $("#l-text").textContent = ""; schreibenOeffnen(k ? k.id : null);
    });
    $("#l-film").addEventListener("click", () => {
      const p = gelesen && gelesen.post && d.post.find((x) => x.id === gelesen.post);
      if (p && p.block) filmSeite(p.titel || "Gesendet", teilen(p.block), "Im Kurier: Menü → PGP → „Gerät → Block“ und scannen.", "", "");
    });
    $("#l-weg").addEventListener("click", async () => {
      const id = gelesen && gelesen.post; if (!id) return;
      if (!(await OK.frage("Nachricht löschen?", "Diese Nachricht wird von diesem Gerät gelöscht.", "Löschen", true))) return;
      d.post = d.post.filter((x) => x.id !== id); await speichern(); lesenZu();
    });
    $("#v-zurueck").addEventListener("click", () => { offenerKontakt = null; OK.zeige("s-haupt"); listeBauen(); });
    $("#v-liste").addEventListener("click", (e) => { const z = e.target.closest("[data-post]"); if (z) postOeffnen(z.getAttribute("data-post")); });
    $("#v-schreiben").addEventListener("click", () => { if (offenerKontakt && offenerKontakt !== OHNE) schreibenOeffnen(offenerKontakt); });
    $("#v-mehr").addEventListener("click", () => {
      if (offenerKontakt === OHNE) {
        OK.frage("Verlauf löschen?", "Alle Nachrichten ohne Kontakt werden gelöscht.", "Löschen", true).then(async (ja) => {
          if (!ja) return; d.post = d.post.filter((p) => (p.ks || []).length); await speichern(); offenerKontakt = null; OK.zeige("s-haupt"); listeBauen();
        });
        return;
      }
      const k = d.kontakte.find((x) => x.id === offenerKontakt); if (k) kontaktFenster(k);
    });
    $("#l-kopieren").addEventListener("click", () => {
      if (!gelesen) return;
      OK.blatt('<h2 class="sx-name">Klartext kopieren?</h2><p class="text">Der entschlüsselte Text bleibt in der Zwischenablage, bis etwas anderes kopiert wird. ' +
        "Andere Apps und die Tastatur können ihn dort lesen. Nach 60 Sekunden leert PGP die Zwischenablage – aber nur, wenn diese App dann noch offen ist.</p>" +
        '<button class="knopf rot" id="l-kop-ja">Trotzdem kopieren</button><button class="knopf" data-zu>Abbrechen</button>');
      $("#l-kop-ja").addEventListener("click", () => {
        const t = gelesen ? gelesen.text : "";
        OK.blattZu();
        try {
          navigator.clipboard.writeText(t).then(() => { OK.meldung("Kopiert ✓ – wird nach 60 s geleert"); OK.ablageSpaeterLeeren(60000); }, () => OK.meldung("Kopieren ging nicht"));
        } catch (x) { OK.meldung("Kopieren ging nicht"); }
      });
    });
    $("#w-zurueck").addEventListener("click", () => { $("#w-text").value = ""; if (offenerKontakt) verlaufOeffnen(offenerKontakt); else { OK.zeige("s-haupt"); listeBauen(); } });
    $("#w-art").addEventListener("click", (e) => { const b = e.target.closest(".p-chip"); if (b) schreibArtSetzen(b.getAttribute("data-art")); });
    $("#w-an").addEventListener("click", (e) => { const z = e.target.closest("[data-an]"); if (!z) return; const id = z.getAttribute("data-an"); gewaehlt[id] = !gewaehlt[id]; schreibArtSetzen(schreibArt); });
    $("#w-sig").addEventListener("click", () => { signieren = !signieren; $("#w-sig .schalter").classList.toggle("an", signieren); });
    $("#w-los").addEventListener("click", schreibenLos);
    $("#f-zurueck").addEventListener("click", filmZu);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { scanZu(); if (gelesen) lesenZu(); } });
  });
})();
