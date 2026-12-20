import os, sys, json
HIER = os.path.dirname(os.path.abspath(__file__))
VORSCHAU = r"C:\OffKey\_claude_arbeitsordner\geraet_apps\startbildschirm_vorschau.py"
APPS = {
    "tresor": ("Tresor", 30), "kamera": ("Kamera", 33),
    "dokumente": ("Dokumente", 30), "notizen": ("Notizen", 29), "diktat": ("Diktat", 31),
    "adressen": ("Adressen", 31), "kalender": ("Kalender", 29), "krypto": ("Krypto", 32),
    "rechner": ("Rechner", 30),
    "center": ("Center", 25),
    "pgp": ("PGP", 26),
}
ANZEIGE = {"krypto": "Wallet", "diktat": "Memos"}
GEMEINSAM = ["gemeinsam/app.js", "gemeinsam/app.css", "gemeinsam/monolith.js", "gemeinsam/sperre.js", "gemeinsam/sperre.css", "gemeinsam/sperre_en.js",
             "gemeinsam/sperre_i18n.js", "gemeinsam/kipp.js", "gemeinsam/codec_goldmuster.js", "gemeinsam/strichschrift.js", "lib/jsQR.js", "lib/qrcode.js",
             "start/start-750x1334.png", "start/start-640x1136.png", "start/start-1242x2208.png",
             "gemeinsam/siegel.js", "gemeinsam/lader.js", "gemeinsam/name_halten.js"]
ZUSATZ = {"pgp": ["lib/zxing-reader.js", "lib/zxing-wasm-daten.js"], "center": ["gemeinsam/qrpack.js", "lib/zxing-reader.js", "lib/zxing-wasm-daten.js"], "kamera": ["gemeinsam/fotostudio.js"], "adressen": ["gemeinsam/qrfeld.js"], "krypto": ["gemeinsam/qrfeld.js"]}
sys.path.insert(0, HIER)
import sperre_en_bauen
print("sperre_en.js: %d Texte, %d Muster" % sperre_en_bauen.bauen())
_zus = json.load(open(os.path.join(HIER, "apps_en_zusatz.json"), encoding="utf-8"))["apps"]
for _app, _z in _zus.items():
    _js = ("// ERZEUGT von geraete_apps/apps_bauen.py aus apps_en_zusatz.json - nicht von Hand aendern.\n"
           "(function () { var D = window.SPERRE_EN; if (!D) return; var Z = " + json.dumps(_z, ensure_ascii=False, separators=(",", ":")) + ";\n"
           "  for (var k in Z.exakt) D.exakt[k] = Z.exakt[k]; D.muster = (D.muster || []).concat(Z.muster || []); })();\n")
    open(os.path.join(HIER, _app, "en_zusatz.js"), "w", encoding="utf-8", newline="\n").write(_js)
    print("en_zusatz.js %s: %d Texte" % (_app, len(_z["exakt"])))
quelle = open(VORSCHAU, encoding="utf-8").read()
ns = {"__file__": VORSCHAU}
exec(compile(quelle[:quelle.index("\nbild = Image.open(HG)")], "startbildschirm_vorschau.py", "exec"), ns)
_mq = quelle[:quelle.index("\nbild = Image.open(HG)")].replace("    bb = m.getbbox() or (0, 0, S, S)", "    return m\n    bb = m.getbbox() or (0, 0, S, S)")
ns_maske = {"__file__": VORSCHAU}
exec(compile(_mq, "startbildschirm_vorschau_maske.py", "exec"), ns_maske)
sys.path.insert(0, HIER)
import symbol_stil
SW_LADER = r"""
const EINGEBAUT = %(build)d;
const TYPEN = { html: "text/html; charset=utf-8", js: "application/javascript; charset=utf-8", css: "text/css; charset=utf-8" };
function ldb(n) { return new Promise((ok, nein) => { const r = indexedDB.open(n || "offk3y-lader", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); }
function kvL(d, k) { return new Promise((ok) => { try { const r = d.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (x) { ok(null); } }); }
function kvS(d, k, v) { return new Promise((ok) => { try { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => ok(); t.onerror = () => ok(); } catch (x) { ok(); } }); }
async function ladeStand(start) {
  let hd = null, hoch = EINGEBAUT, geloescht = false;
  try {                                                // Merker "offk3y-lader-hoch" - uebersteht Notfall/Aussperren
    hd = await ldb("offk3y-lader-hoch");
    const h0 = +(await kvL(hd, "hoechste")) || 0;
    hoch = Math.max(h0, EINGEBAUT); geloescht = !!(await kvL(hd, "geloescht"));
    if (h0 < hoch) await kvS(hd, "hoechste", hoch);
  } catch (x) { /* ohne Merker: mindestens die eingebaute */ }
  const fertig = (o) => { o.hoechste = hoch; o.geloescht = geloescht; return o; };
  let d; try { d = await ldb(); } catch (x) { try { if (hd) hd.close(); } catch (y) { /* egal */ } return fertig({ u: null, laeuft: 0, rueckfall: 0 }); }
  try {
    const u = await kvL(d, "update");
    if (!u || !u.v || u.v <= EINGEBAUT || !u.dateien) return fertig({ u: null, laeuft: 0, rueckfall: 0 });
    if (u.v > hoch) { hoch = u.v; if (hd) await kvS(hd, "hoechste", hoch); }
    if (u.v < hoch) return fertig({ u: null, laeuft: 0, rueckfall: u.v });   // nie unter die hoechste Version
    const st = (await kvL(d, "status")) || {};
    if (!(st.v === u.v && st.ok)) {
      const versuche = st.v === u.v ? (st.versuche || 0) : 0;
      if (versuche >= 3) return fertig({ u: null, laeuft: 0, rueckfall: u.v });   // dreimal Fehlstart -> eingebaute Fassung (sichtbar)
      if (start) await kvS(d, "status", { v: u.v, ok: false, versuche: versuche + 1 });
    }
    return fertig({ u, laeuft: u.v, rueckfall: 0 });
  } catch (x) { return fertig({ u: null, laeuft: 0, rueckfall: 0 }); }
  finally { try { d.close(); } catch (y) { /* egal */ } try { if (hd) hd.close(); } catch (y) { /* egal */ } }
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
"""


