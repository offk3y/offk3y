(function () {
  "use strict";
  const FUELL = new Set(("ich du er sie es wir ihr man mein meine meinen meinem meiner dein deine deinen deinem mich mir dich dir sich " +
    "wie was wo wann warum wieso weshalb welche welcher welches kann koennen konnte kannst muss muessen soll sollte will moechte " +
    "der die das den dem des ein eine einen einem einer und oder aber auch noch schon mal bitte danke hallo hey hi " +
    "ist sind bin bist war hat habe hast haben wird werden geht gehen macht tun tue alles " +
    "mit von zu zum zur im in an am auf aus bei fuer ueber unter nach vor so da hier dort jetzt dann denn doch ja nein nicht kein keine " +
    "etwas was irgendwie eigentlich einfach gerade grad gibt es funktioniert funktionieren klappt erklaer erklaere zeig zeige hilfe help " +
    "ne nen son sone so n halt mal eben kurz gerne offkey offk3y app kurier").split(" "));
  const ENDUNGEN = ["ungen", "ung", "erin", "ern", "en", "er", "es", "est", "et", "e", "n", "s", "st", "t"];

  function einfach(t) {
    return String(t || "").toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/3/g, "e").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function stamm(w) {
    if (w.length <= 4) return w;
    for (const e of ENDUNGEN) if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length);
    return w;
  }
  function abstand(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let v = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (n[j] < best) best = n[j];
      }
      if (best > max) return max + 1;
      v = n;
    }
    return v[b.length];
  }
  const erlaubt = (w) => w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;

  function wortschatz(BEGRIFFE) {
    const liste = [];
    for (const [b, woerter] of Object.entries(BEGRIFFE)) {
      for (const w of woerter) {
        const e = einfach(w);
        if (e.includes(" ")) liste.push({ phrase: e, b });
        else liste.push({ s: stamm(e), w: e, b });
      }
    }
    return liste;
  }

  function begriffeIn(frage, schatz) {
    const gefunden = new Map();
    const setze = (b, x) => { if ((gefunden.get(b) || 0) < x) gefunden.set(b, x); };
    const e = " " + einfach(frage) + " ";
    for (const z of schatz) if (z.phrase && e.includes(" " + z.phrase + " ")) setze(z.b, 1);
    const woerter = e.trim().split(" ").filter((w) => w && !FUELL.has(w));
    const rest = [];
    for (const w of woerter) {
      const s = stamm(w); let traf = false;
      for (const z of schatz) {
        if (!z.s) continue;
        if (z.s === s) { setze(z.b, 1); traf = true; continue; }
        if (z.s.length >= 4 && s.length > z.s.length && s.length - z.s.length <= 3 && s.startsWith(z.s)) { setze(z.b, .9); traf = true; }
      }
      if (!traf) for (const z of schatz) {
        if (!z.s || z.w[0] !== w[0]) continue;
        const m = Math.min(erlaubt(s), erlaubt(z.s)), m2 = Math.min(erlaubt(w), erlaubt(z.w));
        if ((m && abstand(s, z.s, m) <= m) || (m2 && abstand(w, z.w, m2) <= m2)) { setze(z.b, .7); traf = true; }
      }
      if (!traf) for (const z of schatz) {
        if (z.s && z.s.length >= 5 && s.length > z.s.length + 2 && s.includes(z.s)) { setze(z.b, .7); traf = true; }
      }
      if (!traf) rest.push(w);
    }
    return { begriffe: gefunden, rest };
  }

  function namenFinden(frage, kontakte) {
    const w = einfach(frage).split(" ").filter((x) => x.length >= 3 && !FUELL.has(x));
    const treffer = [];
    for (const k of kontakte) {
      const n = einfach(k.name), teile = n.split(" ");
      let gut = false;
      for (const x of w) for (const t of teile.concat([n.replace(/ /g, "")])) {
        if (t.length < 3) continue;
        if (x === t || x === t + "s" || (erlaubt(t) && abstand(x, t, erlaubt(t)) <= erlaubt(t))) gut = true;
      }
      if (gut) treffer.push(k);
    }
    return treffer;
  }

  function zitatTrennen(frage) {
    const m = String(frage).match(/["„“”'‚‘’»«]([^"„“”'‚‘’»«]{2,})["„“”'‚‘’»«]/);
    return m ? { zitat: m[1].trim(), rest: frage.replace(m[0], " ") } : { zitat: "", rest: frage };
  }
  const NAME_DAVOR = new Set(["an", "mit", "fuer", "zu", "bei", "von", "namens", "kontakt", "kontakte", "kontakten", "chat",
    "schreib", "schreibe", "schreiben", "anschreiben", "heisst", "person", "freund", "kumpel"]);
  function fremderName(frage, schatz, kontakte) {
    const roh = String(frage).match(/[A-Za-zÄÖÜäöüß]+/g) || [];
    const w = roh.map((x) => einfach(x));
    for (let i = 0; i < w.length; i++) {
      const x = w[i];
      if (x.length < 3 || FUELL.has(x) || NAME_DAVOR.has(x)) continue;
      const gross = i > 0 && /^[A-ZÄÖÜ]/.test(roh[i]);
      if (!(i > 0 && NAME_DAVOR.has(w[i - 1])) && !gross) continue;
      if (begriffeIn(x, schatz).begriffe.size) continue;
      if (namenFinden(x, kontakte).length) continue;
      return x.charAt(0).toUpperCase() + x.slice(1);
    }
    return "";
  }

  function fragen(frageRoh, wissen, kontakte) {
    const schatz = wissen._schatz || (wissen._schatz = wortschatz(wissen.BEGRIFFE));
    const { zitat, rest: frage } = zitatTrennen(frageRoh);
    const fremd = fremderName(frage, schatz, kontakte || []);
    const { begriffe, rest } = begriffeIn(frage, schatz);
    const namen = namenFinden(frage, kontakte || []);
    const bewertet = wissen.EINTRAEGE.map((x) => {
      let p = 0, muss = true;
      for (const [b, gew] of Object.entries(x.b)) {
        const s = begriffe.get(b) || 0;
        if (gew >= 3 && !s) muss = false;
        p += s * gew;
      }
      if (x.name && namen.some((k) => !x.nameTyp || k.typ === x.nameTyp)) p += 1.5;
      if (x.ich && namen.length) p -= 2.5;
      if (x.name === "pflicht" && !namen.length) p -= 1;
      return { x, p: muss ? p : p * .35 };
    }).filter((r) => r.p > 0).sort((a, b) => b.p - a.p);

    if (!bewertet.length) {
      if (namen.length) return { art: "antwort", eintrag: wissen.EINTRAEGE.find((x) => x.id === "nachricht-schreiben"), namen, zitat };
      return { art: "unklar", vorschlaege: [] };
    }
    const top = bewertet[0];
    for (const t of wissen.THEMEN) {
      if (!begriffe.has(t.begriff)) continue;
      const nurThema = [...begriffe.keys()].every((b) => b === t.begriff || (wissen.LEISE || []).includes(b));
      if (nurThema && !namen.length && !zitat && !fremd) {
        const alle = t.ids.map((id) => wissen.EINTRAEGE.find((x) => x.id === id));
        if (t.haupt) return { art: "antwort", eintrag: wissen.EINTRAEGE.find((x) => x.id === t.haupt), mehr: alle.filter((x) => x.id !== t.haupt), namen, rest, zitat, fremd };
        return { art: "auswahl", thema: t, eintraege: alle };
      }
    }
    const zweiter = bewertet[1];
    if (top.p < 1.6) return { art: "unklar", vorschlaege: bewertet.slice(0, 3).map((r) => r.x) };
    if (zitat && top.x.zitat === undefined && bewertet.some((r) => r.x.zitat && r.p >= top.p * .6)) top.x = bewertet.find((r) => r.x.zitat).x;
    if (zweiter && zweiter.p >= top.p * .92 && zweiter.x.id !== top.x.id)
      return { art: "auswahl", thema: { titel: "Meintest du …" }, eintraege: bewertet.slice(0, 3).map((r) => r.x) };
    return { art: "antwort", eintrag: top.x, namen, rest, zitat, fremd };
  }

  window.offHilfe = { fragen, einfach, stamm, begriffeIn };
})();

