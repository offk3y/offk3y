(function () {
  "use strict";

  const LOCKER = [
    "bin grad noch beim einkaufen", "kannst du mich nachher kurz zurückrufen", "hab das voll vergessen sorry", "wie lief es heute bei der arbeit",
    "ich komm so gegen halb 8 vorbei", "der hund war heute wieder komplett durch", "hast du lust auf pizza heute abend", "mega gut danke dir",
    "weißt du ob der laden sonntag auf hat", "mama hat gefragt ob wir am samstag kommen", "das wetter ist echt zum heulen",
    "hab die mail noch nicht gelesen mach ich später", "genau das hab ich mir auch gedacht", "kannst du die kinder morgen abholen",
    "bin total platt heute", "ok passt dann so", "schick mir mal die adresse", "der termin wurde auf donnerstag verschoben",
    "hast du das spiel gestern gesehen", "ich brauch unbedingt nen neuen akku fürs handy", "meld dich wenn du da bist",
    "die nachbarn haben schon wieder party", "können wir das morgen besprechen", "hab grad keine zeit schreib dir später",
    "wollte nur kurz fragen wie es dir geht", "das auto muss nächste woche in die werkstatt", "trinken wir freitag was",
    "ich glaub ich hab den schlüssel bei dir liegen lassen", "der zug hat schon wieder verspätung", "keine ahnung was ich heute koche",
    "danke für gestern war richtig schön", "hast du noch mein ladekabel", "die heizung spinnt schon wieder", "ich geh jetzt pennen",
    "erzähl ich dir später in ruhe", "warst du schon beim arzt", "hab das paket bekommen danke", "wir sehen uns dann morgen",
    "ich glaub ich werd krank", "kommst du am wochenende mit zum grillen", "bring bitte milch mit ist alle", "steh noch im stau",
    "wie war der urlaub", "denk an omas geburtstag", "hab die tickets alles klar", "wann bist du heute zuhause",
    "kein stress wir machen das morgen", "hast du schon gegessen", "der bäcker hat heute zu", "wo hast du das ladekabel hingelegt"
  ];
  const ENDEN = ["", "", "", "", ".", "...", "!", " 😄", " 👍", " haha", " lol"];
  const FRAGE = /^(hast|kannst|weißt|wie|wann|wo|können|trinken|warst|kommst)\b/;
  const LOCKER_EN = [
    "just at the shops rn", "can you call me back later", "totally forgot sorry", "how was work today", "ill come by around 8",
    "the dog went crazy again today", "fancy pizza tonight", "great thanks mate", "do you know if the shop is open on sunday",
    "mum asked if we're coming on saturday", "the weather is so bad today", "havent read the email yet will do later",
    "thats exactly what i thought", "can you pick up the kids tomorrow", "so tired today", "ok sounds good", "send me the address",
    "the appointment got moved to thursday", "did you see the game last night", "i really need a new phone battery",
    "text me when you're there", "the neighbours are partying again", "can we talk about it tomorrow", "no time rn ill text you later",
    "just wanted to see how you are", "the car needs to go to the garage next week", "drinks on friday", "i think i left my keys at yours",
    "train is late again", "no idea what to cook tonight", "thanks for yesterday it was really nice", "have you still got my charger",
    "the heating is acting up again", "going to bed now", "ill tell you later", "have you been to the doctor yet", "got the parcel thanks",
    "see you tomorrow then", "think im getting sick", "you coming to the bbq at the weekend", "grab some milk on the way pls",
    "stuck in traffic", "how was the holiday", "dont forget grandmas birthday", "got the tickets all good", "when are you home today",
    "no stress we'll do it tomorrow", "have you eaten yet", "the bakery is closed today", "where did you put the charger"
  ];
  const ENDEN_EN = ["", "", "", "", ".", "...", "!", " 😄", " 👍", " haha", " lol", " xx"];
  const FRAGE_EN = /^(can|did|do|have|how|when|where|you|fancy|drinks)\b/;
  const englisch = () => window.SPRACHE === "en";
  function zufallAus(saat) {
    let a = saat >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function vertippen(s, z) {
    const w = s.split(" "), kand = w.map((x, i) => (x.length >= 5 ? i : -1)).filter((i) => i >= 0);
    if (!kand.length) return s;
    const i = kand[Math.floor(z() * kand.length)], x = w[i], p = 1 + Math.floor(z() * (x.length - 2)), art = z();
    w[i] = art < .45 ? x.slice(0, p) + x[p + 1] + x[p] + x.slice(p + 2) : art < .75 ? x.slice(0, p) + x.slice(p + 1) : x.slice(0, p) + x[p] + x.slice(p);
    return w.join(" ");
  }
  function satzLocker(s, z) {
    const en = englisch(), enden = en ? ENDEN_EN : ENDEN;
    const frage = (en ? FRAGE_EN : FRAGE).test(s);
    if (z() < .35) s = vertippen(s, z);
    if (z() < .2) s = s.charAt(0).toUpperCase() + s.slice(1);
    return s + (frage && z() < .4 ? "?" : enden[Math.floor(z() * enden.length)]);
  }
  function tarnLang(mid, laenge) {
    let h = 2166136261;
    for (const c of String(mid || "") + "|" + laenge) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const z = zufallAus(h), ziel = Math.max(1, laenge | 0);
    let stapel = [];
    const fuellen = () => {
      if (stapel.length) return;
      stapel = (englisch() ? LOCKER_EN : LOCKER).slice();
      for (let i = stapel.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [stapel[i], stapel[j]] = [stapel[j], stapel[i]]; }
    };
    const nimm = () => { fuellen(); return stapel.pop(); };
    const passend = (rest) => {
      fuellen();
      let best = 0;
      for (let i = 1; i < Math.min(8, stapel.length); i++) if (Math.abs(stapel[stapel.length - 1 - i].length - rest) < Math.abs(stapel[stapel.length - 1 - best].length - rest)) best = i;
      return stapel.splice(stapel.length - 1 - best, 1)[0];
    };
    let t = "";
    for (;;) {
      const rest = ziel - t.length - (t ? 1 : 0);
      const s = satzLocker(rest < 48 ? passend(rest) : nimm(), z);
      t += !t ? s : (z() < .1 ? "\n" : " ") + s;
      if (t.length >= ziel - 10) break;
    }
    return t;
  }
  const RMM = { get matches() { return document.documentElement.classList.contains("ruhig"); } };

  function tarnFeld(text, mid) {
    const r = document.createElement("div"); r.className = "tarnfeld";
    const echt = document.createElement("div"); echt.className = "tarn-echt"; echt.textContent = text;
    const tarn = document.createElement("div"); tarn.className = "tarn-text"; tarn.textContent = tarnLang(mid || text.slice(0, 1), [...text].length);
    r.appendChild(echt); r.appendChild(tarn);
    r.setAttribute("aria-label", "Verdeckte Nachricht – darüber wischen zum Aufdecken");
    const KEIN = "linear-gradient(transparent, transparent)";
    echt.style.webkitMaskImage = echt.style.maskImage = KEIN;

    let mk = null, w = 0, h = 0, unten = false, uhr = 0, zuege = 0;
    let start = null, aktiv = false;
    const SCHWELLE = 8;
    const offen = () => r.classList.contains("offen");
    function einrichten() {
      const b = r.getBoundingClientRect(); if (!b.width) return false;
      w = Math.max(1, Math.round(b.width)); h = Math.max(1, Math.round(b.height));
      mk = document.createElement("canvas"); mk.width = w; mk.height = h;
      return true;
    }
    function masken() {
      if (!mk) return;
      const inv = document.createElement("canvas"); inv.width = w; inv.height = h;
      const ci = inv.getContext("2d"); ci.fillStyle = "#fff"; ci.fillRect(0, 0, w, h);
      ci.globalCompositeOperation = "destination-out"; ci.drawImage(mk, 0, 0);
      const a = "url(" + mk.toDataURL() + ")", b = "url(" + inv.toDataURL() + ")";
      echt.style.webkitMaskImage = echt.style.maskImage = a;
      tarn.style.webkitMaskImage = tarn.style.maskImage = b;
    }
    function anteil() {
      const d = mk.getContext("2d").getImageData(0, 0, w, h).data; let n = 0, t = 0;
      for (let i = 3; i < d.length; i += 64) { t++; if (d[i] > 0) n++; }
      return t ? n / t : 0;
    }
    function zudecken() {
      r.classList.remove("offen"); mk = null;
      echt.style.webkitMaskImage = echt.style.maskImage = KEIN;
      tarn.style.webkitMaskImage = tarn.style.maskImage = "";
    }
    function reiben(ev) {
      const b = r.getBoundingClientRect();
      const x = (ev.clientX - b.left) * w / (b.width || 1), y = (ev.clientY - b.top) * h / (b.height || 1);
      const zeilen = h / (parseFloat(getComputedStyle(echt).lineHeight) || 22);
      const radius = zeilen <= 3 ? 17 : Math.min(60, 17 + (zeilen - 3) * 5);
      const g = mk.getContext("2d"); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, radius, 0, Math.PI * 2); g.fill();
      if (!uhr) uhr = setTimeout(() => { uhr = 0; masken(); }, 30);
    }
    function losRubbeln(ev) {
      aktiv = true;
      try { r.setPointerCapture(ev.pointerId); } catch (x) {   }
      reiben(start); reiben(ev);
    }
    r.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      if (!mk && !einrichten()) return;
      unten = true; aktiv = false; start = { clientX: ev.clientX, clientY: ev.clientY };
      if (ev.pointerType === "mouse") losRubbeln(ev);
    });
    r.addEventListener("pointermove", (ev) => {
      if (!unten || offen()) return;
      if (!aktiv) {
        const dx = Math.abs(ev.clientX - start.clientX), dy = Math.abs(ev.clientY - start.clientY);
        if (dx < SCHWELLE && dy < SCHWELLE) return;
        if (dx > dy) losRubbeln(ev);
        else { unten = false; start = null; }
        return;
      }
      ev.stopPropagation(); reiben(ev);
    });
    r.addEventListener("touchmove", (ev) => { if (aktiv && unten && ev.cancelable) ev.preventDefault(); }, { passive: false });
    const los = () => { if (!unten) return; unten = false; aktiv = false; start = null; clearTimeout(uhr); uhr = 0; zudecken(); };
    r.addEventListener("pointerup", los); r.addEventListener("pointercancel", los);
    r.addEventListener("click", (ev) => ev.stopPropagation());
    return r;
  }
  window.tarnFeld = tarnFeld;
  window.tarnVorschau = (text, mid) => tarnLang(mid || String(text || "").slice(0, 1), [...String(text || "")].length);
})();
