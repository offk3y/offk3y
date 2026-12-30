const CACHE = "offkey-v1009";
const DATEIEN = [
  "./", "index.html", "umraeumen.js", "boot.js", "kammer.js", "notiztarnung.js", "notiztarnung.css", "hilfe.js", "profilbild.js", "chatansicht.js", "style.css", "kurier.css", "pq_mlkem.js", "pq.js", "kurier.js", "nachrichtdetails.js", "bitcoin.js", "pgp.js", "funkengewebe.js", "plz_de.json", "tonformat.js", "qrpack.js", "design.css", "monolith.js", "strichschrift.js", "oeffblatt.js", "chatblatt.js", "gruppeblatt.js", "oeffansicht.js", "kopfschild.js", "tresor.js", "mitteilungen.js", "tarnfeld.js", "duellkarte.js", "aufnahmezeile.js", "kontaktfenster.js", "fotostudio.js", "fotos.js", "scrollsperre.js", "install.js", "wartung.js", "willkommen.js", "kontaktkacheln.js", "kurzcode.js", "maxsicher.js", "badge-notizen.png", "sperrliste.js", "suchfeld_x.js", "meldeleiste.js", "meincode.js", "scannerapp.js", "menue8.js", "menuewort.js", "neonknopf.js", "kurier_start.js", "i18n.js", "i18n_en.js", "onlinewerkstatt.js", "shopchat.js", "manifest.webmanifest",
  "qr-feld.png", "badge.png", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon-notizen-180.png", "icon-notizen-192.png", "icon-notizen-512.png", "icon-notizen-maskable-512.png", "ks-kachel.png",
  "lib/qrcode.js", "lib/jsQR.js", "lib/zxing-reader.js", "lib/zxing-wasm-daten.js",
  "lib/opus/encoderWorker.min.js", "lib/opus/decoderWorker.min.js", "lib/opus/decoder_wasm.js", "lib/opus/decoder_start.js",
  "lib/btc/b_b32_index.js", "lib/btc/b_bs_index.js", "lib/btc/b_mp_index.js", "lib/btc/b_nc_abstract_curve.js", "lib/btc/b_nc_abstract_der.js", "lib/btc/b_nc_abstract_edwards.js", "lib/btc/b_nc_abstract_fft.js", "lib/btc/b_nc_abstract_frost.js", "lib/btc/b_nc_abstract_hash-to-curve.js", "lib/btc/b_nc_abstract_modular.js", "lib/btc/b_nc_abstract_montgomery.js", "lib/btc/b_nc_abstract_oprf.js", "lib/btc/b_nc_abstract_weierstrass.js", "lib/btc/b_nc_ed25519.js", "lib/btc/b_nc_misc.js", "lib/btc/b_nc_nist.js", "lib/btc/b_nc_secp256k1.js", "lib/btc/b_nc_utils.js", "lib/btc/b_nh__blake.js", "lib/btc/b_nh__md.js", "lib/btc/b_nh__u64.js", "lib/btc/b_nh_blake1.js", "lib/btc/b_nh_blake2.js", "lib/btc/b_nh_hmac.js", "lib/btc/b_nh_legacy.js", "lib/btc/b_nh_sha2.js", "lib/btc/b_nh_sha3.js", "lib/btc/b_nh_utils.js", "lib/btc/b_sc_index.js", "lib/btc/b_sc_payment.js", "lib/btc/b_sc_psbt.js", "lib/btc/b_sc_script.js", "lib/btc/b_sc_transaction.js", "lib/btc/b_sc_utils.js", "lib/btc/b_sc_utxo.js", "lib/btc/btc_kern.js"
];
const STAND = {"./":"8cdcdeacc7","index.html":"8cdcdeacc7","umraeumen.js":"29bc351cea","boot.js":"f7511abdcf","kammer.js":"6414d6980c","notiztarnung.js":"dd76fe65d5","notiztarnung.css":"19b27f38cd","hilfe.js":"fe99404210","profilbild.js":"6f6a91602a","chatansicht.js":"76bec91fed","style.css":"fa00e6a121","kurier.css":"5cd09b3b9e","pq_mlkem.js":"b97f9c7a6b","pq.js":"c62d2e7020","kurier.js":"25be6829f0","nachrichtdetails.js":"3bf6ee42eb","bitcoin.js":"0c6ca88d04","pgp.js":"e81eb73bac","funkengewebe.js":"0a2f3f6889","plz_de.json":"94709b6ad0","tonformat.js":"e4924a38da","qrpack.js":"8a00a9cc9b","design.css":"9ee91dd6b7","monolith.js":"4084878a4d","strichschrift.js":"10ecaec422","oeffblatt.js":"19fa11e074","chatblatt.js":"0c6eac6f6c","gruppeblatt.js":"cab56ddf5f","oeffansicht.js":"a6f7f7127b","kopfschild.js":"74f9716c9b","tresor.js":"7a699de4fd","mitteilungen.js":"4caba23fd7","tarnfeld.js":"dacb9b780f","duellkarte.js":"05f5df042c","aufnahmezeile.js":"bd0b03c406","kontaktfenster.js":"44594968fe","fotostudio.js":"17249723ab","fotos.js":"f6e1739ec6","scrollsperre.js":"47bd03f374","install.js":"db2fb54a65","wartung.js":"5533a224ae","willkommen.js":"3e99cbd226","kontaktkacheln.js":"e374ee7704","kurzcode.js":"07102ea174","maxsicher.js":"d60fe370e3","badge-notizen.png":"bff69c885f","sperrliste.js":"fa16e1001b","suchfeld_x.js":"8acdcb4512","meldeleiste.js":"3c747bc026","meincode.js":"8c4733b9ad","scannerapp.js":"d0f7ae382a","menue8.js":"83a19c9623","menuewort.js":"7b93d6c21f","neonknopf.js":"a0366dbf35","kurier_start.js":"593b7a8759","i18n.js":"f05dba99f4","i18n_en.js":"0a7f1b297d","onlinewerkstatt.js":"cb0d97ad29","shopchat.js":"c0a930a720","manifest.webmanifest":"882aa941a5","qr-feld.png":"9f9e9f3e80","badge.png":"d2172b85aa","icon-180.png":"dfeb204511","icon-192.png":"91b84569d7","icon-512.png":"8d384fbaab","icon-maskable-512.png":"18279d019c","icon-notizen-180.png":"e4d98af5f7","icon-notizen-192.png":"275d6bf8b6","icon-notizen-512.png":"5dedafec41","icon-notizen-maskable-512.png":"e1c93f3100","ks-kachel.png":"7233d1823d","lib/qrcode.js":"18ae399f81","lib/jsQR.js":"43f8b38f17","lib/zxing-reader.js":"d33d09ce13","lib/zxing-wasm-daten.js":"6dd1eb3022","lib/opus/encoderWorker.min.js":"c3a64a87b2","lib/opus/decoderWorker.min.js":"8653698160","lib/opus/decoder_wasm.js":"0fc2014069","lib/opus/decoder_start.js":"be410bd1c2","lib/btc/b_b32_index.js":"1dd3e32508","lib/btc/b_bs_index.js":"e336702cc0","lib/btc/b_mp_index.js":"839c87a934","lib/btc/b_nc_abstract_curve.js":"da3935b4f2","lib/btc/b_nc_abstract_der.js":"cde4bd53e8","lib/btc/b_nc_abstract_edwards.js":"c4cdf60cc3","lib/btc/b_nc_abstract_fft.js":"9009de5be3","lib/btc/b_nc_abstract_frost.js":"40101b5cc8","lib/btc/b_nc_abstract_hash-to-curve.js":"325d91d014","lib/btc/b_nc_abstract_modular.js":"a6b235fdc5","lib/btc/b_nc_abstract_montgomery.js":"3849d98a62","lib/btc/b_nc_abstract_oprf.js":"fe8da86bed","lib/btc/b_nc_abstract_weierstrass.js":"6fc6506dff","lib/btc/b_nc_ed25519.js":"9da1f6d00b","lib/btc/b_nc_misc.js":"5025d6a230","lib/btc/b_nc_nist.js":"c541bd9cb2","lib/btc/b_nc_secp256k1.js":"8b638356a1","lib/btc/b_nc_utils.js":"180e5a4e08","lib/btc/b_nh__blake.js":"2cb475d6ab","lib/btc/b_nh__md.js":"b99378798f","lib/btc/b_nh__u64.js":"b09da8c07f","lib/btc/b_nh_blake1.js":"774e12253e","lib/btc/b_nh_blake2.js":"9ed195c55a","lib/btc/b_nh_hmac.js":"38283baa53","lib/btc/b_nh_legacy.js":"97dc1a96ac","lib/btc/b_nh_sha2.js":"04f5fe3f62","lib/btc/b_nh_sha3.js":"6cfefb2c3a","lib/btc/b_nh_utils.js":"90dcf797c2","lib/btc/b_sc_index.js":"24bb163143","lib/btc/b_sc_payment.js":"19d12b2e8b","lib/btc/b_sc_psbt.js":"8b98af29af","lib/btc/b_sc_script.js":"2ee730ad16","lib/btc/b_sc_transaction.js":"de19dcf51d","lib/btc/b_sc_utils.js":"c276218226","lib/btc/b_sc_utxo.js":"d535de0494","lib/btc/btc_kern.js":"799763cf55"};