def sw_text(anzeige, praefix, build, dateien):
    return ('// OFFK3Y Geraete-App "%s" - Offline-Speicher mit Lader. ERZEUGT von geraete_apps/apps_bauen.py (nicht von Hand aendern).\n' % anzeige +
            'const CACHE = "%sv%d";\n' % (praefix, build) + 'const PRAEFIX = "%s";\n' % praefix +
            "const DATEIEN = %s;\n" % json.dumps(dateien) + SW_LADER % {"build": build})


CODES_BUILD = 19
CODES_DATEIEN = ["./", "index.html", "codes.js", "codes.css", "monolith.js", "sperre.js", "sperre.css", "sperre_en.js", "sperre_i18n.js", "kipp.js",
                 "codec_goldmuster.js", "strichschrift.js", "lib/jsQR.js", "manifest.webmanifest", "icon-180.png", "icon-512.png", "zeichen.png",
                 "start/start-750x1334.png", "start/start-640x1136.png", "start/start-1242x2208.png", "siegel.js", "lader.js"]
with open(os.path.join(HIER, "..", "codes", "sw.js"), "w", encoding="utf-8") as f:
    f.write(sw_text("Codes", "offk3y-codes-", CODES_BUILD, CODES_DATEIEN))
print("ok codes", len(CODES_DATEIEN), "Dateien")
for ordner, (name, build) in APPS.items():
    d = os.path.join(HIER, ordner)
    os.makedirs(d, exist_ok=True)
    gross = symbol_stil.symbol(ns_maske["symbol"](name))
    for g in (512, 180):
        gross.resize((g, g), ns["Image"].LANCZOS).save(os.path.join(d, "icon-%d.png" % g), optimize=True)
    zm = ns_maske["symbol"](name).resize((256, 256), ns["Image"].LANCZOS)
    z = ns["Image"].new("RGBA", (256, 256), (255, 255, 255, 0)); z.putalpha(zm); z.save(os.path.join(d, "zeichen.png"), optimize=True)
    with open(os.path.join(d, "manifest.webmanifest"), "w", encoding="utf-8") as f:
        json.dump({"name": ANZEIGE.get(ordner, name), "short_name": ANZEIGE.get(ordner, name), "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
                   "background_color": "#000000", "theme_color": "#000000",
                   "icons": [{"src": "icon-180.png", "sizes": "180x180", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}]},
                  f, ensure_ascii=False, indent=2)
    eigene = sorted(n for n in os.listdir(d) if os.path.splitext(n)[1] in (".html", ".js", ".css", ".png", ".webmanifest") and n != "sw.js")
    dateien = ["./"] + eigene + GEMEINSAM + ZUSATZ.get(ordner, [])
    with open(os.path.join(d, "sw.js"), "w", encoding="utf-8") as f:
        f.write(sw_text(ANZEIGE.get(ordner, name), "offk3y-%s-" % ordner, build, dateien))
    print("ok", ordner, len(dateien), "Dateien")
