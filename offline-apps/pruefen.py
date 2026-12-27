import os, sys, json, time, base64, shutil, subprocess, socket
sys.path.insert(0, r"C:\OffKey\TEST-Tagescode\selbsttest")
import cdp
HIER = os.path.dirname(os.path.abspath(__file__))
APP = r"C:\OffKey\app"
name = sys.argv[1]
ablauf = json.load(open(sys.argv[2], encoding="utf-8")) if len(sys.argv) > 2 else []
AUS = os.path.join(HIER, "_pruefung"); os.makedirs(AUS, exist_ok=True)
ORD = os.path.join(AUS, "_ordner_" + name)
shutil.rmtree(ORD, ignore_errors=True)
if name == "codes":
    os.makedirs(ORD, exist_ok=True)
    for q in (os.path.join(HIER, "..", "codes"), os.path.join(HIER, "gemeinsam")):
        for n in os.listdir(q):
            if os.path.isfile(os.path.join(q, n)): shutil.copy2(os.path.join(q, n), ORD)
    for n in ("monolith.js", "strichschrift.js", "codec_goldmuster.js"): shutil.copy2(os.path.join(APP, n), ORD)
for u in ("gemeinsam", "lib", "start"): os.makedirs(os.path.join(ORD, u))
for n in os.listdir(os.path.join(HIER, name)) if name != "codes" else ():
    if os.path.isfile(os.path.join(HIER, name, n)): shutil.copy2(os.path.join(HIER, name, n), ORD)
for n in os.listdir(os.path.join(HIER, "gemeinsam")): shutil.copy2(os.path.join(HIER, "gemeinsam", n), os.path.join(ORD, "gemeinsam"))
for q, z in (("monolith.js", "gemeinsam/monolith.js"), ("strichschrift.js", "gemeinsam/strichschrift.js"), ("codec_goldmuster.js", "gemeinsam/codec_goldmuster.js"),
             ("lib/jsQR.js", "lib/jsQR.js"), ("lib/qrcode.js", "lib/qrcode.js"),
             ("start/start-750x1334.png", "start/start-750x1334.png")):
    shutil.copy2(os.path.join(APP, q), os.path.join(ORD, z))
