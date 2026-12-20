const CACHE = "offk3y-krypto-v32";
const PRAEFIX = "offk3y-krypto-";
const DATEIEN = ["./", "b_b32_index.js", "b_b39_index.js", "b_b39_wordlists_english.js", "b_bs_index.js", "b_mp_index.js", "b_nc_abstract_curve.js", "b_nc_abstract_der.js", "b_nc_abstract_edwards.js", "b_nc_abstract_fft.js", "b_nc_abstract_frost.js", "b_nc_abstract_hash-to-curve.js", "b_nc_abstract_modular.js", "b_nc_abstract_montgomery.js", "b_nc_abstract_oprf.js", "b_nc_abstract_weierstrass.js", "b_nc_ed25519.js", "b_nc_misc.js", "b_nc_nist.js", "b_nc_secp256k1.js", "b_nc_utils.js", "b_nh__blake.js", "b_nh__md.js", "b_nh__u64.js", "b_nh_blake1.js", "b_nh_blake2.js", "b_nh_hmac.js", "b_nh_legacy.js", "b_nh_pbkdf2.js", "b_nh_sha2.js", "b_nh_sha3.js", "b_nh_utils.js", "b_nh_webcrypto.js", "b_sc_index.js", "b_sc_payment.js", "b_sc_psbt.js", "b_sc_script.js", "b_sc_transaction.js", "b_sc_utils.js", "b_sc_utxo.js", "en_zusatz.js", "icon-180.png", "icon-512.png", "index.html", "krypto.css", "krypto.js", "krypto_btc.js", "krypto_btc_mod.js", "manifest.webmanifest", "zeichen.png", "gemeinsam/app.js", "gemeinsam/app.css", "gemeinsam/monolith.js", "gemeinsam/sperre.js", "gemeinsam/sperre.css", "gemeinsam/sperre_en.js", "gemeinsam/sperre_i18n.js", "gemeinsam/kipp.js", "gemeinsam/codec_goldmuster.js", "gemeinsam/strichschrift.js", "lib/jsQR.js", "lib/qrcode.js", "start/start-750x1334.png", "start/start-640x1136.png", "start/start-1242x2208.png", "gemeinsam/siegel.js", "gemeinsam/lader.js", "gemeinsam/name_halten.js", "gemeinsam/qrfeld.js"];

const EINGEBAUT = 32;
const TYPEN = { html: "text/html; charset=utf-8", js: "application/javascript; charset=utf-8", css: "text/css; charset=utf-8" };
function ldb(n) { return new Promise((ok, nein) => { const r = indexedDB.open(n || "offk3y-lader", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); }
function kvL(d, k) { return new Promise((ok) => { try { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (x) { ok(null); } }); }
function kvS(d, k, v) { return new Promise((ok) => { try { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => ok(); } catch (x) { ok(); } }); }
async function ladeStand(start) {
  let hd = null, hoch = EINGEBAUT, geloescht = false;
  try {
    hd = await ldb("offk3y-lader-hoch");
    const h0 = +(await kvL(hd, "hoechste")) || 0;
    hoch = Math.max(h0, EINGEBAUT); geloescht = !!(await kvL(hd, "geloescht"));
    if (h0 < hoch) await kvS(hd, "hoechste", hoch);
  } catch (x) {   }
  const fertig = (o) => { o.hoechste = hoch; o.geloescht = geloescht; return o; };
  let d; try { d = await ldb(); } catch (x) { try { if (hd) hd.close(); } catch (y) {   } return fertig({ u: null, laeuft: 0, rueckfall: 0 }); }
  try {
    const u = await kvL(d, "update");
    if (!u || !u.v || u.v <= EINGEBAUT || !u.dateien) return fertig({ u: null, laeuft: 0, rueckfall: 0 });
    if (u.v > hoch) { hoch = u.v; if (hd) await kvS(hd, "hoechste", hoch); }
    if (u.v < hoch) return fertig({ u: null, laeuft: 0, rueckfall: u.v });
    const st = (await kvL(d, "status")) || {};
    if (!(st.v === u.v && st.ok)) {
      const versuche = st.v === u.v ? (st.versuche || 0) : 0;
      if (versuche >= 3) return fertig({ u: null, laeuft: 0, rueckfall: u.v });
      if (start) await kvS(d, "status", { v: u.v, ok: false, versuche: versuche + 1 });
    }
    return fertig({ u, laeuft: u.v, rueckfall: 0 });
  } catch (x) { return fertig({ u: null, laeuft: 0, rueckfall: 0 }); }
  finally { try { d.close(); } catch (y) {   } try { if (hd) hd.close(); } catch (y) {   } }
}
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf(PRAEFIX) === 0 && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const basis = new URL("./", self.registration.scope).pathname;
  const navi = e.request.mode === "navigate";
  let rel = url.pathname.indexOf(basis) === 0 ? url.pathname.slice(basis.length) : "";
  if (rel === "__version") {
    e.respondWith(ladeStand(false).then((s) => new Response(JSON.stringify({ eingebaut: EINGEBAUT, laeuft: s.laeuft, hoechste: s.hoechste, rueckfall: s.rueckfall, geloescht: s.geloescht }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } })));
    return;
  }
  if (rel === "" || navi) rel = "index.html";
  const normal = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html").then((i) => (navi && i) ? i : fetch(e.request)));
  if (rel === "sw.js") { e.respondWith(normal()); return; }
  e.respondWith(ladeStand(navi).then(async (s) => {
    if (!s.u || !s.u.dateien[rel]) return normal();
    const kopf = new Headers({ "Content-Type": TYPEN[rel.split(".").pop()] || "application/octet-stream" });
    if (rel === "index.html") { const alt = await caches.match("index.html"); const csp = alt && alt.headers.get("Content-Security-Policy"); if (csp) kopf.set("Content-Security-Policy", csp); }
    return new Response(s.u.dateien[rel], { status: 200, headers: kopf });
  }).catch(() => normal()));
});
