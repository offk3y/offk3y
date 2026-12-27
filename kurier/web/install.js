(function () {
  "use strict";
  const ua = navigator.userAgent || "", h = location.hostname;
  if (window.NotizenApp && typeof window.NotizenApp.fassung === "function") return;
  if (h === "localhost" || /^127\./.test(h) || h === "[::1]" || h === "::1") return;
  const haus = h === "offk3y.github.io";
  if (haus) {
    const apfel = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    let echt = false;
    try { echt = apfel && !!window.CSS && CSS.supports("-webkit-touch-callout", "none"); } catch (x) { echt = false; }
    if (echt) return;
    if (!apfel && /Android/i.test(ua)) { window.OFFK3Y_NUR_APP = true; return; }
  }
  window.OFFK3Y_GESCHLOSSEN = true;
  if (["offk3y.de", "www.offk3y.de", "offkey.onrender.com"].indexOf(h) >= 0) {
    try { localStorage.clear(); } catch (x) {   }
    try { sessionStorage.clear(); } catch (x) {   }
    try {
      if (window.indexedDB && indexedDB.databases) indexedDB.databases().then((l) => { (l || []).forEach((d) => { try { if (d && d.name) indexedDB.deleteDatabase(d.name); } catch (x) {   } }); }).catch(() => {});
    } catch (x) {   }
    try { ["bvk_ton", "bvk_schluessel", "bvk_kammer"].forEach((n) => indexedDB.deleteDatabase(n)); } catch (x) {   }
    try { if (window.caches) caches.keys().then((k) => { k.forEach((n) => caches.delete(n)); }).catch(() => {}); } catch (x) {   }
    try { if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then((l) => { l.forEach((r) => r.unregister()); }).catch(() => {}); } catch (x) {   }
  }
  const de = String(navigator.language || "de").toLowerCase().indexOf("de") === 0;
  const zeigen = () => {
    document.documentElement.className = "";
    document.body.innerHTML = "";
    document.body.style.cssText = "margin:0;min-height:100vh;background:#000;color:#cfe9f5;font:16px/1.5 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box";
    const w = document.createElement("div"); w.style.cssText = "max-width:420px;text-align:center";
    const t = document.createElement("h1"); t.style.cssText = "font-size:20px;color:#9fe6ff;margin:0 0 12px";
    t.textContent = haus ? (de ? "OFFK3Y gibt es nur fürs Handy" : "OFFK3Y is for phones only") : de ? "Dieser Zugang ist geschlossen" : "This entrance is closed";
    const p = document.createElement("p"); p.style.cssText = "margin:0 0 20px";
    p.textContent = haus ? (de ? "Am PC kann ein Browser deinen Schlüssel nicht sicher aufbewahren. Darum startet OFFK3Y hier nicht. Öffne diese Seite auf deinem iPhone oder lade auf Android die OFFK3Y-App von offk3y.de."
      : "On a computer, a browser cannot keep your key safe. That is why OFFK3Y does not start here. Open this page on your iPhone, or download the OFFK3Y app for Android from offk3y.de.") : de ? "OFFK3Y läuft im Browser nur noch aus dem geprüften Code-Haus – das Programm ist dort vom Offline-Rechner unterschrieben. Bitte dort neu einrichten. Android: die OFFK3Y-App von offk3y.de laden."
      : "In the browser, OFFK3Y now only runs from the verified Code House – its program is signed by the offline computer. Please set it up again there. Android: download the OFFK3Y app from offk3y.de.";
    const a = document.createElement("a"); a.href = haus ? "https://offk3y.de/" : "https://offk3y.github.io/app/"; a.rel = "noopener";
    a.style.cssText = "display:inline-block;padding:12px 26px;border:1px solid #3cc4f5;border-radius:999px;color:#9fe6ff;text-decoration:none";
    a.textContent = haus ? "offk3y.de" : "offk3y.github.io/app";
    w.append(t, p, a); document.body.appendChild(w);
  };
  if (document.readyState === "loading") document.write("<div></div><plaintext hidden>");
  if (document.body) zeigen(); else document.addEventListener("DOMContentLoaded", zeigen);
  window.addEventListener("load", zeigen);
})();
(function () {
  "use strict";
  if (window.OFFK3Y_GESCHLOSSEN) return;
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const MERK = "offkey_als_app";
  const merken = () => { try { localStorage.setItem(MERK, "1"); } catch (x) {   } };
  const gemerkt = () => { try { return localStorage.getItem(MERK) === "1"; } catch (x) { return false; } };
  const installiert = (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches ||
    matchMedia("(display-mode: minimal-ui)").matches)) || navigator.standalone === true || String(document.referrer).startsWith("android-app://") ||
    / OFFK3Y-App\//.test(ua);
  if (installiert && !window.OFFK3Y_NUR_APP) { merken(); return; }
  if (!(ios || android)) return;
  const chrome = /Chrome\/\d/.test(ua) && !/SamsungBrowser|EdgA|OPR|YaBrowser|HuaweiBrowser|MiuiBrowser|HeyTapBrowser|UCBrowser|Firefox/i.test(ua);
  if (android && gemerkt() && !chrome && !window.OFFK3Y_NUR_APP) return;
  const safariV = +((/Version\/(\d+)/.exec(ua) || [])[1] || 0), iosSafari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  let ereignis = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); if (android) return; ereignis = e; zeigen(); });
  window.addEventListener("appinstalled", () => { merken(); fertig(); });
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js"); } catch (x) {   }

  const TEILEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M7 10.5H5.5v10h13v-10H17"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
  const PUNKTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18.5" r="1.4"/></svg>';
  const PUNKTE_Q = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/></svg>';
  const en = /^en\b/i.test(navigator.language || "") && !/^de\b/i.test(navigator.language || "");
  const T = en ? {
    titel: "Install as an app", unter: "Install OFFK3Y as an app on your home screen now – only there your messages are kept safe.",
    orbotTitel: "The ultimate protection: add Orbot", orbotText: "Get the free Orbot app as well – then not only is what you write unreadable, it also stays hidden who writes to whom and from where to where.",
    orbotIos: "Open Orbot and tap Start.", orbotAndroid: "Open Orbot, select Chrome, connect.", orbotApple: "Orbot on the App Store",
    orbotPlay: "Orbot on Google Play", orbotHuawei: "Huawei & others: orbot.app",
    knopf: "Install now", warte: "One moment …", fertig: "Installed ✓", fertig2: "Close this page and open “Notizen” from your home screen – that is OFFK3Y in disguise.",
    abbruch: "Cancelled – tap “Install now” again.",
    android: ["Tap the menu at the top right", "Choose “Install app” or “Add to home screen”", "Open “Notizen” from your home screen – that is OFFK3Y in disguise"],
    schon: "Already installed? Then open “Notizen” from your home screen.", istDa: "Already installed ✓", istDa2: "OFFK3Y is on this phone, disguised as “Notizen” – open it from your home screen.",
    chromeTitel: "Please install with Chrome", chromeText: "This browser blocks the installation on many phones (“unsafe app blocked”). With Chrome it works straight away.",
    chromeKnopf: "Open in Chrome", chromeNot: "No Chrome? In this browser: menu → “Add page to” → “Home screen”. If it says “unsafe app blocked”: tap “More details”, then “Install anyway”.",
    ios: ["Tap Share at the bottom (on iPad: top)", "Choose “Add to Home Screen” (scroll down if needed)", "Tap “Add” at the top right", "Open “Notizen” from your home screen – that is OFFK3Y in disguise"],
    ios26: ["Tap ••• at the bottom right", "Tap Share", "Choose “Add to Home Screen” – leave “Open as Web App” switched on", "Tap “Add”, then open “Notizen” from your home screen"],
    iosAnders: "Best in Safari. In Chrome the Share icon is at the top in the address bar."
  } : {
    titel: "Als App installieren", unter: "OFFK3Y jetzt als App auf deinem Startbildschirm installieren – nur dort sind deine Nachrichten sicher aufgehoben.",
    orbotTitel: "Der ultimative Schutz: Orbot dazu", orbotText: "Hol dir die kostenlose App Orbot dazu – dann ist nicht nur unlesbar, was geschrieben wird, sondern auch verborgen, wer mit wem schreibt und von wo nach wo.",
    orbotIos: "Orbot öffnen und auf Start tippen.", orbotAndroid: "Orbot öffnen, Chrome auswählen, verbinden.", orbotApple: "Orbot im App Store",
    orbotPlay: "Orbot im Play Store", orbotHuawei: "Huawei & andere: orbot.app",
    knopf: "Jetzt installieren", warte: "Einen Moment …", fertig: "Installiert ✓", fertig2: "Schließ diese Seite und öffne „Notizen“ vom Startbildschirm – so heißt OFFK3Y dort getarnt.",
    abbruch: "Abgebrochen – tippe nochmal auf „Jetzt installieren“.",
    android: ["Oben rechts auf das Menü tippen", "„App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen", "„Notizen“ vom Startbildschirm öffnen – so heißt OFFK3Y dort getarnt"],
    schon: "Schon installiert? Dann öffne „Notizen“ vom Startbildschirm.", istDa: "Schon installiert ✓", istDa2: "OFFK3Y liegt auf diesem Handy getarnt als „Notizen“ – öffne es vom Startbildschirm.",
    chromeTitel: "Bitte mit Chrome installieren", chromeText: "Dieser Browser blockiert die Installation auf vielen Handys („unsichere App blockiert“). Mit Chrome geht es sofort.",
    chromeKnopf: "In Chrome öffnen", chromeNot: "Kein Chrome? Dann hier: Menü → „Seite hinzufügen zu“ → „Startbildschirm“. Kommt „Unsichere App blockiert“: erst „Weitere Details“, dann „Trotzdem installieren“ tippen.",
    ios: ["Unten auf Teilen tippen (am iPad oben)", "„Zum Home-Bildschirm“ wählen (eventuell nach unten wischen)", "Oben rechts „Hinzufügen“ tippen", "„Notizen“ vom Home-Bildschirm öffnen – so heißt OFFK3Y dort getarnt"],
    ios26: ["Unten rechts auf ••• tippen", "Auf „Teilen“ tippen", "„Zum Home-Bildschirm“ wählen – „Als Web-App öffnen“ eingeschaltet lassen", "„Hinzufügen“ tippen, dann „Notizen“ vom Home-Bildschirm öffnen"],
    iosAnders: "Am besten in Safari. In Chrome ist das Teilen-Symbol oben in der Adresszeile."
  };
  const NEON = '<canvas class="inst-neon" aria-hidden="true"></canvas>';
  function neonMalen() {
    const cv = document.querySelector("#inst .inst-neon"); if (!cv || !window.Path2D) return;
    const Z = { O: [10, "M0 5A5 5 0 1 0 10 5A5 5 0 1 0 0 5"], F: [9, "M0 0H9M9 4.7H0V10"], K: [9.6, "M0 0V10M8.6 0L4.8 4.9L9.6 10"],
      "3": [8.5, "M0 0H8.5M0 10H8.5M3.4 5H8.2M8.2 2.7V7.6"], Y: [9.5, "M0 0L4.75 5L9.5 0M4.75 5V10"] };
    const h = 30, k = h / 10, gap = 6, rand = 1.5, dpr = window.devicePixelRatio || 1;
    let breite = 0; for (const c of "OFFK3Y") breite += Z[c][0] + gap; breite -= gap;
    const W = (breite + 2 * rand) * k, H = (10 + 2 * rand) * k;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = Math.round(W) + "px"; cv.style.height = Math.round(H) + "px";
    const g = cv.getContext("2d"); g.setTransform(dpr * k, 0, 0, dpr * k, dpr * k * rand, dpr * k * rand);
    g.lineCap = "round"; g.lineJoin = "round";
    const malen = (strich, art) => {
      g.globalCompositeOperation = art; g.lineWidth = strich / k; g.strokeStyle = "#c8f2ff";
      let x = 0; for (const c of "OFFK3Y") { g.save(); g.translate(x, 0); g.stroke(new Path2D(Z[c][1])); g.restore(); x += Z[c][0] + gap; }
    };
    malen(6.2, "source-over"); malen(3.3, "destination-out");
  }
  const schritte = (liste, symbole) => '<ol class="inst-schritte">' + liste.map((s, i) => "<li><span class=\"inst-nr\">" + (i + 1) + "</span><span>" +
    (symbole[i] ? '<i class="inst-sym">' + symbole[i] + "</i>" : "") + s + "</span></li>").join("") + "</ol>";
  const chromeLink = "intent://" + location.host + location.pathname + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" +
    encodeURIComponent("https://play.google.com/store/apps/details?id=com.android.chrome") + ";end";
  let NAME = "Notizen";
  const mitName = (l) => NAME === "Notizen" ? l : l.map((s) => s.replace(" – so heißt OFFK3Y dort getarnt", "").replace(" – that is OFFK3Y in disguise", "")
    .replace("„Notizen“", "„OFFK3Y“").replace("“Notizen”", "“OFFK3Y”"));
  const iosTeilBauen = () => (iosSafari && safariV >= 26) ? schritte(mitName(T.ios26), [PUNKTE_Q, TEILEN, PLUS]) : schritte(mitName(T.ios), [TEILEN, PLUS]);
  const iosTeil = iosTeilBauen();
  const WAHL = en ? { frage: "How should OFFK3Y be called on your home screen?", notizen: "Notizen (disguised)", klein: "This can't be changed later." }
                  : { frage: "Wie soll OFFK3Y auf deinem Home-Bildschirm heißen?", notizen: "Notizen (getarnt)", klein: "Das lässt sich später nicht mehr ändern." };
  function nameWaehlen(n) {
    NAME = n; const notiz = n === "Notizen";
    const ic = document.querySelector('link[rel="apple-touch-icon"]'); if (ic) ic.setAttribute("href", notiz ? "icon-notizen-180.png" : "icon-180.png");
    const ti = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (ti) ti.setAttribute("content", n);
    const mf = document.querySelector('link[rel="manifest"]'); if (mf) mf.setAttribute("href", notiz ? "manifest.webmanifest" : "manifest-offk3y.webmanifest");
    document.title = n;
    const lg = document.querySelector("#inst .inst-logo"); if (lg) lg.src = notiz ? "icon-notizen-192.png" : "icon-192.png";
    for (const b of document.querySelectorAll("#inst .inst-wahl button")) b.classList.toggle("an", b.dataset.name === n);
    const a = document.getElementById("inst-anleitung"); if (a) a.innerHTML = iosTeilBauen() + '<p class="inst-klein">' + T.iosAnders + "</p>";
  }
  const wahlTeil = ios ? '<div class="inst-wahl"><p class="inst-unter">' + WAHL.frage + '</p><div class="inst-wahl-knoepfe">' +
    '<button type="button" data-name="OFFK3Y"><img src="icon-192.png" alt="" width="40" height="40">OFFK3Y</button>' +
    '<button type="button" class="an" data-name="Notizen"><img src="icon-notizen-192.png" alt="" width="40" height="40">' + WAHL.notizen + "</button></div>" +
    '<p class="inst-klein">' + WAHL.klein + "</p></div>" : "";
  if (android) {
    const A = en ? {
      titel: "OFFK3Y app for Android", werbung: "The ultimate protection", werbetext: "Not only is what you write unreadable: with onion routing it also stays hidden who writes to whom and where your messages go from and to. Your connection runs encrypted via three random relays – nobody sees your IP address.", unter: "With onion routing: your connection runs encrypted via three random relays – nobody sees your IP address or where your messages go. No store, no account. On your phone it is disguised as “Notizen”.",
      knopf: "Download app · approx. 9 MB",
      schritte: ["Tap “Download app”. If the browser asks “Download file anyway?”, confirm with “Download”.",
        "Tap “Open” at the bottom – or tap the file under “Downloads”.",
        "Android says “Unknown apps from this source are not allowed”: tap “Settings”, switch on “Allow” and go back.",
        "If Play Protect offers “Scan app”: tap it, then “Install”. If it says “Harmful app blocked”: do NOT tap “OK” – tap the inconspicuous “More details” below, then “Install anyway”. This only happens because OFFK3Y deliberately does not come from the Play Store.",
        "Open “Notizen”. On the first start OFFK3Y builds your secured connection – this takes 1–2 minutes and you can watch it happen. Allow camera and notifications.",
        "Window “Messages even when your phone is locked”: “Read”, then “Allow” in Android. Enter your name and support word – done."],
      klein: "Runs on all common Android phones from Android 8. Updates come by themselves: when “App update” appears at the bottom, tap it once and confirm.", tor: "Tor Browser for our onion addresses:"
    } : {
      titel: "OFFK3Y-App für Android", werbung: "Der ultimative Schutz", werbetext: "Nicht nur unlesbar, was geschrieben wird: Mit Onion-Routing bleibt auch verborgen, wer mit wem schreibt und von wo nach wo deine Nachrichten gehen. Deine Verbindung läuft verschlüsselt über drei zufällige Stationen – niemand sieht deine IP-Adresse.", unter: "Mit Onion-Routing: Deine Verbindung läuft verschlüsselt über drei zufällige Stationen – niemand sieht deine IP-Adresse oder wohin deine Nachrichten gehen. Kein Store, kein Konto. Auf deinem Handy heißt sie getarnt „Notizen“.",
      knopf: "App laden · ca. 9 MB",
      schritte: ["Auf „App laden“ tippen. Fragt der Browser „Datei trotzdem herunterladen?“, mit „Herunterladen“ bestätigen.",
        "Unten auf „Öffnen“ tippen – oder die Datei unter „Downloads“ antippen.",
        "Android sagt „Unbekannte Apps aus dieser Quelle sind nicht erlaubt“: auf „Einstellungen“ tippen, „Zulassen“ einschalten und zurück.",
        "Bietet Play Protect „App scannen“ an: antippen, danach „Installieren“. Steht dort „Schädliche App blockiert“: NICHT auf „OK“ tippen – darunter das unscheinbare „Weitere Details“ antippen, dann „Trotzdem installieren“. Das kommt nur, weil OFFK3Y bewusst nicht aus dem Play Store kommt.",
        "„Notizen“ öffnen. Beim ersten Start baut OFFK3Y deine abgesicherte Verbindung auf – das dauert 1–2 Minuten, du siehst dabei, was passiert. Kamera und Mitteilungen erlauben.",
        "Fenster „Nachrichten auch bei gesperrtem Handy“: „Gelesen“, dann bei Android „Zulassen“. Namen und Support-Wort eingeben – fertig."],
      klein: "Läuft auf allen gängigen Android-Handys ab Android 8. Updates kommen von selbst: Steht unten „App-Update“, einmal antippen und bestätigen.", tor: "Tor Browser für unsere Onion-Adressen:"
    };
    document.write('<div id="inst" role="main"><div class="inst-karte">' +
      '<img class="inst-logo" src="icon-notizen-192.png" alt="" width="96" height="96">' +
      '<h1 class="inst-name" aria-label="OFFK3Y">' + NEON + '</h1><p class="inst-titel">' + A.titel + '</p>' +
      '<p class="inst-unter">' + A.unter + "</p>" +
      '<a class="inst-knopf" href="' + (location.hostname === "offk3y.github.io" ? "https://offk3y.de/app.apk" : "/app.apk") + '" download>' + A.knopf + "</a>" +
      schritte(A.schritte, []) + '<p class="inst-klein">' + A.klein + "</p>" +
      '<div class="inst-orbot"><p class="inst-unter">' + A.tor + '</p><a class="inst-orbot-link" href="https://play.google.com/store/apps/details?id=org.torproject.torbrowser" target="_blank" rel="noopener noreferrer">Tor Browser · Play Store</a>' +
      '<a class="inst-orbot-link" href="https://www.torproject.org/download/" target="_blank" rel="noopener noreferrer">torproject.org</a></div>' +
      "</div></div><plaintext hidden>");
    setTimeout(neonMalen, 0);
    return;
  }
  document.write('<div id="inst" role="main"><div class="inst-karte">' +
    '<img class="inst-logo" src="icon-192.png" alt="" width="96" height="96">' +
    '<h1 class="inst-name" aria-label="OFFK3Y">' + NEON + '</h1><p class="inst-titel">' + T.titel + '</p><p class="inst-unter">' + T.unter + "</p>" +
    '<div id="inst-android" hidden><button id="inst-knopf" type="button">' + T.knopf + '</button><p id="inst-meldung" class="inst-meldung"></p></div>' +
    '<div id="inst-fertig" hidden><p class="inst-fertig">' + T.fertig + '</p><p class="inst-unter">' + T.fertig2 + "</p></div>" +
    '<div id="inst-chrome" hidden><p class="inst-titel">' + T.chromeTitel + '</p><p class="inst-unter">' + T.chromeText + '</p><a id="inst-chrome-knopf" class="inst-knopf" href="' + chromeLink + '">' + T.chromeKnopf + "</a>" +
      '<p class="inst-klein">' + T.chromeNot + "</p></div>" +
    wahlTeil +
    '<div id="inst-anleitung" hidden>' + (ios ? iosTeil + '<p class="inst-klein">' + T.iosAnders + "</p>"
      : schritte(T.android, [PUNKTE]) + '<p class="inst-klein">' + T.schon + "</p>") + "</div>" +
    '<div class="inst-orbot"><p class="inst-titel">' + T.orbotTitel + '</p><p class="inst-unter">' + T.orbotText + " " + (ios ? T.orbotIos : T.orbotAndroid) + "</p>" +
      (ios ? '<a class="inst-orbot-link" href="https://apps.apple.com/app/orbot/id1609461599" target="_blank" rel="noopener noreferrer">' + T.orbotApple + "</a>"
        : '<a class="inst-orbot-link" href="https://play.google.com/store/apps/details?id=org.torproject.android" target="_blank" rel="noopener noreferrer">' + T.orbotPlay + "</a>" +
          '<a class="inst-orbot-link" href="https://orbot.app/download/" target="_blank" rel="noopener noreferrer">' + T.orbotHuawei + "</a>") + "</div>" +
    "</div></div><plaintext hidden>");

  const $ = (id) => document.getElementById(id);
  let fertigJa = false;
  function zeigen() {
    const a = $("inst-android"), b = $("inst-anleitung"), c = $("inst-chrome");
    if (!a || !b || !c || fertigJa) return;
    c.hidden = !(android && !chrome);
    a.hidden = !(ereignis && !ios && c.hidden);
    b.hidden = !a.hidden || !c.hidden;
  }
  function fertig(schonDa) {
    fertigJa = true;
    if (schonDa) { const f = $("inst-fertig"); if (f) { f.querySelector(".inst-fertig").textContent = T.istDa; f.querySelector(".inst-unter").textContent = T.istDa2; } }
    for (const id of ["inst-android", "inst-anleitung", "inst-chrome"]) { const e = $(id); if (e) e.hidden = true; }
    const f = $("inst-fertig"); if (f) f.hidden = false;
  }
  function los() {
    const k = $("inst-knopf");
    if (!k) { setTimeout(los, 30); return; }
    k.onclick = async () => {
      if (!ereignis) { zeigen(); return; }
      const e = ereignis; ereignis = null; k.disabled = true; k.textContent = T.warte;
      try {
        e.prompt();
        const r = await e.userChoice;
        if (r && r.outcome === "accepted") { merken(); fertig(); }
        else { $("inst-meldung").textContent = T.abbruch; k.disabled = false; k.textContent = T.knopf; }
      } catch (x) { k.disabled = false; k.textContent = T.knopf; zeigen(); }
    };
    if (ios || ereignis || !chrome) zeigen();
    else setTimeout(zeigen, 2500);
  }
  setTimeout(los, 0);
  setTimeout(neonMalen, 0);
  if (ios) setTimeout(() => {
    for (const b of document.querySelectorAll("#inst .inst-wahl button")) b.onclick = () => nameWaehlen(b.dataset.name);
    nameWaehlen("Notizen");
  }, 0);
  if (android && chrome && navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then((l) => {
      if (l && l.length) { merken(); setTimeout(() => fertig(true), 0); }
      else { try { localStorage.removeItem(MERK); } catch (x) {   } }
    }).catch(() => {   });
  }
})();
