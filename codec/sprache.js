(function () {
  "use strict";
  const MAX_S = 60, VERSION = 2, BITRATE = 8000, FRAME_MS = 60, RATE = 16000;
  const MARKE = "\u0000SPR1:";
  const FRAME_BITS = BITRATE * FRAME_MS / 1000;

  function oggPakete(seiten) {
    const pakete = []; let teil = [];
    for (const s of seiten) {
      let p = 0;
      while (p + 27 <= s.length && s[p] === 0x4f && s[p + 1] === 0x67 && s[p + 2] === 0x67 && s[p + 3] === 0x53) {
        const nseg = s[p + 26]; let d = p + 27 + nseg;
        for (let i = 0; i < nseg; i++) {
          const l = s[p + 27 + i]; teil.push(s.subarray(d, d + l)); d += l;
          if (l < 255) {
            let n = 0; for (const t of teil) n += t.length;
            const pk = new Uint8Array(n); let o = 0; for (const t of teil) { pk.set(t, o); o += t.length; }
            teil = [];
            const kopf = String.fromCharCode.apply(null, pk.subarray(0, 8));
            if (kopf !== "OpusHead" && kopf !== "OpusTags" && pk.length) pakete.push(pk);
          }
        }
        p = d;
      }
    }
    return pakete;
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
  function oggSeite(pakete, art, granule, nr) {
    const seg = []; let n = 0;
    for (const pk of pakete) { let l = pk.length; while (l >= 255) { seg.push(255); l -= 255; } seg.push(l); n += pk.length; }
    const b = new Uint8Array(27 + seg.length + n), v = new DataView(b.buffer);
    b.set([0x4f, 0x67, 0x67, 0x53, 0, art]);
    v.setUint32(6, granule % 4294967296, true); v.setUint32(10, Math.floor(granule / 4294967296), true);
    v.setUint32(14, 0x4f46464b, true); v.setUint32(18, nr, true); b[26] = seg.length; b.set(seg, 27);
    let o = 27 + seg.length; for (const pk of pakete) { b.set(pk, o); o += pk.length; }
    let crc = 0; for (let i = 0; i < b.length; i++) crc = ((crc << 8) ^ CRC[((crc >>> 24) ^ b[i]) & 255]) >>> 0;
    v.setUint32(22, crc, true);
    return b;
  }
  function oggBauen(pakete) {
    const kopf = new Uint8Array(19), kv = new DataView(kopf.buffer);
    kopf.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64, 1, 1]);
    kv.setUint16(10, 0, true); kv.setUint32(12, RATE, true);
    const tags = new Uint8Array(16); tags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73, 0, 0, 0, 0, 0, 0, 0, 0]);
    const seiten = [oggSeite([kopf], 2, 0, 0), oggSeite([tags], 0, 0, 1)];
    let granule = 0, nr = 2;
    for (let i = 0; i < pakete.length; i += 40) {
      const stueck = pakete.slice(i, i + 40); granule += stueck.length * FRAME_MS * 48;
      seiten.push(oggSeite(stueck, i + 40 >= pakete.length ? 4 : 0, granule, nr++));
    }
    let n = 0; for (const s of seiten) n += s.length;
    const alles = new Uint8Array(n); let o = 0; for (const s of seiten) { alles.set(s, o); o += s.length; }
    return alles;
  }

  function packen(pakete) {
    let n = 4; for (const pk of pakete) n += (pk.length < 128 ? 1 : 2) + pk.length;
    const b = new Uint8Array(n); b[0] = VERSION; b[1] = pakete.length >> 8; b[2] = pakete.length & 255; b[3] = FRAME_MS;
    let o = 4;
    for (const pk of pakete) {
      if (pk.length < 128) b[o++] = pk.length; else { b[o++] = 0x80 | (pk.length >> 8); b[o++] = pk.length & 255; }
      b.set(pk, o); o += pk.length;
    }
    return b;
  }
  function entpacken(b) {
    if (!b || b.length < 4 || b[0] !== VERSION) return [];
    const zahl = (b[1] << 8) | b[2], pakete = []; let o = 4;
    for (let i = 0; i < zahl && o < b.length; i++) {
      let l = b[o++]; if (l & 0x80) l = ((l & 0x7f) << 8) | b[o++];
      pakete.push(b.subarray(o, o + l)); o += l;
    }
    return pakete;
  }

  const ENC = "lib/opus/encoderWorker.min.js", DEC = "lib/opus/decoder_start.js";
  let encVor = null, decVor = null;
  function vorladen() { try { if (!encVor) encVor = new Worker(ENC); if (!decVor) decVor = new Worker(DEC); } catch (x) {   } }
  function nimm(art) {
    const w = art === ENC ? encVor : decVor;
    if (art === ENC) encVor = null; else decVor = null;
    setTimeout(vorladen, 2000);
    return w || new Worker(art);
  }
  setTimeout(vorladen, 4000);
  function kodieren(x, rate) {
    return new Promise((ok, fehler) => {
      const w = nimm(ENC), seiten = [];
      const ende = setTimeout(() => { w.terminate(); fehler(new Error("Opus antwortet nicht")); }, 30000);
      w.onerror = (e) => { clearTimeout(ende); w.terminate(); fehler(e); };
      w.onmessage = (e) => {
        const d = e.data || {};
        if (d.message === "ready") {
          for (let i = 0; i < x.length; i += 4096) w.postMessage({ command: "encode", buffers: [x.slice(i, i + 4096)] });
          w.postMessage({ command: "done" });
        } else if (d.message === "page") seiten.push(d.page);
        else if (d.message === "done") { clearTimeout(ende); w.terminate(); ok(packen(oggPakete(seiten))); }
      };
      w.postMessage({ command: "init", originalSampleRate: rate, encoderSampleRate: RATE, encoderBitRate: BITRATE, encoderApplication: 2048,
        encoderComplexity: 10, encoderFrameSize: FRAME_MS, maxFramesPerPage: 40, numberOfChannels: 1, resampleQuality: 5 });
    });
  }
  function dekodieren(bytes) {
    return new Promise((ok, fehler) => {
      const pakete = entpacken(bytes);
      if (!pakete.length) { ok(new Float32Array(0)); return; }
      const w = nimm(DEC), stuecke = [];
      const ende = setTimeout(() => { w.terminate(); fehler(new Error("Opus antwortet nicht")); }, 30000);
      w.onerror = (e) => { clearTimeout(ende); w.terminate(); fehler(e); };
      w.onmessage = (e) => {
        if (e.data === null) {
          clearTimeout(ende); w.terminate();
          let n = 0; for (const s of stuecke) n += s.length;
          const x = new Float32Array(n); let o = 0; for (const s of stuecke) { x.set(s, o); o += s.length; }
          ok(x.subarray(0, Math.min(n, Math.round(dauer(bytes) * RATE))));
        } else if (Array.isArray(e.data) && e.data[0]) stuecke.push(e.data[0]);
      };
      w.postMessage({ command: "init", decoderSampleRate: RATE, outputBufferSampleRate: RATE, bufferLength: 4096, numberOfChannels: 1, resampleQuality: 3 });
      w.postMessage({ command: "decode", pages: oggBauen(pakete) });
      w.postMessage({ command: "done" });
    });
  }

  let ctx = null, strom = null, quelle = null, prozessor = null, stuecke = [], rate = 48000, start = 0, uhr = 0, aufStopp = null;
  const kontext = (frisch) => {
    if (ctx && frisch && ctx.state !== "running") { const alt = ctx; ctx = null; try { alt.close().catch(() => {}); } catch (x) {   } }
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended" || ctx.state === "interrupted") { try { ctx.resume().catch(() => {}); } catch (x) {   } }
    return ctx;
  };
  let zuletztTon = 0;
  let mikroFehler = "";
  function zusammen(stuecke, rate) {
    let n = 0; for (const s of stuecke) n += s.length;
    n = Math.min(n, MAX_S * rate);
    const x = new Float32Array(n); let o = 0;
    for (const s of stuecke) { if (o >= n) break; const t = s.subarray(0, n - o); x.set(t, o); o += t.length; }
    let spitze = 1e-6; for (let i = 0; i < n; i++) spitze = Math.max(spitze, Math.abs(x[i]));
    if (spitze < .5) { const g = Math.min(8, .5 / spitze); for (let i = 0; i < n; i++) x[i] *= g; }
    return x;
  }
  let beimVerpacken = null, freigabe = false, bereitFn = null, geparkt = false, tarn = false, pegelWert = 0;
  let pausiert = false, pauseSeit = 0, pausenMs = 0;
  const sekunden = () => { const j = Date.now(); return start ? (j - start - pausenMs - (pausiert ? j - pauseSeit : 0)) / 1000 : 0; };
  function pause() { if ((!prozessor && !geparkt) || !start || pausiert) return false; pausiert = true; pauseSeit = Date.now(); return true; }
  async function weiter() {
    if ((!prozessor && !geparkt) || !pausiert) return false;
    if (geparkt) { await mikroAn(); geparkt = false; }
    pausenMs += Date.now() - pauseSeit; pausiert = false; return true;
  }
  const MIKRO = { audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
  let vorab = null, vorabUhr = 0;
  function vorwaermen() {
    if (vorab || prozessor || strom) return;
    freigabe = true;
    try { vorab = navigator.mediaDevices.getUserMedia(MIKRO).catch(() => null).finally(() => { freigabe = false; document.documentElement.classList.remove("vorhang"); }); } catch (x) { vorab = null; freigabe = false; return; }
    clearTimeout(vorabUhr);
    vorabUhr = setTimeout(async () => { const v = vorab; vorab = null; const s = v ? await v : null; if (s && s !== strom) s.getTracks().forEach((t) => t.stop()); }, 8000);
  }
  async function stromHolen() {
    const v = vorab; vorab = null; clearTimeout(vorabUhr);
    const s = v ? await v : null;
    if (s && s.active && s.getAudioTracks().some((t) => t.readyState === "live")) return s;
    if (s) s.getTracks().forEach((t) => t.stop());
    return navigator.mediaDevices.getUserMedia(MIKRO);
  }
  async function mikroAn() {
    const c = kontext(true);
    freigabe = true;
    try { strom = await stromHolen(); }
    finally { freigabe = false; document.documentElement.classList.remove("vorhang"); }
    if (await mikroVerbinden(c)) return;
    mikroAus();
    try { if (c.state !== "running") await c.resume(); } catch (x) {   }
    strom = await navigator.mediaDevices.getUserMedia(MIKRO);
    if (await mikroVerbinden(c)) return;
    mikroAus();
    if (ctx) { const alt = ctx; ctx = null; try { alt.close().catch(() => {}); } catch (x) {   } }
    throw "Das Mikrofon liefert gerade keinen Ton – bitte nochmal auf das Mikrofon tippen.";
  }
  async function mikroVerbinden(c) {
    quelle = c.createMediaStreamSource(strom);
    prozessor = c.createScriptProcessor(4096, 1, 1);
    prozessor.onaudioprocess = (ev) => {
      zuletztTon = Date.now();
      if (!start) { start = Date.now(); if (bereitFn) { try { bereitFn(); } catch (x) {   } } }
      if (pausiert) { pegelWert = 0; return; }
      const d = ev.inputBuffer.getChannelData(0);
      let q = 0; for (let i = 0; i < d.length; i += 4) q += d[i] * d[i];
      pegelWert = Math.min(1, Math.sqrt(q / (d.length / 4)) * 4);
      stuecke.push(new Float32Array(d));
    };
    quelle.connect(prozessor); prozessor.connect(c.destination);
    const t0 = Date.now();
    return new Promise((ok) => { const u = setInterval(() => { if (zuletztTon >= t0 || !prozessor) { clearInterval(u); ok(true); } else if (Date.now() - t0 > 2000) { clearInterval(u); ok(false); } }, 50); });
  }
  function mikroAus() {
    try { quelle.disconnect(); prozessor.disconnect(); } catch (x) {   }
    if (strom) strom.getTracks().forEach((t) => t.stop());
    prozessor = null; quelle = null; strom = null;
  }
  function parken() { if (!prozessor || !start) return; pause(); mikroAus(); geparkt = true; }
  document.addEventListener("visibilitychange", () => { if (document.hidden && prozessor) parken(); });
  async function aufnehmen(jeSekunde, amEnde, bereit, verpacken) {
    const c = kontext(true); rate = c.sampleRate; stuecke = []; start = 0; beimVerpacken = verpacken || null; bereitFn = bereit || null;
    pausiert = false; pauseSeit = 0; pausenMs = 0; geparkt = false; tarn = false;
    try { await mikroAn(); mikroFehler = ""; }
    catch (x) { mikroFehler = String((x && (x.name || x.message)) || x).slice(0, 120); throw x; }
    aufStopp = amEnde;
    uhr = setInterval(() => {
      if (!start) return;
      const s = Math.min(MAX_S, sekunden());
      if (jeSekunde) jeSekunde(s);
      if (s >= MAX_S) stoppen();
    }, 200);
  }
  function biquad(x, fs, art, f0, q, db) {
    const A = Math.pow(10, db / 40), w0 = 2 * Math.PI * f0 / fs, cs = Math.cos(w0), al = Math.sin(w0) / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (art === "spitze") { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
    else { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], o = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; x[i] = o; }
  }
  function tarnstimme(x, fs) {
    const N = 8192, W = Math.round(1600 * fs / 48000), puf = new Float32Array(N), y = new Float32Array(x.length), f = .76;
    let w = 0, ph = 0;
    const lese = (d) => { let pos = w - d; while (pos < 0) pos += N; const a = Math.floor(pos), t = pos - a; return puf[a] * (1 - t) + puf[(a + 1) % N] * t; };
    for (let n = 0; n < x.length; n++) {
      puf[w] = x[n];
      const ph2 = (ph + .5) % 1;
      y[n] = lese(ph * W) * (1 - Math.abs(2 * ph - 1)) + lese(ph2 * W) * (1 - Math.abs(2 * ph2 - 1));
      ph += (1 - f) / W; if (ph >= 1) ph -= 1; if (ph < 0) ph += 1;
      w = (w + 1) % N;
    }
    biquad(y, fs, "spitze", 2500, .9, 5); biquad(y, fs, "hoch", 90, .7071, 0);
    return y;
  }
  function stoppen() {
    if (!prozessor && !geparkt) return;
    clearInterval(uhr);
    mikroAus(); geparkt = false;
    const fertig = aufStopp; aufStopp = null;
    let x = zusammen(stuecke, rate); stuecke = [];
    if (!fertig) return;
    if (x.length < rate * .5) { fertig(null); return; }
    if (beimVerpacken) { try { beimVerpacken(); } catch (y) {   } }
    if (tarn) x = tarnstimme(x, rate);
    kodieren(x, rate).then(fertig).catch(() => { fertig(null); if (typeof fehlerZeigen === "function") fehlerZeigen("Sprachnachricht konnte nicht verpackt werden – bitte nochmal."); });
  }
  function abbrechen() { aufStopp = null; stoppen(); }

  const istSprache = (s) => typeof s === "string" && s.startsWith(MARKE);
  const ausText = (s) => vonB64u(s.slice(MARKE.length));
  const alsText = (bytes) => MARKE + b64u(bytes);
  const dauer = (bytes) => (bytes && bytes.length >= 4 && bytes[0] === VERSION ? ((bytes[1] << 8) | bytes[2]) * bytes[3] / 1000 : 0);
  const zeit = (s) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
  const kurz = (s) => { try { return "Sprachnachricht " + zeit(dauer(ausText(s))); } catch (x) { return "Sprachnachricht"; } };
  function wav(x) {
    const n = x.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const txt = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32000, true);
    return new Blob([b], { type: "audio/wav" });
  }
  function lauter(x) {
    let s = 0, n = 0, spitze = 1e-6;
    for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > spitze) spitze = a; if (a > .01) { s += a * a; n++; } }
    const rms = n ? Math.sqrt(s / n) : 0, g = Math.min(12, rms ? .22 / rms : 1, 3 / spitze);
    if (g <= 1.05) return x;
    const y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) y[i] = .97 * Math.tanh(x[i] * g);
    return y;
  }
  const spieler = new Audio();
  let laeuft = null;
  const stelle = {};
  const DREH = '<svg class="dreh" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round"/></svg>';
  const symbol = (an) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (an ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5.2v13.6L19 12z") + '"/></svg>';
  const anzeige = (fort, d, lang, t) => { fort.style.width = Math.min(100, t / (lang || 1) * 100) + "%"; d.textContent = zeit(t || lang); };
  function entladen() {
    try { spieler.removeAttribute("src"); spieler.load(); } catch (x) {   }
    tarnung();
    try { if (navigator.mediaSession) navigator.mediaSession.playbackState = "none"; } catch (x) {   }
  }
  const TARN = { title: "Gesperrt", artist: "OFFK3Y-Codec" };
  const SCHRIFT = 'font-family="Helvetica Neue,Helvetica,Arial,sans-serif"';
  const verlauf = (id, a, b, c, d) => '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '"><stop offset="0" stop-color="#e9c45a"/><stop offset=".28" stop-color="#d6a334"/><stop offset=".55" stop-color="#9c6d1c"/><stop offset=".78" stop-color="#dcb04a"/><stop offset="1" stop-color="#7a5416"/></linearGradient>';
  const zeile = (y, gr, t, f, extra) => '<text x="256" y="' + y + '" text-anchor="middle" ' + SCHRIFT + ' font-size="' + gr + '" fill="' + f + '"' + (extra || "") + '>' + t + '</text>';
  function sperrSvg() {
    const s = 140 / 71.8, wort = '<g transform="translate(' + (256 - 70) + ' ' + (92 - 5 * s) + ') scale(' + s + ')" fill="none" stroke="url(#w)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M 0 5 A 5 5 0 1 0 10 5 A 5 5 0 1 0 0 5"/><path d="M 13.24 0 H 22.24 M 22.24 4.7 H 13.24 V 10"/><path d="M 25.48 0 H 34.48 M 34.48 4.7 H 25.48 V 10"/>' +
      '<path d="M 37.72 0 V 10 M 46.32 0 L 42.52 4.9 L 47.32 10"/><path d="M 50.56 0 H 59.06 M 50.56 10 H 59.06 M 53.96 5 H 58.76 M 58.76 2.7 V 7.6"/><path d="M 62.3 0 L 67.05 5 L 71.8 0 M 67.05 5 V 10"/></g>';
    const leise = "#b9aa88";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>' + verlauf("w", 0, -6, 72, 16) +
      '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".45" stop-color="#f2b53a"/><stop offset="1" stop-color="#8f5f0c"/></linearGradient></defs>' +
      '<rect width="512" height="512" fill="#000"/>' + wort +
      zeile(178, 44, "Diese Anzeige bleibt.", "#f5ecd8", ' font-weight="300"') + zeile(216, 24, "iOS lässt ein Deaktivieren nicht zu.", leise) +
      zeile(292, 44, "Deine Nachricht nicht:", "url(#g)", ' font-weight="300"') +
      zeile(332, 24, "Sie liegt wieder verschlüsselt im Tresor", leise) + zeile(364, 24, "deines OFFK3Y – nur mit deinem Code", leise) +
      zeile(396, 24, "oder Muster kommt man wieder", leise) + zeile(428, 24, "an eine Nachricht.", leise) + '</svg>';
  }
  function symbolSvg() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>' + verlauf("s", 81, 81, 431, 431) + '</defs><rect width="512" height="512" fill="#000"/>' +
      '<g transform="translate(256 256) scale(' + (330 / 347) + ') translate(-254.25 -259.25)" fill="url(#s)" stroke="url(#s)"><rect x="81.5" y="81.5" width="173" height="173" rx="34" fill="none" stroke-width="31"/>' +
      '<rect x="133" y="133" width="73" height="73" rx="13"/><rect x="297" y="93" width="46" height="44" rx="10"/><rect x="367" y="93" width="46" height="44" rx="10"/>' +
      '<rect x="93" y="297" width="44" height="46" rx="10"/><rect x="93" y="367" width="44" height="46" rx="10"/><circle cx="317" cy="317" r="56.5" fill="none" stroke-width="29"/>' +
      '<path d="M359 359L428 428M400 400L383 417M421 421L404 438" fill="none" stroke-width="29" stroke-linecap="round"/></g></svg>';
  }
  function svgZuPng(svg, groesse) {
    return new Promise((ok) => {
      try {
        const img = new Image();
        img.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = groesse; c.getContext("2d").drawImage(img, 0, 0, groesse, groesse); ok(c.toDataURL("image/png")); } catch (x) { ok(null); } };
        img.onerror = () => ok(null);
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      } catch (x) { ok(null); }
    });
  }
  let tarnBilder = null;
  Promise.all([svgZuPng(symbolSvg(), 96), svgZuPng(sperrSvg(), 512)]).then(([klein, gross]) => {
    const l = [];
    if (klein) l.push({ src: klein, sizes: "96x96", type: "image/png" });
    if (gross) l.push({ src: gross, sizes: "512x512", type: "image/png" });
    tarnBilder = l;
  });
  function tarnung() {
    try {
      if (!navigator.mediaSession || typeof MediaMetadata === "undefined") return;
      navigator.mediaSession.metadata = new MediaMetadata(Object.assign({ artwork: tarnBilder || [] }, TARN));
    } catch (x) {   }
  }
  function halt() {
    if (!laeuft) return;
    spieler.pause(); const l = laeuft; laeuft = null;
    entladen();
    l.b.innerHTML = symbol(false); anzeige(l.fort, l.dauer, l.lang, stelle[l.key] || 0);
    try { URL.revokeObjectURL(l.url); } catch (x) {   }
  }
  function pausieren() {
    if (!laeuft || laeuft.pause) return;
    spieler.pause(); laeuft.pause = true; stelle[laeuft.key] = spieler.currentTime; laeuft.b.innerHTML = symbol(false);
    laeuft.entladen = true; entladen();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) pausieren(); });
  window.addEventListener("pagehide", () => pausieren());
  function naechste(b) {
    const bl = b.closest(".blase");
    let n = bl && bl.isConnected ? bl.nextElementSibling : null;
    while (n && !n.classList.contains("blase")) n = n.nextElementSibling;
    return n ? n.querySelector(".sprach-ton .ton-knopf") : null;
  }
  spieler.ontimeupdate = () => {
    if (!laeuft || laeuft.pause || laeuft.zieht) return;
    if (!laeuft.b.isConnected || !laeuft.b.getClientRects().length) { pausieren(); return; }
    const t = spieler.currentTime; laeuft.fort.style.width = Math.min(100, t / (laeuft.lang || 1) * 100) + "%"; laeuft.dauer.textContent = zeit(t);
  };
  spieler.onended = () => {
    const l = laeuft; if (!l) return;
    delete stelle[l.key]; halt();
    const n = naechste(l.b); if (n) n.click();
  };
  function knopf(el, s) {
    el.textContent = "";
    const bytes = (() => { try { return ausText(s); } catch (x) { return null; } })(), lang = dauer(bytes);
    const reihe = document.createElement("div"); reihe.className = "ton sprach-ton";
    const b = document.createElement("button"); b.type = "button"; b.className = "ton-knopf"; b.setAttribute("aria-label", "Sprachnachricht abspielen"); b.innerHTML = symbol(false);
    const spur = document.createElement("span"); spur.className = "ton-spur"; const fort = document.createElement("i"); fort.className = "ton-fort"; spur.appendChild(fort);
    const d = document.createElement("span"); d.className = "ton-dauer"; d.textContent = lang ? zeit(lang) : "altes Format";
    reihe.append(b, spur, d); el.appendChild(reihe);
    if (lang) {
      let aktiv = false, sek = 0, id = null;
      const pos = (x) => { const r = spur.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / (r.width || 1))) * lang; };
      const ende = (gilt) => {
        if (!aktiv) return; aktiv = false; reihe.classList.remove("zieht");
        try { reihe.releasePointerCapture(id); } catch (x) {   }
        const l = laeuft && laeuft.key === s ? laeuft : null;
        if (l) l.zieht = false;
        if (!gilt) { if (!l || l.pause) anzeige(fort, d, lang, stelle[s] || 0); return; }
        if (sek >= lang - .3) sek = 0;
        stelle[s] = sek;
        if (l && !l.pause && !l.entladen) { try { spieler.currentTime = sek; } catch (x) {   } }
        anzeige(fort, d, lang, sek);
      };
      reihe.addEventListener("pointerdown", (ev) => {
        if (ev.target.closest(".ton-knopf") || (ev.button && ev.button !== 0)) return;
        ev.stopPropagation(); aktiv = true; id = ev.pointerId; sek = pos(ev.clientX);
        try { reihe.setPointerCapture(id); } catch (x) {   }
      });
      reihe.addEventListener("pointermove", (ev) => {
        if (!aktiv) return;
        reihe.classList.add("zieht");
        const l = laeuft && laeuft.key === s ? laeuft : null; if (l) l.zieht = true;
        sek = pos(ev.clientX); anzeige(fort, d, lang, sek);
      });
      reihe.addEventListener("pointerup", () => ende(true));
      reihe.addEventListener("pointercancel", () => ende(false));
      reihe.addEventListener("click", (ev) => { if (!ev.target.closest(".ton-knopf")) ev.stopPropagation(); });
    }
    if (laeuft && laeuft.key === s) {
      laeuft.b = b; laeuft.fort = fort; laeuft.dauer = d; b.innerHTML = symbol(!laeuft.pause);
      if (laeuft.pause) anzeige(fort, d, lang, stelle[s] || 0);
    } else if (stelle[s]) anzeige(fort, d, lang, stelle[s]);
    let wavCache = null;
    b.onclick = async (e) => {
      e.stopPropagation();
      tarnung();
      if (laeuft && laeuft.key === s) {
        if (!laeuft.pause) { pausieren(); return; }
        laeuft.pause = false; laeuft.b.innerHTML = symbol(true);
        if (laeuft.entladen) {
          laeuft.entladen = false;
          const url = laeuft.url, ab = stelle[s] || 0;
          spieler.src = url;
          if (ab) spieler.addEventListener("loadedmetadata", () => { if (spieler.src === url) { try { spieler.currentTime = ab; } catch (x) {   } } }, { once: true });
        }
        try { await spieler.play(); } catch (x) { halt(); }
        return;
      }
      halt();
      if (!bytes || !lang) return;
      if (!wavCache) {
        b.innerHTML = DREH;
        spieler.src = URL.createObjectURL(wav(new Float32Array(160))); try { await spieler.play(); } catch (x) {   }
      }
      try { wavCache = wavCache || wav(lauter(await dekodieren(bytes))); } catch (x) { b.innerHTML = symbol(false); if (typeof fehlerZeigen === "function") fehlerZeigen("Sprachnachricht lässt sich nicht abspielen."); return; }
      const url = URL.createObjectURL(wavCache);
      laeuft = { b, fort, dauer: d, lang, url, key: s, pause: false };
      b.innerHTML = symbol(true);
      spieler.src = url;
      { const ab = stelle[s] || 0;
        if (ab) spieler.addEventListener("loadedmetadata", () => { if (spieler.src === url) { try { spieler.currentTime = ab; } catch (x) {   } } }, { once: true }); }
      try { await spieler.play(); } catch (x) { halt(); }
    };
  }
  window.sprache = { vorwaermen, MARKE, MAX_S, FRAME_BITS, istSprache, ausText, alsText, dauer, kurz, knopf, aufnehmen, stoppen, abbrechen, anhalten: halt, pause, weiter, pausiert: () => pausiert, freigabe: () => freigabe, sekunden: () => Math.min(MAX_S, sekunden()), kodieren, dekodieren, laeuft: () => !!prozessor || geparkt, pegel: () => pegelWert, tarn: (an) => { if (typeof an === "boolean") tarn = an; return tarn; }, zuletztTon: () => zuletztTon, mikroFehler: () => mikroFehler };
})();
