window.codecPQneu = function () {
  "use strict";
  const PQ_NEU_TAGE = 30, PUB_LAENGE = 1184, CT_LAENGE = 1088, MAGIE = [0x50, 0x51, 0x58, 0x31];
  const T_ANN = 1, T_CT = 2, T_KA = 3, T_OK = 4;
  let io = null, eigenMerk = null;
  const halten = () => (io && io.lesenTage > 2 ? Math.min(io.lesenTage, 30) : 2);
  const te = new TextEncoder();
  const vb = (...t) => { const n = t.reduce((a, x) => a + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of t) { o.set(x, i); i += x.length; } return o; };
  const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const von64 = (t) => { const s = atob(String(t).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(t).length + 3) % 4)); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
  const sha = async (u) => new Uint8Array(await crypto.subtle.digest("SHA-256", u));
  const kurz = async (u) => hex((await sha(u)).subarray(0, 8));
  async function hmac(k, d) { const s = await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign("HMAC", s, d)); }
  const tagVon = (stunde) => Math.floor(stunde / 24);
  const KEM = () => window.mlkem && window.mlkem.ml_kem768;
  const SOLL = ["0b7934c83125c788995e2ba6bd761e33046b3e40571be53e023309a29f398cc9", "754478f91c2bb04f7ed790063d790491f53ae91ec4c0f7fe75a48593002d3ef0",
    "e0a11c7162c60be65f80629f0698518f260aa1e137fed433aba1b1514a80cec9"];
  let selbstOk = null;
  async function selbsttest() {
    try {
      const K = KEM(), seed = new Uint8Array(64).map((_, i) => i), m = new Uint8Array(32).map((_, i) => 200 - i);
      const k = K.keygen(seed), e = K.encapsulate(k.publicKey, m), ss = K.decapsulate(e.cipherText, k.secretKey);
      const ist = [hex(await sha(k.publicKey)), hex(await sha(e.cipherText)), hex(await sha(ss))];
      selbstOk = ist.every((x, i) => x === SOLL[i]) && hex(e.sharedSecret) === hex(ss);
    } catch (x) { selbstOk = false; }
    return selbstOk;
  }
  const bereit = () => !!(io && KEM() && selbstOk === true);

  async function eigen() {
    if (eigenMerk) return eigenMerk;
    let st = null; try { st = await io.lesen(); } catch (x) { st = null; }
    const heute = io.heute();
    if (!st || !Array.isArray(st.s) || !st.s.length || heute - st.s[0].t >= PQ_NEU_TAGE) {
      const neu = { seed: b64(crypto.getRandomValues(new Uint8Array(64))), t: heute };
      st = { s: [neu].concat(st && Array.isArray(st.s) ? st.s.slice(0, 1) : []) };
      await io.schreiben(st);
    }
    const alle = [];
    for (const e of st.s) { const k = KEM().keygen(von64(e.seed)); alle.push({ pub: k.publicKey, sec: k.secretKey, tag: e.t, kennung: await kurz(k.publicKey) }); }
    eigenMerk = { pub: alle[0].pub, tag: alle[0].tag, kennung: alle[0].kennung, alle };
    return eigenMerk;
  }
  const annText = (tag, pub) => vb(te.encode("PQK1 sig"), new Uint8Array([tag >> 8, tag & 255]), pub);

  async function start(ss) { return { p: await sha(vb(te.encode("OFFK3Y PQ start"), ss)), id: await kurz(vb(te.encode("OFFK3Y PQ id"), ss)) }; }
  async function weiter(p) { return hmac(p, te.encode("OFFK3Y PQ weiter")); }
  async function ausAuf(aus, tag) {
    if (tag < aus.d) return null;
    let p = von64(aus.p);
    for (let d = aus.d; d < tag; d++) p = await weiter(p);
    if (tag !== aus.d) { aus.p = b64(p); aus.d = tag; }
    return p;
  }
  async function einAuf(ein, heute) {
    const tage = Object.keys(ein.l).map(Number).sort((a, b) => a - b);
    if (!tage.length) return false;
    let d = tage[tage.length - 1], p = von64(ein.l[d]), anders = false;
    while (d < heute) { p = await weiter(p); d++; ein.l[d] = b64(p); anders = true; }
    for (const t of Object.keys(ein.l)) if (Number(t) < heute - halten()) { delete ein.l[t]; anders = true; }
    return anders;
  }

  async function teilFuer(k, stunde) {
    if (!bereit() || !k || (!k.kenntMich && !io.ohneKennt)) return null;
    const e = await eigen(), pq = k.pq || (k.pq = {}), teile = [];
    const tlv = (t, w) => teile.push(new Uint8Array([t, w.length >> 8, w.length & 255]), w);
    if (pq.ich !== e.tag) tlv(T_ANN, vb(new Uint8Array([e.tag >> 8, e.tag & 255]), e.pub, io.vertraut ? new Uint8Array(64) : await io.signieren(annText(e.tag, e.pub))));
    if (pq.k && (!pq.aus || pq.aus.kt !== pq.kt) && !(pq.ausNeu && pq.ausNeu.kt === pq.kt)) {
      const pk = von64(pq.k), r = KEM().encapsulate(pk), s = await start(r.sharedSecret), d0 = tagVon(stunde);
      const neu = { p: b64(s.p), d: d0, id: s.id, ok: 0, ct: b64(r.cipherText), ctd: d0, kh: await kurz(pk), kt: pq.kt };
      if (pq.aus && pq.aus.ok && !pq.ausNeu) pq.ausNeu = neu;
      else { pq.aus = neu; delete pq.ausNeu; }
      r.sharedSecret.fill(0);
    }
    const offen = pq.ausNeu || pq.aus;
    if (offen && !offen.ok && offen.ct) tlv(T_CT, vb(new Uint8Array([offen.ctd >> 8, offen.ctd & 255]), hexBytes(offen.kh), von64(offen.ct)));
    if (pq.k) tlv(T_KA, hexBytes(await kurz(von64(pq.k))));
    if (pq.ein && pq.ein.id) tlv(T_OK, hexBytes(pq.ein.id));
    return teile.length ? vb(new Uint8Array(MAGIE), ...teile) : null;
  }
  const hexBytes = (h) => new Uint8Array(String(h).match(/../g).map((x) => parseInt(x, 16)));
  async function pFuer(k, stunde) {
    if (!bereit() || !k || !k.pq || !k.pq.aus || !k.pq.aus.ok) return null;
    if (k.pq.ausNeu && tagVon(stunde) > k.pq.ausNeu.ctd + 1) return null;
    return ausAuf(k.pq.aus, tagVon(stunde));
  }

  async function kandidaten(kontakte, stunde) {
    if (!bereit()) return [];
    const tag = tagVon(stunde), aus = [];
    for (const k of kontakte) {
      for (const ein of [k && k.pq && k.pq.ein, k && k.pq && k.pq.einAlt]) {
        if (!ein || !ein.l) continue;
        if (ein.l[tag]) { aus.push({ k, p: von64(ein.l[tag]) }); continue; }
        const tage = Object.keys(ein.l).map(Number), hoch = tage.length ? Math.max(...tage) : null;
        if (hoch !== null && tag > hoch && (tag <= hoch + 2 || (io.lesenTage > 2 && tag <= io.heute() + 1))) {
          let p = von64(ein.l[hoch]); for (let d = hoch; d < tag; d++) p = await weiter(p);
          aus.push({ k, p });
        }
      }
    }
    return aus;
  }
  const istTeil = (u) => !!(u && u.length >= 4 && u[0] === MAGIE[0] && u[1] === MAGIE[1] && u[2] === MAGIE[2] && u[3] === MAGIE[3]);
  async function verarbeiten(k, teil) {
    if (!bereit() || !k || !istTeil(teil)) return false;
    const e = await eigen(), pq = k.pq || (k.pq = {});
    let i = 4, anders = false, hatOk = null, hatKa = null;
    while (i + 3 <= teil.length) {
      const t = teil[i], n = (teil[i + 1] << 8) | teil[i + 2], w = teil.subarray(i + 3, i + 3 + n); i += 3 + n;
      if (w.length !== n) break;
      if (t === T_ANN && n === 2 + PUB_LAENGE + 64) {
        const tag = (w[0] << 8) | w[1], pub = w.subarray(2, 2 + PUB_LAENGE), sig = w.subarray(2 + PUB_LAENGE);
        if (!(pq.kt === undefined || tag > pq.kt) || (!k.sig && !io.vertraut)) continue;
        let echt = !!io.vertraut;
        if (!echt) try { const sp = await crypto.subtle.importKey("raw", von64(k.sig), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
          echt = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, sp, sig, annText(tag, pub)); } catch (x) { echt = false; }
        if (echt) { pq.k = b64(pub); pq.kt = tag; anders = true; }
      } else if (t === T_CT && n === 2 + 8 + CT_LAENGE) {
        const d0 = (w[0] << 8) | w[1], kh = hex(w.subarray(2, 10)), ct = w.subarray(10), meins = e.alle.find((x) => x.kennung === kh);
        if (!meins) continue;
        const ss = KEM().decapsulate(ct, meins.sec), s = await start(ss); ss.fill(0);
        if (pq.ein && pq.ein.id === s.id) continue;
        if (pq.ein) pq.einAlt = Object.assign(pq.ein, { bis: io.heute() + halten() + 1 });
        pq.ein = { id: s.id, l: { [d0]: b64(s.p) } }; anders = true;
      } else if (t === T_KA && n === 8) {
        hatKa = hex(w); if (hatKa === e.kennung && pq.ich !== e.tag) { pq.ich = e.tag; anders = true; }
      } else if (t === T_OK && n === 8) hatOk = hex(w);
    }
    if (pq.ich !== undefined && hatKa !== e.kennung && !e.alle.some((x) => x.kennung === hatKa)) { delete pq.ich; anders = true; }
    if (pq.ausNeu && hatOk === pq.ausNeu.id) {
      pq.aus = Object.assign(pq.ausNeu, { ok: 1 }); delete pq.aus.ct; delete pq.ausNeu; anders = true;
    } else if (pq.aus) {
      if (!pq.aus.ok && hatOk === pq.aus.id) { pq.aus.ok = 1; delete pq.aus.ct; anders = true; }
      else if (pq.aus.ok && hatOk !== pq.aus.id) { delete pq.aus; delete pq.ausNeu; anders = true; }
    }
    if (pq.ein && (await einAuf(pq.ein, io.heute()))) anders = true;
    if (await altPflegen(pq)) anders = true;
    return anders;
  }
  async function altPflegen(pq) {
    if (!pq.einAlt) return false;
    if (io.heute() > pq.einAlt.bis) { delete pq.einAlt; return true; }
    return einAuf(pq.einAlt, io.heute());
  }
  async function pflegen(kontakte) {
    if (!bereit()) return false;
    let anders = false; const heute = io.heute();
    for (const k of kontakte) {
      if (k && k.pq && k.pq.ein && (await einAuf(k.pq.ein, heute))) anders = true;
      if (k && k.pq && (await altPflegen(k.pq))) anders = true;
    }
    return anders;
  }
  const geschuetzt = (k) => !!(k && k.pq && k.pq.aus && k.pq.aus.ok && k.pq.ein && k.pq.ein.id);
  function zuruecksetzen(k) { if (k) delete k.pq; }

  return { init: (x) => { io = x; eigenMerk = null; }, selbsttest, bereit, eigen, teilFuer, pFuer, kandidaten, verarbeiten, istTeil, pflegen, geschuetzt, zuruecksetzen, tagVon };
};
window.codecPQ = window.codecPQneu();