window.HILFE_KURIER = {
  BEGRIFFE: {
    nachricht: ["nachricht", "nachrichten", "message", "text", "sms", "msg", "zeilen", "schreiben"],
    senden: ["senden", "schicken", "verschicken", "versenden", "abschicken", "schreiben", "anschreiben", "simsen", "send", "antworten", "antworte", "beantworten", "zurueckschreiben", "texten", "erreichen", "erreiche", "kontaktieren"],
    chat: ["chat", "chats", "unterhaltung", "verlauf", "konversation", "gespraech", "chatverlauf"],
    sprache: ["sprachnachricht", "sprachmemo", "sprachnotiz", "audio", "voice", "sprechen", "aufsprechen", "aufnehmen", "aufnahme", "mikro", "mikrofon", "tonnachricht", "reden", "einsprechen"],
    tarnstimme: ["tarnstimme", "roboter", "robot", "roboterstimme", "verzerren", "verstellen", "stimme verstellen", "andere stimme", "stimme"],
    verdeckt: ["verdeckt", "verdeckte", "versteckt", "geheim", "schloss", "tarnen", "getarnt", "tarnung", "unsichtbar", "heimlich", "privat", "tarnnachricht", "rubbeln", "rubbel", "freirubbeln", "aufdecken", "komisch", "komischen", "kauderwelsch", "tarntext", "verschluesseln", "verschluessel", "lesbar", "nur fuer ihn", "nur fuer sie"],
    lesen: ["lesen", "aufdecken", "freirubbeln", "rubbeln", "reiben", "sehen", "anzeigen", "oeffnen", "entschluesseln", "anschauen", "angucken", "aufmachen", "erkennen"],
    foto: ["foto", "fotos", "bild", "bilder", "photo", "pic", "selfie", "picture", "fotografieren", "knipsen", "kamera", "galerie", "blitz"],
    weiterleitenx: ["weiterleiten", "weiterschicken", "weitersenden", "forward", "weiter", "leite", "leiten"],
    weiterleiten: ["weiterleiten", "weiterschicken", "weitersenden", "forward", "teilen", "weitergeben", "vorstellen", "verkuppeln", "bekannt machen", "vermitteln", "leite", "leiten", "weiter", "einander", "geben", "gib", "gibt"],
    kopieren: ["kopieren", "copy", "kopie", "einfuegen", "zwischenablage", "rauskopieren"],
    reaktion: ["reagieren", "reaktion", "reaktionen", "emoji", "daumen", "herz", "like", "liken", "smiley", "daumen hoch"],
    loeschen: ["loeschen", "entfernen", "wegmachen", "killen", "delete", "weg", "leeren", "ausradieren", "wegwerfen", "zuruecknehmen", "zurueckholen", "aufraeumen", "ausmisten"],
    kontakt: ["kontakt", "kontakte", "person", "freund", "freunde", "kumpel", "leute", "jemand", "jemanden", "nummer", "kontaktcode"],
    hinzufuegen: ["hinzufuegen", "adden", "add", "speichern", "verbinden", "dazu", "dazuholen", "aufnehmen", "hinzu", "kontakt code", "kontaktcode scannen", "anlegen", "neuen kontakt", "neue kontakte", "neuer kontakt", "neue leute"],
    eigencode: ["mein code", "meinen code", "mein qr", "meinen qr", "eigenen code", "mein kontaktcode", "meinen kontaktcode", "mein qrcode", "meinen qrcode", "code zeigen", "meine nummer"],
    gruppe: ["gruppe", "gruppen", "gruppenchat", "group", "runde", "clique", "gruppenbild", "gruppenfoto"],
    erstellen: ["erstellen", "gruenden", "anlegen", "neue", "neuen", "neuer", "neu", "starten", "aufmachen", "bauen", "eroeffnen", "erzeugen", "mache", "machen", "mach", "anfangen", "fange"],
    mitglied: ["mitglied", "mitglieder", "teilnehmer", "einladen"],
    beitreten: ["beitreten", "annehmen", "eingeladen", "ablehnen", "eintreten", "reinkommen", "beitritt", "trete", "treten"],
    austreten: ["austreten", "verlassen", "rausgehen", "leave", "raus", "aussteigen", "austritt", "trete aus", "tritt aus", "aus der gruppe"],
    name: ["name", "namen", "nickname", "spitzname", "heissen", "anzeigename", "nennen", "benenn", "umbenennen", "profilname", "mein name"],
    aendern: ["aendern", "umbenennen", "wechseln", "anpassen", "umstellen", "bearbeiten", "korrigieren", "neu", "benenn"],
    scannen: ["scannen", "scan", "einscannen", "einlesen", "abscannen", "abfotografieren", "scanner"],
    codec: ["codec", "codecnachricht", "offline", "geraet", "offlinegeraet", "nachrichtencode", "offlineantwort", "geraeteantwort", "goldene", "offkey geraet", "offk3y geraet"],
    tagescode: ["tagescode", "tageskode", "code des tages", "freischalten", "taeglicher code", "tages code", "code fuer heute", "heutige code", "heutigen code", "code von heute"],
    oeffentlich: ["oeffentlich", "public", "beitrag", "beitraege", "posten", "post", "status", "story", "pinnwand", "veroeffentlichen", "an alle", "sehen alle", "alle sehen", "fuer alle sichtbar"],
    blockieren: ["blockieren", "sperren", "block", "ignorieren", "blocken", "blockiert", "entblocken", "entsperren", "nichts mehr", "in ruhe lassen", "belaestigt", "nervt mich", "spam"],
    menue: ["menue", "menu", "einstellungen", "settings", "optionen", "einstellung"],
    problem: ["problem", "fehler", "bug", "kaputt", "geht nicht", "funktioniert nicht", "support", "melden", "absturz", "haengt", "komme nicht weiter", "nicht weiter", "verstehe nicht", "keine ahnung", "checke nicht", "kapiere nicht"],
    spiel: ["schnick schnack schnuck", "schere stein papier", "stein schere papier", "duell", "spiel", "spielen", "knobeln", "zocken"],
    ruhig: ["ruhig", "ruhige", "animation", "animationen", "wackeln", "flackern", "effekte", "bewegung", "zappeln", "ruhige darstellung"],
    sprachwahl: ["englisch", "english", "language", "sprache umstellen", "sprache aendern", "andere sprache", "deutsch"],
    kurzcode: ["kurzcode", "kurz code", "pin", "sperrcode", "passwort", "app sperren", "app sperre", "bildschirmsperre", "app schuetzen"],
    alle: ["allen", "alle", "jeden", "jedem", "jeder", "allen kontakten", "alle kontakte", "mehrere", "mehreren", "gleichzeitig", "auf einmal",
      "rundnachricht", "rundmail", "massen", "masse", "viele", "vielen", "rundschreiben", "jedermann", "allen leuten", "freundeskreis", "alle freunde", "broadcast"],
    aufladen: ["aufladen", "lade", "guthaben", "laufzeit", "verlaengern", "verlaengerung", "bezahlen", "zahlen", "kaufen", "aufladecode", "aufladecodes",
      "gutschein", "abo", "abgelaufen", "ablaufen", "laeuft ab", "wie lange noch", "restlaufzeit", "einloesen", "guthabenkarte", "prepaid", "wie lange laeuft", "laeuft noch", "ablaufdatum", "gueltig", "gueltigkeit"],
    suchen: ["suchen", "such", "finden", "finde", "find", "wo ist", "wo sind", "wo steht", "gesucht", "auffinden", "zeig mir", "nachschauen", "wo sehe", "kontaktliste", "kontakt liste", "adressbuch"],
    video: ["video", "videos", "film", "filmen", "clip", "videonachricht", "videonotiz", "videonotizen", "videobotschaft", "videoclip", "videoaufnahme"],
    gif: ["gif", "gifs", "giphy", "animiert", "animierte", "meme", "memes"],
    sticker: ["sticker", "stickers", "aufkleber"],
    anruf: ["anrufen", "anruf", "anrufe", "telefonieren", "telefon", "videoanruf", "videocall", "call", "callen", "facetime", "sprachanruf", "klingeln"],
    standort: ["standort", "location", "gps", "position", "wo ich bin", "wo bin ich", "livestandort", "karte"],
    datei: ["datei", "dateien", "dokument", "dokumente", "pdf", "anhang", "word", "excel", "zip"],
    editieren: ["bearbeiten", "editieren", "edit", "nachtraeglich", "gesendete", "abgeschickte"],
    einmal: ["einmalfoto", "einmalfotos", "einmal foto", "einmalig", "view once", "einmal ansehen", "selbstzerstoerend", "verschwindet", "verschwinden", "verschwindende", "selbst loescht", "loescht sich", "selbstloeschend"],
    profilbild: ["profilbild", "profilfoto", "avatar", "profil bild", "bild von mir", "gruppenbild", "gruppenfoto", "bild fuer die gruppe", "foto fuer die gruppe", "gruppen bild", "mein bild", "meinem bild", "eigenes bild"],
    umfrage: ["umfrage", "umfragen", "abstimmung", "poll", "abstimmen"],
    stumm: ["stummschalten", "stumm", "mute", "muten", "leise stellen", "benachrichtigungen", "benachrichtigung", "toene", "ton aus"],
    planen: ["planen", "zeitversetzt", "spaeter senden", "zeitgesteuert", "terminieren"],
    archiv: ["archivieren", "archiv", "archivier"],
    uhr: ["uhr", "uhrzeit", "handyuhr", "handy uhr", "datum", "zeitzone", "clock", "falsche zeit", "zeit falsch", "zeit stimmt nicht", "sommerzeit", "winterzeit", "zeitumstellung", "geht vor", "geht nach"]
  },
  LEISE: ["weiterleitenx"],
  THEMEN: [
    { begriff: "weiterleiten", titel: "Unter „Weiterleiten“ habe ich:", ids: ["weiterleiten-text", "weiterleiten-sprache", "kontakt-weitergeben"] },
    { begriff: "gruppe", titel: "Zu Gruppen habe ich:", ids: ["gruppe-erstellen", "gruppe-mitglied", "gruppe-umbenennen", "gruppenbild", "gruppe-beitreten", "gruppe-austreten"] },
    { begriff: "loeschen", titel: "Was möchtest du löschen?", ids: ["nachricht-loeschen", "chat-loeschen", "kontakt-loeschen"] },
    { begriff: "scannen", titel: "Was möchtest du scannen?", ids: ["codec-verschicken", "kontakt-hinzufuegen", "codec-zeigen"] },
    { begriff: "verdeckt", haupt: "verdeckt-senden", titel: "Zu verdeckten Nachrichten habe ich:", ids: ["verdeckt-senden", "verdeckt-lesen", "foto-getarnt"] },
    { begriff: "foto", haupt: "foto-senden", titel: "Zu Fotos habe ich:", ids: ["foto-senden", "foto-getarnt"] },
    { begriff: "sprache", haupt: "sprachnachricht", titel: "Zu Sprachnachrichten habe ich:", ids: ["sprachnachricht", "tarnstimme", "weiterleiten-sprache"] },
    { begriff: "kontakt", titel: "Zu Kontakten habe ich:", ids: ["kontakt-suchen", "kontakt-hinzufuegen", "mein-code", "kontakt-umbenennen", "kontakt-weitergeben", "blockieren", "kontakt-loeschen"] },
    { begriff: "codec", titel: "Zum OFFK3Y-Gerät habe ich:", ids: ["codec-verschicken", "codec-zeigen", "tagescode"] }
  ],
  EINTRAEGE: [
    { id: "nachricht-schreiben", titel: "Nachricht schreiben", b: { nachricht: 1.5, senden: 2, chat: 1, erstellen: 1, codec: -2, oeffentlich: -2, stumm: -2, planen: -2 }, name: "optional",
      schritte: ["Unten im Dock auf „Chats“.", "Den Chat antippen – er öffnet sich und die Tastatur geht auf.", "Ins Feld „Nachricht …“ schreiben und auf Senden tippen.",
        "Neuer Chat: unten rechts das Plus („Neuer Chat“) → oben den Kontakt wählen → schreiben → „Senden“."],
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen, damit du schreiben kannst?", ohneName: { tun: "neu", frage: "Soll ich dir das Fenster „Neue Nachricht“ öffnen?" } } },
    { id: "sprachnachricht", titel: "Sprachnachricht schicken", b: { sprache: 3.5, senden: .5, nachricht: .5 }, name: "optional",
      schritte: ["Im Chat bei leerem Feld das Mikrofon antippen – die Aufnahme startet sofort.", "Sprechen. Die Zeit läuft mit, rechts das ✕ verwirft die Aufnahme.", "Auf Senden tippen – fertig. Höchstens 1 Stunde – dann hält die Aufnahme an, und „Senden“ schickt sie."],
      tipp: "Unter 0,7 Sekunden wird nichts gesendet. Verlässt du die App, wird die Aufnahme verworfen.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "tarnstimme", titel: "Mit Tarnstimme sprechen", b: { tarnstimme: 3, sprache: 1 }, name: "optional",
      schritte: ["Sprachnachricht starten (Mikrofon antippen).", "Links in der Aufnahmezeile den Stimm-Schalter antippen – jetzt steht dort „Tarnstimme“.", "Senden."],
      tipp: "Immer mit Tarnstimme: im Chat oben rechts auf das Profilbild tippen → „Immer Tarnstimme“.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "verdeckt-senden", titel: "Verdeckte Nachricht senden", b: { verdeckt: 3, senden: 1, nachricht: .5 }, name: "optional",
      schritte: ["Im Chat erst den Text eintippen – dann erscheint das Schloss.", "Schloss antippen: die Eingabeleiste wird lila, „Verdeckt“ steht dran.", "Senden. Beim anderen steht eine harmlose Tarn-Nachricht."],
      tipp: "Immer verdeckt: im Chat oben rechts auf das Profilbild tippen → „Immer als verdeckte Nachricht senden“.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "verdeckt-lesen", titel: "Verdeckte Nachricht lesen", b: { verdeckt: 3, lesen: 2 },
      schritte: ["Mit dem Finger waagerecht über die Tarn-Nachricht reiben.", "Der echte Text erscheint nur dort, wo du reibst.", "Finger weg – sofort wieder verdeckt."],
      tipp: "Senkrecht wischen scrollt ganz normal den Chat." },
    { id: "foto-senden", titel: "Foto schicken", b: { foto: 3, senden: 1 }, name: "optional",
      schritte: ["Im Chat bei leerem Feld links das Kamera-Symbol antippen.", "Foto aufnehmen oder „Aus Fotos“ wählen.", "Bei „Foto prüfen“ optional Text dazu schreiben, dann „Senden“."],
      tipp: "Fotos lassen sich nicht weiterleiten.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "foto-getarnt", titel: "Getarntes Foto", b: { foto: 2, verdeckt: 3, lesen: .5 },
      schritte: ["Foto aufnehmen wie immer.", "Bei „Foto prüfen“ oben auf „Getarnt“ (Schloss) tippen.", "Senden. Der andere sieht nur eine harmlose Zeile – Finger draufhalten zeigt das Foto, Finger weg schließt es."] },
    { id: "weiterleiten-text", titel: "Nachricht weiterleiten", b: { weiterleiten: 3, nachricht: 2.5, chat: .5, gruppe: 1 }, zitat: true,
      schritte: ["Die Nachricht gedrückt halten.", "Im Menü „Weiterleiten“ antippen.", "Empfänger antippen (auch mehrere oder Gruppen) → „Weiterleiten“."],
      tipp: "Den Text kannst du vor dem Weiterleiten noch ändern. Verdeckte Nachrichten, Fotos und Codec-Nachrichten lassen sich nicht weiterleiten.",
      tippOhneGeraet: "Den Text kannst du vor dem Weiterleiten noch ändern. Verdeckte Nachrichten und Fotos lassen sich nicht weiterleiten.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen, in dem die Nachricht steht?" } },
    { id: "weiterleiten-sprache", titel: "Sprachnachricht weiterleiten", b: { weiterleiten: 3, sprache: 2 },
      schritte: ["Die Sprachnachricht gedrückt halten → „Weiterleiten“.", "Wählen: „Originalaufnahme“ oder „mit Tarnstimme“.", "Empfänger antippen → „Weiterleiten“."],
      tipp: "Sprachnachrichten gehen nur an einzelne Kontakte, nicht an Gruppen." },
    { id: "kontakt-weitergeben", titel: "Kontakt weitergeben", b: { weiterleiten: 3, kontakt: 2, eigencode: -3 }, name: "optional",
      schritte: ["Unten im Dock „Kontakte“ → den Kontakt gedrückt halten.", "„Kontakt weitergeben“ antippen.", "Auswählen, wer ihn bekommen soll → „Weitergeben“."],
      tipp: "Beide Seiten werden gefragt („Erlauben“/„Ablehnen“). Erst wenn beide zustimmen, sind sie verbunden.",
      angebot: { tun: "kontakte", frage: "Soll ich dir deine Kontakte öffnen?" } },
    { id: "kopieren", titel: "Nachricht kopieren", b: { kopieren: 4 },
      schritte: ["Die Nachricht gedrückt halten.", "„Kopieren“ antippen.", "Zum Einfügen ins Feld tippen und „Einsetzen“ wählen."] },
    { id: "reagieren", titel: "Auf eine Nachricht reagieren", b: { reaktion: 3.5 },
      schritte: ["Die Nachricht gedrückt halten.", "Oben in der Leiste ein Zeichen antippen: 👍 ❤️ 😂 😮 😢 🔥", "Nochmal dasselbe antippen nimmt die Reaktion wieder weg."] },
    { id: "nachricht-loeschen", titel: "Nachricht löschen", b: { loeschen: 3, nachricht: 2 },
      schritte: ["Die Nachricht gedrückt halten.", "Ganz unten rot „Nachricht löschen“.", "Eigene Nachricht: „Für alle löschen“ oder „Nur für mich“. Fremde Nachricht: mit „Löschen“ bestätigen."],
      tipp: "„Für alle löschen“ entfernt sie still auch bei allen, die sie bekommen haben." },
    { id: "chat-loeschen", titel: "Chat leeren oder löschen", b: { loeschen: 3, chat: 2 }, name: "optional",
      schritte: ["Leeren (Kontakt bleibt): im Chat oben rechts auf das Profilbild tippen → „Chat leeren“.", "Löschen: in der Chat-Liste den Chat gedrückt halten → „Chat löschen“.", "Alle auf einmal: Menü → bei „Gespeicherte Chats“ der Mülleimer."],
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "kontakt-loeschen", titel: "Kontakt löschen", b: { loeschen: 3, kontakt: 2 }, name: "optional",
      schritte: ["Unten im Dock „Kontakte“ → Kontakt antippen.", "„Kontakt löschen“ antippen und bestätigen.", "Achtung: der Chat wird mit gelöscht."],
      angebot: { tun: "kontakte", frage: "Soll ich dir deine Kontakte öffnen?" } },
    { id: "kontakt-suchen", titel: "Kontakt finden", b: { suchen: 2.5, kontakt: 2, alle: -.5 }, name: "optional",
      schritte: ["Unten im Dock auf „Kontakte“.", "Oben ins Suchfeld den Namen tippen.", "Den Kontakt antippen – das Kontakt-Fenster geht auf."],
      angebot: { tun: "kontakt", frage: "Soll ich dir den Kontakt {name} öffnen?", ohneName: { tun: "kontakte", frage: "Soll ich dir den Reiter „Kontakte“ öffnen?" } },
      fremdAngebot: { tun: "kontakte", frage: "Kontakte suchen kannst du im Reiter „Kontakte“. Soll ich ihn dir öffnen?" } },
    { id: "kontakt-hinzufuegen", titel: "Kontakt hinzufügen", b: { kontakt: 2, hinzufuegen: 3, scannen: .5, gruppe: -2, mitglied: -2 },
      schritte: ["Unten im Dock „Kontakte“ → unten rechts das Plus.", "Den Kontakt-Code des anderen scannen.", "Namen prüfen → „Hinzufügen“ → am besten gleich „Meinen Code senden“.", "Der andere bestätigt mit „Ja, verbinden“ – dann könnt ihr schreiben."],
      tipp: "„Schließen“ nach dem Hinzufügen verwirft den Kontakt wieder.",
      angebot: { tun: "kontaktscanner", frage: "Soll ich dir den Kontakt-Scanner öffnen?" } },
    { id: "mein-code", titel: "Meinen Kontakt-Code zeigen", b: { eigencode: 3, kontakt: .5 },
      schritte: ["Unten im Dock „Kontakte“ → erste Kachel „Mein Code“.", "Oder links neben dem Plus das QR-Zeichen.", "Den anderen scannen lassen. „Tag“/„Nacht“ passt die Helligkeit an."],
      angebot: { tun: "meincode", frage: "Soll ich dir deinen Code zeigen?" } },
    { id: "kontakt-umbenennen", titel: "Kontakt umbenennen", b: { kontakt: 1.5, aendern: 2, name: 1 }, name: "optional", nameTyp: "kontakt",
      schritte: ["Unten im Dock „Kontakte“ → den Kontakt gedrückt halten.", "„Umbenennen“ antippen.", "Neuen Namen eintippen und speichern."],
      tipp: "Der Name ändert sich nur bei dir.",
      angebot: { tun: "kontakte", frage: "Soll ich dir deine Kontakte öffnen?" } },
    { id: "name-aendern", titel: "Eigenen Namen ändern", b: { name: 3, aendern: 2, kontakt: -2.5, gruppe: -2.5, nachricht: -2 }, ich: true,
      schritte: ["Oben rechts auf den Schriftzug „OFFK3Y“ tippen – das Menü geht auf.", "Oben bei „Ich“ auf deinen Namen tippen.", "Neuen Namen eintippen → „Speichern“."],
      tipp: "Danach deinen Code nochmal zeigen, damit andere den neuen Namen bekommen.",
      angebot: { tun: "name", frage: "Soll ich dir „Name ändern“ öffnen?" } },
    { id: "gruppe-erstellen", titel: "Gruppe erstellen", b: { gruppe: 3, erstellen: 2, hinzufuegen: .5 },
      schritte: ["Unten im Dock „Chats“ → neben dem Plus der Gruppen-Knopf.", "Name der Gruppe eintippen, Mitglieder antippen.", "„Gruppe erstellen“. Jeder bekommt eine Einladung – Mitglied ist nur, wer beitritt."],
      tipp: "Du brauchst mindestens 2 verbundene Kontakte. Höchstens 50 Mitglieder.",
      angebot: { tun: "gruppeneu", frage: "Soll ich dir das Fenster „Neue Gruppe“ öffnen?" } },
    { id: "gruppe-mitglied", titel: "Mitglied zur Gruppe hinzufügen", b: { gruppe: 2.5, hinzufuegen: 2, mitglied: 2.5, kontakt: 1.5 }, name: "optional", nameTyp: "gruppe",
      schritte: ["Den Gruppenchat öffnen → oben rechts auf das Gruppenbild oder auf den Gruppennamen tippen.", "„Mitglied hinzufügen“.", "Kontakt auswählen → „Einladen“. Er wird Mitglied, sobald er beitritt."],
      angebot: { tun: "gruppe", frage: "Soll ich dir die Gruppe {name} öffnen?" } },
    { id: "gruppe-umbenennen", titel: "Gruppe umbenennen", b: { gruppe: 2.5, aendern: 2, name: 1 }, name: "optional", nameTyp: "gruppe",
      schritte: ["Den Gruppenchat öffnen → oben rechts auf das Gruppenbild tippen.", "„Gruppe umbenennen“.", "Neuen Namen eintippen → „Speichern“."],
      angebot: { tun: "gruppe", frage: "Soll ich dir die Gruppe {name} öffnen?" } },
    { id: "gruppe-beitreten", titel: "Einer Gruppe beitreten", b: { gruppe: 2, beitreten: 3.5 },
      schritte: ["Im Chat mit dem Einladenden steht „… lädt dich in die Gruppe ein – hier antippen“.", "Antippen.", "„Beitreten“ – oder „Ablehnen“."] },
    { id: "gruppe-austreten", titel: "Aus einer Gruppe austreten", b: { gruppe: 2, austreten: 3 }, name: "optional",
      schritte: ["Gruppenchat → oben rechts auf das Gruppenbild tippen → „Aus Gruppe austreten“.", "Oder in der Chat-Liste die Gruppe gedrückt halten.", "Mit „Austreten“ bestätigen."],
      angebot: { tun: "gruppe", frage: "Soll ich dir die Gruppe {name} öffnen?" } },
    { id: "codec-verschicken", titel: "Nachricht vom OFFK3Y-Gerät verschicken", b: { scannen: 2.5, codec: 2.5, senden: 1 }, offline: true,
      schritte: ["Auf deinem OFFK3Y-Gerät die Nachricht schreiben – es zeigt einen QR-Code.", "Im Kurier den Chat öffnen und rechts über dem Mikrofon das Scan-Symbol antippen.", "Den QR-Code vom Gerät scannen – der Kurier verschickt ihn automatisch und öffnet den passenden Chat."],
      tipp: "Ohne offenen Chat: in „Chats“ das Plus gedrückt halten – das öffnet den Scanner auch.",
      angebot: { tun: "scanner", frage: "Soll ich dir den Scanner öffnen?" } },
    { id: "codec-zeigen", titel: "Codec-Nachricht lesen", b: { codec: 3, lesen: 2 }, offline: true,
      schritte: ["Im Chat die Blase „Codec-Nachricht“ mit dem Schloss antippen.", "Der QR-Code erscheint groß.", "Mit deinem OFFK3Y-Gerät abscannen – dort steht die Nachricht im Klartext."],
      tipp: "Der Kurier selbst kann Codec-Nachrichten nie lesen – nur dein Gerät." },
    { id: "aufladen", titel: "Laufzeit aufladen (Guthaben)", b: { aufladen: 3.5 }, offline: true,
      schritte: ["Oben rechts auf „OFFK3Y“ tippen – das Menü geht auf.", "Bei „Laufzeit“ auf „Laufzeit aufladen“.", "Den Aufladecode eintippen – oder „QR scannen“ bzw. „QR aus Fotos“ – → „Einlösen“."],
      tipp: "Wie lange dein OFFK3Y-Gerät noch läuft, steht im Menü bei „Ich“. Den Aufladecode bekommst du von OFFK3Y.",
      angebot: { tun: "aufladen", frage: "Soll ich dir „Laufzeit aufladen“ öffnen?" } },
    { id: "tagescode", titel: "Tagescode zeigen", b: { tagescode: 3.5 }, offline: true,
      schritte: ["Oben rechts auf „OFFK3Y“ tippen – Menü.", "Bei „Laufzeit“ auf „Tagescode zeigen“.", "Mit deinem OFFK3Y-Gerät scannen."],
      tipp: "Schneller: die große Überschrift („Chats“, „Public“, „Kontakte“) antippen.",
      angebot: { tun: "tagescode", frage: "Soll ich dir den Tagescode zeigen?" } },
    { id: "an-alle", titel: "Mit allen teilen", b: { alle: 3, weiterleiten: 1, foto: .5, senden: .5, nachricht: .5, oeffentlich: 1 },
      schritte: ["Für alle Kontakte auf einmal: unten im Dock „Public“ → Plus → Text schreiben oder Foto wählen → „Veröffentlichen“. Der Beitrag ist 24 Stunden für alle deine Kontakte sichtbar.",
        "An eine feste Runde: eine Gruppe erstellen (Chats → Gruppen-Knopf neben dem Plus) und dort schreiben oder Fotos schicken.",
        "An mehrere einzeln: Chats → Plus („Neue Nachricht“) → mehrere Kontakte antippen → „An N senden“. Jeder bekommt die Nachricht oder das Foto in seinen eigenen Chat."],
      tipp: "Einen eigenen Public-Beitrag kannst du über den Mülleimer für alle löschen.",
      angebot: { tun: "oeffneu", frage: "Soll ich dir die Beitrags-Eingabe in „Public“ öffnen?" } },
    { id: "oeffentlich", titel: "Public posten", b: { oeffentlich: 3, senden: .5, loeschen: 1 },
      schritte: ["Unten im Dock „Public“ → unten rechts das Plus.", "Text schreiben oder Foto wählen.", "„Veröffentlichen“."],
      tipp: "Der Beitrag ist 24 Stunden für alle deine Kontakte sichtbar. Über den Mülleimer kannst du ihn für alle löschen.",
      angebot: { tun: "oeffneu", frage: "Soll ich dir das Fenster „Neuer Beitrag“ öffnen?" } },
    { id: "blockieren", titel: "Kontakt blockieren", b: { blockieren: 3, kontakt: .5 }, name: "optional",
      schritte: ["Im Chat oben rechts auf das Profilbild tippen → „Kontakt blockieren“.", "Oder in der Chat-Liste den Chat gedrückt halten.", "Mit „Blockieren“ bestätigen. Aufheben geht an denselben Stellen."],
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "menue", titel: "Menü öffnen", b: { menue: 3 },
      schritte: ["Oben rechts auf den senkrechten Schriftzug „OFFK3Y“ tippen (er zeigt ab und zu „MENÜ“).", "Oder irgendwo unten auf dem Dock den Finger halten."],
      angebot: { tun: "menue", frage: "Soll ich dir das Menü öffnen?" } },
    { id: "problem", titel: "Problem melden", b: { problem: 3.5 },
      schritte: ["Menü öffnen (oben rechts „OFFK3Y“).", "Ganz unten bei „Info“ auf „Problem melden“.", "Beschreiben, was passiert ist → „Senden“. Die Antwort kommt im OFFK3Y-Chat."],
      angebot: { tun: "problem", frage: "Soll ich dir „Problem melden“ öffnen?" } },
    { id: "duell", titel: "Schnick-Schnack-Schnuck", b: { spiel: 3 }, name: "optional",
      schritte: ["Im Chat bei leerem Feld links die Schere antippen.", "Stein, Papier oder Schere wählen.", "Der andere bekommt die Herausforderung – bis zu 3 Runden."],
      tipp: "Nur im Einzelchat, nicht in Gruppen.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "ruhig", titel: "Ruhige Darstellung", b: { ruhig: 3 },
      schritte: ["Menü öffnen (oben rechts „OFFK3Y“).", "Bei „Darstellung“ den Schalter „Ruhige Darstellung“ einschalten.", "Dann laufen keine Animationen mehr."],
      angebot: { tun: "menue", frage: "Soll ich dir das Menü öffnen?" } },
    { id: "sprachwahl", titel: "Sprache umstellen", b: { sprachwahl: 3 },
      schritte: ["Menü öffnen (oben rechts „OFFK3Y“).", "Bei „Darstellung“ → „Sprache“.", "„Deutsch“ oder „English“ – die App lädt neu."],
      tipp: "Nachrichten und Namen werden nie übersetzt.",
      angebot: { tun: "menue", frage: "Soll ich dir das Menü öffnen?" } },
    { id: "fehlt-video", titel: "Video schicken", b: { video: 4 }, name: "optional",
      schritte: ["Im Chat bei leerem Feld links das Kamera-Symbol antippen.", "Oben von „Foto“ auf „Video“ umschalten.", "Aufnehmen (bis 10 Minuten, in HD) – oder aus der Galerie wählen: auch mehrere Fotos und Videos auf einmal, zusammen bis 500 MB.", "Dann „Senden“."],
      tipp: "Ein Video geht auch als Beitrag in Public. Videoanrufe gibt es nicht.",
      angebot: { tun: "chat", frage: "Soll ich dir den Chat mit {name} öffnen?" } },
    { id: "fehlt-foto-weiter", titel: "Fotos weiterleiten", b: { weiterleitenx: 3, foto: 3, alle: -3 }, fehlt: "Fotos lassen sich nicht weiterleiten – schick das Foto einfach neu: im Chat die Kamera → „Aus Fotos“.", alt: ["foto-senden"] },
    { id: "fehlt-gif", titel: "GIFs", b: { gif: 4 }, fehlt: "GIFs gibt es nicht. Dafür müsste die App Bilder von fremden Servern laden – das passt nicht zu OFFK3Y.", alt: ["reagieren"] },
    { id: "fehlt-sticker", titel: "Sticker", b: { sticker: 4 }, fehlt: "Sticker gibt es nicht.", alt: ["reagieren"] },
    { id: "fehlt-anruf", titel: "Anrufe", b: { anruf: 4 }, fehlt: "Anrufe und Videoanrufe gibt es bei OFFK3Y nicht.", alt: ["sprachnachricht"] },
    { id: "fehlt-standort", titel: "Standort teilen", b: { standort: 4 }, fehlt: "Standort teilen gibt es nicht – OFFK3Y verrät nie, wo du bist." },
    { id: "fehlt-datei", titel: "Dateien und Dokumente", b: { datei: 4 }, fehlt: "Dateien, PDFs und Dokumente lassen sich nicht verschicken – nur Text, Fotos, Videos und Sprachnachrichten.", alt: ["foto-senden"] },
    { id: "fehlt-bearbeiten", titel: "Nachricht bearbeiten", b: { editieren: 4, nachricht: 1.5, aendern: 1.5 }, fehlt: "Gesendete Nachrichten lassen sich nicht mehr bearbeiten. Du kannst sie bei dir löschen und neu schreiben.", alt: ["nachricht-loeschen"] },
    { id: "fehlt-einmal", titel: "Einmal-Fotos", b: { einmal: 4, foto: .5 }, fehlt: "Einmal-Fotos gibt es nicht. Ähnlich ist das getarnte Foto: es zeigt sich nur, solange der Finger darauf liegt.", alt: ["foto-getarnt"] },
    { id: "profilbild", titel: "Profilbild einstellen", b: { profilbild: 3.5, aendern: .5, loeschen: .5, gruppe: -2 },
      schritte: ["Oben rechts auf „OFFK3Y“ tippen – das Menü geht auf.", "Oben bei „Ich“ auf dein Bild tippen – das Fenster „Profilbild“ geht auf.", "„Neues Profilbild“: Foto machen (oben rechts Kamera wechseln) oder unten links „Aus Fotos“ – im Viereck zurechtschieben → „Profilbild ändern“.", "Nur neu ausrichten: im Fenster auf das große Bild tippen."],
      tipp: "Freiwillig. Das Bild geht verschlüsselt an deine Kontakte. Ohne Bild zeigt OFFK3Y das Logo. „Entfernen“ steht im selben Fenster.",
      angebot: { tun: "profilbild", frage: "Soll ich dir „Profilbild“ öffnen?" } },
    { id: "gruppenbild", titel: "Gruppenbild einstellen", b: { profilbild: 2, gruppe: 3 }, name: "optional",
      schritte: ["Den Gruppenchat öffnen → oben rechts auf das Gruppenbild tippen.", "„Gruppenbild“ antippen – die Kamera geht auf.", "Foto machen oder „Aus Fotos“, im Viereck zurechtschieben → „Gruppenbild ändern“. Alle Mitglieder bekommen es."],
      angebot: { tun: "gruppe", frage: "Soll ich dir die Gruppe {name} öffnen?" } },
    { id: "fehlt-umfrage", titel: "Umfragen", b: { umfrage: 4 }, fehlt: "Umfragen gibt es nicht." },
    { id: "fehlt-stumm", titel: "Chat stummschalten", b: { stumm: 4 }, fehlt: "Einzelne Chats stummschalten geht nicht. Alle Benachrichtigungen schaltest du im Menü bei „Chats“ → „Benachrichtigungen“ aus.", alt: ["menue"] },
    { id: "fehlt-planen", titel: "Nachricht planen", b: { planen: 4 }, fehlt: "Nachrichten zeitversetzt verschicken gibt es nicht." },
    { id: "fehlt-archiv", titel: "Chats archivieren", b: { archiv: 4 }, fehlt: "Archivieren gibt es nicht. Du kannst Chats leeren oder löschen.", alt: ["chat-loeschen"] },
    { id: "uhr", titel: "Handy-Uhr richtig stellen", b: { uhr: 3.5 },
      schritte: ["Die Einstellungen des Handys öffnen.", "iPhone: „Allgemein“ → „Datum & Uhrzeit“ → „Automatisch einstellen“ einschalten.", "Android: in den Einstellungen oben nach „Datum“ suchen → „Datum und Uhrzeit“ → „automatisch“ einschalten."],
      tipp: "Handy und OFFK3Y-Gerät müssen die gleiche Uhrzeit haben – sonst kommen Nachrichten am Gerät nicht an. Das OFFK3Y-Gerät ist fest auf automatisch eingestellt. Geht die Handy-Uhr mehr als 5 Minuten falsch, warnt der Kurier." },
    { id: "kurzcode", titel: "Kurz-Code (App-Sperre)", b: { kurzcode: 3.5 },
      schritte: ["Menü öffnen (oben rechts „OFFK3Y“).", "Bei „Sicherheit“ den Schalter „Kurz-Code“."],
      angebot: { tun: "menue", frage: "Soll ich dir das Menü öffnen?" } }
  ]
};

