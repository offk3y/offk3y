(function () {
  "use strict";
  const TYP = "audio/x-offk3y-opus";
  const VERSION = 3, RATE = 24000, BITRATE = 32000, FRAME_MS = 20;
  const ENC = "lib/opus/encoderWorker.min.js", DEC = "lib/opus/decoder_start.js";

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
  function oggBauen(pakete, rate, frameMs) {
    const kopf = new Uint8Array(19), kv = new DataView(kopf.buffer);
    kopf.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64, 1, 1]);
    kv.setUint16(10, 0, true); kv.setUint32(12, rate, true);
    const tags = new Uint8Array(16); tags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73, 0, 0, 0, 0, 0, 0, 0, 0]);
    const seiten = [oggSeite([kopf], 2, 0, 0), oggSeite([tags], 0, 0, 1)];
    let granule = 0, nr = 2;
    for (let i = 0; i < pakete.length; i += 40) {
      const stueck = pakete.slice(i, i + 40); granule += stueck.length * frameMs * 48;
      seiten.push(oggSeite(stueck, i + 40 >= pakete.length ? 4 : 0, granule, nr++));
    }
    let n = 0; for (const s of seiten) n += s.length;
    const alles = new Uint8Array(n); let o = 0; for (const s of seiten) { alles.set(s, o); o += s.length; }
    return alles;
  }

  function packen(pakete) {
    let n = 5; for (const pk of pakete) n += (pk.length < 128 ? 1 : 2) + pk.length;
    const b = new Uint8Array(n); b[0] = VERSION; b[1] = RATE / 1000; b[2] = FRAME_MS; b[3] = pakete.length >> 8; b[4] = pakete.length & 255;
    let o = 5;
    for (const pk of pakete) {
      if (pk.length < 128) b[o++] = pk.length; else { b[o++] = 0x80 | (pk.length >> 8); b[o++] = pk.length & 255; }
      b.set(pk, o); o += pk.length;
    }
    return b;
  }
  function entpacken(b) {
    if (!b || b.length < 5 || b[0] !== VERSION) return null;
    const rate = b[1] * 1000, frameMs = b[2], zahl = (b[3] << 8) | b[4], pakete = []; let o = 5;
    for (let i = 0; i < zahl && o < b.length; i++) {
      let l = b[o++]; if (l & 0x80) l = ((l & 0x7f) << 8) | b[o++];
      pakete.push(b.subarray(o, o + l)); o += l;
    }
    return { rate, frameMs, pakete };
  }

  function kodieren(x, rate) {
    return new Promise((ok, fehler) => {
      let w; try { w = new Worker(ENC); } catch (e) { fehler(e); return; }
      const seiten = [];
      const ende = setTimeout(() => { w.terminate(); fehler(new Error("Opus antwortet nicht")); }, 60000);
      w.onerror = (e) => { clearTimeout(ende); w.terminate(); fehler(e); };
      w.onmessage = (e) => {
        const d = e.data || {};
        if (d.message === "ready") {
          for (let i = 0; i < x.length; i += 4096) w.postMessage({ command: "encode", buffers: [x.slice(i, i + 4096)] });
          w.postMessage({ command: "done" });
        } else if (d.message === "page") seiten.push(d.page);
        else if (d.message === "done") { clearTimeout(ende); w.terminate(); const p = oggPakete(seiten); if (!p.length) fehler(new Error("leer")); else ok(packen(p)); }
      };
      w.postMessage({ command: "init", originalSampleRate: rate, encoderSampleRate: RATE, encoderBitRate: BITRATE, encoderApplication: 2048,
        encoderComplexity: 8, encoderFrameSize: FRAME_MS, maxFramesPerPage: 40, numberOfChannels: 1, resampleQuality: 5 });
    });
  }
  function dekodieren(bytes) {
    return new Promise((ok, fehler) => {
      const f = entpacken(bytes);
      if (!f || !f.pakete.length) { fehler(new Error("kein OFFK3Y-Ton")); return; }
      let w; try { w = new Worker(DEC); } catch (e) { fehler(e); return; }
      const stuecke = [];
      const ende = setTimeout(() => { w.terminate(); fehler(new Error("Opus antwortet nicht")); }, 60000);
      w.onerror = (e) => { clearTimeout(ende); w.terminate(); fehler(e); };
      w.onmessage = (e) => {
        if (e.data === null) {
          clearTimeout(ende); w.terminate();
          let n = 0; for (const s of stuecke) n += s.length;
          const x = new Float32Array(n); let o = 0; for (const s of stuecke) { x.set(s, o); o += s.length; }
          const soll = Math.round(f.pakete.length * f.frameMs / 1000 * f.rate);
          ok({ x: x.subarray(0, Math.min(n, soll)), rate: f.rate });
        } else if (Array.isArray(e.data) && e.data[0]) stuecke.push(e.data[0]);
      };
      w.postMessage({ command: "init", decoderSampleRate: f.rate, outputBufferSampleRate: f.rate, bufferLength: 4096, numberOfChannels: 1, resampleQuality: 3 });
      w.postMessage({ command: "decode", pages: oggBauen(f.pakete, f.rate, f.frameMs) });
      w.postMessage({ command: "done" });
    });
  }
  function wav(x, rate) {
    const n = x.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const txt = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    txt(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32000, true);
    return new Blob([b], { type: "audio/wav" });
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

  function anschliessen(ktx, strom, istPause) {
    try {
      if (!ktx || !ktx.createScriptProcessor || !strom) return null;
      const quelle = ktx.createMediaStreamSource(strom);
      const proz = ktx.createScriptProcessor(4096, 1, 1);
      const stumm = ktx.createGain(); stumm.gain.value = 0;
      const r = { stuecke: [], rate: ktx.sampleRate, n: 0 };
      proz.onaudioprocess = (ev) => {
        if (istPause && istPause()) return;
        const d = ev.inputBuffer.getChannelData(0);
        r.stuecke.push(new Float32Array(d)); r.n += d.length;
      };
      quelle.connect(proz); proz.connect(stumm); stumm.connect(ktx.destination);
      r.ab = () => { try { quelle.disconnect(); proz.disconnect(); stumm.disconnect(); } catch (x) {   } proz.onaudioprocess = null; };
      return r;
    } catch (x) { return null; }
  }
  async function fertig(r, sekunden, tarn) {
    if (!r || !r.n) throw new Error("kein Ton");
    let n = Math.min(r.n, Math.round(Math.max(0.3, sekunden) * r.rate));
    let x = new Float32Array(n), o = 0;
    for (const s of r.stuecke) { if (o >= n) break; const t = s.subarray(0, n - o); x.set(t, o); o += t.length; }
    r.stuecke = [];
    let spitze = 1e-6; for (let i = 0; i < n; i++) spitze = Math.max(spitze, Math.abs(x[i]));
    if (spitze < .5) { const g = Math.min(8, .5 / spitze); for (let i = 0; i < n; i++) x[i] *= g; }
    if (tarn) x = tarnstimme(x, r.rate);
    return new Blob([await kodieren(x, r.rate)], { type: TYP });
  }
  async function alsWav(blob) {
    const d = await dekodieren(new Uint8Array(await blob.arrayBuffer()));
    return wav(d.x, d.rate);
  }
  async function erkennt(blob) {
    try {
      const b = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
      return b.length === 5 && b[0] === VERSION && [8, 12, 16, 24, 48].indexOf(b[1]) >= 0 && [10, 20, 40, 60].indexOf(b[2]) >= 0 && ((b[3] << 8) | b[4]) > 0;
    } catch (x) { return false; }
  }
  window.okTon = { TYP, ist: (t) => String(t || "").split(";")[0] === TYP, erkennt, anschliessen, fertig, alsWav, kodieren, dekodieren };
})();