const NEU_LADEN = /^(\.\/|index\.html|[a-z0-9_-]+\.js|[a-z0-9_-]+\.css|manifest\.webmanifest|icon-[a-z0-9-]+\.png)$/;
const PFLICHT_AB = 0;
const KAPUTT = new Set(["offkey-v879", "offkey-v912", "offkey-v913"]);
function keinHandy() {
  const u = (self.navigator && navigator.userAgent) || "";
  return location.hostname === "offk3y.github.io" && !!u && !/iPhone|iPad|iPod/.test(u) && !(/Macintosh/.test(u) && !/Chrome\/|Chromium\/|Firefox\/|Edg\//.test(u));
}
const AKTIV = "offkey-aktiv";
const nummer = (n) => Number((/^offkey-v(\d+)$/.exec(n) || [])[1] || 0);
let aktivName = null;
async function aktivLesen() {
  if (aktivName && await caches.has(aktivName)) return aktivName;
  aktivName = null;
  try { const r = await (await caches.open(AKTIV)).match("/__aktiv"); if (r) { const n = await r.text(); if (nummer(n) && await caches.has(n)) aktivName = n; } } catch (x) {   }
  return aktivName;
}
async function aktivSetzen(n) { aktivName = n; await (await caches.open(AKTIV)).put("/__aktiv", new Response(n)); }
async function fertigeFassungen() {
  const r = [];
  for (const n of await caches.keys()) if (nummer(n) && await (await caches.open(n)).match("__stand.json")) r.push(n);
  return r.sort((a, b) => nummer(b) - nummer(a));
}
const DATEI_FRIST = 120000;
async function netzHolen(f) {
  const ab = typeof AbortController === "function" ? new AbortController() : null;
  const uhr = ab ? setTimeout(() => ab.abort(), DATEI_FRIST) : 0;
  try { return await fetch(f, ab ? { cache: "reload", signal: ab.signal } : { cache: "reload" }); } finally { clearTimeout(uhr); }
}
const CODE_HAUS = ["offk3y.github.io"];
const IM_CODE_HAUS = CODE_HAUS.includes(location.hostname);
const WS_FEST = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY";
const SIEGEL_MERK = "offkey-siegel";
const hexVon = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
function vonB64u(s) {
  const t = atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4));
  const u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
  return u;
}
async function siegelLaden() {
  const r = await netzHolen("siegel.txt");
  if (!r || !r.ok) throw new Error("siegel.txt fehlt");
  const roh = new Uint8Array(await r.arrayBuffer());
  const n1 = roh.indexOf(10), n2 = n1 < 0 ? -1 : roh.indexOf(10, n1 + 1);
  if (n2 < 0) throw new Error("siegel.txt beschaedigt");
  const dek = new TextDecoder(), sigZeile = dek.decode(roh.subarray(n1 + 1, n2)), inhalt = roh.subarray(n2 + 1);
  if (dek.decode(roh.subarray(0, n1)) !== "OFFK3Y-SIEGEL 2" || sigZeile.slice(0, 4) !== "sig ") throw new Error("siegel.txt Kopf falsch");
  const zeilen = dek.decode(inhalt).split("\n"), m = /^v (v(\d{6,18}))$/.exec(zeilen[0]);
  if (!m) throw new Error("siegel.txt ohne Fassung");
  const d = hexVon(await crypto.subtle.digest("SHA-256", inhalt));
  const ws = await crypto.subtle.importKey("raw", vonB64u(WS_FEST), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, ws, vonB64u(sigZeile.slice(4)), new TextEncoder().encode("OKKS2|" + d + "|" + m[1]))) throw new Error("Siegel-Unterschrift falsch");
  const vNr = Number(m[2]), merk = await (await caches.open(SIEGEL_MERK)).match("/__siegel_v");
  if (merk && vNr < Number(await merk.text())) throw new Error("Siegel aelter als die angenommene Fassung");
  const liste = new Map();
  for (const z of zeilen.slice(1)) { const t = /^([0-9a-f]{64}) (.+)$/.exec(z); if (t) liste.set(t[2], t[1]); }
  return { vNr, liste };
}
async function siegelPruefen(s, f, r) {
  const soll = s.liste.get(f === "./" ? "index.html" : f);
  if (!soll || hexVon(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer())) !== soll) throw new Error("Siegel passt nicht: " + f);
}
async function fassungLaden(mitAlt) {
  const c = await caches.open(CACHE);
  const siegel = IM_CODE_HAUS ? await siegelLaden() : null;
  let alt = null, altStand = null;
  if (mitAlt) {
    try {
      for (const n of await caches.keys()) {
        if (n === CACHE || !/^offkey-v[0-9]+$/.test(n)) continue;
        const k = await caches.open(n), s = await k.match("__stand.json");
        if (!s) continue;
        try { altStand = await s.json(); alt = k; break; } catch (x) {   }
      }
    } catch (x) { alt = null; altStand = null; }
  }
  for (const f of DATEIEN) {
    let r = null;
    try {
      if (alt) { if (STAND[f] && altStand[f] === STAND[f]) r = await alt.match(f); }
      else if (mitAlt && !NEU_LADEN.test(f)) r = await caches.match(f);
      if (!r && f === "index.html") r = await c.match("./");
      if (r && r.ok) { if (siegel) await siegelPruefen(siegel, f, r); await c.put(f, r.clone()); continue; }
    } catch (x) {   }
    r = await netzHolen(f);
    if (!r || !r.ok) throw new Error("fehlt: " + f);
    if (siegel) await siegelPruefen(siegel, f, r);
    await c.put(f, r.clone());
  }
  await c.put("__info.json", new Response(JSON.stringify({ v: nummer(CACHE), pflicht: PFLICHT_AB }), { headers: { "Content-Type": "application/json" } }));
  await c.put("__stand.json", new Response(JSON.stringify(STAND), { headers: { "Content-Type": "application/json" } }));
  if (siegel) await (await caches.open(SIEGEL_MERK)).put("/__siegel_v", new Response(String(siegel.vNr)));
}
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    try { await fassungLaden(true); }
    catch (x) {
      try { await caches.delete(CACHE); await fassungLaden(false); }
      catch (y) { await caches.delete(CACHE); throw y; }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    let a = await aktivLesen();
    if (!a) await aktivSetzen(a = CACHE);
    const gerettet = KAPUTT.has(a) || (a !== CACHE && keinHandy());
    if (gerettet) await aktivSetzen(a = CACHE);
    for (const n of await caches.keys()) if (nummer(n) && n !== CACHE && n !== a) await caches.delete(n);
    await self.clients.claim();
    if (gerettet) {
      try { for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {   }); } catch (x) {   }
    }
  })());
});
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.art !== "umschalten") return;
  e.waitUntil((async () => {
    const neueste = (await fertigeFassungen())[0];
    if (neueste) {
      await aktivSetzen(neueste);
      for (const n of await caches.keys()) if (nummer(n) && n !== neueste) await caches.delete(n);
    }
    if (e.source) e.source.postMessage({ art: "umgeschaltet", v: neueste || "" });
  })());
});