(function () {
  "use strict";
  const H = window.offHilfe, W = window.HILFE_KURIER;
  if (!H || !W) return;
  const q = (s) => document.querySelector(s);
  const ruhig = () => document.documentElement.classList.contains("ruhig");
  const sichtbar = (el) => !!el && el.offsetParent !== null && !el.classList.contains("weg");

  const st = document.createElement("style");
  st.textContent =
    "#off-hilfe-grund{position:fixed;inset:0;z-index:8990;background:rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .25s}" +
    "#off-hilfe-grund.offen{opacity:1;pointer-events:auto}" +
    "#off-hilfe{position:fixed;left:0;right:0;z-index:9000;top:calc(var(--vv-top,0px) + var(--vv-h,100vh) * .16);height:calc(var(--vv-h,100vh) * .84);" +
    "background:rgba(4,9,13,.96);border-top:1px solid var(--ok-linie);box-shadow:0 -20px 40px rgba(0,0,0,.7);display:-webkit-flex;display:flex;" +
    "-webkit-flex-direction:column;flex-direction:column;-webkit-transform:translateY(105%);transform:translateY(105vh);transition:transform .3s cubic-bezier(.2,.8,.2,1),visibility 0s linear .3s;visibility:hidden;pointer-events:none;" +
    "font-family:var(--sans);color:var(--ok-weiss);-webkit-user-select:text;user-select:text}" +
    "#off-hilfe.offen{-webkit-transform:none;transform:none;visibility:visible;pointer-events:auto;transition:transform .3s cubic-bezier(.2,.8,.2,1),visibility 0s}" +
    "#off-hilfe .oh-kopf{display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;-webkit-justify-content:space-between;justify-content:space-between;padding:12px max(16px,env(safe-area-inset-right,0px)) 8px max(16px,env(safe-area-inset-left,0px))}" +
    "#off-hilfe .oh-titel{font:500 10.5px var(--mono);letter-spacing:.18em;text-transform:uppercase;color:var(--ok-eis);display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;gap:8px}" +
    "#off-hilfe .oh-titel i{font-style:normal;display:inline-block;width:20px;height:20px;line-height:18px;text-align:center;border:1px solid var(--ok-eis);font:200 13px var(--ok-duenn);letter-spacing:0}" +
    "#off-hilfe .oh-zu{background:none;border:0;box-shadow:none;color:var(--ok-leise);font-size:20px;padding:4px 8px;min-height:0;width:auto}" +
    "#off-hilfe .oh-verlauf{-webkit-flex:1;flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:4px max(16px,env(safe-area-inset-right,0px)) 12px max(16px,env(safe-area-inset-left,0px));display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;gap:12px}" +
    "#off-hilfe .oh-frage{-webkit-align-self:flex-end;align-self:flex-end;max-width:82%;color:var(--ok-eis-hell);text-align:right;font-size:15px;line-height:1.4;font-weight:300}" +
    "#off-hilfe .oh-antwort{border-left:1px solid var(--ok-eis);padding:2px 0 2px 12px;min-width:0}" +
    "#off-hilfe .oh-antwort h4{margin:0 0 6px;font:300 19px var(--ok-duenn);color:var(--ok-weiss);letter-spacing:0;text-transform:none}" +
    "#off-hilfe .oh-antwort ol{margin:0;padding-left:20px;font-size:14.5px;line-height:1.5;font-weight:300}" +
    "#off-hilfe .oh-antwort ol li{margin-bottom:4px}" +
    "#off-hilfe .oh-antwort p{margin:4px 0;color:var(--ok-leise);font-size:14px;line-height:1.5;font-weight:300}" +
    "#off-hilfe .oh-antwort .oh-link{display:inline;width:auto;min-width:0;height:auto;min-height:0;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;font:inherit;color:var(--ok-eis-hell);text-decoration:underline;text-underline-offset:3px;cursor:pointer}" +
    "#off-hilfe .oh-tipp{font-size:13px!important}" +
    "#off-hilfe .oh-tipp b{font:500 10px var(--mono);letter-spacing:.14em;color:var(--ok-eis);margin-right:6px}" +
    "#off-hilfe .oh-angebot{margin-top:10px;padding-top:10px;border-top:1px solid var(--ok-linie2)}" +
    "#off-hilfe .oh-angebot p{color:var(--ok-weiss)!important;margin:0 0 8px}" +
    "#off-hilfe .oh-knoepfe{display:-webkit-flex;display:flex;-webkit-flex-wrap:wrap;flex-wrap:wrap;gap:8px}" +
    "#off-hilfe .oh-knoepfe button,#off-hilfe .oh-auswahl button{width:auto;min-height:0;margin:0;border-radius:0;box-shadow:none;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    "#off-hilfe .oh-knoepfe button{font:500 12px var(--mono);letter-spacing:.12em;padding:9px 16px;background:none;color:var(--ok-eis-hell);border:1px solid var(--ok-linie)}" +
    "#off-hilfe .oh-knoepfe button.ja{background:rgba(60,196,245,.16);border-color:var(--ok-eis);color:var(--ok-weiss)}" +
    "#off-hilfe .oh-knoepfe button:disabled{opacity:.35}" +
    "#off-hilfe .oh-auswahl{display:grid;gap:6px;margin-top:6px}" +
    "#off-hilfe .oh-auswahl button{font:300 14.5px var(--sans);padding:9px 12px;background:none;color:var(--ok-eis-hell);border:1px solid var(--ok-linie);text-align:left}" +
    "#off-hilfe .oh-auswahl button::before{content:'\\203A  ';color:var(--ok-eis)}" +
    "#off-hilfe form{display:-webkit-flex;display:flex;gap:8px;margin:0;padding:10px max(14px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px));border-top:1px solid var(--ok-linie2)}" +
    "#off-hilfe form{-webkit-align-items:flex-end;align-items:flex-end}" +
    "#off-hilfe form textarea{resize:none;height:40px!important;min-height:0!important;max-height:40px;line-height:22px;overflow:hidden;-webkit-flex:1;flex:1;min-width:0;background:transparent;border:0;border-bottom:1px solid var(--ok-linie);border-radius:0;box-shadow:none;color:var(--ok-weiss);font:300 16px var(--sans);padding:8px 2px;outline:none;margin:0}" +
    "#off-hilfe form textarea:focus{border-bottom-color:var(--ok-eis)}" +
    "#off-hilfe form button{-webkit-flex:none;flex:none;-webkit-flex-shrink:0;flex-shrink:0;white-space:nowrap;min-width:-webkit-max-content;min-width:max-content;height:40px;line-height:38px;width:auto;min-height:0;margin:0;background:none;border:1px solid var(--ok-linie);border-radius:0;box-shadow:none;color:var(--ok-eis-hell);font:500 11px var(--mono);letter-spacing:.12em;padding:0 12px}" +
    ".off-hq{position:absolute;z-index:4;width:44px;height:46px;padding:0;margin:0;min-height:0;border:0;border-radius:0;background:none;box-shadow:none;cursor:pointer;" +
    "color:var(--ok-eis-hell);font:200 34px/1 var(--ok-duenn);text-shadow:0 0 8px rgba(60,196,245,.55);-webkit-tap-highlight-color:transparent;transition:color .4s,text-shadow .4s;text-align:left}" +
    ".off-hq.blitz{color:#fff;text-shadow:0 0 6px #fff,0 0 16px var(--ok-eis),0 0 30px var(--ok-eis)}" +
    ".off-hq:active,.off-hq:focus,.off-hq:focus-visible{background:none!important;box-shadow:none!important;outline:none!important;-webkit-transform:none!important;transform:none!important}" +
    ".off-hq:active{color:#fff;text-shadow:0 0 6px #fff,0 0 18px var(--ok-eis),0 0 34px var(--ok-eis)}" +
    ".off-hq.weg{display:none}" +
    "html.ks-laeuft .off-hq,html.ks-laeuft .off-hq.in-suche,html.kc-zu .off-hq,html.kc-zu .off-hq.in-suche,html.kc-vorhang .off-hq,html.kc-vorhang .off-hq.in-suche{visibility:hidden!important}" +
    ".off-hq.in-suche{position:static!important;-webkit-flex:none;flex:none;width:34px;height:34px;margin:0 -4px 0 2px;font-size:27px;line-height:34px;text-align:center!important;visibility:visible!important}" +
    ".off-hq.ecke{left:auto!important;right:4px!important;top:2px!important;text-align:right}" +
    "#m-hilfe-knopf,#s-menue #m-hilfe-knopf{display:block;width:100%;margin:10px 0 4px!important;padding:13px 14px!important;min-height:0;border:1px solid var(--ok-eis)!important;border-radius:0!important;" +
    "background:rgba(60,196,245,.06)!important;box-shadow:0 0 18px -8px rgba(60,196,245,.55)!important;text-align:center!important;color:var(--ok-eis-hell)!important;" +
    "font:500 12px var(--mono)!important;letter-spacing:.16em!important;text-transform:uppercase}" +
    "#m-hilfe-knopf:active{background:rgba(60,196,245,.14)!important}";
  document.head.appendChild(st);

  const grund = document.createElement("div"); grund.id = "off-hilfe-grund";
  const fenster = document.createElement("section"); fenster.id = "off-hilfe"; fenster.setAttribute("aria-label", "Hilfe");
  fenster.innerHTML = '<div class="oh-kopf"><span class="oh-titel"><i>?</i>Hilfe</span><button type="button" class="oh-zu" aria-label="Hilfe schließen">✕</button></div>' +
    '<div class="oh-verlauf"></div><form><textarea rows="1" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="Frag mich … z. B. „weiterleiten wie?“"></textarea><button>Fragen</button></form>';
  document.body.appendChild(grund); document.body.appendChild(fenster);
  const verlauf = fenster.querySelector(".oh-verlauf"), feld = fenster.querySelector("textarea");
  const offen = () => fenster.classList.contains("offen");
  function auf() {
    if (offen()) return;
    fenster.classList.add("offen"); grund.classList.add("offen");
    if (!verlauf.children.length) begruessen();
  }
  function zu() { fenster.classList.remove("offen"); grund.classList.remove("offen"); feld.blur(); }
  fenster.querySelector(".oh-zu").onclick = zu;
  grund.onclick = zu;
  fenster.querySelector("form").onsubmit = (e) => { e.preventDefault(); const t = feld.value; feld.value = ""; stellen(t); };
  feld.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); fenster.querySelector("form").requestSubmit ? fenster.querySelector("form").requestSubmit() : fenster.querySelector("form").onsubmit(e); } });
  window.offHilfeAuf = auf;

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function el(cls, html) { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; return d; }
  function dazu(d) { verlauf.appendChild(d); verlauf.scrollTop = verlauf.scrollHeight; }
  function knopf(text, tun, cls) { const b = document.createElement("button"); b.type = "button"; b.textContent = text; if (cls) b.className = cls; b.onclick = tun; return b; }

  function liste() {
    const o = [];
    try { for (const k of kontakte) if (k && k.name) o.push({ name: k.name, typ: "kontakt", adr: k.adresse }); } catch (x) {   }
    try { for (const g of gruppen) if (g && g.name) o.push({ name: g.name, typ: "gruppe", adr: "g:" + g.id }); } catch (x) {   }
    return o;
  }
  const offline = () => { try { return istOfflineKurier(); } catch (x) { return false; } };
  let ohneGeraet = null;
  function wissen() {
    if (offline()) return W;
    if (!ohneGeraet) {
      const weg = new Set(W.EINTRAEGE.filter((x) => x.offline).map((x) => x.id));
      const themen = W.THEMEN.map((t) => Object.assign({}, t, { ids: t.ids.filter((id) => !weg.has(id)) })).filter((t) => t.ids.length);
      themen.forEach((t) => { if (t.haupt && weg.has(t.haupt)) delete t.haupt; if (t.ids.length === 1) t.haupt = t.ids[0]; });
      const eintraege = W.EINTRAEGE.filter((x) => !weg.has(x.id)).map((x) => x.tippOhneGeraet ? Object.assign({}, x, { tipp: x.tippOhneGeraet }) : x);
      ohneGeraet = Object.assign({}, W, { EINTRAEGE: eintraege, THEMEN: themen });
    }
    return ohneGeraet;
  }

  function begruessen() {
    const d = el("oh-antwort", "<h4>Was möchtest du wissen?</h4><p>Stell unten deine Frage – wie du sie formulierst, ist egal. Unser System erkennt die Stichwörter und versteht dich normalerweise. Klappt es doch einmal nicht, formulier die Frage um oder <button type='button' class='oh-link'>hol dir Hilfe</button>.</p>");
    d.querySelector(".oh-link").onclick = (ev) => { ev.stopPropagation(); oeffnen("problem"); };
    dazu(d);
  }
  function stellen(text) {
    if (!String(text || "").trim()) return;
    dazu(el("oh-frage", esc(text)));
    const r = H.fragen(text, wissen(), liste());
    if (r.art === "antwort") return eintrag(r.eintrag, r);
    if (r.art === "auswahl") return auswahl(r.thema.titel, r.eintraege);
    const d = el("oh-antwort", "<h4>Das habe ich nicht ganz verstanden.</h4><p>" + (r.vorschlaege.length ? "Meintest du vielleicht:" : "Versuch es mit anderen Worten – oder such dir ein Thema aus:") + "</p><div class='oh-auswahl'></div>");
    const a = d.querySelector(".oh-auswahl");
    r.vorschlaege.forEach((x) => a.appendChild(knopf(x.titel, () => eintrag(x, r))));
    a.appendChild(knopf("Alle Themen zeigen", () => auswahl("Alle Themen:", wissen().EINTRAEGE)));
    dazu(d);
  }
  function auswahl(titel, eintraege) {
    const d = el("oh-antwort", "<h4>" + esc(titel) + "</h4><div class='oh-auswahl'></div>");
    eintraege.forEach((x) => d.querySelector(".oh-auswahl").appendChild(knopf(x.titel, () => eintrag(x, {}))));
    dazu(d);
  }
  function eintrag(x, r) {
    r = r || {};
    if (x.fehlt) {
      const d = el("oh-antwort", "<h4>" + esc(x.titel) + "</h4><p class='oh-tipp'><b>GIBT ES NICHT</b>" + esc(x.fehlt) + "</p>" + (x.alt ? "<div class='oh-auswahl'></div>" : ""));
      (x.alt || []).forEach((id) => { const a = wissen().EINTRAEGE.find((e) => e.id === id); if (a) d.querySelector(".oh-auswahl").appendChild(knopf("Stattdessen: " + a.titel, () => eintrag(a, r))); });
      return dazu(d);
    }
    const d = el("oh-antwort", "<h4>" + esc(x.titel) + "</h4><ol>" + x.schritte.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
      (x.tipp ? "<p class='oh-tipp'><b>TIPP</b>" + esc(x.tipp) + "</p>" : ""));
    dazu(d);
    angebot(x, r, d);
    if (r.mehr && r.mehr.length) {
      const m = el("oh-antwort", "<p>Mehr dazu:</p><div class='oh-auswahl'></div>");
      r.mehr.forEach((y) => m.querySelector(".oh-auswahl").appendChild(knopf(y.titel, () => eintrag(y, {}))));
      dazu(m);
    }
  }
  function zitatChat(z) {
    try {
      const e = H.einfach(z);
      const m = nachrichten.filter((n) => n && n.text && !n.verdeckt && H.einfach(n.text).indexOf(e) >= 0).sort((a, b) => b.t - a.t)[0];
      return m ? { name: nameVon(m.wer), typ: istGruppe(m.wer) ? "gruppe" : "kontakt", adr: m.wer } : null;
    } catch (x) { return null; }
  }
  function angebot(x, r, d) {
    const a = x.angebot; if (!a) return;
    const passend = (r.namen || []).filter((k) => a.tun === "gruppe" ? k.typ === "gruppe" : a.tun === "chat" ? true : k.typ === "kontakt");
    const box = el("oh-angebot", ""); d.appendChild(box);
    const gross = (w) => w.charAt(0).toUpperCase() + w.slice(1);
    if (r.fremd && !passend.length && x.name) {
      const fa = x.fremdAngebot;
      box.innerHTML = "<p>„" + esc(r.fremd) + "“ habe ich leider nicht in deinen Kontakten gefunden – dieser Kontakt ist nicht vorhanden. " +
        esc(fa ? fa.frage : "Soll ich dir zeigen, wie du jemanden hinzufügst?") + "</p><div class='oh-knoepfe'></div>";
      return jaNein(box, fa ? () => oeffnen(fa.tun) : () => eintrag(W.EINTRAEGE.find((e) => e.id === "kontakt-hinzufuegen"), {}));
    }
    if (r.zitat && a.tun === "chat") {
      const zc = zitatChat(r.zitat);
      if (!zc) { box.innerHTML = "<p>Die Nachricht „" + esc(r.zitat) + "“ habe ich in deinen Chats nicht gefunden.</p>"; return; }
      box.innerHTML = "<p>Die Nachricht „" + esc(r.zitat) + "“ steht im Chat mit " + esc(zc.name) + ". Soll ich ihn dir öffnen?</p><div class='oh-knoepfe'></div>";
      return jaNein(box, () => oeffnen("chat", zc));
    }
    if ((a.tun === "chat" || a.tun === "gruppe") && passend.length > 1) {
      box.innerHTML = "<p>Welchen meinst du?</p><div class='oh-knoepfe'></div>";
      passend.forEach((k) => box.querySelector(".oh-knoepfe").appendChild(knopf(k.name, () => { box.querySelectorAll("button").forEach((b) => { b.disabled = true; }); oeffnen("chat", k); })));
      return;
    }
    if ((a.tun === "chat" || a.tun === "gruppe") && !passend.length) {
      if (a.ohneName) { box.innerHTML = "<p>" + esc(a.ohneName.frage) + "</p><div class='oh-knoepfe'></div>"; return jaNein(box, () => oeffnen(a.ohneName.tun)); }
      box.remove(); return;
    }
    const k = passend[0];
    box.innerHTML = "<p>" + esc(a.frage.replace("{name}", k ? k.name : "")) + "</p><div class='oh-knoepfe'></div>";
    jaNein(box, () => oeffnen(a.tun, k));
  }
  function jaNein(box, ja) {
    const kn = box.querySelector(".oh-knoepfe");
    const j = knopf("Ja", () => { j.disabled = n.disabled = true; ja(); }, "ja");
    const n = knopf("Nein", () => { j.disabled = n.disabled = true; });
    kn.appendChild(j); kn.appendChild(n);
  }

  function haupt() { try { if (!sichtbar(q("#s-haupt"))) zeige("#s-haupt"); } catch (x) {   } }
  const ORTE = {
    chat: (k) => { haupt(); if (istGruppe(k.adr)) chatOeffnen(k.adr); else chatTippen(k.adr); },
    kontakt: (k) => { haupt(); if (istGruppe(k.adr)) chatOeffnen(k.adr); else { q("#d-kon").onclick(); setTimeout(() => kontaktOeffnen(k.adr), 120); } },
    gruppe: (k) => { haupt(); chatOeffnen(k.adr); },
    neu: () => { haupt(); zeigeBereich("chats"); window.chatBlatt.auf(false); },
    scanner: () => { haupt(); if (offenerChat && !q("#t-chat").classList.contains("weg") && offline()) chatScannen(); else { nurKontakt = false; zeigeBereich("scan"); } },
    kontaktscanner: () => { haupt(); q("#b-kon-plus").onclick(); },
    kontakte: () => { haupt(); q("#d-kon").onclick(); },
    meincode: () => meinCodeZeigen(),
    menue: () => menueOeffnen(),
    name: () => { menueOeffnen(); setTimeout(() => { if (window.meinNameAendern) window.meinNameAendern(); }, 60); },
    tagescode: () => q("#m-freischalten").onclick(),
    gruppeneu: () => { haupt(); zeigeBereich("chats"); window.gruppeBlatt.auf(); },
    problem: () => q("#m-problem-knopf").onclick(),
    oeffneu: () => { haupt(); zeigeBereich("oeff"); window.oeffBlatt.auf(); },
    aufladen: () => aufladenOeffnen(""),
    profilbild: () => window.profilbildAendern()
  };
  function oeffnen(tun, k) {
    zu();
    setTimeout(() => {
      try { ORTE[tun](k); } catch (x) { try { melde("Das konnte die Hilfe gerade nicht öffnen.", "fehler"); } catch (y) {   } }
    }, 280);
  }

  const STELLEN = [
    { box: "#t-chats", titel: "#t-chats > h2.seiten-titel", feld: "#chat-suche-feld" },
    { box: "#t-oeff", titel: "#t-oeff > h2.seiten-titel", feld: "#oeff-zeile" },
    { box: "#t-kon", titel: "#kon-titel > span:first-child", feld: "#kon-suche-feld" },
    { box: "#s-menue .menue-kopf", titel: "#s-menue .menue-kopf h1", ecke: true }
  ];
  const fragen = [];
  for (const s of STELLEN) {
    const box = q(s.box); if (!box) continue;
    if (getComputedStyle(box).position === "static") box.style.position = "relative";
    const b = document.createElement("button"); b.type = "button"; b.className = "off-hq"; b.setAttribute("aria-label", "Hilfe");
    b.appendChild(document.createTextNode("?"));
    if (s.feld) {
      const ns = "http://www.w3.org/2000/svg", sv = document.createElementNS(ns, "svg"); sv.setAttribute("class", "hq-sx"); sv.setAttribute("viewBox", "-0.6 -0.8 7 11.6"); sv.setAttribute("aria-hidden", "true");
      for (const kl of ["hq-aussen", "hq-innen"]) for (const d of ["M0.4 2.9A2.9 2.9 0 1 1 5 5.2L3.4 6.4V7.6", "M3.2 10h0.4"]) {
        const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); p.setAttribute("class", kl); p.setAttribute("vector-effect", "non-scaling-stroke"); sv.appendChild(p);
      }
      b.appendChild(sv); b.classList.add("hq-roehre");
    }
    b.addEventListener("click", (e) => { e.stopPropagation(); auf(); });
    if (s.ecke) b.classList.add("ecke");
    else b.style.visibility = "hidden";
    box.appendChild(b); fragen.push({ b, box, titel: s.titel, ecke: !!s.ecke, feld: s.feld || "" });
  }
  let rechtsAbstand = null;
  window.addEventListener("resize", () => { rechtsAbstand = null; });
  function setzen() {
    for (const f of fragen) {
      if (!sichtbar(f.box)) { if (f.b.classList.contains("im-kopf")) f.b.style.visibility = "hidden"; continue; }
      if (f.feld) {
        const fe = q(f.feld);
        const geliehen = !!fe && fe.classList.contains("weg") && sichtbar(f.box);
        if (geliehen) { fe.classList.remove("weg"); fe.style.visibility = "hidden"; }
        const zurueck = () => { if (geliehen) { fe.classList.add("weg"); fe.style.visibility = ""; } };
        if (fe && sichtbar(fe)) {
          if (f.b.parentNode !== f.box) f.box.appendChild(f.b);
          f.b.classList.add("in-suche", "neben-suche"); f.b.style.transform = "";
          const pb = f.box.getBoundingClientRect(), pr = fe.getBoundingClientRect();
          zurueck();
          if (rechtsAbstand === null && !document.body.classList.contains("wischt")) {
            const ref = q("#s-haupt .kopf-titel");
            if (ref && sichtbar(ref)) rechtsAbstand = Math.max(0, Math.round(pb.right - (ref.getBoundingClientRect().left - 3.6)));
          }
          f.b.style.setProperty("left", "auto", "important");
          f.b.style.setProperty("right", (rechtsAbstand === null ? 4 : rechtsAbstand) + "px", "important");
          f.b.style.setProperty("top", Math.round(pr.top - pb.top + f.box.scrollTop + pr.height / 2 - 17) + "px", "important");
          f.b.style.visibility = "";
          continue;
        }
        zurueck();
        if (f.b.parentNode !== f.box) { f.box.appendChild(f.b); f.b.classList.remove("in-suche"); }
      }
      if (f.ecke) { f.b.style.setProperty("left", "auto", "important"); f.b.style.setProperty("right", "4px", "important"); f.b.style.setProperty("top", "2px", "important"); f.b.style.textAlign = "right"; continue; }
      const zeile = q("#ks2-kopf .ks2-oben");
      if (zeile && sichtbar(zeile)) {
        if (f.b.parentNode !== zeile) zeile.insertBefore(f.b, zeile.querySelector(".kopf-rest"));
        f.b.classList.add("im-kopf"); f.b.style.left = f.b.style.top = f.b.style.right = ""; f.b.style.visibility = "";
        continue;
      }
      f.b.style.setProperty("left", "auto", "important"); f.b.style.setProperty("right", "4px", "important"); f.b.style.setProperty("top", "0px", "important");
      f.b.style.textAlign = "right"; f.b.style.visibility = "";
    }
  }
  setInterval(setzen, 1200);
  if (typeof zeigeBereich === "function") zeigeBereich = ((alt) => function () { const w = alt.apply(this, arguments); try { setzen(); } catch (x) {   } return w; })(zeigeBereich);
  window.addEventListener("resize", setzen);
  setTimeout(setzen, 300);
  function blitzen() {
    setzen();
    for (const f of fragen) {
      if (!sichtbar(f.box) || document.hidden || ruhig()) continue;
      const b = f.b;
      b.classList.add("blitz"); setTimeout(() => b.classList.remove("blitz"), 1800);
    }
  }
  setTimeout(blitzen, 2500);
  setInterval(blitzen, 11000);

  { const p = q("#m-problem-knopf");
    if (p) { const b = document.createElement("button"); b.id = "m-hilfe-knopf"; b.type = "button"; b.textContent = "Hilfe"; b.onclick = auf; p.insertAdjacentElement("afterend", b); } }

  const STOER = ["#kc-ebene", "#ks-start", "#foto-kamera", "#foto-pruefen", "#kamera-box", "#pb-edit", "#pb-gross", "#frage-schleier"];
  const stoert = () => STOER.some((s) => { const x = q(s); return !!x && !x.classList.contains("weg") && x.offsetParent !== null; });
  let zwei = null, erster = 0;
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) { erster = Date.now(); zwei = null; return; }
    if (e.touches.length === 2) {
      if (stoert() || Date.now() - erster > 120) { zwei = null; return; }
      const a = e.touches[0], b = e.touches[1];
      zwei = { t: Date.now(), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    } else if (e.touches.length > 2) zwei = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", (e) => {
    if (!zwei || e.touches.length < 2) return;
    const a = e.touches[0], b = e.touches[1];
    if (Math.abs((a.clientX + b.clientX) / 2 - zwei.x) > 10 || Math.abs((a.clientY + b.clientY) / 2 - zwei.y) > 10
      || Math.abs(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) - zwei.d) > 12) zwei = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchend", (e) => {
    if (!zwei || e.touches.length) return;
    const z = zwei; zwei = null;
    if (Date.now() - z.t > 300 || stoert()) return;
    if (offen()) zu(); else auf();
  }, { passive: true, capture: true });
})();