def freier_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p
port = freier_port()
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", ORD], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
cdp.PROFIL = os.path.join(AUS, "_edge_" + name); cdp.PORT = freier_port()
shutil.rmtree(cdp.PROFIL, ignore_errors=True)
ok = True
e = cdp.Edge(extra=("--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"))
try:
    time.sleep(.8)
    s = e.seite("about:blank")
    s.ws.aufruf("Emulation.setDeviceMetricsOverride", width=375, height=667, deviceScaleFactor=2, mobile=True)
    s.ws.aufruf("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5)
    s.ws.aufruf("Page.addScriptToEvaluateOnNewDocument", source="window.__fehler=[];addEventListener('error',function(e){__fehler.push(String(e.message)+' '+(e.filename||'')+':'+(e.lineno||0))});addEventListener('unhandledrejection',function(e){__fehler.push('Promise: '+String(e.reason&&e.reason.message||e.reason))});")
    s.gehe("http://127.0.0.1:%d/" % port, 3, "document.readyState === 'complete'")
    time.sleep(1.2)
    def bild(n):
        open(os.path.join(AUS, "%s_%s.png" % (name, n)), "wb").write(base64.b64decode(s.ws.aufruf("Page.captureScreenshot", format="png")["data"]))
    XS, YS = [22, 88, 154, 220, 286, 352], [245, 315, 385, 455]
    PUNKTE = [(x, y) for i, y in enumerate(YS) for x in (XS if i % 2 == 0 else XS[::-1])]
    KURZ = [(22, 595), (352, 595)]
    def wischen(punkte):
        s.ws.aufruf("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": punkte[0][0], "y": punkte[0][1]}])
        for (x0, y0), (x1, y1) in zip(punkte, punkte[1:]):
            for t in range(1, 5):
                s.ws.aufruf("Input.dispatchTouchEvent", type="touchMove", touchPoints=[{"x": x0 + (x1 - x0) * t / 4, "y": y0 + (y1 - y0) * t / 4}])
        s.ws.aufruf("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
    def tippen(x, y):
        s.ws.aufruf("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": x, "y": y}])
        s.ws.aufruf("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
    def warte_bis(js, sek):
        for _ in range(int(sek / .2)):
            if s.js(js): return True
            time.sleep(.2)
        return False
    sicht = lambda sel: "(function(){var e=document.querySelector('%s');return !!e && !e.classList.contains('weg');})()" % sel
    FREI = "typeof netzGesperrt !== 'undefined' && !netzGesperrt && typeof netzModus !== 'undefined' && !!netzModus"
    offen = lambda: s.js("!document.documentElement.classList.contains('sp-an')")
    def einrichten():
        if not warte_bis(sicht("#setup-muster") + " && " + sicht("#s-setup"), 10): return False
        s.js("document.getElementById('b-setup-muster').click()")
        for _ in range(2):
            if not warte_bis(FREI, 25): return False
            time.sleep(.3); wischen(PUNKTE); time.sleep(.5)
        if not warte_bis(sicht("#setup-kurz") + " && " + sicht("#s-setup"), 15): return False
        s.js("document.getElementById('b-setup-kurz').click()")
        if not warte_bis("!!document.querySelector('#fake.festlegen:not(.weg)')", 6): return False
        time.sleep(.6)
        for x, y in KURZ: tippen(x, y); time.sleep(.3)
        time.sleep(1)
        for x, y in KURZ: tippen(x, y); time.sleep(.3)
        if not warte_bis(sicht("#setup-notfall") + " && " + sicht("#s-setup"), 8): return False
        s.js("document.getElementById('b-setup-weiter').click()")
        return warte_bis("!document.documentElement.classList.contains('sp-an')", 10)
    def entsperren(punkte=None):
        if not warte_bis("document.documentElement.classList.contains('kipp-gold') && " + FREI, 10): return False
        time.sleep(.4)
        wischen(punkte or PUNKTE)
        for _ in range(40):
            time.sleep(.25)
            if offen(): return True
        return False
    sperre = s.js("!!window.Sperre")
    if sperre:
        bild("0_einrichten")
        r = einrichten()
        print("  Sperre: Einrichten (Muster, Kurz-Code, Notfall uebersprungen) ->", "OK" if r else "FALSCH"); ok = ok and r
    bild("0_start")
    for i, st in enumerate(ablauf, 1):
        try:
            if "tipp" in st:
                x, y = st["tipp"]
                s.ws.aufruf("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": x, "y": y}])
                s.ws.aufruf("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
            if "js" in st:
                s.js(st["js"])
            time.sleep(st.get("warte", .5))
            if sperre and "js" in st and "reload" in st["js"]:
                r = entsperren(); time.sleep(.8)
                if not r: print("  Schritt %d: Entsperren nach Neuladen FALSCH" % i); ok = False
            if "soll" in st:
                r = s.js(st["soll"])
                print("  Schritt %d: %s -> %s" % (i, st["soll"][:70], "OK" if r else "FALSCH " + str(s.js("document.title"))[:200]))
                ok = ok and bool(r)
            if "bild" in st: bild("%d_%s" % (i, st["bild"]))
        except Exception as x:
            print("  Schritt %d FEHLER: %s" % (i, x)); ok = False
    if sperre:
        s.js("location.reload()"); time.sleep(2.2)
        falsch = [(x, 245) for x in XS] + [(x, 315) for x in XS[::-1]] + [(x, 385) for x in XS]
        r = entsperren(falsch)
        print("  Sperre: falsches Muster -> bleibt zu:", "OK" if not r else "FALSCH"); ok = ok and not r
        r = entsperren(); print("  Sperre: richtiges Muster -> offen:", "OK" if r else "FALSCH"); ok = ok and r
        k = s.js("new Promise(function(ok){var q=indexedDB.open('offk3y-'+document.documentElement.getAttribute('data-app'));q.onsuccess=function(){var t=q.result.transaction('kv').objectStore('kv');var a=t.getAllKeys();a.onsuccess=function(){var ks=a.result.filter(function(x){return x[0]!=='_'});if(!ks.length)return ok('leer');var n=0,m=0;ks.forEach(function(x){var g=t.get(x);g.onsuccess=function(){n++;if(g.result&&g.result.k===1)m++;if(n===ks.length)ok(m+'/'+n)}})}}})")
        print("  Sperre: Eintraege mit Muster-Schluessel:", k); ok = ok and (k == "leer" or k.split("/")[0] == k.split("/")[1])
    f = s.js("JSON.stringify(window.__fehler||[])")
    print("JS-Fehler:", f)
    ok = ok and f == "[]"
finally:
    e.ende(); srv.terminate()
print("ALLES OK" if ok else "FEHLER")
