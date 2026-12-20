const CACHE = "offkey-codec-v457";
const DATEIEN = [
  "./", "index.html", "boot.js", "app.js", "codec_mlkem.js", "codec_pq.js", "qrpack.js", "tag.js", "update.js", "codec_qrschluessel.js", "i18n.js", "i18n_en.js", "style.css", "design.css", "codec_eigen.css", "sprache.js", "funkengewebe.js", "nachrichtdetails.js", "fotostudio.js", "codec_foto.js", "codec_karte.js", "strichschrift.js", "monolith.js", "suchfeld_x.js", "menue8.js", "meincode.js", "scannerapp.js", "codec_angleich.js", "codec_kontakte.js", "codec_meldungen.js", "codec_shop.js", "codec_oeffentlich.js", "codec_neu.js", "codec_chatblatt.js", "codec_vollbild.js", "codec_chats.js", "codec_bild.js", "codec_kopfschild.js", "codec_chatansicht.js", "codec_oeffansicht.js", "neonknopf.js", "menuewort.js", "codec_kipp.js", "codec_goldmuster.js", "codec_entriegeln.js", "manifest.webmanifest",
  "icon-180.png", "icon-512.png", "lib/qrcode.js", "lib/jsQR.js", "lib/zxing-reader.js", "lib/zxing-wasm-daten.js", "lib/opus/encoderWorker.min.js", "lib/opus/decoderWorker.min.js", "lib/opus/decoder_wasm.js", "lib/opus/decoder_start.js",
  "start/start-640x1136.png", "start/start-750x1334.png", "start/start-1242x2208.png", "start/start-1125x2436.png", "start/start-828x1792.png", "start/start-1242x2688.png", "start/start-1080x2340.png", "start/start-1170x2532.png", "start/start-1284x2778.png", "start/start-1179x2556.png", "start/start-1290x2796.png"
];

const PFLICHT_AB = 0;
const AKTIV = "offkey-codec-aktiv";
const nummer = (n) => Number((/^offkey-codec-v(\d+)$/.exec(n) || [])[1] || 0);
let aktivName = null;
async function aktivLesen() {
  if (aktivName && await caches.has(aktivName)) return aktivName;
  aktivName = null;
  try { const r = await (await caches.open(AKTIV)).match("/__aktiv"); if (r) { const n = await r.text(); if (nummer(n) && await caches.has(n)) aktivName = n; } } catch (x) {   }
  return aktivName;
}
async function aktivSetzen(n) { aktivName = n; await (await caches.open(AKTIV)).put("/__aktiv", new Response(n)); }
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    try {
      const c = await caches.open(CACHE);
      await c.addAll(DATEIEN);
      await c.put("__info.json", new Response(JSON.stringify({ v: nummer(CACHE), pflicht: PFLICHT_AB }), { headers: { "Content-Type": "application/json" } }));
    } catch (x) { await caches.delete(CACHE); throw x; }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    let a = await aktivLesen();
    if (!a) await aktivSetzen(a = CACHE);
    for (const n of await caches.keys()) if (n !== AKTIV && n !== CACHE && n !== a) await caches.delete(n);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.art !== "umschalten") return;
  e.waitUntil((async () => {
    let neueste = null;
    for (const n of await caches.keys()) if (nummer(n) && await (await caches.open(n)).match("__info.json") && (!neueste || nummer(n) > nummer(neueste))) neueste = n;
    if (neueste) { await aktivSetzen(neueste); for (const n of await caches.keys()) if (nummer(n) && n !== neueste) await caches.delete(n); }
    if (e.source) e.source.postMessage({ art: "umgeschaltet", v: neueste || "" });
  })());
});

const EINGEBAUT = parseInt(CACHE.replace(/\D+/g, ""), 10) || 0;
const UPDATE_NAMEN = new Set(["index.html", "app.js", "tag.js", "update.js", "style.css", "boot.js"]);
const TYPEN = { html: "text/html; charset=utf-8", js: "application/javascript; charset=utf-8", css: "text/css; charset=utf-8" };
function speicher() {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open("qrkrypto", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  });
}
function kvLesen(d, k) { return new Promise((ok) => { try { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (x) { ok(null); } }); }
function kvSchreiben(d, k, v) { return new Promise((ok) => { try { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => ok(); } catch (x) { ok(); } }); }
async function updateAntwort(name, seite) {
  let d;
  try { d = await speicher(); } catch (x) { return null; }
  try {
    const u = await kvLesen(d, "update");
    if (!u || !u.v || u.v <= EINGEBAUT || !u.dateien || !u.dateien[name]) return null;
    const st = (await kvLesen(d, "update_status")) || {};
    if (!(st.v === u.v && st.ok)) {
      const versuche = st.v === u.v ? (st.versuche || 0) : 0;
      if (versuche >= 3) return null;
      if (seite) await kvSchreiben(d, "update_status", { v: u.v, ok: false, versuche: versuche + 1 });
    }
    const kopf = new Headers({ "Content-Type": TYPEN[name.split(".").pop()] || "application/octet-stream" });
    if (seite) {
      const alt = await caches.match("index.html");
      const csp = alt && alt.headers.get("Content-Security-Policy");
      if (csp) kopf.set("Content-Security-Policy", csp);
    }
    return new Response(u.dateien[name], { status: 200, headers: kopf });
  } catch (x) { return null; } finally { try { d.close(); } catch (y) {   } }
}

async function eingerichtet() {
  let d;
  try { d = await speicher(); } catch (x) { return true; }
  try { return !!(await kvLesen(d, "tresor")); } catch (x) { return true; } finally { try { d.close(); } catch (y) {   } }
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/werkstatt") || url.pathname.startsWith("/w/") || url.pathname.startsWith("/bruecke")) return;
  const start = url.pathname === new URL("./", self.registration.scope).pathname;
  const name = start ? "index.html" : url.pathname.split("/").pop();
  const seite = e.request.mode === "navigate";
  const ausSpeicher = async () => {
    const a = await aktivLesen();
    const r = a ? await (await caches.open(a)).match(start ? "./" : e.request, { ignoreSearch: true, ignoreVary: true }) : null;
    return r || caches.match(start ? "./" : e.request, { ignoreSearch: true, ignoreVary: true });
  };
  const netz = () => eingerichtet().then((ja) => { if (ja) throw new Error("nach der Einrichtung kein Netz"); return fetch(e.request); });
  const normal = () => ausSpeicher().then((r) => r || netz())
    .catch(() => seite ? caches.match("./").then((x) => x || caches.match("index.html")).then((x) => x || Response.error()) : Response.error());
  if ((UPDATE_NAMEN.has(name) || /^[a-z0-9_-]+\.(js|css)$/i.test(name)) && name !== "sw.js" && url.pathname.lastIndexOf("/") === new URL("./", self.registration.scope).pathname.length - 1) {
    e.respondWith(updateAntwort(name, name === "index.html").then((r) => r || normal()));
    return;
  }
  e.respondWith(normal());
});