const APP_PFADE = new Set(DATEIEN.map((f) => new URL(f, self.registration.scope).pathname));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (!APP_PFADE.has(url.pathname)) return;
  const start = url.pathname === new URL("./", self.registration.scope).pathname;
  if (start && !IM_CODE_HAUS && new URL(self.registration.scope).pathname === "/") return;
  e.respondWith((async () => {
    const a = await aktivLesen();
    let r = a ? await (await caches.open(a)).match(start ? "./" : e.request, { ignoreSearch: true }) : null;
    if (!r) r = await caches.match(start ? "./" : e.request, { ignoreSearch: true });
    return r || fetch(e.request);
  })());
});

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenster) f.postMessage({ art: "post" });
    const streng = !("renotify" in Notification.prototype);
    const weg = async (tag) => { try { for (const n of await self.registration.getNotifications(tag ? { tag } : undefined)) n.close(); } catch (x) {   } };
    if (fenster.some((f) => f.visibilityState === "visible")) {
      if (!streng) return;
      await self.registration.showNotification("Notizen", { body: "Erinnerung", icon: "icon-notizen-192.png", tag: "bvk-offen", silent: true, data: { ziel: "./" } });
      await weg("bvk-offen");
      return;
    }
    let leise = false; try { leise = !!e.data && e.data.text() === "leise"; } catch (x) { leise = false; }
    const tarn = true;
    const BILD = tarn ? { icon: "icon-notizen-192.png", badge: "badge-notizen.png" } : { icon: "icon-192.png", badge: "badge.png" };
    if (!tarn) { try { if (self.navigator && self.navigator.setAppBadge) await self.navigator.setAppBadge(); } catch (x) {   } }
    if (leise) {
      if (!streng && (await self.registration.getNotifications({ tag: "bvk-neu" })).length) return;
      await self.registration.showNotification("Notizen", {
        body: tarn ? "Erinnerung" : "Neues in Public", icon: BILD.icon, badge: BILD.badge,
        tag: "bvk-beitrag", renotify: false, silent: true, data: { ziel: "./" }
      });
      return;
    }
    if (streng) await weg();
    await self.registration.showNotification("Notizen", {
      body: tarn ? "Erinnerung" : "Neue Nachricht", icon: BILD.icon, badge: BILD.badge,
      tag: streng ? "bvk-neu-" + Date.now() : "bvk-neu", renotify: true, vibrate: [200, 100, 200], data: { ziel: "./" }
    });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const f of fenster) if ("focus" in f) return f.focus();
    return self.clients.openWindow("./");
  })());
});
